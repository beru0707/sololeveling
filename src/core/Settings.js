// Thiết lập người chơi (localStorage, chỉ trên máy này). Dùng chung cho Menu (đổi) và hệ thống hiệu ứng (đọc).
// Giữ bản sao trong bộ nhớ để đọc mỗi lần trúng đòn không phải chạm localStorage.

export const SETTINGS_KEY = 'shadow-tower-settings';

export const DEFAULT_SETTINGS = {
  effects: true, // Hiệu ứng nền ở menu (khói mana, bụi sáng)
  pixelFx: true, // Hiệu ứng chiến đấu pixel art (thư viện pixelfx)
  volume: 0.6, // Âm lượng 0..1 (0 = tắt tiếng)
};

let cache = null;

export function readSettings() {
  if (cache) return { ...cache };
  let loaded = { ...DEFAULT_SETTINGS };
  try {
    const raw = globalThis.localStorage?.getItem(SETTINGS_KEY);
    if (raw) loaded = { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    // Dữ liệu hỏng hoặc không đọc được thì dùng mặc định
  }
  cache = loaded;
  return { ...cache };
}

export function writeSettings(settings) {
  cache = { ...DEFAULT_SETTINGS, ...settings };
  try {
    globalThis.localStorage?.setItem(SETTINGS_KEY, JSON.stringify(cache));
  } catch {
    // Không lưu được thì bỏ qua: thiết lập chỉ có hiệu lực trong phiên này
  }
}

/** Dành cho test: bỏ bản sao trong bộ nhớ để lần đọc kế tiếp đọc lại localStorage. */
export function resetSettingsCache() {
  cache = null;
}

export const isPixelFxEnabled = () => readSettings().pixelFx !== false;
