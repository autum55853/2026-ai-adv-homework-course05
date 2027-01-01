# 資安檢查：feat/37-onboarding-form-focus（#37 實作，583989b）

- 日期：2027-01-01
- 結論：**通過**，沒有發現，也沒有未修項目
- 審查者：hunger-security（唯讀；本檔由主 agent 依其報告寫入）
- 範圍：`git diff 58f17f9 583989b`（58f17f9 = origin/main），共 7 個 commit；本次新增審查的是實作 `583989b` 與 merge `eefd7c1`，QA 的 commit 沿用 `102c337` 的紀錄
- 方法：security-review（push 前檢查）

| 項目 | 結果 | 依據 |
|---|---|---|
| 改了哪些檔 | 5 個檔 | `git diff --numstat 58f17f9 583989b`：`src/renderer/App.tsx` +19/-7、`tests/unit/renderer-app-onboarding.test.ts` +173/-1、`tests/acceptance/e2e/onboarding-form-focus.spec.ts` +370、`ops/lessons.md` +10、`docs/security/2026-12-28-pr-feat-37-onboarding-form-focus.md` +22 |
| 實作的攻擊面 | 沒有增加 | 只改 renderer 焦點管理：`refocusList` ref（App.tsx:91）、effect（:127-131）只呼叫 `listAddRef.current.focus()`，不足彈窗開著時不動焦點；`openAdd` 參數是字面值聯集型別（:223-227），呼叫處 :250、:357、:365、:395 都是寫死的字面值。沒有動到 preload、main、IPC、webPreferences、CSP、導航或 shell；沒有 dangerouslySetInnerHTML、innerHTML、eval |
| 測試有沒有被放寬 | 沒有 | 單元測試唯一一行刪除是 import 多加 `type`；沒有 skip、only、todo，也沒有刪除斷言 |
| merge `eefd7c1` 的衝突解法 | 正常 | `git show --cc eefd7c1` 只有 `ops/lessons.md` 有衝突；保留分支上的 L-003、L-004，再接 main 的 L-005 到 L-026。相對 origin/main 只多 10 行，沒有刪除，也沒有夾帶其他內容 |
| QA 的 commit 有沒有變動 | 沒有 | `onboarding-form-focus.spec.ts` 在 3c39d93、6936caa、583989b 的 blob 都是 `9caf3439ac57`；`102c337` 之後的 5c34897、6936caa 只改 lessons（L-003 補核准註記、新增 L-004），沒有敏感資訊。L-003 補的註記讓 102c337 紀錄的觀察項結案 |
| token、secret、本機路徑、個資 | 沒有 | 用 URL、ghp_、gho_、github_pat_、opg_、sk-、/home/、/tmp/、email 樣式搜新增內容，沒有結果 |
| 備份檔與 node_modules 有沒有混進來 | 沒有 | `git ls-tree -r 583989b` 裡沒有 `.bak`，也沒有 `node_modules` |
| commit 作者與 committer 的信箱 | 都是 noreply | 7 個 commit 都一樣 |

## 備註（不阻擋）

- worktree 的 `node_modules` 是指向主 repo 的符號連結，`.gitignore:2` 的 `node_modules/` 有結尾斜線，不比對符號連結（`git check-ignore` exit 1），`git status` 顯示 `?? node_modules`。用 `git add -A` 會把含本機絕對路徑的連結帶進公開 repo。建議把 `.gitignore:2` 改成 `node_modules`，或另加 `/node_modules`（L-017(2) 同一個坑，待 Amber 決定）。
- 審查者唯讀，沒有跑 lint、unit、build、integration。
