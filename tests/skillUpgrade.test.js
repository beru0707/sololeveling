import { test } from 'node:test';
import assert from 'node:assert/strict';

import { SKILLS } from '../src/data/skillData.js';
import { STATUSES } from '../src/data/statusData.js';
import { SKILL_LEVELING, SKILL_BRANCHES } from '../src/data/skillUpgradeData.js';
import { resolveSkill, upgradeCost, isUpgradable } from '../src/systems/SkillUpgradeSystem.js';
import { ProgressionSystem } from '../src/systems/ProgressionSystem.js';
import { SkillSystem } from '../src/systems/SkillSystem.js';
import { CombatSystem } from '../src/systems/CombatSystem.js';
import { Player } from '../src/entities/Player.js';
import { Monster } from '../src/entities/Monster.js';

const noEffects = new Proxy({}, { get: () => () => false });

function richProgression(points = 100) {
  const p = new ProgressionSystem();
  p.skillPoints = points;
  p.gold = 10_000;
  for (const id of ['shadow_strike', 'shadow_explosion']) p.unlockSkill(id);
  return p;
}

test('Dữ liệu nâng cấp: kỹ năng, nhánh, chi phí nhất quán', () => {
  assert.equal(SKILL_LEVELING.costs.length, SKILL_LEVELING.maxLevel - 1);
  for (const id of SKILL_LEVELING.upgradable) {
    assert.ok(SKILLS[id] && SKILLS[id].damageMultiplier > 0, id);
    const branches = SKILL_BRANCHES[id];
    assert.ok(branches.length >= 2, `${id} có ít nhất 2 nhánh`);
    for (const branch of branches) {
      for (const entry of branch.set?.inflicts ?? []) assert.ok(STATUSES[entry.status], `${id}.${branch.id}`);
      for (const path of Object.keys(branch.add ?? {})) {
        const value = path.split('.').reduce((o, k) => o?.[k], SKILLS[id]);
        assert.equal(typeof value, 'number', `${id}.${branch.id}: ${path} phải là số`);
      }
    }
  }
  assert.equal(isUpgradable('arise'), false);
  assert.equal(isUpgradable('basic_attack'), false);
});

test('resolveSkill: cấp 1 là kỹ năng gốc; cấp cao nhân hệ số, không sửa bản gốc, dùng chung bộ nhớ đệm', () => {
  const base = SKILLS.slash;
  assert.equal(resolveSkill(base, 1, null), base);
  const max = resolveSkill(base, 5, null);
  const { mul } = SKILL_LEVELING.perLevel;
  assert.equal(max.damageMultiplier, Math.round(base.damageMultiplier * mul.damageMultiplier ** 4 * 100) / 100);
  assert.ok(max.cooldown < base.cooldown);
  assert.ok(max.mpCost <= base.mpCost && max.mpCost >= 1);
  assert.equal(max.level, 5);
  assert.equal(SKILLS.slash.damageMultiplier, 1.7, 'bản gốc không đổi');
  assert.equal(resolveSkill(base, 5, null), max);
  assert.equal(resolveSkill(SKILLS.arise, 5, null), SKILLS.arise, 'kỹ năng không nâng cấp được giữ nguyên');
  assert.equal(resolveSkill(base, 99, null).level, 5, 'cấp kẹp theo tối đa');
});

test('resolveSkill: nhánh đổi tầm, góc và trạng thái gây ra', () => {
  const base = SKILLS.slash;
  const pierce = resolveSkill(base, 3, 'pierce');
  assert.equal(pierce.effect.arc, base.effect.arc - 70);
  assert.equal(pierce.range, base.range + 25);
  assert.equal(pierce.inflicts[0].status, 'slow');
  assert.equal(pierce.inflicts[0].chance, 0.6);
  assert.equal(base.inflicts[0].chance, 0.3, 'inflicts gốc không bị sửa');
  assert.equal(base.effect.arc, 140);

  const crush = resolveSkill(SKILLS.shadow_explosion, 3, 'crush');
  assert.equal(crush.inflicts[0].chance, 1);
  assert.equal(resolveSkill(SKILLS.shadow_explosion, 3, 'không-có'), resolveSkill(SKILLS.shadow_explosion, 3, null));
});

