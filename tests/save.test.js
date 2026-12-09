import { ModeSystem } from '../src/systems/ModeSystem.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { SaveSystem, SAVE_KEY, SAVE_VERSION } from '../src/systems/SaveSystem.js';
import { TowerSystem } from '../src/systems/TowerSystem.js';
import { ProgressionSystem } from '../src/systems/ProgressionSystem.js';
import { InventorySystem } from '../src/systems/InventorySystem.js';
import { EquipmentSystem } from '../src/systems/EquipmentSystem.js';
import { ShadowSystem } from '../src/systems/ShadowSystem.js';
import { ExpeditionSystem } from '../src/systems/ExpeditionSystem.js';
import { MenuScene } from '../src/scenes/MenuScene.js';

/** localStorage giả. */
function fakeStorage({ failWrites = false } = {}) {
  const map = new Map();
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      if (failWrites) throw new Error('QuotaExceededError');
      map.set(k, String(v));
    },
    removeItem: (k) => { map.delete(k); },
  };
}

function freshState() {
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
  };
}

/** Một lượt chơi đã có tiến triển đủ loại dữ liệu. */
function progressedState() {
  const s = freshState();
  s.progression.applyRewards({ exp: 180, gold: 321 });
  s.progression.allocateStat('atk');
  s.progression.allocateStat('crit');
  s.progression.unlockSkill('shadow_strike');
  const summary = s.tower.resolveBattle({ floor: 1, victory: true });
  s.tower.resolveBattle({ floor: 2, victory: true });
  s.tower.resolveBattle({ floor: 3, victory: true });
  summary.equipment.forEach((id) => s.inventory.add(id));
  s.inventory.add('leather_armor');
  s.inventory.add('ironfang_blade');
  s.equipment.equip('ironfang_blade');
  s.equipment.equip('leather_armor');
  s.shadows.recruit({ sourceId: 'orc', name: 'Orc', maxHp: 110, atk: 24, def: 5 });
  s.shadows.recruit({ sourceId: 'wolf', name: 'Sói', maxHp: 28, atk: 10, def: 0 });
  s.shadows.levelUpAfterVictory(5);
  return s;
}

function dataOf(state) {
  return {
    tower: state.tower.toData(),
    progression: state.progression.toData(),
    inventory: state.inventory.toData(),
    equipment: state.equipment.toData(),
    shadows: state.shadows.toData(),
    expedition: state.expedition.toData(),
    modes: state.modes.toData(),
  };
}

test('Lưu rồi tải lại ra đúng trạng thái (cấp, EXP, vàng, điểm, kỹ năng, tháp, túi đồ, trang bị)', () => {
  const storage = fakeStorage();
  const saves = new SaveSystem(storage);
  const original = progressedState();
  assert.equal(saves.save(original), true);

  const result = saves.load();
  assert.equal(result.ok, true);
  assert.deepEqual(dataOf(result.state), dataOf(original));
  // Hành vi, không chỉ dữ liệu: chỉ số chiến đấu và trạng thái trang bị giống hệt
  assert.deepEqual(
    result.state.progression.getCombatStats(result.state.equipment.getBonus()),
    original.progression.getCombatStats(original.equipment.getBonus()),
  );
  assert.ok(result.state.equipment.isEquipped('ironfang_blade'));
  assert.ok(result.state.progression.isSkillUnlocked('shadow_strike'));
  assert.equal(result.state.tower.highestCleared, 3);
  assert.equal(result.state.tower.isUnlocked(4), true);
  // Equipment mới phải gắn với đúng túi đồ mới, không phải túi đồ cũ
  assert.equal(result.state.equipment.inventory, result.state.inventory);
  assert.equal(result.state.shadows.size, 2);
  assert.equal(result.state.shadows.army[0].level, 2);
});

