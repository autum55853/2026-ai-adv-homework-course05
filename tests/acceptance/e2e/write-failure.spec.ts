// QA 驗收測試：Issue #19 AC-1 至 AC-6、AC-11、AC-12（都是 integration，沒有單元測試），另加四個「額外」測試（見下方「額外測試」）
// 依據：Issue #19「規則或規格」「錯誤與邊界情境」「驗收條件」「驗收測試」；
//       設計稿 docs/design/exports/27、28、49、51 與 docs/design/README.md §4.6「儲存失敗」、§4.7「刪除失敗」、§4.10、§8.3「對話框」。
//
// 額外測試（Issue 驗收測試欄沒列，但「錯誤與邊界情境」表或「規則或規格」有寫；之後由 Spec 補進驗收欄）：
//   - 新增失敗後重試仍失敗再解除後重試成功（表：「重試仍失敗」；新增的重試成功）
//   - 刪除失敗後重試仍失敗再解除後重試刪除成功（表：「重試仍失敗」；刪除的重試成功）
//   - 刪除失敗文字以文字節點顯示名稱與時段（規則：SEC-A #3）
//   - 寫入失敗不清除轉盤結果成功後才清除（規則：G5 結果清除只在寫入成功後才更新）
//
// 啟動方式（契約 §9，followups Q-02）：所有測試只經由 launchWithMeals() 啟動並準備初始狀態；
//   launchWithMeals() 把依建立順序排列的 { name, periods }[] 當成種子（§9.3，建立順序＝建立時間順序＝清單順序），
//   交給共用模組 support/hunger-app.ts 的 launchApp(plan) 啟動（引導已完成、開啟時的不足彈窗與時段切換都由共用模組處理）。
//   本檔驗收的是寫入失敗，餐點的前置狀態不再經畫面新增（失敗的新增操作本身仍走畫面）。
//   重開 App（驗證重開後資料仍在）也走同一個函式：傳入 userDataDir 且 meals 為空＝沿用該目錄、不重寫餐點庫（§9.2）。
//   meals 是依建立順序排列的 { name, periods }[]（一個餐點可勾多個時段），與 #16、#17、#18 的 launchWithMeals 同形。
//   selectTab() 內仍以 dismissNotEnoughPopup() 處理切換時段時的「〇〇還不能轉盤」彈窗。
//
// 故障注入（契約 §4.2.2、§4.3，followups Q-06）：寫入失敗一律在 App 啟動、餐點準備好「之後」才製造，
//   所以準備資料的階段完全沒有故障，也不需要「先無故障準備、再帶故障重啟」：
//   - 製造失敗：setFaults(app, ['meals-write'])（共用模組 support/hunger-app.ts）；解除：liftFaults(app)。
//     main 每次寫入餐點庫時重新取值（§4.2.1），故障讓寫完暫存檔後的 rename 失敗：刪暫存檔、原檔不變、回報 write-failed。
//   - 不再使用唯讀屬性、目錄權限（§4.3.2），所以關閉 App 前不必解除封鎖；關閉 App 後故障（只存在於該次執行的 process.env）也隨之消失。
//
// 假設（Issue 未明確定義，採最保守寫法；見 QA 回報的「契約缺口」）：
//  - 時段分頁沿用 #11（role 為 tab、面板標題「〇〇的餐點」）；新增餐點沿用 #12（dialog「新增餐點」、textbox「餐點名稱」、
//    時段 checkbox、button「＋ 新增」）；清單列＝role 為 listitem 的元素；「轉盤！／再轉一次」按鈕與 aria-live「〇〇就吃：名稱」沿用 #13；
//    不足彈窗與頁內提示沿用 #14。編輯入口「編輯 X」、dialog「編輯餐點」、button「✓ 儲存」沿用 #16；
//    刪除入口「刪除 X」、dialog「刪除「X」？」、button「刪除」沿用 #17；撞名流程 dialog「修改既有餐點」、button「✓ 儲存時段」沿用 #18。
//  - 失敗畫面（Issue §規則）：dialog 的無障礙名稱（標題）失敗前後不變；錯誤框＝dialog 內 role="alert" 的元素，
//    標題文字與內文各是一個文字元素（用 getByText exact 比對）；警示圖示不可靠偵測，不斷言。
//    頁尾按鈕：儲存失敗時主要按鈕（＋ 新增／✓ 儲存／✓ 儲存時段）消失、改為「重試」（圖示不算名稱）；刪除失敗時「刪除」消失、改為「重試刪除」；
//    「取消」保留。「重試」「重試刪除」按下後若再失敗，錯誤框仍在、焦點是否回到重試鈕 Issue 沒寫，所以只在第一次失敗斷言取得焦點。
//  - 刪除失敗內文列出多個時段的連接詞（U-11、契約 §3.2、AC-12）：兩個「A與B」、三個「A、B與C」、四個「早餐、午餐、晚餐與宵夜」，
//    寬版與窄版都適用；時段依 早餐、午餐、晚餐、宵夜 順序列出。joinLabels() 實作這個規則，AC-12 另以逐字字串斷言，不單靠 helper。
//  - 「資料沒有變更」的判定：資料檔位元組與失敗前完全相同、資料目錄沒有暫存檔、各時段計數與清單與失敗前相同。
//    資料檔 JSON 結構與暫存檔名稱 Issue 未定義：測試不假設結構（只蒐集字串值），暫存檔以「資料目錄中除了 hunger-meals.json 以外
//    名稱含 hunger／meals 或副檔名像暫存檔的項目」判定（同 #12、#17）。
//  - 失敗畫面顯示期間，背景的分頁、清單可能被標成 aria-hidden：這段時間讀計數與清單改用不依賴 ARIA 的選擇器
//    （[role="tab"]、[role="listitem"]／li，且排除對話框內的元素）。
//  - AC-5 的「只有固定文字」：錯誤框扣掉 Issue 規定的標題與內文後不得剩下任何文字；整個對話框（含隱藏文字與
//    title／aria-label 等屬性）不得出現錯誤代碼（E 開頭大寫，如 EPERM、EBUSY）、例外字樣、堆疊、檔案路徑（磁碟機代號、
//    userData 路徑、暫存目錄、家目錄、使用者名稱、hunger-meals、.json、.tmp、AppData）。
//  - AC-6：以 `BrowserWindow.setSize(480, 600)` 設定含框架的外框（#10「測試工具契約」；setContentSize 才是內容區）。
//    為了不依賴 #27 的主畫面窄版版面：先在桌面寬度開啟並填好表單（或刪除確認框），再縮小視窗，之後才按「新增」「刪除」讓失敗發生在窄版。
//    「頁面只出現垂直捲軸」只檢查對話框（對話框內任何元素沒有水平溢出）；主畫面的窄版版面屬 #27，不在本檔斷言。
//    對話框共用窄版規則（Issue #12）：寬 = 內容寬 − 32、最大高 = 內容高 − 32、置中；標題列與底部按鈕列固定、中間內容在對話框內垂直捲動。
//    「錯誤框在可捲動內容區最上方」＝錯誤框的最近可垂直捲動祖先（overflow-y 為 auto／scroll、且不是對話框本身）存在，
//    錯誤框是該區塊內最上面的內容，「取消」「重試」「重試刪除」不在該區塊內（固定在底部）。
//  - 錯誤框內文的寬窄版（followups Q-20，DC-05＝B、契約 §6.2.6）：依「當下」的 W（window.innerWidth）< 640 擇一，
//    expectSaveFailed／expectDeleteFailed 讀 innerWidth 決定期望的固定文字，另一組不得出現；AC-5 在 1280 寬度跑，斷言寬版；
//    AC-6 在外框 480×600 跑，斷言窄版。
//  - AC-11（DC-06＝A）：刪除失敗時確認框其餘內容不變——說明、時段標籤、各時段的「刪除後〇〇只剩 N 個，還差 M 個才能轉盤」、
//    「只想讓它離開某個時段？請改用「編輯」取消勾選。」都沿用 #17 的文字，失敗前後都在；錯誤框在確認框最上方（說明之上）。
//  - G5：作為結果的餐點被編輯或刪除並「成功」時，該結果清除（PRD G5）；寫入失敗時結果必須維持。減少動畫時結果立即出現（沿用 #13、#16）。
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { expect, test } from '@playwright/test';
import type { ElectronApplication, Locator, Page } from '@playwright/test';
import { LABELS, closeApp, launchApp, liftFaults, setFaults } from './support/hunger-app';
import type { Label, Launched, MealSeed } from './support/hunger-app';

const SPIN = '轉盤！';
const MEALS_FILE = 'hunger-meals.json';

// Issue「規則或規格」規定的固定文字
const SAVE_FAILED_TITLE = '儲存失敗，資料沒有變更';
const SAVE_FAILED_BODY = '無法寫入這台電腦的資料檔。你輸入的內容都還在，可以按「重試」再存一次，或按「取消」放棄。';
// 對話框窄版（契約 §6.2.6：W = window.innerWidth < 640）的內文，逐字取自設計稿 49、51（followups Q-20，DC-05＝B）
const SAVE_FAILED_BODY_NARROW = '你輸入的內容還在。可以按「重試」再存一次，或取消。';
const DELETE_FAILED_TITLE = '刪除失敗，資料沒有變更';

// 「仍在…」的時段連接詞（契約 §3.2、U-11，寬版與窄版都適用）：1 個「A」、2 個「A與B」、3 個「A、B與C」、4 個「早餐、午餐、晚餐與宵夜」
function joinLabels(labels: readonly Label[]): string {
  if (labels.length <= 2) return labels.join('與');
  return `${labels.slice(0, -1).join('、')}與${labels[labels.length - 1]}`;
}

