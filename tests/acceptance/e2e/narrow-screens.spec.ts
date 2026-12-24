// QA 驗收測試：Issue #28 AC-2（所有畫面在最小尺寸都有窄版）
// 依據：Issue #28「規則或規格」「錯誤與邊界情境」「驗收條件」「驗收測試」；設計 docs/design/README.md §8.3；
//       設計稿 40–45、50–55、60；US-05 AC15、US-08 AC6／AC7。
//
// 與前面各張的關係（避免重複）：
//   #12 AC-19（新增表單）、#14 AC-9（不足彈窗）、#16 AC-14（編輯表單）、#17 AC-8（刪除確認）、#19 AC-6、#22 AC-14（開地圖失敗提示）、
//   #25 AC-9（讀取失敗畫面）、#26 AC-6、#27 window.spec.ts（主畫面與視窗尺寸）已分別驗過「各畫面各自在窄版能用」。
//   本測試補的是「同一個完成的 App 在外框 480×600 一路走過 Issue #28 列出的所有畫面」的整合驗收：
//   同一個 session 內依序走主畫面、新增表單、編輯表單、刪除確認、不足彈窗、開地圖失敗提示、首次引導（操作引導重看）、資料讀取失敗畫面，
//   每個畫面都驗「看得到、按得到、只有垂直捲軸」；對話框另驗「寬度不超過內容欄、置中、高度不超過可視高度」。
//   各畫面的細部尺寸規格（例如轉盤直徑、對話框內各列高度）不在本測試重驗，以前面各張為準。
//
// 啟動方式（Amber 裁決）：所有測試只經由 launchWithMeals() 啟動並準備初始狀態（與 #21、#24–#27 同形：meals、tab、userDataDir、beforeLaunch、
//   faults、mainScreen、size）。目前實作＝全新 userData 目錄＋經畫面新增餐點，最後才把視窗縮到 plan.size；
//   日後 Spec 定義「測試啟動契約」後，只需要改 launchWithMeals() 這一個函式。
//   資料讀取失敗畫面：先關閉 App，把 hunger-meals.json 換成損毀的內容，再以 mainScreen:false 用同一個 userData 目錄重開（沿用 #25）。
//
// 視窗尺寸（Issue「規則」：驗收一律量外框）：外框用 BrowserWindow.setSize（以 getSize() 讀回）。
//
// 假設（Issue 未明確定義；見回報的「契約缺口」）：
//  - 沿用 #11–#27 的定位：分頁 [role="tab"]、面板標題「〇〇的餐點」、列＝listitem、「編輯 X」「刪除 X」按鈕、新增／編輯／刪除對話框（name 見各函式）、
//    不足彈窗 name「〇〇還不能轉盤」、「轉盤！／再轉一次」、結果的 Maps 點擊區（aria-label「在 Google Maps 搜尋 X」）、
//    開啟失敗提示＝role="alert" 且文字含「無法開啟瀏覽器搜尋 Google Maps」（按鈕「複製餐點名稱」「關閉」）、
//    讀取失敗畫面標題「讀不到你的餐點資料」（按鈕「重試」「保留舊檔後重新開始」；確認對話框「保留舊檔並重新開始？」，按鈕「取消」「保留舊檔並重新開始」）。
//  - 轉盤元素＝帶有 aria-roledescription="轉盤" 的元素（沿用 #15）。
//  - 「看得到、按得到」＝元素左右緣在視窗內，且 Playwright 的 click({ trial: true })（含捲進畫面、被其他元素蓋住的檢查）通過。
//  - 首次引導畫面以頁首「操作引導」重看取代「全新目錄第一次開啟」，因為同一個 session 內要先走完其他畫面；
//    引導重看選在餐點少於 3 個的時段（晚餐），讓步驟 2 的目標（結果區「新增〇〇餐點」）存在。已有 3 個以上餐點的時段重看時步驟 2 指向哪裡 Issue 沒定義（契約缺口）。
//    窄版引導各步的細節（目標位置、聚光、置中捲動）見 narrow-onboarding.spec.ts。
//  - 對話框寬度上限＝內容欄（W − 32，W 取 innerWidth 或 documentElement.clientWidth 較大者）、置中誤差 ≤ 4px、高度 ≤ 可視高 − 32（誤差 ≤ 2px）。
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { _electron as electron, expect, test } from '@playwright/test';
import type { ElectronApplication, Locator, Page } from '@playwright/test';

