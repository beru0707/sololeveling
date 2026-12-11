// Túi đồ: danh sách id trang bị đang sở hữu. Mỗi món chỉ có một bản
// (TowerSystem đã chặn nhận lặp trang bị tầng). Việc đang mặc món nào do EquipmentSystem giữ.

import { EQUIPMENT } from '../data/equipmentData.js';
import { FORGE, REFORGE, enhancedStats, affixMax } from '../data/forgeData.js';

export class InventorySystem {
  constructor(catalog = EQUIPMENT) {
    this.catalog = catalog;
    this.items = [];
    this.levels = {}; // itemId -> cấp cường hóa (chỉ lưu món > 0)
    this.affixes = {}; // itemId -> { chỉSố: giá trị } do tái rèn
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
    delete this.affixes[itemId];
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

  /** Các dòng chỉ số phụ do tái rèn ({} nếu chưa có hoặc không sở hữu). */
  getAffixes(itemId) {
    return this.has(itemId) ? { ...(this.affixes[itemId] ?? {}) } : {};
  }

  /** Đặt các dòng chỉ số phụ (chỉ nhận chỉ số hợp lệ, giá trị kẹp theo độ hiếm). Rỗng thì xóa. */
  setAffixes(itemId, lines) {
    const item = this.catalog[itemId];
    if (!item || !this.has(itemId)) return false;
    const clean = {};
    const max = Math.min(Object.keys(REFORGE.pool).length, REFORGE.lines[item.rarity] ?? 1);
    for (const [stat, value] of Object.entries(lines ?? {})) {
      if (!REFORGE.pool[stat] || !Number.isFinite(value) || value <= 0 || Object.keys(clean).length >= max) continue;
      clean[stat] = Math.min(value, affixMax(stat, item.rarity));
    }
    if (Object.keys(clean).length > 0) this.affixes[itemId] = clean;
    else delete this.affixes[itemId];
    return true;
  }

  /** Chỉ số thực tế của món (đã tính cường hóa và dòng phụ tái rèn). null nếu id không có trong dữ liệu. */
  getStats(itemId) {
    const item = this.catalog[itemId];
    if (!item) return null;
    const stats = enhancedStats(item, this.getLevel(itemId));
    for (const [stat, value] of Object.entries(this.getAffixes(itemId))) {
      stats[stat] = stat === 'crit' ? Math.round((stats[stat] + value) * 10000) / 10000 : stats[stat] + value;
    }
    return stats;
  }

  /** Danh sách dữ liệu đầy đủ của các món đang có, có thể lọc theo ô trang bị. */
  list(slot = null) {
    return this.items
      .map((id) => this.catalog[id])
      .filter((item) => !slot || item.slot === slot);
  }

  toData() {
    return {
      items: [...this.items],
      levels: { ...this.levels },
      affixes: Object.fromEntries(Object.entries(this.affixes).map(([id, lines]) => [id, { ...lines }])),
    };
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
    if (data.affixes && typeof data.affixes === 'object') {
      for (const [id, lines] of Object.entries(data.affixes)) {
        if (lines && typeof lines === 'object') inventory.setAffixes(id, lines); // bỏ món không sở hữu, kẹp giá trị
      }
    }
    return inventory;
  }
}
