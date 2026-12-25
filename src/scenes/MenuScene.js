// Menu chính (đặc tả mục 3.1): Hồ sơ Quân Vương + 3 nút bên trái, tiện ích ở góc.
// Nền là ảnh minh họa người dùng cung cấp (đã có sẵn logo, nhân vật, quân bóng, vòng rune) vẽ bằng canvas;
// thẻ hồ sơ và nút là HTML/CSS đặt đè lên đúng vị trí trong ảnh (xem .menu-stage trong game-ui.css). Game chỉ có một tiến trình duy nhất: một nút
// để bắt đầu hoặc tiếp tục, không có chức năng xóa hay tạo lại (đừng thêm lại, xem CLAUDE.md).

import { TOTAL_FLOORS } from '../data/towerData.js';
import { MAX_SHADOW_STORAGE } from '../data/shadowData.js';
import { monarchTitle } from '../data/progressionData.js';
import { PLAYER_PORTRAIT } from '../data/assetManifest.js';
import { readSettings, writeSettings } from '../core/Settings.js';

const LOAD_MESSAGES = {
  corrupt: 'Dữ liệu lưu bị hỏng nên không tải được (đã giữ lại bản sao dự phòng).',
  version: 'Dữ liệu lưu thuộc phiên bản game mới hơn. Hãy tải lại trang để cập nhật game.',
  unavailable: 'Trình duyệt không cho phép lưu: tiến trình sẽ mất khi đóng trang.',
};

const SLOT_LABEL = 'Hồ sơ #1';
const VERSION_LABEL = 'Phiên bản 0.1.0';

// Bụi mana lơ lửng: vị trí tính từ chỉ số nên không cần lưu trạng thái
const MOTES = Array.from({ length: 60 }, (_, i) => ({
  x: Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1),
  y: Math.abs((Math.sin(i * 78.233) * 24634.6345) % 1),
  size: 0.8 + (i % 4) * 0.6,
  speed: 8 + (i % 5) * 5,
}));

// Phải trùng với `top` của .menu-stage trong game-ui.css: khi cửa sổ không đúng 16:9, ảnh bị cắt dọc
// và giữ phần dưới (nơi có thẻ hồ sơ, nút) nhiều hơn.
const BACKGROUND_FOCUS_Y = 0.55;

const ICONS = {
  gear: '<svg class="btn-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M19.4 13a7.5 7.5 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.6 7.6 0 0 0-1.7-1L15 3.3h-4l-.4 2.6a7.6 7.6 0 0 0-1.7 1l-2.5-1-2 3.5L6.6 11a7.5 7.5 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1c.5.4 1.1.7 1.7 1l.4 2.6h4l.4-2.6c.6-.3 1.2-.6 1.7-1l2.5 1 2-3.5zM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7z"/></svg>',
  info: '<svg class="btn-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 15h-2v-6h2zm0-8h-2V7h2z"/></svg>',
  sword: '<span class="play-sword-badge" aria-hidden="true"><svg class="btn-icon sword" viewBox="0 0 24 24"><path fill="currentColor" d="M12 2l2.2 4.2v9.1l3.3 1.4-1.1 1.9-2.2-.8v2.7h1.5V22h-7.4v-1.5h1.5v-2.7l-2.2.8-1.1-1.9 3.3-1.4V6.2L12 2z"/></svg></span>',
  helmet: '<svg class="mini-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2C7.6 2 4 5.6 4 10v7l3 3h3v-5H8v-3h8v3h-2v5h3l3-3v-7c0-4.4-3.6-8-8-8z"/></svg>',
  runeRing: '<svg class="monarch-rune-ring" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="56" fill="none" stroke="rgba(182,140,255,0.65)" stroke-width="1.5" stroke-dasharray="6 4"/><circle cx="60" cy="60" r="50" fill="none" stroke="rgba(216,184,255,0.85)" stroke-width="1.2"/><circle cx="60" cy="60" r="44" fill="none" stroke="rgba(138,100,255,0.5)" stroke-width="1" stroke-dasharray="2 3"/><g fill="#e4d0ff" opacity="0.85"><circle cx="60" cy="4" r="2.2"/><circle cx="116" cy="60" r="2.2"/><circle cx="60" cy="116" r="2.2"/><circle cx="4" cy="60" r="2.2"/><path d="M60 12l2.5 4.5-2.5 4.5-2.5-4.5zM108 60l-4.5 2.5-4.5-2.5 4.5-2.5zM60 108l-2.5-4.5 2.5-4.5 2.5 4.5zM12 60l4.5-2.5 4.5 2.5-4.5 2.5z"/></g></svg>',
};

