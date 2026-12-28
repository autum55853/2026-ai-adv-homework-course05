// QA 驗收測試：Issue #28 AC-1、AC-5 至 AC-8、AC-10、AC-11（窄版首次使用引導；AC-10、AC-11 於契約批次 qa-sync 補寫）
// 依據：Issue #28「規則或規格」「錯誤與邊界情境」「驗收條件」「驗收測試」；Issue #21「三步聚光燈」；
//       設計 docs/design/README.md §8.3、設計稿 53–55；US-05 AC5、US-08 AC6。
//
// 額外測試（Issue 驗收測試欄沒列，但「規則或規格」或「錯誤與邊界情境」表有寫；之後由 Spec 補進驗收欄；每個測試上方都有「// 額外」註解）：
//   - 窄版三步說明卡寬同內容欄且完整在畫面內            （規則：說明卡寬度＝內容欄寬、放目標下方、下方不夠放上方）
//   - 目標不在可視範圍時先捲到畫面中央再顯示說明卡      （AC-1 的第二子句；480×600 下目標本來就在畫面內，所以用頁面縮放把它推出畫面）
//   - 窄版聚光處不被遮罩其餘畫面被遮罩                  （規則：聚光 4 塊 55% 遮罩＋3px 白框；窄版目標為時段分頁、結果區新增按鈕、轉盤！按鈕）
//   - 窄版只靠引導完成新增三個轉盤看到結果              （「窄版整條新手動線」）
//
// 啟動方式（契約 §9，followups Q-02）：所有測試只經由 launchWithMeals() 啟動並準備初始狀態（與 #21、#24–#27 同形：meals、tab、userDataDir、beforeLaunch、
//   faults、mainScreen、size；本檔另加 onboarding），交給共用模組 support/hunger-app.ts 的 launchApp(plan) 啟動。
//   - onboarding: 'skip'（預設）：餐點與「引導已完成」以種子寫入（§9.3），最後把視窗調成 plan.size。
//   - onboarding: 'show'：不寫任何種子（第一次使用，§9.2），等到引導出現後把視窗調成 plan.size；餐點庫必須是空的（引導只在空餐點庫自動顯示）。
//
// 視窗尺寸（Issue「規則」：驗收一律量外框）：外框用 BrowserWindow.setSize（以 getSize() 讀回），內容區用 setContentSize（以 innerWidth／innerHeight 讀回）。
//
// 假設（Issue 未明確定義；見回報的「契約缺口」）：
//  - 沿用 #21 的定位：說明卡＝同時含「略過引導」按鈕與步驟膠囊「n／3」的最內層元素；按鈕「略過引導／上一步／下一步／開始新增餐點」；
//    聚光與遮罩沒有 DOM 契約，所以以截圖像素比對（聚光處與「結束引導後的同一畫面」相同、其餘處明顯較暗）。
//  - 窄版步驟 2 的目標＝結果區的「新增〇〇餐點」按鈕（Issue AC-1）；桌面步驟 2 的目標是清單標題的「新增餐點」按鈕（#21）。
//  - 說明卡內文（followups Q-21，DC-07、DC-08＝B、DC-09＝A）：窄版步驟 2（目前時段不足 3 個）內文是「每個時段至少要 3 個餐點才能轉盤。按「新增〇〇餐點」輸入名稱
//    （最多 8 個字）並勾選適合的時段；同一個餐點可以勾好幾個時段，不用重複輸入。」（〇〇為目前時段），在 AC-1 測試斷言（STEPS 的 body）。
//    步驟 1、3 沿用 #21 的文字（DC-07、DC-09＝A，沒有窄版專屬文字），本檔只斷言標題與按鈕。
//  - 說明卡寬度＝min(W − 32, 640)，W 為內容寬；垂直捲軸可能占 15px，所以接受 innerWidth 或 documentElement.clientWidth 算出的寬度（誤差 ≤ 2px）。
//  - 說明卡位置：目標下方的空間（扣掉說明卡高度與 24px 間距後）放得下就在目標下方，放不下（小於說明卡高度）就在目標上方；介於兩者之間不指定。
//  - 「目標不在可視範圍」：Issue 沒定義怎麼造出；本檔把頁面縮放（webContents.setZoomFactor）調到 1.3／1.6／2.0，
//    取第一個讓結果區新增按鈕完全落在可視範圍下方的倍率；三個都不行時測試明確失敗（無法建立前置條件）。
//  - 引導顯示中縮放視窗是否即時重排，Issue 沒定義；所以調整尺寸之後，一律用「下一步→上一步」重新進入步驟，確保說明卡以新尺寸重新計算。
//  - 動畫：以 page.emulateMedia({ reducedMotion: 'reduce' }) 取消轉場，截圖才穩定；一般動畫明確設為 'no-preference'。
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { expect, test } from '@playwright/test';
import type { ElectronApplication, Locator, Page } from '@playwright/test';
import { LABELS, closeApp, launchApp } from './support/hunger-app';
import type { Label, Launched, MealSeed } from './support/hunger-app';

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

