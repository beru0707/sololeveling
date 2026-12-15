// Sàn phòng tháp: gạch đá lệch hàng, vòng ma trận giữa phòng, tường viền và đuốc bóng ở bốn góc.
// Chỉ để trang trí, không ảnh hưởng va chạm; độ tương phản giữ thấp để không lẫn với cảnh báo đòn đánh.

const TILE_W = 96;
const TILE_H = 64;
const WALL = 10;

const BACKGROUND_DIM = 0.3; // Làm tối ảnh nền để quái, nhân vật và cảnh báo đòn vẫn nổi bật
const BACKGROUND_FOCUS_Y = 0.6; // Khi phải cắt bớt chiều dọc: giữ phần sàn (phía dưới) nhiều hơn tường

/**
 * Vẽ ảnh nền phủ kín khu vực (kiểu "cover": giữ tỉ lệ, cắt phần thừa).
 * Phòng boss phủ thêm một lớp đỏ nhạt.
 */
function drawBackground(ctx, image, width, height, bossRoom) {
  const scale = Math.max(width / image.width, height / image.height);
  const srcW = width / scale;
  const srcH = height / scale;
  const sx = (image.width - srcW) / 2;
  const sy = (image.height - srcH) * BACKGROUND_FOCUS_Y;
  ctx.drawImage(image, sx, sy, srcW, srcH, 0, 0, width, height);
  const frame = { x: -sx * scale, y: -sy * scale, width: image.width * scale, height: image.height * scale };
  ctx.fillStyle = `rgba(8, 5, 20, ${BACKGROUND_DIM})`;
  ctx.fillRect(0, 0, width, height);
  if (bossRoom) {
    ctx.fillStyle = 'rgba(190, 40, 70, 0.16)';
    ctx.fillRect(0, 0, width, height);
  }
  return frame; // Vị trí cả ảnh trên khung, để đặt trang trí khớp với ảnh sau khi cắt
}

/** Vẽ toàn bộ lớp nền tĩnh (nền, vignette, rune / tường) trực tiếp lên ctx. */
function paintArena(ctx, width, height, bossRoom, background) {
  ctx.save();
  ctx.fillStyle = '#0d0a1a';
  ctx.fillRect(0, 0, width, height);
  let frame = null;
  if (background) {
    frame = drawBackground(ctx, background, width, height, bossRoom);
  } else {
    drawTiles(ctx, width, height);
    drawSigil(ctx, width / 2, height / 2, bossRoom ? '190, 90, 150' : '122, 92, 255');
  }

  const vignette = ctx.createRadialGradient(width / 2, height / 2, height / 3, width / 2, height / 2, width / 1.6);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.65)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);

  // Ảnh nền đã có tường riêng: chỉ thêm vòng rune trên đĩa đá giữa phòng
  if (frame) drawRunes(ctx, frame, bossRoom ? '255, 110, 150' : '205, 140, 255');
  else drawWalls(ctx, width, height);
  ctx.restore();
}

// Lớp nền không đổi giữa các khung hình nên dựng một lần vào canvas phụ rồi dán lại (hình giống hệt).
let cache = null;

function makeLayer(width, height) {
  if (typeof document === 'undefined') return null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas.getContext?.('2d') ? canvas : null;
  } catch {
    return null;
  }
}

/**
 * @param {boolean} bossRoom Phòng boss dùng ma trận ánh đỏ
 * @param {HTMLImageElement|null} [background] Ảnh nền; không có thì dùng sàn gạch vẽ bằng code
 */
export function renderArena(ctx, width, height, bossRoom = false, background = null) {
  const scale = ctx.getTransform?.()?.a || 1;
  const pixelW = Math.round(width * scale);
  const pixelH = Math.round(height * scale);
  const ready = !background || (background.complete !== false && background.width > 0);
  const key = { width, height, bossRoom, background, pixelW, pixelH };
  const hit = cache && ready && Object.keys(key).every((name) => cache.key[name] === key[name]);
  if (!hit) {
    const layer = ready ? makeLayer(pixelW, pixelH) : null;
    if (!layer) {
      paintArena(ctx, width, height, bossRoom, background);
      return;
    }
    const layerCtx = layer.getContext('2d');
    layerCtx.imageSmoothingEnabled = true;
    layerCtx.imageSmoothingQuality = 'high';
    layerCtx.scale(pixelW / width, pixelH / height);
    paintArena(layerCtx, width, height, bossRoom, background);
    cache = { key, layer };
  }
  ctx.drawImage(cache.layer, 0, 0, width, height);
}

