// Quản lý bàn phím. Phân biệt "đang giữ" và "vừa nhấn trong khung hình này".
// Dùng event.code nên phím không phụ thuộc bố cục bàn phím.

const PREVENT_DEFAULT_CODES = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
]);

export class InputManager {
  constructor(target = null) {
    this.held = new Set();
    this.pressed = new Set(); // Vừa nhấn trong khung hình hiện tại
    this.virtualAxis = { x: 0, y: 0 }; // Trục di chuyển từ nút cảm ứng trên điện thoại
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

  // Mất focus thì thả hết phím và reset trục cảm ứng để nhân vật không tự chạy mãi
  onBlur() {
    this.held.clear();
    this.clearVirtualAxis();
  }

  setVirtualAxis(x, y) {
    this.virtualAxis.x = Math.max(-1, Math.min(1, Number(x) || 0));
    this.virtualAxis.y = Math.max(-1, Math.min(1, Number(y) || 0));
  }

  clearVirtualAxis() {
    this.virtualAxis.x = 0;
    this.virtualAxis.y = 0;
  }

  isDown(code) {
    return this.held.has(code);
  }

  wasPressed(code) {
    return this.pressed.has(code);
  }

  /** Trục di chuyển -1..1 từ WASD, phím mũi tên hoặc nút điều hướng cảm ứng. */
  getMoveAxis() {
    let x = this.virtualAxis.x;
    let y = this.virtualAxis.y;
    if (this.isDown('KeyA') || this.isDown('ArrowLeft')) x -= 1;
    if (this.isDown('KeyD') || this.isDown('ArrowRight')) x += 1;
    if (this.isDown('KeyW') || this.isDown('ArrowUp')) y -= 1;
    if (this.isDown('KeyS') || this.isDown('ArrowDown')) y += 1;
    return { x: Math.max(-1, Math.min(1, x)), y: Math.max(-1, Math.min(1, y)) };
  }

  /** Gọi cuối mỗi khung hình để xóa trạng thái "vừa nhấn". */
  endFrame() {
    this.pressed.clear();
  }
}
