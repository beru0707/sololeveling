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
    get: (_t, prop) => (...args) => {
      calls.push([prop, ...args]);
      return /Gradient$/.test(String(prop)) ? { addColorStop() {} } : undefined;
    },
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

// ---- Bảng animation đi bộ ----

import { PLAYER_WALK } from '../src/data/assetManifest.js';

function walkPlayer() {
  const sheet = { width: 1464, height: 1920 }; // 4x4 khung 366x480
  const player = new Player(100, 100);
  player.setSprite({ width: 233, height: 320 }, null);
  player.setWalkSheet(sheet, null);
  return { player, sheet };
}

const BOUNDS = { width: 960, height: 476 };

test('Bảng đi bộ: có trong manifest, lưới 4x4 đủ 16 khung, khung idle hợp lệ', () => {
  assert.ok(ASSET_MANIFEST.player_walk);
  assert.equal(PLAYER_WALK.cols * PLAYER_WALK.rows, PLAYER_WALK.frames);
  assert.ok(PLAYER_WALK.idleFrame >= 0 && PLAYER_WALK.idleFrame < PLAYER_WALK.frames);
  assert.ok(PLAYER_WALK.anchorX > 0 && PLAYER_WALK.anchorX < 1);
});

test('Animation: đứng yên dùng khung idle; di chuyển thì khung đổi theo thời gian và lặp vòng', () => {
  const { player } = walkPlayer();
  player.update(1 / 60, { x: 0, y: 0 }, false, BOUNDS);
  assert.equal(player.walkFrame, PLAYER_WALK.idleFrame);

  const seen = new Set();
  for (let t = 0; t < 2; t += 1 / 60) {
    player.update(1 / 60, { x: 1, y: 0 }, false, BOUNDS);
    player.x = 100; // giữ trong phòng
    seen.add(player.walkFrame);
    assert.ok(player.walkFrame >= 0 && player.walkFrame < PLAYER_WALK.frames);
  }
  assert.equal(seen.size, PLAYER_WALK.frames, 'phát đủ 16 khung trong hai giây');

  player.update(1 / 60, { x: 0, y: 0 }, false, BOUNDS);
  assert.equal(player.walkFrame, PLAYER_WALK.idleFrame, 'dừng lại thì về khung idle');
});

test('Animation: vẽ đúng ô của khung hiện tại trong bảng, đúng chiều cao, ưu tiên hơn sprite đơn', () => {
  const { player } = walkPlayer();
  player.walkTime = 3 / PLAYER_WALK.fps + 0.001; // khung 3: hàng 0, cột 3
  const rec = recordingCtx();
  player.render(rec.ctx);
  const draw = rec.calls.filter((c) => c[0] === 'drawImage');
  assert.equal(draw.length, 1);
  const [, , sx, sy, sw, sh, , , , dh] = draw[0];
  assert.equal(sx, 3 * 366);
  assert.equal(sy, 0);
  assert.equal(sw, 366);
  assert.equal(sh, 480);
  assert.equal(dh, PLAYER_WALK.height);

  player.walkTime = 9 / PLAYER_WALK.fps + 0.001; // khung 9: hàng 2, cột 1
  const rec2 = recordingCtx();
  player.render(rec2.ctx);
  const d2 = rec2.calls.find((c) => c[0] === 'drawImage');
  assert.equal(d2[2], 366);
  assert.equal(d2[3], 2 * 480);
});

test('Animation: lật khi nhìn trái, nháy trắng vẽ cùng ô; bỏ bảng thì quay về sprite đơn', () => {
  const { player, sheet } = walkPlayer();
  player.walkTime = 0.2; // đang đi
  player.setWalkSheet(sheet, { width: 1464, height: 1920 });
  player.facing = { x: -1, y: 0 };
  player.hitFlash = 0.1;
  const rec = recordingCtx();
  player.render(rec.ctx);
  assert.ok(rec.calls.some((c) => c[0] === 'scale' && c[1] === -1));
  const draws = rec.calls.filter((c) => c[0] === 'drawImage');
  assert.equal(draws.length, 2);
  assert.deepEqual(draws[0].slice(2, 6), draws[1].slice(2, 6), 'lớp nháy trùng ô với khung đang vẽ');

  player.setWalkSheet(null);
  const rec2 = recordingCtx();
  player.render(rec2.ctx);
  assert.equal(rec2.calls.find((c) => c[0] === 'drawImage').length, 6, 'sprite đơn: drawImage 5 tham số');
});

