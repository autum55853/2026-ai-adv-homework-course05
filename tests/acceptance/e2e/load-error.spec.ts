// QA 驗收測試：Issue #25 AC-1 至 AC-5、AC-7 至 AC-10（九條 integration；AC-6 為單元測試，見 tests/acceptance/unit/meal-backup-name.test.ts），另加九個「額外」測試
// 依據：Issue #25「規則或規格」「錯誤與邊界情境」「驗收條件」「驗收測試」；PRD v0.8.1 F7、§7「資料安全」、G2、§9.2 C1；
//       US-07 AC6、AC7、AC8、AC11 最後一段；US-08 AC7；設計 docs/design/README.md §4.5、§4.8、§8.3「對話框」最後一點、§8.6；設計稿 23、24、56、57；
//       資安 SEC-B #3、SEC-C #1、#2、#8、SEC-D #6、SEC-E #1。
//
// 範圍界線：本檔只測「讀檔錯誤不是 ENOENT、非 JSON、不符 schema」的讀取失敗畫面（#25）。
//   「引導已完成但餐點庫檔不存在（ENOENT）」的「找不到餐點資料」畫面、重試與重新開始屬 #26，本檔不測。
//   地圖開啟紀錄舊檔的輪替屬 #24（本檔只在 AC-4、AC-7、額外測試中借用「紀錄檔損毀／存在」當條件）；設定檔損毀屬 #21。
//
// 額外測試（Issue 驗收測試欄沒列，但「規則或規格」或「錯誤與邊界情境」表有寫；之後由 Spec 補進驗收欄；每個測試上方都有「// 額外」註解）：
//   - 餐點庫內容不符格式時整份視為損毀                          （規則「觸發條件」、表「schema 不符」）
//   - 引導未完成時餐點庫損毀也顯示讀取失敗畫面                  （規則「不論引導狀態」）
//   - 確認對話框按 Esc 或 ✕ 等同取消                           （規則「Esc 等同取消」、表「重新開始取消」）
//   - 讀取失敗畫面預設焦點在重試，確認對話框預設焦點在取消      （規則「預設焦點」）
//   - 確認時舊檔名稱已被占用就改用加序號的名稱                  （規則「確認當下該名稱已被占用，改用加序號的名稱」、表「已有同名備份」）
//   - 改名失敗後排除障礙可再次重新開始                          （規則「使用者可再按…『保留舊檔後重新開始』」）
//   - 重新開始不影響地圖開啟紀錄                                （規則「保留規則」第一點）
//   - 讀取失敗畫面與確認對話框文案符合設計稿                    （規則「讀取失敗畫面」逐字文案）
//   - 資料檔路徑以純文字顯示並任意斷行                          （規則「錯誤畫面共用規則」第二點、SEC-E #1）
//   未測的情境（原因見回報的契約缺口）：
//     「同一秒內第二次重新開始」的 e2e 版：e2e 無法讓兩次確認落在同一秒（時間不可控），序號規則由單元測試 AC-6 驗證；額外測試以預先放好的同名檔案代替。
//     「引導已完成但 ENOENT」：屬 #26。
//
// 啟動方式（契約 §9，followups Q-02）：所有測試只經由 launchWithMeals() 啟動並準備初始狀態（與 #24 同形：beforeLaunch、faults、mainScreen），
//   交給共用模組 support/hunger-app.ts 的 launchApp(plan) 啟動。
//   讀取失敗狀態：Ctx.seed() 直接寫入「有效的餐點庫與設定檔」種子（§2.2、§2.3、§9.3：午餐三個餐點、引導已完成；不啟動 App），
//   測試再把檔案弄壞，然後以 mainScreen:false 啟動（沿用該目錄、不寫任何種子，所以 meals 為空＝不重寫餐點庫與設定檔）。
//
// 故障注入（契約 §4.2.2、§4.3，followups Q-08）：改名失敗（AC-10）用故障值 meals-rename——
//   在讀取失敗畫面出現之後 setFaults(app, ['meals-rename'])，main 在「保留舊檔並重新開始」改名當下重新取值，改名失敗：
//   停止、不建空白餐點庫、不重設引導；排除障礙用 liftFaults(app)。不再使用 PowerShell 持檔鎖或目錄唯讀（§4.3.2）。
//
// 假設（Issue 未明確定義；見回報的「契約缺口」）：
//  - 檔名：hunger-meals.json、hunger-settings.json、hunger-map-log.json 在 userData 目錄（#10 契約、#12、#21、#23）。
//  - 讀取失敗畫面以文字（getByText）與按鈕可見名稱定位；確認對話框為 role="dialog"，名稱「保留舊檔並重新開始？」；✕ 的可及名稱以「關閉」開頭。
//  - 確認對話框把「舊檔將改成的檔名」以純文字顯示在對話框內（檔名格式 hunger-meals.corrupt-YYYYMMDD-HHmmss(-N).json）；以對話框 innerText 比對格式取出。
//    對話框顯示的名稱在開啟當下決定，確認時沿用（Issue：「確認時實際使用的檔名須與對話框顯示的相同」）。
//  - 改名失敗的固定文字是頁面上的可見文字（不限定 role）。
//  - 餐點的編輯入口名稱「編輯 〇〇」、分頁 [role="tab"]、操作引導的「略過引導」按鈕與「先選時段」標題，沿用 #12／#21。
//  - 寫入類 preload API 的名稱沒有契約：AC-4 以「名稱開頭為寫入動詞」列舉 window.hunger（一層巢狀），排除重試／重新開始／確認類，並要求 addMeal 存在（沿用 #12）。
//    另外（followups 補強）：契約 §3.3 標 W 的全部方法（addMeal、editMeal、updateMealPeriods、deleteMeal、completeOnboarding、openMaps、copyMealName）以合法參數逐一呼叫，
//    斷言回傳值都是 { ok: false, error: 'locked' }（§3.1.4），並以記錄器確認沒有呼叫 shell.openExternal、沒有寫剪貼簿；參數不合法時 invalid-input 與 locked 誰優先契約沒有寫，所以不用不合法參數斷言回傳值。
//  - 資料目錄「沒有新增或修改檔案」只比對 userData 根目錄中名稱像本 App 資料檔的項目（含暫存檔樣式），因為 Chromium 自己也會在 userData 寫檔。
//  - 窄版：以 BrowserWindow.setSize(480, 600)（外框）縮小，沿用 #19。
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { expect, test } from '@playwright/test';
import type { ElectronApplication, Locator, Page } from '@playwright/test';
import { appFiles, launchApp, liftFaults, setFaults } from './support/hunger-app';
import type { Label, Launched, MealSeed } from './support/hunger-app';

const MEALS_FILE = 'hunger-meals.json';
const SETTINGS_FILE = 'hunger-settings.json';
const MAP_LOG_FILE = 'hunger-map-log.json';

interface Size {
  width: number;
  height: number;
}
const WIDE: Size = { width: 1280, height: 800 };

const LUNCH = ['牛肉麵', '滷肉飯', '排骨飯'] as const;

// ---------- 固定文字（Issue #25「讀取失敗畫面」） ----------

const ERROR_TITLE = '讀不到你的餐點資料';
const ERROR_BODY = 'Hunger 開啟時無法讀取這台電腦上的餐點庫，檔案可能已損毀，或暫時無法存取。';
const REASSURE = 'Hunger 沒有清除任何資料，也沒有自動建立空白的餐點庫。';
const PATH_LABEL = '資料檔位置';
const RETRY = '重試';
const RESET = '保留舊檔後重新開始';
const FOOTNOTE = '選擇「重新開始」前會再確認一次；舊檔會改名保留，不會刪除。';

const CONFIRM_TITLE = '保留舊檔並重新開始？';
const CONFIRM_STEPS = [
  '把讀不到的舊資料檔改名保留在原資料夾，不會刪除。',
  '建立一份新的空白餐點庫，並重新顯示操作引導。',
  '之後若要找回舊資料，舊檔仍在下面的位置。',
] as const;
const RENAMED_AS = '舊檔會改名為';
const CANCEL = '取消';
const CONFIRM = '保留舊檔並重新開始';

const RENAME_FAILED = '無法保留舊檔，資料沒有變更。請關閉可能正在使用這個檔案的程式後再試一次。';
const GUIDE_FIRST_STEP = '先選時段';

// ---------- 測試用的檔案內容 ----------

// 非 JSON；刻意含中文與可辨識的標記，確認畫面不會把內容或 JSON.parse 的訊息顯示出來
const CORRUPT = Buffer.from('{"version":1,"meals":[ 被外部程式改壞的內容 SECRET_MARKER_ZXY <<<', 'utf8');
// 損毀的紀錄檔（#24 的輪替條件）
const CORRUPT_LOG = Buffer.from('{"version":1,"records":[ 損毀的紀錄檔 {{{', 'utf8');
// 合法的紀錄檔（結構見 #23「檔案結構」）
const VALID_LOG = Buffer.from(
  JSON.stringify({ version: 1, records: [{ time: '2026-12-20T12:00:00+08:00', period: 'lunch', name: '牛肉麵' }] }),
  'utf8',
);
const BLOCKER = Buffer.from('先前就存在的檔案：不可被覆蓋', 'utf8');

const OLD_NAME_RE = /hunger-meals\.corrupt-(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})(?:-(\d+))?\.json/;
const BACKUP_FILE_RE = /^hunger-meals\.corrupt-(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})(?:-(\d+))?\.json$/;
const MAP_LOG_BACKUP_RE = /^hunger-map-log\.corrupt-\d{8}-\d{6}(?:-\d+)?\.json$/;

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

