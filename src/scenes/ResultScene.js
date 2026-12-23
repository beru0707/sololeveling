// Màn kết quả sau trận: chiến thắng hoặc thất bại, EXP, vàng, trang bị và các nút tiếp tục.
// Nhận `summary` từ TowerSystem.resolveBattle(); không tự tính toán gì.

import { EQUIPMENT, RARITIES } from '../data/equipmentData.js';
import { SHADOW_EXP_BOOKS, EVOLUTION_ITEMS } from '../data/shadowData.js';
import { MODES } from '../data/modeData.js';
import { STONE } from '../data/ascensionData.js';

export class ResultScene {
  constructor(game) {
    this.game = game;
    this.panel = null;
    this.summary = null;
  }

  enter({ summary }) {
    this.summary = summary;
    const panel = document.createElement('div');
    panel.className = 'result-panel';
    panel.innerHTML = summary.mode ? this.buildModeHtml(summary) : this.buildHtml(summary);
    panel.addEventListener('click', (event) => {
      const action = event.target.closest('[data-action]')?.dataset.action;
      if (action) this.handleAction(action);
    });
    this.game.uiLayer.appendChild(panel);
    this.panel = panel;
    if (summary.levelUp?.levelsGained > 0) this.game.audio?.play('levelUp');
  }

  exit() {
    this.panel?.remove();
    this.panel = null;
  }

  buildHtml(s) {
    const title = s.victory ? 'CHIẾN THẮNG' : 'THẤT BẠI';
    const tile = (label, value, cls, detail) =>
      `<li><small>${label}</small><b class="${cls}">${value}</b><span>${detail}</span></li>`;
    const tiles = [tile('Quái đã hạ', s.kills, '', '')];
    if (s.victory) {
      tiles.push(tile('EXP', `+${s.exp}`, 'exp', `quái ${s.killExp}, tầng ${s.floorExp}${s.replay ? ', chơi lại nên giảm' : ''}`));
      tiles.push(tile('Vàng', `+${s.gold}`, 'gold', `quái ${s.killGold}, tầng ${s.floorGold}`));
    } else {
      tiles.push(tile('EXP giữ lại', `+${s.exp}`, 'exp', 'một nửa số đã kiếm'));
      tiles.push(tile('Vàng giữ lại', `+${s.gold}`, 'gold', 'một nửa số đã kiếm'));
    }

    const highlights = [];
    const up = s.levelUp;
    if (up && up.levelsGained > 0) {
      highlights.push(`<p class="highlight level"><b>LÊN CẤP! ${up.from} → ${up.to}</b>
        <span>+${up.statPointsGained} điểm chỉ số, +${up.skillPointsGained} điểm kỹ năng</span></p>`);
    }
    if (s.victory) {
      s.equipment.forEach((id) => {
        const item = EQUIPMENT[id];
        if (!item) return;
        const rarity = RARITIES[item.rarity];
        highlights.push(`<p class="highlight" style="border-color:${rarity.color}"><span>Trang bị mới (${rarity.name})</span>
          <b style="color:${rarity.color}">${item.name}</b></p>`);
      });
      for (const drop of s.drops ?? []) {
        const item = EQUIPMENT[drop.baseId];
        const rarity = RARITIES[item.rarity];
        const note = drop.sold ? ` <small>(túi đầy, đổi ${drop.sold} vàng)</small>` : '';
        highlights.push(`<p class="highlight" style="border-color:${rarity.color}"><span>Đồ rơi (${rarity.name})</span>
          <b style="color:${rarity.color}">${item.name}${note}</b></p>`);
      }
    }
    if (s.victory && s.stones > 0) highlights.push(`<p class="highlight"><span>${STONE.name}</span><b class="exp">+${s.stones}</b></p>`);
    for (const x of s.extracted ?? []) {
      highlights.push(`<p class="highlight level"><span>Trích xuất bóng${x.boss ? ' (boss)' : ''}</span><b>${x.name} [${x.rankName}]</b></p>`);
    }
    if (s.victory && s.towerComplete) highlights.push('<p class="highlight unlock"><b>Bạn đã chinh phục toàn bộ tháp của phiên bản này!</b></p>');
    else if (s.victory && s.firstClear) highlights.push(`<p class="highlight unlock"><b>Đã mở khóa Tầng ${s.nextFloor}.</b></p>`);

    const extras = [];
    const bookNames = Object.entries(s.books ?? {}).filter(([, n]) => n > 0)
      .map(([id, n]) => `${SHADOW_EXP_BOOKS[id].name} x${n}`);
    if (s.victory && bookNames.length > 0) extras.push(`<p>Sách EXP quân bóng: <b class="exp">${bookNames.join(', ')}</b></p>`);
    if ((s.shadowLevelUps ?? []).length > 0) {
      extras.push(`<p>Quân bóng lên cấp: ${s.shadowLevelUps.map((x) => `${x.name} (Lv ${x.level})`).join(', ')}</p>`);
    }

    const button = (action, label, primary) =>
      `<button class="menu-btn${primary ? ' primary' : ''}" data-action="${action}">${label}</button>`;
    const buttons = s.victory
      ? button('tower', s.towerComplete ? 'Về tháp' : 'Tiếp tục', true) + button('retry', 'Chơi lại tầng này')
      : button('retry', 'Thử lại', true) + button('tower', 'Về tháp');

    return `
      <div class="result-card ${s.victory ? 'victory' : 'defeat'}">
        <h2 class="result-title ${s.victory ? 'victory' : 'defeat'}">${title}</h2>
        <p class="result-floor">Tầng ${s.floor}: ${s.floorName}</p>
        <ul class="loot">${tiles.join('')}</ul>
        ${highlights.join('')}
        <div class="result-extras">${extras.join('')}</div>
        <div class="result-buttons">${buttons}</div>
      </div>
    `;
  }

