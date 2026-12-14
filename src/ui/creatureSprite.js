// Vẽ hình boss / quân bóng bằng ảnh (bảng CREATURE_SPRITES). Không có ảnh thì nơi gọi dùng hình vẽ dự phòng.

import { CREATURE_SPRITES, CREATURE_WALK, creatureKey, creatureWalkKey } from '../data/assetManifest.js';

/** Gói hình của một sinh vật: { spec, image, flash, walk } hoặc null nếu chưa có ảnh đơn. `walk` null nếu chưa có bảng đi bộ. */
export function loadCreatureArt(spriteId, assets) {
  const spec = CREATURE_SPRITES[spriteId];
  const image = spec ? assets?.getImage(creatureKey(spriteId)) : null;
  if (!image) return null;
  const walkImage = spec.walk ? assets.getImage(creatureWalkKey(spriteId)) : null;
  return {
    spec,
    image,
    flash: assets.getFlash(creatureKey(spriteId)),
    walk: walkImage ? { image: walkImage, flash: assets.getFlash(creatureWalkKey(spriteId)) } : null,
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
  entity.walkTime = deltaTime > 0 && moved / deltaTime > WALK_MIN_SPEED ? (entity.walkTime ?? 0) + deltaTime : 0;
}

const WALK_MIN_SPEED = 6; // px/giây: dưới mức này coi là đứng yên

/** Chiều cao hình tính từ bàn chân: dùng cho `topExtent` để đỉnh đầu không vượt mép trên phòng. */
export function artHeight(art) {
  return art ? art.spec.height : 0;
}

/**
 * Vẽ ảnh với bàn chân tại (x, footY).
 * Đang di chuyển (`walkTime` > 0) và có bảng đi bộ thì phát khung đi bộ, không thì vẽ ảnh đơn.
 * @param {{flip?:boolean, flashing?:boolean, glow?:string|null, glowBlur?:number, walkTime?:number}} [opts]
 */
export function drawCreature(ctx, art, x, footY, { flip = false, flashing = false, glow = null, glowBlur = 14, walkTime = 0 } = {}) {
  const { spec } = art;
  const frame = walkFrameIndex(art, walkTime);
  let source = art.image;
  let flashSource = art.flash;
  let crop = null; // [sx, sy, sw, sh] khi vẽ một khung của bảng đi bộ
  let height = spec.height;
  let anchorX = spec.anchorX;
  let top = -spec.height;
  if (frame >= 0) {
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
