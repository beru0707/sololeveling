// Quản lý kỹ năng: kiểm tra điều kiện (cooldown, MP), trừ MP, đặt cooldown và thực thi
// theo `effect.type` trong dữ liệu. Thêm kỹ năng mới cùng loại chỉ cần thêm dữ liệu.
//
// Người dùng kỹ năng ("caster") cần có: x, y, radius, facing, mp, cooldowns, isDead,
// startForcedMove() (cho dash/lunge) và các thuộc tính chiến đấu mà CombatSystem đọc.

import { SKILLS } from '../data/skillData.js';
import { resolveSkill } from './SkillUpgradeSystem.js';
import { pointInArc, distanceToSegment } from '../utils/CollisionUtils.js';
import { clamp, distance, normalize } from '../utils/MathUtils.js';

const MIN_DASH_DISTANCE = 20; // Lướt sát tường dưới mức này coi như thất bại (không tốn MP)

export class SkillSystem {
  constructor(combat, effects, skills = SKILLS) {
    this.combat = combat;
    this.effects = effects;
    this.skills = skills;
    this.handlers = {
      arc: this.castArc,
      dash: this.castDash,
      lunge: this.castLunge,
      blast: this.castBlast,
      arise: this.castArise,
    };
  }

  /** Kỹ năng gốc; có `caster` thì trả bản đã tính theo cấp và nhánh của người đó (skillLevels / skillBranches). */
  getSkill(skillId, caster = null) {
    const base = this.skills[skillId] ?? null;
    if (!base || !caster) return base;
    return resolveSkill(base, caster.skillLevels?.[skillId] ?? 1, caster.skillBranches?.[skillId] ?? null);
  }

  /** Giảm cooldown của người dùng kỹ năng. Gọi mỗi khung hình. */
  update(caster, deltaTime) {
    for (const skillId of Object.keys(caster.cooldowns)) {
      caster.cooldowns[skillId] = Math.max(0, caster.cooldowns[skillId] - deltaTime);
      if (caster.cooldowns[skillId] === 0) delete caster.cooldowns[skillId];
    }
  }

  /** Phần cooldown còn lại 0..1 (1 = vừa dùng xong), để vẽ thanh kỹ năng. */
  getCooldownRatio(caster, skillId) {
    const skill = this.getSkill(skillId, caster);
    if (!skill || skill.cooldown <= 0) return 0;
    return (caster.cooldowns[skillId] ?? 0) / skill.cooldown;
  }

  canUse(caster, skillId) {
    const skill = this.getSkill(skillId, caster);
    if (!skill || caster.isDead || caster.stunned) return false;
    if ((caster.cooldowns[skillId] ?? 0) > 0) return false;
    return caster.mp >= skill.mpCost;
  }

  /**
   * Dùng kỹ năng. Chỉ trừ MP và đặt cooldown khi kỹ năng thực sự được thi triển.
   * @param {{enemies: object[], bounds: {width:number,height:number}, moveAxis?: {x:number,y:number},
   *   corpses?: object[], onArise?: (corpse: object, skill: object) => boolean}} context
   * @returns {boolean} true nếu đã thi triển
   */
  use(caster, skillId, context) {
    if (!this.canUse(caster, skillId)) return false;
    const skill = this.getSkill(skillId, caster);
    const handler = this.handlers[skill.effect.type];
    if (!handler) throw new Error(`Chưa hỗ trợ loại hiệu ứng kỹ năng: ${skill.effect.type}`);

    if (!handler.call(this, skill, caster, context)) return false;

    caster.mp -= skill.mpCost;
    caster.cooldowns[skillId] = skill.cooldown;
    return true;
  }

  hit(caster, target, skill) {
    return this.combat.dealDamage(caster, target, {
      multiplier: skill.damageMultiplier,
      knockback: skill.knockback,
      fromX: caster.x,
      fromY: caster.y,
      inflicts: skill.inflicts,
    });
  }

  castArc(skill, caster, { enemies }) {
    const dir = this.combat.getAimDirection(caster, enemies);
    caster.facing = dir;
    const halfAngle = (skill.effect.arc / 2) * (Math.PI / 180);
    for (const enemy of enemies) {
      if (!enemy.isDead && pointInArc(caster, dir, skill.range, halfAngle, enemy)) {
        this.hit(caster, enemy, skill);
      }
    }
    // Hiệu ứng pixel thay vệt vẽ bằng code khi bật (tắt trong Cài đặt thì vệt cũ trở lại)
    if (!this.effects.playSkill?.(skill, caster, { dir })) {
      this.effects.addArc(caster.x, caster.y, dir, skill.range, skill.effect.arc, skill.effect.color);
    }
    return true;
  }