function deleteFailedBody(name: string, labels: readonly Label[]): string {
  return `無法寫入這台電腦的資料檔，「${name}」仍在${joinLabels(labels)}。可以再試一次，或取消。`;
}

function deleteFailedBodyNarrow(name: string, labels: readonly Label[]): string {
  return `「${name}」仍在${joinLabels(labels)}。可以重試，或取消。`;
}

// 刪除確認框的其餘內容（#17；DC-06＝A：寫入失敗時全部照常顯示）
const DELETE_DESCRIPTION = '會從整個餐點庫刪除，以下所有時段都會同時移除它：';
const ONLY_REMOVE_NOTE = '只想讓它離開某個時段？請改用「編輯」取消勾選。';

interface Size {
  width: number;
  height: number;
}
const WIDE: Size = { width: 1280, height: 800 };

// ---------- 啟動與準備初始狀態（唯一入口） ----------

interface LaunchPlan {
  // 依建立順序排列的餐點（建立時間順序＝清單順序）；沿用 userDataDir 重開時給空陣列＝不重寫餐點庫
  meals: readonly MealSeed[];
  // 視窗內容區尺寸；預設 1280×800
  size?: Size;
  // 啟動完成後停在哪個時段；預設為第一個餐點的第一個時段（沒有餐點、也沒指定時不切換）
  tab?: Label;
  // 沿用既有的 userData 目錄（重開 App 用）；不指定就建立全新的暫存目錄
  userDataDir?: string;
}

// 啟動 App 並準備初始狀態：餐點以種子寫入，經共用 launchApp(plan) 啟動。
async function launchWithMeals(plan: LaunchPlan): Promise<Launched> {
  const size = plan.size ?? WIDE;
  return launchApp({
    // 重開（沿用目錄、meals 為空）不能重寫餐點庫：不給 meals 就是「沿用現有檔案」
    meals: plan.userDataDir !== undefined && plan.meals.length === 0 ? undefined : plan.meals,
    tab: plan.tab,
    userDataDir: plan.userDataDir,
    size: { kind: 'content', width: size.width, height: size.height },
  });
}

// 只關閉 App，不刪目錄（需要重開的測試用）
async function closeOnly({ app }: Launched): Promise<void> {
  await app.close().catch(() => undefined);
}

async function resizeContent(app: ElectronApplication, page: Page, size: Size): Promise<void> {
  await app.evaluate(({ BrowserWindow }, s) => {
    BrowserWindow.getAllWindows()[0].setContentSize(s.width, s.height);
  }, size);
  await expect
    .poll(() => page.evaluate(() => [window.innerWidth, window.innerHeight]), { message: '內容區尺寸應等於設定值' })
    .toEqual([size.width, size.height]);
}

// ---------- #14 的不足彈窗 ----------

function popupOf(page: Page): Locator {
  return page.getByRole('dialog', { name: /(早餐|午餐|晚餐|宵夜)還不能轉盤/ });
}

// 若出現（切到或開啟時停在不足 3 個的時段）就按「稍後再說」；沒出現就直接回傳。
async function dismissNotEnoughPopup(page: Page): Promise<void> {
  const popup = popupOf(page);
  try {
    await popup.waitFor({ state: 'visible', timeout: 1000 });
  } catch {
    return;
  }
  await popup.getByRole('button', { name: '稍後再說', exact: true }).click();
  await expect(popup).toBeHidden();
}

// 彈窗若會出現，在畫面更新的同一時間就會出現；多等一下再確認沒有彈窗
async function expectNoPopup(page: Page, message: string): Promise<void> {
  await page.waitForTimeout(300);
  await expect(popupOf(page), message).toHaveCount(0);
}

// ---------- 分頁、清單與計數 ----------

// 不依賴 ARIA 可及性樹：失敗畫面開著時，背景可能被標成 aria-hidden（見檔頭假設）
function tabOf(page: Page, label: Label): Locator {
  return page.locator('[role="tab"]').filter({ hasText: label });
}

// 切到指定時段；若跳出不足彈窗就關掉（不論這次開啟是否跳過）
async function selectTab(page: Page, label: Label): Promise<void> {
  await tabOf(page, label).click();
  await dismissNotEnoughPopup(page);
  await expect(page.getByText(`${label}的餐點`, { exact: true })).toBeVisible();
}

// 切到「已知有 3 個以上餐點」的時段：嚴格要求不跳窗
async function selectEnoughTab(page: Page, label: Label): Promise<void> {
  await tabOf(page, label).click();
  await expect(page.getByText(`${label}的餐點`, { exact: true })).toBeVisible();
  await expectNoPopup(page, `切到餐點足夠的「${label}」不應跳窗`);
}

// 目前時段清單由上往下的餐點列文字（含時段標籤），不含對話框內的清單
async function rowTexts(page: Page): Promise<string[]> {
  return page
    .locator('[role="listitem"], li')
    .evaluateAll((rows) =>
      rows.filter((row) => row.closest('[role="dialog"], dialog') === null).map((row) => (row.textContent ?? '').trim()),
    );
}

// 目前時段清單由上往下的餐點名稱（去掉列上的時段標籤文字）
async function rowNames(page: Page): Promise<string[]> {
  return (await rowTexts(page)).map((text) => text.replace(/(早餐|午餐|晚餐|宵夜)/g, ''));
}

// 時段分頁上的計數徽章（分頁文字裡最後一組數字）
async function badgeCount(page: Page, label: Label): Promise<number | null> {
  return tabOf(page, label).evaluate((el) => {
    const matches = (el.textContent ?? '').match(/\d+/g);
    return matches === null ? null : Number(matches[matches.length - 1]);
  });
}

async function badgeCounts(page: Page): Promise<Record<Label, number | null>> {
  return {
    早餐: await badgeCount(page, '早餐'),
    午餐: await badgeCount(page, '午餐'),
    晚餐: await badgeCount(page, '晚餐'),
    宵夜: await badgeCount(page, '宵夜'),
  };
}

interface TabView {
  badge: number | null;
  subtitle: string | null;
  rows: string[];
}

// 目前時段的畫面：計數、副標與清單列文字（含順序與時段標籤）
async function currentView(page: Page, label: Label): Promise<TabView> {
  const subtitleLocator = page.getByText(/^\d+ 個・依新增時間排序$/);
  const subtitle = (await subtitleLocator.count()) === 1 ? await subtitleLocator.first().innerText() : null;
  return { badge: await badgeCount(page, label), subtitle, rows: await rowTexts(page) };
}

// 整個餐點庫的畫面快照（每個時段切過去看一遍；彈窗寬鬆處理）。只能在沒有對話框時呼叫。
async function snapshotUi(page: Page): Promise<Record<Label, TabView>> {
  const result = {} as Record<Label, TabView>;
  for (const label of LABELS) {
    await selectTab(page, label);
    result[label] = await currentView(page, label);
  }
  return result;
}

// ---------- 資料檔 ----------

// 讀取資料檔（Issue 規定固定檔名 hunger-meals.json，位於 userData 根目錄）；不存在時回傳 null
function readMealsBytes(userDataDir: string): Buffer | null {
  const file = path.join(userDataDir, MEALS_FILE);
  return fs.existsSync(file) ? fs.readFileSync(file) : null;
}

function readMealsJson(userDataDir: string): unknown {
  const bytes = readMealsBytes(userDataDir);
  return bytes === null ? null : (JSON.parse(bytes.toString('utf8')) as unknown);
}

function sameBytes(userDataDir: string, expected: Buffer | null): boolean {
  return readMealsBytes(userDataDir)?.equals(expected ?? Buffer.alloc(0)) ?? false;
}

// 蒐集 JSON 內所有字串值（不假設 JSON 結構）
function collectStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) for (const item of value) collectStrings(item, out);
  else if (value !== null && typeof value === 'object') for (const item of Object.values(value)) collectStrings(item, out);
  return out;
}

// 契約 §2.7：App 的檔案名稱。正式檔（§2.7.1）、舊檔（§2.7.2，錨定完整比對）、暫存檔（§2.6.2：`<正式檔名>.<pid>-<8 位小寫十六進位>.tmp`）
const OFFICIAL_FILES: readonly string[] = [MEALS_FILE, 'hunger-settings.json', 'hunger-map-log.json'];
const OLD_FILE_RE = /^hunger-(meals|map-log)\.corrupt-\d{8}-\d{6}(-\d+)?\.json$/;
const TEMP_FILE_RE = /^hunger-(meals|settings|map-log)\.json\.\d+-[0-9a-f]{8}\.tmp$/;

// 資料目錄中 App 的殘留（契約 §2.7.3、§2.7.4）：符合暫存檔正規表示式的項目，以及任何以 hunger- 開頭、但不是正式檔或舊檔的項目。
// Chromium 自己的項目（Cache、Local Storage、Preferences 等）不屬於 App 資料，不算殘留（§2.7.4）。
function strayTempEntries(userDataDir: string): string[] {
  return fs
    .readdirSync(userDataDir)
    .filter(
      (name) => TEMP_FILE_RE.test(name) || (name.startsWith('hunger-') && !OFFICIAL_FILES.includes(name) && !OLD_FILE_RE.test(name)),
    );
}

// 「失敗前」的狀態：整個餐點庫的畫面、目前時段的計數與清單、資料檔位元組
interface Baseline {
  ui: Record<Label, TabView>;
  tab: Label;
  badges: Record<Label, number | null>;
  rows: string[];
  bytes: Buffer;
}

// 擷取失敗前的狀態（沒有對話框時呼叫；結束時停在 tab）
async function captureBaseline(page: Page, userDataDir: string, tab: Label): Promise<Baseline> {
  const ui = await snapshotUi(page);
  await selectTab(page, tab);
  const bytes = readMealsBytes(userDataDir);
  expect(bytes, '失敗前應已有資料檔').not.toBeNull();
  return { ui, tab, badges: await badgeCounts(page), rows: await rowNames(page), bytes: bytes ?? Buffer.alloc(0) };
}

