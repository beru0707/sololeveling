// Điểm trung tâm: giữ canvas, input, scene manager và vòng lặp.
// Scene nhận `game` để truy cập các thành phần dùng chung, không dùng biến global.

import { GameLoop } from './GameLoop.js';
import { InputManager } from './InputManager.js';
import { SceneManager } from './SceneManager.js';

export const GAME_WIDTH = 960;
export const GAME_HEIGHT = 540;

export class Game {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {HTMLElement} uiLayer Lớp UI HTML đè lên canvas
   */
  constructor(canvas, uiLayer) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.uiLayer = uiLayer;
    this.width = GAME_WIDTH;
    this.height = GAME_HEIGHT;

    this.input = new InputManager(window);
    this.scenes = new SceneManager(this);
    this.loop = new GameLoop(this);
  }

  start() {
    this.loop.start();
  }

  update(deltaTime) {
    this.scenes.update(deltaTime);
    this.input.endFrame();
  }

  render() {
    this.ctx.clearRect(0, 0, this.width, this.height);
    this.scenes.render(this.ctx);
  }
}
