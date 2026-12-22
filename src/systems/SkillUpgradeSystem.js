// Tính kỹ năng "hiệu lực" từ kỹ năng gốc + cấp + nhánh (hàm thuần, có bộ nhớ đệm). Không có điều kiện riêng cho từng kỹ năng:
// mọi thay đổi là dữ liệu trong skillUpgradeData.js.

import { SKILL_LEVELING, SKILL_BRANCHES } from '../data/skillUpgradeData.js';

const cache = new WeakMap(); // kỹ năng gốc -> Map(khóa "cấp:nhánh" -> kỹ năng hiệu lực)

function getPath(object, path) {
  return path.split('.').reduce((o, key) => o?.[key], object);
}

function setPath(object, path, value) {
  const keys = path.split('.');
  const last = keys.pop();
  const parent = keys.reduce((o, key) => o[key], object);
  parent[last] = value;
}

function round(path, value) {
  if (path === 'mpCost') return Math.max(1, Math.round(value));
  if (path === 'cooldown' || path === 'damageMultiplier') return Math.round(value * 100) / 100;
  return Math.round(value);
}

/** Áp một bộ chỉnh sửa { mul, add, set } lên bản sao `skill` (sửa tại chỗ). `times` lần cho mul / add. */
function applyModifiers(skill, { mul = {}, add = {}, set = {} }, times = 1) {
  for (const [path, factor] of Object.entries(mul)) {
    const value = getPath(skill, path);
    if (typeof value === 'number') setPath(skill, path, round(path, value * factor ** times));
  }
  for (const [path, amount] of Object.entries(add)) {
    const value = getPath(skill, path);
    if (typeof value === 'number') setPath(skill, path, round(path, value + amount * times));
  }
  for (const [path, value] of Object.entries(set)) setPath(skill, path, structuredClone(value));
}

export function isUpgradable(skillId) {
  return SKILL_LEVELING.upgradable.includes(skillId);
}

export function getBranches(skillId) {
  return SKILL_BRANCHES[skillId] ?? [];
}

export function getBranch(skillId, branchId) {
  return getBranches(skillId).find((branch) => branch.id === branchId) ?? null;
}

/** Điểm cần để lên cấp kế tiếp, hoặc null khi đã tối đa / kỹ năng không nâng cấp được. */
export function upgradeCost(skillId, level) {
  if (!isUpgradable(skillId) || level >= SKILL_LEVELING.maxLevel) return null;
  return SKILL_LEVELING.costs[level - 1];
}

/**
 * Kỹ năng hiệu lực ở cấp `level` với nhánh `branchId` (hoặc null). Cấp 1 không nhánh trả về chính kỹ năng gốc.
 * Kết quả được dùng chung, không sửa.
 */
export function resolveSkill(base, level = 1, branchId = null) {
  if (!base || !isUpgradable(base.id)) return base;
  const lv = Math.min(Math.max(1, Math.floor(level) || 1), SKILL_LEVELING.maxLevel);
  const branch = branchId ? getBranch(base.id, branchId) : null;
  if (lv === 1 && !branch) return base;

  let perSkill = cache.get(base);
  if (!perSkill) cache.set(base, (perSkill = new Map()));
  const key = `${lv}:${branch?.id ?? ''}`;
  if (perSkill.has(key)) return perSkill.get(key);

  const skill = structuredClone(base);
  applyModifiers(skill, SKILL_LEVELING.perLevel, lv - 1);
  if (branch) applyModifiers(skill, branch);
  skill.level = lv;
  skill.branch = branch?.id ?? null;
  perSkill.set(key, skill);
  return skill;
}
