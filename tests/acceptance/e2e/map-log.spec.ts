// QA 驗收測試：Issue #23 AC-1 至 AC-8、AC-10 至 AC-12、AC-14 至 AC-16（十四條 integration；AC-9、AC-13 為單元測試，見 tests/acceptance/unit/map-log.test.ts），另加四個「額外」測試
// 依據：Issue #23「規則或規格」「錯誤與邊界情境」「驗收條件」「驗收測試」；PRD v0.8.1 F11、Q2、Q13、Q14、Q16、Q21、§7「儲存」「資料保留」「紀錄不干擾主功能」；
//       資安 docs/security/2026-12-16-pr-pm-docs.md 第 3 節（SEC-A #5、#6）、SEC-C #2、#3、#4、SEC-D #5。
//
// 額外測試（Issue 驗收測試欄沒列，但「規則或規格」或「錯誤與邊界情境」表有寫；之後由 Spec 補進驗收欄，名稱已照 Issue 命名風格取好）：
//   - 新增刪改餐點與切換時段不寫紀錄                      （規則：「轉盤、重轉、切換時段、新增刪改餐點都不寫紀錄」；AC-2 只驗轉盤與重轉）
//   - 讀到超過十筆的合法紀錄不算損毀且寫入後只留最後十筆      （表：「讀到 12 筆合法紀錄」；規則：「超過 10 筆不算損毀，下次寫入只保留最後 10 筆」SEC-D #5；AC-13 只驗純函式）
//   - 偽造時段不寫入紀錄                                  （表：「偽造時段」；#22 AC-10 只驗不呼叫 openExternal，這條驗紀錄檔）
//   - 開啟失敗且沒有紀錄檔時不建立紀錄檔                    （表：「開啟失敗」「紀錄檔不存在」；AC-11 只驗已有紀錄的情況）
//   未測的表列情境：「餐點庫讀取失敗：錯誤畫面期間不寫紀錄」——錯誤畫面屬 #25／#26，且 Issue 沒有定義「如何讓餐點庫讀取失敗後仍能送出開地圖請求」的介面，
//     留待 #25／#26 的驗收測試或之後由 Spec 補介面（見回報的契約缺口）。
//
// 啟動方式（Amber 裁決）：所有測試只經由 launchWithMeals() 啟動並準備初始狀態（與 #22 同形）。
//   目前實作＝（可選）先在 userData 目錄放好紀錄檔＋全新 userData 目錄＋跳過首次引導（skipOnboardingIfShown）＋關閉不足彈窗（dismissAnyPopup）＋經畫面新增餐點。
//   日後 Spec 定義「測試啟動契約」（餐點庫 JSON 種子＋引導完成標記＋關彈窗 helper）後，只需要改 launchWithMeals() 這一個函式。
//
// 攔截 shell.openExternal（Issue #10「故障注入與環境模擬」與 #22「規則或規格」）：沿用 #22 的做法，以 `electronApp.evaluate` 在 main process 把
//   `shell.openExternal` 換成記錄器（只記錄 url，不開真瀏覽器）；模式 'success' 回傳成功、'fail' 丟出錯誤（等同真實的 openExternal 回報失敗）。
//   契約：main 必須在呼叫當下經由 `shell` 模組物件呼叫，所有測試一律先替換再操作。
//
// 時間控制（Issue #10：「main process 的時間（紀錄的點擊時間）不受 page.clock 控制，相關規則以 src/shared/map-log.ts 的單元測試驗證」）：
//   - 紀錄的「點擊時間」在 main 以 new Date() 產生，e2e 無法指定。e2e 只驗：time 格式為「本機時區位移的 ISO 8601」、
//     且落在「點擊前後的本機真實時間」之內、且是本機時鐘的年月日時分秒（不是 UTC 換算）。宵夜跨午夜、不換算前一天由單元測試（AC-9）驗證。
//   - renderer 的時間（Date）可用 page.clock。AC-10（紀錄時段以結果卡為準）同時防兩種錯誤：
//       (a) main 用「點擊當下的本機真實時間」算時段 → 以「結果卡時段 ≠ 本機真實時間所屬時段」的設定驗證（執行時依真實時鐘挑午餐或晚餐，不會因執行時間而誤判）；
//       (b) renderer 用自己的時鐘算時段送給 main → 以 page.clock.setFixedTime 讓 renderer 的時鐘在「轉出後、點擊前」跨過時段邊界（14:58→15:01 或 20:58→21:01）。
//   - 其他測試不需要時間控制。
//
// 轉盤結果是隨機的，沒有亂數種子契約。處理方式同 #22：
//   - 需要特定結果（「牛肉麵」）的測試用 spinUntil 反覆轉到為止；三個餐點、每次機率 1/3，最多轉 40 次，仍轉不到的機率 (2/3)^40 ≈ 9×10^-8。
//   - AC-5 統計分布：午餐三個餐點轉 45 次（減少動畫），斷言「三個餐點每個都出現」（任一個沒出現的機率 ≤ 3×(2/3)^45 ≈ 3.6×10^-8），
//     且「牛肉麵」至少 4 次、至多 35 次（二項分布 n=45、p=1/3：少於 4 次的機率 ≈ 2.4×10^-5；多於 35 次的機率可忽略）。
//
// 假設（Issue 未明確定義；見回報的「契約缺口」）：
//  - 結果卡 Maps 點擊區、不足彈窗、首次引導、新增／編輯／刪除餐點的入口全部沿用 #11–#22 的假設（詳見 tests/acceptance/e2e/open-maps.spec.ts 檔頭；本檔不複製其說明）。
//  - 開地圖失敗提示＝role 為 alert 且文字含「無法開啟瀏覽器搜尋 Google Maps」，按鈕「關閉」（#22）。
//  - 紀錄檔 hunger-map-log.json 在 userData 目錄；結構 `{ "version": 1, "records": [ { time, period, name } ] }`（Issue #23「檔案結構（測試契約）」）。
//    time 的格式要求（本檔的解讀）：`YYYY-MM-DDTHH:mm:ss` 之後可有小數秒，結尾是 `+HH:mm` 或 `-HH:mm`（不接受 `Z`）。
//  - 預先放入的紀錄檔用 JSON.stringify(…, null, 2) 寫成；Issue 沒規定縮排，測試只比對「位元組有沒有變」與解析後的內容，不比對 App 寫出的格式。
//  - 「寫入失敗」的造法沿用 #19：Windows 把紀錄檔設唯讀（rename 覆蓋會 EPERM）；其他平台（只有本機開發）rename 覆蓋唯讀檔不會失敗，改把 userData 目錄設為不可寫。
//    以 root 身分執行的 Linux 環境無法造成寫入失敗（chmod 對 root 無效），不在支援範圍。
//  - 「紀錄寫入完成」沒有可觀察的訊號：正向斷言用輪詢紀錄檔；負向斷言（沒有寫、沒有被覆蓋）在 openExternal 被呼叫後固定多等約 1 秒再檢查。
//  - 偽造時段測試沿用 #22 的假設：`window.hunger.openMaps(id, period)`，時段 id 為 breakfast／lunch／dinner／latenight。
//  - 本機時鐘所屬時段的邊界沿用 #11：早餐 05:00–10:29、午餐 10:30–14:59、晚餐 15:00–20:59、宵夜 21:00–04:59。
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { _electron as electron, expect, test } from '@playwright/test';
import type { ElectronApplication, Locator, Page } from '@playwright/test';

interface ProcessOutput {
  stdout: Buffer[];
  stderr: Buffer[];
}

interface Launched {
  app: ElectronApplication;
  page: Page;
  userDataDir: string;
  // 啟動後立刻開始收集的 main process stdout／stderr（AC-16 使用）
  output: ProcessOutput;
}

const LABELS = ['早餐', '午餐', '晚餐', '宵夜'] as const;
type Label = (typeof LABELS)[number];
type Period = 'breakfast' | 'lunch' | 'dinner' | 'latenight';