interface Launched {
  app: ElectronApplication;
  page: Page;
  userDataDir: string;
}

const LABELS = ['早餐', '午餐', '晚餐', '宵夜'] as const;
type Label = (typeof LABELS)[number];

const SKIP = '略過引導';
const PREV = '上一步';
const NEXT = '下一步';
const START = '開始新增餐點';

const LUNCH = ['牛肉麵', '滷肉飯', '排骨飯'] as const;

const MEALS_FILE = 'hunger-meals.json';
const CORRUPT = Buffer.from('{ "meals": [ 這不是完整的 JSON', 'utf8');

const FAIL_TITLE = '無法開啟瀏覽器搜尋 Google Maps';
const COPY = '複製餐點名稱';
const CLOSE = '關閉';
const READ_FAIL_TITLE = '讀不到你的餐點資料';

interface Size {
  width: number;
  height: number;
}
const WIDE: Size = { width: 1280, height: 800 };

// 視窗尺寸：'outer'＝外框（含標題列，setSize／getSize）；'content'＝內容區（setContentSize／innerWidth×innerHeight）
interface WindowSize extends Size {
  kind: 'outer' | 'content';
}
const MIN_OUTER: WindowSize = { kind: 'outer', width: 480, height: 600 };

interface MealSeed {
  name: string;
  periods: readonly Label[];
}

// 每個餐點只勾同一個時段
function only(label: Label, names: readonly string[]): MealSeed[] {
  return names.map((name) => ({ name, periods: [label] }));
}

// ---------- 啟動與準備初始狀態（唯一入口） ----------

interface LaunchPlan {
  // 依建立順序排列的餐點
  meals: readonly MealSeed[];
  // 啟動完成後停在哪個時段；預設為第一個餐點的第一個時段（沒有餐點、也沒指定時不切換）
  tab?: Label;
  // 沿用既有的 userData 目錄；不指定就建立全新的暫存目錄
  userDataDir?: string;
  // 啟動 App 之前在 userData 目錄放好檔案（例如損毀的餐點庫）
  beforeLaunch?: (userDataDir: string) => void;
  // 故障注入（HUNGER_TEST_FAULTS 的值，逗號串接）；本檔沒有用到，保留與 #24–#27 同形
  faults?: readonly string[];
  // false：不等待主畫面（餐點庫讀不到時沒有分頁），只等視窗載入完成；預設 true
  mainScreen?: boolean;
  // 準備完餐點後把視窗調成這個尺寸；不指定就維持寬版內容區 1280×800
  size?: WindowSize;
}

// 啟動 App 並準備初始狀態（與 #16–#27 的 launchWithMeals 同形）。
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
  const launched: Launched = { app, page: await app.firstWindow(), userDataDir };
  try {
    const { page } = launched;
    await page.waitForLoadState('load');
    // 一般動畫為預設（需要立即結果的測試再切成減少動畫）
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    if (plan.mainScreen === false) {
      if (plan.size !== undefined) await applySize(app, page, plan.size);
      return launched;
    }
    // 引導顯示時背景可能 inert／aria-hidden，所以用 CSS 選擇器數分頁
    await expect(page.locator('[role="tab"]')).toHaveCount(4);
    await applySize(app, page, { kind: 'content', ...WIDE });

    // #21：首次引導若出現就略過；之後才可能出現 #14 的不足彈窗（資料載入需要一點時間，所以多等一下）。
    const skipped = await skipOnboardingIfShown(page, 1500);
    await dismissAnyPopup(page, skipped ? 300 : 600);

    // 在開啟時的時段直接新增（表單的時段勾選由 addMealHere 明確設定，不依賴預勾的時段）
    for (const meal of plan.meals) await addMealHere(page, meal.name, meal.periods);

    const target = plan.tab ?? plan.meals[0]?.periods[0];
    if (target !== undefined) await selectTab(page, target);
    if (plan.size !== undefined) await applySize(app, page, plan.size);
  } catch (error) {
    await closeApp(launched);
    throw error;
  }
  return launched;
}

