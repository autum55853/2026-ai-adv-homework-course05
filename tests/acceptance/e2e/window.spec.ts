// QA 驗收測試：Issue #27 AC-1、AC-2、AC-3、AC-4、AC-6、AC-7（AC-5 為單元測試，見 tests/acceptance/unit/layout.test.ts），另加六個「額外」測試
// 依據：Issue #27「規則或規格」「錯誤與邊界情境」「驗收條件」「驗收測試」；PRD v0.8.1 §7「視窗」、9.4 P1；
//       US-08 AC5、US-05 AC15；設計 docs/design/README.md §8.3、§8.5、§8.7、§8.11 Q3；設計稿 40–45、60。
//
// 額外測試（Issue 驗收測試欄沒列，但「規則或規格」或「錯誤與邊界情境」表有寫；之後由 Spec 補進驗收欄；每個測試上方都有「// 額外」註解）：
//   - 最小尺寸轉盤直徑與第一屏版面                    （錯誤表「最小尺寸」：D = 280、轉盤與結果區在第一屏、清單需捲動）
//   - 最小尺寸加紀錄提示列時轉盤縮小且提示列在版面流內  （錯誤表「最小尺寸＋紀錄提示列」：D = 240、不蓋住按鈕）
//   - 長名稱與很長的資料檔路徑不撐出水平捲軸            （錯誤表「長名稱與長路徑」）
//   - 窄版頁首不固定且清單不內捲                       （規則「窄版主畫面」：頁首不固定、清單不另外捲動、不顯示「還有 N 個，向下捲動」）
//   - 窄版結果區一律是精簡版                          （規則「斷點與版面」：結果區在窄版一律是精簡版）
//   - 使用系統原生標題列                              （規則「最小視窗尺寸」：不使用 frame:false 或 titleBarOverlay）
//
// 啟動方式（Amber 裁決）：所有測試只經由 launchWithMeals() 啟動並準備初始狀態（與 #21、#24–#26 同形：beforeLaunch、faults、mainScreen，另加 size）。
//   目前實作＝全新 userData 目錄＋經畫面（寬版 1280×800）新增餐點，最後才把視窗縮到 plan.size。
//   日後 Spec 定義「測試啟動契約」（餐點庫 JSON 種子＋引導完成標記）後，只需要改 launchWithMeals() 這一個函式。
//
// 視窗尺寸怎麼設（Issue「規則」：驗收一律量外框；01 契約的視窗尺寸手段＝主程序的 BrowserWindow）：
//   - 外框：BrowserWindow.setSize(w, h)，以 getSize() 讀回（外框，含 Windows 標題列）。AC-1、AC-3 的「外框 480×600」、其餘「窄版」案例用它。
//   - 內容區：BrowserWindow.setContentSize(w, h)，以 window.innerWidth／innerHeight 讀回。AC-2、AC-3 的「內容寬 959／960／…」用它。
//   - 無法自動化「拖曳邊框」：以 setSize 設成 400×500 等更小的值代替（Issue AC-1 的測試欄就是這樣寫）。
//
// 假設（Issue 未明確定義；見回報的「契約缺口」）：
//  - 沿用 #11–#26 的定位：分頁 [role="tab"]、面板標題「〇〇的餐點」、列＝listitem、新增／編輯／刪除對話框、
//    「轉盤！／再轉一次／轉動中…」按鈕、結果的 Maps 點擊區（aria-label「在 Google Maps 搜尋 X」）、地圖開啟紀錄提示列（role="status"）。
//  - 清單面板＝「同時包含面板標題與第一列」的最內層祖先之一（寬度相符者即可，不要求是特定元素）；Issue 沒定義它的 DOM。
//  - 轉盤元素＝帶有 aria-roledescription="轉盤" 的元素，其外框為 D × D（沿用 #15）；N ≥ 25 時永遠不寫字，所以量 D 的測試用 25 個餐點。
//  - 頁面的垂直捲動容器（window 或某個容器）Issue 沒指定，所以捲動量一律以「第一個分頁的 getBoundingClientRect().top」判讀，不依賴 window.scrollY。
//  - 內容欄寬 min(W − 32, 640) 的 W：垂直捲軸可能占 15px，所以接受 innerWidth 或 documentElement.clientWidth 算出的寬度（誤差 ≤ 2px）。
//  - AC-3「1024×720」「1280×800」解讀為內容區尺寸（#15 的最小尺寸也是內容區 1024×720）；「外框 480×600」用外框。
//  - 轉盤直徑的期望值以實際量到的內容區（innerWidth × innerHeight）代入 Issue 公式，而不是寫死 280／240：
//    不同 Windows 縮放比例下標題列高度可能不同，Issue 的 568 是約略值（「對應的內容區約 480×568」）。公式本身由單元測試（AC-5）把關。
//  - 紀錄提示列的觸發：#24 的做法（放一份損毀的紀錄舊檔與損毀的紀錄檔，故障注入 maplog-delete-prev）；
//    「很長的資料檔路徑」以 #25 的「讀不到你的餐點資料」畫面（餐點庫檔是損毀的非 JSON）顯示路徑，並把 userData 目錄放在很深的資料夾裡。
//  - 動畫：減少動畫以 page.emulateMedia({ reducedMotion: 'reduce' })；一般動畫明確設為 'no-preference'。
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

const RESPIN = '再轉一次';
const SPINNING = '轉動中…';

const MEALS_FILE = 'hunger-meals.json';
const MAP_LOG_FILE = 'hunger-map-log.json';
const MAP_LOG_PREV = 'hunger-map-log.corrupt-20261130-210000.json';

const MAPS_PREFIX = 'https://www.google.com/maps/search/?api=1&query=';

const NOTICE_TITLE = '地圖開啟紀錄暫停寫入';
const READ_FAIL_TITLE = '讀不到你的餐點資料';

// Issue／設計稿 §3.1、§8.5 規定的顏色，換算成瀏覽器 computed style 的格式
const RESULT_ROW_BG = 'rgb(255, 237, 213)'; // #FFEDD5
const RESULT_BORDER = 'rgb(194, 65, 12)'; // #C2410C
const RESULT_TAG_BG = 'rgb(15, 118, 110)'; // #0F766E
const WHITE = 'rgb(255, 255, 255)';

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

// 「餐點」＋兩位數：互不相同、不互為子字串、不超過 8 個字
function mealNames(count: number): string[] {
  return Array.from({ length: count }, (_, i) => `餐點${String(i + 1).padStart(2, '0')}`);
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
  // 故障注入（HUNGER_TEST_FAULTS 的值，逗號串接）
  faults?: readonly string[];
  // false：不等待主畫面（餐點庫讀不到時沒有分頁），只等視窗載入完成；預設 true
  mainScreen?: boolean;
  // 準備完餐點後把視窗調成這個尺寸；不指定就維持寬版內容區 1280×800
  size?: WindowSize;
}

