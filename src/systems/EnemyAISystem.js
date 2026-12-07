// AI quái thường, máy trạng thái đơn giản:
//   idle   -> thấy người chơi trong aggroRange thì đuổi
//   chase  -> đuổi tới tầm đánh; hết hồi chiêu thì chuyển sang attack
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

  update(monsters, player, deltaTime, bounds) {
    for (const monster of monsters) {
      if (monster.isBoss) continue; // Boss do BossAISystem điều khiển
      monster.update(deltaTime, bounds);
      this.think(monster, player, deltaTime, bounds);
    }
    this.separate(monsters, bounds);
  }

  think(monster, player, deltaTime, bounds) {
    if (monster.state === 'dead') return;

    const dist = distance(monster.x, monster.y, player.x, player.y);
    const dir = normalize(player.x - monster.x, player.y - monster.y);
    const reach = monster.attackRange + monster.radius + player.radius;

    switch (monster.state) {
      case 'idle':
        if (!player.isDead && dist <= monster.aggroRange) monster.state = 'chase';
        break;

      case 'chase':
        if (player.isDead) {
          monster.state = 'idle';
          break;
        }
        monster.facing = dir;
        if (dist <= reach) {
          if (monster.attackCooldownLeft <= 0) this.beginAttack(monster);
        } else {
          monster.x += dir.x * monster.speed * deltaTime;
          monster.y += dir.y * monster.speed * deltaTime;
          monster.clampTo(bounds);
        }
        break;

      case 'attack':
        this.updateAttack(monster, player, deltaTime, reach);
        break;

      case 'hurt':
        monster.stateTimer -= deltaTime;
        if (monster.stateTimer <= 0) monster.state = 'chase';
        break;

      default:
        break;
    }
  }

  beginAttack(monster) {
    monster.state = 'attack';
    monster.attackPhase = 'windup';
    monster.stateTimer = monster.windup;
  }

  updateAttack(monster, player, deltaTime, reach) {
    monster.stateTimer -= deltaTime;
    if (monster.stateTimer > 0) return;

    if (monster.attackPhase === 'windup') {
      // Đòn đánh trúng nếu người chơi vẫn trong tầm (và không đang bất tử, do CombatSystem xử lý)
      if (!player.isDead && distance(monster.x, monster.y, player.x, player.y) <= reach + STRIKE_LENIENCY) {
        this.combat.dealDamage(monster, player, { knockback: MONSTER_KNOCKBACK });
      }
      monster.attackCooldownLeft = monster.attackCooldown;
      monster.attackPhase = 'recover';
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
