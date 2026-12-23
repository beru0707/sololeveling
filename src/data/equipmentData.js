// Dữ liệu trang bị và bộ trang bị. Nhận từ phần thưởng tầng (equipmentReward trong towerData.js)
// và đồ rơi ngẫu nhiên (lootData.js).
// Mythic đã khai báo độ hiếm nhưng chưa có món nào trong MVP.

export const SLOTS = ['weapon', 'armor', 'helmet', 'accessory'];

export const SLOT_NAMES = {
  weapon: 'Vũ khí',
  armor: 'Giáp',
  helmet: 'Mũ',
  accessory: 'Phụ kiện',
};

export const RARITIES = {
  common: { name: 'Thường', color: '#b9b5cf' },
  rare: { name: 'Hiếm', color: '#4da3ff' },
  epic: { name: 'Sử thi', color: '#b36bff' },
  legendary: { name: 'Huyền thoại', color: '#ffb84d' },
  mythic: { name: 'Thần thoại', color: '#ff5d8a' },
};

// atk / def / hp / crit là chỉ số cộng thêm (crit tính theo 0..1).
export const EQUIPMENT = {
  leather_armor: {
    id: 'leather_armor', name: 'Giáp da thợ săn', slot: 'armor', rarity: 'common', set: 'hunter',
    atk: 0, def: 3, hp: 15, crit: 0,
    description: 'Bộ giáp da nhẹ, đủ để đỡ vài đòn đầu.',
  },
  ironfang_blade: {
    id: 'ironfang_blade', name: 'Lưỡi Nanh Sắt', slot: 'weapon', rarity: 'rare',
    atk: 8, def: 0, hp: 0, crit: 0.03,
    description: 'Con dao rèn từ nanh của Tướng Orc.',
  },
  warden_helm: {
    id: 'warden_helm', name: 'Mũ Vệ Binh', slot: 'helmet', rarity: 'rare', set: 'warden',
    atk: 0, def: 4, hp: 20, crit: 0,
    description: 'Chiếc mũ của một vệ binh canh hành lang tháp.',
  },
  shade_ring: {
    id: 'shade_ring', name: 'Nhẫn Bóng Tối', slot: 'accessory', rarity: 'epic', set: 'shade',
    atk: 4, def: 0, hp: 10, crit: 0.05,
    description: 'Chiếc nhẫn thì thầm những điều của bóng tối.',
  },
  monarch_dagger: {
    id: 'monarch_dagger', name: 'Dao Găm Quân Chủ', slot: 'weapon', rarity: 'legendary', set: 'monarch',
    atk: 16, def: 0, hp: 0, crit: 0.08,
    description: 'Vũ khí của kẻ từng ngự trên ngai vàng bóng tối.',
  },
  hunter_blade: {
    id: 'hunter_blade', name: 'Dao Thợ Săn', slot: 'weapon', rarity: 'common', set: 'hunter',
    atk: 4, def: 0, hp: 0, crit: 0.01,
    description: 'Dao ngắn mòn cán của thợ săn hạng thấp.',
  },
  hunter_hood: {
    id: 'hunter_hood', name: 'Mũ Trùm Thợ Săn', slot: 'helmet', rarity: 'common', set: 'hunter',
    atk: 0, def: 2, hp: 10, crit: 0,
    description: 'Mũ trùm sờn màu, che được gió hầm ngục.',
  },
  hunter_charm: {
    id: 'hunter_charm', name: 'Bùa Thợ Săn', slot: 'accessory', rarity: 'common', set: 'hunter',
    atk: 1, def: 0, hp: 10, crit: 0.01,
    description: 'Lá bùa cầu may trước khi qua cổng.',
  },
  warden_plate: {
    id: 'warden_plate', name: 'Giáp Vệ Binh', slot: 'armor', rarity: 'rare', set: 'warden',
    atk: 0, def: 7, hp: 35, crit: 0,
    description: 'Tấm giáp nặng của đội canh tháp.',
  },
  warden_mace: {
    id: 'warden_mace', name: 'Chùy Vệ Binh', slot: 'weapon', rarity: 'rare', set: 'warden',
    atk: 7, def: 2, hp: 0, crit: 0,
    description: 'Chùy sắt dùng để giữ cổng.',
  },
  warden_seal: {
    id: 'warden_seal', name: 'Ấn Vệ Binh', slot: 'accessory', rarity: 'rare', set: 'warden',
    atk: 0, def: 3, hp: 30, crit: 0,
    description: 'Huy hiệu của người gác không lùi bước.',
  },
  shade_fang: {
    id: 'shade_fang', name: 'Nanh Bóng Tối', slot: 'weapon', rarity: 'epic', set: 'shade',
    atk: 12, def: 0, hp: 0, crit: 0.06,
    description: 'Lưỡi dao như tan vào bóng đêm.',
  },
  shade_coat: {
    id: 'shade_coat', name: 'Áo Choàng Bóng Tối', slot: 'armor', rarity: 'epic', set: 'shade',
    atk: 0, def: 9, hp: 50, crit: 0.02,
    description: 'Áo choàng nuốt cả ánh đuốc.',
  },
  shade_mask: {
    id: 'shade_mask', name: 'Mặt Nạ Bóng Tối', slot: 'helmet', rarity: 'epic', set: 'shade',
    atk: 3, def: 5, hp: 25, crit: 0.02,
    description: 'Sau mặt nạ chỉ còn hai đốm tím.',
  },
  monarch_mantle: {
    id: 'monarch_mantle', name: 'Chiến Bào Quân Chủ', slot: 'armor', rarity: 'legendary', set: 'monarch',
    atk: 4, def: 14, hp: 110, crit: 0,
    description: 'Chiến bào của kẻ thống lĩnh đạo quân bóng.',
  },
  monarch_crown: {
    id: 'monarch_crown', name: 'Vương Miện Quân Chủ', slot: 'helmet', rarity: 'legendary', set: 'monarch',
    atk: 6, def: 9, hp: 70, crit: 0.02,
    description: 'Vương miện đen lạnh như đá.',
  },
  monarch_signet: {
    id: 'monarch_signet', name: 'Nhẫn Ấn Quân Chủ', slot: 'accessory', rarity: 'legendary', set: 'monarch',
    atk: 10, def: 0, hp: 40, crit: 0.06,
    description: 'Con dấu mà quân bóng cúi đầu tuân theo.',
  },
};

