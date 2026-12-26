# 契約批次後續清單（QA 同步／UI/UX 改稿）

> 建立：2026-12-25（Spec Creator）。來源：`docs/specs/test-contract.md` v3.1、PR #31（契約批次，已合併）、GitHub Issue #11–#28（已依契約批次草稿更新）。本檔由契約批次的 decisions 與 UI/UX 待辦整理而來。

## 使用方式

- **QA**：在各 Issue 的 feature branch 同步驗收測試時，做完一項就把該項打勾（`- [x]`）。每項都寫了分支、檔案與行號（行號以 QA 原始 commit 為準，改動後可能位移）、要改成什麼，以及依據的契約條文。標「可選」的是加嚴測試，不做也不違反契約。
- **UI/UX**：另開 UI/UX 分支改設計稿，改完一項打勾；待回覆問題回覆後也打勾，並請主 agent 轉 Spec 更新對應 Issue。
- 依契約 §1.1：Engineer 不得修改 `tests/acceptance/`；測試與契約不一致時回報主 agent。
- **合併順序**：`tests/acceptance/unit/test-overrides.test.ts`（目前在 main）會被 #19、#23、#25 三張修改，必須依 **#19 → #23 → #25** 的順序合併；後合併的分支先 merge main 再加自己的故障值（契約 §1.1.1，見 Q-09）。

## 1. QA 同步清單

### 1.1 各分支要做的項目

| Issue | 分支 | 必做 | 可選 |
|---|---|---|---|
| #11 | `feat/11-period-preselect` | Q-01 | Q-13、Q-14 |
| #12 | `feat/12-add-meal` | Q-01、Q-04 | Q-14 |
| #13 | `feat/13-spin` | Q-01、Q-18 | Q-14 |
| #14 | `feat/14-spin-guard` | Q-01、Q-03 | — |
| #15 | `feat/15-sector-overflow` | Q-02、Q-18 | — |
| #16 | `feat/16-edit-meal` | Q-02、Q-04 | Q-15 |
| #17 | `feat/17-delete-meal` | Q-02、Q-04 | — |
| #18 | `feat/18-duplicate-name` | Q-02、Q-04、Q-10 | Q-15 |
| #19 | `feat/19-write-failure` | Q-02、Q-04、Q-06、Q-09、Q-20 | — |
| #20 | `feat/20-result-per-period` | Q-02、Q-04、Q-05、Q-06、Q-18 | Q-15 |
| #21 | `feat/21-onboarding` | Q-02、Q-04 | Q-12 |
| #22 | `feat/22-open-maps` | Q-02、Q-18、Q-19 | — |
| #23 | `feat/23-map-log` | Q-02、Q-07、Q-09、Q-16、Q-18 | — |
| #24 | `feat/24-map-log-corrupt` | Q-02、Q-18 | — |
| #25 | `feat/25-meals-corrupt` | Q-02、Q-08、Q-09、Q-11、Q-22、Q-23 | — |
| #26 | `feat/26-meals-missing` | Q-02、Q-11、Q-22、Q-23 | Q-17 |
| #27 | `feat/27-narrow-layout` | Q-02 | — |
| #28 | `feat/28-narrow-onboarding-final` | Q-02、Q-19、Q-21 | — |

註：Q-10 由 #18 的 QA 在 #18 分支修改 #12 的 `add-meal.spec.ts`（#12 合併後、#18 開工前）；Q-09 改的是 main 上已合併的測試檔，各自在 #19、#23、#25 分支修改。

### 1.2 逐項內容

- [ ] **Q-01**（#11、#12、#13、#14）#11–#14 改用 §9 種子啟動
  - 改動：改用 tests/acceptance/e2e/support/hunger-app.ts 的 launchApp(plan)：空餐點庫＝完成＋空陣列種子；需要餐點的測試可改用種子（#12 驗收「經畫面新增」本身的測試除外）。
  - 位置：`feat/11-period-preselect:tests/acceptance/e2e/period-tabs.spec.ts:38`；`feat/12-add-meal:tests/acceptance/e2e/add-meal.spec.ts:42`；`feat/12-add-meal:tests/acceptance/e2e/persistence.spec.ts:43`；`feat/13-spin:tests/acceptance/e2e/spin.spec.ts:57`；`feat/13-spin:tests/acceptance/e2e/spin.spec.ts:76`；`feat/14-spin-guard:tests/acceptance/e2e/not-enough.spec.ts:59`；`feat/14-spin-guard:tests/acceptance/e2e/not-enough.spec.ts:78`
  - 依據：契約 §9
