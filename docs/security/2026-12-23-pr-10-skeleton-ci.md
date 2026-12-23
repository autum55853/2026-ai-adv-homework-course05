# 資安檢查：PR #10 骨架＋CI（feat/10-skeleton-ci）

- 日期：2026-12-23
- 範圍：`git diff 180d586..HEAD`（40cbb1c..47464ec，19 個檔案）；`tests/acceptance/` 不在本次變更內
- 方法：security-review（只看 diff 新增的攻擊面）
- 審查者：hunger-security（唯讀；本檔由主 agent 依其報告全文寫入）
- 結論：**通過**

## 逐項檢查

| 項目 | 結果 | 依據 |
|---|---|---|
| webPreferences | 符合 | `src/main/index.ts:28-30`：`contextIsolation: true`、`nodeIntegration: false`、`sandbox: true`；沒有設 `partition`／`session`（W-3） |
| 開新視窗與導向 | 符合 | `src/main/index.ts:35` `setWindowOpenHandler` 一律回傳 deny；`:36-38` `will-navigate` 一律 `preventDefault()`；沒有呼叫 `shell.openExternal` |
| W-4 | 符合 | `src/` 底下沒有 `onSendHeaders`，也沒有 `ipcMain`／`ipcRenderer`／`webSecurity`／`allowRunningInsecureContent` |
| dev server 載入 | 符合 | `src/main/index.ts:14-19`：打包版（`app.isPackaged`）直接回傳 null；未打包時也只接受 `http:` 加上 `hostname === 'localhost'`，否則從 build 產物用 `loadFile` 載入。`ELECTRON_RENDERER_URL` 只有 `electron-vite dev` 會設，`.env.example`、CI、測試都沒有設定（E-3）。打包版不論環境變數為何都不會載入外部 URL |
| D3：測試覆寫 | 符合 | `src/shared/test-overrides.ts:22` 在 `isPackaged` 為 true 時第一行就回傳 `{ userDataDir: null, faults: [] }`，沒有其他路徑能讓 `HUNGER_TEST_FAULTS` 在打包版生效；faults 用白名單過濾（`:11-15`、`:28-31`）；main 只依回傳值行動（`src/main/index.ts:7-10`） |
| preload 暴露面 | 符合 | `src/preload/index.ts:5` 只暴露 `Object.freeze({})`，沒有暴露 ipcRenderer，也沒有通用的 invoke |
| CSP | 符合 | `src/renderer/index.html:7` 涵蓋 Issue 規定的 7 個指令。build 產物 `out/renderer/index.html` 的 CSP 與原始檔一致。放寬版只寫在 `electron.vite.config.mts:7-16`，且有 `apply: 'serve'`，只在 vite dev server 生效。`assetsInlineLimit: 0` 讓字型不會變成 `data:`，避免被 `font-src 'self'` 擋下 |
| innerHTML 類寫法 | 符合 | renderer 沒有 innerHTML／outerHTML／insertAdjacentHTML／dangerouslySetInnerHTML。`eslint.config.mjs` 以 `no-restricted-properties`、`no-restricted-syntax` 禁止，並設 `noInlineConfig: true` |
| CI 權限與觸發 | 符合 | `.github/workflows/ci.yml:8-9` 為 `permissions: contents: read`。觸發為 `pull_request`（非 `pull_request_target`），fork PR 只有唯讀 token、無 secrets。npm cache 以 PR ref 為範圍，fork PR 無法污染 main 的 cache |
| CI 安裝 Electron | 符合 | `npx install-electron` 執行本機 `node_modules/.bin/install-electron`（`electron/install.js`），不會從 registry 抓同名套件。electron@45.8.2 沒有 postinstall。執行檔以套件內附 `checksums.json` 驗證 |
| CI env 與 artifact | 符合 | 測試變數在 CI 皆為空字串。artifact 只上傳 `test-results/`、`playwright-report/`（失敗時的 trace 與截圖，內容只有空殼畫面），不含 `.git` 或憑證 |
| action 版本 | 存在 | `actions/checkout@v7`、`actions/setup-node@v7`、`actions/upload-artifact@v7` 的 v7 tag 已用 `gh api` 確認存在 |
| 依賴套件 | 符合 | 直接依賴與 Amber 核准清單一致，無清單外套件。lockfile v3 共 279 個套件，`resolved` 全來自 `registry.npmjs.org`，皆有 integrity。只有 `fsevents@2.3.3` 有 install script（macOS 專用 optional，Windows 不安裝） |
| npm audit | 0 個漏洞 | info、low、moderate、high、critical 皆 0（prod 8、dev 272） |
| `.env.example`、CLAUDE.md | 符合 | 只有測試變數名稱、值為空；CLAUDE.md 只補指令說明。無秘密或個人 email |
| `.gitignore` | 符合 | 已涵蓋 `coverage/`、`test-results/`、`playwright-report/`、`blob-report/`、`out/`、`dist/`、`release/` |

