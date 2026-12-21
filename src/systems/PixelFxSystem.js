// Phát hiệu ứng pixel art của thư viện pixelfx lên canvas game. Chỉ là lớp hình ảnh: không có logic chiến đấu.
//
// Mỗi hiệu ứng có khung điểm ảnh riêng (nhỏ, vừa đủ vùng hiệu ứng), được dựng thành ảnh rồi phóng PIXEL_SCALE lần,
// tắt làm mượt để giữ điểm ảnh sắc nét. Vị trí hiệu ứng là chân thực thể (hiệu ứng pixelfx vẽ từ mặt đất lên).
// Không có DOM (chạy test bằng Node) thì hệ thống vẫn cập nhật thời gian nhưng bỏ qua phần vẽ.

import { createFrame, clearFrame, createFx, composite } from '../vendor/pixelfx/core/index.js';
import { PIXEL_FX, PIXEL_SCALE, MAX_PIXEL_FX } from '../data/pixelFxData.js';
import { isPixelFxEnabled } from '../core/Settings.js';

const FRAME_PAD = 12; // Chừa mép quanh vùng khai báo của hiệu ứng để tia lửa bay xa không bị cắt

function defaultCreateSurface(w, h) {
  const canvas = typeof document !== 'undefined' ? document.createElement?.('canvas') : null;
  if (!canvas || typeof canvas.getContext !== 'function') return null; // Không có DOM thật (chạy test): bỏ qua phần vẽ
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx || typeof ctx.createImageData !== 'function') return null;
  return { canvas, ctx, image: ctx.createImageData(w, h) };
}

/** Kích thước khung và vị trí gốc hiệu ứng trong khung. Có xoay thì dùng khung vuông đủ chứa mọi góc. */
export function frameGeometry(meta, rotated) {
  const [w, h] = meta.size;
  const [ox, oy] = meta.origin;
  const half = Math.max(ox, w - ox) + FRAME_PAD; // Đối xứng để lật trái/phải không bị cắt
  const up = oy + FRAME_PAD;
  const down = h - oy + FRAME_PAD;
  if (!rotated) return { w: half * 2, h: up + down, ox: half, oy: up };
  const r = Math.ceil(Math.hypot(half, Math.max(up, down)));
  return { w: r * 2, h: r * 2, ox: r, oy: r };
}

/**
 * Lật và nghiêng để hiệu ứng (vẽ hướng sang phải) quay về phía `dir` mà vẫn nhìn ngang: chỉ nghiêng tối đa `maxTilt`.
 * Quay trái = lật gương, nên độ nghiêng đổi dấu.
 */
export function placementFor(dir, maxTilt = 0) {
  if (!dir) return { flip: false, angle: 0 };
  const flip = dir.x < 0;
  const raw = Math.atan2(dir.y, Math.abs(dir.x));
  const tilt = Math.max(-maxTilt, Math.min(maxTilt, raw));
  return { flip, angle: flip ? -tilt : tilt, aim: raw };
}

export class PixelFxSystem {
  /**
   * @param {{catalog?: object, enabled?: ()=>boolean, rng?: ()=>number, maxActive?: number,
   *          createSurface?: (w:number,h:number)=>object|null}} [options]
   */
  constructor({
    catalog = PIXEL_FX,
    enabled = isPixelFxEnabled,
    rng = Math.random,
    maxActive = MAX_PIXEL_FX,
    createSurface = defaultCreateSurface,
  } = {}) {
    this.catalog = catalog;
    this.enabled = enabled;
    this.rng = rng;
    this.maxActive = maxActive;
    this.createSurface = createSurface;
    this.instances = [];
    this.pool = new Map(); // "wxh" -> bề mặt vẽ đã dùng xong, tái sử dụng
  }

  get count() {
    return this.instances.length;
  }

  /** Hiệu ứng pixel có đang bật (Cài đặt) và có trong danh mục không. */
  canPlay(id) {
    return Boolean(this.catalog[id]) && this.enabled();
  }

