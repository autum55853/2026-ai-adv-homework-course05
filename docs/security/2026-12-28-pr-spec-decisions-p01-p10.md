# 資安檢查：docs/spec-decisions-p01-p10（契約 v3.6、Issue #13～#28 同步）

- 日期：2026-12-28
- 檢查員：hunger-security（PR 前檢查）
- 範圍：`git diff 61b17d7..5b7f17b`（commit 5b7f17b）
  - `docs/specs/test-contract.md`（v3.5 → v3.6）
  - `docs/specs/2026-12-25-contract-batch-followups.md`（§4.2 標為已裁決、§4.3 新增 Q-25～Q-30）
  - 線上 Issue #13～#28 修訂前後內文
- 結論：**通過**（沒有可利用的發現；1 項觀察，不擋 PR）

## 逐項檢查

### 1. §3.1.2「locked 最優先」（P-01）：比原本嚴格
- `test-contract.md:116`：寫入類、復原類與 `retryMapLog()` 進入 main 時先檢查狀態，不允許就直接回 `locked`，不解析參數、不查 id、不比對名稱。
- 鎖定狀態下不會以 `invalid-input`／`not-found`／`duplicate-name` 的差別洩漏參數驗證結果或 id 是否存在。
- 補上「優先序只決定回傳哪個代碼，§3.1.4 的副作用限制不論回傳哪個代碼都成立」，解決上一輪觀察 A。
- 讀取類 A1～A3 不在閘內，與 §3.1.4 一致。

### 2. §5.11 IPC 機制限縮（P-02）：攻擊面變小
- `test-contract.md:115`（§3.1.1）、`:199-203`（§5.11）：preload 只用 `ipcRenderer.invoke`，main 只用 `ipcMain.handle`；依 §3.1.5 main 也沒有 `webContents.send`。
- 排除 `postMessage`／MessagePort 與 `sendSync`，少了 renderer→main 通道；#10 基線（不暴露 `ipcRenderer`、不提供通用 `invoke`）保留。
- 產品端不提供測試專用計數鉤子，延續 §4.1.1。`installIpcMonitor` 只在測試端經 `app.evaluate` 執行。
- 現況：`src/main/index.ts` 為骨架、無 IPC；preload 暴露空的凍結物件。

### 3. §3.1.4 驗收寫法 (2) 加掛記錄器（原觀察 B）：比原本嚴格
- `test-contract.md:119`：以多種參數形狀呼叫寫入類方法時，另斷言 `shell.openExternal`、`clipboard.writeText` 都未被呼叫。對應 QA 待辦 Q-30。

### 4. §9.2.1／§9.2.2 測試 helper 語意（P-03～P-06）：只限測試端
- `mainScreen: false`、`onboarding: 'show'`、`meals` 未給或空陣列、`Launched.output` 皆為 `tests/acceptance/e2e/support/hunger-app.ts` 行為定義，不改產品端判斷。
- §4.1.1 未動，打包版仍不能被測試覆寫（`userDataDir: null`、`faults: []`）。
- `Launched.output` 只讀 main 程序 stdout／stderr，用於 #23 AC-16 驗證 §5.10；測試資料為固定種子，報告產物已在 gitignore。
- P-06 防呆只影響 helper 用法，與安全無關。

### 5. #22 改用 `getInitialState()` 重讀（P-07）：無新的寫入或外洩路徑
- `openMaps` 回 `not-found` 後，renderer 只呼叫讀取類 A1，A1 不收參數、不回傳路徑或 `error.message`（`test-contract.md:137`），全程無寫入類 IPC。
- 重讀結果不是 `ok` 即進讀取失敗狀態，往安全方向失敗。
- `openMaps` 回傳形狀未變，`not-found` 文案不含 error 字串、id 或餐點名稱。

### 6. Issue 內文比對與機敏資訊掃描
- #13～#28 驗收測試欄改為只寫分支名（P-10）；#16 AC-3、#18 AC-8、#20 AC-9（P-09）、#17 規則與 AC-10（P-08）、#22 規則／AC-13／驗收測試欄（P-07）為預期修訂，未改動任何安全相關 AC。
- 掃描本機路徑、email、token 樣式、`@` 提及：僅設計 token 命中（#25:64、#26:55），無機敏資訊。

## 觀察 A（不擋 PR，建議下一輪 Spec 補文字）：`getInitialState()` 與 main 的 locked 狀態要同一份
- 位置：Issue #22 規則段；`test-contract.md:137`（A1）。
- 現況：契約未寫 A1 回傳的是 main 判斷 locked 用的同一份狀態，還是每次重讀磁碟；#22「改進入讀取失敗狀態」未寫主詞。
- 風險：renderer 與 main 狀態可能不一致（錯誤頁顯示時 main 仍允許寫入，或 main 拒絕而使用者卡在錯誤頁）。不可利用：錯誤頁無寫入 UI，且需本機攻擊者，不在威脅模型內。
- 建議：§3.3 A1 補「`getInitialState()` 回傳的 `meals.status` 就是 main 判斷 `locked` 用的同一份狀態；若實作在呼叫時重讀磁碟且結果不是 `ok`，main 同步轉入讀取失敗狀態」；#22 該句主詞寫成「renderer 與 main 都」。#22 PR 前檢查時再核對實作。
- 處置：**未修**，列入下一輪 Spec 待辦。

## 自檢紀錄
- `git diff --stat 61b17d7..5b7f17b`：2 檔，+57／-21。
- 逐檔比對 Issue #13～#28 修訂前後（注意：rtk 會改寫 `diff`，須用 `rtk proxy diff` 或 `git diff --no-index`）。
- `grep -nEi` 掃路徑、email、token 樣式：僅設計 token 命中。
- `grep -rnE 'ipcMain\.|ipcRenderer\.|webContents\.send|postMessage|sendSync' src/`：無命中。
