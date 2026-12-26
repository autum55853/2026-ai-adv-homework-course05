# 資安檢查：QA 共用啟動模組（qa/support-hunger-app）

- 日期：2026-12-26
- 範圍：`git diff main...qa/support-hunger-app`（base 5ff33ce，head 4b4f2a2），只有 `tests/acceptance/e2e/support/hunger-app.ts`（新增，353 行）
- 方法：security-review（只看 diff 新增的攻擊面）
- 審查者：hunger-security（唯讀；本檔由主 agent 依其報告全文寫入）
- 結論：**通過**

## 逐項檢查

| 項目 | 結果 | 依據 |
|---|---|---|
| userDataDir 建立與清理 | 符合 | `hunger-app.ts:121` 沒給 `plan.userDataDir` 時，用 `fs.mkdtempSync(path.join(os.tmpdir(), 'hunger-e2e-'))` 建立唯一的新目錄。`:175` 的 `rmSync(recursive, force)` 只刪除 `Launched.userDataDir`，也就是這個暫存目錄，或測試自己傳入、沿用的目錄（重開 App 時傳入的是前一次 launch 回傳的暫存目錄）。路徑不是從環境變數、App 畫面或資料檔讀來的，App 或外部輸入無法把刪除目標導到別的目錄 |
| 檔案寫入範圍 | 符合 | `:96`、`:108` 只用 `path.join(userDataDir, <固定檔名>)` 寫 `hunger-meals.json` 和 `hunger-settings.json`，檔名為寫死常數。餐點名稱只是 JSON 的值，不參與組路徑。`beforeLaunch` 是測試自己提供的 callback |
| 子行程環境變數 | 符合 | `:125-133` 把測試行程的環境變數傳給 Electron 子行程，與 Playwright 預設繼承行為相同，沒有送出本機或寫進檔案。程式先刪掉外部帶進來的 `HUNGER_TEST_FAULTS` 和 `ELECTRON_RUN_AS_NODE`，故障只照 plan 設定。App 端 `src/shared/test-overrides.ts:22` 在打包版直接忽略測試覆寫，`:28-31` 用白名單過濾故障名稱 |
| 寫死憑證 | 沒有 | `OPEN_FAIL_MESSAGE`（`:276`）只是假的錯誤標記字串，不是憑證。diff 內沒有 token、金鑰、email 或本機絕對路徑 |
| app.evaluate／page.evaluate 注入面 | 符合 | `:222`、`:236`、`:243`、`:259`、`:266`、`:283`、`:341` 都用 Playwright 參數傳值（序列化後傳入），沒有拼接成程式碼字串。傳入值為測試常數，或先經整數檢查的 k 與 n（`:339-340`） |
| fakeOpenExternal 是否會進正式 build | 不會 | 此 helper 只在 Playwright 掌控的 Electron 行程內於執行時替換 `shell.openExternal`（`:281-296`），不改原始碼。`tsconfig.json` 的 `include` 只有 `src` 與 `types`；electron-vite 的 main、preload、renderer 入口都在 `src/`；`src/` 沒有 import `tests/`，也沒有出現 `__qaMaps`。`playwright.config.ts` 的 `testMatch` 只收 `*.spec.ts`，本檔不會被當測試執行 |
| forceNextResult | 符合 | 只在測試 renderer 內替換一次 `Math.random`，用完即還原（`:341-352`）。不影響正式版，轉盤也不屬於安全邊界 |
| 日誌 | 符合 | `:178` 清理失敗時只輸出暫存目錄路徑，沒有秘密 |
| 版控衛生 | 符合 | diff 只有一個 .ts 檔。`*.bak-20261226` 被 `.gitignore:26` 排除。`npx eslint` 對本檔無問題 |

## 發現

沒有中或高嚴重度的發現。

## 不阻擋的建議（加固用，不是漏洞）

1. `closeApp`（`:171-180`）會用 `force` 遞迴刪除 `plan.userDataDir`。若日後有測試誤把正式 userData 或專案目錄傳進來就會被刪。目前沒有外部輸入能控制此路徑，故不算漏洞。加固方式：`rmSync` 前確認路徑位於 `os.tmpdir()` 底下，且目錄名稱以 `hunger-e2e-` 開頭。
2. Launch 前注意：`fakeOpenExternal`、`setFaults` 這類替換，靠的是 Playwright 能控制 main 行程。打包時請在 electron-builder 階段確認 Electron fuses（例如 `RunAsNode`、`EnableNodeCliInspectArguments`）設定，避免正式版被外部以除錯參數操控。屬 Launch 稽核範圍，與本 PR 無關。

## 功能面備註（非資安，轉 QA／Spec）

`setFaults`／`liftFaults`（`hunger-app.ts:257-269`）在執行中改 main 的 `process.env`，依賴契約 §4.2.1「每次動作重新取值」。但目前 `src/main/index.ts:7` 只在啟動時呼叫一次 `testOverrides`，所以這兩個 helper 要等 Engineer 照契約實作後才會生效。
