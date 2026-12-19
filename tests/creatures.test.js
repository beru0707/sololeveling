import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';

import { BOSSES } from '../src/data/bossData.js';
import { TOWER_FLOORS, BOSS_FLOORS } from '../src/data/towerData.js';
import { SHADOW_SOURCES } from '../src/data/shadowData.js';
import { CREATURE_SPRITES, ASSET_MANIFEST, creatureKey } from '../src/data/assetManifest.js';
import { Boss } from '../src/entities/Boss.js';
import { ShadowSoldier } from '../src/entities/ShadowSoldier.js';
import { Monster } from '../src/entities/Monster.js';
import { attackFrameIndex, walkRate } from '../src/ui/creatureSprite.js';
import { MONSTERS } from '../src/data/monsterData.js';
import { BattleScene } from '../src/scenes/BattleScene.js';
import { ShadowSystem } from '../src/systems/ShadowSystem.js';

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

const fakeAssets = {
  getImage: (key) => (key.startsWith('sprite_') ? { width: 300, height: 500 } : null),
  getFlash: () => null,
};

test('Boss tháp: tầng 5 / 10 / 15 dùng boss có hình, đổi tầng chỉ cần sửa BOSS_FLOORS', () => {
  assert.deepEqual(BOSS_FLOORS, { 5: 'frost_bear', 10: 'swarm_king', 15: 'crimson_knight' });
  for (const [floor, bossId] of Object.entries(BOSS_FLOORS)) {
    assert.equal(TOWER_FLOORS[floor - 1].boss, bossId, `tầng ${floor}`);
    assert.ok(BOSSES[bossId].sprite, `${bossId} có sprite`);
  }
  assert.equal(TOWER_FLOORS[19].boss, 'iron_colossus', 'tầng 20 vẫn xoay vòng như cũ');
  assert.equal(TOWER_FLOORS[99].boss, 'abyss_titan');
});

test('Sprite: mọi sprite khai báo đều có file và nằm trong manifest', () => {
  const ids = [
    ...Object.values(BOSSES).map((b) => b.sprite),
    ...Object.values(SHADOW_SOURCES).map((s) => s.sprite),
  ].filter(Boolean);
  assert.ok(ids.length >= 6);
  for (const id of ids) {
    assert.ok(CREATURE_SPRITES[id], `thiếu khai báo ${id}`);
    assert.equal(ASSET_MANIFEST[creatureKey(id)], CREATURE_SPRITES[id].src);
    assert.ok(existsSync(new URL(`../${CREATURE_SPRITES[id].src}`, import.meta.url)), `thiếu file ${id}`);
  }
});

test('Boss có ảnh: vẽ bằng drawImage, không vẽ hào quang tròn; không có ảnh thì dùng hình dự phòng', () => {
  const withArt = new Boss('frost_bear', 400, 120, {}, fakeAssets);
  assert.ok(withArt.art);
  const a = recordingCtx();
  withArt.render(a.ctx);
  assert.ok(a.calls.some(([name]) => name === 'drawImage'));

  const withoutArt = new Boss('frost_bear', 400, 120);
  assert.equal(withoutArt.art, null);
  const b = recordingCtx();
  withoutArt.render(b.ctx);
  assert.ok(!b.calls.some(([name]) => name === 'drawImage'));
  assert.ok(b.calls.some(([name]) => name === 'arc'));
});

test('Boss không có sprite trong dữ liệu (Gruum, Veyrath) vẫn vẽ như cũ dù có assets', () => {
  const boss = new Boss('orc_warlord', 400, 120, {}, fakeAssets);
  assert.equal(boss.art, null);
});

test('Boss có ảnh: đỉnh hình không vượt mép trên phòng', () => {
  const boss = new Boss('frost_bear', 400, 0, {}, fakeAssets);
  boss.clampTo({ width: 960, height: 540 });
  assert.ok(boss.y - boss.topExtent >= -0.001);
  assert.ok(boss.y + boss.radius - CREATURE_SPRITES.bear_boss.height >= -0.001, 'đỉnh đầu còn trong phòng');
});

