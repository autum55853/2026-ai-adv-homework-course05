# 資安檢查紀錄：chore/ci-skip-docs（push 前）

- 日期：2026-12-31
- 檢查者：hunger-security（PR 前檢查模式，用 security-review；唯讀，本檔由主 agent 依報告寫入）
- 分支：`chore/ci-skip-docs`（從 `origin/main` `4c0bd4c` 切出，未 push）
- 最終結論：**通過**（第 1 輪退回 2 項，第 2 輪確認都已修好）

## 第 1 輪：`5111140`，退回

範圍是 `4c0bd4c..5111140`，只動了 `.github/workflows/ci.yml`（+42）。

### 退回 1：`grep -q` 提早結束加上 `pipefail`，改了程式卻被判成只改文件（Medium，已修）

- 原本的寫法：`! printf '%s\n' "$files" | grep -Evq '^docs/|\.md$'`
- 問題：`grep -q` 讀到第一個非文件檔名就結束。檔名清單超過約 64 KB 時，`printf` 收到 SIGPIPE（141），`pipefail` 讓整條 pipe 回 141，前面的 `!` 再把它反成成功，結果 `code=false`。
- 重現結果：
  - 改 `src/main/index.ts`，再加 1500 個 `.md`（137 KB）：`code=false`，3 次都一樣
  - 3000 個純程式檔名（149 KB）：`code=false`
  - 2000 個程式檔名（53 KB）：20 次裡 2 次被跳過
- 攻擊情境：fork PR 改程式，再塞 `.md` 墊檔，必要檢查 `test` 就會假綠。誤把 `node_modules` commit 進去也會觸發。

### 退回 2：rename 偵測只列出新路徑（Medium，已修）

- 問題：`git mv tests/integration/spin.spec.ts …spin.spec.md` 或 `git mv src/main/index.ts docs/index.ts` 之後，diff 只列出新路徑，結果 `code=false`。
- 攻擊情境：等於刪掉測試，CI 卻顯示綠燈；或把壞掉的 build 合進 main。

### 第 1 輪就通過的項目

- script injection：`${{ }}` 都經 `env:` 傳入。
- `changes` 失敗或 output 是空值：test 照跑。
- `before` 全 0、不存在，或 force push 後不在歷史裡：判 `code=true`。
- git diff 失敗：`set -e` 會中止 step，test 照跑。
- fork PR：token 唯讀、拿不到 secrets，也不執行 PR 的內容。
- 檔名含換行或非 ASCII：git 會加上引號，因此判成程式（fail-safe）。
- build 和測試都不讀 `docs/` 或 `.md`：`tsconfig.json:15`、`vitest.config.mts:24,27`、`playwright.config.ts:44-45` 都沒納入，`src` 和 `tests` 裡只在註解提到。
- fetch-depth 0：成本約 22 MiB，可以接受。
- 和 PR #72 的 hunk 不重疊。

## 第 2 輪：`93aae34`，通過

範圍是 `5111140..93aae34`，動了 3 個檔案（+18 -4）：`.github/workflows/ci.yml`、`.claude/agents/hunger-windows-ci.md`、`ops/lessons.md`。

| 修正 | 檢查結果 |
|---|---|
| `ci.yml:47`：`git diff --name-only --no-renames` | 改名時新舊路徑都會列出。重現：spec 改名成 .md、src 移進 docs/，push 和 PR 兩種事件都判 `code=true` |
| `ci.yml:50-51`：`nondoc="$(grep -Ev … <<<"$files" \|\| true)"`，再判斷 `[ -n "$files" ] && [ -z "$nondoc" ]` | 判斷不再經過 pipe，SIGPIPE 不再影響結果。重現：137 KB、74 KB、53 KB 三組各跑 5 次都判 `true`；3000 個 `docs/**.png` 判 `false` |
| `ci.yml:37-42`：push 到非 main 分支改用 `origin/main...$GITHUB_SHA`；push 到 main 維持 `before..sha`；PR 維持 `base...head` | push 和 PR 現在都從 merge-base 累計，同一個 SHA 的兩次 run 判斷一致。ref 由 checkout v7 的 fetch-depth 0 建立（已讀原始碼確認：`src/ref-helper.ts:69-77`、`src/git-source-provider.ts:188-194`）。抓不到 ref 時 `from` 是空字串，判 `true`。`$GITHUB_REF` 是 runner 給的值，非 main 分支或 tag 都走 origin/main 分支。origin/main 為 job 執行當下抓取，三點 diff 比 merge-base，main 之後前進不影響判斷 |
| `hunger-windows-ci.md:32`：`test` 是 skipped 時回報「未判定」，不算通過、也不重跑 | 符合 Amber 核准的「跳過不算通過」，也堵住 L-021「連過兩次」被跳過的 run 冒充的可能 |
| `ops/lessons.md`：新增 L-024 | 內容和根因一致 |

### 第 2 輪實跑

- 把 `ci.yml:34-56` 原文抽成 scratchpad 腳本。
- 模擬 checkout 的抓取方式：`git init`，再用 `git fetch --prune origin '+refs/heads/*:refs/remotes/origin/*' '+refs/tags/*:refs/tags/*'`，然後 `checkout -B <分支> refs/remotes/origin/<分支>`。
- push 結果：
  - 只改文件：`false`
  - 只改文件，而且已 merge 進 main 的新程式：`false`（屬於 main 的變更，不算進這個分支）
  - src 加 1500 個 md：`true`
  - src 加 1 個 md：`true`
  - spec 改名成 .md：`true`
  - src 移進 docs：`true`
  - 換行或非 ASCII 檔名：`true`
  - 刪掉 origin/main ref：`true`
- PR 結果：只改文件 `false`；src 加 1500 個 md、改名、移進 docs 都是 `true`。
- push main（`before..sha` 含程式）：`true`。

### 不擋 PR 的觀察

1. **疊在別的分支上的 PR（base 不是 main）兩次 run 可能判斷不同。** PR run 比的是 base 分支，可能被跳過；push run 比的是 origin/main，會照跑。之後把 PR 的 base 改成 main 時，`pull_request` 預設不會因 `edited` 重跑，head SHA 上就會留著被跳過的 PR-run `test`，旁邊是有實際跑過的 push-run `test`。必要檢查只設在 main，這個專案也沒有疊 PR 的流程，所以不擋。改 base 之後 push 一個新 commit 就能解決。
2. **`|| true` 會一併吞掉 grep 的錯誤碼 2。** regex 是常數，實務上只有 runner 的 here-string 暫存檔建不出來（磁碟滿）才會發生，攻擊者控制不了，不擋。想更嚴謹的話，可以改成 `rc=0; nondoc="$(grep … <<<"$files")" || rc=$?; [ "$rc" -le 1 ] || exit 1`，讓錯誤時 step 失敗、test 照跑。

### 待釐清

無。
