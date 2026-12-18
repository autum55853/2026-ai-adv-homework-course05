# 資安檢查：`design/uiux`

- 日期：2026-12-18
- 審查者：hunger-security（PR 前檢查模式）
- 範圍：分支 `design/uiux` 尚未 commit 的新檔（`docs/design/README.md`、`docs/design/style-directions.md`、`docs/design/review/screens.html`、`docs/design/review/style-directions.html`、`docs/design/exports/*.png` 共 31 張）。`*.bak-*` 已確認被 `.gitignore:25` 排除，不在範圍內。

## 結論：通過

設計文件與匯出圖沒有機敏資訊或個資外洩，審核頁沒有可執行內容，也沒有與既有資安約束衝突的設計。

## 檢查結果

| 項目 | 結果 |
|---|---|
| token（含 OpenPencil `opg_` 前綴）、API key、Bearer、密碼 | 無（範圍內檔案與全 repo 可進版控檔案都是 0 筆；被 ignore 的 bak 檔也沒有） |
| email、電話 | 無（PNG 有 1 筆疑似命中，查證後是 IDAT 壓縮資料雜訊） |
| 本機絕對路徑、系統帳號名 | 無；畫面 23、24 的路徑欄是佔位文字「（實作時顯示實際路徑）」 |
| PNG 中繼資料 | 31 張都只有 IHDR／sBIT／sRGB／IDAT／IEND，沒有 tEXt／zTXt／iTXt／eXIf／iCCP／tIME，IEND 後沒有夾帶資料 |
| HTML 審核頁 | 沒有 `<script>`、事件屬性、`javascript:`、iframe／object／embed／form、外部 CSS／字型／圖片、`http(s):`、`data:`；`src`／`href` 只指向 `../exports/*.png` 與頁內錨點 |
| 對外網址 | 只有 OpenPencil 雲端文件網址（`README.md:11`、`style-directions.md:7`），不含 token |

## 建議（非退回理由）

1. **OpenPencil 文件分享權限**（`README.md:10-11`、`style-directions.md:7`）：網址含文件 UUID。設計內容和公開的 PNG 一樣，而且 README 已寫明 `exports/` 才是可信版本，所以風險低。請 Amber 確認這份文件的分享設定不是「知道連結即可編輯」；如果是，請關閉，或把網址從文件移除。

## 給 Spec／Engineer 階段的資安備註（補充 2026-12-16 報告第 3 節）

1. **圖示不可連網取得**（`README.md:129`）：Lucide 圖示要打包進 App（本機套件或內嵌 SVG），不可在執行時呼叫 Iconify API；否則違反「無對外連線」與 CSP `connect-src 'none'`。
2. **字型只能本機載入**（`README.md:110`）：Noto Sans TC 隨 App 打包，CSP 用 `font-src 'self'`，不可使用 Google Fonts CDN。
3. **資料檔路徑的顯示與改名**（`README.md:248`，畫面 23、24）：
   - 顯示的路徑由 main process 以 `app.getPath('userData')` 組出。
   - 「保留舊檔並重新開始」的舊檔新名稱由 main process 產生，IPC 只傳「確認重設」這個動作，不傳路徑或檔名。
   - 若之後加「開啟資料夾」，用 `shell.showItemInFolder` 搭配 main process 算出的路徑。
   - 錯誤頁不顯示 stack trace 或原始例外訊息。
4. **引導狀態設定檔**（`README.md:199`）：比照第 3 節第 5 點（`userData`、檔名固定、原子寫入、先驗 schema）。設定檔讀壞時最多重新顯示引導，不可影響餐點庫，也不可把餐點庫覆寫成空的。

## 與既有約束的一致性

- 開地圖沿用 PRD 第 7 節的網址格式（`README.md:171`），與第 3 節第 1、2 點一致。
- 開地圖失敗只顯示固定文字，並提供「複製餐點名稱」，不顯示原始錯誤；失敗時不記錄（`README.md:175`）。這一點與第 6 點的「紀錄不外流」方向相符。
- 轉盤結果只存在記憶體、不寫入磁碟（`README.md:167`）。
