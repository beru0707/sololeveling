// Hiệu ứng thị giác tạm thời: vệt chém, vòng nổ, vệt lướt và chữ sát thương bay lên.
// Không chứa logic chiến đấu; chỉ được SkillSystem và scene thêm vào để vẽ.
// Hiệu ứng pixel art (thư viện pixelfx) do `pixel` (PixelFxSystem) phát; bảng sự kiện -> hiệu ứng ở data/pixelFxData.js.

import { PixelFxSystem } from './PixelFxSystem.js';
import { PIXEL_FX_EVENTS, PIXEL_FX_SKILLS, PIXEL_SCALE } from '../data/pixelFxData.js';

const DEFAULT_HIT_HEIGHT = 40; // px: độ cao điểm trúng khi thực thể không khai báo chiều cao
const BOSS_SLAM_REACH = { min: 36, max: 110 }; // Tầm đập của hiệu ứng, tính bằng điểm ảnh pixelfx

export class EffectSystem {
  constructor(pixelOptions) {
    this.effects = [];
    this.pixel = new PixelFxSystem(pixelOptions);
  }

  clear() {
    this.effects.length = 0;
    this.pixel.clear();
  }

  // ---- Hiệu ứng pixel art (pixelfx) ----

  /**
   * Phát hiệu ứng của kỹ năng nếu bảng PIXEL_FX_SKILLS có và hiệu ứng pixel đang bật.
   * Trả về true khi hiệu ứng pixel thay cho vệt vẽ bằng code (nơi gọi bỏ vệt cũ); false thì vẽ vệt cũ như trước.
   */
  playSkill(skill, caster, { dir = null } = {}) {
    const mapping = PIXEL_FX_SKILLS[skill.id];
    if (!mapping || !this.pixel.canPlay(mapping.fx)) return false;
    this.pixel.play(mapping.fx, caster.x, caster.y + caster.radius, { dir: dir ?? caster.facing });
    return mapping.replaces;
  }

  /** Tia trúng đòn tại `target`, hướng từ `from` (kẻ đánh). `hostile` = phe ta bị đánh. */
  addHit(target, { from = null, crit = false, hostile = false } = {}) {
    const id = hostile ? PIXEL_FX_EVENTS.hurt : crit ? PIXEL_FX_EVENTS.crit : PIXEL_FX_EVENTS.hit;
    if (!this.pixel.canPlay(id)) return;
    let dir = null;
    if (from) {
      const length = Math.hypot(target.x - from.x, target.y - from.y);
      if (length > 0.001) dir = { x: (target.x - from.x) / length, y: (target.y - from.y) / length };
    }
    const bodyHeight = target.topExtent != null ? target.topExtent + target.radius : DEFAULT_HIT_HEIGHT * 2;
    this.pixel.play(id, target.x, target.y + target.radius, { dir, height: bodyHeight * 0.5 });
  }

  /** Khói tan khi địch gục. */
  addDeath(target) {
    const id = target.isBoss && this.pixel.canPlay(PIXEL_FX_EVENTS.bossKill) ? PIXEL_FX_EVENTS.bossKill : PIXEL_FX_EVENTS.kill;
    this.pixel.play(id, target.x, target.y + target.radius);
  }

  /** Bụi ở điểm xuất phát và điểm dừng của quãng Lướt (vệt cũ vẫn giữ). */
  addDashDust(from, to) {
    if (!this.pixel.canPlay(PIXEL_FX_EVENTS.dash)) return;
    this.pixel.play(PIXEL_FX_EVENTS.dash, from.x, from.y + (from.radius ?? 0));
    this.pixel.play(PIXEL_FX_EVENTS.dash, to.x, to.y + (from.radius ?? 0));
  }

  /** Cổng bóng mở dưới chân quân vừa được Arise (vẽ dưới nhân vật). */
  addSummon(x, y) {
    this.pixel.play(PIXEL_FX_EVENTS.arise, x, y);
  }

  /** Đòn đập diện rộng của boss: sóng đất bung ra theo bán kính `radius` (px game). */
  addBossSlam(x, y, radius) {
    const reach = Math.max(BOSS_SLAM_REACH.min, Math.min(BOSS_SLAM_REACH.max, Math.round(radius / PIXEL_SCALE)));
    this.pixel.play(PIXEL_FX_EVENTS.bossSlam, x, y, { options: { reach } });
  }

  /** Hiệu ứng pixel nằm dưới chân nhân vật (cổng Arise, sóng đất). Gọi trước khi vẽ thực thể. */
  renderBehind(ctx) {
    this.pixel.render(ctx, 'behind');
  }

  /** Vệt chém hình quạt. `dir` là vector đơn vị, `arcDeg` là góc quạt (độ). */
  addArc(x, y, dir, range, arcDeg, color, life = 0.18) {
    this.effects.push({ type: 'arc', x, y, angle: Math.atan2(dir.y, dir.x), range, arcDeg, color, life, age: 0 });
  }

