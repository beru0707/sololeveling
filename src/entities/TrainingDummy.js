// Hình nhân luyện tập ở Sảnh: nhận sát thương bình thường nhưng không bao giờ chết và không bị đẩy lùi.
// Số sát thương và DPS do HubScene ghi nhận qua CombatSystem; entity chỉ giữ trạng thái và cách vẽ.

import { Entity } from './Entity.js';
import { TRAINING } from '../data/hubData.js';

const WOBBLE_TIME = 0.28;

export class TrainingDummy extends Entity {
  constructor(x, y) {
    super({ x, y, radius: 18, maxHp: TRAINING.dummyHp });
    this.isDummy = true;
    this.atk = 0;
    this.def = 0;
    this.crit = 0;
    this.hitInvincibility = 0; // Mọi đòn đều trúng, kể cả đánh liên tục
    this.knockbackResist = 0;
    this.wobble = 0; // Giây còn lắc sau khi trúng đòn
    this.wobbleDir = 1;
  }

  get topExtent() {
    return 74;
  }

  onHit() {
    this.wobble = WOBBLE_TIME;
    this.wobbleDir = -this.wobbleDir;
  }

  update(deltaTime, bounds) {
    this.hp = this.maxHp; // Tự hồi đầy: không bao giờ gục
    this.wobble = Math.max(0, this.wobble - deltaTime);
    this.tickCombatTimers(deltaTime, bounds);
  }

  render(ctx) {
    const tilt = Math.sin((this.wobble / WOBBLE_TIME) * Math.PI * 2) * 0.12 * this.wobbleDir * (this.wobble > 0 ? 1 : 0);
    const baseY = this.y + this.radius;

    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(this.x, baseY, 24, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(this.x, baseY);
    ctx.rotate(tilt);
    const wood = this.hitFlash > 0 ? '#ffffff' : '#3b2a52';
    const edge = this.hitFlash > 0 ? '#ffffff' : '#a58bff';
    ctx.strokeStyle = edge;
    ctx.lineWidth = 2;
    ctx.fillStyle = wood;
    // Cọc và thanh ngang
    ctx.fillRect(-4, -62, 8, 62);
    ctx.strokeRect(-4, -62, 8, 62);
    ctx.fillRect(-26, -48, 52, 7);
    ctx.strokeRect(-26, -48, 52, 7);
    // Bia hình tròn trên đỉnh
    ctx.beginPath();
    ctx.arc(0, -66, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.shadowColor = '#e0475b';
    ctx.shadowBlur = 8;
    ctx.fillStyle = '#e0475b';
    ctx.beginPath();
    ctx.arc(0, -66, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f3eeff';
    ctx.beginPath();
    ctx.arc(0, -66, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
