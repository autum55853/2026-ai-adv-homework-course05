# Hunger 跨 Issue 測試契約（test-contract）

> 版本：**v3.13**（目前版本，定稿（Amber 2027-01-02 核准）；v3.12 為前一版定稿（Amber 2027-01-02 核准）；修訂紀錄見下列各行）。初版 v3（2026-12-25，Spec Creator「契約批次」；已套用 Amber 2026-12-25 的 14 項裁決，以及第三輪審查與資安意見、復原類 locked 與 test-overrides 合併順序兩項新裁決）。
> 修訂 v3.1（2026-12-25，第四輪）：§3.3 表 C1、C2 補讀取成功狀態的回傳，C3 補讀取失敗狀態的回傳；§3.3.2 明列復原類方法；§3.1.2、§3.1.4 補 `retryMapLog()` 在讀取失敗狀態回傳 `locked`。狀態：**定稿（Amber 2026-12-25 核准）**。
> 修訂 v3.2（2026-12-25，後續清單資安建議，Amber 核准）：§5.10 註明 stdout／stderr 也不得含編碼後的名稱與 Google Maps 網址；#23 AC-16 同步加嚴。
> 修訂 v3.3（2026-12-25，U 項定案同步；依 `docs/design/2026-12-25-contract-batch-answers.md` 與 `docs/design/README.md` §8.12，Amber 2026-12-25 裁決同意推薦）：§7.2 分頁到頭循環（U-02）；§7.4 寫字模式與不足 3 個虛線佔位的 aria-label（U-10）、鍵盤檢視起點與循環（U-01）；§7.6 儲存或刪除造成的不足彈窗關閉後焦點與彈窗新增表單關閉後焦點（U-05）；§7.7 名稱清空不顯示紅字（U-03）；§7.8 刪除成功後焦點（U-04）；§7.10 引導即時重新定位（U-07）；§7.11 id 不存在的文字定案並清掉結果卡（U-06）；§7.13 窄版錯誤頁按鈕尺寸（U-09）；§3.2 多個時段的連接詞（U-11）。仍待確認、測試不得依賴：#18 撞名流程以「稍後再說」／✕／Esc 關閉不足彈窗後的焦點、從彈窗新增後該時段補到 3 個時的焦點。狀態：已隨 PR #35 合併。
> 修訂 v3.4（2026-12-26，缺口 (a)(b)(c) 同步；依 `docs/design/2026-12-25-contract-batch-gaps-proposal.md` 與 `docs/design/README.md` v0.5.1 §4.10、§8.5，Amber 2026-12-25 裁決採推薦）：§7.4 虛線佔位 aria-label 改標 #14 驗收、補 N＝0 與即時更新，`tabindex` 明定虛線佔位一律 `-1`（(c)，#14 AC-11）；§7.6 #18 撞名流程造成的不足彈窗關閉後焦點到清單標題「新增餐點」（(a)，#18 AC-19）、補到 3 個按鈕消失時焦點到結果區的轉盤按鈕（(b)，#14 AC-12、#20 AC-19）；§10 #18 補引用 §7.6。v3.3 列的兩項「仍待確認」已定案。狀態：已隨 PR #38 合併。
> 修訂 v3.5（2026-12-28，Spec 第二輪；依 QA 時點一回報與 #11 審查）：標題欄改為目前版本；§7.2 明定 `period-badge` 元素本身就是徽章（底色、文字色套在此元素，SVG 為其子孫節點），選中判斷的措辭改為 `aria-selected` 已是斷言依據（followups Q-13 已落實）；§3.1.4 補寫讀取失敗狀態拒絕寫入的驗收寫法（#25 AC-4、#26 AC-5）；§5.2 比照 §5.1 要求 `clipboard.writeText` 在呼叫當下取用（記錄器才攔得到）；§3.1.2、§5.11、§9.2 標出待 Amber 決定的事項（錯誤代碼優先序、IPC 觀察方式、`LaunchPlan` 語意），決定前維持 QA 現行寫法、不新增依賴（清單與推薦見 `docs/specs/2026-12-25-contract-batch-followups.md` 第 4 節）。狀態：已隨 PR #43 合併（v3.6 另隨 PR #44 合併；v3.8 更正原誤寫的「與 v3.6 同一個 PR（#43）」）。
> 修訂 v3.6（2026-12-28，Amber 2026-12-28 裁決 P-01～P-06 全部照 Spec 推薦）：§3.1.2 錯誤代碼優先序定案為 `locked` 最優先、入口先檢查狀態，並寫明副作用限制不論回傳哪個代碼都成立（P-01，資安觀察 A）；§5.11 定案 IPC 只用 `ipcRenderer.invoke`／`ipcMain.handle`、`installIpcMonitor` 放共用 helper、無產品端計數鉤子（P-02；§3.1.1 加指引，讓引用 §3 的 Issue 都涵蓋）；§9.2、§9.2.1、§9.5 定案 `mainScreen: false` 擴充定義（不新增 `keepOpeningPopup`，P-03）、`Launched.output`（P-04）、`onboarding: 'show'`（P-05）與 `meals` 未給／空陣列（P-06）的語意；§3.1.4 驗收寫法 (2) 加掛記錄器（資安觀察 B，QA 待辦 Q-30）；v3.5 的「待 Amber 決定」標記全部移除。狀態：**定稿（Amber 2026-12-29 核准）**；已隨 PR #44 合併。
> 修訂 v3.7（2026-12-28，Amber 2026-12-28 核准 #37 建議答案 D1～D3，以及 #16／#17 補引用 §7.6）：§7.10 補一條：由引導第 3 步「開始新增餐點」開啟的新增表單關閉後，焦點到清單標題「新增餐點」，第一次自動顯示與從「操作引導」重看都適用（#37 D1、D2）；§7.6 末句註明由引導開啟的表單不受結果區規則（含缺口 (b)）影響；§10 新增 #37 列，#16、#17 列補 §7.6（#16 AC-16、#17 AC-11 斷言的 U-05 焦點規則在 §7.6）。狀態：**定稿（Amber 2026-12-29 核准）**；已隨 PR #47 合併。
> 修訂 v3.8（2026-12-29，Spec 第四輪；Amber 2026-12-29 裁決 S-08a＝A、S-08b＝A、S-11 照 Spec 寫法，以及 S-31a；清單見 `docs/specs/2026-12-25-contract-batch-followups.md` §6）：§4.4.2 補每次按下轉盤 renderer 恰好呼叫一次 `Math.random`、其他 renderer 程式不得呼叫（S-08a）；§2.7.3 補 `hunger-` 開頭但不屬 2.7.1～2.7.3 的項目一律視為非預期檔案、測試應失敗（S-08b，QA 待辦 Q-32）；§3.3.4 新增：A1 回傳狀態與 main 判斷 `locked` 的狀態為同一份（S-11，資安觀察 A）；§7.3 補清單標題「新增餐點」按鈕位於 `meal-list-panel` 之內（S-31a；Amber 原裁決為記入 v3.7 不升版，因本輪另有新規則需升版，一併記於 v3.8，v3.7 核准內容不動）；v3.5 狀態的 PR 編號更正。狀態：**定稿（Amber 2026-12-29 核准）**；已隨 PR #50 合併。
> 修訂 v3.9（2026-12-29，Spec 第五輪；Amber 2026-12-29 裁決 S-13＝B、S-14＝B、S-15＝A、S-16＝A、S-17＝A，清單見 `docs/specs/2026-12-25-contract-batch-followups.md` §7）：§2.7.3「非預期檔案」改寫，不再自我參照，直接列出正式檔名、舊檔格式、暫存檔格式三種已知名稱（S-16），前綴不分大小寫、已知名稱比對分大小寫（S-14），項目不分一般檔案或資料夾（S-15）；§2.6.1 補暫存檔只建立在 userData 根目錄，§2.7.3 新增「子目錄」條（S-13）；§2.7.4 同步「前綴不分大小寫」；§9.5 補共用 helper 自測的位置與執行方式，§0.3 補一條註明這是對 #10 目錄契約的擴充（S-17）；§10 #16、#17、#18、#21、#25 列補 §2.7（這五張的驗收測試已用 `appFiles()` 斷言殘留與非預期檔案）。狀態：**定稿（Amber 2026-12-29 核准）**；已隨 PR #54 合併。
> 修訂 v3.10（2026-12-29，Spec 第六輪；Amber 2026-12-29 裁決 S-18＝A，清單見 `docs/specs/2026-12-25-contract-batch-followups.md` §7.3）：§2.7.2 寫明舊檔的辨識格式（錨定完整比對、序號接受任意位數字，同 #24 規則步驟 1），並註明 2.5.1「`N` 從 2 起算」只約束 App 寫出，兩條規則本來就不同；§2.7.3「非預期檔案」(2) 改為引用 2.7.2 的辨識格式，消除「完整符合 2.5.1 的舊檔格式」的字面歧義。helper、測試、#24 都不改。狀態：**定稿（Amber 2026-12-29 核准）**。
> 修訂 v3.11（2026-12-30，Spec #12 合併後回填；Amber 2026-12-30 裁決 AC-19 水平捲軸歸屬，清單見 `docs/specs/2026-12-25-contract-batch-followups.md` §9）：§6.2.7 新增「沒有水平捲軸」的量測範圍：主畫面窄版（文件層級）的水平捲軸屬 #27；#12 AC-19 只量新增表單、#13 AC-13 只量轉盤與結果區，不量文件層級。#12、#13、#27 在 §10 都已引用 §6，§10 不變。其他 Issue 的同類措辭不在本條（Amber 2026-12-30 裁決 S-20：只做 #12、#13，不擴大，followups §9.3）。狀態：**定稿（Amber 2026-12-30 核准，含 §6.2.7）**。
> 修訂 v3.12（2027-01-02，PR #82（#37，已合併 `7498f82`）留下的「待 Spec 回填」；Amber 2027-01-02 指示補進契約，清單見 `docs/specs/2026-12-25-contract-batch-followups.md` §12）：§7.10 #37 一條補兩點：(1) 撞名提示按「帶我去看」關閉表單，焦點同樣到清單標題「新增餐點」；(2) 撞名「儲存時段」跳出不足彈窗時，焦點先留在彈窗、不被清單標題搶走，以「稍後再說」／Esc／✕ 關閉後才到清單標題「新增餐點」（與 #18 AC-19 同一落點）。§7.6 缺口 (a) 句補 (2) 的交叉引用。兩點都與已合併的實作一致（`src/renderer/App.tsx` 的 `refocusList` effect、`tests/unit/renderer-app-onboarding.test.ts`）。§10 不變（#37 已引用 §7.6、§7.10）。狀態：**定稿（Amber 2027-01-02 核准）**。
> 修訂 v3.13（2027-01-02，followups §12 待決第 4 項；Amber 2027-01-02 裁決「照現況寫進契約」）：§7.7「帶我去看」一條補：不是由引導開啟的新增表單，按「帶我去看」關閉後焦點回到開啟這張表單的按鈕（§7.1.3 通則）——從清單標題「新增餐點」開啟 → 清單標題「新增餐點」；從結果區或不足彈窗的「新增〇〇餐點」開啟 → 結果區的「新增〇〇餐點」（§7.6）；由引導第 3 步開啟的依 §7.10（v3.12）。寫法與已合併的實作一致（`src/renderer/meal-form.tsx` 關閉時還原開啟當下的焦點元素、`src/renderer/App.tsx` 的 `refocusResult` effect 與 `showExisting`）。§7.6 表單關閉焦點句補「帶我去看」的交叉引用。§10 #18 列補 §7.1.3。#18 補 AC-20，#37 補 AC-5、AC-6（v3.12 兩點的驗收條件）。狀態：**定稿（Amber 2027-01-02 核准）**。
> 用途：#11–#28 共用的資料格式、preload API、測試用環境變數、測試鉤子、視窗尺寸、DOM／無障礙定位與測試啟動方式。各 Issue 只寫「依本文件 §N」加上該 Issue 特有的內容。
> 依據：GitHub Issue #10–#28（規格唯一來源）、`docs/pm/prd.md` v0.8.1、`docs/pm/user-stories.md` v0.8.1、`docs/design/README.md`（含 §8）、`docs/specs/2026-12-21-spec-decisions.md`、`docs/security/`、main 已合併的 #10 程式（`src/main/index.ts`、`src/preload/index.ts`、`src/shared/test-overrides.ts`）、QA 在 `feat/11-*`～`feat/28-*` 各分支已 commit 的驗收測試（以下簡稱「QA 現行寫法」）。
> 裁決紀錄見契約批次的 decisions（A-01、A-02、DC-01～DC-09、S-02）。標「待 UI/UX 確認」的項目不在契約內，測試不得依賴。

