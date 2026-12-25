// Sảnh Quân Vương: bản đồ và camera, vùng kích hoạt, phím tắt, quân bóng đi theo, khu thử chiêu / DPS,
// điều hướng giữa Sảnh và các màn khác.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { HubScene } from '../src/scenes/HubScene.js';
import { TowerScene } from '../src/scenes/TowerScene.js';
import { InventoryScene } from '../src/scenes/InventoryScene.js';
import { ShadowScene } from '../src/scenes/ShadowScene.js';
import { ChallengeScene } from '../src/scenes/ChallengeScene.js';
import { TowerSystem } from '../src/systems/TowerSystem.js';
import { ProgressionSystem } from '../src/systems/ProgressionSystem.js';
import { InventorySystem } from '../src/systems/InventorySystem.js';
import { EquipmentSystem } from '../src/systems/EquipmentSystem.js';
import { ShadowSystem } from '../src/systems/ShadowSystem.js';
import { ExpeditionSystem } from '../src/systems/ExpeditionSystem.js';
import { ModeSystem } from '../src/systems/ModeSystem.js';
import {
  worldWidthFor, zoneCenter, isInZone, findActiveZone, findClickedZone, cameraTarget, stepCamera, followSlot, followSpeed,
  facingSign, pickFollowers, trainingCenter, isInTraining, DpsMeter,
} from '../src/systems/HubSystem.js';
import { HUB, HUB_ZONES, TRAINING } from '../src/data/hubData.js';

const DT = 1 / 60;

function fakeCtx() {
  const gradient = () => ({ addColorStop() {} });
  return new Proxy({}, {
    get: (_t, prop) => {
      if (prop === 'createRadialGradient' || prop === 'createLinearGradient') return gradient;
      if (prop === 'measureText') return (text) => ({ width: String(text).length * 7 });
      return () => {};
    },
    set: () => true,
  });
}

function installFakeDocument() {
  const makeEl = () => ({
    className: '', innerHTML: '', textContent: '', listeners: {}, children: [],
    addEventListener(type, fn) { this.listeners[type] = fn; },
    appendChild(child) { this.children.push(child); },
    remove() {},
    stubs: {},
    querySelector(selector) { return this.stubs[selector] ?? (this.stubs[selector] = makeEl()); },
  });
  globalThis.document = { createElement: () => makeEl() };
}

function makeGame(width = 960) {
  const held = new Set();
  const pressed = new Set();
  const axis = { x: 0, y: 0 };
  const changes = [];
  const inventory = new InventorySystem();
  const shadows = new ShadowSystem({ rng: () => 0 });
  const game = {
    width,
    height: 540,
    uiLayer: { appendChild() {} },
    tower: new TowerSystem(),
    progression: new ProgressionSystem(),
    inventory,
    equipment: new EquipmentSystem(inventory),
    shadows,
    expedition: new ExpeditionSystem(shadows),
    modes: new ModeSystem(),
    save: () => true,
    input: { isDown: (c) => held.has(c), wasPressed: (c) => pressed.has(c), getMoveAxis: () => axis },
    scenes: { change: (name, params) => changes.push({ name, params }) },
  };
  return { game, held, pressed, axis, changes };
}

function enterHub(env, params) {
  const hub = new HubScene(env.game);
  hub.enter(params);
  return hub;
}

/** Chạy `seconds` giây; mỗi khung hình xóa phím "vừa nhấn" như InputManager.endFrame. */
function run(hub, env, seconds) {
  for (let t = 0; t < seconds && env.changes.length === 0; t += DT) {
    hub.update(DT);
    env.pressed.clear();
  }
}

function addSoldiers(env, count, level = 30) {
  for (let i = 0; i < count; i += 1) {
    const record = env.game.shadows.recruit({
      sourceId: 'goblin', name: 'Goblin', maxHp: 80, atk: 12, def: 2, rank: 'normal',
    }, level);
    env.game.shadows.addToSquad(record.id, level);
  }
}

// ---- HubSystem ----

