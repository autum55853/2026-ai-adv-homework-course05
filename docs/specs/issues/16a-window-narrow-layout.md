# 視窗可縮到 480×600，寬度不足時轉盤與清單改上下排且只出現垂直捲軸

## 功能說明

使用者可以把 Hunger 視窗縮小到最小 480×600（含 Windows 標題列）；寬度不足時轉盤與餐點清單由左右並排改成上下排，轉盤隨可用空間縮小，任何尺寸都只出現垂直捲軸，主畫面所有操作仍可完整完成。

## 關聯

- PRD：docs/pm/prd.md v0.8.1 §7「視窗」（含 v0.8.1 補註：480×600 量視窗外框含標題列）；G7；§9.3 Spec 裁決 Q14；§9.4 P1；§10.1「窄版」；附錄 R17、R20
- User Story：US-08 AC5；US-05 AC15（窄版轉盤寫不下字的情況）
- 設計稿：docs/design/exports/40-narrow-main-idle.png、41-narrow-result.png、42-narrow-list-scrolled.png、43-narrow-wheel-keyboard.png、44-narrow-not-enough.png、45-narrow-result-kept.png、60-narrow-log-cleanup-failed.png；docs/design/README.md §8.1（窄版 Frame 480×600 含 32px 標題列）、§8.3、§8.11 Q3。稿 26（1024×720）已被取代（README §8.2）
- 相依 Issue：06-wheel-density-highlight.md、15b-data-missing.md（15b 間接涵蓋 02–15a 其餘功能 Issue）
- 開工前置（QA 關卡，裁決 Q2、N4、N5）：QA 先寫好本 Issue「驗收測試」欄位列出的 `tests/acceptance/` 測試，commit 到本 Issue 的 feature branch 並在 Issue 留言寫明分支名稱，完成後加 `qa-ready`；主 agent 確認直接相依已合併後再加 `ready`，Engineer 才可領取，並在同一分支實作（流程見 README §4）
- 資安約束來源：`docs/security/2026-12-16-pr-pm-docs.md`（SEC-A #4）、`docs/security/2026-12-22-pr-prd-v0.8.1.md`「其他」三點

## 優先級與估點

- 優先級：P1 重要
- 估點：3

## 規則或規格

**最小視窗尺寸**（PRD §7「視窗」、9.4 P1、v0.8.1 補註；README §8.11 Q3；`docs/security/2026-12-22-pr-prd-v0.8.1.md`「其他」）
- 最小 480×600，量的是**整個視窗外框**，包含最上方的 Windows 標題列，不是只算內容區；對應的內容區約 480×568（README §8.11 Q3）。使用者不能把視窗縮得更小。
- BrowserWindow 的 `minWidth`／`minHeight`、`useContentSize` 等參數怎麼搭配才會限制外框尺寸，**實作時查 Electron 官方文件確認**，不憑記憶設定；PR 說明附上查閱的文件連結與結論。驗收一律量外框尺寸。
- 使用系統原生框線（標題列由 Windows 繪製）；不使用 `frame: false` 或 `titleBarOverlay`。若實作需要自訂標題列，先回報主 agent 轉問 PM／UI/UX 尺寸怎麼量；SEC-A #4 的視窗資安基線維持不變。
- 初始尺寸維持 1280×800（01）。

**斷點與版面**（README §8.3，以視窗內容寬度 W 判斷）
- W ≥ 1180：左右並排，清單面板 388。
- 960 ≤ W ≤ 1179：左右並排，清單面板 340。
- W < 960：**上下排（窄版）**，由上到下：轉盤 → 結果區 → 清單；內容欄寬 `min(W − 32, 640)` 置中。結果區在窄版一律是精簡版（04、05、11 已依結果區寬度切換）。

