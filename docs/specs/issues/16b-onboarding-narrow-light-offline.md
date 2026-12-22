# 窄版首次使用引導與全部畫面的窄版驗收，並在淺色外觀與離線下完整操作

## 功能說明

視窗縮到最小時，第一次使用的引導也要能完整走完（說明卡放得下、指向看得到的按鈕），所有畫面都以窄版完整顯示。不論 Windows 是否為深色模式，Hunger 都維持淺色外觀；電腦完全斷網時，除了開 Google Maps 以外所有功能照常。這張 Issue 是全部功能完成後的跨功能非功能驗收。

## 關聯

- PRD：docs/pm/prd.md v0.8.1 §7「視窗」（所有畫面都要有窄版）「離線」「對外連線」；§8（深色模式排除）；G7；§9.3 Spec 裁決 N7；§10.1「窄版」；附錄 R9
- User Story：US-08 AC6、AC7；US-07 AC4；US-06 AC6（窄版引導）
- 設計稿：docs/design/exports/53-narrow-onboarding-1.png、54-narrow-onboarding-2.png、55-narrow-onboarding-3.png，以及稿 40–60 全部窄版；docs/design/README.md §3.1 色彩（淺色色票）、§5.1「只做淺色」、§8.3「首次使用引導」
- 相依 Issue：16a-window-narrow-layout.md
- 開工前置（QA 關卡，裁決 Q2、N4、N5）：QA 先寫好本 Issue「驗收測試」欄位列出的 `tests/acceptance/` 測試，commit 到本 Issue 的 feature branch 並在 Issue 留言寫明分支名稱，完成後加 `qa-ready`；主 agent 確認直接相依已合併後再加 `ready`，Engineer 才可領取，並在同一分支實作（流程見 README §4）
- 資安約束來源：`docs/security/2026-12-18-pr-prd-v0.7.md`（SEC-C #7）

## 優先級與估點

- 優先級：P1 重要
- 估點：3

## 規則或規格

**窄版首次使用引導**（README §8.3「首次使用引導」；設計稿 53–55）
- 窄版（內容寬度 < 960，判斷沿用 16a 的 `layoutMode`）時：說明卡寬 = 內容欄寬，放在目標下方；下方空間不夠時放上方。聚光區以 4 塊 55% 遮罩圍出，外加 3px 白色外框。
- **步驟 2 在窄版改指向結果區的「新增〇〇餐點」**（桌面指向清單標題的「新增餐點」；兩者功能相同，都預勾目前時段），因為清單在窄版第一屏之外。
- 目標不在可視範圍時，先把它捲到畫面中央再顯示說明卡。
- 引導的文字、按鈕、完成狀態規則不變（12）。

**全部畫面的窄版驗收**（PRD §7「視窗」、Spec 裁決 N7；US-08 AC7）
- 在最小尺寸下逐一檢查：主畫面、新增／編輯表單、刪除確認、不足 3 個的提醒彈跳視窗、開地圖失敗的錯誤提示、首次使用引導、資料讀取失敗畫面。各畫面的窄版規則已在各自 Issue 實作，本 Issue 驗收它們在完成的 App 中一起運作時沒有破版。

**淺色外觀**（G7、PRD §8）
- 只提供淺色外觀：main process 設定 `nativeTheme.themeSource = 'light'`，CSS 不使用 `prefers-color-scheme: dark` 切換樣式；Windows 深色模式下標題列與內容仍為淺色，視窗背景維持 `#FFF7ED`。

**離線**（PRD §7「離線」「對外連線」；SEC-C #7）
- 完全斷網時，切換時段、新增、編輯、刪除、轉盤、引導、錯誤畫面都正常，沒有錯誤或等待網路的情況；只有點擊結果後 Google Maps 能否載入受影響（由瀏覽器處理）。
- App 不偵測網路狀態，維持 CSP `connect-src 'none'`。

## 錯誤與邊界情境

