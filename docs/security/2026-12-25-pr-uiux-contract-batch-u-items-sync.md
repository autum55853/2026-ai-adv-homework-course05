# 資安檢查報告：U-01～U-05、U-09～U-11 同步至 Issue 與契約 §7（PR 前）

- 日期：2026-12-25
- 分支：`design/uiux-contract-batch`（HEAD `e431a75`；比對基準 origin/main `40889b8`，merge-base `ada40d8`）
- 檢查者：hunger-security（唯讀）；報告由主 agent 寫入
- 範圍：`docs/specs/2026-12-25-contract-batch-followups.md`（+16／-8 行）、`docs/specs/test-contract.md`（+12／-9 行），線上 Issue #11、#13、#14、#15、#16、#17、#18、#19、#20、#25、#26 的最新內文，以及未追蹤檔 `docs/design/2026-12-25-contract-batch-gaps-proposal.md`（不在本 PR）

## 結論：通過

沒有可利用的漏洞，也沒有機敏資訊外洩，不退回。

## 遠端狀態與 PR 範圍

- `git log origin/main..HEAD` 共 3 個 commit：`98ba5a3`、`2e0f21f`、`e431a75`。
- main 端另有 `40889b8`（PR #34）、`5ed1442`（PR #33）兩個 merge commit；雙點 diff 與三點 diff 結果一致，只有上述 2 個檔案（皆為 `M`）。
- 本 PR 沒有圖片。
- 未追蹤提案檔（166 行、UTF-8 文字）不在任何 commit，未納入本 PR。

## 檢查結果

1. **機敏資訊**：掃描 `opg_`、`ghp_`、`gho_`、`ghs_`、`github_pat_`、`AKIA`、`sk-`、`xox[bp]-`、api_key、password、secret、token、Bearer、PRIVATE KEY、email、本機路徑、URL、帳號識別字，對象為 diff 新增行、兩個變更檔全文與提案檔，全部 0 筆；正向對照確認掃描有效。三個 commit 作者與 committer 皆為 noreply 信箱，commit message 無其他 email、路徑或憑證。
2. **備份檔與 sandbox 佔位檔**：`.gitignore:26` 的 `*.bak-*` 生效；`git ls-files` 無備份檔；diff 與追蹤檔無 `.mcp.json`、`.bashrc`、`.zshrc`、`.vscode`、`settings.local.json`、`.claude/settings.json`、`.env`；`git status --porcelain` 只有提案檔為未追蹤。
3. **契約與 followups 未弱化資安約束**：被刪的 17 行皆為 U 項「待確認」「暫定」措辭，沒有資安條文。stdout 不洩漏規則（b763ef9）仍在契約 §5.10 與 followups。S-2 在契約 §7.10 明確寫「重新定位只讀 DOM 版面，不觸發 IPC、不寫 `hunger-settings.json`」，比原本更嚴。§7.11 為固定字面文案（S-1）。SEC-C 系列（§2.1.1、§3.1.4、S-71）原封不動。新增內容皆為焦點、aria、版面規則，不涉寫檔、IPC、外部呼叫。
4. **線上 Issue（11 則）**：機敏掃描僅命中 #25、#26 的「不新增 token」（設計 token，非憑證）。新增 U 項條文皆為 renderer 內的焦點與版面行為；#13 AC-14 的 `aria-label` 只組入時段名與餐點數；#15 名稱顯示規則（`textContent`／`createTextNode`、禁 `innerHTML`）與 AC-9 注入測試仍在；#19 U-11 只改連接詞，SEC-C #4、SEC-A #3、AC-5、AC-9 仍在；#18 撞名關閉焦點標為「本 Issue 不驗收」。沒有任何條文放寬檔案寫入。
5. **未追蹤提案檔**：機敏與帳號識別字掃描 0 筆，未提到 IPC、`shell.`、`writeFile`、`userData`、`.json`；內容為焦點與 aria 規格缺口提案，無資安影響。

## 發現

無。

## 備註

- 本 PR 只有文件變更，沒有程式碼與資料流。
- 非資安、僅供參考：#11 第 26 行、#13 第 28 行、#15 第 28 行、#17 第 28 行仍寫「契約條文待同步」，但契約 v3.3 已同步；是否回頭改 Issue 措辭由 Spec 判斷。

## 待釐清

- 提案檔若日後納入本分支且內容有變動，須重新檢查；內容不變則本報告掃描結果仍適用。
