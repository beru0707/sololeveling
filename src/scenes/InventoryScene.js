// Màn Nhân vật: chỉ số, phân bổ điểm, mở khóa kỹ năng, trang bị và túi đồ.
// Giao diện HTML/CSS; mọi thay đổi dữ liệu đều đi qua ProgressionSystem / EquipmentSystem.

import { SHOP_ITEMS } from '../data/shopData.js';
import { PROGRESSION, STAT_POINT_VALUES, SKILL_UNLOCK_COST } from '../data/progressionData.js';
import { SLOTS, SLOT_NAMES, RARITIES, SETS, countSets } from '../data/equipmentData.js';
import { SKILLS, SKILL_BAR } from '../data/skillData.js';
import { SKILL_LEVELING } from '../data/skillUpgradeData.js';
import { resolveSkill, isUpgradable, upgradeCost, getBranches, getBranch } from '../systems/SkillUpgradeSystem.js';
import { LOOT } from '../data/lootData.js';
import { sellItem, sellPrice } from '../systems/LootSystem.js';
import { getEnhanceInfo, enhanceItem, getReforgeInfo, reforgeItem, applyReforge } from '../systems/ForgeSystem.js';

export class InventoryScene {
  constructor(game) {
    this.game = game;
    this.panel = null;
    this.message = ''; // Kết quả cường hóa gần nhất
    this.lastStat = null; // Chỉ số vừa cộng, để hiện mức tăng ngay trên dòng đó
    this.pending = null; // Kết quả tái rèn đang chờ Giữ / Bỏ: { itemId, next }
  }

  /** @param {{from?: string}} [params] `from: 'hub'` thì thoát về Sảnh thay vì Tháp. */
  enter({ from } = {}) {
    this.from = from;
    const panel = document.createElement('div');
    panel.className = 'status-panel';
    panel.addEventListener('click', (event) => {
      const target = event.target.closest('[data-action]');
      if (target && !target.disabled) this.handleAction(target.dataset);
    });
    // Rê chuột lên món trong túi: hiện chênh lệch chỉ số (xanh tăng, đỏ giảm) trên bảng chỉ số
    panel.addEventListener('mouseover', (event) => this.showDiff(event.target?.closest?.('[data-item]')?.dataset?.item));
    panel.addEventListener('mouseout', () => this.showDiff(null));
    this.game.uiLayer.appendChild(panel);
    this.panel = panel;
    this.refresh();
  }

  /** Hiện (hoặc xóa khi `itemId` rỗng) chênh lệch chỉ số khi mặc món đó. Trả về bảng chênh lệch. */
  showDiff(itemId) {
    const diff = itemId && !this.game.equipment.isEquipped(itemId) ? this.game.equipment.previewDiff(itemId) : null;
    for (const el of this.panel?.querySelectorAll?.('[data-diff]') ?? []) {
      const value = diff?.[el.dataset.diff] ?? 0;
      const percent = el.dataset.diff === 'crit';
      if (!value) {
        el.textContent = '';
        el.className = 'diff';
      } else {
        const shown = percent ? `${+(Math.abs(value) * 100).toFixed(1)}%` : Math.abs(Math.round(value));
        el.textContent = `${value > 0 ? '+' : '-'}${shown}`;
        el.className = `diff ${value > 0 ? 'up' : 'down'}`;
      }
    }
    return diff;
  }

  exit() {
    this.panel?.remove();
    this.panel = null;
  }

