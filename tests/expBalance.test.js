import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TowerSystem } from '../src/systems/TowerSystem.js';
import { ProgressionSystem } from '../src/systems/ProgressionSystem.js';
import { REPLAY_EXP_RATIO } from '../src/data/progressionData.js';
import { TOWER_FLOORS } from '../src/data/towerData.js';
import { simulateRun } from '../scripts/balanceModel.js';

test('chơi lại tầng đã qua: EXP thưởng tầng bị giảm, vàng giữ nguyên', () => {
  const tower = new TowerSystem();
  assert.equal(tower.expMultiplier(1), 1);
  const first = tower.resolveBattle({ floor: 1, victory: true, killExp: 40 });
  assert.equal(first.floorExp, TOWER_FLOORS[0].expReward);
  assert.equal(first.replay, false);
  assert.equal(tower.expMultiplier(1), REPLAY_EXP_RATIO);
  assert.equal(tower.expMultiplier(2), 1);
  const again = tower.resolveBattle({ floor: 1, victory: true, killExp: 16 });
  assert.equal(again.floorExp, Math.round(TOWER_FLOORS[0].expReward * REPLAY_EXP_RATIO));
  assert.equal(again.exp, 16 + again.floorExp);
  assert.equal(again.floorGold, first.floorGold);
  assert.equal(again.replay, true);
});

test('đường cong EXP: luôn tăng và thoải lại sau mốc chuyển', () => {
  for (let l = 1; l < 200; l += 1) assert.ok(ProgressionSystem.expToNext(l + 1) > ProgressionSystem.expToNext(l));
  assert.equal(ProgressionSystem.expToNext(1), 40);
  assert.ok(ProgressionSystem.expToNext(31) / ProgressionSystem.expToNext(30) < 1.1);
});

test('mô hình cân bằng: leo được 100 tầng mà không phải cày nhiều', () => {
  const r = simulateRun();
  assert.equal(r.stuckAt, null);
  assert.equal(r.rows.length, 100);
  assert.ok(Math.max(...r.rows.map((x) => x.farmRuns)) <= 25);
});
