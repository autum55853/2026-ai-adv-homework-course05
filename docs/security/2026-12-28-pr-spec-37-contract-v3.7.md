# 資安檢查：docs/spec-37-contract-v3.7（cfdb669）相對 origin/main

- 日期：2026-12-28
- 檢查者：hunger-security（唯讀）
- 結論：**通過**。沒有可利用的漏洞，沒有放寬既有資安約束，沒有新增暴露面；三份線上 Issue 沒有洩漏 token、本機路徑或個資。

## 範圍

- `git diff origin/main...docs/spec-37-contract-v3.7`：3 個檔、+86／−43
  - `docs/specs/test-contract.md`（v3.6 → v3.7）
  - `docs/specs/issues/17-onboarding-form-close-focus.md`（#37 本地草稿）
  - `docs/specs/2026-12-25-contract-batch-followups.md`
- 線上 Issue #37、#16、#17：目前內文，加上 GraphQL `userContentEdits` 前後兩版逐行比對

## 證據

### 1. 契約 v3.7 沒碰資安條文

- diff 只改四處：標頭版本列與 v3.7 修訂紀錄（`test-contract.md:1`、`:7`）、§7.6 末句（`:286`）、§7.10 標題與新增一條（`:310`、`:317`）、§10 的 #16、#17、#37 列（`:401-402`、`:414`）。
- 以下條文不在 diff 內：§2.3 `hunger-settings.json`（`:69`）、§2.4.2 SEC-D #5（`:91`）、§3.1.x 的 `locked`／SEC-C 副作用限制（`:119`）、§5.10 stdout／stderr 不得含名稱或網址（`:199`）、§5.11 IPC。
- §7.10 新增的一條只規定 DOM 焦點去向（清單標題「新增餐點」），沒有新增 IPC、preload API、測試鉤子、環境變數或檔案寫入。同節既有 S-2「重新定位不觸發 IPC、不寫 `hunger-settings.json`」（`:316`）仍有效。
- 焦點規則不影響 `textContent`／不用 `innerHTML` 約束：焦點目標是固定字串按鈕，沒有使用者輸入流進 DOM。#16 的 SEC-D #9、#17 的 SEC-A #3 仍在。

### 2. 線上 Issue 實際改動

- #16：只有第 26 行標頭補 `§7.6`；資安約束行未變。
- #17：第 26 行標頭補 `§7.6`，第 28 行刪過時括號句改為「（契約 §7.8）」；SEC-A／SEC-C 約束未變。
- #37：改標題、狀態、適用範圍（D2）、AC-4、測試檔改新檔（D3）、估點、平台驗證、DoD；無資安相關文字。AC-4 的種子 `onboarding: 'show'`、`meals: []` 是 v3.6 已定案的 §9.2 測試啟動參數，不是新暴露面。
- 線上 #37 內文與本地草稿只差檔尾換行。
- 三份 Issue 掃描 `/home/`、`/tmp/`、`C:\`、`AppData`、`ghp_`／`gho_`／`github_pat`／`opg_`、token、secret、password、email 樣式：0 筆命中。

### 3. followups 文件

新增部分為勾選紀錄、commit SHA、PR #46 helper 說明與第 5 節裁決表，描述的是已合併且已通過資安檢查的測試變更，沒有放寬約束。

## 觀察（不擋 PR）

- `followups.md:5` 引用 `docs/security/2026-12-28-qa-q24-q30.md`，該檔當時不在本分支也不在 origin/main。處理：主 agent 把該檔從 `docs/lessons-rtk-diff` 帶進本分支（內容未改，原已通過資安檢查）。

## 自檢指令

- `git diff --stat origin/main...docs/spec-37-contract-v3.7`：3 files，+86／−43
- `gh issue view 37/16/17 --json ...`、`gh api graphql userContentEdits` 前後版比對
- 新增行 grep 敏感樣式：僅命中既有 helper 名稱，非問題
- 檢查過程未修改任何檔案