// 關閉 App 並刪除暫存目錄。清理失敗時「回傳」錯誤而不是拋出（理由同 skeleton.spec.ts：finally 中拋出會蓋掉 try 區塊內原本的斷言錯誤）。
async function closeApp({ app, userDataDir }: Launched): Promise<unknown> {
  await app.close().catch(() => undefined);
  return removeDir(userDataDir);
}

function removeDir(dir: string): unknown {
  try {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    return undefined;
  } catch (error) {
    console.warn(`清理暫存目錄失敗：${dir}`, error);
    return error;
  }
}

// ---------- 視窗尺寸 ----------

function outerSizeOf(app: ElectronApplication): Promise<number[]> {
  return app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getSize());
}

// 等版面重排完成（兩個 animation frame ＋ 一小段時間）
async function settleLayout(page: Page): Promise<void> {
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  await page.waitForTimeout(200);
}

// 把視窗調成指定尺寸並等到讀回值相符、版面重排完成
async function applySize(app: ElectronApplication, page: Page, size: WindowSize): Promise<void> {
  if (size.kind === 'outer') {
    await app.evaluate(({ BrowserWindow }, s) => {
      BrowserWindow.getAllWindows()[0].setSize(s.width, s.height);
    }, size);
    await expect.poll(() => outerSizeOf(app), { message: `外框尺寸應為 ${size.width}×${size.height}` }).toEqual([size.width, size.height]);
  } else {
    await app.evaluate(({ BrowserWindow }, s) => {
      BrowserWindow.getAllWindows()[0].setContentSize(s.width, s.height);
    }, size);
    await expect
      .poll(() => page.evaluate(() => [window.innerWidth, window.innerHeight]), { message: `內容區尺寸應為 ${size.width}×${size.height}` })
      .toEqual([size.width, size.height]);
  }
  await settleLayout(page);
}

// ---------- 每個測試的資源管理 ----------

class Ctx {
  private apps: Launched[] = [];
  private dirs: string[] = [];

  makeDir(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hunger-e2e-'));
    this.dirs.push(dir);
    return dir;
  }

  // 經由 launchWithMeals 啟動
  async launch(plan: LaunchPlan): Promise<Launched> {
    const dir = plan.userDataDir ?? this.makeDir();
    const launched = await launchWithMeals({ ...plan, userDataDir: dir });
    this.apps.push(launched);
    return launched;
  }

  // 結束時：關 App、刪暫存目錄；回傳第一個清理錯誤
  async cleanup(): Promise<unknown> {
    let firstError: unknown;
    for (const launched of this.apps) await launched.app.close().catch(() => undefined);
    this.apps = [];
    for (const dir of this.dirs) firstError ??= removeDir(dir);
    return firstError;
  }
}

// 每個測試共用的外框：無論成功失敗都清理；清理錯誤不蓋掉測試本身的錯誤
async function runTest(body: (ctx: Ctx) => Promise<void>): Promise<void> {
  test.setTimeout(300_000);
  const ctx = new Ctx();
  let cleanupError: unknown;
  try {
    await body(ctx);
  } finally {
    cleanupError = await ctx.cleanup();
  }
  if (cleanupError) throw cleanupError;
}

// ---------- 首次引導（#21） ----------

function guideSkip(page: Page): Locator {
  return page.getByRole('button', { name: SKIP, exact: true });
}

function stepPill(page: Page): Locator {
  return page.getByText(/^\s*[123]\s*[／/]\s*3\s*$/);
}

