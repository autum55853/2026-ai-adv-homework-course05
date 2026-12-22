# 開啟 App 時依電腦時間預選時段並可手動切換

## 功能說明

使用者打開 Hunger 時，畫面直接停在「現在這一餐」的時段（早餐／午餐／晚餐／宵夜），也能自己切換到其他時段，並看到每個時段目前有幾個餐點。這是之後新增餐點、轉盤的入口畫面。

## 關聯

- PRD：docs/pm/prd.md v0.8.1 §6 F1、§9.1 Q1
- User Story：US-01 AC1、AC2、AC5（四個時段、依時間預選、開著不會自動切換）；US-08 AC2（開啟後依 US-01 預選）
- 設計稿：docs/design/exports/01-main-idle.png（頁首時段分頁與計數徽章）、docs/design/exports/10-empty-after-onboarding.png（計數 0 的紅色警示徽章、清單空狀態）；docs/design/README.md §4.1、§4.10
- 相依 Issue：01-project-skeleton-ci.md
- 開工前置（QA 關卡，裁決 Q2、N4、N5）：QA 先寫好本 Issue「驗收測試」欄位列出的 `tests/acceptance/` 測試，commit 到本 Issue 的 feature branch 並在 Issue 留言寫明分支名稱，完成後加 `qa-ready`；主 agent 確認直接相依已合併後再加 `ready`，Engineer 才可領取，並在同一分支實作（流程見 README §4）

## 優先級與估點

- 優先級：P0 必要
- 估點：2

## 規則或規格

- 時段固定四個，顯示順序與文字為「早餐、午餐、晚餐、宵夜」，不可自訂（PRD Q1）。
- 依電腦本地時間、以分鐘判斷（PRD Q1）：早餐 05:00–10:29、午餐 10:30–14:59、晚餐 15:00–20:59、宵夜 21:00–04:59。四段接續沒有空檔。
- 只在開啟 App（主畫面第一次顯示）時預選一次；App 開著跨過時段時不自動切換（PRD F1、US-01 AC5）。
- 時段分頁顯示該時段的餐點數徽章；數量 < 3 時徽章改錯誤樣式：紅底 `#FEF2F2`、`lucide:circle-alert` 圖示、紅字 `#B91C1C`（設計稿 README §4.1、§3.1；錯誤不可只靠顏色表意）。
- 選中的分頁使用 `color-primary` `#C2410C` 底、白字（設計稿 01）。
- 鍵盤：分頁之間用左右方向鍵移動，Enter／Space 選取；每個分頁有可見焦點框 2px `#1D4ED8`（設計稿 README §4.1、§3.3）。
- 右側清單面板標題為「〇〇的餐點」，副標「N 個・依新增時間排序」；N 為 0 時清單顯示空狀態（設計稿 10）。本 Issue 尚無新增功能，清單內容由 `03-add-meal-persist.md` 接上。
- 頁首右側「操作引導」按鈕位置先保留（設計稿 01），行為屬 `12-onboarding.md`。
- 驗收測試介面（供 `tests/acceptance/unit` 呼叫，路徑與簽名為測試契約，Engineer 若需調整須回報主 agent）：
  - 模組 `src/shared/period.ts` 匯出 `periodAt(date: Date): 'breakfast' | 'lunch' | 'dinner' | 'latenight'`，依 `date` 的本地時、分判斷。
  - 顯示名稱對照：`breakfast`＝早餐、`lunch`＝午餐、`dinner`＝晚餐、`latenight`＝宵夜。

## 錯誤與邊界情境

| 情境 | 輸入／狀態 | 預期行為 | 顯示訊息 |
|---|---|---|---|
| 邊界時間 | 10:29 開啟 | 預選早餐 | 無 |
| 邊界時間 | 10:30 開啟 | 預選午餐 | 無 |
| 跨午夜 | 00:00 或 04:59 開啟 | 預選宵夜 | 無 |
| 開著跨時段 | 14:50 開啟停在午餐，時間走到 15:00 以後且無操作 | 維持午餐 | 無 |
| 該時段 0 個餐點 | 任一時段計數 0 | 徽章顯示錯誤樣式與數字 0 | 無（「還差 N 個」的提示屬 `05-not-enough-guidance.md`） |