test('HubSystem: bản đồ rộng gấp đôi khung hình, có độ dài tối thiểu', () => {
  assert.equal(worldWidthFor(960), HUB.minWorldWidth);
  assert.equal(worldWidthFor(1296), 2592);
  assert.ok(worldWidthFor(1296) / 1296 >= 1.8 && worldWidthFor(1296) / 1296 <= 2.2);
});

test('HubSystem: bốn công trình, vùng kích hoạt đúng và không chồng nhau', () => {
  assert.deepEqual(HUB_ZONES.map((zone) => zone.id), ['board', 'barracks', 'tower', 'forge']);
  const world = worldWidthFor(960);
  for (const zone of HUB_ZONES) {
    const c = zoneCenter(zone, world);
    assert.ok(isInZone(zone, world, c.x, c.y));
    assert.ok(!isInZone(zone, world, c.x + zone.rx + 5, c.y));
    assert.equal(findActiveZone(HUB_ZONES, world, c.x, c.y), zone);
    assert.ok(c.y >= HUB.floor.minY && c.y <= HUB.floor.maxY, `${zone.id} nằm trong dải đi lại`);
  }
  // Cả hai cỡ bản đồ: vùng liền kề không đè lên nhau
  for (const w of [worldWidthFor(960), worldWidthFor(1296)]) {
    const centers = HUB_ZONES.map((zone) => zoneCenter(zone, w));
    for (let i = 0; i < HUB_ZONES.length - 1; i += 1) {
      assert.ok(centers[i + 1].x - centers[i].x > HUB_ZONES[i].rx + HUB_ZONES[i + 1].rx, `vùng ${i} và ${i + 1} chồng nhau ở bản đồ ${w}`);
    }
  }
  assert.equal(findActiveZone(HUB_ZONES, world, 5, 440), null);
});

test('HubSystem: phím tắt không trùng nhau, khớp quy ước C / V / T', () => {
  const keys = HUB_ZONES.map((zone) => zone.hotkey).filter(Boolean);
  assert.deepEqual(new Set(keys).size, keys.length);
  assert.deepEqual(Object.fromEntries(HUB_ZONES.map((z) => [z.id, z.hotkey])), {
    board: 'KeyT', barracks: 'KeyV', tower: null, forge: 'KeyC',
  });
  assert.deepEqual(HUB.interactKeys, ['KeyF', 'Enter']);
});

test('HubSystem: camera giữ nhân vật giữa màn hình và không vượt biên bản đồ', () => {
  const world = 1920;
  assert.equal(cameraTarget(100, 960, world), 0);
  assert.equal(cameraTarget(1000, 960, world), 520);
  assert.equal(cameraTarget(1900, 960, world), 960);
  assert.equal(cameraTarget(500, 2000, 1920), 0); // Khung rộng hơn bản đồ
  const next = stepCamera(0, 500, DT);
  assert.ok(next > 0 && next < 500);
  assert.ok(Math.abs(stepCamera(0, 500, 10) - 500) < 1);
});

test('HubSystem: chỗ đứng quân bóng nằm sau lưng theo hướng nhìn, hàng sau lùi xa hơn', () => {
  const leader = { x: 500, y: 420 };
  const right = [0, 1, 2, 3].map((i) => followSlot(i, leader, 1));
  assert.ok(right.every((slot) => slot.x < leader.x));
  assert.ok(right[2].x < right[0].x);
  assert.notEqual(right[0].y, right[1].y);
  const left = [0, 1, 2, 3].map((i) => followSlot(i, leader, -1));
  assert.ok(left.every((slot) => slot.x > leader.x));
  assert.equal(facingSign({ x: 0, y: 1 }, -1), -1);
  assert.equal(facingSign({ x: 1, y: 0 }, -1), 1);
  assert.equal(facingSign({ x: -0.9, y: 0.4 }, 1), -1);
  assert.equal(followSpeed(100, 10), 100);
  assert.equal(followSpeed(100, HUB.follow.sprintDistance + 1), 100 * HUB.follow.sprintFactor);
  assert.equal(pickFollowers([1, 2, 3, 4, 5, 6]).length, HUB.maxFollowers);
});

