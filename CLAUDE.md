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
7. **Subagent 做完必更新文件**：任何 subagent 回報完成後，主 agent 須確認相關文件已更新（進度／勾選、`docs/plans/`、`docs/security/`、`ops/lessons.md`、memory），不可只在對話裡回報。「目前階段」以換角色 hook 的狀態檔 `.claude/stage-state.json`（不進版控）記錄的角色為準，不以主 agent 的推斷為準；屬於目前階段的文件，派該階段 agent 更新；屬於其他角色的文件，不得繞過換角色關卡，改記成待回填清單（含證據），換階段時一併交接。
8. **Notion 由主 agent 維護，並向 subagent 查細節**：Hunger project 頁與「Hunger 產品開發規劃」各階段子頁由主 agent 負責維護；發現與 `git`／`gh` 可查證的現況矛盾的事實敘述（進度、PR／Issue 編號、測試或合併狀態），直接以最小更新改掉（`update_content`，不整頁覆寫、不刪頁、不新建頁面、不改頁面屬性或權限），不必再問 Amber；Amber 的決策、核准、退回紀錄與需求、驗收條件不得自行改動。事後回報頁面名稱、原句→新句、取證來源（commit、PR 或指令輸出）。需要更多細節時（例如某項測試是否已存在、有沒有漏報的項目），可用 `SendMessage` 詢問做過該工作的 subagent，再依回報確認 Notion 內容是最新的；`SendMessage` 只用於唯讀詢問，訊息中須註明不得修改檔案、開 PR 或繼續實作。取證優先用 `git grep`／`gh`，大範圍掃描才派 subagent。Notion 頁面由主 agent 維護，不適用規則 7 的「其他角色文件」待回填清單。依本規則做的局部修正不算換階段的 Notion 更新（換階段 hook 的 `notion_updated` 旗標可能已被觸發），換階段仍須完成各階段子頁的交接更新並開新 session，不因本規則省略。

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

- 需要 Node >=24.15（CI 與本機用 Node 26）。`npm ci`／`npm install` 的 postinstall 會執行 `install-electron` 下載 Electron 執行檔（Electron 45 本身沒有 postinstall，由本專案 package.json 補上）。
- Dev：`npm run dev`（electron-vite dev，HMR）；`npm start`（build 後啟動 App）
- Lint：`npm run lint`（ESLint，`noInlineConfig`，不可用註解停用規則）
- Build：`npm run build`（`tsc --noEmit` + `electron-vite build`，輸出 `out/`）
- Test：`npm run test:unit`（Vitest，覆蓋率 100%，main／preload 排除）、`npm run test:integration`（Playwright `_electron`，需先 build）、`npm test`（build + 兩者）
- 測試用環境變數見 `.env.example`（僅未打包時生效）
- 查詢 CI：`gh run list -L 5`、`gh pr checks`

## Environment facts (fill in after your first real session, never from memory)

- Available model ids: `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5`, `claude-fable-5-2`（Agent 工具的 `model` 參數接受 `opus`／`sonnet`／`haiku`／`fable`）
- Subagent/dispatch mechanism: Claude Code `Agent` 工具（`subagent_type`：general-purpose、Explore、Plan、code-reviewer、security-reviewer、security-auditor、test-runner、fork 等）；續派用 `SendMessage`
- Installed MCP servers / skills / tools: MCP：chrome-devtools、playwright、figma-developer-mcp、notebooklm-mcp、notion、supabase（stitch 連線失敗；OpenPencil 待安裝與資安審查）。Skills：pm-execution:*、ui-ux-pro-max、mattpocock-skills:*（tdd、code-review…）、issue-develop-init、work-issue、security-audit、security-review、skill-creator、run、loop。CLI：`gh`（帳號 autum55853，scope 含 repo、workflow）、`rtk`
