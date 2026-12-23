// Dữ liệu quân bóng (Shadow Army). Quái nào Arise được và thành vai trò gì nằm hết ở đây;
// ShadowSystem / ShadowSoldier chỉ đọc dữ liệu, không có điều kiện riêng cho từng loại quái.

export const MAX_SHADOW_STORAGE = 30; // Kho chứa: tổng số quân bóng sở hữu
export const CORPSE_LIFETIME = 7; // Xác bóng tồn tại bao lâu (giây) để người chơi kịp Arise
export const SHADOW_POWER = 0.7; // Quân bóng yếu hơn bản gốc; mạnh dần nhờ lên cấp
export const SHADOW_LEVEL_GROWTH = 0.08; // Mỗi cấp tăng 8% HP / ATK / DEF so với chỉ số gốc

/** EXP cần để lên cấp kế của quân bóng: base * growth^(level-1). */
export const SHADOW_EXP = { base: 30, growth: 1.25 };

/**
 * Cấp bậc, từ thấp đến cao (thứ tự trong bảng là thứ tự xếp hạng). multiplier: hệ số chỉ số.
 * skillPower: hệ số sát thương kỹ năng quân bóng (shadowSkillData.js).
 * Đặc quyền (dữ liệu, không viết điều kiện riêng trong code):
 *   canEquip: mang trang bị; canUseBooks: dùng sách EXP; levelCapBonus: được vượt cấp chủ nhân
 *   bằng ngần này cấp (chỉ khi dùng sách / viễn chinh); commandSize: số quân dẫn theo khi viễn chinh
 *   (0 = không được làm chỉ huy); survivesDeath: gục trong trận vẫn còn trong kho để hồi phục
 *   (không có cờ này thì gục là bị loại khỏi kho).
 */
export const SHADOW_RANKS = {
  normal: { name: 'Thường', skillPower: 1, color: '#b9b5cf', multiplier: 1 },
  elite: { name: 'Tinh anh', skillPower: 1.05, color: '#6fd3a0', multiplier: 1.12 },
  knight: { name: 'Hiệp sĩ', skillPower: 1.1, color: '#4da3ff', multiplier: 1.25 },
  elite_knight: { name: 'Hiệp sĩ tinh anh', skillPower: 1.15, color: '#7a8bff', multiplier: 1.4 },
  general: { name: 'Tướng', skillPower: 1.25, color: '#b36bff', multiplier: 1.6, survivesDeath: true },
  marshal: {
    name: 'Nguyên soái', skillPower: 1.4, color: '#ffb84d', multiplier: 1.85, survivesDeath: true,
    canEquip: true, canUseBooks: true, levelCapBonus: 2, commandSize: 3,
  },
  grand_marshal: {
    name: 'Đại nguyên soái', skillPower: 1.6, color: '#ff5d8a', multiplier: 2.2, survivesDeath: true,
    canEquip: true, canUseBooks: true, levelCapBonus: 4, commandSize: 5,
  },
};

const LOW_RANKS = ['normal', 'elite', 'knight', 'elite_knight'];

/** Hai nhóm cấp bậc (chỉ để hiển thị): 4 bậc lính và 3 bậc cao cấp. Quy tắc gục lấy từ `survivesDeath` của từng bậc. */
export const RANK_GROUPS = [
  { id: 'soldier', name: 'Lính', ranks: LOW_RANKS },
  { id: 'elite', name: 'Cao cấp', ranks: ['general', 'marshal', 'grand_marshal'] },
];

/**
 * Đội hình ra trận. Mỗi nhóm cấp bậc có số ô riêng; `unlockLevels[i]` là cấp nhân vật
 * cần để mở ô thứ i+1, nên độ dài mảng cũng là số quân tối đa của nhóm.
 *   normal: đội quân bóng mặc định, dùng ở mọi nơi (người chơi sắp ở màn Quân bóng)
 *   large: chỉ Tháp Vô Tận; được chọn lại trước mỗi lượt chơi, khởi đầu là bản sao của đội mặc định
 */
