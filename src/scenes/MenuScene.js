// Menu chính (đặc tả mục 3.1): logo + Hồ sơ Quân Vương + 3 nút bên trái, nhân vật bên phải, tiện ích ở góc.
// Dùng HTML/CSS trên lớp UI, nền và nhân vật vẽ bằng canvas. Game chỉ có một tiến trình duy nhất: một nút
// để bắt đầu hoặc tiếp tục, không có chức năng xóa hay tạo lại (đừng thêm lại, xem CLAUDE.md).

import { TOTAL_FLOORS } from '../data/towerData.js';
import { MAX_SHADOW_STORAGE } from '../data/shadowData.js';
import { monarchTitle } from '../data/progressionData.js';
import { PLAYER_PORTRAIT } from '../data/assetManifest.js';

const LOAD_MESSAGES = {
  corrupt: 'Dữ liệu lưu bị hỏng nên không tải được (đã giữ lại bản sao dự phòng).',
  version: 'Dữ liệu lưu thuộc phiên bản game mới hơn. Hãy tải lại trang để cập nhật game.',
  unavailable: 'Trình duyệt không cho phép lưu: tiến trình sẽ mất khi đóng trang.',
};

const SETTINGS_KEY = 'shadow-tower-settings';
const SLOT_LABEL = 'Hồ sơ #1';
const VERSION_LABEL = 'Phiên bản 0.1.0';

// Bụi mana lơ lửng: vị trí tính từ chỉ số nên không cần lưu trạng thái
const MOTES = Array.from({ length: 60 }, (_, i) => ({
  x: Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1),
  y: Math.abs((Math.sin(i * 78.233) * 24634.6345) % 1),
  size: 0.8 + (i % 4) * 0.6,
  speed: 8 + (i % 5) * 5,
}));

const BACKGROUND_FOCUS_Y = 0.35; // Giữ phần tháp / bầu trời nhiều hơn sàn
const HERO_X = 0.755; // Vị trí bàn chân nhân vật theo chiều rộng khung
const HERO_FEET_Y = 0.9; // và theo chiều cao khung
const HERO_HEIGHT = 0.74; // Chiều cao vẽ nhân vật theo chiều cao khung
const HERO_ANCHOR_X = 0.42; // Bàn chân nằm lệch trái thân ảnh (như PLAYER_SPRITE.anchorX)

function readSettings() {
  const defaults = { effects: true };
  try {
    const raw = globalThis.localStorage?.getItem(SETTINGS_KEY);
    return raw ? { ...defaults, ...JSON.parse(raw) } : defaults;
  } catch {
    return defaults;
  }
}

function writeSettings(settings) {
  try {
    globalThis.localStorage?.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Không lưu được thì bỏ qua: thiết lập chỉ có hiệu lực trong phiên này
  }
}

export class MenuScene {
  constructor(game) {
    this.game = game;
    this.panel = null;
    this.status = 'empty'; // 'ok' hoặc lý do SaveSystem.load() không đọc được
    this.message = '';
    this.profile = null; // { level, floor, shadows } hiển thị ở Hồ sơ Quân Vương
    this.modal = null; // null | 'settings' | 'credits'
    this.settings = readSettings();
    this.time = 0;
  }

  enter() {
    this.readSave();
    const panel = document.createElement('div');
    panel.className = 'menu-panel';
    panel.addEventListener('click', (event) => {
      // closest: bấm vào dòng chữ nhỏ bên trong nút vẫn tính là bấm nút
      const target = event.target.closest?.('[data-action]') ?? event.target;
      if (target.disabled) return;
      const action = target.dataset?.action;
      if (action) this.handleAction(action);
    });
    this.game.uiLayer.appendChild(panel);
    this.panel = panel;
    this.refresh();
  }

  exit() {
    this.panel?.remove();
    this.panel = null;
  }

  /** Đọc save và cập nhật trạng thái nút, thông báo, dữ liệu Hồ sơ Quân Vương. */
  readSave() {
    const result = this.game.saves.load();
    this.status = result.ok ? 'ok' : result.reason;
    this.message = LOAD_MESSAGES[this.status] ?? '';
    const source = result.ok ? result.state : this.game;
    this.profile = {
      level: source.progression?.level ?? 1,
      floor: source.tower?.currentFloor ?? 1,
      shadows: source.shadows?.army?.length ?? 0,
    };
    return result;
  }

  handleAction(action) {
    if (action === 'settings' || action === 'credits') {
      this.modal = action;
      this.refresh();
      return;
    }
    if (action === 'close') {
      this.modal = null;
      this.refresh();
      return;
    }
    if (action === 'toggle-effects') {
      this.settings.effects = !this.settings.effects;
      writeSettings(this.settings);
      this.refresh();
      return;
    }
    if (action !== 'play') return;
    const shown = this.status;
    const result = this.readSave();
    // Save đổi khác so với lúc hiện menu: báo cho người chơi trước, chưa vào game.
    // Save của bản mới hơn thì không bao giờ vào, để lần tự lưu sau không ghi đè lên nó.
    if (this.status === 'version' || (!result.ok && this.status !== shown)) {
      this.refresh();
      return;
    }
    // Không có save đọc được thì chơi tiếp trạng thái đang có (lúc mở game là trạng thái mới)
    if (result.ok) this.game.applyState(result.state);
    this.game.scenes.change('tower');
  }

