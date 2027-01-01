# 資安檢查紀錄：feat/21-onboarding followups Q-43（push 前）

- 日期：2027-01-01
- 檢查者：hunger-security（security-review，唯讀）
- 分支：`feat/21-onboarding`（worktree `hunger-21`）
- 範圍：`5669b51..00b9112`（`5669b51` = `origin/feat/21-onboarding`）
- Commit：`00b9112` docs(followups): Q-43 not-enough 入口二新增後表單未關的 Windows CI 偶發紅（根因待判定）
- 結論：**通過**

## 變更內容

只改了 `docs/specs/2026-12-25-contract-batch-followups.md`（+6 / -0）。新增 Q-43 條目，記錄 run 53080860308 attempt 1 在 Windows CI 上 `not-enough.spec.ts:1038` 偶發紅的現象、證據缺口、App 端的候選原因，以及給 QA 的診斷建議。

## 檢查項目與結果

| 項目 | 結果 | 依據 |
|---|---|---|
| commit 範圍只有指定檔 | 通過 | `git show --name-status --format= 00b9112` 只列出 `M docs/specs/2026-12-25-contract-batch-followups.md` |
| 沒有誤 commit 備份檔（`*.bak-*`）或其他檔 | 通過 | 同上；`git status --short` 沒有輸出 |
| 沒有 token 或憑證 | 通過 | 在 diff 裡搜 `ghp_`、`gho_`、`github_pat_`、`opg_`、`sk-`、`AKIA`、`token`、`secret`、`password`，沒有結果 |
| 沒有 email 或本機路徑裡的個資 | 通過 | 在 diff 裡搜 `/home/`、`/Users/`、`C:\`、email 樣式，沒有結果；作者是 GitHub noreply 信箱 |
| 沒有 artifact 內容（trace、截圖、error-context） | 通過 | 只引用了公開的 run id 和 artifact id，內文明講 artifact 已經 404，沒有摘錄 |
| 內容沒有洩漏可利用的攻擊細節 | 通過 | 「防毒或索引程式鎖檔可能讓寫入失敗」需要本機權限才做得到，是穩定性議題，不是越權路徑 |

## 發現

無。

## 備註

- Q-43 目前是「根因待判定」，不涉及 App 程式碼變更。之後如果照候選 (a) 在 `data-file.ts` 加 rename 重試，要另外送資安檢查，確認重試失敗時仍會刪掉暫存檔、保留原檔（契約 §2.6）。
