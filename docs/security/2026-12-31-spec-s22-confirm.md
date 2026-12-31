# push 前資安檢查：spec/s22-confirm（S-22 結案）

- 日期：2026-12-31
- 檢查者：hunger-security（security-review，唯讀）
- 分支：`spec/s22-confirm`
- 範圍：`git diff origin/main...HEAD`（merge-base = origin/main = 7de5c74）
- Commit：ef62538 docs(specs): S-22 結案，規則 2 跳窗也算本次開啟已跳過

## 結論：通過

## 檢查項目

| 項目 | 結果 | 證據 |
|---|---|---|
| 只改了指定的兩個檔案 | 符合 | `git diff --stat`：`docs/specs/2026-12-25-contract-batch-followups.md`（+2／−1）、`docs/specs/issues/05-not-enough-guidance.md`（+1），共 2 個檔案 +3／−1；`origin/main..HEAD` 只有 ef62538 這一個 commit |
| 沒有機敏資訊或本機路徑 | 符合 | 在 diff 裡用 grep 找 `/home/`、`/mnt/`、`C:\`、`token`、`secret`、`password`、`opg_`、`ghp_`、`key`，都沒有找到 |
| 引用的 `renderer-use-not-enough-popup.test.ts:80` 存在 | 符合 | `tests/unit/renderer-use-not-enough-popup.test.ts:80` 是 `test('show 跳過的窗也算「這次開啟已跳過窗」：之後第一次切到該時段不再重複跳', …)`，內容是 show('breakfast') → dismiss → arrive('breakfast', 2)，然後斷言 open 為 null |
| 文件敘述與現有程式一致（S-22「不需改程式」） | 符合 | `src/renderer/use-not-enough-popup.ts:23-26`：`show` 會先執行 `popped.current.add(period)` 再開窗；`:30`：`arrive` 只在 `count < 3 && !popped.has(period)` 時才跳窗；`:18` 的註解已寫「不分是規則 1 還是規則 2 跳出的，一律算已跳過」。另外 `:68` 的測試確認 show 本身不受「只跳一次」限制，對應 05 新增那句「『不受只跳一次限制』只指規則 2 本身」 |
| 資安影響 | 無 | 只改了規格文件，沒有改到 Electron 設定、preload、IPC、CSP、CI、electron-builder 或依賴 |

## 發現
無。
