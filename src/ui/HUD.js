// HUD vẽ bằng canvas. Chỉ đọc dữ liệu truyền vào, không chứa logic gameplay.
// Thanh kỹ năng nằm trong dải HUD dưới cùng để không che vùng chiến đấu.

import { drawBar, roundedPath } from './HealthBar.js';
import { renderSkillBar } from './SkillBar.js';
import { DODGE } from '../data/playerData.js';

export const HUD_STRIP_HEIGHT = 64;

/**
 * @param {object} info { player, skills, rewards, floor, monstersLeft, boss, width, height }
 *   `boss` là Boss đang sống hoặc null.
 */
export function renderHUD(ctx, info) {
  const {
    player, skills, rewards, floor, monstersLeft, boss, width, height,
    progress = null, isSkillUnlocked = () => true, shadowStatus = null, headline = null,
  } = info;

  // Khung HP / MP / EXP và trạng thái né góc trên bên trái
  ctx.save();
  drawPanel(ctx, 10, 8, 236, shadowStatus ? 114 : 96);
  drawBar(ctx, 18, 16, 220, 18, player.hp / player.maxHp, '#d6334a', `HP ${Math.ceil(player.hp)}/${player.maxHp}`);
  drawBar(ctx, 18, 40, 220, 16, player.mp / player.stats.maxMp, '#2f6fdc', `MP ${Math.floor(player.mp)}/${player.stats.maxMp}`);
  if (progress) {
    drawBar(ctx, 18, 62, 220, 15, progress.exp / progress.expToNext, '#7c4ddb', `Lv ${progress.level}   EXP ${progress.exp}/${progress.expToNext}`);
  }
  const dodgeReady = player.dodgeCooldownLeft === 0;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
  ctx.fillStyle = dodgeReady ? '#9ff0c0' : '#8f88b5';
  ctx.fillText(dodgeReady ? 'Né sẵn sàng (Space)' : 'Né đang hồi', 18, 90);
  drawBar(ctx, 158, 87, 80, 6, 1 - player.dodgeCooldownLeft / DODGE.cooldown, dodgeReady ? '#5fd394' : '#6d6890');
  if (shadowStatus) {
    ctx.fillStyle = '#c89bff';
    ctx.font = '12px "Trebuchet MS", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(`Quân bóng: ${shadowStatus.alive}/${shadowStatus.total} (đội ${shadowStatus.max}, kho ${shadowStatus.stored ?? shadowStatus.total})`, 18, 109);
  }
  ctx.restore();

  // Thông tin tầng và phần thưởng tích lũy trong trận góc trên bên phải
  ctx.save();
  drawPanel(ctx, width - 196, 8, 186, 76);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#e9e4ff';
  ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
  ctx.fillText(headline ?? `Tầng ${floor}  -  Còn ${monstersLeft} quái`, width - 20, 28);
  ctx.font = '11px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#9d96c4';
  ctx.fillText('Nhận được trong trận', width - 20, 50);
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#e8c35a';
  const goldText = `+${rewards.gold} vàng`;
  ctx.fillText(goldText, width - 20, 70);
  ctx.fillStyle = '#b9a4ff';
  ctx.fillText(`+${rewards.exp} EXP`, width - 100, 70);
  ctx.restore();

  if (boss) renderBossBar(ctx, boss, width);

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
  ctx.fillText('WASD / Mũi tên: di chuyển', 16, stripTop + 28);
  ctx.fillText('Space: né', 16, stripTop + 47);
  ctx.textAlign = 'right';
  ctx.fillText('Giữ J: đánh liên tục', width - 16, stripTop + 28);
  ctx.fillText(headline ? 'Esc: rút lui' : 'Esc: bỏ tầng', width - 16, stripTop + 47);
  ctx.restore();

  renderSkillBar(ctx, player, skills, width / 2, stripTop + (HUD_STRIP_HEIGHT - 52) / 2, isSkillUnlocked);
}

/** Nền bo góc mờ phía sau chữ HUD để đọc được trên mọi vùng sàn. */
function drawPanel(ctx, x, y, width, height) {
  ctx.fillStyle = 'rgba(7, 6, 13, 0.72)';
  roundedPath(ctx, x, y, width, height, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(122, 92, 255, 0.3)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

/** Thanh máu boss ở giữa phía trên, có vạch đánh dấu ngưỡng chuyển phase. */
function renderBossBar(ctx, boss, width) {
  const barWidth = 400;
  const x = (width - barWidth) / 2;
  const y = 24;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = boss.phaseIndex > 0 ? '#ff7a86' : '#d9d4f2';
  ctx.font = 'bold 14px "Trebuchet MS", sans-serif';
  ctx.shadowColor = '#000000';
  ctx.shadowBlur = 4;
  ctx.fillText(boss.name, width / 2, 16);
  ctx.shadowBlur = 0;
  drawBar(ctx, x, y, barWidth, 14, boss.hp / boss.maxHp, boss.phaseIndex > 0 ? '#ff4d5e' : '#8b5cf6');

  // Vạch ngưỡng của các phase sau
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
  boss.phases.slice(1).forEach((phase) => {
    const markX = Math.round(x + barWidth * phase.hpBelow) + 0.5;
    ctx.beginPath();
    ctx.moveTo(markX, y - 2);
    ctx.lineTo(markX, y + 16);
    ctx.stroke();
  });
  ctx.restore();
}

/** Thông báo ngắn giữa phần trên màn hình (vào tầng, boss chuyển phase...). */
export function renderBanner(ctx, width, banner) {
  if (!banner || banner.time <= 0) return;
  const alpha = Math.min(1, banner.time / 0.5);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.shadowColor = '#7a5cff';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#e9e4ff';
  ctx.font = 'bold 28px "Trebuchet MS", sans-serif';
  ctx.fillText(banner.title, width / 2, 120);
  if (banner.subtitle) {
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#a58bff';
    ctx.font = '15px "Trebuchet MS", sans-serif';
    ctx.fillText(banner.subtitle, width / 2, 148);
  }
  ctx.restore();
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
