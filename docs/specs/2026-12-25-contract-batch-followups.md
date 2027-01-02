# 契約批次後續清單（QA 同步／UI/UX 改稿）

> 建立：2026-12-25（Spec Creator）。來源：`docs/specs/test-contract.md` v3.1、PR #31（契約批次，已合併）、GitHub Issue #11–#28（已依契約批次草稿更新）。本檔由契約批次的 decisions 與 UI/UX 待辦整理而來。
> 回填：2026-12-28（Spec Creator 第二輪）：Q-01～Q-09、Q-11～Q-23 依各 feature branch 的 commit 實測勾選（每項附 SHA）；Q-10 未完成；UX-01～UX-09 對照 PR #33 勾選。第二輪新增的待決事項與交 QA 待辦見第 4 節。
> 回填：2026-12-28（Spec Creator 第三輪）：4.3 的 Q-24～Q-30 依 `git log origin/main..origin/feat/<N>`、PR #46（已合併）實測勾選（每項附 SHA）；資安檢查通過（`docs/security/2026-12-28-qa-q24-q30.md`）。Q-10 以 `gh issue view` 重查仍未完成。
> 回填：2026-12-29（Spec Creator 第四輪）：5.3 的 Q-31 與 5.4 的 S-31a～S-31c、S-01～S-12 全部勾選（已處理者附查證依據）；契約升 v3.8（Amber 2026-12-29 核准，已隨 PR #50 合併）；新增交 QA 待辦 Q-32，見第 6 節。
> 回填：2026-12-30（Spec Creator，#12 合併後）：第 9 節回填 §8.3、§8.4 與 #12 資安殘餘風險：AC-19 水平捲軸歸屬（Amber 已裁決，契約升 v3.11 §6.2.7，已核准（Amber 2026-12-30））、Engineer 自行決定的 5 點（S-19）、同類捲軸措辭要不要比照（S-20）、名稱的零寬／bidi 字元（S-21），三項皆已裁決（Amber 2026-12-30：S-19 全部照現況、S-20 只做 #12／#13 不擴大、S-21 不收緊記為已知限制）、Windows 上 userData 路徑是檔案的行為紀錄。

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

- [x] **Q-01**（#11、#12、#13、#14）#11–#14 改用 §9 種子啟動
  - 改動：改用 tests/acceptance/e2e/support/hunger-app.ts 的 launchApp(plan)：空餐點庫＝完成＋空陣列種子；需要餐點的測試可改用種子（#12 驗收「經畫面新增」本身的測試除外）。
  - 位置：`feat/11-period-preselect:tests/acceptance/e2e/period-tabs.spec.ts:38`；`feat/12-add-meal:tests/acceptance/e2e/add-meal.spec.ts:42`；`feat/12-add-meal:tests/acceptance/e2e/persistence.spec.ts:43`；`feat/13-spin:tests/acceptance/e2e/spin.spec.ts:57`；`feat/13-spin:tests/acceptance/e2e/spin.spec.ts:76`；`feat/14-spin-guard:tests/acceptance/e2e/not-enough.spec.ts:59`；`feat/14-spin-guard:tests/acceptance/e2e/not-enough.spec.ts:78`
  - 依據：契約 §9
  - 完成（2026-12-28 Spec 以 `git log origin/main..origin/feat/<N>` 實測）：#11 9e0e3cd、#12 1f4b049、#13 6c2e0c5、#14 8545d2a
- [x] **Q-02**（#15、#16、#17、#18、#19、#20、#21、#22、#23、#24、#25、#26、#27、#28）#15–#28 的 launchWithMeals 改為種子＋共用模組
  - 改動：各檔改 import 共用 launchApp(plan)（§9.2 參數相容現行 LaunchPlan）；餐點以種子寫入；#21 prepareCompletedUserData、#25 Ctx.seed、#26 Ctx.seedMissing 改為直接寫種子（§9.3）。
  - 位置：`feat/15-sector-overflow:tests/acceptance/e2e/wheel-density.spec.ts:79`；`feat/16-edit-meal:tests/acceptance/e2e/edit-meal.spec.ts:94`；`feat/17-delete-meal:tests/acceptance/e2e/delete-meal.spec.ts:89`；`feat/18-duplicate-name:tests/acceptance/e2e/add-duplicate.spec.ts:107`；`feat/19-write-failure:tests/acceptance/e2e/write-failure.spec.ts:106`；`feat/20-result-per-period:tests/acceptance/e2e/result-lifecycle.spec.ts:117`；`feat/21-onboarding:tests/acceptance/e2e/onboarding.spec.ts:185`；`feat/21-onboarding:tests/acceptance/e2e/onboarding.spec.ts:207`；`feat/22-open-maps:tests/acceptance/e2e/open-maps.spec.ts:125`；`feat/23-map-log:tests/acceptance/e2e/map-log.spec.ts:231`；`feat/24-map-log-corrupt:tests/acceptance/e2e/map-log-backup.spec.ts:264`；`feat/25-meals-corrupt:tests/acceptance/e2e/load-error.spec.ts:237`；`feat/25-meals-corrupt:tests/acceptance/e2e/load-error.spec.ts:361`；`feat/26-meals-missing:tests/acceptance/e2e/data-missing.spec.ts:214`；`feat/26-meals-missing:tests/acceptance/e2e/data-missing.spec.ts:329`；`feat/27-narrow-layout:tests/acceptance/e2e/window.spec.ts:115`；`feat/28-narrow-onboarding-final:tests/acceptance/e2e/light-offline.spec.ts:94`；`feat/28-narrow-onboarding-final:tests/acceptance/e2e/narrow-onboarding.spec.ts:104`；`feat/28-narrow-onboarding-final:tests/acceptance/e2e/narrow-screens.spec.ts:103`
  - 依據：契約 §9
  - 完成（2026-12-28 Spec 以 `git log origin/main..origin/feat/<N>` 實測）：#15 85740cc、#16 b042b90、#17 80f71da、#18 8e1a508、#19 ea1f5d0、#20 810f090、#21 36e7c16、#22 4d4bc08、#23 f44ebd1、#24 38248ad、#25 e5a2886、#26 9fcf44f、#27 8eb7aa0、#28 5c74c67
- [x] **Q-03**（#14）#14 開啟時跳窗的測試改用完成＋空庫種子
  - 改動：#14 not-enough.spec.ts 以「完成＋空陣列」種子啟動，讀開啟時的時段；#21 上線後不受引導影響。
  - 位置：`feat/14-spin-guard:tests/acceptance/e2e/not-enough.spec.ts:171`；`feat/14-spin-guard:tests/acceptance/e2e/not-enough.spec.ts:465`
  - 依據：契約 §9.3
  - 完成（2026-12-28 Spec 以 `git log origin/main..origin/feat/<N>` 實測）：#14 412ddac
- [x] **Q-04**（#12、#16、#17、#18、#19、#20、#21）暫存檔判定改用契約 §2.7
  - 改動：把各檔 strayTempEntries／strayEntries 的寬鬆模式換成 §2.6.2 的暫存檔正規表示式與 §2.7 的正式檔清單。
  - 位置：`feat/12-add-meal:tests/acceptance/e2e/persistence.spec.ts:182`；`feat/12-add-meal:tests/acceptance/e2e/persistence.spec.ts:190`；`feat/16-edit-meal:tests/acceptance/e2e/edit-meal.spec.ts:462`；`feat/17-delete-meal:tests/acceptance/e2e/delete-meal.spec.ts:444`；`feat/18-duplicate-name:tests/acceptance/e2e/add-duplicate.spec.ts:499`；`feat/19-write-failure:tests/acceptance/e2e/write-failure.spec.ts:319`；`feat/21-onboarding:tests/acceptance/e2e/onboarding.spec.ts:534`
  - 依據：契約 §2.6.2、§2.7
  - 完成（2026-12-28 Spec 以 `git log origin/main..origin/feat/<N>` 實測）：#12 45e07b9、#16 d40acbc、#17 a3e8236、#18 cb8e974、#19 67445d3、#21 4444064；#20 不需改：`result-lifecycle.spec.ts` 自 QA 原始 commit 3d6f824 起就沒有暫存檔判定（`git show` 查無 stray／`.tmp` 比對），§1.1 表把 #20 列入 Q-04 屬清單誤列
- [x] **Q-05**（#20）#20 測試改名
  - 改動：六個測試名稱去掉「額外：」前綴，與 #20 驗收測試欄一致。
  - 位置：`feat/20-result-per-period:tests/acceptance/e2e/result-lifecycle.spec.ts:1320`；`feat/20-result-per-period:tests/acceptance/e2e/result-lifecycle.spec.ts:1347`；`feat/20-result-per-period:tests/acceptance/e2e/result-lifecycle.spec.ts:1371`；`feat/20-result-per-period:tests/acceptance/e2e/result-lifecycle.spec.ts:1411`；`feat/20-result-per-period:tests/acceptance/e2e/result-lifecycle.spec.ts:1462`；`feat/20-result-per-period:tests/acceptance/e2e/result-lifecycle.spec.ts:1492`
  - 依據：契約 §1.1
  - 完成（2026-12-28 Spec 以 `git log origin/main..origin/feat/<N>` 實測）：#20 ebd79d8
- [x] **Q-06**（#19、#20）寫入失敗改用 meals-write
  - 改動：blockWrites／allowWrites 改成 setFaults(app, ["meals-write"])／liftFaults(app)（§4.2.2），不再 chmod；closeApp 前不必再解除權限。
  - 位置：`feat/19-write-failure:tests/acceptance/e2e/write-failure.spec.ts:176`；`feat/19-write-failure:tests/acceptance/e2e/write-failure.spec.ts:21`；`feat/20-result-per-period:tests/acceptance/e2e/result-lifecycle.spec.ts:187`；`feat/20-result-per-period:tests/acceptance/e2e/result-lifecycle.spec.ts:195`
  - 依據：契約 §4.2.2、§4.3
  - 完成（2026-12-28 Spec 以 `git log origin/main..origin/feat/<N>` 實測）：#19 e4e4b58、#20 37ac08e
- [x] **Q-07**（#23）AC-6 改用 maplog-write
  - 改動：lockLogWrites／unlockLogWrites 改成 setFaults(app, ["maplog-write"])／liftFaults(app)。
  - 位置：`feat/23-map-log:tests/acceptance/e2e/map-log.spec.ts:646`；`feat/23-map-log:tests/acceptance/e2e/map-log.spec.ts:651`
  - 依據：契約 §4.3
  - 完成（2026-12-28 Spec 以 `git log origin/main..origin/feat/<N>` 實測）：#23 5c20b52
- [x] **Q-08**（#25）AC-10 改用 meals-rename
  - 改動：lockMealsFile（PowerShell 持檔鎖／Linux 0o555）改成 setFaults(app, ["meals-rename"])；額外 `改名失敗後排除障礙可再次重新開始` 改用 liftFaults。
  - 位置：`feat/25-meals-corrupt:tests/acceptance/e2e/load-error.spec.ts:576`；`feat/25-meals-corrupt:tests/acceptance/e2e/load-error.spec.ts:616`；`feat/25-meals-corrupt:tests/acceptance/e2e/load-error.spec.ts:1346`
  - 依據：契約 §4.3
  - 完成（2026-12-28 Spec 以 `git log origin/main..origin/feat/<N>` 實測）：#25 42fcb62
- [x] **Q-09**（#19、#23、#25）test-overrides.test.ts 依 #19 → #23 → #25 順序修改
  - 改動：Amber 2026-12-25 同意由三張的 QA 各在其分支修改 main 上的 tests/acceptance/unit/test-overrides.test.ts，並裁決合併順序 #19 → #23 → #25（契約 §1.1.1）。#19：測試名稱「打包版本一律不覆寫且只認兩個已知故障值」改為中性的「打包版本一律不覆寫且只認已知故障值」，加入 meals-write。#23、#25：先 merge main 取得前一張的修改，再各自加入 maplog-write、meals-rename。每次都要把打包案例改成「所有已知值都放進 HUNGER_TEST_FAULTS、斷言 faults 為空陣列」（資安建議 1），並補「新值在未打包時被接受」的斷言。
  - 位置：`main:tests/acceptance/unit/test-overrides.test.ts:7`；`main:tests/acceptance/unit/test-overrides.test.ts:10`
  - 依據：契約 §1.1.1、§4.3.1
  - 完成（2026-12-28 Spec 以 `git log origin/main..origin/feat/<N>` 實測）：#19 a3fd6a6 → #23 5ca7951 → #25 76936a8（合併順序 #19 → #23 → #25 仍適用）
- [x] **Q-10**（#18）改寫 #12 AC-17 測試
  - 改動：#12 合併後、#18 開工前，QA 在 #18 分支把 add-meal.spec.ts 的 AC-17 測試改為「進入修改既有餐點」；persistence.spec.ts 經查不需改。
  - 位置：`feat/12-add-meal:tests/acceptance/e2e/add-meal.spec.ts:731`；`feat/12-add-meal:tests/acceptance/e2e/add-meal.spec.ts:751`；`feat/12-add-meal:tests/acceptance/e2e/add-meal.spec.ts:782`
  - 依據：契約 §1.1
  - 完成（2026-12-30，QA 在 `feat/18-duplicate-name` 先 merge main 後修改）：8aacaa0 `tests/acceptance/e2e/add-meal.spec.ts:713` AC-17 改為進入「修改既有餐點」（標題換名、主按鈕「儲存時段」且停用、勾選時段正確、Enter 不關閉、①回到新增）；未動 support/hunger-app.ts。tsc／lint 通過；e2e 因沙盒下載不到 Electron 45 執行檔尚未實跑。
- [x] **Q-11**（#25、#26）#25／#26 的有效檔改用種子並可直接改種子物件
  - 改動：mutateMeals 改為直接修改 §2.2 種子物件（不再遞迴找字串），錯誤訊息「JSON 結構沒有契約」移除。
  - 位置：`feat/25-meals-corrupt:tests/acceptance/e2e/load-error.spec.ts:880`
  - 依據：契約 §2.2、§9.3
  - 完成（2026-12-28 Spec 以 `git log origin/main..origin/feat/<N>` 實測）：#25 63bec2f；#26 不需另改：原始 commit a7f32eb 就沒有 `mutateMeals`，Q-02 的 9fcf44f 已改為 `Ctx.seedMissing()` 直接寫種子
- [x] **Q-12**（#21）補測設定檔損毀＋空餐點庫（可選）
  - 改動：有了 §2.2 種子即可造出，建議在 onboarding.spec.ts 補一個對應錯誤表該列的測試（並由 Spec 補 AC；可選）。
  - 位置：`feat/21-onboarding:tests/acceptance/e2e/onboarding.spec.ts`
  - 依據：契約 §2.2、§2.3
  - 完成（2026-12-28 Spec 以 `git log origin/main..origin/feat/<N>` 實測）：#21 6743a1c（測試 `設定檔損毀且餐點庫為空時顯示引導且餐點庫不受影響`；Issue #21 AC-16 由 Spec 於 2026-12-28 補上）
- [x] **Q-13**（#11）tabOf／selectedLabels 加 aria-selected（可選）
  - 改動：選中判斷加上 aria-selected="true"（§7.2），保留底色斷言。
  - 位置：`feat/11-period-preselect:tests/acceptance/e2e/period-tabs.spec.ts:79`；`feat/11-period-preselect:tests/acceptance/e2e/period-tabs.spec.ts:84`
  - 依據：契約 §7.2
  - 完成（2026-12-28 Spec 以 `git log origin/main..origin/feat/<N>` 實測）：#11 293493b
- [x] **Q-14**（#11、#12、#13）改用契約定位（徽章、aria-invalid、結果區）（可選）
  - 改動：徽章改用 getByTestId("period-badge")；紅框加 aria-invalid 斷言；結果改讀 result-announcer、結果區改用 getByTestId("result-area")。現行啟發式仍成立，加嚴為可選。
  - 位置：`feat/11-period-preselect:tests/acceptance/e2e/period-tabs.spec.ts`；`feat/12-add-meal:tests/acceptance/e2e/add-meal.spec.ts`；`feat/13-spin:tests/acceptance/e2e/spin.spec.ts`
  - 依據：契約 §7.1.4、§7.2、§7.5
  - 完成（2026-12-28 Spec 以 `git log origin/main..origin/feat/<N>` 實測）：#11 293493b、#12 56194df、#13 46c9b5a＋dba8903
- [x] **Q-15**（#16、#18、#20）補測「前後都不足不跳窗」（可選）
  - 改動：現行測試刻意避開；規則定案後可補負向斷言（例如 #20 AC-9 刪結果本身後不應跳窗，現行以 dismissAnyPopup 寬鬆處理）。
  - 位置：`feat/20-result-per-period:tests/acceptance/e2e/result-lifecycle.spec.ts（AC-9）`
  - 依據：#14 規則 2（操作前 ≥ 3、操作後 < 3）
  - 完成（2026-12-28 Spec 以 `git log origin/main..origin/feat/<N>` 實測）：#16 67a038e（併入 AC-3 測試）、#18 ef9565e（併入 AC-8 測試）、#20 e955f5a（併入 AC-9 測試，改為嚴格斷言不跳窗）
- [x] **Q-16**（#23）AC-16 加查編碼後名稱與網址（必做，Amber 2026-12-25 依資安建議改為必做）
  - 改動：stdout／stderr 也不得含 encodeURIComponent(名稱) 與 Google Maps 網址（#23 AC-16 已同步加嚴）。
  - 位置：`feat/23-map-log:tests/acceptance/e2e/map-log.spec.ts`（測試「main 的 stdout 與 stderr 不含餐點名稱」）
  - 依據：契約 §5.10（v3.2）、SEC-A #6
  - 完成（2026-12-28 Spec 以 `git log origin/main..origin/feat/<N>` 實測）：#23 b59071c
- [x] **Q-17**（#26）重新開始後設定檔位元組不變（可選）
  - 改動：「設定檔仍記為已完成」改為比對位元組不變。
  - 位置：`feat/26-meals-missing:tests/acceptance/e2e/data-missing.spec.ts（AC-3 相關斷言）`
  - 依據：契約 §2.3.3
  - 完成（2026-12-28 Spec 以 `git log origin/main..origin/feat/<N>` 實測）：#26 13cdc09
- [x] **Q-18**（#13、#15、#20、#22、#23、#24）spinUntil 改為替換 Math.random 指定結果（A-01＝B）
  - 改動：在 tests/acceptance/e2e/support/hunger-app.ts 新增 forceNextResult(page, k, n)：以 page.evaluate 把 Math.random 換成回傳 (k + 0.5) / n 的函式，轉完還原。各檔「需要特定結果」的 spinUntil 改成 forceNextResult 後只轉一次：spin.spec.ts:379、result-lifecycle.spec.ts:504、open-maps.spec.ts:375、map-log.spec.ts:461、map-log-backup.spec.ts:474；wheel-density.spec.ts AC-3（:645，要結果是第 30 個）改用 forceNextResult(page, 29, 30)。不需要特定結果的測試維持真實亂數；#23 AC-5 的分布統計（45 次）必須維持真實亂數，不可替換。
  - 位置：`feat/13-spin:tests/acceptance/e2e/spin.spec.ts:379`；`feat/20-result-per-period:tests/acceptance/e2e/result-lifecycle.spec.ts:504`；`feat/22-open-maps:tests/acceptance/e2e/open-maps.spec.ts:375`；`feat/23-map-log:tests/acceptance/e2e/map-log.spec.ts:461`；`feat/24-map-log-corrupt:tests/acceptance/e2e/map-log-backup.spec.ts:474`；`feat/15-sector-overflow:tests/acceptance/e2e/wheel-density.spec.ts:645`
  - 依據：契約 §4.4
  - 完成（2026-12-28 Spec 以 `git log origin/main..origin/feat/<N>` 實測）：#13 9b03cbd、#15 89cb913、#20 1cf9aa5、#22 aacdd05、#23 ac176da、#24 d300473
- [x] **Q-19**（#22、#28）把 #22 AC-14 測試搬到 #28（A-02＝A）
  - 改動：feat/22-open-maps：刪除 open-maps.spec.ts:1010 的 `窄版開地圖失敗提示不蓋住結果卡`（同分支追加 commit）。feat/28-narrow-onboarding-final：在 narrow-screens.spec.ts 新增同名測試，以共用 launchApp 啟動並直接把外框設為 480×600（#27 已有窄版主畫面，不必先寬版開再縮），fakeOpenExternal(app, "fail") 後轉出結果再點擊；沿用原測試的斷言（提示在結果卡正上方且矩形不重疊、「複製餐點名稱」「關閉」可見可按、只有垂直捲軸）。narrow-screens.spec.ts 既有的 AC-2 總走查保留不動。
  - 位置：`feat/22-open-maps:tests/acceptance/e2e/open-maps.spec.ts:1010`；`feat/28-narrow-onboarding-final:tests/acceptance/e2e/narrow-screens.spec.ts`
  - 依據：契約 §6.2.4、§9
  - 完成（2026-12-28 Spec 以 `git log origin/main..origin/feat/<N>` 實測）：#22 0089cb1（刪除）、#28 40fdbd8（新增）
