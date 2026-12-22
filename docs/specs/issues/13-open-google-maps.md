# 點擊轉盤結果用系統預設瀏覽器開啟 Google Maps 搜尋

## 功能說明

轉盤選出結果後，使用者點結果卡左半邊，就用系統預設瀏覽器開啟 Google Maps 搜尋這個餐點名稱，馬上找附近哪裡有。App 本身不定位、不呼叫任何 Google API；若叫不起瀏覽器，顯示錯誤並提供「複製餐點名稱」讓使用者自己搜尋。

## 關聯

- PRD：docs/pm/prd.md v0.8.1 §6 F9、F5（結果保留但不足 3 個仍可開地圖，Spec 裁決 Q5）；§7「對外連線」「離線」「視窗」；G8；§9.2 C5；附錄 R8、R9
- User Story：US-09 AC1、AC2、AC3、AC4、AC5、AC6、AC7、AC8、AC9；US-06 AC8（結果保留但不足 3 個時點擊開地圖）；US-08 AC7（開地圖失敗提示的窄版）
- 設計稿：docs/design/exports/04-result.png（結果卡左半邊 Google Maps 點擊區）、25-map-open-error.png（開啟失敗）、52-narrow-map-open-error.png（窄版開啟失敗）、29-result-kept-not-enough.png（結果保留但不足 3 個）、01-main-idle.png 與 03a-spin-start.png（未轉／轉動中無可點結果）；docs/design/README.md §4.2 停下後第 4 點、§4.3、§8.3「對話框」最後兩點、§8.4
- 相依 Issue：11-result-lifecycle.md
- 開工前置（QA 關卡，裁決 Q2、N4、N5）：QA 先寫好本 Issue「驗收測試」欄位列出的 `tests/acceptance/` 測試，commit 到本 Issue 的 feature branch 並在 Issue 留言寫明分支名稱，完成後加 `qa-ready`；主 agent 確認直接相依已合併後再加 `ready`，Engineer 才可領取，並在同一分支實作（流程見 README §4）
- 資安約束來源：`docs/security/2026-12-16-pr-pm-docs.md`（SEC-A）、`docs/security/2026-12-18-pr-prd-v0.7.md`（SEC-C）、`docs/security/2026-12-21-pr-uiux-v0.8.md`（SEC-E #6）

## 優先級與估點

- 優先級：P1 重要
- 估點：3

## 規則或規格

**網址組成**（PRD §7「對外連線」；SEC-A #1、#2；SEC-C #4）
- 網址固定為 `https://www.google.com/maps/search/?api=1&query=` 加上 `encodeURIComponent(餐點名稱)`；空格必須編成 `%20`，不可用 `URLSearchParams`（會編成 `+`）。
- 網址只在 **main process** 組出。preload 只暴露「以結果的餐點 id 與所屬時段開啟地圖」的 API；main 依 id 查出名稱，id 不存在或時段不是四個固定值時拒絕。IPC 不接受完整 URL。
- 呼叫 `shell.openExternal` 前再檢查組出的網址 protocol 為 `https:`、host 為 `www.google.com`，不符則不開啟。
- main process 必須在**呼叫當下**經由 `shell` 模組物件呼叫 `shell.openExternal`（不可在載入時解構成區域變數），讓驗收測試能以 `electronApp.evaluate` 替換它來模擬成功或失敗（測試契約）。
- 連結只帶餐點名稱；不帶時段、時間或地圖開啟紀錄（US-09 AC6）。
- 結果保留但該時段不足 3 個時（11 的第三種結果區），結果卡照常可點，流程與上方完全相同：一樣只傳餐點 id，由 main 查名稱、組網址（PRD F5、Spec 裁決 Q5；SEC-E #6）。
- main 依 id 查不到餐點時（例如結果卡尚未更新前餐點已被刪除）：不開地圖、不寫紀錄，renderer 顯示固定錯誤文字「找不到這個餐點，請再轉一次」（暫定值，待 UI/UX 確認；SEC-E #6 只要求固定文字，設計稿沒有這個畫面），樣式沿用開啟失敗提示但不提供「複製餐點名稱」。

