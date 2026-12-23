// Mô hình cân bằng kỳ vọng (không mô phỏng từng khung hình): đọc thẳng các bảng dữ liệu của game
// rồi ước tính thời gian hạ tầng, sát thương nhận vào và số lần phải cày để vượt từng tầng.
// Không phụ thuộc Canvas / DOM nên chạy được trong Node. Chỉ dùng để tìm tầng "tường" và lệch đường cong,
// không thay thế việc chơi thử.
//
// Giả định (đều chỉnh được qua `options`):
//   engage     tỉ lệ thời gian người chơi thực sự đánh trúng (còn lại là đuổi, né, lùi)
//   hitRate    tỉ lệ đòn của quái / boss trúng người chơi (phần còn lại bị né trong lúc gồng)
//   approach   giây mất cho mỗi quái để tiếp cận
// Bỏ qua: quân bóng (nên kết quả thiên về khó), quái do boss triệu hồi, lá chắn / hazard của boss, hồi máu giữa trận.

import { rollDrop } from '../src/systems/LootSystem.js';
import { PLAYER_BASE } from '../src/data/playerData.js';
import { SKILLS, BASIC_ATTACK_ID } from '../src/data/skillData.js';
import { SKILL_UNLOCK_COST, REPLAY_EXP_RATIO } from '../src/data/progressionData.js';
import { SKILL_LEVELING } from '../src/data/skillUpgradeData.js';
import { resolveSkill, getBranches } from '../src/systems/SkillUpgradeSystem.js';
import { createMonsterStats } from '../src/data/monsterData.js';
import { BOSSES, towerBossScale } from '../src/data/bossData.js';
import { TOWER_FLOORS } from '../src/data/towerData.js';
import { EQUIPMENT, EMPTY_BONUS, SLOTS, setBonus } from '../src/data/equipmentData.js';
import { ProgressionSystem } from '../src/systems/ProgressionSystem.js';
import { CombatSystem, CRIT_MULTIPLIER } from '../src/systems/CombatSystem.js';

export const DEFAULT_OPTIONS = {
  loot: 1, // 0 = bỏ qua đồ rơi ngẫu nhiên
  seed: 1,
  floors: 100,
  engage: 0.6,
  hitRate: 0.5,
  approach: 1.0,
  safeRatio: 0.7, // Chỉ dám vào tầng khi dự kiến mất không quá 70% máu
  bossSafeRatio: 1, // Boss: dám đánh tới khi dự kiến mất gần hết máu
  replayExp: REPLAY_EXP_RATIO, // Tỉ lệ EXP khi cày lại tầng đã qua
  maxFarm: 400, // Số lần cày tối đa trước khi coi là kẹt
  alloc: { atk: 3, maxHp: 2, def: 2 }, // Tỉ lệ cộng điểm chỉ số
  mpPool: 20, // Giây dùng để phân bổ kho MP ban đầu vào nhịp đánh
  branch: 0, // Nhánh kỹ năng chọn khi đủ cấp: chỉ số trong danh sách nhánh (0 hoặc 1), -1 = không chọn nhánh
  upgrade: 1, // 1: dồn điểm kỹ năng vào nâng cấp; 0: chỉ mở khóa
};

const DPS_SKILLS = ['slash', 'dash', 'shadow_strike', 'shadow_explosion'];
const SKILL_UNLOCK_ORDER = ['shadow_strike', 'shadow_explosion', 'arise'];

/** Nhân các kỹ năng gây sát thương theo nhịp hồi chiêu, giới hạn bởi MP. Trả về hệ số sát thương mỗi giây (theo ATK thô). */
export function damageRate(stats, unlocked, options = DEFAULT_OPTIONS) {
  const basic = SKILLS[BASIC_ATTACK_ID];
  let rate = basic.damageMultiplier / basic.cooldown;
  let mpRate = 0;
  let skillRate = 0;
  for (const id of DPS_SKILLS) {
    if (!unlocked.has(id)) continue;
    const skill = resolveSkill(SKILLS[id], stats.skillLevels?.[id] ?? 1, stats.skillBranches?.[id] ?? null);
    skillRate += skill.damageMultiplier / skill.cooldown;
    mpRate += skill.mpCost / skill.cooldown;
  }
  const budget = stats.mpRegen + stats.maxMp / options.mpPool;
  const scale = mpRate > budget ? budget / mpRate : 1;
  rate += skillRate * scale;
  return rate;
}

/** Sát thương mỗi giây (đã tính chí mạng kỳ vọng và hao hụt do không luôn đánh trúng) lên mục tiêu có `def`. */
export function playerDps(stats, unlocked, targetDef, options = DEFAULT_OPTIONS) {
  const base = Math.max(1, stats.atk - targetDef * 0.5); // CombatSystem.calculateDamage, hệ số 1
  const critFactor = 1 + stats.crit * (CRIT_MULTIPLIER - 1);
  return base * critFactor * damageRate(stats, unlocked, options) * options.engage;
}