test('DpsMeter: DPS theo cửa sổ trượt, đỉnh DPS và chí mạng cao nhất', () => {
  const meter = new DpsMeter(5);
  assert.equal(meter.dps(0), 0);
  meter.record(100, false, 0);
  meter.record(300, true, 1);
  meter.record(50, false, 2);
  assert.equal(meter.total, 450);
  assert.equal(meter.count, 3);
  assert.equal(meter.peakCrit, 300);
  assert.equal(Math.round(meter.dps(2)), 225); // 450 trong 2 giây
  assert.ok(meter.peakDps >= 225);
  assert.equal(meter.dps(100), 0); // Hết cửa sổ: DPS về 0 nhưng kỷ lục vẫn giữ
  assert.ok(meter.peakDps >= 225);
  meter.reset();
  assert.equal(meter.total + meter.count + meter.peakDps + meter.peakCrit, 0);
});

test('DpsMeter: một đòn đơn lẻ không vọt lên vô lý (tối thiểu 1 giây)', () => {
  const meter = new DpsMeter(5);
  meter.record(500, false, 10);
  assert.equal(meter.dps(10), 500);
});

// ---- HubScene ----

test('HubScene: vào Sảnh đặt nhân vật ở cổng trái, camera đầu bản đồ', () => {
  installFakeDocument();
  const env = makeGame();
  const hub = enterHub(env);
  assert.equal(hub.worldWidth, worldWidthFor(960));
  assert.equal(hub.player.x, Math.round(HUB.spawn.x * hub.worldWidth));
  assert.equal(hub.cameraX, 0);
  assert.equal(hub.dummies.length, TRAINING.dummyOffsets.length);
});

test('HubScene: WASD chạy dọc bản đồ, camera trượt theo, không ra khỏi dải đi lại và biên bản đồ', () => {
  installFakeDocument();
  const env = makeGame();
  const hub = enterHub(env);
  const startX = hub.player.x;
  env.axis.x = 1;
  run(hub, env, 4);
  assert.ok(hub.player.x > startX + 300);
  assert.ok(hub.cameraX > 0);
  env.axis.x = 0;
  env.axis.y = -1;
  run(hub, env, 3);
  assert.equal(hub.player.y, HUB.floor.minY);
  env.axis.y = 1;
  run(hub, env, 4);
  assert.equal(hub.player.y, HUB.floor.maxY);
  env.axis.x = 1;
  env.axis.y = 0;
  run(hub, env, 40);
  assert.ok(hub.player.x <= hub.worldWidth - hub.player.radius);
  assert.ok(hub.cameraX <= hub.worldWidth - env.game.width + 1);
  hub.render(fakeCtx());
});

test('HubScene: bước vào vùng kích hoạt thì hiện gợi ý, F hoặc Enter mở công trình', () => {
  installFakeDocument();
  for (const key of ['KeyF', 'Enter']) {
    const env = makeGame();
    const hub = enterHub(env);
    const tower = HUB_ZONES.find((zone) => zone.id === 'tower');
    const c = zoneCenter(tower, hub.worldWidth);
    hub.player.x = c.x;
    hub.player.y = c.y;
    run(hub, env, DT * 2);
    assert.equal(hub.activeZone, tower);
    assert.equal(env.changes.length, 0, 'chỉ bước vào vùng chưa tự mở');
    hub.render(fakeCtx());
    env.pressed.add(key);
    hub.update(DT);
    assert.deepEqual(env.changes, [{ name: 'tower', params: { from: 'hub' } }]);
  }
});

test('HubScene: đứng ngoài vùng kích hoạt thì F / Enter không làm gì', () => {
  installFakeDocument();
  const env = makeGame();
  const hub = enterHub(env);
  env.pressed.add('KeyF');
  env.pressed.add('Enter');
  hub.update(DT);
  assert.equal(hub.activeZone, null);
  assert.equal(env.changes.length, 0);
});

