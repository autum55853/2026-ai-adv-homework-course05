// QA 驗收測試：Issue #28 AC-3、AC-4（淺色外觀與離線）
// 依據：Issue #28「規則或規格」「錯誤與邊界情境」「驗收條件」「驗收測試」；PRD v0.8.1 §7「外觀」「離線」；設計 docs/design/README.md §3（色彩）、§8.11。
//
// 手動步驟（無法自動化，由 Amber／人工在 Windows 11 實機執行；Issue 的「手動步驟」欄）：
//   AC-3：1. 把 Windows 11 設定成深色模式（設定 > 個人化 > 色彩 > 選擇模式 > 深色）；2. 開啟 Hunger。
//         預期：標題列與內容區都是淺色（標題列由作業系統的 nativeTheme 決定，Playwright 看不到原生標題列）。
//   本檔的自動化部分只驗「內容區」：prefers-color-scheme: dark 下樣式不變、body 背景仍是 #FFF7ED、nativeTheme 固定為 light。
//
// 與前面各張的關係：#10 AC-4 已驗「啟動時不對外連線」；#22 AC-5 已驗「離線時開地圖視為成功」。
//   本檔的離線測試補的是「離線時除開地圖外的其餘功能一路走過」：切換四個時段、新增、編輯、刪除、轉盤、操作引導、讀取失敗畫面的重試，
//   全程不出現錯誤提示、不等待網路、App 沒有發出任何 http／https 請求。
//
// 啟動方式（Amber 裁決）：所有測試只經由 launchWithMeals() 啟動並準備初始狀態（與 #21、#24–#27 同形：meals、tab、userDataDir、beforeLaunch、
//   faults、mainScreen、size）。目前實作＝全新 userData 目錄＋經畫面新增餐點；日後 Spec 定義「測試啟動契約」後，只需要改 launchWithMeals() 這一個函式。
//
// 假設（Issue 未明確定義；見回報的「契約缺口」）：
//  - 「淺色外觀」＝CSS 不隨 prefers-color-scheme 改變，且 body（含祖先）有效背景為 #FFF7ED（rgb(255, 247, 237)）；
//    「視窗背景維持 #FFF7ED」是否同時指 BrowserWindow.backgroundColor 沒有定義；本檔也斷言 getBackgroundColor() 為 #FFF7ED，
//    並斷言 nativeTheme.themeSource 為 'light'（標題列淺色的做法）。若 Spec 的做法不同，這兩條要調整。
//  - 離線＝main 的 session.defaultSession.enableNetworkEmulation({ offline: true })（#22 AC-5 同法）；專案以 file:// 載入、沒有遠端資源，所以頁面不受影響。
//  - 「不等待網路」＝每個操作在預設的 expect 逾時內完成；「沒有網路請求」＝renderer 的 request／requestfailed 事件沒有 http／https 網址，
//    main 的 webRequest.onSendHeaders／onErrorOccurred 也沒有觀察到（只掛這兩個監聽，不碰可能被 App 使用的 onBeforeRequest）。
//  - App 不偵測網路狀態：派發 window 的 offline／online 事件後，畫面文字不變。
//  - 讀取失敗畫面造法沿用 #25：先關 App、餐點庫換成損毀內容、以 mainScreen:false 用同一個 userData 目錄重開。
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
const NEXT = '下一步';

const LUNCH = ['牛肉麵', '滷肉飯', '排骨飯'] as const;

const MEALS_FILE = 'hunger-meals.json';
const CORRUPT = Buffer.from('{ "meals": [ 這不是完整的 JSON', 'utf8');
const READ_FAIL_TITLE = '讀不到你的餐點資料';

// Issue／設計稿規定的背景色 #FFF7ED
const BG_RGB = 'rgb(255, 247, 237)';
const BG_HEX = '#fff7ed';

interface Size {
  width: number;
  height: number;
}
const WIDE: Size = { width: 1280, height: 800 };

// 視窗尺寸：'outer'＝外框（含標題列，setSize／getSize）；'content'＝內容區（setContentSize／innerWidth×innerHeight）
interface WindowSize extends Size {
  kind: 'outer' | 'content';
}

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
  test.setTimeout(240_000);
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

async function renameMeal(page: Page, name: string, newName: string): Promise<void> {
  await page.getByRole('button', { name: `編輯 ${name}`, exact: true }).click();
  const dialog = page.getByRole('dialog', { name: '編輯餐點' });
  await expect(dialog).toBeVisible();
  await nameInput(dialog).fill(newName);
  const save = dialog.getByRole('button', { name: /^[✓✔]?\s*儲存$/ });
  await expect(save).toBeEnabled();
  await save.click();
  await expect(dialog).toBeHidden();
}