  handleAction({ action, stat, skill, item, slot, branch }) {
    const { progression, equipment, shadows, scenes } = this.game;
    this.lastStat = null;
    this.message = '';
    const confirmed = this.confirmSell;
    this.confirmSell = null;
    if (action === 'stat') {
      if (progression.allocateStat(stat)) this.lastStat = stat;
    } else if (action === 'unlock') progression.unlockSkill(skill);
    else if (action === 'skill_up') progression.upgradeSkill(skill);
    else if (action === 'skill_branch') progression.chooseBranch(skill, branch);
    else if (action === 'skill_respec') {
      const refund = progression.respecSkills();
      this.message = refund ? `Đã đặt lại kỹ năng, hoàn ${refund} điểm.` : 'Không thể đặt lại kỹ năng.';
    }
    else if (action === 'equip') {
      // Món đang do quân bóng mang thì không mặc được; phải tháo ở Kho quân bóng trước
      if (shadows.getGearOwner(item)) return;
      equipment.equip(item);
    }
    else if (action === 'unequip') equipment.unequip(slot);
    else if (action === 'buy') this.message = this.buy(item);
    else if (action === 'sell') {
      // Bán không hoàn tác được: bấm lần hai mới bán
      if (confirmed !== item) this.confirmSell = item;
      else this.message = this.sell(item);
    }
    else if (action === 'enhance') this.message = this.enhance(item);
    else if (action === 'reforge') this.message = this.reforge(item);
    else if (action === 'reforge_keep') this.message = this.keepReforge();
    else if (action === 'reforge_drop') {
      this.pending = null;
      this.message = 'Đã bỏ kết quả tái rèn, giữ các dòng cũ.';
    }
    else if (action === 'shadows') {
      scenes.change('shadows', this.navParams());
      return;
    } else if (action === 'back') {
      this.back();
      return;
    }
    this.game.save(); // Mọi thay đổi chỉ số / kỹ năng / trang bị đều được lưu ngay
    this.refresh();
  }

  /** Mua một món ở cửa hàng; trả về dòng thông báo. */
  buy(id, rng = Math.random) {
    const floor = Math.max(1, this.game.tower.highestCleared);
    const result = this.game.shop.buy(id, this.game, { rng, floor });
    if (!result.ok) {
      return { gold: 'Không đủ vàng.', limit: 'Đã hết lượt mua hôm nay.', full: 'Kho đã đầy.', invalid: 'Món không tồn tại.' }[result.reason];
    }
    return `Đã mua ${result.name} (${result.price} vàng).`;
  }

  shopHtml() {
    const { shop, shadows } = this.game;
    if (!shop) return '';
    const rows = Object.entries(SHOP_ITEMS).map(([id, item]) => {
      const reason = shop.blocked(id, this.game);
      const have = item.give.book ? `đang có ${shadows.books[item.give.book]}` : item.give.stones ? `đang có ${shadows.stones}` : '';
      const left = item.daily ? `còn ${shop.remaining(id)}/${item.daily} hôm nay` : '';
      return `<li class="shop-item"><span>${item.name} <small>${[have, left].filter(Boolean).join(', ')}</small></span>
        <button class="menu-btn small forge-btn" data-action="buy" data-item="${id}" ${reason ? 'disabled' : ''}>Mua <small>${item.price} vàng</small></button></li>`;
    });
    return `
      <div class="status-box">
        <h3>Cửa hàng</h3>
        <ul class="card-list">${rows.join('')}</ul>
      </div>`;
  }

  /** Bán một món không ai mặc; trả về dòng thông báo. */
  sell(itemId) {
    const name = this.game.inventory.getItem(itemId)?.name ?? '';
    const result = sellItem(itemId, this.game);
    if (!result.ok) return { player: 'Hãy tháo món này trước khi bán.', taken: 'Quân bóng đang mang món này.', missing: 'Món đồ không có trong túi.' }[result.reason];
    if (this.pending?.itemId === itemId) this.pending = null;
    return `Đã bán ${name}, nhận ${result.gold} vàng.`;
  }

  /** Các bộ đang mặc và mốc thưởng (mốc đã đạt được tô sáng). */
  setsHtml(equipment) {
    const counts = countSets(SLOTS.map((slot) => equipment.getEquipped(slot)));
    return Object.entries(counts).map(([setId, count]) => {
      const set = SETS[setId];
      const tiers = set.tiers.map((tier) => `<small class="${count >= tier.pieces ? 'ok' : ''}">${tier.pieces} món: ${this.affixText(tier.bonus)}</small>`);
      return `<p class="set-line"><b>${set.name} (${count}/4)</b>${tiers.join('')}</p>`;
    }).join('');
  }

