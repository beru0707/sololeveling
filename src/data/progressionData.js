// Dữ liệu tăng cấp: đường cong EXP, điểm nhận mỗi cấp, giá trị mỗi điểm chỉ số, khóa kỹ năng.
// Công thức khởi đầu; cần chỉnh lại sau khi chơi thử (xem mục cân bằng trong CLAUDE.md).

export const PROGRESSION = {
  expBase: 40, // EXP cần để lên cấp 2
  expStep: 30, // Mỗi cấp cần thêm chừng này (tăng đều), để cấp đi sát số tầng
  statPointsPerLevel: 5,
  skillPointsPerLevel: 1,
  // Chỉ số tự tăng mỗi cấp (không cần phân bổ), tính từ cấp 2 trở đi
  levelGrowth: { maxHp: 12, maxMp: 4, atk: 2, def: 0 },
  maxCrit: 0.75, // Trần tỉ lệ chí mạng
};

/** EXP cần để đi từ `level` lên `level + 1`. towerData dựa vào đây để mỗi tầng cho khoảng một cấp. */
export function expToNext(level) {
  return PROGRESSION.expBase + PROGRESSION.expStep * (level - 1);
}

/** Chơi lại tầng tháp đã qua chỉ nhận chừng này EXP (cả EXP hạ quái lẫn EXP thưởng tầng). Vàng và đồ rơi giữ nguyên. */
export const REPLAY_EXP_RATIO = 0.4;

/** Chỉ số có thể cộng điểm và giá trị cộng cho mỗi điểm. Khóa trùng với khóa trong PLAYER_BASE. */
export const STAT_POINT_VALUES = {
  atk: { label: 'Sức mạnh (ATK)', perPoint: 2 },
  def: { label: 'Phòng thủ (DEF)', perPoint: 1 },
  maxHp: { label: 'Máu tối đa (HP)', perPoint: 10 },
  maxMp: { label: 'Mana tối đa (MP)', perPoint: 5 },
  crit: { label: 'Chí mạng', perPoint: 0.005, percent: true },
  spd: { label: 'Tốc độ (SPD)', perPoint: 3 },
};

/** Kỹ năng có sẵn từ đầu. */
export const STARTING_SKILLS = ['basic_attack', 'slash', 'dash'];

/** Kỹ năng cần mở khóa bằng điểm kỹ năng: id -> số điểm. */
export const SKILL_UNLOCK_COST = {
  shadow_strike: 1,
  shadow_explosion: 2,
  arise: 2,
};

/** Danh hiệu hiển thị ở Hồ sơ Quân Vương (menu chính): lấy mục có minLevel cao nhất mà cấp hiện tại đạt tới. */
export const MONARCH_TITLES = [
  { minLevel: 1, name: 'Quân Vương Tập Sự' },
  { minLevel: 20, name: 'Thợ Săn Bóng Đêm' },
  { minLevel: 40, name: 'Quân Vương Bóng Đêm' },
  { minLevel: 70, name: 'Chúa Tể Bóng Tối' },
];

export function monarchTitle(level) {
  return MONARCH_TITLES.reduce((best, entry) => (level >= entry.minLevel ? entry : best), MONARCH_TITLES[0]).name;
}