- [x] **Q-20**（#19）#19 依 DC-05＝B、DC-06＝A 更新 write-failure.spec.ts
  - 改動：write-failure.spec.ts：:74 旁新增 SAVE_FAILED_BODY_NARROW =「你輸入的內容還在。可以按「重試」再存一次，或取消。」；:78 旁新增 deleteFailedBodyNarrow(name, labels) =「「name」仍在 labels.join(與)。可以重試，或取消。」；:467 expectSaveFailed 與 :479 expectDeleteFailed 依 window.innerWidth < 640 選寬或窄版文字；AC-6 測試（:1055）改為斷言窄版文字；AC-5 測試（:994）維持寬版不變。新增 AC-11 測試 `刪除失敗時確認框其餘內容不變`：寬版與外框 480×600 各一次，斷言失敗後說明、時段標籤、兩條不足提醒、「只想讓它離開某個時段？請改用「編輯」取消勾選。」仍在。DC-01～DC-04、DC-07、DC-09 選 A，不需改測試。
  - 位置：`feat/19-write-failure:tests/acceptance/e2e/write-failure.spec.ts:74`；`feat/19-write-failure:tests/acceptance/e2e/write-failure.spec.ts:78`；`feat/19-write-failure:tests/acceptance/e2e/write-failure.spec.ts:467`；`feat/19-write-failure:tests/acceptance/e2e/write-failure.spec.ts:479`；`feat/19-write-failure:tests/acceptance/e2e/write-failure.spec.ts:1055`
  - 依據：契約 §6.2.6、§7.9
  - 完成（2026-12-28 Spec 以 `git log origin/main..origin/feat/<N>` 實測）：#19 3051869
- [x] **Q-21**（#28）#28 補窄版步驟 2 內文斷言
  - 改動：narrow-onboarding.spec.ts:76 的 STEPS 為步驟 2 加窄版內文「每個時段至少要 3 個餐點才能轉盤。按「新增〇〇餐點」輸入名稱（最多 8 個字）並勾選適合的時段；同一個餐點可以勾好幾個時段，不用重複輸入。」（〇〇代入目前時段），在 AC-1 測試斷言；移除檔頭 :23 的「窄版不斷言內文」說明。步驟 1、3 依 DC-07、DC-09＝A 不斷言窄版專屬文字（若要斷言就用 #21 的文字）。
  - 位置：`feat/28-narrow-onboarding-final:tests/acceptance/e2e/narrow-onboarding.spec.ts:76`；`feat/28-narrow-onboarding-final:tests/acceptance/e2e/narrow-onboarding.spec.ts:23`
  - 依據：#28 規則「窄版步驟 2 的內文」
  - 完成（2026-12-28 Spec 以 `git log origin/main..origin/feat/<N>` 實測）：#28 73bf7c7
- [x] **Q-22**（#25、#26）新增「讀取成功時呼叫復原類被拒絕」測試
  - 改動：feat/25-meals-corrupt 的 load-error.spec.ts 新增 `讀取成功時呼叫復原類 API 被拒絕且不動任何檔案`：以有效種子啟動到主畫面，記下 userData 的檔案清單與每個檔案的位元組（§2.7.4 涵蓋的名稱），在 renderer 呼叫 window.hunger.resetMeals() 與 retryLoad()，斷言都回傳 {ok:false, error:"locked"}、清單與位元組不變、沒有出現 hunger-meals.corrupt-* 舊檔。feat/26-meals-missing 的 data-missing.spec.ts 新增 `讀取成功時呼叫重新開始被拒絕且不建立空白餐點庫`：同樣起始狀態呼叫 resetMeals()，斷言 locked，且 hunger-meals.json 位元組不變、餐點清單照舊。
  - 位置：`feat/25-meals-corrupt:tests/acceptance/e2e/load-error.spec.ts`；`feat/26-meals-missing:tests/acceptance/e2e/data-missing.spec.ts`
  - 依據：契約 §3.1.4
  - 完成（2026-12-28 Spec 以 `git log origin/main..origin/feat/<N>` 實測）：#25 3ab8e0e、#26 a885151
- [x] **Q-23**（#25、#26）拒絕所有寫入的測試另外直接呼叫 retryMapLog()
  - 改動：load-error.spec.ts 的 `讀取失敗畫面期間拒絕所有寫入`（:1000）與 data-missing.spec.ts 的 `找不到資料畫面期間拒絕所有寫入`（:924）：callWriteApis 維持原本的列舉，另外在 renderer 直接呼叫 window.hunger.retryMapLog()，斷言回傳 {ok:false, error:"locked"}；搭配既有的「資料目錄沒有新增或修改檔案」斷言，並先在 beforeLaunch 放一份損毀的 hunger-map-log.json，確認它沒有被改名或刪除。SAFE 正規表示式不需要改（retryLoad／resetMeals 仍要排除，它們在讀取失敗狀態是合法動作）。
  - 位置：`feat/25-meals-corrupt:tests/acceptance/e2e/load-error.spec.ts:697`；`feat/25-meals-corrupt:tests/acceptance/e2e/load-error.spec.ts:1000`；`feat/26-meals-missing:tests/acceptance/e2e/data-missing.spec.ts:595`；`feat/26-meals-missing:tests/acceptance/e2e/data-missing.spec.ts:924`
  - 依據：契約 §3.1.4
  - 完成（2026-12-28 Spec 以 `git log origin/main..origin/feat/<N>` 實測）：#25 2869409、#26 d1b9deb

## 2. UI/UX 改稿清單

### 2.1 改稿（9 項）

- [x] **UX-01** 稿 35、36、47、49：名稱欄說明改成長版「最多 8 個字（含空格與符號；組合的表情符號算 1 個字）」，取代「最多 8 個字，emoji 也算 1 個字」（依據：DC-01＝A）——**已完成（PR #33，合併 commit 5ed1442；對照 design README §8.12 表）**：匯出圖 35、36、47、49 已更新（2026-12-28 Spec 開圖核對稿 36 文字一致）
- [x] **UX-02** 稿 36：時段下方說明改為「原本：午餐。只有按「儲存」才會套用變更；取消則維持原樣。」（取代「原本的時段：午餐」）（依據：DC-02＝A）——**已完成（PR #33，合併 commit 5ed1442；對照 design README §8.12 表）**：匯出圖 36 已更新（2026-12-28 Spec 開圖核對文字一致）
- [x] **UX-03** 稿 48：輔助文字改為「名稱會維持「Subway」。把名稱改成不重複，就會回到「新增餐點」」（取代「改成不重複的名稱」），與 README §8.8、稿 33 一致（依據：DC-04＝A）——**已完成（PR #33，合併 commit 5ed1442；對照 design README §8.12 表）**：匯出圖 48 已更新
- [x] **UX-04** 稿 28：刪除失敗狀態補回確認框原本的內容：「刪除後宵夜只剩 0 個，還差 3 個才能轉盤」紅框（含「午餐會剩 11 個，仍可轉盤。」）與「只想讓它離開某個時段？請改用「編輯」取消勾選。」；錯誤框維持在最上方（依據：DC-06＝A）——**已完成（PR #33，合併 commit 5ed1442；對照 design README §8.12 表）**：匯出圖 28 已更新
- [x] **UX-05** 稿 51：同 UX-04，補回不足提醒紅框與編輯提示；錯誤框內文維持窄版短文字「「鮮蝦餛飩麵」仍在午餐與宵夜。可以重試，或取消。」（依據：DC-06＝A、DC-05＝B）——**已完成（PR #33，合併 commit 5ed1442；對照 design README §8.12 表）**：匯出圖 51 已更新
- [x] **UX-06** 稿 49、51：內文不改（窄版短文字已是定案）。建議在 README §4.6／§4.7 或 §8.3 補一句：「對話框窄版（視窗內容寬 < 640）時，寫入失敗的內文改用稿 49、51 的短文字」，讓文字規格與畫稿一致（依據：DC-05＝B）——**已完成（PR #33，合併 commit 5ed1442；對照 design README §8.12 表）**：不改稿；文字規格補在 design README §8.3「對話框」（「寫入失敗的窄版內文」一段）
- [x] **UX-07** 稿 53：步驟 1 內文改為 #21 的文字「Hunger 開啟時會依電腦時間自動選好時段（例如 12:00 會停在「午餐」），你也可以隨時點這裡切換。數字是該時段目前的餐點數。」（依據：DC-07＝A）——**已完成（PR #33，合併 commit 5ed1442；對照 design README §8.12 表）**：匯出圖 53 已更新
- [x] **UX-08** 稿 55：步驟 3 標題改為「轉盤決定」，內文改為 #21 的文字「補滿 3 個餐點後，按結果區右邊的「轉盤！」，Hunger 會隨機選出一個。點結果的左半邊，就會用瀏覽器開啟 Google Maps 搜尋這個餐點。之後可從右上角「操作引導」再看一次。」（依據：DC-09＝A）——**已完成（PR #33，合併 commit 5ed1442；對照 design README §8.12 表）**：匯出圖 55 已更新（2026-12-28 Spec 開圖核對標題「轉盤決定」與內文一致）
- [x] **UX-09** 稿 54：不改稿（窄版步驟 2 內文「按「新增〇〇餐點」」已是定案）。建議在 README §8.3「首次使用引導」補一句：窄版步驟 2 的內文改寫成「新增〇〇餐點」（依據：DC-08＝B）——**已完成（PR #33，合併 commit 5ed1442；對照 design README §8.12 表）**：不改稿；文字規格補在 design README §8.3「首次使用引導」（「窄版步驟 2 的內文」一段）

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

## 4. 第二輪 Spec 修訂（2026-12-28）

> 來源：QA 時點一收尾回報、Amber「審 #11」「審 #12」的結論（主 agent 轉達）。本節只記 Spec 這一輪改了什麼、哪些要 Amber 決定、哪些交 QA。

### 4.1 本輪已改

- 契約 v3.5（`docs/specs/test-contract.md`，待 Amber 審核）：標題欄改為目前版本、v3.3／v3.4 狀態改為已隨 PR #35／#38 合併；§7.2 明定 `period-badge` 元素本身就是徽章（底色 `#FEF2F2`、文字色 `#B91C1C` 套在此元素，SVG 為子孫節點）；§7.2 選中判斷措辭改為 `aria-selected` 已是斷言依據（Q-13）；§3.1.4 補讀取失敗狀態拒絕寫入的驗收寫法（#25 AC-4、#26 AC-5）；§5.2 比照 §5.1 要求 `clipboard.writeText` 在呼叫當下取用；§3.1.2、§5.11、§9.2.1 標出下方 P-01～P-06 為待決。
- GitHub Issue（`gh issue edit`，原內文備份在本機暫存目錄，不進 repo）：
  - #11：「QA 驗收測試」SHA 94d6d68 → 293493b 並列出已同步項目；刪除「契約條文待同步」（契約 §7.2 已於 v3.3 同步 U-02）；徽章規則補「帶 testid 的元素本身就是徽章」。
  - #12：「QA 驗收測試」SHA e109953 → 56194df 並列出已同步項目。
  - #21：新增 AC-16「設定檔損毀且餐點庫為空時顯示引導且餐點庫不受影響」與對應驗收測試（QA 6743a1c，followups Q-12）。
  - #28：「測試契約」第 4 點改寫為 U-07 定案後的敘述；AC-10 與「目前時段已有 3 個以上時的步驟 2」第 1 點補「可視區＝內容區 `window.innerHeight`」（依 design README §8.3「捲動與不破版」：窄版頁首不固定、標題列是系統視窗框）。

### 4.2 待 Amber 決定 → **全部已裁決（Amber 2026-12-28：P-01～P-10 照 Spec 推薦）**

> 套用位置：P-01 → 契約 §3.1.2（含資安觀察 A 的「副作用限制不論回傳哪個代碼都成立」）；P-02 → 契約 §3.1.1、§5.11、§9.5；P-03、P-05、P-06 → 契約 §9.2、§9.2.1；P-04 → 契約 §9.2.2；P-07 → Issue #22 規則與 AC-13；P-08 → Issue #17 規則與 AC-10；P-09 → Issue #16 AC-3、#18 AC-8、#20 AC-9；P-10 → Issue #13～#28「QA 驗收測試」欄（#11、#12 依 Amber 先前指示保留 293493b、56194df）。契約 v3.6，待 Amber 審核。對應的測試調整見 4.3。

| # | 問題 | 影響 | Spec 推薦 | 理由與殘餘風險 |
|---|---|---|---|---|
| P-01（**已裁決**） | 錯誤代碼同時成立時的優先序（契約 §3.1.2 `invalid-input` 對 §3.1.4 `locked`；同理 `not-found`、`duplicate-name`） | #12–#26 的 main 實作；#25 AC-4、#26 AC-5 | **`locked` 最優先**：寫入類與復原類請求進入 main 時先檢查狀態，狀態不允許就直接回 `locked`，不解析參數、不查 id | SEC-C #2「錯誤畫面期間拒絕所有寫入」最容易稽核的寫法是入口一道閘；與 QA 現行寫法一致（以合法參數、未載入的 id `m-0001` 斷言 `locked`），不需改測試；也不會在鎖定狀態洩漏參數驗證結果。殘餘風險：無明顯 |
| P-02（**已裁決**） | 「沒有 IPC 呼叫」怎麼觀察（契約 §5.11） | #21 AC-15、#28 AC-11 | **契約明定「preload 只用 `ipcRenderer.invoke`、main 只用 `ipcMain.handle`」**，QA 把兩份 `installIpcMonitor` 搬進共用 `support/hunger-app.ts`；不定義通道名稱、不加產品端計數鉤子 | 現行監看只包 `ipcMain._invokeHandlers`，實作若改用 `ipcMain.on`／`send` 會漏算、測試誤判通過，明定只用 invoke／handle 才封住這個漏洞；產品端計數鉤子會多一條打包版要排除的程式路徑，要再做資安複查，不划算。殘餘風險：依賴 Electron 內部結構，升級時可能失效，但失效時是明確失敗（現行寫法找不到結構就 throw），不會默默通過 |
| P-03（**已裁決**） | `mainScreen: false` 是否也用於「開啟時的彈窗是受測對象」，或另加 `keepOpeningPopup` | #14（`not-enough.spec.ts` 現行用 `mainScreen: false` 自己等分頁） | **不加 `keepOpeningPopup`**；§9.2 把 `mainScreen: false` 定義為「只啟動並套用 size，不做 9.4 的等分頁、略過引導、關彈窗、切分頁；用於錯誤畫面，或開啟時的彈窗／引導本身是受測對象」 | 與 helper 現行行為、#14 現行寫法一致，零測試改動；少一個選項就少一種組合要維護。殘餘風險：名稱 `mainScreen` 字面上不夠貼切，靠契約文字說明 |
| P-04（**已裁決**） | `Launched` 是否加 stdout／stderr 收集欄位 `output` | #23 AC-16（現行在 `map-log.spec.ts` 自建啟動，未經 `launchApp`，與契約 §9.1 不一致） | **共用 `Launched` 加 `output: { stdout: Buffer[]; stderr: Buffer[] }`**，`launchApp` 在 `electron.launch` 之後立刻開始收集；#23 改用 `launchApp`、刪掉自建啟動。由 #23 的 QA 在 `feat/23-map-log` 修改 helper | 回到「啟動一律經 `launchApp`」；收集只讀輸出，對其他測試沒有影響；只有 #23 改 helper，其他分支不動，合併不會衝突。殘餘風險：#23 合併前其他分支看不到這個欄位（目前沒有其他測試需要） |
| P-05（**已裁決**） | `onboarding: 'show'` 的語意 | #21、#28 | **照 helper 現行行為寫進 §9.2**：不寫設定檔；允許 `meals: []`（＝空餐點庫檔存在、設定檔不存在，或由 `beforeLaunch` 放損毀設定檔，#21 AC-16 即此用法），`meals` 非空時 throw；啟動後只等分頁出現並調成內容區 1280×800，不略過引導、不關彈窗、不切分頁，有給 `size` 時仍套用 | 零測試改動；`'show'` 的受測對象就是引導，不能讓 9.4 的步驟替它關掉。殘餘風險：無 |
| P-06（**已裁決**） | `meals` 未給（`undefined`）與空陣列的差別 | 全部用 `launchApp` 的測試 | **照 helper 現行行為**：未給＝不寫 `hunger-meals.json`（與 `'completed'` 組合即「引導已完成但餐點庫不存在」→「找不到餐點資料」畫面），空陣列＝空餐點庫；另請 QA 在 helper 加防呆：`meals` 未給、`onboarding` 為 `'completed'` 且 `mainScreen` 不是 `false` 時直接 throw 明確錯誤 | 現在 `launchApp({})` 會停在錯誤畫面、一直等分頁到逾時，錯誤訊息看不出原因；防呆讓誤用立刻失敗。殘餘風險：無 |
| P-07（**已裁決**） | #22 AC-13「結果區回到該時段目前餐點數對應的外觀」的「目前餐點數」是畫面清單（renderer 舊值）還是 main 真值 | #22（QA (f) 現行兩種解讀擇一整組都接受，8b90ec4） | **main 真值**：openMaps 回 `not-found` 後，renderer 呼叫讀取類的 `getInitialState()`（A1）重讀餐點，重繪分頁徽章、清單與結果區（3 → 2 時結果區為「不足 3 個」外觀） | 畫面與資料一致（被刪的餐點也從清單消失）；只用讀取類 IPC，不違反 S-1「無寫入類 IPC」與契約 §3.1.5（renderer 依自己呼叫的回應更新）；不改 `openMaps` 的回傳形狀。殘餘風險：重讀時若餐點庫已讀不到（`unreadable`／`missing`），要轉到 #25／#26 的錯誤畫面，Engineer 需處理這條分支；決定後 QA 把 (f) 收斂成單一斷言 |
| P-08（**已裁決**） | #17 AC-10：宵夜只有 1 個、刪除它之後是否跳不足彈窗 | #17（QA 現行以 `dismissNotEnoughPopup` 寬鬆處理） | **不跳窗**，焦點直接到清單標題「新增餐點」 | #14 規則 2 已定義「因此變成不足」＝操作前 ≥ 3、操作後 < 3，「儲存前就已不足、儲存後仍不足時不跳窗」；1 → 0 屬前後都不足，與 Q-15 在 #16／#18／#20 的負向斷言一致。決定後 Spec 在 #17 AC-10 補一句，QA 可把寬鬆處理改成斷言不跳窗（可選）。殘餘風險：無 |
| P-09（**已裁決**） | Q-15 是否另開 AC | #16、#18、#20 | **不另開 AC**，在既有 AC 的 Then 補一句：#16 AC-3、#18 AC-8「儲存前已不足時，數量不變或仍不足都不跳窗（#14 規則 2）」；#20 AC-9「刪除後不跳不足彈窗」 | 查證：Q-15 的斷言已在既有測試內（#16 67a038e 在 AC-3 測試、#18 ef9565e 在 AC-8 測試、#20 e955f5a 在 AC-9 測試，測試名稱都沒變）；補 AC 文字讓 Issue 與斷言一致，不必新增測試名稱。殘餘風險：無 |
| P-10（**已裁決**） | #13～#28 的「QA 驗收測試」欄也停在 QA 原始 commit 的 SHA（同 #11、#12 本輪修正前的寫法） | #13～#28 Issue 內文 | **只留分支名、不寫 SHA**（例：`feat/13-spin`，最新 commit 以 `git log` 為準） | QA 每補一批測試 SHA 就過期，本輪 #11、#12 是第二次修同一類問題；改成分支名後不會再過期。殘餘風險：要看當時版本時得自己查 `git log` |

### 4.3 交 QA 待辦（Spec 不改 `tests/`）

- [x] **Q-24**（#28）`feat/28-narrow-onboarding-final:tests/acceptance/e2e/narrow-onboarding.spec.ts` 檔頭與註解的舊敘述（Issue #28「測試契約」第 4 點本輪已改）
  - :5「額外測試（Issue 驗收測試欄沒列…之後由 Spec 補進驗收欄）」→ 這四個測試已是 #28 AC-5～AC-8，改成對應 AC 編號
  - :21「窄版步驟 2 的目標＝結果區的「新增〇〇餐點」」→ 補「目前時段已有 3 個以上時改指清單標題「新增餐點」（U-08，AC-10）」
  - :29、:102、:271「引導顯示中縮放視窗是否即時重排，Issue 沒定義／沒有契約」→ 已由 U-07 定案（#28 AC-11、契約 §7.10）；「下一步→上一步」重新進入的寫法仍成立，只改說明文字
  - 依據：Issue #28「測試契約」第 4 點、契約 §7.10
  - 完成（2026-12-28 Spec 以 `git log origin/main..origin/feat/<N>` 實測）：#28 a2d3f4e（只改註解：檔頭改列 AC-5～AC-8、步驟 2 目標補 U-08／AC-10、三處即時重排說明改為 U-07 已定案；`git show` 確認無斷言或程式碼變動）
- **共用 helper 的修改方式（Q-25～Q-27）**：`tests/acceptance/e2e/support/hunger-app.ts` 在 main 上、各 feature branch 都是同一份。Spec 建議比照 PR #39（`qa/support-hunger-app`），由 QA 開**一個** helper PR 一次完成 Q-25～Q-27 並合併到 main，各分支再 merge main 後改用；不要在多個 feature branch 各改 helper，以免像 Q-09 一樣要排合併順序。實際做法由主 agent／Amber 決定。
  - 已採此做法（2026-12-28）：helper PR #46（`qa/support-hunger-app-v36`，QA commit be43749）已合併到 main（0fc4a63）；#17、#21、#22、#23、#25、#26、#28 七個分支的 `support/hunger-app.ts` 與 `origin/main` 為同一個 blob（`git rev-parse` 比對）。
