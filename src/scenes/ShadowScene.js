// Màn Kho quân bóng: kho chứa, đội hình ra trận, trang bị và sách EXP (Nguyên soái trở lên), viễn chinh.
// Giao diện HTML/CSS; mọi thay đổi dữ liệu đi qua ShadowSystem / ExpeditionSystem rồi tự lưu.

import { SHADOW_SKILL_UNLOCK_LEVEL } from '../data/shadowSkillData.js';
import {
  SHADOW_ROLES, SHADOW_SOURCES, SHADOW_EXP_BOOKS, SHADOW_RANKS, SHADOW_NAME_MAX, SQUAD_RULES, EVOLUTION_ITEMS, RANK_GROUPS,
} from '../data/shadowData.js';
import { SLOTS, SLOT_NAMES, RARITIES } from '../data/equipmentData.js';
import { STONE } from '../data/ascensionData.js';
import { CREATURE_SPRITES } from '../data/assetManifest.js';

const REASONS = {
  rank: 'Cấp bậc chưa đủ (cần Nguyên soái trở lên).',
  missing: 'Món đồ không có trong túi.',
  player: 'Nhân vật chính đang mặc món này.',
  taken: 'Quân bóng khác đang mang món này.',
  empty: 'Hết sách.',
  cap: 'Đã đạt cấp tối đa.',
  invalid: 'Thao tác không hợp lệ.',
  busy: 'Quân đang viễn chinh.',
  level: 'Quân chưa đủ cấp để thăng bậc.',
  stones: `Không đủ ${STONE.name}.`,
  active: 'Đang có một cuộc viễn chinh.',
  floor: 'Chỉ viễn chinh được tầng đã vượt qua.',
  commander: 'Chỉ huy không hợp lệ.',
  members: 'Danh sách quân đi cùng không hợp lệ.',
};

