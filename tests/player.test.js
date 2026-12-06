import { test } from 'node:test';
import assert from 'node:assert/strict';

import { Player } from '../src/entities/Player.js';
import { BattleScene } from '../src/scenes/BattleScene.js';
import { DODGE } from '../src/data/playerData.js';

const BOUNDS = { width: 960, height: 540 };

test('Player: di chuyển chéo không nhanh hơn đi thẳng', () => {
  const straight = new Player(480, 270);
  const diagonal = new Player(480, 270);
  straight.update(0.1, { x: 1, y: 0 }, false, BOUNDS);
  diagonal.update(0.1, { x: 1, y: 1 }, false, BOUNDS);
  const dStraight = Math.hypot(straight.x - 480, straight.y - 270);
  const dDiagonal = Math.hypot(diagonal.x - 480, diagonal.y - 270);
  assert.ok(Math.abs(dStraight - dDiagonal) < 1e-9);
});

test('Player: không đi ra khỏi phòng', () => {
  const p = new Player(20, 20);
  p.update(5, { x: -1, y: -1 }, false, BOUNDS);
  assert.equal(p.x, p.radius);
  assert.equal(p.y, p.radius);
});

test('Player: né có i-frame, hết thời gian thì hết bất tử, có cooldown', () => {
  const p = new Player(480, 270);
  p.update(0.016, { x: 1, y: 0 }, true, BOUNDS);
  assert.ok(p.isDodging && p.isInvincible);

  p.update(DODGE.duration, { x: 0, y: 0 }, false, BOUNDS);
  assert.ok(!p.isInvincible);

  // Chưa hết cooldown thì né lại không có tác dụng
  p.update(0.016, { x: 1, y: 0 }, true, BOUNDS);
  assert.ok(!p.isDodging);

  p.update(DODGE.cooldown, { x: 0, y: 0 }, false, BOUNDS);
  p.update(0.016, { x: 1, y: 0 }, true, BOUNDS);
  assert.ok(p.isDodging);
});

test('Player: né khi đứng yên đi theo hướng nhìn', () => {
  const p = new Player(300, 270);
  p.update(0.016, { x: -1, y: 0 }, false, BOUNDS); // quay sang trái
  p.update(0.016, { x: 0, y: 0 }, true, BOUNDS);
  assert.ok(p.dodgeDirection.x < 0);
});

test('BattleScene: chạy update/render không lỗi với canvas giả', () => {
  const calls = [];
  const ctx = new Proxy({}, {
    get: (_t, prop) => (prop === 'createRadialGradient'
      ? () => ({ addColorStop() {} })
      : (...args) => { calls.push(prop); return args; }),
    set: () => true,
  });
  const pressed = new Set();
  const game = {
    width: 960,
    height: 540,
    input: {
      wasPressed: (c) => pressed.has(c),
      isDown: (c) => pressed.has(c),
      getMoveAxis: () => ({ x: 1, y: 0 }),
    },
    scenes: { change() { throw new Error('không được đổi scene'); } },
  };
  const scene = new BattleScene(game);
  scene.enter();
  for (let i = 0; i < 60; i += 1) {
    scene.update(1 / 60);
    scene.render(ctx);
  }
  assert.ok(scene.player.x > 480);
  assert.ok(calls.length > 0);
});
