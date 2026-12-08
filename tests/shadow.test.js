import { test } from 'node:test';
import assert from 'node:assert/strict';

import { ShadowSystem } from '../src/systems/ShadowSystem.js';
import { ShadowAISystem } from '../src/systems/ShadowAISystem.js';
import { EnemyAISystem } from '../src/systems/EnemyAISystem.js';
import { CombatSystem } from '../src/systems/CombatSystem.js';
import { SkillSystem } from '../src/systems/SkillSystem.js';
import { EffectSystem } from '../src/systems/EffectSystem.js';
import { ShadowSoldier } from '../src/entities/ShadowSoldier.js';
import { Monster } from '../src/entities/Monster.js';
import { Player } from '../src/entities/Player.js';
import {
  MAX_SHADOW_STORAGE, SQUAD_RULES, SHADOW_SOURCES, SHADOW_ROLES, SHADOW_RANKS,
} from '../src/data/shadowData.js';
import { MONSTERS } from '../src/data/monsterData.js';
import { BOSSES } from '../src/data/bossData.js';

const DT = 1 / 60;
const BOUNDS = { width: 960, height: 476 };

const GOBLIN = { sourceId: 'goblin', name: 'Goblin', maxHp: 36, atk: 12, def: 1 };

function makeSoldier(shadows, corpse, x, y) {
  const record = shadows.recruit(corpse);
  return new ShadowSoldier(shadows.getCombatStats(record), x, y);
}

// ---- Dữ liệu ----

test('Dữ liệu: mọi nguồn Arise có vai trò, cấp bậc hợp lệ và trỏ tới quái / boss có thật', () => {
  for (const [id, source] of Object.entries(SHADOW_SOURCES)) {
    assert.ok(SHADOW_ROLES[source.role], `${id}: vai trò`);
    assert.ok(SHADOW_RANKS[source.rank], `${id}: cấp bậc`);
    assert.ok(MONSTERS[id] || BOSSES[id], `${id}: không có trong monsterData/bossData`);
    assert.ok(source.ariseChance > 0 && source.ariseChance <= 1, `${id}: tỉ lệ`);
  }
  // Đủ bốn vai trò theo thiết kế
  assert.deepEqual(Object.keys(SHADOW_ROLES).sort(), ['assassin', 'damage_dealer', 'mage', 'tank']);
  // Mỗi cấp bậc thuộc đúng một nhóm của mỗi đội hình; kho đủ chứa đội lớn nhất
  for (const [key, rule] of Object.entries(SQUAD_RULES)) {
    const ranks = rule.groups.flatMap((group) => group.ranks);
    assert.deepEqual([...ranks].sort(), Object.keys(SHADOW_RANKS).sort(), key);
    const max = rule.groups.reduce((sum, group) => sum + group.unlockLevels.length, 0);
    assert.ok(MAX_SHADOW_STORAGE > max, `${key}: kho lớn hơn đội hình`);
  }
});

// ---- ShadowSystem ----

test('recruit: chỉ số = gốc x vai trò x cấp bậc x SHADOW_POWER, ghi đúng tên, bắt đầu cấp 1', () => {
  const shadows = new ShadowSystem();
  const record = shadows.recruit(GOBLIN);
  assert.equal(record.name, 'Bóng Goblin');
  assert.equal(record.level, 1);
  // damage_dealer (hp 1, atk 1.2, def 1), soldier (x1), power 0.7
  assert.deepEqual(record.base, { maxHp: 25, atk: 10, def: 1 });
  assert.equal(shadows.size, 1);
});

test('kho đầy thì không thu nạp thêm; loại quái lạ bị từ chối', () => {
  const shadows = new ShadowSystem({ storageSize: 3 });
  for (let i = 0; i < 3; i += 1) assert.ok(shadows.recruit(GOBLIN));
  assert.equal(shadows.hasRoom, false);
  assert.equal(shadows.recruit(GOBLIN), null);
  assert.equal(shadows.size, 3);

  const other = new ShadowSystem();
  assert.equal(other.recruit({ ...GOBLIN, sourceId: 'khong_ton_tai' }), null);
  assert.equal(other.canArise('khong_ton_tai'), false);
  assert.equal(other.canArise('toString'), false); // không bị lọt qua prototype
});