## 發現

沒有中或高嚴重度的發現。

## 不阻擋的建議（加固用，不是漏洞）

1. `.vitest/` 未被追蹤也未列在 `.gitignore`。其中 `.vitest/json/output.json` 為 Vitest JSON reporter 輸出，含本機絕對路徑（可看出使用者名稱）。repo 公開，`git add .` 可能誤 commit。建議 `.gitignore` 加 `.vitest/` 或刪除該資料夾。
2. `ci.yml` 的 action 以大版本 tag 釘選，未用 commit SHA。權限僅 `contents: read` 且無 secrets，影響有限；要加固可改 SHA 釘選。
3. `actions/checkout` 預設 `persist-credentials: true`。目前 artifact 路徑不含 `.git`，不會外洩 token；可加 `persist-credentials: false` 作縱深防禦。
4. 尚無 `session.setPermissionRequestHandler`。骨架不載入遠端內容，不構成風險；之後有 Issue 加入可能請求權限的功能時一併補上。

## 備註

- Issue #10 DoD「打包後一定不會啟用 `HUNGER_TEST_FAULTS`」：依 D3 列複查，可勾選。

## 增量複查（2026-12-23，`git diff 47464ec..HEAD`）

- 範圍：b57f9d5（devServerUrl 抽成共用模組）、b7a6779（postinstall 下載 Electron）、25a5880（.gitignore 加 `.vitest/`）；b4ea2cf 是本報告入庫，略過
- 結論：**通過**

| 項目 | 結果 | 依據 |
|---|---|---|
| postinstall | 符合 | `package.json:11` 的 `"postinstall": "install-electron"` 指到本機 `node_modules/.bin/install-electron`，即 `electron/install.js`（Electron 自帶），不會從 registry 抓其他套件。`package-lock.json` 在此範圍沒有變動，無新增依賴或 install script。下載的執行檔以套件內附 `checksums.json` 驗證 |
| CI | 符合 | 移除獨立的 `npx install-electron` 步驟，改由 `npm ci` 的 postinstall 下載。`.github/workflows/ci.yml:8-9` 仍為 `permissions: contents: read`，觸發仍為 `pull_request`，無 secrets |
| devServerUrl | 符合 | `src/shared/dev-server-url.ts:4` 打包版或未設變數回傳 null；`:5-10` 網址不合法（含空字串）回傳 null、不丟例外；`:11` 只接受 `http:` 且 `hostname === 'localhost'`，`https`、`127.0.0.1`、`localhost.evil.com` 皆回傳 null。`src/main/index.ts:33` 只傳入 `app.isPackaged` 與 `ELECTRON_RENDERER_URL`。打包版不論環境變數為何都不會載入外部 URL |
| 單元測試 | 符合 | `tests/unit/dev-server-url.test.ts` 涵蓋上述情境，實跑 6/6 通過 |
| 版控衛生 | 符合 | `.gitignore:7` 加入 `.vitest/`，未被 git 追蹤；diff 內沒有 email 或本機路徑 |

前次「不阻擋的建議」第 1 項（`.vitest/`）已處理；第 2～4 項 Amber 裁決本 PR 不做（2026-12-23）。

備註（功能面，非資安）：`postinstall` 依賴 devDependencies 裡的 electron。Launch 階段若以 `--omit=dev` 安裝，會因找不到 `install-electron` 而失敗，請在 electron-builder 階段確認安裝方式。
