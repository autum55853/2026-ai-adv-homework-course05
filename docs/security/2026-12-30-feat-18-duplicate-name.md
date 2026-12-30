# 資安檢查：feat/18-duplicate-name push 後補查（2026-12-30）

審查者：hunger-security（唯讀）。範圍：`git diff main...feat/18-duplicate-name`（HEAD bb5c34d，與 origin 相同；merge-base 22ab1fc，9 個 commit：6f7467f → bb5c34d）。只含 QA 測試與文件，沒有產品程式碼。

結論：**通過**。

| 檔案 | 變更 | 結論 |
|---|---|---|
| tests/acceptance/e2e/add-duplicate.spec.ts | 新增（#18 驗收測試，19 個 test） | 通過 |
| tests/acceptance/e2e/add-meal.spec.ts | AC-17 改為進入「修改既有餐點」（8aacaa0，Q-10） | 通過 |
| docs/specs/2026-12-25-contract-batch-followups.md | 勾選 Q-10（bb5c34d） | 通過 |

## 檢查項目
- 憑證與機敏資料：diff 中沒有 token、key、Bearer、URL、本機絕對路徑或 email。
- 檔案操作：add-duplicate.spec.ts:369-372 只讀取 `userDataDir/hunger-meals.json`，沒有寫入或刪除。暫存目錄由共用 helper 以 `mkdtempSync(os.tmpdir())` 建立（support/hunger-app.ts:139），由 `closeApp` 刪除（:194-198）。helper 在本分支沒有改動。需要重開 App 的測試在 finally 裡都會呼叫 closeApp。
- child_process／網路：沒有。`app.evaluate`（:1334）只調整視窗大小。
- ESLint／TS 停用註解、`.only`／`.skip`：沒有。用 stdin 對分支版本跑 eslint `--max-warnings 0`，兩個檔案的 exit 都是 0。
- 依賴：package.json、lock、playwright 設定、.gitignore、support/ 都沒有改動。
- 測試產物：`.gitignore:11-15`（test-results、playwright-report 等）、`:26`（`*.bak-*`）。
- 斷言：add-meal.spec.ts 的測試數不變（11 個）。AC-17 移除「餐點已存在」有契約依據（§1.1、§7.7），新斷言更嚴。

## 加分項
- AC-13（add-duplicate.spec.ts:1226-1313）：renderer 直接呼叫 `updateMealPeriods`，以 4 種方式夾帶名稱或送不合規 id，斷言資料檔不變、沒有殘留暫存檔。這是 IPC 輸入驗證的驗收。
- add-duplicate.spec.ts:1467-1500：名稱 `<i>炸</i>` 以文字節點顯示，對話框內沒有 i/b/u/script 元素。這是 DOM 注入防線的驗收。

## 備註
- 本分支在資安檢查前已先 push（流程應為先資安再 push），本紀錄為補查；結論不影響已推內容。
- tsc／e2e 未由資安實跑：唯讀，不切分支。e2e 受沙盒限制下載不到 Electron 45，需由 CI（windows-latest）或 Windows 實跑驗證。
- add-meal.spec.ts 仍留「餐點已存在」常數與註解，不影響安全，是否清掉由 QA 決定。
