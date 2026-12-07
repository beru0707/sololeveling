import { test } from 'node:test';
import assert from 'node:assert/strict';

import { AssetManager } from '../src/core/AssetManager.js';
import { Player } from '../src/entities/Player.js';
import { ASSET_MANIFEST, PLAYER_SPRITE } from '../src/data/assetManifest.js';
import { existsSync } from 'node:fs';

/** Ảnh giả: tự gọi onload/onerror ngay sau khi gán src (url chứa "loi" thì báo lỗi). */
function fakeImageFactory() {
  return () => {
    const image = { width: 233, height: 320, onload: null, onerror: null };
    Object.defineProperty(image, 'src', {
      set(url) { queueMicrotask(() => (url.includes('loi') ? image.onerror?.() : image.onload?.())); },
    });
    return image;
  };
}

function recordingCtx() {
  const calls = [];
  const ctx = new Proxy({}, {
    get: (_t, prop) => (...args) => { calls.push([prop, ...args]); },
    set: () => true,
  });
  return { ctx, calls };
}

test('AssetManager: tải ảnh thành công, ảnh lỗi không làm hỏng và được ghi lại', async () => {
  const assets = new AssetManager(fakeImageFactory());
  const warn = console.warn;
  console.warn = () => {};
  try {
    await assets.loadImages({ player: 'a/player.png', hong: 'a/loi.png' });
  } finally {
    console.warn = warn;
  }
  assert.ok(assets.getImage('player'));
  assert.equal(assets.getImage('hong'), null);
  assert.deepEqual(assets.failed, ['hong']);
  assert.equal(assets.getImage('khong-co'), null);
  assert.equal(assets.getFlash('player'), null); // Node không có document: bỏ qua hiệu ứng nháy
});

test('Manifest: file sprite người chơi có thật trong repo', () => {
  for (const url of Object.values(ASSET_MANIFEST)) {
    assert.ok(existsSync(new URL(`../${url}`, import.meta.url)), `thiếu file ${url}`);
  }
});

test('Player: có sprite thì vẽ ảnh, không có thì vẽ hình tròn dự phòng', () => {
  const image = { width: 233, height: 320 };
  const withSprite = new Player(100, 100);
  withSprite.setSprite(image, null);
  const a = recordingCtx();
  withSprite.render(a.ctx);
  const draw = a.calls.find((c) => c[0] === 'drawImage');
  assert.ok(draw, 'phải gọi drawImage');
  assert.equal(draw[5], PLAYER_SPRITE.height); // drawImage(image, x, y, w, h): phần tử 5 là chiều cao vẽ
  assert.ok(!a.calls.some((c) => c[0] === 'arc' && c[3] === withSprite.radius && c[1] === 100 && c[2] === 100));

  const fallback = new Player(100, 100);
  const b = recordingCtx();
  fallback.render(b.ctx);
  assert.ok(!b.calls.some((c) => c[0] === 'drawImage'));
  assert.ok(b.calls.some((c) => c[0] === 'arc'));
});

test('Player: nhìn sang trái thì lật ảnh; nhìn sang phải thì không', () => {
  const image = { width: 233, height: 320 };
  const player = new Player(100, 100);
  player.setSprite(image);

  player.facing = { x: -1, y: 0 };
  const left = recordingCtx();
  player.render(left.ctx);
  assert.ok(left.calls.some((c) => c[0] === 'scale' && c[1] === -1));

  player.facing = { x: 1, y: 0 };
  const right = recordingCtx();
  player.render(right.ctx);
  assert.ok(!right.calls.some((c) => c[0] === 'scale'));
});

test('Player: trúng đòn thì vẽ thêm lớp nháy trắng nếu có bản silhouette', () => {
  const image = { width: 233, height: 320 };
  const flash = { width: 233, height: 320 };
  const player = new Player(100, 100);
  player.setSprite(image, flash);
  player.hitFlash = 0.1;
  const rec = recordingCtx();
  player.render(rec.ctx);
  assert.equal(rec.calls.filter((c) => c[0] === 'drawImage').length, 2);
  player.setSprite(null);
  assert.equal(player.sprite, null);
});
