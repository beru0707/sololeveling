// Người chơi: di chuyển, né, lướt (di chuyển cưỡng bức do kỹ năng) và vẽ chính mình.
// Sát thương, kỹ năng, lên cấp, lưu game do các system riêng xử lý.

import { Entity } from './Entity.js';
import { PLAYER_BASE, DODGE } from '../data/playerData.js';
import { PLAYER_SPRITE, PLAYER_WALK } from '../data/assetManifest.js';
import { normalize } from '../utils/MathUtils.js';

const PLAYER_HIT_INVINCIBILITY = 0.7; // Bất tử ngắn sau khi bị đánh để không bị "combo chết"

export class Player extends Entity {
  constructor(x, y, stats = {}) {
    super({ x, y, radius: 14, maxHp: stats.maxHp ?? PLAYER_BASE.maxHp });
    this.stats = { ...PLAYER_BASE, ...stats };
    this.mp = this.stats.maxMp;
    this.hitInvincibility = PLAYER_HIT_INVINCIBILITY;

    this.cooldowns = {}; // skillId -> giây còn lại (SkillSystem quản lý)
    this.skillLevels = { ...(stats.skillLevels ?? {}) }; // skillId -> cấp (thiếu = 1), xem skillUpgradeData.js
    this.skillBranches = { ...(stats.skillBranches ?? {}) }; // skillId -> id nhánh đã chọn
    this.dodgeTimeLeft = 0;
    this.dodgeCooldownLeft = 0;
    this.dodgeDirection = { x: 1, y: 0 };
    this.forcedMove = null; // { x, y, speed, time } do kỹ năng Lướt / Đột kích bóng
    this.sprite = null; // { image, flash } nếu có ảnh; không có thì vẽ hình tròn dự phòng
    this.walk = null; // { image, flash } bảng animation đi bộ (ưu tiên hơn sprite đơn)
    this.walkTime = 0; // Giây đã đi liên tục, để chọn khung hình
  }

  /** Gắn bảng animation đi bộ (từ AssetManager). Truyền null để quay về sprite đơn. */
  setWalkSheet(image, flash = null) {
    this.walk = image ? { image, flash } : null;
  }

  /** Khung hình hiện tại: đang di chuyển thì phát vòng lặp; idleFrame chỉ dùng khi không có ảnh đơn để đứng yên. */
  get walkFrame() {
    if (this.walkTime <= 0) return PLAYER_WALK.idleFrame;
    return Math.floor(this.walkTime * PLAYER_WALK.fps) % PLAYER_WALK.frames;
  }

  /** Gắn ảnh nhân vật (từ AssetManager). Truyền null để dùng hình vẽ dự phòng. */
  setSprite(image, flash = null) {
    this.sprite = image ? { image, flash } : null;
  }

  /** Đỉnh đầu tính từ tâm: ảnh vẽ từ bàn chân (y + radius) lên. */
  get topExtent() {
    return Math.max(PLAYER_SPRITE.height, PLAYER_WALK.height) - this.radius;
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
    if (this.stunned) { // Choáng: không đi, không né (lướt đang dở vẫn chạy nốt)
      moveAxis = { x: 0, y: 0 };
      dodgePressed = false;
    }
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

    // Animation đi bộ chạy khi đang di chuyển (kể cả né / lướt); đứng yên thì về khung idle
    const moving = isMoving || this.isDodging || Boolean(this.forcedMove);
    // Nhịp bước theo tốc độ thật: lướt / né nhanh hơn đi bộ thì phát khung nhanh theo (tối đa gấp đôi) để chân không trượt
    let walkRate = 1;
    if (this.forcedMove) walkRate = Math.min(2, Math.max(1, this.forcedMove.speed / this.stats.spd));
    else if (this.isDodging) walkRate = Math.min(2, DODGE.speedMultiplier);
    this.walkTime = moving ? this.walkTime + deltaTime * walkRate : 0;

    if (this.forcedMove) {
      const move = this.forcedMove;
      const step = Math.min(deltaTime, move.time);
      this.x += move.x * move.speed * step;
      this.y += move.y * move.speed * step;
      move.time -= step;
      if (move.time <= 1e-9) this.forcedMove = null;
    } else if (this.isDodging) {
      this.dodgeTimeLeft = Math.max(0, this.dodgeTimeLeft - deltaTime);
      const speed = this.stats.spd * DODGE.speedMultiplier * this.statusSpeed;
      this.x += this.dodgeDirection.x * speed * deltaTime;
      this.y += this.dodgeDirection.y * speed * deltaTime;
    } else if (isMoving) {
      this.x += dir.x * this.stats.spd * this.statusSpeed * deltaTime;
      this.y += dir.y * this.stats.spd * this.statusSpeed * deltaTime;
    }

    // Knockback, bộ đếm bất tử và giữ nhân vật trong phòng
    this.tickCombatTimers(deltaTime, bounds);
  }

