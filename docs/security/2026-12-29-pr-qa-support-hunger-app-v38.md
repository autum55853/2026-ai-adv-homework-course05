# PR 前資安檢查：qa/support-hunger-app-v38（Q-32 helper `appFiles().unexpected`）

- 日期：2026-12-29
- 檢查者：hunger-security（唯讀）
- 範圍：`git diff main...qa/support-hunger-app-v38`（檢查時 HEAD `af727db`，merge-base `528aab3`）：`tests/acceptance/e2e/support/hunger-app.ts`、新增 `tests/acceptance/unit/support-app-files.test.ts`、`docs/specs/2026-12-25-contract-batch-followups.md`、`ops/lessons.md`
- 結論：**通過**（沒有可利用的資安發現，沒有未修的發現需要放進 `docs/security/private/`）

## 檢查項目

1. 工作區乾淨；分支只比 main 多 1 個 commit；跑完自測後 `git status --short` 為空。
2. 異動範圍只有上列 4 個檔案；未動 `src/`、契約本文、`.github/`、`package.json`、electron-builder 設定。
3. 憑證／token／本機絕對路徑：新增行 grep 無符合。
4. 自測只寫入 `fs.mkdtempSync(path.join(os.tmpdir(), 'hunger-appfiles-'))` 建立的隨機目錄（`support-app-files.test.ts:12-18`），`afterEach` 以 `fs.rmSync` 清除；檔名皆為寫死常數，無路徑穿越；不碰 userData。
5. 未放寬或刪除測試：被刪的 3 行為兩行註解與 `all` 舊寫法，新寫法邏輯等價（`hunger-app.ts:347-349`）；`unexpected`（`:354`）只收緊；無 `.only`／`.skip`／`.todo`／`fixme`。
6. 無 `.bak`、截圖、test-results 進 diff。
7. 實跑 helper 自測：6 項全過。
8. 文件新增內容只有進度、程式位置與工具使用經驗，無憑證或個人資料。

## 殘餘風險

無（僅測試 helper，不經 IPC、preload、CSP，不改變打包後 App 的攻擊面）。
