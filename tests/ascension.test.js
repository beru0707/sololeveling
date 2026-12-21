import { test } from 'node:test';
import assert from 'node:assert/strict';

import { ShadowSystem } from '../src/systems/ShadowSystem.js';
import { InventorySystem } from '../src/systems/InventorySystem.js';
import { EquipmentSystem } from '../src/systems/EquipmentSystem.js';
import { ProgressionSystem } from '../src/systems/ProgressionSystem.js';
import { TowerSystem } from '../src/systems/TowerSystem.js';
import { ExpeditionSystem } from '../src/systems/ExpeditionSystem.js';
import { ModeSystem } from '../src/systems/ModeSystem.js';
import { QuestSystem, dateKey, pickDailyIds } from '../src/systems/QuestSystem.js';
import { SaveSystem, SAVE_KEY } from '../src/systems/SaveSystem.js';
import { reforgeItem, applyReforge, getReforgeInfo } from '../src/systems/ForgeSystem.js';
import { BattleScene } from '../src/scenes/BattleScene.js';
import { PROMOTIONS, EXTRACTION, floorStones } from '../src/data/ascensionData.js';
import { REFORGE, rollAffixes, affixMax } from '../src/data/forgeData.js';
import { QUESTS, DAILY_COUNT } from '../src/data/questData.js';
import { EQUIPMENT } from '../src/data/equipmentData.js';
import { SHADOW_RANKS } from '../src/data/shadowData.js';

const corpse = (sourceId, extra = {}) => ({ sourceId, name: sourceId, maxHp: 100, atk: 20, def: 5, ...extra });

// ---------- Thăng bậc bằng Đá Bóng Tối ----------

test('thăng bậc: thành công đổi bậc, nhân chỉ số gốc theo hệ số, trừ đá', () => {
  const shadows = new ShadowSystem({ rng: () => 0 });
  const record = shadows.recruit(corpse('goblin'), 10);
  record.level = 5;
  shadows.stones = 10;
  const before = record.base.atk;
  const result = shadows.promote(record.id, 10);
  assert.deepEqual([result.ok, result.success, result.rank, result.spent], [true, true, 'elite', PROMOTIONS.normal.cost]);
  assert.equal(record.rank, 'elite');
  assert.equal(record.base.atk, Math.round(before * SHADOW_RANKS.elite.multiplier / SHADOW_RANKS.normal.multiplier));
  assert.equal(shadows.stones, 10 - PROMOTIONS.normal.cost);
});

test('thăng bậc: từ chối khi thiếu cấp, thiếu đá, đang viễn chinh hoặc bậc không thăng bằng đá (không trừ đá)', () => {
  const shadows = new ShadowSystem({ rng: () => 0 });
  const record = shadows.recruit(corpse('goblin'), 10);
  shadows.stones = 100;
  assert.equal(shadows.promote(record.id, 10).reason, 'level');
  record.level = 5;
  shadows.stones = 1;
  assert.equal(shadows.promote(record.id, 10).reason, 'stones');
  shadows.stones = 100;
  shadows.busy.add(record.id);
  assert.equal(shadows.promote(record.id, 10).reason, 'busy');
  shadows.busy.clear();
  assert.equal(shadows.stones, 100);

  record.rank = 'elite_knight'; // Lên Tướng chỉ bằng Ấn, không bằng đá
  record.level = 50;
  assert.equal(shadows.promote(record.id, 50).reason, 'invalid');
  assert.equal(shadows.promote('shadow-999', 50).reason, 'invalid');
});

test('thăng bậc: thất bại hoàn một phần đá, quân giữ nguyên bậc; Tướng lên Nguyên soái bằng đá', () => {
  const shadows = new ShadowSystem({ rng: () => 0.99 });
  const boss = shadows.recruit(corpse('orc_warlord', { rank: 'general' }), 30);
  boss.level = 20;
  shadows.stones = 100;
  const step = PROMOTIONS.general;
  const fail = shadows.promote(boss.id, 30);
  assert.deepEqual([fail.ok, fail.success, fail.rank], [true, false, 'general']);
  assert.equal(boss.rank, 'general');
  assert.equal(shadows.stones, 100 - (step.cost - Math.floor(step.cost * step.failRefund)));

  const win = shadows.promote(boss.id, 30, () => 0);
  assert.equal(win.success, true);
  assert.equal(shadows.getRankId(boss), 'marshal');
});

