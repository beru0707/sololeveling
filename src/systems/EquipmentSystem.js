// Trang bị: mặc / tháo, tính chỉ số cộng thêm, kiểm tra món đang mặc.
// Món phải có trong InventorySystem mới mặc được; mặc món mới vào ô đã có đồ sẽ thay món cũ.

import { SLOTS, EMPTY_BONUS, setBonus } from '../data/equipmentData.js';

export class EquipmentSystem {
  constructor(inventory) {
    this.inventory = inventory;
    this.equipped = {}; // slot -> itemId | null
    for (const slot of SLOTS) this.equipped[slot] = null;
  }

  getEquipped(slot) {
    const id = this.equipped[slot];
    return id ? this.inventory.getItem(id) : null;
  }

  isEquipped(itemId) {
    return Object.values(this.equipped).includes(itemId);
  }

  /** @returns {boolean} false nếu chưa sở hữu hoặc id không hợp lệ */
  equip(itemId) {
    const item = this.inventory.getItem(itemId);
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
   * Chênh lệch chỉ số nếu mặc `itemId`, tính cả bộ trang bị được hoặc mất.
   * Khóa trùng với chỉ số nhân vật: atk, def, maxHp, crit. null nếu id không hợp lệ.
   */
  previewDiff(itemId) {
    const item = this.inventory.getItem(itemId);
    if (!item) return null;
    const next = this.bonusFor({ ...this.equipped, [item.slot]: itemId });
    const old = this.getBonus();
    const delta = (key) => next[key] - old[key];
    return { atk: delta('atk'), def: delta('def'), maxHp: delta('hp'), crit: Math.round(delta('crit') * 10000) / 10000 };
  }

  /** Tổng chỉ số cộng thêm của mọi món đang mặc (gồm thưởng bộ). */
  getBonus() {
    return this.bonusFor(this.equipped);
  }

  bonusFor(equipped) {
    const worn = SLOTS.map((slot) => equipped[slot]).filter(Boolean);
    const bonus = setBonus(worn.map((id) => this.inventory.getItem(id)));
    for (const id of worn) {
      const stats = this.inventory.getStats(id);
      if (!stats) continue;
      for (const key of Object.keys(EMPTY_BONUS)) bonus[key] += stats[key];
    }
    return bonus;
  }

  toData() {
    return { equipped: { ...this.equipped } };
  }

  /** Chỉ mặc lại món có trong túi đồ và đúng ô; còn lại để trống. */
  static fromData(data, inventory) {
    if (!data || typeof data !== 'object') throw new Error('Dữ liệu trang bị không hợp lệ');
    const equipment = new EquipmentSystem(inventory);
    const saved = data.equipped && typeof data.equipped === 'object' ? data.equipped : {};
    for (const slot of SLOTS) {
      const id = saved[slot];
      if (inventory.getItem(id)?.slot === slot) equipment.equip(id);
    }
    return equipment;
  }
}