export function formatTime(seconds) {
  const total = Math.ceil(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

const BACK_ARROW_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M15.4 5.4 8.8 12l6.6 6.6-1.4 1.4-8-8 8-8z"/></svg>';
const WING_SVG = '<svg class="title-wing" viewBox="0 0 80 28" aria-hidden="true"><path fill="currentColor" d="M4 18c12-10 26-12 42-6-10 2-18 6-24 12 10-4 22-5 36-1-9 2-17 4-24 5 14-2 28-1 42-7-12-5-26-12-40-15C24 4 12 9 4 18z"/></svg>';

export class ShadowScene {
  constructor(game) {
    this.game = game;
    this.panel = null;
    this.selectedId = null;
    this.confirmDismiss = null; // id đang chờ xác nhận giải tán
    this.confirmEvolve = null; // id đang chờ xác nhận tiến hóa
    this.commanderId = null; // Chỉ huy đang chọn để xuất quân
    this.memberIds = []; // Quân đi cùng đang chọn
    this.floor = 1; // Tầng viễn chinh đang chọn
    this.tab = 'army'; // 'army' | 'squad' | 'expedition' | 'items'
    this.filter = 'all'; // 'all' | 'high' | 'soldier' | 'squad'
    this.sortBy = 'rank'; // 'rank' | 'level'
    this.message = '';
    this.shownSeconds = null; // Giây còn lại đang hiển thị, để chỉ vẽ lại khi đổi
  }

  /** @param {{from?: string}} [params] `from: 'hub'` thì thoát về Sảnh thay vì Tháp. */
  enter({ from } = {}) {
    this.from = from;
    const panel = document.createElement('div');
    panel.className = 'status-panel neon-theme';
    panel.addEventListener('click', (event) => {
      const target = event.target.closest('[data-action]');
      if (target && !target.disabled) this.handleAction(target.dataset);
    });
    panel.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && event.target.tagName === 'INPUT') this.handleAction({ action: 'rename' });
    });
    this.game.uiLayer.appendChild(panel);
    this.panel = panel;
    const first = this.sortedArmy()[0];
    this.selectedId = first ? first.id : null;
    this.floor = Math.max(1, Math.min(this.game.tower.highestCleared, this.floor));
    this.refresh();
  }

  exit() {
    this.panel?.remove();
    this.panel = null;
  }

  /** Kho sắp theo cấp bậc hoặc cấp độ giảm dần. */
  sortedArmy() {
    const { shadows } = this.game;
    return [...shadows.army].sort((a, b) => {
      if (this.sortBy === 'level') return b.level - a.level || shadows.getRankOrder(b) - shadows.getRankOrder(a);
      return shadows.getRankOrder(b) - shadows.getRankOrder(a) || b.level - a.level;
    });
  }

  filteredArmy() {
    const { shadows } = this.game;
    const list = this.sortedArmy();
    if (this.tab === 'squad' || this.filter === 'squad') return list.filter((r) => shadows.isInSquad(r.id));
    if (this.filter === 'high') return list.filter((r) => shadows.getRank(r).survivesDeath);
    if (this.filter === 'soldier') return list.filter((r) => !shadows.getRank(r).survivesDeath);
    return list;
  }

  handleAction({ action, shadow, item, slot, book, floor, name, tab, filter }) {
    const { shadows, equipment, inventory, progression, expedition, tower, scenes } = this.game;
    this.message = '';
    let changed = true;

    if (action === 'back') {
      this.back();
      return;
    }
    if (action === 'tab') {
      this.tab = tab;
      changed = false;
    } else if (action === 'filter') {
      this.filter = filter;
      changed = false;
    } else if (action === 'sort') {
      this.sortBy = this.sortBy === 'rank' ? 'level' : 'rank';
      changed = false;
    } else if (action === 'select') {
      this.selectedId = shadow;
      this.confirmDismiss = null;
      changed = false;
    } else if (action === 'squad_add') {
      if (!shadows.addToSquad(shadow, progression.level)) {
        this.message = 'Đội quân bóng đã đầy cho cấp bậc này.';
      }
    } else if (action === 'squad_remove') {
      shadows.removeFromSquad(shadow);
    } else if (action === 'rename') {
      const text = name ?? this.panel.querySelector?.('[data-role="name"]')?.value;
      if (text !== undefined) shadows.rename(this.selectedId, text);
    } else if (action === 'evolve') {
      // Vật phẩm hiếm: bấm lần hai mới tiến hóa
      if (this.confirmEvolve !== shadow) {
        this.confirmEvolve = shadow;
        this.refresh();
        return;
      }
      const result = shadows.evolve(shadow, progression.level);
      if (!result.ok) this.message = 'Chưa tiến hóa được.';
      else {
        this.game.audio?.play('success');
        const left = result.left.includes('normal');
        this.message = `Tiến hóa thành ${SHADOW_RANKS[result.rank].name}!${left ? ' Đã rời đội vì hết ô.' : ''}`;
      }
    } else if (action === 'promote') {
      const result = shadows.promote(shadow, progression.level);
      if (result.ok) this.game.audio?.play(result.success ? 'success' : 'fail');
      if (!result.ok) this.message = REASONS[result.reason];
      else if (result.success) {
        const left = result.left.includes('normal');
        this.message = `Thăng bậc thành công: ${SHADOW_RANKS[result.rank].name}! (-${result.spent} đá)${left ? ' Đã rời đội vì hết ô.' : ''}`;
      } else this.message = `Thăng bậc thất bại, quân vẫn giữ bậc ${SHADOW_RANKS[result.rank].name} (mất ${result.spent} đá).`;
    } else if (action === 'dismiss') {
      // Giải tán không hoàn tác được: bấm lần hai mới thực hiện
      if (this.confirmDismiss !== shadow) {
        this.confirmDismiss = shadow;
        this.refresh();
        return;
      }
      if (shadows.dismiss(shadow)) {
        if (this.commanderId === shadow) this.commanderId = null;
        this.memberIds = this.memberIds.filter((id) => id !== shadow);
        if (this.selectedId === shadow) this.selectedId = this.sortedArmy()[0]?.id ?? null;
      } else {
        this.message = 'Không giải tán được quân đang viễn chinh.';
      }
    } else if (action === 'equip') {
      const result = shadows.equipGear(this.selectedId, item, { inventory, equipment });
      if (!result.ok) this.message = REASONS[result.reason];
    } else if (action === 'unequip') {
      shadows.unequipGear(this.selectedId, slot);
    } else if (action === 'book') {
      const result = shadows.useBook(this.selectedId, book, progression.level);
      if (!result.ok) this.message = REASONS[result.reason];
      else this.message = result.levelsGained > 0 ? `Lên cấp ${result.level}!` : `+${SHADOW_EXP_BOOKS[book].exp} EXP`;
    } else if (action === 'commander') {
      this.commanderId = this.commanderId === shadow ? null : shadow;
      this.memberIds = [];
      changed = false;
    } else if (action === 'member') {
      this.memberIds = this.memberIds.includes(shadow)
        ? this.memberIds.filter((id) => id !== shadow)
        : [...this.memberIds, shadow];
      changed = false;
    } else if (action === 'floor') {
      this.floor = Number(floor);
      changed = false;
    } else if (action === 'dispatch') {
      const result = expedition.dispatch(this.floor, this.commanderId, this.memberIds, tower);
      if (!result.ok) this.message = REASONS[result.reason];
      else {
        this.commanderId = null;
        this.memberIds = [];
        this.message = 'Đã xuất quân!';
      }
    } else if (action === 'claim') {
      const result = expedition.claim({ progression });
      if (!result) this.message = 'Chưa về tới nơi.';
      else {
        this.game.audio?.play(result.success ? 'success' : 'fail');
        this.message = this.describeClaim(result);
      }
    }

    if (changed) this.game.save();
    this.confirmDismiss = null; // Lần bấm Giải tán đầu tiên đã return ở trên
    this.confirmEvolve = null;
    this.refresh();
  }

  describeClaim(result) {
    if (!result.success) return `Viễn chinh tầng ${result.floor} thất bại (tỉ lệ thắng ${Math.round(result.chance * 100)}%). Quân đã trở về an toàn.`;
    const books = Object.entries(result.books).map(([id, n]) => `${SHADOW_EXP_BOOKS[id].name} x${n}`).join(', ');
    const ups = result.levelUps.map((x) => `${x.name} Lv ${x.level}`).join(', ');
    return `Thắng tầng ${result.floor}! +${result.gold} vàng, +${result.exp} EXP mỗi quân${books ? `, ${books}` : ''}${ups ? `. Lên cấp: ${ups}` : ''}.`;
  }

  // ---------- Vẽ giao diện ----------

  headerHtml() {
    const { shadows, progression } = this.game;
    return `
      <header class="scene-header">
        <div class="scene-title-group">
          <button class="back-circle-btn" data-action="back" aria-label="Quay lại">${BACK_ARROW_SVG}</button>
          <div class="scene-title-wrap">
            <h2 class="scene-title">KHO QUÂN BÓNG${WING_SVG}</h2>
            <span class="scene-subtitle">SHADOW ARMY INVENTORY</span>
          </div>
        </div>
        <div class="currency-bar">
          <span class="currency-pill gold"><i class="currency-dot gold"></i><b>${progression.gold}</b> Vàng<i class="currency-plus">+</i></span>
          <span class="currency-pill stone"><i class="currency-dot stone"></i><b>${shadows.stones}</b> ${STONE.name}<i class="currency-plus">+</i></span>
          <span class="currency-pill"><i class="currency-dot army"></i>Đội: <b>${shadows.squad.length}/${shadows.getCapacity('normal', progression.level)}</b></span>
        </div>
      </header>`;
  }

  tabsHtml() {
    const { shadows, progression } = this.game;
    const tabs = [
      { id: 'army', label: `QUÂN BÓNG (${shadows.size}/${shadows.storageSize})` },
      { id: 'squad', label: `ĐỘI HÌNH (${shadows.squad.length}/${shadows.getCapacity('normal', progression.level)})` },
      { id: 'expedition', label: 'VIỄN CHINH' },
      { id: 'items', label: 'VẬT PHẨM' },
    ];
    return `<nav class="shadow-tabs" aria-label="Mục kho quân bóng">${tabs.map((t) =>
      `<button class="shadow-tab ${this.tab === t.id ? 'active' : ''}" data-action="tab" data-tab="${t.id}">${t.label}</button>`).join('')}</nav>`;
  }

  filterBarHtml() {
    if (this.tab === 'expedition' || this.tab === 'items') return '';
    const filters = [
      { id: 'all', label: 'Tất cả' },
      { id: 'high', label: 'Cao cấp' },
      { id: 'soldier', label: 'Lính' },
      { id: 'squad', label: 'Đang ra trận' },
    ];
    const pills = filters.map((f) =>
      `<button class="filter-pill ${this.filter === f.id ? 'active' : ''}" data-action="filter" data-filter="${f.id}">${f.label}</button>`).join('');
    const sortLabel = this.sortBy === 'rank' ? 'Cấp bậc ↓' : 'Cấp độ ↓';
    return `
      <div class="shadow-filter-bar">
        <div class="filter-pills">${pills}</div>
        <button class="filter-pill active" data-action="sort">${sortLabel}</button>
      </div>`;
  }

  itemsTabHtml() {
    const { shadows } = this.game;
    const books = Object.values(SHADOW_EXP_BOOKS).map((b) =>
      `<li><span><b>${b.name}</b> <small>(+${b.exp} EXP cho Nguyên soái trở lên)</small></span><b class="exp">x${shadows.books[b.id]}</b></li>`).join('');
    const items = Object.values(EVOLUTION_ITEMS).map((item) =>
      `<li><span><b>${item.name}</b> <small>(Dùng để tiến hóa quân bóng đặc biệt)</small></span><b class="exp">x${shadows.items[item.id]}</b></li>`).join('');
    return `
      <div class="shadow-box">
        <div class="shadow-box-head"><h3>Vật phẩm quân bóng</h3><small>Nguyên liệu nâng cấp & tiến hóa</small></div>
        <ul class="stat-list">
          <li><span><b>${STONE.name}</b> <small>(Thăng bậc quân bóng)</small></span><b class="exp">x${shadows.stones}</b></li>
          ${items}
          ${books}
        </ul>
      </div>`;
  }

  refresh() {
    const { shadows, progression } = this.game;
    this.shownSeconds = this.game.expedition.getStatus()?.remaining ?? null;
    const message = this.message ? `<p class="menu-message">${this.message}</p>` : '';
    let body = '';
    if (this.tab === 'expedition') {
      body = `<div class="shadow-workspace single"><section class="shadow-col">${this.expeditionHtml()}</section></div>`;
    } else if (this.tab === 'items') {
      body = `<div class="shadow-workspace single"><section class="shadow-col">${this.itemsTabHtml()}</section></div>`;
    } else {
      body = `
        <div class="shadow-workspace">
          <section class="shadow-col">${this.storageHtml()}</section>
          <section class="shadow-col">
            ${this.detailHtml()}
            ${this.expeditionHtml()}
          </section>
        </div>`;
    }
    this.panel.innerHTML = `
      ${this.headerHtml()}
      ${this.tabsHtml()}
      ${this.filterBarHtml()}
      ${message}
      ${body}
      <div class="tower-footer">
        <span>Kho: <b class="exp">${shadows.size}/${shadows.storageSize}</b>   Đội quân bóng: <b class="exp">${shadows.squad.length}/${shadows.getCapacity('normal', progression.level)}</b>   Vàng: <b class="gold">${progression.gold}</b></span>
        <button class="menu-btn small" data-action="back">Quay lại tháp</button>
      </div>
    `;
  }

  tag(text, color) {
    return `<small style="color:${color}">[${text}]</small>`;
  }

  storageHtml() {
    const { shadows, progression } = this.game;
    // Lưới thẻ: viền phát sáng theo cấp bậc, huy hiệu vai trò ở góc trái, cấp độ ở góc phải
    const rows = this.filteredArmy().map((record) => {
      const rank = shadows.getRank(record);
      const role = SHADOW_ROLES[SHADOW_SOURCES[record.sourceId].role];
      const art = CREATURE_SPRITES[SHADOW_SOURCES[record.sourceId].sprite];
      const classes = ['shadow-card'];
      if (art) classes.push('has-art');
      if (record.id === this.selectedId) classes.push('selected');
      if (shadows.isInSquad(record.id)) classes.push('in-squad');
      const marks = [
        shadows.isBusy(record.id) ? '<i class="mark busy">Viễn chinh</i>' : '',
        shadows.isInSquad(record.id) ? '<i class="mark squad">Trong đội</i>' : '',
      ].join('');
      return `<li><button class="${classes.join(' ')}" style="--rank:${rank.color}" data-action="select" data-shadow="${record.id}" aria-label="Chọn ${record.name}">
        <span class="role-badge" style="background:${role.color}">${role.name}</span>
        <span class="card-lv-badge">Lv.${record.level}</span>
        ${art ? `<img class="card-art" src="${art.src}" alt="" aria-hidden="true">` : ''}
        <b class="card-name">${record.name}</b>
        <span class="card-rank">${rank.name}</span>
        <span class="card-level">Lv ${record.level}</span>
        <span class="card-marks">${marks}</span></button></li>`;
    });
    const books = Object.values(SHADOW_EXP_BOOKS)
      .map((book) => `${book.name}: <b class="exp">${shadows.books[book.id]}</b>`).join(' | ') + ` | ${STONE.name}: <b class="exp">${shadows.stones}</b>`;
    return `
      <div class="shadow-box">
        <div class="shadow-box-head">
          <h3>Kho quân bóng (${shadows.size}/${shadows.storageSize})</h3>
          <small>Sức chứa đội: <b>${shadows.squad.length}/${shadows.getCapacity('normal', progression.level)}</b></small>
        </div>
        <ul class="shadow-grid four-col">${rows.join('') || '<li><small>Kho trống. Mở khóa Arise rồi thu phục quái vừa gục (phím R).</small></li>'}</ul>
        <div class="shadow-rules-meta">
          ${this.formationsHtml()}
          ${this.ranksHtml()}
          <p class="exp-line">Sách EXP: ${books}</p>
        </div>
      </div>`;
  }

  /** Bảy cấp bậc chia hai nhóm, kèm số quân đang có ở từng bậc và quy tắc khi gục trong trận. */
  ranksHtml() {
    const { shadows } = this.game;
    return RANK_GROUPS.map((group) => {
      const survives = group.ranks.every((id) => SHADOW_RANKS[id].survivesDeath);
      const ranks = group.ranks.map((id) => {
        const count = shadows.army.filter((record) => shadows.getRankId(record) === id).length;
        return `<span style="color:${SHADOW_RANKS[id].color}">${SHADOW_RANKS[id].name} <b>${count}</b></span>`;
      }).join(' · ');
      return `<p class="exp-line"><b>${group.name}</b> (${survives ? 'gục vẫn ở kho để hồi phục' : 'gục là bị loại khỏi kho'}): ${ranks}</p>`;
    }).join('');
  }

  /** Số ô đang dùng / đã mở theo từng nhóm cấp bậc của đội quân bóng. */
  formationsHtml() {
    const { shadows, progression } = this.game;
    const groups = shadows.getGroupUsage('normal', progression.level)
      .map((g) => `${g.name} ${g.used}/${g.limit}${g.limit < g.max ? ` (tối đa ${g.max})` : ''}`).join(', ');
    return `<p class="exp-line"><b>${SQUAD_RULES.normal.name}</b>: ${groups}</p>`;
  }

  /** Thăng bậc bằng Đá Bóng Tối: bậc kế, giá, cấp yêu cầu và tỉ lệ. */
  promotionHtml(record, busy) {
    const { shadows } = this.game;
    const step = shadows.getPromotion(record);
    if (!step) return '';
    const enoughLevel = record.level >= step.minLevel;
    const refund = step.failRefund > 0 ? `, thất bại hoàn ${Math.round(step.failRefund * 100)}% đá` : '';
    return `<p><button class="menu-btn small" data-action="promote" data-shadow="${record.id}" ${busy || !enoughLevel || shadows.stones < step.cost ? 'disabled' : ''}>Thăng bậc lên ${SHADOW_RANKS[step.to].name}</button>
      <small>${step.cost} ${STONE.name} (có ${shadows.stones}), cần Lv ${step.minLevel}${enoughLevel ? '' : ` (đang Lv ${record.level})`}, tỉ lệ ${Math.round(step.rate * 100)}%${refund}.</small></p>`;
  }

  evolutionHtml(record, busy) {
    const { shadows } = this.game;
    const step = shadows.getEvolution(record);
    if (!step) return '';
    const item = EVOLUTION_ITEMS[step.itemId];
    const have = shadows.items[step.itemId];
    const label = this.confirmEvolve === record.id ? 'Bấm lần nữa' : `Tiến hóa lên ${SHADOW_RANKS[step.to].name}`;
    return `<p><button class="menu-btn small" data-action="evolve" data-shadow="${record.id}" ${busy || have <= 0 ? 'disabled' : ''}>${label}</button>
      <small>Cần 1 ${item.name} (đang có ${have}). Rơi từ các chế độ Thử thách.</small></p>`;
  }

  detailHtml() {
    const { shadows } = this.game;
    const record = this.selectedId ? shadows.get(this.selectedId) : null;
    if (!record) return '<div class="shadow-box"><h3>Chi tiết</h3><p>Chọn một quân bóng trong kho.</p></div>';

    const stats = shadows.getCombatStats(record);
    const rank = shadows.getRank(record);
    const art = CREATURE_SPRITES[SHADOW_SOURCES[record.sourceId].sprite];
    const busy = shadows.isBusy(record.id);
    const { level } = this.game.progression;
    const squadButtons = shadows.isInSquad(record.id)
      ? `<button class="menu-btn small squad-btn" data-action="squad_remove" data-shadow="${record.id}">Rút khỏi đội</button>`
      : `<button class="menu-btn small squad-btn" data-action="squad_add" data-shadow="${record.id}" ${busy || !shadows.hasSlot(record.id, 'normal', level) ? 'disabled' : ''}>Vào đội</button>`;
    const dismissLabel = this.confirmDismiss === record.id ? 'Bấm lần nữa' : 'Giải tán';
    const privileges = [
      rank.canEquip ? 'mang trang bị' : null,
      rank.canUseBooks ? 'dùng sách EXP' : null,
      rank.commandSize ? `chỉ huy viễn chinh (dẫn tối đa ${rank.commandSize} quân)` : null,
    ].filter(Boolean);
    const expText = stats.level < this.game.progression.level + (rank.levelCapBonus ?? 0)
      ? `EXP ${stats.exp}/${stats.expToNext}`
      : 'Cấp tối đa';

    return `
      <div class="shadow-box">
        <div class="shadow-hero">
          <div class="shadow-portrait" style="--rank:${rank.color}">
            ${art ? `<img src="${art.src}" alt="" aria-hidden="true">` : ''}
            <span class="lv-tag">${stats.level}</span>
          </div>
          <div class="shadow-hero-info">
            <h3 style="color:${rank.color}">${record.name} - ${rank.name}</h3>
            <p>${stats.roleName} · Lv ${stats.level} <small>(${expText})</small></p>
            <div class="shadow-subtabs" aria-hidden="true">
              <span class="shadow-subtab active">THÔNG TIN</span>
              <span class="shadow-subtab">TRANG BỊ</span>
              <span class="shadow-subtab">NÂNG CẤP</span>
            </div>
          </div>
        </div>
        <p class="bonus-line">Đặc quyền: ${privileges.length ? privileges.join(', ') : 'chưa có (Nguyên soái trở lên mới có)'}</p>
        <div class="shadow-stats-grid">
          <span>HP: <b>${stats.maxHp}</b></span>
          <span>ATK: <b>${stats.atk}</b></span>
          <span>DEF: <b>${stats.def}</b></span>
          <span>Chí mạng: <b>${(stats.crit * 100).toFixed(0)}%</b></span>
        </div>
        <div class="shadow-skill-pill">Kỹ năng: ${stats.skill
    ? `<b>${stats.skill.name}</b> <small>(ATK x${stats.skill.damageMultiplier.toFixed(1)}, hồi ${stats.skill.cooldown} giây)</small>`
    : `<small>mở ở Lv ${SHADOW_SKILL_UNLOCK_LEVEL}</small>`}</div>
        <p class="rename-row"><input data-role="name" maxlength="${SHADOW_NAME_MAX}" value="${record.name}" aria-label="Tên quân bóng">
        <button class="menu-btn small" data-action="rename">Đặt tên</button></p>
        ${this.evolutionHtml(record, busy)}
        ${this.promotionHtml(record, busy)}
        <div class="shadow-actions-row">${squadButtons}
        <button class="menu-btn small danger-btn" data-action="dismiss" data-shadow="${record.id}" ${busy ? 'disabled' : ''}>${dismissLabel}</button></div>
        ${rank.canEquip ? this.gearHtml(record) : ''}
        ${rank.canUseBooks ? this.booksHtml() : ''}
      </div>`;
  }

  gearHtml(record) {
    const { shadows, inventory, equipment } = this.game;
    const rows = SLOTS.map((slot) => {
      const worn = record.gear[slot] ? inventory.getItem(record.gear[slot]) : null;
      const options = inventory.list(slot)
        .filter((item) => item.id !== record.gear[slot])
        .map((item) => {
          const owner = shadows.getGearOwner(item.id);
          const blocked = equipment.isEquipped(item.id) ? 'Nhân vật đang mặc' : owner ? `${owner.name} đang mang` : '';
          return blocked
            ? `<small>${item.name} (${blocked})</small>`
            : `<button class="menu-btn small" data-action="equip" data-item="${item.id}" title="${this.itemStats(item)}">Mặc ${item.name}${inventory.getLevel(item.id) ? ` +${inventory.getLevel(item.id)}` : ''}</button>`;
        });
      const current = worn
        ? `<div class="shadow-gear-slot-head"><span style="color:${RARITIES[worn.rarity].color}"><b>${worn.name}</b></span>
           <button class="menu-btn small" data-action="unequip" data-slot="${slot}">Tháo</button></div>
           <small>${this.itemStats(worn)}</small>`
        : '<small>(trống)</small>';
      return `<li class="shadow-gear-slot">
        <div class="shadow-gear-slot-head"><span>${SLOT_NAMES[slot]}</span></div>
        ${current}
        ${options.length ? `<div class="shadow-gear-options">${options.join(' ')}</div>` : ''}
      </li>`;
    });
    return `<h3 class="shadow-gear-title">Trang bị</h3><ul class="shadow-gear-grid">${rows.join('')}</ul>`;
  }

  /** Chỉ số thực tế của món (đã tính cường hóa). */
  itemStats(item) {
    const stats = this.game.inventory.getStats(item.id) ?? item;
    const parts = [];
    if (stats.atk) parts.push(`ATK +${stats.atk}`);
    if (stats.def) parts.push(`DEF +${stats.def}`);
    if (stats.hp) parts.push(`HP +${stats.hp}`);
    if (stats.crit) parts.push(`Chí mạng +${+(stats.crit * 100).toFixed(1)}%`);
    return parts.join(', ');
  }

  booksHtml() {
    const { shadows } = this.game;
    const rows = Object.values(SHADOW_EXP_BOOKS).map((book) => `<li class="shadow-book-card">
      <span><b>${book.name}</b></span>
      <small>+${book.exp} EXP</small>
      <div class="book-row"><b class="exp">${shadows.books[book.id]}</b>
      <button class="menu-btn small" data-action="book" data-book="${book.id}" ${shadows.books[book.id] > 0 ? '' : 'disabled'}>DÙNG</button></div>
    </li>`);
    return `<h3 class="shadow-gear-title">Sách kinh nghiệm</h3><ul class="shadow-books-grid">${rows.join('')}</ul>`;
  }

  expeditionHtml() {
    const { shadows, expedition, tower } = this.game;
    const status = expedition.getStatus();
    const commanders = shadows.army.filter((r) => expedition.canCommand(r));
    if (!status && commanders.length === 0) {
      return `<div class="shadow-box"><h3>Viễn chinh</h3>
        <p><small>Thu phục được Nguyên soái hoặc Đại nguyên soái (từ boss) để dẫn quân đi chinh chiến mà không cần nhân vật.</small></p></div>`;
    }
    if (status) return this.activeExpeditionHtml(status);

    const cleared = tower.highestCleared;
    const commander = this.commanderId ? shadows.get(this.commanderId) : null;
    const commanderButtons = commanders.map((r) => `<button class="menu-btn small" data-action="commander" data-shadow="${r.id}" ${shadows.isBusy(r.id) ? 'disabled' : ''}>${r.id === this.commanderId ? '✔ ' : ''}${r.name}</button>`).join(' ');
    let membersHtml = '';
    let preview = '';
    if (commander) {
      const limit = expedition.getCommandSize(commander);
      const candidates = this.sortedArmy().filter((r) => r.id !== commander.id && !shadows.isBusy(r.id));
      membersHtml = `<p>Quân đi cùng (${this.memberIds.length}/${limit}):</p>
        <ul class="stat-list">${candidates.map((r) => {
          const on = this.memberIds.includes(r.id);
          const full = !on && this.memberIds.length >= limit;
          return `<li><span style="color:${shadows.getRank(r).color}">${r.name} <small>Lv ${r.level}</small></span>
            <button class="menu-btn small" data-action="member" data-shadow="${r.id}" ${full ? 'disabled' : ''}>${on ? 'Bỏ' : 'Chọn'}</button></li>`;
        }).join('') || '<li><small>Không còn quân nào khác.</small></li>'}</ul>`;
      if (cleared >= 1) {
        const ids = [commander.id, ...this.memberIds];
        const chance = Math.round(expedition.getChance(this.floor, ids) * 100);
        preview = `<p>Tầng ${this.floor}: tỉ lệ thắng <b class="exp">${chance}%</b>, mất ${formatTime(expedition.getDuration(this.floor))}.
          Sức mạnh ${Math.round(expedition.getPartyPower(ids))} / yêu cầu ${Math.round(expedition.getRequirement(this.floor))}.</p>
          <button class="menu-btn small" data-action="dispatch">Xuất quân</button>`;
      }
    }
    // Tới 100 tầng nên chọn bằng nút tăng / giảm thay vì một nút cho mỗi tầng
    const stepButton = (label, target) => {
      const next = Math.max(1, Math.min(cleared, target));
      return `<button class="menu-btn small" data-action="floor" data-floor="${next}"${next === this.floor ? ' disabled' : ''}>${label}</button>`;
    };
    const floorButtons = [
      stepButton('−10', this.floor - 10),
      stepButton('−1', this.floor - 1),
      `<b>${this.floor} / ${cleared}</b>`,
      stepButton('+1', this.floor + 1),
      stepButton('+10', this.floor + 10),
      stepButton('Cao nhất', cleared),
    ].join(' ');
    return `
      <div class="status-box">
        <h3>Viễn chinh</h3>
        <p><small>Chỉ huy là Nguyên soái / Đại nguyên soái; quân tham gia rời đội hình cho tới khi về. Thắng: vàng, EXP quân, sách EXP.</small></p>
        <p>Chỉ huy: ${commanderButtons}</p>
        ${cleared >= 1 ? `<p>Tầng: ${floorButtons}</p>` : '<p><small>Cần vượt qua ít nhất 1 tầng.</small></p>'}
        ${membersHtml}
        ${preview}
      </div>`;
  }

  activeExpeditionHtml(status) {
    const { shadows } = this.game;
    const names = [status.commanderId, ...status.memberIds].map((id) => shadows.get(id)?.name).filter(Boolean).join(', ');
    return `
      <div class="status-box">
        <h3>Viễn chinh đang diễn ra</h3>
        <p>Tầng ${status.floor}: ${names}</p>
        <p data-role="eta">${status.ready ? 'Đã về tới nơi!' : `Còn ${formatTime(status.remaining)}`}</p>
        <button class="menu-btn small" data-action="claim" ${status.ready ? '' : 'disabled'}>Nhận thưởng</button>
      </div>`;
  }

  /** Tham số chuyển scene: giữ `from: 'hub'` để các màn nối nhau vẫn quay về Sảnh. */
  navParams() {
    return this.from ? { from: this.from } : undefined;
  }

  /** Thoát: về Sảnh nếu được mở từ Sảnh, ngược lại về Tháp. */
  back() {
    if (this.from === 'hub') this.game.scenes.change('hub', { from: 'shadows' });
    else this.game.scenes.change('tower');
  }

  update() {
    const { input, expedition } = this.game;
    // Đang gõ tên thì không vẽ lại, tránh mất chữ đang nhập
    if (globalThis.document?.activeElement?.tagName === 'INPUT') return;
    if (input.wasPressed('Escape') || input.wasPressed('KeyV')) {
      this.back();
      return;
    }
    // Đồng hồ đếm ngược: chỉ vẽ lại khi số giây hiển thị đổi
    const status = expedition.getStatus();
    if (status && this.shownSeconds !== null && Math.ceil(status.remaining) !== Math.ceil(this.shownSeconds)) this.refresh();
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