- [ ] **Q-02**（#15、#16、#17、#18、#19、#20、#21、#22、#23、#24、#25、#26、#27、#28）#15–#28 的 launchWithMeals 改為種子＋共用模組
  - 改動：各檔改 import 共用 launchApp(plan)（§9.2 參數相容現行 LaunchPlan）；餐點以種子寫入；#21 prepareCompletedUserData、#25 Ctx.seed、#26 Ctx.seedMissing 改為直接寫種子（§9.3）。
  - 位置：`feat/15-sector-overflow:tests/acceptance/e2e/wheel-density.spec.ts:79`；`feat/16-edit-meal:tests/acceptance/e2e/edit-meal.spec.ts:94`；`feat/17-delete-meal:tests/acceptance/e2e/delete-meal.spec.ts:89`；`feat/18-duplicate-name:tests/acceptance/e2e/add-duplicate.spec.ts:107`；`feat/19-write-failure:tests/acceptance/e2e/write-failure.spec.ts:106`；`feat/20-result-per-period:tests/acceptance/e2e/result-lifecycle.spec.ts:117`；`feat/21-onboarding:tests/acceptance/e2e/onboarding.spec.ts:185`；`feat/21-onboarding:tests/acceptance/e2e/onboarding.spec.ts:207`；`feat/22-open-maps:tests/acceptance/e2e/open-maps.spec.ts:125`；`feat/23-map-log:tests/acceptance/e2e/map-log.spec.ts:231`；`feat/24-map-log-corrupt:tests/acceptance/e2e/map-log-backup.spec.ts:264`；`feat/25-meals-corrupt:tests/acceptance/e2e/load-error.spec.ts:237`；`feat/25-meals-corrupt:tests/acceptance/e2e/load-error.spec.ts:361`；`feat/26-meals-missing:tests/acceptance/e2e/data-missing.spec.ts:214`；`feat/26-meals-missing:tests/acceptance/e2e/data-missing.spec.ts:329`；`feat/27-narrow-layout:tests/acceptance/e2e/window.spec.ts:115`；`feat/28-narrow-onboarding-final:tests/acceptance/e2e/light-offline.spec.ts:94`；`feat/28-narrow-onboarding-final:tests/acceptance/e2e/narrow-onboarding.spec.ts:104`；`feat/28-narrow-onboarding-final:tests/acceptance/e2e/narrow-screens.spec.ts:103`
  - 依據：契約 §9
- [ ] **Q-03**（#14）#14 開啟時跳窗的測試改用完成＋空庫種子
  - 改動：#14 not-enough.spec.ts 以「完成＋空陣列」種子啟動，讀開啟時的時段；#21 上線後不受引導影響。
  - 位置：`feat/14-spin-guard:tests/acceptance/e2e/not-enough.spec.ts:171`；`feat/14-spin-guard:tests/acceptance/e2e/not-enough.spec.ts:465`
  - 依據：契約 §9.3
- [ ] **Q-04**（#12、#16、#17、#18、#19、#20、#21）暫存檔判定改用契約 §2.7
  - 改動：把各檔 strayTempEntries／strayEntries 的寬鬆模式換成 §2.6.2 的暫存檔正規表示式與 §2.7 的正式檔清單。
  - 位置：`feat/12-add-meal:tests/acceptance/e2e/persistence.spec.ts:182`；`feat/12-add-meal:tests/acceptance/e2e/persistence.spec.ts:190`；`feat/16-edit-meal:tests/acceptance/e2e/edit-meal.spec.ts:462`；`feat/17-delete-meal:tests/acceptance/e2e/delete-meal.spec.ts:444`；`feat/18-duplicate-name:tests/acceptance/e2e/add-duplicate.spec.ts:499`；`feat/19-write-failure:tests/acceptance/e2e/write-failure.spec.ts:319`；`feat/21-onboarding:tests/acceptance/e2e/onboarding.spec.ts:534`
  - 依據：契約 §2.6.2、§2.7
