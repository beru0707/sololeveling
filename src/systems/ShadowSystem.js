// Quân bóng: kho chứa, đội hình ra trận, tung xúc xắc Arise, chỉ số chiến đấu, lên cấp, sách EXP,
// trang bị của Nguyên soái trở lên, lưu/tải. Không chứa Canvas hay DOM.
// Thực thể chiến đấu là ShadowSoldier, hành vi là ShadowAISystem, viễn chinh là ExpeditionSystem.
//
// Mỗi quân bóng là một "record" dữ liệu thuần:
//   { id, sourceId, name, level, exp, base: { maxHp, atk, def }, gear: { [slot]: itemId } }
// base là chỉ số chụp lại lúc Arise; vai trò và cấp bậc luôn tra lại từ SHADOW_SOURCES.
//
// Kho (`army`) chứa tất cả quân bóng sở hữu (tối đa storageSize). Có hai đội hình (SQUAD_RULES), số ô
// theo nhóm cấp bậc và mở dần theo cấp nhân vật. Quân đang viễn chinh bị "khóa" (busy): không ra trận, không giải tán.

import {
  MAX_SHADOW_STORAGE, SQUAD_RULES, EVOLUTIONS, EVOLUTION_ITEMS, SHADOW_NAME_MAX, SHADOW_POWER, SHADOW_LEVEL_GROWTH, SHADOW_EXP, SHADOW_EXP_BOOKS,
  SHADOW_RANKS, SHADOW_ROLES, SHADOW_SOURCES,
} from '../data/shadowData.js';
import { SHADOW_SKILLS, SHADOW_SKILL_UNLOCK_LEVEL } from '../data/shadowSkillData.js';
import { EQUIPMENT, SLOTS, baseIdOf, setBonus } from '../data/equipmentData.js';
import { STONE, PROMOTIONS, EXTRACTION } from '../data/ascensionData.js';
import { MONSTERS } from '../data/monsterData.js';
import { BOSSES } from '../data/bossData.js';
import { toInteger } from '../utils/MathUtils.js';
import { unitPower } from './ExpeditionSystem.js';

const MAX_SAVED_LEVEL = 9999;
const MAX_SAVED_STAT = 1_000_000;
const MAX_SAVED_EXP = 1_000_000_000;
export const MAX_BOOKS = 9999;
const FORMATIONS = Object.keys(SQUAD_RULES);