test('Save chỉ chứa JSON thuần: không function, Set, DOM; có version', () => {
  const storage = fakeStorage();
  new SaveSystem(storage).save(progressedState());
  const raw = storage.getItem(SAVE_KEY);
  const parsed = JSON.parse(raw);
  assert.equal(parsed.version, SAVE_VERSION);
  assert.ok(Array.isArray(parsed.tower.claimedEquipment));
  assert.ok(Array.isArray(parsed.progression.unlockedSkills));
  // Nếu có Set / function / undefined thì vòng JSON sẽ làm dữ liệu khác đi
  const data = new SaveSystem(fakeStorage()).serialize(progressedState());
  assert.deepEqual(data, JSON.parse(JSON.stringify(data)));
});

test('Chưa có save -> empty; hasSave false', () => {
  const saves = new SaveSystem(fakeStorage());
  assert.deepEqual(saves.load(), { ok: false, reason: 'empty' });
  assert.equal(saves.hasSave(), false);
});

test('Không có localStorage -> unavailable, lưu trả false và không ném lỗi', () => {
  const saves = new SaveSystem(null);
  assert.equal(saves.isAvailable, false);
  assert.equal(saves.save(freshState()), false);
  assert.deepEqual(saves.load(), { ok: false, reason: 'unavailable' });
});

test('Ghi thất bại (đầy bộ nhớ) -> trả false, không ném lỗi', () => {
  const saves = new SaveSystem(fakeStorage({ failWrites: true }));
  assert.equal(saves.save(freshState()), false);
});

test('JSON hỏng -> corrupt, giữ bản sao dự phòng, game không sập', () => {
  const storage = fakeStorage();
  storage.setItem(SAVE_KEY, '{"version": 1, "progression": ');
  const saves = new SaveSystem(storage);
  assert.deepEqual(saves.load(), { ok: false, reason: 'corrupt' });
  assert.equal(storage.getItem(`${SAVE_KEY}.corrupt`), '{"version": 1, "progression": ');
  assert.equal(saves.hasSave(), false);
});

test('Sai cấu trúc (thiếu phần, sai kiểu, version lạ) -> corrupt', () => {
  const cases = [
    'null',
    '42',
    '"abc"',
    '[]',
    '{}',
    JSON.stringify({ version: 'một' }),
    JSON.stringify({ version: 0 }),
    JSON.stringify({ version: 1.5 }),
    JSON.stringify({ version: 1, tower: {}, progression: {}, inventory: {} }), // thiếu equipment
    JSON.stringify({ version: 1, tower: null, progression: {}, inventory: {}, equipment: {} }),
    JSON.stringify({ version: 1, tower: {}, progression: 'x', inventory: {}, equipment: {} }),
  ];
  for (const raw of cases) {
    const storage = fakeStorage();
    storage.setItem(SAVE_KEY, raw);
    const result = new SaveSystem(storage).load();
    assert.equal(result.ok, false, raw);
    assert.equal(result.reason, 'corrupt', raw);
  }
});

test('Save từ phiên bản mới hơn -> version, không ghi đè và không coi là hỏng', () => {
  const storage = fakeStorage();
  const raw = JSON.stringify({ ...new SaveSystem(fakeStorage()).serialize(freshState()), version: SAVE_VERSION + 1 });
  storage.setItem(SAVE_KEY, raw);
  const result = new SaveSystem(storage).load();
  assert.deepEqual(result, { ok: false, reason: 'version' });
  assert.equal(storage.getItem(SAVE_KEY), raw);
  assert.equal(storage.getItem(`${SAVE_KEY}.corrupt`), null);
});

