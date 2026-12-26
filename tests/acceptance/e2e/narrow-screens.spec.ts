// QA 驗收測試：Issue #28 AC-2（所有畫面在最小尺寸都有窄版）、AC-9（窄版開地圖失敗提示不蓋住結果卡；原 #22 AC-14，A-02＝A、Q-19 搬入）
// 依據：Issue #28「規則或規格」「錯誤與邊界情境」「驗收條件」「驗收測試」；設計 docs/design/README.md §8.3；
//       設計稿 40–45、50–55、60；US-05 AC15、US-08 AC6／AC7。
//
// 與前面各張的關係（避免重複）：
//   #12 AC-19（新增表單）、#14 AC-9（不足彈窗）、#16 AC-14（編輯表單）、#17 AC-8（刪除確認）、#19 AC-6、
//   #25 AC-9（讀取失敗畫面）、#26 AC-6、#27 window.spec.ts（主畫面與視窗尺寸）已分別驗過「各畫面各自在窄版能用」。
//   本測試補的是「同一個完成的 App 在外框 480×600 一路走過 Issue #28 列出的所有畫面」的整合驗收：
//   同一個 session 內依序走主畫面、新增表單、編輯表單、刪除確認、不足彈窗、開地圖失敗提示、首次引導（操作引導重看）、資料讀取失敗畫面，
//   每個畫面都驗「看得到、按得到、只有垂直捲軸」；對話框另驗「寬度不超過內容欄、置中、高度不超過可視高度」。
//   各畫面的細部尺寸規格（例如轉盤直徑、對話框內各列高度）不在本測試重驗，以前面各張為準。
//
// 啟動方式（契約 §9，followups Q-02）：所有測試只經由 launchWithMeals() 啟動並準備初始狀態（與 #21、#24–#27 同形：meals、tab、userDataDir、beforeLaunch、
//   faults、mainScreen、size）；launchWithMeals() 把依建立順序排列的餐點當種子（§9.3），引導以「已完成」種子寫入，交給共用模組
//   support/hunger-app.ts 的 launchApp(plan) 啟動，最後才把視窗縮到 plan.size。
//   資料讀取失敗畫面：先關閉 App，再以 mainScreen:false 用同一個 userData 目錄重開，beforeLaunch 在種子之後執行，
//   把 hunger-meals.json 換成損毀的內容（沿用 #25）。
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
import { expect, test } from '@playwright/test';
import type { ElectronApplication, Locator, Page } from '@playwright/test';
import { LABELS, fakeOpenExternal, launchApp } from './support/hunger-app';
import type { Label, Launched, MealSeed } from './support/hunger-app';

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

// 視窗尺寸：'outer'＝外框（含標題列，setSize／getSize）；'content'＝內容區（setContentSize／innerWidth×innerHeight）
interface WindowSize extends Size {
  kind: 'outer' | 'content';
}
const MIN_OUTER: WindowSize = { kind: 'outer', width: 480, height: 600 };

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

