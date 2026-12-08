// Menu chính: dùng HTML/CSS trên lớp UI. Tiếp tục / Bắt đầu mới / Xóa tiến trình đọc và ghi qua SaveSystem.
// Bắt đầu mới và Xóa tiến trình cần bấm hai lần khi đang có save, để không lỡ tay mất dữ liệu.
// Cài đặt và Giới thiệu sẽ được nối ở Phase 7.

const LOAD_ERRORS = {
  corrupt: 'Dữ liệu lưu bị hỏng nên không tải được (đã giữ lại bản sao dự phòng).',
  version: 'Dữ liệu lưu thuộc phiên bản game mới hơn nên không tải được.',
  unavailable: 'Trình duyệt không cho phép lưu game ở chế độ này.',
  empty: 'Chưa có dữ liệu lưu.',
};

// Bụi mana lơ lửng quanh cổng: vị trí tính từ chỉ số nên không cần lưu trạng thái
const MOTES = Array.from({ length: 46 }, (_, i) => ({
  x: (Math.sin(i * 12.9898) * 43758.5453) % 1,
  y: Math.abs((Math.sin(i * 78.233) * 24634.6345) % 1),
  size: 0.8 + (i % 4) * 0.6,
  speed: 8 + (i % 5) * 5,
}));
const GATE = { x: 700, y: 250, rx: 150, ry: 205 };

export class MenuScene {
  constructor(game) {
    this.game = game;
    this.panel = null;
    this.hasSave = false;
    this.confirming = null; // 'start' | 'reset' khi đang chờ bấm lần hai
    this.message = '';
    this.saveSummary = '';
    this.time = 0;
  }

