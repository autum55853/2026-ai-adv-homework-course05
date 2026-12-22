# 紀錄檔讀不到或損毀時改名保留並只留最新一份舊檔，整理失敗時暫停寫入並以提示列重試

## 功能說明

開啟 App 時若地圖開啟紀錄檔讀不到或已損毀，App 不顯示錯誤畫面、不打擾使用者：把它改名保留、重建空紀錄，電腦裡的紀錄舊檔始終只留最新 1 份。若整理舊檔時失敗（例如檔案被其他程式鎖住），就停止處理、暫停寫入紀錄，以不擋主畫面的提示列讓使用者重試；餐點庫、轉盤、開地圖都照常可用，損毀內容也不會遺失。

## 關聯

- PRD：docs/pm/prd.md v0.8.1 §6 F11（紀錄檔損毀與舊檔處理）；§7「資料安全」（紀錄部分）「紀錄不干擾主功能」；§9.1 Q13；§9.2 C1；§9.3 Spec 裁決 Q1 連帶；§9.4 P4、P5、P7；§10.1「紀錄舊檔處理失敗」
- User Story：US-07 AC10、AC11（紀錄檔部分；餐點庫舊檔永不刪除的部分由 15a 驗收）
- 設計稿：docs/design/exports/39-log-cleanup-failed.png（桌面提示列）、60-narrow-log-cleanup-failed.png（窄版提示列）；docs/design/README.md §8.7
- 相依 Issue：14a-map-open-log.md
- 開工前置（QA 關卡，裁決 Q2、N4、N5）：QA 先寫好本 Issue「驗收測試」欄位列出的 `tests/acceptance/` 測試，commit 到本 Issue 的 feature branch 並在 Issue 留言寫明分支名稱，完成後加 `qa-ready`；主 agent 確認直接相依已合併後再加 `ready`，Engineer 才可領取，並在同一分支實作（流程見 README §4）
- 資安約束來源：`docs/security/2026-12-18-pr-prd-v0.7.md`（SEC-C #1、#2、#9）、`docs/security/2026-12-21-pr-prd-v0.8.md`（SEC-D #1–#4，及「待釐清」第 1 點 Amber 裁決）、`docs/security/2026-12-21-pr-uiux-v0.8.md`（SEC-E #4）
- 裁決：Amber 2026-12-22 裁決 D3（允許測試用故障注入 `HUNGER_TEST_FAULTS`，見 `docs/specs/2026-12-21-spec-decisions.md` D 區）

## 優先級與估點

- 優先級：P1 重要
- 估點：3

## 規則或規格

**開啟時的觸發條件**（PRD §7「資料安全」、C1、US-07 AC10）
- 讀檔錯誤碼 `ENOENT` → 空紀錄，不改名、不建舊檔（14a）。
- 其他讀檔錯誤（例如被防毒軟體或其他程式暫時鎖住）、非 JSON、不符 schema → 一律視為損毀，走下方的舊檔處理（Amber 2026-12-21 裁決：「讀不到」與「損毀」維持同一種處理，見 `docs/security/2026-12-21-pr-prd-v0.8.md`「待釐清」第 1 點）。本 Issue 取代 14a「開啟時讀紀錄檔」的暫時行為。
- 紀錄檔損毀時**不顯示錯誤畫面**、不影響餐點庫與轉盤。
- 餐點庫處於讀取失敗狀態時，不進行本 Issue 的任何處理（刪除與改名也是寫入，SEC-C #2）；等餐點庫成功載入後才處理（Spec 解讀，README §7 S1）。
- App 執行中途才損毀的紀錄檔不在本流程處理，依 14a 的「寫入前重讀」規則，下次開啟時才處理（Amber 2026-12-22 裁決 D2）。

**紀錄舊檔只留最新 1 份**（PRD F11、§7「資料安全」、Spec 裁決 Q1 連帶、9.4 P4、P7；SEC-C #1、#9；SEC-D #1、#2）
- 由 main process 依序執行，任何一步都不接受 renderer 傳入的檔名或路徑：
  1. 找前一份舊檔：只在 `userData` 根目錄、不遞迴、只看一般檔案，以 `isMapLogBackup` 的**錨定完整格式** `^hunger-map-log\.corrupt-\d{8}-\d{6}(-\d+)?\.json$` 比對。禁止寬鬆比對（例如 `hunger-*`、`*.corrupt-*`、`startsWith('hunger-m')`），以免刪到 `hunger-meals.corrupt-*.json`（SEC-D #1）。
  2. 刪除找到的舊檔（正常只有 1 份；異常有多份時全部刪除，才能維持「只留 1 份」，Spec 解讀 README §7 S2）。
  3. 確認它們已不存在（Windows 可能延遲刪除：刪除回報成功但檔名還在）；仍存在就視為刪除失敗（SEC-D #2）。
  4. 以 `backupFileName('hunger-map-log', now, exists)` 產生新檔名，先確認不存在，再把這次損毀的 `hunger-map-log.json` 改名；不依賴 Windows `fs.rename` 會覆蓋同名檔的行為（SEC-C #1、SEC-D #2）。
  5. 原子寫入新的空紀錄檔（沿用 03 的原子寫入）。
