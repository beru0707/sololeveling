// Cấp độ đi theo số tầng, tầng boss đủ sức hạ nhân vật nếu không né đòn.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { simulateRun } from '../scripts/balanceModel.js';
import { ProgressionSystem } from '../src/systems/ProgressionSystem.js';
import { QuestSystem } from '../src/systems/QuestSystem.js';
import { ShadowSystem } from '../src/systems/ShadowSystem.js';

const run = simulateRun(); // có đồ rơi, seed mặc định

test('thắng mỗi tầng một lần: cấp xấp xỉ số tầng, không phải cày', () => {
  assert.equal(run.stuckAt, null);
  assert.equal(run.rows.length, 100);
  for (const row of run.rows) {
    assert.ok(Math.abs(row.levelAfter - row.floor) <= 8, `tầng ${row.floor}: cấp ${row.levelAfter}`);
    assert.equal(row.farmRuns, 0, `tầng ${row.floor}`);
  }
});

test('tầng boss: không né thì gục (mất >= 50% máu khi né một nửa), né một nửa thì vẫn thắng được', () => {
  const bosses = run.rows.filter((r) => r.boss);
  assert.equal(bosses.length, 20);
  for (const row of bosses) {
    assert.ok(row.ratio >= 0.5 && row.ratio <= 1, `tầng ${row.floor}: ${Math.round(row.ratio * 100)}%`);
  }
});

test('nhiệm vụ ngày thưởng EXP theo phần trăm thanh cấp hiện tại', () => {
  const day = Date.UTC(2026, 11, 23, 5);
  const quests = new QuestSystem();
  const progression = new ProgressionSystem();
  progression.level = 50;
  const [{ quest }] = quests.getQuests(day);
  const need = progression.expToNext;
  quests.record(quest.event, quest.target, day);
  assert.equal(quests.claim(quest.id, { progression, shadows: new ShadowSystem() }, day).ok, true);
  assert.equal(progression.exp, Math.round(need * (quest.reward.expRatio ?? 0)));
});