test('HubScene: phím tắt C / V / T mở màn tương ứng ở mọi vị trí trong Sảnh', () => {
  installFakeDocument();
  const expected = { KeyC: 'inventory', KeyV: 'shadows', KeyT: 'challenge' };
  for (const [key, scene] of Object.entries(expected)) {
    const env = makeGame();
    const hub = enterHub(env);
    hub.player.x = hub.worldWidth - 80; // Đang ở tận khu thử chiêu, xa mọi công trình
    env.pressed.add(key);
    hub.update(DT);
    assert.deepEqual(env.changes, [{ name: scene, params: { from: 'hub' } }], key);
  }
});

test('HubScene: Esc về menu chính', () => {
  installFakeDocument();
  const env = makeGame();
  const hub = enterHub(env);
  env.pressed.add('Escape');
  hub.update(DT);
  assert.deepEqual(env.changes, [{ name: 'menu', params: {} }].map(({ name }) => ({ name, params: undefined })));
});

test('HubScene: quay về từ một màn thì đứng đúng ở công trình vừa mở', () => {
  installFakeDocument();
  for (const [from, id] of [['tower', 'tower'], ['inventory', 'forge'], ['shadows', 'barracks'], ['challenge', 'board']]) {
    const env = makeGame();
    const hub = enterHub(env, { from });
    const zone = HUB_ZONES.find((z) => z.id === id);
    assert.equal(findActiveZone(HUB_ZONES, hub.worldWidth, hub.player.x, hub.player.y), zone, from);
    assert.equal(hub.cameraX, cameraTarget(hub.player.x, env.game.width, hub.worldWidth), `${from}: camera bám đúng nhân vật ngay khi vào`);
  }
});

test('HubScene: quân bóng trong đội hình chính (tối đa 4) chạy theo sau lưng nhân vật', () => {
  installFakeDocument();
  const env = makeGame();
  addSoldiers(env, 6);
  const hub = enterHub(env);
  assert.equal(hub.followers.length, HUB.maxFollowers);
  env.axis.x = 1;
  run(hub, env, 3);
  for (const soldier of hub.followers) {
    assert.ok(soldier.x < hub.player.x, 'đi sau lưng');
    assert.ok(Math.abs(soldier.x - hub.player.x) < 260, 'không bị bỏ lại quá xa');
    assert.ok(soldier.y >= HUB.floor.minY && soldier.y <= HUB.floor.maxY);
  }
  // Quay đầu: quân bóng vòng sang phía sau mới
  env.axis.x = -1;
  run(hub, env, 4);
  for (const soldier of hub.followers) assert.ok(soldier.x > hub.player.x);
  hub.render(fakeCtx());
});

test('HubScene: đổi đội hình thì quân bóng trong Sảnh cập nhật ngay', () => {
  installFakeDocument();
  const env = makeGame();
  addSoldiers(env, 2);
  const hub = enterHub(env);
  assert.equal(hub.followers.length, 2);
  const [first] = env.game.shadows.getSquad('normal');
  env.game.shadows.removeFromSquad(first.id, 'normal');
  run(hub, env, DT * 2);
  assert.equal(hub.followers.length, 1);
  assert.ok(hub.followers.every((soldier) => soldier.id !== first.id));
  addSoldiers(env, 1);
  run(hub, env, DT * 2);
  assert.equal(hub.followers.length, 2);
});

test('HubScene: không có quân bóng thì không có người đi theo và vẫn vẽ được', () => {
  installFakeDocument();
  const env = makeGame();
  const hub = enterHub(env);
  assert.equal(hub.followers.length, 0);
  hub.render(fakeCtx());
});

test('HubScene: đánh hình nhân ghi vào bảng DPS, hình nhân không bao giờ chết', () => {
  installFakeDocument();
  const env = makeGame();
  const hub = enterHub(env);
  const dummy = hub.dummies[1];
  hub.player.x = dummy.x - 40;
  hub.player.y = dummy.y;
  hub.player.facing = { x: 1, y: 0 };
  env.held.add('KeyJ');
  run(hub, env, 4);
  assert.ok(hub.meter.count >= 5, 'nhiều đòn được ghi nhận');
  assert.ok(hub.meter.total > 0);
  assert.ok(hub.meter.dps(hub.time) > 0);
  assert.equal(dummy.isDead, false);
  assert.equal(dummy.hp, dummy.maxHp);
  assert.equal(dummy.knockbackVel.x, 0, 'hình nhân không bị đẩy lùi');
  hub.render(fakeCtx());
});

