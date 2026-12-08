// Vệt sáng hình elip trên sàn, đặt dưới chân thực thể.
// Dùng vài lớp elip chồng nhau (không đổi hệ tọa độ) để viền mềm dần.

/** @param {string} rgb Dạng "r, g, b" */
export function drawGroundGlow(ctx, x, y, radius, rgb, alpha = 0.3) {
  [1, 0.72, 0.45].forEach((size) => {
    ctx.fillStyle = `rgba(${rgb}, ${alpha / 3})`;
    ctx.beginPath();
    ctx.ellipse(x, y, radius * size, radius * size * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
  });
}
