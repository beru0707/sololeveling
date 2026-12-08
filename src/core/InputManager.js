// Quản lý bàn phím. Phân biệt "đang giữ" và "vừa nhấn trong khung hình này".
// Dùng event.code nên phím không phụ thuộc bố cục bàn phím.

const PREVENT_DEFAULT_CODES = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
]);

export class InputManager {
  constructor(target = null) {
    this.held = new Set();
    this.pressed = new Set(); // Vừa nhấn trong khung hình hiện tại
    this.target = target;
    this.onKeyDown = this.onKeyDown.bind(this);
    this.onKeyUp = this.onKeyUp.bind(this);
    this.onBlur = this.onBlur.bind(this);
    if (target) this.attach(target);
  }

  attach(target) {
    this.target = target;
    target.addEventListener('keydown', this.onKeyDown);
    target.addEventListener('keyup', this.onKeyUp);
    target.addEventListener('blur', this.onBlur);
  }

  detach() {
    if (!this.target) return;
    this.target.removeEventListener('keydown', this.onKeyDown);
    this.target.removeEventListener('keyup', this.onKeyUp);
    this.target.removeEventListener('blur', this.onBlur);
    this.target = null;
  }

  onKeyDown(event) {
    // Đang gõ trong ô nhập (đặt tên quân bóng): để trình duyệt xử lý, không coi là phím điều khiển
    if (event.target?.tagName === 'INPUT') return;
    if (PREVENT_DEFAULT_CODES.has(event.code)) event.preventDefault();
    if (event.repeat) return;
    if (!this.held.has(event.code)) this.pressed.add(event.code);
    this.held.add(event.code);
  }

  onKeyUp(event) {
    this.held.delete(event.code);
  }

  // Mất focus thì thả hết phím để nhân vật không tự chạy mãi
  onBlur() {
    this.held.clear();
  }

  isDown(code) {
    return this.held.has(code);
  }

  wasPressed(code) {
    return this.pressed.has(code);
  }

  /** Trục di chuyển -1..1 từ WASD hoặc phím mũi tên. */
  getMoveAxis() {
    let x = 0;
    let y = 0;
    if (this.isDown('KeyA') || this.isDown('ArrowLeft')) x -= 1;
    if (this.isDown('KeyD') || this.isDown('ArrowRight')) x += 1;
    if (this.isDown('KeyW') || this.isDown('ArrowUp')) y -= 1;
    if (this.isDown('KeyS') || this.isDown('ArrowDown')) y += 1;
    return { x, y };
  }

  /** Gọi cuối mỗi khung hình để xóa trạng thái "vừa nhấn". */
  endFrame() {
    this.pressed.clear();
  }
}
