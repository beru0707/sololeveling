// Trang bị: mặc / tháo, tính chỉ số cộng thêm, kiểm tra món đang mặc.
// Món phải có trong InventorySystem mới mặc được; mặc món mới vào ô đã có đồ sẽ thay món cũ.

import { EQUIPMENT, SLOTS, EMPTY_BONUS } from '../data/equipmentData.js';

export class EquipmentSystem {
  constructor(inventory, catalog = EQUIPMENT) {
    this.inventory = inventory;
    this.catalog = catalog;
    this.equipped = {}; // slot -> itemId | null
    for (const slot of SLOTS) this.equipped[slot] = null;
  }

  getEquipped(slot) {
    const id = this.equipped[slot];
    return id ? this.catalog[id] : null;
  }

  isEquipped(itemId) {
    return Object.values(this.equipped).includes(itemId);
  }

  /** @returns {boolean} false nếu chưa sở hữu hoặc id không hợp lệ */
  equip(itemId) {
    const item = this.catalog[itemId];
    if (!item || !this.inventory.has(itemId)) return false;
    this.equipped[item.slot] = itemId;
    return true;
  }

  /** Tháo đồ ở ô `slot`. Trả về false nếu ô đang trống. */
  unequip(slot) {
    if (!this.equipped[slot]) return false;
    this.equipped[slot] = null;
    return true;
  }

  /**
   * Chênh lệch chỉ số nếu mặc `itemId` (so với món đang ở cùng ô; ô trống tính như 0).
   * Khóa trùng với chỉ số nhân vật: atk, def, maxHp, crit. null nếu id không hợp lệ.
   */
  previewDiff(itemId) {
    const item = this.catalog[itemId];
    if (!item) return null;
    const next = this.inventory.getStats(itemId);
    const oldId = this.equipped[item.slot];
    const old = oldId ? this.inventory.getStats(oldId) : null;
    const delta = (key) => (next[key] ?? 0) - (old?.[key] ?? 0);
    return { atk: delta('atk'), def: delta('def'), maxHp: delta('hp'), crit: delta('crit') };
  }

  /** Tổng chỉ số cộng thêm của mọi món đang mặc. */
  getBonus() {
    const bonus = { ...EMPTY_BONUS };
    for (const slot of SLOTS) {
      const id = this.equipped[slot];
      const stats = id ? this.inventory.getStats(id) : null;
      if (!stats) continue;
      bonus.atk += stats.atk;
      bonus.def += stats.def;
      bonus.hp += stats.hp;
      bonus.crit += stats.crit;
    }
    return bonus;
  }

  toData() {
    return { equipped: { ...this.equipped } };
  }

  /** Chỉ mặc lại món có trong túi đồ và đúng ô; còn lại để trống. */
  static fromData(data, inventory, catalog = EQUIPMENT) {
    if (!data || typeof data !== 'object') throw new Error('Dữ liệu trang bị không hợp lệ');
    const equipment = new EquipmentSystem(inventory, catalog);
    const saved = data.equipped && typeof data.equipped === 'object' ? data.equipped : {};
    for (const slot of SLOTS) {
      const id = saved[slot];
      if (typeof id === 'string' && catalog[id]?.slot === slot) equipment.equip(id);
    }
    return equipment;
  }
}
