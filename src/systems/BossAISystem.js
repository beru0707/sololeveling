// AI boss theo dữ liệu: chọn chiêu theo phase, khoảng cách và hồi chiêu, rồi thực thi theo `type`.
//
//   chase -> (chọn chiêu) -> attack[windup] -> thực thi -> [charge | windup2] -> recover -> chase
//
// Chuyển phase khi HP xuống dưới ngưỡng trong bossData: boss gầm 1 giây (bất tử) rồi
// dùng bộ chiêu và tốc độ của phase mới.

import { distance, normalize } from '../utils/MathUtils.js';

const STRIKE_LENIENCY = 8;
const PHASE_CHANGE_PAUSE = 1;
const TELEPORT_GAP = 12; // Khoảng cách giữa boss và người chơi sau khi dịch chuyển
const ROAR = { id: 'roar', type: 'roar', cooldown: 0 };

export class BossAISystem {
  /**
   * @param {import('./CombatSystem.js').CombatSystem} combat
   * @param {{
   *   rng?: ()=>number,
   *   onPhaseChange?: (boss, phase)=>void,
   *   onSummon?: (boss, minions:{type:string,count:number})=>void,
   *   onImpact?: (boss, pattern)=>void
   * }} [hooks] Scene dùng các hook này để hiện hiệu ứng và sinh quái
   */
  constructor(combat, { rng = Math.random, onPhaseChange = () => {}, onSummon = () => {}, onImpact = () => {}, onShield = () => {}, onHazard = () => {} } = {}) {
    this.onShield = onShield;
    this.onHazard = onHazard;
    this.combat = combat;
    this.rng = rng;
    this.onPhaseChange = onPhaseChange;
    this.onSummon = onSummon;
    this.onImpact = onImpact;
  }

  update(boss, player, deltaTime, bounds) {
    boss.update(deltaTime, bounds);
    if (boss.state === 'dead' || boss.stunned) return;

    this.updatePhase(boss);
    for (const id of Object.keys(boss.patternCooldowns)) {
      boss.patternCooldowns[id] = Math.max(0, boss.patternCooldowns[id] - deltaTime);
    }
    boss.nextAttackDelay -= deltaTime;

    switch (boss.state) {
      case 'idle':
      case 'hurt':
        if (!player.isDead) boss.state = 'chase';
        break;
      case 'chase':
        this.chase(boss, player, deltaTime, bounds);
        break;
      case 'attack':
        this.updateAttack(boss, player, deltaTime, bounds);
        break;
      default:
        break;
    }
  }

  /** Chuyển phase khi HP xuống dưới ngưỡng; chỉ đi tiến, không quay lại phase trước. */
  updatePhase(boss) {
    let target = boss.phaseIndex;
    boss.phases.forEach((phase, index) => {
      if (boss.hpRatio <= phase.hpBelow) target = Math.max(target, index);
    });
    if (target === boss.phaseIndex) return;

    boss.phaseIndex = target;
    boss.invincibleTime = PHASE_CHANGE_PAUSE;
    boss.state = 'attack';
    boss.attackPhase = 'recover';
    boss.currentPattern = { ...ROAR, recover: PHASE_CHANGE_PAUSE };
    boss.bodyAlpha = 1;
    boss.setTimer(PHASE_CHANGE_PAUSE);
    this.onPhaseChange(boss, boss.phase);
  }

  chase(boss, player, deltaTime, bounds) {
    if (player.isDead) {
      boss.state = 'idle';
      return;
    }
    const dist = distance(boss.x, boss.y, player.x, player.y);
    const dir = normalize(player.x - boss.x, player.y - boss.y);
    boss.facing = dir;

    if (boss.nextAttackDelay <= 0) {
      const pattern = this.choosePattern(boss, dist);
      if (pattern) {
        this.beginAttack(boss, pattern, dir);
        return;
      }
    }
    // Không có chiêu hợp lệ (hoặc đang nghỉ): áp sát người chơi, nhưng không dính sát vào
    if (dist > boss.radius + player.radius + 10) {
      const speed = boss.speed * boss.phase.speedMultiplier * boss.statusSpeed;
      boss.x += dir.x * speed * deltaTime;
      boss.y += dir.y * speed * deltaTime;
      boss.clampTo(bounds);
    }
  }

  choosePattern(boss, dist) {
    let candidates = boss.phase.patterns
      .map((id) => boss.patterns[id])
      .filter((pattern) => (boss.patternCooldowns[pattern.id] ?? 0) <= 0
        && !(pattern.type === 'shield' && boss.shielded)
        && dist >= pattern.minDist && dist <= pattern.maxDist);
    if (candidates.length === 0) return null;
    // Tránh lặp lại chiêu vừa dùng khi còn lựa chọn khác
    if (candidates.length > 1) candidates = candidates.filter((pattern) => pattern.id !== boss.lastPatternId);
    return candidates[Math.floor(this.rng() * candidates.length)];
  }

