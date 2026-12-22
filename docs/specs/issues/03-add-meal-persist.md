# 新增餐點、勾選適用時段並保存在本機

## 功能說明

使用者在任一時段按「新增餐點」，輸入名稱並勾選它適合的時段（可多選），新增後立刻出現在所有勾選的時段清單中；關閉 App 或重開機後資料都還在。這張 Issue 同時建立本機餐點庫檔案的讀寫（原子寫入、schema 驗證）、名稱比對的共用模組，以及所有對話框共用的窄版規則，之後的編輯、刪除沿用。

## 關聯

- PRD：docs/pm/prd.md v0.8.1 §6 資料概念（名稱規則、排列順序）、F2（一般新增部分）、F7；§7 儲存、資料保留、資料安全、視窗；§9.1 Q4、Q7、Q9、Q12、Q17、Q18、Q20；G1、G9；§9.3 Spec 裁決 Q3、Q16；§9.4 P2
- User Story：US-02 AC1、AC2、AC3、AC4、AC6、AC7、AC8、AC16，以及 AC15 的比對規則部分；US-01 AC3、AC4、AC7；US-07 AC1、AC2、AC3；US-08 AC7（新增表單窄版）
- 設計稿：docs/design/exports/13-add-default.png（預設、名稱空白）、14-add-valid.png（可送出、字數 3／8）、15-add-too-long.png（超過 8 字）、16-add-no-period.png（未勾時段）、35-add-name-too-long-utf16.png（名稱太長）、47-narrow-add-form.png（窄版表單）、02-period-switch-dinner.png（清單每列的時段標籤、共用餐點）；docs/design/README.md §4.6、§4.10、§8.3「對話框」、§8.9
- 相依 Issue：02-period-tabs-preselect.md
- 開工前置（QA 關卡，裁決 Q2、N4、N5）：QA 先寫好本 Issue「驗收測試」欄位列出的 `tests/acceptance/` 測試，commit 到本 Issue 的 feature branch 並在 Issue 留言寫明分支名稱，完成後加 `qa-ready`；主 agent 確認直接相依已合併後再加 `ready`，Engineer 才可領取，並在同一分支實作（流程見 README §4）
- 資安約束來源：`docs/security/2026-12-16-pr-pm-docs.md`（SEC-A）、`docs/security/2026-12-18-pr-prd-v0.7.md`（SEC-C）、`docs/security/2026-12-21-pr-prd-v0.8.md`（SEC-D）

## 優先級與估點

- 優先級：P0 必要
- 估點：5

## 規則或規格

**名稱規則**（PRD §6、Q7、Q9、G1、Spec 裁決 Q3、Q16、9.4 P2）
- 儲存前去掉前後空白（以 JavaScript `String.prototype.trim()` 的空白定義）；去掉後不可為空。
- 字數依使用者看到的字元（grapheme cluster）計算，組合 emoji（例如 👨‍👩‍👧、👍🏽）算 1 個字；中間的空格、英數字、符號都各算 1 個字；前後空白不算。上限 8 個字。建議以 `Intl.Segmenter` 的 `granularity: 'grapheme'` 實作。
- UTF-16 長度上限：trim 後的 UTF-16 長度（JavaScript `string.length`）不可超過 64（PRD §6、Spec 裁決 Q3）。超過時新增按鈕停用，按鈕旁原因「名稱太長」；欄位不顯示紅字，字數照常顯示（例如「1／8」、不變紅）（PRD §6、Spec 裁決 N1、README §8.9）。
- 8 字與 UTF-16 64 的上限一律對**使用者輸入的原字串（trim 後）**計算，不對比對用的正規化結果計算（SEC-D #8）。
- 不可與其他餐點同名。比對鍵 `nameKey` 的算法（PRD §6、9.1 Q7、9.4 P2；SEC-D #8）：
  1. trim；
  2. 全形轉半形：U+FF01–U+FF5E 各減 0xFEE0，U+3000 轉成 U+0020；
  3. 英文大小寫：只把 A–Z 轉成 a–z（PRD 寫「英文大小寫」；SEC-D #8 建議的 `toLowerCase()` 也會折疊 É／é 等非英文字母，與 PRD 範圍不同，所以不用；Amber 2026-12-22 裁決 D1：只折疊 A–Z）。
  - 不使用 NFKC 或 `toLocaleLowerCase`（SEC-D #8：NFKC 會把 ① 與 1、ﬁ 與 fi 視為相同，超出 PRD 範圍）。
  - 例：「ｓｕｂｗａｙ」「ＳＵＢＷＡＹ」「subway」都與「Subway」同名；「７－１１」與「7-11」同名；「①」與「1」不同名。
  - 比對鍵只拿來比對，不寫入檔案、不顯示在畫面上（SEC-D #8）。
