# 成功開啟 Google Maps 時在本機記錄時間、時段與餐點名稱，合計最多 10 筆

## 功能說明

使用者點擊轉盤結果、且成功叫起瀏覽器開啟 Google Maps 時，App 在本機記下「時間、時段、餐點名稱」，四個時段合計最多 10 筆，為未來功能保留資料。紀錄只代表「查過地圖」，第一版沒有畫面讀取它；紀錄寫入失敗或紀錄檔讀不到都不能影響開地圖、餐點庫與轉盤，也不能把讀不到的紀錄檔覆寫掉。

## 關聯

- PRD：docs/pm/prd.md v0.8.1 §6 資料概念（地圖開啟紀錄）、F11（記錄規則、筆數上限）；§7「儲存」「資料保留」「紀錄不干擾主功能」；§9.1 Q2、Q13、Q14、Q16、Q21；G5、G8；§9.2 C5；§9.3 Spec 裁決 Q1；§9.4 P3；附錄 R11、R16
- User Story：US-11 AC1–AC12
- 設計稿：紀錄本身無介面（docs/design/README.md §2.1）；開啟失敗不記錄的提示文字見 docs/design/exports/25-map-open-error.png
- 相依 Issue：13-open-google-maps.md
- 開工前置（QA 關卡，裁決 Q2、N4、N5）：QA 先寫好本 Issue「驗收測試」欄位列出的 `tests/acceptance/` 測試，commit 到本 Issue 的 feature branch 並在 Issue 留言寫明分支名稱，完成後加 `qa-ready`；主 agent 確認直接相依已合併後再加 `ready`，Engineer 才可領取，並在同一分支實作（流程見 README §4）
- 資安約束來源：`docs/security/2026-12-16-pr-pm-docs.md`（SEC-A #5、#6）、`docs/security/2026-12-18-pr-prd-v0.7.md`（SEC-C #2、#3、#4）、`docs/security/2026-12-21-pr-prd-v0.8.md`（SEC-D #5）
- 裁決：Amber 2026-12-22 裁決 D2（App 開著時紀錄檔才損毀的處理，見 `docs/specs/2026-12-21-spec-decisions.md` D 區）

## 優先級與估點

- 優先級：P1 重要
- 估點：3

## 規則或規格

**何時記錄**（PRD F11、Q2、Q21、G8、C5；SEC-C #4）
- 只有在 `shell.openExternal` 回報成功**之後**才寫紀錄；失敗就不寫：不新增、也不剔除或改動既有紀錄。斷網但瀏覽器有開視為成功，照常記錄。
- 轉盤、重轉、切換時段、新增刪改餐點都不寫紀錄。
- 紀錄寫入失敗：照常開啟 Google Maps（已開的地圖不受影響），餐點庫不受影響，不打斷使用者、不顯示錯誤畫面（PRD Q21、§7「紀錄不干擾主功能」）。

**紀錄內容**（US-11 AC1）
- 每筆只有三個欄位：點擊時間、時段、餐點名稱，沒有其他資料（不含餐點 id）。
- 「時段」= 結果卡所屬的時段（轉出結果時所在的時段），由 renderer 隨開地圖請求傳給 main，main 驗證為四個固定值之一；**不是**點擊當下依時鐘算出的時段（G5，Amber 2026-12-18 確認）。
- 「餐點名稱」= 點擊當下該餐點的名稱，由 main 依 id 查出；之後餐點改名或刪除，舊紀錄不變（PRD Q14）。
- 「點擊時間」= main 收到 `openExternal` 成功的當下本機時間，照實記錄，不換算成前一天（PRD 9.1 Q16）。

**筆數上限**（PRD F11、§7「資料保留」、Spec 裁決 Q1、9.4 P3；SEC-D #5）
- 每次成功開啟都新增一筆，不合併：同一餐點、同一時段點擊多次就有多筆。
- 四個時段合計最多 10 筆；已有 10 筆時再新增，剔除**最早寫入**的一筆（陣列最前面），維持 10 筆。依陣列順序（寫入先後）判斷，**不依點擊時間排序**，電腦時鐘被調動也不影響。
- 新增與剔除在記憶體算好，一次原子寫入完成；不可先寫 11 筆再刪（SEC-D #5）。
- 讀到格式正確但超過 10 筆時，**不算損毀**，下次寫入只保留陣列最後 10 筆（SEC-D #5）。
- 不依天數刪除任何紀錄（PRD Q13）。