async function deleteMeal(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: `刪除 ${name}`, exact: true }).click();
  const dialog = page.getByRole('dialog', { name: `刪除「${name}」？` });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: '刪除', exact: true }).click();
  await expect(dialog).toBeHidden();
}

// ---------- 轉盤與結果（沿用 #13） ----------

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

// ---------- 淺色外觀的量測 ----------

// 主畫面（含對話框）上每個元素的顏色相關樣式；在 prefers-color-scheme 為 light 與 dark 時必須完全相同
function stylePrint(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = [];
    for (const el of Array.from(document.querySelectorAll('body, body *')).slice(0, 800)) {
      const s = getComputedStyle(el);
      out.push(
        [el.tagName, s.color, s.backgroundColor, s.borderTopColor, s.borderRightColor, s.borderBottomColor, s.borderLeftColor, s.outlineColor, s.boxShadow, s.colorScheme].join('|'),
      );
    }
    return out;
  });
}

function firstDifferences(a: readonly string[], b: readonly string[]): string[] {
  const diffs: string[] = [];
  if (a.length !== b.length) diffs.push(`元素數量不同：${a.length} 與 ${b.length}`);
  for (let i = 0; i < Math.min(a.length, b.length) && diffs.length < 5; i++) {
    if (a[i] !== b[i]) diffs.push(`#${i}：淺色「${a[i]}」、深色「${b[i]}」`);
  }
  return diffs;
}

// 有效背景色：從 body 往上找第一個不透明的背景
function effectiveBackground(page: Page): Promise<string> {
  return page.evaluate(() => {
    let element: Element | null = document.body;
    while (element !== null) {
      const color = getComputedStyle(element).backgroundColor;
      if (color !== 'transparent' && color !== 'rgba(0, 0, 0, 0)') return color;
      element = element.parentElement;
    }
    return 'transparent';
  });
}

// ---------- 離線與網路觀察 ----------

// 在 main process 把預設 session 切成離線，並掛上只觀察的 webRequest 監聽（只記錄 http／https）
async function goOffline(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ session }) => {
    const g = globalThis as unknown as { __qaNet?: { sent: string[]; failed: string[] } };
    const state = g.__qaNet ?? { sent: [], failed: [] };
    g.__qaNet = state;
    const filter = { urls: ['http://*/*', 'https://*/*'] };
    session.defaultSession.webRequest.onSendHeaders(filter, (details) => {
      state.sent.push(details.url);
    });
    session.defaultSession.webRequest.onErrorOccurred(filter, (details) => {
      state.failed.push(`${details.url}（${details.error}）`);
    });
    session.defaultSession.enableNetworkEmulation({ offline: true });
  });
}

function observedByMain(app: ElectronApplication): Promise<{ sent: string[]; failed: string[] }> {
  return app.evaluate(() => {
    const g = globalThis as unknown as { __qaNet?: { sent: string[]; failed: string[] } };
    return { sent: [...(g.__qaNet?.sent ?? [])], failed: [...(g.__qaNet?.failed ?? [])] };
  });
}

interface PageWatch {
  requests: string[];
  failures: string[];
  problems: string[];
}

// renderer 端的觀察：http／https 請求、請求失敗、console error、未捕捉例外
function watchPage(page: Page): PageWatch {
  const watch: PageWatch = { requests: [], failures: [], problems: [] };
  page.on('request', (request) => {
    if (/^https?:/i.test(request.url())) watch.requests.push(request.url());
  });
  page.on('requestfailed', (request) => {
    watch.failures.push(`${request.url()}（${request.failure()?.errorText ?? ''}）`);
  });
  page.on('console', (message) => {
    if (message.type() === 'error') watch.problems.push(`console error：${message.text()}`);
  });
  page.on('pageerror', (error) => {
    watch.problems.push(`pageerror：${error.message}`);
  });
  return watch;
}

// 沒有任何有內容的錯誤提示（role="alert" 且文字非空）
async function expectNoAlert(page: Page, where: string): Promise<void> {
  const texts = await page
    .locator('[role="alert"]')
    .evaluateAll((elements) => elements.map((element) => (element.textContent ?? '').trim()).filter((text) => text !== ''));
  expect(texts, `${where}：離線時不應出現錯誤提示`).toEqual([]);
}

function errorTitle(page: Page): Locator {
  return page.getByText(READ_FAIL_TITLE, { exact: true });
}

// ---------- 測試 ----------

