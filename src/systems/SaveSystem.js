// Lưu / tải game bằng localStorage. Chỉ lưu dữ liệu thuần (JSON): không Canvas, DOM hay function.
//
// Định dạng: { version, savedAt, tower, progression, inventory, equipment, shadows, expedition, modes, quests, shop }.
// Muốn đổi định dạng: tăng SAVE_VERSION và thêm hàm chuyển đổi vào MIGRATIONS
// (MIGRATIONS[n] đưa dữ liệu từ phiên bản n lên n + 1).
//
// "state" là { tower, progression, inventory, equipment, shadows, expedition } lấy từ Game.getState().

import { ShopSystem } from './ShopSystem.js';
import { TowerSystem } from './TowerSystem.js';
import { ProgressionSystem } from './ProgressionSystem.js';
import { InventorySystem } from './InventorySystem.js';
import { EquipmentSystem } from './EquipmentSystem.js';
import { ShadowSystem } from './ShadowSystem.js';
import { ExpeditionSystem } from './ExpeditionSystem.js';
import { ModeSystem } from './ModeSystem.js';
import { QuestSystem } from './QuestSystem.js';

export const SAVE_KEY = 'shadow-tower-save';
export const SAVE_VERSION = 8;

// MIGRATIONS[n] đưa dữ liệu từ phiên bản n lên n + 1.
const MIGRATIONS = {
  // v1 -> v2: thêm quân bóng (save cũ bắt đầu với đội hình trống)
  1: (data) => ({ ...data, shadows: { army: [] } }),
  // v2 -> v3: kho + đội hình + sách EXP + trang bị quân bóng, viễn chinh.
  // Quân cũ (tối đa 3) vào đội hình như trước; mọi trường mới có mặc định an toàn.
  2: (data) => {
    const army = Array.isArray(data.shadows?.army) ? data.shadows.army : [];
    return {
      ...data,
      shadows: { ...data.shadows, army, squad: army.map((record) => record?.id).filter(Boolean), books: {} },
      expedition: { active: null },
    };
  },
  // v3 -> v4: mỗi quân bóng ghi cấp bậc riêng (boss rơi ngẫu nhiên). Quân cũ giữ đúng cấp bậc bảng cũ.
  3: (data) => {
    const oldRanks = {
      goblin: 'normal', wolf: 'elite', skeleton: 'knight', orc: 'elite_knight',
      shadow_knight: 'general', orc_warlord: 'marshal', shadow_sovereign: 'grand_marshal',
    };
    const army = Array.isArray(data.shadows?.army) ? data.shadows.army : [];
    return {
      ...data,
      shadows: {
        ...data.shadows,
        army: army.map((record) => (record && typeof record === 'object'
          ? { ...record, rank: record.rank ?? oldRanks[record.sourceId] } : record)),
      },
    };
  },
  // v4 -> v5: hai đội hình, vật phẩm tiến hóa, kỷ lục các chế độ thử thách
  4: (data) => {
    const { squad, ...shadows } = data.shadows ?? {};
    const ids = Array.isArray(squad) ? squad : [];
    return {
      ...data,
      shadows: data.shadows && { ...shadows, squads: shadows.squads ?? { normal: ids, large: ids }, items: shadows.items ?? {} },
      modes: data.modes ?? {},
    };
  },
  // v5 -> v6: nhiệm vụ ngày (rỗng, rút lần đầu khi dùng); Đá Bóng Tối và dòng phụ tái rèn có mặc định an toàn khi thiếu
  5: (data) => ({ ...data, quests: data.quests ?? {} }),
  // v6 -> v7: túi đồ cho nhiều bản ("id#2"). Dữ liệu cũ giữ nguyên; tăng version để bản game cũ không ghi đè mất đồ.
  6: (data) => data,
  // v7 -> v8: cửa hàng (lượt mua trong ngày, rỗng)
  7: (data) => ({ ...data, shop: data.shop ?? {} }),
};