  /** Tái rèn một món: trừ vàng, tung dòng phụ mới và chờ người chơi Giữ / Bỏ. Trả về dòng thông báo. */
  reforge(itemId, rng = Math.random) {
    if (this.pending) return 'Hãy Giữ hoặc Bỏ kết quả tái rèn hiện tại trước.';
    const result = reforgeItem(itemId, this.game, rng);
    if (!result.ok) return { gold: 'Không đủ vàng để tái rèn.', missing: 'Món đồ không có trong túi.' }[result.reason];
    this.game.quests?.record('reforge');
    this.pending = { itemId, next: result.next };
    return `Tái rèn ${this.game.inventory.getItem(itemId).name} (mất ${result.cost} vàng). Giữ kết quả mới hay bỏ?`;
  }

  keepReforge() {
    if (!this.pending) return '';
    const { itemId, next } = this.pending;
    this.pending = null;
    return applyReforge(itemId, next, this.game) ? `Đã giữ các dòng mới cho ${this.game.inventory.getItem(itemId).name}.` : '';
  }

  /** Mô tả các dòng chỉ số phụ: "ATK +2, Chí mạng +1.5%". */
  affixText(lines) {
    const names = { atk: 'ATK', def: 'DEF', hp: 'HP' };
    const parts = Object.entries(lines ?? {}).map(([stat, value]) => (stat === 'crit'
      ? `Chí mạng +${+(value * 100).toFixed(1)}%` : `${names[stat]} +${value}`));
    return parts.length ? parts.join(', ') : '(trống)';
  }

  /** Cường hóa một món bằng vàng; trả về dòng thông báo. */
  enhance(itemId, rng = Math.random) {
    const result = enhanceItem(itemId, this.game, rng);
    if (result.ok) this.game.quests?.record('enhance');
    const name = this.game.inventory.getItem(itemId)?.name ?? '';
    if (!result.ok) {
      return { gold: 'Không đủ vàng để cường hóa.', max: 'Đã đạt cấp tối đa.', missing: 'Món đồ không có trong túi.' }[result.reason];
    }
    this.game.audio?.play(result.success ? 'success' : 'fail');
    return result.success
      ? `Cường hóa thành công! ${name} lên +${result.level}.`
      : `Cường hóa thất bại, ${name} giữ nguyên +${result.level} (mất ${result.cost} vàng).`;
  }

  refresh() {
    const { progression, equipment } = this.game;
    const stats = progression.getCombatStats(equipment.getBonus());
    const columns = () => [...(this.panel.querySelectorAll?.('.status-col') ?? [])];
    const scrolls = columns().map((col) => col.scrollTop);
    this.panel.innerHTML = `
      <h2 class="panel-title">NHÂN VẬT</h2>
      ${this.message ? `<p class="level-up">${this.message}</p>` : ''}
      <div class="status-layout">
        <section class="status-col">
          ${this.dollHtml(progression, equipment)}
          ${this.statusHtml(progression, stats)}
        </section>
        <section class="status-col">
          ${this.bagHtml(equipment)}
          ${this.shopHtml()}
          ${this.skillsHtml(progression)}
          ${this.shadowsHtml()}
        </section>
      </div>
      <div class="tower-footer">
        <span>Vàng: <b class="gold">${progression.gold}</b></span>
        <button class="menu-btn small" data-action="back">Quay lại tháp</button>
      </div>
    `;
    columns().forEach((col, i) => { col.scrollTop = scrolls[i] ?? 0; });
  }

