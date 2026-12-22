# 建立專案骨架、CI（windows-latest）與測試框架

## 功能說明

Engineer 與自動化流程（/loop）需要一個能啟動的 Hunger 空殼 App、固定的 npm 指令、以及每個 PR 都會在 Windows 上自動跑 lint 與測試的 CI，後續所有 Issue 才能以 CI 結果判斷是否完成。本 Issue 同時建立 Electron 視窗的資安基線與 QA 驗收測試契約，之後的 Issue 不需要各自重做。

## 關聯

- PRD：docs/pm/prd.md v0.8.1 §7 非功能需求（平台、儲存、離線、對外連線）
- User Story：US-07 AC5（App 沒有任何對外連線）；其餘 Story 的前置條件
- 設計稿：docs/design/exports/01-main-idle.png（只取標題列與頁首品牌區「Hunger／現在吃什麼」作為空殼畫面）；docs/design/README.md §3.2 字型、§3.3 圖示
- 相依 Issue：無
- 開工前置（QA 關卡，裁決 Q2、N2、N4、N5）：QA 先依本 Issue 的測試契約寫好 `tests/acceptance/e2e/skeleton.spec.ts`，commit 到本 Issue 的 feature branch 並在 Issue 留言寫明分支名稱，完成後加 `qa-ready`；本 Issue 沒有相依，主 agent 確認後加 `ready`。Playwright 與測試設定由本 Issue 建立，所以 QA 的測試檔要等本 Issue 實作後才能執行（裁決 N2）
- 資安約束來源：`docs/security/2026-12-16-pr-pm-docs.md`「給 Spec／Engineer 階段的資安備註」（下稱 SEC-A）、`docs/security/2026-12-18-pr-uiux-design.md`「給 Spec／Engineer 階段的資安備註」（SEC-B）、`docs/security/2026-12-18-pr-prd-v0.7.md`（SEC-C）、`docs/security/2026-12-21-pr-prd-v0.8.md`（SEC-D）、`docs/security/2026-12-21-pr-uiux-v0.8.md`（SEC-E）
- 流程依據：docs/plans/2026-12-11-hunger-multi-agent-flow.md §6、§7；`docs/specs/issues/README.md` §4（QA 驗收測試流程）

## 優先級與估點

- 優先級：P0 必要
- 估點：5

## 規則或規格

**專案與指令**
- 目標平台只有 Windows 11 x64（PRD §7「平台」）。不需處理 macOS／Linux 的路徑、選單或打包設定。
- 語言：TypeScript（Amber 2026-12-21 同意，裁決 Q11）。前端框架由 Engineer 選定，但必須符合下方「名稱渲染」規則。
- `package.json` 必須提供以下 npm scripts，名稱不可更改（流程計畫 §6）：
  - `lint`：對全部原始碼與測試碼執行靜態檢查，有錯誤時 exit code ≠ 0。
  - `build`：產出可由 Electron 啟動的建置結果（不含安裝檔打包）。
  - `test:unit`：執行單元測試並量測覆蓋率；覆蓋率門檻為 statements／branches／functions／lines 皆 100%，未達門檻時 exit code ≠ 0。
  - `test:integration`：以 Playwright for Electron（`_electron.launch`）執行整合測試。
- 覆蓋率範圍：邏輯與 UI（renderer）皆納入；**只排除** Electron main process 與 preload 的入口／膠合程式（例如 `src/main/**`、`src/preload/**`），排除清單寫在設定檔中、不可用註解逐行忽略。main process 會用到的純邏輯（名稱比對、備份檔名、紀錄筆數上限等）放在 `src/shared/` 可單元測試的模組，納入 100%（流程計畫 §6）。
- 完成後把 Build／Test／Lint 指令回填到 `CLAUDE.md`「Project commands」段落（CLAUDE.md 註明由本 Issue 回填）。