// userData 根目錄中「像本 App 資料檔」的項目 → 內容 sha256（資料夾為 'dir'，並遞迴列出其內容）。
// 名稱含 hunger／meals／settings／map-log／corrupt，或副檔名／後綴像暫存檔者都算（暫存檔名稱 Issue 未定義，所以兩類都納入）。
// 不比對整個 userData：Chromium 自己也會在裡面寫檔。
const APP_DATA_NAME = /hunger|meals|settings|map-log|corrupt|\.(?:tmp|temp|new|part|partial|swp|bak|old|orig|lock)$|~$|^\.#|^\.~/i;

function dataSnapshot(userDataDir: string): Record<string, string> {
  const found: Record<string, string> = {};
  const walk = (rel: string): void => {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(path.join(userDataDir, rel), { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const relPath = path.join(rel, entry.name);
      if (rel === '' && !APP_DATA_NAME.test(entry.name)) continue;
      if (entry.isDirectory()) {
        found[relPath] = 'dir';
        walk(relPath);
      } else if (entry.isFile()) {
        try {
          found[relPath] = sha256(fs.readFileSync(path.join(userDataDir, relPath)));
        } catch {
          // 掃描期間被移除：略過
        }
      }
    }
  };
  walk('');
  return found;
}

function entriesMatching(userDataDir: string, re: RegExp): string[] {
  return fs
    .readdirSync(userDataDir)
    .filter((name) => re.test(name))
    .sort();
}

function mealBackups(userDataDir: string): string[] {
  return entriesMatching(userDataDir, BACKUP_FILE_RE);
}

// 舊檔檔名所代表的本地時間（毫秒）
function backupTime(name: string): number {
  const match = BACKUP_FILE_RE.exec(name);
  if (match === null) throw new Error(`不是餐點庫舊檔檔名：${name}`);
  const [, y, mo, d, h, mi, s] = match.map(Number);
  return new Date(y, mo - 1, d, h, mi, s).getTime();
}

function mealsPath(userDataDir: string): string {
  return path.join(userDataDir, MEALS_FILE);
}

// 弄壞餐點庫（取代成指定內容）
function corruptMeals(userDataDir: string, content: Buffer = CORRUPT): void {
  writeFile(userDataDir, MEALS_FILE, content);
}

// ---------- 啟動與準備初始狀態（唯一入口） ----------

interface LaunchPlan {
  // 依建立順序排列的餐點
  meals: readonly MealSeed[];
  // 啟動完成後停在哪個時段；預設為第一個餐點的第一個時段（沒有餐點、也沒指定時不切換）
  tab?: Label;
  // 沿用既有的 userData 目錄；不指定就建立全新的暫存目錄
  userDataDir?: string;
  // 啟動 App 之前在 userData 目錄放好檔案（例如損毀的餐點庫、紀錄檔）
  beforeLaunch?: (userDataDir: string) => void;
  // 故障注入（HUNGER_TEST_FAULTS 的值，逗號串接）；本檔沒有用到，保留與 #24 同形
  faults?: readonly string[];
  // false：不等待主畫面（餐點庫讀不到時沒有分頁），只等視窗載入完成；預設 true
  mainScreen?: boolean;
}

// 啟動 App 並準備初始狀態（與 #16–#24 的 launchWithMeals 同形）：經共用 launchApp(plan) 啟動。
async function launchWithMeals(plan: LaunchPlan): Promise<Launched> {
  const size = { kind: 'content', width: WIDE.width, height: WIDE.height } as const;
  if (plan.userDataDir === undefined || plan.meals.length > 0) {
    // 全新目錄：餐點與「引導已完成」以種子寫入（§9.3）
    return launchApp({
      meals: plan.meals,
      tab: plan.tab,
      userDataDir: plan.userDataDir,
      beforeLaunch: plan.beforeLaunch,
      faults: plan.faults,
      mainScreen: plan.mainScreen,
      size: plan.mainScreen === false ? undefined : size,
    });
  }
  // 沿用既有目錄（meals 為空）：目錄裡的檔案就是受測狀態，不寫任何種子（onboarding 'show'＝不寫設定檔，不給 meals＝不寫餐點庫檔）。
  const launched = await launchApp({
    userDataDir: plan.userDataDir,
    onboarding: 'show',
    beforeLaunch: plan.beforeLaunch,
    faults: plan.faults,
    mainScreen: plan.mainScreen,
  });
  if (plan.mainScreen === false) return launched;
  try {
    // #21：首次引導若出現就略過；之後才可能出現 #14 的不足彈窗（資料載入需要一點時間，所以多等一下）。
    const skipped = await skipOnboardingIfShown(launched.page, 1500);
    await dismissAnyPopup(launched.page, skipped ? 300 : 600);
  } catch (error) {
    await closeApp(launched);
    throw error;
  }
  return launched;
}

// 只關閉 App，不刪目錄（需要重開的測試用）
async function closeOnly({ app }: Launched): Promise<void> {
  await app.close().catch(() => undefined);
}

// 關閉 App 並刪除暫存目錄。清理失敗時「回傳」錯誤而不是拋出（理由同 skeleton.spec.ts：finally 中拋出會蓋掉 try 區塊內原本的斷言錯誤）。
async function closeApp({ app, userDataDir }: Launched): Promise<unknown> {
  await app.close().catch(() => undefined);
  return removeDir(userDataDir);
}

function removeDir(dir: string): unknown {
  try {
    // 測試可能把資料檔做成資料夾或把目錄設成唯讀，先放寬權限再遞迴刪除
    try {
      fs.chmodSync(dir, 0o755);
    } catch {
      // 目錄不存在或不是我們的：交給 rmSync
    }
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    return undefined;
  } catch (error) {
    console.warn(`清理暫存目錄失敗：${dir}`, error);
    return error;
  }
}

// 有效種子（契約 §2.2、§2.3、§9.3）：午餐三個餐點＋引導已完成。UTF-8、無 BOM；與共用模組寫出的種子同格式。
// 餐點庫種子以物件形式提供（§9.3「mutateMeals 可直接改種子物件」）：要造「不符 schema」的檔案就直接改物件欄位，再用 mealsSeedBytes() 序列化。
interface MealsSeedObject {
  version: number;
  meals: Array<{ id: string; name: string; periods: string[]; createdAt: string }>;
}

function validMealsSeed(): MealsSeedObject {
  return {
    version: 1,
    meals: LUNCH.map((name, index) => ({
      id: `m-${String(index + 1).padStart(4, '0')}`,
      name,
      periods: ['lunch'],
      createdAt: `2026-12-25T12:00:0${index}+08:00`,
    })),
  };
}

function mealsSeedBytes(seed: MealsSeedObject): Buffer {
  return Buffer.from(JSON.stringify(seed, null, 2), 'utf8');
}

function writeValidSeed(userDataDir: string): void {
  fs.writeFileSync(path.join(userDataDir, MEALS_FILE), mealsSeedBytes(validMealsSeed()));
  fs.writeFileSync(path.join(userDataDir, SETTINGS_FILE), JSON.stringify({ version: 1, onboardingCompleted: true }, null, 2), 'utf8');
}

// ---------- 每個測試的資源管理 ----------

interface Seed {
  dir: string;
  // 有效的餐點庫檔案位元組（§2.2 種子：午餐三個餐點）
  meals: Buffer;
  // 引導已完成的設定檔位元組（§2.3 種子）
  settings: Buffer | null;
}

class Ctx {
  current: Launched | null = null;
  private dirs: string[] = [];
  private undo: Array<() => void | Promise<void>> = [];

  makeDir(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hunger-e2e-'));
    this.dirs.push(dir);
    return dir;
  }

  onCleanup(fn: () => void | Promise<void>): void {
    this.undo.push(fn);
  }

  // 經由 launchWithMeals 啟動；上一個 App 必須已經用 stop() 關掉
  async launch(plan: LaunchPlan): Promise<Launched> {
    if (this.current !== null) throw new Error('上一個 App 還沒關閉（請先呼叫 stop()）');
    const dir = plan.userDataDir ?? this.makeDir();
    this.current = await launchWithMeals({ ...plan, userDataDir: dir });
    return this.current;
  }

  // 關閉目前的 App，保留資料夾
  async stop(): Promise<void> {
    if (this.current === null) return;
    const launched = this.current;
    this.current = null;
    await closeOnly(launched);
  }

  // 建立「有效的餐點庫＋引導已完成」的資料夾：直接寫入種子檔（不啟動 App）
  async seed(): Promise<Seed> {
    const dir = this.makeDir();
    writeValidSeed(dir);
    const meals = readBytes(dir, MEALS_FILE);
    if (meals === null) throw new Error('寫入種子後沒有 hunger-meals.json');
    return { dir, meals, settings: readBytes(dir, SETTINGS_FILE) };
  }

  // 以 mainScreen:false 啟動（餐點庫已被弄壞），等到讀取失敗畫面出現
  async openError(dir: string): Promise<Launched> {
    const launched = await this.launch({ meals: [], userDataDir: dir, mainScreen: false });
    await expect(errorTitle(launched.page)).toBeVisible();
    return launched;
  }

  // 結束時：先解除障礙，再關 App、刪暫存目錄；回傳第一個清理錯誤
  async cleanup(): Promise<unknown> {
    let firstError: unknown;
    for (const fn of this.undo.reverse()) {
      try {
        await fn();
      } catch (error) {
        firstError ??= error;
      }
    }
    if (this.current !== null) await closeOnly(this.current);
    this.current = null;
    for (const dir of this.dirs) firstError ??= removeDir(dir);
    return firstError;
  }
}

// 每個測試共用的外框：無論成功失敗都清理；清理錯誤不蓋掉測試本身的錯誤
async function runTest(body: (ctx: Ctx) => Promise<void>): Promise<void> {
  test.setTimeout(150_000);
  const ctx = new Ctx();
  let cleanupError: unknown;
  try {
    await body(ctx);
  } finally {
    cleanupError = await ctx.cleanup();
  }
  if (cleanupError) throw cleanupError;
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

// 目前沒有引導：資料載入後引導才會出現，所以先多等一下再確認
async function expectNoGuide(page: Page, where: string): Promise<void> {
  await page.waitForTimeout(800);
  await expect(guideSkip(page), `${where}：不應顯示操作引導`).toHaveCount(0);
  await expect(page.getByText(GUIDE_FIRST_STEP, { exact: true }), `${where}：不應顯示引導「${GUIDE_FIRST_STEP}」`).toHaveCount(0);
}

// 引導正顯示中（重新開始成功的結果）
async function expectGuideShown(page: Page, where: string): Promise<void> {
  await expect(guideSkip(page), `${where}：應重新顯示操作引導`).toBeVisible();
  await expect(page.getByText(GUIDE_FIRST_STEP).first(), `${where}：引導應從「${GUIDE_FIRST_STEP}」開始`).toBeVisible();
}

// ---------- 不足彈窗（#14 的「還不能轉盤」與 #20 的「只剩 K 個餐點」） ----------

const ANY_POPUP = /(早餐|午餐|晚餐|宵夜)(還不能轉盤|只剩 \d 個餐點)/;

// 若出現（切到或開啟時停在不足 3 個的時段）就按「稍後再說」；沒出現就直接回傳。timeoutMs 內都沒出現視為沒有。
async function dismissAnyPopup(page: Page, timeoutMs = 500): Promise<void> {
  const popup = page.getByRole('dialog', { name: ANY_POPUP });
  try {
    await popup.waitFor({ state: 'visible', timeout: timeoutMs });
  } catch {
    return;
  }
  await popup.getByRole('button', { name: '稍後再說', exact: true }).click();
  await expect(popup).toBeHidden();
}

// ---------- 分頁（沿用 #11–#24） ----------

function tabOf(page: Page, label: Label): Locator {
  return page.locator('[role="tab"]').filter({ hasText: label });
}

async function selectTab(page: Page, label: Label): Promise<void> {
  await tabOf(page, label).click();
  await dismissAnyPopup(page);
  await expect(page.getByText(`${label}的餐點`, { exact: true })).toBeVisible();
}

// 午餐三個餐點的清單都在（每個餐點都有編輯入口）
async function expectLunchMealsIntact(page: Page, where: string): Promise<void> {
  for (const name of LUNCH) {
    await expect(page.getByRole('button', { name: `編輯 ${name}`, exact: true }), `${where}：「${name}」仍在清單中`).toBeVisible();
  }
}

// 「負向斷言」前的等待：讓「若有被放行就會發生」的非同步寫入有時間發生
async function settle(page: Page, ms = 1000): Promise<void> {
  await page.waitForTimeout(ms);
}

// ---------- 讀取失敗畫面與確認對話框 ----------

function errorTitle(page: Page): Locator {
  return page.getByText(ERROR_TITLE, { exact: true });
}

function retryButton(page: Page): Locator {
  return page.getByRole('button', { name: RETRY, exact: true });
}

function resetButton(page: Page): Locator {
  return page.getByRole('button', { name: RESET, exact: true });
}

function confirmDialog(page: Page): Locator {
  return page.getByRole('dialog', { name: CONFIRM_TITLE });
}

function dialogCancel(dialog: Locator): Locator {
  return dialog.getByRole('button', { name: CANCEL, exact: true });
}

function dialogConfirm(dialog: Locator): Locator {
  return dialog.getByRole('button', { name: CONFIRM, exact: true });
}

function dialogClose(dialog: Locator): Locator {
  return dialog.getByRole('button', { name: /^關閉/ });
}

// 讀取失敗畫面完整顯示：標題、說明、強調框、路徑標籤、兩個按鈕；沒有分頁、沒有操作引導（頁首只有品牌）
async function expectErrorScreen(page: Page, where: string): Promise<void> {
  await expect(errorTitle(page), `${where}：標題`).toBeVisible();
  await expect(page.getByText(ERROR_BODY, { exact: true }), `${where}：說明`).toBeVisible();
  await expect(page.getByText(REASSURE, { exact: true }), `${where}：沒有清除資料的說明`).toBeVisible();
  await expect(page.getByText(PATH_LABEL, { exact: true }), `${where}：資料檔位置標籤`).toBeVisible();
  await expect(retryButton(page), `${where}：重試按鈕`).toBeVisible();
  await expect(resetButton(page), `${where}：保留舊檔後重新開始按鈕`).toBeVisible();
  await expect(page.locator('[role="tab"]'), `${where}：頁首沒有時段分頁`).toHaveCount(0);
  await expect(guideSkip(page), `${where}：沒有操作引導`).toHaveCount(0);
}

// 開啟確認對話框並回傳（含標題確認）
async function openConfirm(page: Page): Promise<Locator> {
  await resetButton(page).click();
  const dialog = confirmDialog(page);
  await expect(dialog).toBeVisible();
  return dialog;
}

// 對話框顯示的「舊檔將改成的檔名」
async function shownOldName(dialog: Locator): Promise<string> {
  const text = await dialog.innerText();
  const match = OLD_NAME_RE.exec(text);
  if (match === null) throw new Error(`確認對話框沒有顯示符合 hunger-meals.corrupt-YYYYMMDD-HHmmss(-N).json 格式的檔名：${text}`);
  return match[0];
}

function withSuffix2(name: string): string {
  return name.replace(/\.json$/, '-2.json');
}

// 確認重新開始並等到進入主畫面且重新顯示引導（成功路徑）
async function confirmResetAndWaitGuide(page: Page, dialog: Locator, where: string): Promise<void> {
  await dialogConfirm(dialog).click();
  await expect(page.locator('[role="tab"]'), `${where}：進入主畫面`).toHaveCount(4);
  await expect(errorTitle(page), `${where}：讀取失敗畫面消失`).toHaveCount(0);
  await expectGuideShown(page, where);
}

// ---------- 錯誤訊息只有固定文字（AC-5、AC-10） ----------

// 不得出現在畫面裡的內容（錯誤代碼、例外、堆疊、路徑）
const LEAK_PATTERNS: readonly { name: string; pattern: RegExp }[] = [
  { name: '錯誤代碼（如 EPERM、EBUSY、EISDIR）', pattern: /\bE[A-Z]{2,}\b/ },
  { name: '例外或錯誤字樣', pattern: /errno|exception|\bError\b|\bstack\b|SyntaxError|Unexpected token|\bJSON\b|position \d+/i },
  { name: '堆疊', pattern: /\bat\s+\S+.*:\d+:\d+|\.(?:js|ts|mjs):\d+/ },
  { name: '檔案路徑', pattern: /[A-Za-z]:[\\/]|\\\\|(?:^|[\s"'「])\/(?:tmp|home|Users|var|private)\b|AppData|node_modules|hunger-meals|\.json\b|\.tmp\b/i },
  { name: '損毀檔案的內容', pattern: /SECRET_MARKER_ZXY|被外部程式改壞/ },
];

function normalize(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

// 頁面或對話框內所有可能被看到或讀到的文字：整個 textContent（含隱藏文字）加上 title／aria-label 等屬性值
async function allTextOf(target: Locator): Promise<string[]> {
  return target.evaluate((root) => {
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

function realPathOf(dir: string): string {
  try {
    return fs.realpathSync(dir);
  } catch {
    return dir;
  }
}

// 把「合法地顯示的路徑與舊檔名」從文字中拿掉（實際資料檔位置、資料夾路徑、舊檔名都是規格要求要顯示的）
function removeLegitPaths(text: string, userDataDir: string): string {
  let rest = text;
  for (const dir of [realPathOf(userDataDir), userDataDir]) rest = rest.split(dir).join('');
  rest = rest.split(MEALS_FILE).join('');
  rest = rest.replace(new RegExp(OLD_NAME_RE.source, 'g'), '');
  return rest;
}

function dynamicLeaks(): string[] {
  const values = [os.tmpdir(), os.homedir()];
  try {
    values.push(os.userInfo().username);
  } catch {
    // 取不到使用者名稱就略過這一項
  }
  return values.filter((value) => value.length >= 3);
}

// 扣掉合法的路徑與舊檔名後，畫面文字不得有錯誤代碼、例外訊息、堆疊、損毀檔案內容或其他路徑
async function expectNoLeaks(target: Locator, userDataDir: string, where: string): Promise<void> {
  for (const text of await allTextOf(target)) {
    const rest = removeLegitPaths(text, userDataDir);
    for (const { name, pattern } of LEAK_PATTERNS) {
      expect(rest, `${where}：不應出現${name}`).not.toMatch(pattern);
    }
    for (const value of dynamicLeaks()) {
      expect(rest.toLowerCase(), `${where}：不應出現「${value}」`).not.toContain(value.toLowerCase());
    }
  }
}

// ---------- 寫入類 API（AC-4） ----------

// 直接呼叫 window.hunger.retryMapLog()（契約 §3.3 C3）；方法不存在回傳 'missing'
async function callRetryMapLog(page: Page): Promise<unknown> {
  return page.evaluate(async () => {
    const api = (window as unknown as { hunger?: { retryMapLog?: () => Promise<unknown> } }).hunger;
    if (api === undefined || typeof api.retryMapLog !== 'function') return 'missing';
    return api.retryMapLog();
  });
}

// 契約 §3.3 表中標 W 的全部方法（B1–B7），各用符合契約型別的合法參數（id 符合 §2.2.2 格式；m-0001 是 §9.3 種子的第一筆）。
// 讀取失敗狀態下一律回傳 { ok: false, error: 'locked' }（§3.1.4「一律」）；參數不合法時 invalid-input 與 locked 誰優先契約沒寫，所以這裡只用合法參數。
const CONTRACT_WRITE_CALLS: ReadonlyArray<{ method: string; args: unknown[] }> = [
  { method: 'addMeal', args: ['QA寫入測試', ['lunch']] },
  { method: 'editMeal', args: ['m-0001', 'QA寫入測試', ['lunch']] },
  { method: 'updateMealPeriods', args: ['m-0001', ['lunch', 'dinner']] },
  { method: 'deleteMeal', args: ['m-0001'] },
  { method: 'completeOnboarding', args: [] },
  { method: 'openMaps', args: ['m-0001', 'lunch'] },
  { method: 'copyMealName', args: ['m-0001'] },
];

// 逐一呼叫 CONTRACT_WRITE_CALLS，回傳「方法名稱 → 回傳值」；方法不存在為 'missing'、3 秒沒回應為 'timeout'、reject 為 'rejected:<例外名稱>'
async function callContractWriteApis(page: Page): Promise<Record<string, unknown>> {
  return page.evaluate(async (calls) => {
    const api = (window as unknown as { hunger?: Record<string, unknown> }).hunger;
    const out: Record<string, unknown> = {};
    for (const { method, args } of calls) {
      const fn = api?.[method];
      if (typeof fn !== 'function') {
        out[method] = 'missing';
        continue;
      }
      try {
        out[method] = await Promise.race([
          (fn as (...a: unknown[]) => Promise<unknown>).apply(api, args),
          new Promise((resolve) => setTimeout(() => resolve('timeout'), 3000)),
        ]);
      } catch (error) {
        out[method] = `rejected:${error instanceof Error ? error.name : 'unknown'}`;
      }
    }
    return out;
  }, CONTRACT_WRITE_CALLS);
}

// 把 main 的 shell.openExternal 與 clipboard.writeText 換成記錄器（不真的開瀏覽器、不碰系統剪貼簿），供檢查「被拒絕的寫入類方法沒有副作用」（§3.1.4）
async function watchSideEffects(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ shell, clipboard }) => {
    const g = globalThis as unknown as { __qaSideEffects?: { open: string[]; clip: string[] } };
    const record = { open: [] as string[], clip: [] as string[] };
    g.__qaSideEffects = record;
    shell.openExternal = async (url: string) => {
      record.open.push(url);
    };
    clipboard.writeText = async (text: string) => {
      record.clip.push(text);
    };
  });
}

async function readSideEffects(app: ElectronApplication): Promise<{ open: string[]; clip: string[] }> {
  return app.evaluate(() => {
    const g = globalThis as unknown as { __qaSideEffects?: { open: string[]; clip: string[] } };
    return { open: [...(g.__qaSideEffects?.open ?? [])], clip: [...(g.__qaSideEffects?.clip ?? [])] };
  });
}

// 在 renderer 呼叫復原類方法（契約 §3.3 R：retryLoad、resetMeals）；方法不存在回傳 'missing'
async function callRecoveryApis(page: Page): Promise<{ resetMeals: unknown; retryLoad: unknown }> {
  return page.evaluate(async () => {
    const api = (window as unknown as { hunger?: Record<string, unknown> }).hunger;
    const call = async (name: string): Promise<unknown> => {
      const fn = api?.[name];
      return typeof fn === 'function' ? await (fn as () => Promise<unknown>).call(api) : 'missing';
    };
    return { resetMeals: await call('resetMeals'), retryLoad: await call('retryLoad') };
  });
}

// userData 中屬於 App 資料的項目（契約 §2.7.4）→ 位元組（十六進位）；資料夾為 'dir'
function appFileBytes(userDataDir: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const name of appFiles(userDataDir).all) {
    const full = path.join(userDataDir, name);
    result[name] = fs.statSync(full).isDirectory() ? 'dir' : fs.readFileSync(full).toString('hex');
  }
  return result;
}

// 列舉 window.hunger（含一層巢狀物件）中名稱開頭是寫入動詞、且不是重試／重新開始／確認類的函式，各以幾種參數呼叫。
// 回傳實際呼叫過的 API 名稱。API 名稱沒有契約，所以用名稱規則列舉（見檔頭假設）。
async function callWriteApis(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const WRITE =
      /^(add|create|edit|update|rename|delete|remove|save|set|write|put|complete|finish|mark|skip|dismiss|record|log|append|open|toggle|import|clear|insert|replace|patch|apply|submit)/i;
    const SAFE = /retry|reset|restart|confirm|reload|quit|exit|close|^(get|read|load|list|subscribe)|^(is|has|on)[A-Z]/i;
    const api = (window as unknown as { hunger?: Record<string, unknown> }).hunger;
    if (api === undefined || api === null) return [];
    const candidates: Array<{ label: string; owner: Record<string, unknown>; key: string }> = [];
    for (const [key, value] of Object.entries(api)) {
      if (typeof value === 'function') {
        candidates.push({ label: key, owner: api, key });
      } else if (value !== null && typeof value === 'object') {
        for (const [inner, innerValue] of Object.entries(value as Record<string, unknown>)) {
          if (typeof innerValue === 'function') candidates.push({ label: `${key}.${inner}`, owner: value as Record<string, unknown>, key: inner });
        }
      }
    }
    const NAME = 'QA寫入測試';
    const argShapes: unknown[][] = [
      [],
      [NAME, ['lunch']],
      [{ name: NAME, periods: ['lunch'] }],
      [[{ id: 'qa-1', name: NAME, periods: ['lunch'] }]],
      [{ version: 1, meals: [{ id: 'qa-1', name: NAME, periods: ['lunch'] }] }],
      [{ version: 1, records: [{ time: new Date().toISOString(), period: 'lunch', name: NAME }] }],
      [NAME],
      [true],
    ];
    const called: string[] = [];
    for (const { label, owner, key } of candidates) {
      const leaf = label.split('.').pop() ?? label;
      if (!WRITE.test(leaf) || SAFE.test(leaf)) continue;
      called.push(label);
      for (const args of argShapes) {
        try {
          const fn = owner[key] as (...a: unknown[]) => unknown;
          await Promise.race([Promise.resolve(fn.apply(owner, args)), new Promise((resolve) => setTimeout(resolve, 800))]);
        } catch {
          // 被拒絕是預期的表現；只看資料目錄有沒有變
        }
      }
    }
    return called;
  });
}

// 把 main 的 shell.openExternal 換成記錄器（open 類 API 不會真的開瀏覽器）
async function fakeOpenExternal(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ shell }) => {
    shell.openExternal = async () => undefined;
  });
}

