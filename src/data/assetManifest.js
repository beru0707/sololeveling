// Danh sách ảnh cần tải trước khi vào game: { khóa: đường dẫn }.
// Thêm ảnh mới ở đây; AssetManager tự tải. Ảnh lỗi chỉ làm game dùng hình vẽ dự phòng.

export const ASSET_MANIFEST = {
  player: 'assets/sprites/player.png',
};

// Cách vẽ sprite người chơi (pixel trên canvas, ảnh gốc 233x320).
// anchorX: vị trí bàn chân theo chiều ngang của ảnh (0..1); chân nằm lệch trái thân ảnh vì lưỡi dao đỏ vươn sang phải.
export const PLAYER_SPRITE = {
  height: 78,
  anchorX: 0.42,
};
