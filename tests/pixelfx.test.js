import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';

import { PixelFxSystem, frameGeometry, placementFor } from '../src/systems/PixelFxSystem.js';
import { EffectSystem } from '../src/systems/EffectSystem.js';
import { CombatSystem } from '../src/systems/CombatSystem.js';
import { SkillSystem } from '../src/systems/SkillSystem.js';
import { Player } from '../src/entities/Player.js';
import { Monster } from '../src/entities/Monster.js';
import { SKILLS } from '../src/data/skillData.js';
import { PIXEL_FX, PIXEL_FX_EVENTS, PIXEL_FX_SKILLS, PIXEL_SCALE, MAX_PIXEL_FX } from '../src/data/pixelFxData.js';
import { readSettings, writeSettings, resetSettingsCache, isPixelFxEnabled } from '../src/core/Settings.js';

// Bề mặt vẽ giả: đủ cho PixelFxSystem (không có DOM trong Node)
function fakeSurfaceFactory(created = []) {
  return (w, h) => {
    const surface = {
      canvas: { width: w, height: h },
      ctx: { putImageData: () => { surface.puts += 1; } },
      image: { data: new Uint8ClampedArray(w * h * 4) },
      puts: 0,
    };
    created.push(surface);
    return surface;
  };
}

function fakeCtx() {
  const calls = [];
  return {
    calls,
    save() {}, restore() {},
    drawImage: (...args) => calls.push(args),
  };
}

const system = (options = {}) => new PixelFxSystem({ enabled: () => true, rng: () => 0.5, createSurface: fakeSurfaceFactory(), ...options });

const opaquePixels = (surface) => {
  let n = 0;
  for (let i = 3; i < surface.image.data.length; i += 4) if (surface.image.data[i] > 0) n += 1;
  return n;
};

beforeEach(() => resetSettingsCache());

test('pixelfx: danh mục, sự kiện và kỹ năng trỏ đúng tới hiệu ứng / kỹ năng có thật', () => {
  for (const [id, entry] of Object.entries(PIXEL_FX)) {
    assert.ok(entry.module.meta?.size && entry.module.meta?.origin, `${id} thiếu meta size/origin`);
    assert.ok(['front', 'behind'].includes(entry.layer), `${id} layer không hợp lệ`);
  }
  for (const [event, id] of Object.entries(PIXEL_FX_EVENTS)) assert.ok(PIXEL_FX[id], `sự kiện ${event} trỏ tới hiệu ứng không có: ${id}`);
  for (const [skillId, mapping] of Object.entries(PIXEL_FX_SKILLS)) {
    assert.ok(SKILLS[skillId], `kỹ năng ${skillId} không có trong skillData`);
    assert.ok(PIXEL_FX[mapping.fx], `kỹ năng ${skillId} trỏ tới hiệu ứng không có: ${mapping.fx}`);
  }
});

test('pixelfx: mọi hiệu ứng trong danh mục chạy hết thời lượng, có điểm ảnh hiện ra và tự biến mất', () => {
  for (const [id, entry] of Object.entries(PIXEL_FX)) {
    const fx = system();
    const instance = fx.play(id, 200, 300, { dir: { x: -1, y: 0.3 }, height: 40 });
    assert.ok(instance, `${id} không phát được`);
    let maxPixels = 0;
    const duration = entry.module.meta.duration;
    for (let t = 0; t < duration + 0.5 && fx.count > 0; t += 1 / 30) {
      fx.update(1 / 30);
      if (fx.count > 0) maxPixels = Math.max(maxPixels, opaquePixels(fx.paint(fx.instances[0])));
    }
    assert.ok(maxPixels > 20, `${id} không vẽ ra điểm ảnh nào`);
    assert.equal(fx.count, 0, `${id} không tự kết thúc`);
  }
});

