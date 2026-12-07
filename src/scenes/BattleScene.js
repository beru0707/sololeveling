// Cảnh chiến đấu của một tầng. Dữ liệu tầng lấy từ TowerSystem (towerData.js):
// quái thường xuất hiện dần theo Encounter, boss (nếu có) đứng sẵn từ đầu.
//
// Scene chỉ nối các thành phần lại với nhau: đọc input, gọi system, vẽ.
// Kết thúc trận, scene chuyển sang ResultScene với bản tóm tắt từ TowerSystem.resolveBattle().

import { Player } from '../entities/Player.js';
import { Monster } from '../entities/Monster.js';
import { Boss } from '../entities/Boss.js';
import { CombatSystem } from '../systems/CombatSystem.js';
import { SkillSystem } from '../systems/SkillSystem.js';
import { EnemyAISystem } from '../systems/EnemyAISystem.js';
import { BossAISystem } from '../systems/BossAISystem.js';
import { EffectSystem } from '../systems/EffectSystem.js';
import { BASIC_ATTACK_ID, SKILL_BAR, SKILLS } from '../data/skillData.js';
import { HUD_STRIP_HEIGHT, renderHUD, renderBanner, renderCenterMessage } from '../ui/HUD.js';
import { distance, clamp } from '../utils/MathUtils.js';
import { randomRange } from '../utils/RandomUtils.js';

const INTRO_TIME = 1.6; // Giới thiệu tầng, quái đứng yên
const END_DELAY = 1.8; // Dừng một nhịp sau thắng/thua trước khi sang màn kết quả
const SPAWN_INTERVAL = 0.7; // Giãn cách giữa hai quái xuất hiện
const SPAWN_MIN_DISTANCE = 260; // Quái không xuất hiện sát người chơi
const BOSS_SPAWN_Y = 95;

export class BattleScene {
  constructor(game) {
    this.game = game;
    this.bounds = { width: game.width, height: game.height - HUD_STRIP_HEIGHT };

    this.effects = new EffectSystem();
    this.combat = new CombatSystem({ onEvent: (event) => this.handleCombatEvent(event) });
    this.skills = new SkillSystem(this.combat, this.effects);
    this.ai = new EnemyAISystem(this.combat);
    this.bossAI = new BossAISystem(this.combat, {
      onPhaseChange: (boss, phase) => this.handleBossPhase(boss, phase),
      onSummon: (boss, minions) => this.handleBossSummon(boss, minions),
      onImpact: (boss, pattern) => this.handleBossImpact(boss, pattern),
    });

    this.player = null;
    this.monsters = [];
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
  }

  /** @param {{floor?: number}} [params] Tầng cần đánh; mặc định là tầng đang chọn trong tháp */
  enter({ floor } = {}) {
    const { tower } = this.game;
    this.floor = floor ?? tower.currentFloor;
    this.floorData = tower.getFloor(this.floor);
    this.encounter = tower.createEncounter(this.floor);

    const { progression, equipment } = this.game;
    this.player = new Player(
      this.bounds.width / 2,
      this.bounds.height - 90,
      progression.getCombatStats(equipment.getBonus()),
    );
    this.player.setSprite(this.game.assets?.getImage('player'), this.game.assets?.getFlash('player'));
    this.monsters = [];
    this.boss = null;
    this.rewards = { exp: 0, gold: 0, kills: 0 };
    this.finished = false;

    const bossId = this.encounter.takeBoss();
    if (bossId) {
      this.boss = new Boss(bossId, this.bounds.width / 2, BOSS_SPAWN_Y);
      this.monsters.push(this.boss);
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

  exit() {
    this.player = null;
    this.monsters = [];
    this.boss = null;
    this.effects.clear();
  }

  // ---- Sự kiện từ các system ----

  handleCombatEvent({ type, target, damage, crit }) {
    const isPlayerTarget = target === this.player;
    this.effects.addText(target.x, target.y - target.radius, crit ? `${damage}!` : String(damage), {
      color: isPlayerTarget ? '#ff5d6e' : crit ? '#ffd84d' : '#ffffff',
      size: crit ? 20 : 14,
    });
    if (type !== 'kill' || isPlayerTarget) return;

    if (!target.summoned) {
      this.rewards.exp += target.expReward;
      this.rewards.gold += target.goldReward;
      this.rewards.kills += 1;
      this.effects.addText(target.x, target.y, `+${target.expReward} EXP`, { color: '#a58bff', size: 13, life: 1.1 });
    }
    if (target.isBoss) this.handleBossDefeated();
  }

  handleBossPhase(boss, phase) {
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
      );
      monster.summoned = true; // Quái triệu hồi không cho thưởng
      monster.state = 'chase';
      this.monsters.push(monster);
      this.effects.addRing(monster.x, monster.y, 40, '#8b5cf6', 0.5);
    }
  }

  handleBossImpact(boss, pattern) {
    if (pattern.type === 'aoe' || pattern.type === 'teleport') {
      this.effects.addRing(boss.x, boss.y, pattern.radius, '#e0475b', 0.4);
    } else if (pattern.type === 'melee') {
      this.effects.addRing(boss.x, boss.y, boss.radius + pattern.range, '#e0475b', 0.25);
    }
  }

