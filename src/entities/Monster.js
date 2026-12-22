// Quái thường. Chỉ giữ dữ liệu, bộ đếm và cách vẽ; quyết định hành vi do EnemyAISystem đảm nhận.
//
// Trạng thái: idle | chase | attack | hurt | dead

import { Entity } from './Entity.js';
import { createMonsterStats } from '../data/monsterData.js';
import { drawBar } from '../ui/HealthBar.js';
import { strokeWarningPulse } from '../ui/telegraph.js';
import { loadCreatureArt, artHeight, drawCreature, nextFlip, trackWalk, attackFrameIndex } from '../ui/creatureSprite.js';

const DEATH_FADE_TIME = 0.6;
const DEFAULT_RECOVER_TIME = 0.35; // AI ghi đè `recoverTime` khi bắt đầu hồi chiêu
const MONSTER_HIT_INVINCIBILITY = 0.08; // Ngắn: chặn một nhát trúng 2 lần, không chặn combo

export class Monster extends Entity {
  /**
   * @param {string} typeId Khóa trong MONSTERS
   * @param {number} floor Tầng hiện tại (để tăng chỉ số)
   * @param {object} [stats] Chỉ số tùy chỉnh (Boss truyền vào); mặc định tính theo tầng
   * @param {object} [assets] AssetManager để lấy ảnh theo `stats.sprite` (không có thì vẽ hình tròn)
   */
  constructor(typeId, floor, x, y, stats = createMonsterStats(typeId, floor), assets = null) {
    super({ x, y, radius: stats.radius, maxHp: stats.maxHp });
    this.typeId = typeId;
    this.name = stats.name;
    this.color = stats.color;

    this.atk = stats.atk;
    this.def = stats.def;
    this.crit = 0;
    this.expReward = stats.expReward;
    this.goldReward = stats.goldReward;
    this.speed = stats.speed;
    this.attackRange = stats.attackRange;
    this.attackCooldown = stats.attackCooldown;
    this.windup = stats.windup;
    this.aggroRange = stats.aggroRange;
    this.stunTime = stats.stunTime;
    this.knockbackResist = stats.knockbackResist;
    this.hitInvincibility = MONSTER_HIT_INVINCIBILITY;
    this.inflicts = stats.inflicts ?? []; // Trạng thái gây lên mục tiêu khi đòn trúng (dữ liệu)
    this.statusImmune = stats.statusImmune ?? [];

    this.state = 'idle';
    this.stateTimer = 0; // Bộ đếm dùng chung cho hurt / attack (do AI quản lý)
    this.attackPhase = null; // 'windup' | 'recover' khi state === 'attack'
    this.recoverTime = DEFAULT_RECOVER_TIME; // Tổng thời gian hồi chiêu (để vẽ khung tấn công)
    this.attackCooldownLeft = 0;
    this.attackTarget = null; // Người chơi hoặc quân bóng mà đòn đang gồng nhắm tới
    this.deathTimer = 0;
    this.bodyAlpha = 1; // Boss hạ xuống khi biến mất (dịch chuyển)
    this.isBoss = false;
    this.summoned = false; // Quái do boss triệu hồi: không cho phần thưởng

    // Hình ảnh (tùy chọn): có `sprite` trong dữ liệu và ảnh đã tải thì vẽ ảnh, không thì dùng hình tròn dự phòng
    this.art = loadCreatureArt(stats.sprite, assets);
    this.glowColor = stats.glow ?? null;
    this.flip = false;
  }

  /** Gồm cả thanh máu trên đầu (boss không có, thanh của boss nằm trên HUD). */
  get topExtent() {
    if (this.art) return Math.max(this.radius, artHeight(this.art) - this.radius) + (this.isBoss ? 0 : 13);
    return this.isBoss ? this.radius : this.radius + 13;
  }

  /** Đã chết xong và hết hiệu ứng mờ dần: scene có thể xóa. */
  get removable() {
    return this.state === 'dead' && this.deathTimer <= 0;
  }

  /** Tiến độ gồng đòn 0..1 (để vẽ cảnh báo), 0 nếu không đang gồng. */
  get telegraphProgress() {
    if (this.state !== 'attack' || this.attackPhase !== 'windup') return 0;
    return 1 - Math.max(0, this.stateTimer) / this.windup;
  }