- [x] **Q-25**（#21、#28；P-02）把 `installIpcMonitor` 搬進共用 helper
  - 改動：helper 新增並 export `installIpcMonitor(app)`（以及讀取呼叫紀錄的函式），寫法沿用兩檔現行版本（包裝 `ipcMain._invokeHandlers`，結構不在時 throw）；`onboarding.spec.ts`、`narrow-onboarding.spec.ts` 刪除檔內複製、改 import。斷言不變。
  - 位置：`feat/21-onboarding:tests/acceptance/e2e/onboarding.spec.ts:1195`；`feat/28-narrow-onboarding-final:tests/acceptance/e2e/narrow-onboarding.spec.ts:828`
  - 依據：契約 §5.11、§9.5（v3.6）
  - 完成（2026-12-28 Spec 以 `git log origin/main..origin/feat/<N>` 與 PR #46 實測）：helper be43749（export `installIpcMonitor`、`ipcCalls`，結構不在時 throw）、#21 5e73297、#28 b049894（兩檔刪除檔內複製、改 import）
- [x] **Q-26**（#23；P-04）`Launched` 加 `output`，#23 AC-16 改用 `launchApp`
  - 改動：helper 的 `Launched` 加 `output: { stdout: Buffer[]; stderr: Buffer[] }`，`launchApp` 在 `electron.launch` 之後立刻掛 `app.process()` 的 stdout／stderr；`map-log.spec.ts` 刪除 `launchWithOutputCapture` 與 `LaunchedWithOutput`，AC-16 改用 `launchApp` 的 `output`。斷言不變（含 Q-16 的編碼後名稱與網址）。
  - 位置：`feat/23-map-log:tests/acceptance/e2e/map-log.spec.ts:63`；`feat/23-map-log:tests/acceptance/e2e/map-log.spec.ts:249`
  - 依據：契約 §9.1、§9.2.2（v3.6）
  - 完成（2026-12-28 Spec 以 `git log origin/main..origin/feat/<N>` 與 PR #46 實測）：helper be43749（`Launched.output`，`electron.launch` 後立刻收集 stdout／stderr）、#23 6761ba2（刪除 `launchWithOutputCapture`／`LaunchedWithOutput`，AC-16 改用 `launchApp` 的 `output`）
- [x] **Q-27**（共用 helper；P-06）`launchApp` 誤用防呆
  - 改動：`meals` 未給、`onboarding` 為 `'completed'`（含預設）且 `mainScreen` 不是 `false` 時，`launchApp` 立即 throw 明確錯誤（說明要給 `meals: []` 或 `mainScreen: false`），不等分頁逾時。
  - 位置：`main:tests/acceptance/e2e/support/hunger-app.ts:89`（`writeSeeds`）或 `:120`（`launchApp` 開頭）
  - 依據：契約 §9.2.1（v3.6）
  - 完成（2026-12-28 Spec 以 PR #46 實測）：helper be43749（`meals` 未給、`onboarding` 為 `'completed'`（含預設）且 `mainScreen !== false` 時在啟動前 throw，訊息指引改給 `meals: []` 或 `mainScreen: false`）
- [x] **Q-28**（#22；P-07）AC-13 (f) 收斂成「main 真值」單一斷言
  - 改動：(f) 午餐 3 個、刪掉結果本身後點過期結果卡：只接受「不足 3 個」外觀（「轉盤！」停用、有不足提示），並斷言清單不再有被刪的餐點、午餐徽章為 2；移除兩種解讀擇一的寫法與 annotation。
  - 位置：`feat/22-open-maps:tests/acceptance/e2e/open-maps.spec.ts:985`、`:1036`
  - 依據：Issue #22 規則與 AC-13（P-07）
  - 完成（2026-12-28 Spec 以 `git log origin/main..origin/feat/<N>` 實測）：#22 73aa7e7（只接受「不足 3 個」外觀，加斷言清單不再有被刪的餐點、午餐徽章為 2；兩種解讀擇一的寫法與 annotation 已移除）
- [x] **Q-29**（#17；P-08，可選）AC-10 宵夜刪除改斷言不跳窗
  - 改動：刪除唯一的「鹹酥雞」後，把 `dismissNotEnoughPopup(page)` 改成斷言不出現「宵夜還不能轉盤」（觀察時間依契約 §8.4），焦點直接在清單標題「新增餐點」。
  - 位置：`feat/17-delete-meal:tests/acceptance/e2e/delete-meal.spec.ts:1189`
  - 依據：Issue #17 AC-10（P-08）、#14 規則 2
  - 完成（2026-12-28 Spec 以 `git log origin/main..origin/feat/<N>` 實測）：#17 a750bcf（`dismissNotEnoughPopup` 改 `expectNoPopup`，焦點斷言不變）
- [x] **Q-30**（#25、#26；資安觀察 B）驗收寫法 (2) 也掛記錄器
  - 改動：`callWriteApis` 列舉呼叫期間沿用 (1) 的 `shell.openExternal`、`clipboard.writeText` 記錄器，結束後斷言兩者都沒有被呼叫（目前 (2) 只斷言資料目錄沒變）。
  - 位置：`feat/25-meals-corrupt:tests/acceptance/e2e/load-error.spec.ts:693`；`feat/26-meals-missing:tests/acceptance/e2e/data-missing.spec.ts:562`
  - 依據：契約 §3.1.4 驗收寫法 (2)（v3.6）、`docs/security/2026-12-28-pr-spec-revision-round2.md` 觀察 B
  - 完成（2026-12-28 Spec 以 `git log origin/main..origin/feat/<N>` 實測）：#25 e4c214f、#26 91aff36（`callWriteApis` 後斷言 `readSideEffects` 為 `{ open: [], clip: [] }`）
- P-09、P-10 不需要改測試（P-09 的斷言已在 67a038e、ef9565e、e955f5a；P-10 只改 Issue 內文）。

## 5. 第三輪 Spec 修訂（2026-12-28）

> 來源：Amber 2026-12-28 核准 Spec 第三輪回報的第 1～4 項（主 agent 轉達）。第 5 項（契約標頭 v3.6「待 Amber 審核」）Amber 未明確核准，v3.6 那行維持原樣。

### 5.1 裁決

| # | 問題 | 決定 | 影響 |
|---|---|---|---|
| D1 | #37 由引導第 3 步「開始新增餐點」開啟的表單一般關閉後焦點 | 清單標題「新增餐點」；補到 3 個時也不套用缺口 (b) | #37、契約 §7.6、§7.10 |
| D2 | #37 是否含第一次自動顯示的引導 | 納入，仍放 #37、不改 #21；相依維持 #21、#18；新增 AC-4（0 個餐點、第一次引導，取消與新增成功各一次） | #37 |
| D3 | #37 驗收測試檔 | 新檔 `tests/acceptance/e2e/onboarding-form-focus.spec.ts`（只寫在 Issue 內文，由 QA 撰寫） | #37 |
| D4 | #16、#17 的 §10 與標頭是否補 §7.6 | 補（比照 v3.4 #18）；刪 #17 內文過時句「契約 §7.8 原標…契約條文待同步」 | #16、#17、契約 §10 |

### 5.2 本輪已改

- 契約 v3.7（`docs/specs/test-contract.md`，**定稿（Amber 2026-12-29 核准）**；已隨 PR #47 合併）：標題欄改 v3.7、新增 v3.7 修訂紀錄；§7.6 末句註明由引導開啟的表單不受結果區規則（含缺口 (b)）影響；§7.10 標題加 #37，並補一條「由第 3 步『開始新增餐點』開啟的新增表單關閉後的焦點」；§10 #16、#17 列補 §7.6，新增 #37 列（§7.1.3、§7.3、§7.6、§7.10、§9）。
- GitHub Issue（`gh issue edit`，原內文備份在本機暫存目錄，不進 repo）：
  - #37：標題移除「（建議答案，待 Amber 審核）」並改為涵蓋第一次引導；內文移除待審標記、契約改 v3.7、規則改寫為已核准並註明寫在 §7.10、標頭補 §7.6、錯誤表加第一次引導兩列、新增 AC-4、驗收測試改放 `onboarding-form-focus.spec.ts`、估點 1 → 2、平台驗證加第一次引導、DoD 勾選 Amber 審核。本地草稿 `docs/specs/issues/17-onboarding-form-close-focus.md` 同步（與線上逐字相同，`validate_issue.py` PASS）。
  - #16：「測試契約」標頭補 §7.6。
  - #17：「測試契約」標頭補 §7.6；刪除「（契約 §7.8 原標「待 UI/UX 確認、測試不得依賴」，已由 U-04 定案，契約條文待同步）」，改為「（契約 §7.8）」。
- `ready` 未加在 #37：#37 的相依 #21、#18 尚未合併，也還沒有 QA 驗收測試與 `qa-ready`；依 Issue「開工前置」與 spec-issue-creator 規則，要等這兩項完成後由主 agent 加（已回報主 agent）。

### 5.3 交 QA 待辦（Spec 不改 `tests/`）

- [x] **Q-31**（#37）新增 `tests/acceptance/e2e/onboarding-form-focus.spec.ts`，寫 AC-1～AC-4 四個測試（名稱見 #37「驗收測試」欄），commit 到 #37 的 feature branch 並在 Issue 留言寫明分支名稱，完成後加 `qa-ready`。不得修改 #21 分支的 `onboarding.spec.ts`。完成：`feat/37-onboarding-form-focus` QA commit `3c39d938c70abc43fd8ed70dcdd535ff3d4cf956`（分支最新為 6936caa，之後只有文件／lessons commit）；`onboarding-form-focus.spec.ts` 共 4 個測試；已 push、已加 `qa-ready`；PR 待 Engineer 實作後才開（QA 時點一不開 PR，L-004）。
  - 依據：Issue #37、契約 §7.10（v3.7）
- #16、#17 只補契約引用，不需改測試（#16 AC-16、#17 AC-11 的斷言已在各分支）。

### 5.4 交 Spec 待辦（QA → Spec Creator，2026-12-29）

> 來源：QA Q-31 完成（#37 驗收測試）後的交棒。Spec 只改契約、Issue 與本文件，不改 `tests/`、不改 #21 分支的 `onboarding.spec.ts`。PR #47（契約 v3.7）已於 2026-12-29 合併（merge commit `73bc8ed`），請從最新 main 開分支。QA 證據：Issue #37 留言；分支 `feat/37-onboarding-form-focus`（已 push、已加 `qa-ready`）。

**A. Q-31 完成後的三項（Amber 2026-12-29 已裁決，只剩寫入）**

- [x] **S-31a** 契約 `docs/specs/test-contract.md` §7.3 補一句：清單標題的「新增餐點」按鈕位於清單面板（`meal-list-panel`）之內，焦點與定位測試以此為準。v3.7 修訂紀錄補一行，版號不升。（來源：QA 疑點 1，測試沿用 #17 的假設，按鈕若放在面板外測試會紅。） → 完成：契約 v3.8 §7.3「新增餐點」一條（因本輪另有新規則需升 v3.8，記在 v3.8 修訂紀錄，v3.7 核准內容不動）。
- [x] **S-31b** Issue #37 補明文「結果區『轉盤！』可按」於 AC-3（午餐 2 個補到 3 個）或錯誤表「重看後新增成功、補到 3 個」列；測試已有此斷言（#14 行為），Amber 決定保留。本地草稿 `docs/specs/issues/17-onboarding-form-close-focus.md` 與線上內文同步，`validate_issue.py` PASS，並以 `cmp` 或 `git diff --no-index` 確認逐字一致（rtk 會改寫 `diff`，見 L-002）。 → 完成：#37 AC-3 與錯誤表「重看後新增成功、補到 3 個」列補「結果區的『轉盤！』可按（#14 行為）」，另把測試契約版號改 v3.8、DoD 註明 v3.7 已核准；本地草稿 `validate_issue.py` PASS，`gh issue edit 37` 後抓回線上內文與草稿 `cmp` 逐字相同。
- [x] **S-31c** 本文件 §5.3 的 Q-31 勾成 `[x]`，句尾註明「`feat/37-onboarding-form-focus` `3c39d938c70abc43fd8ed70dcdd535ff3d4cf956`；`onboarding-form-focus.spec.ts` 共 4 個測試；已 push、已加 `qa-ready`；PR 待 Engineer 實作後才開（QA 時點一不開 PR，L-004）」。 → 完成：§5.3 Q-31 已勾，寫「QA commit 3c39d93」並註明分支最新 6936caa。

**B. QA 累積、尚未處理的 Spec 待辦（來源：Notion「⑥ QA 階段」頁「待 Spec 彙整」）**

先查證是否已被前幾輪處理，已處理的只勾選不重做；需要 Amber 裁決者列問題回報主 agent。

- [x] **S-01** #11 與契約 §7.2：補「`period-badge` 元素本身即為徽章 pill，錯誤樣式的底色與文字色套在此元素本身，SVG 為其子孫節點」；Issue 內「QA 驗收測試」行舊 SHA `94d6d68` 改為現行遠端 SHA（以 `git ls-remote` 查證）並移除「契約批次定稿後 QA 同步」過時字樣。 → 已處理，只勾選（2026-12-29 Spec 第四輪查證）：契約 §7.2 徽章條（v3.5）已有；#11「QA 驗收測試」為 293493b，與 `git ls-remote` 的 `feat/11-period-preselect` 最新相同；「契約批次定稿後 QA 同步」字樣已不存在。
- [x] **S-02** #12 Issue 關聯段舊 SHA `e109953` 改為 `56194df`（或現行遠端 SHA）。 → 已處理，只勾選（2026-12-29 Spec 第四輪查證）：#12 為 56194df，與 `feat/12-add-meal` 遠端最新相同。
- [x] **S-03** #21 驗收欄新增 AC-16，寫入 Q-12 的測試名稱「設定檔損毀且餐點庫為空時顯示引導且餐點庫不受影響」。（先查線上 #21 是否已有，2026-12-28 記錄為「已有、一致」則只勾選。） → 已處理，只勾選（2026-12-29 Spec 第四輪查證）：線上 #21 已有 AC-16 與對應驗收測試。
- [x] **S-04**（需 Amber 裁決）#22 AC-13「目前餐點數」是 renderer 畫面清單或 main 真值；QA 現採「分別驗證」，建議查無 id 後 renderer 以唯讀 IPC 重讀。 → 已結案（Amber 2026-12-29 確認）：即 P-07（§4.2），#22 規則與 AC-13 已寫入，Q-28 完成（73aa7e7）。
- [x] **S-05**（需 Amber 裁決）#25／#26：參數不合法時 `invalid-input` 與 `locked` 的優先序。 → 已結案（Amber 2026-12-29 確認）：即 P-01，契約 §3.1.2（v3.6）；本輪另在 #25 AC-4、#26 AC-5 補引用 §3.1.2（可選補充，Amber 同意）。
- [x] **S-06**（需 Amber 裁決）#17 AC-10：宵夜 1 個刪除後是否仍跳不足彈窗；#28 AC-10：窄版是否 sticky 頁首。 → 已結案（Amber 2026-12-29 確認）：#17 AC-10 即 P-08（Q-29 完成，a750bcf）；#28 AC-10 依 `docs/design/README.md` §8.3「窄版頁首不固定」，已寫入 #28 規則與 AC-10。
- [x] **S-07** #28 Issue 規則第 4 點的舊敘述；`narrow-onboarding.spec.ts` 檔頭舊敘述屬 QA（Q-24 已處理，查證後勾選）。 → 已處理，只勾選（2026-12-29 Spec 第四輪查證）：#28「測試契約」第 4 點已是 U-07 定案後的敘述；檔頭舊敘述 Q-24 已完成（a2d3f4e）。
- [x] **S-08**（需 Amber 裁決）契約未定處：IPC 計數鉤子（`installIpcMonitor`／`ipcCalls`）通道名稱與語意、`keepOpeningPopup`、`Launched.output`、`onboarding:'show'` 語意、`meals: undefined` 語意、`forceNextResult` 一次性語意（提前被吃掉）、Q-04 殘餘（App 暫存檔命名須照 §2.6.2）。 → 完成：P-02～P-06 已於 v3.6 定案；`forceNextResult` 一次性語意 → Amber 2026-12-29 裁決 S-08a＝A，契約 v3.8 §4.4.2；Q-04 殘餘 → S-08b＝A，契約 v3.8 §2.7.3，helper 部分交 QA（§6.3 Q-32）。
- [x] **S-09** 契約小修：§7.2 第 238 行「可加嚴為 aria-selected」措辭（Q-13 已落實）；標題欄寫 v3 與 3.4 修訂行不一致；v3.6／v3.7 標頭仍寫「待 Amber 審核」，是否已核准須 Amber 明講（L-001），不可自行改。 → 完成：§7.2 措辭（v3.5）與標題欄（v3.5）已處理；Amber 2026-12-29 明確核准契約 v3.6、v3.7，兩行狀態改為「定稿（Amber 2026-12-29 核准）；已隨 PR #44／#47 合併」；另更正 v3.5 狀態誤寫的 PR 編號（v3.5＝PR #43、v3.6＝PR #44）。
- [x] **S-10** 本文件勾選回填：Q-13、Q-14 仍 `[ ]`；Q-24～Q-30 核對（證據：Notion「⑥ QA 階段」頁與各分支 commit）。Q-10 仍卡在 #11、#12 實作合併，保持未勾。 → 已處理，只勾選（2026-12-29 Spec 第四輪查證）：Q-13、Q-14、Q-24～Q-30 都已是 `[x]`；Q-10 依規定保持未勾。
- [x] **S-11** 契約 §3.3 A1 與 #22 寫明 `getInitialState()` 與 main locked 狀態為同一份（資安觀察 A）。 → 完成（Amber 2026-12-29 同意 Spec 寫法）：契約 v3.8 新增 §3.3.4；#22 規則該句主詞改為「renderer 與 main 都」並引用 §3.3.4，不規定快取或重讀。
- [x] **S-12** #16／#17 §7.6 引用：已併入契約 v3.7（PR #47），查證後勾選。 → 已處理，只勾選（2026-12-29 Spec 第四輪查證）：契約 §10 #16、#17 列已含 §7.6（v3.7）。

**給 Spec Creator 的提醒**：L-003（沙箱內切分支只做一半、Electron 測試要在沙箱外用 `xvfb-run`）與 L-004（QA 時點一不開 PR）在分支 `feat/37-onboarding-form-focus` 的 `ops/lessons.md`，尚未進 main；#37 沒有 `ready`（等 #21、#18 合併），不要加。

## 6. 第四輪 Spec 修訂（2026-12-29）

> 來源：§5.4 交 Spec 待辦的盤點，以及 Amber 2026-12-29 的裁決（主 agent 轉達）。本節只記本輪改了什麼、交 QA 的待辦。

### 6.1 裁決

| # | 問題 | 決定 | 套用位置 |
|---|---|---|---|
| S-08a | `forceNextResult` 只生效一次，renderer 若在別處呼叫 `Math.random` 會吃掉指定值 | A：契約明定每次按下轉盤 renderer 恰好呼叫一次 `Math.random` 作為 `pickIndex` 參數，轉盤動畫與其他 renderer 程式不得呼叫 | 契約 §4.4.2（v3.8） |
| S-08b | 暫存檔殘留只認 §2.6.2 的檔名，App 命名錯誤又沒清掉時測試會默默通過 | A：`hunger-` 開頭但不屬 §2.7.1～2.7.3 的項目一律視為非預期檔案，測試應失敗 | 契約 §2.7.3（v3.8）；helper 交 QA（6.3 Q-32） |
| S-09 | 契約 v3.6、v3.7 狀態仍為「待 Amber 審核」 | Amber 明確核准 v3.6、v3.7 | 契約標頭 v3.6、v3.7 兩行 |
| S-11 | A1 回傳狀態與 main 判斷 `locked` 的狀態是否同一份（資安觀察 A） | 照 Spec 寫法：要求同一份，不規定快取或重讀 | 契約 §3.3.4（v3.8）；#22 規則 |
| S-04、S-05、S-06 | — | 依盤點視為已結案（P-07、P-01、P-08、設計 §8.3）；S-05 可選補充照做 | #25 AC-4、#26 AC-5 |

### 6.2 本輪已改

- 契約 v3.8（`docs/specs/test-contract.md`，**定稿（Amber 2026-12-29 核准）；已隨 PR #50 合併**）：標題欄改 v3.8、新增 v3.8 修訂紀錄；v3.5 狀態更正為「已隨 PR #43 合併」；v3.6、v3.7 狀態改為定稿（Amber 2026-12-29 核准）；§2.7.3 新增「非預期檔案」（S-08b）；§3.3.4 新增 A1 與 `locked` 同一份狀態（S-11）；§4.4.2 補恰好呼叫一次 `Math.random`（S-08a）；§7.3 補「新增餐點」按鈕位於 `meal-list-panel` 之內（S-31a）。
- GitHub Issue（`gh issue edit`，原內文備份在本機暫存目錄，不進 repo；改完以 `gh issue view --json body` 抓回與送出的檔案 `cmp` 逐字相同，`validate_issue.py` 改前改後皆 PASS）：
  - #37：AC-3 與錯誤表補「結果區的『轉盤！』可按（#14 行為）」（S-31b）；測試契約版號 v3.7 → v3.8；DoD 註明契約 v3.7 已核准。本地草稿 `docs/specs/issues/17-onboarding-form-close-focus.md` 同步。
  - #22：規則段「重讀回應不是 `ok` 時」的主詞改為「renderer 與 main 都」，並引用契約 §3.3.4（S-11）；AC-13 驗收測試列刪除「（QA 待辦）」（Q-28 已完成）。
  - #25 AC-4、#26 AC-5：補「不論參數是否合法、id 是否存在，`locked` 最優先，契約 §3.1.2」（S-05 可選補充）。
  - #22、#25、#26 的本地草稿（`13-open-google-maps.md`、`15a-load-error-reset.md`、`15b-data-missing.md`）自契約批次起就與線上內文不同步，線上為準，本輪沒有改本地草稿。
