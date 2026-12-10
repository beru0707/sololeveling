// Dữ liệu Sảnh Quân Vương (HubScene): kích thước bản đồ, vùng đi lại, các công trình (TriggerZone),
// khu thử chiêu và thông số quân bóng đi theo. Logic nằm ở HubSystem.js, hình vẽ ở ui/HubArt.js.
//
// Tọa độ ngang `x` của công trình là TỈ LỆ theo chiều rộng bản đồ (0..1) để bản đồ giãn theo cửa sổ;
// tọa độ dọc `y` tính bằng pixel logic (chiều cao game cố định 540).

export const HUB = {
  worldScale: 2, // Bản đồ rộng gấp 2 lần khung hình (đặc tả: 1.8x - 2.2x)
  minWorldWidth: 1920, // Cửa sổ hẹp (960) vẫn có bản đồ đủ dài
  floor: { minY: 338, maxY: 506 }, // Dải đi lại (y của tâm nhân vật); phía trên là tường và công trình
  spawn: { x: 0.07, y: 430 }, // Điểm xuất hiện khi vào Sảnh từ menu
  camera: { smoothing: 7 }, // Càng lớn camera bám càng sát
  maxFollowers: 4, // Số quân bóng đi theo (đặc tả mục 3.2)
  follow: { gap: 40, spread: 17, rowSpread: 9, sprintDistance: 140, sprintFactor: 2 },
  interactKeys: ['KeyF', 'Enter'], // Phím tương tác công trình / vào tháp
  exitKey: 'Escape', // Về menu chính
};

/**
 * Công trình: vùng kích hoạt hình elip (rx, ry quanh tâm), phím tắt mở nhanh ở mọi vị trí trong Sảnh
 * (`hotkey`, null nếu không có) và scene được mở. `from` là tên scene dùng để đặt nhân vật
 * lại đúng chỗ khi quay về Sảnh.
 */
export const HUB_ZONES = [
  {
    id: 'board', name: 'Bảng Thử Thách', short: 'Thử thách', hint: 'Nhiệm vụ, Săn Boss, Tháp Vô Tận',
    x: 0.21, y: 440, rx: 120, ry: 52, scene: 'challenge', hotkey: 'KeyT', hotkeyLabel: 'T', color: '#e0475b',
  },
  {
    id: 'barracks', name: 'Doanh Trại Quân Bóng', short: 'Quân bóng', hint: 'Đội hình, thăng cấp, viễn chinh',
    x: 0.39, y: 440, rx: 130, ry: 52, scene: 'shadows', hotkey: 'KeyV', hotkeyLabel: 'V', color: '#7a5cff',
  },
  {
    id: 'tower', name: 'Cổng Tháp Bóng Tối', short: 'Tháp', hint: 'Chọn tầng và chiến đấu',
    x: 0.58, y: 440, rx: 150, ry: 56, scene: 'tower', hotkey: null, hotkeyLabel: 'Enter', color: '#a58bff',
  },
  {
    id: 'forge', name: 'Bệ Rèn & Nhân Vật', short: 'Nhân vật', hint: 'Chỉ số, kỹ năng, trang bị',
    x: 0.75, y: 440, rx: 125, ry: 52, scene: 'inventory', hotkey: 'KeyC', hotkeyLabel: 'C', color: '#f5b041',
  },
];

/** Tên scene -> id công trình, để quay về Sảnh đứng đúng chỗ vừa rời. */
export const SCENE_TO_ZONE = Object.fromEntries(HUB_ZONES.map((zone) => [zone.scene, zone.id]));

/** Góc phải Sảnh: hình nhân luyện tập, hồi đầy MP liên tục, bảng đo DPS. */
export const TRAINING = {
  x: 0.915, // Tâm khu vực (tỉ lệ bản đồ)
  y: 430,
  rx: 200, // Đứng trong vùng này thì MP được hồi đầy liên tục
  ry: 120,
  dummyOffsets: [-95, 0, 95], // Vị trí ngang từng hình nhân so với tâm
  dummyY: [452, 410, 452],
  dummyHp: 1_000_000,
  dpsWindow: 5, // Giây: DPS tính trên các đòn trong khoảng này
};