test('Quân bóng từ boss tháp có ảnh tím, quân thường vẫn là khối bóng', () => {
  const shadows = new ShadowSystem();
  const record = shadows.recruit({ sourceId: 'frost_bear', name: 'Gấu Băng', maxHp: 340, atk: 21, def: 7, rank: 'general' }, 30);
  const stats = shadows.getCombatStats(record);
  assert.equal(stats.sprite, 'bear_shadow');
  const soldier = new ShadowSoldier(stats, 100, 100, fakeAssets);
  const { ctx, calls } = recordingCtx();
  soldier.render(ctx);
  assert.ok(calls.some(([name]) => name === 'drawImage'));

  const goblin = shadows.recruit({ sourceId: 'goblin', name: 'Goblin', maxHp: 36, atk: 12, def: 1 }, 30);
  assert.equal(shadows.getCombatStats(goblin).sprite, null);
  assert.equal(new ShadowSoldier(shadows.getCombatStats(goblin), 0, 0, fakeAssets).art, null);
});

test('Quân bóng có ảnh: thiếu assets thì vẽ khối bóng dự phòng, không lỗi', () => {
  const shadows = new ShadowSystem();
  const record = shadows.recruit({ sourceId: 'swarm_king', name: 'Kiến', maxHp: 700, atk: 26, def: 9, rank: 'marshal' }, 30);
  const soldier = new ShadowSoldier(shadows.getCombatStats(record), 50, 50);
  assert.equal(soldier.art, null);
  const { ctx, calls } = recordingCtx();
  soldier.render(ctx);
  assert.ok(calls.some(([name]) => name === 'arc'));
});

test('Monster thường không có sprite: không bị ảnh hưởng', () => {
  const goblin = new Monster('goblin', 1, 10, 10);
  assert.equal(goblin.art, null);
});

// ---- Bảng đi bộ (người dùng gửi 2026-12-14) ----

import { CREATURE_WALK, creatureWalkKey } from '../src/data/assetManifest.js';
import { walkFrameIndex, trackWalk } from '../src/ui/creatureSprite.js';

const BOUNDS = { width: 960, height: 540 };

test('Bảng đi bộ: mọi sprite khai báo walk có file và nằm trong manifest', () => {
  for (const [id, spec] of Object.entries(CREATURE_SPRITES)) {
    assert.ok(spec.walk, `${id} có bảng đi bộ`);
    assert.equal(ASSET_MANIFEST[creatureWalkKey(id)], spec.walk.src);
    assert.ok(existsSync(new URL(`../${spec.walk.src}`, import.meta.url)), `thiếu file đi bộ ${id}`);
    assert.ok(spec.walk.fps > 0 && spec.walk.height > 0 && spec.walk.anchorX > 0 && spec.walk.anchorX < 1);
  }
});

test('walkFrameIndex: đứng yên = không phát, đi thì chạy vòng 16 khung', () => {
  const art = { spec: CREATURE_SPRITES.bear_boss, walk: {} };
  assert.equal(walkFrameIndex(art, 0), -1);
  assert.equal(walkFrameIndex({ spec: art.spec, walk: null }, 5), -1, 'thiếu bảng thì dùng ảnh đơn');
  const fps = art.spec.walk.fps;
  assert.equal(walkFrameIndex(art, 0.001), 0);
  assert.equal(walkFrameIndex(art, 1.5 / fps), 1);
  assert.equal(walkFrameIndex(art, CREATURE_WALK.frames / fps + 0.001), 0, 'quay lại khung đầu');
});

test('trackWalk: dời chỗ thì walkTime tăng, đứng yên thì về 0', () => {
  const entity = { x: 100, y: 100 };
  trackWalk(entity, 0.1);
  assert.equal(entity.walkTime, 0, 'lần đầu chưa có vị trí cũ');
  entity.x += 10;
  trackWalk(entity, 0.1);
  assert.ok(entity.walkTime > 0);
  trackWalk(entity, 0.1);
  assert.equal(entity.walkTime, 0, 'không dời chỗ');
});

test('Boss đi bộ: dời chỗ thì vẽ một khung của bảng (9 tham số drawImage), đứng yên thì vẽ ảnh đơn', () => {
  const boss = new Boss('frost_bear', 400, 200, {}, fakeAssets);
  boss.update(0.016, BOUNDS);
  boss.x += 5; // AI dời boss giữa hai lần update
  boss.update(0.016, BOUNDS);
  const moving = recordingCtx();
  boss.render(moving.ctx);
  const walkDraw = moving.calls.find(([name]) => name === 'drawImage');
  assert.equal(walkDraw.length - 1, 9, 'drawImage có vùng cắt khung');

  boss.update(0.016, BOUNDS);
  const still = recordingCtx();
  boss.render(still.ctx);
  assert.equal(still.calls.find(([name]) => name === 'drawImage').length - 1, 5, 'đứng yên dùng ảnh đơn');
});

