import { ModeSystem } from '../src/systems/ModeSystem.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { BattleScene } from '../src/scenes/BattleScene.js';
import { TowerScene } from '../src/scenes/TowerScene.js';
import { ResultScene } from '../src/scenes/ResultScene.js';
import { EQUIPMENT } from '../src/data/equipmentData.js';
import { InventoryScene } from '../src/scenes/InventoryScene.js';
import { Monster } from '../src/entities/Monster.js';
import { TowerSystem } from '../src/systems/TowerSystem.js';
import { ProgressionSystem } from '../src/systems/ProgressionSystem.js';
import { InventorySystem } from '../src/systems/InventorySystem.js';
import { EquipmentSystem } from '../src/systems/EquipmentSystem.js';
import { ShadowSystem } from '../src/systems/ShadowSystem.js';
import { ExpeditionSystem } from '../src/systems/ExpeditionSystem.js';
import { ShadowScene } from '../src/scenes/ShadowScene.js';

const DT = 1 / 60;

/** Canvas giả: nhận mọi lệnh vẽ, createRadialGradient/LinearGradient trả về đối tượng có addColorStop. */
function fakeCtx() {
  const gradient = () => ({ addColorStop() {} });
  return new Proxy({}, {
    get: (_t, prop) => {
      if (prop === 'createRadialGradient' || prop === 'createLinearGradient') return gradient;
      return () => {};
    },
    set: () => true,
  });
}

function makeGame() {
  const keys = new Set();
  const pressed = new Set();
  const axis = { x: 0, y: 0 };
  const changes = [];
  const inventory = new InventorySystem();
  const shadows = new ShadowSystem();
  const saves = { count: 0 };
  const game = {
    width: 960,
    height: 540,
    tower: new TowerSystem(),
    progression: new ProgressionSystem(),
    inventory,
    equipment: new EquipmentSystem(inventory),
    shadows,
    expedition: new ExpeditionSystem(shadows),
    modes: new ModeSystem(),
    save: () => { saves.count += 1; return true; },
    input: {
      isDown: (c) => keys.has(c),
      wasPressed: (c) => pressed.has(c),
      getMoveAxis: () => axis,
    },
    scenes: { change: (name, params) => changes.push({ name, params }) },
  };
  return { game, keys, pressed, axis, changes, saves };
}

/** Bot đơn giản: lại gần địch gần nhất và giữ J. Dùng để chạy trọn một trận. */
function runBot(scene, env, maxSeconds = 180) {
  const ctx = fakeCtx();
  for (let t = 0; t < maxSeconds && env.changes.length === 0; t += DT) {
    env.keys.clear();
    env.pressed.clear();
    env.axis.x = 0;
    env.axis.y = 0;
    const p = scene.player;
    const target = scene.monsters
      .filter((m) => !m.isDead)
      .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    if (target) {
      const dx = target.x - p.x;
      const dy = target.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d > 45) { env.axis.x = dx / d; env.axis.y = dy / d; }
      env.keys.add('KeyJ');
    }
    scene.update(DT);
    if (Math.round(t * 60) % 30 === 0) scene.render(ctx); // vẽ định kỳ để bắt lỗi render
  }
}

/** Người chơi mạnh để kiểm tra luồng, không kiểm tra cân bằng. */
function buffPlayer(scene) {
  scene.player.stats.atk = 80;
  scene.player.stats.def = 40;
}

test('BattleScene: tầng 1 chạy hết luồng -> sang ResultScene với kết quả thắng, mở tầng 2', () => {
  const env = makeGame();
  const scene = new BattleScene(env.game);
  scene.enter({ floor: 1 });
  assert.equal(scene.state, 'intro');
  assert.equal(scene.monsters.length, 0);

  runBot(scene, env);

  assert.equal(env.changes.length, 1);
  assert.equal(env.changes[0].name, 'result');
  const { summary } = env.changes[0].params;
  assert.ok(summary.victory);
  assert.equal(summary.kills, env.game.tower.getFloor(1).monsterCount);
  assert.ok(env.game.tower.isUnlocked(2));
  // Tầng 1 đủ lên cấp 2 (cần 40), phần dư giữ lại
  assert.equal(env.game.progression.gold, summary.gold);
  assert.equal(summary.levelUp.levelsGained, env.game.progression.level - 1);
  assert.ok(env.game.progression.level >= 2);
  assert.equal(env.game.progression.statPoints, 5 * summary.levelUp.levelsGained);
});

test('BattleScene: quái xuất hiện dần và không vượt maxAlive', () => {
  const env = makeGame();
  const scene = new BattleScene(env.game);
  scene.enter({ floor: 4 }); // maxAlive 4, 7 quái
  let maxSeen = 0;
  for (let t = 0; t < 8; t += DT) {
    env.pressed.clear();
    scene.player.hp = scene.player.maxHp;
    scene.update(DT);
    maxSeen = Math.max(maxSeen, scene.monsters.filter((m) => !m.isDead).length);
  }
  assert.ok(maxSeen > 1, 'quái phải xuất hiện nhiều lần');
  assert.ok(maxSeen <= 4);
  assert.ok(scene.encounter.remaining < 7);
});

test('BattleScene: thua -> ResultScene thất bại, giữ nửa thưởng, không mở khóa', () => {
  const env = makeGame();
  const scene = new BattleScene(env.game);
  scene.enter({ floor: 1 });
  scene.rewards.exp = 40;
  scene.rewards.gold = 10;
  scene.state = 'playing';
  scene.player.hp = 0; // gục
  for (let t = 0; t < 5 && env.changes.length === 0; t += DT) scene.update(DT);

  const { summary } = env.changes[0].params;
  assert.equal(summary.victory, false);
  assert.equal(summary.exp, 20);
  assert.equal(summary.gold, 5);
  assert.equal(env.game.progression.exp, 20);
  assert.equal(env.game.progression.level, 1);
  assert.ok(!env.game.tower.isUnlocked(2));
});

test('BattleScene: Esc bỏ tầng, về tháp, không nhận thưởng', () => {
  const env = makeGame();
  const scene = new BattleScene(env.game);
  scene.enter({ floor: 1 });
  env.pressed.add('Escape');
  scene.update(DT);
  assert.deepEqual(env.changes, [{ name: 'tower', params: undefined }]);
  assert.equal(env.game.progression.exp, 0);
});

test('BattleScene: tầng boss có boss đứng sẵn; boss gục thì quân của nó tan và trận kết thúc', () => {
  const env = makeGame();
  env.game.tower.highestUnlocked = 10;
  const scene = new BattleScene(env.game);
  scene.enter({ floor: 5 });
  buffPlayer(scene);
  assert.ok(scene.boss && scene.boss.isBoss);
  assert.equal(scene.monsters[0], scene.boss);

  runBot(scene, env);

  assert.equal(env.changes[0].name, 'result');
  const { summary } = env.changes[0].params;
  assert.ok(summary.victory);
  assert.ok(scene.boss.isDead);
  // Hàng đợi bị hủy khi boss gục, nên số quái hạ được không vượt tổng quái + boss
  assert.ok(summary.kills <= env.game.tower.getFloor(5).monsterCount + 1);
  assert.ok(summary.killExp >= 80); // đã nhận thưởng boss
});

test('BattleScene: quái do boss triệu hồi không cho thưởng', () => {
  const env = makeGame();
  env.game.tower.highestUnlocked = 10;
  const scene = new BattleScene(env.game);
  scene.enter({ floor: 10 });
  scene.handleBossSummon(scene.boss, { type: 'shadow_knight', count: 2 });
  const summoned = scene.monsters.filter((m) => m.summoned);
  assert.equal(summoned.length, 2);
  scene.state = 'playing';
  summoned.forEach((m) => { m.invincibleTime = 0; scene.combat.dealDamage(scene.player, m, { multiplier: 1000 }); });
  assert.equal(scene.rewards.exp, 0);
  assert.equal(scene.rewards.kills, 0);
});

test('BattleScene: vẽ được ở mọi trạng thái (intro, boss phase 2, thắng, thua)', () => {
  const env = makeGame();
  env.game.tower.highestUnlocked = 10;
  const scene = new BattleScene(env.game);
  const ctx = fakeCtx();
  scene.enter({ floor: 10 });
  scene.render(ctx);
  scene.boss.hp = 1;
  scene.state = 'playing';
  for (let i = 0; i < 120; i += 1) { scene.update(DT); scene.render(ctx); }
  assert.ok(scene.boss.phaseIndex >= 0);
  scene.state = 'victory';
  scene.render(ctx);
  scene.state = 'defeat';
  scene.render(ctx);
});

// ---- Scene HTML với document giả ----

function installFakeDocument() {
  const makeEl = () => {
    const el = {
      className: '',
      innerHTML: '',
      textContent: '',
      listeners: {},
      children: [],
      removed: false,
      addEventListener(type, fn) { this.listeners[type] = fn; },
      appendChild(child) { this.children.push(child); },
      remove() { this.removed = true; },
      stubs: {},
      querySelector(selector) { return this.stubs[selector] ?? (this.stubs[selector] = makeEl()); },
    };
    return el;
  };
  globalThis.document = { createElement: () => makeEl() };
  return makeEl;
}