- [ ] **Q-05**（#20）#20 測試改名
  - 改動：六個測試名稱去掉「額外：」前綴，與 #20 驗收測試欄一致。
  - 位置：`feat/20-result-per-period:tests/acceptance/e2e/result-lifecycle.spec.ts:1320`；`feat/20-result-per-period:tests/acceptance/e2e/result-lifecycle.spec.ts:1347`；`feat/20-result-per-period:tests/acceptance/e2e/result-lifecycle.spec.ts:1371`；`feat/20-result-per-period:tests/acceptance/e2e/result-lifecycle.spec.ts:1411`；`feat/20-result-per-period:tests/acceptance/e2e/result-lifecycle.spec.ts:1462`；`feat/20-result-per-period:tests/acceptance/e2e/result-lifecycle.spec.ts:1492`
  - 依據：契約 §1.1
- [ ] **Q-06**（#19、#20）寫入失敗改用 meals-write
  - 改動：blockWrites／allowWrites 改成 setFaults(app, ["meals-write"])／liftFaults(app)（§4.2.2），不再 chmod；closeApp 前不必再解除權限。
  - 位置：`feat/19-write-failure:tests/acceptance/e2e/write-failure.spec.ts:176`；`feat/19-write-failure:tests/acceptance/e2e/write-failure.spec.ts:21`；`feat/20-result-per-period:tests/acceptance/e2e/result-lifecycle.spec.ts:187`；`feat/20-result-per-period:tests/acceptance/e2e/result-lifecycle.spec.ts:195`
  - 依據：契約 §4.2.2、§4.3
- [ ] **Q-07**（#23）AC-6 改用 maplog-write
  - 改動：lockLogWrites／unlockLogWrites 改成 setFaults(app, ["maplog-write"])／liftFaults(app)。
  - 位置：`feat/23-map-log:tests/acceptance/e2e/map-log.spec.ts:646`；`feat/23-map-log:tests/acceptance/e2e/map-log.spec.ts:651`
  - 依據：契約 §4.3
- [ ] **Q-08**（#25）AC-10 改用 meals-rename
  - 改動：lockMealsFile（PowerShell 持檔鎖／Linux 0o555）改成 setFaults(app, ["meals-rename"])；額外 `改名失敗後排除障礙可再次重新開始` 改用 liftFaults。
  - 位置：`feat/25-meals-corrupt:tests/acceptance/e2e/load-error.spec.ts:576`；`feat/25-meals-corrupt:tests/acceptance/e2e/load-error.spec.ts:616`；`feat/25-meals-corrupt:tests/acceptance/e2e/load-error.spec.ts:1346`
  - 依據：契約 §4.3
- [ ] **Q-09**（#19、#23、#25）test-overrides.test.ts 依 #19 → #23 → #25 順序修改
  - 改動：Amber 2026-12-25 同意由三張的 QA 各在其分支修改 main 上的 tests/acceptance/unit/test-overrides.test.ts，並裁決合併順序 #19 → #23 → #25（契約 §1.1.1）。#19：測試名稱「打包版本一律不覆寫且只認兩個已知故障值」改為中性的「打包版本一律不覆寫且只認已知故障值」，加入 meals-write。#23、#25：先 merge main 取得前一張的修改，再各自加入 maplog-write、meals-rename。每次都要把打包案例改成「所有已知值都放進 HUNGER_TEST_FAULTS、斷言 faults 為空陣列」（資安建議 1），並補「新值在未打包時被接受」的斷言。
  - 位置：`main:tests/acceptance/unit/test-overrides.test.ts:7`；`main:tests/acceptance/unit/test-overrides.test.ts:10`
  - 依據：契約 §1.1.1、§4.3.1
- [ ] **Q-10**（#18）改寫 #12 AC-17 測試
  - 改動：#12 合併後、#18 開工前，QA 在 #18 分支把 add-meal.spec.ts 的 AC-17 測試改為「進入修改既有餐點」；persistence.spec.ts 經查不需改。
  - 位置：`feat/12-add-meal:tests/acceptance/e2e/add-meal.spec.ts:731`；`feat/12-add-meal:tests/acceptance/e2e/add-meal.spec.ts:751`；`feat/12-add-meal:tests/acceptance/e2e/add-meal.spec.ts:782`
  - 依據：契約 §1.1
- [ ] **Q-11**（#25、#26）#25／#26 的有效檔改用種子並可直接改種子物件
  - 改動：mutateMeals 改為直接修改 §2.2 種子物件（不再遞迴找字串），錯誤訊息「JSON 結構沒有契約」移除。
  - 位置：`feat/25-meals-corrupt:tests/acceptance/e2e/load-error.spec.ts:880`
  - 依據：契約 §2.2、§9.3
