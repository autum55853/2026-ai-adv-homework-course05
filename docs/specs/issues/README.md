# Hunger Issue 草稿清單（Spec 階段）

> 狀態：**草稿 v4，待 Amber 審核**。核准前不執行 `gh issue create`。
> 來源：`docs/pm/prd.md` v0.8.1、`docs/pm/user-stories.md` v0.8.1、`docs/design/README.md`（含第 8 節 v0.8 補稿、8.11 Amber 裁決）與 `docs/design/exports/`（稿 01–60）、`docs/security/` 六份報告（2026-12-16、2026-12-18 ×2、2026-12-21 ×2、2026-12-22）；裁決：`docs/specs/2026-12-21-spec-decisions.md`（A–D 區）。
> 驗證：`python3 ~/.claude/skills/spec-issue-creator/scripts/validate_issue.py docs/specs/issues/*.md`
> v3 變更（2026-12-22）：上游 PRD／US v0.8.1 與 UI/UX v0.8 都已合併，所有「待上游更新」標記解除並寫入規格（第 2 節）；Spec 裁決 Q4 已被 PRD v0.8 推翻；套用 C 區 N1–N7（第 4 節）；資安 SEC-D、SEC-E 與 v0.8.1 備註落入各 Issue（第 6 節）。
> v4.1 變更（2026-12-22，資安檢查後 Amber 核准的 4 項建議）：01 抽出 `testOverrides` 純函式並強制啟用禁止 `innerHTML` 的 lint 規則（AC-9、AC-10）；14a 加 stdout／stderr 不含餐點名稱（AC-16）；15a 加重新開始時改名失敗就停止（AC-10）；§5 改為 Launch 前必做的打包版驗證。估點不變。
> v4 變更（2026-12-22）：套用 Amber 對 v3 第 8 節的裁決（D 區 D1–D4）。D4：14、15、16 各拆成兩張（14a／14b、15a／15b、16a／16b），共 19 張、67 點；D2 拿掉 14a 的「暫定」字樣；D3 在 01、14b 的 DoD 加資安複查。

## 1. Issue 清單

NN 為建議開立順序。相依欄只列直接相依。

| NN | 標題 | 優先級 | 估點 | 直接相依 | 對應 Story |
|---|---|---|---|---|---|
| 01 | 建立專案骨架、CI（windows-latest）與測試框架 | P0 | 5 | 無 | US-07 AC5；全部 Story 的前置 |
| 02 | 開啟 App 時依電腦時間預選時段並可手動切換 | P0 | 2 | 01 | US-01 AC1、2、5；US-08 AC2 |
| 03 | 新增餐點、勾選適用時段並保存在本機 | P0 | 5 | 02 | US-02 AC1–4、6–8、16、AC15（比對規則）；US-01 AC3、4、7；US-07 AC1–3；US-08 AC7（表單） |
| 04 | 按下轉盤從目前時段隨機選出一個餐點 | P0 | 5 | 03 | US-05 AC1–9；US-01 AC6、7 |
| 05 | 時段不足 3 個餐點時停用轉盤並引導新增 | P0 | 3 | 04 | US-06 AC1–4、7；US-08 AC7（不足彈窗） |
| 06 | 轉盤扇區寫不下名稱時改用滑鼠或鍵盤查看，並在清單標示本次結果 | P1 | 5 | 04 | US-05 AC1、AC15 |
| 07 | 編輯餐點名稱與適用時段 | P1 | 3 | 05 | US-03 AC1–7、9–11；US-01 AC8；US-06 AC5；US-08 AC7（表單） |
| 08 | 確認後從餐點庫刪除餐點 | P1 | 3 | 05 | US-04 AC1–5；US-08 AC7（刪除確認） |
| 09 | 新增時輸入已存在的名稱改為修改既有餐點的時段 | P1 | 5 | 07 | US-02 AC5、9–12、14、15、17、18 |
| 10 | 新增、編輯、刪除寫入本機失敗時保留輸入並可重試或取消 | P1 | 3 | 08、09 | US-02 AC13；US-03 AC8；US-04 AC6；US-07 AC9 |
| 11 | 依時段各自保留轉盤結果，編輯或刪除該餐點後清除，掉到不足 3 個時仍保留結果卡 | P1 | 5 | 10 | US-05 AC10–14；US-06 AC8 |
| 12 | 第一次開啟時以操作引導教使用者新增餐點與轉盤 | P1 | 3 | 05 | US-06 AC6；US-08 AC3；US-07 AC13、AC12（判斷） |
| 13 | 點擊轉盤結果用系統預設瀏覽器開啟 Google Maps 搜尋 | P1 | 3 | 11 | US-09 AC1–9；US-06 AC8（點擊）；US-08 AC7（開地圖失敗） |
| 14a | 成功開啟 Google Maps 時在本機記錄時間、時段與餐點名稱，合計最多 10 筆 | P1 | 3 | 13 | US-11 AC1–12 |
| 14b | 紀錄檔讀不到或損毀時改名保留並只留最新一份舊檔，整理失敗時暫停寫入並以提示列重試 | P1 | 3 | 14a | US-07 AC10、AC11（紀錄檔） |
| 15a | 餐點庫讀不到或損毀時顯示錯誤畫面並可重試或保留舊檔後重新開始 | P1 | 3 | 12、14b | US-07 AC6–8、AC11（餐點庫舊檔）；US-08 AC7（錯誤畫面） |
| 15b | 引導已完成但找不到餐點庫檔時顯示「找不到餐點資料」並可重試或重新開始 | P1 | 2 | 15a | US-07 AC12；US-08 AC7（錯誤畫面） |
| 16a | 視窗可縮到 480×600，寬度不足時轉盤與清單改上下排且只出現垂直捲軸 | P1 | 3 | 06、15b | US-08 AC5；US-05 AC15（窄版） |
| 16b | 窄版首次使用引導與全部畫面的窄版驗收，並在淺色外觀與離線下完整操作 | P1 | 3 | 16a | US-08 AC6、AC7；US-07 AC4；US-06 AC6（窄版引導） |

