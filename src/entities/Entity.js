// Lớp cơ sở cho mọi thực thể trong chiến đấu (người chơi, quái, boss, quân bóng).
// Giữ vị trí, vùng va chạm hình tròn, HP và các bộ đếm chiến đấu dùng chung
// (bất tử sau khi trúng đòn, nháy trắng, knockback). Công thức sát thương nằm ở CombatSystem.
//
// Lớp con tự khai báo atk / def / crit (xem Player và Monster).

import { clamp } from '../utils/MathUtils.js';

const KNOCKBACK_FRICTION = 9; // Càng lớn lực đẩy càng tắt nhanh

export class Entity {
  constructor({ x = 0, y = 0, radius = 16, maxHp = 1 } = {}) {
    this.x = x;
    this.y = y;
    this.radius = radius;
    this.maxHp = maxHp;
    this.hp = maxHp;
    this.facing = { x: 1, y: 0 };

    this.hitInvincibility = 0; // Thời gian bất tử sau mỗi lần trúng đòn (giây)
    this.invincibleTime = 0;
    this.hitFlash = 0;
    this.knockbackResist = 1;
    this.knockbackVel = { x: 0, y: 0 };

    this.statuses = new Map(); // Trạng thái đang chịu (StatusSystem quản lý)
    this.statusSpeed = 1; // Hệ số tốc độ do trạng thái (StatusSystem ghi mỗi khung)
    this.stunned = false; // Choáng: không di chuyển, không ra đòn
  }

  get isDead() {
    return this.hp <= 0;
  }

  get isInvincible() {
    return this.invincibleTime > 0;
  }

  /** Đẩy lùi theo hướng (dx, dy) với lực `force` (pixel/giây). */
  applyKnockback(dx, dy, force) {
    const length = Math.hypot(dx, dy) || 1;
    const strength = force * this.knockbackResist;
    this.knockbackVel.x = (dx / length) * strength;
    this.knockbackVel.y = (dy / length) * strength;
  }

  /** Cập nhật các bộ đếm chiến đấu và di chuyển do knockback; giữ thực thể trong phòng. */
  tickCombatTimers(deltaTime, bounds) {
    this.invincibleTime = Math.max(0, this.invincibleTime - deltaTime);
    this.hitFlash = Math.max(0, this.hitFlash - deltaTime);

    const kv = this.knockbackVel;
    if (kv.x !== 0 || kv.y !== 0) {
      this.x += kv.x * deltaTime;
      this.y += kv.y * deltaTime;
      const decay = Math.exp(-KNOCKBACK_FRICTION * deltaTime);
      kv.x *= decay;
      kv.y *= decay;
      if (Math.hypot(kv.x, kv.y) < 5) {
        kv.x = 0;
        kv.y = 0;
      }
    }
    if (bounds) this.clampTo(bounds);
  }

  /** Khoảng từ tâm tới đỉnh hình vẽ. Lớp con ghi đè khi hình cao hơn vùng va chạm. */
  get topExtent() {
    return this.radius;
  }

  /** Giữ y trong phòng: đỉnh hình không vượt mép trên, bàn chân (y + radius) xuống được sát mép dưới. */
  clampY(y, bounds) {
    return clamp(y, this.topExtent, bounds.height - this.radius);
  }

  clampTo(bounds) {
    this.x = clamp(this.x, this.radius, bounds.width - this.radius);
    this.y = this.clampY(this.y, bounds);
  }

  /** Được CombatSystem gọi khi trúng đòn mà chưa chết. `heavy` là đòn nặng (kỹ năng). */
  onHit(_info) {}

  /** Được CombatSystem gọi khi HP về 0. */
  die() {}

  render(_ctx) {}
}