## 驗收條件

- **AC-1**：Given App 已開啟，When 我查看時段選項，Then 能看到且只會看到「早餐、午餐、晚餐、宵夜」四個時段分頁，依此順序排列。
- **AC-2**：Given 電腦時間分別是 05:00、10:29、10:30、14:59、15:00、20:59、21:00、04:59，When 判斷開啟時的預選時段，Then 依序是早餐、早餐、午餐、午餐、晚餐、晚餐、宵夜、宵夜（另含 00:00 → 宵夜）。
- **AC-3**：Given 以目前電腦時間啟動 App，When 主畫面出現，Then 被選中的分頁等於 `periodAt(現在時間)` 對應的時段（US-08 AC2）。
- **AC-4**：Given App 已開啟並預選某時段，When 我點擊或以方向鍵加 Enter 選取另一個分頁，Then 該分頁變成選中狀態，清單面板標題改為該時段的「〇〇的餐點」。
- **AC-5**：Given App 在 14:50 開啟並停在午餐，When 時間過了 15:00 且我沒有操作，Then 時段維持在午餐，不會自動切換。
- **AC-6**：Given 餐點庫是空的，When 我查看四個時段分頁，Then 每個分頁的徽章都顯示 0 且為錯誤樣式（含警示圖示）。

## 驗收測試

- **AC-1** → integration：`tests/acceptance/e2e/period-tabs.spec.ts` › `只顯示早餐午餐晚餐宵夜四個分頁`
- **AC-2** → unit：`tests/acceptance/unit/period.test.ts` › `periodAt 依分鐘邊界回傳正確時段`
- **AC-3** → integration：`tests/acceptance/e2e/period-tabs.spec.ts` › `開啟時預選目前時間的時段`
- **AC-4** → integration：`tests/acceptance/e2e/period-tabs.spec.ts` › `點擊與鍵盤都能切換時段`
- **AC-5** → integration：`tests/acceptance/e2e/period-tabs.spec.ts` › `跨過時段邊界不自動切換`（以 Playwright `page.clock` 在 14:50 安裝時鐘後重新載入，再快轉到 15:01 檢查）
- **AC-6** → integration：`tests/acceptance/e2e/period-tabs.spec.ts` › `空餐點庫時四個徽章皆為 0 且為錯誤樣式`

## 平台驗證

- [ ] Windows 11 x64：開發模式啟動，預選時段與電腦時鐘一致，四個分頁可用滑鼠與鍵盤切換

## Definition of Done

- [ ] QA 已寫的 `tests/acceptance/` 驗收測試全部通過（Engineer 不得修改這些測試；與 Issue 不一致時回報主 agent）
- [ ] QA 驗收測試已 commit 在本 Issue 的 feature branch，Engineer 在同一分支實作、同一個 PR 合併；PR 中 QA commit 之後 `tests/acceptance/` 沒有被修改（裁決 N4）
- [ ] Engineer 自己的單元測試（`tests/unit/`）已補齊
- [ ] 單元測試覆蓋率符合專案門檻
- [ ] Lint 通過
- [ ] 開 PR 前資安檢查無問題
- [ ] PR 已經人工審核並合併

## 不在本次範圍

- 自訂時段時間範圍：PRD §8 排除。
- 清單內容、新增入口：見 `03-add-meal-persist.md`。
- 不足 3 個的提示卡與彈窗：見 `05-not-enough-guidance.md`。
- 轉動中禁止切換時段（US-01 AC6）：見 `04-spin-wheel.md`。
- 窄版頁首（內容寬度 < 960 時兩列：品牌＋「操作引導」、四個等寬分頁，設計稿 40、README §8.3）與視窗縮放：見 `16a-window-narrow-layout.md`。本 Issue 以 1280×800 版面實作，分頁元件不可寫死寬度，讓 16 能改成等寬排列。
