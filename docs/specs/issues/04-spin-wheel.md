# 按下轉盤從目前時段隨機選出一個餐點

## 功能說明

目前時段有 3 個以上餐點時，使用者按「轉盤！」，轉盤以 3 秒動畫轉動後停在一個隨機選出的餐點，並在結果卡顯示「〇〇就吃」與完整名稱；不滿意可以按「再轉一次」，次數不限。這是 Hunger 的核心功能。

## 關聯

- PRD：docs/pm/prd.md v0.8.1 §6 F5；§7 離線、減少動畫、視窗；§9.1 Q2、Q3、Q6、Q8；G6、G9
- User Story：US-05 AC1、AC2、AC3、AC4、AC5、AC6、AC7、AC8、AC9；US-01 AC6、AC7（轉盤扇區部分）
- 設計稿：docs/design/exports/01-main-idle.png（未轉、結果區虛線佔位＋右側「轉盤！」）、03a-spin-start.png（起轉 0.0s、控制項停用）、03b-spin-fast.png（0.6s 高速、模糊）、03c-spin-slow.png（2.2s 減速）、03d-spin-stop.png（3.0s 停止、結果卡淡入）、04-result.png（結果）、40-narrow-main-idle.png 與 41-narrow-result.png（精簡版結果區）；docs/design/README.md §3.1 轉盤色、§3.3 轉盤／結果區、§4.2 動畫規格、§8.3「結果區兩種版型」「轉盤直徑 D」
- 相依 Issue：03-add-meal-persist.md
- 開工前置（QA 關卡，裁決 Q2、N4、N5）：QA 先寫好本 Issue「驗收測試」欄位列出的 `tests/acceptance/` 測試，commit 到本 Issue 的 feature branch 並在 Issue 留言寫明分支名稱，完成後加 `qa-ready`；主 agent 確認直接相依已合併後再加 `ready`，Engineer 才可領取，並在同一分支實作（流程見 README §4）
- 資安約束來源：`docs/security/2026-12-18-pr-prd-v0.7.md`（SEC-C）、`docs/security/2026-12-18-pr-uiux-design.md`「與既有約束的一致性」第 3 點、`docs/security/2026-12-21-pr-prd-v0.8.md`（SEC-D #9）

## 優先級與估點

- 優先級：P0 必要
- 估點：5

## 規則或規格

**抽選規則**（PRD F5、Q3、Q6、Q8）
- 目前時段勾選的餐點數 N ≥ 3 才能轉；N < 3 時「轉盤！」按鈕停用（原因文字、提示卡、彈窗屬 `05-not-enough-guidance.md`）。
- 結果在**按下時**就決定：從勾選目前時段的 N 個餐點中等機率選一個（每個 1/N），不設權重、不排除最近結果，可與上次相同。動畫只負責轉到該位置（README §4.2「停止位置」）。
- 轉盤與重轉的結果不寫入磁碟、不記錄；結果只存在這次開啟 App 的記憶體中（PRD Q2；資安 UI/UX 報告「與既有約束的一致性」第 3 點）。

**扇區**（README §3.1、§3.3、§4.1）
- 扇區依餐點建立時間先後，從 12 點方向順時針排列（G9、C6）。
- 扇區色依序循環 `#FED7AA` `#FDE68A` `#BBF7D0` `#BAE6FD` `#DDD6FE` `#FBCFE8`；若最後一格與第一格同色，最後一格改用 `#FECACA`。
- 轉盤元件以 Frame 邊長 D 為參數（圓盤直徑 = D − 20，內縮 10、陰影位移 6）；本 Issue 在 1280×800 版面用 D = 480。中心軸與指針依 D 分三級（README §8.3）：D ≥ 440 → 中心軸 64、指針 36×42；320 ≤ D < 440 → 56、30×34；D < 320 → 44、24×28。外圈 5px；扇區框 2px；指針固定在 12 點方向。D 隨視窗變化的公式屬 `16a-window-narrow-layout.md`。
- 本 Issue 只需處理 D = 480、N ≤ 12 的扇區名稱：16px、字重 500，8 字名稱完整顯示不碰到指針；左半圈文字翻轉 180°。名稱以 Canvas `fillText` 或文字節點繪製，不可用 `innerHTML` 或模板字串拼 SVG（SEC-D #9）。依轉盤大小判斷寫不寫得下、寫不下時的滑鼠與鍵盤查看屬 `06-wheel-density-highlight.md`。

