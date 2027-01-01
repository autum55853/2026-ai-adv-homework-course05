# push 前資安檢查：docs/l020-followups-16-17-21

- 日期：2026-12-31
- 分支：docs/l020-followups-16-17-21（審查時 HEAD 3f75d1e）
- 範圍：`git diff main..HEAD`（merge-base = main = 0bcbfcf）
- 檢查者：hunger-security（唯讀；本檔由主 agent 依其報告寫入）
- 結論：**通過**

## 變更內容

分支上有 2 個 commit，改了 2 個檔，新增 40 行、刪除 1 行：

| Commit | 檔案 | 內容 |
|---|---|---|
| 3d3ed90 | ops/lessons.md（+5） | 新增 L-020：#16、#17 驗收測試有 3 類缺陷，退回 QA |
| 3f75d1e | docs/specs/2026-12-25-contract-batch-followups.md（+35 −1） | 勾選 §9.2 的「Issue 需同步的文字」並附查證；新增 §11 Q-38、Q-39、S-23～S-25，以及 Engineer 自行決定點 |

審查後主 agent 另做一處修正（與本紀錄同一 commit）：L-020 的 helper 路徑由 `tests/acceptance/support/hunger-app.ts:134` 改為實際路徑 `tests/acceptance/e2e/support/hunger-app.ts:134`（審查備註指出），僅改路徑字串，不影響資安結論。

## 檢查項目

1. **沒有機敏資訊**：通過。對新增行用 regex 掃 Email、本機絕對路徑、token、secret、password、api key、常見憑證前綴、私鑰標頭、`.bak`、`.env`，沒有命中。新增內容只有 repo 內相對路徑、spec 行號、commit SHA、Issue 編號、契約章節。commit 作者為 GitHub noreply 位址。
2. **沒有未修漏洞的攻擊步驟**：通過。
   - S-25（沒有呼叫 `app.requestSingleInstanceLock()`，同時開兩個實例會互相覆蓋寫入）：`git grep requestSingleInstanceLock main -- src` 確認 main 上確實沒有。屬使用者自己同時開兩個 App 造成的資料一致性問題，不跨信任邊界，無額外攻擊面。條目只寫現象與「待 Spec 提案、Amber 決定」，描述層級可公開。
   - Q-38、Q-39、L-020 為測試 helper 使用錯誤與 Xvfb 環境限制，不是 App 漏洞。
   - S-23、S-24 為行為契約明文化，不是漏洞說明。
3. **不該進版控的檔案沒進版控**：通過。diff 只有上述 2 檔；tree 內無 `.bak`、`.env`、`private/`；本輪 `.bak-20261231` 備份由 `.gitignore`（`*.bak-*`）排除。
4. **格式**：通過。`git diff --check main..HEAD` 無輸出。

## 發現

無。