// Nét của vài ký tự rune trong ô -1..1
const RUNES = [
  [[-1, 1], [0, -1], [1, 1], [-0.5, 0], [0.5, 0]],
  [[-1, -1], [1, 1], [0, 0], [1, -1], [-1, 1]],
  [[-1, -1], [-1, 1], [1, 0], [-1, -0.2]],
  [[0, -1], [0, 1], [-1, 0], [1, -0.5]],
];

/** Vòng rune phát sáng, đặt theo vị trí đĩa đá trong ảnh nền (tỉ lệ so với ảnh). */
function drawRunes(ctx, frame, rgb) {
  const cx = frame.x + frame.width * 0.502;
  const cy = frame.y + frame.height * 0.627;
  ctx.save();
  ctx.strokeStyle = `rgba(${rgb}, 0.55)`;
  ctx.shadowColor = `rgb(${rgb})`;
  ctx.shadowBlur = 8;
  ctx.lineWidth = 1.5;
  const count = 34;
  for (let i = 0; i < count; i += 1) {
    const a = (Math.PI * 2 * i) / count;
    const x = cx + Math.cos(a) * frame.width * 0.163;
    const y = cy + Math.sin(a) * frame.height * 0.149;
    ctx.beginPath();
    RUNES[i % RUNES.length].forEach(([dx, dy], j) => {
      if (j === 0) ctx.moveTo(x + dx * 4, y + dy * 4);
      else ctx.lineTo(x + dx * 4, y + dy * 4);
    });
    ctx.stroke();
  }
  ctx.restore();
}

function drawTiles(ctx, width, height) {
  for (let row = 0; row * TILE_H < height; row += 1) {
    const offset = row % 2 ? -TILE_W / 2 : 0;
    for (let col = 0; offset + col * TILE_W < width; col += 1) {
      // Độ sáng thay đổi cố định theo vị trí để sàn không nhấp nháy giữa các khung hình
      const shade = 0.012 + (((row * 7 + col * 13) % 5) * 0.007);
      ctx.fillStyle = `rgba(165, 139, 255, ${shade})`;
      ctx.fillRect(offset + col * TILE_W + 1, row * TILE_H + 1, TILE_W - 2, TILE_H - 2);
    }
  }
}

function drawSigil(ctx, x, y, rgb) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = `rgba(${rgb}, 0.2)`;
  ctx.lineWidth = 2;
  [190, 176, 92].forEach((radius) => {
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.beginPath();
  for (let i = 0; i <= 6; i += 1) {
    const a = (Math.PI * 4 * i) / 6 - Math.PI / 2; // Hai tam giác lồng nhau
    const turn = i > 3 ? Math.PI / 3 : 0;
    const px = Math.cos(a + turn) * 176;
    const py = Math.sin(a + turn) * 176;
    if (i === 0 || i === 4) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  for (let i = 0; i < 36; i += 1) {
    const a = (Math.PI * 2 * i) / 36;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 178, Math.sin(a) * 178);
    ctx.lineTo(Math.cos(a) * 188, Math.sin(a) * 188);
    ctx.stroke();
  }
  ctx.restore();
}

function drawWalls(ctx, width, height) {
  ctx.fillStyle = '#1c1730';
  ctx.fillRect(0, 0, width, WALL);
  ctx.fillRect(0, height - WALL, width, WALL);
  ctx.fillRect(0, 0, WALL, height);
  ctx.fillRect(width - WALL, 0, WALL, height);
  ctx.strokeStyle = 'rgba(7, 6, 13, 0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 40; x < width; x += 40) {
    ctx.moveTo(x, 0); ctx.lineTo(x, WALL);
    ctx.moveTo(x, height - WALL); ctx.lineTo(x, height);
  }
  for (let y = 40; y < height; y += 40) {
    ctx.moveTo(0, y); ctx.lineTo(WALL, y);
    ctx.moveTo(width - WALL, y); ctx.lineTo(width, y);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(165, 139, 255, 0.4)';
  ctx.lineWidth = 1;
  ctx.strokeRect(WALL + 0.5, WALL + 0.5, width - WALL * 2 - 1, height - WALL * 2 - 1);

  ctx.fillStyle = '#a58bff';
  ctx.shadowColor = '#7a5cff';
  ctx.shadowBlur = 18;
  [[WALL, WALL], [width - WALL, WALL], [WALL, height - WALL], [width - WALL, height - WALL]].forEach(([x, y]) => {
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();
  });
}