test('Giá trị sai trong save được làm sạch, không làm hỏng game', () => {
  const storage = fakeStorage();
  const saves = new SaveSystem(storage);
  const data = saves.serialize(freshState());
  Object.assign(data.progression, {
    level: -5, exp: 'abc', gold: -100, statPoints: 1e99, skillPoints: null,
    allocated: { atk: -3, def: 'x', khong_ton_tai: 9 },
    unlockedSkills: ['dash', 'khong_ton_tai', 42, 'shadow_explosion'],
  });
  Object.assign(data.tower, {
    currentFloor: 99, highestUnlocked: -1, highestCleared: 'x', claimedEquipment: ['ironfang_blade', 'ma'],
  });
  data.inventory.items = ['leather_armor', 'leather_armor', 'ma', 7];
  data.equipment.equipped = {
    weapon: 'leather_armor', // sai ô
    armor: 'leather_armor',
    helmet: 'warden_helm', // chưa sở hữu
    accessory: null,
  };
  storage.setItem(SAVE_KEY, JSON.stringify(data));

  const { ok, state } = saves.load();
  assert.equal(ok, true);
  const p = state.progression;
  assert.equal(p.level, 1);
  assert.equal(p.exp, 0);
  assert.equal(p.gold, 0);
  assert.equal(p.statPoints, 1_000_000_000);
  assert.equal(p.skillPoints, 0);
  assert.deepEqual(p.allocated, { atk: 0, def: 0, maxHp: 0, maxMp: 0, crit: 0, spd: 0 });
  assert.deepEqual([...p.unlockedSkills].sort(), ['basic_attack', 'dash', 'shadow_explosion', 'slash']);

  const t = state.tower;
  assert.equal(t.highestCleared, 0);
  assert.equal(t.highestUnlocked, 1);
  assert.equal(t.currentFloor, 1);
  assert.deepEqual([...t.claimedEquipment], ['ironfang_blade']);

  assert.deepEqual(state.inventory.items, ['leather_armor']);
  assert.equal(state.equipment.equipped.weapon, null);
  assert.equal(state.equipment.equipped.armor, 'leather_armor');
  assert.equal(state.equipment.equipped.helmet, null);
});

test('Tháp: tầng đã qua luôn mở tầng kế, tầng đang chọn nằm trong vùng đã mở', () => {
  const t = TowerSystem.fromData({ currentFloor: 9, highestUnlocked: 2, highestCleared: 4 });
  assert.equal(t.highestCleared, 4);
  assert.equal(t.highestUnlocked, 5);
  assert.equal(t.currentFloor, 5);
  const last = TowerSystem.fromData({ highestCleared: 100, highestUnlocked: 100, currentFloor: 100 });
  assert.equal(last.highestUnlocked, 100);
});

test('EXP trong save không được >= EXP cần để lên cấp (tránh trạng thái bất khả)', () => {
  const p = ProgressionSystem.fromData({ level: 3, exp: 999999 });
  assert.equal(p.exp, p.expToNext - 1);
});

test('Lưu nhiều lần ghi đè save cũ', () => {
  const storage = fakeStorage();
  const saves = new SaveSystem(storage);
  const s = freshState();
  saves.save(s);
  s.progression.addGold(50);
  saves.save(s);
  assert.equal(saves.load().state.progression.gold, 50);
});

// ---- MenuScene ----

function installFakeDocument() {
  const makeEl = () => ({
    className: '', innerHTML: '', listeners: {}, removed: false,
    addEventListener(type, fn) { this.listeners[type] = fn; },
    appendChild() {},
    remove() { this.removed = true; },
  });
  globalThis.document = { createElement: () => makeEl() };
}

function makeMenuGame(storage) {
  installFakeDocument();
  const changes = [];
  const game = {
    width: 960,
    height: 540,
    uiLayer: { appendChild() {} },
    saves: new SaveSystem(storage),
    scenes: { change: (name, params) => changes.push({ name, params }) },
    ...freshState(),
    applyState(state) { Object.assign(this, state); },
    save() { return this.saves.save(this.getState()); },
    getState() {
      return {
        tower: this.tower, progression: this.progression, inventory: this.inventory,
        equipment: this.equipment, shadows: this.shadows, expedition: this.expedition, modes: this.modes,
      };
    },
  };
  return { game, changes };
}

