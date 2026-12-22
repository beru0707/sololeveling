// Thanh kỹ năng vẽ bằng canvas: đòn đánh thường + các kỹ năng, kèm phím, tên, cooldown và MP cần dùng.
// Chỉ đọc trạng thái từ SkillSystem để vẽ, không tự quyết định logic nào.

import { BASIC_ATTACK_ID, SKILL_BAR } from '../data/skillData.js';
import { roundedPath } from './HealthBar.js';
import { SKILL_ICONS } from './skillIcons.js';

const SLOT_SIZE = 52;
const SLOT_GAP = 14;
/** Khoảng cách từ đáy màn hình tới mép trên các ô (chừa chỗ cho tên kỹ năng 2 dòng). */
export const SKILL_BAR_TOP_OFFSET = 88;

const FONT = '"Trebuchet MS", sans-serif';

export function renderSkillBar(ctx, player, skills, centerX, topY, isUnlocked = () => true) {
  const slotIds = [BASIC_ATTACK_ID, ...SKILL_BAR];
  const totalWidth = slotIds.length * SLOT_SIZE + (slotIds.length - 1) * SLOT_GAP;
  let x = centerX - totalWidth / 2;

  slotIds.forEach((skillId) => {
    drawSlot(ctx, x, topY, skills.getSkill(skillId, player), player, skills, isUnlocked(skillId));
    x += SLOT_SIZE + SLOT_GAP;
  });
}

/** Tên dài được tách tối đa hai dòng, chia theo từ. */
function splitName(name) {
  if (name.length <= 10) return [name];
  const words = name.split(' ');
  const half = Math.ceil(words.length / 2);
  return [words.slice(0, half).join(' '), words.slice(half).join(' ')].filter(Boolean);
}

function drawSlot(ctx, x, y, skill, player, skills, unlocked) {
  const cooldownRatio = skills.getCooldownRatio(player, skill.id);
  const lackMp = player.mp < skill.mpCost;
  const ready = unlocked && cooldownRatio === 0 && !lackMp;
  const mid = SLOT_SIZE / 2;
  const color = skill.effect.color;

  ctx.save();
  const back = ctx.createLinearGradient(0, y, 0, y + SLOT_SIZE);
  back.addColorStop(0, '#2a1d4d');
  back.addColorStop(1, '#0f0a20');
  ctx.fillStyle = back;
  roundedPath(ctx, x, y, SLOT_SIZE, SLOT_SIZE, 6);
  ctx.fill();

  // Biểu tượng
  ctx.save();
  ctx.translate(x + mid, y + mid + 1);
  if (!ready) ctx.globalAlpha = 0.35;
  ctx.shadowColor = color;
  ctx.shadowBlur = ready ? 8 : 0;
  ctx.fillStyle = '#ece4ff';
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  SKILL_ICONS[skill.icon]?.(ctx);
  ctx.restore();

  // Lớp phủ cooldown từ trên xuống
  if (unlocked && cooldownRatio > 0) {
    ctx.save();
    roundedPath(ctx, x, y, SLOT_SIZE, SLOT_SIZE, 6);
    ctx.clip();
    ctx.fillStyle = 'rgba(4, 3, 9, 0.7)';
    ctx.fillRect(x, y, SLOT_SIZE, SLOT_SIZE * cooldownRatio);
    ctx.restore();
  }

  // Viền đôi: ngoài kim loại, trong màu kỹ năng khi sẵn sàng
  ctx.strokeStyle = '#6f6a94';
  ctx.lineWidth = 1.5;
  roundedPath(ctx, x - 2, y - 2, SLOT_SIZE + 4, SLOT_SIZE + 4, 8);
  ctx.stroke();
  if (ready) {
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    roundedPath(ctx, x + 1, y + 1, SLOT_SIZE - 2, SLOT_SIZE - 2, 5);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  // Ô phím tắt ở góc trên trái
  ctx.fillStyle = '#4a4668';
  roundedPath(ctx, x - 4, y - 5, 18, 18, 4);
  ctx.fill();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.font = `bold 11px ${FONT}`;
  ctx.fillStyle = unlocked ? '#ffffff' : '#9a95b8';
  ctx.fillText(skill.key.replace('Key', ''), x + 5, y + 5);

  ctx.shadowColor = '#000000';
  ctx.shadowBlur = 4;

  // Tên kỹ năng dưới ô
  ctx.font = `11px ${FONT}`;
  ctx.fillStyle = unlocked ? '#f1eeff' : '#8f88b5';
  splitName(skill.name).forEach((line, i) => ctx.fillText(line, x + mid, y + SLOT_SIZE + 12 + i * 12));

  if (!unlocked) {
    ctx.fillStyle = '#d3cfee';
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText('Khóa', x + mid, y + mid + 2);
    ctx.restore();
    return;
  }

  // Đếm lùi lớn ở giữa ô
  if (cooldownRatio > 0) {
    const secondsLeft = player.cooldowns[skill.id] ?? 0;
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 17px ${FONT}`;
    ctx.fillText(`${secondsLeft.toFixed(1)}s`, x + mid, y + mid + 2);
  }

  // MP cần dùng (xanh, đỏ nếu thiếu)
  if (skill.mpCost > 0) {
    ctx.font = `bold 11px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillStyle = lackMp ? '#ff6b7e' : '#9fd0ff';
    ctx.fillText(String(skill.mpCost), x + SLOT_SIZE - 5, y + SLOT_SIZE - 8);
  }
  ctx.restore();
}
