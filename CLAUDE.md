# CLAUDE.md - Shadow Tower: Rise of the Monarch

File này là bộ nhớ giữa các phiên làm việc. **Đầu mỗi phiên: đọc file này trước. Cuối mỗi phiên (hoặc khi sắp hết limit): cập nhật mục "Nhật ký phiên" và "Việc tiếp theo".**

## Tổng quan

Game 2D Action RPG leo tháp lấy cảm hứng từ Solo Leveling. HTML5 Canvas + JavaScript ES Modules thuần, không framework, không thư viện ngoài. Chạy thẳng trên trình duyệt, triển khai được trên GitHub Pages / Netlify.

- Giao diện chữ: **tiếng Việt**.
- Điều khiển (bàn phím, ưu tiên desktop): WASD/mũi tên di chuyển, Space né, J đánh thường, K/L/U/I kỹ năng, R Arise (thu phục xác quái), Esc thoát trận, C mở màn Nhân vật (ở tháp).
- Chạy thử: `npm run dev` (http://localhost:8080). Test: `npm test` (node --test, không cần cài gói nào).

## Quy tắc bất di bất dịch

1. **Giữ nguyên đồ họa gốc của nhân vật** (Sung Jin-Woo chibi, ảnh gốc 2048x2048 do người dùng cung cấp): không vẽ lại, đổi kiểu hay thay bằng hình khác. `assets/sprites/player.png` là bản cắt (x 351..1841, toàn chiều cao) của ảnh gốc, thu nhỏ còn 466x640 bằng alpha nhân sẵn để không viền trắng; tỉ lệ 233:320 nên `PLAYER_SPRITE.anchorX` vẫn đúng. Nếu cần đổi độ phân giải, làm lại từ ảnh gốc, giữ đúng vùng cắt và tỉ lệ. Trang bị chỉ đổi chỉ số, không đổi hình nhân vật.
   - Độ nét: `Game.resize()` đặt canvas theo kích thước hiển thị và devicePixelRatio (tọa độ game vẫn 960x540), `Game.render` bật `imageSmoothingQuality = 'high'`. Đừng quay lại canvas cố định 960x540 vì CSS phóng to sẽ làm nhòe.
2. Tách data khỏi logic, UI khỏi gameplay. Mỗi hệ thống một việc (Player không tự tính sát thương, lên cấp, lưu game).
3. Không viết điều kiện riêng cho từng tầng/kỹ năng trong code; thêm vào bảng dữ liệu trong `src/data/`.
4. Sau mỗi phase: chạy `npm test`, sửa lỗi, xác nhận tính năng cũ còn chạy, rồi báo cáo.
5. Phase 5 (Save) đã xong; Shadow Army (Phase 6) đang làm dở; mọi hệ thống mới có dữ liệu cần lưu phải thêm `toData()/fromData()` và nối vào `SaveSystem` (xem mục Phase 5).
6. Chỉ tạo file khi hệ thống tương ứng được triển khai.

## Kiến trúc hiện tại

```
src/
  main.js                  đăng ký scene, tải ảnh, chạy game
  core/      Game, GameLoop, SceneManager, InputManager, AssetManager
  scenes/    MenuScene, TowerScene, BattleScene, ResultScene, InventoryScene (màn Nhân vật)
  entities/  Entity, Player, Monster, Boss, ShadowSoldier
  systems/   CombatSystem, SkillSystem, EnemyAISystem, BossAISystem, EffectSystem,
             TowerSystem, ProgressionSystem, InventorySystem, EquipmentSystem, SaveSystem,
             ShadowSystem, ShadowAISystem
  data/      playerData, monsterData, bossData, skillData, towerData,
             progressionData, equipmentData, shadowData, assetManifest
  ui/        HUD, HealthBar, SkillBar (canvas)
  utils/     MathUtils, RandomUtils, CollisionUtils
tests/       *.test.js (node:test)
css/         style.css, game-ui.css
```

Trạng thái dùng chung nằm trên `Game`: `tower` (TowerSystem), `progression` (ProgressionSystem), `inventory` (InventorySystem), `equipment` (EquipmentSystem), `shadows` (ShadowSystem), `saves` (SaveSystem). Scene nhận `game`, không dùng biến global. Đổi trạng thái qua `game.applyState()` / `game.newGame()`, lưu qua `game.save()`; scene luôn đọc `game.progression...` tại thời điểm dùng (đừng giữ tham chiếu lâu dài vì `applyState` thay object mới).

Luồng: Menu -> Tháp (chọn tầng, nút Nhân vật) -> Battle -> Result -> Tháp.

`BattleScene.enter` tạo `Player` bằng `progression.getCombatStats(equipment.getBonus())`. `BattleScene.finish` gọi `tower.resolveBattle` rồi `progression.applyRewards` (kết quả lên cấp nằm ở `summary.levelUp`) và `inventory.add` cho trang bị mới.

## Tiến độ theo phase

| Phase | Nội dung | Trạng thái |
|---|---|---|
| 1 | Core engine (GameLoop, Input, SceneManager, di chuyển) | Xong |
| 2 | Combat (đánh, AI quái, sát thương, kỹ năng) | Xong |
| 3 | Tháp 10 tầng, boss tầng 5 và 10, phần thưởng | Xong |
| 4 | Progression: EXP, cấp, chỉ số, túi đồ, trang bị | **Xong (cần chơi thử trên trình duyệt)** |
| 5 | Save system (Save/Load/Continue/Reset, version) | **Xong (cần thử trên trình duyệt thật)** |
| 6 | Shadow Army | **Đang làm: Arise + quân bóng cơ bản đã xong (cần chơi thử trên trình duyệt)** |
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

## Phase 5: Save System (đã làm)

- `SaveSystem` (`src/systems/SaveSystem.js`): localStorage khóa `shadow-tower-save`, `SAVE_VERSION = 1`. `save(state)`, `load()`, `hasSave()`, `clear()`. Không bao giờ ném lỗi ra ngoài.
  - `load()` trả `{ok:true, state}` hoặc `{ok:false, reason}` với reason là `empty | corrupt | version | unavailable`.
  - Save hỏng (JSON lỗi, sai cấu trúc) được chép sang `shadow-tower-save.corrupt`. Save từ phiên bản mới hơn bị từ chối nhưng không bị ghi đè.
  - Đổi định dạng sau này: tăng `SAVE_VERSION`, thêm `MIGRATIONS[n]` (n -> n+1).
- `toData()` / `static fromData()` có trong ProgressionSystem, TowerSystem, InventorySystem, EquipmentSystem. `fromData` làm sạch giá trị sai (số âm, id lạ, trang bị chưa sở hữu, tầng ngoài phạm vi, EXP >= ngưỡng lên cấp) thay vì làm hỏng game; chỉ ném lỗi khi cả phần dữ liệu không phải object.
- `Game`: `getState()`, `applyState()`, `newGame()`, `save()`.
- Tự lưu: cuối mỗi trận (`BattleScene.finish`) và sau mỗi thao tác ở màn Nhân vật (cộng điểm, mở kỹ năng, mặc/tháo). Thoát trận bằng Esc không lưu (không có thưởng).
- Menu: Tiếp tục (khóa khi chưa có save), Bắt đầu mới, Xóa tiến trình. Bắt đầu mới và Xóa tiến trình cần bấm hai lần khi đang có save. Có thông báo lỗi khi save hỏng.
- Test mới: `tests/save.test.js` (17 test: roundtrip, JSON thuần, hỏng, sai version, làm sạch giá trị, storage lỗi/không có, menu). Tổng 103 test pass.
- Đã chạy thử `Game` thật với canvas/localStorage giả: lưu -> bắt đầu mới -> tải lại cho đúng cấp và trang bị.
- Chưa có: nút lưu thủ công (hiện chỉ tự lưu), xuất/nhập file save, nhiều ô lưu.

## Lưu ý cân bằng (chưa kiểm chứng bằng chơi thật)

- Ước tính đánh sạch tầng 1..10 một lần: lên khoảng cấp 12, dư nhiều điểm kỹ năng (cần tổng cộng 3).
- Quái tăng HP x1.12 và ATK x1.08 mỗi tầng; chưa biết người chơi có theo kịp không. Cần chơi thử các tầng 5, 8, 10 rồi chỉnh `progressionData.js`, `equipmentData.js`, `monsterData.js`.
- Trang bị tầng chỉ nhận ở lần thắng đầu; chưa có chỗ bán/vàng chưa có công dụng.

## Phase 6 (một phần): Arise và quân bóng (đã làm)

- Kỹ năng **Arise** (phím R, 25 MP, hồi 1.5 s, mở khóa bằng **2 điểm kỹ năng**: sửa ở `SKILL_UNLOCK_COST` trong `progressionData.js`).
  - Quái thường/boss gục để lại "xác bóng" tím tồn tại 7 s (`CORPSE_LIFETIME`); quái boss triệu hồi (`summoned`) không để lại xác.
  - Đứng trong 130 px của xác và bấm R: tung xúc xắc theo `ariseChance` của loại quái (`SHADOW_SOURCES` trong `shadowData.js`: goblin .7, wolf .7, skeleton .65, orc .5, shadow_knight .4, orc_warlord .3, shadow_sovereign .2). Xác chỉ dùng một lần kể cả khi thất bại.
  - Đội đầy (3) thì từ chối, không tốn MP. Hạ con quái cuối vẫn có thời gian chờ (`ARISE_GRACE` 4.5 s) để Arise; hết xác thì rút còn 0.8 s.
- `ShadowSystem` (đội hình, recruit/dismiss, chỉ số theo cấp, lên cấp +1 sau mỗi trận thắng, tối đa bằng cấp chủ), `ShadowSoldier` (entity đồng minh, vẽ bằng code), `ShadowAISystem` (đánh quái gần nhất, pháp sư giữ khoảng cách, về đội hình khi hết quái). Vai trò Tank / Damage Dealer / Assassin / Mage, hạng soldier/elite/knight/marshal (`shadowData.js`).
- Quái (`EnemyAISystem`) nay nhắm mục tiêu gần nhất giữa người chơi và quân bóng; boss (`BossAISystem`) vẫn chỉ nhắm người chơi. Quân bóng đầy máu mỗi trận, gục không mất khỏi đội.
- Save: `SAVE_VERSION = 2`, `MIGRATIONS[1]` thêm `shadows: {army: []}` cho save cũ. `ShadowSystem.toData()/fromData()`.
- UI: dòng trạng thái quân bóng trong HUD, gợi ý "[R] Arise ..." cạnh xác, màn kết quả báo quân bóng lên cấp, màn Nhân vật có mục "Quân bóng (n/3)" và nút Giải tán (bấm hai lần).
- Test: `tests/shadow.test.js` mới, thêm test BattleScene/Inventory/Result trong `tests/flow.test.js` và test migration trong `tests/save.test.js`. Tổng 147 test pass.

## Việc tiếp theo (còn lại của Phase 6)

1. Chơi thử trên trình duyệt thật: cảm giác Arise (tầm 130 px, thời gian xác 7 s, MP 25), cân bằng tỉ lệ, sức mạnh quân bóng (`SHADOW_POWER` 0.7).
2. Kỹ năng riêng cho quân bóng (hiện chỉ có đòn đánh thường), chọn đội hình khi quá 3 quân (hiện phải Giải tán mới thêm được), hồi sinh/hồi phục giữa trận.
3. Hình quân bóng riêng đẹp hơn (hiện vẽ bằng code); hỏi người dùng trước nếu cần ảnh.
4. Cân nhắc boss có tỉ lệ Arise riêng và hiệu ứng Arise đặc biệt (Phase 7 polish).

## Nhật ký phiên

- **2026-12-07 (Phase 4)**: Đọc repo (Phase 1-3 xong, 68 test pass). Thêm ProgressionSystem, InventorySystem, EquipmentSystem, dữ liệu tiến trình và trang bị, màn Nhân vật, EXP/cấp trong HUD, khóa kỹ năng, hiển thị lên cấp/trang bị ở màn kết quả. 86 test pass. Sprite nhân vật không đổi. Chưa chạy được trên trình duyệt thật trong phiên này (môi trường không có trình duyệt), nên phần giao diện mới chỉ được kiểm bằng test với DOM/canvas giả.
- **2026-12-07 (sửa độ nét sprite)**: Người dùng báo nhân vật mờ so với ảnh gốc. Nguyên nhân: sprite cũ chỉ 233x320 (bản thu nhỏ của ảnh gốc), canvas cố định 960x540 bị CSS phóng to, quầng tím shadowBlur 16 làm nhòe viền. Đã tạo lại `player.png` 466x640 từ ảnh gốc (cùng hình, cùng vùng cắt), canvas theo độ phân giải thật, quầng sáng sprite giảm còn blur 6. Kích thước vẽ trong game (78px) chưa đổi; nếu vẫn thấy nhỏ/mờ, thử tăng `PLAYER_SPRITE.height`.
- **2026-12-07 (Phase 5)**: Thêm SaveSystem (version, kiểm tra lỗi, sao lưu save hỏng), toData/fromData cho 4 hệ thống, Game.getState/applyState/newGame/save, tự lưu sau trận và sau thao tác ở màn Nhân vật, menu Tiếp tục / Bắt đầu mới / Xóa tiến trình (xác nhận hai lần). 103 test pass, smoke test Game thật với localStorage giả pass. Chưa thử trên trình duyệt thật. Việc kế tiếp: Phase 6 Shadow Army (xem mục trên).
- **2026-12-08 (Phase 6: Arise)**: Người dùng yêu cầu "thêm skill arise cho Sung Jin-Woo". Thêm kỹ năng Arise (R), xác bóng, ShadowSystem/ShadowSoldier/ShadowAISystem/shadowData, quái nhắm cả quân bóng, save v2 + migration, mục Quân bóng ở màn Nhân vật, HUD/kết quả. 147 test pass. Sprite nhân vật không đổi. Chưa thử trên trình duyệt thật. Việc kế tiếp: xem mục "Việc tiếp theo (còn lại của Phase 6)".
