// Boss: dùng lại Monster (di chuyển, máu, vẽ) nhưng có chiêu thức và phase riêng từ bossData.
// Quyết định hành vi do BossAISystem đảm nhận; lớp này giữ trạng thái và vẽ cảnh báo từng chiêu.
//
// Trạng thái dùng chung với Monster: idle | chase | attack | dead.
// attackPhase: windup | charge | windup2 | recover

import { Monster } from './Monster.js';
import { createBossStats } from '../data/bossData.js';
import { strokeWarningPulse } from '../ui/telegraph.js';

export class Boss extends Monster {
  constructor(bossId, x, y, { hpScale = 1, atkScale = 1 } = {}, assets = null) {
    const base = createBossStats(bossId);
    const stats = { ...base, maxHp: Math.round(base.maxHp * hpScale), atk: Math.round(base.atk * atkScale) };
    super(bossId, 1, x, y, stats, assets);
    this.isBoss = true;
    this.dodgeChance = stats.dodgeChance ?? 0;
    this.shielded = false; // Còn vệ binh thì không nhận sát thương
    this.hitInvincibility = 0.05;

    this.phases = stats.phases;
    this.patterns = stats.patterns;
    this.phaseIndex = 0;
    this.currentPattern = null;
    this.lockedDir = { x: 1, y: 0 }; // Hướng lao của chiêu charge
    this.chargeHit = false;
    this.stateDuration = 1; // Độ dài bộ đếm hiện tại, để tính tiến độ cảnh báo
    this.patternCooldowns = {};
    this.lastPatternId = null;
    this.nextAttackDelay = 1.2; // Nghỉ một nhịp trước chiêu đầu tiên
  }

  get phase() {
    return this.phases[this.phaseIndex];
  }

  get hpRatio() {
    return this.hp / this.maxHp;
  }

  get telegraphProgress() {
    if (this.state !== 'attack' || !this.currentPattern) return 0;
    if (this.attackPhase !== 'windup' && this.attackPhase !== 'windup2') return 0;
    return 1 - Math.max(0, this.stateTimer) / this.stateDuration;
  }

  /** Đặt bộ đếm cho giai đoạn hiện tại và nhớ độ dài của nó. */
  setTimer(seconds) {
    this.stateTimer = seconds;
    this.stateDuration = Math.max(seconds, 0.001);
  }

  renderTelegraph(ctx, progress) {
    const pattern = this.currentPattern;
    ctx.save();
    ctx.fillStyle = `rgba(224, 71, 91, ${0.1 + 0.2 * progress})`;
    ctx.strokeStyle = 'rgba(224, 71, 91, 0.85)';
    ctx.lineWidth = 2;

    if (pattern.type === 'charge') {
      // Dải đường lao: rộng bằng thân boss, dài bằng quãng đường sẽ lao
      const length = pattern.speed * pattern.duration;
      ctx.translate(this.x, this.y);
      ctx.rotate(Math.atan2(this.lockedDir.y, this.lockedDir.x));
      ctx.fillRect(0, -this.radius, length, this.radius * 2);
      ctx.beginPath();
      ctx.rect(0, -this.radius, length, this.radius * 2);
      strokeWarningPulse(ctx, progress);
    } else {
      let radius;
      if (pattern.type === 'melee') radius = this.radius + pattern.range;
      else radius = pattern.radius ?? this.radius + 40;
      // Giai đoạn windup của teleport chỉ làm mờ boss; vòng cảnh báo hiện ở giai đoạn đòn nổ
      if (pattern.type === 'teleport' && this.attackPhase === 'windup') {
        ctx.restore();
        return;
      }
      ctx.beginPath();
      ctx.arc(this.x, this.y, radius, 0, Math.PI * 2);
      ctx.fill();
      strokeWarningPulse(ctx, progress);
      ctx.beginPath();
      ctx.arc(this.x, this.y, radius * progress, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  render(ctx) {
    if (!this.isDead && !this.art) {
      // Hào quang tím phía sau thân; sang phase 2 sáng đỏ hơn
      ctx.save();
      ctx.globalAlpha = 0.35 * this.bodyAlpha;
      ctx.shadowColor = this.phaseIndex > 0 ? '#ff4d5e' : '#7a5cff';
      ctx.shadowBlur = 30;
      ctx.fillStyle = this.phaseIndex > 0 ? '#ff4d5e' : '#7a5cff';
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius + 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    super.render(ctx);
    if (this.shielded && !this.isDead) {
      ctx.save();
      ctx.strokeStyle = '#8fd8ff';
      ctx.fillStyle = 'rgba(143, 216, 255, 0.14)';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#8fd8ff';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius + 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
}