test('rollArise: thành công khi xúc xắc nhỏ hơn tỉ lệ, loại lạ không bao giờ thành công', () => {
  const chance = SHADOW_SOURCES.goblin.ariseChance;
  assert.equal(new ShadowSystem({ rng: () => chance - 0.001 }).rollArise('goblin'), true);
  assert.equal(new ShadowSystem({ rng: () => chance }).rollArise('goblin'), false);
  assert.equal(new ShadowSystem({ rng: () => 0 }).rollArise('khong_ton_tai'), false);
  // Quái càng mạnh càng khó thu phục
  assert.ok(SHADOW_SOURCES.orc_warlord.ariseChance < SHADOW_SOURCES.goblin.ariseChance);
});

test('getCombatStats: tăng theo cấp, vai trò quyết định tầm đánh; chỉ pháp sư đánh xa', () => {
  const shadows = new ShadowSystem();
  const record = shadows.recruit(GOBLIN);
  const lv1 = shadows.getCombatStats(record);
  record.level = 3;
  const lv3 = shadows.getCombatStats(record);
  assert.equal(lv1.maxHp, 25);
  assert.equal(lv3.maxHp, Math.round(25 * 1.16));
  assert.ok(lv3.atk > lv1.atk);
  assert.equal(lv1.ranged, false);

  const mage = shadows.getCombatStats(shadows.recruit({ ...GOBLIN, sourceId: 'skeleton', name: 'Bộ xương' }));
  assert.equal(mage.ranged, true);
  assert.ok(mage.attackRange > lv1.attackRange * 5);
  assert.equal(mage.roleName, 'Pháp sư');
});

test('levelUpAfterVictory: mỗi trận thắng +1 cấp nhưng không vượt cấp chủ nhân', () => {
  const shadows = new ShadowSystem();
  shadows.recruit(GOBLIN);
  shadows.recruit(GOBLIN);
  assert.equal(shadows.levelUpAfterVictory(1).length, 0); // chủ nhân cấp 1: chưa lên
  assert.equal(shadows.levelUpAfterVictory(2).length, 2);
  assert.equal(shadows.army[0].level, 2);
  assert.equal(shadows.levelUpAfterVictory(2).length, 0); // đã chạm trần
  const result = shadows.levelUpAfterVictory(5);
  assert.deepEqual(result.map((x) => x.level), [3, 3]);
});

test('dismiss: giải tán đúng quân bóng, mở lại chỗ trong đội', () => {
  const shadows = new ShadowSystem();
  const a = shadows.recruit(GOBLIN);
  shadows.recruit(GOBLIN);
  shadows.recruit(GOBLIN);
  assert.equal(shadows.dismiss(a.id), true);
  assert.equal(shadows.dismiss(a.id), false);
  assert.equal(shadows.size, 2);
  assert.equal(shadows.squad.length, 2);
  assert.equal(shadows.hasRoom, true);
  const again = shadows.recruit(GOBLIN);
  assert.notEqual(again.id, a.id, 'id không được dùng lại');
});

test('toData/fromData: khứ hồi giữ nguyên, là JSON thuần', () => {
  const shadows = new ShadowSystem();
  shadows.recruit(GOBLIN);
  shadows.recruit({ sourceId: 'orc', name: 'Orc', maxHp: 110, atk: 24, def: 5 });
  shadows.levelUpAfterVictory(4);
  const data = shadows.toData();
  assert.deepEqual(data, JSON.parse(JSON.stringify(data)));
  const loaded = ShadowSystem.fromData(data);
  assert.deepEqual(loaded.toData(), data);
  // Quân bóng thu nạp sau khi tải không được trùng id với quân đã có
  const added = loaded.recruit(GOBLIN);
  assert.equal(new Set(loaded.army.map((r) => r.id)).size, 3);
  assert.equal(added.id, 'shadow-3');
});

