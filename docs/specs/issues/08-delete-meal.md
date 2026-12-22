# 確認後從餐點庫刪除餐點

## 功能說明

使用者在清單按某個餐點的「刪除」，確認後它會從整個餐點庫刪除、所有時段同時移除。刪除前的確認會讓使用者知道它屬於哪些時段、刪除後哪些時段會不足 3 個，避免不知不覺讓其他時段不能轉。

## 關聯

- PRD：docs/pm/prd.md v0.8.1 §6 F4；§7「視窗」；附錄 R7
- User Story：US-04 AC1、AC2、AC3、AC4、AC5；US-08 AC7（刪除確認的窄版）
- 設計稿：docs/design/exports/22-delete-confirm.png（刪除確認）、50-narrow-delete-confirm.png（窄版刪除確認）、11-not-enough-popup.png（刪除後目前時段不足的彈窗）；docs/design/README.md §4.4 第 2 點、§4.7、§8.3「對話框」
- 相依 Issue：05-not-enough-guidance.md
- 開工前置（QA 關卡，裁決 Q2、N4、N5）：QA 先寫好本 Issue「驗收測試」欄位列出的 `tests/acceptance/` 測試，commit 到本 Issue 的 feature branch 並在 Issue 留言寫明分支名稱，完成後加 `qa-ready`；主 agent 確認直接相依已合併後再加 `ready`，Engineer 才可領取，並在同一分支實作（流程見 README §4）
- 資安約束來源：`docs/security/2026-12-16-pr-pm-docs.md`（SEC-A）、`docs/security/2026-12-18-pr-prd-v0.7.md`（SEC-C）

## 優先級與估點

- 優先級：P1 重要
- 估點：3

## 規則或規格

- 入口：清單每列的「刪除」圖示按鈕（`lucide:trash-2`，紅色，44×44，`aria-label="刪除 X"`）（README §4.7）。轉動中停用（US-04 AC5）。
- 確認對話框（設計稿 22）：
  - 標題「刪除「X」？」（垃圾桶圖示）。
  - 說明「會從整個餐點庫刪除，以下所有時段都會同時移除它：」，下方列出它所屬全部時段的標籤。
  - 刪除後會不足 3 個的時段，以錯誤樣式（紅框、警示圖示、紅字）逐一寫「刪除後〇〇只剩 N 個，還差 3−N 個才能轉盤」；仍可轉（刪除後 ≥ 3）的時段以一般文字寫「〇〇會剩 N 個，仍可轉盤。」。沒有任何時段會不足時，不顯示錯誤樣式框。
  - 提示「只想讓它離開某個時段？請改用「編輯」取消勾選。」
  - 按鈕「取消」（預設焦點）與「刪除」（紅底白字、垃圾桶圖示）；右上 ✕；Esc 等同取消。
  - 標題中的 X 與時段標籤以文字節點顯示（SEC-A #3）。
  - 窄版沿用 03 的對話框共用窄版規則（設計稿 50）。
- 確認刪除成功後：餐點從所有時段移除，計數、清單、轉盤立即更新。若**目前時段**因此變成不足 3 個，立即跳出不足彈窗（README §4.4 第 2 點）。
- 刪除沿用 03 的原子寫入；記憶體狀態只在寫入成功後更新（SEC-C #3）。刪除失敗的畫面屬 `10-write-failure-retry.md`。
- 地圖開啟紀錄中該餐點的舊紀錄不受刪除影響（PRD Q14，驗收見 14a）。
- IPC 參數只有餐點 id；id 不存在時拒絕（SEC-A #5）。

## 錯誤與邊界情境

| 情境 | 輸入／狀態 | 預期行為 | 顯示訊息 |
|---|---|---|---|
| 取消刪除 | 確認框中按取消／✕／Esc | 餐點仍在，數量不變 | 無 |
| 刪除後兩個時段都不足 | 「漢堡」勾早餐與宵夜，兩者各剛好 3 個 | 確認框列出兩條錯誤；刪除後兩時段都不能轉 | 「刪除後早餐只剩 2 個，還差 1 個才能轉盤」「刪除後宵夜只剩 2 個，還差 1 個才能轉盤」 |
| 原本就不足的時段 | 宵夜只有 1 個（就是它） | 仍列為錯誤 | 「刪除後宵夜只剩 0 個，還差 3 個才能轉盤」 |
| 刪除後仍足夠 | 午餐 12 個 | 一般文字 | 「午餐會剩 11 個，仍可轉盤。」 |
| 轉動中 | 轉盤轉動時點刪除 | 刪除按鈕停用，對話框不出現 | 無 |
| 繞過 renderer | IPC 送出不存在的 id | main 拒絕，不寫檔 | 無 |
| 窄版 | 視窗外框 480×600，刪除後兩個時段不足 | 對話框內容在框內捲動，按鈕列固定在底部 | 同桌面文字 |