- 名稱規則與比對放在 `src/shared/meal-name.ts`，main 與 renderer 共用同一份；以 main 的判斷為準（SEC-D #8、SEC-C #6）。
- 本 Issue 只處理「名稱不重複」的一般新增；輸入到已存在名稱時的整段流程屬 `09-add-duplicate-flow.md`。本 Issue 在偵測到同名時，新增按鈕必須停用（不可建立第二筆），原因文字顯示「餐點已存在」（暫定值，Amber 2026-12-21 接受），由 09 取代為完整流程。
- 輸入框不限制輸入長度（可打超過 8 字，以紅字提示），對照設計稿 15。

**時段**
- 四個固定值，至少勾選一個（PRD Q12）。開啟新增表單時預先勾選「目前正在看的時段」（PRD Q17），可再勾選或取消其他時段。

**表單呈現**（設計稿 13–16、35，README §4.6、§8.9）
- 對話框標題「新增餐點」；欄位「餐點名稱」（必填標記、placeholder「例如：牛肉麵」、說明「最多 8 個字（含空格與符號；組合的表情符號算 1 個字）」、右下字數「n／8」，超過 8 時字數與欄位錯誤為紅字）；「適用時段（至少勾選一個）」四個核取方塊，每個 44px 高。
- 按鈕：「取消」與主按鈕「＋ 新增」。按鈕不能按時，按鈕列上方靠右只顯示一個原因（`lucide:info`＋14px `#57534E`），依 README §8.9 優先序取第一個：1「名稱不可空白」→ 2「名稱最多 8 個字」→ 3「名稱太長」→（本 Issue 的暫定）「餐點已存在」→ 5「至少勾選一個時段」。欄位錯誤：超過 8 字顯示「名稱最多 8 個字（目前 N 個字）」；未勾時段顯示「至少勾選一個時段」並以紅框標出時段區；名稱空白在預設狀態不顯示紅字；名稱太長不顯示欄位錯誤。
- 停用按鈕帶 `disabled` 屬性，並以 `aria-describedby` 指向原因文字（README §4.10）。
- 開啟時焦點在名稱欄；Enter 在按鈕可按時送出；Esc 等同取消。對話框開啟期間焦點限制在框內，關閉後焦點回到觸發的按鈕。
- 只有按下「新增」成功才保存；取消、按 ✕、按 Esc 都不保存（PRD Q20）。

**對話框共用窄版規則**（PRD §7「視窗」、Spec 裁決 Q14、N7；README §8.3「對話框」；設計稿 47。本 Issue 建立，05、07、08、09、10、11、15a、15b 的對話框沿用）
- 寬 `min(桌面寬, W − 32)`（W 為視窗內容寬度；表單桌面寬 600、確認框 520–540）；最大高 = 內容區高 − 32；置中。
- 寬度 < 640 時內距 20、標題 20px（桌面 28、22px）。
- 標題列與底部按鈕列固定，中間內容在對話框內垂直捲動；可捲動時底部按鈕列上方加 1px `#E7D8C9` 分隔線。
- 按鈕維持同一列靠右；放不下時改成整列堆疊，主要按鈕在上。停用原因在按鈕列上方、靠右。
- 時段選項：對話框內寬 < 520 時改成 2×2 格（每格 44 高、等寬），否則一列四個。
- 任何寬度都不出現水平捲軸；長文字用 `overflow-wrap: anywhere` 斷行。

**清單與排序**（PRD §6 排列順序、G9、C6）
- 清單只列出勾選目前時段的餐點，每列顯示名稱與它所屬全部時段的標籤（設計稿 02）。
- 依餐點**建立時間**先後排列，先建立的在上；一個餐點只有一個建立時間，之後改名、改時段都不影響（C6）。
- 時段分頁計數與清單副標「N 個・依新增時間排序」即時更新。
- 名稱一律以文字節點顯示，禁止 `innerHTML` 類 API（SEC-A #3、SEC-D #9，見 01 規則）。

