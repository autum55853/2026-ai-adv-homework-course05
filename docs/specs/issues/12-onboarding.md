# 第一次開啟時以操作引導教使用者新增餐點與轉盤

## 功能說明

第一次開啟 Hunger 時餐點庫是空的，使用者不看說明文件也要知道怎麼開始：App 自動顯示 3 步聚光燈引導（時段 → 新增餐點 → 轉盤與開地圖），結束後直接開啟新增表單；之後可隨時從頁首「操作引導」重看。引導是否完成記在本機，也是 App 判斷「餐點庫檔不存在時算第一次使用還是資料不見」的唯一依據。

## 關聯

- PRD：docs/pm/prd.md v0.8.1 §3 KR1；§6 F6（首次使用引導）、F7（餐點庫檔不存在）；§7「資料安全」（第一次使用的判斷）；§9.1 Q5、Q19；§9.3 Spec 裁決 Q4（已推翻）；§10 第 2 點
- User Story：US-06 AC6；US-08 AC3；US-07 AC13，以及 AC12 的判斷部分（錯誤畫面由 15b 驗收）
- 設計稿：docs/design/exports/07-onboarding-1-periods.png（1／3 先選時段）、08-onboarding-2-add.png（2／3 新增餐點）、09-onboarding-3-spin.png（3／3 轉盤決定）、10-empty-after-onboarding.png（引導後空餐點庫）；docs/design/README.md §4.4 例外、§4.5、§8.6
- 相依 Issue：05-not-enough-guidance.md
- 開工前置（QA 關卡，裁決 Q2、N4、N5）：QA 先寫好本 Issue「驗收測試」欄位列出的 `tests/acceptance/` 測試，commit 到本 Issue 的 feature branch 並在 Issue 留言寫明分支名稱，完成後加 `qa-ready`；主 agent 確認直接相依已合併後再加 `ready`，Engineer 才可領取，並在同一分支實作（流程見 README §4）
- 資安約束來源：`docs/security/2026-12-18-pr-uiux-design.md`「給 Spec／Engineer 階段的資安備註」第 4 點（SEC-B #4）、`docs/security/2026-12-16-pr-pm-docs.md`（SEC-A #5）、`docs/security/2026-12-18-pr-prd-v0.7.md`（SEC-C #2）、`docs/security/2026-12-21-pr-prd-v0.8.md`（SEC-D #6）

## 優先級與估點

- 優先級：P1 重要
- 估點：3

## 規則或規格

**自動顯示條件與第一次使用的判斷**（PRD F7、§7「資料安全」；Amber 2026-12-21 推翻 Spec 裁決 Q4）
- 是否為第一次使用，**只依「首次使用引導是否已完成」的紀錄判斷**（PRD §7「資料安全」）。
- 自動顯示條件：引導尚未完成，且餐點庫是空的（README §4.5）。
- 餐點庫檔不存在（讀檔錯誤碼 `ENOENT`，判斷方式見 03；SEC-D #6）時：
  - 引導**尚未完成** → 視為第一次使用，以空的餐點庫開啟並顯示引導，不進錯誤畫面（US-07 AC13）。
  - 引導**已完成** → 算「讀不到」：進入 03 的「讀取失敗」狀態（main 拒絕所有寫入，不以空白餐點庫開啟、不顯示引導）；畫面是錯誤畫面「找不到餐點資料」，屬 `15b-data-missing.md`（US-07 AC12）。
- 讀檔錯誤不是 `ENOENT`（例如檔案被鎖住、位置是資料夾）時，不論引導狀態都是讀取失敗，**不可**因為引導未完成就當成第一次使用（SEC-D #6：設定檔損毀會被視為引導未完成，若此時把被鎖住的餐點庫誤判成不存在，第一次新增就會蓋掉真的餐點庫）。

**三步聚光燈**（遮罩 `#1C1917` 55%，聚光處不被遮罩），每步有步驟膠囊「n／3」與標題：
  1. 「先選時段」（聚光時段分頁）：「Hunger 開啟時會依電腦時間自動選好時段（例如 12:00 會停在「午餐」），你也可以隨時點這裡切換。數字是該時段目前的餐點數。」按鈕「略過引導」「下一步」。
  2. 「新增餐點」（聚光「新增餐點」按鈕）：「每個時段至少要 3 個餐點才能轉盤。按「新增餐點」輸入名稱（最多 8 個字）並勾選適合的時段；同一個餐點可以勾好幾個時段，不用重複輸入。」按鈕「略過引導」「上一步」「下一步」。
  3. 「轉盤決定」（聚光結果區右側的轉盤按鈕）：「補滿 3 個餐點後，按結果區右邊的「轉盤！」，Hunger 會隨機選出一個。點結果的左半邊，就會用瀏覽器開啟 Google Maps 搜尋這個餐點。之後可從右上角「操作引導」再看一次。」按鈕「略過引導」「上一步」「開始新增餐點」。