- `ready` 未變動：#37 仍沒有 `ready`（相依 #21、#18 未合併）。

### 6.3 交 QA 待辦（Spec 不改 `tests/`）

- [x] **Q-32**（共用 helper，以及有自建暫存檔判定的分支；S-08b）非預期 `hunger-` 檔案要讓測試失敗
  - 改動：`appFiles()` 新增 `unexpected` 欄位＝以 `hunger-` 開頭、但不屬正式檔（§2.7.1）、舊檔（§2.7.2）、暫存檔（§2.7.3 正規表示式）的項目；檢查暫存檔殘留或檔案清單的測試一併斷言 `unexpected` 為空。各分支自建的 `TEMP_FILE_RE` 殘留判定也要涵蓋非預期檔案（建議改用 helper 的 `appFiles()`）。
  - 位置（證據，2026-12-29 以 `git grep` 查得）：
    - `main:tests/acceptance/e2e/support/hunger-app.ts:323`（`TEMP_FILE_RE`）、`:346-356`（`appFiles()`，PR #52 後已含 `unexpected`）（2026-12-29 Spec 第五輪更新行號，§7.2 第 3 項；原寫 `:322`、`:340-348`，是 PR #52 合併前的行號，當時只有 `all`／`formal`／`backups`／`tempResidue`）
    - 自建 `TEMP_FILE_RE`：`feat/12-add-meal:tests/acceptance/e2e/persistence.spec.ts:37`、`feat/16-edit-meal:tests/acceptance/e2e/edit-meal.spec.ts:384`、`feat/17-delete-meal:tests/acceptance/e2e/delete-meal.spec.ts:383`、`feat/18-duplicate-name:tests/acceptance/e2e/add-duplicate.spec.ts:423`、`feat/19-write-failure:tests/acceptance/e2e/write-failure.spec.ts:264`、`feat/21-onboarding:tests/acceptance/e2e/onboarding.spec.ts:454`
    - 已用 `appFiles()`：`feat/12-add-meal:tests/acceptance/e2e/persistence.spec.ts:390`（斷言 `all` 等於完整清單，已能抓到非預期檔案）、`feat/25-meals-corrupt:tests/acceptance/e2e/load-error.spec.ts:684`、`:1020`
  - 依據：契約 §2.7.3（v3.8，Amber 2026-12-29 裁決 S-08b）
  - 建議做法：比照 Q-25～Q-27，由 QA 開一個 helper PR 加 `unexpected`，各分支 merge main 後改用；實際做法由主 agent／Amber 決定。這是收緊斷言，不放寬既有測試。
  - 進度（QA，2026-12-29）：
    - [x] 第一步：共用 helper 完成（本機分支 `qa/support-hunger-app-v38`，尚未 push、尚未開 PR，待資安檢查與 Amber push）：`appFiles()` 新增 `unexpected`（`all`、`formal`、`backups`、`tempResidue` 語意不變）；自測 `tests/acceptance/unit/support-app-files.test.ts`（6 個測試，改回舊 helper 時 6 個全紅）。main 上沒有其他測試用 `appFiles()` 檢查暫存檔殘留，無須收緊。
    - [x] 第二步（QA，2026-12-29；helper 已隨 PR #52 合併進 main，`326b81e`）：七個分支各自 `git merge main`（無衝突）後本機 commit，**尚未 push、未開 PR**（時點一規則；push 前須先過資安檢查，由 Amber push）。六個有自建判定的分支刪除 `OFFICIAL_FILES`／`OLD_FILE_RE`／`TEMP_FILE_RE`，`strayTempEntries`／`strayEntries` 改為 `[...appFiles(dir).tempResidue, ...appFiles(dir).unexpected].sort()`（與舊判定在根目錄上等價）；`feat/12`、`feat/25` 另補 `expect(appFiles(userDataDir).unexpected, '沒有非預期的 hunger- 檔案').toEqual([])`。各分支 QA 改動 commit（merge commit 另計）：
      - `feat/12-add-meal` `aead286`（`persistence.spec.ts`；`strayTempEntriesDeep` 遞迴語意不動，`isAppStray` 與三個常數只留給它用，見下方待 Spec 裁決）
      - `feat/16-edit-meal` `83a5eda`（`edit-meal.spec.ts`）
      - `feat/17-delete-meal` `e9d7462`（`delete-meal.spec.ts`）
      - `feat/18-duplicate-name` `be585e7`（`add-duplicate.spec.ts`）
      - `feat/19-write-failure` `b97e65f`（`write-failure.spec.ts`）
      - `feat/21-onboarding` `d1dd1a2`（`onboarding.spec.ts`）
      - `feat/25-meals-corrupt` `8aa3072`（`load-error.spec.ts`，只補斷言）
      - 驗證：各檔 `tsc --noEmit --ignoreConfig --strict ...` 型別檢查、`npm run lint`、`npm run build` 通過；`npx playwright test --list` 測試數量與改前相同（#12 17＋5、#16 16＋5、#17 11＋5、#18 19＋5、#19 12＋5、#21 16＋5、#25 19＋5；＋5 為 skeleton）；各分支尚無 Engineer 實作（`git diff main <branch> -- src` 為空），acceptance 紅燈屬預期。
      - **待 Spec 裁決**：`feat/12` 的 `strayTempEntriesDeep` 會遞迴檢查 userData 子目錄中的暫存檔／非預期 `hunger-` 檔案，但契約 §2.7 只談 userData 根目錄。是否把「子目錄也不得殘留暫存檔」寫入契約？不寫則維持現狀（QA 自建的額外嚴格檢查，不影響契約）。
    - 盤點發現：上述六分支自建的殘留判定其實已含非預期檔案（`TEMP_FILE_RE.test(name) || (name.startsWith('hunger-') && !OFFICIAL_FILES.includes(name) && !OLD_FILE_RE.test(name))`），所以現況不是「漏判」，第二步的目的是去除重複、讓判定只在 helper 一處維護。
- S-08a（§4.4.2）是 Engineer 的實作限制，不需要改測試：`forceNextResult`（`main:tests/acceptance/e2e/support/hunger-app.ts:360`）的一次性寫法維持不變；目前 `src/renderer` 沒有任何 `Math.random` 呼叫（`git grep` 查無）。
- S-11（§3.3.4）不需要改測試：#22 AC-13 (f) 已斷言 main 真值（Q-28）。

## 7. 契約 §2.7.3 不明處：待 Amber 裁決提案（Spec，2026-12-29）

> 來源：§6.3 Q-32 第二步完成後的「待 Spec 裁決」，以及 Spec 盤點 helper 與自測時發現的 4 處契約沒寫清楚的地方。本節只是提案：**契約、Issue、`tests/` 都還沒改**；Amber 裁決後，Spec 把五題一次寫進契約 v3.9，交 QA 的部分另列待辦。
> 查證方式：契約與本文件以 main（`f4946be`）的行號為準；helper 與自測以 `main:` 為準；`feat/12` 以 `git show feat/12-add-meal:<path>`（`aead286`）為準。`support-app-files.test.ts` 在本機以 `rtk proxy npx vitest run tests/acceptance/unit/support-app-files.test.ts --reporter=verbose` 重跑：6 passed。

### 7.1 提案

#### S-13 `feat/12` 的遞迴殘留檢查（`strayTempEntriesDeep`）要不要納入契約

- **問題**：`feat/12` 會遞迴檢查 userData 子目錄裡有沒有暫存檔或非預期的 `hunger-` 項目，但契約只談根目錄。依 §1.3，測試只能依賴契約、Issue 與 #10 寫明的行為，所以這個斷言目前沒有契約依據。
- **現況（契約）**：
  - `docs/specs/test-contract.md:110-111`：§2.7.3 暫存檔殘留與非預期檔案都只寫「userData 根目錄」。
  - `:102`：§2.6.1 暫存檔寫在「同目錄」；`:42` §2.1.1 正式檔在 userData 根目錄。合起來看，暫存檔應該只出現在根目錄，但條文沒有明說子目錄不得出現。
  - `:35`：§1.3 測試只能依賴契約寫明的行為；`:112` §2.7.4 Chromium 的項目不得當成 App 殘留。
- **現況（helper／測試）**：
  - `main:tests/acceptance/e2e/support/hunger-app.ts:347`：`appFiles()` 只 `readdirSync(dir)` 根目錄，不遞迴。
  - `feat/12-add-meal:tests/acceptance/e2e/persistence.spec.ts:179-195`：`strayTempEntriesDeep` 遞迴整個 userData，每一層都用 `isAppStray`（`:42-44`；根目錄上與 helper 的 `tempResidue ∪ unexpected` 等價）判斷項目名稱。不走進的目錄：`hunger-meals.json` 本身（`:188` 的 `rel !== MEALS_FILE`，AC-18 資料夾情境），以及 `:188` 正規表示式列出的 12 個 Chromium 目錄（`Cache`、`Code Cache`、`GPUCache`、`Local Storage`…，前綴比對）。清單以外的 Chromium 目錄會被走進去。
  - 呼叫處：`:388`、`:419`（「寫入後資料檔完整且無暫存檔殘留」，`:353`）、`:562`（「資料檔損毀時不被覆寫」，`:518`）、`:618`（「讀檔錯誤不是 ENOENT 時不當成空餐點庫」，`:575`）。`:40-41` 註解寫「遞迴語意是否納入契約，待 Spec 裁決」。
  - 其他分支沒有遞迴檢查（各本機分支 `git grep strayTempEntriesDeep` 只在 `feat/12` 找到）。
- **選項**：
  - **A 不納入契約，維持現狀**（QA 額外的嚴格檢查）。代價：不改任何檔。殘餘風險：斷言沒有契約依據；Engineer 若在子目錄放了 `hunger-` 開頭的東西（契約沒禁止），#12 會紅，到時要回頭裁決。
  - **B 契約只寫原則**：§2.6.1 補「暫存檔只建立在 userData 根目錄」；§2.7.3 補一條「App 不在 userData 的子目錄建立以 `hunger-` 開頭的項目或符合 2.6.2 的檔案；測試可以遞迴檢查子目錄，要略過哪些 Chromium 目錄（2.7.4）由測試自己決定」。代價：契約兩句；#12、#19 的「測試契約」標頭已引用 §2.6、§2.7，Issue 不用改；`feat/12` 的 `:40-41` 註解改成引用新條文（QA，只改註解，可選）。殘餘風險：Chromium 排除清單仍在測試檔，Electron 升版若新增 Chromium 目錄，遞迴會多走幾層；這些目錄裡出現 `hunger-` 開頭名稱的機率極低。
  - **C 契約完整納入遞迴語意與 Chromium 排除清單，並把遞迴檢查搬進共用 helper**，各分支改用。代價：契約要跟著 Electron 版本維護 Chromium 目錄清單；另需 helper PR、資安檢查、七個分支 merge main 一輪。殘餘風險：清單過時時，要嘛誤報（走進新的 Chromium 目錄），要嘛要改契約。
  - （不列為選項：刪除 `strayTempEntriesDeep`。這是放寬測試，違反 §1.2。）
- **Spec 推薦：B**。§2.6.1「同目錄」加上 §2.1.1「根目錄」本來就隱含「暫存檔只在根目錄」，B 只是把這條規則寫清楚，讓 `feat/12` 現有的斷言有契約依據；Engineer 不多負擔，也不用改測試。Chromium 目錄清單是測試的實作細節，放進契約就得跟著 Electron 版本維護，不划算。
- **若採推薦要動的檔**（只列）：`docs/specs/test-contract.md`（§2.6.1、§2.7.3 各補一句、v3.9 修訂紀錄、標題欄）；本文件（裁決表、交 QA 待辦）；`feat/12-add-meal:tests/acceptance/e2e/persistence.spec.ts:40-41` 註解（QA，可選）。

#### S-14 `hunger-` 開頭要不要分大小寫

- **問題**：契約只寫「以 `hunger-` 開頭」，沒有說分不分大小寫。目標平台 Windows（CI 只跑 windows-latest）的 NTFS 預設不分大小寫、但保留大小寫。App 若把暫存檔寫成 `Hunger-meals.json.123-9f3a0c1d.tmp` 又沒清掉，現行 helper 的 `all`、`tempResidue`、`unexpected` 都不會列出它，測試會默默通過，而這正是 S-08b 要擋的情境。
- **現況（契約）**：`docs/specs/test-contract.md:111` 只寫「以 `hunger-` 開頭」；`:42` §2.1.1 檔名固定（全小寫）；`:103` §2.6.2 正規表示式分大小寫（`[0-9a-f]` 限小寫）。
- **現況（helper）**：`main:tests/acceptance/e2e/support/hunger-app.ts:350`、`:354` 用 `startsWith('hunger-')`，分大小寫；`:326` 正式檔名用 `includes` 精確比對；`:323`、`:325` 正規表示式沒有 `i` 旗標。自測 `main:tests/acceptance/unit/support-app-files.test.ts:37`：前綴小寫、十六進位大寫的名稱落入 `unexpected`；沒有前綴大寫的案例。
- **選項**：
  - **A 維持分大小寫**，契約明寫「`hunger-` 須全小寫，比對分大小寫」。代價：契約一句。殘餘風險：前綴大小寫寫錯的殘留檔會漏判。
  - **B 前綴不分大小寫、已知名稱的比對仍分大小寫**：名稱以 `hunger-`（任何大小寫組合）開頭，但不完全等於正式檔名、舊檔格式、暫存檔格式的項目，一律算非預期，所以 `Hunger-meals.json` 也算非預期。代價：契約 §2.7.3、§2.7.4 各改幾個字；helper `:350`、`:354` 改成不分大小寫的前綴比對，自測補一個前綴大寫的案例（QA；helper PR、資安檢查；Q-32 第二步已改用 helper 的七個分支再 merge main 一次就生效，不用逐分支改 spec）。殘餘風險：如果有其他程式在 userData 根目錄建立 `HUNGER-` 開頭的項目，會被誤報；實務上不會發生。
  - **C 全部不分大小寫**（`Hunger-Meals.json` 也算正式檔）。代價：同 B。殘餘風險：App 把正式檔名的大小寫寫錯也被當成合法，跟 §2.1.1「檔名固定」衝突；在 Windows 上讀到的是同一個檔、在 Linux 上是不同的檔，行為依平台而異。
- **Spec 推薦：B**。這是收緊、不是放寬；契約已經把檔名定成全小寫，所以 B 不會讓任何合法實作變紅，只多擋下「大小寫寫錯又沒清掉」的殘留，在大小寫不敏感的 Windows 上最容易發生的就是這種錯。C 會把命名錯誤當成合法，不建議。
- **若採推薦要動的檔**（只列）：`docs/specs/test-contract.md`（§2.7.3 非預期檔案、§2.7.4 `:112`、v3.9 修訂紀錄）；`tests/acceptance/e2e/support/hunger-app.ts:350`、`:354` 與 `tests/acceptance/unit/support-app-files.test.ts`（QA，另開 helper 分支）；`feat/12-add-meal:tests/acceptance/e2e/persistence.spec.ts:43` 的 `isAppStray`（S-13 選 A 或 B 時仍在，也要同步改成不分大小寫，QA）；本文件。

#### S-15 資料夾形式的 `hunger-*` 算不算非預期項目

- **問題**：契約用「項目」，沒有說包不包含資料夾。helper 現在不分類型，資料夾也算。
- **現況（契約）**：`docs/specs/test-contract.md:111` 寫「項目」；`:98` §2.5.2 正式檔位置是資料夾時，整個資料夾改名保留，所以「資料夾形式的舊檔」本來就是合法的 App 項目；`:98` 也引用 QA 在正式檔位置放資料夾的寫法（`map-log-backup.spec.ts:1059`）。
- **現況（helper／測試）**：`main:tests/acceptance/e2e/support/hunger-app.ts:344` 註解寫「含資料夾形式的項目」，`:347` 的 `readdirSync` 不分類型；名稱符合正式檔名的資料夾歸入 `formal`、符合舊檔格式的歸入 `backups`。自測 `main:tests/acceptance/unit/support-app-files.test.ts:50-53` 斷言資料夾 `hunger-meals.json.12345-9f3a0c1d.tmp.d` 落入 `unexpected`。`feat/12-add-meal:tests/acceptance/e2e/persistence.spec.ts:580-582` 在正式檔位置建資料夾（AC-18）。
- **選項**：
  - **A 算（不分類型）**，契約明寫「項目不分一般檔案或資料夾；名稱符合正式檔、舊檔、暫存檔格式的資料夾歸入該類，不算非預期」。代價：契約一句，helper 與自測不改。殘餘風險：名稱是正式檔名的資料夾會歸入 `formal`，「正式檔是一般檔案」仍要各測試自己用 `statSync` 斷言（`feat/12` `persistence.spec.ts:392` 已這樣做）。
  - **B 只算一般檔案**。代價：helper 要用 `withFileTypes` 過濾；自測 `:50-53` 要反過來斷言（這是放寬，需要 Amber 明確同意）。殘餘風險：App 若建了 `hunger-xxx.tmp` 這種資料夾（例如誤用 `mkdtemp`）又沒清掉，會漏判；也與 §2.5.2 的資料夾舊檔、§2.7.4 的寫法不一致。
- **Spec 推薦：A**。§2.5.2 已經承認資料夾可以是 App 項目，A 和現行 helper、自測、§2.5.2 都一致，不用改任何測試；B 會放寬既有的自測。
- **若採推薦要動的檔**（只列）：`docs/specs/test-contract.md`（§2.7.3 非預期檔案一句，與 S-16 改寫合併、v3.9 修訂紀錄）；本文件。

#### S-16 §2.7.3「不屬 2.7.1～2.7.3」自我參照，改寫成明確句子

- **問題**：「非預期檔案」是 2.7.3 底下的子條，卻寫「不屬 2.7.1～2.7.3 任一種」。讀的人無法判斷這裡的「2.7.3」是只指「暫存檔殘留」那一句，還是連這條子條本身也算進去（如果算進去，定義就繞回自己）。
- **現況（契約）**：`docs/specs/test-contract.md:110` 2.7.3 本身是「暫存檔殘留」；`:111` 子條寫「不屬 2.7.1～2.7.3 任一種」；`:112` §2.7.4「只比對 2.7.1～2.7.3 涵蓋的名稱」也有同樣的範圍歧義，不過後半句「以及任何以 `hunger-` 開頭的項目」已經補足，實際判定不受影響。
- **現況（helper）**：`main:tests/acceptance/e2e/support/hunger-app.ts:337-338` 註解已解讀為「不屬正式檔（§2.7.1）、舊檔（§2.7.2）、暫存檔（§2.7.3 正規表示式）任一種」，`:348` 的 `isKnown` 照這個解讀實作。改寫後的契約與 helper 行為一致，不用改 helper。
- **選項**：
  - **A 原位改寫（編號不動）**，直接列出三種已知名稱，改成引用 2.1.1、2.5.1、2.6.2（定義的出處），不再引用 2.7.x。代價：契約一段。helper（`hunger-app.ts:7-8`、`:337`）、自測（`support-app-files.test.ts:1`、`:24`）、七個分支 spec 註解裡「§2.7.3」的引用都不用改。殘餘風險：「非預期檔案」仍掛在「暫存檔殘留」底下，結構有點怪，但句子本身講得清楚。
  - **B 拆成獨立的新條**（例如 2.7.5）。代價：上述 helper、自測、各分支註解（例 `feat/16-edit-meal:tests/acceptance/e2e/edit-meal.spec.ts:381`）、本文件 §6、契約 v3.8 修訂紀錄的引用全部要跟著改，QA 要再改 `tests/`、各分支再 merge 一輪。殘餘風險：跨文件引用漏改。
- **Spec 推薦：A**。改寫後就沒有歧義，也不用動任何引用。
- **建議改寫全文**（取代 `test-contract.md:111` 整行；已套用 S-14＝B、S-15＝A。若 S-14 選 A，把「（前綴不分大小寫）」改為「（全小寫）」；若 S-15 選 B，把「（不分一般檔案或資料夾）」改為「（只計一般檔案）」並刪掉「名稱符合 (1)～(3) 的資料夾…」那一句）：

  ```markdown
    - **非預期檔案**（v3.8，Amber 2026-12-29 裁決 S-08b；v3.9 改寫，S-14～S-16）：userData 根目錄中名稱以 `hunger-` 開頭（前綴不分大小寫）的項目（不分一般檔案或資料夾），只要名稱不是下列三種之一，一律視為非預期檔案：(1) 與 2.1.1 的三個正式檔名之一完全相同；(2) 完整符合 2.5.1 的舊檔格式；(3) 完整符合 2.6.2 的暫存檔正規表示式。(1)～(3) 的比對都分大小寫；名稱符合 (1)～(3) 的資料夾（例如 2.5.2 改名保留的資料夾）歸入該類，不算非預期。測試檢查 App 檔案（暫存檔殘留、檔案清單）時，出現非預期檔案即應失敗。用意：App 的暫存檔若未照 2.6.2 命名（含大小寫寫錯）又沒清掉，測試要失敗，不能因正規表示式比對不到而默默通過。
  ```

  - S-13 若選 B，在上一條之後加一條（同一層級）：

  ```markdown
    - **子目錄**（v3.9，S-13）：App 不在 userData 的子目錄建立任何以 `hunger-` 開頭（前綴不分大小寫）的項目，也不建立符合 2.6.2 的檔案（2.6.1 的暫存檔只建立在根目錄）。測試可以遞迴檢查子目錄；要略過哪些 Chromium 目錄（2.7.4）由測試自己決定，不在契約內。
  ```

  - §2.7.4（`:112`）同步：「以及任何以 `hunger-` 開頭的項目」改為「以及任何以 `hunger-` 開頭（前綴不分大小寫）的項目」（S-14 選 B 時才改）。
