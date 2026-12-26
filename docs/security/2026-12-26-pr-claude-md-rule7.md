# 資安檢查紀錄：PR CLAUDE.md 新增硬規則 7

- 日期：2026-12-26
- 類型：PR 前檢查（security-review）
- 分支：`docs/claude-md-rule-update-docs`
- Commit：`b4d4f9e6e2cf95dddc7d2fdbcf2c8518236e47b2`
- Base：`main`（merge-base `6bbd94c`）
- 審查範圍：`git diff main...docs/claude-md-rule-update-docs`
- 審查者：hunger-security（唯讀；本檔由主 agent 依其報告全文寫入）
- 結論：**通過**

## 變更內容

只改 `CLAUDE.md`，新增一行（`CLAUDE.md:16`）：硬規則 7「Subagent 做完必更新文件」。

## 檢查證據

| 檢查項 | 指令 | 結果 |
|---|---|---|
| 變更檔案 | `git diff --stat main...docs/claude-md-rule-update-docs` | `CLAUDE.md \| 1 +` |
| 變更類型 | `git diff --name-status main...<branch>` | `M CLAUDE.md` |
| commit 數 | `git log --oneline main..<branch>` | 1 個（b4d4f9e） |
| 有無夾帶 .bak | `git ls-files \| grep .bak` | 無結果 |
| .bak 有無被忽略 | `git check-ignore -v CLAUDE.md.bak-20261226` | `.gitignore:26:*.bak-*` 已涵蓋 |

## 判斷

1. **沒有削弱規則 6**（`CLAUDE.md:15` 未改動）：規則 7 只新增「確認文件更新」的義務。它沒有寫任何例外或優先順序，skills 白名單、交棒或退回審核、不可 push main、PR 前資安檢查、Amber 合併等規則都照舊有效。
2. **沒有授權繞過換角色 hook 或審核**：
   - 「目前階段的文件派該階段 agent 更新」：在 `.claude/hooks/stage-handoff.py` 裡，相同角色本來就放行，這句沒有擴大放行範圍。
   - 「其他角色的文件不得繞過換角色關卡，改記成待回填清單（含證據），換階段時一併交接」：明文禁止繞過，跨角色的修改只能延到正式換階段時交接。
   - 規則 7 沒有讓主 agent 親自改角色交付物，和硬規則 1 一致。
3. **沒有新的攻擊面**：這次只改文件，不碰程式碼、CI、依賴套件或 Electron 設定。

## 發現

無。

## 備註（非資安）

「目前階段」以什麼為準沒有定義：可能是 hook 狀態檔，也可能是 Amber 最近核准的階段。可以考慮之後補一句說明。