**本機保存**（PRD F7、§7；SEC-A #5、SEC-C #3、SEC-D #6）
- 餐點庫存在 `app.getPath('userData')` 下的固定檔名 `hunger-meals.json`（檔名為驗收測試契約）；檔名、路徑由 main process 決定，任何 IPC 都不接受路徑或檔名參數。
- 每筆餐點至少包含：唯一 id、名稱（已 trim、保留使用者輸入的寫法）、勾選的時段（四個固定值的非空子集）、建立時間。實際 JSON 結構與版本欄位由 Engineer 定，需在 PR 說明中寫明，供 QA 檢查本機資料。
- 原子寫入：在**同一目錄**寫暫存檔 → fsync → rename 取代正式檔；rename 失敗（例如 `EPERM`、`EBUSY`）時刪除暫存檔、保留原檔，回報失敗（SEC-C #3）。失敗時的畫面處理屬 `10-write-failure-retry.md`；本 Issue 至少要保證原檔不被破壞、記憶體狀態不變。
- 記憶體中的餐點庫狀態只在寫入成功後才更新（SEC-C #3）。
- 讀取（開啟時）：
  - **只有讀檔錯誤碼是 `ENOENT` 才算「檔案不存在」**；不可用 `existsSync` 或接住所有錯誤的寫法判斷（SEC-D #6）。
  - 檔案不存在：是否為第一次使用只依「首次使用引導是否已完成」的紀錄判斷（PRD §7「資料安全」）。本 Issue 尚無引導紀錄（屬 12），一律以空餐點庫開啟；引導已完成時改進錯誤畫面「找不到餐點資料」的規則見 12、15b。
  - 其他讀檔錯誤（`EACCES`、`EPERM`、`EBUSY`、`EISDIR` 等）、JSON 解析失敗、或任一筆不符 schema（含名稱規則、時段值）→ 進入「讀取失敗」狀態，不論引導狀態（SEC-D #6）：main process 拒絕所有寫入餐點庫的 IPC，不可把檔案覆寫成空資料庫（SEC-A #5、SEC-C #2）。錯誤畫面與重試、重新開始屬 `15a-load-error-reset.md`。
- main process 必須重新驗證名稱規則（不可空白、≤ 8 字、UTF-16 長度 ≤ 64、依 `nameKey` 不可同名）與時段允許值（四個固定值、至少一個），renderer 的檢查不能當作防護（SEC-C #6）。
- preload 只暴露本功能所需的最小 API（例如「取得餐點庫」「新增餐點（名稱、時段）」），參數只有名稱字串與時段陣列。

**驗收測試介面**（供 `tests/acceptance/unit`，路徑與簽名為測試契約，Engineer 若需調整須回報主 agent）
- 模組 `src/shared/meal-name.ts` 匯出：
  - `normalizeName(raw: string): string`：回傳 trim 後的名稱。
  - `countChars(raw: string): number`：回傳 trim 後的 grapheme 數。
  - `utf16Length(raw: string): number`：回傳 trim 後的 UTF-16 code unit 數（即 `normalizeName(raw).length`）。
  - `nameKey(raw: string): string`：回傳上方三步驟算出的比對鍵。
  - `isSameName(a: string, b: string): boolean`：`nameKey(a) === nameKey(b)`。

## 錯誤與邊界情境