const VOLUME_STEP = 0.1;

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
    if (action === 'volume-down' || action === 'volume-up') {
      const step = action === 'volume-up' ? VOLUME_STEP : -VOLUME_STEP;
      this.settings.volume = Math.round(Math.min(1, Math.max(0, this.settings.volume + step)) * 10) / 10;
      writeSettings(this.settings);
      this.game.audio?.play('success'); // Nghe thử mức mới
      this.refresh();
      return;
    }
    if (action === 'toggle-effects' || action === 'toggle-pixelfx') {
      const key = action === 'toggle-effects' ? 'effects' : 'pixelFx';
      this.settings[key] = !this.settings[key];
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
    this.game.scenes.change('hub');
  }

  /** Ảnh đại diện: cắt vùng đầu của ảnh đơn nhân vật gốc trong khung tròn vòng rune tím. */
  avatarHtml() {
    const zoom = (1 / PLAYER_PORTRAIT.size) * 100;
    const posX = (PLAYER_PORTRAIT.x / (1 / PLAYER_PORTRAIT.size - 1) / PLAYER_PORTRAIT.size) * 100;
    return `<div class="monarch-avatar-wrap">
      ${ICONS.runeRing}
      <div class="monarch-avatar" style="background-size:${zoom.toFixed(0)}% auto;background-position:${posX.toFixed(0)}% 0%"></div>
    </div>`;
  }

  profileHtml() {
    const { level, floor, shadows } = this.profile;
    const percent = Math.min(100, Math.round((floor / TOTAL_FLOORS) * 100));
    return `
      <section class="monarch-card">
        <i class="orn-corner tl" aria-hidden="true"></i>
        <i class="orn-corner tr" aria-hidden="true"></i>
        <i class="orn-corner bl" aria-hidden="true"></i>
        <i class="orn-corner br" aria-hidden="true"></i>
        ${this.avatarHtml()}
        <div class="monarch-info">
          <h2>HỒ SƠ QUÂN VƯƠNG</h2>
          <p class="monarch-rank">CẤP ${level} • ${monarchTitle(level).toUpperCase()}</p>
          <p class="monarch-floor">TIẾN ĐỘ THÁP: <b>TẦNG ${floor} / ${TOTAL_FLOORS}</b></p>
          <span class="meter"><span style="width:${percent}%"></span></span>
          <p class="monarch-army">${ICONS.helmet}Quân bóng: ${shadows}/${MAX_SHADOW_STORAGE}</p>
        </div>
      </section>`;
  }

  modalHtml() {
    if (!this.modal) return '';
    if (this.modal === 'settings') {
      const on = this.settings.effects;
      const pixelOn = this.settings.pixelFx;
      return `
        <div class="menu-modal" role="dialog" aria-label="Cài đặt">
          <div class="modal-window">
            <h3>CÀI ĐẶT</h3>
            <div class="setting-row">
              <span>Hiệu ứng nền (khói mana, bụi sáng)<small>Tắt để game nhẹ hơn trên máy yếu.</small></span>
              <button class="toggle ${on ? 'on' : ''}" data-action="toggle-effects" aria-pressed="${on}">${on ? 'BẬT' : 'TẮT'}</button>
            </div>
            <div class="setting-row">
              <span>Hiệu ứng chiến đấu pixel<small>Tia trúng đòn, vệt chém, cổng Arise (thư viện pixelfx). Tắt nếu game bị giật.</small></span>
              <button class="toggle ${pixelOn ? 'on' : ''}" data-action="toggle-pixelfx" aria-pressed="${pixelOn}">${pixelOn ? 'BẬT' : 'TẮT'}</button>
            </div>
            <div class="setting-row">
              <span>Âm lượng<small>Tiếng chiến đấu và giao diện. Về 0% là tắt tiếng.</small></span>
              <span class="volume-control">
                <button class="toggle" data-action="volume-down" aria-label="Giảm âm lượng" ${this.settings.volume <= 0 ? 'disabled' : ''}>−</button>
                <b>${Math.round(this.settings.volume * 100)}%</b>
                <button class="toggle" data-action="volume-up" aria-label="Tăng âm lượng" ${this.settings.volume >= 1 ? 'disabled' : ''}>+</button>
              </span>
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
      <div class="menu-stage">
        <h1 class="sr-only">SHADOW TOWER: Rise of the Monarch</h1>
        ${this.profileHtml()}
        <div class="play-btn-wrap">
          <i class="play-gem left" aria-hidden="true"></i>
          <i class="play-gem right" aria-hidden="true"></i>
          <button class="menu-btn primary" data-action="play" ${this.status === 'version' ? 'disabled' : ''}>VÀO GAME<small>${subtitle}</small>${ICONS.sword}</button>
        </div>
        <div class="menu-secondary">
          <button class="menu-btn ghost" data-action="settings">${ICONS.gear}CÀI ĐẶT</button>
          <button class="menu-btn ghost" data-action="credits">${ICONS.info}GIỚI THIỆU</button>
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
    if (this.settings.effects) this.renderMotes(ctx, width, height);
  }

  /** Ảnh nền menu phủ kín (giữ tỉ lệ, cắt phần thừa), cắt cùng cách với khung HTML. */
  renderBackground(ctx, width, height) {
    const image = this.game.assets?.getImage('menu_bg');
    ctx.fillStyle = '#07060d';
    ctx.fillRect(0, 0, width, height);
    if (!image) return;
    const scale = Math.max(width / image.width, height / image.height);
    const srcW = width / scale;
    const srcH = height / scale;
    ctx.drawImage(image, (image.width - srcW) / 2, (image.height - srcH) * BACKGROUND_FOCUS_Y, srcW, srcH, 0, 0, width, height);
  }

  renderMotes(ctx, width, height) {
    ctx.save();
    ctx.fillStyle = '#c3b2ff';
    MOTES.forEach((mote) => {
      const travel = (mote.y * height - this.time * mote.speed) % height;
      const y = travel < 0 ? travel + height : travel;
      const x = mote.x * width + Math.sin(this.time + mote.y * 9) * 6;
      ctx.globalAlpha = 0.1 + 0.4 * Math.sin((y / height) * Math.PI);
      ctx.beginPath();
      ctx.arc(x, y, mote.size, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }
}
