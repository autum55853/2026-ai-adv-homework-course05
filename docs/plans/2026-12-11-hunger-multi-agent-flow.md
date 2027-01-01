# Hunger 多 Agent 開發流程計畫

> 建立：2026-12-11　狀態：**已核准（2026-12-11）**：第 3 節 skills 全部核准；7 份 agent 定義檔於 2026-12-14 核准並放入 `.claude/agents/`；2026-12-22 加入「QA 驗收測試先行」（第 2、3、7 節，hunger-qa／hunger-engineer 同步修改）
> 決策來源：memory `hunger-project-decisions`、專案 `CLAUDE.md`

## 1. 目標與驗收

- 產品：Hunger（現在吃什麼），Windows 11 Electron 桌面 App，資料只存本機。用轉盤決定早餐／午餐／晚餐／宵夜吃什麼，**每個時段至少要有 3 個餐點才能轉，不足時引導使用者先新增**。
- 完成定義：Amber 在 Windows 11 下載安裝檔，安裝後可以完整使用；README 和 CLAUDE.md 也已更新完成，README 附截圖。

## 2. 流程總覽

```mermaid
graph LR
  PM[① PM] -->|Amber 審核| UX[② UI/UX]
  UX -->|Amber 審核| SC[③ Spec Creator]
  SC -->|Amber 審核後開 Issue| QAP[⑤ QA 驗收測試先行]
  QAP -->|qa-ready／Amber 審核後加 ready| EN[④ Engineer]
  EN -->|PR 前| SEC[⑥ 資安檢查]
  SEC -->|無問題才開 PR／Amber 合併| QA[⑤ QA]
  QA -->|Amber 審核| LC[主 agent 完整性檢查]
  LC -->|Amber 審核| LA[⑦ Launcher]
  QA -.退回.-> EN
  SEC -.退回.-> EN
```

> 資安檢查放在每張 Issue 開 PR 前，所以實際順序是 QA 驗收測試先行 → Engineer → 資安 → PR → QA。QA 驗的是已經合併的整體功能。
>
> **QA 驗收測試先行**（Amber 2026-12-21 裁決 Q2、N4、N5；2026-12-22 寫入本計畫）：每張 Issue 開工前，QA 開 feature branch（`feat/<編號>-<簡述>`），依 Issue「驗收測試」寫 `tests/acceptance/` 並 commit，在 Issue 留言寫分支名、加 `qa-ready`；Amber 審核後主 agent 加 `ready`。Engineer 在同一分支實作、不可改 `tests/acceptance/`，QA 測試與實作同一個 PR 合併。合併後的 QA 關卡保留不變。詳見 `docs/specs/issues/README.md` §4。

## 3. 各角色：交付物與可用 skills

**Skills 這一欄需要 Amber 核准。** 標「建議」的是 Amber 還沒指定、由我提出的。

| # | 角色 | 交付物（Amber 原文） | 可用 skills／工具 | 交付位置 |
|---|---|---|---|---|
| ① | PM | PRD／User Story | 建議：`pm-execution:create-prd`（PRD）、`pm-execution:user-stories`（User Story）、`pm-execution:red-team-prd`（自我檢查 PRD 漏洞） | `docs/pm/prd.md`、`docs/pm/user-stories.md` |
| ② | UI/UX designer | 符合 PRD／User Story 的設計稿 | `ui-ux-pro-max:ui-ux-pro-max`、OpenPencil MCP。**開工前先檢查 OpenPencil MCP 能不能用** | OpenPencil 文件，加上 `docs/design/`（畫面清單、匯出圖、設計 token） |
| ③ | Spec Creator | GitHub Issue 的開立（流程內部先出草稿供 Amber 審核，核准後才開） | `spec-issue-creator`（自建，含驗證腳本）、`gh` CLI。缺標籤時由主 agent 執行 `issue-develop-init` | `docs/specs/issues/*.md` 加 GitHub Issues |
| ④ | Engineer | 符合設計稿的程式碼，含單元測試 | 建議：`work-issue`（領 Issue 到 PR）、`mattpocock-skills:tdd`（測試先行）、`mattpocock-skills:code-review`（自審） | feature branch 加 PR |
| ⑤ | QA | 驗證功能是否符合 PRD／User Story 和設計稿，並考量 Edge case；每張 Issue 開工前先寫驗收測試 | 建議：`pm-execution:test-scenarios`（從 Story 產生測試情境）、Playwright（Electron 整合測試）、`run`（實際啟動 App） | 開工前：`tests/acceptance/`（Issue 的 feature branch）；合併後：`tests/integration/`、`docs/qa/report.md` |
| ⑥ | 資安檢查員 | 確保 Engineer 交付的程式碼安全 | 建議：`security-review`（每個 PR 前檢查 diff）、`security-audit`（Launch 前全庫一次）、subagent `security-auditor` | `docs/security/<PR或日期>.md`，結果是「通過／退回」。Launch 稽核：agent 回傳三份報告，由主 agent 寫入 `docs/security/<日期>-audit/`，並跑 `validate-findings.cjs` 驗證。資安 agent 不派子 agent，改由主 agent 平行派 security-auditor，資安 agent 負責彙整與驗證。未修發現放 `docs/security/private/`（gitignore），修好才進版控（2026-12-14 核准） |
| ⑦ | Launcher | 打包前先由主 agent 檢查功能完整性，再打包發佈 | `pm-execution:release-notes`、GitHub Actions、electron-builder | GitHub Release（Windows 安裝檔）加 release notes |
| 輔 | Windows 測試員（`hunger-windows-ci`，2026-12-31 Amber 核准新增） | 分支 push 後盯 `windows-latest` CI，整理失敗條目並判定 Xvfb 無法判定的測試（Q-39 等）；需要時 `gh run rerun` 重跑（L-021 連過兩次） | 不用 skill；`gh` CLI（run list／view／rerun／download）。只用 GitHub Actions，不用本機 Windows interop。只跑與回報：不改檔、不 commit／push、不留言、不改 workflow | 回報給主 agent，由主 agent 寫入 followups、Issue、`docs/` |

