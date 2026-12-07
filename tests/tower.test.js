import { test } from 'node:test';
import assert from 'node:assert/strict';

import { TowerSystem, Encounter, DEFEAT_REWARD_RATIO } from '../src/systems/TowerSystem.js';
import { TOWER_FLOORS } from '../src/data/towerData.js';
import { MONSTERS } from '../src/data/monsterData.js';
import { BOSSES } from '../src/data/bossData.js';

test('towerData: 10 tầng liên tục, quái/boss đều tồn tại, boss chỉ ở tầng 5 và 10', () => {
  assert.equal(TOWER_FLOORS.length, 10);
  TOWER_FLOORS.forEach((floor, index) => {
    assert.equal(floor.floor, index + 1);
    assert.ok(floor.monsterCount > 0 && floor.maxAlive > 0);
    for (const entry of floor.monsters) {
      assert.ok(MONSTERS[entry.type], `tầng ${floor.floor}: quái ${entry.type} không tồn tại`);
      assert.ok(entry.weight > 0);
    }
    if (floor.boss) assert.ok(BOSSES[floor.boss]);
  });
  const bossFloors = TOWER_FLOORS.filter((floor) => floor.boss).map((floor) => floor.floor);
  assert.deepEqual(bossFloors, [5, 10]);
});

test('TowerSystem: ban đầu chỉ tầng 1 mở, không chọn được tầng khóa', () => {
  const tower = new TowerSystem();
  assert.ok(tower.isUnlocked(1));
  assert.ok(!tower.isUnlocked(2));
  assert.equal(tower.selectFloor(3), false);
  assert.equal(tower.currentFloor, 1);
  assert.throws(() => tower.getFloor(99));
});

test('TowerSystem: thắng thì cộng thưởng tầng, mở tầng kế, đánh dấu lần đầu', () => {
  const tower = new TowerSystem();
  const data = tower.getFloor(1);
  const result = tower.resolveBattle({ floor: 1, victory: true, killExp: 40, killGold: 20, kills: 4 });
  assert.equal(result.exp, 40 + data.expReward);
  assert.equal(result.gold, 20 + data.goldReward);
  assert.ok(result.firstClear);
  assert.equal(result.nextFloor, 2);
  assert.ok(tower.isUnlocked(2));
  assert.equal(tower.highestCleared, 1);
  assert.equal(tower.currentFloor, 2);

  const again = tower.resolveBattle({ floor: 1, victory: true, killExp: 0, killGold: 0 });
  assert.equal(again.firstClear, false);
  assert.equal(tower.highestUnlocked, 2); // Đánh lại tầng cũ không làm tụt tiến trình
});

test('TowerSystem: trang bị chỉ nhận một lần dù đánh lại tầng', () => {
  const tower = new TowerSystem();
  tower.highestUnlocked = 3;
  const first = tower.resolveBattle({ floor: 3, victory: true });
  assert.deepEqual(first.equipment, [tower.getFloor(3).equipmentReward]);
  const second = tower.resolveBattle({ floor: 3, victory: true });
  assert.deepEqual(second.equipment, []);
});

test('TowerSystem: thua thì giữ một nửa thưởng từ quái, không mở khóa, không trang bị', () => {
  const tower = new TowerSystem();
  const result = tower.resolveBattle({ floor: 1, victory: false, killExp: 41, killGold: 11, kills: 3 });
  assert.equal(result.victory, false);
  assert.equal(result.exp, Math.floor(41 * DEFEAT_REWARD_RATIO));
  assert.equal(result.gold, Math.floor(11 * DEFEAT_REWARD_RATIO));
  assert.deepEqual(result.equipment, []);
  assert.equal(tower.highestUnlocked, 1);
  assert.equal(tower.highestCleared, 0);
});

test('TowerSystem: thắng tầng 10 hoàn thành tháp và không mở tầng 11', () => {
  const tower = new TowerSystem();
  tower.highestUnlocked = 10;
  const result = tower.resolveBattle({ floor: 10, victory: true });
  assert.ok(result.towerComplete);
  assert.equal(tower.highestUnlocked, 10);
  assert.equal(result.nextFloor, 10);
});

test('Encounter: đúng số quái, tôn trọng maxAlive, boss chỉ lấy một lần', () => {
  const tower = new TowerSystem();
  const encounter = tower.createEncounter(5);
  assert.equal(encounter.remaining, tower.getFloor(5).monsterCount);
  assert.equal(encounter.takeBoss(), 'orc_warlord');
  assert.equal(encounter.takeBoss(), null);

  const maxAlive = tower.getFloor(5).maxAlive;
  assert.equal(encounter.takeSpawns(0).length, maxAlive); // sàn trống: sinh tối đa maxAlive
  assert.equal(encounter.takeSpawns(maxAlive).length, 0); // sàn đầy: không sinh thêm
  assert.equal(encounter.takeSpawns(0, 1).length, 1); // giới hạn theo lần gọi
  assert.equal(encounter.remaining, 1); // 4 quái: đã lấy 2 + 1
  assert.equal(encounter.takeSpawns(0).length, 1);
  assert.ok(encounter.isFinished); // hết hàng đợi và boss đã xuất hiện
});

test('Encounter: isFinished chỉ đúng khi hết hàng đợi và boss đã xuất hiện', () => {
  const floor = { monsters: [{ type: 'goblin', weight: 1 }], monsterCount: 2, maxAlive: 5, boss: 'orc_warlord' };
  const encounter = new Encounter(floor);
  assert.ok(!encounter.isFinished);
  encounter.takeSpawns(0);
  assert.ok(!encounter.isFinished); // còn boss
  encounter.takeBoss();
  assert.ok(encounter.isFinished);
});

test('Encounter: chọn quái theo trọng số (rng cố định)', () => {
  const floor = {
    monsters: [{ type: 'goblin', weight: 1 }, { type: 'wolf', weight: 3 }],
    monsterCount: 3, maxAlive: 3, boss: null,
  };
  assert.deepEqual(new Encounter(floor, () => 0).takeSpawns(0), ['goblin', 'goblin', 'goblin']);
  assert.deepEqual(new Encounter(floor, () => 0.99).takeSpawns(0), ['wolf', 'wolf', 'wolf']);
});