**結果卡點擊區**（README §4.3，設計稿 04）
- 結果卡左側整塊是一個 `<button>`：內容為「〇〇就吃」、結果名稱與「在 Google Maps 搜尋 ↗」（`lucide:external-link`）；`aria-label="在 Google Maps 搜尋 X"`（X 為餐點名稱）。範圍從卡片左緣內 8px 到分隔線左側 16px，高 96px；hover 時 `#FFEDD5` 底與 12px 圓角、游標 pointer。
- 與右側「再轉一次」之間有 34px 不可點空隙（16px＋2px 分隔線＋16px），兩者點擊區不重疊；鍵盤順序為 Maps 點擊區 → 再轉一次，各自有焦點框。
- 轉盤停下後，焦點移到 Maps 點擊區（README §4.2 停下後第 4 點）。
- 未轉過或轉動中，結果區是不可點的虛線佔位（US-09 AC4）。
- 開啟後 App 停在原畫面、可繼續使用；不在 App 視窗內開啟任何網頁（SEC-A #4 的視窗限制維持）。

**開啟失敗**（G8、C5；設計稿 25）
- 「開啟失敗」只指 `shell.openExternal` 回報失敗（無法叫起瀏覽器）；斷網但瀏覽器有開，視為成功（C5）。App 不偵測網路、不檢查地圖是否載入（SEC-C #7）。
- 失敗時在結果卡上方出現錯誤提示（`role="alert"`，警示圖示）：標題「無法開啟瀏覽器搜尋 Google Maps」，內文「可以複製餐點名稱，自己貼到地圖或搜尋引擎。這次不會記錄為「查過地圖」。」；按鈕「複製餐點名稱」（`lucide:copy`，取得焦點）與「關閉」。
- 錯誤提示只用上述固定文字，不顯示 `error.message`（SEC-C #4）。
- 「複製餐點名稱」：preload 只暴露以餐點 id 為參數的 API，main 查出名稱後以 `clipboard.writeText` 寫入純文字；不暴露通用的剪貼簿讀寫 API，也不提供讀取剪貼簿（SEC-C #5）。若改用 renderer 端 `navigator.clipboard`，permission handler 只放行寫入。按下後按鈕文字變成「已複製」，固定顯示 2 秒後恢復「複製餐點名稱」（裁決 暫定6）。
- 開啟失敗時不寫入地圖開啟紀錄；紀錄本身屬 `14a-map-open-log.md`。
- 窄版（設計稿 52，README §8.3「對話框」）：錯誤提示寬同內容欄，放在結果卡正上方，不蓋住結果卡；按鈕放不下時堆疊。

**驗收測試介面**（供 `tests/acceptance/unit`，路徑與簽名為測試契約）
- 模組 `src/shared/maps-url.ts` 匯出 `buildMapsUrl(name: string): string`。

## 錯誤與邊界情境

| 情境 | 輸入／狀態 | 預期行為 | 顯示訊息 |
|---|---|---|---|
| 中文名稱 | 「牛肉麵」 | 開啟 `https://www.google.com/maps/search/?api=1&query=%E7%89%9B%E8%82%89%E9%BA%B5` | 無 |
| 空格與符號 | 「A&W 漢堡#1」 | query 為 `A%26W%20%E6%BC%A2%E5%A0%A1%231`，不被截斷或拆成其他參數 | 無 |
| 未轉過／轉動中 | 結果區為虛線佔位 | 沒有可點擊的結果 | 無 |
| 斷網 | 瀏覽器可叫起但沒網路 | 視為成功；App 不卡住、不顯示錯誤 | 無 |
| 叫不起瀏覽器 | `shell.openExternal` 回報失敗 | 顯示錯誤提示與複製按鈕；App 可繼續使用 | 「無法開啟瀏覽器搜尋 Google Maps」 |
| 複製名稱 | 錯誤提示中按「複製餐點名稱」 | 剪貼簿為該餐點名稱純文字；2 秒後按鈕文字恢復 | 按鈕變「已複製」 |
| 關閉錯誤提示 | 按「關閉」 | 提示消失，結果卡仍在可再點 | 無 |
| 偽造 IPC | renderer 傳入不存在的 id、未知時段或完整 URL | main 拒絕，不呼叫 `openExternal` | 無 |
| 無預設瀏覽器 | Windows 跳出「選擇開啟方式」而非回報失敗 | 視為系統行為；失敗路徑以替換 `shell.openExternal` 驗證（SEC-C「其他」備註） | 無 |
| 結果保留但不足 3 個 | 午餐剩 2 個、結果卡「牛肉麵」仍在 | 點擊後照常開啟 Google Maps 搜尋「牛肉麵」 | 無 |
| id 已不存在 | main 依 id 查不到餐點 | 不呼叫 `openExternal`、不寫紀錄 | 「找不到這個餐點，請再轉一次」（暫定） |
| 窄版開啟失敗 | 視窗外框 480×600 | 錯誤提示在結果卡正上方、不蓋住結果卡 | 「無法開啟瀏覽器搜尋 Google Maps」 |

