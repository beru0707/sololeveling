// Dữ liệu trang bị. Nhận từ phần thưởng tầng (equipmentReward trong towerData.js).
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
    id: 'leather_armor', name: 'Giáp da thợ săn', slot: 'armor', rarity: 'common',
    atk: 0, def: 3, hp: 15, crit: 0,
    description: 'Bộ giáp da nhẹ, đủ để đỡ vài đòn đầu.',
  },
  ironfang_blade: {
    id: 'ironfang_blade', name: 'Lưỡi Nanh Sắt', slot: 'weapon', rarity: 'rare',
    atk: 8, def: 0, hp: 0, crit: 0.03,
    description: 'Con dao rèn từ nanh của Tướng Orc.',
  },
  warden_helm: {
    id: 'warden_helm', name: 'Mũ Vệ Binh', slot: 'helmet', rarity: 'rare',
    atk: 0, def: 4, hp: 20, crit: 0,
    description: 'Chiếc mũ của một vệ binh canh hành lang tháp.',
  },
  shade_ring: {
    id: 'shade_ring', name: 'Nhẫn Bóng Tối', slot: 'accessory', rarity: 'epic',
    atk: 4, def: 0, hp: 10, crit: 0.05,
    description: 'Chiếc nhẫn thì thầm những điều của bóng tối.',
  },
  monarch_dagger: {
    id: 'monarch_dagger', name: 'Dao Găm Quân Chủ', slot: 'weapon', rarity: 'legendary',
    atk: 16, def: 0, hp: 0, crit: 0.08,
    description: 'Vũ khí của kẻ từng ngự trên ngai vàng bóng tối.',
  },
};

export const EMPTY_BONUS = { atk: 0, def: 0, hp: 0, crit: 0 };