test('fromData: làm sạch dữ liệu sai, cắt theo sức chứa, ném lỗi khi không phải object', () => {
  const loaded = ShadowSystem.fromData({
    army: [
      { id: 'x', sourceId: 'orc', name: 'Bóng Orc', level: -4, base: { maxHp: -5, atk: 'abc', def: 1e99 } },
      { sourceId: 'khong_ton_tai', level: 3, base: { maxHp: 10, atk: 10, def: 10 } },
      null,
      'rac',
      { sourceId: 'wolf', level: 2, base: null },
      { sourceId: 'goblin', name: 123, level: 1, base: { maxHp: 20, atk: 5, def: 0 } },
      { sourceId: 'goblin', level: 1, base: { maxHp: 20, atk: 5, def: 0 } }, // vượt sức chứa
    ],
  }, { storageSize: 3 });
  assert.equal(loaded.size, 3);
  assert.deepEqual(loaded.army.map((r) => r.sourceId), ['orc', 'wolf', 'goblin']);
  assert.deepEqual(loaded.army[0].base, { maxHp: 1, atk: 1, def: 1_000_000 });
  assert.equal(loaded.army[0].level, 1);
  assert.deepEqual(loaded.army[1].base, { maxHp: 1, atk: 1, def: 0 });
  assert.equal(loaded.army[2].name, 'Bóng Goblin');
  assert.equal(new Set(loaded.army.map((r) => r.id)).size, 3, 'id không trùng');

  assert.equal(ShadowSystem.fromData({}).size, 0);
  assert.equal(ShadowSystem.fromData({ army: 'x' }).size, 0);
  assert.throws(() => ShadowSystem.fromData(null));
  assert.throws(() => ShadowSystem.fromData('x'));
});

// ---- Skill Arise (SkillSystem) ----

function makeSkillEnv() {
  const combat = new CombatSystem();
  const skills = new SkillSystem(combat, new EffectSystem());
  const player = new Player(100, 100, {});
  player.mp = 50;
  return { skills, player };
}

test('Arise: không có xác trong tầm thì không tốn MP, không bị cooldown', () => {
  const { skills, player } = makeSkillEnv();
  const far = { x: 400, y: 100, consumed: false };
  assert.equal(skills.use(player, 'arise', { corpses: [far], onArise: () => true }), false);
  assert.equal(skills.use(player, 'arise', { corpses: [], onArise: () => true }), false);
  assert.equal(player.mp, 50);
  assert.equal(skills.getCooldownRatio(player, 'arise'), 0);
});

test('Arise: bỏ qua xác đã dùng, chọn xác gần nhất trong tầm, tốn MP và có cooldown', () => {
  const { skills, player } = makeSkillEnv();
  const used = { x: 105, y: 100, consumed: true };
  const near = { x: 150, y: 100, consumed: false };
  const farther = { x: 210, y: 100, consumed: false };
  let picked = null;
  const ok = skills.use(player, 'arise', { corpses: [used, farther, near], onArise: (c) => { picked = c; return true; } });
  assert.equal(ok, true);
  assert.equal(picked, near);
  assert.equal(player.mp, 25);
  assert.ok(skills.getCooldownRatio(player, 'arise') > 0);
  assert.equal(skills.use(player, 'arise', { corpses: [farther], onArise: () => true }), false, 'đang cooldown');
});

test('Arise: bị từ chối (đội đầy) thì không tốn MP; thiếu MP thì không dùng được', () => {
  const { skills, player } = makeSkillEnv();
  const corpse = { x: 120, y: 100, consumed: false };
  assert.equal(skills.use(player, 'arise', { corpses: [corpse], onArise: () => false }), false);
  assert.equal(player.mp, 50);
  assert.equal(skills.getCooldownRatio(player, 'arise'), 0);

  player.mp = 24;
  assert.equal(skills.canUse(player, 'arise'), false);
  assert.equal(skills.use(player, 'arise', { corpses: [corpse], onArise: () => true }), false);
});

