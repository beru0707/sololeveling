// Quản lý chuyển đổi scene. Scene được đăng ký theo tên, tạo mới mỗi lần chuyển
// để trạng thái cũ không rò sang lần chơi sau.
//
// Một scene là object có: enter(params), exit(), update(dt), render(ctx).

export class SceneManager {
  constructor(game) {
    this.game = game;
    this.factories = new Map();
    this.current = null;
    this.currentName = null;
    this.onChange = null;
  }

  register(name, factory) {
    this.factories.set(name, factory);
  }

  change(name, params = {}) {
    const factory = this.factories.get(name);
    if (!factory) throw new Error(`Scene chưa được đăng ký: ${name}`);

    if (this.current) this.current.exit?.();
    this.current = factory(this.game);
    this.currentName = name;
    this.current.enter?.(params);
    this.onChange?.(name);
  }

  update(deltaTime) {
    this.current?.update?.(deltaTime);
  }

  render(ctx) {
    this.current?.render?.(ctx);
  }
}