- 「開始新增餐點」結束引導並開啟新增表單（預勾目前時段）。「略過引導」與 Esc 結束引導、不開表單。
- 鍵盤：Tab 只在說明卡內循環；Esc 等同「略過引導」（README §4.5）。
- 引導結束後，四個時段都顯示「還差 3 個」（設計稿 10）；**不為目前時段跳不足彈窗**，切到其他時段時仍依 05 規則 1 跳窗（README §4.4 例外）。
- 頁首「操作引導」按鈕可隨時重看（轉動中停用，見 04）；重看不受餐點庫是否為空限制。

**完成狀態的保存**（SEC-B #4、SEC-A #5、SEC-C #2）
- 按「略過引導」、Esc 或「開始新增餐點」都記為已完成（Spec 解讀，Amber 2026-12-21 同意，裁決 Q12）。引導中途關閉 App 不記錄，下次開啟再顯示。
- 引導狀態存在 `app.getPath('userData')` 下固定檔名 `hunger-settings.json`（檔名為驗收測試契約），不接受 IPC 傳入路徑；原子寫入與讀取時 schema 驗證比照 03。
- 設定檔讀不到或損毀時：視為引導未完成（依上方條件決定是否顯示），**不可影響餐點庫，也不可把餐點庫覆寫成空的**，不顯示錯誤畫面（SEC-B #4）。
- 餐點庫處於讀取失敗狀態（含「引導已完成但餐點庫檔不存在」）時，不寫入設定檔（SEC-C #2；完整規則見 15a）。

## 錯誤與邊界情境

| 情境 | 輸入／狀態 | 預期行為 | 顯示訊息 |
|---|---|---|---|
| 第一次開啟 | 無任何資料檔 | 自動顯示引導第 1 步 | 「先選時段」 |
| 已完成後再開 | 設定檔記為已完成、餐點庫正常 | 不自動顯示 | 無 |
| 中途關閉 | 在第 2 步關閉 App | 下次開啟再顯示 | 「先選時段」 |
| 設定檔損毀、餐點庫空 | `hunger-settings.json` 非 JSON、餐點庫檔存在但沒有餐點 | 顯示引導；餐點庫不受影響 | 「先選時段」 |
| 設定檔損毀、餐點庫非空 | 同上但已有餐點 | 不自動顯示；餐點庫與轉盤正常 | 無 |
| 設定檔損毀、餐點庫檔不存在 | `hunger-settings.json` 非 JSON、`hunger-meals.json` 不存在（`ENOENT`） | 視為引導未完成 → 第一次使用：空餐點庫並顯示引導 | 「先選時段」 |
| 引導已完成、餐點庫檔不存在 | 設定檔記為已完成、`hunger-meals.json` 不存在 | 讀取失敗狀態：不以空白餐點庫開啟、不顯示引導、拒絕寫入 | 錯誤畫面「找不到餐點資料」（見 15b） |
| 設定檔損毀、餐點庫讀不到 | `hunger-settings.json` 非 JSON、`hunger-meals.json` 位置是資料夾 | 讀取失敗狀態，不當成第一次使用、不寫入任何檔案 | 錯誤畫面屬 15a |
| 引導結束後的目前時段 | 結束時停在午餐（0 個） | 不跳不足彈窗，頁內提示「還差 3 個」 | 「還差 3 個」 |
| 引導結束後切到其他時段 | 切到晚餐（0 個） | 依 05 規則跳窗一次 | 「晚餐還不能轉盤」 |
| 轉動中按操作引導 | 轉盤轉動 | 按鈕停用 | 無 |

## 驗收條件

