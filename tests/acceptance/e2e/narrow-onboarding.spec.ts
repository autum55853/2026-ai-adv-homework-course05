// QA 驗收測試：Issue #28 AC-1（窄版首次使用引導）
// 依據：Issue #28「規則或規格」「錯誤與邊界情境」「驗收條件」「驗收測試」；Issue #21「三步聚光燈」；
//       設計 docs/design/README.md §8.3、設計稿 53–55；US-05 AC5、US-08 AC6。
//
// 額外測試（Issue 驗收測試欄沒列，但「規則或規格」或「錯誤與邊界情境」表有寫；之後由 Spec 補進驗收欄；每個測試上方都有「// 額外」註解）：
//   - 窄版三步說明卡寬同內容欄且完整在畫面內            （規則：說明卡寬度＝內容欄寬、放目標下方、下方不夠放上方）
//   - 目標不在可視範圍時先捲到畫面中央再顯示說明卡      （AC-1 的第二子句；480×600 下目標本來就在畫面內，所以用頁面縮放把它推出畫面）
//   - 窄版聚光處不被遮罩其餘畫面被遮罩                  （規則：聚光 4 塊 55% 遮罩＋3px 白框；窄版目標為時段分頁、結果區新增按鈕、轉盤！按鈕）
//   - 窄版只靠引導完成新增三個轉盤看到結果              （「窄版整條新手動線」）
//
// 啟動方式（Amber 裁決）：所有測試只經由 launchWithMeals() 啟動並準備初始狀態（與 #21、#24–#27 同形：meals、tab、userDataDir、beforeLaunch、
//   faults、mainScreen、size；本檔另加 onboarding）。
//   - onboarding: 'skip'（預設）：啟動後先略過首次引導、再關不足彈窗，然後經畫面新增餐點，最後把視窗調成 plan.size。
//   - onboarding: 'show'：不略過引導、不關任何彈窗，等到引導出現後把視窗調成 plan.size；餐點庫必須是空的（引導只在空餐點庫自動顯示）。
//   日後 Spec 定義「測試啟動契約」（餐點庫 JSON 種子＋引導完成標記）後，只需要改 launchWithMeals() 這一個函式。
//
// 視窗尺寸（Issue「規則」：驗收一律量外框）：外框用 BrowserWindow.setSize（以 getSize() 讀回），內容區用 setContentSize（以 innerWidth／innerHeight 讀回）。
//
// 假設（Issue 未明確定義；見回報的「契約缺口」）：
//  - 沿用 #21 的定位：說明卡＝同時含「略過引導」按鈕與步驟膠囊「n／3」的最內層元素；按鈕「略過引導／上一步／下一步／開始新增餐點」；
//    聚光與遮罩沒有 DOM 契約，所以以截圖像素比對（聚光處與「結束引導後的同一畫面」相同、其餘處明顯較暗）。
//  - 窄版步驟 2 的目標＝結果區的「新增〇〇餐點」按鈕（Issue AC-1）；桌面步驟 2 的目標是清單標題的「新增餐點」按鈕（#21）。
//  - 說明卡內文：設計稿 54 寫「按「新增午餐餐點」」，#21 與 #28 Issue 說「文字不變」（「新增餐點」）。兩者衝突，所以窄版只斷言標題「新增餐點」，不斷言內文。
//  - 說明卡寬度＝min(W − 32, 640)，W 為內容寬；垂直捲軸可能占 15px，所以接受 innerWidth 或 documentElement.clientWidth 算出的寬度（誤差 ≤ 2px）。
//  - 說明卡位置：目標下方的空間（扣掉說明卡高度與 24px 間距後）放得下就在目標下方，放不下（小於說明卡高度）就在目標上方；介於兩者之間不指定。
//  - 「目標不在可視範圍」：Issue 沒定義怎麼造出；本檔把頁面縮放（webContents.setZoomFactor）調到 1.3／1.6／2.0，
//    取第一個讓結果區新增按鈕完全落在可視範圍下方的倍率；三個都不行時測試明確失敗（無法建立前置條件）。
//  - 引導顯示中縮放視窗是否即時重排，Issue 沒定義；所以調整尺寸之後，一律用「下一步→上一步」重新進入步驟，確保說明卡以新尺寸重新計算。
//  - 動畫：以 page.emulateMedia({ reducedMotion: 'reduce' }) 取消轉場，截圖才穩定；一般動畫明確設為 'no-preference'。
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