test('TowerScene: dựng danh sách tầng (khóa/mở), chọn tầng, vào chiến đấu', () => {
  installFakeDocument();
  const env = makeGame();
  env.game.uiLayer = { appendChild() {} };
  const scene = new TowerScene(env.game);
  scene.enter();
  assert.equal(scene.selected, 1);

  // Danh sách: tầng 1 mở, tầng 2..100 khóa
  // Danh sách chỉ hiện một vùng (10 tầng): vùng I có tầng 1 mở, 2..10 khóa, 2 boss (5 và 10)
  const listHtml = scene.panel.querySelector('[data-role="list"]').innerHTML;
  assert.equal((listHtml.match(/class="floor-btn/g) ?? []).length, 10);
  assert.equal((listHtml.match(/disabled/g) ?? []).length, 9);
  assert.equal((listHtml.match(/<em>BOSS/g) ?? []).length, 2);
  // Thanh vùng: 10 tab, chỉ vùng I mở
  const tabs = scene.panel.querySelector('[data-role="regions"]').innerHTML;
  assert.equal((tabs.match(/region-tab/g) ?? []).length, 10);
  assert.equal((tabs.match(/disabled/g) ?? []).length, 9);

  scene.startBattle();
  assert.deepEqual(env.changes[0], { name: 'battle', params: { floor: 1 } });

  // Chọn tầng khóa thì không vào được
  env.changes.length = 0;
  scene.selected = 3;
  scene.startBattle();
  assert.equal(env.changes.length, 0);

  scene.exit();
  assert.ok(scene.panel === null);
});

test('TowerScene: mở lại tháp sau khi thắng sẽ chọn sẵn tầng kế tiếp', () => {
  installFakeDocument();
  const env = makeGame();
  env.game.uiLayer = { appendChild() {} };
  env.game.tower.resolveBattle({ floor: 1, victory: true });
  const scene = new TowerScene(env.game);
  scene.enter();
  assert.equal(scene.selected, 2);
});

test('ResultScene: hiển thị đúng thắng/thua và các nút điều hướng', () => {
  installFakeDocument();
  const env = makeGame();
  env.game.uiLayer = { appendChild() {} };
  const tower = env.game.tower;

  const win = tower.resolveBattle({ floor: 1, victory: true, killExp: 10, killGold: 5, kills: 4 });
  const resultWin = new ResultScene(env.game);
  resultWin.enter({ summary: win });
  assert.match(resultWin.panel.innerHTML, /CHIẾN THẮNG/);
  assert.match(resultWin.panel.innerHTML, /Đã mở khóa Tầng 2/);
  resultWin.handleAction('tower');
  resultWin.handleAction('retry');
  assert.deepEqual(env.changes, [{ name: 'tower', params: undefined }, { name: 'battle', params: { floor: 1 } }]);

  const lose = tower.resolveBattle({ floor: 2, victory: false, killExp: 10, killGold: 4, kills: 1 });
  const resultLose = new ResultScene(env.game);
  resultLose.enter({ summary: lose });
  assert.match(resultLose.panel.innerHTML, /THẤT BẠI/);
  assert.match(resultLose.panel.innerHTML, /Thử lại/);
  resultLose.render(fakeCtx());
  resultLose.exit();
});

test('BattleScene: người chơi dùng chỉ số từ cấp, điểm đã cộng và trang bị', () => {
  const env = makeGame();
  const { progression, inventory, equipment } = env.game;
  progression.addExp(40); // lên cấp 2
  progression.allocateStat('atk');
  inventory.add('ironfang_blade');
  equipment.equip('ironfang_blade');

  const scene = new BattleScene(env.game);
  scene.enter({ floor: 1 });
  // ATK: 10 gốc + 2 (cấp 2) + 2 (1 điểm) + 8 (vũ khí) = 22
  assert.equal(scene.player.atk, 22);
  assert.equal(scene.player.maxHp, 112);
});

test('BattleScene: kỹ năng chưa mở khóa không dùng được, mở rồi thì dùng được', () => {
  const env = makeGame();
  const scene = new BattleScene(env.game);
  scene.enter({ floor: 1 });
  scene.state = 'playing';
  scene.player.mp = 50;

  env.pressed.add('KeyI'); // Bùng nổ bóng: cần 2 điểm kỹ năng
  scene.update(DT);
  assert.equal(scene.player.mp > 49, true, 'chưa mở khóa nên không tốn MP');

  env.game.progression.skillPoints = 2;
  env.game.progression.unlockSkill('shadow_explosion');
  scene.player.mp = 50;
  env.pressed.add('KeyI');
  scene.update(DT);
  assert.ok(scene.player.mp < 25);
});

test('BattleScene: thắng tầng có trang bị -> vào túi đồ; thắng lại không nhận trùng', () => {
  const env = makeGame();
  env.game.tower.highestUnlocked = 3;
  const scene = new BattleScene(env.game);
  env.game.lootRng = () => 0.99; // không rơi đồ ngẫu nhiên trong test này
  scene.enter({ floor: 3 });
  scene.state = 'victory';
  scene.stateTimer = 0;
  scene.update(DT);
  assert.deepEqual(env.game.inventory.items, ['leather_armor']);
  assert.deepEqual(env.changes[0].params.summary.equipment, ['leather_armor']);
  assert.equal(env.saves.count, 1, 'tự lưu một lần sau trận');
});

test('InventoryScene: cộng điểm, mở kỹ năng, mặc/tháo trang bị qua giao diện', () => {
  installFakeDocument();
  const env = makeGame();
  env.game.uiLayer = { appendChild() {} };
  const { progression, inventory, equipment } = env.game;
  progression.addExp(40);
  inventory.add('warden_helm');

  const scene = new InventoryScene(env.game);
  scene.enter();
  assert.match(scene.panel.innerHTML, /Cấp 2/);

  scene.handleAction({ action: 'stat', stat: 'def' });
  assert.equal(progression.allocated.def, 1);
  scene.handleAction({ action: 'unlock', skill: 'shadow_strike' });
  assert.ok(progression.isSkillUnlocked('shadow_strike'));
  scene.handleAction({ action: 'equip', item: 'warden_helm' });
  assert.ok(equipment.isEquipped('warden_helm'));
  assert.match(scene.panel.innerHTML, /Mũ Vệ Binh/);
  scene.handleAction({ action: 'unequip', slot: 'helmet' });
  assert.ok(!equipment.isEquipped('warden_helm'));
  assert.equal(env.saves.count, 4, 'mỗi thao tác đổi dữ liệu đều tự lưu');

  scene.render(fakeCtx());
  scene.handleAction({ action: 'back' });
  assert.deepEqual(env.changes.at(-1), { name: 'tower', params: undefined });
  scene.exit();
});

test('Paper Doll: xem trước chênh lệch chỉ số khi mặc đồ (ô trống tính như 0, thay đồ tính hiệu)', () => {
  installFakeDocument();
  const env = makeGame();
  env.game.uiLayer = { appendChild() {} };
  const { inventory, equipment } = env.game;
  inventory.add('ironfang_blade');
  inventory.add('monarch_dagger');
  const blade = EQUIPMENT.ironfang_blade;
  const dagger = EQUIPMENT.monarch_dagger;

  const empty = equipment.previewDiff('ironfang_blade');
  assert.equal(empty.atk, blade.atk);
  assert.equal(empty.def, blade.def ?? 0);
  assert.equal(equipment.previewDiff('khong_co'), null);

  equipment.equip('ironfang_blade');
  const swap = equipment.previewDiff('monarch_dagger');
  assert.equal(swap.atk, dagger.atk - blade.atk);
  assert.equal(swap.maxHp, (dagger.hp ?? 0) - (blade.hp ?? 0));

  const scene = new InventoryScene(env.game);
  scene.enter();
  assert.match(scene.panel.innerHTML, /doll-grid/);
  assert.match(scene.panel.innerHTML, /data-action="unequip" data-slot="weapon"/);
  assert.match(scene.panel.innerHTML, /data-item="monarch_dagger"/);
  assert.deepEqual(scene.showDiff('monarch_dagger'), swap);
  assert.equal(scene.showDiff('ironfang_blade'), null, 'món đang mặc không có chênh lệch');
  assert.equal(scene.showDiff(null), null);
});

test('ResultScene: hiển thị lên cấp và tên trang bị mới', () => {
  installFakeDocument();
  const env = makeGame();
  env.game.uiLayer = { appendChild() {} };
  const summary = env.game.tower.resolveBattle({ floor: 3, victory: true, killExp: 200, killGold: 10, kills: 6 });
  summary.levelUp = env.game.progression.applyRewards({ exp: summary.exp, gold: summary.gold });
  const scene = new ResultScene(env.game);
  scene.enter({ summary });
  assert.match(scene.panel.innerHTML, /LÊN CẤP/);
  assert.match(scene.panel.innerHTML, /Giáp da thợ săn/);
});

// ---- Arise / quân bóng trong trận ----

const GOBLIN_CORPSE = { sourceId: 'goblin', name: 'Goblin', maxHp: 36, atk: 12, def: 1 };

/** Trận đang diễn ra, hàng đợi quái đã rỗng, người chơi đã mở khóa Arise. */
function ariseSetup({ rng = () => 0, unlock = true } = {}) {
  const env = makeGame();
  env.game.shadows = new ShadowSystem({ rng });
  if (unlock) {
    env.game.progression.skillPoints = 2;
    env.game.progression.unlockSkill('arise');
  }
  const scene = new BattleScene(env.game);
  scene.enter({ floor: 1 });
  scene.state = 'playing';
  scene.encounter.queue.length = 0;
  scene.player.mp = 50;
  return { env, scene };
}

/** Thêm một con quái ngay cạnh người chơi rồi hạ nó bằng một đòn (sinh xác bóng). */
function killGoblinNearPlayer(scene, type = 'goblin') {
  const monster = new Monster(type, 1, scene.player.x + 40, scene.player.y);
  scene.monsters.push(monster);
  scene.combat.dealDamage(scene.player, monster, { multiplier: 100 });
  return monster;
}

test('BattleScene: vào trận triệu toàn bộ quân bóng trong đội ra đứng cạnh người chơi', () => {
  const env = makeGame();
  env.game.shadows.recruit(GOBLIN_CORPSE);
  env.game.shadows.recruit({ sourceId: 'orc', name: 'Orc', maxHp: 110, atk: 24, def: 5 });
  const scene = new BattleScene(env.game);
  scene.enter({ floor: 1 });
  assert.equal(scene.shadows.length, 2);
  for (const s of scene.shadows) {
    assert.ok(s.x >= 0 && s.x <= scene.bounds.width && s.y >= 0 && s.y <= scene.bounds.height);
    assert.equal(s.hp, s.maxHp, 'luôn đầy máu đầu trận');
  }
  scene.exit();
  assert.equal(scene.shadows.length, 0);
});

test('BattleScene: quái Arise được gục xuống để lại xác; quái triệu hồi và loại lạ thì không', () => {
  const { scene } = ariseSetup();
  killGoblinNearPlayer(scene);
  assert.equal(scene.corpses.length, 1);
  assert.equal(scene.corpses[0].sourceId, 'goblin');
  assert.equal(scene.corpses[0].name, 'Goblin');

  const summoned = new Monster('wolf', 1, 300, 300);
  summoned.summoned = true;
  scene.monsters.push(summoned);
  scene.combat.dealDamage(scene.player, summoned, { multiplier: 100 });
  assert.equal(scene.corpses.length, 1, 'quái triệu hồi không để lại xác');
});

test('BattleScene: xác bóng biến mất sau thời gian giới hạn', () => {
  const { scene } = ariseSetup();
  scene.monsters.push(new Monster('orc', 1, 800, 100)); // giữ trận không kết thúc
  killGoblinNearPlayer(scene);
  assert.equal(scene.corpses.length, 1);
  for (let t = 0; t < 7.5; t += DT) scene.updateCorpses(DT);
  assert.equal(scene.corpses.length, 0);
});

test('BattleScene: bấm R gần xác -> Arise thành công, quân bóng vào trận và vào đội, tốn MP', () => {
  const { env, scene } = ariseSetup({ rng: () => 0 });
  killGoblinNearPlayer(scene);
  env.pressed.add('KeyR');
  scene.update(DT);

  assert.equal(env.game.shadows.size, 1);
  assert.equal(env.game.shadows.army[0].name, 'Bóng Goblin');
  assert.equal(scene.shadows.length, 1);
  assert.ok(scene.player.mp < 26 && scene.player.mp > 24, 'tốn 25 MP');
  assert.equal(scene.corpses.length, 0, 'xác đã dùng');
});

test('BattleScene: Arise thất bại vẫn tốn MP và mất xác, nhưng không có quân bóng', () => {
  const { env, scene } = ariseSetup({ rng: () => 0.999 });
  killGoblinNearPlayer(scene);
  env.pressed.add('KeyR');
  scene.update(DT);

  assert.equal(env.game.shadows.size, 0);
  assert.equal(scene.shadows.length, 0);
  assert.ok(scene.player.mp < 26);
  assert.equal(scene.corpses.length, 0);
});

test('BattleScene: kho đã đầy thì Arise bị từ chối, không tốn MP, xác còn nguyên', () => {
  const { env, scene } = ariseSetup({ rng: () => 0 });
  env.game.shadows = new ShadowSystem({ rng: () => 0, storageSize: 3 });
  for (let i = 0; i < 3; i += 1) env.game.shadows.recruit(GOBLIN_CORPSE);
  scene.enter({ floor: 1 });
  scene.state = 'playing';
  scene.encounter.queue.length = 0;
  scene.player.mp = 50;
  killGoblinNearPlayer(scene);
  env.pressed.add('KeyR');
  scene.update(DT);

  assert.equal(env.game.shadows.size, 3);
  assert.ok(scene.player.mp > 49, 'không tốn MP');
  assert.equal(scene.corpses.length, 1);
  assert.equal(scene.corpses[0].consumed, false);
});

test('BattleScene: chưa mở khóa Arise thì phím R không có tác dụng', () => {
  const { env, scene } = ariseSetup({ unlock: false });
  killGoblinNearPlayer(scene);
  env.pressed.add('KeyR');
  scene.update(DT);
  assert.equal(env.game.shadows.size, 0);
  assert.ok(scene.player.mp > 49);
  assert.equal(scene.corpses.length, 1);
});

test('BattleScene: Arise xa xác hơn tầm 130 thì không làm gì', () => {
  const { env, scene } = ariseSetup();
  killGoblinNearPlayer(scene);
  scene.corpses[0].x = scene.player.x + 300;
  env.pressed.add('KeyR');
  scene.update(DT);
  assert.equal(env.game.shadows.size, 0);
  assert.ok(scene.player.mp > 49);
});

test('BattleScene: hạ con quái cuối thì được chờ thêm để Arise, Arise xong thì rút ngắn', () => {
  const { env, scene } = ariseSetup({ rng: () => 0 });
  killGoblinNearPlayer(scene);
  scene.update(DT); // không còn quái, hàng đợi rỗng -> thắng
  assert.equal(scene.state, 'victory');
  assert.ok(scene.stateTimer > 4, 'chờ lâu hơn bình thường để kịp Arise');

  env.pressed.add('KeyR');
  scene.update(DT); // vẫn nhận lệnh Arise trong lúc chờ
  assert.equal(env.game.shadows.size, 1);
  env.pressed.clear();
  scene.update(DT);
  assert.ok(scene.stateTimer <= 0.8, 'hết xác thì không chờ nữa');
});

test('BattleScene: chưa mở khóa Arise thì thắng như cũ, không chờ thêm', () => {
  const { scene } = ariseSetup({ unlock: false });
  killGoblinNearPlayer(scene);
  scene.update(DT);
  assert.equal(scene.state, 'victory');
  assert.ok(scene.stateTimer < 2);
});

test('BattleScene: quân bóng chiến đấu giúp, quái gục thì người chơi vẫn nhận thưởng', () => {
  const env = makeGame();
  env.game.shadows.recruit({ sourceId: 'orc', name: 'Orc', maxHp: 110, atk: 24, def: 5 });
  const scene = new BattleScene(env.game);
  scene.enter({ floor: 1 });
  scene.state = 'playing';
  scene.encounter.queue.length = 0;
  const monster = new Monster('goblin', 1, scene.shadows[0].x + 30, scene.shadows[0].y);
  monster.hp = 1;
  scene.monsters.push(monster);
  for (let t = 0; t < 3 && !monster.isDead; t += DT) scene.update(DT);
  assert.ok(monster.isDead, 'quân bóng hạ quái');
  assert.ok(scene.rewards.exp > 0);
  assert.equal(scene.rewards.kills, 1);
});

test('BattleScene: quân bóng gục không cho thưởng cho quái, không để lại xác; lính thường bị loại khỏi kho', () => {
  const env = makeGame();
  env.game.shadows.recruit(GOBLIN_CORPSE);
  const scene = new BattleScene(env.game);
  scene.enter({ floor: 1 });
  scene.state = 'playing';
  const soldier = scene.shadows[0];
  const monster = new Monster('goblin', 1, 800, 100);
  scene.combat.dealDamage(monster, soldier, { multiplier: 1000 });
  assert.ok(soldier.isDead);
  assert.equal(scene.rewards.kills, 0);
  assert.equal(scene.corpses.length, 0);
  assert.equal(env.game.shadows.size, 0, 'lính thường gục là mất khỏi kho');
  assert.equal(env.game.shadows.isInSquad(soldier.id), false);
});

test('BattleScene: thắng tầng thì quân bóng lên cấp (không vượt cấp chủ nhân) và báo ở màn kết quả', () => {
  const env = makeGame();
  env.game.shadows.recruit(GOBLIN_CORPSE);
  const scene = new BattleScene(env.game);
  env.game.progression.exp = env.game.progression.expToNext - 1; // thắng tầng là chắc chắn lên cấp 2
  scene.enter({ floor: 1 });
  scene.state = 'victory';
  scene.stateTimer = 0;
  scene.encounter.queue.length = 0;
  scene.update(DT);
  const { summary } = env.changes[0].params;
  assert.equal(env.game.progression.level >= 2, true);
  assert.deepEqual(summary.shadowLevelUps.map((x) => x.level), [2]);
  assert.equal(env.game.shadows.army[0].level, 2);
});

test('BattleScene: thua thì quân bóng không lên cấp', () => {
  const env = makeGame();
  env.game.shadows.recruit(GOBLIN_CORPSE);
  const scene = new BattleScene(env.game);
  scene.enter({ floor: 1 });
  scene.state = 'defeat';
  scene.stateTimer = 0;
  scene.update(DT);
  assert.deepEqual(env.changes[0].params.summary.shadowLevelUps, []);
  assert.equal(env.game.shadows.army[0].level, 1);
});

test('BattleScene: vẽ được khi có xác bóng, quân bóng và HUD quân bóng', () => {
  const { env, scene } = ariseSetup();
  env.game.shadows.recruit(GOBLIN_CORPSE);
  scene.spawnShadows();
  killGoblinNearPlayer(scene);
  assert.doesNotThrow(() => scene.render(fakeCtx()));
  scene.state = 'victory';
  assert.doesNotThrow(() => scene.render(fakeCtx()));
});

test('InventoryScene: kỹ năng Arise xuất hiện trong danh sách mở khóa, giá 2 điểm', () => {
  installFakeDocument();
  const env = makeGame();
  env.game.uiLayer = { appendChild() {} };
  env.game.progression.skillPoints = 2;
  const scene = new InventoryScene(env.game);
  scene.enter();
  assert.match(scene.panel.innerHTML, /Arise/);
  scene.handleAction({ action: 'unlock', skill: 'arise' });
  assert.ok(env.game.progression.isSkillUnlocked('arise'));
  assert.equal(env.game.progression.skillPoints, 0);
});

test('ResultScene: hiển thị quân bóng lên cấp', () => {
  installFakeDocument();
  const env = makeGame();
  env.game.uiLayer = { appendChild() {} };
  const summary = env.game.tower.resolveBattle({ floor: 1, victory: true, killExp: 0, killGold: 0, kills: 0 });
  summary.levelUp = env.game.progression.applyRewards({ exp: summary.exp, gold: summary.gold });
  summary.shadowLevelUps = [{ id: 'shadow-1', name: 'Bóng Goblin', level: 2 }];
  const scene = new ResultScene(env.game);
  scene.enter({ summary });
  assert.match(scene.panel.innerHTML, /Quân bóng lên cấp: Bóng Goblin \(Lv 2\)/);
});

// ======================================================================
// Quân bóng mở rộng: 7 cấp bậc, kho/đội hình, sách EXP, trang bị, viễn chinh
// ======================================================================

import { Boss } from '../src/entities/Boss.js';
import { ShadowSoldier } from '../src/entities/ShadowSoldier.js';
import { SaveSystem, SAVE_KEY } from '../src/systems/SaveSystem.js';
import {
  SHADOW_RANKS, SHADOW_SOURCES, SHADOW_EXP_BOOKS, EXPEDITION, CORPSE_LIFETIME,
} from '../src/data/shadowData.js';
import { TOWER_FLOORS } from '../src/data/towerData.js';

// Boss rơi cấp bậc ngẫu nhiên khi Arise; ở đây cố định để kiểm các đặc quyền
const ORC_WARLORD = { sourceId: 'orc_warlord', name: 'Tướng Orc Gruum', maxHp: 320, atk: 20, def: 6, rank: 'marshal' };
const SOVEREIGN = { sourceId: 'shadow_sovereign', name: 'Veyrath', maxHp: 720, atk: 26, def: 9, rank: 'grand_marshal' };

/** Đồng hồ giả (mili giây) cho viễn chinh. */
function fakeClock(start = 1_000_000) {
  const clock = { t: start, now: () => clock.t, advance(seconds) { clock.t += seconds * 1000; } };
  return clock;
}

function stateOf({ tower, progression, inventory, equipment, shadows, expedition, modes }) {
  return { tower, progression, inventory, equipment, shadows, expedition, modes };
}

/** Trạng thái có Nguyên soái + vài quân, đã vượt tầng 1..3, có đồ trong túi. */
function armyEnv({ rng = () => 0 } = {}) {
  const env = makeGame();
  const clock = fakeClock();
  env.game.shadows = new ShadowSystem({ rng });
  env.game.expedition = new ExpeditionSystem(env.game.shadows, { rng, now: clock.now });
  env.game.tower.highestCleared = 3;
  env.game.tower.highestUnlocked = 4;
  env.game.uiLayer = { appendChild() {} };
  env.clock = clock;
  return env;
}

test('Cấp bậc: đúng 7 bậc theo thứ tự, hệ số tăng dần, đặc quyền chỉ từ Nguyên soái', () => {
  assert.deepEqual(
    Object.values(SHADOW_RANKS).map((r) => r.name),
    ['Thường', 'Tinh anh', 'Hiệp sĩ', 'Hiệp sĩ tinh anh', 'Tướng', 'Nguyên soái', 'Đại nguyên soái'],
  );
  const multipliers = Object.values(SHADOW_RANKS).map((r) => r.multiplier);
  assert.deepEqual([...multipliers].sort((a, b) => a - b), multipliers);
  for (const [id, rank] of Object.entries(SHADOW_RANKS)) {
    const privileged = id === 'marshal' || id === 'grand_marshal';
    assert.equal(Boolean(rank.canEquip), privileged, `${id} canEquip`);
    assert.equal(Boolean(rank.canUseBooks), privileged, `${id} canUseBooks`);
    assert.equal((rank.commandSize ?? 0) > 0, privileged, `${id} commandSize`);
  }
  assert.ok(SHADOW_RANKS.grand_marshal.commandSize > SHADOW_RANKS.marshal.commandSize);
  // Mỗi cấp bậc đều thu phục được từ ít nhất một loại quái / boss
  const reachable = new Set();
  for (const source of Object.values(SHADOW_SOURCES)) {
    if (source.rankRoll) Object.keys(source.rankRoll).forEach((r) => reachable.add(r));
    else reachable.add(source.rank);
  }
  assert.deepEqual([...reachable].sort(), Object.keys(SHADOW_RANKS).sort());
  // Bậc hiếm (Tướng trở lên) chỉ rơi ra từ boss
  const rare = ['general', 'marshal', 'grand_marshal'];
  for (const [id, source] of Object.entries(SHADOW_SOURCES)) {
    if (!source.rankRoll) assert.ok(!rare.includes(source.rank), `${id}: quái thường không ra bậc hiếm`);
    else for (const r of Object.keys(source.rankRoll)) assert.ok(rare.includes(r), `${id}: bậc rơi từ boss`);
  }
});

test('Arise boss: boss gục để lại xác lâu hơn, thu phục ra bậc hiếm', () => {
  const { env, scene } = ariseSetup({ rng: () => 0 });
  scene.enter({ floor: 5 });
  scene.state = 'playing';
  scene.player.mp = 80;
  const { boss } = scene;
  assert.ok(boss && boss.isBoss);
  boss.invincibleTime = 0;
  scene.combat.dealDamage(scene.player, boss, { multiplier: 10000 });
  assert.ok(boss.isDead);
  const corpse = scene.corpses.find((c) => c.sourceId === 'frost_bear');
  assert.ok(corpse, 'boss để lại xác bóng');
  assert.ok(corpse.life > CORPSE_LIFETIME, 'xác boss tồn tại lâu hơn quái thường');

  corpse.x = scene.player.x + 20;
  corpse.y = scene.player.y;
  env.pressed.add('KeyR');
  scene.update(DT);
  const record = env.game.shadows.army[0];
  assert.equal(record.sourceId, 'frost_bear');
  assert.equal(env.game.shadows.getRank(record).name, 'Tướng', 'rng = 0 rơi bậc đầu bảng rankRoll');
  assert.equal(env.game.shadows.getCombatStats(record).rankName, 'Tướng');
});

test('Kho và đội hình: kho chứa nhiều, đội hình tối đa 3, quân thừa nằm trong kho', () => {
  const shadows = new ShadowSystem();
  const records = [];
  for (let i = 0; i < 5; i += 1) records.push(shadows.recruit(GOBLIN_CORPSE));
  assert.equal(shadows.size, 5);
  assert.deepEqual(shadows.squad, records.slice(0, 3).map((r) => r.id));
  assert.equal(shadows.addToSquad(records[3].id), false, 'đội đầy');
  assert.equal(shadows.removeFromSquad(records[0].id), true);
  assert.equal(shadows.addToSquad(records[3].id), true);
  assert.equal(shadows.addToSquad(records[3].id), false, 'đã trong đội');
  assert.equal(shadows.getSquad().length, 3);
  assert.equal(shadows.addToSquad('khong-co'), false);
  // Giải tán quân trong đội thì đội hình cũng bỏ id đó
  shadows.dismiss(records[1].id);
  assert.ok(!shadows.squad.includes(records[1].id));
});

test('Kho: kho đầy từ chối thu nạp; quân đang viễn chinh không ra trận, không giải tán được', () => {
  const shadows = new ShadowSystem({ storageSize: 2 });
  const a = shadows.recruit(GOBLIN_CORPSE);
  shadows.recruit(GOBLIN_CORPSE);
  assert.equal(shadows.recruit(GOBLIN_CORPSE), null);
  shadows.lock([a.id]);
  assert.ok(!shadows.isInSquad(a.id), 'rời đội hình khi bị khóa');
  assert.equal(shadows.getSquad().length, 1);
  assert.equal(shadows.dismiss(a.id), false);
  assert.equal(shadows.addToSquad(a.id), false);
  shadows.unlock([a.id]);
  assert.equal(shadows.addToSquad(a.id), true);
});

test('BattleScene: chỉ quân trong đội hình ra trận; Arise khi đội đầy thì cất vào kho', () => {
  const { env, scene } = ariseSetup({ rng: () => 0 });
  const { shadows } = env.game;
  for (let i = 0; i < 3; i += 1) shadows.recruit(GOBLIN_CORPSE); // đội đầy
  shadows.recruit(GOBLIN_CORPSE); // quân thứ 4 nằm kho
  scene.enter({ floor: 1 });
  assert.equal(scene.shadows.length, 3);
  scene.state = 'playing';
  scene.encounter.queue.length = 0;
  scene.player.mp = 50;
  killGoblinNearPlayer(scene);
  env.pressed.add('KeyR');
  scene.update(DT);
  assert.equal(shadows.size, 5, 'thu phục thêm vào kho');
  assert.equal(scene.shadows.length, 3, 'không thêm vào trận khi đội đầy');
  assert.equal(shadows.squad.length, 3);
});

test('EXP và sách: quân thường không dùng được sách; Nguyên soái dùng được và vượt cấp chủ tới trần', () => {
  const shadows = new ShadowSystem();
  shadows.addBooks({ small: 3, large: 1, khong_co: 5 });
  assert.deepEqual(shadows.books, { small: 3, medium: 0, large: 1 });
  const normal = shadows.recruit(GOBLIN_CORPSE);
  const marshal = shadows.recruit(ORC_WARLORD);

  assert.deepEqual(shadows.useBook(normal.id, 'small', 10), { ok: false, reason: 'rank' });
  assert.equal(shadows.books.small, 3, 'không tốn sách khi từ chối');
  assert.deepEqual(shadows.useBook(marshal.id, 'medium', 10), { ok: false, reason: 'empty' });
  assert.deepEqual(shadows.useBook(marshal.id, 'khong_co', 10), { ok: false, reason: 'invalid' });

  const need = shadows.expToNext(1);
  assert.ok(SHADOW_EXP_BOOKS.large.exp > need);
  const result = shadows.useBook(marshal.id, 'large', 2);
  assert.equal(result.ok, true);
  assert.ok(result.levelsGained >= 1);
  // Cấp chủ nhân 2, Nguyên soái được +2 => trần 4, không bao giờ vượt
  for (let i = 0; i < 3; i += 1) shadows.addExp(marshal.id, 100000, 2);
  assert.equal(marshal.level, 4);
  assert.equal(marshal.exp, 0);
  assert.deepEqual(shadows.useBook(marshal.id, 'small', 2), { ok: false, reason: 'cap' });
  assert.equal(shadows.books.small, 3);
  // Quân cấp thấp (không đặc quyền) bị chặn ở cấp chủ nhân khi nhận EXP
  shadows.addExp(normal.id, 100000, 2);
  assert.equal(normal.level, 2);
});

test('Trang bị: chỉ Nguyên soái trở lên mặc được; một món một chủ; chỉ số cộng vào', () => {
  const env = armyEnv();
  const { shadows, inventory, equipment } = env.game;
  const normal = shadows.recruit(GOBLIN_CORPSE);
  const marshal = shadows.recruit(ORC_WARLORD);
  const grand = shadows.recruit(SOVEREIGN);
  ['ironfang_blade', 'leather_armor', 'warden_helm'].forEach((id) => inventory.add(id));
  const ctx = { inventory, equipment };

  assert.deepEqual(shadows.equipGear(normal.id, 'leather_armor', ctx), { ok: false, reason: 'rank' });
  assert.deepEqual(shadows.equipGear(marshal.id, 'shade_ring', ctx), { ok: false, reason: 'missing' });
  assert.deepEqual(shadows.equipGear(marshal.id, 'khong_co', ctx), { ok: false, reason: 'invalid' });

  const before = shadows.getCombatStats(marshal);
  assert.equal(shadows.equipGear(marshal.id, 'ironfang_blade', ctx).ok, true);
  const after = shadows.getCombatStats(marshal);
  assert.equal(after.atk, before.atk + 8);
  assert.ok(after.crit > before.crit);
  assert.equal(shadows.getGearOwner('ironfang_blade').id, marshal.id);

  // Một món một chủ; người chơi đang mặc cũng chặn
  assert.deepEqual(shadows.equipGear(grand.id, 'ironfang_blade', ctx), { ok: false, reason: 'taken' });
  equipment.equip('leather_armor');
  assert.deepEqual(shadows.equipGear(grand.id, 'leather_armor', ctx), { ok: false, reason: 'player' });

  // Thay món cùng ô; tháo đồ
  inventory.add('monarch_dagger');
  assert.equal(shadows.equipGear(marshal.id, 'monarch_dagger', ctx).ok, true);
  assert.equal(marshal.gear.weapon, 'monarch_dagger');
  assert.equal(shadows.getGearOwner('ironfang_blade'), null);
  assert.equal(shadows.unequipGear(marshal.id, 'weapon'), true);
  assert.equal(shadows.unequipGear(marshal.id, 'weapon'), false);
  assert.deepEqual(marshal.gear, {});
});

test('Trang bị: giải tán trả đồ; tải save làm sạch đồ trùng / không có trong túi / sai cấp bậc', () => {
  const env = armyEnv();
  const { shadows, inventory, equipment } = env.game;
  const marshal = shadows.recruit(ORC_WARLORD);
  inventory.add('ironfang_blade');
  shadows.equipGear(marshal.id, 'ironfang_blade', { inventory, equipment });
  shadows.dismiss(marshal.id);
  assert.equal(shadows.getGearOwner('ironfang_blade'), null);

  const dirty = ShadowSystem.fromData({
    army: [
      { id: 'shadow-1', sourceId: 'orc_warlord', rank: 'marshal', base: {}, gear: { weapon: 'ironfang_blade', armor: 'khong_co', helmet: 'ironfang_blade' } },
      { id: 'shadow-2', sourceId: 'shadow_sovereign', rank: 'grand_marshal', base: {}, gear: { weapon: 'ironfang_blade', accessory: 'shade_ring', armor: 'leather_armor' } },
      { id: 'shadow-3', sourceId: 'goblin', base: {}, gear: { armor: 'warden_helm' } },
    ],
  });
  const inv = new InventorySystem();
  inv.add('ironfang_blade');
  inv.add('leather_armor');
  const eq = new EquipmentSystem(inv);
  eq.equip('leather_armor'); // Người chơi mặc: được ưu tiên
  dirty.reconcileGear({ inventory: inv, equipment: eq });
  assert.deepEqual(dirty.army[0].gear, { weapon: 'ironfang_blade' }, 'sai ô và đồ lạ bị gỡ');
  assert.deepEqual(dirty.army[1].gear, {}, 'đồ trùng, không có trong túi, người chơi đang mặc');
  assert.deepEqual(dirty.army[2].gear, {}, 'quân thường không mang đồ');
});

test('Viễn chinh: điều kiện xuất quân (chỉ huy, số quân, tầng đã qua, đang bận)', () => {
  const env = armyEnv();
  const { shadows, expedition, tower } = env.game;
  const goblin = shadows.recruit(GOBLIN_CORPSE);
  const marshal = shadows.recruit(ORC_WARLORD);
  const grand = shadows.recruit(SOVEREIGN);
  const fillers = Array.from({ length: 6 }, () => shadows.recruit(GOBLIN_CORPSE).id);

  assert.deepEqual(expedition.validate(1, goblin.id, [], tower), { ok: false, reason: 'commander' });
  assert.deepEqual(expedition.validate(1, 'khong-co', [], tower), { ok: false, reason: 'commander' });
  assert.deepEqual(expedition.validate(4, marshal.id, [], tower), { ok: false, reason: 'floor' }, 'chưa qua tầng 4');
  assert.deepEqual(expedition.validate(99, marshal.id, [], tower), { ok: false, reason: 'floor' });
  // Nguyên soái dẫn tối đa 3, Đại nguyên soái tối đa 5
  assert.deepEqual(expedition.validate(1, marshal.id, fillers.slice(0, 4), tower), { ok: false, reason: 'members' });
  assert.deepEqual(expedition.validate(1, marshal.id, [fillers[0], fillers[0]], tower), { ok: false, reason: 'members' });
  assert.deepEqual(expedition.validate(1, marshal.id, [marshal.id], tower), { ok: false, reason: 'members' });
  assert.deepEqual(expedition.validate(1, marshal.id, ['khong-co'], tower), { ok: false, reason: 'members' });
  assert.equal(expedition.validate(1, marshal.id, fillers.slice(0, 3), tower).ok, true);
  assert.equal(expedition.validate(1, grand.id, fillers.slice(0, 5), tower).ok, true);
  assert.equal(expedition.validate(1, marshal.id, [], tower).ok, true, 'đi một mình cũng được');

  assert.equal(expedition.dispatch(1, marshal.id, fillers.slice(0, 2), tower).ok, true);
  assert.deepEqual(expedition.validate(1, grand.id, [], tower), { ok: false, reason: 'active' });
  assert.deepEqual(expedition.dispatch(1, grand.id, [], tower), { ok: false, reason: 'active' });
});

test('Viễn chinh: xuất quân khóa quân, đếm giờ thật, nhận thưởng khi xong rồi trả quân về đội hình', () => {
  const env = armyEnv({ rng: () => 0 });
  const { shadows, expedition, tower, progression } = env.game;
  const marshal = shadows.recruit(ORC_WARLORD); // vào đội hình
  const a = shadows.recruit(GOBLIN_CORPSE);
  shadows.recruit(GOBLIN_CORPSE);
  assert.equal(shadows.squad.length, 3);

  assert.equal(expedition.dispatch(2, marshal.id, [a.id], tower).ok, true);
  assert.equal(shadows.isBusy(marshal.id) && shadows.isBusy(a.id), true);
  assert.equal(shadows.squad.length, 1, 'quân đi viễn chinh rời đội hình');
  assert.equal(shadows.getSquad().length, 1);

  const duration = EXPEDITION.baseDuration + EXPEDITION.durationPerFloor * 2;
  assert.equal(expedition.getStatus().remaining, duration);
  assert.equal(expedition.claim({ progression }), null, 'chưa xong thì chưa nhận được');
  env.clock.advance(duration - 1);
  assert.equal(expedition.getStatus().ready, false);
  env.clock.advance(2);
  assert.equal(expedition.getStatus().ready, true);

  progression.level = 5; // Quân thường chỉ nhận EXP khi chưa chạm trần cấp chủ nhân
  const goldBefore = progression.gold;
  const result = expedition.claim({ progression });
  const floor = TOWER_FLOORS[1];
  assert.equal(result.success, true);
  assert.equal(result.gold, Math.round(floor.goldReward * EXPEDITION.goldRatio));
  assert.equal(progression.gold, goldBefore + result.gold);
  assert.equal(result.exp, Math.round(floor.expReward * EXPEDITION.expRatio));
  assert.equal(result.books.small, 1);
  assert.equal(shadows.books.small, 1);
  assert.equal(progression.exp, 0, 'nhân vật chính không nhận EXP vì không có mặt');
  assert.ok(marshal.level >= 1 && a.exp + a.level > 1, 'quân tham gia nhận EXP');

  assert.equal(expedition.getStatus(), null);
  assert.equal(shadows.isBusy(marshal.id), false);
  assert.equal(shadows.isInSquad(marshal.id), true, 'về lại đội hình');
  assert.equal(expedition.claim({ progression }), null, 'không nhận hai lần');
});

test('Viễn chinh: thất bại không có thưởng nhưng quân vẫn về an toàn', () => {
  const env = armyEnv({ rng: () => 0.9999 });
  const { shadows, expedition, tower, progression } = env.game;
  const marshal = shadows.recruit(ORC_WARLORD);
  expedition.dispatch(3, marshal.id, [], tower);
  env.clock.advance(10_000);
  const result = expedition.claim({ progression });
  assert.equal(result.success, false);
  assert.equal(result.gold, 0);
  assert.deepEqual(result.books, {});
  assert.equal(progression.gold, 0);
  assert.equal(marshal.exp, 0);
  assert.equal(shadows.size, 1);
  assert.equal(shadows.isBusy(marshal.id), false);
});

test('Viễn chinh: tỉ lệ thắng tăng theo sức mạnh quân và giảm theo độ khó tầng', () => {
  const env = armyEnv();
  const { shadows, expedition } = env.game;
  const marshal = shadows.recruit(ORC_WARLORD);
  const grunt = shadows.recruit(GOBLIN_CORPSE);
  const alone = expedition.getChance(1, [marshal.id]);
  const withGrunt = expedition.getChance(1, [marshal.id, grunt.id]);
  assert.ok(withGrunt > alone);
  assert.ok(expedition.getChance(1, [marshal.id]) >= expedition.getChance(3, [marshal.id]));
  assert.ok(expedition.getRequirement(10) > expedition.getRequirement(5));
  assert.ok(expedition.getRequirement(5) > expedition.getRequirement(1));
  for (let floor = 1; floor <= 10; floor += 1) {
    const chance = expedition.getChance(floor, [marshal.id]);
    assert.ok(chance >= EXPEDITION.chanceMin && chance <= EXPEDITION.chanceMax);
  }
  assert.equal(expedition.getChance(1, []), EXPEDITION.chanceBase > EXPEDITION.chanceMin ? EXPEDITION.chanceBase : EXPEDITION.chanceMin);
  // Trang bị làm tăng sức mạnh
  env.game.inventory.add('monarch_dagger');
  const base = expedition.getPartyPower([marshal.id]);
  shadows.equipGear(marshal.id, 'monarch_dagger', { inventory: env.game.inventory, equipment: env.game.equipment });
  assert.ok(expedition.getPartyPower([marshal.id]) > base);
});

test('Viễn chinh: lưu rồi tải tiếp tục đúng giờ; dữ liệu hỏng thì bỏ, không phạt', () => {
  const env = armyEnv();
  const { shadows, expedition, tower } = env.game;
  const marshal = shadows.recruit(ORC_WARLORD);
  const grunt = shadows.recruit(GOBLIN_CORPSE);
  expedition.dispatch(1, marshal.id, [grunt.id], tower);
  env.clock.advance(30);

  const data = JSON.parse(JSON.stringify({ shadows: shadows.toData(), expedition: expedition.toData() }));
  const loadedShadows = ShadowSystem.fromData(data.shadows);
  const loaded = ExpeditionSystem.fromData(data.expedition, loadedShadows, { now: env.clock.now });
  assert.equal(loaded.getStatus().remaining, expedition.getStatus().remaining);
  assert.equal(loadedShadows.isBusy(marshal.id), true, 'khóa lại quân sau khi tải');
  assert.equal(loadedShadows.getSquad().length, 0);

  // Đồng hồ máy bị lùi: giờ bắt đầu ở tương lai bị kéo về hiện tại, không đếm sai thành vô tận
  const future = ExpeditionSystem.fromData(
    { active: { ...data.expedition.active, startedAt: env.clock.t + 10_000_000 } },
    ShadowSystem.fromData(data.shadows),
    { now: env.clock.now },
  );
  assert.equal(future.getStatus().remaining, future.active.duration);

  const bad = [
    { active: { ...data.expedition.active, commanderId: 'khong-co' } },
    { active: { ...data.expedition.active, floor: 101 } },
    { active: { ...data.expedition.active, commanderId: grunt.id } }, // quân thường không chỉ huy được
    { active: 'rac' },
    {},
  ];
  for (const entry of bad) {
    const fresh = ShadowSystem.fromData(data.shadows);
    const result = ExpeditionSystem.fromData(entry, fresh, { now: env.clock.now });
    assert.equal(result.active, null);
    assert.equal(fresh.busy.size, 0);
  }
  assert.throws(() => ExpeditionSystem.fromData(null, shadows));
});

test('Save v3: khứ hồi giữ kho, đội hình, sách, EXP, trang bị quân bóng và viễn chinh', () => {
  const env = armyEnv();
  const { shadows, expedition, tower, inventory, equipment } = env.game;
  const marshal = shadows.recruit(ORC_WARLORD);
  const grunt = shadows.recruit(GOBLIN_CORPSE);
  for (let i = 0; i < 4; i += 1) shadows.recruit(GOBLIN_CORPSE);
  inventory.add('ironfang_blade');
  shadows.equipGear(marshal.id, 'ironfang_blade', { inventory, equipment });
  shadows.addBooks({ small: 2, large: 1 });
  shadows.addExp(marshal.id, 20, 5);
  expedition.dispatch(1, marshal.id, [grunt.id], tower);

  const store = new Map();
  const saves = new SaveSystem({
    getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k),
  });
  assert.equal(saves.save(stateOf(env.game)), true);
  const { ok, state } = saves.load();
  assert.equal(ok, true);
  assert.equal(state.shadows.size, 6);
  assert.deepEqual(state.shadows.books, shadows.books);
  assert.equal(state.shadows.get(marshal.id).gear.weapon, 'ironfang_blade');
  assert.equal(state.shadows.get(marshal.id).exp, marshal.exp);
  assert.deepEqual(state.shadows.squad, shadows.squad);
  assert.equal(state.expedition.getStatus().commanderId, marshal.id);
  assert.equal(state.shadows.isBusy(grunt.id), true);
  assert.ok(JSON.parse(store.get(SAVE_KEY)).expedition);
});

test('Save v2 -> v3: quân cũ vào đội hình, sách 0, không có viễn chinh', () => {
  const env = armyEnv();
  const { shadows } = env.game;
  shadows.recruit(ORC_WARLORD);
  shadows.recruit(GOBLIN_CORPSE);
  const saves = new SaveSystem({ getItem: () => null, setItem() {}, removeItem() {} });
  const v3 = saves.serialize(stateOf(env.game));
  const v2 = {
    ...v3, version: 2,
    shadows: { army: v3.shadows.army.map(({ exp, gear, ...rest }) => rest) }, // định dạng v2: không exp / gear / squad / books
  };
  delete v2.expedition;
  const store = new Map([[SAVE_KEY, JSON.stringify(v2)]]);
  const { ok, state } = new SaveSystem({
    getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k),
  }).load();
  assert.equal(ok, true);
  assert.equal(state.shadows.size, 2);
  assert.equal(state.shadows.squad.length, 2);
  assert.deepEqual(state.shadows.books, { small: 0, medium: 0, large: 0 });
  assert.equal(state.expedition.active, null);
  assert.equal(state.shadows.army[0].exp, 0);
  assert.deepEqual(state.shadows.army[0].gear, {});
});

test('TowerSystem: thắng nhận sách EXP theo bảng tầng, thua không nhận; sách vào kho sau trận', () => {
  const tower = env2().game.tower;
  assert.deepEqual(tower.resolveBattle({ floor: 1, victory: true }).books, { small: 1 });
  assert.deepEqual(tower.resolveBattle({ floor: 1, victory: false }).books, {});
  assert.deepEqual(tower.resolveBattle({ floor: 5, victory: true }).books, { medium: 1 });
  const env = makeGame();
  const scene = new BattleScene(env.game);
  scene.enter({ floor: 1 });
  scene.state = 'victory';
  scene.stateTimer = 0;
  scene.encounter.queue.length = 0;
  scene.update(DT);
  assert.equal(env.game.shadows.books.small, 1);
  assert.deepEqual(env.changes[0].params.summary.books, { small: 1 });
});

function env2() {
  return makeGame();
}

test('ResultScene: hiển thị sách EXP nhận được', () => {
  installFakeDocument();
  const env = makeGame();
  env.game.uiLayer = { appendChild() {} };
  const summary = env.game.tower.resolveBattle({ floor: 5, victory: true });
  summary.levelUp = env.game.progression.applyRewards({ exp: summary.exp, gold: summary.gold });
  const scene = new ResultScene(env.game);
  scene.enter({ summary });
  assert.match(scene.panel.innerHTML, /Sách EXP vừa x1/);
});

test('ShadowSoldier: vẽ được ở mọi cấp bậc (vòng cấp bậc, vương miện)', () => {
  const shadows = new ShadowSystem();
  const ctx = fakeCtx();
  for (const sourceId of Object.keys(SHADOW_SOURCES)) {
    const record = shadows.recruit({ sourceId, name: sourceId, maxHp: 50, atk: 10, def: 2 });
    const soldier = new ShadowSoldier(shadows.getCombatStats(record), 100, 100);
    assert.doesNotThrow(() => soldier.render(ctx));
    assert.equal(soldier.rankTier, Object.keys(SHADOW_RANKS).indexOf(SHADOW_SOURCES[sourceId].rank));
  }
});

// ---- ShadowScene ----

function shadowSceneEnv() {
  installFakeDocument();
  const env = armyEnv({ rng: () => 0 });
  const scene = new ShadowScene(env.game);
  env.scene = scene;
  return env;
}

test('ShadowScene: liệt kê kho theo cấp bậc giảm dần, hiện đội hình và đặc quyền', () => {
  const env = shadowSceneEnv();
  const { shadows } = env.game;
  shadows.recruit(GOBLIN_CORPSE);
  shadows.recruit(SOVEREIGN);
  shadows.recruit({ sourceId: 'orc', name: 'Orc', maxHp: 110, atk: 24, def: 5 });
  env.scene.enter();
  const html = env.scene.panel.innerHTML;
  assert.match(html, /Kho quân bóng \(3\/30\)/);
  assert.ok(html.indexOf('Bóng Veyrath') < html.indexOf('Bóng Orc') && html.indexOf('Bóng Orc') < html.indexOf('Bóng Goblin'));
  assert.match(html, /Đại nguyên soái/);
  assert.equal(env.scene.selectedId, shadows.army[1].id, 'chọn sẵn quân cấp cao nhất');
  assert.match(html, /mang trang bị, dùng sách EXP, chỉ huy viễn chinh \(dẫn tối đa 5 quân\)/);
  assert.match(html, /Trang bị/);
  assert.match(html, /Sách kinh nghiệm/);
});

test('ShadowScene: hiện đủ 7 cấp bậc chia hai nhóm kèm số quân và quy tắc khi gục', () => {
  const env = shadowSceneEnv();
  env.game.shadows.recruit(GOBLIN_CORPSE);
  env.game.shadows.recruit(ORC_WARLORD);
  env.scene.enter();
  const html = env.scene.panel.innerHTML;
  assert.match(html, /<b>Lính<\/b> \(gục là bị loại khỏi kho\)/);
  assert.match(html, /<b>Cao cấp<\/b> \(gục vẫn ở kho để hồi phục\)/);
  for (const rank of Object.values(SHADOW_RANKS)) assert.ok(html.includes(`${rank.name} <b>`), `thiếu bậc ${rank.name}`);
  assert.match(html, /Thường <b>1<\/b>/);
  assert.match(html, /Nguyên soái <b>1<\/b>/);
});

test('ShadowScene: quân thường không có mục trang bị / sách, ghi rõ chưa có đặc quyền', () => {
  const env = shadowSceneEnv();
  env.game.shadows.recruit(GOBLIN_CORPSE);
  env.scene.enter();
  const html = env.scene.panel.innerHTML;
  assert.doesNotMatch(html, /Sách kinh nghiệm/);
  assert.doesNotMatch(html, /<h3>Trang bị<\/h3>/);
  assert.match(html, /chưa có \(Nguyên soái trở lên mới có\)/);
});

test('ShadowScene: vào / rút khỏi đội hình, đội đầy thì nút vào đội bị khóa, mỗi thao tác tự lưu', () => {
  const env = shadowSceneEnv();
  const { shadows } = env.game;
  const ids = Array.from({ length: 4 }, () => shadows.recruit(GOBLIN_CORPSE).id);
  env.scene.enter();
  env.scene.handleAction({ action: 'select', shadow: ids[3] });
  assert.match(env.scene.panel.innerHTML, /data-action="squad_add"[^>]*disabled/);
  const saves = env.saves.count;
  env.scene.handleAction({ action: 'squad_remove', shadow: ids[0] });
  assert.equal(shadows.squad.length, 2);
  assert.equal(env.saves.count, saves + 1);
  env.scene.handleAction({ action: 'squad_add', shadow: ids[3] });
  assert.ok(shadows.isInSquad(ids[3]));
  env.scene.handleAction({ action: 'squad_add', shadow: ids[0] });
  assert.match(env.scene.panel.innerHTML, /Đội quân bóng đã đầy/);
});

test('ShadowScene: giải tán cần bấm hai lần; chọn quân khác huỷ xác nhận', () => {
  const env = shadowSceneEnv();
  const { shadows } = env.game;
  const a = shadows.recruit(GOBLIN_CORPSE);
  const b = shadows.recruit(GOBLIN_CORPSE);
  env.scene.enter();
  env.scene.handleAction({ action: 'dismiss', shadow: a.id });
  assert.equal(shadows.size, 2);
  assert.match(env.scene.panel.innerHTML, /Bấm lần nữa/);
  env.scene.handleAction({ action: 'select', shadow: b.id });
  env.scene.handleAction({ action: 'dismiss', shadow: a.id });
  assert.equal(shadows.size, 2, 'xác nhận đã bị hủy');
  env.scene.handleAction({ action: 'dismiss', shadow: a.id });
  assert.equal(shadows.size, 1);
  assert.equal(shadows.get(a.id), null);
});

test('ShadowScene: Nguyên soái mặc đồ và dùng sách EXP qua giao diện', () => {
  const env = shadowSceneEnv();
  const { shadows, inventory } = env.game;
  const marshal = shadows.recruit(ORC_WARLORD);
  inventory.add('ironfang_blade');
  shadows.addBooks({ medium: 1 });
  env.scene.enter();
  assert.match(env.scene.panel.innerHTML, /Mặc Lưỡi Nanh Sắt/);

  env.scene.handleAction({ action: 'equip', item: 'ironfang_blade' });
  assert.equal(marshal.gear.weapon, 'ironfang_blade');
  assert.match(env.scene.panel.innerHTML, /data-action="unequip" data-slot="weapon"/);

  env.scene.handleAction({ action: 'book', book: 'medium' });
  assert.equal(shadows.books.medium, 0);
  assert.ok(marshal.level > 1 || marshal.exp > 0);
  env.scene.handleAction({ action: 'book', book: 'medium' });
  assert.match(env.scene.panel.innerHTML, /Hết sách/);

  env.scene.handleAction({ action: 'unequip', slot: 'weapon' });
  assert.deepEqual(marshal.gear, {});
});

test('ShadowScene: đồ quân bóng đang mang không mặc được ở màn Nhân vật', () => {
  installFakeDocument();
  const env = armyEnv();
  const { shadows, inventory, equipment } = env.game;
  const marshal = shadows.recruit(ORC_WARLORD);
  inventory.add('ironfang_blade');
  shadows.equipGear(marshal.id, 'ironfang_blade', { inventory, equipment });
  const scene = new InventoryScene(env.game);
  scene.enter();
  assert.match(scene.panel.innerHTML, /Bóng Tướng Orc Gruum đang mang/);
  scene.handleAction({ action: 'equip', item: 'ironfang_blade' });
  assert.equal(equipment.isEquipped('ironfang_blade'), false);
  scene.handleAction({ action: 'shadows' });
  assert.deepEqual(env.changes.at(-1), { name: 'shadows', params: undefined });
});

test('ShadowScene: viễn chinh qua giao diện - chọn chỉ huy, quân, tầng, xuất quân, đếm giờ, nhận thưởng', () => {
  const env = shadowSceneEnv();
  const { shadows, progression } = env.game;
  const marshal = shadows.recruit(ORC_WARLORD);
  const a = shadows.recruit(GOBLIN_CORPSE);
  env.scene.enter();
  let html = env.scene.panel.innerHTML;
  assert.match(html, /Viễn chinh/);
  assert.match(html, /data-action="commander"/);
  assert.doesNotMatch(html, /data-action="dispatch"/, 'chưa chọn chỉ huy thì chưa xuất quân được');

  env.scene.handleAction({ action: 'commander', shadow: marshal.id });
  env.scene.handleAction({ action: 'member', shadow: a.id });
  env.scene.handleAction({ action: 'floor', floor: '2' });
  html = env.scene.panel.innerHTML;
  assert.match(html, /Quân đi cùng \(1\/3\)/);
  assert.match(html, /Tầng 2: tỉ lệ thắng/);
  assert.match(html, /data-action="dispatch"/);

  env.scene.handleAction({ action: 'dispatch' });
  html = env.scene.panel.innerHTML;
  assert.match(html, /Viễn chinh đang diễn ra/);
  assert.match(html, /Còn 1:40/);
  assert.match(html, /data-action="claim" disabled/);
  assert.match(html, /<i class="mark busy">Viễn chinh<\/i>/);
  env.scene.handleAction({ action: 'dismiss', shadow: marshal.id });
  env.scene.handleAction({ action: 'dismiss', shadow: marshal.id });
  assert.equal(shadows.size, 2, 'đang viễn chinh thì không giải tán được');

  // Đồng hồ chạy: màn tự vẽ lại khi số giây đổi
  env.clock.advance(5);
  env.scene.update(DT);
  assert.match(env.scene.panel.innerHTML, /Còn 1:35/);
  env.clock.advance(1000);
  env.scene.update(DT);
  assert.match(env.scene.panel.innerHTML, /Đã về tới nơi/);

  env.scene.handleAction({ action: 'claim' });
  assert.match(env.scene.panel.innerHTML, /Thắng tầng 2!/);
  assert.ok(progression.gold > 0);
  assert.equal(env.game.expedition.active, null);
  assert.doesNotMatch(env.scene.panel.innerHTML, /Viễn chinh đang diễn ra/);
});

test('ShadowScene: chưa có chỉ huy thì chỉ hiện gợi ý; Esc / V về tháp; vẽ nền không lỗi', () => {
  const env = shadowSceneEnv();
  env.game.shadows.recruit(GOBLIN_CORPSE);
  env.scene.enter();
  assert.match(env.scene.panel.innerHTML, /Thu phục được Nguyên soái hoặc Đại nguyên soái/);
  assert.doesNotThrow(() => env.scene.render(fakeCtx()));
  env.game.width = 960;
  env.pressed.add('KeyV');
  env.game.input = { wasPressed: (c) => env.pressed.has(c) };
  env.scene.update(DT);
  assert.deepEqual(env.changes.at(-1), { name: 'tower', params: undefined });
  env.scene.exit();
  assert.equal(env.scene.panel, null);
});

test('ShadowScene: kho trống và chưa vượt tầng nào vẫn dựng được', () => {
  const env = shadowSceneEnv();
  env.game.tower.highestCleared = 0;
  env.scene.enter();
  assert.match(env.scene.panel.innerHTML, /Kho trống/);
  assert.equal(env.scene.selectedId, null);
  env.scene.handleAction({ action: 'squad_add', shadow: 'x' });
  env.scene.handleAction({ action: 'equip', item: 'ironfang_blade' });
});

// ---- Arise boss: bậc hiếm ngẫu nhiên, tối đa 3 lần thử ----

/** Trận tầng 5 đang chạy, boss đã gục, xác boss nằm cạnh người chơi, rng cố định theo dãy. */
function bossCorpseSetup(rolls) {
  const queue = [...rolls];
  const rng = () => (queue.length ? queue.shift() : 0.999);
  const { env, scene } = ariseSetup({ rng });
  scene.enter({ floor: 5 });
  scene.state = 'playing';
  scene.player.mp = 200;
  scene.boss.invincibleTime = 0;
  scene.combat.dealDamage(scene.player, scene.boss, { multiplier: 10000 });
  const corpse = scene.corpses.find((c) => c.sourceId === 'frost_bear');
  corpse.x = scene.player.x + 20;
  corpse.y = scene.player.y;
  return { env, scene, corpse };
}

function pressR(env, scene) {
  scene.player.mp = scene.player.stats.maxMp; // Đủ MP cho mỗi lần thử
  env.pressed.add('KeyR');
  scene.update(DT);
  env.pressed.clear();
  scene.player.cooldowns = {}; // Bỏ hồi chiêu để thử liên tiếp trong test
}

test('Arise boss: thất bại còn lượt thử thì giữ xác; hết 3 lần mới mất, mỗi lần tốn MP', () => {
  const { env, scene, corpse } = bossCorpseSetup([0.99, 0.99, 0.99]);
  pressR(env, scene);
  assert.equal(corpse.consumed, false);
  assert.equal(corpse.attempt, 1);
  assert.equal(env.game.shadows.size, 0);
  assert.ok(scene.player.mp <= scene.player.stats.maxMp - 24, 'mỗi lần thử tốn MP');
  pressR(env, scene);
  assert.equal(corpse.consumed, false);
  assert.equal(corpse.attempt, 2);
  pressR(env, scene);
  assert.equal(corpse.attempt, 3);
  assert.equal(env.game.shadows.size, 0);
  scene.update(DT);
  assert.equal(scene.corpses.length, 0, 'hết lượt thử thì xác tan biến');
});

test('Arise boss: thử lần hai thành công ngay -> quân bóng, xác biến mất, không thử tiếp', () => {
  // Lần 1: 0.99 > 0.35 thất bại; lần 2: 0.1 < 0.45 thành công; rankRoll: 0.5*100=50 -> Tướng (65) 
  const { env, scene, corpse } = bossCorpseSetup([0.99, 0.1, 0.5]);
  pressR(env, scene);
  assert.equal(env.game.shadows.size, 0);
  pressR(env, scene);
  assert.equal(env.game.shadows.size, 1);
  assert.equal(corpse.consumed, true);
  assert.equal(env.game.shadows.army[0].rank, 'general');
});

test('Arise boss: bậc hiếm rơi theo trọng số của từng boss (boss cao tầng dễ ra bậc cao hơn)', () => {
  const shadows = new ShadowSystem({ rng: () => 0 });
  const pick = (id, r) => { shadows.rng = () => r; return shadows.rollRank(id); };
  // Gruum: Tướng 65 / Nguyên soái 30 / Đại nguyên soái 5
  assert.equal(pick('orc_warlord', 0), 'general');
  assert.equal(pick('orc_warlord', 0.64), 'general');
  assert.equal(pick('orc_warlord', 0.66), 'marshal');
  assert.equal(pick('orc_warlord', 0.94), 'marshal');
  assert.equal(pick('orc_warlord', 0.96), 'grand_marshal');
  assert.equal(pick('orc_warlord', 0.9999), 'grand_marshal');
  // Veyrath: Tướng 30 / Nguyên soái 45 / Đại nguyên soái 25
  assert.equal(pick('shadow_sovereign', 0.29), 'general');
  assert.equal(pick('shadow_sovereign', 0.31), 'marshal');
  assert.equal(pick('shadow_sovereign', 0.76), 'grand_marshal');
  // Quái thường: cấp cố định
  assert.equal(pick('goblin', 0.99), 'normal');
  assert.equal(pick('shadow_knight', 0), 'elite_knight');

  // Thống kê: tần suất sát trọng số (rng đều)
  let seed = 12345;
  shadows.rng = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const counts = { general: 0, marshal: 0, grand_marshal: 0 };
  for (let i = 0; i < 20000; i += 1) counts[shadows.rollRank('shadow_sovereign')] += 1;
  assert.ok(Math.abs(counts.grand_marshal / 20000 - 0.25) < 0.02);
  assert.ok(Math.abs(counts.general / 20000 - 0.3) < 0.02);
});

test('Arise boss: tỉ lệ tăng sau mỗi lần thất bại, tổng xác suất thu phục được đủ cân bằng', () => {
  const shadows = new ShadowSystem();
  for (const id of ['orc_warlord', 'shadow_sovereign']) {
    const attempts = shadows.getAriseAttempts(id);
    assert.equal(attempts, 3);
    const chances = Array.from({ length: attempts }, (_, k) => shadows.getAriseChance(id, k));
    assert.ok(chances[0] < chances[1] && chances[1] < chances[2], `${id}: tăng dần`);
    assert.ok(chances.every((c) => c > 0 && c <= 0.95));
    const failAll = chances.reduce((p, c) => p * (1 - c), 1);
    assert.ok(failAll > 0.1 && failAll < 0.4, `${id}: tổng thất bại ${failAll.toFixed(2)} nằm trong khoảng hợp lý`);
  }
  assert.ok(shadows.getAriseChance('shadow_sovereign') < shadows.getAriseChance('orc_warlord'), 'boss sâu khó hơn');
  assert.equal(shadows.getAriseChance('orc_warlord', 9), 0.95, 'trần 95%');
  assert.equal(shadows.getAriseChance('goblin', 5), 0.7, 'quái thường không cộng thêm');
  // Quái thường chỉ một lần thử
  for (const id of ['goblin', 'wolf', 'skeleton', 'orc', 'shadow_knight']) assert.equal(shadows.getAriseAttempts(id), 1);
  assert.equal(shadows.getAriseAttempts('khong_co'), 0);
});

test('Arise quái thường: thất bại là mất xác ngay (một lần thử)', () => {
  const { env, scene } = ariseSetup({ rng: () => 0.999 });
  const monster = killGoblinNearPlayer(scene);
  const corpse = scene.corpses[0];
  env.pressed.add('KeyR');
  scene.update(DT);
  assert.equal(corpse.consumed, true);
  assert.equal(monster.isDead, true);
});

test('Arise boss: thất bại trong lúc chờ sau chiến thắng thì gia hạn thời gian chờ để thử tiếp', () => {
  const { env, scene, corpse } = bossCorpseSetup([0.99]);
  scene.update(DT); // boss gục -> thắng
  assert.equal(scene.state, 'victory');
  scene.stateTimer = 1;
  pressR(env, scene);
  assert.equal(corpse.consumed, false);
  assert.ok(scene.stateTimer > 4, 'được chờ thêm để thử lần sau');
});

/** Chạy trận thêm `seconds` giây (không bấm phím). */
function runFor(scene, seconds) {
  for (let t = 0; t < seconds; t += DT) scene.update(DT);
}

test('Chờ Arise boss: boss còn lượt thử thì không sang màn kết quả, xác không tự tan', () => {
  const { scene, corpse } = bossCorpseSetup([]);
  scene.update(DT);
  assert.equal(scene.state, 'victory');
  runFor(scene, 40); // lâu hơn xác thường (7 s), xác boss (12 s) và thời gian chờ mặc định (4.5 s)
  assert.equal(scene.finished, false, 'vẫn đang chờ Arise');
  assert.equal(scene.corpses.includes(corpse), true, 'xác boss không tự tan');
  assert.match(scene.ariseWaitMessage(), /lần 1\/3/);
});

test('Chờ Arise boss: thất bại 3 lần thì mới sang màn kết quả', () => {
  const { env, scene, corpse } = bossCorpseSetup([0.99, 0.99, 0.99]);
  scene.update(DT);
  pressR(env, scene);
  pressR(env, scene);
  runFor(scene, 10);
  assert.equal(scene.finished, false, 'mới thất bại 2 lần, còn lượt cuối');
  assert.match(scene.ariseWaitMessage(), /lần 3\/3/);
  pressR(env, scene);
  assert.equal(corpse.consumed, true);
  runFor(scene, 2);
  assert.equal(scene.finished, true, 'hết lượt thử thì sang kết quả');
});

test('Chờ Arise boss: thu phục thành công thì sang màn kết quả ngay sau đó', () => {
  const { env, scene } = bossCorpseSetup([0]);
  scene.update(DT);
  runFor(scene, 10);
  assert.equal(scene.finished, false);
  pressR(env, scene);
  assert.equal(env.game.shadows.army.length, 1);
  runFor(scene, 2);
  assert.equal(scene.finished, true);
});

test('Chờ Arise boss: Enter hoặc Esc bỏ qua lượt chờ nhưng vẫn nhận thưởng', () => {
  for (const key of ['Enter', 'Escape']) {
    const { env, scene } = bossCorpseSetup([]);
    scene.update(DT);
    runFor(scene, 5);
    assert.equal(scene.finished, false);
    env.pressed.add(key);
    scene.update(DT);
    env.pressed.clear();
    assert.equal(scene.finished, true, `${key} bỏ qua`);
    assert.equal(env.game.tower.highestCleared >= 5, true, 'vẫn tính là thắng tầng 5');
  }
});

test('Chờ Arise boss: không chờ khi chưa mở kỹ năng Arise hoặc kho quân bóng đã đầy', () => {
  const locked = ariseSetup({ rng: () => 0, unlock: false });
  locked.scene.enter({ floor: 5 });
  locked.scene.state = 'playing';
  locked.scene.boss.invincibleTime = 0;
  locked.scene.combat.dealDamage(locked.scene.player, locked.scene.boss, { multiplier: 10000 });
  locked.scene.update(DT);
  assert.equal(locked.scene.holdingForBossArise(), false);
  runFor(locked.scene, 2);
  assert.equal(locked.scene.finished, true, 'chưa có Arise thì kết thúc như cũ');

  const { env, scene } = bossCorpseSetup([]);
  while (env.game.shadows.hasRoom) env.game.shadows.recruit(GOBLIN_CORPSE);
  scene.update(DT);
  assert.equal(scene.holdingForBossArise(), false, 'kho đầy thì không chờ');
});

test('Record: cấp bậc rơi được lưu theo từng quân; chỉ số theo bậc; save cũ thiếu rank dùng bậc mặc định', () => {
  const shadows = new ShadowSystem();
  const low = shadows.recruit({ ...ORC_WARLORD, rank: 'general' });
  const high = shadows.recruit({ ...ORC_WARLORD, rank: 'grand_marshal' });
  assert.equal(shadows.getRank(low).name, 'Tướng');
  assert.equal(shadows.getRank(high).name, 'Đại nguyên soái');
  assert.ok(high.base.maxHp > low.base.maxHp, 'bậc cao hơn mạnh hơn');
  assert.equal(shadows.recruit({ ...ORC_WARLORD, rank: 'khong_co' }).rank, 'general', 'bậc lạ rơi về mặc định');
  const loaded = ShadowSystem.fromData(JSON.parse(JSON.stringify(shadows.toData())));
  assert.deepEqual(loaded.army.map((r) => loaded.getRankId(r)), ['general', 'grand_marshal', 'general']);
  const legacy = ShadowSystem.fromData({ army: [{ id: 'shadow-1', sourceId: 'goblin', base: {} }, { id: 'shadow-2', sourceId: 'goblin', rank: 'rac', base: {} }] });
  assert.deepEqual(legacy.army.map((r) => r.rank), ['normal', 'normal']);
});

test('Save v3 -> hiện tại: quân cũ giữ đúng cấp bậc của bảng cũ (Gruum Nguyên soái, Veyrath Đại nguyên soái)', () => {
  const env = armyEnv();
  env.game.shadows.recruit(ORC_WARLORD);
  env.game.shadows.recruit(SOVEREIGN);
  env.game.shadows.recruit({ sourceId: 'shadow_knight', name: 'Hiệp sĩ bóng', maxHp: 125, atk: 24, def: 7 });
  const saves = new SaveSystem({ getItem: () => null, setItem() {}, removeItem() {} });
  const v4 = saves.serialize(stateOf(env.game));
  const v3 = { ...v4, version: 3, shadows: { ...v4.shadows, army: v4.shadows.army.map(({ rank, ...rest }) => rest) } };
  const store = new Map([[SAVE_KEY, JSON.stringify(v3)]]);
  const { ok, state } = new SaveSystem({
    getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k),
  }).load();
  assert.equal(ok, true);
  assert.deepEqual(state.shadows.army.map((r) => state.shadows.getRankId(r)), ['marshal', 'grand_marshal', 'general']);
});

