// Màn Kho quân bóng: kho chứa, đội hình ra trận, trang bị và sách EXP (Nguyên soái trở lên), viễn chinh.
// Giao diện HTML/CSS theo phong cách dark-fantasy neon tím; mọi thay đổi dữ liệu đi qua ShadowSystem / ExpeditionSystem rồi tự lưu.

import { SHADOW_SKILL_UNLOCK_LEVEL } from '../data/shadowSkillData.js';
import {
  SHADOW_ROLES, SHADOW_SOURCES, SHADOW_EXP_BOOKS, SHADOW_RANKS, SHADOW_NAME_MAX, SQUAD_RULES, EVOLUTION_ITEMS, RANK_GROUPS,
} from '../data/shadowData.js';
import { SLOTS, SLOT_NAMES, RARITIES } from '../data/equipmentData.js';
import { STONE } from '../data/ascensionData.js';
import { CREATURE_SPRITES } from '../data/assetManifest.js';
import { unitPower } from '../systems/ExpeditionSystem.js';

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
  const total = Math.max(0, Math.ceil(seconds));
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

// Chân dung chất lượng cao riêng cho UI (fallback về sprite chiến đấu hoặc SVG)
const PORTRAIT_OVERRIDES = {
  shadow_sovereign: { src: 'assets/portraits/shadow_sovereign.jpg', cover: true },
  orc_warlord: { src: 'assets/portraits/orc_warlord.jpg', cover: true },
  orc: { src: 'assets/portraits/orc.jpg', cover: true },
  shadow_knight: { src: 'assets/sprites/creatures/knight_shadow.png', cover: false, blueShift: true },
};

const SKELETON_SVG = `<svg class="card-svg-art" viewBox="0 0 120 120" aria-hidden="true">
  <defs>
    <radialGradient id="skBg" cx="50%" cy="42%" r="60%"><stop offset="0%" stop-color="#3c4c7d"/><stop offset="65%" stop-color="#141830"/><stop offset="100%" stop-color="#090a18"/></radialGradient>
    <radialGradient id="skEye" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#d6f4ff"/><stop offset="55%" stop-color="#5cc4ff"/><stop offset="100%" stop-color="#5cc4ff" stop-opacity="0"/></radialGradient>
    <linearGradient id="skBone" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#f2ecdf"/><stop offset="65%" stop-color="#cbbda8"/><stop offset="100%" stop-color="#7c7060"/></linearGradient>
    <linearGradient id="skCloak" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#2b2644"/><stop offset="100%" stop-color="#0e0b1f"/></linearGradient>
  </defs>
  <rect width="120" height="120" fill="url(#skBg)"/>
  <circle cx="60" cy="48" r="44" fill="#6b8dff" opacity="0.14"/>
  <path d="M10 120c6-26 22-40 50-40s44 14 50 40z" fill="url(#skCloak)" stroke="#4c4a75" stroke-width="1.6"/>
  <path d="M26 54c0-24 14-42 34-42s34 18 34 42c0 12-4 22-8 28H34c-4-6-8-16-8-28z" fill="url(#skCloak)" stroke="#4b4770" stroke-width="1.4"/>
  <path d="M38 88c6 12 14 19 22 19s16-7 22-19" fill="none" stroke="#c8bfa8" stroke-width="3" stroke-linecap="round"/>
  <path d="M44 96l16 14 16-14" fill="none" stroke="#9e9684" stroke-width="2.2"/>
  <path d="M38 48c0-15 10-25 22-25s22 10 22 25c0 9-3 15-7 19l-2 9c0 3-2 4-5 4H52c-3 0-5-1-5-4l-2-9c-4-4-7-10-7-19z" fill="url(#skBone)" stroke="#463f38" stroke-width="1.6"/>
  <path d="M42 40c4-8 10-12 18-12s14 4 18 12" fill="none" stroke="#fff8ea" stroke-width="1.6" opacity="0.45"/>
  <ellipse cx="50" cy="52" rx="6.8" ry="7.2" fill="#0d0d1d"/>
  <ellipse cx="70" cy="52" rx="6.8" ry="7.2" fill="#0d0d1d"/>
  <circle cx="50" cy="52" r="5.5" fill="url(#skEye)"/>
  <circle cx="70" cy="52" r="5.5" fill="url(#skEye)"/>
  <path d="M60 58l-3.6 7h7.2z" fill="#231f24"/>
  <path d="M49 71h22M52 68.5v5.5M56 68.5v5.5M60 68.5v5.5M64 68.5v5.5M68 68.5v5.5" stroke="#3b342e" stroke-width="1.5"/>
  <path d="M98 118l-8-46" stroke="#c8d6f0" stroke-width="3.2" stroke-linecap="round"/>
  <path d="M90 72l-8-14 14 10z" fill="#9bd8ff" opacity="0.85"/>
</svg>`;

const BACK_BTN_HTML = (action) => `
  <button class="back-circle-btn" data-action="${action}" aria-label="Quay lại">
    <svg class="back-crest" viewBox="0 0 64 64" aria-hidden="true">
      <path d="M10 32C10 14 26 6 42 12c-8 1-14 6-16 14" fill="none" stroke="rgba(182,148,255,0.65)" stroke-width="2"/>
      <path d="M10 32C10 50 26 58 42 52c-8-1-14-6-16-14" fill="none" stroke="rgba(182,148,255,0.65)" stroke-width="2"/>
      <path d="M4 32l8-6v12zM48 8l2 8 8 2-8 2-2 8-2-8-8-2 8-2z" fill="#c7a4ff" opacity="0.85"/>
    </svg>
    <svg class="back-arrow" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg>
  </button>`;

const WING_SVG = '<svg class="title-wing" viewBox="0 0 110 34" aria-hidden="true"><defs><linearGradient id="wingGlow2" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#f2d6ff"/><stop offset="45%" stop-color="#a862ff"/><stop offset="100%" stop-color="#5a26cc" stop-opacity="0"/></linearGradient></defs><path fill="url(#wingGlow2)" d="M4 22c14-14 26-18 46-12-10 3-18 8-24 16 14-7 28-10 48-6-14 3-26 6-36 10 20-3 40-3 66-10-18-6-36-13-56-16C26 1 12 8 4 22z"/><path fill="#f5e6ff" opacity="0.7" d="M12 19c6-7 13-11 22-11-6 3-10 7-14 12z"/></svg>';

