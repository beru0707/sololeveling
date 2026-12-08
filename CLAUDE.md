# CLAUDE.md - Shadow Tower: Rise of the Monarch

File này là bộ nhớ giữa các phiên làm việc. **Đầu mỗi phiên: đọc file này trước. Cuối mỗi phiên (hoặc khi sắp hết limit): cập nhật mục "Nhật ký phiên" và "Việc tiếp theo".**

## Tổng quan

Game 2D Action RPG leo tháp lấy cảm hứng từ Solo Leveling. HTML5 Canvas + JavaScript ES Modules thuần, không framework, không thư viện ngoài. Chạy thẳng trên trình duyệt, triển khai được trên GitHub Pages / Netlify.

- Giao diện chữ: **tiếng Việt**.
- Điều khiển (bàn phím, ưu tiên desktop): WASD/mũi tên di chuyển, Space né, J đánh thường, K/L/U/I kỹ năng, R Arise (thu phục xác quái), Esc thoát trận, C mở màn Nhân vật, V mở Kho quân bóng, T mở Thử thách (ở tháp).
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
  scenes/    MenuScene, TowerScene, BattleScene, ResultScene, InventoryScene (màn Nhân vật),
             ShadowScene (Kho quân bóng), ChallengeScene (Thử thách), ModeBattleScene (kế thừa BattleScene)
  entities/  Entity, Player, Monster, Boss, ShadowSoldier
  systems/   CombatSystem, SkillSystem, EnemyAISystem, BossAISystem, EffectSystem,
             TowerSystem, ProgressionSystem, InventorySystem, EquipmentSystem, SaveSystem,
             ShadowSystem, ShadowAISystem, ExpeditionSystem, ModeSystem
  data/      playerData, monsterData, bossData, skillData, towerData,
             progressionData, equipmentData, shadowData, modeData, assetManifest
  ui/        HUD, HealthBar, SkillBar, Arena (sàn đấu), telegraph, groundGlow (canvas)
  utils/     MathUtils, RandomUtils, CollisionUtils