**測試目錄與驗收測試契約**（Amber 2026-12-21 裁決 Q2、Q11、N2、N4、N5；流程全文見 README §4）
- 撰寫分工：
  - `tests/acceptance/`：**QA** 在每張功能 Issue 開工前撰寫，commit 到該 Issue 的 feature branch；Engineer 在同一分支實作，同一個 PR 合併（裁決 N4）。Engineer 不可修改其中檔案（已設 deny 規則）；測試與 Issue 不一致時，Engineer 回報主 agent，不自行繞過。QA commit 之後、實作完成之前，該分支的 CI 預期是紅的，不可因此跳過、刪除或放寬測試。
  - `tests/unit/`：Engineer 自己的單元測試（補足 100% 覆蓋率）。
  - `tests/integration/`：QA 階段的整合與 edge case 測試（流程計畫 §3）。
- 執行對應：
  - `tests/acceptance/unit/**/*.test.ts` 與 `tests/unit/**/*.test.ts`：由 `test:unit` 執行，計入覆蓋率。
  - `tests/acceptance/e2e/**/*.spec.ts` 與 `tests/integration/**/*.spec.ts`：由 `test:integration` 執行，以 `_electron.launch` 啟動 `build` 產出的 App。
- 元素定位：e2e 測試以畫面上可見的角色（`getByRole`）、文字與 `aria-label` 定位，文案以各 Issue 列出的設計稿文字為準；不依賴內部 class 名稱或 DOM 結構。
- 測試用覆寫的判斷集中在純函式 `testOverrides(isPackaged, env)`（`src/shared/test-overrides.ts`，納入 100% 覆蓋率）：main process 只負責傳入 `app.isPackaged` 與 `process.env`，依回傳值行動，不在 main 另寫判斷。規則：
  - `isPackaged === true` → 回傳 `{ userDataDir: null, faults: [] }`，不論環境變數為何（打包版本一律不覆寫 userData、不注入故障）。
  - 未打包時：`HUNGER_TEST_USER_DATA_DIR` 為非空字串才回傳該路徑，否則 `null`；`HUNGER_TEST_FAULTS` 以逗號切開、去前後空白後，只保留 `maplog-delete-prev`、`maplog-rename`，未知值與空字串一律忽略、不報錯，重複值只留一次。
- 測試用資料目錄：`userDataDir` 不為 `null` 時，main 必須在 `app` ready 前以 `app.setPath('userData', ...)` 改用該目錄。每個 e2e 測試都以全新的暫存目錄啟動，彼此不共用資料。
- 資料檔名（皆位於 `userData` 根目錄，由各功能 Issue 實作）：
  - `hunger-meals.json`（03）、`hunger-settings.json`（12）、`hunger-map-log.json`（14a）。
  - 地圖開啟紀錄舊檔 `hunger-map-log.corrupt-YYYYMMDD-HHmmss.json`（衝突時加 `-2`、`-3`…），**只留最新 1 份**（14b；PRD F11、SEC-D #1）。
  - 餐點庫舊檔 `hunger-meals.corrupt-YYYYMMDD-HHmmss.json`（衝突時加 `-2`、`-3`…），**永不自動刪除**（15a；PRD §7「資料安全」）。
- 純函式模組（`tests/acceptance/unit` 直接 import；路徑與簽名不可擅改，需調整時回報主 agent）：

  | 模組 | 匯出 | Issue |
  |---|---|---|
  | `src/shared/period.ts` | `periodAt(date: Date): 'breakfast' \| 'lunch' \| 'dinner' \| 'latenight'` | 02 |
  | `src/shared/meal-name.ts` | `normalizeName(raw: string): string`、`countChars(raw: string): number`、`utf16Length(raw: string): number`、`nameKey(raw: string): string`、`isSameName(a: string, b: string): boolean` | 03 |
  | `src/shared/wheel.ts` | `pickIndex(n: number, random: () => number): number`、`spinDelta(n: number, index: number, currentDeg: number): number` | 04 |
  | `src/shared/wheel-label.ts` | `sectorFontPx(n: number, d: number): number \| null`、`labelSpan(d: number, n: number, fontPx: number): number`、`labelsFit(widths: number[], span: number): boolean` | 06 |
  | `src/shared/maps-url.ts` | `buildMapsUrl(name: string): string` | 13 |
  | `src/shared/map-log.ts` | `makeRecord(now: Date, period: Period, name: string): MapLogRecord`、`appendWithCap(records: MapLogRecord[], record: MapLogRecord, max: number): MapLogRecord[]` | 14a |
  | `src/shared/backup-name.ts` | `backupFileName(base: string, now: Date, exists: (fileName: string) => boolean): string`、`isMapLogBackup(fileName: string): boolean` | 14b（15a 沿用） |
  | `src/shared/test-overrides.ts` | `testOverrides(isPackaged: boolean, env: Record<string, string \| undefined>): { userDataDir: string \| null; faults: ('maplog-delete-prev' \| 'maplog-rename')[] }` | 01（14b 使用 faults） |
  | `src/shared/layout.ts` | `layoutMode(contentWidth: number): 'wide' \| 'medium' \| 'narrow'`、`narrowWheelDiameter(contentWidth: number, contentHeight: number, noticeBar: boolean): number` | 16a |