- **AC-1**：Given 第一次開啟 App、餐點庫全空，When 畫面出現，Then 自動顯示 3 步操作引導，依序說明時段、新增餐點、轉盤與點結果開地圖；When 引導結束，Then 每個時段都顯示「還差 3 個」（US-06 AC6）。
- **AC-2**：Given 引導第 3 步，When 我按「開始新增餐點」，Then 引導結束並開啟新增表單、預勾目前時段，且不為目前時段跳不足彈窗。
- **AC-3**：Given 安裝後第一次開啟，When 我只依 App 內的引導操作，Then 能完成「新增 3 個餐點 → 轉盤 → 看到結果」，不需要看任何說明文件（US-08 AC3、PRD KR1）。
- **AC-4**：Given 我已完成或略過引導，When 我關閉並重新開啟 App，Then 不再自動顯示引導；When 我按頁首「操作引導」，Then 引導從第 1 步重新顯示。
- **AC-5**：Given 引導顯示中，When 我按 Esc 或「略過引導」，Then 引導結束；When 我在任一步按 Tab，Then 焦點只在說明卡內循環。
- **AC-6**：Given 餐點庫有資料但 `hunger-settings.json` 已損毀，When 我開啟 App，Then 不出現錯誤畫面，餐點庫完整、可以正常轉盤，餐點庫檔內容未被改寫。
- **AC-7**：Given 引導已完成，且 `hunger-meals.json` 不存在，When 我開啟 App 並嘗試新增餐點，Then 不顯示引導、不以可新增的空白餐點庫運作，資料目錄沒有建立 `hunger-meals.json`，`hunger-settings.json` 內容不變（US-07 AC12 判斷部分；錯誤畫面見 15b）。
- **AC-8**：Given 引導尚未完成（`hunger-settings.json` 不存在或已損毀），且 `hunger-meals.json` 不存在，When 我開啟 App，Then 不出現錯誤畫面，以空的餐點庫開啟並顯示首次使用引導（US-07 AC13）。
- **AC-9**：Given `hunger-settings.json` 已損毀，且 `hunger-meals.json` 的位置是一個資料夾（讀檔錯誤不是 `ENOENT`），When 我開啟 App，Then 不顯示引導、不當成第一次使用，任何寫入都被拒絕，該資料夾與設定檔都沒有被改動（SEC-D #6）。

## 驗收測試

- **AC-1** → integration：`tests/acceptance/e2e/onboarding.spec.ts` › `第一次開啟顯示三步引導且結束後各時段還差三個`
- **AC-2** → integration：`tests/acceptance/e2e/onboarding.spec.ts` › `開始新增餐點結束引導並開啟表單且不跳窗`
- **AC-3** → integration：`tests/acceptance/e2e/onboarding.spec.ts` › `只靠引導完成新增三個轉盤看到結果`；手動步驟：1. Windows 11 全新資料目錄開啟 App。2. 不看文件，依引導操作。預期：3 分鐘內看到轉盤結果（KR1，由 Amber 驗收）
- **AC-4** → integration：`tests/acceptance/e2e/onboarding.spec.ts` › `完成後不再自動顯示且可從操作引導重看`
- **AC-5** → integration：`tests/acceptance/e2e/onboarding.spec.ts` › `Esc 與略過結束引導且 Tab 在說明卡內循環`
- **AC-6** → integration：`tests/acceptance/e2e/onboarding.spec.ts` › `設定檔損毀不影響餐點庫`
- **AC-7** → integration：`tests/acceptance/e2e/onboarding.spec.ts` › `引導已完成但餐點庫檔不存在時不以空白餐點庫開啟`
- **AC-8** → integration：`tests/acceptance/e2e/onboarding.spec.ts` › `引導未完成且餐點庫檔不存在時視為第一次使用`
- **AC-9** → integration：`tests/acceptance/e2e/onboarding.spec.ts` › `設定檔損毀且餐點庫讀不到時不當成第一次使用`（在暫存資料目錄建立名為 `hunger-meals.json` 的資料夾）

## 平台驗證

- [ ] Windows 11 x64：全新資料目錄開啟 App，引導三步與設計稿 07–09 一致，結束後畫面同設計稿 10
- [ ] Windows 11 x64：完成引導後手動把 `%APPDATA%` 下的 `hunger-meals.json` 移走再開啟，App 不以空白餐點庫開啟

## Definition of Done

- [ ] QA 已寫的 `tests/acceptance/` 驗收測試全部通過（Engineer 不得修改這些測試；與 Issue 不一致時回報主 agent）
- [ ] QA 驗收測試已 commit 在本 Issue 的 feature branch，Engineer 在同一分支實作、同一個 PR 合併；PR 中 QA commit 之後 `tests/acceptance/` 沒有被修改（裁決 N4）
- [ ] Engineer 自己的單元測試（`tests/unit/`）已補齊
- [ ] 單元測試覆蓋率符合專案門檻
- [ ] Lint 通過
- [ ] 開 PR 前資安檢查無問題
- [ ] PR 已經人工審核並合併

## 不在本次範圍

- 第一次開啟附範例餐點：PRD §8 排除。
- 「找不到餐點資料」與「讀不到你的餐點資料」的錯誤畫面、重試、重新開始（含「損毀後重新開始會重新顯示引導、找不到資料後重新開始不顯示引導」）：見 `15a-load-error-reset.md`（讀不到或損毀）與 `15b-data-missing.md`（找不到餐點資料）。
- 窄版引導（說明卡寬度、放在目標上方或下方、步驟 2 在窄版改指結果區的「新增〇〇餐點」，設計稿 53–55）：依賴窄版主畫面，見 `16b-onboarding-narrow-light-offline.md`。
- 安裝流程與 SmartScreen：屬 Launch 階段（US-08 AC1）。