// 啟動 App 並準備初始狀態（與 #16–#26 的 launchWithMeals 同形）。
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

  // 建立「很深、每層名稱很長」的 userData 目錄（Windows 路徑上限 260，這裡約 170 個字元）
  makeDeepDir(): string {
    const root = this.makeDir();
    const deep = path.join(root, 'a'.repeat(50), 'b'.repeat(50));
    fs.mkdirSync(deep, { recursive: true });
    return deep;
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

// 新增表單與修改既有餐點（#18 的撞名狀態）是同一個對話框，只有標題不同
function formDialog(page: Page): Locator {
  return page.getByRole('dialog', { name: /^(新增餐點|修改既有餐點)$/ });
}

function nameInput(dialog: Locator): Locator {
  return dialog.getByRole('textbox', { name: '餐點名稱' });
}

function periodBox(dialog: Locator, label: Label): Locator {
  return dialog.getByRole('checkbox', { name: new RegExp(`^${label}(\\s*新加)?$`) });
}

async function addMealHere(page: Page, name: string, periods: readonly Label[]): Promise<void> {
  await page.getByRole('button', { name: '新增餐點', exact: true }).click();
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

function editButtonOf(page: Page, name: string): Locator {
  return page.getByRole('button', { name: `編輯 ${name}`, exact: true });
}

// ---------- 轉盤、結果與 Maps（沿用 #13、#22） ----------

function anySpinButton(page: Page): Locator {
  return page.getByRole('button', { name: /^(轉盤！|再轉一次)$/ });
}

function mapsButton(page: Page, name: string): Locator {
  return page.getByRole('button', { name: `在 Google Maps 搜尋 ${name}`, exact: true });
}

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

async function waitForResult(page: Page, timeoutMs: number): Promise<MealResult> {
  const holder: { value: MealResult | null } = { value: null };
  await expect
    .poll(
      async () => {
        holder.value = await readResult(page);
        return holder.value !== null;
      },
      { timeout: timeoutMs, message: '轉盤停下後結果卡應有可點擊的結果' },
    )
    .toBe(true);
  if (holder.value === null) throw new Error('unreachable');
  return holder.value;
}

// 以 shell.openExternal 的記錄器取代真正開瀏覽器（在 main process；沿用 #22）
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

async function openCalls(app: ElectronApplication): Promise<string[]> {
  return app.evaluate(() => {
    const g = globalThis as unknown as { __qaMaps?: { calls: string[] } };
    return [...(g.__qaMaps?.calls ?? [])];
  });
}

// ---------- 清單列與「本次結果」 ----------

function rowNamed(page: Page, name: string): Locator {
  return page.getByRole('listitem').filter({ hasText: name });
}

interface RowHighlight {
  found: boolean;
  candidates: { background: string; borderWidth: string; borderStyle: string; borderColor: string }[];
  tags: { background: string; color: string }[];
}

// 該名稱所在列的「本次結果」樣式：候選＝列本身與它的直接子元素；標籤＝列內文字剛好是「本次結果」的元素
async function rowHighlight(page: Page, name: string): Promise<RowHighlight> {
  return page.evaluate((wanted) => {
    const rows = Array.from(document.querySelectorAll('li, [role="listitem"]')).filter((row) => (row.textContent ?? '').includes(wanted));
    if (rows.length !== 1) return { found: false, candidates: [], tags: [] };
    const row = rows[0];
    const candidates = [row, ...Array.from(row.children)].map((element) => {
      const style = getComputedStyle(element);
      return {
        background: style.backgroundColor,
        borderWidth: style.borderTopWidth,
        borderStyle: style.borderTopStyle,
        borderColor: style.borderTopColor,
      };
    });
    const tags = Array.from(row.querySelectorAll('*'))
      .filter((element) => (element.textContent ?? '').trim() === '本次結果' && !Array.from(element.children).some((child) => (child.textContent ?? '').trim() === '本次結果'))
      .map((element) => {
        const style = getComputedStyle(element);
        let bg = style.backgroundColor;
        let probe: Element | null = element;
        while ((bg === 'transparent' || bg === 'rgba(0, 0, 0, 0)') && probe !== null && probe !== row) {
          probe = probe.parentElement;
          if (probe !== null) bg = getComputedStyle(probe).backgroundColor;
        }
        return { background: bg, color: style.color };
      });
    return { found: true, candidates, tags };
  }, name);
}

async function expectRowHighlighted(page: Page, name: string): Promise<void> {
  const row = await rowHighlight(page, name);
  expect(row.found, `清單中應剛好有一列包含「${name}」`).toBe(true);
  expect(
    row.candidates.some((c) => c.background === RESULT_ROW_BG),
    `「${name}」那一列底色應為 #FFEDD5，實際 ${JSON.stringify(row.candidates)}`,
  ).toBe(true);
  expect(
    row.candidates.some((c) => c.borderWidth === '2px' && c.borderStyle === 'solid' && c.borderColor === RESULT_BORDER),
    `「${name}」那一列應有 2px #C2410C 實線框，實際 ${JSON.stringify(row.candidates)}`,
  ).toBe(true);
  expect(row.tags, `「${name}」那一列名稱後應有一個「本次結果」標籤`).toHaveLength(1);
  expect(row.tags[0].background, '「本次結果」標籤底色 #0F766E').toBe(RESULT_TAG_BG);
  expect(row.tags[0].color, '「本次結果」標籤字色白').toBe(WHITE);
}

// ---------- 版面量測（不依賴哪個元素在捲動） ----------

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
}

function toBox(box: { x: number; y: number; width: number; height: number }): Box {
  return { left: box.x, right: box.x + box.width, top: box.y, bottom: box.y + box.height, width: box.width, height: box.height };
}

async function boxOf(locator: Locator, what: string): Promise<Box> {
  await expect(locator, `${what}應存在且可見`).toBeVisible();
  const box = await locator.boundingBox();
  expect(box, `${what}應有版面位置`).not.toBeNull();
  return toBox(box ?? { x: 0, y: 0, width: 0, height: 0 });
}

function wheelOf(page: Page): Locator {
  return page.locator('[aria-roledescription="轉盤"]');
}

// 元素是否完整落在視窗內（可視範圍）
async function inViewport(locator: Locator): Promise<boolean> {
  return locator.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.top >= -0.5 && r.bottom <= window.innerHeight + 0.5 && r.left >= -0.5 && r.right <= window.innerWidth + 0.5;
  });
}

interface LayoutProbe {
  iw: number;
  ih: number;
  cw: number;
  wheel: Box;
  spin: Box;
  // 「同時包含面板標題與第一列」的祖先（由內到外，不含 body、html）
  chain: Box[];
}

async function probeLayout(page: Page, title: string): Promise<LayoutProbe> {
  const wheel = await boxOf(wheelOf(page), '轉盤（aria-roledescription="轉盤"）');
  const spin = await boxOf(anySpinButton(page), '轉盤按鈕');
  const metrics = await page.evaluate(() => ({ iw: window.innerWidth, ih: window.innerHeight, cw: document.documentElement.clientWidth }));
  const chain = await page.getByText(title, { exact: true }).evaluate((heading) => {
    const row = document.querySelector('li, [role="listitem"]');
    const out: { left: number; right: number; top: number; bottom: number; width: number; height: number }[] = [];
    for (let el = heading.parentElement; el !== null && el !== document.body && el !== document.documentElement; el = el.parentElement) {
      if (row !== null && el.contains(row)) {
        const r = el.getBoundingClientRect();
        out.push({ left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height });
      }
    }
    return out;
  });
  expect(chain.length, `找不到同時包含「${title}」與第一列的面板`).toBeGreaterThan(0);
  return { ...metrics, wheel, spin, chain };
}

