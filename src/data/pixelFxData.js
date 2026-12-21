// Danh mục hiệu ứng pixel art lấy từ thư viện pixelfx (src/vendor/pixelfx, giấy phép MIT).
// Chỉ là dữ liệu: PixelFxSystem đọc bảng này để phát hiệu ứng, EffectSystem đọc PIXEL_FX_EVENTS /
// PIXEL_FX_SKILLS để biết sự kiện nào gọi hiệu ứng nào. Muốn đổi hình một kỹ năng hay sự kiện: sửa bảng, không sửa code.
// Muốn thêm hiệu ứng mới: copy file từ repo pixelfx vào src/vendor/pixelfx/fx/<nhóm>/ (xem README ở đó), import ở đây.

import * as swordSlash from '../vendor/pixelfx/fx/melee/sword-slash.js';
import * as doubleSlash from '../vendor/pixelfx/fx/melee/double-slash.js';
import * as thrust from '../vendor/pixelfx/fx/melee/thrust.js';
import * as hitSpark from '../vendor/pixelfx/fx/impacts/hit-spark.js';
import * as critHit from '../vendor/pixelfx/fx/impacts/crit-hit.js';
import * as darkExplosion from '../vendor/pixelfx/fx/shadow/dark-explosion.js';
import * as groundSlam from '../vendor/pixelfx/fx/impacts/ground-slam.js';
import * as manaBurst from '../vendor/pixelfx/fx/arcane/mana-burst.js';
import * as spawnPortal from '../vendor/pixelfx/fx/spawn/spawn-portal.js';
import * as poof from '../vendor/pixelfx/fx/spawn/poof.js';

/** Một điểm ảnh pixelfx to bằng bấy nhiêu điểm ảnh của game (nhân vật 78 px ~ nhân vật mẫu 38 px của pixelfx). */
export const PIXEL_SCALE = 2;

/** Tia trúng đòn và khói địch gục nhỏ hơn cỡ chuẩn (người dùng yêu cầu 2026-12-20; chuẩn là PIXEL_SCALE = 2). */
// Vệt chém nằm gọn trong tầm tay nhân vật: thu nhỏ (scale) và dời ra trước mặt (forward, px game theo hướng nhìn)
const SLASH_LIGHT_SCALE = 1.5;
const SLASH_LIGHT_FORWARD = 16;
const SLASH_HEAVY_SCALE = 1.2;
const BOSS_DEATH_SCALE = 1.4; // vụ nổ bóng tối khi boss gục (nguyên cỡ pixelfx là 2)
const DASH_DUST_SCALE = 1.1; // bụi nhỏ ở điểm xuất phát và điểm dừng của Lướt
const HIT_SCALE = 1.25;
const DEATH_SCALE = 1.25;

/** Số hiệu ứng pixel sống cùng lúc tối đa; vượt thì bỏ cái cũ nhất (giữ game mượt trên máy yếu). */
export const MAX_PIXEL_FX = 24;

// Dải màu tối -> sáng theo tông bóng tím của game (thư viện tự co giãn nếu hiệu ứng cần số màu khác)
const SHADOW_RAMP = ['#14082e', '#2d1466', '#5b2fb8', '#8b5cf6', '#b99cff', '#e6d9ff', '#ffffff'];
const SHADOW_SPARKS = ['#ffffff', '#e6d9ff', '#b99cff', '#8b5cf6'];
const DUST_RAMP = ['#0c0718', '#1c1438', '#33265e', '#4d3a88', '#6f58b0', '#9d89d6', '#d8cdf5'];
const ASH_RAMP = ['#0c0718', '#171030', '#271a4d', '#3a2870', '#55409a', '#7d68c4', '#c9b8f2'];

/**
 * Mỗi mục: module (file pixelfx), options (ghi đè mặc định), layer ('front' = trước nhân vật,
 * 'behind' = dưới chân nhân vật), maxTilt (độ nghiêng tối đa theo hướng đánh, radian; 0 = chỉ lật trái/phải),
 * scale (điểm ảnh game cho mỗi điểm ảnh pixelfx; bỏ trống = PIXEL_SCALE; nhỏ hơn = hiệu ứng nhỏ lại, giữ nguyên hình).
 */
export const PIXEL_FX = {
  slash_light: { module: swordSlash, options: { palette: SHADOW_RAMP, sparks: SHADOW_SPARKS, radius: 28 }, layer: 'front', maxTilt: 0.4, scale: SLASH_LIGHT_SCALE, forward: SLASH_LIGHT_FORWARD },
  slash_heavy: { module: doubleSlash, options: { palette: SHADOW_RAMP, sparks: SHADOW_SPARKS }, layer: 'front', maxTilt: 0.4, scale: SLASH_HEAVY_SCALE },
  thrust: { module: thrust, options: { palette: SHADOW_RAMP, sparks: SHADOW_SPARKS, reach: 70 }, layer: 'front', maxTilt: 0.3 },
  hit_spark: { module: hitSpark, options: { palette: SHADOW_RAMP }, layer: 'front', aimOption: 'aim', heightOption: 'height', scale: HIT_SCALE },
  hit_spark_hurt: { module: hitSpark, options: {}, layer: 'front', aimOption: 'aim', heightOption: 'height', scale: HIT_SCALE },
  crit_hit: { module: critHit, options: {}, layer: 'front', aimOption: 'aim', heightOption: 'height', scale: HIT_SCALE },
  mana_burst: { module: manaBurst, options: {}, layer: 'front', maxTilt: 0 },
  summon_portal: { module: spawnPortal, options: {}, layer: 'behind', maxTilt: 0 },
  boss_death: { module: darkExplosion, options: {}, layer: 'front', maxTilt: 0, scale: BOSS_DEATH_SCALE },
  dash_dust: { module: poof, options: { palette: DUST_RAMP }, layer: 'behind', maxTilt: 0, scale: DASH_DUST_SCALE },
  death_puff: { module: poof, options: { palette: ASH_RAMP }, layer: 'front', maxTilt: 0, scale: DEATH_SCALE },
  ground_slam: { module: groundSlam, options: {}, layer: 'behind', maxTilt: 0 },
};

/** Sự kiện chiến đấu -> hiệu ứng. */
export const PIXEL_FX_EVENTS = {
  hit: 'hit_spark', // Phe ta đánh trúng địch
  crit: 'crit_hit', // Phe ta chí mạng
  hurt: 'hit_spark_hurt', // Người chơi / quân bóng bị đánh
  kill: 'death_puff', // Địch gục
  bossKill: 'boss_death', // Boss gục: vụ nổ bóng tối
  dash: 'dash_dust', // Bụi ở hai đầu quãng Lướt
  arise: 'summon_portal', // Arise thành công, ở chỗ xác bóng
  bossSlam: 'ground_slam', // Đòn đập diện rộng của boss
};

/**
 * Kỹ năng -> hiệu ứng. `replaces`: thay vệt vẽ bằng code (vòng cung / vệt lướt / vòng sóng) khi hiệu ứng pixel bật;
 * tắt hiệu ứng pixel trong Cài đặt thì vệt cũ tự trở lại.
 */
export const PIXEL_FX_SKILLS = {
  basic_attack: { fx: 'slash_light', replaces: true },
  slash: { fx: 'slash_heavy', replaces: true },
  shadow_strike: { fx: 'thrust', replaces: false },
  shadow_explosion: { fx: 'mana_burst', replaces: false },
};