test('Quân bóng đi bộ: dời chỗ thì phát bảng đi bộ; gục thì không', () => {
  const shadows = new ShadowSystem();
  const record = shadows.recruit({ sourceId: 'crimson_knight', name: 'Hiệp sĩ', maxHp: 900, atk: 30, def: 10, rank: 'general' }, 30);
  const soldier = new ShadowSoldier(shadows.getCombatStats(record), 100, 100, fakeAssets);
  soldier.update(0.016, BOUNDS);
  soldier.x += 4;
  soldier.update(0.016, BOUNDS);
  const a = recordingCtx();
  soldier.render(a.ctx);
  assert.equal(a.calls.find(([name]) => name === 'drawImage').length - 1, 9);

  soldier.die();
  const b = recordingCtx();
  soldier.render(b.ctx);
  assert.equal(b.calls.find(([name]) => name === 'drawImage').length - 1, 5, 'gục thì không phát đi bộ');
});

test('Sprite chỉ có ảnh đơn (thiếu bảng đi bộ): vẫn vẽ bình thường khi di chuyển', () => {
  const assets = { getImage: (key) => (key.endsWith('_walk') ? null : fakeAssets.getImage(key)), getFlash: () => null };
  const boss = new Boss('frost_bear', 400, 200, {}, assets);
  assert.equal(boss.art.walk, null);
  boss.update(0.016, BOUNDS);
  boss.x += 5;
  boss.update(0.016, BOUNDS);
  const { ctx, calls } = recordingCtx();
  boss.render(ctx);
  assert.equal(calls.find(([name]) => name === 'drawImage').length - 1, 5);
});

// ---- Quân bóng: bỏ quầng sáng, giảm tốc độ (2026-12-14) ----

import { SHADOW_ROLES } from '../src/data/shadowData.js';
import { PLAYER_BASE } from '../src/data/playerData.js';

/** ctx ghi lại cả lệnh gọi lẫn thuộc tính được gán (shadowBlur, shadowColor...). */
function recordingCtxWithSets() {
  const sets = [];
  const calls = [];
  const ctx = new Proxy({}, {
    get: (_t, prop) => (...args) => {
      calls.push([prop, ...args]);
      return /Gradient$/.test(String(prop)) ? { addColorStop() {} } : undefined;
    },
    set: (_t, prop, value) => { sets.push([prop, value]); return true; },
  });
  return { ctx, calls, sets };
}

test('Quân bóng: không vẽ quầng sáng (shadowBlur) hay vòng cấp bậc, cả bản ảnh lẫn bản dự phòng', () => {
  const shadows = new ShadowSystem();
  const record = shadows.recruit({ sourceId: 'swarm_king', name: 'Kiến', maxHp: 700, atk: 26, def: 9, rank: 'grand_marshal' }, 40);
  for (const assets of [fakeAssets, null]) {
    const soldier = new ShadowSoldier(shadows.getCombatStats(record), 100, 100, assets);
    soldier.attackFlash = 0.2; // trước đây đòn đánh làm quầng sáng mạnh hơn
    const { ctx, calls, sets } = recordingCtxWithSets();
    soldier.render(ctx);
    assert.equal(sets.some(([prop, value]) => prop === 'shadowBlur' && value > 0), false, assets ? 'bản ảnh' : 'bản dự phòng');
    assert.equal(sets.some(([prop]) => prop === 'shadowColor'), false);
    const ring = calls.some(([name, , , r]) => name === 'arc' && r === soldier.radius + 3);
    assert.equal(ring, false, 'không còn vòng ngoài màu cấp bậc');
    assert.ok(calls.some(([name]) => name === 'fill'), 'thân vẫn được vẽ');
  }
});

test('Quân bóng đi chậm hơn người chơi (trừ Sát thủ chỉ nhanh hơn chút)', () => {
  for (const [roleId, role] of Object.entries(SHADOW_ROLES)) {
    const limit = roleId === 'assassin' ? PLAYER_BASE.spd * 1.1 : PLAYER_BASE.spd;
    assert.ok(role.speed <= limit, `${roleId}: ${role.speed} <= ${limit}`);
  }
});