// 目前版面種類：stacked＝清單在轉盤下方；side＝清單在轉盤右側
function layoutKind(probe: LayoutProbe): 'stacked' | 'side' | 'unknown' {
  const panel = probe.chain[0];
  if (panel.top >= probe.wheel.bottom - 1) return 'stacked';
  if (panel.left >= probe.wheel.right - 1) return 'side';
  return 'unknown';
}

function hasWidth(chain: readonly Box[], widths: readonly number[]): Box | undefined {
  return chain.find((box) => widths.some((width) => Math.abs(box.width - width) <= 2));
}

// 等版面切換完成再讀
async function waitForKind(page: Page, title: string, kind: 'stacked' | 'side', message: string): Promise<LayoutProbe> {
  await expect.poll(async () => layoutKind(await probeLayout(page, title)), { message }).toBe(kind);
  return probeLayout(page, title);
}

// 沒有水平捲軸、也沒有被 overflow-x 藏起來的橫向溢出；回傳有問題的描述（空陣列＝沒問題）
async function overflowProblems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const problems: string[] = [];
    const doc = document.documentElement;
    if (doc.scrollWidth > doc.clientWidth) problems.push(`documentElement scrollWidth ${doc.scrollWidth} > clientWidth ${doc.clientWidth}`);
    if (document.body.scrollWidth > document.body.clientWidth) {
      problems.push(`body scrollWidth ${document.body.scrollWidth} > clientWidth ${document.body.clientWidth}`);
    }
    const describe = (el: Element): string => `${el.tagName.toLowerCase()}${el.id !== '' ? `#${el.id}` : ''}`;
    for (const el of Array.from(document.querySelectorAll('body *'))) {
      const style = getComputedStyle(el);
      if (style.display === 'none') continue;
      // 元素自己有橫向捲軸
      if ((style.overflowX === 'auto' || style.overflowX === 'scroll') && el.scrollWidth > el.clientWidth + 1) {
        problems.push(`${describe(el)} 有橫向捲軸（scrollWidth ${el.scrollWidth} > clientWidth ${el.clientWidth}）`);
      }
      // 全寬容器用 overflow-x: hidden 把溢出的內容藏起來（沒有捲軸但內容被裁掉）
      if ((style.overflowX === 'hidden' || style.overflowX === 'clip') && el.clientWidth >= window.innerWidth * 0.9 && el.scrollWidth > el.clientWidth + 1) {
        problems.push(`${describe(el)} 的內容超出寬度被 overflow-x: hidden 裁掉（scrollWidth ${el.scrollWidth} > clientWidth ${el.clientWidth}）`);
      }
    }
    // 主要元素不超出視窗左右
    const selector = 'button, [role="tab"], li, [role="listitem"], [aria-roledescription="轉盤"], [role="status"], h1, h2, h3, input';
    for (const el of Array.from(document.querySelectorAll(selector))) {
      if (el.closest('[aria-hidden="true"]') !== null) continue;
      const r = el.getBoundingClientRect();
      if (r.width <= 1 || r.height <= 1) continue;
      if (r.right > window.innerWidth + 1 || r.left < -1) {
        const text = (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 20);
        problems.push(`${describe(el)}「${text}」超出視窗左右（${Math.round(r.left)}–${Math.round(r.right)}，視窗寬 ${window.innerWidth}）`);
      }
    }
    return problems;
  });
}

async function expectNoHorizontalOverflow(page: Page, where: string): Promise<void> {
  expect(await overflowProblems(page), `${where}：不應有水平捲軸或橫向溢出`).toEqual([]);
}

// 是否有垂直捲動（任何元素的內容比可視高度高，且可捲動）
async function hasVerticalScroll(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const root = document.scrollingElement;
    if (root !== null && root.scrollHeight > root.clientHeight + 1) return true;
    return Array.from(document.querySelectorAll('body *')).some((el) => {
      const overflowY = getComputedStyle(el).overflowY;
      return (overflowY === 'auto' || overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 1;
    });
  });
}

interface ScrollState {
  scrollY: number;
  tabTop: number;
}

// 以第一個分頁的位置判讀頁面捲了多少（不論是 window 還是某個容器在捲）
async function scrollState(page: Page): Promise<ScrollState> {
  return page.evaluate(() => {
    const tab = document.querySelector('[role="tab"]');
    return { scrollY: window.scrollY, tabTop: tab === null ? Number.NaN : tab.getBoundingClientRect().top };
  });
}

async function scrollToTop(page: Page): Promise<void> {
  await page.evaluate(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    for (const el of Array.from(document.querySelectorAll('*'))) {
      if (el.scrollTop > 0) el.scrollTop = 0;
    }
  });
  await expect
    .poll(async () => (await scrollState(page)).scrollY, { message: '頁面應已捲到最上方' })
    .toBe(0);
  await settleLayout(page);
}

// 轉盤外框的邊長（D）
async function wheelDiameter(page: Page): Promise<number> {
  const box = await boxOf(wheelOf(page), '轉盤（aria-roledescription="轉盤"）');
  return Math.min(box.width, box.height);
}

// Issue「窄版主畫面」的公式；內容區以實際量到的 innerWidth × innerHeight 代入
function expectedDiameter(contentWidth: number, contentHeight: number, noticeBar: boolean): number {
  const column = Math.min(contentWidth - 32, 640);
  const barHeight = noticeBar ? 72 : 0;
  return Math.max(240, Math.min(400, Math.min(column - 32, contentHeight - 288 - barHeight)));
}

async function contentSizeOf(page: Page): Promise<Size> {
  return page.evaluate(() => ({ width: window.innerWidth, height: window.innerHeight }));
}

// ---------- 不寫字時的名稱標籤與扇區文字（沿用 #15 的假設） ----------

interface Tag {
  text: string;
  cx: number;
  cy: number;
}

// 畫面上的名稱標籤：可見、pointer-events 為 none、不在清單列／對話框／分頁／按鈕內。
// hint 為 undefined：滑鼠標籤（文字只有餐點名稱）；否則鍵盤標籤（文字含名稱與 hint）。回傳最深的符合元素。
async function readTags(page: Page, names: readonly string[], hint?: string): Promise<Tag[]> {
  return page.evaluate(
    ({ wanted, hintText }) => {
      const normalize = (text: string | null): string => (text ?? '').replace(/\s+/g, ' ').trim();
      const matches = (element: Element): boolean => {
        const text = normalize(element.textContent);
        if (hintText === null) return wanted.includes(text);
        return text.includes(hintText) && wanted.some((name) => text.includes(name));
      };
      const candidates: Element[] = [];
      for (const element of Array.from(document.querySelectorAll('body *'))) {
        if (element.closest('li, [role="listitem"], [role="dialog"], [role="tab"], button, [role="button"]')) continue;
        const style = getComputedStyle(element);
        if (style.visibility === 'hidden' || style.display === 'none' || style.pointerEvents !== 'none') continue;
        const rect = element.getBoundingClientRect();
        if (rect.width < 8 || rect.height < 8) continue;
        if (matches(element)) candidates.push(element);
      }
      const deepest = candidates.filter((element) => !candidates.some((other) => other !== element && element.contains(other)));
      return deepest.map((element) => {
        const rect = element.getBoundingClientRect();
        return { text: normalize(element.textContent), cx: rect.left + rect.width / 2, cy: rect.top + rect.height / 2 };
      });
    },
    { wanted: names, hintText: hint ?? null },
  );
}