---

## §0 適用範圍與優先序

- **0.1** 本文件適用 #11–#28 的實作（Engineer）與驗收測試（QA）。#10 已合併，其「測試目錄與驗收測試契約」「測試工具契約」（T-0、U-1～U-3、E-1～E-6、W-1～W-8、L-1～L-9、S-1～S-3）照舊有效；本文件只**擴充**它，與 #10 Issue 內文不同之處列在 §0.3。
- **0.2** 本文件與某張 Issue 內文對同一件事寫法不同時，Engineer 與 QA 都不自行挑一邊，回報主 agent 轉 Spec 修正。
- **0.3** 取代 #10 Issue 內文的條文：
  - #10「故障注入與環境模擬」的「寫入失敗：測試把資料檔設為唯讀」→ 改用 §4.3 的故障值（`meals-write`、`maplog-write`）；「紀錄舊檔刪除失敗、改名失敗」與改名保留失敗 → §4.3。
  - #10「故障注入與環境模擬」的「視窗尺寸：哪個 API 與參數代表外框，由 QA 與 Engineer 確認」→ §6 已確認。
  - #10「testOverrides 只保留 `maplog-delete-prev`、`maplog-rename`」→ §4.3 的完整清單（擴充，不改既有兩個值的行為）。
  - #10「測試目錄與驗收測試契約」只列 Issue 驗收測試、Engineer 單元測試、QA 整合測試三類 → 另加一類：QA 共用 helper 的自測放在 `tests/acceptance/unit/support-*.test.ts`（§9.5，v3.9）。這是擴充，不改既有三類的規則。

## §1 通用原則

- **1.1 誰改行為、誰改舊測試**：某張 Issue 的規格改變了**已存在**的驗收測試所斷言的行為（例：#18 取代 #12 AC-17 的暫定停用、#21 的引導會擋住全新 userData 啟動、§4.3 的新故障值），由**該 Issue 的 QA** 在該 Issue 的 feature branch 修改受影響的舊測試，並與該 Issue 的驗收測試一起 commit（在 `qa-ready` 之前）。該 Issue 的 Definition of Done 要列出被改的舊測試檔。Engineer 一律不修改 `tests/acceptance/`（#10 規則不變）。
- **1.1.1 `tests/acceptance/unit/test-overrides.test.ts` 的合併順序**（Amber 2026-12-25 裁決）：#19、#23、#25 都要改這個已合併的檔案（§4.3.1），依 **#19 → #23 → #25** 的順序合併。
  - 第一個改的 #19 把測試名稱「打包版本一律不覆寫且只認兩個已知故障值」改成中性名稱「打包版本一律不覆寫且只認已知故障值」，之後不再因新增值改名。
  - 後合併的分支（#23、#25）先 merge main 取得前一張的修改，再加上自己的值。
  - 打包案例（`isPackaged === true`）要把**當下全部已知故障值**放進 `HUNGER_TEST_FAULTS`，並斷言 `faults` 是空陣列（資安建議）。
- **1.2** 不可跳過、刪除或放寬測試來配合實作；測試與本文件不一致時回報主 agent。
- **1.3** 測試只能依賴本文件、各 Issue 內文與 #10 契約寫明的行為；本文件沒寫的內部結構（class 名稱、元件層級、狀態管理方式）不得當成斷言依據。
- **1.4** 「暫定」字樣的文案仍是暫定值，UI/UX 或 PM 改動時依 1.1 處理。

## §2 資料檔

### 2.1 共通

- **2.1.1** 三個正式檔都在 `app.getPath('userData')` 根目錄，檔名固定（#10 已定）：`hunger-meals.json`、`hunger-settings.json`、`hunger-map-log.json`。路徑一律由 main 組出，任何 IPC 都不接受路徑或檔名參數。
- **2.1.2** 編碼 UTF-8、無 BOM；內容為一個 JSON 物件。App 寫出時的縮排、鍵的順序不在契約內（測試不比對 App 寫出的位元組格式，只比對解析後的內容，或比對「有沒有變」）。
- **2.1.3** 三個檔案的頂層都有版本鍵 `"version": 1`（與 #23 已定的 `hunger-map-log.json` 一致；選定理由見 decisions S-02）。`version` 不是 1 一律視為不符 schema。
- **2.1.4** 不符 schema 的判斷是**整份**：任一欄位缺少、型別不對、出現本文件沒列的鍵、任一筆不合規，就整份不合規（#25「任一筆不合規即整份視為損毀」，裁決 Q15）。
- **2.1.5** 時間字串格式（`createdAt`、紀錄 `time` 共用）：
  - App **寫出**：`YYYY-MM-DDTHH:mm:ss±HH:mm`，本機時間、含本機時區位移，秒為整數、不帶小數，不使用 `Z`（UTC+0 寫成 `+00:00`）。
  - App **讀取驗證**接受：符合 `^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?[+-]\d{2}:\d{2}$` 且 `Date.parse()` 不是 `NaN`。（QA 現行寫法 `map-log.spec.ts:177` 的 `LOG_TIME_RE` 接受任意位數小數；App 寫出不帶小數，兩者相容。）

### 2.2 `hunger-meals.json`（#12 建立）

```json
{
  "version": 1,
  "meals": [
    { "id": "m-0001", "name": "牛肉麵", "periods": ["lunch", "dinner"], "createdAt": "2026-12-25T12:00:00+08:00" }
  ]
}
```

- **2.2.1** 頂層鍵只有 `version`、`meals`；`meals` 是陣列（可為空陣列＝空餐點庫）。
- **2.2.2** 每筆只有四個鍵：
  - `id`：字串，符合 `^[A-Za-z0-9_-]{1,64}$`，檔內唯一。App 新增時以 `crypto.randomUUID()` 產生；測試種子可用任何符合格式的字串（例如 `m-0001`）。測試只能把 id 當不透明字串。
  - `name`：已 trim 的名稱，必須通過 #12 的名稱規則（非空、≤ 8 個 grapheme、UTF-16 長度 ≤ 64），且全檔依 `nameKey` 不重複。
  - `periods`：時段 id（§3.2）的非空陣列，不重複；順序不限，App 寫出時依 §3.2 的固定順序。
  - `createdAt`：§2.1.5 格式的建立時間；之後改名、改時段都不變（C6）。
- **2.2.3 排序鍵＝陣列順序**：`meals` 陣列順序就是建立順序。新增一律接在陣列尾端；編輯、儲存時段不移動位置；刪除只移除該筆。清單與轉盤扇區都依陣列順序（#12「依建立時間先後」、#13 扇區順序），**不依 `createdAt` 重新排序**（電腦時鐘被調動也不影響；理由見 decisions S-03）。`createdAt` 只供記錄與驗證。
- **2.2.4** 讀取時不修正、不略過壞掉的筆數；不合規就整份進入「讀取失敗」狀態（#12、#25）。

### 2.3 `hunger-settings.json`（#21 建立）

```json
{ "version": 1, "onboardingCompleted": true }
```

- **2.3.1** 頂層鍵只有 `version`、`onboardingCompleted`（布林）。
- **2.3.2** 「損毀」＝非 JSON、不是物件（含 `[]`、`null`）、或不符 2.3.1。讀檔錯誤碼 `ENOENT`＝不存在。兩者都視為「引導未完成」，但**其他讀檔錯誤**（例如同名資料夾）也視為「引導未完成」且不得影響餐點庫的判斷（#21 規則）。
- **2.3.3** 寫入時機（皆以 §2.6 原子寫入整份覆寫，即使原檔損毀也直接覆寫成合法內容）：
  - 按「略過引導」、Esc、「開始新增餐點」→ 寫 `{ "version": 1, "onboardingCompleted": true }`（#21）。
  - 讀取失敗畫面「保留舊檔並重新開始」成功 → 寫 `{ "version": 1, "onboardingCompleted": false }`（#25「引導狀態重設為未完成」）。
  - 「找不到餐點資料」的「重新開始」→ **不寫設定檔**（維持已完成，#26）。
  - 從頁首「操作引導」重看並結束 → 已是完成狀態時不必重寫；若原檔損毀則寫入合法內容。