test('Tiến trình: nâng cấp tốn điểm theo bảng, dừng ở cấp tối đa và khi thiếu điểm hoặc chưa mở', () => {
  const p = richProgression(SKILL_LEVELING.costs.reduce((a, b) => a + b, 0) + 3); // +3 điểm mở Đột kích bóng và Bùng nổ bóng
  const start = p.skillPoints;
  assert.equal(upgradeCost('slash', 1), SKILL_LEVELING.costs[0]);
  for (let i = 0; i < SKILL_LEVELING.maxLevel - 1; i += 1) assert.ok(p.upgradeSkill('slash'), `lần ${i + 1}`);
  assert.equal(p.getSkillLevel('slash'), SKILL_LEVELING.maxLevel);
  assert.equal(p.skillPoints, start - SKILL_LEVELING.costs.reduce((a, b) => a + b, 0));
  assert.equal(p.skillPoints, 0);
  assert.equal(p.upgradeSkill('slash'), false, 'đã tối đa');
  assert.equal(upgradeCost('slash', SKILL_LEVELING.maxLevel), null);

  const fresh = new ProgressionSystem();
  fresh.skillPoints = 50;
  assert.equal(fresh.upgradeSkill('shadow_strike'), false, 'chưa mở khóa');
  const broke = richProgression(0);
  assert.equal(broke.upgradeSkill('slash'), false, 'hết điểm');
});

test('Tiến trình: nhánh cần đủ cấp, chỉ chọn một lần, tốn điểm; Đặt lại hoàn điểm và tốn vàng', () => {
  const p = richProgression(100);
  assert.equal(p.chooseBranch('slash', 'sweep'), false, 'chưa đủ cấp');
  p.upgradeSkill('slash');
  p.upgradeSkill('slash');
  const before = p.skillPoints;
  assert.ok(p.chooseBranch('slash', 'sweep'));
  assert.equal(p.skillPoints, before - SKILL_LEVELING.branchCost);
  assert.equal(p.chooseBranch('slash', 'pierce'), false, 'một kỹ năng chỉ một nhánh');
  assert.equal(p.chooseBranch('dash', 'nope'), false);

  const spent = p.spentSkillPoints();
  assert.equal(spent, SKILL_LEVELING.costs[0] + SKILL_LEVELING.costs[1] + SKILL_LEVELING.branchCost);
  const points = p.skillPoints;
  const gold = p.gold;
  assert.equal(p.respecSkills(), spent);
  assert.equal(p.skillPoints, points + spent);
  assert.equal(p.gold, gold - SKILL_LEVELING.respecGold);
  assert.equal(p.getSkillLevel('slash'), 1);
  assert.equal(p.getSkillBranch('slash'), null);
  assert.equal(p.respecSkills(), 0, 'không còn gì để đặt lại');

  const poor = richProgression(100);
  poor.upgradeSkill('slash');
  poor.gold = 0;
  assert.equal(poor.respecSkills(), 0, 'thiếu vàng');
  assert.equal(poor.getSkillLevel('slash'), 2);
});

