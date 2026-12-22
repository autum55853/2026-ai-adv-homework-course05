# 資安檢查：`spec/issues`

- 日期：2026-12-22
- 審查者：hunger-security（PR 前檢查模式）
- 範圍：分支 `spec/issues` 對 `main` 的 `docs/specs/` 變更：
  - `docs/specs/2026-12-21-spec-decisions.md`（裁決紀錄 A–D 區）
  - `docs/specs/issues/README.md`（草稿 v4）
  - Issue 草稿 19 張：01–13、14a、14b、15a、15b、16a、16b（原 14、15、16 已拆張刪除）
  - `*.bak-*` 已確認被 `.gitignore:25` 排除
- 對照的報告：2026-12-16（SEC-A）、2026-12-18 UI/UX（SEC-B）、2026-12-18 PRD v0.7（SEC-C）、2026-12-21 PRD v0.8（SEC-D）、2026-12-21 UI/UX v0.8（SEC-E）、2026-12-22 PRD v0.8.1

## 結論：通過

文件沒有 token、email 或本機絕對路徑外洩。Issue 規格沒有可利用的資安缺口。README §6 說 SEC-A～E 共 36 條中有 35 條已落地，抽查屬實；SEC-A #7（安裝檔只由 Actions 產生並附 SHA256）交給 Launch 階段，理由合理。14、15、16 拆成兩張後，合併單張時也沒有出現資安空窗。下列 4 項建議已全部修正（見「修正狀態」）。

## 檢查結果

| 項目 | 結果 |
|---|---|
| token（含 `opg_`、`ghp_`、`gho_`、`github_pat_`、`sk-`）、API key、密碼 | 無 |
| email、電話、GitHub 帳號名 | 無。commit 作者用的是 GitHub noreply email |
| 本機絕對路徑 | 無。`README.md:5` 的 `~/.claude/...` 是波浪號路徑，`main` 上已有先例；`%APPDATA%` 是通用寫法 |
| 對外網址 | 原有 1 筆 claude.ai 審核頁網址（`2026-12-21-spec-decisions.md:3`），已修正，見建議 1 |
| `docs/security/private/` 內容 | 沒有引用 |
| 備份檔 | 都被 `.gitignore:25` 排除 |
| SEC-A #1、#2（`openExternal`） | 13：固定前綴加 `encodeURIComponent`，IPC 只收 id 和時段，開啟前驗 `https:` 和 `www.google.com`（AC-1、AC-2、AC-10） |
| SEC-A #3、SEC-D #9、SEC-E #3（名稱渲染） | 01 全域規則＋強制 lint（AC-10）；06 AC-9 用含 HTML 的名稱驗證 |
| SEC-A #4（視窗基線） | 01 AC-3、AC-4、AC-5；16a 禁止自訂標題列 |
| SEC-A #5、SEC-C #3（儲存與原子寫入） | 03、10、12、14a |
| SEC-A #6（紀錄不進 log） | 14a 規則＋AC-16（e2e 收集 main stdout／stderr） |
| SEC-B #1–#4 | 01 AC-5（沒有 http／https 請求）；15a；12 AC-6 |
| SEC-C #1、#9 | 14b AC-6、AC-7；15a AC-6、AC-10 |
| SEC-C #2（錯誤畫面期間禁止寫入） | 03；12；14a；14b；15a AC-4、AC-10；15b AC-5 |
| SEC-C #4、#5 | 13 AC-7；10 AC-5；14a |
| SEC-C #6、SEC-D #8 | 03 AC-13、AC-15、AC-16；07、09 沿用。依裁決 D1，大小寫只折疊 A–Z，沒有資安影響 |
| SEC-D #1–#4 | 14b 步驟 1–5、暫停旗標，AC-2、AC-3、AC-4、AC-6 |
| SEC-D #5 | 14a AC-4、AC-13 |
| SEC-D #6、#7，SEC-E #2 | 03 AC-18、12 AC-9、15a AC-8、15b AC-2–AC-4 |
| SEC-D #10、SEC-E #5 | 09 AC-13 |
| SEC-E #1 | 15a；15b |
| SEC-E #4 | 14b AC-3、AC-5 |
| SEC-E #6 | 13 AC-12、AC-13 |
| v0.8.1 三點 | 16a；01 |
| 測試用故障注入 `HUNGER_TEST_FAULTS`（裁決 D3） | 01、14b：由 `src/shared/` 純函式 `testOverrides(isPackaged, env)` 判斷，打包後忽略；01 AC-9 單元測試；01、14b 的 DoD 有資安複查 |
| IPC 介面 | 各 Issue 都列出最小參數。`ipcRenderer` 和通用 `invoke` 不暴露。路徑和檔名一律由 main 決定 |
| CI | 01：`pull_request` 觸發（不是 `pull_request_target`），`permissions: contents: read`，不寫憑證 |