// 說明卡＝同時包含「略過引導」按鈕與步驟膠囊的最內層元素（文件順序中最後一個符合者）
function guideCard(page: Page): Locator {
  return page.locator('*').filter({ has: guideSkip(page) }).filter({ has: stepPill(page) }).last();
}

async function guideStep(page: Page): Promise<number | null> {
  const pill = stepPill(page);
  if ((await pill.count()) === 0) return null;
  const match = /([123])/.exec((await pill.first().textContent()) ?? '');
  return match === null ? null : Number(match[1]);
}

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

function guideButton(page: Page): Locator {
  return page.getByRole('button', { name: '操作引導', exact: true });
}

// ---------- 不足彈窗（#14 的「還不能轉盤」與 #20 的「只剩 K 個餐點」） ----------

const ANY_POPUP = /(早餐|午餐|晚餐|宵夜)(還不能轉盤|只剩 \d 個餐點)/;

// 若出現就按「稍後再說」；沒出現就直接回傳。timeoutMs 內都沒出現視為沒有。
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

// ---------- 分頁、新增、編輯、刪除（沿用 #11–#19） ----------

function tabOf(page: Page, label: Label): Locator {
  return page.locator('[role="tab"]').filter({ hasText: label });
}

async function selectTab(page: Page, label: Label): Promise<void> {
  await tabOf(page, label).click();
  await dismissAnyPopup(page);
  await expect(page.getByText(`${label}的餐點`, { exact: true })).toBeVisible();
}

function addDialogOf(page: Page): Locator {
  return page.getByRole('dialog', { name: '新增餐點' });
}

function nameInput(dialog: Locator): Locator {
  return dialog.getByRole('textbox', { name: '餐點名稱' });
}

function periodBox(dialog: Locator, label: Label): Locator {
  return dialog.getByRole('checkbox', { name: new RegExp(`^${label}(\\s*新加)?$`) });
}

function openAddButton(page: Page): Locator {
  return page.getByRole('button', { name: '新增餐點', exact: true });
}

async function addMealHere(page: Page, name: string, periods: readonly Label[]): Promise<void> {
  await openAddButton(page).click();
  const dialog = addDialogOf(page);
  await expect(dialog).toBeVisible();
  await nameInput(dialog).fill(name);
  for (const label of LABELS) await periodBox(dialog, label).setChecked(periods.includes(label));
  const add = dialog.getByRole('button', { name: /^[＋+]?\s*新增$/ });
  await expect(add).toBeEnabled();
  await add.click();
  await expect(dialog).toBeHidden();
}

function dialogButton(dialog: Locator, name: string): Locator {
  return dialog.getByRole('button', { name, exact: true });
}

// ---------- 轉盤與結果（沿用 #13、#22） ----------

interface MealResult {
  label: string;
  name: string;
}

async function readHeard(page: Page): Promise<MealResult | null> {
  const texts = await page
    .locator('[aria-live="polite"]')
    .evaluateAll((elements) => elements.map((element) => (element.textContent ?? '').trim()));
  for (const text of texts) {
    const match = /^(早餐|午餐|晚餐|宵夜)就吃\s*[：:]?\s*(.+)$/s.exec(text);
    if (match !== null) return { label: match[1], name: match[2].trim() };
  }
  return null;
}

// 用減少動畫轉一次：結果在按下後立即出現。回傳轉出的結果。
async function spinOnce(page: Page): Promise<MealResult> {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const button = page.getByRole('button', { name: /^(轉盤！|再轉一次)$/ });
  await expect(button).toBeEnabled();
  await button.click();
  await expect.poll(() => readHeard(page), { timeout: 2000, message: '應出現結果「〇〇就吃：名稱」' }).not.toBeNull();
  const heard = await readHeard(page);
  if (heard === null) throw new Error('unreachable');
  return heard;
}

function mapsButton(page: Page, name: string): Locator {
  return page.getByRole('button', { name: `在 Google Maps 搜尋 ${name}`, exact: true });
}