export const SQUAD_RULES = {
  normal: {
    name: 'Đội quân bóng',
    groups: [
      { name: 'Tướng trở lên', ranks: ['general', 'marshal', 'grand_marshal'], unlockLevels: [1, 8] },
      { name: 'Lính', ranks: LOW_RANKS, unlockLevels: [1, 1, 1, 6, 10] },
    ],
  },
  large: {
    name: 'Đội Tháp Vô Tận',
    groups: [
      { name: 'Đại nguyên soái', ranks: ['grand_marshal'], unlockLevels: [1, 15] },
      { name: 'Nguyên soái', ranks: ['marshal'], unlockLevels: [1, 12] },
      { name: 'Tướng', ranks: ['general'], unlockLevels: [1, 8, 16] },
      { name: 'Lính', ranks: LOW_RANKS, unlockLevels: [1, 1, 1, 4, 6, 8, 10, 12, 14, 16] },
    ],
  },
};

/** Vật phẩm tiến hóa, chỉ nhận từ các chế độ thử thách. */
export const EVOLUTION_ITEMS = {
  general_seal: { id: 'general_seal', name: 'Ấn Tướng' },
  marshal_seal: { id: 'marshal_seal', name: 'Ấn Nguyên Soái' },
};

/** Bước tiến hóa theo cấp bậc hiện tại. Chỉ quân có `canEvolve` trong SHADOW_SOURCES dùng được. */
export const EVOLUTIONS = {
  elite_knight: { to: 'general', itemId: 'general_seal' },
  general: { to: 'marshal', itemId: 'marshal_seal' },
};

export const SHADOW_NAME_MAX = 24;

/** Sách kinh nghiệm: chỉ Nguyên soái trở lên dùng được. exp là EXP quân bóng nhận được. */
export const SHADOW_EXP_BOOKS = {
  small: { id: 'small', name: 'Sách EXP nhỏ', exp: 80 },
  medium: { id: 'medium', name: 'Sách EXP vừa', exp: 250 },
  large: { id: 'large', name: 'Sách EXP lớn', exp: 800 },
};

/**
 * Viễn chinh: Nguyên soái / Đại nguyên soái dẫn quân đi dọn tầng đã qua mà không cần người chơi.
 * Thời gian chạy thật (kể cả khi đóng game). Sức mạnh quân đội so với độ khó tầng quyết định tỉ lệ thắng.
 */
export const EXPEDITION = {
  baseDuration: 60, // giây
  durationPerFloor: 20,
  goldRatio: 0.6, // Vàng nhận = vàng thưởng tầng * tỉ lệ
  expRatio: 0.8, // EXP mỗi quân tham gia = EXP thưởng tầng * tỉ lệ
  bookRatio: 0.5, // Số sách = sách thưởng tầng * tỉ lệ (làm tròn lên, tối thiểu 1 loại có sách)
  chanceBase: 0.1,
  chancePerPower: 0.55, // chance = base + perPower * (sức mạnh quân / sức mạnh yêu cầu)
  chanceMin: 0.05,
  chanceMax: 0.95,
  difficultyMonsters: 3, // Độ khó tầng = (số quái trung bình) * sức mạnh quái trung bình ...
  difficultyBossWeight: 1.5, // ... + boss * hệ số này
};

/**
 * Vai trò: hp / atk / def là hệ số nhân lên chỉ số quái gốc.
 * attackRange: tính từ mép quân bóng tới mép mục tiêu. ranged: đứng xa bắn.
 * speed: px/giây (người chơi 150; quân bóng đi chậm hơn hoặc ngang, Sát thủ ngang người chơi).
 */
export const SHADOW_ROLES = {
  tank: {
    name: 'Tanker', color: '#4da3ff', hp: 1.5, atk: 0.7, def: 1.6,
    speed: 90, attackRange: 18, attackCooldown: 1.3, knockback: 160, radius: 17, crit: 0.02,
  },
  damage_dealer: {
    name: 'Sát thương', color: '#b36bff', hp: 1, atk: 1.2, def: 1,
    speed: 115, attackRange: 20, attackCooldown: 1.0, knockback: 120, radius: 14, crit: 0.08,
  },
  assassin: {
    name: 'Sát thủ', color: '#ff5d8a', hp: 0.7, atk: 1.1, def: 0.6,
    speed: 150, attackRange: 16, attackCooldown: 0.6, knockback: 60, radius: 12, crit: 0.2,
  },
  mage: {
    name: 'Pháp sư', color: '#5de0d0', hp: 0.7, atk: 1.4, def: 0.6,
    speed: 90, attackRange: 190, attackCooldown: 1.5, knockback: 40, radius: 13, crit: 0.1,
    ranged: true,
  },
};