**窄版主畫面**（README §8.3；設計稿 40–45）
- 頁首（120，含 2px 底線）：第一列品牌（logo 36、「Hunger」18 粗體，隱藏副標）＋「操作引導」；第二列四個時段分頁等寬（各約 106）、高 44、間距 8。頁首**不固定**。DOM 與焦點順序維持「分頁 → 操作引導」，不另做窄版順序。
- 整頁一起垂直捲動；清單面板**不另外捲動**，全部列出，不顯示「還有 N 個，向下捲動」，避免巢狀捲動。標題列是系統視窗框，不捲動。
- 轉盤直徑：左右並排時 `D = min(480, 舞台寬, 舞台高 − 20 − 112)`；窄版 `D = clamp(240, min(內容欄寬 − 32, 內容區高 − 288 − 提示列高), 400)`，提示列高只在 14b 的紀錄提示列出現時計入（60 ＋ 間距 12）。以實際內容區高度計算（README §8.3）。480×600 下 D = 280；出現紀錄提示列時 D = 240。中心軸與指針依 04 的三級尺寸。
- 轉盤寫不寫得下名稱沿用 06 的判斷，以當下的 D 計算（例如 D = 280、12 個餐點、有 8 字名稱 → 整個轉盤不寫字，設計稿 40、43）。
- 轉完**不自動捲動頁面**（避免把結果卡捲走）；清單該列仍高亮「本次結果」，焦點照 04、13 移到結果卡左半邊。
- 「帶我去看」（09）在窄版關閉表單後，把頁面捲到該列（置中）並高亮。
- 根容器 `overflow-x: hidden`，flex 子項 `min-width: 0`；長文字（檔案路徑、名稱）`overflow-wrap: anywhere`。任何寬度只出現垂直捲軸。

**驗收測試介面**（供 `tests/acceptance/unit`，路徑與簽名為測試契約，Engineer 若需調整須回報主 agent）
- 模組 `src/shared/layout.ts` 匯出：
  - `layoutMode(contentWidth: number): 'wide' | 'medium' | 'narrow'`：≥ 1180 → wide；960–1179 → medium；< 960 → narrow。
  - `narrowWheelDiameter(contentWidth: number, contentHeight: number, noticeBar: boolean): number`：依上方窄版公式計算（內容欄寬 = `min(contentWidth − 32, 640)`；`noticeBar` 為 true 時扣 72）。

## 錯誤與邊界情境

| 情境 | 輸入／狀態 | 預期行為 | 顯示訊息 |
|---|---|---|---|
| 縮到比最小還小 | 拖曳視窗邊框到 400×500 | 外框停在 480×600，不能更小 | 無 |
| 斷點邊界 | 內容寬 959 → 960 | 由上下排改回左右並排（清單 340） | 無 |
| 斷點邊界 | 內容寬 1179 → 1180 | 清單面板 340 → 388 | 無 |
| 最小尺寸 | 外框 480×600 | 轉盤 D = 280；轉盤與結果區在第一屏完整可見，清單在下方需捲動 | 無 |
| 最小尺寸＋紀錄提示列 | 14b 的提示列出現 | 轉盤 D = 240，提示列在版面流內，不蓋住按鈕 | 「地圖開啟紀錄暫停寫入」 |
| 窄版轉盤寫不下字 | D = 280、12 個餐點、有 8 字名稱 | 整個轉盤不寫字，滑鼠與鍵盤查看名稱（06） | 無 |
| 窄版轉完 | 轉盤停下 | 頁面不自動捲動；清單該列高亮 | 「本次結果」 |
| 窄版帶我去看 | 09 的 G3 狀態按「帶我去看」 | 表單關閉，頁面捲到該列置中並高亮 | 「你剛才輸入的」 |
| 長名稱與長路徑 | 8 字名稱、很長的資料檔路徑 | 任意斷行，不撐出水平捲軸 | 無 |

## 驗收條件