合計 **19 張、67 點**（v3 為 16 張、65 點；拆分後 14：5 → 14a 3＋14b 3、15：5 → 15a 3＋15b 2、16：5 → 16a 3＋16b 3）。上限 5 點的剩 6 張（01、03、04、06、09、11）。

檔名：`14a-map-open-log.md`、`14b-map-log-backup-rotation.md`、`15a-load-error-reset.md`、`15b-data-missing.md`、`16a-window-narrow-layout.md`、`16b-onboarding-narrow-light-offline.md`。

**`ready` 條件**（裁決 Q2、N5、N6）：直接相依已合併，**且** QA 已在該 Issue 的 feature branch 寫好驗收測試並加上 `qa-ready`。依 N6（D4 修正為 19 張）一次開立 19 張；開立當下沒有任何一張符合 `ready` 條件，只有 **01** 沒有相依，QA 交出 `skeleton.spec.ts` 並加 `qa-ready` 後，主 agent 即可為 01 加 `ready`。05 合併後，06（04 合併即可）、07、08、12 可平行。

### 1.1 相依圖

```mermaid
graph LR
  I01[01 骨架+CI] --> I02[02 時段預選]
  I02 --> I03[03 新增+保存]
  I03 --> I04[04 轉盤]
  I04 --> I05[05 不足3個引導]
  I04 --> I06[06 扇區名稱+高亮]
  I05 --> I07[07 編輯]
  I05 --> I08[08 刪除]
  I05 --> I12[12 首次引導]
  I07 --> I09[09 撞名流程]
  I08 --> I10[10 寫入失敗]
  I09 --> I10
  I10 --> I11[11 結果保留與清除]
  I11 --> I13[13 開 Google Maps]
  I13 --> I14a[14a 地圖開啟紀錄]
  I14a --> I14b[14b 紀錄舊檔輪替+提示列]
  I12 --> I15a[15a 讀不到或損毀]
  I14b --> I15a
  I15a --> I15b[15b 找不到餐點資料]
  I06 --> I16a[16a 視窗+窄版主畫面]
  I15b --> I16a
  I16a --> I16b[16b 窄版引導+淺色+離線]
```

拆分維持原本的順序：14a → 14b → 15a → 15b → 16a → 16b。15a 相依 14b，因為 `src/shared/backup-name.ts` 由 14b 建立、15a 沿用，且 15a 要擋住 14b 的開啟時處理；16a 相依 15b，作為功能全部完成後的整合關卡（同 v3 的 16）。

### 1.2 Story 覆蓋