**儲存**（SEC-A #5、#6；SEC-C #2、#3）
- 紀錄與餐點庫分開存放：`app.getPath('userData')` 下固定檔名 `hunger-map-log.json`；不接受 IPC 傳入路徑。寫入採 03 的原子寫入（同目錄暫存檔 → fsync → rename）。
- 檔案結構（測試契約，供 QA 檢查本機資料）：`{ "version": 1, "records": [ { "time": "含本地時區位移的 ISO 8601 字串", "period": "breakfast | lunch | dinner | latenight", "name": "餐點名稱" } ] }`，依寫入先後排列。
- 紀錄內容不寫入 console、log 檔或 crash report；main process 的錯誤記錄不可包含紀錄內容或餐點名稱（SEC-A #6）。
- **每次寫入前重讀並驗證** `hunger-map-log.json`：讀檔錯誤碼 `ENOENT` 視為空紀錄；其他讀檔錯誤或內容不合法時，本次視為紀錄寫入失敗（依 Q21 照常開地圖、不顯示錯誤），**不覆蓋該檔**，留到下次開啟 App 時處理（Amber 2026-12-22 裁決 D2）。不可用記憶體裡的紀錄直接覆寫。
- 餐點庫處於讀取失敗狀態時，不寫入紀錄檔（SEC-C #2：錯誤畫面期間拒絕所有寫入）。

**開啟時讀紀錄檔**
- 讀檔錯誤碼 `ENOENT` → 視為空紀錄。
- 其他讀檔錯誤或內容不合法 → 不顯示錯誤畫面，餐點庫、轉盤、開地圖照常；本 Issue 範圍內，這次開啟期間的紀錄寫入都依上方「寫入前重讀」規則失敗，紀錄檔保持原狀。改名保留、只留 1 份舊檔、整理失敗時的提示列屬 `14b-map-log-backup-rotation.md`（14b 合併後，開啟時會先完成改名與重建，之後即可正常記錄）。

**驗收測試介面**（供 `tests/acceptance/unit`，路徑與簽名為測試契約，Engineer 若需調整須回報主 agent）
- 模組 `src/shared/map-log.ts` 匯出：
  - `makeRecord(now: Date, period: Period, name: string): MapLogRecord`：`time` 為 `now` 的本地時間 ISO 8601 字串（含時區位移），不換算日期。
  - `appendWithCap(records: MapLogRecord[], record: MapLogRecord, max: number): MapLogRecord[]`：回傳新陣列，把 `record` 接在最後，超過 `max` 時從最前面剔除；不修改輸入陣列。

## 錯誤與邊界情境

| 情境 | 輸入／狀態 | 預期行為 | 顯示訊息 |
|---|---|---|---|
| 成功開地圖 | `openExternal` 成功 | 新增一筆三欄位紀錄 | 無 |
| 同一餐點點兩次 | 12:05、12:20 各點一次「牛肉麵」 | 兩筆，不合併 | 無 |
| 已有 10 筆 | 再成功開啟一次 | 剔除陣列第一筆、新增一筆，仍 10 筆 | 無 |
| 時鐘曾被調回 | 陣列第一筆的時間比其他筆晚 | 仍剔除陣列第一筆 | 無 |
| 讀到 12 筆合法紀錄 | 手動改過的檔案 | 不算損毀；下次寫入只留最後 10 筆 | 無 |
| 只轉盤不點擊 | 轉、重轉多次 | 不寫紀錄 | 無 |
| 結果卡跨時段 | 14:58 在午餐轉出、15:01 點擊 | 紀錄時段為「lunch」 | 無 |
| 宵夜跨午夜 | 12/15 23:50 與 12/16 00:10 各點一次宵夜結果 | 兩筆，時間照實記錄，不換算 | 無 |
| 開啟失敗 | `openExternal` 回報失敗 | 紀錄檔內容逐位元組不變 | 「無法開啟瀏覽器搜尋 Google Maps」（見 13） |
| 紀錄寫入失敗 | 紀錄檔無法被取代 | 地圖照常開啟，餐點庫不受影響，不顯示錯誤 | 無 |
| 紀錄檔不存在 | `ENOENT` | 空紀錄，第一次成功開地圖時建立 | 無 |
| 開 App 時紀錄檔損毀 | `hunger-map-log.json` 非 JSON | 不顯示錯誤；主功能照常；損毀內容不被覆寫（改名與重建見 14b） | 無 |
| App 開著時紀錄檔才損毀 | 開啟後被外部改成非 JSON，再點擊結果 | 本次寫入失敗、地圖照常開、不覆蓋該檔 | 無 |
| 餐點庫讀取失敗 | 錯誤畫面期間 | 不寫紀錄 | 錯誤畫面屬 15a／15b |
| 改名或刪除餐點 | 「牛肉麵」改名「紅燒牛肉麵」 | 既有紀錄仍是「牛肉麵」 | 無 |
| 偽造時段 | IPC 傳入未知時段值 | main 拒絕，不開地圖、不寫紀錄 | 無 |