- **若採推薦要動的檔**（只列）：`docs/specs/test-contract.md`（`:111` 整行取代、`:112` 視 S-14 而定、v3.9 修訂紀錄、標題欄）；本文件。

#### S-17 helper 自測 `tests/acceptance/unit/support-app-files.test.ts` 的位置，要不要寫進契約

- **問題**：helper 自測放在 `tests/acceptance/unit/`，會進 `npm run test:unit` 與 CI。但 #10 的目錄契約沒有「測試工具自測」這一類，契約也沒提到這支測試。
- **現況（契約／#10）**：`docs/specs/issues/01-project-skeleton-ci.md:37-41`（#10 本地草稿，線上 #10 為準）：`tests/acceptance/` 是 QA 為各功能 Issue 寫的驗收測試，Engineer 不可修改（已設 deny 規則）；`tests/acceptance/unit/**/*.test.ts` 由 `test:unit` 執行、計入覆蓋率。`docs/specs/test-contract.md:20` §0.1：與 #10 內文不同之處要列在 §0.3（`:22-25`）；`:390` §9.5 列出共用 helper（含 `appFiles(dir)`），但沒有提到自測。
- **現況（檔案／設定）**：`main:tests/acceptance/unit/support-app-files.test.ts:1-3` 檔頭寫明「這是 helper 的自測，不對應任何 Issue 的驗收測試」（隨 PR #52 合併，`326b81e`）；`:8` import `../e2e/support/hunger-app`，該檔 `:16` 又 import `@playwright/test`。`vitest.config.mts:8` 的 include 收進 `test:unit`（`package.json:16`），CI `.github/workflows/ci.yml:37-38` 在 windows-latest 執行；覆蓋率只量 `src/**`（`vitest.config.mts:11`），所以這支測試不影響 100% 門檻。先例：同目錄的 `lint-rules.test.ts` 也不是測 `src` 的函式，但它是 #10 AC-10 的驗收測試，性質不同。
- **選項**：
  - **A 維持原位，寫進契約**：§9.5 補「共用 helper 的自測放 `tests/acceptance/unit/support-*.test.ts`，由 QA 維護，由 `test:unit` 與 CI 執行；不對應任何 Issue 的 AC，不影響覆蓋率」；§0.3 補一條，註明這是對 #10 目錄契約的擴充。代價：契約兩句，不改 `tests/`、不改設定檔。殘餘風險：`tests/acceptance/unit` 的範圍變寬（不只 Issue 驗收）；Vitest 會載入 Playwright 模組，如果未來 Playwright 升版的 import 副作用跟 Vitest 衝突，`test:unit` 會因這支自測變紅（會明確失敗，不會默默通過）。
  - **B 搬到新目錄**（例如 `tests/support/`），改 `vitest.config.mts:8` 的 include。代價：要改 #10 已核准的 U-2 設定（`vitest.config.mts:3` 註解與 #10 內文）；#10 寫的 Engineer deny 規則只涵蓋 `tests/acceptance/`，搬出去後要另加 deny（`.claude/settings.json`，只有 Amber 能改）；另需 PR、資安檢查。殘餘風險：QA 與 Engineer 的分工界線變模糊。
  - **C 改寫成 Playwright spec，放 `tests/integration/`**。代價：要 build 之後才會跑，比較慢；`tests/integration/` 是 QA 階段放整合與 edge case 測試的位置，語意也不符。殘餘風險：同 A 的語意問題，只是換了目錄。
  - **D 不進 CI**（從 include 排除，只手動跑）。這是放寬：helper 退化後不會再被自動擋下。不建議；要採用需 Amber 明確同意。
- **Spec 推薦：A**。這支自測快（本機 6 個測試，總耗時 7.77s）、不用 build，在 CI 上能擋住 helper 退化；放在 `tests/acceptance/` 底下也繼續受 Engineer deny 規則保護。只要把這類測試寫進契約、補上 §0.3 的差異說明，就不用改任何設定。
- **若採推薦要動的檔**（只列）：`docs/specs/test-contract.md`（§9.5 `:390` 補一句、§0.3 `:22-25` 補一條、v3.9 修訂紀錄）；本文件。#10 Issue 內文不用改（§0.1 規定差異列在契約 §0.3 即可）；`tests/`、`vitest.config.mts` 不用改。

### 7.2 另發現的不一致（提案時只列；Amber 2026-12-29 裁決：第 1、3 項併入 v3.9，第 2 項另立一題 S-18、不改契約）

- **（已處理，見 7.4）§10 與 Issue 標頭沒有引用 §2.7**：`docs/specs/test-contract.md:404-406`、`:409`、`:413` 的 #16、#17、#18、#21、#25 列沒有 §2.7，線上 Issue 的「測試契約」標頭同樣沒有（`gh issue view` 2026-12-29 查）；但這五個分支的測試已經用 `appFiles()` 斷言殘留與非預期檔案（例 `feat/16-edit-meal:tests/acceptance/e2e/edit-meal.spec.ts:381-384`、`feat/25-meals-corrupt:tests/acceptance/e2e/load-error.spec.ts:684`）。目前只靠 §9.5（`:390`）列出 `appFiles(dir)（§2.7）` 間接引用。
- **（另立 S-18，見 7.3；Amber 2026-12-29 裁決 A，契約 v3.10）舊檔序號 `N` 的範圍**：契約 §2.5.1（`:97`）寫 `N` 從 2 起算；helper `BACKUP_FILE_RE`（`main:tests/acceptance/e2e/support/hunger-app.ts:325`）與 `feat/12` 的 `OLD_FILE_RE`（`persistence.spec.ts:36`）用 `(-\d+)?`，`-1`、`-0`、`-01` 也會被當成舊檔。所以 `hunger-meals.corrupt-20261229-101500-1.json` 現在歸入 `backups`，不算 `unexpected`。日期時間部分 `\d{8}-\d{6}` 也不檢查是不是合法的日期時間。S-16 的改寫寫「完整符合 2.5.1 的舊檔格式」，如果照字面嚴格解讀，helper 會比契約寬。
- **（已處理，見 7.4）本文件 §6.3 的行號已過期**：`:377` 寫 `hunger-app.ts:322`（`TEMP_FILE_RE`）、`:340-348`（`appFiles()`），PR #52 合併後實際是 `:323`、`:346-356`。

### 7.3 待 Amber 裁決 → **S-13～S-18 全部已裁決（Amber 2026-12-29，全照 Spec 推薦）**

- [x] **S-13** `feat/12` 遞迴殘留檢查：A 不納入／**B 契約只寫原則（推薦）**／C 完整納入並搬進 helper → **B**（Amber 2026-12-29），契約 v3.9 §2.6.1、§2.7.3「子目錄」
- [x] **S-14** `hunger-` 前綴大小寫：A 分大小寫／**B 前綴不分、已知名稱分（推薦）**／C 全部不分 → **B**（Amber 2026-12-29），契約 v3.9 §2.7.3、§2.7.4；helper 兩行與自測案例交 QA（7.5）
- [x] **S-15** 資料夾形式的 `hunger-*`：**A 算、不分類型（推薦）**／B 只算一般檔案 → **A**（Amber 2026-12-29），契約 v3.9 §2.7.3
- [x] **S-16** §2.7.3 自我參照：**A 原位改寫，用 7.1 的建議全文（推薦）**／B 拆成新條 → **A**（Amber 2026-12-29），契約 v3.9 §2.7.3 照 7.1 建議全文寫入
- [x] **S-17** helper 自測位置：**A 維持原位並寫進契約 §9.5、§0.3（推薦）**／B 搬目錄／C 改成 Playwright spec／D 不進 CI → **A**（Amber 2026-12-29），契約 v3.9 §9.5、§0.3
- [x] 7.2 三項另發現：是否併入 v3.9 一起處理（Spec 建議：第 1、3 項併入；第 2 項另列一題，因為收緊舊檔格式會牽動 helper 的 `BACKUP_FILE_RE`、`feat/12` 的 `OLD_FILE_RE`、`feat/25`／`feat/26` 的 `MAP_LOG_BACKUP_RE`（`load-error.spec.ts:104`、`data-missing.spec.ts:99`），以及 `feat/24` 的 `backup-name.test.ts`） → Amber 2026-12-29：第 1、3 項併入（7.4），第 2 項另立 S-18、不改契約
- [x] **S-18**（Amber 2026-12-29 裁決 A）舊檔序號 `N` 的寫出規則與辨識規則不一致 → **A**（Amber 2026-12-29），契約 v3.10 §2.7.2、§2.7.3 (2)；helper、測試、#24 不改（見 7.6）
  - **問題**：契約 §2.5.1 寫 App 寫出舊檔時 `N` 從 2 起算；但 §2.7.2 用來辨識舊檔的格式沒有寫 `N` 的範圍。實際用的正規表示式都是 `(-\d+)?`，`-1`、`-0`、`-01` 也算舊檔。v3.9 §2.7.3 (2) 寫「完整符合 2.5.1 的舊檔格式」，照字面嚴格讀，`hunger-meals.corrupt-20261229-101500-1.json` 應該算非預期，但 helper 把它歸入 `backups`。
  - **現況（契約／Issue）**：`docs/specs/test-contract.md` §2.5.1（v3.9 為 `:99`，「`N` 從 2 起算」）、§2.7.2（`:111`，「2.5.1 的兩種格式（錨定完整比對）」）、§2.7.3 (2)（`:113`）。線上 #24「規則或規格」步驟 1 把產品端 `isMapLogBackup` 的辨識格式定為 `^hunger-map-log\.corrupt-\d{8}-\d{6}(-\d+)?\.json$`（`gh issue view 24` 2026-12-29 查，內文第 45 行），AC-15「序號為多位數的紀錄舊檔名回傳 true」；`backupFileName` 寫出時依序用 `-2`、`-3`…（第 75 行、AC-7、AC-18）。也就是說，「寫出從 2 起算、辨識接受任意位數」是 #24 本來的設計，只是契約 §2.7.2 沒有寫出來。
  - **現況（測試）**：helper `main:tests/acceptance/e2e/support/hunger-app.ts:325` `BACKUP_FILE_RE`、`feat/12-add-meal:tests/acceptance/e2e/persistence.spec.ts:36` `OLD_FILE_RE`、`feat/25-meals-corrupt:tests/acceptance/e2e/load-error.spec.ts:104`、`feat/26-meals-missing:tests/acceptance/e2e/data-missing.spec.ts:99` `MAP_LOG_BACKUP_RE` 都用 `(-\d+)?`；`feat/24-map-log-corrupt:tests/acceptance/unit/backup-name.test.ts:50-51` 斷言 `-10`、`-123` 為 true，沒有 `-1`、`-0` 的案例。日期時間部分 `\d{8}-\d{6}` 都不檢查是不是合法的日期時間。
  - **選項**：
    - **A 契約寫明兩條規則本來就不同**：§2.7.2 註明「辨識格式＝#24 規則步驟 1 的錨定格式，序號接受任意位數字；2.5.1 的『從 2 起算』只約束 App 寫出」，§2.7.3 (2) 改成引用 §2.7.2。代價：契約兩句；helper、測試、Issue 都不改。殘餘風險：App 若誤寫出 `-1` 或 `-0`，測試辨識不出命名錯誤（算 `backups` 而不是 `unexpected`）；`backupFileName` 的序號由 #24 AC-7、AC-18 的單元測試擋。
    - **B 測試的辨識收緊成 `N ≥ 2`**（`(-([2-9]|[1-9]\d+))?`），`-1`、`-0`、`-01` 改算非預期。代價：helper 與 `feat/12`、`feat/25`、`feat/26` 的正規表示式要改（QA）；產品端 `isMapLogBackup` 仍照 #24 接受任意位數，要不要一起收緊得改 #24 規則與 AC-15，並重做 SEC-D #1 的資安確認。殘餘風險：如果只收緊測試、不收緊產品，App 和測試對「什麼算舊檔」的判斷不一樣（App 會把 `-1` 當成前一份舊檔刪掉，測試卻當成非預期檔案）。
    - **C 照 B，另外也檢查日期時間是否合法**。代價與風險同 B，正規表示式更複雜；`\d{8}-\d{6}` 的格式已經由 #24／#25 的 `backupFileName` 單元測試涵蓋，效益低。
  - **Spec 推薦：A**。#24 已經把辨識格式定成接受任意位數，A 只是把既有設計寫進契約，消除 v3.9 §2.7.3 (2) 的字面歧義，不必改產品規格、測試或重做資安確認；B 會讓 App 和測試對舊檔的判斷不同，或連帶改 #24。
  - **若採推薦要動的檔**（只列）：`docs/specs/test-contract.md`（§2.7.2、§2.7.3 (2)、修訂紀錄）；本文件。

### 7.4 本輪已改（Spec 第五輪，2026-12-29）

- 契約 v3.9（`docs/specs/test-contract.md`，**定稿（Amber 2026-12-29 核准）**；已隨 PR #54 合併，`24483df`）：標題欄改 v3.9、新增 v3.9 修訂紀錄；§0.3 補一條（S-17）；§2.6.1 補暫存檔只建立在根目錄（S-13）；§2.7.3「非預期檔案」照 7.1 建議全文改寫（S-14～S-16），新增「子目錄」條（S-13）；§2.7.4 補「前綴不分大小寫」（S-14）；§9.5 補「helper 自測」（S-17）；§10 #16、#17、#18、#21、#25 列補 §2.7（7.2 第 1 項）。v3.8 及更早的修訂紀錄不動。
- GitHub Issue（`gh issue edit`；原內文備份在本機暫存目錄，不進 repo；改完以 `gh issue view --json body` 抓回，與送出的內文逐字相同，每張只多 `§2.7、` 5 個字元）：#16、#17、#18、#21、#25 的「測試契約」標頭補 §2.7，與契約 §10 一致（7.2 第 1 項）。本地草稿（`07-edit-meal.md`、`08-delete-meal.md`、`09-add-duplicate-flow.md`、`12-onboarding.md`、`15a-load-error-reset.md`）本輪沒改，線上為準（同 6.2 的做法）。
- 本文件 §6.3 的 helper 行號更新為 `:323`、`:346-356`（7.2 第 3 項）。
- 契約與 helper 衝突檢查：PR #47（`docs/spec-37-contract-v3.7`，分支最新 `983c084`）已於 2026-12-29 合併（`73bc8ed`），而且分支最新 commit 是本分支的祖先；本分支的契約基底是 v3.8（PR #50），接著升 v3.9 不會有版號衝突。

### 7.5 待回填給 QA（Spec 不改 `tests/`；依 S-14＝B）

- [ ] **Q-33**（共用 helper；S-14）`appFiles()` 的 `hunger-` 前綴改成不分大小寫，已知名稱的比對仍分大小寫
  - 改動：`main:tests/acceptance/e2e/support/hunger-app.ts:350`（`all`）、`:354`（`unexpected`）的 `name.startsWith('hunger-')` 改成不分大小寫的前綴比對（例：`/^hunger-/i.test(name)`）；`:323`、`:325`、`:326` 的正式檔名、舊檔、暫存檔比對**維持分大小寫**。
  - 自測：`tests/acceptance/unit/support-app-files.test.ts` 補一個案例，例如 `Hunger-meals.json.12345-9f3a0c1d.tmp`、`HUNGER-foo`、`Hunger-meals.json` 都落入 `unexpected`，也都在 `all` 內，不落入 `formal`／`tempResidue`。改回舊 helper 時這個案例要紅（比照 Q-32 的自測驗證方式，L-006）。
  - `feat/12-add-meal:tests/acceptance/e2e/persistence.spec.ts:43` 的 `isAppStray`（`strayTempEntriesDeep` 用）同步改成不分大小寫；`:40-41` 註解「遞迴語意是否納入契約，待 Spec 裁決」改成引用契約 v3.9 §2.7.3「子目錄」（S-13，只改註解）。
  - 做法：比照 Q-32，先開 helper 分支、過資安檢查、由 Amber push 與合併；Q-32 第二步已改用 helper 的七個分支再 merge main 一次就生效，不用逐分支改 spec。這是收緊斷言，不放寬既有測試。
  - 依據：契約 v3.9 §2.7.3、§2.7.4（Amber 2026-12-29 裁決 S-14＝B；契約 v3.9 已核准，Amber 2026-12-29）
  - 狀態：待 QA，**非阻擋**（現行 helper 分大小寫只是少擋一種命名錯誤，不會讓合法實作變紅；不影響各 Issue 開工與合併）。
- S-13、S-15、S-16、S-17 不需要改測試（S-13 讓 `feat/12` 現有的遞迴斷言有契約依據；S-15、S-16 與現行 helper 行為一致；S-17 只把自測現在的位置寫進契約）。

### 7.6 第六輪已改（Spec，2026-12-29；S-18）

> 來源：Amber 2026-12-29 裁決 S-18＝A、核准契約 v3.9（主 agent 轉達）。分支 `spec/s18-contract-v3.9-approved`（從 main `24483df` 開），尚未 push。

- 契約 v3.10（`docs/specs/test-contract.md`，**定稿（Amber 2026-12-29 核准）**）：標題欄改 v3.10、新增 v3.10 修訂紀錄；v3.9 狀態改為「定稿（Amber 2026-12-29 核准）；已隨 PR #54 合併」；§2.7.2 寫明舊檔辨識格式 `^hunger-(map-log|meals)\.corrupt-\d{8}-\d{6}(-\d+)?\.json$`（序號接受任意位數字），並註明 2.5.1「`N` 從 2 起算」只約束 App 寫出，辨識時不檢查序號是否 ≥ 2，也不檢查日期時間是否合法；§2.7.3「非預期檔案」(2)「完整符合 2.5.1 的舊檔格式」改為「符合 2.7.2 的舊檔辨識格式」。
- 版號升 v3.10、不留在 v3.9：v3.9 已經以「待審」內容隨 PR #54 合併，Amber 核准的也是那份內容；契約慣例是「已核准的版本內容不動、新增條文就升版」（v3.8 修訂紀錄：S-31a 原裁決記入 v3.7 不升版，因另有新規則才記到 v3.8，v3.7 核准內容不動）。S-18 改的是規則文字，不是勘誤，所以升版。
- GitHub Issue：不改。#24 的規則步驟 1、AC-15 本來就是「錨定格式、序號接受任意位數」，v3.10 只是把它寫進契約；#24 的「測試契約」標頭（`gh issue view 24` 查，§2.4、§2.5、§3、§4、§7.12、§9）沒有引用 §2.7，`feat/24-map-log-corrupt` 的 e2e 也沒有用 `appFiles()`，所以不需要連動。
- 測試：不改（S-18＝A 與 helper `BACKUP_FILE_RE`、`feat/12` `OLD_FILE_RE`、`feat/25`／`feat/26` `MAP_LOG_BACKUP_RE` 的現行寫法一致）。

## 8. #12 驗收測試四項測試缺陷（QA，2026-12-30）

> 來源：Engineer 實作 `59a80e6` 後 e2e 17 項 13 過、4 紅；Amber 在 Windows 11 副本（`~\hunger-win`）逐項重現，確認四項都是 QA 測試缺陷、非 App 實作錯，核准退回 QA。證據全文見 `ops/lessons.md` L-010、L-011。本節記錄 QA 修正結果。Spec 不需動契約；第 8.3 點有一項建議供 Spec 裁決。

### 8.1 四項缺陷與修正

