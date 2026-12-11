// Dữ liệu Bệ Rèn: cường hóa trang bị +1..+15. Công thức nằm ở đây, ForgeSystem không có số cứng.
//
// Mỗi cấp cường hóa cộng `statPerLevel` x chỉ số gốc (ATK / DEF / HP / Chí mạng).
// Thất bại: giữ nguyên cấp, mất vàng (không hạ cấp, không vỡ đồ).
// Chi phí từ cấp L lên L+1: baseCost x rarityCost[độ hiếm] x costGrowth^L.

export const FORGE = {
  maxLevel: 15,
  statPerLevel: 0.12,
  baseCost: 60,
  costGrowth: 1.45,
  rarityCost: { common: 1, rare: 1.5, epic: 2.2, legendary: 3.5, mythic: 5 },
  // Tỉ lệ thành công theo cấp ĐÍCH (+1 ... +15)
  rates: [1, 1, 1, 1, 1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.45, 0.4, 0.35, 0.3, 0.25],
};

export const FORGE_STATS = ['atk', 'def', 'hp', 'crit'];

/** Chỉ số của món đồ ở cấp cường hóa `level` (cấp 0 = chỉ số gốc). Chỉ số gốc > 0 luôn tăng mỗi cấp. */
export function enhancedStats(item, level = 0) {
  const lv = Math.max(0, Math.min(FORGE.maxLevel, Math.floor(level) || 0));
  const factor = 1 + FORGE.statPerLevel * lv;
  const scale = (value) => (value ? Math.ceil(value * factor - 1e-9) : 0);
  return {
    atk: scale(item.atk),
    def: scale(item.def),
    hp: scale(item.hp),
    crit: item.crit ? Math.round(item.crit * factor * 10000) / 10000 : 0,
  };
}

/** Vàng cần để lên từ cấp `level`. */
export function enhanceCost(item, level) {
  return Math.round(FORGE.baseCost * (FORGE.rarityCost[item.rarity] ?? 1) * FORGE.costGrowth ** level);
}

/** Tỉ lệ thành công khi lên từ cấp `level` (0..1). */
export function enhanceRate(level) {
  return FORGE.rates[level] ?? 0;
}

/**
 * Tái rèn: đổi các dòng chỉ số phụ (affix) của một món bằng vàng. Mỗi dòng là một chỉ số khác nhau,
 * giá trị tung trong khoảng `pool` x hệ số độ hiếm. Kết quả mới chỉ thay dòng cũ khi người chơi chọn Giữ.
 */
export const REFORGE = {
  baseCost: 150,
  rarityCost: { common: 1, rare: 1.5, epic: 2.2, legendary: 3.5, mythic: 5 },
  lines: { common: 1, rare: 1, epic: 2, legendary: 2, mythic: 3 }, // Số dòng theo độ hiếm
  scale: { common: 1, rare: 1.5, epic: 2, legendary: 3, mythic: 4 }, // Hệ số giá trị theo độ hiếm
  pool: { atk: [1, 4], def: [1, 3], hp: [5, 20], crit: [0.005, 0.02] },
};

/** Giá trị tối đa của một dòng chỉ số phụ ở độ hiếm này. */
export function affixMax(stat, rarity) {
  const [, max] = REFORGE.pool[stat];
  const value = max * (REFORGE.scale[rarity] ?? 1);
  return stat === 'crit' ? Math.round(value * 10000) / 10000 : Math.round(value);
}

/** Chi phí một lần tái rèn. */
export function reforgeCost(item) {
  return Math.round(REFORGE.baseCost * (REFORGE.rarityCost[item.rarity] ?? 1));
}

/** Tung các dòng chỉ số phụ cho món `item`. Trả về { stat: giá trị }. */
export function rollAffixes(item, rng = Math.random) {
  const stats = Object.keys(REFORGE.pool);
  const count = Math.min(stats.length, REFORGE.lines[item.rarity] ?? 1);
  const scale = REFORGE.scale[item.rarity] ?? 1;
  const picked = {};
  for (let i = 0; i < count; i += 1) {
    const index = Math.min(stats.length - 1, Math.floor(rng() * stats.length));
    const stat = stats.splice(index, 1)[0];
    const [lo, hi] = REFORGE.pool[stat];
    const raw = (lo + rng() * (hi - lo)) * scale;
    picked[stat] = stat === 'crit' ? Math.round(raw * 10000) / 10000 : Math.max(1, Math.round(raw));
  }
  return picked;
}