  /** Khung bảng tấn công đang phát (-1 nếu không đánh hoặc quái không có bảng tấn công). */
  get attackFrame() {
    if (this.state !== 'attack' || !this.art?.attack) return -1;
    const total = this.attackPhase === 'windup' ? this.windup : this.recoverTime;
    return attackFrameIndex(this.art, this.attackPhase, total > 0 ? 1 - Math.max(0, this.stateTimer) / total : 1);
  }

  update(deltaTime, bounds) {
    if (this.art?.walk) trackWalk(this, deltaTime);
    this.attackCooldownLeft = Math.max(0, this.attackCooldownLeft - deltaTime);
    if (this.state === 'dead') this.deathTimer = Math.max(0, this.deathTimer - deltaTime);
    this.tickCombatTimers(deltaTime, bounds);
  }

  onHit({ heavy = true } = {}) {
    // Đang gồng đòn thì đòn nhẹ (đánh thường) không ngắt được; chỉ kỹ năng mạnh mới làm khựng.
    // Nếu không, người chơi giữ phím đánh thường sẽ khóa quái không bao giờ đánh được.
    if (this.state === 'attack' && this.attackPhase === 'windup' && !heavy) return;
    if (this.stunTime > 0) {
      this.state = 'hurt';
      this.stateTimer = this.stunTime;
      this.attackPhase = null; // Bị đánh trúng sẽ ngắt đòn đang gồng
    }
  }

  die() {
    this.state = 'dead';
    this.attackPhase = null;
    this.deathTimer = DEATH_FADE_TIME;
  }

  /** Vùng cảnh báo đòn đánh: vòng đỏ mở rộng dần tới tầm đánh. Boss ghi đè theo từng chiêu. */
  renderTelegraph(ctx, progress) {
    const reach = this.radius + this.attackRange + 14;
    ctx.fillStyle = `rgba(224, 71, 91, ${0.12 + 0.18 * progress})`;
    ctx.strokeStyle = 'rgba(224, 71, 91, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(this.x, this.y, reach, 0, Math.PI * 2);
    ctx.fill();
    strokeWarningPulse(ctx, progress);
    ctx.beginPath();
    ctx.arc(this.x, this.y, reach * progress, 0, Math.PI * 2);
    ctx.stroke();
  }

  render(ctx) {
    ctx.save();
    const fade = this.state === 'dead' ? this.deathTimer / DEATH_FADE_TIME : 1;
    ctx.globalAlpha = fade * this.bodyAlpha;

    const progress = this.telegraphProgress;
    if (progress > 0) this.renderTelegraph(ctx, progress);

    // Bóng đổ dưới chân
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + this.radius, this.radius, this.radius * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();

    if (this.art) {
      this.flip = nextFlip(this.flip, this.facing.x);
      const glow = this.glowColor ? (this.phaseIndex > 0 ? '#ff4d5e' : this.glowColor) : null;
      drawCreature(ctx, this.art, this.x, this.y + this.radius, { flip: this.flip, flashing: this.hitFlash > 0, glow, glowBlur: 16, walkTime: this.state === 'dead' ? 0 : this.walkTime, attackFrame: this.attackFrame });
      if (!this.isBoss && this.state !== 'dead') {
        drawBar(ctx, this.x - 24, this.y + this.radius - artHeight(this.art) - 8, 48, 6, this.hp / this.maxHp, '#d6334a');
      }
      ctx.restore();
      return;
    }

    // Thân quái
    if (this.typeId === 'shadow_knight') {
      ctx.shadowColor = '#7a5cff';
      ctx.shadowBlur = 14;
    }
    ctx.fillStyle = this.hitFlash > 0 ? '#ffffff' : this.color;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Mắt đỏ nhìn về phía hướng đang quay
    ctx.fillStyle = '#ff4d5e';
    const ex = this.facing.x * this.radius * 0.45;
    const ey = this.facing.y * this.radius * 0.45;
    ctx.beginPath();
    ctx.arc(this.x + ex - this.facing.y * 4, this.y + ey + this.facing.x * 4, 2.2, 0, Math.PI * 2);
    ctx.arc(this.x + ex + this.facing.y * 4, this.y + ey - this.facing.x * 4, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Thanh máu trên đầu (boss có thanh riêng trên HUD)
    if (!this.isBoss && this.state !== 'dead') {
      drawBar(ctx, this.x - 24, this.y - this.radius - 13, 48, 6, this.hp / this.maxHp, '#d6334a');
    }
    ctx.restore();
  }
}
