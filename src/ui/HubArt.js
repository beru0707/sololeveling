// Hình vẽ của Sảnh Quân Vương bằng canvas: nền cuộn, nền đá, bốn công trình, khu thử chiêu,
// gợi ý phím. Chỉ vẽ theo dữ liệu truyền vào, không chứa logic gameplay (xem HubSystem.js).
// Công trình vẽ bằng code (chưa có ảnh riêng): hình khối tối, viền và ánh sáng theo màu của từng công trình.

const FONT = '"Trebuchet MS", sans-serif';
const BUILDING_BASE_Y = 402; // Chân công trình trên nền (phía trên dải đi lại)
const WALL_BOTTOM_Y = 330; // Dưới mức này là nền đá của Sảnh

function numberText(value) {
  return Math.round(value).toLocaleString('vi-VN');
}

// Ảnh nền Sảnh thu nhỏ bằng bộ lọc chất lượng cao rất tốn nếu làm mỗi khung. Dựng sẵn một dải gồm hai ô
// (ô thường + ô lật gương) ở đúng độ phân giải màn hình, rồi mỗi khung chỉ dán lại theo độ lệch cuộn.
let stripCache = null;

function makeStrip(image, tilePx, heightPx) {
  if (typeof document === 'undefined') return null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = tilePx * 2;
    canvas.height = heightPx;
    const c = canvas.getContext?.('2d');
    if (!c) return null;
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'high';
    c.drawImage(image, 0, 0, tilePx, heightPx);
    c.translate(tilePx * 2, 0);
    c.scale(-1, 1);
    c.drawImage(image, 0, 0, tilePx, heightPx);
    return canvas;
  } catch {
    return null;
  }
}

function drawBackdropTiles(ctx, image, offset, width, height) {
  const scale = ctx.getTransform?.()?.a || 1;
  const tilePx = Math.round(((image.width / image.height) * height) * scale);
  const heightPx = Math.round(height * scale);
  const ready = image.complete !== false && image.width > 0;
  if (ready && tilePx > 0 && (!stripCache || stripCache.image !== image || stripCache.tilePx !== tilePx || stripCache.heightPx !== heightPx)) {
    const canvas = makeStrip(image, tilePx, heightPx);
    stripCache = canvas ? { image, tilePx, heightPx, canvas } : null;
  }
  if (stripCache && stripCache.image === image && stripCache.tilePx === tilePx && stripCache.heightPx === heightPx) {
    // Cuộn theo điểm ảnh thật của màn hình để ảnh không bị lấy mẫu lại giữa hai điểm ảnh
    const periodPx = tilePx * 2;
    const offsetPx = Math.round(offset * scale);
    const first = Math.floor(offsetPx / periodPx);
    for (let i = first; (i * periodPx - offsetPx) / scale < width; i += 1) {
      ctx.drawImage(stripCache.canvas, (i * periodPx - offsetPx) / scale, 0, periodPx / scale, height);
    }
    return;
  }
  const tileWidth = (image.width / image.height) * height;
  const firstTile = Math.floor(offset / tileWidth);
  for (let i = firstTile; i * tileWidth - offset < width; i += 1) {
    const x = i * tileWidth - offset;
    ctx.save();
    if (((i % 2) + 2) % 2 === 1) {
      ctx.translate(x + tileWidth, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(image, 0, 0, tileWidth, height);
    } else {
      ctx.drawImage(image, x, 0, tileWidth, height);
    }
    ctx.restore();
  }
}

/** Nền cuộn chậm hơn nhân vật (hiệu ứng chiều sâu): ảnh nền lật gương nối tiếp nhau để không thấy mối nối. */
export function renderHubBackdrop(ctx, { image, cameraX, width, height }) {
  ctx.fillStyle = '#07060d';
  ctx.fillRect(0, 0, width, height);
  if (image) drawBackdropTiles(ctx, image, cameraX * 0.55, width, height);
  ctx.fillStyle = 'rgba(8, 5, 20, 0.45)';
  ctx.fillRect(0, 0, width, height);
  const top = ctx.createLinearGradient(0, 0, 0, height * 0.4);
  top.addColorStop(0, 'rgba(7, 6, 13, 0.75)');
  top.addColorStop(1, 'rgba(7, 6, 13, 0)');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, width, height * 0.4);
}

