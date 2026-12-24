// QA 驗收測試：Issue #24 AC-1 至 AC-5（五條 integration；AC-6、AC-7 為單元測試，見 tests/acceptance/unit/backup-name.test.ts），另加七個「額外」測試
// 依據：Issue #24「規則或規格」「錯誤與邊界情境」「驗收條件」「驗收測試」；PRD v0.8.1 F11、§7「資料安全」、§9.1 Q13、§9.2 C1、§9.4 P4、P5、P7；
//       US-07 AC10、AC11；設計 docs/design/README.md §8.7；資安 SEC-C #1、#2、#9、SEC-D #1–#4、SEC-E #4。
//
// 額外測試（Issue 驗收測試欄沒列，但「規則或規格」或「錯誤與邊界情境」表有寫；之後由 Spec 補進驗收欄，名稱已照 Issue 命名風格取好）：
//   - 異常有多份紀錄舊檔時全部刪除只留最新一份            （規則步驟 2：「異常有多份時全部刪除，才能維持只留 1 份」）
//   - 紀錄檔不存在時不改名也不建舊檔                      （規則：「讀檔錯誤碼 ENOENT → 空紀錄，不改名、不建舊檔」）
//   - 內容不符格式的紀錄檔視為損毀                        （規則：「非 JSON、不符 schema → 一律視為損毀」）
//   - 紀錄檔讀不到時比照損毀處理                          （表：「讀不到（被鎖住）：比照損毀處理」；以 #10 契約的「在資料檔位置建立同名資料夾」造成 ENOENT 以外的讀檔錯誤）
//   - 餐點庫讀取失敗時不處理紀錄檔                        （表：「餐點庫讀取失敗：不處理紀錄檔」；錯誤畫面本身屬 #25／#26，本測試只看紀錄檔與舊檔沒被動到）
//   - 刪不掉前一份的障礙解除後重試完成輪替                （表：「重試成功」；US-07 AC11：「鎖定解除後按重試，依前述流程刪除前一份、改名這一份並重建」；AC-4 只驗改名失敗那一種）
//   - 提示列符合設計稿的樣式與無障礙屬性                  （規則「提示列」：底色、框、圓角、role="status"＋aria-live="polite"、「關閉提示」44×44、固定文字不含路徑或例外訊息）
//   未測的表列情境（原因見回報的契約缺口）：
//     「刪除回報成功但檔名還在」（Windows 延遲刪除）：沒有對應的故障值，無法在 e2e 重現。
//     「打包版本設了故障注入變數」：屬 #10 AC-9（單元），e2e 不跑打包版本。
//     窄版提示列（內容寬度 < 960 的精簡文案、高 60）：窄版版面屬 #27，現階段無法驗證，留待 #27／#28 的驗收。
//
// 啟動方式（Amber 裁決）：所有測試只經由 launchWithMeals() 啟動並準備初始狀態（與 #22、#23 同形）。
//   目前實作＝（可選）先在 userData 目錄放好檔案（紀錄檔、舊檔）＋（可選）故障注入環境變數＋全新或指定的 userData 目錄＋跳過首次引導＋關閉不足彈窗＋經畫面新增餐點。
//   日後 Spec 定義「測試啟動契約」後，只需要改 launchWithMeals() 這一個函式。
//
// 故障注入（Issue #24「測試用故障注入」、#10 契約；見回報的說明與契約缺口）：
//   - AC-3 用 `HUNGER_TEST_FAULTS=maplog-delete-prev`（刪前一份舊檔失敗），AC-4 用 `maplog-rename`（改名損毀檔失敗）。
//     QA 先評估了「真實檔案狀態」：Linux 只能靠把 userData 目錄設成唯讀，但那會讓餐點庫同時寫不進去（AC-3 要求新增餐點照常成功），Windows 也沒有穩定的辦法，所以改用故障注入。
//   - 「障礙解除」＝在 main process 刪掉 `process.env.HUNGER_TEST_FAULTS`（liftFaults）。這個假設要求 main 在**每次執行整理流程時**都重新以
//     `testOverrides(app.isPackaged, process.env).faults` 取值（不在啟動時快取）；契約沒有這樣寫，見回報的缺口 G1。
//   - 故障注入不能讓檔案內容改變：兩種故障都只是「該步驟失敗」，所以失敗後的檔案狀態用真實檔案比對。
//
// 攔截 shell.openExternal、轉盤隨機性、時間：同 #23（見 map-log.spec.ts 檔頭）。
//   - 轉盤結果是隨機的，需要特定結果（「牛肉麵」）用 spinUntil：三個餐點、每次機率 1/3，最多轉 40 次，仍轉不到的機率 (2/3)^40 ≈ 9×10^-8。
//   - 紀錄舊檔的檔名時間戳記（本地時間）在 main 以 new Date() 產生，e2e 只驗：格式正確、落在「啟動前後的本機時間」之內。
//
// 假設（Issue 未明確定義；見回報的「契約缺口」）：
//  - 紀錄檔 hunger-map-log.json 在 userData 目錄；結構 `{ "version": 1, "records": [ { time, period, name } ] }`（沿用 #23「檔案結構」）；「新的空紀錄」＝ version 1、records 為空陣列。
//  - 提示列：`role="status"` 的元素，文字含固定標題；按鈕「重試」「關閉提示」（aria-label）在該元素內或頁面上以可見名稱定位；
//    「重試中…」時按鈕的可見文字為「重試中…」且 disabled（或 aria-disabled）；成功後同一個 role="status" 元素的文字含「已恢復記錄地圖開啟紀錄」。
//  - 「重試中…」可能只存在很短的時間，所以以 MutationObserver（在頁面內）記錄「是否出現過、出現時是否停用」，不靠輪詢。
//  - 「4 秒後消失」：以兩次觀察的時間差驗證（從文字出現到整個提示列消失），容許 3 至 7 秒。
//  - 「提示列在版面流內」：以 computed style 的 position 不是 fixed／absolute、提示列的矩形不與任何可見按鈕或分頁重疊、且在品牌文字「Hunger」之下判定。
//  - 改名後的舊檔檔名時間用本地時間；改名保留的內容與損毀檔逐位元組相同。
//  - 其他（結果卡、新增餐點、首次引導、不足彈窗等入口）全部沿用 #11–#23 的假設，詳見 tests/acceptance/e2e/open-maps.spec.ts 與 map-log.spec.ts 檔頭。
import * as crypto from 'node:crypto';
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
  output: ProcessOutput;
}

const LABELS = ['早餐', '午餐', '晚餐', '宵夜'] as const;
type Label = (typeof LABELS)[number];

const MEALS_FILE = 'hunger-meals.json';
const MAP_LOG_FILE = 'hunger-map-log.json';