- [ ] **Q-12**（#21）補測設定檔損毀＋空餐點庫（可選）
  - 改動：有了 §2.2 種子即可造出，建議在 onboarding.spec.ts 補一個對應錯誤表該列的測試（並由 Spec 補 AC；可選）。
  - 位置：`feat/21-onboarding:tests/acceptance/e2e/onboarding.spec.ts`
  - 依據：契約 §2.2、§2.3
- [ ] **Q-13**（#11）tabOf／selectedLabels 加 aria-selected（可選）
  - 改動：選中判斷加上 aria-selected="true"（§7.2），保留底色斷言。
  - 位置：`feat/11-period-preselect:tests/acceptance/e2e/period-tabs.spec.ts:79`；`feat/11-period-preselect:tests/acceptance/e2e/period-tabs.spec.ts:84`
  - 依據：契約 §7.2
- [ ] **Q-14**（#11、#12、#13）改用契約定位（徽章、aria-invalid、結果區）（可選）
  - 改動：徽章改用 getByTestId("period-badge")；紅框加 aria-invalid 斷言；結果改讀 result-announcer、結果區改用 getByTestId("result-area")。現行啟發式仍成立，加嚴為可選。
  - 位置：`feat/11-period-preselect:tests/acceptance/e2e/period-tabs.spec.ts`；`feat/12-add-meal:tests/acceptance/e2e/add-meal.spec.ts`；`feat/13-spin:tests/acceptance/e2e/spin.spec.ts`
  - 依據：契約 §7.1.4、§7.2、§7.5
- [ ] **Q-15**（#16、#18、#20）補測「前後都不足不跳窗」（可選）
  - 改動：現行測試刻意避開；規則定案後可補負向斷言（例如 #20 AC-9 刪結果本身後不應跳窗，現行以 dismissAnyPopup 寬鬆處理）。
  - 位置：`feat/20-result-per-period:tests/acceptance/e2e/result-lifecycle.spec.ts（AC-9）`
  - 依據：#14 規則 2（操作前 ≥ 3、操作後 < 3）
- [ ] **Q-16**（#23）AC-16 加查編碼後名稱與網址（必做，Amber 2026-12-25 依資安建議改為必做）
  - 改動：stdout／stderr 也不得含 encodeURIComponent(名稱) 與 Google Maps 網址（#23 AC-16 已同步加嚴）。
  - 位置：`feat/23-map-log:tests/acceptance/e2e/map-log.spec.ts`（測試「main 的 stdout 與 stderr 不含餐點名稱」）
  - 依據：契約 §5.10（v3.2）、SEC-A #6
- [ ] **Q-17**（#26）重新開始後設定檔位元組不變（可選）
  - 改動：「設定檔仍記為已完成」改為比對位元組不變。
  - 位置：`feat/26-meals-missing:tests/acceptance/e2e/data-missing.spec.ts（AC-3 相關斷言）`
  - 依據：契約 §2.3.3
- [ ] **Q-18**（#13、#15、#20、#22、#23、#24）spinUntil 改為替換 Math.random 指定結果（A-01＝B）
  - 改動：在 tests/acceptance/e2e/support/hunger-app.ts 新增 forceNextResult(page, k, n)：以 page.evaluate 把 Math.random 換成回傳 (k + 0.5) / n 的函式，轉完還原。各檔「需要特定結果」的 spinUntil 改成 forceNextResult 後只轉一次：spin.spec.ts:379、result-lifecycle.spec.ts:504、open-maps.spec.ts:375、map-log.spec.ts:461、map-log-backup.spec.ts:474；wheel-density.spec.ts AC-3（:645，要結果是第 30 個）改用 forceNextResult(page, 29, 30)。不需要特定結果的測試維持真實亂數；#23 AC-5 的分布統計（45 次）必須維持真實亂數，不可替換。
  - 位置：`feat/13-spin:tests/acceptance/e2e/spin.spec.ts:379`；`feat/20-result-per-period:tests/acceptance/e2e/result-lifecycle.spec.ts:504`；`feat/22-open-maps:tests/acceptance/e2e/open-maps.spec.ts:375`；`feat/23-map-log:tests/acceptance/e2e/map-log.spec.ts:461`；`feat/24-map-log-corrupt:tests/acceptance/e2e/map-log-backup.spec.ts:474`；`feat/15-sector-overflow:tests/acceptance/e2e/wheel-density.spec.ts:645`
  - 依據：契約 §4.4
