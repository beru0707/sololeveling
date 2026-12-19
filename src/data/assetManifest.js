// Danh sách ảnh cần tải trước khi vào game: { khóa: đường dẫn }.
// Thêm ảnh mới ở đây; AssetManager tự tải. Ảnh lỗi chỉ làm game dùng hình vẽ dự phòng.

// Hình boss và quân bóng (người dùng cung cấp, 2026-12-13): đã cắt sát viền, bàn chân nằm sát đáy ảnh.
// Boss / quân bóng tham chiếu bằng khóa ở đây (`sprite: 'bear_boss'` trong bossData, shadowData) nên đổi tầng hay đổi boss
// chỉ cần sửa bảng dữ liệu, không đụng code vẽ. height: chiều cao vẽ trong game (pixel logic); anchorX: vị trí bàn chân theo chiều ngang (0..1).
// walk (tùy chọn, người dùng gửi 2026-12-14): bảng đi bộ 4x4 (16 khung, đã cắt chung một hộp) chỉ phát khi đang di chuyển, đứng yên dùng ảnh đơn.
//   height / anchorX: chiều cao hộp khung và vị trí chân (cùng cách với `PLAYER_WALK`, đã quy đổi để thân nhân vật cùng cỡ với ảnh đơn);
//   footDrop: độ lệch dọc (pixel logic) để chân khung trung bình trùng chân ảnh đơn; fps: tốc độ phát.
export const CREATURE_SPRITES = {
  bear_boss: { src: 'assets/sprites/creatures/bear_boss.png', height: 128, anchorX: 0.5,
    walk: { src: 'assets/sprites/creatures/bear_boss_walk.png', fps: 10, height: 131.4, anchorX: 0.482, footDrop: 1.6 },
  },
  ant_boss: { src: 'assets/sprites/creatures/ant_boss.png', height: 116, anchorX: 0.5,
    walk: { src: 'assets/sprites/creatures/ant_boss_walk.png', fps: 16, height: 119.6, anchorX: 0.507, footDrop: 1.5 },
  },
  knight_boss: { src: 'assets/sprites/creatures/knight_boss.png', height: 124, anchorX: 0.5,
    walk: { src: 'assets/sprites/creatures/knight_boss_walk.png', fps: 12, height: 126.7, anchorX: 0.464, footDrop: 1.8 },
  },
  // Quái thường (người dùng cung cấp 2026-12-19): ảnh đơn màu gốc + bảng đi bộ 4x4. Chỉ có hướng nhìn sang phải, lật theo hướng di chuyển.
  // Ảnh đơn cắt sát viền (chân sát đáy); anchorX là trọng tâm thân (để chuyển giữa ảnh đơn và bảng đi bộ không bị nhảy ngang).
  wolf: { src: 'assets/sprites/creatures/wolf.png', height: 48, anchorX: 0.561,
    walk: { src: 'assets/sprites/creatures/wolf_walk.png', fps: 14, height: 49.9, anchorX: 0.574, footDrop: 0.9 },
    attack: { src: 'assets/sprites/creatures/wolf_attack.png', height: 48.7, anchorX: 0.531, footDrop: 0.2 },
  },
  goblin: { src: 'assets/sprites/creatures/goblin.png', height: 54, anchorX: 0.413,
    walk: { src: 'assets/sprites/creatures/goblin_walk.png', fps: 12, height: 59.6, anchorX: 0.436, footDrop: 1.4 },
    attack: { src: 'assets/sprites/creatures/goblin_attack.png', height: 64.1, anchorX: 0.397, footDrop: 0.4 },
  },
  bear_shadow: { src: 'assets/sprites/creatures/bear_shadow.png', height: 70, anchorX: 0.5,
    walk: { src: 'assets/sprites/creatures/bear_shadow_walk.png', fps: 10, height: 73.0, anchorX: 0.481, footDrop: 1.5 },
  },
  ant_shadow: { src: 'assets/sprites/creatures/ant_shadow.png', height: 62, anchorX: 0.5,
    walk: { src: 'assets/sprites/creatures/ant_shadow_walk.png', fps: 16, height: 64.7, anchorX: 0.554, footDrop: 1.5 },
  },
  knight_shadow: { src: 'assets/sprites/creatures/knight_shadow.png', height: 81.6, anchorX: 0.5,
    walk: { src: 'assets/sprites/creatures/knight_shadow_walk.png', fps: 12, height: 84.4, anchorX: 0.47, footDrop: 2.2 },
  },
};

