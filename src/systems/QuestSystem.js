// Nhiệm vụ ngày: mỗi ngày (theo giờ máy) rút DAILY_COUNT nhiệm vụ từ QUESTS, đếm tiến độ qua `record`,
// nhận thưởng bằng `claim`. Không chứa Canvas hay DOM; `now` truyền vào để test cố định được ngày.

import { QUESTS, DAILY_COUNT } from '../data/questData.js';
import { toInteger } from '../utils/MathUtils.js';

const MAX_PROGRESS = 1_000_000;

/** Khóa ngày dạng YYYY-MM-DD theo giờ địa phương. */
export function dateKey(now = Date.now()) {
  const d = new Date(now);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Bộ sinh số ngẫu nhiên cố định theo chuỗi (cùng ngày cho cùng danh sách nhiệm vụ). */
function seededRng(text) {
  let h = 1779033703;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 3432918353) << 13 | h >>> 19;
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pickDailyIds(day) {
  const rng = seededRng(day);
  const pool = Object.keys(QUESTS);
  const ids = [];
  while (ids.length < Math.min(DAILY_COUNT, Object.keys(QUESTS).length)) {
    ids.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  }
  return ids;
}

export class QuestSystem {
  constructor() {
    this.day = null;
    this.entries = []; // [{ id, progress, claimed }]
  }

  /** Sang ngày mới thì rút lại nhiệm vụ, tiến độ về 0. */
  ensureToday(now = Date.now()) {
    const day = dateKey(now);
    if (this.day === day) return false;
    this.day = day;
    this.entries = pickDailyIds(day).map((id) => ({ id, progress: 0, claimed: false }));
    return true;
  }

  /** Danh sách nhiệm vụ hôm nay kèm dữ liệu hiển thị. */
  getQuests(now = Date.now()) {
    this.ensureToday(now);
    return this.entries.map((entry) => {
      const quest = QUESTS[entry.id];
      return { ...entry, quest, done: entry.progress >= quest.target };
    });
  }

  /** Cộng tiến độ cho mọi nhiệm vụ cùng loại sự kiện. */
  record(event, amount = 1, now = Date.now()) {
    this.ensureToday(now);
    const add = Math.max(0, Math.floor(amount));
    if (add === 0) return;
    for (const entry of this.entries) {
      const quest = QUESTS[entry.id];
      if (quest.event === event && !entry.claimed) entry.progress = Math.min(quest.target, entry.progress + add);
    }
  }

  /** Số nhiệm vụ đã xong nhưng chưa nhận thưởng. */
  get claimable() {
    return this.entries.filter((e) => !e.claimed && e.progress >= QUESTS[e.id].target).length;
  }

  /**
   * Nhận thưởng một nhiệm vụ đã xong.
   * @returns {{ok:false, reason:'invalid'|'unfinished'|'claimed'} | {ok:true, reward:object, levelUp:object}}
   */
  claim(id, { progression, shadows }, now = Date.now()) {
    this.ensureToday(now);
    const entry = this.entries.find((e) => e.id === id);
    if (!entry) return { ok: false, reason: 'invalid' };
    const quest = QUESTS[id];
    if (entry.claimed) return { ok: false, reason: 'claimed' };
    if (entry.progress < quest.target) return { ok: false, reason: 'unfinished' };
    entry.claimed = true;
    const { reward } = quest;
    const exp = Math.round(progression.expToNext * (reward.expRatio ?? 0));
    const levelUp = progression.applyRewards({ exp, gold: reward.gold ?? 0 });
    shadows.addStones(reward.stones ?? 0);
    shadows.addBooks(reward.books ?? {});
    return { ok: true, reward, levelUp };
  }

  toData() {
    return { day: this.day, entries: this.entries.map((e) => ({ ...e })) };
  }

  /** Bỏ nhiệm vụ lạ và trùng; giữ lại tiến độ đã lưu (ngày cũ sẽ được làm mới ở lần ensureToday kế). */
  static fromData(data) {
    const quests = new QuestSystem();
    if (!data || typeof data !== 'object') return quests;
    if (typeof data.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.day)) quests.day = data.day;
    const seen = new Set();
    for (const saved of Array.isArray(data.entries) ? data.entries : []) {
      if (!saved || !QUESTS[saved.id] || seen.has(saved.id)) continue;
      seen.add(saved.id);
      quests.entries.push({
        id: saved.id,
        progress: toInteger(saved.progress, 0, Math.min(MAX_PROGRESS, QUESTS[saved.id].target), 0),
        claimed: saved.claimed === true,
      });
    }
    if (quests.entries.length === 0) quests.day = null; // Không có gì hợp lệ: rút lại ở lần dùng đầu
    return quests;
  }
}