  /** Ảnh đại diện: cắt vùng đầu của ảnh đơn nhân vật gốc bằng CSS (không vẽ lại ảnh). */
  avatarHtml() {
    const zoom = (1 / PLAYER_PORTRAIT.size) * 100;
    const posX = (PLAYER_PORTRAIT.x / (1 / PLAYER_PORTRAIT.size - 1) / PLAYER_PORTRAIT.size) * 100;
    return `<div class="monarch-avatar" style="background-size:${zoom.toFixed(0)}% auto;background-position:${posX.toFixed(0)}% 0%"></div>`;
  }

  profileHtml() {
    const { level, floor, shadows } = this.profile;
    const percent = Math.min(100, Math.round((floor / TOTAL_FLOORS) * 100));
    return `
      <section class="monarch-card">
        ${this.avatarHtml()}
        <div class="monarch-info">
          <h2>HỒ SƠ QUÂN VƯƠNG</h2>
          <p class="monarch-rank">CẤP ${level} • ${monarchTitle(level).toUpperCase()}</p>
          <p class="monarch-floor">TIẾN ĐỘ THÁP: <b>TẦNG ${floor} / ${TOTAL_FLOORS}</b></p>
          <span class="meter"><span style="width:${percent}%"></span></span>
          <p class="monarch-army">Quân bóng: ${shadows}/${MAX_SHADOW_STORAGE}</p>
        </div>
      </section>`;
  }

  modalHtml() {
    if (!this.modal) return '';
    if (this.modal === 'settings') {
      const on = this.settings.effects;
      return `
        <div class="menu-modal" role="dialog" aria-label="Cài đặt">
          <div class="modal-window">
            <h3>CÀI ĐẶT</h3>
            <div class="setting-row">
              <span>Hiệu ứng nền (khói mana, bụi sáng)<small>Tắt để game nhẹ hơn trên máy yếu.</small></span>
              <button class="toggle ${on ? 'on' : ''}" data-action="toggle-effects" aria-pressed="${on}">${on ? 'BẬT' : 'TẮT'}</button>
            </div>
            <div class="setting-row disabled">
              <span>Âm lượng<small>Âm thanh sẽ có ở Phase 7 (Polish).</small></span>
              <button class="toggle" disabled>—</button>
            </div>
            <p class="modal-note">Game chỉ có một tiến trình duy nhất, tự lưu sau mỗi trận.</p>
            <button class="menu-btn small" data-action="close">ĐÓNG</button>
          </div>
        </div>`;
    }
    return `
      <div class="menu-modal" role="dialog" aria-label="Giới thiệu">
        <div class="modal-window">
          <h3>GIỚI THIỆU</h3>
          <p>Shadow Tower: Rise of the Monarch là game Action RPG leo tháp lấy cảm hứng từ Solo Leveling. Hạ quái, thu phục bóng và leo 100 tầng tháp.</p>
          <ul class="modal-keys">
            <li><kbd>WASD</kbd> di chuyển</li><li><kbd>Space</kbd> né</li><li><kbd>J</kbd> đánh thường</li>
            <li><kbd>K L U I</kbd> kỹ năng</li><li><kbd>R</kbd> Arise (thu phục bóng)</li><li><kbd>Esc</kbd> thoát trận</li>
            <li><kbd>C</kbd> nhân vật</li><li><kbd>V</kbd> quân bóng</li><li><kbd>T</kbd> thử thách</li>
          </ul>
          <p class="modal-note">${VERSION_LABEL}</p>
          <button class="menu-btn small" data-action="close">ĐÓNG</button>
        </div>
      </div>`;
  }

  refresh() {
    const resume = this.status === 'ok' || this.status === 'version';
    const subtitle = resume ? `Tiếp tục hành trình - Tầng ${this.profile.floor}` : 'Bắt đầu hành trình';
    this.panel.innerHTML = `
      <div class="menu-column">
        <div class="menu-logo">
          <h1 class="menu-title">SHADOW TOWER</h1>
          <p class="menu-subtitle"><span>RISE OF THE MONARCH</span></p>
        </div>
        ${this.profileHtml()}
        <button class="menu-btn primary" data-action="play" ${this.status === 'version' ? 'disabled' : ''}>VÀO GAME<small>${subtitle}</small></button>
        <div class="menu-secondary">
          <button class="menu-btn ghost" data-action="settings">CÀI ĐẶT</button>
          <button class="menu-btn ghost" data-action="credits">GIỚI THIỆU</button>
        </div>
        <p class="menu-message">${this.message}</p>
      </div>
      <div class="menu-corner"><span class="slot-chip">${SLOT_LABEL}</span></div>
      <p class="menu-footer">
        <span><kbd>WASD</kbd> di chuyển</span><span><kbd>Space</kbd> né</span>
        <span><kbd>J</kbd> đánh thường</span><span><kbd>K L U I R</kbd> kỹ năng</span>
        <span>Tự lưu sau mỗi trận</span>
      </p>
      ${this.modalHtml()}
    `;
  }

