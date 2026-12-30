# 資安檢查：spec/12-backfill-1-2-4（#12 合併後回填，契約 v3.11）

- 日期：2026-12-30
- 結論：**通過**，沒有發現，也沒有未修項目
- 範圍：`22ab1fc..6efc3e2`，三個 commit，只動 `docs/specs/test-contract.md` 與 `docs/specs/2026-12-25-contract-batch-followups.md`

| commit | 內容 | 檢查 |
|---|---|---|
| `9293a5d` | 契約升 v3.11（§6.2.7 水平捲軸量測範圍）、followups 第 9 節 | hunger-security 通過 |
| `d55ac16` | 回填 Amber 裁決 S-19（5 點照現況）、S-20（只做 #12、#13）、S-21（不收緊，已知限制） | hunger-security 通過（增量 12+／13−） |
| `6efc3e2` | v3.11 標頭改定稿（Amber 2026-12-30 核准） | 主 agent 核對增量：只改狀態字樣（`test-contract.md:3`、`:14`、followups `:7`、`:606`、`:626`、`:631`、`:632`），§6.2.7 正文未動，隱藏字元掃描 0 筆 |

## 檢查結果（前兩個 commit，hunger-security）

- 隱藏字元：掃 U+200B–200F、U+202A–202E、U+2060–2069、U+FEFF 無命中；Python `unicodedata` 逐字檢查 Cf／Co／Cs／Cc 為 0 個；followups §9.4 提到零寬／bidi 字元都寫成 code point 文字
- 機密：無 token、key、email、家目錄絕對路徑
- 引用查證：`test-contract.md:239-243`、followups `:604-678`、`add-meal.spec.ts:797-812`／`:919-920`、`src/main/meals-file.ts:32-39`／`:47`、`src/shared/meals.ts:29-33`／`:44`／`:84-90`、`meal-name.test.ts:44-45`、本目錄 `2026-12-30-pr-12-add-meal.md:50`，以及 feat/13、14、20、27 分支的 SHA 與 `spin.spec.ts:328`／`:944`、`not-enough.spec.ts:254`／`:827`、`result-lifecycle.spec.ts:560`／`:1223`，皆與 repo 相符
- 斷言：§6.2.7 只決定水平捲軸量哪裡，不涉及 IPC 驗證、路徑、CSP、導航或 preload；#13 AC-13 改量轉盤與結果區，判定仍有明確門檻，文件層級檢查留在 #27 AC-3、AC-10 與 #28 AC-2；#12 AC-19 現有測試已符合
- 既有條文：除版本標頭外沒有改寫

## 殘餘風險（不阻擋）

名稱允許零寬／bidi 字元：Amber 2026-12-30 裁決（S-21）不收緊，記為已知限制。單機、單人使用，無跨使用者攻擊面；Launch 前 QA 若實測發現影響使用，再另案提出。