test('Lưu / tải: cấp và nhánh được giữ; dữ liệu sai bị làm sạch; save cũ không có trường vẫn tải được', () => {
  const p = richProgression(100);
  for (let i = 0; i < 3; i += 1) p.upgradeSkill('shadow_strike');
  p.chooseBranch('shadow_strike', 'assassin');
  const copy = ProgressionSystem.fromData(JSON.parse(JSON.stringify(p.toData())));
  assert.equal(copy.getSkillLevel('shadow_strike'), 4);
  assert.equal(copy.getSkillBranch('shadow_strike'), 'assassin');

  const dirty = ProgressionSystem.fromData({
    ...p.toData(),
    skillLevels: { slash: 99, dash: -4, shadow_strike: 'x', arise: 5, bogus: 3 },
    skillBranches: { slash: 'sweep', dash: 'phantom', shadow_strike: 'ghost', arise: 'x' },
  });
  assert.equal(dirty.getSkillLevel('slash'), SKILL_LEVELING.maxLevel);
  assert.equal(dirty.getSkillBranch('slash'), 'sweep');
  assert.equal(dirty.getSkillLevel('dash'), 1);
  assert.equal(dirty.getSkillBranch('dash'), null, 'chưa đủ cấp thì bỏ nhánh');
  assert.equal(dirty.getSkillBranch('shadow_strike'), null, 'nhánh không tồn tại');
  assert.equal(dirty.skillLevels.arise, undefined);
  assert.equal(dirty.skillLevels.bogus, undefined);

  const old = p.toData();
  delete old.skillLevels;
  delete old.skillBranches;
  assert.equal(ProgressionSystem.fromData(old).getSkillLevel('shadow_strike'), 1);

  const locked = new ProgressionSystem().toData();
  locked.skillLevels = { shadow_strike: 4 };
  assert.equal(ProgressionSystem.fromData(locked).getSkillLevel('shadow_strike'), 1, 'kỹ năng chưa mở không giữ cấp');
});

test('Trận đấu: cấp và nhánh của người chơi áp vào MP, hồi chiêu, sát thương và trạng thái gây ra', () => {
  const p = richProgression(100);
  for (let i = 0; i < 4; i += 1) p.upgradeSkill('slash');
  p.chooseBranch('slash', 'pierce');
  const player = new Player(200, 300, p.getCombatStats());
  assert.equal(player.skillLevels.slash, 5);
  assert.equal(player.skillBranches.slash, 'pierce');

  const combat = new CombatSystem({ rng: () => 0 });
  const skills = new SkillSystem(combat, noEffects);
  const resolved = skills.getSkill('slash', player);
  assert.equal(resolved.level, 5);
  assert.equal(skills.getSkill('slash'), SKILLS.slash, 'không có người dùng thì là bản gốc');

  const target = new Monster('orc', 1, 240, 300);
  const hp = target.hp;
  const mp = player.mp;
  assert.ok(skills.use(player, 'slash', { enemies: [target], bounds: { width: 960, height: 540 } }));
  assert.equal(mp - player.mp, resolved.mpCost);
  assert.equal(player.cooldowns.slash, resolved.cooldown);
  assert.ok(target.hp < hp);
  assert.ok(combat.status.has(target, 'slow'), 'nhánh Xuyên thấu làm chậm (chance 0.6, rng giả = 0)');
});

test('InventoryScene: nâng cấp, chọn nhánh, đặt lại kỹ năng qua giao diện và tự lưu', async () => {
  const { InventoryScene } = await import('../src/scenes/InventoryScene.js');
  const html = (p) => new InventoryScene({ progression: p, inventory: { list: () => [] } }).skillsHtml(p);

  const p = richProgression(20);
  assert.match(html(p), /data-action="skill_up" data-skill="slash"/);
  assert.match(html(p), /Cấp <b>1\/5<\/b>/);
  p.upgradeSkill('slash');
  p.upgradeSkill('slash');
  const withBranch = html(p);
  assert.match(withBranch, /data-action="skill_branch" data-skill="slash" data-branch="sweep"/);
  assert.match(withBranch, /Đặt lại kỹ năng/);
  p.chooseBranch('slash', 'sweep');
  assert.match(html(p), /Nhánh: Quét rộng/);
  assert.doesNotMatch(html(p).split('data-skill="slash"')[0] ?? '', /undefined/);
});
