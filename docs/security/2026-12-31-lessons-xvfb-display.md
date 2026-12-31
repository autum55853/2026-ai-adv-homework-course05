# push 前資安檢查：docs/lessons-xvfb-display

- 日期：2026-12-31
- 分支：docs/lessons-xvfb-display（commit a816857）
- 範圍：`git diff origin/main...HEAD`
- 檢查者：hunger-security（唯讀；本檔由主 agent 依其報告寫入）
- 結論：**通過**

## 變更內容

`git diff --stat origin/main...HEAD` 顯示只改了 1 個檔：`ops/lessons.md`，2 行新增、2 行刪除。

| 位置 | 原本 | 改成 |
|---|---|---|
| ops/lessons.md:46（L-009 Fix） | `env -u WAYLAND_DISPLAY xvfb-run -a -s "-screen 0 1600x1000x24" npm run test:integration` | `env -u WAYLAND_DISPLAY -u DISPLAY xvfb-run ...`（其餘相同） |
| ops/lessons.md:76（L-015 Fix (2)） | `env -u WAYLAND_DISPLAY xvfb-run -a -s "-screen 0 1600x1000x24" npx playwright test` | `env -u WAYLAND_DISPLAY -u DISPLAY xvfb-run ...`（其餘相同） |

## 檢查項目

1. **只動這兩處**：通過。diff 只有 ops/lessons.md:46 和 :76，各自只多了 `-u DISPLAY`；分支上只有 a816857 一個 commit。
2. **關沙盒範圍沒有擴大**：通過。兩行原本的「只對這個指令關 sandbox」限定句都保留。`-u DISPLAY` 讓 Electron 只能連 xvfb-run 的虛擬顯示，不會連到 WSLg 的 `:0`，屬收斂。
3. **沒有機敏資訊**：通過。新增內容只有 `-u DISPLAY`。
4. **與其他文件一致**：通過。`.claude/agents/hunger-qa.md:48`、`.claude/agents/hunger-engineer.md:36` 已是 `env -u WAYLAND_DISPLAY -u DISPLAY xvfb-run ...`。
5. **備份檔沒有進版控**：通過。`ops/lessons.md.bak-20261231` 由 `.gitignore:26`（`*.bak-*`）排除。

## 發現

無。

## 備註

- `docs/specs/2026-12-25-contract-batch-followups.md:562` 為過去執行紀錄，不改。
- 純文件修改，未跑 lint 與測試。
