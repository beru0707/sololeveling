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
//   shield   - gọi vệ binh; boss không nhận sát thương khi còn vệ binh (minions)
//   hazard   - biến đổi sàn đấu: vùng cảnh báo rồi bốc cháy (count, radius, delay, duration)
// sprite (tùy chọn): khóa trong CREATURE_SPRITES (assetManifest.js). glow: màu quầng sáng quanh hình, sang phase 2 đổi đỏ.
//   Không có ảnh (hoặc ảnh lỗi) thì boss vẽ bằng hình tròn dự phòng.
// dodgeChance (tùy chọn): tỉ lệ boss né đòn khi đang di chuyển (không né lúc gồng / hồi chiêu).
// inflicts (tùy chọn, trong chiêu): trạng thái gây lên người chơi khi chiêu trúng, xem statusData.js. Boss chịu trạng thái ngắn hơn (STATUS_RULES).
// minDist/maxDist: khoảng cách tới người chơi để chiêu được chọn. cooldown: hồi chiêu riêng (giây).
// Lưu ý: người chơi cận chiến luôn đứng sát boss, nên chiêu nào đặt minDist lớn sẽ gần như không bao giờ xuất hiện.

import { DEFENSE_FACTOR } from '../systems/CombatSystem.js';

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
  // ---- Boss tháp có hình riêng (thử nghiệm 2026-12-13). Tầng nào dùng boss nào nằm ở BOSS_FLOORS trong towerData.js ----
  frost_bear: {
    id: 'frost_bear', name: 'Gấu Băng Khổng Lồ', color: '#8fc7ff', sprite: 'bear_boss', glow: '#8fd8ff',
    hp: 340, atk: 21, def: 7, expReward: 90, goldReward: 55,
    speed: 70, radius: 34, knockbackResist: 0.1,
    phases: [
      { id: 'phase1', hpBelow: 1, speedMultiplier: 1, attackDelay: 0.9, patterns: ['claw_swipe', 'frost_slam'] },
      {
        id: 'phase2', hpBelow: 0.5, speedMultiplier: 1.3, attackDelay: 0.6,
        announce: 'Gấu Băng gầm lên, băng giá phủ kín sàn!', patterns: ['claw_swipe', 'frost_slam', 'glacier_rush', 'ice_field'],
      },
    ],
    patterns: {
      claw_swipe: {
        id: 'claw_swipe', type: 'melee', range: 48, windup: 0.55, recover: 0.5,
        damageMultiplier: 1, knockback: 260, minDist: 0, maxDist: 115,
      },
      frost_slam: {
        id: 'frost_slam', type: 'aoe', inflicts: [{ status: 'slow', duration: 2.5 }], radius: 120, windup: 0.85, recover: 0.7,
        damageMultiplier: 1.4, knockback: 380, minDist: 0, maxDist: 175, cooldown: 3,
      },
      glacier_rush: {
        id: 'glacier_rush', type: 'charge', windup: 0.7, recover: 0.8, speed: 470, duration: 0.55,
        damageMultiplier: 1.5, knockback: 320, minDist: 0, maxDist: 700, cooldown: 4,
      },
      ice_field: {
        id: 'ice_field', type: 'hazard', windup: 0.7, recover: 0.5, cooldown: 9, count: 3, radius: 56, delay: 1.2, duration: 3,
        damageMultiplier: 0.6, minDist: 0, maxDist: 9999,
      },
    },
  },

  swarm_king: {
    id: 'swarm_king', name: 'Vua Kiến Hắc Giáp', color: '#3b2a5e', sprite: 'ant_boss', glow: '#ff4d5e',
    hp: 720, atk: 26, def: 9, expReward: 210, goldReward: 155,
    speed: 105, radius: 32, knockbackResist: 0.1,
    phases: [
      { id: 'phase1', hpBelow: 1, speedMultiplier: 1, attackDelay: 0.8, patterns: ['mandible_slash', 'venom_burst', 'skitter'] },
      {
        id: 'phase2', hpBelow: 0.5, speedMultiplier: 1.25, attackDelay: 0.55,
        announce: 'Vua Kiến triệu hồi bầy đàn!',
        patterns: ['mandible_slash', 'venom_burst', 'skitter', 'call_swarm'],
      },
    ],
    patterns: {
      mandible_slash: {
        id: 'mandible_slash', type: 'melee', range: 52, windup: 0.45, recover: 0.45,
        damageMultiplier: 1, knockback: 220, minDist: 0, maxDist: 120,
      },
      venom_burst: {
        id: 'venom_burst', type: 'aoe', inflicts: [{ status: 'poison' }], radius: 130, windup: 0.9, recover: 0.7,
        damageMultiplier: 1.5, knockback: 420, minDist: 0, maxDist: 190, cooldown: 3.5,
      },
      skitter: {
        id: 'skitter', type: 'teleport', windup: 0.6, strikeDelay: 0.35, recover: 0.6, radius: 70,
        damageMultiplier: 1.3, knockback: 300, minDist: 0, maxDist: 700, cooldown: 4,
      },
      call_swarm: {
        id: 'call_swarm', type: 'summon', windup: 1, recover: 0.6, cooldown: 20,
        minDist: 0, maxDist: 9999, minions: { type: 'wolf', count: 3 },
      },
    },
  },

  crimson_knight: {
    id: 'crimson_knight', name: 'Hiệp Sĩ Huyết Giáp', color: '#a3262f', sprite: 'knight_boss', glow: '#ffb347',
    hp: 1000, atk: 30, def: 10, expReward: 300, goldReward: 220,
    speed: 125, radius: 26, knockbackResist: 0.15, dodgeChance: 0.25,
    phases: [
      { id: 'phase1', hpBelow: 1, speedMultiplier: 1, attackDelay: 0.7, patterns: ['blade_slash', 'blood_nova', 'phase_step'] },
      {
        id: 'phase2', hpBelow: 0.5, speedMultiplier: 1.25, attackDelay: 0.45,
        announce: 'Hiệp Sĩ Huyết Giáp rút thanh kiếm thật sự!', patterns: ['blade_slash', 'blood_nova', 'phase_step', 'crimson_lunge'],
      },
    ],
    patterns: {
      blade_slash: {
        id: 'blade_slash', type: 'melee', range: 54, windup: 0.42, recover: 0.5,
        damageMultiplier: 1, knockback: 200, minDist: 0, maxDist: 120,
      },
      blood_nova: {
        id: 'blood_nova', type: 'aoe', inflicts: [{ status: 'burn' }], radius: 125, windup: 0.9, recover: 0.7,
        damageMultiplier: 1.5, knockback: 400, minDist: 0, maxDist: 185, cooldown: 3.5,
      },
      phase_step: {
        id: 'phase_step', type: 'teleport', windup: 0.5, strikeDelay: 0.35, recover: 0.65, radius: 70,
        damageMultiplier: 1.3, knockback: 280, minDist: 0, maxDist: 700, cooldown: 3.5,
      },
      crimson_lunge: {
        id: 'crimson_lunge', type: 'charge', windup: 0.55, recover: 0.8, speed: 540, duration: 0.48,
        damageMultiplier: 1.5, knockback: 320, minDist: 0, maxDist: 700, cooldown: 4,
      },
    },
  },

  // ---- Boss săn (chỉ xuất hiện ở chế độ Săn Boss) ----
  wraith_duelist: {
    id: 'wraith_duelist', name: 'Kiếm Hồn Sylas', color: '#2f7f8f',
    hp: 900, atk: 28, def: 7, expReward: 160, goldReward: 110,
    speed: 135, radius: 22, knockbackResist: 0.2, dodgeChance: 0.5,
    phases: [
      { id: 'phase1', hpBelow: 1, speedMultiplier: 1, attackDelay: 0.7, patterns: ['thrust', 'blink'] },
      { id: 'phase2', hpBelow: 0.5, speedMultiplier: 1.25, attackDelay: 0.45, announce: 'Sylas tăng tốc!', patterns: ['thrust', 'blink', 'lunge'] },
    ],
    patterns: {
      thrust: { id: 'thrust', type: 'melee', range: 44, windup: 0.42, recover: 0.55, damageMultiplier: 1, knockback: 180, minDist: 0, maxDist: 110 },
      blink: { id: 'blink', type: 'teleport', windup: 0.5, strikeDelay: 0.35, recover: 0.7, radius: 70, damageMultiplier: 1.2, knockback: 260, minDist: 0, maxDist: 700, cooldown: 3.5 },
      lunge: { id: 'lunge', type: 'charge', windup: 0.55, recover: 0.8, speed: 560, duration: 0.45, damageMultiplier: 1.4, knockback: 300, minDist: 0, maxDist: 700, cooldown: 4 },
    },
  },
  iron_colossus: {
    id: 'iron_colossus', name: 'Cự Thần Sắt Morgath', color: '#5a6270',
    hp: 1300, atk: 32, def: 11, expReward: 220, goldReward: 160,
    speed: 55, radius: 40, knockbackResist: 0,
    phases: [
      { id: 'phase1', hpBelow: 1, speedMultiplier: 1, attackDelay: 0.9, patterns: ['smash', 'quake', 'bulwark'] },
      { id: 'phase2', hpBelow: 0.5, speedMultiplier: 1.2, attackDelay: 0.7, announce: 'Morgath dựng lá chắn!', patterns: ['smash', 'quake', 'bulwark'] },
    ],
    patterns: {
      smash: { id: 'smash', type: 'melee', range: 56, windup: 0.7, recover: 0.7, damageMultiplier: 1.2, knockback: 340, minDist: 0, maxDist: 140 },
      quake: { id: 'quake', type: 'aoe', radius: 160, windup: 1.1, recover: 0.9, damageMultiplier: 1.5, knockback: 420, minDist: 0, maxDist: 220, cooldown: 4 },
      bulwark: { id: 'bulwark', type: 'shield', windup: 0.9, recover: 0.6, cooldown: 18, minDist: 0, maxDist: 9999, minions: { type: 'skeleton', count: 3 } },
    },
  },
  abyss_titan: {
    id: 'abyss_titan', name: 'Vực Chủ Nhazul', color: '#6e1f4f',
    hp: 1900, atk: 36, def: 10, expReward: 320, goldReward: 240,
    speed: 70, radius: 46, knockbackResist: 0,
    phases: [
      { id: 'phase1', hpBelow: 1, speedMultiplier: 1, attackDelay: 0.8, patterns: ['maw', 'rift', 'collapse'] },
      { id: 'phase2', hpBelow: 0.5, speedMultiplier: 1.3, attackDelay: 0.55, announce: 'Sàn đấu đang sụp đổ!', patterns: ['maw', 'rift', 'collapse', 'rush'] },
    ],
    patterns: {
      maw: { id: 'maw', type: 'melee', range: 58, windup: 0.55, recover: 0.55, damageMultiplier: 1.1, knockback: 300, minDist: 0, maxDist: 150 },
      rift: { id: 'rift', type: 'hazard', windup: 0.7, recover: 0.5, cooldown: 7, count: 5, radius: 62, delay: 1.1, duration: 4, damageMultiplier: 0.7, minDist: 0, maxDist: 9999 },
      collapse: { id: 'collapse', type: 'aoe', radius: 170, windup: 1.1, recover: 0.8, damageMultiplier: 1.5, knockback: 440, minDist: 0, maxDist: 230, cooldown: 5 },
      rush: { id: 'rush', type: 'charge', windup: 0.75, recover: 0.9, speed: 430, duration: 0.6, damageMultiplier: 1.5, knockback: 340, minDist: 0, maxDist: 700, cooldown: 6 },
    },
  },
};

