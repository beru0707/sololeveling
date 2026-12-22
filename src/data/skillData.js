// Kỹ năng được mô tả hoàn toàn bằng dữ liệu. SkillSystem đọc `effect.type`
// để biết cách thực thi; không có logic riêng cho từng kỹ năng trong Player.
//
// Các loại effect hiện có:
//   arc   - chém hình quạt phía trước (range = tầm chém, effect.arc = góc quạt độ)
//   dash  - lướt thẳng, gây sát thương dọc đường (range = quãng đường lướt)
//   lunge - lao tới mục tiêu gần nhất trong tầm và chém (range = tầm tìm mục tiêu)
//   blast - nổ vòng tròn quanh người (range = bán kính)
//   arise - thu phục xác bóng gần nhất trong tầm (range); không gây sát thương, có thể thất bại
//
// inflicts (tùy chọn): trạng thái gây lên mục tiêu trúng đòn, xem statusData.js. Ví dụ [{ status: 'slow', chance: 0.3, duration: 1.5 }].

export const BASIC_ATTACK_ID = 'basic_attack';

export const SKILLS = {
  basic_attack: {
    id: 'basic_attack',
    icon: 'swords',
    name: 'Đánh thường',
    description: 'Một nhát chém nhanh phía trước.',
    damageMultiplier: 1,
    mpCost: 0,
    cooldown: 0.35,
    range: 64,
    knockback: 70,
    key: 'KeyJ',
    animation: 'slash_arc',
    effect: { type: 'arc', arc: 100, color: '#d9d4f2' },
  },
  slash: {
    id: 'slash',
    icon: 'crescent',
    name: 'Chém',
    description: 'Nhát chém rộng, mạnh hơn đòn thường và đẩy lùi địch.',
    damageMultiplier: 1.7,
    mpCost: 8,
    cooldown: 2.2,
    range: 80,
    knockback: 240,
    key: 'KeyK',
    animation: 'slash_arc',
    effect: { type: 'arc', arc: 140, color: '#a58bff' },
    inflicts: [{ status: 'slow', chance: 0.3, duration: 1.5 }],
  },
  dash: {
    id: 'dash',
    icon: 'dash',
    name: 'Lướt',
    description: 'Lướt nhanh về phía trước, bất tử trong lúc lướt và chém địch trên đường đi.',
    damageMultiplier: 1.2,
    mpCost: 10,
    cooldown: 3,
    range: 170,
    knockback: 120,
    key: 'KeyL',
    animation: 'dash_trail',
    effect: { type: 'dash', duration: 0.16, color: '#7a5cff' },
  },
  shadow_strike: {
    id: 'shadow_strike',
    icon: 'strike',
    name: 'Đột kích bóng',
    description: 'Hóa bóng lao tới kẻ địch gần nhất và gây sát thương lớn.',
    damageMultiplier: 2.8,
    mpCost: 18,
    cooldown: 5,
    range: 260,
    knockback: 200,
    key: 'KeyU',
    animation: 'shadow_lunge',
    effect: { type: 'lunge', duration: 0.1, color: '#6d4aff' },
    inflicts: [{ status: 'mark', duration: 5 }],
  },
  shadow_explosion: {
    id: 'shadow_explosion',
    icon: 'burst',
    name: 'Bùng nổ bóng',
    description: 'Giải phóng năng lượng bóng, gây sát thương diện rộng và hất văng mọi thứ xung quanh.',
    damageMultiplier: 3.4,
    mpCost: 30,
    cooldown: 10,
    range: 150,
    knockback: 420,
    key: 'KeyI',
    animation: 'shadow_blast',
    effect: { type: 'blast', color: '#8b5cf6' },
    inflicts: [{ status: 'stun', chance: 0.6, duration: 0.8 }, { status: 'burn' }], // Choáng lên mục tiêu có Dấu bóng sẽ gây phản ứng Bóng vỡ
  },
  arise: {
    id: 'arise',
    icon: 'monarch',
    name: 'Arise',
    description: 'Đứng gần xác bóng (vòng tím) của kẻ vừa gục rồi ra lệnh "Arise" để thu phục làm quân bóng. Có thể thất bại.',
    damageMultiplier: 0,
    mpCost: 25,
    cooldown: 1.5,
    range: 130,
    knockback: 0,
    key: 'KeyR',
    animation: 'arise',
    effect: { type: 'arise', color: '#b36bff' },
  },
};

/** Thứ tự các kỹ năng hiển thị trên thanh kỹ năng (không gồm đòn đánh thường). */
export const SKILL_BAR = ['slash', 'dash', 'shadow_strike', 'shadow_explosion', 'arise'];