// ---------- 窄版（AC-9） ----------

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

// 整頁沒有水平溢出（可見元素都在視窗左右邊界內、文件寬度不超過視窗），只允許垂直捲動
async function pageHorizontalProblems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const problems: string[] = [];
    const root = document.documentElement;
    if (root.scrollWidth > root.clientWidth + 1) problems.push(`html scrollWidth ${root.scrollWidth} > clientWidth ${root.clientWidth}`);
    if (document.body.scrollWidth > document.body.clientWidth + 1) {
      problems.push(`body scrollWidth ${document.body.scrollWidth} > clientWidth ${document.body.clientWidth}`);
    }
    for (const el of Array.from(document.querySelectorAll('body *'))) {
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) continue;
      if (r.right > window.innerWidth + 1 || r.left < -1) {
        problems.push(`${el.tagName.toLowerCase()} 超出視窗左右邊界（${Math.round(r.left)}–${Math.round(r.right)}，視窗寬 ${window.innerWidth}）`);
      }
    }
    return problems;
  });
}

// 對話框內不出現水平捲軸、內容不超出對話框（回傳有問題的元素描述；空陣列＝沒問題）
async function dialogHorizontalProblems(dialog: Locator): Promise<string[]> {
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

// 在視窗左右邊界內（垂直方向可捲動，所以只看水平）
async function expectWithinWidth(target: Locator, view: View, where: string): Promise<void> {
  await expect(target, `${where}：看得到`).toBeVisible();
  const box = await target.boundingBox();
  expect(box, `${where}：應有版面`).not.toBeNull();
  expect(box?.x ?? -1, `${where}：不超出左邊`).toBeGreaterThanOrEqual(-1);
  expect((box?.x ?? 0) + (box?.width ?? 0), `${where}：不超出右邊`).toBeLessThanOrEqual(view.innerWidth + 1);
}

// 捲到可見後確認「按得到」：試點擊會檢查可見、穩定、沒被遮住，但不真的點下去
async function expectClickable(target: Locator, where: string): Promise<void> {
  await target.scrollIntoViewIfNeeded();
  await target.click({ trial: true, timeout: 3000 }).catch((error: unknown) => {
    throw new Error(`${where}：按不到（${String(error)}）`);
  });
}

// 對話框遵守共用窄版規則：寬 = 內容寬 − 32、置中、最大高 = 內容高 − 32，且沒有水平溢出（沿用 #19）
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
  expect(await dialogHorizontalProblems(dialog), `${where}：對話框內不得有水平捲軸或水平溢出`).toEqual([]);
}