| Story | AC 分配 |
|---|---|
| US-01 | AC1、2、5 → 02；AC3、4、7（清單）→ 03；AC6、7（轉盤）→ 04；AC8 → 07 |
| US-02 | AC1–4、6–8、16 → 03；AC15 比對規則 → 03，畫面與流程 → 09；AC5、9–12、14、17、18 → 09；AC13 → 10 |
| US-03 | AC1–7、9–11 → 07；AC8 → 10 |
| US-04 | AC1–5 → 08；AC6 → 10 |
| US-05 | AC1–9 → 04；AC10–14 → 11；AC15 → 06（窄版 D = 280 的情況 → 16a） |
| US-06 | AC1–4、7 → 05；AC5 → 07；AC6 → 12（窄版 → 16b）；AC8 → 11（點擊開地圖 → 13，記錄 → 14a） |
| US-07 | AC1–3 → 03；AC4 → 16b；AC5 → 01（13 再驗）；AC6–8 → 15a；AC9 → 10；AC10 → 14b；AC11 紀錄檔部分 → 14b、餐點庫舊檔部分 → 15a；AC12 → 15b（判斷在 12）；AC13 → 12 |
| US-08 | AC2 → 02；AC3 → 12；AC5 → 16a；AC6、AC7 → 16b（各畫面的窄版另在 03、05、07、08、10、13、15a、15b 驗收）；AC1、AC4 → **Launch 階段**（第 5 節） |
| US-09 | AC1–9 → 13 |
| US-11 | AC1–12 → 14a |

F10／US-10／Q15（PRD 編號）為刻意空號，未補。目前沒有因上游矛盾而擱置的 Story。

## 2. 上游更新的套用紀錄（v2 的「待上游更新」全部解除）

| 題號 | 上游落點 | 套用到的 Issue |
|---|---|---|
| Spec 裁決 Q1 | PRD v0.8 §6、F11、§7「資料保留」、9.1 Q13／Q16；US-11 v0.8 AC3、4、7、9、11、12 | 14a（每次都記、合計 10 筆、依寫入先後剔除、不依天數刪除；`appendWithCap`、`makeRecord`） |
| Spec 裁決 Q1 連帶＋9.4 P4、P5、P7 | PRD v0.8 F11、§7「資料安全」、9.1 Q13；US-07 v0.8 AC11 | 14b（紀錄舊檔只留 1 份、刪前一份失敗或改名失敗都停止處理、暫停寫入、不擋主畫面的提示列）；01（檔名契約）；15a（餐點庫舊檔永不刪除） |
| 9.4 P3 | PRD v0.8 F11；US-11 AC4 | 14a |
| Spec 裁決 Q5 | PRD v0.8 F5、F6；US-06 v0.8 AC8；設計 §8.4、稿 29、30、45；§8.11 Q2 | 11（第三種結果區、彈窗文案）；13（點擊開地圖）；05（範圍說明） |
| Spec 裁決 Q14、N7＋9.4 P1＋v0.8.1 補註 | PRD v0.8.1 §7「視窗」；US-08 v0.8.1 AC5、AC7；設計 §8.3、稿 40–60、§8.11 Q3 | 16a（最小 480×600 外框、斷點、窄版主畫面）；16b（窄版引導、跨畫面驗收）；03（對話框共用窄版規則）；04、05、11（結果區依自身寬度切換精簡版）；07、08、09、10、13、14b、15a、15b（各自畫面的窄版） |
| Spec 裁決 Q16＋9.4 P2 | PRD v0.8 §6、9.1 Q7；US-02 AC15、US-03 AC9 | 03（`nameKey`）；07、09 |
| 9.4 P6 | PRD v0.8 F2、F3、§10；US-02 AC5、AC15、AC17、AC18；設計 §8.8 | 09（「已有類似名稱：X」、只比勾選時段、名稱不改寫）；07（「只改大小寫算變更」只適用編輯） |
| Spec 裁決 暫定8 | PRD v0.8 F5；US-05 AC15；設計 §8.5、稿 31、43；§8.11 Q1 | 06（整個轉盤一起判斷、滑鼠標籤、鍵盤檢視）；16a（窄版 D） |
| Spec 裁決 Q4（**已推翻**） | PRD v0.8 F7、§7「資料安全」、9.3；US-07 AC6、AC12、AC13；設計 §8.6、稿 37、38、58、59 | 03（只有 `ENOENT` 算不存在）；12（依引導完成紀錄判斷）；15b（「找不到餐點資料」畫面、重新開始不改名、不顯示引導） |
| Spec 裁決 Q3、Q8 回寫 | PRD v0.8 §6、F2、F3、9.1 Q9；設計 §8.9、稿 35、36、34 | 03、07、09（停用原因優先序改依設計 §8.9） |

**作廢**：Spec 裁決 Q6、Q7（隨 Q1 取消合併規則而不再需要）。