- 故障注入與環境模擬（e2e 可依賴的手段，各 Issue 實作時不得破壞）：
  - 開地圖：main process 必須在呼叫當下經由 `shell` 模組物件呼叫 `shell.openExternal`，測試以 `electronApp.evaluate` 替換它來模擬成功或失敗（13、14a）。
  - 剪貼簿：測試以 `electronApp.evaluate` 讀 `clipboard.readText()`（13）。
  - 寫入失敗：測試把資料檔設為唯讀，使 rename 取代失敗（10、14a）。
  - 讀取錯誤但檔案存在：測試在資料檔位置建立同名資料夾，使讀檔回報 `ENOENT` 以外的錯誤（03、12、15a、15b；SEC-D #6）。
  - 紀錄舊檔刪除失敗、改名失敗（14b 的 P4、P7）：QA 優先用真實檔案狀態重現；若在 windows-latest 上無法穩定重現，使用環境變數 `HUNGER_TEST_FAULTS`（逗號分隔，只認 `maplog-delete-prev`、`maplog-rename`），由上方 `testOverrides` 判斷，已打包版本一律回傳空的 faults，不可有任何路徑讓它在打包版本生效（Amber 2026-12-22 裁決 D3；01、14b 的 PR 須由資安檢查員複查）。
  - 視窗尺寸：測試以 `electronApp.evaluate` 呼叫 BrowserWindow 調整尺寸的 API，把**視窗外框**（含標題列）設為指定尺寸；哪個 API 與參數代表外框，由 QA 與 Engineer 依 Electron 官方文件確認（16a、16b；PRD §7「視窗」v0.8.1）。
  - 減少動畫、深色模式：`page.emulateMedia({ reducedMotion: 'reduce' })`、`page.emulateMedia({ colorScheme: 'dark' })`；renderer 必須以 CSS 媒體查詢／`matchMedia` 偵測（04、16b）。
  - 離線：以 `electronApp.evaluate` 對 `session.defaultSession` 啟用離線網路模擬（04、13、16b）。
  - 時鐘：renderer 的時間判斷以 `Date` 取得，讓 Playwright `page.clock` 可控制（02）。main process 的時間（紀錄的點擊時間）不受 `page.clock` 控制，相關規則以 `src/shared/map-log.ts` 的單元測試驗證（14a）。
- 新增環境變數須同步 `.env.example`（佔位值）與 `.github/workflows/*.yml` 的 `env:` 檢查（全域規則；`HUNGER_TEST_*` 由測試在啟動 App 時設定，CI 的 `env:` 不需給值，但需確認不衝突）。

**CI**
- GitHub Actions workflow 在 `pull_request` 與 push 到非 `main` 分支時觸發，`runs-on` 只用 `windows-latest`，依序執行 `npm ci` → `lint` → `build` → `test:unit` → `test:integration`；任一步失敗整體失敗。
- workflow `permissions` 最小化（`contents: read`），不寫入任何憑證。
- 失敗時保留 Playwright trace／截圖為 Actions artifact（不進版控）。

**版控衛生**
- `.gitignore` 涵蓋 `coverage/`、`dist/`、`release/`、`out/`、`test-results/`、`playwright-report/`、`tests/screenshots/`、`tests/artifacts/`（現有 `.gitignore` 已有大部分，補齊缺項即可；流程計畫 §6）。

