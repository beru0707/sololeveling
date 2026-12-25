// Sảnh Quân Vương (đặc tả mục 3.2): bản đồ ngang rộng, camera bám theo nhân vật, bốn công trình
// (vùng kích hoạt + phím tắt C / V / T ở mọi vị trí), quân bóng trong đội hình chạy theo sau,
// khu thử chiêu với hình nhân và bảng đo DPS. Vẽ hoàn toàn bằng canvas; các bảng quản lý chi tiết
// vẫn là scene HTML riêng (Tháp, Nhân vật, Quân bóng, Thử thách).
//
// Scene chỉ nối các phần lại: đọc input, gọi HubSystem / SkillSystem / CombatSystem, vẽ.

import { SKILL_SOUNDS } from '../data/soundData.js';
import { Player } from '../entities/Player.js';
import { ShadowSoldier } from '../entities/ShadowSoldier.js';
import { TrainingDummy } from '../entities/TrainingDummy.js';
import { CombatSystem } from '../systems/CombatSystem.js';
import { SkillSystem } from '../systems/SkillSystem.js';
import { EffectSystem } from '../systems/EffectSystem.js';
import {
  worldWidthFor, zoneCenter, findActiveZone, findClickedZone, cameraTarget, stepCamera, followSlot, followSpeed,
  facingSign, pickFollowers, trainingCenter, isInTraining, DpsMeter,
} from '../systems/HubSystem.js';
import { BASIC_ATTACK_ID, SKILL_BAR, SKILLS } from '../data/skillData.js';
import { HUB, HUB_ZONES, SCENE_TO_ZONE, TRAINING } from '../data/hubData.js';
import { renderHubHUD } from '../ui/HUD.js';
import {
  renderHubBackdrop, renderHubGround, renderHubZone, renderZonePrompt, renderTrainingArea,
} from '../ui/HubArt.js';
import { clamp } from '../utils/MathUtils.js';

const FOLLOW_STOP_DISTANCE = 0.5; // px: gần hơn mức này coi như đã tới ô
const FOLLOW_FACE_DISTANCE = 4; // px: xa hơn mức này mới quay mặt theo hướng chạy
const FORMATION = 'normal'; // Đội quân bóng mặc định (đặc tả: đội hình chính)
const ARISE_SKILL_ID = 'arise';
const HUD_RIGHT_EDGE = 460; // Mép phải của khối chân dung / thanh HP trong HUD
const PROMPT_HEIGHT = 104; // Gợi ý phím nằm trên đầu nhân vật chừng này pixel

export class HubScene {
  constructor(game) {
    this.game = game;
    this.effects = new EffectSystem();
    this.combat = new CombatSystem({ onEvent: (event) => this.handleCombatEvent(event) });
    this.skills = new SkillSystem(this.combat, this.effects);
    this.meter = new DpsMeter();
    this.player = null;
    this.followers = [];
    this.dummies = [];
    this.followerKey = '';
    this.worldWidth = HUB.minWorldWidth;
    this.bounds = { width: HUB.minWorldWidth, height: game.height };
    this.cameraX = 0;
    this.activeZone = null;
    this.inTraining = false;
    this.facingSign = 1;
    this.time = 0;
    this.navBar = null;
    this.onPointerDown = (event) => this.handlePointerDown(event);
    this.onPointerMove = (event) => this.handlePointerMove(event);
  }

  /** @param {{from?: string}} [params] `from`: scene vừa rời (để đứng đúng cạnh công trình đó). */
  enter({ from } = {}) {
    const { game } = this;
    this.worldWidth = worldWidthFor(game.width);
    this.bounds = { width: this.worldWidth, height: game.height };

    const returnZone = from ? HUB_ZONES.find((zone) => zone.id === SCENE_TO_ZONE[from]) : null;
    const start = returnZone
      ? zoneCenter(returnZone, this.worldWidth)
      : { x: Math.round(HUB.spawn.x * this.worldWidth), y: HUB.spawn.y };

    const { progression, equipment } = game;
    this.player = new Player(start.x, clamp(start.y, HUB.floor.minY, HUB.floor.maxY), progression.getCombatStats(equipment.getBonus()));
    this.player.setSprite(game.assets?.getImage('player'), game.assets?.getFlash('player'));
    this.player.setWalkSheet(game.assets?.getImage('player_walk'), game.assets?.getFlash('player_walk'));

    const center = trainingCenter(this.worldWidth);
    this.dummies = TRAINING.dummyOffsets.map((offset, i) => new TrainingDummy(center.x + offset, TRAINING.dummyY[i]));
    this.meter.reset();
    this.effects.clear();
    this.followers = [];
    this.followerKey = '';
    this.syncFollowers(true);
    this.cameraX = cameraTarget(this.player.x, game.width, this.worldWidth);
    this.time = 0;

    this.mountNavBar();
    game.canvas?.addEventListener?.('pointerdown', this.onPointerDown);
    game.canvas?.addEventListener?.('pointermove', this.onPointerMove);
  }