  /** Boss gục thì quân của nó tan biến (không cho thưởng) và hàng đợi quái bị hủy. */
  handleBossDefeated() {
    this.encounter.queue.length = 0;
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
    if (input.wasPressed('Escape')) {
      this.game.scenes.change('tower'); // Bỏ tầng: không nhận phần thưởng
      return;
    }

    const moveAxis = input.getMoveAxis();
    this.player.update(deltaTime, moveAxis, input.wasPressed('Space'), this.bounds);
    if (this.state === 'playing') this.handleSkillInput(moveAxis);
    this.skills.update(this.player, deltaTime);
    if (this.banner) this.banner.time -= deltaTime;

    switch (this.state) {
      case 'intro':
        this.monsters.forEach((monster) => monster.update(deltaTime, this.bounds));
        this.stateTimer -= deltaTime;
        if (this.stateTimer <= 0) this.state = 'playing';
        break;
      case 'playing':
        this.spawnQueued(deltaTime);
        this.updateMonsters(deltaTime);
        this.checkBattleEnd();
        break;
      default: // victory | defeat: quái ngừng hành động, chờ sang màn kết quả
        this.monsters.forEach((monster) => monster.update(deltaTime, this.bounds));
        this.stateTimer -= deltaTime;
        if (this.stateTimer <= 0) this.finish();
        break;
    }

    this.monsters = this.monsters.filter((monster) => !monster.removable);
    this.effects.update(deltaTime);
  }

  updateMonsters(deltaTime) {
    for (const monster of this.monsters) {
      if (monster.isBoss) this.bossAI.update(monster, this.player, deltaTime, this.bounds);
    }
    this.ai.update(this.monsters, this.player, deltaTime, this.bounds);
  }

  handleSkillInput(moveAxis) {
    const { input } = this.game;
    const context = { enemies: this.monsters, bounds: this.bounds, moveAxis };

    // Giữ J để đánh liên tục (cooldown vẫn giới hạn tốc độ); kỹ năng cần nhấn từng lần
    if (input.isDown(SKILLS[BASIC_ATTACK_ID].key)) this.skills.use(this.player, BASIC_ATTACK_ID, context);
    for (const skillId of SKILL_BAR) {
      if (!this.game.progression.isSkillUnlocked(skillId)) continue; // Chưa mở khóa bằng điểm kỹ năng
      if (input.wasPressed(SKILLS[skillId].key)) this.skills.use(this.player, skillId, context);
    }
  }

  /** Sinh dần quái thường từ hàng đợi, giữ số quái đang sống không vượt maxAlive. */
  spawnQueued(deltaTime) {
    this.spawnTimer -= deltaTime;
    if (this.spawnTimer > 0) return;
    const aliveNormals = this.monsters.filter((m) => !m.isDead && !m.isBoss && !m.summoned).length;
    const [typeId] = this.encounter.takeSpawns(aliveNormals, 1);
    if (!typeId) return;

    const { x, y } = this.pickSpawnPoint();
    const monster = new Monster(typeId, this.floor, x, y);
    monster.state = 'chase'; // Vừa xuất hiện đã biết vị trí người chơi
    this.monsters.push(monster);
    this.effects.addRing(x, y, 34, '#8b5cf6', 0.45);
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
      this.stateTimer = END_DELAY;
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
    summary.equipment.forEach((itemId) => inventory.add(itemId));
    this.game.save();
    this.game.scenes.change('result', { summary });
  }

  // ---- Vẽ ----

  render(ctx) {
    const { width, height } = this.game;
    this.renderFloor(ctx, this.bounds.width, this.bounds.height);

    // Vẽ theo trục y để thực thể ở dưới che thực thể ở trên
    [this.player, ...this.monsters]
      .sort((a, b) => a.y - b.y)
      .forEach((entity) => entity.render(ctx));
    this.effects.render(ctx);

    const alive = this.monsters.filter((monster) => !monster.isDead);
    const { progression } = this.game;
    renderHUD(ctx, {
      progress: { level: progression.level, exp: progression.exp, expToNext: progression.expToNext },
      isSkillUnlocked: (skillId) => progression.isSkillUnlocked(skillId),
      player: this.player,
      skills: this.skills,
      rewards: this.rewards,
      floor: this.floor,
      monstersLeft: this.encounter.remaining + alive.filter((monster) => !monster.isBoss).length,
      boss: this.boss && !this.boss.isDead ? this.boss : null,
      width,
      height,
    });
    renderBanner(ctx, width, this.banner);

    if (this.state === 'victory') renderCenterMessage(ctx, width, this.bounds.height, 'CHIẾN THẮNG', '');
    else if (this.state === 'defeat') renderCenterMessage(ctx, width, this.bounds.height, 'BẠN ĐÃ GỤC', '');
  }

  renderFloor(ctx, width, height) {
    ctx.fillStyle = '#0d0a1a';
    ctx.fillRect(0, 0, width, height);

    // Lưới sàn đá mờ
    ctx.strokeStyle = 'rgba(122, 92, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= width; x += 48) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = 0; y <= height; y += 48) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

    // Vignette
    const vignette = ctx.createRadialGradient(width / 2, height / 2, height / 3, width / 2, height / 2, width / 1.6);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, 'rgba(0,0,0,0.65)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
  }
}