test('pixelfx: vẽ phóng đúng PIXEL_SCALE, đặt chân hiệu ứng tại vị trí yêu cầu', () => {
  const fx = system();
  const instance = fx.play('hit_spark', 400, 250);
  const ctx = fakeCtx();
  fx.update(0.05);
  fx.render(ctx, 'front');
  assert.equal(ctx.calls.length, 1);
  const [, dx, dy, dw, dh] = ctx.calls[0];
  const { geometry } = instance;
  const scale = PIXEL_FX.hit_spark.scale ?? PIXEL_SCALE;
  assert.equal(dw, geometry.w * scale);
  assert.equal(dh, geometry.h * scale);
  assert.equal(dx + geometry.ox * scale, 400);
  assert.equal(dy + geometry.oy * scale, 250);
  // Tia trúng đòn và khói địch gục nhỏ hơn cỡ chuẩn, các hiệu ứng khác giữ cỡ chuẩn
  for (const id of ['hit_spark', 'hit_spark_hurt', 'crit_hit', 'death_puff']) assert.ok(PIXEL_FX[id].scale < PIXEL_SCALE, id);
  // Vệt chém nằm gọn trong tầm tay: nhỏ hơn cỡ chuẩn
  for (const id of ['slash_light', 'slash_heavy']) assert.ok(PIXEL_FX[id].scale < PIXEL_SCALE, id);
  assert.equal(PIXEL_FX.mana_burst.scale ?? PIXEL_SCALE, PIXEL_SCALE);
});

test('pixelfx: vệt chém dời ra trước mặt theo hướng nhìn (phải và trái đối xứng)', () => {
  const fx = system();
  const forward = PIXEL_FX.slash_light.forward;
  assert.ok(forward > 0);
  const right = fx.play('slash_light', 400, 250, { dir: { x: 1, y: 0 } });
  const left = fx.play('slash_light', 400, 250, { dir: { x: -1, y: 0 } });
  assert.equal(right.x, 400 + forward);
  assert.equal(left.x, 400 - forward);
});

test('pixelfx: chỉ vẽ đúng lớp (trước / dưới chân nhân vật)', () => {
  const fx = system();
  fx.play('hit_spark', 100, 100);
  fx.play('summon_portal', 100, 100);
  const front = fakeCtx();
  const behind = fakeCtx();
  fx.render(front, 'front');
  fx.render(behind, 'behind');
  assert.equal(front.calls.length, 1);
  assert.equal(behind.calls.length, 1);
});

test('pixelfx: tắt trong Cài đặt thì không phát gì; bật lại thì phát', () => {
  const fx = new PixelFxSystem({ createSurface: fakeSurfaceFactory() });
  writeSettings({ pixelFx: false });
  assert.equal(fx.play('hit_spark', 10, 10), null);
  assert.equal(fx.count, 0);
  writeSettings({ pixelFx: true });
  assert.ok(fx.play('hit_spark', 10, 10));
});

test('pixelfx: giới hạn số hiệu ứng cùng lúc, bỏ cái cũ nhất; tái sử dụng bề mặt vẽ', () => {
  const created = [];
  const fx = system({ maxActive: 3, createSurface: fakeSurfaceFactory(created) });
  const first = fx.play('hit_spark', 1, 1);
  for (let i = 0; i < 5; i += 1) fx.play('hit_spark', 2 + i, 2);
  assert.equal(fx.count, 3);
  assert.ok(!fx.instances.includes(first));
  assert.ok(MAX_PIXEL_FX >= 8, 'giới hạn mặc định không nên quá thấp');

  // Hiệu ứng xong thì trả bề mặt về hồ để cái sau dùng lại
  const pooled = system({ createSurface: fakeSurfaceFactory(created) });
  created.length = 0;
  pooled.play('hit_spark', 0, 0);
  pooled.render(fakeCtx(), 'front');
  pooled.update(5);
  pooled.play('hit_spark', 0, 0);
  pooled.render(fakeCtx(), 'front');
  assert.equal(created.length, 1);
});

test('pixelfx: không có DOM thì cập nhật và vẽ không lỗi, chỉ bỏ qua phần vẽ', () => {
  const fx = new PixelFxSystem({ enabled: () => true, createSurface: () => null });
  fx.play('crit_hit', 50, 50, { dir: { x: 1, y: 0 } });
  const ctx = fakeCtx();
  fx.update(0.1);
  fx.render(ctx, 'front');
  assert.equal(ctx.calls.length, 0);
  fx.update(5);
  assert.equal(fx.count, 0);
});

