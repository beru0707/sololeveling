// Biểu tượng trạng thái nhỏ phía trên đầu thực thể: chấm màu có ký hiệu ngắn (màu và ký hiệu lấy từ statusData.js)
// và một vòng mảnh co dần theo thời gian còn lại.

import { STATUSES } from '../data/statusData.js';

const ICON_RADIUS = 7;
const ICON_GAP = 3;

export function renderStatusIcons(ctx, entity) {
  const statuses = entity.statuses;
  if (!statuses || statuses.size === 0 || entity.isDead) return;
  const list = [...statuses.values()];
  const width = list.length * (ICON_RADIUS * 2 + ICON_GAP) - ICON_GAP;
  let x = entity.x - width / 2 + ICON_RADIUS;
  const y = entity.y - entity.topExtent - ICON_RADIUS - 4;

  ctx.save();
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const status of list) {
    const def = STATUSES[status.id];
    ctx.fillStyle = 'rgba(12, 8, 24, 0.85)';
    ctx.beginPath();
    ctx.arc(x, y, ICON_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    const ratio = Math.min(1, status.time / Math.max(def.duration, 0.01));
    ctx.arc(x, y, ICON_RADIUS - 0.75, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
    ctx.stroke();
    ctx.fillStyle = def.color;
    ctx.fillText(def.short, x, y + 0.5);
    x += ICON_RADIUS * 2 + ICON_GAP;
  }
  ctx.restore();
}