- **2.3.4** 餐點庫處於讀取失敗狀態（含「找不到餐點資料」）時不寫設定檔（#21、#25）。

### 2.4 `hunger-map-log.json`（#23 建立）

```json
{ "version": 1, "records": [ { "time": "2026-12-25T12:34:56+08:00", "period": "lunch", "name": "牛肉麵" } ] }
```

- **2.4.1** 結構沿用 #23「檔案結構（測試契約）」：頂層只有 `version`、`records`；每筆只有 `time`（§2.1.5）、`period`（§3.2）、`name`（通過 #12 名稱規則的字串）。
- **2.4.2** `records` 依寫入先後排列；超過 10 筆**不算損毀**，下次寫入只保留最後 10 筆（#23、SEC-D #5）。
- **2.4.3** 不符 2.4.1 即視為損毀（#24）。

### 2.5 改名保留的舊檔

- **2.5.1** 沿用 #10、#24、#25：`hunger-map-log.corrupt-YYYYMMDD-HHmmss(-N).json`（只留最新 1 份）、`hunger-meals.corrupt-YYYYMMDD-HHmmss(-N).json`（永不自動刪除）；時間為本機時間；`N` 從 2 起算。
- **2.5.2** 同名位置是**資料夾**（讀檔錯誤不是 `ENOENT`）時，比照損毀檔把整個資料夾改名保留（QA 現行寫法 `map-log-backup.spec.ts:1059`）。#24 步驟 1 只找「一般檔案」，所以資料夾形式的紀錄舊檔不會在下次損毀時被自動刪除（異常情境，接受）。

### 2.6 原子寫入與暫存檔命名

- **2.6.1** 寫入程序沿用 #12：同目錄寫暫存檔 → fsync → rename 取代正式檔；rename 失敗時刪除暫存檔、保留原檔、回報失敗。暫存檔只建立在正式檔所在的 userData 根目錄（2.1.1），不建立在子目錄（v3.9，S-13）。
- **2.6.2** 暫存檔名固定為：`<正式檔名>.<程序 pid>-<8 個小寫十六進位亂數>.tmp`，例：`hunger-meals.json.12345-9f3a0c1d.tmp`。正規表示式：`^hunger-(meals|settings|map-log)\.json\.\d+-[0-9a-f]{8}\.tmp$`。
- **2.6.3** 不論成功或失敗，寫入程序結束後同一目錄不得殘留符合 2.6.2 的檔案。

### 2.7 測試如何辨識 App 的檔案（取代各測試檔自行猜測的 `strayTempEntries`）

- **2.7.1 正式檔**：2.1.1 的三個檔名。
- **2.7.2 舊檔**：2.5.1 的兩種格式（錨定完整比對）。辨識格式（v3.10，Amber 2026-12-29 裁決 S-18＝A）：`^hunger-(map-log|meals)\.corrupt-\d{8}-\d{6}(-\d+)?\.json$`，序號接受任意位數字（紀錄舊檔的部分與 #24 規則步驟 1 `isMapLogBackup` 的錨定格式相同）。2.5.1 的「`N` 從 2 起算」只約束 App 寫出的檔名；辨識時不檢查序號是否 ≥ 2，也不檢查日期時間是否合法。寫出與辨識兩條規則本來就不同。
- **2.7.3 暫存檔殘留**：userData 根目錄中符合 2.6.2 正規表示式的項目。
  - **非預期檔案**（v3.8，Amber 2026-12-29 裁決 S-08b；v3.9 改寫，S-14～S-16）：userData 根目錄中名稱以 `hunger-` 開頭（前綴不分大小寫）的項目（不分一般檔案或資料夾），只要名稱不是下列三種之一，一律視為非預期檔案：(1) 與 2.1.1 的三個正式檔名之一完全相同；(2) 符合 2.7.2 的舊檔辨識格式；(3) 完整符合 2.6.2 的暫存檔正規表示式。(1)～(3) 的比對都分大小寫；名稱符合 (1)～(3) 的資料夾（例如 2.5.2 改名保留的資料夾）歸入該類，不算非預期。測試檢查 App 檔案（暫存檔殘留、檔案清單）時，出現非預期檔案即應失敗。用意：App 的暫存檔若未照 2.6.2 命名（含大小寫寫錯）又沒清掉，測試要失敗，不能因正規表示式比對不到而默默通過。
  - **子目錄**（v3.9，S-13）：App 不在 userData 的子目錄建立任何以 `hunger-` 開頭（前綴不分大小寫）的項目，也不建立符合 2.6.2 的檔案（2.6.1 的暫存檔只建立在根目錄）。測試可以遞迴檢查子目錄；要略過哪些 Chromium 目錄（2.7.4）由測試自己決定，不在契約內。
- **2.7.4** userData 中其他項目（Chromium 的 `Cache`、`Local Storage`、`Preferences` 等）不屬於 App 資料，測試不得把它們當成 App 的殘留或變更。檢查「App 沒有新增或修改檔案」時，只比對 2.7.1～2.7.3 涵蓋的名稱，以及任何以 `hunger-` 開頭（前綴不分大小寫）的項目。

## §3 preload API：`window.hunger`

### 3.1 通則

- **3.1.1** preload 以 `contextBridge.exposeInMainWorld('hunger', Object.freeze({...}))` 暴露**下表全部且只有下表**的方法（#10 資安基線：不暴露 `ipcRenderer` 或通用 `invoke`）。要新增方法須先回報主 agent 轉 Spec 修改本表。每個方法背後的 IPC 一律是 `ipcRenderer.invoke` 對 `ipcMain.handle`（§5.11，v3.6）。
- **3.1.2** 每個方法都回傳 `Promise`，**不以 reject 表示業務失敗**：成功 resolve `{ ok: true, ... }`；失敗 resolve `{ ok: false, error: <錯誤代碼> }`。錯誤代碼只有：`'invalid-input'`（參數型別或規則不合）、`'duplicate-name'`、`'not-found'`（id 不存在）、`'write-failed'`、`'locked'`（目前狀態不允許這個動作：讀取失敗狀態下呼叫寫入類或 `retryMapLog()`，或讀取成功狀態下呼叫復原類，見 §3.1.4）、`'open-failed'`（`shell.openExternal` 回報失敗）。不回傳 `error.message`、錯誤碼字串（`EPERM` 等）或路徑。參數個數或型別不對時同樣 resolve `{ ok: false, error: 'invalid-input' }`，不得 throw。**多個錯誤條件同時成立時，`locked` 最優先**（v3.6，Amber 2026-12-28 裁決 P-01）：寫入類（W）、復原類（R）與 `retryMapLog()` 的請求進入 main 時，**先**檢查目前狀態（§3.1.4），狀態不允許就直接回傳 `{ ok: false, error: 'locked' }`，不解析參數、不查 id、不做名稱比對；所以讀取失敗狀態下以不合法參數或不存在的 id 呼叫寫入類方法，也一律回傳 `locked`。狀態允許時才做參數檢查（`invalid-input`）與其他判斷；`invalid-input`、`not-found`、`duplicate-name` 之間的順序依各 Issue。**優先序只決定回傳哪個代碼**：§3.1.4 的副作用限制（不寫任何檔案、不呼叫 `shell.openExternal`、不寫剪貼簿）是獨立的禁令，不論最後回傳哪個代碼都成立。
- **3.1.3** 回傳的餐點物件形狀與 §2.2.2 相同（`{ id, name, periods, createdAt }`）。
- **3.1.4** 「寫入類」方法（表中標 W）在餐點庫讀取失敗狀態（含「找不到餐點資料」）一律回傳 `{ ok: false, error: 'locked' }`，不寫任何檔案、不呼叫 `shell.openExternal`、不寫剪貼簿（#12、#25、SEC-C #2）。「復原類」（標 R：`retryLoad()`、`resetMeals()`）只在讀取失敗狀態（含「找不到餐點資料」）有效；在讀取成功狀態被呼叫一律回傳 `{ ok: false, error: 'locked' }`，不改名、不建新檔、不寫任何檔（Amber 2026-12-25 裁決；#25 AC-20、#26 AC-16）。另外，C3 `retryMapLog()` 在讀取失敗狀態（含「找不到餐點資料」）被呼叫時回傳 `{ ok: false, error: 'locked' }`，不動任何檔案（不刪、不改名、不建紀錄檔；SEC-C #2「錯誤畫面期間拒絕所有寫入」，#24「餐點庫讀取失敗時不處理紀錄檔」）。
  - **驗收寫法**（v3.5，#25 AC-4、#26 AC-5，依 QA 現行寫法）：(1) §3.3 表 B1–B7 各以合法參數呼叫一次，斷言回傳 `{ ok: false, error: 'locked' }`，並以替換 `shell.openExternal`（§5.1）與 `clipboard.writeText` 的記錄器確認都沒有被呼叫；(2) 另以 §3.3.2 的名稱規則列舉 `window.hunger` 中的寫入類方法、以多種參數形狀呼叫，斷言資料目錄（§2.7.4 涵蓋的名稱）沒有新增或修改，並沿用 (1) 的兩個記錄器斷言 `shell.openExternal`、`clipboard.writeText` 都沒有被呼叫（v3.6，資安觀察 B；QA 待辦 followups Q-30），不斷言回傳值；(3) `retryMapLog()` 名稱不屬寫入類，另外直接呼叫並斷言 `locked`。`retryLoad()`、`resetMeals()` 在讀取失敗狀態是合法動作，不在 (1)(2) 內。記錄器能否攔到呼叫，取決於 §5.1、§5.2 的「呼叫當下取用」。
- **3.1.5** main 不主動推送任何資料變更給 renderer（不提供 `onXxx` 訂閱類 API）；renderer 只依自己呼叫的回應更新畫面。（測試鉤子 §5.3 依賴這條。）

### 3.2 時段 id

