# push 前資安檢查：feat/17-delete-meal（selectTab 改用共用版）

- 日期：2026-12-31
- 分支：feat/17-delete-meal
- 檢查範圍：`git diff origin/feat/17-delete-meal..HEAD`（origin = b53ec05，HEAD = 9835162，1 個 commit）
- 檢查者：hunger-security（唯讀）
- 結論：**通過**

## 範圍確認

- `git diff --stat`：只改了 `tests/acceptance/e2e/delete-meal.spec.ts`，新增 3 行、刪除 7 行，與說明一致。
- `origin/feat/17-delete-meal` 就是 b53ec05，也就是 HEAD 的 parent。推上去只會多 9835162 這一個 commit。
- 共用模組 `tests/acceptance/e2e/support/hunger-app.ts` 跟 `origin/main` 一樣，這個 commit 沒有動它。

## 內容檢查

- import 清單多了 `selectTab`。本檔原本自己定義的 `selectTab`（點分頁 → `dismissNotEnoughPopup` → 確認看得到「〇〇的餐點」）刪掉了，改成一段註解，改法跟 #16 一模一樣。
- 共用版 `selectTab`（hunger-app.ts:250-255）最後一樣會斷言看得到「〇〇的餐點」，寫法完全相同，**沒有放寬斷言**。彈窗在新舊版都是「有就關、沒有就略過」，共用版只多了點分頁前先關掉已開著的彈窗。
- 呼叫點有 98、351、492、602、680、685、1193 行，全部都改用 import 進來的版本，簽名沒變。
- `dismissNotEnoughPopup` 在 672、1056、1122 行還有用到，所以不會變成沒用到的函式。
- 這個檔裡找不到 `.skip`、`.only`、`.fixme`、`test.fail`。這次也沒有刪任何 test case。
- 用關鍵字 token、secret、password、api key、ghp_、sk- 搜整個 commit，**沒找到機敏資訊**。

## 實跑

- `rtk lint tests/acceptance/e2e/delete-meal.spec.ts` → `ESLint: No issues found`
- `rtk tsc --noEmit --skipLibCheck --target es2022 --module esnext --moduleResolution bundler --types node tests/acceptance/e2e/delete-meal.spec.ts` → `TypeScript: No errors found`
- 這次沒跑 e2e。這只是測試檔的重構，不影響資安判斷。

## 資安面

這次只動到驗收測試檔，App 程式、設定、依賴套件、CI workflow 都沒改，**沒有新的攻擊面**。

## 不影響結論的備註

- `delete-meal.spec.ts:11` 檔頭註解還寫著「selectTab() 內仍以 dismissNotEnoughPopup() 處理…」，已經過時，只是文件不一致，不擋 push，建議下次動這個檔時一起改。