const SPIN = '轉盤！';
const SKIP = '略過引導';
const PREV = '上一步';
const NEXT = '下一步';
const START = '開始新增餐點';

const LUNCH = ['牛肉麵', '滷肉飯', '排骨飯'] as const;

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

// 三步引導各步的標題與按鈕（Issue #21「三步聚光燈」逐字；內文見檔頭假設，窄版不斷言）
interface StepSpec {
  n: 1 | 2 | 3;
  title: string;
  buttons: readonly string[];
}
const STEPS: readonly StepSpec[] = [
  { n: 1, title: '先選時段', buttons: [SKIP, NEXT] },
  { n: 2, title: '新增餐點', buttons: [SKIP, PREV, NEXT] },
  { n: 3, title: '轉盤決定', buttons: [SKIP, PREV, START] },
];

// ---------- 啟動與準備初始狀態（唯一入口） ----------

interface LaunchPlan {
  // 依建立順序排列的餐點
  meals: readonly MealSeed[];
  // 啟動完成後停在哪個時段；預設為第一個餐點的第一個時段（沒有餐點、也沒指定時不切換）
  tab?: Label;
  // 沿用既有的 userData 目錄；不指定就建立全新的暫存目錄
  userDataDir?: string;
  // 啟動 App 之前在 userData 目錄放好檔案
  beforeLaunch?: (userDataDir: string) => void;
  // 故障注入（HUNGER_TEST_FAULTS 的值，逗號串接）；本檔沒有用到，保留與 #24–#27 同形
  faults?: readonly string[];
  // false：不等待主畫面（餐點庫讀不到時沒有分頁），只等視窗載入完成；預設 true
  mainScreen?: boolean;
  // 準備完餐點後把視窗調成這個尺寸；不指定就維持寬版內容區 1280×800
  size?: WindowSize;
  // 'skip'（預設）：略過首次引導；'show'：不略過，等引導出現（餐點庫須為空）
  onboarding?: 'skip' | 'show';
}

// 啟動 App 並準備初始狀態（與 #16–#27 的 launchWithMeals 同形）。
async function launchWithMeals(plan: LaunchPlan): Promise<Launched> {
  const show = plan.onboarding === 'show';
  if (show && plan.meals.length > 0) throw new Error("onboarding: 'show' 只能用在空餐點庫（首次引導只在空餐點庫自動顯示）");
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
    if (show) {
      await expect(guideSkip(page), '空餐點庫、引導未完成時，主畫面出現後應自動顯示首次引導').toBeVisible();
      if (plan.size !== undefined) await applySize(app, page, plan.size);
      return launched;
    }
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
  test.setTimeout(180_000);
  const ctx = new Ctx();
  let cleanupError: unknown;
  try {
    await body(ctx);
  } finally {
    cleanupError = await ctx.cleanup();
  }
  if (cleanupError) throw cleanupError;
}

// ---------- 首次引導（說明卡）的定位與操作（沿用 #21） ----------

// 「略過引導」每一步都有；它存在＝引導顯示中
function guideSkip(page: Page): Locator {
  return page.getByRole('button', { name: SKIP, exact: true });
}

// 步驟膠囊「n／3」（容許半形斜線）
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

// 說明卡顯示第 n 步：膠囊、標題、該步有的按鈕
async function expectStep(page: Page, n: 1 | 2 | 3): Promise<void> {
  const spec = STEPS[n - 1];
  await expect(guideSkip(page), `第 ${n} 步：應顯示引導`).toBeVisible();
  await expect.poll(() => guideStep(page), { message: `步驟膠囊應為「${n}／3」` }).toBe(n);
  const card = guideCard(page);
  await expect(card, `第 ${n} 步：標題「${spec.title}」`).toContainText(spec.title);
  for (const name of spec.buttons) {
    await expect(card.getByRole('button', { name, exact: true }), `第 ${n} 步：應有按鈕「${name}」`).toBeVisible();
  }
}

async function clickGuide(page: Page, name: string): Promise<void> {
  await guideCard(page).getByRole('button', { name, exact: true }).click();
}

// 從目前步驟走到第 n 步（只用「下一步」，n 不得小於目前步驟）
async function goToStep(page: Page, n: 1 | 2 | 3): Promise<void> {
  let current = await guideStep(page);
  while (current !== null && current < n) {
    await clickGuide(page, NEXT);
    await expect.poll(() => guideStep(page)).toBe(current + 1);
    current += 1;
  }
  await expectStep(page, n);
}

