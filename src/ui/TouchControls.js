// Điều khiển cảm ứng cho điện thoại: nút toàn màn hình (mọi màn) và cụm nút di chuyển D-pad (Sảnh / Chiến đấu).
// Không đụng logic chiến đấu; trục di chuyển được đưa thẳng vào InputManager.setVirtualAxis.

const MOVE_SCENES = new Set(['hub', 'battle', 'challenge_battle']);

const EXPAND_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4 9V4h5v2H6v3H4zm14 0V6h-3V4h5v5h-2zM6 15v3h3v2H4v-5h2zm12 3v-3h2v5h-5v-2h3z"/></svg>';
const COMPRESS_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9 4v5H4V7h3V4h2zm6 5V4h2v3h3v2h-5zM4 15h5v5H7v-3H4v-2zm11 5v-5h5v2h-3v3h-2z"/></svg>';

function isFullscreen() {
  return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
}

/** Tính trục di chuyển (-1..1) từ vị trí con trỏ tương đối so với tâm cụm D-pad. */
export function dpadAxisFromOffset(dx, dy, radius, deadZone = 0.2) {
  const dist = Math.hypot(dx, dy);
  if (!radius || dist < radius * deadZone) return { x: 0, y: 0 };
  const scale = Math.min(1, dist / radius);
  return {
    x: (dx / dist) * scale,
    y: (dy / dist) * scale,
  };
}

export class TouchControls {
  /**
   * @param {import('../core/Game.js').Game} game
   * @param {HTMLElement} root Phần tử #game-root
   */
  constructor(game, root) {
    this.game = game;
    this.root = root;
    this.activePointerId = null;
    this.fullscreenBtn = null;
    this.dpad = null;
    this.dpadKnob = null;
    this.dirButtons = [];
    if (typeof document !== 'undefined' && root) this.mount();
  }

  mount() {
    // 1. Nút Toàn màn hình (góc phải phía dưới, không che header hay nút quay lại)
    const fsBtn = document.createElement('button');
    fsBtn.type = 'button';
    fsBtn.className = 'fullscreen-btn';
    fsBtn.addEventListener('click', () => this.toggleFullscreen());
    this.root.appendChild(fsBtn);
    this.fullscreenBtn = fsBtn;
    this.syncFullscreenButton();
    document.addEventListener('fullscreenchange', () => this.handleFullscreenChange());
    document.addEventListener('webkitfullscreenchange', () => this.handleFullscreenChange());

    // 2. Cụm nút di chuyển (hiện ở Sảnh và màn Chiến đấu trên điện thoại / màn hình nhỏ)
    const dpad = document.createElement('div');
    dpad.className = 'touch-dpad';
    dpad.setAttribute('aria-label', 'Nút di chuyển');
    dpad.innerHTML = `
      <span class="dpad-ring" aria-hidden="true"></span>
      <span class="dpad-knob" aria-hidden="true"></span>
      <button type="button" class="dpad-dir up" data-dir="up" aria-label="Đi lên">▲</button>
      <button type="button" class="dpad-dir down" data-dir="down" aria-label="Đi xuống">▼</button>
      <button type="button" class="dpad-dir left" data-dir="left" aria-label="Đi trái">◀</button>
      <button type="button" class="dpad-dir right" data-dir="right" aria-label="Đi phải">▶</button>
    `;
    this.root.appendChild(dpad);
    this.dpad = dpad;
    this.dpadKnob = dpad.querySelector('.dpad-knob');
    this.dirButtons = Array.from(dpad.querySelectorAll('[data-dir]'));

    dpad.addEventListener('pointerdown', (e) => this.handleDpadStart(e));
    dpad.addEventListener('pointermove', (e) => this.handleDpadMove(e));
    const end = (e) => this.handleDpadEnd(e);
    dpad.addEventListener('pointerup', end);
    dpad.addEventListener('pointercancel', end);
    dpad.addEventListener('lostpointercapture', end);
  }

  setScene(sceneName) {
    const showMove = MOVE_SCENES.has(sceneName);
    this.dpad?.classList.toggle('is-visible', showMove);
    if (!showMove) this.resetDpad();
  }

  toggleFullscreen() {
    const target = this.root || document.documentElement;
    if (isFullscreen()) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      exit?.call(document)?.catch?.(() => {});
    } else {
      const request = target.requestFullscreen || target.webkitRequestFullscreen
        || document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen;
      request?.call(target.requestFullscreen || target.webkitRequestFullscreen ? target : document.documentElement)?.catch?.(() => {});
    }
  }

  handleFullscreenChange() {
    this.syncFullscreenButton();
    // Đợi trình duyệt cập nhật kích thước rồi căn lại canvas
    setTimeout(() => this.game.resize?.(), 60);
  }

  syncFullscreenButton() {
    if (!this.fullscreenBtn) return;
    const active = isFullscreen();
    this.fullscreenBtn.innerHTML = active ? COMPRESS_SVG : EXPAND_SVG;
    const label = active ? 'Thoát toàn màn hình' : 'Toàn màn hình';
    this.fullscreenBtn.setAttribute('aria-label', label);
    this.fullscreenBtn.setAttribute('title', label);
    this.fullscreenBtn.classList.toggle('is-active', active);
  }

  handleDpadStart(event) {
    if (this.activePointerId !== null) return;
    event.preventDefault();
    this.activePointerId = event.pointerId;
    try {
      this.dpad.setPointerCapture?.(event.pointerId);
    } catch {
      // Bỏ qua nếu môi trường không hỗ trợ pointer capture
    }
    this.updateDpadFromPointer(event);
  }

  handleDpadMove(event) {
    if (event.pointerId !== this.activePointerId) return;
    event.preventDefault();
    this.updateDpadFromPointer(event);
  }

  handleDpadEnd(event) {
    if (this.activePointerId === null || (event && event.pointerId !== this.activePointerId)) return;
    this.resetDpad();
  }

  updateDpadFromPointer(event) {
    const rect = this.dpad.getBoundingClientRect();
    const radius = rect.width / 2;
    const dx = event.clientX - (rect.left + radius);
    const dy = event.clientY - (rect.top + radius);
    const axis = dpadAxisFromOffset(dx, dy, radius);
    this.game.input.setVirtualAxis(axis.x, axis.y);

    if (this.dpadKnob) {
      const shift = radius * 0.38;
      this.dpadKnob.style.transform = `translate(${axis.x * shift}px, ${axis.y * shift}px)`;
    }
    this.dpad.classList.add('is-active');
    const thresh = 0.3;
    this.dirButtons.forEach((btn) => {
      const dir = btn.dataset.dir;
      const lit = (dir === 'up' && axis.y < -thresh)
        || (dir === 'down' && axis.y > thresh)
        || (dir === 'left' && axis.x < -thresh)
        || (dir === 'right' && axis.x > thresh);
      btn.classList.toggle('active', lit);
    });
  }

  resetDpad() {
    this.activePointerId = null;
    this.game.input.clearVirtualAxis?.();
    if (this.dpadKnob) this.dpadKnob.style.transform = '';
    this.dpad?.classList.remove('is-active');
    this.dirButtons.forEach((btn) => btn.classList.remove('active'));
  }
}