**動畫**（README §4.2 表，分鏡 03a–03d）
- 只轉動圓盤（扇區＋名稱）；指針、中心軸、外圈陰影固定。方向順時針。
- 總長 3.0 秒、單一段補間；緩動 `cubic-bezier(0.22, 0.61, 0.36, 1)`。
- 總轉角 = 1800° + 「起始位置到結果扇區中心」的角度差（0°–360°），範圍 1800°–2160°；停止時結果扇區**中心線**對準指針；不回彈。
- 動態模糊可選：約前 1 秒加輕微 `filter: blur()`（03b 為 3px），減速後移除；或省略。
- 停止後 200ms 內同時完成：結果扇區框線 2→5px、其他扇區淡化為原色與白色 50% 混合（文字不淡化）、結果卡淡入。
- 只動 `transform: rotate()`，不觸發版面重排。
- 不提供任何跳過動畫的按鈕、按鍵或設定（G6、PRD §8）。

**減少動畫**（G6、PRD §7）
- renderer 以 `matchMedia('(prefers-reduced-motion: reduce)')` 偵測（SEC-C #7 允許的方式，不需連網）；為 reduce 時不轉動，圓盤直接顯示在結果位置，結果卡以 200ms 淡入。抽選規則不變。

**轉動中鎖定**（README §4.2；US-01 AC6）
- 轉動期間：「轉盤！」原地變成「轉動中…」並停用；時段分頁、「新增餐點」、清單的編輯／刪除按鈕（07、08 實作時須遵守）、「操作引導」全部停用；結果區左側顯示「轉盤停下後，才能切換時段或修改餐點」。
- 轉動中再按轉盤（滑鼠、Enter、Space）不會開始第二次轉動，也不會產生第二個結果。
- 轉動中仍可回應鍵盤焦點移動，但上述控制項維持停用。

**結果區**（README §3.3「結果區（v2）」、§4.2 停下後）
- 結果區在轉盤下方、寬度撐滿轉盤舞台、高 112px，轉盤按鈕固定在右側（右內距 20px）。
- 未轉過：2px 虛線框，左側「還沒有結果」與「按右邊的「轉盤！」讓 Hunger 幫你選一個」，右側「轉盤！」（設計稿 01）。
- 有結果：實線白卡，左側「〇〇就吃」（〇〇為目前時段名稱）與 32px 完整名稱，中間 2×72px 分隔線 `#E7D8C9`，右側「再轉一次」按鈕（設計稿 04）。結果以 `aria-live="polite"` 朗讀「〇〇就吃：名稱」。
- **精簡版結果區**（README §8.3「結果區兩種版型」，設計稿 40、41）：依**結果區本身的寬度**切換，不是視窗寬度。寬度 ≥ 700 用上方的寬版；< 700 用精簡版。精簡版高 104：未轉／轉動中（40）左側佔位文字 13／15px、右側轉盤按鈕 64 高；有結果（41）左側名稱 26px／行高 34（8 字寬 208）、分隔線 2×64、右側「再轉一次」64 高。例：視窗內容寬 1024 時轉盤舞台只有約 612，必須用精簡版（README §8.3 指出的 v0.3 潛在破版）。
- 「在 Google Maps 搜尋」點擊區、點擊行為與焦點移到該區屬 `13-open-google-maps.md`；本 Issue 結果卡左側只顯示文字，不可點。
- 切換時段後結果是否保留、編輯刪除後清除屬 `11-result-lifecycle.md`。

**驗收測試介面**（供 `tests/acceptance/unit`，路徑與簽名為測試契約，Engineer 若需調整須回報主 agent）
- 模組 `src/shared/wheel.ts` 匯出：
  - `pickIndex(n: number, random: () => number): number`：`random` 回傳 [0, 1) 的值，結果為 0 到 n−1 的整數，每個整數對應的 `random` 區間長度皆為 1/n。
  - `spinDelta(n: number, index: number, currentDeg: number): number`：回傳本次順時針總轉角 D，1800 ≤ D < 2160，且 `(currentDeg + D) mod 360` 使第 `index` 個扇區（自 12 點順時針第 index 格，0 起算）的中心線對準 12 點指針。

## 錯誤與邊界情境

