// Logic tháp: tầng nào được mở, tầng đang chọn, tạo đợt quái cho tầng, và tính kết quả trận.
// Hoàn toàn dựa trên dữ liệu trong towerData.js; không phụ thuộc Canvas hay DOM.

import { TOWER_FLOORS } from '../data/towerData.js';
import { EQUIPMENT } from '../data/equipmentData.js';
import { REPLAY_EXP_RATIO } from '../data/progressionData.js';
import { floorStones } from '../data/ascensionData.js';
import { pickWeighted } from '../utils/RandomUtils.js';
import { toInteger } from '../utils/MathUtils.js';

export const DEFEAT_REWARD_RATIO = 0.5; // Thua vẫn giữ một nửa EXP/vàng đã kiếm từ quái

/** Hàng đợi quái của một lần chiến đấu: quái thường xuất hiện dần, boss xuất hiện một lần. */
export class Encounter {
  constructor(floorData, rng = Math.random) {
    this.floorData = floorData;
    this.maxAlive = floorData.maxAlive;
    this.queue = [];
    for (let i = 0; i < floorData.monsterCount; i += 1) {
      this.queue.push(pickWeighted(floorData.monsters, rng).type);
    }
    this.bossPending = floorData.boss !== null;
  }

  /** Số quái thường chưa xuất hiện. */
  get remaining() {
    return this.queue.length;
  }

  /** Hết quái cần sinh (kể cả boss). Scene còn phải kiểm tra quái trên sàn đã chết hết chưa. */
  get isFinished() {
    return this.queue.length === 0 && !this.bossPending;
  }

  /** Lấy id boss một lần duy nhất; các lần sau trả về null. */
  takeBoss() {
    if (!this.bossPending) return null;
    this.bossPending = false;
    return this.floorData.boss;
  }

  /**
   * Lấy các quái cần sinh thêm để số quái đang sống không vượt maxAlive.
   * @param {number} aliveCount Số quái thường đang sống trên sàn
   * @param {number} [limit] Giới hạn số quái lấy trong lần gọi này
   */
  takeSpawns(aliveCount, limit = Infinity) {
    const room = Math.max(0, this.maxAlive - aliveCount);
    return this.queue.splice(0, Math.min(room, limit, this.queue.length));
  }
}

export class TowerSystem {
  constructor(floors = TOWER_FLOORS) {
    this.floors = floors;
    this.currentFloor = 1;
    this.highestUnlocked = 1; // Tầng cao nhất được phép vào
    this.highestCleared = 0;
    this.claimedEquipment = new Set(); // Trang bị đã nhận, tránh nhận lặp khi đánh lại tầng
  }

  get totalFloors() {
    return this.floors.length;
  }

  getFloor(floorNumber) {
    const data = this.floors.find((floor) => floor.floor === floorNumber);
    if (!data) throw new Error(`Tầng không tồn tại: ${floorNumber}`);
    return data;
  }

  isBossFloor(floorNumber) {
    return this.getFloor(floorNumber).boss !== null;
  }

  isUnlocked(floorNumber) {
    return floorNumber >= 1 && floorNumber <= this.highestUnlocked;
  }

  /** Chọn tầng để chiến đấu; chỉ chọn được tầng đã mở. */
  selectFloor(floorNumber) {
    if (!this.isUnlocked(floorNumber)) return false;
    this.currentFloor = floorNumber;
    return true;
  }

  /** Hệ số EXP của tầng: tầng đã qua chỉ còn REPLAY_EXP_RATIO. */
  expMultiplier(floorNumber) {
    return floorNumber <= this.highestCleared ? REPLAY_EXP_RATIO : 1;
  }

  createEncounter(floorNumber, rng = Math.random) {
    return new Encounter(this.getFloor(floorNumber), rng);
  }

  /**
   * Tính kết quả trận và cập nhật tiến trình tháp. Không tự cộng EXP/vàng cho người chơi;
   * nơi gọi áp dụng `summary.exp` và `summary.gold` (Phase 4 chuyển sang ProgressionSystem).
   */
  resolveBattle({ floor, victory, killExp = 0, killGold = 0, kills = 0 }) {
    const data = this.getFloor(floor);
    const summary = {
      victory,
      floor,
      floorName: data.name,
      kills,
      killExp,
      killGold,
      floorExp: 0,
      floorGold: 0,
      exp: 0,
      gold: 0,
      equipment: [],
      books: {},
      stones: 0,
      firstClear: false,
      nextFloor: floor,
      towerComplete: false,
    };

    if (!victory) {
      summary.exp = Math.floor(killExp * DEFEAT_REWARD_RATIO);
      summary.gold = Math.floor(killGold * DEFEAT_REWARD_RATIO);
      return summary;
    }

    summary.firstClear = floor > this.highestCleared;
    summary.replay = !summary.firstClear;
    summary.floorExp = Math.round(data.expReward * this.expMultiplier(floor)); // Tính trước khi ghi nhận đã qua
    summary.floorGold = data.goldReward;
    summary.exp = killExp + summary.floorExp;
    summary.gold = killGold + data.goldReward;
    summary.books = { ...(data.bookReward ?? {}) };
    summary.stones = floorStones(data, floor, summary.firstClear);

    const equipmentId = data.equipmentReward;
    if (equipmentId && !this.claimedEquipment.has(equipmentId)) {
      this.claimedEquipment.add(equipmentId);
      summary.equipment.push(equipmentId);
    }

    this.highestCleared = Math.max(this.highestCleared, floor);
    const next = Math.min(this.totalFloors, floor + 1);
    this.highestUnlocked = Math.max(this.highestUnlocked, next);
    this.currentFloor = next;
    summary.nextFloor = next;
    summary.towerComplete = floor === this.totalFloors;
    return summary;
  }

  toData() {
    return {
      currentFloor: this.currentFloor,
      highestUnlocked: this.highestUnlocked,
      highestCleared: this.highestCleared,
      claimedEquipment: [...this.claimedEquipment],
    };
  }

  /** Giữ tiến trình tháp nhất quán: tầng đã qua luôn mở khóa tầng kế, tầng đang chọn luôn đã mở. */
  static fromData(data, floors = TOWER_FLOORS) {
    if (!data || typeof data !== 'object') throw new Error('Dữ liệu tháp không hợp lệ');
    const tower = new TowerSystem(floors);
    const total = floors.length;
    tower.highestCleared = toInteger(data.highestCleared, 0, total, 0);
    const minUnlocked = Math.min(total, tower.highestCleared + 1);
    tower.highestUnlocked = toInteger(data.highestUnlocked, minUnlocked, total, minUnlocked);
    tower.currentFloor = toInteger(data.currentFloor, 1, tower.highestUnlocked, tower.highestUnlocked);
    if (Array.isArray(data.claimedEquipment)) {
      for (const id of data.claimedEquipment) {
        if (typeof id === 'string' && EQUIPMENT[id]) tower.claimedEquipment.add(id);
      }
    }
    return tower;
  }
}
