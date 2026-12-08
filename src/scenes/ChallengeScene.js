// Màn Thử thách: ba chế độ phụ, điều kiện mở, đại quân sẽ ra trận, kỷ lục trên máy và danh hiệu.

import { MODES, BOSS_RUSH, ARENA } from '../data/modeData.js';
import { EVOLUTION_ITEMS } from '../data/shadowData.js';
import { formatTime } from './ShadowScene.js';

export class ChallengeScene {
  constructor(game) {
    this.game = game;
    this.panel = null;
  }

  enter() {
    const panel = document.createElement('div');
    panel.className = 'status-panel';
    panel.addEventListener('click', (event) => {
      const target = event.target.closest('[data-action]');
      if (target && !target.disabled) this.handleAction(target.dataset);
    });
    this.game.uiLayer.appendChild(panel);
    this.panel = panel;
    this.refresh();
  }

  exit() {
    this.panel?.remove();
    this.panel = null;
  }

  handleAction({ action, mode }) {
    const { scenes, modes, tower } = this.game;
    if (action === 'start' && modes.isUnlocked(mode, tower)) scenes.change('challenge_battle', { mode });
    else if (action === 'shadows') scenes.change('shadows');
    else if (action === 'back') scenes.change('tower');
  }

  recordText(modeId) {
    const { records } = this.game.modes;
    if (modeId === 'endless') {
      if (records.endless.length === 0) return '<p>Chưa có kỷ lục.</p>';
      return `<ol class="board">${records.endless.map((r) => `<li><b>Đợt ${r.wave}</b><small>Cấp ${r.level}, ${r.date}</small></li>`).join('')}</ol>`;
    }
    if (modeId === 'boss_rush') {
      const { bosses, time } = records.boss_rush;
      return `<p>Hạ nhiều nhất: <b>${bosses}/${BOSS_RUSH.stages.length}</b> boss${time ? `. Nhanh nhất: <b>${formatTime(time)}</b>` : ''}</p>`;
    }
    return `<p>Trụ lâu nhất: <b>${formatTime(records.arena.time)}</b> / ${formatTime(ARENA.duration)}</p>`;
  }

  refresh() {
    const { modes, tower, shadows, progression } = this.game;
    const cards = Object.values(MODES).map((mode) => {
      const open = modes.isUnlocked(mode.id, tower);
      return `<article class="status-box mode-card">
        <h3>${mode.name}</h3>
        <p>${mode.description}</p>
        ${this.recordText(mode.id)}
        <button class="menu-btn primary" data-action="start" data-mode="${mode.id}" ${open ? '' : 'disabled'}>${open ? 'Vào trận' : `Cần vượt tầng ${mode.unlockFloor}`}</button>
      </article>`;
    });
    const army = shadows.getSquad('large').length;
    const items = Object.values(EVOLUTION_ITEMS).map((item) => `${item.name}: <b class="exp">${shadows.items[item.id]}</b>`).join(', ');
    this.panel.innerHTML = `
      <h2 class="panel-title">THỬ THÁCH</h2>
      <p>Đại quân ra trận: <b class="exp">${army}/${shadows.getCapacity('large', progression.level)}</b>. ${items}</p>
      <p class="exp-line">Danh hiệu: ${modes.titles.join(', ') || 'chưa có (đạt đợt 5 ở Tháp Vô Tận)'}</p>
      <div class="mode-grid">${cards.join('')}</div>
      <div class="tower-footer">
        <button class="menu-btn small" data-action="shadows">Sắp đại quân (V)</button>
        <button class="menu-btn small" data-action="back">Quay lại tháp</button>
      </div>`;
  }

  update() {
    const { input, scenes } = this.game;
    if (input.wasPressed('Escape') || input.wasPressed('KeyT')) scenes.change('tower');
    else if (input.wasPressed('KeyV')) scenes.change('shadows');
  }

  render(ctx) {
    const { width, height } = this.game;
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, '#1d0d26');
    gradient.addColorStop(1, '#07060d');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
  }
}
