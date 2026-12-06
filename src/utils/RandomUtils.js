// Hàm ngẫu nhiên nhận `rng` để test có thể thay bằng bộ sinh số cố định.

export function randomRange(min, max, rng = Math.random) {
  return min + (max - min) * rng();
}

export function randomInt(min, max, rng = Math.random) {
  return Math.floor(randomRange(min, max + 1, rng));
}

export function pick(array, rng = Math.random) {
  return array[Math.floor(rng() * array.length)];
}