test('Quân bóng đứng yên: hình vẽ không nhấp nhô theo thời gian', () => {
  const shadows = new ShadowSystem();
  const record = shadows.recruit({ sourceId: 'swarm_king', name: 'Kiến', maxHp: 700, atk: 26, def: 9, rank: 'grand_marshal' }, 40);
  for (const assets of [fakeAssets, null]) {
    const soldier = new ShadowSoldier(shadows.getCombatStats(record), 100, 100, assets);
    const snapshot = (age) => {
      soldier.age = age;
      const { ctx, calls } = recordingCtxWithSets();
      soldier.render(ctx);
      return JSON.stringify(calls);
    };
    assert.equal(snapshot(0), snapshot(0.4), assets ? 'bản ảnh' : 'bản dự phòng');
    assert.equal(snapshot(0), snapshot(1.1));
  }
});

test('Quân bóng: không vẽ vương miện ở bất kỳ cấp bậc nào', () => {
  const shadows = new ShadowSystem();
  const record = shadows.recruit({ sourceId: 'swarm_king', name: 'Kiến', maxHp: 700, atk: 26, def: 9, rank: 'grand_marshal' }, 40);
  for (const assets of [fakeAssets, null]) {
    const soldier = new ShadowSoldier(shadows.getCombatStats(record), 100, 100, assets);
    assert.ok(soldier.rankTier >= 4);
    const { ctx, calls } = recordingCtxWithSets();
    soldier.render(ctx);
    assert.equal(calls.some(([name]) => name === 'moveTo'), false, assets ? 'bản ảnh' : 'bản dự phòng');
  }
});

test('Quái thường: sói và goblin có hình + bảng đi bộ, file tồn tại, nằm trong manifest', () => {
  for (const id of ['goblin', 'wolf']) {
    assert.equal(MONSTERS[id].sprite, id);
    const spec = CREATURE_SPRITES[id];
    assert.ok(spec?.walk, `${id} có bảng đi bộ`);
    assert.equal(ASSET_MANIFEST[creatureKey(id)], spec.src);
    assert.ok(existsSync(new URL(`../${spec.src}`, import.meta.url)), `thiếu ảnh đơn ${id}`);
    assert.ok(existsSync(new URL(`../${spec.walk.src}`, import.meta.url)), `thiếu bảng đi bộ ${id}`);
  }
  // Quái chưa có hình (orc, bộ xương, hiệp sĩ bóng) vẫn dùng hình tròn dự phòng
  for (const id of ['orc', 'skeleton', 'shadow_knight']) assert.equal(MONSTERS[id].sprite, undefined);
});

test('Quái thường có ảnh: vẽ bằng drawImage, đang đi thì phát khung đi bộ, không có ảnh thì dùng hình tròn', () => {
  for (const id of ['goblin', 'wolf']) {
    const withArt = new Monster(id, 1, 300, 300, undefined, fakeAssets);
    assert.ok(withArt.art, id);
    const idle = recordingCtx();
    withArt.render(idle.ctx);
    assert.ok(idle.calls.some(([name]) => name === 'drawImage'));

    // Di chuyển -> trackWalk tăng walkTime -> vẽ bằng cắt khung (drawImage 9 tham số)
    const bounds = { width: 960, height: 540 };
    withArt.update(0.05, bounds); // lần đầu chỉ ghi nhận vị trí
    withArt.x += 10;
    withArt.update(0.05, bounds);
    assert.ok(withArt.walkTime > 0, 'đang đi');
    const moving = recordingCtx();
    withArt.render(moving.ctx);
    assert.ok(moving.calls.some(([name, ...args]) => name === 'drawImage' && args.length === 9), 'phát khung đi bộ');

    const without = new Monster(id, 1, 300, 300);
    assert.equal(without.art, null);
    const plain = recordingCtx();
    without.render(plain.ctx);
    assert.ok(!plain.calls.some(([name]) => name === 'drawImage'));
    assert.ok(plain.calls.some(([name]) => name === 'arc'));
  }
});

