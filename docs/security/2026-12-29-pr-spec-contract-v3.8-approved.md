# PR 前資安檢查：docs/spec-contract-v3.8-approved（契約 v3.8 狀態改為定稿）

- 日期：2026-12-29
- 檢查者：hunger-security（唯讀）
- 範圍：`git diff 6d694ca..04e5099`（單一 commit，parent 為 main 6d694ca）：`docs/specs/test-contract.md`、`docs/specs/2026-12-25-contract-batch-followups.md`，共 4 行新增、4 行刪除
- 結論：**通過**（沒有可利用的資安發現，也沒有未修的發現需要放進 `docs/security/private/`）

## 檢查項目

1. 改動範圍：兩個檔案各 2/2 行，沒有其他檔案；工作區乾淨。
2. 內容：4 行都只把 v3.8 狀態從「待 Amber 審核」改成「定稿（Amber 2026-12-29 核准）；已隨 PR #50 合併」（test-contract.md:3、:11；followups:6、:364）。條文、斷言、IPC 驗證與鎖定狀態規則都沒有改動或放寬。
3. 憑證／token／本機絕對路徑／私人資訊：無，grep 掃整份 diff 0 筆。
4. 隱藏字元：新增的行沒有零寬或 bidi 控制字元，也沒有 HTML 註解或 script。
5. 備份檔誤 commit：無。
6. 放寬或刪除測試：無，沒有改到 `tests/`。

## 附註（不擋 PR）

- 「Amber 核准」是否屬實由主 agent 確認；Amber 已於 2026-12-29 在對話中明講核准契約 v3.8。
