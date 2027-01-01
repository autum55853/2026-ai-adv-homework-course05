# 資安檢查：#14 時段不足停用轉盤（feat/14-spin-guard）

- 日期：2026-12-30
- 範圍：`git diff baf3d31 824bd1c`（8500cc8、824bd1c；20 個檔案，+1296／-184）。baf3d31 對 main 只多 QA 的 `tests/acceptance/e2e/not-enough.spec.ts`，merge 沒帶進其他改動
- 方法：security-review（只看 diff 新增的攻擊面）
- 審查者：hunger-security（唯讀；本檔由主 agent 依其報告寫入）
- 結論：**通過**

## 逐項檢查

| 項目 | 結果 | 依據 |
|---|---|---|
| HTML 注入、eval | 沒有 | diff 新增行沒有 dangerouslySetInnerHTML、innerHTML、outerHTML、insertAdjacentHTML、document.write、eval、new Function、字串版 setTimeout、window.open、動態 import／require |
| NotEnoughDialog 顯示內容 | 文字節點，來源是固定常數 | `NotEnoughDialog.tsx:50`、`:56-58`、`:68`：時段名稱來自 `PERIOD_LABELS[popupPeriod]`（`App.tsx:189`），不是使用者輸入；數量是數字 |
| 使用者輸入的餐點名稱 | 跟原本一樣用文字節點 | `MealListPanel.tsx` 名稱列只是包進新的 `div`；虛線列是固定文字加數字（`:56-57`）；`Wheel.tsx` 佔位文字是時段名稱加數量（`:540`），名稱不進 SVG |
| use-dialog-keys | 沒有資安影響 | 從 AddMealDialog 原封不動抽出來（Esc、Tab 焦點限制）；只監聽 document keydown，卸載時移除 |
| use-not-enough-popup | 只在記憶體 | 用 `useRef(Set)` 記錄已跳過窗的時段，不寫磁碟、不呼叫 IPC（`use-not-enough-popup.ts:20-24`） |
| 轉盤停用 | 原生 disabled | 不足時的「轉盤！」有 `disabled`、沒有 onClick（`ResultArea.tsx:467`）；背景在彈窗開著時加上 `inert`（`App.tsx:158`） |
| inline style／CSS | 沒有使用者輸入 | `styles.css` 新增行沒有 url(、@import、expression |
| preload／main／IPC、套件、設定、workflow | 沒動 | `git diff --name-only main 824bd1c` 對 src/main、src/preload、package*.json、eslint／vitest／playwright／tsconfig／electron.vite 設定、.github 沒有輸出；renderer 只用既有的 `window.hunger.getInitialState`、`addMeal` |
| 驗收測試 | 沒改 | `git diff baf3d31 824bd1c` 不含 tests/acceptance/ |
| 單元測試、lint 強度 | 沒放寬 | 新增行沒有 eslint-disable、ts-ignore、ts-expect-error、.skip、.only、fixme；刪掉的 `canSpin` 相關測試已改寫成 `missing` 版本，新的斷言更多 |
| 機敏資訊、暫存檔 | 沒有 | 新增行沒有 key、secret、token、password、本機絕對路徑；`git ls-files` 沒有 .bak、.env、測試產物 |

自檢指令：`npx eslint .` exit 0；`npx vitest run --configLoader runner --coverage` 22 檔 325 項全過、覆蓋率 100%。

## 發現

沒有中或高嚴重度的發現。

## 殘餘風險（不阻擋）

1. `spin()` 和 `pickIndex` 仍然靠 UI 停用擋住 n<3（同 #13 殘餘 1）。之後 #16～#18 改呼叫 `show` 或新增觸發點時，要自己檢查數量。
2. 名稱可以含 bidi 或零寬字元（同 #12 殘餘 2），屬於 UX 問題。
3. 這輪資安檢查沒有跑 e2e。AC-9 視窗類驗收要以 Windows 實跑為準（L-012、L-017）。