| id | 顯示 | 固定順序 |
|---|---|---|
| `breakfast` | 早餐 | 1 |
| `lunch` | 午餐 | 2 |
| `dinner` | 晚餐 | 3 |
| `latenight` | 宵夜 | 4 |

「列出多個時段」的文字（例如「原本：午餐、晚餐」、刪除失敗「仍在午餐與宵夜」）一律依此順序。刪除失敗內文「仍在…」的連接詞（U-11，#19）：兩個「A與B」、三個「A、B與C」、四個「早餐、午餐、晚餐與宵夜」，寬版與窄版都適用；編輯表單「原本：…」維持只用「、」。

### 3.3 方法清單

| # | 方法 | 回傳（`ok: true` 時的內容） | 類別 | 建立於 |
|---|---|---|---|---|
| A1 | `getInitialState()` | `{ ok: true, meals: { status: 'ok', meals: Meal[] } \| { status: 'missing' } \| { status: 'unreadable' }, onboardingCompleted: boolean, mapLogPaused: boolean }` | 讀 | #12（`onboardingCompleted` #21、`mapLogPaused` #24 補欄位） |
| A2 | `getMealsFilePath()` | `{ ok: true, path: string }`（main 以 `path.join(app.getPath('userData'), 'hunger-meals.json')` 組出） | 讀 | #25 |
| A3 | `getResetPreview()` | `{ ok: true, backupFileName: string, directory: string }` | 讀 | #25 |
| B1 | `addMeal(name: string, periods: Period[])` | `{ ok: true, meal: Meal }` | W | #12 |
| B2 | `editMeal(id: string, name: string, periods: Period[])` | `{ ok: true, meal: Meal }` | W | #16 |
| B3 | `updateMealPeriods(id: string, periods: Period[])` | `{ ok: true, meal: Meal }`（只改時段；第 3 個以後的參數一律忽略，名稱不變，SEC-D #10） | W | #18 |
| B4 | `deleteMeal(id: string)` | `{ ok: true }` | W | #17 |
| B5 | `completeOnboarding()` | `{ ok: true }`（寫 §2.3.3 的已完成） | W | #21 |
| B6 | `openMaps(id: string, period: Period)` | `{ ok: true }`；開地圖失敗 `{ ok: false, error: 'open-failed' }`；紀錄寫入失敗不影響回傳（#23 Q21） | W | #22（寫紀錄 #23） |
| B7 | `copyMealName(id: string)` | `{ ok: true }`（main 以 `clipboard.writeText` 寫入名稱純文字） | W | #22 |
| C1 | `retryLoad()` | 同 A1 的 `meals` 結果；讀取成功狀態：`{ ok: false, error: 'locked' }` | R | #25 |
| C2 | `resetMeals()` | `{ ok: true }`；改名失敗 `{ ok: false, error: 'write-failed' }`；讀取成功狀態：`{ ok: false, error: 'locked' }` | R | #25（#26 同一方法，依當下狀態走不改名流程） |
| C3 | `retryMapLog()` | `{ ok: true, paused: boolean }`；讀取失敗狀態：`{ ok: false, error: 'locked' }` | 讀取成功狀態才可用 | #24 |

- **3.3.1** QA 現行寫法對方法名稱的假設（`addMeal`、`editMeal`、`deleteMeal`、`updateMealPeriods`、`openMaps` 及其位置參數）全部保留。
- **3.3.2** 名稱規則（相容 QA 現行寫法）：寫入類方法名稱以 `add|edit|update|delete|complete|open|copy` 開頭；復原類（R）為 `retryLoad`、`resetMeals`；`retryMapLog` 不是復原類，狀態規則見表 C3 與 §3.1.4；讀取類以 `get` 開頭。方法名稱不得含 `clipboard|external|readText|writeText|ipc|invoke|shell|openUrl|openLink|navigate`（`open-maps.spec.ts:1219` 的禁用字樣）。
- **3.3.3** `getResetPreview()` 在確認對話框開啟時呼叫；main 記住這次預覽的時間戳記。`resetMeals()` 確認時以同一個時間戳記重新跑 `backupFileName`（`exists` 檢查當下檔案），名稱仍可用就用預覽的名稱，被占用就得到加序號的名稱（#25）。
- **3.3.4 A1 與 `locked` 同一份狀態**（v3.8，Amber 2026-12-29 同意 S-11；資安觀察 A，`docs/security/2026-12-28-pr-spec-decisions-p01-p10.md`）：`getInitialState()` 回傳的 `meals.status`，就是 main 判斷 `locked`（§3.1.4）所用的同一份狀態。實作若在呼叫時重讀磁碟、而結果不是 `ok`，main 同步轉入讀取失敗狀態，之後的寫入類與 `retryMapLog()` 一律回傳 `locked`。契約不規定 main 要快取狀態或在呼叫時重讀，只要求 renderer 看到的狀態與 main 判斷 `locked` 的狀態一致。

## §4 測試用環境變數與故障注入

### 4.1 共通（#10 D3 不變）

- **4.1.1** 只在未打包（`app.isPackaged === false`）時生效；判斷集中在 `testOverrides(isPackaged, env)`。打包版本一律 `userDataDir: null`、`faults: []`，不可有任何路徑讓它生效。每張新增故障值的 Issue，PR 都要由資安檢查員複查這一點。
- **4.1.2** `HUNGER_TEST_USER_DATA_DIR`：啟動時讀一次（必須在 app ready 前 `setPath`），之後不再讀。

### 4.2 故障值「每次執行重新取值」

- **4.2.1** main 在**每次**執行可被注入故障的動作當下，重新呼叫 `testOverrides(app.isPackaged, process.env).faults` 判斷；**不可**在啟動時快取 faults。
- **4.2.2** 因此測試可以在 App 執行中以 `electronApp.evaluate(() => { process.env.HUNGER_TEST_FAULTS = 'meals-write' })` 加上故障、以 `delete process.env.HUNGER_TEST_FAULTS` 解除障礙（QA 現行寫法 `map-log-backup.spec.ts:334` 的 `liftFaults`）。「準備資料時沒有故障、之後才製造失敗」不需要重啟 App。
- **4.2.3** 故障只讓「該步驟」回報失敗，不改變任何檔案內容；暫存檔仍依 §2.6.3 清乾淨。

### 4.3 故障值完整清單

| 值 | 作用點 | 模擬的情境 | 首次使用 | 狀態 |
|---|---|---|---|---|
| `maplog-delete-prev` | #24 步驟 2 刪除前一份紀錄舊檔 | 刪除失敗（P4） | #24 | 既有（#10） |
| `maplog-rename` | #24 步驟 4 把損毀紀錄檔改名 | 改名失敗（P7） | #24 | 既有（#10） |
| `meals-write` | `hunger-meals.json` 的每次原子寫入（新增、編輯、儲存時段、刪除、重新開始建立空白餐點庫） | 寫完暫存檔後 rename 失敗：刪暫存檔、原檔不變、回報 `write-failed` | #19（#20 沿用） | **新增** |
| `maplog-write` | `hunger-map-log.json` 的每次紀錄寫入 | 同上，回報給 main 的紀錄流程（不影響開地圖的回傳） | #23 | **新增** |
| `meals-rename` | #25「保留舊檔並重新開始」把損毀餐點庫改名 | 改名失敗：停止，不建空白餐點庫、不重設引導 | #25 | **新增** |

- **4.3.1** 新值由「首次使用」欄的 Issue 加進 `src/shared/test-overrides.ts` 的已知值清單；依 §1.1，該 Issue 的 QA 要同步更新 `tests/acceptance/unit/test-overrides.test.ts`（合併順序、改名與打包案例的寫法見 §1.1.1），並在 `.env.example` 的註解補上新值。
- **4.3.2** 測試製造「寫入失敗」「改名失敗」一律用本表的故障值，不再用唯讀屬性、目錄權限或另一程序持檔鎖（理由：windows-latest 上未實測、平台行為不一致；見 decisions S-09）。手動平台驗證仍可用唯讀屬性。

### 4.4 轉盤亂數（Amber 2026-12-25 裁決 A-01＝B）

- **4.4.1** 不新增環境變數，打包版本沒有任何額外程式路徑。
- **4.4.2** renderer 在**按下轉盤的當下**以全域 `Math.random` 取亂數並傳給 `pickIndex(n, random)`；不可在載入時把 `Math.random` 存成區域變數，也不可改用 `crypto.getRandomValues` 或其他亂數來源（比照 §5.1 的「呼叫當下取用」）。**每次按下轉盤，renderer 恰好呼叫一次 `Math.random`，作為 `pickIndex` 的參數；轉盤動畫與其他 renderer 程式不得呼叫 `Math.random`**（v3.8，Amber 2026-12-29 裁決 S-08a；4.4.3 的測試替換只生效一次，別處的呼叫會用掉指定值）。
- **4.4.3** 測試要指定結果時，以 `page.evaluate` 在按下轉盤前暫時替換 `Math.random`（例：要第 k 個（0 起算、依 §2.2.3 順序）就回傳 `(k + 0.5) / n`），轉完後還原。不需要特定結果的測試照常使用真實亂數。

## §5 測試鉤子與 main／renderer 行為約束

