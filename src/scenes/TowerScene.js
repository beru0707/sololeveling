// Màn tháp: danh sách tầng (khóa/mở/đã qua), thông tin tầng đang chọn và nút vào chiến đấu.
// Giao diện bằng HTML/CSS; dữ liệu đọc từ TowerSystem và towerData.

import { REPLAY_EXP_RATIO } from '../data/progressionData.js';
import { LOOT } from '../data/lootData.js';
import { MONSTERS } from '../data/monsterData.js';
import { BOSSES } from '../data/bossData.js';
import { CREATURE_SPRITES } from '../data/assetManifest.js';
import { EQUIPMENT, RARITIES, SLOT_NAMES } from '../data/equipmentData.js';
import { SHADOW_EXP_BOOKS } from '../data/shadowData.js';
import { TOWER_REGIONS, regionIndexOf } from '../data/towerData.js';

export class TowerScene {
  constructor(game) {
    this.game = game;
    this.panel = null;
    this.selected = 1;
    this.region = 0;
  }

  enter() {
    const { tower } = this.game;
    this.selected = tower.isUnlocked(tower.currentFloor) ? tower.currentFloor : tower.highestUnlocked;
    this.region = regionIndexOf(this.selected);

    const panel = document.createElement('div');
    panel.className = 'tower-panel';
    panel.innerHTML = `
      <h2 class="panel-title">THÁP BÓNG TỐI</h2>
      <div class="tower-layout">
        <div class="floor-column">
          <div class="region-tabs" data-role="regions"></div>
          <button class="menu-btn small jump-btn" data-action="jump">Tới tầng mới nhất</button>
          <div class="floor-list" data-role="list"></div>
        </div>
        <div class="floor-detail" data-role="detail"></div>
      </div>
      <div class="tower-footer">
        <div class="profile" data-role="profile"></div>
        <nav class="footer-nav">
          <button class="menu-btn small" data-action="character">Nhân vật (C)<i class="dot" data-role="dot"></i></button>
          <button class="menu-btn small" data-action="shadows">Quân bóng (V)</button>
          <button class="menu-btn small" data-action="challenge">Thử thách (T)</button>
          <button class="menu-btn small" data-action="menu">Về Sảnh</button>
        </nav>
      </div>
    `;
    panel.addEventListener('click', (event) => this.handleClick(event));
    this.game.uiLayer.appendChild(panel);
    this.panel = panel;
    this.refresh();
    // 100 tầng: cuộn danh sách tới tầng đang chọn
    panel.querySelector('.floor-btn.selected')?.scrollIntoView?.({ block: 'center' });
  }

  exit() {
    this.panel?.remove();
    this.panel = null;
  }

  handleClick(event) {
    const target = event.target.closest('[data-action]');
    if (!target || target.disabled) return;
    const { action } = target.dataset;
    if (action === 'select') {
      this.selected = Number(target.dataset.floor);
      this.refresh();
    } else if (action === 'region') {
      this.region = Number(target.dataset.region);
      this.refresh();
      this.panel.querySelector('[data-role="list"]').scrollTop = 0;
    } else if (action === 'jump') {
      const { tower } = this.game;
      this.selected = tower.highestUnlocked;
      this.region = regionIndexOf(this.selected);
      this.refresh();
      this.panel.querySelector('.floor-btn.selected')?.scrollIntoView?.({ block: 'center' });
    } else if (action === 'fight') {
      this.startBattle();
    } else if (action === 'character') {
      this.game.scenes.change('inventory');
    } else if (action === 'shadows') {
      this.game.scenes.change('shadows');
    } else if (action === 'challenge') {
      this.game.scenes.change('challenge');
    } else if (action === 'menu') {
      this.game.scenes.change('hub', { from: 'tower' });
    }
  }

  startBattle() {
    const { tower, scenes } = this.game;
    if (!tower.selectFloor(this.selected)) return;
    scenes.change('battle', { floor: this.selected });
  }

  refresh() {
    this.renderList();
    this.renderDetail();
    this.renderProfile();
  }

  renderProfile() {
    const { progression } = this.game;
    const { level, exp, expToNext, gold, statPoints, skillPoints } = progression;
    const badge = (n, label) => (n > 0 ? `<span class="badge" title="Chưa dùng">${n} ${label}</span>` : '');
    this.panel.querySelector('[data-role="profile"]').innerHTML = `
      <b class="profile-level">Cấp ${level}</b>
      <span class="profile-exp">
        <span class="meter"><span style="width:${Math.min(100, (exp / expToNext) * 100)}%"></span></span>
        <small>EXP ${exp}/${expToNext}</small>
      </span>
      <span>Vàng <b class="gold">${gold}</b></span>
      ${badge(statPoints, 'điểm chỉ số')}${badge(skillPoints, 'điểm kỹ năng')}
    `;
    const dot = this.panel.querySelector('[data-role="dot"]');
    dot.className = statPoints + skillPoints > 0 ? 'dot on' : 'dot';
  }

  renderRegions() {
    const { tower } = this.game;
    this.panel.querySelector('[data-role="regions"]').innerHTML = TOWER_REGIONS.map((region) => {
      const locked = !tower.isUnlocked(region.from);
      const classes = ['region-tab'];
      if (region.index === this.region) classes.push('active');
      if (locked) classes.push('locked');
      return `<button class="${classes.join(' ')}" data-action="region" data-region="${region.index}" title="${region.name} (tầng ${region.from}-${region.to})" ${locked ? 'disabled' : ''}>${region.label.replace('Vùng ', '')}</button>`;
    }).join('');
  }

