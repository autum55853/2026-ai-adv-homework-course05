# PR 前資安檢查：spec/s18-contract-v3.9-approved（契約 v3.10、v3.9 改定稿、followups §7.3／§7.5／§7.6）

- 日期：2026-12-29
- 檢查者：hunger-security（唯讀）
- 範圍：`git diff main...HEAD`（`f059826`）：`docs/specs/test-contract.md`（v3.10）、`docs/specs/2026-12-25-contract-batch-followups.md`；另比對 main 上 `tests/acceptance/e2e/support/hunger-app.ts:325` 的 `BACKUP_FILE_RE` 與線上 Issue #24 內文
- 結論：**通過**（沒有可利用的資安發現，也沒有未修的發現需要放進 `docs/security/private/`）

## 檢查項目

1. 憑證、token、本機絕對路徑、私人資訊、危險指令：無。關鍵字掃描只有 2 筆命中，都是 regex 字面裡的 `$`；零寬／bidi 字元 0 筆；新增內容沒有可執行的指令。
2. 改動範圍與備份檔：只有上述 2 個文件檔（20 行新增、9 行刪除）；`tests/`、`src/`、`.github/`、`package.json`、`.claude/` 都沒有變動；`git ls-files` 沒有 `.bak`。
3. 新增契約條文（S-18＝A）：§2.7.2 的辨識格式 `^hunger-(map-log|meals)\.corrupt-\d{8}-\d{6}(-\d+)?\.json$` 和 helper `BACKUP_FILE_RE` 逐字相同，紀錄舊檔的部分和 #24 步驟 1 的 `isMapLogBackup` 相同（AC-15 本來就接受多位數序號）。§2.7.3 (2) 改成引用 §2.7.2，仍然是錨定的完整比對。測試實際的判定不變，沒有放寬任何現在在跑的偵測。序號 `-0`、`-1` 或帶前導 0 的舊檔名歸入 `backups`，屬於測試偵測力的取捨，不是資安問題（App 寫出端由 #24 AC-7、AC-18 約束）。
4. 修訂紀錄：v3.9 改為定稿（Amber 2026-12-29 核准，已隨 PR #54 合併，`24483df`）；v3.10 在標頭和修訂紀錄都標「待 Amber 審核」，沒有把未核准的內容寫成已核准。
5. Issue：本輪沒有修改。#24 的 `updatedAt` 是 `2026-12-28T04:53:01Z`。
6. 放寬或刪除測試：無。Spec 不改 `tests/`。

## 附註（不擋 PR）

- helper `hunger-app.ts:324` 的註解「N 從 2 起算」和 v3.10 §2.7.2「辨識時不檢查序號是否 ≥ 2」字面不一致，程式行為沒有錯；建議 QA 處理 Q-33 時一起改註解。
- followups §7.5 把 Q-33 標成「非阻擋」：依 Amber 2026-12-29 採用的停損線（helper 邊界屬非阻擋），主 agent 已與該裁決對照，不另視為新裁決。
- v3.9「Amber 2026-12-29 核准」來源為 Amber 當日明確回覆「S-18 照推薦選 A，契約 v3.9 核准」。