export const creatureKey = (id) => `sprite_${id}`;
export const creatureWalkKey = (id) => `sprite_${id}_walk`;
export const creatureAttackKey = (id) => `sprite_${id}_attack`;
export const CREATURE_WALK = { cols: 4, rows: 4, frames: 16 };
// Bảng tấn công (tùy chọn `attack`, cùng lưới 4x4): khung 0..7 là gồng đòn (phát theo tiến độ windup), khung 8 là lúc đòn trúng,
// khung 8..15 là ra đòn và hồi chiêu (phát theo tiến độ recover). Cắt cùng cách bảng đi bộ (height / anchorX / footDrop quy đổi cùng cỡ thân).
export const CREATURE_ATTACK = { cols: 4, rows: 4, frames: 16, windupFrames: 8 };

export const ASSET_MANIFEST = {
  ...Object.fromEntries(Object.entries(CREATURE_SPRITES).map(([id, sprite]) => [creatureKey(id), sprite.src])),
  ...Object.fromEntries(Object.entries(CREATURE_SPRITES).filter(([, sprite]) => sprite.walk).map(([id, sprite]) => [creatureWalkKey(id), sprite.walk.src])),
  ...Object.fromEntries(Object.entries(CREATURE_SPRITES).filter(([, sprite]) => sprite.attack).map(([id, sprite]) => [creatureAttackKey(id), sprite.attack.src])),
  player: 'assets/sprites/player.png', // Ảnh đơn nhân vật gốc: menu, màn Nhân vật, dự phòng khi chưa có bảng đi bộ
  menu_bg: 'assets/backgrounds/menu.jpg', // Ảnh nền menu chính (người dùng cung cấp, đã có sẵn logo, nhân vật, quân bóng): vẽ phủ kín, UI đè lên
  battle_bg: 'assets/backgrounds/battle.jpg', // Nền phòng chiến đấu (người dùng cung cấp), vẽ phủ kín sàn đấu
  player_walk: 'assets/sprites/player_walk.png', // Bảng 4x4 khung đi bộ (cùng nhân vật gốc), dùng trong trận
};

// Bảng animation đi bộ: lưới cols x rows khung bằng nhau (kích thước khung = ảnh / lưới).
// Các khung đã cắt cùng một hộp nên bàn chân thẳng hàng giữa các khung.
// height: chiều cao vẽ trong game (pixel logic); anchorX: vị trí bàn chân theo chiều ngang khung (0..1);
// idleFrame: khung dùng khi đứng yên; fps: tốc độ phát khi đang di chuyển.
export const PLAYER_WALK = {
  cols: 4,
  rows: 4,
  frames: 16,
  fps: 16,
  idleFrame: 4,
  height: 81,
  anchorX: 0.378,
};

// Vùng đầu của ảnh đơn nhân vật dùng cho chân dung trên HUD.
// x, size tính theo chiều rộng ảnh; y theo chiều cao ảnh.
export const PLAYER_PORTRAIT = { x: 0.11, y: 0, size: 0.66 };

// Cách vẽ sprite người chơi (pixel trên canvas, ảnh gốc 233x320).
// anchorX: vị trí bàn chân theo chiều ngang của ảnh (0..1); chân nằm lệch trái thân ảnh vì lưỡi dao đỏ vươn sang phải.
export const PLAYER_SPRITE = {
  height: 78,
  anchorX: 0.42,
};
