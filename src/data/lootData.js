// Đồ rơi ngẫu nhiên khi thắng tầng trong tháp (kể cả chơi lại). Chỉnh tỉ lệ ở đây.

export const LOOT = {
  dropChance: { normal: 0.2, boss: 0.75 },
  /** Trọng số độ hiếm theo tầng: lấy dòng đầu tiên có `maxFloor` >= tầng. */
  brackets: [
    { maxFloor: 4, weights: { common: 85, rare: 15 } },
    { maxFloor: 10, weights: { common: 55, rare: 37, epic: 8 } },
    { maxFloor: 30, weights: { common: 30, rare: 45, epic: 22, legendary: 3 } },
    { maxFloor: 60, weights: { common: 15, rare: 40, epic: 35, legendary: 10 } },
    { maxFloor: Infinity, weights: { common: 5, rare: 30, epic: 45, legendary: 20 } },
  ],
  /** Boss nhân trọng số để dễ ra đồ hiếm hơn. */
  bossWeight: { common: 0.3, rare: 1, epic: 2, legendary: 2 },
  /** Tỉ lệ món rơi ra có sẵn dòng chỉ số phụ (giống tái rèn). */
  affixChance: 0.35,
  /** Túi đầy thì đồ rơi được đổi thẳng thành vàng. Trang bị thưởng tầng không bị giới hạn. */
  bagLimit: 60,
  sellPrice: { common: 40, rare: 100, epic: 260, legendary: 700, mythic: 1500 },
  sellPerLevel: 0.5, // mỗi cấp cường hóa cộng thêm 50% giá bán
};
