# push 前資安檢查：feat/16-edit-meal（selectTab 改用共用版）

- 日期：2026-12-31
- 分支：feat/16-edit-meal
- 檢查範圍：`git diff origin/feat/16-edit-meal..HEAD`（origin = 1a26776，HEAD = 883ee95，1 個 commit）
- 檢查者：hunger-security（唯讀）
- 結論：**通過**

## 範圍確認

- `git diff --stat`：只改了 `tests/acceptance/e2e/edit-meal.spec.ts`，新增 3 行、刪除 7 行，與說明一致。
- `origin/feat/16-edit-meal` 就是 1a26776，也就是 HEAD 的 parent。推上去只會多 883ee95 這一個 commit。
- 共用模組 `tests/acceptance/e2e/support/hunger-app.ts` 跟 `origin/main` 一樣（`git diff --quiet origin/main` 結果相同），這個 commit 沒有動它。

## 內容檢查

- import 清單多了 `selectTab`。本檔原本自己定義的 `selectTab`（點分頁 → `dismissNotEnoughPopup` → 確認看得到「〇〇的餐點」）刪掉了，改成一段註解，說明改用共用版。
- 共用版 `selectTab`（hunger-app.ts:250-255）：先 `dismissPopupIfOpen`，再點分頁，接著 `dismissAnyPopup(page, 500)`（等彈窗逾時後會改看當下 DOM），最後 `expect(page.getByText(`${label}的餐點`, { exact: true })).toBeVisible()`。
  - 原本的最終斷言「看得到〇〇的餐點」還在，寫法也完全一樣。**沒有放寬斷言。**
  - 不論新舊版，彈窗都是「有就關、沒有就略過」，所以關彈窗這件事從來不是斷言。共用版多了一步：點分頁前先關掉已經開著的彈窗。這只讓測試更穩，不會讓本來該失敗的情況變成通過。
- 呼叫點有 103、356、561、655、689、886、925 行，全部都改用 import 進來的 `selectTab`，簽名 `(page, label)` 沒變。
- `dismissNotEnoughPopup` 在 1191 行還有用到，所以不會變成沒用到的函式。
- 這個檔裡找不到 `.skip`、`.only`、`.fixme`、`test.fail`。這次也沒有刪任何 test case。
- 用關鍵字 token、secret、password、api key、ghp_、sk- 搜整個 commit，**沒找到機敏資訊**。

## 實跑

- `rtk lint tests/acceptance/e2e/edit-meal.spec.ts` → `ESLint: No issues found`
- `rtk tsc --noEmit --skipLibCheck --target es2022 --module esnext --moduleResolution bundler --types node tests/acceptance/e2e/edit-meal.spec.ts` → `TypeScript: No errors found`
- 這次沒跑 e2e。這只是測試檔的重構，不影響資安判斷。

## 資安面

這次只動到驗收測試檔，App 的 main、preload、renderer 都沒改，IPC、CSP、導航、檔案寫入、依賴套件、CI workflow 也都沒碰，**沒有新的攻擊面**。

## 不影響結論的備註

- `edit-meal.spec.ts:12` 檔頭註解還寫著「selectTab() 內仍以 dismissNotEnoughPopup() 處理…」。本地 selectTab 刪掉後這句已經過時，只是文件不一致，不擋 push，建議下次動這個檔時一起改。