// ---- Quân bóng gục và Arise thế chỗ ----

/** Quân bóng đang chiến đấu bị hạ ngay bằng một đòn của quái. */
function killSoldier(scene, soldier) {
  scene.combat.dealDamage(new Monster('goblin', 1, 800, 100), soldier, { multiplier: 1000 });
  assert.ok(soldier.isDead);
}

test('Quân bóng gục: bậc thấp bị loại khỏi kho, Tướng trở lên vẫn ở trong kho', () => {
  const shadows = new ShadowSystem();
  const goblin = shadows.recruit(GOBLIN_CORPSE, 99);
  const general = shadows.recruit({ ...ORC_WARLORD, rank: 'general' }, 99);
  const marshal = shadows.recruit(ORC_WARLORD, 99);
  const grand = shadows.recruit(SOVEREIGN, 99);
  assert.equal(shadows.handleDeath(goblin.id), 'lost');
  assert.equal(shadows.get(goblin.id), null);
  for (const record of [general, marshal, grand]) {
    assert.equal(shadows.handleDeath(record.id), 'kept');
    assert.ok(shadows.get(record.id), 'vẫn ở trong kho');
  }
  assert.equal(shadows.handleDeath('khong-co'), null);
});

test('Arise khi trong đội có lính gục: lính thường gục nhường chỗ, quân mới ra trận', () => {
  const { env, scene } = ariseSetup({ rng: () => 0 });
  env.game.shadows.recruit(GOBLIN_CORPSE);
  scene.exit();
  scene.enter({ floor: 1 });
  scene.state = 'playing';
  scene.encounter.queue.length = 0;
  scene.player.mp = 50;
  killSoldier(scene, scene.shadows[0]);
  assert.equal(env.game.shadows.size, 0);
  killGoblinNearPlayer(scene);
  env.pressed.add('KeyR');
  scene.update(DT);
  assert.equal(env.game.shadows.size, 1);
  assert.equal(scene.shadows.filter((s) => !s.isDead).length, 1, 'quân mới xuất hiện đánh');
});