- **AC-1**：Given App 已開啟，When 我把視窗縮小，Then 視窗外框（含 Windows 標題列）最小只能縮到 480×600，不能再更小（US-08 AC5 第 1 句）。
- **AC-2**：Given App 已開啟，When 視窗內容寬度小於 960，Then 轉盤與餐點清單改為上下排列（轉盤 → 結果區 → 清單）；When 內容寬度為 960–1179，Then 左右並排且清單面板 340；When 1180 以上，Then 清單面板 388（US-08 AC5 第 2 句、README §8.3）。
- **AC-3**：Given 視窗外框分別為 480×600、內容寬 959、內容寬 960、1024×720、1280×800，When 我檢查主畫面，Then 每個尺寸都沒有水平捲軸（文件可捲動寬度不大於可視寬度），只會出現垂直捲軸（US-08 AC5 最後一句）。
- **AC-4**：Given 視窗外框為 480×600，When 我依序切換時段、新增、編輯、刪除餐點、轉盤、點擊結果，Then 每個操作都完成，沒有被遮住或擠壞的內容（必要時垂直捲動即可操作）（US-08 AC5 第 1 句後段）。
- **AC-5**：Given 外框 480×600（內容區 480×568），When 呼叫 `narrowWheelDiameter(480, 568, false)` 與 `narrowWheelDiameter(480, 568, true)`，Then 分別回傳 280 與 240；When 呼叫 `layoutMode` 於 959、960、1179、1180，Then 依序為 narrow、medium、medium、wide。
- **AC-6**：Given 視窗外框為 480×600、目前時段有 12 個餐點且其中一個是 8 字名稱，When 我查看轉盤，Then 扇區不寫字；When 我把滑鼠移到扇區上或用方向鍵查看，Then 顯示該扇區的餐點名稱（US-05 AC15、設計稿 40、43）。
- **AC-7**：Given 視窗外框為 480×600 且已捲到頁面上方，When 我轉盤得到結果，Then 頁面不自動捲動、結果卡仍在可視範圍，清單中該列高亮「本次結果」；Given 09 的「已在〇〇清單中」狀態，When 我按「帶我去看」，Then 表單關閉、頁面捲到該列並置中高亮（README §8.3）。

## 驗收測試

- **AC-1** → integration：`tests/acceptance/e2e/window.spec.ts` › `視窗外框最小為 480x600`（以 01 契約的視窗尺寸手段嘗試設為 400×500，再讀回外框尺寸）；手動步驟：1. Windows 11 拖曳視窗右下角縮到最小。2. 以 Windows 剪取工具量測含標題列的外框。預期：480×600
- **AC-2** → integration：`tests/acceptance/e2e/window.spec.ts` › `依內容寬度切換上下排與左右並排`
- **AC-3** → integration：`tests/acceptance/e2e/window.spec.ts` › `各尺寸都沒有水平捲軸`
- **AC-4** → integration：`tests/acceptance/e2e/window.spec.ts` › `最小尺寸下主要操作皆可完成`
- **AC-5** → unit：`tests/acceptance/unit/layout.test.ts` › `layoutMode 與 narrowWheelDiameter 符合設計斷點與公式`
- **AC-6** → integration：`tests/acceptance/e2e/window.spec.ts` › `窄版轉盤寫不下字時可用滑鼠與鍵盤查看`
- **AC-7** → integration：`tests/acceptance/e2e/window.spec.ts` › `窄版轉完不自動捲動且帶我去看捲到該列`

## 平台驗證

- [ ] Windows 11 x64：視窗拖到最小，以剪取工具量外框為 480×600；在最小尺寸下操作新增、編輯、刪除、轉盤、開地圖，只出現垂直捲軸，主畫面與設計稿 40–45 一致

## Definition of Done

- [ ] QA 已寫的 `tests/acceptance/` 驗收測試全部通過（Engineer 不得修改這些測試；與 Issue 不一致時回報主 agent）
- [ ] QA 驗收測試已 commit 在本 Issue 的 feature branch，Engineer 在同一分支實作、同一個 PR 合併；PR 中 QA commit 之後 `tests/acceptance/` 沒有被修改（裁決 N4）
- [ ] Engineer 自己的單元測試（`tests/unit/`）已補齊
- [ ] 單元測試覆蓋率符合專案門檻
- [ ] Lint 通過
- [ ] PR 說明附上 Electron 官方文件中關於最小尺寸與 `useContentSize` 的連結與結論
- [ ] 開 PR 前資安檢查無問題
- [ ] PR 已經人工審核並合併

## 不在本次範圍

- 窄版首次使用引導、所有畫面的窄版總驗收（US-08 AC7）、淺色外觀與離線：見 `16b-onboarding-narrow-light-offline.md`。
- 各對話框、錯誤頁、開地圖失敗提示、紀錄提示列本身的窄版規則：已在 03、05、07、08、09、10、11、13、14b、15a、15b 實作。
- 自訂標題列（`frame: false`、`titleBarOverlay`）：見上方「最小視窗尺寸」，需先回頭問 PM／UI/UX。
- 觸控與平板模式：PRD 只支援 Windows 11 桌面。