  /**
   * Phát hiệu ứng `id` với chân đứng tại (x, y) theo tọa độ game.
   * @param {{dir?: {x:number,y:number}, height?: number, options?: object}} [extra]
   *   dir: hướng đánh; height: độ cao điểm trúng (px game) cho hiệu ứng có tuỳ chọn độ cao; options: ghi đè tuỳ chọn.
   * @returns {object|null} bản thể vừa tạo, hoặc null nếu tắt / không có trong danh mục.
   */
  play(id, x, y, { dir = null, height = null, options = {} } = {}) {
    const entry = this.catalog[id];
    if (!entry || !this.enabled()) return null;

    const meta = entry.module.meta;
    const { flip, angle, aim } = placementFor(dir, entry.maxTilt ?? 0);
    const rotated = Math.abs(angle) > 1e-3;
    const geometry = frameGeometry(meta, rotated);
    const own = { ...entry.options, ...options };
    if (entry.aimOption && dir) own[entry.aimOption] = Math.max(-0.6, Math.min(0.6, aim));
    const scale = entry.scale ?? PIXEL_SCALE;
    if (entry.heightOption && height != null) own[entry.heightOption] = Math.max(6, Math.round(height / scale));

    const fx = createFx(entry.module, {
      ...own,
      x: geometry.ox,
      y: geometry.oy,
      flip,
      angle,
      seed: Math.floor(this.rng() * 1e9),
    });
    const instance = {
      id,
      layer: entry.layer ?? 'front',
      scale,
      x: x + (flip ? -1 : 1) * (entry.forward ?? 0),
      y,
      geometry,
      fx,
      frame: createFrame(geometry.w, geometry.h),
      surface: null,
    };
    if (this.instances.length >= this.maxActive) this.release(this.instances.shift());
    this.instances.push(instance);
    return instance;
  }

  update(deltaTime) {
    for (const instance of this.instances) instance.fx.update(deltaTime);
    this.instances = this.instances.filter((instance) => {
      if (!instance.fx.done()) return true;
      this.release(instance);
      return false;
    });
  }

  /** Vẽ các hiệu ứng thuộc lớp `layer` ('front' | 'behind'). ctx đang ở tọa độ game. */
  render(ctx, layer = 'front') {
    if (this.instances.length === 0 || typeof ctx.drawImage !== 'function') return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (const instance of this.instances) {
      if (instance.layer !== layer) continue;
      const surface = this.paint(instance);
      if (!surface) continue;
      const { geometry } = instance;
      ctx.drawImage(
        surface.canvas,
        instance.x - geometry.ox * instance.scale,
        instance.y - geometry.oy * instance.scale,
        geometry.w * instance.scale,
        geometry.h * instance.scale,
      );
    }
    ctx.restore();
  }

  /** Dựng khung điểm ảnh hiện tại của hiệu ứng vào bề mặt canvas riêng; trả về bề mặt (null nếu không có DOM). */
  paint(instance) {
    if (!instance.surface) {
      instance.surface = this.acquire(instance.geometry.w, instance.geometry.h);
      if (!instance.surface) return null;
    }
    const { frame, fx, surface } = instance;
    clearFrame(frame);
    fx.draw(frame);
    composite(frame, surface.image.data, null);
    surface.ctx.putImageData(surface.image, 0, 0);
    return surface;
  }

  acquire(w, h) {
    const free = this.pool.get(`${w}x${h}`);
    if (free?.length) return free.pop();
    const surface = this.createSurface(w, h);
    if (surface) surface.key = `${w}x${h}`;
    return surface;
  }

  release(instance) {
    const { surface } = instance;
    if (!surface) return;
    instance.surface = null;
    const list = this.pool.get(surface.key) ?? [];
    if (list.length < 6) list.push(surface); // Giữ ít thôi để không tốn bộ nhớ
    this.pool.set(surface.key, list);
  }

  clear() {
    for (const instance of this.instances) this.release(instance);
    this.instances = [];
  }
}