| 情境 | 輸入／狀態 | 預期行為 | 顯示訊息 |
|---|---|---|---|
| 名稱空白 | 空字串或只有空格 | 新增按鈕停用 | 按鈕旁「名稱不可空白」（欄位不顯示紅字） |
| 名稱超過 8 字 | 「招牌紅燒半筋半肉麵」（9 字） | 新增按鈕停用，字數「9／8」紅字 | 欄位「名稱最多 8 個字（目前 9 個字）」；按鈕旁「名稱最多 8 個字」 |
| 剛好 8 字 | 「紅燒半筋半肉牛麵」 | 新增按鈕可按 | 無 |
| 組合 emoji | 「家庭餐👨‍👩‍👧」 | 算 4 字，可新增 | 字數「4／8」 |
| 7 字＋組合 emoji | 7 個中文字＋👍🏽 | 算 8 字，可新增 | 字數「8／8」 |
| 前後空白 | 「 牛肉麵 」 | 儲存為「牛肉麵」，字數顯示 3 | 字數「3／8」 |
| 名稱太長 | 1 個英文字母後接 64 個組合重音符號（U+0301）：畫面上 1 個字，UTF-16 長度 65 | 新增按鈕停用，字數「1／8」不變紅 | 按鈕旁「名稱太長」 |
| UTF-16 剛好 64 | 同上但只接 63 個組合重音符號 | 新增按鈕可按 | 無 |
| 同時超過 8 字與 64 | 9 個字且 UTF-16 長度 > 64 | 新增按鈕停用 | 按鈕旁「名稱最多 8 個字」（優先序較前） |
| 一個時段都沒勾 | 取消全部勾選 | 新增按鈕停用，時段區紅框 | 欄位與按鈕旁「至少勾選一個時段」 |
| 多個原因同時成立 | 名稱空白且未勾時段 | 新增按鈕停用 | 按鈕旁只顯示「名稱不可空白」（優先序 1） |
| 同名：大小寫 | 「subway」而已有「Subway」 | 新增按鈕停用，不建立第二筆 | 按鈕旁「餐點已存在」（由 09 取代） |
| 同名：全形英文 | 「ｓｕｂｗａｙ」或「ＳＵＢＷＡＹ」而已有「Subway」 | 同上 | 同上 |
| 同名：全形數字與符號 | 「７－１１」而已有「7-11」 | 同上 | 同上 |
| 不在全形對映範圍 | 「①」而已有「1」 | 視為不同名，可新增 | 無 |
| 繞過 renderer 驗證 | 直接以 IPC 送出 9 字名稱、UTF-16 長度 65 的名稱、空名稱、與既有名稱只差大小寫或全形半形、未知時段值或空時段陣列 | main process 拒絕，不寫檔 | 無（不顯示 `error.message`） |
| 資料檔不存在 | 第一次開啟（`ENOENT`） | 空餐點庫，四個時段計數 0 | 無 |
| 資料檔位置是資料夾 | `hunger-meals.json` 是一個資料夾（讀檔回報 `EISDIR`） | 讀取失敗狀態，不當成不存在；拒絕所有寫入 | 錯誤畫面屬 15a |
| 資料檔損毀 | `hunger-meals.json` 內容不是合法 JSON | 不覆寫檔案；拒絕所有寫入 | 錯誤畫面屬 15a |
| 取消新增 | 填好名稱後按取消或 Esc | 不保存，清單與計數不變 | 無 |
| 窄版表單 | 視窗外框 480×600 | 對話框寬 = 內容寬 − 32，時段 2×2，按鈕放得下就同列、放不下就堆疊 | 無 |

## 驗收條件