tests/       *.test.js (node:test)
css/         style.css, game-ui.css
```

Trạng thái dùng chung nằm trên `Game`: `tower` (TowerSystem), `progression` (ProgressionSystem), `inventory` (InventorySystem), `equipment` (EquipmentSystem), `shadows` (ShadowSystem), `expedition` (ExpeditionSystem), `modes` (ModeSystem), `saves` (SaveSystem). Scene nhận `game`, không dùng biến global. Đổi trạng thái qua `game.applyState()`, lưu qua `game.save()`; scene luôn đọc `game.progression...` tại thời điểm dùng (đừng giữ tham chiếu lâu dài vì `applyState` thay object mới).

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
| 6 | Shadow Army | **Gần xong: Arise, 7 cấp bậc, kho/đội hình, sách EXP, trang bị, viễn chinh (cần chơi thử trên trình duyệt)** |
| 6b | Tiến hóa, đặt tên, hai đội hình, 3 chế độ thử thách | **Xong (cần chơi thử và cân bằng)** |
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

- `SaveSystem` (`src/systems/SaveSystem.js`): localStorage khóa `shadow-tower-save`, `SAVE_VERSION = 1`. `save(state)`, `load()`, `hasSave()`. Không bao giờ ném lỗi ra ngoài.
  - `load()` trả `{ok:true, state}` hoặc `{ok:false, reason}` với reason là `empty | corrupt | version | unavailable`.
  - Save hỏng (JSON lỗi, sai cấu trúc) được chép sang `shadow-tower-save.corrupt`. Save từ phiên bản mới hơn bị từ chối nhưng không bị ghi đè.
  - Đổi định dạng sau này: tăng `SAVE_VERSION`, thêm `MIGRATIONS[n]` (n -> n+1).
- `toData()` / `static fromData()` có trong ProgressionSystem, TowerSystem, InventorySystem, EquipmentSystem. `fromData` làm sạch giá trị sai (số âm, id lạ, trang bị chưa sở hữu, tầng ngoài phạm vi, EXP >= ngưỡng lên cấp) thay vì làm hỏng game; chỉ ném lỗi khi cả phần dữ liệu không phải object.
- `Game`: `getState()`, `applyState()`, `save()`.
- Tự lưu: cuối mỗi trận (`BattleScene.finish`) và sau mỗi thao tác ở màn Nhân vật (cộng điểm, mở kỹ năng, mặc/tháo). Thoát trận bằng Esc không lưu (không có thưởng).
- Menu: chỉ **một tiến trình duy nhất** (người dùng yêu cầu 2026-12-08). Một nút Bắt đầu / Tiếp tục; không có chức năng xóa hay tạo mới, đừng thêm lại. Save hỏng: báo lỗi, vẫn chơi được (giữ bản `.corrupt`). Save từ bản mới hơn: khóa nút để không ghi đè.
- Test mới: `tests/save.test.js` (17 test: roundtrip, JSON thuần, hỏng, sai version, làm sạch giá trị, storage lỗi/không có, menu). Tổng 103 test pass.
- Đã chạy thử `Game` thật với canvas/localStorage giả: lưu -> bắt đầu mới -> tải lại cho đúng cấp và trang bị.
- Chưa có: nút lưu thủ công (hiện chỉ tự lưu), xuất/nhập file save, nhiều ô lưu.

## Lưu ý cân bằng (chưa kiểm chứng bằng chơi thật)

- Ước tính đánh sạch tầng 1..10 một lần: lên khoảng cấp 12, dư nhiều điểm kỹ năng (cần tổng cộng 3).
- Quái tăng HP x1.12 và ATK x1.08 mỗi tầng; chưa biết người chơi có theo kịp không. Cần chơi thử các tầng 5, 8, 10 rồi chỉnh `progressionData.js`, `equipmentData.js`, `monsterData.js`.
- Trang bị tầng chỉ nhận ở lần thắng đầu; chưa có chỗ bán/vàng chưa có công dụng.

## Phase 6: Arise, quân bóng, kho, cấp bậc, viễn chinh (đã làm)

- Kỹ năng **Arise** (phím R, 25 MP, hồi 1.5 s, mở khóa bằng **2 điểm kỹ năng**: sửa ở `SKILL_UNLOCK_COST` trong `progressionData.js`).
  - Quái thường **và boss** gục để lại "xác bóng" tím (7 s, boss 12 s: `corpseLife` trong `SHADOW_SOURCES`); quái do boss triệu hồi không để lại xác.
  - Đứng trong 130 px của xác và bấm R: tung xúc xắc theo `ariseChance` của từng loại (`shadowData.js`). Xác chỉ dùng một lần kể cả khi thất bại. Kho đầy thì từ chối, không tốn MP.
  - Hạ con quái cuối vẫn có thời gian chờ (`ARISE_GRACE` 4.5 s) để Arise.
- **7 cấp bậc** (`SHADOW_RANKS`, thấp -> cao): Thường, Tinh anh, Hiệp sĩ, Hiệp sĩ tinh anh, Tướng, Nguyên soái, Đại nguyên soái. Cấp bậc lấy từ loại quái nguồn: goblin Thường, sói Tinh anh, bộ xương Hiệp sĩ, orc Hiệp sĩ tinh anh, hiệp sĩ bóng Tướng, **boss Gruum (tầng 5) Nguyên soái, boss Veyrath (tầng 10) Đại nguyên soái**. Hệ số chỉ số tăng dần theo bậc.
- **Đặc quyền Nguyên soái / Đại nguyên soái** (cờ trong `SHADOW_RANKS`, không có điều kiện riêng trong code): `canEquip` (mang trang bị), `canUseBooks` (sách EXP), `levelCapBonus` (+2 / +4 cấp trên cấp chủ nhân), `commandSize` (chỉ huy viễn chinh, dẫn 3 / 5 quân).
  - Sách EXP (`SHADOW_EXP_BOOKS`: nhỏ 80, vừa 250, lớn 800 EXP) nhận mỗi lần thắng tầng theo `bookReward` trong `towerData.js` và từ viễn chinh. Không tốn sách khi bị từ chối (sai bậc / hết / đã trần).
  - Trang bị: dùng chung túi đồ với nhân vật chính; một món chỉ một chủ (người chơi hoặc một quân bóng). Lưu trong `record.gear`. `reconcileGear` làm sạch khi tải save (người chơi được ưu tiên).
  - **Viễn chinh** (`ExpeditionSystem`, `EXPEDITION` trong `shadowData.js`): chọn chỉ huy + quân đi cùng + tầng đã vượt; chạy theo giờ thật (60 s + 20 s/tầng, kể cả khi đóng game); xong thì "Nhận thưởng". Tỉ lệ thắng = 0.1 + 0.55 x (sức mạnh quân / sức mạnh yêu cầu của tầng), kẹp 5%..95%. Thắng: vàng (60% thưởng tầng) cho người chơi, EXP (80%) cho mọi quân tham gia, sách EXP; thua: không thưởng, quân vẫn về. Nhân vật chính không nhận EXP. Quân đi viễn chinh bị khóa (rời đội hình, không giải tán được) và tự trở lại đội hình khi về.
- **Kho và đội hình**: kho tối đa 30 (`MAX_SHADOW_STORAGE`), đội hình theo `SQUAD_RULES` (xem Phase 6b). Quân mới vào kho và tự vào đội nếu còn chỗ. Sau trận thắng chỉ quân trong đội lên 1 cấp (không vượt cấp chủ nhân).
- Hệ thống: `ShadowSystem` (kho, đội, EXP, sách, trang bị, chỉ số), `ExpeditionSystem`, `ShadowSoldier` (vẽ vòng/vương miện theo bậc), `ShadowAISystem`. Quái nhắm mục tiêu gần nhất giữa người chơi và quân bóng; boss chỉ nhắm người chơi.
- Save: `SAVE_VERSION = 3`. `MIGRATIONS[1]` thêm `shadows` rỗng; `MIGRATIONS[2]` thêm squad (quân cũ vào đội), books, expedition. ShadowSystem giữ id đã lưu để viễn chinh còn tham chiếu đúng.
- UI: `ShadowScene` (phím V hoặc nút "Quân bóng" ở tháp / màn Nhân vật): kho sắp theo bậc, chi tiết, vào/rút đội, giải tán (bấm hai lần), trang bị, sách EXP, viễn chinh có đồng hồ đếm. HUD hiện quân bóng còn sống / đội / kho. Màn kết quả hiện sách EXP nhận được.
- Test: `tests/shadow.test.js`, phần cuối `tests/flow.test.js` (bậc, Arise boss, kho/đội, sách, trang bị, viễn chinh, save v3, ShadowScene), `tests/save.test.js`. Tổng 173 test pass. Smoke test Game thật với storage giả: xuất quân -> lưu -> tải lại vẫn đang viễn chinh.

## Phase 6b: tiến hóa, đội hình, chế độ thử thách (đã làm)

Quyết định của người dùng (2026-12-08): làm chế độ phụ + hoàn thiện quân bóng trước; roguelike làm **thành chế độ riêng** (sau); giữ 7 bậc, chỉ một số lính đặc biệt tiến hóa bằng vật phẩm (Hiệp sĩ tinh anh -> Tướng, Tướng -> Nguyên soái); giới hạn đội hình như dưới.

- `SQUAD_RULES` (`shadowData.js`): "Đội thường" (tháp 10 tầng) tối đa 2 quân Tướng trở lên + 5 lính; "Đại quân" (3 chế độ khó) tối đa 2 Đại nguyên soái, 2 Nguyên soái, 3 Tướng, 10 lính. Ô mở dần theo cấp (`unlockLevels`, mốc cấp do Claude chọn).
- Tiến hóa (`EVOLUTIONS`, `EVOLUTION_ITEMS`): chỉ quân có `canEvolve` (Orc, Hiệp sĩ bóng). Ấn chỉ rơi từ chế độ thử thách. Bậc mới lưu ở `record.rank`.
- Đặt tên: `ShadowSystem.rename`, `cleanName` bỏ ký tự HTML (tên được chèn vào innerHTML). `InputManager` bỏ qua phím gõ trong ô INPUT.
- Chế độ (`modeData.js`, `ModeSystem`): Tháp Vô Tận (mở sau tầng 5), Săn Boss 4 boss (tầng 5), Đấu Trường sinh tồn 120 s (tầng 3). Bảng xếp hạng và danh hiệu chỉ lưu trên máy. Thưởng hạ quái và chỉ số xác bóng không vượt mức tầng 10.
- Cơ chế boss mới là dữ liệu trong `bossData.js`: `dodgeChance`, chiêu `shield`, `hazard`. Ba boss mới chưa Arise được.
- `SAVE_VERSION = 4`; `MIGRATIONS[3]` đổi `squad` thành `squads {normal, large}`, thêm `items`, `modes`.
- Vẽ trận: quân bóng vẽ trước, người chơi và địch vẽ sau.
- Test: `tests/modes.test.js`. Tổng 194 test pass.

## Việc tiếp theo

1. Chơi thử bằng tay và cân bằng: đại quân 17 lính có thể làm 3 chế độ quá dễ; độ khó 3 boss mới, mốc mở ô, tỉ lệ rơi ấn; công thức viễn chinh, sách EXP.
2. Chế độ roguelike riêng (phước lành: Huyết Ma, Sét Bóng Tối, Bóng Ma Tốc Độ; phòng boss ẩn / kho báu / tế đàn).
3. Chưa được chọn làm: ấn thạch kỹ năng (lửa/băng cho Chém, biến thể Lướt), hiệu ứng bộ trang bị (Orc Warlord, Bóng Tối).
4. Kỹ năng riêng cho quân bóng; hình quân bóng/boss đẹp hơn (hỏi người dùng trước nếu cần ảnh). Vàng chưa có chỗ tiêu.

## Nhật ký phiên

- **2026-12-07 (Phase 4)**: Đọc repo (Phase 1-3 xong, 68 test pass). Thêm ProgressionSystem, InventorySystem, EquipmentSystem, dữ liệu tiến trình và trang bị, màn Nhân vật, EXP/cấp trong HUD, khóa kỹ năng, hiển thị lên cấp/trang bị ở màn kết quả. 86 test pass. Sprite nhân vật không đổi. Chưa chạy được trên trình duyệt thật trong phiên này (môi trường không có trình duyệt), nên phần giao diện mới chỉ được kiểm bằng test với DOM/canvas giả.
- **2026-12-07 (sửa độ nét sprite)**: Người dùng báo nhân vật mờ so với ảnh gốc. Nguyên nhân: sprite cũ chỉ 233x320 (bản thu nhỏ của ảnh gốc), canvas cố định 960x540 bị CSS phóng to, quầng tím shadowBlur 16 làm nhòe viền. Đã tạo lại `player.png` 466x640 từ ảnh gốc (cùng hình, cùng vùng cắt), canvas theo độ phân giải thật, quầng sáng sprite giảm còn blur 6. Kích thước vẽ trong game (78px) chưa đổi; nếu vẫn thấy nhỏ/mờ, thử tăng `PLAYER_SPRITE.height`.
- **2026-12-07 (Phase 5)**: Thêm SaveSystem (version, kiểm tra lỗi, sao lưu save hỏng), toData/fromData cho 4 hệ thống, Game.getState/applyState/newGame/save, tự lưu sau trận và sau thao tác ở màn Nhân vật, menu Tiếp tục / Bắt đầu mới / Xóa tiến trình (xác nhận hai lần). 103 test pass, smoke test Game thật với localStorage giả pass. Chưa thử trên trình duyệt thật. Việc kế tiếp: Phase 6 Shadow Army (xem mục trên).
- **2026-12-08 (Phase 6: Arise)**: Người dùng yêu cầu "thêm skill arise cho Sung Jin-Woo". Thêm kỹ năng Arise (R), xác bóng, ShadowSystem/ShadowSoldier/ShadowAISystem/shadowData, quái nhắm cả quân bóng, save v2 + migration, mục Quân bóng ở màn Nhân vật, HUD/kết quả. 147 test pass. Sprite nhân vật không đổi. Chưa thử trên trình duyệt thật. Việc kế tiếp: xem mục "Việc tiếp theo (còn lại của Phase 6)".
- **2026-12-08 (Phase 6: kho, cấp bậc, viễn chinh)**: Người dùng yêu cầu boss Arise được, 7 cấp bậc (Thường -> Đại nguyên soái), đặc quyền Nguyên soái trở lên (sách EXP, trang bị, quản lý quân đi hầm ngục không cần nhân vật), kho lính hợp lý. Làm: SHADOW_RANKS 7 bậc + đặc quyền theo dữ liệu, kho 30 / đội 3, sách EXP, trang bị quân bóng, ExpeditionSystem, ShadowScene, save v3 + migration. 173 test pass. Sprite nhân vật không đổi. Chưa thử trên trình duyệt thật.
- **2026-12-08 (làm đẹp giao diện)**: Theo bản góp ý của người dùng. Menu 2 cột (nhân vật gốc trước cổng bóng, bụi mana, nút chính theo save, dải phím ở chân); Tháp có tên và trạng thái từng tầng, thẻ chi tiết chia khối, thanh trạng thái có báo điểm chưa dùng; sàn đấu mới (`ui/Arena.js`), vệt sáng dưới chân, cảnh báo đòn có viền xung (đổi vàng khi >= 75% tiến độ), HUD bo góc + chỉ báo né, thanh kỹ năng có biểu tượng theo `effect.type`; màn Nhân vật và Kết quả bố cục lại. Không đổi chỉ số hay logic chiến đấu, không đổi sprite. 173 test pass, đã chụp kiểm tra bằng Chromium headless ở 960x540 và 1280x720; chưa chơi thử bằng tay. Còn lại: quái vẫn là hình tròn (cần hình riêng), lớp UI HTML chưa tự phóng theo cửa sổ lớn.
- **2026-12-08 (một tiến trình)**: Người dùng yêu cầu bỏ xóa / tạo tiến trình mới. Gỡ hai nút ở menu, `Game.newGame()` và `SaveSystem.clear()`; sửa test tương ứng.
- **2026-12-08 (tiến hóa + chế độ thử thách)**: Làm Phase 6b (xem mục trên). 194 test pass; chụp kiểm tra bằng Chromium headless, không có lỗi console; chưa chơi thử bằng tay. Sprite nhân vật không đổi. Roguelike để đợt sau.
