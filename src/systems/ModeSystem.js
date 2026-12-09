// Ba chế độ thử thách: luật sinh quái, phần thưởng, kỷ lục và danh hiệu. Không chứa Canvas hay DOM.
// Mỗi lượt chơi là một "run": scene gọi run.update(dt, { alive }) và sinh quái theo lệnh trả về.
//   alive: số quái (không tính quái do boss gọi) đang sống trên sàn.

import { MODES, ENDLESS, BOSS_RUSH, ARENA, MODE_STAT_CAP_FLOOR } from '../data/modeData.js';
import { bossScaleForFloor } from '../data/bossData.js';
import { toInteger } from '../utils/MathUtils.js';

const MAX_SAVED = 1_000_000;

function addReward(total, { exp = 0, gold = 0, books = {}, items = {} }) {
  total.exp += exp;
  total.gold += gold;
  for (const [id, n] of Object.entries(books)) total.books[id] = (total.books[id] ?? 0) + n;
  for (const [id, n] of Object.entries(items)) total.items[id] = (total.items[id] ?? 0) + n;
}

const pick = (list, rng) => list[Math.floor(rng() * list.length)].type;

class Run {
  constructor(modeId, rng) {
    this.modeId = modeId;
    this.rng = rng;
    this.time = 0;
    this.cleared = 0; // đợt / boss đã hạ
    this.bonus = { exp: 0, gold: 0, books: {}, items: {} };
    this.isComplete = false;
  }
}

class EndlessRun extends Run {
  constructor(rng) {
    super('endless', rng);
    this.wave = 0;
    this.queue = [];
    this.timer = 1;
    this.active = false; // Đang trong một đợt
  }

  get statFloor() {
    return ENDLESS.startFloor + Math.max(1, this.wave);
  }

  get maxAlive() {
    return Math.min(ENDLESS.maxAlive, ENDLESS.baseAlive + Math.floor(this.wave / ENDLESS.aliveEveryWaves));
  }

  headline(alive) {
    return `Đợt ${Math.max(1, this.wave)}  -  Còn ${this.queue.length + alive} quái`;
  }

  startWave() {
    this.wave += 1;
    this.active = true;
    const count = Math.min(ENDLESS.maxMonsters, ENDLESS.baseMonsters + ENDLESS.monstersPerWave * (this.wave - 1));
    const pool = ENDLESS.pool.filter((entry) => entry.fromWave <= this.wave);
    const ramp = Math.max(0, this.wave - ENDLESS.rampFromWave);
    const hpScale = ENDLESS.hpRamp ** ramp;
    const atkScale = ENDLESS.atkRamp ** ramp;
    this.queue = Array.from({ length: count }, () => ({ typeId: pick(pool, this.rng), statFloor: this.statFloor, hpScale, atkScale }));
    if (this.wave % ENDLESS.bossEvery === 0) {
      const round = this.wave / ENDLESS.bossEvery - 1;
      const boss = ENDLESS.bosses[round % ENDLESS.bosses.length];
      const floorScale = bossScaleForFloor(boss, this.statFloor);
      this.queue.unshift({ boss, hpScale: floorScale.hpScale * hpScale, atkScale: floorScale.atkScale * atkScale });
    }
  }

  clearWave() {
    this.active = false;
    this.cleared = this.wave;
    addReward(this.bonus, { exp: ENDLESS.waveReward.exp * this.wave, gold: ENDLESS.waveReward.gold * this.wave });
    for (const milestone of ENDLESS.milestones) {
      if (this.wave % milestone.every === 0) addReward(this.bonus, milestone);
    }
  }

  update(deltaTime, { alive }) {
    this.time += deltaTime;
    const events = [];
    if (this.active && this.queue.length === 0 && alive === 0) {
      this.clearWave();
      this.timer = ENDLESS.wavePause;
      events.push({ type: 'cleared', healRatio: ENDLESS.healRatio, title: `Đã qua đợt ${this.wave}` });
    }
    this.timer -= deltaTime;
    if (this.timer > 0) return events;
    if (!this.active) {
      this.startWave();
      events.push({ type: 'announce', title: `ĐỢT ${this.wave}` });
    }
    if (this.queue.length > 0 && (this.queue[0].boss || alive < this.maxAlive)) {
      events.push({ type: 'spawn', ...this.queue.shift() });
      this.timer = ENDLESS.spawnInterval;
    }
    return events;
  }
}

class BossRushRun extends Run {
  constructor(rng) {
    super('boss_rush', rng);
    this.timer = 1;
    this.active = false;
    this.statFloor = BOSS_RUSH.statFloor;
  }

  headline() {
    return `Boss ${Math.min(this.cleared + 1, BOSS_RUSH.stages.length)}/${BOSS_RUSH.stages.length}`;
  }

  update(deltaTime, { alive }) {
    this.time += deltaTime;
    const events = [];
    if (this.isComplete) return events;
    if (this.active && alive === 0) {
      this.active = false;
      addReward(this.bonus, BOSS_RUSH.stages[this.cleared].reward);
      this.cleared += 1;
      this.timer = BOSS_RUSH.pause;
      if (this.cleared === BOSS_RUSH.stages.length) {
        this.isComplete = true;
        return events;
      }
      events.push({ type: 'cleared', healRatio: BOSS_RUSH.healRatio, title: 'Boss tiếp theo đang tới' });
    }
    this.timer -= deltaTime;
    if (!this.active && this.timer <= 0) {
      const { boss, hpScale = 1, atkScale = 1 } = BOSS_RUSH.stages[this.cleared];
      this.active = true;
      events.push({ type: 'spawn', boss, hpScale, atkScale });
    }
    return events;
  }
}

