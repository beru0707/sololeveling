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

/** Chọn một phần tử theo trọng số. `entries` có dạng [{ weight, ... }]. */
export function pickWeighted(entries, rng = Math.random) {
  const total = entries.reduce((sum, entry) => sum + entry.weight, 0);
  let roll = rng() * total;
  for (const entry of entries) {
    roll -= entry.weight;
    if (roll < 0) return entry;
  }
  return entries[entries.length - 1];
}