  renderList() {
    const { tower } = this.game;
    this.renderRegions();
    const region = TOWER_REGIONS[this.region];
    const list = this.panel.querySelector('[data-role="list"]');
    const scroll = list.scrollTop; // Giữ vị trí cuộn khi bấm chọn tầng
    const buttons = [`<div class="region-title"><b>${region.label}</b>: ${region.name}<small>Tầng ${region.from}-${region.to}</small></div>`];
    // Tầng cao nằm trên cùng như một tòa tháp
    for (let floor = region.to; floor >= region.from; floor -= 1) {
      const locked = !tower.isUnlocked(floor);
      const cleared = floor <= tower.highestCleared;
      const classes = ['floor-btn'];
      if (floor === this.selected) classes.push('selected');
      if (cleared) classes.push('cleared');
      if (tower.isBossFloor(floor)) classes.push('boss');
      if (locked) classes.push('locked');
      const tag = tower.isBossFloor(floor) ? '<em>BOSS</em>' : '';
      const mark = locked ? '🔒' : cleared ? '✓' : '⚔';
      const state = locked ? 'Khóa' : cleared ? 'Đã qua' : 'Mở';
      buttons.push(
        `<button class="${classes.join(' ')}" data-action="select" data-floor="${floor}" title="${state}" aria-label="Tầng ${floor}, ${state}" ${locked ? 'disabled' : ''}>`
        + `<b>${floor}</b><span>${tower.getFloor(floor).name}</span>${tag}<small>${mark}&#xFE0E;</small></button>`,
      );
    }
    list.innerHTML = buttons.join('');
    list.scrollTop = scroll;
  }

  renderDetail() {
    const { tower } = this.game;
    const data = tower.getFloor(this.selected);
    const boss = data.boss ? BOSSES[data.boss] : null;
    const chip = (name, color, extra = '') => `<li class="chip ${extra}"><i style="background:${color}"></i>${name}</li>`;
    const enemies = [
      boss ? chip(`Boss: ${boss.name}`, boss.color, 'chip-boss') : '',
      ...data.monsters.map((entry) => chip(MONSTERS[entry.type].name, MONSTERS[entry.type].color)),
    ].join('');

    const books = Object.entries(data.bookReward ?? {})
      .map(([id, n]) => `${SHADOW_EXP_BOOKS[id].name} x${n}`).join(', ');
    const art = boss ?? MONSTERS[data.monsters[0].type];
    const bossArt = boss?.sprite ? CREATURE_SPRITES[boss.sprite] : null;
    const region = TOWER_REGIONS[regionIndexOf(data.floor)];
    let equip = '';
    const item = data.equipmentReward ? EQUIPMENT[data.equipmentReward] : null;
    if (item) {
      const rarity = RARITIES[item.rarity];
      const claimed = tower.claimedEquipment.has(item.id);
      equip = `<section class="first-clear">
        <h4>Phần thưởng đặc biệt <small>lần thắng đầu</small></h4>
        <p class="reward-item ${claimed ? 'claimed' : ''}" style="border-color:${rarity.color}">
        <span>${SLOT_NAMES[item.slot]}: <b style="color:${rarity.color}">${item.name}</b> (${rarity.name})</span>
        <small>${claimed ? '✓ Đã nhận' : 'Chưa nhận'}</small></p></section>`;
    }
    const cleared = this.selected <= tower.highestCleared;

    this.panel.querySelector('[data-role="detail"]').innerHTML = `
      <div class="floor-art ${boss ? 'is-boss' : ''} ${bossArt ? 'has-art' : ''}" style="--art:${art.color}">
        ${bossArt ? `<img class="art-sprite" src="${bossArt.src}" alt="${boss.name}">` : `<span class="art-emblem" aria-hidden="true">${boss ? '♛' : '☠'}</span>`}
        <span class="art-name">${boss ? `Boss: ${boss.name}` : art.name}</span>
        <small>${region.label}: ${region.name}</small>
      </div>
      <header class="detail-head">
        <div><small>Tầng ${data.floor}${cleared ? ', đã qua' : ''}</small><h3>${data.name}</h3></div>
        <span class="type-tag ${boss ? 'is-boss' : ''}">${boss ? 'Tầng boss' : 'Tầng thường'}</span>
      </header>
      <section>
        <h4>Kẻ địch <small>${data.monsterCount} quái thường${boss ? ' và 1 boss' : ''}</small></h4>
        <ul class="chips">${enemies}</ul>
      </section>
      <section>
        <h4>Thưởng hoàn thành</h4>
        <ul class="chips">
          <li class="chip"><b class="exp">${Math.round(data.expReward * this.game.tower.expMultiplier(data.floor))} EXP</b>${cleared ? ` <small>(chơi lại: ${Math.round(REPLAY_EXP_RATIO * 100)}% EXP)</small>` : ''}</li>
          <li class="chip"><b class="gold">${data.goldReward} vàng</b></li>
          ${books ? `<li class="chip">${books}</li>` : ''}
          <li class="chip">Đồ rơi: ${Math.round(LOOT.dropChance[boss ? 'boss' : 'normal'] * 100)}%</li>
        </ul>
      </section>
      ${equip}
      <button class="menu-btn primary cta" data-action="fight">CHIẾN ĐẤU <kbd>Enter</kbd></button>
    `;
  }

  update() {
    const { input } = this.game;
    if (input.wasPressed('Enter')) this.startBattle();
    else if (input.wasPressed('KeyC')) this.game.scenes.change('inventory');
    else if (input.wasPressed('KeyV')) this.game.scenes.change('shadows');
    else if (input.wasPressed('KeyT')) this.game.scenes.change('challenge');
    else if (input.wasPressed('Escape')) this.game.scenes.change('hub', { from: 'tower' });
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
