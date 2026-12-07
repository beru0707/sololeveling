import { test } from 'node:test';
import assert from 'node:assert/strict';

import { BattleScene } from '../src/scenes/BattleScene.js';
import { TowerScene } from '../src/scenes/TowerScene.js';
import { ResultScene } from '../src/scenes/ResultScene.js';
import { TowerSystem } from '../src/systems/TowerSystem.js';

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
  const game = {
    width: 960,
    height: 540,
    tower: new TowerSystem(),
    profile: { exp: 0, gold: 0 },
    input: {
      isDown: (c) => keys.has(c),
      wasPressed: (c) => pressed.has(c),
      getMoveAxis: () => axis,
    },
    scenes: { change: (name, params) => changes.push({ name, params }) },
  };
  return { game, keys, pressed, axis, changes };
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
  assert.equal(env.game.profile.exp, summary.exp);
  assert.equal(env.game.profile.gold, summary.gold);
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
  assert.equal(env.game.profile.exp, 20);
  assert.ok(!env.game.tower.isUnlocked(2));
});

test('BattleScene: Esc bỏ tầng, về tháp, không nhận thưởng', () => {
  const env = makeGame();
  const scene = new BattleScene(env.game);
  scene.enter({ floor: 1 });
  env.pressed.add('Escape');
  scene.update(DT);
  assert.deepEqual(env.changes, [{ name: 'tower', params: undefined }]);
  assert.equal(env.game.profile.exp, 0);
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