// ======================================================================
// 驗收測試
// ======================================================================

test('餐點庫損毀時顯示錯誤畫面且檔案不變', async () => {
  // AC-1：Given hunger-meals.json 讀不到或已損毀，When 我開啟 App，Then 出現「讀不到你的餐點資料」錯誤畫面，
  //        說明「Hunger 沒有清除任何資料，也沒有自動建立空白的餐點庫。」並提供「重試」與「保留舊檔後重新開始」；資料檔內容與開啟前逐位元組相同（US-07 AC6）
  await runTest(async (ctx) => {
    const seed = await ctx.seed();
    corruptMeals(seed.dir);
    const before = dataSnapshot(seed.dir);

    const { page } = await ctx.openError(seed.dir);
    await expectErrorScreen(page, '餐點庫損毀');
    await expectNoGuide(page, '讀取失敗畫面');
    await settle(page);

    expectBytesEqual(readBytes(seed.dir, MEALS_FILE), CORRUPT, '餐點庫檔內容與開啟前逐位元組相同');
    expectBytesEqual(readBytes(seed.dir, SETTINGS_FILE), seed.settings, '設定檔內容沒有改變');
    expect(dataSnapshot(seed.dir), '資料檔相關項目沒有新增、修改或刪除').toEqual(before);
    expect(mealBackups(seed.dir), '沒有自動改名保留舊檔').toEqual([]);

    await ctx.stop();
    expectBytesEqual(readBytes(seed.dir, MEALS_FILE), CORRUPT, '關閉 App 後餐點庫檔內容仍相同');
    expect(dataSnapshot(seed.dir), '關閉 App 後資料檔相關項目仍沒有變化').toEqual(before);
  });
});