- [x] **Q-34**（`feat/12-add-meal`；QA 修測試，commit `3dae037`）四項紅燈皆為測試本身的問題
  - **D-1 AC-13「main 端拒絕不合規的新增請求」**（`persistence.spec.ts`，修前 `:466`）
    - 缺陷：invalid 表的「名稱為物件」寫成 `{ toString: () => '牛肉麵' }`，內含函式；`page.evaluate` 報 `Attempting to serialize unexpected value at position "n.toString"`，測試在 `callAddMeal` 即中斷，沒測到 App（L-011 (1)；L-010 分類 (3)「測試手法做不到」）。
    - 修正：改為可序列化的非字串物件 `{ foo: 'bar' }`。沒有改成合法字串（那會真的新增餐點，破壞「資料檔逐位元組不變」斷言）。
  - **D-2 AC-10「重開 App 後餐點庫與時段與順序完全相同」、AC-13 結尾重開**（`persistence.spec.ts`，修前 `:252`、`:501`；AC-11 `:330` 同一原因）
    - 缺陷：`launchApp({ userDataDir })` 未給 `meals`、`onboarding` 預設 `'completed'`，被 `support/hunger-app.ts:133-138` 的誤用防呆（契約 §9.2.1、P-06）擋下（L-011 (2)；L-010 分類 (1)）。重開時若傳 `meals` 會重寫種子、蓋掉 App 剛存的資料，違背測試目的。
    - 修正：**不改 helper**。依契約 §9.2.1「`meals` 未給＋`completed` 必須搭配 `mainScreen: false`」，在 `persistence.spec.ts` 新增本檔區域函式 `reopenApp(userDataDir)`＝`launchApp({ userDataDir, mainScreen: false })` ＋ 自己補上 §9.4 的等價步驟（等四個分頁、`applySize` 內容區 1280×800、`skipOnboardingIfShown`、`dismissAnyPopup`，皆為 helper 已匯出的函式）。AC-10、AC-11、AC-13 三處重開都改用它（原本只列兩處；AC-11 的 `:330` 同樣會被防呆擋下，是同一原因，一併修）。
  - **D-3 AC-11「未按新增就離開不保存」**（`persistence.spec.ts`，修前 `:320`）
    - 缺陷：`fill('開著就關 App 的餐點')` 共 12 字，超過名稱上限 8 字（AC-6、§8.9），新增按鈕停用，後面 `toBeEnabled()` 必紅；App 畫面「目前 12／8」停用為正確行為（L-011 (3)；L-010 分類 (2)「測試資料自己違反規格」）。
    - 修正：改成 7 字的「開著就關App」（同檔兩處引用一併改），斷言維持原意：表單開著、名稱已輸入、按鈕可按，直接關 App，重開後不保存。
  - **D-4 AC-19「窄版新增表單完整顯示且無水平捲軸」**（`add-meal.spec.ts`，修前 `:891-893`）
    - 缺陷：名稱欄為空（0／8、提示「名稱不可空白」），「＋ 新增」停用，對 `[input, cancel, submit]` 做 `click({ trial: true })` 逾時 30000ms（L-011 (4)；L-010 分類 (3)；與視窗大小無關）。
    - 修正：trial click 迴圈前先 `input.fill('牛肉麵')` 並 `expect(submit).toBeEnabled()`；後面「長名稱 9 字」「實際輸入並新增」的步驟不受影響，斷言一個都沒放寬。
  - 不變項：測試標題與數量不變（`add-meal.spec.ts` 11、`persistence.spec.ts` 6、`meal-name.test.ts` 5，與 Issue #12 留言一致）；`src/`、`support/hunger-app.ts`、Issue 測試標題未動。

### 8.2 實跑結果（WSL Ubuntu／Xvfb，sandbox 外）

- `npm run test:unit`：16 檔 202 項全過，覆蓋率 100%。`npm run lint` 無問題；`npm run build` 成功。
- `npm run test:integration`（`env -u WAYLAND_DISPLAY xvfb-run -a -s "-screen 0 1600x1000x24"`）：28 項，27 過、1 紅。
  - D-1、D-2、D-3 對應的 `persistence.spec.ts` 6 項全過（修前 AC-10、AC-11、AC-13 三項紅）。
  - D-4 對應的 AC-19 在 WSL 仍紅，但紅在 `add-meal.spec.ts:843`（`innerWidth` 讀到 480、斷言 `< 480`），這是 L-010 分類 (4)「環境差異」：Xvfb 沒有視窗管理員，外框＝內容區。依交辦不改斷言；Windows 有標題列與框線，內容區 < 480，應過。
  - 為確認 `:843` 之後的斷言（含 D-4 修正處）是否有紅燈，在 scratchpad 複製品（不進 repo）只把 `:843` 的 `toBeLessThan(480)` 改成 `toBeLessThanOrEqual(480)` 重跑：AC-19 整條通過（trial click、水平溢位檢查、實際新增 `牛肉麵` 都過）。**需 Amber 在 Windows 對 repo 原檔重跑一次定案**。

### 8.3 Windows 截圖的水平捲軸：判斷為 #27 範圍，不是 #12 缺陷（待 Spec／Amber 確認）

- 現象：Amber 的 Windows 截圖在窄版視窗底部看到水平捲軸，而 AC-19 修好前測試尚未跑到捲軸斷言。
- 查證（scratchpad 複製品，480 內容寬，開著新增表單時量 `document.documentElement`）：`scrollWidth 674 > clientWidth 480`；超出的元素是主畫面的 `.period-tabs`（右緣 594）與 `.guide-button`（右緣 674），**不是新增表單**；AC-19 的 `horizontalOverflow(dialog)` 只檢查表單範圍，結果為空（表單本身沒有水平溢位）。
- 歸屬：Issue #12 第 31 行「AC-19 …主畫面窄版屬 #27」；#27 AC-3 才要求主畫面「沒有水平捲軸」，且 #27 尚未實作。所以這個捲軸是 #27 範圍，不退給 Engineer。
- 待 Spec 確認（不自行補需求）：AC-19 文字寫「只出現垂直捲軸」，現行測試只檢查表單內部；若 Spec 認為 #12 的 AC-19 也應涵蓋「文件層級沒有水平捲軸」，需改 Issue 與測試，並且 #12 要等 #27 才能過。目前依 Issue 第 31 行解讀，QA 不加斷言。

### 8.4 順便記錄（Engineer 自行決定的 5 點，待 Spec 確認；QA 不處理，與現有斷言的關係已查）

| # | Engineer 的決定 | 與驗收測試斷言的關係 |
|---|---|---|
| 1 | 重複時段回 `invalid-input` | `persistence.spec.ts` AC-13 只斷言「資料檔不變」，不斷言錯誤代碼，不衝突 |
| 2 | 讀取失敗畫面最小版（完整屬 #25） | AC-14 只斷言資料檔／資料夾沒被改動，不斷言畫面，不衝突 |
| 3 | addMeal 失敗時表單保持開啟、無錯誤提示（屬 #19） | 現有測試未斷言寫入失敗畫面，不衝突 |
| 4 | `getInitialState()` 目前只回 `meals` | 驗收測試不呼叫 `getInitialState`，不衝突 |
| 5 | 資料檔多餘鍵視為損毀、依固定順序重排 | 測試只對 JSON 做「可解析」與「遞迴蒐集字串值」，不依賴鍵集合，不衝突 |

### 8.5 AC-19 在 Windows 縮窗不生效（Q-35，QA，2026-12-30）

- [x] **Q-35**（`feat/12-add-meal`；QA 修測試，commit `a131ac8`）AC-19 縮窗前未處理視窗當下狀態
  - 現象（Amber 在 Windows 11 實測）：AC-19「窄版新增表單完整顯示且無水平捲軸」執行時視窗處於「最大化或貼齊（Snap）」，必須手動調整視窗，測試才能繼續（`add-meal.spec.ts` 的 `innerWidth` poll 等不到縮小）。
  - 查證：`src/main/index.ts:20` 為 `new BrowserWindow({ width: 1280, height: 800 })`，無 `minWidth`、無預設最大化，App 沒有擋縮窗；測試原本只處理 `isMaximized()` → `unmaximize()`，沒處理貼齊、全螢幕、最小化；Windows 對這類狀態視窗的 `setSize` 可能被忽略或被還原。分類：L-010 (3)「測試手法做不到」（測試沒讓視窗進入可縮小的狀態），不是 App 缺陷。
  - 修正（`add-meal.spec.ts` 約 `:836-863`）：`setSize` 前無條件呼叫 `setFullScreen(false)`、`unmaximize()`、`restore()`；用 `expect.poll` 等到 `isMaximized()`／`isMinimized()`／`isFullScreen()` 都為 false（Windows 上狀態切換可能非同步）；再用 `setBounds({ x, y, width: 480, height: 600 })`（x／y 取主要螢幕 `workArea` 左上角偏移 40）明確指定外框，保留 `setSize(480, 600)` 與 `getSize()` 等於 `[480, 600]` 的斷言。
  - 沒動的斷言：`toBeLessThan(480)`、`innerWidth > 400`、`innerHeight < 600`、`horizontalOverflow`、`getSize`、版面與按鈕檢查等全部原樣；測試標題與數量不變（add-meal 11、persistence 6、meal-name 5）。`support/hunger-app.ts`、`src/` 未動。
  - WSL 實跑（Xvfb，sandbox 外）：`npm run lint` 無問題、`npm run build` 成功；`npm run test:integration` 28 項 27 過、1 紅。紅的仍是 AC-19，位置由原 `:843` 移到 `:864`（同一條 `toBeLessThan(480)`，僅因新增前置程式碼而行號後移），錯誤同為 `innerWidth` 讀到 480（Xvfb 無視窗管理員，外框＝內容區，L-010 分類 (4)）；新增的前置動作與 `expect(size).toEqual([480, 600])` 都通過，紅燈沒有提前。其餘 27 項不退步。
  - **待 Amber 在 Windows 重跑**：WSL 無法驗證「最大化／貼齊狀態下縮窗」的實際效果。若 Windows 重跑仍需手動調整視窗，根因可能是 Windows 對貼齊視窗的 `setBounds`／`setSize` 另有限制（例如需先拖離貼齊位置），請回報現象與視窗狀態，再決定是否在 helper 的 `launchApp` 加入視窗狀態重設（屬共用檔，需主 agent 核准）。

- [x] **Q-35 補強**（`feat/12-add-meal`；QA 修測試；code-reviewer 審查 `a131ac8` 通過但提出四點低嚴重度弱點，皆只增加穩定性、不放寬斷言）
  - 弱點與改法（`add-meal.spec.ts` `:835-901`）：
    1. `setBounds` 的 x／y 原本硬加 40，workArea 較小時視窗可能落在可用範圍外 → 改為 `targetBounds`，x／y 用 `Math.max(area.x, Math.min(area.x + 40, area.x + area.width - 480))`（y 同理）夾在 workArea 內；workArea 比 480×600 小時夾到 workArea 原點（`:861-871`）。
    2. `expect(size).toEqual([480, 600])` 之前沒有等待 → 新增 `expect.poll` 輪詢 `getBounds()` 的寬高到等於目標，輪詢中不符就重送 `setBounds`（最多 5 次、逾時 15 秒，message 含設定前外框與目標）；狀態輪詢（最大化／最小化／全螢幕）逾時也拉長到 15 秒（`:845-898`）。最後的 `expect(size).toEqual([480, 600])` 原樣保留（`:900`）。
    3. 貼齊（Snap）視窗的 `isMaximized()` 常為 false，狀態輪詢不能證明已脫離貼齊 → 離開狀態前先記下 `before = getBounds()`（`:842`），設定後輪詢外框寬高吻合目標，作為「已脫離貼齊且縮窗生效」的證據；`before` 與目標一併寫進失敗 message，Windows 若仍不生效可直接看到現象。
    4. 檔頭註解 `:20-21` 改成與現行寫法一致（`setBounds`／`setSize`、先離開狀態並輪詢）；舊 poll 的 message「小於 640」改為「小於 480」，與斷言 `toBeLessThan(480)` 一致（只改字串，斷言數值未動，`:901`）。
  - 沒動：所有斷言（`getSize` 等於 `[480, 600]`、`innerWidth < 480`、`> 400`、`innerHeight < 600`、`horizontalOverflow`、trial click、boxes）；測試標題與數量不變（add-meal 11、persistence 6、meal-name 5）；`src/`、`support/hunger-app.ts` 未動。
  - WSL 實跑（Xvfb，sandbox 外）：`npm run lint` 無問題、`npm run build` 成功、`npm run test:unit` 16 檔 202 項全過；`npm run test:integration` 28 項 27 過、1 紅。紅的仍是 AC-19，位置 `:901`（`innerWidth` 在 Xvfb 讀到 480，L-010 (4) 環境差異），新增的狀態輪詢、外框輪詢與 `expect(size).toEqual([480, 600])` 都通過，紅燈沒有提前到新前置動作。
  - **仍待 Amber 在 Windows 重跑**：WSL 無法驗證「最大化／貼齊狀態下縮窗」的實際效果，也無法驗證新輪詢在真實視窗管理員下的時序。若 Windows 外框輪詢逾時，失敗 message 會列出設定前外框與目標，請貼回該段，據此判斷是否需在 helper 的 `launchApp` 加視窗狀態重設（共用檔，需主 agent 核准）。

## 9. #12 合併後回填（Spec Creator，2026-12-30）

> 來源：PR #58（#12，已合併 `ccc0ae9`）、本檔 §8.3、§8.4、`docs/security/2026-12-30-pr-12-add-meal.md`「殘餘風險（不阻擋）」第 2 點。依停損線（`ops/lessons.md` L-014）分類：只有 9.2 的歸屬會讓測試無法判定對錯，所以只有它寫進契約（v3.11 §6.2.7，已核准（Amber 2026-12-30））；9.1、9.3、9.4 只列在本節，不改契約正文（Amber 2026-12-30 已裁決 S-19～S-21，皆不需改契約正文）。
> Amber 2026-12-30 已裁決、本節不處理：「helper 防呆是否放行 `userDataDir` 已有餐點庫檔的重開」不處理。#12 已選擇不改 helper（§8.1 D-2，本檔區域函式 `reopenApp`），#13 用同樣的測試端改法處理（QA 進行中），`support/hunger-app.ts` 的防呆（契約 §9.2.1、P-06）不變。

### 9.1 Engineer 自行決定的 5 點：對照契約（接續 §8.4）

以 main（`22ab1fc`）的實作逐項對照契約 v3.10 正文。5 點都沒有和契約衝突，也都不改變驗收測試能否判定對錯（§8.4 已查證）。

| # | Engineer 的決定 | 實作位置 | 契約有沒有寫 | 衝突 | Spec 推薦 |
|---|---|---|---|---|---|
| a | 新增時，時段陣列有重複值就回 `invalid-input` | `src/shared/meals.ts:36-45` `parsePeriods`（重複即回 null）、`src/shared/meal-service.ts:48-54`、`:80` | 部分有寫：§2.2.2 規定**資料檔**的 `periods`「不重複」；§3.1.2 規定 `invalid-input`＝「參數型別或規則不合」。**IPC 參數**有重複值時要拒絕還是去重，契約與 #12 都沒寫明（#12 只寫「四個固定值、至少一個」） | 無 | **A：照現況（拒絕，回 `invalid-input`）**。理由：正常畫面不會送出重複值（`AddMealDialog.tsx:113` 依固定順序過濾後才送出），只有直接呼叫 IPC 才會遇到；拒絕和「資料檔不重複」一致，也符合 SEC-C #6「main 重新驗證」的方向。建議 #16 `editMeal`、#18 `updateMealPeriods` 套用同一規則，等契約之後因其他原因升版時，再把一句「`periods` 參數有重複值＝`invalid-input`」併入 §3.1.2，本輪不升版 |
| b | 讀取失敗畫面只做最小版（完整版屬 #25） | `src/renderer/App.tsx:42-50`（只有 `<h2>`「讀不到你的餐點資料」與一行「Hunger 沒有清除任何資料。」，沒有分頁和「操作引導」） | 有寫：#12「讀取」段寫明「錯誤畫面與重試、重新開始屬 #25」，只要求不以可寫入的空餐點庫運作；§7.13 的完整版型歸 #25、#26 | 無 | **A：照現況**。標題與「沒有分頁、沒有操作引導」已經符合 §7.13；第二行是暫時文字（設計稿的完整文字是「Hunger 沒有清除任何資料，也沒有自動建立空白的餐點庫。」，#25 AC-1），由 #25 依 #25 規則換成完整卡片，#25 的驗收測試會斷言完整文案 |
| c | `addMeal` 失敗時表單保持開啟、沒有錯誤提示（屬 #19） | `src/renderer/App.tsx:55-62`（`ok: false` 就回 false、不更新清單）、`src/renderer/AddMealDialog.tsx:108-116`（恢復按鈕可按） | 有寫：#12「本機保存」寫明「失敗時的畫面處理屬 #19；本 Issue 至少要保證原檔不被破壞、記憶體狀態不變」；#19 AC-1、AC-7 規定錯誤框、「重試」「取消」 | 無 | **A：照現況**，由 #19 補上 `write-failed` 的錯誤框。另記：`duplicate-name`、`locked`、`invalid-input` 只有在畫面狀態和 main 不一致（例如直接呼叫 IPC）時才會回到畫面，#19 沒有規定這些情況的畫面；目前「表單保持開啟、不顯示錯誤」不會造成資料錯誤，**不擋、不另立需求**，若 QA 或使用者實測遇到再提 |
| d | `getInitialState()` 目前只回 `meals` | `src/shared/hunger-api.ts:20`、`:24`；`src/shared/meal-service.ts:69-72`（`status` 只有 `ok`／`unreadable`） | 有寫：§3.3 表 A1「建立於」欄寫「#12（`onboardingCompleted` #21、`mapLogPaused` #24 補欄位）」；`status: 'missing'` 依 #12「檔案不存在一律以空餐點庫開啟」，由 #21／#26 加入 | 無 | **A：照現況，不改契約**。A1 表格列的是完成後的完整形狀，「建立於」欄已寫明分批補欄位；#21、#24、#26 實作時各自補上 |
| e | 資料檔有多餘的鍵就整份視為損毀；讀取後依固定順序重排 | 多餘鍵：`src/shared/meals.ts:29-33` `hasExactKeys`（頂層 `:68`、每筆 `:48`）。重排：`:44`（讀進來的 `periods` 依 §3.2 固定順序排列）、`:84-90`（寫出時鍵依 `id`、`name`、`periods`、`createdAt` 的順序）。「依固定順序重排」以這兩處理解，原句沒有說明指哪一個，Spec 依程式碼判讀 | 有寫：§2.1.4「出現本文件沒列的鍵……就整份不合規」、§2.2.1、§2.2.2；§2.2.2「`periods` 順序不限，App 寫出時依 §3.2 的固定順序」；§2.1.2「鍵的順序不在契約內」 | 無 | **A：照現況**。多餘鍵視為損毀是契約原文；時段重排只是把合法、順序不同的時段改成固定順序，不是 §2.2.4 禁止的「修正壞掉的筆數」（順序不同本來就合法），也不會在讀取時寫檔，下次寫入成功時才以固定順序寫出 |

- [x] **S-19 已裁決（Amber 2026-12-30）：a～e 全部照現況**，不改程式、不改契約正文。#16 `editMeal`、#18 `updateMealPeriods` 沿用 a 的「時段參數有重複值就拒絕，回 `invalid-input`」；等契約下次因別的原因升版時，再把這一句補進 §3.1.2。

### 9.2 AC-19 水平捲軸歸屬（Amber 2026-12-30 已裁決，回填 §8.3）

- [x] 裁決：主畫面窄版的水平捲軸屬 #27；#12 與 #13 的測試只量各自的區塊（#12：新增表單；#13：轉盤與結果區），不量文件層級。
- [x] 寫進契約：`docs/specs/test-contract.md` v3.11 §6.2.7（含量測判定，**已核准（Amber 2026-12-30）**，契約標頭改為定稿）、修訂紀錄 v3.11。#12、#13、#27 在 §10 都已引用 §6，§10 不變。
- 現況查證：
  - #12（main `22ab1fc`）`tests/acceptance/e2e/add-meal.spec.ts:797-812` `horizontalOverflow(dialog)` 只量對話框，`:919-920` 斷言對話框左緣 ≥ 0、右緣 ≤ `innerWidth`，已符合 §6.2.7，**不用改測試**；只差 Issue 文字。
  - #13（`origin/feat/13-spin` `dba8903`）`tests/acceptance/e2e/spin.spec.ts:328` 的 `pageOverflowsX` 量的是 `document.documentElement` 與 `body`（文件層級），`:944` 斷言它為 false。依 §6.2.7 要改成只量轉盤與結果區，見下方交 QA 待辦。
  - #27（`origin/feat/27-narrow-layout` `8eb7aa0`）AC-3、AC-10 本來就量文件層級，不用改。
- [ ] **交 QA 待辦（可開工：契約 v3.11 已核准，Amber 2026-12-30）**（Spec 不改 `tests/`；不編 Q 號，避免與同時進行的 QA session 撞號，由主 agent 指派）：`feat/13-spin` 的 `spin.spec.ts` › `結果區寬度小於 700 時改用精簡版`（AC-13），把 `:328` 的文件層級 `pageOverflowsX` 換成 §6.2.7 的區塊量法（轉盤根元素 `[aria-roledescription="轉盤"]` 與 `[data-testid="result-area"]`，各含子孫：沒有 `scrollWidth > clientWidth + 1`，左緣 ≥ 0、右緣不大於 `innerWidth` 或 `documentElement.clientWidth`）。測試標題、數量不變，其他斷言不放寬。可以和 QA 正在做的 #13 測試修正（AC-7 重開 App）放在同一輪。
- [x] **Issue 需同步的文字**（契約 v3.11 已核准（Amber 2026-12-30）；**待本分支合併後由 Spec 執行**，以 `gh issue edit` 更新，改前先備份線上內文）：
  - **已完成（2026-12-31 查證）**：PR #60 合併後 Spec 已同步。`gh issue view` 線上內文：#12 第 31、139 行，#13 第 34、108 行，#27 第 50 行皆已是下表「改成」的文字。

