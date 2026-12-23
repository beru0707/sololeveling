// Kỹ năng riêng của quân bóng (mỗi vai trò một chiêu, tự dùng) và lệnh chỉ huy (phím G).
// ShadowAISystem chỉ đọc hai bảng này, không có điều kiện riêng cho từng vai trò hay lệnh.

/** Quân bóng phải đạt cấp này mới dùng được kỹ năng. */
export const SHADOW_SKILL_UNLOCK_LEVEL = 3;

/**
 * Khóa là vai trò trong SHADOW_ROLES.
 *   center: tâm vùng đánh ('self' quanh bản thân, 'target' quanh mục tiêu); radius: bán kính vùng (0 = chỉ mục tiêu)
 *   range: khoảng cách tối đa tới mục tiêu để tung chiêu; blink: nhảy ra sau lưng mục tiêu trước khi đánh
 *   damageMultiplier: nhân ATK (còn nhân `skillPower` theo cấp bậc); inflicts: trạng thái gây ra (statusData.js)
 */
export const SHADOW_SKILLS = {
  tank: {
    name: 'Trấn áp', center: 'self', radius: 85, range: 60, damageMultiplier: 0.8, cooldown: 9, knockback: 200,
    color: '#4da3ff', inflicts: [{ status: 'stun', chance: 0.7 }],
  },
  damage_dealer: {
    name: 'Trảm nguyệt', center: 'target', radius: 70, range: 60, damageMultiplier: 1.8, cooldown: 7, knockback: 160,
    color: '#b36bff',
  },
  assassin: {
    name: 'Ám sát', center: 'target', radius: 0, range: 220, blink: true, damageMultiplier: 2.2, cooldown: 8, knockback: 60,
    color: '#ff5d8a', inflicts: [{ status: 'mark' }],
  },
  mage: {
    name: 'Hỏa cầu', center: 'target', radius: 70, range: 210, damageMultiplier: 1.2, cooldown: 8, knockback: 60,
    color: '#ff7a3d', inflicts: [{ status: 'burn' }],
  },
};

/**
 * Lệnh, theo thứ tự đổi khi bấm G (mục đầu là mặc định).
 *   focus: cả đội đánh mục tiêu gần người chơi nhất
 *   leash: chỉ đánh quái cách người chơi trong ngần này px, ngoài ra về đội hình
 *   damageTaken: nhân sát thương quân bóng phải nhận
 */
export const SHADOW_COMMANDS = [
  { id: 'assault', name: 'Tấn công' },
  { id: 'focus', name: 'Tập trung', focus: true },
  { id: 'guard', name: 'Hộ vệ', leash: 160, damageTaken: 0.7 },
];
