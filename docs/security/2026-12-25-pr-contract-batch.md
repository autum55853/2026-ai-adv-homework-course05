# 資安檢查：`spec/contract-batch`（跨 Issue 測試契約批次）

- 日期：2026-12-25
- 審查者：hunger-security（PR 前檢查模式，security-review）
- 範圍：
  - 分支 `spec/contract-batch`（從 main `b5bdfdc` 切出），唯一變更是新增 `docs/specs/test-contract.md`（385 行，將 commit 進 public repo）
  - 18 份將以 `gh issue edit` 公開的 Issue #11–#28 新內文，逐份和原內文做 diff
- 對照：`src/main/index.ts`、`src/preload/index.ts`、`src/shared/test-overrides.ts`（main 已合併的 #10）、#10 Issue 內文（D3、E-4、E-6、W-8）、`docs/security/` 各報告（SEC-A～E）、`docs/specs/2026-12-21-spec-decisions.md` D3

## 結論：通過

測試鉤子沒有變成打包版的後門。既有的資安約束沒有被刪掉或放寬，preload 的暴露面沒有變大。公開內容裡沒有個人 email、私人 artifact 網址、token 或本機絕對路徑。

## 1. 測試鉤子會不會變成打包版的後門

| 項目 | 契約位置 | 判定 |
|---|---|---|
| 新故障值 `meals-write`、`maplog-write`、`meals-rename` | `test-contract.md:157-167`（§4.3） | 判斷仍然集中在 `testOverrides(isPackaged, env)`，新值只加進已知值清單，打包版照樣在函式第一行就回傳 `faults: []`（main 現行的 `src/shared/test-overrides.ts`）。故障只會讓某一步回報失敗，不會改檔案內容（§4.2.3）。不新增任何 IPC，renderer 沒辦法觸發 |
| 每次執行都重新取值、不快取 | `test-contract.md:151-155`（§4.2.1） | 每次都重新呼叫 `testOverrides(app.isPackaged, process.env)`，所以打包版每次都會短路成空陣列，不會因為少了快取而多出生效的路徑。要在執行中改 `process.env` 只能靠 Playwright 的 `electronApp.evaluate`（inspector）。#10 E-4／E-6 已經說明這不算新後門，關閉 inspector 屬於 Launch 階段的 fuses。環境變數本身屬於可信任的輸入 |
| 只在未打包時生效、PR 要複查 | `test-contract.md:148`（§4.1.1） | 有明文規定打包版一律 `userDataDir: null`、`faults: []`，而且「每張新增故障值的 Issue，PR 都要由資安檢查員複查」。#19、#23、#25 的 DoD 都有「資安檢查員已複查：打包後一定不會啟用 `<值>`（裁決 D3）」，#24 原本就有。單元測試的同步由 §4.3.1 要求 |
| `Math.random` 在按下當下才取用、測試可替換 | `test-contract.md:170-174`（§4.4） | 不新增環境變數，打包版也沒有額外的程式路徑（§4.4.1）。替換只能經由 `page.evaluate`（同樣靠 Playwright／除錯通道），轉盤結果也不是資安邊界。禁止改用 `crypto.getRandomValues` 沒有資安影響，因為選餐不需要密碼學等級的亂數 |
| `shell.openExternal` 在呼叫當下才經由模組物件取用 | `test-contract.md:178`（§5.1） | 跟 #10 W-8 一樣。renderer 碰不到 main 的 `shell` 物件，只有 main 的除錯通道能替換它 |
| 種子資料檔、`launchApp(plan)` | `test-contract.md:336-362`（§9） | 只在測試這一端：放在 `tests/acceptance/e2e/support/`，在啟動前寫進測試專用的暫存 userData。App 不會多出任何讀種子的程式路徑 |
| `HUNGER_TEST_USER_DATA_DIR` | `test-contract.md:149`（§4.1.2） | 跟 #10 一樣，只在啟動時讀一次、只在未打包時生效 |