const MAPS_PREFIX = 'https://www.google.com/maps/search/?api=1&query=';
const BEEF = '牛肉麵';
const BEEF_URL = MAPS_PREFIX + encodeURIComponent(BEEF);

const FAIL_TITLE = '無法開啟瀏覽器搜尋 Google Maps';

interface Size {
  width: number;
  height: number;
}
const WIDE: Size = { width: 1280, height: 800 };

const LUNCH = [BEEF, '滷肉飯', '排骨飯'] as const;

// ---------- 提示列（設計 §8.7；Issue「提示列」固定文字） ----------

const BAR_TITLE = '地圖開啟紀錄暫停寫入';
const BAR_BODY = '整理舊紀錄檔時失敗（檔案可能正被其他程式使用）。紀錄內容沒有遺失；餐點庫、轉盤與開啟 Google Maps 都照常可用。';
const BAR_STILL_FAILED = '仍無法處理。';
const BAR_RESTORED = '已恢復記錄地圖開啟紀錄';
const RETRY = '重試';
const RETRYING = '重試中…';
const DISMISS = '關閉提示';

// ---------- 測試用的檔案內容 ----------

// 紀錄檔被外部程式改壞（非 JSON）的內容；刻意含中文以確認以位元組比對
const CORRUPT = Buffer.from('{"version":1,"records":[ 被外部程式改壞的內容 <<<', 'utf8');
// 前一份紀錄舊檔的內容（與 CORRUPT 不同，才分得出留下的是哪一份）
const PREV_A = Buffer.from('前一份紀錄舊檔 A：不是合法 JSON {{{', 'utf8');
const PREV_B = Buffer.from('前一份紀錄舊檔 B：另一份異常多出來的舊檔 [[[', 'utf8');
// 餐點庫舊檔（#25 的產物；本 Issue 的輪替完全不可碰）
const MEALS_OLD = Buffer.from('舊餐點庫備份：不是合法 JSON，也不可被刪除或改寫', 'utf8');

const PREV_A_NAME = 'hunger-map-log.corrupt-20261130-210000.json';
const PREV_B_NAME = 'hunger-map-log.corrupt-20261128-100000-2.json';
const MEALS_OLD_NAME = 'hunger-meals.corrupt-20261201-080000.json';

const BACKUP_RE = /^hunger-map-log\.corrupt-(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})(?:-(\d+))?\.json$/;

interface MealSeed {
  name: string;
  periods: readonly Label[];
}

// 每個餐點只勾同一個時段
function only(label: Label, names: readonly string[]): MealSeed[] {
  return names.map((name) => ({ name, periods: [label] }));
}

// ---------- 檔案輔助 ----------

function userPath(userDataDir: string, name: string): string {
  return path.join(userDataDir, name);
}

function sha256(content: Buffer): string {
  return crypto.createHash('sha256').update(content).digest('hex');
}

function writeFile(userDataDir: string, name: string, content: Buffer): void {
  fs.writeFileSync(userPath(userDataDir, name), content);
}

// 檔案的原始位元組；不存在（或是資料夾）回傳 null
function readBytes(userDataDir: string, name: string): Buffer | null {
  const file = userPath(userDataDir, name);
  try {
    return fs.statSync(file).isFile() ? fs.readFileSync(file) : null;
  } catch {
    return null;
  }
}

function expectBytesEqual(actual: Buffer | null, expected: Buffer | null, message: string): void {
  expect(actual === null ? null : actual.toString('hex'), message).toBe(expected === null ? null : expected.toString('hex'));
}

interface LogRecord {
  time: string;
  period: string;
  name: string;
}

interface LogFile {
  version: unknown;
  records: LogRecord[];
}

// 解析紀錄檔；不存在或無法解析時回傳 null（輪詢用，不丟例外）
function readLog(userDataDir: string): LogFile | null {
  try {
    const bytes = readBytes(userDataDir, MAP_LOG_FILE);
    return bytes === null ? null : (JSON.parse(bytes.toString('utf8')) as LogFile);
  } catch {
    return null;
  }
}

function recordsOf(userDataDir: string): LogRecord[] | null {
  return readLog(userDataDir)?.records ?? null;
}