// 失敗畫面還開著時：計數、目前時段清單、資料檔都與失敗前相同，資料目錄沒有暫存檔
async function expectUnchangedWhileOpen(page: Page, userDataDir: string, baseline: Baseline, where: string): Promise<void> {
  expect(await badgeCounts(page), `${where}：各時段數量不變`).toEqual(baseline.badges);
  expect(await rowNames(page), `${where}：清單不變`).toEqual(baseline.rows);
  expect(sameBytes(userDataDir, baseline.bytes), `${where}：資料檔位元組不得改變`).toBe(true);
  expect(strayTempEntries(userDataDir), `${where}：不得留下暫存檔`).toEqual([]);
}

// 失敗畫面關閉後：每個時段的計數、清單與資料檔都與失敗前相同。結束時停在 baseline.tab。
async function expectUnchangedAfterClose(page: Page, userDataDir: string, baseline: Baseline, where: string): Promise<void> {
  expect(await snapshotUi(page), `${where}：整個餐點庫的畫面與失敗前相同`).toEqual(baseline.ui);
  await selectTab(page, baseline.tab);
  expect(sameBytes(userDataDir, baseline.bytes), `${where}：資料檔位元組不得改變`).toBe(true);
  expect(strayTempEntries(userDataDir), `${where}：不得留下暫存檔`).toEqual([]);
}

// ---------- 表單：新增、撞名修改、編輯 ----------

function formDialog(page: Page): Locator {
  return page.getByRole('dialog', { name: /^(新增餐點|修改既有餐點)$/ });
}

function editDialogOf(page: Page): Locator {
  return page.getByRole('dialog', { name: '編輯餐點' });
}

function nameInput(dialog: Locator): Locator {
  return dialog.getByRole('textbox', { name: '餐點名稱' });
}

// 時段 checkbox：名稱容許帶有「新加」（撞名狀態下標籤在 label 內時會被算進無障礙名稱）
function periodBox(dialog: Locator, label: Label): Locator {
  return dialog.getByRole('checkbox', { name: new RegExp(`^${label}(\\s*新加)?$`) });
}

async function setPeriods(dialog: Locator, periods: readonly Label[]): Promise<void> {
  for (const label of LABELS) {
    await periodBox(dialog, label).setChecked(periods.includes(label));
  }
}

async function checkedPeriods(dialog: Locator): Promise<Label[]> {
  const result: Label[] = [];
  for (const label of LABELS) {
    if (await periodBox(dialog, label).isChecked()) result.push(label);
  }
  return result;
}

function addButton(dialog: Locator): Locator {
  return dialog.getByRole('button', { name: /^[＋+]?\s*新增$/ });
}

function saveEditButton(dialog: Locator): Locator {
  return dialog.getByRole('button', { name: /^[✓✔]?\s*儲存$/ });
}

function savePeriodsButton(dialog: Locator): Locator {
  return dialog.getByRole('button', { name: /^[✓✔]?\s*儲存時段$/ });
}

function cancelButton(dialog: Locator): Locator {
  return dialog.getByRole('button', { name: '取消', exact: true });
}

// 失敗畫面的「重試」（圖示不算名稱，但容許名稱帶有重試符號）
function retryButton(dialog: Locator): Locator {
  return dialog.getByRole('button', { name: /^[↻⟳]?\s*重試$/ });
}

function retryDeleteButton(dialog: Locator): Locator {
  return dialog.getByRole('button', { name: /^[↻⟳]?\s*重試刪除$/ });
}

// 在目前正在看的時段開啟新增表單（尚未輸入）
async function openAdd(page: Page): Promise<Locator> {
  await page.getByRole('button', { name: '新增餐點', exact: true }).click();
  const dialog = formDialog(page);
  await expect(dialog).toBeVisible();
  return dialog;
}

// 開啟某個餐點的編輯表單（餐點必須在目前時段的清單中）
async function openEdit(page: Page, name: string): Promise<Locator> {
  await page.getByRole('button', { name: `編輯 ${name}`, exact: true }).click();
  const dialog = editDialogOf(page);
  await expect(dialog).toBeVisible();
  return dialog;
}

// ---------- 刪除確認 ----------

function deleteDialogOf(page: Page, name: string): Locator {
  return page.getByRole('dialog', { name: `刪除「${name}」？` });
}

function confirmDeleteButton(dialog: Locator): Locator {
  return dialog.getByRole('button', { name: '刪除', exact: true });
}

// 開啟某個餐點的刪除確認（餐點必須在目前時段的清單中）
async function openDelete(page: Page, name: string): Promise<Locator> {
  await page.getByRole('button', { name: `刪除 ${name}`, exact: true }).click();
  const dialog = deleteDialogOf(page, name);
  await expect(dialog).toBeVisible();
  return dialog;
}

// ---------- 失敗畫面的斷言 ----------

// 對話框是否為窄版（契約 §6.2.6：W = window.innerWidth < 640，依「當下」的 W 判定）
async function isNarrowDialog(page: Page): Promise<boolean> {
  return page.evaluate(() => window.innerWidth < 640);
}

// 儲存失敗（新增、編輯、撞名儲存時段）：表單保持開啟，頂部有錯誤框，頁尾改為「取消」「重試」且重試取得焦點，原本的主要按鈕消失。
// 錯誤框內文依當下的 W 擇一：寬版 SAVE_FAILED_BODY、窄版 SAVE_FAILED_BODY_NARROW（另一組不得出現）
async function expectSaveFailed(dialog: Locator, primary: Locator): Promise<void> {
  const narrow = await isNarrowDialog(dialog.page());
  const alert = dialog.getByRole('alert');
  await expect(alert, '表單頂部應出現錯誤框（role="alert"）').toHaveCount(1);
  await expect(alert.getByText(SAVE_FAILED_TITLE, { exact: true })).toBeVisible();
  await expect(alert.getByText(narrow ? SAVE_FAILED_BODY_NARROW : SAVE_FAILED_BODY, { exact: true }), narrow ? '窄版內文' : '寬版內文').toBeVisible();
  await expect(alert.getByText(narrow ? SAVE_FAILED_BODY : SAVE_FAILED_BODY_NARROW, { exact: true }), '另一組內文不得出現').toHaveCount(0);
  await expect(cancelButton(dialog)).toBeVisible();
  await expect(retryButton(dialog)).toBeVisible();
  await expect(retryButton(dialog), '「重試」應取得焦點').toBeFocused();
  await expect(primary, '原本的主要按鈕應改為「重試」').toHaveCount(0);
}

// 刪除失敗：確認對話框保留，加錯誤框，頁尾改為「取消」「重試刪除」且重試刪除取得焦點，「刪除」消失。
// 錯誤框內文依當下的 W 擇一：寬版 deleteFailedBody、窄版 deleteFailedBodyNarrow（另一組不得出現）
async function expectDeleteFailed(dialog: Locator, name: string, labels: readonly Label[]): Promise<void> {
  const narrow = await isNarrowDialog(dialog.page());
  const alert = dialog.getByRole('alert');
  await expect(alert, '確認對話框內應出現錯誤框（role="alert"）').toHaveCount(1);
  await expect(alert.getByText(DELETE_FAILED_TITLE, { exact: true })).toBeVisible();
  await expect(
    alert.getByText(narrow ? deleteFailedBodyNarrow(name, labels) : deleteFailedBody(name, labels), { exact: true }),
    narrow ? '窄版內文' : '寬版內文',
  ).toBeVisible();
  await expect(
    alert.getByText(narrow ? deleteFailedBody(name, labels) : deleteFailedBodyNarrow(name, labels), { exact: true }),
    '另一組內文不得出現',
  ).toHaveCount(0);
  await expect(cancelButton(dialog)).toBeVisible();
  await expect(retryDeleteButton(dialog)).toBeVisible();
  await expect(retryDeleteButton(dialog), '「重試刪除」應取得焦點').toBeFocused();
  await expect(confirmDeleteButton(dialog), '原本的「刪除」應改為「重試刪除」').toHaveCount(0);
}

// 重試後仍失敗：表單（確認框）維持開啟、錯誤框仍在。多等一下，確認不是「還沒處理完」。
async function expectStillFailed(page: Page, dialog: Locator, title: string): Promise<void> {
  await page.waitForTimeout(300);
  await expect(dialog, '重試仍失敗時對話框應維持開啟').toBeVisible();
  const alert = dialog.getByRole('alert');
  await expect(alert).toHaveCount(1);
  await expect(alert.getByText(title, { exact: true })).toBeVisible();
}

// 表單保留使用者輸入：名稱與勾選完全相同
async function expectFormKept(dialog: Locator, name: string, periods: readonly Label[]): Promise<void> {
  await expect(nameInput(dialog), '名稱應完整保留').toHaveValue(name);
  expect(await checkedPeriods(dialog), '時段勾選應完整保留').toEqual(periods);
}

// 錯誤框在表單頂部：整個錯誤框位於名稱欄上方
async function expectAlertAboveField(dialog: Locator): Promise<void> {
  const alertBox = await dialog.getByRole('alert').boundingBox();
  const fieldBox = await nameInput(dialog).boundingBox();
  expect(alertBox, '錯誤框應有版面').not.toBeNull();
  expect(fieldBox, '名稱欄應有版面').not.toBeNull();
  expect((alertBox?.y ?? 0) + (alertBox?.height ?? 0), '錯誤框應在名稱欄上方').toBeLessThanOrEqual((fieldBox?.y ?? -1) + 1);
}

// ---------- 錯誤訊息只有固定文字（AC-5） ----------

