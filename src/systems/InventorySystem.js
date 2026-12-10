// Túi đồ: danh sách id trang bị đang sở hữu. Mỗi món chỉ có một bản
// (TowerSystem đã chặn nhận lặp trang bị tầng). Việc đang mặc món nào do EquipmentSystem giữ.

import { EQUIPMENT } from '../data/equipmentData.js';
import { FORGE, enhancedStats } from '../data/forgeData.js';

export class InventorySystem {
  constructor(catalog = EQUIPMENT) {
    this.catalog = catalog;
    this.items = [];
    this.levels = {}; // itemId -> cấp cường hóa (chỉ lưu món > 0)
  }

  has(itemId) {
    return this.items.includes(itemId);
  }

  /** Thêm món đồ. Trả về false nếu id không có trong dữ liệu hoặc đã sở hữu. */
  add(itemId) {
    if (!this.catalog[itemId] || this.has(itemId)) return false;
    this.items.push(itemId);
    return true;
  }

  remove(itemId) {
    const index = this.items.indexOf(itemId);
    if (index === -1) return false;
    this.items.splice(index, 1);
    delete this.levels[itemId];
    return true;
  }

  /** Cấp cường hóa (0 nếu chưa cường hóa hoặc không sở hữu). */
  getLevel(itemId) {
    return this.has(itemId) ? this.levels[itemId] ?? 0 : 0;
  }

  setLevel(itemId, level) {
    if (!this.has(itemId)) return false;
    const clamped = Math.max(0, Math.min(FORGE.maxLevel, Math.floor(level) || 0));
    if (clamped > 0) this.levels[itemId] = clamped;
    else delete this.levels[itemId];
    return true;
  }

  /** Chỉ số thực tế của món (đã tính cường hóa). null nếu id không có trong dữ liệu. */
  getStats(itemId) {
    const item = this.catalog[itemId];
    return item ? enhancedStats(item, this.getLevel(itemId)) : null;
  }

  /** Danh sách dữ liệu đầy đủ của các món đang có, có thể lọc theo ô trang bị. */
  list(slot = null) {
    return this.items
      .map((id) => this.catalog[id])
      .filter((item) => !slot || item.slot === slot);
  }

  toData() {
    return { items: [...this.items], levels: { ...this.levels } };
  }

  /** Bỏ qua id lạ và id trùng. */
  static fromData(data, catalog = EQUIPMENT) {
    if (!data || typeof data !== 'object') throw new Error('Dữ liệu túi đồ không hợp lệ');
    const inventory = new InventorySystem(catalog);
    if (Array.isArray(data.items)) {
      for (const id of data.items) if (typeof id === 'string') inventory.add(id);
    }
    if (data.levels && typeof data.levels === 'object') {
      for (const [id, level] of Object.entries(data.levels)) {
        if (Number.isFinite(level)) inventory.setLevel(id, level); // bỏ qua món không sở hữu, kẹp 0..max
      }
    }
    return inventory;
  }
}
