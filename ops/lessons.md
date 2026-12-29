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

## L-003 2026-12-28 tags: env, sandbox, qa, electron
Context: QA 為 #37 開 feature branch 並實跑 Electron 驗收測試
Pitfall: (1) 沙箱內 `git checkout -b <新分支> origin/main` 只做了一半：工作樹與 index 已換成 origin/main，HEAD 仍停在原分支，`git status` 顯示一堆假的 staged 刪除／修改，容易被誤 commit。(2) 沙箱內跑 `playwright test`（含 `xvfb-run`）會因 `Missing X server or $DISPLAY`、dbus socket `Operation not permitted` 讓 `electron.launch` 失敗，看起來像測試壞了。
Fix: (1) 切分支依既有授權在沙箱外執行 `git switch <分支>` 補完，再用 `git status` 確認乾淨才動工；切完前不要 stage／commit。(2) Electron 整合測試用沙箱外的 `xvfb-run -a npx playwright test <檔>` 執行；失敗訊息出現 X server／dbus 就先判斷是沙箱而不是測試。沙箱外跑 Electron 測試已獲 Amber 核准（2026-12-29），但**每次仍需經權限關卡**，不是全面授權。

## L-004 2026-12-29 tags: qa, pr, ci, workflow
Context: 主 agent 在 #37 QA 時點一完成、資安通過後，立刻為 `feat/37-onboarding-form-focus` 開 PR #48，CI 紅（新測試對骨架 App 必紅），被 Amber 回報「CI失敗」，PR 關閉。
Pitfall: 把「agent 交付後資安通過就開 PR」套用到 QA 時點一。QA 時點一交付的是只會紅的測試，不是可合併的成品；紅燈 PR 合併會讓 main CI 持續紅。
Fix: QA 時點一（`docs/specs/issues/README.md` §4）只 push 分支、Issue 留言、加 `qa-ready`，**不開 PR**；PR 由 Engineer 在同一分支實作完成、測試轉綠、資安通過後才開。開 PR 前先看該分支的 CI 是否預期為綠。

---
## Archived (entries that have been folded into another file, or retired, move here)
(none yet)
