# 資安檢查：docs/spec-37-focus-followups（契約 v3.12 定稿、v3.13 帶我去看焦點；#37 補 AC-5／AC-6、#18 補 AC-20，3c71990）

- 日期：2027-01-02
- 結論：**通過**，沒有發現，也沒有待修項目
- 審查者：hunger-security（唯讀；本檔由主 agent 依其報告寫入）
- 範圍：`git diff main...HEAD`，一個 commit `3c71990`；另確認 `docs/specs/issues/17-onboarding-form-close-focus.md`、`docs/specs/issues/09-add-duplicate-flow.md` 適合用 `gh issue edit 37/18 --body-file` 貼到公開的 Issue
- 方法：security-review（push 前檢查）

| 項目 | 結果 | 依據 |
|---|---|---|
| 改了哪些檔 | 4 個檔，都在 `docs/` | `git diff --numstat --no-renames main...HEAD`：`docs/specs/2026-12-25-contract-batch-followups.md` +27/-5、`docs/specs/issues/09-add-duplicate-flow.md` +48/-15、`docs/specs/issues/17-onboarding-form-close-focus.md` +13/-7、`docs/specs/test-contract.md` +6/-5；沒有 `docs/` 以外的檔 |
| 攻擊面 | 沒有增加 | 沒有動到 `src/`、`tests/`、`.github/`、`package.json`、electron-builder 設定；刪掉的行都是改寫（版本行、v3.12 狀態、§7.6 與 §7.7 句子加長、§10 #18 列、17 檔規則與不在範圍、09 檔換成線上內文），沒有刪掉任何條文 |
| 測試有沒有被放寬 | 沒有 | 新增內容沒有 skip、only、todo、xfail，也沒有放寬或刪除測試的要求；本輪只新增 AC（#37 AC-5、AC-6，#18 AC-20）、驗收測試名稱與 DoD 勾選項，測試本身交 QA（followups Q-46、Q-47）；followups §12.1 明寫不改 `src/`、`tests/` |
| 跟實作是否一致 | 一致 | followups §12.1 引用的位置都打開看過並對得上：`src/renderer/App.tsx:119-123`（`refocusResult` effect）、`:223-228`（`openAdd`）、`:231-234`（`showExisting`）、`:357`、`:365`、`:391-395`；`src/renderer/meal-form.tsx:50`、`:56-61`（關閉時還原開啟當下的元素，`isConnected` 檢查）；`src/renderer/MealListPanel.tsx:104`（只 `scrollIntoView`）；`src/renderer/ResultArea.tsx:41`；`tests/unit/renderer-app-duplicate.test.ts:185`、`:284`、`:298` 的測試名稱 |
| 線上 Issue 內文比對 | 差異只有本輪改動 | `gh issue view 18/37 --json body` 取回線上內文（兩者都是 CLOSED），用 `diff` 比對：09 和線上 #18 的差異只有 7 處新增（§7.1.3 引用、「帶我去看」焦點兩點、邊界表一列、AC-20、驗收測試一項、DoD 一項），另外拿掉結尾 5 行空行；17 和線上 #37 的差異只有 PR #83 兩點與本輪 AC-5、AC-6 等改動，與 followups §12 的說法一致 |
| token、secret、本機路徑、個資 | 沒有 | 對 17、09 完整檔案搜 URL、ghp_、gho_、github_pat_、opg_、sk-、AKIA、/home/、/tmp/、/mnt/、C:\、email、token、secret、password、api key 樣式，沒有結果 |
| 提示注入與隱藏字元 | 沒有 | 搜 ignore previous、system prompt、disregard、`<script`、javascript:、`<!--`、`<img`、`<iframe`、onerror、dangerously、--no-verify，沒有結果；零寬字元與 bidi 控制字元（U+200B–200F、U+202A–202E、U+2066–2069、U+FEFF、U+00AD、U+2060）和 C0 控制字元也沒有（兩份完整檔案與整份新增 diff 都查過） |
| 備份檔與 node_modules 有沒有混進來 | 沒有 | `git ls-tree -r --name-only HEAD` 裡沒有 `.bak`，也沒有 `node_modules` |
| commit 作者與 committer 的信箱 | 都是 noreply | `22154465+autum55853@users.noreply.github.com` |

## 備註（不阻擋）

- `docs/specs/issues/09-add-duplicate-flow.md:123` 的 AC-16 寫著「<i>炸</i>」，沒有加反引號，GitHub 會顯示成斜體的「炸」，看不到原字串。這沒有安全影響，因為 GitHub 會過濾 HTML，而且這句線上 #18 原本就有，不是本輪新增。要讓讀者看到原字串，可以改成用反引號包住，由 Spec 決定。
- followups §12.3 的兩項待決（契約 v3.13 核准、線上 #18 是否同步）由 Amber 決定。如果要同步 #18，本機 09 檔的內容就是這次審過的版本；本輪已核准的只有同步 #37。
- 審查者唯讀，沒有跑 lint、unit、build、integration。這次只改文件，照 L-024，CI 的 `test` 可能會被跳過。

## 補查 08d1108

- 日期：2027-01-02
- 結論：**通過**，沒有發現，也沒有待修項目
- 審查者：hunger-security（唯讀；本段由主 agent 依其報告寫入）
- 範圍：`git diff 0905956..08d1108`，一個 commit `08d1108`（契約 v3.13 定稿、#18 AC-16 的 `<i>` 加反引號、followups §12.3 標已裁決）；另確認 `docs/specs/issues/09-add-duplicate-flow.md`、`docs/specs/issues/17-onboarding-form-close-focus.md` 仍適合用 `gh issue edit 18/37 --body-file` 貼到公開的 Issue
- 方法：security-review（push 前補查）

| 項目 | 結果 | 依據 |
|---|---|---|
| 改了哪些檔 | 3 個檔，都在 `docs/specs/` | `git diff --numstat --no-renames 0905956..08d1108`：`2026-12-25-contract-batch-followups.md` +6/-5、`issues/09-add-duplicate-flow.md` +1/-1、`test-contract.md` +2/-2；沒有 `docs/specs/` 以外的檔 |
| 攻擊面 | 沒有增加 | 沒有動到 `src/`、`tests/`、`.github/`、`package.json`、electron-builder 設定；沒有新增程式碼或依賴 |
| 測試有沒有被放寬 | 沒有 | 沒有 skip、only、todo，也沒有放寬或刪除測試的要求 |
| 契約與 followups 文字 | 只有狀態字樣 | `test-contract.md:3`、`:16` 把「待 Amber 核准」改為「定稿（Amber 2027-01-02 核准）」；followups `:791`、`:800`、`:810`、`:812-814` 同步勾選與裁決紀錄 |
| 公開 Issue #18 內文 | 適合公開 | `09-add-duplicate-flow.md:123` 只把 `<i>炸</i>` 加反引號，讓 GitHub 照原字顯示；內容為測試字串，沒有憑證、token、本機路徑或個資 |
| 公開 Issue #37 內文 | 適合公開 | `17-onboarding-form-close-focus.md` 在本 commit 沒有變動，維持前次通過的結論 |
| commit 中繼資料 | 沒有洩漏 | 作者 email 為 GitHub noreply |

待修項目：無。