// 以目前視窗尺寸重新計算步驟 1 的說明卡（引導顯示中縮放視窗是否即時重排沒有契約）
async function reenterStepOne(page: Page): Promise<void> {
  await expectStep(page, 1);
  await clickGuide(page, NEXT);
  await expectStep(page, 2);
  await clickGuide(page, PREV);
  await expectStep(page, 1);
  await settleLayout(page);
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

// Esc 結束引導（等同略過）
async function endGuideByEscape(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await expect(guideSkip(page)).toBeHidden();
  await expect(stepPill(page)).toHaveCount(0);
  await settleLayout(page);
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

// ---------- 分頁、新增與轉盤（沿用 #11–#13） ----------

function tabOf(page: Page, label: Label): Locator {
  return page.locator('[role="tab"]').filter({ hasText: label });
}

async function selectTab(page: Page, label: Label): Promise<void> {
  await tabOf(page, label).click();
  await dismissAnyPopup(page);
  await expect(page.getByText(`${label}的餐點`, { exact: true })).toBeVisible();
}

// 目前正在看的時段（讀面板標題「〇〇的餐點」）
async function currentPeriod(page: Page): Promise<Label> {
  const heading = page.getByText(/^(早餐|午餐|晚餐|宵夜)的餐點$/);
  await expect(heading).toBeVisible();
  const text = ((await heading.textContent()) ?? '').trim();
  const label = LABELS.find((candidate) => text.startsWith(candidate));
  if (label === undefined) throw new Error(`讀不出目前時段：「${text}」`);
  return label;
}

// 時段分頁上的計數徽章（分頁文字裡最後一組數字）
async function badgeCount(page: Page, label: Label): Promise<number | null> {
  return tabOf(page, label).evaluate((el) => {
    const matches = (el.textContent ?? '').match(/\d+/g);
    return matches === null ? null : Number(matches[matches.length - 1]);
  });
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

async function checkedPeriods(dialog: Locator): Promise<Label[]> {
  const result: Label[] = [];
  for (const label of LABELS) {
    if (await periodBox(dialog, label).isChecked()) result.push(label);
  }
  return result;
}

function submitAdd(dialog: Locator): Locator {
  return dialog.getByRole('button', { name: /^[＋+]?\s*新增$/ });
}

async function addMealHere(page: Page, name: string, periods: readonly Label[]): Promise<void> {
  await page.getByRole('button', { name: '新增餐點', exact: true }).click();
  const dialog = addDialogOf(page);
  await expect(dialog).toBeVisible();
  await nameInput(dialog).fill(name);
  for (const label of LABELS) await periodBox(dialog, label).setChecked(periods.includes(label));
  const add = submitAdd(dialog);
  await expect(add).toBeEnabled();
  await add.click();
  await expect(dialog).toBeHidden();
}

interface MealResult {
  label: string;
  name: string;
}

// 讀取 aria-live 區域朗讀的結果「〇〇就吃：名稱」；沒有結果時回傳 null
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

// ---------- 版面量測（CSS 像素；一律用 getBoundingClientRect，不依賴哪個元素在捲動） ----------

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

async function rectOf(locator: Locator, what: string): Promise<Rect> {
  await expect(locator, `${what}應剛好有一個`).toHaveCount(1);
  return locator.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  });
}

// 所有時段分頁的外接矩形
async function tabsRect(page: Page): Promise<Rect> {
  return union(
    await page.locator('[role="tab"]').evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height };
      }),
    ),
  );
}

// 窄版步驟 2 的目標：結果區的「新增〇〇餐點」按鈕（名稱帶時段；前面容許一個加號）
function resultAddButton(page: Page): Locator {
  return page.locator('button').filter({ hasText: /^[＋+]?\s*新增(早餐|午餐|晚餐|宵夜)餐點$/ });
}

function spinButton(page: Page): Locator {
  return page.locator('button').filter({ hasText: /^轉盤！$/ });
}

// 該步驟的聚光目標（窄版）
async function targetRect(page: Page, n: 1 | 2 | 3): Promise<Rect> {
  if (n === 1) return tabsRect(page);
  if (n === 2) return rectOf(resultAddButton(page), '結果區的「新增〇〇餐點」按鈕');
  return rectOf(spinButton(page), '「轉盤！」按鈕');
}

