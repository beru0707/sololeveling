import { test } from 'node:test';
import assert from 'node:assert/strict';

import { STATUSES, REACTIONS, STATUS_RULES } from '../src/data/statusData.js';
import { SKILLS } from '../src/data/skillData.js';
import { MONSTERS } from '../src/data/monsterData.js';
import { BOSSES } from '../src/data/bossData.js';
import { CombatSystem } from '../src/systems/CombatSystem.js';
import { SkillSystem } from '../src/systems/SkillSystem.js';
import { EnemyAISystem } from '../src/systems/EnemyAISystem.js';
import { Monster } from '../src/entities/Monster.js';
import { Boss } from '../src/entities/Boss.js';
import { Player } from '../src/entities/Player.js';
import { renderStatusIcons } from '../src/ui/statusIcons.js';

const BOUNDS = { width: 960, height: 540 };
const noEffects = new Proxy({}, { get: () => () => false });

function setup() {
  const events = [];
  const combat = new CombatSystem({ rng: () => 0, onEvent: (e) => events.push(e) });
  const player = new Player(200, 300, { atk: 40, def: 0, crit: 0, maxHp: 500 });
  const monster = new Monster('orc', 1, 260, 300);
  return { combat, events, player, monster };
}

test('Dữ liệu trạng thái: mọi inflicts và phản ứng trỏ tới trạng thái có thật', () => {
  const lists = [
    ...Object.values(SKILLS).map((s) => [s.id, s.inflicts]),
    ...Object.values(MONSTERS).map((m) => [m.id, m.inflicts]),
    ...Object.values(BOSSES).flatMap((b) => Object.values(b.patterns).map((p) => [`${b.id}.${p.id}`, p.inflicts])),
  ];
  let count = 0;
  for (const [owner, inflicts] of lists) {
    for (const entry of inflicts ?? []) {
      count += 1;
      assert.ok(STATUSES[entry.status], `${owner}: trạng thái lạ ${entry.status}`);
      assert.ok((entry.chance ?? 1) > 0 && (entry.chance ?? 1) <= 1, `${owner}: chance`);
    }
  }
  assert.ok(count >= 8);
  for (const rule of REACTIONS) {
    assert.ok(STATUSES[rule.has] && STATUSES[rule.applied], rule.id);
  }
});

test('Đòn có inflicts gây trạng thái sau khi trúng; chance 0 thì không', () => {
  const { combat, player, monster } = setup();
  combat.dealDamage(player, monster, { multiplier: 1, inflicts: [{ status: 'slow', duration: 2 }] });
  assert.ok(combat.status.has(monster, 'slow'));

  const other = new Monster('goblin', 1, 300, 300);
  const never = new CombatSystem({ rng: () => 0.99 });
  never.dealDamage(player, other, { inflicts: [{ status: 'slow', chance: 0.3 }] });
  assert.equal(never.status.has(other, 'slow'), false);
});

test('Đòn kết liễu không gây trạng thái lên xác', () => {
  const { combat, player } = setup();
  const weak = new Monster('goblin', 1, 260, 300);
  weak.hp = 1;
  combat.dealDamage(player, weak, { inflicts: [{ status: 'burn' }] });
  assert.ok(weak.isDead);
  assert.equal(combat.status.has(weak, 'burn'), false);
});

test('Bỏng gây sát thương theo nhịp, tính theo ATK của nguồn, và gây sự kiện có status', () => {
  const { combat, events, player, monster } = setup();
  combat.status.apply(monster, 'burn', { source: player });
  const hp = monster.hp;
  const { interval, atkRatio } = STATUSES.burn.dot;
  combat.status.update([monster], interval + 0.01);
  assert.equal(hp - monster.hp, Math.round(player.atk * atkRatio));
  const tick = events.at(-1);
  assert.equal(tick.status, 'burn');
  assert.equal(tick.attacker, player);
  assert.equal(tick.crit, false);
});

test('Bỏng hết hạn đúng thời gian và có thể kết liễu (sự kiện kill)', () => {
  const { combat, events, player, monster } = setup();
  combat.status.apply(monster, 'burn', { source: player, duration: 1 });
  monster.hp = 3;
  combat.status.update([monster], 0.6);
  assert.ok(monster.isDead);
  assert.equal(events.at(-1).type, 'kill');
  assert.equal(monster.statuses.size, 0, 'xác không giữ trạng thái');

  const fresh = new Monster('orc', 1, 300, 300);
  combat.status.apply(fresh, 'slow', { source: player, duration: 1 });
  combat.status.update([fresh], 1.05);
  assert.equal(fresh.statuses.size, 0);
  assert.equal(fresh.statusSpeed, 1);
});

test('Gây lại trạng thái chỉ làm mới thời gian, không cộng dồn', () => {
  const { combat, player, monster } = setup();
  combat.status.apply(monster, 'poison', { source: player, duration: 2 });
  combat.status.update([monster], 1);
  combat.status.apply(monster, 'poison', { source: player, duration: 2 });
  assert.equal(monster.statuses.size, 1);
  assert.equal(monster.statuses.get('poison').time, 2);
});