  enter() {
    this.hasSave = this.game.saves.hasSave();
    this.saveSummary = this.hasSave ? this.describeSave() : '';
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

  /** Dòng tóm tắt dưới nút Tiếp tục; rỗng nếu không đọc được save. */
  describeSave() {
    const result = this.game.saves.load();
    if (!result.ok) return '';
    const { progression, tower } = result.state;
    return `Cấp ${progression.level}, tầng ${tower.currentFloor}`;
  }

  handleAction(action) {
    const { game } = this;
    const needsConfirm = (action === 'start' || action === 'reset') && this.hasSave;
    if (needsConfirm && this.confirming !== action) {
      this.confirming = action; // Bấm lần một: hỏi lại
      this.message = '';
      this.refresh();
      return;
    }
    this.confirming = null;
    this.message = '';

    if (action === 'continue') {
      const result = game.saves.load();
      if (!result.ok) {
        this.hasSave = false;
        this.message = LOAD_ERRORS[result.reason] ?? LOAD_ERRORS.corrupt;
        this.refresh();
        return;
      }
      game.applyState(result.state);
      game.scenes.change('tower');
    } else if (action === 'start') {
      game.saves.clear();
      game.newGame();
      game.scenes.change('tower');
    } else if (action === 'reset') {
      game.saves.clear();
      game.newGame();
      this.hasSave = false;
      this.message = 'Đã xóa tiến trình.';
      this.refresh();
    }
  }

  refresh() {
    const startLabel = this.confirming === 'start' ? 'Bấm lần nữa: xóa tiến trình cũ' : 'Bắt đầu mới';
    const resetLabel = this.confirming === 'reset' ? 'Bấm lần nữa để xóa' : 'Xóa tiến trình';
    const primary = this.hasSave ? 'continue' : 'start';
    const cls = (action) => `menu-btn${action === primary ? ' primary' : ''}`;
    const summary = this.hasSave && this.saveSummary ? `<small>${this.saveSummary}</small>` : '';
    this.panel.innerHTML = `
      <div class="menu-column">
        <h1 class="menu-title">SHADOW TOWER</h1>
        <p class="menu-subtitle">Rise of the Monarch</p>
        <button class="${cls('continue')}" data-action="continue" ${this.hasSave ? '' : 'disabled'}>Tiếp tục${summary}</button>
        <button class="${cls('start')}" data-action="start">${startLabel}</button>
        <div class="menu-secondary">
          <button class="menu-btn ghost danger" data-action="reset" ${this.hasSave ? '' : 'disabled'}>${resetLabel}</button>
          <button class="menu-btn ghost" data-action="settings" disabled>Cài đặt</button>
          <button class="menu-btn ghost" data-action="credits" disabled>Giới thiệu</button>
        </div>
        <p class="menu-message">${this.message}</p>
      </div>
      <p class="menu-footer">
        <span><kbd>WASD</kbd> di chuyển</span><span><kbd>Space</kbd> né</span>
        <span><kbd>J</kbd> đánh thường</span><span><kbd>K L U I R</kbd> kỹ năng</span>
        <span>Tự lưu sau mỗi trận</span>
      </p>
    `;
  }

  update(deltaTime = 0) {
    this.time += deltaTime;
  }

  render(ctx) {
    const { width, height } = this.game;
    const bg = ctx.createRadialGradient(GATE.x, GATE.y, 20, GATE.x, GATE.y, width * 0.75);
    bg.addColorStop(0, '#221a45');
    bg.addColorStop(1, '#07060d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);
    this.renderGate(ctx);
    this.renderHero(ctx);
    this.renderMotes(ctx);
  }

  /** Cổng hầm ngục phía sau nhân vật: lõi tối, viền tím phát sáng thở nhẹ. */
  renderGate(ctx) {
    const pulse = (Math.sin(this.time * 1.4) + 1) / 2;
    ctx.save();
    const core = ctx.createRadialGradient(GATE.x, GATE.y, 10, GATE.x, GATE.y, GATE.ry);
    core.addColorStop(0, 'rgba(122, 92, 255, 0.55)');
    core.addColorStop(0.65, 'rgba(60, 34, 140, 0.35)');
    core.addColorStop(1, 'rgba(7, 6, 13, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.ellipse(GATE.x, GATE.y, GATE.rx, GATE.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowColor = '#7a5cff';
    for (let i = 0; i < 3; i += 1) {
      ctx.shadowBlur = 18 - i * 4;
      ctx.lineWidth = 3 - i;
      ctx.strokeStyle = `rgba(165, 139, 255, ${0.75 - i * 0.22 + 0.15 * pulse})`;
      ctx.beginPath();
      const turn = this.time * (0.12 + i * 0.07) * (i % 2 ? -1 : 1);
      ctx.ellipse(GATE.x, GATE.y, GATE.rx + i * 14, GATE.ry + i * 10, 0, turn, turn + Math.PI * 1.7);
      ctx.stroke();
    }
    // Vệt sáng trên mặt đất dưới chân
    ctx.shadowBlur = 30;
    ctx.fillStyle = 'rgba(122, 92, 255, 0.28)';
    ctx.beginPath();
    ctx.ellipse(GATE.x, 462, 130, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /** Vẽ nguyên ảnh nhân vật gốc (không đổi màu, không phủ hiệu ứng lên ảnh). */
  renderHero(ctx) {
    const image = this.game.assets?.getImage('player');
    if (!image) return;
    const h = 380;
    const w = (image.width / image.height) * h;
    ctx.drawImage(image, GATE.x - w * 0.42, 468 - h, w, h);
  }

  renderMotes(ctx) {
    const { width, height } = this.game;
    ctx.save();
    ctx.fillStyle = '#c3b2ff';
    MOTES.forEach((mote) => {
      const travel = (mote.y * height - this.time * mote.speed) % height;
      const y = travel < 0 ? travel + height : travel;
      const x = width * 0.4 + Math.abs(mote.x) * width * 0.6 + Math.sin(this.time + mote.y * 9) * 6;
      ctx.globalAlpha = 0.15 + 0.5 * Math.sin((y / height) * Math.PI);
      ctx.beginPath();
      ctx.arc(x, y, mote.size, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }
}