- **5.1 `shell.openExternal`**（#10 W-8、#22）：main 必須在呼叫當下經由 `shell` 模組物件呼叫 `shell.openExternal`，不可在載入時解構或存成區域變數；測試以 `electronApp.evaluate(({ shell }) => { shell.openExternal = ... })` 替換。
- **5.2 剪貼簿**（#22）：`copyMealName` 在 main 以 `clipboard.writeText` 寫入；測試以 `electronApp.evaluate(({ clipboard }) => clipboard.readText())` 讀。renderer 不得能讀剪貼簿（`navigator.clipboard.readText()` 必須失敗或讀不到）。比照 5.1（v3.5）：main 必須在呼叫當下經由 `clipboard` 模組物件呼叫 `clipboard.writeText`，不可在載入時解構或存成區域變數；測試可以 `electronApp.evaluate(({ clipboard }) => { clipboard.writeText = ... })` 替換成記錄器（#25 AC-4、#26 AC-5 的「不寫剪貼簿」斷言依賴這條；若實作先解構，記錄器攔不到呼叫，斷言會誤判通過）。
- **5.3 過期結果卡**（#22 AC-13）：依 §3.1.5，main 不推送變更。測試在 renderer 直接呼叫 `window.hunger.deleteMeal(id)` 刪掉作為結果的餐點後，畫面上的結果卡不會更新，之後點擊結果卡即可重現「main 依 id 查不到」。不需要額外的測試專用程式。
- **5.4 亂數**：見 §4.4。
- **5.5 時鐘**（#10 契約不變）：renderer 的時間判斷以 `Date` 取得（`page.clock` 可控制）；main 的時間不受 `page.clock` 控制。轉盤動畫不得依賴 `Date.now()` 推進（以 CSS transition／Web Animations／`requestAnimationFrame` 的時間戳記實作），以免 `page.clock.setFixedTime` 讓動畫卡住（#23 現行寫法用減少動畫避開，這條保證一般動畫也不會卡）。
- **5.6 頁面縮放**：測試可用 `webContents.setZoomFactor()` 改變縮放（#28 現行寫法用 1.3／1.6／2.0 造出「目標不在可視範圍」）；App 不得在執行中重設 zoom factor 或鎖定縮放。
- **5.7 減少動畫與深色模式**（#10 不變）：`page.emulateMedia({ reducedMotion })`、`page.emulateMedia({ colorScheme: 'dark' })`；renderer 以 CSS 媒體查詢／`matchMedia` 偵測。
- **5.8 離線**（#10 不變）：`session.defaultSession.enableNetworkEmulation({ offline: true })`。
- **5.9 淺色外觀**（#28）：main 設 `nativeTheme.themeSource = 'light'`；BrowserWindow 的 `backgroundColor` 設 `#FFF7ED`（`getBackgroundColor()` 讀回 `#RRGGBB` 格式，測試以不分大小寫比對 `#FFF7ED`；官方說明只寫 Hex 格式、未寫大小寫）；`body` 有效背景 `#FFF7ED`；CSS 不寫 `prefers-color-scheme: dark` 樣式。
- **5.10 stdout／stderr**（#23 AC-16）：main 不輸出餐點名稱與紀錄內容，含編碼後的名稱（`encodeURIComponent` 結果）與 Google Maps 網址（SEC-A #6）。
- **5.11 IPC 機制與「沒有 IPC 呼叫」的觀察**（v3.6，Amber 2026-12-28 裁決 P-02）：
  - preload 呼叫 main 一律用 `ipcRenderer.invoke`（不用 `send`、`sendSync`、`postMessage`）；main 一律用 `ipcMain.handle` 註冊（不用 `ipcMain.on`、`ipcMain.once`）。§3.1.5 已規定 main 不主動推送，所以也沒有 `webContents.send`。IPC 通道名稱不在契約內，測試不得依賴。
  - 理由：#21 AC-15、#28 AC-11 斷言「重新定位不觸發 IPC」，測試包裝 Electron 內部的 `ipcMain._invokeHandlers` 觀察每一次 invoke；全部 IPC 都經 `handle`，監看才不會漏算（若實作改用 `ipcMain.on`，監看會看不到而誤判通過）。內部結構不在時監看明確失敗（throw），不會默默通過。
  - 監看 helper `installIpcMonitor` 由 QA 放在共用 `support/hunger-app.ts`（§9.5），各測試檔不再自行複製。
  - 產品端不提供測試專用的 IPC 計數鉤子或程式路徑（打包版不多出測試用程式，同 §4.1.1 的方向）。

## §6 視窗尺寸

### 6.1 查證結果（Electron 45.8.2）

- `BrowserWindow.setSize(w, h)`／`getSize()`：整個視窗（外框，含 Windows 標題列與框線）；`setSize` 低於最小尺寸限制時會停在最小尺寸。`setContentSize(w, h)`／`getContentSize()`：內容區（網頁）。來源：`node_modules/electron/electron.d.ts`（由官方 API 文件產生）BaseWindow 的 `setSize`、`setContentSize`、`getContentSize` 說明。
- `useContentSize`（預設 `false`）：為 `true` 時 `width`／`height` 當作內容區尺寸。來源：同上 `BaseWindowConstructorOptions.useContentSize`。
- `minWidth`／`minHeight` 套用在外框還是內容區，取決於 `useContentSize`：`useContentSize` 為 `false` 時以 `SetSizeConstraints` 限制外框，為 `true` 時以 `SetContentSizeConstraints` 限制內容區。來源：Electron 原始碼 `shell/browser/native_window.cc`（tag v45.8.2）`NativeWindow::InitFromOptions`。

### 6.2 規則

- **6.2.1** 主視窗維持 `useContentSize: false`（預設）。初始尺寸 `width: 1280, height: 800` 是**外框**（main 已實作；設計稿 01–28 的 1280×800 Frame 含 32px 標題列，`docs/design/README.md` §8.1、§8.3）。
- **6.2.2** 最小尺寸以 `minWidth: 480, minHeight: 600` 設定，依 6.1 即限制外框（#27、PRD §7 v0.8.1 補註）。
- **6.2.3** 版面斷點與寬度公式中的 **W ＝ `window.innerWidth`**（CSS px，等同 CSS media query 的寬度，含垂直捲軸）。以 W 算出的寬度（內容欄 `min(W − 32, 640)`、對話框 `min(桌面寬, W − 32)`、說明卡寬）實作可用 W 或扣掉垂直捲軸後的 `document.documentElement.clientWidth`；測試兩種都接受，誤差 ≤ 2px（QA 現行寫法）。高度公式用實際內容區高 `window.innerHeight`。
- **6.2.4** 測試設定尺寸的手段與讀回方式：

| 測試裡寫的尺寸 | 意義 | 設定 | 讀回驗證 | 使用處 |
|---|---|---|---|---|
| 外框 480×600（最小尺寸、窄版） | 外框 | `setSize(480, 600)` | `getSize()` 等於 `[480, 600]` | #12 AC-19、#14 AC-9、#16 AC-14、#17 AC-8、#18 AC-14、#19 AC-6、#25、#26、#27、#28 AC-9 與其餘 #28 窄版測試 |
| 400×500（比最小更小） | 外框 | `setSize(400, 500)` | `getSize()` 等於 `[480, 600]` | #27 AC-1 |
| 1280×800（寬版） | 內容區 | `setContentSize(1280, 800)` | `innerWidth × innerHeight` 等於 1280×800 | #13–#28 的寬版測試 |
| 1024×720（中寬、結果區精簡版） | 內容區 | `setContentSize(1024, 720)` | 同上 | #13 AC-13、#14 AC-8、#15 AC-4、#20 AC-11、#27 AC-3 |
| 內容寬 959／960／1179／1180 | 內容區 | `setContentSize(w, h)` | `innerWidth` 等於 w | #27 AC-2、AC-3 |

- **6.2.5** 「外框 480×600 的內容區約 480×568」只是約略值；窄版轉盤直徑等期望值一律以**實際量到的** `innerWidth × innerHeight` 代入公式（Windows 縮放比例會影響標題列高度；QA 現行寫法 `window.spec.ts` 即如此）。#27 AC-5 的 `narrowWheelDiameter(480, 568, …)` 是純函式驗算，不受影響。
- **6.2.6 對話框窄版判定**：W < 640 時對話框使用窄版樣式（內距 20、標題 20px），這是 #12「對話框共用窄版規則」的「寬度 < 640」，W 依 §6.2.3。之所以用 W 而不用對話框本身的寬度，是因為新增表單的桌面寬就是 600（< 640），以對話框寬判斷會讓桌面也變成窄版。**依當下的 W 判定**，視窗尺寸改變時即時切換。凡是「窄版文字不同」的規則（#19 寫入失敗的窄版內文，Amber 2026-12-25 裁決 DC-05＝B）都用這個判定，不另立斷點。注意它和主畫面版面的斷點（`layoutMode`，W < 960，#27）不同：640 ≤ W < 960 時主畫面是上下排，對話框仍用寬版樣式與寬版文字。
- **6.2.7 「沒有水平捲軸」的量測範圍**（v3.11，Amber 2026-12-30 裁決）：
  - **主畫面**（頁首、時段分頁、「操作引導」、轉盤、結果區、清單）在窄版與中寬尺寸是否出現水平捲軸，以**文件層級**（`document.documentElement`、`body` 的 `scrollWidth` 對 `clientWidth`）判定，屬 **#27**（#27 AC-3、AC-10）。#27 實作前，窄版主畫面的文件層級水平捲軸是已知現象（例：內容寬 480 時頁首的時段分頁與「操作引導」超出右緣），不算 #12、#13 的缺陷。
  - **#12 AC-19**（「只出現垂直捲軸」）只量**新增表單**：`role="dialog"`、名稱「新增餐點」的對話框及其子孫。
  - **#13 AC-13**（「頁面沒有水平捲軸」）只量**轉盤與結果區**：§7.4 的轉盤根元素與 §7.5 的 `result-area`，各含其子孫。
  - 上面兩條「只量區塊」的判定：區塊與其子孫都沒有水平溢位（`clientWidth > 0` 的元素 `scrollWidth ≤ clientWidth + 1`），而且區塊沒有超出視窗左右緣（左緣 ≥ 0、右緣不大於視窗內容寬；內容寬取 `innerWidth` 或 `documentElement.clientWidth`，同 §6.2.3 兩者都接受）。#12 現行 `add-meal.spec.ts` 的 `horizontalOverflow(dialog)` 加上對話框右緣 ≤ `innerWidth` 的斷言已符合本條。測試**不得**再以文件層級判定這兩條 AC。

## §7 DOM 與無障礙定位契約

### 7.1 通則

