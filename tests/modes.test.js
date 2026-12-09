// Đội hình theo cấp bậc, tiến hóa, đặt tên, ba chế độ thử thách và cơ chế boss mới.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { ShadowSystem } from '../src/systems/ShadowSystem.js';
import { ModeSystem } from '../src/systems/ModeSystem.js';
import { TowerSystem } from '../src/systems/TowerSystem.js';
import { ProgressionSystem } from '../src/systems/ProgressionSystem.js';
import { InventorySystem } from '../src/systems/InventorySystem.js';
import { EquipmentSystem } from '../src/systems/EquipmentSystem.js';
import { ExpeditionSystem } from '../src/systems/ExpeditionSystem.js';
import { SaveSystem, SAVE_KEY } from '../src/systems/SaveSystem.js';
import { CombatSystem } from '../src/systems/CombatSystem.js';
import { ModeBattleScene } from '../src/scenes/ModeBattleScene.js';
import { ChallengeScene } from '../src/scenes/ChallengeScene.js';
import { ResultScene } from '../src/scenes/ResultScene.js';
import { InputManager } from '../src/core/InputManager.js';
import { Boss } from '../src/entities/Boss.js';
import { Player } from '../src/entities/Player.js';
import { BOSSES } from '../src/data/bossData.js';
import { BOSS_RUSH, ARENA, ENDLESS, MODE_STAT_CAP_FLOOR } from '../src/data/modeData.js';
import { createMonsterStats } from '../src/data/monsterData.js';

const DT = 1 / 60;
const corpse = (sourceId, rank) => ({ sourceId, name: sourceId, maxHp: 100, atk: 20, def: 5, ...(rank ? { rank } : {}) });

function fakeCtx() {
  const gradient = () => ({ addColorStop() {} });
  return new Proxy({}, {
    get: (_t, prop) => (prop === 'createRadialGradient' || prop === 'createLinearGradient' ? gradient : () => {}),
    set: () => true,
  });
}

function installFakeDocument() {
  globalThis.document = {
    createElement: () => ({
      className: '', innerHTML: '', addEventListener() {}, remove() {}, appendChild() {},
      querySelector: () => null, contains: () => false,
    }),
  };
}

function makeGame() {
  const pressed = new Set();
  const changes = [];
  const inventory = new InventorySystem();
  const shadows = new ShadowSystem({ rng: () => 0 });
  const saves = { count: 0 };
  const game = {
    width: 960,
    height: 540,
    uiLayer: { appendChild() {} },
    tower: new TowerSystem(),
    progression: new ProgressionSystem(),
    inventory,
    equipment: new EquipmentSystem(inventory),
    shadows,
    expedition: new ExpeditionSystem(shadows),
    modes: new ModeSystem(),
    save: () => { saves.count += 1; return true; },
    input: { isDown: () => false, wasPressed: (c) => pressed.has(c), getMoveAxis: () => ({ x: 0, y: 0 }) },
    scenes: { change: (name, params) => changes.push({ name, params }) },
  };
  return { game, pressed, changes, saves };
}

/** Chạy trận, người chơi bất tử và mọi quái bị hạ ngay khi xuất hiện, cho tới khi đủ điều kiện. */
function fastForward(scene, env, until, maxSeconds = 400) {
  const ctx = fakeCtx();
  for (let i = 0; i < maxSeconds / DT && env.changes.length === 0 && !until(); i += 1) {
    scene.player.hp = scene.player.maxHp;
    for (const m of scene.monsters) {
      if (m.isDead) continue;
      m.hp = 0;
      m.die();
    }
    scene.update(DT);
    if (i % 60 === 0) scene.render(ctx);
  }
}

// ---- Đội hình ----

test('Đội thường: tối đa 2 quân cấp cao và 5 lính, ô mở dần theo cấp', () => {
  const shadows = new ShadowSystem();
  assert.equal(shadows.getCapacity('normal', 1), 4);
  assert.equal(shadows.getCapacity('normal', 99), 7);
  for (let i = 0; i < 6; i += 1) shadows.recruit(corpse('goblin'), 99);
  for (let i = 0; i < 3; i += 1) shadows.recruit(corpse('orc_warlord'), 99); // bậc Tướng
  assert.deepEqual(shadows.getGroupUsage('normal', 99).map((g) => g.used), [2, 5]);
});

