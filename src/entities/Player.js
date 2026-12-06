// Người chơi: di chuyển, né, lướt (di chuyển cưỡng bức do kỹ năng) và vẽ chính mình.
// Sát thương, kỹ năng, lên cấp, lưu game do các system riêng xử lý.

import { Entity } from './Entity.js';
import { PLAYER_BASE, DODGE } from '../data/playerData.js';
import { normalize } from '../utils/MathUtils.js';

const PLAYER_HIT_INVINCIBILITY = 0.7; // Bất tử ngắn sau khi bị đánh để không bị "combo chết"

export class Player extends Entity {
  constructor(x, y, stats = {}) {
    super({ x, y, radius: 14, maxHp: stats.maxHp ?? PLAYER_BASE.maxHp });
    this.stats = { ...PLAYER_BASE, ...stats };
    this.mp = this.stats.maxMp;
    this.hitInvincibility = PLAYER_HIT_INVINCIBILITY;

    this.cooldowns = {}; // skillId -> giây còn lại (SkillSystem quản lý)
    this.dodgeTimeLeft = 0;
    this.dodgeCooldownLeft = 0;
    this.dodgeDirection = { x: 1, y: 0 };
    this.forcedMove = null; // { x, y, speed, time } do kỹ năng Lướt / Đột kích bóng
  }

  get atk() { return this.stats.atk; }
  get def() { return this.stats.def; }
  get crit() { return this.stats.crit; }

  get isDodging() {
    return this.dodgeTimeLeft > 0;
  }

  get forcedMoveTime() {
    return this.forcedMove ? this.forcedMove.time : 0;
  }

  /** Bất tử khi né, khi đang lướt, hoặc ngay sau khi bị đánh (i-frame). */
  get isInvincible() {
    return this.isDodging || this.forcedMoveTime > 0 || this.invincibleTime > 0;
  }

  /** Bắt đầu di chuyển cưỡng bức `distance` pixel trong `duration` giây theo hướng `dir`. */
  startForcedMove(dir, distance, duration) {
    this.forcedMove = { x: dir.x, y: dir.y, speed: distance / duration, time: duration };
  }

  /** Hồi sinh đầy HP/MP tại vị trí mới. */
  respawn(x, y) {
    this.x = x;
    this.y = y;
    this.hp = this.maxHp;
    this.mp = this.stats.maxMp;
    this.invincibleTime = 1; // Bất tử ngắn sau khi hồi sinh
    this.knockbackVel = { x: 0, y: 0 };
    this.forcedMove = null;
    this.dodgeTimeLeft = 0;
    this.cooldowns = {};
  }

  /**
   * @param {number} deltaTime
   * @param {{x:number,y:number}} moveAxis Trục di chuyển từ InputManager
   * @param {boolean} dodgePressed
   * @param {{width:number,height:number}} bounds Giới hạn phòng
   */
  update(deltaTime, moveAxis, dodgePressed, bounds) {
    this.dodgeCooldownLeft = Math.max(0, this.dodgeCooldownLeft - deltaTime);
    this.mp = Math.min(this.stats.maxMp, this.mp + this.stats.mpRegen * deltaTime);

    if (this.isDead) {
      this.tickCombatTimers(deltaTime, bounds);
      return;
    }

    const dir = normalize(moveAxis.x, moveAxis.y);
    const isMoving = dir.x !== 0 || dir.y !== 0;
    if (isMoving) this.facing = dir;

    const canDodge = !this.isDodging && !this.forcedMove && this.dodgeCooldownLeft === 0;
    if (dodgePressed && canDodge) {
      this.dodgeTimeLeft = DODGE.duration;
      this.dodgeCooldownLeft = DODGE.cooldown;
      // Né theo hướng đang bấm; không bấm thì né theo hướng nhìn
      this.dodgeDirection = isMoving ? dir : { ...this.facing };
    }

    if (this.forcedMove) {
      const move = this.forcedMove;
      const step = Math.min(deltaTime, move.time);
      this.x += move.x * move.speed * step;
      this.y += move.y * move.speed * step;
      move.time -= step;
      if (move.time <= 1e-9) this.forcedMove = null;
    } else if (this.isDodging) {
      this.dodgeTimeLeft = Math.max(0, this.dodgeTimeLeft - deltaTime);
      const speed = this.stats.spd * DODGE.speedMultiplier;
      this.x += this.dodgeDirection.x * speed * deltaTime;
      this.y += this.dodgeDirection.y * speed * deltaTime;
    } else if (isMoving) {
      this.x += dir.x * this.stats.spd * deltaTime;
      this.y += dir.y * this.stats.spd * deltaTime;
    }

    // Knockback, bộ đếm bất tử và giữ nhân vật trong phòng
    this.tickCombatTimers(deltaTime, bounds);
  }

  render(ctx) {
    ctx.save();
    // Bóng dưới chân
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + this.radius, this.radius, this.radius * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Mờ khi né/lướt; nhấp nháy khi đang bất tử sau bị đánh; mờ hẳn khi chết
    let alpha = 1;
    if (this.isDead) alpha = 0.35;
    else if (this.isDodging || this.forcedMoveTime > 0) alpha = 0.45;
    else if (this.invincibleTime > 0) alpha = Math.floor(this.invincibleTime * 20) % 2 === 0 ? 0.5 : 1;
    ctx.globalAlpha = alpha;

    ctx.shadowColor = '#7a5cff';
    ctx.shadowBlur = 16;
    ctx.fillStyle = this.hitFlash > 0 ? '#ffffff' : '#1b1538';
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
