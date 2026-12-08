// Màn Nhân vật: chỉ số, phân bổ điểm, mở khóa kỹ năng, trang bị và túi đồ.
// Giao diện HTML/CSS; mọi thay đổi dữ liệu đều đi qua ProgressionSystem / EquipmentSystem.

import { STAT_POINT_VALUES, SKILL_UNLOCK_COST } from '../data/progressionData.js';
import { SLOTS, SLOT_NAMES, RARITIES } from '../data/equipmentData.js';
import { SKILLS } from '../data/skillData.js';
import { SHADOW_ROLES, SHADOW_SOURCES } from '../data/shadowData.js';

export class InventoryScene {
  constructor(game) {
    this.game = game;
    this.panel = null;
    this.confirmDismiss = null; // id quân bóng đang chờ xác nhận giải tán
  }

  enter() {
    const panel = document.createElement('div');
    panel.className = 'status-panel';
    panel.addEventListener('click', (event) => {
      const target = event.target.closest('[data-action]');
      if (target && !target.disabled) this.handleAction(target.dataset);
    });
    this.game.uiLayer.appendChild(panel);
    this.panel = panel;
    this.refresh();
  }

  exit() {
    this.panel?.remove();
    this.panel = null;
  }

  handleAction({ action, stat, skill, item, slot, shadow }) {
    const { progression, equipment, shadows, scenes } = this.game;
    if (action === 'stat') progression.allocateStat(stat);
    else if (action === 'unlock') progression.unlockSkill(skill);
    else if (action === 'equip') equipment.equip(item);
    else if (action === 'unequip') equipment.unequip(slot);
    else if (action === 'dismiss') {
      // Giải tán không hoàn tác được: bấm lần hai mới thực hiện
      if (this.confirmDismiss !== shadow) {
        this.confirmDismiss = shadow;
        this.refresh();
        return;
      }
      shadows.dismiss(shadow);
    }
    else if (action === 'back') {
      scenes.change('tower');
      return;
    }
    this.confirmDismiss = null;
    this.game.save(); // Mọi thay đổi chỉ số / kỹ năng / trang bị đều được lưu ngay
    this.refresh();
  }

  refresh() {
    const { progression, equipment } = this.game;
    const stats = progression.getCombatStats(equipment.getBonus());
    this.panel.innerHTML = `
      <h2 class="panel-title">NHÂN VẬT</h2>
      <div class="status-layout">
        <section class="status-col">
          ${this.statusHtml(progression, stats)}
          ${this.skillsHtml(progression)}
        </section>
        <section class="status-col">
          ${this.equipmentHtml(equipment)}
          ${this.bagHtml(equipment)}
          ${this.shadowsHtml()}
        </section>
      </div>
      <div class="tower-footer">
        <span>Vàng: <b class="gold">${progression.gold}</b></span>
        <button class="menu-btn small" data-action="back">Quay lại tháp</button>
      </div>
    `;
  }

  statusHtml(progression, stats) {
    const canSpend = progression.statPoints > 0;
    const rows = Object.entries(STAT_POINT_VALUES).map(([key, def]) => {
      const value = def.percent ? `${(stats[key] * 100).toFixed(1)}%` : Math.round(stats[key]);
      return `<li><span>${def.label}</span><b>${value}</b>
        <button class="plus-btn" data-action="stat" data-stat="${key}" ${canSpend ? '' : 'disabled'}>+</button></li>`;
    });
    return `
      <div class="status-box">
        <h3>Cấp ${progression.level}</h3>
        <p class="exp-line">EXP ${progression.exp} / ${progression.expToNext}</p>
        <p>Điểm chỉ số: <b class="exp">${progression.statPoints}</b></p>
        <ul class="stat-list">${rows.join('')}</ul>
      </div>`;
  }

