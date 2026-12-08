// Dữ liệu 10 tầng của MVP. TowerSystem chỉ đọc bảng này, không có điều kiện riêng cho từng tầng.
//
// monsters:   danh sách loại quái kèm trọng số xuất hiện
// monsterCount: tổng số quái thường phải tiêu diệt (không gồm boss)
// maxAlive:   số quái thường tối đa cùng lúc trên sàn (quái còn lại xuất hiện dần)
// boss:       id trong bossData.js hoặc null
// equipmentReward: id trang bị nhận ở lần thắng đầu tiên (định nghĩa ở equipmentData, Phase 4)
// bookReward: sách EXP quân bóng nhận mỗi lần thắng tầng ({ idSách: số lượng }, xem SHADOW_EXP_BOOKS)

export const TOWER_FLOORS = [
  {
    floor: 1, name: 'Sảnh Đầu Tiên',
    monsters: [{ type: 'goblin', weight: 1 }], monsterCount: 4, maxAlive: 3,
    boss: null, expReward: 30, goldReward: 20, equipmentReward: null, bookReward: { small: 1 },
  },
  {
    floor: 2, name: 'Hang Sói',
    monsters: [{ type: 'goblin', weight: 2 }, { type: 'wolf', weight: 3 }], monsterCount: 5, maxAlive: 3,
    boss: null, expReward: 45, goldReward: 30, equipmentReward: null, bookReward: { small: 1 },
  },
  {
    floor: 3, name: 'Hầm Xương',
    monsters: [{ type: 'skeleton', weight: 3 }, { type: 'wolf', weight: 1 }], monsterCount: 6, maxAlive: 3,
    boss: null, expReward: 60, goldReward: 40, equipmentReward: 'leather_armor', bookReward: { small: 1 },
  },
  {
    floor: 4, name: 'Lối Đi Cổ',
    monsters: [{ type: 'goblin', weight: 1 }, { type: 'skeleton', weight: 2 }, { type: 'wolf', weight: 2 }],
    monsterCount: 7, maxAlive: 4,
    boss: null, expReward: 80, goldReward: 55, equipmentReward: null, bookReward: { small: 1 },
  },
  {
    floor: 5, name: 'Đại Điện Orc',
    monsters: [{ type: 'goblin', weight: 1 }, { type: 'wolf', weight: 1 }], monsterCount: 4, maxAlive: 2,
    boss: 'orc_warlord', expReward: 200, goldReward: 150, equipmentReward: 'ironfang_blade', bookReward: { medium: 1 },
  },
  {
    floor: 6, name: 'Pháo Đài Đổ Nát',
    monsters: [{ type: 'skeleton', weight: 3 }, { type: 'orc', weight: 1 }], monsterCount: 6, maxAlive: 4,
    boss: null, expReward: 110, goldReward: 80, equipmentReward: null, bookReward: { small: 2 },
  },
  {
    floor: 7, name: 'Hành Lang Gầm Thét',
    monsters: [{ type: 'orc', weight: 2 }, { type: 'wolf', weight: 1 }, { type: 'skeleton', weight: 2 }],
    monsterCount: 7, maxAlive: 4,
    boss: null, expReward: 140, goldReward: 100, equipmentReward: 'warden_helm', bookReward: { small: 2 },
  },
  {
    floor: 8, name: 'Điện Bóng Tối',
    monsters: [{ type: 'orc', weight: 2 }, { type: 'skeleton', weight: 1 }, { type: 'shadow_knight', weight: 1 }],
    monsterCount: 6, maxAlive: 4,
    boss: null, expReward: 170, goldReward: 125, equipmentReward: null, bookReward: { small: 2 },
  },
  {
    floor: 9, name: 'Cầu Thang Hư Vô',
    monsters: [{ type: 'shadow_knight', weight: 2 }, { type: 'orc', weight: 1 }, { type: 'skeleton', weight: 1 }],
    monsterCount: 8, maxAlive: 4,
    boss: null, expReward: 210, goldReward: 150, equipmentReward: 'shade_ring', bookReward: { small: 2 },
  },
  {
    floor: 10, name: 'Ngai Vàng Bóng Tối',
    monsters: [{ type: 'shadow_knight', weight: 1 }, { type: 'skeleton', weight: 1 }], monsterCount: 4, maxAlive: 2,
    boss: 'shadow_sovereign', expReward: 500, goldReward: 400, equipmentReward: 'monarch_dagger', bookReward: { medium: 1, large: 1 },
  },
];