## 驗收條件

- **AC-1**：Given 轉盤結果顯示「牛肉麵」，When 我點擊結果，Then 以 `shell.openExternal` 開啟 `https://www.google.com/maps/search/?api=1&query=%E7%89%9B%E8%82%89%E9%BA%B5`（US-09 AC1）。
- **AC-2**：Given 名稱「A&W 漢堡#1」，When 組出地圖網址，Then query 是 `A%26W%20%E6%BC%A2%E5%A0%A1%231`，整個網址只有 `api` 與 `query` 兩個參數（US-09 AC2）。
- **AC-3**：Given 我點擊結果，When 瀏覽器開啟，Then 是透過系統預設瀏覽器開啟，App 視窗網址不變、沒有開出新的 App 視窗，App 仍停在原畫面可繼續轉盤（US-09 AC3）。
- **AC-4**：Given 轉盤尚未轉過或正在轉動，When 我查看結果區，Then 沒有可點擊開啟地圖的元素（US-09 AC4）。
- **AC-5**：Given 電腦沒有連網且 `shell.openExternal` 成功，When 我點擊結果，Then App 不卡住、不顯示錯誤，視為開啟成功（US-09 AC5）。
- **AC-6**：Given 我使用 App 並點擊結果，When 觀察 App 的網路活動與傳給 `openExternal` 的參數，Then App 本身沒有任何對外請求，唯一的對外行為是這個只帶餐點名稱的 Google Maps 網址（US-09 AC6）。
- **AC-7**：Given `shell.openExternal` 回報失敗，When 我點擊結果「牛肉麵」，Then 顯示「無法開啟瀏覽器搜尋 Google Maps」與「複製餐點名稱」；When 我按「複製餐點名稱」，Then 剪貼簿內容是「牛肉麵」，按鈕顯示「已複製」約 2 秒後恢復「複製餐點名稱」；App 不卡住、仍可繼續使用（US-09 AC7）。
- **AC-8**：Given 午餐的結果是「牛肉麵」，When 我切到其他時段再切回午餐並點擊結果，Then 一樣開啟 Google Maps 搜尋「牛肉麵」（US-09 AC8）。
- **AC-9**：Given 午餐的結果「牛肉麵」因編輯或刪除而被清除，When 我查看午餐，Then 沒有可點擊開啟地圖的結果（US-09 AC9）。
- **AC-10**：Given renderer 呼叫開地圖 API 時傳入不存在的 id、未知時段或一段完整 URL，When main 處理請求，Then 拒絕且不呼叫 `shell.openExternal`。
- **AC-11**：Given 轉盤剛停下，When 我查看焦點，Then 焦點在 Maps 點擊區，按 Tab 移到「再轉一次」。
- **AC-12**：Given 午餐剛好 3 個、結果是「牛肉麵」，我刪除另一個午餐餐點後午餐剩 2 個（結果卡保留、「再轉一次」停用），When 我點擊結果卡，Then 照常以 `shell.openExternal` 開啟搜尋「牛肉麵」的 Google Maps 網址（US-06 AC8）。
- **AC-13**：Given 開地圖請求帶的 id 在 main 查不到餐點，When main 處理請求，Then 不呼叫 `shell.openExternal`、不寫入紀錄，畫面只顯示固定文字「找不到這個餐點，請再轉一次」（SEC-E #6）。
- **AC-14**：Given 視窗外框為 480×600 且 `shell.openExternal` 回報失敗，When 我點擊結果，Then 錯誤提示出現在結果卡正上方、不蓋住結果卡，「複製餐點名稱」與「關閉」都看得到也按得到，頁面只出現垂直捲軸（設計稿 52、US-08 AC7）。

