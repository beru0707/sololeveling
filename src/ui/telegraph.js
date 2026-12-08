// Viền xung cho vùng cảnh báo đòn đánh. Nhịp tính theo tiến độ gồng nên càng sắp nổ càng nhanh,
// và đoạn cuối chuyển sang vàng sáng để báo thời điểm né.

const DODGE_CUE_AT = 0.75;

/** Tô viền cho đường bao đang có trên ctx. */
export function strokeWarningPulse(ctx, progress) {
  const beat = (Math.sin(progress * progress * Math.PI * 12) + 1) / 2;
  const urgent = progress >= DODGE_CUE_AT;
  ctx.save();
  ctx.strokeStyle = urgent ? '#ffd1a1' : `rgba(255, 93, 110, ${0.45 + 0.45 * beat})`;
  ctx.lineWidth = 1.5 + 2.5 * beat + (urgent ? 1 : 0);
  ctx.shadowColor = '#ff4d5e';
  ctx.shadowBlur = 6 + 10 * beat;
  ctx.stroke();
  ctx.restore();
}
