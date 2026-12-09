// Viễn chinh: Nguyên soái / Đại nguyên soái dẫn quân bóng đi dọn một tầng đã qua mà không cần người chơi.
// Chạy theo giờ thật (kể cả khi đóng game); khi xong, người chơi "nhận thưởng" và kết quả được tung xúc xắc
// theo sức mạnh quân so với độ khó của tầng. Hoàn toàn dựa trên dữ liệu (shadowData, towerData,
// monsterData, bossData); không chứa Canvas hay DOM.

import { EXPEDITION } from '../data/shadowData.js';
import { TOWER_FLOORS } from '../data/towerData.js';
import { createMonsterStats } from '../data/monsterData.js';
import { createBossStats, bossScaleForFloor } from '../data/bossData.js';
import { clamp, toInteger } from '../utils/MathUtils.js';

const MAX_MEMBERS = 50;

/** Sức mạnh của một đơn vị (quái hoặc quân bóng) theo chỉ số chiến đấu. */
export function unitPower({ maxHp, atk, def }) {
  return maxHp / 10 + atk * 2 + (def ?? 0) * 2;
}

/** Chỉ số boss đúng như khi đứng ở tầng đó. */
function scaledBoss(bossId, floor) {
  const stats = createBossStats(bossId);
  const { hpScale, atkScale } = bossScaleForFloor(bossId, floor);
  return { ...stats, maxHp: Math.round(stats.maxHp * hpScale), atk: Math.round(stats.atk * atkScale) };
}

export class ExpeditionSystem {
  /**
   * @param {ShadowSystem} shadows
   * @param {{rng?: ()=>number, now?: ()=>number, floors?: object[]}} [options]
   *   now trả về mili giây (cho phép giả lập thời gian khi test)
   */
  constructor(shadows, { rng = Math.random, now = () => Date.now(), floors = TOWER_FLOORS } = {}) {
    this.shadows = shadows;
    this.rng = rng;
    this.now = now;
    this.floors = floors;
    this.active = null; // { floor, commanderId, memberIds, squadBefore, startedAt, duration }
  }

  getFloor(floorNumber) {
    return this.floors.find((floor) => floor.floor === floorNumber) ?? null;
  }

  /** Số quân tối đa (ngoài chỉ huy) mà quân bóng này dẫn theo; 0 nghĩa là không được làm chỉ huy. */
  getCommandSize(record) {
    return this.shadows.getRank(record).commandSize ?? 0;
  }

  canCommand(record) {
    return this.getCommandSize(record) > 0;
  }

  /** Sức mạnh yêu cầu của tầng: quái trung bình (theo trọng số) nhân số quái chuẩn, cộng boss. */
  getRequirement(floorNumber) {
    const data = this.getFloor(floorNumber);
    if (!data) return Infinity;
    const totalWeight = data.monsters.reduce((sum, entry) => sum + entry.weight, 0);
    const average = data.monsters.reduce(
      (sum, entry) => sum + (unitPower(createMonsterStats(entry.type, floorNumber)) * entry.weight) / totalWeight,
      0,
    );
    const boss = data.boss ? unitPower(scaledBoss(data.boss, floorNumber)) * EXPEDITION.difficultyBossWeight : 0;
    return average * EXPEDITION.difficultyMonsters + boss;
  }

  getPartyPower(ids) {
    let total = 0;
    for (const id of ids) {
      const record = this.shadows.get(id);
      if (record) total += unitPower(this.shadows.getCombatStats(record));
    }
    return total;
  }

  getDuration(floorNumber) {
    return EXPEDITION.baseDuration + EXPEDITION.durationPerFloor * floorNumber;
  }

  /** Tỉ lệ thắng (0..1) của đội hình dự kiến. */
  getChance(floorNumber, ids) {
    const ratio = this.getPartyPower(ids) / this.getRequirement(floorNumber);
    return clamp(EXPEDITION.chanceBase + EXPEDITION.chancePerPower * ratio, EXPEDITION.chanceMin, EXPEDITION.chanceMax);
  }

  /**
   * Kiểm tra có xuất quân được không.
   * @returns {{ok:true} | {ok:false, reason:'active'|'floor'|'commander'|'members'}}
   */
  validate(floorNumber, commanderId, memberIds, tower) {
    if (this.active) return { ok: false, reason: 'active' };
    if (!this.getFloor(floorNumber) || floorNumber > tower.highestCleared) return { ok: false, reason: 'floor' };
    const commander = this.shadows.get(commanderId);
    if (!commander || !this.canCommand(commander) || this.shadows.isBusy(commanderId)) {
      return { ok: false, reason: 'commander' };
    }
    const unique = new Set(memberIds);
    const valid = unique.size === memberIds.length
      && memberIds.length <= this.getCommandSize(commander)
      && memberIds.every((id) => id !== commanderId && this.shadows.get(id) && !this.shadows.isBusy(id));
    return valid ? { ok: true } : { ok: false, reason: 'members' };
  }