test('thăng bậc: quân rời đội khi hết ô cho bậc mới', () => {
  const shadows = new ShadowSystem({ rng: () => 0 });
  // Cấp chủ nhân 1: nhóm "Tướng trở lên" có 1 ô; nhóm Lính có 3. Hai Tướng cùng vào đội thì chỉ một vào được.
  const a = shadows.recruit(corpse('orc_warlord', { rank: 'general' }), 1);
  const b = shadows.recruit(corpse('shadow_sovereign', { rank: 'general' }), 1);
  assert.equal(shadows.isInSquad(a.id), true);
  assert.equal(shadows.isInSquad(b.id), false);
  const soldier = shadows.recruit(corpse('goblin'), 1);
  soldier.level = 5;
  shadows.stones = 50;
  shadows.promote(soldier.id, 1); // Vẫn là lính: còn trong đội
  assert.equal(shadows.isInSquad(soldier.id), true);
});

test('fromData: bậc đạt được bằng thăng bậc hợp lệ; bậc ngoài tầm với bị trả về bậc gốc; đá được lưu và kẹp', () => {
  const shadows = new ShadowSystem({ rng: () => 0 });
  const g = shadows.recruit(corpse('goblin'), 10);
  g.rank = 'elite_knight'; // Goblin tới được bằng đá: normal -> elite -> knight -> elite_knight
  const boss = shadows.recruit(corpse('orc_warlord', { rank: 'general' }), 10);
  boss.rank = 'grand_marshal';
  shadows.stones = 77;
  const data = JSON.parse(JSON.stringify(shadows.toData()));
  const back = ShadowSystem.fromData(data);
  assert.equal(back.stones, 77);
  assert.equal(back.get(g.id).rank, 'elite_knight');
  assert.equal(back.get(boss.id).rank, 'grand_marshal');

  data.army[0].rank = 'general'; // Goblin không thể lên Tướng bằng đá
  data.stones = -5;
  const dirty = ShadowSystem.fromData(data);
  assert.equal(dirty.get(g.id).rank, 'normal');
  assert.equal(dirty.stones, 0);
  assert.equal(ShadowSystem.fromData({ army: [] }).stones, 0, 'save cũ không có đá');
});

// ---------- Trích xuất tăng cường và đá rơi từ tầng ----------

test('trích xuất tăng cường: cộng tỉ lệ, kẹp 95%, trừ đúng giá, không đủ đá thì không trừ', () => {
  const shadows = new ShadowSystem();
  const base = shadows.getAriseChance('orc_warlord', 0);
  assert.equal(shadows.getAriseChance('orc_warlord', 0, true), base + EXTRACTION.bonus);
  assert.ok(Math.abs(shadows.getAriseChance('orc_warlord', 2, true) - 0.8) < 1e-9);
  assert.equal(shadows.getAriseChance('orc_warlord', 9, true), 0.95, 'kẹp 95%');
  assert.equal(shadows.getBoostCost('goblin'), EXTRACTION.defaultCost);
  assert.ok(shadows.getBoostCost('orc_warlord') > EXTRACTION.defaultCost);
  assert.equal(shadows.spendBoost('orc_warlord'), false);
  shadows.addStones(10);
  assert.equal(shadows.spendBoost('orc_warlord'), true);
  assert.equal(shadows.stones, 10 - shadows.getBoostCost('orc_warlord'));
  assert.equal(shadows.spendBoost('khong_co'), false);
});

test('đá rơi: tầng thường chỉ lần đầu vượt; boss mỗi lần hạ, lần đầu gấp đôi; thua không có', () => {
  const tower = new TowerSystem();
  assert.equal(tower.resolveBattle({ floor: 1, victory: true }).stones, 1);
  assert.equal(tower.resolveBattle({ floor: 1, victory: true }).stones, 0);
  const first = tower.resolveBattle({ floor: 5, victory: true }).stones;
  const again = tower.resolveBattle({ floor: 5, victory: true }).stones;
  assert.equal(first, again * 2);
  assert.ok(again > 0);
  assert.equal(tower.resolveBattle({ floor: 5, victory: false }).stones, 0);
  assert.equal(floorStones({ boss: 'x' }, 100, false), 3 + 20);
});

