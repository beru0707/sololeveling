// Màn Thử thách: ba chế độ phụ, điều kiện mở, kỷ lục trên máy và danh hiệu. Tháp Vô Tận có bước chọn lại đội quân (sức chứa đại quân).

import { MODES, BOSS_RUSH, ARENA } from '../data/modeData.js';
import { EVOLUTION_ITEMS, SHADOW_RANKS, SHADOW_ROLES, SHADOW_SOURCES } from '../data/shadowData.js';
import { SHADOW_EXP_BOOKS } from '../data/shadowData.js';
import { STONE } from '../data/ascensionData.js';
import { formatTime } from './ShadowScene.js';

const BACK_BTN_HTML = (action) => `
  <button class="back-circle-btn" data-action="${action}" aria-label="Quay lại">
    <svg class="back-crest" viewBox="0 0 64 64" aria-hidden="true">
      <path d="M10 32C10 14 26 6 42 12c-8 1-14 6-16 14" fill="none" stroke="rgba(182,148,255,0.65)" stroke-width="2"/>
      <path d="M10 32C10 50 26 58 42 52c-8-1-14-6-16-14" fill="none" stroke="rgba(182,148,255,0.65)" stroke-width="2"/>
      <path d="M4 32l8-6v12zM48 8l2 8 8 2-8 2-2 8-2-8-8-2 8-2z" fill="#c7a4ff" opacity="0.85"/>
    </svg>
    <svg class="back-arrow" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg>
  </button>`;

const WING_SVG = '<svg class="title-wing" viewBox="0 0 110 34" aria-hidden="true"><defs><linearGradient id="wingGlow" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#f2d6ff"/><stop offset="45%" stop-color="#a862ff"/><stop offset="100%" stop-color="#5a26cc" stop-opacity="0"/></linearGradient></defs><path fill="url(#wingGlow)" d="M4 22c14-14 26-18 46-12-10 3-18 8-24 16 14-7 28-10 48-6-14 3-26 6-36 10 20-3 40-3 66-10-18-6-36-13-56-16C26 1 12 8 4 22z"/><path fill="#f5e6ff" opacity="0.7" d="M12 19c6-7 13-11 22-11-6 3-10 7-14 12z"/></svg>';