- **AC-1**：Given 我正在看午餐，When 我按「新增餐點」，Then 表單出現、焦點在名稱欄、午餐已預先勾選，我可以再勾選或取消其他時段（US-02 AC1）。
- **AC-2**：Given 我輸入「牛肉麵」並勾選午餐與晚餐，When 我按下新增，Then 午餐與晚餐清單都出現「牛肉麵」且列上顯示午餐、晚餐兩個標籤，兩個時段計數各加 1，早餐與宵夜不變（US-02 AC2、US-01 AC4 精神）。
- **AC-3**：Given 名稱欄位是空白或只有空格，When 我查看新增按鈕，Then 按鈕不能按，旁邊顯示「名稱不可空白」（US-02 AC3）。
- **AC-4**：Given 我輸入「 牛肉麵 」（前後有空格），When 我按下新增，Then 儲存與顯示的名稱是「牛肉麵」（US-02 AC4）。
- **AC-5**：Given 我取消了所有時段的勾選，When 我查看新增按鈕，Then 按鈕不能按，並顯示「至少勾選一個時段」（US-02 AC6）。
- **AC-6**：Given 我輸入「招牌紅燒半筋半肉麵」（9 字），When 我查看表單，Then 字數顯示「9／8」為紅字、新增按鈕不能按並顯示「名稱最多 8 個字」；When 改成「紅燒半筋半肉牛麵」（8 字），Then 按鈕可以按（US-02 AC7）。
- **AC-7**：Given 名稱字串「家庭餐👨‍👩‍👧」與「7 個中文字＋👍🏽」，When 計算字數，Then 分別為 4 與 8，兩者都允許新增（US-02 AC8）。
- **AC-8**：Given 餐點「滷肉飯」勾選午餐與晚餐，When 我分別切到午餐、晚餐、早餐、宵夜，Then 午餐與晚餐看得到「滷肉飯」，早餐與宵夜看不到，且各時段只列出勾選該時段的餐點（US-01 AC3、AC4）。
- **AC-9**：Given 我依序新增「蛋餅」「飯糰」「三明治」，三個都勾早餐，When 我查看早餐清單，Then 由上往下依序是「蛋餅、飯糰、三明治」（US-01 AC7 清單部分；轉盤扇區順序見 04）。
- **AC-10**：Given 我建立了餐點並勾選時段，When 我關閉 App 再重新開啟（同一個資料目錄），Then 餐點庫、每個餐點的時段與清單順序都與關閉前完全相同（US-07 AC1、AC3）。
- **AC-11**：Given 我在新增表單輸入名稱與時段，When 我按取消（或 Esc、✕）後關閉並重開 App，Then 沒有新增任何餐點（US-07 AC2）。
- **AC-12**：Given 一個合法的餐點庫，When 我新增餐點且寫入成功，Then `hunger-meals.json` 是完整可解析的 JSON，資料目錄中沒有殘留的暫存檔。
- **AC-13**：Given main process 收到不符規則的新增請求（空名稱、9 字名稱、UTF-16 長度 65 的名稱、與既有名稱只差大小寫或全形半形、未知時段值、空時段陣列），When 處理該請求，Then 一律拒絕且資料檔不變。
- **AC-14**：Given `hunger-meals.json` 內容損毀（非 JSON），When 我開啟 App 並嘗試透過任何管道新增餐點，Then 資料檔內容與開啟前逐位元組相同，沒有被覆寫成空資料庫。
- **AC-15**：Given 名稱為 1 個英文字母後接 64 個組合重音符號（畫面上 1 個字、UTF-16 長度 65），When 我查看新增按鈕，Then 按鈕不能按並顯示「名稱太長」、字數「1／8」不變紅；When 改成只接 63 個（UTF-16 長度 64），Then 按鈕可以按；Given 名稱同時超過 8 個字且 UTF-16 長度超過 64，Then 原因顯示「名稱最多 8 個字」（US-02 AC16）。
- **AC-16**：Given 比對函式，When 比對「ｓｕｂｗａｙ」「ＳＵＢＷＡＹ」「 subway 」與「Subway」、「７－１１」與「7-11」、「①」與「1」，Then 前兩組都判定同名、最後一組判定不同名；`nameKey` 的結果不會出現在資料檔或畫面上（US-02 AC15 比對規則、SEC-D #8）。
- **AC-17**：Given 餐點庫已有「Subway」與「7-11」，When 我新增並輸入「ＳＵＢＷＡＹ」或「７－１１」，Then 新增按鈕不能按、不會建立第二筆（本 Issue 的暫定原因「餐點已存在」，09 會改成撞名流程）。
- **AC-18**：Given `hunger-meals.json` 的位置是一個資料夾（讀檔錯誤不是 `ENOENT`），When 我開啟 App 並嘗試新增餐點，Then App 不以可寫入的空餐點庫運作，新增被 main 拒絕，該資料夾與其內容沒有被改動（SEC-D #6）。
- **AC-19**：Given 視窗外框為 480×600，When 我開啟新增表單，Then 表單寬度不超出視窗、時段選項為 2×2、名稱欄與「取消」「＋ 新增」都看得到也按得到，只出現垂直捲軸（US-08 AC7 新增表單部分）。

## 驗收測試

