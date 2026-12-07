// Các hàm toán học dùng chung.

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

/** Chuẩn hóa vector (x, y). Vector 0 trả về (0, 0) để tránh chia cho 0. */
export function normalize(x, y) {
  const length = Math.hypot(x, y);
  if (length === 0) return { x: 0, y: 0 };
  return { x: x / length, y: y / length };
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

/** Ép giá trị đọc từ save về số nguyên trong [min, max]; không phải số hợp lệ thì dùng `fallback`. */
export function toInteger(value, min, max, fallback = min) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return clamp(Math.floor(number), min, max);
}
