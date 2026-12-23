// Dữ liệu 100 tầng: tầng 1-10 viết tay, tầng 11-100 sinh từ bảng ZONES ở cuối file. TowerSystem chỉ đọc bảng này, không có điều kiện riêng cho từng tầng.
//
// monsters:   danh sách loại quái kèm trọng số xuất hiện
// monsterCount: tổng số quái thường phải tiêu diệt (không gồm boss)
// maxAlive:   số quái thường tối đa cùng lúc trên sàn (quái còn lại xuất hiện dần)
// boss:       id trong bossData.js hoặc null
// equipmentReward: id trang bị nhận ở lần thắng đầu tiên (định nghĩa ở equipmentData, Phase 4)
// bookReward: sách EXP quân bóng nhận mỗi lần thắng tầng ({ idSách: số lượng }, xem SHADOW_EXP_BOOKS)

import { REWARD_GROWTH_PER_FLOOR, createMonsterStats } from './monsterData.js';
import { BOSSES } from './bossData.js';
import { expToNext } from './progressionData.js';

// Boss cố định theo tầng (ghi đè mọi quy tắc khác). Muốn đổi boss của một tầng thì sửa ở đây, không cần đụng code.
// Boss ở đây có ảnh riêng (`sprite` trong bossData.js); tầng boss còn lại xoay vòng theo BOSS_ROTATION.
export const BOSS_FLOORS = {
  5: 'frost_bear',
  10: 'swarm_king',
  15: 'crimson_knight',
};

const FIRST_FLOORS = [
  {
    floor: 1, name: 'Sảnh Đầu Tiên',
    monsters: [{ type: 'goblin', weight: 1 }], monsterCount: 4, maxAlive: 3,
    boss: null, goldReward: 20, equipmentReward: null, bookReward: { small: 1 },
  },
  {
    floor: 2, name: 'Hang Sói',
    monsters: [{ type: 'goblin', weight: 2 }, { type: 'wolf', weight: 3 }], monsterCount: 5, maxAlive: 3,
    boss: null, goldReward: 30, equipmentReward: null, bookReward: { small: 1 },
  },
  {
    floor: 3, name: 'Hầm Xương',
    monsters: [{ type: 'skeleton', weight: 3 }, { type: 'wolf', weight: 1 }], monsterCount: 6, maxAlive: 3,
    boss: null, goldReward: 40, equipmentReward: 'leather_armor', bookReward: { small: 1 },
  },
  {
    floor: 4, name: 'Lối Đi Cổ',
    monsters: [{ type: 'goblin', weight: 1 }, { type: 'skeleton', weight: 2 }, { type: 'wolf', weight: 2 }],
    monsterCount: 7, maxAlive: 4,
    boss: null, goldReward: 55, equipmentReward: null, bookReward: { small: 1 },
  },
  {
    floor: 5, name: 'Hang Gấu Băng',
    monsters: [{ type: 'goblin', weight: 1 }, { type: 'wolf', weight: 1 }], monsterCount: 4, maxAlive: 2,
    boss: BOSS_FLOORS[5], goldReward: 150, equipmentReward: 'ironfang_blade', bookReward: { medium: 1 },
  },
  {
    floor: 6, name: 'Pháo Đài Đổ Nát',
    monsters: [{ type: 'skeleton', weight: 3 }, { type: 'orc', weight: 1 }], monsterCount: 6, maxAlive: 4,
    boss: null, goldReward: 80, equipmentReward: null, bookReward: { small: 2 },
  },
  {
    floor: 7, name: 'Hành Lang Gầm Thét',
    monsters: [{ type: 'orc', weight: 2 }, { type: 'wolf', weight: 1 }, { type: 'skeleton', weight: 2 }],
    monsterCount: 7, maxAlive: 4,
    boss: null, goldReward: 100, equipmentReward: 'warden_helm', bookReward: { small: 2 },
  },
  {
    floor: 8, name: 'Điện Bóng Tối',
    monsters: [{ type: 'orc', weight: 2 }, { type: 'skeleton', weight: 1 }, { type: 'shadow_knight', weight: 1 }],
    monsterCount: 6, maxAlive: 4,
    boss: null, goldReward: 125, equipmentReward: null, bookReward: { small: 2 },
  },
  {
    floor: 9, name: 'Cầu Thang Hư Vô',
    monsters: [{ type: 'shadow_knight', weight: 2 }, { type: 'orc', weight: 1 }, { type: 'skeleton', weight: 1 }],
    monsterCount: 7, maxAlive: 3,
    boss: null, goldReward: 150, equipmentReward: 'shade_ring', bookReward: { small: 2 },
  },
  {
    floor: 10, name: 'Tổ Kiến Hắc Giáp',
    monsters: [{ type: 'shadow_knight', weight: 1 }, { type: 'skeleton', weight: 1 }], monsterCount: 4, maxAlive: 2,
    boss: BOSS_FLOORS[10], goldReward: 400, equipmentReward: 'monarch_dagger', bookReward: { medium: 1, large: 1 },
  },
];

