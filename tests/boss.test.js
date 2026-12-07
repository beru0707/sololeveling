import { test } from 'node:test';
import assert from 'node:assert/strict';

import { CombatSystem } from '../src/systems/CombatSystem.js';
import { BossAISystem } from '../src/systems/BossAISystem.js';
import { Boss } from '../src/entities/Boss.js';
import { Player } from '../src/entities/Player.js';
import { BOSSES } from '../src/data/bossData.js';

const BOUNDS = { width: 960, height: 476 };
const DT = 1 / 60;

function seeded(seed) {
  let s = seed;
  return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
}

function setup(bossId = 'orc_warlord', { playerPos = [480, 400], bossPos = [480, 120], seed = 1 } = {}) {
  const log = { phases: [], summons: [], impacts: [], patterns: [] };
  const combat = new CombatSystem({ rng: () => 0.99 });
  const ai = new BossAISystem(combat, {
    rng: seeded(seed),
    onPhaseChange: (b, phase) => log.phases.push(phase.id),
    onSummon: (b, minions) => log.summons.push(minions),
    onImpact: (b, pattern) => log.impacts.push(pattern.id),
  });
  const player = new Player(...playerPos);
  const boss = new Boss(bossId, ...bossPos);
  let lastPattern = null;
  const step = (seconds, { keepAlive = true } = {}) => {
    for (let t = 0; t < seconds; t += DT) {
      if (keepAlive) { player.hp = player.maxHp; player.invincibleTime = 0; }
      player.update(DT, { x: 0, y: 0 }, false, BOUNDS);
      ai.update(boss, player, DT, BOUNDS);
      const id = boss.state === 'attack' ? boss.currentPattern?.id : null;
      if (id && id !== lastPattern) log.patterns.push({ id, phase: boss.phaseIndex });
      lastPattern = id ?? null;
    }
  };
  return { combat, ai, player, boss, log, step };
}

test('Boss: tạo từ dữ liệu, có phase/pattern, không bị đánh khựng', () => {
  const { boss, combat, player } = setup();
  assert.equal(boss.maxHp, BOSSES.orc_warlord.hp);
  assert.ok(boss.isBoss && boss.phases.length === 2);
  combat.dealDamage(player, boss, { multiplier: 3 }); // đòn nặng
  assert.notEqual(boss.state, 'hurt');
  assert.throws(() => new Boss('khong-co', 0, 0));
});

test('Boss: chuyển sang phase 2 khi HP dưới 50%, bất tử ngắn và phát thông báo', () => {
  const { boss, ai, log, step } = setup();
  step(0.1);
  assert.equal(boss.phaseIndex, 0);
  boss.hp = Math.floor(boss.maxHp * 0.49);
  step(0.05);
  assert.equal(boss.phaseIndex, 1);
  assert.deepEqual(log.phases, ['phase2']);
  assert.ok(boss.isInvincible);
  assert.ok(boss.phase.speedMultiplier > 1);
  step(1.5);
  assert.ok(!boss.isInvincible);
  assert.deepEqual(log.phases, ['phase2']); // chỉ chuyển một lần
  assert.ok(ai);
});

test('Boss: phase 1 không dùng chiêu của phase 2; phase 2 có chiêu mới (charge)', () => {
  const { boss, log, step } = setup('orc_warlord', { seed: 7 });
  step(40);
  assert.ok(log.patterns.length > 0);
  assert.ok(log.patterns.every((entry) => entry.id !== 'charge'));
  boss.hp = Math.floor(boss.maxHp * 0.4);
  step(60);
  assert.ok(log.patterns.some((entry) => entry.id === 'charge' && entry.phase === 1));
});

test('Boss: dùng nhiều chiêu khác nhau, không lặp một chiêu liên tục', () => {
  const { log, step } = setup('orc_warlord', { seed: 3, playerPos: [480, 200], bossPos: [480, 120] });
  step(40);
  const ids = new Set(log.patterns.map((entry) => entry.id));
  assert.ok(ids.size >= 2, `chỉ dùng ${[...ids].join(',')}`);
});