## 驗收條件

- **AC-1**：Given 我在午餐轉出「牛肉麵」，When 我點擊結果且開啟成功，Then 本機紀錄檔新增一筆，內容只有點擊時間、時段「lunch」與名稱「牛肉麵」（US-11 AC1）。
- **AC-2**：Given 我轉了、也重轉了好幾次，When 我都沒有點擊結果，Then 沒有新增任何紀錄（US-11 AC2）。
- **AC-3**：Given 午餐已有一筆「牛肉麵」紀錄，When 我再次點擊「牛肉麵」且成功開啟 Google Maps，Then 新增第二筆紀錄，原本那筆不變，不合併（US-11 AC3）。
- **AC-4**：Given 紀錄檔已有 10 筆，且陣列第一筆的點擊時間比其他筆都晚（模擬時鐘曾被調回），When 我再成功開啟一次，Then 陣列第一筆被剔除、新的一筆接在最後，仍是 10 筆；Given 紀錄少於 10 筆，When 我成功開啟一次，Then 只新增一筆，不剔除任何紀錄（US-11 AC4）。
- **AC-5**：Given 已有很多筆「牛肉麵」的紀錄，When 我在午餐轉很多次，Then 結果分布不受紀錄影響，App 也沒有任何可以瀏覽紀錄的畫面（US-11 AC5）。
- **AC-6**：Given 紀錄寫入會失敗，When 我點擊結果，Then Google Maps 仍照常開啟，餐點庫不受影響，畫面不出現錯誤（US-11 AC6）。
- **AC-7**：Given 紀錄檔有 10 筆以內、其中有點擊時間在 30 天前的紀錄，When 我重開 App，Then 所有紀錄都仍在、內容不變，不會因為天數被刪除（US-11 AC7）。
- **AC-8**：Given「牛肉麵」已有紀錄，When 我把它改名為「紅燒牛肉麵」或刪除它，Then 既有紀錄不變，仍是「牛肉麵」（US-11 AC8）。
- **AC-9**：Given 點擊時間 12 月 15 日 23:50 與 12 月 16 日 00:10、時段都是宵夜，When 以 `makeRecord` 產生兩筆並以 `appendWithCap` 依序加入，Then 兩筆的時間分別是 12 月 15 日 23:50 與 12 月 16 日 00:10（本地時間、含時區位移），不換算成前一天，也不合併（US-11 AC9）。
- **AC-10**：Given 我在不是目前時鐘時段的分頁（例如時鐘屬晚餐時手動切到午餐）轉出「牛肉麵」，When 我點擊結果，Then 新增的紀錄時段是結果卡的時段「lunch」，不是時鐘時段（US-11 AC10）。
- **AC-11**：Given 紀錄檔已有紀錄，When 我點擊結果但開啟 Google Maps 失敗，Then 紀錄檔內容與點擊前逐位元組相同，沒有新增也沒有剔除（US-11 AC11）。
- **AC-12**：Given 電腦沒有連網且已有 10 筆紀錄，When 我點擊結果「牛肉麵」且瀏覽器有被叫起，Then 視為開啟成功，剔除最早寫入的一筆並新增這一筆（US-11 AC12）。
- **AC-13**：Given 10 筆紀錄與一筆新紀錄，When 呼叫 `appendWithCap(records, record, 10)`，Then 回傳 10 筆、第一筆是原本的第二筆、最後一筆是新紀錄，原陣列不變；Given 12 筆合法紀錄，When 新增一筆，Then 只保留最後 10 筆（SEC-D #5）。
- **AC-14**：Given 餐點庫正常、App 已開啟後 `hunger-map-log.json` 被改成非 JSON 內容，When 我點擊結果且開啟成功，Then Google Maps 照常開啟、畫面不出現錯誤，`hunger-map-log.json` 內容與點擊前逐位元組相同（Amber 2026-12-22 裁決 D2）。
- **AC-15**：Given 餐點庫正常但開啟 App 前 `hunger-map-log.json` 已損毀，When 我開啟 App 並點擊結果，Then 不出現錯誤畫面，餐點庫與轉盤正常、Google Maps 照常開啟，資料夾中仍有一個檔案的內容與損毀內容完全相同（沒有被新紀錄覆寫）（PRD §7「資料安全」：不可建新檔蓋掉損毀檔）。
- **AC-16**：Given 我新增名稱為「牛肉麵」的餐點並轉出它，When 我點擊結果（開地圖成功一次、失敗一次，並造成一次紀錄寫入失敗）的整個過程中收集 main process 的 stdout 與 stderr，Then 收集到的輸出中都沒有出現「牛肉麵」（SEC-A #6）。