  beginAttack(boss, pattern, dirToPlayer) {
    boss.state = 'attack';
    boss.attackPhase = 'windup';
    boss.currentPattern = pattern;
    boss.lockedDir = dirToPlayer; // Chiêu lao khóa hướng ngay lúc gồng để người chơi né được
    boss.setTimer(pattern.windup);
  }

  updateAttack(boss, player, deltaTime, bounds) {
    const pattern = boss.currentPattern;

    if (boss.attackPhase === 'charge') {
      this.updateCharge(boss, player, pattern, deltaTime, bounds);
      return;
    }

    boss.stateTimer -= deltaTime;
    // Chiêu dịch chuyển: mờ dần trong lúc gồng
    if (pattern.type === 'teleport' && boss.attackPhase === 'windup') {
      boss.bodyAlpha = Math.max(0.15, boss.stateTimer / boss.stateDuration);
    }
    if (boss.stateTimer > 0) return;

    switch (boss.attackPhase) {
      case 'windup': this.execute(boss, player, pattern, bounds); break;
      case 'windup2': this.strikeAfterTeleport(boss, player, pattern); break;
      default: this.finishAttack(boss); break; // recover xong
    }
  }

  execute(boss, player, pattern, bounds) {
    const dist = distance(boss.x, boss.y, player.x, player.y);
    switch (pattern.type) {
      case 'melee':
        if (dist <= boss.radius + pattern.range + player.radius + STRIKE_LENIENCY) this.hit(boss, player, pattern);
        this.onImpact(boss, pattern);
        this.startRecover(boss, pattern);
        break;
      case 'aoe':
        if (dist <= pattern.radius + player.radius) this.hit(boss, player, pattern);
        this.onImpact(boss, pattern);
        this.startRecover(boss, pattern);
        break;
      case 'charge':
        boss.attackPhase = 'charge';
        boss.chargeHit = false;
        boss.stateTimer = pattern.duration;
        break;
      case 'teleport': {
        // Hiện ra sau lưng người chơi (theo hướng người chơi đang nhìn)
        const gap = boss.radius + player.radius + TELEPORT_GAP;
        boss.x = player.x - player.facing.x * gap;
        boss.y = player.y - player.facing.y * gap;
        boss.clampTo(bounds);
        boss.bodyAlpha = 1;
        boss.facing = normalize(player.x - boss.x, player.y - boss.y);
        boss.attackPhase = 'windup2';
        boss.setTimer(pattern.strikeDelay);
        break;
      }
      case 'summon':
        this.onSummon(boss, pattern.minions);
        this.startRecover(boss, pattern);
        break;
      case 'shield':
        this.onShield(boss, pattern);
        this.startRecover(boss, pattern);
        break;
      case 'hazard':
        this.onHazard(boss, pattern, player);
        this.startRecover(boss, pattern);
        break;
      default:
        this.startRecover(boss, pattern);
        break;
    }
  }

  updateCharge(boss, player, pattern, deltaTime, bounds) {
    boss.stateTimer -= deltaTime;
    boss.x += boss.lockedDir.x * pattern.speed * deltaTime;
    boss.y += boss.lockedDir.y * pattern.speed * deltaTime;
    boss.clampTo(bounds);

    if (!boss.chargeHit && distance(boss.x, boss.y, player.x, player.y) <= boss.radius + player.radius) {
      boss.chargeHit = true;
      this.hit(boss, player, pattern);
    }
    if (boss.stateTimer <= 0) {
      this.onImpact(boss, pattern);
      this.startRecover(boss, pattern);
    }
  }

  strikeAfterTeleport(boss, player, pattern) {
    if (distance(boss.x, boss.y, player.x, player.y) <= pattern.radius + player.radius) {
      this.hit(boss, player, pattern);
    }
    this.onImpact(boss, pattern);
    this.startRecover(boss, pattern);
  }

  hit(boss, player, pattern) {
    return this.combat.dealDamage(boss, player, {
      multiplier: pattern.damageMultiplier ?? 1,
      knockback: pattern.knockback ?? 0,
      inflicts: pattern.inflicts,
    });
  }

  startRecover(boss, pattern) {
    boss.attackPhase = 'recover';
    boss.patternCooldowns[pattern.id] = pattern.cooldown ?? 0;
    boss.lastPatternId = pattern.id;
    boss.setTimer(pattern.recover);
  }

  finishAttack(boss) {
    boss.state = 'chase';
    boss.attackPhase = null;
    boss.currentPattern = null;
    boss.bodyAlpha = 1;
    boss.nextAttackDelay = boss.phase.attackDelay;
  }
}
