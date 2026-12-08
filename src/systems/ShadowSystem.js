// Quân bóng: giữ danh sách (đội hình), tung xúc xắc Arise, dựng chỉ số chiến đấu, lên cấp, lưu/tải.
// Không chứa Canvas hay DOM. Thực thể chiến đấu là ShadowSoldier, hành vi là ShadowAISystem.
//
// Mỗi quân bóng là một "record" dữ liệu thuần:
//   { id, sourceId, name, level, base: { maxHp, atk, def } }
// base là chỉ số chụp lại lúc Arise; vai trò và cấp bậc luôn tra lại từ SHADOW_SOURCES.

import {
  MAX_SHADOW_ARMY, SHADOW_POWER, SHADOW_LEVEL_GROWTH, SHADOW_RANKS, SHADOW_ROLES, SHADOW_SOURCES,
} from '../data/shadowData.js';
import { toInteger } from '../utils/MathUtils.js';

const MAX_SAVED_LEVEL = 9999;
const MAX_SAVED_STAT = 1_000_000;

export class ShadowSystem {
  /** @param {{rng?: ()=>number, maxSize?: number}} [options] rng cho phép cố định kết quả khi test */
  constructor({ rng = Math.random, maxSize = MAX_SHADOW_ARMY } = {}) {
    this.rng = rng;
    this.maxSize = maxSize;
    this.army = [];
    this.nextId = 1;
  }

  get size() {
    return this.army.length;
  }

  get hasRoom() {
    return this.army.length < this.maxSize;
  }

  /** Quái loại này có Arise được không. */
  canArise(sourceId) {
    return Object.hasOwn(SHADOW_SOURCES, sourceId);
  }

  getAriseChance(sourceId) {
    return this.canArise(sourceId) ? SHADOW_SOURCES[sourceId].ariseChance : 0;
  }

  /** Tung xúc xắc Arise. Không tốn gì ở đây; MP do SkillSystem trừ. */
  rollArise(sourceId) {
    return this.rng() < this.getAriseChance(sourceId);
  }

  getRole(record) {
    return SHADOW_ROLES[SHADOW_SOURCES[record.sourceId].role];
  }

  getRank(record) {
    return SHADOW_RANKS[SHADOW_SOURCES[record.sourceId].rank];
  }

  /**
   * Thu nạp một quân bóng mới từ chỉ số của quái vừa gục.
   * @param {{sourceId:string, name:string, maxHp:number, atk:number, def:number}} corpse
   * @returns {object|null} record mới, hoặc null nếu đội đã đầy / loại quái không hợp lệ
   */
  recruit(corpse) {
    if (!this.hasRoom || !this.canArise(corpse.sourceId)) return null;
    const source = SHADOW_SOURCES[corpse.sourceId];
    const role = SHADOW_ROLES[source.role];
    const scale = SHADOW_POWER * SHADOW_RANKS[source.rank].multiplier;
    const record = {
      id: `shadow-${this.nextId}`,
      sourceId: corpse.sourceId,
      name: `Bóng ${corpse.name}`,
      level: 1,
      base: {
        maxHp: Math.max(1, Math.round(corpse.maxHp * role.hp * scale)),
        atk: Math.max(1, Math.round(corpse.atk * role.atk * scale)),
        def: Math.max(0, Math.round(corpse.def * role.def * scale)),
      },
    };
    this.nextId += 1;
    this.army.push(record);
    return record;
  }

  /** Giải tán một quân bóng khỏi đội. */
  dismiss(id) {
    const index = this.army.findIndex((record) => record.id === id);
    if (index === -1) return false;
    this.army.splice(index, 1);
    return true;
  }

  /** Chỉ số chiến đấu đầy đủ (đã nhân theo cấp) để dựng ShadowSoldier. */
  getCombatStats(record) {
    const role = this.getRole(record);
    const growth = 1 + SHADOW_LEVEL_GROWTH * (record.level - 1);
    return {
      id: record.id,
      name: record.name,
      level: record.level,
      role: SHADOW_SOURCES[record.sourceId].role,
      roleName: role.name,
      rankName: this.getRank(record).name,
      color: role.color,
      ranged: Boolean(role.ranged),
      maxHp: Math.round(record.base.maxHp * growth),
      atk: Math.round(record.base.atk * growth),
      def: Math.round(record.base.def * growth),
      crit: role.crit,
      speed: role.speed,
      attackRange: role.attackRange,
      attackCooldown: role.attackCooldown,
      knockback: role.knockback,
      radius: role.radius,
    };
  }

  /**
   * Sau khi thắng một tầng, mọi quân bóng lên 1 cấp nhưng không vượt cấp của chủ nhân.
   * @returns {{id:string, name:string, level:number}[]} những quân bóng vừa lên cấp
   */
  levelUpAfterVictory(masterLevel) {
    const leveled = [];
    for (const record of this.army) {
      if (record.level >= masterLevel) continue;
      record.level += 1;
      leveled.push({ id: record.id, name: record.name, level: record.level });
    }
    return leveled;
  }

  toData() {
    return {
      army: this.army.map((record) => ({ ...record, base: { ...record.base } })),
    };
  }

  /** Dựng lại từ save: bỏ quân bóng có loại lạ, làm sạch số, cắt theo sức chứa đội hình. */
  static fromData(data, options = {}) {
    if (!data || typeof data !== 'object') throw new Error('Dữ liệu quân bóng không hợp lệ');
    const shadows = new ShadowSystem(options);
    const list = Array.isArray(data.army) ? data.army : [];
    for (const saved of list) {
      if (shadows.army.length >= shadows.maxSize) break;
      if (!saved || typeof saved !== 'object' || !shadows.canArise(saved.sourceId)) continue;
      const base = saved.base && typeof saved.base === 'object' ? saved.base : {};
      shadows.army.push({
        id: `shadow-${shadows.nextId}`, // Cấp lại id để chắc chắn không trùng
        sourceId: saved.sourceId,
        name: typeof saved.name === 'string' && saved.name ? saved.name.slice(0, 40) : `Bóng ${saved.sourceId}`,
        level: toInteger(saved.level, 1, MAX_SAVED_LEVEL, 1),
        base: {
          maxHp: toInteger(base.maxHp, 1, MAX_SAVED_STAT, 1),
          atk: toInteger(base.atk, 1, MAX_SAVED_STAT, 1),
          def: toInteger(base.def, 0, MAX_SAVED_STAT, 0),
        },
      });
      shadows.nextId += 1;
    }
    return shadows;
  }
}