test('BattleScene truyền assets cho quái sinh ra (quái thường và quái boss triệu hồi)', () => {
  const assets = fakeAssets;
  const game = {
    width: 960, height: 540, assets,
    tower: { highestCleared: 0 },
    progression: { getCombatStats: () => ({ maxHp: 100, maxMp: 50, atk: 10, def: 0, crit: 0, spd: 160 }), skills: {} },
    equipment: { getBonus: () => ({}) },
    shadows: { squadRecords: () => [], getCombatStats: () => null, getSquad: () => [] },
    input: { isDown: () => false, wasPressed: () => false, getMoveAxis: () => ({ x: 0, y: 0 }) },
    scenes: { change() {} },
    save: () => true,
  };
  const scene = Object.create(BattleScene.prototype);
  scene.game = game;
  scene.floor = 1;
  scene.bounds = { width: 960, height: 540 };
  scene.monsters = [];
  scene.effects = { addRing() {} };
  const boss = { x: 480, y: 120, radius: 30 };
  scene.handleBossSummon(boss, { type: 'wolf', count: 2 });
  assert.equal(scene.monsters.length, 2);
  for (const m of scene.monsters) {
    assert.ok(m.art, 'sói triệu hồi có hình');
    assert.equal(m.summoned, true);
  }
});

test('Bảng tấn công: sói và goblin có khai báo + file; khung theo giai đoạn gồng / hồi chiêu', () => {
  for (const id of ['goblin', 'wolf']) {
    const spec = CREATURE_SPRITES[id].attack;
    assert.ok(spec, id);
    assert.equal(ASSET_MANIFEST[`sprite_${id}_attack`], spec.src);
    assert.ok(existsSync(new URL(`../${spec.src}`, import.meta.url)), `thiếu bảng tấn công ${id}`);
  }
  const art = { attack: {} };
  assert.equal(attackFrameIndex(art, 'windup', 0), 0);
  assert.equal(attackFrameIndex(art, 'windup', 0.99), 7);
  assert.equal(attackFrameIndex(art, 'recover', 0), 8, 'khung ra đòn ngay khi đòn trúng');
  assert.equal(attackFrameIndex(art, 'recover', 1), 15);
  assert.equal(attackFrameIndex(art, null, 0), -1);
  assert.equal(attackFrameIndex({}, 'windup', 0.5), -1, 'không có bảng thì -1');
});

test('Quái đang đánh: vẽ khung bảng tấn công theo tiến độ gồng; boss / quái không bảng tấn công không bị ảnh hưởng', () => {
  const m = new Monster('goblin', 1, 300, 300, undefined, fakeAssets);
  assert.equal(m.attackFrame, -1);
  m.state = 'attack';
  m.attackPhase = 'windup';
  m.stateTimer = m.windup; // vừa bắt đầu gồng
  assert.equal(m.attackFrame, 0);
  m.stateTimer = m.windup * 0.5;
  assert.equal(m.attackFrame, 4);
  m.attackPhase = 'recover';
  m.stateTimer = m.recoverTime;
  assert.equal(m.attackFrame, 8);
  const { ctx, calls } = recordingCtx();
  m.render(ctx);
  assert.ok(calls.some(([name, ...args]) => name === 'drawImage' && args.length === 9));
  const boss = new Boss('frost_bear', 400, 120, {}, fakeAssets);
  boss.state = 'attack'; boss.attackPhase = 'windup'; boss.stateTimer = 0.2;
  assert.equal(boss.attackFrame, -1);
});

test('Nhịp bước theo tốc độ thật: đi nhanh hơn tốc độ gốc thì khung đi bộ phát nhanh theo (kẹp 0.4..2)', () => {
  assert.equal(walkRate(100, 100), 1);
  assert.equal(walkRate(150, 100), 1.5, 'đuổi kịp x1.5');
  assert.equal(walkRate(900, 100), 2, 'bị đẩy lùi: kẹp tối đa');
  assert.equal(walkRate(10, 100), 0.4);
  assert.equal(walkRate(100, 0), 1, 'không có tốc độ gốc thì giữ nhịp cũ');

  const fast = { x: 0, y: 0, speed: 100 };
  const slow = { x: 0, y: 0, speed: 100 };
  trackWalk(fast, 0.1); trackWalk(slow, 0.1);
  for (let i = 0; i < 10; i += 1) {
    fast.x += 15; slow.x += 10; // 150 px/s so với 100 px/s trong 0.1 s mỗi bước
    trackWalk(fast, 0.1); trackWalk(slow, 0.1);
  }
  assert.ok(Math.abs(fast.walkTime / slow.walkTime - 1.5) < 1e-6);
});