  /** Xuất quân. Quân tham gia rời đội hình và bị khóa cho tới khi nhận thưởng. */
  dispatch(floorNumber, commanderId, memberIds, tower) {
    const check = this.validate(floorNumber, commanderId, memberIds, tower);
    if (!check.ok) return check;
    const ids = [commanderId, ...memberIds];
    this.active = {
      floor: floorNumber,
      commanderId,
      memberIds: [...memberIds],
      squadBefore: this.shadows.squads.normal.filter((id) => ids.includes(id)),
      largeBefore: this.shadows.squads.large.filter((id) => ids.includes(id)),
      startedAt: this.now(),
      duration: this.getDuration(floorNumber),
    };
    this.shadows.lock(ids);
    return { ok: true };
  }

  getParticipants() {
    return this.active ? [this.active.commanderId, ...this.active.memberIds] : [];
  }

  /** Trạng thái hiện tại, hoặc null nếu không có cuộc viễn chinh. remaining tính bằng giây. */
  getStatus() {
    if (!this.active) return null;
    const elapsed = Math.max(0, (this.now() - this.active.startedAt) / 1000);
    const remaining = Math.max(0, this.active.duration - elapsed);
    return {
      floor: this.active.floor,
      commanderId: this.active.commanderId,
      memberIds: [...this.active.memberIds],
      duration: this.active.duration,
      remaining,
      ready: remaining <= 0,
    };
  }

  /**
   * Nhận kết quả khi xong. Thắng: vàng cho người chơi, EXP cho quân tham gia, sách EXP.
   * Thua: không có thưởng. Quân luôn trở về (không mất quân).
   * @returns {null | {success:boolean, floor:number, chance:number, gold:number, exp:number, books:object, levelUps:object[]}}
   */
  claim({ progression }) {
    const status = this.getStatus();
    if (!status?.ready) return null;
    const { floor, commanderId, memberIds, squadBefore, largeBefore = [] } = this.active;
    const ids = [commanderId, ...memberIds];
    const chance = this.getChance(floor, ids);
    const success = this.rng() < chance;
    const result = { success, floor, chance, gold: 0, exp: 0, books: {}, levelUps: [] };

    if (success) {
      const data = this.getFloor(floor);
      result.gold = Math.round(data.goldReward * EXPEDITION.goldRatio);
      result.exp = Math.round(data.expReward * EXPEDITION.expRatio);
      for (const [bookId, count] of Object.entries(data.bookReward ?? {})) {
        result.books[bookId] = Math.max(1, Math.ceil(count * EXPEDITION.bookRatio));
      }
      progression.applyRewards({ gold: result.gold });
      this.shadows.addBooks(result.books);
      for (const id of ids) {
        const gained = this.shadows.addExp(id, result.exp, progression.level);
        if (gained.levelsGained > 0) {
          result.levelUps.push({ id, name: this.shadows.get(id).name, level: gained.level });
        }
      }
    }

    this.shadows.unlock(ids);
    // Trở về đội hình cũ nếu còn chỗ
    for (const id of squadBefore) this.shadows.addToSquad(id, progression.level, 'normal');
    for (const id of largeBefore) this.shadows.addToSquad(id, progression.level, 'large');
    this.active = null;
    return result;
  }

  toData() {
    return { active: this.active ? { ...this.active, memberIds: [...this.active.memberIds], squadBefore: [...this.active.squadBefore], largeBefore: [...(this.active.largeBefore ?? [])] } : null };
  }

  /**
   * Dựng lại từ save (sau khi ShadowSystem đã dựng). Cuộc viễn chinh hỏng hoặc tham chiếu quân không còn
   * thì bị bỏ, không phạt. Giờ bắt đầu ở tương lai (đổi đồng hồ máy) được kéo về hiện tại.
   */
  static fromData(data, shadows, options = {}) {
    if (!data || typeof data !== 'object') throw new Error('Dữ liệu viễn chinh không hợp lệ');
    const expedition = new ExpeditionSystem(shadows, options);
    const saved = data.active;
    if (!saved || typeof saved !== 'object') return expedition;

    const floor = expedition.getFloor(saved.floor);
    const commander = shadows.get(saved.commanderId);
    if (!floor || !commander || !expedition.canCommand(commander)) return expedition;

    const members = [];
    for (const id of Array.isArray(saved.memberIds) ? saved.memberIds.slice(0, MAX_MEMBERS) : []) {
      if (typeof id === 'string' && id !== saved.commanderId && shadows.get(id) && !members.includes(id)) members.push(id);
    }
    const now = expedition.now();
    const ids = [saved.commanderId, ...members.slice(0, expedition.getCommandSize(commander))];
    expedition.active = {
      floor: saved.floor,
      commanderId: saved.commanderId,
      memberIds: ids.slice(1),
      squadBefore: (Array.isArray(saved.squadBefore) ? saved.squadBefore : []).filter((id) => ids.includes(id)),
      largeBefore: (Array.isArray(saved.largeBefore) ? saved.largeBefore : []).filter((id) => ids.includes(id)),
      startedAt: Math.min(now, toInteger(saved.startedAt, 0, Number.MAX_SAFE_INTEGER, now)),
      duration: toInteger(saved.duration, 1, 31_536_000, expedition.getDuration(saved.floor)),
    };
    shadows.lock(ids);
    return expedition;
  }
}