test('HubScene: khu thử chiêu hồi đầy MP liên tục, ngoài khu thì không', () => {
  installFakeDocument();
  const env = makeGame();
  const hub = enterHub(env);
  const center = trainingCenter(hub.worldWidth);
  assert.ok(isInTraining(hub.worldWidth, center.x, center.y));
  assert.ok(!isInTraining(hub.worldWidth, center.x - TRAINING.rx - 50, center.y));

  hub.player.mp = 0;
  run(hub, env, DT * 2);
  assert.ok(hub.player.mp < hub.player.stats.maxMp, 'ngoài khu thì MP không tự đầy');

  hub.player.x = center.x - 130;
  hub.player.y = center.y;
  hub.player.mp = 0;
  run(hub, env, DT * 2);
  assert.equal(hub.player.mp, hub.player.stats.maxMp);

  // Dùng kỹ năng tốn MP liên tục vẫn đủ MP để thử chiêu
  hub.player.facing = { x: 1, y: 0 };
  env.pressed.add('KeyK');
  hub.update(DT);
  env.pressed.clear();
  run(hub, env, DT * 2);
  assert.equal(hub.player.mp, hub.player.stats.maxMp);
});

test('HubScene: Arise không dùng được trong Sảnh, kỹ năng chưa mở khóa không dùng được', () => {
  installFakeDocument();
  const env = makeGame();
  const hub = enterHub(env);
  const dummy = hub.dummies[0];
  hub.player.x = dummy.x - 30;
  hub.player.y = dummy.y;
  env.pressed.add('KeyU'); // Đột kích bóng: chưa mở khóa
  hub.update(DT);
  assert.equal(hub.player.cooldowns.shadow_strike, undefined);
  env.pressed.clear();
  env.pressed.add('KeyR');
  hub.update(DT);
  assert.equal(hub.player.cooldowns.arise, undefined);
});

test('HubScene: kích thước bản đồ theo cửa sổ rộng và render ở cả hai cỡ', () => {
  installFakeDocument();
  for (const width of [960, 1296]) {
    const env = makeGame(width);
    addSoldiers(env, 3);
    const hub = enterHub(env);
    assert.equal(hub.worldWidth, worldWidthFor(width));
    hub.player.x = hub.worldWidth / 2;
    run(hub, env, 1);
    hub.render(fakeCtx());
  }
});

// ---- Điều hướng ----

test('Điều hướng: từ Sảnh mở màn nào thì thoát màn đó quay về Sảnh; mở từ Tháp thì về Tháp', () => {
  installFakeDocument();
  const cases = [
    ['inventory', InventoryScene, 'Escape'],
    ['shadows', ShadowScene, 'Escape'],
    ['challenge', ChallengeScene, 'Escape'],
  ];
  for (const [name, Scene, key] of cases) {
    const fromHub = makeGame();
    const a = new Scene(fromHub.game);
    a.enter({ from: 'hub' });
    fromHub.pressed.add(key);
    a.update(DT);
    assert.deepEqual(fromHub.changes.at(-1), { name: 'hub', params: { from: name } }, `${name} từ Sảnh`);

    const fromTower = makeGame();
    const b = new Scene(fromTower.game);
    b.enter({});
    fromTower.pressed.add(key);
    b.update(DT);
    assert.deepEqual(fromTower.changes.at(-1), { name: 'tower', params: undefined }, `${name} từ Tháp`);
  }
});

