// Dữ liệu tăng cấp: đường cong EXP, điểm nhận mỗi cấp, giá trị mỗi điểm chỉ số, khóa kỹ năng.
// Công thức khởi đầu; cần chỉnh lại sau khi chơi thử (xem mục cân bằng trong CLAUDE.md).

export const PROGRESSION = {
  expBase: 40, // EXP cần để lên cấp 2
  expGrowth: 1.35, // Mỗi cấp cần nhiều hơn cấp trước 35%
  statPointsPerLevel: 3,
  skillPointsPerLevel: 1,
  // Chỉ số tự tăng mỗi cấp (không cần phân bổ), tính từ cấp 2 trở đi
  levelGrowth: { maxHp: 8, maxMp: 3, atk: 1, def: 0 },
  maxCrit: 0.75, // Trần tỉ lệ chí mạng
};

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
