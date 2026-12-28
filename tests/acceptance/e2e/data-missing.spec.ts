// QA 驗收測試：Issue #26 AC-1 至 AC-6（六條 integration，沒有單元測試），另加九個「額外」測試
// 依據：Issue #26「規則或規格」「錯誤與邊界情境」「驗收條件」「驗收測試」；PRD v0.8.1 F7、§7「資料安全」、§9.3 Spec 裁決 Q4（已推翻）、§10.1 D；
//       US-07 AC6、AC12；US-08 AC7；設計 docs/design/README.md §8.3「對話框」最後一點、§8.6；設計稿 37、38、58、59；
//       資安 SEC-C #2、#8、SEC-D #6、#7、SEC-E #1、#2。
//
// 範圍界線：本檔只測「引導已完成且 hunger-meals.json 不存在（ENOENT）」的「找不到餐點資料」畫面、重試與重新開始。
//   - 「讀取失敗畫面」本身（非 ENOENT、損毀、保留舊檔後重新開始、舊檔改名）屬 #25；本檔只在「重試／確認重新開始後轉為讀取失敗畫面」時確認畫面標題與檔案不變。
//   - 「引導已完成＋無餐點庫檔→不以空白開啟」「引導未完成＋無餐點庫檔→第一次使用」屬 #21 AC-7／AC-8；本檔不重複測引導未完成的情境。
//   - 地圖開啟紀錄的輪替屬 #24；本檔只在額外測試借用「紀錄檔存在」當條件。
//
// 額外測試（Issue 驗收測試欄沒列，但「規則或規格」或「錯誤與邊界情境」表有寫；之後由 Spec 補進驗收欄；每個測試上方都有「// 額外」註解）：
//   - 找不到資料畫面與確認對話框文案符合設計稿                      （規則「畫面」「重新開始」逐字文案）
//   - 找不到資料畫面預設焦點在重試，確認對話框預設焦點在取消          （規則「畫面」「重新開始」）
//   - 找不到資料的確認對話框按 Esc 或 ✕ 等同取消                    （規則「取消」；Esc／✕ 沿用 03 對話框共用規則，Issue 沒逐字寫，見回報的契約缺口）
//   - 找不到資料畫面不顯示例外細節                                   （規則「沿用 15a 共用規則：不顯示例外細節」）
//   - 找不到資料的資料檔路徑以純文字顯示並任意斷行                    （規則「沿用 15a 共用規則：textContent、路徑任意斷行」、SEC-E #1）
//   - 確認重新開始當下放回的是損毀檔時改顯示讀取失敗畫面              （規則「檔案已被放回 → 改為重讀：驗證失敗改顯示讀取失敗畫面」）
//   - 確認重新開始當下讀檔錯誤不是 ENOENT 時改顯示讀取失敗畫面且不寫入  （規則「其他讀檔錯誤 → 改顯示讀取失敗畫面，不寫入」、Spec 解讀 S4）
//   - 找不到資料時重新開始不影響地圖開啟紀錄                          （規則「地圖開啟紀錄不受影響」、裁決 Q10）
//   - 重試時檔案已放回但內容不符格式也改顯示讀取失敗畫面              （規則「重試：驗證失敗改顯示讀取失敗畫面」；AC-2 以非 JSON 檔測，此處補 schema 不符）
//
// 啟動方式（契約 §9，followups Q-02）：所有測試只經由 launchWithMeals() 啟動並準備初始狀態（與 #21、#24、#25 同形：beforeLaunch、faults、mainScreen），
//   交給共用模組 support/hunger-app.ts 的 launchApp(plan) 啟動。
//   「引導已完成、餐點庫檔不存在」的初始狀態：Ctx.seedMissing() 直接寫入「引導已完成」的設定檔種子（§2.3、§9.3：不啟動 App），
//   不寫 hunger-meals.json；同時算出有效餐點庫種子（§2.2：午餐三個餐點）的位元組備用，用來「放回合法的餐點庫檔」。
//   之後以 mainScreen:false 啟動（沿用該目錄、不寫任何種子，所以 meals 為空＝不寫餐點庫檔、也不重寫設定檔），等到「找不到餐點資料」出現。
//
// 故障注入：本 Issue 不需要 HUNGER_TEST_FAULTS 的任何值（現有值只有 maplog-delete-prev、maplog-rename，屬 #24）；全部使用真實檔案狀態。
//
// 假設（Issue 未明確定義；見回報的「契約缺口」）：
//  - 檔名：hunger-meals.json、hunger-settings.json、hunger-map-log.json 在 userData 目錄（#10 契約、#12、#21、#23）。
//  - 「找不到餐點資料」畫面以文字（getByText）與按鈕可見名稱定位；確認對話框為 role="dialog"，名稱「建立新的空白餐點庫？」；✕ 的可及名稱以「關閉」開頭（沿用 #25）。
//  - 讀取失敗畫面（#25）以標題「讀不到你的餐點資料」與按鈕「重試」「保留舊檔後重新開始」辨認。
//  - 餐點的編輯入口名稱「編輯 〇〇」、分頁 [role="tab"]、操作引導的「略過引導」按鈕與「先選時段」標題，沿用 #12／#21；各時段的頁內提示含文字「還差 3 個」（#14）。
//  - 寫入類 preload API 的名稱沒有契約：AC-5 以「名稱開頭為寫入動詞」列舉 window.hunger（一層巢狀），排除重試／重新開始／確認類，並要求 addMeal 存在（沿用 #12、#25）。
//    另外（followups 補強）：契約 §3.3 標 W 的全部方法（addMeal、editMeal、updateMealPeriods、deleteMeal、completeOnboarding、openMaps、copyMealName）以合法參數逐一呼叫，
//    斷言回傳值都是 { ok: false, error: 'locked' }（§3.1.4），並以記錄器確認沒有呼叫 shell.openExternal、沒有寫剪貼簿；參數不合法時 invalid-input 與 locked 誰優先契約沒有寫，所以不用不合法參數斷言回傳值。
//  - 資料目錄「沒有新增或修改檔案」只比對 userData 根目錄中名稱像本 App 資料檔的項目（含暫存檔樣式），因為 Chromium 自己也會在 userData 寫檔。
//  - 「hunger-settings.json 仍記為已完成」以「檔案位元組與種子相同」、「重開 App 不顯示引導」判斷（followups Q-17，契約 §2.3.3：
//    「找不到餐點資料」的「重新開始」不寫設定檔，維持已完成）。
//  - 窄版：以 BrowserWindow.setSize(480, 600)（外框）縮小，沿用 #19、#25。
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { expect, test } from '@playwright/test';
import type { ElectronApplication, Locator, Page } from '@playwright/test';
import { LABELS, launchApp } from './support/hunger-app';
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