  render(ctx) {
    ctx.save();
    // Bóng đổ dưới chân
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + this.radius, this.radius, this.radius * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Mờ khi né/lướt; nhấp nháy khi đang bất tử sau bị đánh; mờ hẳn khi chết
    let alpha = 1;
    if (this.isDead) alpha = 0.35;
    else if (this.isDodging || this.forcedMoveTime > 0) alpha = 0.45;
    else if (this.invincibleTime > 0) alpha = Math.floor(this.invincibleTime * 20) % 2 === 0 ? 0.5 : 1;
    ctx.globalAlpha = alpha;

    ctx.shadowColor = 'rgba(122, 92, 255, 0.6)';
    ctx.shadowBlur = this.sprite ? 6 : 16; // Sprite: quầng nhẹ để viền vẫn sắc nét
    // Đứng yên: ảnh đơn nhân vật gốc. Đang di chuyển: bảng đi bộ. Thiếu ảnh nào thì dùng cái còn lại.
    const walking = this.walkTime > 0;
    if (this.walk && (walking || !this.sprite)) this.renderWalk(ctx);
    else if (this.sprite) this.renderSprite(ctx);
    else this.renderFallbackBody(ctx);
    ctx.restore();
  }

  /** Vẽ ảnh nhân vật: chân đặt tại đáy vùng va chạm, lật theo hướng nhìn, nháy trắng khi trúng đòn. */
  renderSprite(ctx) {
    const { image, flash } = this.sprite;
    const height = PLAYER_SPRITE.height;
    const width = (image.width / image.height) * height;
    const facingLeft = this.facing.x < 0;

    ctx.translate(this.x, this.y + this.radius);
    if (facingLeft) ctx.scale(-1, 1);
    // Lật thì điểm neo chân cũng lật theo, nên luôn dịch theo anchorX của ảnh chưa lật
    const left = -width * PLAYER_SPRITE.anchorX;
    const top = -height;
    ctx.drawImage(image, left, top, width, height);
    if (this.hitFlash > 0 && flash) {
      ctx.shadowBlur = 0;
      ctx.globalAlpha *= 0.8;
      ctx.drawImage(flash, left, top, width, height);
    }
  }

  /** Vẽ một khung của bảng đi bộ; cách đặt chân, lật hướng và nháy trắng giống renderSprite. */
  renderWalk(ctx) {
    const { image, flash } = this.walk;
    const frameW = image.width / PLAYER_WALK.cols;
    const frameH = image.height / PLAYER_WALK.rows;
    const frame = this.walkFrame;
    const sx = (frame % PLAYER_WALK.cols) * frameW;
    const sy = Math.floor(frame / PLAYER_WALK.cols) * frameH;
    const height = PLAYER_WALK.height;
    const width = (frameW / frameH) * height;

    ctx.translate(this.x, this.y + this.radius);
    if (this.facing.x < 0) ctx.scale(-1, 1);
    const left = -width * PLAYER_WALK.anchorX;
    const top = -height;
    ctx.drawImage(image, sx, sy, frameW, frameH, left, top, width, height);
    if (this.hitFlash > 0 && flash) {
      ctx.shadowBlur = 0;
      ctx.globalAlpha *= 0.8;
      ctx.drawImage(flash, sx, sy, frameW, frameH, left, top, width, height);
    }
  }

  /** Hình dự phòng khi chưa có ảnh: hình tròn tím kèm chấm chỉ hướng nhìn. */
  renderFallbackBody(ctx) {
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
  }
}