function union(rects: readonly Rect[]): Rect {
  const left = Math.min(...rects.map((r) => r.x));
  const top = Math.min(...rects.map((r) => r.y));
  const right = Math.max(...rects.map((r) => r.x + r.width));
  const bottom = Math.max(...rects.map((r) => r.y + r.height));
  return { x: left, y: top, width: right - left, height: bottom - top };
}

function inset(rect: Rect, by: number): Rect {
  const dx = Math.min(by, Math.floor(rect.width / 4));
  const dy = Math.min(by, Math.floor(rect.height / 4));
  return { x: rect.x + dx, y: rect.y + dy, width: rect.width - 2 * dx, height: rect.height - 2 * dy };
}

function insideViewport(rect: Rect, vp: Viewport): boolean {
  return rect.width > 0 && rect.height > 0 && rect.x >= -0.5 && rect.y >= -0.5 && rect.x + rect.width <= vp.width + 0.5 && rect.y + rect.height <= vp.height + 0.5;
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

// 說明卡寬度＝內容欄寬 min(W − 32, 640)（W 取 innerWidth 或 clientWidth 其一，誤差 ≤ 2px）
function expectColumnWidth(card: Rect, vp: Viewport, where: string): void {
  const candidates = [Math.min(vp.width - 32, 640), Math.min(vp.clientWidth - 32, 640)];
  const nearest = candidates.reduce((best, c) => (Math.abs(c - card.width) < Math.abs(best - card.width) ? c : best), candidates[0]);
  expect(Math.abs(card.width - nearest), `${where}：說明卡寬應為內容欄寬 ${candidates.join(' 或 ')}，實際 ${card.width}`).toBeLessThanOrEqual(2);
}

// 說明卡的位置：不蓋住目標；目標下方放得下就在下方，放不下就在上方（介於兩者之間不指定）
function expectPlacement(card: Rect, target: Rect, vp: Viewport, where: string): void {
  expect(overlaps(card, target), `${where}：說明卡不得蓋住聚光目標（卡 ${JSON.stringify(card)}、目標 ${JSON.stringify(target)}）`).toBe(false);
  const spaceBelow = vp.height - (target.y + target.height);
  if (spaceBelow >= card.height + 24) {
    expect(card.y, `${where}：目標下方放得下，說明卡應放在目標下方`).toBeGreaterThanOrEqual(target.y + target.height - 1);
  } else if (spaceBelow < card.height) {
    expect(card.y + card.height, `${where}：目標下方放不下，說明卡應放在目標上方`).toBeLessThanOrEqual(target.y + 1);
  }
}

// ---------- 畫面像素比對（聚光與遮罩，沿用 #21） ----------

// 兩張截圖在指定區域（CSS 像素）內，每個色頻的平均絕對差（0–255）。在 renderer 內用 OffscreenCanvas 解碼，不需要額外套件。
async function meanDiff(page: Page, a: Buffer, b: Buffer, rect: Rect): Promise<number> {
  return page.evaluate(
    async ({ a64, b64, r }) => {
      const decode = async (base64: string): Promise<{ ctx: OffscreenCanvasRenderingContext2D; scale: number }> => {
        const bin = atob(base64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
        const ctx = canvas.getContext('2d');
        if (ctx === null) throw new Error('無法建立 2D context');
        ctx.drawImage(bitmap, 0, 0);
        return { ctx, scale: bitmap.width / window.innerWidth };
      };
      const [first, second] = await Promise.all([decode(a64), decode(b64)]);
      const x = Math.round(r.x * first.scale);
      const y = Math.round(r.y * first.scale);
      const w = Math.max(1, Math.round(r.width * first.scale));
      const h = Math.max(1, Math.round(r.height * first.scale));
      const da = first.ctx.getImageData(x, y, w, h).data;
      const db = second.ctx.getImageData(x, y, w, h).data;
      let sum = 0;
      let count = 0;
      for (let i = 0; i < da.length; i += 4) {
        sum += Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]);
        count += 3;
      }
      return sum / count;
    },
    { a64: a.toString('base64'), b64: b.toString('base64'), r: rect },
  );
}

async function shot(page: Page): Promise<Buffer> {
  await page.waitForTimeout(400);
  return page.screenshot({ animations: 'disabled', caret: 'hide' });
}

// ---------- 測試 ----------