| Issue | 位置（以 2026-12-30 線上內文的行號為準） | 現在 | 改成 |
|---|---|---|---|
| #12 | 「規則或規格」測試契約段第 31 行 | 「AC-19 的 480×600 為外框（契約 §6.2.4）；測試先在寬版開啟表單再縮小視窗，主畫面窄版屬 #27。」 | 句末補：「AC-19 的『只出現垂直捲軸』只量新增表單本身，不量文件層級（契約 §6.2.7）。」 |
| #12 | AC-19（第 139 行） | 「……名稱欄與「取消」「＋ 新增」都看得到也按得到，只出現垂直捲軸（US-08 AC7 新增表單部分）。」 | 「……都看得到也按得到，表單內只出現垂直捲軸、沒有水平溢位（只量新增表單；主畫面窄版的水平捲軸屬 #27，契約 §6.2.7）（US-08 AC7 新增表單部分）。」驗收測試名稱不變 |
| #13 | 「規則或規格」測試契約段第 34 行 | 「……AC-13 的「內容寬 1024」以 `setContentSize(1024, 720)` 設定（§6.2.4）。」 | 句末補：「AC-13 的『頁面沒有水平捲軸』只量轉盤與結果區，不量文件層級；主畫面的文件層級水平捲軸屬 #27（契約 §6.2.7）。」 |
| #13 | AC-13（第 108 行） | 「……「再轉一次」與名稱不重疊，頁面沒有水平捲軸（`docs/design/README.md` §8.3）。」 | 「……「再轉一次」與名稱不重疊，轉盤與結果區沒有水平溢位（只量這兩個區塊，契約 §6.2.7）（`docs/design/README.md` §8.3）。」驗收測試名稱不變 |
| #27 | 「窄版主畫面」第 50 行 | 「根容器 `overflow-x: hidden`……任何寬度只出現垂直捲軸。」 | 句末補：「主畫面文件層級的水平捲軸由本 Issue 負責；#12 AC-19、#13 AC-13 只量各自區塊（契約 §6.2.7）。」AC-3、AC-10 不變 |

### 9.3 同類措辭（Amber 2026-12-30 裁決 S-20：不比照，維持現況）

依全域規則「修正某處時一併檢查類似內容」，以線上 Issue 內文與各分支測試查到下列同類寫法。依 S-20 裁決只留紀錄，Issue 與測試都不改。

| Issue | AC 與措辭 | 測試現況（分支 SHA） | 不比照的後果 |
|---|---|---|---|
| #14 | AC-8（內容寬 1024，精簡版不足提示）「頁面沒有水平捲軸」；AC-9（外框 480×600 不足彈窗）「只出現垂直捲軸」 | `origin/feat/14-spin-guard` `412ddac`：`not-enough.spec.ts:254` 文件層級 `pageOverflowsX`、`:827` 斷言（AC-8）；AC-9 的 `horizontalOverflow(dialog)`（`:426-430`）只量對話框 | AC-8 的文件層級斷言在 #27 實作前，若中寬主畫面有水平溢位就會紅，紅燈不是 #14 的問題 |
| #20 | AC-11（內容寬 1024，結果保留但不足的精簡版） | `origin/feat/20-result-per-period` `a8134fb`：`result-lifecycle.spec.ts:560` 文件層級 `pageOverflowsX`、`:1223` 斷言 | 同上 |
| #16 AC-14、#17 AC-8、#18 AC-14、#19 AC-6 | 外框 480×600 的對話框「只出現垂直捲軸」或「頁面只出現垂直捲軸」 | 各分支測試沒查到文件層級的 `scrollWidth` 斷言（`git grep` `documentElement.scrollWidth`／`root.scrollWidth`／`body.scrollWidth`／`pageOverflowsX`），`documentElement.clientWidth` 只用來算寬度 | 測試現在不會因主畫面紅；只是 Issue 措辭（尤其 #18、#19 的「頁面」）可能被讀成文件層級 |
| #25 AC-9／AC-19、#26 AC-6／AC-11 | 錯誤畫面 | 文件層級（`load-error.spec.ts:780-782`、`data-missing.spec.ts:708-710`）。錯誤畫面沒有主畫面的頁首與分頁（§7.13），整頁就是受測畫面 | 不受影響，不需要比照 |
| #28 AC-2 | 窄版總驗收（含主畫面） | 文件層級 | 屬總驗收，排在 #27 之後，不需要比照 |

- [x] **S-20 已裁決（Amber 2026-12-30）：不擴大，只做 #12、#13**（含 §6.2.7 已寫的 #27 歸屬句）。上表 #14、#16、#17、#18、#19、#20 不比照，Issue 措辭與測試維持現況；Spec 原本推薦的擴大版，以及 #14 AC-8（`not-enough.spec.ts:254`、`:827`）、#20 AC-11（`result-lifecycle.spec.ts:560`、`:1223`）的測試調整一律不做。等 Engineer 做到這些 Issue 時若因主畫面的文件層級水平捲軸紅燈，再走退回流程處理。
  - 當時的選項（保留紀錄）：A 擴大（Spec 原推薦）；B 不擴大，紅燈時再處理（**採用**）。

### 9.4 名稱允許零寬字元與 bidi 控制字元（回填 #12 資安殘餘風險第 2 點）

- 出處（`git grep -n -E '零寬|bidi|U\+200B'`）：
  - `docs/security/2026-12-30-pr-12-add-meal.md:50`（「殘餘風險（不阻擋）」第 2 點）：「名稱允許零寬字元、bidi 控制字元（例如 U+200B、U+202E），可能造成畫面上看起來同名或顯示錯亂。單機單人使用，無跨使用者攻擊面，屬 UX 議題，是否收緊由 Spec 決定。」
  - `tests/acceptance/unit/meal-name.test.ts:44-45`（main，#12 的 QA 驗收測試）：斷言 `normalizeName` 保留 U+200B（「trim() 不認的字元（零寬空格 U+200B）不是空白，必須保留」）。這條只斷言 trim 的行為，不斷言名稱能不能新增。
  - 本檔在本節以前沒有這一項；其他 `docs/security/*.md` 命中的「零寬／bidi」都是文件本身的隱藏字元掃描，和名稱規則無關。
- 現況（以 `src/shared/meal-name.ts` 同樣的 `trim()` 與 `Intl.Segmenter` 在 Node 實測）：只有一個 U+200B 的名稱不算空白、算 1 個字，可以新增，清單上會看起來是空白列；「牛肉麵」後面接 U+200B 算 4 個字，`nameKey` 和「牛肉麵」不同，可以新增成看起來同名的第二筆；U+202E 開頭的名稱可以新增；依 Unicode 雙向演算法，可能讓同一段落裡排在它後面的文字反向顯示（沒有在 App 畫面上實測）。U+FEFF 會被 `trim()` 去掉，不受影響。
- 影響：PRD「附錄：自檢紀錄（red-team-prd）」R2 寫「名稱不可空白、不可同名，所以每個時段的 3 個一定是 3 個不同的餐點」。用貼上的方式輸入不可見字元時，可能出現「看起來同名的 3 個」也能轉盤。這類字元通常要貼上才會輸入（沒有在 Windows 輸入法上實測）；資料只存在本機、只有使用者自己看得到，沒有跨使用者的攻擊面。
- 不能直接整類禁止的原因：組合 emoji 需要 U+200D（ZWJ，例如家庭 emoji 是 U+1F468、U+200D、U+1F469、U+200D、U+1F467 組成，#12 AC-7），部分旗幟 emoji 需要 U+E0020–U+E007F（tag 字元），它們和零寬、bidi 控制字元同屬 Unicode Cf（格式字元）類別。收緊規則必須逐一列出要禁止的字元。
- [x] **S-21 已裁決（Amber 2026-12-30）：不收緊，記為已知限制**（採下方 A）。名稱規則、PRD、#12／#16／#18 都不改；B、C 保留為日後選項，Launch 前 QA 若實測發現影響使用再另案提出。當時的選項如下（保留紀錄）：
  - **A：不收緊，維持現況**（Spec 推薦，**採用**），記為已知限制。理由：不會改變現有 App 行為，也不影響測試判定（停損線以下）；收緊等於修改 PRD §6 的名稱規則，要走 PM → UI/UX（新的停用原因文字與優先序）→ Spec，並且要改已合併的 #12 與 #16、#18 的規則和測試；風險只影響使用者自己。Launch 前的 QA 若實測發現影響使用，再另案提出。
  - B（日後選項）：只做顯示隔離，不改名稱規則（名稱改用 `<bdi>` 或 CSS `unicode-bidi: isolate` 呈現，讓 bidi 字元只影響名稱本身）。這是新的呈現需求，要 UI/UX 確認，並且要指定由哪張 Issue 負責。
  - C（日後選項）：收緊名稱規則（例如拒絕 U+200B、U+200C、U+2060、U+200E、U+200F、U+202A–U+202E、U+2066–U+2069，以及只由不可見字元組成的名稱；保留 ZWJ 與 tag 字元）。要改 PRD，並決定停用原因文字，影響 #12（已合併）、#16、#18。

### 9.5 紀錄：Windows 上 userData 路徑是一個檔案時（無資安影響，不需要裁決）

- 情境：`app.getPath('userData')` 指到的位置是一個**檔案**而不是資料夾。
- 讀取：`src/main/meals-file.ts:32-39` 讀 `<userData>/hunger-meals.json`。Windows 回 `ENOENT`，判成 `missing`，#12 依規則以空餐點庫開啟（Linux 回 `ENOTDIR`，判成讀取失敗；平台不同但兩種結果都安全，對照 `ops/lessons.md` L-013）。
- 寫入：`src/main/meals-file.ts:47` 以 `open(tempPath, 'wx')` 建立暫存檔，因為上層不是資料夾而失敗，丟出例外後回 `write-failed`（`src/shared/meal-service.ts:86-90`），記憶體狀態不變，**不會覆寫任何檔案**（包含那個擋在 userData 位置的檔案），也不會留下暫存檔。
- 資安：無影響。路徑來自 `app.getPath('userData')`，任何 IPC 都不接受路徑參數（契約 §2.1.1），外部無法控制；這個情境只會在使用者或其他程式自己把 userData 換成檔案時發生。
- 處理：只記錄，不改 Issue、不改契約、不加測試。#21／#26 加入「引導已完成但餐點庫不存在」之後，這個情境的畫面依 #26 規則判定；Chromium 本身在 userData 不可用時可能更早失敗，不在本專案範圍。

## 10. #14 Engineer 交付後待回填（主 agent 記錄，2026-12-31）

> 來源：`feat/14-spin-guard`（commit `8500cc8`、`824bd1c`、`bf0c52b`，已 push；尚未合併）、資安檢查通過（`docs/security/2026-12-30-pr-14-spin-guard.md`，在該分支上）。依 CLAUDE.md 規則 7：屬於 QA／Spec／Amber 的項目不由 Engineer 繞過關卡，記為待回填，換階段時一併交接。編號接續 §8（Q-35、S-21）：Q-36、Q-37、S-22。其餘為下游提醒與 Amber 事項，不編號。

- [x] **Q-36**（QA；#14 測試 19 項舊驗收測試不處理不足彈窗）
  - **結案（2026-12-31，`cbc671b`）**：Amber 核准退回 QA（L-019）。QA export 共用 `selectTab`，add-meal／persistence／spin 改用共用版；period-tabs 兩項與 persistence「main 端拒絕」（reload 後彈窗已在）補 `dismissAnyPopup`；未刪改斷言、未 skip。xvfb 實跑 52 項過 50 項，剩 2 紅為 Q-37。「19 項」實為下列 18 項加 `add-meal.spec.ts:816`（屬 Q-37）。資安紀錄 `docs/security/2026-12-31-pr-14-spin-guard-q36.md`。
  - 問題：這 19 項的本地 `selectTab` 只點分頁，不處理 #14 新增的「不足彈窗」。彈窗開啟時 `.app-shell` 為 inert，點擊報 `element is inert`。
  - 位置（`tests/acceptance/e2e/`）：`add-meal.spec.ts` 10 項（`:232`、`:294`、`:344`、`:414`、`:450`、`:490`、`:550`、`:609`、`:654`、`:713`）、`period-tabs.spec.ts` 2 項（`:167`、`:260`）、`persistence.spec.ts` 4 項（`:238`、`:300`、`:371`、`:444`）、`spin.spec.ts` 2 項（`:430`、`:664`）；`add-meal.spec.ts:816` 另列（見 Q-37）。
  - 建議：共用的 `support/hunger-app.ts` 已 export `dismissAnyPopup`（`:224`）；會關彈窗的 `selectTab`（`:236`）**沒有 export**，要改用共用版得先 export。各 spec 也可在本地 `selectTab` 後呼叫 `dismissAnyPopup`。
  - 證據：Engineer 暫時關掉彈窗後，35 項中 34 項通過。
  - 狀態：~~待 Amber 決定是否退回 QA~~ → Amber 2026-12-31 核准退回（L-019），QA 已修（見上方結案）。Engineer 不得修改 `tests/acceptance/`。
- [x] **Q-37**（QA／Amber Windows 實跑；L-010 第 4 類）
  - **結案（2026-12-31）**：Amber 在 Windows 實跑 `add-meal.spec.ts:811`（原 `:816`）與 `not-enough.spec.ts:834`（測試宣告行；失敗斷言在 `:852`，該檔未改過）兩項皆通過；Xvfb 紅燈確認為環境差異。注意：Windows 實跑前須重新 `npm run build`（Playwright 跑 `out/`，首次因舊 build 全紅）。
  - `not-enough.spec.ts:852`（AC-9）斷言視窗縮小後 renderer 寬度 < 480，Xvfb 沒有視窗管理員，得 480。
  - `add-meal.spec.ts:816` 彈窗關閉後仍失敗（同檔 `:903` 有同樣斷言）；原因為**推測、未實證**。
  - 需在 Windows 實跑確認。
- [x] **S-22**（Spec；請確認 Engineer 的解讀）：`show(period)` 會把該時段記為「這次開啟已跳過」，所以規則 2 跳窗後，同時段切換不會再因規則 1 重複跳出彈窗。請 Spec 確認是否符合契約意圖。
  - **結案（2026-12-31）**：Spec 確認符合契約意圖。依據：README §4.4 第 1 點「同一時段只跳一次」、05 規則 1 以「尚未跳過窗」判斷、PRD 不要每次切換都打斷使用者；規則 2「不受只跳一次限制」只管規則 2 本身。已在 `issues/05-not-enough-guidance.md` 規則 2 補一句明文，程式與 `renderer-use-not-enough-popup.test.ts:80` 不需改。

下游提醒（交接給對應 Issue 的 Engineer／Spec，不需裁決）：

- **#16／#17／#18**：呼叫 `show(period)` 觸發規則 2，焦點規則見契約 §7.6。
- **#20**：「結果保留」情境的彈窗文案尚未做。
- **#21**：資料載入後立刻 `arrive(openedAt)`；引導顯示中或剛結束時，需抑制開啟彈窗。
- **#27**：窄窗下文件層級有水平溢出（與 §9.2、§9.3 的 #14 AC-8／AC-9 文件層級量測同源）。

待 Amber：

- [ ] Issue #14「平台驗證」列的 Windows 11 手動步驟。

## 11. #16／#17／#21 Engineer 交付後待回填（主 agent 記錄，2026-12-31）

> 來源：Engineer #16（編輯餐點）、#17（刪除餐點）、#21（首次引導）交付回報與資安 #21 審查。Amber 2026-12-31 裁決：#16／#17 的 7 項紅燈退回 QA（`ops/lessons.md` L-020）；#21 空餐點庫檔做法接受、請 Spec 補契約；#17 空字串 id 與單一實例問題都記進 followups。依 CLAUDE.md 規則 7 記為待回填，換階段時一併交接。編號接續 §10（Q-37、S-22）：Q-38、Q-39、S-23～S-25。其餘為 Engineer 自行決定點，不編號。

- [ ] **Q-38**（QA；**阻擋 #16、#17 PR**；Amber 2026-12-31 核准退回，L-020）：修下列 3 類共 7 項測試缺陷，不刪改斷言、不 skip。
  - (a) 重開 App 傳 `meals: undefined`，被 `support/hunger-app.ts:134` 防呆（契約 §9.2.1，P-06）throw，沒碰到 App（5 項）：`edit-meal.spec.ts:842`（AC-6）、`:967`（AC-8）；`delete-meal.spec.ts:493`（AC-2）、`:568`（AC-3）、`:1052`（AC-9）。根源是 `delete-meal.spec.ts:76-85` 的 `launchWithMeals` 沿用 `userDataDir` 重開。改法：重開用 `launchApp({ userDataDir, mainScreen: false })` 自己等分頁（範例 `persistence.spec.ts` 的 `reopenApp`）。
  - (b) `page.evaluate` 傳含函式的物件不可序列化（1 項）：`edit-meal.spec.ts:1150` `{ toString: () => '牛肉麵' }`。
  - (c) `click({ trial: true })` 對停用按鈕等到逾時（1 項）：`edit-meal.spec.ts:1533-1544` 的 `reachable()` 在 AC-14（`:1449`）初始「沒有可儲存的變更」狀態測「儲存」。
  - 修完後在 Issue #16、#17、#21 補留言最新 QA SHA 與測試數。三張 Issue 上的 QA 留言 SHA 都已過期：

    | Issue | Issue 留言的 SHA | 分支上 QA 最後一個 commit |
    |---|---|---|
    | #16 | `67a038e` | `83a5eda` |
    | #17 | `a750bcf` | `e9d7462` |
    | #21 | `5e73297` | `d1dd1a2` |

- [ ] **Q-39**（Amber Windows 實跑；非 QA 修改；L-010 第 4 類、L-017、L-019）：Xvfb 無視窗管理員，視窗寬度 `< 480` 類斷言在 WSL 無法判定。
  - `edit-meal.spec.ts:1449`（AC-14，須等 Q-38 (c) 修完再跑；`:1484` 為寬度斷言）、`delete-meal.spec.ts:911`（AC-8，`:946` 為寬度斷言）。
  - 以及 #16、#17、#21 各 Issue「平台驗證」列的 Windows 11 手動步驟。
  - 注意：Windows 實跑前須重新 `npm run build`（見 Q-37）。
  - CI（windows-latest）實況（2026-12-31 push 後）：`delete-meal.spec.ts:911` 已通過；`edit-meal.spec.ts:1449` 紅，與 Q-38 (c) 相符。#16、#17 其餘 CI 紅項與 Q-38 完全一致。
- [ ] **Q-40**（QA；共用 helper 時序缺陷，CI 不穩；Amber 2026-12-31 核准併入 Q-38 這輪修）：`launchApp` 偵測自動跳出的不足彈窗只等固定時間，慢機上彈窗晚出現，接著切分頁被 inert 擋住。
  - 現象：PR #67（純文件）的 CI run 52904307944 在 windows-latest 紅 `spin.spec.ts:517`「轉動中再按不會開始第二次轉動」，`locator.click: Timeout 30000ms exceeded`、`element is inert`；同一 commit 的 push run 52904261275 綠，重跑後也綠。
  - 根因：`tests/acceptance/e2e/support/hunger-app.ts` 的 `launchApp` 只用 `dismissAnyPopup(page, skipped ? 300 : 600)` 等彈窗（:177），逾時就當沒有彈窗；之後 `selectTab`（:236-238）先點分頁再關彈窗。初始時段不足 3 個、且彈窗晚於等待時間才出現時，點分頁那一刻 `.app-shell` 已 inert。
  - 影響：所有經 `launchApp` 指定 `tab`、初始時段不足 3 個的測試，在任何 PR 的 CI 都可能偶發失敗。
  - 修法方向（由 QA 決定，不放寬斷言）：以確定的「初始資料已載入」訊號取代固定等待時間再判斷彈窗；或 `selectTab` 點分頁前先處理已開啟的彈窗。修完在 Windows CI 至少連跑兩次確認穩定。
  - 實作摘要（QA，2026-12-31，分支 `qa/launchapp-popup-wait`，只改 `tests/acceptance/e2e/support/hunger-app.ts`）：查證後根因修正為「逾時被當成沒有彈窗」而非「彈窗晚出現」——`App.tsx` 在餐點庫載入完成前整個畫面是空的，分頁（`toHaveCount(4)`）與開啟時的不足彈窗在同一次畫面更新出現，所以 4 個分頁出現時彈窗已在 DOM（實測：TZ 模擬、CPU 壓力下 8/8 次 `dialog` 數量為 1、`.app-shell` 已 inert）。慢機上頁面主執行緒忙碌時，`waitFor({ state: 'visible', timeout: 300～600ms })` 連第一次檢查都跑不完就逾時，舊寫法 `catch { return }` 因此漏掉彈窗（實測：渲染程序忙碌 2.5s 時舊版漏關、新版關掉）。修法：新增內部 `dismissPopupIfOpen`（只看當下 DOM、不靠逾時）；`dismissAnyPopup` 逾時後不下結論，改呼叫它；`selectTab` 點分頁前先呼叫它。簽名、契約 §9.4／§9.5 的呼叫與參數（300／600）不變，不放寬任何斷言。
- [ ] **S-23**（Spec；**做法 Amber 2026-12-31 已核准**，待補契約）：#21 完成引導時，若餐點庫檔不存在，main 先建空的 `hunger-meals.json`（`{ "version": 1, "meals": [] }`）再寫設定檔。原因：不建的話，驗收測試在沒新增餐點的情況下完成引導再重開，會撞到「引導已完成、餐點庫檔不存在」的「找不到餐點資料」錯誤畫面（#26）。
  - 補進契約 §2.3.3 與 §3.3 B5。
  - 確認 Issue #21 內文「引導已完成、餐點庫檔不存在」的敘述，以及 AC-4、AC-11「無餐點重開」的寫法與此做法一致。