// Boss từ tầng 11 trở lên được chuẩn hóa theo tầng, không phụ thuộc chỉ số gốc của từng con.
// hpWeight bù cho cơ chế riêng (né đòn, lá chắn) khiến boss lâu chết hơn lượng máu.
export const BOSS_FLOOR_SCALING = {
  pivotFloor: 10, hp: 720, atk: 26, hpPerFloor: 0.065, atkPerFloor: 0.05,
  hpWeight: { wraith_duelist: 0.7, iron_colossus: 0.85, crimson_knight: 0.85 },
};

/** Hệ số nhân HP / ATK của boss khi đứng ở tầng `floor`. Tới tầng 10 giữ nguyên chỉ số gốc. */
export function bossScaleForFloor(bossId, floor) {
  const { pivotFloor, hp, atk, hpPerFloor, atkPerFloor, hpWeight } = BOSS_FLOOR_SCALING;
  const beyond = floor - pivotFloor;
  if (beyond <= 0) return { hpScale: 1, atkScale: 1 };
  const base = BOSSES[bossId];
  return {
    hpScale: (hp * (1 + hpPerFloor * beyond) * (hpWeight[bossId] ?? 1)) / base.hp,
    atkScale: (atk * (1 + atkPerFloor * beyond)) / base.atk,
  };
}

