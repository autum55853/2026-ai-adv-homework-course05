# 餐點庫讀不到或損毀時顯示錯誤畫面並可重試或保留舊檔後重新開始

## 功能說明

開啟 App 時若餐點庫檔讀不到或已損毀，App 不可默默清空、當成新使用者；要用錯誤畫面告訴使用者發生了什麼、說明沒有清除任何資料，並提供「重試」與「保留舊檔後重新開始」（舊檔改名保留、不刪除）。這張 Issue 同時建立錯誤畫面的共用版型與「錯誤畫面期間禁止寫入」，15b 的「找不到餐點資料」沿用。

## 關聯

- PRD：docs/pm/prd.md v0.8.1 §6 F7（讀取失敗）；§7「資料安全」「視窗」；G2；§9.2 C1；附錄 R5
- User Story：US-07 AC6、AC7、AC8，以及 AC11 最後一段（舊餐點庫檔不自動刪除）；US-08 AC7（資料讀取失敗畫面的窄版）
- 設計稿：docs/design/exports/23-data-load-error.png（資料讀取失敗）、24-data-reset-confirm.png（重新開始・再確認）、56-narrow-data-load-error.png、57-narrow-data-reset-confirm.png（窄版）；docs/design/README.md §4.5（重新開始後再顯示引導）、§4.8、§8.3「對話框」最後一點
- 相依 Issue：12-onboarding.md、14b-map-log-backup-rotation.md
- 開工前置（QA 關卡，裁決 Q2、N4、N5）：QA 先寫好本 Issue「驗收測試」欄位列出的 `tests/acceptance/` 測試，commit 到本 Issue 的 feature branch 並在 Issue 留言寫明分支名稱，完成後加 `qa-ready`；主 agent 確認直接相依已合併後再加 `ready`，Engineer 才可領取，並在同一分支實作（流程見 README §4）
- 資安約束來源：`docs/security/2026-12-18-pr-uiux-design.md`「給 Spec／Engineer 階段的資安備註」第 3 點（SEC-B #3）、`docs/security/2026-12-18-pr-prd-v0.7.md`（SEC-C #1、#2、#8）、`docs/security/2026-12-16-pr-pm-docs.md`（SEC-A #5）、`docs/security/2026-12-21-pr-prd-v0.8.md`（SEC-D #6）、`docs/security/2026-12-21-pr-uiux-v0.8.md`（SEC-E #1）

## 優先級與估點

- 優先級：P1 重要
- 估點：3

## 規則或規格

**觸發條件**（PRD F7、§7「資料安全」、C1；SEC-D #6）
- `hunger-meals.json` 讀檔錯誤不是 `ENOENT`（例如權限不足、被鎖住、位置是資料夾），或非 JSON、或不符 schema（任一筆名稱或時段不合規即整份視為損毀，不略過壞筆數；Spec 解讀，裁決 Q15 同意）→ 以讀取失敗畫面取代主畫面。不論引導狀態。
- 讀檔錯誤碼是 `ENOENT`：引導未完成 → 第一次使用（12）；引導已完成 → 「找不到餐點資料」（15b）。
- 「不存在」只認 `ENOENT`；不可用 `existsSync` 或接住所有錯誤的寫法判斷（SEC-D #6）。
- 地圖開啟紀錄或引導設定檔損毀不進錯誤畫面（分別見 14b、12）。

**錯誤畫面共用規則**（15b 沿用）
- 頁首只顯示品牌（無時段分頁、無操作引導）。
- 顯示的資料檔路徑由 main process 以 `path.join(app.getPath('userData'), 'hunger-meals.json')` 組出，透過一個專用 IPC 提供；不可取錯誤物件的 `error.path` 或 `error.message`，也不可從設定檔或 renderer 傳入的值組路徑（SEC-B #3、SEC-E #1）。路徑用 `textContent` 顯示，斷行只靠 CSS `overflow-wrap: anywhere`，不可插入 HTML（SEC-E #1）。
- 不顯示 stack trace、錯誤代碼或原始例外訊息（SEC-B #3、SEC-C #8）。
- **錯誤畫面期間禁止寫入**（SEC-C #2）：main process 拒絕所有寫入的 IPC（餐點庫、引導設定檔、地圖開啟紀錄），也不進行紀錄檔的開啟時處理（14b），避免建出空的餐點庫蓋掉原檔。
- 「重試」只重新讀檔，不寫入任何檔案；讀到的內容一樣先驗 schema（SEC-C #2）。

