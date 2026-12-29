# PR 前資安檢查：docs/spec-contract-v3.8（契約 v3.8、§5.4 交 Spec 待辦、#22/#25/#26/#37 同步）

- 日期：2026-12-29
- 檢查者：hunger-security（唯讀）
- 範圍：`git diff 18ea2e0..7be2bde`（檢查時的 commit；之後只改 commit message 署名，內容不變，現為 `e908c9b`）：`docs/specs/test-contract.md`（v3.8）、`docs/specs/2026-12-25-contract-batch-followups.md`、`docs/specs/issues/17-onboarding-form-close-focus.md`、`ops/lessons.md`；另比對線上 Issue #22、#25、#26、#37 內文與改前備份
- 結論：**通過**（沒有可利用的資安發現，也沒有未修的發現需要放進 `docs/security/private/`）

## 檢查項目

1. 憑證／token／本機絕對路徑／私人資訊：無。grep 掃 commit 全文 0 筆；Issue 備份位置只寫「本機暫存目錄」。
2. 備份檔誤 commit：無。commit 只有 4 個文件檔；`git ls-files` 沒有 `.bak`。
3. 線上 Issue 內文：與改前備份逐行比對。#22 只改規則段主詞（renderer 與 main 都，引用 §3.3.4）與 AC-13 刪「（QA 待辦）」；#25 AC-4、#26 AC-5 只補 `locked` 最優先（§3.1.2）；#37 補「轉盤！可按」於 AC-3 與錯誤表，另改契約版號 v3.8 與 DoD 核准註記（commit 與 followups §6.2 有記載）。四份都沒有零寬／bidi 字元、HTML 註解或 script。
4. 新增契約條文：§2.7.3 收緊斷言；§3.3.4 補資安觀察 A，重讀不是 `ok` 時 main 同步鎖定，沒有新增解鎖路徑；§4.4.2 不涉及安全用途，沒有新增鉤子或環境變數；§7.3 僅 UI 定位。沒有放寬 IPC 驗證或鎖定狀態。
5. 放寬或刪除測試：無。Q-32 是收緊斷言；Spec 不改 `tests/`。

## 附註（不擋 PR）

- §3.3.4 沒寫「main 已鎖定時，`getInitialState()` 重讀得到 `ok` 能不能解鎖」。讀到的內容一樣要先過 schema 驗證，風險和 `retryLoad()` 相同，不算弱化；若要寫死，可補「只有復原類方法能離開讀取失敗狀態」。
- rtk 會改寫 `gh`，在 repo 以外目錄執行時輸出為空，比對會誤判成整份都改了；比對 Issue 內文要在 repo 目錄內 pipe 給 `/usr/bin/diff` 或 `cmp`。
