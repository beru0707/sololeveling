import test from 'node:test';
import assert from 'node:assert/strict';
import { ShopSystem } from '../src/systems/ShopSystem.js';
import { InventorySystem } from '../src/systems/InventorySystem.js';
import { ProgressionSystem } from '../src/systems/ProgressionSystem.js';
import { ShadowSystem } from '../src/systems/ShadowSystem.js';
import { SHOP_ITEMS } from '../src/data/shopData.js';
import { LOOT } from '../src/data/lootData.js';
import { rarityWeights } from '../src/systems/LootSystem.js';

const DAY1 = new Date(2026, 11, 23, 10).getTime();
const DAY2 = new Date(2026, 11, 24, 10).getTime();
const context = (gold = 100000) => {
  const progression = new ProgressionSystem();
  progression.gold = gold;
  return { progression, inventory: new InventorySystem(), shadows: new ShadowSystem() };
};

test('Mua sách và đá: trừ vàng, cộng vào kho; thiếu vàng thì không đổi gì', () => {
  const shop = new ShopSystem();
  const ctx = context(400);
  assert.equal(shop.buy('book_small', ctx, { now: DAY1 }).ok, true);
  assert.equal(shop.buy('stone', ctx, { now: DAY1 }).ok, true);
  assert.equal(ctx.shadows.books.small, 1);
  assert.equal(ctx.shadows.stones, 1);
  assert.equal(ctx.progression.gold, 400 - 120 - 250);
  assert.equal(shop.buy('book_large', ctx, { now: DAY1 }).reason, 'gold');
  assert.equal(ctx.progression.gold, 30);
  assert.equal(shop.buy('khong_co', ctx).reason, 'invalid');
});

test('Giới hạn ngày: hết lượt thì chặn, sang ngày mới mở lại, lưu / tải giữ lượt đã mua', () => {
  const shop = new ShopSystem();
  const ctx = context();
  for (let i = 0; i < SHOP_ITEMS.stone.daily; i += 1) assert.ok(shop.buy('stone', ctx, { now: DAY1 }).ok);
  assert.equal(shop.buy('stone', ctx, { now: DAY1 }).reason, 'limit');
  const loaded = ShopSystem.fromData(JSON.parse(JSON.stringify(shop.toData())));
  assert.equal(loaded.remaining('stone', DAY1), 0);
  assert.equal(loaded.remaining('stone', DAY2), SHOP_ITEMS.stone.daily);
  assert.equal(ShopSystem.fromData({ day: '2026-12-23', bought: { stone: 999, la: 1 } }).bought.la, undefined);
});

test('Rương vào túi đồ; túi đầy thì không bán', () => {
  const shop = new ShopSystem();
  const ctx = context();
  const got = shop.buy('chest', ctx, { rng: () => 0, floor: 1, now: DAY1 });
  assert.equal(ctx.inventory.has(got.itemId), true);
  while (ctx.inventory.size < LOOT.bagLimit) ctx.inventory.addCopy('hunter_hood');
  assert.equal(shop.buy('chest', ctx, { now: DAY1 }).reason, 'full');
});

test('Giá rương cao hơn giá bán lại trung bình ở mọi mức tầng', () => {
  for (const floor of [1, 10, 30, 60, 100]) {
    const weights = rarityWeights(floor);
    const total = Object.values(weights).reduce((a, b) => a + b, 0);
    const value = Object.entries(weights).reduce((sum, [r, w]) => sum + (LOOT.sellPrice[r] * w) / total, 0);
    assert.ok(value < SHOP_ITEMS.chest.price, `tầng ${floor}`);
  }
});