// 以 shell.openExternal 的記錄器取代真正開瀏覽器，並讓它回報失敗（在 main process；沿用 #22）
async function fakeOpenExternalFail(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ shell }) => {
    const g = globalThis as unknown as { __qaMaps?: { calls: string[] } };
    const state = { calls: g.__qaMaps?.calls ?? [] };
    g.__qaMaps = state;
    shell.openExternal = async (url: string) => {
      state.calls.push(String(url));
      throw new Error('QA：模擬無法開啟瀏覽器');
    };
  });
}

function failAlert(page: Page): Locator {
  return page.locator('[role="alert"]').filter({ hasText: FAIL_TITLE });
}

// ---------- 讀取失敗畫面（沿用 #25） ----------

function errorTitle(page: Page): Locator {
  return page.getByText(READ_FAIL_TITLE, { exact: true });
}

// ---------- 版面量測（CSS 像素；一律用 getBoundingClientRect） ----------

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Viewport {
  width: number;
  height: number;
  clientWidth: number;
}

function viewportOf(page: Page): Promise<Viewport> {
  return page.evaluate(() => ({
    width: window.innerWidth,
    height: window.innerHeight,
    clientWidth: document.documentElement.clientWidth,
  }));
}

function rectOf(locator: Locator): Promise<Rect> {
  return locator.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  });
}

function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

// 頁面沒有水平溢出（只允許垂直捲動）
async function expectNoHorizontalOverflow(page: Page, where: string): Promise<void> {
  const metrics = await page.evaluate(() => ({
    htmlScroll: document.documentElement.scrollWidth,
    htmlClient: document.documentElement.clientWidth,
    bodyScroll: document.body.scrollWidth,
  }));
  expect(metrics.htmlScroll, `${where}：頁面不得有水平捲軸`).toBeLessThanOrEqual(metrics.htmlClient + 1);
  expect(metrics.bodyScroll, `${where}：body 不得有水平溢出`).toBeLessThanOrEqual(metrics.htmlClient + 1);
}

// 看得到也按得到：左右緣在視窗內、可見，且 trial click（含捲進畫面、未被其他元素蓋住）通過。可點的元素 locator 必須只對到一個。
async function expectReachable(page: Page, items: readonly (readonly [string, Locator])[], where: string): Promise<void> {
  for (const [what, locator] of items) {
    await expect(locator, `${where}：${what}應剛好有一個`).toHaveCount(1);
    await expect(locator, `${where}：${what}應可見`).toBeVisible();
    await locator.scrollIntoViewIfNeeded();
    const vp = await viewportOf(page);
    const rect = await rectOf(locator);
    expect(rect.x, `${where}：${what}左緣不超出視窗`).toBeGreaterThanOrEqual(-0.5);
    expect(rect.x + rect.width, `${where}：${what}右緣不超出視窗（${JSON.stringify(rect)}、視窗寬 ${vp.width}）`).toBeLessThanOrEqual(vp.width + 0.5);
    await locator.click({ trial: true });
  }
}

// 窄版對話框：寬度不超過內容欄（W − 32）、置中、高度不超過可視高 − 32
async function expectNarrowDialog(page: Page, dialog: Locator, where: string): Promise<void> {
  await expect(dialog, `${where}：對話框應可見`).toBeVisible();
  const vp = await viewportOf(page);
  const rect = await rectOf(dialog);
  const column = Math.max(vp.width, vp.clientWidth) - 32;
  expect(rect.width, `${where}：對話框寬 ${rect.width} 不得超過內容欄 ${column}`).toBeLessThanOrEqual(column + 2);
  expect(rect.x, `${where}：對話框左緣不超出視窗`).toBeGreaterThanOrEqual(-0.5);
  expect(rect.x + rect.width, `${where}：對話框右緣不超出視窗`).toBeLessThanOrEqual(vp.width + 0.5);
  expect(Math.abs(rect.x + rect.width / 2 - vp.width / 2), `${where}：對話框應水平置中（${JSON.stringify(rect)}、視窗寬 ${vp.width}）`).toBeLessThanOrEqual(4);
  expect(rect.height, `${where}：對話框高 ${rect.height} 不得超過可視高 ${vp.height} − 32`).toBeLessThanOrEqual(vp.height - 32 + 2);
  await expectNoHorizontalOverflow(page, where);
}