// 視窗尺寸：'outer'＝外框（含標題列，setSize／getSize）；'content'＝內容區（setContentSize／innerWidth×innerHeight）
interface WindowSize extends Size {
  kind: 'outer' | 'content';
}
const MIN_OUTER: WindowSize = { kind: 'outer', width: 480, height: 600 };

// 三步引導各步的標題與按鈕（Issue #21「三步聚光燈」逐字）；步驟 2 另有窄版內文 body（Issue #28 規則「窄版步驟 2 的內文」，DC-08＝B），
// 〇〇代入目前時段。只適用目前時段不足 3 個的情況（3 個以上時內文用桌面步驟 2 的文字，見 Issue #28 AC-10）；步驟 1、3 沒有窄版專屬文字，不斷言內文。
interface StepSpec {
  n: 1 | 2 | 3;
  title: string;
  buttons: readonly string[];
  body?: (label: Label) => string;
}
const STEPS: readonly StepSpec[] = [
  { n: 1, title: '先選時段', buttons: [SKIP, NEXT] },
  {
    n: 2,
    title: '新增餐點',
    buttons: [SKIP, PREV, NEXT],
    body: (label) =>
      `每個時段至少要 3 個餐點才能轉盤。按「新增${label}餐點」輸入名稱（最多 8 個字）並勾選適合的時段；同一個餐點可以勾好幾個時段，不用重複輸入。`,
  },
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
//  - onboarding 'skip'（預設）：餐點與「引導已完成」以種子寫入（§9.3），經共用 launchApp(plan) 啟動；準備完成後調成 plan.size。
//  - onboarding 'show'：不寫任何種子（空餐點庫、設定檔不存在＝第一次使用，§9.2 的 onboarding 'show'），等到引導出現後才把視窗調成 plan.size
//    （順序與調整尺寸時引導是否即時重排有關，所以不交給 launchApp 的 size）。
async function launchWithMeals(plan: LaunchPlan): Promise<Launched> {
  const show = plan.onboarding === 'show';
  if (show && plan.meals.length > 0) throw new Error("onboarding: 'show' 只能用在空餐點庫（首次引導只在空餐點庫自動顯示）");
  if (!show) {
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
  const launched = await launchApp({
    userDataDir: plan.userDataDir,
    onboarding: 'show',
    beforeLaunch: plan.beforeLaunch,
    faults: plan.faults,
    mainScreen: plan.mainScreen,
  });
  try {
    const { app, page } = launched;
    if (plan.mainScreen !== false) {
      await expect(guideSkip(page), '空餐點庫、引導未完成時，主畫面出現後應自動顯示首次引導').toBeVisible();
    }
    if (plan.size !== undefined) await applySize(app, page, plan.size);
  } catch (error) {
    await closeApp(launched);
    throw error;
  }
  return launched;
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

    // 說明卡內文：窄版步驟 2 的文字，〇〇為目前時段（空餐點庫，目前時段必然不足 3 個；Issue #28 規則、DC-08＝B）
    const label = await currentPeriod(page);
    const body = STEPS[1].body;
    if (body === undefined) throw new Error('STEPS[1] 應有窄版步驟 2 內文');
    await expect(guideCard(page), `窄版步驟 2：內文應為「${body(label)}」`).toContainText(body(label));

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

// ---------- AC-10、AC-11（契約批次 qa-sync：U-08、U-07、S-2；契約 §7.10） ----------

// 桌面步驟 2 的內文（#21「三步聚光燈」逐字）：按鈕名稱是「新增餐點」，不帶時段
const DESKTOP_STEP2_BODY =
  '每個時段至少要 3 個餐點才能轉盤。按「新增餐點」輸入名稱（最多 8 個字）並勾選適合的時段；同一個餐點可以勾好幾個時段，不用重複輸入。';

// 清單標題的「新增餐點」按鈕（桌面步驟 2 的目標；窄版在目前時段已有 3 個以上時也是步驟 2 的目標）
function listAddButton(page: Page): Locator {
  return page.locator('button').filter({ hasText: /^[＋+]?\s*新增餐點$/ });
}

function mealNames(count: number): MealSeed[] {
  return Array.from({ length: count }, (_, i) => ({ name: `餐點${String(i + 1).padStart(2, '0')}`, periods: ['午餐'] as const }));
}

interface ScrollState {
  top: number;
  atBottom: boolean;
}

function scrollStateOf(page: Page): Promise<ScrollState> {
  return page.evaluate(() => {
    const root = document.scrollingElement ?? document.documentElement;
    return { top: root.scrollTop, atBottom: root.scrollTop + window.innerHeight >= root.scrollHeight - 1 };
  });
}

// 兩個矩形之間的最短距離（相交時為 0）
function gapBetween(a: Rect, b: Rect): number {
  const dx = Math.max(0, Math.max(a.x - (b.x + b.width), b.x - (a.x + a.width)));
  const dy = Math.max(0, Math.max(a.y - (b.y + b.height), b.y - (a.y + a.height)));
  return Math.hypot(dx, dy);
}

function outset(rect: Rect, by: number): Rect {
  return { x: rect.x - by, y: rect.y - by, width: rect.width + 2 * by, height: rect.height + 2 * by };
}

// 引導顯示時畫面上、完整在可視範圍內、不被說明卡與聚光目標（含外擴）蓋住的其他元素，用來比對「其餘畫面被遮罩」
async function darkSamples(page: Page, vp: Viewport, card: Rect, target: Rect): Promise<{ what: string; rect: Rect }[]> {
  const groups: { what: string; locator: Locator }[] = [
    { what: '時段分頁', locator: page.locator('[role="tab"]') },
    { what: '「操作引導」按鈕', locator: page.locator('button').filter({ hasText: /^操作引導$/ }) },
    { what: '「轉盤！」按鈕', locator: spinButton(page) },
    { what: '結果區', locator: page.locator('[data-testid="result-area"]') },
    { what: '清單的餐點列', locator: page.locator('li') },
  ];
  const samples: { what: string; rect: Rect }[] = [];
  for (const { what, locator } of groups) {
    const rects = await locator.evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height };
      }),
    );
    for (const rect of rects) {
      if (insideViewport(rect, vp) && !overlaps(rect, card) && !overlaps(rect, outset(target, 14))) samples.push({ what, rect });
    }
  }
  return samples;
}

