// Thanh tỉ lệ vẽ bằng canvas, dùng cho HP, MP và thanh máu trên đầu quái.

/** Đường bao chữ nhật bo góc; canvas không hỗ trợ roundRect thì dùng góc vuông. */
export function roundedPath(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, width, height, radius);
  else ctx.rect(x, y, width, height);
}

/**
 * @param {number} ratio 0..1
 * @param {string} [label] Chữ hiển thị trong thanh (tùy chọn)
 */
export function drawBar(ctx, x, y, width, height, ratio, color, label = '') {
  const clamped = Math.max(0, Math.min(1, ratio));
  const radius = Math.min(5, height / 2);
  ctx.save();
  ctx.fillStyle = 'rgba(7, 6, 13, 0.85)';
  roundedPath(ctx, x, y, width, height, radius);
  ctx.fill();
  if (clamped > 0) {
    ctx.save();
    ctx.clip(); // Phần đầy cắt theo khung bo góc
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width * clamped, height);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.fillRect(x, y, width * clamped, height * 0.4);
    ctx.restore();
  }
  ctx.strokeStyle = 'rgba(165, 139, 255, 0.55)';
  ctx.lineWidth = 1;
  roundedPath(ctx, x + 0.5, y + 0.5, width - 1, height - 1, radius);
  ctx.stroke();
  if (label) {
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${Math.max(9, Math.min(13, height - 4))}px "Trebuchet MS", sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.95)';
    ctx.shadowBlur = 3;
    ctx.shadowOffsetY = 1;
    ctx.fillText(label, x + 8, y + height / 2 + 1);
  }
  ctx.restore();
}
