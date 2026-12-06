// Chỉ số khởi điểm và thông số di chuyển của người chơi.

export const PLAYER_BASE = {
  level: 1,
  exp: 0,
  maxHp: 100,
  maxMp: 50,
  atk: 10,
  def: 3,
  crit: 0.05, // Tỉ lệ chí mạng 0..1
  spd: 220, // pixel / giây
  mpRegen: 3, // MP hồi mỗi giây
  gold: 0,
  skillPoints: 0,
  statPoints: 0,
};

export const DODGE = {
  duration: 0.18, // giây
  speedMultiplier: 3, // nhân với SPD
  cooldown: 0.8, // giây
};
