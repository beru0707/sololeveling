// AI quân bóng, đơn giản:
//   - Có quái sống: lao tới đánh con gần nhất (pháp sư đứng xa bắn và lùi lại nếu bị áp sát).
//   - Hết quái: về đứng cạnh người chơi theo vị trí riêng của mình trong đội hình.
// Kỹ năng (theo vai trò) tự tung khi hết hồi chiêu; lệnh chỉ huy đổi cách chọn mục tiêu.
// Đòn đánh gây sát thương tức thì qua CombatSystem (không có gồng đòn như quái).

import { distance, normalize } from '../utils/MathUtils.js';
import { SHADOW_COMMANDS } from '../data/shadowSkillData.js';

const FORMATION_RADIUS = 70; // Khoảng cách tới người chơi khi đứng đội hình
const FORMATION_TOLERANCE = 24;
const RING_SIZE = 7; // Quân đông thì đứng thành nhiều vòng
const RING_GAP = 38;
const CATCH_UP_DISTANCE = 220; // Xa hơn mức này thì chạy nhanh hơn để bắt kịp
const CATCH_UP_BOOST = 1.5;
const RANGED_RETREAT_RATIO = 0.45; // Pháp sư lùi khi địch gần hơn tỉ lệ này của tầm bắn

export class ShadowAISystem {
  /**
   * @param {CombatSystem} combat
   * @param {{onAttack?: (shadow: object, target: object) => void}} [options]
   *   onAttack được gọi mỗi lần quân bóng ra đòn, để scene thêm hiệu ứng.
   */
  constructor(combat, { onAttack = () => {}, onSkill = () => {} } = {}) {
    this.combat = combat;
    this.onAttack = onAttack;
    this.onSkill = onSkill;
    this.command = SHADOW_COMMANDS[0];
  }

  /** Đổi lệnh theo id; id lạ thì về lệnh mặc định. */
  setCommand(id) {
    this.command = SHADOW_COMMANDS.find((command) => command.id === id) ?? SHADOW_COMMANDS[0];
    return this.command;
  }

  cycleCommand() {
    return this.setCommand(SHADOW_COMMANDS[(SHADOW_COMMANDS.indexOf(this.command) + 1) % SHADOW_COMMANDS.length].id);
  }

  update(shadows, monsters, player, deltaTime, bounds) {
    shadows.forEach((shadow, index) => {
      shadow.damageTakenScale = this.command.damageTaken ?? 1;
      shadow.update(deltaTime, bounds);
      this.think(shadow, index, shadows.length, monsters, player, deltaTime, bounds);
    });
    this.separate(shadows, bounds);
  }

  think(shadow, index, count, monsters, player, deltaTime, bounds) {
    if (shadow.state === 'dead' || shadow.stunned) return;

    const target = this.chooseTarget(shadow, monsters, player);
    if (!target) {
      shadow.state = 'follow';
      this.moveToFormation(shadow, index, count, player, deltaTime, bounds);
      return;
    }

    shadow.state = 'attack';
    const dist = distance(shadow.x, shadow.y, target.x, target.y);
    const dir = normalize(target.x - shadow.x, target.y - shadow.y);
    const reach = shadow.attackRange + shadow.radius + target.radius;
    shadow.facing = dir;

    if (shadow.skill && shadow.skillCooldownLeft <= 0 && dist <= shadow.skill.range + shadow.radius + target.radius) {
      this.useSkill(shadow, target, monsters, bounds);
      return;
    }

    if (shadow.ranged && dist < reach * RANGED_RETREAT_RATIO) {
      this.move(shadow, -dir.x, -dir.y, shadow.speed, deltaTime, bounds); // Lùi để giữ khoảng cách
    } else if (dist > reach) {
      this.move(shadow, dir.x, dir.y, shadow.speed, deltaTime, bounds);
    }

    if (dist <= reach && shadow.attackCooldownLeft <= 0) this.attack(shadow, target);
  }

  /** Mục tiêu theo lệnh đang dùng. */
  chooseTarget(shadow, monsters, player) {
    const { leash, focus } = this.command;
    if (focus) return this.findTarget(player, monsters);
    if (!leash) return this.findTarget(shadow, monsters);
    const near = monsters.filter((m) => distance(player.x, player.y, m.x, m.y) <= leash + m.radius);
    return this.findTarget(shadow, near);
  }