- [ ] **Q-19**（#22、#28）把 #22 AC-14 測試搬到 #28（A-02＝A）
  - 改動：feat/22-open-maps：刪除 open-maps.spec.ts:1010 的 `窄版開地圖失敗提示不蓋住結果卡`（同分支追加 commit）。feat/28-narrow-onboarding-final：在 narrow-screens.spec.ts 新增同名測試，以共用 launchApp 啟動並直接把外框設為 480×600（#27 已有窄版主畫面，不必先寬版開再縮），fakeOpenExternal(app, "fail") 後轉出結果再點擊；沿用原測試的斷言（提示在結果卡正上方且矩形不重疊、「複製餐點名稱」「關閉」可見可按、只有垂直捲軸）。narrow-screens.spec.ts 既有的 AC-2 總走查保留不動。
  - 位置：`feat/22-open-maps:tests/acceptance/e2e/open-maps.spec.ts:1010`；`feat/28-narrow-onboarding-final:tests/acceptance/e2e/narrow-screens.spec.ts`
  - 依據：契約 §6.2.4、§9
- [ ] **Q-20**（#19）#19 依 DC-05＝B、DC-06＝A 更新 write-failure.spec.ts
  - 改動：write-failure.spec.ts：:74 旁新增 SAVE_FAILED_BODY_NARROW =「你輸入的內容還在。可以按「重試」再存一次，或取消。」；:78 旁新增 deleteFailedBodyNarrow(name, labels) =「「name」仍在 labels.join(與)。可以重試，或取消。」；:467 expectSaveFailed 與 :479 expectDeleteFailed 依 window.innerWidth < 640 選寬或窄版文字；AC-6 測試（:1055）改為斷言窄版文字；AC-5 測試（:994）維持寬版不變。新增 AC-11 測試 `刪除失敗時確認框其餘內容不變`：寬版與外框 480×600 各一次，斷言失敗後說明、時段標籤、兩條不足提醒、「只想讓它離開某個時段？請改用「編輯」取消勾選。」仍在。DC-01～DC-04、DC-07、DC-09 選 A，不需改測試。
  - 位置：`feat/19-write-failure:tests/acceptance/e2e/write-failure.spec.ts:74`；`feat/19-write-failure:tests/acceptance/e2e/write-failure.spec.ts:78`；`feat/19-write-failure:tests/acceptance/e2e/write-failure.spec.ts:467`；`feat/19-write-failure:tests/acceptance/e2e/write-failure.spec.ts:479`；`feat/19-write-failure:tests/acceptance/e2e/write-failure.spec.ts:1055`
  - 依據：契約 §6.2.6、§7.9
- [ ] **Q-21**（#28）#28 補窄版步驟 2 內文斷言
  - 改動：narrow-onboarding.spec.ts:76 的 STEPS 為步驟 2 加窄版內文「每個時段至少要 3 個餐點才能轉盤。按「新增〇〇餐點」輸入名稱（最多 8 個字）並勾選適合的時段；同一個餐點可以勾好幾個時段，不用重複輸入。」（〇〇代入目前時段），在 AC-1 測試斷言；移除檔頭 :23 的「窄版不斷言內文」說明。步驟 1、3 依 DC-07、DC-09＝A 不斷言窄版專屬文字（若要斷言就用 #21 的文字）。
  - 位置：`feat/28-narrow-onboarding-final:tests/acceptance/e2e/narrow-onboarding.spec.ts:76`；`feat/28-narrow-onboarding-final:tests/acceptance/e2e/narrow-onboarding.spec.ts:23`
  - 依據：#28 規則「窄版步驟 2 的內文」
- [ ] **Q-22**（#25、#26）新增「讀取成功時呼叫復原類被拒絕」測試
  - 改動：feat/25-meals-corrupt 的 load-error.spec.ts 新增 `讀取成功時呼叫復原類 API 被拒絕且不動任何檔案`：以有效種子啟動到主畫面，記下 userData 的檔案清單與每個檔案的位元組（§2.7.4 涵蓋的名稱），在 renderer 呼叫 window.hunger.resetMeals() 與 retryLoad()，斷言都回傳 {ok:false, error:"locked"}、清單與位元組不變、沒有出現 hunger-meals.corrupt-* 舊檔。feat/26-meals-missing 的 data-missing.spec.ts 新增 `讀取成功時呼叫重新開始被拒絕且不建立空白餐點庫`：同樣起始狀態呼叫 resetMeals()，斷言 locked，且 hunger-meals.json 位元組不變、餐點清單照舊。
  - 位置：`feat/25-meals-corrupt:tests/acceptance/e2e/load-error.spec.ts`；`feat/26-meals-missing:tests/acceptance/e2e/data-missing.spec.ts`
  - 依據：契約 §3.1.4
