# PR 前資安檢查：`chore/qa-before-engineer`

- 日期：2026-12-22
- 審查者：hunger-security（主 agent 依其回覆寫入）
- 範圍：`git diff main -- .claude/agents/hunger-qa.md .claude/agents/hunger-engineer.md docs/plans/2026-12-11-hunger-multi-agent-flow.md`（+31／-12）
- 內容：流程改版，加入「QA 驗收測試先行」與「手動步驟 AC 由 Engineer 執行」

## 結論：通過

沒有可利用、有實際影響的問題。

## 審查結果

1. **機敏資訊進版控**：無。diff 只有分支命名範例、標籤名稱、裁決代號，沒有 email、token、私人網址或本機路徑。`.gitignore` 照舊排除 `.claude/*`（只放行 `agents/`），本機設定檔不會進版控。
2. **既有防線是否被削弱**：否。「不得 push `main`、不得合併 PR、不得刪除或放寬測試」原樣保留；QA 禁用 `skip`／`fixme`；`ready` 仍需 Amber 審核後由主 agent 加，Engineer 只領同時有 `ready` 與 `qa-ready` 的 Issue，關卡變多沒有變少；frontmatter 的 `tools`／`disallowedTools`／`skills` 未改；新增開 PR 前檢查 `tests/acceptance/` 無變動。
3. **gh 指令注入或越權**：無。`gh issue comment`／`gh issue edit --add-label` 參數只來自主 agent 指定的 Issue 編號與固定格式的分支名；`gh pr checks`／`gh run view` 為唯讀；repo 目前沒有 workflow，加標籤不觸發自動化。

## 非阻擋觀察（非本次 diff 引入）

- **A. `tests/acceptance` deny 規則覆蓋面**：規則只在本機設定，只擋檔案編輯工具，Engineer 理論上仍可用 shell 指令改檔。PR 前的 `git diff <QA commit> HEAD -- tests/acceptance/` 檢查可抓到，屬有補償控制。
- **B.「`tests/acceptance` 沒有 diff」不等於「驗收測試有被執行」**：實作端可在測試設定或 CI 中排除驗收測試目錄，diff 仍為空。Issue 01 DoD 與「不得放寬測試」紀律已涵蓋，但檢查指令未涵蓋。建議：審 PR 時同看測試設定檔與 workflow 的 diff、核對 CI 輸出的驗收測試數量與 Issue 一致、QA 在 Issue 留言附上 QA commit 的 SHA。

## 複查（觀察 B 修正，Amber 2026-12-22 決定本次一併補）

- 修正內容：QA 在 Issue 留言附 QA 最後 commit 完整 SHA 與各驗收測試檔測試數量；Engineer 比對基準一律用該 SHA，測試設定、`package.json` scripts、`.github/workflows/` 不得排除或篩掉 `tests/acceptance/`，PR 描述附這些檔的 diff 摘要與驗收測試實跑數量。
- 複查結論：**通過**。三個面向皆無問題；比對基準不再由 Engineer 自選，觀察 B 缺口已補。觀察 A 經 Amber 決定維持現狀。
- 非阻擋建議 C（留言來源驗證）：repo 公開，任何人都能在 Issue 留言。Engineer 從 Issue 留言取 SHA 時，應只採用 repo 擁有者帳號的留言（`gh issue view <n> --json comments` 檢查 `author.login`），SHA 須符合 `^[0-9a-f]{40}$`，並以 `git merge-base --is-ancestor <SHA> HEAD` 確認為目前分支祖先後才使用，避免比對基準被換掉或留言字串被帶入 shell。**Amber 2026-12-22 決定本次一併補進 hunger-engineer 第 4 步。** 第二次複查：**通過**，五個要點皆正確寫入、無新問題。複查員另提文字建議「SHA 與測試數量都取自同一則通過作者驗證的留言」，Amber 決定採用，且指示此一句文字修正不需再次資安複查。

## 未修發現

無。