class ArenaRun extends Run {
  constructor(rng) {
    super('arena', rng);
    this.timer = 0.5;
    this.statFloor = ARENA.statFloor;
  }

  headline() {
    const left = Math.max(0, Math.ceil(ARENA.duration - this.time));
    return `Trụ thêm ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  }

  update(deltaTime, { alive }) {
    if (this.isComplete) return [];
    this.time = Math.min(ARENA.duration, this.time + deltaTime);
    const progress = this.time / ARENA.duration;
    if (this.time >= ARENA.duration) {
      this.isComplete = true;
      this.cleared = 1;
      addReward(this.bonus, ARENA.reward);
      return [];
    }
    this.timer -= deltaTime;
    const maxAlive = Math.round(ARENA.startAlive + (ARENA.endAlive - ARENA.startAlive) * progress);
    if (this.timer > 0 || alive >= maxAlive) return [];
    this.timer = ARENA.startInterval + (ARENA.endInterval - ARENA.startInterval) * progress;
    const pool = ARENA.pool.filter((entry) => entry.from <= this.time);
    return [{ type: 'spawn', edge: true, typeId: pick(pool, this.rng), statFloor: this.statFloor }];
  }
}

const RUNS = { endless: EndlessRun, boss_rush: BossRushRun, arena: ArenaRun };

export class ModeSystem {
  constructor() {
    this.records = {
      endless: [], // bảng điểm trên máy: [{ wave, level, date }]
      boss_rush: { bosses: 0, time: 0 }, // time: giây của lần hạ đủ boss nhanh nhất (0 = chưa)
      arena: { time: 0 },
    };
  }

  isUnlocked(modeId, tower) {
    return tower.highestCleared >= MODES[modeId].unlockFloor;
  }

  createRun(modeId, rng = Math.random) {
    return new RUNS[modeId](rng);
  }

  /** Mức tầng dùng để tính thưởng hạ quái và chỉ số xác bóng. */
  capFloor(floor) {
    return Math.min(MODE_STAT_CAP_FLOOR, floor);
  }

  get bestWave() {
    return this.records.endless[0]?.wave ?? 0;
  }

  /** Danh hiệu đã đạt, tính từ kỷ lục. */
  get titles() {
    return ENDLESS.titles.filter((title) => this.bestWave >= title.wave).map((title) => title.name);
  }

  /** Ghi kỷ lục sau lượt chơi. @returns {{newRecord:boolean, newTitles:string[]}} */
  record(run, { level = 1, date = new Date().toISOString().slice(0, 10) } = {}) {
    const before = this.titles;
    let newRecord = false;
    if (run.modeId === 'endless' && run.cleared > 0) {
      newRecord = run.cleared > this.bestWave;
      this.records.endless.push({ wave: run.cleared, level, date });
      this.records.endless.sort((a, b) => b.wave - a.wave);
      this.records.endless.length = Math.min(this.records.endless.length, ENDLESS.leaderboardSize);
    } else if (run.modeId === 'boss_rush') {
      const best = this.records.boss_rush;
      const time = run.isComplete ? Math.max(1, Math.round(run.time)) : 0;
      newRecord = run.cleared > best.bosses || (time > 0 && (best.time === 0 || time < best.time));
      best.bosses = Math.max(best.bosses, run.cleared);
      if (time > 0 && (best.time === 0 || time < best.time)) best.time = time;
    } else if (run.modeId === 'arena') {
      const time = Math.floor(run.time);
      newRecord = time > this.records.arena.time;
      this.records.arena.time = Math.max(time, this.records.arena.time);
    }
    return { newRecord, newTitles: this.titles.filter((name) => !before.includes(name)) };
  }

  toData() {
    const { endless, boss_rush: rush, arena } = this.records;
    return { endless: endless.map((row) => ({ ...row })), boss_rush: { ...rush }, arena: { ...arena } };
  }

  static fromData(data) {
    if (!data || typeof data !== 'object') throw new Error('Dữ liệu chế độ chơi không hợp lệ');
    const modes = new ModeSystem();
    modes.records.endless = (Array.isArray(data.endless) ? data.endless : [])
      .map((row) => ({
        wave: toInteger(row?.wave, 0, MAX_SAVED, 0),
        level: toInteger(row?.level, 1, MAX_SAVED, 1),
        date: /^\d{4}-\d{2}-\d{2}$/.test(row?.date) ? row.date : '',
      }))
      .filter((row) => row.wave > 0)
      .sort((a, b) => b.wave - a.wave)
      .slice(0, ENDLESS.leaderboardSize);
    modes.records.boss_rush = {
      bosses: toInteger(data.boss_rush?.bosses, 0, BOSS_RUSH.stages.length, 0),
      time: toInteger(data.boss_rush?.time, 0, MAX_SAVED, 0),
    };
    modes.records.arena = { time: toInteger(data.arena?.time, 0, ARENA.duration, 0) };
    return modes;
  }
}