- [ ] **Q-23**（#25、#26）拒絕所有寫入的測試另外直接呼叫 retryMapLog()
  - 改動：load-error.spec.ts 的 `讀取失敗畫面期間拒絕所有寫入`（:1000）與 data-missing.spec.ts 的 `找不到資料畫面期間拒絕所有寫入`（:924）：callWriteApis 維持原本的列舉，另外在 renderer 直接呼叫 window.hunger.retryMapLog()，斷言回傳 {ok:false, error:"locked"}；搭配既有的「資料目錄沒有新增或修改檔案」斷言，並先在 beforeLaunch 放一份損毀的 hunger-map-log.json，確認它沒有被改名或刪除。SAFE 正規表示式不需要改（retryLoad／resetMeals 仍要排除，它們在讀取失敗狀態是合法動作）。
  - 位置：`feat/25-meals-corrupt:tests/acceptance/e2e/load-error.spec.ts:697`；`feat/25-meals-corrupt:tests/acceptance/e2e/load-error.spec.ts:1000`；`feat/26-meals-missing:tests/acceptance/e2e/data-missing.spec.ts:595`；`feat/26-meals-missing:tests/acceptance/e2e/data-missing.spec.ts:924`
  - 依據：契約 §3.1.4

## 2. UI/UX 改稿清單

### 2.1 改稿（9 項）

- [ ] **UX-01** 稿 35、36、47、49：名稱欄說明改成長版「最多 8 個字（含空格與符號；組合的表情符號算 1 個字）」，取代「最多 8 個字，emoji 也算 1 個字」（依據：DC-01＝A）
- [ ] **UX-02** 稿 36：時段下方說明改為「原本：午餐。只有按「儲存」才會套用變更；取消則維持原樣。」（取代「原本的時段：午餐」）（依據：DC-02＝A）
- [ ] **UX-03** 稿 48：輔助文字改為「名稱會維持「Subway」。把名稱改成不重複，就會回到「新增餐點」」（取代「改成不重複的名稱」），與 README §8.8、稿 33 一致（依據：DC-04＝A）
- [ ] **UX-04** 稿 28：刪除失敗狀態補回確認框原本的內容：「刪除後宵夜只剩 0 個，還差 3 個才能轉盤」紅框（含「午餐會剩 11 個，仍可轉盤。」）與「只想讓它離開某個時段？請改用「編輯」取消勾選。」；錯誤框維持在最上方（依據：DC-06＝A）
- [ ] **UX-05** 稿 51：同 UX-04，補回不足提醒紅框與編輯提示；錯誤框內文維持窄版短文字「「鮮蝦餛飩麵」仍在午餐與宵夜。可以重試，或取消。」（依據：DC-06＝A、DC-05＝B）
- [ ] **UX-06** 稿 49、51：內文不改（窄版短文字已是定案）。建議在 README §4.6／§4.7 或 §8.3 補一句：「對話框窄版（視窗內容寬 < 640）時，寫入失敗的內文改用稿 49、51 的短文字」，讓文字規格與畫稿一致（依據：DC-05＝B）
- [ ] **UX-07** 稿 53：步驟 1 內文改為 #21 的文字「Hunger 開啟時會依電腦時間自動選好時段（例如 12:00 會停在「午餐」），你也可以隨時點這裡切換。數字是該時段目前的餐點數。」（依據：DC-07＝A）
- [ ] **UX-08** 稿 55：步驟 3 標題改為「轉盤決定」，內文改為 #21 的文字「補滿 3 個餐點後，按結果區右邊的「轉盤！」，Hunger 會隨機選出一個。點結果的左半邊，就會用瀏覽器開啟 Google Maps 搜尋這個餐點。之後可從右上角「操作引導」再看一次。」（依據：DC-09＝A）
- [ ] **UX-09** 稿 54：不改稿（窄版步驟 2 內文「按「新增〇〇餐點」」已是定案）。建議在 README §8.3「首次使用引導」補一句：窄版步驟 2 的內文改寫成「新增〇〇餐點」（依據：DC-08＝B）