test('MenuScene: chưa có save -> chỉ một nút Bắt đầu, không có nút xóa / tạo mới', () => {
  const { game, changes } = makeMenuGame(fakeStorage());
  const menu = new MenuScene(game);
  menu.enter();
  assert.match(menu.panel.innerHTML, /data-action="play" >VÀO GAME<small>Bắt đầu hành trình</);
  assert.doesNotMatch(menu.panel.innerHTML, /data-action="(start|reset)"|Bắt đầu mới|Xóa tiến trình/);
  menu.handleAction('play');
  assert.deepEqual(changes, [{ name: 'tower', params: undefined }]);
});

test('MenuScene: có save -> Tiếp tục nạp đúng trạng thái và vào tháp', () => {
  const storage = fakeStorage();
  new SaveSystem(storage).save(progressedState());
  const { game, changes } = makeMenuGame(storage);
  const menu = new MenuScene(game);
  menu.enter();
  assert.match(menu.panel.innerHTML, /data-action="play" >VÀO GAME<small>Tiếp tục hành trình - Tầng \d+</);

  menu.handleAction('play');
  assert.equal(game.progression.level >= 2, true);
  assert.equal(game.progression.gold, 321);
  assert.ok(game.equipment.isEquipped('ironfang_blade'));
  assert.equal(game.tower.highestCleared, 3);
  assert.equal(changes.at(-1).name, 'tower');
});

test('MenuScene: các lệnh xóa / tạo mới cũ không còn tác dụng, save giữ nguyên', () => {
  const storage = fakeStorage();
  new SaveSystem(storage).save(progressedState());
  const before = storage.getItem(SAVE_KEY);
  const { game, changes } = makeMenuGame(storage);
  const menu = new MenuScene(game);
  menu.enter();

  for (const action of ['start', 'start', 'reset', 'reset']) menu.handleAction(action);
  assert.equal(changes.length, 0);
  assert.equal(storage.getItem(SAVE_KEY), before);
});

test('MenuScene: save của bản mới hơn -> khóa nút, không vào game, không ghi đè', () => {
  const storage = fakeStorage();
  const raw = JSON.stringify({ version: SAVE_VERSION + 1 });
  storage.setItem(SAVE_KEY, raw);
  const { game, changes } = makeMenuGame(storage);
  const menu = new MenuScene(game);
  menu.enter();

  assert.match(menu.panel.innerHTML, /data-action="play" disabled/);
  menu.handleAction('play');
  assert.equal(changes.length, 0);
  assert.equal(storage.getItem(SAVE_KEY), raw);
});

test('MenuScene: save hỏng từ trước -> báo lỗi nhưng vẫn chơi được, có bản dự phòng', () => {
  const storage = fakeStorage();
  storage.setItem(SAVE_KEY, '{hỏng');
  const { game, changes } = makeMenuGame(storage);
  const menu = new MenuScene(game);
  menu.enter();

  assert.match(menu.panel.innerHTML, /bị hỏng/);
  menu.handleAction('play');
  assert.equal(changes.at(-1).name, 'tower');
  assert.equal(storage.getItem(`${SAVE_KEY}.corrupt`), '{hỏng');
});

test('MenuScene: bấm Tiếp tục nhưng save vừa hỏng -> báo lỗi, không đổi scene, không đổi trạng thái', () => {
  const storage = fakeStorage();
  new SaveSystem(storage).save(progressedState());
  const { game, changes } = makeMenuGame(storage);
  const menu = new MenuScene(game);
  menu.enter();
  storage.setItem(SAVE_KEY, '{hỏng');

  menu.handleAction('play');
  assert.equal(changes.length, 0);
  assert.match(menu.panel.innerHTML, /bị hỏng/);
  assert.equal(game.progression.level, 1);
});

// ---- Quân bóng trong save / migration ----

