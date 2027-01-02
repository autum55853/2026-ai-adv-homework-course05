# 資安檢查：docs/spec-37-focus-backfill（契約 v3.12 回填 #37 焦點兩點，ba5ea5a）

- 日期：2027-01-02
- 結論：**通過**，沒有發現，也沒有待修項目
- 審查者：hunger-security（唯讀；本檔由主 agent 依其報告寫入）
- 範圍：`git diff main...HEAD`，一個 commit `ba5ea5a`
- 方法：security-review（push 前檢查）

| 項目 | 結果 | 依據 |
|---|---|---|
| 改了哪些檔 | 3 個檔，都在 `docs/` | `git diff --numstat main...HEAD`：`docs/specs/2026-12-25-contract-batch-followups.md` +16/-0、`docs/specs/issues/17-onboarding-form-close-focus.md` +3/-1、`docs/specs/test-contract.md` +4/-3；`git diff --name-only --no-renames` 沒有 `docs/` 以外的檔 |
| 攻擊面 | 沒有增加 | 沒有動到 `src/`、`tests/`、`.github/`、`package.json`、electron-builder 設定；刪掉的 4 行都是同一行改寫成加長版（版本標頭、測試契約版本引用、§7.6 缺口 (a) 句、§7.10 #37 條），沒有刪掉任何條文 |
| 測試有沒有被放寬 | 沒有 | 新增內容沒有 skip、only、todo，也沒有放寬或刪除測試的要求；followups §12 明寫不改 `tests/`、`src/`，也不改 #37 的 AC 與驗收測試；要不要補 AC 與 QA 測試列為待決事項，交給 Amber |
| 跟實作是否一致 | 一致 | `src/renderer/App.tsx:125-131` 的 `refocusList` effect 在彈窗開著時（`popupPeriod !== null`）不搶焦點；`:395` 是 `openAdd('result')`；`tests/unit/renderer-app-onboarding.test.ts:392`、`:412` 的測試名稱跟文件寫的一致；`7498f82`、`583989b` 都存在 |
| token、secret、本機路徑、個資 | 沒有 | 用 URL、ghp_、gho_、github_pat_、opg_、sk-、AKIA、/home/、/tmp/、/mnt/、email、token、secret、password、api key 樣式搜新增內容，沒有結果 |
| 提示注入與隱藏字元 | 沒有 | 搜 ignore previous、system prompt、disregard、<script、dangerously、--no-verify 等字樣，沒有結果；零寬字元與 bidi 控制字元（U+200B–200F、U+202A–202E、U+2066–2069、U+FEFF）也沒有 |
| 備份檔與 node_modules 有沒有混進來 | 沒有 | `git ls-tree -r --name-only HEAD` 裡沒有 `.bak`，也沒有 `node_modules` |
| commit 作者與 committer 的信箱 | 都是 noreply | `22154465+autum55853@users.noreply.github.com` |

## 備註（不阻擋）

- followups §12 的待決事項列了 `gh issue edit 37 --body-file docs/specs/issues/17-onboarding-form-close-focus.md`，這輪沒有執行，由 Amber 決定。如果要執行，先確認草稿內容跟這次審查的版本一致。
- 審查者唯讀，沒有跑 lint、unit、build、integration。這次只改文件，照 L-024，CI 的 `test` 可能會被跳過。