- 不需改稿：DC-03＝A，稿 22、50 已經是定案畫法，Issue #17 補了文字說明。

### 2.2 待回覆問題（11 項）

- [x] **U-01**（#15）轉盤鍵盤檢視剛取得焦點時的初始位置，以及到頭（第 1 個按 ←、第 N 個按 →）是否循環——**已同步（2026-12-25）**：Amber 裁決同意推薦（design README §8.5「鍵盤」）→ #15 規則「起點與循環」＋AC-10
- [x] **U-02**（#11）時段分頁到頭（早餐按 ←、宵夜按 →）是否循環——**已同步（2026-12-25）**：Amber 裁決同意推薦（design README §4.10）→ #11 規則「分頁到頭循環」＋AC-7
- [x] **U-03**（#16）編輯時使用者把名稱清空後，欄位要不要顯示紅字錯誤（§4.6 只定義預設狀態不顯示）——**已同步（2026-12-25）**：Amber 裁決同意推薦（design README §4.6）→ #16 規則「名稱清空時不顯示紅字」＋AC-15
- [x] **U-04**（#17）刪除成功後焦點要去哪裡（被刪的列已不存在）——**已同步（2026-12-25）**：Amber 裁決同意推薦（design README §4.10）→ #17 規則「刪除成功後的焦點」＋AC-10（U-05 刪除情境 AC-11）
- [x] **U-05**（#14、#16、#17、#18、#20）儲存或刪除造成不足彈窗，關閉彈窗後焦點要去哪裡（觸發的按鈕可能已不存在）——**已同步（2026-12-25）**：Amber 裁決同意推薦（design README §4.10）→ #14 規則＋AC-10、#16 AC-16、#17 AC-11、#18 AC-18、#20 AC-18；#18「稍後再說」關閉後的焦點設計未明定觸發元素，暫不驗收（待 UI/UX 確認）
- [x] **U-06**（#22）確認「找不到這個餐點，請再轉一次」的文字（Amber 2026-12-25 裁決定案）——**已同步（2026-12-25）**：U-06→#22 AC-13（含 S-1）、U-07→#21 AC-15／#28 AC-11（含 S-2）
- [x] **U-07**（#21、#28）引導顯示時改變視窗尺寸，說明卡與聚光要不要即時重新定位——**已同步（2026-12-25）**：U-06→#22 AC-13（含 S-1）、U-07→#21 AC-15／#28 AC-11（含 S-2）
- [x] **U-08**【#28 開工前必答】（#28）目前時段已有 3 個以上時從「操作引導」重看，窄版步驟 2 的目標「新增〇〇餐點」不存在，這時要指向哪裡（可參考：改指清單標題的「新增餐點」並先捲到畫面中央）——**已同步（2026-12-25）**：Amber 裁決改指清單標題「新增餐點」並先捲到畫面中央（design README §8.3、稿 61），#28 內文與 AC-10 已更新；同批同步 U-07＋資安 S-2（#21 AC-15、#28 AC-11）與 U-06＋S-1（#22 AC-13），QA 另依 qa-sync 補測試
- [x] **U-09**（#25、#26）錯誤頁窄版的按鈕尺寸是否另定（目前以 §3.3 的按鈕高度為準）——**已同步（2026-12-25）**：Amber 裁決同意推薦（design README §8.3「錯誤頁」）→ #25 規則＋AC-9 修訂、#26 規則＋AC-6 修訂（按鈕高 44、寬撐滿卡片內容寬）
- [x] **U-10**（#13）確認寫字模式轉盤的 aria-label「〇〇轉盤，N 個餐點」（暫定；設計只定義了不寫字模式的文字）——**已同步（2026-12-25）**：Amber 裁決同意推薦（design README §8.5「鍵盤」）→ #13 規則「寫字模式轉盤的 aria-label」＋AC-14
- [x] **U-11**（#19）確認刪除失敗內文列出 3 個以上時段時的連接方式「早餐、午餐與宵夜」（暫定）——**已同步（2026-12-25）**：Amber 裁決同意推薦（design README §4.7）→ #19 規則「刪除失敗內文列出多個時段的連接詞」＋AC-12

## 3. 裁決摘要