// ---------- 固定文字（Issue #26「畫面」「重新開始」） ----------

const MISSING_TITLE = '找不到餐點資料';
const MISSING_BODY = 'Hunger 在這台電腦上找不到餐點庫檔案，它可能被移動、改名或刪除了。';
const REASSURE = 'Hunger 沒有清除任何資料，也沒有自動建立空白的餐點庫。';
const PATH_LABEL = 'Hunger 預期的資料檔位置';
const PATH_HINT = '如果檔案被移到別處，把它放回上面的位置後按「重試」。';
const RETRY = '重試';
const RESET = '重新開始';

const CONFIRM_TITLE = '建立新的空白餐點庫？';
const CONFIRM_STEPS = ['建立一份新的空白餐點庫，之後從頭新增餐點。', '不會再顯示操作引導；需要時可以按「操作引導」重看。'] as const;
const CANCEL = '取消';
const CONFIRM = '重新開始';

// 讀取失敗畫面（#25）
const READ_FAIL_TITLE = '讀不到你的餐點資料';
const READ_FAIL_RESET = '保留舊檔後重新開始';

const GUIDE_FIRST_STEP = '先選時段';

// ---------- 測試用的檔案內容 ----------

// 非 JSON；刻意含中文與可辨識的標記，畫面不會把內容或 JSON.parse 的訊息顯示出來
const CORRUPT = Buffer.from('{"version":1,"meals":[ 被外部程式改壞的內容 SECRET_MARKER_ZXY <<<', 'utf8');
// 合法 JSON 但結構不符（schema 驗證失敗）
const WRONG_SCHEMA = Buffer.from(JSON.stringify({ version: 999, unexpected: 'QA 放回的檔案結構不符' }), 'utf8');
// 合法的紀錄檔（結構見 #23「檔案結構」）
const VALID_LOG = Buffer.from(
  JSON.stringify({ version: 1, records: [{ time: '2026-12-20T12:00:00+08:00', period: 'lunch', name: '牛肉麵' }] }),
  'utf8',
);
// 損毀的紀錄檔（#24 的輪替條件）；錯誤畫面期間不得被處理
const CORRUPT_LOG = Buffer.from('{"version":1,"records":[ 損毀的紀錄檔 {{{', 'utf8');

const ANY_BACKUP_RE = /corrupt/i;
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

function mealsPath(userDataDir: string): string {
  return path.join(userDataDir, MEALS_FILE);
}

function realPathOf(dir: string): string {
  try {
    return fs.realpathSync(dir);
  } catch {
    return dir;
  }
}

// ---------- 啟動與準備初始狀態（唯一入口） ----------

interface LaunchPlan {
  // 依建立順序排列的餐點
  meals: readonly MealSeed[];
  // 啟動完成後停在哪個時段；預設為第一個餐點的第一個時段（沒有餐點、也沒指定時不切換）
  tab?: Label;
  // 沿用既有的 userData 目錄；不指定就建立全新的暫存目錄
  userDataDir?: string;
  // 啟動 App 之前在 userData 目錄放好檔案（例如損毀的紀錄檔）
  beforeLaunch?: (userDataDir: string) => void;
  // 故障注入（HUNGER_TEST_FAULTS 的值，逗號串接）；本檔沒有用到，保留與 #24、#25 同形
  faults?: readonly string[];
  // false：不等待主畫面（餐點庫找不到時沒有分頁），只等視窗載入完成；預設 true
  mainScreen?: boolean;
}

// 啟動 App 並準備初始狀態（與 #16–#25 的 launchWithMeals 同形）：經共用 launchApp(plan) 啟動。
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
    // 測試可能把資料檔做成資料夾，先放寬權限再遞迴刪除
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

// 有效種子的位元組（契約 §2.2、§2.3、§9.3）：午餐三個餐點＋引導已完成。UTF-8、無 BOM；與共用模組寫出的種子同格式。
function validSeedBytes(): { meals: Buffer; settings: Buffer } {
  const meals = LUNCH.map((name, index): { id: string; name: string; periods: string[]; createdAt: string } => ({
    id: `m-${String(index + 1).padStart(4, '0')}`,
    name,
    periods: ['lunch'],
    createdAt: `2026-12-25T12:00:0${index}+08:00`,
  }));
  return {
    meals: Buffer.from(JSON.stringify({ version: 1, meals }, null, 2), 'utf8'),
    settings: Buffer.from(JSON.stringify({ version: 1, onboardingCompleted: true }, null, 2), 'utf8'),
  };
}

// ---------- 每個測試的資源管理 ----------

interface Seed {
  dir: string;
  // 有效的餐點庫檔案位元組（§2.2 種子：午餐三個餐點）；檔案本身不在 dir 裡（直接沒寫）
  meals: Buffer;
  // 引導已完成的設定檔位元組（§2.3 種子）
  settings: Buffer;
}

class Ctx {
  current: Launched | null = null;
  private dirs: string[] = [];