function monsterDps(monster, playerDef, options) {
  const perHit = CombatSystem.calculateDamage(monster.atk, playerDef, 1, false);
  return (perHit / (monster.attackCooldown + monster.windup)) * options.hitRate;
}

/** Danh sách loại quái theo trọng số, xen kẽ đều (không ngẫu nhiên) để kết quả lặp lại được. */
function expandQueue(floorData) {
  const total = floorData.monsters.reduce((sum, m) => sum + m.weight, 0);
  const raw = floorData.monsters.map((m) => ({ type: m.type, exact: (floorData.monsterCount * m.weight) / total }));
  const counts = raw.map((r) => ({ type: r.type, count: Math.floor(r.exact), rest: r.exact - Math.floor(r.exact) }));
  let missing = floorData.monsterCount - counts.reduce((s, c) => s + c.count, 0);
  for (const c of [...counts].sort((a, b) => b.rest - a.rest)) {
    if (missing <= 0) break;
    c.count += 1;
    missing -= 1;
  }
  const queue = [];
  const left = counts.map((c) => ({ ...c, remaining: c.count }));
  for (let i = 0; i < floorData.monsterCount; i += 1) {
    left.sort((a, b) => b.remaining / (b.count || 1) - a.remaining / (a.count || 1));
    const pick = left.find((c) => c.remaining > 0);
    pick.remaining -= 1;
    queue.push(pick.type);
  }
  return queue;
}

function bossDps(bossId, floor, playerDef, options) {
  const base = BOSSES[bossId];
  const { hpScale, atkScale } = towerBossScale(bossId, floor);
  const atk = Math.round(base.atk * atkScale);
  const phaseDps = base.phases.map((phase) => {
    let dmg = 0;
    let cycle = 0;
    for (const id of phase.patterns) {
      const p = base.patterns[id];
      const mult = p.type === 'summon' || p.type === 'shield' ? 0 : p.damageMultiplier ?? 0;
      dmg += CombatSystem.calculateDamage(atk, playerDef, mult, false) * (mult > 0 ? 1 : 0);
      cycle += p.windup + p.recover + phase.attackDelay;
    }
    return (dmg / cycle) * options.hitRate;
  });
  return { hp: Math.round(base.hp * hpScale), def: base.def, phaseDps, def2: base.def };
}

/**
 * Ước tính một lần đánh tầng `floor`.
 * @returns {{time:number, damage:number, ratio:number, exp:number, gold:number}}
 */
export function evaluateFloor(floorData, stats, unlocked, options = DEFAULT_OPTIONS) {
  const floor = floorData.floor;
  const queue = expandQueue(floorData);
  const mobs = queue.map((type) => createMonsterStats(type, floor));
  const meanDps = mobs.length ? mobs.reduce((s, m) => s + monsterDps(m, stats.def, options), 0) / mobs.length : 0;

  let time = 0;
  let damage = 0;
  let exp = floorData.expReward;
  let gold = floorData.goldReward;
  mobs.forEach((mob, i) => {
    const killTime = mob.maxHp / playerDps(stats, unlocked, mob.def, options) + options.approach;
    const alive = Math.min(floorData.maxAlive, mobs.length - i);
    time += killTime;
    damage += killTime * alive * meanDps;
    exp += mob.expReward;
    gold += mob.goldReward;
  });

  if (floorData.boss) {
    const boss = bossDps(floorData.boss, floor, stats.def, options);
    const dps = playerDps(stats, unlocked, boss.def, options);
    const half = boss.hp / 2 / dps;
    time += half * 2 + options.approach;
    damage += half * boss.phaseDps[0] + half * (boss.phaseDps[1] ?? boss.phaseDps[0]);
    exp += BOSSES[floorData.boss].expReward;
    gold += BOSSES[floorData.boss].goldReward;
  }
  return { time, damage, ratio: damage / stats.maxHp, exp, gold };
}

/** Chỉ số của bộ đồ tốt nhất ghép từ các món đang có (thử mọi tổ hợp, tính cả thưởng bộ). */
function equipmentBonus(owned) {
  const score = (b) => b.atk * 2 + b.def + b.hp / 10 + b.crit * 200;
  let combos = [[]];
  for (const slot of SLOTS) {
    const items = [...owned].map((id) => EQUIPMENT[id]).filter((item) => item.slot === slot);
    if (items.length) combos = combos.flatMap((combo) => items.map((item) => [...combo, item]));
  }
  const totals = combos.map((combo) => {
    const bonus = setBonus(combo);
    for (const item of combo) for (const key of Object.keys(EMPTY_BONUS)) bonus[key] += item[key];
    return bonus;
  });
  return totals.reduce((a, b) => (score(b) > score(a) ? b : a));
}

