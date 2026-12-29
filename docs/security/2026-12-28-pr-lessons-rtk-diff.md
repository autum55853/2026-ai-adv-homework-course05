# 資安檢查紀錄：PR docs/lessons-rtk-diff

- 日期：2026-12-28
- 檢查者：hunger-security（PR 前檢查）
- 範圍：`git diff main..docs/lessons-rtk-diff`（commit c760600）
- 異動檔案：`ops/lessons.md`（+5 行，新增 L-002「rtk 會改寫 diff 造成誤報」）

## 結論：通過

## 檢查項目

| 項目 | 結果 |
|---|---|
| 機敏資訊（token、API key、密碼、`opg_`／`ghp_` 等前綴） | 無 |
| 個資（email、帳號） | 無 |
| 本機絕對路徑（`/home/…`、`/mnt/…`、Windows 磁碟路徑） | 無 |
| 有害指示（刪檔、放寬權限、略過審核、繞過 sandbox 或 hook） | 無；文中指令（`rtk proxy diff`、`git diff --no-index`、`cmp`）都是唯讀比對 |
| 異動範圍是否與宣稱一致 | 一致，只有 `ops/lessons.md` 一個檔 |

## 驗證方式

- `rtk proxy git diff --stat main..docs/lessons-rtk-diff`：1 file changed, 5 insertions(+)
- 以 regex 掃描 diff 全文，比對路徑、email、機敏字樣，無命中

## 發現

無。