## 3. 已裁決（見 `docs/specs/2026-12-21-spec-decisions.md`）

| 題號 | 套用位置 |
|---|---|
| Q2 | 01 測試契約與 DoD；02–16b 的「開工前置」與 DoD（流程見第 4 節） |
| Q3 | 03（UTF-16 上限 64、原因「名稱太長」、`utf16Length` 契約）；07（規則與 main 重驗）；SEC-C #6 已落實 |
| Q4 | **已被 PRD v0.8 推翻（2026-12-21）**，改依第 2 節最後兩列之一套用；原「當成空的餐點庫開啟」已從 12、15a／15b 移除 |
| Q8 | 07（「沒有可儲存的變更」）；09（一般撞名狀態）；11 |
| Q9 | 09（「改成撞到另一筆」） |
| Q10、Q11、Q12、Q13、Q15 | 15a、15b（Q10）、15a（Q15）、01（Q11）、12（Q12）、05、09（Q13） |
| 暫定 1–5、7、9 | 03、04、06、09、11、15a、05：註明「暫定值，Amber 2026-12-21 接受」 |
| 暫定6 | 13：「已複製」固定顯示 2 秒 |
| C 區 N1–N7 | N1 → 03、07（優先序改依設計 §8.9，「名稱太長」為第 3 項）；N2、N4、N5 → 第 4 節與每張 DoD；N3 → 07；N6 → 一次開立（D4 後為 19 張）；N7 → 第 2 節 Q14 列 |
| D 區 D1–D4（2026-12-22） | D1 → 03 `nameKey` 只折疊 A–Z；D2 → 14a「每次寫入前重讀」；D3 → 01 故障注入契約、01 與 14b 的 DoD；D4 → 本節第 1 節的拆分 |

## 4. QA 驗收測試流程與測試契約（裁決 Q2、N2、N4、N5、N6）

**流程**（每張功能 Issue 都走一次；01 的「開工前置」與 DoD 也照此寫）

1. **開立**：Amber 核准本草稿後，主 agent 依 NN 一次開立 19 張（N6，D4 修正張數），開立當下都不加 `ready`。
2. **QA 關卡**：QA 為該 Issue 開 feature branch，依 Issue「驗收測試」欄位寫好 `tests/acceptance/` 的測試並 commit、push，在 Issue 留言寫明分支名稱，然後加 `qa-ready`（N4、N5）。QA commit 之後、實作完成之前，該分支的 CI 預期是紅的，不可因此跳過、刪除或放寬測試。
3. **加 `ready`**：主 agent 確認「直接相依已合併」且「已有 `qa-ready`」後加 `ready`（N5）。
4. **實作**：Engineer 領取後在**同一個分支**實作，不另開分支；`tests/acceptance/` 不可修改（已設 deny 規則），測試與 Issue 不一致時回報主 agent。
5. **PR**：資安檢查通過後開 PR；審 PR 時確認 QA 最後一個 commit 之後 `tests/acceptance/` 沒有被修改（例如 `git diff <QA commit> HEAD --stat -- tests/acceptance/` 輸出為空），QA 測試與實作在**同一個 PR** 合併，由 Amber 合併（N4）。
6. **01 特例**（N2）：Playwright 與測試設定由 01 建立，QA 先交 `skeleton.spec.ts`，01 實作後才能執行。

**測試契約全文**在 `01-project-skeleton-ci.md`「測試目錄與驗收測試契約」：撰寫分工、執行對應、元素定位、測試用資料目錄、資料檔名、純函式模組表、故障注入與環境模擬（含 D3 的 `HUNGER_TEST_FAULTS`）。

**驗收測試目錄規劃**（QA 撰寫，Engineer 不可修改）

