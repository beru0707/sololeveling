// Dữ liệu boss. Boss gắn cố định với tầng nên chỉ số ghi thẳng, không nhân theo công thức tầng.
//
// phases:   boss chuyển sang phase i khi HP/maxHp <= hpBelow (phase sau thay phase trước).
//           speedMultiplier nhân tốc độ di chuyển; attackDelay là nghỉ giữa hai chiêu (giây).
// patterns: các chiêu. Loại hỗ trợ (BossAISystem đọc `type`):
//   melee    - đánh vòng quanh thân (range, tính từ mép boss)
//   aoe      - nổ vòng tròn quanh boss (radius)
//   charge   - lao thẳng theo hướng đã khóa (speed, duration)
//   teleport - biến mất, hiện ra sau lưng người chơi rồi nổ (strikeDelay, radius)
//   summon   - gọi quái hỗ trợ (minions: { type, count })
// minDist/maxDist: khoảng cách tới người chơi để chiêu được chọn. cooldown: hồi chiêu riêng (giây).
// Lưu ý: người chơi cận chiến luôn đứng sát boss, nên chiêu nào đặt minDist lớn sẽ gần như không bao giờ xuất hiện.

export const BOSSES = {
  orc_warlord: {
    id: 'orc_warlord', name: 'Tướng Orc Gruum', color: '#6b4a2a',
    hp: 320, atk: 20, def: 6, expReward: 80, goldReward: 50,
    speed: 72, radius: 26, knockbackResist: 0.1,
    phases: [
      { id: 'phase1', hpBelow: 1, speedMultiplier: 1, attackDelay: 0.9, patterns: ['cleave', 'ground_slam'] },
      {
        id: 'phase2', hpBelow: 0.5, speedMultiplier: 1.3, attackDelay: 0.6,
        announce: 'Gruum nổi cơn thịnh nộ!', patterns: ['cleave', 'ground_slam', 'charge'],
      },
    ],
    patterns: {
      cleave: {
        id: 'cleave', type: 'melee', range: 46, windup: 0.55, recover: 0.5,
        damageMultiplier: 1, knockback: 260, minDist: 0, maxDist: 110,
      },
      ground_slam: {
        id: 'ground_slam', type: 'aoe', radius: 115, windup: 0.85, recover: 0.7,
        damageMultiplier: 1.4, knockback: 380, minDist: 0, maxDist: 170, cooldown: 3,
      },
      charge: {
        id: 'charge', type: 'charge', windup: 0.7, recover: 0.8, speed: 480, duration: 0.55,
        damageMultiplier: 1.5, knockback: 320, minDist: 0, maxDist: 700, cooldown: 4,
      },
    },
  },

  shadow_sovereign: {
    id: 'shadow_sovereign', name: 'Veyrath, Chúa Tể Bóng Tối', color: '#2b1a6e',
    hp: 720, atk: 26, def: 9, expReward: 200, goldReward: 150,
    speed: 95, radius: 24, knockbackResist: 0.1,
    phases: [
      { id: 'phase1', hpBelow: 1, speedMultiplier: 1, attackDelay: 0.8, patterns: ['shadow_slash', 'void_burst', 'shadow_step'] },
      {
        id: 'phase2', hpBelow: 0.5, speedMultiplier: 1.25, attackDelay: 0.55,
        announce: 'Veyrath triệu hồi đội quân bóng!',
        patterns: ['shadow_slash', 'void_burst', 'shadow_step', 'summon_knights'],
      },
    ],
    patterns: {
      shadow_slash: {
        id: 'shadow_slash', type: 'melee', range: 52, windup: 0.45, recover: 0.45,
        damageMultiplier: 1, knockback: 220, minDist: 0, maxDist: 120,
      },
      void_burst: {
        id: 'void_burst', type: 'aoe', radius: 130, windup: 0.9, recover: 0.7,
        damageMultiplier: 1.5, knockback: 420, minDist: 0, maxDist: 190, cooldown: 3.5,
      },
      shadow_step: {
        id: 'shadow_step', type: 'teleport', windup: 0.6, strikeDelay: 0.35, recover: 0.6, radius: 70,
        damageMultiplier: 1.3, knockback: 300, minDist: 0, maxDist: 700, cooldown: 4,
      },
      summon_knights: {
        id: 'summon_knights', type: 'summon', windup: 1, recover: 0.6, cooldown: 20,
        minDist: 0, maxDist: 9999, minions: { type: 'shadow_knight', count: 2 },
      },
    },
  },
};

/** Chỉ số boss ở dạng tương thích Monster (Boss.js truyền vào constructor của Monster). */
export function createBossStats(bossId) {
  const base = BOSSES[bossId];
  if (!base) throw new Error(`Boss không tồn tại: ${bossId}`);
  return {
    ...base,
    maxHp: base.hp,
    attackRange: 0,
    attackCooldown: 0,
    windup: 0,
    aggroRange: 9999,
    stunTime: 0, // Boss không bị đánh khựng
  };
}