- 任何一步失敗都**停止處理**：不繼續後面的步驟、不建立新紀錄檔，並設定下方的暫停旗標（SEC-D #2）。
  - 刪除前一份失敗（P4）：前一份舊檔與這次的損毀檔都原封不動，不會同時有 2 份舊檔。
  - 刪除成功但改名失敗（P7）：損毀內容留在原檔名，不會遺失。
- 只要沒有再次損毀，那 1 份舊檔不論多久都不刪除；餐點庫舊檔（`hunger-meals.corrupt-*`）永遠不碰（PRD §7「資料安全」）。

**暫停寫入**（PRD F11、9.4 P5；SEC-D #4）
- 暫停旗標放在 main process；renderer 不能清除，只有「重試」成功才解除。
- 旗標成立時，紀錄寫入直接回報失敗：不讀檔、不寫檔、不建暫存檔；地圖照常開啟（Q21）。
- 禁止「讀不到就當成空陣列再寫」的寫法：P4／P7 狀態下損毀檔還在原檔名，這樣寫會直接覆蓋它。
- 旗標只管紀錄檔；餐點庫與設定檔的寫入不檢查它，主畫面所有功能照常。

**提示列**（README §8.7；設計稿 39、60）
- 不擋主畫面：以「提示列」放在頁首下方、內容上方的**版面流裡**（不是浮在內容上的 toast），不蓋住任何按鈕；轉盤依 16a 的 D 公式讓出高度（桌面 D 480 → 428、窄版 280 → 240）。不用會自動消失的 toast。
- 樣式：底 `#FFEDD5`、2px `#1C1917` 框、圓角 12；`lucide:circle-alert` `#9A3412`；`role="status"`＋`aria-live="polite"`，不搶焦點。
- 文案（固定文字）：桌面標題「地圖開啟紀錄暫停寫入」，內文「整理舊紀錄檔時失敗（檔案可能正被其他程式使用）。紀錄內容沒有遺失；餐點庫、轉盤與開啟 Google Maps 都照常可用。」；窄版（內容寬度 < 960）精簡為標題＋「其他功能照常可用；紀錄內容沒有遺失」，高 60。P4 與 P7 共用同一段文案。
- 「重試」（次要按鈕）：執行中改成「重試中…」並停用；成功 → 提示列改為「已恢復記錄地圖開啟紀錄」（`lucide:check`），4 秒後消失；仍失敗 → 提示列保留，內文前加「仍無法處理。」，焦點留在「重試」。
- 「關閉提示」（✕，44×44，`aria-label="關閉提示"`）：只隱藏這次開啟期間的提示，紀錄仍維持暫停寫入；下次開啟 App 時再處理一次（US-07 AC11）。
- 資安（SEC-D #3、SEC-E #4）：「重試」的 IPC 不帶參數，路徑與檔名一律由 main 決定，只重跑同一個流程；「關閉提示」只改 renderer 畫面，不可呼叫任何會清除暫停旗標的 IPC；所有文字都是固定文字，不顯示 `error.message`、佔用檔案的程式名稱或路徑。

**測試用故障注入**（Amber 2026-12-22 裁決 D3；契約見 01）
- QA 優先用真實檔案狀態重現 P4、P7；在 windows-latest 上無法穩定重現時，使用 01 契約的 `HUNGER_TEST_FAULTS`（值 `maplog-delete-prev`、`maplog-rename`）。
- 是否注入故障只看 01 的純函式 `testOverrides(app.isPackaged, process.env)` 回傳的 `faults`；main 不自行讀 `HUNGER_TEST_FAULTS`。打包後的版本 `faults` 一律為空，不可有任何路徑讓它生效；未知值或空字串一律忽略（單元測試在 01 AC-9）。