test('Làm chậm giảm tốc độ di chuyển của quái và người chơi', () => {
  const { combat, player, monster } = setup();
  const ai = new EnemyAISystem(combat);
  monster.state = 'chase';
  const far = new Player(700, 300, {});
  ai.think(monster, far, 0.5, BOUNDS);
  const normal = monster.x - 260;

  const slowed = new Monster('orc', 1, 260, 300);
  slowed.state = 'chase';
  combat.status.apply(slowed, 'slow', { source: player });
  combat.status.update([slowed], 0.016);
  ai.think(slowed, far, 0.5, BOUNDS);
  assert.ok(Math.abs((slowed.x - 260) - normal * STATUSES.slow.speedMultiplier) < 1e-6);

  const hero = new Player(200, 300, {});
  combat.status.apply(hero, 'slow', { source: monster });
  combat.status.update([hero], 0.016);
  hero.update(1, { x: 1, y: 0 }, false, BOUNDS);
  assert.ok(Math.abs(hero.x - (200 + hero.stats.spd * STATUSES.slow.speedMultiplier)) < 1e-6);
});

test('Choáng: quái đứng yên và hết gồng đòn, người chơi không đi, né hay dùng kỹ năng', () => {
  const { combat, player, monster } = setup();
  const ai = new EnemyAISystem(combat);
  monster.state = 'attack';
  monster.attackPhase = 'windup';
  monster.stateTimer = 0.4;
  combat.status.apply(monster, 'stun', { source: player });
  assert.equal(monster.state, 'chase', 'ngắt đòn đang gồng');
  combat.status.update([monster], 0.016);
  const x = monster.x;
  ai.think(monster, new Player(700, 300, {}), 0.5, BOUNDS);
  assert.equal(monster.x, x);

  const hero = new Player(200, 300, {});
  combat.status.apply(hero, 'stun', { source: monster });
  combat.status.update([hero], 0.016);
  hero.update(1, { x: 1, y: 0 }, true, BOUNDS);
  assert.equal(hero.x, 200);
  assert.equal(hero.isDodging, false);
  assert.equal(new SkillSystem(combat, noEffects).canUse(hero, 'basic_attack'), false);

  combat.status.update([hero], 1);
  assert.equal(hero.stunned, false);
  assert.equal(new SkillSystem(combat, noEffects).canUse(hero, 'basic_attack'), true);
});

test('Dấu bóng tăng sát thương nhận vào', () => {
  const { combat, player } = setup();
  const a = new Monster('orc', 1, 260, 300);
  const b = new Monster('orc', 1, 260, 300);
  combat.status.apply(b, 'mark', { source: player });
  const plain = combat.dealDamage(player, a, {}).damage;
  const marked = combat.dealDamage(player, b, {}).damage;
  assert.equal(marked, Math.round(plain * STATUSES.mark.damageTakenMultiplier));
});

test('Phản ứng Bóng vỡ: choáng lên mục tiêu có Dấu bóng tiêu hao dấu và nổ thêm', () => {
  const { combat, events, player, monster } = setup();
  const reactions = [];
  combat.status.onReaction = (r) => reactions.push(r);
  combat.status.apply(monster, 'mark', { source: player });
  const hp = monster.hp;
  const result = combat.status.apply(monster, 'stun', { source: player });
  assert.equal(result.reaction, 'shadow_shatter');
  assert.equal(combat.status.has(monster, 'mark'), false);
  assert.ok(combat.status.has(monster, 'stun'));
  assert.ok(monster.hp < hp);
  assert.equal(reactions.length, 1);
  assert.equal(events.at(-1).status, 'shadow_shatter');

  // Không có Dấu bóng thì không phản ứng
  const clean = new Monster('orc', 1, 300, 300);
  assert.equal(combat.status.apply(clean, 'stun', { source: player }).reaction, null);
});

test('Boss chịu trạng thái ngắn hơn; quái miễn nhiễm thì không dính', () => {
  const { combat, player } = setup();
  const boss = new Boss('frost_bear', 400, 120, {}, null);
  combat.status.apply(boss, 'stun', { source: player });
  assert.ok(Math.abs(boss.statuses.get('stun').time - STATUSES.stun.duration * STATUS_RULES.bossDurationScale) < 1e-9);

  const skeleton = new Monster('skeleton', 1, 260, 300);
  const result = combat.status.apply(skeleton, 'poison', { source: player });
  assert.equal(result.applied, false);
  assert.equal(skeleton.statuses.size, 0);
});

test('Chiêu boss gây trạng thái lên người chơi', () => {
  const { combat } = setup();
  const boss = new Boss('frost_bear', 400, 120, {}, null);
  const hero = new Player(400, 150, {});
  combat.dealDamage(boss, hero, { multiplier: 1.4, inflicts: BOSSES.frost_bear.patterns.frost_slam.inflicts });
  assert.ok(combat.status.has(hero, 'slow'));
});

test('Vẽ biểu tượng trạng thái không lỗi và chỉ vẽ khi có trạng thái', () => {
  const { combat, player, monster } = setup();
  const calls = [];
  const ctx = new Proxy({}, { get: (_t, prop) => (...a) => { calls.push(prop); }, set: () => true });
  renderStatusIcons(ctx, monster);
  assert.equal(calls.length, 0);
  combat.status.apply(monster, 'burn', { source: player });
  combat.status.apply(monster, 'slow', { source: player });
  renderStatusIcons(ctx, monster);
  assert.ok(calls.filter((c) => c === 'arc').length >= 4);
});