主 agent（Leader）本身不新增 skill，只負責調度、審核關卡、通知 Amber，以及 Launch 前的完整性檢查。

## 4. Agent 建立方式（建議）

- 每個角色寫成一份 subagent 定義檔，放在 **專案 `.claude/agents/<role>.md`**（已核准），跟著 repo 走，可以審查也有版本紀錄。
- 定義檔內容：角色職責、交付物、交付位置、**可用 skills 清單（只能用核准的）**、禁止事項（不准自行補需求、不准 push main、不准自己合併 PR）。
- 開工前先讀 `ops/lessons.md`，避免重犯被退回過的錯誤。
- 實際的 frontmatter 欄位，建立時對照 Claude Code 官方文件確認，不憑記憶寫。

## 5. 審核關卡與退回

- 每個角色完成後，主 agent 先自檢交付物是否齊全，再交給 Amber 審核；**Amber 核准後才交棒給下一關**。
- 退回流程：
  1. Amber 決定退回。
  2. 主 agent 把退回原因寫進 `ops/lessons.md`。
  3. 用 SendMessage 把原因交給原 Agent 修正。
  4. 修正後重新送審。
- 下游發現上游有疑問時（例如 Spec Creator 發現 PRD 和設計稿矛盾），由主 agent 轉問該角色；涉及需求取捨的，再問 Amber。
- 同一個問題最多重試 2 輪，第 3 次要換方法或升級（CLAUDE.md 規則 4）。

## 6. Git 與 CI 紀律

- 不直接 push `main`。每張 Issue 開一個 feature branch，開 PR 前先通過資安檢查，PR 由 Amber 合併。
- CI 只跑 `windows-latest`，執行 lint、`test:unit`（覆蓋率 100%，Electron main／preload 排除）、`test:integration`（Playwright）。
- `.gitignore` 涵蓋 Playwright trace、截圖、coverage、`dist/`、`release/`。

## 7. /loop 啟動關卡（Engineer 階段）

Engineer 階段一開始先手動完成「專案骨架 + CI」Issue。下面三項都成立時，**主 agent 主動通知 Amber 開啟 `/loop`**：

- [ ] 4 個標籤已建立（ready／in-progress／in-review／needs-human），另有 `qa-ready`
- [ ] 骨架加 CI 的 PR 已合併
- [ ] 至少 1 張同時有 `qa-ready` 與 `ready` 的 Issue

/loop 的範圍：領取同時有 `qa-ready` 與 `ready` 的 Issue（在 QA 的分支上） → 實作 → 資安檢查 → 開 PR → 讀取 Actions 結果，失敗就修正 → 標成 in-review 後停止，不進 QA。

## 8. 其他待辦

- [ ] `skill-creator` 對 `spec-issue-creator` 的完整測試：等 Agents 建立完成後執行（Amber 指示）
- [ ] DEPLOY.md Step 3 獨立驗收（開新 session）
- [ ] OpenPencil OAuth 授權（`/mcp`），UI/UX 開工前檢查
- [ ] `~/.claude/rules/toolchain-policy.md`：把 ui-ux-pro-max 移回核准清單、加入 OpenPencil（sandbox 不能寫，要 Amber 授權或自行修改）
- [ ] Amber 測試產品後，主 agent 更新 CLAUDE.md 和 README（含截圖）

## 9. 執行順序

1. Amber 審核本計畫，包含第 3 節的 skills。
2. ~~建立 7 個 agent 定義檔，Amber 審核~~（2026-12-14 完成）
3. 跑 skill-creator 測試 spec-issue-creator。
4. 派 PM 開工。
5. 之後依第 2 節的流程逐關推進。
