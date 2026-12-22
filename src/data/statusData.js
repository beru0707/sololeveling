// Dữ liệu trạng thái (hiệu ứng kéo dài) và phản ứng chéo giữa các trạng thái. StatusSystem chỉ đọc bảng này,
// không có điều kiện riêng cho từng trạng thái trong code.
//
// Trường của một trạng thái:
//   name, color, short   tên hiển thị, màu, ký hiệu ngắn vẽ trên đầu thực thể
//   duration             thời gian mặc định (giây); nguồn gây trạng thái có thể ghi đè
//   dot                  { interval, atkRatio }: mỗi `interval` giây gây atkRatio x ATK của nguồn (bỏ qua giáp)
//   speedMultiplier      nhân tốc độ di chuyển (< 1 là chậm)
//   stun                 true: không di chuyển, không ra đòn, không dùng kỹ năng
//   damageTakenMultiplier nhân sát thương nhận vào (> 1 là dễ vỡ)
//
// Nguồn gây trạng thái khai báo `inflicts` trong dữ liệu của mình (kỹ năng, quái, chiêu boss):
//   inflicts: [{ status: 'slow', chance: 0.3, duration: 1.5 }]    (chance mặc định 1, duration mặc định theo bảng này)

export const STATUSES = {
  burn: {
    id: 'burn', name: 'Bỏng', short: 'B', color: '#ff7a3d', duration: 3,
    dot: { interval: 0.5, atkRatio: 0.25 },
  },
  poison: {
    id: 'poison', name: 'Độc', short: 'Đ', color: '#7bd957', duration: 5,
    dot: { interval: 1, atkRatio: 0.2 },
  },
  slow: {
    id: 'slow', name: 'Làm chậm', short: 'C', color: '#6ec6ff', duration: 2,
    speedMultiplier: 0.55,
  },
  stun: {
    id: 'stun', name: 'Choáng', short: '!', color: '#ffd84d', duration: 0.8,
    stun: true,
  },
  mark: {
    id: 'mark', name: 'Dấu bóng', short: 'D', color: '#b36bff', duration: 5,
    damageTakenMultiplier: 1.25,
  },
};

// Gây `applied` lên mục tiêu đang có `has` thì xảy ra phản ứng: tiêu hao `has` và nổ một lần
// burstMultiplier x ATK của nguồn (tính qua giáp như đòn thường).
export const REACTIONS = [
  { id: 'shadow_shatter', name: 'Bóng vỡ', has: 'mark', applied: 'stun', burstMultiplier: 1.5, color: '#d9b8ff' },
  { id: 'toxic_blast', name: 'Nổ độc', has: 'poison', applied: 'burn', burstMultiplier: 1, color: '#b6ff6e' },
];

export const STATUS_RULES = {
  bossDurationScale: 0.4, // Boss chịu trạng thái ngắn hơn (đặc biệt là choáng)
};
