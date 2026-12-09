// Dữ liệu ba chế độ thử thách. ModeSystem đọc bảng này; số liệu cân bằng sửa ở đây.
// unlockFloor: phải vượt tầng này của tháp chính mới vào được. formation: đội hình dùng (SQUAD_RULES).

export const MODES = {
  endless: {
    id: 'endless', name: 'Tháp Vô Tận', unlockFloor: 5, formation: 'large',
    description: 'Từng đợt quái mạnh dần không giới hạn. Thưởng của đợt đã qua được giữ kể cả khi gục.',
  },
  boss_rush: {
    id: 'boss_rush', name: 'Săn Boss', unlockFloor: 5, formation: 'normal',
    description: 'Đấu liên tiếp bốn boss: né đòn, gọi lá chắn và làm sụp sàn đấu.',
  },
  arena: {
    id: 'arena', name: 'Đấu Trường Bóng Tối', unlockFloor: 3, formation: 'normal',
    description: 'Trụ vững đủ thời gian khi quái dồn tới từ mọi phía.',
  },
};

// Chỉ số quái dùng cho thưởng và cho xác bóng không vượt mức tầng này, để chế độ vô hạn
// không tạo ra quân bóng hay EXP tăng không giới hạn.
export const MODE_STAT_CAP_FLOOR = 100;
export const MODE_KILL_REWARD_RATIO = 0.5;

export const ENDLESS = {
  baseMonsters: 6, monstersPerWave: 2, maxMonsters: 30,
  baseAlive: 5, aliveEveryWaves: 2, maxAlive: 14,
  startFloor: 4, // Sức mạnh quái đợt n = tầng (startFloor + n)
  spawnInterval: 0.35, wavePause: 2.5, healRatio: 0.2,
  bossEvery: 5, bosses: ['orc_warlord', 'shadow_sovereign'],
  // Không có đợt cuối: từ sau đợt rampFromWave, mỗi đợt quái và boss mạnh thêm theo lũy thừa (ngoài đường của tháp)
  rampFromWave: 6, hpRamp: 1.04, atkRamp: 1.035,
  pool: [
    { fromWave: 1, type: 'goblin' }, { fromWave: 1, type: 'wolf' }, { fromWave: 2, type: 'skeleton' },
    { fromWave: 4, type: 'orc' }, { fromWave: 6, type: 'shadow_knight' },
  ],
  waveReward: { exp: 25, gold: 20 }, // nhân với số đợt
  milestones: [
    { every: 3, books: { small: 1 } },
    { every: 5, items: { general_seal: 1 } },
    { every: 10, items: { marshal_seal: 1 }, books: { large: 1 } },
  ],
  titles: [
    { wave: 5, name: 'Kẻ Dò Vực Sâu' },
    { wave: 10, name: 'Thợ Săn Vực Sâu' },
    { wave: 20, name: 'Quân Chủ Bóng Tối' },
  ],
  leaderboardSize: 5,
};

export const BOSS_RUSH = {
  statFloor: 10, pause: 3, healRatio: 0.4,
  stages: [
    { boss: 'orc_warlord', hpScale: 2, atkScale: 1.15, reward: { exp: 120, gold: 90, books: { medium: 1 } } },
    { boss: 'wraith_duelist', reward: { exp: 180, gold: 130, items: { general_seal: 1 } } },
    { boss: 'iron_colossus', reward: { exp: 260, gold: 190, books: { large: 1 } } },
    { boss: 'abyss_titan', reward: { exp: 420, gold: 320, items: { marshal_seal: 1 } } },
  ],
};

export const ARENA = {
  duration: 120, statFloor: 7,
  startInterval: 1.4, endInterval: 0.45,
  startAlive: 6, endAlive: 18,
  pool: [
    { from: 0, type: 'goblin' }, { from: 0, type: 'wolf' }, { from: 25, type: 'skeleton' },
    { from: 55, type: 'orc' }, { from: 85, type: 'shadow_knight' },
  ],
  reward: { exp: 450, gold: 320, books: { medium: 2 }, items: { general_seal: 1 } },
};