const PERIOD_OF: Record<Label, Period> = {
  早餐: 'breakfast',
  午餐: 'lunch',
  晚餐: 'dinner',
  宵夜: 'latenight',
};
const LABEL_OF: Record<Period, Label> = {
  breakfast: '早餐',
  lunch: '午餐',
  dinner: '晚餐',
  latenight: '宵夜',
};

const SPIN = '轉盤！';
const SPINNING = '轉動中…';
const MEALS_FILE = 'hunger-meals.json';
const MAP_LOG_FILE = 'hunger-map-log.json';

const MAPS_PREFIX = 'https://www.google.com/maps/search/?api=1&query=';
const BEEF = '牛肉麵';
const BEEF_URL = MAPS_PREFIX + encodeURIComponent(BEEF);

const FAIL_TITLE = '無法開啟瀏覽器搜尋 Google Maps';
const CLOSE = '關閉';
// 模擬 openExternal 失敗時丟出的錯誤訊息
const FAIL_MESSAGE = 'QA-SIMULATED-LAUNCH-FAILURE-7f3a';

interface Size {
  width: number;
  height: number;
}
const WIDE: Size = { width: 1280, height: 800 };

const LUNCH = [BEEF, '滷肉飯', '排骨飯'] as const;

// 紀錄檔被外部程式改壞（非 JSON）的內容；刻意含中文以確認以位元組比對
const CORRUPT = Buffer.from('{"version":1,"records":[ 被外部程式改壞的內容 <<<', 'utf8');

interface MealSeed {
  name: string;
  periods: readonly Label[];
}

// 每個餐點只勾同一個時段
function only(label: Label, names: readonly string[]): MealSeed[] {
  return names.map((name) => ({ name, periods: [label] }));
}

// ---------- 紀錄檔（Issue #23「檔案結構」） ----------

interface LogRecord {
  time: string;
  period: string;
  name: string;
}

interface LogFile {
  version: unknown;
  records: LogRecord[];
}

function logPathOf(userDataDir: string): string {
  return path.join(userDataDir, MAP_LOG_FILE);
}

function writeLog(userDataDir: string, records: readonly LogRecord[]): void {
  fs.writeFileSync(logPathOf(userDataDir), JSON.stringify({ version: 1, records }, null, 2), 'utf8');
}

function writeRawLog(userDataDir: string, content: Buffer): void {
  fs.writeFileSync(logPathOf(userDataDir), content);
}

// 紀錄檔的原始位元組；檔案不存在回傳 null
function readLogBytes(userDataDir: string): Buffer | null {
  const file = logPathOf(userDataDir);
  return fs.existsSync(file) ? fs.readFileSync(file) : null;
}

// 解析紀錄檔；不存在或無法解析時回傳 null（輪詢用，不丟例外）
function readLog(userDataDir: string): LogFile | null {
  try {
    const bytes = readLogBytes(userDataDir);
    return bytes === null ? null : (JSON.parse(bytes.toString('utf8')) as LogFile);
  } catch {
    return null;
  }
}

function recordsOf(userDataDir: string): LogRecord[] | null {
  return readLog(userDataDir)?.records ?? null;
}

// 第 i 筆預設紀錄：2026-12-(1+i) 12:00，午餐，名稱「種子餐點 i」；時間越後面越晚（i 不超過 28）
function seedRecord(i: number, over: Partial<LogRecord> = {}): LogRecord {
  const day = String(1 + i).padStart(2, '0');
  return { time: `2026-12-${day}T12:00:00+08:00`, period: 'lunch', name: `種子餐點${i}`, ...over };
}

function seedRecords(count: number, from = 0): LogRecord[] {
  return Array.from({ length: count }, (_unused, index) => seedRecord(from + index));
}

function expectBytesEqual(actual: Buffer | null, expected: Buffer | null, message: string): void {
  expect(actual === null ? null : actual.toString('hex'), message).toBe(expected === null ? null : expected.toString('hex'));
}

// ---------- 本機時間格式（紀錄的 time 欄位） ----------

const LOG_TIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?[+-]\d{2}:\d{2}$/;

function pad(value: number, width = 2): string {
  return String(value).padStart(width, '0');
}

