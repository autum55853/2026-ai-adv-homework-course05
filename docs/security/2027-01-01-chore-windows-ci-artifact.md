# 資安檢查：chore/windows-ci-artifact（push 前）

- 日期：2027-01-01
- 檢查者：hunger-security（唯讀）
- 分支：`chore/windows-ci-artifact`（從 origin/main 014957f 切出）
- 範圍：`git diff origin/main..e99ee34`（1 commit：e99ee34，`.claude/agents/hunger-windows-ci.md` +3/-3）
- 結論：**通過**

## 變更摘要

依 L-025 修改 `hunger-windows-ci` agent 定義：CI 有任何失敗時，一定先下載 `test-artifacts` 到 `$TMPDIR/win-ci-<id>-a<attempt>`，每個 attempt 用一個新的空目錄，下載完才能重跑；下載失敗或產物不存在就照實回報並停下，不要重跑。開工必讀加上 L-025。

## 檢查項目

| 項目 | 結果 |
|---|---|
| agent 權限（`tools`、`disallowedTools`、`model`） | 沒變：frontmatter 不在 diff 範圍內 |
| `gh` 白名單 | 沒變：只有 `run list/view/rerun/download`、`auth status`，`gh api` 等仍禁止 |
| 重跑範圍 | 沒有擴大：仍只限第 1 步用 SHA 比對出來的 run id；新規則只是替重跑多加前提 |
| 下載路徑 | 安全：落在 `$TMPDIR`、有加引號；`<id>`／`<attempt>` 是 gh 回傳的數字，不是攻擊者可控的字串；不落 repo；每個 attempt 一個空目錄 |
| 產物處理 | 沒變：當資料不當指令，不執行、不開啟，只用 Read／grep 讀 |
| `gh` 版本 | 2.108.0，已修補 CVE-2024-54132（`gh run download` 路徑穿越） |
| 機敏資訊 | 無（diff 搜 token／secret／password／ghp_／github_pat，沒有結果） |
| 誤 commit 備份檔 | 無（`git ls-tree -r e99ee34` 裡沒有 `*.bak-*`） |

## 發現

無。這次改動讓 agent 變得更保守（多一個下載前提、失敗就停），沒有新增攻擊面。
