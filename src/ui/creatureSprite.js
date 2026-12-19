// Vẽ hình boss / quân bóng bằng ảnh (bảng CREATURE_SPRITES). Không có ảnh thì nơi gọi dùng hình vẽ dự phòng.

import { CREATURE_SPRITES, CREATURE_WALK, CREATURE_ATTACK, creatureKey, creatureWalkKey, creatureAttackKey } from '../data/assetManifest.js';

/** Gói hình của một sinh vật: { spec, image, flash, walk } hoặc null nếu chưa có ảnh đơn. `walk` null nếu chưa có bảng đi bộ. */
export function loadCreatureArt(spriteId, assets) {
  const spec = CREATURE_SPRITES[spriteId];
  const image = spec ? assets?.getImage(creatureKey(spriteId)) : null;
  if (!image) return null;
  const walkImage = spec.walk ? assets.getImage(creatureWalkKey(spriteId)) : null;
  const attackImage = spec.attack ? assets.getImage(creatureAttackKey(spriteId)) : null;
  return {
    spec,
    image,
    flash: assets.getFlash(creatureKey(spriteId)),
    walk: walkImage ? { image: walkImage, flash: assets.getFlash(creatureWalkKey(spriteId)) } : null,
    attack: attackImage ? { image: attackImage, flash: assets.getFlash(creatureAttackKey(spriteId)) } : null,
  };
}

/** Khung đang phát của bảng đi bộ theo số giây đã đi liên tục (0 = không phát, dùng ảnh đơn). */
export function walkFrameIndex(art, walkTime) {
  if (!art?.walk || !(walkTime > 0)) return -1;
  return Math.floor(walkTime * art.spec.walk.fps) % CREATURE_WALK.frames;
}

/**
 * Ghi nhận việc đang di chuyển: gọi đầu mỗi `update`, so vị trí với lần gọi trước (AI dời thực thể giữa hai lần update).
 * `entity.walkTime` tăng khi đang di chuyển, về 0 khi đứng yên.
 */
export function trackWalk(entity, deltaTime) {
  const moved = Math.hypot(entity.x - (entity.lastX ?? entity.x), entity.y - (entity.lastY ?? entity.y));
  entity.lastX = entity.x;
  entity.lastY = entity.y;
  const speed = deltaTime > 0 ? moved / deltaTime : 0;
  // Nhịp bước theo tốc độ thật: fps trong CREATURE_SPRITES chỉnh cho tốc độ gốc (`entity.speed`), đi nhanh hơn (đuổi kịp, bị đẩy lùi)
  // thì phát nhanh theo để chân không trượt trên sàn.
  entity.walkTime = speed > WALK_MIN_SPEED ? (entity.walkTime ?? 0) + deltaTime * walkRate(speed, entity.speed) : 0;
}

/** Hệ số nhịp bước = tốc độ thật / tốc độ gốc, kẹp để không quá chậm hay nhảy khung. */
export function walkRate(speed, baseSpeed) {
  if (!(baseSpeed > 0)) return 1;
  return Math.min(WALK_RATE_MAX, Math.max(WALK_RATE_MIN, speed / baseSpeed));
}

const WALK_RATE_MIN = 0.4;
const WALK_RATE_MAX = 2;
const WALK_MIN_SPEED = 6; // px/giây: dưới mức này coi là đứng yên

/**
 * Khung của bảng tấn công theo giai đoạn đòn: gồng (progress 0..1 của windup) -> khung 0..7; ra đòn / hồi chiêu -> khung 8..15.
 * Trả -1 nếu không đang đánh hoặc không có bảng tấn công.
 */
export function attackFrameIndex(art, phase, progress) {
  if (!art?.attack || (phase !== 'windup' && phase !== 'recover')) return -1;
  const p = Math.min(0.999, Math.max(0, progress));
  const { windupFrames, frames } = CREATURE_ATTACK;
  return phase === 'windup' ? Math.floor(p * windupFrames) : windupFrames + Math.floor(p * (frames - windupFrames));
}

/** Chiều cao hình tính từ bàn chân: dùng cho `topExtent` để đỉnh đầu không vượt mép trên phòng. */
export function artHeight(art) {
  return art ? art.spec.height : 0;
}

/**
 * Vẽ ảnh với bàn chân tại (x, footY).
 * Đang di chuyển (`walkTime` > 0) và có bảng đi bộ thì phát khung đi bộ, không thì vẽ ảnh đơn.
 * @param {{flip?:boolean, flashing?:boolean, glow?:string|null, glowBlur?:number, walkTime?:number}} [opts]
 */
export function drawCreature(ctx, art, x, footY, { flip = false, flashing = false, glow = null, glowBlur = 14, walkTime = 0, attackFrame = -1 } = {}) {
  const { spec } = art;
  const frame = walkFrameIndex(art, walkTime);
  let source = art.image;
  let flashSource = art.flash;
  let crop = null; // [sx, sy, sw, sh] khi vẽ một khung của bảng đi bộ
  let height = spec.height;
  let anchorX = spec.anchorX;
  let top = -spec.height;
  if (attackFrame >= 0 && art.attack) {
    source = art.attack.image;
    flashSource = art.attack.flash;
    const sw = source.width / CREATURE_ATTACK.cols;
    const sh = source.height / CREATURE_ATTACK.rows;
    crop = [(attackFrame % CREATURE_ATTACK.cols) * sw, Math.floor(attackFrame / CREATURE_ATTACK.cols) * sh, sw, sh];
    height = spec.attack.height;
    anchorX = spec.attack.anchorX;
    top = -height + spec.attack.footDrop;
  } else if (frame >= 0) {
    source = art.walk.image;
    flashSource = art.walk.flash;
    const sw = source.width / CREATURE_WALK.cols;
    const sh = source.height / CREATURE_WALK.rows;
    crop = [(frame % CREATURE_WALK.cols) * sw, Math.floor(frame / CREATURE_WALK.cols) * sh, sw, sh];
    height = spec.walk.height;
    anchorX = spec.walk.anchorX;
    top = -height + spec.walk.footDrop;
  }
  const aspect = crop ? crop[2] / crop[3] : source.width / source.height;
  const width = aspect * height;
  const draw = (image) => {
    if (crop) ctx.drawImage(image, ...crop, -width * anchorX, top, width, height);
    else ctx.drawImage(image, -width * anchorX, top, width, height);
  };
  ctx.save();
  ctx.translate(x, footY);
  if (flip) ctx.scale(-1, 1);
  if (glow) {
    ctx.shadowColor = glow;
    ctx.shadowBlur = glowBlur;
  }
  draw(source);
  if (flashing && flashSource) {
    ctx.shadowBlur = 0;
    ctx.globalAlpha *= 0.85;
    draw(flashSource);
  }
  ctx.restore();
}

/** Quay mặt theo hướng ngang; giữ hướng cũ khi gần như đi dọc để hình không giật qua lại. */
export function nextFlip(current, facingX) {
  if (facingX < -0.3) return true;
  if (facingX > 0.3) return false;
  return current;
}
