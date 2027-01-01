# push 前資安檢查：feat/17-delete-meal 驗收測試修正（followups Q-38 (a)）

- 日期：2026-12-31
- 分支：`feat/17-delete-meal`，HEAD `9287303`
- 範圍：`git diff 4b2e49c..9287303`（只有 9287303 一個 commit，只改 `tests/acceptance/e2e/delete-meal.spec.ts`，+24／-4）
- 方式：security-review（只讀程式碼；另實跑 eslint 與 tsc 型別檢查）
- 結論：**通過**（沒有可利用的漏洞）

## 變更面

| 位置 | 內容 |
|---|---|
| `delete-meal.spec.ts:41` | import 增加共用輔助檔的 `applySize`、`dismissAnyPopup`、`skipOnboardingIfShown` |
| `delete-meal.spec.ts:76-105` | 重開 App 改用 `launchApp({ userDataDir, mainScreen: false })`，新增 `reopenWith` 自己補 §9.4 步驟；不再傳 `meals: undefined`（AC-2、AC-3、AC-9 的重開，呼叫點 `:572`、`:636`、`:1145`） |

## 檢查項目與結果

### 1. 憑證與敏感資料：通過
- 沒有新增任何 key、token、密碼或環境變數；沒有新增 log 輸出。

### 2. 檔案路徑：通過
- 沒有新增檔案寫入。重開時的 `userDataDir` 是同一個測試前一次 `launchApp` 用 `fs.mkdtempSync(path.join(os.tmpdir(), 'hunger-e2e-'))` 建的暫存目錄（`support/hunger-app.ts:139`），沿用既有做法，沒有寫到 repo 或其他路徑。
- 重開時 `writeSeeds` 只會重寫 `hunger-settings.json`（onboardingCompleted: true），`meals` 未給所以不動餐點庫。刪除後重開要驗證的「檔案內容保留」不會被種子蓋掉。

### 3. 程式碼執行面：通過
- 只呼叫共用輔助檔既有的函式，沒有新增 `page.evaluate`、`eval`、子程序或網路存取。

### 4. 測試完整性：通過
- 沒有刪除或改寫既有斷言，沒有 `test.skip`／`fixme`／`only`。
- 重開路徑仍會等四個分頁、略過引導、關彈窗、切分頁，等同共用輔助檔的 §9.4 步驟。

### 5. App 程式碼：沒有改動
- `src/`、`package.json`、lock、CI workflow 都沒有改動。

## 發現
無資安發現。

## 非資安觀察（交主 agent 轉 QA，不影響本次結論）
- `delete-meal.spec.ts:101`：`reopenWith` 的 `catch` 用到 `app`，但 `app` 是在 `try` 區塊內以 `const { app, page } = launched;` 宣告，`catch` 看不到。實跑 `npx tsc --ignoreConfig --noEmit --strict --skipLibCheck --module nodenext --moduleResolution nodenext --target es2022 --types node tests/acceptance/e2e/delete-meal.spec.ts` 回報 `delete-meal.spec.ts(101,11): error TS2304: Cannot find name 'app'.`。`npm run build` 的 tsconfig 只含 `src`、`types`，eslint 也沒抓到，所以 CI 不會擋。
- 影響：只在重開後的步驟失敗時才發生。原本的錯誤會被 `ReferenceError: app is not defined` 蓋掉，Electron 程序也不會被關掉。測試仍然會失敗，不會讓測試誤判通過，所以不算放寬。建議改成 `await launched.app.close().catch(() => undefined);`。#16 的 `edit-meal.spec.ts:106` 有同樣的問題。

## 待釐清
無。
