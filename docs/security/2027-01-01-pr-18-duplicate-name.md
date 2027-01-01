# 資安檢查：feat/18-duplicate-name（Issue #18 新增時撞名改為修改既有餐點的時段）

- 日期：2027-01-01
- 結論：**通過**，沒有發現，也沒有未修項目
- 審查者：hunger-security（唯讀；本檔由主 agent 依其報告寫入）
- 範圍：`git diff f6ef4bf 4cc5f00`（`f6ef4bf` = merge main `f9d7a6a`，`4cc5f00` = Engineer 實作單一 commit，16 檔 +1248/-75）。merge 帶進的 main 內容已另外審過；`fee94c0`（先前的資安紀錄 commit）不在範圍內
- 方法：security-review（push 前檢查）

| 項目 | 結果 | 依據 |
|---|---|---|
| 新 IPC 通道 | `hunger:update-meal-periods`，共六個通道，名稱不重複 | `src/shared/hunger-api.ts` `IPC_CHANNELS`；`tests/unit/hunger-api.test.ts` 斷言六個方法且名稱唯一、符合 `^hunger:[a-z-]+$`，沒有放寬 |
| sender 驗證 | 沿用既有 `trusted(event)` | `src/main/index.ts:74-76`：`trusted(event) ? service.updateMealPeriods(args) : invalid-input`；`trusted`（:62-63）比對 `event.sender === win.webContents` 與 `senderFrame === mainFrame`，和其他五個 handler 相同 |
| 視窗安全設定 | 未動 | `src/main/index.ts:26-38`：contextIsolation true、nodeIntegration false、sandbox true、setWindowOpenHandler deny、will-navigate 攔截 |
| preload 暴露面 | 只多一個固定通道方法 | `src/preload/index.ts:21`：`updateMealPeriods: (...args) => invoke(IPC_CHANNELS.updateMealPeriods, args)`；仍不暴露 ipcRenderer、通用 invoke、send／on；`Object.freeze` 後 `exposeInMainWorld`；invoke 失敗時 resolve invalid-input，不 throw |
| main 端輸入驗證 | 符合契約 B3 與 SEC-D #10 | `src/shared/meal-service.ts:106-112` `parsePeriodsArgs`：參數不是陣列或少於 2 個 → null；`typeof id !== 'string'` → null；時段交給 `parsePeriods`（`src/shared/meals.ts:36-45`：必須是非空陣列、每一項都是四個固定值之一（嚴格相等）、不可重複，依固定順序重建陣列）。第 3 個以後的參數不讀內容，名稱沒辦法夾帶（契約 `docs/specs/test-contract.md:150`）。時段重複回 invalid-input，和 S-19 裁決一致 |
| 超長／怪值 | 沒有風險 | 時段陣列在第一個未知值或重複值就停止（最多 5 次比對）；id 只拿來和記憶體中的 id 做字串比對（`find`），不當成物件鍵、路徑或檔名，所以 `__proto__` 之類的 id 只會得到 not-found，沒有原型污染 |
| 錯誤優先序 | locked → invalid-input → not-found | `src/shared/meal-service.ts:197-217`；回傳值只有固定錯誤碼，`catch` 不帶出錯誤內容（write-failed）；單元測試斷言結果不含 `EPERM` |
| 寫入失敗不留半套狀態 | 先寫檔、成功後才更新記憶體 | `await deps.file.write(serializeMeals(meals))` 成功後才 `state = Promise.resolve(...)`（SEC-C #3）；失敗只回 write-failed。和 add／edit／delete 共用同一個 `enqueue` 佇列，不會互相覆蓋；單元測試「同時送出兩個請求」與「寫入失敗記憶體不變」都有涵蓋 |
| 名稱不變 | 只改 periods | `updated = { ...target, periods: input.periods }`，`target` 取自 main 記憶體，不來自 renderer；單元測試以 4 種夾帶方式斷言寫入內容不含偷改的名稱 |
| renderer 傳給 IPC 的內容 | 只送 id 與時段 | `src/renderer/App.tsx` `savePeriods` 呼叫 `window.hunger.updateMealPeriods(id, periods)`；`AddMealDialog.tsx` 的 `submit` 撞名時送 `existing.id` 與 `orderedPeriods(selected)`，不送名稱 |
| XSS（DOM） | 只用文字節點與 React 屬性繫結 | `ExistingMealNotice.tsx` 的 `existingName`（取自 main 驗證過的資料）用 JSX 字串插值，放在 `<p>` 的文字節點；`AddMealDialog` 的 helpText、`MealListPanel` 的「你剛才輸入的」徽章、`meal-form.tsx` 的 `helpText`／`hint`／`newTag` 都是文字節點；`aria-label`、`aria-current` 是屬性繫結。新增行沒有 `dangerouslySetInnerHTML`、`innerHTML`、`eval`、`new Function`、`openExternal` |
| CSS | 無外部資源 | `styles.css` 新增行沒有 `url(`、`@import`、`content:`、`expression` |
| 驗收測試 | 沒被修改 | `git diff --stat f6ef4bf 4cc5f00 -- tests/acceptance` 沒有輸出 |
| 依賴、CI、設定 | 未動 | `package.json`、`package-lock.json`、`.github`、`electron.vite.config.ts`、`vitest.config.ts`、`eslint.config.js`、`tsconfig.json`、`src/renderer/index.html` 沒有差異 |
| 略過測試、忽略覆蓋率、停用 lint | 無 | 新增行搜尋 `.skip`、`.only`、`istanbul`、`c8 ignore`、`v8 ignore`、`eslint-disable`、`ts-ignore`、`ts-expect-error`、`ts-nocheck` → 0 筆 |
| 既有單元測試的修改 | 隨需求改變，沒有削弱 | `renderer-app.test.ts:302`：原本斷言「同名新增被擋下、顯示餐點已存在」，Issue #18 要求改成「修改既有餐點」，新斷言是標題、提示文字，以及 `addMeal` 沒有被呼叫（仍證明不會新增第二筆）；`hunger-api.test.ts` 由五個方法改為六個 |
| 新增單元測試 | 拒絕路徑涵蓋完整 | `meal-service.test.ts` 新增 18 種 invalid-input 案例（空陣列、未知值、混合、重複、非陣列、null／undefined、非字串、id 為 null／undefined／數字／物件／陣列、單一物件參數、參數太少、沒有參數、參數不是陣列），每個都斷言沒有寫檔；另有 not-found、參數不合規優先於 not-found、locked 最優先、寫入失敗 |
| node_modules symlink | 沒有進 commit | `git ls-tree -r --name-only 4cc5f00` 沒有 `node_modules`；worktree 上只有未追蹤的 `?? node_modules` |
| 機密、個資、備份檔 | 無 | 新增行沒有本機路徑、token、secret、金鑰樣式；commit 作者與 committer 都是 noreply 信箱；沒有 `.bak` |

## 備註（不阻擋）

- `parsePeriodsArgs` 用 `args.length < 2`，不像 add／edit／delete 要求個數完全相同。這是照契約 B3「第 3 個以後的參數一律忽略」做的，多出來的參數完全不讀，所以名稱無從夾帶，不是問題。
- `App.tsx` `savePeriods` 拿 main 回傳的 `result.meal` 換掉記憶體中的那一筆。資料來自受信任的 main，而且已經寫檔成功，符合 SEC-C #3。
- 審查者唯讀，沒有跑 lint、單元測試、build；請以 Engineer 在 `4cc5f00` 的實跑結果為準。