test('Save v1 (trước khi có quân bóng) vẫn tải được, đội hình trống', () => {
  const storage = fakeStorage();
  const saves = new SaveSystem(storage);
  const original = progressedState();
  const v2 = saves.serialize(original);
  const { shadows: _shadows, ...rest } = v2;
  storage.setItem(SAVE_KEY, JSON.stringify({ ...rest, version: 1 }));

  const result = saves.load();
  assert.equal(result.ok, true);
  assert.equal(result.state.shadows.size, 0);
  assert.equal(result.state.progression.level, original.progression.level); // phần khác nguyên vẹn
  assert.ok(result.state.equipment.isEquipped('ironfang_blade'));
});

test('Save hiện tại có version 5 và chứa quân bóng; tải lại giữ cấp quân bóng', () => {
  assert.equal(SAVE_VERSION, 5);
  const storage = fakeStorage();
  const saves = new SaveSystem(storage);
  saves.save(progressedState());
  const raw = JSON.parse(storage.getItem(SAVE_KEY));
  assert.equal(raw.version, 5);
  assert.equal(raw.shadows.army.length, 2);
  const { state } = saves.load();
  assert.deepEqual(state.shadows.army.map((r) => r.sourceId), ['orc', 'wolf']);
  assert.deepEqual(state.shadows.army.map((r) => r.level), [2, 2]);
});

test('Save v2 thiếu hoặc hỏng phần quân bóng -> corrupt; phần quân bóng sai giá trị được làm sạch', () => {
  const saves = new SaveSystem(fakeStorage());
  const good = saves.serialize(freshState());

  const missing = { ...good };
  delete missing.shadows;
  const storage1 = fakeStorage();
  storage1.setItem(SAVE_KEY, JSON.stringify(missing));
  assert.deepEqual(new SaveSystem(storage1).load(), { ok: false, reason: 'corrupt' });

  const dirty = { ...good, shadows: { army: [{ sourceId: 'ma', level: 1, base: {} }, { sourceId: 'wolf', level: -3, base: { maxHp: 'x' } }] } };
  const storage2 = fakeStorage();
  storage2.setItem(SAVE_KEY, JSON.stringify(dirty));
  const result = new SaveSystem(storage2).load();
  assert.equal(result.ok, true);
  assert.equal(result.state.shadows.size, 1);
  assert.equal(result.state.shadows.army[0].level, 1);
});

test('MenuScene: Tiếp tục nạp lại quân bóng đã lưu', () => {
  const storage = fakeStorage();
  new SaveSystem(storage).save(progressedState());
  const { game } = makeMenuGame(storage);
  const menu = new MenuScene(game);
  menu.enter();
  menu.handleAction('play');
  assert.equal(game.shadows.size, 2);
});

test('MenuScene: Hồ sơ Quân Vương hiện cấp, tầng, quân bóng; Cài đặt / Giới thiệu mở và đóng được', () => {
  const storage = fakeStorage();
  new SaveSystem(storage).save(progressedState());
  const { game, changes } = makeMenuGame(storage);
  const menu = new MenuScene(game);
  menu.enter();
  assert.match(menu.panel.innerHTML, /HỒ SƠ QUÂN VƯƠNG/);
  assert.match(menu.panel.innerHTML, /CẤP \d+ • /);
  assert.match(menu.panel.innerHTML, /TẦNG \d+ \/ 100/);
  assert.match(menu.panel.innerHTML, /Quân bóng: \d+\/30/);
  assert.doesNotMatch(menu.panel.innerHTML, /menu-modal/);

  menu.handleAction('settings');
  assert.match(menu.panel.innerHTML, /aria-label="Cài đặt"/);
  assert.doesNotMatch(menu.panel.innerHTML, /Xóa tiến trình/);
  menu.handleAction('close');
  menu.handleAction('credits');
  assert.match(menu.panel.innerHTML, /aria-label="Giới thiệu"/);
  menu.handleAction('close');
  assert.doesNotMatch(menu.panel.innerHTML, /menu-modal/);
  assert.equal(changes.length, 0);
});
