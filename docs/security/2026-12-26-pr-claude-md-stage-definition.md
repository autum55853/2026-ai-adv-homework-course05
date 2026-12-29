# 資安檢查紀錄：PR CLAUDE.md 規則 7 補「目前階段」定義

- 日期：2026-12-26
- 類型：PR 前檢查（security-review）
- 分支：`docs/claude-md-stage-definition`
- Commit：`30df91760949ccc1819835a1e361e681efe210d3`
- Base：`main`（merge-base `89723ca`）
- 審查範圍：`git diff main...docs/claude-md-stage-definition`
- 審查者：hunger-security（唯讀；本檔由主 agent 依其報告全文寫入）
- 結論：**通過**

## 變更內容

只改 `CLAUDE.md:16`（硬規則 7），新增一句：「目前階段」以換角色 hook 的狀態檔 `.claude/stage-state.json`（不進版控）記錄的角色為準，不以主 agent 的推斷為準。

## 檢查證據

| 檢查項 | 指令 | 結果 |
|---|---|---|
| commit 數 | `git log --oneline main..<branch>` | 1 個（30df917） |
| 變更檔案 | `git diff --stat main...<branch>` | `CLAUDE.md \| 2 +-` |
| 變更類型 | `git diff --name-status main...<branch>` | `M CLAUDE.md` |
| 有無夾帶 .bak 或狀態檔 | `git ls-tree -r --name-only <branch> \| grep '\.bak\|stage-state'` | 無結果 |
| 狀態檔是否不進版控 | `git check-ignore -v .claude/stage-state.json` | `.gitignore:29:.claude/*` |
| 狀態檔有無歷史 | `git log --all -- .claude/stage-state.json .claude/stage-state.json.tmp` | 無結果 |
| 路徑是否正確 | 對照 `.claude/hooks/stage-handoff.py:24-26` | `$CLAUDE_PROJECT_DIR/.claude/stage-state.json`，一致 |
| sandbox 寫入權限 | `test -w`（sandbox 內） | `stage-state.json` 可寫；`.claude/hooks/`、`settings.local.json` 不可寫 |

## 判斷

1. **路徑與「不進版控」描述正確**：狀態檔只由 hook 的 `save_state()`（`stage-handoff.py:38-42`）寫入，呼叫點是 `on_dispatch`（`:65-66`、`:88`）與 `on_notion_updated`（`:93-94`），掛載見 `.claude/settings.local.json:3-37`。檔案被 `.gitignore:29` 忽略，也沒有歷史紀錄。
2. **沒有新增繞過管道**：hook 本來就以這個狀態檔判斷能不能放行。新句子只把同一份狀態拿來決定文件歸屬，並明講「不以主 agent 的推斷為準」，主 agent 能自由判斷的空間變小。就算狀態檔被偽造，能拿到的也只有原本就有的效果（同角色放行），新句子沒有擴大放行範圍。
3. **沒有削弱規則 6 或換角色 hook**：`CLAUDE.md:15` 沒改。新句子沒有加例外或優先順序，「不得繞過換角色關卡」照舊保留。hook 程式與 settings 都沒動。
4. **沒有新的攻擊面**：只改文件，不碰程式碼、CI、依賴套件或 Electron 設定。

## 發現

無。

## 強化建議（舊有問題，不是本 PR 造成，不阻擋）

狀態檔在 sandbox 裡可寫，hook 的 docstring（`stage-handoff.py:6`）也寫著「刪掉該檔即可重置」，重置後任何角色都會被放行。所以主 agent 自己改檔或刪檔就能繞過換角色關卡。這個缺口在本 PR 之前就有。本 PR 讓狀態檔多了一個用途，建議另開 PR 在規則 7 或 hook 說明補一句：「狀態檔只由 hook 寫入，主 agent 不得手動編輯或刪除；要重置須經 Amber 同意」。也可以考慮把它加進 sandbox 的寫入禁止清單。