**讀取失敗畫面**（設計稿 23；G2）
- 卡片：警示圖示；標題「讀不到你的餐點資料」；內文「Hunger 開啟時無法讀取這台電腦上的餐點庫，檔案可能已損毀，或暫時無法存取。」；強調框（`lucide:shield-check`）「Hunger 沒有清除任何資料，也沒有自動建立空白的餐點庫。」；「資料檔位置」與實際路徑；按鈕「重試」（主要、預設焦點）與「保留舊檔後重新開始」（`lucide:file-plus`）；註腳「選擇「重新開始」前會再確認一次；舊檔會改名保留，不會刪除。」
- 「重試」：成功就進主畫面；失敗就停在本畫面（US-07 AC7）。
- 「保留舊檔後重新開始」先出現確認對話框（設計稿 24）：標題「保留舊檔並重新開始？」；三步說明「把讀不到的舊資料檔改名保留在原資料夾，不會刪除。」「建立一份新的空白餐點庫，並重新顯示操作引導。」「之後若要找回舊資料，舊檔仍在下面的位置。」；強調框「舊檔會改名為」與實際檔名、路徑；按鈕「取消」（預設焦點）與「保留舊檔並重新開始」；右上 ✕；Esc 等同取消。
- 舊檔新名稱由 main process 以 14b 建立的 `backupFileName('hunger-meals', now, exists)` 產生：`hunger-meals.corrupt-YYYYMMDD-HHmmss.json`（本地時間），已存在就加序號 `-2`、`-3`…，不可覆蓋先前的備份（SEC-C #1）。確認時實際使用的檔名須與對話框顯示的相同；若確認當下該名稱已被占用，改用加序號的名稱（暫定值，Amber 2026-12-21 接受）。
- IPC 只傳「確認重設」這個動作，不傳路徑或檔名（SEC-B #3）。
- 確認後依序：舊餐點庫檔改名保留在同一資料夾 → 建立新的空白餐點庫 → 引導狀態重設為未完成，進主畫面並顯示操作引導（README §4.5「視同第一次開啟」、§8.6 最後一點）。
- **改名失敗就停止**（例如 `EBUSY`、`EPERM`）：不建立空白餐點庫、不重設引導狀態，關閉確認對話框、留在讀取失敗畫面，以固定文字告知「無法保留舊檔，資料沒有變更。請關閉可能正在使用這個檔案的程式後再試一次。」（文字為暫定值，待 UI/UX 確認），不顯示 `error.message`、錯誤代碼或路徑以外的例外細節（SEC-C #1、#2、#4）。使用者可再按「重試」或「保留舊檔後重新開始」。
- 取消：回到錯誤畫面，什麼都沒變。

**保留規則**
- 地圖開啟紀錄不受重新開始影響（Spec 解讀，Amber 2026-12-21 同意，裁決 Q10）。
- 改名保留的舊**餐點庫檔**永不自動刪除；紀錄舊檔的輪替（14b）不可動到它（PRD §7「資料安全」、US-07 AC11 最後一段）。
- 若之後加「開啟資料夾」按鈕，須用 `shell.showItemInFolder` 搭配 main 算出的路徑（SEC-B #3）；本 Issue 不做此按鈕。

**窄版**（README §8.3「對話框」最後一點；設計稿 56、57）
- 錯誤頁卡片撐滿內容欄（`min(W − 32, 640)`）、內距 20；「重試」與「保留舊檔後重新開始」改為整列堆疊，主要在上；路徑任意斷行；卡片超過一屏時整頁垂直捲動，不出現水平捲軸。
- 確認對話框沿用 03 的對話框共用窄版規則。

**驗收測試介面**（供 `tests/acceptance/unit`，路徑與簽名為測試契約）
- 沿用 14b 建立的 `src/shared/backup-name.ts` 的 `backupFileName`；本 Issue 以 `base = 'hunger-meals'` 驗收序號規則。

## 錯誤與邊界情境

