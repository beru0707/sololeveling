// HUD vẽ bằng canvas, đè trực tiếp lên sàn đấu. Chỉ đọc dữ liệu truyền vào, không chứa logic gameplay.
// Góc trái: chân dung, cấp, HP/MP/EXP, quân bóng, vàng. Góc phải: tên tầng, mục tiêu, thưởng.
// Giữa dưới: thanh kỹ năng.

import { drawBar } from './HealthBar.js';
import { renderSkillBar, SKILL_BAR_TOP_OFFSET } from './SkillBar.js';
import { DODGE } from '../data/playerData.js';
import { PLAYER_PORTRAIT } from '../data/assetManifest.js';

const FONT = '"Trebuchet MS", sans-serif';

/**
 * @param {object} info { player, skills, rewards, floor, floorName, monstersLeft, boss, gold, portrait, width, height }
 *   `boss` là Boss đang sống hoặc null.
 */
export function renderHUD(ctx, info) {
  const {
    player, skills, rewards, floor, floorName = '', monstersLeft, boss, width, height, headline = null,
    progress = null, isSkillUnlocked = () => true, shadowStatus = null, gold = 0, portrait = null,
  } = info;

  renderStatus(ctx, player, progress, portrait);
  let y = 106;
  if (shadowStatus) {
    renderShadowStatus(ctx, shadowStatus, 100, y);
    y += 44;
  }
  renderGold(ctx, gold, 26, y + 8);
  renderDodge(ctx, player, 30, y + 44);
  renderObjective(ctx, { floor, floorName, monstersLeft, boss, rewards, width, headline });

  if (boss) renderBossBar(ctx, boss, width);

  renderSkillBar(ctx, player, skills, width / 2, height - SKILL_BAR_TOP_OFFSET, isSkillUnlocked);
}

/**
 * HUD của Sảnh: chỉ phần góc trái (chân dung, HP/MP/EXP, quân bóng, vàng, né) và thanh kỹ năng để luyện chiêu;
 * không có mục tiêu tầng / boss.
 */
export function renderHubHUD(ctx, info) {
  const {
    player, skills, width, height, progress = null, isSkillUnlocked = () => true,
    shadowStatus = null, gold = 0, portrait = null,
  } = info;
  renderStatus(ctx, player, progress, portrait);
  let y = 106;
  if (shadowStatus) {
    renderShadowStatus(ctx, shadowStatus, 100, y);
    y += 44;
  }
  renderGold(ctx, gold, 26, y + 8);
  renderDodge(ctx, player, 30, y + 44);
  renderSkillBar(ctx, player, skills, width / 2, height - SKILL_BAR_TOP_OFFSET, isSkillUnlocked);
}

/** Đa giác khép kín từ danh sách điểm. */
function polygon(ctx, points) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
}