| 情境 | 輸入／狀態 | 預期行為 | 顯示訊息 |
|---|---|---|---|
| 剛好 3 個 | 目前時段 N = 3 | 可以轉 | 無 |
| 不足 3 個 | N = 0、1、2 | 「轉盤！」停用，不會開始轉動 | 原因文字屬 05 |
| 轉動中連點 | 3 秒內再按轉盤或按 Enter／Space | 忽略，不產生第二個結果 | 按鈕顯示「轉動中…」 |
| 轉動中切時段 | 轉動中點時段分頁或按方向鍵 | 不切換，直到停下並顯示結果 | 結果區左側「轉盤停下後，才能切換時段或修改餐點」 |
| 轉動中新增 | 轉動中點「新增餐點」 | 按鈕停用，表單不出現 | 同上 |
| 減少動畫 | 系統 reduced motion = reduce | 不轉動，直接顯示結果，200ms 淡入 | 無 |
| 斷網 | 電腦沒有網路 | 轉盤功能完全正常，沒有等待 | 無 |
| 重轉同結果 | 連續兩次抽到同一餐點 | 允許，正常顯示 | 無 |
| 起始角度已有累計旋轉 | 第二次之後的轉動 | 仍以目前角度為起點，總轉角 1800°–2160° | 無 |
| 結果區變窄 | 視窗內容寬 1024，結果區寬度 < 700 | 改用精簡版，8 字名稱完整、按鈕不重疊 | 同寬版文字 |

## 驗收條件

- **AC-1**：Given 目前時段有 3 個以上餐點，When 我按下「轉盤！」，Then 轉盤開始轉動，結束後結果卡顯示「〇〇就吃」與一個餐點的完整名稱，轉盤上該扇區中心停在指針下並加粗框（US-05 AC1）。
- **AC-2**：Given 午餐勾選了 A、B、C，晚餐另有只勾晚餐的 D，When 我在午餐轉很多次，Then 每次結果都是 A、B、C 之一，從不出現 D（US-05 AC2）。
- **AC-3**：Given 轉盤正在轉動，When 我再按一次轉盤，Then 不會開始第二次轉動，按鈕維持「轉動中…」停用，停下後只顯示一個結果（US-05 AC3）。
- **AC-4**：Given 已經顯示結果，When 我按「再轉一次」，Then 可以重新轉，次數不限；新結果可以與上次相同（US-05 AC4）。
- **AC-5**：Given N 個餐點與均勻分布的亂數來源，When 呼叫 `pickIndex(n, random)`，Then 每個索引被選中的亂數區間長度都是 1/N，且結果永遠在 0 到 N−1（US-05 AC5）。
- **AC-6**：Given 電腦沒有連網，When 我按下轉盤，Then 轉盤功能完全正常，沒有錯誤或等待（US-05 AC6）。
- **AC-7**：Given 我轉過、重轉過很多次但沒有點擊結果，When 我關閉 App 再重新開啟，Then 資料目錄中沒有任何轉盤結果的紀錄，也沒有歷史畫面（US-05 AC7）。
- **AC-8**：Given 系統沒有設定減少動畫，When 我按下轉盤，Then 約 3 秒（測試容許 2.8–3.4 秒，Amber 2026-12-21 接受）後停下並顯示結果；轉動期間沒有任何可以跳過動畫的方式（US-05 AC8）。
- **AC-9**：Given 系統設定為減少動畫，When 我按下轉盤，Then 不播放轉動動畫，直接顯示結果（測試以 1 秒內出現結果判定，Amber 2026-12-21 接受），結果仍是目前時段的餐點之一（US-05 AC9）。
- **AC-10**：Given 轉盤正在轉動，When 我嘗試切換時段或按「新增餐點」或「操作引導」，Then 都不會發生，直到轉盤停下並顯示結果（US-01 AC6）。
- **AC-11**：Given 我依序新增「蛋餅」「飯糰」「三明治」並都勾早餐，When 我查看早餐轉盤，Then 從 12 點方向順時針的扇區依序是「蛋餅、飯糰、三明治」（US-01 AC7）。
- **AC-12**：Given 任意 N（3 到 50）、任意 index 與任意目前角度，When 呼叫 `spinDelta(n, index, currentDeg)`，Then 回傳值介於 1800（含）與 2160（不含），且轉完後第 index 格的中心線對準 12 點。
- **AC-13**：Given 視窗內容寬 1024、轉出 8 字名稱「紅燒半筋半肉牛麵」，When 我查看結果區，Then 結果區為精簡版（高 104），名稱完整顯示、「再轉一次」與名稱不重疊，頁面沒有水平捲軸（README §8.3）。