  makeDir(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hunger-e2e-'));
    this.dirs.push(dir);
    return dir;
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

  // 建立「引導已完成、餐點庫檔不存在」的資料夾：直接寫入設定檔種子（不啟動 App），不寫 hunger-meals.json；
  // 有效餐點庫的位元組另外算出來，供測試「放回合法的餐點庫檔」。
  async seedMissing(): Promise<Seed> {
    const dir = this.makeDir();
    const { meals, settings } = validSeedBytes();
    writeFile(dir, SETTINGS_FILE, settings);
    return { dir, meals, settings };
  }

  // 以 mainScreen:false 啟動（餐點庫檔不存在），等到「找不到餐點資料」出現
  async openMissing(dir: string, beforeLaunch?: (userDataDir: string) => void): Promise<Launched> {
    const launched = await this.launch({ meals: [], userDataDir: dir, mainScreen: false, beforeLaunch });
    await expect(missingTitle(launched.page)).toBeVisible();
    return launched;
  }

  // 結束時：關 App、刪暫存目錄；回傳第一個清理錯誤
  async cleanup(): Promise<unknown> {
    let firstError: unknown;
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

// ---------- 分頁與新增（沿用 #12–#25） ----------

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

// ---------- 找不到餐點資料畫面、讀取失敗畫面與確認對話框 ----------

function missingTitle(page: Page): Locator {
  return page.getByText(MISSING_TITLE, { exact: true });
}

function readFailTitle(page: Page): Locator {
  return page.getByText(READ_FAIL_TITLE, { exact: true });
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

// 「找不到餐點資料」畫面完整顯示：標題、說明、強調框、位置標籤、位置提示、兩個按鈕；沒有分頁、沒有操作引導、不是讀取失敗畫面
async function expectMissingScreen(page: Page, where: string): Promise<void> {
  await expect(missingTitle(page), `${where}：標題`).toBeVisible();
  await expect(page.getByText(MISSING_BODY, { exact: true }), `${where}：說明`).toBeVisible();
  await expect(page.getByText(REASSURE, { exact: true }), `${where}：沒有清除資料的說明`).toBeVisible();
  await expect(page.getByText(PATH_LABEL, { exact: true }), `${where}：預期的資料檔位置標籤`).toBeVisible();
  await expect(page.getByText(PATH_HINT, { exact: true }), `${where}：放回檔案的提示`).toBeVisible();
  await expect(retryButton(page), `${where}：重試按鈕`).toBeVisible();
  await expect(resetButton(page), `${where}：重新開始按鈕`).toBeVisible();
  await expect(page.getByRole('button', { name: READ_FAIL_RESET, exact: true }), `${where}：沒有舊檔可保留，不顯示「${READ_FAIL_RESET}」`).toHaveCount(0);
  await expect(readFailTitle(page), `${where}：不是讀取失敗畫面`).toHaveCount(0);
  await expect(page.locator('[role="tab"]'), `${where}：頁首沒有時段分頁`).toHaveCount(0);
  await expect(guideSkip(page), `${where}：沒有操作引導`).toHaveCount(0);
}

// 讀取失敗畫面（#25）：只確認標題與按鈕，完整內容由 #25 的測試負責
async function expectReadFailScreen(page: Page, where: string): Promise<void> {
  await expect(readFailTitle(page), `${where}：應改顯示「${READ_FAIL_TITLE}」`).toBeVisible();
  await expect(missingTitle(page), `${where}：不再是「${MISSING_TITLE}」`).toHaveCount(0);
  await expect(retryButton(page), `${where}：重試按鈕`).toBeVisible();
  await expect(page.getByRole('button', { name: READ_FAIL_RESET, exact: true }), `${where}：${READ_FAIL_RESET}按鈕`).toBeVisible();
  await expect(page.locator('[role="tab"]'), `${where}：頁首沒有時段分頁`).toHaveCount(0);
  await expect(guideSkip(page), `${where}：沒有操作引導`).toHaveCount(0);
}

// 進入主畫面（沒有任何錯誤畫面、沒有引導）。popup 用於處理不足彈窗
async function expectMainScreenWithoutGuide(page: Page, where: string): Promise<void> {
  await expect(page.locator('[role="tab"]'), `${where}：進入主畫面（四個時段分頁）`).toHaveCount(4);
  await expect(missingTitle(page), `${where}：「${MISSING_TITLE}」消失`).toHaveCount(0);
  await expect(readFailTitle(page), `${where}：沒有讀取失敗畫面`).toHaveCount(0);
  await dismissAnyPopup(page, 800);
  await expectNoGuide(page, where);
}

// 開啟確認對話框並回傳（含標題確認）
async function openConfirm(page: Page): Promise<Locator> {
  await resetButton(page).click();
  const dialog = confirmDialog(page);
  await expect(dialog).toBeVisible();
  return dialog;
}

// ---------- 畫面文字不得洩漏例外細節 ----------

// 不得出現在畫面裡的內容（錯誤代碼、例外、堆疊、其他路徑）
const LEAK_PATTERNS: readonly { name: string; pattern: RegExp }[] = [
  { name: '錯誤代碼（如 ENOENT、EPERM、EISDIR）', pattern: /\bE[A-Z]{2,}\b/ },
  { name: '例外或錯誤字樣', pattern: /errno|exception|\bError\b|\bstack\b|SyntaxError|Unexpected token|\bJSON\b|position \d+/i },
  { name: '堆疊', pattern: /\bat\s+\S+.*:\d+:\d+|\.(?:js|ts|mjs):\d+/ },
  { name: '檔案路徑', pattern: /[A-Za-z]:[\\/]|\\\\|(?:^|[\s"'「])\/(?:tmp|home|Users|var|private)\b|AppData|node_modules|hunger-meals|\.json\b|\.tmp\b/i },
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

// 把「合法地顯示的路徑」從文字中拿掉（預期的資料檔位置是規格要求要顯示的）
function removeLegitPaths(text: string, userDataDir: string): string {
  let rest = text;
  for (const dir of [realPathOf(userDataDir), userDataDir]) rest = rest.split(dir).join('');
  return rest.split(MEALS_FILE).join('');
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

// 扣掉合法的路徑後，畫面文字不得有錯誤代碼、例外訊息、堆疊或其他路徑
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

// ---------- 寫入類 API（AC-5） ----------

// 直接呼叫 window.hunger.retryMapLog()（契約 §3.3 C3）；方法不存在回傳 'missing'
async function callRetryMapLog(page: Page): Promise<unknown> {
  return page.evaluate(async () => {
    const api = (window as unknown as { hunger?: { retryMapLog?: () => Promise<unknown> } }).hunger;
    if (api === undefined || typeof api.retryMapLog !== 'function') return 'missing';
    return api.retryMapLog();
  });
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

// 契約 §3.3 表中標 W 的全部方法（B1–B7），各用符合契約型別的合法參數（id 符合 §2.2.2 格式；m-0001 是 §9.3 種子的第一筆）。
// 找不到資料狀態與讀取失敗狀態同屬「餐點庫讀取失敗狀態」，一律回傳 { ok: false, error: 'locked' }（§3.1.4「含找不到餐點資料」）；
// 參數不合法時 invalid-input 與 locked 誰優先契約沒寫，所以這裡只用合法參數。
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

// 把 main 的 shell.openExternal 換成記錄器（open 類 API 不會真的開瀏覽器）
async function fakeOpenExternal(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ shell }) => {
    shell.openExternal = async () => undefined;
  });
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

// 預期的資料檔位置（由 main 的 app.getPath('userData') 組出，與畫面顯示的路徑比對）
async function expectedMealsPath(app: ElectronApplication): Promise<string> {
  const userData = await app.evaluate(({ app: electronApp }) => `${electronApp.getPath('userData')}`);
  return path.join(userData, MEALS_FILE);
}

// ======================================================================
// 驗收測試
// ======================================================================

test('引導已完成且餐點庫檔不存在時顯示找不到餐點資料', async () => {
  // AC-1：Given 首次使用引導已完成，但 hunger-meals.json 不存在，When 我開啟 App，Then 出現「找不到餐點資料」錯誤畫面，
  //        顯示「Hunger 預期的資料檔位置」與實際路徑，提供「重試」與「重新開始」，沒有 stack trace 或例外訊息；資料目錄沒有建立任何新檔案（US-07 AC12）
  await runTest(async (ctx) => {
    const seed = await ctx.seedMissing();
    expect(fs.existsSync(mealsPath(seed.dir)), '準備好的目錄不應有餐點庫檔').toBe(false);
    const before = dataSnapshot(seed.dir);
    expect(Object.keys(before), '準備好的目錄只有設定檔').toEqual([SETTINGS_FILE]);

    const { app, page } = await ctx.openMissing(seed.dir);
    await expectMissingScreen(page, '找不到餐點資料');
    await expectNoGuide(page, '找不到餐點資料畫面');

    // 路徑是實際的資料檔位置
    const filePath = await expectedMealsPath(app);
    expect(realPathOf(path.dirname(filePath)), 'HUNGER_TEST_USER_DATA_DIR 應讓 userData 指向測試資料夾（#10 契約）').toBe(realPathOf(seed.dir));
    const text = normalize(await page.locator('body').innerText());
    expect(text.includes(filePath) || text.includes(path.join(realPathOf(seed.dir), MEALS_FILE)), `畫面上應顯示實際的資料檔位置：${filePath}`).toBe(true);

    // 沒有 stack trace、錯誤代碼或例外訊息
    await expectNoLeaks(page.locator('body'), seed.dir, '找不到餐點資料畫面');

    // 資料目錄沒有建立任何新檔案（餐點庫檔、暫存檔、舊檔都沒有），設定檔不變
    await settle(page);
    expect(fs.existsSync(mealsPath(seed.dir)), '沒有建立空白的餐點庫檔').toBe(false);
    expectBytesEqual(readBytes(seed.dir, SETTINGS_FILE), seed.settings, '設定檔內容沒有改變');
    expect(dataSnapshot(seed.dir), '資料檔相關項目沒有新增、修改或刪除').toEqual(before);

    // 關閉 App 後仍然沒有（排除「結束時才寫入」）
    await ctx.stop();
    expect(fs.existsSync(mealsPath(seed.dir)), '關閉 App 後仍沒有餐點庫檔').toBe(false);
    expect(dataSnapshot(seed.dir), '關閉 App 後資料檔相關項目仍沒有變化').toEqual(before);
  });
});

test('找不到資料時重試依放回的檔案決定畫面', async () => {
  // AC-2：Given「找不到餐點資料」畫面，When 我把合法的餐點庫檔放回後按「重試」，Then 正常進入主畫面，餐點完整；
  //        When 放回的是損毀檔，Then 改顯示「讀不到你的餐點資料」畫面，檔案不變；When 檔案仍不存在，Then 停在「找不到餐點資料」畫面（US-07 AC12、SEC-E #2）
  await runTest(async (ctx) => {
    const seed = await ctx.seedMissing();
    const { page } = await ctx.openMissing(seed.dir);

    // 檔案仍不存在：停在「找不到餐點資料」，重試只讀檔、不寫入任何檔案
    const before = dataSnapshot(seed.dir);
    await retryButton(page).click();
    await settle(page, 1200);
    await expectMissingScreen(page, '仍不存在時重試');
    expect(fs.existsSync(mealsPath(seed.dir)), '仍不存在時重試：沒有建立餐點庫檔').toBe(false);
    expect(dataSnapshot(seed.dir), '仍不存在時重試：資料檔相關項目沒有變化').toEqual(before);

    // 放回損毀檔：改顯示「讀不到你的餐點資料」，檔案不變、沒有舊檔、沒有新檔
    writeFile(seed.dir, MEALS_FILE, CORRUPT);
    const withCorrupt = dataSnapshot(seed.dir);
    await retryButton(page).click();
    await expectReadFailScreen(page, '放回損毀檔後重試');
    await settle(page, 800);
    expectBytesEqual(readBytes(seed.dir, MEALS_FILE), CORRUPT, '放回損毀檔後重試：檔案內容逐位元組不變');
    expect(entriesMatching(seed.dir, ANY_BACKUP_RE), '放回損毀檔後重試：沒有改名保留舊檔').toEqual([]);
    expect(dataSnapshot(seed.dir), '放回損毀檔後重試：資料檔相關項目沒有變化').toEqual(withCorrupt);

    // 放回合法檔（另一次開啟：移走損毀檔、回到「找不到餐點資料」，再放回合法的餐點庫檔）
    await ctx.stop();
    fs.rmSync(mealsPath(seed.dir), { force: true });
    const second = await ctx.openMissing(seed.dir);
    writeFile(seed.dir, MEALS_FILE, seed.meals);
    await retryButton(second.page).click();
    await expectMainScreenWithoutGuide(second.page, '放回合法檔後重試');
    await selectTab(second.page, '午餐');
    await expectLunchMealsIntact(second.page, '放回合法檔後重試');
    await settle(second.page, 800);
    expectBytesEqual(readBytes(seed.dir, MEALS_FILE), seed.meals, '放回合法檔後重試：餐點庫檔內容沒有被重寫');
    expect(entriesMatching(seed.dir, ANY_BACKUP_RE), '放回合法檔後重試：沒有舊檔').toEqual([]);
  });
});

test('找不到資料時重新開始不改名且不顯示引導', async () => {
  // AC-3：Given「找不到餐點資料」畫面，When 我按「重新開始」，Then 出現確認對話框「建立新的空白餐點庫？」且沒有舊檔改名資訊；
  //        When 我取消，Then 回到原畫面、什麼都沒變；When 我確認，Then App 以新的空白餐點庫開啟、不顯示操作引導，
  //        資料夾中沒有新增任何 hunger-meals.corrupt-* 檔案，hunger-settings.json 仍記為已完成（US-07 AC12）
  await runTest(async (ctx) => {
    const seed = await ctx.seedMissing();
    const { page } = await ctx.openMissing(seed.dir);
    const before = dataSnapshot(seed.dir);

    // 先出現確認對話框；只有兩步說明，沒有舊檔改名資訊
    const dialog = await openConfirm(page);
    await expect(dialog.getByText(CONFIRM_TITLE, { exact: true })).toBeVisible();
    for (const step of CONFIRM_STEPS) await expect(dialog.getByText(step, { exact: true }), `對話框說明：${step}`).toBeVisible();
    await expect(dialogCancel(dialog), '取消按鈕').toBeVisible();
    await expect(dialogConfirm(dialog), '確認按鈕').toBeVisible();
    const dialogText = normalize(await dialog.innerText());
    expect(dialogText, '對話框沒有舊檔改名資訊（舊檔會改名為、舊檔檔名、corrupt）').not.toMatch(/舊檔|改名為|corrupt|hunger-meals/i);
    expect(dataSnapshot(seed.dir), '對話框顯示期間資料目錄沒變').toEqual(before);

    // 取消：回到「找不到餐點資料」，什麼都沒變
    await dialogCancel(dialog).click();
    await expect(dialog).toBeHidden();
    await expectMissingScreen(page, '取消後');
    await settle(page, 500);
    expect(dataSnapshot(seed.dir), '取消後資料目錄完全沒變').toEqual(before);
    expect(fs.existsSync(mealsPath(seed.dir)), '取消後沒有餐點庫檔').toBe(false);

    // 確認：以新的空白餐點庫開啟，不顯示操作引導
    const again = await openConfirm(page);
    await dialogConfirm(again).click();
    await expect(page.locator('[role="tab"]'), '確認後進入主畫面').toHaveCount(4);
    await expect(missingTitle(page), '「找不到餐點資料」消失').toHaveCount(0);
    await dismissAnyPopup(page, 800);
    await expectNoGuide(page, '重新開始後');
    for (const label of LABELS) {
      await selectTab(page, label);
      await expect(page.getByText(/還差 3 個/).first(), `${label}：新的空白餐點庫，還差 3 個`).toBeVisible();
    }

    // 新的空白餐點庫檔已建立：合法 JSON，不是原本三個餐點的內容；沒有任何 corrupt 舊檔（沒有改名）
    await expect.poll(() => readBytes(seed.dir, MEALS_FILE) !== null, { message: '應建立新的 hunger-meals.json' }).toBe(true);
    const fresh = readBytes(seed.dir, MEALS_FILE) ?? Buffer.alloc(0);
    expect(() => JSON.parse(fresh.toString('utf8')), '新餐點庫是合法 JSON').not.toThrow();
    expect(fresh.toString('hex'), '新餐點庫是空白的（不是原本三個餐點的內容）').not.toBe(seed.meals.toString('hex'));
    expect(entriesMatching(seed.dir, ANY_BACKUP_RE), '資料夾中沒有任何 hunger-meals.corrupt-* 檔案').toEqual([]);

    // hunger-settings.json 仍記為已完成：檔案仍在、位元組與重新開始前完全相同（契約 §2.3.3：不寫設定檔）；重開 App 不顯示引導、不再顯示「找不到餐點資料」
    const settings = readBytes(seed.dir, SETTINGS_FILE);
    expect(settings, 'hunger-settings.json 仍存在').not.toBeNull();
    expectBytesEqual(settings, seed.settings, '重新開始後 hunger-settings.json 位元組不變（維持已完成）');
    await ctx.stop();
    const relaunched = await ctx.launch({ meals: [], userDataDir: seed.dir, mainScreen: false });
    await expectMainScreenWithoutGuide(relaunched.page, '重新開始後重開 App');
    expectBytesEqual(readBytes(seed.dir, MEALS_FILE), fresh, '重開 App 後空白餐點庫檔沒有被改寫');
    expectBytesEqual(readBytes(seed.dir, SETTINGS_FILE), seed.settings, '重開 App 後 hunger-settings.json 位元組仍不變');
    expect(entriesMatching(seed.dir, ANY_BACKUP_RE), '重開 App 後仍沒有 corrupt 舊檔').toEqual([]);
  });
});

test('確認重新開始當下檔案已放回時不覆寫', async () => {
  // AC-4：Given「重新開始」的確認對話框已開啟，When 我在按下確認前把合法的餐點庫檔放回原位置，再按「重新開始」，
  //        Then App 不寫入空白餐點庫，放回的檔案內容逐位元組不變，並以該檔的餐點進入主畫面（SEC-D #7）
  await runTest(async (ctx) => {
    const seed = await ctx.seedMissing();
    const { page } = await ctx.openMissing(seed.dir);

    const dialog = await openConfirm(page);
    // 對話框開啟期間，把合法的餐點庫檔放回原位置
    writeFile(seed.dir, MEALS_FILE, seed.meals);
    await dialogConfirm(dialog).click();

    // 以放回的檔案進入主畫面：餐點完整、不顯示引導
    await expectMainScreenWithoutGuide(page, '確認時檔案已放回');
    await selectTab(page, '午餐');
    await expectLunchMealsIntact(page, '確認時檔案已放回');
    await settle(page, 1000);

    // 沒有寫入空白餐點庫：檔案逐位元組不變，沒有舊檔
    expectBytesEqual(readBytes(seed.dir, MEALS_FILE), seed.meals, '放回的檔案內容逐位元組不變');
    expect(entriesMatching(seed.dir, ANY_BACKUP_RE), '沒有 corrupt 舊檔').toEqual([]);

    await ctx.stop();
    expectBytesEqual(readBytes(seed.dir, MEALS_FILE), seed.meals, '關閉 App 後放回的檔案內容仍逐位元組不變');
  });
});

test('找不到資料畫面期間拒絕所有寫入', async () => {
  // AC-5：Given「找不到餐點資料」畫面顯示中，When renderer 呼叫任何寫入餐點庫、引導設定或地圖紀錄的 API，
  //        Then main 一律拒絕，資料目錄沒有新增或修改任何檔案（SEC-C #2）
  await runTest(async (ctx) => {
    const seed = await ctx.seedMissing();
    // 同時放一份損毀的紀錄檔：錯誤畫面期間也不得進行紀錄檔的開啟時處理（#24），不可改名或建立紀錄舊檔
    writeFile(seed.dir, MAP_LOG_FILE, CORRUPT_LOG);
    const before = dataSnapshot(seed.dir);

    const { app, page } = await ctx.openMissing(seed.dir);
    await fakeOpenExternal(app);
    await watchSideEffects(app);
    await settle(page, 800);
    expect(dataSnapshot(seed.dir), '剛開啟找不到資料畫面：紀錄檔沒被處理、沒有新增任何檔案').toEqual(before);

    const called = await callWriteApis(page);
    expect(called, 'window.hunger.addMeal 應存在（沿用 #12 的假設）').toContain('addMeal');
    // 契約 §3.1.4 驗收寫法 (2)（followups Q-30）：列舉呼叫期間沿用 (1) 的記錄器，shell.openExternal 與 clipboard.writeText 都不得被呼叫（不斷言回傳值）
    expect(await readSideEffects(app), '列舉呼叫寫入類方法期間不得呼叫 shell.openExternal、不得寫剪貼簿').toEqual({ open: [], clip: [] });
    // 上面的列舉只看資料目錄有沒有變；locked 語意另外逐一驗證：契約 §3.3 標 W 的全部方法以合法參數呼叫，一律回傳 { ok: false, error: "locked" }（§3.1.4，含找不到餐點資料），
    // 且不呼叫 shell.openExternal、不寫剪貼簿
    expect(
      await callContractWriteApis(page),
      '找不到資料狀態呼叫契約 §3.3 標 W 的每個方法：回傳 { ok: false, error: "locked" }',
    ).toEqual(Object.fromEntries(CONTRACT_WRITE_CALLS.map(({ method }) => [method, { ok: false, error: 'locked' }])));
    expect(await readSideEffects(app), '被拒絕的寫入類方法不得呼叫 shell.openExternal、不得寫剪貼簿').toEqual({ open: [], clip: [] });
    // retryMapLog() 不在上面的列舉內（名稱含 retry，SAFE 排除；retryLoad／resetMeals 在找不到資料狀態是合法動作）：另外直接呼叫（契約 §3.1.4）
    expect(await callRetryMapLog(page), '找不到資料狀態呼叫 retryMapLog()：回傳 { ok: false, error: "locked" }').toEqual({ ok: false, error: 'locked' });
    await settle(page, 1500);

    expect(dataSnapshot(seed.dir), `呼叫 ${called.join('、')} 與 retryMapLog() 後資料目錄沒有新增或修改任何檔案`).toEqual(before);
    expect(fs.existsSync(mealsPath(seed.dir)), '沒有建立餐點庫檔').toBe(false);
    expectBytesEqual(readBytes(seed.dir, SETTINGS_FILE), seed.settings, '設定檔內容不變');
    expectBytesEqual(readBytes(seed.dir, MAP_LOG_FILE), CORRUPT_LOG, '紀錄檔內容不變');
    expect(entriesMatching(seed.dir, MAP_LOG_BACKUP_RE), '沒有建立紀錄舊檔').toEqual([]);
    await expectMissingScreen(page, '寫入被拒絕後');

    await ctx.stop();
    expect(dataSnapshot(seed.dir), '關閉 App 後資料目錄仍沒有變化').toEqual(before);
  });
});

test('讀取成功時呼叫重新開始被拒絕且不建立空白餐點庫', async () => {
  // AC-16：Given 餐點庫讀取成功、停在主畫面，When 經 preload 直接呼叫 resetMeals()，
  //        Then 回傳 { ok: false, error: 'locked' }，不建立空白餐點庫，hunger-meals.json 位元組不變、餐點清單照舊（契約 §3.1.4）
  await runTest(async (ctx) => {
    const { page, userDataDir } = await ctx.launch({ meals: LUNCH.map((name) => ({ name, periods: ['午餐'] })), tab: '午餐' });
    for (const name of LUNCH) {
      await expect(page.getByRole('button', { name: `編輯 ${name}`, exact: true }), `讀取成功的主畫面：「${name}」在清單中`).toBeVisible();
    }
    await expect(missingTitle(page), '讀取成功：不是找不到資料畫面').toHaveCount(0);
    const before = readBytes(userDataDir, MEALS_FILE);
    expect(before, '起點：有效餐點庫檔存在').not.toBeNull();
    const beforeSnapshot = dataSnapshot(userDataDir);

    const reset = await page.evaluate(async () => {
      const api = (window as unknown as { hunger?: { resetMeals?: () => Promise<unknown> } }).hunger;
      if (api === undefined || typeof api.resetMeals !== 'function') return 'missing';
      return api.resetMeals();
    });
    expect(reset, '讀取成功時呼叫 resetMeals()：回傳 { ok: false, error: "locked" }').toEqual({ ok: false, error: 'locked' });
    await settle(page, 1500);

    expectBytesEqual(readBytes(userDataDir, MEALS_FILE), before, 'hunger-meals.json 位元組不變（沒有建立空白餐點庫）');
    expect(dataSnapshot(userDataDir), '資料檔相關項目沒有新增、修改或改名').toEqual(beforeSnapshot);
    for (const name of LUNCH) {
      await expect(page.getByRole('button', { name: `編輯 ${name}`, exact: true }), `呼叫後：「${name}」仍在清單中`).toBeVisible();
    }
    await expect(missingTitle(page), '呼叫後仍不是找不到資料畫面').toHaveCount(0);
  });
});

test('窄版找不到資料畫面與確認對話框完整顯示', async () => {
  // AC-6：Given 視窗外框為 480×600，When 依序顯示「找不到餐點資料」畫面與其確認對話框，Then 標題、說明、路徑與按鈕都看得到也按得到，
  //        錯誤頁的按鈕整列堆疊（主要在上），頁面只出現垂直捲軸（設計稿 58、59、US-08 AC7）
  await runTest(async (ctx) => {
    const seed = await ctx.seedMissing();
    const { app, page } = await ctx.openMissing(seed.dir);
    const view = await shrinkToNarrow(app, page);
    const filePath = await expectedMealsPath(app);

    // 找不到餐點資料畫面：每個重要元素都在視窗左右邊界內、看得到、按得到
    await expectWithinWidth(missingTitle(page), view, '標題');
    await expectWithinWidth(page.getByText(MISSING_BODY, { exact: true }), view, '說明');
    await expectWithinWidth(page.getByText(REASSURE, { exact: true }), view, '沒有清除資料的說明');
    await expectWithinWidth(page.getByText(PATH_LABEL, { exact: true }), view, '預期的資料檔位置標籤');
    await expectWithinWidth(page.getByText(filePath).first(), view, '資料檔路徑');
    await expectWithinWidth(page.getByText(PATH_HINT, { exact: true }), view, '放回檔案的提示');
    await expectWithinWidth(retryButton(page), view, '重試按鈕');
    await expectWithinWidth(resetButton(page), view, '重新開始按鈕');
    await expectClickable(retryButton(page), '重試按鈕');
    await expectClickable(resetButton(page), '重新開始按鈕');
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
    for (const [name, locator] of [
      ['取消', dialogCancel(dialog)],
      ['重新開始', dialogConfirm(dialog)],
      ['✕ 關閉', dialogClose(dialog)],
    ] as const) {
      await expectWithinWidth(locator, view, `對話框「${name}」`);
      await expectClickable(locator, `對話框「${name}」`);
    }
    // 對話框的兩個按鈕在窄版仍同一列（共用窄版規則，設計稿 59）
    const cancelBox = await dialogCancel(dialog).boundingBox();
    const okBox = await dialogConfirm(dialog).boundingBox();
    if (cancelBox !== null && okBox !== null) {
      expect(Math.abs(cancelBox.y - okBox.y), '對話框的「取消」與確認按鈕維持同一列').toBeLessThanOrEqual(2);
    } else {
      throw new Error('對話框按鈕應有版面');
    }
    await expectNarrowDialog(dialog, view, '確認對話框（按鈕檢查後）');
    await dialogCancel(dialog).click();
    await expect(dialog).toBeHidden();
  });
});

// ======================================================================
// 額外測試
// ======================================================================

// 額外
test('找不到資料畫面與確認對話框文案符合設計稿', async () => {
  // 規則「畫面」「重新開始」逐字文案（設計稿 37、38）：標題、說明、強調框、位置標籤與提示、兩個按鈕；
  // 確認對話框標題、兩步說明、兩個按鈕、右上 ✕；對話框不顯示資料夾的舊檔資訊
  await runTest(async (ctx) => {
    const seed = await ctx.seedMissing();
    const { page } = await ctx.openMissing(seed.dir);

    await expectMissingScreen(page, '找不到餐點資料畫面');

    const dialog = await openConfirm(page);
    await expect(dialog.getByText(CONFIRM_TITLE, { exact: true }), '對話框標題').toBeVisible();
    for (const step of CONFIRM_STEPS) await expect(dialog.getByText(step, { exact: true }), `對話框說明：${step}`).toBeVisible();
    await expect(dialogCancel(dialog), '取消按鈕').toBeVisible();
    await expect(dialogConfirm(dialog), '確認按鈕（沒有舊檔可保留，所以不寫「保留舊檔並」）').toBeVisible();
    await expect(dialog.getByRole('button', { name: '保留舊檔並重新開始', exact: true }), '沒有「保留舊檔並重新開始」按鈕').toHaveCount(0);
    await expect(dialogClose(dialog), '右上 ✕').toBeVisible();
  });
});

// 額外
test('找不到資料畫面預設焦點在重試，確認對話框預設焦點在取消', async () => {
  // 規則「畫面」：「重試」為主要按鈕、預設焦點；「重新開始」確認對話框「取消」為預設焦點（破壞性動作不是預設）
  await runTest(async (ctx) => {
    const seed = await ctx.seedMissing();
    const { page } = await ctx.openMissing(seed.dir);

    await expect(retryButton(page), '找不到餐點資料畫面的預設焦點是「重試」').toBeFocused();
    const dialog = await openConfirm(page);
    await expect(dialogCancel(dialog), '確認對話框的預設焦點是「取消」').toBeFocused();
    await expect(dialogConfirm(dialog), '確認對話框的「重新開始」不是預設焦點').not.toBeFocused();
  });
});

// 額外
test('找不到資料的確認對話框按 Esc 或 ✕ 等同取消', async () => {
  // 規則「取消」：回到本畫面，什麼都沒變。Esc 與右上 ✕ 沿用 03 對話框共用規則（取消按鈕本身已在 AC-3 測）
  await runTest(async (ctx) => {
    const seed = await ctx.seedMissing();
    const { page } = await ctx.openMissing(seed.dir);
    const before = dataSnapshot(seed.dir);

    const viaEsc = await openConfirm(page);
    await page.keyboard.press('Escape');
    await expect(viaEsc, 'Esc 關閉確認對話框').toBeHidden();
    await expectMissingScreen(page, 'Esc 之後');
    expect(dataSnapshot(seed.dir), 'Esc 之後資料目錄沒變').toEqual(before);

    const viaClose = await openConfirm(page);
    await dialogClose(viaClose).click();
    await expect(viaClose, '✕ 關閉確認對話框').toBeHidden();
    await expectMissingScreen(page, '✕ 之後');
    await settle(page, 500);
    expect(dataSnapshot(seed.dir), '✕ 之後資料目錄沒變').toEqual(before);
    expect(fs.existsSync(mealsPath(seed.dir)), '沒有建立餐點庫檔').toBe(false);
  });
});

// 額外
test('找不到資料畫面不顯示例外細節', async () => {
  // 規則「沿用 15a 共用規則」：不顯示例外細節（ENOENT、errno、堆疊）；路徑只有預期的資料檔位置，沒有其他路徑
  await runTest(async (ctx) => {
    const seed = await ctx.seedMissing();
    const { page } = await ctx.openMissing(seed.dir);

    await expectNoLeaks(page.locator('body'), seed.dir, '找不到餐點資料畫面');
    await retryButton(page).click();
    await settle(page, 800);
    await expectMissingScreen(page, '重試仍不存在');
    await expectNoLeaks(page.locator('body'), seed.dir, '重試仍不存在後的畫面');
    const dialog = await openConfirm(page);
    await expectNoLeaks(dialog, seed.dir, '確認對話框');
  });
});

// 額外
test('找不到資料的資料檔路徑以純文字顯示並任意斷行', async () => {
  // 規則「沿用 15a 共用規則」：路徑用 textContent 顯示，斷行只靠 CSS overflow-wrap: anywhere，不可插入 HTML（SEC-E #1）。
  // 路徑 = path.join(app.getPath('userData'), 'hunger-meals.json')（由 main 組出，不取 error.path）
  await runTest(async (ctx) => {
    const seed = await ctx.seedMissing();
    const { app, page } = await ctx.openMissing(seed.dir);
    const filePath = await expectedMealsPath(app);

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
      };
    }, filePath);
    expect(info, `畫面上應有一個元素的文字剛好是預期的資料檔位置 ${filePath}`).not.toBeNull();
    expect(info?.childElements, '路徑元素內沒有子元素（純文字，沒有插入 HTML）').toBe(0);
    expect(info?.overflowWrap, '路徑斷行靠 overflow-wrap: anywhere').toBe('anywhere');
  });
});

// 額外
test('確認重新開始當下放回的是損毀檔時改顯示讀取失敗畫面', async () => {
  // 規則「重新開始」：檔案已被放回 → 不寫入空餐點庫，改為重讀；驗證失敗改顯示讀取失敗畫面（SEC-D #7）。檔案內容不變、不改名
  await runTest(async (ctx) => {
    const seed = await ctx.seedMissing();
    const { page } = await ctx.openMissing(seed.dir);

    const dialog = await openConfirm(page);
    writeFile(seed.dir, MEALS_FILE, CORRUPT);
    const before = dataSnapshot(seed.dir);
    await dialogConfirm(dialog).click();

    await expectReadFailScreen(page, '確認時放回損毀檔');
    await expectNoGuide(page, '確認時放回損毀檔');
    expectBytesEqual(readBytes(seed.dir, MEALS_FILE), CORRUPT, '放回的損毀檔內容逐位元組不變（沒有被空白餐點庫覆寫）');
    expect(entriesMatching(seed.dir, ANY_BACKUP_RE), '沒有改名保留（那是 #25 的「保留舊檔後重新開始」）').toEqual([]);
    expect(dataSnapshot(seed.dir), '資料檔相關項目沒有變化').toEqual(before);
  });
});

// 額外
test('確認重新開始當下讀檔錯誤不是 ENOENT 時改顯示讀取失敗畫面且不寫入', async () => {
  // 規則「重新開始」：其他讀檔錯誤 → 改顯示讀取失敗畫面，不寫入（Spec 解讀，docs/specs/issues/README.md §7 S4）。
  // 做法：對話框開啟期間，在 hunger-meals.json 的位置建立一個資料夾（讀它得到 EISDIR 而不是 ENOENT）
  await runTest(async (ctx) => {
    const seed = await ctx.seedMissing();
    const { page } = await ctx.openMissing(seed.dir);

    const dialog = await openConfirm(page);
    const target = mealsPath(seed.dir);
    fs.mkdirSync(target);
    const keep = Buffer.from('資料夾裡原有的檔案：不可被改動', 'utf8');
    fs.writeFileSync(path.join(target, 'keep.txt'), keep);
    const before = dataSnapshot(seed.dir);
    await dialogConfirm(dialog).click();

    await expectReadFailScreen(page, '確認時位置變成資料夾');
    await expectNoGuide(page, '確認時位置變成資料夾');
    await settle(page, 800);
    expect(fs.statSync(target).isDirectory(), 'hunger-meals.json 仍是資料夾').toBe(true);
    expect(fs.readdirSync(target), '資料夾的內容沒有增減').toEqual(['keep.txt']);
    expectBytesEqual(fs.readFileSync(path.join(target, 'keep.txt')), keep, '資料夾內檔案內容沒有改變');
    expect(entriesMatching(seed.dir, ANY_BACKUP_RE), '沒有舊檔').toEqual([]);
    expect(dataSnapshot(seed.dir), '資料檔相關項目沒有變化（沒有建立空白餐點庫）').toEqual(before);
  });
});

// 額外
test('找不到資料時重新開始不影響地圖開啟紀錄', async () => {
  // 規則「重新開始」：地圖開啟紀錄不受影響（Amber 2026-12-21 同意，裁決 Q10）
  await runTest(async (ctx) => {
    const seed = await ctx.seedMissing();
    writeFile(seed.dir, MAP_LOG_FILE, VALID_LOG);
    const { page } = await ctx.openMissing(seed.dir);

    const dialog = await openConfirm(page);
    await dialogConfirm(dialog).click();
    await expectMainScreenWithoutGuide(page, '重新開始');
    await settle(page, 800);

    expectBytesEqual(readBytes(seed.dir, MAP_LOG_FILE), VALID_LOG, '地圖開啟紀錄檔內容不變');
    expect(entriesMatching(seed.dir, MAP_LOG_BACKUP_RE), '沒有建立紀錄舊檔').toEqual([]);
    expect(entriesMatching(seed.dir, ANY_BACKUP_RE), '沒有任何 corrupt 檔案').toEqual([]);
  });
});

// 額外
test('找不到資料時重試遇到放回的檔案內容不符格式也改顯示讀取失敗畫面', async () => {
  // 規則「重試」：檔案已放回但驗證失敗 → 改顯示 15a 的讀取失敗畫面，不可覆寫。
  // AC-2 以非 JSON 檔測；此處放回「合法 JSON 但結構不符」的檔案
  await runTest(async (ctx) => {
    const seed = await ctx.seedMissing();
    const { page } = await ctx.openMissing(seed.dir);

    writeFile(seed.dir, MEALS_FILE, WRONG_SCHEMA);
    const before = dataSnapshot(seed.dir);
    await retryButton(page).click();
    await expectReadFailScreen(page, '放回結構不符的檔案後重試');
    await settle(page, 800);
    expectBytesEqual(readBytes(seed.dir, MEALS_FILE), WRONG_SCHEMA, '檔案內容逐位元組不變（沒有被覆寫）');
    expect(entriesMatching(seed.dir, ANY_BACKUP_RE), '沒有舊檔').toEqual([]);
    expect(dataSnapshot(seed.dir), '資料檔相關項目沒有變化').toEqual(before);
  });
});