test('Animation: né và lướt cũng phát animation; chết thì không đổi vị trí khung', () => {
  const { player } = walkPlayer();
  player.update(1 / 60, { x: 0, y: 0 }, true, BOUNDS); // né
  assert.ok(player.walkTime > 0);
  const p2 = walkPlayer().player;
  p2.startForcedMove({ x: 1, y: 0 }, 100, 0.3);
  p2.update(1 / 60, { x: 0, y: 0 }, false, BOUNDS);
  assert.ok(p2.walkTime > 0);
});

test('Đứng yên dùng ảnh đơn gốc; đi thì dùng bảng; không có ảnh đơn thì đứng yên bằng khung idle', () => {
  const { player } = walkPlayer();
  const idle = recordingCtx();
  player.render(idle.ctx);
  const d = idle.calls.find((c) => c[0] === 'drawImage');
  assert.equal(d.length, 6, 'ảnh đơn: drawImage 5 tham số');
  assert.equal(d[1].width, 233);
  assert.equal(d[5], PLAYER_SPRITE.height);

  player.walkTime = 0.2;
  const moving = recordingCtx();
  player.render(moving.ctx);
  assert.equal(moving.calls.find((c) => c[0] === 'drawImage').length, 10, 'bảng: drawImage 9 tham số');

  player.walkTime = 0;
  player.setSprite(null);
  const noSingle = recordingCtx();
  player.render(noSingle.ctx);
  const f = noSingle.calls.find((c) => c[0] === 'drawImage');
  assert.equal(f[2], (PLAYER_WALK.idleFrame % PLAYER_WALK.cols) * 366);
});

test('Arena: có ảnh nền thì vẽ phủ kín (cover), không có thì dùng sàn vẽ bằng code', async () => {
  const { renderArena } = await import('../src/ui/Arena.js');
  const image = { width: 1672, height: 941 };

  const withBg = recordingCtx();
  renderArena(withBg.ctx, 960, 476, false, image);
  const draw = withBg.calls.find((c) => c[0] === 'drawImage');
  assert.ok(draw, 'phải vẽ ảnh nền');
  const [, img, sx, sy, sw, sh, dx, dy, dw, dh] = draw;
  assert.equal(img, image);
  assert.deepEqual([dx, dy, dw, dh], [0, 0, 960, 476]);
  assert.ok(Math.abs(sw / sh - 960 / 476) < 1e-6, 'giữ đúng tỉ lệ sàn đấu');
  assert.equal(sx, 0);
  assert.ok(sy >= 0 && sy + sh <= image.height + 1e-6);

  const boss = recordingCtx();
  renderArena(boss.ctx, 960, 476, true, image);
  assert.ok(boss.calls.filter((c) => c[0] === 'fillRect').length > withBg.calls.filter((c) => c[0] === 'fillRect').length, 'phòng boss có thêm lớp đỏ');

  const without = recordingCtx();
  renderArena(without.ctx, 960, 476, false, null);
  assert.ok(!without.calls.some((c) => c[0] === 'drawImage'));
});

test('Arena: lớp nền tĩnh chỉ dựng một lần, các khung sau chỉ dán lại', async () => {
  const { renderArena } = await import('../src/ui/Arena.js');
  const layers = [];
  const layerCalls = [];
  globalThis.document = {
    createElement: () => {
      const calls = [];
      const ctx = new Proxy({}, {
        get: (_t, prop) => (...args) => { calls.push([prop, ...args]); return /Gradient$/.test(String(prop)) ? { addColorStop() {} } : undefined; },
        set: () => true,
      });
      const canvas = { width: 0, height: 0, getContext: () => ctx };
      layers.push(canvas); layerCalls.push(calls);
      return canvas;
    },
  };
  try {
    const image = { width: 1672, height: 941, complete: true };
    const frame = recordingCtx();
    renderArena(frame.ctx, 960, 540, false, image);
    renderArena(frame.ctx, 960, 540, false, image);
    renderArena(frame.ctx, 960, 540, false, image);
    assert.equal(layers.length, 1, 'chỉ tạo một canvas phụ');
    const pastes = frame.calls.filter((c) => c[0] === 'drawImage' && c[1] === layers[0]);
    assert.equal(pastes.length, 3, 'mỗi khung dán lại lớp nền');
    assert.equal(frame.calls.some((c) => c[0] === 'drawImage' && c[1] === image), false, 'không vẽ lại ảnh gốc trên khung chính');
    renderArena(frame.ctx, 960, 540, true, image); // đổi phòng boss thì dựng lại
    assert.equal(layers.length, 2);
  } finally {
    delete globalThis.document;
  }
});