/** localStorage có thể không tồn tại hoặc ném lỗi (chế độ riêng tư, bị chặn). */
function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export class SaveSystem {
  /** @param {Storage|null} [storage] Cho phép thay thế khi test */
  constructor(storage = defaultStorage(), key = SAVE_KEY) {
    this.storage = storage;
    this.key = key;
  }

  get isAvailable() {
    return this.storage !== null;
  }

  /** Chuyển state thành object JSON thuần. */
  serialize(state) {
    return {
      version: SAVE_VERSION,
      savedAt: new Date().toISOString(),
      tower: state.tower.toData(),
      progression: state.progression.toData(),
      inventory: state.inventory.toData(),
      equipment: state.equipment.toData(),
      shadows: state.shadows.toData(),
      expedition: state.expedition.toData(),
      modes: state.modes.toData(),
      quests: state.quests?.toData() ?? {},
      shop: state.shop?.toData() ?? {},
    };
  }

  /** @returns {boolean} true nếu đã ghi thành công; không bao giờ ném lỗi */
  save(state) {
    if (!this.storage) return false;
    try {
      this.storage.setItem(this.key, JSON.stringify(this.serialize(state)));
      return true;
    } catch (error) {
      console.warn('Không lưu được game:', error);
      return false;
    }
  }

  /**
   * Đọc và kiểm tra save.
   * @returns {{ok:true, state:object} | {ok:false, reason:'unavailable'|'empty'|'corrupt'|'version'}}
   * Save hỏng được chép sang `<key>.corrupt` để không mất dữ liệu người chơi.
   */
  load() {
    if (!this.storage) return { ok: false, reason: 'unavailable' };

    let raw;
    try {
      raw = this.storage.getItem(this.key);
    } catch {
      return { ok: false, reason: 'unavailable' };
    }
    if (raw === null || raw === undefined) return { ok: false, reason: 'empty' };

    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      return this.rejectCorrupt(raw);
    }
    if (!data || typeof data !== 'object' || !Number.isInteger(data.version) || data.version < 1) {
      return this.rejectCorrupt(raw);
    }
    // Save từ bản game mới hơn: không đoán định dạng, cũng không ghi đè
    if (data.version > SAVE_VERSION) return { ok: false, reason: 'version' };

    try {
      return { ok: true, state: this.deserialize(this.migrate(data)) };
    } catch (error) {
      console.warn('Save không hợp lệ:', error);
      return this.rejectCorrupt(raw);
    }
  }

  migrate(data) {
    let current = data;
    while (current.version < SAVE_VERSION) {
      const step = MIGRATIONS[current.version];
      if (!step) throw new Error(`Thiếu hàm chuyển đổi save từ phiên bản ${current.version}`);
      current = { ...step(current), version: current.version + 1 };
    }
    return current;
  }

  /** Dựng các hệ thống mới từ dữ liệu; ném lỗi nếu thiếu phần bắt buộc. */
  deserialize(data) {
    const inventory = InventorySystem.fromData(data.inventory);
    const equipment = EquipmentSystem.fromData(data.equipment, inventory);
    const shadows = ShadowSystem.fromData(data.shadows);
    shadows.bindInventory(inventory);
    shadows.reconcileGear({ inventory, equipment }); // Món đồ trùng / không có trong túi bị gỡ khỏi quân bóng
    return {
      tower: TowerSystem.fromData(data.tower),
      progression: ProgressionSystem.fromData(data.progression),
      inventory,
      equipment,
      shadows,
      expedition: ExpeditionSystem.fromData(data.expedition, shadows),
      modes: ModeSystem.fromData(data.modes),
      quests: QuestSystem.fromData(data.quests),
      shop: ShopSystem.fromData(data.shop),
    };
  }

  rejectCorrupt(raw) {
    try {
      this.storage.setItem(`${this.key}.corrupt`, raw);
    } catch {
      // Không sao: chỉ là bản sao dự phòng
    }
    return { ok: false, reason: 'corrupt' };
  }

  /** Có save đọc được hay không. */
  hasSave() {
    return this.load().ok;
  }
}