// userData 目錄（遞迴）中，檔名含 map-log 或 corrupt 的所有檔案與資料夾 → 內容 sha256（資料夾為 'dir'）。
// 用來證明「沒有新增、改動或刪除任何紀錄相關檔案」（含暫存檔：檔名一定含 map-log）。
function relatedSnapshot(userDataDir: string): Record<string, string> {
  const found: Record<string, string> = {};
  const stack: string[] = [''];
  while (stack.length > 0) {
    const rel = stack.pop();
    if (rel === undefined) break;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(path.join(userDataDir, rel), { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      const relPath = path.join(rel, entry.name);
      const related = /map-log|corrupt/.test(entry.name);
      if (entry.isDirectory()) {
        if (related) found[relPath] = 'dir';
        stack.push(relPath);
      } else if (entry.isFile() && related) {
        try {
          found[relPath] = sha256(fs.readFileSync(path.join(userDataDir, relPath)));
        } catch {
          // 檔案在掃描期間被移除：略過
        }
      }
    }
  }
  return found;
}

// userData 根目錄中名稱以 hunger-map-log 開頭的項目（含 hunger-map-log.json 本身與所有舊檔、暫存檔）
function mapLogEntries(userDataDir: string): string[] {
  return fs
    .readdirSync(userDataDir)
    .filter((name) => name.startsWith('hunger-map-log'))
    .sort();
}

// 符合錨定格式的紀錄舊檔檔名
function strictBackups(userDataDir: string): string[] {
  return mapLogEntries(userDataDir).filter((name) => BACKUP_RE.test(name));
}

// 舊檔檔名所代表的本地時間（毫秒）
function backupTime(name: string): number {
  const match = BACKUP_RE.exec(name);
  if (match === null) throw new Error(`不是紀錄舊檔檔名：${name}`);
  const [, y, mo, d, h, mi, s] = match.map(Number);
  return new Date(y, mo - 1, d, h, mi, s).getTime();
}

// 輪替完成後的狀態：資料夾中只有 hunger-map-log.json 與「剛好 1 份」內容為 expected 的舊檔；新紀錄檔是合法的空紀錄
function expectRotated(userDataDir: string, expected: Buffer, t0: number, t1: number, where: string): string {
  const entries = mapLogEntries(userDataDir);
  const backups = strictBackups(userDataDir);
  expect(backups, `${where}：紀錄舊檔始終只有 1 份`).toHaveLength(1);
  expect(entries, `${where}：紀錄相關檔案只有新紀錄檔與那 1 份舊檔（沒有暫存檔或其他舊檔）`).toEqual([MAP_LOG_FILE, backups[0]].sort());
  const [backup] = backups;
  expectBytesEqual(readBytes(userDataDir, backup), expected, `${where}：舊檔內容與這次損毀的內容逐位元組相同`);
  const at = backupTime(backup);
  expect(at, `${where}：舊檔檔名的時間（本地時間）不早於啟動前`).toBeGreaterThanOrEqual(t0 - 3000);
  expect(at, `${where}：舊檔檔名的時間（本地時間）不晚於處理後`).toBeLessThanOrEqual(t1 + 3000);
  const log = readLog(userDataDir);
  expect(log, `${where}：新紀錄檔是合法 JSON`).not.toBeNull();
  expect(log?.version, `${where}：新紀錄檔 version`).toBe(1);
  expect(log?.records, `${where}：新紀錄檔是空紀錄`).toEqual([]);
  return backup;
}

// 「輪替完成」的輪詢條件：資料夾中已有符合格式的舊檔、且新紀錄檔已是合法 JSON
function isRotationDone(userDataDir: string): boolean {
  return strictBackups(userDataDir).length >= 1 && readLog(userDataDir) !== null;
}

// ---------- 啟動與準備初始狀態（唯一入口） ----------

interface LaunchPlan {
  // 依建立順序排列的餐點
  meals: readonly MealSeed[];
  // 啟動完成後停在哪個時段；預設為第一個餐點的第一個時段（沒有餐點、也沒指定時不切換）
  tab?: Label;
  // 沿用既有的 userData 目錄；不指定就建立全新的暫存目錄
  userDataDir?: string;
  // 啟動 App 之前在 userData 目錄放好檔案（例如紀錄檔、舊檔）
  beforeLaunch?: (userDataDir: string) => void;
  // 故障注入（HUNGER_TEST_FAULTS 的值，逗號串接）；不指定就不注入
  faults?: readonly string[];
  // false：不等待主畫面（餐點庫讀不到時沒有分頁），只等視窗載入完成；預設 true
  mainScreen?: boolean;
}

// 啟動 App 並準備初始狀態（與 #16–#23 的 launchWithMeals 同形，另加 faults、mainScreen）。
async function launchWithMeals(plan: LaunchPlan): Promise<Launched> {
  const userDataDir = plan.userDataDir ?? fs.mkdtempSync(path.join(os.tmpdir(), 'hunger-e2e-'));
  plan.beforeLaunch?.(userDataDir);
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined) env[key] = value;
  }
  // 不要讓外部環境影響測試：故障注入只由本測試指定；ELECTRON_RUN_AS_NODE 會讓 Electron 變成純 Node。
  delete env.HUNGER_TEST_FAULTS;
  delete env.ELECTRON_RUN_AS_NODE;
  env.HUNGER_TEST_USER_DATA_DIR = userDataDir;
  if (plan.faults !== undefined && plan.faults.length > 0) env.HUNGER_TEST_FAULTS = plan.faults.join(',');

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
    if (plan.mainScreen === false) return launched;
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

// 故障注入的「障礙解除」：刪掉 main process 的 HUNGER_TEST_FAULTS（假設 main 每次執行整理流程都重新取值，見檔頭與回報缺口 G1）
async function liftFaults(app: ElectronApplication): Promise<void> {
  await app.evaluate(() => {
    delete process.env.HUNGER_TEST_FAULTS;
  });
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

// ---------- 表單：新增 ----------

function addDialogOf(page: Page): Locator {
  return page.getByRole('dialog', { name: '新增餐點' });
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

async function spinToBeef(page: Page): Promise<void> {
  await spinUntil(page, (result) => result.name === BEEF, `「${BEEF}」`);
}

// 點擊目前的結果（名稱已知）
async function clickResult(page: Page, name: string): Promise<void> {
  await mapsButton(page, name).click();
}

// ---------- 替換 shell.openExternal（在 main process） ----------

// 把 main 的 shell.openExternal 換成記錄器；之後的呼叫只記錄 url，不開瀏覽器，一律回報成功。
async function fakeOpenExternal(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ shell }) => {
    const g = globalThis as unknown as { __qaMaps?: { calls: string[] } };
    const state = { calls: g.__qaMaps?.calls ?? [] };
    g.__qaMaps = state;
    shell.openExternal = async (url: string) => {
      state.calls.push(String(url));
    };
  });
}

// 到目前為止傳給 shell.openExternal 的網址
async function openCalls(app: ElectronApplication): Promise<string[]> {
  return app.evaluate(() => {
    const g = globalThis as unknown as { __qaMaps?: { calls: string[] } };
    return [...(g.__qaMaps?.calls ?? [])];
  });
}

// 轉到牛肉麵、替換 openExternal、點擊結果，等到 openExternal 被呼叫第 expectedCalls 次
async function clickBeefAndWait(launched: Launched, expectedCalls: number): Promise<void> {
  const { app, page } = launched;
  await clickResult(page, BEEF);
  await expect
    .poll(async () => (await openCalls(app)).length, { message: 'Google Maps 應照常開啟' })
    .toBe(expectedCalls);
  expect(await openCalls(app)).toEqual(Array.from({ length: expectedCalls }, () => BEEF_URL));
}

// ---------- 畫面狀態 ----------

// 文字不為空的 alert（常駐的空 alert 區域不算）
async function alertTexts(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll('[role="alert"]'))
      .map((element) => (element.textContent ?? '').trim())
      .filter((text) => text !== ''),
  );
}

// 畫面上沒有任何錯誤提示、也沒有開著的對話框（提示列是 role="status"，不算 alert）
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

function mealsHave(userDataDir: string, name: string): boolean {
  const bytes = readBytes(userDataDir, MEALS_FILE);
  if (bytes === null) return false;
  try {
    return findMealId(JSON.parse(bytes.toString('utf8')) as unknown, name) !== undefined;
  } catch {
    return false;
  }
}

// ---------- 提示列 ----------

function barOf(page: Page): Locator {
  return page.getByRole('status').filter({ hasText: new RegExp(`${BAR_TITLE}|${BAR_RESTORED}`) });
}

function retryButton(bar: Locator): Locator {
  return bar.getByRole('button', { name: RETRY, exact: true });
}

function dismissButton(page: Page): Locator {
  return page.getByRole('button', { name: DISMISS, exact: true });
}

function squash(text: string): string {
  return text.replace(/\s+/g, '');
}