test('pixelfx: hướng đánh -> lật trái/phải và nghiêng có giới hạn', () => {
  assert.deepEqual(placementFor(null, 0.4), { flip: false, angle: 0 });
  const right = placementFor({ x: 1, y: 0 }, 0.4);
  assert.equal(right.flip, false);
  assert.equal(right.angle, 0);
  const left = placementFor({ x: -1, y: 0 }, 0.4);
  assert.equal(left.flip, true);
  // Chéo xuống phải nghiêng xuống; chéo xuống trái nghiêng ngược dấu vì hình đã lật gương
  const down = Math.SQRT1_2;
  assert.ok(placementFor({ x: down, y: down }, 0.4).angle > 0);
  assert.ok(placementFor({ x: -down, y: down }, 0.4).angle < 0);
  assert.equal(placementFor({ x: 0.1, y: 0.99 }, 0.4).angle, 0.4); // kẹp ở mức tối đa
  assert.equal(placementFor({ x: 0.1, y: 0.99 }, 0).angle, 0); // maxTilt 0: chỉ lật
});

test('pixelfx: khung đủ rộng cho cả lật gương và xoay', () => {
  const meta = PIXEL_FX.slash_light.module.meta;
  const flat = frameGeometry(meta, false);
  const [w, h] = meta.size;
  const [ox, oy] = meta.origin;
  assert.ok(flat.ox >= Math.max(ox, w - ox), 'lật gương không được bị cắt');
  assert.ok(flat.oy >= oy && flat.h - flat.oy >= h - oy);
  const rotated = frameGeometry(meta, true);
  assert.equal(rotated.w, rotated.h);
  assert.ok(rotated.w >= flat.w);
});

test('EffectSystem.addHit: chọn tia thường / chí mạng / bị đánh, hướng từ kẻ đánh tới mục tiêu', () => {
  const effects = new EffectSystem({ enabled: () => true, createSurface: fakeSurfaceFactory() });
  const player = new Player(100, 200);
  const goblin = new Monster('goblin', 1, 160, 200);

  effects.addHit(goblin, { from: player });
  effects.addHit(goblin, { from: player, crit: true });
  effects.addHit(player, { from: goblin, hostile: true });
  assert.deepEqual(effects.pixel.instances.map((i) => i.id), [PIXEL_FX_EVENTS.hit, PIXEL_FX_EVENTS.crit, PIXEL_FX_EVENTS.hurt]);
  // Chân hiệu ứng ở bàn chân mục tiêu
  assert.equal(effects.pixel.instances[0].x, goblin.x);
  assert.equal(effects.pixel.instances[0].y, goblin.y + goblin.radius);
  // Kẻ đánh ở bên trái mục tiêu -> hiệu ứng hướng sang phải (không lật)
  assert.equal(effects.pixel.instances[0].fx.options.flip, false);
  assert.equal(effects.pixel.instances[2].fx.options.flip, true);

  // Không có kẻ đánh (nguồn khác như vùng nguy hiểm) vẫn phát, chỉ không có hướng
  effects.addHit(goblin, {});
  assert.equal(effects.pixel.count, 4);
});

test('EffectSystem.playSkill: kỹ năng thay vệt cũ khi bật, trả lại vệt cũ khi tắt', () => {
  let on = true;
  const effects = new EffectSystem({ enabled: () => on, createSurface: fakeSurfaceFactory() });
  const combat = new CombatSystem({ rng: () => 0.99 });
  const skills = new SkillSystem(combat, effects);
  const player = new Player(480, 240);
  const goblin = new Monster('goblin', 1, 530, 240);
  const context = { enemies: [goblin], bounds: { width: 960, height: 476 }, moveAxis: { x: 0, y: 0 } };

  assert.ok(skills.use(player, 'slash', context));
  assert.equal(effects.effects.filter((e) => e.type === 'arc').length, 0, 'có hiệu ứng pixel thì không vẽ vòng cung bằng code');
  assert.equal(effects.pixel.instances.at(-1).id, PIXEL_FX_SKILLS.slash.fx);

  on = false;
  skills.update(player, 10);
  assert.ok(skills.use(player, 'slash', context));
  assert.equal(effects.effects.filter((e) => e.type === 'arc').length, 1, 'tắt hiệu ứng pixel thì vòng cung cũ trở lại');
});