**Electron 視窗資安基線**
- BrowserWindow 的 `webPreferences`：`contextIsolation: true`、`nodeIntegration: false`、`sandbox: true`（來源：SEC-A #4）。
- 以 `webContents.setWindowOpenHandler` 一律回傳 `{ action: 'deny' }`；監聽 `will-navigate` 並 `preventDefault()`，App 視窗不可導向任何其他頁面（來源：SEC-A #4）。
- CSP（以 meta 或 response header 設定）至少包含：`default-src 'self'`、`script-src 'self'`、`connect-src 'none'`、`font-src 'self'`、`img-src 'self' data:`、`object-src 'none'`、`frame-src 'none'`（來源：SEC-A #4、SEC-B #2、SEC-C #7）。CSP 是第二道防線，不能取代下方的名稱渲染規則（SEC-D #9）。
- preload 只透過 `contextBridge` 暴露各 Issue 明列的最小 API；本 Issue 不暴露任何 API（或只暴露空物件）。不可暴露 `ipcRenderer` 本身或通用的 `invoke(channel, ...)`。
- 不啟用 `crashReporter`，也不設定任何遠端錯誤回報服務（來源：SEC-A #6）。
- 字型 Noto Sans TC 隨 App 打包、以本機檔案載入，不使用 Google Fonts CDN；退回字型為 `"Microsoft JhengHei UI", "Microsoft JhengHei", sans-serif`（來源：SEC-B #2；設計稿 README §3.2）。
- 圖示使用 Lucide，必須以本機套件或內嵌 SVG 打包，不可在執行時呼叫 Iconify API（來源：SEC-B #1；設計稿 README §3.3）。
- 名稱渲染：所有使用者輸入的文字（餐點名稱等）只能用 `textContent`、`createTextNode`、Canvas `fillText` 或框架預設的跳脫方式顯示；屬性（例如 `aria-label`）用 `setAttribute` 或框架的屬性繫結。禁止 `innerHTML`、`outerHTML`、`insertAdjacentHTML`、`v-html`、`dangerouslySetInnerHTML`，也禁止用模板字串拼出 HTML 或 SVG；含餐點名稱的文案模板（例如「已有類似名稱：X」）不可含 HTML。8 字上限不能當作防護（來源：SEC-A #3、SEC-D #9、SEC-E #3）。`lint` **必須**啟用禁止上述寫法的規則（不是「有對應規則才啟用」）：以 ESLint 的 `no-restricted-properties`／`no-restricted-syntax` 禁止 `innerHTML`、`outerHTML`、`insertAdjacentHTML` 的指定與呼叫，並依所選框架啟用 `vue/no-v-html` 或 `react/no-danger`；規則等級為 error，不可用註解逐行停用（SEC-A #3、SEC-D #9）。
- 空殼畫面：標題列顯示「Hunger」，頁首左側為品牌圖示、「Hunger」與副標「現在吃什麼」（設計稿 01）。視窗使用系統原生框線，初始尺寸 1280×800（設計稿主畫面尺寸）；最小尺寸 480×600 與窄版版面屬 `16a-window-narrow-layout.md`。

## 錯誤與邊界情境

