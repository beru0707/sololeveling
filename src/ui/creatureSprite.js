// Vẽ hình boss / quân bóng bằng ảnh (bảng CREATURE_SPRITES). Không có ảnh thì nơi gọi dùng hình vẽ dự phòng.

import { CREATURE_SPRITES, creatureKey } from '../data/assetManifest.js';

/** Gói hình của một sinh vật: { spec, image, flash } hoặc null nếu chưa có ảnh. */
export function loadCreatureArt(spriteId, assets) {
  const spec = CREATURE_SPRITES[spriteId];
  const image = spec ? assets?.getImage(creatureKey(spriteId)) : null;
  if (!image) return null;
  return { spec, image, flash: assets.getFlash(creatureKey(spriteId)) };
}

/** Chiều cao hình tính từ bàn chân: dùng cho `topExtent` để đỉnh đầu không vượt mép trên phòng. */
export function artHeight(art) {
  return art ? art.spec.height : 0;
}

/**
 * Vẽ ảnh với bàn chân tại (x, footY).
 * @param {{flip?:boolean, flashing?:boolean, glow?:string|null, glowBlur?:number}} [opts]
 */
export function drawCreature(ctx, art, x, footY, { flip = false, flashing = false, glow = null, glowBlur = 14 } = {}) {
  const { spec, image, flash } = art;
  const scale = spec.height / image.height;
  const width = image.width * scale;
  ctx.save();
  ctx.translate(x, footY);
  if (flip) ctx.scale(-1, 1);
  if (glow) {
    ctx.shadowColor = glow;
    ctx.shadowBlur = glowBlur;
  }
  ctx.drawImage(image, -width * spec.anchorX, -spec.height, width, spec.height);
  if (flashing && flash) {
    ctx.shadowBlur = 0;
    ctx.globalAlpha *= 0.85;
    ctx.drawImage(flash, -width * spec.anchorX, -spec.height, width, spec.height);
  }
  ctx.restore();
}

/** Quay mặt theo hướng ngang; giữ hướng cũ khi gần như đi dọc để hình không giật qua lại. */
export function nextFlip(current, facingX) {
  if (facingX < -0.3) return true;
  if (facingX > 0.3) return false;
  return current;
}