**驗收測試介面**（供 `tests/acceptance/unit`，路徑與簽名為測試契約，Engineer 若需調整須回報主 agent）
- 模組 `src/shared/backup-name.ts` 匯出（本 Issue 建立，15a 沿用）：
  - `backupFileName(base: string, now: Date, exists: (fileName: string) => boolean): string`：回傳 `base.corrupt-YYYYMMDD-HHmmss.json`（本地時間）；`exists` 回報已存在時依序改用 `-2`、`-3`… 直到不存在。
  - `isMapLogBackup(fileName: string): boolean`：依上方錨定格式判斷。

## 錯誤與邊界情境

| 情境 | 輸入／狀態 | 預期行為 | 顯示訊息 |
|---|---|---|---|
| 第一次損毀 | `hunger-map-log.json` 非 JSON、沒有舊檔 | 直接進主畫面；改名為舊檔；新建空紀錄 | 無 |
| 再次損毀 | 已有 1 份紀錄舊檔、新紀錄檔又損毀 | 刪前一份 → 改名這一份 → 新建空紀錄；始終 1 份舊檔 | 無 |
| 讀不到（被鎖住） | 紀錄檔讀檔回報 `EBUSY` 等 | 比照損毀處理 | 依處理結果 |
| 刪不掉前一份（P4） | 前一份舊檔被鎖住 | 停止處理；兩個檔案都不動；暫停寫入 | 提示列「地圖開啟紀錄暫停寫入」 |
| 刪除回報成功但檔名還在 | Windows 延遲刪除 | 視為刪除失敗，同 P4 | 同上 |
| 改名失敗（P7） | 前一份已刪、這次損毀檔改名失敗 | 停止處理；損毀檔留在原檔名；不重建；暫停寫入 | 同上 |
| 暫停期間點擊結果 | 旗標成立 | 地圖照常開啟；不讀不寫紀錄檔、不建新檔 | 無 |
| 暫停期間新增餐點 | 旗標成立 | 照常成功 | 無 |
| 重試成功 | 障礙解除後按「重試」 | 完成輪替與重建；解除暫停 | 「已恢復記錄地圖開啟紀錄」4 秒後消失 |
| 重試仍失敗 | 障礙未解除 | 提示列保留，焦點留在「重試」 | 「仍無法處理。」＋原內文 |
| 關閉提示 | 按 ✕ | 提示列隱藏，仍暫停寫入；下次開啟再處理 | 無 |
| 餐點庫備份同資料夾 | 資料夾有 `hunger-meals.corrupt-20261201-080000.json` | 輪替時完全不碰它 | 無 |
| 餐點庫讀取失敗 | 錯誤畫面期間 | 不處理紀錄檔 | 錯誤畫面屬 15a／15b |
| 打包版本設了故障注入變數 | `app.isPackaged === true` 且有 `HUNGER_TEST_FAULTS` | `testOverrides` 回傳空 faults，流程照真實結果 | 無 |

## 驗收條件

- **AC-1**：Given 餐點庫正常、`hunger-map-log.json` 已損毀且資料夾中沒有紀錄舊檔，When 我開啟 App，Then 不出現錯誤畫面、直接進主畫面，餐點庫完整、可以正常轉盤；資料夾中有一個 `hunger-map-log.corrupt-YYYYMMDD-HHmmss.json`，內容與損毀檔相同；之後點擊結果會寫入新的紀錄（US-07 AC10）。
- **AC-2**：Given 資料夾中已有 1 份紀錄舊檔與 1 份餐點庫舊檔 `hunger-meals.corrupt-20261201-080000.json`，且新的紀錄檔又損毀，When 我開啟 App，Then 前一份紀錄舊檔被刪除、這次的損毀檔改名保留，資料夾中只有 1 份紀錄舊檔；餐點庫舊檔仍在、內容不變（US-07 AC11 前段、SEC-D #1）。
- **AC-3**：Given 已有 1 份紀錄舊檔、新的紀錄檔又損毀，且前一份紀錄舊檔刪不掉，When 我開啟 App，Then 主畫面照常出現，頁首下方出現提示列「地圖開啟紀錄暫停寫入」與「重試」；前一份舊檔與損毀檔的內容（hash）都不變，資料夾沒有新增任何檔案；這段期間點擊結果仍開啟 Google Maps 但不寫入紀錄、不建立新檔，新增餐點照常成功；提示列只有固定文字，沒有路徑、程式名稱或例外訊息（US-07 AC11 P4、P5，SEC-D #4、SEC-E #4）。
- **AC-4**：Given 已有 1 份紀錄舊檔、新的紀錄檔又損毀，前一份刪除成功但這次損毀檔改名失敗，When 處理停止，Then 同樣顯示提示列並暫停寫入，不重建紀錄檔，損毀內容仍在 `hunger-map-log.json`；When 我在障礙解除後按「重試」，Then 損毀檔改名保留、建立新的空紀錄，提示列改為「已恢復記錄地圖開啟紀錄」並在 4 秒後消失，之後點擊結果會寫入紀錄（US-07 AC11 P7）。
- **AC-5**：Given 提示列顯示中、障礙尚未解除，When 我按「重試」，Then 按鈕顯示「重試中…」並停用，結束後提示列保留、內文前加「仍無法處理。」、焦點在「重試」；When 我按「關閉提示」，Then 提示列消失，但點擊結果仍不寫入紀錄；When 我關閉並重開 App，Then 依同一流程再處理一次（README §8.7）。
- **AC-6**：Given 檔名清單，When 呼叫 `isMapLogBackup`，Then 只有 `hunger-map-log.corrupt-20261221-120000.json` 與 `hunger-map-log.corrupt-20261221-120000-2.json` 回傳 true；`hunger-meals.corrupt-20261221-120000.json`、`hunger-map-log.json`、`hunger-map-log.corrupt-x.json`、`xhunger-map-log.corrupt-20261221-120000.json`、`hunger-map-log.corrupt-20261221-120000.json.bak` 都回傳 false（SEC-D #1）。
- **AC-7**：Given `exists` 回報 `hunger-map-log.corrupt-20261221-120000.json` 已存在，When 以同一秒的時間呼叫 `backupFileName('hunger-map-log', now, exists)`，Then 回傳 `hunger-map-log.corrupt-20261221-120000-2.json`（SEC-C #1）。

