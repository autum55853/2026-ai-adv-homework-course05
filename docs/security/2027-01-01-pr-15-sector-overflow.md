# 資安檢查：feat/15-sector-overflow（push 前）

- 日期：2027-01-01
- 檢查者：hunger-security（唯讀）
- Issue：#15（轉盤扇區寫不下名稱時改用滑鼠／鍵盤查看、清單標示本次結果）
- 分支：`feat/15-sector-overflow`（worktree `../hunger-15`）
- 範圍：`git diff e7f2c80 222a896`（1 commit：222a896，15 個檔案 +1175/-84）。e7f2c80 是 merge origin/main f9d7a6a 的 commit，帶進來的 main 內容已經審過，不在這次範圍
- 結論：**通過**

## 變更摘要

- 新增 `src/shared/wheel-label.ts`：純邏輯，算字級、文字起訖半徑、判斷寫不寫得下、處理鍵盤方向鍵切換扇區、算名稱標籤的座標。不碰 DOM
- 新增 `src/renderer/text-measure.ts`：用 canvas 2D 的 `measureText` 量文字寬度，canvas 不畫任何內容
- 新增 `src/renderer/use-fonts-loaded.ts`：呼叫 `document.fonts.load`，確保名稱用到的字型分片已載入，載完後重繪
- `Wheel.tsx`：寫不下字時整個轉盤不寫字，改成滑鼠指到或用方向鍵選到扇區時顯示名稱標籤，並加上 aria-live 朗讀
- `MealListPanel.tsx`：「本次結果」那一列高亮並加上 badge；清單放不下時自動捲到結果列，底部提示「還有 N 個，向下捲動」
- `App.tsx`：傳 `key={wheelKey}` 與 `resultId` 給子元件
- `styles.css`：新增標籤、焦點環、結果列的樣式
- `vitest.config.mts`：新增 `setupFiles: ['tests/unit/support/dom-stubs.ts']`
- 測試：`tests/unit/` 新增或修改 6 個測試檔，`tests/unit/support/render.ts` 加了滑鼠與焦點的 helper

## 檢查項目

| 項目 | 結果 |
|---|---|
| 餐點名稱進 DOM | 安全：扇區名稱、名稱標籤、清單名稱、badge、捲動提示都用 JSX 文字節點；`aria-label` 和 aria-live 內容是 React 屬性或文字繫結，React 會跳脫。diff 裡搜 `innerHTML`／`dangerouslySetInnerHTML`／`outerHTML`／`insertAdjacent`／`srcdoc`／`href=`，都沒有結果 |
| 餐點名稱進 canvas | 安全：`measureTextWidth` 只把名稱交給 `context.measureText()` 量寬度，不畫、不解析；`context.font` 由常數 `FONT_FAMILY` 和數字字級、字重組成，沒有用到使用者字串 |
| `document.fonts.load` 帶入使用者字串 | 安全：第一個參數（CSS font 描述）是常數 `500 16px ${FONT_FAMILY}`，使用者的名稱只放在第二個參數 `text`。`text` 只用來挑要載入哪些 unicode-range 分片，不會被當成 CSS 解析。字型來自本機打包的 `@fontsource-variable/noto-sans-tc`（`src/renderer/main.tsx:1`），CSP 設了 `font-src 'self'`、`connect-src 'none'`（`src/renderer/index.html:7`），不會連外 |
| inline style | 安全：`left`／`top`／`fontSize`／`width` 都是數字，`transform` 字串全部由數字組成，沒有把名稱拼進 style |
| `data-sector` 與事件處理 | 安全：`Number(data-sector)` 讀的是元件自己寫進去的索引，只拿來當 `names[]` 的索引，再以文字節點顯示；Enter／Space 沒有處理，不會觸發轉盤 |
| 新依賴 | 無：`package.json`、`package-lock.json` 的 diff 是空的。`ChevronsDown` 來自既有的 `lucide-react` |
| main／preload／IPC／CI | 沒變：`src/main`、`src/preload`、`.github`、`electron.vite.config.*` 的 diff 是空的 |
| `tests/acceptance/` | 沒變：diff 是空的 |
| `vitest.config.mts` | 只加了 `setupFiles`。`include`、`coverage.include`／`exclude` 沒變，門檻仍然四項都是 100。`dom-stubs.ts` 只在 jsdom 環境補上 canvas 2D 和 `document.fonts` 的替身，node 環境會整份略過；`tests/acceptance/unit` 沒有用 jsdom 的檔案 |
| 跳過測試或忽略覆蓋率 | 無：diff 搜 `.skip`／`.only`／`.todo`／`it.fails`／`istanbul`／`c8 ignore`／`v8 ignore`／`eslint-disable`，都沒有結果 |
| 機敏資訊 | 無：diff 搜 token／secret／password／ghp_／github_pat／api_key，都沒有結果 |
| 誤 commit 的檔案 | 無：`git ls-tree -r 222a896` 裡沒有 `node_modules`，也沒有 `*.bak-*` |

## 發現

無。這次改動只在 renderer 端做版面計算和互動，沒有碰到 IPC、檔案或網路。新加的使用者字串輸出點（名稱標籤、aria-live、本次結果列）都用文字節點呈現，沿用 SEC-A #3、SEC-D #9 的既有做法。

## 提醒（不算發現）

- worktree 根目錄的 `node_modules` 是符號連結，`git status` 顯示成 `??`。`.gitignore:2` 的 `node_modules/` 結尾有斜線，只比對目錄，比對不到符號連結，所以 `git add -A`／`git add .` 會把它收進 commit。這次的 commit 沒有包含它；之後在這個 worktree commit 時請照檔名 stage。