  /** Kết quả của chế độ thử thách. */
  buildModeHtml(s) {
    const mode = MODES[s.mode];
    const progress = {
      endless: `Qua ${s.cleared} đợt`,
      boss_rush: `Hạ ${s.cleared} boss`,
      arena: `Trụ được ${s.time} giây`,
    }[s.mode];
    const title = s.mode === 'endless' ? 'KẾT THÚC LƯỢT' : s.victory ? 'CHIẾN THẮNG' : 'THẤT BẠI';
    const good = s.victory || s.cleared > 0;
    const list = (map, table) => Object.entries(map).map(([id, n]) => `${table[id].name} x${n}`).join(', ');
    const highlights = [];
    if (s.levelUp?.levelsGained > 0) highlights.push(`<p class="highlight level"><b>LÊN CẤP! ${s.levelUp.from} → ${s.levelUp.to}</b></p>`);
    if (Object.keys(s.items).length) highlights.push(`<p class="highlight"><span>Vật phẩm tiến hóa</span><b>${list(s.items, EVOLUTION_ITEMS)}</b></p>`);
    if (s.newTitles.length) highlights.push(`<p class="highlight level"><span>Danh hiệu mới</span><b>${s.newTitles.join(', ')}</b></p>`);
    if (s.newRecord) highlights.push('<p class="highlight unlock"><b>Kỷ lục mới!</b></p>');
    const extras = [];
    if (Object.keys(s.books).length) extras.push(`<p>Sách EXP quân bóng: <b class="exp">${list(s.books, SHADOW_EXP_BOOKS)}</b></p>`);
    if (s.shadowLevelUps.length) extras.push(`<p>${s.shadowLevelUps.length} quân bóng lên cấp</p>`);
    return `
      <div class="result-card">
        <h2 class="result-title ${good ? 'victory' : 'defeat'}">${title}</h2>
        <p class="result-floor">${mode.name}: ${progress}</p>
        <ul class="loot">
          <li><small>Quái đã hạ</small><b>${s.kills}</b></li>
          <li><small>EXP</small><b class="exp">+${s.exp}</b></li>
          <li><small>Vàng</small><b class="gold">+${s.gold}</b></li>
        </ul>
        ${highlights.join('')}
        <div class="result-extras">${extras.join('')}</div>
        <div class="result-buttons">
          <button class="menu-btn primary" data-action="challenge">Về Thử thách</button>
          <button class="menu-btn" data-action="retry">Chơi lại</button>
        </div>
      </div>`;
  }

  handleAction(action) {
    const { scenes } = this.game;
    if (action === 'retry' && this.summary.mode) scenes.change('challenge_battle', { mode: this.summary.mode });
    else if (action === 'challenge') scenes.change('challenge');
    else if (action === 'retry') scenes.change('battle', { floor: this.summary.floor });
    else if (action === 'tower') scenes.change('tower');
  }

  update() {
    // Enter = lựa chọn đầu tiên (Tiếp tục khi thắng, Thử lại khi thua)
    if (this.game.input.wasPressed('Enter')) {
      if (this.summary.mode) this.handleAction('challenge');
      else this.handleAction(this.summary.victory ? 'tower' : 'retry');
    }
  }

  render(ctx) {
    const { width, height } = this.game;
    const tint = this.summary?.victory ? '#1a1533' : '#2a0f1a';
    const gradient = ctx.createRadialGradient(width / 2, height / 2, 20, width / 2, height / 2, width / 1.4);
    gradient.addColorStop(0, tint);
    gradient.addColorStop(1, '#07060d');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
  }
}