| 檔案 | 類型 | Issue |
|---|---|---|
| `tests/acceptance/e2e/skeleton.spec.ts`、`unit/test-overrides.test.ts`、`unit/lint-rules.test.ts` | Playwright Electron、unit | 01 |
| `tests/acceptance/unit/period.test.ts`、`e2e/period-tabs.spec.ts` | unit、e2e | 02 |
| `tests/acceptance/unit/meal-name.test.ts`、`e2e/add-meal.spec.ts`、`e2e/persistence.spec.ts` | unit、e2e | 03 |
| `tests/acceptance/unit/wheel.test.ts`、`e2e/spin.spec.ts` | unit、e2e | 04 |
| `tests/acceptance/e2e/not-enough.spec.ts` | e2e | 05 |
| `tests/acceptance/unit/wheel-label.test.ts`、`e2e/wheel-density.spec.ts` | unit、e2e | 06 |
| `tests/acceptance/e2e/edit-meal.spec.ts` | e2e | 07 |
| `tests/acceptance/e2e/delete-meal.spec.ts` | e2e | 08 |
| `tests/acceptance/e2e/add-duplicate.spec.ts` | e2e | 09 |
| `tests/acceptance/e2e/write-failure.spec.ts` | e2e | 10 |
| `tests/acceptance/e2e/result-lifecycle.spec.ts` | e2e | 11 |
| `tests/acceptance/e2e/onboarding.spec.ts` | e2e | 12 |
| `tests/acceptance/unit/maps-url.test.ts`、`e2e/open-maps.spec.ts` | unit、e2e | 13 |
| `tests/acceptance/unit/map-log.test.ts`、`e2e/map-log.spec.ts` | unit、e2e | 14a |
| `tests/acceptance/unit/backup-name.test.ts`、`e2e/map-log-backup.spec.ts` | unit、e2e | 14b |
| `tests/acceptance/unit/meal-backup-name.test.ts`、`e2e/load-error.spec.ts` | unit、e2e | 15a |
| `tests/acceptance/e2e/data-missing.spec.ts` | e2e | 15b |
| `tests/acceptance/unit/layout.test.ts`、`e2e/window.spec.ts` | unit、e2e | 16a |
| `tests/acceptance/e2e/narrow-onboarding.spec.ts`、`e2e/narrow-screens.spec.ts`、`e2e/light-offline.spec.ts` | e2e | 16b |

每張 Issue 的測試檔不重疊，QA 交棒時不會改到其他 Issue 已合併的驗收測試。

## 5. 打包發佈（Launch）不開 Issue 的理由

- 範圍：electron-builder NSIS 安裝檔、GitHub Actions Release workflow、Release 附 SHA256（SEC-A #7）、US-08 AC1（下載安裝、SmartScreen 可接受）、US-08 AC4（升級後資料保留）。
- **列在「不在本次範圍」，不開 Issue**。理由：
  1. 流程計畫 §3、§7 規定 Launch 由 Launcher 在「主 agent 完整性檢查通過、Amber 核准打包」後才開工，推 tag 前還要再取得 Amber 同意；開成 Issue 會被 /loop 的 Engineer 當成一般 ready Issue 領取，跨越角色邊界。
  2. 即使標成相依全部功能 Issue，相依合併後仍可能被加上 `ready`，與「Amber 核准後才打包」的關卡衝突。
- 交接給 Launcher 的檢核項目：
  - 安裝檔只由 GitHub Actions 產生並上傳 Release、Release 附 SHA256（SEC-A #7）；workflow `permissions` 最小化、不寫死憑證。
  - `productName`／`appId` 固定，確保 `userData` 路徑跨版本不變（US-08 AC4、KR3）；release notes 說明 SmartScreen 警告（US-08 AC1）。
  - 紀錄不再依天數刪除，解除安裝後資料是否留在電腦上，要依 electron-builder 文件確認 NSIS `deleteAppDataOnUninstall` 的預設值，並在 README 寫明資料位置（`docs/security/2026-12-21-pr-prd-v0.8.md`「其他」）。
  - **Launch 前必做**：在打包版設定 `HUNGER_TEST_USER_DATA_DIR`（指向一個暫存資料夾）與 `HUNGER_TEST_FAULTS=maplog-delete-prev,maplog-rename` 後啟動，確認 userData 仍在預設位置（暫存資料夾沒有任何檔案被建立）、紀錄舊檔處理沒有被注入故障（01 `testOverrides`；D3）。結果附在 Launch 交付紀錄。

## 6. 資安條目 → Issue 對照

來源代號：
- SEC-A = `docs/security/2026-12-16-pr-pm-docs.md`「給 Spec／Engineer 階段的資安備註」1–7
- SEC-B = `docs/security/2026-12-18-pr-uiux-design.md`「給 Spec／Engineer 階段的資安備註」1–4
- SEC-C = `docs/security/2026-12-18-pr-prd-v0.7.md`「給 Spec／Engineer 階段的資安備註」1–9
- SEC-D = `docs/security/2026-12-21-pr-prd-v0.8.md`「給 Spec／Engineer 階段的資安約束」1–10
- SEC-E = `docs/security/2026-12-21-pr-uiux-v0.8.md`「給 Spec／Engineer 階段的資安約束」1–6
- v0.8.1 = `docs/security/2026-12-22-pr-prd-v0.8.1.md`「其他」三點（本次無新增 SEC-F）