  /**
   * Paper Doll: ảnh nhân vật gốc ở giữa, bốn ô trang bị đối xứng hai bên.
   * Bấm ô đang mặc để tháo. Ảnh nhân vật không đổi theo trang bị.
   */
  dollHtml(progression, equipment) {
    const slot = (name) => {
      const item = equipment.getEquipped(name);
      if (!item) return `<div class="doll-slot empty"><em>${SLOT_NAMES[name]}</em><small>Trống</small></div>`;
      const rarity = RARITIES[item.rarity];
      return `<button class="doll-slot worn" style="border-color:${rarity.color};box-shadow:0 0 10px ${rarity.color}55" data-action="unequip" data-slot="${name}" title="Bấm để tháo">
        <em>${SLOT_NAMES[name]}</em><b style="color:${rarity.color}">${this.itemName(item)}</b><small>${this.statsText(item)}</small></button>`;
    };
    const bonus = equipment.getBonus();
    return `
      <div class="status-box doll">
        <h3>Sung Jin-Woo <small class="exp-line">Cấp ${progression.level}   EXP ${progression.exp} / ${progression.expToNext}</small></h3>
        <div class="doll-grid">
          <div class="doll-side">${slot('helmet')}${slot('armor')}</div>
          <img class="hero-portrait" src="assets/sprites/player.png" alt="Sung Jin-Woo">
          <div class="doll-side">${slot('weapon')}${slot('accessory')}</div>
        </div>
        <p class="bonus-line">Cộng thêm: ATK +${bonus.atk}, DEF +${bonus.def}, HP +${bonus.hp}, Chí mạng +${(bonus.crit * 100).toFixed(0)}%</p>
        ${this.setsHtml(equipment)}
      </div>`;
  }

  statusHtml(progression, stats) {
    const canSpend = progression.statPoints > 0;
    const bonus = this.game.equipment.getBonus();
    const fromGear = { atk: bonus.atk, def: bonus.def, maxHp: bonus.hp, crit: bonus.crit };
    const rows = Object.entries(STAT_POINT_VALUES).map(([key, def]) => {
      const format = (v) => (def.percent ? `${+(v * 100).toFixed(1)}%` : `${Math.round(v)}`);
      const value = def.percent ? `${(stats[key] * 100).toFixed(1)}%` : Math.round(stats[key]);
      // Chí mạng có trần nên mức tăng thật có thể nhỏ hơn giá trị mỗi điểm
      const gain = def.percent ? Math.max(0, Math.min(def.perPoint, PROGRESSION.maxCrit - stats[key])) : def.perPoint;
      const gear = fromGear[key] ? `<small class="gear">đồ +${format(fromGear[key])}</small>` : '';
      const added = this.lastStat === key ? `<small class="added">vừa +${format(def.perPoint)}</small>` : '';
      const preview = canSpend ? `<small class="preview">(+${format(gain)})</small>` : '';
      return `<li><span>${def.label}</span>${gear}${added}<b>${value}</b><small class="diff" data-diff="${key}"></small>${preview}
        <button class="plus-btn" data-action="stat" data-stat="${key}" aria-label="Cộng ${def.label}" ${canSpend ? '' : 'disabled'}>+</button></li>`;
    });
    return `
      <div class="status-box">
        <h3>Cấp ${progression.level} <small class="exp-line">EXP ${progression.exp} / ${progression.expToNext}</small></h3>
        <p>Điểm chỉ số: <b class="exp">${progression.statPoints}</b></p>
        <ul class="stat-list">${rows.join('')}</ul>
      </div>`;
  }

  skillsHtml(progression) {
    const rows = SKILL_BAR.map((id) => {
      const cost = SKILL_UNLOCK_COST[id];
      const unlocked = progression.isSkillUnlocked(id);
      const skill = resolveSkill(SKILLS[id], progression.getSkillLevel(id), progression.getSkillBranch(id));
      const action = unlocked || cost === undefined
        ? '<small class="ok">✓ Đã mở</small>'
        : `<button class="menu-btn small" data-action="unlock" data-skill="${id}" ${progression.canUnlockSkill(id) ? '' : 'disabled'}>Mở (${cost} điểm)</button>`;
      return `<li class="skill-card" style="border-left-color:${skill.effect.color}">
        <div><span><kbd>${skill.key.replace('Key', '')}</kbd> <b>${skill.name}</b></span>${action}</div>
        <p>${skill.description}</p>
        <small>${skill.damageMultiplier > 0 ? `Sát thương x${skill.damageMultiplier}, ` : ''}${skill.mpCost} MP, hồi ${skill.cooldown} giây</small>
        ${progression.isSkillUnlocked(id) && isUpgradable(id) ? this.skillUpgradeHtml(progression, id) : ''}</li>`;
    });
    const respec = progression.spentSkillPoints() > 0
      ? `<button class="menu-btn small" data-action="skill_respec" ${progression.canRespecSkills() ? '' : 'disabled'}>Đặt lại kỹ năng (${SKILL_LEVELING.respecGold} vàng, hoàn ${progression.spentSkillPoints()} điểm)</button>`
      : '';
    return `
      <div class="status-box">
        <h3>Kỹ năng</h3>
        <p>Điểm kỹ năng: <b class="exp">${progression.skillPoints}</b></p>
        <ul class="card-list">${rows.join('')}</ul>
        ${respec}
      </div>`;
  }

