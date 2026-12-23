// Điểm trung tâm: giữ canvas, input, scene manager và vòng lặp.
// Scene nhận `game` để truy cập các thành phần dùng chung, không dùng biến global.

import { AudioSystem } from '../systems/AudioSystem.js';
import { ShopSystem } from '../systems/ShopSystem.js';
import { GameLoop } from './GameLoop.js';
import { InputManager } from './InputManager.js';
import { SceneManager } from './SceneManager.js';
import { AssetManager } from './AssetManager.js';
import { TowerSystem } from '../systems/TowerSystem.js';
import { ProgressionSystem } from '../systems/ProgressionSystem.js';
import { InventorySystem } from '../systems/InventorySystem.js';
import { EquipmentSystem } from '../systems/EquipmentSystem.js';
import { ShadowSystem } from '../systems/ShadowSystem.js';
import { ExpeditionSystem } from '../systems/ExpeditionSystem.js';
import { ModeSystem } from '../systems/ModeSystem.js';
import { QuestSystem } from '../systems/QuestSystem.js';
import { SaveSystem } from '../systems/SaveSystem.js';

export const GAME_WIDTH = 960;
export const GAME_HEIGHT = 540;
const MAX_GAME_WIDTH = GAME_HEIGHT * 2.4; // Màn hình siêu rộng: giới hạn như trong style.css
const MAX_RENDER_SCALE = 3; // Trần độ phân giải canvas (so với 960x540) để giữ hiệu năng

/** Trạng thái một lượt chơi mới. */
function createFreshState() {
  const inventory = new InventorySystem();
  const shadows = new ShadowSystem(); // Quân bóng đã thu phục (Shadow Army)
  return {
    tower: new TowerSystem(),
    progression: new ProgressionSystem(), // Cấp độ, EXP, vàng, điểm chỉ số, kỹ năng đã mở
    inventory,
    equipment: new EquipmentSystem(inventory),
    shadows,
    expedition: new ExpeditionSystem(shadows), // Viễn chinh của Nguyên soái
    modes: new ModeSystem(), // Kỷ lục các chế độ thử thách
    quests: new QuestSystem(), // Nhiệm vụ ngày
    shop: new ShopSystem(), // Lượt mua trong ngày ở cửa hàng
  };
}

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
    this.audio = new AudioSystem();
    this.bindAudio();
    this.assets = new AssetManager();
    this.scenes = new SceneManager(this);
    this.loop = new GameLoop(this);

    // Canvas được vẽ ở độ phân giải thật của màn hình (không để CSS phóng to làm nhòe)
    this.renderScale = 1;
    this.resize();
    if (typeof window !== 'undefined') window.addEventListener('resize', () => this.resize());

    // Trạng thái dùng chung giữa các scene
    this.saves = new SaveSystem();
    this.applyState(createFreshState());
  }

  /** Mở khóa âm thanh ở thao tác đầu tiên; bấm nút bất kỳ trên lớp UI thì kêu tiếng click. */
  bindAudio() {
    for (const type of ['keydown', 'pointerdown']) globalThis.window?.addEventListener?.(type, () => this.audio.unlock());
    this.uiLayer?.addEventListener?.('click', (event) => {
      if (!event.target.closest?.('button:not(:disabled)')) return;
      this.audio.unlock();
      this.audio.play('click');
    }, true);
  }

  /** Các hệ thống cần lưu. */
  getState() {
    const { tower, progression, inventory, equipment, shadows, expedition, modes, quests, shop } = this;
    return { tower, progression, inventory, equipment, shadows, expedition, modes, quests, shop };
  }

  /** Thay toàn bộ trạng thái (khi khởi động hoặc tải save). Scene tạo sau đó sẽ đọc trạng thái mới. */
  applyState({ tower, progression, inventory, equipment, shadows, expedition, modes, quests = new QuestSystem(), shop = new ShopSystem() }) {
    this.tower = tower;
    this.progression = progression;
    this.inventory = inventory;
    this.equipment = equipment;
    this.shadows = shadows;
    shadows.bindInventory?.(inventory);
    this.expedition = expedition;
    this.modes = modes;
    this.quests = quests;
    this.shop = shop;
  }

  /** Lưu tiến trình hiện tại. Trả về false nếu không lưu được (không ném lỗi). */
  save() {
    return this.saves.save(this.getState());
  }

  start() {
    this.loop.start();
  }

  update(deltaTime) {
    this.scenes.update(deltaTime);
    this.input.endFrame();
  }

  /**
   * Đặt kích thước logic và độ phân giải canvas theo khung hiển thị.
   * Cao luôn là 540; rộng từ 960 (16:9) trở lên theo tỉ lệ khung, nên màn hình rộng thấy thêm sàn đấu.
   */
  resize() {
    const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
    const rect = this.canvas.getBoundingClientRect?.();
    const aspect = rect?.width && rect?.height ? rect.width / rect.height : GAME_WIDTH / GAME_HEIGHT;
    this.width = Math.round(Math.min(MAX_GAME_WIDTH, Math.max(GAME_WIDTH, this.height * aspect)));
    const cssWidth = rect?.width || this.width;
    const scale = Math.min(MAX_RENDER_SCALE, Math.max(1, (cssWidth * dpr) / this.width));
    this.renderScale = scale;
    this.canvas.width = Math.round(this.width * scale);
    this.canvas.height = Math.round(this.height * scale);
  }

  render() {
    const { ctx, canvas, renderScale } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(renderScale, 0, 0, renderScale, 0, 0);
    // Thu nhỏ ảnh bằng bộ lọc chất lượng cao để sprite giữ nét
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    this.scenes.render(ctx);
  }
}
