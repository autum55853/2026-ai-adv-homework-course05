# 資安檢查紀錄：feat/37-onboarding-form-focus（#37 驗收測試，Q-31）

- 日期：2026-12-28
- 檢查者：hunger-security（唯讀）
- 對象：`feat/37-onboarding-form-focus` 相對 `origin/main`（3c39d93、d968480）
  - `tests/acceptance/e2e/onboarding-form-focus.spec.ts`（新增，370 行）
  - `ops/lessons.md`（新增 L-003）
- 結論：**通過**，發現 0 項（沒有需放進 `docs/security/private/` 的未修項）。

## 檢查項（皆無問題）

- 專案外路徑讀寫：只讀 `userDataDir` 下寫死檔名的 `hunger-meals.json`（spec :202–:205）；暫存目錄由既有 support 以 `mkdtemp` 建立、`closeApp` 刪除（hunger-app.ts:138、:197），本 PR 未改。
- 硬編碼憑證：無。
- 動態執行：無 `eval`／`new Function`／`child_process`；`page.evaluate`（:119）傳寫死函式，只讀 `document.activeElement`。
- 網路呼叫：無。
- 沙箱與 Electron 安全設定覆寫：無（無 `webPreferences`、`nodeIntegration`、`faults`、`beforeLaunch`、lint 停用註解）。
- 測試完整性：只新增，未刪除或放寬既有測試。
- `ops/lessons.md` L-003：無敏感資訊。

## 觀察（不擋 PR，待 Amber 確認）

- L-003 Fix (2) 寫「Electron 整合測試用沙箱外的 `xvfb-run -a npx playwright test <檔>` 執行」。切分支在沙箱外有既有授權；沙箱外跑 Electron 測試尚無 Amber 明確核准，且每次仍須經權限關卡。待 Amber 決定是否核准，或在 L-003 補註「每次仍需經權限關卡核准」。
