// Màn tháp: danh sách tầng (khóa/mở/đã qua), thông tin tầng đang chọn và nút vào chiến đấu.
// Giao diện bằng HTML/CSS; dữ liệu đọc từ TowerSystem và towerData.

import { MONSTERS } from '../data/monsterData.js';
import { BOSSES } from '../data/bossData.js';

export class TowerScene {
  constructor(game) {
    this.game = game;
    this.panel = null;
    this.selected = 1;
  }

  enter() {
    const { tower } = this.game;
    this.selected = tower.isUnlocked(tower.currentFloor) ? tower.currentFloor : tower.highestUnlocked;

    const panel = document.createElement('div');
    panel.className = 'tower-panel';
    panel.innerHTML = `
      <h2 class="panel-title">THÁP BÓNG TỐI</h2>
      <div class="tower-layout">
        <div class="floor-list" data-role="list"></div>
        <div class="floor-detail" data-role="detail"></div>
      </div>
      <div class="tower-footer">
        <span data-role="profile"></span>
        <span>
          <button class="menu-btn small" data-action="character">Nhân vật (C)</button>
          <button class="menu-btn small" data-action="shadows">Quân bóng (V)</button>
          <button class="menu-btn small" data-action="menu">Về menu</button>
        </span>
      </div>
    `;
    panel.addEventListener('click', (event) => this.handleClick(event));
    this.game.uiLayer.appendChild(panel);
    this.panel = panel;
    this.refresh();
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
    } else if (action === 'fight') {
      this.startBattle();
    } else if (action === 'character') {
      this.game.scenes.change('inventory');
    } else if (action === 'shadows') {
      this.game.scenes.change('shadows');
    } else if (action === 'menu') {
      this.game.scenes.change('menu');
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
    const { progression } = this.game;
    const points = progression.statPoints + progression.skillPoints;
    const hint = points > 0 ? `   (có ${points} điểm chưa dùng)` : '';
    this.panel.querySelector('[data-role="profile"]').textContent =
      `Cấp ${progression.level}   EXP: ${progression.exp}/${progression.expToNext}   Vàng: ${progression.gold}${hint}`;
  }

  renderList() {
    const { tower } = this.game;
    const buttons = [];
    // Tầng cao nằm trên cùng như một tòa tháp
    for (let floor = tower.totalFloors; floor >= 1; floor -= 1) {
      const locked = !tower.isUnlocked(floor);
      const cleared = floor <= tower.highestCleared;
      const classes = ['floor-btn'];
      if (floor === this.selected) classes.push('selected');
      if (cleared) classes.push('cleared');
      if (tower.isBossFloor(floor)) classes.push('boss');
      const tag = tower.isBossFloor(floor) ? '<em>BOSS</em>' : '';
      const mark = locked ? 'Khóa' : cleared ? 'Đã qua' : 'Mở';
      buttons.push(
        `<button class="${classes.join(' ')}" data-action="select" data-floor="${floor}" ${locked ? 'disabled' : ''}>`
        + `<span>Tầng ${floor}</span>${tag}<small>${mark}</small></button>`,
      );
    }
    this.panel.querySelector('[data-role="list"]').innerHTML = buttons.join('');
  }

  renderDetail() {
    const { tower } = this.game;
    const data = tower.getFloor(this.selected);
    const monsterNames = data.monsters.map((entry) => MONSTERS[entry.type].name).join(', ');
    const bossLine = data.boss ? `<p class="boss-line">Boss: ${BOSSES[data.boss].name}</p>` : '';
    const equipLine = data.equipmentReward ? '<p>Trang bị: nhận ở lần thắng đầu tiên</p>' : '';
    this.panel.querySelector('[data-role="detail"]').innerHTML = `
      <h3>Tầng ${data.floor}: ${data.name}</h3>
      ${bossLine}
      <p>Quái: ${monsterNames}</p>
      <p>Số quái thường: ${data.monsterCount}</p>
      <p>Thưởng hoàn thành: <b class="exp">${data.expReward} EXP</b>, <b class="gold">${data.goldReward} vàng</b></p>
      ${equipLine}
      <button class="menu-btn" data-action="fight">Chiến đấu</button>
    `;
  }

  update() {
    const { input } = this.game;
    if (input.wasPressed('Enter')) this.startBattle();
    else if (input.wasPressed('KeyC')) this.game.scenes.change('inventory');
    else if (input.wasPressed('KeyV')) this.game.scenes.change('shadows');
    else if (input.wasPressed('Escape')) this.game.scenes.change('menu');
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