/** Tấm nền tối viền kim loại. */
function plate(ctx, points) {
  polygon(ctx, points);
  ctx.fillStyle = 'rgba(16, 13, 30, 0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(163, 160, 196, 0.7)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

/** Thanh vát đầu phải (HP/MP/EXP). */
// Gradient dọc của thanh chỉ phụ thuộc vị trí và màu, nên tạo một lần rồi dùng lại (hình giống hệt).
const barGradients = new Map();
function barGradient(ctx, y, height, light, dark) {
  const key = `${y}|${height}|${light}|${dark}`;
  let gradient = barGradients.get(key);
  if (!gradient) {
    gradient = ctx.createLinearGradient(0, y, 0, y + height);
    gradient.addColorStop(0, light);
    gradient.addColorStop(1, dark);
    barGradients.set(key, gradient);
  }
  return gradient;
}

function slantBar(ctx, x, y, width, height, ratio, [light, dark], label) {
  const clamped = Math.max(0, Math.min(1, ratio));
  const shape = [[x, y], [x + width, y], [x + width - height * 0.9, y + height], [x, y + height]];
  ctx.save();
  polygon(ctx, shape);
  ctx.fillStyle = 'rgba(7, 6, 13, 0.9)';
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = barGradient(ctx, y, height, light, dark);
  ctx.fillRect(x, y, width * clamped, height);
  ctx.restore();
  polygon(ctx, shape);
  ctx.strokeStyle = 'rgba(190, 186, 222, 0.6)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.min(12, height - 2)}px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#000000';
  ctx.shadowBlur = 3;
  ctx.fillText(label, x + 20, y + height / 2 + 1);
  ctx.restore();
}

function renderStatus(ctx, player, progress, portrait) {
  ctx.save();
  plate(ctx, [[88, 40], [338, 40], [308, 82], [298, 82], [286, 102], [88, 102]]);
  if (progress) {
    plate(ctx, [[88, 22], [156, 22], [172, 40], [88, 40]]);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`Lv. ${progress.level}`, 108, 32);
  }
  ctx.restore();

  slantBar(ctx, 90, 44, 236, 18, player.hp / player.maxHp, ['#ff5a62', '#a8172b'], `HP ${Math.ceil(player.hp)} / ${player.maxHp}`);
  slantBar(ctx, 90, 65, 220, 17, player.mp / player.stats.maxMp, ['#4cc4ff', '#1559c0'], `MP ${Math.floor(player.mp)} / ${player.stats.maxMp}`);
  if (progress) {
    const percent = Math.floor((progress.exp / progress.expToNext) * 100);
    slantBar(ctx, 90, 85, 196, 14, progress.exp / progress.expToNext, ['#a566f0', '#5b27a8'], `EXP ${progress.exp} / ${progress.expToNext} (${percent}%)`);
  }
  renderPortrait(ctx, portrait, 62, 62, 40);
}

/** Khung tròn chân dung: cắt phần đầu của ảnh nhân vật gốc (không vẽ lại). */
function renderPortrait(ctx, image, x, y, radius) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  const back = ctx.createRadialGradient(x, y, 4, x, y, radius);
  back.addColorStop(0, '#5b4a92');
  back.addColorStop(1, '#17112e');
  ctx.fillStyle = back;
  ctx.fill();
  if (image) {
    ctx.save();
    ctx.clip();
    const size = image.width * PLAYER_PORTRAIT.size;
    ctx.drawImage(image, image.width * PLAYER_PORTRAIT.x, image.height * PLAYER_PORTRAIT.y, size, size,
      x - radius, y - radius, radius * 2, radius * 2);
    ctx.restore();
  }
  ctx.strokeStyle = '#a3a0c4';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x, y, radius + 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#3a3358';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, radius + 6, 0, Math.PI * 2);
  ctx.stroke();
  // Bốn mũi nhọn trang trí
  ctx.fillStyle = '#c4c1e0';
  [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(([dx, dy]) => {
    const r = radius + 3;
    polygon(ctx, [
      [x + dx * (r + 10), y + dy * (r + 10)],
      [x + dx * r - dy * 5, y + dy * r + dx * 5],
      [x + dx * r + dy * 5, y + dy * r - dx * 5],
    ]);
    ctx.fill();
  });
  ctx.restore();
}

