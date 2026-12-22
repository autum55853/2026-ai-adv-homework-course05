# 轉盤扇區寫不下名稱時改用滑鼠或鍵盤查看，並在清單標示本次結果

## 功能說明

餐點數量不設上限，轉盤也會隨視窗縮小，扇區不一定寫得下名稱。轉盤依當下大小與餐點數判斷：寫得下就直接在扇區顯示名稱；只要有一個寫不下，整個轉盤都不寫字，改成滑鼠移到扇區上（或用鍵盤方向鍵）時以半透明標籤顯示名稱。結果則由結果卡與清單「本次結果」高亮清楚呈現。

## 關聯

- PRD：docs/pm/prd.md v0.8.1 §6 F5（扇區名稱，來源 Spec 裁決 暫定8）；§9.1 Q9（數量不設上限）；§10「轉盤可讀性」「名稱 8 個字以內」、§10.1「扇區寫不下字」；附錄 R10、R20
- User Story：US-05 AC1（結果清楚顯示）、AC15（寫不下時滑鼠移上去顯示名稱）
- 設計稿：docs/design/exports/06-meals-20.png（13–24 個寫字）、05-many-meals-30.png（25 個以上不寫字、清單自動捲到結果列）、04-result.png（清單「本次結果」高亮）、31-wheel-hover-label.png（滑鼠移上去顯示名稱）、43-narrow-wheel-keyboard.png（鍵盤檢視）；docs/design/README.md §3.3「轉盤名稱」、§4.2 停下後第 3 點、§8.5、§8.11 Q1
- 相依 Issue：04-spin-wheel.md
- 開工前置（QA 關卡，裁決 Q2、N4、N5）：QA 先寫好本 Issue「驗收測試」欄位列出的 `tests/acceptance/` 測試，commit 到本 Issue 的 feature branch 並在 Issue 留言寫明分支名稱，完成後加 `qa-ready`；主 agent 確認直接相依已合併後再加 `ready`，Engineer 才可領取，並在同一分支實作（流程見 README §4）
- 資安約束來源：`docs/security/2026-12-16-pr-pm-docs.md`（SEC-A #3）、`docs/security/2026-12-21-pr-prd-v0.8.md`（SEC-D #9）、`docs/security/2026-12-21-pr-uiux-v0.8.md`（SEC-E #3）

## 優先級與估點

- 優先級：P1 重要
- 估點：5

## 規則或規格

**寫不寫得下的判斷**（README §8.5「判斷規則」；Amber 2026-12-21 裁決 UI/UX Q1：整個轉盤一起判斷）
1. 字級：N ≤ 12 → D ≥ 440 用 16px，否則 14px；13 ≤ N ≤ 24 → 13px；**N ≥ 25 一律不寫字**。字重 500。
2. 圓盤半徑 `R = (D − 20) / 2`；中心軸半徑 `h` 與指針高依 04 的三級尺寸（D ≥ 440：中心軸 64、指針高 42；320 ≤ D < 440：56、34；D < 320：44、28）；指針伸進圓盤的深度 `p = 指針高 − 12`。
3. 文字起點 `r0 = max(h + 8, 0.65 × 字級 ÷ sin(π / N))`；終點 `r1 = R − p − 6`；可用長度 `L = r1 − r0`。
4. 以實際字型量測（canvas `measureText`，Noto Sans TC 500）**每一個**名稱的寬度；**全部 ≤ L 才寫字，只要有一個放不下，整個轉盤都不寫字**。
5. 視窗縮放（rAF 或 100ms 節流）、該時段餐點變動、字型載入完成（`document.fonts.ready`）時重算。
- 驗算表（README §8.5，作為單元測試期望值）：D 480／N 12／16px → L 153.8；D 480／N 24／13px → L 129.3；D 400／N 12／14px → L 126；D 280／N 12／14px → L 72.8；D 240／N 12／14px → L 52.8（允許 ±0.1 誤差）。
- 寫字時：左半圈文字翻轉 180°，不會上下顛倒（README §3.3）。

**滑鼠移上去的名稱標籤**（README §8.5，設計稿 31）
- 只在「不寫字」模式啟用；寫得下字時不顯示標籤。
- 樣式：底色 `#1C1917D9`（85%），白字 15px 粗體、行高 22，內距 6×10，圓角 8，無框無陰影；被指到的扇區框線 2 → 4px。
- 位置：標籤中心在該扇區中線上、距圓心 0.62R，**文字不旋轉**；若壓到中心軸（半徑 h + 4）就沿中線往外推；再限制在轉盤舞台內（留 8px），不可撐出水平捲軸。標籤固定在扇區上、不跟著游標移動；`pointer-events: none`。
- 游標進入扇區立即顯示；離開轉盤或按下轉盤時隱藏。**轉動中不顯示**，轉動期間不偵測游標，停下後才恢復。有結果時也可用（結果本身一律在結果卡顯示完整名稱）。

