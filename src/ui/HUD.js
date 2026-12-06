// HUD vẽ bằng canvas. Chỉ đọc dữ liệu truyền vào, không chứa logic gameplay.
// Thanh kỹ năng nằm trong dải HUD dưới cùng để không che vùng chiến đấu.

import { drawBar } from './HealthBar.js';
import { renderSkillBar } from './SkillBar.js';

export const HUD_STRIP_HEIGHT = 64;

/**
 * @param {object} info { player, skills, rewards, waveNumber, monstersLeft, width, height }
 */
export function renderHUD(ctx, info) {
  const { player, skills, rewards, waveNumber, monstersLeft, width, height } = info;

  // Thanh HP / MP góc trên bên trái
  drawBar(ctx, 16, 14, 220, 16, player.hp / player.maxHp, '#d6334a', `HP ${Math.ceil(player.hp)}/${player.maxHp}`);
  drawBar(ctx, 16, 34, 220, 12, player.mp / player.stats.maxMp, '#3b82f6', `MP ${Math.floor(player.mp)}/${player.stats.maxMp}`);

  // Thông tin đợt và phần thưởng góc trên bên phải
  ctx.save();
  ctx.textAlign = 'right';
  ctx.fillStyle = '#d9d4f2';
  ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
  ctx.fillText(`Đợt ${waveNumber}  -  Còn ${monstersLeft} quái`, width - 16, 24);
  ctx.font = '13px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#a58bff';
  ctx.fillText(`EXP +${rewards.exp}`, width - 16, 44);
  ctx.fillStyle = '#e8c35a';
  ctx.fillText(`Vàng +${rewards.gold}`, width - 16, 62);
  ctx.restore();

  // Dải dưới: thanh kỹ năng và hướng dẫn phím
  const stripTop = height - HUD_STRIP_HEIGHT;
  ctx.save();
  ctx.fillStyle = 'rgba(7, 6, 13, 0.92)';
  ctx.fillRect(0, stripTop, width, HUD_STRIP_HEIGHT);
  ctx.strokeStyle = 'rgba(122, 92, 255, 0.5)';
  ctx.beginPath();
  ctx.moveTo(0, stripTop + 0.5);
  ctx.lineTo(width, stripTop + 0.5);
  ctx.stroke();

  ctx.fillStyle = 'rgba(217, 212, 242, 0.65)';
  ctx.font = '12px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WASD / Mũi tên: di chuyển', 16, stripTop + 22);
  ctx.fillText('Space: né   J: đánh thường', 16, stripTop + 40);
  ctx.fillText('K L U I: kỹ năng   Esc: menu', 16, stripTop + 58);
  ctx.restore();

  renderSkillBar(ctx, player, skills, width / 2, stripTop + (HUD_STRIP_HEIGHT - 52) / 2);
}

/** Thông báo giữa màn hình (chiến thắng, thất bại...). */
export function renderCenterMessage(ctx, width, roomHeight, title, subtitle) {
  ctx.save();
  ctx.fillStyle = 'rgba(7, 6, 13, 0.6)';
  ctx.fillRect(0, roomHeight / 2 - 60, width, 120);
  ctx.textAlign = 'center';
  ctx.shadowColor = '#7a5cff';
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#d9d4f2';
  ctx.font = 'bold 34px "Trebuchet MS", sans-serif';
  ctx.fillText(title, width / 2, roomHeight / 2 - 8);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#a58bff';
  ctx.font = '16px "Trebuchet MS", sans-serif';
  ctx.fillText(subtitle, width / 2, roomHeight / 2 + 28);
  ctx.restore();
}
