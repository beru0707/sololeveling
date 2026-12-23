// Trận đấu của các chế độ thử thách. Dùng lại BattleScene (đánh, kỹ năng, Arise, vẽ); phần khác nhau
// là quái sinh theo `run` của ModeSystem và cách tính kết quả.

import { BattleScene } from './BattleScene.js';
import { Player } from '../entities/Player.js';
import { Monster } from '../entities/Monster.js';
import { Boss } from '../entities/Boss.js';
import { createMonsterStats } from '../data/monsterData.js';
import { MODES, MODE_KILL_REWARD_RATIO } from '../data/modeData.js';
import { distance } from '../utils/MathUtils.js';
import { randomRange } from '../utils/RandomUtils.js';

const END_DELAY = 1.8;

export class ModeBattleScene extends BattleScene {
  constructor(game) {
    super(game);
    this.run = null;
    this.mode = null;
  }

  enter({ mode }) {
    const { progression, equipment, modes, assets } = this.game;
    this.mode = MODES[mode];
    this.formation = this.mode.formation;
    this.run = modes.createRun(mode);
    this.floor = this.run.statFloor;
    this.floorData = { boss: mode === 'boss_rush' };
    this.player = new Player(this.bounds.width / 2, this.bounds.height - 170, progression.getCombatStats(equipment.getBonus()));
    this.player.setSprite(assets?.getImage('player'), assets?.getFlash('player'));
    this.player.setWalkSheet(assets?.getImage('player_walk'), assets?.getFlash('player_walk'));
    this.monsters = [];
    this.corpses = [];
    this.hazards = [];
    this.guards = [];
    this.boss = null;
    this.rewards = { exp: 0, gold: 0, kills: 0 };
    this.expScale = 1; // Chế độ thử thách không tính là chơi lại tầng
    this.boost = false;
    this.extracted = [];
    this.finished = false;
    this.spawnShadows();
    this.state = 'playing';
    this.banner = { title: this.mode.name.toUpperCase(), subtitle: this.mode.description.split('.')[0], time: 2 };
  }

  /** Rút lui vẫn giữ phần đã giành được (tính như thua). */
  abandon() {
    if (this.state !== 'victory') this.state = 'defeat';
    this.finish();
  }

  // Quái được điều khiển bởi `run`, không dùng hàng đợi của tầng
  spawnQueued(deltaTime) {
    const alive = this.monsters.filter((m) => !m.isDead && !m.summoned).length;
    for (const event of this.run.update(deltaTime, { alive })) {
      if (event.type === 'spawn') this.spawn(event);
      else if (event.type === 'announce') this.banner = { title: event.title, subtitle: '', time: 1.6 };
      else if (event.type === 'cleared') this.recover(event);
    }
    this.floor = this.run.statFloor;
  }

  spawn(order) {
    if (order.boss) {
      this.boss = new Boss(order.boss, this.bounds.width / 2, 110, order, this.game.assets);
      this.monsters.push(this.boss);
      this.banner = { title: this.boss.name, subtitle: '', time: 1.8 };
      this.effects.addRing(this.boss.x, this.boss.y, 120, '#e0475b', 0.7);
      return;
    }
    const { x, y } = order.edge ? this.pickEdgePoint() : this.pickSpawnPoint();
    const monster = new Monster(order.typeId, order.statFloor, x, y, undefined, this.game.assets);
    // Tháp Vô Tận cộng thêm đà tăng theo đợt để cuối cùng người chơi chắc chắn gục
    monster.maxHp = Math.round(monster.maxHp * (order.hpScale ?? 1));
    monster.hp = monster.maxHp;
    monster.atk = Math.round(monster.atk * (order.atkScale ?? 1));
    const capped = createMonsterStats(order.typeId, this.game.modes.capFloor(order.statFloor));
    monster.expReward = Math.round(capped.expReward * MODE_KILL_REWARD_RATIO);
    monster.goldReward = Math.round(capped.goldReward * MODE_KILL_REWARD_RATIO);
    monster.state = 'chase';
    this.monsters.push(monster);
    this.effects.addRing(x, y, 34, '#8b5cf6', 0.45);
  }