| 情境 | 輸入／狀態 | 預期行為 | 顯示訊息 |
|---|---|---|---|
| 覆蓋率未達 100% | 任一納入範圍的檔案有未覆蓋的行或分支 | `npm run test:unit` exit code ≠ 0，CI 失敗 | 測試工具的覆蓋率報告（非 App 畫面） |
| 已打包版本帶測試變數 | `app.isPackaged === true` 且設了 `HUNGER_TEST_USER_DATA_DIR` 或 `HUNGER_TEST_FAULTS` | 忽略變數，仍使用預設 `userData`、不注入故障 | 無 |
| 故障值不合法 | 未打包、`HUNGER_TEST_FAULTS` 含未知值或空字串 | 忽略該值，只保留兩個已知值；不報錯 | 無 |
| 程式碼使用 innerHTML | 任一檔案出現 `innerHTML` 指定或 `v-html` | `npm run lint` 失敗，CI 失敗 | lint 報告（非 App 畫面） |
| 頁面嘗試開新視窗 | renderer 執行 `window.open('https://example.com')` | 被 `setWindowOpenHandler` 拒絕，不出現新視窗，也不開外部瀏覽器 | 無 |
| 頁面嘗試導向 | renderer 設定 `location.href = 'https://example.com'` | `will-navigate` 被攔下，App 仍停在原畫面 | 無 |
| 頁面嘗試連線 | renderer 執行 `fetch('https://example.com')` | 被 CSP `connect-src 'none'` 擋下，沒有對外請求送出 | 無（主控台 CSP 錯誤可接受） |
| 字型檔遺失 | 打包時漏掉 Noto Sans TC | 以退回字型顯示，不向網路請求字型 | 無 |
| QA 測試先進分支 | feature branch 上只有 QA 的驗收測試、尚未實作 | 該分支 CI 失敗屬預期；不可跳過或放寬測試 | CI 紀錄（非 App 畫面） |

## 驗收條件

- **AC-1**：Given 乾淨 clone 的 repo，When 在 Windows 11 依序執行 `npm ci`、`npm run lint`、`npm run build`、`npm run test:unit`、`npm run test:integration`，Then 每個指令都存在且 exit code 為 0。
- **AC-2**：Given 已建置的專案，When e2e 測試以 `_electron.launch` 啟動 App，Then 出現一個視窗，標題為「Hunger」，頁首顯示「Hunger」與「現在吃什麼」。
- **AC-3**：Given App 已啟動，When 檢查主視窗的 webPreferences，Then `contextIsolation` 為 true、`nodeIntegration` 為 false、`sandbox` 為 true。
- **AC-4**：Given App 已啟動，When renderer 嘗試 `window.open`、改變 `location.href` 到外部網址、或 `fetch` 外部網址，Then 不會開出新視窗、App 視窗網址不變、沒有任何對外網路請求送出。
- **AC-5**：Given App 從啟動到顯示空殼畫面，When 記錄這段期間 renderer 的所有網路請求，Then 只有本機資源（`file:` 或 App 自訂協定），沒有任何 `http:`／`https:` 請求，包含字型與圖示（US-07 AC5）。
- **AC-6**：Given 在 renderer 新增一個未被測試覆蓋的分支，When 執行 `npm run test:unit`，Then 指令因覆蓋率不足失敗；Given 新增的未覆蓋程式碼位於 main 或 preload 排除範圍，Then 不影響覆蓋率門檻。
- **AC-7**：Given 對非 main 分支開 PR，When GitHub Actions 執行，Then workflow 只在 `windows-latest` 上執行 lint、build、`test:unit`、`test:integration`，全部通過時 check 為綠色。
- **AC-8**：Given 設了 `HUNGER_TEST_USER_DATA_DIR` 為暫存目錄，When 以未打包模式啟動 App，Then main process 的 `app.getPath('userData')` 等於該暫存目錄。
- **AC-9**：Given `testOverrides`，When `isPackaged` 為 true 且 `HUNGER_TEST_USER_DATA_DIR`、`HUNGER_TEST_FAULTS` 都有值，Then 回傳 `userDataDir` 為 null、`faults` 為空陣列；When `isPackaged` 為 false 且 `HUNGER_TEST_FAULTS` 為 `"maplog-rename, unknown,,maplog-delete-prev"`、`HUNGER_TEST_USER_DATA_DIR` 為空字串，Then `faults` 只有 `maplog-rename` 與 `maplog-delete-prev`、`userDataDir` 為 null（Amber 2026-12-22 裁決 D3）。
- **AC-10**：Given 專案的 lint 設定，When 檢查一段含 `el.innerHTML = name`（或 `el.insertAdjacentHTML('beforeend', name)`、框架的 `v-html`／`dangerouslySetInnerHTML`）的示範程式碼，Then lint 回報 error、exit code ≠ 0（SEC-A #3、SEC-D #9）。

## 驗收測試

