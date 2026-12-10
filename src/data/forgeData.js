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
