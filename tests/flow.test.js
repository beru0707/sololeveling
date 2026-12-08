import { test } from 'node:test';
import assert from 'node:assert/strict';

import { BattleScene } from '../src/scenes/BattleScene.js';
import { TowerScene } from '../src/scenes/TowerScene.js';
import { ResultScene } from '../src/scenes/ResultScene.js';
import { InventoryScene } from '../src/scenes/InventoryScene.js';
import { Monster } from '../src/entities/Monster.js';
import { TowerSystem } from '../src/systems/TowerSystem.js';
import { ProgressionSystem } from '../src/systems/ProgressionSystem.js';
import { InventorySystem } from '../src/systems/InventorySystem.js';
import { EquipmentSystem } from '../src/systems/EquipmentSystem.js';
import { ShadowSystem } from '../src/systems/ShadowSystem.js';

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
  const saves = { count: 0 };
  const game = {
    width: 960,
    height: 540,
    tower: new TowerSystem(),
    progression: new ProgressionSystem(),
    inventory,
    equipment: new EquipmentSystem(inventory),
    shadows: new ShadowSystem(),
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
  // Tầng 1 cho 70 EXP: đủ lên cấp 2 (cần 40), phần dư giữ lại
  assert.equal(env.game.progression.gold, summary.gold);
  assert.equal(summary.levelUp.levelsGained, env.game.progression.level - 1);
  assert.ok(env.game.progression.level >= 2);
  assert.equal(env.game.progression.statPoints, 3 * summary.levelUp.levelsGained);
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

  // Danh sách: tầng 1 mở, tầng 2..10 khóa
  const listHtml = scene.panel.querySelector('[data-role="list"]').innerHTML;
  assert.equal((listHtml.match(/disabled/g) ?? []).length, 9);
  assert.equal((listHtml.match(/BOSS/g) ?? []).length, 2);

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
  // ATK: 10 gốc + 1 (cấp 2) + 2 (1 điểm) + 8 (vũ khí) = 21
  assert.equal(scene.player.atk, 21);
  assert.equal(scene.player.maxHp, 108);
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

test('BattleScene: đội đã đầy thì Arise bị từ chối, không tốn MP, xác còn nguyên', () => {
  const { env, scene } = ariseSetup({ rng: () => 0 });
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

test('BattleScene: quân bóng gục không cho thưởng cho quái, không để lại xác, vẫn ở trong đội', () => {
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
  assert.equal(env.game.shadows.size, 1);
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

test('InventoryScene: hiện quân bóng, giải tán cần bấm hai lần, rồi mở lại chỗ trong đội', () => {
  installFakeDocument();
  const env = makeGame();
  env.game.uiLayer = { appendChild() {} };
  const record = env.game.shadows.recruit(GOBLIN_CORPSE);
  const scene = new InventoryScene(env.game);
  scene.enter();
  assert.match(scene.panel.innerHTML, /Quân bóng \(1\/3\)/);
  assert.match(scene.panel.innerHTML, /Bóng Goblin/);

  const before = env.saves.count;
  scene.handleAction({ action: 'dismiss', shadow: record.id });
  assert.equal(env.game.shadows.size, 1, 'lần bấm đầu chỉ hỏi lại');
  assert.match(scene.panel.innerHTML, /Bấm lần nữa/);
  assert.equal(env.saves.count, before, 'chưa lưu vì chưa đổi gì');

  scene.handleAction({ action: 'dismiss', shadow: record.id });
  assert.equal(env.game.shadows.size, 0);
  assert.equal(env.saves.count, before + 1);
  assert.match(scene.panel.innerHTML, /Quân bóng \(0\/3\)/);
  assert.match(scene.panel.innerHTML, /Arise/); // Hướng dẫn khi đội trống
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