  update(deltaTime = 0) {
    this.time += deltaTime;
  }

  render(ctx) {
    const { width, height } = this.game;
    this.renderBackground(ctx, width, height);
    if (this.settings.effects) this.renderMist(ctx, width, height);
    this.renderRunes(ctx, width, height);
    this.renderHero(ctx, width, height);
    if (this.settings.effects) this.renderMotes(ctx, width, height);
  }

  /** Ảnh sảnh hầm ngục (người dùng cung cấp) phủ kín, tối dần về phía cột chữ bên trái. */
  renderBackground(ctx, width, height) {
    const image = this.game.assets?.getImage('battle_bg');
    ctx.fillStyle = '#07060d';
    ctx.fillRect(0, 0, width, height);
    if (image) {
      const scale = Math.max(width / image.width, height / image.height);
      const srcW = width / scale;
      const srcH = height / scale;
      ctx.drawImage(image, (image.width - srcW) / 2, (image.height - srcH) * BACKGROUND_FOCUS_Y, srcW, srcH, 0, 0, width, height);
    }
    const tint = ctx.createLinearGradient(0, 0, width, 0);
    tint.addColorStop(0, 'rgba(7, 6, 13, 0.82)');
    tint.addColorStop(0.5, 'rgba(10, 7, 24, 0.5)');
    tint.addColorStop(1, 'rgba(15, 8, 38, 0.3)');
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, width, height);
    // Quầng tím sau nhân vật
    const glow = ctx.createRadialGradient(width * HERO_X, height * 0.5, 10, width * HERO_X, height * 0.5, height * 0.8);
    glow.addColorStop(0, 'rgba(122, 92, 255, 0.4)');
    glow.addColorStop(1, 'rgba(7, 6, 13, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
  }

  /** Khói mana trôi chậm ở chân màn hình. */
  renderMist(ctx, width, height) {
    ctx.save();
    for (let i = 0; i < 5; i += 1) {
      const drift = ((this.time * (6 + i * 2) + i * 260) % (width + 400)) - 200;
      const x = i % 2 ? width - drift : drift;
      const y = height * (0.86 + (i % 3) * 0.04);
      const mist = ctx.createRadialGradient(x, y, 10, x, y, 190);
      mist.addColorStop(0, 'rgba(110, 80, 220, 0.2)');
      mist.addColorStop(1, 'rgba(110, 80, 220, 0)');
      ctx.fillStyle = mist;
      ctx.fillRect(x - 190, y - 190, 380, 380);
    }
    ctx.restore();
  }

  /** Vòng triệu hồi dưới chân nhân vật: hai vành xoay ngược nhau, kèm vạch ký tự. */
  renderRunes(ctx, width, height) {
    const cx = width * HERO_X;
    const cy = height * HERO_FEET_Y;
    const pulse = (Math.sin(this.time * 1.6) + 1) / 2;
    ctx.save();
    ctx.shadowColor = '#7a5cff';
    ctx.shadowBlur = 16;
    for (let ring = 0; ring < 2; ring += 1) {
      const rx = 150 - ring * 34;
      const ry = 28 - ring * 6;
      ctx.strokeStyle = `rgba(165, 139, 255, ${0.55 + 0.25 * pulse - ring * 0.12})`;
      ctx.lineWidth = 2 - ring * 0.5;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      const turn = this.time * 0.35 * (ring ? -1 : 1);
      for (let i = 0; i < 14; i += 1) {
        const a = turn + (i / 14) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * (rx - 8), cy + Math.sin(a) * (ry - 2));
        ctx.lineTo(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /** Vẽ nguyên ảnh nhân vật gốc (không đổi màu, không phủ hiệu ứng lên ảnh). */
  renderHero(ctx, width, height) {
    const image = this.game.assets?.getImage('player');
    if (!image) return;
    const h = height * HERO_HEIGHT;
    const w = (image.width / image.height) * h;
    const bob = Math.sin(this.time * 1.8) * 2;
    ctx.drawImage(image, width * HERO_X - w * HERO_ANCHOR_X, height * HERO_FEET_Y - h + 8 + bob, w, h);
  }

  renderMotes(ctx, width, height) {
    ctx.save();
    ctx.fillStyle = '#c3b2ff';
    MOTES.forEach((mote) => {
      const travel = (mote.y * height - this.time * mote.speed) % height;
      const y = travel < 0 ? travel + height : travel;
      const x = width * 0.3 + mote.x * width * 0.7 + Math.sin(this.time + mote.y * 9) * 6;
      ctx.globalAlpha = 0.15 + 0.5 * Math.sin((y / height) * Math.PI);
      ctx.beginPath();
      ctx.arc(x, y, mote.size, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }
}
