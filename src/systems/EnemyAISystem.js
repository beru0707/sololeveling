// AI quái thường, máy trạng thái đơn giản:
//   idle   -> thấy mục tiêu trong aggroRange thì đuổi
//   chase  -> đuổi tới tầm đánh; hết hồi chiêu thì chuyển sang attack
// Mục tiêu là người chơi hoặc quân bóng (allies), lấy cái gần nhất.
//   attack -> windup (gồng, hiện cảnh báo, người chơi có thể né) -> trúng đòn -> recover
//   hurt   -> khựng khi bị đánh, rồi quay lại chase
//   dead   -> mờ dần, scene xóa khi `removable`

import { distance, normalize } from '../utils/MathUtils.js';

const RECOVER_TIME = 0.35; // Khựng sau khi đánh, là cơ hội để người chơi phản công
const STRIKE_LENIENCY = 8; // Người chơi thoát hẳn ra ngoài tầm + giá trị này mới né được đòn
const MONSTER_KNOCKBACK = 220;

export class EnemyAISystem {
  constructor(combat) {
    this.combat = combat;
  }

  /** @param {object[]} [allies] Quân bóng cũng bị quái nhắm tới */
  update(monsters, player, deltaTime, bounds, allies = []) {
    for (const monster of monsters) {
      if (monster.isBoss) continue; // Boss do BossAISystem điều khiển (chỉ nhắm người chơi)
      monster.update(deltaTime, bounds);
      this.think(monster, player, deltaTime, bounds, allies);
    }
    this.separate(monsters, bounds);
  }

  think(monster, player, deltaTime, bounds, allies = []) {
    if (monster.state === 'dead' || monster.stunned) return;

    if (monster.state === 'attack') {
      this.updateAttack(monster, deltaTime);
      return;
    }
    if (monster.state === 'hurt') {
      monster.stateTimer -= deltaTime;
      if (monster.stateTimer <= 0) monster.state = 'chase';
      return;
    }

    const target = this.pickTarget(monster, player, allies);
    if (!target) {
      if (monster.state === 'chase') monster.state = 'idle'; // Không còn ai để đánh
      return;
    }

    const dist = distance(monster.x, monster.y, target.x, target.y);
    const dir = normalize(target.x - monster.x, target.y - monster.y);
    const reach = monster.attackRange + monster.radius + target.radius;

    if (monster.state === 'idle') {
      if (dist <= monster.aggroRange) monster.state = 'chase';
    } else if (monster.state === 'chase') {
      monster.facing = dir;
      if (dist <= reach) {
        if (monster.attackCooldownLeft <= 0) this.beginAttack(monster, target);
      } else {
        const speed = monster.speed * monster.statusSpeed;
        monster.x += dir.x * speed * deltaTime;
        monster.y += dir.y * speed * deltaTime;
        monster.clampTo(bounds);
      }
    }
  }

  /** Mục tiêu sống gần nhất trong số người chơi và quân bóng; null nếu không còn ai. */
  pickTarget(monster, player, allies) {
    let best = null;
    let bestDist = Infinity;
    for (const candidate of [player, ...allies]) {
      if (candidate.isDead) continue;
      const d = distance(monster.x, monster.y, candidate.x, candidate.y);
      if (d < bestDist) {
        best = candidate;
        bestDist = d;
      }
    }
    return best;
  }

  beginAttack(monster, target) {
    monster.attackTarget = target;
    monster.state = 'attack';
    monster.attackPhase = 'windup';
    monster.stateTimer = monster.windup;
  }

  updateAttack(monster, deltaTime) {
    monster.stateTimer -= deltaTime;
    if (monster.stateTimer > 0) return;

    if (monster.attackPhase === 'windup') {
      // Đòn trúng nếu mục tiêu vẫn trong tầm (và không đang bất tử, do CombatSystem xử lý)
      const target = monster.attackTarget;
      if (target && !target.isDead) {
        const reach = monster.attackRange + monster.radius + target.radius;
        if (distance(monster.x, monster.y, target.x, target.y) <= reach + STRIKE_LENIENCY) {
          this.combat.dealDamage(monster, target, { knockback: MONSTER_KNOCKBACK });
        }
      }
      monster.attackCooldownLeft = monster.attackCooldown;
      monster.attackPhase = 'recover';
      monster.recoverTime = RECOVER_TIME;
      monster.stateTimer = RECOVER_TIME;
    } else {
      monster.state = 'chase';
      monster.attackPhase = null;
    }
  }

  /** Đẩy các quái đang chồng lên nhau ra để không dồn thành một cục. */
  separate(monsters, bounds) {
    for (let i = 0; i < monsters.length; i += 1) {
      const a = monsters[i];
      if (a.isDead) continue;
      for (let j = i + 1; j < monsters.length; j += 1) {
        const b = monsters[j];
        if (b.isDead) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        const overlap = a.radius + b.radius - dist;
        if (overlap > 0) {
          // Boss nặng hơn: quái thường bị đẩy ra, boss đứng yên
          const pushA = b.isBoss ? overlap : a.isBoss ? 0 : overlap / 2;
          const pushB = a.isBoss ? overlap : b.isBoss ? 0 : overlap / 2;
          a.x -= (dx / dist) * pushA;
          a.y -= (dy / dist) * pushA;
          b.x += (dx / dist) * pushB;
          b.y += (dy / dist) * pushB;
          a.clampTo(bounds);
          b.clampTo(bounds);
        }
      }
    }
  }
}