async function waitForTag(page: Page, names: readonly string[], message: string, hint?: string): Promise<Tag> {
  const holder: { tags: Tag[] } = { tags: [] };
  await expect
    .poll(
      async () => {
        holder.tags = await readTags(page, names, hint);
        return holder.tags.length;
      },
      { timeout: 2000, message },
    )
    .toBe(1);
  return holder.tags[0];
}

// 每個名稱在圓盤上的扇區文字個數（可見、不在清單列／對話框／分頁／按鈕／朗讀區域、字級 ≤ 20px）；全為 0＝沒有寫字
async function sectorLabels(page: Page, names: readonly string[]): Promise<Record<string, number>> {
  return page.evaluate((wanted) => {
    const found: Record<string, number> = {};
    for (const name of wanted) found[name] = 0;
    for (const element of Array.from(document.querySelectorAll('body *'))) {
      const own = Array.from(element.childNodes)
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent ?? '')
        .join('')
        .trim();
      if (!wanted.includes(own)) continue;
      if (element.closest('li, [role="listitem"], [role="dialog"], [role="tab"], [role="button"], button, [aria-live]')) continue;
      const style = getComputedStyle(element);
      if (style.visibility === 'hidden' || style.display === 'none') continue;
      if (parseFloat(style.fontSize) > 20) continue;
      const rect = element.getBoundingClientRect();
      if (rect.width < 8 || rect.height < 8) continue;
      found[own] += 1;
    }
    return found;
  }, names);
}

// ---------- 紀錄提示列（#24） ----------

function noticeBarOf(page: Page): Locator {
  return page.getByRole('status').filter({ hasText: NOTICE_TITLE });
}

// 觸發提示列：放一份損毀的紀錄舊檔與損毀的紀錄檔，故障注入讓「刪掉前一份舊檔」失敗（沿用 #24）
function seedNoticeBar(userDataDir: string): void {
  fs.writeFileSync(path.join(userDataDir, MAP_LOG_PREV), Buffer.from('損毀的紀錄舊檔 {{{ not json', 'utf8'));
  fs.writeFileSync(path.join(userDataDir, MAP_LOG_FILE), Buffer.from('{"version":1,"records":[ 損毀的紀錄檔 {{{', 'utf8'));
}

// ====================================================================================================
// 測試
// ====================================================================================================

test('視窗外框最小為 480x600', async () => {
  await runTest(async (ctx) => {
    // AC-1：以 01 契約的視窗尺寸手段（BrowserWindow.setSize）嘗試設為 400×500，再讀回外框尺寸（含 Windows 標題列）。
    const { app } = await ctx.launch({ meals: [] });

    const windowCount = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length);
    expect(windowCount, 'App 只有一個視窗').toBe(1);

    const setOuter = async (width: number, height: number): Promise<void> => {
      await app.evaluate(({ BrowserWindow }, s) => {
        BrowserWindow.getAllWindows()[0].setSize(s.width, s.height);
      }, { width, height });
    };

    // 初始外框尺寸維持 1280×800 以上（Issue「初始尺寸維持 1280×800」；01）
    const initial = await outerSizeOf(app);
    expect(initial[0], `初始外框寬度應為 1280，實際 ${initial[0]}`).toBeGreaterThanOrEqual(1280);
    expect(initial[1], `初始外框高度應為 800，實際 ${initial[1]}`).toBeGreaterThanOrEqual(800);

    // 縮到比最小還小：外框停在 480×600
    await setOuter(400, 500);
    await expect.poll(() => outerSizeOf(app), { message: '設為 400×500 後外框應停在 480×600' }).toEqual([480, 600]);

    // 兩個方向各自夾住，不是只夾住其中一個
    await setOuter(479, 599);
    await expect.poll(() => outerSizeOf(app), { message: '設為 479×599 後外框應停在 480×600' }).toEqual([480, 600]);
    await setOuter(100, 100);
    await expect.poll(() => outerSizeOf(app), { message: '設為 100×100 後外框應停在 480×600' }).toEqual([480, 600]);
    await setOuter(400, 900);
    await expect.poll(() => outerSizeOf(app), { message: '設為 400×900 後寬度夾到 480、高度維持 900' }).toEqual([480, 900]);
    await setOuter(900, 500);
    await expect.poll(() => outerSizeOf(app), { message: '設為 900×500 後寬度維持 900、高度夾到 600' }).toEqual([900, 600]);

    // 剛好是最小值，以及比最小值大的尺寸都不被鎖住（最小值不能變成固定尺寸）
    await setOuter(480, 600);
    await expect.poll(() => outerSizeOf(app), { message: '設為 480×600 後外框應為 480×600' }).toEqual([480, 600]);
    await setOuter(500, 700);
    await expect.poll(() => outerSizeOf(app), { message: '設為 500×700 後外框應為 500×700' }).toEqual([500, 700]);
  });
});

