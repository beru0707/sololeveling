// Màn Thử thách: ba chế độ phụ, điều kiện mở, kỷ lục trên máy và danh hiệu. Tháp Vô Tận có bước chọn lại đội quân (sức chứa đại quân).

import { MODES, BOSS_RUSH, ARENA } from '../data/modeData.js';
import { EVOLUTION_ITEMS, SHADOW_RANKS, SHADOW_ROLES, SHADOW_SOURCES } from '../data/shadowData.js';
import { SHADOW_EXP_BOOKS } from '../data/shadowData.js';
import { STONE } from '../data/ascensionData.js';
import { formatTime } from './ShadowScene.js';

const BACK_ARROW_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M15.4 5.4 8.8 12l6.6 6.6-1.4 1.4-8-8 8-8z"/></svg>';
const WING_SVG = '<svg class="title-wing" viewBox="0 0 80 28" aria-hidden="true"><path fill="currentColor" d="M4 18c12-10 26-12 42-6-10 2-18 6-24 12 10-4 22-5 36-1-9 2-17 4-24 5 14-2 28-1 42-7-12-5-26-12-40-15C24 4 12 9 4 18z"/></svg>';
const SWORDS_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M6.2 2.4 12 8.2l5.8-5.8 2.8 2.8L14.8 11l3.6 3.6-1.4 1.4-3.6-3.6-1.4 1.4 1.4 1.4-1.4 1.4-1.4-1.4-4.2 4.2-2.8-2.8L7.8 12.4 6.4 11 5 12.4 3.6 11 7.2 7.4 3.4 3.6z"/></svg>';

const MODE_BANNERS = {
  endless: `<svg viewBox="0 0 280 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><radialGradient id="gEnd" cx="50%" cy="22%" r="68%"><stop offset="0%" stop-color="#d29eff" stop-opacity="0.72"/><stop offset="55%" stop-color="#6b38d4" stop-opacity="0.28"/><stop offset="100%" stop-color="#0d081d" stop-opacity="0"/></radialGradient></defs>
    <rect width="280" height="100" fill="url(#gEnd)"/>
    <ellipse cx="140" cy="18" rx="44" ry="11" fill="none" stroke="#dcb8ff" stroke-width="1.4" stroke-opacity="0.75"/>
    <ellipse cx="140" cy="18" rx="24" ry="6" fill="#c084fc" fill-opacity="0.3"/>
    <path d="M124 98 L130 28 L150 28 L156 98 Z" fill="#1b123a" stroke="#a67eff" stroke-width="1.3"/>
    <path d="M119 98 L123 64 L157 64 L161 98 Z" fill="#140d2d" stroke="#855ee0" stroke-width="1.1"/>
    <path d="M127 48 H153 M124 72 H156 M136 36 H144 V44 H136 Z M136 54 H144 V61 H136 Z" stroke="#cfaeff" stroke-width="1" fill="#a855f7" fill-opacity="0.4"/>
    <path d="M22 6 L54 34 L42 38 L74 68 M258 8 L224 36 L236 40 L204 70" fill="none" stroke="#d5a6ff" stroke-width="1.7" stroke-opacity="0.8"/>
    <path d="M40 98 L56 58 L70 98 M210 98 L224 62 L240 98" fill="#110b24" opacity="0.85"/>
  </svg>`,
  boss_rush: `<svg viewBox="0 0 280 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><radialGradient id="gBoss" cx="50%" cy="45%" r="60%"><stop offset="0%" stop-color="#c066ff" stop-opacity="0.72"/><stop offset="60%" stop-color="#5821b5" stop-opacity="0.25"/><stop offset="100%" stop-color="#0d081d" stop-opacity="0"/></radialGradient></defs>
    <rect width="280" height="100" fill="url(#gBoss)"/>
    <path d="M74 98 C82 58 106 38 140 38 C174 38 198 58 206 98 Z" fill="#150d2b" stroke="#b485ff" stroke-width="1.4"/>
    <path d="M114 40 L94 10 L128 30 Z M166 40 L186 10 L152 30 Z" fill="#2a1352" stroke="#dfb8ff" stroke-width="1.3"/>
    <path d="M90 56 L62 36 L82 68 Z M190 56 L218 36 L198 68 Z" fill="#1d0f3d" stroke="#a66eff" stroke-width="1.1"/>
    <path d="M124 49 L136 53 L127 57 Z M156 49 L144 53 L153 57 Z" fill="#f6d8ff"/>
    <path d="M128 70 L140 84 L152 70" fill="none" stroke="#c89eff" stroke-width="1.4"/>
    <path d="M42 82 Q76 34 102 62 M238 82 Q204 34 178 62" fill="none" stroke="#c688ff" stroke-width="2" stroke-opacity="0.65"/>
  </svg>`,
  arena: `<svg viewBox="0 0 280 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><radialGradient id="gArena" cx="50%" cy="55%" r="65%"><stop offset="0%" stop-color="#8c52ff" stop-opacity="0.65"/><stop offset="100%" stop-color="#0d081d" stop-opacity="0"/></radialGradient></defs>
    <rect width="280" height="100" fill="url(#gArena)"/>
    <path d="M16 90 Q140 50 264 90" fill="none" stroke="#ad88ff" stroke-width="1.6" stroke-opacity="0.6"/>
    <path d="M30 84 L30 34 Q46 18 62 34 L62 84 M82 76 L82 30 Q98 14 114 30 L114 76 M166 76 L166 30 Q182 14 198 30 L198 76 M218 84 L218 34 Q234 18 250 34 L250 84" fill="none" stroke="#7655d6" stroke-width="1.3" stroke-opacity="0.6"/>
    <circle cx="140" cy="56" r="8" fill="#d8b4ff" fill-opacity="0.9"/>
    <path d="M130 86 L140 62 L150 86 Z" fill="#291a57" stroke="#d8b4ff" stroke-width="1.2"/>
    <path d="M98 86 L106 68 L114 86 M166 86 L174 68 L182 86" fill="#1b113a" stroke="#9e7bff" stroke-width="1"/>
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
          <span class="currency-pill gold"><i class="currency-dot gold"></i><b>${progression.gold}</b> Vàng<i class="currency-plus">+</i></span>
          <span class="currency-pill stone"><i class="currency-dot stone"></i><b>${shadows.stones}</b> ${STONE.name}<i class="currency-plus">+</i></span>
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
          <button class="menu-btn primary" data-action="start" data-mode="${mode.id}" ${open ? '' : 'disabled'}>${open ? `${SWORDS_SVG}VÀO TRẬN` : `Cần vượt tầng ${mode.unlockFloor}`}</button>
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