- **7.1.1** 圖示一律是 `aria-hidden="true"` 的 SVG（Lucide），不計入可及名稱。按鈕的可及名稱＝可見文字（不含圖示）；圖示按鈕以 `aria-label` 命名。下表的「名稱」即 `getByRole(..., { name, exact: true })` 可用的字串；QA 現行寫法中容許前置「＋」「✓」的正規表示式仍然成立。
- **7.1.2** 停用的按鈕、分頁、核取方塊一律用原生 `disabled` 屬性（不可只用 `aria-disabled`）；停用原因以 `aria-describedby` 指向原因文字元素（設計 §4.10）。
- **7.1.3** 對話框：`role="dialog"`、`aria-modal="true"`，可及名稱＝標題文字（`aria-labelledby` 指向標題）；右上 ✕ 為 `aria-label="關閉"` 的按鈕；Esc 等同取消（或「稍後再說」「略過引導」）。開啟時焦點限制在框內、背景加 `inert`；關閉後焦點回到觸發的元素（設計 §4.10）。測試在對話框或引導顯示期間讀背景時，用 CSS 選擇器（例如 `[role="tab"]`），不用 `getByRole`（QA 現行寫法）。
- **7.1.4** 欄位錯誤時，該欄位（名稱 textbox，或時段群組 `role="group"`）設 `aria-invalid="true"`，沒有錯誤時不設或設 `"false"`；外觀紅框同時存在（設計 §3.1）。
- **7.1.5** 錯誤訊息容器 `role="alert"` 只在有錯誤時才出現在 DOM（不留空的常駐 alert）。
- **7.1.6** 所有使用者輸入的文字（餐點名稱）以文字節點呈現（#10 名稱渲染規則）。
- **7.1.7** 輔助定位用的 `data-testid` 只限 §7.14 列出的值（Playwright `getByTestId` 預設屬性即 `data-testid`，來源：`node_modules/playwright-core/types/types.d.ts` 的 `getByTestId` 說明；本專案 `playwright.config.ts` 沒有改 `testIdAttribute`）。`toBeDisabled` 會把 `aria-disabled` 也算停用（同來源 `toBeDisabled` 說明），所以 7.1.2 要求原生 `disabled` 時，需要嚴格區分的測試應另斷言 `disabled` 屬性。

### 7.2 頁首與時段分頁（#11）

- 分頁容器 `role="tablist"`、`aria-label="時段"`；四個分頁 `<button role="tab">`，依 §3.2 順序，可見文字以時段名開頭、後接計數徽章。
- 選中的分頁 `aria-selected="true"`，其餘 `"false"`；選中底色 `#C2410C`。測試以 `aria-selected` 判斷選中，並保留底色斷言（followups Q-13，`feat/11-period-preselect` 293493b）。
- 鍵盤：roving tabindex（選中者 `tabindex="0"`、其餘 `-1`）；←／→ 只移動焦點，Enter／Space 才選取（#11「方向鍵移動，Enter／Space 選取」）。到頭循環（U-02）：焦點在「宵夜」按 → 移到「早餐」、在「早餐」按 ← 移到「宵夜」，選中的分頁不變；不要求 Home／End。
- 徽章：分頁內帶 `data-testid="period-badge"` 的元素，文字只有數字；數量 < 3 時錯誤樣式並含一個 SVG 圖示。
  - **帶 `data-testid` 的元素本身就是徽章**（v3.5）：數量 < 3 時，底色 `#FEF2F2`（`color-error-bg`）與文字色 `#B91C1C` 套在這個元素上（測試對它取 `getComputedStyle` 的 `backgroundColor`、`color`），SVG 圖示是它的子孫節點（以 `querySelectorAll('svg')` 計數）。不可把 testid 放在外層容器、底色畫在內層，或把 SVG 放在這個元素之外。元素的 `textContent` 去頭尾空白後只有數字，所以 SVG 內不得有文字節點（`<title>` 等）。數量 ≥ 3 時的一般樣式依設計稿 01，不在本條。
- 「操作引導」：頁首 `<button>`，名稱「操作引導」。**#11 就放出這個按鈕**（可聚焦、點了暫時沒有動作），#13 讓它轉動中停用，#21 接上行為（decisions S-11）。
- 窄版 DOM 順序維持「分頁 → 操作引導」（#27）。

### 7.3 清單面板

- 根元素 `data-testid="meal-list-panel"`；標題「〇〇的餐點」、副標「N 個・依新增時間排序」為文字。
- 餐點列：`<ul>` 內的 `<li>`（`role="listitem"`），**只有真的餐點才是 listitem**；虛線列「還需要第 k 個餐點」與空狀態（「這個時段還沒有餐點」「按「新增餐點」加入第一個」）不得是 listitem（放在 `<ul>` 之外，或 `role="presentation"`）。
- 列內：名稱文字、時段標籤（只含時段名的文字元素，依 §3.2 順序）、「編輯 X」「刪除 X」圖示按鈕（`aria-label`）。
- 「本次結果」列：該 `<li>` 設 `aria-current="true"`，列內有只含「本次結果」的標籤；其他列沒有。「你剛才輸入的」同理（#18 帶我去看的高亮，標籤只含「你剛才輸入的」）。
- 寬版清單的內捲容器 `data-testid="meal-list-scroll"`；「還有 N 個，向下捲動」：N＝底緣超出內捲容器可視範圍底緣的列數（含只露出一部分的列）；捲到底（`scrollTop + clientHeight ≥ scrollHeight − 1`）時隱藏；放得下時不顯示（#15）。窄版不內捲、不顯示這行（#27）。
- 「新增餐點」按鈕名稱「新增餐點」。清單標題的「新增餐點」按鈕位於清單面板（`data-testid="meal-list-panel"`）之內，焦點與定位測試以此為準（v3.8，Amber 2026-12-29 裁決 S-31a；#17、#37 的測試以 `meal-list-panel` 內的「新增餐點」button 定位）。

### 7.4 轉盤（#13、#15）

- 轉盤根元素（Frame，邊長 D）：`role="group"`、`aria-roledescription="轉盤"`，**任何模式都存在**；border-box 為 D×D，圓心＝其中心，圓盤半徑 `R = (D − 20) / 2`（QA 現行寫法 `[aria-roledescription="轉盤"]`）。`aria-label`：不寫字模式「〇〇轉盤，N 個餐點，用左右方向鍵查看名稱」（#15）；寫字模式「〇〇轉盤，N 個餐點」（例：「午餐轉盤，12 個餐點」；不加方向鍵提示；U-10，#13）。不足 3 個顯示虛線佔位時也用同格式「〇〇轉盤，N 個餐點」（例：「宵夜轉盤，1 個餐點」；N＝0 也照格式，例：「早餐轉盤，0 個餐點」；數量隨新增、刪除即時更新；U-10，#14 驗收，缺口 (c)）。`tabindex`：不寫字、未轉動、且不是虛線佔位時 `0`，其餘 `-1`（虛線佔位一律 `-1`，不是 Tab 停駐點；缺口 (c)，Amber 2026-12-25 裁決）。
- **扇區名稱以 DOM 文字節點呈現，不可用 Canvas `fillText` 畫字**（decisions S-10；寬度量測仍可用 canvas `measureText`）。每個扇區名稱元素 `data-testid="wheel-sector-label"`、`data-sector-index="k"`（k 為 0 起算、依 §2.2.3 順序），文字＝完整名稱，字級為 computed `font-size`。不寫字模式、以及該時段不足 3 個（轉盤顯示虛線佔位「〇〇目前 K 個餐點」，#14、#20）時，都沒有扇區名稱元素。名稱元素隨圓盤一起旋轉（`getBoundingClientRect` 反映實際位置）。
- 第一次轉動前圓盤未旋轉：第 k 格（0 起算）佔自 12 點順時針 `[k × 360/N, (k+1) × 360/N)` 度，中心線在 `(k + 0.5) × 360/N` 度（與 #13 `spinDelta` 的定義一致）。
- 滑鼠／鍵盤名稱標籤：`data-testid="wheel-name-tag"`、`pointer-events: none`；第一行為名稱；鍵盤模式第二行「k／N・← → 切換」。
- 鍵盤檢視：Home／End 一定選到第一個／最後一個；←／↑、→／↓ 在已有選中扇區時換到上一個／下一個（#15）。起點與循環（U-01）：剛取得焦點時不選任何扇區、不顯示標籤，朗讀區不寫入「第 k 個」；未選時第一次按 →／↓ 選第 1 個、按 ←／↑ 選第 N 個；到頭循環（第 N 個按 →／↓ 回第 1 個，第 1 個按 ←／↑ 到第 N 個）；焦點離開轉盤時隱藏標籤，下次進來重新從未選開始（QA 現行寫法以 Home 起始，仍成立）。
- 朗讀：另一個 `aria-live="polite"` 元素，文字「第 k 個，共 N 個：名稱」。

### 7.5 結果區（#13、#14、#20、#22）

- 根元素 `data-testid="result-area"`，且它就是「左側內容」與「右側轉盤按鈕」的最近共同祖先（兩者之間不再包一層同時含兩者的容器；QA 現行寫法以最近共同祖先量高度）。高度＝根元素 border-box（`getBoundingClientRect().height`，含框線）：寬版 112；精簡版未轉／有結果 104、不足 120、結果保留但不足 136。
- 轉盤按鈕名稱：「轉盤！」（全形驚嘆號 U+FF01）、轉動中「轉動中…」（U+2026，`disabled`）、有結果「再轉一次」。
- **結果朗讀**：一個專用的 `aria-live="polite"` 元素，`data-testid="result-announcer"`（可視覺隱藏），有結果時文字**恰好**是「〇〇就吃：名稱」（全形冒號 U+FF1A）；按下轉盤時先清空，停下（或減少動畫立即）後再寫入，所以連續兩次相同結果也會有一次文字變化。**可見的結果卡（含 Google Maps 點擊區）不得在任何 `aria-live` 元素內**（避免 #13 與 #22 的判讀衝突）。
- 未轉過佔位文字「還沒有結果」「按右邊的「轉盤！」讓 Hunger 幫你選一個」；轉動中左側「轉盤停下後，才能切換時段或修改餐點」。
- Google Maps 點擊區（#22）：`<button>`，`aria-label="在 Google Maps 搜尋 X"`，文字含「〇〇就吃」、名稱、「在 Google Maps 搜尋 ↗」。
- 不足提示（#14）與結果保留但不足（#20）在結果區內的文字與按鈕依各 Issue；停用的轉盤按鈕下方原因文字為 `aria-describedby` 目標。#20 的「＋ 新增〇〇餐點」次要按鈕在結果區根元素內。
- 「右欄寬 150」（#20 精簡版）＝停用「再轉一次」與「新增〇〇餐點」兩個按鈕的 border-box 寬度（容許 ±2）。

### 7.6 不足彈窗（#14、#20）

