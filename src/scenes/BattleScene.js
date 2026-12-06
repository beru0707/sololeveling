// Phase 1: phòng trống để kiểm tra di chuyển và né. Quái, combat, HUD sẽ thêm ở Phase 2-3.

import { Player } from '../entities/Player.js';

export class BattleScene {
  constructor(game) {
    this.game = game;
    this.player = null;
  }

  enter() {
    this.player = new Player(this.game.width / 2, this.game.height / 2);
  }

  exit() {
    this.player = null;
  }

  update(deltaTime) {
    const { input } = this.game;
    if (input.wasPressed('Escape')) {
      this.game.scenes.change('menu');
      return;
    }
    this.player.update(
      deltaTime,
      input.getMoveAxis(),
      input.wasPressed('Space'),
      this.game,
    );
  }

  render(ctx) {
    const { width, height } = this.game;
    this.renderFloor(ctx, width, height);
    this.player.render(ctx);
    this.renderHint(ctx, height);
  }

  renderFloor(ctx, width, height) {
    ctx.fillStyle = '#0d0a1a';
    ctx.fillRect(0, 0, width, height);

    // Lưới sàn đá mờ
    ctx.strokeStyle = 'rgba(122, 92, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= width; x += 48) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = 0; y <= height; y += 48) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

    // Vignette
    const vignette = ctx.createRadialGradient(width / 2, height / 2, height / 3, width / 2, height / 2, width / 1.6);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, 'rgba(0,0,0,0.65)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
  }

  renderHint(ctx, height) {
    ctx.fillStyle = 'rgba(217, 212, 242, 0.6)';
    ctx.font = '13px "Trebuchet MS", sans-serif';
    ctx.fillText('WASD / Mũi tên: di chuyển   Space: né   Esc: về menu', 16, height - 16);
  }
}
