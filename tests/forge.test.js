import test from 'node:test';
import assert from 'node:assert/strict';
import { InventorySystem } from '../src/systems/InventorySystem.js';
import { EquipmentSystem } from '../src/systems/EquipmentSystem.js';
import { ProgressionSystem } from '../src/systems/ProgressionSystem.js';
import { ShadowSystem } from '../src/systems/ShadowSystem.js';
import { SaveSystem } from '../src/systems/SaveSystem.js';
import { getEnhanceInfo, enhanceItem } from '../src/systems/ForgeSystem.js';
import { FORGE, enhancedStats, enhanceCost, enhanceRate } from '../src/data/forgeData.js';
import { EQUIPMENT } from '../src/data/equipmentData.js';

function setup(gold = 100000) {
  const inventory = new InventorySystem();
  const equipment = new EquipmentSystem(inventory);
  const progression = new ProgressionSystem();
  progression.gold = gold;
  inventory.add('ironfang_blade');
  return { inventory, equipment, progression };
}

test('enhancedStats: cấp 0 giữ chỉ số gốc, mỗi cấp tăng, chỉ số gốc 0 vẫn 0', () => {
  const item = EQUIPMENT.ironfang_blade;
  assert.deepEqual(enhancedStats(item, 0), { atk: item.atk, def: 0, hp: 0, crit: item.crit });
  let prev = item.atk;
  for (let lv = 1; lv <= FORGE.maxLevel; lv += 1) {
    const stats = enhancedStats(item, lv);
    assert.ok(stats.atk > prev, `ATK tăng ở +${lv}`);
    assert.equal(stats.def, 0);
    prev = stats.atk;
  }
  assert.deepEqual(enhancedStats(item, 99), enhancedStats(item, FORGE.maxLevel), 'kẹp ở cấp tối đa');
});

test('chi phí tăng theo cấp và độ hiếm; tỉ lệ giảm dần, 5 cấp đầu chắc chắn', () => {
  const rare = EQUIPMENT.ironfang_blade;
  const legend = EQUIPMENT.monarch_dagger;
  assert.ok(enhanceCost(rare, 5) > enhanceCost(rare, 4));
  assert.ok(enhanceCost(legend, 3) > enhanceCost(rare, 3));
  for (let lv = 0; lv < 5; lv += 1) assert.equal(enhanceRate(lv), 1);
  for (let lv = 1; lv < FORGE.maxLevel; lv += 1) assert.ok(enhanceRate(lv) <= enhanceRate(lv - 1));
});

test('enhanceItem: thành công tăng cấp và trừ vàng; thất bại giữ cấp nhưng vẫn trừ vàng', () => {
  const ctx = setup();
  const cost = getEnhanceInfo('ironfang_blade', ctx).cost;
  const ok = enhanceItem('ironfang_blade', ctx, () => 0);
  assert.deepEqual([ok.ok, ok.success, ok.level], [true, true, 1]);
  assert.equal(ctx.progression.gold, 100000 - cost);

  ctx.inventory.setLevel('ironfang_blade', 8);
  const before = ctx.progression.gold;
  const fail = enhanceItem('ironfang_blade', ctx, () => 0.999);
  assert.deepEqual([fail.ok, fail.success, fail.level], [true, false, 8]);
  assert.ok(ctx.progression.gold < before);
});

test('enhanceItem: từ chối khi thiếu vàng, đã tối đa hoặc không sở hữu (không trừ vàng)', () => {
  const poor = setup(1);
  assert.deepEqual(enhanceItem('ironfang_blade', poor, () => 0), { ok: false, reason: 'gold' });
  assert.equal(poor.progression.gold, 1);

  const max = setup();
  max.inventory.setLevel('ironfang_blade', FORGE.maxLevel);
  assert.deepEqual(enhanceItem('ironfang_blade', max, () => 0), { ok: false, reason: 'max' });
  assert.equal(max.progression.gold, 100000);

  assert.deepEqual(enhanceItem('monarch_dagger', setup(), () => 0), { ok: false, reason: 'missing' });
});

test('cường hóa làm tăng chỉ số người chơi và quân bóng đang mặc đồ đó', () => {
  const ctx = setup();
  ctx.equipment.equip('ironfang_blade');
  const base = ctx.equipment.getBonus().atk;
  ctx.inventory.setLevel('ironfang_blade', 5);
  assert.ok(ctx.equipment.getBonus().atk > base);
  assert.ok(ctx.equipment.previewDiff('ironfang_blade').atk === 0, 'món đang mặc không lệch so với chính nó');

  const shadows = new ShadowSystem();
  shadows.bindInventory(ctx.inventory);
  const record = { gear: { weapon: 'ironfang_blade' } };
  assert.equal(shadows.getGearBonus(record).atk, ctx.inventory.getStats('ironfang_blade').atk);
});

test('save: cấp cường hóa được lưu, làm sạch giá trị sai, mất khi món rời túi', () => {
  const ctx = setup();
  ctx.inventory.setLevel('ironfang_blade', 7);
  const restored = InventorySystem.fromData(JSON.parse(JSON.stringify(ctx.inventory.toData())));
  assert.equal(restored.getLevel('ironfang_blade'), 7);

  const dirty = InventorySystem.fromData({ items: ['ironfang_blade'], levels: { ironfang_blade: 999, monarch_dagger: 5, x: 'a' } });
  assert.equal(dirty.getLevel('ironfang_blade'), FORGE.maxLevel);
  assert.equal(dirty.getLevel('monarch_dagger'), 0, 'món không sở hữu bị bỏ');
  assert.deepEqual(InventorySystem.fromData({ items: ['ironfang_blade'] }).levels, {}, 'save cũ không có levels vẫn tải được');

  ctx.inventory.remove('ironfang_blade');
  assert.equal(ctx.inventory.getLevel('ironfang_blade'), 0);
  assert.ok(SaveSystem);
});