  useSkill(shadow, target, monsters, bounds) {
    const { skill } = shadow;
    shadow.skillCooldownLeft = skill.cooldown;
    shadow.attackCooldownLeft = shadow.attackCooldown;
    shadow.attackFlash = 0.15;
    const from = { x: shadow.x, y: shadow.y };
    if (skill.blink) {
      const dir = normalize(target.x - shadow.x, target.y - shadow.y);
      const gap = shadow.radius + target.radius;
      shadow.x = target.x + dir.x * gap;
      shadow.y = target.y + dir.y * gap;
      shadow.clampTo(bounds);
      shadow.facing = normalize(target.x - shadow.x, target.y - shadow.y);
    }
    const centre = skill.center === 'self' ? shadow : target;
    const center = { x: centre.x, y: centre.y };
    const victims = skill.radius > 0
      ? monsters.filter((m) => !m.isDead && distance(center.x, center.y, m.x, m.y) <= skill.radius + m.radius)
      : [target];
    for (const victim of victims) {
      this.combat.dealDamage(shadow, victim, {
        multiplier: skill.damageMultiplier,
        knockback: skill.knockback,
        fromX: shadow.x,
        fromY: shadow.y,
        inflicts: skill.inflicts,
      });
    }
    this.onSkill(shadow, skill, { from, center });
  }

  /** Quái sống gần nhất (kể cả boss và quái triệu hồi). */
  findTarget(shadow, monsters) {
    let best = null;
    let bestDist = Infinity;
    for (const monster of monsters) {
      if (monster.isDead) continue;
      const d = distance(shadow.x, shadow.y, monster.x, monster.y);
      if (d < bestDist) {
        best = monster;
        bestDist = d;
      }
    }
    return best;
  }

  attack(shadow, target) {
    shadow.attackCooldownLeft = shadow.attackCooldown;
    shadow.attackFlash = 0.15;
    this.combat.dealDamage(shadow, target, {
      multiplier: 1,
      knockback: shadow.knockback,
      fromX: shadow.x,
      fromY: shadow.y,
    });
    this.onAttack(shadow, target);
  }

  /** Về vị trí đội hình: các quân bóng chia đều quanh người chơi, phía sau theo hướng nhìn. */
  moveToFormation(shadow, index, count, player, deltaTime, bounds) {
    const ring = Math.floor(index / RING_SIZE);
    const inRing = Math.min(RING_SIZE, count - ring * RING_SIZE);
    const radius = FORMATION_RADIUS + ring * RING_GAP;
    const spread = Math.PI / Math.max(inRing, 1);
    const base = Math.atan2(-player.facing.y, -player.facing.x); // Phía sau lưng người chơi
    const angle = base + ((index % RING_SIZE) - (inRing - 1) / 2) * spread;
    const slotX = player.x + Math.cos(angle) * radius;
    const slotY = player.y + Math.sin(angle) * radius;

    const dist = distance(shadow.x, shadow.y, slotX, slotY);
    if (dist <= FORMATION_TOLERANCE) return;
    const dir = normalize(slotX - shadow.x, slotY - shadow.y);
    const boost = dist > CATCH_UP_DISTANCE ? CATCH_UP_BOOST : 1;
    this.move(shadow, dir.x, dir.y, shadow.speed * boost, deltaTime, bounds);
    shadow.facing = dir;
  }

  move(shadow, dx, dy, speed, deltaTime, bounds) {
    const actual = speed * shadow.statusSpeed;
    shadow.x += dx * actual * deltaTime;
    shadow.y += dy * actual * deltaTime;
    shadow.clampTo(bounds);
  }

  /** Đẩy các quân bóng đang chồng lên nhau ra. */
  separate(shadows, bounds) {
    for (let i = 0; i < shadows.length; i += 1) {
      const a = shadows[i];
      if (a.isDead) continue;
      for (let j = i + 1; j < shadows.length; j += 1) {
        const b = shadows[j];
        if (b.isDead) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        const overlap = a.radius + b.radius - dist;
        if (overlap <= 0) continue;
        const push = overlap / 2;
        a.x -= (dx / dist) * push;
        a.y -= (dy / dist) * push;
        b.x += (dx / dist) * push;
        b.y += (dy / dist) * push;
        a.clampTo(bounds);
        b.clampTo(bounds);
      }
    }
  }
}