| ID | 決定 | 影響 Issue |
|---|---|---|
| A-01 轉盤亂數如何讓測試可控 | B：Math.random 當下取用、測試替換 | #13、#15、#20、#22、#23、#24 |
| A-02 #22 AC-14 窄版開地圖失敗提示放哪張 | A：把 AC-14 移到 #28 | #22、#28 |
| DC-01 名稱欄說明文字長短版 | A：統一長版 | #12、#16、#19 |
| DC-02 編輯表單時段下方說明 | A：依 Issue／設計稿 20 | #16 |
| DC-03 仍可轉盤的行放在紅框內或外 | A：依設計稿 | #17 |
| DC-04 字面不同時的名稱欄輔助文字 | A：依 README §8.8／Issue | #18 |
| DC-05 窄版寫入失敗的內文 | B：窄版用短文案 | #19 |
| DC-06 刪除失敗時確認框其餘內容 | A：保留原內容、只加錯誤框 | #19 |
| DC-07 窄版引導步驟 1 內文 | A：窄版沿用 #21 文案 | #21、#28 |
| DC-08 窄版引導步驟 2 內文 | B：窄版改為「按「新增〇〇餐點」」 | #28 |
| DC-09 窄版引導步驟 3 標題與內文 | A：窄版沿用 #21 | #28 |
| S-02 資料檔版本鍵 | 三個資料檔統一用 `"version": 1`（不用 schemaVersion） | #12、#21、#23、#25、#26 |
| Q-09 test-overrides.test.ts | 由 #19、#23、#25 的 QA 各在其分支修改；合併順序 #19 → #23 → #25；#19 改中性測試名稱；打包案例放入全部已知值並斷言 faults 為空 | #19、#23、#25 |
| U-08 窄版步驟 2 目標不存在 | 已定案（2026-12-25）：改指清單標題「新增餐點」並先捲到畫面中央，內文用桌面步驟 2；已同步 #28 | #28 |
| U-01 轉盤鍵盤檢視起點與循環 | 已定案（2026-12-25）：剛聚焦不選扇區、不顯示標籤；第一次 →／↓ 選第 1 個、←／↑ 選第 N 個；到頭循環；離開後重新從未選開始；已同步 #15 AC-10 | #15 |
| U-02 時段分頁到頭 | 已定案（2026-12-25）：循環（宵夜 → 早餐、早餐 ← 宵夜），←／→ 只移焦點、Enter／Space 才選取；已同步 #11 AC-7 | #11 |
| U-03 編輯時名稱清空 | 已定案（2026-12-25）：不顯示紅字、不設 `aria-invalid`，只在按鈕旁顯示「名稱不可空白」；已同步 #16 AC-15 | #16 |
| U-04 刪除成功後的焦點 | 已定案（2026-12-25）：下一列「刪除」→ 上一列「刪除」→ 清單標題「新增餐點」；已同步 #17 AC-10 | #17 |
| U-05 不足彈窗關閉後的焦點 | 已定案（2026-12-25）：觸發元素還在就回到它；不在時編輯造成 → 相鄰列「編輯」、刪除造成 → 依 U-04；彈窗「新增〇〇餐點」開的表單關閉後 → 結果區「新增〇〇餐點」；已同步 #14 AC-10、#16 AC-16、#17 AC-11、#18 AC-18、#20 AC-18 | #14、#16、#17、#18、#20 |
| U-09 錯誤頁窄版按鈕尺寸 | 已定案（2026-12-25）：不另定，高 44、寬撐滿卡片內容寬；已同步 #25 AC-9、#26 AC-6 | #25、#26 |
| U-10 寫字模式轉盤 aria-label | 已定案（2026-12-25）：「〇〇轉盤，N 個餐點」，不加方向鍵提示；不足 3 個的虛線佔位同格式；已同步 #13 AC-14 | #13 |
| U-11 刪除失敗列多個時段 | 已定案（2026-12-25）：「A與B」「A、B與C」「早餐、午餐、晚餐與宵夜」，寬窄版皆適用；已同步 #19 AC-12 | #19 |
| S-69 復原類在讀取成功狀態 | `retryLoad()`、`resetMeals()` 回傳 `{ ok: false, error: 'locked' }`，不改名、不建檔、不寫任何檔（#25 AC-20、#26 AC-16） | #25、#26 |
| S-71 retryMapLog 在讀取失敗狀態 | 回傳 `{ ok: false, error: 'locked' }`，不動任何檔案（SEC-C #2；#25 AC-4、#26 AC-5） | #24、#25、#26 |