const UI_ICONS = {
  gold: '<svg class="ui-ico gold" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="url(#gCoin)" stroke="#ffea99" stroke-width="1.2"/><defs><radialGradient id="gCoin" cx="35%" cy="30%"><stop offset="0%" stop-color="#fff4b8"/><stop offset="55%" stop-color="#f0b429"/><stop offset="100%" stop-color="#9c6100"/></radialGradient></defs><circle cx="12" cy="12" r="6" fill="none" stroke="rgba(120,66,0,0.45)" stroke-width="1.2"/></svg>',
  stone: '<svg class="ui-ico stone" viewBox="0 0 24 24" aria-hidden="true"><path fill="#b86bff" stroke="#f0d4ff" stroke-width="1" d="M12 2 5 9l3 11 4 2 4-2 3-11z"/><path fill="#e7b8ff" opacity="0.65" d="M12 2 8 9l4 13z"/></svg>',
  army: '<svg class="ui-ico army" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zm6.5-1a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6zM9 13c-3 0-6 1.5-6 4v2h12v-2c0-2.5-3-4-6-4zm6.5 1c-.8 0-1.6.1-2.3.4 1.1.9 1.8 2.1 1.8 3.6v1h6v-1.5c0-2-2.6-3.5-5.5-3.5z"/></svg>',
  seal: '<svg class="ui-ico seal" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2 5 6v6c0 4.8 3 8.8 7 10 4-1.2 7-5.2 7-10V6l-7-4zm0 4.2 3.2 1.8V12c0 2.5-1.3 4.7-3.2 5.6-1.9-.9-3.2-3.1-3.2-5.6V8L12 6.2z"/></svg>',
  titleBadge: '<svg class="ui-ico title-badge" viewBox="0 0 24 24" aria-hidden="true"><path fill="#ffd966" d="M12 2 4 5.5v6c0 5.1 3.4 9.5 8 10.8 4.6-1.3 8-5.7 8-10.8v-6L12 2z"/><path fill="#d45cff" opacity="0.85" d="M12 4.5 6.5 7v4.5c0 3.7 2.4 7 5.5 8.1 3.1-1.1 5.5-4.4 5.5-8.1V7L12 4.5z"/><path fill="#fff3b0" d="m12 7.2 1.2 2.5 2.7.4-2 1.9.5 2.7-2.4-1.3-2.4 1.3.5-2.7-2-1.9 2.7-.4z"/></svg>',
  trophy: '<svg class="ui-ico gold" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M19 5h-2V3H7v2H5c-1.1 0-2 .9-2 2v1c0 2.5 1.9 4.6 4.4 4.9A5.02 5.02 0 0 0 11 16.9V19H8v2h8v-2h-3v-2.1a5.02 5.02 0 0 0 3.6-4c2.5-.3 4.4-2.4 4.4-4.9V7c0-1.1-.9-2-2-2zM5 8V7h2v3.8C5.8 10.4 5 9.3 5 8zm14 0c0 1.3-.8 2.4-2 2.8V7h2v1z"/></svg>',
  book: '<svg class="ui-ico book" viewBox="0 0 24 24" aria-hidden="true"><path fill="#5fa8ff" d="M6 3h11a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path fill="#bfe0ff" d="M7 5h9v2H7zm0 11h10v2H7z"/></svg>',
  chest: '<svg class="ui-ico chest" viewBox="0 0 24 24" aria-hidden="true"><path fill="#d4882a" stroke="#ffe08c" stroke-width="1" d="M3 9a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9z"/><path fill="#6d3a08" d="M3 11h18v2H3z"/><rect x="10" y="10" width="4" height="4.5" rx="1" fill="#ffe680"/></svg>',
  clock: '<svg class="ui-ico dim" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 10.4 3.5 2.1-.8 1.3L11 13V7h2v5.4z"/></svg>',
  skull: '<svg class="ui-ico danger" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a8 8 0 0 0-8 8c0 2.9 1.6 5.4 4 6.8V20a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-3.2c2.4-1.4 4-3.9 4-6.8a8 8 0 0 0-8-8zm-3 10a1.8 1.8 0 1 1 0-3.6A1.8 1.8 0 0 1 9 12zm6 0a1.8 1.8 0 1 1 0-3.6A1.8 1.8 0 0 1 15 12z"/></svg>',
  swords: '<svg class="btn-swords" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M6.2 2.4 12 8.2l5.8-5.8 2.8 2.8L14.8 11l3.6 3.6-1.4 1.4-3.6-3.6-1.4 1.4 1.4 1.4-1.4 1.4-1.4-1.4-4.2 4.2-2.8-2.8L7.8 12.4 6.4 11 5 12.4 3.6 11 7.2 7.4 3.4 3.6z"/></svg>',
};