// Mỗi vùng 10 tầng (11-20, 21-30, ..., 91-100): tên và trọng số quái.
const ZONES = [
  { name: 'Hầm Ngục Sâu', monsters: { goblin: 1, wolf: 2, skeleton: 3, orc: 1 } },
  { name: 'Rừng Nanh Đêm', monsters: { wolf: 4, orc: 2, skeleton: 1 } },
  { name: 'Mộ Địa Lãng Quên', monsters: { skeleton: 4, shadow_knight: 1, wolf: 1 } },
  { name: 'Lò Rèn Orc', monsters: { orc: 4, skeleton: 2, shadow_knight: 1 } },
  { name: 'Thành Trì Bóng Đêm', monsters: { shadow_knight: 2, orc: 2, skeleton: 2 } },
  { name: 'Vực Gió Hú', monsters: { wolf: 3, shadow_knight: 2, orc: 1 } },
  { name: 'Điện Thờ Hư Không', monsters: { shadow_knight: 3, skeleton: 2 } },
  { name: 'Chiến Trường Cổ', monsters: { shadow_knight: 3, orc: 3, wolf: 1 } },
  { name: 'Đỉnh Tháp Quân Chủ', monsters: { shadow_knight: 4, orc: 2 } },
];

// Cứ 5 tầng một boss, xoay vòng theo thứ tự này (tầng 100 luôn là Vực Chủ).
const BOSS_ROTATION = ['wraith_duelist', 'iron_colossus', 'abyss_titan', 'orc_warlord', 'shadow_sovereign'];
const BOSS_REWARD_MULTIPLIER = 2.5;
export const TOTAL_FLOORS = 100;

function createUpperFloor(floor) {
  const zone = ZONES[Math.floor((floor - 11) / 10)];
  const step = ((floor - 1) % 10) + 1; // 1..10 trong vùng
  const rotated = floor % 5 === 0 ? BOSS_ROTATION[((floor - 15) / 5) % BOSS_ROTATION.length] : null;
  const boss = floor === TOTAL_FLOORS ? 'abyss_titan' : BOSS_FLOORS[floor] ?? rotated;
  const growth = REWARD_GROWTH_PER_FLOOR ** (floor - 9);
  const rewardScale = boss ? BOSS_REWARD_MULTIPLIER : 1;
  const books = floor <= 30 ? { small: 3 } : floor <= 60 ? { medium: 1 } : { medium: 2 };
  return {
    floor,
    name: boss ? `Cửa Ải ${zone.name}` : `${zone.name} ${step}`,
    monsters: Object.entries(zone.monsters).map(([type, weight]) => ({ type, weight })),
    monsterCount: boss ? 4 : 7 + Math.floor((floor - 11) / 15),
    maxAlive: boss ? 2 : 4 + Math.floor((floor - 11) / 30),
    boss,
    goldReward: Math.round(150 * growth * rewardScale),
    equipmentReward: null,
    bookReward: boss ? { large: 1 } : books,
  };
}

// Mỗi tầng cho tổng EXP (hạ quái + thưởng tầng) xấp xỉ một cấp ở mức cấp bằng số tầng.
const FLOOR_LEVEL_SHARE = { normal: 1, boss: 1.2 };
const MIN_CLEAR_SHARE = 0.3; // Thưởng hoàn thành luôn chiếm ít nhất chừng này

function withExpReward(data) {
  const total = data.monsters.reduce((sum, m) => sum + m.weight, 0);
  const perKill = data.monsters.reduce((sum, m) => sum + createMonsterStats(m.type, data.floor).expReward * m.weight, 0) / total;
  const killExp = perKill * data.monsterCount + (data.boss ? BOSSES[data.boss].expReward : 0);
  const target = expToNext(data.floor) * FLOOR_LEVEL_SHARE[data.boss ? 'boss' : 'normal'];
  return { ...data, expReward: Math.round(Math.max(target * MIN_CLEAR_SHARE, target - killExp)) };
}

export const TOWER_FLOORS = [
  ...FIRST_FLOORS,
  ...Array.from({ length: TOTAL_FLOORS - FIRST_FLOORS.length }, (_, i) => createUpperFloor(FIRST_FLOORS.length + 1 + i)),
].map(withExpReward);

// Vùng để lọc danh sách ở màn chọn tầng: mỗi vùng 10 tầng. Vùng I (tầng 1-10) viết tay, các vùng sau lấy tên từ ZONES.
const REGION_SIZE = 10;
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
export const TOWER_REGIONS = Array.from({ length: TOTAL_FLOORS / REGION_SIZE }, (_, i) => ({
  index: i,
  label: `Vùng ${ROMAN[i]}`,
  name: i === 0 ? 'Cổng Tháp Bóng Tối' : ZONES[i - 1].name,
  from: i * REGION_SIZE + 1,
  to: (i + 1) * REGION_SIZE,
}));

export function regionIndexOf(floor) {
  return Math.min(TOWER_REGIONS.length - 1, Math.max(0, Math.floor((floor - 1) / REGION_SIZE)));
}
