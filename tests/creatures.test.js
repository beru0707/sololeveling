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
