// Biểu tượng kỹ năng vẽ bằng code, chọn theo trường `icon` trong skillData.js.
// Tọa độ tính từ tâm ô; fillStyle, strokeStyle (màu kỹ năng) do SkillBar đặt sẵn.

function shape(ctx, points) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function line(ctx, points, width) {
  ctx.lineWidth = width;
  ctx.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();
}

function dot(ctx, x, y, radius) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

/** Dáng người đang lao tới. */
function runner(ctx) {
  dot(ctx, 8, -11, 4.5);
  ctx.strokeStyle = '#ece4ff';
  line(ctx, [[4, -5], [-3, 5]], 5);
  line(ctx, [[3, -4], [-8, -6], [-12, -1]], 3);
  line(ctx, [[2, -2], [10, 1], [15, -4]], 3);
  line(ctx, [[-3, 5], [5, 9], [3, 16]], 3.5);
  line(ctx, [[-3, 5], [-9, 11], [-17, 11]], 3.5);
}

export const SKILL_ICONS = {
  swords(ctx) {
    [1, -1].forEach((side) => {
      ctx.save();
      ctx.scale(side, 1);
      ctx.rotate(Math.PI / 4);
      shape(ctx, [[0, -20], [3.5, -14], [3, 7], [-3, 7], [-3.5, -14]]);
      line(ctx, [[-7, 8], [7, 8]], 3);
      line(ctx, [[0, 9], [0, 17]], 4);
      ctx.restore();
    });
  },
  crescent(ctx) {
    ctx.beginPath();
    ctx.moveTo(-16, 14);
    ctx.quadraticCurveTo(24, 6, 8, -18);
    ctx.quadraticCurveTo(12, 2, -16, 14);
    ctx.fill();
    ctx.stroke();
  },
  dash(ctx) {
    runner(ctx);
    [-9, 0, 8].forEach((y) => line(ctx, [[-20, y - 3], [-13, y - 3]], 1.5));
  },
  strike(ctx) {
    ctx.beginPath();
    ctx.arc(0, 0, 18, Math.PI * 0.65, Math.PI * 1.55);
    ctx.lineWidth = 4;
    ctx.stroke();
    runner(ctx);
  },
  burst(ctx) {
    const points = [];
    for (let i = 0; i < 20; i += 1) {
      const a = (Math.PI * i) / 10;
      const r = i % 2 === 0 ? (i % 4 === 0 ? 20 : 15) : 6;
      points.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    shape(ctx, points);
  },
  monarch(ctx) {
    shape(ctx, [[-17, -15], [-9, -6], [0, -18], [9, -6], [17, -15], [13, 6], [6, 16], [-6, 16], [-13, 6]]);
    ctx.fillStyle = '#1a1032';
    shape(ctx, [[-9, -1], [-2, 2], [-2, 11], [-6, 8]]);
    shape(ctx, [[9, -1], [2, 2], [2, 11], [6, 8]]);
  },
};
