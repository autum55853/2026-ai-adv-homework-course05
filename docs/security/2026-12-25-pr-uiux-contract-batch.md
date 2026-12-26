# 資安檢查報告：UI/UX 契約批次改稿（PR 前）

- 日期：2026-12-25
- 分支：`design/uiux-contract-batch`（基準 main `cdf08cc`）
- 檢查者：hunger-security（唯讀）；報告由主 agent 寫入
- 範圍：`docs/design/README.md`、改稿 PNG 9 張（28、35、36、47、48、49、51、53、55）、新稿 61、`docs/design/2026-12-25-contract-batch-answers.md`（共 12 檔，+53／-1 行 README）

## 結論：通過

無可利用漏洞，無機敏資訊洩漏，不退回。

## 檢查結果

1. **機敏資訊**：README 新增內容與 answers 檔無 `opg_` 等 token、email、本機絕對路徑、對外網址、artifact 網址。OpenPencil page／node ID 只是文件節點編號，非憑證。
2. **PNG 中繼資料**：10 張逐 chunk 解析，僅 IHDR、sBIT、sRGB、IDAT、IEND；無 tEXt／iTXt／zTXt／eXIf，IEND 後無附加資料；strings 掃 token、路徑、email、URL 皆 0 筆。
3. **畫面文字**：抽看 28、49、51、61，錯誤框皆為固定文案，無 error.message、stack、路徑、使用者名稱。
4. **規格資安含意**（對照 SEC-A～SEC-E、契約 §5.10、§7.11）：
   - U-06「找不到這個餐點，請再轉一次」：逐字固定，無 id／內文／複製鈕；不開地圖、不寫紀錄；「清掉結果卡」僅 renderer 畫面狀態。
   - U-09、UX-06、U-01／02／04／05／10／11：僅按鈕尺寸、固定文字、焦點與鍵盤、aria-label（只含時段名與數量），不碰資料。
   - U-07 resize 重算：僅讀 DOM 版面，無 IPC、不寫檔。
5. **備份檔**：`.gitignore` 的 `*.bak-*` 已排除 3 個備份檔，`git status` 不列出。

## 發現

無。

## 建議交給 Spec 的約束（加固，非漏洞，併入下一輪 Issue 同步）

- **S-1（#22 U-06）**：renderer 以字面常數顯示「找不到這個餐點，請再轉一次」，不得把 main 回傳的 error 字串、id 或 name 組進文案；「清掉結果卡」只改 renderer 狀態，不得呼叫任何寫入類 IPC。
- **S-2（#21、#28 U-07）**：resize 重新定位只能讀 DOM 版面，不得觸發 IPC，也不得重寫引導完成旗標（`completeOnboarding` 只在按完成或略過時呼叫）。

## 備註

- 本機 `main` ref 曾落後（b5bdfdc），審查改用 `git diff HEAD`；開 PR 前需 `git fetch`。
