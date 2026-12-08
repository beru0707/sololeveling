// Vòng ma trận đỏ dưới chân kẻ địch đang được tự nhắm.

export function drawTargetRing(ctx, x, y, radius, time) {
  const rx = radius * 2.1;
  ctx.save();
  ctx.translate(x, y + radius * 0.7);
  ctx.scale(1, 0.48); // Nghiêng theo mặt sàn
  ctx.strokeStyle = '#ff6a4d';
  ctx.shadowColor = '#ff3b30';
  ctx.shadowBlur = 12;
  [[rx, 2.5], [rx * 0.76, 1.5]].forEach(([r, width]) => {
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 12; i += 1) {
    const a = (Math.PI * 2 * i) / 12 + time;
    const outer = i % 3 === 0 ? rx * 1.22 : rx;
    ctx.moveTo(Math.cos(a) * rx * 0.76, Math.sin(a) * rx * 0.76);
    ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
  }
  ctx.stroke();
  ctx.restore();
}
