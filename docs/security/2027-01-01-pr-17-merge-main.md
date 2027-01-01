# 資安檢查：feat/17-delete-meal 合併 main（417c20e）

- 日期：2027-01-01
- 結論：**通過**，沒有發現，也沒有未修項目
- 審查者：hunger-security（唯讀；本檔由主 agent 依其報告寫入）
- 範圍：merge commit `417c20e`（parent `09163f1` 為本分支已 push 的 #17、`62307b7` 為 origin/main，含 PR #73 #16 編輯餐點與 #71／#72／#75；merge-base `ab2db6b`）。用 `git diff 62307b7 417c20e -- src tests/unit` 與 `git diff 09163f1 417c20e -- src tests/unit` 對照
- 方法：security-review（只看合併解衝突後、和兩個 parent 都不同的內容）

| 項目 | 結果 | 依據 |
|---|---|---|
| 和兩個 parent 都不同的檔案 | 12 個，全在 `src/`、`tests/unit/` | 逐檔 `git diff --quiet` 對兩個 parent；`src/main/index.ts`、`src/preload/index.ts`、`src/renderer/App.tsx`、`src/renderer/MealListPanel.tsx`、`src/renderer/styles.css`、`src/shared/hunger-api.ts`、`src/shared/meal-service.ts`，以及 `tests/unit/` 的 hunger-api、meal-service、renderer-app-delete、renderer-app、renderer-meal-list-panel |
| CI／依賴／文件 | 未動 | `.github`、`package.json`、`package-lock.json`、`electron.vite.config.ts` 和 `62307b7` 相同；`package.json`／lock 也和 `09163f1` 相同；docs 與 `.claude/agents` 全和 main 相同 |
| IPC 來源檢查 | 四個 handler 都有 `trusted(event)` | `src/main/index.ts:62`～`:73`：getInitialState、addMeal、editMeal（:68）、deleteMeal（:71）都是 `trusted(event) ? service.X(args) : invalid-input`；`trusted`（:59）比對 `event.sender === win.webContents` 與 `senderFrame === mainFrame` |
| 視窗安全設定 | 未動 | `src/main/index.ts:26`～`:34`：contextIsolation true、nodeIntegration false、sandbox true、setWindowOpenHandler deny、will-navigate 攔截 |
| preload 暴露面 | 只有契約 §3.3 的四個方法 | `src/preload/index.ts`：getInitialState、addMeal、editMeal、deleteMeal，都走固定通道的 `ipcRenderer.invoke`；不暴露 ipcRenderer、通用 invoke、send／on；`Object.freeze` 後 `exposeInMainWorld` |
| IPC 通道 | 四個，名稱不重複 | `src/shared/hunger-api.ts` 的 `IPC_CHANNELS`；`not-found` 錯誤型別只保留一份；`tests/unit/hunger-api.test.ts` 斷言改成四個方法，沒有放寬 |
| editMeal 驗證順序 | locked → invalid-input → not-found → duplicate-name | `src/shared/meal-service.ts` editMeal 與 `09163f1` 前的 #16 版本逐行相同；`parseEditArgs` 檢查個數 3、id 為字串，名稱與時段沿用 `parseAddArgs` |
| deleteMeal 驗證順序 | locked → invalid-input → not-found | `src/shared/meal-service.ts` deleteMeal 與 #17 版本逐行相同：`Array.isArray`、`length === 1`、`typeof args[0] === 'string'` |
| 寫入序列化 | 共用單一 enqueue 佇列 | add／edit／delete 都在同一個 `enqueue`，記憶體狀態只在 `deps.file.write` 成功後更新（SEC-C #3）；合併沒有另開第二條佇列，不會互相覆蓋 |
| XSS | 無新接收點 | `git diff` 新增行搜尋 `dangerouslySetInnerHTML`、`innerHTML`、`eval(`、`new Function`、`openExternal`，只命中說明註解；編輯、刪除按鈕的 aria-label 都是 React 屬性繫結 |
| 驗收測試 | 沒被修改 | `git diff --stat 09163f1 417c20e -- tests/acceptance` 只有 main 帶來的 `edit-meal.spec.ts`（+1756）；`delete-meal.spec.ts` 和 `09163f1` 相同 |
| 單元測試沒被放寬 | 數量完整保留，斷言只有收窄範圍 | 測試數（base／#17／main／合併後）：meal-service 16／24／23／31、list-panel 8／12／11／16（多 1 個按鈕順序測試）；`expect(` 數：meal-service 36／64／61／89、list-panel 34／52／50／70、renderer-app 331（= main）、renderer-app-delete 78（= #17） |
| `renderer-app-delete.test.ts:197` | 沒有削弱 | 選擇器 `li button` 改成 `li button[aria-label^="刪除 "]`，因為每列多了「編輯」按鈕。斷言仍是 5 個刪除按鈕轉動前全可按、轉動中全停用；編輯按鈕轉動中停用由 #16 的 renderer-app 與 list-panel 測試涵蓋 |
| 共用測試資料 | 沒有削弱 deleteMeal 測試 | `tests/unit/meal-service.test.ts:208` 的 BURGER 改用 main 版（`漢堡王`，lunch／dinner）。deleteMeal 的「所有時段一起刪除」仍是兩個時段的餐點，其餘測試只用 `m-0002` 這個 id，意義不變 |
| 衝突標記 | 無 | `git grep -nE '^(<<<<<<<|=======|>>>>>>>)( |$)' 417c20e -- src tests .github` 沒有結果 |
| 機密與個資 | 無 | 新增行搜尋 `/home/`、`/mnt/`、`Users/`、token、secret、password、api key、`opg_`、`ghp_`、`gho_`、`sk-`、`PRIVATE KEY`、email 樣式，只命中兩個 parent 原本就有的測試假錯誤字串 `EPERM: C:\\secret\\path`（不是機密）；commit 作者與 committer 都用 noreply 信箱 |
| 備份檔 | 未進版控 | `git ls-tree -r 417c20e` 沒有 `.bak` |

## 備註（不阻擋）

- `MealListPanel` 刪除按鈕的 ref 從 React 19 的「回傳 cleanup」寫法改成共用的 `registerButton`（以 null 呼叫時登出）。行為一樣，`renderer-meal-list-panel.test.ts` 的登記／登出測試有驗證，和資安無關。
- App 的編輯、刪除、新增對話框開著時，`.app-shell` 都會加上 `inert`，不會同時開兩個。
- 兩個 parent 在合併前的改動已分別審過（#17 和 #16 的 `docs/security/2026-12-31-pr-16-*.md` 等紀錄），不在這次範圍。
- 審查者唯讀，沒有跑 lint、單元測試、build；Engineer 在 `417c20e` 實跑：lint 無問題、build 通過、unit 26 檔 484 項全過（覆蓋率 100%）、integration 75 過 4 紅（皆 Q-39 Xvfb 寬度類，Windows 會過）。
