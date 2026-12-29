# PR 前資安檢查：chore/qa-handoff-to-spec（followups §5.4 交 Spec 待辦）

- 日期：2026-12-29
- 檢查者：hunger-security（唯讀）
- 範圍：`git diff origin/main...chore/qa-handoff-to-spec`，commit `77df7c8`；只改 `docs/specs/2026-12-25-contract-batch-followups.md`（新增 §5.4，+29 行）
- 結論：**通過**（沒有可利用的資安發現，也沒有未修的發現需要放進 `docs/security/private/`）
- 備註：本次資安檢查在 push 之後才補做（主 agent 順序有誤，已記 memory：資安要在請 Amber push 之前完成）；diff 範圍僅文件，檢查結果無影響。

## 檢查項目

1. 憑證／token／本機絕對路徑／私人資訊：無。grep 掃新增內容（路徑、token 前綴、email、bearer 等樣式）0 筆；只有 SHA、分支名稱、Issue／PR 編號、repo 相對路徑；Notion 只寫頁面名稱，沒有 URL 或 id。
2. 未修資安發現外洩：無。S-11 提到的「資安觀察 A」已公開在 `docs/security/2026-12-28-pr-spec-decisions-p01-p10.md`（不擋 PR 的措辭觀察），這次沒有新增攻擊細節。
3. 放寬或刪除測試：無。§5.4 寫明 Spec 不改 `tests/`、不改 #21 的 `onboarding.spec.ts`；S-31b 寫明保留現有斷言。

## 附註

- S-31b 的草稿路徑 `docs/specs/issues/17-onboarding-form-close-focus.md` 確實是 #37 的草稿（與 v3.7 資安紀錄一致）。
- 比對方式遵守 L-002（`cmp`／`git diff --no-index`）。