test('Đại quân: tối đa 2 Đại nguyên soái, 2 Nguyên soái, 3 Tướng, 10 lính', () => {
  const shadows = new ShadowSystem({ storageSize: 30 });
  for (const [sourceId, rank, count] of [
    ['shadow_sovereign', 'grand_marshal', 3], ['orc_warlord', 'marshal', 3], ['orc_warlord', 'general', 4], ['goblin', 'normal', 12],
  ]) {
    for (let i = 0; i < count; i += 1) shadows.recruit(corpse(sourceId, rank), 99);
  }
  assert.deepEqual(shadows.getGroupUsage('large', 99).map((g) => g.used), [2, 2, 3, 10]);
  assert.equal(shadows.getSquad('large').length, 17);
  assert.equal(shadows.getCapacity('large', 1), 6); // cấp 1: 1 + 1 + 1 + 3
});

test('Hết ô theo cấp thì không vào đội; lên cấp thì thêm được', () => {
  const shadows = new ShadowSystem();
  const first = shadows.recruit(corpse('orc_warlord', 'general'), 1);
  const second = shadows.recruit(corpse('orc_warlord', 'general'), 1);
  assert.ok(shadows.isInSquad(first.id));
  assert.equal(shadows.isInSquad(second.id), false);
  assert.equal(shadows.addToSquad(second.id, 7), false);
  assert.equal(shadows.addToSquad(second.id, 8), true);
});

// ---- Tiến hóa và đặt tên ----

test('Tiến hóa: cần đúng vật phẩm; Hiệp sĩ bóng đi Hiệp sĩ tinh anh -> Tướng -> Nguyên soái rồi dừng', () => {
  const shadows = new ShadowSystem();
  const orc = shadows.recruit(corpse('shadow_knight'));
  const atk = orc.base.atk;
  assert.deepEqual(shadows.evolve(orc.id), { ok: false, reason: 'item' });
  shadows.addItems({ general_seal: 1, marshal_seal: 1 });
  assert.equal(shadows.evolve(orc.id, 99).rank, 'general');
  assert.ok(orc.base.atk > atk);
  assert.equal(shadows.items.general_seal, 0);
  assert.equal(shadows.evolve(orc.id, 99).rank, 'marshal');
  assert.ok(shadows.getRank(orc).canUseBooks);
  assert.deepEqual(shadows.evolve(orc.id), { ok: false, reason: 'invalid' });
});

test('Tiến hóa: quân thường không có đặc biệt thì không tiến hóa; quân bận bị từ chối', () => {
  const shadows = new ShadowSystem();
  shadows.addItems({ general_seal: 5 });
  assert.equal(shadows.evolve(shadows.recruit(corpse('goblin')).id).reason, 'invalid');
  assert.equal(shadows.evolve(shadows.recruit(corpse('orc')).id).reason, 'invalid'); // Orc ở bậc Hiệp sĩ, chưa có bước tiến hóa
  const orc = shadows.recruit(corpse('shadow_knight'));
  shadows.lock([orc.id]);
  assert.equal(shadows.evolve(orc.id).reason, 'busy');
  assert.equal(shadows.items.general_seal, 5);
});

test('Tiến hóa vượt giới hạn nhóm mới thì rời đội đó', () => {
  const shadows = new ShadowSystem();
  shadows.recruit(corpse('orc_warlord', 'general'), 1);
  const orc = shadows.recruit(corpse('shadow_knight'), 1);
  shadows.addItems({ general_seal: 1 });
  const result = shadows.evolve(orc.id, 1);
  assert.deepEqual(result.left, ['normal', 'large']);
  assert.equal(shadows.isInSquad(orc.id), false);
});

