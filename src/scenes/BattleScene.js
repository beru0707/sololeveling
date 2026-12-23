// Cảnh chiến đấu của một tầng. Dữ liệu tầng lấy từ TowerSystem (towerData.js):
// quái thường xuất hiện dần theo Encounter, boss (nếu có) đứng sẵn từ đầu.
//
// Scene chỉ nối các thành phần lại với nhau: đọc input, gọi system, vẽ.
// Kết thúc trận, scene chuyển sang ResultScene với bản tóm tắt từ TowerSystem.resolveBattle().

import { SKILL_SOUNDS } from '../data/soundData.js';
import { rollDrop, collectDrop } from '../systems/LootSystem.js';
import { renderStatusIcons } from '../ui/statusIcons.js';
import { Player } from '../entities/Player.js';
import { Monster } from '../entities/Monster.js';
import { Boss } from '../entities/Boss.js';
import { ShadowSoldier } from '../entities/ShadowSoldier.js';
import { CombatSystem } from '../systems/CombatSystem.js';
import { SkillSystem } from '../systems/SkillSystem.js';
import { EnemyAISystem } from '../systems/EnemyAISystem.js';
import { BossAISystem } from '../systems/BossAISystem.js';
import { ShadowAISystem } from '../systems/ShadowAISystem.js';
import { EffectSystem } from '../systems/EffectSystem.js';
import { BASIC_ATTACK_ID, SKILL_BAR, SKILLS } from '../data/skillData.js';
import { CORPSE_LIFETIME, SHADOW_SOURCES } from '../data/shadowData.js';
import { EXTRACTION } from '../data/ascensionData.js';
import { createBossStats, towerBossScale } from '../data/bossData.js';
import { renderHUD, renderBanner, renderCenterMessage } from '../ui/HUD.js';
import { renderArena } from '../ui/Arena.js';
import { distance, clamp } from '../utils/MathUtils.js';
import { randomRange } from '../utils/RandomUtils.js';

const INTRO_TIME = 1.6; // Giới thiệu tầng, quái đứng yên
const END_DELAY = 1.8; // Dừng một nhịp sau thắng/thua trước khi sang màn kết quả
const SPAWN_INTERVAL = 0.7; // Giãn cách giữa hai quái xuất hiện
const SPAWN_MIN_DISTANCE = 260; // Quái không xuất hiện sát người chơi
const BOSS_SPAWN_Y = 95;
const ARISE_GRACE = 4.5; // Sau chiến thắng, chờ thêm để kịp Arise xác cuối cùng
const ARISE_GRACE_MIN = 0.8; // Hết xác để Arise thì rút ngắn thời gian chờ về mức này
const ARISE_SKIP_KEYS = ['Enter', 'Escape']; // Bỏ qua lượt chờ Arise boss để sang màn kết quả (vẫn nhận thưởng)
const ARISE_SKILL_ID = 'arise';
const HAZARD_TICK = 0.6; // Giây giữa hai lần gây sát thương của vùng nguy hiểm

function bossShadowStats(bossId) {
  const { maxHp, atk, def } = createBossStats(bossId);
  return { maxHp, atk, def };
}

export class BattleScene {
  constructor(game) {
    this.game = game;
    // Phòng là cả màn hình (HUD vẽ đè lên). Rộng đọc trực tiếp từ game để phòng giãn theo khi đổi kích thước cửa sổ giữa trận
    this.bounds = { get width() { return game.width; }, height: game.height };

    this.effects = new EffectSystem();
    this.combat = new CombatSystem({
      onEvent: (event) => this.handleCombatEvent(event),
      onDodge: (target) => this.effects.addText(target.x, target.y - target.radius, 'Né!', { color: '#8fd8ff', size: 15 }),
    });
    this.combat.status.onReaction = ({ reaction, target }) => this.handleReaction(reaction, target);
    this.formation = 'normal'; // Đội hình quân bóng dùng cho trận này
    this.skills = new SkillSystem(this.combat, this.effects);
    this.ai = new EnemyAISystem(this.combat);
    this.bossAI = new BossAISystem(this.combat, {
      onPhaseChange: (boss, phase) => this.handleBossPhase(boss, phase),
      onSummon: (boss, minions) => this.handleBossSummon(boss, minions),
      onImpact: (boss, pattern) => this.handleBossImpact(boss, pattern),
    });
    this.bossAI.onShield = (boss, pattern) => this.handleShield(boss, pattern);
    this.bossAI.onHazard = (boss, pattern, player) => this.handleHazard(boss, pattern, player);
    this.hazards = []; // Vùng nguy hiểm do boss tạo
    this.guards = []; // Vệ binh đang giữ lá chắn cho boss

    this.shadowAI = new ShadowAISystem(this.combat, {
      onAttack: (shadow, target) => this.handleShadowAttack(shadow, target),
      onSkill: (shadow, skill, at) => this.handleShadowSkill(shadow, skill, at),
    });

    this.player = null;
    this.monsters = [];
    this.shadows = []; // Quân bóng đang chiến đấu (ShadowSoldier)
    this.fallen = [];
    this.deployed = new Set(); // id quân đã ra trận (không gọi lại làm dự bị)
    this.covering = new Map(); // id quân dự bị -> id quân bậc cao đang được đánh thay
    this.corpses = []; // Xác bóng có thể Arise
    this.boss = null;
    this.encounter = null;
    this.floor = 1;
    this.floorData = null;
    this.state = 'intro'; // intro | playing | victory | defeat
    this.stateTimer = 0;
    this.spawnTimer = 0;
    this.banner = null;
    this.finished = false;
    this.rewards = { exp: 0, gold: 0, kills: 0 };
    this.boost = false; // Đã bật trích xuất tăng cường (Q): lần Arise kế tốn đá, cộng tỉ lệ
    this.extracted = []; // Quân bóng thu phục được trong trận: { name, rankName, boss }
  }

