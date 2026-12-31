# 資安檢查：agents 跑 e2e 一律用 xvfb-run（feat/14-spin-guard）

- 日期：2026-12-31
- 範圍：`git show b12e093`，2 個檔案各加 1 行（`.claude/agents/hunger-engineer.md:36`、`.claude/agents/hunger-qa.md:48`）。cbc671b、c7ffdc2 已另外審過
- 方法：security-review（只看 diff 新增的攻擊面）
- 審查者：hunger-security（唯讀；本檔由主 agent 依其報告寫入）
- 結論：**通過**

## 新增內容

兩支 agent 都加同一條規則：跑 e2e／整合測試（Playwright `_electron`）一律用 `env -u WAYLAND_DISPLAY -u DISPLAY xvfb-run -a -s "-screen 0 1600x1000x24" <測試指令>`，不准用 `DISPLAY=:0`，只對這個指令關 sandbox；須在 Windows 實跑的項目由 Amber 自己跑。

## 逐項檢查

| 項目 | 結果 | 依據 |
|---|---|---|
| agent 權限 | 沒變大 | frontmatter 的 `tools`、`disallowedTools`、`skills`、`mcpServers` 皆未改；只是文字規範，未動 settings／permission |
| 關沙盒範圍 | 沒擴大 | 沿用 L-009（`ops/lessons.md:46`）既有的「只對整合測試指令關 sandbox」例外；限定 e2e／整合測試且只對該指令；每次仍經權限關卡。`-u DISPLAY` 使 Electron 只連 xvfb-run 的虛擬顯示器，屬收斂 |
| 機敏資訊、本機路徑 | 沒有 | 對 diff 掃 token、secret、key、password、`/home/`、`/mnt/`、`opg_`、`ghp_`，無符合 |
| 備份檔 | 未進版控 | `*.bak-20261231` 由 `.gitignore:31`（`.claude/agents/*.bak-*`）排除 |

殘餘風險（非本 commit 帶入）：Playwright 在 sandbox 外跑時，測試碼與 App 有完整檔案系統權限；自 L-009 即存在，測試碼在 repo 內並經審查。

## 發現

無。