// 該時刻的本機時區位移，例如 +08:00
function localOffset(date: Date): string {
  const minutes = -date.getTimezoneOffset();
  const sign = minutes >= 0 ? '+' : '-';
  const abs = Math.abs(minutes);
  return `${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

// 該時刻的本機時鐘 YYYY-MM-DDTHH:mm:ss（19 字元）
function localClock19(date: Date): string {
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

// 紀錄的 time：格式正確、落在 [t0, t1]（容許 2 秒誤差）、是本機時鐘的時間（不是 UTC 換算）
function expectTimeIsNow(time: string, t0: number, t1: number, where: string): void {
  expect(LOG_TIME_RE.test(time), `${where}：time 應為含本地時區位移的 ISO 8601（實際 ${time}）`).toBe(true);
  const ms = Date.parse(time);
  expect(ms, `${where}：time 不早於點擊前`).toBeGreaterThanOrEqual(t0 - 2000);
  expect(ms, `${where}：time 不晚於點擊後`).toBeLessThanOrEqual(t1 + 2000);
  const at = new Date(ms);
  expect(time.slice(0, 19), `${where}：time 的年月日時分秒是本機時鐘`).toBe(localClock19(at));
  expect(time.slice(-6), `${where}：time 的時區位移是本機時區`).toBe(localOffset(at));
}

// 本機真實時間目前所屬的時段（邊界見檔頭假設）
function clockPeriodNow(): Period {
  const now = new Date();
  const minutes = now.getHours() * 60 + now.getMinutes();
  if (minutes >= 300 && minutes < 630) return 'breakfast';
  if (minutes >= 630 && minutes < 900) return 'lunch';
  if (minutes >= 900 && minutes < 1260) return 'dinner';
  return 'latenight';
}

// ---------- 啟動與準備初始狀態（唯一入口） ----------

interface LaunchPlan {
  // 依建立順序排列的餐點
  meals: readonly MealSeed[];
  // 啟動完成後停在哪個時段；預設為第一個餐點的第一個時段（沒有餐點、也沒指定時不切換）
  tab?: Label;
  // 沿用既有的 userData 目錄；不指定就建立全新的暫存目錄
  userDataDir?: string;
  // 啟動 App 之前在 userData 目錄放好檔案（例如預先寫入的紀錄檔）
  beforeLaunch?: (userDataDir: string) => void;
}

// 啟動 App 並準備初始狀態（與 #16–#22 的 launchWithMeals 同形）。
async function launchWithMeals(plan: LaunchPlan): Promise<Launched> {
  const userDataDir = plan.userDataDir ?? fs.mkdtempSync(path.join(os.tmpdir(), 'hunger-e2e-'));
  plan.beforeLaunch?.(userDataDir);
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined) env[key] = value;
  }
  // 不要讓外部環境影響測試：故障注入一律不開；ELECTRON_RUN_AS_NODE 會讓 Electron 變成純 Node。
  delete env.HUNGER_TEST_FAULTS;
  delete env.ELECTRON_RUN_AS_NODE;
  env.HUNGER_TEST_USER_DATA_DIR = userDataDir;

  const app = await electron.launch({ args: ['.'], cwd: process.cwd(), env });
  const output: ProcessOutput = { stdout: [], stderr: [] };
  const child = app.process();
  child.stdout?.on('data', (chunk: Buffer | string) => output.stdout.push(Buffer.from(chunk)));
  child.stderr?.on('data', (chunk: Buffer | string) => output.stderr.push(Buffer.from(chunk)));

  const launched: Launched = { app, page: await app.firstWindow(), userDataDir, output };
  try {
    const { page } = launched;
    await page.waitForLoadState('load');
    // 一般動畫為預設（需要立即結果的測試再用 spinOnce 切成減少動畫）
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    // 引導顯示時背景可能 inert／aria-hidden，所以用 CSS 選擇器數分頁
    await expect(page.locator('[role="tab"]')).toHaveCount(4);
    await resizeContent(app, page, WIDE);

    // #21：首次引導若出現就略過；之後才可能出現 #14 的不足彈窗（資料載入需要一點時間，所以多等一下）。
    const skipped = await skipOnboardingIfShown(page, 1500);
    await dismissAnyPopup(page, skipped ? 300 : 600);

    // 在開啟時的時段直接新增（表單的時段勾選由 addMealHere 明確設定，不依賴預勾的時段）
    for (const meal of plan.meals) await addMealHere(page, meal.name, meal.periods);

    const target = plan.tab ?? plan.meals[0]?.periods[0];
    if (target !== undefined) await selectTab(page, target);
  } catch (error) {
    await closeApp(launched);
    throw error;
  }
  return launched;
}

// 關閉 App 並刪除暫存目錄。清理失敗時「回傳」錯誤而不是拋出（理由同 skeleton.spec.ts）。呼叫端的寫法：
//   finally { cleanupError = await closeApp(launched); }
//   if (cleanupError) throw cleanupError;
async function closeApp({ app, userDataDir }: Launched): Promise<unknown> {
  await app.close().catch(() => undefined);
  try {
    fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    return undefined;
  } catch (error) {
    console.warn(`清理暫存目錄失敗：${userDataDir}`, error);
    return error;
  }
}

async function resizeContent(app: ElectronApplication, page: Page, size: Size): Promise<void> {
  await app.evaluate(({ BrowserWindow }, s) => {
    BrowserWindow.getAllWindows()[0].setContentSize(s.width, s.height);
  }, size);
  await expect
    .poll(() => page.evaluate(() => [window.innerWidth, window.innerHeight]), { message: '內容區尺寸應等於設定值' })
    .toEqual([size.width, size.height]);
}

// ---------- 首次引導（#21）：只需要「略過」 ----------

function guideSkip(page: Page): Locator {
  return page.getByRole('button', { name: '略過引導', exact: true });
}

// 若引導出現（timeoutMs 內）就略過；沒出現就直接回傳 false
async function skipOnboardingIfShown(page: Page, timeoutMs = 1500): Promise<boolean> {
  const skip = guideSkip(page);
  try {
    await skip.waitFor({ state: 'visible', timeout: timeoutMs });
  } catch {
    return false;
  }
  await skip.click();
  await expect(skip).toBeHidden();
  return true;
}

// ---------- 不足彈窗（#14 的「還不能轉盤」與 #20 的「只剩 K 個餐點」） ----------

const ANY_POPUP = /(早餐|午餐|晚餐|宵夜)(還不能轉盤|只剩 \d 個餐點)/;

function anyPopupOf(page: Page): Locator {
  return page.getByRole('dialog', { name: ANY_POPUP });
}

// 若出現（切到或開啟時停在不足 3 個的時段）就按「稍後再說」；沒出現就直接回傳。timeoutMs 內都沒出現視為沒有。
async function dismissAnyPopup(page: Page, timeoutMs = 500): Promise<void> {
  const popup = anyPopupOf(page);
  try {
    await popup.waitFor({ state: 'visible', timeout: timeoutMs });
  } catch {
    return;
  }
  await popup.getByRole('button', { name: '稍後再說', exact: true }).click();
  await expect(popup).toBeHidden();
}

// ---------- 分頁 ----------

function tabOf(page: Page, label: Label): Locator {
  return page.locator('[role="tab"]').filter({ hasText: label });
}

// 切到指定時段；若跳出不足彈窗就關掉
async function selectTab(page: Page, label: Label): Promise<void> {
  await tabOf(page, label).click();
  await dismissAnyPopup(page);
  await expect(page.getByText(`${label}的餐點`, { exact: true })).toBeVisible();
}

// ---------- 表單：新增、編輯、刪除 ----------

function addDialogOf(page: Page): Locator {
  return page.getByRole('dialog', { name: '新增餐點' });
}

function editDialogOf(page: Page): Locator {
  return page.getByRole('dialog', { name: '編輯餐點' });
}

function nameInput(dialog: Locator): Locator {
  return dialog.getByRole('textbox', { name: '餐點名稱' });
}

// 時段 checkbox：名稱容許帶有「新加」
function periodBox(dialog: Locator, label: Label): Locator {
  return dialog.getByRole('checkbox', { name: new RegExp(`^${label}(\\s*新加)?$`) });
}

async function setPeriods(dialog: Locator, periods: readonly Label[]): Promise<void> {
  for (const label of LABELS) {
    await periodBox(dialog, label).setChecked(periods.includes(label));
  }
}

function addButton(dialog: Locator): Locator {
  return dialog.getByRole('button', { name: /^[＋+]?\s*新增$/ });
}

function saveEditButton(dialog: Locator): Locator {
  return dialog.getByRole('button', { name: /^[✓✔]?\s*儲存$/ });
}

// 在目前正在看的時段新增一個勾指定時段的餐點（名稱必須不與既有餐點同名）
async function addMealHere(page: Page, name: string, periods: readonly Label[]): Promise<void> {
  await page.getByRole('button', { name: '新增餐點', exact: true }).click();
  const dialog = addDialogOf(page);
  await expect(dialog).toBeVisible();
  await nameInput(dialog).fill(name);
  await setPeriods(dialog, periods);
  const add = addButton(dialog);
  await expect(add).toBeEnabled();
  await add.click();
  await expect(dialog).toBeHidden();
}

// 把某個餐點改名並儲存成功（餐點必須在目前時段的清單中）
async function renameMeal(page: Page, name: string, newName: string): Promise<void> {
  await page.getByRole('button', { name: `編輯 ${name}`, exact: true }).click();
  const dialog = editDialogOf(page);
  await expect(dialog).toBeVisible();
  await nameInput(dialog).fill(newName);
  const save = saveEditButton(dialog);
  await expect(save).toBeEnabled();
  await save.click();
  await expect(dialog).toBeHidden();
}

// 刪除某個餐點並確認成功（確認框關閉才算完成；之後可能跳出不足彈窗，由呼叫端處理）
async function deleteMeal(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: `刪除 ${name}`, exact: true }).click();
  const dialog = page.getByRole('dialog', { name: `刪除「${name}」？` });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: '刪除', exact: true }).click();
  await expect(dialog).toBeHidden();
}

// ---------- 轉盤與結果 ----------

interface MealResult {
  label: string;
  name: string;
}

// 讀取結果卡上「可點擊的結果」（Maps 點擊區）；沒有就回傳 null。對話框內的按鈕不算。
async function readResult(page: Page): Promise<MealResult | null> {
  return page.evaluate(() => {
    for (const button of Array.from(document.querySelectorAll('button'))) {
      if (button.closest('[role="dialog"], dialog') !== null) continue;
      if (button.getClientRects().length === 0) continue;
      const match = /^在 Google Maps 搜尋 (.+)$/s.exec(button.getAttribute('aria-label') ?? '');
      if (match === null) continue;
      const labelMatch = /(早餐|午餐|晚餐|宵夜)就吃/.exec(button.textContent ?? '');
      return { label: labelMatch === null ? '' : labelMatch[1], name: match[1].trim() };
    }
    return null;
  });
}

function mapsButton(page: Page, name: string): Locator {
  return page.getByRole('button', { name: `在 Google Maps 搜尋 ${name}`, exact: true });
}

function spinOrRespin(page: Page): Locator {
  return page.getByRole('button', { name: /^(轉盤！|再轉一次)$/ });
}

// 用減少動畫轉一次：結果在按下後立即出現（等 250ms 讓淡入結束後再讀）。回傳轉出的結果。
async function spinOnce(page: Page): Promise<MealResult> {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const button = spinOrRespin(page);
  await expect(button).toBeEnabled();
  await button.click();
  await expect.poll(() => readResult(page), { timeout: 3000, message: '轉盤停下後結果卡應有可點擊的結果' }).not.toBeNull();
  await page.waitForTimeout(250);
  const shown = await readResult(page);
  if (shown === null) throw new Error('結果卡上沒有可點擊的結果');
  return shown;
}

// 反覆轉到符合條件為止（機率與次數見檔頭）
async function spinUntil(
  page: Page,
  accept: (result: MealResult) => boolean,
  what: string,
  maxSpins = 40,
): Promise<MealResult> {
  for (let i = 0; i < maxSpins; i++) {
    const result = await spinOnce(page);
    if (accept(result)) return result;
  }
  throw new Error(`轉了 ${maxSpins} 次仍沒有轉到${what}`);
}

// 午餐三個餐點、轉到「牛肉麵」的標準起手式（失敗機率見檔頭）
async function launchLunchAtBeef(extra: Partial<LaunchPlan> = {}): Promise<Launched> {
  const launched = await launchWithMeals({ meals: only('午餐', LUNCH), tab: '午餐', ...extra });
  try {
    await spinUntil(launched.page, (result) => result.name === BEEF, `「${BEEF}」`);
  } catch (error) {
    await closeApp(launched);
    throw error;
  }
  return launched;
}

// 點擊目前的結果（名稱已知）；成功或失敗取決於目前的 openExternal 模式
async function clickResult(page: Page, name: string): Promise<void> {
  await mapsButton(page, name).click();
}

// ---------- 替換 shell.openExternal（在 main process） ----------

type OpenMode = 'success' | 'fail';

// 把 main 的 shell.openExternal 換成記錄器；之後的呼叫只記錄 url，不開瀏覽器。mode 為 'fail' 時丟出錯誤（等同回報失敗）。
async function fakeOpenExternal(app: ElectronApplication, mode: OpenMode): Promise<void> {
  await app.evaluate(
    ({ shell }, arg) => {
      const g = globalThis as unknown as { __qaMaps?: { calls: string[]; mode: string; message: string } };
      const state = { calls: g.__qaMaps?.calls ?? [], mode: arg.mode, message: arg.message };
      g.__qaMaps = state;
      shell.openExternal = async (url: string) => {
        state.calls.push(String(url));
        if (state.mode === 'fail') throw new Error(state.message);
      };
    },
    { mode, message: FAIL_MESSAGE },
  );
}

// 切換成功／失敗模式（記錄保留）
async function setOpenMode(app: ElectronApplication, mode: OpenMode): Promise<void> {
  await app.evaluate((_electron, m) => {
    const g = globalThis as unknown as { __qaMaps?: { mode: string } };
    if (g.__qaMaps === undefined) throw new Error('尚未替換 shell.openExternal');
    g.__qaMaps.mode = m;
  }, mode);
}

// 到目前為止傳給 shell.openExternal 的網址
async function openCalls(app: ElectronApplication): Promise<string[]> {
  return app.evaluate(() => {
    const g = globalThis as unknown as { __qaMaps?: { calls: string[] } };
    return [...(g.__qaMaps?.calls ?? [])];
  });
}

// ---------- 餐點庫資料檔、畫面狀態 ----------

function readMealsBytes(userDataDir: string): Buffer | null {
  const file = path.join(userDataDir, MEALS_FILE);
  return fs.existsSync(file) ? fs.readFileSync(file) : null;
}

function readMealsJson(userDataDir: string): unknown {
  const bytes = readMealsBytes(userDataDir);
  return bytes === null ? null : (JSON.parse(bytes.toString('utf8')) as unknown);
}

// 找出名稱為 name 的餐點的 id：JSON 內某個物件，字串值含 name 且有 id 欄位（不假設資料結構）
function findMealId(json: unknown, name: string): unknown {
  const stack: unknown[] = [json];
  while (stack.length > 0) {
    const value = stack.pop();
    if (Array.isArray(value)) {
      stack.push(...(value as unknown[]));
    } else if (value !== null && typeof value === 'object') {
      const record = value as Record<string, unknown>;
      if ('id' in record && Object.values(record).includes(name)) return record.id;
      stack.push(...Object.values(record));
    }
  }
  return undefined;
}

// 文字不為空的 alert（常駐的空 alert 區域不算）
async function alertTexts(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll('[role="alert"]'))
      .map((element) => (element.textContent ?? '').trim())
      .filter((text) => text !== ''),
  );
}

function failAlert(page: Page): Locator {
  return page.getByRole('alert').filter({ hasText: FAIL_TITLE });
}

// 畫面上（對話框以外）沒有任何錯誤提示、也沒有開著的對話框
async function expectNoErrorShown(page: Page, where: string): Promise<void> {
  expect(await alertTexts(page), `${where}：沒有任何錯誤提示`).toEqual([]);
  await expect(page.getByText(FAIL_TITLE), `${where}：沒有開地圖失敗提示`).toHaveCount(0);
  await expect(page.getByRole('dialog'), `${where}：沒有開著的對話框`).toHaveCount(0);
}

// 午餐三個餐點的清單與轉盤都正常：每個餐點都有編輯入口、轉一次得到清單中的結果
async function expectLunchMealsIntact(page: Page, where: string): Promise<void> {
  for (const name of LUNCH) {
    await expect(page.getByRole('button', { name: `編輯 ${name}`, exact: true }), `${where}：「${name}」仍在清單中`).toBeVisible();
  }
  const next = await spinOnce(page);
  expect(LUNCH, `${where}：轉盤仍可使用`).toContain(next.name);
}

// 「負向斷言」前的等待：讓「若有被放行就會發生」的非同步寫入有時間發生
async function settle(page: Page, ms = 1000): Promise<void> {
  await page.waitForTimeout(ms);
}

// userData 目錄（遞迴）中，內容位元組與 content 完全相同的檔案
function filesWithContent(dir: string, content: Buffer): string[] {
  const found: string[] = [];
  const stack: string[] = [dir];
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === undefined) break;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(full);
      } else if (entry.isFile()) {
        try {
          if (fs.statSync(full).size === content.length && fs.readFileSync(full).equals(content)) found.push(full);
        } catch {
          // 檔案在掃描期間被移除：略過
        }
      }
    }
  }
  return found;
}

// ---------- 呼叫 preload API（沿用 #22 的假設） ----------

interface ApiCall {
  available: boolean;
  outcome: 'returned' | 'rejected' | 'none';
}

// renderer 直接呼叫 window.hunger.<method>(...args)；available 為 false 表示 preload 沒有這個方法
async function callHunger(page: Page, method: string, args: unknown[]): Promise<ApiCall> {
  return page.evaluate(
    async (input) => {
      const hunger = (window as unknown as { hunger?: Record<string, unknown> }).hunger;
      const fn = hunger?.[input.method];
      if (typeof fn !== 'function') return { available: false, outcome: 'none' as const };
      try {
        await (fn as (...a: unknown[]) => unknown).call(hunger, ...input.args);
        return { available: true, outcome: 'returned' as const };
      } catch {
        return { available: true, outcome: 'rejected' as const };
      }
    },
    { method, args },
  );
}

// ---------- 紀錄檔寫入失敗的造法（沿用 #19） ----------

function lockLogWrites(userDataDir: string): void {
  if (process.platform === 'win32') fs.chmodSync(logPathOf(userDataDir), 0o444);
  else fs.chmodSync(userDataDir, 0o555);
}

function unlockLogWrites(userDataDir: string): void {
  const file = logPathOf(userDataDir);
  if (fs.existsSync(file)) fs.chmodSync(file, 0o666);
  fs.chmodSync(userDataDir, 0o755);
}

// ---------- 測試 ----------

test('開地圖成功後新增一筆只有三個欄位的紀錄', async () => {
  // AC-1：Given 我在午餐轉出「牛肉麵」，When 我點擊結果且開啟成功，Then 本機紀錄檔新增一筆，內容只有點擊時間、時段「lunch」與名稱「牛肉麵」
  const launched = await launchLunchAtBeef();
  let cleanupError: unknown;
  try {
    const { app, page, userDataDir } = launched;
    await fakeOpenExternal(app, 'success');
    expect(fs.existsSync(logPathOf(userDataDir)), '點擊前紀錄檔不存在（ENOENT 視為空紀錄，第一次成功開地圖才建立）').toBe(false);

    const t0 = Date.now();
    await clickResult(page, BEEF);
    await expect.poll(() => openCalls(app), { message: '應以 shell.openExternal 開啟地圖' }).toEqual([BEEF_URL]);
    await expect.poll(() => recordsOf(userDataDir)?.length ?? 0, { message: '開啟成功後紀錄檔應新增一筆' }).toBe(1);
    const t1 = Date.now();

    const log = readLog(userDataDir);
    expect(log, '紀錄檔應為合法 JSON').not.toBeNull();
    expect(Object.keys(log ?? {}).sort(), '檔案頂層只有 version 與 records').toEqual(['records', 'version']);
    expect(log?.version).toBe(1);
    const [record] = log?.records ?? [];
    expect(Object.keys(record).sort(), '每筆只有時間、時段、名稱三個欄位（不含餐點 id）').toEqual(['name', 'period', 'time']);
    expect(record.period, '時段為結果卡的午餐').toBe('lunch');
    expect(record.name).toBe(BEEF);
    expectTimeIsNow(record.time, t0, t1, 'AC-1');

    // 只新增一筆：多等一下確認沒有重複寫入
    await settle(page, 500);
    expect(recordsOf(userDataDir)).toHaveLength(1);
    expect(await openCalls(app)).toEqual([BEEF_URL]);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('只轉盤不點擊不產生紀錄', async () => {
  // AC-2：Given 我轉了、也重轉了好幾次，When 我都沒有點擊結果，Then 沒有新增任何紀錄
  const launched = await launchWithMeals({ meals: only('午餐', LUNCH), tab: '午餐' });
  let cleanupError: unknown;
  try {
    const { app, page, userDataDir } = launched;
    await fakeOpenExternal(app, 'success');

    // 一般動畫轉一次（轉動中不可點），再用減少動畫連續重轉
    await page.getByRole('button', { name: SPIN, exact: true }).click();
    await expect(page.getByRole('button', { name: SPINNING, exact: true })).toBeVisible();
    await expect.poll(() => readResult(page), { timeout: 8000, message: '轉盤應在數秒內停下' }).not.toBeNull();
    for (let i = 0; i < 5; i++) await spinOnce(page);

    await settle(page);
    expect(await openCalls(app), '沒有點擊就沒有開啟地圖').toEqual([]);
    expect(fs.existsSync(logPathOf(userDataDir)), '只轉盤不點擊：紀錄檔沒有被建立').toBe(false);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('重複點擊同一餐點各記一筆不合併', async () => {
  // AC-3：Given 午餐已有一筆「牛肉麵」紀錄，When 我再次點擊「牛肉麵」且成功開啟 Google Maps，Then 新增第二筆紀錄，原本那筆不變，不合併
  const earlier = seedRecord(4, { time: '2026-12-15T12:05:00+08:00', period: 'lunch', name: BEEF });
  const launched = await launchLunchAtBeef({ beforeLaunch: (dir) => writeLog(dir, [earlier]) });
  let cleanupError: unknown;
  try {
    const { app, page, userDataDir } = launched;
    await fakeOpenExternal(app, 'success');

    const t0 = Date.now();
    await clickResult(page, BEEF);
    await expect.poll(() => recordsOf(userDataDir)?.length ?? 0, { message: '再次點擊後應有第二筆' }).toBe(2);
    const afterSecond = recordsOf(userDataDir) ?? [];
    expect(afterSecond[0], '原本那筆不變').toEqual(earlier);
    expect(afterSecond[1].name).toBe(BEEF);
    expect(afterSecond[1].period).toBe('lunch');
    expect(Object.keys(afterSecond[1]).sort()).toEqual(['name', 'period', 'time']);
    expectTimeIsNow(afterSecond[1].time, t0, Date.now(), 'AC-3 第二筆');

    // 再點一次：第三筆，前兩筆都不變
    await clickResult(page, BEEF);
    await expect.poll(() => recordsOf(userDataDir)?.length ?? 0, { message: '第三次點擊後應有第三筆' }).toBe(3);
    const afterThird = recordsOf(userDataDir) ?? [];
    expect(afterThird[0]).toEqual(earlier);
    expect(afterThird[1]).toEqual(afterSecond[1]);
    expect(afterThird[2].name).toBe(BEEF);
    expect(await openCalls(app)).toEqual([BEEF_URL, BEEF_URL]);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('滿十筆時依寫入先後剔除最舊一筆', async () => {
  // AC-4：Given 紀錄檔已有 10 筆，且陣列第一筆的點擊時間比其他筆都晚（模擬時鐘曾被調回），When 我再成功開啟一次，
  //       Then 陣列第一筆被剔除、新的一筆接在最後，仍是 10 筆；Given 紀錄少於 10 筆，When 我成功開啟一次，Then 只新增一筆，不剔除任何紀錄
  const full = seedRecords(10);
  full[0] = seedRecord(0, { time: '2026-12-30T09:00:00+08:00', name: '時鐘被調回前的第一筆' });
  const launched = await launchLunchAtBeef({ beforeLaunch: (dir) => writeLog(dir, full) });
  let cleanupError: unknown;
  try {
    const { app, page, userDataDir } = launched;
    await fakeOpenExternal(app, 'success');

    // 前提：預先寫入的第一筆時間確實比其他筆都晚
    const times = full.map((record) => Date.parse(record.time));
    expect(times[0]).toBeGreaterThan(Math.max(...times.slice(1)));

    // 滿 10 筆：剔除陣列第一筆（依寫入先後，不依點擊時間排序），新的接在最後
    await clickResult(page, BEEF);
    await expect
      .poll(() => recordsOf(userDataDir)?.at(-1)?.name, { message: '新的一筆應接在最後' })
      .toBe(BEEF);
    const afterFull = recordsOf(userDataDir) ?? [];
    expect(afterFull, '仍是 10 筆').toHaveLength(10);
    expect(afterFull.slice(0, 9), '原陣列第一筆被剔除，其餘依序前移').toEqual(full.slice(1));
    expect(afterFull.map((record) => record.name)).not.toContain('時鐘被調回前的第一筆');

    // 少於 10 筆：只新增一筆，不剔除任何紀錄（App 開著時改檔；每次寫入前都會重讀紀錄檔）
    const nine = seedRecords(9, 10);
    writeLog(userDataDir, nine);
    await clickResult(page, BEEF);
    await expect.poll(() => recordsOf(userDataDir)?.length ?? 0, { message: '9 筆加一筆應為 10 筆' }).toBe(10);
    const afterNine = recordsOf(userDataDir) ?? [];
    expect(afterNine.slice(0, 9), '少於 10 筆時不剔除任何紀錄').toEqual(nine);
    expect(afterNine[9].name).toBe(BEEF);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('紀錄不影響轉盤且沒有紀錄畫面', async () => {
  // AC-5：Given 已有很多筆「牛肉麵」的紀錄，When 我在午餐轉很多次，Then 結果分布不受紀錄影響，App 也沒有任何可以瀏覽紀錄的畫面
  test.setTimeout(150_000);
  const beefRecords = Array.from({ length: 10 }, (_unused, i) => seedRecord(i, { name: BEEF }));
  const launched = await launchWithMeals({
    meals: only('午餐', LUNCH),
    tab: '午餐',
    beforeLaunch: (dir) => writeLog(dir, beefRecords),
  });
  let cleanupError: unknown;
  try {
    const { app, page, userDataDir } = launched;
    await fakeOpenExternal(app, 'success');
    const before = readLogBytes(userDataDir);

    // 結果分布：45 次（機率與門檻見檔頭）
    const counts = new Map<string, number>();
    for (let i = 0; i < 45; i++) {
      const result = await spinOnce(page);
      counts.set(result.name, (counts.get(result.name) ?? 0) + 1);
    }
    for (const name of LUNCH) {
      expect(counts.get(name) ?? 0, `「${name}」在 45 次中至少出現一次（實際分布 ${JSON.stringify(Object.fromEntries(counts))}）`).toBeGreaterThanOrEqual(1);
    }
    const beefCount = counts.get(BEEF) ?? 0;
    expect(beefCount, `「${BEEF}」不因紀錄而被排除或降低機率（45 次中出現 ${beefCount} 次）`).toBeGreaterThanOrEqual(4);
    expect(beefCount, `「${BEEF}」不因紀錄而被偏重（45 次中出現 ${beefCount} 次）`).toBeLessThanOrEqual(35);

    // 沒有可以瀏覽紀錄的畫面：畫面文字、所有分頁／按鈕／連結的名稱都不提紀錄或歷史；分頁仍是四個時段
    const surface = await page.evaluate(() => ({
      text: document.body.innerText,
      names: Array.from(document.querySelectorAll('button, a, [role="tab"], [role="button"], [role="link"], [role="menuitem"]')).map(
        (element) => `${element.getAttribute('aria-label') ?? ''} ${element.textContent ?? ''}`.trim(),
      ),
    }));
    const RECORD_WORDS = /紀錄|記錄|歷史|history|record/i;
    expect(surface.text, '畫面文字不提紀錄或歷史').not.toMatch(RECORD_WORDS);
    expect(surface.names.filter((name) => RECORD_WORDS.test(name)), '沒有進入紀錄或歷史畫面的入口').toEqual([]);
    await expect(page.locator('[role="tab"]')).toHaveCount(4);

    // 轉盤本身沒有動紀錄檔、也沒有開地圖
    expect(await openCalls(app)).toEqual([]);
    expectBytesEqual(readLogBytes(userDataDir), before, '只轉盤不點擊：紀錄檔位元組不變');
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('紀錄寫入失敗仍開地圖且餐點庫不受影響', async () => {
  // AC-6：Given 紀錄寫入會失敗，When 我點擊結果，Then Google Maps 仍照常開啟，餐點庫不受影響，畫面不出現錯誤
  const launched = await launchLunchAtBeef({ beforeLaunch: (dir) => writeLog(dir, seedRecords(2)) });
  let cleanupError: unknown;
  let locked = false;
  try {
    const { app, page, userDataDir } = launched;
    await fakeOpenExternal(app, 'success');
    const logBefore = readLogBytes(userDataDir);
    const mealsBefore = readMealsBytes(userDataDir);
    expect(mealsBefore, '前提：餐點庫檔案存在').not.toBeNull();

    // 造成紀錄寫入失敗（做法見檔頭）
    lockLogWrites(userDataDir);
    locked = true;

    await clickResult(page, BEEF);
    await expect.poll(() => openCalls(app), { message: '寫入失敗時仍以 shell.openExternal 開啟地圖' }).toEqual([BEEF_URL]);
    await settle(page);

    await expectNoErrorShown(page, '紀錄寫入失敗');
    expect(await readResult(page), '結果卡仍在').toEqual({ label: '午餐', name: BEEF });
    expectBytesEqual(readLogBytes(userDataDir), logBefore, '寫入失敗：紀錄檔維持原樣');
    expectBytesEqual(readMealsBytes(userDataDir), mealsBefore, '餐點庫檔案不受影響');
    await expectLunchMealsIntact(page, '紀錄寫入失敗後');

    // 排除障礙後，餐點庫仍可正常新增（沒有被紀錄的失敗拖累）
    unlockLogWrites(userDataDir);
    locked = false;
    await addMealHere(page, '新增麵', ['午餐']);
    expect(JSON.stringify(readMealsJson(userDataDir)), '解除障礙後新增餐點成功寫入餐點庫').toContain('新增麵');
  } finally {
    if (locked) unlockLogWrites(launched.userDataDir);
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('重開 App 後舊紀錄不因天數被刪除', async () => {
  // AC-7：Given 紀錄檔有 10 筆以內、其中有點擊時間在 30 天前的紀錄，When 我重開 App，Then 所有紀錄都仍在、內容不變，不會因為天數被刪除
  const old = [
    seedRecord(0, { time: '2025-06-01T12:00:00+08:00', name: '一年半前' }),
    seedRecord(1, { time: '2026-10-20T08:15:00+08:00', period: 'breakfast', name: '六十幾天前' }),
    seedRecord(2, { time: '2026-11-15T23:50:00+08:00', period: 'latenight', name: '四十天前' }),
  ];
  const launched1 = await launchWithMeals({
    meals: only('午餐', LUNCH),
    tab: '午餐',
    beforeLaunch: (dir) => writeLog(dir, old),
  });
  const { userDataDir } = launched1;
  const before = readLogBytes(userDataDir);
  let launched2: Launched | null = null;
  let cleanupError: unknown;
  try {
    // 關閉再重開（同一個 userData 目錄；餐點庫也在）
    await launched1.app.close();
    launched2 = await launchWithMeals({ meals: [], userDataDir, tab: '午餐' });
    const { app, page } = launched2;
    await fakeOpenExternal(app, 'success');
    await settle(page, 500);
    expectBytesEqual(readLogBytes(userDataDir), before, '重開 App 後紀錄檔內容不變');
    expect(recordsOf(userDataDir), '所有紀錄都仍在').toEqual(old);

    // 重開後再成功開一次地圖：舊紀錄仍都在（未滿 10 筆，不剔除）
    await spinUntil(page, (result) => result.name === BEEF, `「${BEEF}」`);
    await clickResult(page, BEEF);
    await expect.poll(() => recordsOf(userDataDir)?.length ?? 0, { message: '應新增一筆' }).toBe(4);
    expect((recordsOf(userDataDir) ?? []).slice(0, 3), '30 天前的舊紀錄不因天數被刪除').toEqual(old);
  } finally {
    cleanupError = await closeApp(launched2 ?? launched1);
  }
  if (cleanupError) throw cleanupError;
});

test('改名或刪除餐點不改既有紀錄', async () => {
  // AC-8：Given「牛肉麵」已有紀錄，When 我把它改名為「紅燒牛肉麵」或刪除它，Then 既有紀錄不變，仍是「牛肉麵」
  const launched = await launchLunchAtBeef();
  let cleanupError: unknown;
  try {
    const { app, page, userDataDir } = launched;
    await fakeOpenExternal(app, 'success');
    await clickResult(page, BEEF);
    await expect.poll(() => recordsOf(userDataDir)?.length ?? 0, { message: '前提：已有一筆「牛肉麵」紀錄' }).toBe(1);
    const original = recordsOf(userDataDir) ?? [];
    const originalBytes = readLogBytes(userDataDir);
    expect(original[0].name).toBe(BEEF);

    // 改名：既有紀錄仍是「牛肉麵」
    await renameMeal(page, BEEF, '紅燒牛肉麵');
    await settle(page);
    expect(recordsOf(userDataDir), '改名後既有紀錄不變').toEqual(original);
    expectBytesEqual(readLogBytes(userDataDir), originalBytes, '改名不動紀錄檔');

    // 刪除（刪的就是改名後的餐點）：既有紀錄仍是「牛肉麵」
    await deleteMeal(page, '紅燒牛肉麵');
    await dismissAnyPopup(page, 1500);
    await settle(page);
    expect(recordsOf(userDataDir), '刪除後既有紀錄不變').toEqual(original);
    expectBytesEqual(readLogBytes(userDataDir), originalBytes, '刪除不動紀錄檔');
    expect(await openCalls(app), '改名與刪除不會開啟地圖').toEqual([BEEF_URL]);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('紀錄時段以結果卡為準', async () => {
  // AC-10：Given 我在不是目前時鐘時段的分頁（例如時鐘屬晚餐時手動切到午餐）轉出「牛肉麵」，When 我點擊結果，Then 新增的紀錄時段是結果卡的時段「lunch」，不是時鐘時段
  // 結果卡時段：午餐；若執行當下的本機真實時間正好屬於午餐，改用晚餐（所以結果卡時段一定不等於 main 看到的本機時鐘時段）。
  // renderer 的時鐘用 page.clock.setFixedTime 在「轉出後、點擊前」跨過結果卡時段的結尾（14:58→15:01 或 20:58→21:01）。
  const real = clockPeriodNow();
  const card: Period = real === 'lunch' ? 'dinner' : 'lunch';
  const label = LABEL_OF[card];
  const spinTime = card === 'lunch' ? new Date(2026, 11, 15, 14, 58, 0) : new Date(2026, 11, 15, 20, 58, 0);
  const clickTime = card === 'lunch' ? new Date(2026, 11, 15, 15, 1, 0) : new Date(2026, 11, 15, 21, 1, 0);
  expect(PERIOD_OF[label]).toBe(card);
  expect(card, '前提：結果卡時段不等於本機真實時鐘所屬時段').not.toBe(real);

  const launched = await launchWithMeals({ meals: only(label, LUNCH), tab: label });
  let cleanupError: unknown;
  try {
    const { app, page, userDataDir } = launched;
    await fakeOpenExternal(app, 'success');

    await page.clock.setFixedTime(spinTime);
    await spinUntil(page, (result) => result.name === BEEF, `「${BEEF}」`);
    expect(await readResult(page)).toEqual({ label, name: BEEF });

    // renderer 的時鐘跨過時段邊界後才點擊
    await page.clock.setFixedTime(clickTime);
    await clickResult(page, BEEF);
    await expect.poll(() => recordsOf(userDataDir)?.length ?? 0, { message: '應新增一筆紀錄' }).toBe(1);
    const [record] = recordsOf(userDataDir) ?? [];
    expect(record.period, `紀錄時段為結果卡的「${card}」，不是 renderer 時鐘（點擊時 ${clickTime.toTimeString().slice(0, 5)}）或本機真實時鐘（${real}）的時段`).toBe(card);
    expect(record.name).toBe(BEEF);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('開地圖失敗不新增也不剔除紀錄', async () => {
  // AC-11：Given 紀錄檔已有紀錄，When 我點擊結果但開啟 Google Maps 失敗，Then 紀錄檔內容與點擊前逐位元組相同，沒有新增也沒有剔除
  // 以「已滿 10 筆」的紀錄檔驗證：若失敗也被當成成功，會剔除第一筆並新增一筆。
  const launched = await launchLunchAtBeef({ beforeLaunch: (dir) => writeLog(dir, seedRecords(10)) });
  let cleanupError: unknown;
  try {
    const { app, page, userDataDir } = launched;
    await fakeOpenExternal(app, 'fail');
    const before = readLogBytes(userDataDir);
    expect(before, '前提：紀錄檔存在').not.toBeNull();

    await clickResult(page, BEEF);
    await expect(failAlert(page), '前提：確實走到開啟失敗的路徑').toBeVisible();
    expect(await openCalls(app), '有嘗試用 shell.openExternal 開啟').toEqual([BEEF_URL]);
    await settle(page);
    expectBytesEqual(readLogBytes(userDataDir), before, '開啟失敗：紀錄檔逐位元組相同');
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('離線但瀏覽器有開照常記錄並剔除最舊一筆', async () => {
  // AC-12：Given 電腦沒有連網且已有 10 筆紀錄，When 我點擊結果「牛肉麵」且瀏覽器有被叫起，Then 視為開啟成功，剔除最早寫入的一筆並新增這一筆
  const full = seedRecords(10);
  const launched = await launchLunchAtBeef({ beforeLaunch: (dir) => writeLog(dir, full) });
  let cleanupError: unknown;
  try {
    const { app, page, userDataDir } = launched;
    await fakeOpenExternal(app, 'success');
    await app.evaluate(({ session }) => {
      session.defaultSession.enableNetworkEmulation({ offline: true });
    });

    const t0 = Date.now();
    await clickResult(page, BEEF);
    await expect.poll(() => openCalls(app), { message: '離線時仍以 shell.openExternal 開啟地圖' }).toEqual([BEEF_URL]);
    await expect
      .poll(() => recordsOf(userDataDir)?.at(-1)?.name, { message: '離線也視為成功：新的一筆接在最後' })
      .toBe(BEEF);
    const records = recordsOf(userDataDir) ?? [];
    expect(records, '仍是 10 筆').toHaveLength(10);
    expect(records.slice(0, 9), '剔除最早寫入的一筆，其餘依序前移').toEqual(full.slice(1));
    expect(records[9].period).toBe('lunch');
    expectTimeIsNow(records[9].time, t0, Date.now(), 'AC-12');
    await expectNoErrorShown(page, '離線');
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('App 開著時紀錄檔損毀則本次不寫入且不覆蓋', async () => {
  // AC-14：Given 餐點庫正常、App 已開啟後 hunger-map-log.json 被改成非 JSON 內容，When 我點擊結果且開啟成功，
  //        Then Google Maps 照常開啟、畫面不出現錯誤，hunger-map-log.json 內容與點擊前逐位元組相同（Amber 2026-12-22 裁決 D2）
  const launched = await launchLunchAtBeef({ beforeLaunch: (dir) => writeLog(dir, seedRecords(2)) });
  let cleanupError: unknown;
  try {
    const { app, page, userDataDir } = launched;
    await fakeOpenExternal(app, 'success');

    // App 開著時，紀錄檔被外部改成非 JSON
    writeRawLog(userDataDir, CORRUPT);
    const mealsBefore = readMealsBytes(userDataDir);

    await clickResult(page, BEEF);
    await expect.poll(() => openCalls(app), { message: '紀錄檔損毀時 Google Maps 仍照常開啟' }).toEqual([BEEF_URL]);
    await settle(page, 1500);

    await expectNoErrorShown(page, '開著時紀錄檔損毀');
    expectBytesEqual(readLogBytes(userDataDir), CORRUPT, '本次寫入失敗：hunger-map-log.json 與點擊前逐位元組相同（不可用記憶體裡的紀錄覆寫）');
    expectBytesEqual(readMealsBytes(userDataDir), mealsBefore, '餐點庫不受影響');
    await expectLunchMealsIntact(page, '開著時紀錄檔損毀後');
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('開啟時紀錄檔損毀不擋主功能且損毀內容不被覆寫', async () => {
  // AC-15：Given 餐點庫正常但開啟 App 前 hunger-map-log.json 已損毀，When 我開啟 App 並點擊結果，Then 不出現錯誤畫面，餐點庫與轉盤正常、
  //        Google Maps 照常開啟，資料夾中仍有一個檔案的內容與損毀內容完全相同（沒有被新紀錄覆寫）
  // 改名保留與重建屬 #24；本測試只要求損毀內容仍以某個檔名留在資料夾中，所以 #24 合併後（損毀檔被改名保留）也成立。
  const launched = await launchLunchAtBeef({ beforeLaunch: (dir) => writeRawLog(dir, CORRUPT) });
  let cleanupError: unknown;
  try {
    const { app, page, userDataDir } = launched;
    await fakeOpenExternal(app, 'success');
    await expectNoErrorShown(page, '開啟後');
    await expect(page.locator('[role="tab"]')).toHaveCount(4);

    await clickResult(page, BEEF);
    await expect.poll(() => openCalls(app), { message: '紀錄檔損毀時 Google Maps 仍照常開啟' }).toEqual([BEEF_URL]);
    await settle(page, 1500);

    await expectNoErrorShown(page, '點擊後');
    await expectLunchMealsIntact(page, '開啟前紀錄檔已損毀');
    expect(filesWithContent(userDataDir, CORRUPT), '資料夾中仍有一個檔案的內容與損毀內容完全相同（沒有被新紀錄覆寫）').not.toEqual([]);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('main 的 stdout 與 stderr 不含餐點名稱', async () => {
  // AC-16：Given 我新增名稱為「牛肉麵」的餐點並轉出它，When 我點擊結果（開地圖成功一次、失敗一次，並造成一次紀錄寫入失敗）的整個過程中收集 main process 的 stdout 與 stderr，
  //        Then 收集到的輸出中都沒有出現「牛肉麵」（SEC-A #6）
  // 收集從 _electron.launch 之後立刻開始（含新增餐點的過程）。這裡只比對字面名稱；名稱經 encodeURIComponent 後的網址形式不在本條 AC 範圍。
  const launched = await launchLunchAtBeef();
  let cleanupError: unknown;
  try {
    const { app, page, userDataDir } = launched;
    await fakeOpenExternal(app, 'success');

    // 1) 成功一次：寫入紀錄
    await clickResult(page, BEEF);
    await expect.poll(() => recordsOf(userDataDir)?.length ?? 0, { message: '成功開啟後應有紀錄' }).toBe(1);

    // 2) 失敗一次：顯示失敗提示後關閉
    await setOpenMode(app, 'fail');
    await clickResult(page, BEEF);
    const alert = failAlert(page);
    await expect(alert).toBeVisible();
    await alert.getByRole('button', { name: CLOSE, exact: true }).click();
    await expect(alert).toBeHidden();

    // 3) 造成一次紀錄寫入失敗：紀錄檔被改成非 JSON 後再成功開啟
    await setOpenMode(app, 'success');
    writeRawLog(userDataDir, CORRUPT);
    await clickResult(page, BEEF);
    await expect.poll(async () => (await openCalls(app)).length, { message: '三次點擊都應呼叫 openExternal' }).toBe(3);
    await settle(page, 1500);
    expectBytesEqual(readLogBytes(userDataDir), CORRUPT, '前提：這次紀錄寫入確實失敗（紀錄檔沒被覆寫）');

    // 關閉 App 後再檢查（結束時才印出的訊息也要涵蓋）
    await app.close();
    const stdout = Buffer.concat(launched.output.stdout).toString('utf8');
    const stderr = Buffer.concat(launched.output.stderr).toString('utf8');
    expect(stdout, `main 的 stdout 不得含餐點名稱「${BEEF}」`).not.toContain(BEEF);
    expect(stderr, `main 的 stderr 不得含餐點名稱「${BEEF}」`).not.toContain(BEEF);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

// ---------- 額外測試（Issue 驗收欄沒列；說明見檔頭） ----------

test('新增刪改餐點與切換時段不寫紀錄', async () => {
  // 額外：Issue「規則」：轉盤、重轉、切換時段、新增刪改餐點都不寫紀錄
  const seeded = seedRecords(2);
  const launched = await launchWithMeals({
    meals: only('午餐', LUNCH),
    tab: '午餐',
    beforeLaunch: (dir) => writeLog(dir, seeded),
  });
  let cleanupError: unknown;
  try {
    const { app, page, userDataDir } = launched;
    await fakeOpenExternal(app, 'success');
    const before = readLogBytes(userDataDir);

    // 切換時段（晚餐沒有餐點，可能跳出不足彈窗，selectTab 會關掉）後切回
    await selectTab(page, '晚餐');
    await selectTab(page, '午餐');
    // 新增、改名、刪除一個餐點
    await addMealHere(page, '新增麵', ['午餐']);
    await renameMeal(page, '新增麵', '改名麵');
    await deleteMeal(page, '改名麵');
    await dismissAnyPopup(page, 1000);
    // 轉盤與重轉
    await spinOnce(page);
    await spinOnce(page);

    await settle(page);
    expect(await openCalls(app), '沒有點擊結果就沒有開啟地圖').toEqual([]);
    expectBytesEqual(readLogBytes(userDataDir), before, '切換時段與新增刪改餐點：紀錄檔位元組不變');
    expect(recordsOf(userDataDir)).toEqual(seeded);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('讀到超過十筆的合法紀錄不算損毀且寫入後只留最後十筆', async () => {
  // 額外：Issue 表「讀到 12 筆合法紀錄」、規則「超過 10 筆不算損毀，下次寫入只保留陣列最後 10 筆」（SEC-D #5）
  const twelve = seedRecords(12);
  const launched = await launchLunchAtBeef({ beforeLaunch: (dir) => writeLog(dir, twelve) });
  let cleanupError: unknown;
  try {
    const { app, page, userDataDir } = launched;
    await fakeOpenExternal(app, 'success');
    expectBytesEqual(readLogBytes(userDataDir), Buffer.from(JSON.stringify({ version: 1, records: twelve }, null, 2), 'utf8'), '前提：開啟 App 時不整理超過 10 筆的合法紀錄檔');

    await clickResult(page, BEEF);
    await expect
      .poll(() => recordsOf(userDataDir)?.at(-1)?.name, { message: '新的一筆應接在最後' })
      .toBe(BEEF);
    const records = recordsOf(userDataDir) ?? [];
    expect(records, '只保留最後 10 筆').toHaveLength(10);
    expect(records.slice(0, 9), '保留原陣列最後 9 筆再加新的一筆').toEqual(twelve.slice(3));
    await settle(page, 500);
    await expectNoErrorShown(page, '超過 10 筆的合法紀錄');

    // 不算損毀：沒有產生任何舊檔或改名檔（資料夾中與紀錄有關的檔案只有 hunger-map-log.json）
    const related = fs.readdirSync(userDataDir).filter((name) => /map-log/i.test(name));
    expect(related, '合法紀錄檔不應被改名保留').toEqual([MAP_LOG_FILE]);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('偽造時段不寫入紀錄', async () => {
  // 額外：Issue 表「偽造時段：IPC 傳入未知時段值 → main 拒絕，不開地圖、不寫紀錄」
  const launched = await launchWithMeals({ meals: only('午餐', LUNCH), tab: '午餐' });
  let cleanupError: unknown;
  try {
    const { app, page, userDataDir } = launched;
    await fakeOpenExternal(app, 'success');

    const beefId = findMealId(readMealsJson(userDataDir), BEEF);
    expect(beefId, '資料檔中應找得到「牛肉麵」的 id（JSON 內含該名稱且有 id 欄位的物件）').not.toBeUndefined();
    const forged: { title: string; args: unknown[] }[] = [
      { title: '未知時段', args: [beefId, 'brunch'] },
      { title: '時段為空字串', args: [beefId, ''] },
      { title: '時段為中文標籤而非 id', args: [beefId, '午餐'] },
      { title: '時段大小寫不符', args: [beefId, 'LUNCH'] },
      { title: '時段為 null', args: [beefId, null] },
      { title: '時段為 undefined', args: [beefId, undefined] },
      { title: '時段為完整網址', args: [beefId, 'https://evil.example/phish?q=1'] },
      { title: '物件參數：未知時段', args: [{ id: beefId, period: 'brunch' }] },
    ];
    for (const item of forged) {
      const call = await callHunger(page, 'openMaps', item.args);
      expect(call.available, `${item.title}：window.hunger.openMaps 應存在（沿用 #22 的介面假設）`).toBe(true);
    }
    await settle(page);
    expect(await openCalls(app), '偽造的請求一律不得呼叫 shell.openExternal').toEqual([]);
    expect(fs.existsSync(logPathOf(userDataDir)), '偽造的請求不得寫入紀錄').toBe(false);
    await expectNoErrorShown(page, '偽造時段');

    // 對照組：同一個 API 送出合法請求（真實的餐點 id 與時段）會開啟地圖並寫入一筆紀錄
    const ok = await callHunger(page, 'openMaps', [beefId, 'lunch']);
    expect(ok.outcome, '合法請求應成功回傳').toBe('returned');
    await expect.poll(() => openCalls(app), { message: '合法請求應開啟地圖' }).toEqual([BEEF_URL]);
    await expect.poll(() => recordsOf(userDataDir)?.length ?? 0, { message: '合法請求應寫入一筆紀錄' }).toBe(1);
    const [record] = recordsOf(userDataDir) ?? [];
    expect(record.period).toBe('lunch');
    expect(record.name).toBe(BEEF);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('開啟失敗且沒有紀錄檔時不建立紀錄檔', async () => {
  // 額外：Issue 表「開啟失敗」與「紀錄檔不存在」：失敗不寫紀錄，也就不應建立紀錄檔（只在第一次「成功」開地圖時建立）
  const launched = await launchLunchAtBeef();
  let cleanupError: unknown;
  try {
    const { app, page, userDataDir } = launched;
    await fakeOpenExternal(app, 'fail');
    expect(fs.existsSync(logPathOf(userDataDir)), '前提：紀錄檔不存在').toBe(false);

    await clickResult(page, BEEF);
    await expect(failAlert(page), '前提：確實走到開啟失敗的路徑').toBeVisible();
    await settle(page);
    expect(fs.existsSync(logPathOf(userDataDir)), '開啟失敗：沒有建立紀錄檔').toBe(false);

    // 之後成功開啟一次，才建立紀錄檔並寫入一筆
    await setOpenMode(app, 'success');
    await clickResult(page, BEEF);
    await expect.poll(() => recordsOf(userDataDir)?.length ?? 0, { message: '成功開啟後才建立紀錄檔' }).toBe(1);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});
