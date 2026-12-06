// Va chạm hình tròn / hình quạt / đoạn thẳng. Mọi thực thể có { x, y, radius }.

export function circlesOverlap(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y) <= a.radius + b.radius;
}

/**
 * Kiểm tra `target` có nằm trong hình quạt xuất phát từ `origin`, hướng `dir` (vector đơn vị).
 * Có tính bán kính của mục tiêu để đòn đánh sát rìa vẫn trúng.
 * @param {number} halfAngle Nửa góc quạt (radian)
 */
export function pointInArc(origin, dir, range, halfAngle, target) {
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const dist = Math.hypot(dx, dy);
  if (dist - target.radius > range) return false;
  if (dist <= target.radius) return true; // Đã chồng lên tâm đòn đánh

  const cos = (dir.x * dx + dir.y * dy) / dist;
  const angle = Math.acos(Math.max(-1, Math.min(1, cos)));
  // Nới góc theo bán kính mục tiêu: mục tiêu to thì "rộng" hơn khi nhìn từ xa
  const tolerance = Math.asin(Math.min(1, target.radius / dist));
  return angle <= halfAngle + tolerance;
}

/** Khoảng cách từ điểm (px, py) tới đoạn thẳng A-B. */
export function distanceToSegment(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const lengthSq = abx * abx + aby * aby;
  if (lengthSq === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lengthSq));
  return Math.hypot(px - (ax + abx * t), py - (ay + aby * t));
}
