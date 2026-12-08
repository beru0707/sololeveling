// Thanh kỹ năng vẽ bằng canvas: đòn đánh thường + 4 kỹ năng, kèm cooldown và MP cần dùng.
// Chỉ đọc trạng thái từ SkillSystem để vẽ, không tự quyết định logic nào.

import { BASIC_ATTACK_ID, SKILL_BAR } from '../data/skillData.js';
import { roundedPath } from './HealthBar.js';

const SLOT_SIZE = 52;
const SLOT_GAP = 8;

// Biểu tượng vẽ bằng nét theo loại hiệu ứng; tọa độ tính từ tâm ô
const GLYPHS = {
  arc(ctx) { ctx.arc(-6, 6, 17, -Math.PI / 2, 0); ctx.moveTo(-6, -3); ctx.arc(-6, 6, 9, -Math.PI / 2, 0); },
  dash(ctx) { [-9, 1].forEach((x) => { ctx.moveTo(x, -9); ctx.lineTo(x + 9, 0); ctx.lineTo(x, 9); }); },
  lunge(ctx) { ctx.moveTo(-11, 11); ctx.lineTo(10, -10); ctx.moveTo(-1, -11); ctx.lineTo(11, -11); ctx.lineTo(11, 1); },
  blast(ctx) {
    for (let i = 0; i < 8; i += 1) {
      const a = (Math.PI / 4) * i;
      ctx.moveTo(Math.cos(a) * 5, Math.sin(a) * 5);
      ctx.lineTo(Math.cos(a) * 13, Math.sin(a) * 13);
    }
  },
  arise(ctx) { ctx.moveTo(-12, 12); ctx.lineTo(12, 12); ctx.moveTo(0, 7); ctx.lineTo(0, -11); ctx.moveTo(-8, -3); ctx.lineTo(0, -11); ctx.lineTo(8, -3); },
};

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
  const mid = SLOT_SIZE / 2;

  ctx.save();
  ctx.fillStyle = 'rgba(20, 16, 38, 0.96)';
  roundedPath(ctx, x, y, SLOT_SIZE, SLOT_SIZE, 9);
  ctx.fill();

  // Biểu tượng
  ctx.save();
  ctx.translate(x + mid, y + mid + 1);
  ctx.strokeStyle = ready ? skill.effect.color : '#4d4870';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  GLYPHS[skill.effect.type]?.(ctx);
  ctx.stroke();
  ctx.restore();

  // Lớp phủ cooldown từ trên xuống
  if (unlocked && cooldownRatio > 0) {
    ctx.save();
    roundedPath(ctx, x, y, SLOT_SIZE, SLOT_SIZE, 9);
    ctx.clip();
    ctx.fillStyle = 'rgba(4, 3, 9, 0.78)';
    ctx.fillRect(x, y, SLOT_SIZE, SLOT_SIZE * cooldownRatio);
    ctx.restore();
  }

  ctx.strokeStyle = ready ? skill.effect.color : 'rgba(143, 136, 181, 0.35)';
  ctx.lineWidth = 1.5;
  if (ready) {
    ctx.shadowColor = skill.effect.color;
    ctx.shadowBlur = 10;
  }
  roundedPath(ctx, x + 0.75, y + 0.75, SLOT_SIZE - 1.5, SLOT_SIZE - 1.5, 9);
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Phím tắt ở góc trên trái
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
  ctx.fillStyle = unlocked ? '#ffffff' : '#6d6890';
  ctx.fillText(skill.key.replace('Key', ''), x + 5, y + 10);

  ctx.textAlign = 'center';
  ctx.shadowColor = '#000000';
  ctx.shadowBlur = 4;
  if (!unlocked) {
    ctx.fillStyle = '#a8a2c9';
    ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
    ctx.fillText('Khóa', x + mid, y + mid + 2);
    ctx.restore();
    return;
  }

  // Đếm lùi lớn ở giữa ô
  if (cooldownRatio > 0) {
    const secondsLeft = player.cooldowns[skill.id] ?? 0;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 19px "Trebuchet MS", sans-serif';
    ctx.fillText(secondsLeft.toFixed(1), x + mid, y + mid + 1);
  }

  // MP cần dùng (xanh, đỏ nếu thiếu)
  if (skill.mpCost > 0) {
    ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = lackMp ? '#ff6b7e' : '#8dbbff';
    ctx.fillText(String(skill.mpCost), x + SLOT_SIZE - 5, y + SLOT_SIZE - 8);
  }
  ctx.restore();
}