export const EMPTY_BONUS = { atk: 0, def: 0, hp: 0, crit: 0 };

// Bộ trang bị: mặc đủ `pieces` món khác ô cùng bộ thì được cộng `bonus` (các mốc cộng dồn).
export const SETS = {
  hunter: { name: 'Bộ Thợ Săn', tiers: [
    { pieces: 2, bonus: { def: 3, hp: 30 } },
    { pieces: 4, bonus: { atk: 8, crit: 0.03 } },
  ] },
  warden: { name: 'Bộ Vệ Binh', tiers: [
    { pieces: 2, bonus: { def: 8 } },
    { pieces: 4, bonus: { hp: 120 } },
  ] },
  shade: { name: 'Bộ Bóng Tối', tiers: [
    { pieces: 2, bonus: { crit: 0.06 } },
    { pieces: 4, bonus: { atk: 25 } },
  ] },
  monarch: { name: 'Bộ Quân Chủ', tiers: [
    { pieces: 2, bonus: { atk: 20 } },
    { pieces: 4, bonus: { atk: 20, hp: 250, crit: 0.08 } },
  ] },
};

/** Id gốc trong dữ liệu của một món trong túi ("shade_fang#2" -> "shade_fang"). */
export function baseIdOf(itemId) {
  return String(itemId).split('#')[0];
}

/** Số món đang mặc của mỗi bộ: { setId: n }. `items` là danh sách dữ liệu món. */
export function countSets(items) {
  const counts = {};
  for (const item of items) if (item?.set) counts[item.set] = (counts[item.set] ?? 0) + 1;
  return counts;
}

/** Tổng chỉ số cộng thêm từ các mốc bộ đã đạt. */
export function setBonus(items) {
  const total = { ...EMPTY_BONUS };
  for (const [setId, count] of Object.entries(countSets(items))) {
    for (const tier of SETS[setId]?.tiers ?? []) {
      if (count < tier.pieces) continue;
      for (const [stat, value] of Object.entries(tier.bonus)) total[stat] += value;
    }
  }
  return total;
}