test('Arise: thiếu callback onArise thì không làm gì', () => {
  const { skills, player } = makeSkillEnv();
  assert.equal(skills.use(player, 'arise', { corpses: [{ x: 110, y: 100, consumed: false }] }), false);
  assert.equal(player.mp, 50);
});

// ---- ShadowAISystem ----

function makeAI() {
  const events = [];
  const combat = new CombatSystem({ rng: () => 1, onEvent: (e) => events.push(e) });
  const attacks = [];
  const ai = new ShadowAISystem(combat, { onAttack: (shadow, target) => attacks.push({ shadow, target }) });
  return { ai, combat, events, attacks };
}

test('ShadowAI: lao tới quái gần nhất và đánh, gọi onAttack', () => {
  const { ai, attacks } = makeAI();
  const shadows = new ShadowSystem();
  const soldier = makeSoldier(shadows, GOBLIN, 200, 200);
  const player = new Player(100, 400, {});
  const near = new Monster('skeleton', 1, 300, 200);
  const far = new Monster('goblin', 1, 800, 400);
  near.hitInvincibility = 0;
  const startDist = Math.hypot(near.x - soldier.x, near.y - soldier.y);

  for (let t = 0; t < 3; t += DT) ai.update([soldier], [far, near], player, DT, BOUNDS);

  assert.ok(near.hp < near.maxHp, 'đã đánh trúng con gần nhất');
  assert.equal(far.hp, far.maxHp);
  assert.ok(attacks.length >= 1);
  assert.equal(attacks[0].target, near);
  assert.ok(Math.hypot(near.x - soldier.x, near.y - soldier.y) < startDist);
});

test('ShadowAI: pháp sư đánh từ xa không cần áp sát, và lùi lại khi bị áp sát', () => {
  const { ai, attacks } = makeAI();
  const shadows = new ShadowSystem();
  const mage = makeSoldier(shadows, { ...GOBLIN, sourceId: 'skeleton', name: 'Bộ xương' }, 200, 200);
  const player = new Player(100, 400, {});
  const target = new Monster('orc', 1, 350, 200); // cách 150, trong tầm bắn
  target.speed = 0; // Đứng yên để đo
  ai.update([mage], [target], player, DT, BOUNDS);
  assert.equal(attacks.length, 1, 'bắn ngay từ xa');
  assert.equal(mage.x, 200, 'không tiến lên');

  // Địch áp sát: pháp sư phải lùi ra xa
  const close = new Monster('orc', 1, mage.x + 30, mage.y);
  close.speed = 0;
  const before = Math.hypot(close.x - mage.x, close.y - mage.y);
  for (let i = 0; i < 20; i += 1) ai.update([mage], [close], player, DT, BOUNDS);
  assert.ok(Math.hypot(close.x - mage.x, close.y - mage.y) > before);
});

test('ShadowAI: hết quái thì về đứng cạnh người chơi, mỗi quân bóng một vị trí', () => {
  const { ai } = makeAI();
  const shadows = new ShadowSystem();
  const a = makeSoldier(shadows, GOBLIN, 800, 100);
  const b = makeSoldier(shadows, GOBLIN, 800, 100);
  const player = new Player(300, 250, {});
  for (let t = 0; t < 6; t += DT) ai.update([a, b], [], player, DT, BOUNDS);
  for (const s of [a, b]) assert.ok(Math.hypot(s.x - player.x, s.y - player.y) < 110);
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 10, 'không chồng lên nhau');
  assert.equal(a.state, 'follow');
});

test('ShadowAI: quân bóng đã gục không hành động; không đánh quái đã chết', () => {
  const { ai, attacks } = makeAI();
  const shadows = new ShadowSystem();
  const dead = makeSoldier(shadows, GOBLIN, 200, 200);
  dead.hp = 0;
  dead.die();
  const monster = new Monster('goblin', 1, 210, 200);
  const player = new Player(100, 400, {});
  ai.update([dead], [monster], player, DT, BOUNDS);
  assert.equal(attacks.length, 0);

  const alive = makeSoldier(shadows, GOBLIN, 200, 200);
  monster.hp = 0;
  monster.die();
  ai.update([alive], [monster], player, DT, BOUNDS);
  assert.equal(attacks.length, 0);
});