// 說明卡寬度＝內容欄寬 min(W − 32, 640)（W 取 innerWidth 或 clientWidth 其一，誤差 ≤ 2px）
function expectColumnWidth(card: Rect, vp: Viewport, where: string): void {
  const candidates = [Math.min(vp.width - 32, 640), Math.min(vp.clientWidth - 32, 640)];
  const nearest = candidates.reduce((best, c) => (Math.abs(c - card.width) < Math.abs(best - card.width) ? c : best), candidates[0]);
  expect(Math.abs(card.width - nearest), `${where}：說明卡寬應為內容欄寬 ${candidates.join(' 或 ')}，實際 ${card.width}`).toBeLessThanOrEqual(2);
}

// ---------- 測試 ----------

test('最小尺寸下所有畫面都有窄版', async () => {
  // AC-2：Given 視窗外框為 480×600，When 我依序開啟主畫面、新增表單、編輯表單、刪除確認、不足彈窗、開地圖失敗提示、首次引導、資料讀取失敗畫面，
  //        Then 每個畫面都看得到也按得到，頁面只出現垂直捲軸，沒有水平捲軸（US-05 AC15、US-08 AC6／AC7、設計稿 40–45、50–55、60）
  await runTest(async (ctx) => {
    const dir = ctx.makeDir();
    const { app, page } = await ctx.launch({ meals: only('午餐', LUNCH), tab: '午餐', userDataDir: dir, size: MIN_OUTER });
    expect(await outerSizeOf(app), '視窗外框應為 480×600').toEqual([MIN_OUTER.width, MIN_OUTER.height]);
    const vp0 = await viewportOf(page);
    expect(vp0.width, '窄版內容寬應小於 960').toBeLessThan(960);
    await fakeOpenExternalFail(app);

    // 1. 主畫面：四個時段分頁、轉盤、「轉盤！」、新增餐點、清單列的編輯與刪除、操作引導
    const mainItems: (readonly [string, Locator])[] = [
      ...LABELS.map((label) => [`「${label}」分頁`, tabOf(page, label)] as const),
      ['轉盤', page.locator('[aria-roledescription="轉盤"]')],
      ['「轉盤！」按鈕', page.getByRole('button', { name: '轉盤！', exact: true })],
      ['「新增餐點」按鈕', openAddButton(page)],
      ['「編輯 牛肉麵」', page.getByRole('button', { name: '編輯 牛肉麵', exact: true })],
      ['「刪除 排骨飯」', page.getByRole('button', { name: '刪除 排骨飯', exact: true })],
      ['「操作引導」按鈕', guideButton(page)],
    ];
    await expectNoHorizontalOverflow(page, '主畫面');
    await expectReachable(page, mainItems, '主畫面');

    // 2. 新增表單
    await openAddButton(page).click();
    const addDialog = addDialogOf(page);
    await expectNarrowDialog(page, addDialog, '新增表單');
    await expectReachable(
      page,
      [
        ['餐點名稱輸入框', nameInput(addDialog)],
        ...LABELS.map((label) => [`「${label}」勾選`, periodBox(addDialog, label)] as const),
        ['「取消」按鈕', dialogButton(addDialog, '取消')],
        ['「新增」按鈕', addDialog.getByRole('button', { name: /^[＋+]?\s*新增$/ })],
      ],
      '新增表單',
    );
    await dialogButton(addDialog, '取消').click();
    await expect(addDialog).toBeHidden();

    // 3. 編輯表單
    await page.getByRole('button', { name: '編輯 牛肉麵', exact: true }).click();
    const editDialog = page.getByRole('dialog', { name: '編輯餐點' });
    await expectNarrowDialog(page, editDialog, '編輯表單');
    await expectReachable(
      page,
      [
        ['餐點名稱輸入框', nameInput(editDialog)],
        ...LABELS.map((label) => [`「${label}」勾選`, periodBox(editDialog, label)] as const),
        ['「取消」按鈕', dialogButton(editDialog, '取消')],
        ['「儲存」按鈕', editDialog.getByRole('button', { name: /^[✓✔]?\s*儲存$/ })],
      ],
      '編輯表單',
    );
    await dialogButton(editDialog, '取消').click();
    await expect(editDialog).toBeHidden();

    // 4. 刪除確認
    await page.getByRole('button', { name: '刪除 排骨飯', exact: true }).click();
    const deleteDialog = page.getByRole('dialog', { name: '刪除「排骨飯」？' });
    await expectNarrowDialog(page, deleteDialog, '刪除確認');
    await expectReachable(page, [['「取消」按鈕', dialogButton(deleteDialog, '取消')], ['「刪除」按鈕', dialogButton(deleteDialog, '刪除')]], '刪除確認');
    await dialogButton(deleteDialog, '取消').click();
    await expect(deleteDialog).toBeHidden();
    await expect(page.getByRole('button', { name: '刪除 排骨飯', exact: true }), '取消刪除後餐點仍在').toBeVisible();

    // 5. 不足彈窗：切到沒有餐點的晚餐（#14 規則 1 跳窗）
    await tabOf(page, '晚餐').click();
    const popup = page.getByRole('dialog', { name: /晚餐還不能轉盤/ });
    await expectNarrowDialog(page, popup, '不足彈窗');
    await expectReachable(
      page,
      [
        ['「新增晚餐餐點」按鈕', popup.getByRole('button', { name: /^[＋+]?\s*新增晚餐餐點$/ })],
        ['「稍後再說」按鈕', dialogButton(popup, '稍後再說')],
      ],
      '不足彈窗',
    );
    await dialogButton(popup, '稍後再說').click();
    await expect(popup).toBeHidden();
    // 關掉彈窗後：頁內提示（結果區的「新增晚餐餐點」）也在窄版看得到、按得到
    await expectNoHorizontalOverflow(page, '不足（晚餐）主畫面');
    await expectReachable(page, [['結果區「新增晚餐餐點」按鈕', page.getByRole('button', { name: /^[＋+]?\s*新增晚餐餐點$/ })]], '不足（晚餐）主畫面');

    // 6. 開地圖失敗提示：回到午餐、轉出結果、點結果 → 提示出現在結果卡上方、不蓋住結果卡
    await selectTab(page, '午餐');
    const result = await spinOnce(page);
    await mapsButton(page, result.name).click();
    const alert = failAlert(page);
    await expect(alert, '開啟失敗提示').toBeVisible();
    await expectNoHorizontalOverflow(page, '開地圖失敗提示');
    await expectReachable(
      page,
      [
        ['「複製餐點名稱」按鈕', dialogButton(alert, COPY)],
        ['「關閉」按鈕', dialogButton(alert, CLOSE)],
        ['結果的 Maps 點擊區', mapsButton(page, result.name)],
        ['「再轉一次」按鈕', page.getByRole('button', { name: '再轉一次', exact: true })],
      ],
      '開地圖失敗提示',
    );
    const alertRect = await rectOf(alert);
    const mapsRect = await rectOf(mapsButton(page, result.name));
    const vpAlert = await viewportOf(page);
    expect(overlaps(alertRect, mapsRect), '開地圖失敗提示不得蓋住結果卡的 Maps 點擊區').toBe(false);
    expect(alertRect.x, '提示左緣不超出視窗').toBeGreaterThanOrEqual(-0.5);
    expect(alertRect.x + alertRect.width, '提示右緣不超出視窗').toBeLessThanOrEqual(vpAlert.width + 0.5);
    await dialogButton(alert, CLOSE).click();
    await expect(alert).toHaveCount(0);

    // 7. 首次引導：從頁首「操作引導」重看。選在餐點少於 3 個的時段（晚餐），步驟 2 的目標（結果區「新增〇〇餐點」）才存在。
    await selectTab(page, '晚餐');
    await guideButton(page).click();
    const buttonsOfStep: Record<number, readonly string[]> = { 1: [SKIP, NEXT], 2: [SKIP, PREV, NEXT], 3: [SKIP, PREV, START] };
    for (const n of [1, 2, 3]) {
      await expect.poll(() => guideStep(page), { message: `引導應在第 ${n} 步` }).toBe(n);
      await settleLayout(page);
      const vp = await viewportOf(page);
      const card = await rectOf(guideCard(page));
      expectColumnWidth(card, vp, `引導第 ${n} 步`);
      expect(card.x, `引導第 ${n} 步：說明卡左緣不超出視窗`).toBeGreaterThanOrEqual(-0.5);
      expect(card.x + card.width, `引導第 ${n} 步：說明卡右緣不超出視窗`).toBeLessThanOrEqual(vp.width + 0.5);
      expect(card.y, `引導第 ${n} 步：說明卡上緣不超出視窗`).toBeGreaterThanOrEqual(-0.5);
      expect(card.y + card.height, `引導第 ${n} 步：說明卡下緣不超出視窗（${JSON.stringify(card)}、視窗高 ${vp.height}）`).toBeLessThanOrEqual(vp.height + 0.5);
      await expectNoHorizontalOverflow(page, `引導第 ${n} 步`);
      for (const name of buttonsOfStep[n]) {
        await guideCard(page).getByRole('button', { name, exact: true }).click({ trial: true });
      }
      if (n < 3) await guideCard(page).getByRole('button', { name: NEXT, exact: true }).click();
    }
    await guideCard(page).getByRole('button', { name: SKIP, exact: true }).click();
    await expect(guideSkip(page)).toBeHidden();
    await expectNoHorizontalOverflow(page, '結束引導後');

    // 8. 資料讀取失敗畫面：關閉 App → 餐點庫換成損毀內容 → 用同一個 userData 目錄重開（外框 480×600）
    await app.close();
    const reopened = await ctx.launch({
      meals: [],
      userDataDir: dir,
      beforeLaunch: (userDataDir) => fs.writeFileSync(path.join(userDataDir, MEALS_FILE), CORRUPT),
      mainScreen: false,
      size: MIN_OUTER,
    });
    expect(await outerSizeOf(reopened.app), '重開後視窗外框應為 480×600').toEqual([MIN_OUTER.width, MIN_OUTER.height]);
    const errorPage = reopened.page;
    await expect(errorTitle(errorPage), '讀不到餐點庫時顯示讀取失敗畫面').toBeVisible();
    await expectNoHorizontalOverflow(errorPage, '讀取失敗畫面');
    await expectReachable(
      errorPage,
      [
        ['標題「讀不到你的餐點資料」', errorTitle(errorPage)],
        ['「重試」按鈕', errorPage.getByRole('button', { name: '重試', exact: true })],
        ['「保留舊檔後重新開始」按鈕', errorPage.getByRole('button', { name: '保留舊檔後重新開始', exact: true })],
      ],
      '讀取失敗畫面',
    );

    // 8b. 讀取失敗畫面的確認對話框（#25 AC-9 的窄版對話框；只開、不確認，餐點庫檔不動）
    await errorPage.getByRole('button', { name: '保留舊檔後重新開始', exact: true }).click();
    const confirm = errorPage.getByRole('dialog', { name: '保留舊檔並重新開始？' });
    await expectNarrowDialog(errorPage, confirm, '讀取失敗確認對話框');
    await expectReachable(
      errorPage,
      [
        ['「取消」按鈕', dialogButton(confirm, '取消')],
        ['「保留舊檔並重新開始」按鈕', dialogButton(confirm, '保留舊檔並重新開始')],
      ],
      '讀取失敗確認對話框',
    );
    await dialogButton(confirm, '取消').click();
    await expect(confirm).toBeHidden();
    expect(fs.readFileSync(path.join(dir, MEALS_FILE)).equals(CORRUPT), '只開確認對話框、按取消，餐點庫檔內容不得改變').toBe(true);
  });
});
