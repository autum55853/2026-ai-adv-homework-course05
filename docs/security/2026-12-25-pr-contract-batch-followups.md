# 資安檢查：`chore/contract-batch-followups`（契約批次後續清單）

- 日期：2026-12-25
- 審查者：hunger-security（PR 前檢查模式，security-review）
- 範圍：分支 `chore/contract-batch-followups`（從 main `7386608` 切出），唯一變更是新增 `docs/specs/2026-12-25-contract-batch-followups.md`（將 commit 進 public repo）
- 對照：`docs/specs/test-contract.md` v3.1（PR #31 已合併）、Issue #19、#23、#25、#26 的內文、`docs/security/2026-12-25-pr-contract-batch.md`（含第三輪、第四輪增量複查）

## 結論：通過

文件沒有外洩任何敏感內容。清單裡的每一項都和契約 v3.1 一致，沒有任何一項要 QA 或 Engineer 弱化資安約束。下面另有 1 條建議（不是退回理由）。

## 1. 公開內容

| 項目 | 結果 |
|---|---|
| email | 0 筆 |
| token（`opg_`、`ghp_`、`gho_`、`github_pat_`、`sk-`、`AKIA`、`Bearer`、`xox`、JWT） | 0 筆 |
| 對外網址 | 0 筆 |
| 私人網址（claude.ai、artifact、notion.so、openpencil.dev、figma.com） | 0 筆 |
| 本機絕對路徑（`/home/`、`/Users/`、`C:\`、`/tmp/`、`/mnt/`、`AppData`、暫存目錄） | 0 筆。檔案位置都寫成「分支:repo 相對路徑:行號」 |
| @mention | 0 筆 |
| 人名 | 只有審核者的名字（裁決紀錄），跟先前報告的判斷相同 |

## 2. 與契約 v3.1 是否一致、有沒有弱化

| 清單項目 | 判定 |
|---|---|
| Q-06、Q-07、Q-08：寫入失敗和改名失敗改用故障值 | 改用 `setFaults(app, [...])` 和 `liftFaults(app)`，不再用 chmod、PowerShell 持檔鎖或 `0o555` 權限，跟契約 §4.2.2、§4.3.2 一致。改的只有測試這一端，沒有要 App 增加任何程式路徑 |
| Q-09：`test-overrides.test.ts` 的修改 | 跟契約 §1.1.1 一致：合併順序 #19 → #23 → #25、測試改用中性名稱、打包案例放進全部已知值並斷言 `faults` 是空陣列。另外補了「新值在未打包時被接受」的斷言，兩個方向都有測到，比契約要求更嚴格。這一項落實了 2026-12-25 報告的建議 1 |
| Q-18：替換 `Math.random` 指定結果 | `forceNextResult` 放在 `tests/acceptance/e2e/support/hunger-app.ts`，只用 `page.evaluate` 暫時替換，轉完就還原，跟契約 §4.4.3 一致。它明寫 #23 AC-5 的分布統計必須用真實亂數，所以不會讓隨機性的驗收失效。打包版不會因此多出任何程式路徑（§4.4.1） |
| Q-22：讀取成功時呼叫復原類 | 斷言 `resetMeals()`、`retryLoad()` 回傳 `locked`，檔案清單和位元組都不變，也沒有出現 `hunger-meals.corrupt-*`。跟契約 §3.1.4、#25 AC-20、#26 AC-16 一致 |
| Q-23：讀取失敗時呼叫 `retryMapLog()` | 除了原本的列舉，另外直接呼叫 `retryMapLog()` 並斷言 `locked`。事先放一份損毀的紀錄檔，確認它沒有被改名或刪除，跟契約 §3.1.4、#25 AC-4、#26 AC-5 一致。`retryLoad`、`resetMeals` 在讀取失敗狀態本來就是合法動作，所以 `SAFE` 正規表示式繼續排除它們是對的，不算放寬 |
| Q-04：暫存檔判定 | 寬鬆比對改成契約 §2.6.2 的錨定正規表示式，加上 §2.7 的正式檔清單，比原本更嚴格 |
| Q-01、Q-02、Q-03、Q-11：測試啟動與資料準備 | 改用共用的 `launchApp(plan)`，資料以種子寫入。只動測試這一端，跟契約 §9 一致，App 不會多出讀種子的路徑。§9.6 規定「經畫面新增」本身的驗收測試不得用種子取代，Q-01 有保留這個例外 |
| Q-19：把 #22 AC-14 的測試搬到 #28 | 依裁決 A-02＝A 搬到 #28 的 `narrow-screens.spec.ts`，原有斷言照舊保留。這是搬移，不是刪除或放寬，不違反契約 §1.2 |
| 第 3 節裁決摘要（S-69、S-71、Q-09、A-01） | 跟契約 v3.1 和已通過的資安報告一致 |

## 建議（不是退回理由）

1. **Q-16 建議從「可選」改成「必做」**（#23 分支）：
   - 不一致之處：#23 內文「測試契約」第 31 行規定 main 的 stdout／stderr「也不得出現 Google Maps 網址（含 `encodeURIComponent` 後的名稱）」，但 #23 AC-16 第 106 行只斷言原文「牛肉麵」沒有出現。本清單又把補測這條的 Q-16 標成「可選」，而文件第 7 行對「可選」的說明是「不做也不違反契約」。
   - 為什麼重要：如果 main 的 log 印出 Maps 網址，餐點名稱就會以編碼後的形式外流，這正是 SEC-A #6「紀錄不進 log」要防的情況。現行的測試只比對原文，抓不到這種情況。
   - 為什麼不是漏洞：Engineer 仍然受 #23 第 31 行的規則約束，本清單沒有要求弱化實作。缺的只是對應的測試覆蓋。
   - 建議：把 Q-16 移到 #23 的「必做」欄，並請 Spec 把 #23 AC-16 的 Then 補成「也沒有出現 `encodeURIComponent('牛肉麵')` 和 Google Maps 網址」。另外，契約 §5.10 目前只寫「餐點名稱與紀錄內容」，建議一併註明「含編碼後的名稱與網址」，讓三處說法一致。

## 處理結果

- 建議 1 已採納（Amber 2026-12-25 核准）：本分支把 Q-16 改為 #23 必做項，契約 §5.10 註明 stdout／stderr 也不得含編碼後的名稱與 Google Maps 網址（契約修訂 v3.2）；#23 AC-16 的 Then 於本 PR 合併後以 `gh issue edit` 同步加嚴。這些修改只把限制寫得更嚴，沒有新增暴露面。
