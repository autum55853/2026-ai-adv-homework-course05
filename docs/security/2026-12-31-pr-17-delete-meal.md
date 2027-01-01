# push 前資安檢查：feat/17-delete-meal（Issue #17 刪除餐點）

- 日期：2026-12-31
- 分支：`feat/17-delete-meal`，HEAD `744a43d`
- 審查範圍：`git diff 0fe0e1f..744a43d`（0fe0e1f 為 merge main；commit `6d95847` feat(main) deleteMeal IPC、`744a43d` feat(renderer) 刪除按鈕與確認框）
- 方法：security-review（只看本次新增的程式；信心低於 8 的不報）
- 結論：**通過**。沒有可利用的 HIGH／MEDIUM 弱點，沒有未修發現。

## 變更檔案

src：`main/index.ts`、`preload/index.ts`、`shared/hunger-api.ts`、`shared/meal-service.ts`、`renderer/App.tsx`、`renderer/DeleteMealDialog.tsx`（新）、`renderer/MealListPanel.tsx`、`renderer/use-body-scrollable.ts`（新）、`renderer/styles.css`；另有 tests/unit 下 7 個檔。
沒有改到 `package.json`、lockfile、CSP（`src/renderer/index.html`）、`webPreferences`、CI workflow、electron-builder 設定。

## 逐項檢查

| 重點 | 位置 | 結果 |
|---|---|---|
| sender 信任檢查 | `src/main/index.ts:68-70` | 新 handler `hunger:delete-meal` 和既有 A1／B1 一樣先過 `trusted(event)`（`event.sender === win.webContents` 且 `senderFrame === mainFrame`）；不通過回 `invalid-input`，不呼叫 service |
| 參數個數與型別 | `src/shared/meal-service.ts:102` | 參數必須是長度剛好 1 的陣列且 `args[0]` 是 string，否則回 `invalid-input`。null、undefined、物件、陣列、布林、數字、參數個數錯、參數不是陣列都有單元測試（`tests/unit/meal-service.test.ts:266-283`），且確認不寫檔、狀態不變 |
| 不存在的 id | `meal-service.ts:104` | `===` 嚴格比對；不存在回 `not-found`，不寫檔。空字串、多字尾、大小寫不同有測試（`:255-264`）。id 只用於比對記憶體陣列，不進檔案路徑、shell 或解譯器 |
| locked 優先 | `meal-service.ts:101` | 讀取失敗（unreadable）時一律回 `locked`，不寫檔（`:285-292`）。檔案讀不出時，刪除無法把損壞檔案覆蓋成空清單 |
| 寫入失敗時記憶體與檔案一致 | `meal-service.ts:106-111` | 先寫檔，成功才更新 `state`；失敗回 `write-failed`，記憶體不變，錯誤訊息（含路徑）不外洩（`:295-314`）。renderer 同樣 main 回 ok 才更新 `library`（`App.tsx` 的 `deleteConfirmed`） |
| 並發 | `meal-service.ts:99`（`enqueue`） | 刪除與新增同一條佇列；同 id 同時刪兩次，第二次回 `not-found`，只寫一次檔；刪除與新增同時送出不互相覆蓋（`:238-251`） |
| preload 暴露面 | `src/preload/index.ts:20` | 只多 `deleteMeal`，通道固定；不暴露 `ipcRenderer` 或通用 invoke，`api` 經 `Object.freeze` 後才 `exposeInMainWorld` |
| 確認框注入 | `src/renderer/DeleteMealDialog.tsx`（標題 `` {`刪除「${meal.name}」？`} ``）、`MealListPanel.tsx`（`aria-label={`刪除 ${meal.name}`}`） | 餐點名稱只放在 React 文字節點或屬性，由 React 跳脫。`src/` 無 `innerHTML`、`dangerouslySetInnerHTML`、`outerHTML`、`insertAdjacentHTML`、`eval`、`new Function`、`shell.openExternal` |
| 錯誤代碼 | `src/shared/hunger-api.ts` | 新增 `not-found`，僅列舉值，不帶內部資訊 |

## 實跑證據

- `rtk proxy npx vitest run --configLoader runner tests/unit/meal-service.test.ts tests/unit/hunger-api.test.ts tests/unit/renderer-delete-meal-dialog.test.ts tests/unit/renderer-app-delete.test.ts` → `Test Files 4 passed (4)`、`Tests 107 passed (107)`
- `rtk proxy npm audit --omit=dev` → `found 0 vulnerabilities`
- 危險 API 全域 grep → 只命中說明不用這些 API 的註解

## 非資安備註（不擋 push）

- 寫入失敗時確認框保持開啟、沒有錯誤訊息，屬 #19 範圍，是使用體驗問題。

## 待釐清

無。
