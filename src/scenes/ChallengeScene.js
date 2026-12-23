// Màn Thử thách: ba chế độ phụ, điều kiện mở, kỷ lục trên máy và danh hiệu. Tháp Vô Tận có bước chọn lại đội quân (sức chứa đại quân).

import { MODES, BOSS_RUSH, ARENA } from '../data/modeData.js';
import { EVOLUTION_ITEMS, SHADOW_RANKS, SHADOW_ROLES, SHADOW_SOURCES } from '../data/shadowData.js';
import { SHADOW_EXP_BOOKS } from '../data/shadowData.js';
import { STONE } from '../data/ascensionData.js';
import { formatTime } from './ShadowScene.js';

export class ChallengeScene {
  constructor(game) {
    this.game = game;
    this.panel = null;
    this.picking = false; // Đang chọn đội cho Tháp Vô Tận
  }

  /** @param {{from?: string}} [params] `from: 'hub'` thì thoát về Sảnh thay vì Tháp. */
  enter({ from } = {}) {
    this.from = from;
    this.picking = false;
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

  handleAction({ action, mode, shadow, quest }) {
    const { scenes, modes, tower, shadows, progression, quests } = this.game;
    if (action === 'start' && modes.isUnlocked(mode, tower)) {
      if (MODES[mode].formation === 'large') {
        // Mỗi lượt Tháp Vô Tận chọn lại đội, khởi đầu từ đội quân bóng mặc định
        shadows.copySquad('normal', 'large', progression.level);
        this.picking = true;
        this.refresh();
      } else scenes.change('challenge_battle', { mode });
    } else if (action === 'claim_quest') {
      const result = quests?.claim(quest, this.game);
      if (result?.ok) {
        this.game.audio?.play(result.levelUp?.levelsGained > 0 ? 'levelUp' : 'success');
        this.game.save();
        this.refresh();
      }
    } else if (action === 'go') scenes.change('challenge_battle', { mode: 'endless' });
    else if (action === 'pick_add') {
      shadows.addToSquad(shadow, progression.level, 'large');
      this.refresh();
    } else if (action === 'pick_remove') {
      shadows.removeFromSquad(shadow, 'large');
      this.refresh();
    } else if (action === 'pick_cancel') {
      this.picking = false;
      this.refresh();
    } else if (action === 'shadows') scenes.change('shadows', this.navParams());
    else if (action === 'back') this.back();
  }

  /** Bước chọn đội cho Tháp Vô Tận: dùng ô của đội lớn. */
  pickerHtml() {
    const { shadows, progression } = this.game;
    const level = progression.level;
    const usage = shadows.getGroupUsage('large', level)
      .map((g) => `${g.name} ${g.used}/${g.limit}${g.limit < g.max ? ` (tối đa ${g.max})` : ''}`).join(', ');
    const rows = [...shadows.army]
      .sort((a, b) => shadows.getRankOrder(b) - shadows.getRankOrder(a) || b.level - a.level)
      .map((record) => {
        const rank = shadows.getRank(record);
        const role = SHADOW_ROLES[SHADOW_SOURCES[record.sourceId].role];
        const busy = shadows.isBusy(record.id);
        const inSquad = shadows.isInSquad(record.id, 'large');
        const button = inSquad
          ? `<button class="menu-btn small" data-action="pick_remove" data-shadow="${record.id}">Rút</button>`
          : `<button class="menu-btn small" data-action="pick_add" data-shadow="${record.id}" ${busy || !shadows.hasSlot(record.id, 'large', level) ? 'disabled' : ''}>Chọn</button>`;
        return `<li><span class="item-name" style="color:${rank.color}">${record.name}${inSquad ? ' <small style="color:#8fd8ff">[Ra trận]</small>' : ''}${busy ? ' <small style="color:#e8c35a">[Viễn chinh]</small>' : ''}
          <small>${rank.name} - ${role.name} - Lv ${record.level}</small></span>${button}</li>`;
      });
    return `
      <h2 class="panel-title">THÁP VÔ TẬN: CHỌN ĐỘI QUÂN</h2>
      <p>Đội ra trận: <b class="exp">${shadows.getSquad('large').length}/${shadows.getCapacity('large', level)}</b>. ${usage}</p>
      <p class="exp-line">Chỉ áp dụng cho lượt này. Đội quân bóng mặc định ở màn Quân bóng không bị đổi.</p>
      <div class="status-box"><ul class="stat-list">${rows.join('') || '<li><small>Chưa có quân bóng.</small></li>'}</ul></div>
      <div class="tower-footer">
        <button class="menu-btn small" data-action="pick_cancel">Quay lại</button>
        <button class="menu-btn primary" data-action="go">Vào Tháp Vô Tận</button>
      </div>`;
  }

  /** Nhiệm vụ ngày: tiến độ, thưởng và nút Nhận. Trống nếu game chưa có hệ thống nhiệm vụ. */
  questsHtml() {
    const { quests } = this.game;
    if (!quests) return '';
    const rows = quests.getQuests().map(({ quest, progress, claimed, done }) => {
      const reward = [
        quest.reward.gold ? `${quest.reward.gold} vàng` : '',
        quest.reward.expRatio ? `${Math.round(quest.reward.expRatio * 100)}% thanh EXP` : '',
        quest.reward.stones ? `${quest.reward.stones} ${STONE.name}` : '',
        ...Object.entries(quest.reward.books ?? {}).map(([id, n]) => `${SHADOW_EXP_BOOKS[id].name} x${n}`),
      ].filter(Boolean).join(', ');
      const button = claimed
        ? '<small class="ok">✓ Đã nhận</small>'
        : `<button class="menu-btn small" data-action="claim_quest" data-quest="${quest.id}" ${done ? '' : 'disabled'}>Nhận</button>`;
      return `<li><span class="item-name">${quest.name} <small>${progress}/${quest.target}</small><small class="desc">Thưởng: ${reward}</small></span>${button}</li>`;
    });
    return `<div class="status-box"><h3>Nhiệm vụ ngày</h3><ul class="stat-list">${rows.join('')}</ul></div>`;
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
    if (this.picking) {
      this.panel.innerHTML = this.pickerHtml();
      return;
    }
    const cards = Object.values(MODES).map((mode) => {
      const open = modes.isUnlocked(mode.id, tower);
      return `<article class="status-box mode-card">
        <h3>${mode.name}</h3>
        <p>${mode.description}</p>
        ${this.recordText(mode.id)}
        <button class="menu-btn primary" data-action="start" data-mode="${mode.id}" ${open ? '' : 'disabled'}>${open ? 'Vào trận' : `Cần vượt tầng ${mode.unlockFloor}`}</button>
      </article>`;
    });
    const army = shadows.getSquad().length;
    const items = Object.values(EVOLUTION_ITEMS).map((item) => `${item.name}: <b class="exp">${shadows.items[item.id]}</b>`).join(', ');
    this.panel.innerHTML = `
      <h2 class="panel-title">THỬ THÁCH</h2>
      <p>Đội quân bóng: <b class="exp">${army}/${shadows.getCapacity('normal', progression.level)}</b> (Tháp Vô Tận cho chọn lại đội với sức chứa lớn hơn). ${items}, ${STONE.name}: <b class="exp">${shadows.stones}</b></p>
      <p class="exp-line">Danh hiệu: ${modes.titles.join(', ') || 'chưa có (đạt đợt 5 ở Tháp Vô Tận)'}</p>
      ${this.questsHtml()}
      <div class="mode-grid">${cards.join('')}</div>
      <div class="tower-footer">
        <button class="menu-btn small" data-action="shadows">Quân bóng (V)</button>
        <button class="menu-btn small" data-action="back">Quay lại tháp</button>
      </div>`;
  }

  /** Tham số chuyển scene: giữ `from: 'hub'` để các màn nối nhau vẫn quay về Sảnh. */
  navParams() {
    return this.from ? { from: this.from } : undefined;
  }

  /** Thoát: về Sảnh nếu được mở từ Sảnh, ngược lại về Tháp. */
  back() {
    if (this.from === 'hub') this.game.scenes.change('hub', { from: 'challenge' });
    else this.game.scenes.change('tower');
  }

  update() {
    const { input, scenes } = this.game;
    if (this.picking) {
      if (input.wasPressed('Escape')) this.handleAction({ action: 'pick_cancel' });
      return;
    }
    if (input.wasPressed('Escape') || input.wasPressed('KeyT')) this.back();
    else if (input.wasPressed('KeyV')) scenes.change('shadows', this.navParams());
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