test('Đặt tên: bỏ ký tự HTML, cắt độ dài, để trống thì về tên mặc định', () => {
  const shadows = new ShadowSystem();
  const record = shadows.recruit(corpse('orc'));
  shadows.rename(record.id, '  <img src=x onerror="a()">  Igris  ');
  assert.ok(!/[<>"'&`]/.test(record.name));
  assert.ok(record.name.length <= 24);
  shadows.rename(record.id, 'Igris');
  assert.equal(record.name, 'Igris');
  shadows.rename(record.id, '   ');
  assert.equal(record.name, 'Bóng Orc');
});

test('Lưu/tải giữ tiến hóa, tên, ấn và đội hình; bậc giả mạo bị bỏ', () => {
  const shadows = new ShadowSystem();
  const orc = shadows.recruit(corpse('shadow_knight'), 99);
  const goblin = shadows.recruit(corpse('goblin'), 99);
  shadows.addItems({ general_seal: 2 });
  shadows.evolve(orc.id, 99);
  shadows.rename(orc.id, 'Tank');
  const data = JSON.parse(JSON.stringify(shadows.toData()));
  data.army[1].rank = 'grand_marshal';
  const loaded = ShadowSystem.fromData(data);
  assert.equal(loaded.getRankId(loaded.get(orc.id)), 'general');
  assert.equal(loaded.get(orc.id).name, 'Tank');
  assert.equal(loaded.getRankId(loaded.get(goblin.id)), 'normal');
  assert.equal(loaded.items.general_seal, 1);
  assert.deepEqual(loaded.squads, shadows.squads);
});

test('Save v4 -> v5: đội cũ thành hai đội hình, chưa có ấn và kỷ lục', () => {
  const store = new Map();
  const saves = new SaveSystem({
    getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k),
  });
  const { game } = makeGame();
  const orc = game.shadows.recruit(corpse('orc'));
  const data = saves.serialize(game);
  const { squads, items, ...oldShadows } = data.shadows;
  const { modes, ...rest } = data;
  store.set(SAVE_KEY, JSON.stringify({ ...rest, version: 4, shadows: { ...oldShadows, squad: [orc.id] } }));
  const { ok, state } = saves.load();
  assert.equal(ok, true);
  assert.deepEqual(state.shadows.squads, { normal: [orc.id], large: [orc.id] });
  assert.deepEqual(state.shadows.items, { general_seal: 0, marshal_seal: 0 });
  assert.deepEqual(state.modes.records.endless, []);
});

test('InputManager bỏ qua phím gõ trong ô nhập tên', () => {
  const handlers = {};
  const input = new InputManager({ addEventListener: (type, fn) => { handlers[type] = fn; }, removeEventListener() {} });
  const press = (target) => handlers.keydown({ code: 'KeyV', target, preventDefault() {}, repeat: false });
  press({ tagName: 'INPUT' });
  assert.equal(input.isDown('KeyV'), false);
  press({ tagName: 'BODY' });
  assert.equal(input.isDown('KeyV'), true);
});

// ---- ModeSystem ----

test('Chế độ mở theo tầng đã vượt', () => {
  const modes = new ModeSystem();
  const tower = new TowerSystem();
  assert.equal(modes.isUnlocked('arena', tower), false);
  for (let floor = 1; floor <= 3; floor += 1) tower.resolveBattle({ floor, victory: true });
  assert.equal(modes.isUnlocked('arena', tower), true);
  assert.equal(modes.isUnlocked('endless', tower), false);
});

test('Kỷ lục Tháp Vô Tận: giữ top, danh hiệu theo đợt cao nhất, dữ liệu sai được làm sạch', () => {
  const modes = new ModeSystem();
  const run = (cleared) => ({ modeId: 'endless', cleared });
  assert.deepEqual(modes.record(run(5)).newTitles, [ENDLESS.titles[0].name]);
  for (const wave of [2, 9, 3, 4, 6, 1]) modes.record(run(wave));
  assert.deepEqual(modes.records.endless.map((r) => r.wave), [9, 6, 5, 4, 3]);
  assert.deepEqual(ModeSystem.fromData(modes.toData()).toData(), modes.toData());
  const dirty = ModeSystem.fromData({ endless: [{ wave: -1 }, { wave: 3, date: '<b>' }], arena: { time: 9999 } });
  assert.deepEqual(dirty.records.endless, [{ wave: 3, level: 1, date: '' }]);
  assert.equal(dirty.records.arena.time, ARENA.duration);
});

// ---- Trận đấu chế độ phụ ----

test('Tháp Vô Tận: qua 5 đợt có boss và Ấn Tướng; rút lui vẫn giữ thưởng và ghi kỷ lục', () => {
  const env = makeGame();
  const scene = new ModeBattleScene(env.game);
  scene.enter({ mode: 'endless' });
  let sawBoss = false;
  fastForward(scene, env, () => {
    sawBoss ||= scene.monsters.some((m) => m.isBoss);
    return scene.run.cleared >= 5;
  });
  assert.ok(sawBoss);
  scene.abandon();
  const { summary } = env.changes[0].params;
  assert.equal(env.changes[0].name, 'result');
  assert.equal(summary.victory, false);
  assert.equal(summary.cleared, 5);
  assert.equal(env.game.shadows.items.general_seal, 1);
  assert.equal(env.game.modes.bestWave, 5);
  assert.equal(env.saves.count, 1);
});

test('Săn Boss: hạ đủ bốn boss thì thắng và nhận hai loại ấn', () => {
  const env = makeGame();
  const scene = new ModeBattleScene(env.game);
  scene.enter({ mode: 'boss_rush' });
  const seen = new Set();
  fastForward(scene, env, () => {
    if (scene.boss) seen.add(scene.boss.typeId);
    return false;
  });
  assert.deepEqual([...seen], BOSS_RUSH.stages.map((s) => s.boss));
  const { summary } = env.changes[0].params;
  assert.ok(summary.victory);
  assert.deepEqual(summary.items, { general_seal: 1, marshal_seal: 1 });
  assert.equal(env.game.modes.records.boss_rush.bosses, 4);
  assert.ok(env.game.modes.records.boss_rush.time > 0);
});

test('Đấu trường: trụ đủ giờ thì thắng; quái sinh ở cạnh phòng', () => {
  const env = makeGame();
  const scene = new ModeBattleScene(env.game);
  scene.enter({ mode: 'arena' });
  const point = scene.pickEdgePoint();
  assert.ok(point.x === 24 || point.y === 24 || point.x === scene.bounds.width - 24 || point.y === scene.bounds.height - 24);
  fastForward(scene, env, () => false);
  const { summary } = env.changes[0].params;
  assert.ok(summary.victory);
  assert.equal(summary.time, ARENA.duration);
  assert.equal(env.game.shadows.items.general_seal, 1);
});

test('Săn Boss và Đấu Trường dùng đội quân bóng mặc định', () => {
  const env = makeGame();
  for (let i = 0; i < 4; i += 1) env.game.shadows.recruit(corpse('goblin'));
  env.game.shadows.recruit(corpse('orc_warlord')); // bậc Tướng
  env.game.shadows.removeFromSquad('shadow-5', 'normal');
  const scene = new ModeBattleScene(env.game);
  scene.enter({ mode: 'arena' });
  assert.equal(scene.shadows.length, env.game.shadows.getSquad('normal').length);
  assert.equal(scene.formation, 'normal');
});

test('Tháp Vô Tận: chọn lại đội với sức chứa đại quân, không đổi đội mặc định', () => {
  installFakeDocument();
  const env = makeGame();
  env.game.uiLayer = { appendChild() {} };
  env.game.tower.highestCleared = 5;
  env.game.progression.level = 20;
  const { shadows } = env.game;
  const ids = Array.from({ length: 8 }, () => shadows.recruit(corpse('goblin'), 99).id);
  shadows.squads.large = []; // trạng thái cũ còn sót
  const normalBefore = [...shadows.squads.normal];
  const scene = new ChallengeScene(env.game);
  scene.enter();
  scene.handleAction({ action: 'start', mode: 'endless' });
  assert.ok(scene.picking);
  assert.deepEqual(shadows.squads.large, normalBefore); // khởi đầu từ đội mặc định
  const cap = shadows.getCapacity('large', env.game.progression.level);
  assert.ok(cap > shadows.getCapacity('normal', env.game.progression.level));
  for (const id of ids) scene.handleAction({ action: 'pick_add', shadow: id });
  assert.equal(shadows.getSquad('large').length, Math.min(cap, ids.length));
  assert.deepEqual(shadows.squads.normal, normalBefore);
  scene.handleAction({ action: 'go' });
  assert.equal(env.changes.at(-1).name, 'challenge_battle');
  const battle = new ModeBattleScene(env.game);
  battle.enter({ mode: 'endless' });
  assert.equal(battle.shadows.length, shadows.getSquad('large').length);
});

test('Xác bóng ở đợt cao không mạnh hơn mức giới hạn', () => {
  const env = makeGame();
  const scene = new ModeBattleScene(env.game);
  scene.enter({ mode: 'endless' });
  scene.floor = 160;
  scene.spawn({ typeId: 'goblin', statFloor: 160 });
  const monster = scene.monsters.at(-1);
  const cap = createMonsterStats('goblin', MODE_STAT_CAP_FLOOR);
  assert.ok(monster.maxHp > cap.maxHp);
  assert.ok(monster.expReward <= cap.expReward);
  scene.spawnCorpse(monster);
  assert.equal(scene.corpses.at(-1).maxHp, cap.maxHp);
});

// ---- Cơ chế boss ----

test('Boss né đòn chỉ khi đang di chuyển; lá chắn chặn mọi sát thương', () => {
  const combat = new CombatSystem({ rng: () => 0 });
  const player = new Player(100, 100, {});
  const boss = new Boss('wraith_duelist', 140, 100);
  boss.state = 'chase';
  assert.equal(combat.dealDamage(player, boss, {}).dodged, true);
  assert.equal(boss.hp, boss.maxHp);
  boss.invincibleTime = 0;
  boss.state = 'windup';
  assert.equal(combat.dealDamage(player, boss, {}).hit, true);

  const colossus = new Boss('iron_colossus', 140, 100);
  colossus.shielded = true;
  assert.equal(combat.dealDamage(player, colossus, {}).blocked, true);
  assert.equal(colossus.hp, colossus.maxHp);
});

test('Lá chắn tan khi hết vệ binh; vùng nguy hiểm cảnh báo trước rồi mới gây sát thương', () => {
  const env = makeGame();
  const scene = new ModeBattleScene(env.game);
  scene.enter({ mode: 'boss_rush' });
  scene.spawn({ boss: 'iron_colossus' });
  const boss = scene.boss;
  scene.handleShield(boss, BOSSES.iron_colossus.patterns.bulwark);
  assert.ok(boss.shielded);
  for (const guard of scene.guards) { guard.hp = 0; guard.die(); }
  scene.updateMonsters(DT);
  assert.equal(boss.shielded, false);

  const rift = BOSSES.abyss_titan.patterns.rift;
  scene.handleHazard(boss, rift, scene.player);
  assert.equal(scene.hazards.length, rift.count);
  const hp = scene.player.hp;
  scene.updateHazards(rift.delay / 2);
  assert.equal(scene.player.hp, hp);
  scene.updateHazards(rift.delay);
  scene.updateHazards(DT);
  assert.ok(scene.player.hp < hp);
  for (let t = 0; t < rift.duration + 1; t += 0.5) scene.updateHazards(0.5);
  assert.equal(scene.hazards.length, 0);
});

test('Màn Thử thách và màn Kết quả hiển thị được cho cả ba chế độ', () => {
  installFakeDocument();
  const env = makeGame();
  const challenge = new ChallengeScene(env.game);
  challenge.enter();
  assert.match(challenge.panel.innerHTML, /Cần vượt tầng 5/);
  challenge.handleAction({ action: 'start', mode: 'endless' });
  assert.equal(env.changes.length, 0, 'chưa mở thì không vào được');

  for (const mode of ['endless', 'boss_rush', 'arena']) {
    const result = new ResultScene(env.game);
    result.enter({ summary: {
      mode, victory: false, cleared: 1, time: 30, kills: 3, exp: 10, gold: 5, books: {}, items: { general_seal: 1 },
      levelUp: { levelsGained: 0 }, shadowLevelUps: [], newRecord: true, newTitles: [],
    } });
    assert.match(result.panel.innerHTML, /Ấn Tướng/);
    result.exit();
  }
});

test('Tháp Vô Tận: không có đợt cuối, quái mạnh dần không giới hạn', () => {
  const run = new ModeSystem().createRun('endless');
  let previous = 0;
  for (let wave = 1; wave <= 300; wave += 1) {
    run.update(100, { alive: 0 });
    for (let i = 0; i < 100; i += 1) run.update(1, { alive: 0 });
    assert.equal(run.isComplete ?? false, false);
  }
  assert.ok(run.wave > 100);
  for (const wave of [10, 50, 100, 200]) {
    run.wave = wave - 1;
    run.startWave();
    const order = run.queue.find((o) => o.typeId);
    const strength = createMonsterStats('orc', order.statFloor).atk * order.atkScale;
    assert.ok(strength > previous * 2 || previous === 0);
    previous = strength;
  }
});