| 約束 | 摘要 | 落在 Issue（段落） |
|---|---|---|
| SEC-A #1 | `openExternal` 固定前綴＋`encodeURIComponent`；IPC 只收 id；開啟前驗 `https:` 與 `www.google.com` | 13（網址組成） |
| SEC-A #2 | 用 `encodeURIComponent`，不用 `URLSearchParams` | 13（網址組成、AC-2） |
| SEC-A #3 | 名稱只用 textContent／框架跳脫，禁 innerHTML；8 字不是防護 | 01（名稱渲染＋強制 lint 規則、AC-10）；03、06、08、10、11 |
| SEC-A #4 | `contextIsolation`／`nodeIntegration: false`／`sandbox`；拒開新視窗；擋 `will-navigate`；嚴格 CSP | 01（視窗資安基線、AC-3、AC-4）；16a（原生框線、基線不變） |
| SEC-A #5 | `userData`、固定檔名、不收 IPC 路徑、原子寫入、先驗 schema、失敗不覆寫成空、紀錄獨立存放 | 03（本機保存）；12、14a |
| SEC-A #6 | 紀錄不進 console／crash report；不啟用遠端 crash reporter | 01（crashReporter）；14a（儲存、AC-16：main 的 stdout／stderr 不含餐點名稱） |
| SEC-A #7 | 安裝檔只由 GitHub Actions 產生、Release 附 SHA256 | **未落 Issue**：Launch 階段交接（第 5 節），理由見第 5 節 |
| SEC-B #1 | Lucide 圖示打包，不呼叫 Iconify API | 01 |
| SEC-B #2 | Noto Sans TC 隨 App 打包，CSP `font-src 'self'` | 01 |
| SEC-B #3 | 路徑由 main 組出；舊檔新名由 main 產生、IPC 只傳動作；`showItemInFolder`；不顯示 stack trace | 15a（錯誤畫面共用規則、保留舊檔後重新開始）；15b 沿用 |
| SEC-B #4 | 引導設定檔：`userData`、固定檔名、原子寫入、驗 schema；讀壞最多重顯引導，不影響餐點庫 | 12（完成狀態的保存、AC-6） |
| SEC-C #1 | 改名保留用時間戳記、確認不存在、重複加序號；IPC 只傳動作 | 14b（`backupFileName`、步驟 4、AC-7）；15a（餐點庫舊檔、AC-6；改名失敗就停止、AC-10） |
| SEC-C #2 | 錯誤畫面期間 main 拒絕所有寫入（含引導、紀錄）；重試只讀 | 03（讀取失敗狀態）；12；14a、14b（不處理紀錄檔）；15a（AC-4、AC-10）；15b（AC-5） |
| SEC-C #3 | 同目錄暫存檔、fsync 後 rename；失敗刪暫存保留原檔；記憶體與 G5 清除在寫入成功後 | 03（原子寫入）；07、08、09、10、11、14a、14b |
| SEC-C #4 | `openExternal` 成功後才寫紀錄；錯誤訊息只用固定文字 | 13、14a（何時記錄）；10（AC-5） |
| SEC-C #5 | 「複製餐點名稱」只暴露以 id 為參數的 IPC，main 用 `clipboard.writeText` | 13（開啟失敗） |
| SEC-C #6 | UTF-16 長度上限 64；main 重新驗證名稱與時段 | 03（名稱規則、AC-13）；07、09 |
| SEC-C #7 | 維持 CSP `connect-src 'none'`；減少動畫用 `prefers-reduced-motion` | 01（CSP）；04（減少動畫）；13、16b（離線） |
| SEC-C #8 | 錯誤畫面路徑由 main 組出；QA 截圖進公開 repo 前遮蔽路徑 | 15a、15b（共用規則、平台驗證） |
| SEC-C #9 | 舊紀錄檔清理由 main 執行，只刪 App 產生、符合命名規則的檔案 | 14b（觸發條件改為再次損毀，依 SEC-D #1–#3 取代原 10 天清理） |
| SEC-C「其他」 | 無預設瀏覽器時 Windows 可能跳「選擇開啟方式」而非回報失敗 | 13（邊界表；失敗路徑以替換 `openExternal` 驗證） |
| SEC-D #1 | 紀錄舊檔專屬前綴、只在根目錄以錨定格式比對、禁寬鬆比對、不碰餐點庫備份；單元測試 | 01（檔名契約）；14b（步驟 1、AC-2、AC-6） |
| SEC-D #2 | 刪前一份 → 確認已不存在 → 改名；新檔名先確認不存在；任一步失敗停止並設暫停旗標 | 14b（步驟 2–5、AC-3、AC-4） |
| SEC-D #3 | 重試 IPC 不帶參數、只重跑同一流程、固定文字 | 14b（提示列資安） |
| SEC-D #4 | 暫停旗標在 main、只有重試成功解除、旗標成立時不讀不寫不建暫存、禁「讀不到當空陣列」、只管紀錄檔 | 14b（暫停寫入、AC-3） |
| SEC-D #5 | 10 筆上限一次原子寫入、依陣列順序剔除、超過 10 筆不算損毀、開地圖失敗不寫 | 14a（筆數上限、AC-4、AC-13） |
| SEC-D #6 | 只有 `ENOENT` 算不存在；其他錯誤一律讀取失敗；不可用 `existsSync`／接住所有錯誤 | 03（讀取、AC-18）；12（AC-9）；15a（觸發條件、AC-8）；15b（觸發條件） |
| SEC-D #7 | 沒有檔案時的重新開始：確認當下 main 再檢查，已放回就重讀不覆寫 | 15b（重新開始、AC-4） |
| SEC-D #8 | 全形轉半形明確對映、不用 NFKC、正規化只比對不寫入、上限對原字串、main 與 renderer 共用 `src/shared/` | 03（`nameKey`、AC-16）；07、09 沿用（大小寫只折疊 A–Z，D1） |
| SEC-D #9 | 新的名稱顯示位置（扇區、hover、撞名提示）只用 textContent／fillText，禁 innerHTML／拼 SVG；CSP 是第二道防線 | 01（全域規則）；04、06（AC-9）；07、09 |
| SEC-D #10 | 撞名「儲存時段」IPC 只收 id 與時段陣列，main 不改名稱 | 09（IPC 與資料、AC-13） |
| SEC-E #1 | 預期的資料檔位置用 `path.join(userData, 固定檔名)`；不取 `error.path`；textContent＋CSS 斷行；截圖遮蔽 | 15a（錯誤畫面共用規則）；15b（畫面、平台驗證） |
| SEC-E #2 | 找不到資料的重試只讀、放回要驗 schema、只認 `ENOENT`、重新開始 IPC 不帶參數且確認當下再檢查、不呼叫改名邏輯 | 15b（重試、重新開始、AC-2、AC-3） |
| SEC-E #3 | 扇區標籤、鍵盤朗讀用 textContent／fillText，`aria-label` 用 `setAttribute` | 01（全域規則）；06（名稱顯示的資安規則、AC-9） |
| SEC-E #4 | 「關閉提示」只改畫面、不清旗標；重試 IPC 不帶參數；固定文字不顯示程式名稱或路徑 | 14b（提示列資安、AC-3、AC-5） |
| SEC-E #5 | 類似名稱提示的 X 是 main 回傳的既有名稱、textContent；「儲存時段」不收名稱 | 09（提示框標題、IPC 與資料） |
| SEC-E #6 | 結果保留但不足時開地圖只傳 id；id 不存在顯示固定錯誤、不開地圖、不寫紀錄 | 13（AC-12、AC-13） |
| v0.8.1 #1 | 最小視窗改成「480×600，量視窗外框（含標題列）」 | 16a（最小視窗尺寸、AC-1） |
| v0.8.1 #2 | `minWidth`／`minHeight` 與 `useContentSize` 依 Electron 官方文件確認；驗收量外框 | 16a（最小視窗尺寸、DoD）；01（視窗尺寸的測試手段） |
| v0.8.1 #3 | 預設系統原生框線；改用自訂標題列要回頭問 PM／UI/UX；SEC-A #4 照樣適用 | 01（空殼畫面、不在本次範圍）；16a |

