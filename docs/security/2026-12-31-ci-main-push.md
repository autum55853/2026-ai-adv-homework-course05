# 資安檢查紀錄：chore/ci-main-push（push 前）

- 日期：2026-12-31
- 檢查者：hunger-security（PR 前檢查模式，用 security-review；唯讀，本檔由主 agent 依報告寫入）
- 分支：`chore/ci-main-push`（從 `origin/main` 的 `4c0bd4c` 切出，尚未 push）
- 範圍：`4c0bd4c..6bfbccc`（只有 1 個 commit：`6bfbccc`）
- 異動檔案（`git show --stat 6bfbccc`：2 個檔案，+2 -2）：
  - `.github/workflows/ci.yml`：拿掉 `push.branches-ignore: [main]`，加一行註解
  - `.claude/agents/hunger-windows-ci.md:10`：觸發說明改成「任何分支 push（含 PR 合併後的 main）或開 PR 時觸發」
- 最終結論：**通過**
- 未修發現：無

## 檢查結果

| 項目 | 核對結果 |
|---|---|
| 觸發事件 | `pull_request`（沒有加 filter，用預設 types）＋`push`（沒有加 filter）。沒用 `pull_request_target`、`workflow_run`、`issue_comment` 這類會拿到寫入權杖或 secrets 的事件。YAML 裡註解夾在兩個 key 之間，語法正確，`push:` 值為 null 就是全部分支和 tag。 |
| permissions | 頂層 `contents: read` 沒變。repo 層 `default_workflow_permissions: read`，`can_approve_pull_request_reviews: false`（用 `gh api .../actions/permissions/workflow` 核對）。 |
| secrets | workflow 裡沒有 `secrets.*`。`env` 只有兩個值為空字串的測試變數。 |
| diff 內容 | 只動觸發條件和文件，job、step、action 都沒改。 |
| 雜物 | `.github/workflows/ci.yml.bak-20261231` 會被 `.gitignore:26` 的 `*.bak-*` 忽略，不在 commit 裡。GitHub 也只會載入 `.yml`／`.yaml`，就算進了版控也不會執行。 |
| commit 訊息 | 結尾有 `Co-Authored-By`（沿用慣例）。 |

## 新增 main push 觸發的風險評估

1. **fork PR：沒有新風險。** fork 的 push 只會在 fork 自己的 repo 執行，不會觸發本 repo 的 `push` 事件。fork 發 PR 時跑的仍然是 `pull_request`，權杖唯讀、拿不到 secrets，這點本次沒有改變。repo 也設了 `fork-pr-contributor-approval: first_time_contributors`，第一次貢獻的人要先經 Amber 核准，workflow 才會跑。
2. **cache poisoning（`actions/setup-node` 的 `cache: npm`）：沒有新風險，整體反而比較好。**
   - GitHub cache 的範圍規則是：一個分支可以讀自己和預設分支（main）建立的 cache；PR 的 run 寫入的 cache 只限 `refs/pull/N/merge` 這個 ref，影響不到 main 和其他分支。
   - 改了之後，main 會寫入其他分支都讀得到的 cache。不過只有在 main 上執行的程式才寫得進去。main 已經有保護：一定要走 PR、`test` 必須通過、管理員也受限、禁止 force push。所以能寫進 main cache 的程式，信任程度和已合併的程式碼一樣，沒有擴大信任邊界。
   - 這個 cache 存的是 npm 的 cacache（照內容定址）。`npm ci` 會用 `package-lock.json` 裡每個套件的 `integrity`（sha512）驗證，就算 cache 被竄改，比對也會失敗，不會被安裝。Electron 執行檔是由 postinstall 的 `install-electron` 另外下載，不在 setup-node 快取的範圍內。
3. **權杖暴露面：不變。** 在 main 上跑的 job 拿到的 `GITHUB_TOKEN` 同樣只有 `contents: read`，repo 又是公開的，讀取權限沒有額外價值。
4. **tag push 也會觸發：無害。** `push:` 沒有 filter，推 tag 也會跑 CI。這個 workflow 只做 lint、build、test，不發佈、不上傳 release。

## Branch protection 核對（唯讀，`gh api repos/autum55853/2026-ai-adv-homework-course05/branches/main/protection`）

- `required_status_checks.checks`：`[{context: "test", app_id: 15368}]`（GitHub Actions），`strict: false`
- `required_pull_request_reviews.required_approving_review_count: 0`
- `enforce_admins.enabled: true`
- `allow_force_pushes: false`、`allow_deletions: false`
- 和主 agent 描述的設定一致。collaborators 只有 `autum55853` 一人。

`strict: false` 的意思是 PR 分支不必先和 main 同步就能合併，所以合併後的 merge commit 可能沒人測過。這次讓 main push 也跑 CI，剛好補上「合併後在 main 跑一次」這個缺口，和 Amber 的要求一致。

## 不擋關備註（都是既有狀況，不是本 diff 造成的）

1. **action 用 tag 固定，沒用 SHA**：`actions/checkout@v7`、`actions/setup-node@v7`、`actions/upload-artifact@v7`。repo 設定是 `allowed_actions: all`、`sha_pinning_required: false`。如果上游 tag 被移動，CI 會跑到不同的程式。不過 CI 只有唯讀權杖、沒有 secrets，影響有限。要做更多強化的話，可以改成固定完整 commit SHA（後面註解寫版本），再搭配 Dependabot 的 `github-actions` 更新。
2. **必要檢查擋不住惡意 PR**：fork PR 跑的是 PR 自己版本的 `ci.yml`，fork 可以把 `test` job 改成直接成功，一樣會以 app 15368 回報綠燈。`test` 只能證明「這個 PR 定義的檢查通過了」，不能當成安全控制。PR 有改到 `.github/` 時，仍要靠 Amber 合併前人工審查。目前只有 Amber 能合併，這個風險可以接受。
3. **`actions/checkout` 預設 `persist-credentials: true`**：唯讀的 `GITHUB_TOKEN` 會留在 `.git/config`，`npm ci` 時的 postinstall 腳本讀得到。權杖是唯讀的，repo 又公開，目前沒有實際影響。以後如果把權限調高，建議加上 `persist-credentials: false`。
4. **同一個 SHA 現在最多有三種 run**：PR 分支的 `push`、`pull_request`，以及合併後 main 的 `push`（merge commit 的 SHA 不同）。`hunger-windows-ci` 是用「分支＋headSha」挑 run，沒有資安影響。上一份紀錄的備註 2（建議用 `event` 區分並分別回報）仍然適用。

## 自檢（實跑指令）

- `git -C /home/amber/projects/HexSchool/hunger-ci log --oneline -3`：`6bfbccc ci: main 合併後也跑 Windows CI`／`4c0bd4c Merge pull request #70`／`01dcaa0`
- `git diff 4c0bd4c...6bfbccc --stat`：2 個檔案，+2 -2
- `git ls-files .github`：只有 `.github/workflows/ci.yml`。`git check-ignore -v` 確認 `.bak` 被 `.gitignore:26` 忽略
- `gh api .../branches/main/protection`、`.../actions/permissions`、`.../actions/permissions/workflow`、`.../actions/permissions/fork-pr-contributor-approval`、`.../collaborators`：輸出如上文
- 沒有修改任何檔案。

**待釐清問題**：無。
