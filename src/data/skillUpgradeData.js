// Cấp độ và nhánh chuyên hóa của kỹ năng. Mọi con số cân bằng nằm ở đây; logic ở SkillUpgradeSystem.js.
//
// Cấp kỹ năng: 1..maxLevel. Lên cấp n+1 tốn costs[n-1] điểm kỹ năng; mỗi cấp trên 1 nhân `perLevel.mul` một lần.
// Nhánh: từ cấp `branchLevel`, chọn MỘT trong các nhánh của kỹ năng (tốn `branchCost`); chỉ đổi được bằng Đặt lại kỹ năng.
//
// Một bộ chỉnh sửa (perLevel / nhánh) có thể có:
//   mul   { trường: hệ số }      nhân giá trị (damageMultiplier, cooldown, mpCost, range, knockback...)
//   add   { trường: số }         cộng giá trị; đường dẫn chấm cho trường lồng nhau ('effect.arc')
//   set   { trường: giá trị }    thay hẳn (ví dụ inflicts)

export const SKILL_LEVELING = {
  maxLevel: 5,
  costs: [1, 2, 2, 3], // Điểm để lên cấp 2, 3, 4, 5
  upgradable: ['slash', 'dash', 'shadow_strike', 'shadow_explosion'],
  perLevel: { mul: { damageMultiplier: 1.1, cooldown: 0.95, mpCost: 0.97 } },
  branchLevel: 3,
  branchCost: 3,
  respecGold: 300, // Đặt lại toàn bộ cấp và nhánh, hoàn lại điểm đã tiêu
};

export const SKILL_BRANCHES = {
  slash: [
    {
      id: 'sweep', name: 'Quét rộng',
      description: 'Vung rộng hơn, đẩy lùi mạnh hơn, sát thương thấp hơn một chút.',
      mul: { damageMultiplier: 0.9, knockback: 1.2 }, add: { 'effect.arc': 60, range: 15 },
    },
    {
      id: 'pierce', name: 'Xuyên thấu',
      description: 'Nhát chém hẹp mà sâu, sát thương cao và làm chậm kẻ địch.',
      mul: { damageMultiplier: 1.35 }, add: { 'effect.arc': -70, range: 25 },
      set: { inflicts: [{ status: 'slow', chance: 0.6, duration: 2 }] },
    },
  ],
  dash: [
    {
      id: 'phantom', name: 'Bóng ma',
      description: 'Lướt liên tục: hồi chiêu giảm mạnh, sát thương thấp hơn.',
      mul: { cooldown: 0.6, damageMultiplier: 0.8 },
    },
    {
      id: 'rend', name: 'Xé gió',
      description: 'Lướt ngắn hơn nhưng sát thương lớn và đánh dấu kẻ địch trên đường đi.',
      mul: { damageMultiplier: 1.6, mpCost: 1.2 }, add: { range: -30 },
      set: { inflicts: [{ status: 'mark', duration: 4 }] },
    },
  ],
  shadow_strike: [
    {
      id: 'hunter', name: 'Thợ săn',
      description: 'Tìm mục tiêu xa hơn; Dấu bóng kéo dài và làm chậm con mồi.',
      add: { range: 40 }, set: { inflicts: [{ status: 'mark', duration: 9 }, { status: 'slow', duration: 2 }] },
    },
    {
      id: 'assassin', name: 'Sát thủ',
      description: 'Một nhát duy nhất, sát thương rất lớn nhưng hồi chiêu lâu hơn.',
      mul: { damageMultiplier: 1.5, cooldown: 1.2 },
    },
  ],
  shadow_explosion: [
    {
      id: 'wide', name: 'Nổ lan',
      description: 'Vụ nổ lan rộng hơn nhiều, sát thương giảm nhẹ.',
      mul: { damageMultiplier: 0.9 }, add: { range: 60 },
    },
    {
      id: 'crush', name: 'Nghiền nát',
      description: 'Luôn gây choáng dài và bỏng, hồi chiêu ngắn hơn, sát thương giảm nhẹ.',
      mul: { damageMultiplier: 0.9, cooldown: 0.85 },
      set: { inflicts: [{ status: 'stun', chance: 1, duration: 1.2 }, { status: 'burn' }] },
    },
  ],
};