test('Arise khi đội đầy ô Tướng: quân mới thế chỗ Tướng đã gục, Tướng cũ về kho', () => {
  const { env, scene } = ariseSetup({ rng: () => 0 });
  const old = env.game.shadows.recruit({ ...ORC_WARLORD, rank: 'general' }); // cấp 1: chỉ 1 ô Tướng
  scene.exit();
  scene.enter({ floor: 1 });
  scene.state = 'playing';
  scene.encounter.queue.length = 0;
  scene.player.mp = 50;
  killSoldier(scene, scene.shadows[0]);
  assert.deepEqual(scene.fallen, [old.id]);
  assert.ok(env.game.shadows.get(old.id), 'Tướng gục vẫn ở trong kho');

  // Xác boss khác (Gruum đã thu phục) cho bậc Tướng (rng = 0 rơi đầu bảng rankRoll)
  scene.corpses.push({ x: scene.player.x + 20, y: scene.player.y, sourceId: 'shadow_sovereign', name: 'Veyrath', maxHp: 720, atk: 26, def: 9, life: 12, lifeMax: 12, attempt: 0, consumed: false });
  env.pressed.add('KeyR');
  scene.update(DT);
  const fresh = env.game.shadows.army.find((r) => r.id !== old.id);
  assert.ok(fresh, 'có quân mới');
  assert.equal(env.game.shadows.isInSquad(fresh.id), true);
  assert.equal(env.game.shadows.isInSquad(old.id), false, 'Tướng cũ rời đội');
  assert.ok(env.game.shadows.get(old.id), 'nhưng còn trong kho để hồi phục');
  assert.deepEqual(scene.fallen, []);
  assert.equal(scene.shadows.filter((s) => !s.isDead).length, 1);
});

