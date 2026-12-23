// Mọi tính toán sát thương và xử lý kết quả trúng đòn nằm ở đây (không nằm trong UI hay Player).
//
// Công thức: base = max(1, ATK - DEF × 0.5); nhân hệ số kỹ năng; chí mạng ×2.

import { distance } from '../utils/MathUtils.js';
import { StatusSystem } from './StatusSystem.js';

export const CRIT_MULTIPLIER = 2;
export const DEFENSE_FACTOR = 0.5;
export const AIM_ASSIST_RANGE = 170; // Tự nhắm vào địch gần nhất trong tầm này
export const HEAVY_HIT_MULTIPLIER = 1.5; // Từ mức này trở lên là đòn nặng, ngắt được đòn gồng của quái

export class CombatSystem {
  /**
   * @param {{rng?: ()=>number, onEvent?: (event:object)=>void}} [options]
   *   onEvent nhận { type: 'hit' | 'kill', attacker, target, damage, crit, status? } (status: id trạng thái / phản ứng gây ra sát thương)
   */
  constructor({ rng = Math.random, onEvent = () => {}, onDodge = () => {} } = {}) {
    this.rng = rng;
    this.onDodge = onDodge;
    this.onEvent = onEvent;
    this.status = new StatusSystem(this, { rng });
  }

  static calculateDamage(atk, def, multiplier = 1, isCrit = false) {
    const base = Math.max(1, atk - def * DEFENSE_FACTOR);
    let damage = base * multiplier;
    if (isCrit) damage *= CRIT_MULTIPLIER;
    return Math.max(1, Math.round(damage));
  }

  /** @param {number} critChance Tỉ lệ chí mạng 0..1 */
  rollCrit(critChance) {
    return this.rng() < critChance;
  }

  /** Địch sống gần nhất trong tầm hỗ trợ nhắm, hoặc null. */
  getAimTarget(caster, enemies) {
    let nearest = null;
    let nearestDist = AIM_ASSIST_RANGE;
    for (const enemy of enemies) {
      if (enemy.isDead) continue;
      const d = distance(caster.x, caster.y, enemy.x, enemy.y);
      if (d < nearestDist) {
        nearest = enemy;
        nearestDist = d;
      }
    }
    return nearest;
  }

  /** Hướng đánh: quay về phía mục tiêu nhắm, không có thì giữ hướng đang nhìn. */
  getAimDirection(caster, enemies) {
    const target = this.getAimTarget(caster, enemies);
    if (!target) return { ...caster.facing };
    const length = distance(caster.x, caster.y, target.x, target.y) || 1;
    return { x: (target.x - caster.x) / length, y: (target.y - caster.y) / length };
  }

  /**
   * Gây sát thương từ `attacker` lên `target`.
   * Trả về { hit: false } nếu mục tiêu đang bất tử hoặc đã chết.
   * @param {{multiplier?:number, knockback?:number, fromX?:number, fromY?:number}} [options]
   */
  dealDamage(attacker, target, options = {}) {
    const {
      multiplier = 1,
      knockback = 0,
      fromX = attacker.x,
      fromY = attacker.y,
    } = options;

    if (target.isDead || target.isInvincible) return { hit: false };
    if (target.shielded) return { hit: false, blocked: true };
    // Boss lanh lẹ chỉ né khi đang di chuyển; lúc gồng đòn và hồi chiêu là cơ hội đánh trúng
    if (target.dodgeChance > 0 && target.state === 'chase' && this.rng() < target.dodgeChance) {
      target.invincibleTime = 0.3;
      this.onDodge(target);
      return { hit: false, dodged: true };
    }

    const crit = this.rollCrit(attacker.crit ?? 0);
    const damage = Math.max(1, Math.round(
      CombatSystem.calculateDamage(attacker.atk, target.def, multiplier, crit) * this.status.damageTakenMultiplier(target) * (target.damageTakenScale ?? 1),
    ));

    target.hp = Math.max(0, target.hp - damage);
    target.hitFlash = 0.12;
    target.invincibleTime = target.hitInvincibility;
    if (knockback > 0) target.applyKnockback(target.x - fromX, target.y - fromY, knockback);

    const killed = target.hp === 0;
    if (killed) target.die();
    else target.onHit({ heavy: multiplier >= HEAVY_HIT_MULTIPLIER });

    this.onEvent({ type: killed ? 'kill' : 'hit', attacker, target, damage, crit });
    // Gây trạng thái sau khi đòn trúng (kỹ năng / chiêu truyền `inflicts` riêng, không có thì dùng của kẻ tấn công)
    const inflicts = options.inflicts ?? attacker.inflicts;
    if (!killed && inflicts?.length) this.status.inflictAll(target, inflicts, attacker);
    return { hit: true, damage, crit, killed };
  }

  /**
   * Sát thương do trạng thái (theo thời gian hoặc phản ứng): bỏ qua giáp và thời gian bất tử, không chí mạng.
   * Boss đang có lá chắn không nhận.
   */
  dealStatusDamage(target, amount, source, statusId) {
    if (target.isDead || target.shielded) return { hit: false };
    const damage = Math.max(1, Math.round(amount));
    target.hp = Math.max(0, target.hp - damage);
    target.hitFlash = 0.06;
    const killed = target.hp === 0;
    if (killed) target.die();
    this.onEvent({ type: killed ? 'kill' : 'hit', attacker: source, target, damage, crit: false, status: statusId });
    return { hit: true, damage, killed };
  }
}