test('依內容寬度切換上下排與左右並排', async () => {
  await runTest(async (ctx) => {
    // AC-2：25 個午餐餐點（N ≥ 25 轉盤永遠不寫字，轉盤元素一定存在）。
    const { app, page } = await ctx.launch({ meals: only('午餐', mealNames(25)), tab: '午餐' });
    const TITLE = '午餐的餐點';

    interface Case {
      name: string;
      size: WindowSize;
      kind: 'stacked' | 'side';
      // 清單面板寬度（side）；stacked 時為 undefined，改驗內容欄寬 min(W − 32, 640)
      panel?: number;
    }
    const cases: Case[] = [
      { name: '外框 480×600', size: MIN_OUTER, kind: 'stacked' },
      { name: '內容寬 959（斷點前一格）', size: { kind: 'content', width: 959, height: 720 }, kind: 'stacked' },
      { name: '內容寬 960（斷點）', size: { kind: 'content', width: 960, height: 720 }, kind: 'side', panel: 340 },
      { name: '內容 1024×720', size: { kind: 'content', width: 1024, height: 720 }, kind: 'side', panel: 340 },
      { name: '內容寬 1179（斷點前一格）', size: { kind: 'content', width: 1179, height: 760 }, kind: 'side', panel: 340 },
      { name: '內容寬 1180（斷點）', size: { kind: 'content', width: 1180, height: 760 }, kind: 'side', panel: 388 },
      { name: '內容 1280×800', size: { kind: 'content', width: 1280, height: 800 }, kind: 'side', panel: 388 },
      // 由寬回窄：版面要跟著回到上下排（不是只在啟動時判斷一次）
      { name: '再縮回內容寬 959', size: { kind: 'content', width: 959, height: 720 }, kind: 'stacked' },
    ];

    for (const c of cases) {
      await applySize(app, page, c.size);
      const probe = await waitForKind(page, TITLE, c.kind, `${c.name}：清單應在轉盤${c.kind === 'stacked' ? '下方（上下排）' : '右側（左右並排）'}`);
      const panel = probe.chain[0];

      if (c.kind === 'stacked') {
        // 由上到下：轉盤 → 結果區（轉盤按鈕在其中）→ 清單
        expect(probe.spin.top, `${c.name}：轉盤按鈕（結果區）應在轉盤下方`).toBeGreaterThanOrEqual(probe.wheel.bottom - 1);
        expect(panel.top, `${c.name}：清單應在結果區下方`).toBeGreaterThanOrEqual(probe.spin.bottom - 1);
        // 內容欄寬 min(W − 32, 640)，置中
        const columns = [Math.min(probe.iw - 32, 640), Math.min(probe.cw - 32, 640)];
        const column = hasWidth(probe.chain, columns);
        expect(column, `${c.name}：清單面板寬度應為 min(W − 32, 640)＝${columns.join(' 或 ')}，實際 ${probe.chain.map((b) => Math.round(b.width)).join('、')}`).toBeDefined();
        expect(Math.abs(panel.left - (probe.iw - panel.right)), `${c.name}：清單面板應水平置中（左 ${Math.round(panel.left)}、右 ${Math.round(probe.iw - panel.right)}）`).toBeLessThanOrEqual(18);
        expect(Math.abs((probe.wheel.left + probe.wheel.right) / 2 - probe.iw / 2), `${c.name}：轉盤應水平置中`).toBeLessThanOrEqual(20);
      } else {
        // 左右並排：轉盤與轉盤按鈕在左，清單在右，兩者垂直方向有重疊
        expect(probe.wheel.right, `${c.name}：轉盤應在清單左側`).toBeLessThanOrEqual(panel.left + 1);
        expect(probe.spin.right, `${c.name}：轉盤按鈕應在清單左側`).toBeLessThanOrEqual(panel.left + 1);
        expect(panel.top, `${c.name}：清單頂端應在轉盤底端之上（並排）`).toBeLessThan(probe.wheel.bottom);
        expect(hasWidth(probe.chain, [c.panel ?? 0]), `${c.name}：清單面板寬度應為 ${c.panel}，實際 ${probe.chain.map((b) => Math.round(b.width)).join('、')}`).toBeDefined();
      }
    }
  });
});

test('各尺寸都沒有水平捲軸', async () => {
  await runTest(async (ctx) => {
    // AC-3：12 個午餐餐點（含 8 字名稱）；窄版另外確認有垂直捲動。
    const names = ['蛋炒飯', '牛肉麵', '鍋貼', '紅燒半筋半肉牛麵', '水餃', '滷肉飯', '排骨飯', '燒餅', '豆漿', '飯糰', '蘿蔔糕', '蛋餅'];
    const { app, page } = await ctx.launch({ meals: only('午餐', names), tab: '午餐' });

    const sizes: { name: string; size: WindowSize; narrow: boolean }[] = [
      { name: '外框 480×600', size: MIN_OUTER, narrow: true },
      { name: '內容寬 959', size: { kind: 'content', width: 959, height: 720 }, narrow: true },
      { name: '內容寬 960', size: { kind: 'content', width: 960, height: 720 }, narrow: false },
      { name: '內容 1024×720', size: { kind: 'content', width: 1024, height: 720 }, narrow: false },
      { name: '內容 1280×800', size: { kind: 'content', width: 1280, height: 800 }, narrow: false },
    ];
    for (const { name, size, narrow } of sizes) {
      await applySize(app, page, size);
      await expectNoHorizontalOverflow(page, name);
      if (narrow) expect(await hasVerticalScroll(page), `${name}：窄版整頁垂直捲動（只出現垂直捲軸）`).toBe(true);
    }
  });
});

test('最小尺寸下主要操作皆可完成', async () => {
  await runTest(async (ctx) => {
    // AC-4：外框 480×600 下依序切換時段、新增、編輯、刪除餐點、轉盤、點擊結果；每一步之後都不該有橫向溢出。
    const { app, page } = await ctx.launch({
      meals: [...only('午餐', ['牛肉麵', '滷肉飯', '排骨飯', '鍋貼']), ...only('晚餐', ['水餃', '炒飯', '牛排'])],
      tab: '午餐',
      size: MIN_OUTER,
    });
    await fakeOpenExternal(app);

    // 1. 切換時段
    await selectTab(page, '晚餐');
    await expectNoHorizontalOverflow(page, '切換到晚餐後');
    await expect(editButtonOf(page, '水餃')).toBeVisible();
    await selectTab(page, '午餐');
    await expectNoHorizontalOverflow(page, '切回午餐後');

    // 2. 新增（對話框在窄版開啟時也不該撐出水平捲軸）
    await page.getByRole('button', { name: '新增餐點', exact: true }).click();
    const dialog = addDialogOf(page);
    await expect(dialog).toBeVisible();
    await expectNoHorizontalOverflow(page, '新增對話框開啟時');
    await nameInput(dialog).fill('新便當');
    for (const label of LABELS) await periodBox(dialog, label).setChecked(label === '午餐');
    const add = dialog.getByRole('button', { name: /^[＋+]?\s*新增$/ });
    await expect(add).toBeEnabled();
    await add.click();
    await expect(dialog).toBeHidden();
    await editButtonOf(page, '新便當').scrollIntoViewIfNeeded();
    await expect(editButtonOf(page, '新便當'), '新增的餐點應出現在清單並可操作').toBeVisible();
    expect(await inViewport(editButtonOf(page, '新便當')), '捲動後「編輯 新便當」應完整落在視窗內').toBe(true);
    await expectNoHorizontalOverflow(page, '新增後');

    // 3. 編輯（改名）
    await renameMeal(page, '新便當', '改名便當');
    await expect(editButtonOf(page, '改名便當')).toBeVisible();
    await expect(editButtonOf(page, '新便當')).toHaveCount(0);
    await expectNoHorizontalOverflow(page, '編輯後');

    // 4. 刪除
    await deleteMeal(page, '改名便當');
    await expect(editButtonOf(page, '改名便當')).toHaveCount(0);
    await expectNoHorizontalOverflow(page, '刪除後');

    // 5. 轉盤（減少動畫，結果立即出現）
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await scrollToTop(page);
    const spin = anySpinButton(page);
    await expect(spin).toBeEnabled();
    await spin.click();
    const result = await waitForResult(page, 3000);
    expect(['牛肉麵', '滷肉飯', '排骨飯', '鍋貼'], '結果應是午餐清單中的餐點').toContain(result.name);
    await expectNoHorizontalOverflow(page, '轉盤後');

    // 6. 點擊結果 → 以 Google Maps 搜尋（shell.openExternal 已換成記錄器）
    await mapsButton(page, result.name).click();
    await expect
      .poll(() => openCalls(app), { message: '點擊結果應以 shell.openExternal 開啟 Google Maps 搜尋' })
      .toEqual([`${MAPS_PREFIX}${encodeURIComponent(result.name)}`]);
    await expectNoHorizontalOverflow(page, '點擊結果後');
  });
});