const MODE_BANNERS = {
  endless: '<img src="assets/backgrounds/mode_endless.jpg" alt="" aria-hidden="true">',
  boss_rush: '<img src="assets/backgrounds/mode_boss_rush.jpg" alt="" aria-hidden="true">',
  arena: '<img src="assets/backgrounds/mode_arena.jpg" alt="" aria-hidden="true">',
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
    panel.className = 'status-panel neon-theme challenge-scene';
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
    } else if (action === 'claim_all_quests') {
      if (!quests) return;
      let any = false;
      let leveled = false;
      for (const entry of quests.getQuests()) {
        if (entry.done && !entry.claimed) {
          const result = quests.claim(entry.quest.id, this.game);
          if (result?.ok) {
            any = true;
            if (result.levelUp?.levelsGained > 0) leveled = true;
          }
        }
      }
      if (any) {
        this.game.audio?.play(leveled ? 'levelUp' : 'success');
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
    const goldText = Number(progression.gold ?? 0).toLocaleString('en-US');
    return `
      <header class="scene-header">
        <div class="scene-title-group">
          ${BACK_BTN_HTML(backAction)}
          <div class="scene-title-wrap">
            <h2 class="scene-title">${title}${WING_SVG}</h2>
            <span class="scene-subtitle">${subtitle}</span>
          </div>
        </div>
        <div class="currency-bar">
          <span class="currency-pill gold">${UI_ICONS.gold}<b>${goldText}</b> Vàng<i class="currency-plus">+</i></span>
          <span class="currency-pill stone">${UI_ICONS.stone}<b>${shadows.stones}</b> ${STONE.name}<i class="currency-plus">+</i></span>
          <span class="currency-pill army">${UI_ICONS.army}<b>${shadows.squad.length}/${shadows.getCapacity('normal', progression.level)}</b><i class="currency-plus">+</i></span>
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
        <span>${UI_ICONS.army} Đội ra trận: <b class="exp">${shadows.getSquad('large').length}/${shadows.getCapacity('large', level)}</b></span>
        <i class="sum-sep" aria-hidden="true"></i>
        <span>${usage}</span>
      </div>
      <p class="exp-line">Chỉ áp dụng cho lượt này. Đội quân bóng mặc định ở màn Quân bóng không bị đổi.</p>
      <div class="shadow-box" style="width:100%;max-width:1080px;flex:1;min-height:0;overflow-y:auto;">
        <ul class="stat-list">${rows.join('') || '<li><small>Chưa có quân bóng.</small></li>'}</ul>
      </div>
      <div class="tower-footer">
        <button class="menu-btn small" data-action="pick_cancel">Quay lại</button>
        <button class="menu-btn primary" data-action="go">Vào Tháp Vô Tận</button>
      </div>`;
  }

  /** Nhiệm vụ ngày: tiến độ, mốc hoàn thành, thưởng và nút Nhận / Nhận Nhanh. */
  questsHtml() {
    const { quests } = this.game;
    if (!quests) return '';
    const list = quests.getQuests();
    const doneCount = list.filter((q) => q.done || q.claimed).length;
    const readyCount = list.filter((q) => q.done && !q.claimed).length;
    const chests = list.map((q, idx) => `<span class="quest-milestone ${q.claimed ? 'claimed' : q.done ? 'done' : ''}" title="Nhiệm vụ ${idx + 1}">${UI_ICONS.chest}<b>${idx + 1}</b></span>`).join('');
    const rows = list.map(({ quest, progress, claimed, done }) => {
      const pct = Math.min(100, Math.round((progress / Math.max(1, quest.target)) * 100));
      const rewards = [
        quest.reward.gold ? `<span class="quest-reward-inline gold">${UI_ICONS.gold}${quest.reward.gold} Vàng</span>` : '',
        quest.reward.expRatio ? `<span class="quest-reward-inline exp">${UI_ICONS.trophy}${Math.round(quest.reward.expRatio * 100)}% EXP</span>` : '',
        quest.reward.stones ? `<span class="quest-reward-inline stone">${UI_ICONS.stone}${quest.reward.stones} ${STONE.name}</span>` : '',
        ...Object.entries(quest.reward.books ?? {}).map(([id, n]) => `<span class="quest-reward-inline book">${UI_ICONS.book}${SHADOW_EXP_BOOKS[id].name} x${n}</span>`),
      ].filter(Boolean).join('');
      const button = claimed
        ? '<span class="quest-done-tag">✓ Đã nhận</span>'
        : `<button class="quest-claim-btn ${done ? 'ready' : ''}" data-action="claim_quest" data-quest="${quest.id}" ${done ? '' : 'disabled'}>${done ? 'NHẬN' : `${progress}/${quest.target}`}</button>`;
      return `<li class="quest-row">
        <div class="quest-progress-col">
          <span class="quest-name-line"><span>${quest.name}</span></span>
          <div class="quest-bar-line"><span class="quest-bar"><span style="width:${pct}%"></span></span><small>${progress}/${quest.target}</small></div>
        </div>
        <div class="quest-rewards">${rewards}</div>
        ${button}
      </li>`;
    });
    return `<section class="quest-panel">
      <div class="quest-panel-head">
        <h3>NHIỆM VỤ NGÀY</h3>
        <div class="quest-head-right">
          <div class="quest-milestones" aria-label="Tiến độ ${doneCount}/${list.length}">${chests}</div>
          <button class="quest-claim-all-btn" data-action="claim_all_quests" ${readyCount > 0 ? '' : 'disabled'}>Nhận Nhanh</button>
        </div>
      </div>
      <ul class="quest-list">${rows.join('')}</ul>
    </section>`;
  }

  recordText(modeId) {
    const { records } = this.game.modes;
    if (modeId === 'endless') {
      if (records.endless.length === 0) return '<div class="record-row"><span><small class="rec-label">KỶ LỤC ĐỢT CAO NHẤT:</small><b>Chưa có kỷ lục</b></span><span class="rec-trophy">' + UI_ICONS.trophy + '</span></div>';
      const top = records.endless[0];
      return `<div class="record-row"><span><small class="rec-label">KỶ LỤC ĐỢT CAO NHẤT:</small><b>Đợt ${top.wave} - Cấp ${top.level}</b></span><span class="rec-trophy">${UI_ICONS.trophy}</span></div>`;
    }
    if (modeId === 'boss_rush') {
      const { bosses, time } = records.boss_rush;
      return `<div class="record-stack">
        <p>${UI_ICONS.trophy} Hạ nhiều nhất: <b class="gold">${bosses}/${BOSS_RUSH.stages.length} Boss</b></p>
        <p>${UI_ICONS.clock} Nhanh nhất: <b class="gold">${time ? formatTime(time) : '--:--'}</b></p>
      </div>`;
    }
    return `<div class="record-stack">
      <p>${UI_ICONS.trophy} Trụ lâu nhất: <b class="gold">${formatTime(records.arena.time)}</b> / ${formatTime(ARENA.duration)}</p>
      <p>${UI_ICONS.skull} Chế độ: <b class="danger-txt">Sinh tồn bóng tối</b></p>
    </div>`;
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
          <div class="mode-cta-wrap">
            <button class="menu-btn primary" data-action="start" data-mode="${mode.id}" ${open ? '' : 'disabled'}>${open ? `${UI_ICONS.swords}VÀO TRẬN` : `Cần vượt tầng ${mode.unlockFloor}`}</button>
          </div>
        </div>
      </article>`;
    });
    const army = shadows.getSquad().length;
    const seals = Object.values(EVOLUTION_ITEMS)
      .map((item) => `<i class="sum-sep" aria-hidden="true"></i><span class="sum-item">${UI_ICONS.seal}${item.name}: <b>${shadows.items[item.id]}</b></span>`)
      .join('');
    this.panel.innerHTML = `
      ${this.headerHtml('THỬ THÁCH', 'CHALLENGES')}
      <div class="challenge-summary">
        <span class="sum-item">${UI_ICONS.army}Đội quân bóng: <b>${army}/${shadows.getCapacity('normal', progression.level)}</b></span>
        ${seals}
        <i class="sum-sep" aria-hidden="true"></i>
        <span class="sum-item">${UI_ICONS.titleBadge}Danh hiệu: <b class="title-gold">${modes.titles.join(', ') || 'chưa có'}</b></span>
      </div>
      ${this.questsHtml()}
      <div class="mode-grid neon-modes">${cards.join('')}</div>
      <div class="challenge-quick-nav">
        <button class="quick-nav-chip" data-action="shadows">Quân bóng (V)</button>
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