## 驗收測試

- **AC-1** → integration：`tests/acceptance/e2e/map-log.spec.ts` › `開地圖成功後新增一筆只有三個欄位的紀錄`（以 `electronApp.evaluate` 替換 `shell.openExternal` 回傳成功，讀取 `hunger-map-log.json` 驗證）
- **AC-2** → integration：`tests/acceptance/e2e/map-log.spec.ts` › `只轉盤不點擊不產生紀錄`
- **AC-3** → integration：`tests/acceptance/e2e/map-log.spec.ts` › `重複點擊同一餐點各記一筆不合併`
- **AC-4** → integration：`tests/acceptance/e2e/map-log.spec.ts` › `滿十筆時依寫入先後剔除最舊一筆`（預先寫入 10 筆的紀錄檔）
- **AC-5** → integration：`tests/acceptance/e2e/map-log.spec.ts` › `紀錄不影響轉盤且沒有紀錄畫面`
- **AC-6** → integration：`tests/acceptance/e2e/map-log.spec.ts` › `紀錄寫入失敗仍開地圖且餐點庫不受影響`（將 `hunger-map-log.json` 設為唯讀以造成失敗）
- **AC-7** → integration：`tests/acceptance/e2e/map-log.spec.ts` › `重開 App 後舊紀錄不因天數被刪除`
- **AC-8** → integration：`tests/acceptance/e2e/map-log.spec.ts` › `改名或刪除餐點不改既有紀錄`
- **AC-9** → unit：`tests/acceptance/unit/map-log.test.ts` › `makeRecord 照實記錄點擊時間不換算日期`
- **AC-10** → integration：`tests/acceptance/e2e/map-log.spec.ts` › `紀錄時段以結果卡為準`
- **AC-11** → integration：`tests/acceptance/e2e/map-log.spec.ts` › `開地圖失敗不新增也不剔除紀錄`
- **AC-12** → integration：`tests/acceptance/e2e/map-log.spec.ts` › `離線但瀏覽器有開照常記錄並剔除最舊一筆`
- **AC-13** → unit：`tests/acceptance/unit/map-log.test.ts` › `appendWithCap 依陣列順序剔除且不修改輸入`
- **AC-14** → integration：`tests/acceptance/e2e/map-log.spec.ts` › `App 開著時紀錄檔損毀則本次不寫入且不覆蓋`
- **AC-15** → integration：`tests/acceptance/e2e/map-log.spec.ts` › `開啟時紀錄檔損毀不擋主功能且損毀內容不被覆寫`
- **AC-16** → integration：`tests/acceptance/e2e/map-log.spec.ts` › `main 的 stdout 與 stderr 不含餐點名稱`（以 `_electron.launch` 啟動後讀取 `electronApp.process()` 的 stdout、stderr）

## 平台驗證

- [ ] Windows 11 x64：點擊結果開地圖後，`%APPDATA%` 下的 `hunger-map-log.json` 有對應紀錄；連點 11 次後仍是 10 筆

## Definition of Done

- [ ] QA 已寫的 `tests/acceptance/` 驗收測試全部通過（Engineer 不得修改這些測試；與 Issue 不一致時回報主 agent）
- [ ] QA 驗收測試已 commit 在本 Issue 的 feature branch，Engineer 在同一分支實作、同一個 PR 合併；PR 中 QA commit 之後 `tests/acceptance/` 沒有被修改（裁決 N4）
- [ ] Engineer 自己的單元測試（`tests/unit/`）已補齊
- [ ] 單元測試覆蓋率符合專案門檻
- [ ] Lint 通過
- [ ] 開 PR 前資安檢查無問題
- [ ] PR 已經人工審核並合併

## 不在本次範圍

- 紀錄檔讀不到或損毀時的改名保留、只留最新 1 份舊檔、整理失敗時暫停寫入與提示列（US-07 AC10、AC11 紀錄檔部分）：見 `14b-map-log-backup-rotation.md`。
- 歷史畫面、用紀錄排除餐點：PRD §8 排除。
- 依天數清理紀錄：PRD v0.8 已取消（Spec 裁決 Q1），不實作。
- 解除安裝後資料是否留在電腦上（NSIS `deleteAppDataOnUninstall`）：屬 Launch 階段（`docs/security/2026-12-21-pr-prd-v0.8.md`「其他」）。