test('窄版轉盤寫不下字時可用滑鼠與鍵盤查看', async () => {
  await runTest(async (ctx) => {
    // AC-6：外框 480×600、午餐 12 個餐點、其中一個是 8 字名稱（第 4 個）→ D = 280，整個轉盤不寫字。
    const names = ['蛋炒飯', '牛肉麵', '鍋貼', '紅燒半筋半肉牛麵', '水餃', '滷肉飯', '排骨飯', '燒餅', '豆漿', '飯糰', '蘿蔔糕', '蛋餅'];
    const long = names[3];
    expect([...long], '測試資料：第 4 個名稱應剛好 8 個字').toHaveLength(8);
    const { page } = await ctx.launch({ meals: only('午餐', names), tab: '午餐', size: MIN_OUTER });
    const total = names.length;

    // 扇區不寫字
    const written = await sectorLabels(page, names);
    expect(written, '整個轉盤不寫字（沒有任何扇區文字）').toEqual(Object.fromEntries(names.map((name) => [name, 0])));

    // 轉盤元素（Issue #15「鍵盤檢視」）：不寫字時必有，是 Tab 停駐點
    const wheel = wheelOf(page);
    await expect(wheel).toBeVisible();
    expect(await wheel.getAttribute('tabindex'), '不寫字模式：轉盤是 Tab 停駐點').toBe('0');
    expect(await wheel.getAttribute('role')).toBe('group');
    expect(await wheel.getAttribute('aria-label')).toBe(`午餐轉盤，${total} 個餐點，用左右方向鍵查看名稱`);

    // 滑鼠：移到第 4 個扇區（自 12 點方向順時針，每個扇區 30°，中線 105°）→ 顯示該扇區的餐點名稱
    const box = await boxOf(wheel, '轉盤');
    const cx = (box.left + box.right) / 2;
    const cy = (box.top + box.bottom) / 2;
    const radius = (Math.min(box.width, box.height) - 20) / 2;
    const rad = (105 * Math.PI) / 180;
    await page.mouse.move(cx + radius * 0.65 * Math.sin(rad), cy - radius * 0.65 * Math.cos(rad));
    const mouseTag = await waitForTag(page, names, `滑鼠移到第 4 個扇區應顯示「${long}」的標籤`);
    expect(mouseTag.text, '滑鼠標籤的文字只有餐點名稱').toBe(long);
    const viewport = await contentSizeOf(page);
    expect(mouseTag.cx, '標籤水平位置在視窗內').toBeGreaterThan(0);
    expect(mouseTag.cx, '標籤水平位置在視窗內').toBeLessThan(viewport.width);
    // 移開後標籤消失
    await page.mouse.move(2, Math.min(viewport.height - 2, box.bottom + 8));
    await page.waitForTimeout(300);
    expect(await readTags(page, names), '滑鼠移開轉盤後標籤應消失').toHaveLength(0);

    // 鍵盤：焦點在轉盤上，Home 到第 1 個、→ 三次到第 4 個
    await wheel.focus();
    const announced = async (k: number): Promise<void> => {
      const expected = `第 ${k} 個，共 ${total} 個：${names[k - 1]}`;
      await expect
        .poll(
          async () => {
            const texts = await page.locator('[aria-live="polite"]').evaluateAll((elements) => elements.map((element) => (element.textContent ?? '').trim()));
            return texts.includes(expected);
          },
          { timeout: 2000, message: `應朗讀「${expected}」` },
        )
        .toBe(true);
    };
    await page.keyboard.press('Home');
    await announced(1);
    await waitForTag(page, names, '按 Home 後應顯示第 1 個的標籤', `1／${total}・← → 切換`);
    for (let k = 2; k <= 4; k++) {
      await page.keyboard.press('ArrowRight');
      await announced(k);
    }
    const keyTag = await waitForTag(page, names, `選到第 4 個時應顯示「${long}」與「4／${total}・← → 切換」`, `4／${total}・← → 切換`);
    expect(keyTag.text, '鍵盤標籤含 8 字名稱').toContain(long);
    // Enter 不轉盤（#15）：沒有結果
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    expect(await readResult(page), '在轉盤上按 Enter 不應轉動').toBeNull();
  });
});

test('窄版轉完不自動捲動且帶我去看捲到該列', async () => {
  await runTest(async (ctx) => {
    // AC-7：外框 480×600、午餐 20 個餐點（第 10 個在清單中段，頁面捲動時有空間把它置中）。
    const names = mealNames(20);
    const { page } = await ctx.launch({ meals: only('午餐', names), tab: '午餐', size: MIN_OUTER });

    // --- 第一部分：轉完不自動捲動 ---
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await scrollToTop(page);
    const spin = anySpinButton(page);
    await expect(spin).toBeEnabled();
    expect(await inViewport(spin), '已捲到上方時，轉盤按鈕（結果區）在第一屏完整可見').toBe(true);
    const before = await scrollState(page);

    await spin.click();
    const first = await waitForResult(page, 3000);
    await page.waitForTimeout(600);
    const afterFirst = await scrollState(page);
    expect(afterFirst.scrollY, '轉完不自動捲動（scrollY）').toBe(before.scrollY);
    expect(Math.abs(afterFirst.tabTop - before.tabTop), `轉完不自動捲動（分頁位置 ${before.tabTop} → ${afterFirst.tabTop}）`).toBeLessThanOrEqual(1);
    expect(await inViewport(mapsButton(page, first.name)), '結果卡仍在可視範圍').toBe(true);
    await expectRowHighlighted(page, first.name);

    // 一般動畫再轉一次：轉動中與停下後都不自動捲動
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(anySpinButton(page)).toBeEnabled();
    await anySpinButton(page).click();
    await page.getByRole('button', { name: SPINNING, exact: true }).waitFor({ state: 'visible', timeout: 3000 }).catch(() => undefined);
    await page.waitForTimeout(1000);
    const during = await scrollState(page);
    expect(Math.abs(during.tabTop - before.tabTop), `轉動中不自動捲動（分頁位置 ${before.tabTop} → ${during.tabTop}）`).toBeLessThanOrEqual(1);
    await expect(page.getByRole('button', { name: SPINNING, exact: true })).toBeHidden({ timeout: 20_000 });
    await expect(page.getByRole('button', { name: RESPIN, exact: true })).toBeVisible();
    const second = await waitForResult(page, 3000);
    await page.waitForTimeout(600);
    const afterSecond = await scrollState(page);
    expect(afterSecond.scrollY, '一般動畫轉完不自動捲動（scrollY）').toBe(before.scrollY);
    expect(Math.abs(afterSecond.tabTop - before.tabTop), `一般動畫轉完不自動捲動（分頁位置 ${before.tabTop} → ${afterSecond.tabTop}）`).toBeLessThanOrEqual(1);
    expect(await inViewport(mapsButton(page, second.name)), '一般動畫轉完結果卡仍在可視範圍').toBe(true);
    await expectRowHighlighted(page, second.name);

    // --- 第二部分：「帶我去看」關閉表單、頁面捲到該列置中並高亮 ---
    const target = names[9];
    const row = rowNamed(page, target);
    await scrollToTop(page);
    await expect(row, '清單全數渲染（沒有內捲），目標列在 DOM 中').toHaveCount(1);
    expect(await inViewport(row), `捲動前「${target}」在可視範圍外`).toBe(false);

    await page.getByRole('button', { name: '新增餐點', exact: true }).click();
    const dialog = formDialog(page);
    await expect(dialog).toBeVisible();
    await nameInput(dialog).fill(target);
    // 09 的 G3 狀態：「已在午餐清單中」→ 表單變成「修改既有餐點」並出現「帶我去看」
    await expect(page.getByRole('dialog', { name: '修改既有餐點' })).toBeVisible();
    const goSee = dialog.getByRole('button', { name: /^(→\s*)?帶我去看$/ });
    await expect(goSee).toBeVisible();
    await goSee.click();

    await expect(dialog).toBeHidden();
    const offsetFromCenter = (): Promise<number> =>
      row.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return r.top + r.height / 2 - window.innerHeight / 2;
      });
    await expect
      .poll(async () => Math.abs(await offsetFromCenter()), { timeout: 5000, message: `頁面應捲到「${target}」並置中（列中心與視窗中心相差不超過 50px）` })
      .toBeLessThanOrEqual(50);
    expect(await inViewport(row), `「${target}」完整落在可視範圍`).toBe(true);
    const tag = row.getByText('你剛才輸入的', { exact: true });
    await expect(tag, '該列標示「你剛才輸入的」').toHaveCount(1);
    await expect(tag).toBeVisible();
    await expect(page.getByText('你剛才輸入的', { exact: true }), '只有一列標示「你剛才輸入的」').toHaveCount(1);
  });
});