test('重試成功進主畫面失敗則停留', async () => {
  // AC-2：Given 讀取失敗畫面出現，When 我按「重試」且這次讀取成功，Then 正常進入主畫面，餐點庫完整；
  //        When 重試仍失敗，Then 仍停在讀取失敗畫面，資料不被清除（US-07 AC7）
  await runTest(async (ctx) => {
    const seed = await ctx.seed();
    corruptMeals(seed.dir);
    const { page } = await ctx.openError(seed.dir);
    const before = dataSnapshot(seed.dir);

    // 重試仍失敗：停在讀取失敗畫面，資料不被清除
    await retryButton(page).click();
    await settle(page, 1200);
    await expectErrorScreen(page, '重試仍失敗');
    expectBytesEqual(readBytes(seed.dir, MEALS_FILE), CORRUPT, '重試仍失敗：餐點庫檔內容不變');
    expect(dataSnapshot(seed.dir), '重試仍失敗：資料檔相關項目沒有變化（重試不寫入任何檔案）').toEqual(before);

    // 排除障礙（把有效的餐點庫放回去）後重試：進主畫面，餐點庫完整
    writeFile(seed.dir, MEALS_FILE, seed.meals);
    await retryButton(page).click();
    await expect(page.locator('[role="tab"]'), '重試成功：進入主畫面').toHaveCount(4);
    await expect(errorTitle(page), '重試成功：讀取失敗畫面消失').toHaveCount(0);
    await skipOnboardingIfShown(page, 800);
    await dismissAnyPopup(page, 600);
    await selectTab(page, '午餐');
    await expectLunchMealsIntact(page, '重試成功');
    expectBytesEqual(readBytes(seed.dir, MEALS_FILE), seed.meals, '重試成功：餐點庫檔內容沒有被重寫');
  });
});

test('保留舊檔後重新開始需確認且舊檔改名保留', async () => {
  // AC-3：Given 讀取失敗畫面出現，When 我按「保留舊檔後重新開始」，Then 先出現確認對話框並顯示舊檔將改成的檔名；
  //        When 我取消，Then 回到讀取失敗畫面，資料目錄完全沒變；
  //        When 我確認，Then 舊資料檔以對話框顯示的名稱改名保留在同一資料夾、內容不變，App 以新的空白餐點庫開啟並顯示操作引導（US-07 AC8）
  await runTest(async (ctx) => {
    const seed = await ctx.seed();
    corruptMeals(seed.dir);
    const { page } = await ctx.openError(seed.dir);
    const before = dataSnapshot(seed.dir);

    // 先出現確認對話框
    const dialog = await openConfirm(page);
    await expect(dialog.getByText(CONFIRM_TITLE, { exact: true })).toBeVisible();
    for (const step of CONFIRM_STEPS) await expect(dialog.getByText(step, { exact: true }), `對話框說明：${step}`).toBeVisible();
    await expect(dialog.getByText(RENAMED_AS, { exact: true })).toBeVisible();
    const firstShown = await shownOldName(dialog);
    expect(BACKUP_FILE_RE.test(firstShown), `顯示的舊檔名格式：${firstShown}`).toBe(true);
    // 對話框顯示期間還沒有動任何檔案
    expect(dataSnapshot(seed.dir), '對話框顯示期間資料目錄沒變').toEqual(before);

    // 取消：回到讀取失敗畫面，資料目錄完全沒變
    await dialogCancel(dialog).click();
    await expect(dialog).toBeHidden();
    await expectErrorScreen(page, '取消後');
    await settle(page, 500);
    expect(dataSnapshot(seed.dir), '取消後資料目錄完全沒變').toEqual(before);
    expectBytesEqual(readBytes(seed.dir, SETTINGS_FILE), seed.settings, '取消後設定檔沒變');

    // 確認：以對話框顯示的名稱改名保留
    const t0 = Date.now();
    const again = await openConfirm(page);
    const shown = await shownOldName(again);
    await confirmResetAndWaitGuide(page, again, '確認重新開始');
    const t1 = Date.now();

    expect(mealBackups(seed.dir), '同一資料夾恰有 1 份餐點庫舊檔，且名稱就是對話框顯示的名稱').toEqual([shown]);
    expectBytesEqual(readBytes(seed.dir, shown), CORRUPT, '舊檔內容與損毀檔逐位元組相同');
    const at = backupTime(shown);
    expect(at, '舊檔名稱的時間（本地時間）不早於按下重新開始前').toBeGreaterThanOrEqual(t0 - 3000);
    expect(at, '舊檔名稱的時間（本地時間）不晚於確認後').toBeLessThanOrEqual(t1 + 3000);

    // 新的空白餐點庫：存在、是合法 JSON、與舊檔及原有效餐點庫都不同
    const fresh = readBytes(seed.dir, MEALS_FILE);
    expect(fresh, '已建立新的餐點庫檔').not.toBeNull();
    expect(() => JSON.parse((fresh ?? Buffer.alloc(0)).toString('utf8')), '新餐點庫是合法 JSON').not.toThrow();
    expect(fresh?.toString('hex'), '新餐點庫不是舊的損毀內容').not.toBe(CORRUPT.toString('hex'));
    expect(fresh?.toString('hex'), '新餐點庫是空白的（不是原本三個餐點的內容）').not.toBe(seed.meals.toString('hex'));
    await selectTab(page, '午餐');
    for (const name of LUNCH) await expect(page.getByRole('button', { name: `編輯 ${name}`, exact: true }), `空白餐點庫：沒有「${name}」`).toHaveCount(0);
  });
});

test('讀取失敗畫面期間拒絕所有寫入', async () => {
  // AC-4：Given 讀取失敗畫面顯示中，When renderer 呼叫任何寫入餐點庫、引導設定或地圖紀錄的 API，Then main 一律拒絕，資料目錄沒有新增或修改任何檔案（SEC-C #2）
  await runTest(async (ctx) => {
    const seed = await ctx.seed();
    corruptMeals(seed.dir);
    // 同時放一份損毀的紀錄檔：錯誤畫面期間也不得進行紀錄檔的開啟時處理（#24），不可改名或建立紀錄舊檔
    writeFile(seed.dir, MAP_LOG_FILE, CORRUPT_LOG);
    const before = dataSnapshot(seed.dir);

    const launched = await ctx.openError(seed.dir);
    const { app, page } = launched;
    await fakeOpenExternal(app);
    await watchSideEffects(app);
    await settle(page, 800);
    expect(dataSnapshot(seed.dir), '剛開啟讀取失敗畫面：紀錄檔沒被處理、沒有新增任何檔案').toEqual(before);

    const called = await callWriteApis(page);
    expect(called, 'window.hunger.addMeal 應存在（沿用 #12 的假設）').toContain('addMeal');
    // 契約 §3.1.4 驗收寫法 (2)（followups Q-30）：列舉呼叫期間沿用 (1) 的記錄器，shell.openExternal 與 clipboard.writeText 都不得被呼叫（不斷言回傳值）
    expect(await readSideEffects(app), '列舉呼叫寫入類方法期間不得呼叫 shell.openExternal、不得寫剪貼簿').toEqual({ open: [], clip: [] });
    // 上面的列舉只看資料目錄有沒有變；locked 語意另外逐一驗證：契約 §3.3 標 W 的全部方法以合法參數呼叫，一律回傳 { ok: false, error: "locked" }（§3.1.4），
    // 且不呼叫 shell.openExternal、不寫剪貼簿
    expect(
      await callContractWriteApis(page),
      '讀取失敗狀態呼叫契約 §3.3 標 W 的每個方法：回傳 { ok: false, error: "locked" }',
    ).toEqual(Object.fromEntries(CONTRACT_WRITE_CALLS.map(({ method }) => [method, { ok: false, error: 'locked' }])));
    expect(await readSideEffects(app), '被拒絕的寫入類方法不得呼叫 shell.openExternal、不得寫剪貼簿').toEqual({ open: [], clip: [] });
    // retryMapLog() 不在上面的列舉內（名稱含 retry，SAFE 排除；retryLoad／resetMeals 在讀取失敗狀態是合法動作）：另外直接呼叫（契約 §3.1.4）
    expect(await callRetryMapLog(page), '讀取失敗狀態呼叫 retryMapLog()：回傳 { ok: false, error: "locked" }').toEqual({ ok: false, error: 'locked' });
    await settle(page, 1500);

    expect(dataSnapshot(seed.dir), `呼叫 ${called.join('、')} 後資料目錄沒有新增或修改任何檔案`).toEqual(before);
    expectBytesEqual(readBytes(seed.dir, MEALS_FILE), CORRUPT, '餐點庫檔內容不變');
    expectBytesEqual(readBytes(seed.dir, SETTINGS_FILE), seed.settings, '設定檔內容不變');
    expectBytesEqual(readBytes(seed.dir, MAP_LOG_FILE), CORRUPT_LOG, '紀錄檔內容不變');
    expect(entriesMatching(seed.dir, MAP_LOG_BACKUP_RE), '沒有建立紀錄舊檔').toEqual([]);
    await expectErrorScreen(page, '寫入被拒絕後');

    await ctx.stop();
    expect(dataSnapshot(seed.dir), '關閉 App 後資料目錄仍沒有變化').toEqual(before);
  });
});

