// Thanh kỹ năng vẽ bằng canvas: đòn đánh thường + 4 kỹ năng, kèm cooldown và MP cần dùng.
// Chỉ đọc trạng thái từ SkillSystem để vẽ, không tự quyết định logic nào.

import { BASIC_ATTACK_ID, SKILL_BAR } from '../data/skillData.js';

const SLOT_SIZE = 52;
const SLOT_GAP = 8;

export function renderSkillBar(ctx, player, skills, centerX, topY, isUnlocked = () => true) {
  const slotIds = [BASIC_ATTACK_ID, ...SKILL_BAR];
  const totalWidth = slotIds.length * SLOT_SIZE + (slotIds.length - 1) * SLOT_GAP;
  let x = centerX - totalWidth / 2;

  slotIds.forEach((skillId) => {
    drawSlot(ctx, x, topY, skills.getSkill(skillId), player, skills, isUnlocked(skillId));
    x += SLOT_SIZE + SLOT_GAP;
  });
}

function drawSlot(ctx, x, y, skill, player, skills, unlocked) {
  const cooldownRatio = skills.getCooldownRatio(player, skill.id);
  const lackMp = player.mp < skill.mpCost;
  const ready = unlocked && cooldownRatio === 0 && !lackMp;

  ctx.save();
  ctx.fillStyle = 'rgba(15, 12, 28, 0.92)';
  ctx.fillRect(x, y, SLOT_SIZE, SLOT_SIZE);
  ctx.strokeStyle = ready ? skill.effect.color : 'rgba(143, 136, 181, 0.4)';
  ctx.lineWidth = 2;
  if (ready) {
    ctx.shadowColor = skill.effect.color;
    ctx.shadowBlur = 8;
  }
  ctx.strokeRect(x + 1, y + 1, SLOT_SIZE - 2, SLOT_SIZE - 2);
  ctx.shadowBlur = 0;

  // Phím bấm ở giữa ô
  ctx.fillStyle = ready ? '#ffffff' : '#6d6890';
  ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(skill.key.replace('Key', ''), x + SLOT_SIZE / 2, y + SLOT_SIZE / 2 - 2);

  // Kỹ năng chưa mở khóa: phủ tối và ghi "Khóa"
  if (!unlocked) {
    ctx.fillStyle = 'rgba(7, 6, 13, 0.75)';
    ctx.fillRect(x + 2, y + 2, SLOT_SIZE - 4, SLOT_SIZE - 4);
    ctx.fillStyle = '#8f88b5';
    ctx.font = '11px "Trebuchet MS", sans-serif';
    ctx.fillText('Khóa', x + SLOT_SIZE / 2, y + SLOT_SIZE / 2 + 14);
    ctx.restore();
    return;
  }

  // Lớp phủ cooldown từ trên xuống
  if (cooldownRatio > 0) {
    ctx.fillStyle = 'rgba(7, 6, 13, 0.7)';
    ctx.fillRect(x + 2, y + 2, SLOT_SIZE - 4, (SLOT_SIZE - 4) * cooldownRatio);
    const secondsLeft = (player.cooldowns[skill.id] ?? 0);
    ctx.fillStyle = '#d9d4f2';
    ctx.font = '12px "Trebuchet MS", sans-serif';
    ctx.fillText(secondsLeft.toFixed(1), x + SLOT_SIZE / 2, y + SLOT_SIZE / 2 + 14);
  }

  // MP cần dùng (xanh, đỏ nếu thiếu)
  if (skill.mpCost > 0) {
    ctx.font = '11px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = lackMp ? '#e0475b' : '#6aa3ff';
    ctx.fillText(String(skill.mpCost), x + SLOT_SIZE - 4, y + SLOT_SIZE - 8);
  }
  ctx.restore();
}