// 額外
test('最小尺寸轉盤直徑與第一屏版面', async () => {
  await runTest(async (ctx) => {
    // 錯誤表「最小尺寸」：外框 480×600 → D = 280；轉盤與結果區在第一屏完整可見，清單在下方需捲動。25 個餐點（轉盤一定存在）。
    const { page } = await ctx.launch({ meals: only('午餐', mealNames(25)), tab: '午餐', size: MIN_OUTER });
    await scrollToTop(page);

    const content = await contentSizeOf(page);
    const expected = expectedDiameter(content.width, content.height, false);
    const diameter = await wheelDiameter(page);
    expect(Math.abs(diameter - expected), `內容區 ${content.width}×${content.height}：轉盤 D 應為 ${expected}，實際 ${diameter}`).toBeLessThanOrEqual(1);

    // 第一屏：轉盤與轉盤按鈕（結果區）完整可見；清單最後一列在可視範圍外（需要捲動）
    expect(await inViewport(wheelOf(page)), '轉盤在第一屏完整可見').toBe(true);
    expect(await inViewport(anySpinButton(page)), '轉盤按鈕（結果區）在第一屏完整可見').toBe(true);
    expect(await inViewport(rowNamed(page, '餐點25')), '清單在下方，最後一列不在第一屏（需要捲動）').toBe(false);
    await expectNoHorizontalOverflow(page, '外框 480×600');
  });
});

// 額外
test('最小尺寸加紀錄提示列時轉盤縮小且提示列在版面流內', async () => {
  await runTest(async (ctx) => {
    // 錯誤表「最小尺寸＋紀錄提示列」：D = 240；提示列在版面流內，不蓋住按鈕。
    const { page } = await ctx.launch({
      meals: only('午餐', mealNames(25)),
      tab: '午餐',
      beforeLaunch: seedNoticeBar,
      faults: ['maplog-delete-prev'],
      size: MIN_OUTER,
    });
    const bar = noticeBarOf(page);
    await expect(bar, '紀錄提示列應出現（#24）').toBeVisible({ timeout: 10_000 });
    await scrollToTop(page);

    const content = await contentSizeOf(page);
    const expectedWith = expectedDiameter(content.width, content.height, true);
    const withBar = await wheelDiameter(page);
    expect(Math.abs(withBar - expectedWith), `有提示列：轉盤 D 應為 ${expectedWith}，實際 ${withBar}`).toBeLessThanOrEqual(1);

    // 提示列在版面流內：不是 fixed／absolute，且不與任何按鈕、分頁、轉盤重疊
    const placement = await bar.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const positions: string[] = [];
      for (let node: Element | null = el; node !== null && node !== document.body; node = node.parentElement) {
        positions.push(getComputedStyle(node).position);
      }
      const overlaps: string[] = [];
      for (const other of Array.from(document.querySelectorAll('button, [role="tab"], [aria-roledescription="轉盤"]'))) {
        if (el.contains(other)) continue;
        const o = other.getBoundingClientRect();
        if (o.width <= 1 || o.height <= 1) continue;
        const overlapW = Math.min(r.right, o.right) - Math.max(r.left, o.left);
        const overlapH = Math.min(r.bottom, o.bottom) - Math.max(r.top, o.top);
        if (overlapW > 1 && overlapH > 1) overlaps.push((other.getAttribute('aria-label') ?? other.textContent ?? '').trim().slice(0, 20));
      }
      return { positions, overlaps, bottom: r.bottom };
    });
    expect(placement.positions.filter((p) => p === 'fixed' || p === 'absolute'), '提示列在版面流內（不是浮在內容上的 toast）').toEqual([]);
    expect(placement.overlaps, '提示列不蓋住任何按鈕、分頁或轉盤').toEqual([]);
    const wheelBox = await boxOf(wheelOf(page), '轉盤');
    expect(placement.bottom, '提示列在轉盤上方（頁首下方、內容上方）').toBeLessThanOrEqual(wheelBox.top + 1);
    await expectNoHorizontalOverflow(page, '提示列出現時');

    // 關閉提示後轉盤回到沒有提示列的大小
    await bar.getByRole('button', { name: '關閉提示', exact: true }).click();
    await expect(bar).toBeHidden();
    await settleLayout(page);
    const expectedWithout = expectedDiameter(content.width, content.height, false);
    const withoutBar = await wheelDiameter(page);
    expect(Math.abs(withoutBar - expectedWithout), `關閉提示後：轉盤 D 應為 ${expectedWithout}，實際 ${withoutBar}`).toBeLessThanOrEqual(1);
    expect(withoutBar, '關閉提示後轉盤不應比有提示列時小').toBeGreaterThanOrEqual(withBar);
  });
});