  exit() {
    this.game.canvas?.removeEventListener?.('pointerdown', this.onPointerDown);
    this.game.canvas?.removeEventListener?.('pointermove', this.onPointerMove);
    if (this.game.canvas?.style) this.game.canvas.style.cursor = '';
    this.navBar?.remove();
    this.navBar = null;
    this.player = null;
    this.followers = [];
    this.dummies = [];
    this.effects.clear();
  }

  /** Thanh nút bấm HTML góc trên phải: hỗ trợ chạm/nhấn trực tiếp trên điện thoại và chuột. */
  mountNavBar() {
    if (typeof document === 'undefined' || !this.game.uiLayer) return;
    const bar = document.createElement('nav');
    bar.className = 'hub-quick-bar';
    bar.setAttribute?.('aria-label', 'Điều hướng Sảnh');
    const zoneButtons = HUB_ZONES.map((zone) => {
      const key = zone.hotkey ? `<kbd>${zone.hotkeyLabel}</kbd>` : '';
      return `<button type="button" class="hub-chip-btn" style="--zone:${zone.color}" data-hub-zone="${zone.id}">${key}<span>${zone.short}</span></button>`;
    }).join('');
    bar.innerHTML = `${zoneButtons}<button type="button" class="hub-chip-btn menu-chip" data-hub-action="menu"><kbd>Esc</kbd><span>Menu</span></button>`;
    bar.addEventListener('click', (event) => {
      const target = event.target?.closest?.('[data-hub-zone], [data-hub-action]') ?? event.target;
      const zoneId = target?.dataset?.hubZone;
      if (zoneId) {
        const zone = HUB_ZONES.find((item) => item.id === zoneId);
        if (zone) this.open(zone);
        return;
      }
      if (target?.dataset?.hubAction === 'menu') this.game.scenes.change('menu');
    });
    this.game.uiLayer.appendChild(bar);
    this.navBar = bar;
  }

  /** Đổi tọa độ con trỏ trên màn hình sang tọa độ logic của bản đồ Sảnh. */
  pointerToWorld(event) {
    const canvas = this.game.canvas;
    const rect = canvas?.getBoundingClientRect?.();
    if (!rect || !rect.width || !rect.height) return null;
    const x = ((event.clientX - rect.left) / rect.width) * this.game.width;
    const y = ((event.clientY - rect.top) / rect.height) * this.game.height;
    return { x: x + this.cameraX, y };
  }

  /** Tìm công trình tại tọa độ bản đồ (kể cả hộp gợi ý nổi trên đầu nhân vật). */
  hitTestZone(worldX, worldY) {
    if (this.activeZone && this.player) {
      const promptBottom = this.player.y - PROMPT_HEIGHT;
      const promptTop = promptBottom - 54;
      if (Math.abs(worldX - this.player.x) <= 140 && worldY >= promptTop && worldY <= promptBottom + 6) {
        return this.activeZone;
      }
    }
    return findClickedZone(HUB_ZONES, this.worldWidth, worldX, worldY);
  }

  handlePointerDown(event) {
    const point = this.pointerToWorld(event);
    if (!point) return;
    const zone = this.hitTestZone(point.x, point.y);
    if (zone) {
      this.game.audio?.unlock?.();
      this.game.audio?.play?.('click');
      this.open(zone);
    }
  }

  handlePointerMove(event) {
    if (!this.game.canvas?.style) return;
    const point = this.pointerToWorld(event);
    const zone = point ? this.hitTestZone(point.x, point.y) : null;
    this.game.canvas.style.cursor = zone ? 'pointer' : '';
  }

  handleCombatEvent({ attacker, target, damage, crit }) {
    this.effects.addDamage(target.x, target.y - target.radius - 62, damage, { crit });
    this.effects.addHit(target, { from: attacker, crit });
    this.game.audio?.play(crit ? 'crit' : 'hit');
    if (target.isDummy) this.meter.record(damage, crit, this.time);
  }