const UI_ICONS = {
  gold: '<svg class="ui-ico gold" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="url(#gCoin2)" stroke="#ffea99" stroke-width="1.2"/><defs><radialGradient id="gCoin2" cx="35%" cy="30%"><stop offset="0%" stop-color="#fff4b8"/><stop offset="55%" stop-color="#f0b429"/><stop offset="100%" stop-color="#9c6100"/></radialGradient></defs><circle cx="12" cy="12" r="6" fill="none" stroke="rgba(120,66,0,0.45)" stroke-width="1.2"/></svg>',
  stone: '<svg class="ui-ico stone" viewBox="0 0 24 24" aria-hidden="true"><path fill="#b86bff" stroke="#f0d4ff" stroke-width="1" d="M12 2 5 9l3 11 4 2 4-2 3-11z"/><path fill="#e7b8ff" opacity="0.65" d="M12 2 8 9l4 13z"/></svg>',
  army: '<svg class="ui-ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zm6.5-1a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6zM9 13c-3 0-6 1.5-6 4v2h12v-2c0-2.5-3-4-6-4zm6.5 1c-.8 0-1.6.1-2.3.4 1.1.9 1.8 2.1 1.8 3.6v1h6v-1.5c0-2-2.6-3.5-5.5-3.5z"/></svg>',
  swords: '<svg class="ui-ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6.2 2.4 12 8.2l5.8-5.8 2.8 2.8L14.8 11l3.6 3.6-1.4 1.4-3.6-3.6-1.4 1.4 1.4 1.4-1.4 1.4-1.4-1.4-4.2 4.2-2.8-2.8L7.8 12.4 6.4 11 5 12.4 3.6 11 7.2 7.4 3.4 3.6z"/></svg>',
  shield: '<svg class="ui-ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2 4 5.5v6c0 5.1 3.4 9.5 8 10.8 4.6-1.3 8-5.7 8-10.8v-6L12 2zm0 2.5 5.5 2.4v4.6c0 3.7-2.4 7-5.5 8.1-3.1-1.1-5.5-4.4-5.5-8.1V6.9L12 4.5z"/></svg>',
  heart: '<svg class="ui-ico stat-hp" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 21s-7.5-4.7-9.5-9.1C1 8.5 3.3 5 6.8 5c2.1 0 3.6 1.1 5.2 2.9C13.6 6.1 15.1 5 17.2 5 20.7 5 23 8.5 21.5 11.9 19.5 16.3 12 21 12 21z"/></svg>',
  atk: '<svg class="ui-ico stat-atk" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20.7 2.3 21 3l-.4 6.2-7.7 7.7-1.8-1.8L18.8 7.4 15.6 4.2zM3.3 17.7l3-3 1.4 1.4-1 1 2.6 2.6-1.4 1.4-2.6-2.6-1 1zM5.4 14.6 9.4 18.6l-2.9 2.9-4-4z"/></svg>',
  def: '<svg class="ui-ico stat-def" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2 4 5.5v6c0 5.1 3.4 9.5 8 10.8 4.6-1.3 8-5.7 8-10.8v-6L12 2z"/></svg>',
  crit: '<svg class="ui-ico stat-crit" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13 2 4 14h6l-1 8 9-12h-6l1-8z"/></svg>',
  skillOrb: '<svg class="skill-orb-svg" viewBox="0 0 36 36" aria-hidden="true"><defs><radialGradient id="sOrb" cx="40%" cy="35%"><stop offset="0%" stop-color="#f2d6ff"/><stop offset="45%" stop-color="#9e4dff"/><stop offset="100%" stop-color="#2c0c66"/></radialGradient></defs><circle cx="18" cy="18" r="17" fill="url(#sOrb)" stroke="#d9b3ff" stroke-width="1.4"/><path d="M22 9c-6 0-11 4.5-11 10 0 3.2 1.6 6 4 7.7-1.2-2.4-.8-6.4 2.2-9.5 3-3.1 6.7-3.4 9.3-2.1C25.6 11.4 24 9 22 9z" fill="#fff" opacity="0.88"/></svg>',
  crown: '<svg class="ui-ico gold" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 18 2 7l5.5 4.5L12 5l4.5 6.5L22 7l-1 11H3z"/></svg>',
  flame: '<svg class="ui-ico role-flame" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.5 2s1.5 3-1 6c-1.5 1.8-1 3.5-1 3.5S9 9.5 9.5 6C6.5 8.5 5 11.6 5 14.5 5 18.6 8.1 22 12 22s7-3.4 7-7.5c0-4.2-2.5-8.5-5.5-12.5z"/></svg>',
  clock: '<svg class="ui-ico dim" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 10.4 3.5 2.1-.8 1.3L11 13V7h2v5.4z"/></svg>',
  weapon: '<svg class="slot-ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M19.5 3 21 4.5l-9.2 9.2-1.5-1.5L19.5 3zM5 17.5l2.5-2.5 1.5 1.5L6.5 19l1.8 1.8-1.4 1.4-2.1-2.1-1.9 1.9-1.4-1.4 1.9-1.9L1.3 16.6l1.4-1.4z"/></svg>',
  armor: '<svg class="slot-ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2 5 5l1 5v10h12V10l1-5-7-3zm0 2.6L16.2 6l-.7 3.5H8.5L7.8 6 12 4.6z"/></svg>',
  helmet: '<svg class="slot-ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2C7.6 2 4 5.6 4 10v7l3 3h3v-5H8v-3h8v3h-2v5h3l3-3v-7c0-4.4-3.6-8-8-8z"/></svg>',
  accessory: '<svg class="slot-ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2 9 6h6l-3-4zm0 6a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm0 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8z"/></svg>',
  bookSmall: '<svg class="book-ico small" viewBox="0 0 28 32" aria-hidden="true"><path fill="#2ec486" d="M4 5a3 3 0 0 1 3-3h16v25H7a3 3 0 0 0-3 3V5z"/><path fill="#146c49" d="M4 25a3 3 0 0 1 3-3h16v6H7a3 3 0 0 0-3 3z"/><path fill="#a8f5d1" d="M9 7h10v2H9zm0 4h8v1.6H9z"/><circle cx="15" cy="17" r="2.2" fill="#e6fff2"/></svg>',
  bookMedium: '<svg class="book-ico medium" viewBox="0 0 28 32" aria-hidden="true"><path fill="#f59e0b" d="M4 5a3 3 0 0 1 3-3h16v25H7a3 3 0 0 0-3 3V5z"/><path fill="#92400e" d="M4 25a3 3 0 0 1 3-3h16v6H7a3 3 0 0 0-3 3z"/><path fill="#fde68a" d="M9 7h10v2H9zm0 4h8v1.6H9z"/><path d="M15 14l2.5 3-2.5 3-2.5-3z" fill="#fff7d6"/></svg>',
  bookLarge: '<svg class="book-ico large" viewBox="0 0 28 32" aria-hidden="true"><path fill="#3b82f6" d="M4 5a3 3 0 0 1 3-3h16v25H7a3 3 0 0 0-3 3V5z"/><path fill="#1e3a8a" d="M4 25a3 3 0 0 1 3-3h16v6H7a3 3 0 0 0-3 3z"/><path fill="#bfdbfe" d="M9 7h10v2H9zm0 4h8v1.6H9z"/><path d="M15 13.5l1.1 2.4 2.6.3-1.9 1.8.5 2.5-2.3-1.3-2.3 1.3.5-2.5-1.9-1.8 2.6-.3z" fill="#e0f2fe"/></svg>',
};

const SLOT_ICONS = {
  weapon: UI_ICONS.weapon,
  armor: UI_ICONS.armor,
  helmet: UI_ICONS.helmet,
  accessory: UI_ICONS.accessory,
};