// 額外
test('長名稱與很長的資料檔路徑不撐出水平捲軸', async () => {
  await runTest(async (ctx) => {
    // 錯誤表「長名稱與長路徑」：8 字名稱、很長的資料檔路徑 → 任意斷行，不撐出水平捲軸。
    const longNames = ['紅燒半筋半肉牛麵', 'WWWWWWWW', 'MMMMMMMM', '超級無敵大份量排'];
    const { app, page } = await ctx.launch({ meals: only('午餐', [...longNames, '牛肉麵', '滷肉飯', '排骨飯']), tab: '午餐', size: MIN_OUTER });
    await expectNoHorizontalOverflow(page, '外框 480×600、清單有 8 字名稱');
    for (const name of longNames) {
      const row = rowNamed(page, name);
      await row.first().scrollIntoViewIfNeeded();
      expect(await inViewport(row.first()), `「${name}」那一列完整落在視窗左右之內`).toBe(true);
    }
    await expect(page.getByRole('button', { name: '新增餐點', exact: true })).toBeVisible();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await scrollToTop(page);
    await anySpinButton(page).click();
    await waitForResult(page, 3000);
    await expectNoHorizontalOverflow(page, '結果卡顯示後');
    await applySize(app, page, { kind: 'content', width: 959, height: 720 });
    await expectNoHorizontalOverflow(page, '內容寬 959、清單有 8 字名稱');

    // 很長的資料檔路徑：餐點庫檔損毀 → 「讀不到你的餐點資料」畫面顯示資料檔位置（#25）
    const deep = ctx.makeDeepDir();
    const broken = await ctx.launch({
      meals: [],
      userDataDir: deep,
      mainScreen: false,
      beforeLaunch: (dir) => fs.writeFileSync(path.join(dir, MEALS_FILE), Buffer.from('{"version":1,"meals":[ 被改壞 {{{', 'utf8')),
      size: MIN_OUTER,
    });
    await expect(broken.page.getByText(READ_FAIL_TITLE, { exact: true })).toBeVisible();
    expect(deep.length, '測試資料：資料夾路徑很長').toBeGreaterThan(110);
    await settleLayout(broken.page);
    await expectNoHorizontalOverflow(broken.page, '外框 480×600、很長的資料檔路徑');
  });
});

// 額外
test('窄版頁首不固定且清單不內捲', async () => {
  await runTest(async (ctx) => {
    // 規則「窄版主畫面」：整頁一起垂直捲動、頁首不固定、清單面板不另外捲動且不顯示「還有 N 個，向下捲動」（避免巢狀捲動）。
    const names = mealNames(20);
    const { page } = await ctx.launch({ meals: only('午餐', names), tab: '午餐', size: MIN_OUTER });
    await scrollToTop(page);

    expect(await hasVerticalScroll(page), '窄版整頁有垂直捲動').toBe(true);
    await expect(page.getByText(/還有 \d+ 個，向下捲動/), '窄版清單不顯示「還有 N 個，向下捲動」').toHaveCount(0);
    await expect(page.getByRole('listitem').filter({ hasText: /餐點\d\d/ }), '清單全部列出').toHaveCount(20);

    // 從第一列到「同時包含面板標題與第一列」的最內層祖先之間，沒有任何元素自己在垂直捲動
    const nested = await page.getByText('午餐的餐點', { exact: true }).evaluate((heading) => {
      const row = document.querySelector('li, [role="listitem"]');
      if (row === null) return ['找不到清單列'];
      const found: string[] = [];
      let panel: Element | null = heading.parentElement;
      while (panel !== null && !panel.contains(row)) panel = panel.parentElement;
      for (let el: Element | null = row; el !== null; el = el.parentElement) {
        const overflowY = getComputedStyle(el).overflowY;
        if ((overflowY === 'auto' || overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 1) {
          found.push(`${el.tagName.toLowerCase()} 在內捲（scrollHeight ${el.scrollHeight} > clientHeight ${el.clientHeight}）`);
        }
        if (el === panel) break;
      }
      return found;
    });
    expect(nested, '清單面板（含面板內的捲動容器）不另外捲動').toEqual([]);

    // 最後一列捲得到；捲到底時頁首已被捲走（不固定），清單全部列出
    const last = rowNamed(page, names[19]);
    await last.scrollIntoViewIfNeeded();
    expect(await inViewport(last), '最後一列可捲到並完整可見').toBe(true);
    const state = await scrollState(page);
    expect(state.tabTop, `捲到清單底部時頁首（含分頁）已被捲出視窗上緣，實際分頁頂端 ${state.tabTop}`).toBeLessThan(0);
    await expect(page.getByText(/還有 \d+ 個，向下捲動/)).toHaveCount(0);
  });
});

// 額外
test('窄版結果區一律是精簡版', async () => {
  await runTest(async (ctx) => {
    // 規則「斷點與版面」：結果區在窄版一律是精簡版（#13：名稱 26px、「再轉一次」按鈕高 64）。
    const names = mealNames(12);
    const { page } = await ctx.launch({ meals: only('午餐', names), tab: '午餐', size: MIN_OUTER });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await scrollToTop(page);
    await anySpinButton(page).click();
    const result = await waitForResult(page, 3000);
    await page.waitForTimeout(300);

    const respin = page.getByRole('button', { name: RESPIN, exact: true });
    const respinBox = await boxOf(respin, '「再轉一次」按鈕');
    expect(Math.abs(respinBox.height - 64), `精簡版「再轉一次」按鈕高 64，實際 ${respinBox.height}`).toBeLessThanOrEqual(1);
    const sizes = await page.evaluate((name) => {
      const out: number[] = [];
      for (const element of Array.from(document.querySelectorAll('body *'))) {
        const own = Array.from(element.childNodes)
          .filter((node) => node.nodeType === Node.TEXT_NODE)
          .map((node) => node.textContent ?? '')
          .join('')
          .trim();
        if (own !== name) continue;
        if (element.closest('li, [role="listitem"], [role="dialog"], [role="tab"]')) continue;
        const style = getComputedStyle(element);
        if (style.visibility === 'hidden' || style.display === 'none') continue;
        if (element.getBoundingClientRect().width < 8) continue;
        out.push(parseFloat(style.fontSize));
      }
      return out;
    }, result.name);
    expect(sizes, `精簡版結果名稱 26px，實際候選字級 ${JSON.stringify(sizes)}`).toContain(26);
    expect(await inViewport(respin), '「再轉一次」在可視範圍').toBe(true);
  });
});

// 額外
test('使用系統原生標題列', async () => {
  await runTest(async (ctx) => {
    // 規則「最小視窗尺寸」：使用系統原生框線（標題列由 Windows 繪製），不使用 frame:false 或 titleBarOverlay。
    // 判讀：外框比內容區高（標題列的高度）。外框 480×600 對應內容區約 480×568（差約 32）。
    const { app } = await ctx.launch({ meals: [], size: MIN_OUTER });
    const sizes = await app.evaluate(({ BrowserWindow }) => {
      const win = BrowserWindow.getAllWindows()[0];
      return { outer: win.getSize(), content: win.getContentSize() };
    });
    expect(sizes.outer[1] - sizes.content[1], `外框高 ${sizes.outer[1]} 應大於內容區高 ${sizes.content[1]}（有系統標題列）`).toBeGreaterThan(0);
    expect(sizes.content[0], '內容區寬度不超過外框寬度').toBeLessThanOrEqual(sizes.outer[0]);
  });
});