test('深色模式下仍為淺色外觀', async () => {
  // AC-3：Given 系統為深色模式（page.emulateMedia({ colorScheme: 'dark' })），When 開啟 App，Then 背景色仍為 #FFF7ED、各畫面樣式與淺色模式相同（PRD §7「外觀」）
  // 手動步驟：Windows 11 設定為深色模式 → 開啟 App → 標題列與內容區都是淺色（見檔頭，由 Amber／人工執行）
  await runTest(async (ctx) => {
    const { app, page } = await ctx.launch({ meals: only('午餐', LUNCH), tab: '午餐' });
    // 減少動畫：切換外觀時沒有顏色轉場，樣式比對才穩定
    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' });
    await settleLayout(page);
    expect(await page.evaluate(() => matchMedia('(prefers-color-scheme: light)').matches), '前置條件：淺色模擬已生效').toBe(true);
    expect(await effectiveBackground(page), '淺色模式：背景色應為 #FFF7ED').toBe(BG_RGB);
    const mainLight = await stylePrint(page);

    // 深色模式（模擬系統深色）
    await page.emulateMedia({ colorScheme: 'dark' });
    await settleLayout(page);
    expect(await page.evaluate(() => matchMedia('(prefers-color-scheme: dark)').matches), '前置條件：深色模擬已生效（否則測試是空的）').toBe(true);
    expect(await effectiveBackground(page), '深色模式：body 背景色應仍為 #FFF7ED').toBe(BG_RGB);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme), '不得宣告 color-scheme: dark').not.toContain('dark');
    expect(firstDifferences(mainLight, await stylePrint(page)), '主畫面：深色模式下的顏色樣式應與淺色模式完全相同').toEqual([]);

    // 對話框（新增表單）也一樣：深色下樣式與淺色相同
    await openAddButton(page).click();
    await expect(addDialogOf(page)).toBeVisible();
    await settleLayout(page);
    const dialogDark = await stylePrint(page);
    await page.emulateMedia({ colorScheme: 'light' });
    await settleLayout(page);
    expect(firstDifferences(await stylePrint(page), dialogDark), '新增表單：深色模式下的顏色樣式應與淺色模式完全相同').toEqual([]);
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.keyboard.press('Escape');
    await expect(addDialogOf(page)).toBeHidden();

    // 不足彈窗的底色也不變：切到沒有餐點的晚餐，彈窗背景為淺色
    await tabOf(page, '晚餐').click();
    const popup = page.getByRole('dialog', { name: /晚餐還不能轉盤/ });
    await expect(popup).toBeVisible();
    const popupBrightness = await popup.evaluate((el) => {
      const channels = (getComputedStyle(el).backgroundColor.match(/\d+(\.\d+)?/g) ?? ['0', '0', '0']).slice(0, 3).map(Number);
      return (channels[0] + channels[1] + channels[2]) / 3;
    });
    expect(popupBrightness, `深色模式下不足彈窗背景應為淺色（三個色頻平均亮度 ${popupBrightness.toFixed(0)}，須大於 200）`).toBeGreaterThan(200);
    await popup.getByRole('button', { name: '稍後再說', exact: true }).click();
    await expect(popup).toBeHidden();

    // 原生層：主程序固定 nativeTheme 為 light（標題列與原生控制項淺色），視窗背景色為 #FFF7ED
    const native = await app.evaluate(({ BrowserWindow, nativeTheme }) => ({
      themeSource: nativeTheme.themeSource,
      darkColors: nativeTheme.shouldUseDarkColors,
      windowBackground: BrowserWindow.getAllWindows()[0].getBackgroundColor(),
    }));
    expect(native.themeSource, 'nativeTheme.themeSource 應固定為 light').toBe('light');
    expect(native.darkColors, 'nativeTheme.shouldUseDarkColors 應為 false').toBe(false);
    expect(native.windowBackground.toLowerCase().slice(0, 7), 'BrowserWindow 背景色應為 #FFF7ED').toBe(BG_HEX);
  });
});

