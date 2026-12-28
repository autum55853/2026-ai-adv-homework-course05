# Lessons — an append-only pitfall log

> Format and how-to-fold-in rules: see `40-maintenance.md` §2. Before starting any task, `grep` this file for relevant keywords.
> Trigger a trim pass once this file has more than ~30 un-folded-in entries.

<!-- Example entry (delete this comment block once your first real lesson is added):
## L-001 2026-07-04 tags: env
Context: dispatched a subagent to run the test suite
Pitfall: assumed the command was `npm test` from habit, but this project actually uses `pnpm test:unit` — wasted a full dispatch round
Fix: the canonical test command lives in the "project commands" section of CLAUDE.md; paste it verbatim into the dispatch prompt instead of assuming
-->

## L-001 2026-12-11 tags: review-gate, main-agent
Context: 7 份角色 agent 定義檔送審後，Amber 回覆另一題「不補，照原本的繼續」
Pitfall: 主 agent 把「繼續」解讀為也核准了 agent 內容，未經同意就搬入 `.claude/agents/` 生效；Amber 退回：「我還沒有同意 agent 的內容」
Fix: 審核關卡只認針對該交付物的明確核准（例如「agent 內容同意」）。回覆只針對另一題時，該交付物仍視為待審，必須再問一次，不可推論。

## L-002 2026-12-28 tags: env, rtk, subagent
Context: 資安 subagent 比對 16 份 Issue 修訂前後內文（`diff old new`）
Pitfall: rtk hook 會改寫 `diff`，每一份都顯示「Files are identical」，但兩邊檔案大小明明不同；「有差異」被誤報成「沒有差異」
Fix: 派人比對檔案時明寫用 `rtk proxy diff ...` 或 `git diff --no-index`，並用檔案大小／`cmp` 交叉確認；不可只信 rtk 包裝後的 diff 輸出。

## L-003 2026-12-28 tags: env, sandbox, playwright
Context: QA subagent 在沙箱內跑 Playwright for Electron（`npm run test:integration`）
Pitfall: 沙箱內 Electron 連不上 X server（`Missing X server or $DISPLAY`），`xvfb-run` 同樣失敗；容易誤判成測試或產品碼有問題
Fix: 這是沙箱限制，不是測試問題。先確認有沙箱拒絕的證據（如 `Operation not permitted`），再以 `dangerouslyDisableSandbox` 重跑該指令；其餘指令仍留在沙箱內。

## L-004 2026-12-28 tags: env, rtk, auto-mode
Context: auto mode 下 subagent 以 Bash 跑 `grep`、`ls`、`git`、`npm run lint`、Playwright 等
Pitfall: rtk hook 改寫指令後，auto mode 判定「hook 改了輸入」而不給 verdict；rtk 包裝的輸出（lint、grep、playwright）還會被摘要或截斷，容易誤判（同 L-002 的 diff 假陰性）
Fix: 多步驟流程寫成腳本、用 `bash 腳本` 呼叫；要看精確輸出用 `rtk proxy <cmd>`，或把輸出導向檔案後再解析；lint 用 `npm run lint > file; echo exit $?` 看 exit code 判斷。

## L-005 2026-12-28 tags: env, sandbox, tmp
Context: QA subagent 在沙箱內外分別執行指令並傳遞結果
Pitfall: 沙箱內外的 `$TMPDIR` 內容互不相通，沙箱外寫的檔在沙箱內看不到
Fix: 需跨沙箱傳遞的結果寫在專案內已被 ignore 的目錄（例如 `coverage/`），用完以單檔 `rm` 清掉。

---
## Archived (entries that have been folded into another file, or retired, move here)
(none yet)
