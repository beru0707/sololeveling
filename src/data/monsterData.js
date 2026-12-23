// Chỉ số quái ở tầng 1. Chỉ số thực tế được tính qua createMonsterStats() theo tầng.
//
// attackRange: khoảng cách từ mép quái tới mép người chơi mà quái bắt đầu đánh.
// windup: thời gian "gồng" trước khi đòn đánh trúng (người chơi có thể né trong lúc này).
// sprite (tùy chọn): khóa trong CREATURE_SPRITES (assetManifest.js); thiếu thì vẽ hình tròn dự phòng.
// stunTime: thời gian khựng khi bị trúng đòn. knockbackResist: nhân với lực đẩy nhận vào.
// inflicts (tùy chọn): trạng thái gây lên mục tiêu khi đòn trúng; statusImmune: trạng thái miễn nhiễm (xem statusData.js).

export const MONSTERS = {
  goblin: {
    id: 'goblin', name: 'Goblin', color: '#4c8f4a', sprite: 'goblin',
    hp: 36, atk: 12, def: 1, expReward: 10, goldReward: 5,
    speed: 80, attackRange: 16, attackCooldown: 1.4, windup: 0.45, aggroRange: 320,
    radius: 12, stunTime: 0.14, knockbackResist: 1,
  },
  wolf: {
    id: 'wolf', name: 'Sói', color: '#8a8fa3', sprite: 'wolf',
    hp: 28, atk: 10, def: 0, expReward: 12, goldReward: 6,
    speed: 155, attackRange: 14, attackCooldown: 0.9, windup: 0.3, aggroRange: 380,
    radius: 12, stunTime: 0.12, knockbackResist: 1,
  },
  skeleton: {
    id: 'skeleton', name: 'Bộ xương', color: '#cfc9b5',
    hp: 55, atk: 15, def: 3, expReward: 18, goldReward: 9,
    speed: 80, attackRange: 22, attackCooldown: 1.6, windup: 0.5, aggroRange: 300,
    radius: 13, stunTime: 0.14, knockbackResist: 1,
    inflicts: [{ status: 'slow', chance: 0.25, duration: 1.5 }], statusImmune: ['poison'],
  },
  orc: {
    id: 'orc', name: 'Orc', color: '#5f7a3a',
    hp: 110, atk: 24, def: 5, expReward: 35, goldReward: 18,
    speed: 65, attackRange: 24, attackCooldown: 2.0, windup: 0.7, aggroRange: 300,
    radius: 20, stunTime: 0.06, knockbackResist: 0.5,
    inflicts: [{ status: 'stun', chance: 0.15, duration: 0.6 }],
  },
  shadow_knight: {
    id: 'shadow_knight', name: 'Hiệp sĩ bóng', color: '#4a2f8f',
    hp: 125, atk: 24, def: 7, expReward: 55, goldReward: 30,
    speed: 105, attackRange: 24, attackCooldown: 1.3, windup: 0.5, aggroRange: 400,
    radius: 17, stunTime: 0.05, knockbackResist: 0.6,
    inflicts: [{ status: 'mark', chance: 0.2, duration: 4 }],
  },
};

// Công thức khởi đầu theo thiết kế; cần chỉnh lại sau khi chơi thử.
export const HP_GROWTH_PER_FLOOR = 1.12;
export const ATK_GROWTH_PER_FLOOR = 1.08;
export const REWARD_GROWTH_PER_FLOOR = 1.1; // Vàng
export const EXP_PER_FLOOR = 0.04; // EXP hạ quái tăng đều theo tầng (đường cong cấp cũng tăng đều)

// Từ tầng 11: người chơi chỉ mạnh lên gần như đều tay (khoảng cấp 12 ở tầng 10, cấp 43 ở tầng 100),
// nên quái tăng theo đường thẳng từ mốc tầng 10, nhanh hơn người chơi một chút. Nhân lũy thừa tiếp
// tới tầng 100 sẽ không thể qua nổi.
export const CURVE_PIVOT_FLOOR = 10;
export const HP_PER_FLOOR_AFTER_PIVOT = 0.045; // Tầng 100: gấp ~5 lần tầng 10
export const ATK_PER_FLOOR_AFTER_PIVOT = 0.031; // Tầng 100: gấp ~3.8 lần tầng 10
export const REWARD_MAX_FLOOR = 100;

/** Chỉ số của quái `typeId` ở tầng `floor` (tầng bắt đầu từ 1). */
export function createMonsterStats(typeId, floor = 1) {
  const base = MONSTERS[typeId];
  if (!base) throw new Error(`Loại quái không tồn tại: ${typeId}`);
  const steps = Math.max(0, Math.min(floor, CURVE_PIVOT_FLOOR) - 1);
  const beyond = Math.max(0, floor - CURVE_PIVOT_FLOOR);
  const rewardSteps = Math.max(0, Math.min(floor, REWARD_MAX_FLOOR) - 1);
  return {
    ...base,
    maxHp: Math.round(base.hp * HP_GROWTH_PER_FLOOR ** steps * (1 + HP_PER_FLOOR_AFTER_PIVOT * beyond)),
    atk: Math.round(base.atk * ATK_GROWTH_PER_FLOOR ** steps * (1 + ATK_PER_FLOOR_AFTER_PIVOT * beyond)),
    expReward: Math.round(base.expReward * (1 + EXP_PER_FLOOR * rewardSteps)),
    goldReward: Math.round(base.goldReward * REWARD_GROWTH_PER_FLOOR ** rewardSteps),
  };
}
