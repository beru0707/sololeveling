import { test } from 'node:test';
import assert from 'node:assert/strict';
import { simulateRun, evaluateFloor } from '../scripts/balanceModel.js';
import { ProgressionSystem } from '../src/systems/ProgressionSystem.js';
import { TOWER_FLOORS } from '../src/data/towerData.js';

test('mô hình cân bằng: chạy ổn định và lặp lại được', () => {
  const a = simulateRun({ floors: 15 });
  const b = simulateRun({ floors: 15 });
  assert.deepEqual(a.rows, b.rows);
  assert.ok(a.rows.length > 0);
  for (const row of a.rows) {
    assert.ok(Number.isFinite(row.ratio) && row.ratio >= 0);
    assert.ok(row.clearTime > 0);
  }
});

test('mô hình cân bằng: người chơi mạnh hơn thì mất ít máu hơn', () => {
  const weak = new ProgressionSystem();
  const strong = new ProgressionSystem();
  strong.addExp(5000);
  const floor = TOWER_FLOORS[9];
  const unlocked = new Set(['basic_attack', 'slash', 'dash']);
  const w = evaluateFloor(floor, weak.getCombatStats(), unlocked);
  const s = evaluateFloor(floor, strong.getCombatStats(), unlocked);
  assert.ok(s.ratio < w.ratio);
  assert.ok(s.time < w.time);
});

test('mô hình cân bằng: tăng hitRate làm mất nhiều máu hơn', () => {
  const stats = new ProgressionSystem().getCombatStats();
  const unlocked = new Set(['basic_attack', 'slash', 'dash']);
  const low = evaluateFloor(TOWER_FLOORS[4], stats, unlocked, { engage: 0.6, hitRate: 0.3, approach: 1, mpPool: 20 });
  const high = evaluateFloor(TOWER_FLOORS[4], stats, unlocked, { engage: 0.6, hitRate: 0.7, approach: 1, mpPool: 20 });
  assert.ok(high.damage > low.damage);
});
