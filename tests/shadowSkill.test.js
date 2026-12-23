import test from 'node:test';
import assert from 'node:assert/strict';
import { CombatSystem } from '../src/systems/CombatSystem.js';
import { ShadowAISystem } from '../src/systems/ShadowAISystem.js';
import { ShadowSystem } from '../src/systems/ShadowSystem.js';
import { ShadowSoldier } from '../src/entities/ShadowSoldier.js';
import { Monster } from '../src/entities/Monster.js';
import { Entity } from '../src/entities/Entity.js';
import { SHADOW_SKILLS, SHADOW_COMMANDS, SHADOW_SKILL_UNLOCK_LEVEL } from '../src/data/shadowSkillData.js';
import { SHADOW_ROLES, SHADOW_RANKS } from '../src/data/shadowData.js';
import { STATUSES } from '../src/data/statusData.js';

const bounds = { width: 960, height: 540 };
const soldier = (level, sourceId = 'orc') => {
  const army = new ShadowSystem();
  const record = army.recruit({ sourceId, name: 'Thử', maxHp: 100, atk: 20, def: 5 }, 20);
  record.level = level;
  return new ShadowSoldier(army.getCombatStats(record), 300, 300);
};
const player = () => Object.assign(new Entity({ x: 100, y: 300, radius: 16, maxHp: 100 }), { facing: { x: 1, y: 0 } });

test('Mỗi vai trò có kỹ năng, mỗi bậc có hệ số, trạng thái hợp lệ', () => {
  assert.deepEqual(Object.keys(SHADOW_SKILLS).sort(), Object.keys(SHADOW_ROLES).sort());
  for (const rank of Object.values(SHADOW_RANKS)) assert.ok(rank.skillPower >= 1);
  for (const skill of Object.values(SHADOW_SKILLS)) for (const e of skill.inflicts ?? []) assert.ok(STATUSES[e.status]);
});

test('Đủ cấp mới có kỹ năng; tung chiêu trúng cả vùng rồi vào hồi chiêu', () => {
  assert.equal(soldier(SHADOW_SKILL_UNLOCK_LEVEL - 1).skill, null);
  const shadow = soldier(SHADOW_SKILL_UNLOCK_LEVEL);
  const used = [];
  const ai = new ShadowAISystem(new CombatSystem({ rng: () => 0.5 }), { onSkill: (s, skill) => used.push(skill.name) });
  const monsters = [new Monster('goblin', 1, 340, 300), new Monster('goblin', 1, 300, 350)];
  const before = monsters.map((m) => m.hp);
  shadow.skillCooldownLeft = 0;
  ai.update([shadow], monsters, player(), 0.016, bounds);
  assert.deepEqual(used, [SHADOW_SKILLS.tank.name]);
  monsters.forEach((m, i) => assert.ok(m.hp < before[i]));
  assert.ok(shadow.skillCooldownLeft > 0);
});

test('Sát thủ nhảy ra sau lưng mục tiêu', () => {
  const shadow = soldier(5, 'wolf');
  shadow.skillCooldownLeft = 0;
  const monster = new Monster('orc', 1, 450, 300);
  new ShadowAISystem(new CombatSystem({ rng: () => 0.5 })).update([shadow], [monster], player(), 0.016, bounds);
  assert.ok(shadow.x > monster.x);
});

test('Lệnh: Tập trung đánh quái gần người chơi, Hộ vệ không đuổi xa và giảm sát thương', () => {
  const ai = new ShadowAISystem(new CombatSystem());
  const shadow = soldier(1);
  const hero = player();
  const nearHero = new Monster('goblin', 1, 150, 300);
  const nearShadow = new Monster('goblin', 1, 340, 300);
  assert.equal(ai.chooseTarget(shadow, [nearHero, nearShadow], hero), nearShadow);
  assert.equal(ai.cycleCommand().id, 'focus');
  assert.equal(ai.chooseTarget(shadow, [nearHero, nearShadow], hero), nearHero);
  assert.equal(ai.cycleCommand().id, 'guard');
  assert.equal(ai.chooseTarget(shadow, [nearShadow], hero), null);
  ai.update([shadow], [], hero, 0.016, bounds);
  assert.equal(shadow.damageTakenScale, SHADOW_COMMANDS[2].damageTaken);
  assert.equal(ai.cycleCommand().id, 'assault');
  assert.equal(ai.setCommand('la').id, 'assault');
});