test('Lính gục: lính mạnh nhất trong kho cùng nhóm ô vào thay và nhận luôn ô trong đội', () => {
  const { env, scene } = ariseSetup({ rng: () => 0 });
  const { shadows } = env.game;
  for (let i = 0; i < 6; i += 1) shadows.recruit(GOBLIN_CORPSE); // cấp 1: 3 ô lính, 3 quân ở kho
  const general = shadows.recruit({ ...ORC_WARLORD, rank: 'general' });
  shadows.removeFromSquad(general.id); // Tướng ở kho: khác nhóm ô, không được thế chỗ lính
  const strong = shadows.army[4];
  strong.level = 10;
  scene.exit();
  scene.enter({ floor: 1 });
  scene.state = 'playing';
  const victim = scene.shadows[0];
  killSoldier(scene, victim);
  assert.equal(shadows.get(victim.id), null);
  assert.equal(shadows.isInSquad(strong.id), true);
  assert.equal(shadows.isInSquad(general.id), false);
  assert.equal(scene.shadows.filter((s) => !s.isDead).length, 3);
  assert.equal(scene.shadows.at(-1).id, strong.id);
});

test('Tướng gục: Tướng dự bị đánh thay trong trận, đội hình đã lưu giữ nguyên', () => {
  const { env, scene } = ariseSetup({ rng: () => 0 });
  const { shadows } = env.game;
  const first = shadows.recruit({ ...ORC_WARLORD, rank: 'general' });
  const spare = shadows.recruit({ ...ORC_WARLORD, rank: 'general' });
  scene.exit();
  scene.enter({ floor: 1 });
  scene.state = 'playing';
  killSoldier(scene, scene.shadows[0]);
  assert.equal(scene.shadows.at(-1).id, spare.id);
  assert.deepEqual(shadows.squad, [first.id]);
  assert.deepEqual(scene.fallen, []);
  // Quân thay cũng gục và hết dự bị: ô của Tướng đầu lại chờ Arise thế chỗ, không gọi lại quân đã gục
  killSoldier(scene, scene.shadows.at(-1));
  assert.equal(scene.shadows.filter((s) => !s.isDead).length, 0);
  assert.deepEqual(scene.fallen, [first.id]);
});

