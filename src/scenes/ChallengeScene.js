// Màn Thử thách: ba chế độ phụ, điều kiện mở, kỷ lục trên máy và danh hiệu. Tháp Vô Tận có bước chọn lại đội quân (sức chứa đại quân).

import { MODES, BOSS_RUSH, ARENA } from '../data/modeData.js';
import { EVOLUTION_ITEMS, SHADOW_RANKS, SHADOW_ROLES, SHADOW_SOURCES } from '../data/shadowData.js';
import { SHADOW_EXP_BOOKS } from '../data/shadowData.js';
import { STONE } from '../data/ascensionData.js';
import { formatTime } from './ShadowScene.js';

const BACK_ARROW_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M15.4 5.4 8.8 12l6.6 6.6-1.4 1.4-8-8 8-8z"/></svg>';
const WING_SVG = '<svg class="title-wing" viewBox="0 0 80 28" aria-hidden="true"><path fill="currentColor" d="M4 18c12-10 26-12 42-6-10 2-18 6-24 12 10-4 22-5 36-1-9 2-17 4-24 5 14-2 28-1 42-7-12-5-26-12-40-15C24 4 12 9 4 18z"/></svg>';

const MODE_BANNERS = {
  endless: `<svg viewBox="0 0 280 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><radialGradient id="gEnd" cx="50%" cy="35%" r="60%"><stop offset="0%" stop-color="#b47cff" stop-opacity="0.55"/><stop offset="100%" stop-color="#120c26" stop-opacity="0"/></radialGradient></defs>
    <rect width="280" height="90" fill="url(#gEnd)"/>
    <circle cx="140" cy="24" r="18" fill="none" stroke="#c89eff" stroke-width="1.5" stroke-opacity="0.6"/>
    <path d="M126 88 L131 32 L149 32 L154 88 Z" fill="#1e1440" stroke="#9e7bff" stroke-width="1.2"/>
    <path d="M122 88 L125 60 L155 60 L158 88 Z" fill="#160f30" stroke="#7d5ce6" stroke-width="1"/>
    <path d="M140 10 L144 26 L136 26 Z" fill="#d8b8ff"/>
    <path d="M48 12 L72 38 L62 42 L84 68" fill="none" stroke="#c28cff" stroke-width="1.6" stroke-opacity="0.75"/>
    <path d="M232 10 L206 36 L218 40 L195 66" fill="none" stroke="#c28cff" stroke-width="1.6" stroke-opacity="0.75"/>
  </svg>`,
  boss_rush: `<svg viewBox="0 0 280 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><radialGradient id="gBoss" cx="50%" cy="45%" r="55%"><stop offset="0%" stop-color="#a855f7" stop-opacity="0.6"/><stop offset="100%" stop-color="#120c26" stop-opacity="0"/></radialGradient></defs>
    <rect width="280" height="90" fill="url(#gBoss)"/>
    <path d="M90 88 C95 55 112 40 140 40 C168 40 185 55 190 88 Z" fill="#170f2e" stroke="#a57aff" stroke-width="1.4"/>
    <path d="M118 42 L106 16 L130 32 Z M162 42 L174 16 L150 32 Z" fill="#2b1654" stroke="#d1a6ff" stroke-width="1.2"/>
    <path d="M126 52 L135 55 L128 58 Z M154 52 L145 55 L152 58 Z" fill="#f0c8ff"/>
    <path d="M62 72 Q90 36 108 56 M218 72 Q190 36 172 56" fill="none" stroke="#b578ff" stroke-width="2" stroke-opacity="0.6"/>
  </svg>`,
  arena: `<svg viewBox="0 0 280 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><radialGradient id="gArena" cx="50%" cy="55%" r="60%"><stop offset="0%" stop-color="#7c4dff" stop-opacity="0.55"/><stop offset="100%" stop-color="#120c26" stop-opacity="0"/></radialGradient></defs>
    <rect width="280" height="90" fill="url(#gArena)"/>
    <path d="M20 82 Q140 48 260 82" fill="none" stroke="#9e7bff" stroke-width="1.5" stroke-opacity="0.5"/>
    <path d="M40 78 L40 38 Q55 24 70 38 L70 78 M95 72 L95 34 Q110 20 125 34 L125 72 M155 72 L155 34 Q170 20 185 34 L185 72 M210 78 L210 38 Q225 24 240 38 L240 78" fill="none" stroke="#6f52c7" stroke-width="1.3" stroke-opacity="0.55"/>
    <circle cx="140" cy="62" r="7" fill="#c89eff" fill-opacity="0.85"/>
    <path d="M132 82 L140 66 L148 82 Z" fill="#291a57" stroke="#c89eff" stroke-width="1"/>
  </svg>`,
};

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
    panel.className = 'status-panel neon-theme';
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

  headerHtml(title, subtitle, backAction = 'back') {
    const { progression, shadows } = this.game;
    return `
      <header class="scene-header">
        <div class="scene-title-group">
          <button class="back-circle-btn" data-action="${backAction}" aria-label="Quay lại">${BACK_ARROW_SVG}</button>
          <div class="scene-title-wrap">
            <h2 class="scene-title">${title}${WING_SVG}</h2>
            <span class="scene-subtitle">${subtitle}</span>
          </div>
        </div>
        <div class="currency-bar">
          <span class="currency-pill gold"><i class="currency-dot gold"></i><b>${progression.gold}</b> Vàng</span>
          <span class="currency-pill stone"><i class="currency-dot stone"></i><b>${shadows.stones}</b> ${STONE.name}</span>
        </div>
      </header>`;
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
          : `<button class="menu-btn small squad-btn" data-action="pick_add" data-shadow="${record.id}" ${busy || !shadows.hasSlot(record.id, 'large', level) ? 'disabled' : ''}>Chọn</button>`;
        return `<li><span class="item-name" style="color:${rank.color}">${record.name}${inSquad ? ' <small style="color:#8fd8ff">[Ra trận]</small>' : ''}${busy ? ' <small style="color:#e8c35a">[Viễn chinh]</small>' : ''}
          <small>${rank.name} - ${role.name} - Lv ${record.level}</small></span>${button}</li>`;
      });
    return `
      ${this.headerHtml('THÁP VÔ TẬN: CHỌN ĐỘI QUÂN', 'ENDLESS TOWER SQUAD', 'pick_cancel')}
      <div class="challenge-summary">
        <span>Đội ra trận: <b class="exp">${shadows.getSquad('large').length}/${shadows.getCapacity('large', level)}</b></span>
        <span>${usage}</span>
      </div>
      <p class="exp-line">Chỉ áp dụng cho lượt này. Đội quân bóng mặc định ở màn Quân bóng không bị đổi.</p>
      <div class="shadow-box" style="width:100%;max-width:920px;flex:1;min-height:0;overflow-y:auto;">
        <ul class="stat-list">${rows.join('') || '<li><small>Chưa có quân bóng.</small></li>'}</ul>
      </div>
      <div class="tower-footer">
        <button class="menu-btn small" data-action="pick_cancel">Quay lại</button>
        <button class="menu-btn primary" data-action="go">Vào Tháp Vô Tận</button>
      </div>`;
  }

  /** Nhiệm vụ ngày: tiến độ, thưởng và nút Nhận. Trống nếu game chưa có hệ thống nhiệm vụ. */
  questsHtml() {
    const { quests } = this.game;
    if (!quests) return '';
    const list = quests.getQuests();
    const doneCount = list.filter((q) => q.done || q.claimed).length;
    const rows = list.map(({ quest, progress, claimed, done }) => {
      const pct = Math.min(100, Math.round((progress / Math.max(1, quest.target)) * 100));
      const rewards = [
        quest.reward.gold ? `<span class="quest-reward-chip gold">${quest.reward.gold} vàng</span>` : '',
        quest.reward.expRatio ? `<span class="quest-reward-chip exp">${Math.round(quest.reward.expRatio * 100)}% thanh EXP</span>` : '',
        quest.reward.stones ? `<span class="quest-reward-chip">${quest.reward.stones} ${STONE.name}</span>` : '',
        ...Object.entries(quest.reward.books ?? {}).map(([id, n]) => `<span class="quest-reward-chip">${SHADOW_EXP_BOOKS[id].name} x${n}</span>`),
      ].filter(Boolean).join('');
      const button = claimed
        ? '<span class="quest-done-tag">✓ Đã nhận</span>'
        : `<button class="quest-claim-btn ${done ? 'ready' : ''}" data-action="claim_quest" data-quest="${quest.id}" ${done ? '' : 'disabled'}>${done ? 'NHẬN' : `${progress}/${quest.target}`}</button>`;
      return `<li class="quest-row">
        <div class="quest-progress-col">
          <span class="quest-name-line"><span>${quest.name}</span><small>${progress}/${quest.target}</small></span>
          <span class="quest-bar"><span style="width:${pct}%"></span></span>
        </div>
        <div class="quest-rewards">${rewards}</div>
        ${button}
      </li>`;
    });
    return `<section class="quest-panel">
      <div class="quest-panel-head"><h3>NHIỆM VỤ NGÀY</h3><span class="quest-count">Hoàn thành ${doneCount}/${list.length}</span></div>
      <ul class="quest-list">${rows.join('')}</ul>
    </section>`;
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
      return `<article class="status-box mode-card neon-card">
        <div class="mode-banner">${MODE_BANNERS[mode.id] ?? ''}</div>
        <div class="mode-body">
          <h3>${mode.name}</h3>
          <p class="mode-desc">${mode.description}</p>
          <div class="mode-record-box">${this.recordText(mode.id)}</div>
          <button class="menu-btn primary" data-action="start" data-mode="${mode.id}" ${open ? '' : 'disabled'}>${open ? 'Vào trận' : `Cần vượt tầng ${mode.unlockFloor}`}</button>
        </div>
      </article>`;
    });
    const army = shadows.getSquad().length;
    const seals = Object.values(EVOLUTION_ITEMS)
      .map((item) => `<span>${item.name}: <b class="exp">${shadows.items[item.id]}</b></span>`)
      .join('');
    this.panel.innerHTML = `
      ${this.headerHtml('THỬ THÁCH', 'CHALLENGES')}
      <div class="challenge-summary">
        <span>Đội quân bóng: <b class="exp">${army}/${shadows.getCapacity('normal', progression.level)}</b></span>
        ${seals}
        <span>Danh hiệu: <b class="title-gold">${modes.titles.join(', ') || 'chưa có (đạt đợt 5 ở Tháp Vô Tận)'}</b></span>
      </div>
      ${this.questsHtml()}
      <div class="mode-grid neon-modes">${cards.join('')}</div>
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
