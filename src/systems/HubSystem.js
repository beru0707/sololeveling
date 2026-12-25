// Logic thuần của Sảnh Quân Vương: kích thước bản đồ, camera bám theo, vùng kích hoạt công trình,
// vị trí quân bóng đi theo và bộ đo DPS ở khu thử chiêu. Không vẽ, không đọc input
// (HubScene nối các phần này lại), nên kiểm thử được mà không cần canvas.

import { HUB, TRAINING } from '../data/hubData.js';
import { clamp } from '../utils/MathUtils.js';

/** Chiều rộng bản đồ theo chiều rộng khung hình. */
export function worldWidthFor(frameWidth) {
  return Math.max(HUB.minWorldWidth, Math.round(frameWidth * HUB.worldScale));
}

/** Tâm công trình trên bản đồ. */
export function zoneCenter(zone, worldWidth) {
  return { x: Math.round(zone.x * worldWidth), y: zone.y };
}

/** Điểm (x, y) có nằm trong vùng elip kích hoạt của công trình không. */
export function isInZone(zone, worldWidth, x, y) {
  const center = zoneCenter(zone, worldWidth);
  const dx = (x - center.x) / zone.rx;
  const dy = (y - center.y) / zone.ry;
  return dx * dx + dy * dy <= 1;
}

/** Công trình đang đứng trong (gần tâm nhất nếu hai vùng chồng nhau), hoặc null. */
export function findActiveZone(zones, worldWidth, x, y) {
  let best = null;
  let bestScore = Infinity;
  for (const zone of zones) {
    const center = zoneCenter(zone, worldWidth);
    const dx = (x - center.x) / zone.rx;
    const dy = (y - center.y) / zone.ry;
    const score = dx * dx + dy * dy;
    if (score <= 1 && score < bestScore) {
      best = zone;
      bestScore = score;
    }
  }
  return best;
}

/** Tìm công trình bị chạm/bấm (bao gồm cả thân công trình, biển tên phía trên và vòng ma thuật dưới đất). */
export function findClickedZone(zones, worldWidth, worldX, worldY) {
  for (const zone of zones) {
    const center = zoneCenter(zone, worldWidth);
    const halfW = Math.max(zone.rx, 130);
    const top = 148;
    const bottom = center.y + zone.ry + 12;
    if (worldX >= center.x - halfW && worldX <= center.x + halfW && worldY >= top && worldY <= bottom) {
      return zone;
    }
  }
  return null;
}

/** Tâm khu thử chiêu trên bản đồ. */
export function trainingCenter(worldWidth) {
  return { x: Math.round(TRAINING.x * worldWidth), y: TRAINING.y };
}

/** Đứng trong khu thử chiêu thì MP được hồi đầy liên tục. */
export function isInTraining(worldWidth, x, y) {
  const center = trainingCenter(worldWidth);
  const dx = (x - center.x) / TRAINING.rx;
  const dy = (y - center.y) / TRAINING.ry;
  return dx * dx + dy * dy <= 1;
}

/** Vị trí camera (mép trái khung hình trên bản đồ) để nhân vật nằm giữa màn hình, không vượt biên bản đồ. */
export function cameraTarget(playerX, frameWidth, worldWidth) {
  return clamp(playerX - frameWidth / 2, 0, Math.max(0, worldWidth - frameWidth));
}

/** Camera trượt mượt tới đích (không phụ thuộc tốc độ khung hình). */
export function stepCamera(current, target, deltaTime, smoothing = HUB.camera.smoothing) {
  return current + (target - current) * (1 - Math.exp(-smoothing * deltaTime));
}

/**
 * Chỗ đứng của quân bóng thứ `index` phía sau người chơi (ngược hướng đang nhìn):
 * hai quân một hàng, hàng sau lùi xa hơn.
 * @param {number} facingX Dấu hướng nhìn ngang của người chơi (-1 hoặc 1)
 */
export function followSlot(index, leader, facingX, follow = HUB.follow) {
  const row = Math.floor(index / 2);
  const side = index % 2 === 0 ? 1 : -1;
  const sign = facingX < 0 ? -1 : 1;
  return {
    x: leader.x - sign * follow.gap * (row + 1),
    y: leader.y + side * (follow.spread + row * follow.rowSpread),
  };
}

/** Tốc độ chạy theo: nhanh hơn khi bị bỏ xa để không tụt lại. */
export function followSpeed(baseSpeed, distanceToSlot, follow = HUB.follow) {
  return distanceToSlot > follow.sprintDistance ? baseSpeed * follow.sprintFactor : baseSpeed;
}

/** Dấu (-1 / 1) của hướng nhìn ngang; hướng thẳng đứng thì giữ dấu trước đó. */
export function facingSign(facing, previous = 1) {
  if (facing.x > 0.2) return 1;
  if (facing.x < -0.2) return -1;
  return previous;
}

/** Quân bóng đội hình chính hiển thị trong Sảnh (tối đa HUB.maxFollowers). */
export function pickFollowers(squad, max = HUB.maxFollowers) {
  return squad.slice(0, max);
}

/**
 * Đo sát thương gây lên hình nhân: DPS trong cửa sổ trượt, DPS cao nhất, sát thương chí mạng cao nhất.
 * Thời gian do scene truyền vào (giây) nên kiểm thử được.
 */
export class DpsMeter {
  constructor(window = TRAINING.dpsWindow) {
    this.window = window;
    this.reset();
  }

  reset() {
    this.hits = []; // { t, damage }
    this.total = 0;
    this.count = 0;
    this.peakDps = 0;
    this.peakCrit = 0;
  }

  record(damage, crit, now) {
    this.hits.push({ t: now, damage });
    this.total += damage;
    this.count += 1;
    if (crit) this.peakCrit = Math.max(this.peakCrit, damage);
    this.peakDps = Math.max(this.peakDps, this.dps(now));
  }

  /** DPS trên các đòn trong cửa sổ; nhịp ngắn hơn 1 giây tính như 1 giây để đòn đầu tiên không vọt lên vô lý. */
  dps(now) {
    this.hits = this.hits.filter((hit) => now - hit.t <= this.window);
    if (this.hits.length === 0) return 0;
    const sum = this.hits.reduce((acc, hit) => acc + hit.damage, 0);
    const span = clamp(now - this.hits[0].t, 1, this.window);
    return sum / span;
  }
}