/** Bộ sinh số có hạt giống để mô phỏng đồ rơi lặp lại được. */
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Chia điểm chỉ số theo tỉ lệ `alloc` (chọn khóa đang thiếu so với tỉ lệ nhiều nhất). */
function spendPoints(progression, alloc) {
  const keys = Object.keys(alloc);
  const total = keys.reduce((s, k) => s + alloc[k], 0);
  while (progression.statPoints > 0) {
    const spent = keys.reduce((s, k) => s + progression.allocated[k], 0) + 1;
    const key = keys.reduce((a, b) => (
      alloc[b] / total - progression.allocated[b] / spent > alloc[a] / total - progression.allocated[a] / spent ? b : a));
    progression.allocateStat(key);
  }
}

function spendSkills(progression, options) {
  for (const id of SKILL_UNLOCK_ORDER) {
    if (progression.canUnlockSkill(id) && !progression.isSkillUnlocked(id)) progression.unlockSkill(id);
  }
  if (!options.upgrade || !SKILL_UNLOCK_ORDER.every((id) => progression.isSkillUnlocked(id))) return;
  // Sau khi mở đủ: chọn nhánh khi đạt cấp, rồi nâng cấp kỹ năng đang thấp cấp nhất mà còn đủ điểm
  for (;;) {
    let acted = false;
    for (const id of SKILL_LEVELING.upgradable) {
      const branches = getBranches(id);
      if (options.branch >= 0 && branches[options.branch] && progression.chooseBranch(id, branches[options.branch].id)) acted = true;
    }
    const next = SKILL_LEVELING.upgradable
      .filter((id) => progression.canUpgradeSkill(id))
      .sort((a, b) => progression.getSkillLevel(a) - progression.getSkillLevel(b))[0];
    if (next && progression.upgradeSkill(next)) acted = true;
    if (!acted) break;
  }
}

/**
 * Chạy người chơi mẫu leo tháp theo thứ tự: tầng nào dự kiến mất quá `safeRatio` máu thì cày lại tầng đã qua
 * cho tới khi đủ mạnh (hoặc hết `maxFarm` lần thì coi là kẹt).
 */
export function simulateRun(userOptions = {}) {
  const options = { ...DEFAULT_OPTIONS, ...userOptions };
  const progression = new ProgressionSystem();
  const owned = new Set();
  const rng = seeded(options.seed);
  const rows = [];
  let clock = 0;
  let stuckAt = null;

  const refresh = () => {
    spendPoints(progression, options.alloc);
    spendSkills(progression, options);
    return progression.getCombatStats(equipmentBonus(owned));
  };
  const apply = (run, floorData, first) => {
    progression.applyRewards({ exp: first ? run.exp : Math.round(run.exp * options.replayExp), gold: run.gold });
    if (first && floorData.equipmentReward) owned.add(floorData.equipmentReward);
    if (options.loot) {
      const drop = rollDrop({ floor: TOWER_FLOORS.indexOf(floorData) + 1, boss: Boolean(floorData.boss) }, rng);
      if (drop) owned.add(drop.itemId);
    }
    clock += run.time;
  };

  const limit = Math.min(options.floors, TOWER_FLOORS.length);
  for (let f = 1; f <= limit; f += 1) {
    const floorData = TOWER_FLOORS[f - 1];
    let stats = refresh();
    const levelBefore = progression.level;
    let farmRuns = 0;
    let farmTime = 0;

    while (evaluateFloor(floorData, stats, progression.unlockedSkills, options).ratio > (floorData.boss ? options.bossSafeRatio : options.safeRatio)) {
      // Cày tầng đã qua cho EXP / giây cao nhất mà vẫn an toàn
      let best = null;
      for (let g = Math.max(1, f - 12); g < f; g += 1) {
        const run = evaluateFloor(TOWER_FLOORS[g - 1], stats, progression.unlockedSkills, options);
        if (run.ratio > options.safeRatio) continue;
        const rate = run.exp / run.time;
        if (!best || rate > best.rate) best = { rate, run, floorData: TOWER_FLOORS[g - 1] };
      }
      if (!best && evaluateFloor(floorData, stats, progression.unlockedSkills, options).ratio <= 1) break; // Không có tầng để cày: đánh liều nếu vẫn dự kiến thắng
      if (!best || farmRuns >= options.maxFarm) {
        stuckAt = f;
        break;
      }
      apply(best.run, best.floorData, false);
      farmRuns += 1;
      farmTime += best.run.time;
      stats = refresh();
    }
    const attempt = evaluateFloor(floorData, stats, progression.unlockedSkills, options);
    rows.push({
      floor: f, boss: floorData.boss, levelBefore, levelAfter: progression.level,
      atk: Math.round(stats.atk), def: Math.round(stats.def), maxHp: Math.round(stats.maxHp),
      ratio: attempt.ratio, clearTime: attempt.time, farmRuns, farmTime,
      clock, stuck: stuckAt === f,
    });
    if (stuckAt === f) break;
    apply(attempt, floorData, true);
    stats = refresh();
    rows[rows.length - 1].clock = clock;
    rows[rows.length - 1].levelAfter = progression.level;
  }
  return { options, rows, finalLevel: progression.level, totalSeconds: clock, stuckAt };
}