test('Arise khi đội đầy và không có quân gục: về kho; kho đầy: báo và không tốn MP', () => {
  const { env, scene } = ariseSetup({ rng: () => 0 });
  env.game.shadows.recruit({ ...ORC_WARLORD, rank: 'general' });
  scene.exit();
  scene.enter({ floor: 1 });
  scene.state = 'playing';
  scene.encounter.queue.length = 0;
  scene.player.mp = 50;
  scene.corpses.push({ x: scene.player.x + 20, y: scene.player.y, sourceId: 'shadow_sovereign', name: 'Veyrath', maxHp: 720, atk: 26, def: 9, life: 12, lifeMax: 12, attempt: 0, consumed: false });
  env.pressed.add('KeyR');
  scene.update(DT);
  assert.equal(env.game.shadows.size, 2);
  assert.equal(env.game.shadows.getSquad().length, 1, 'ô Tướng đã đầy nên quân mới về kho');

  env.game.shadows.storageSize = env.game.shadows.size; // kho đầy
  scene.player.mp = 50;
  killGoblinNearPlayer(scene);
  env.pressed.add('KeyR');
  scene.update(DT + 2);
  assert.equal(env.game.shadows.size, 2, 'không Arise thêm');
  assert.ok(scene.player.mp >= 49, 'bị từ chối nên không tốn MP');
});