// 不得出現在對話框裡的內容（錯誤代碼、例外、堆疊、路徑）
const LEAK_PATTERNS: readonly { name: string; pattern: RegExp }[] = [
  { name: '錯誤代碼（如 EPERM、EBUSY）', pattern: /\bE[A-Z]{2,}\b/ },
  { name: '例外或錯誤字樣', pattern: /errno|exception|\bError\b|\bstack\b/i },
  { name: '堆疊', pattern: /\bat\s+\S+.*:\d+:\d+|\.(?:js|ts|mjs):\d+/ },
  { name: '檔案路徑', pattern: /[A-Za-z]:[\\/]|\\\\|(?:^|[\s"'「])\/(?:tmp|home|Users|var|private)\b|AppData|node_modules|hunger-meals|\.json\b|\.tmp\b/i },
];

function normalize(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

// 對話框內所有可能被看到或讀到的文字：整個 textContent（含隱藏文字）加上 title／aria-label 等屬性值
async function allTextOf(dialog: Locator): Promise<string[]> {
  return dialog.evaluate((root) => {
    const texts: string[] = [root.textContent ?? ''];
    for (const el of [root, ...Array.from(root.querySelectorAll('*'))]) {
      for (const attribute of ['title', 'aria-label', 'aria-description', 'alt']) {
        const value = el.getAttribute(attribute);
        if (value !== null) texts.push(value);
      }
    }
    return texts;
  });
}

function dynamicLeaks(userDataDir: string): string[] {
  const values = [userDataDir, path.basename(userDataDir), os.tmpdir(), os.homedir()];
  try {
    values.push(os.userInfo().username);
  } catch {
    // 取不到使用者名稱就略過這一項
  }
  return values.filter((value) => value.length >= 3);
}

// 錯誤框扣掉固定文字後不得有任何文字；整個對話框不得出現任何錯誤代碼、例外訊息或路徑
async function expectOnlyFixedText(dialog: Locator, fixed: readonly string[], userDataDir: string, where: string): Promise<void> {
  let rest = normalize(await dialog.getByRole('alert').innerText());
  for (const piece of fixed) rest = rest.replace(normalize(piece), '');
  expect(normalize(rest), `${where}：錯誤框只應有固定文字`).toBe('');

  const texts = await allTextOf(dialog);
  for (const text of texts) {
    for (const { name, pattern } of LEAK_PATTERNS) {
      expect(text, `${where}：對話框不應出現${name}`).not.toMatch(pattern);
    }
    for (const value of dynamicLeaks(userDataDir)) {
      expect(text.toLowerCase(), `${where}：對話框不應出現「${value}」`).not.toContain(value.toLowerCase());
    }
  }
}

// ---------- 轉盤結果（沿用 #13 的假設） ----------

interface MealResult {
  label: string;
  name: string;
}

// 讀取 aria-live 區域朗讀的結果「〇〇就吃：名稱」；沒有結果時回傳 null
async function readResult(page: Page): Promise<MealResult | null> {
  const texts = await page
    .locator('[aria-live="polite"]')
    .evaluateAll((elements) => elements.map((element) => (element.textContent ?? '').trim()));
  for (const text of texts) {
    const match = /^(早餐|午餐|晚餐|宵夜)就吃\s*[：:]?\s*(.+)$/s.exec(text);
    if (match !== null) return { label: match[1], name: match[2].trim() };
  }
  return null;
}

// ---------- 窄版（AC-6） ----------

interface View {
  innerWidth: number;
  innerHeight: number;
  clientWidth: number;
}

// 把視窗外框設為 480×600（BrowserWindow.setSize 指含標題列與框線的外框），回傳縮小後的內容區尺寸
async function shrinkToNarrow(app: ElectronApplication, page: Page): Promise<View> {
  const size = await app.evaluate(({ BrowserWindow }) => {
    const win = BrowserWindow.getAllWindows()[0];
    if (win.isMaximized()) win.unmaximize();
    win.setSize(480, 600);
    return win.getSize();
  });
  expect(size).toEqual([480, 600]);
  await expect.poll(() => page.evaluate(() => window.innerWidth), { message: '視窗縮小後 renderer 的寬度應小於 480' }).toBeLessThan(480);
  const view = await page.evaluate(() => ({
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
    // 「視窗內容寬度」：有垂直捲軸時 documentElement.clientWidth 比 innerWidth 小，兩種算法都接受
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(view.innerWidth).toBeGreaterThan(400);
  expect(view.innerHeight).toBeLessThan(600);
  return view;
}

// 對話框內不出現水平捲軸、內容不超出對話框（回傳有問題的元素描述；空陣列＝沒問題）。
// 只檢查對話框：主畫面的窄版版面屬 #27，不在本 Issue 範圍。
async function horizontalOverflow(dialog: Locator): Promise<string[]> {
  return dialog.evaluate((root) => {
    const problems: string[] = [];
    const dialogRect = root.getBoundingClientRect();
    for (const el of [root, ...Array.from(root.querySelectorAll('*'))]) {
      if (el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1) {
        problems.push(`${el.tagName.toLowerCase()} scrollWidth ${el.scrollWidth} > clientWidth ${el.clientWidth}`);
      }
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && (r.right > dialogRect.right + 1 || r.left < dialogRect.left - 1)) {
        problems.push(`${el.tagName.toLowerCase()} 超出對話框左右邊界（${Math.round(r.left)}–${Math.round(r.right)}）`);
      }
    }
    return problems;
  });
}

// 對話框遵守共用窄版規則：寬 = 內容寬 − 32、置中、最大高 = 內容高 − 32，且沒有水平溢出
async function expectNarrowDialog(dialog: Locator, view: View, where: string): Promise<void> {
  await expect(dialog).toBeVisible();
  const g = await dialog.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom };
  });
  expect(
    Math.min(Math.abs(g.width - (view.innerWidth - 32)), Math.abs(g.width - (view.clientWidth - 32))),
    `${where}：對話框寬 ${g.width}，內容寬 ${view.innerWidth}（扣除捲軸 ${view.clientWidth}）`,
  ).toBeLessThanOrEqual(2);
  expect(g.x, `${where}：不超出左邊`).toBeGreaterThanOrEqual(0);
  expect(g.right, `${where}：不超出右邊`).toBeLessThanOrEqual(view.innerWidth);
  expect(g.height, `${where}：最大高 = 內容高 − 32`).toBeLessThanOrEqual(view.innerHeight - 32 + 1);
  expect(g.bottom, `${where}：不超出下緣`).toBeLessThanOrEqual(view.innerHeight);
  expect(Math.abs(g.x + g.width / 2 - view.innerWidth / 2), `${where}：水平置中`).toBeLessThanOrEqual(2);
  expect(Math.abs(g.y + g.height / 2 - view.innerHeight / 2), `${where}：垂直置中`).toBeLessThanOrEqual(2);
  expect(await horizontalOverflow(dialog), `${where}：對話框內不得有水平捲軸或水平溢出`).toEqual([]);
}

interface ErrorLayout {
  hasScroller: boolean;
  alertIsTopmost: boolean;
  alertGapToTop: number;
  footerButtons: number;
  footerInsideScroller: number;
}

// 錯誤框的版面：最近的可垂直捲動祖先（不含對話框本身）、錯誤框是否為其中最上面的內容、頁尾按鈕是否在捲動區塊外
async function errorLayout(dialog: Locator): Promise<ErrorLayout> {
  return dialog.evaluate((root) => {
    const empty = { hasScroller: false, alertIsTopmost: false, alertGapToTop: Number.NaN, footerButtons: 0, footerInsideScroller: 0 };
    const alert = root.querySelector('[role="alert"]');
    if (alert === null) return empty;
    let scroller: Element | null = alert.parentElement;
    while (scroller !== null && scroller !== root) {
      const overflowY = getComputedStyle(scroller).overflowY;
      if (overflowY === 'auto' || overflowY === 'scroll') break;
      scroller = scroller.parentElement;
    }
    if (scroller === null || scroller === root) return empty;

    const area: Element = scroller;
    const alertRect = alert.getBoundingClientRect();
    const others = Array.from(area.querySelectorAll('*')).filter((el) => !alert.contains(el) && !el.contains(alert));
    const alertIsTopmost = others.every((el) => {
      const r = el.getBoundingClientRect();
      return r.width === 0 || r.height === 0 || r.top >= alertRect.top - 1;
    });
    const footer = Array.from(root.querySelectorAll('button, [role="button"]')).filter((el) => /(取消|重試刪除|重試)$/.test((el.textContent ?? '').trim()));
    return {
      hasScroller: true,
      alertIsTopmost,
      alertGapToTop: alertRect.top - area.getBoundingClientRect().top,
      footerButtons: footer.length,
      footerInsideScroller: footer.filter((el) => area.contains(el)).length,
    };
  });
}

// 元素是否完整落在視窗與所有「會裁切的祖先」之內
async function isFullyInView(locator: Locator): Promise<boolean> {
  return locator.evaluate((el) => {
    const r = el.getBoundingClientRect();
    if (r.top < 0 || r.bottom > window.innerHeight || r.left < 0 || r.right > window.innerWidth) return false;
    for (let cur = el.parentElement; cur !== null; cur = cur.parentElement) {
      const style = getComputedStyle(cur);
      if (/(auto|scroll|hidden|clip)/.test(style.overflowY)) {
        const b = cur.getBoundingClientRect();
        if (r.top < b.top - 1 || r.bottom > b.bottom + 1) return false;
      }
    }
    return true;
  });
}

// 窄版失敗畫面：錯誤框在可捲動內容區最上方，頁尾按鈕固定在底部，所有東西看得到也按得到
async function expectNarrowFailure(dialog: Locator, view: View, interactive: readonly Locator[], footer: readonly Locator[], where: string): Promise<void> {
  const layout = await errorLayout(dialog);
  expect(layout.hasScroller, `${where}：錯誤框應位於對話框內可垂直捲動的內容區`).toBe(true);
  expect(layout.alertIsTopmost, `${where}：錯誤框應是內容區最上面的內容`).toBe(true);
  expect(layout.alertGapToTop, `${where}：錯誤框應貼近內容區頂端（內距內）`).toBeLessThanOrEqual(32);
  expect(layout.footerButtons, `${where}：頁尾應有「取消」與「重試（刪除）」`).toBeGreaterThanOrEqual(2);
  expect(layout.footerInsideScroller, `${where}：頁尾按鈕應固定在底部，不在可捲動的內容區內`).toBe(0);

  expect(await isFullyInView(dialog.getByRole('alert')), `${where}：錯誤框應完整看得到`).toBe(true);
  for (const button of footer) {
    await expect(button).toBeVisible();
    expect(await isFullyInView(button), `${where}：頁尾按鈕應完整看得到（固定在底部）`).toBe(true);
  }
  for (const target of [...interactive, ...footer]) {
    await expect(target).toBeVisible();
    await target.click({ trial: true });
    const box = await target.boundingBox();
    expect(box, `${where}：應有版面`).not.toBeNull();
    expect(box?.x ?? -1, `${where}：不超出左邊`).toBeGreaterThanOrEqual(0);
    expect((box?.x ?? 0) + (box?.width ?? 0), `${where}：不超出右邊`).toBeLessThanOrEqual(view.innerWidth);
    expect((box?.y ?? 0) + (box?.height ?? 0), `${where}：不超出下緣`).toBeLessThanOrEqual(view.innerHeight);
  }
  // 「取消」在左、「重試」在右，同一列
  const cancelBox = await footer[0].boundingBox();
  const retryBox = await footer[1].boundingBox();
  expect(Math.abs((cancelBox?.y ?? 0) - (retryBox?.y ?? 99)), `${where}：「取消」與「重試」同一列`).toBeLessThanOrEqual(4);
  expect(retryBox?.x ?? 0, `${where}：「重試」在「取消」右邊`).toBeGreaterThan(cancelBox?.x ?? 99999);
}

// =====================================================================================================================

test('新增與儲存時段失敗時保留輸入且資料不變', async () => {
  test.setTimeout(150_000);
  const launched = await launchWithMeals({
    meals: [
      { name: '排骨飯', periods: ['午餐'] },
      { name: '雞腿飯', periods: ['午餐'] },
      { name: '炒麵', periods: ['午餐'] },
      { name: '滷肉飯', periods: ['晚餐'] },
    ],
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { app, page, userDataDir } = launched;
    const baseline = await captureBaseline(page, userDataDir, '午餐');
    expect(baseline.badges).toEqual({ 早餐: 0, 午餐: 3, 晚餐: 1, 宵夜: 0 });
    expect(baseline.rows).toEqual(['排骨飯', '雞腿飯', '炒麵']);
    await setFaults(app, ['meals-write']);

    // --- AC-1（一般新增）：勾午餐與晚餐，按「新增」但寫入失敗 ---
    const add = await openAdd(page);
    await nameInput(add).fill('牛肉麵');
    await setPeriods(add, ['午餐', '晚餐']);
    await expect(addButton(add)).toBeEnabled();
    await addButton(add).click();

    await expectSaveFailed(add, addButton(add));
    await expect(page.getByRole('dialog', { name: '新增餐點' }), '表單仍是「新增餐點」且保持開啟').toBeVisible();
    await expectFormKept(add, '牛肉麵', ['午餐', '晚餐']);
    await expectAlertAboveField(add);
    await expectUnchangedWhileOpen(page, userDataDir, baseline, '新增失敗');
    await expect(page.getByText('牛肉麵', { exact: true }), '失敗時畫面（含轉盤）不得出現新餐點').toHaveCount(0);

    // 「取消」放棄：關閉表單，餐點庫維持失敗前內容
    await cancelButton(add).click();
    await expect(add).toBeHidden();
    await expectUnchangedAfterClose(page, userDataDir, baseline, '新增失敗後取消');

    // --- AC-1（撞名流程「儲存時段」）：輸入已存在的「滷肉飯」（只在晚餐），目前時段午餐自動加勾，按「儲存時段」但寫入失敗 ---
    const sameName = await openAdd(page);
    await nameInput(sameName).fill('滷肉飯');
    await expect(page.getByRole('dialog', { name: '修改既有餐點' })).toBeVisible();
    expect(await checkedPeriods(sameName), '撞名狀態自動加勾目前時段').toEqual(['午餐', '晚餐']);
    await expect(savePeriodsButton(sameName)).toBeEnabled();
    await savePeriodsButton(sameName).click();

    await expectSaveFailed(sameName, savePeriodsButton(sameName));
    await expect(page.getByRole('dialog', { name: '修改既有餐點' }), '表單仍是「修改既有餐點」且保持開啟').toBeVisible();
    await expectFormKept(sameName, '滷肉飯', ['午餐', '晚餐']);
    await expectUnchangedWhileOpen(page, userDataDir, baseline, '儲存時段失敗');

    await cancelButton(sameName).click();
    await expect(sameName).toBeHidden();
    // 「滷肉飯」的時段仍只有晚餐（整個餐點庫的畫面與失敗前相同）
    await expectUnchangedAfterClose(page, userDataDir, baseline, '儲存時段失敗後取消');
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('編輯失敗後取消維持原名重試成功套用', async () => {
  test.setTimeout(150_000);
  const launched = await launchWithMeals({
    meals: [
      { name: '牛肉面', periods: ['午餐'] },
      { name: '排骨飯', periods: ['午餐'] },
      { name: '雞腿飯', periods: ['午餐'] },
    ],
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { app, page, userDataDir } = launched;
    const baseline = await captureBaseline(page, userDataDir, '午餐');
    expect(baseline.rows).toEqual(['牛肉面', '排骨飯', '雞腿飯']);
    await setFaults(app, ['meals-write']);

    // --- AC-2 前半：把「牛肉面」改成「牛肉麵」，按儲存但寫入失敗；按「取消」 ---
    const first = await openEdit(page, '牛肉面');
    await nameInput(first).fill('牛肉麵');
    await expect(saveEditButton(first)).toBeEnabled();
    await saveEditButton(first).click();

    await expectSaveFailed(first, saveEditButton(first));
    await expect(editDialogOf(page), '表單仍是「編輯餐點」且保持開啟').toBeVisible();
    await expectFormKept(first, '牛肉麵', ['午餐']);
    await expectAlertAboveField(first);
    await expectUnchangedWhileOpen(page, userDataDir, baseline, '編輯失敗');
    await expect(page.getByText('牛肉麵', { exact: true }), '失敗時畫面不得出現新名稱').toHaveCount(0);

    await cancelButton(first).click();
    await expect(first).toBeHidden();
    expect(await rowNames(page), '按取消後餐點仍是「牛肉面」').toEqual(['牛肉面', '排骨飯', '雞腿飯']);
    await expect(page.getByText('牛肉麵', { exact: true })).toHaveCount(0);
    await expectUnchangedAfterClose(page, userDataDir, baseline, '編輯失敗後取消');

    // 取消後再開：表單回到原名，沒有殘留失敗時的輸入與錯誤框
    const reopened = await openEdit(page, '牛肉面');
    await expect(nameInput(reopened)).toHaveValue('牛肉面');
    await expect(reopened.getByRole('alert')).toHaveCount(0);

    // --- AC-2 後半：再改一次、再失敗；鎖定未解除時按「重試」仍失敗；解除後按「重試」成功 ---
    await nameInput(reopened).fill('牛肉麵');
    await saveEditButton(reopened).click();
    await expectSaveFailed(reopened, saveEditButton(reopened));

    await retryButton(reopened).click();
    await expectStillFailed(page, reopened, SAVE_FAILED_TITLE);
    await expectFormKept(reopened, '牛肉麵', ['午餐']);
    await expectUnchangedWhileOpen(page, userDataDir, baseline, '重試仍失敗');

    await liftFaults(app);
    await retryButton(reopened).click();
    await expect(reopened, '重試成功後表單關閉').toBeHidden();

    // 變成「牛肉麵」，位置與數量不變，舊名稱消失
    expect(await rowNames(page)).toEqual(['牛肉麵', '排骨飯', '雞腿飯']);
    await expect(page.getByText('牛肉面', { exact: true })).toHaveCount(0);
    expect(await badgeCounts(page)).toEqual(baseline.badges);
    await expect
      .poll(() => collectStrings(readMealsJson(userDataDir)), { message: '重試成功後資料檔應含新名稱' })
      .toContain('牛肉麵');
    expect(collectStrings(readMealsJson(userDataDir))).not.toContain('牛肉面');
    expect(strayTempEntries(userDataDir), '不得留下暫存檔').toEqual([]);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('刪除失敗時對話框保留且餐點仍在', async () => {
  test.setTimeout(150_000);
  const launched = await launchWithMeals({
    meals: [
      { name: '漢堡', periods: ['早餐', '宵夜'] },
      { name: '蛋餅', periods: ['早餐'] },
      { name: '吐司', periods: ['早餐'] },
      { name: '飯糰', periods: ['早餐'] },
      { name: '鹹酥雞', periods: ['宵夜'] },
      { name: '滷味', periods: ['宵夜'] },
    ],
    tab: '早餐',
  });
  let cleanupError: unknown;
  try {
    const { app, page, userDataDir } = launched;
    const baseline = await captureBaseline(page, userDataDir, '早餐');
    expect(baseline.badges).toEqual({ 早餐: 4, 午餐: 0, 晚餐: 0, 宵夜: 3 });
    expect(baseline.rows).toEqual(['漢堡', '蛋餅', '吐司', '飯糰']);
    await setFaults(app, ['meals-write']);

    // --- AC-3：確認刪除「漢堡」但寫入失敗 ---
    const dialog = await openDelete(page, '漢堡');
    await expect(confirmDeleteButton(dialog)).toBeEnabled();
    await confirmDeleteButton(dialog).click();

    await expectDeleteFailed(dialog, '漢堡', ['早餐', '宵夜']);
    await expect(deleteDialogOf(page, '漢堡'), '確認對話框仍保留，標題不變').toBeVisible();
    // 「漢堡」仍在早餐與宵夜，數量不變，資料檔沒變
    await expectUnchangedWhileOpen(page, userDataDir, baseline, '刪除失敗');
    expect(await rowNames(page)).toContain('漢堡');

    // 按「取消」：對話框關閉，漢堡在早餐與宵夜都還在，每個時段的數量與清單與失敗前相同
    await cancelButton(dialog).click();
    await expect(dialog).toBeHidden();
    await expectUnchangedAfterClose(page, userDataDir, baseline, '刪除失敗後取消');
    expect(await rowNames(page), '早餐仍有漢堡').toEqual(['漢堡', '蛋餅', '吐司', '飯糰']);
    await selectTab(page, '宵夜');
    expect(await rowNames(page), '宵夜仍有漢堡').toEqual(['漢堡', '鹹酥雞', '滷味']);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('失敗後重開資料為失敗前內容且無暫存檔', async () => {
  test.setTimeout(180_000);
  let current: Launched | null = null;
  let cleanupError: unknown;
  try {
    const first = await launchWithMeals({
      meals: [
        { name: '牛肉面', periods: ['午餐'] },
        { name: '排骨飯', periods: ['午餐'] },
        { name: '雞腿飯', periods: ['午餐'] },
        { name: '漢堡', periods: ['午餐', '宵夜'] },
      ],
      tab: '午餐',
    });
    current = first;
    const { app, page, userDataDir } = first;
    const baseline = await captureBaseline(page, userDataDir, '午餐');
    expect(baseline.badges).toEqual({ 早餐: 0, 午餐: 4, 晚餐: 0, 宵夜: 1 });
    await setFaults(app, ['meals-write']);

    // --- AC-4：新增失敗 → 取消 ---
    const add = await openAdd(page);
    await nameInput(add).fill('炒飯');
    await setPeriods(add, ['午餐']);
    await addButton(add).click();
    await expectSaveFailed(add, addButton(add));
    await cancelButton(add).click();
    await expect(add).toBeHidden();
    expect(sameBytes(userDataDir, baseline.bytes), '新增失敗後資料檔不得改變').toBe(true);
    expect(strayTempEntries(userDataDir), '新增失敗後不得留下暫存檔').toEqual([]);

    // --- 編輯失敗 → 取消 ---
    const edit = await openEdit(page, '牛肉面');
    await nameInput(edit).fill('牛肉麵');
    await saveEditButton(edit).click();
    await expectSaveFailed(edit, saveEditButton(edit));
    await cancelButton(edit).click();
    await expect(edit).toBeHidden();
    expect(sameBytes(userDataDir, baseline.bytes), '編輯失敗後資料檔不得改變').toBe(true);
    expect(strayTempEntries(userDataDir), '編輯失敗後不得留下暫存檔').toEqual([]);

    // --- 刪除失敗 → 取消 ---
    const del = await openDelete(page, '漢堡');
    await confirmDeleteButton(del).click();
    await expectDeleteFailed(del, '漢堡', ['午餐', '宵夜']);
    await cancelButton(del).click();
    await expect(del).toBeHidden();
    expect(sameBytes(userDataDir, baseline.bytes), '刪除失敗後資料檔不得改變').toBe(true);
    expect(strayTempEntries(userDataDir), '刪除失敗後不得留下暫存檔').toEqual([]);

    await expectUnchangedAfterClose(page, userDataDir, baseline, '三種失敗並取消後');

    // --- 關閉 App，再重新開啟 ---
    await closeOnly(first);
    expect(sameBytes(userDataDir, baseline.bytes), '關閉 App 後資料檔位元組與失敗前相同').toBe(true);
    expect(() => readMealsJson(userDataDir), '資料檔可完整解析').not.toThrow();
    const strings = collectStrings(readMealsJson(userDataDir));
    expect(strings).toEqual(expect.arrayContaining(['牛肉面', '排骨飯', '雞腿飯', '漢堡']));
    for (const name of ['炒飯', '牛肉麵']) expect(strings, `資料檔不得含失敗的變更「${name}」`).not.toContain(name);
    expect(strayTempEntries(userDataDir), '資料目錄沒有殘留暫存檔').toEqual([]);

    const second = await launchWithMeals({ meals: [], userDataDir });
    current = second;
    const afterRestart = await snapshotUi(second.page);
    expect(afterRestart, '重開後每個時段的清單、順序、標籤、計數都與失敗前相同').toEqual(baseline.ui);
    expect(sameBytes(userDataDir, baseline.bytes), '只是重開，資料檔位元組不應改變').toBe(true);
    expect(strayTempEntries(userDataDir), '重開後也沒有暫存檔').toEqual([]);
  } finally {
    cleanupError = current === null ? undefined : await closeApp(current);
  }
  if (cleanupError) throw cleanupError;
});

test('錯誤訊息只有固定文字', async () => {
  test.setTimeout(150_000);
  const launched = await launchWithMeals({
    meals: [
      { name: '牛肉面', periods: ['午餐'] },
      { name: '排骨飯', periods: ['午餐'] },
      { name: '雞腿飯', periods: ['午餐'] },
      { name: '滷肉飯', periods: ['晚餐'] },
    ],
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { app, page, userDataDir } = launched;
    await setFaults(app, ['meals-write']);

    // --- AC-5：四種寫入失敗（新增、儲存時段、編輯、刪除）的錯誤框都只有固定文字 ---
    const add = await openAdd(page);
    await nameInput(add).fill('牛肉麵');
    await addButton(add).click();
    await expectSaveFailed(add, addButton(add));
    await expectOnlyFixedText(add, [SAVE_FAILED_TITLE, SAVE_FAILED_BODY], userDataDir, '新增失敗');
    await cancelButton(add).click();
    await expect(add).toBeHidden();

    const sameName = await openAdd(page);
    await nameInput(sameName).fill('滷肉飯');
    await expect(page.getByRole('dialog', { name: '修改既有餐點' })).toBeVisible();
    await savePeriodsButton(sameName).click();
    await expectSaveFailed(sameName, savePeriodsButton(sameName));
    await expectOnlyFixedText(sameName, [SAVE_FAILED_TITLE, SAVE_FAILED_BODY], userDataDir, '儲存時段失敗');
    await cancelButton(sameName).click();
    await expect(sameName).toBeHidden();

    const edit = await openEdit(page, '牛肉面');
    await nameInput(edit).fill('牛肉麵');
    await saveEditButton(edit).click();
    await expectSaveFailed(edit, saveEditButton(edit));
    await expectOnlyFixedText(edit, [SAVE_FAILED_TITLE, SAVE_FAILED_BODY], userDataDir, '編輯失敗');
    // 重試仍失敗後也一樣
    await retryButton(edit).click();
    await expectStillFailed(page, edit, SAVE_FAILED_TITLE);
    await expectOnlyFixedText(edit, [SAVE_FAILED_TITLE, SAVE_FAILED_BODY], userDataDir, '編輯重試仍失敗');
    await cancelButton(edit).click();
    await expect(edit).toBeHidden();

    const del = await openDelete(page, '排骨飯');
    await confirmDeleteButton(del).click();
    await expectDeleteFailed(del, '排骨飯', ['午餐']);
    await expectOnlyFixedText(del, [DELETE_FAILED_TITLE, deleteFailedBody('排骨飯', ['午餐'])], userDataDir, '刪除失敗');
    await retryDeleteButton(del).click();
    await expectStillFailed(page, del, DELETE_FAILED_TITLE);
    await expectOnlyFixedText(del, [DELETE_FAILED_TITLE, deleteFailedBody('排骨飯', ['午餐'])], userDataDir, '刪除重試仍失敗');
    await cancelButton(del).click();
    await expect(del).toBeHidden();
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('窄版儲存與刪除失敗畫面完整顯示', async () => {
  test.setTimeout(180_000);
  const launched = await launchWithMeals({
    meals: [
      { name: '排骨飯', periods: ['午餐'] },
      { name: '雞腿飯', periods: ['午餐'] },
      { name: '炒麵', periods: ['午餐'] },
      { name: '鮮蝦餛飩麵', periods: ['午餐', '宵夜'] },
    ],
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { app, page, userDataDir } = launched;
    const baseline = await captureBaseline(page, userDataDir, '午餐');
    await setFaults(app, ['meals-write']);

    // --- AC-6（新增儲存失敗）：先在桌面寬度開啟並填好表單，縮小視窗後才按「新增」 ---
    const longName = '紅燒半筋半肉牛麵';
    const add = await openAdd(page);
    await nameInput(add).fill(longName);
    await setPeriods(add, ['午餐', '晚餐']);
    const view = await shrinkToNarrow(app, page);
    await expectNarrowDialog(add, view, '窄版新增表單');
    await expect(addButton(add)).toBeEnabled();
    await addButton(add).click();

    await expectSaveFailed(add, addButton(add));
    // AC-6：外框 480×600 時錯誤框內文是窄版文字（DC-05＝B；expectSaveFailed 依當下的 W 擇一，這裡再明確斷言一次）
    expect(await isNarrowDialog(page), '外框 480×600 時 W 應小於 640').toBe(true);
    await expect(add.getByRole('alert').getByText(SAVE_FAILED_BODY_NARROW, { exact: true }), '窄版儲存失敗內文').toBeVisible();
    await expectNarrowDialog(add, view, '窄版新增失敗');
    await expectFormKept(add, longName, ['午餐', '晚餐']);
    await expectNarrowFailure(
      add,
      view,
      [nameInput(add), ...LABELS.map((label) => periodBox(add, label))],
      [cancelButton(add), retryButton(add)],
      '窄版新增失敗',
    );
    expect(sameBytes(userDataDir, baseline.bytes), '窄版新增失敗後資料檔不得改變').toBe(true);

    await cancelButton(add).click();
    await expect(add).toBeHidden();

    // --- AC-6（刪除失敗）：回到桌面寬度開啟刪除確認，縮小視窗後才按「刪除」 ---
    await resizeContent(app, page, WIDE);
    const del = await openDelete(page, '鮮蝦餛飩麵');
    const view2 = await shrinkToNarrow(app, page);
    await expectNarrowDialog(del, view2, '窄版刪除確認');
    await expect(confirmDeleteButton(del)).toBeEnabled();
    await confirmDeleteButton(del).click();

    await expectDeleteFailed(del, '鮮蝦餛飩麵', ['午餐', '宵夜']);
    // AC-6：窄版刪除失敗內文（DC-05＝B）
    await expect(
      del.getByRole('alert').getByText(deleteFailedBodyNarrow('鮮蝦餛飩麵', ['午餐', '宵夜']), { exact: true }),
      '窄版刪除失敗內文',
    ).toBeVisible();
    await expectNarrowDialog(del, view2, '窄版刪除失敗');
    await expectNarrowFailure(del, view2, [], [cancelButton(del), retryDeleteButton(del)], '窄版刪除失敗');
    expect(sameBytes(userDataDir, baseline.bytes), '窄版刪除失敗後資料檔不得改變').toBe(true);

    await cancelButton(del).click();
    await expect(del).toBeHidden();
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

// ---------- 額外測試 ----------

test('新增失敗後重試仍失敗再解除後重試成功', async () => {
  test.setTimeout(150_000);
  const launched = await launchWithMeals({
    meals: [
      { name: '排骨飯', periods: ['午餐'] },
      { name: '雞腿飯', periods: ['午餐'] },
      { name: '炒麵', periods: ['午餐'] },
    ],
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { app, page, userDataDir } = launched;
    const baseline = await captureBaseline(page, userDataDir, '午餐');
    await setFaults(app, ['meals-write']);

    const add = await openAdd(page);
    await nameInput(add).fill('牛肉麵');
    await setPeriods(add, ['午餐']);
    await addButton(add).click();
    await expectSaveFailed(add, addButton(add));

    // 鎖定未解除時按「重試」：仍失敗，表單維持開啟、輸入還在、資料不變
    await retryButton(add).click();
    await expectStillFailed(page, add, SAVE_FAILED_TITLE);
    await expectFormKept(add, '牛肉麵', ['午餐']);
    await expectUnchangedWhileOpen(page, userDataDir, baseline, '新增重試仍失敗');

    // 解除後按「重試」：以同樣的內容再寫一次，成功則關閉表單並套用變更
    await liftFaults(app);
    await retryButton(add).click();
    await expect(add, '重試成功後表單關閉').toBeHidden();
    expect(await rowNames(page)).toEqual(['排骨飯', '雞腿飯', '炒麵', '牛肉麵']);
    expect(await badgeCounts(page)).toEqual({ ...baseline.badges, 午餐: 4 });
    await expect
      .poll(() => collectStrings(readMealsJson(userDataDir)), { message: '重試成功後資料檔應含新餐點' })
      .toContain('牛肉麵');
    expect(strayTempEntries(userDataDir), '不得留下暫存檔').toEqual([]);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('刪除失敗後重試仍失敗再解除後重試刪除成功', async () => {
  test.setTimeout(150_000);
  const launched = await launchWithMeals({
    meals: [
      { name: '漢堡', periods: ['早餐', '宵夜'] },
      { name: '蛋餅', periods: ['早餐'] },
      { name: '吐司', periods: ['早餐'] },
      { name: '飯糰', periods: ['早餐'] },
      { name: '鹹酥雞', periods: ['宵夜'] },
      { name: '滷味', periods: ['宵夜'] },
      { name: '蚵仔煎', periods: ['宵夜'] },
    ],
    tab: '早餐',
  });
  let cleanupError: unknown;
  try {
    const { app, page, userDataDir } = launched;
    const baseline = await captureBaseline(page, userDataDir, '早餐');
    expect(baseline.badges).toEqual({ 早餐: 4, 午餐: 0, 晚餐: 0, 宵夜: 4 });
    await setFaults(app, ['meals-write']);

    const dialog = await openDelete(page, '漢堡');
    await confirmDeleteButton(dialog).click();
    await expectDeleteFailed(dialog, '漢堡', ['早餐', '宵夜']);

    // 鎖定未解除時按「重試刪除」：仍失敗，確認框維持開啟、餐點仍在
    await retryDeleteButton(dialog).click();
    await expectStillFailed(page, dialog, DELETE_FAILED_TITLE);
    await expectUnchangedWhileOpen(page, userDataDir, baseline, '刪除重試仍失敗');

    // 解除後按「重試刪除」：成功則關閉確認框，所有時段移除
    await liftFaults(app);
    await retryDeleteButton(dialog).click();
    await expect(dialog, '重試刪除成功後確認框關閉').toBeHidden();
    await expectNoPopup(page, '刪除後早餐仍有 3 個，不應跳窗');
    expect(await rowNames(page)).toEqual(['蛋餅', '吐司', '飯糰']);
    expect(await badgeCounts(page)).toEqual({ 早餐: 3, 午餐: 0, 晚餐: 0, 宵夜: 3 });
    await selectEnoughTab(page, '宵夜');
    expect(await rowNames(page)).toEqual(['鹹酥雞', '滷味', '蚵仔煎']);
    await expect
      .poll(() => collectStrings(readMealsJson(userDataDir)).includes('漢堡'), { message: '重試成功後資料檔不應再有「漢堡」' })
      .toBe(false);
    expect(strayTempEntries(userDataDir), '不得留下暫存檔').toEqual([]);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('刪除失敗文字以文字節點顯示名稱與時段', async () => {
  test.setTimeout(120_000);
  const launched = await launchWithMeals({
    meals: [
      { name: '<i>炸</i>', periods: ['午餐', '宵夜'] },
      { name: '排骨飯', periods: ['午餐'] },
      { name: '雞腿飯', periods: ['午餐'] },
    ],
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { app, page } = launched;
    await setFaults(app, ['meals-write']);

    // SEC-A #3：名稱 `<i>炸</i>`（剛好 8 個字）逐字顯示在錯誤框內，不會被解析成元素
    const dialog = await openDelete(page, '<i>炸</i>');
    await confirmDeleteButton(dialog).click();
    await expectDeleteFailed(dialog, '<i>炸</i>', ['午餐', '宵夜']);
    await expect(dialog.getByRole('alert').locator('i'), '錯誤框內名稱中的 <i> 不得被解析成元素').toHaveCount(0);
    await expect(dialog.locator('i'), '對話框內名稱中的 <i> 不得被解析成元素').toHaveCount(0);
    await cancelButton(dialog).click();
    await expect(dialog).toBeHidden();
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('寫入失敗不清除轉盤結果成功後才清除', async () => {
  test.setTimeout(150_000);
  const launched = await launchWithMeals({
    meals: [
      { name: '排骨飯', periods: ['午餐'] },
      { name: '雞腿飯', periods: ['午餐'] },
      { name: '炒麵', periods: ['午餐'] },
    ],
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { app, page } = launched;

    // 先轉出一個結果（減少動畫時結果立即出現）
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.getByRole('button', { name: SPIN, exact: true }).click();
    const holder: { value: MealResult | null } = { value: null };
    await expect
      .poll(
        async () => {
          holder.value = await readResult(page);
          return holder.value !== null;
        },
        { timeout: 2000, message: '應出現結果「午餐就吃：名稱」' },
      )
      .toBe(true);
    const result = holder.value;
    expect(result?.label).toBe('午餐');
    const name = result?.name ?? '';
    expect(['排骨飯', '雞腿飯', '炒麵']).toContain(name);
    await setFaults(app, ['meals-write']);

    // 編輯作為結果的餐點，寫入失敗：結果必須維持（G5 的清除只在寫入成功後才發生）
    const edit = await openEdit(page, name);
    await nameInput(edit).fill(`${name}2`);
    await saveEditButton(edit).click();
    await expectSaveFailed(edit, saveEditButton(edit));
    expect(await readResult(page), '編輯失敗時結果不得清除').toEqual(result);
    await cancelButton(edit).click();
    await expect(edit).toBeHidden();
    expect(await readResult(page), '編輯失敗並取消後結果仍在').toEqual(result);

    // 刪除作為結果的餐點，寫入失敗：結果必須維持
    const del = await openDelete(page, name);
    await confirmDeleteButton(del).click();
    await expectDeleteFailed(del, name, ['午餐']);
    expect(await readResult(page), '刪除失敗時結果不得清除').toEqual(result);

    // 解除後重試刪除成功：該結果清除（G5）
    await liftFaults(app);
    await retryDeleteButton(del).click();
    await expect(del).toBeHidden();
    await dismissNotEnoughPopup(page); // 午餐剩 2 個，#14 的彈窗可能出現
    await expect
      .poll(() => readResult(page), { timeout: 2000, message: '刪除成功後作為結果的餐點之結果應清除' })
      .toBeNull();
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

// =====================================================================================================================
// AC-11（QA 依裁決 DC-06＝A 新增）

// 確認框的其餘內容（#17）：說明、所屬時段標籤、各時段「刪除後〇〇只剩 N 個，還差 M 個才能轉盤」、「只想讓它離開某個時段？…」提示
async function expectDeleteDialogContent(dialog: Locator, labels: readonly Label[], leftByLabel: Readonly<Partial<Record<Label, number>>>, where: string): Promise<void> {
  await expect(dialog.getByText(DELETE_DESCRIPTION, { exact: true }), `${where}：說明`).toBeVisible();
  for (const label of LABELS) {
    await expect(dialog.getByText(label, { exact: true }), `${where}：時段標籤「${label}」`).toHaveCount(labels.includes(label) ? 1 : 0);
  }
  for (const label of labels) {
    const left = leftByLabel[label] ?? 0;
    await expect(
      dialog.getByText(`刪除後${label}只剩 ${left} 個，還差 ${3 - left} 個才能轉盤`, { exact: true }),
      `${where}：「${label}」不足提醒`,
    ).toBeVisible();
  }
  await expect(dialog.getByText(/^刪除後(早餐|午餐|晚餐|宵夜)只剩 \d+ 個，還差 \d+ 個才能轉盤$/), `${where}：不足提醒共 ${labels.length} 條`).toHaveCount(labels.length);
  await expect(dialog.getByText(ONLY_REMOVE_NOTE, { exact: true }), `${where}：編輯提示`).toBeVisible();
}

// 錯誤框在確認框最上方：整個錯誤框位於說明文字上方
async function expectAlertAboveDescription(dialog: Locator, where: string): Promise<void> {
  const alertBox = await dialog.getByRole('alert').boundingBox();
  const descriptionBox = await dialog.getByText(DELETE_DESCRIPTION, { exact: true }).boundingBox();
  expect(alertBox, `${where}：錯誤框應有版面`).not.toBeNull();
  expect(descriptionBox, `${where}：說明應有版面`).not.toBeNull();
  expect((alertBox?.y ?? 0) + (alertBox?.height ?? 0), `${where}：錯誤框應在說明上方`).toBeLessThanOrEqual((descriptionBox?.y ?? -1) + 1);
}

test('刪除失敗時確認框其餘內容不變', async () => {
  test.setTimeout(180_000);
  // 「漢堡」勾早餐與宵夜，兩個時段各剛好 3 個：刪除後各只剩 2 個、都還差 1 個
  const launched = await launchWithMeals({
    meals: [
      { name: '漢堡', periods: ['早餐', '宵夜'] },
      { name: '蛋餅', periods: ['早餐'] },
      { name: '吐司', periods: ['早餐'] },
      { name: '鹹酥雞', periods: ['宵夜'] },
      { name: '滷味', periods: ['宵夜'] },
    ],
    tab: '早餐',
  });
  let cleanupError: unknown;
  try {
    const { app, page, userDataDir } = launched;
    const baseline = await captureBaseline(page, userDataDir, '早餐');
    expect(baseline.badges).toEqual({ 早餐: 3, 午餐: 0, 晚餐: 0, 宵夜: 3 });
    await setFaults(app, ['meals-write']);
    const left = { 早餐: 2, 宵夜: 2 } as const;

    // --- AC-11（寬版）：失敗前後確認框的其餘內容相同，錯誤框在最上方 ---
    expect(await isNarrowDialog(page), '寬版：W 應不小於 640').toBe(false);
    const wide = await openDelete(page, '漢堡');
    await expectDeleteDialogContent(wide, ['早餐', '宵夜'], left, '寬版失敗前');
    await expect(wide.getByRole('alert'), '失敗前沒有錯誤框').toHaveCount(0);
    await confirmDeleteButton(wide).click();
    await expectDeleteFailed(wide, '漢堡', ['早餐', '宵夜']);
    await expectDeleteDialogContent(wide, ['早餐', '宵夜'], left, '寬版失敗後');
    await expectAlertAboveDescription(wide, '寬版失敗後');
    await expectUnchangedWhileOpen(page, userDataDir, baseline, '寬版刪除失敗');
    await cancelButton(wide).click();
    await expect(wide).toBeHidden();

    // --- AC-11（外框 480×600）：先在寬版開啟確認框再縮小視窗，之後才按「刪除」（契約 §6.2.4） ---
    const narrow = await openDelete(page, '漢堡');
    const view = await shrinkToNarrow(app, page);
    expect(await isNarrowDialog(page), '窄版：W 應小於 640').toBe(true);
    await expectDeleteDialogContent(narrow, ['早餐', '宵夜'], left, '窄版失敗前');
    await expect(narrow.getByRole('alert'), '窄版失敗前沒有錯誤框').toHaveCount(0);
    await expectNarrowDialog(narrow, view, '窄版刪除確認');
    await confirmDeleteButton(narrow).click();
    await expectDeleteFailed(narrow, '漢堡', ['早餐', '宵夜']);
    await expectDeleteDialogContent(narrow, ['早餐', '宵夜'], left, '窄版失敗後');
    await expectAlertAboveDescription(narrow, '窄版失敗後');
    // 窄版的主畫面版面屬 #27，不在本檔斷言：只確認資料檔位元組不變、沒有暫存檔
    expect(sameBytes(userDataDir, baseline.bytes), '窄版刪除失敗後資料檔不得改變').toBe(true);
    expect(strayTempEntries(userDataDir), '窄版刪除失敗後不得留下暫存檔').toEqual([]);
    await cancelButton(narrow).click();
    await expect(narrow).toBeHidden();
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

// =====================================================================================================================
// AC-12（QA 依 U-11、契約 §3.2 補寫）

test('刪除失敗內文以頓號與「與」列出三個以上時段', async () => {
  test.setTimeout(180_000);
  // 「漢堡」勾早餐、午餐、宵夜（三個時段）；「全時段餐」勾四個時段
  const launched = await launchWithMeals({
    meals: [
      { name: '漢堡', periods: ['早餐', '午餐', '宵夜'] },
      { name: '全時段餐', periods: ['早餐', '午餐', '晚餐', '宵夜'] },
    ],
    tab: '早餐',
  });
  let cleanupError: unknown;
  try {
    const { app, page, userDataDir } = launched;
    const baseline = await captureBaseline(page, userDataDir, '早餐');
    expect(baseline.badges).toEqual({ 早餐: 2, 午餐: 2, 晚餐: 1, 宵夜: 2 });
    await setFaults(app, ['meals-write']);

    // --- AC-12（寬版，三個時段）：逐字斷言「早餐、午餐與宵夜」 ---
    expect(await isNarrowDialog(page), '寬版：W 應不小於 640').toBe(false);
    const hamburger = await openDelete(page, '漢堡');
    await confirmDeleteButton(hamburger).click();
    await expectDeleteFailed(hamburger, '漢堡', ['早餐', '午餐', '宵夜']);
    await expect(
      hamburger.getByRole('alert').getByText('無法寫入這台電腦的資料檔，「漢堡」仍在早餐、午餐與宵夜。可以再試一次，或取消。', { exact: true }),
      '寬版三個時段內文',
    ).toBeVisible();
    await expectUnchangedWhileOpen(page, userDataDir, baseline, '寬版三個時段刪除失敗');
    await cancelButton(hamburger).click();
    await expect(hamburger).toBeHidden();

    // --- AC-12（寬版，四個時段）：逐字斷言「早餐、午餐、晚餐與宵夜」 ---
    const all = await openDelete(page, '全時段餐');
    await confirmDeleteButton(all).click();
    await expectDeleteFailed(all, '全時段餐', ['早餐', '午餐', '晚餐', '宵夜']);
    await expect(
      all.getByRole('alert').getByText('無法寫入這台電腦的資料檔，「全時段餐」仍在早餐、午餐、晚餐與宵夜。可以再試一次，或取消。', { exact: true }),
      '寬版四個時段內文',
    ).toBeVisible();
    await expectUnchangedWhileOpen(page, userDataDir, baseline, '寬版四個時段刪除失敗');
    await cancelButton(all).click();
    await expect(all).toBeHidden();

    // --- AC-12（外框 480×600）：先在寬版開啟確認框再縮小視窗，之後才按「刪除」（契約 §6.2.4） ---
    const narrowThree = await openDelete(page, '漢堡');
    await shrinkToNarrow(app, page);
    expect(await isNarrowDialog(page), '窄版：W 應小於 640').toBe(true);
    await confirmDeleteButton(narrowThree).click();
    await expectDeleteFailed(narrowThree, '漢堡', ['早餐', '午餐', '宵夜']);
    await expect(
      narrowThree.getByRole('alert').getByText('「漢堡」仍在早餐、午餐與宵夜。可以重試，或取消。', { exact: true }),
      '窄版三個時段內文',
    ).toBeVisible();
    await cancelButton(narrowThree).click();
    await expect(narrowThree).toBeHidden();

    const narrowFour = await openDelete(page, '全時段餐');
    await confirmDeleteButton(narrowFour).click();
    await expectDeleteFailed(narrowFour, '全時段餐', ['早餐', '午餐', '晚餐', '宵夜']);
    await expect(
      narrowFour.getByRole('alert').getByText('「全時段餐」仍在早餐、午餐、晚餐與宵夜。可以重試，或取消。', { exact: true }),
      '窄版四個時段內文',
    ).toBeVisible();
    // 窄版的主畫面版面屬 #27，不在本檔斷言：只確認資料檔位元組不變、沒有暫存檔
    expect(sameBytes(userDataDir, baseline.bytes), '窄版刪除失敗後資料檔不得改變').toBe(true);
    expect(strayTempEntries(userDataDir), '窄版刪除失敗後不得留下暫存檔').toEqual([]);
    await cancelButton(narrowFour).click();
    await expect(narrowFour).toBeHidden();
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});
