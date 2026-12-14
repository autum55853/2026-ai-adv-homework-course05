# CLAUDE.md

## What this project is

Hunger：Windows 11 桌面 App（Electron，資料只存本機），用轉盤決定早餐／午餐／晚餐／宵夜吃什麼；每個時段至少 3 個餐點才能轉。
目前階段：專案初始化完成，準備進入 PM 階段；整體流程為 PM → UI/UX → Spec Creator → Engineer → QA → 資安 → Launch，每關都由 Amber 審核後才交棒。

## Hard rules (apply to every session and every subagent, no exceptions)

1. **The dispatcher doesn't do fieldwork**: large reads (>50 lines of raw content), repo-wide scans, web research, batch file edits — always delegate to a subagent. The main conversation only receives conclusions and `file:line` references. See `ops/10-dispatch.md`.
2. **Back up before editing any existing file that matters**: `cp <file> <file>.bak-$(date +%Y%m%d)`. New content goes in a new file rather than overwriting silently.
3. **Verify, don't self-verify**: before declaring anything "done," you need fresh-context sign-off or run-it-and-see evidence. Criteria: `ops/20-judgment.md` R2.
4. **Cap retries at two rounds for the same problem**: the third attempt must change method, escalate the model, or ask the requester.
5. **When unsure, check; when you can't check, say so**: never guess a tool name, a path, a model id, or an API parameter from memory.
6. **審核關卡與 git 紀律**：每個角色 Agent 只能使用 Amber 審核過的 skills；交棒與退回都要經 Amber 審核（退回須寫明原因並記入 `ops/lessons.md`）。不可直接 push `main`；開 PR 前必須先通過資安檢查；PR 一律由 Amber 合併。

## Routing table (read the matching file before doing this kind of thing)

| Situation | Read this |
|---|---|
| Handling any non-trivial instruction | `ops/00-command-loop.md` — the entry point; start here |
| Dispatching to a subagent, choosing a model or effort level | `ops/10-dispatch.md` |
| Stuck on "should I escalate / is this actually done / should I ask / is this the wrong approach" | `ops/20-judgment.md` |
| Writing a dispatch prompt (search / build / refactor / research / review) | `ops/30-templates.md` — copy a template directly |
| About to change anything under `ops/`, or just hit a pitfall worth recording | `ops/40-maintenance.md` |
| Suspecting token bloat, lost focus, or a recurring mistake | `ops/50-diagnosis.md` |
| First session in this environment, or want the backstory and traps in one read | `ops/60-letter.md` |
| Checking history before starting work (grep relevant keywords first) | `ops/lessons.md` |
| 各階段計畫、角色交付物、進度 | `docs/plans/`（完成後移至 `docs/plans/archive/`） |

## Project commands

- 尚未建立：Build／Test（`test:unit`、`test:integration`）／Lint 指令，由 Engineer 的「專案骨架加 CI」Issue 定義後回填於此。
- 查詢 CI：`gh run list -L 5`

## Environment facts (fill in after your first real session, never from memory)

- Available model ids: `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5`, `claude-fable-5-2`（Agent 工具的 `model` 參數接受 `opus`／`sonnet`／`haiku`／`fable`）
- Subagent/dispatch mechanism: Claude Code `Agent` 工具（`subagent_type`：general-purpose、Explore、Plan、code-reviewer、security-reviewer、security-auditor、test-runner、fork 等）；續派用 `SendMessage`
- Installed MCP servers / skills / tools: MCP：chrome-devtools、playwright、figma-developer-mcp、notebooklm-mcp、notion、supabase（stitch 連線失敗；OpenPencil 待安裝與資安審查）。Skills：pm-execution:*、ui-ux-pro-max、mattpocock-skills:*（tdd、code-review…）、issue-develop-init、work-issue、security-audit、security-review、skill-creator、run、loop。CLI：`gh`（帳號 autum55853，scope 含 repo、workflow）、`rtk`