function battleStub({ rng = () => 0, stones = 0 } = {}) {
  const shadows = new ShadowSystem({ rng });
  shadows.stones = stones;
  const progression = new ProgressionSystem();
  const scene = new BattleScene({
    width: 960, height: 540, shadows, progression, quests: new QuestSystem(), save: () => true,
    tower: new TowerSystem(), input: {}, scenes: { change() {} },
  });
  scene.player = { x: 0, y: 0 };
  return { scene, shadows };
}

test('BattleScene.tryArise: bật tăng cường tốn đá, cộng tỉ lệ; hết một lần thử thì tự tắt', () => {
  // rng 0.5: boss Gruum lần 1 có 35% nên thường thất bại, có +25% = 60% thì thành công
  const { scene, shadows } = battleStub({ rng: () => 0.5, stones: 10 });
  scene.boost = true;
  const c = { x: 0, y: 0, sourceId: 'orc_warlord', name: 'Gruum', maxHp: 500, atk: 40, def: 10, attempt: 0, life: 12, lifeMax: 12 };
  assert.equal(scene.tryArise(c), true);
  assert.equal(scene.boost, false);
  assert.equal(shadows.size, 1, 'thu phục thành công nhờ +25%');
  assert.equal(shadows.stones, 10 - shadows.getBoostCost('orc_warlord'));
  assert.equal(scene.extracted.length, 1);
  assert.equal(scene.extracted[0].boss, true);
});

test('BattleScene.tryArise: bật tăng cường nhưng thiếu đá thì thử thường, không trừ đá', () => {
  const { scene, shadows } = battleStub({ rng: () => 0.5, stones: 1 });
  scene.boost = true;
  const c = { x: 0, y: 0, sourceId: 'orc_warlord', name: 'Gruum', maxHp: 500, atk: 40, def: 10, attempt: 0, life: 12, lifeMax: 12 };
  scene.tryArise(c);
  assert.equal(shadows.stones, 1);
  assert.equal(shadows.size, 0, '35% với rng 0.5: thất bại');
  assert.equal(scene.boost, false);
});

test('BattleScene.tryArise: cổng Arise pixel chỉ hiện khi thu phục boss đặc biệt, quái thường thì không', () => {
  const { scene } = battleStub({ rng: () => 0 });
  const portals = [];
  scene.effects.addSummon = (x, y) => portals.push([x, y]);
  scene.tryArise({ x: 0, y: 0, sourceId: 'goblin', name: 'Goblin', maxHp: 50, atk: 5, def: 1, attempt: 0, life: 7, lifeMax: 7 });
  assert.equal(portals.length, 0);
  scene.tryArise({ x: 0, y: 0, sourceId: 'orc_warlord', name: 'Gruum', maxHp: 500, atk: 40, def: 10, attempt: 0, life: 12, lifeMax: 12 });
  assert.equal(portals.length, 1);
});

// ---------- Tái rèn ----------

function forgeCtx(gold = 100000) {
  const inventory = new InventorySystem();
  const progression = new ProgressionSystem();
  progression.gold = gold;
  inventory.add('monarch_dagger');
  inventory.add('leather_armor');
  return { inventory, progression };
}

test('rollAffixes: số dòng theo độ hiếm, không trùng chỉ số, giá trị trong khoảng', () => {
  for (const item of Object.values(EQUIPMENT)) {
    for (let i = 0; i < 40; i += 1) {
      const lines = rollAffixes(item, Math.random);
      const stats = Object.keys(lines);
      assert.equal(stats.length, REFORGE.lines[item.rarity]);
      for (const [stat, value] of Object.entries(lines)) {
        assert.ok(value > 0 && value <= affixMax(stat, item.rarity) + 1e-9, `${stat} ${value}`);
      }
    }
  }
});

