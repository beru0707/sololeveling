// Bệ Rèn: cường hóa trang bị bằng vàng. Cấp cường hóa nằm trong InventorySystem (lưu theo túi đồ).
// Hàm thuần: nhận ngữ cảnh { inventory, progression } và `rng` để test được.

import { EQUIPMENT } from '../data/equipmentData.js';
import { FORGE, enhanceCost, enhanceRate, reforgeCost, rollAffixes } from '../data/forgeData.js';

/** Thông tin cường hóa hiện tại của một món (null nếu không sở hữu). */
export function getEnhanceInfo(itemId, { inventory }) {
  const item = EQUIPMENT[itemId];
  if (!item || !inventory.has(itemId)) return null;
  const level = inventory.getLevel(itemId);
  const maxed = level >= FORGE.maxLevel;
  return {
    item,
    level,
    maxed,
    cost: maxed ? 0 : enhanceCost(item, level),
    rate: maxed ? 0 : enhanceRate(level),
  };
}

/**
 * Thử cường hóa. Luôn trừ vàng khi đã thử (kể cả thất bại).
 * @returns {{ok:false, reason:'missing'|'max'|'gold'} | {ok:true, success:boolean, level:number, cost:number}}
 */
export function enhanceItem(itemId, { inventory, progression }, rng = Math.random) {
  const info = getEnhanceInfo(itemId, { inventory });
  if (!info) return { ok: false, reason: 'missing' };
  if (info.maxed) return { ok: false, reason: 'max' };
  if (progression.gold < info.cost) return { ok: false, reason: 'gold' };
  progression.gold -= info.cost;
  const success = rng() < info.rate;
  if (success) inventory.setLevel(itemId, info.level + 1);
  return { ok: true, success, level: inventory.getLevel(itemId), cost: info.cost };
}

/** Thông tin tái rèn: chi phí và các dòng phụ hiện tại (null nếu không sở hữu). */
export function getReforgeInfo(itemId, { inventory }) {
  const item = EQUIPMENT[itemId];
  if (!item || !inventory.has(itemId)) return null;
  return { item, cost: reforgeCost(item), affixes: inventory.getAffixes(itemId) };
}

/**
 * Tái rèn: trừ vàng và tung bộ dòng phụ mới. Chưa áp dụng: người chơi chọn Giữ (applyReforge) hoặc Bỏ.
 * @returns {{ok:false, reason:'missing'|'gold'} | {ok:true, cost:number, old:object, next:object}}
 */
export function reforgeItem(itemId, { inventory, progression }, rng = Math.random) {
  const info = getReforgeInfo(itemId, { inventory });
  if (!info) return { ok: false, reason: 'missing' };
  if (progression.gold < info.cost) return { ok: false, reason: 'gold' };
  progression.gold -= info.cost;
  return { ok: true, cost: info.cost, old: info.affixes, next: rollAffixes(info.item, rng) };
}

/** Giữ kết quả tái rèn: thay các dòng phụ của món bằng bộ mới. */
export function applyReforge(itemId, affixes, { inventory }) {
  return inventory.setAffixes(itemId, affixes);
}