// 啟動 App 並準備初始狀態（與 #16–#27 的 launchWithMeals 同形）：餐點與「引導已完成」以種子寫入（§9.3），經共用 launchApp(plan) 啟動；
// 準備完成後調成 plan.size（不指定就維持寬版內容區 1280×800）。beforeLaunch 在種子之後執行，所以可以覆寫種子（例如把餐點庫檔弄壞）。
async function launchWithMeals(plan: LaunchPlan): Promise<Launched> {
  return launchApp({
    meals: plan.meals,
    tab: plan.tab,
    userDataDir: plan.userDataDir,
    beforeLaunch: plan.beforeLaunch,
    faults: plan.faults,
    mainScreen: plan.mainScreen,
    size: plan.size,
  });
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

// main 的剪貼簿目前內容（契約 §5.2）
async function readClipboard(app: ElectronApplication): Promise<string> {
  return app.evaluate(({ clipboard }) => clipboard.readText());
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

test('窄版開地圖失敗提示不蓋住結果卡', async () => {
  // AC-9（原 #22 AC-14，Amber 2026-12-25 裁決 A-02＝A、followups Q-19 由 #22 搬入）：
  //   Given 視窗外框為 480×600 且 shell.openExternal 回報失敗，When 我點擊結果，
  //   Then 錯誤提示出現在結果卡正上方、不蓋住結果卡，「複製餐點名稱」與「關閉」都看得到也按得到，頁面只出現垂直捲軸（設計稿 52、US-08 AC7）
  // 啟動就是外框 480×600（#27 已有窄版主畫面，不必先寬版開再縮）；斷言沿用 #22 原測試。
  await runTest(async (ctx) => {
    const { app, page } = await ctx.launch({ meals: only('午餐', LUNCH), tab: '午餐', size: MIN_OUTER });
    expect(await outerSizeOf(app), '視窗外框應為 480×600').toEqual([MIN_OUTER.width, MIN_OUTER.height]);
    await fakeOpenExternal(app, 'fail');
    await expect.poll(() => page.evaluate(() => window.innerWidth), { message: '窄版內容寬應小於外框寬' }).toBeLessThanOrEqual(480);

    const result = await spinOnce(page);
    // 等結果卡淡入結束（沿用 #22 的 spinOnce：結果出現後再等 250ms）
    await expect(mapsButton(page, result.name)).toBeVisible();
    await page.waitForTimeout(250);
    await mapsButton(page, result.name).click();

    const alert = failAlert(page);
    await expect(alert).toBeVisible();
    const copy = alert.getByRole('button', { name: COPY, exact: true });
    const close = alert.getByRole('button', { name: CLOSE, exact: true });
    await expect(copy).toBeVisible();
    await expect(close).toBeVisible();

    // 量測（文件座標＝視窗座標＋捲動量）：提示在結果卡正上方、與結果卡的兩個點擊區都不重疊
    const metrics = await page.evaluate(() => {
      const docRect = (element: Element) => {
        const r = element.getBoundingClientRect();
        return { left: r.left + window.scrollX, right: r.right + window.scrollX, top: r.top + window.scrollY, bottom: r.bottom + window.scrollY };
      };
      const alertElement = Array.from(document.querySelectorAll('[role="alert"]')).find((element) =>
        (element.textContent ?? '').includes('無法開啟瀏覽器搜尋 Google Maps'),
      );
      const maps = document.querySelector('button[aria-label^="在 Google Maps 搜尋"]');
      const respin = Array.from(document.querySelectorAll('button')).find((button) => (button.textContent ?? '').trim() === '再轉一次');
      const html = document.documentElement;
      return {
        alert: alertElement === undefined ? null : docRect(alertElement),
        maps: maps === null ? null : docRect(maps),
        respin: respin === undefined ? null : docRect(respin),
        innerWidth: window.innerWidth,
        htmlScrollWidth: html.scrollWidth,
        htmlClientWidth: html.clientWidth,
        bodyScrollWidth: document.body.scrollWidth,
      };
    });
    expect(metrics.alert, '應量得到錯誤提示').not.toBeNull();
    expect(metrics.maps, '應量得到 Maps 點擊區').not.toBeNull();
    expect(metrics.respin, '應量得到「再轉一次」').not.toBeNull();
    if (metrics.alert === null || metrics.maps === null || metrics.respin === null) throw new Error('unreachable');

    // 正上方：提示的下緣不低於結果卡內任一點擊區的上緣，且水平範圍與結果卡重疊
    expect(metrics.alert.bottom, '提示在 Maps 點擊區上方').toBeLessThanOrEqual(metrics.maps.top + 1);
    expect(metrics.alert.bottom, '提示在「再轉一次」上方').toBeLessThanOrEqual(metrics.respin.top + 1);
    expect(Math.min(metrics.alert.right, metrics.maps.right) - Math.max(metrics.alert.left, metrics.maps.left), '提示與結果卡水平範圍重疊').toBeGreaterThan(0);
    // 提示不超出內容寬（寬同內容欄）
    expect(metrics.alert.left, '提示左緣不超出視窗').toBeGreaterThanOrEqual(-0.5);
    expect(metrics.alert.right, '提示右緣不超出視窗').toBeLessThanOrEqual(metrics.innerWidth + 0.5);

    // 只出現垂直捲軸：沒有水平方向的溢出
    expect(metrics.htmlScrollWidth, '頁面不得有水平捲軸').toBeLessThanOrEqual(metrics.htmlClientWidth + 1);
    expect(metrics.bodyScrollWidth, 'body 不得有水平溢出').toBeLessThanOrEqual(metrics.htmlClientWidth + 1);

    // 看得到也按得到：兩個按鈕都在水平視窗內，且各自位於該點的最上層（沒有被其他元素蓋住）；結果卡的兩個點擊區也沒被提示蓋住
    const topmost = async (locator: Locator): Promise<{ inViewportX: boolean; hit: boolean }> => {
      await locator.scrollIntoViewIfNeeded();
      return locator.evaluate((element) => {
        const r = element.getBoundingClientRect();
        const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return { inViewportX: r.left >= -0.5 && r.right <= window.innerWidth + 0.5, hit: top !== null && element.contains(top) };
      });
    };
    for (const [name, locator] of [
      [COPY, copy],
      [CLOSE, close],
      ['Maps 點擊區', mapsButton(page, result.name)],
      ['再轉一次', page.getByRole('button', { name: '再轉一次', exact: true })],
    ] as const) {
      const state = await topmost(locator);
      expect(state.inViewportX, `「${name}」在水平視窗範圍內`).toBe(true);
      expect(state.hit, `「${name}」沒有被其他元素蓋住`).toBe(true);
    }

    // 按得到：先複製、再關閉
    await copy.click();
    await expect.poll(() => readClipboard(app), { message: '窄版也能複製餐點名稱' }).toBe(result.name);
    await close.click();
    await expect(alert).toHaveCount(0);
  });
});