  /** Mở một công trình; scene đó quay về Sảnh bằng { from } để nhân vật đứng lại đúng chỗ. */
  open(zone) {
    this.game.scenes.change(zone.scene, { from: 'hub' });
  }

  // ---- Quân bóng đi theo ----

  /**
   * Đồng bộ quân bóng hiển thị với đội hình chính (tối đa HUB.maxFollowers). Đổi đội hình ở Doanh trại
   * thì lần vào Sảnh sau, hoặc ngay khung hình này nếu đội đổi, quân mới xuất hiện / quân cũ biến mất.
   */
  syncFollowers(silent = false) {
    const { shadows } = this.game;
    const squad = pickFollowers(shadows.getSquad(FORMATION));
    const key = squad.map((record) => record.id).join('|');
    if (key === this.followerKey) return;
    this.followerKey = key;

    const existing = new Map(this.followers.map((soldier) => [soldier.id, soldier]));
    this.followers = squad.map((record, index) => {
      const kept = existing.get(record.id);
      if (kept) return kept;
      const slot = followSlot(index, this.player, this.facingSign);
      const soldier = new ShadowSoldier(shadows.getCombatStats(record), slot.x, slot.y, this.game.assets);
      if (!silent) this.effects.addRing(soldier.x, soldier.y, 30, '#8b5cf6', 0.45);
      return soldier;
    });
  }

  updateFollowers(deltaTime) {
    this.syncFollowers();
    this.followers.forEach((soldier, index) => {
      soldier.update(deltaTime, this.bounds);
      const slot = followSlot(index, this.player, this.facingSign);
      const dx = slot.x - soldier.x;
      const dy = slot.y - soldier.y;
      const distance = Math.hypot(dx, dy);
      // Quân luôn bám sát ô theo sau (không có vùng chết): quân nhanh bằng / hơn chủ mà dừng lại mỗi lần chạm ô
      // sẽ làm bảng đi bộ bị đặt lại về khung đầu và giật. Hướng nhìn chỉ đổi theo hướng chạy khi còn xa ô.
      if (distance > FOLLOW_STOP_DISTANCE) {
        const step = Math.min(distance, followSpeed(soldier.speed, distance) * deltaTime);
        soldier.x += (dx / distance) * step;
        soldier.y += (dy / distance) * step;
      }
      soldier.facing = distance > FOLLOW_FACE_DISTANCE ? { x: dx / distance, y: dy / distance } : { x: this.facingSign, y: 0 };
      soldier.x = clamp(soldier.x, soldier.radius, this.worldWidth - soldier.radius);
      soldier.y = clamp(soldier.y, HUB.floor.minY, HUB.floor.maxY);
    });
  }

  // ---- Cập nhật ----

  update(deltaTime) {
    const { input, scenes } = this.game;
    this.time += deltaTime;

    if (input.wasPressed(HUB.exitKey)) {
      scenes.change('menu');
      return;
    }
    // Phím tắt mở nhanh ở mọi vị trí trong Sảnh
    for (const zone of HUB_ZONES) {
      if (zone.hotkey && input.wasPressed(zone.hotkey)) {
        this.open(zone);
        return;
      }
    }

    const moveAxis = input.getMoveAxis();
    this.player.update(deltaTime, moveAxis, input.wasPressed('Space'), this.bounds);
    this.player.y = clamp(this.player.y, HUB.floor.minY, HUB.floor.maxY);
    this.facingSign = facingSign(this.player.facing, this.facingSign);

    this.activeZone = findActiveZone(HUB_ZONES, this.worldWidth, this.player.x, this.player.y);
    if (this.activeZone && HUB.interactKeys.some((code) => input.wasPressed(code))) {
      this.open(this.activeZone);
      return;
    }

    // Khu thử chiêu: MP luôn đầy để thử chiêu liên tục
    this.inTraining = isInTraining(this.worldWidth, this.player.x, this.player.y);
    if (this.inTraining) this.player.mp = this.player.stats.maxMp;

    this.handleSkillInput(moveAxis);
    this.skills.update(this.player, deltaTime);
    this.dummies.forEach((dummy) => dummy.update(deltaTime, this.bounds));
    this.updateFollowers(deltaTime);
    this.effects.update(deltaTime);

    const target = cameraTarget(this.player.x, this.game.width, this.worldWidth);
    this.cameraX = clamp(stepCamera(this.cameraX, target, deltaTime), 0, Math.max(0, this.worldWidth - this.game.width));
  }