// 在 main 監看 IPC（S-2「重新定位不得觸發任何 IPC」）：包住 ipcMain 已登錄的 invoke 處理器，並記錄 send 型訊息。
// 這是 Electron 45 的內部結構（ipcMain._invokeHandlers），結構不在時明確失敗而不是默默通過。安裝之後的每一次 IPC 都會記在 main 的 globalThis.__qaIpc.calls。
async function installIpcMonitor(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ ipcMain }) => {
    const holder = globalThis as unknown as { __qaIpc?: { calls: string[] } };
    if (holder.__qaIpc !== undefined) return;
    const state = { calls: [] as string[] };
    holder.__qaIpc = state;
    const handlers = (ipcMain as unknown as { _invokeHandlers?: Map<string, (...args: unknown[]) => unknown> })._invokeHandlers;
    if (!(handlers instanceof Map)) throw new Error('找不到 ipcMain._invokeHandlers，無法監看 IPC（Electron 內部結構改變？）');
    for (const [channel, handler] of Array.from(handlers.entries())) {
      handlers.set(channel, (...args: unknown[]) => {
        state.calls.push(`invoke:${channel}`);
        return handler(...args);
      });
    }
    const originalEmit = ipcMain.emit.bind(ipcMain);
    ipcMain.emit = (channel: string | symbol, ...args: unknown[]): boolean => {
      if (channel !== 'newListener' && channel !== 'removeListener') state.calls.push(`send:${String(channel)}`);
      return originalEmit(channel, ...args);
    };
  });
}

async function ipcCalls(app: ElectronApplication): Promise<string[]> {
  const calls = await app.evaluate(() => (globalThis as unknown as { __qaIpc?: { calls: string[] } }).__qaIpc?.calls ?? null);
  if (calls === null) throw new Error('尚未安裝 IPC 監看（installIpcMonitor）');
  return calls;
}