/** Tên do người chơi đặt được chèn vào HTML nên bỏ ký tự đặc biệt và cắt độ dài. */
export function cleanName(text) {
  return String(text ?? '').replace(/[<>&"'`]/g, '').replace(/\s+/g, ' ').trim().slice(0, SHADOW_NAME_MAX);
}

export function defaultName(sourceId) {
  return `Bóng ${(MONSTERS[sourceId] ?? BOSSES[sourceId])?.name ?? sourceId}`;
}

export class ShadowSystem {
  /** @param {{rng?: ()=>number, storageSize?: number}} [options] rng cho phép cố định kết quả khi test */
  constructor({ rng = Math.random, storageSize = MAX_SHADOW_STORAGE } = {}) {
    this.rng = rng;
    this.storageSize = storageSize;
    this.army = []; // Kho chứa
    this.squads = Object.fromEntries(FORMATIONS.map((key) => [key, []])); // đội hình -> id quân bóng
    this.books = Object.fromEntries(Object.keys(SHADOW_EXP_BOOKS).map((id) => [id, 0]));
    this.items = Object.fromEntries(Object.keys(EVOLUTION_ITEMS).map((id) => [id, 0]));
    this.busy = new Set(); // id đang viễn chinh (chỉ lúc chạy, không lưu)
    this.stones = 0; // Đá Bóng Tối (có lưu)
    this.claimed = new Set(); // loại boss `unique` đã thu phục: không thu phục lại được (có lưu)
    this.nextId = 1;
  }

  /** Đội thường (dùng cho tháp 10 tầng). */
  get squad() {
    return this.squads.normal;
  }

  /** Số quân trong kho. */
  get size() {
    return this.army.length;
  }

  /** Kho còn chỗ. */
  get hasRoom() {
    return this.army.length < this.storageSize;
  }

  // ---------- Tra cứu ----------

  /** Quái loại này có Arise được không. */
  canArise(sourceId) {
    return Object.hasOwn(SHADOW_SOURCES, sourceId);
  }

  /** Arise được ngay lúc này: loại này Arise được và (nếu là boss `unique`) chưa từng được thu phục. */
  isAvailable(sourceId) {
    return this.canArise(sourceId) && !(SHADOW_SOURCES[sourceId].unique && this.claimed.has(sourceId));
  }

  /** Số lần được thử Arise trên một xác (boss nhiều lần, quái thường một lần). */
  getAriseAttempts(sourceId) {
    return this.canArise(sourceId) ? SHADOW_SOURCES[sourceId].ariseAttempts ?? 1 : 0;
  }

  /**
   * Tỉ lệ thành công ở lần thử thứ `attempt` (0 = lần đầu); mỗi lần thất bại được cộng attemptBonus.
   * `boosted`: đã bật trích xuất tăng cường (cộng EXTRACTION.bonus). Tối đa 95%.
   */
  getAriseChance(sourceId, attempt = 0, boosted = false) {
    if (!this.canArise(sourceId)) return 0;
    const source = SHADOW_SOURCES[sourceId];
    return Math.min(0.95, source.ariseChance + (source.attemptBonus ?? 0) * attempt + (boosted ? EXTRACTION.bonus : 0));
  }

  /** Tung xúc xắc Arise. Không tốn gì ở đây; MP do SkillSystem trừ, đá do spendBoost trừ. */
  rollArise(sourceId, attempt = 0, boosted = false) {
    return this.rng() < this.getAriseChance(sourceId, attempt, boosted);
  }

  // ---------- Đá Bóng Tối: trích xuất tăng cường ----------

  addStones(amount = 0) {
    this.stones = Math.min(STONE.max, this.stones + Math.max(0, Math.floor(amount) || 0));
  }

  /** Số đá một lần trích xuất tăng cường của loại này. */
  getBoostCost(sourceId) {
    return SHADOW_SOURCES[sourceId]?.boostCost ?? EXTRACTION.defaultCost;
  }

  /** Trừ đá cho một lần trích xuất tăng cường. Trả về false (không trừ) nếu không đủ. */
  spendBoost(sourceId) {
    const cost = this.getBoostCost(sourceId);
    if (!this.canArise(sourceId) || this.stones < cost) return false;
    this.stones -= cost;
    return true;
  }

  // ---------- Thăng bậc bằng Đá Bóng Tối ----------

  /** Bước thăng bậc kế tiếp bằng đá của quân này, hoặc null nếu bậc này không thăng bằng đá. */
  getPromotion(record) {
    return PROMOTIONS[this.getRankId(record)] ?? null;
  }

  /**
   * Thăng bậc: tốn đá, tung tỉ lệ. Thất bại hoàn một phần đá, quân không mất và không hạ bậc.
   * Thành công: chỉ số gốc nhân theo hệ số bậc mới; đội hình nào hết ô cho bậc mới thì quân rời đội đó.
   * @returns {{ok:false, reason:'invalid'|'busy'|'level'|'stones'} |
   *   {ok:true, success:boolean, rank:string, spent:number, left:string[]}}
   */
  promote(id, masterLevel = 1, rng = this.rng) {
    const record = this.get(id);
    const step = record ? this.getPromotion(record) : null;
    if (!step) return { ok: false, reason: 'invalid' };
    if (this.busy.has(id)) return { ok: false, reason: 'busy' };
    if (record.level < step.minLevel) return { ok: false, reason: 'level' };
    if (this.stones < step.cost) return { ok: false, reason: 'stones' };

    const success = rng() < step.rate;
    const spent = success ? step.cost : step.cost - Math.floor(step.cost * step.failRefund);
    this.stones -= spent;
    if (!success) return { ok: true, success, rank: this.getRankId(record), spent, left: [] };

    const scale = SHADOW_RANKS[step.to].multiplier / this.getRank(record).multiplier;
    record.rank = step.to;
    record.base = {
      maxHp: Math.round(record.base.maxHp * scale),
      atk: Math.round(record.base.atk * scale),
      def: Math.round(record.base.def * scale),
    };
    const left = FORMATIONS.filter((f) => this.isInSquad(id, f) && !this.hasSlot(id, f, masterLevel));
    for (const formation of left) this.removeFromSquad(id, formation);
    return { ok: true, success, rank: step.to, spent, left };
  }

  /** Mọi bậc một quân có thể đạt tới từ bậc gốc / bậc rơi: qua thăng bậc bằng đá và tiến hóa bằng ấn. */
  reachableRanks(sourceId) {
    const source = SHADOW_SOURCES[sourceId];
    const reached = new Set([source.rank, ...Object.keys(source.rankRoll ?? {})]);
    for (const start of [...reached]) {
      for (let rank = start; ;) {
        const next = PROMOTIONS[rank]?.to ?? (source.canEvolve ? EVOLUTIONS[rank]?.to : undefined);
        if (!next || reached.has(next)) break;
        reached.add(next);
        rank = next;
      }
    }
    return reached;
  }

  /** Cấp bậc của quân bóng sắp thu phục: cố định, hoặc rơi theo trọng số rankRoll (boss). */
  rollRank(sourceId) {
    const source = SHADOW_SOURCES[sourceId];
    if (!source?.rankRoll) return source?.rank;
    const entries = Object.entries(source.rankRoll);
    const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
    let roll = this.rng() * total;
    for (const [rank, weight] of entries) {
      roll -= weight;
      if (roll < 0) return rank;
    }
    return entries.at(-1)[0];
  }

  get(id) {
    return this.army.find((record) => record.id === id) ?? null;
  }

  getRole(record) {
    return SHADOW_ROLES[SHADOW_SOURCES[record.sourceId].role];
  }

  /** Cấp bậc nằm trong record (boss rơi ngẫu nhiên); thiếu thì lấy cấp mặc định của nguồn. */
  getRankId(record) {
    return SHADOW_RANKS[record.rank] ? record.rank : SHADOW_SOURCES[record.sourceId].rank;
  }

  getRank(record) {
    return SHADOW_RANKS[this.getRankId(record)];
  }

  /** Thứ hạng bằng số (0 = thấp nhất), dùng để sắp xếp kho. */
  getRankOrder(record) {
    return Object.keys(SHADOW_RANKS).indexOf(this.getRankId(record));
  }

  // ---------- Thu nạp / giải tán ----------

  /**
   * Thu nạp một quân bóng mới từ chỉ số của quái vừa gục. Vào kho; nếu đội hình còn chỗ thì vào luôn đội.
   * @param {{sourceId:string, name:string, maxHp:number, atk:number, def:number, rank?:string}} corpse
   *   rank (tùy chọn): cấp bậc đã tung từ rollRank(); không có thì dùng cấp mặc định của nguồn
   * @returns {object|null} record mới, hoặc null nếu kho đã đầy / loại quái không hợp lệ
   */
  recruit(corpse, masterLevel = 1) {
    if (!this.hasRoom || !this.canArise(corpse.sourceId)) return null;
    const source = SHADOW_SOURCES[corpse.sourceId];
    const role = SHADOW_ROLES[source.role];
    const rank = SHADOW_RANKS[corpse.rank] ? corpse.rank : source.rank;
    const scale = SHADOW_POWER * SHADOW_RANKS[rank].multiplier;
    const record = {
      id: `shadow-${this.nextId}`,
      sourceId: corpse.sourceId,
      name: `Bóng ${corpse.name}`,
      rank,
      level: 1,
      exp: 0,
      base: {
        maxHp: Math.max(1, Math.round(corpse.maxHp * role.hp * scale)),
        atk: Math.max(1, Math.round(corpse.atk * role.atk * scale)),
        def: Math.max(0, Math.round(corpse.def * role.def * scale)),
      },
      gear: {},
    };
    this.nextId += 1;
    if (source.unique) this.claimed.add(corpse.sourceId);
    this.army.push(record);
    for (const formation of FORMATIONS) this.addToSquad(record.id, masterLevel, formation);
    return record;
  }

  /**
   * Quân bóng gục trong trận. Bậc có `survivesDeath` (Tướng trở lên) vẫn ở trong kho để hồi phục;
   * các bậc thấp bị loại khỏi kho (và khỏi mọi đội hình) vĩnh viễn.
   * @returns {'lost'|'kept'|null} null nếu không có quân này
   */
  handleDeath(id) {
    const record = this.get(id);
    if (!record) return null;
    if (this.getRank(record).survivesDeath) return 'kept';
    return this.dismiss(id) ? 'lost' : null;
  }

  /**
   * Đưa quân mới vào đội hình; hết ô thì thế chỗ một quân đã gục cùng nhóm cấp bậc (quân bị thế
   * chỗ rời đội nhưng vẫn ở trong kho). Thử lần lượt từng quân gục, ưu tiên quân gục sớm nhất.
   * @returns {{joined:boolean, replaced:string|null}} replaced là id quân đã bị thế chỗ
   */
  addToSquadReplacing(id, fallenIds, masterLevel = 1, formation = 'normal') {
    if (this.isInSquad(id, formation) || this.addToSquad(id, masterLevel, formation)) return { joined: true, replaced: null };
    for (const fallenId of fallenIds) {
      const index = this.squads[formation].indexOf(fallenId);
      if (index === -1) continue;
      this.squads[formation].splice(index, 1);
      if (this.addToSquad(id, masterLevel, formation)) return { joined: true, replaced: fallenId };
      this.squads[formation].splice(index, 0, fallenId); // Khác nhóm cấp bậc: trả lại chỗ cũ
    }
    return { joined: false, replaced: null };
  }

  /**
   * Quân dự bị trong kho mạnh nhất để thay một quân bậc `rankId` vừa gục: cùng nhóm ô của đội hình,
   * không nằm trong đội này, không đi viễn chinh và không thuộc `excludeIds` (quân đã ra trận).
   * @returns {object|null}
   */
  findReserve(rankId, excludeIds, formation = 'normal') {
    const group = SQUAD_RULES[formation].groups.find((g) => g.ranks.includes(rankId));
    let best = null;
    let bestPower = -1;
    for (const record of this.army) {
      if (this.busy.has(record.id) || excludeIds.has(record.id) || this.isInSquad(record.id, formation)) continue;
      if (!group?.ranks.includes(this.getRankId(record))) continue;
      const power = unitPower(this.getCombatStats(record));
      if (power > bestPower) [best, bestPower] = [record, power];
    }
    return best;
  }

  /** Giải tán một quân bóng (kèm trang bị trở về túi đồ). Không giải tán được quân đang viễn chinh. */
  dismiss(id) {
    const index = this.army.findIndex((record) => record.id === id);
    if (index === -1 || this.busy.has(id)) return false;
    this.army.splice(index, 1);
    for (const formation of FORMATIONS) this.removeFromSquad(id, formation);
    return true;
  }

  // ---------- Đội hình ----------

  isInSquad(id, formation = 'normal') {
    return this.squads[formation].includes(id);
  }

  isBusy(id) {
    return this.busy.has(id);
  }

  lock(ids) {
    for (const id of ids) {
      this.busy.add(id);
      for (const formation of FORMATIONS) this.removeFromSquad(id, formation); // Đi viễn chinh thì rời đội
    }
  }

  unlock(ids) {
    for (const id of ids) this.busy.delete(id);
  }

  /** Số ô đã mở của một nhóm cấp bậc ở cấp nhân vật này. */
  getGroupLimit(group, masterLevel) {
    return group.unlockLevels.filter((level) => level <= masterLevel).length;
  }

  /** Tổng số ô đã mở của một đội hình. */
  getCapacity(formation, masterLevel) {
    return SQUAD_RULES[formation].groups.reduce((sum, group) => sum + this.getGroupLimit(group, masterLevel), 0);
  }

  /** Từng nhóm của đội hình kèm số đang dùng và số đã mở (để hiển thị). */
  getGroupUsage(formation, masterLevel) {
    return SQUAD_RULES[formation].groups.map((group) => ({
      name: group.name,
      used: this.squads[formation].filter((id) => group.ranks.includes(this.getRankId(this.get(id)))).length,
      limit: this.getGroupLimit(group, masterLevel),
      max: group.unlockLevels.length,
    }));
  }

  /** Nhóm cấp bậc của quân này còn ô trong đội hình hay không. */
  hasSlot(id, formation, masterLevel) {
    const record = this.get(id);
    if (!record) return false;
    const rankId = this.getRankId(record);
    const group = SQUAD_RULES[formation].groups.find((g) => g.ranks.includes(rankId));
    const used = this.squads[formation]
      .filter((other) => other !== id && group.ranks.includes(this.getRankId(this.get(other)))).length;
    return used < this.getGroupLimit(group, masterLevel);
  }

  /** Đưa quân từ kho vào đội hình. */
  addToSquad(id, masterLevel = 1, formation = 'normal') {
    if (!this.get(id) || this.busy.has(id) || this.isInSquad(id, formation)) return false;
    if (!this.hasSlot(id, formation, masterLevel)) return false;
    this.squads[formation].push(id);
    return true;
  }

  removeFromSquad(id, formation = 'normal') {
    if (!this.isInSquad(id, formation)) return false;
    this.squads[formation] = this.squads[formation].filter((squadId) => squadId !== id);
    return true;
  }

  /** Các record ra trận (theo thứ tự đội hình, bỏ quân đang viễn chinh). */
  /** Đặt đội `to` thành bản sao của đội `from` (chỉ giữ quân còn vừa ô). */
  copySquad(from, to, masterLevel = 1) {
    const ids = [...this.squads[from]];
    this.squads[to] = [];
    for (const id of ids) this.addToSquad(id, masterLevel, to);
  }

  getSquad(formation = 'normal') {
    return this.squads[formation].map((id) => this.get(id)).filter((record) => record && !this.busy.has(record.id));
  }

  // ---------- Đặt tên và tiến hóa ----------

  /** Đổi tên; để trống thì trả về tên mặc định. */
  rename(id, text) {
    const record = this.get(id);
    if (!record) return false;
    record.name = cleanName(text) || defaultName(record.sourceId);
    return true;
  }

  /** Bước tiến hóa kế tiếp của quân này, hoặc null nếu không tiến hóa được. */
  getEvolution(record) {
    if (!SHADOW_SOURCES[record.sourceId].canEvolve) return null;
    return EVOLUTIONS[this.getRankId(record)] ?? null;
  }

  addItems(map = {}) {
    for (const [id, count] of Object.entries(map)) {
      if (!EVOLUTION_ITEMS[id]) continue;
      this.items[id] = Math.min(MAX_BOOKS, this.items[id] + Math.max(0, Math.floor(count)));
    }
  }

  /**
   * Tiến hóa lên cấp bậc kế, tốn một vật phẩm. Đội hình nào hết ô cho cấp bậc mới thì quân rời đội đó.
   * @returns {{ok:true, rank:string, left:string[]} | {ok:false, reason:'invalid'|'busy'|'item'}}
   */
  evolve(id, masterLevel = 1) {
    const record = this.get(id);
    const step = record ? this.getEvolution(record) : null;
    if (!step) return { ok: false, reason: 'invalid' };
    if (this.busy.has(id)) return { ok: false, reason: 'busy' };
    if (this.items[step.itemId] <= 0) return { ok: false, reason: 'item' };

    const scale = SHADOW_RANKS[step.to].multiplier / this.getRank(record).multiplier;
    this.items[step.itemId] -= 1;
    record.rank = step.to;
    record.base = {
      maxHp: Math.round(record.base.maxHp * scale),
      atk: Math.round(record.base.atk * scale),
      def: Math.round(record.base.def * scale),
    };
    const left = FORMATIONS.filter((f) => this.isInSquad(id, f) && !this.hasSlot(id, f, masterLevel));
    for (const formation of left) this.removeFromSquad(id, formation);
    return { ok: true, rank: step.to, left };
  }

  // ---------- Cấp độ, EXP, sách ----------

  expToNext(level) {
    return Math.max(1, Math.round(SHADOW_EXP.base * SHADOW_EXP.growth ** (level - 1)));
  }

  /** Cấp tối đa: bằng cấp chủ nhân, cộng thêm đặc quyền của cấp bậc (Nguyên soái trở lên). */
  getLevelCap(record, masterLevel) {
    return masterLevel + (this.getRank(record).levelCapBonus ?? 0);
  }

  /**
   * Cộng EXP, tự lên cấp tới mức trần. EXP dư ở trần bị bỏ.
   * @returns {{levelsGained:number, level:number, gained:number}} gained: EXP thực sự nhận
   */
  addExp(id, amount, masterLevel) {
    const record = this.get(id);
    const result = { levelsGained: 0, level: record?.level ?? 0, gained: 0 };
    if (!record || !(amount > 0)) return result;
    const cap = this.getLevelCap(record, masterLevel);
    if (record.level >= cap) return result;

    record.exp += Math.floor(amount);
    result.gained = Math.floor(amount);
    while (record.level < cap && record.exp >= this.expToNext(record.level)) {
      record.exp -= this.expToNext(record.level);
      record.level += 1;
      result.levelsGained += 1;
    }
    if (record.level >= cap) record.exp = 0;
    result.level = record.level;
    return result;
  }

  addBooks(map = {}) {
    for (const [id, count] of Object.entries(map)) {
      if (!SHADOW_EXP_BOOKS[id]) continue;
      this.books[id] = Math.min(MAX_BOOKS, this.books[id] + Math.max(0, Math.floor(count)));
    }
  }

  /** Dùng một cuốn sách EXP. Chỉ cấp bậc có canUseBooks; không tốn sách nếu không dùng được. */
  useBook(id, bookId, masterLevel) {
    const record = this.get(id);
    const book = SHADOW_EXP_BOOKS[bookId];
    if (!record || !book) return { ok: false, reason: 'invalid' };
    if (!this.getRank(record).canUseBooks) return { ok: false, reason: 'rank' };
    if (this.books[bookId] <= 0) return { ok: false, reason: 'empty' };
    if (record.level >= this.getLevelCap(record, masterLevel)) return { ok: false, reason: 'cap' };
    this.books[bookId] -= 1;
    return { ok: true, ...this.addExp(id, book.exp, masterLevel) };
  }

  // ---------- Trang bị ----------

  /** Quân bóng đang giữ món đồ này (hoặc null). */
  getGearOwner(itemId) {
    return this.army.find((record) => Object.values(record.gear).includes(itemId)) ?? null;
  }

  /**
   * Cho quân bóng mặc đồ. Món đồ phải có trong túi, không được người chơi hoặc quân khác đang mặc.
   * @param {{inventory: InventorySystem, equipment: EquipmentSystem}} context
   * @returns {{ok:boolean, reason?:string}}
   */
  equipGear(id, itemId, { inventory, equipment }) {
    const record = this.get(id);
    const item = inventory.getItem(itemId);
    if (!record || !item) return { ok: false, reason: 'invalid' };
    if (!this.getRank(record).canEquip) return { ok: false, reason: 'rank' };
    if (!inventory.has(itemId)) return { ok: false, reason: 'missing' };
    if (equipment.isEquipped(itemId)) return { ok: false, reason: 'player' };
    const owner = this.getGearOwner(itemId);
    if (owner && owner.id !== id) return { ok: false, reason: 'taken' };
    record.gear[item.slot] = itemId;
    return { ok: true };
  }

  unequipGear(id, slot) {
    const record = this.get(id);
    if (!record || !record.gear[slot]) return false;
    delete record.gear[slot];
    return true;
  }

  /** Nối túi đồ để chỉ số trang bị của quân tính cả cường hóa (Game.applyState và SaveSystem gọi). */
  bindInventory(inventory) {
    this.inventory = inventory;
  }

  /** Tổng chỉ số cộng thêm từ trang bị của một quân bóng. */
  getGearBonus(record) {
    const worn = Object.values(record.gear);
    const bonus = setBonus(worn.map((id) => EQUIPMENT[baseIdOf(id)]));
    for (const itemId of worn) {
      const item = this.inventory?.getStats(itemId) ?? EQUIPMENT[baseIdOf(itemId)]; // có túi đồ thì tính cả cường hóa
      if (!item) continue;
      bonus.atk += item.atk;
      bonus.def += item.def;
      bonus.hp += item.hp;
      bonus.crit += item.crit;
    }
    return bonus;
  }

  /**
   * Làm sạch trang bị sau khi tải: bỏ món không có trong túi, đang do người chơi mặc, bị hai quân cùng giữ,
   * sai ô hoặc quân không đủ cấp bậc. Người chơi được ưu tiên.
   */
  reconcileGear({ inventory, equipment }) {
    const seen = new Set();
    for (const record of this.army) {
      const canEquip = Boolean(this.getRank(record).canEquip);
      for (const [slot, itemId] of Object.entries(record.gear)) {
        const item = inventory.getItem(itemId);
        const valid = canEquip && item && item.slot === slot && SLOTS.includes(slot)
          && inventory.has(itemId) && !equipment.isEquipped(itemId) && !seen.has(itemId);
        if (valid) seen.add(itemId);
        else delete record.gear[slot];
      }
    }
  }

  // ---------- Chỉ số ----------

  /** Kỹ năng của một quân (đã nhân hệ số cấp bậc), hoặc null khi chưa đủ cấp. */
  getSkill(record) {
    const skill = SHADOW_SKILLS[SHADOW_SOURCES[record.sourceId].role];
    if (!skill || record.level < SHADOW_SKILL_UNLOCK_LEVEL) return null;
    return { ...skill, damageMultiplier: skill.damageMultiplier * (this.getRank(record).skillPower ?? 1) };
  }

  /** Chỉ số chiến đấu đầy đủ (đã nhân theo cấp, cộng trang bị) để dựng ShadowSoldier. */
  getCombatStats(record) {
    const role = this.getRole(record);
    const rank = this.getRank(record);
    const growth = 1 + SHADOW_LEVEL_GROWTH * (record.level - 1);
    const gear = this.getGearBonus(record);
    return {
      id: record.id,
      name: record.name,
      level: record.level,
      exp: record.exp,
      expToNext: this.expToNext(record.level),
      role: SHADOW_SOURCES[record.sourceId].role,
      roleName: role.name,
      rankId: this.getRankId(record),
      rankName: rank.name,
      rankColor: rank.color,
      rankTier: this.getRankOrder(record),
      color: role.color,
      sprite: SHADOW_SOURCES[record.sourceId].sprite ?? null,
      ranged: Boolean(role.ranged),
      skill: this.getSkill(record),
      maxHp: Math.round(record.base.maxHp * growth) + gear.hp,
      atk: Math.round(record.base.atk * growth) + gear.atk,
      def: Math.round(record.base.def * growth) + gear.def,
      crit: Math.min(0.75, role.crit + gear.crit),
      speed: role.speed,
      attackRange: role.attackRange,
      attackCooldown: role.attackCooldown,
      knockback: role.knockback,
      radius: role.radius,
    };
  }

  /**
   * Sau khi thắng một tầng, quân bóng đã ra trận lên 1 cấp nhưng không vượt cấp của chủ nhân.
   * @returns {{id:string, name:string, level:number}[]} những quân bóng vừa lên cấp
   */
  levelUpAfterVictory(masterLevel, formation = 'normal') {
    const leveled = [];
    for (const record of this.getSquad(formation)) {
      if (record.level >= masterLevel) continue;
      record.level += 1;
      record.exp = 0;
      leveled.push({ id: record.id, name: record.name, level: record.level });
    }
    return leveled;
  }

  // ---------- Lưu / tải ----------

  toData() {
    return {
      army: this.army.map((record) => ({ ...record, base: { ...record.base }, gear: { ...record.gear } })),
      squads: Object.fromEntries(FORMATIONS.map((key) => [key, [...this.squads[key]]])),
      books: { ...this.books },
      items: { ...this.items },
      claimed: [...this.claimed],
      stones: this.stones,
    };
  }

  /** Giữ id đã lưu nếu hợp lệ và chưa bị dùng (để viễn chinh còn tham chiếu đúng), nếu không thì cấp id mới. */
  claimId(savedId) {
    const match = typeof savedId === 'string' ? /^shadow-(\d{1,9})$/.exec(savedId) : null;
    if (match && !this.get(savedId)) {
      this.nextId = Math.max(this.nextId, Number(match[1]) + 1);
      return savedId;
    }
    let id = `shadow-${this.nextId}`;
    while (this.get(id)) {
      this.nextId += 1;
      id = `shadow-${this.nextId}`;
    }
    this.nextId += 1;
    return id;
  }

  /** Dựng lại từ save: bỏ quân bóng có loại lạ, làm sạch số, cắt theo sức chứa kho và đội hình. */
  static fromData(data, options = {}) {
    if (!data || typeof data !== 'object') throw new Error('Dữ liệu quân bóng không hợp lệ');
    const shadows = new ShadowSystem(options);
    const list = Array.isArray(data.army) ? data.army : [];

    for (const saved of list) {
      if (shadows.army.length >= shadows.storageSize) break;
      if (!saved || typeof saved !== 'object' || !shadows.canArise(saved.sourceId)) continue;
      const base = saved.base && typeof saved.base === 'object' ? saved.base : {};
      const gear = {};
      if (saved.gear && typeof saved.gear === 'object') {
        for (const slot of SLOTS) {
          if (typeof saved.gear[slot] === 'string') gear[slot] = saved.gear[slot];
        }
      }
      const source = SHADOW_SOURCES[saved.sourceId];
      const allowedRanks = shadows.reachableRanks(saved.sourceId); // gồm bậc đạt được bằng thăng bậc / tiến hóa
      const record = {
        id: shadows.claimId(saved.id),
        sourceId: saved.sourceId,
        rank: allowedRanks.has(saved.rank) ? saved.rank : source.rank,
        name: typeof saved.name === 'string' && saved.name ? saved.name.slice(0, 40) : defaultName(saved.sourceId),
        level: toInteger(saved.level, 1, MAX_SAVED_LEVEL, 1),
        exp: toInteger(saved.exp, 0, MAX_SAVED_EXP, 0),
        base: {
          maxHp: toInteger(base.maxHp, 1, MAX_SAVED_STAT, 1),
          atk: toInteger(base.atk, 1, MAX_SAVED_STAT, 1),
          def: toInteger(base.def, 0, MAX_SAVED_STAT, 0),
        },
        gear,
      };
      record.exp = Math.min(record.exp, shadows.expToNext(record.level) - 1);
      shadows.army.push(record);
    }

    // Cấp nhân vật không biết ở đây: chỉ cắt theo số ô tối đa; cấp không giảm nên đội lưu hợp lệ vẫn đúng ô
    for (const formation of FORMATIONS) {
      const ids = Array.isArray(data.squads?.[formation]) ? data.squads[formation] : [];
      for (const id of ids) {
        if (typeof id === 'string') shadows.addToSquad(id, Infinity, formation);
      }
    }

    // Boss `unique` đã thu phục: lấy từ danh sách đã lưu, và từ quân đang có (save cũ chưa có danh sách)
    const claimedIds = Array.isArray(data.claimed) ? data.claimed : [];
    for (const id of [...claimedIds, ...shadows.army.map((record) => record.sourceId)]) {
      if (typeof id === 'string' && SHADOW_SOURCES[id]?.unique) shadows.claimed.add(id);
    }

    shadows.stones = toInteger(data.stones, 0, STONE.max, 0);
    const books = data.books && typeof data.books === 'object' ? data.books : {};
    for (const id of Object.keys(shadows.books)) shadows.books[id] = toInteger(books[id], 0, MAX_BOOKS, 0);
    const items = data.items && typeof data.items === 'object' ? data.items : {};
    for (const id of Object.keys(shadows.items)) shadows.items[id] = toInteger(items[id], 0, MAX_BOOKS, 0);
    return shadows;
  }
}
