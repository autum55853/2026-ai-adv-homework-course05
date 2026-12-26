# PR 前資安檢查：UI/UX 缺口 (a)(b)(c) 補寫

- 日期：2026-12-25
- 分支：`design/uiux-gaps-approved-2`（HEAD `23d32bc` = `origin/main`）
- 檢查者：hunger-security（唯讀）；報告由主 agent 依其回報整理
- 範圍：`docs/design/README.md`（+4／-3：:5 檔頭、:273 §4.10、:487 §8.5、:582 §9 修訂紀錄）、新檔 `docs/design/2026-12-25-contract-batch-gaps-proposal.md`

## 結論：通過

沒有可利用的漏洞，也沒有機敏資訊外洩。

## 檢查結果

1. **機敏資訊**：新增行與提案全文以 regex 掃描（`opg_`、`ghp_`、`sk-`、token／secret／api key／password、email、本機絕對路徑、`http(s)://`、`www.`），0 筆命中。
2. **外部連結**：無。
3. **Prompt injection／隱藏字元**：無命令式越權文字、`<script>`、`javascript:`、`data:`；零寬與雙向控制字元 0 筆；檔案為一般 UTF-8 文字。提案 :162–166 的審核題目是給人看的選項。
4. **規格的資安含意**：(a)(b) 只規範 renderer 內焦點移動，不新增 IPC、不寫檔、不碰資料；(b) 明訂 `result-announcer` 不得挪作他用（與契約 §7.5 一致）；(c) 的 aria-label 只含時段名與數量，不含使用者輸入的餐點名稱。
5. **版控衛生**：`git status --short` 只有預期的兩個檔案；`.gitignore:26` 的 `*.bak-*` 生效，4 個備份檔皆被忽略；無截圖或 PNG 改動。

## 發現

無。

## 非資安觀察

- 提案檔 :3 仍寫「提案，待 Amber 審核」，但 README :5、:582 已寫 Amber 裁決採推薦，狀態不一致。
- staging 需點名檔案，不可用 `git add -A`（sandbox 佔位檔）。