  /** Giữ J để đánh liên tục; kỹ năng cần nhấn từng lần. Arise không dùng trong Sảnh (không có xác bóng). */
  handleSkillInput(moveAxis) {
    const { input, progression } = this.game;
    const context = { enemies: this.dummies, bounds: this.bounds, moveAxis, corpses: [] };
    if (input.isDown(SKILLS[BASIC_ATTACK_ID].key)) this.castSkill(BASIC_ATTACK_ID, context);
    for (const skillId of SKILL_BAR) {
      if (skillId === ARISE_SKILL_ID || !progression.isSkillUnlocked(skillId)) continue;
      if (input.wasPressed(SKILLS[skillId].key)) this.castSkill(skillId, context);
    }
  }

  castSkill(skillId, context) {
    if (this.skills.use(this.player, skillId, context)) this.game.audio?.play(SKILL_SOUNDS[skillId]);
  }

  // ---- Vẽ ----

  render(ctx) {
    const { game } = this;
    const { width, height } = game;
    const cameraX = Math.round(this.cameraX);
    renderHubBackdrop(ctx, { image: game.assets?.getImage('battle_bg') ?? null, cameraX, width, height });

    ctx.save();
    ctx.translate(-cameraX, 0);
    renderHubGround(ctx, { cameraX, width, height });
    for (const zone of HUB_ZONES) {
      const center = zoneCenter(zone, this.worldWidth);
      if (center.x + 260 < cameraX || center.x - 260 > cameraX + width) continue; // Ngoài khung hình
      renderHubZone(ctx, zone, center, { active: zone === this.activeZone, time: this.time });
    }
    renderTrainingArea(ctx, {
      center: trainingCenter(this.worldWidth), rx: TRAINING.rx, ry: TRAINING.ry,
      meter: this.meter, now: this.time, playerInside: this.inTraining, time: this.time,
    });

    // Vẽ theo trục y để thực thể ở dưới che thực thể ở trên
    [...this.dummies, ...this.followers, this.player].sort((a, b) => a.y - b.y).forEach((entity) => entity.render(ctx));
    this.effects.render(ctx);

    if (this.activeZone) {
      const keys = this.activeZone.hotkey ? `Chạm / ${this.activeZone.hotkeyLabel}` : 'Chạm / Enter';
      renderZonePrompt(ctx, this.activeZone, this.player.x, this.player.y - PROMPT_HEIGHT, keys);
    }
    ctx.restore();

    this.renderOverlay(ctx, width, height);
  }

  /** Lớp phủ theo tọa độ màn hình: tên Sảnh, HUD (thanh nút điều hướng là HTML ở uiLayer). */
  renderOverlay(ctx, width, height) {
    const { game } = this;
    const { progression, shadows } = game;

    // Tên Sảnh nằm dưới hàng nút bấm, giữa vùng trống bên phải HUD (HUD chiếm tới x ~ 460)
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 17px "Palatino Linotype", Palatino, serif';
    ctx.fillStyle = '#efeaff';
    ctx.shadowColor = '#7a5cff';
    ctx.shadowBlur = 14;
    ctx.fillText('SẢNH QUÂN VƯƠNG', (HUD_RIGHT_EDGE + width) / 2, 66);
    ctx.restore();

    renderHubHUD(ctx, {
      player: this.player,
      skills: this.skills,
      width,
      height,
      progress: { level: progression.level, exp: progression.exp, expToNext: progression.expToNext },
      isSkillUnlocked: (skillId) => skillId !== ARISE_SKILL_ID && progression.isSkillUnlocked(skillId),
      // Trong Sảnh không ai gục: chỉ vẽ tối đa HUB.maxFollowers quân nhưng cả đội vẫn "sống"
      shadowStatus: progression.isSkillUnlocked(ARISE_SKILL_ID) || shadows.size > 0
        ? {
          alive: shadows.getSquad(FORMATION).length,
          total: shadows.getSquad(FORMATION).length,
          max: shadows.getCapacity(FORMATION, progression.level),
          stored: shadows.size,
        }
        : null,
      gold: progression.gold,
      portrait: game.assets?.getImage('player') ?? null,
    });
  }
}