// 提示列只有固定文字：標題＋內文（可加前綴）＋「重試」，其餘沒有任何文字，也沒有路徑、檔名、程式名稱或例外訊息（SEC-D #4、SEC-E #4）
async function expectBarFixedText(bar: Locator, userDataDir: string, prefix: string, where: string): Promise<void> {
  const text = squash((await bar.textContent()) ?? '');
  const title = squash(BAR_TITLE);
  const body = squash(prefix + BAR_BODY);
  expect(text, `${where}：含固定標題`).toContain(title);
  expect(text, `${where}：含固定內文${prefix === '' ? '' : `（前加「${prefix}」）`}`).toContain(body);
  const residual = text.replace(title, '').replace(body, '').replace(RETRY, '');
  expect(residual, `${where}：除了標題、內文與「重試」之外沒有其他文字`).toBe('');
  // 提示列內所有元素的屬性值（aria-label、title、class…）與文字
  const html = await bar.evaluate((element) => {
    const parts: string[] = [element.textContent ?? ''];
    for (const node of [element, ...Array.from(element.querySelectorAll('*'))]) {
      for (const attribute of Array.from(node.attributes)) parts.push(`${attribute.name}=${attribute.value}`);
    }
    return parts.join('\n');
  });
  const forbidden = [userDataDir, path.basename(userDataDir), 'hunger-map-log', 'corrupt', 'maplog-', 'EBUSY', 'EPERM', 'EACCES', 'EISDIR', 'ENOENT'];
  for (const word of forbidden) {
    expect(html.includes(word), `${where}：提示列的文字與屬性不可含「${word}」`).toBe(false);
  }
}

// 提示列在版面流內且不擋主畫面：不是 fixed／absolute、在頁首品牌文字之下、不與任何可見按鈕或分頁重疊
async function expectBarInFlow(page: Page, bar: Locator, where: string): Promise<void> {
  const brand = await page.getByText('Hunger', { exact: true }).first().boundingBox();
  expect(brand, `${where}：頁首品牌文字「Hunger」可見`).not.toBeNull();
  const info = await bar.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    const overlaps: string[] = [];
    const candidates = Array.from(document.querySelectorAll('button, [role="tab"], a[href], input, textarea, select'));
    for (const other of candidates) {
      if (element.contains(other)) continue;
      if (other.getClientRects().length === 0) continue;
      const r = other.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const intersects = r.left < rect.right && r.right > rect.left && r.top < rect.bottom && r.bottom > rect.top;
      if (intersects) overlaps.push(other.getAttribute('aria-label') ?? (other.textContent ?? '').trim());
    }
    return { top: rect.top, height: rect.height, width: rect.width, position: getComputedStyle(element).position, overlaps };
  });
  expect(['static', 'relative'], `${where}：提示列在版面流內，不是浮在內容上（position=${info.position}）`).toContain(info.position);
  expect(info.height, `${where}：提示列有高度`).toBeGreaterThan(0);
  expect(info.top, `${where}：提示列在頁首品牌文字之下`).toBeGreaterThanOrEqual((brand?.y ?? 0) + (brand?.height ?? 0) - 1);
  expect(info.overlaps, `${where}：提示列沒有蓋住任何按鈕或分頁`).toEqual([]);
}

interface RetryWatch {
  seen: boolean;
  enabledWhileRetrying: boolean;
}

// 在頁面內安裝 MutationObserver，記錄「重試中…」是否出現過、出現時按鈕是否仍可按
async function watchRetrying(page: Page): Promise<void> {
  await page.evaluate((label) => {
    const state: RetryWatch = { seen: false, enabledWhileRetrying: false };
    (window as unknown as { __qaRetry: RetryWatch }).__qaRetry = state;
    const scan = (): void => {
      for (const button of Array.from(document.querySelectorAll('button'))) {
        if ((button.textContent ?? '').replace(/\s+/g, '') !== label) continue;
        state.seen = true;
        if (!(button.disabled || button.getAttribute('aria-disabled') === 'true')) state.enabledWhileRetrying = true;
      }
    };
    new MutationObserver(scan).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
    scan();
  }, RETRYING);
}

async function readRetryWatch(page: Page): Promise<RetryWatch> {
  return page.evaluate(() => (window as unknown as { __qaRetry: RetryWatch }).__qaRetry);
}

// 兩份舊檔狀態：1 份紀錄舊檔 PREV_A ＋ 損毀的紀錄檔 ＋（可選）餐點庫舊檔
function seedSecondCorruption(withMealsOld: boolean): (dir: string) => void {
  return (dir) => {
    writeFile(dir, PREV_A_NAME, PREV_A);
    writeFile(dir, MAP_LOG_FILE, CORRUPT);
    if (withMealsOld) writeFile(dir, MEALS_OLD_NAME, MEALS_OLD);
  };
}

// 第二次損毀、處理失敗時資料夾中紀錄相關檔案的樣子：PREV_A 與損毀檔原封不動
const FROZEN: Record<string, string> = {
  [PREV_A_NAME]: sha256(PREV_A),
  [MAP_LOG_FILE]: sha256(CORRUPT),
};

// ---------- 測試 ----------

