// Tiến trình người chơi: cấp độ, EXP, vàng, điểm chỉ số / kỹ năng, mở khóa kỹ năng.
// Chỉ chứa dữ liệu thuần (không Canvas, không DOM) để dễ kiểm thử và lưu game ở Phase 5.

import { PLAYER_BASE } from '../data/playerData.js';
import {
  PROGRESSION, STAT_POINT_VALUES, STARTING_SKILLS, SKILL_UNLOCK_COST,
} from '../data/progressionData.js';
import { EMPTY_BONUS } from '../data/equipmentData.js';
import { SKILLS } from '../data/skillData.js';
import { SKILL_LEVELING } from '../data/skillUpgradeData.js';
import { isUpgradable, upgradeCost, getBranch, getBranches } from './SkillUpgradeSystem.js';
import { toInteger } from '../utils/MathUtils.js';

const MAX_SAVED_LEVEL = 9999;
const MAX_SAVED_AMOUNT = 1_000_000_000; // Trần hợp lý cho vàng / điểm khi đọc từ save

export class ProgressionSystem {
  constructor() {
    this.level = PLAYER_BASE.level;
    this.exp = PLAYER_BASE.exp;
    this.gold = PLAYER_BASE.gold;
    this.statPoints = PLAYER_BASE.statPoints;
    this.skillPoints = PLAYER_BASE.skillPoints;
    this.allocated = {}; // statKey -> số điểm đã cộng
    for (const key of Object.keys(STAT_POINT_VALUES)) this.allocated[key] = 0;
    this.unlockedSkills = new Set(STARTING_SKILLS);
    this.skillLevels = {}; // skillId -> cấp (thiếu = 1)
    this.skillBranches = {}; // skillId -> id nhánh đã chọn
  }

  /** EXP cần để đi từ `level` lên `level + 1`. Không có cấp tối đa cứng. */
  static expToNext(level) {
    const { expBase, expGrowth, expPivotLevel, lateExpGrowth } = PROGRESSION;
    const early = Math.min(level, expPivotLevel) - 1;
    const late = Math.max(0, level - expPivotLevel);
    return Math.round(expBase * expGrowth ** early * lateExpGrowth ** late);
  }

  get expToNext() {
    return ProgressionSystem.expToNext(this.level);
  }

  addGold(amount) {
    this.gold += Math.max(0, Math.floor(amount));
  }

  /**
   * Cộng EXP và lên cấp liên tiếp nếu đủ.
   * @returns {{levelsGained:number, from:number, to:number}}
   */
  addExp(amount) {
    const from = this.level;
    this.exp += Math.max(0, Math.floor(amount));
    while (this.exp >= this.expToNext) {
      this.exp -= this.expToNext;
      this.level += 1;
      this.statPoints += PROGRESSION.statPointsPerLevel;
      this.skillPoints += PROGRESSION.skillPointsPerLevel;
    }
    return { levelsGained: this.level - from, from, to: this.level };
  }

  /** Nhận thưởng sau trận. Trả về thông tin lên cấp để màn kết quả hiển thị. */
  applyRewards({ exp = 0, gold = 0 }) {
    this.addGold(gold);
    const result = this.addExp(exp);
    return {
      ...result,
      statPointsGained: result.levelsGained * PROGRESSION.statPointsPerLevel,
      skillPointsGained: result.levelsGained * PROGRESSION.skillPointsPerLevel,
    };
  }

  /** Cộng 1 điểm chỉ số. Trả về false nếu hết điểm hoặc chỉ số không hợp lệ. */
  allocateStat(statKey) {
    if (!STAT_POINT_VALUES[statKey] || this.statPoints <= 0) return false;
    this.statPoints -= 1;
    this.allocated[statKey] += 1;
    return true;
  }

  isSkillUnlocked(skillId) {
    return this.unlockedSkills.has(skillId);
  }

  canUnlockSkill(skillId) {
    const cost = SKILL_UNLOCK_COST[skillId];
    return cost !== undefined && !this.isSkillUnlocked(skillId) && this.skillPoints >= cost;
  }

  unlockSkill(skillId) {
    if (!this.canUnlockSkill(skillId)) return false;
    this.skillPoints -= SKILL_UNLOCK_COST[skillId];
    this.unlockedSkills.add(skillId);
    return true;
  }

  getSkillLevel(skillId) {
    return this.skillLevels[skillId] ?? 1;
  }

  getSkillBranch(skillId) {
    return this.skillBranches[skillId] ?? null;
  }

  canUpgradeSkill(skillId) {
    if (!this.isSkillUnlocked(skillId)) return false;
    const cost = upgradeCost(skillId, this.getSkillLevel(skillId));
    return cost !== null && this.skillPoints >= cost;
  }

  upgradeSkill(skillId) {
    if (!this.canUpgradeSkill(skillId)) return false;
    this.skillPoints -= upgradeCost(skillId, this.getSkillLevel(skillId));
    this.skillLevels[skillId] = this.getSkillLevel(skillId) + 1;
    return true;
  }

  canChooseBranch(skillId, branchId) {
    return this.isSkillUnlocked(skillId)
      && isUpgradable(skillId)
      && !this.skillBranches[skillId]
      && this.getSkillLevel(skillId) >= SKILL_LEVELING.branchLevel
      && Boolean(getBranch(skillId, branchId))
      && this.skillPoints >= SKILL_LEVELING.branchCost;
  }