- **AC-1** → 手動步驟：1. 在 Windows 11 乾淨 clone。2. 依序執行五個指令。預期：全部 exit code 0；另以 CI（AC-7）的執行紀錄佐證。
- **AC-2** → integration：`tests/acceptance/e2e/skeleton.spec.ts` › `啟動後顯示 Hunger 視窗與頁首品牌`
- **AC-3** → integration：`tests/acceptance/e2e/skeleton.spec.ts` › `主視窗啟用 contextIsolation、sandbox 並關閉 nodeIntegration`
- **AC-4** → integration：`tests/acceptance/e2e/skeleton.spec.ts` › `拒絕開新視窗、導向與對外連線`
- **AC-5** → integration：`tests/acceptance/e2e/skeleton.spec.ts` › `啟動期間沒有任何 http 或 https 請求`
- **AC-6** → 手動步驟：1. 在 feature branch 暫時加入一段未測試的 renderer 分支。2. 執行 `npm run test:unit`。預期：失敗並指出該檔案。3. 將同一段程式碼移到 main 排除範圍再跑一次。預期：通過。4. 還原。（驗證後不 commit 該暫時程式碼）
- **AC-7** → 手動步驟：1. 開 PR。2. 執行 `gh pr checks` 與 `gh run view`。預期：只有 windows-latest 一個 job，四個步驟皆通過。
- **AC-8** → integration：`tests/acceptance/e2e/skeleton.spec.ts` › `未打包時以 HUNGER_TEST_USER_DATA_DIR 作為 userData`
- **AC-9** → unit：`tests/acceptance/unit/test-overrides.test.ts` › `打包版本一律不覆寫且只認兩個已知故障值`
- **AC-10** → unit：`tests/acceptance/unit/lint-rules.test.ts` › `lint 擋下 innerHTML 類寫法`（以 ESLint 的 Node API 搭配專案設定檢查示範程式碼字串，不在 `src/` 放違規檔案）

## 平台驗證

- [ ] Windows 11 x64：開發模式啟動 App 可看到空殼畫面，AC-1 指令全部通過
- [ ] GitHub Actions windows-latest：PR check 全綠

## Definition of Done

- [ ] QA 已寫的 `tests/acceptance/e2e/skeleton.spec.ts` 全部通過，AC-1、AC-6、AC-7 的手動步驟已執行並附結果
- [ ] QA 驗收測試已 commit 在本 Issue 的 feature branch，Engineer 在同一分支實作、同一個 PR 合併；PR 中 QA commit 之後 `tests/acceptance/` 沒有被修改（裁決 N4）
- [ ] `test:unit`／`test:integration` 已能執行 `tests/acceptance/`、`tests/unit/`、`tests/integration/` 三個目錄（目錄為空時不報錯）
- [ ] 單元測試覆蓋率符合專案門檻（100%，main／preload 排除）
- [ ] Lint 通過
- [ ] `CLAUDE.md`「Project commands」已回填 Build／Test／Lint 指令；`.env.example` 已加入 `HUNGER_TEST_USER_DATA_DIR` 與 `HUNGER_TEST_FAULTS` 佔位
- [ ] 資安檢查員已複查：打包後的版本一定不會啟用 `HUNGER_TEST_FAULTS`（Amber 2026-12-22 裁決 D3）
- [ ] 開 PR 前資安檢查無問題
- [ ] PR 已經人工審核並合併

## 不在本次範圍

- 安裝檔打包、electron-builder 設定、Release workflow、SHA256：屬 Launch 階段（SEC-A #7），由 Launcher 處理，避免 /loop 提前碰發佈流程。
- 視窗最小尺寸 480×600 與窄版版面：見 `16a-window-narrow-layout.md`；淺色外觀鎖定：見 `16b-onboarding-narrow-light-offline.md`。
- 自訂標題列（`frame: false`、`titleBarOverlay`）：PRD v0.8.1 的 480×600 以 Windows 標題列計算，採系統原生框線；若要改用自訂標題列，須先回頭問 PM／UI/UX（`docs/security/2026-12-22-pr-prd-v0.8.1.md`「其他」）。
- 任何業務功能（時段、餐點、轉盤）：見後續 Issue。
- macOS／Linux 支援與其 CI：PRD §7 只支援 Windows 11。