test('紀錄檔損毀時改名保留並重建且不擋主畫面', async () => {
  // AC-1：Given 餐點庫正常、hunger-map-log.json 已損毀且資料夾中沒有紀錄舊檔，When 我開啟 App，Then 不出現錯誤畫面、直接進主畫面，餐點庫完整、可以正常轉盤；
  //        資料夾中有一個 hunger-map-log.corrupt-YYYYMMDD-HHmmss.json，內容與損毀檔相同；之後點擊結果會寫入新的紀錄（US-07 AC10）
  const t0 = Date.now();
  const launched = await launchWithMeals({
    meals: only('午餐', LUNCH),
    tab: '午餐',
    beforeLaunch: (dir) => writeFile(dir, MAP_LOG_FILE, CORRUPT),
  });
  let cleanupError: unknown;
  try {
    const { app, page, userDataDir } = launched;
    await fakeOpenExternal(app);

    await expect.poll(() => isRotationDone(userDataDir), { timeout: 10_000, message: '開啟後應把損毀的紀錄檔改名保留並重建空紀錄' }).toBe(true);
    const t1 = Date.now();
    expectRotated(userDataDir, CORRUPT, t0, t1, '第一次損毀');

    // 不出現錯誤畫面、沒有提示列；餐點庫完整、可以轉盤
    await expectNoErrorShown(page, '第一次損毀');
    await expect(barOf(page), '沒有紀錄提示列').toHaveCount(0);
    await expect(page.getByText(BAR_TITLE), '沒有「暫停寫入」提示').toHaveCount(0);
    await expect(page.locator('[role="tab"]')).toHaveCount(4);
    await expectLunchMealsIntact(page, '第一次損毀後');

    // 之後點擊結果會寫入新的紀錄
    await spinToBeef(page);
    await clickBeefAndWait(launched, 1);
    await expect.poll(() => recordsOf(userDataDir)?.length ?? 0, { message: '新的紀錄檔應寫入這次點擊' }).toBe(1);
    const [record] = recordsOf(userDataDir) ?? [];
    expect(record?.name).toBe(BEEF);
    expect(record?.period).toBe('lunch');
    // 舊檔沒有被新紀錄動到
    expect(strictBackups(userDataDir)).toHaveLength(1);
    expectBytesEqual(readBytes(userDataDir, strictBackups(userDataDir)[0]), CORRUPT, '舊檔內容不變');
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('再次損毀時只留最新一份紀錄舊檔且不碰餐點庫舊檔', async () => {
  // AC-2：Given 資料夾中已有 1 份紀錄舊檔與 1 份餐點庫舊檔 hunger-meals.corrupt-20261201-080000.json，且新的紀錄檔又損毀，When 我開啟 App，
  //        Then 前一份紀錄舊檔被刪除、這次的損毀檔改名保留，資料夾中只有 1 份紀錄舊檔；餐點庫舊檔仍在、內容不變（US-07 AC11 前段、SEC-D #1）
  const t0 = Date.now();
  let mealsOldMtime = 0;
  const launched = await launchWithMeals({
    meals: only('午餐', LUNCH),
    tab: '午餐',
    beforeLaunch: (dir) => {
      seedSecondCorruption(true)(dir);
      mealsOldMtime = fs.statSync(userPath(dir, MEALS_OLD_NAME)).mtimeMs;
    },
  });
  let cleanupError: unknown;
  try {
    const { page, userDataDir } = launched;
    await expect
      .poll(() => isRotationDone(userDataDir) && !fs.existsSync(userPath(userDataDir, PREV_A_NAME)), {
        timeout: 10_000,
        message: '開啟後應刪除前一份紀錄舊檔、改名這一份並重建空紀錄',
      })
      .toBe(true);
    const t1 = Date.now();

    const backup = expectRotated(userDataDir, CORRUPT, t0, t1, '再次損毀');
    expect(backup, '新舊檔名不同（前一份已刪除，不是被覆蓋）').not.toBe(PREV_A_NAME);
    expect(fs.existsSync(userPath(userDataDir, PREV_A_NAME)), '前一份紀錄舊檔已被刪除').toBe(false);

    // 餐點庫舊檔仍在、內容不變、沒有被碰過
    expectBytesEqual(readBytes(userDataDir, MEALS_OLD_NAME), MEALS_OLD, '餐點庫舊檔內容不變');
    expect(fs.statSync(userPath(userDataDir, MEALS_OLD_NAME)).mtimeMs, '餐點庫舊檔沒有被改寫').toBe(mealsOldMtime);
    expect(Object.keys(relatedSnapshot(userDataDir)).sort(), '紀錄相關檔案：新紀錄檔、1 份紀錄舊檔、餐點庫舊檔').toEqual([MAP_LOG_FILE, backup, MEALS_OLD_NAME].sort());

    await expectNoErrorShown(page, '再次損毀');
    await expect(barOf(page), '沒有紀錄提示列').toHaveCount(0);
    await expectLunchMealsIntact(page, '再次損毀後');
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('刪不掉前一份舊檔時停止處理並暫停寫入且不擋主畫面', async () => {
  // AC-3：Given 已有 1 份紀錄舊檔、新的紀錄檔又損毀，且前一份紀錄舊檔刪不掉，When 我開啟 App，Then 主畫面照常出現，頁首下方出現提示列「地圖開啟紀錄暫停寫入」與「重試」；
  //        前一份舊檔與損毀檔的內容（hash）都不變，資料夾沒有新增任何檔案；這段期間點擊結果仍開啟 Google Maps 但不寫入紀錄、不建立新檔，新增餐點照常成功；
  //        提示列只有固定文字，沒有路徑、程式名稱或例外訊息（US-07 AC11 P4、P5，SEC-D #4、SEC-E #4）
  // 故障注入：HUNGER_TEST_FAULTS=maplog-delete-prev（刪前一份舊檔失敗）
  const launched = await launchWithMeals({
    meals: only('午餐', LUNCH),
    tab: '午餐',
    faults: ['maplog-delete-prev'],
    beforeLaunch: seedSecondCorruption(false),
  });
  let cleanupError: unknown;
  try {
    const { app, page, userDataDir } = launched;
    await fakeOpenExternal(app);

    // 主畫面照常出現，提示列顯示在頁首下方，有「重試」
    const bar = barOf(page);
    await expect(bar, '出現提示列「地圖開啟紀錄暫停寫入」').toContainText(BAR_TITLE, { timeout: 10_000 });
    await expect(retryButton(bar), '提示列有「重試」').toBeVisible();
    await expect(page.locator('[role="tab"]')).toHaveCount(4);
    await expectBarInFlow(page, bar, '刪前一份失敗');
    await expectBarFixedText(bar, userDataDir, '', '刪前一份失敗');

    // 兩個檔案原封不動，資料夾沒有新增任何紀錄相關檔案（沒有改名、沒有新檔、沒有暫存檔）
    expect(relatedSnapshot(userDataDir), '前一份舊檔與損毀檔的 hash 不變，沒有新增任何檔案').toEqual(FROZEN);
    expectBytesEqual(readBytes(userDataDir, PREV_A_NAME), PREV_A, '前一份舊檔內容不變');
    expectBytesEqual(readBytes(userDataDir, MAP_LOG_FILE), CORRUPT, '損毀檔內容不變');
    await expectNoErrorShown(page, '刪前一份失敗');

    // 餐點庫與轉盤照常可用
    await expectLunchMealsIntact(page, '刪前一份失敗');

    // 點擊結果：Google Maps 照常開啟，但不寫入紀錄、不建立新檔
    await spinToBeef(page);
    await clickBeefAndWait(launched, 1);
    await settle(page, 1500);
    expect(relatedSnapshot(userDataDir), '暫停期間點擊結果：沒有寫入紀錄、沒有新檔、舊檔與損毀檔不變').toEqual(FROZEN);
    await expectNoErrorShown(page, '暫停期間點擊結果');
    await expect(bar, '提示列仍在').toContainText(BAR_TITLE);

    // 新增餐點照常成功（旗標只管紀錄檔）
    await addMealHere(page, '壽司', ['午餐']);
    await expect(page.getByRole('button', { name: '編輯 壽司', exact: true })).toBeVisible();
    await expect.poll(() => mealsHave(userDataDir, '壽司'), { message: '新增的餐點應寫入餐點庫' }).toBe(true);
    expect(relatedSnapshot(userDataDir), '新增餐點後紀錄相關檔案仍不變').toEqual(FROZEN);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('改名失敗時停止處理且重試後完成', async () => {
  // AC-4：Given 已有 1 份紀錄舊檔、新的紀錄檔又損毀，前一份刪除成功但這次損毀檔改名失敗，When 處理停止，Then 同樣顯示提示列並暫停寫入，不重建紀錄檔，損毀內容仍在 hunger-map-log.json；
  //        When 我在障礙解除後按「重試」，Then 損毀檔改名保留、建立新的空紀錄，提示列改為「已恢復記錄地圖開啟紀錄」並在 4 秒後消失，之後點擊結果會寫入紀錄（US-07 AC11 P7）
  // 故障注入：HUNGER_TEST_FAULTS=maplog-rename（改名損毀檔失敗）；障礙解除＝刪掉 main 的該環境變數（缺口 G1）
  const launched = await launchWithMeals({
    meals: only('午餐', LUNCH),
    tab: '午餐',
    faults: ['maplog-rename'],
    beforeLaunch: seedSecondCorruption(false),
  });
  let cleanupError: unknown;
  try {
    const { app, page, userDataDir } = launched;
    await fakeOpenExternal(app);

    const bar = barOf(page);
    await expect(bar, '改名失敗：出現提示列「地圖開啟紀錄暫停寫入」').toContainText(BAR_TITLE, { timeout: 10_000 });
    await expect(retryButton(bar)).toBeVisible();
    await expectBarFixedText(bar, userDataDir, '', '改名失敗');
    await expectNoErrorShown(page, '改名失敗');

    // 前一份已刪除、損毀內容仍在原檔名、沒有重建、沒有新舊檔
    expect(relatedSnapshot(userDataDir), '前一份已刪、損毀內容留在 hunger-map-log.json、沒有新檔也沒有暫存檔').toEqual({
      [MAP_LOG_FILE]: sha256(CORRUPT),
    });
    expect(fs.existsSync(userPath(userDataDir, PREV_A_NAME)), '前一份紀錄舊檔已刪除').toBe(false);
    expectBytesEqual(readBytes(userDataDir, MAP_LOG_FILE), CORRUPT, '損毀內容仍在 hunger-map-log.json（不重建）');

    // 暫停寫入：點擊結果照常開地圖，但紀錄檔不變
    await spinToBeef(page);
    await clickBeefAndWait(launched, 1);
    await settle(page, 1500);
    expect(relatedSnapshot(userDataDir), '暫停期間點擊結果：損毀內容不被覆蓋、沒有新檔').toEqual({ [MAP_LOG_FILE]: sha256(CORRUPT) });

    // 障礙解除後按「重試」
    await liftFaults(app);
    const t0 = Date.now();
    await retryButton(bar).click();
    await expect(bar, '重試成功：提示列改為「已恢復記錄地圖開啟紀錄」').toContainText(BAR_RESTORED, { timeout: 10_000 });
    const shownAt = Date.now();
    await expect(bar, '成功後不再顯示「暫停寫入」').not.toContainText(BAR_TITLE);
    const t1 = Date.now();
    expectRotated(userDataDir, CORRUPT, t0, t1, '重試成功');

    // 4 秒後消失
    await expect(bar, '提示列 4 秒後消失').toHaveCount(0, { timeout: 8000 });
    const goneAt = Date.now();
    expect(goneAt - shownAt, '「已恢復記錄地圖開啟紀錄」約 4 秒後消失（容許 3 至 7 秒）').toBeGreaterThanOrEqual(3000);
    expect(goneAt - shownAt, '「已恢復記錄地圖開啟紀錄」約 4 秒後消失（容許 3 至 7 秒）').toBeLessThanOrEqual(7000);

    // 之後點擊結果會寫入紀錄
    await clickBeefAndWait(launched, 2);
    await expect.poll(() => recordsOf(userDataDir)?.length ?? 0, { message: '重試成功後點擊結果應寫入紀錄' }).toBe(1);
    const [record] = recordsOf(userDataDir) ?? [];
    expect(record?.name).toBe(BEEF);
    expect(record?.period).toBe('lunch');
    expect(strictBackups(userDataDir), '寫入後舊檔仍只有 1 份').toHaveLength(1);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('提示列重試仍失敗與關閉提示的行為', async () => {
  // AC-5：Given 提示列顯示中、障礙尚未解除，When 我按「重試」，Then 按鈕顯示「重試中…」並停用，結束後提示列保留、內文前加「仍無法處理。」、焦點在「重試」；
  //        When 我按「關閉提示」，Then 提示列消失，但點擊結果仍不寫入紀錄；When 我關閉並重開 App，Then 依同一流程再處理一次（docs/design/README.md §8.7）
  // 「再處理一次」的驗證：重開 App 兩次——第一次障礙仍在（提示列再次出現＝沒有記住「已關閉」，且同樣停止處理）；第二次障礙已解除（完成輪替）。
  test.setTimeout(150_000);
  let current = await launchWithMeals({
    meals: only('午餐', LUNCH),
    tab: '午餐',
    faults: ['maplog-delete-prev'],
    beforeLaunch: seedSecondCorruption(false),
  });
  let cleanupError: unknown;
  try {
    // ----- 第一次開啟：重試仍失敗 -----
    {
      const { app, page, userDataDir } = current;
      await fakeOpenExternal(app);
      const bar = barOf(page);
      await expect(bar).toContainText(BAR_TITLE, { timeout: 10_000 });
      const retry = retryButton(bar);
      await expect(retry).toBeVisible();

      await watchRetrying(page);
      await retry.click();
      // 結束後：提示列保留、內文前加「仍無法處理。」、焦點在「重試」
      await expect(bar, '仍失敗：內文前加「仍無法處理。」').toContainText(BAR_STILL_FAILED, { timeout: 10_000 });
      await expect(retryButton(bar), '重試結束後按鈕恢復為「重試」並可按').toBeEnabled();
      await expect(retryButton(bar), '焦點留在「重試」').toBeFocused();
      await expect(bar).toContainText(BAR_TITLE);
      await expectBarFixedText(bar, userDataDir, BAR_STILL_FAILED, '重試仍失敗');
      const watch = await readRetryWatch(page);
      expect(watch.seen, '重試執行中按鈕曾顯示「重試中…」').toBe(true);
      expect(watch.enabledWhileRetrying, '顯示「重試中…」時按鈕是停用的').toBe(false);
      expect(relatedSnapshot(userDataDir), '重試仍失敗：兩個檔案仍原封不動、沒有新檔').toEqual(FROZEN);

      // 關閉提示：提示列消失，但仍暫停寫入
      const dismiss = dismissButton(page);
      await expect(dismiss).toBeVisible();
      await dismiss.click();
      await expect(bar, '按「關閉提示」後提示列消失').toHaveCount(0);
      await expect(page.getByText(BAR_TITLE)).toHaveCount(0);
      await expect(page.locator('[role="tab"]')).toHaveCount(4);

      await spinToBeef(page);
      await clickBeefAndWait(current, 1);
      await settle(page, 1500);
      expect(relatedSnapshot(userDataDir), '關閉提示後點擊結果仍不寫入紀錄').toEqual(FROZEN);
      await expectNoErrorShown(page, '關閉提示後');
      await expect(barOf(page), '關閉提示後沒有再冒出提示列').toHaveCount(0);
    }

    // ----- 關閉並重開（障礙仍在）：依同一流程再處理一次，仍失敗，提示列再次出現 -----
    {
      await current.app.close();
      current = await launchWithMeals({ meals: [], tab: '午餐', userDataDir: current.userDataDir, faults: ['maplog-delete-prev'] });
      const { page, userDataDir } = current;
      const bar = barOf(page);
      await expect(bar, '重開後（障礙仍在）：提示列再次出現').toContainText(BAR_TITLE, { timeout: 10_000 });
      await expect(retryButton(bar)).toBeVisible();
      expect(relatedSnapshot(userDataDir), '重開後（障礙仍在）：兩個檔案仍原封不動').toEqual(FROZEN);
      await expectNoErrorShown(page, '重開後（障礙仍在）');
    }

    // ----- 關閉並重開（障礙已解除）：處理完成 -----
    {
      await current.app.close();
      const t0 = Date.now();
      current = await launchWithMeals({ meals: [], tab: '午餐', userDataDir: current.userDataDir });
      const { app, page, userDataDir } = current;
      await fakeOpenExternal(app);
      await expect.poll(() => isRotationDone(userDataDir) && !fs.existsSync(userPath(userDataDir, PREV_A_NAME)), { timeout: 10_000, message: '障礙解除後重開應完成處理' }).toBe(true);
      expectRotated(userDataDir, CORRUPT, t0, Date.now(), '重開後（障礙解除）');
      await expect(barOf(page), '處理成功後沒有提示列').toHaveCount(0);
      await expectNoErrorShown(page, '重開後（障礙解除）');

      await spinToBeef(page);
      await clickBeefAndWait(current, 1);
      await expect.poll(() => recordsOf(userDataDir)?.length ?? 0, { message: '處理完成後點擊結果應寫入紀錄' }).toBe(1);
    }
  } finally {
    cleanupError = await closeApp(current);
  }
  if (cleanupError) throw cleanupError;
});

// 額外
test('異常有多份紀錄舊檔時全部刪除只留最新一份', async () => {
  // 規則步驟 2：正常只有 1 份；異常有多份時全部刪除，才能維持「只留 1 份」（Spec 解讀 §7 S2）
  const t0 = Date.now();
  const launched = await launchWithMeals({
    meals: only('午餐', LUNCH),
    tab: '午餐',
    beforeLaunch: (dir) => {
      writeFile(dir, PREV_A_NAME, PREV_A);
      writeFile(dir, PREV_B_NAME, PREV_B);
      writeFile(dir, MAP_LOG_FILE, CORRUPT);
      writeFile(dir, MEALS_OLD_NAME, MEALS_OLD);
    },
  });
  let cleanupError: unknown;
  try {
    const { page, userDataDir } = launched;
    await expect
      .poll(() => isRotationDone(userDataDir) && !fs.existsSync(userPath(userDataDir, PREV_A_NAME)) && !fs.existsSync(userPath(userDataDir, PREV_B_NAME)), {
        timeout: 10_000,
        message: '多份舊檔應全部刪除並完成輪替',
      })
      .toBe(true);
    const backup = expectRotated(userDataDir, CORRUPT, t0, Date.now(), '多份舊檔');
    expect(fs.existsSync(userPath(userDataDir, PREV_A_NAME)) || fs.existsSync(userPath(userDataDir, PREV_B_NAME)), '兩份舊檔都已刪除').toBe(false);
    expectBytesEqual(readBytes(userDataDir, MEALS_OLD_NAME), MEALS_OLD, '餐點庫舊檔內容不變');
    expect(Object.keys(relatedSnapshot(userDataDir)).sort()).toEqual([MAP_LOG_FILE, backup, MEALS_OLD_NAME].sort());
    await expectNoErrorShown(page, '多份舊檔');
    await expect(barOf(page)).toHaveCount(0);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

// 額外
test('紀錄檔不存在時不改名也不建舊檔', async () => {
  // 規則：讀檔錯誤碼 ENOENT → 空紀錄，不改名、不建舊檔（14a）。資料夾中即使有舊檔也不動它。
  const launched = await launchWithMeals({
    meals: only('午餐', LUNCH),
    tab: '午餐',
    beforeLaunch: (dir) => writeFile(dir, PREV_A_NAME, PREV_A),
  });
  let cleanupError: unknown;
  try {
    const { page, userDataDir } = launched;
    await settle(page, 2000);
    expect(relatedSnapshot(userDataDir), '紀錄檔不存在：不改名、不建舊檔、不動既有舊檔、也不預先建立紀錄檔').toEqual({ [PREV_A_NAME]: sha256(PREV_A) });
    await expectNoErrorShown(page, '紀錄檔不存在');
    await expect(barOf(page), '沒有提示列').toHaveCount(0);
    await expectLunchMealsIntact(page, '紀錄檔不存在');
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

// 額外
test('內容不符格式的紀錄檔視為損毀', async () => {
  // 規則：非 JSON、不符 schema → 一律視為損毀，走舊檔處理。這裡的內容是合法 JSON，但 records 不是陣列。
  const notSchema = Buffer.from('{"version":1,"records":"not-an-array"}', 'utf8');
  const t0 = Date.now();
  const launched = await launchWithMeals({
    meals: only('午餐', LUNCH),
    tab: '午餐',
    beforeLaunch: (dir) => writeFile(dir, MAP_LOG_FILE, notSchema),
  });
  let cleanupError: unknown;
  try {
    const { page, userDataDir } = launched;
    await expect.poll(() => isRotationDone(userDataDir), { timeout: 10_000, message: '不符格式的紀錄檔應改名保留並重建' }).toBe(true);
    expectRotated(userDataDir, notSchema, t0, Date.now(), '不符格式');
    await expectNoErrorShown(page, '不符格式');
    await expect(barOf(page)).toHaveCount(0);
    await expectLunchMealsIntact(page, '不符格式');
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

// 額外
test('紀錄檔讀不到時比照損毀處理', async () => {
  // 表：讀不到（被鎖住）→ 比照損毀處理。造法：#10 契約「在資料檔位置建立同名資料夾，使讀檔回報 ENOENT 以外的錯誤」；資料夾內放一個標記檔，確認內容整個被保留。
  const marker = Buffer.from('標記：資料夾內容必須隨著改名一起保留', 'utf8');
  const launched = await launchWithMeals({
    meals: only('午餐', LUNCH),
    tab: '午餐',
    beforeLaunch: (dir) => {
      fs.mkdirSync(userPath(dir, MAP_LOG_FILE));
      writeFile(dir, path.join(MAP_LOG_FILE, 'marker.txt'), marker);
    },
  });
  let cleanupError: unknown;
  try {
    const { page, userDataDir } = launched;
    await expect
      .poll(() => strictBackups(userDataDir).length === 1 && readLog(userDataDir) !== null, { timeout: 10_000, message: '讀不到的紀錄檔應改名保留並重建空紀錄' })
      .toBe(true);
    const [backup] = strictBackups(userDataDir);
    expect(fs.statSync(userPath(userDataDir, backup)).isDirectory(), '原本的內容（資料夾）整個被改名保留').toBe(true);
    expectBytesEqual(readBytes(userDataDir, path.join(backup, 'marker.txt')), marker, '改名保留的內容沒有遺失');
    expect(fs.statSync(userPath(userDataDir, MAP_LOG_FILE)).isFile(), '新的紀錄檔是一般檔案').toBe(true);
    expect(readLog(userDataDir)?.records).toEqual([]);
    expect(mapLogEntries(userDataDir)).toEqual([MAP_LOG_FILE, backup].sort());
    await expectNoErrorShown(page, '紀錄檔讀不到');
    await expect(barOf(page)).toHaveCount(0);
    await expectLunchMealsIntact(page, '紀錄檔讀不到');
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

// 額外
test('餐點庫讀取失敗時不處理紀錄檔', async () => {
  // 規則：餐點庫處於讀取失敗狀態時，不進行本 Issue 的任何處理（刪除與改名也是寫入，SEC-C #2）。
  // 造法：#10 契約「在資料檔位置建立同名資料夾」讓餐點庫讀取失敗。錯誤畫面本身屬 #25／#26，所以本測試不等待主畫面，只驗檔案沒被動到。
  const launched = await launchWithMeals({
    meals: [],
    mainScreen: false,
    beforeLaunch: (dir) => {
      fs.mkdirSync(userPath(dir, MEALS_FILE));
      seedSecondCorruption(true)(dir);
    },
  });
  let cleanupError: unknown;
  try {
    const { page, userDataDir } = launched;
    await settle(page, 4000);
    expect(relatedSnapshot(userDataDir), '餐點庫讀取失敗期間：紀錄舊檔、損毀檔與餐點庫舊檔都原封不動，沒有改名、刪除或新檔').toEqual({
      ...FROZEN,
      [MEALS_OLD_NAME]: sha256(MEALS_OLD),
    });
    expect(fs.statSync(userPath(userDataDir, MEALS_FILE)).isDirectory(), '餐點庫資料檔位置的資料夾仍在').toBe(true);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

// 額外
test('刪不掉前一份的障礙解除後重試完成輪替', async () => {
  // 表：重試成功 → 完成輪替與重建、解除暫停；US-07 AC11：鎖定解除後按「重試」，依前述流程刪除前一份、改名這一份並重建空紀錄（P4）
  const launched = await launchWithMeals({
    meals: only('午餐', LUNCH),
    tab: '午餐',
    faults: ['maplog-delete-prev'],
    beforeLaunch: seedSecondCorruption(true),
  });
  let cleanupError: unknown;
  try {
    const { app, page, userDataDir } = launched;
    await fakeOpenExternal(app);
    const bar = barOf(page);
    await expect(bar).toContainText(BAR_TITLE, { timeout: 10_000 });
    expect(relatedSnapshot(userDataDir), '失敗時兩個檔案原封不動').toEqual({ ...FROZEN, [MEALS_OLD_NAME]: sha256(MEALS_OLD) });

    await liftFaults(app);
    const t0 = Date.now();
    await retryButton(bar).click();
    await expect(bar, '重試成功：提示列改為「已恢復記錄地圖開啟紀錄」').toContainText(BAR_RESTORED, { timeout: 10_000 });
    const backup = expectRotated(userDataDir, CORRUPT, t0, Date.now(), '重試成功');
    expect(fs.existsSync(userPath(userDataDir, PREV_A_NAME)), '前一份紀錄舊檔已刪除').toBe(false);
    expectBytesEqual(readBytes(userDataDir, MEALS_OLD_NAME), MEALS_OLD, '餐點庫舊檔內容不變');
    expect(Object.keys(relatedSnapshot(userDataDir)).sort()).toEqual([MAP_LOG_FILE, backup, MEALS_OLD_NAME].sort());

    // 解除暫停：點擊結果寫入紀錄
    await spinToBeef(page);
    await clickBeefAndWait(launched, 1);
    await expect.poll(() => recordsOf(userDataDir)?.length ?? 0, { message: '解除暫停後點擊結果應寫入紀錄' }).toBe(1);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

// 額外
test('提示列符合設計稿的樣式與無障礙屬性', async () => {
  // 設計 §8.7、Issue「提示列」：底 #FFEDD5、2px #1C1917 框、圓角 12；role="status"＋aria-live="polite"；「關閉提示」44×44、aria-label；不搶焦點
  const launched = await launchWithMeals({
    meals: only('午餐', LUNCH),
    tab: '午餐',
    faults: ['maplog-delete-prev'],
    beforeLaunch: seedSecondCorruption(false),
  });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    const bar = barOf(page);
    await expect(bar).toContainText(BAR_TITLE, { timeout: 10_000 });

    const style = await bar.evaluate((element) => {
      const css = getComputedStyle(element);
      return {
        role: element.getAttribute('role'),
        live: element.getAttribute('aria-live'),
        background: css.backgroundColor,
        borderWidth: css.borderTopWidth,
        borderStyle: css.borderTopStyle,
        borderColor: css.borderTopColor,
        radius: css.borderTopLeftRadius,
      };
    });
    expect(style.role).toBe('status');
    expect(style.live, 'aria-live 為 polite').toBe('polite');
    expect(style.background, '底色 #FFEDD5').toBe('rgb(255, 237, 213)');
    expect(style.borderWidth, '框 2px').toBe('2px');
    expect(style.borderStyle).toBe('solid');
    expect(style.borderColor, '框色 #1C1917').toBe('rgb(28, 25, 23)');
    expect(style.radius, '圓角 12').toBe('12px');

    const box = await dismissButton(page).boundingBox();
    expect(box?.width, '「關閉提示」寬 44').toBeGreaterThanOrEqual(44);
    expect(box?.height, '「關閉提示」高 44').toBeGreaterThanOrEqual(44);
    expect(box?.width, '「關閉提示」寬約 44').toBeLessThanOrEqual(48);
    expect(box?.height, '「關閉提示」高約 44').toBeLessThanOrEqual(48);

    // 不搶焦點：提示列出現時焦點不在提示列內的任何元素上
    const focusInBar = await bar.evaluate((element) => element.contains(document.activeElement));
    expect(focusInBar, '提示列出現時不搶焦點').toBe(false);
    // 不是會自動消失的 toast：等一會兒仍在
    await settle(page, 5000);
    await expect(bar, '提示列不會自動消失').toContainText(BAR_TITLE);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});