test('讀取成功時呼叫復原類 API 被拒絕且不動任何檔案', async () => {
  // AC-20：Given 餐點庫讀取成功、停在主畫面，When 經 preload 直接呼叫 resetMeals()（與 retryLoad()），
  //        Then 回傳 { ok: false, error: 'locked' }，userData 的檔案清單與每個檔案的位元組都不變（契約 §3.1.4）
  await runTest(async (ctx) => {
    const { page, userDataDir } = await ctx.launch({ meals: LUNCH.map((name) => ({ name, periods: ['午餐'] })), tab: '午餐' });
    await expectLunchMealsIntact(page, '讀取成功的主畫面');
    await expect(errorTitle(page), '讀取成功：不是讀取失敗畫面').toHaveCount(0);
    const before = appFileBytes(userDataDir);
    expect(Object.keys(before), '起點：有效種子的餐點庫與設定檔都在').toEqual(expect.arrayContaining([MEALS_FILE, SETTINGS_FILE]));

    const results = await callRecoveryApis(page);
    expect(results.resetMeals, '讀取成功時呼叫 resetMeals()：回傳 { ok: false, error: "locked" }').toEqual({ ok: false, error: 'locked' });
    expect(results.retryLoad, '讀取成功時呼叫 retryLoad()：回傳 { ok: false, error: "locked" }').toEqual({ ok: false, error: 'locked' });
    await settle(page, 1500);

    expect(appFileBytes(userDataDir), '檔案清單與每個檔案的位元組都不變（沒有改名、沒有建新檔）').toEqual(before);
    expect(appFiles(userDataDir).backups, '沒有出現 hunger-meals.corrupt-* 舊檔').toEqual([]);
    expect(appFiles(userDataDir).unexpected, '沒有非預期的 hunger- 檔案').toEqual([]);
    expect(mealBackups(userDataDir), '沒有出現餐點庫舊檔').toEqual([]);
    await expectLunchMealsIntact(page, '呼叫復原類 API 後');
    await expect(errorTitle(page), '呼叫後仍不是讀取失敗畫面').toHaveCount(0);
  });
});

test('錯誤畫面不顯示例外細節', async () => {
  // AC-5：Given 讀取失敗畫面與確認對話框，When 我查看畫面文字，Then 路徑為實際的資料檔位置，沒有 stack trace、錯誤代碼或原始例外訊息
  await runTest(async (ctx) => {
    const seed = await ctx.seed();
    corruptMeals(seed.dir);
    const filePath = mealsPath(seed.dir);

    // 情境 A：非 JSON（JSON.parse 的例外訊息會帶出內容片段與位置）
    const first = await ctx.openError(seed.dir);
    await expectErrorScreen(first.page, '非 JSON');
    const body = first.page.locator('body');
    const text = normalize(await body.innerText());
    expect(
      text.includes(filePath) || text.includes(path.join(realPathOf(seed.dir), MEALS_FILE)),
      `畫面上的路徑應是實際的資料檔位置：${filePath}`,
    ).toBe(true);
    await expectNoLeaks(body, seed.dir, '非 JSON：讀取失敗畫面');
    const dialog = await openConfirm(first.page);
    await expectNoLeaks(first.page.locator('body'), seed.dir, '非 JSON：確認對話框開啟時的畫面');
    await expectNoLeaks(dialog, seed.dir, '非 JSON：確認對話框');
    await dialogCancel(dialog).click();
    await ctx.stop();

    // 情境 B：位置是資料夾（讀檔錯誤的例外訊息帶有路徑與錯誤代碼）
    fs.rmSync(filePath, { force: true });
    fs.mkdirSync(filePath);
    const second = await ctx.openError(seed.dir);
    await expectErrorScreen(second.page, '位置是資料夾');
    const body2 = second.page.locator('body');
    const text2 = normalize(await body2.innerText());
    expect(
      text2.includes(filePath) || text2.includes(path.join(realPathOf(seed.dir), MEALS_FILE)),
      `位置是資料夾：畫面上的路徑應是實際的資料檔位置：${filePath}`,
    ).toBe(true);
    await expectNoLeaks(body2, seed.dir, '位置是資料夾：讀取失敗畫面');
    const dialog2 = await openConfirm(second.page);
    await expectNoLeaks(dialog2, seed.dir, '位置是資料夾：確認對話框');
  });
});

test('舊餐點庫備份不會被自動刪除', async () => {
  // AC-7：Given 餐點庫因「保留舊檔後重新開始」被改名保留，When 經過 10 天以上再開啟 App，或之後紀錄檔又損毀，Then 舊餐點庫檔仍在電腦裡，沒有被自動刪除（US-07 AC11 最後一段）
  // 做法（Issue 驗收測試欄）：將備份檔修改時間設為 11 天前，並讓紀錄檔損毀後啟動 App 檢查
  await runTest(async (ctx) => {
    const seed = await ctx.seed();
    corruptMeals(seed.dir);
    const { page } = await ctx.openError(seed.dir);
    const dialog = await openConfirm(page);
    await confirmResetAndWaitGuide(page, dialog, '重新開始');
    await ctx.stop();

    const [backup] = mealBackups(seed.dir);
    expect(mealBackups(seed.dir), '重新開始後恰有 1 份餐點庫舊檔').toHaveLength(1);
    const backupFile = userPath(seed.dir, backup);
    const elevenDaysAgo = new Date(Date.now() - 11 * 24 * 60 * 60 * 1000);
    fs.utimesSync(backupFile, elevenDaysAgo, elevenDaysAgo);
    // 紀錄檔損毀：#24 的開啟時處理會執行紀錄舊檔輪替，但不可動到餐點庫舊檔
    writeFile(seed.dir, MAP_LOG_FILE, CORRUPT_LOG);

    const relaunched = await ctx.launch({ meals: [], userDataDir: seed.dir });
    await expect
      .poll(() => entriesMatching(seed.dir, MAP_LOG_BACKUP_RE).length, {
        timeout: 10_000,
        message: '損毀的紀錄檔應被改名成紀錄舊檔（#24 的開啟時處理已執行，否則本測試沒有意義）',
      })
      .toBe(1);
    await settle(relaunched.page, 1000);

    expect(mealBackups(seed.dir), '紀錄檔輪替後，餐點庫舊檔仍在、沒有其他餐點庫舊檔').toEqual([backup]);
    expectBytesEqual(readBytes(seed.dir, backup), CORRUPT, '餐點庫舊檔內容沒有改變');
    expect(fs.statSync(backupFile).mtimeMs, '餐點庫舊檔的修改時間仍是 11 天前（沒有被改寫）').toBeLessThan(Date.now() - 10 * 24 * 60 * 60 * 1000);

    await ctx.stop();
    expect(mealBackups(seed.dir), '關閉 App 後餐點庫舊檔仍在').toEqual([backup]);
  });
});

test('讀檔錯誤不是 ENOENT 時顯示讀取失敗畫面', async () => {
  // AC-8：Given 首次使用引導已完成，且 hunger-meals.json 的位置是一個資料夾（讀檔錯誤不是 ENOENT），When 我開啟 App，
  //        Then 出現「讀不到你的餐點資料」畫面，資料夾與其內容沒有被改動（SEC-D #6）
  await runTest(async (ctx) => {
    const seed = await ctx.seed();
    const target = mealsPath(seed.dir);
    fs.rmSync(target, { force: true });
    fs.mkdirSync(target);
    const keep = Buffer.from('資料夾裡原有的檔案：不可被改動', 'utf8');
    fs.writeFileSync(path.join(target, 'keep.txt'), keep);
    const before = dataSnapshot(seed.dir);

    const { page } = await ctx.openError(seed.dir);
    await expectErrorScreen(page, '位置是資料夾');
    await expect(page.getByText('找不到餐點資料'), '不是「找不到餐點資料」（那是 ENOENT，屬 #26）').toHaveCount(0);
    await expectNoGuide(page, '位置是資料夾');
    await settle(page);

    expect(fs.statSync(target).isDirectory(), 'hunger-meals.json 仍是資料夾').toBe(true);
    expect(fs.readdirSync(target), '資料夾的內容沒有增減').toEqual(['keep.txt']);
    expectBytesEqual(fs.readFileSync(path.join(target, 'keep.txt')), keep, '資料夾內檔案內容沒有改變');
    expectBytesEqual(readBytes(seed.dir, SETTINGS_FILE), seed.settings, '設定檔沒有改變');
    expect(dataSnapshot(seed.dir), '資料檔相關項目沒有任何變化（沒有建立空白餐點庫、沒有舊檔）').toEqual(before);

    await ctx.stop();
    expect(dataSnapshot(seed.dir), '關閉 App 後仍沒有變化').toEqual(before);
  });
});

