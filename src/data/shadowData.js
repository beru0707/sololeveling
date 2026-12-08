// Dữ liệu quân bóng (Shadow Army). Quái nào Arise được và thành vai trò gì nằm hết ở đây;
// ShadowSystem / ShadowSoldier chỉ đọc dữ liệu, không có điều kiện riêng cho từng loại quái.

export const MAX_SHADOW_ARMY = 3; // Đội hình ban đầu
export const CORPSE_LIFETIME = 7; // Xác bóng tồn tại bao lâu (giây) để người chơi kịp Arise
export const SHADOW_POWER = 0.7; // Quân bóng yếu hơn bản gốc; mạnh dần nhờ lên cấp
export const SHADOW_LEVEL_GROWTH = 0.08; // Mỗi cấp tăng 8% HP / ATK / DEF so với chỉ số gốc

/** Cấp bậc, quyết định hệ số chỉ số. */
export const SHADOW_RANKS = {
  soldier: { name: 'Binh sĩ', multiplier: 1 },
  elite: { name: 'Tinh nhuệ', multiplier: 1.1 },
  knight: { name: 'Hiệp sĩ', multiplier: 1.2 },
  marshal: { name: 'Thống lĩnh', multiplier: 1.3 },
};

/**
 * Vai trò: hp / atk / def là hệ số nhân lên chỉ số quái gốc.
 * attackRange: tính từ mép quân bóng tới mép mục tiêu. ranged: đứng xa bắn.
 */
export const SHADOW_ROLES = {
  tank: {
    name: 'Tanker', color: '#4da3ff', hp: 1.5, atk: 0.7, def: 1.6,
    speed: 150, attackRange: 18, attackCooldown: 1.3, knockback: 160, radius: 17, crit: 0.02,
  },
  damage_dealer: {
    name: 'Sát thương', color: '#b36bff', hp: 1, atk: 1.2, def: 1,
    speed: 175, attackRange: 20, attackCooldown: 1.0, knockback: 120, radius: 14, crit: 0.08,
  },
  assassin: {
    name: 'Sát thủ', color: '#ff5d8a', hp: 0.7, atk: 1.1, def: 0.6,
    speed: 240, attackRange: 16, attackCooldown: 0.6, knockback: 60, radius: 12, crit: 0.2,
  },
  mage: {
    name: 'Pháp sư', color: '#5de0d0', hp: 0.7, atk: 1.4, def: 0.6,
    speed: 150, attackRange: 190, attackCooldown: 1.5, knockback: 40, radius: 13, crit: 0.1,
    ranged: true,
  },
};

/** Quái / boss có thể Arise: khóa là typeId của Monster hoặc Boss. ariseChance 0..1. */
export const SHADOW_SOURCES = {
  goblin: { role: 'damage_dealer', rank: 'soldier', ariseChance: 0.7 },
  wolf: { role: 'assassin', rank: 'soldier', ariseChance: 0.7 },
  skeleton: { role: 'mage', rank: 'soldier', ariseChance: 0.65 },
  orc: { role: 'tank', rank: 'elite', ariseChance: 0.5 },
  shadow_knight: { role: 'damage_dealer', rank: 'knight', ariseChance: 0.4 },
  orc_warlord: { role: 'tank', rank: 'marshal', ariseChance: 0.3 },
  shadow_sovereign: { role: 'mage', rank: 'marshal', ariseChance: 0.2 },
};
