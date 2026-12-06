import { test } from 'node:test';
import assert from 'node:assert/strict';

import { CombatSystem } from '../src/systems/CombatSystem.js';
import { SkillSystem } from '../src/systems/SkillSystem.js';
import { EffectSystem } from '../src/systems/EffectSystem.js';
import { Player } from '../src/entities/Player.js';
import { Monster } from '../src/entities/Monster.js';
import { SKILLS } from '../src/data/skillData.js';

const BOUNDS = { width: 960, height: 476 };

function setup() {
  const effects = new EffectSystem();
  const combat = new CombatSystem({ rng: () => 0.99 });
  const skills = new SkillSystem(combat, effects);
  const player = new Player(480, 240);
  const ctx = (enemies, moveAxis = { x: 0, y: 0 }) => ({ enemies, bounds: BOUNDS, moveAxis });
  return { effects, combat, skills, player, ctx };
}

test('SkillSystem: trừ MP, đặt cooldown, chỉ dùng lại khi hết cooldown', () => {
  const { skills, player, ctx } = setup();
  const goblin = new Monster('goblin', 1, 530, 240);
  assert.ok(skills.use(player, 'slash', ctx([goblin])));
  assert.equal(player.mp, player.stats.maxMp - SKILLS.slash.mpCost);
  assert.ok(goblin.hp < goblin.maxHp);

  assert.ok(!skills.use(player, 'slash', ctx([goblin]))); // còn cooldown
  skills.update(player, SKILLS.slash.cooldown + 0.01);
  assert.equal(skills.getCooldownRatio(player, 'slash'), 0);
  assert.ok(skills.canUse(player, 'slash'));
});

test('SkillSystem: không đủ MP thì không dùng và không mất gì', () => {
  const { skills, player, ctx } = setup();
  player.mp = SKILLS.shadow_explosion.mpCost - 1;
  assert.ok(!skills.use(player, 'shadow_explosion', ctx([])));
  assert.equal(player.mp, SKILLS.shadow_explosion.mpCost - 1);
  assert.equal(player.cooldowns.shadow_explosion, undefined);
});

test('SkillSystem: chém chỉ trúng địch phía trước', () => {
  const { skills, player, ctx } = setup();
  const front = new Monster('goblin', 1, 530, 240);
  const behind = new Monster('goblin', 1, 410, 240); // xa hơn nên không bị nhắm
  player.facing = { x: 1, y: 0 };
  skills.use(player, 'slash', ctx([front, behind]));
  assert.ok(front.hp < front.maxHp);
  assert.equal(behind.hp, behind.maxHp);
});

test('SkillSystem: Đột kích bóng không có mục tiêu thì thất bại, không tốn MP', () => {
  const { skills, player, ctx } = setup();
  assert.ok(!skills.use(player, 'shadow_strike', ctx([])));
  assert.equal(player.mp, player.stats.maxMp);

  const far = new Monster('goblin', 1, 900, 240); // ngoài tầm 260
  assert.ok(!skills.use(player, 'shadow_strike', ctx([far])));
});

test('SkillSystem: Đột kích bóng lao tới mục tiêu và gây sát thương lớn', () => {
  const { skills, player, ctx } = setup();
  const target = new Monster('goblin', 1, 680, 240);
  assert.ok(skills.use(player, 'shadow_strike', ctx([target])));
  assert.ok(player.forcedMoveTime > 0 && player.isInvincible);
  assert.equal(target.hp, target.maxHp - Math.round((10 - 0.5) * 2.8)); // 26.6 -> 27
  // Lao xong, người chơi dừng sát mép mục tiêu
  for (let i = 0; i < 20; i += 1) player.update(0.016, { x: 0, y: 0 }, false, BOUNDS);
  assert.ok(player.x > 480 && player.x < target.x);
});

test('SkillSystem: Bùng nổ bóng trúng mọi địch trong bán kính, bỏ sót địch ngoài', () => {
  const { skills, player, ctx } = setup();
  const a = new Monster('goblin', 1, 560, 240);
  const b = new Monster('goblin', 1, 400, 300);
  const outside = new Monster('goblin', 1, 480, 240 + 150 + 40);
  skills.use(player, 'shadow_explosion', ctx([a, b, outside]));
  assert.ok(a.hp < a.maxHp && b.hp < b.maxHp);
  assert.equal(outside.hp, outside.maxHp);
});

test('SkillSystem: Lướt di chuyển người chơi, gây sát thương dọc đường và bất tử khi lướt', () => {
  const { skills, player, ctx } = setup();
  const inPath = new Monster('goblin', 1, 560, 240);
  assert.ok(skills.use(player, 'dash', ctx([inPath], { x: 1, y: 0 })));
  assert.ok(inPath.hp < inPath.maxHp);
  assert.ok(player.isInvincible);
  for (let i = 0; i < 20; i += 1) player.update(0.016, { x: 0, y: 0 }, false, BOUNDS);
  assert.ok(Math.abs(player.x - (480 + SKILLS.dash.range)) < 1);
});

test('SkillSystem: Lướt sát tường thì thất bại', () => {
  const { skills, player, ctx } = setup();
  player.x = BOUNDS.width - player.radius;
  assert.ok(!skills.use(player, 'dash', ctx([], { x: 1, y: 0 })));
  assert.equal(player.mp, player.stats.maxMp);
});

test('Player: MP tự hồi, không vượt quá tối đa', () => {
  const { player } = setup();
  player.mp = 10;
  player.update(1, { x: 0, y: 0 }, false, BOUNDS);
  assert.ok(Math.abs(player.mp - (10 + player.stats.mpRegen)) < 1e-9);
  player.update(1000, { x: 0, y: 0 }, false, BOUNDS);
  assert.equal(player.mp, player.stats.maxMp);
});
