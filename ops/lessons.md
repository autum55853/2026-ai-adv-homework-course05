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

---
## Archived (entries that have been folded into another file, or retired, move here)
(none yet)