## 拆張的空窗檢查

| 拆張 | 只合併前一張時 | 結果 |
|---|---|---|
| 14a／14b | 14a 規定每次寫入前重讀，讀不到或不合法就不覆蓋（AC-14、AC-15），損毀檔不會被覆寫。這段期間沒有刪除或改名，不需要暫停旗標 | 沒有空窗 |
| 14b／15a | 14b 規定餐點庫讀取失敗時不處理紀錄檔，讀取失敗狀態由 03 定義。不碰餐點庫舊檔由 14b AC-2、AC-6 驗證 | 沒有空窗 |
| 15a／15b | 「`ENOENT` 加上引導已完成」的判斷和禁止寫入在 12（AC-7），不會用空白餐點庫開啟 | 沒有空窗 |
| 16a／16b | 視窗基線在 01；16b 只負責淺色外觀、離線和窄版驗收 | 沒有空窗 |

## 建議（非退回理由）

1. **claude.ai 審核頁網址**（`docs/specs/2026-12-21-spec-decisions.md:3`）：比照 2026-12-21 UI/UX v0.8 報告「建議 1」改成文字說明，並在第一次 push 前從分支歷史拿掉。
2. **故障注入「打包後不生效」缺可驗證的 AC**：把判斷抽成 `src/shared/` 純函式 `testOverrides(isPackaged, env)`；加 unit AC（`isPackaged=true` 時不覆寫 userData、faults 為空；未知值一律忽略）；Launch 前在打包版抽驗改成必做。殘餘風險：環境變數屬於可信輸入，就算判斷寫錯，影響也只是紀錄暫停寫入或 userData 改到別的目錄，不會遺失資料。
3. **重新開始時改名失敗的處理**（15a）：改名失敗就停止，不建立空白餐點庫、不重設引導，留在讀取失敗畫面、只顯示固定文字；補 AC 驗證原檔 hash 不變、沒有新增檔案。與 SEC-D #2 對紀錄檔的「失敗就停止」一致。
4. **名稱渲染與紀錄不進 log 的可驗證性**：lint 規則改成必須啟用，並加「lint 會擋下示範用的 `innerHTML`」的 AC；14a 加 e2e 確認 main 輸出沒有餐點名稱。

## 修正狀態（2026-12-22，Amber 核准全部修正）

| # | 狀態 | 修正位置 |
|---|---|---|
| 1 | 已修正 | `2026-12-21-spec-decisions.md:3` 改為文字說明；分支 commit 於 push 前以 `git reset --soft main` 重整，網址不留在歷史 |
| 2 | 已修正 | `01-project-skeleton-ci.md` 規則、純函式表、AC-9；`14b-map-log-backup-rotation.md` 改用 `testOverrides`；README §5 打包版抽驗改為 Launch 前必做 |
| 3 | 已修正 | `15a-load-error-reset.md` 規則、邊界表、AC-10、DoD 資安清單 |
| 4 | 已修正 | `01-project-skeleton-ci.md` 強制 lint、AC-10；`14a-map-open-log.md` AC-16；README §6 對照表更新 |

修正後複驗：validate 19/19 通過；`docs/specs/` 正式檔案（排除 `*.bak-*`）搜尋 `claude.ai`、email、`opg_`、本機絕對路徑皆 0 筆。

## 給 Engineer 階段的資安備註

- 01、14b 的 PR 要複查 `HUNGER_TEST_FAULTS`、`HUNGER_TEST_USER_DATA_DIR`：只能透過 `testOverrides(app.isPackaged, …)` 判斷，不能有其他路徑繞過。
- 15a 的 PR 要確認：重新開始時改名失敗，不會寫入空白餐點庫。

## 其他

- 執行方式：PR 前檢查由審查者自己做假陽性過濾（沒有子 agent）。
- 報告由主 agent 依 hunger-security 的回報寫入（hunger-security 是唯讀角色）。