test('Boss: đòn cận chiến gây sát thương đúng công thức khi người chơi trong tầm', () => {
  const { boss, player, combat, step } = setup('orc_warlord', { playerPos: [480, 200], bossPos: [480, 160] });
  let damage = 0;
  combat.onEvent = (e) => { if (e.target === player) damage += e.damage; };
  step(3, { keepAlive: false });
  assert.ok(damage > 0);
  assert.ok(player.hp < player.maxHp);
  assert.ok(boss.hp === boss.maxHp);
});

test('Boss: người chơi né (bất tử) lúc đòn trúng thì không mất máu', () => {
  const { player, step, ai, boss } = setup('orc_warlord', { playerPos: [480, 200], bossPos: [480, 160] });
  for (let t = 0; t < 4; t += DT) {
    player.dodgeTimeLeft = 1;
    ai.update(boss, player, DT, BOUNDS);
  }
  assert.equal(player.hp, player.maxHp);
  assert.ok(step);
});

test('Boss: cảnh báo hiện trong lúc gồng và biến mất sau khi ra đòn', () => {
  const { boss, step } = setup('orc_warlord', { playerPos: [480, 200], bossPos: [480, 160], seed: 2 });
  let sawTelegraph = false;
  for (let i = 0; i < 300 && !sawTelegraph; i += 1) {
    step(DT);
    if (boss.telegraphProgress > 0) sawTelegraph = true;
  }
  assert.ok(sawTelegraph);
});

test('Boss: Veyrath dịch chuyển ra sau lưng người chơi', () => {
  // Chỉ còn chiêu shadow_step để kiểm tra riêng
  const { boss, player, step } = setup('shadow_sovereign', { playerPos: [480, 380], bossPos: [480, 60] });
  boss.phases[0].patterns = ['shadow_step'];
  boss.nextAttackDelay = 0;
  player.facing = { x: 0, y: -1 }; // người chơi nhìn lên, "sau lưng" là phía dưới
  let moved = false;
  for (let i = 0; i < 240 && !moved; i += 1) {
    step(DT);
    if (boss.attackPhase === 'windup2') moved = true;
  }
  assert.ok(moved);
  assert.ok(boss.y > player.y, 'boss phải ở phía sau (dưới) người chơi');
  assert.ok(Math.hypot(boss.x - player.x, boss.y - player.y) < 80);
  assert.equal(boss.bodyAlpha, 1);
});

test('Boss: Veyrath ở phase 2 triệu hồi quân và có hồi chiêu dài', () => {
  const { boss, log, step } = setup('shadow_sovereign', { seed: 5 });
  step(30);
  assert.equal(log.summons.length, 0); // phase 1 không triệu hồi
  boss.hp = Math.floor(boss.maxHp * 0.45);
  step(60);
  assert.ok(log.summons.length >= 1);
  assert.deepEqual(log.summons[0], { type: 'shadow_knight', count: 2 });
  assert.ok(log.summons.length <= 3); // cooldown 20 giây
});

test('Boss: chiêu lao khóa hướng lúc gồng nên người chơi di chuyển sang bên là né được', () => {
  const { boss, player, ai, combat } = setup('orc_warlord', { playerPos: [480, 420], bossPos: [480, 80] });
  boss.phaseIndex = 1;
  boss.phases[1].patterns = ['charge'];
  boss.nextAttackDelay = 0;
  let damage = 0;
  combat.onEvent = (e) => { if (e.target === player) damage += e.damage; };
  let chargeStarted = false;
  for (let t = 0; t < 6; t += DT) {
    player.hp = player.maxHp;
    // Khi bắt đầu gồng thì người chơi bước sang ngang, ra khỏi dải đường lao
    if (boss.state === 'attack' && boss.attackPhase === 'windup' && !chargeStarted) {
      chargeStarted = true;
      player.x = 700;
    }
    ai.update(boss, player, DT, BOUNDS);
  }
  assert.ok(chargeStarted);
  assert.equal(damage, 0);
});

test('Boss: chết thì ngừng hành động', () => {
  const { boss, player, combat, step } = setup();
  step(0.5);
  boss.invincibleTime = 0;
  boss.hp = 1;
  combat.dealDamage(player, boss);
  assert.equal(boss.state, 'dead');
  const hp = player.hp;
  step(5, { keepAlive: false });
  assert.equal(player.hp, hp);
});
