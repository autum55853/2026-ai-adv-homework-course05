# 資安檢查：test/q46-q47-focus-acceptance（Q-46 #37 AC-5／AC-6、Q-47 #18 AC-20 驗收測試，059d37c、30e6996）

- 日期：2027-01-02
- 結論：**通過**，沒有發現，也沒有待修項目
- 審查者：hunger-security（唯讀；本檔由主 agent 依其報告寫入）
- 範圍：`git diff main..HEAD`（main `4d536f5`），兩個 commit：`059d37c`（測試）、`30e6996`（followups 勾選）
- 方法：security-review（push 前檢查）

| 項目 | 結果 | 依據 |
|---|---|---|
| 改了哪些檔 | 3 個檔，都在 `tests/acceptance/e2e/` 與 `docs/` | `git diff --numstat main..HEAD`：`docs/specs/2026-12-25-contract-batch-followups.md` +2/-2、`tests/acceptance/e2e/add-duplicate.spec.ts` +95/-0、`tests/acceptance/e2e/onboarding-form-focus.spec.ts` +143/-0 |
| 攻擊面 | 沒有增加 | 沒有動到 `src/`、`.github/`、`package.json`、electron-builder 設定；新增的是 Playwright 驗收測試，只操作畫面，並讀取測試用暫存 userData 目錄裡的 `hunger-meals.json` |
| 測試有沒有被放寬 | 沒有 | 新增的行裡沒有 skip、only、fixme、todo、fail；刪除的行只有 followups:807-808 的 `[ ]` 改寫成 `[x]`；`^test(` 的數量：add-duplicate 從 19 個變 20 個，onboarding-form-focus 從 4 個變 6 個，既有測試都沒動 |
| #37 AC-5 | 有驗到 | `onboarding-form-focus.spec.ts:417`：從引導第 3 步開啟表單，按「帶我去看」後驗表單關閉、焦點在清單標題並且不在結果區（`:436`，helper `:143-151`）、列數與徽章不變、出現「你剛才輸入的」、`hunger-meals.json` 位元組不變（`:446`） |
| #37 AC-6 | 有驗到 | `onboarding-form-focus.spec.ts:453`：撞名後按「儲存時段」讓午餐不足，驗彈窗的「新增午餐餐點」有焦點（`:496`）且清單標題沒有焦點（`:497`）；「稍後再說」、Esc、✕ 各自重新啟動跑一次，關閉後焦點在清單標題（`:502`），午餐變 2 個，提示「還差 1 個」 |
| #18 AC-20 | 有驗到 | `add-duplicate.spec.ts:1734`：清單標題、結果區、不足彈窗三種開啟方式各自重新啟動一次；焦點有正反兩邊的斷言（`:1806-1810`），「帶我去看」有取得焦點（`:1793`），位元組不變（`:1799`），沒有再跳彈窗 |
| AC-20 第三種開啟方式的落差 | 不影響判定 | 不在午餐時段時，測試先按「稍後再說」再切到午餐分頁觸發彈窗（`:1765-1768`），和 Given「開啟時停在午餐」不完全一樣。但開啟時跳窗和切分頁跳窗都走 `use-not-enough-popup.ts:25-35` 的 `arrive`→`show`，用同一個 `NotEnoughDialog`，`onAdd` 一律是 `openAdd('result')`（`App.tsx:392-397`），表單關閉後由 `refocusResult` effect 移焦點（`App.tsx:119-123`），焦點判定不受影響；剛好是午餐時就直接走 AC 寫的路徑，兩條路的斷言相同，彈窗沒出現就紅燈（`:1770`） |
| 撞名後的對話框定位 | 符合 L-026 (b) | `onboarding-form-focus.spec.ts:66` 的 `formDialogOf` 兩種標題都認；add-duplicate 沿用既有的 `formDialog` |
| followups:807-808 的勾選 | 一致 | `059d37c` 存在，分支名稱正確，標註「Windows CI 待跑」如實；「本機 Xvfb 綠」審查者沒有重跑 |
| token、secret、本機路徑、個資 | 沒有 | 用 URL、ghp_、gho_、github_pat_、opg_、sk-、AKIA、/home/、/tmp/、/mnt/、email、token、secret、password、api key 樣式搜新增內容，沒有結果 |
| 提示注入與隱藏字元 | 沒有 | 搜 ignore previous、system prompt、<script、dangerously、eval(、child_process、--no-verify，沒有結果；零寬字元與 bidi 控制字元（U+200B–200F、U+202A–202E、U+2066–2069、U+FEFF）也沒有 |
| 備份檔與 node_modules 有沒有混進來 | 沒有 | `git ls-files tests` 中 `.bak` 為 0 個；`git ls-tree -r --name-only HEAD` 沒有 `node_modules` |
| commit 作者與 committer 的信箱 | 都是 noreply | GitHub noreply 信箱 |
| 型別與 lint | 通過 | `npx eslint` 兩個 spec：No issues found；`tsconfig.json` 的 include 不含 tests，所以另用 $TMPDIR 的暫存 tsconfig（`types: ["node"]`）只對兩個 spec 做型別檢查，exit 0 |

## 備註（不阻擋）

- AC-20 第三種開啟方式可以改成固定時間：沿用 `period-tabs.spec.ts:86-90` 的 `reopenAt`（`page.clock.install` 設成午餐時段後 reload），讓每次都真的是「開啟時停在午餐」。殘餘風險：以後如果只改「開啟時跳窗」特有的路徑而影響焦點，不在午餐時段跑的那次抓不到。要不要記進 followups 由 Amber 決定。
- `docs/specs/issues/17-onboarding-form-close-focus.md:85`、`docs/specs/issues/09-add-duplicate-flow.md:167` 的「QA 已補寫…」仍是 `[ ]`，屬於 Spec 文件，記成待回填清單。
- Windows CI 跑綠後，再把 followups 的「Windows CI 待跑」更新掉。
- 審查者唯讀，沒有跑 build、unit、integration。