test('窄版引導步驟二指向結果區的新增按鈕', async () => {
  // AC-1：Given 視窗外框為 480×600 且餐點庫是空的（首次使用），When 引導進行到步驟二，
  //        Then 說明卡寬度等於內容欄寬、放在目標下方（下方不夠放上方），聚光指向結果區的「新增〇〇餐點」按鈕，
  //        若目標不在可視範圍會先捲到畫面中央再顯示說明卡（US-05 AC5、設計稿 54）
  // 「目標不在可視範圍先捲到畫面中央」的子句另見下方額外測試（480×600 下目標本來就在畫面內）。
  await runTest(async (ctx) => {
    const { app, page } = await ctx.launch({ meals: [], onboarding: 'show', size: MIN_OUTER });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await reenterStepOne(page);

    await clickGuide(page, NEXT);
    await expectStep(page, 2);
    await settleLayout(page);
    expect(await outerSizeOf(app), '視窗外框應仍為 480×600').toEqual([MIN_OUTER.width, MIN_OUTER.height]);

    // 說明卡：寬同內容欄、完整在畫面內、頁面沒有水平溢出
    const vp = await viewportOf(page);
    expect(vp.width, '窄版內容寬應小於 960').toBeLessThan(960);
    const card = await rectOf(guideCard(page), '說明卡');
    expectColumnWidth(card, vp, '窄版步驟 2');
    expect(insideViewport(card, vp), `窄版步驟 2：說明卡應完整在可視範圍內（卡 ${JSON.stringify(card)}、視窗 ${vp.width}×${vp.height}）`).toBe(true);
    await expectNoHorizontalOverflow(page, '窄版步驟 2');

    // 聚光目標＝結果區的「新增〇〇餐點」按鈕：在可視範圍內，說明卡不蓋住它，位置符合「下方放得下放下方、否則放上方」
    const target = await targetRect(page, 2);
    expect(insideViewport(target, vp), `結果區的新增按鈕應在可視範圍內（${JSON.stringify(target)}）`).toBe(true);
    expectPlacement(card, target, vp, '窄版步驟 2');

    // 聚光：結果區新增按鈕不被遮罩；其餘（時段分頁、轉盤！、操作引導）被遮罩。
    // 引導顯示中截一張，Esc 結束引導後（不動滑鼠、不捲動）再截一張當「沒有遮罩」的對照。
    const withGuide = await shot(page);
    await endGuideByEscape(page);
    const reference = await shot(page);
    const after = await targetRect(page, 2);
    expect(Math.abs(after.x - target.x) + Math.abs(after.y - target.y), `結束引導後版面位置不應改變（引導中 ${JSON.stringify(target)}、結束後 ${JSON.stringify(after)}）`).toBeLessThanOrEqual(2);

    const litDiff = await meanDiff(page, withGuide, reference, inset(target, 4));
    expect(litDiff, `步驟 2：聚光的結果區新增按鈕不應被遮罩（與沒有引導時相同），平均差 ${litDiff.toFixed(1)}`).toBeLessThan(12);

    const darkCandidates: { what: string; rect: Rect }[] = [
      { what: '時段分頁', rect: await tabsRect(page) },
      { what: '「轉盤！」按鈕', rect: await targetRect(page, 3) },
      { what: '「操作引導」按鈕', rect: await rectOf(page.locator('button').filter({ hasText: /^操作引導$/ }), '「操作引導」按鈕') },
    ].filter(({ rect }) => insideViewport(rect, vp) && !overlaps(rect, card));
    expect(darkCandidates.length, '應至少有一個落在畫面內且不被說明卡蓋住的非聚光元素可比對').toBeGreaterThan(0);
    for (const { what, rect } of darkCandidates) {
      const darkDiff = await meanDiff(page, withGuide, reference, inset(rect, 4));
      expect(darkDiff, `步驟 2：非聚光的${what}應被遮罩，平均差 ${darkDiff.toFixed(1)}`).toBeGreaterThan(40);
    }
  });
});

