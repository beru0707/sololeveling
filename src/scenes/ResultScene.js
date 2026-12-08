// Màn kết quả sau trận: chiến thắng hoặc thất bại, EXP, vàng, trang bị và các nút tiếp tục.
// Nhận `summary` từ TowerSystem.resolveBattle(); không tự tính toán gì.

import { EQUIPMENT, RARITIES } from '../data/equipmentData.js';
import { SHADOW_EXP_BOOKS } from '../data/shadowData.js';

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
    panel.innerHTML = this.buildHtml(summary);
    panel.addEventListener('click', (event) => {
      const action = event.target.closest('[data-action]')?.dataset.action;
      if (action) this.handleAction(action);
    });
    this.game.uiLayer.appendChild(panel);
    this.panel = panel;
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
      tiles.push(tile('EXP', `+${s.exp}`, 'exp', `quái ${s.killExp}, tầng ${s.floorExp}`));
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

  handleAction(action) {
    const { scenes } = this.game;
    if (action === 'retry') scenes.change('battle', { floor: this.summary.floor });
    else if (action === 'tower') scenes.change('tower');
  }

  update() {
    // Enter = lựa chọn đầu tiên (Tiếp tục khi thắng, Thử lại khi thua)
    if (this.game.input.wasPressed('Enter')) {
      this.handleAction(this.summary.victory ? 'tower' : 'retry');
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
