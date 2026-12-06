// Menu chính: dùng HTML/CSS trên lớp UI. Continue/Settings/Credits sẽ được nối ở các phase sau.

export class MenuScene {
  constructor(game) {
    this.game = game;
    this.panel = null;
  }

  enter() {
    const panel = document.createElement('div');
    panel.className = 'menu-panel';
    panel.innerHTML = `
      <h1 class="menu-title">SHADOW TOWER</h1>
      <p class="menu-subtitle">RISE OF THE MONARCH</p>
      <button class="menu-btn" data-action="start">Bắt đầu</button>
      <button class="menu-btn" data-action="continue" disabled>Tiếp tục</button>
      <button class="menu-btn" data-action="settings" disabled>Cài đặt</button>
      <button class="menu-btn" data-action="credits" disabled>Giới thiệu</button>
      <p class="menu-note">Phase 2 (phòng thử chiến đấu): WASD di chuyển, Space né, J đánh thường, K/L/U/I dùng kỹ năng.</p>
    `;
    panel.addEventListener('click', (event) => {
      const action = event.target.dataset?.action;
      if (action === 'start') this.game.scenes.change('battle');
    });
    this.game.uiLayer.appendChild(panel);
    this.panel = panel;
  }

  exit() {
    this.panel?.remove();
    this.panel = null;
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