**鍵盤檢視**（README §8.5「鍵盤」，設計稿 43；PRD §10.1 交 UI/UX 決定的鍵盤對應）
- 不寫字模式下，轉盤成為一個 Tab 停駐點：`tabindex="0"`、`role="group"`、`aria-roledescription="轉盤"`、`aria-label="〇〇轉盤，N 個餐點，用左右方向鍵查看名稱"`；焦點順序在「操作引導」之後、轉盤按鈕之前。
- ←／↑ 上一個、→／↓ 下一個（順時針）、Home／End 第一個／最後一個；標籤同滑鼠樣式，第二行顯示「k／N・← → 切換」；`aria-live="polite"` 朗讀「第 k 個，共 N 個：名稱」。焦點框為圓盤外 5px、3px `#1D4ED8` 圓環。
- Enter／Space **不**轉盤（避免誤觸）。寫得下字或轉動中時轉盤不可聚焦（`tabindex="-1"`）。

**名稱顯示的資安規則**（SEC-A #3、SEC-D #9、SEC-E #3）
- 扇區名稱、標籤文字、`aria-live` 朗讀內容中的餐點名稱，只能用 `textContent`、`createTextNode` 或 Canvas `fillText` 寫入；`aria-label` 用 `setAttribute` 或框架的屬性繫結。
- 禁止 `innerHTML`、`insertAdjacentHTML`、用模板字串拼 SVG。

**清單「本次結果」**（README §4.2 停下後第 3 點，設計稿 04、05）
- 結果出現後，清單中該餐點的列：底色 `#FFEDD5`、2px `#C2410C` 框、名稱後加綠色標籤「本次結果」（`#0F766E` 底白字）。
- 左右並排版面：若該列不在清單可視範圍，清單面板自動捲動使其可見。窄版（上下排，屬 16a）不自動捲動頁面、只保留高亮（README §8.3）。
- 左右並排版面的清單可捲動且下方還有未顯示的列時，清單底部顯示「還有 N 個，向下捲動」（`lucide:chevrons-down`），N 為可視範圍下方尚未顯示的列數；捲到底時隱藏（「捲到底時隱藏」為暫定值，Amber 2026-12-21 接受）。窄版清單不內捲、全部列出，不顯示這行（README §8.3，屬 16a）。

**驗收測試介面**（供 `tests/acceptance/unit`，路徑與簽名為測試契約，Engineer 若需調整須回報主 agent）
- 模組 `src/shared/wheel-label.ts` 匯出：
  - `sectorFontPx(n: number, d: number): number | null`：依規則 1 回傳 16、14、13，N ≥ 25 回傳 `null`。
  - `labelSpan(d: number, n: number, fontPx: number): number`：依規則 2、3 回傳 L。
  - `labelsFit(widths: number[], span: number): boolean`：全部寬度 ≤ span 才回傳 true。

## 錯誤與邊界情境

| 情境 | 輸入／狀態 | 預期行為 | 顯示訊息 |
|---|---|---|---|
| 13–24 個、寫得下 | D 480、N 20、含 8 字名稱（約 104px ≤ 129.3） | 每個扇區寫字，13px | 無 |
| 25 個以上 | N 30 | 不寫字，啟用滑鼠標籤與鍵盤檢視 | 無 |
| 只有一個名稱寫不下 | 其他名稱都短，但有一個超過 L | 整個轉盤都不寫字 | 無 |
| 轉動中移動滑鼠 | 不寫字模式、轉動中 | 不顯示標籤 | 無 |
| 離開轉盤 | 游標移出轉盤 | 標籤隱藏 | 無 |
| 鍵盤在寫字模式 | N 12、寫得下 | 轉盤不是 Tab 停駐點 | 無 |
| 鍵盤按 Enter／Space | 焦點在不寫字的轉盤 | 不開始轉動 | 無 |
| 名稱含 HTML 字元 | 名稱「`<b>x</b>`」（8 個字） | 扇區標籤與朗讀都顯示原字串，不產生 HTML 元素 | 「`<b>x</b>`」 |
| 結果列在清單最下方 | 左右並排、結果是第 30 個 | 清單自動捲到該列並高亮 | 「本次結果」 |
| 字型尚未載入 | 啟動當下 Noto Sans TC 未就緒 | 字型載入完成後重算一次 | 無 |

## 驗收條件