## 2. 既有的資安約束有沒有被刪除或放寬

比對了 18 份 Issue 新舊內文刪掉的每一行，都有對等或更嚴格的替代文字。每份 Issue 引用的 SEC 條目集合沒有減少（全部 SEC 引用次數從 114 增加到 126）。

| 約束 | 新內文的狀態 |
|---|---|
| SEC-A #1、#2：`openExternal` 用固定前綴加 `encodeURIComponent`，開啟前驗證 `https:`／`www.google.com` | #22 原文保留（關鍵字次數沒變）。新的 #22 AC-14 驗證 `A&W 漢堡#1` 的編碼結果，AC-17 驗證 `window.open` 不會經過 `openExternal`，比原本更嚴格 |
| SEC-A #3、SEC-D #9、SEC-E #3：不准用 innerHTML | #13 把扇區名稱從「Canvas `fillText` 或文字節點」改成只用 DOM 文字節點，但「不可用 `innerHTML` 或模板字串拼 SVG（SEC-D #9）」這句保留。契約 §7.1.6 再次重申。新增的 #18 AC-16、#19 AC-9、#20 AC-17 用 `<i>炸</i>` 驗證 |
| SEC-A #4：Electron 視窗設定 | 契約沒有碰 `webPreferences`、`setWindowOpenHandler`、`will-navigate` 和 CSP。§6 只加 `minWidth`／`minHeight`，`useContentSize` 維持 `false`。#27 AC-13 要求使用原生標題列 |
| SEC-A #5、SEC-C #3：原子寫入、固定檔名 | §2.1.1「任何 IPC 都不接受路徑或檔名參數」。§2.6 沿用「暫存檔、fsync、rename，失敗就刪暫存檔」，並把暫存檔名固定下來。App 沒有用寬鬆比對去清理暫存檔的行為，所以不會引發 SEC-D #1 那種刪錯檔的風險 |
| SEC-A #6：紀錄不進 log | §5.10，以及 #23 AC-16 加嚴成「也不得出現 Google Maps 網址」 |
| SEC-C #2：讀取失敗狀態禁止寫入 | §3.1.4 規定寫入類方法一律回傳 `locked`，也不呼叫 `openExternal`、不寫剪貼簿。§2.3.4 規定這時不寫設定檔。#25 AC-4、#26 AC-5 保留 |
| SEC-C #4：錯誤訊息只用固定文字 | §3.1.2 不回傳 `error.message`、`EPERM` 這類錯誤碼或路徑。#19 AC-5 改成「寬版、窄版各一組固定文字」，限制沒有變寬 |
| SEC-C #5：剪貼簿 | B7 `copyMealName(id)` 只收 id，由 main 用 `clipboard.writeText` 寫入。§5.2 規定 renderer 不可讀剪貼簿 |
| SEC-C #1、SEC-D #1–#4、#7、SEC-E #2、#4：改名、刪除、重試 | C1–C3 都不帶參數。§3.3.3 規定確認當下重新跑 `backupFileName` 的 `exists` 檢查，不會覆蓋先前的備份。#26 保留確認當下的再次檢查（AC-4、AC-12、AC-13） |
| SEC-D #10、SEC-E #5：儲存時段 | B3 `updateMealPeriods(id, periods)` 忽略第 3 個以後的參數，名稱不變。新增的 #18 AC-17 用壞參數驗證 main 會拒絕 |

**preload 暴露面**（`test-contract.md:101-142`，§3）：

- 白名單是「下表全部且只有下表」，用 `Object.freeze` 凍結，不暴露 `ipcRenderer` 或通用的 `invoke`（§3.1.1）。
- 13 個方法都是領域專用的：參數只有 id、名稱、時段 id，沒有通用的剪貼簿、外部開啟、檔案或路徑方法。
- §3.3.2 把方法名稱含 `clipboard|external|readText|writeText|ipc|invoke|shell|openUrl|openLink|navigate` 列為禁止。#22 AC-17 用列舉方式驗證這條。
- A2 `getMealsFilePath()` 和 A3 `getResetPreview()` 會把含 Windows 使用者名稱的路徑交給 renderer。這是 SEC-E #1 已經核准的顯示需求，renderer 的 CSP 是 `connect-src 'none'`，路徑傳不出去。
- 結論：暴露面沒有擴大。

