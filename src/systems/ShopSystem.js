// Cửa hàng vàng: kiểm tra, trừ vàng, trao hàng và đếm lượt mua trong ngày. Không Canvas, không DOM.

import { SHOP_ITEMS } from '../data/shopData.js';
import { EQUIPMENT } from '../data/equipmentData.js';
import { LOOT } from '../data/lootData.js';
import { STONE } from '../data/ascensionData.js';
import { rollItem, collectDrop } from './LootSystem.js';
import { dateKey } from './QuestSystem.js';
import { toInteger } from '../utils/MathUtils.js';
import { MAX_BOOKS } from './ShadowSystem.js';

export class ShopSystem {
  constructor() {
    this.day = null;
    this.bought = {}; // id món -> số lần đã mua trong ngày
  }

  ensureToday(now = Date.now()) {
    const day = dateKey(now);
    if (this.day === day) return;
    this.day = day;
    this.bought = {};
  }

  /** Số lần còn mua được hôm nay (Infinity nếu không giới hạn). */
  remaining(id, now = Date.now()) {
    this.ensureToday(now);
    const item = SHOP_ITEMS[id];
    if (!item) return 0;
    return item.daily ? Math.max(0, item.daily - (this.bought[id] ?? 0)) : Infinity;
  }

  /** Lý do không mua được, hoặc null nếu mua được. */
  blocked(id, { progression, shadows, inventory }, now = Date.now()) {
    const item = SHOP_ITEMS[id];
    if (!item) return 'invalid';
    if (this.remaining(id, now) <= 0) return 'limit';
    const { book, stones, chest } = item.give;
    if (book && shadows.books[book] >= MAX_BOOKS) return 'full';
    if (stones && shadows.stones + stones > STONE.max) return 'full';
    if (chest && inventory.size >= LOOT.bagLimit) return 'full';
    if (progression.gold < item.price) return 'gold';
    return null;
  }

  /**
   * @returns {{ok:false, reason:'invalid'|'limit'|'full'|'gold'} | {ok:true, name:string, price:number, itemId?:string}}
   *   itemId: trang bị nhận được khi mở rương
   */
  buy(id, context, { rng = Math.random, floor = 1, now = Date.now() } = {}) {
    const reason = this.blocked(id, context, now);
    if (reason) return { ok: false, reason };
    const item = SHOP_ITEMS[id];
    const { progression, shadows, inventory } = context;
    progression.gold -= item.price;
    if (item.daily) this.bought[id] = (this.bought[id] ?? 0) + 1;
    const result = { ok: true, name: item.name, price: item.price };
    if (item.give.book) shadows.addBooks({ [item.give.book]: 1 });
    if (item.give.stones) shadows.addStones(item.give.stones);
    if (item.give.chest) {
      const drop = rollItem({ floor }, rng);
      result.itemId = collectDrop(drop, { inventory, progression }).itemId;
      result.name = EQUIPMENT[drop.itemId].name;
    }
    return result;
  }

  toData() {
    return { day: this.day, bought: { ...this.bought } };
  }

  static fromData(data) {
    const shop = new ShopSystem();
    if (!data || typeof data !== 'object' || typeof data.day !== 'string') return shop;
    shop.day = data.day;
    for (const [id, item] of Object.entries(SHOP_ITEMS)) {
      if (!item.daily) continue;
      const count = toInteger(data.bought?.[id], 0, item.daily, 0);
      if (count > 0) shop.bought[id] = count;
    }
    return shop;
  }
}
