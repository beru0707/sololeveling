// Cảnh chiến đấu. Phase 2: phòng thử với các đợt quái xoay vòng để kiểm tra combat.
// Phase 3 sẽ thay danh sách đợt bằng dữ liệu tầng (towerData) và TowerSystem.
//
// Scene chỉ nối các thành phần lại với nhau: đọc input, gọi system, vẽ.

import { Player } from '../entities/Player.js';
import { Monster } from '../entities/Monster.js';
import { CombatSystem } from '../systems/CombatSystem.js';
import { SkillSystem } from '../systems/SkillSystem.js';
import { EnemyAISystem } from '../systems/EnemyAISystem.js';
import { EffectSystem } from '../systems/EffectSystem.js';
import { BASIC_ATTACK_ID, SKILL_BAR, SKILLS } from '../data/skillData.js';
import { HUD_STRIP_HEIGHT, renderHUD, renderCenterMessage } from '../ui/HUD.js';
import { distance } from '../utils/MathUtils.js';
import { randomRange } from '../utils/RandomUtils.js';

// Danh sách đợt tạm thời; sau khi hết một vòng thì tăng "tầng" để quái mạnh dần.
const TEST_WAVES = [
  ['goblin', 'goblin', 'goblin'],
  ['wolf', 'wolf', 'goblin', 'goblin'],
  ['skeleton', 'skeleton', 'wolf'],
  ['orc', 'goblin', 'goblin'],
  ['shadow_knight', 'skeleton'],
];

const SPAWN_MIN_DISTANCE = 280; // Quái không xuất hiện sát người chơi
const NEXT_WAVE_HEAL_RATIO = 0.5;

export class BattleScene {
  constructor(game) {
    this.game = game;
    this.bounds = { width: game.width, height: game.height - HUD_STRIP_HEIGHT };

    this.effects = new EffectSystem();
    this.combat = new CombatSystem({ onEvent: (event) => this.handleCombatEvent(event) });
    this.skills = new SkillSystem(this.combat, this.effects);
    this.ai = new EnemyAISystem(this.combat);

    this.player = null;
    this.monsters = [];
    this.waveIndex = 0; // Đếm từ 0
    this.state = 'playing'; // playing | cleared | dead
    this.rewards = { exp: 0, gold: 0, kills: 0 };
  }

  enter() {
    this.player = new Player(this.bounds.width / 2, this.bounds.height / 2);
    this.startWave();
  }

  exit() {
    this.player = null;
    this.monsters = [];
    this.effects.clear();
  }

  startWave() {
    const composition = TEST_WAVES[this.waveIndex % TEST_WAVES.length];
    const floor = 1 + Math.floor(this.waveIndex / TEST_WAVES.length);
    this.monsters = composition.map((typeId) => {
      const { x, y } = this.pickSpawnPoint();
      return new Monster(typeId, floor, x, y);
    });
    this.state = 'playing';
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

  handleCombatEvent({ type, target, damage, crit }) {
    const isPlayerTarget = target === this.player;
    this.effects.addText(target.x, target.y - target.radius, crit ? `${damage}!` : String(damage), {
      color: isPlayerTarget ? '#ff5d6e' : crit ? '#ffd84d' : '#ffffff',
      size: crit ? 20 : 14,
    });
    if (type === 'kill' && !isPlayerTarget) {
      this.rewards.exp += target.expReward;
      this.rewards.gold += target.goldReward;
      this.rewards.kills += 1;
      this.effects.addText(target.x, target.y, `+${target.expReward} EXP`, { color: '#a58bff', size: 13, life: 1.1 });
    }
  }

  update(deltaTime) {
    const { input } = this.game;
    if (input.wasPressed('Escape')) {
      this.game.scenes.change('menu');
      return;
    }

    const moveAxis = input.getMoveAxis();
    this.player.update(deltaTime, moveAxis, input.wasPressed('Space'), this.bounds);
    this.handleSkillInput(moveAxis);
    this.skills.update(this.player, deltaTime);

    if (this.state === 'playing') this.ai.update(this.monsters, this.player, deltaTime, this.bounds);
    else this.monsters.forEach((monster) => monster.update(deltaTime, this.bounds));
    this.monsters = this.monsters.filter((monster) => !monster.removable);
    this.effects.update(deltaTime);

    this.updateState(input);
  }

  handleSkillInput(moveAxis) {
    const { input } = this.game;
    const context = { enemies: this.monsters, bounds: this.bounds, moveAxis };

    // Giữ J để đánh liên tục (cooldown vẫn giới hạn tốc độ); kỹ năng cần nhấn từng lần
    if (input.isDown(SKILLS[BASIC_ATTACK_ID].key)) this.skills.use(this.player, BASIC_ATTACK_ID, context);
    for (const skillId of SKILL_BAR) {
      if (input.wasPressed(SKILLS[skillId].key)) this.skills.use(this.player, skillId, context);
    }
  }

  updateState(input) {
    if (this.state === 'playing') {
      if (this.player.isDead) this.state = 'dead';
      else if (this.monsters.every((monster) => monster.isDead)) this.state = 'cleared';
    } else if (this.state === 'cleared' && input.wasPressed('Enter')) {
      this.waveIndex += 1;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + this.player.maxHp * NEXT_WAVE_HEAL_RATIO);
      this.player.mp = this.player.stats.maxMp;
      this.startWave();
    } else if (this.state === 'dead' && input.wasPressed('Enter')) {
      this.player.respawn(this.bounds.width / 2, this.bounds.height / 2);
      this.startWave(); // Hồi sinh và làm lại đợt hiện tại
    }
  }

  render(ctx) {
    const { width, height } = this.game;
    this.renderFloor(ctx, this.bounds.width, this.bounds.height);

    // Vẽ theo trục y để thực thể ở dưới che thực thể ở trên
    [this.player, ...this.monsters]
      .sort((a, b) => a.y - b.y)
      .forEach((entity) => entity.render(ctx));
    this.effects.render(ctx);

    renderHUD(ctx, {
      player: this.player,
      skills: this.skills,
      rewards: this.rewards,
      waveNumber: this.waveIndex + 1,
      monstersLeft: this.monsters.filter((monster) => !monster.isDead).length,
      width,
      height,
    });

    if (this.state === 'cleared') {
      renderCenterMessage(ctx, width, this.bounds.height, 'HOÀN THÀNH ĐỢT', 'Nhấn Enter để sang đợt tiếp theo');
    } else if (this.state === 'dead') {
      renderCenterMessage(ctx, width, this.bounds.height, 'BẠN ĐÃ GỤC', 'Nhấn Enter để hồi sinh và thử lại đợt này');
    }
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