**覆蓋**：SEC-A～E 正式條目 36 條，35 條落入 Issue，1 條（SEC-A #7）屬 Launch 階段、列在第 5 節交接；v0.8.1 備註 3 條全部落入 16a（及 01）。報告中「其他」段的非資安事項：SEC-D「其他」三點（03 改寫、找不到資料重新開始不再顯示引導 → 15b、14 系列解除阻擋）已套用；NSIS 解除安裝資料列入第 5 節。測試用故障注入（D3）不是報告條目，但判斷已抽成 01 的 `testOverrides` 純函式（AC-9），01、14b 的 DoD 已加「資安檢查員複查打包版本不會啟用」，§5 列為 Launch 前必做。

未轉入 Issue：SEC-B 報告「建議」第 1 點（OpenPencil 文件分享權限）屬設計文件管理，請主 agent 轉 Amber 確認；SEC-E 報告「建議」第 1 點已由主 agent 處理。

## 7. 暫定值與 Spec 解讀

| # | 位置 | 內容 | 性質 |
|---|---|---|---|
| T2 | 15a | 重新開始時舊檔改名失敗的固定文字「無法保留舊檔，資料沒有變更。請關閉可能正在使用這個檔案的程式後再試一次。」 | 暫定值，待 UI/UX 確認（設計稿沒有這個畫面） |
| T1 | 13 | main 依 id 查不到餐點時的固定錯誤文字「找不到這個餐點，請再轉一次」，樣式沿用開啟失敗提示、不提供複製 | 暫定值，待 UI/UX 確認（設計稿沒有這個畫面） |
| S1 | 14b、15a | 餐點庫處於讀取失敗狀態時，不進行紀錄檔的開啟時處理（刪除、改名也是寫入），等餐點庫成功載入後才處理 | Spec 解讀（SEC-C #2「錯誤畫面期間拒絕所有寫入，含紀錄」） |
| S2 | 14b | 紀錄舊檔異常有多份時全部刪除，才能維持「只留 1 份」 | Spec 解讀（PRD F11） |
| S3 | 12 | 設定檔損毀且餐點庫檔不存在 → 視為引導未完成 → 第一次使用 | 依 PRD §7「只依引導完成紀錄判斷」與 SEC-B #4「設定檔讀壞最多重顯引導」推導 |
| S4 | 15b | 「找不到餐點資料」確認重新開始的當下讀到 `ENOENT` 以外的錯誤 → 改顯示讀取失敗畫面、不寫入 | Spec 解讀（SEC-D #6、#7） |
| S5 | 03、04、05、11、16a、16b | 窄版依 N7「各 Issue 直接引用」分散：對話框規則在 03、結果區精簡版在 04／05／11、各畫面窄版在各自 Issue；主畫面上下排、頁首、轉盤 D 公式集中在 16a，窄版引導與跨畫面驗收在 16b | Spec 拆分安排 |
| S6 | 14a | 14a 單獨合併、14b 尚未合併的期間，開啟時紀錄檔損毀只做到「不覆寫、本次不記錄」；14b 合併後由改名與重建取代 | Spec 拆分安排（D4） |
| S7 | 14a | App 執行中途紀錄檔才損毀：本次寫入失敗、不覆蓋、下次開啟再處理 | **已裁決**（D2） |
| S8 | 01、14b | 測試用故障注入 `HUNGER_TEST_FAULTS`（只在未打包時生效） | **已裁決**（D3） |
| S9 | 03 | 同名比對的大小寫只折疊 A–Z | **已裁決**（D1） |

