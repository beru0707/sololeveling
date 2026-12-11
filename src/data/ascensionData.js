// Dữ liệu Đá Bóng Tối: thăng bậc quân bóng, trích xuất tăng cường sau boss, nguồn rơi đá.
// ShadowSystem / TowerSystem chỉ đọc bảng này, không có điều kiện riêng cho từng bậc hay từng tầng.

export const STONE = { id: 'shadow_stone', name: 'Đá Bóng Tối', max: 99999 };

/**
 * Thăng bậc bằng Đá Bóng Tối, khóa là bậc hiện tại.
 *   to: bậc mới; cost: số đá; minLevel: cấp quân bóng tối thiểu; rate: tỉ lệ thành công (0..1)
 *   failRefund: tỉ lệ đá được hoàn lại khi thất bại (quân không bị mất, không hạ bậc)
 * Hiệp sĩ tinh anh -> Tướng không nằm ở đây: vẫn dùng Ấn Tướng (EVOLUTIONS trong shadowData.js).
 */
export const PROMOTIONS = {
  normal: { to: 'elite', cost: 3, minLevel: 3, rate: 1, failRefund: 0 },
  elite: { to: 'knight', cost: 6, minLevel: 6, rate: 1, failRefund: 0 },
  knight: { to: 'elite_knight', cost: 12, minLevel: 10, rate: 0.85, failRefund: 0.5 },
  general: { to: 'marshal', cost: 40, minLevel: 15, rate: 0.6, failRefund: 0.5 },
  marshal: { to: 'grand_marshal', cost: 90, minLevel: 22, rate: 0.35, failRefund: 0.5 },
};

/**
 * Trích xuất tăng cường: bấm Q để bật, lần Arise kế tiếp tốn thêm đá và cộng `bonus` vào tỉ lệ.
 * Giá riêng của từng loại là `boostCost` trong SHADOW_SOURCES (mặc định `defaultCost`).
 */
export const EXTRACTION = { key: 'KeyQ', bonus: 0.25, defaultCost: 1 };

/**
 * Đá rơi khi thắng tầng: lần đầu vượt tầng thường, và mỗi lần hạ boss.
 *   Boss: bossBase + floor / bossPerFloors (làm tròn xuống); lần đầu vượt boss nhân firstClearBossMultiplier.
 */
export const STONE_DROPS = {
  normalFirstClear: 1,
  bossBase: 3,
  bossPerFloors: 5,
  firstClearBossMultiplier: 2,
};

/** Số đá nhận khi thắng một tầng. `data` là dữ liệu tầng (có `boss` hoặc không), `floor` là số tầng. */
export function floorStones(data, floor, firstClear) {
  if (!data.boss) return firstClear ? STONE_DROPS.normalFirstClear : 0;
  const base = STONE_DROPS.bossBase + Math.floor(floor / STONE_DROPS.bossPerFloors);
  return firstClear ? base * STONE_DROPS.firstClearBossMultiplier : base;
}