  /** @param {{floor?: number}} [params] Tầng cần đánh; mặc định là tầng đang chọn trong tháp */
  enter({ floor } = {}) {
    const { tower } = this.game;
    this.floor = floor ?? tower.currentFloor;
    this.floorData = tower.getFloor(this.floor);
    this.expScale = tower.expMultiplier(this.floor);
    this.encounter = tower.createEncounter(this.floor);

    const { progression, equipment } = this.game;
    this.player = new Player(
      this.bounds.width / 2,
      this.bounds.height - 170, // Đứng phía trên thanh kỹ năng khi vào trận
      progression.getCombatStats(equipment.getBonus()),
    );
    this.player.setSprite(this.game.assets?.getImage('player'), this.game.assets?.getFlash('player'));
    this.player.setWalkSheet(this.game.assets?.getImage('player_walk'), this.game.assets?.getFlash('player_walk'));
    this.monsters = [];
    this.corpses = [];
    this.hazards = [];
    this.guards = [];
    this.shadowAI.setCommand(this.game.shadowCommand); // Giữ lệnh đã chọn ở trận trước
    this.spawnShadows();
    this.boss = null;
    this.rewards = { exp: 0, gold: 0, kills: 0 };
    this.boost = false;
    this.extracted = [];
    this.finished = false;

    const bossId = this.encounter.takeBoss();
    if (bossId) {
      this.boss = new Boss(bossId, this.bounds.width / 2, BOSS_SPAWN_Y, towerBossScale(bossId, this.floor), this.game.assets);
      this.monsters.push(this.boss);
      this.game.audio?.play('bossWarn');
    }

    this.state = 'intro';
    this.stateTimer = INTRO_TIME;
    this.spawnTimer = 0;
    this.banner = {
      title: `TẦNG ${this.floor}: ${this.floorData.name.toUpperCase()}`,
      subtitle: this.boss ? `Boss: ${this.boss.name}` : 'Tiêu diệt toàn bộ quái',
      time: INTRO_TIME,
    };
  }

  /** Triệu quân bóng trong đội hình ra đứng quanh người chơi (hồi đầy máu mỗi trận). */
  spawnShadows() {
    const { shadows } = this.game;
    const squad = shadows.getSquad(this.formation);
    this.fallen = []; // id quân bậc cao đã gục trong trận: còn trong đội, chờ được thế chỗ khi Arise
    this.deployed = new Set(squad.map((record) => record.id));
    this.covering = new Map();
    this.shadows = squad.map((record, index) => {
      const row = Math.floor(index / 6);
      const inRow = Math.min(6, squad.length - row * 6);
      const offsetX = ((index % 6) - (inRow - 1) / 2) * 50;
      const soldier = new ShadowSoldier(
        shadows.getCombatStats(record),
        clamp(this.player.x + offsetX, 20, this.bounds.width - 20),
        clamp(this.player.y + 36 - row * 70, 20, this.bounds.height - 20),
        this.game.assets,
      );
      soldier.clampTo(this.bounds);
      this.effects.addRing(soldier.x, soldier.y, 30, '#8b5cf6', 0.45);
      return soldier;
    });
  }

  exit() {
    this.player = null;
    this.monsters = [];
    this.shadows = [];
    this.fallen = [];
    this.corpses = [];
    this.hazards = [];
    this.guards = [];
    this.boss = null;
    this.effects.clear();
  }

  // ---- Sự kiện từ các system ----

  /** Phản ứng chéo giữa các trạng thái (Bóng vỡ, Nổ độc...): chữ và vòng sáng tại chỗ mục tiêu. */
  handleReaction(reaction, target) {
    this.game.audio?.play('reaction');
    this.effects.addText(target.x, target.y - target.radius - 22, reaction.name.toUpperCase(), { color: reaction.color, size: 16, life: 1.2 });
    this.effects.addRing(target.x, target.y, target.radius + 26, reaction.color, 0.4);
  }

  handleShadowSkill(shadow, skill, { from, center }) {
    if (skill.blink) this.effects.addTrail(from.x, from.y, shadow.x, shadow.y, skill.color, 0.25);
    this.effects.addRing(center.x, center.y, skill.radius || 28, skill.color, 0.35);
    this.effects.addText(shadow.x, shadow.y - shadow.topExtent - 4, skill.name, { color: skill.color, size: 12, life: 0.9 });
  }