## 驗收測試

- **AC-1** → integration：`tests/acceptance/e2e/spin.spec.ts` › `三個以上餐點可轉並顯示一個結果`
- **AC-2** → integration：`tests/acceptance/e2e/spin.spec.ts` › `結果只來自勾選目前時段的餐點`（以 `page.emulateMedia({ reducedMotion: 'reduce' })` 加速重複轉 30 次）
- **AC-3** → integration：`tests/acceptance/e2e/spin.spec.ts` › `轉動中再按不會開始第二次轉動`
- **AC-4** → integration：`tests/acceptance/e2e/spin.spec.ts` › `再轉一次可以無限次重轉`
- **AC-5** → unit：`tests/acceptance/unit/wheel.test.ts` › `pickIndex 每個索引機率為 1/N`
- **AC-6** → integration：`tests/acceptance/e2e/spin.spec.ts` › `離線時轉盤正常`（以 `electronApp.evaluate` 對 `session.defaultSession` 啟用離線網路模擬）
- **AC-7** → integration：`tests/acceptance/e2e/spin.spec.ts` › `轉盤與重轉不寫入任何紀錄`（比對轉盤前後資料目錄的檔案清單與內容，只允許餐點庫以外無變化）
- **AC-8** → integration：`tests/acceptance/e2e/spin.spec.ts` › `一般動畫約三秒且無跳過方式`
- **AC-9** → integration：`tests/acceptance/e2e/spin.spec.ts` › `減少動畫時直接顯示結果`
- **AC-10** → integration：`tests/acceptance/e2e/spin.spec.ts` › `轉動中時段分頁新增與操作引導皆停用`
- **AC-11** → integration：`tests/acceptance/e2e/spin.spec.ts` › `轉盤扇區依建立時間順時針排列`
- **AC-12** → unit：`tests/acceptance/unit/wheel.test.ts` › `spinDelta 總轉角介於 1800 與 2160 並對準扇區中心`
- **AC-13** → integration：`tests/acceptance/e2e/spin.spec.ts` › `結果區寬度小於 700 時改用精簡版`（以 01 契約的視窗尺寸手段把視窗調到內容寬 1024）

## 平台驗證

- [ ] Windows 11 x64：一般設定下轉動約 3 秒、由快到慢、不回彈，停在扇區中心
- [ ] Windows 11 x64：「設定 > 協助工具 > 視覺效果 > 動畫效果」關閉後重開 App，轉盤直接顯示結果

## Definition of Done

- [ ] QA 已寫的 `tests/acceptance/` 驗收測試全部通過（Engineer 不得修改這些測試；與 Issue 不一致時回報主 agent）
- [ ] QA 驗收測試已 commit 在本 Issue 的 feature branch，Engineer 在同一分支實作、同一個 PR 合併；PR 中 QA commit 之後 `tests/acceptance/` 沒有被修改（裁決 N4）
- [ ] Engineer 自己的單元測試（`tests/unit/`）已補齊
- [ ] 單元測試覆蓋率符合專案門檻
- [ ] Lint 通過
- [ ] 開 PR 前資安檢查無問題
- [ ] PR 已經人工審核並合併

## 不在本次範圍

- 不足 3 個時的原因文字、提示卡、彈跳視窗：見 `05-not-enough-guidance.md`。
- 13 個以上餐點的扇區字級分級、清單「本次結果」高亮與自動捲動：見 `06-wheel-density-highlight.md`。
- 結果依時段保留、編輯或刪除後清除：見 `11-result-lifecycle.md`。
- 點擊結果開啟 Google Maps：見 `13-open-google-maps.md`。
- 權重、排除最近結果、跳過動畫：PRD §8 排除。
- 視窗縮放、斷點、窄版上下排與轉盤直徑 D 的公式（PRD §7「視窗」、Spec 裁決 Q14；README §8.3）：見 `16a-window-narrow-layout.md`。本 Issue 只做 D 參數化與結果區依自身寬度切換版型。
- 扇區寫不下名稱時不寫字、改用滑鼠或鍵盤查看（PRD F5、Spec 裁決 暫定8；README §8.5）：見 `06-wheel-density-highlight.md`。
- 結果保留但該時段掉到不足 3 個時的第三種結果區（Spec 裁決 Q5）：見 `11-result-lifecycle.md`。
