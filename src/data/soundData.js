// Âm thanh tổng hợp bằng Web Audio (không dùng file). Mỗi tiếng gồm nhiều lớp phát chồng.
// Lớp: wave ('sine' | 'square' | 'sawtooth' | 'triangle' | 'noise'), freq -> to (Hz, trượt trong `duration` giây),
// gain (0..1), delay (giây), attack (giây), filter: { type, freq, to } (dùng cho noise hoặc làm tối tiếng).
// `level`: hệ số nhân âm lượng của cả tiếng (tiếng nhiễu qua bộ lọc vốn nhỏ nên cần nhân lên).
// `gap`: khoảng cách tối thiểu (giây) giữa hai lần phát cùng một tiếng, tránh chồng chói tai khi trúng nhiều địch.

const note = (freq, delay, duration = 0.16, gain = 0.22, wave = 'triangle') => ({ wave, freq, to: freq, delay, duration, gain });
const noise = (from, to, duration, gain, type = 'bandpass', delay = 0) => ({
  wave: 'noise', duration, gain, delay, filter: { type, freq: from, to },
});
const tone = (wave, freq, to, duration, gain, delay = 0) => ({ wave, freq, to, duration, gain, delay });

export const SOUNDS = {
  click: { level: 3, gap: 0.03, layers: [tone('triangle', 620, 820, 0.05, 0.16)] },
  swing: { level: 5, gap: 0.08, layers: [noise(900, 2600, 0.1, 0.22)] },
  slash: { level: 2.5, layers: [noise(700, 4200, 0.18, 0.4), tone('sawtooth', 320, 110, 0.14, 0.1)] },
  dash: { level: 3, layers: [noise(400, 2400, 0.22, 0.32), tone('sine', 220, 520, 0.18, 0.12)] },
  strike: { level: 2, layers: [noise(2400, 500, 0.2, 0.34), tone('square', 180, 70, 0.22, 0.14)] },
  blast: { layers: [tone('sine', 150, 38, 0.6, 0.55), noise(1600, 160, 0.55, 0.45, 'lowpass')] },
  dodge: { level: 6, layers: [noise(500, 1500, 0.14, 0.2)] },
  hit: { level: 3.5, gap: 0.05, layers: [tone('square', 210, 80, 0.08, 0.16), noise(1800, 700, 0.06, 0.18)] },
  crit: { level: 2, gap: 0.08, layers: [tone('square', 420, 90, 0.14, 0.24), noise(3600, 900, 0.12, 0.3), note(1320, 0, 0.1, 0.1)] },
  hurt: { level: 2.5, gap: 0.12, layers: [tone('sawtooth', 190, 70, 0.18, 0.28), noise(600, 200, 0.14, 0.2, 'lowpass')] },
  kill: { level: 2.5, gap: 0.08, layers: [tone('sine', 330, 90, 0.22, 0.22), noise(900, 200, 0.2, 0.18, 'lowpass')] },
  bossKill: { layers: [tone('sine', 110, 30, 1.2, 0.55), noise(2000, 100, 1.1, 0.4, 'lowpass'), tone('sawtooth', 220, 55, 0.9, 0.12)] },
  slam: { gap: 0.1, layers: [tone('sine', 120, 36, 0.4, 0.5), noise(700, 120, 0.35, 0.3, 'lowpass')] },
  bossWarn: { layers: [tone('sawtooth', 98, 92, 0.7, 0.22), tone('sawtooth', 147, 139, 0.7, 0.16), tone('sine', 65, 49, 0.8, 0.3)] },
  reaction: { level: 2.5, gap: 0.1, layers: [tone('square', 880, 220, 0.2, 0.14), noise(3000, 600, 0.2, 0.22)] },
  arise: {
    layers: [tone('sine', 55, 110, 1.1, 0.45), tone('sawtooth', 110, 330, 0.9, 0.12), noise(200, 2400, 0.9, 0.2),
      note(440, 0.35, 0.5, 0.14), note(659, 0.5, 0.55, 0.14), note(880, 0.65, 0.7, 0.14)],
  },
  ariseFail: { level: 2, layers: [tone('sawtooth', 220, 80, 0.45, 0.18), noise(900, 150, 0.4, 0.2, 'lowpass')] },
  success: { layers: [note(660, 0), note(988, 0.09, 0.26)] },
  fail: { layers: [note(247, 0, 0.16, 0.2, 'square'), note(175, 0.12, 0.28, 0.2, 'square')] },
  victory: { layers: [note(523, 0), note(659, 0.12), note(784, 0.24), note(1047, 0.36, 0.55, 0.24)] },
  defeat: { layers: [note(392, 0, 0.3), note(311, 0.24, 0.3), note(233, 0.48, 0.8, 0.24)] },
  levelUp: { layers: [note(523, 0.5, 0.12), note(784, 0.6, 0.12), note(1047, 0.7, 0.14), note(1568, 0.8, 0.6, 0.18)] },
};

/** Kỹ năng -> tiếng khi thi triển. Arise không có ở đây: kêu theo kết quả thu phục. */
export const SKILL_SOUNDS = {
  basic_attack: 'swing',
  slash: 'slash',
  dash: 'dash',
  shadow_strike: 'strike',
  shadow_explosion: 'blast',
};