- 名稱「〇〇還不能轉盤」；結果保留時「〇〇只剩 K 個餐點」。按鈕「稍後再說」、主要按鈕「新增〇〇餐點」（預設焦點）、✕「關閉」。
- 關閉（稍後再說／Esc／✕）後焦點回到觸發元素：使用者點的分頁；開啟 App 時自動跳出的情況回到選中的分頁（設計 §4.10）。儲存或刪除造成的情況（U-05）：觸發的元素還在就回到它；不在時，編輯儲存造成（該列離開目前時段）→ 原位置的下一列「編輯」→ 上一列「編輯」→ 清單標題「新增餐點」；刪除造成 → 依 §7.8 刪除成功後的順序；#18 撞名流程（「儲存時段」）造成 → 清單標題「新增餐點」（觸發元素＝開啟這張新增表單的按鈕；表單由引導第 3 步「開始新增餐點」開啟時，說明卡已不在，同樣落在清單標題「新增餐點」；缺口 (a)，Amber 2026-12-25 裁決，#18 AC-19；彈窗開著時焦點留在彈窗、關閉後才移到清單標題，見 §7.10，v3.12）。
- 按「新增〇〇餐點」：彈窗關閉、新增表單開啟並預勾該時段；表單取消後不再跳窗（#14 表格）。表單關閉（取消／Esc／✕，或新增成功後該時段仍不足）後焦點到結果區的「新增〇〇餐點」（結果保留時為結果卡內的「＋ 新增〇〇餐點」；U-05）。表單關閉時的焦點目標是結果區的「新增〇〇餐點」（不論從彈窗或直接從結果區開啟），而這次「新增」或「儲存時段」成功讓該時段補到 3 個、該按鈕已消失時，焦點到同一結果區的轉盤按鈕：沒有保留結果時「轉盤！」（#14 AC-12）；結果保留時「再轉一次」（#20 AC-19）（缺口 (b)，Amber 2026-12-25 裁決）。表單在撞名提示按「帶我去看」關閉時，焦點去向見 §7.7（v3.13）。從清單標題「新增餐點」開啟的表單不受此條影響，關閉後回到「新增餐點」（§7.1.3）。由引導第 3 步「開始新增餐點」開啟的表單同樣不受此條影響（含缺口 (b) 的轉盤按鈕規則），關閉後落在清單標題「新增餐點」（§7.10，#37；v3.7）。

### 7.7 新增／編輯／撞名表單（#12、#16、#18、#19）

- 對話框名稱：「新增餐點」；撞名狀態同一個對話框改名「修改既有餐點」；編輯「編輯餐點」。
- 名稱欄 `role="textbox"`，可及名稱含「餐點名稱」；時段四個 `checkbox`，名稱為時段名（撞名狀態自動加勾者名稱可帶「新加」）；時段群組 `role="group"`、名稱「適用時段」。
- 字數為只含「n／8」（全形斜線 U+FF0F）的文字元素。
- 主按鈕名稱：「新增」「儲存」「儲存時段」；「取消」；失敗後主按鈕換成「重試」。停用原因為主按鈕 `aria-describedby` 目標。
- 「帶我去看」為按鈕（#18，出現時取得焦點）。按下後表單關閉、不儲存任何變更，焦點回到開啟這張新增表單的按鈕（§7.1.3；v3.13，Amber 2027-01-02 裁決照現況）：從清單標題「新增餐點」開啟 → 清單標題「新增餐點」（§7.3）；從結果區的「新增〇〇餐點」或不足彈窗的「新增〇〇餐點」開啟 → 結果區的「新增〇〇餐點」（結果保留時為結果卡內的「＋ 新增〇〇餐點」；§7.6）。「帶我去看」不儲存，該時段的餐點數不變，所以結果區的「新增〇〇餐點」仍在；§7.6 補到 3 個時改到轉盤按鈕的退路（缺口 (b)）不會發生。由引導第 3 步「開始新增餐點」開啟的表單依 §7.10（清單標題「新增餐點」，v3.12）。清單捲到該筆並高亮不移動焦點（#18 AC-5、AC-20）。
- 開啟時焦點在名稱欄（新增與編輯都是，設計 §4.6）。
- 名稱空白（新增時）或編輯時清空名稱（U-03，#16）：不是欄位錯誤——名稱欄不設 `aria-invalid="true"`、不變紅、沒有欄位錯誤文字；只有主按鈕停用，`aria-describedby` 原因為「名稱不可空白」。

### 7.8 刪除確認（#17）

- 名稱「刪除「X」？」（全形引號與全形問號）；按鈕「取消」（預設焦點）、「刪除」、✕「關閉」。
- 不足時段的每一行：紅字 `#B91C1C`，所在的錯誤框有 `#B91C1C` 框線；仍可轉的行不是紅字、沒有警示圖示；有不足時段時，仍可轉的行放在同一個紅框內（設計稿 22、50；Amber 2026-12-25 裁決 DC-03＝A）。沒有任何時段不足時，對話框內按鈕以外的元素都沒有 `#B91C1C` 框線。
- 刪除成功後的焦點（U-04）：依序取第一個存在的——原位置的下一列「刪除 X」→ 上一列「刪除 X」→ 清單標題「新增餐點」（清單沒有餐點列時）。刪除造成目前時段不足而跳出彈窗時，焦點先進彈窗，關閉後依 §7.6。

### 7.9 寫入失敗（#19）

- 失敗前後對話框名稱不變；錯誤框為對話框內 `role="alert"`，標題與內文各是一個文字元素。內文分寬版與窄版兩組固定文字，依 §6.2.6 擇一（#19；DC-05＝B）。刪除失敗時確認框其餘內容不變（DC-06＝A）。
- 頁尾：儲存失敗「取消」＋「重試」（主要、取得焦點）；刪除失敗「取消」＋「重試刪除」。重試仍失敗：錯誤框保留、焦點留在「重試」／「重試刪除」（比照設計 §8.7「仍失敗 → 焦點留在重試」）。
- 窄版：錯誤框在對話框可捲動內容區的最上方；按鈕列不在捲動區內。

### 7.10 首次使用引導（#21、#28、#37）

- 說明卡 `role="dialog"`、`aria-modal="true"`、`aria-label="操作引導"`（不用步驟標題當名稱，避免第 2 步「新增餐點」與新增表單同名）；卡內有步驟膠囊「n／3」、標題、內文、按鈕「略過引導」「上一步」「下一步」「開始新增餐點」。
- 每步顯示時焦點在該步的主要按鈕（第 1、2 步「下一步」，第 3 步「開始新增餐點」；設計稿 07–09、53–55 的焦點框位置）。
- 引導顯示期間背景 `inert`；Tab 只在說明卡內循環。
- 聚光與遮罩沒有 DOM 契約（以截圖像素比對，QA 現行寫法）。
- 引導顯示中視窗尺寸改變時即時重新定位（U-07，#21 AC-15、#28 AC-11）：縮放時（rAF 或 100ms 節流）依當下版面重算目標、聚光與說明卡，停在同一步；跨過 960 斷點時該步目標與內文依當下版面切換；目標跑出可視範圍時先捲到中央。重新定位只讀 DOM 版面，不觸發 IPC、不寫 `hunger-settings.json`（S-2）。重新進入步驟時同樣依當下尺寸計算，QA 既有「下一步→上一步」寫法仍成立。
- 由第 3 步「開始新增餐點」開啟的新增表單關閉後的焦點（#37，Amber 2026-12-28 核准 D1、D2；v3.7）：第一次自動顯示的引導與從頁首「操作引導」重看都適用。說明卡（觸發按鈕所在處）已不在，所以以「取消」、Esc、✕ 關閉，或「新增」成功後關閉時，焦點移到清單標題的「新增餐點」（§7.3）；不論目前時段是否不足、這次新增是否讓該時段補到 3 個，都不套用 §7.6 結果區的「新增〇〇餐點」或轉盤按鈕（缺口 (b)）。撞名流程：按「儲存時段」沒有跳不足彈窗時同本條；撞名提示按「帶我去看」關閉表單（不儲存）時同本條，焦點也移到清單標題「新增餐點」（v3.12）。按「儲存時段」造成不足彈窗時，焦點先在彈窗（依 §7.6 的預設焦點），不被清單標題搶走；以「稍後再說」、Esc、✕ 關閉彈窗後，焦點才移到清單標題「新增餐點」（§7.6，與 #18 AC-19 同一落點；v3.12）。在彈窗按「新增〇〇餐點」開啟的是另一張表單，依 §7.6 該句處理，不屬本條。

### 7.11 開地圖失敗提示（#22）

- `role="alert"`，文字含「無法開啟瀏覽器搜尋 Google Maps」；按鈕「複製餐點名稱」（取得焦點，按下後名稱「已複製」2 秒）、「關閉」。
- id 不存在：同一個 alert 樣式，只有一行文字「找不到這個餐點，請再轉一次」（U-06 定案，逐字），沒有內文、沒有「複製餐點名稱」，只有「關閉」；同時清掉結果卡，結果區回到該時段目前餐點數對應的外觀（#22 AC-13）。

### 7.12 紀錄提示列（#24）

- `role="status"`、`aria-live="polite"`，在版面流內（`position` 不是 `fixed`／`absolute`）。按鈕「重試」（執行中名稱「重試中…」且 `disabled`）、✕ `aria-label="關閉提示"`（44×44）。成功後同一元素文字「已恢復記錄地圖開啟紀錄」，約 4 秒後整個消失（測試容許 3–7 秒）。

### 7.13 錯誤畫面（#25、#26）

- 標題為 `role="heading"`（`<h2>`）：「讀不到你的餐點資料」／「找不到餐點資料」。按鈕「重試」（主要、預設焦點）、「保留舊檔後重新開始」／「重新開始」。
- 確認對話框名稱「保留舊檔並重新開始？」／「建立新的空白餐點庫？」；按鈕「取消」（預設焦點）、確認鈕、✕「關閉」；Esc／✕ 等同取消。
- 路徑與舊檔檔名以純文字顯示在對話框／畫面中（`overflow-wrap: anywhere`）。
- 改名失敗的固定文字以 `role="alert"` 顯示在錯誤畫面上。
- 錯誤畫面期間沒有時段分頁、沒有「操作引導」。
- 窄版錯誤頁按鈕（U-09，#25 AC-9、#26 AC-6）：不另定尺寸，高 44（設計 §3.3 一般按鈕），寬撐滿卡片內容寬，整列堆疊、主要在上。