test('tái rèn: trừ vàng, chỉ áp dụng khi Giữ, tăng chỉ số thực tế; thiếu vàng thì từ chối', () => {
  const ctx = forgeCtx();
  const base = ctx.inventory.getStats('monarch_dagger');
  const info = getReforgeInfo('monarch_dagger', ctx);
  const roll = reforgeItem('monarch_dagger', ctx, () => 0.5);
  assert.equal(roll.ok, true);
  assert.equal(ctx.progression.gold, 100000 - info.cost);
  assert.deepEqual(ctx.inventory.getAffixes('monarch_dagger'), {}, 'chưa Giữ thì chưa đổi');

  applyReforge('monarch_dagger', roll.next, ctx);
  const after = ctx.inventory.getStats('monarch_dagger');
  const gained = Object.entries(roll.next).reduce((sum, [stat, v]) => sum + (stat === 'crit' ? 0 : v), 0);
  assert.ok(gained > 0);
  assert.equal(after.atk + after.def + after.hp, base.atk + base.def + base.hp + gained);

  assert.deepEqual(reforgeItem('monarch_dagger', forgeCtx(1), () => 0), { ok: false, reason: 'gold' });
  assert.deepEqual(reforgeItem('shade_ring', ctx, () => 0), { ok: false, reason: 'missing' });
});

test('tái rèn: lưu / tải giữ dòng phụ, làm sạch giá trị sai, mất khi món rời túi', () => {
  const ctx = forgeCtx();
  ctx.inventory.setAffixes('monarch_dagger', { atk: 3, crit: 0.01 });
  const restored = InventorySystem.fromData(JSON.parse(JSON.stringify(ctx.inventory.toData())));
  assert.deepEqual(restored.getAffixes('monarch_dagger'), { atk: 3, crit: 0.01 });

  const dirty = InventorySystem.fromData({
    items: ['leather_armor'],
    affixes: { leather_armor: { atk: 9999, speed: 5, def: -2, hp: 'x' }, monarch_dagger: { atk: 1 } },
  });
  assert.deepEqual(dirty.getAffixes('leather_armor'), { atk: affixMax('atk', 'common') }, 'kẹp, bỏ chỉ số lạ / âm / sai kiểu');
  assert.deepEqual(dirty.getAffixes('monarch_dagger'), {}, 'món không sở hữu bị bỏ');
  assert.deepEqual(InventorySystem.fromData({ items: ['leather_armor'] }).affixes, {}, 'save cũ');

  ctx.inventory.remove('monarch_dagger');
  assert.deepEqual(ctx.inventory.getAffixes('monarch_dagger'), {});
});

// ---------- Nhiệm vụ ngày ----------

const DAY1 = new Date(2026, 11, 10, 9).getTime();
const DAY2 = new Date(2026, 11, 11, 9).getTime();

test('nhiệm vụ ngày: cùng ngày cùng danh sách, đủ số lượng, không trùng; sang ngày mới làm mới', () => {
  assert.equal(dateKey(DAY1), '2026-12-10');
  const ids = pickDailyIds('2026-12-10');
  assert.equal(ids.length, DAILY_COUNT);
  assert.equal(new Set(ids).size, DAILY_COUNT);
  assert.deepEqual(pickDailyIds('2026-12-10'), ids);
  assert.ok(ids.every((id) => QUESTS[id]));

  const quests = new QuestSystem();
  assert.equal(quests.getQuests(DAY1).length, DAILY_COUNT);
  quests.record('kill', 5, DAY1);
  assert.equal(quests.ensureToday(DAY1), false);
  assert.equal(quests.ensureToday(DAY2), true);
  assert.ok(quests.getQuests(DAY2).every((q) => q.progress === 0 && !q.claimed));
});

