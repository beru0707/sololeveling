// Người chơi: chỉ lo di chuyển, né và vẽ chính mình.
// Chiến đấu, lên cấp, lưu game do các system riêng xử lý (các phase sau).

import { Entity } from './Entity.js';
import { PLAYER_BASE, DODGE } from '../data/playerData.js';
import { clamp, normalize } from '../utils/MathUtils.js';

export class Player extends Entity {
  constructor(x, y, stats = {}) {
    super({ x, y, radius: 14, maxHp: stats.maxHp ?? PLAYER_BASE.maxHp });
    this.stats = { ...PLAYER_BASE, ...stats };
    this.mp = this.stats.maxMp;

    this.dodgeTimeLeft = 0;
    this.dodgeCooldownLeft = 0;
    this.dodgeDirection = { x: 1, y: 0 };
  }

  get isDodging() {
    return this.dodgeTimeLeft > 0;
  }

  /** Đang né thì bất tử (i-frame). */
  get isInvincible() {
    return this.isDodging;
  }

  /**
   * @param {number} deltaTime
   * @param {{x:number,y:number}} moveAxis Trục di chuyển từ InputManager
   * @param {boolean} dodgePressed
   * @param {{width:number,height:number}} bounds Giới hạn phòng
   */
  update(deltaTime, moveAxis, dodgePressed, bounds) {
    this.dodgeCooldownLeft = Math.max(0, this.dodgeCooldownLeft - deltaTime);

    const dir = normalize(moveAxis.x, moveAxis.y);
    const isMoving = dir.x !== 0 || dir.y !== 0;
    if (isMoving) this.facing = dir;

    if (dodgePressed && !this.isDodging && this.dodgeCooldownLeft === 0) {
      this.dodgeTimeLeft = DODGE.duration;
      this.dodgeCooldownLeft = DODGE.cooldown;
      // Né theo hướng đang bấm; không bấm thì né theo hướng nhìn
      this.dodgeDirection = isMoving ? dir : { ...this.facing };
    }

    if (this.isDodging) {
      this.dodgeTimeLeft = Math.max(0, this.dodgeTimeLeft - deltaTime);
      const speed = this.stats.spd * DODGE.speedMultiplier;
      this.x += this.dodgeDirection.x * speed * deltaTime;
      this.y += this.dodgeDirection.y * speed * deltaTime;
    } else if (isMoving) {
      this.x += dir.x * this.stats.spd * deltaTime;
      this.y += dir.y * this.stats.spd * deltaTime;
    }

    // Giữ nhân vật trong phòng
    this.x = clamp(this.x, this.radius, bounds.width - this.radius);
    this.y = clamp(this.y, this.radius, bounds.height - this.radius);
  }

  render(ctx) {
    ctx.save();
    // Bóng dưới chân
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + this.radius, this.radius, this.radius * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Thân: mờ đi khi đang né để người chơi thấy rõ i-frame
    ctx.globalAlpha = this.isDodging ? 0.45 : 1;
    ctx.shadowColor = '#7a5cff';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#1b1538';
    ctx.strokeStyle = '#a58bff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Chấm chỉ hướng nhìn
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#d9d4f2';
    ctx.beginPath();
    ctx.arc(
      this.x + this.facing.x * this.radius * 0.6,
      this.y + this.facing.y * this.radius * 0.6,
      3, 0, Math.PI * 2,
    );
    ctx.fill();
    ctx.restore();
  }
}