// 額外：規則「說明卡寬度＝內容欄寬、放目標下方、下方不夠放上方」套用在窄版三步（步驟 1、3 的目標：時段分頁、轉盤！按鈕）
test('窄版三步說明卡寬同內容欄且完整在畫面內', async () => {
  await runTest(async (ctx) => {
    const { page } = await ctx.launch({ meals: [], onboarding: 'show', size: MIN_OUTER });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await reenterStepOne(page);

    for (const n of [1, 2, 3] as const) {
      await goToStep(page, n);
      await settleLayout(page);
      const where = `窄版步驟 ${n}`;
      const vp = await viewportOf(page);
      const card = await rectOf(guideCard(page), '說明卡');
      expectColumnWidth(card, vp, where);
      expect(insideViewport(card, vp), `${where}：說明卡應完整在可視範圍內（卡 ${JSON.stringify(card)}、視窗 ${vp.width}×${vp.height}）`).toBe(true);
      await expectNoHorizontalOverflow(page, where);

      const target = await targetRect(page, n);
      expect(insideViewport(target, vp), `${where}：聚光目標應在可視範圍內（${JSON.stringify(target)}）`).toBe(true);
      expectPlacement(card, target, vp, where);

      // 說明卡上的每個按鈕都看得到也按得到（trial：不真的點擊）
      for (const name of STEPS[n - 1].buttons) {
        await guideCard(page).getByRole('button', { name, exact: true }).click({ trial: true });
      }
    }
  });
});

// 額外：Issue 規則與 AC-1 的「目標不在可視範圍會先捲到畫面中央再顯示說明卡」。
// 480×600 自然狀態下目標本來就在畫面內，所以用頁面縮放把結果區新增按鈕推到可視範圍下方（見檔頭假設）。
test('目標不在可視範圍時先捲到畫面中央再顯示說明卡', async () => {
  await runTest(async (ctx) => {
    const { app, page } = await ctx.launch({ meals: [], onboarding: 'show', size: MIN_OUTER });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const setZoom = (factor: number): Promise<void> =>
      app.evaluate(({ BrowserWindow }, z) => {
        BrowserWindow.getAllWindows()[0].webContents.setZoomFactor(z);
      }, factor);
    try {
      // 找到一個讓目標完全落在可視範圍下方的縮放倍率（捲回最上方後量）
      let outside = false;
      for (const factor of [1.3, 1.6, 2.0]) {
        await setZoom(factor);
        await settleLayout(page);
        await page.evaluate(() => {
          window.scrollTo(0, 0);
          if (document.scrollingElement !== null) document.scrollingElement.scrollTop = 0;
        });
        await settleLayout(page);
        const vp = await viewportOf(page);
        const target = await targetRect(page, 2);
        if (target.y >= vp.height) {
          outside = true;
          break;
        }
      }
      expect(outside, '無法建立前置條件：縮放到 1.3／1.6／2.0 倍後，結果區的新增按鈕仍在可視範圍內（見契約缺口）').toBe(true);

      await reenterStepOne(page);
      const before = await viewportOf(page);
      const targetBefore = await targetRect(page, 2);
      expect(targetBefore.y, '前置條件：進入步驟 2 之前，目標在可視範圍下方').toBeGreaterThanOrEqual(before.height);

      await clickGuide(page, NEXT);
      await expectStep(page, 2);
      await settleLayout(page);

      // 目標被捲進可視範圍、位於畫面中央附近（頁面已捲到底、無法再捲時不要求置中）；說明卡完整可見且不蓋住目標
      const vp = await viewportOf(page);
      const target = await targetRect(page, 2);
      const card = await rectOf(guideCard(page), '說明卡');
      expect(insideViewport(target, vp), `步驟 2：目標應已捲進可視範圍（${JSON.stringify(target)}、視窗高 ${vp.height}）`).toBe(true);
      expect(insideViewport(card, vp), `步驟 2：說明卡應完整在可視範圍內（${JSON.stringify(card)}）`).toBe(true);
      expect(overlaps(card, target), '步驟 2：說明卡不得蓋住目標').toBe(false);
      const atBottom = await page.evaluate(() => {
        const root = document.scrollingElement ?? document.documentElement;
        return root.scrollTop + window.innerHeight >= root.scrollHeight - 1;
      });
      if (!atBottom) {
        const centerOffset = Math.abs(target.y + target.height / 2 - vp.height / 2);
        expect(centerOffset, `步驟 2：目標應捲到畫面中央附近（偏離 ${centerOffset.toFixed(0)}px、視窗高 ${vp.height}）`).toBeLessThanOrEqual(vp.height * 0.25);
      }
      await expectNoHorizontalOverflow(page, '縮放後步驟 2');
      await goToStep(page, 3);
      const vp3 = await viewportOf(page);
      expect(insideViewport(await targetRect(page, 3), vp3), '步驟 3：「轉盤！」按鈕也應被捲進可視範圍').toBe(true);
    } finally {
      await setZoom(1).catch(() => undefined);
    }
  });
});

