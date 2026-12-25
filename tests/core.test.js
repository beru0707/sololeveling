import { Game } from '../src/core/Game.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { clamp, normalize, distance } from '../src/utils/MathUtils.js';
import { GameLoop } from '../src/core/GameLoop.js';
import { SceneManager } from '../src/core/SceneManager.js';
import { InputManager } from '../src/core/InputManager.js';

test('MathUtils: clamp, normalize, distance', () => {
  assert.equal(clamp(5, 0, 3), 3);
  assert.equal(clamp(-1, 0, 3), 0);
  assert.deepEqual(normalize(0, 0), { x: 0, y: 0 });
  const n = normalize(1, 1);
  assert.ok(Math.abs(Math.hypot(n.x, n.y) - 1) < 1e-9);
  assert.equal(distance(0, 0, 3, 4), 5);
});

test('GameLoop: deltaTime tính bằng giây và bị giới hạn', () => {
  const calls = [];
  let pending = null;
  const loop = new GameLoop(
    { update: (dt) => calls.push(dt), render: () => calls.push('render') },
    { raf: (cb) => { pending = cb; return 1; }, caf: () => { pending = null; }, now: () => 0 },
  );
  loop.start();
  pending(16); // 16ms
  assert.ok(Math.abs(calls[0] - 0.016) < 1e-9);
  assert.equal(calls[1], 'render');
  pending(16 + 5000); // treo 5 giây -> bị chặn ở 0.05
  assert.equal(calls[2], 0.05);
  loop.stop();
  assert.equal(pending, null);
});

test('SceneManager: chuyển scene gọi exit rồi enter', () => {
  const log = [];
  const sm = new SceneManager({});
  sm.register('a', () => ({ enter: () => log.push('enter a'), exit: () => log.push('exit a') }));
  sm.register('b', () => ({ enter: (p) => log.push(`enter b ${p.x}`) }));
  sm.change('a');
  sm.change('b', { x: 7 });
  assert.deepEqual(log, ['enter a', 'exit a', 'enter b 7']);
  assert.throws(() => sm.change('khong-ton-tai'));
});

test('InputManager: giữ, vừa nhấn, mất focus', () => {
  const target = new EventTarget();
  const input = new InputManager(target);
  const key = (type, code, repeat = false) => {
    const e = new Event(type);
    e.code = code;
    e.repeat = repeat;
    target.dispatchEvent(e);
  };
  key('keydown', 'KeyD');
  assert.ok(input.isDown('KeyD'));
  assert.ok(input.wasPressed('KeyD'));
  input.endFrame();
  assert.ok(!input.wasPressed('KeyD'));
  key('keydown', 'KeyD', true); // giữ phím lặp lại không tính là nhấn mới
  assert.ok(!input.wasPressed('KeyD'));
  assert.deepEqual(input.getMoveAxis(), { x: 1, y: 0 });
  target.dispatchEvent(new Event('blur'));
  assert.deepEqual(input.getMoveAxis(), { x: 0, y: 0 });
});

test('Game.resize: khung rộng hơn 16:9 thì tăng chiều rộng logic, giữ cao 540', () => {
  const canvas = { getBoundingClientRect: () => ({ width: 1920, height: 864 }) };
  const game = { canvas, height: 540, width: 960 };
  Game.prototype.resize.call(game);
  assert.equal(game.width, 1200);
  assert.ok(Math.abs(canvas.width / canvas.height - 1920 / 864) < 0.01);

  canvas.getBoundingClientRect = () => ({ width: 800, height: 600 });
  Game.prototype.resize.call(game);
  assert.equal(game.width, 960); // Không hẹp hơn 16:9
});

test('InputManager & TouchControls: trục cảm ứng D-pad kết hợp và xóa khi blur', async () => {
  const { dpadAxisFromOffset } = await import('../src/ui/TouchControls.js');
  const target = new EventTarget();
  const input = new InputManager(target);
  input.setVirtualAxis(0.8, -0.5);
  assert.deepEqual(input.getMoveAxis(), { x: 0.8, y: -0.5 });
  target.dispatchEvent(new Event('blur'));
  assert.deepEqual(input.getMoveAxis(), { x: 0, y: 0 });

  assert.deepEqual(dpadAxisFromOffset(2, 2, 50), { x: 0, y: 0 });
  const diag = dpadAxisFromOffset(50, 50, 50);
  assert.ok(Math.abs(Math.hypot(diag.x, diag.y) - 1) < 1e-9);
});
