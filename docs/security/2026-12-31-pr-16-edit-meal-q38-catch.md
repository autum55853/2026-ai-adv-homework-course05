# push 前資安檢查：feat/16-edit-meal reopenWith catch 修正（followups Q-38 追加）

- 日期：2026-12-31
- 分支：`feat/16-edit-meal`，HEAD `a1e345c`
- 範圍：`git diff 480a03c..a1e345c`（只有 a1e345c 一個 commit，只改 `tests/acceptance/e2e/edit-meal.spec.ts`，+1／-1）
- 方式：security-review（只讀程式碼；另實跑 eslint 與 tsc 型別檢查）
- 審查者：hunger-security（唯讀；本檔由主 agent 依其報告寫入）
- 結論：**通過**（沒有可利用的漏洞）

## 變更面

| 位置 | 內容 |
|---|---|
| `edit-meal.spec.ts:106` | `reopenWith` 的 `catch` 由 `await app.close().catch(() => undefined);` 改成 `await launched.app.close().catch(() => undefined);` |

## 檢查項目與結果

### 1. 憑證與敏感資料：通過
- 沒有新增任何 key、token、密碼、環境變數或 log 輸出。

### 2. 檔案路徑與程式碼執行面：通過
- 沒有新增檔案寫入、`page.evaluate`、`eval`、子程序或網路存取；只是在失敗時關閉測試自己啟動的 Electron 程序。

### 3. 修正正確性：通過
- `launched` 在 `try` 外面宣告（`edit-meal.spec.ts:97`），`catch` 看得到；它和 `try` 內解構出來的 `app` 是同一個物件。
- 實跑 `npx tsc --ignoreConfig --noEmit --strict --skipLibCheck --module nodenext --moduleResolution nodenext --target es2022 --types node tests/acceptance/e2e/edit-meal.spec.ts`：沒有輸出，結束碼 0（前次的 `TS2304: Cannot find name 'app'` 已消失）。
- 實跑 `npx eslint tests/acceptance/e2e/edit-meal.spec.ts`：No issues，結束碼 0。

### 4. 測試完整性：通過
- 只改這一行，沒有刪除或改寫斷言，沒有 `test.skip`／`fixme`／`only`（grep 確認）。
- `catch` 仍然 `throw error`，原錯誤照樣往外丟，不會被吞掉；重開步驟失敗時，現在也能正確關掉 Electron 程序。

### 5. App 程式碼：沒有改動
- `src/`、`package.json`、lock、CI workflow 都沒有改動。

## 發現
無資安發現。前次紀錄 `2026-12-31-pr-16-edit-meal-q38.md` 的非資安觀察（`edit-meal.spec.ts:106` TS2304）已修正。

## 待釐清
無。
