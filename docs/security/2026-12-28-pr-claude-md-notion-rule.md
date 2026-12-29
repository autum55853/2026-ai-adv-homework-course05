# 資安檢查紀錄：CLAUDE.md 硬規則 8（Notion 由主 agent 維護）

- 日期：2026-12-28
- 分支：`docs/claude-md-notion-rule`
- 審查對象：commit 6f57fb8（只改 `CLAUDE.md` 新增一行）；審查後依建議收緊措辭（commit 見本 PR 第二個 commit），收緊只縮小授權範圍
- 審查者：hunger-security（唯讀）
- 結論：**通過**，無可利用漏洞

## 檢查結果

- 範圍：`git diff --stat main..` 只有 `CLAUDE.md | 1 +`；無 `.bak-*`、沙盒佔位檔；diff 無 token／secret／key／網址／Notion page id。
- 未弱化既有關卡：規則 6（審核關卡、不可 push `main`、開 PR 前過資安、PR 由 Amber 合併）未被碰到；規則 8 明載換階段仍須更新 Notion＋開新 session。
- 未越權：編輯範圍限 Hunger project 頁與各階段子頁，方式限 `update_content`；未授權改非 Notion 文件、hook 或 `stage-state.json`。
- `update_content` 為 `mcp__notion__notion-update-page` 的 `command` 參數，已由過往 session 紀錄確認，非憑記憶猜測。

## 觀察 A（低，非阻擋）：換階段 hook 的 `notion_updated` 旗標

- `.claude/settings.local.json` 的 PostToolUse matcher `mcp__notion__notion-(update-page|create-pages)` 與 `.claude/hooks/stage-handoff.py:91-94` 的 `on_notion_updated()`：任一次 Notion 更新都會把旗標設為 true，分不出「換階段完整更新」與「規則 8 局部修正」。
- 影響：階段中途依規則 8 改 Notion，會讓 hook 的「先更新 Notion」檢查（`stage-handoff.py:71-72`）失效，只剩「同一個 session」檢查。弱點本來就有（目前 `stage-state.json` 已是 `notion_updated: true`），且仍有開新 session 檢查與規則 6 的人工審核。
- 處置：規則 8 已加註「局部修正不算換階段更新、旗標可能已被觸發」。從機制修正（改 hook）需另開 PR 並先經 Amber 核准，**未決定**。

## 措辭建議與處置（皆已採納）

1. 「舊敘述」限縮為 `git`／`gh` 可查證的事實敘述；不得改 Amber 的決策、核准、退回紀錄與需求、驗收條件。
2. 事後回報要可稽核：頁面名稱、原句→新句、取證來源。
3. `SendMessage` 只用於唯讀詢問（被續派的 subagent 帶原寫入工具醒來，hook 的 PreToolUse matcher 只比對 `Agent|Task`）。
4. 與規則 7 的關係：Notion 頁面由主 agent 維護，不適用「其他角色文件」待回填清單；不新建頁面、不改屬性或權限（matcher 含 `create-pages`）。