  chooseBranch(skillId, branchId) {
    if (!this.canChooseBranch(skillId, branchId)) return false;
    this.skillPoints -= SKILL_LEVELING.branchCost;
    this.skillBranches[skillId] = branchId;
    return true;
  }

  /** Tổng điểm kỹ năng đã tiêu vào cấp và nhánh (không tính điểm mở khóa kỹ năng). */
  spentSkillPoints() {
    let total = 0;
    for (const [id, level] of Object.entries(this.skillLevels)) {
      for (let l = 1; l < level; l += 1) total += upgradeCost(id, l) ?? 0;
    }
    return total + Object.keys(this.skillBranches).length * SKILL_LEVELING.branchCost;
  }

  canRespecSkills() {
    return this.spentSkillPoints() > 0 && this.gold >= SKILL_LEVELING.respecGold;
  }

  /** Đặt lại mọi cấp và nhánh, hoàn điểm đã tiêu, tốn vàng. Trả về số điểm hoàn lại (0 nếu không làm được). */
  respecSkills() {
    if (!this.canRespecSkills()) return 0;
    const refund = this.spentSkillPoints();
    this.gold -= SKILL_LEVELING.respecGold;
    this.skillPoints += refund;
    this.skillLevels = {};
    this.skillBranches = {};
    return refund;
  }

  /**
   * Chỉ số chiến đấu = gốc + tăng theo cấp + điểm đã phân bổ + trang bị.
   * Trả về object dùng thẳng cho `new Player(x, y, stats)`.
   * @param {{atk:number,def:number,hp:number,crit:number}} [equipmentBonus]
   */
  getCombatStats(equipmentBonus = EMPTY_BONUS) {
    const steps = this.level - 1;
    const growth = PROGRESSION.levelGrowth;
    const point = (key) => this.allocated[key] * STAT_POINT_VALUES[key].perPoint;
    const crit = PLAYER_BASE.crit + point('crit') + equipmentBonus.crit;

    return {
      ...PLAYER_BASE,
      level: this.level,
      exp: this.exp,
      gold: this.gold,
      statPoints: this.statPoints,
      skillPoints: this.skillPoints,
      maxHp: PLAYER_BASE.maxHp + growth.maxHp * steps + point('maxHp') + equipmentBonus.hp,
      maxMp: PLAYER_BASE.maxMp + growth.maxMp * steps + point('maxMp'),
      atk: PLAYER_BASE.atk + growth.atk * steps + point('atk') + equipmentBonus.atk,
      def: PLAYER_BASE.def + growth.def * steps + point('def') + equipmentBonus.def,
      crit: Math.min(PROGRESSION.maxCrit, crit),
      spd: PLAYER_BASE.spd + point('spd'),
      skillLevels: { ...this.skillLevels },
      skillBranches: { ...this.skillBranches },
    };
  }

  /** Dữ liệu thuần để lưu game (không function, không Set). */
  toData() {
    return {
      level: this.level,
      exp: this.exp,
      gold: this.gold,
      statPoints: this.statPoints,
      skillPoints: this.skillPoints,
      allocated: { ...this.allocated },
      unlockedSkills: [...this.unlockedSkills],
      skillLevels: { ...this.skillLevels },
      skillBranches: { ...this.skillBranches },
    };
  }

  /** Dựng lại từ dữ liệu đã lưu; giá trị sai được làm sạch thay vì làm hỏng game. */
  static fromData(data) {
    if (!data || typeof data !== 'object') throw new Error('Dữ liệu tiến trình không hợp lệ');
    const p = new ProgressionSystem();
    p.level = toInteger(data.level, 1, MAX_SAVED_LEVEL, 1);
    p.exp = Math.min(toInteger(data.exp, 0, MAX_SAVED_AMOUNT, 0), p.expToNext - 1);
    p.gold = toInteger(data.gold, 0, MAX_SAVED_AMOUNT, 0);
    p.statPoints = toInteger(data.statPoints, 0, MAX_SAVED_AMOUNT, 0);
    p.skillPoints = toInteger(data.skillPoints, 0, MAX_SAVED_AMOUNT, 0);
    const allocated = data.allocated && typeof data.allocated === 'object' ? data.allocated : {};
    for (const key of Object.keys(p.allocated)) {
      p.allocated[key] = toInteger(allocated[key], 0, MAX_SAVED_AMOUNT, 0);
    }
    // Kỹ năng khởi đầu luôn có; chỉ nhận thêm id kỹ năng thật sự tồn tại
    if (Array.isArray(data.unlockedSkills)) {
      for (const id of data.unlockedSkills) {
        if (typeof id === 'string' && SKILLS[id]) p.unlockedSkills.add(id);
      }
    }
    // Cấp và nhánh kỹ năng (save cũ không có): chỉ nhận kỹ năng đã mở, cấp kẹp trong phạm vi, nhánh phải có thật và đủ cấp
    const levels = data.skillLevels && typeof data.skillLevels === 'object' ? data.skillLevels : {};
    const branches = data.skillBranches && typeof data.skillBranches === 'object' ? data.skillBranches : {};
    for (const id of SKILL_LEVELING.upgradable) {
      if (!p.unlockedSkills.has(id)) continue;
      const level = toInteger(levels[id], 1, SKILL_LEVELING.maxLevel, 1);
      if (level > 1) p.skillLevels[id] = level;
      const branch = branches[id];
      if (level >= SKILL_LEVELING.branchLevel && typeof branch === 'string' && getBranches(id).some((b) => b.id === branch)) {
        p.skillBranches[id] = branch;
      }
    }
    return p;
  }
}