test('nhiệm vụ ngày: tiến độ kẹp ở mục tiêu, nhận thưởng một lần, thưởng vào đúng chỗ', () => {
  const quests = new QuestSystem();
  const [first] = quests.getQuests(DAY1);
  const { quest } = first;
  const ctx = { progression: new ProgressionSystem(), shadows: new ShadowSystem() };

  assert.equal(quests.claim(quest.id, ctx, DAY1).reason, 'unfinished');
  quests.record(quest.event, quest.target * 3, DAY1);
  assert.equal(quests.getQuests(DAY1)[0].progress, quest.target);
  assert.equal(quests.claimable >= 1, true);

  const goldBefore = ctx.progression.gold;
  const result = quests.claim(quest.id, ctx, DAY1);
  assert.equal(result.ok, true);
  assert.equal(ctx.progression.gold, goldBefore + quest.reward.gold);
  assert.equal(ctx.shadows.stones, quest.reward.stones);
  assert.equal(quests.claim(quest.id, ctx, DAY1).reason, 'claimed');
  assert.equal(quests.claim('khong_co', ctx, DAY1).reason, 'invalid');
  quests.record(quest.event, 5, DAY1);
  assert.equal(quests.getQuests(DAY1)[0].progress, quest.target, 'đã nhận thì không đếm tiếp');
});

test('nhiệm vụ ngày: lưu / tải giữ tiến độ, bỏ id lạ và trùng, kẹp tiến độ', () => {
  const quests = new QuestSystem();
  const [first] = quests.getQuests(DAY1);
  quests.record(first.quest.event, 2, DAY1);
  const back = QuestSystem.fromData(JSON.parse(JSON.stringify(quests.toData())));
  assert.equal(back.day, '2026-12-10');
  assert.equal(back.getQuests(DAY1).find((q) => q.id === first.id).progress, Math.min(2, first.quest.target));

  const dirty = QuestSystem.fromData({
    day: '2026-12-10',
    entries: [{ id: first.id, progress: 99999, claimed: 'yes' }, { id: first.id, progress: 1 }, { id: 'lạ', progress: 1 }],
  });
  assert.equal(dirty.entries.length, 1);
  assert.equal(dirty.entries[0].progress, first.quest.target);
  assert.equal(dirty.entries[0].claimed, false);
  assert.equal(QuestSystem.fromData(undefined).entries.length, 0);
  assert.equal(QuestSystem.fromData({ day: 'hôm nay', entries: [] }).day, null);
});

// ---------- Save v6 ----------

function state() {
  const inventory = new InventorySystem();
  const shadows = new ShadowSystem();
  return {
    tower: new TowerSystem(),
    progression: new ProgressionSystem(),
    inventory,
    equipment: new EquipmentSystem(inventory),
    shadows,
    expedition: new ExpeditionSystem(shadows),
    modes: new ModeSystem(),
    quests: new QuestSystem(),
  };
}

function memoryStorage() {
  const map = new Map();
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k) };
}

test('save v6: đá, dòng tái rèn và nhiệm vụ ngày đi qua lưu / tải', () => {
  const s = state();
  s.inventory.add('monarch_dagger');
  s.inventory.setAffixes('monarch_dagger', { atk: 2 });
  s.shadows.stones = 42;
  s.quests.record('kill', 4, DAY1);
  const storage = memoryStorage();
  const saves = new SaveSystem(storage);
  assert.equal(saves.save(s), true);
  const loaded = saves.load();
  assert.equal(loaded.ok, true);
  assert.equal(loaded.state.shadows.stones, 42);
  assert.deepEqual(loaded.state.inventory.getAffixes('monarch_dagger'), { atk: 2 });
  assert.equal(loaded.state.quests.day, '2026-12-10');
});

test('save v5 cũ tải được: có nhiệm vụ rỗng, 0 đá, không dòng tái rèn', () => {
  const saves = new SaveSystem(memoryStorage());
  const raw = saves.serialize(state());
  const { quests: _q, ...v5 } = raw;
  delete v5.shadows.stones;
  delete v5.inventory.affixes;
  saves.storage.setItem(SAVE_KEY, JSON.stringify({ ...v5, version: 5 }));
  const loaded = saves.load();
  assert.equal(loaded.ok, true);
  assert.equal(loaded.state.shadows.stones, 0);
  assert.equal(loaded.state.quests.entries.length, 0);
  assert.equal(loaded.state.quests.getQuests(DAY1).length, DAILY_COUNT);
});