test('Điều hướng: Nhân vật -> Quân bóng giữ dấu "từ Sảnh", thoát ra vẫn về Sảnh', () => {
  installFakeDocument();
  const env = makeGame();
  const scene = new InventoryScene(env.game);
  scene.enter({ from: 'hub' });
  env.pressed.add('KeyV');
  scene.update(DT);
  assert.deepEqual(env.changes.at(-1), { name: 'shadows', params: { from: 'hub' } });
});

test('Điều hướng: Tháp có nút và phím Esc về Sảnh, đứng cạnh cổng tháp', () => {
  installFakeDocument();
  const env = makeGame();
  const tower = new TowerScene(env.game);
  tower.enter();
  env.pressed.add('Escape');
  tower.update();
  assert.deepEqual(env.changes.at(-1), { name: 'hub', params: { from: 'tower' } });
  assert.match(tower.panel.innerHTML, /Về Sảnh/);
});

test('HubScene: quân nhanh hơn chủ vẫn chạy liên tục, bảng đi bộ không bị đặt lại về khung đầu', () => {
  installFakeDocument();
  const env = makeGame();
  addSoldiers(env, 1);
  const hub = enterHub(env);
  const [soldier] = hub.followers;
  soldier.speed = hub.player.stats.spd * 1.1; // như Sát thủ (165 so với 160)
  soldier.art = { spec: { height: 60, anchorX: 0.5, walk: { fps: 16 } }, image: {}, flash: null, walk: { image: {}, flash: null } };
  env.axis.x = 1;
  run(hub, env, 0.5); // cho quân vào nhịp chạy
  let previous = soldier.walkTime;
  let resets = 0;
  for (let t = 0; t < 3; t += DT) {
    hub.update(DT);
    env.pressed.clear();
    if (soldier.walkTime < previous) resets += 1;
    previous = soldier.walkTime;
  }
  assert.equal(resets, 0, 'đồng hồ đi bộ chỉ tăng khi chủ còn chạy');
  assert.ok(soldier.walkTime > 2.5);
  // Chủ dừng thì quân dừng hẳn ở ô theo sau
  env.axis.x = 0;
  run(hub, env, 1);
  assert.equal(soldier.walkTime, 0);
  hub.render(fakeCtx());
});

test('HubScene: chạm/bấm trực tiếp vào công trình trên canvas hoặc nút điều hướng HTML đều mở đúng mục', () => {
  installFakeDocument();
  const world = worldWidthFor(960);
  for (const zone of HUB_ZONES) {
    const c = zoneCenter(zone, world);
    assert.equal(findClickedZone(HUB_ZONES, world, c.x, 260), zone, `bấm thân ${zone.id}`);
    assert.equal(findClickedZone(HUB_ZONES, world, c.x, c.y), zone, `bấm vòng ${zone.id}`);
  }
  assert.equal(findClickedZone(HUB_ZONES, world, 10, 430), null, 'bấm vùng trống không mở gì');

  // Bấm trên canvas
  const env = makeGame();
  const listeners = {};
  env.game.canvas = {
    style: {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 960, height: 540 }),
    addEventListener: (type, fn) => { listeners[type] = fn; },
    removeEventListener: (type) => { delete listeners[type]; },
  };
  const hub = enterHub(env);
  const board = HUB_ZONES.find((zone) => zone.id === 'board');
  const bc = zoneCenter(board, hub.worldWidth);
  listeners.pointerdown({ clientX: bc.x - hub.cameraX, clientY: 260 });
  assert.deepEqual(env.changes.at(-1), { name: 'challenge', params: { from: 'hub' } });

  // Bấm nút HTML thanh điều hướng
  assert.ok(hub.navBar);
  hub.navBar.listeners.click({ target: { dataset: { hubZone: 'barracks' } } });
  assert.deepEqual(env.changes.at(-1), { name: 'shadows', params: { from: 'hub' } });
  hub.navBar.listeners.click({ target: { dataset: { hubAction: 'menu' } } });
  assert.deepEqual(env.changes.at(-1), { name: 'menu', params: undefined });

  hub.exit();
  assert.equal(listeners.pointerdown, undefined, 'gỡ listener khi rời Sảnh');
  assert.equal(hub.navBar, null);
});
