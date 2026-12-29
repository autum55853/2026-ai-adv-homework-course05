# 資安檢查：#11 時段預選（feat/11-period-preselect）

- 日期：2026-12-29
- 範圍：`git diff main...feat/11-period-preselect`（Engineer commit ef0c4e8，13 個檔案；分支已 merge main）
- 方法：security-review（只看 diff 新增的攻擊面）
- 審查者：hunger-security（唯讀；本檔由主 agent 依其報告寫入）
- 結論：**通過**

## 逐項檢查

| 項目 | 結果 | 依據 |
|---|---|---|
| renderer 新增 IPC／Node 存取 | 沒有 | 新檔 `PeriodTabs.tsx`、`MealListPanel.tsx`、`shared/period.ts` 只 import react、lucide-react、`../shared/period`；`src/renderer`、`src/shared` 無 `ipcRenderer`／`window.`／`fetch(`／`localStorage` |
| HTML 注入、eval | 沒有 | diff 無 `dangerouslySetInnerHTML`、innerHTML 類、`eval(`、`new Function`、`require(`；畫面文字皆以 JSX children 顯示（`MealListPanel.tsx:17`、`:19`），來源是常數表與數字，無使用者輸入；ESLint 禁用規則仍在（`eslint.config.mjs:9-25`、`:40` `noInlineConfig`），`npm run lint` 無錯誤 |
| 外部連線 | 沒有 | diff 無 URL、fetch、WebSocket、`openExternal`；`styles.css` 新增部分無 `url(`／`@import` |
| 時間來源 | 無風險 | `App.tsx:15` 只在第一次 render 時呼叫 `periodAt(new Date())`；`period.ts:24-30` 為純函式，輸出限定四個時段之一 |
| 依賴與 lockfile | 沒變動 | `package.json`、`package-lock.json` 不在 diff 內；`npm audit` 0 個漏洞 |
| Electron 設定 | 沒被動到 | diff 未碰 `src/main`、`src/preload`、`index.html`、vite／eslint 設定、`.github`；HEAD 的 `src/main/index.ts:20-22` 仍為 contextIsolation true／nodeIntegration false／sandbox true，`:27-28` 擋開新視窗與導航，`index.html:6` CSP 未改 |
| 寫死憑證、敏感資訊 | 沒有 | diff 無 key、token、email、本機絕對路徑 |
| 驗收測試完整性 | 符合 | `git diff main HEAD -- tests/acceptance/` 只剩 `e2e/period-tabs.spec.ts`、`unit/period.test.ts`；ef0c4e8 與 merge 0ae097b 都沒碰這兩個檔；跟 QA 第一個 commit 94d6d68 對照，unit 未變，e2e 5→6 個測試，差異都來自 QA 自己的 9e0e3cd／95682bb／293493b，斷言只有變嚴；無 skip／only／fixme |

## 發現

沒有中或高嚴重度的發現。

## 殘餘風險（不阻擋）

1. L-009 建議只對整合測試那一個指令關 sandbox，屬開發流程，不影響 App；請勿擴大成整段 session 關閉。
2. 目前餐點數量寫死為 0（`App.tsx:9`）；#12 接上真實資料時才會首次出現使用者輸入與 IPC，屆時重點審 preload 暴露面、IPC 輸入驗證、本機檔案寫入路徑。
3. 2026-12-23 紀錄的加固建議第 2～4 項（action 用 SHA 釘選、`persist-credentials: false`、`setPermissionRequestHandler`）依 Amber 裁決仍未處理，不在本次範圍。
