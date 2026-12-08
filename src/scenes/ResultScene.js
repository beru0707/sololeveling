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
    const titleClass = s.victory ? 'victory' : 'defeat';
    const rows = [`<li>Quái đã hạ: <b>${s.kills}</b></li>`];
    if (s.victory) {
      rows.push(`<li>EXP: <b class="exp">${s.exp}</b> (quái ${s.killExp} + hoàn thành tầng ${s.floorExp})</li>`);
      rows.push(`<li>Vàng: <b class="gold">${s.gold}</b> (quái ${s.killGold} + hoàn thành tầng ${s.floorGold})</li>`);
      s.equipment.forEach((id) => {
        const item = EQUIPMENT[id];
        if (item) rows.push(`<li>Trang bị mới: <b style="color:${RARITIES[item.rarity].color}">${item.name}</b> (${RARITIES[item.rarity].name})</li>`);
      });
    } else {
      rows.push(`<li>EXP giữ lại: <b class="exp">${s.exp}</b> (một nửa số đã kiếm)</li>`);
      rows.push(`<li>Vàng giữ lại: <b class="gold">${s.gold}</b></li>`);
    }

    const bookNames = Object.entries(s.books ?? {}).filter(([, n]) => n > 0)
      .map(([id, n]) => `${SHADOW_EXP_BOOKS[id].name} x${n}`);
    if (s.victory && bookNames.length > 0) rows.push(`<li>Sách EXP quân bóng: <b class="exp">${bookNames.join(', ')}</b></li>`);

    const up = s.levelUp;
    const levelNote = up && up.levelsGained > 0
      ? `<p class="level-up">LÊN CẤP! ${up.from} → ${up.to}  (+${up.statPointsGained} điểm chỉ số, +${up.skillPointsGained} điểm kỹ năng)</p>`
      : '';

    const shadowNote = (s.shadowLevelUps ?? []).length > 0
      ? `<p class="level-up">Quân bóng lên cấp: ${s.shadowLevelUps.map((x) => `${x.name} (Lv ${x.level})`).join(', ')}</p>`
      : '';

    let note = '';
    if (s.victory && s.towerComplete) note = '<p class="result-note">Bạn đã chinh phục toàn bộ tháp của phiên bản này!</p>';
    else if (s.victory && s.firstClear) note = `<p class="result-note">Đã mở khóa Tầng ${s.nextFloor}.</p>`;

    const buttons = s.victory
      ? `<button class="menu-btn" data-action="tower">${s.towerComplete ? 'Về tháp' : 'Tiếp tục'}</button>
         <button class="menu-btn" data-action="retry">Chơi lại tầng này</button>`
      : `<button class="menu-btn" data-action="retry">Thử lại</button>
         <button class="menu-btn" data-action="tower">Về tháp</button>`;

    return `
      <h2 class="result-title ${titleClass}">${title}</h2>
      <p class="result-floor">Tầng ${s.floor}: ${s.floorName}</p>
      <ul class="result-list">${rows.join('')}</ul>
      ${levelNote}
      ${shadowNote}
      ${note}
      <div class="result-buttons">${buttons}</div>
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