  /** G: đổi lệnh cho quân bóng. */
  cycleShadowCommand() {
    const command = this.shadowAI.cycleCommand();
    this.game.shadowCommand = command.id;
    this.effects.addText(this.player.x, this.player.y - 70, `Lệnh: ${command.name}`, { color: '#d9b8ff', size: 15, life: 1.1 });
  }

  handleCombatEvent({ type, attacker, target, damage, crit, status }) {
    const isPlayerTarget = target === this.player;
    const isAllyTarget = Boolean(target.isAlly);
    this.effects.addDamage(target.x, target.y - target.radius, damage, { crit, hostile: isPlayerTarget || isAllyTarget });
    if (!status) this.effects.addHit(target, { from: attacker, crit, hostile: isPlayerTarget || isAllyTarget }); // Sát thương trạng thái không có tia trúng đòn
    // Quân bóng trúng đòn không kêu để đỡ ồn
    if (!status && !isAllyTarget) this.game.audio?.play(isPlayerTarget ? 'hurt' : crit ? 'crit' : 'hit');
    if (type !== 'kill' || isPlayerTarget) return;
    if (isAllyTarget) {
      // Quân bóng gục: bậc thấp bị loại khỏi kho; bậc cao (survivesDeath) ở lại kho, trở lại trận sau
      // hoặc bị quân Arise mới thế chỗ
      this.effects.addRing(target.x, target.y, 30, '#8b5cf6', 0.4);
      this.handleShadowDeath(target);
      return;
    }

    this.effects.addDeath(target);
    this.game.audio?.play(target.isBoss ? 'bossKill' : 'kill');
    if (!target.summoned) {
      const exp = Math.round(target.expReward * (this.expScale ?? 1));
      this.rewards.exp += exp;
      this.rewards.gold += target.goldReward;
      this.rewards.kills += 1;
      this.effects.addText(target.x, target.y, `+${exp} EXP`, { color: '#a58bff', size: 13, life: 1.1 });
      this.spawnCorpse(target);
    }
    if (target.isBoss) this.handleBossDefeated();
  }

  /** Xử lý quân bóng vừa gục, rồi gọi quân dự bị mạnh nhất trong kho ra thay (nếu có). */
  handleShadowDeath(soldier) {
    const { shadows } = this.game;
    const record = shadows.get(soldier.id);
    if (!record) return;
    const rankId = shadows.getRankId(record); // Lấy trước: quân bậc thấp bị xóa khỏi kho ngay sau đây
    const lost = shadows.handleDeath(soldier.id) === 'lost';
    if (lost) this.effects.addText(soldier.x, soldier.y - soldier.radius - 14, `${soldier.name} đã tan biến`, { color: '#8f88b5', size: 13, life: 1.4 });

    // Quân bậc cao vẫn giữ ô trong đội (trận sau trở lại): quân dự bị chỉ đánh thay trong trận này
    const slotOwner = this.covering.get(soldier.id) ?? soldier.id;
    const fighting = this.state === 'intro' || this.state === 'playing';
    const reserve = fighting ? shadows.findReserve(rankId, this.deployed, this.formation) : null;
    if (!reserve) {
      if (!lost && shadows.isInSquad(slotOwner, this.formation)) this.fallen.push(slotOwner);
      return;
    }
    // Quân bậc thấp đã mất hẳn: quân dự bị nhận luôn ô trống trong đội
    if (lost) shadows.addToSquad(reserve.id, this.game.progression.level, this.formation);
    else this.covering.set(reserve.id, slotOwner);
    this.summonReserve(reserve);
  }

  /** Đưa một quân trong kho ra đứng cạnh người chơi giữa trận. */
  summonReserve(record) {
    const soldier = new ShadowSoldier(
      this.game.shadows.getCombatStats(record),
      clamp(this.player.x, 20, this.bounds.width - 20),
      clamp(this.player.y + 36, 20, this.bounds.height - 20),
      this.game.assets,
    );
    soldier.clampTo(this.bounds);
    this.deployed.add(record.id);
    this.shadows.push(soldier);
    this.effects.addRing(soldier.x, soldier.y, 30, '#8b5cf6', 0.45);
    this.effects.addText(soldier.x, soldier.y - soldier.topExtent - 4, `${record.name} vào thay`, { color: '#d9b8ff', size: 13, life: 1.4 });
  }

  /** Quái (không phải quái triệu hồi) gục xuống để lại xác bóng nếu loại này Arise được. */
  spawnCorpse(monster) {
    const { shadows } = this.game;
    if (!shadows.canArise(monster.typeId)) return;
    if (!shadows.isAvailable(monster.typeId)) {
      // Boss đã thu phục từ trước: không để lại xác
      this.effects.addText(monster.x, monster.y, 'Đã thu phục trước đó', { color: '#8f88b5', size: 14, life: 1.6 });
      return;
    }
    const lifeMax = SHADOW_SOURCES[monster.typeId].corpseLife ?? CORPSE_LIFETIME;
    this.corpses.push({
      x: monster.x,
      y: monster.y,
      sourceId: monster.typeId,
      name: monster.name,
      // Boss tầng cao được phóng đại chỉ số: quân thu phục vẫn lấy chỉ số gốc
      ...(monster.isBoss ? bossShadowStats(monster.typeId) : { maxHp: monster.maxHp, atk: monster.atk, def: monster.def }),
      life: lifeMax,
      lifeMax,
      attempt: 0,
      consumed: false,
    });
  }