// ---- Boss chỉ thu phục một lần ----

test('Boss unique: thu phục rồi thì không Arise lại; quái thường vẫn Arise nhiều lần', () => {
  assert.ok(SHADOW_SOURCES.orc_warlord.unique && SHADOW_SOURCES.shadow_sovereign.unique);
  const shadows = new ShadowSystem();
  assert.equal(shadows.isAvailable('orc_warlord'), true);
  const record = shadows.recruit(ORC_WARLORD);
  assert.equal(shadows.isAvailable('orc_warlord'), false);
  assert.equal(shadows.isAvailable('shadow_sovereign'), true, 'boss khác không ảnh hưởng');
  shadows.recruit(GOBLIN_CORPSE);
  assert.equal(shadows.isAvailable('goblin'), true);
  shadows.dismiss(record.id); // giải tán rồi vẫn không thu phục lại được
  assert.equal(shadows.isAvailable('orc_warlord'), false);
});

test('Boss unique: lưu / tải giữ trạng thái; save cũ có sẵn quân boss tự được ghi nhận', () => {
  const shadows = new ShadowSystem();
  const record = shadows.recruit(SOVEREIGN);
  shadows.dismiss(record.id);
  const loaded = ShadowSystem.fromData(JSON.parse(JSON.stringify(shadows.toData())));
  assert.equal(loaded.isAvailable('shadow_sovereign'), false);
  assert.equal(loaded.isAvailable('orc_warlord'), true);

  const legacy = new ShadowSystem();
  legacy.recruit(ORC_WARLORD);
  const data = JSON.parse(JSON.stringify(legacy.toData()));
  delete data.claimed;
  assert.equal(ShadowSystem.fromData(data).isAvailable('orc_warlord'), false);
  const forged = ShadowSystem.fromData({ army: [], claimed: ['goblin', 'khong_co', 5] });
  assert.equal(forged.isAvailable('goblin'), true, 'quái thường không bị khóa bởi danh sách giả');
});