// userData 根目錄中屬於 App 的項目（以 hunger- 開頭，含暫存檔）與其大小、修改時間；用來確認「沒有建立或改動」
function snapshotAppEntries(userDataDir: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const name of fs.readdirSync(userDataDir).sort()) {
    if (!name.startsWith('hunger-')) continue;
    const stat = fs.statSync(path.join(userDataDir, name));
    result[name] = `${stat.isDirectory() ? 'dir' : String(stat.size)}@${String(stat.mtimeMs)}`;
  }
  return result;
}

// AC-10（U-08，設計稿 61）：目前時段已有 3 個以上時，窄版步驟 2 指向清單標題的「新增餐點」，先捲到畫面中央再聚光與顯示說明卡，內文為桌面步驟 2 的文字。
test('已有三個以上時步驟二指向清單新增餐點並先捲到中央', async () => {
  await runTest(async (ctx) => {
    // Given 外框 480×600、午餐已有 12 個餐點（尚未轉盤），我從「操作引導」重看
    const { app, page } = await ctx.launch({ meals: mealNames(12), tab: '午餐', size: MIN_OUTER });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await outerSizeOf(app), '前置：外框應為 480×600').toEqual([MIN_OUTER.width, MIN_OUTER.height]);
    expect(await badgeCount(page, '午餐'), '前置：午餐 12 個餐點').toBe(12);
    const vp0 = await viewportOf(page);
    expect(vp0.width, '前置：窄版（內容寬小於 960）').toBeLessThan(960);

    await guideButton(page).click();
    await expectStep(page, 1);
    const scrollBefore = await scrollStateOf(page);

    // When 進到第 2 步
    await clickGuide(page, NEXT);
    await expectStep(page, 2);
    await settleLayout(page);

    // Then 內文為桌面步驟 2 的文字（按鈕名稱「新增餐點」，與聚光目標同名；不是窄版的「新增午餐餐點」）
    const guide = guideCard(page);
    await expect(guide, '內文應為桌面步驟 2 的文字').toContainText(DESKTOP_STEP2_BODY);
    await expect(guide, '不應是窄版「新增〇〇餐點」的內文').not.toContainText('新增午餐餐點');
    await expect(guide.getByRole('button', { name: NEXT, exact: true }), '第 2 步焦點在「下一步」').toBeFocused();

    // 聚光目標＝清單標題的「新增餐點」按鈕（結果區沒有「新增〇〇餐點」）；完整在可視範圍內
    await expect(resultAddButton(page), '午餐已有 3 個以上：結果區沒有「新增〇〇餐點」').toHaveCount(0);
    const vp = await viewportOf(page);
    const target = await rectOf(listAddButton(page), '清單標題的「新增餐點」按鈕');
    expect(insideViewport(target, vp), `目標應完整在可視範圍內（${JSON.stringify(target)}、視窗 ${vp.width}×${vp.height}）`).toBe(true);

    // 頁面先捲動：按鈕垂直中心落在可視區中央；捲不到那麼遠（已在最上或最下）時，捲到最接近的位置且按鈕完整可見
    const scrollAfter = await scrollStateOf(page);
    const centerOffset = Math.abs(target.y + target.height / 2 - vp.height / 2);
    const tolerance = Math.max(48, vp.height * 0.1);
    if (!scrollAfter.atBottom && scrollAfter.top > 1) {
      expect(centerOffset, `按鈕垂直中心應在可視區中央（偏離 ${centerOffset.toFixed(0)}px、視窗高 ${vp.height}、捲動 ${scrollAfter.top}）`).toBeLessThanOrEqual(tolerance);
    }
    expect(scrollAfter.top, `進入步驟 2 時頁面應已向下捲動（捲動前 ${scrollBefore.top}）`).toBeGreaterThan(scrollBefore.top);

    // 說明卡：寬同內容欄、完整在畫面內、在目標下方（下方放不下時在上方）、不蓋住目標；頁面沒有水平溢出
    const card = await rectOf(guide, '說明卡');
    expectColumnWidth(card, vp, '窄版步驟 2（已有三個以上）');
    expect(insideViewport(card, vp), `說明卡應完整在可視範圍內（卡 ${JSON.stringify(card)}、視窗 ${vp.width}×${vp.height}）`).toBe(true);
    expectPlacement(card, target, vp, '窄版步驟 2（已有三個以上）');
    await expectNoHorizontalOverflow(page, '窄版步驟 2（已有三個以上）');

    // 聚光：在捲動完成之後畫在按鈕上（按鈕不被遮罩），其餘畫面被遮罩。
    // 引導顯示中截一張，Esc 結束引導後（不動滑鼠、不捲動）再截一張當「沒有遮罩」的對照。
    const samples = await darkSamples(page, vp, card, target);
    const withGuide = await shot(page);
    await endGuideByEscape(page);
    const reference = await shot(page);
    const after = await rectOf(listAddButton(page), '清單標題的「新增餐點」按鈕');
    expect(Math.abs(after.x - target.x) + Math.abs(after.y - target.y), `結束引導後版面位置不應改變（引導中 ${JSON.stringify(target)}、結束後 ${JSON.stringify(after)}）`).toBeLessThanOrEqual(2);

    const litDiff = await meanDiff(page, withGuide, reference, inset(target, 4));
    expect(litDiff, `步驟 2：聚光的清單「新增餐點」按鈕不應被遮罩（與沒有引導時相同），平均差 ${litDiff.toFixed(1)}`).toBeLessThan(12);
    expect(samples.length, '應至少有一個落在畫面內且不被說明卡蓋住的非聚光元素可比對').toBeGreaterThan(0);
    for (const { what, rect } of samples) {
      const darkDiff = await meanDiff(page, withGuide, reference, inset(rect, 4));
      expect(darkDiff, `步驟 2：非聚光的${what}應被遮罩，平均差 ${darkDiff.toFixed(1)}`).toBeGreaterThan(40);
    }
  });
});