  /** Hiệu ứng đòn của quân bóng: vệt bắn cho pháp sư, vết chém cho cận chiến. */
  handleShadowAttack(shadow, target) {
    if (shadow.ranged) {
      this.effects.addTrail(shadow.x, shadow.y, target.x, target.y, shadow.color, 0.15);
    } else {
      this.effects.addArc(shadow.x, shadow.y, shadow.facing, 44, 90, shadow.color, 0.14);
    }
  }

  /**
   * Skill Arise được SkillSystem gọi khi có xác trong tầm.
   * @returns {boolean} false nếu bị từ chối (không tốn MP), true nếu đã ra lệnh (thành công hay không)
   */
  tryArise(corpse) {
    const { shadows } = this.game;
    if (!shadows.isAvailable(corpse.sourceId)) return false;
    if (!shadows.hasRoom) {
      this.effects.addText(corpse.x, corpse.y, `Kho quân bóng đã đầy, không thể Arise (${shadows.size}/${shadows.storageSize})`, { color: '#e8c35a', size: 14, life: 1.2 });
      return false;
    }

    const attempt = corpse.attempt ?? 0;
    const attemptsMax = shadows.getAriseAttempts(corpse.sourceId);
    // Trích xuất tăng cường (Q): tốn đá, cộng tỉ lệ cho đúng lần thử này; không đủ đá thì thử thường
    let boosted = false;
    if (this.boost) {
      this.boost = false;
      boosted = shadows.spendBoost(corpse.sourceId);
      if (!boosted) this.effects.addText(corpse.x, corpse.y - 20, 'Không đủ Đá Bóng Tối', { color: '#e8c35a', size: 13, life: 1.2 });
    }
    if (!shadows.rollArise(corpse.sourceId, attempt, boosted)) {
      this.game.audio?.play('ariseFail');
      this.effects.addRing(corpse.x, corpse.y, 50, '#5a4d85', 0.5);
      corpse.attempt = attempt + 1;
      if (corpse.attempt < attemptsMax) {
        // Boss: còn lượt thử, xác được giữ lại và làm mới thời gian tồn tại
        corpse.life = Math.max(corpse.life, corpse.lifeMax);
        if (this.state === 'victory') this.stateTimer = Math.max(this.stateTimer, ARISE_GRACE);
        this.effects.addText(corpse.x, corpse.y, `Thất bại... còn ${attemptsMax - corpse.attempt} lần thử`, { color: '#e8c35a', size: 15, life: 1.4 });
      } else {
        corpse.consumed = true; // Hết lượt thử: mất xác
        this.effects.addText(corpse.x, corpse.y, attemptsMax > 1 ? 'Thất bại... xác bóng tan biến' : 'Thất bại...', { color: '#8f88b5', size: 16, life: 1.2 });
      }
      return true;
    }

    corpse.consumed = true;
    this.game.audio?.play('arise');
    const level = this.game.progression.level;
    const record = shadows.recruit({ ...corpse, rank: shadows.rollRank(corpse.sourceId) }, level);
    const stats = shadows.getCombatStats(record);
    this.extracted?.push({ name: stats.name, rankName: stats.rankName, boss: Boolean(SHADOW_SOURCES[corpse.sourceId].unique) });
    this.game.quests?.record('arise');
    // Đội đầy mà có quân đã gục cùng nhóm cấp bậc thì quân mới thế chỗ; không thì về kho
    const { joined: inSquad, replaced } = shadows.addToSquadReplacing(record.id, this.fallen, level, this.formation);
    if (replaced) this.fallen = this.fallen.filter((id) => id !== replaced);
    if (inSquad) {
      this.deployed.add(record.id);
      this.shadows.push(new ShadowSoldier(stats, corpse.x, corpse.y, this.game.assets));
    }
    this.effects.addRing(corpse.x, corpse.y, 90, stats.rankColor, 0.7);
    // Cổng Arise pixel chỉ dành cho boss đặc biệt (nguồn `unique`); quái thường chỉ có vòng sáng và chữ
    if (SHADOW_SOURCES[corpse.sourceId].unique) this.effects.addSummon(corpse.x, corpse.y + 14);
    this.effects.addText(corpse.x, corpse.y, `ARISE! ${stats.name} [${stats.rankName}]`, { color: '#d9b8ff', size: 18, life: 1.6 });
    if (replaced) this.effects.addText(corpse.x, corpse.y + 18, `Thế chỗ ${shadows.get(replaced)?.name ?? 'quân đã gục'}, quân cũ về kho hồi phục`, { color: '#e8c35a', size: 13, life: 1.8 });
    else if (!inSquad) this.effects.addText(corpse.x, corpse.y + 18, 'Đội hình đầy: đã cất vào kho', { color: '#e8c35a', size: 13, life: 1.6 });
    return true;
  }