| 情境 | 輸入／狀態 | 預期行為 | 顯示訊息 |
|---|---|---|---|
| 檔案非 JSON | `hunger-meals.json` 內容為亂碼 | 讀取失敗畫面；檔案內容不變 | 「讀不到你的餐點資料」 |
| schema 不符 | 某筆名稱 9 字或時段值未知 | 讀取失敗畫面；不略過或修正該筆 | 同上 |
| 讀檔錯誤不是 ENOENT | 位置是資料夾、引導已完成 | 讀取失敗畫面（不是「找不到餐點資料」） | 同上 |
| 重試仍失敗 | 檔案仍損毀時按重試 | 停在錯誤畫面，檔案不變 | 同上 |
| 重試成功 | 修好檔案後按重試 | 進主畫面，餐點庫完整 | 無 |
| 重新開始取消 | 確認對話框按取消／✕／Esc | 回到錯誤畫面，什麼都沒變 | 「讀不到你的餐點資料」 |
| 重新開始確認 | 按「保留舊檔並重新開始」 | 舊檔改名保留；空白餐點庫；顯示引導 | 引導「先選時段」 |
| 已有同名備份 | 同一秒內第二次重新開始 | 新備份加 `-2`，舊備份不被覆蓋 | 無 |
| 改名失敗 | 確認重新開始時舊檔被其他程式鎖住（`EBUSY`、`EPERM`） | 停止：不建空白餐點庫、不重設引導，留在讀取失敗畫面；原檔不變、不新增檔案 | 「無法保留舊檔，資料沒有變更。…」（暫定） |
| 錯誤畫面期間的寫入 | 任何寫入 IPC（餐點、設定、紀錄） | main 拒絕 | 無 |
| 舊餐點庫備份很久 | 備份檔修改時間超過 10 天 | 仍保留，不被刪除 | 無 |
| 窄版錯誤頁 | 視窗外框 480×600 | 卡片撐滿內容欄、按鈕堆疊、路徑斷行 | 同桌面文字 |

## 驗收條件

- **AC-1**：Given `hunger-meals.json` 讀不到或已損毀，When 我開啟 App，Then 出現「讀不到你的餐點資料」錯誤畫面，說明「Hunger 沒有清除任何資料，也沒有自動建立空白的餐點庫。」並提供「重試」與「保留舊檔後重新開始」；資料檔內容與開啟前逐位元組相同（US-07 AC6）。
- **AC-2**：Given 讀取失敗畫面出現，When 我按「重試」且這次讀取成功，Then 正常進入主畫面，餐點庫完整；When 重試仍失敗，Then 仍停在讀取失敗畫面，資料不被清除（US-07 AC7）。
- **AC-3**：Given 讀取失敗畫面出現，When 我按「保留舊檔後重新開始」，Then 先出現確認對話框並顯示舊檔將改成的檔名；When 我取消，Then 回到讀取失敗畫面，資料目錄完全沒變；When 我確認，Then 舊資料檔以對話框顯示的名稱改名保留在同一資料夾、內容不變，App 以新的空白餐點庫開啟並顯示操作引導（US-07 AC8）。
- **AC-4**：Given 讀取失敗畫面顯示中，When renderer 呼叫任何寫入餐點庫、引導設定或地圖紀錄的 API，Then main 一律拒絕，資料目錄沒有新增或修改任何檔案（SEC-C #2）。
- **AC-5**：Given 讀取失敗畫面與確認對話框，When 我查看畫面文字，Then 路徑為實際的資料檔位置，沒有 stack trace、錯誤代碼或原始例外訊息。
- **AC-6**：Given 已有 `hunger-meals.corrupt-20261219-120000.json`，When 以同一秒的時間呼叫 `backupFileName('hunger-meals', now, exists)`，Then 回傳 `hunger-meals.corrupt-20261219-120000-2.json`，原有備份內容不變。
- **AC-7**：Given 餐點庫因「保留舊檔後重新開始」被改名保留，When 經過 10 天以上再開啟 App，或之後紀錄檔又損毀，Then 舊餐點庫檔仍在電腦裡，沒有被自動刪除（US-07 AC11 最後一段）。
- **AC-8**：Given 首次使用引導已完成，且 `hunger-meals.json` 的位置是一個資料夾（讀檔錯誤不是 `ENOENT`），When 我開啟 App，Then 出現「讀不到你的餐點資料」畫面，資料夾與其內容沒有被改動（SEC-D #6）。
- **AC-9**：Given 視窗外框為 480×600，When 依序顯示讀取失敗畫面與其確認對話框，Then 標題、說明、路徑與按鈕都看得到也按得到，錯誤頁的按鈕整列堆疊（主要在上），頁面只出現垂直捲軸（設計稿 56、57、US-08 AC7）。
- **AC-10**：Given 讀取失敗畫面且舊餐點庫檔被鎖住、無法改名，When 我確認「保留舊檔並重新開始」，Then 留在讀取失敗畫面並只顯示固定文字（沒有 `error.message`、錯誤代碼），原檔 hash 不變，資料夾沒有新增任何檔案（沒有空白餐點庫、沒有 `hunger-meals.corrupt-*`），`hunger-settings.json` 內容不變（SEC-C #1、#2）。

