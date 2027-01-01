# 資安檢查：feat/21-onboarding 合併 main（3916090）

- 日期：2027-01-01
- 結論：**通過**，沒有發現，也沒有未修項目
- 審查者：hunger-security（唯讀；本檔由主 agent 依其報告寫入）
- 範圍：merge commit `3916090`（parent `e457077` 為本分支已 push 的 #21，含 L-023 修正 `cff27d3`；`de68a9a` 為 origin/main，含 PR #73 #16 編輯餐點、PR #74 #17 刪除餐點；merge-base `ab2db6b`）。用 `git diff de68a9a 3916090` 與 `git diff e457077 3916090` 對照，並以 `git show --cc 3916090` 找出合併時新寫的行
- 方法：security-review（只看合併解衝突後、和兩個 parent 都不同的內容）

| 項目 | 結果 | 依據 |
|---|---|---|
| 和兩個 parent 都不同的檔案 | 11 個，全在 `src/`、`tests/unit/`、`ops/lessons.md` | `ops/lessons.md`、`src/main/index.ts`、`src/preload/index.ts`、`src/renderer/App.tsx`、`src/renderer/styles.css`、`src/shared/hunger-api.ts`、`src/shared/meal-service.ts`，以及 `tests/unit/` 的 hunger-api、meal-service、renderer-app、renderer-main。`git show --cc` 中和兩邊都不同的行只有 14 行：preload 註解 1 行、App.tsx 2 行（`useNotEnoughPopup` 解構、`inert` 條件）、空行 1 行、hunger-api.test 2 行、meal-service.test 8 行；styles.css 沒有 |
| CI／依賴／agent 設定 | 未動 | `.github`、`package.json`、`package-lock.json`、`electron.vite.config.ts`、`.claude` 和 `de68a9a` 相同；`package.json`／lock 也和 `e457077` 相同 |
| IPC 來源檢查 | 五個 handler 都有 `trusted(event)` | `src/main/index.ts:65`～`:79`：getInitialState、addMeal、editMeal（:71）、deleteMeal（:74）、completeOnboarding（:77），都是 `trusted(event) ? service.X(args) : invalid-input`；`trusted`（:62）比對 `event.sender === win.webContents` 與 `senderFrame === mainFrame` |
| 視窗安全設定 | 未動 | `src/main/index.ts:26`～`:38`：contextIsolation true、nodeIntegration false、sandbox true、setWindowOpenHandler deny、will-navigate 攔截；和 `de68a9a` 相比這個檔只多了 #21 的 import、settings 注入、completeOnboarding handler 和 before-quit |
| L-023 quit-gate | 保留，沒被破壞 | `src/main/index.ts:83` `app.on('before-quit', createQuitGate(() => service.whenIdle(), () => app.quit()))`；`src/shared/quit-gate.ts`、`src/main/settings-file.ts`、`src/main/data-file.ts`、`src/main/meals-file.ts`、`src/shared/settings.ts` 都和 `e457077` 相同 |
| preload 暴露面 | 只有契約 §3.3 的五個方法 | `src/preload/index.ts:17`～`:25`：getInitialState、addMeal、editMeal、deleteMeal、completeOnboarding，都走固定通道的 `ipcRenderer.invoke`；不暴露 ipcRenderer、通用 invoke、send／on；`Object.freeze` 後 `exposeInMainWorld` |
| IPC 通道 | 五個，名稱不重複 | `src/shared/hunger-api.ts:37`～`:43` 的 `IPC_CHANNELS`；`not-found` 錯誤型別只有一份（:14）；`tests/unit/hunger-api.test.ts` 斷言改成五個方法，是合併兩邊的聯集，沒有放寬 |
| 寫入序列化與 whenIdle | 四種寫入共用同一條佇列 | `src/shared/meal-service.ts:110`～`:116` 只有一個 `enqueue`；addMeal（:133）、editMeal（:156）、deleteMeal（:183）、completeOnboarding（:205）都在裡面；`whenIdle`（:119）等的是同一個 `queue`，所以也涵蓋編輯和刪除。記憶體狀態只在 `deps.file.write` 成功後才更新（SEC-C #3） |
| 各方法驗證順序 | 和各自的來源版本逐行相同 | 抽出方法本體比對：editMeal、deleteMeal 和 `de68a9a` 相同（locked → invalid-input → not-found → duplicate-name／locked → invalid-input → not-found）；addMeal、completeOnboarding、whenIdle 和 `e457077` 相同；`parseEditArgs`（:91）沿用 `parseAddArgs` |
| 跨功能交互（#21 missing × #16／#17） | 安全 | #21 新增的讀取失敗狀態 `missing` 由 editMeal／deleteMeal 的 `current.status !== 'ok'` 擋成 `locked`（:160、:186），不會在「引導已完成但餐點庫檔不存在」時寫檔。第一次使用時餐點庫是空的（`fileMissing`），編輯或刪除都回 `not-found`、不寫檔，不影響 completeOnboarding 先建餐點庫檔再寫設定檔的順序 |
| renderer 引導結束 | 仍然先等寫入完成 | `src/renderer/App.tsx:216` `finishGuide`：`await window.hunger.completeOnboarding()`（:220）之後才 `setGuiding(false)`（:225）；用 `finishing` ref 防止重複送出 |
| inert | 涵蓋五種狀態 | `src/renderer/App.tsx:277`：`adding || editing !== null || deleting !== null || guiding || popupPeriod !== null`；引導開著時清單的編輯、刪除按鈕與頁首「操作引導」都在 inert 範圍內 |
| XSS | 沒有新的接收點 | 在 `3916090` 的 `src/` 搜尋 `dangerouslySetInnerHTML`、`innerHTML`、`outerHTML`、`insertAdjacentHTML`、`eval(`、`new Function`、`openExternal`、`webSecurity`，只找到說明註解；合併時新寫的行不含這些 API |
| ops/lessons.md | L-022、L-023、L-024 三筆都在，內容沒變 | 和 `e457077` 比只多 L-024 整段，和 `de68a9a` 比只多 L-022、L-023 整段，兩邊都沒有刪除行 |
| 驗收測試 | 沒被修改 | `git diff --stat e457077 3916090 -- tests/acceptance` 只有 main 帶來的 `delete-meal.spec.ts`（+1257）、`edit-meal.spec.ts`（+1756），且兩者和 `de68a9a` 相同；`git diff --stat de68a9a 3916090 -- tests/acceptance` 只有本分支的 `onboarding.spec.ts`（+1341），且和 `e457077` 相同；`tests/acceptance` 沒有任何檔案和兩邊都不同 |
| 單元測試沒被放寬 | 數量正好是兩邊相加，沒有減少 | `tests/unit` 靜態計數（base／#21／main／合併後）：檔案數 16／22／20／26；`test(` 數 201／289／299／387（= 201 + 88 + 98）；`expect(` 數 758／1014／1157／1413（= 758 + 256 + 399）；`.skip`／`.only`／`xit` 都是 0。分檔：meal-service 17／36／35／54、expect 36／95／89／148；renderer-app 42／42／55／55、expect 251／254／331／334；hunger-api、renderer-main 的數量不變 |
| 合併時改動的測試行 | 沒有削弱 | 和 `e457077` 相比，四個測試檔都沒有刪除行（只有新增）。`meal-service.test.ts` 七處 `toEqual` 補上 `onboardingCompleted: false`（例如 :563、:590），是因為 #21 的 getInitialState 多回傳這個欄位，`toEqual` 反而比較嚴格；`:586` 補上 `settings: NO_SETTINGS`，是因為 #21 的建構函式多了 settings 這個依賴。`renderer-app`／`renderer-main` 的假物件同時有 editMeal／deleteMeal（main）與 completeOnboarding（#21） |
| 衝突標記 | 無 | `git grep -nE '^(<<<<<<<\|=======\|>>>>>>>)( \|$)' 3916090 -- src tests ops docs .github` 沒有結果 |
| 機密與個資 | 無 | 在 `src`、`tests`、`ops`、`.github` 搜尋 `ghp_`、`gho_`、`github_pat_`、`sk-`、`opg_`、`PRIVATE KEY`、`AKIA` 沒有結果；merge commit 的作者與 committer 都用 noreply 信箱 |
| 備份檔 | 未進版控 | `git ls-tree -r 3916090` 沒有 `.bak`、`.orig`、`.rej` |

## 備註（不阻擋）

- 兩個 parent 在合併前的改動已經分別審過（#21 的 `docs/security/2026-12-31-pr-21-*.md`；#16、#17 的 `docs/security/2026-12-31-pr-16-*.md`、`2026-12-31-pr-17-*.md`、`2027-01-01-pr-17-merge-main.md`），不在這次範圍。
- 單元測試的數字是用 grep 數 `test(`／`expect(` 的靜態計數，`test.each` 展開後的實際項數以 Vitest 實跑為準。
- 審查者唯讀，沒有跑 lint、單元測試、build。Engineer 在 `3916090` 實跑的結果：lint 與 tsc 通過、build 通過；unit 32 檔（`tests/unit` 26 檔加 `tests/acceptance/unit` 6 檔）603 項全過，覆蓋率 100%；xvfb integration 95 項中 91 過、4 紅，都是 Q-39 的 Xvfb 寬度問題（add-meal:811、delete-meal:927、edit-meal:1476、not-enough:834），Windows 上預期會過。