  handleBossPhase(boss, phase) {
    this.game.audio?.play('bossWarn');
    this.banner = { title: phase.announce ?? 'Boss chuyển phase!', subtitle: boss.name, time: 2.2 };
    this.effects.addRing(boss.x, boss.y, 200, '#ff4d5e', 0.8);
  }

  handleBossSummon(boss, { type, count }) {
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * (i + 0.5)) / count + Math.PI / 2;
      const offset = boss.radius + 45;
      const monster = new Monster(
        type,
        this.floor,
        clamp(boss.x + Math.cos(angle) * offset, 20, this.bounds.width - 20),
        clamp(boss.y + Math.sin(angle) * offset, 20, this.bounds.height - 20),
        undefined,
        this.game.assets,
      );
      monster.summoned = true; // Quái triệu hồi không cho thưởng
      monster.state = 'chase';
      monster.clampTo(this.bounds);
      this.monsters.push(monster);
      this.effects.addRing(monster.x, monster.y, 40, '#8b5cf6', 0.5);
    }
  }

  handleBossImpact(boss, pattern) {
    if (pattern.type === 'aoe' || pattern.type === 'teleport') {
      this.effects.addRing(boss.x, boss.y, pattern.radius, '#e0475b', 0.4);
      this.game.audio?.play('slam');
      if (pattern.type === 'aoe') this.effects.addBossSlam(boss.x, boss.y + boss.radius, pattern.radius);
    } else if (pattern.type === 'melee') {
      this.effects.addRing(boss.x, boss.y, boss.radius + pattern.range, '#e0475b', 0.25);
    }
  }

  handleShield(boss, pattern) {
    const from = this.monsters.length;
    this.handleBossSummon(boss, pattern.minions);
    this.guards = this.monsters.slice(from);
    boss.shielded = this.guards.length > 0;
    this.banner = { title: 'Lá chắn!', subtitle: 'Hạ hết vệ binh để phá', time: 2 };
  }

  /** Một vùng ngay dưới chân người chơi, các vùng còn lại rải ngẫu nhiên. */
  handleHazard(boss, pattern, player) {
    for (let i = 0; i < pattern.count; i += 1) {
      this.hazards.push({
        x: i === 0 ? player.x : randomRange(80, this.bounds.width - 80),
        y: i === 0 ? player.y : randomRange(70, this.bounds.height - 70),
        radius: pattern.radius,
        delay: pattern.delay,
        duration: pattern.duration,
        tick: 0,
        source: { x: 0, y: 0, atk: boss.atk, crit: 0 },
        multiplier: pattern.damageMultiplier,
      });
    }
  }

  updateHazards(deltaTime) {
    for (const hazard of this.hazards) {
      if (hazard.delay > 0) {
        hazard.delay -= deltaTime;
        continue;
      }
      hazard.duration -= deltaTime;
      hazard.tick -= deltaTime;
      if (hazard.tick > 0) continue;
      hazard.tick = HAZARD_TICK;
      for (const unit of [this.player, ...this.shadows]) {
        if (distance(hazard.x, hazard.y, unit.x, unit.y) > hazard.radius) continue;
        this.combat.dealDamage(hazard.source, unit, { multiplier: hazard.multiplier });
      }
    }
    this.hazards = this.hazards.filter((hazard) => hazard.duration > 0);
  }

  /** Boss gục thì quân của nó tan biến (không cho thưởng) và hàng đợi quái bị hủy. */
  handleBossDefeated() {
    this.encounter.queue.length = 0;
    this.hazards = [];
    for (const monster of this.monsters) {
      if (monster.isDead || monster.isBoss) continue;
      monster.hp = 0;
      monster.die();
      this.effects.addRing(monster.x, monster.y, 36, '#8b5cf6', 0.4);
    }
    this.banner = { title: 'BOSS ĐÃ BỊ ĐÁNH BẠI', subtitle: '', time: 1.8 };
  }

  // ---- Cập nhật ----

  update(deltaTime) {
    const { input } = this.game;
    if (this.state === 'victory' && this.holdingForBossArise()) {
      // Đang chờ Arise boss: Esc / Enter chỉ bỏ qua lượt chờ, không bỏ mất phần thưởng
      if (ARISE_SKIP_KEYS.some((key) => input.wasPressed(key))) this.stateTimer = 0;
    } else if (input.wasPressed('Escape')) {
      this.abandon();
      return;
    }

    const moveAxis = input.getMoveAxis();
    const wasDodging = this.player.isDodging;
    const stateBefore = this.state;
    this.player.update(deltaTime, moveAxis, input.wasPressed('Space'), this.bounds);
    if (!wasDodging && this.player.isDodging) this.game.audio?.play('dodge');
    // Cho phép Arise cả lúc chờ sau chiến thắng, để kịp thu phục quái cuối cùng
    if (input.wasPressed('KeyG') && this.shadows.length > 0) this.cycleShadowCommand();
    if (this.state === 'playing' || this.state === 'victory') this.handleSkillInput(moveAxis);
    this.skills.update(this.player, deltaTime);
    if (this.banner) this.banner.time -= deltaTime;

    switch (this.state) {
      case 'intro':
        this.monsters.forEach((monster) => monster.update(deltaTime, this.bounds));
        this.shadows.forEach((shadow) => shadow.update(deltaTime, this.bounds));
        this.stateTimer -= deltaTime;
        if (this.stateTimer <= 0) this.state = 'playing';
        break;
      case 'playing':
        this.combat.status.update([this.player, ...this.monsters, ...this.shadows], deltaTime);
        this.spawnQueued(deltaTime);
        this.updateMonsters(deltaTime);
        this.shadowAI.update(this.shadows, this.monsters, this.player, deltaTime, this.bounds);
        this.checkBattleEnd();
        break;
      default: // victory | defeat: quái ngừng hành động, chờ sang màn kết quả
        this.monsters.forEach((monster) => monster.update(deltaTime, this.bounds));
        this.shadows.forEach((shadow) => shadow.update(deltaTime, this.bounds));
        // Thắng mà hết xác để Arise thì không cần chờ lâu
        if (this.state === 'victory' && !this.canAriseNow() && this.stateTimer > ARISE_GRACE_MIN) {
          this.stateTimer = ARISE_GRACE_MIN;
        }
        // Boss còn lượt Arise: chờ tới khi thu phục được hoặc dùng hết lượt thử mới sang màn kết quả
        if (this.state === 'victory' && this.stateTimer > 0 && this.holdingForBossArise()) this.stateTimer = Math.max(this.stateTimer, ARISE_GRACE_MIN);
        else this.stateTimer -= deltaTime;
        if (this.stateTimer <= 0) this.finish();
        break;
    }

    if (stateBefore === 'playing' && (this.state === 'victory' || this.state === 'defeat')) this.game.audio?.play(this.state);
    if (this.state === 'playing' || this.state === 'victory') this.updateCorpses(deltaTime);
    this.monsters = this.monsters.filter((monster) => !monster.removable);
    this.shadows = this.shadows.filter((shadow) => !shadow.removable);
    this.effects.update(deltaTime);
  }

  /** Bỏ tầng: không nhận phần thưởng. */
  abandon() {
    this.game.scenes.change('tower');
  }

  updateMonsters(deltaTime) {
    for (const monster of this.monsters) {
      if (monster.isBoss) this.bossAI.update(monster, this.player, deltaTime, this.bounds);
    }
    this.ai.update(this.monsters, this.player, deltaTime, this.bounds, this.shadows);
    this.updateHazards(deltaTime);
    if (this.boss?.shielded && this.guards.every((guard) => guard.isDead)) {
      this.boss.shielded = false;
      this.effects.addRing(this.boss.x, this.boss.y, this.boss.radius + 40, '#8fd8ff', 0.5);
    }
  }

  /** Xác còn nhiều lượt thử (boss) không tự tan theo thời gian: chỉ mất khi thu phục xong hoặc hết lượt thử. */
  isHeldCorpse(corpse) {
    return !corpse.consumed && this.game.shadows.getAriseAttempts(corpse.sourceId) > 1;
  }

  /** Đang chờ người chơi Arise xác boss (có kỹ năng, còn chỗ trong kho, xác còn lượt thử). */
  holdingForBossArise() {
    return this.canAriseNow() && this.corpses.some((corpse) => this.isHeldCorpse(corpse));
  }

  updateCorpses(deltaTime) {
    for (const corpse of this.corpses) {
      if (!this.isHeldCorpse(corpse)) corpse.life -= deltaTime;
    }
    this.corpses = this.corpses.filter((corpse) => !corpse.consumed && corpse.life > 0);
  }

  /** Còn xác để Arise và người chơi thật sự Arise được (đã mở khóa, còn chỗ trong đội). */
  canAriseNow() {
    const { progression, shadows } = this.game;
    return progression.isSkillUnlocked(ARISE_SKILL_ID) && shadows.hasRoom && this.corpses.length > 0;
  }

  handleSkillInput(moveAxis) {
    const { input } = this.game;
    const context = {
      enemies: this.monsters,
      bounds: this.bounds,
      moveAxis,
      corpses: this.corpses,
      onArise: (corpse) => this.tryArise(corpse),
    };

    // Q: bật / tắt trích xuất tăng cường cho lần Arise kế (cần đã mở Arise)
    if (input.wasPressed(EXTRACTION.key) && this.game.progression.isSkillUnlocked(ARISE_SKILL_ID)) {
      this.boost = !this.boost;
      if (this.boost) this.effects.addText(this.player.x, this.player.y - 50, 'Trích xuất tăng cường: BẬT', { color: '#d9b8ff', size: 14, life: 1.1 });
    }

    // Giữ J để đánh liên tục (cooldown vẫn giới hạn tốc độ); kỹ năng cần nhấn từng lần
    if (input.isDown(SKILLS[BASIC_ATTACK_ID].key)) this.castSkill(BASIC_ATTACK_ID, context);
    for (const skillId of SKILL_BAR) {
      if (!this.game.progression.isSkillUnlocked(skillId)) continue; // Chưa mở khóa bằng điểm kỹ năng
      if (input.wasPressed(SKILLS[skillId].key)) this.castSkill(skillId, context);
    }
  }

  castSkill(skillId, context) {
    if (this.skills.use(this.player, skillId, context)) this.game.audio?.play(SKILL_SOUNDS[skillId]);
  }

  /** Sinh dần quái thường từ hàng đợi, giữ số quái đang sống không vượt maxAlive. */
  spawnQueued(deltaTime) {
    this.spawnTimer -= deltaTime;
    if (this.spawnTimer > 0) return;
    const aliveNormals = this.monsters.filter((m) => !m.isDead && !m.isBoss && !m.summoned).length;
    const [typeId] = this.encounter.takeSpawns(aliveNormals, 1);
    if (!typeId) return;

    const { x, y } = this.pickSpawnPoint();
    const monster = new Monster(typeId, this.floor, x, y, undefined, this.game.assets);
    monster.state = 'chase'; // Vừa xuất hiện đã biết vị trí người chơi
    monster.clampTo(this.bounds);
    this.monsters.push(monster);
    this.effects.addRing(monster.x, monster.y, 34, '#8b5cf6', 0.45);
    this.spawnTimer = SPAWN_INTERVAL;
  }

  /** Chọn điểm xuất hiện trong phòng, cách người chơi đủ xa. */
  pickSpawnPoint() {
    const margin = 30;
    let point = { x: margin, y: margin };
    for (let attempt = 0; attempt < 30; attempt += 1) {
      point = {
        x: randomRange(margin, this.bounds.width - margin),
        y: randomRange(margin, this.bounds.height - margin),
      };
      if (distance(point.x, point.y, this.player.x, this.player.y) >= SPAWN_MIN_DISTANCE) break;
    }
    return point;
  }

  checkBattleEnd() {
    if (this.player.isDead) {
      this.state = 'defeat';
      this.stateTimer = END_DELAY;
    } else if (this.encounter.isFinished && this.monsters.every((monster) => monster.isDead)) {
      this.state = 'victory';
      this.stateTimer = this.canAriseNow() ? ARISE_GRACE : END_DELAY;
    }
  }

  /** Tính kết quả, cộng phần thưởng và sang màn kết quả (chỉ một lần). */
  finish() {
    if (this.finished) return;
    this.finished = true;

    const summary = this.game.tower.resolveBattle({
      floor: this.floor,
      victory: this.state === 'victory',
      killExp: this.rewards.exp,
      killGold: this.rewards.gold,
      kills: this.rewards.kills,
    });
    // ProgressionSystem lo lên cấp; trang bị mới vào túi đồ
    const { progression, inventory } = this.game;
    summary.levelUp = progression.applyRewards({ exp: summary.exp, gold: summary.gold });
    // Thưởng tầng dùng addCopy: lỡ đã nhặt được món đó từ đồ rơi thì vẫn nhận thêm một bản
    summary.equipment.forEach((itemId) => inventory.addCopy(itemId));
    const drop = summary.victory
      ? rollDrop({ floor: this.floor, boss: Boolean(this.floorData?.boss) }, this.game.lootRng ?? Math.random)
      : null;
    summary.drops = drop ? [collectDrop(drop, { inventory, progression })] : [];
    this.game.shadows.addBooks(summary.books); // Sách EXP cho quân bóng (rỗng khi thua)
    this.game.shadows.addStones(summary.stones); // Đá Bóng Tối (0 khi thua)
    summary.extracted = [...(this.extracted ?? [])];
    const { quests } = this.game;
    quests?.record('kill', this.rewards.kills);
    if (summary.victory) {
      quests?.record('clear');
      if (this.floorData?.boss) quests?.record('boss');
    }
    summary.shadowLevelUps = summary.victory ? this.game.shadows.levelUpAfterVictory(progression.level, this.formation) : [];
    this.game.save();
    this.game.scenes.change('result', { summary });
  }

  // ---- Vẽ ----

  render(ctx) {
    const { width, height } = this.game;
    this.renderFloor(ctx, width, height);

    this.renderHazards(ctx); // Dưới xác bóng và thực thể
    this.renderCorpses(ctx);
    this.effects.renderBehind(ctx); // Cổng Arise và sóng đất nằm dưới chân thực thể

    // Vẽ theo trục y để thực thể ở dưới che thực thể ở trên
    // Quân bóng vẽ trước, người chơi và địch vẽ sau: đại quân đông cũng không che mất boss
    for (const layer of [[...this.shadows], [this.player, ...this.monsters]]) {
      layer.sort((a, b) => a.y - b.y).forEach((entity) => entity.render(ctx));
    }
    for (const entity of [this.player, ...this.monsters, ...this.shadows]) renderStatusIcons(ctx, entity);
    this.effects.render(ctx);

    const alive = this.monsters.filter((monster) => !monster.isDead);
    const { progression, shadows } = this.game;
    const ariseUnlocked = progression.isSkillUnlocked(ARISE_SKILL_ID);
    renderHUD(ctx, {
      shadowStatus: ariseUnlocked || shadows.size > 0
        ? {
          alive: this.shadows.filter((shadow) => !shadow.isDead).length,
          total: shadows.getSquad(this.formation).length,
          max: shadows.getCapacity(this.formation, progression.level),
          stored: shadows.size,
          command: this.shadowAI.command.name,
        }
        : null,
      progress: { level: progression.level, exp: progression.exp, expToNext: progression.expToNext },
      isSkillUnlocked: (skillId) => progression.isSkillUnlocked(skillId),
      player: this.player,
      skills: this.skills,
      rewards: this.rewards,
      ...this.hudProgress(alive),
      gold: progression.gold,
      portrait: this.game.assets?.getImage('player') ?? null,
      boss: this.boss && !this.boss.isDead ? this.boss : null,
      width,
      height,
    });
    renderBanner(ctx, width, this.banner);

    if (this.state === 'victory') renderCenterMessage(ctx, width, this.bounds.height, 'CHIẾN THẮNG', this.ariseWaitMessage());
    else if (this.state === 'defeat') renderCenterMessage(ctx, width, this.bounds.height, 'BẠN ĐÃ GỤC', '');
  }

  /** Dòng phụ khi chờ Arise boss: lượt thử hiện tại và phím bỏ qua. Rỗng khi không chờ. */
  ariseWaitMessage() {
    if (!this.holdingForBossArise()) return '';
    const corpse = this.corpses.find((c) => this.isHeldCorpse(c));
    const attemptsMax = this.game.shadows.getAriseAttempts(corpse.sourceId);
    return `Đứng gần xác ${corpse.name} và bấm R để Arise (lần ${(corpse.attempt ?? 0) + 1}/${attemptsMax}) - Enter: bỏ qua`;
  }

  hudProgress(alive) {
    return {
      floor: this.floor,
      floorName: this.floorData.name,
      monstersLeft: this.encounter.remaining + alive.filter((monster) => !monster.isBoss).length,
    };
  }

  /** Xác bóng: vòng tím nhấp nháy dưới đất, hiện gợi ý phím R khi người chơi đủ gần. */
  renderCorpses(ctx) {
    const { progression } = this.game;
    const skill = SKILLS[ARISE_SKILL_ID];
    const canUse = progression.isSkillUnlocked(ARISE_SKILL_ID);
    const pulse = (Math.sin(performance.now() / 180) + 1) / 2;

    for (const corpse of this.corpses) {
      const fade = Math.min(1, corpse.life / 1.5); // Mờ dần khi sắp biến mất
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.shadowColor = '#b36bff';
      ctx.shadowBlur = 16;
      ctx.strokeStyle = `rgba(179, 107, 255, ${0.5 + 0.4 * pulse})`;
      ctx.fillStyle = 'rgba(40, 20, 80, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(corpse.x, corpse.y + 4, 22 + 3 * pulse, 11 + 1.5 * pulse, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const near = distance(this.player.x, this.player.y, corpse.x, corpse.y) <= skill.range;
      if (canUse && near) {
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#d9b8ff';
        ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        const chance = Math.round(this.game.shadows.getAriseChance(corpse.sourceId, corpse.attempt ?? 0, this.boost) * 100);
        const attemptsMax = this.game.shadows.getAriseAttempts(corpse.sourceId);
        const tries = attemptsMax > 1 ? `, lần ${(corpse.attempt ?? 0) + 1}/${attemptsMax}` : '';
        ctx.fillText(`[R] Arise ${corpse.name} (${chance}%${tries}, ${skill.mpCost} MP)`, corpse.x, corpse.y - 18);
        const { shadows } = this.game;
        const cost = shadows.getBoostCost(corpse.sourceId);
        ctx.fillStyle = this.boost ? '#ffd84d' : '#8f88b5';
        ctx.fillText(`[${EXTRACTION.key.replace('Key', '')}] Trích xuất tăng cường ${this.boost ? 'BẬT' : 'tắt'} (+${Math.round(EXTRACTION.bonus * 100)}%, ${cost} đá, có ${shadows.stones})`, corpse.x, corpse.y - 34);
      }
      ctx.restore();
    }
  }

  renderHazards(ctx) {
    for (const hazard of this.hazards) {
      const active = hazard.delay <= 0;
      ctx.save();
      ctx.fillStyle = active ? 'rgba(224, 71, 91, 0.4)' : 'rgba(255, 180, 90, 0.12)';
      ctx.strokeStyle = active ? '#ff5d6e' : '#ffd1a1';
      ctx.lineWidth = active ? 3 : 1.5;
      ctx.beginPath();
      ctx.arc(clamp(hazard.x, 0, this.bounds.width), clamp(hazard.y, 0, this.bounds.height), hazard.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  renderFloor(ctx, width, height) {
    renderArena(ctx, width, height, Boolean(this.floorData?.boss), this.game.assets?.getImage('battle_bg') ?? null);
  }
}
