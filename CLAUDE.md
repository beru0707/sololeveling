# CLAUDE.md - Shadow Tower: Rise of the Monarch

File này là bộ nhớ giữa các phiên làm việc. **Đầu mỗi phiên: đọc file này trước. Cuối mỗi phiên (hoặc khi sắp hết limit): cập nhật mục "Nhật ký phiên" và "Việc tiếp theo".**

## Tổng quan

Game 2D Action RPG leo tháp lấy cảm hứng từ Solo Leveling. HTML5 Canvas + JavaScript ES Modules thuần, không framework, không thư viện ngoài. Chạy thẳng trên trình duyệt, triển khai được trên GitHub Pages / Netlify.

- Giao diện chữ: **tiếng Việt**.
- Điều khiển (bàn phím, ưu tiên desktop): WASD/mũi tên di chuyển, Space né, J đánh thường, K/L/U/I kỹ năng, Esc thoát trận, C mở màn Nhân vật (ở tháp).
- Chạy thử: `npm run dev` (http://localhost:8080). Test: `npm test` (node --test, không cần cài gói nào).

## Quy tắc bất di bất dịch

1. **Giữ nguyên đồ họa gốc của nhân vật** (Sung Jin-Woo chibi, ảnh gốc 2048x2048 do người dùng cung cấp): không vẽ lại, đổi kiểu hay thay bằng hình khác. `assets/sprites/player.png` là bản cắt (x 351..1841, toàn chiều cao) của ảnh gốc, thu nhỏ còn 466x640 bằng alpha nhân sẵn để không viền trắng; tỉ lệ 233:320 nên `PLAYER_SPRITE.anchorX` vẫn đúng. Nếu cần đổi độ phân giải, làm lại từ ảnh gốc, giữ đúng vùng cắt và tỉ lệ. Trang bị chỉ đổi chỉ số, không đổi hình nhân vật.
   - Độ nét: `Game.resize()` đặt canvas theo kích thước hiển thị và devicePixelRatio (tọa độ game vẫn 960x540), `Game.render` bật `imageSmoothingQuality = 'high'`. Đừng quay lại canvas cố định 960x540 vì CSS phóng to sẽ làm nhòe.
2. Tách data khỏi logic, UI khỏi gameplay. Mỗi hệ thống một việc (Player không tự tính sát thương, lên cấp, lưu game).
3. Không viết điều kiện riêng cho từng tầng/kỹ năng trong code; thêm vào bảng dữ liệu trong `src/data/`.
4. Sau mỗi phase: chạy `npm test`, sửa lỗi, xác nhận tính năng cũ còn chạy, rồi báo cáo.
5. Không làm Shadow Army trước khi Phase 5 (Save) xong.
6. Chỉ tạo file khi hệ thống tương ứng được triển khai.

## Kiến trúc hiện tại

```
src/
  main.js                  đăng ký scene, tải ảnh, chạy game
  core/      Game, GameLoop, SceneManager, InputManager, AssetManager
  scenes/    MenuScene, TowerScene, BattleScene, ResultScene, InventoryScene (màn Nhân vật)
  entities/  Entity, Player, Monster, Boss
  systems/   CombatSystem, SkillSystem, EnemyAISystem, BossAISystem, EffectSystem,
             TowerSystem, ProgressionSystem, InventorySystem, EquipmentSystem
  data/      playerData, monsterData, bossData, skillData, towerData,
             progressionData, equipmentData, assetManifest
  ui/        HUD, HealthBar, SkillBar (canvas)
  utils/     MathUtils, RandomUtils, CollisionUtils
tests/       *.test.js (node:test)
css/         style.css, game-ui.css
```

Trạng thái dùng chung nằm trên `Game`: `tower` (TowerSystem), `progression` (ProgressionSystem), `inventory` (InventorySystem), `equipment` (EquipmentSystem). Scene nhận `game`, không dùng biến global.

Luồng: Menu -> Tháp (chọn tầng, nút Nhân vật) -> Battle -> Result -> Tháp.

`BattleScene.enter` tạo `Player` bằng `progression.getCombatStats(equipment.getBonus())`. `BattleScene.finish` gọi `tower.resolveBattle` rồi `progression.applyRewards` (kết quả lên cấp nằm ở `summary.levelUp`) và `inventory.add` cho trang bị mới.

## Tiến độ theo phase

| Phase | Nội dung | Trạng thái |
|---|---|---|
| 1 | Core engine (GameLoop, Input, SceneManager, di chuyển) | Xong |
| 2 | Combat (đánh, AI quái, sát thương, kỹ năng) | Xong |
| 3 | Tháp 10 tầng, boss tầng 5 và 10, phần thưởng | Xong |
| 4 | Progression: EXP, cấp, chỉ số, túi đồ, trang bị | **Xong (cần chơi thử trên trình duyệt)** |
| 5 | Save system (Save/Load/Continue/Reset, version) | Chưa làm |
| 6 | Shadow Army | Chưa làm |
| 7 | Polish (animation, âm thanh, VFX, hiệu năng) | Chưa làm |

## Phase 4: những gì đã làm

- `ProgressionSystem`: cấp, EXP, vàng, điểm chỉ số / kỹ năng, phân bổ điểm, mở khóa kỹ năng, `getCombatStats()`.
  - EXP lên cấp: `40 * 1.35^(level-1)`. Không có cấp tối đa cứng.
  - Mỗi cấp: +3 điểm chỉ số, +1 điểm kỹ năng, tự tăng HP +8, MP +3, ATK +1.
  - Mỗi điểm chỉ số: ATK +2, DEF +1, HP +10, MP +5, Chí mạng +0.5%, SPD +3. Trần chí mạng 75%.
  - Kỹ năng khởi đầu: đánh thường, Chém, Lướt. Mở bằng điểm kỹ năng: Đột kích bóng (1 điểm), Bùng nổ bóng (2 điểm).
- `equipmentData.js`: 4 ô (weapon/armor/helmet/accessory), 5 độ hiếm (Mythic đã khai báo, chưa có món nào), 5 món gắn với `equipmentReward` trong `towerData.js`.
- `InventorySystem` (túi đồ, mỗi món một bản), `EquipmentSystem` (mặc/tháo/thay, tính chỉ số cộng thêm).
- UI: màn Nhân vật (`InventoryScene`, HTML), thanh EXP + cấp trong HUD, ô kỹ năng khóa trên SkillBar, dòng "LÊN CẤP" và tên trang bị trong màn kết quả, nút/phím C ở màn Tháp.
- Test mới: `tests/progression.test.js`, thêm các test trong `tests/flow.test.js`. Tổng 86 test pass.
- Thay đổi hành vi so với Phase 3: Đột kích bóng (U) và Bùng nổ bóng (I) giờ bị khóa lúc đầu; `game.profile` đã bỏ, dùng `game.progression`.

## Lưu ý cân bằng (chưa kiểm chứng bằng chơi thật)

- Ước tính đánh sạch tầng 1..10 một lần: lên khoảng cấp 12, dư nhiều điểm kỹ năng (cần tổng cộng 3).
- Quái tăng HP x1.12 và ATK x1.08 mỗi tầng; chưa biết người chơi có theo kịp không. Cần chơi thử các tầng 5, 8, 10 rồi chỉnh `progressionData.js`, `equipmentData.js`, `monsterData.js`.
- Trang bị tầng chỉ nhận ở lần thắng đầu; chưa có chỗ bán/vàng chưa có công dụng.

## Việc tiếp theo (Phase 5: Save System)

1. `src/systems/SaveSystem.js`: localStorage, có `version`, kiểm tra dữ liệu lỗi, chỉ lưu dữ liệu thuần (không Canvas/DOM/function).
2. Cần lưu: level, exp, gold, statPoints, skillPoints, `allocated`, `unlockedSkills`, `tower.currentFloor/highestUnlocked/highestCleared/claimedEquipment`, `inventory.items`, `equipment.equipped`.
3. Thêm `toData()` / `fromData()` cho ProgressionSystem, TowerSystem, InventorySystem, EquipmentSystem (hiện chưa có).
4. MenuScene: nối nút Tiếp tục (đang `disabled`), thêm Reset; tự lưu sau mỗi trận và sau khi đổi chỉ số/trang bị.
5. Test: lưu rồi tải lại ra đúng trạng thái; dữ liệu hỏng/sai version không làm sập game.

## Nhật ký phiên

- **2026-12-07 (Phase 4)**: Đọc repo (Phase 1-3 xong, 68 test pass). Thêm ProgressionSystem, InventorySystem, EquipmentSystem, dữ liệu tiến trình và trang bị, màn Nhân vật, EXP/cấp trong HUD, khóa kỹ năng, hiển thị lên cấp/trang bị ở màn kết quả. 86 test pass. Sprite nhân vật không đổi. Chưa chạy được trên trình duyệt thật trong phiên này (môi trường không có trình duyệt), nên phần giao diện mới chỉ được kiểm bằng test với DOM/canvas giả.
- **2026-12-07 (sửa độ nét sprite)**: Người dùng báo nhân vật mờ so với ảnh gốc. Nguyên nhân: sprite cũ chỉ 233x320 (bản thu nhỏ của ảnh gốc), canvas cố định 960x540 bị CSS phóng to, quầng tím shadowBlur 16 làm nhòe viền. Đã tạo lại `player.png` 466x640 từ ảnh gốc (cùng hình, cùng vùng cắt), canvas theo độ phân giải thật, quầng sáng sprite giảm còn blur 6. Kích thước vẽ trong game (78px) chưa đổi; nếu vẫn thấy nhỏ/mờ, thử tăng `PLAYER_SPRITE.height`.
