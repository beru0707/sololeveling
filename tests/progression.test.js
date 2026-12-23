import { test } from 'node:test';
import assert from 'node:assert/strict';

import { ProgressionSystem } from '../src/systems/ProgressionSystem.js';
import { InventorySystem } from '../src/systems/InventorySystem.js';
import { EquipmentSystem } from '../src/systems/EquipmentSystem.js';
import { PLAYER_BASE } from '../src/data/playerData.js';
import { EQUIPMENT, SLOTS } from '../src/data/equipmentData.js';
import { TOWER_FLOORS } from '../src/data/towerData.js';

test('EXP cần để lên cấp tăng dần, không có cấp tối đa cứng', () => {
  assert.equal(ProgressionSystem.expToNext(1), 40);
  let previous = 0;
  for (let level = 1; level <= 200; level += 1) {
    const need = ProgressionSystem.expToNext(level);
    assert.ok(need > previous);
    previous = need;
  }
});

test('addExp: chưa đủ thì không lên cấp, giữ EXP', () => {
  const p = new ProgressionSystem();
  const result = p.addExp(39);
  assert.equal(result.levelsGained, 0);
  assert.equal(p.level, 1);
  assert.equal(p.exp, 39);
});

test('addExp: đủ thì lên cấp, phần dư giữ lại, nhận điểm chỉ số và kỹ năng', () => {
  const p = new ProgressionSystem();
  const result = p.addExp(50);
  assert.deepEqual(result, { levelsGained: 1, from: 1, to: 2 });
  assert.equal(p.exp, 10);
  assert.equal(p.statPoints, 5);
  assert.equal(p.skillPoints, 1);
});

test('addExp: một lượng lớn lên nhiều cấp liên tiếp', () => {
  const p = new ProgressionSystem();
  // 40 + 70 + 100 = 210 để lên cấp 4
  const result = p.addExp(215);
  assert.equal(result.levelsGained, 3);
  assert.equal(p.level, 4);
  assert.equal(p.statPoints, 15);
  assert.equal(p.skillPoints, 3);
  assert.ok(p.exp < p.expToNext);
});

test('applyRewards: cộng vàng và EXP, báo số điểm nhận được', () => {
  const p = new ProgressionSystem();
  const r = p.applyRewards({ exp: 100, gold: 25 });
  assert.equal(p.gold, 25);
  assert.equal(r.statPointsGained, r.levelsGained * 5);
  assert.equal(r.skillPointsGained, r.levelsGained);
});

test('allocateStat: tốn 1 điểm, hết điểm thì từ chối, chỉ số lạ bị từ chối', () => {
  const p = new ProgressionSystem();
  assert.equal(p.allocateStat('atk'), false);
  p.addExp(40);
  assert.equal(p.allocateStat('atk'), true);
  assert.equal(p.allocateStat('nope'), false);
  assert.equal(p.statPoints, 4);
  assert.equal(p.allocated.atk, 1);
});

test('getCombatStats: cấp 1 khớp chỉ số gốc', () => {
  const stats = new ProgressionSystem().getCombatStats();
  for (const key of ['maxHp', 'maxMp', 'atk', 'def', 'crit', 'spd']) {
    assert.equal(stats[key], PLAYER_BASE[key], key);
  }
});

test('getCombatStats: cộng theo cấp, điểm phân bổ và trang bị', () => {
  const p = new ProgressionSystem();
  p.addExp(40); // cấp 2
  p.allocateStat('atk'); // +2
  p.allocateStat('maxHp'); // +10
  p.allocateStat('crit'); // +0.5%
  const stats = p.getCombatStats({ atk: 8, def: 3, hp: 15, crit: 0.03 });
  assert.equal(stats.atk, 10 + 2 + 2 + 8);
  assert.equal(stats.def, 3 + 0 + 3);
  assert.equal(stats.maxHp, 100 + 12 + 10 + 15);
  assert.equal(stats.maxMp, 50 + 4);
  assert.ok(Math.abs(stats.crit - (0.05 + 0.005 + 0.03)) < 1e-9);
});

test('getCombatStats: chí mạng không vượt trần', () => {
  const stats = new ProgressionSystem().getCombatStats({ atk: 0, def: 0, hp: 0, crit: 5 });
  assert.equal(stats.crit, 0.75);
});

test('mở khóa kỹ năng: cần đủ điểm, trừ điểm, không mở lặp', () => {
  const p = new ProgressionSystem();
  assert.ok(p.isSkillUnlocked('slash'));
  assert.ok(p.isSkillUnlocked('dash'));
  assert.ok(!p.isSkillUnlocked('shadow_strike'));
  assert.equal(p.unlockSkill('shadow_strike'), false); // chưa có điểm
  p.addExp(40);
  assert.equal(p.unlockSkill('shadow_strike'), true);
  assert.equal(p.skillPoints, 0);
  assert.equal(p.unlockSkill('shadow_strike'), false); // đã mở
  assert.equal(p.unlockSkill('slash'), false); // kỹ năng khởi đầu không cần mở
  p.addExp(1000);
  assert.equal(p.canUnlockSkill('shadow_explosion'), true);
});

test('InventorySystem: thêm, trùng, id lạ, xóa, lọc theo ô', () => {
  const inv = new InventorySystem();
  assert.equal(inv.add('leather_armor'), true);
  assert.equal(inv.add('leather_armor'), false);
  assert.equal(inv.add('khong_ton_tai'), false);
  inv.add('ironfang_blade');
  assert.deepEqual(inv.list('weapon').map((i) => i.id), ['ironfang_blade']);
  assert.equal(inv.list().length, 2);
  assert.equal(inv.remove('leather_armor'), true);
  assert.equal(inv.remove('leather_armor'), false);
});

test('EquipmentSystem: chỉ mặc được đồ đang có, thay món cùng ô, tháo, tính chỉ số', () => {
  const inv = new InventorySystem();
  const eq = new EquipmentSystem(inv);
  assert.equal(eq.equip('ironfang_blade'), false); // chưa sở hữu
  inv.add('ironfang_blade');
  inv.add('monarch_dagger');
  inv.add('leather_armor');

  assert.ok(eq.equip('ironfang_blade'));
  assert.ok(eq.isEquipped('ironfang_blade'));
  assert.ok(eq.equip('monarch_dagger')); // thay vũ khí
  assert.ok(!eq.isEquipped('ironfang_blade'));
  eq.equip('leather_armor');

  const bonus = eq.getBonus();
  assert.equal(bonus.atk, 16);
  assert.equal(bonus.def, 3);
  assert.equal(bonus.hp, 15);
  assert.ok(Math.abs(bonus.crit - 0.08) < 1e-9);

  assert.ok(eq.unequip('weapon'));
  assert.equal(eq.unequip('weapon'), false);
  assert.equal(eq.getBonus().atk, 0);
});

test('Dữ liệu trang bị: mọi phần thưởng tầng đều có trong EQUIPMENT, ô và độ hiếm hợp lệ', () => {
  for (const floor of TOWER_FLOORS) {
    if (floor.equipmentReward) assert.ok(EQUIPMENT[floor.equipmentReward], floor.equipmentReward);
  }
  for (const item of Object.values(EQUIPMENT)) {
    assert.ok(SLOTS.includes(item.slot), item.id);
    assert.ok(['common', 'rare', 'epic', 'legendary', 'mythic'].includes(item.rarity), item.id);
  }
});