test('窄版讀取失敗畫面與確認對話框完整顯示', async () => {
  // AC-9：Given 視窗外框為 480×600，When 依序顯示讀取失敗畫面與其確認對話框，Then 標題、說明、路徑與按鈕都看得到也按得到，
  //        錯誤頁的按鈕整列堆疊（主要在上），頁面只出現垂直捲軸（設計稿 56、57、US-08 AC7）
  await runTest(async (ctx) => {
    const seed = await ctx.seed();
    corruptMeals(seed.dir);
    const { app, page } = await ctx.openError(seed.dir);
    const view = await shrinkToNarrow(app, page);
    const filePath = mealsPath(seed.dir);

    // 讀取失敗畫面：每個重要元素都在視窗左右邊界內、看得到、按得到
    const pathText = page.getByText(filePath).first();
    await expectWithinWidth(errorTitle(page), view, '標題');
    await expectWithinWidth(page.getByText(ERROR_BODY, { exact: true }), view, '說明');
    await expectWithinWidth(page.getByText(REASSURE, { exact: true }), view, '沒有清除資料的說明');
    await expectWithinWidth(pathText, view, '資料檔路徑');
    await expectWithinWidth(retryButton(page), view, '重試按鈕');
    await expectWithinWidth(resetButton(page), view, '保留舊檔後重新開始按鈕');
    await expectClickable(retryButton(page), '重試按鈕');
    await expectClickable(resetButton(page), '保留舊檔後重新開始按鈕');
    expect(await pageHorizontalProblems(page), '錯誤頁不得有水平捲軸或水平溢出（只允許垂直捲軸）').toEqual([]);

    // 兩個按鈕整列堆疊，主要（重試）在上；寬度一致且接近卡片內容寬
    const retryBox = await retryButton(page).boundingBox();
    const resetBox = await resetButton(page).boundingBox();
    expect(retryBox, '重試按鈕應有版面').not.toBeNull();
    expect(resetBox, '重新開始按鈕應有版面').not.toBeNull();
    if (retryBox !== null && resetBox !== null) {
      expect(retryBox.y + retryBox.height, '重試（主要）在上、重新開始在下，且不並排').toBeLessThanOrEqual(resetBox.y + 1);
      expect(Math.abs(retryBox.x - resetBox.x), '兩個按鈕左邊對齊').toBeLessThanOrEqual(2);
      expect(Math.abs(retryBox.width - resetBox.width), '兩個按鈕等寬（整列堆疊）').toBeLessThanOrEqual(2);
      const cardInner = Math.min(view.clientWidth - 32, 640) - 40;
      expect(retryBox.width, `按鈕整列：寬度應接近卡片內容寬 ${cardInner}`).toBeGreaterThanOrEqual(cardInner * 0.9);
    }

    // 確認對話框
    const dialog = await openConfirm(page);
    await expectNarrowDialog(dialog, view, '確認對話框');
    await expectWithinWidth(dialog.getByText(CONFIRM_TITLE, { exact: true }), view, '對話框標題');
    for (const step of CONFIRM_STEPS) await expectWithinWidth(dialog.getByText(step, { exact: true }), view, `對話框說明：${step}`);
    await expectWithinWidth(dialog.getByText(RENAMED_AS, { exact: true }), view, '舊檔會改名為');
    await expectWithinWidth(dialogClose(dialog), view, '✕ 關閉');
    for (const [name, locator] of [
      ['取消', dialogCancel(dialog)],
      ['保留舊檔並重新開始', dialogConfirm(dialog)],
      ['✕ 關閉', dialogClose(dialog)],
    ] as const) {
      await expectWithinWidth(locator, view, `對話框「${name}」`);
      await expectClickable(locator, `對話框「${name}」`);
    }
    // 對話框的兩個按鈕在窄版仍同一列（共用窄版規則，設計稿 57）
    const cancelBox = await dialogCancel(dialog).boundingBox();
    const okBox = await dialogConfirm(dialog).boundingBox();
    if (cancelBox !== null && okBox !== null) {
      expect(Math.abs(cancelBox.y - okBox.y), '對話框的「取消」與確認按鈕維持同一列').toBeLessThanOrEqual(2);
    } else {
      throw new Error('對話框按鈕應有版面');
    }
    await expectNarrowDialog(dialog, view, '確認對話框（捲動後）');
    await dialogCancel(dialog).click();
    await expect(dialog).toBeHidden();
  });
});

test('重新開始時舊檔改名失敗就停止且不寫入空白餐點庫', async () => {
  // AC-10：Given 讀取失敗畫面且舊餐點庫檔被鎖住、無法改名，When 我確認「保留舊檔並重新開始」，Then 留在讀取失敗畫面並只顯示固定文字（沒有 error.message、錯誤代碼），
  //         原檔 hash 不變，資料夾沒有新增任何檔案（沒有空白餐點庫、沒有 hunger-meals.corrupt-*），hunger-settings.json 內容不變（SEC-C #1、#2）
  // 做法：改名失敗用故障值 meals-rename 製造（契約 §4.3），見檔頭「故障注入」
  await runTest(async (ctx) => {
    const seed = await ctx.seed();
    corruptMeals(seed.dir);
    const { app, page } = await ctx.openError(seed.dir);
    const before = dataSnapshot(seed.dir);
    const hashBefore = sha256(CORRUPT);

    await setFaults(app, ['meals-rename']);

    const dialog = await openConfirm(page);
    await dialogConfirm(dialog).click();

    // 留在讀取失敗畫面，確認對話框關閉，只顯示固定文字
    await expect(dialog, '改名失敗：確認對話框關閉').toBeHidden({ timeout: 10_000 });
    await expect(page.getByText(RENAME_FAILED, { exact: true }), '改名失敗：顯示固定文字').toBeVisible();
    await expectErrorScreen(page, '改名失敗後');
    await expectNoGuide(page, '改名失敗後');
    await expectNoLeaks(page.locator('body'), seed.dir, '改名失敗後');
    await settle(page);

    // 原檔不變、沒有新增任何檔案、設定檔不變
    expect(sha256(fs.readFileSync(mealsPath(seed.dir))), '原檔 hash 不變').toBe(hashBefore);
    expect(mealBackups(seed.dir), '沒有建立任何 hunger-meals.corrupt-*').toEqual([]);
    expectBytesEqual(readBytes(seed.dir, SETTINGS_FILE), seed.settings, 'hunger-settings.json 內容不變（沒有重設引導）');
    expect(dataSnapshot(seed.dir), '資料夾沒有新增、修改或刪除任何檔案（沒有空白餐點庫、沒有暫存檔）').toEqual(before);

    await ctx.stop();
    expect(dataSnapshot(seed.dir), '關閉 App 後資料夾仍沒有變化').toEqual(before);
  });
});

// ======================================================================
// 額外（Issue 驗收測試欄沒列；之後由 Spec 補進驗收欄）
// ======================================================================

// 額外
test('餐點庫內容不符格式時整份視為損毀', async () => {
  // 規則「觸發條件」：不符 schema（任一筆名稱或時段不合規即整份視為損毀，不略過壞筆數）；表「schema 不符」：某筆名稱 9 字或時段值未知 → 讀取失敗畫面，檔案不變
  await runTest(async (ctx) => {
    const seed = await ctx.seed();
    // 直接改 §2.2 種子物件的欄位（任一筆不合規即整份視為損毀，所以只改其中一筆）
    const nineChars = validMealsSeed();
    nineChars.meals[0].name = '一二三四五六七八九';
    const unknownPeriod = validMealsSeed();
    unknownPeriod.meals[1].periods = ['brunch'];
    const variants: Array<{ what: string; bytes: Buffer }> = [
      { what: '某筆名稱 9 字', bytes: mealsSeedBytes(nineChars) },
      { what: '時段值未知', bytes: mealsSeedBytes(unknownPeriod) },
    ];
    for (const variant of variants) {
      writeFile(seed.dir, MEALS_FILE, variant.bytes);
      const before = dataSnapshot(seed.dir);
      const { page } = await ctx.openError(seed.dir);
      await expectErrorScreen(page, variant.what);
      await expectNoGuide(page, variant.what);
      await settle(page);
      expectBytesEqual(readBytes(seed.dir, MEALS_FILE), variant.bytes, `${variant.what}：檔案內容不變（不略過或修正該筆）`);
      expect(dataSnapshot(seed.dir), `${variant.what}：資料目錄沒有變化`).toEqual(before);
      await ctx.stop();
    }
  });
});

// 額外
test('引導未完成時餐點庫損毀也顯示讀取失敗畫面', async () => {
  // 規則「觸發條件」：不論引導狀態。全新資料夾（沒有設定檔＝引導未完成）加上損毀的餐點庫 → 讀取失敗畫面，不是第一次使用的引導；設定檔不被建立
  await runTest(async (ctx) => {
    const dir = ctx.makeDir();
    corruptMeals(dir);
    const before = dataSnapshot(dir);

    const { page } = await ctx.openError(dir);
    await expectErrorScreen(page, '引導未完成');
    await expectNoGuide(page, '引導未完成但餐點庫損毀');
    await settle(page);

    expectBytesEqual(readBytes(dir, MEALS_FILE), CORRUPT, '餐點庫檔內容不變');
    expect(readBytes(dir, SETTINGS_FILE), '沒有建立設定檔（讀取失敗期間不寫入）').toBeNull();
    expect(dataSnapshot(dir), '資料目錄沒有變化').toEqual(before);
  });
});

