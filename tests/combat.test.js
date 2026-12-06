import { test } from 'node:test';
import assert from 'node:assert/strict';

import { CombatSystem } from '../src/systems/CombatSystem.js';
import { Player } from '../src/entities/Player.js';
import { Monster } from '../src/entities/Monster.js';
import { createMonsterStats, MONSTERS } from '../src/data/monsterData.js';
import { pointInArc, distanceToSegment } from '../src/utils/CollisionUtils.js';

const NO_CRIT = () => 0.99;
const ALWAYS_CRIT = () => 0;

test('calculateDamage: ATK - DEF×0.5, tối thiểu 1, chí mạng ×2, có hệ số kỹ năng', () => {
  assert.equal(CombatSystem.calculateDamage(10, 3), 9); // 8.5 làm tròn
  assert.equal(CombatSystem.calculateDamage(10, 100), 1);
  assert.equal(CombatSystem.calculateDamage(10, 0, 1, true), 20);
  assert.equal(CombatSystem.calculateDamage(10, 1, 1.7), 16); // 9.5 × 1.7 = 16.15
});

test('dealDamage: trừ HP, bất tử sau khi trúng, đẩy lùi ra xa người đánh', () => {
  const events = [];
  const combat = new CombatSystem({ rng: NO_CRIT, onEvent: (e) => events.push(e) });
  const player = new Player(100, 100);
  const goblin = new Monster('goblin', 1, 150, 100);

  const first = combat.dealDamage(player, goblin, { knockback: 200, fromX: player.x, fromY: player.y });
  assert.ok(first.hit);
  assert.equal(goblin.hp, goblin.maxHp - 10); // ATK 10, DEF 1 -> 9.5 -> 10
  assert.ok(goblin.knockbackVel.x > 0); // Bị đẩy ra xa người chơi
  assert.equal(events[0].type, 'hit');

  const second = combat.dealDamage(player, goblin);
  assert.equal(second.hit, false); // Đang trong i-frame
  assert.equal(goblin.hp, goblin.maxHp - 10);
});

test('dealDamage: chí mạng gây gấp đôi và báo qua sự kiện', () => {
  const events = [];
  const combat = new CombatSystem({ rng: ALWAYS_CRIT, onEvent: (e) => events.push(e) });
  const player = new Player(0, 0);
  const wolf = new Monster('wolf', 1, 40, 0); // DEF 0
  combat.dealDamage(player, wolf);
  assert.equal(events[0].crit, true);
  assert.equal(events[0].damage, 20);
});

test('dealDamage: quái chết khi HP về 0, phát sự kiện kill và không bị đánh tiếp', () => {
  const events = [];
  const combat = new CombatSystem({ rng: NO_CRIT, onEvent: (e) => events.push(e) });
  const player = new Player(0, 0);
  const wolf = new Monster('wolf', 1, 40, 0);
  wolf.hp = 1;
  const result = combat.dealDamage(player, wolf);
  assert.ok(result.killed);
  assert.equal(wolf.state, 'dead');
  assert.equal(events[0].type, 'kill');
  assert.equal(combat.dealDamage(player, wolf).hit, false);
});

test('dealDamage: người chơi đang né hoặc đang bất tử không bị trúng', () => {
  const combat = new CombatSystem({ rng: NO_CRIT });
  const player = new Player(100, 100);
  const goblin = new Monster('goblin', 1, 120, 100);
  player.dodgeTimeLeft = 0.1;
  assert.equal(combat.dealDamage(goblin, player).hit, false);
  player.dodgeTimeLeft = 0;
  assert.ok(combat.dealDamage(goblin, player).hit);
  assert.equal(combat.dealDamage(goblin, player).hit, false); // i-frame sau khi bị đánh
});

test('getAimDirection: nhắm vào địch gần nhất trong tầm, không có thì giữ hướng nhìn', () => {
  const combat = new CombatSystem();
  const player = new Player(100, 100);
  player.facing = { x: 0, y: -1 };
  assert.deepEqual(combat.getAimDirection(player, []), { x: 0, y: -1 });
  const near = new Monster('goblin', 1, 100, 160);
  const far = new Monster('goblin', 1, 500, 100);
  const dir = combat.getAimDirection(player, [far, near]);
  assert.ok(Math.abs(dir.y - 1) < 1e-9);
});

test('createMonsterStats: tăng HP 1.12^(tầng-1) và ATK 1.08^(tầng-1)', () => {
  const base = MONSTERS.orc;
  assert.equal(createMonsterStats('orc', 1).maxHp, base.hp);
  assert.equal(createMonsterStats('orc', 5).maxHp, Math.round(base.hp * 1.12 ** 4));
  assert.equal(createMonsterStats('orc', 5).atk, Math.round(base.atk * 1.08 ** 4));
  assert.throws(() => createMonsterStats('khong-co', 1));
});

test('CollisionUtils: hình quạt và đoạn thẳng', () => {
  const origin = { x: 0, y: 0 };
  const dir = { x: 1, y: 0 };
  const half = (100 / 2) * (Math.PI / 180);
  assert.ok(pointInArc(origin, dir, 60, half, { x: 40, y: 0, radius: 10 }));
  assert.ok(!pointInArc(origin, dir, 60, half, { x: -40, y: 0, radius: 10 })); // phía sau
  assert.ok(!pointInArc(origin, dir, 60, half, { x: 200, y: 0, radius: 10 })); // quá tầm
  assert.equal(distanceToSegment(5, 3, 0, 0, 10, 0), 3);
  assert.equal(distanceToSegment(-4, 3, 0, 0, 10, 0), 5); // ngoài đầu đoạn thẳng
});