/** Nền đá dưới chân: các mảng đá lệch hàng và vệt sáng nhạt. Vẽ trong tọa độ bản đồ (đã dịch camera). */
export function renderHubGround(ctx, { cameraX, width, height }) {
  const grad = ctx.createLinearGradient(0, WALL_BOTTOM_Y - 20, 0, height);
  grad.addColorStop(0, 'rgba(14, 10, 30, 0)');
  grad.addColorStop(0.25, 'rgba(14, 10, 30, 0.7)');
  grad.addColorStop(1, 'rgba(8, 6, 18, 0.92)');
  ctx.fillStyle = grad;
  ctx.fillRect(cameraX, WALL_BOTTOM_Y - 20, width, height - WALL_BOTTOM_Y + 20);

  ctx.strokeStyle = 'rgba(165, 139, 255, 0.1)';
  ctx.lineWidth = 1;
  const rowHeights = [WALL_BOTTOM_Y + 6, 372, 424, 486];
  ctx.beginPath();
  rowHeights.forEach((y) => {
    ctx.moveTo(cameraX, y);
    ctx.lineTo(cameraX + width, y);
  });
  ctx.stroke();
  ctx.beginPath();
  for (let r = 0; r < rowHeights.length; r += 1) {
    const top = rowHeights[r];
    const bottom = r + 1 < rowHeights.length ? rowHeights[r + 1] : height;
    const step = 90 + r * 24;
    const shift = r % 2 === 0 ? 0 : step / 2;
    const start = Math.floor((cameraX - shift) / step) * step + shift;
    for (let x = start; x < cameraX + width; x += step) {
      ctx.moveTo(x, top);
      ctx.lineTo(x, bottom);
    }
  }
  ctx.stroke();
}

