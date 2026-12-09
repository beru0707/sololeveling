// Danh sách ảnh cần tải trước khi vào game: { khóa: đường dẫn }.
// Thêm ảnh mới ở đây; AssetManager tự tải. Ảnh lỗi chỉ làm game dùng hình vẽ dự phòng.

export const ASSET_MANIFEST = {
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