  /** Điểm trên một trong bốn cạnh phòng, tránh sát người chơi. */
  pickEdgePoint() {
    const { width, height } = this.bounds;
    let point = { x: 24, y: 24 };
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const side = Math.floor(Math.random() * 4);
      point = side < 2
        ? { x: randomRange(24, width - 24), y: side === 0 ? 24 : height - 24 }
        : { x: side === 2 ? 24 : width - 24, y: randomRange(24, height - 24) };
      if (distance(point.x, point.y, this.player.x, this.player.y) >= 180) break;
    }
    return point;
  }

  /** Xác bóng dùng chỉ số đã giới hạn, không lấy chỉ số bị phóng đại của chế độ khó. */
  spawnCorpse(monster) {
    const before = this.corpses.length;
    super.spawnCorpse(monster);
    if (this.corpses.length === before) return;
    if (monster.isBoss) return; // BattleScene đã dùng chỉ số gốc cho xác boss
    const base = createMonsterStats(monster.typeId, this.game.modes.capFloor(this.floor));
    Object.assign(this.corpses.at(-1), { maxHp: base.maxHp, atk: base.atk, def: base.def });
  }

  recover({ healRatio, title }) {
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + Math.round(this.player.maxHp * healRatio));
    this.player.mp = this.player.stats.maxMp;
    this.hazards = [];
    this.banner = { title, subtitle: `Hồi ${Math.round(healRatio * 100)}% HP và đầy MP`, time: 2 };
  }

  /** Boss gục: chỉ quân nó gọi ra tan biến; quái của đợt vẫn còn. */
  handleBossDefeated() {
    for (const monster of this.monsters) {
      if (monster.isDead || !monster.summoned) continue;
      monster.hp = 0;
      monster.die();
    }
    this.hazards = [];
    this.banner = { title: 'BOSS ĐÃ BỊ ĐÁNH BẠI', subtitle: '', time: 1.6 };
  }

  checkBattleEnd() {
    if (this.player.isDead) this.state = 'defeat';
    else if (this.run.isComplete) this.state = 'victory';
    else return;
    this.stateTimer = END_DELAY;
  }

  finish() {
    if (this.finished) return;
    this.finished = true;
    const { progression, shadows, modes } = this.game;
    const victory = this.state === 'victory';
    const { bonus, cleared } = this.run;
    // Đấu trường thua chỉ giữ nửa thưởng hạ quái; hai chế độ kia giữ nguyên những gì đã giành được
    const ratio = !victory && this.mode.id === 'arena' ? 0.5 : 1;
    const summary = {
      mode: this.mode.id,
      victory,
      cleared,
      time: Math.floor(this.run.time),
      kills: this.rewards.kills,
      exp: Math.floor(this.rewards.exp * ratio) + bonus.exp,
      gold: Math.floor(this.rewards.gold * ratio) + bonus.gold,
      books: { ...bonus.books },
      items: { ...bonus.items },
    };
    summary.levelUp = progression.applyRewards({ exp: summary.exp, gold: summary.gold });
    shadows.addBooks(summary.books);
    shadows.addItems(summary.items);
    this.game.quests?.record('kill', this.rewards.kills);
    if (this.mode.id === 'boss_rush') this.game.quests?.record('boss', cleared);
    summary.shadowLevelUps = victory || cleared > 0
      ? shadows.levelUpAfterVictory(progression.level, this.formation)
      : [];
    Object.assign(summary, modes.record(this.run, { level: progression.level }));
    this.game.save();
    this.game.scenes.change('result', { summary });
  }

  hudProgress(alive) {
    return { floor: this.floor, floorName: '', monstersLeft: 0, headline: this.run.headline(alive.filter((m) => !m.summoned).length) };
  }
}
