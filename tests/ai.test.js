import { test } from 'node:test';
import assert from 'node:assert/strict';

import { CombatSystem } from '../src/systems/CombatSystem.js';
import { EnemyAISystem } from '../src/systems/EnemyAISystem.js';
import { Player } from '../src/entities/Player.js';
import { Monster } from '../src/entities/Monster.js';

const BOUNDS = { width: 960, height: 476 };
const DT = 1 / 60;

function setup(monsterType = 'goblin', distanceToPlayer = 200) {
  const combat = new CombatSystem({ rng: () => 0.99 });
  const ai = new EnemyAISystem(combat);
  const player = new Player(480, 240);
  const monster = new Monster(monsterType, 1, 480 + distanceToPlayer, 240);
  const step = (seconds) => {
    for (let t = 0; t < seconds; t += DT) {
      player.update(DT, { x: 0, y: 0 }, false, BOUNDS);
      ai.update([monster], player, DT, BOUNDS);
    }
  };
  return { combat, ai, player, monster, step };
}

test('AI: đứng yên (idle) khi người chơi ngoài tầm phát hiện', () => {
  const { monster, step } = setup('goblin', 600);
  step(1);
  assert.equal(monster.state, 'idle');
});

test('AI: phát hiện, đuổi theo và tiến lại gần người chơi', () => {
  const { monster, step } = setup('goblin', 250);
  step(0.1);
  assert.equal(monster.state, 'chase');
  const before = monster.x;
  step(0.5);
  assert.ok(monster.x < before); // Tiến về phía người chơi (bên trái)
});

test('AI: vào tầm thì gồng đòn, rồi gây sát thương đúng công thức', () => {
  const { ai, monster, player } = setup('goblin', 40);
  let sawAttack = false;
  let maxTelegraph = 0;
  for (let t = 0; t < 2 && player.hp === player.maxHp; t += DT) {
    player.update(DT, { x: 0, y: 0 }, false, BOUNDS);
    ai.update([monster], player, DT, BOUNDS);
    if (monster.state === 'attack') sawAttack = true;
    maxTelegraph = Math.max(maxTelegraph, monster.telegraphProgress);
  }
  assert.ok(sawAttack);
  assert.ok(maxTelegraph > 0);
  assert.equal(player.hp, player.maxHp - CombatSystem.calculateDamage(monster.atk, player.def));
});

test('AI: người chơi né (bất tử) trong lúc đòn trúng thì không mất máu', () => {
  const { ai, monster, player } = setup('goblin', 40);
  for (let t = 0; t < 2; t += DT) {
    player.dodgeTimeLeft = 1; // luôn trong trạng thái né
    ai.update([monster], player, DT, BOUNDS);
  }
  assert.equal(player.hp, player.maxHp);
});

test('AI: bị đánh trúng thì khựng (hurt) rồi quay lại đuổi', () => {
  const { combat, monster, player, step } = setup('goblin', 60);
  step(0.05);
  combat.dealDamage(player, monster, { knockback: 100 });
  assert.equal(monster.state, 'hurt');
  step(0.5);
  assert.ok(['chase', 'attack'].includes(monster.state));
});

test('AI: đòn nhẹ không ngắt được đòn gồng, đòn nặng thì ngắt', () => {
  const light = setup('orc', 40);
  light.step(0.3); // đang gồng (windup 0.7s)
  assert.equal(light.monster.state, 'attack');
  light.monster.invincibleTime = 0;
  light.combat.dealDamage(light.player, light.monster, { multiplier: 1 });
  assert.equal(light.monster.state, 'attack'); // vẫn gồng

  const heavy = setup('orc', 40);
  heavy.step(0.3);
  heavy.monster.invincibleTime = 0;
  heavy.combat.dealDamage(heavy.player, heavy.monster, { multiplier: 2 });
  assert.equal(heavy.monster.state, 'hurt');
  assert.equal(heavy.monster.attackPhase, null);
});

test('AI: quái chết thì mờ dần rồi có thể xóa, không còn hành động', () => {
  const { combat, monster, player, step } = setup('goblin', 60);
  monster.hp = 1;
  combat.dealDamage(player, monster);
  assert.equal(monster.state, 'dead');
  assert.ok(!monster.removable);
  step(1);
  assert.ok(monster.removable);
  assert.equal(player.hp, player.maxHp);
});

test('AI: người chơi chết thì quái ngừng đuổi (về idle)', () => {
  const { monster, player, step } = setup('goblin', 100);
  step(0.2);
  assert.equal(monster.state, 'chase');
  player.hp = 0;
  step(0.1);
  assert.equal(monster.state, 'idle');
});
