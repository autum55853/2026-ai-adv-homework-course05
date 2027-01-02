# 資安檢查：docs/spec-q46-q47-dod-checkoff（#17／#18 DoD 勾選、followups Q-46／Q-47 標記 Windows CI 綠，0dbdbad）

- 日期：2027-01-02
- 結論：**通過**，沒有發現，也沒有待修項目
- 審查者：hunger-security（唯讀；本檔由主 agent 依其報告寫入）
- 範圍：`git diff a8d8575..0dbdbad`（main `a8d8575`），一個 commit：`0dbdbad`
- 方法：security-review（push 前檢查）

| 項目 | 結果 | 依據 |
|---|---|---|
| 改了哪些檔 | 3 個 Markdown 檔，共 +4/-4 | `git diff --stat`：`docs/specs/2026-12-25-contract-batch-followups.md` +2/-2（:807-808）、`docs/specs/issues/09-add-duplicate-flow.md` +1/-1（:167）、`docs/specs/issues/17-onboarding-form-close-focus.md` +1/-1（:85） |
| 攻擊面 | 沒有增加 | 沒有動到 `src/`、`tests/`、`.github/`、`package.json`、electron-builder 設定 |
| 敘述是否與事實一致 | 一致 | `gh pr view 85`：MERGED，merge commit `a8d8575`；`gh run view 53265030984`／`53268152996`：conclusion success，`test` job success，headSha 都是 `6c78684`；CI workflow 的 `test` job 是 `runs-on: windows-latest` |
| token、secret、本機路徑、個資 | 沒有 | 用 URL、ghp_、gho_、github_pat_、opg_、sk-、AKIA、/home/、/tmp/、/mnt/、email、token、secret、password、api key 樣式搜 diff，沒有結果；新增內容只有 commit hash、PR 編號、Actions run id，都是公開資訊 |
| 提示注入與隱藏字元 | 沒有 | 搜 ignore previous、system prompt、<script，沒有結果；零寬字元與 bidi 控制字元（U+200B–200F、U+202A–202E、U+2066–2069、U+FEFF）也沒有 |
| 備份檔有沒有混進來 | 沒有 | `.bak-20270102d` 等檔案在 `git status --ignored` 裡是 `!!`（被忽略、沒有追蹤）；`git ls-tree -r --name-only 0dbdbad` 裡 `.bak` 是 0 個 |
| commit 作者與 committer 的信箱 | 都是 noreply | GitHub noreply 信箱 |

## 備註（不阻擋）

- 前一份紀錄 `2027-01-02-test-q46-q47-focus-acceptance.md` 的備註列了兩件事：17:85、09:167 的待回填勾選，以及 followups 的「Windows CI 待跑」。這兩件都由本 commit 處理完了。
- 該紀錄備註提到的 AC-20 第三種開啟方式（改用 `reopenAt` 把時間固定在午餐時段），要不要記進 followups 仍由 Amber 決定，本 commit 沒有處理。
- 審查者唯讀，只改文件，沒有跑 build、unit、integration。