### 7.14 `data-testid` 一覽（只限這些）

| 值 | 元素 | Issue |
|---|---|---|
| `period-badge` | 分頁內的計數徽章 | #11 |
| `meal-list-panel` | 清單面板根元素 | #12 |
| `meal-list-scroll` | 寬版清單內捲容器 | #15 |
| `wheel-sector-label` | 扇區名稱（另有 `data-sector-index`） | #13 |
| `wheel-name-tag` | 滑鼠／鍵盤名稱標籤 | #15 |
| `result-area` | 結果區根元素 | #13 |
| `result-announcer` | 結果朗讀的 aria-live 元素 | #13 |

## §8 量測定義

- **8.1** 尺寸一律 `getBoundingClientRect()`（border-box，含框線、含 transform 結果）；字級為 computed `font-size`；色彩為 computed 值（`rgb(...)`）比對。
- **8.2** 一般動畫「約 3 秒」：起點＝按下轉盤（click 事件），終點＝轉盤按鈕名稱變成「再轉一次」的時刻；終點必須在補間結束時發生，不包含之後 200ms 的淡入（#13 AC-8，容許 2.8–3.4 秒）。
- **8.3** 減少動畫「直接顯示」：按下後 1 秒內結果朗讀元素出現「〇〇就吃：名稱」（#13 AC-9）。
- **8.4** 負向斷言（「不會出現彈窗」「不會寫檔」）的觀察時間：UI 至少 300ms；檔案在對應動作完成後至少 1 秒（QA 現行寫法）。
- **8.5** 「轉盤不寫入任何東西」：轉盤與重轉前後 `hunger-meals.json` 的位元組完全相同，且 §2.7.4 涵蓋的名稱都沒有新增或變更（#13 AC-7）。

## §9 測試啟動契約（QA 實作）

- **9.1 共用模組**：QA 建立 `tests/acceptance/e2e/support/hunger-app.ts`（不是 `*.spec.ts`，Playwright 不會把它當測試；受 `npm run lint` 檢查），各測試檔只從這裡 import 啟動、種子、尺寸、彈窗處理等 helper，不再各自複製。啟動一律經單一函式 `launchApp(plan)`，日後要改啟動方式只改這裡。
- **9.2 `plan` 形狀**（合併 #15–#28 現行 `launchWithMeals` 的參數）：

```ts
interface LaunchPlan {
  meals?: readonly { name: string; periods: readonly Label[] }[]; // 依建立順序；給了就以種子寫入，不經畫面新增
  onboarding?: 'completed' | 'show';   // 預設 'completed'（寫入已完成的設定檔）；'show' = 不寫設定檔、meals 必須未給或為空
  tab?: Label;                          // 啟動後切到的時段；預設第一個餐點的第一個時段
  userDataDir?: string;                 // 沿用既有目錄（重開 App）；不給則新建暫存目錄
  beforeLaunch?: (userDataDir: string) => void; // 啟動前再放檔案（損毀檔、紀錄檔等）
  faults?: readonly string[];           // HUNGER_TEST_FAULTS（§4.3）
  mainScreen?: boolean;                 // false：只啟動並套用 size，不做 9.4 的其餘步驟（見 9.2.1）；預設 true
  size?: WindowSize;                    // 準備完成後調整尺寸（§6.2.4）；預設內容區 1280×800
}
```

- **9.2.1 `plan` 欄位語意**（v3.6，Amber 2026-12-28 裁決 P-03、P-05、P-06，照 `support/hunger-app.ts` 現行行為）：
  - `meals`：**未給（`undefined`）＝不寫 `hunger-meals.json`**；空陣列＝寫 `{ "version": 1, "meals": [] }`（空餐點庫）。未給且 `onboarding` 為 `'completed'`＝「引導已完成但餐點庫不存在」，App 會停在「找不到餐點資料」畫面，所以必須搭配 `mainScreen: false`；`launchApp` 遇到「`meals` 未給、`onboarding` 為 `'completed'`、`mainScreen` 不是 `false`」時立即 throw 明確錯誤，不等到逾時（P-06）。
  - `onboarding: 'show'`：不寫設定檔；允許 `meals` 未給或空陣列，非空時 throw。可再以 `beforeLaunch` 放入損毀的設定檔（#21 AC-16）。啟動後只等四個分頁出現並調成內容區 1280×800，**不略過引導、不關彈窗、不切分頁**（引導本身是受測對象）；有給 `size` 時仍套用（P-05）。
  - `mainScreen: false`：只啟動並在有給 `size` 時套用尺寸，**不做 9.4 的等分頁、略過引導、關彈窗、切分頁**。用於錯誤畫面（#25、#26），或開啟時的彈窗／引導本身是受測對象（#14 開啟時跳窗）；測試自己等需要的畫面。不新增 `keepOpeningPopup` 之類的選項（P-03）。
- **9.2.2 `Launched`**（v3.6，P-04）：`launchApp` 回傳 `{ app, page, userDataDir, output }`；`output` 為 `{ stdout: Buffer[]; stderr: Buffer[] }`，在 `electron.launch` 之後立刻開始收集 main 程序的輸出（#23 AC-16 用；只讀，不影響其他測試）。#23 改用 `launchApp`，不再自建啟動（9.1）。
- **9.3 種子**：`meals` 有給時，啟動前寫 `hunger-meals.json`（§2.2，`id` 用 `m-0001` 起的流水號、`createdAt` 用固定基準時間每筆加 1 秒）；`onboarding: 'completed'` 時寫 `hunger-settings.json` `{ "version": 1, "onboardingCompleted": true }`。
  - 「空餐點庫」＝已完成的設定檔＋`{ "version": 1, "meals": [] }`（取代 #11 以「全新 userData」表示空庫的寫法；#21 之後全新 userData 會顯示引導）。
  - 「第一次使用」＝`onboarding: 'show'`、沒有任何資料檔。
  - 「引導已完成但餐點庫不存在」＝只寫設定檔、不寫餐點庫（取代 #21、#26 先經畫面建立再移走的作法）。
  - 「有效的餐點庫再弄壞」＝寫種子後在 `beforeLaunch` 覆寫（取代 #25 經畫面建立有效檔案的作法；`mutateMeals` 可直接改種子物件）。
  - 種子內容必須符合 §2.2；需要「不符 schema」的情境才故意寫錯。
- **9.4 啟動後**：等四個分頁出現 → 調成內容區 1280×800 → `skipOnboardingIfShown(page, 1500)` → `dismissAnyPopup(page, 300 或 600)` → 切到 `tab` → 調成 `size`。種子已完成引導時引導不會出現，`skipOnboardingIfShown` 保留作保險。開啟時預選的時段依電腦時間，可能停在不足時段，所以 `dismissAnyPopup` 仍必要。
- **9.5 共用 helper**（名稱沿用 QA 現行寫法）：`skipOnboardingIfShown(page, timeoutMs)`（看到「略過引導」就按）、`dismissAnyPopup(page, timeoutMs)`（名稱符合 `/(早餐|午餐|晚餐|宵夜)(還不能轉盤|只剩 \d 個餐點)/` 的 dialog 出現就按「稍後再說」）、`closeApp`、`applySize(app, page, size)`、`setFaults(app, faults)`／`liftFaults(app)`（§4.2.2）、`fakeOpenExternal(app, mode)`（§5.1）、`appFiles(dir)`（§2.7）、`installIpcMonitor(app)`（§5.11，v3.6 由 #21、#28 的檔內複製搬入）。
  - **helper 自測**（v3.9，S-17）：共用 helper 的自測放在 `tests/acceptance/unit/support-*.test.ts`（例：`support-app-files.test.ts` 測 `appFiles()`），由 QA 維護，由 `test:unit` 與 CI 執行；不對應任何 Issue 的 AC，也不影響覆蓋率（覆蓋率只量 `src/**`）。Engineer 不修改（#10 對 `tests/acceptance/` 的規則不變）。
- **9.6** 驗收「經畫面新增」本身的測試（#12、#18 等）仍經畫面操作，不用種子取代受測行為。

## §10 Issue 引用對照

與各 Issue「規則或規格」開頭「測試契約」標頭列的條文完全相同（第三輪逐張 grep 核對，Issue 內文引用的每個 § 都涵蓋在內）。

| Issue | 引用 |
|---|---|
| #11 | §1、§7.1、§7.2、§7.14、§9 |
| #12 | §1、§2.1、§2.2、§2.6、§2.7、§3、§6、§7.1、§7.3、§7.7、§9 |
| #13 | §3.1.5、§4.4、§5.5、§6、§7.1.2、§7.2、§7.4、§7.5、§8、§9 |
| #14 | §6、§7.3、§7.4、§7.5、§7.6、§8.1、§9 |
| #15 | §4.4、§6、§7.3、§7.4、§9 |
| #16 | §2.7、§3、§6、§7.1.3、§7.6、§7.7、§9 |
| #17 | §2.7、§3、§6、§7.3、§7.6、§7.8、§9 |
| #18 | §1.1、§2.7、§3、§6、§7.1.3、§7.3、§7.6、§7.7、§9 |
| #19 | §1.1、§2.6、§2.7、§3.2、§4、§6、§7.9、§9 |
| #20 | §4、§6、§7.3、§7.5、§7.6、§9 |
| #21 | §1.1、§2.3、§2.7、§3、§7.2、§7.10、§7.13、§9 |
| #22 | §3、§4.4、§5.1–§5.3、§7.5、§7.11、§9 |
| #23 | §1.1、§2.1.5、§2.4、§4、§5.5、§5.10、§8.4、§9 |
| #24 | §2.4、§2.5、§3、§4、§7.12、§9 |
| #25 | §1.1、§2.3、§2.5、§2.7、§3、§4、§6、§7.13、§9 |
| #26 | §2.2、§2.3、§3、§6、§7.1.3、§7.13、§9 |
| #27 | §1.1、§5.6、§6、§7.2、§7.3、§7.4、§9 |
| #28 | §5.1、§5.6–§5.9、§6、§7.10、§7.11、§9 |
| #37 | §7.1.3、§7.3、§7.6、§7.10、§9 |