test('離線時除開地圖外功能皆正常', async () => {
  // AC-4：Given 網路離線（session.defaultSession 啟用離線網路模擬），When 我切換時段、新增、編輯、刪除、轉盤、重看操作引導、在讀取失敗畫面按重試，
  //        Then 全部功能正常、沒有錯誤提示、不等待網路、App 不發出 http／https 請求（開地圖除外，見 #22 AC-5；PRD §7「離線」）
  await runTest(async (ctx) => {
    const dir = ctx.makeDir();
    const { app, page } = await ctx.launch({ meals: only('午餐', LUNCH), tab: '午餐', userDataDir: dir });
    const watch = watchPage(page);
    await goOffline(app);
    await page.emulateMedia({ reducedMotion: 'reduce' });

    // 離線事件：App 不偵測網路狀態，畫面文字不變
    const textBefore = await page.evaluate(() => document.body.innerText);
    await page.evaluate(() => window.dispatchEvent(new Event('offline')));
    await settleLayout(page);
    expect(await page.evaluate(() => document.body.innerText), '收到 offline 事件後畫面文字不應改變').toBe(textBefore);
    await expectNoAlert(page, '收到 offline 事件後');

    // 切換四個時段（沒有餐點的時段會跳不足彈窗，依 #14 關掉）
    for (const label of LABELS) {
      await selectTab(page, label);
      await expectNoAlert(page, `切到「${label}」`);
    }
    await selectTab(page, '午餐');

    // 新增、編輯、刪除
    await addMealHere(page, '炒飯', ['午餐']);
    await expect(page.getByRole('button', { name: '編輯 炒飯', exact: true })).toBeVisible();
    await renameMeal(page, '炒飯', '蛋炒飯');
    await expect(page.getByRole('button', { name: '編輯 蛋炒飯', exact: true })).toBeVisible();
    await deleteMeal(page, '蛋炒飯');
    await expect(page.getByRole('button', { name: '編輯 蛋炒飯', exact: true })).toHaveCount(0);
    await expectNoAlert(page, '新增、編輯、刪除之後');

    // 轉盤：結果在逾時內出現，且是餐點庫內的餐點
    const result = await spinOnce(page);
    expect(result.label).toBe('午餐');
    expect(LUNCH as readonly string[]).toContain(result.name);
    await expectNoAlert(page, '轉盤之後');

    // 重看操作引導並走完三步
    await guideButton(page).click();
    for (const n of [1, 2, 3]) {
      await expect.poll(() => guideStep(page), { message: `離線時引導應能顯示第 ${n} 步` }).toBe(n);
      if (n < 3) await guideCard(page).getByRole('button', { name: NEXT, exact: true }).click();
    }
    await guideCard(page).getByRole('button', { name: SKIP, exact: true }).click();
    await expect(guideSkip(page)).toBeHidden();
    await expectNoAlert(page, '重看操作引導之後');

    // 離線時沒有任何網路請求：renderer 與 main 兩邊都觀察不到
    expect(watch.requests, 'renderer 不應發出任何 http／https 請求').toEqual([]);
    expect(watch.failures, 'renderer 不應有任何請求失敗').toEqual([]);
    expect(watch.problems, '離線時 console 不應有錯誤、也不應有未捕捉例外').toEqual([]);
    const main = await observedByMain(app);
    expect(main.sent, 'main 不應送出任何 http／https 請求').toEqual([]);
    expect(main.failed, 'main 不應觀察到任何失敗的 http／https 請求').toEqual([]);

    // 讀取失敗畫面：關閉 → 餐點庫換成損毀內容 → 以同一個目錄重開，並再次離線；按「重試」仍是讀取失敗畫面、不卡住、沒有網路請求
    await app.close();
    const reopened = await ctx.launch({
      meals: [],
      userDataDir: dir,
      beforeLaunch: (userDataDir) => fs.writeFileSync(path.join(userDataDir, MEALS_FILE), CORRUPT),
      mainScreen: false,
    });
    const errorWatch = watchPage(reopened.page);
    await goOffline(reopened.app);
    await expect(errorTitle(reopened.page), '離線開啟損毀的餐點庫：顯示讀取失敗畫面').toBeVisible();
    await reopened.page.getByRole('button', { name: '重試', exact: true }).click();
    await expect(errorTitle(reopened.page), '離線按「重試」：餐點庫仍損毀，仍是讀取失敗畫面（不卡住、不等待網路）').toBeVisible();

    // 「保留舊檔後重新開始」：確認後進入主畫面（空餐點庫），離線也能完成
    await reopened.page.getByRole('button', { name: '保留舊檔後重新開始', exact: true }).click();
    const confirm = reopened.page.getByRole('dialog', { name: '保留舊檔並重新開始？' });
    await expect(confirm).toBeVisible();
    await confirm.getByRole('button', { name: '保留舊檔並重新開始', exact: true }).click();
    await expect(reopened.page.locator('[role="tab"]'), '重新開始後應回到主畫面（四個時段分頁）').toHaveCount(4);
    await expectNoAlert(reopened.page, '重新開始之後');
    expect(errorWatch.requests, '讀取失敗流程中 renderer 不應發出任何 http／https 請求').toEqual([]);
    expect(errorWatch.failures, '讀取失敗流程中不應有請求失敗').toEqual([]);
    expect(errorWatch.problems, '讀取失敗流程中 console 不應有錯誤').toEqual([]);
    const mainAfter = await observedByMain(reopened.app);
    expect(mainAfter.sent, '讀取失敗流程中 main 不應送出 http／https 請求').toEqual([]);
    expect(mainAfter.failed, '讀取失敗流程中 main 不應觀察到失敗的 http／https 請求').toEqual([]);
  });
});