// AC-11（U-07、S-2）：引導顯示在第 2 步，改變視窗尺寸（含跨過 960 斷點）→ 說明卡與聚光即時重新定位並停在第 2 步（不必重新進入步驟），
// 跨過斷點時目標與內文依當下版面切換（桌面：清單「新增餐點」＋桌面內文；窄版：結果區「新增〇〇餐點」＋窄版內文），
// 過程中沒有任何 IPC 呼叫、hunger-settings.json 沒有被建立或改動。
test('引導中改變視窗尺寸即時重新定位且不寫設定檔', async () => {
  await runTest(async (ctx) => {
    // Given 第一次使用（空餐點庫、設定檔不存在），引導在桌面寬度（內容區 1100×720）顯示，進到第 2 步
    const DESKTOP: WindowSize = { kind: 'content', width: 1100, height: 720 };
    const launched = await ctx.launch({ meals: [], onboarding: 'show', size: DESKTOP });
    const { app, page, userDataDir } = launched;
    const settingsFile = path.join(userDataDir, 'hunger-settings.json');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expectStep(page, 1);
    await clickGuide(page, NEXT);
    await expectStep(page, 2);
    await settleLayout(page);
    const label = await currentPeriod(page); // 空餐點庫：目前時段必然不足 3 個
    const narrowBody = STEPS[1].body?.(label);
    if (narrowBody === undefined) throw new Error('STEPS[1] 應有窄版步驟 2 內文');

    expect(fs.existsSync(settingsFile), '前置：引導進行中尚未記錄完成，設定檔不存在').toBe(false);
    const filesBefore = snapshotAppEntries(userDataDir);
    await installIpcMonitor(app);

    // 每個尺寸之後檢查：沒有重新進入步驟（不按「上一步」「下一步」），說明卡仍是第 2 步，目標與內文依當下版面，沒有 IPC、沒有寫設定檔
    const check = async (kind: 'desktop' | 'narrow', where: string): Promise<{ vp: Viewport; target: Rect; card: Rect }> => {
      const vp = await viewportOf(page);
      await expectStep(page, 2);
      const guide = guideCard(page);
      let target: Rect;
      if (kind === 'desktop') {
        expect(vp.width, `${where}：前置條件（桌面寬度，內容寬至少 960）`).toBeGreaterThanOrEqual(960);
        await expect(guide, `${where}：桌面版面應用桌面步驟 2 的內文`).toContainText(DESKTOP_STEP2_BODY);
        await expect(guide, `${where}：桌面版面不應是窄版內文`).not.toContainText(`新增${label}餐點`);
        target = await rectOf(listAddButton(page), '清單標題的「新增餐點」按鈕');
      } else {
        expect(vp.width, `${where}：前置條件（窄版，內容寬小於 960）`).toBeLessThan(960);
        await expect(guide, `${where}：窄版（目前時段不足 3 個）應用窄版步驟 2 的內文`).toContainText(narrowBody);
        await expect(guide, `${where}：窄版不應是桌面內文`).not.toContainText(DESKTOP_STEP2_BODY);
        target = await rectOf(resultAddButton(page), '結果區的「新增〇〇餐點」按鈕');
      }
      const card = await rectOf(guide, '說明卡');
      expect(insideViewport(target, vp), `${where}：聚光目標應完整在可視範圍內（${JSON.stringify(target)}、視窗 ${vp.width}×${vp.height}）`).toBe(true);
      expect(insideViewport(card, vp), `${where}：說明卡應完整在可視範圍內（${JSON.stringify(card)}、視窗 ${vp.width}×${vp.height}）`).toBe(true);
      expect(overlaps(card, target), `${where}：說明卡不得蓋住聚光目標（卡 ${JSON.stringify(card)}、目標 ${JSON.stringify(target)}）`).toBe(false);
      if (kind === 'narrow') {
        expectColumnWidth(card, vp, where);
        expectPlacement(card, target, vp, where);
        await expectNoHorizontalOverflow(page, where);
      } else {
        expect(gapBetween(card, target), `${where}：說明卡應跟著目標重新定位（卡 ${JSON.stringify(card)}、目標 ${JSON.stringify(target)}）`).toBeLessThanOrEqual(64);
      }

      // 沒有任何 IPC 呼叫、沒有建立或改動 hunger-settings.json（檔案在動作完成後至少觀察 1 秒，契約 §8.4）
      await page.waitForTimeout(1000);
      expect(await ipcCalls(app), `${where}：縮放過程不得有任何 IPC 呼叫`).toEqual([]);
      expect(fs.existsSync(settingsFile), `${where}：不得建立 hunger-settings.json`).toBe(false);
      expect(snapshotAppEntries(userDataDir), `${where}：資料目錄中 App 的檔案不得新增或改動`).toEqual(filesBefore);
      return { vp, target, card };
    };

    await check('desktop', '起點（桌面 1100×720）');
    // When 縮小到窄版（外框 480×600，跨過 960 斷點）→ 目標與內文切換為窄版
    await applySize(app, page, MIN_OUTER);
    await check('narrow', '縮小到外框 480×600（跨過 960）');
    // When 放大回桌面寬度（跨過 960 斷點）→ 目標與內文切換回桌面
    await applySize(app, page, DESKTOP);
    await check('desktop', '放大到內容區 1100×720（跨過 960）');
    // When 再縮小到窄版 → 最後停在窄版，用來檢查聚光
    await applySize(app, page, MIN_OUTER);
    const last = await check('narrow', '再縮小到外框 480×600（跨過 960）');

    // 聚光（4 塊遮罩圍出）也跟著新版面：窄版步驟 2 的目標（結果區「新增〇〇餐點」）不被遮罩，其餘畫面被遮罩。
    // 引導顯示中截一張，Esc 結束引導後（不動滑鼠、同一視窗尺寸）再截一張當「沒有遮罩」的對照（此後才寫設定檔，前面的檔案斷言已完成）。
    const samples = await darkSamples(page, last.vp, last.card, last.target);
    const withGuide = await shot(page);
    await endGuideByEscape(page);
    const reference = await shot(page);
    const after = await rectOf(resultAddButton(page), '結果區的「新增〇〇餐點」按鈕');
    expect(Math.abs(after.x - last.target.x) + Math.abs(after.y - last.target.y), `結束引導後版面位置不應改變（引導中 ${JSON.stringify(last.target)}、結束後 ${JSON.stringify(after)}）`).toBeLessThanOrEqual(2);
    const litDiff = await meanDiff(page, withGuide, reference, inset(last.target, 4));
    expect(litDiff, `縮放後第 2 步：聚光的結果區「新增〇〇餐點」按鈕不應被遮罩（與沒有引導時相同），平均差 ${litDiff.toFixed(1)}`).toBeLessThan(12);
    expect(samples.length, '應至少有一個落在畫面內且不被說明卡蓋住的非聚光元素可比對').toBeGreaterThan(0);
    for (const { what, rect } of samples) {
      const darkDiff = await meanDiff(page, withGuide, reference, inset(rect, 4));
      expect(darkDiff, `縮放後第 2 步：非聚光的${what}應被遮罩，平均差 ${darkDiff.toFixed(1)}`).toBeGreaterThan(40);
    }
  });
});