- **AC-1** → integration：`tests/acceptance/e2e/add-meal.spec.ts` › `新增表單預勾目前時段且焦點在名稱欄`
- **AC-2** → integration：`tests/acceptance/e2e/add-meal.spec.ts` › `新增勾選兩個時段的餐點後兩個時段都出現且計數加一`
- **AC-3** → integration：`tests/acceptance/e2e/add-meal.spec.ts` › `名稱空白時新增停用並顯示名稱不可空白`
- **AC-4** → unit：`tests/acceptance/unit/meal-name.test.ts` › `normalizeName 去除前後空白`；integration：`tests/acceptance/e2e/add-meal.spec.ts` › `前後空白的名稱儲存為去空白後的名稱`
- **AC-5** → integration：`tests/acceptance/e2e/add-meal.spec.ts` › `未勾任何時段時新增停用並顯示至少勾選一個時段`
- **AC-6** → integration：`tests/acceptance/e2e/add-meal.spec.ts` › `九字停用八字可新增`
- **AC-7** → unit：`tests/acceptance/unit/meal-name.test.ts` › `countChars 以 grapheme 計算組合 emoji`
- **AC-8** → integration：`tests/acceptance/e2e/add-meal.spec.ts` › `共用餐點只出現在勾選的時段`
- **AC-9** → integration：`tests/acceptance/e2e/add-meal.spec.ts` › `清單依建立時間先後排列`
- **AC-10** → integration：`tests/acceptance/e2e/persistence.spec.ts` › `重開 App 後餐點庫與時段與順序完全相同`
- **AC-11** → integration：`tests/acceptance/e2e/persistence.spec.ts` › `未按新增就離開不保存`
- **AC-12** → integration：`tests/acceptance/e2e/persistence.spec.ts` › `寫入後資料檔完整且無暫存檔殘留`
- **AC-13** → unit：`tests/acceptance/unit/meal-name.test.ts` › `isSameName 忽略前後空白英文大小寫與全形半形`；integration：`tests/acceptance/e2e/persistence.spec.ts` › `main 端拒絕不合規的新增請求`（以 renderer 直接呼叫 preload API 送出不合規參數）
- **AC-14** → integration：`tests/acceptance/e2e/persistence.spec.ts` › `資料檔損毀時不被覆寫`
- **AC-15** → unit：`tests/acceptance/unit/meal-name.test.ts` › `utf16Length 計算 trim 後的 UTF-16 長度`；integration：`tests/acceptance/e2e/add-meal.spec.ts` › `UTF-16 長度超過 64 時新增停用並顯示名稱太長`
- **AC-16** → unit：`tests/acceptance/unit/meal-name.test.ts` › `nameKey 只對映全形 ASCII 與全形空格且不使用 NFKC`
- **AC-17** → integration：`tests/acceptance/e2e/add-meal.spec.ts` › `全形英文與全形數字符號視為同名不建立第二筆`
- **AC-18** → integration：`tests/acceptance/e2e/persistence.spec.ts` › `讀檔錯誤不是 ENOENT 時不當成空餐點庫`（在暫存資料目錄建立名為 `hunger-meals.json` 的資料夾）
- **AC-19** → integration：`tests/acceptance/e2e/add-meal.spec.ts` › `窄版新增表單完整顯示且無水平捲軸`（以 01 契約的視窗尺寸手段把外框設為 480×600）

## 平台驗證

- [ ] Windows 11 x64：新增餐點後關閉 App、重新開機再開啟，資料仍在；`%APPDATA%` 下的資料檔可被 JSON 解析
- [ ] Windows 11 x64：以微軟注音輸入全形「ｓｕｂｗａｙ」「７－１１」，與既有半形名稱判定同名

## Definition of Done

- [ ] QA 已寫的 `tests/acceptance/` 驗收測試全部通過（Engineer 不得修改這些測試；與 Issue 不一致時回報主 agent）
- [ ] QA 驗收測試已 commit 在本 Issue 的 feature branch，Engineer 在同一分支實作、同一個 PR 合併；PR 中 QA commit 之後 `tests/acceptance/` 沒有被修改（裁決 N4）
- [ ] Engineer 自己的單元測試（`tests/unit/`）已補齊
- [ ] 單元測試覆蓋率符合專案門檻
- [ ] Lint 通過
- [ ] PR 說明寫明 `hunger-meals.json` 的 JSON 結構
- [ ] 開 PR 前資安檢查無問題
- [ ] PR 已經人工審核並合併

## 不在本次範圍

- 新增時撞名的「修改既有餐點」流程與「已有類似名稱」提示（US-02 AC5、AC9–AC12、AC14、AC15 的畫面、AC17、AC18）：見 `09-add-duplicate-flow.md`。
- 寫入失敗時的錯誤畫面、重試與取消（US-02 AC13、US-07 AC9）：見 `10-write-failure-retry.md`。
- 引導完成紀錄與「引導已完成但餐點庫檔不存在」的判斷：見 `12-onboarding.md`；讀取失敗的錯誤畫面（US-07 AC6–AC8）：見 `15a-load-error-reset.md`；「找不到餐點資料」（US-07 AC12）：見 `15b-data-missing.md`。
- 主畫面的窄版版面（轉盤與清單上下排）與視窗最小尺寸：見 `16a-window-narrow-layout.md`。本 Issue 只負責對話框本身的窄版規則。
- 餐點數量上限：PRD Q9 不設上限。
- 價格、店家、照片等額外欄位：PRD §8 排除。