## 驗收測試

- **AC-1** → integration：`tests/acceptance/e2e/load-error.spec.ts` › `餐點庫損毀時顯示錯誤畫面且檔案不變`
- **AC-2** → integration：`tests/acceptance/e2e/load-error.spec.ts` › `重試成功進主畫面失敗則停留`
- **AC-3** → integration：`tests/acceptance/e2e/load-error.spec.ts` › `保留舊檔後重新開始需確認且舊檔改名保留`
- **AC-4** → integration：`tests/acceptance/e2e/load-error.spec.ts` › `讀取失敗畫面期間拒絕所有寫入`
- **AC-5** → integration：`tests/acceptance/e2e/load-error.spec.ts` › `錯誤畫面不顯示例外細節`
- **AC-6** → unit：`tests/acceptance/unit/meal-backup-name.test.ts` › `餐點庫備份檔名衝突時加序號`
- **AC-7** → integration：`tests/acceptance/e2e/load-error.spec.ts` › `舊餐點庫備份不會被自動刪除`（將備份檔修改時間設為 11 天前，並讓紀錄檔損毀後啟動 App 檢查）
- **AC-8** → integration：`tests/acceptance/e2e/load-error.spec.ts` › `讀檔錯誤不是 ENOENT 時顯示讀取失敗畫面`（在暫存資料目錄建立名為 `hunger-meals.json` 的資料夾）
- **AC-9** → integration：`tests/acceptance/e2e/load-error.spec.ts` › `窄版讀取失敗畫面與確認對話框完整顯示`（以 01 契約的視窗尺寸手段把外框設為 480×600）
- **AC-10** → integration：`tests/acceptance/e2e/load-error.spec.ts` › `重新開始時舊檔改名失敗就停止且不寫入空白餐點庫`（以唯讀屬性或另一程序持有檔案造成改名失敗，方式由 QA 依 Windows 實測選定）

## 平台驗證

- [ ] Windows 11 x64：手動破壞 `%APPDATA%` 下的餐點庫檔後開啟 App，畫面同設計稿 23、24；重新開始後舊檔仍在原資料夾
- [ ] QA 截圖或回報要進公開 repo 前，遮蔽畫面上的實際路徑（含 Windows 使用者名稱；SEC-C #8、SEC-E #1）

## Definition of Done

- [ ] QA 已寫的 `tests/acceptance/` 驗收測試全部通過（Engineer 不得修改這些測試；與 Issue 不一致時回報主 agent）
- [ ] QA 驗收測試已 commit 在本 Issue 的 feature branch，Engineer 在同一分支實作、同一個 PR 合併；PR 中 QA commit 之後 `tests/acceptance/` 沒有被修改（裁決 N4）
- [ ] Engineer 自己的單元測試（`tests/unit/`）已補齊
- [ ] 單元測試覆蓋率符合專案門檻
- [ ] Lint 通過
- [ ] 開 PR 前資安檢查無問題（特別確認 SEC-C #2、SEC-D #6、SEC-E #1）
- [ ] 資安檢查清單已確認：舊檔改名失敗時不寫入空白餐點庫、不重設引導
- [ ] PR 已經人工審核並合併

## 不在本次範圍

- 引導已完成但餐點庫檔不存在的「找不到餐點資料」畫面、重試與重新開始：見 `15b-data-missing.md`。
- 地圖開啟紀錄舊檔的處理（只留最新 1 份、P4／P7 提示列）：見 `14b-map-log-backup-rotation.md`。
- 「引導已完成」的判斷與設定檔損毀時的處理：見 `12-onboarding.md`。
- 「開啟資料夾」按鈕：設計稿沒有。
- 自動修復損毀資料、只略過壞掉的筆數：違反 PRD §7「不可默默清空」，不做。
- 匯入／匯出、備份功能：PRD §8 排除。