function renderShadowStatus(ctx, status, x, y) {
  ctx.save();
  ctx.fillStyle = '#e9e4ff';
  ctx.font = `12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#000000';
  ctx.shadowBlur = 4;
  ctx.fillText(`Quân bóng: ${status.alive}/${status.total} (đội ${status.max}, kho ${status.stored ?? status.total})${status.command ? `   [G] ${status.command}` : ''}`, x, y + 8);
  // Mỗi ô một quân trong đội: sáng nếu còn sống, tối nếu đã gục
  for (let i = 0; i < status.total; i += 1) {
    drawShadowIcon(ctx, x + 10 + i * 25, y + 29, i < status.alive);
  }
  ctx.restore();
}

function drawShadowIcon(ctx, x, y, alive) {
  ctx.save();
  ctx.shadowColor = '#9b4dff';
  ctx.shadowBlur = alive ? 10 : 0;
  ctx.fillStyle = alive ? '#5a1fa8' : '#2b2740';
  polygon(ctx, [[x - 10, y - 2], [x - 8, y - 11], [x - 3, y - 6], [x, y - 13], [x + 3, y - 6], [x + 8, y - 11], [x + 10, y - 2], [x + 7, y + 8], [x, y + 11], [x - 7, y + 8]]);
  ctx.fill();
  ctx.fillStyle = alive ? '#f1dcff' : '#6d6890';
  polygon(ctx, [[x - 6, y - 1], [x - 1, y + 2], [x - 5, y + 3]]);
  ctx.fill();
  polygon(ctx, [[x + 6, y - 1], [x + 1, y + 2], [x + 5, y + 3]]);
  ctx.fill();
  ctx.restore();
}

function renderGold(ctx, gold, x, y) {
  ctx.save();
  plate(ctx, [[x, y + 12], [x + 9, y], [x + 103, y], [x + 112, y + 12], [x + 103, y + 24], [x + 9, y + 24]]);
  ctx.fillStyle = '#f5b82e';
  ctx.beginPath();
  ctx.arc(x + 19, y + 12, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffe08a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x + 19, y + 12, 5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffd45e';
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${gold.toLocaleString('en-US')} Vàng`, x + 33, y + 13);
  ctx.restore();
}

function renderDodge(ctx, player, x, y) {
  const ready = player.dodgeCooldownLeft === 0;
  drawBar(ctx, x, y, 104, 6, 1 - player.dodgeCooldownLeft / DODGE.cooldown, ready ? '#5fd394' : '#6d6890');
  ctx.save();
  ctx.fillStyle = ready ? '#9ff0c0' : '#8f88b5';
  ctx.font = `11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#000000';
  ctx.shadowBlur = 4;
  ctx.fillText(ready ? 'Né sẵn sàng' : 'Né đang hồi', x, y + 15);
  ctx.restore();
}

function renderObjective(ctx, { floor, floorName, monstersLeft, boss, rewards, width, headline = null }) {
  // Chế độ thử thách đưa sẵn dòng tiêu đề (đợt, thời gian...) thay cho tầng và số quái còn lại
  let title = headline ?? `TẦNG ${floor}${floorName ? `: ${floorName.toUpperCase()}` : ''}`;
  ctx.save();
  ctx.font = `bold 16px ${FONT}`;
  const measure = () => ctx.measureText?.(title)?.width ?? title.length * 10;
  // Tên tầng dài sẽ đè lên thanh máu boss ở giữa: khi đó chỉ giữ số tầng
  if (!headline && boss && measure() + 62 > width / 2 - 150) title = `TẦNG ${floor}`;
  const textWidth = measure();
  const left = width - Math.max(150, textWidth + 48);
  plate(ctx, [[left - 14, 40], [left, 24], [width + 2, 24], [width + 2, 56], [left, 56]]);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, width - 28, 41);

  ctx.shadowColor = '#000000';
  ctx.shadowBlur = 5;
  ctx.font = `14px ${FONT}`;
  if (!headline) ctx.fillText(boss && monstersLeft === 0 ? 'Mục tiêu: Hạ boss' : `Mục tiêu: Còn ${monstersLeft} quái`, width - 28, 74);
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillStyle = '#c89bff';
  ctx.fillText(`+${rewards.exp} EXP`, width - 28, 106);
  ctx.fillStyle = '#ffd45e';
  ctx.fillText(`+${rewards.gold} Vàng`, width - 28, 127);
  ctx.restore();
}

/** Thanh máu boss ở giữa phía trên, có vạch đánh dấu ngưỡng chuyển phase. */
function renderBossBar(ctx, boss, width) {
  const barWidth = 300;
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