// 額外
test('確認對話框按 Esc 或 ✕ 等同取消', async () => {
  // 規則：右上 ✕；Esc 等同取消。表「重新開始取消」：確認對話框按取消／✕／Esc → 回到錯誤畫面，什麼都沒變（取消按鈕本身已在 AC-3 測）
  await runTest(async (ctx) => {
    const seed = await ctx.seed();
    corruptMeals(seed.dir);
    const { page } = await ctx.openError(seed.dir);
    const before = dataSnapshot(seed.dir);

    const viaEsc = await openConfirm(page);
    await page.keyboard.press('Escape');
    await expect(viaEsc, 'Esc 關閉確認對話框').toBeHidden();
    await expectErrorScreen(page, 'Esc 之後');
    expect(dataSnapshot(seed.dir), 'Esc 之後資料目錄沒變').toEqual(before);

    const viaClose = await openConfirm(page);
    await dialogClose(viaClose).click();
    await expect(viaClose, '✕ 關閉確認對話框').toBeHidden();
    await expectErrorScreen(page, '✕ 之後');
    await settle(page, 500);
    expect(dataSnapshot(seed.dir), '✕ 之後資料目錄沒變').toEqual(before);
    expectBytesEqual(readBytes(seed.dir, MEALS_FILE), CORRUPT, '餐點庫檔內容不變');
  });
});

// 額外
test('讀取失敗畫面預設焦點在重試，確認對話框預設焦點在取消', async () => {
  // 規則：讀取失敗畫面「重試」為主要按鈕、預設焦點；確認對話框「取消」為預設焦點（破壞性動作不是預設）
  await runTest(async (ctx) => {
    const seed = await ctx.seed();
    corruptMeals(seed.dir);
    const { page } = await ctx.openError(seed.dir);

    await expect(retryButton(page), '讀取失敗畫面的預設焦點是「重試」').toBeFocused();
    const dialog = await openConfirm(page);
    await expect(dialogCancel(dialog), '確認對話框的預設焦點是「取消」').toBeFocused();
    await expect(dialogConfirm(dialog), '確認對話框的「保留舊檔並重新開始」不是預設焦點').not.toBeFocused();
  });
});

// 額外
test('確認時舊檔名稱已被占用就改用加序號的名稱', async () => {
  // 規則：確認時實際使用的檔名須與對話框顯示的相同；若確認當下該名稱已被占用，改用加序號的名稱，不可覆蓋先前的備份（SEC-C #1）。
  // 表「已有同名備份」：新備份加 -2，舊備份不被覆蓋。以「對話框開啟後、確認前，預先放一個同名檔案」代替「同一秒內第二次重新開始」。
  await runTest(async (ctx) => {
    const seed = await ctx.seed();
    corruptMeals(seed.dir);
    const { page } = await ctx.openError(seed.dir);

    const dialog = await openConfirm(page);
    const shown = await shownOldName(dialog);
    writeFile(seed.dir, shown, BLOCKER);
    await confirmResetAndWaitGuide(page, dialog, '名稱被占用');

    const expected = withSuffix2(shown);
    expectBytesEqual(readBytes(seed.dir, shown), BLOCKER, '原本就存在的同名檔案沒有被覆蓋');
    expectBytesEqual(readBytes(seed.dir, expected), CORRUPT, `舊餐點庫改用加序號的名稱 ${expected}，內容不變`);
    expect(mealBackups(seed.dir), '只有占用者與加序號的備份').toEqual([shown, expected].sort());
  });
});

// 額外
test('改名失敗後排除障礙可再次重新開始', async () => {
  // 規則：改名失敗後「使用者可再按『重試』或『保留舊檔後重新開始』」。排除障礙後再按一次重新開始 → 成功，舊檔以顯示的名稱保留，顯示引導，失敗訊息消失
  await runTest(async (ctx) => {
    const seed = await ctx.seed();
    corruptMeals(seed.dir);
    const { app, page } = await ctx.openError(seed.dir);

    await setFaults(app, ['meals-rename']);
    const failing = await openConfirm(page);
    await dialogConfirm(failing).click();
    await expect(page.getByText(RENAME_FAILED, { exact: true }), '第一次：改名失敗').toBeVisible({ timeout: 10_000 });
    expect(mealBackups(seed.dir), '第一次：沒有舊檔').toEqual([]);

    await liftFaults(app);
    const dialog = await openConfirm(page);
    const shown = await shownOldName(dialog);
    await confirmResetAndWaitGuide(page, dialog, '排除障礙後');
    await expect(page.getByText(RENAME_FAILED, { exact: true }), '成功後失敗訊息消失').toHaveCount(0);
    expect(mealBackups(seed.dir), '排除障礙後舊檔以顯示的名稱保留').toEqual([shown]);
    expectBytesEqual(readBytes(seed.dir, shown), CORRUPT, '舊檔內容不變');
  });
});

// 額外
test('重新開始不影響地圖開啟紀錄', async () => {
  // 規則「保留規則」：地圖開啟紀錄不受重新開始影響（Amber 2026-12-21 同意，裁決 Q10）
  await runTest(async (ctx) => {
    const seed = await ctx.seed();
    corruptMeals(seed.dir);
    writeFile(seed.dir, MAP_LOG_FILE, VALID_LOG);
    const { page } = await ctx.openError(seed.dir);

    const dialog = await openConfirm(page);
    await confirmResetAndWaitGuide(page, dialog, '重新開始');
    await settle(page, 800);

    expectBytesEqual(readBytes(seed.dir, MAP_LOG_FILE), VALID_LOG, '地圖開啟紀錄檔內容不變');
    expect(entriesMatching(seed.dir, MAP_LOG_BACKUP_RE), '沒有建立紀錄舊檔').toEqual([]);
    expect(mealBackups(seed.dir), '只有 1 份餐點庫舊檔').toHaveLength(1);
  });
});

// 額外
test('讀取失敗畫面與確認對話框文案符合設計稿', async () => {
  // 規則「讀取失敗畫面」逐字文案（設計稿 23、24）：標題、說明、強調框、「資料檔位置」、兩個按鈕、註腳；確認對話框標題、三步說明、「舊檔會改名為」、兩個按鈕
  await runTest(async (ctx) => {
    const seed = await ctx.seed();
    corruptMeals(seed.dir);
    const { page } = await ctx.openError(seed.dir);

    await expectErrorScreen(page, '讀取失敗畫面');
    await expect(page.getByText(FOOTNOTE, { exact: true }), '註腳').toBeVisible();

    const dialog = await openConfirm(page);
    await expect(dialog.getByText(CONFIRM_TITLE, { exact: true }), '對話框標題').toBeVisible();
    for (const step of CONFIRM_STEPS) await expect(dialog.getByText(step, { exact: true }), `對話框說明：${step}`).toBeVisible();
    await expect(dialog.getByText(RENAMED_AS, { exact: true }), '強調框標題').toBeVisible();
    await expect(dialogCancel(dialog), '取消按鈕').toBeVisible();
    await expect(dialogConfirm(dialog), '確認按鈕').toBeVisible();
    await expect(dialogClose(dialog), '右上 ✕').toBeVisible();
    // 對話框顯示舊檔名與資料夾路徑
    const text = normalize(await dialog.innerText());
    expect(OLD_NAME_RE.test(text), '對話框顯示舊檔名').toBe(true);
    expect(text.includes(seed.dir) || text.includes(realPathOf(seed.dir)), '對話框顯示資料夾路徑').toBe(true);
  });
});

// 額外
test('資料檔路徑以純文字顯示並任意斷行', async () => {
  // 規則「錯誤畫面共用規則」：路徑用 textContent 顯示，斷行只靠 CSS overflow-wrap: anywhere，不可插入 HTML（SEC-E #1）。
  // 路徑 = path.join(app.getPath('userData'), 'hunger-meals.json')（由 main 組出，不取 error.path）
  await runTest(async (ctx) => {
    const seed = await ctx.seed();
    corruptMeals(seed.dir);
    const { app, page } = await ctx.openError(seed.dir);

    const expected = await app.evaluate(({ app: electronApp }) => `${electronApp.getPath('userData')}`);
    expect(realPathOf(expected), 'HUNGER_TEST_USER_DATA_DIR 應讓 userData 指向測試資料夾（#10 契約）').toBe(realPathOf(seed.dir));
    const filePath = path.join(expected, MEALS_FILE);

    const info = await page.evaluate((target) => {
      // 找出文字（去頭尾空白）剛好等於路徑的最內層元素
      let found: Element | null = null;
      for (const el of Array.from(document.querySelectorAll('body *'))) {
        if ((el.textContent ?? '').trim() === target) found = el;
      }
      if (found === null) return null;
      return {
        childElements: found.children.length,
        overflowWrap: getComputedStyle(found).overflowWrap,
        text: (found.textContent ?? '').trim(),
      };
    }, filePath);
    expect(info, `畫面上應有一個元素的文字剛好是實際資料檔位置 ${filePath}`).not.toBeNull();
    expect(info?.childElements, '路徑元素內沒有子元素（純文字，沒有插入 HTML）').toBe(0);
    expect(info?.overflowWrap, '路徑斷行靠 overflow-wrap: anywhere').toBe('anywhere');
  });
});