test('ShadowSoldier: gục thì mờ dần rồi removable', () => {
  const shadows = new ShadowSystem();
  const soldier = makeSoldier(shadows, GOBLIN, 100, 100);
  assert.equal(soldier.isAlly, true);
  assert.equal(soldier.removable, false);
  soldier.hp = 0;
  soldier.die();
  assert.equal(soldier.removable, false);
  for (let t = 0; t < 1; t += DT) soldier.update(DT, BOUNDS);
  assert.equal(soldier.removable, true);
});

// ---- Quái nhắm quân bóng ----

function makeEnemyAI() {
  return new EnemyAISystem(new CombatSystem({ rng: () => 1 }));
}

test('EnemyAI: quái nhắm quân bóng gần hơn người chơi', () => {
  const ai = makeEnemyAI();
  const shadows = new ShadowSystem();
  const soldier = makeSoldier(shadows, GOBLIN, 100, 100);
  const player = new Player(800, 400, {});
  const monster = new Monster('goblin', 1, 140, 100);
  monster.state = 'chase';

  for (let t = 0; t < 3; t += DT) ai.update([monster], player, DT, BOUNDS, [soldier]);
  assert.ok(soldier.hp < soldier.maxHp, 'quân bóng bị đánh');
  assert.equal(player.hp, player.maxHp, 'người chơi ở xa không bị đánh');
});

test('EnemyAI: bỏ qua quân bóng đã gục; người chơi gục thì quái đánh quân bóng còn sống', () => {
  const ai = makeEnemyAI();
  const shadows = new ShadowSystem();
  const deadSoldier = makeSoldier(shadows, GOBLIN, 150, 100);
  deadSoldier.hp = 0;
  deadSoldier.die();
  const player = new Player(160, 100, {});
  const monster = new Monster('goblin', 1, 140, 100);
  monster.state = 'chase';
  for (let t = 0; t < 2; t += DT) ai.update([monster], player, DT, BOUNDS, [deadSoldier]);
  assert.ok(player.hp < player.maxHp, 'chọn người chơi khi quân bóng đã gục');

  const aliveSoldier = makeSoldier(shadows, GOBLIN, 150, 100);
  const deadPlayer = new Player(160, 100, {});
  deadPlayer.hp = 0;
  const monster2 = new Monster('goblin', 1, 140, 100);
  monster2.state = 'chase';
  for (let t = 0; t < 2; t += DT) ai.update([monster2], deadPlayer, DT, BOUNDS, [aliveSoldier]);
  assert.ok(aliveSoldier.hp < aliveSoldier.maxHp);
});

test('EnemyAI: không còn ai để đánh thì quái đang đuổi quay về idle', () => {
  const ai = makeEnemyAI();
  const deadPlayer = new Player(160, 100, {});
  deadPlayer.hp = 0;
  const monster = new Monster('goblin', 1, 300, 100);
  monster.state = 'chase';
  ai.update([monster], deadPlayer, DT, BOUNDS, []);
  assert.equal(monster.state, 'idle');
});

test('EnemyAI: đòn đã gồng nhắm vào ai thì trúng người đó, kể cả khi có mục tiêu gần hơn xuất hiện sau', () => {
  const ai = makeEnemyAI();
  const shadows = new ShadowSystem();
  const player = new Player(140, 100, {});
  const monster = new Monster('goblin', 1, 120, 100);
  monster.state = 'chase';
  ai.update([monster], player, DT, BOUNDS, []); // bắt đầu gồng nhắm vào người chơi
  assert.equal(monster.state, 'attack');
  const soldier = makeSoldier(shadows, GOBLIN, 125, 100); // đứng sát hơn
  for (let t = 0; t < 1; t += DT) ai.update([monster], player, DT, BOUNDS, [soldier]);
  assert.ok(player.hp < player.maxHp);
  assert.equal(soldier.hp, soldier.maxHp);
});