  addRing(x, y, radius, color, life = 0.35) {
    this.effects.push({ type: 'ring', x, y, radius, color, life, age: 0 });
  }

  addTrail(x1, y1, x2, y2, color, life = 0.25) {
    this.effects.push({ type: 'trail', x1, y1, x2, y2, color, life, age: 0 });
  }

  /** Chữ bay lên (số sát thương, phần thưởng...). */
  addText(x, y, text, { color = '#ffffff', size = 14, life = 0.8 } = {}) {
    this.effects.push({ type: 'text', x, y, text, color, size, life, age: 0 });
  }

  /** Số sát thương: to, viền đậm; chí mạng có thêm chữ CRIT. `hostile` = phe ta bị đánh. */
  addDamage(x, y, amount, { crit = false, hostile = false } = {}) {
    const color = hostile ? '#ff5d6e' : crit ? '#ffb02e' : '#e3c8ff';
    this.effects.push({ type: 'damage', x, y, amount, crit, color, life: crit ? 1 : 0.8, age: 0 });
  }

  update(deltaTime) {
    for (const effect of this.effects) effect.age += deltaTime;
    this.effects = this.effects.filter((effect) => effect.age < effect.life);
    this.pixel.update(deltaTime);
  }

  render(ctx) {
    this.pixel.render(ctx, 'front');
    for (const effect of this.effects) {
      const progress = effect.age / effect.life;
      ctx.save();
      ctx.globalAlpha = 1 - progress;
      switch (effect.type) {
        case 'arc': this.renderArc(ctx, effect, progress); break;
        case 'ring': this.renderRing(ctx, effect, progress); break;
        case 'trail': this.renderTrail(ctx, effect); break;
        case 'text': this.renderText(ctx, effect, progress); break;
        case 'damage': this.renderDamage(ctx, effect, progress); break;
        default: break;
      }
      ctx.restore();
    }
  }

  /** Vệt chém lưỡi liềm: mép ngoài tròn, mép trong lõm dần về hai đầu, lõi sáng. */
  renderArc(ctx, e, progress) {
    const half = (e.arcDeg / 2) * (Math.PI / 180);
    const reach = e.range * (0.75 + 0.3 * progress);
    const start = e.angle - half;
    const end = e.angle + half;
    const crescent = (thickness) => {
      ctx.beginPath();
      ctx.arc(e.x, e.y, reach, start, end);
      ctx.quadraticCurveTo(
        e.x + Math.cos(e.angle) * reach * (1 - thickness),
        e.y + Math.sin(e.angle) * reach * (1 - thickness),
        e.x + Math.cos(start) * reach,
        e.y + Math.sin(start) * reach,
      );
      ctx.fill();
    };
    ctx.shadowColor = e.color;
    ctx.shadowBlur = 18;
    ctx.fillStyle = e.color;
    crescent(0.7);
    ctx.fillStyle = '#ffffff';
    crescent(0.22);
  }

  renderRing(ctx, e, progress) {
    const radius = e.radius * (0.25 + 0.75 * Math.min(1, progress * 1.6));
    ctx.strokeStyle = e.color;
    ctx.lineWidth = 6 * (1 - progress) + 1;
    ctx.shadowColor = e.color;
    ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.arc(e.x, e.y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha *= 0.25;
    ctx.fillStyle = e.color;
    ctx.fill();
  }

  renderTrail(ctx, e) {
    ctx.strokeStyle = e.color;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.shadowColor = e.color;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(e.x1, e.y1);
    ctx.lineTo(e.x2, e.y2);
    ctx.stroke();
  }

  renderText(ctx, e, progress) {
    ctx.fillStyle = e.color;
    ctx.font = `bold ${e.size}px "Trebuchet MS", sans-serif`;
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
    ctx.shadowBlur = 4;
    ctx.fillText(e.text, e.x, e.y - 18 - progress * 28);
  }

  renderDamage(ctx, e, progress) {
    const pop = 1 + Math.max(0, 0.15 - progress) * 3; // Phóng to nhẹ lúc vừa xuất hiện
    const size = (e.crit ? 25 : 18) * pop;
    const y = e.y - 10 - progress * 28;
    ctx.globalAlpha = Math.min(1, (1 - progress) * 2);
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4;
    ctx.strokeStyle = e.crit ? '#5a0d0d' : '#1c0b33';
    ctx.fillStyle = e.color;
    const draw = (text, dy, fontSize) => {
      ctx.font = `bold ${fontSize}px "Trebuchet MS", sans-serif`;
      ctx.strokeText(text, e.x, y + dy);
      ctx.fillText(text, e.x, y + dy);
    };
    draw(e.crit ? `${e.amount}!` : String(e.amount), 0, size);
    if (e.crit) draw('CRIT', 15, size * 0.55);
  }
}