## 3. 公開內容

| 項目 | 結果（契約與 18 份 Issue 新內文） |
|---|---|
| email | 0 筆 |
| token（`opg_`、`ghp_`、`github_pat_`、`sk-`、`AKIA`、`Bearer`、`xox`、JWT） | 0 筆 |
| 私人 artifact 網址（claude.ai、notion.so、openpencil.dev、figma.com） | 0 筆 |
| 對外網址 | 只有公開的 Google Maps 搜尋模板（3 處） |
| 本機絕對路徑（`/home/`、`/Users/`、`C:\`、`AppData`、`/tmp/`、`/mnt/`、暫存目錄） | 0 筆。`%APPDATA%` 只出現在既有的手動驗證步驟裡，是環境變數佔位寫法，不是實際路徑 |
| @mention | 0 筆 |
| 人名 | 只有審核者的名字（裁決紀錄），跟 2026-12-18 報告的判斷相同，不屬於這次新增的外洩類型 |

## 給 Engineer／QA 的建議（不是退回理由）

1. **`test-overrides.test.ts` 的打包案例**：依 §4.3.1 同步單元測試時，`isPackaged: true` 的那個案例要把 5 個已知故障值全部填進 `HUNGER_TEST_FAULTS`，並斷言 `faults` 是空陣列。這樣每加一個新值都會被這條測試擋住。
2. **實作 §4.2.1 時**：每次都直接傳 `app.isPackaged`，不要把它存進可以被改的模組變數，也不要另外寫一個「測試模式」旗標來繞過 `testOverrides`。#19、#23、#25 的 PR 會照這點複查。
3. **復原類方法在讀取成功狀態下的回應**：§3.1.4 說 R 類「只在讀取失敗狀態有效」，但 §3.1.2 的錯誤代碼表沒寫這時要回傳哪一個（`invalid-input` 或 `locked`），也沒有測試驗證「正常狀態呼叫 `resetMeals()` 不會改名或新建檔案」。這不是漏洞：renderer 是 App 自己的程式，就算誤呼叫，舊檔也是改名保留、不會被刪。建議 Spec 補上錯誤代碼，QA 在 #25 補一條負向測試。
4. **Launch 階段**：關閉 Electron fuses（`RunAsNode`、`EnableNodeCliInspectArguments`）是 #10 E-6 已經列好的待辦。§4.2.2 和 §4.4.3 的測試手段都依賴除錯通道，fuses 關掉後，打包版就連在本機也沒辦法用這些方式注入。

## 其他

- commit 的作者資訊會帶上 git 設定的 email，這是 repo 本來就有的狀態（2026-12-16 報告已經提過），不是這個 PR 新增的。

## 增量複查（第三輪修正）

- 日期：2026-12-25
- 審查者：hunger-security（PR 前檢查模式，增量複查）
- 範圍：`docs/specs/test-contract.md` 草稿 v3（391 行），以及 Issue #11–#28 第三輪新內文

### 結論：通過

這一輪沒有新增 preload 方法、IPC、環境變數或故障值。既有約束沒有被刪掉或放寬，有兩處比上一版更嚴格。上次的建議 1、3 都已經寫進契約和 Issue。公開內容重掃後，沒有 email、token、私人網址或本機絕對路徑。

### 變更逐項判定

| 變更 | 位置 | 判定 |
|---|---|---|
| test-overrides 測試的合併順序與打包案例 | `test-contract.md:22-25`（§1.1.1）、`:163`（§4.3.1） | 規定 #19 → #23 → #25 依序合併、測試名稱改成中性名稱、打包案例要放進「當下全部已知故障值」並斷言 `faults` 是空陣列。**建議 1 已落實**。#19、#23、#25 的 DoD 都寫進了同一條斷言要求，也保留「資安檢查員已複查打包後不會啟用 `<值>`」 |
| 復原類在讀取成功狀態回傳 `locked` | `test-contract.md:110`（§3.1.2）、`:112`（§3.1.4） | 新增定義：讀取成功狀態呼叫 `retryLoad()`、`resetMeals()` 時回傳 `{ ok: false, error: 'locked' }`，不改名、不建新檔、不寫任何檔。錯誤代碼沒有增加，只是把 `locked` 的語意說清楚，而且限制比上一版嚴格。**建議 3 已落實**，對應的負向測試是 #25 AC-20 和 #26 AC-16：斷言 userData 的檔案清單和每個檔的位元組都不變 |
| #22 AC-14 改成 #28 AC-9 | `test-contract.md:210`（§6.2.4） | 只改了引用對照，跟資安無關 |
| §10 依據補列、各 Issue 標頭補 § 引用 | `test-contract.md:368-391` | 只是引用對照，跟資安無關 |
| #15 名稱顯示 | #15 新內文第 54–55 行 | 上一版允許「`textContent`、`createTextNode` 或 Canvas `fillText`」，這版刪掉 `fillText`，改成 Canvas 只能用 `measureText` 量寬。禁止 `innerHTML`、`insertAdjacentHTML`、模板字串拼 SVG 的那行保留。現在和 #13、契約 §7.4 一致，限制比上一版嚴格 |

### 弱化檢查

- 18 份 Issue 跟原文比對，這一輪唯一新刪除的行是 #15 原本含 `fillText` 的那行，已經被更嚴格的寫法取代。其他刪除行和第二輪相同，上方本報告已經逐一判定過。
- 每份 Issue 引用的 SEC 條目集合都沒有減少（SEC 引用從原文 114 處增加到 126 處）。安全關鍵字次數都沒有下降：`encodeURIComponent` 2→3、`www.google.com` 4→4、`innerHTML` 3→3、文字節點類 10→16、打包 3→10、`locked`／讀取失敗狀態 7→14。
- preload 方法清單（§3.3）跟上一版相同，還是 13 個領域專用方法，沒有通用的剪貼簿、外部開啟或 IPC 方法。

### 公開內容重掃

| 項目 | 結果（契約 v3 與 18 份 Issue 新內文） |
|---|---|
| email | 0 筆 |
| token（`opg_`、`ghp_`、`gho_`、`github_pat_`、`sk-`、`AKIA`、`Bearer`、`xox`、JWT） | 0 筆 |
| 私人網址（claude.ai、artifact、notion.so、openpencil.dev、figma.com） | 0 筆 |
| 對外網址 | 只有公開的 Google Maps 搜尋模板（3 處） |
| 本機絕對路徑（`/home/`、`/Users/`、`C:\`、`/tmp/`、`/mnt/`、暫存目錄） | 0 筆。`%APPDATA%` 4 處，都是手動驗證步驟裡的環境變數寫法。`deleteAppDataOnUninstall` 是 electron-builder 的設定鍵名稱，不是路徑 |
| @mention | 0 筆 |

### 建議（不是退回理由）

1. **`retryMapLog()` 在讀取失敗狀態下的回應**：§3.3 把 C3 標成「讀取成功狀態才可用」，但 §3.1.2 對 `locked` 的定義只涵蓋「失敗狀態呼叫寫入類」和「成功狀態呼叫復原類」，沒有提到 C3。#25 寫「AC-4 列舉的寫入類 API 以 §3.3 的表為準」，而 C3 在表上不算 W 類，所以 QA 的列舉可能會漏掉它。
   - 為什麼不是漏洞：`retryMapLog()` 只會改名或刪除 App 自己產生的紀錄舊檔，碰不到餐點庫。
   - 但 SEC-C #2 要求讀取失敗畫面期間「含紀錄等連帶寫入」都要拒絕。
   - 建議 Spec 在 §3.1.4 補一句「C3 在讀取失敗狀態回傳 `locked`、不動任何檔案」，並把 `retryMapLog()` 明確列進 #25 AC-4 和 #26 AC-5 的列舉。

## 增量複查（第四輪）

- 日期：2026-12-25
- 審查者：hunger-security（PR 前檢查模式，增量複查）
- 範圍：`docs/specs/test-contract.md` 修訂 v3.1（392 行）的 :4、:111、:113、:141–143、:146，以及 Issue #24、#25、#26 新內文的對應行

### 結論：通過

第三輪的建議 1 已經落實。沒有新增暴露面，也沒有弱化任何約束。公開內容是乾淨的。

### 變更逐項判定

| 變更 | 位置 | 判定 |
|---|---|---|
| v3.1 修訂註記 | `test-contract.md:4` | 只記錄這次改了哪些地方，跟資安無關 |
| `locked` 的定義補上 `retryMapLog()` | `test-contract.md:111`（§3.1.2） | 錯誤代碼仍然只有 6 種，沒有新增，只是把 `locked` 的適用範圍說清楚 |
| `retryMapLog()` 在讀取失敗狀態回傳 `locked` | `test-contract.md:113`（§3.1.4） | 讀取失敗狀態（含「找不到餐點資料」）下呼叫 C3，會回傳 `{ ok: false, error: 'locked' }`，不刪、不改名、不建紀錄檔。這跟 SEC-C #2「錯誤畫面期間拒絕所有寫入」以及 #24「餐點庫讀取失敗時不處理紀錄檔」一致。**建議 1 已落實** |
| 方法表回傳欄 | `test-contract.md:141-143`（§3.3 C1、C2、C3） | C1、C2 補上讀取成功狀態回傳 `locked`，C3 補上讀取失敗狀態回傳 `locked`。方法清單還是 13 個，參數都沒變 |
| 復原類的明確定義 | `test-contract.md:146`（§3.3.2） | 復原類只有 `retryLoad` 和 `resetMeals`。`retryMapLog` 被明寫為不屬於復原類，所以它不會被誤歸類，也就不會被當成「只在讀取失敗狀態有效」的方法。禁用字樣清單保留 |
| #24 規則 | #24 新內文第 33 行 | 跟契約 §3.1.4 一致，並寫明驗收在 #25 AC-4 和 #26 AC-5 |
| #25 AC-4、#26 AC-5 | #25 新內文第 91、114 行；#26 新內文第 76、95 行 | 驗收範圍從「標 W 的全部方法」擴大到也包含 `retryMapLog()`，還斷言回傳 `locked`、資料目錄沒有新增或修改任何檔案。測試不是只靠列舉，而是另外直接呼叫 `retryMapLog()`，不會漏測。比上一版更嚴格 |

### 弱化與暴露面

- preload 方法清單沒有變（A1–A3、B1–B7、C1–C3）。這輪沒有新增 IPC、環境變數或故障值。
- #24、#25、#26 原本引用的 SEC 條目都還在，沒有任何一條被刪掉。

### 公開內容重掃（契約 v3.1 與 18 份 Issue 新內文）

| 項目 | 結果 |
|---|---|
| email | 0 筆 |
| token（`opg_`、`ghp_`、`gho_`、`github_pat_`、`sk-`、`AKIA`、`Bearer`、`xox`、JWT） | 0 筆 |
| 私人網址（claude.ai、artifact、notion.so、openpencil.dev、figma.com） | 0 筆 |
| 本機絕對路徑（`/home/`、`/Users/`、`C:\`、`/tmp/`、`/mnt/`、暫存目錄） | 0 筆 |
| @mention | 0 筆 |
| 對外網址 | 只有公開的 Google Maps 搜尋模板（3 處） |

本輪沒有新的建議。