- **AC-1**：Given 轉盤 D = 480、目前時段有 20 個餐點（含一個 8 字名稱），When 我查看轉盤，Then 每個扇區都顯示名稱，字級 13px，8 字名稱完整顯示（US-05 AC15 寫得下的情況）。
- **AC-2**：Given 目前時段有 30 個餐點，When 我查看轉盤，Then 扇區內沒有名稱文字；When 我轉盤得到結果，Then 結果卡顯示完整名稱，清單中該列高亮並標「本次結果」（US-05 AC1）。
- **AC-3**：Given 左右並排版面、目前時段有 30 個餐點且結果是清單最下方、不在可視範圍的那一個，When 轉盤停下，Then 清單自動捲動使該列完整可見。
- **AC-4**：Given 左右並排版面、目前時段有 12 個餐點，When 我查看清單底部，Then 顯示「還有 N 個，向下捲動」，N 等於可視範圍下方尚未顯示的列數。
- **AC-5**：Given README §8.5 驗算表的五組 D、N、字級，When 呼叫 `labelSpan`，Then 回傳值分別約為 153.8、129.3、126、72.8、52.8；When 呼叫 `sectorFontPx`，Then N 12／D 480 為 16、N 12／D 400 為 14、N 20 為 13、N 25 為 null。
- **AC-6**：Given 一組寬度只有一個大於 L，When 呼叫 `labelsFit`，Then 回傳 false（整個轉盤不寫字）；Given 全部都 ≤ L，Then 回傳 true（README §8.11 Q1）。
- **AC-7**：Given 目前時段有 30 個餐點（不寫字模式），When 我把滑鼠移到某個扇區上，Then 以半透明深色背景顯示該扇區的餐點名稱、文字不旋轉、標籤不擋住滑鼠事件；When 游標離開轉盤或我按下轉盤，Then 標籤消失，轉動期間不再出現，停下後恢復（US-05 AC15 寫不下的情況）。
- **AC-8**：Given 目前時段有 30 個餐點，When 我用 Tab 移動焦點，Then 焦點在「操作引導」之後、轉盤按鈕之前停在轉盤上；When 我按 →、End、Home，Then 標籤與朗讀分別換到下一個、最後一個、第一個（例如「第 2 個，共 30 個：鍋貼」）；When 我按 Enter 或 Space，Then 轉盤不會開始轉動；Given 目前時段只有 12 個且寫得下，Then 轉盤不是 Tab 停駐點。
- **AC-9**：Given 目前時段有 30 個餐點，其中一個名稱是「`<b>x</b>`」，When 我把滑鼠移到它的扇區或用鍵盤選到它，Then 標籤與朗讀內容都是原本的 8 個字元，頁面中沒有因此產生 `<b>` 元素（SEC-D #9、SEC-E #3）。

## 驗收測試

- **AC-1** → integration：`tests/acceptance/e2e/wheel-density.spec.ts` › `寫得下時 13 到 24 個餐點的扇區名稱為 13px 且完整`
- **AC-2** → integration：`tests/acceptance/e2e/wheel-density.spec.ts` › `25 個以上不寫字且以結果卡與清單高亮呈現`
- **AC-3** → integration：`tests/acceptance/e2e/wheel-density.spec.ts` › `結果列不在可視範圍時清單自動捲動`
- **AC-4** → integration：`tests/acceptance/e2e/wheel-density.spec.ts` › `清單底部顯示還有幾個向下捲動`
- **AC-5** → unit：`tests/acceptance/unit/wheel-label.test.ts` › `labelSpan 與 sectorFontPx 符合設計驗算表`
- **AC-6** → unit：`tests/acceptance/unit/wheel-label.test.ts` › `labelsFit 只要一個放不下就整個不寫字`
- **AC-7** → integration：`tests/acceptance/e2e/wheel-density.spec.ts` › `不寫字時滑鼠移到扇區顯示名稱且轉動中不顯示`
- **AC-8** → integration：`tests/acceptance/e2e/wheel-density.spec.ts` › `不寫字時可用方向鍵查看扇區名稱且 Enter 不轉盤`
- **AC-9** → integration：`tests/acceptance/e2e/wheel-density.spec.ts` › `扇區標籤以純文字顯示含 HTML 字元的名稱`

## 平台驗證

- [ ] Windows 11 x64：以 20 個與 30 個餐點目視比對設計稿 06、05、31；用鍵盤方向鍵查看扇區名稱，朗讀程式（Windows 朗讀程式）唸出「第 k 個，共 N 個：名稱」

## Definition of Done

- [ ] QA 已寫的 `tests/acceptance/` 驗收測試全部通過（Engineer 不得修改這些測試；與 Issue 不一致時回報主 agent）
- [ ] QA 驗收測試已 commit 在本 Issue 的 feature branch，Engineer 在同一分支實作、同一個 PR 合併；PR 中 QA commit 之後 `tests/acceptance/` 沒有被修改（裁決 N4）
- [ ] Engineer 自己的單元測試（`tests/unit/`）已補齊
- [ ] 單元測試覆蓋率符合專案門檻
- [ ] Lint 通過
- [ ] 開 PR 前資安檢查無問題
- [ ] PR 已經人工審核並合併

## 不在本次範圍

- 轉盤直徑 D 隨視窗變化（例如 480×600 下 D = 280、8 字名稱寫不下而整個轉盤不寫字，設計稿 40–43）與窄版清單不內捲：見 `16a-window-narrow-layout.md`。本 Issue 的判斷函式要以當下的 D 計算，16a 只負責提供 D。
- 結果保留但不足 3 個時的轉盤區（停用虛線圓）：見 `11-result-lifecycle.md`。
- 餐點數量上限：PRD Q9 不設上限。
- 觸控操作：PRD 只支援 Windows 11 桌面，設計稿只定義滑鼠與鍵盤。