  castDash(skill, caster, { enemies, bounds, moveAxis }) {
    // Lướt theo hướng đang bấm, không bấm thì theo hướng nhìn
    const input = normalize(moveAxis?.x ?? 0, moveAxis?.y ?? 0);
    const dir = input.x !== 0 || input.y !== 0 ? input : { ...caster.facing };

    const endX = clamp(caster.x + dir.x * skill.range, caster.radius, bounds.width - caster.radius);
    const endY = caster.clampY(caster.y + dir.y * skill.range, bounds);
    const length = distance(caster.x, caster.y, endX, endY);
    if (length < MIN_DASH_DISTANCE) return false;

    const start = { x: caster.x, y: caster.y };
    for (const enemy of enemies) {
      if (enemy.isDead) continue;
      const gap = distanceToSegment(enemy.x, enemy.y, start.x, start.y, endX, endY);
      if (gap <= enemy.radius + caster.radius) this.hit(caster, enemy, skill);
    }

    caster.facing = dir;
    caster.startForcedMove(normalize(endX - start.x, endY - start.y), length, skill.effect.duration);
    this.effects.addTrail(start.x, start.y, endX, endY, skill.effect.color);
    this.effects.addDashDust?.(start, { x: endX, y: endY, radius: caster.radius });
    return true;
  }

  castLunge(skill, caster, { enemies, bounds }) {
    let target = null;
    let targetDist = skill.range;
    for (const enemy of enemies) {
      if (enemy.isDead) continue;
      const d = distance(caster.x, caster.y, enemy.x, enemy.y);
      if (d < targetDist) {
        target = enemy;
        targetDist = d;
      }
    }
    if (!target) return false; // Không có mục tiêu: không tốn MP

    const dir = normalize(target.x - caster.x, target.y - caster.y);
    // Dừng sát mép mục tiêu thay vì chui vào trong nó
    const stopGap = caster.radius + target.radius + 4;
    const endX = clamp(target.x - dir.x * stopGap, caster.radius, bounds.width - caster.radius);
    const endY = caster.clampY(target.y - dir.y * stopGap, bounds);
    const length = distance(caster.x, caster.y, endX, endY);

    const start = { x: caster.x, y: caster.y };
    caster.facing = dir;
    if (length > 1) caster.startForcedMove(normalize(endX - start.x, endY - start.y), length, skill.effect.duration);
    // Gây sát thương ngay từ vị trí cũ để knockback đẩy địch ra xa khỏi hướng lao tới
    this.hit(caster, target, skill);

    this.effects.playSkill?.(skill, { x: start.x, y: start.y, radius: caster.radius, facing: dir }, { dir });
    this.effects.addTrail(start.x, start.y, endX, endY, skill.effect.color);
    this.effects.addRing(target.x, target.y, 46, skill.effect.color, 0.3);
    return true;
  }

  castBlast(skill, caster, { enemies }) {
    for (const enemy of enemies) {
      if (enemy.isDead) continue;
      const d = distance(caster.x, caster.y, enemy.x, enemy.y);
      if (d - enemy.radius <= skill.range) this.hit(caster, enemy, skill);
    }
    this.effects.playSkill?.(skill, caster);
    this.effects.addRing(caster.x, caster.y, skill.range, skill.effect.color);
    return true;
  }

  /**
   * Arise: chọn xác bóng chưa dùng gần nhất trong tầm rồi giao cho `onArise` quyết định
   * (đội đầy thì từ chối, còn lại tung xúc xắc thành công/thất bại). Không có xác hoặc bị từ chối
   * thì không tốn MP và không bị cooldown.
   */
  castArise(skill, caster, { corpses = [], onArise }) {
    if (!onArise) return false;
    let target = null;
    let targetDist = skill.range;
    for (const corpse of corpses) {
      if (corpse.consumed) continue;
      const d = distance(caster.x, caster.y, corpse.x, corpse.y);
      if (d < targetDist) {
        target = corpse;
        targetDist = d;
      }
    }
    if (!target) return false;
    return onArise(target, skill) !== false;
  }
}
