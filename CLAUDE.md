# CLAUDE.md - Shadow Tower: Rise of the Monarch

File này là bộ nhớ giữa các phiên làm việc. **Đầu mỗi phiên: đọc file này trước. Cuối mỗi phiên (hoặc khi sắp hết limit): cập nhật mục "Nhật ký phiên" và "Việc tiếp theo".**

## Tổng quan

Game 2D Action RPG leo tháp lấy cảm hứng từ Solo Leveling. HTML5 Canvas + JavaScript ES Modules thuần, không framework, không thư viện ngoài. Chạy thẳng trên trình duyệt, triển khai được trên GitHub Pages / Netlify.

- Giao diện chữ: **tiếng Việt**.
- Điều khiển (bàn phím, ưu tiên desktop): WASD/mũi tên di chuyển, Space né, J đánh thường, K/L/U/I kỹ năng, R Arise (thu phục xác quái), Q bật trích xuất tăng cường (tốn Đá Bóng Tối, cho lần Arise kế), Esc thoát trận, C mở màn Nhân vật, V mở Kho quân bóng, T mở Thử thách (ở tháp).
- Chạy thử: `npm run dev` (http://localhost:8080). Test: `npm test` (node --test, không cần cài gói nào).

## Quy tắc bất di bất dịch

1. **Giữ nguyên đồ họa gốc của nhân vật** (Sung Jin-Woo chibi, ảnh gốc 2048x2048 do người dùng cung cấp): không vẽ lại, đổi kiểu hay thay bằng hình khác. `assets/sprites/player.png` là bản cắt (x 351..1841, toàn chiều cao) của ảnh gốc, thu nhỏ còn 466x640 bằng alpha nhân sẵn để không viền trắng; tỉ lệ 233:320 nên `PLAYER_SPRITE.anchorX` vẫn đúng. Nếu cần đổi độ phân giải, làm lại từ ảnh gốc, giữ đúng vùng cắt và tỉ lệ. Trang bị chỉ đổi chỉ số, không đổi hình nhân vật.
   - **Hai ảnh người dùng cung cấp (2026-12-08)**: ảnh đơn 2048x2048 và bảng sprite 4x4 (4096x4096, 16 khung đi bộ, cùng nhân vật). `assets/sprites/player.png` nay là 745x1024 (cùng vùng cắt x 351..1841, tỉ lệ 233:320) dùng cho menu, màn Nhân vật và dự phòng; `assets/sprites/player_walk.png` là bảng 4x4 khung 366x480 đã cắt chung một hộp (bàn chân thẳng hàng, alpha nhân sẵn). Thông số animation ở `PLAYER_WALK` trong `assetManifest.js` (fps 16, khung đứng yên `idleFrame` 4, `height` 81, `anchorX` 0.378). Bảng chỉ có một hướng nhìn nên lật ngang khi quay trái. **Đứng yên dùng ảnh đơn `player.png` (người dùng yêu cầu)**, chỉ khi di chuyển / né / lướt mới phát bảng đi bộ; `idleFrame` chỉ là dự phòng khi thiếu ảnh đơn.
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
  scenes/    MenuScene, HubScene (Sảnh Quân Vương), TowerScene, BattleScene, ResultScene, InventoryScene (màn Nhân vật),
             ShadowScene (Kho quân bóng), ChallengeScene (Thử thách), ModeBattleScene (kế thừa BattleScene)
  entities/  Entity, Player, Monster, Boss, ShadowSoldier, TrainingDummy
  systems/   CombatSystem, SkillSystem, EnemyAISystem, BossAISystem, EffectSystem,
             TowerSystem, ProgressionSystem, InventorySystem, EquipmentSystem, SaveSystem,
             ShadowSystem, ShadowAISystem, ExpeditionSystem, ModeSystem, HubSystem, ForgeSystem, QuestSystem
  data/      playerData, monsterData, bossData, skillData, towerData,
             progressionData, equipmentData, shadowData, hubData, forgeData, ascensionData, questData, assetManifest
  ui/        HUD, HealthBar, SkillBar, Arena (sàn đấu), HubArt (vẽ Sảnh), telegraph (canvas)
  utils/     MathUtils, RandomUtils, CollisionUtils
tests/       *.test.js (node:test)
css/         style.css, game-ui.css
```

Trạng thái dùng chung nằm trên `Game`: `tower` (TowerSystem), `progression` (ProgressionSystem), `inventory` (InventorySystem), `equipment` (EquipmentSystem), `shadows` (ShadowSystem), `expedition` (ExpeditionSystem), `modes` (ModeSystem), `quests` (QuestSystem), `saves` (SaveSystem). Scene nhận `game`, không dùng biến global. Đổi trạng thái qua `game.applyState()`, lưu qua `game.save()`; scene luôn đọc `game.progression...` tại thời điểm dùng (đừng giữ tham chiếu lâu dài vì `applyState` thay object mới).

Luồng: Menu -> Sảnh (HubScene) -> Tháp / Nhân vật / Quân bóng / Thử thách; Tháp (chọn tầng) -> Battle -> Result -> Tháp; Esc ở Tháp về Sảnh, Esc ở Sảnh về Menu. Màn mở từ Sảnh nhận `{ from: 'hub' }` và thoát về Sảnh (`navParams()` / `back()`), mở từ Tháp thì thoát về Tháp.

`BattleScene.enter` tạo `Player` bằng `progression.getCombatStats(equipment.getBonus())`. `BattleScene.finish` gọi `tower.resolveBattle` rồi `progression.applyRewards` (kết quả lên cấp nằm ở `summary.levelUp`) và `inventory.add` cho trang bị mới.

## Tiến độ theo phase

| Phase | Nội dung | Trạng thái |
|---|---|---|
| 1 | Core engine (GameLoop, Input, SceneManager, di chuyển) | Xong |
| 2 | Combat (đánh, AI quái, sát thương, kỹ năng) | Xong |
| 3 | Tháp 100 tầng, cứ 5 tầng một boss, phần thưởng | Xong (cần cân bằng) |
| 4 | Progression: EXP, cấp, chỉ số, túi đồ, trang bị | **Xong (cần chơi thử trên trình duyệt)** |
| 5 | Save system (Save/Load/Continue/Reset, version) | **Xong (cần thử trên trình duyệt thật)** |
| 6 | Shadow Army | **Gần xong: Arise, 7 cấp bậc, kho/đội hình, sách EXP, trang bị, viễn chinh (cần chơi thử trên trình duyệt)** |
| 6b | Tiến hóa, đặt tên, hai đội hình, 3 chế độ thử thách | **Xong (cần chơi thử và cân bằng)** |
| 7 | Polish (animation, âm thanh, VFX, hiệu năng) | Chưa làm |
| Thiết kế GĐ1 | Sảnh Quân Vương (HubScene) theo tài liệu thiết kế | **Xong (cần chơi thử trên trình duyệt thật)** |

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
  - Đứng trong 130 px của xác và bấm R: tung xúc xắc theo `ariseChance` của từng loại (`shadowData.js`). Quái thường: một lần thử, thất bại là mất xác. **Boss: tối đa 3 lần thử** (`ariseAttempts`) trên cùng một xác; mỗi lần thất bại xác được giữ và làm mới thời gian, lần sau cộng thêm `attemptBonus` (+10%) vào tỉ lệ; mỗi lần thử đều tốn MP. Hết 3 lần mới mất xác. Kho đầy thì từ chối, không tốn MP.
  - Tỉ lệ boss (lần 1/2/3): Gruum 35/45/55% (tổng thất bại 16%), Veyrath 25/35/45% (tổng thất bại 27%).
  - **Mỗi boss chỉ thu phục một lần** (cờ `unique` trong `SHADOW_SOURCES`; `ShadowSystem.claimed`, `isAvailable`): đã thu phục thì lần gặp sau boss gục không để lại xác (hiện "Đã thu phục trước đó"), kể cả khi quân đó đã bị giải tán. Danh sách `claimed` nằm trong save; save cũ tự ghi nhận từ quân boss đang có.
  - Hạ con quái cuối vẫn có thời gian chờ (`ARISE_GRACE` 4.5 s) để Arise.
  - **Chờ Arise boss (2026-12-13)**: boss gục mà còn lượt thử (xác `ariseAttempts` > 1, chưa thu phục) thì trận **không** sang màn kết quả: `BattleScene.holdingForBossArise()` giữ trạng thái thắng và xác boss không tự tan (`isHeldCorpse`), chỉ kết thúc khi thu phục thành công hoặc dùng hết 3 lần thử. Chỉ chờ khi đã mở Arise và kho còn chỗ (`canAriseNow`). Enter hoặc Esc lúc đang chờ = bỏ qua, vẫn nhận thưởng (Esc ngoài lúc chờ vẫn là bỏ tầng). Dòng phụ dưới "CHIẾN THẮNG" báo lần thử hiện tại (`ariseWaitMessage`). `ModeBattleScene` dùng chung cơ chế này.
- **7 cấp bậc** (`SHADOW_RANKS`, thấp -> cao): Thường, Tinh anh, Hiệp sĩ, Hiệp sĩ tinh anh, Tướng, Nguyên soái, Đại nguyên soái. Quái thường cho bậc cố định: goblin Thường, sói và bộ xương Tinh anh, orc Hiệp sĩ, hiệp sĩ bóng Hiệp sĩ tinh anh. **Bậc hiếm (Tướng, Nguyên soái, Đại nguyên soái) chỉ rơi từ Arise boss**, bậc được tung ngẫu nhiên khi thành công theo `rankRoll` (trọng số): Gruum tầng 5 = Tướng 65 / Nguyên soái 30 / Đại nguyên soái 5; Veyrath tầng 10 = Tướng 30 / Nguyên soái 45 / Đại nguyên soái 25. Bậc nằm trong `record.rank` (lưu theo từng quân); hệ số chỉ số tăng dần theo bậc.
- **Đặc quyền Nguyên soái / Đại nguyên soái** (cờ trong `SHADOW_RANKS`, không có điều kiện riêng trong code): `canEquip` (mang trang bị), `canUseBooks` (sách EXP), `levelCapBonus` (+2 / +4 cấp trên cấp chủ nhân), `commandSize` (chỉ huy viễn chinh, dẫn 3 / 5 quân).
  - Sách EXP (`SHADOW_EXP_BOOKS`: nhỏ 80, vừa 250, lớn 800 EXP) nhận mỗi lần thắng tầng theo `bookReward` trong `towerData.js` và từ viễn chinh. Không tốn sách khi bị từ chối (sai bậc / hết / đã trần).
  - Trang bị: dùng chung túi đồ với nhân vật chính; một món chỉ một chủ (người chơi hoặc một quân bóng). Lưu trong `record.gear`. `reconcileGear` làm sạch khi tải save (người chơi được ưu tiên).
  - **Viễn chinh** (`ExpeditionSystem`, `EXPEDITION` trong `shadowData.js`): chọn chỉ huy + quân đi cùng + tầng đã vượt; chạy theo giờ thật (60 s + 20 s/tầng, kể cả khi đóng game); xong thì "Nhận thưởng". Tỉ lệ thắng = 0.1 + 0.55 x (sức mạnh quân / sức mạnh yêu cầu của tầng), kẹp 5%..95%. Thắng: vàng (60% thưởng tầng) cho người chơi, EXP (80%) cho mọi quân tham gia, sách EXP; thua: không thưởng, quân vẫn về. Nhân vật chính không nhận EXP. Quân đi viễn chinh bị khóa (rời đội hình, không giải tán được) và tự trở lại đội hình khi về.
- **Quân bóng gục và Arise thế chỗ** (mọi chế độ, cờ `survivesDeath` trong `SHADOW_RANKS`): lính bậc thấp gục trong trận bị loại khỏi kho vĩnh viễn (`ShadowSystem.handleDeath`); Tướng / Nguyên soái / Đại nguyên soái gục vẫn ở trong kho và trở lại đội hình ở trận sau. Khi Arise: quân mới tự vào đội nếu còn ô; hết ô mà có quân bậc cao đã gục cùng nhóm cấp bậc thì thế chỗ (`addToSquadReplacing`, quân cũ rời đội nhưng còn trong kho); đội đầy thì cất vào kho; kho đầy thì báo "Kho quân bóng đã đầy, không thể Arise" và không tốn MP. `BattleScene.fallen` giữ id quân bậc cao đã gục trong trận. Quân bậc cao gục hiện chưa có đồng hồ hồi phục riêng: chỉ về lại đầy máu ở trận sau.
- **Kho và đội hình**: kho tối đa 30 (`MAX_SHADOW_STORAGE`), đội hình theo `SQUAD_RULES` (xem Phase 6b). Quân mới vào kho và tự vào đội nếu còn chỗ. Sau trận thắng chỉ quân trong đội lên 1 cấp (không vượt cấp chủ nhân).
- Hệ thống: `ShadowSystem` (kho, đội, EXP, sách, trang bị, chỉ số), `ExpeditionSystem`, `ShadowSoldier` (vẽ vòng/vương miện theo bậc), `ShadowAISystem`. Quái nhắm mục tiêu gần nhất giữa người chơi và quân bóng; boss chỉ nhắm người chơi.
- Save: `SAVE_VERSION = 5`. `MIGRATIONS[1]` thêm `shadows` rỗng; `[2]` thêm squad (quân cũ vào đội), books, expedition; `[3]` ghi `rank` cho quân cũ theo bảng bậc cũ (Gruum Nguyên soái, Veyrath Đại nguyên soái, hiệp sĩ bóng Tướng). ShadowSystem giữ id đã lưu để viễn chinh còn tham chiếu đúng.
- UI: `ShadowScene` (phím V hoặc nút "Quân bóng" ở tháp / màn Nhân vật): kho sắp theo bậc, chi tiết, vào/rút đội, giải tán (bấm hai lần), trang bị, sách EXP, viễn chinh có đồng hồ đếm. HUD hiện quân bóng còn sống / đội / kho. Màn kết quả hiện sách EXP nhận được.
- Test: `tests/shadow.test.js`, phần cuối `tests/flow.test.js` (bậc, Arise boss, kho/đội, sách, trang bị, viễn chinh, save v3, ShadowScene), `tests/save.test.js`. Tổng 181 test pass. Smoke test Game thật với storage giả: xuất quân -> lưu -> tải lại vẫn đang viễn chinh.

## Phase 6b: tiến hóa, đội hình, chế độ thử thách (đã làm)

Quyết định của người dùng (2026-12-08): làm chế độ phụ + hoàn thiện quân bóng trước; roguelike làm **thành chế độ riêng** (sau); giữ 7 bậc, chỉ một số lính đặc biệt tiến hóa bằng vật phẩm (Hiệp sĩ tinh anh -> Tướng, Tướng -> Nguyên soái); giới hạn đội hình như dưới.

- `SQUAD_RULES` (`shadowData.js`): "Đội quân bóng" (mặc định, mọi nơi) tối đa 2 quân Tướng trở lên + 5 lính; đội sức chứa đại quân (chỉ Tháp Vô Tận, xem nhật ký 2026-12-09) tối đa 2 Đại nguyên soái, 2 Nguyên soái, 3 Tướng, 10 lính. Ô mở dần theo cấp (`unlockLevels`, mốc cấp do Claude chọn).
- Tiến hóa (`EVOLUTIONS`, `EVOLUTION_ITEMS`): chỉ quân có `canEvolve` (hiện chỉ Hiệp sĩ bóng, bậc Hiệp sĩ tinh anh; Orc là bậc Hiệp sĩ nên chưa có bước tiến hóa, cần quyết định nếu muốn thêm). Ấn chỉ rơi từ chế độ thử thách. Bậc mới lưu ở `record.rank`.
- Đặt tên: `ShadowSystem.rename`, `cleanName` bỏ ký tự HTML (tên được chèn vào innerHTML). `InputManager` bỏ qua phím gõ trong ô INPUT.
- Chế độ (`modeData.js`, `ModeSystem`): Tháp Vô Tận (mở sau tầng 5), Săn Boss 4 boss (tầng 5), Đấu Trường sinh tồn 120 s (tầng 3). Bảng xếp hạng và danh hiệu chỉ lưu trên máy. Thưởng hạ quái và chỉ số xác bóng không vượt mức tầng 10.
- Cơ chế boss mới là dữ liệu trong `bossData.js`: `dodgeChance`, chiêu `shield`, `hazard`. Ba boss mới chưa Arise được.
- `SAVE_VERSION = 5`; `MIGRATIONS[4]` đổi `squad` thành `squads {normal, large}`, thêm `items`, `modes`.
- Vẽ trận: quân bóng vẽ trước, người chơi và địch vẽ sau.
- Test: `tests/modes.test.js`. Tổng 194 test pass.

## Giai đoạn 1 của tài liệu thiết kế: Sảnh Quân Vương (đã làm)

- `HubScene` (`src/scenes/HubScene.js`) là màn sau Menu. Toàn bộ vẽ bằng canvas; các bảng quản lý vẫn là scene HTML cũ. Dữ liệu ở `src/data/hubData.js` (`HUB`, `HUB_ZONES`, `TRAINING`), logic thuần ở `src/systems/HubSystem.js` (có test), hình vẽ ở `src/ui/HubArt.js`.
- Bản đồ rộng `worldScale` = 2 lần khung hình (tối thiểu 1920), camera trượt mượt và bị chặn ở hai đầu. Tọa độ ngang công trình là **tỉ lệ** theo chiều rộng bản đồ nên giãn theo cửa sổ; tọa độ dọc là pixel. Nhân vật đi trong dải `HUB.floor` (y 338..506). Nền cuộn chậm hơn (0.55) dùng `battle.jpg` lật gương nối tiếp. Chưa có ảnh riêng cho Sảnh và các công trình (vẽ bằng code); nếu người dùng gửi ảnh thì thay `renderHubBackdrop` / các hàm `draw*` trong `HubArt.js`.
- Bốn công trình (`HUB_ZONES`): Bảng Thử Thách (T) -> `challenge`, Doanh Trại Quân Bóng (V) -> `shadows`, Cổng Tháp Bóng Tối (không phím tắt, chỉ F / Enter) -> `tower`, Bệ Rèn & Nhân Vật (C) -> `inventory`. Bước vào vùng elip thì vòng rune sáng + hiện gợi ý, bấm F hoặc Enter để mở. Phím C / V / T mở nhanh ở mọi vị trí. Esc về Menu. Thêm công trình = thêm một mục trong `HUB_ZONES` và một hàm vẽ trong `BUILDINGS` của `HubArt.js`.
- Quay về Sảnh từ một màn thì nhân vật đứng đúng cạnh công trình vừa mở (`SCENE_TO_ZONE`).
- Quân bóng đi theo: tối đa 4 (`HUB.maxFollowers`) lấy từ đội `normal`, chạy theo sau lưng theo hướng nhìn (`followSlot`), tăng tốc khi bị bỏ xa, đồng bộ ngay khi đổi đội hình. HUD Sảnh coi cả đội là còn sống (chỉ vẽ tối đa 4).
- Khu thử chiêu (góc phải, `TRAINING`): 3 hình nhân (`TrainingDummy`: không chết, không bị đẩy lùi, đánh liên tục đều trúng), đứng trong vùng thì MP hồi đầy liên tục, bảng `DpsMeter` hiện DPS (cửa sổ 5 giây), DPS cao nhất, chí mạng cao nhất, tổng. Trong Sảnh dùng được đánh thường và các kỹ năng đã mở; **Arise không dùng** (không có xác bóng).
- Sảnh không có chiến đấu thật nên không ai bị thương; không lưu gì thêm, không đổi save.
- `TowerScene`: nút "Về menu" đổi thành "Về Sảnh", Esc về Sảnh. `InventoryScene` / `ShadowScene` / `ChallengeScene` nhận `{ from }`.
- Test: `tests/hub.test.js` (24 test). Tổng 248 test pass.

## Giai đoạn 2 của tài liệu thiết kế: System Window UI (đã làm)

- **Chọn tầng 2 cột** (`TowerScene`): cột trái có thanh 10 tab vùng (`TOWER_REGIONS`, `regionIndexOf` trong `towerData.js`; Vùng I = tầng 1-10 "Cổng Tháp Bóng Tối", các vùng sau lấy tên từ `ZONES`), nút "Tới tầng mới nhất" (nhảy tới `highestUnlocked` và đổi vùng), danh sách 10 tầng của vùng đang chọn (boss viền đỏ dày + nhãn BOSS, tab vùng chưa mở bị khóa). Cột phải: ô minh họa (`.floor-art`, vẽ bằng CSS từ màu boss / quái đầu tiên, **chưa có ảnh boss thật**; nếu người dùng gửi ảnh thì thay nội dung `.floor-art`), danh sách kẻ địch, thưởng hoàn thành, khung vàng riêng "Phần thưởng đặc biệt" (trang bị nhận ở lần thắng đầu), nút CHIẾN ĐẤU [Enter].
- **Nhân vật dạng Paper Doll** (`InventoryScene.dollHtml`): ảnh nhân vật gốc ở giữa, Mũ + Giáp bên trái, Vũ khí + Phụ kiện bên phải; bấm ô đang mặc để tháo. Rê chuột lên món trong túi: `showDiff` → `EquipmentSystem.previewDiff(itemId)` hiện chênh lệch ATK/DEF/HP/Chí mạng xanh (tăng) / đỏ (giảm) cạnh từng chỉ số (so với món đang ở cùng ô, ô trống tính như 0).
- **Kho quân bóng dạng lưới thẻ** (`ShadowScene.storageHtml`): thẻ viền phát sáng theo màu cấp bậc, huy hiệu vai trò (màu `SHADOW_ROLES`), tên, bậc, cấp, nhãn "Trong đội" / "Viễn chinh". Chức năng cũ (đội, sách, trang bị, đặt tên, tiến hóa, viễn chinh) giữ nguyên.
- CSS dùng chung: thanh cuộn tím mảnh và sương mana ở nền cho `.tower-panel / .status-panel / .result-panel` (cuối `game-ui.css`).
- Chưa làm: ResultScene / ChallengeScene chưa đổi bố cục theo thiết kế mới (chỉ hưởng thanh cuộn / sương chung). Đúng quy tắc một tiến trình, **không** thêm "Xóa tiến trình".
- Test: 249 pass (đổi test tháp theo danh sách theo vùng, thêm test Paper Doll / `previewDiff`, test viễn chinh theo huy hiệu mới). Đã chụp Chromium 1280x720 và 960x540 không lỗi console.

## Giai đoạn 3 của tài liệu thiết kế: Bệ Rèn, Đá Bóng Tối, nhiệm vụ ngày (đã làm)

- **Cường hóa trang bị +1..+15** bằng vàng (vàng đã có chỗ tiêu). Dữ liệu và công thức ở `src/data/forgeData.js` (`FORGE`: `maxLevel` 15, `statPerLevel` 12%/cấp, `baseCost` 60 x `rarityCost` x `costGrowth` 1.45^cấp, `rates` theo cấp đích: +1..+5 chắc chắn, +6 90% ... +15 25%). Thất bại: giữ cấp, mất vàng (không hạ cấp, không vỡ đồ). Hàm thuần `enhancedStats / enhanceCost / enhanceRate`.
- `ForgeSystem.js` (hàm thuần `getEnhanceInfo`, `enhanceItem(itemId, {inventory, progression}, rng)`); cấp lưu trong `InventorySystem.levels` (`getLevel / setLevel / getStats`), nằm trong `toData()` nên **không cần tăng `SAVE_VERSION`** (save cũ thiếu `levels` vẫn tải được, giá trị sai bị kẹp / bỏ). `EquipmentSystem.getBonus / previewDiff` và `ShadowSystem.getGearBonus` dùng `inventory.getStats` (quân bóng cần `shadows.bindInventory(inventory)`, đã gọi ở `Game.applyState` và `SaveSystem.deserialize`; test dựng tay phải tự gọi).
- UI: ở túi đồ màn Nhân vật mỗi món có nút "Cường hóa +N (giá, tỉ lệ)"; tên món hiện `+N`; chỉ số hiển thị là chỉ số đã cường hóa (cả ở Kho quân bóng).
- Giá / tỉ lệ cường hóa chưa cân bằng bằng chơi thật.
- **Đá Bóng Tối** (`ascensionData.js`, `ShadowSystem.stones`, có lưu): nguồn rơi `floorStones` (tầng thường chỉ lần đầu vượt: 1 đá; boss mỗi lần hạ: 3 + tầng/5, lần đầu vượt boss gấp đôi, thua không có) và nhiệm vụ ngày. Hiện ở màn Kho quân bóng, Thử thách, kết quả trận.
- **Thăng bậc quân bóng bằng đá** (`PROMOTIONS`, `ShadowSystem.getPromotion / promote`): Thường -> Tinh anh -> Hiệp sĩ -> Hiệp sĩ tinh anh (lính, 3 / 6 / 12 đá, cần Lv 3 / 6 / 10, tỉ lệ 100 / 100 / 85%) và Tướng -> Nguyên soái -> Đại nguyên soái (40 / 90 đá, Lv 15 / 22, tỉ lệ 60 / 35%). Thất bại hoàn 50% đá (không mất quân, không hạ bậc). **Hiệp sĩ tinh anh -> Tướng vẫn chỉ bằng Ấn Tướng** (giữ quyết định 2026-12-08: bậc Tướng trở lên chỉ từ boss / ấn), nên lính thường không lên Tướng bằng đá. Chỉ số gốc nhân theo hệ số bậc mới; đội hình hết ô cho bậc mới thì quân rời đội. `reachableRanks` quyết định bậc hợp lệ khi tải save. Nút "Thăng bậc" ở chi tiết quân trong `ShadowScene`.
- **Trích xuất bóng sau boss** (`EXTRACTION`, phím Q): vẫn là Arise xác boss (3 lần thử, `unique`) nhưng bấm Q để bật tăng cường: lần Arise kế tốn `boostCost` đá (Gruum 4, Veyrath 6, quái thường 1) và cộng 25% tỉ lệ (kẹp 95%); không đủ đá thì thử thường, không trừ. Cờ tắt sau mỗi lần thử. `BattleScene.extracted` ghi quân thu phục trong trận, màn kết quả hiện "Trích xuất bóng".
- **Tái rèn** (`REFORGE`, `reforgeItem / applyReforge` trong `ForgeSystem`): tốn vàng (150 x hệ số độ hiếm), tung lại các dòng chỉ số phụ (1 dòng Thường / Hiếm, 2 dòng Sử thi / Huyền thoại, 3 dòng Thần thoại; mỗi dòng một chỉ số khác nhau, giá trị theo độ hiếm). Kết quả chỉ áp dụng khi bấm "Giữ kết quả mới"; "Bỏ" thì vàng vẫn mất. Dòng phụ lưu ở `InventorySystem.affixes`, cộng vào `getStats` (nên cả người chơi và quân bóng đều hưởng).
- **Nhiệm vụ ngày** (`questData.js`, `QuestSystem`): mỗi ngày (theo giờ máy, khóa YYYY-MM-DD) rút 4 trong 8 nhiệm vụ theo hạt giống là ngày; tiến độ qua `quests.record(event, n)` (kill, clear, boss, arise, enhance, reforge) gọi ở `BattleScene.finish`, `ModeBattleScene.finish`, `tryArise`, `InventoryScene`. Thưởng: vàng, EXP, đá, sách EXP, nhận ở bảng "Nhiệm vụ ngày" trong `ChallengeScene` (Bảng Thử Thách ở Sảnh). Scene gọi `game.quests?.` nên test dựng tay không cần có `quests`.
- Save: `SAVE_VERSION = 6`; `MIGRATIONS[5]` thêm `quests`. Đá nằm trong `shadows.stones`, dòng phụ trong `inventory.affixes` (save cũ thiếu vẫn tải được, giá trị sai bị kẹp / bỏ).
- Test: `tests/forge.test.js` (6), `tests/ascension.test.js` (17: thăng bậc, tăng cường, đá rơi, tái rèn, nhiệm vụ, save v5 -> v6), tổng 272 pass. Đã chụp Chromium 1280x720 màn Thử thách, Kho quân bóng, Nhân vật (tái rèn) không lỗi console.

## Boss tháp có hình riêng (thử nghiệm 2026-12-13)

- Người dùng gửi 6 ảnh chibi 512x512: bản màu thường cho **boss** và bản tím cho **quân bóng khi Arise**. Đã cắt sát viền (bàn chân nằm sát đáy ảnh) vào `assets/sprites/creatures/`: `bear_boss / ant_boss / knight_boss` và `bear_shadow / ant_shadow / knight_shadow`. Đây là hình người dùng cung cấp: không vẽ lại, không đổi kiểu.
- Khai báo hình ở `CREATURE_SPRITES` (`assetManifest.js`: `src`, `height`, `anchorX`); `ASSET_MANIFEST` tự lấy từ bảng này (khóa `sprite_<id>`). Boss tham chiếu bằng `sprite` (và `glow`) trong `bossData.js`; quân bóng bằng `sprite` trong `SHADOW_SOURCES` (`ShadowSystem.getCombatStats` trả `sprite`). Vẽ ở `ui/creatureSprite.js` (`loadCreatureArt`, `drawCreature`); `Monster` / `Boss` / `ShadowSoldier` nhận thêm tham số `assets` ở constructor, thiếu ảnh hoặc không khai báo `sprite` thì dùng hình tròn / khối bóng cũ. `topExtent` tính theo chiều cao ảnh.
- Ba boss mới (chỉ số và chiêu là bản thử, chưa cân bằng bằng chơi thật): `frost_bear` Gấu Băng Khổng Lồ (tầng 5, chiêu kiểu Gruum + vùng băng ở phase 2), `swarm_king` Vua Kiến Hắc Giáp (tầng 10, kiểu Veyrath, triệu hồi 3 sói), `crimson_knight` Hiệp Sĩ Huyết Giáp (tầng 15, né 25%, lao kiếm ở phase 2). Tên là tên Claude đặt, đổi thoải mái trong `bossData.js`.
- **Đổi boss theo tầng chỉ cần sửa `BOSS_FLOORS` trong `towerData.js`** (`{ 5, 10, 15 }`, ghi đè xoay vòng `BOSS_ROTATION`; tầng 100 vẫn là Vực Chủ). Gruum / Veyrath / Sylas không còn ở tầng 5 / 10 / 15 nhưng vẫn dùng ở Săn Boss, Tháp Vô Tận và có nguồn Arise cũ (`claimed` trong save cũ vẫn hợp lệ). Ba boss mới là boss `unique` (mỗi con thu phục một lần, 3 lần thử, bậc theo `rankRoll`): bear tank, ant sát thủ, knight sát thương.
- **Bảng đi bộ (2026-12-14)**: người dùng gửi 6 bảng 4x4 (16 khung) cho cả 6 hình. Đã cắt chung một hộp theo từng bảng (giữ chuyển động, nhân alpha trước khi thu nhỏ) vào `assets/sprites/creatures/<tên>_walk.png` (khung cao ~360 px). Khai báo ở `CREATURE_SPRITES[...].walk` (`src`, `fps`, `height`, `anchorX`, `footDrop`: đã quy đổi để thân nhân vật cùng cỡ và chân trùng ảnh đơn); khóa ảnh `sprite_<id>_walk` tự thêm vào `ASSET_MANIFEST`. Chỉ phát khi đang di chuyển (`trackWalk` trong `ui/creatureSprite.js` so vị trí giữa hai lần `update`, gọi ở `Monster.update` / `ShadowSoldier.update`), đứng yên và khi gục dùng ảnh đơn; thiếu bảng thì dùng ảnh đơn. Thêm sprite mới có bảng đi bộ = thêm ảnh + một mục `walk`, không đụng code.
- UI: ô minh họa tầng ở `TowerScene` hiện ảnh boss (`.art-sprite`), thẻ Kho quân bóng hiện ảnh quân bóng (`.card-art`). Tầng 5 / 10 đổi tên thành "Hang Gấu Băng" / "Tổ Kiến Hắc Giáp".
- Test: `tests/creatures.test.js` (8), sửa 5 chỗ trong `flow.test.js` / `tower.test.js` từ `orc_warlord` sang `frost_bear` ở tầng 5. 280 test pass; đã chụp Chromium 1280x720 trận tầng 5 / 10 / 15, màn Tháp, Kho quân bóng, Sảnh (quân bóng đi theo), không lỗi console. Chưa có animation (ảnh tĩnh, chỉ lật theo hướng nhìn).

## Việc tiếp theo

00. Giai đoạn 3 đã xong (cần chơi thử và cân bằng giá / tỉ lệ đá, tái rèn, thưởng nhiệm vụ). Chưa có: đá từ chế độ Thử thách, nhiệm vụ tuần. Hai nút Cài đặt / Giới thiệu ở menu đã có; **không thêm Xóa tiến trình** (quy tắc một tiến trình).
0. Animation hiện có đi bộ (tất cả khung cùng hướng). Chưa có animation đánh / né / bị thương / chết; nếu người dùng gửi thêm bảng sprite thì thêm vào `assetManifest.js` theo cùng cách (`PLAYER_WALK`).
1. Chơi thử trên trình duyệt thật: cảm giác Arise (boss 3 lần thử, xác 12 s), tỉ lệ rơi bậc hiếm, giao diện Kho quân bóng (nhiều quân, cuộn danh sách), cân bằng (`SHADOW_POWER`, tỉ lệ Arise, hệ số bậc, công thức viễn chinh, lượng sách EXP).
2. Kỹ năng riêng cho quân bóng (hiện chỉ có đòn đánh thường); thăng bậc / hợp nhất quân; hồi sinh giữa trận.
3. Hình quân bóng riêng đẹp hơn (hiện vẽ bằng code); hỏi người dùng trước nếu cần ảnh.
4. Vàng chưa có chỗ tiêu (gợi ý: mua sách EXP). Hiệu ứng Arise đặc biệt cho boss (Phase 7 polish).

## Nhật ký phiên

- **2026-12-07 (Phase 4)**: Đọc repo (Phase 1-3 xong, 68 test pass). Thêm ProgressionSystem, InventorySystem, EquipmentSystem, dữ liệu tiến trình và trang bị, màn Nhân vật, EXP/cấp trong HUD, khóa kỹ năng, hiển thị lên cấp/trang bị ở màn kết quả. 86 test pass. Sprite nhân vật không đổi. Chưa chạy được trên trình duyệt thật trong phiên này (môi trường không có trình duyệt), nên phần giao diện mới chỉ được kiểm bằng test với DOM/canvas giả.
- **2026-12-07 (sửa độ nét sprite)**: Người dùng báo nhân vật mờ so với ảnh gốc. Nguyên nhân: sprite cũ chỉ 233x320 (bản thu nhỏ của ảnh gốc), canvas cố định 960x540 bị CSS phóng to, quầng tím shadowBlur 16 làm nhòe viền. Đã tạo lại `player.png` 466x640 từ ảnh gốc (cùng hình, cùng vùng cắt), canvas theo độ phân giải thật, quầng sáng sprite giảm còn blur 6. Kích thước vẽ trong game (78px) chưa đổi; nếu vẫn thấy nhỏ/mờ, thử tăng `PLAYER_SPRITE.height`.
- **2026-12-07 (Phase 5)**: Thêm SaveSystem (version, kiểm tra lỗi, sao lưu save hỏng), toData/fromData cho 4 hệ thống, Game.getState/applyState/newGame/save, tự lưu sau trận và sau thao tác ở màn Nhân vật, menu Tiếp tục / Bắt đầu mới / Xóa tiến trình (xác nhận hai lần). 103 test pass, smoke test Game thật với localStorage giả pass. Chưa thử trên trình duyệt thật. Việc kế tiếp: Phase 6 Shadow Army (xem mục trên).
- **2026-12-08 (Phase 6: Arise)**: Người dùng yêu cầu "thêm skill arise cho Sung Jin-Woo". Thêm kỹ năng Arise (R), xác bóng, ShadowSystem/ShadowSoldier/ShadowAISystem/shadowData, quái nhắm cả quân bóng, save v2 + migration, mục Quân bóng ở màn Nhân vật, HUD/kết quả. 147 test pass. Sprite nhân vật không đổi. Chưa thử trên trình duyệt thật. Việc kế tiếp: xem mục "Việc tiếp theo (còn lại của Phase 6)".
- **2026-12-08 (Phase 6: kho, cấp bậc, viễn chinh)**: Người dùng yêu cầu boss Arise được, 7 cấp bậc (Thường -> Đại nguyên soái), đặc quyền Nguyên soái trở lên (sách EXP, trang bị, quản lý quân đi hầm ngục không cần nhân vật), kho lính hợp lý. Làm: SHADOW_RANKS 7 bậc + đặc quyền theo dữ liệu, kho 30 / đội 3, sách EXP, trang bị quân bóng, ExpeditionSystem, ShadowScene, save v3 + migration. 173 test pass. Sprite nhân vật không đổi. Chưa thử trên trình duyệt thật.
- **2026-12-08 (Phase 6: Arise boss)**: Người dùng yêu cầu bậc hiếm (Tướng / Nguyên soái / Đại nguyên soái) chỉ ra khi Arise boss tầng, boss được thử tối đa 3 lần khi thất bại, xác suất cân bằng. Làm: `rankRoll`, `ariseAttempts`, `attemptBonus` trong `SHADOW_SOURCES`; `record.rank`; quái thường đổi về bậc thấp; save v4 + migration. 181 test pass. Chưa thử trên trình duyệt thật.
- **2026-12-08 (làm đẹp giao diện)**: Theo bản góp ý của người dùng. Menu 2 cột (nhân vật gốc trước cổng bóng, bụi mana, nút chính theo save, dải phím ở chân); Tháp có tên và trạng thái từng tầng, thẻ chi tiết chia khối, thanh trạng thái có báo điểm chưa dùng; sàn đấu mới (`ui/Arena.js`), vệt sáng dưới chân, cảnh báo đòn có viền xung (đổi vàng khi >= 75% tiến độ), HUD bo góc + chỉ báo né, thanh kỹ năng có biểu tượng theo `effect.type`; màn Nhân vật và Kết quả bố cục lại. Không đổi chỉ số hay logic chiến đấu, không đổi sprite. 173 test pass, đã chụp kiểm tra bằng Chromium headless ở 960x540 và 1280x720; chưa chơi thử bằng tay. Còn lại: quái vẫn là hình tròn (cần hình riêng), lớp UI HTML chưa tự phóng theo cửa sổ lớn.
- **2026-12-08 (một tiến trình)**: Người dùng yêu cầu bỏ xóa / tạo tiến trình mới. Gỡ hai nút ở menu, `Game.newGame()` và `SaveSystem.clear()`; sửa test tương ứng.
- **2026-12-08 (animation đi bộ)**: Người dùng gửi bảng sprite 4x4 và ảnh đơn, chọn dùng cả hai. Cắt 16 khung chung hộp, `Player.setWalkSheet/walkFrame/renderWalk`, phát khi di chuyển / né / lướt, đứng yên dùng `idleFrame`; ảnh đơn độ phân giải cao cho menu và thẻ nhân vật ở màn Nhân vật (`heroHtml`). 187 test pass, đã chụp kiểm tra Chromium (menu, màn Nhân vật, trận đang đi bộ) không lỗi console.
- **2026-12-08 (nền trận đấu)**: Người dùng gửi ảnh sảnh hầm ngục tím làm background battle. Lưu `assets/backgrounds/battle.jpg` (1672x941, JPG q90), khai báo `battle_bg` trong `ASSET_MANIFEST`; `renderArena(ctx,w,h,bossRoom,background)` vẽ kiểu cover (giữ tỉ lệ, cắt dọc, ưu tiên phần sàn), phủ lớp tối 30% để quái/cảnh báo nổi, phòng boss thêm lớp đỏ nhạt; thiếu ảnh thì dùng sàn gạch vẽ bằng code như cũ. 189 test pass, đã chụp kiểm tra Chromium không lỗi console.
- **2026-12-08 (giảm tốc độ)**: Người dùng yêu cầu giảm tốc độ nhân vật: `playerData.js` spd 220 -> 160 (né nhân theo SPD nên cũng chậm theo; mỗi điểm SPD vẫn +3). 189 test pass.
- **2026-12-08 (HUD trận đấu theo ảnh mẫu)**: Người dùng gửi ảnh mockup trận đấu. HUD mới đè lên sàn toàn màn hình (chân dung cắt từ `player.png` theo `PLAYER_PORTRAIT`, thanh vát HP/MP/EXP, quân bóng, vàng, bảng tên tầng + mục tiêu), thanh kỹ năng có biểu tượng theo `icon` trong `skillData.js` (`ui/skillIcons.js`) và tên, số sát thương/CRIT, vệt chém lưỡi liềm, vòng đỏ dưới mục tiêu nhắm (`ui/targetRing.js`), vòng rune giữa sàn, thanh máu quái luôn hiện. `HUD_STRIP_HEIGHT` 64 -> 84 (vùng đi lại thấp hơn 20px). Tên kỹ năng giữ tiếng Việt. Quái vẫn là hình tròn (chờ người dùng gửi sprite). 189 test pass, đã chụp kiểm tra Chromium tầng 2 và 10.
- **2026-12-08 (phủ kín hai bên)**: Người dùng yêu cầu lấp viền đen hai bên. Chiều cao logic giữ 540, `Game.width` đổi theo tỉ lệ cửa sổ (960..1296), `#game-root` rộng tới 2.4:1; phòng đấu rộng theo, vòng rune đặt theo vị trí ảnh nền sau khi cắt. Thanh kỹ năng nâng 6px. Đừng giả định chiều rộng là 960. Cửa sổ cao hơn 16:9 vẫn có viền trên / dưới.
- **2026-12-08 (bỏ chữ hướng dẫn)**: Người dùng yêu cầu bỏ các dòng hướng dẫn phím ở đáy màn trận đấu; đừng thêm lại. Tên kỹ năng và phím trên ô kỹ năng giữ nguyên.
- **2026-12-08 (giới hạn đi lại)**: Người dùng yêu cầu bàn chân nhân vật và quái xuống được sát mép dưới, mép trên chặn đỉnh đầu. Phòng nay cao cả 540 (bỏ `HUD_STRIP_HEIGHT`), giới hạn dọc qua `Entity.topExtent` / `clampY`. HUD vẽ đè nên thực thể có thể đi sau thanh kỹ năng.
- **2026-12-08 (bỏ vòng dưới chân)**: Người dùng yêu cầu bỏ vòng tròn dưới chân. Đã xóa vòng đỏ mục tiêu (`ui/targetRing.js`) và quầng sáng màu (`ui/groundGlow.js`) của nhân vật, quái, quân bóng; chỉ còn bóng đổ tối. Đừng thêm lại. Vòng rune giữa sàn, xác bóng Arise và cảnh báo đòn giữ nguyên.
- **2026-12-08 (sửa lỗi sau khi gộp PR #6)**: Gộp PR #6 làm `main` lỗi. Đã sửa: HUD trận quay lại dùng `hudProgress` (chế độ thử thách hết crash do `encounter` null; HUD nhận `headline`), `ModeBattleScene` dùng vị trí xuất phát và bảng đi bộ mới, `SaveSystem` có hai migration trùng khóa `3` nên tách thành `[3]` (cấp bậc, v3->v4) và `[4]` (hai đội hình, v4->v5, `SAVE_VERSION = 5`), thêm lại `canEvolve` cho Hiệp sĩ bóng, `fromData` kiểm tra bậc theo bậc gốc / `rankRoll` / tiến hóa. Test đội hình và tiến hóa chỉnh theo bảng bậc hiện tại. 211 test pass; chưa chạy trên trình duyệt thật.
- **2026-12-08 (lính gục và Arise thế chỗ)**: Người dùng yêu cầu: Arise khi đội có lính gục thì quân mới thế chỗ (mọi chế độ), đội đầy thì về kho, kho đầy thì báo không Arise được; lính thường gục bị loại khỏi kho, Tướng trở lên vẫn ở kho để hồi phục. Làm: cờ `survivesDeath`, `handleDeath`, `addToSquadReplacing`, `BattleScene.fallen`; sửa `tryArise` truyền cấp nhân vật vào `recruit` (trước đó mặc định cấp 1 nên ô mở theo cấp bị tính sai). 215 test pass; chưa chạy trên trình duyệt thật.
- **2026-12-08 (hiện 7 cấp bậc ở Kho quân bóng)**: Người dùng hỏi sao màn Kho không hiện thông tin 7 cấp bậc (chỉ có dòng nhỏ trên từng quân). Thêm `RANK_GROUPS` (Lính: 4 bậc, Cao cấp: 3 bậc) và khối `ranksHtml()` trong `ShadowScene`: số quân từng bậc và quy tắc khi gục. 216 test pass; chưa xem trên trình duyệt thật.
- **2026-12-08 (boss chỉ thu phục một lần)**: Người dùng yêu cầu boss đã được thu phục thì sau này không thu phục lại. Làm: `unique` trên Gruum / Veyrath, `claimed` + `isAvailable` trong `ShadowSystem` (lưu trong save, không cần tăng version), `spawnCorpse` / `tryArise` kiểm tra. Lưu ý: giải tán quân boss là mất vĩnh viễn. 219 test pass; chưa chạy trên trình duyệt thật.
- **2026-12-09 (tháp 100 tầng, Vô Tận đến khi chết)**: Tầng 1-10 giữ nguyên; tầng 11-100 sinh từ `ZONES` / `BOSS_ROTATION` trong `towerData.js` (cứ 5 tầng một boss, tầng 100 là Vực Chủ). Từ tầng 11 quái tăng theo đường thẳng (`createMonsterStats`), boss chuẩn hóa bằng `BOSS_FLOOR_SCALING` / `bossScaleForFloor`; xác boss giữ chỉ số gốc. Lá chắn / vùng nguy hiểm chuyển sang `BattleScene`. Tháp Vô Tận chỉ dừng khi chết, thêm đà tăng `hpRamp` / `atkRamp` mỗi đợt; `MODE_STAT_CAP_FLOOR` = 100. Màn viễn chinh chọn tầng bằng nút ±1 / ±10. Chưa có trang bị mới cho tầng 11-100; cân bằng chỉ tính trên mô hình, chưa chơi thử.
- **2026-12-09 (bỏ hai đội hình, chỉ Tháp Vô Tận chọn lại đội)**: Người dùng yêu cầu bỏ "Đội thường" / "Đại quân"; đội quân bóng mặc định là đội thường (tên "Đội quân bóng"), chỉ khi vào Tháp Vô Tận mới chọn lại đội với sức chứa đại quân. Làm: màn Quân bóng chỉ còn một đội (`squads.normal`); Săn Boss và Đấu Trường dùng `formation: 'normal'`; bấm Vào trận ở Tháp Vô Tận mở bước chọn đội trong `ChallengeScene` (`copySquad('normal','large')` rồi chọn / rút, chỉ áp dụng cho lượt đó, không đổi đội mặc định). `squads.large` vẫn nằm trong save nhưng bị đặt lại mỗi lần vào bước chọn, không cần tăng version. 223 test pass; đã chụp kiểm tra Chromium bước chọn đội và vào trận không lỗi console.
- **2026-12-09 (Main Menu theo ảnh mẫu, đặc tả 3.1)**: Người dùng gửi tài liệu thiết kế + ảnh mẫu menu, chọn làm menu trước. `MenuScene` làm lại: logo chữ gradient + dải "RISE OF THE MONARCH", thẻ Hồ Sơ Quân Vương (ảnh đại diện cắt từ `player.png` bằng CSS theo `PLAYER_PORTRAIT`, cấp, danh hiệu theo `MONARCH_TITLES` trong `progressionData.js`, tầng / 100, thanh tiến độ, quân bóng / `MAX_SHADOW_STORAGE` = 30 chứ không phải 100 như ảnh), nút VÀO GAME khung vát (phụ đề "Tiếp tục hành trình - Tầng N" hoặc "Bắt đầu hành trình"), CÀI ĐẶT và GIỚI THIỆU mở hộp thoại thật (Cài đặt: bật / tắt hiệu ứng nền, lưu `shadow-tower-settings` trong localStorage; âm lượng khóa vì chưa có âm thanh, chờ Phase 7), nhãn "Hồ sơ #1" ở góc. Nền dùng `battle.jpg` (ảnh menu mẫu có chữ đã nhúng nên không dùng làm nền được) + khói mana + vòng rune dưới chân nhân vật (chỉ ở menu), nhân vật gốc bên phải. **Không thêm "Xóa tiến trình" vào Cài đặt** dù đặc tả có nhắc, vì quy tắc một tiến trình ở Phase 5. Chưa có quân bóng hộ vệ trong ảnh mẫu (cần hình riêng, chờ người dùng gửi). Test menu đổi theo nhãn mới, thêm 1 test hộp thoại / hồ sơ: 224 test pass; đã chụp kiểm tra Chromium 1280x720 và 960x540, không lỗi console. Việc kế tiếp theo đặc tả: Giai đoạn 1 (Sảnh Quân Vương, HubScene).
- **2026-12-09 (menu dùng ảnh nền người dùng gửi)**: Người dùng nhận xét menu tự vẽ chưa giống ảnh mẫu và gửi ảnh minh họa không có UI (đã có sẵn logo, nhân vật, cánh, quân bóng hộ vệ, vòng rune) để đè làm nền. Lưu `assets/backgrounds/menu.jpg` (1672x941, `menu_bg` trong `ASSET_MANIFEST`). `MenuScene` bỏ phần tự vẽ (cổng, nhân vật, vòng rune, khói); canvas chỉ vẽ ảnh nền kiểu cover + bụi sáng (tắt được trong Cài đặt). Thẻ hồ sơ, nút VÀO GAME / CÀI ĐẶT / GIỚI THIỆU là HTML đặt theo % trong `.menu-stage` (khung 16:9 phủ kín, cắt cùng cách với canvas: `BACKGROUND_FOCUS_Y` trong `MenuScene.js` phải trùng hệ số `0.55` ở `top` của `.menu-stage` trong `game-ui.css`). Logo là một phần của ảnh nên chỉ còn `<h1 class="sr-only">`. Muốn đổi ảnh nền: giữ tỉ lệ 16:9 và chừa trống vùng x 13-45%, y 45-85% cho thẻ và nút, nếu ảnh mới đặt chỗ khác thì chỉnh các % trong CSS. 224 test pass; đã chụp kiểm tra Chromium 1672x941, 1280x720, 1900x800 không lỗi console.
- **2026-12-10 (Giai đoạn 1: Sảnh Quân Vương)**: Người dùng yêu cầu tiếp tục Giai đoạn 1 của tài liệu thiết kế. Làm `HubScene` + `hubData` + `HubSystem` + `HubArt` + `TrainingDummy` (xem mục "Giai đoạn 1" ở trên); Menu "VÀO GAME" giờ vào Sảnh thay vì Tháp; các màn Nhân vật / Quân bóng / Thử thách thoát về nơi đã mở chúng; test menu đổi đích sang `hub`. 248 test pass; đã chụp kiểm tra Chromium 960x540, 1280x720, 1700x720 (có và không có quân bóng) không lỗi console; chưa chơi thử bằng tay. Lưu ý đã gặp: hook Stop báo nhánh "chưa push" dù remote đã có commit (do clone nông, không có ref `origin/<nhánh>` ở local), xác minh bằng `git ls-remote`.
- **2026-12-10 (Giai đoạn 2: System Window UI)**: Người dùng nói "tiếp tục" sau Giai đoạn 1. Làm Chọn tầng 2 cột có tab vùng, Nhân vật Paper Doll có xem trước chênh lệch chỉ số, Kho quân bóng dạng lưới thẻ, thanh cuộn / sương mana dùng chung (xem mục Giai đoạn 2). 249 test pass; đã chụp Chromium; chưa chơi thử bằng tay. Việc kế tiếp: Giai đoạn 3 (cường hóa, thăng bậc bằng Đá Bóng Tối, Trích Xuất Bóng, nhiệm vụ ngày).
- **2026-12-10 (Giai đoạn 3: Cường hóa)**: Người dùng nói "tiếp tục" sau khi mở PR #12. Nhánh `feature/phase3-forge` (tách từ `feature/phase2-system-ui`). Thêm `forgeData.js`, `ForgeSystem.js`, cấp cường hóa trong `InventorySystem`, nút Cường hóa ở màn Nhân vật, test mới; 255 test pass; đã chụp Chromium. Việc kế tiếp: thăng bậc quân bóng (Đá Bóng Tối), Trích Xuất Bóng, nhiệm vụ ngày, tái rèn.
- **2026-12-11 (Giai đoạn 3: Đá Bóng Tối, trích xuất, nhiệm vụ ngày, tái rèn)**: Người dùng lặp lại yêu cầu tiếp tục bốn mục còn lại của Giai đoạn 3. Nhánh `feature/phase3-ascension` (từ `main`). Làm `ascensionData.js`, `questData.js`, `QuestSystem`, thăng bậc / tăng cường trong `ShadowSystem`, tái rèn trong `ForgeSystem` + `InventorySystem.affixes`, phím Q trong `BattleScene`, UI ở `ShadowScene` / `InventoryScene` / `ChallengeScene` / `ResultScene`, save v6 (xem mục Giai đoạn 3). Diễn giải do Claude chọn vì không có tài liệu thiết kế trong repo: "Trích Xuất Bóng sau boss" = Arise xác boss có thể tăng cường bằng đá; tái rèn = tung lại dòng chỉ số phụ; lính không lên Tướng bằng đá (giữ quy tắc ấn). 272 test pass; đã chụp Chromium; chưa chơi thử bằng tay.
- **2026-12-13 (boss tầng 5 / 10 / 15 có hình)**: Người dùng gửi 6 ảnh (3 boss, 3 bản tím làm quân bóng khi Arise) và yêu cầu thiết kế thử nghiệm boss tầng 5 / 10 / 15, sau này có thể đổi tầng. Làm `CREATURE_SPRITES`, `ui/creatureSprite.js`, 3 boss mới + `BOSS_FLOORS`, `SHADOW_SOURCES` mới có sprite, hình ở TowerScene / ShadowScene (xem mục "Boss tháp có hình riêng"). 280 test pass; chưa chơi thử bằng tay, chưa cân bằng 3 boss.
- **2026-12-13 (chờ Arise boss trước khi tổng kết)**: Người dùng yêu cầu sau khi hạ boss phải chờ Arise, nếu boss chưa Arise hết 3 lần thì mới sang tổng kết. Làm `holdingForBossArise`, xác boss không tan theo thời gian, Enter / Esc để bỏ qua, dòng hướng dẫn dưới "CHIẾN THẮNG"; thêm 5 test trong `flow.test.js`. 285 test pass; chưa chơi thử bằng tay.
- **2026-12-14 (bảng đi bộ cho boss và quân bóng)**: Người dùng gửi 6 bảng sprite 4x4 và yêu cầu dùng làm animation đi bộ. Cắt / căn chân bằng script, thêm `walk` vào `CREATURE_SPRITES`, `walkFrameIndex` / `trackWalk` / vẽ khung trong `creatureSprite.js`; 6 test mới trong `creatures.test.js`. 291 test pass; đã chụp Chromium tầng 5 / 10 / 15 không lỗi console; chưa chơi thử bằng tay. Bảng chỉ có một hướng nhìn nên lật ngang theo hướng di chuyển.
