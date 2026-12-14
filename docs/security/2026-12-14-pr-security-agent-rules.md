# 資安檢查：`chore/security-agent-audit-rules`

- 日期：2026-12-14
- 審查者：hunger-security（PR 前檢查模式，security-review）
- 範圍：commit `2a6d143`（`.claude/agents/hunger-security.md`、`docs/plans/2026-12-11-hunger-multi-agent-flow.md`）

## 結論：通過

沒有信心度 8/10 以上、可利用的漏洞。以下為備註與處理結果。

## 備註與處理

| # | 備註 | 嚴重度 | 處理 |
|---|---|---|---|
| 1 | 開放 `Agent` 後，「只准派 security-auditor」只是文字限制；若被稽核內容含 prompt injection，可能誘導派出帶 MCP 工具的全工具型 agent。另外 subagent 能否再派 subagent 未驗證。 | Low | Amber 核准改用建議 1：hunger-security 不開放 `Agent`，Launch 稽核改由主 agent 平行派 security-auditor，hunger-security 彙整與驗證。 |
| 2 | 定義檔把 security-auditor 寫成「唯讀」，但它有 Bash，唯讀只靠文字規範。 | Informational | 定義檔改寫，明說它有 Bash。 |
| 3 | 「不准用 Bash 寫檔」只是文字限制。 | 既有設計 | 維持；Bash 前綴限制語法未驗證，不採用。 |
| 4 | 讀取 `~/.claude/skills/security-audit/` 附屬檔。 | 可忽略 | 維持。`validate-findings.cjs` 只用 `fs`、`path`，無 eval／child_process。 |
| 5 | repo 為 public，Launch 稽核細節若在修好前 commit 等於公開揭露。 | 設計取捨 | Amber 核准：未修發現放 `docs/security/private/`（已加入 `.gitignore`），修好才進版控。 |

依上表修改後（commit `f217b1c`），送 hunger-security 複審。

## 複審（commit `f217b1c`）：通過

- 備註 1、2、5 確認已處理：`Agent` 在 frontmatter 已被 `disallowedTools` 擋住，有實際設定，不只靠文字。
- `.gitignore` 實測：`git check-ignore -v docs/security/private/x.md` 命中第 22 行；`docs/security/<日期>-audit/` 不受影響。
- 報告檔無機敏資訊（關鍵字掃描 0 命中）。
- 複審備註：
  - 定義檔 Phase 1 分工寫法有歧義，已改為「Phase 1 由資安 agent 自己做；Phase 2、3、6 由主 agent 平行派 security-auditor」。
  - `git add -f` 可以繞過 `.gitignore`。
  - 修好的發現進版控後，攻擊步驟會留在公開的歷史紀錄裡，屬可接受的設計取捨。