/** Vòng ma thuật trên nền ở mỗi công trình: sáng rõ và xoay khi người chơi đứng trong vùng kích hoạt. */
function renderZoneCircle(ctx, zone, center, active, time) {
  const rx = zone.rx * 0.78;
  const ry = zone.ry * 0.78;
  ctx.save();
  ctx.shadowColor = zone.color;
  ctx.shadowBlur = active ? 22 : 6;
  ctx.strokeStyle = zone.color;
  ctx.globalAlpha = active ? 0.95 : 0.3;
  ctx.lineWidth = active ? 2.5 : 1.5;
  ctx.beginPath();
  ctx.ellipse(center.x, center.y, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(center.x, center.y, rx * 0.72, ry * 0.72, 0, 0, Math.PI * 2);
  ctx.stroke();
  const turn = time * (active ? 0.9 : 0.15);
  ctx.beginPath();
  for (let i = 0; i < 12; i += 1) {
    const a = turn + (i / 12) * Math.PI * 2;
    ctx.moveTo(center.x + Math.cos(a) * rx * 0.72, center.y + Math.sin(a) * ry * 0.72);
    ctx.lineTo(center.x + Math.cos(a) * rx, center.y + Math.sin(a) * ry);
  }
  ctx.stroke();
  if (active) {
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = zone.color;
    ctx.beginPath();
    ctx.ellipse(center.x, center.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Biển tên phía trên công trình, kèm chữ phím tắt. */
function renderSign(ctx, zone, x, y) {
  const label = `${zone.name}  [${zone.hotkeyLabel}]`;
  ctx.save();
  ctx.font = `bold 13px ${FONT}`;
  const w = ctx.measureText(label).width + 24;
  ctx.fillStyle = 'rgba(12, 9, 26, 0.92)';
  ctx.strokeStyle = zone.color;
  ctx.lineWidth = 1.5;
  ctx.shadowColor = zone.color;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - 14, w, 26, 4);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#efeaff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y);
  ctx.restore();
}

function flame(ctx, x, y, size, time, seed, color = '#ffb347') {
  const flicker = 0.75 + 0.25 * Math.sin(time * 9 + seed);
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y - size * flicker * 0.5, size * 0.45, size * flicker, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTowerGate(ctx, zone, x, base, time) {
  const w = 96;
  const archTop = base - 170;
  // Hai trụ canh cổng
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#100b20';
    ctx.strokeStyle = '#4a3a8a';
    ctx.lineWidth = 2;
    ctx.fillRect(x + side * 128 - 16, base - 190, 32, 190);
    ctx.strokeRect(x + side * 128 - 16, base - 190, 32, 190);
    ctx.save();
    ctx.shadowColor = zone.color;
    ctx.shadowBlur = 16;
    ctx.fillStyle = zone.color;
    ctx.beginPath();
    ctx.moveTo(x + side * 128, base - 232);
    ctx.lineTo(x + side * 128 + 11, base - 204);
    ctx.lineTo(x + side * 128, base - 190);
    ctx.lineTo(x + side * 128 - 11, base - 204);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // Vòm cổng
  const archPath = () => {
    ctx.beginPath();
    ctx.moveTo(x - w, base);
    ctx.lineTo(x - w, archTop);
    ctx.arc(x, archTop, w, Math.PI, 0);
    ctx.lineTo(x + w, base);
    ctx.closePath();
  };
  archPath();
  ctx.fillStyle = '#0b0716';
  ctx.fill();
  ctx.save();
  archPath();
  ctx.clip();
  const portal = ctx.createRadialGradient(x, base - 110, 6, x, base - 110, 130);
  portal.addColorStop(0, 'rgba(190, 160, 255, 0.95)');
  portal.addColorStop(0.35, 'rgba(122, 92, 255, 0.7)');
  portal.addColorStop(1, 'rgba(30, 14, 70, 0.9)');
  ctx.fillStyle = portal;
  ctx.fillRect(x - w, archTop - w, w * 2, base - archTop + w);
  ctx.strokeStyle = 'rgba(235, 225, 255, 0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    const turn = time * (0.5 + i * 0.2) * (i % 2 ? -1 : 1);
    ctx.ellipse(x, base - 105, 20 + i * 18, 36 + i * 24, 0, turn, turn + Math.PI * 1.4);
    ctx.stroke();
  }
  ctx.restore();
  archPath();
  ctx.strokeStyle = zone.color;
  ctx.lineWidth = 5;
  ctx.shadowColor = zone.color;
  ctx.shadowBlur = 18;
  ctx.stroke();
  ctx.shadowBlur = 0;
  return base - 238;
}

function drawBarracks(ctx, zone, x, base, time) {
  ctx.fillStyle = '#120d26';
  ctx.strokeStyle = '#4a3a8a';
  ctx.lineWidth = 2;
  ctx.fillRect(x - 108, base - 104, 216, 104);
  ctx.strokeRect(x - 108, base - 104, 216, 104);
  ctx.fillStyle = '#1b1238';
  ctx.beginPath();
  ctx.moveTo(x - 128, base - 104);
  ctx.lineTo(x, base - 186);
  ctx.lineTo(x + 128, base - 104);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cửa vòm phát sáng
  ctx.save();
  ctx.shadowColor = zone.color;
  ctx.shadowBlur = 20;
  ctx.fillStyle = 'rgba(122, 92, 255, 0.55)';
  ctx.beginPath();
  ctx.moveTo(x - 32, base);
  ctx.lineTo(x - 32, base - 58);
  ctx.arc(x, base - 58, 32, Math.PI, 0);
  ctx.lineTo(x + 32, base);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Cờ hiệu bóng đêm và đuốc
  for (const side of [-1, 1]) {
    const fx = x + side * 74;
    ctx.fillStyle = '#2a1c66';
    ctx.strokeStyle = '#a58bff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(fx - 12, base - 98);
    ctx.lineTo(fx + 12, base - 98);
    ctx.lineTo(fx + 12, base - 48);
    ctx.lineTo(fx, base - 56);
    ctx.lineTo(fx - 12, base - 48);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d9b8ff';
    ctx.beginPath();
    ctx.arc(fx, base - 80, 4, 0, Math.PI * 2);
    ctx.fill();
    flame(ctx, x + side * 112, base - 66, 11, time, side * 3, '#b36bff');
  }
  return base - 190;
}

function drawForge(ctx, zone, x, base, time) {
  ctx.fillStyle = '#1b1424';
  ctx.strokeStyle = '#5a4630';
  ctx.lineWidth = 2;
  ctx.fillRect(x - 84, base - 118, 168, 118);
  ctx.strokeRect(x - 84, base - 118, 168, 118);
  ctx.fillRect(x + 36, base - 190, 38, 74);
  ctx.strokeRect(x + 36, base - 190, 38, 74);
  // Miệng lò rực lửa
  ctx.save();
  const glow = 0.8 + 0.2 * Math.sin(time * 7);
  const fire = ctx.createRadialGradient(x - 12, base - 44, 4, x - 12, base - 44, 54);
  fire.addColorStop(0, `rgba(255, 220, 140, ${glow})`);
  fire.addColorStop(0.5, 'rgba(245, 120, 40, 0.9)');
  fire.addColorStop(1, 'rgba(90, 20, 10, 0.9)');
  ctx.shadowColor = '#f5b041';
  ctx.shadowBlur = 26;
  ctx.fillStyle = fire;
  ctx.beginPath();
  ctx.ellipse(x - 12, base - 44, 46, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Đe
  ctx.fillStyle = '#0d0a18';
  ctx.strokeStyle = '#8f88b5';
  ctx.beginPath();
  ctx.moveTo(x + 62, base - 26);
  ctx.lineTo(x + 112, base - 26);
  ctx.lineTo(x + 104, base - 14);
  ctx.lineTo(x + 94, base - 14);
  ctx.lineTo(x + 96, base);
  ctx.lineTo(x + 78, base);
  ctx.lineTo(x + 80, base - 14);
  ctx.lineTo(x + 70, base - 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Tia lửa bay lên
  ctx.fillStyle = '#ffd27a';
  for (let i = 0; i < 6; i += 1) {
    const t = (time * 0.7 + i / 6) % 1;
    ctx.globalAlpha = 1 - t;
    ctx.beginPath();
    ctx.arc(x - 12 + Math.sin(i * 9 + time) * 24, base - 70 - t * 70, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  return base - 196;
}

function drawBoard(ctx, zone, x, base, time) {
  ctx.fillStyle = '#1a1226';
  ctx.strokeStyle = '#4a3a5a';
  ctx.lineWidth = 2;
  for (const side of [-1, 1]) {
    ctx.fillRect(x + side * 78 - 5, base - 150, 10, 150);
    ctx.strokeRect(x + side * 78 - 5, base - 150, 10, 150);
  }
  ctx.save();
  ctx.shadowColor = zone.color;
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#1d1228';
  ctx.strokeStyle = zone.color;
  ctx.lineWidth = 2.5;
  ctx.fillRect(x - 92, base - 164, 184, 108);
  ctx.strokeRect(x - 92, base - 164, 184, 108);
  ctx.restore();
  // Giấy nhiệm vụ ghim lên bảng
  const papers = [[-70, -150, 0.08], [-18, -154, -0.06], [34, -148, 0.05], [-60, -108, -0.05], [-4, -112, 0.07], [46, -106, -0.08]];
  for (const [px, py, tilt] of papers) {
    ctx.save();
    ctx.translate(x + px + 14, base + py + 16);
    ctx.rotate(tilt);
    ctx.fillStyle = '#c9bfa0';
    ctx.fillRect(-14, -16, 28, 32);
    ctx.fillStyle = '#6b5a3a';
    ctx.fillRect(-9, -9, 18, 2);
    ctx.fillRect(-9, -3, 14, 2);
    ctx.fillRect(-9, 3, 16, 2);
    ctx.restore();
  }
  // Dấu chấm than cảnh báo nhấp nháy
  ctx.save();
  ctx.globalAlpha = 0.6 + 0.4 * Math.sin(time * 3);
  ctx.fillStyle = zone.color;
  ctx.font = `bold 26px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.shadowColor = zone.color;
  ctx.shadowBlur = 12;
  ctx.fillText('!', x, base - 172);
  ctx.restore();
  return base - 196;
}

const BUILDINGS = { tower: drawTowerGate, barracks: drawBarracks, forge: drawForge, board: drawBoard };

/** Vẽ một công trình cùng vòng ma thuật và biển tên (trong tọa độ bản đồ). */
export function renderHubZone(ctx, zone, center, { active, time }) {
  renderZoneCircle(ctx, zone, center, active, time);
  ctx.save();
  ctx.lineJoin = 'round';
  const top = BUILDINGS[zone.id](ctx, zone, center.x, BUILDING_BASE_Y, time);
  ctx.restore();
  renderSign(ctx, zone, center.x, top - 6);
}

/** Gợi ý phím hiện phía trên đầu nhân vật khi đứng trong vùng kích hoạt. */
export function renderZonePrompt(ctx, zone, x, y, keys) {
  const lines = [`[${keys}]  ${zone.name}`, zone.hint];
  ctx.save();
  ctx.font = `bold 14px ${FONT}`;
  const w = Math.max(ctx.measureText(lines[0]).width, 190) + 28;
  const h = 48;
  ctx.fillStyle = 'rgba(12, 9, 26, 0.94)';
  ctx.strokeStyle = zone.color;
  ctx.lineWidth = 2;
  ctx.shadowColor = zone.color;
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h, w, h, 6);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(lines[0], x, y - h + 20);
  ctx.font = `12px ${FONT}`;
  ctx.fillStyle = '#b3acd6';
  ctx.fillText(lines[1], x, y - h + 38);
  ctx.restore();
}

/** Khu thử chiêu: vòng rune mờ dưới chân các hình nhân, biển tên và bảng đo DPS. */
export function renderTrainingArea(ctx, { center, rx, ry, meter, now, playerInside, time }) {
  ctx.save();
  ctx.strokeStyle = '#e0475b';
  ctx.shadowColor = '#e0475b';
  ctx.shadowBlur = playerInside ? 16 : 4;
  ctx.globalAlpha = playerInside ? 0.7 : 0.25;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([10, 8]);
  ctx.lineDashOffset = -time * 14;
  ctx.beginPath();
  ctx.ellipse(center.x, center.y + 4, rx, ry * 0.62, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Bảng đo DPS treo phía trên các hình nhân
  const boardX = center.x;
  const boardY = 232;
  const dps = meter.dps(now);
  ctx.save();
  ctx.fillStyle = 'rgba(12, 9, 26, 0.92)';
  ctx.strokeStyle = '#e0475b';
  ctx.lineWidth = 1.5;
  ctx.shadowColor = '#e0475b';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.roundRect(boardX - 104, boardY - 20, 208, 118, 6);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e0475b';
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillText('KHU THỬ CHIÊU · BẢNG ĐO DPS', boardX, boardY - 3);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 30px ${FONT}`;
  ctx.fillText(numberText(dps), boardX, boardY + 27);
  ctx.font = `11px ${FONT}`;
  ctx.fillStyle = '#b3acd6';
  ctx.fillText('sát thương / giây', boardX, boardY + 41);
  ctx.textAlign = 'left';
  ctx.fillText(`DPS cao nhất: ${numberText(meter.peakDps)}`, boardX - 92, boardY + 59);
  ctx.fillText(`Chí mạng cao nhất: ${numberText(meter.peakCrit)}`, boardX - 92, boardY + 74);
  ctx.fillText(`Tổng: ${numberText(meter.total)} (${meter.count} đòn)`, boardX - 92, boardY + 89);
  ctx.restore();
}

/** Chip phím tắt nhỏ ở góc phải màn hình (tọa độ màn hình, không phải bản đồ). */
export function renderShortcutChips(ctx, chips, width) {
  ctx.save();
  ctx.font = `bold 12px ${FONT}`;
  let x = width - 14;
  for (const { key, label } of [...chips].reverse()) {
    const text = `${label}`;
    const labelW = ctx.measureText(text).width;
    const keyW = ctx.measureText(key).width + 12;
    const w = keyW + labelW + 18;
    x -= w;
    ctx.fillStyle = 'rgba(12, 9, 26, 0.85)';
    ctx.strokeStyle = 'rgba(165, 139, 255, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, 14, w, 26, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#efeaff';
    ctx.strokeStyle = 'rgba(165, 139, 255, 0.7)';
    ctx.beginPath();
    ctx.roundRect(x + 5, 19, keyW, 16, 3);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillText(key, x + 5 + keyW / 2, 31);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#b3acd6';
    ctx.fillText(text, x + keyW + 12, 31);
    x -= 6;
  }
  ctx.restore();
}