| 情境 | 輸入／狀態 | 預期行為 | 顯示訊息 |
|---|---|---|---|
| 窄版引導步驟 2 | 第一次開啟、外框 480×600 | 聚光結果區的「新增〇〇餐點」 | 「新增餐點」 |
| 說明卡下方放不下 | 目標靠近畫面底部 | 說明卡改放目標上方 | 引導文字 |
| 目標在畫面外 | 目標需捲動才看得到 | 先捲到畫面中央再顯示說明卡 | 引導文字 |
| 深色模式 | Windows 設定為深色 | App 仍為淺色，標題列也是淺色 | 無 |
| 完全斷網 | 關閉網路介面 | 除開地圖外功能正常，沒有等待 | 無 |
| 斷網時開地圖 | 點擊結果 | 依 13：瀏覽器有開即視為成功 | 無 |

## 驗收條件

- **AC-1**：Given 第一次開啟 App 且視窗外框為 480×600，When 引導進行到第 2 步，Then 聚光的是結果區的「新增〇〇餐點」，說明卡寬度等於內容欄、完整在畫面內；When 目標原本不在可視範圍，Then 先捲到畫面中央再顯示說明卡（設計稿 53–55、US-06 AC6）。
- **AC-2**：Given 視窗外框為 480×600，When 我依序開啟主畫面、新增／編輯表單、刪除確認、不足 3 個的提醒彈跳視窗、開地圖失敗的錯誤提示、首次使用引導、資料讀取失敗畫面，Then 每個畫面都以窄版完整顯示，內容與按鈕都看得到、按得到，只會出現垂直捲軸（US-08 AC7）。
- **AC-3**：Given Windows 設定為深色模式，When 我開啟 App，Then App 仍以淺色外觀顯示（US-08 AC6）。
- **AC-4**：Given 電腦完全沒有網路，When 我使用 App，Then 切換時段、新增、編輯、刪除、轉盤都正常，沒有任何錯誤或等待網路的情況（US-07 AC4）。

## 驗收測試

- **AC-1** → integration：`tests/acceptance/e2e/narrow-onboarding.spec.ts` › `窄版引導步驟二指向結果區的新增按鈕`（以 01 契約的視窗尺寸手段把外框設為 480×600）
- **AC-2** → integration：`tests/acceptance/e2e/narrow-screens.spec.ts` › `最小尺寸下所有畫面都有窄版`
- **AC-3** → integration：`tests/acceptance/e2e/light-offline.spec.ts` › `深色模式下仍為淺色外觀`（以 `page.emulateMedia({ colorScheme: 'dark' })` 檢查背景色仍為 `#FFF7ED`）；手動步驟：1. Windows 11 設定為深色模式。2. 開啟 App。預期：標題列與內容皆為淺色
- **AC-4** → integration：`tests/acceptance/e2e/light-offline.spec.ts` › `離線時除開地圖外功能皆正常`（以 `electronApp.evaluate` 對 `session.defaultSession` 啟用離線網路模擬）

## 平台驗證

- [ ] Windows 11 x64：全新資料目錄、視窗拖到最小後開啟，引導三步與設計稿 53–55 一致；在最小尺寸下逐一開啟 AC-2 的畫面，與設計稿 40–60 一致
- [ ] Windows 11 x64：深色模式下開啟仍為淺色；拔網路線或關閉 Wi-Fi 後完整操作一輪

## Definition of Done

- [ ] QA 已寫的 `tests/acceptance/` 驗收測試全部通過（Engineer 不得修改這些測試；與 Issue 不一致時回報主 agent）
- [ ] QA 驗收測試已 commit 在本 Issue 的 feature branch，Engineer 在同一分支實作、同一個 PR 合併；PR 中 QA commit 之後 `tests/acceptance/` 沒有被修改（裁決 N4）
- [ ] Engineer 自己的單元測試（`tests/unit/`）已補齊
- [ ] 單元測試覆蓋率符合專案門檻
- [ ] Lint 通過
- [ ] 開 PR 前資安檢查無問題
- [ ] PR 已經人工審核並合併

## 不在本次範圍

- 最小視窗尺寸、斷點、窄版主畫面版面與轉盤直徑：見 `16a-window-narrow-layout.md`。
- 深色模式：PRD §8 排除。
- 安裝檔、升級保留資料（US-08 AC1、AC4）：屬 Launch 階段。
