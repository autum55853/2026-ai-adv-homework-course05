# 資安檢查：feat/21-onboarding（Issue #21 首次使用引導）

- 日期：2026-12-31
- 模式：push 前檢查（security-review）
- 範圍：`git diff c3845ad..cb0ef41`（commit dcfa10e、cb0ef41；c3845ad 為 merge main）
- 分支／HEAD：`feat/21-onboarding` @ `cb0ef41`
- 結論：**通過**（無 HIGH／MEDIUM 發現，也沒有待修項目）

## 變更檔案（src）

`src/main/data-file.ts`（新）、`src/main/settings-file.ts`（新）、`src/main/meals-file.ts`（改用 data-file）、`src/main/index.ts`、`src/preload/index.ts`、`src/shared/hunger-api.ts`、`src/shared/meal-service.ts`、`src/shared/settings.ts`（新）、`src/renderer/App.tsx`、`src/renderer/OnboardingGuide.tsx`（新）、`src/renderer/guide-layout.ts`（新）、`src/renderer/guide-steps.ts`（新）、`src/renderer/use-not-enough-popup.ts`、`src/renderer/styles.css`。沒有改 `package.json`／lockfile、`index.html`（CSP）、electron-builder 設定和 CI workflow。

## 逐項檢查

| 重點 | 結果 | 依據 |
|---|---|---|
| 設定檔路徑固定 | 通過 | `settings-file.ts`：`createDataFile(app.getPath('userData'), SETTINGS_FILE_NAME)`，檔名是常數 `hunger-settings.json`（`shared/settings.ts`）。IPC 不接受路徑或檔名參數，沒有路徑穿越的入口 |
| 原子寫入 | 通過 | `data-file.ts` 的 `write`：同一目錄的暫存檔用 `open(tempPath,'wx')`（已存在就失敗，不覆蓋），接著 writeFile → fsync → close → rename。任何一步失敗都 unlink 暫存檔並丟出錯誤。暫存檔名尾碼是 `randomBytes(4)`，加上 pid。邏輯和 #12 已審過的 meals-file 一樣，只是抽成共用模組 |
| 讀檔錯誤分類 | 通過 | 只有 `ENOENT` 回 `missing`，其他錯誤回 `error`，延續 SEC-D #6，不會把讀不到當成第一次使用 |
| 設定檔損毀處理 | 通過 | `parseSettings`：JSON 解析失敗、不是物件或是陣列、頂層鍵不是剛好 `version` 與 `onboardingCompleted`、`version !== 1`、值不是布林，任一成立都回 null。`load` 只在 `=== true` 時才算完成，損毀一律視為未完成 |
| 新 IPC `completeOnboarding` | 通過 | `index.ts`：`trusted(event)` 比對 `event.sender === win.webContents` 與 `senderFrame === mainFrame`，和 A1／B1 相同。`meal-service.ts` 要求 `args` 是空陣列，否則回 `invalid-input`。不接受任何路徑或內容參數，寫入內容固定是 `serializeSettings({onboardingCompleted:true})` 和 `serializeMeals(current.meals)` |
| locked 判斷 | 通過 | `completeOnboarding` 和 `addMeal` 都先檢查 `current.status !== 'ok'`，是的話回 `locked`，順序在驗證參數之前。`missing` 和 `unreadable` 都不會寫入，餐點庫檔被刪除或讀不到時不會被靜默重建成空檔 |
| 建立空 `hunger-meals.json` | 通過 | 只有 `fileMissing === true` 才寫。此旗標只在啟動時「讀到 ENOENT 且引導未完成」時設為 true，`addMeal` 或 `completeOnboarding` 寫入成功後清掉。此時 `current.meals` 必為 `[]`，寫入在序列化佇列 `enqueue` 內，同程序內不與 `addMeal` 競爭。啟動時檔案已存在（含損毀）即 `fileMissing=false`，不碰餐點庫檔 |
| TOCTOU | 不構成漏洞 | 啟動讀到 ENOENT 後、完成引導前，若他人在 userData 建立 `hunger-meals.json`，rename 會以空陣列取代。能做到的人已擁有與使用者相同的本機寫入權限，可直接改檔，沒有越權。rename 取代目錄項，不跟隨 symlink |
| `getInitialState` 的 `missing` | 通過 | 只多回傳狀態列舉與布林，不洩漏路徑或錯誤細節。renderer 收到 `missing` 或 `unreadable` 都顯示錯誤畫面，不顯示引導，不提供寫入動線 |
| preload 暴露面 | 通過 | 只多 `completeOnboarding`，仍走固定 channel 的 `invoke`，`Object.freeze` 凍結，未暴露 `ipcRenderer` 或通用 invoke |
| renderer `OnboardingGuide` | 通過 | 文字全部來自 `guide-steps.ts` 常數，用 JSX 文字節點呈現，無 `dangerouslySetInnerHTML`、innerHTML、eval。`querySelector` 用固定 `TARGET_SELECTORS`；`getElementById` 的 id 來自 App 自己的 `aria-describedby`；`style` 只放 `getBoundingClientRect` 算出的數值。無導航、`window.open`、`openExternal`。renderer 呼叫 `completeOnboarding()` 不帶參數 |
| Electron 基線 | 沒有變更 | `contextIsolation:true`、`nodeIntegration:false`、`sandbox:true`、`setWindowOpenHandler` 回 deny、`will-navigate` preventDefault，維持原狀 |

## 非阻擋觀察（不是漏洞，不用在本 PR 修）

- `src/main/index.ts` 沒有 `app.requestSingleInstanceLock()`。同時開兩個 App 時，各自記憶體狀態會互相覆蓋對方寫入（`addMeal` 本來就如此，`completeOnboarding` 建空檔同類）。屬使用者自身操作造成的資料一致性問題，非攻擊面，main 上已存在。是否限制單一實例交由 Spec／Amber 決定。

## 自檢

唯讀指令：`git log --oneline -5`、`git diff --stat c3845ad..cb0ef41`、`git diff c3845ad..cb0ef41 -- src/main src/preload src/shared src/renderer/App.tsx src/renderer/use-not-enough-popup.ts`，以及在 `src/renderer/` grep 危險寫法、在 `src/` grep `requestSingleInstanceLock`。依賴沒有變更，未跑 `npm audit`。單元測試與 e2e 以 Engineer 交付時實跑結果為準。
