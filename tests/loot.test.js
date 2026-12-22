import test from 'node:test';
import assert from 'node:assert/strict';
import { EQUIPMENT, SETS, SLOTS, setBonus } from '../src/data/equipmentData.js';
import { LOOT } from '../src/data/lootData.js';
import { InventorySystem } from '../src/systems/InventorySystem.js';
import { EquipmentSystem } from '../src/systems/EquipmentSystem.js';
import { ProgressionSystem } from '../src/systems/ProgressionSystem.js';
import { ShadowSystem } from '../src/systems/ShadowSystem.js';
import { rollDrop, collectDrop, sellItem, sellPrice, rarityWeights } from '../src/systems/LootSystem.js';

const context = () => {
  const inventory = new InventorySystem();
  return { inventory, equipment: new EquipmentSystem(inventory), shadows: new ShadowSystem(), progression: new ProgressionSystem() };
};

test('Mỗi bộ có đủ một món cho từng ô', () => {
  for (const setId of Object.keys(SETS)) {
    const slots = Object.values(EQUIPMENT).filter((item) => item.set === setId).map((item) => item.slot).sort();
    assert.deepEqual(slots, [...SLOTS].sort(), setId);
  }
});

test('Thưởng bộ cộng dồn theo mốc và tính trong chỉ số, xem trước', () => {
  const { inventory, equipment } = context();
  ['hunter_blade', 'hunter_hood', 'leather_armor', 'hunter_charm'].forEach((id) => inventory.add(id));
  equipment.equip('hunter_blade');
  assert.equal(equipment.getBonus().atk, 4);
  assert.equal(equipment.previewDiff('hunter_hood').def, 2 + 3);
  ['hunter_hood', 'leather_armor', 'hunter_charm'].forEach((id) => equipment.equip(id));
  assert.equal(equipment.getBonus().atk, 4 + 1 + 8);
  assert.equal(equipment.getBonus().hp, 15 + 10 + 10 + 30);
  assert.deepEqual(setBonus([]), { atk: 0, def: 0, hp: 0, crit: 0 });
});

test('Bản sao có cấp cường hóa và dòng phụ riêng, lưu / tải giữ nguyên', () => {
  const { inventory } = context();
  assert.equal(inventory.addCopy('shade_ring'), 'shade_ring');
  assert.equal(inventory.addCopy('shade_ring'), 'shade_ring#2');
  inventory.setLevel('shade_ring#2', 3);
  assert.equal(inventory.getLevel('shade_ring'), 0);
  const loaded = InventorySystem.fromData(JSON.parse(JSON.stringify(inventory.toData())));
  assert.deepEqual(loaded.items, ['shade_ring', 'shade_ring#2']);
  assert.equal(loaded.getLevel('shade_ring#2'), 3);
  assert.deepEqual(InventorySystem.fromData({ items: ['shade_ring#1', 'nope#2', 'shade_ring#x'] }).items, []);
});

test('Đồ rơi theo tỉ lệ, độ hiếm theo tầng', () => {
  assert.equal(rollDrop({ floor: 1 }, () => 0.99), null);
  assert.equal(EQUIPMENT[rollDrop({ floor: 1 }, () => 0).itemId].rarity, 'common');
  assert.equal(rarityWeights(1).legendary, undefined);
  assert.ok(rarityWeights(50, true).epic > rarityWeights(50).epic);
});

test('Túi đầy thì đồ rơi đổi thành vàng', () => {
  const ctx = context();
  for (let i = 0; i < LOOT.bagLimit; i += 1) ctx.inventory.addCopy('hunter_hood');
  const got = collectDrop({ itemId: 'shade_ring', affixes: null }, ctx);
  assert.equal(got.sold, LOOT.sellPrice.epic);
  assert.equal(ctx.inventory.size, LOOT.bagLimit);
  assert.equal(ctx.progression.gold, LOOT.sellPrice.epic);
});

test('Bán đồ: không bán món đang mặc, giá tính cấp cường hóa', () => {
  const ctx = context();
  ctx.inventory.add('shade_ring');
  ctx.equipment.equip('shade_ring');
  assert.equal(sellItem('shade_ring', ctx).reason, 'player');
  ctx.equipment.unequip('accessory');
  ctx.inventory.setLevel('shade_ring', 2);
  assert.equal(sellPrice('shade_ring', ctx.inventory), LOOT.sellPrice.epic * 2);
  assert.equal(sellItem('shade_ring', ctx).gold, LOOT.sellPrice.epic * 2);
  assert.equal(ctx.inventory.size, 0);
});
