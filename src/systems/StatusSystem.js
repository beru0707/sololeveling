// Trạng thái kéo dài trên thực thể (người chơi, quái, boss, quân bóng): gây trạng thái, tính sát thương theo thời gian,
// tốc độ / choáng / dễ vỡ, và phản ứng chéo. Hoàn toàn dựa trên dữ liệu trong statusData.js; không Canvas, không DOM.
//
// Mỗi thực thể giữ `statuses` (Map id -> { id, time, tickLeft, sourceAtk, source }). `update` ghi lại `statusSpeed`
// và `stunned` lên thực thể để các hệ thống AI / người chơi đọc mà không cần biết về trạng thái cụ thể.

import { STATUSES, REACTIONS, STATUS_RULES } from '../data/statusData.js';
import { CombatSystem } from './CombatSystem.js';

export class StatusSystem {
  /**
   * @param {CombatSystem} combat Dùng để gây sát thương theo thời gian (dealStatusDamage)
   * @param {{rng?: ()=>number, onReaction?: (info:object)=>void}} [options]
   */
  constructor(combat, { rng = Math.random, onReaction = () => {} } = {}) {
    this.combat = combat;
    this.rng = rng;
    this.onReaction = onReaction;
  }

  has(target, id) {
    return Boolean(target.statuses?.has(id));
  }

  /** Danh sách trạng thái đang có (để vẽ). */
  list(target) {
    return target.statuses ? [...target.statuses.values()] : [];
  }

  /**
   * Gây trạng thái. Trả về { applied, reaction } (reaction là id phản ứng nếu có).
   * @param {{source?: object, duration?: number, chance?: number}} [options]
   */
  apply(target, id, { source = null, duration, chance = 1 } = {}) {
    const def = STATUSES[id];
    if (!def || target.isDead) return { applied: false };
    if (target.statusImmune?.includes(id)) return { applied: false, immune: true };
    if (chance < 1 && this.rng() >= chance) return { applied: false };

    let time = duration ?? def.duration;
    if (target.isBoss) time *= STATUS_RULES.bossDurationScale;

    let reaction = null;
    for (const rule of REACTIONS) {
      if (rule.applied !== id || !this.has(target, rule.has)) continue;
      target.statuses.delete(rule.has);
      reaction = rule.id;
      const burst = CombatSystem.calculateDamage(source?.atk ?? 1, target.def ?? 0, rule.burstMultiplier);
      this.combat.dealStatusDamage(target, burst, source, rule.id);
      this.onReaction({ reaction: rule, target, source, damage: burst });
    }
    if (target.isDead) return { applied: true, reaction };

    target.statuses ??= new Map();
    const existing = target.statuses.get(id);
    if (existing) {
      existing.time = Math.max(existing.time, time); // Gây lại thì làm mới, không cộng dồn
      existing.sourceAtk = Math.max(existing.sourceAtk, source?.atk ?? 0);
      existing.source = source;
    } else {
      target.statuses.set(id, { id, time, tickLeft: def.dot?.interval ?? 0, sourceAtk: source?.atk ?? 0, source });
    }
    if (def.stun) this.interrupt(target);
    return { applied: true, reaction };
  }

  /** Gây một danh sách `inflicts` (từ dữ liệu kỹ năng / quái / chiêu boss). */
  inflictAll(target, inflicts, source) {
    for (const entry of inflicts) {
      this.apply(target, entry.status, { source, duration: entry.duration, chance: entry.chance ?? 1 });
    }
  }

  /** Choáng ngắt đòn quái thường đang gồng (boss tự giữ nhịp chiêu nên chỉ bị đứng yên). */
  interrupt(target) {
    if (target.isBoss || target.state !== 'attack' || target.attackPhase !== 'windup') return;
    target.state = 'chase';
    target.attackPhase = null;
  }

  /** Hệ số sát thương nhận vào do trạng thái (Dấu bóng...). */
  damageTakenMultiplier(target) {
    let mult = 1;
    for (const status of this.list(target)) mult *= STATUSES[status.id].damageTakenMultiplier ?? 1;
    return mult;
  }

  clear(target) {
    target.statuses?.clear();
    target.statusSpeed = 1;
    target.stunned = false;
  }

  /** Cập nhật mọi thực thể: tính sát thương theo thời gian, hết hạn, ghi `statusSpeed` / `stunned`. */
  update(entities, deltaTime) {
    for (const entity of entities) {
      if (!entity.statuses || entity.statuses.size === 0) {
        if (entity.stunned || entity.statusSpeed !== undefined) {
          entity.statusSpeed = 1;
          entity.stunned = false;
        }
        continue;
      }
      if (entity.isDead) {
        this.clear(entity);
        continue;
      }
      for (const status of [...entity.statuses.values()]) {
        const def = STATUSES[status.id];
        if (def.dot) {
          status.tickLeft -= deltaTime;
          while (status.tickLeft <= 0 && !entity.isDead) {
            status.tickLeft += def.dot.interval;
            this.combat.dealStatusDamage(entity, status.sourceAtk * def.dot.atkRatio, status.source, status.id);
          }
        }
        status.time -= deltaTime;
        if (status.time <= 0) entity.statuses.delete(status.id);
      }
      if (entity.isDead) {
        this.clear(entity);
        continue;
      }
      let speed = 1;
      let stunned = false;
      for (const status of entity.statuses.values()) {
        const def = STATUSES[status.id];
        speed *= def.speedMultiplier ?? 1;
        if (def.stun) stunned = true;
      }
      entity.statusSpeed = speed;
      entity.stunned = stunned;
    }
  }
}