## 8. v3 待裁決題的結果（Amber 2026-12-22，已全部裁決）

| # | 問題 | 裁決 | 套用 |
|---|---|---|---|
| 1 | 同名比對的大小寫範圍（PRD「英文大小寫」對 SEC-D #8 `toLowerCase()`） | **已裁決**：只折疊 A–Z | 03 `nameKey` 步驟 3；07、09 沿用 |
| 2 | App 執行中途紀錄檔才變成讀不到或損毀 | **已裁決**：每次寫入前重讀，讀不到或不合法就算本次寫入失敗、地圖照常開、不覆蓋，下次開 App 再處理 | 14a「儲存」、AC-14；「暫定」字樣已移除 |
| 3 | 測試用故障注入 `HUNGER_TEST_FAULTS` | **已裁決**：允許，只在未打包時生效；01 與 14b 的 DoD 加「資安檢查員複查打包後的版本一定不會啟用」 | 01 測試契約與 DoD；14b「測試用故障注入」與 DoD |
| 4 | 估點與張數 | **已裁決**：14、15、16 各拆成兩張，共 19 張 | 第 1 節；N6 改為一次開立 19 張 |

目前沒有待 Amber 裁決的問題；T1、T2 文案仍待 UI/UX 確認。

## 9. v2 新問題的處理結果

N1–N7 已由 Amber 2026-12-21 裁決（`docs/specs/2026-12-21-spec-decisions.md` C 區），套用位置見第 3 節。其中 N1 的「名稱太長」優先序，設計 §8.9 已定為第 3 項（「名稱最多 8 個字」之後、「餐點已存在」之前），與裁決一致。