const BOOK_ICONS = {
  small: UI_ICONS.bookSmall,
  medium: UI_ICONS.bookMedium,
  large: UI_ICONS.bookLarge,
};

const EXPEDITION_ZONES = [
  { id: 'abyss', name: 'Vực Sâu Bóng Tối', range: 'Tầng 21–30', minFloor: 21, maxFloor: 30, banner: 'assets/backgrounds/exp_abyss.jpg' },
  { id: 'ruins', name: 'Tàn Tích Pháo Đài', range: 'Tầng 11–20', minFloor: 11, maxFloor: 20, banner: 'assets/backgrounds/exp_ruins.jpg' },
  { id: 'cave', name: 'Hang Động Hắc Ám', range: 'Tầng 1–10', minFloor: 1, maxFloor: 10, banner: 'assets/backgrounds/exp_cave.jpg' },
];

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
    this.tab = 'army'; // 'army' | 'squad' | 'expedition'
    this.detailTab = 'info'; // 'info' | 'gear' | 'upgrade'
    this.renaming = false; // Mở thanh nhập đổi tên khi bấm ĐỔI TÊN
    this.filter = 'all'; // 'all' | 'high' | 'knight' | 'elite' | 'squad'
    this.sortBy = 'rank'; // 'rank' | 'level'
    this.expPickingSlot = null; // null | 'commander' | 'member'
    this.message = '';
    this.shownSeconds = null; // Giây còn lại đang hiển thị, để chỉ vẽ lại khi đổi
  }

  /** @param {{from?: string}} [params] `from: 'hub'` thì thoát về Sảnh thay vì Tháp. */
  enter({ from } = {}) {
    this.from = from;
    const panel = document.createElement('div');
    panel.className = 'status-panel neon-theme shadow-scene';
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
    if (this.filter === 'squad') return list.filter((r) => shadows.isInSquad(r.id));
    if (this.filter === 'high') return list.filter((r) => shadows.getRank(r).survivesDeath);
    if (this.filter === 'knight') return list.filter((r) => ['knight', 'elite_knight'].includes(shadows.getRankId(r)));
    if (this.filter === 'elite') return list.filter((r) => ['normal', 'elite'].includes(shadows.getRankId(r)));
    if (this.filter === 'soldier') return list.filter((r) => !shadows.getRank(r).survivesDeath);
    return list;
  }

  portraitHtml(sourceId, extraClass = '') {
    const override = PORTRAIT_OVERRIDES[sourceId];
    if (override) {
      return `<img class="card-art ${override.cover ? 'is-cover' : 'is-sprite'} ${override.blueShift ? 'blue-shift' : ''} ${extraClass}" src="${override.src}" alt="" aria-hidden="true">`;
    }
    const art = CREATURE_SPRITES[SHADOW_SOURCES[sourceId]?.sprite ?? sourceId];
    if (art) {
      return `<img class="card-art is-sprite ${extraClass}" src="${art.src}" alt="" aria-hidden="true">`;
    }
    if (sourceId === 'skeleton') return SKELETON_SVG;
    return `<div class="card-art-fallback" aria-hidden="true">${UI_ICONS.helmet}</div>`;
  }

  leaderId() {
    const { shadows } = this.game;
    if (shadows.squad.length === 0) return null;
    const inSquad = shadows.squad.map((id) => shadows.get(id)).filter(Boolean);
    inSquad.sort((a, b) => shadows.getRankOrder(b) - shadows.getRankOrder(a) || b.level - a.level);
    return inSquad[0]?.id ?? null;
  }

  activeZoneForFloor(floorNum) {
    return EXPEDITION_ZONES.find((z) => floorNum >= z.minFloor && floorNum <= z.maxFloor)
      ?? (floorNum > 30 ? EXPEDITION_ZONES[0] : EXPEDITION_ZONES[2]);
  }

  handleAction({ action, shadow, item, slot, book, floor, name, tab, detailTab, filter, zone }) {
    const { shadows, equipment, inventory, progression, expedition, tower } = this.game;
    this.message = '';
    let changed = true;

    if (action === 'back') {
      this.back();
      return;
    }
    if (action === 'tab') {
      this.tab = tab;
      this.expPickingSlot = null;
      changed = false;
    } else if (action === 'detail_tab') {
      this.detailTab = detailTab;
      changed = false;
    } else if (action === 'toggle_rename') {
      this.renaming = !this.renaming;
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
      this.renaming = false;
      changed = false;
    } else if (action === 'squad_add') {
      if (!shadows.addToSquad(shadow, progression.level)) {
        this.message = 'Đội quân bóng đã đầy cho cấp bậc này.';
      }
    } else if (action === 'squad_remove') {
      shadows.removeFromSquad(shadow);
    } else if (action === 'squad_auto') {
      const candidates = [...shadows.army]
        .filter((r) => !shadows.isBusy(r.id) && !shadows.isInSquad(r.id))
        .sort((a, b) => shadows.getRankOrder(b) - shadows.getRankOrder(a) || b.level - a.level);
      let added = 0;
      for (const rec of candidates) {
        if (shadows.addToSquad(rec.id, progression.level)) added += 1;
      }
      this.message = added > 0 ? `Đã tự động xếp ${added} quân bóng vào đội.` : 'Đội hình đã đầy hoặc không còn quân trống.';
    } else if (action === 'squad_clear') {
      for (const id of [...shadows.squad]) shadows.removeFromSquad(id);
      this.message = 'Đã rút toàn bộ quân khỏi đội hình.';
    } else if (action === 'squad_save') {
      this.game.save();
      this.message = 'Đã lưu đội hình ra trận!';
      changed = false;
    } else if (action === 'rename') {
      const text = name ?? this.panel.querySelector?.('[data-role="name"]')?.value;
      if (text !== undefined) {
        shadows.rename(this.selectedId, text);
        this.renaming = false;
      }
    } else if (action === 'evolve') {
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
      this.expPickingSlot = null;
      changed = false;
    } else if (action === 'member') {
      this.memberIds = this.memberIds.includes(shadow)
        ? this.memberIds.filter((id) => id !== shadow)
        : [...this.memberIds, shadow];
      changed = false;
    } else if (action === 'exp_pick_slot') {
      this.expPickingSlot = this.expPickingSlot === slot ? null : slot;
      changed = false;
    } else if (action === 'exp_zone') {
      const z = EXPEDITION_ZONES.find((itemZone) => itemZone.id === zone);
      if (z && tower.highestCleared >= z.minFloor) {
        this.floor = Math.min(tower.highestCleared, z.maxFloor);
      } else if (z && tower.highestCleared >= 1) {
        this.floor = tower.highestCleared;
      }
      changed = false;
    } else if (action === 'exp_auto') {
      const commanders = shadows.army
        .filter((r) => expedition.canCommand(r) && !shadows.isBusy(r.id))
        .sort((a, b) => unitPower(shadows.getCombatStats(b)) - unitPower(shadows.getCombatStats(a)));
      if (commanders.length === 0) {
        this.message = 'Không có chỉ huy trống (cần Nguyên soái trở lên).';
      } else {
        const best = commanders[0];
        this.commanderId = best.id;
        const limit = expedition.getCommandSize(best);
        this.memberIds = shadows.army
          .filter((r) => r.id !== best.id && !shadows.isBusy(r.id))
          .sort((a, b) => unitPower(shadows.getCombatStats(b)) - unitPower(shadows.getCombatStats(a)))
          .slice(0, limit)
          .map((r) => r.id);
        this.expPickingSlot = null;
      }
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
        this.expPickingSlot = null;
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
    this.confirmDismiss = null;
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
    const goldText = Number(progression.gold ?? 0).toLocaleString('en-US');
    return `
      <header class="scene-header">
        <div class="scene-title-group">
          ${BACK_BTN_HTML('back')}
          <div class="scene-title-wrap">
            <h2 class="scene-title">KHO QUÂN BÓNG${WING_SVG}</h2>
            <span class="scene-subtitle">SHADOW ARMY INVENTORY</span>
          </div>
        </div>
        <div class="currency-bar">
          <span class="currency-pill gold">${UI_ICONS.gold}<b>${goldText}</b> Vàng<i class="currency-plus">+</i></span>
          <span class="currency-pill stone">${UI_ICONS.stone}<b>${shadows.stones}</b> ${STONE.name}<i class="currency-plus">+</i></span>
          <span class="currency-pill army">${UI_ICONS.army}<b>${shadows.squad.length}/${shadows.getCapacity('normal', progression.level)}</b><i class="currency-plus">+</i></span>
        </div>
      </header>`;
  }

  tabsHtml() {
    const { shadows, progression } = this.game;
    const tabs = [
      { id: 'army', icon: UI_ICONS.army, label: `QUÂN BÓNG (${shadows.size}/${shadows.storageSize})` },
      { id: 'squad', icon: UI_ICONS.swords, label: `ĐỘI HÌNH (${shadows.squad.length}/${shadows.getCapacity('normal', progression.level)})` },
      { id: 'expedition', icon: UI_ICONS.shield, label: 'VIỄN CHINH' },
    ];
    return `<nav class="shadow-tabs three-col" aria-label="Mục kho quân bóng">${tabs.map((t) =>
      `<button class="shadow-tab ${this.tab === t.id ? 'active' : ''}" data-action="tab" data-tab="${t.id}">${t.icon}<span>${t.label}</span></button>`).join('')}</nav>`;
  }

  filterBarHtml() {
    const filters = [
      { id: 'all', label: 'Tất cả' },
      { id: 'high', label: 'Nguyên Soái/Tướng' },
      { id: 'knight', label: 'Hiệp sĩ' },
      { id: 'elite', label: 'Tinh anh' },
      ...(this.tab === 'army' ? [{ id: 'squad', label: 'Đang ra trận' }] : []),
    ];
    const pills = filters.map((f) =>
      `<button class="filter-pill ${this.filter === f.id ? 'active' : ''}" data-action="filter" data-filter="${f.id}">${f.label}</button>`).join('');
    const sortLabel = this.sortBy === 'rank' ? 'Cấp bậc ↓' : 'Cấp độ ↓';
    return `
      <div class="shadow-filter-bar">
        <div class="filter-pills">${pills}</div>
        <i class="filter-sep" aria-hidden="true"></i>
        <button class="filter-pill sort-pill" data-action="sort">${sortLabel}</button>
      </div>`;
  }

  refresh() {
    this.shownSeconds = this.game.expedition.getStatus()?.remaining ?? null;
    const message = this.message ? `<p class="menu-message neon-toast">${this.message}</p>` : '';
    let topBar = '';
    let body = '';

    if (this.tab === 'expedition') {
      body = this.expeditionTabHtml();
    } else if (this.tab === 'squad') {
      body = this.squadTabHtml();
    } else {
      topBar = this.filterBarHtml();
      body = `
        <div class="shadow-workspace army-layout">
          <section class="shadow-col left-col">${this.storageHtml()}</section>
          <section class="shadow-col right-col">
            ${this.detailHtml()}
            <div class="exp-inline-anchor">${this.expeditionCompactHtml()}</div>
          </section>
        </div>`;
    }

    const backLabel = this.from === 'hub' ? '← QUAY LẠI SẢNH' : '← QUAY LẠI THÁP';
    this.panel.innerHTML = `
      ${this.headerHtml()}
      ${this.tabsHtml()}
      ${topBar}
      ${message}
      ${body}
      <div class="shadow-bottom-bar">
        <button class="back-lobby-btn" data-action="back">${backLabel}</button>
      </div>
    `;
  }

  /** Badge cấp góc phải trên thẻ (kim cương vàng cho Nguyên soái/Đại nguyên soái, khiên cho vai trò khác). */
  cardCrestHtml(record, role, rank) {
    if (rank.commandSize) {
      return `<span class="card-crest diamond"><span>${record.level}</span></span>`;
    }
    const icon = role.id === 'tank' || SHADOW_SOURCES[record.sourceId].role === 'tank'
      ? UI_ICONS.def
      : SHADOW_SOURCES[record.sourceId].role === 'damage_dealer'
        ? UI_ICONS.flame
        : UI_ICONS.swords;
    return `<span class="card-crest role" style="color:${role.color}">${icon}</span>`;
  }

  storageHtml() {
    const { shadows, progression } = this.game;
    const leadId = this.leaderId();
    const rows = this.filteredArmy().map((record) => {
      const rank = shadows.getRank(record);
      const role = SHADOW_ROLES[SHADOW_SOURCES[record.sourceId].role];
      const inSquad = shadows.isInSquad(record.id);
      const busy = shadows.isBusy(record.id);
      const isLeader = record.id === leadId;
      const classes = ['shadow-card', 'portrait-card'];
      if (record.id === this.selectedId) classes.push('selected');
      if (inSquad) classes.push('in-squad');
      if (isLeader) classes.push('is-leader');
      const topBadges = [];
      if (isLeader) topBadges.push('<span class="card-badge leader">ĐỘI TRƯỞNG</span>');
      else topBadges.push(`<span class="card-badge rank" style="background:${rank.color}">${rank.name}</span>`);
      if (inSquad) topBadges.push('<span class="card-badge deployed">ĐANG RA TRẬN</span>');
      const marks = [
        busy ? '<i class="mark busy">Viễn chinh</i>' : '',
        inSquad ? '<i class="mark squad">Trong đội</i>' : '',
      ].join('');
      return `<li><button class="${classes.join(' ')}" style="--rank:${rank.color}" data-action="select" data-shadow="${record.id}" aria-label="Chọn ${record.name}">
        <div class="card-art-bg">${this.portraitHtml(record.sourceId)}</div>
        <div class="card-top-badges">${topBadges.join('')}</div>
        ${this.cardCrestHtml(record, role, rank)}
        <div class="card-caption">
          <b class="card-name">${record.name}</b>
          <span class="card-level">Lv. ${record.level}</span>
          ${marks ? `<span class="card-marks">${marks}</span>` : ''}
        </div>
      </button></li>`;
    });

    const books = Object.values(SHADOW_EXP_BOOKS)
      .map((book) => `${book.name}: <b class="exp">${shadows.books[book.id]}</b>`).join(' | ') + ` | ${STONE.name}: <b class="exp">${shadows.stones}</b>`;
    return `
      <div class="shadow-box storage-box">
        <div class="shadow-box-head">
          <h3>Danh sách quân bóng (${shadows.size}/${shadows.storageSize})</h3>
          <small>Kho quân bóng (${shadows.size}/${shadows.storageSize}) · Sức chứa đội: <b>${shadows.squad.length}/${shadows.getCapacity('normal', progression.level)}</b></small>
        </div>
        <ul class="shadow-grid four-col">${rows.join('') || '<li><small>Kho trống. Mở khóa Arise rồi thu phục quái vừa gục (phím R).</small></li>'}</ul>
        <div class="shadow-rules-meta">
          ${this.formationsHtml()}
          ${this.ranksHtml()}
          <p class="exp-line">Sách EXP: ${books}</p>
        </div>
      </div>`;
  }

  /** Tab 2: ĐỘI HÌNH (2 cột khớp ảnh mẫu #4). */
  squadTabHtml() {
    const { shadows, progression } = this.game;
    const cap = shadows.getCapacity('normal', progression.level);
    const leadId = this.leaderId();
    const squadRecords = shadows.squad.map((id) => shadows.get(id)).filter(Boolean);
    const totalPower = squadRecords.reduce((sum, rec) => sum + Math.round(unitPower(shadows.getCombatStats(rec))), 0);
    const usageText = shadows.getGroupUsage('normal', progression.level)
      .map((g) => `${g.name} ${g.used}/${g.limit}`).join(' • ');

    const slots = [];
    for (let i = 0; i < cap; i += 1) {
      const rec = squadRecords[i];
      if (rec) {
        const rank = shadows.getRank(rec);
        const isLeader = rec.id === leadId;
        slots.push(`<div class="formation-slot filled ${isLeader ? 'is-leader' : ''}" style="--rank:${rank.color}">
          <div class="card-art-bg">${this.portraitHtml(rec.sourceId)}</div>
          <div class="card-top-badges">
            ${isLeader ? '<span class="card-badge leader">ĐỘI TRƯỞNG</span>' : `<span class="card-badge rank" style="background:${rank.color}">${rank.name}</span>`}
            ${isLeader ? '<span class="card-badge deployed">ĐANG RA TRẬN</span>' : ''}
          </div>
          ${rank.commandSize ? `<span class="card-crest diamond"><span>${rec.level}</span></span>` : ''}
          <div class="card-caption">
            <b class="card-name">${rec.name}</b>
            <span class="card-level">Lv. ${rec.level}</span>
            <button class="slot-action-btn remove" data-action="squad_remove" data-shadow="${rec.id}">BỎ</button>
          </div>
        </div>`);
      } else {
        slots.push(`<div class="formation-slot empty">
          <div class="rune-empty-bg" aria-hidden="true"></div>
          <span class="plus-glyph">+</span>
          <small>THÊM</small>
        </div>`);
      }
    }

    const poolCards = this.filteredArmy().map((rec) => {
      const rank = shadows.getRank(rec);
      const role = SHADOW_ROLES[SHADOW_SOURCES[rec.sourceId].role];
      const inSquad = shadows.isInSquad(rec.id);
      const busy = shadows.isBusy(rec.id);
      const canAdd = !busy && !inSquad && shadows.hasSlot(rec.id, 'normal', progression.level);
      return `<div class="formation-slot pool-card ${inSquad ? 'in-team' : ''} ${busy ? 'is-busy' : ''}" style="--rank:${rank.color}">
        <div class="card-art-bg">${this.portraitHtml(rec.sourceId)}</div>
        <div class="card-top-badges">
          ${inSquad ? '<span class="card-badge deployed">ĐANG TRONG ĐỘI</span>' : busy ? '<span class="card-badge busy-tag">VIỄN CHINH</span>' : `<span class="card-badge rank" style="background:${rank.color}">${rank.name}</span>`}
        </div>
        ${this.cardCrestHtml(rec, role, rank)}
        <div class="card-caption">
          <b class="card-name">${rec.name}</b>
          <span class="card-level">Lv. ${rec.level}</span>
          ${inSquad
            ? `<button class="slot-action-btn in-team-btn" data-action="squad_remove" data-shadow="${rec.id}">BỎ</button>`
            : `<button class="slot-action-btn add" data-action="squad_add" data-shadow="${rec.id}" ${canAdd ? '' : 'disabled'}>VÀO ĐỘI</button>`}
        </div>
      </div>`;
    });

    return `
      <div class="shadow-workspace squad-layout">
        <section class="shadow-box formation-panel">
          <div class="shadow-box-head col-head">
            <h3>ĐỘI HÌNH RA TRẬN (${shadows.squad.length}/${cap})</h3>
            <small>Chọn tối đa ${cap} quân bóng ra trận • Đội trưởng dẫn đầu đội hình</small>
          </div>
          <div class="formation-grid">${slots.join('')}</div>
          <div class="formation-summary">
            <span>Lực chiến đội: <b class="gold">${totalPower.toLocaleString('en-US')}</b></span>
            <i class="sum-sep" aria-hidden="true"></i>
            <span>${usageText}</span>
          </div>
          <div class="formation-actions">
            <button class="form-btn ghost-blue" data-action="squad_auto">TỰ ĐỘNG XẾP</button>
            <button class="form-btn danger" data-action="squad_clear">HỦY TOÀN BỘ</button>
            <button class="form-btn neon-purple" data-action="squad_save">LƯU ĐỘI HÌNH</button>
          </div>
        </section>
        <section class="shadow-box pool-panel">
          <div class="shadow-box-head">
            <h3>CHỌN QUÂN BÓNG RA TRẬN</h3>
          </div>
          ${this.filterBarHtml()}
          <div class="formation-pool-grid">${poolCards.join('') || '<p class="empty-hint">Không có quân bóng phù hợp.</p>'}</div>
        </section>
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
    return `<div class="upgrade-row"><button class="menu-btn small" data-action="promote" data-shadow="${record.id}" ${busy || !enoughLevel || shadows.stones < step.cost ? 'disabled' : ''}>Thăng bậc lên ${SHADOW_RANKS[step.to].name}</button>
      <small>${step.cost} ${STONE.name} (có ${shadows.stones}), cần Lv ${step.minLevel}${enoughLevel ? '' : ` (đang Lv ${record.level})`}, tỉ lệ ${Math.round(step.rate * 100)}%${refund}.</small></div>`;
  }

  evolutionHtml(record, busy) {
    const { shadows } = this.game;
    const step = shadows.getEvolution(record);
    if (!step) return '';
    const item = EVOLUTION_ITEMS[step.itemId];
    const have = shadows.items[step.itemId];
    const label = this.confirmEvolve === record.id ? 'Bấm lần nữa' : `Tiến hóa lên ${SHADOW_RANKS[step.to].name}`;
    return `<div class="upgrade-row"><button class="menu-btn small" data-action="evolve" data-shadow="${record.id}" ${busy || have <= 0 ? 'disabled' : ''}>${label}</button>
      <small>Cần 1 ${item.name} (đang có ${have}). Rơi từ các chế độ Thử thách.</small></div>`;
  }

  detailHtml() {
    const { shadows } = this.game;
    const record = this.selectedId ? shadows.get(this.selectedId) : null;
    if (!record) return '<div class="shadow-box detail-box"><h3>Chi tiết</h3><p>Chọn một quân bóng trong kho.</p></div>';

    const stats = shadows.getCombatStats(record);
    const rank = shadows.getRank(record);
    const busy = shadows.isBusy(record.id);
    const { level } = this.game.progression;
    const inSquad = shadows.isInSquad(record.id);
    const squadBtn = inSquad
      ? `<button class="detail-act-btn blue" data-action="squad_remove" data-shadow="${record.id}">RÚT KHỎI ĐỘI</button>`
      : `<button class="detail-act-btn blue" data-action="squad_add" data-shadow="${record.id}" ${busy || !shadows.hasSlot(record.id, 'normal', level) ? 'disabled' : ''}>VÀO ĐỘI</button>`;
    const dismissLabel = this.confirmDismiss === record.id ? 'Bấm lần nữa' : 'GIẢI TÁN';
    const privileges = [
      rank.canEquip ? 'mang trang bị' : null,
      rank.canUseBooks ? 'dùng sách EXP' : null,
      rank.commandSize ? `chỉ huy viễn chinh (dẫn tối đa ${rank.commandSize} quân)` : null,
    ].filter(Boolean);
    const expText = stats.level < this.game.progression.level + (rank.levelCapBonus ?? 0)
      ? `EXP ${stats.exp}/${stats.expToNext}`
      : 'Cấp tối đa';

    const showUpgrade = this.detailTab === 'upgrade';
    const renameRow = this.renaming
      ? `<p class="rename-row"><input data-role="name" maxlength="${SHADOW_NAME_MAX}" value="${record.name}" aria-label="Tên quân bóng"><button class="menu-btn small" data-action="rename">Đặt tên</button></p>`
      : '';

    return `
      <div class="shadow-box detail-box">
        <div class="shadow-hero">
          <div class="shadow-portrait" style="--rank:${rank.color}">
            ${this.portraitHtml(record.sourceId)}
            <span class="lv-diamond">${stats.level}</span>
          </div>
          <div class="shadow-hero-info">
            <h3 style="color:${rank.color === '#ff5d8a' ? '#ffd97a' : rank.color}">${record.name}</h3>
            <p class="hero-sub">${rank.name} • Lv. ${stats.level} <small>(${expText})</small></p>
            <div class="shadow-subtabs">
              <button class="shadow-subtab ${this.detailTab === 'info' ? 'active' : ''}" data-action="detail_tab" data-detail-tab="info">THÔNG TIN</button>
              <button class="shadow-subtab ${this.detailTab === 'gear' ? 'active' : ''}" data-action="detail_tab" data-detail-tab="gear">TRANG BỊ</button>
              <button class="shadow-subtab ${this.detailTab === 'upgrade' ? 'active' : ''}" data-action="detail_tab" data-detail-tab="upgrade">NÂNG CẤP</button>
            </div>
          </div>
        </div>
        <div class="shadow-stats-grid">
          <span class="stat-cell">${UI_ICONS.heart}HP: <b>${stats.maxHp.toLocaleString('en-US')}</b></span>
          <span class="stat-cell">${UI_ICONS.atk}ATK: <b>${stats.atk}</b></span>
          <span class="stat-cell">${UI_ICONS.def}DEF: <b>${stats.def}</b></span>
          <span class="stat-cell">${UI_ICONS.crit}Chí mạng: <b>${(stats.crit * 100).toFixed(0)}%</b></span>
        </div>
        <div class="shadow-skill-pill">
          ${UI_ICONS.skillOrb}
          <div class="skill-pill-text">
            <b>${stats.skill ? stats.skill.name : 'Kỹ năng khóa'}</b>
            <small>${stats.skill ? `Sát thương ATK x${stats.skill.damageMultiplier.toFixed(1)} • Hồi ${stats.skill.cooldown}s` : `mở ở Lv ${SHADOW_SKILL_UNLOCK_LEVEL}`}</small>
          </div>
        </div>
        <p class="bonus-line compact">Đặc quyền: ${privileges.length ? privileges.join(', ') : 'chưa có (Nguyên soái trở lên mới có)'}</p>
        ${renameRow}
        ${showUpgrade || this.evolutionHtml(record, busy) || this.promotionHtml(record, busy) ? `<div class="upgrade-wrap">${this.evolutionHtml(record, busy)}${this.promotionHtml(record, busy)}</div>` : ''}
        ${rank.canEquip ? this.gearHtml(record) : ''}
        ${rank.canUseBooks ? this.booksHtml() : ''}
        <div class="detail-actions-bar">
          ${squadBtn}
          <button class="detail-act-btn dark" data-action="toggle_rename">ĐỔI TÊN</button>
          <button class="detail-act-btn red" data-action="dismiss" data-shadow="${record.id}" ${busy ? 'disabled' : ''}>${dismissLabel}</button>
        </div>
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
            ? `<small class="gear-blocked">${item.name} (${blocked})</small>`
            : `<button class="menu-btn small gear-opt-btn" data-action="equip" data-item="${item.id}" title="${this.itemStats(item)}">Mặc ${item.name}${inventory.getLevel(item.id) ? ` +${inventory.getLevel(item.id)}` : ''}</button>`;
        });
      const current = worn
        ? `<div class="gear-main-row">
            <span class="gear-name" style="color:${RARITIES[worn.rarity].color}">${worn.name}${inventory.getLevel(worn.id) ? ` +${inventory.getLevel(worn.id)}` : ''}</span>
            <button class="gear-unequip-btn" data-action="unequip" data-slot="${slot}">Tháo</button>
           </div>`
        : '<span class="gear-empty">(Trống)</span>';
      return `<li class="shadow-gear-slot">
        <div class="gear-ico-wrap">${SLOT_ICONS[slot]}</div>
        <div class="gear-info-col">
          <span class="gear-slot-label">${SLOT_NAMES[slot]}</span>
          ${current}
          ${options.length ? `<div class="shadow-gear-options">${options.join('')}</div>` : ''}
        </div>
      </li>`;
    });
    return `<h3 class="sr-only">Trang bị</h3><ul class="shadow-gear-grid">${rows.join('')}</ul>`;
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
      <div class="book-top">${BOOK_ICONS[book.id] ?? ''}<span><b>${book.name}</b><small>+${book.exp} EXP</small></span></div>
      <div class="book-row"><b class="book-count">${shadows.books[book.id]}</b>
      <button class="book-use-btn" data-action="book" data-book="${book.id}" ${shadows.books[book.id] > 0 ? '' : 'disabled'}>DÙNG</button></div>
    </li>`);
    return `<h3 class="sr-only">Sách kinh nghiệm</h3><ul class="shadow-books-grid">${rows.join('')}</ul>`;
  }

  /** Tab 3: VIỄN CHINH (2 cột đầy đủ khớp ảnh mẫu #5). */
  expeditionTabHtml() {
    const { shadows, expedition, tower } = this.game;
    const status = expedition.getStatus();
    const cleared = tower.highestCleared;
    const zone = this.activeZoneForFloor(this.floor);
    const commanders = shadows.army.filter((r) => expedition.canCommand(r));

    const zoneCards = EXPEDITION_ZONES.map((z) => {
      const isSelected = zone.id === z.id;
      const isThisActive = status && status.floor >= z.minFloor && status.floor <= z.maxFloor;
      const isUnlocked = cleared >= 1;
      let statusBadge = `<span class="zone-status ready">Sẵn sàng</span>`;
      let extra = `<div class="zone-rewards">
        <span>Thưởng:</span>
        <span>${UI_ICONS.gold} Vàng</span>
        <span>${UI_ICONS.bookMedium} Sách EXP</span>
        <span>${UI_ICONS.stone} EXP Quân</span>
      </div>`;
      if (isThisActive && status.ready) {
        statusBadge = `<span class="zone-status done">Hoàn thành!</span>`;
        extra = `<div class="zone-ready-row">
          <span>Đã hoàn tất tầng ${status.floor}</span>
          <button class="zone-claim-btn" data-action="claim">NHẬN THƯỞNG</button>
        </div>`;
      } else if (isThisActive) {
        const pct = Math.min(100, Math.max(4, Math.round(((status.duration - status.remaining) / Math.max(1, status.duration)) * 100)));
        const cmdName = shadows.get(status.commanderId)?.name ?? 'Chỉ huy';
        statusBadge = `<span class="zone-status running">Đang khám phá • ${formatTime(status.remaining)}</span>`;
        extra = `<div class="zone-progress-wrap">
          <span class="zone-bar"><span style="width:${pct}%"></span></span>
          <small>Chỉ huy: ${cmdName} + ${status.memberIds.length} lính</small>
        </div>`;
      } else if (!isUnlocked) {
        statusBadge = `<span class="zone-status locked">Cần vượt tầng 1</span>`;
      }
      return `<article class="zone-card ${isSelected ? 'selected' : ''}" data-action="exp_zone" data-zone="${z.id}">
        <img class="zone-bg" src="${z.banner}" alt="" aria-hidden="true">
        <div class="zone-overlay">
          <div class="zone-top">
            <div><h4>${z.name}</h4><small>${z.range}</small></div>
            ${statusBadge}
          </div>
          ${extra}
        </div>
      </article>`;
    }).join('');

    const commander = this.commanderId ? shadows.get(this.commanderId) : null;
    const activeIds = status
      ? [status.commanderId, ...status.memberIds]
      : [this.commanderId, ...this.memberIds].filter(Boolean);
    const reqFloor = status ? status.floor : this.floor;
    const reqPower = cleared >= 1 ? Math.round(expedition.getRequirement(reqFloor)) : 0;
    const partyPower = Math.round(expedition.getPartyPower(activeIds));
    const chance = cleared >= 1 && activeIds.length > 0 ? Math.round(expedition.getChance(reqFloor, activeIds) * 100) : 0;
    const okPower = partyPower >= reqPower && reqPower > 0;

    // 4+ slots preview row
    const slotLimit = commander ? expedition.getCommandSize(commander) : 3;
    const visibleMembers = status ? status.memberIds : this.memberIds;
    const cmdRecord = status ? shadows.get(status.commanderId) : commander;
    const slotCards = [];
    if (cmdRecord) {
      const rank = shadows.getRank(cmdRecord);
      slotCards.push(`<div class="exp-slot filled commander" style="--rank:${rank.color}" ${status ? '' : 'data-action="exp_pick_slot" data-slot="commander"'}>
        <div class="card-art-bg">${this.portraitHtml(cmdRecord.sourceId)}</div>
        <span class="exp-slot-crown">${UI_ICONS.crown}</span>
        <div class="card-caption">
          <b class="card-name">${cmdRecord.name}</b>
          <span class="card-level">Lv. ${cmdRecord.level}</span>
          <span class="exp-role-pill cmd">CHỈ HUY</span>
        </div>
      </div>`);
    } else {
      slotCards.push(`<button class="exp-slot empty ${this.expPickingSlot === 'commander' ? 'picking' : ''}" data-action="exp_pick_slot" data-slot="commander">
        <div class="rune-empty-bg" aria-hidden="true"></div>
        <span class="plus-glyph">+</span><small>CHỈ HUY</small>
      </button>`);
    }
    const maxSlots = Math.min(4, Math.max(3, slotLimit));
    for (let i = 0; i < maxSlots; i += 1) {
      const mem = visibleMembers[i] ? shadows.get(visibleMembers[i]) : null;
      if (mem) {
        const rank = shadows.getRank(mem);
        slotCards.push(`<div class="exp-slot filled" style="--rank:${rank.color}" ${status ? '' : `data-action="member" data-shadow="${mem.id}"`}>
          <div class="card-art-bg">${this.portraitHtml(mem.sourceId)}</div>
          <span class="card-badge rank top-left" style="background:${rank.color}">${rank.name}</span>
          <div class="card-caption">
            <b class="card-name">${mem.name}</b>
            <span class="card-level">Lv. ${mem.level}</span>
            <span class="exp-role-pill mem">THÀNH VIÊN</span>
          </div>
        </div>`);
      } else {
        slotCards.push(`<button class="exp-slot empty ${this.expPickingSlot === 'member' ? 'picking' : ''}" data-action="exp_pick_slot" data-slot="member" ${status || !commander ? 'disabled' : ''}>
          <div class="rune-empty-bg" aria-hidden="true"></div>
          <span class="plus-glyph">+</span><small>Thêm</small>
        </button>`);
      }
    }

    // Inline picker popover when choosing commander/member
    let pickerHtml = '';
    if (!status && this.expPickingSlot === 'commander') {
      const list = commanders.length
        ? commanders.map((r) => `<button class="menu-btn small ${r.id === this.commanderId ? 'squad-btn' : ''}" data-action="commander" data-shadow="${r.id}" ${shadows.isBusy(r.id) ? 'disabled' : ''}>${r.name} (Lv ${r.level})</button>`).join('')
        : '<small>Thu phục được Nguyên soái hoặc Đại nguyên soái (từ boss) để làm chỉ huy.</small>';
      pickerHtml = `<div class="exp-picker-strip"><span>Chọn Chỉ huy:</span><div class="exp-picker-list">${list}</div></div>`;
    } else if (!status && this.expPickingSlot === 'member' && commander) {
      const candidates = this.sortedArmy().filter((r) => r.id !== commander.id && !shadows.isBusy(r.id));
      const list = candidates.length
        ? candidates.map((r) => {
          const on = this.memberIds.includes(r.id);
          const full = !on && this.memberIds.length >= slotLimit;
          return `<button class="menu-btn small ${on ? 'squad-btn' : ''}" data-action="member" data-shadow="${r.id}" ${full ? 'disabled' : ''}>${on ? '✓ ' : ''}${r.name} (Lv ${r.level})</button>`;
        }).join('')
        : '<small>Không còn quân nào khác.</small>';
      pickerHtml = `<div class="exp-picker-strip"><span>Chọn thành viên (${this.memberIds.length}/${slotLimit}):</span><div class="exp-picker-list">${list}</div></div>`;
    }

    const floorData = cleared >= 1 ? expedition.getFloor(reqFloor) : null;
    const estGold = floorData ? Math.round(floorData.goldReward * 0.6) : 0;
    const estBooks = floorData?.bookReward
      ? Object.entries(floorData.bookReward).map(([id, n]) => `<span class="exp-rew-chip">${BOOK_ICONS[id] ?? ''}${SHADOW_EXP_BOOKS[id].name} x${Math.max(1, Math.ceil(n * 0.5))}</span>`).join('')
      : '';
    const stepButton = (label, target) => {
      const next = Math.max(1, Math.min(cleared, target));
      return `<button class="floor-step-btn" data-action="floor" data-floor="${next}"${next === this.floor ? ' disabled' : ''}>${label}</button>`;
    };

    const actionFooter = status
      ? `<div class="exp-action-bar">
          <span class="exp-dur-pill">${UI_ICONS.clock}${status.ready ? 'Hoàn thành!' : formatTime(status.remaining)}</span>
          <button class="form-btn neon-purple full" data-action="claim" ${status.ready ? '' : 'disabled'}>${status.ready ? 'NHẬN THƯỞNG' : 'ĐANG VIỄN CHINH...'}</button>
        </div>`
      : `<div class="exp-action-bar">
          <span class="exp-dur-pill">${UI_ICONS.clock}${cleared >= 1 ? formatTime(expedition.getDuration(this.floor)) : '--:--'}</span>
          <button class="form-btn ghost-blue" data-action="exp_auto" ${commanders.length ? '' : 'disabled'}>TỰ ĐỘNG XẾP</button>
          <button class="form-btn neon-purple" data-action="dispatch" ${commander && cleared >= 1 ? '' : 'disabled'}>PHÁI VIỄN CHINH</button>
        </div>`;

    return `
      <div class="shadow-workspace expedition-layout">
        <section class="shadow-box exp-zones-panel">
          <div class="shadow-box-head col-head">
            <h3>KHU VỰC VIỄN CHINH</h3>
            <small>HOẠT ĐỘNG VIỄN CHINH · Cử quân bóng đi khám phá nhận Vàng, EXP quân, Sách EXP</small>
          </div>
          <div class="zone-list">${zoneCards}</div>
        </section>
        <section class="shadow-box exp-detail-panel">
          <div class="exp-detail-head"><h3>CHI TIẾT VIỄN CHINH & PHÁI ĐỘI</h3></div>
          <div class="exp-hero-banner">
            <img src="${zone.banner}" alt="" aria-hidden="true">
            <div class="exp-hero-fade"></div>
          </div>
          <div class="exp-detail-body">
            <div class="exp-title-row">
              <h4>${zone.name} • Tầng ${reqFloor}</h4>
              ${!status && cleared >= 1 ? `<div class="floor-stepper">${stepButton('−10', this.floor - 10)}${stepButton('−1', this.floor - 1)}<b>${this.floor}/${cleared}</b>${stepButton('+1', this.floor + 1)}${stepButton('+10', this.floor + 10)}</div>` : ''}
            </div>
            <p class="exp-req-note"><b>Chỉ huy:</b> <span class="gold">Nguyên soái hoặc Đại nguyên soái trở lên</span><br>Quân viễn chinh tạm thời rời khỏi đội hình chiến đấu.</p>
            <div class="exp-power-line">
              <span>${UI_ICONS.swords} Lực chiến đề xuất: <b>${reqPower.toLocaleString('en-US')}</b></span>
              <i class="sum-sep" aria-hidden="true"></i>
              <span>Lực chiến đội: <b class="${okPower ? 'ok-green' : 'gold'}">${partyPower.toLocaleString('en-US')}</b>${activeIds.length && cleared >= 1 ? ` (${chance}% thắng)` : ''}</span>
            </div>
            <div class="exp-slots-row">${slotCards.join('')}</div>
            ${pickerHtml}
            <div class="exp-rewards-strip">
              <span class="exp-rew-chip gold">${UI_ICONS.gold}${estGold.toLocaleString('en-US')} Vàng</span>
              ${estBooks}
              <span class="exp-rew-chip">${UI_ICONS.stone}EXP Quân bóng</span>
            </div>
            ${actionFooter}
          </div>
        </section>
      </div>`;
  }

  /** Phiên bản gọn nằm dưới cột phải tab Quân bóng để tương thích luồng kiểm thử & thao tác nhanh. */
  expeditionCompactHtml() {
    const { shadows, expedition, tower } = this.game;
    const status = expedition.getStatus();
    const commanders = shadows.army.filter((r) => expedition.canCommand(r));
    if (!status && commanders.length === 0) {
      return `<div class="shadow-box compact-exp"><h3>Viễn chinh</h3>
        <p><small>Thu phục được Nguyên soái hoặc Đại nguyên soái (từ boss) để dẫn quân đi chinh chiến mà không cần nhân vật.</small></p></div>`;
    }
    if (status) {
      const names = [status.commanderId, ...status.memberIds].map((id) => shadows.get(id)?.name).filter(Boolean).join(', ');
      return `
        <div class="shadow-box compact-exp">
          <h3>Viễn chinh đang diễn ra</h3>
          <p>Tầng ${status.floor}: ${names}</p>
          <p data-role="eta">${status.ready ? 'Đã về tới nơi!' : `Còn ${formatTime(status.remaining)}`}</p>
          <button class="menu-btn small" data-action="claim" ${status.ready ? '' : 'disabled'}>Nhận thưởng</button>
        </div>`;
    }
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
      <div class="shadow-box compact-exp">
        <h3>Viễn chinh</h3>
        <p><small>Chỉ huy là Nguyên soái / Đại nguyên soái; quân tham gia rời đội hình cho tới khi về.</small></p>
        <p>Chỉ huy: ${commanderButtons}</p>
        ${cleared >= 1 ? `<p>Tầng: ${floorButtons}</p>` : '<p><small>Cần vượt qua ít nhất 1 tầng.</small></p>'}
        ${membersHtml}
        ${preview}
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
    if (globalThis.document?.activeElement?.tagName === 'INPUT') return;
    if (input.wasPressed('Escape') || input.wasPressed('KeyV')) {
      this.back();
      return;
    }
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
