# 資安檢查紀錄：Spec 第二輪修訂（契約 v3.5、followups 回填、Issue #11/#12/#21/#28 同步）

- 日期：2026-12-28
- 分支：`docs/spec-revision-round2`
- 審查對象：commit a4cd380（`git diff 2ef3dc9..a4cd380`；對 `origin/main` 只動 `docs/specs/2026-12-25-contract-batch-followups.md`、`docs/specs/test-contract.md`）；另比對線上 Issue #11、#12、#21、#28 的修訂前後內文
- 審查者：hunger-security（唯讀）
- 結論：**通過**，沒有可利用的漏洞；有 2 項非阻擋建議（觀察 A、B），都不是漏洞，也都還沒處理

## 檢查結果

### 1. §5.2 `clipboard.writeText` 呼叫當下取用（`docs/specs/test-contract.md:189`）

- 只規定 main 怎麼呼叫 `clipboard.writeText`（每次透過模組物件取用，不在載入時解構），寫法與 §5.1 `shell.openExternal` 相同。沒有新增 IPC 通道，沒有改變 preload 暴露的 API，也沒有讓 renderer 碰到剪貼簿。
- 替換成記錄器要靠 Playwright 的 `electronApp.evaluate`（測試框架對 main 程序的除錯連線），不是新攻擊面。
- 反而補強安全：§3.1.4 的「鎖定時不寫剪貼簿」在實作先解構時原本會誤判通過，現在攔得到。

### 2. §5.11「實作不得新增測試專用的 IPC 計數程式」（`docs/specs/test-contract.md:198`）

- 限縮產品端，打包版不會多出測試用程式路徑，與 §4.1.1 方向一致。
- 監看只存在於測試檔，不進產品程式。
- followups P-02 推薦「preload 只用 `ipcRenderer.invoke`、main 只用 `ipcMain.handle`」，資安同意：IPC 面縮成單一機制，較易稽核。

### 3. §7.2 徽章條文（`docs/specs/test-contract.md:241`、`:244`；Issue #11 第 27 行）

- 只有 DOM 結構與樣式，沒有新增會把使用者輸入渲染成 HTML 的地方。`aria-selected` 措辭無安全影響。

### 4. 沒有削弱 `locked`、路徑、外部開啟的既有限制

- `locked`：§3.1.4 的鎖定規則與 `retryMapLog()` 行為未改。§3.1.2 新增的「錯誤代碼優先序待決」只涉及回傳哪個代碼（見觀察 A）。
- 路徑：§2.7.4、§4.1.1、§4.2.1 未改；§9.2.1 只描述測試 helper 現行語意。
- 外部開啟：§5.1、§3.3.2 名稱黑名單未改；P-07 推薦的重讀只用讀取類 `getInitialState()`。
- Issue #21 AC-16 與 §2.3.2、§2.3.3 一致，要求餐點庫檔位元組不變且無殘留暫存檔，沒有放寬。
- Issue #28 僅補可視區定義；Issue #12 僅更新 SHA。

### 5. 機敏資訊

- 以 `grep -Ei` 掃描新版契約、新版 followups 與 4 張 Issue 修訂前後內文（本機路徑、email、token／金鑰樣式），**0 筆命中**。
- followups `:224` 只寫「備份在本機暫存目錄，不進 repo」，未寫出路徑。

## 觀察 A（低，非阻擋）：§3.1.2「待決」與 §3.1.4「一律」措辭落差

- 位置：`docs/specs/test-contract.md:115` 對 `:117`。
- 風險：實作者可能把「待決」誤讀成副作用禁令也放寬。目前無可利用路徑（鎖定時未載入任何餐點，`openMaps`／`copyMealName` 查不到 id）。
- 建議：P-01 定案時採「`locked` 最優先、入口一道閘」，並在 §3.1.2 補一句：「待決的只有回傳代碼；§3.1.4 的不寫檔、不呼叫 `shell.openExternal`、不寫剪貼簿，不論回傳哪個代碼都成立。」
- 處置：**未修**，等 Amber 對 P-01 的決定。

## 觀察 B（低，非阻擋）：驗收寫法 (2) 未對多種參數形狀掛記錄器

- 位置：`docs/specs/test-contract.md:118`（§3.1.4 驗收寫法 (2)）。
- 現況：只斷言資料目錄未變，沒有確認 `shell.openExternal`、`clipboard.writeText` 未被呼叫。
- 建議：沿用 (1) 的兩個記錄器。屬 QA 範圍（`tests/acceptance/`），待主 agent 轉問後決定是否列待辦。
- 處置：**未修**。

## 給 Launch 稽核的備註（非本 PR 問題）

- 測試能以 `electronApp.evaluate` 替換 main 模組，是靠 Playwright 除錯連線。Launch 前全庫稽核要確認打包版 Electron fuses（`RunAsNode`、`EnableNodeCliInspectArguments`）已關閉。
