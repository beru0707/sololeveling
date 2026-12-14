// Quân bóng: đồng minh chiến đấu bên cạnh người chơi. Chỉ giữ dữ liệu, bộ đếm và cách vẽ;
// hành vi do ShadowAISystem quyết định, chỉ số do ShadowSystem.getCombatStats() tính.

import { Entity } from './Entity.js';
import { drawBar } from '../ui/HealthBar.js';
import { loadCreatureArt, artHeight, drawCreature, nextFlip, trackWalk } from '../ui/creatureSprite.js';

const DEATH_FADE_TIME = 0.7;
const SHADOW_HIT_INVINCIBILITY = 0.25;

export class ShadowSoldier extends Entity {
  /**
   * @param {object} stats Kết quả của ShadowSystem.getCombatStats()
   * @param {object} [assets] AssetManager để lấy ảnh theo `stats.sprite` (không có thì vẽ khối bóng dự phòng)
   */
  constructor(stats, x, y, assets = null) {
    super({ x, y, radius: stats.radius, maxHp: stats.maxHp });
    this.id = stats.id;
    this.name = stats.name;
    this.level = stats.level;
    this.role = stats.role;
    this.color = stats.color;
    this.rankColor = stats.rankColor ?? stats.color;
    this.rankTier = stats.rankTier ?? 0;
    this.ranged = stats.ranged;
    this.art = loadCreatureArt(stats.sprite, assets);
    this.flip = false;

    this.atk = stats.atk;
    this.def = stats.def;
    this.crit = stats.crit;
    this.speed = stats.speed;
    this.attackRange = stats.attackRange;
    this.attackCooldown = stats.attackCooldown;
    this.knockback = stats.knockback;
    this.hitInvincibility = SHADOW_HIT_INVINCIBILITY;

    this.isAlly = true; // Để scene và AI phân biệt với quái
    this.state = 'follow'; // follow | attack | dead
    this.attackCooldownLeft = 0;
    this.attackFlash = 0; // Nháy sáng ngắn khi vừa ra đòn
    this.deathTimer = 0;
    this.age = Math.random() * Math.PI * 2; // Lệch pha để các quân bóng không nhấp nhô giống hệt nhau
  }

  /** Gồm thanh máu và vương miện trên đầu. */
  get topExtent() {
    if (this.art) return Math.max(this.radius, artHeight(this.art) - this.radius) + 13;
    return this.radius + 13;
  }

  get removable() {
    return this.state === 'dead' && this.deathTimer <= 0;
  }

  update(deltaTime, bounds) {
    if (this.art?.walk) trackWalk(this, deltaTime);
    this.age += deltaTime;
    this.attackCooldownLeft = Math.max(0, this.attackCooldownLeft - deltaTime);
    this.attackFlash = Math.max(0, this.attackFlash - deltaTime);
    if (this.state === 'dead') this.deathTimer = Math.max(0, this.deathTimer - deltaTime);
    this.tickCombatTimers(deltaTime, bounds);
  }

  die() {
    this.state = 'dead';
    this.deathTimer = DEATH_FADE_TIME;
  }

  /** Vẽ bằng ảnh: quầng sáng theo màu cấp bậc (từ Hiệp sĩ trở lên), vương miện từ Tướng trở lên, thanh máu trên đầu ảnh. */
  renderArt(ctx, bob) {
    this.flip = nextFlip(this.flip, this.facing.x);
    const glow = this.rankTier >= 2 ? this.rankColor : this.color;
    drawCreature(ctx, this.art, this.x, this.y + this.radius + bob, {
      flip: this.flip, flashing: this.hitFlash > 0, glow, glowBlur: 8 + (this.attackFlash > 0 ? 10 : 0),
      walkTime: this.state === 'dead' ? 0 : this.walkTime,
    });
    const top = this.y + this.radius + bob - artHeight(this.art);
    if (this.rankTier >= 4) {
      ctx.fillStyle = this.rankColor;
      ctx.beginPath();
      ctx.moveTo(this.x - 7, top - 1);
      ctx.lineTo(this.x - 7, top - 7);
      ctx.lineTo(this.x - 3.5, top - 3);
      ctx.lineTo(this.x, top - 9);
      ctx.lineTo(this.x + 3.5, top - 3);
      ctx.lineTo(this.x + 7, top - 7);
      ctx.lineTo(this.x + 7, top - 1);
      ctx.closePath();
      ctx.fill();
    }
    if (this.state !== 'dead') drawBar(ctx, this.x - 18, top - (this.rankTier >= 4 ? 16 : 8), 36, 4, this.hp / this.maxHp, this.color);
  }

  render(ctx) {
    ctx.save();
    ctx.globalAlpha = this.state === 'dead' ? this.deathTimer / DEATH_FADE_TIME : 1;

    // Bóng đổ dưới chân
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + this.radius, this.radius, this.radius * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();

    const bob = Math.sin(this.age * 4) * 1.5;
    if (this.art) {
      this.renderArt(ctx, bob);
      ctx.restore();
      return;
    }

    // Thân bóng: khối đen tím có quầng sáng màu vai trò, nhấp nhô nhẹ
    ctx.shadowColor = this.color;
    ctx.shadowBlur = 12 + (this.attackFlash > 0 ? 10 : 0);
    ctx.fillStyle = this.hitFlash > 0 ? '#ffffff' : '#120c26';
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(this.x, this.y + bob, this.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Cấp bậc: từ Hiệp sĩ trở lên có vòng ngoài màu cấp bậc; Tướng trở lên thêm vương miện nhỏ
    if (this.rankTier >= 2) {
      ctx.strokeStyle = this.rankColor;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(this.x, this.y + bob, this.radius + 3, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (this.rankTier >= 4) {
      const top = this.y + bob - this.radius - 3;
      ctx.fillStyle = this.rankColor;
      ctx.beginPath();
      ctx.moveTo(this.x - 7, top);
      ctx.lineTo(this.x - 7, top - 6);
      ctx.lineTo(this.x - 3.5, top - 2);
      ctx.lineTo(this.x, top - 8);
      ctx.lineTo(this.x + 3.5, top - 2);
      ctx.lineTo(this.x + 7, top - 6);
      ctx.lineTo(this.x + 7, top);
      ctx.closePath();
      ctx.fill();
    }

    // Mắt tím phát sáng nhìn về hướng đang quay
    ctx.fillStyle = '#d9b8ff';
    const ex = this.facing.x * this.radius * 0.45;
    const ey = this.facing.y * this.radius * 0.45;
    ctx.beginPath();
    ctx.arc(this.x + ex - this.facing.y * 4, this.y + bob + ey + this.facing.x * 4, 2.2, 0, Math.PI * 2);
    ctx.arc(this.x + ex + this.facing.y * 4, this.y + bob + ey - this.facing.x * 4, 2.2, 0, Math.PI * 2);
    ctx.fill();

    if (this.state !== 'dead') {
      drawBar(ctx, this.x - 18, this.y - this.radius - 12, 36, 4, this.hp / this.maxHp, this.color);
    }
    ctx.restore();
  }
}
