// Menu chính: dùng HTML/CSS trên lớp UI. Tiếp tục / Bắt đầu mới / Xóa tiến trình đọc và ghi qua SaveSystem.
// Bắt đầu mới và Xóa tiến trình cần bấm hai lần khi đang có save, để không lỡ tay mất dữ liệu.
// Cài đặt và Giới thiệu sẽ được nối ở Phase 7.

const LOAD_ERRORS = {
  corrupt: 'Dữ liệu lưu bị hỏng nên không tải được (đã giữ lại bản sao dự phòng).',
  version: 'Dữ liệu lưu thuộc phiên bản game mới hơn nên không tải được.',
  unavailable: 'Trình duyệt không cho phép lưu game ở chế độ này.',
  empty: 'Chưa có dữ liệu lưu.',
};

export class MenuScene {
  constructor(game) {
    this.game = game;
    this.panel = null;
    this.hasSave = false;
    this.confirming = null; // 'start' | 'reset' khi đang chờ bấm lần hai
    this.message = '';
  }

  enter() {
    this.hasSave = this.game.saves.hasSave();
    const panel = document.createElement('div');
    panel.className = 'menu-panel';
    panel.addEventListener('click', (event) => {
      const action = event.target.dataset?.action;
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
    this.panel.innerHTML = `
      <h1 class="menu-title">SHADOW TOWER</h1>
      <p class="menu-subtitle">RISE OF THE MONARCH</p>
      <button class="menu-btn" data-action="continue" ${this.hasSave ? '' : 'disabled'}>Tiếp tục</button>
      <button class="menu-btn" data-action="start">${startLabel}</button>
      <button class="menu-btn" data-action="reset" ${this.hasSave ? '' : 'disabled'}>${resetLabel}</button>
      <button class="menu-btn" data-action="settings" disabled>Cài đặt</button>
      <button class="menu-btn" data-action="credits" disabled>Giới thiệu</button>
      <p class="menu-message">${this.message}</p>
      <p class="menu-note">WASD di chuyển, Space né, J đánh thường, K/L/U/I dùng kỹ năng. Game tự lưu sau mỗi trận.</p>
    `;
  }

  update() {}

  render(ctx) {
    // Nền tối với vệt sáng tím nhẹ phía sau menu
    const { width, height } = this.game;
    const gradient = ctx.createRadialGradient(width / 2, height / 2, 20, width / 2, height / 2, width / 1.5);
    gradient.addColorStop(0, '#1a1533');
    gradient.addColorStop(1, '#07060d');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
  }
}