- [ ] **S-24**（Spec；**Amber 2026-12-31 已核准照現況**，待補契約明文）：
  - #17 `deleteMeal`：id 為空字串或不存在 → `not-found`；參數個數不是 1 或 id 非字串 → `invalid-input`。補進契約 B4。
  - #16 `editMeal` 錯誤判定順序：`locked` → `invalid-input` → `not-found` → `duplicate-name`。一併補進 B2。
- [ ] **S-25**（Spec／Amber；非阻擋、待決）：App 沒有呼叫 `app.requestSingleInstanceLock()`，同時開兩個實例會互相覆蓋寫入（main 上既有行為，資安 #21 審查的非阻擋觀察）。是否限制單一實例，待 Spec 提案、Amber 決定。
- [ ] **Q-41**（QA／Engineer；非阻擋；Amber 2026-12-31 要求記錄）：TypeScript 型別檢查沒有涵蓋 `tests/`。
  - 現況：`tsconfig.json:15` 的 `include` 只有 `["src", "types"]`，`npm run build` 的 `tsc --noEmit` 與 CI 都不檢查 `tests/acceptance/**`；ESLint 也沒報這類錯誤。
  - 實例：資安審查 Q-38 commit 時，以 `npx tsc --ignoreConfig --noEmit --strict --skipLibCheck --module nodenext --moduleResolution nodenext --target es2022 --types node <spec 檔>` 手動檢查，抓到 `edit-meal.spec.ts(106,11)`、`delete-meal.spec.ts(101,11)` 的 `TS2304: Cannot find name 'app'`（`reopenWith` 的 `catch` 引用 `try` 內宣告的變數；失敗時原錯誤會被 `ReferenceError` 蓋掉、Electron 不會關）。
  - 待決：是否新增涵蓋 `tests/` 的型別檢查（例如 `tests/tsconfig.json` 加一個 npm script 並接上 CI），以及既有測試檔是否會因此冒出一批型別錯誤要先修。屬設定變更，改前須 Amber 核准。
- [ ] **Q-42**（QA；非阻擋；資安 2026-12-31 備註，Amber 2026-12-31 要求記錄）：`edit-meal.spec.ts:12`、`delete-meal.spec.ts:11` 檔頭註解仍寫「selectTab() 內仍以 dismissNotEnoughPopup() 處理…」，已過時。
  - 起因：QA 把兩檔本地 `selectTab` 刪掉、改用共用 `support/hunger-app.ts` 的 `selectTab`（#16 `883ee95`、#17 `9835162`），檔頭註解沒有跟著改。資安紀錄 `docs/security/2026-12-31-pr-16-shared-selecttab.md`、`-pr-17-shared-selecttab.md`（#16 `a5b5b04`、#17 `09163f1`）。
  - 修法：只改註解，說明改用共用 `selectTab`（點分頁前先關彈窗、點後 `dismissAnyPopup(page, 500)`）；不動測試程式。下次 QA 動這兩個檔時一併處理。
- [ ] **Q-43**（QA；Windows CI 偶發紅，**根因待判定**；Engineer 2027-01-01 診斷，證據不足）：`not-enough.spec.ts:1038`「補到第三個後焦點移到轉盤按鈕」入口二（結果區按鈕，`:1071`）新增第 3 個晚餐餐點後，`:1027` 的 `expect(dialog).toBeHidden()` 5 秒內沒成立。
  - **排程（Amber 2027-01-01 決定）：延後，開發完畢後再處理。** 目前不加診斷、不修；期間 Windows CI 若再遇到這條紅，**重跑前先 `gh run download` 取走 artifact**（重跑會清掉前一次的 artifact），並把 run／attempt 記到本條。
  - 現象：run 53080860308 attempt 1（head `5669b51`，windows-latest）失敗：`getByRole('dialog', { name: '新增餐點' })` Expected hidden、Received visible，Timeout 5000ms，期間輪詢 14 次都是 visible；同一 commit attempt 2 全綠（attempt 1 的 95 項只有這 1 項紅；入口一在同一測試內先通過）。`playwright.config.ts` `retries: 0`。不是 Q-39（與視窗寬度無關）。
  - 證據缺口：attempt 1 上傳的 `test-artifacts`（artifact id 18378166824，含 trace.zip、`test-failed-1/2.png`、`error-context.md`）在 attempt 2 重跑後已不存在（`gh api .../artifacts/18378166824` 回 404，run 53080860308 的 artifacts 清單為空），只剩 job log。所以只能確定「dialog 在 click 後 5 秒仍在」，無法判斷 main 回了什麼。
  - App 端程式路徑（已讀，無法單憑程式碼定案）：`AddMealDialog.submit` → `App.addMeal` 等 `window.hunger.addMeal` 回 `ok: true` 才 `setAdding(false)`；main 端 `meal-service.addMeal` 寫檔失敗回 `write-failed`（不關表單，失敗畫面屬 #19 尚未實作，所以畫面沒有任何提示）。兩個能解釋現象的候選：(a) Windows runner 上原子寫入（`data-file.ts` 暫存檔 → fsync → `rename`）暫時失敗（例如 `EPERM`／`EBUSY`，防毒或索引程式短暫鎖住目標檔），main 回 `write-failed`，表單保持開啟；(b) 寫入／fsync 極慢，超過 5 秒才回。兩者要靠「檔案裡有沒有新餐點」區分。另有 (c) 點擊沒有送出，可能性低（`:1025` 已等到按鈕可按）。
  - 目前**不修 App**：(a) 要修是在 `data-file.ts` 對 `EPERM`／`EBUSY` 的 rename 加有限次重試（與契約 §2.6「失敗刪暫存檔、保留原檔」、Issue #10 的 write-failure 行為有取捨，屬設計決定，須 Spec／Amber 核准），沒有證據前不動；(b) 則是測試逾時設定問題。
  - 建議 QA（不放寬斷言、不加長等待掩蓋）：`addThirdDinnerAndExpectSpinFocused` 的 `:1027` 逾時時加診斷，再請 Windows CI 連跑觀察——讀出該 `userDataDir` 的 `hunger-meals.json`，附上「檔案是否已含第 3 個晚餐餐點」、`dialog` 的 `innerText`（是否有錯誤訊息）與 `userDataDir` 內殘留的 `*.tmp` 檔名；檔案已含餐點 → 問題在 renderer 更新或 IPC 回傳，退 Engineer；檔案不含且無殘留暫存檔 → main 端寫入失敗，交 Spec 決定 rename 重試。重跑失敗的 CI 前，先用 `gh run download` 取走 artifact（重跑會讓上一次的 artifact 消失）。
- [ ] **Q-44**（QA；測試缺陷退回，非 App 行為；來源 `ops/lessons.md` L-026，Amber 2027-01-01 核准退回 QA）：Engineer 實作 #15（`222a896`）、#18（`4cc5f00`）後，驗收測試共 5 項紅，Engineer 以等價測試驗過 App 行為正確，判定為測試缺陷。三類根因：
  - (a) 重開 App 傳 `meals: undefined`，撞 `support/hunger-app.ts:134` 防呆（與 L-020(a) 同型）：`add-duplicate.spec.ts` 的「儲存時段不改寫既有名稱」（`:903`）、`:1225`、`:1505`。根源是同檔 `launchWithMeals`（`:99-101`）沿用 `userDataDir` 重開時把 `meals` 設成 `undefined`。
  - (b) 定位器綁死對話框標題：`add-meal.spec.ts:708`（AC-17「全形英文與全形數字符號視為同名，進入修改既有餐點而不建立第二筆」）的 `dialogOf`（`:46-47`，`name: '新增餐點'`）；#18 撞名時標題變成「修改既有餐點」，`:724`、`:734`（`addButton` 落空時 `toHaveCount(0)` 空轉）、`:736`、`:744-745`、`:766-770`（`dinnerDialog`）全部落空。
  - (c) 舊 spec 讀整列文字的 helper 被後來 Issue 新增的標籤污染：#15 的 `delete-meal.spec.ts:694`（「轉動中無法刪除」，失敗在 `:748`），`rowNames`（`:313-315`）讀整列 `textContent`、只去掉時段名，#15 依契約 §7.3 在結果列加的「本次結果」標籤混進名稱。這項在 main 上是綠的，#15 合併後才會紅。
  - 處理：
    - (a)(b) 屬 #18，於 `feat/18-duplicate-name` 修（QA，2027-01-01）：(a) 新增 `reopenApp(userDataDir)`（`launchApp({ userDataDir, mainScreen: false })` ＋ §9.4 等待就緒步驟，範例 `persistence.spec.ts:59`）取代三處 `launchWithMeals({ meals: [], userDataDir })`，並移除 `launchWithMeals` 的 `userDataDir` 分支；(b) AC-17 進入「修改既有餐點」後的斷言改用 `modifyDialog`，名稱欄用同時符合兩種標題的定位。
    - (c) 屬 #15，於 `feat/15-sector-overflow` 修（另一位 QA）。
  - 防再犯（L-026）：Spec 開 Issue 時，若會在既有元件加文字或改標題，在 Issue 註明「可能影響哪些既有 spec 的 helper」；QA 時點一寫完 spec 後，至少 merge 一次 main 跑到「重開」與讀列文字的步驟。不放寬斷言。視窗寬度 `< 480` 類紅項屬 Q-39，不在退回範圍。
- [ ] **Q-45**（QA；Windows CI 偶發紅，非 #15 改動造成，main 上也有；Amber 2027-01-01 核准記錄）：`tests/acceptance/e2e/spin.spec.ts:659`「轉盤與重轉不寫入任何紀錄」的快照函式 `rootAppFiles` 會把 Chromium 自己寫的檔案算進去，Chromium 在轉盤期間改寫該檔就讓 `:693` 的比對失敗。
  - **排程（Amber 2027-01-01 決定）：偶發問題，先記錄，之後再修（比照 Q-43，開發完畢後處理）。** 目前不修測試。期間 Windows CI 若再遇到這條紅，**重跑前先 `gh run download` 取走 artifact**（L-025），並把 run／attempt 記到本條。
  - 現象：run 53099781456 attempt 1（head `ea2614a`，`feat/15-sector-overflow`，windows-latest）紅 1 條：`tests/acceptance/e2e/spin.spec.ts:659`「轉盤與重轉不寫入任何紀錄」；同 commit attempt 2 全綠（103 項）。之後 run 53115442293（`ae991f6`）attempt 1、2 都沒有再出現。
  - 根因（主 agent 依 CI 證據判讀）：`rootAppFiles`（函式在 `spin.spec.ts:363`，篩選用的 `APP_FILE_PATTERN` 在 `:361`，斷言在 `:693`）依副檔名（`json|jsonl|ndjson|log|txt|csv|sqlite|db|tmp|bak|old`）把 userData 根目錄下 Chromium 自產的 `declarative_performance_observer.db` 算進快照，Chromium 在轉盤期間改寫它，hash 改變。App 沒有寫入紀錄。artifact 當時下載在本機 `/tmp/claude-1000/win-ci-53099781456-a1`（暫存，可能已清掉）。
  - 之後的修法（屆時由 QA 做）：快照排除 Chromium 自產檔，例如以明確清單或「只收 App 自己的 `hunger-` 檔名」過濾，不放寬斷言。修之前先讀 `spin.spec.ts:361` 與契約 §2.7 的檔名規則，確認過濾條件不會漏掉 App 真的寫入的檔。

Engineer 自行決定點（只記錄、不阻擋、不編號）：

- **#16**：編輯後該列因時段變更離開目前時段、但目前時段仍 ≥ 3 個時，焦點落到 `body`（規格未定；與契約 §7.6 的焦點規則一併檢視）。
- **#17**：停用的刪除按鈕沒有加 `aria-describedby`（契約 §7.1.2），與現有「新增」按鈕的做法一致。

## 12. #37 合併後待 Spec 回填（Spec，2027-01-02）

> 來源：PR #82（`feat/37-onboarding-form-focus`，merge commit `7498f82`；實作 commit `583989b`）交付回報留下的兩項「待 Spec 回填」。實作已照這兩點做（`src/renderer/App.tsx` 的 `refocusList` effect，`:125-131`；`tests/unit/renderer-app-onboarding.test.ts` 的 `:392`「引導開啟的表單撞名儲存造成不足彈窗：焦點先留在彈窗……」與 `:412`「引導開啟的表單按「帶我去看」關閉……」），契約 v3.7 §7.10 沒有明文。Amber 2027-01-02 指示補進契約。本節不新增編號（不是待裁決項目）。

- [x] **回填 (1)「帶我去看」**：從引導第 3 步開啟的新增表單，撞名提示按「帶我去看」關閉後，焦點也到清單標題「新增餐點」。已寫入契約 v3.12 §7.10 #37 一條、`docs/specs/issues/17-onboarding-form-close-focus.md`「規則」。
- [x] **回填 (2) 撞名儲存造成不足彈窗**：焦點先留在彈窗、不被清單標題搶走；以「稍後再說」／Esc／✕ 關閉後才到清單標題「新增餐點」（與 #18 AC-19 同一落點）。已寫入契約 v3.12 §7.10，§7.6 缺口 (a) 句補交叉引用；Issue 草稿同上。
- 一致性對照：#18 AC-19（線上 Issue #18 內文第 123 行）是從清單標題開的表單，落點同樣是清單標題「新增餐點」；本次只補「由引導開啟」的情境，兩者不矛盾。彈窗內按「新增〇〇餐點」開的是另一張表單，依 §7.6 結果區規則，不屬本條（實作 `openAdd('result')`，`App.tsx:391-395`）。
- 不改：`tests/`、`src/`、§10 引用表（#37 已引用 §7.6、§7.10）、#37 的驗收條件與驗收測試（兩點目前只有 Engineer 的單元測試涵蓋，`tests/acceptance/e2e/onboarding-form-focus.spec.ts` 沒有對應項目）。

待決（交主 agent 轉 Amber）→ **全部已裁決（Amber 2027-01-02，全部同意）**：

- [x] 契約 v3.12 核准。→ 已定稿：`docs/specs/test-contract.md` 版本行與 v3.12 修訂紀錄改為「定稿（Amber 2027-01-02 核准）」。
- [x] Issue #37 已關閉：是否要以 `gh issue edit 37 --body-file docs/specs/issues/17-onboarding-form-close-focus.md` 同步線上內文（本輪只改本機草稿）。→ 同意；由主 agent 執行 `gh issue edit`（Spec 不執行）。本機 17 檔已是可直接當線上內文的最終版（含下一項的 AC-5、AC-6）。比對線上 #37（2027-01-02 `gh issue view 37 --json body`）：差異只有 PR #83 的兩點（「測試契約」標頭線上仍寫 v3.8、「規則」少兩點）與結尾換行，沒有其他落差。
- [x] 是否要為這兩點補 #37 的 AC 與 QA 驗收測試（目前只有單元測試；#37 已合併，補測試要另開分支走 QA）。→ 同意；17 檔新增 AC-5（帶我去看）、AC-6（撞名儲存造成不足彈窗），驗收測試名稱列在「驗收測試」欄，測試本身交 QA（Q-46）。
- [x] 非引導情境的「帶我去看」焦點落點（從清單標題或結果區開啟的表單）：契約只有 §7.1.3「對話框關閉後回到觸發元素」的通則，#18 與 §7.7 沒有明寫；不在本輪範圍，只記錄。→ Amber 裁決「照現況寫進契約」：回到開啟表單的按鈕（§7.1.3）。已寫入契約 v3.13 §7.7（定稿，Amber 2027-01-02 核准），§7.6 補交叉引用、§10 #18 列補 §7.1.3；`docs/specs/issues/09-add-duplicate-flow.md` 補 AC-20，測試交 QA（Q-47）。
- [x] 17 檔「不在本次範圍」第一條舊寫法（「跳出不足彈窗後的焦點：撞名流程見 #18 AC-19」）→ 同意；已改寫成與「規則」段一致（非引導開啟的情境分別指向 #18 AC-19、AC-20 與 #14、#20；由引導開啟且撞名造成不足彈窗屬 #37 AC-6）。

### 12.1 本輪已改（Spec，2027-01-02，分支 `docs/spec-37-focus-followups`）

- 現況查證（第 4 項，照現況＝實作已是如此）：
  - 清單標題開啟：`src/renderer/App.tsx:365` `openAdd('list')`，`refocusResult`／`refocusList` 都是 false（`:223-228`）；`showExisting`（`:231-234`）只 `setAdding(false)`、設高亮；表單卸載時 `src/renderer/meal-form.tsx:50`、`:56-61` 把焦點還給開啟當下的元素（清單標題「新增餐點」，仍在文件中）。清單高亮只 `scrollIntoView`（`src/renderer/MealListPanel.tsx:104`），不移動焦點。單元測試：`tests/unit/renderer-app-duplicate.test.ts:185` 已涵蓋（焦點＝開啟的按鈕）。
  - 結果區或彈窗開啟：`App.tsx:357`、`:391-395` `openAdd('result')` 設 `refocusResult`；表單關閉後 `:119-123` 的 effect 把焦點放到 `resultAddRef ?? spinButtonRef`。「帶我去看」不儲存、數量不變，結果區的「新增〇〇餐點」（`src/renderer/ResultArea.tsx:41`）仍在，所以落在它；轉盤按鈕退路不會走到。彈窗開的情況：表單開啟當下記下的是彈窗內按鈕（隨彈窗卸載），還原時略過（`meal-form.tsx:60` 的 `isConnected`），由同一個 effect 接手。**這兩種情況目前沒有單元測試直接涵蓋「帶我去看」**（`renderer-app-duplicate.test.ts:284`、`:298` 測的是取消與儲存時段），證據是讀程式；AC-20 的驗收測試補上後才有實跑證據。
  - 結果保留時結果卡內的「＋ 新增〇〇餐點」屬 #20（未實作，Issue OPEN），契約 §7.7 沿用 §7.6 的寫法，現況無法驗證。
- 契約 v3.13：版本行、v3.13 修訂紀錄（定稿，Amber 2027-01-02 核准）；§7.7「帶我去看」一條；§7.6 表單關閉焦點句補交叉引用；§10 #18 列補 §7.1.3。
- `docs/specs/issues/17-onboarding-form-close-focus.md`：狀態行、「測試契約」標頭（v3.12 定稿）、「規則」撞名一點改指向 AC-6、「帶我去看」一點補非引導情境的指引、邊界表兩列、AC-5、AC-6、驗收測試兩項、DoD 一項、「不在本次範圍」第一條。
- `docs/specs/issues/09-add-duplicate-flow.md`：**本機草稿原本停在 2026-12-22 的初稿（只到 AC-14），先整份換成線上 #18 內文（2027-01-02 `gh issue view 18 --json body`，去掉結尾空行）**，再補：「測試契約」段 §7.1.3 與一點、「撞名且 X 已勾目前時段」段「帶我去看後的焦點」一點、邊界表一列、AC-20、驗收測試一項、DoD 一項。線上 #18（CLOSED）沒有改。
- 不改：`src/`、`tests/`、線上 Issue。

### 12.2 交 QA 待辦（Spec 不改 `tests/`）

- [x] **Q-46**（#37，已合併；QA 已補，`059d37c`，分支 `test/q46-q47-focus-acceptance`，本機 Xvfb 綠、Windows CI 綠（PR #85 `test` job windows-latest pass，run 53265030984／53268152996），PR #85 已合併 `a8d8575`）`tests/acceptance/e2e/onboarding-form-focus.spec.ts` 補兩項：AC-5 `重看引導開啟的新增表單按帶我去看後焦點在清單的新增餐點`；AC-6 `重看引導開啟的新增表單撞名儲存造成不足時焦點先在彈窗關閉後到清單的新增餐點`（「稍後再說」、Esc、✕ 各一次）。#37 已合併，要另開分支走 QA。
- [x] **Q-47**（#18，已合併；QA 已補，`059d37c`，分支 `test/q46-q47-focus-acceptance`，本機 Xvfb 綠、Windows CI 綠（PR #85 `test` job windows-latest pass，run 53265030984／53268152996），PR #85 已合併 `a8d8575`）`tests/acceptance/e2e/add-duplicate.spec.ts` 補 AC-20 `帶我去看關閉表單後焦點回到開啟表單的按鈕`（清單標題「新增餐點」、結果區「新增午餐餐點」、不足彈窗「新增午餐餐點」三種開啟方式各一次）。重開 App 依 L-026 (a) 用 `reopenApp` 寫法；撞名後對話框定位依 L-026 (b)。前提：線上 #18 是否同步（12.3）。

### 12.3 待決（交主 agent 轉 Amber）→ 已裁決（Amber 2027-01-02）

- [x] 契約 v3.13 核准。→ 已定稿（Amber 2027-01-02 核准）：`docs/specs/test-contract.md` 版本行與 v3.13 修訂紀錄改為「定稿（Amber 2027-01-02 核准）」。
- [x] 線上 Issue #18（CLOSED）是否以 `gh issue edit 18 --body-file docs/specs/issues/09-add-duplicate-flow.md` 同步（Amber 2027-01-02 只同意同步 #37）。本機 09 檔 = 線上內文 + 本輪補的 AC-20 等（見 12.1），可直接當內文；不同步的話，Q-47 的測試名稱只存在本機草稿。
  → 已裁決（Amber 2027-01-02）：同步。由主 agent 於 PR #84 合併後執行 `gh issue edit 18 --body-file docs/specs/issues/09-add-duplicate-flow.md`（Spec 不執行）；AC-16 的 `<i>炸</i>` 已加反引號，讓 GitHub 照原字顯示。