test('Boss unique: đã thu phục thì lần gặp sau boss gục không để lại xác', () => {
  const { env, scene } = ariseSetup({ rng: () => 0 });
  env.game.shadows.recruit({ ...ORC_WARLORD, sourceId: 'frost_bear', name: 'Gấu Băng Khổng Lồ' });
  scene.exit();
  scene.enter({ floor: 5 });
  scene.state = 'playing';
  const { boss } = scene;
  boss.invincibleTime = 0;
  scene.combat.dealDamage(scene.player, boss, { multiplier: 10000 });
  assert.ok(boss.isDead);
  assert.equal(scene.corpses.some((c) => c.sourceId === 'frost_bear'), false);
});

test('BattleScene: trạng thái chạy trong trận thật (bỏng giết quái, Dấu bóng + choáng gây phản ứng, vẽ biểu tượng không lỗi)', () => {
  const env = makeGame();
  const scene = new BattleScene(env.game);
  scene.enter({ floor: 3 });
  buffPlayer(scene);
  const ctx = fakeCtx();
  const burst = [];
  const origEvent = scene.handleCombatEvent.bind(scene);
  scene.handleCombatEvent = (event) => { if (event.status) burst.push(event); origEvent(event); };

  for (let t = 0; t < 6 && scene.monsters.filter((m) => !m.isDead).length < 2; t += DT) scene.update(DT);
  const [first, second] = scene.monsters.filter((m) => !m.isDead);
  assert.ok(first && second);

  scene.combat.status.apply(first, 'burn', { source: scene.player, duration: 10 });
  first.hp = 2;
  scene.combat.status.apply(second, 'mark', { source: scene.player });
  scene.combat.status.apply(second, 'stun', { source: scene.player });
  scene.render(ctx);
  for (let t = 0; t < 2; t += DT) scene.update(DT);

  assert.ok(first.isDead, 'bỏng đã kết liễu quái');
  assert.ok(burst.some((e) => e.status === 'burn' && e.type === 'kill'));
  assert.ok(burst.some((e) => e.status === 'shadow_shatter'), 'phản ứng Bóng vỡ');
  assert.equal(scene.rewards.kills >= 1, true, 'quái chết vì bỏng vẫn tính kill và thưởng');
});
