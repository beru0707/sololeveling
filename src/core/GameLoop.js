// Vòng lặp game dùng requestAnimationFrame và deltaTime (giây).
// Chỉ chịu trách nhiệm gọi update/render; không biết gì về scene.

const MAX_DELTA_TIME = 0.05; // Giới hạn 50ms để tránh "nhảy" khi đổi tab hoặc bị giật

export class GameLoop {
  /**
   * @param {{update:(dt:number)=>void, render:()=>void}} target Đối tượng được cập nhật mỗi khung hình
   * @param {{raf?:Function, caf?:Function, now?:()=>number}} [env] Cho phép thay thế khi test
   */
  constructor(target, env = {}) {
    this.target = target;
    this.raf = env.raf ?? ((cb) => requestAnimationFrame(cb));
    this.caf = env.caf ?? ((id) => cancelAnimationFrame(id));
    this.now = env.now ?? (() => performance.now());
    this.running = false;
    this.frameId = null;
    this.lastTime = 0;
    this.tick = this.tick.bind(this);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTime = this.now();
    this.frameId = this.raf(this.tick);
  }

  stop() {
    this.running = false;
    if (this.frameId !== null) this.caf(this.frameId);
    this.frameId = null;
  }

  tick(timestamp) {
    if (!this.running) return;
    const time = timestamp ?? this.now();
    const deltaTime = Math.min((time - this.lastTime) / 1000, MAX_DELTA_TIME);
    this.lastTime = time;

    this.target.update(Math.max(0, deltaTime));
    this.target.render();

    this.frameId = this.raf(this.tick);
  }
}