/**
 * Quái / boss có thể Arise: khóa là typeId của Monster hoặc Boss.
 *   rank: cấp bậc cố định (quái thường). Với boss, rank là cấp dự phòng và cấp thật do rankRoll quyết định.
 *   ariseChance: tỉ lệ thành công ở lần thử đầu (0..1).
 *   unique: boss chỉ thu phục được một lần; thu phục rồi thì không để lại xác bóng ở các lần gặp sau (kể cả khi đã giải tán quân đó).
 *   ariseAttempts: số lần được thử trên cùng một xác khi thất bại (mặc định 1: thất bại là mất xác).
 *   attemptBonus: mỗi lần thất bại, lần thử kế tiếp cộng thêm ngần này vào tỉ lệ (bù cho người chơi xui).
 *   rankRoll: { cấpBậc: trọngSố }, cấp bậc rơi ngẫu nhiên khi Arise thành công (boss cho bậc hiếm).
 *   boostCost: số Đá Bóng Tối cho một lần trích xuất tăng cường (mặc định EXTRACTION.defaultCost)
 *   corpseLife: thời gian xác tồn tại, mặc định CORPSE_LIFETIME; mỗi lần thất bại còn lượt thử thì được làm mới.
 * Tướng / Nguyên soái / Đại nguyên soái chỉ rơi ra từ boss; boss tầng càng cao càng dễ ra bậc cao.
 */
export const SHADOW_SOURCES = {
  goblin: { role: 'damage_dealer', rank: 'normal', ariseChance: 0.7 },
  wolf: { role: 'assassin', rank: 'elite', ariseChance: 0.65 },
  skeleton: { role: 'mage', rank: 'elite', ariseChance: 0.6 },
  orc: { role: 'tank', rank: 'knight', ariseChance: 0.5 },
  shadow_knight: { role: 'damage_dealer', rank: 'elite_knight', ariseChance: 0.4, canEvolve: true },
  orc_warlord: {
    role: 'tank', rank: 'general', ariseChance: 0.35, ariseAttempts: 3, attemptBonus: 0.1, corpseLife: 12, unique: true, boostCost: 4,
    rankRoll: { general: 65, marshal: 30, grand_marshal: 5 },
  },
  shadow_sovereign: {
    role: 'mage', rank: 'general', ariseChance: 0.25, ariseAttempts: 3, attemptBonus: 0.1, corpseLife: 12, unique: true, boostCost: 6,
    rankRoll: { general: 30, marshal: 45, grand_marshal: 25 },
  },
  // Boss tháp có hình riêng (thử nghiệm 2026-12-13). sprite: khóa trong CREATURE_SPRITES, là bản màu tím khi đã Arise.
  frost_bear: {
    role: 'tank', rank: 'general', ariseChance: 0.35, ariseAttempts: 3, attemptBonus: 0.1, corpseLife: 12, unique: true, boostCost: 4,
    rankRoll: { general: 65, marshal: 30, grand_marshal: 5 }, sprite: 'bear_shadow',
  },
  swarm_king: {
    role: 'assassin', rank: 'general', ariseChance: 0.25, ariseAttempts: 3, attemptBonus: 0.1, corpseLife: 12, unique: true, boostCost: 6,
    rankRoll: { general: 30, marshal: 45, grand_marshal: 25 }, sprite: 'ant_shadow',
  },
  crimson_knight: {
    role: 'damage_dealer', rank: 'general', ariseChance: 0.2, ariseAttempts: 3, attemptBonus: 0.1, corpseLife: 12, unique: true, boostCost: 8,
    rankRoll: { general: 15, marshal: 45, grand_marshal: 40 }, sprite: 'knight_shadow',
  },
};
