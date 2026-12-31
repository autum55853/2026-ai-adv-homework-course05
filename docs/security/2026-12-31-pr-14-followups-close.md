# 資安檢查：followups Q-36、Q-37 結案（feat/14-spin-guard）

- 日期：2026-12-31
- 範圍：followups 結案 commit（審查時 SHA `875ce47`；之後依審查備註修正一處行號敘述並 amend，SHA 改變，內容差異僅該敘述）。6881634 以前已審過
- 方法：security-review（只看這個 diff）
- 審查者：hunger-security（唯讀；本檔由主 agent 依其報告寫入）
- 結論：**通過**

## 檢查結果

| 項目 | 結果 |
|---|---|
| 改動檔案 | 只改 `docs/specs/2026-12-25-contract-batch-followups.md`（+5／−3），內容是 Q-36、Q-37 的勾選與結案說明 |
| 機敏資訊 | 沒有本機路徑（`/home/`、`/mnt/`、`C:\`）、token、密碼或 API key |
| `cbc671b` | commit 存在，改了 add-meal、period-tabs、persistence、spin、support/hunger-app.ts 共 5 個檔，沒改 not-enough.spec.ts |
| `add-meal.spec.ts:811`（原 `:816`） | HEAD 的 :811 與 cbc671b^ 的 :816 都是 `test('窄版新增表單完整顯示且無水平捲軸'`；行號差 5 因 cbc671b 刪掉本地 selectTab |
| `not-enough.spec.ts:834` | 是 `test('窄版不足彈窗完整顯示'` 的宣告行；:852 為同一測試內的 `innerWidth < 480` 斷言；cbc671b 以來該檔未改 |
| L-019 | 在 `ops/lessons.md:94` |
| `docs/security/2026-12-31-pr-14-spin-guard-q36.md` | 檔案存在 |

## 備註（不影響通過）

- 原敘述「`not-enough.spec.ts:834`（原 `:852`）」暗示行號移動，與事實不符；主 agent 已改為「測試宣告行；失敗斷言在 `:852`，該檔未改過」並 amend。
- 「xvfb 實跑 52 項過 50 項」與「Windows 實跑兩項皆通過」是執行結果，git 查不到；與 test-runner 報告及 Amber 回報一致。
