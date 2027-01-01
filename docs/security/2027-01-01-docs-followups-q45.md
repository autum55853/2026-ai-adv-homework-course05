# 資安檢查：docs/followups-q45（942aa50）

- 日期：2027-01-01
- 結論：**通過**，沒有發現，也沒有未修項目
- 審查者：hunger-security（唯讀；本檔由主 agent 依其報告寫入）
- 範圍：`git diff main...docs/followups-q45`，base `58f17f9`（等於 origin/main），head `942aa50`，只有 1 個 commit
- 方法：security-review（push 前檢查，只看這次新增的內容）

| 項目 | 結果 | 依據 |
|---|---|---|
| 改了哪些檔 | 只有 1 個檔，+5 / -0 | `git diff --name-status main...docs/followups-q45` 只列出 `M docs/specs/2026-12-25-contract-batch-followups.md`；`--stat` 是 5 insertions。改動在 :766-770，是新增的 Q-45 條目 |
| 備份檔有沒有混進來 | 沒有 | `git ls-tree -r --name-only docs/followups-q45` 找不到 `.bak`。工作目錄裡的 `*.bak-*` 檔（例如 `CLAUDE.md.bak-20261228`、`.claude/agents/hunger-windows-ci.md.bak-20261231`）都是 ignored 狀態，被 `.gitignore:26` 的 `*.bak-*` 和 :31 的 `.claude/agents/*.bak-*` 蓋到 |
| 本機暫存路徑 `/tmp/claude-1000/win-ci-53099781456-a1` 能不能公開 | 可以公開 | 這個路徑透露的只有三件事：Linux uid 1000（一般使用者的預設值）、本機用 Claude Code 的暫存目錄、一個公開 repo 的 Actions run id。裡面沒有使用者名稱、主機名稱或 home 目錄，也不是憑證或 artifact 的網址。這個目錄在本機，外人碰不到，而且已經標明「暫存，可能已清掉」。main 上原本沒有這個路徑，是第一次出現，不過沒有安全上的影響 |
| token、secret、私人網址 | 沒有 | 新增的 5 行沒有 URL、`ghp_`／`opg_` 這類 token，也沒有 key 或 password。run id `53099781456`、`53115442293` 和 commit `ea2614a`、`ae991f6` 在公開 repo 的 Actions 頁面本來就看得到；Q-43 條目（:753）也是這樣記 run id 的 |
| 個資 | 沒有新增 | 內文只有「Amber」這個名字，和本檔以及其他文件原本的核准紀錄寫法一樣。沒有 email、電話或地址 |
| commit 作者與 committer 的信箱 | 都是 noreply | 兩者都是 GitHub noreply 信箱 |
| 測試有沒有被放寬 | 沒有 | 只改文件，沒有動到 `tests/`。條目寫的是「目前不修測試」「不放寬斷言」。內文引用的 `spin.spec.ts` 行號和目前的程式一致：:361 `APP_FILE_PATTERN`、:363 `function rootAppFiles`、:659 `test('轉盤與重轉不寫入任何紀錄'`、:693 `expect(rootAppFiles(userDataDir)).toEqual(filesBefore)` |
| CI 不跑 test 是否屬預期 | 是，屬預期 | `.github/workflows/ci.yml` 的 `changes` job 用 `git diff --name-only --no-renames` 列出改過的檔，再用 `grep -Ev '^docs/|\.md$'` 篩掉文件。這次唯一的檔在 `docs/` 底下，篩完是空的，所以輸出 `code=false`，`test` job 會因為 `if` 條件被跳過（PR #75 的設計，被跳過的必要檢查在 GitHub 視為通過）。workflow 權限維持 `contents: read`，這次沒有改 |

## 備註（不阻擋）

- 條目記錄了之後要做的修法：「只收 App 自己的 `hunger-` 檔名」，或改用明確的排除清單。等 QA 真的去改時，請把過濾條件再送一次資安檢查，確認它沒有漏掉 App 真正會寫進 userData 的檔案。漏掉的話，這條「不寫入任何紀錄」的驗收就會變成永遠通過。這是測試有效性的問題，不是這次的發現。
- 審查者唯讀，沒有跑 lint、unit、build、integration。這次只改文件，CI 也會跳過 test。