  /** Cấp, nút nâng cấp và lựa chọn nhánh của một kỹ năng đã mở. */
  skillUpgradeHtml(progression, id) {
    const level = progression.getSkillLevel(id);
    const cost = upgradeCost(id, level);
    const up = cost === null
      ? '<small class="ok">Cấp tối đa</small>'
      : `<button class="menu-btn small" data-action="skill_up" data-skill="${id}" ${progression.canUpgradeSkill(id) ? '' : 'disabled'}>Nâng cấp (${cost} điểm)</button>`;
    const chosen = getBranch(id, progression.getSkillBranch(id));
    let branches = '';
    if (chosen) {
      branches = `<p class="skill-branch"><b>Nhánh: ${chosen.name}</b> - ${chosen.description}</p>`;
    } else if (level >= SKILL_LEVELING.branchLevel) {
      branches = `<div class="skill-branches">${getBranches(id).map((b) => `
        <button class="menu-btn small" data-action="skill_branch" data-skill="${id}" data-branch="${b.id}" title="${b.description}" ${progression.canChooseBranch(id, b.id) ? '' : 'disabled'}>
          ${b.name} (${SKILL_LEVELING.branchCost} điểm)<br><small>${b.description}</small></button>`).join('')}</div>`;
    } else {
      branches = `<small>Cấp ${SKILL_LEVELING.branchLevel}: chọn nhánh chuyên hóa.</small>`;
    }
    return `<div class="skill-upgrade"><span>Cấp <b>${level}/${SKILL_LEVELING.maxLevel}</b></span>${up}</div>${branches}`;
  }