// 額外：規則「聚光 4 塊 55% 遮罩（#1C1917）＋3px 白框，聚光處不被遮罩」套用在窄版三步（目標：時段分頁、結果區新增按鈕、轉盤！按鈕）
test('窄版聚光處不被遮罩其餘畫面被遮罩', async () => {
  await runTest(async (ctx) => {
    const { page } = await ctx.launch({ meals: [], onboarding: 'show', size: MIN_OUTER });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await reenterStepOne(page);
    const names = ['時段分頁', '結果區新增按鈕', '轉盤！按鈕'] as const;

    for (const n of [1, 2, 3] as const) {
      // 引導會把目標捲到畫面中，每一步的捲動位置不同：每一步都「截圖 → Esc 結束 → 在同一捲動位置截對照 → 再從操作引導回到該步」
      await goToStep(page, n);
      await settleLayout(page);
      const vp = await viewportOf(page);
      const card = await rectOf(guideCard(page), '說明卡');
      const targets = [await targetRect(page, 1), await targetRect(page, 2), await targetRect(page, 3)];
      const withGuide = await shot(page);
      await endGuideByEscape(page);
      const reference = await shot(page);
      const afterTargets = [await targetRect(page, 1), await targetRect(page, 2), await targetRect(page, 3)];
      for (const [i, rect] of afterTargets.entries()) {
        expect(Math.abs(rect.x - targets[i].x) + Math.abs(rect.y - targets[i].y), `第 ${n} 步：結束引導後「${names[i]}」位置不應改變`).toBeLessThanOrEqual(2);
      }

      expect(insideViewport(targets[n - 1], vp), `第 ${n} 步：聚光目標「${names[n - 1]}」應在可視範圍內`).toBe(true);
      const litDiff = await meanDiff(page, withGuide, reference, inset(targets[n - 1], 4));
      expect(litDiff, `第 ${n} 步：聚光的「${names[n - 1]}」不應被遮罩，平均差 ${litDiff.toFixed(1)}`).toBeLessThan(12);

      const darkRects = names
        .map((what, j) => ({ what, rect: targets[j] }))
        .filter(({ rect }, j) => j !== n - 1 && insideViewport(rect, vp) && !overlaps(rect, card));
      for (const { what, rect } of darkRects) {
        const darkDiff = await meanDiff(page, withGuide, reference, inset(rect, 4));
        expect(darkDiff, `第 ${n} 步：非聚光的「${what}」應被遮罩，平均差 ${darkDiff.toFixed(1)}`).toBeGreaterThan(40);
      }

      if (n < 3) {
        await dismissAnyPopup(page);
        await guideButton(page).click();
        await reenterStepOne(page);
      }
    }
  });
});

// 額外：「窄版整條新手動線」——只靠引導新增三個餐點並轉出結果（#21 的同名動線在寬版，這裡在外框 480×600）
test('窄版只靠引導完成新增三個轉盤看到結果', async () => {
  await runTest(async (ctx) => {
    const { page } = await ctx.launch({ meals: [], onboarding: 'show', size: MIN_OUTER });
    await reenterStepOne(page);
    await goToStep(page, 3);
    const period = await currentPeriod(page);
    await clickGuide(page, START);
    await expect(guideSkip(page)).toBeHidden();

    for (const [index, name] of LUNCH.entries()) {
      if (index > 0) await page.getByRole('button', { name: '新增餐點', exact: true }).click();
      const dialog = addDialogOf(page);
      await expect(dialog).toBeVisible();
      expect(await checkedPeriods(dialog), `第 ${index + 1} 個：表單應預勾目前時段「${period}」`).toEqual([period]);
      await nameInput(dialog).fill(name);
      await expect(submitAdd(dialog)).toBeEnabled();
      await submitAdd(dialog).click();
      await expect(dialog).toBeHidden();
    }
    expect(await badgeCount(page, period), '目前時段補滿 3 個').toBe(3);
    await expect(page.getByRole('button', { name: SPIN, exact: true })).toBeEnabled();
    await expectNoHorizontalOverflow(page, '窄版新增三個餐點之後');

    const result = await spinOnce(page);
    expect(result.label).toBe(period);
    expect(LUNCH as readonly string[]).toContain(result.name);
  });
});