## 驗收測試

- **AC-1** → integration：`tests/acceptance/e2e/map-log-backup.spec.ts` › `紀錄檔損毀時改名保留並重建且不擋主畫面`
- **AC-2** → integration：`tests/acceptance/e2e/map-log-backup.spec.ts` › `再次損毀時只留最新一份紀錄舊檔且不碰餐點庫舊檔`
- **AC-3** → integration：`tests/acceptance/e2e/map-log-backup.spec.ts` › `刪不掉前一份舊檔時停止處理並暫停寫入且不擋主畫面`（故障注入方式見 01 契約）
- **AC-4** → integration：`tests/acceptance/e2e/map-log-backup.spec.ts` › `改名失敗時停止處理且重試後完成`（故障注入方式見 01 契約）
- **AC-5** → integration：`tests/acceptance/e2e/map-log-backup.spec.ts` › `提示列重試仍失敗與關閉提示的行為`
- **AC-6** → unit：`tests/acceptance/unit/backup-name.test.ts` › `isMapLogBackup 只認錨定的紀錄舊檔格式`
- **AC-7** → unit：`tests/acceptance/unit/backup-name.test.ts` › `紀錄舊檔檔名衝突時加序號`

## 平台驗證

- [ ] Windows 11 x64：手動破壞紀錄檔兩次，資料夾中始終只有 1 份紀錄舊檔，餐點庫舊檔不受影響；在另一個程式開著前一份舊檔時重開 App，出現提示列且主畫面可正常使用

## Definition of Done

- [ ] QA 已寫的 `tests/acceptance/` 驗收測試全部通過（Engineer 不得修改這些測試；與 Issue 不一致時回報主 agent）
- [ ] QA 驗收測試已 commit 在本 Issue 的 feature branch，Engineer 在同一分支實作、同一個 PR 合併；PR 中 QA commit 之後 `tests/acceptance/` 沒有被修改（裁決 N4）
- [ ] Engineer 自己的單元測試（`tests/unit/`）已補齊
- [ ] 單元測試覆蓋率符合專案門檻
- [ ] Lint 通過
- [ ] 開 PR 前資安檢查無問題（特別確認 SEC-D #1–#4 的刪除範圍、處理順序與暫停旗標）
- [ ] 資安檢查員已複查：打包後的版本一定不會啟用 `HUNGER_TEST_FAULTS`（Amber 2026-12-22 裁決 D3）
- [ ] PR 已經人工審核並合併

## 不在本次範圍

- 紀錄的寫入、10 筆上限與 App 執行中途損毀的處理：見 `14a-map-open-log.md`。
- 餐點庫舊檔的命名與「永不刪除」驗收：見 `15a-load-error-reset.md`。
- 依天數清理紀錄舊檔：PRD v0.8 已取消（Spec 裁決 Q1 連帶），不實作。
- 提示列出現時轉盤直徑的計算：公式在 `16a-window-narrow-layout.md`；本 Issue 只要求提示列在版面流內、不蓋住按鈕。
