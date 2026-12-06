// Thanh tỉ lệ vẽ bằng canvas, dùng cho HP, MP và thanh máu trên đầu quái.

/**
 * @param {number} ratio 0..1
 * @param {string} [label] Chữ hiển thị trong thanh (tùy chọn)
 */
export function drawBar(ctx, x, y, width, height, ratio, color, label = '') {
  const clamped = Math.max(0, Math.min(1, ratio));
  ctx.save();
  ctx.fillStyle = 'rgba(7, 6, 13, 0.85)';
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, width * clamped, height);
  ctx.strokeStyle = 'rgba(165, 139, 255, 0.55)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, width - 1, height - 1);
  if (label) {
    ctx.fillStyle = '#ffffff';
    ctx.font = `${Math.max(9, height - 4)}px "Trebuchet MS", sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 6, y + height / 2 + 1);
  }
  ctx.restore();
}
