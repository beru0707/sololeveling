// Lớp cơ sở cho mọi thực thể trong chiến đấu (người chơi, quái, boss, quân bóng).
// Chỉ giữ vị trí, vùng va chạm hình tròn và HP. Logic chiến đấu nằm ở các system.

export class Entity {
  constructor({ x = 0, y = 0, radius = 16, maxHp = 1 } = {}) {
    this.x = x;
    this.y = y;
    this.radius = radius;
    this.maxHp = maxHp;
    this.hp = maxHp;
    this.facing = { x: 1, y: 0 };
  }

  get isDead() {
    return this.hp <= 0;
  }

  update(_deltaTime) {}

  render(_ctx) {}
}