// Boss ở tầng của tháp chính được tính theo người chơi chuẩn của tầng đó (cấp xấp xỉ số tầng, cộng điểm đều),
// để boss luôn hạ được nhân vật nếu không né. reference: [giá trị gốc, tăng mỗi tầng].
// hitShare: một đòn hệ số 1 lấy chừng này máu chuẩn. hpFactor: máu boss = ATK chuẩn (đã trừ giáp boss) x hệ số này.
export const TOWER_BOSS = {
  hitShare: 0.25,
  hpFactor: 42,
  earlyEase: [0.4, 0.025], // Boss đầu game đánh nhẹ hơn: hệ số = min(1, gốc + tăng x tầng)
  damageWeight: { iron_colossus: 1.6, wraith_duelist: 1.2 }, // Bù cho boss ra đòn chậm / hay né
  reference: { hp: [100, 32], def: [6, 1.65], atk: [0, 7.3] },
};

/** Hệ số nhân HP / ATK của boss tầng tháp. Chế độ Thử thách và viễn chinh vẫn dùng bossScaleForFloor. */
export function towerBossScale(bossId, floor) {
  const { hitShare, hpFactor, earlyEase, damageWeight, reference } = TOWER_BOSS;
  const base = BOSSES[bossId];
  const at = ([start, step]) => start + step * floor;
  const atk = at(reference.def) * DEFENSE_FACTOR + at(reference.hp) * hitShare * Math.min(1, earlyEase[0] + earlyEase[1] * floor) * (damageWeight[bossId] ?? 1);
  const hp = Math.max(1, at(reference.atk) - base.def * DEFENSE_FACTOR) * hpFactor * (BOSS_FLOOR_SCALING.hpWeight[bossId] ?? 1);
  return { hpScale: hp / base.hp, atkScale: atk / base.atk };
}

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