test('EffectSystem: kỹ năng không thay vệt cũ (Bùng nổ bóng) vẫn giữ vòng sóng chỉ tầm đánh', () => {
  const effects = new EffectSystem({ enabled: () => true, createSurface: fakeSurfaceFactory() });
  const skills = new SkillSystem(new CombatSystem({ rng: () => 0.99 }), effects);
  const player = new Player(480, 240);
  assert.ok(skills.use(player, 'shadow_explosion', { enemies: [], bounds: { width: 960, height: 476 }, moveAxis: { x: 0, y: 0 } }));
  assert.equal(effects.effects.filter((e) => e.type === 'ring').length, 1);
  assert.equal(effects.pixel.instances.at(-1).id, PIXEL_FX_SKILLS.shadow_explosion.fx);
});

test('EffectSystem: clear dọn cả hiệu ứng pixel; cổng Arise và sóng đất nằm lớp dưới', () => {
  const effects = new EffectSystem({ enabled: () => true, createSurface: fakeSurfaceFactory() });
  effects.addSummon(300, 300);
  effects.addBossSlam(500, 300, 140);
  effects.addDeath(new Monster('goblin', 1, 100, 100));
  assert.equal(effects.pixel.instances.filter((i) => i.layer === 'behind').length, 2);
  const behind = fakeCtx();
  effects.renderBehind(behind);
  assert.equal(behind.calls.length, 2);
  // Tầm sóng đất theo bán kính đòn đánh của boss (đổi ra điểm ảnh pixelfx, có kẹp)
  assert.equal(effects.pixel.instances.find((i) => i.id === PIXEL_FX_EVENTS.bossSlam).fx.options.reach, 70);
  effects.clear();
  assert.equal(effects.pixel.count, 0);
});

test('Settings: pixelFx mặc định bật, lưu và đọc lại được, dữ liệu hỏng thì dùng mặc định', () => {
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  try {
    resetSettingsCache();
    assert.equal(isPixelFxEnabled(), true);
    writeSettings({ ...readSettings(), pixelFx: false });
    resetSettingsCache();
    assert.equal(isPixelFxEnabled(), false);
    assert.equal(readSettings().effects, true); // Thiết lập cũ không bị mất

    store.set('shadow-tower-settings', '{hỏng');
    resetSettingsCache();
    assert.equal(isPixelFxEnabled(), true);
  } finally {
    delete globalThis.localStorage;
    resetSettingsCache();
  }
});

test('pixelfx: bản sao thư viện đi kèm giấy phép MIT và ghi chú nguồn', () => {
  for (const file of ['LICENSE', 'NOTICE.md', 'README.md']) {
    assert.ok(existsSync(new URL(`../src/vendor/pixelfx/${file}`, import.meta.url)), `thiếu ${file}`);
  }
});

test('EffectSystem: boss gục dùng vụ nổ bóng tối, quái thường dùng khói; Lướt thả bụi hai đầu', () => {
  const effects = new EffectSystem({ pixel: { createSurface: fakeSurfaceFactory() } });
  const ids = () => effects.pixel.instances.map((i) => i.id);
  effects.addDeath({ x: 10, y: 10, radius: 10, isBoss: true });
  effects.addDeath({ x: 20, y: 10, radius: 10 });
  assert.deepEqual(ids(), ['boss_death', 'death_puff']);
  effects.pixel.clear();
  effects.addDashDust({ x: 0, y: 0, radius: 10 }, { x: 100, y: 0, radius: 10 });
  assert.deepEqual(ids(), ['dash_dust', 'dash_dust']);
});

