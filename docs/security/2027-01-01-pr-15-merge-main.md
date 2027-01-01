# 資安檢查：feat/15-sector-overflow 合併 main（4fdacac）

- 日期：2027-01-01
- 結論：**通過**，沒有發現，也沒有未修項目
- 審查者：hunger-security（唯讀；本檔由主 agent 依其報告寫入）
- 範圍：merge commit `4fdacac`。parent `ea2614a` 是本分支已 push 的 #15（含 L-026 測試修正），`5ce237c` 是 origin/main（含 PR #79 #18 重名提示），merge-base 是 `f9d7a6a`。用 `git diff ea2614a 4fdacac` 與 `git diff 5ce237c 4fdacac` 交叉比對，再用 `git show --remerge-diff 4fdacac` 找出解衝突時新寫的行
- 方法：security-review（只看合併解衝突後和兩個 parent 都不同的內容；兩邊各自帶進來的內容已分別審過：#18 見 `2027-01-01-pr-18-duplicate-name.md`，#15 見 `2027-01-01-pr-15-l026-rownames.md` 與先前紀錄）

| 項目 | 結果 | 依據 |
|---|---|---|
| 和兩個 parent 都不同的檔案 | 5 個，都在 `src/renderer/` 和 `tests/unit/` | `App.tsx`、`MealListPanel.tsx`、`styles.css`、`tests/unit/renderer-app.test.ts`、`tests/unit/renderer-meal-list-panel.test.ts`。remerge-diff 顯示手動解衝突的只有 `MealListPanel.tsx`、`styles.css`、`renderer-meal-list-panel.test.ts`；`App.tsx` 與 `renderer-app.test.ts` 是 git 自動合併，內容是兩邊的聯集 |
| App.tsx 自動合併 | 只是兩邊各自的 prop 合在一起 | 和 `5ce237c` 比只多 #15 的 `key={wheelKey}`（:328）與 `resultId=`（:369）；#18 的 `highlightedId={highlightId}`（:362）保留。沒有新增 IPC 呼叫，也沒有新增 `window.hunger` 用法 |
| 使用者輸入的餐點名稱怎麼渲染 | 只用文字節點和 React 屬性繫結 | `MealListPanel.tsx:143` `{meal.name}` 放在 `<span className="meal-name">` 的文字節點；:160、:170 的 `aria-label` 是樣板字串屬性繫結，React 會跳脫。兩個標籤（:144「本次結果」、:145「你剛才輸入的」）都是固定字串 |
| XSS／危險 API | 無 | 在 `4fdacac` 的 `src/` 搜尋 `dangerouslySetInnerHTML`、`innerHTML`、`outerHTML`、`insertAdjacentHTML`、`eval(`、`new Function`、`document.write`，只命中 `DeleteMealDialog.tsx:21` 與 `MealListPanel.tsx:74` 兩行「不使用 innerHTML」的註解 |
| scrollIntoView／DOM 查詢注入面 | 無 | `MealListPanel.tsx:98` `body.querySelector('li.meal-row-result')` 是固定選擇器字面值，不拼接餐點 id 或名稱（原本是 `li[aria-current="true"]`，合併後高亮列也有 aria-current，所以改查 class，屬功能修正）；:104 `highlightRef.current?.scrollIntoView({ block: 'nearest' })` 透過 React ref 取得元素，不查 DOM；:38 `querySelectorAll('li')` 也是固定字面值。`resultId`、`highlightedId` 只拿來和 `meal.id` 做嚴格相等比對（:132-133），不進選擇器、屬性名稱或 URL |
| className 組合 | 只有固定字串 | `['meal-row', isResult && 'meal-row-result', highlighted && 'meal-row-highlight'].filter(Boolean).join(' ')`，沒有使用者資料 |
| CSS | 無外部資源 | `styles.css` 合併後的改動（:851-858 `.meal-row-highlight` 改成 `border-color`／`background`、`.meal-row-highlight .meal-name-line { flex-wrap: wrap }`；刪掉 #18 重複定義的 `.meal-name-line`）沒有 `url(`、`@import`、`content:`、`expression` |
| 新增依賴／IPC／設定 | 合併時沒有新寫 | `package.json`、`package-lock.json`、`.github` 和兩個 parent 都相同。`src/main`、`src/preload`、`src/shared/hunger-api.ts`、`src/shared/meal-service.ts` 和 `5ce237c` 相同，也就是 #18 已審過的版本。`src/shared/wheel-label.ts`、`vitest.config.mts`（`setupFiles` 一行）和 `ea2614a` 相同，也就是 #15 已審過的版本 |
| 驗收測試 | 沒被修改 | `tests/acceptance/` 每個檔案的 blob 都和其中一個 parent 完全相同（逐檔用 `git rev-parse` 比對，沒有不同的檔；主 agent 另行獨立比對，結果相同） |
| 單元測試有沒有被跳過或放寬 | 無 | `tests/unit` 搜尋 `.skip`、`.only`、`.todo`、`.fixme` 都是 0 筆。合併時新增的行也搜尋了 `istanbul`、`c8 ignore`、`v8 ignore`、`eslint-disable`、`ts-ignore`、`ts-expect-error`、`ts-nocheck`，同樣 0 筆 |
| 單元測試有沒有在合併時被丟掉 | 沒有 | `renderer-meal-list-panel.test.ts`：合併後 30 個測試，是兩邊聯集 28 個全數保留，再加 2 個新的（「結果列與高亮列是不同列時…」「同一列既是結果又是高亮…」），新測試斷言兩種標籤並存、自動捲到結果列。`renderer-app.test.ts`：合併後 56 個，比兩邊聯集 58 個少 2 個，逐一追到 merge-base `f9d7a6a`：「13 個以上餐點：圓盤照畫、不寫名稱…」是 #15 那邊改寫掉的（`ea2614a` 已沒有），「同名的新增在表單內就被擋下…」是 #18 那邊改寫掉的（`5ce237c` 已沒有，見 pr-18 紀錄 `renderer-app.test.ts:302`）。兩個都不是合併時刪的 |
| node_modules symlink、備份檔 | 沒有進 commit | `git ls-tree -r --name-only 4fdacac` 沒有 `node_modules` 或 `.bak`；worktree 上只有未追蹤的 `?? node_modules` |
| 機密、個資 | 無 | 合併時新增的行沒有 token、secret 或本機路徑（唯一命中的是 `meal-service.test.ts` 既有的假錯誤字串 `EPERM: C:\\secret\\path`，屬 #18 已審過的測試，用來斷言錯誤內容不外洩）；commit 作者與 committer 都是 noreply 信箱 |

## 備註（不阻擋）

- `MealListPanel.tsx:98` 的 `as HTMLElement` 在找不到結果列時會傳 null 給 `revealRow`。不過 `resultId` 來自 `inPeriod[current.index].id`（`App.tsx:369`），一定在目前的清單裡，而且就算發生，最多也只是畫面例外，沒有資安影響。
- 審查者唯讀，沒有跑 lint、單元測試、build、integration；以 Engineer 在 `4fdacac` 的實跑結果為準（lint 通過、build 通過、unit 720/720 覆蓋率 100%、integration 117/122，5 個失敗皆為 Q-39 窄版 Xvfb 限制）。
