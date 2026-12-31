# 資安檢查：followups Q-40 launchApp 彈窗偵測修正（qa/launchapp-popup-wait）

- 日期：2026-12-31
- 範圍：`git diff main...af54505`（父 `85d213a` = main；2 個檔案，+21／-5）：`tests/acceptance/e2e/support/hunger-app.ts`、`docs/specs/2026-12-25-contract-batch-followups.md`（Q-40 加實作摘要一行）
- 方法：security-review（只看 diff 新增的攻擊面）
- 審查者：hunger-security（唯讀；本檔由主 agent 依其報告寫入）
- 結論：**通過**

## 逐項檢查

| 項目 | 結果 | 依據 |
|---|---|---|
| 產品程式碼（src/、preload、main、IPC） | 沒動 | diff 只有 `tests/acceptance/e2e/support/hunger-app.ts` 與 followups 文件 |
| 套件、設定、workflow | 沒動 | 沒有 package*.json、eslint／playwright／tsconfig／electron.vite 設定、.github 的變更 |
| `dismissPopupIfOpen`（新增，未 export） | 只看當下 DOM，不會誤判 | `hunger-app.ts:225-230`：`getByRole('dialog', { name: ANY_POPUP }).count()` 為 0 才 return；有彈窗就按「稍後再說」並 `expect(popup).toBeHidden()` |
| `dismissAnyPopup` 逾時行為 | 沒放寬，反而更嚴格 | `:238-246`：舊版逾時直接 return；新版逾時後改看當下 DOM，彈窗在就關，關不掉會失敗 |
| `selectTab` 點分頁前先關彈窗 | 不會蓋掉彈窗行為測試 | `:251`；驗證彈窗的 `not-enough.spec.ts` 只 import `LABELS／closeApp／launchApp`（`:40`），且一律 `mainScreen: false`（`:55`、`:64`），不經過這兩個 helper |
| 測試／lint 強度 | 沒放寬 | 新增行沒有 eslint-disable、ts-ignore、ts-expect-error、.skip、.only、fixme；斷言沒刪沒改；簽名與契約 §9.4／§9.5 的呼叫參數（300／600／500）不變 |
| 機敏資訊、本機路徑 | 沒有 | 新增行沒有 key、secret、token、password、/home/ 或 Windows 絕對路徑，也沒有寫到 repo 以外的路徑 |
| 程式執行、注入 | 沒有 | 新增行沒有 exec、spawn、eval，也沒有新的 `app.evaluate`／`page.evaluate` |
| 自檢 | 通過 | `npx eslint tests/acceptance/e2e/support/hunger-app.ts`：No issues found；`npx tsc --noEmit -p .`：No errors found |

## 發現

無。

## 備註（非資安，給 QA）

`selectTab` 點分頁前先關彈窗，會讓「呼叫 selectTab 前就有不該出現的不足彈窗」不再因 inert 逾時而失敗。彈窗該不該出現由 `not-enough.spec.ts` 明確驗證，判定為可接受的殘餘風險。
