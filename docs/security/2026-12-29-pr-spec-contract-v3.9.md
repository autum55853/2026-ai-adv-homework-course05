# PR 前資安檢查：spec/s13-s17-27-3-proposal（契約 v3.9、followups §7、#16/#17/#18/#21/#25 標頭補 §2.7）

- 日期：2026-12-29
- 檢查者：hunger-security（唯讀）
- 範圍：`git diff main...HEAD`（`e9d2030`、`e925441`）：`docs/specs/test-contract.md`（v3.9）、`docs/specs/2026-12-25-contract-batch-followups.md`、`ops/lessons.md`；另比對線上 Issue #16、#17、#18、#21、#25 內文與改前備份
- 結論：**通過**（沒有可利用的資安發現，也沒有未修的發現需要放進 `docs/security/private/`）

## 檢查項目

1. 憑證、token、本機絕對路徑、私人資訊、危險指令：無。掃描新增的 148 行，只有 2 筆 push 字樣命中，都是流程敘述；零寬／bidi 字元 0 筆。文件要求執行的指令只有 vitest 單檔、grep、git grep，都是唯讀。
2. 改動範圍與備份檔：只有上述 3 個文件檔；`git ls-files` 沒有 `.bak`，`.gitignore:26` 的 `*.bak-*` 有生效。
3. 新增契約條文：S-14 的前綴不分大小寫是收緊（大小寫寫錯的殘留檔改算非預期）；S-15 和現行 helper 一致；S-13 新增子目錄約束，「測試可以遞迴」只是允許，不是豁免；S-16 改寫句子，判定不變；S-17 只把自測現位置寫進契約，不改 CI。沒有放寬任何偵測。
4. 線上 Issue：五張都只在「測試契約」行多出 `§2.7、`（5 個字元），沒有新增連結、HTML 註解或隱藏字元。另以 GraphQL `userContentEdits` 確認前一版等於改前備份、最新一版等於現況，2026-12-29 每張只編輯一次。
5. 放寬或刪除測試：無。Spec 不改 `tests/`；Q-33 是收緊斷言。

## 附註（不擋 PR）

- S-18（待裁決）：helper 的 `BACKUP_FILE_RE` 用 `(-\d+)?`，會把 `-1`、`-0` 這類舊檔名歸入 `backups`，比 v3.9 §2.7.3 (2) 的字面寬。這不是安全問題，裁決時一併釐清即可。
- Repo 的 GitHub 名稱與本機資料夾名不同；用 `gh api graphql` 查詢時要先 `gh repo view --json nameWithOwner` 取得正確名稱。