  skillsHtml(progression) {
    const rows = Object.entries(SKILL_UNLOCK_COST).map(([id, cost]) => {
      const skill = SKILLS[id];
      const unlocked = progression.isSkillUnlocked(id);
      const action = unlocked
        ? '<small class="ok">Đã mở</small>'
        : `<button class="menu-btn small" data-action="unlock" data-skill="${id}" ${progression.canUnlockSkill(id) ? '' : 'disabled'}>Mở (${cost} điểm)</button>`;
      return `<li><span>${skill.name} <small>[${skill.key.replace('Key', '')}]</small></span>${action}</li>`;
    });
    return `
      <div class="status-box">
        <h3>Kỹ năng</h3>
        <p>Điểm kỹ năng: <b class="exp">${progression.skillPoints}</b></p>
        <ul class="stat-list">${rows.join('')}</ul>
      </div>`;
  }

  equipmentHtml(equipment) {
    const rows = SLOTS.map((slot) => {
      const item = equipment.getEquipped(slot);
      if (!item) return `<li><span>${SLOT_NAMES[slot]}</span><small>(trống)</small></li>`;
      return `<li><span>${SLOT_NAMES[slot]}</span>${this.itemLabel(item)}
        <button class="menu-btn small" data-action="unequip" data-slot="${slot}">Tháo</button></li>`;
    });
    const bonus = equipment.getBonus();
    return `
      <div class="status-box">
        <h3>Đang mặc</h3>
        <ul class="stat-list">${rows.join('')}</ul>
        <p class="bonus-line">Cộng thêm: ATK +${bonus.atk}, DEF +${bonus.def}, HP +${bonus.hp}, Chí mạng +${(bonus.crit * 100).toFixed(0)}%</p>
      </div>`;
  }

  bagHtml(equipment) {
    const items = this.game.inventory.list();
    const rows = items.map((item) => {
      const worn = equipment.isEquipped(item.id);
      const button = worn
        ? '<small class="ok">Đang mặc</small>'
        : `<button class="menu-btn small" data-action="equip" data-item="${item.id}">Mặc</button>`;
      return `<li>${this.itemLabel(item)}${button}</li>`;
    });
    return `
      <div class="status-box">
        <h3>Túi đồ</h3>
        <ul class="stat-list">${rows.join('') || '<li><small>Chưa có trang bị. Hoàn thành tầng để nhận.</small></li>'}</ul>
      </div>`;
  }

  shadowsHtml() {
    const { shadows } = this.game;
    const rows = shadows.army.map((record) => {
      const stats = shadows.getCombatStats(record);
      const role = SHADOW_ROLES[SHADOW_SOURCES[record.sourceId].role];
      const label = this.confirmDismiss === record.id ? 'Bấm lần nữa' : 'Giải tán';
      return `<li><span class="item-name" style="color:${role.color}">${record.name}
        <small>${stats.roleName}, ${stats.rankName}, Lv ${stats.level} - HP ${stats.maxHp}, ATK ${stats.atk}, DEF ${stats.def}</small></span>
        <button class="menu-btn small" data-action="dismiss" data-shadow="${record.id}">${label}</button></li>`;
    });
    return `
      <div class="status-box">
        <h3>Quân bóng (${shadows.size}/${shadows.maxSize})</h3>
        <ul class="stat-list">${rows.join('') || '<li><small>Chưa có. Mở khóa Arise rồi thu phục quái vừa gục (phím R).</small></li>'}</ul>
      </div>`;
  }

  /** Tên món đồ tô màu theo độ hiếm, kèm chỉ số. */
  itemLabel(item) {
    const rarity = RARITIES[item.rarity];
    const parts = [];
    if (item.atk) parts.push(`ATK +${item.atk}`);
    if (item.def) parts.push(`DEF +${item.def}`);
    if (item.hp) parts.push(`HP +${item.hp}`);
    if (item.crit) parts.push(`Chí mạng +${Math.round(item.crit * 100)}%`);
    return `<span class="item-name" title="${item.description}" style="color:${rarity.color}">${item.name}
      <small>(${rarity.name}) ${parts.join(', ')}</small></span>`;
  }

  update() {
    const { input, scenes } = this.game;
    if (input.wasPressed('Escape') || input.wasPressed('KeyC')) scenes.change('tower');
  }

  render(ctx) {
    const { width, height } = this.game;
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, '#120d26');
    gradient.addColorStop(1, '#07060d');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
  }
}
