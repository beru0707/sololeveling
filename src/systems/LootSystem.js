// Đồ rơi ngẫu nhiên và bán trang bị. Hàm thuần, nhận `rng` để test được.

import { EQUIPMENT } from '../data/equipmentData.js';
import { LOOT } from '../data/lootData.js';
import { rollAffixes } from '../data/forgeData.js';

/** Trọng số độ hiếm ở một tầng (boss được nhân thêm). */
export function rarityWeights(floor, boss = false, loot = LOOT) {
  const bracket = loot.brackets.find((entry) => floor <= entry.maxFloor) ?? loot.brackets.at(-1);
  return Object.fromEntries(Object.entries(bracket.weights)
    .map(([rarity, weight]) => [rarity, weight * (boss ? loot.bossWeight[rarity] ?? 1 : 1)]));
}

function pickWeighted(weights, rng) {
  const entries = Object.entries(weights);
  let roll = rng() * entries.reduce((sum, [, weight]) => sum + weight, 0);
  for (const [key, weight] of entries) {
    roll -= weight;
    if (roll < 0) return key;
  }
  return entries.at(-1)[0];
}

/** @returns {{itemId:string, affixes:object|null}|null} món rơi ra sau một trận thắng */
export function rollDrop({ floor, boss = false }, rng = Math.random) {
  if (rng() >= LOOT.dropChance[boss ? 'boss' : 'normal']) return null;
  return rollItem({ floor, boss }, rng);
}

/** Một món ngẫu nhiên theo bảng độ hiếm của tầng (đồ rơi và rương ở cửa hàng). */
export function rollItem({ floor, boss = false }, rng = Math.random) {
  const rarity = pickWeighted(rarityWeights(floor, boss), rng);
  const pool = Object.values(EQUIPMENT).filter((item) => item.rarity === rarity);
  if (pool.length === 0) return null;
  const item = pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
  const affixes = rng() < LOOT.affixChance ? rollAffixes(item, rng) : null;
  return { itemId: item.id, affixes };
}

export function sellPrice(itemId, inventory) {
  const item = inventory.getItem(itemId);
  if (!item || !inventory.has(itemId)) return 0;
  return Math.round(LOOT.sellPrice[item.rarity] * (1 + LOOT.sellPerLevel * inventory.getLevel(itemId)));
}

/**
 * Đưa đồ rơi vào túi; túi đầy thì đổi thành vàng.
 * @returns {{itemId:string, baseId:string, sold:number}}
 */
export function collectDrop(drop, { inventory, progression }) {
  if (inventory.size >= LOOT.bagLimit) {
    const sold = LOOT.sellPrice[EQUIPMENT[drop.itemId].rarity];
    progression.gold += sold;
    return { itemId: drop.itemId, baseId: drop.itemId, sold };
  }
  const uid = inventory.addCopy(drop.itemId);
  if (drop.affixes) inventory.setAffixes(uid, drop.affixes);
  return { itemId: uid, baseId: drop.itemId, sold: 0 };
}

/**
 * Bán một món không ai đang mặc.
 * @returns {{ok:false, reason:'missing'|'player'|'taken'} | {ok:true, gold:number}}
 */
export function sellItem(itemId, { inventory, equipment, shadows, progression }) {
  if (!inventory.has(itemId)) return { ok: false, reason: 'missing' };
  if (equipment.isEquipped(itemId)) return { ok: false, reason: 'player' };
  if (shadows.getGearOwner(itemId)) return { ok: false, reason: 'taken' };
  const gold = sellPrice(itemId, inventory);
  inventory.remove(itemId);
  progression.gold += gold;
  return { ok: true, gold };
}