## 驗收測試

- **AC-1** → integration：`tests/acceptance/e2e/open-maps.spec.ts` › `點擊結果以正確網址開啟 Google Maps`（以 `electronApp.evaluate` 替換 `shell.openExternal` 記錄參數並回傳成功）
- **AC-2** → unit：`tests/acceptance/unit/maps-url.test.ts` › `buildMapsUrl 以 encodeURIComponent 編碼空格與符號`
- **AC-3** → integration：`tests/acceptance/e2e/open-maps.spec.ts` › `開地圖不在 App 視窗內且 App 可繼續使用`
- **AC-4** → integration：`tests/acceptance/e2e/open-maps.spec.ts` › `未轉或轉動中沒有可點擊的結果`
- **AC-5** → integration：`tests/acceptance/e2e/open-maps.spec.ts` › `離線時開地圖視為成功且不卡住`
- **AC-6** → integration：`tests/acceptance/e2e/open-maps.spec.ts` › `除了 Google Maps 網址沒有其他對外行為`
- **AC-7** → integration：`tests/acceptance/e2e/open-maps.spec.ts` › `叫不起瀏覽器時顯示錯誤並可複製名稱`（以 `electronApp.evaluate` 讀取 `clipboard.readText()` 驗證）
- **AC-8** → integration：`tests/acceptance/e2e/open-maps.spec.ts` › `切回時段後保留的結果仍可開地圖`
- **AC-9** → integration：`tests/acceptance/e2e/open-maps.spec.ts` › `結果被清除後沒有可點擊的結果`
- **AC-10** → integration：`tests/acceptance/e2e/open-maps.spec.ts` › `main 拒絕偽造的開地圖請求`
- **AC-11** → integration：`tests/acceptance/e2e/open-maps.spec.ts` › `停下後焦點在 Maps 點擊區`
- **AC-12** → integration：`tests/acceptance/e2e/open-maps.spec.ts` › `結果保留但不足三個時仍可開地圖`
- **AC-13** → integration：`tests/acceptance/e2e/open-maps.spec.ts` › `id 不存在時不開地圖且只顯示固定文字`（以 renderer 直接呼叫 preload API 送出不存在的 id）
- **AC-14** → integration：`tests/acceptance/e2e/open-maps.spec.ts` › `窄版開地圖失敗提示不蓋住結果卡`（以 01 契約的視窗尺寸手段把外框設為 480×600）

## 平台驗證

- [ ] Windows 11 x64：點擊結果後在系統預設瀏覽器開啟 Google Maps，搜尋文字與餐點名稱一致（含「A&W 漢堡#1」）
- [ ] Windows 11 x64：斷網時點擊結果，瀏覽器開啟、App 無錯誤

## Definition of Done

- [ ] QA 已寫的 `tests/acceptance/` 驗收測試全部通過（Engineer 不得修改這些測試；與 Issue 不一致時回報主 agent）
- [ ] QA 驗收測試已 commit 在本 Issue 的 feature branch，Engineer 在同一分支實作、同一個 PR 合併；PR 中 QA commit 之後 `tests/acceptance/` 沒有被修改（裁決 N4）
- [ ] Engineer 自己的單元測試（`tests/unit/`）已補齊
- [ ] 單元測試覆蓋率符合專案門檻
- [ ] Lint 通過
- [ ] 開 PR 前資安檢查無問題
- [ ] PR 已經人工審核並合併

## 不在本次範圍

- 地圖開啟紀錄的寫入：見 `14a-map-open-log.md`。
- App 內嵌地圖、定位、呼叫 Google API、抓附近店家：PRD §8 排除。
- 從餐點清單（非轉盤結果）開地圖：PRD §8 排除。
- 結果保留但不足 3 個時的結果區外觀與「再轉一次」停用：見 `11-result-lifecycle.md`；本 Issue 只驗收點擊行為。