## 驗收條件

- **AC-1**：Given「漢堡」勾選早餐與宵夜，When 我按「刪除」，Then 先出現確認框，框中列出早餐與宵夜標籤；確認前「漢堡」仍在（US-04 AC1）。
- **AC-2**：Given 刪除確認出現，When 我按「刪除」確認，Then「漢堡」從早餐與宵夜都消失，兩個時段的餐點數量各減 1，重開 App 後仍不存在（US-04 AC2）。
- **AC-3**：Given 刪除確認出現，When 我按取消（或 Esc、✕），Then「漢堡」仍在，所有數量不變（US-04 AC3）。
- **AC-4**：Given「漢堡」勾選早餐與宵夜，且早餐剛好 3 個、宵夜剛好 3 個，When 我打開刪除確認，Then 框中以錯誤樣式寫出兩個時段「刪除後〇〇只剩 2 個，還差 1 個才能轉盤」；When 我確認刪除，Then 早餐與宵夜都立即不能轉，切到任一時段都顯示提醒且「還差 1 個」（US-04 AC4）。
- **AC-5**：Given 轉盤正在轉動，When 我嘗試刪除餐點，Then 刪除按鈕停用、無法開啟確認框，直到轉盤停下（US-04 AC5）。
- **AC-6**：Given 我正在看早餐且早餐剛好 3 個，When 我確認刪除其中一個早餐餐點，Then 立即跳出「早餐還不能轉盤」彈窗（README §4.4 第 2 點）。
- **AC-7**：Given 刪除確認開啟，When 我查看焦點，Then 預設焦點在「取消」。
- **AC-8**：Given 視窗外框為 480×600、刪除「漢堡」會讓早餐與宵夜都不足，When 我打開刪除確認，Then 對話框不超出視窗，兩條不足提醒在框內可捲動看到，「取消」「刪除」固定在底部看得到也按得到，只出現垂直捲軸（US-08 AC7 刪除確認部分）。

## 驗收測試

- **AC-1** → integration：`tests/acceptance/e2e/delete-meal.spec.ts` › `刪除前確認並列出所屬時段`
- **AC-2** → integration：`tests/acceptance/e2e/delete-meal.spec.ts` › `確認刪除後所有時段移除且重開後不存在`
- **AC-3** → integration：`tests/acceptance/e2e/delete-meal.spec.ts` › `取消刪除不變`
- **AC-4** → integration：`tests/acceptance/e2e/delete-meal.spec.ts` › `刪除造成兩時段不足時確認框提醒且刪除後皆不能轉`
- **AC-5** → integration：`tests/acceptance/e2e/delete-meal.spec.ts` › `轉動中無法刪除`
- **AC-6** → integration：`tests/acceptance/e2e/delete-meal.spec.ts` › `刪除造成目前時段不足時跳窗`
- **AC-7** → integration：`tests/acceptance/e2e/delete-meal.spec.ts` › `確認框預設焦點在取消`
- **AC-8** → integration：`tests/acceptance/e2e/delete-meal.spec.ts` › `窄版刪除確認完整顯示`（以 01 契約的視窗尺寸手段把外框設為 480×600）

## 平台驗證

- [ ] Windows 11 x64：刪除後重開 App，餐點不再出現於任何時段

## Definition of Done

- [ ] QA 已寫的 `tests/acceptance/` 驗收測試全部通過（Engineer 不得修改這些測試；與 Issue 不一致時回報主 agent）
- [ ] QA 驗收測試已 commit 在本 Issue 的 feature branch，Engineer 在同一分支實作、同一個 PR 合併；PR 中 QA commit 之後 `tests/acceptance/` 沒有被修改（裁決 N4）
- [ ] Engineer 自己的單元測試（`tests/unit/`）已補齊
- [ ] 單元測試覆蓋率符合專案門檻
- [ ] Lint 通過
- [ ] 開 PR 前資安檢查無問題
- [ ] PR 已經人工審核並合併

## 不在本次範圍

- 刪除寫入失敗的錯誤與重試（US-04 AC6）：見 `10-write-failure-retry.md`。
- 刪除後清除轉盤結果（US-05 AC11、AC14），以及刪除其他餐點造成有結果的時段不足 3 個時保留結果卡（US-06 AC8）：見 `11-result-lifecycle.md`。
- 只從單一時段移除：用編輯取消勾選（US-04 對話），見 07。
- 復原刪除、垃圾桶：PRD 未要求。