  bagHtml(equipment) {
    const order = Object.keys(RARITIES);
    const items = this.game.inventory.list().sort((a, b) => SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot)
      || order.indexOf(b.rarity) - order.indexOf(a.rarity));
    const rows = items.map((item) => {
      const worn = equipment.isEquipped(item.id);
      const owner = this.game.shadows.getGearOwner(item.id);
      const button = worn
        ? '<small class="ok">✓ Đang mặc</small>'
        : owner
          ? `<small>${owner.name} đang mang</small>`
          : `<button class="menu-btn small" data-action="equip" data-item="${item.id}">Mặc</button>`;
      const sell = worn || owner ? '' : `<button class="menu-btn small forge-btn" data-action="sell" data-item="${item.id}">${
        this.confirmSell === item.id ? 'Bấm lần nữa để bán' : 'Bán'} <small>${sellPrice(item.id, this.game.inventory)} vàng</small></button>`;
      return `<li class="bag-item ${worn ? 'worn' : ''}" data-item="${item.id}"><em>${SLOT_NAMES[item.slot]}</em>${this.itemLabel(item)}
        <span class="bag-actions">${button}${this.enhanceButton(item.id)}${this.reforgeButton(item.id)}${sell}</span>${this.reforgeBlock(item.id)}</li>`;
    });
    return `
      <div class="status-box">
        <h3>Túi đồ <small class="exp-line">${items.length} / ${LOOT.bagLimit}</small></h3>
        <ul class="card-list">${rows.join('') || '<li><small>Chưa có trang bị. Thắng tầng để nhận.</small></li>'}</ul>
      </div>`;
  }

  /** Nút cường hóa: ghi rõ cấp tiếp theo, giá và tỉ lệ thành công. */
  enhanceButton(itemId) {
    const info = getEnhanceInfo(itemId, this.game);
    if (!info) return '';
    if (info.maxed) return '<small class="ok">+MAX</small>';
    const poor = this.game.progression.gold < info.cost;
    return `<button class="menu-btn small forge-btn" data-action="enhance" data-item="${itemId}" ${poor ? 'disabled' : ''}
      title="Thất bại: giữ nguyên cấp, mất vàng">Cường hóa +${info.level + 1} <small>${info.cost} vàng, ${Math.round(info.rate * 100)}%</small></button>`;
  }

  /** Nút tái rèn: ghi giá vàng. Đang chờ Giữ / Bỏ một món thì khóa nút của các món khác. */
  reforgeButton(itemId) {
    const info = getReforgeInfo(itemId, this.game);
    if (!info) return '';
    const locked = Boolean(this.pending) || this.game.progression.gold < info.cost;
    return `<button class="menu-btn small forge-btn" data-action="reforge" data-item="${itemId}" ${locked ? 'disabled' : ''}
      title="Tung lại các dòng chỉ số phụ">Tái rèn <small>${info.cost} vàng</small></button>`;
  }

  /** Dòng phụ hiện tại và (nếu đang chờ) kết quả mới để so sánh. */
  reforgeBlock(itemId) {
    const info = getReforgeInfo(itemId, this.game);
    if (!info) return '';
    const current = Object.keys(info.affixes).length ? `<small>Dòng tái rèn: ${this.affixText(info.affixes)}</small>` : '';
    const waiting = this.pending?.itemId === itemId;
    if (!current && !waiting) return '';
    const next = waiting ? `<small>Kết quả mới: <b class="exp">${this.affixText(this.pending.next)}</b></small>
      <span class="bag-actions"><button class="menu-btn small" data-action="reforge_keep">Giữ kết quả mới</button>
      <button class="menu-btn small" data-action="reforge_drop">Bỏ</button></span>` : '';
    return `<div class="reforge-line">${current}${next}</div>`;
  }

  shadowsHtml() {
    const { shadows } = this.game;
    return `
      <div class="status-box">
        <h3>Quân bóng</h3>
        <p>Kho: <b class="exp">${shadows.size}/${shadows.storageSize}</b>   Đội thường: <b class="exp">${shadows.squad.length}/${shadows.getCapacity('normal', this.game.progression.level)}</b></p>
        <button class="menu-btn small" data-action="shadows">Mở kho quân bóng (V)</button>
      </div>`;
  }

  /** Tên món đồ tô màu theo độ hiếm, kèm chỉ số. */
  itemLabel(item) {
    const rarity = RARITIES[item.rarity];
    return `<span class="item-name" style="color:${rarity.color}">${this.itemName(item)}
      <small>(${rarity.name}${item.set ? `, ${SETS[item.set].name}` : ''}) ${this.statsText(item)}</small><small class="desc">${item.description}</small></span>`;
  }

  /** Tên kèm cấp cường hóa (+N) nếu có. */
  itemName(item) {
    const level = this.game.inventory.getLevel(item.id);
    return level > 0 ? `${item.name} +${level}` : item.name;
  }

  /** Chỉ số thực tế của món (đã tính cường hóa). */
  statsText(item) {
    const stats = this.game.inventory.getStats(item.id) ?? item;
    const parts = [];
    if (stats.atk) parts.push(`ATK +${stats.atk}`);
    if (stats.def) parts.push(`DEF +${stats.def}`);
    if (stats.hp) parts.push(`HP +${stats.hp}`);
    if (stats.crit) parts.push(`Chí mạng +${+(stats.crit * 100).toFixed(1)}%`);
    return parts.join(', ');
  }

  /** Tham số chuyển scene: giữ `from: 'hub'` để các màn nối nhau vẫn quay về Sảnh. */
  navParams() {
    return this.from ? { from: this.from } : undefined;
  }

  /** Thoát: về Sảnh nếu được mở từ Sảnh, ngược lại về Tháp. */
  back() {
    if (this.from === 'hub') this.game.scenes.change('hub', { from: 'inventory' });
    else this.game.scenes.change('tower');
  }

  update() {
    const { input, scenes } = this.game;
    if (input.wasPressed('KeyV')) scenes.change('shadows', this.navParams());
    else if (input.wasPressed('Escape') || input.wasPressed('KeyC')) this.back();
  }

  render(ctx) {
    const { width, height } = this.game;
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, '#120d26');
    gradient.addColorStop(1, '#07060d');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
  }
}
