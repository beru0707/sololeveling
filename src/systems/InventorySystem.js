// Túi đồ: danh sách id trang bị đang sở hữu. Mỗi món chỉ có một bản
// (TowerSystem đã chặn nhận lặp trang bị tầng). Việc đang mặc món nào do EquipmentSystem giữ.

import { EQUIPMENT } from '../data/equipmentData.js';

export class InventorySystem {
  constructor(catalog = EQUIPMENT) {
    this.catalog = catalog;
    this.items = [];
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
    return true;
  }

  /** Danh sách dữ liệu đầy đủ của các món đang có, có thể lọc theo ô trang bị. */
  list(slot = null) {
    return this.items
      .map((id) => this.catalog[id])
      .filter((item) => !slot || item.slot === slot);
  }

  toData() {
    return { items: [...this.items] };
  }

  /** Bỏ qua id lạ và id trùng. */
  static fromData(data, catalog = EQUIPMENT) {
    if (!data || typeof data !== 'object') throw new Error('Dữ liệu túi đồ không hợp lệ');
    const inventory = new InventorySystem(catalog);
    if (Array.isArray(data.items)) {
      for (const id of data.items) if (typeof id === 'string') inventory.add(id);
    }
    return inventory;
  }
}
