// QA 驗收測試：Issue #13 AC-1、AC-2、AC-3、AC-4、AC-6、AC-7、AC-8、AC-9、AC-10、AC-11、AC-13、AC-14
// （AC-5、AC-12 為單元測試，見 tests/acceptance/unit/wheel.test.ts）
// 依據：Issue #13「規則或規格」「錯誤與邊界情境」「驗收條件」「驗收測試」；
//       設計稿 docs/design/exports/01、03a–03d、04、40、41 與 docs/design/README.md §3.1、§3.3、§4.2、§8.3。
//
// 假設（Issue 未明確定義，採最保守寫法；見 QA 回報的「契約缺口」）：
//  - 啟動方式：經 support/hunger-app.ts 的 launchApp(plan)（契約 §9），每個測試使用全新的暫存 userData 目錄；
//    時段分頁沿用 #11（`getByRole('tab')`、以可見文字區分、面板標題「〇〇的餐點」）；
//    本檔驗收的是轉盤，不是新增：餐點以種子寫入（§9.3，種子的建立順序＝建立時間順序＝清單順序），啟動後以 plan 的 tab 停在要測的時段；
//    只有「不足 3 個到剛好 3 個」的逐步變化（AC-1）仍經畫面新增（沿用 #12 的對話框定位：dialog「新增餐點」、textbox「餐點名稱」、時段 checkbox、button「＋ 新增」）。
//    測試一律明確指定要測的時段分頁，不依賴開啟時的預選。
//  - 三個按鈕以名稱定位（getByRole('button')）：「轉盤！」（未轉過）、「轉動中…」（轉動中，停用）、「再轉一次」（有結果）。
//    「操作引導」按鈕沿用 #11 保留的頁首位置，名稱為「操作引導」。
//  - 結果（followups Q-14，契約 §7.5）：讀 `data-testid="result-announcer"` 元素的文字，恰好是「〇〇就吃：名稱」（全形冒號 U+FF1A）。
//    可見的結果卡以「〇〇就吃」文字與「完整名稱」元素（字級 ≥ 20px 的獨立文字元素）判讀。
//  - 轉盤扇區名稱：Issue 允許「Canvas fillText 或文字節點」，本檔假設為文字節點（DOM 內可定位的獨立文字元素，
//    不在清單列、對話框、分頁、按鈕、aria-live 區域內，字級 ≤ 20px、可見尺寸 ≥ 8×8）。
//    以文字元素的位置換算「自 12 點方向順時針的角度」：圓盤中心取同一圓盤上全部扇區名稱中心的重心
//    （三個餐點、名稱等長時就是圓心；AC-11 名稱長短不一，角度容許 ±35°）。
//    「結果扇區加粗框 5px、其他扇區淡化」無法在沒有 DOM 契約時斷言，不在本檔（見缺口表）。
//  - 結果區元素＝`data-testid="result-area"`（契約 §7.5：它就是「完整名稱元素」與「再轉一次」按鈕的最近共同祖先）；
//    寬版高 112、名稱 32px；精簡版高 104、名稱 26px、按鈕高 64。
//  - 轉動時間在 renderer 內以 performance.now() 量測（「轉盤！／再轉一次」被點擊 → 「再轉一次」按鈕出現），
//    避免把 Playwright 往返延遲算進去。
//  - 減少動畫以 `page.emulateMedia({ reducedMotion: 'reduce' })`；一般動畫明確設為 'no-preference'
//    （不受執行機器的系統設定影響）。離線以 `session.defaultSession.enableNetworkEmulation({ offline: true })`。
//  - 視窗尺寸：AC-13 要求「內容寬 1024」，以 `BrowserWindow.setContentSize(1024, 720)` 設定內容區（官方文件：
//    setContentSize 為網頁內容區尺寸；setSize 才是含框架的外框），並以 `window.innerWidth` 驗證結果。
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { LABELS, applySize, closeApp, dismissAnyPopup, forceNextResult, launchApp, skipOnboardingIfShown } from './support/hunger-app';
import type { Label, Launched, MealSeed } from './support/hunger-app';

const SPIN = '轉盤！';
const RESPIN = '再轉一次';
const SPINNING = '轉動中…';
const LOCK_MESSAGE = '轉盤停下後，才能切換時段或修改餐點';
const MEALS_FILE = 'hunger-meals.json';

// 三個名稱等長的餐點：圓盤中心可由三個扇區名稱的重心精確求得
const LUNCH = ['牛肉麵', '滷肉飯', '排骨飯'] as const;

function makeUserDataDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'hunger-e2e-'));
}

// 重開 App：沿用既有 userData 目錄、不重寫餐點庫（契約 §9.2.1：meals 未給 ＝ 不寫 hunger-meals.json，
// 此時 launchApp 要求搭配 mainScreen: false，所以 launchApp 不會替我們等主畫面、關彈窗、切分頁）。
// 這裡自己補上等價步驟（契約 §9.4）：等四個分頁 → 調成預設內容區 1280×800 → 略過引導（若有）→ 關掉開啟時的不足彈窗（若有）。
// 寫法同 persistence.spec.ts 的 reopenApp；不傳 meals 是重點（傳了會重寫種子，就測不到「重開後沒有任何紀錄」）。
async function reopenApp(userDataDir: string): Promise<Launched> {
  const launched = await launchApp({ userDataDir, mainScreen: false });
  try {
    await expect(launched.page.getByRole('tab')).toHaveCount(4);
    await applySize(launched.app, launched.page, { kind: 'content', width: 1280, height: 800 });
    const skipped = await skipOnboardingIfShown(launched.page, 1500);
    await dismissAnyPopup(launched.page, skipped ? 300 : 600);
  } catch (error) {
    await launched.app.close().catch(() => undefined);
    throw error;
  }
  return launched;
}

// 午餐三個餐點的種子（契約 §9.3）：本檔大部分測試只需要「午餐有三個餐點」這個前提，不是在驗收新增，所以直接寫入種子
const LUNCH_SEED: readonly MealSeed[] = LUNCH.map((name) => ({ name, periods: ['午餐'] }));

// ---------- 分頁與新增餐點（沿用 #11、#12 的假設） ----------

function tabOf(page: Page, label: Label): Locator {
  return page.getByRole('tab').filter({ hasText: label });
}

async function selectTab(page: Page, label: Label): Promise<void> {
  await tabOf(page, label).click();
  await expect(page.getByText(`${label}的餐點`, { exact: true })).toBeVisible();
}

function dialogOf(page: Page): Locator {
  return page.getByRole('dialog', { name: '新增餐點' });
}

async function addMealViaUi(page: Page, tab: Label, name: string, periods: readonly Label[]): Promise<void> {
  await selectTab(page, tab);
  await page.getByRole('button', { name: '新增餐點', exact: true }).click();
  const dialog = dialogOf(page);
  await expect(dialog).toBeVisible();
  await dialog.getByRole('textbox', { name: '餐點名稱' }).fill(name);
  for (const label of LABELS) {
    await dialog.getByRole('checkbox', { name: label, exact: true }).setChecked(periods.includes(label));
  }
  const add = dialog.getByRole('button', { name: /^[＋+]?\s*新增$/ });
  await expect(add).toBeEnabled();
  await add.click();
  await expect(dialog).toBeHidden();
}

// ---------- 轉盤控制項與結果 ----------

function buttonNamed(page: Page, name: string): Locator {
  return page.getByRole('button', { name, exact: true });
}

function anySpinButton(page: Page): Locator {
  return page.getByRole('button', { name: /^(轉盤！|再轉一次)$/ });
}

interface MealResult {
  label: string;
  name: string;
}

// result-announcer 必須同時帶 data-testid 與 aria-live="polite"（契約 §7.5：專用的 aria-live="polite" 元素）
const RESULT_ANNOUNCER_SELECTOR = '[data-testid="result-announcer"][aria-live="polite"]';

// 讀取 result-announcer 朗讀的結果「〇〇就吃：名稱」（契約 §7.5，全形冒號）；沒有結果時回傳 null
async function readResult(page: Page): Promise<MealResult | null> {
  const texts = await page
    .locator(RESULT_ANNOUNCER_SELECTOR)
    .evaluateAll((elements) => elements.map((element) => (element.textContent ?? '').trim()));
  for (const text of texts) {
    const match = /^(早餐|午餐|晚餐|宵夜)就吃：(.+)$/s.exec(text);
    if (match !== null) return { label: match[1], name: match[2].trim() };
  }
  return null;
}

async function waitForResult(page: Page, timeoutMs: number): Promise<MealResult> {
  const holder: { value: MealResult | null } = { value: null };
  await expect
    .poll(
      async () => {
        holder.value = await readResult(page);
        return holder.value !== null;
      },
      { timeout: timeoutMs, message: '應出現結果「〇〇就吃：名稱」' },
    )
    .toBe(true);
  if (holder.value === null) throw new Error('unreachable');
  return holder.value;
}

// 減少動畫下轉一次：結果在按下後立即出現（等 150ms 讓畫面更新；淡入 200ms 不影響朗讀內容）
async function spinInstant(page: Page): Promise<MealResult> {
  await anySpinButton(page).click();
  await waitForResult(page, 1000);
  await page.waitForTimeout(150);
  const result = await readResult(page);
  expect(result).not.toBeNull();
  if (result === null) throw new Error('unreachable');
  return result;
}

// 轉動狀態的量測探針（在 renderer 內以 performance.now() 計時，不含 Playwright 往返延遲）
interface Probe {
  clickAt: number | null;
  endAt: number | null;
  sawSpinning: boolean;
  results: string[];
}

async function installProbe(page: Page): Promise<void> {
  await page.evaluate(() => {
    interface InnerProbe {
      clickAt: number | null;
      endAt: number | null;
      sawSpinning: boolean;
      results: string[];
    }
    const w = window as unknown as {
      __qaProbe?: InnerProbe;
      __qaAbort?: AbortController;
      __qaObserver?: MutationObserver;
    };
    w.__qaAbort?.abort();
    w.__qaObserver?.disconnect();

    const probe: InnerProbe = { clickAt: null, endAt: null, sawSpinning: false, results: [] };
    w.__qaProbe = probe;
    const abort = new AbortController();
    w.__qaAbort = abort;

    const buttonTexts = (): string[] =>
      Array.from(document.querySelectorAll('button')).map((button) => (button.textContent ?? '').replace(/\s+/g, ''));

    // 第一次「轉盤！／再轉一次」被點擊的時間（capture：在 App 的處理器之前記錄）
    document.addEventListener(
      'click',
      (event) => {
        const button = (event.target as Element | null)?.closest('button') ?? null;
        const text = (button?.textContent ?? '').replace(/\s+/g, '');
        if (probe.clickAt === null && (text === '轉盤！' || text === '再轉一次')) probe.clickAt = performance.now();
      },
      { capture: true, signal: abort.signal },
    );

    const scan = (): void => {
      const texts = buttonTexts();
      const spinning = texts.includes('轉動中…');
      if (probe.clickAt !== null && spinning) probe.sawSpinning = true;
      const live = Array.from(document.querySelectorAll('[data-testid="result-announcer"][aria-live="polite"]'))
        .map((element) => (element.textContent ?? '').trim())
        .find((text) => text.includes('就吃'));
      if (live !== undefined && probe.results[probe.results.length - 1] !== live) probe.results.push(live);
      if (probe.clickAt !== null && probe.endAt === null && probe.sawSpinning && !spinning && texts.includes('再轉一次')) {
        probe.endAt = performance.now();
      }
    };
    const observer = new MutationObserver(scan);
    observer.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true });
    w.__qaObserver = observer;
  });
}

async function readProbe(page: Page): Promise<Probe> {
  return page.evaluate(() => (window as unknown as { __qaProbe: Probe }).__qaProbe);
}

// ---------- 轉盤扇區位置（文字節點假設） ----------

interface Point {
  x: number;
  y: number;
}

// 圓盤上各名稱的扇區文字中心；每個名稱應剛好有一個
async function sectorLabelPoints(page: Page, names: readonly string[]): Promise<Record<string, Point[]>> {
  return page.evaluate((wanted) => {
    const found: Record<string, { x: number; y: number }[]> = {};
    for (const name of wanted) found[name] = [];
    for (const element of Array.from(document.querySelectorAll('body *'))) {
      const own = Array.from(element.childNodes)
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent ?? '')
        .join('')
        .trim();
      if (!wanted.includes(own)) continue;
      // 清單列、對話框、分頁、按鈕、朗讀區域裡的同名文字不是扇區名稱
      if (element.closest('li, [role="listitem"], [role="dialog"], [role="tab"], [role="button"], button, [aria-live]')) continue;
      const style = getComputedStyle(element);
      if (style.visibility === 'hidden' || style.display === 'none') continue;
      if (parseFloat(style.fontSize) > 20) continue; // 結果卡的名稱（26／32px）不是扇區名稱
      const rect = element.getBoundingClientRect();
      if (rect.width < 8 || rect.height < 8) continue;
      found[own].push({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
    }
    return found;
  }, names);
}

// 各名稱的扇區中心線，自圓盤中心的 12 點方向起算的順時針角度（度，0–360）
async function sectorAngles(page: Page, names: readonly string[]): Promise<Record<string, number>> {
  const points = await sectorLabelPoints(page, names);
  const single: Point[] = [];
  for (const name of names) {
    expect(points[name], `圓盤上應剛好有一個「${name}」的扇區名稱（可見、不在清單與結果卡內）`).toHaveLength(1);
    single.push(points[name][0]);
  }
  const center = {
    x: single.reduce((sum, p) => sum + p.x, 0) / single.length,
    y: single.reduce((sum, p) => sum + p.y, 0) / single.length,
  };
  const angles: Record<string, number> = {};
  names.forEach((name, i) => {
    const degrees = (Math.atan2(single[i].x - center.x, -(single[i].y - center.y)) * 180) / Math.PI;
    angles[name] = (degrees + 360) % 360;
  });
  return angles;
}

function circularDistance(a: number, b: number): number {
  const diff = Math.abs(a - b) % 360;
  return Math.min(diff, 360 - diff);
}

// 結果扇區的中心線對準 12 點方向的指針（容許 ±6°，涵蓋文字與像素取整的誤差）
async function expectResultSectorAtPointer(page: Page, names: readonly string[], resultName: string): Promise<void> {
  const angles = await sectorAngles(page, names);
  expect(circularDistance(angles[resultName], 0), `結果「${resultName}」的扇區中心應對準 12 點，實際 ${angles[resultName].toFixed(1)}°`).toBeLessThanOrEqual(6);
}

// ---------- 結果區版面量測 ----------

interface RegionMetrics {
  regionWidth: number;
  regionHeight: number;
  nameFontSize: number;
  nameWidth: number;
  nameHeight: number;
  nameTruncated: boolean;
  nameRight: number;
  nameLeft: number;
  buttonLeft: number;
  buttonRight: number;
  buttonHeight: number;
  regionLeft: number;
  regionRight: number;
  regionOverflowsX: boolean; // 結果區內容是否橫向溢出（不量文件層級；主畫面窄版水平捲軸屬 #27）
  wheelRight: number | null; // 轉盤元素右緣（找不到轉盤為 null）
  viewportWidth: number;
}

// 找到「完整名稱元素」（字級 ≥ 20px、不在清單列內）與「再轉一次」按鈕，量測結果區（契約 §7.5：data-testid="result-area"，必須同時包含兩者）
async function regionMetrics(page: Page, name: string): Promise<RegionMetrics | null> {
  return page.evaluate((wantedName) => {
    const nameElement = Array.from(document.querySelectorAll('body *')).find((element) => {
      const own = Array.from(element.childNodes)
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent ?? '')
        .join('')
        .trim();
      if (own !== wantedName) return false;
      if (element.closest('li, [role="listitem"], [role="dialog"], [role="tab"]')) return false;
      return parseFloat(getComputedStyle(element).fontSize) >= 20 && element.getBoundingClientRect().width > 0;
    });
    const button = Array.from(document.querySelectorAll('button')).find(
      (candidate) => (candidate.textContent ?? '').replace(/\s+/g, '') === '再轉一次',
    );
    if (nameElement === undefined || button === undefined) return null;
    const region = document.querySelector('[data-testid="result-area"]');
    if (region === null || !region.contains(nameElement) || !region.contains(button)) return null;

    const regionRect = region.getBoundingClientRect();
    const nameRect = nameElement.getBoundingClientRect();
    const buttonRect = button.getBoundingClientRect();
    const nameStyle = getComputedStyle(nameElement);
    const wheel = document.querySelector('[aria-roledescription="轉盤"]');
    return {
      regionWidth: regionRect.width,
      regionHeight: regionRect.height,
      nameFontSize: parseFloat(nameStyle.fontSize),
      nameWidth: nameRect.width,
      nameHeight: nameRect.height,
      nameTruncated:
        nameStyle.textOverflow === 'ellipsis' ||
        (nameElement.clientWidth > 0 && nameElement.scrollWidth > nameElement.clientWidth + 1),
      nameRight: nameRect.right,
      nameLeft: nameRect.left,
      buttonLeft: buttonRect.left,
      buttonRight: buttonRect.right,
      buttonHeight: buttonRect.height,
      regionLeft: regionRect.left,
      regionRight: regionRect.right,
      regionOverflowsX: region.scrollWidth > region.clientWidth + 1,
      wheelRight: wheel === null ? null : wheel.getBoundingClientRect().right,
      viewportWidth: window.innerWidth,
    };
  }, name);
}

// 用減少動畫指定結果轉一次（契約 §4.4、followups Q-18）：目前時段共 n 個餐點、要轉到第 k 個（0 起算、依建立順序），
// 以共用模組的 forceNextResult(page, k, n) 替換 Math.random；轉出的名稱必須是 wanted（依種子順序算出的那個餐點）。
async function spinForced(page: Page, k: number, n: number, wanted: string): Promise<void> {
  await forceNextResult(page, k, n);
  const result = await spinInstant(page);
  expect(result.name, `指定第 ${k + 1}／${n} 個，應轉出「${wanted}」`).toBe(wanted);
}

// ---------- 資料目錄快照（AC-7） ----------

// 根目錄下「像是 App 自己寫的檔案」（含餐點庫、暫存檔、備份）：以副檔名判斷，不含 Chromium 的內部目錄
const APP_FILE_PATTERN = /\.(json|jsonl|ndjson|log|txt|csv|sqlite|db|tmp|bak|old)$/i;

function rootAppFiles(dir: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isFile() || !APP_FILE_PATTERN.test(entry.name)) continue;
    result[entry.name] = crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, entry.name))).digest('hex');
  }
  return result;
}

// 遞迴找出內容含有任一指定字串（UTF-8 或 UTF-16LE）的檔案（餐點庫本身除外）；讀不到的檔案略過
function filesContaining(root: string, needles: readonly string[]): string[] {
  const patterns = needles.flatMap((needle) => [Buffer.from(needle, 'utf8'), Buffer.from(needle, 'utf16le')]);
  const found: string[] = [];
  const walk = (dir: string): void => {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile() && !(dir === root && entry.name === MEALS_FILE)) {
        try {
          const content = fs.readFileSync(full);
          if (patterns.some((pattern) => content.includes(pattern))) found.push(path.relative(root, full));
        } catch {
          // 被 Chromium 鎖住或無法讀取的檔案略過
        }
      }
    }
  };
  walk(root);
  return found.sort();
}

interface RendererStorage {
  local: [string, string][];
  session: [string, string][];
  indexedDb: string[];
}

async function readRendererStorage(page: Page): Promise<RendererStorage> {
  return page.evaluate(async () => {
    let local: [string, string][] = [];
    let session: [string, string][] = [];
    let indexedDb: string[] = [];
    try {
      local = Object.entries(localStorage).sort(([a], [b]) => a.localeCompare(b));
      session = Object.entries(sessionStorage).sort(([a], [b]) => a.localeCompare(b));
      indexedDb = (await indexedDB.databases()).map((database) => database.name ?? '').sort();
    } catch {
      // 不能使用儲存空間時視為沒有資料
    }
    return { local, session, indexedDb };
  });
}

// ---------- 測試 ----------

test('三個以上餐點可轉並顯示一個結果', async () => {
  const launched = await launchApp({ meals: [] });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    await selectTab(page, '午餐');

    // 不足 3 個（N = 0、1、2）：「轉盤！」停用，按了也不會開始轉動（原因文字屬 #14，不在此檔）
    for (let count = 0; count < 3; count++) {
      const spin = buttonNamed(page, SPIN);
      await expect(spin, `午餐 ${count} 個時「轉盤！」應停用`).toBeDisabled();
      await expect(spin).toHaveJSProperty('disabled', true);
      await spin.click({ force: true });
      await page.waitForTimeout(200);
      await expect(buttonNamed(page, SPINNING)).toHaveCount(0);
      expect(await readResult(page)).toBeNull();
      if (count < 2) await addMealViaUi(page, '午餐', LUNCH[count], ['午餐']);
    }
    // 剛好 3 個：可以轉
    await addMealViaUi(page, '午餐', LUNCH[2], ['午餐']);
    await selectTab(page, '午餐');
    const spin = buttonNamed(page, SPIN);
    await expect(spin).toBeEnabled();

    // 未轉過：結果區的佔位文字（設計稿 01）
    await expect(page.getByText('還沒有結果', { exact: true })).toBeVisible();
    expect(await readResult(page)).toBeNull();

    await spin.click();
    // 轉動中：按鈕原地變成「轉動中…」並停用
    await expect(buttonNamed(page, SPINNING)).toBeVisible();
    await expect(buttonNamed(page, SPINNING)).toBeDisabled();
    // 轉動期間不顯示結果
    expect(await readResult(page)).toBeNull();

    // 結束後顯示結果：〇〇就吃 + 一個餐點的完整名稱
    const result = await waitForResult(page, 6000);
    expect(result.label).toBe('午餐');
    expect(LUNCH as readonly string[]).toContain(result.name);
    // 朗讀元素必須是專用的 aria-live="polite" 元素（契約 §7.5）
    await expect(page.getByTestId('result-announcer')).toHaveAttribute('aria-live', 'polite');
    await expect(page.getByText('午餐就吃', { exact: true })).toBeVisible();
    await expect(buttonNamed(page, RESPIN)).toBeVisible();
    await expect(buttonNamed(page, SPIN)).toHaveCount(0);
    await expect(buttonNamed(page, SPINNING)).toHaveCount(0);

    // 結果卡（寬版）：高 112、完整名稱 32px，名稱沒有被截斷
    const metrics = await regionMetrics(page, result.name);
    expect(metrics, '應找得到結果卡上的完整名稱與「再轉一次」按鈕').not.toBeNull();
    if (metrics === null) throw new Error('unreachable');
    expect(metrics.regionWidth).toBeGreaterThanOrEqual(700);
    expect(Math.abs(metrics.regionHeight - 112)).toBeLessThanOrEqual(1);
    expect(metrics.nameFontSize).toBe(32);
    expect(metrics.nameTruncated).toBe(false);

    // 轉盤上該扇區中心停在指針下（淡入 200ms 結束後再量）
    await page.waitForTimeout(400);
    await expectResultSectorAtPointer(page, LUNCH, result.name);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('結果只來自勾選目前時段的餐點', async () => {
  test.setTimeout(120_000);
  const launched = await launchApp({
    meals: [...LUNCH_SEED, { name: '鍋貼', periods: ['晚餐'] }],
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    await page.emulateMedia({ reducedMotion: 'reduce' });
    // 午餐 A、B、C；晚餐另有只勾晚餐的 D（種子；啟動後停在午餐）

    const seen: string[] = [];
    for (let i = 0; i < 30; i++) {
      const result = await spinInstant(page);
      expect(result.label, `第 ${i + 1} 次`).toBe('午餐');
      expect(LUNCH as readonly string[], `第 ${i + 1} 次的結果「${result.name}」`).toContain(result.name);
      expect(result.name).not.toBe('鍋貼');
      seen.push(result.name);
    }
    // 30 次都轉到同一個的機率約 1e-14：若全部相同，代表亂數沒有真的在選
    expect(new Set(seen).size, `30 次結果：${seen.join('、')}`).toBeGreaterThanOrEqual(2);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('轉動中再按不會開始第二次轉動', async () => {
  const launched = await launchApp({ meals: LUNCH_SEED, tab: '午餐' });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    await installProbe(page);

    // 以鍵盤開始轉動（焦點在「轉盤！」按鈕上按 Enter）
    await buttonNamed(page, SPIN).focus();
    await page.keyboard.press('Enter');
    const spinning = buttonNamed(page, SPINNING);
    await expect(spinning).toBeVisible();
    await expect(spinning).toBeDisabled();
    await expect(spinning).toHaveJSProperty('disabled', true);

    // 轉動中再按：滑鼠點在按鈕原位、Enter、Space、再點一次
    const box = await spinning.boundingBox();
    expect(box).not.toBeNull();
    if (box === null) throw new Error('unreachable');
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    await page.mouse.click(cx, cy);
    await page.keyboard.press('Enter');
    await page.keyboard.press('Space');
    await page.mouse.dblclick(cx, cy);

    // 約 1 秒後仍在第一次轉動：按鈕維持「轉動中…」停用，還沒有結果
    await page.waitForTimeout(500);
    await expect(spinning).toBeVisible();
    await expect(spinning).toBeDisabled();
    expect(await readResult(page)).toBeNull();

    // 停下後只有一個結果；總時間沒有被第二次轉動拉長
    const result = await waitForResult(page, 6000);
    expect(LUNCH as readonly string[]).toContain(result.name);
    await expect(buttonNamed(page, RESPIN)).toBeVisible();
    // 結果停下後再多等一會，確認沒有第二個結果冒出來
    await page.waitForTimeout(1500);
    const probe = await readProbe(page);
    expect(probe.sawSpinning).toBe(true);
    expect(probe.endAt, '應已偵測到轉動結束').not.toBeNull();
    expect(probe.clickAt, '應已偵測到第一次點擊').not.toBeNull();
    if (probe.endAt === null || probe.clickAt === null) throw new Error('unreachable');
    expect(probe.endAt - probe.clickAt, '從按下到停下的時間（第二次轉動會拉長到約 6 秒）').toBeLessThanOrEqual(3400);
    expect(probe.results, '整個過程中朗讀的結果只能有一個').toHaveLength(1);
    expect(await readResult(page)).toEqual(result);
    await expect(buttonNamed(page, SPINNING)).toHaveCount(0);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('再轉一次可以無限次重轉', async () => {
  test.setTimeout(120_000);
  const launched = await launchApp({ meals: LUNCH_SEED, tab: '午餐' });
  let cleanupError: unknown;
  try {
    const { page } = launched;

    // 第一次（一般動畫）
    await buttonNamed(page, SPIN).click();
    const first = await waitForResult(page, 6000);
    expect(LUNCH as readonly string[]).toContain(first.name);

    // 再轉一次（一般動畫）：重新轉動，從目前角度起算，一樣約 3 秒
    await expect(buttonNamed(page, RESPIN)).toBeVisible();
    await installProbe(page);
    await buttonNamed(page, RESPIN).click();
    await expect(buttonNamed(page, SPINNING)).toBeVisible();
    await expect(buttonNamed(page, SPINNING)).toBeDisabled();
    await expect(buttonNamed(page, RESPIN)).toBeVisible({ timeout: 6000 });
    const probe = await readProbe(page);
    expect(probe.clickAt).not.toBeNull();
    expect(probe.endAt).not.toBeNull();
    if (probe.clickAt === null || probe.endAt === null) throw new Error('unreachable');
    expect(probe.endAt - probe.clickAt).toBeGreaterThanOrEqual(2800);
    expect(probe.endAt - probe.clickAt).toBeLessThanOrEqual(3400);
    const second = await readResult(page);
    expect(second).not.toBeNull();
    expect(LUNCH as readonly string[]).toContain(second?.name ?? '');

    // 次數不限：減少動畫下再連續轉 40 次，每次都能轉、都在三個餐點之內
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const results: string[] = [second?.name ?? ''];
    for (let i = 0; i < 40; i++) {
      const result = await spinInstant(page);
      expect(LUNCH as readonly string[], `第 ${i + 3} 次`).toContain(result.name);
      results.push(result.name);
      await expect(buttonNamed(page, RESPIN)).toBeEnabled();
    }
    // 新結果可以與上次相同（不排除最近結果）：連續 41 次都不重複的機率約 1e-7
    const hasRepeat = results.some((name, i) => i > 0 && name === results[i - 1]);
    expect(hasRepeat, `連續結果：${results.join('、')}`).toBe(true);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('離線時轉盤正常', async () => {
  const launched = await launchApp({ meals: LUNCH_SEED, tab: '午餐' });
  let cleanupError: unknown;
  try {
    const { app, page } = launched;

    // 對 session.defaultSession 啟用離線網路模擬
    await app.evaluate(({ session }) => {
      session.defaultSession.enableNetworkEmulation({ offline: true });
    });

    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });

    await installProbe(page);
    await buttonNamed(page, SPIN).click();
    await expect(buttonNamed(page, SPINNING)).toBeVisible();
    const result = await waitForResult(page, 6000);
    expect(LUNCH as readonly string[]).toContain(result.name);
    await expect(buttonNamed(page, RESPIN)).toBeVisible();

    // 沒有額外等待：仍是約 3 秒
    const probe = await readProbe(page);
    if (probe.clickAt === null || probe.endAt === null) throw new Error('沒有量到轉動時間');
    expect(probe.endAt - probe.clickAt).toBeGreaterThanOrEqual(2800);
    expect(probe.endAt - probe.clickAt).toBeLessThanOrEqual(3400);
    // 沒有錯誤
    expect(errors).toEqual([]);
    // 離線下再轉一次也正常
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const again = await spinInstant(page);
    expect(LUNCH as readonly string[]).toContain(again.name);
    expect(errors).toEqual([]);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('轉盤與重轉不寫入任何紀錄', async () => {
  test.setTimeout(120_000);
  const userDataDir = makeUserDataDir();
  let first: Launched | null = null;
  let second: Launched | null = null;
  let cleanupError: unknown;
  try {
    first = await launchApp({ userDataDir, meals: LUNCH_SEED, tab: '午餐' });
    const { page } = first;
    // 餐點庫已由種子寫入
    expect(fs.existsSync(path.join(userDataDir, MEALS_FILE)), '應有資料檔').toBe(true);
    await page.waitForTimeout(500);

    // 轉盤前的快照：根目錄的 App 檔案（含餐點庫）、renderer 儲存空間
    const filesBefore = rootAppFiles(userDataDir);
    expect(Object.keys(filesBefore)).toContain(MEALS_FILE);
    const storageBefore = await readRendererStorage(page);
    const namesBefore = filesContaining(userDataDir, LUNCH);

    // 轉盤與重轉很多次（一次一般動畫、其餘減少動畫），不點擊結果
    const seenNames = new Set<string>();
    await buttonNamed(page, SPIN).click();
    seenNames.add((await waitForResult(page, 6000)).name);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (let i = 0; i < 15; i++) seenNames.add((await spinInstant(page)).name);
    await page.waitForTimeout(500);

    // 關閉 App 之後再比對（Chromium 在關閉時才會把內部檔案寫完、釋放檔案鎖）
    const storageAfter = await readRendererStorage(page);
    expect(storageAfter, 'localStorage、sessionStorage、IndexedDB 不得因轉盤而變動').toEqual(storageBefore);
    await first.app.close();
    first = null;

    // 資料目錄：App 檔案的清單與內容完全不變（餐點庫位元組相同、沒有新增任何紀錄檔）
    expect(rootAppFiles(userDataDir)).toEqual(filesBefore);
    // 任何其他檔案（含 Chromium 的儲存空間）都沒有因為轉盤而多出餐點名稱
    const namesAfter = filesContaining(userDataDir, LUNCH);
    expect(namesAfter.filter((file) => !namesBefore.includes(file))).toEqual([]);

    // 重新開啟：所有時段回到尚未轉過，沒有結果、沒有歷史畫面
    second = await reopenApp(userDataDir);
    const reopened = second.page;
    await selectTab(reopened, '午餐');
    await expect(buttonNamed(reopened, SPIN)).toBeVisible();
    await expect(buttonNamed(reopened, SPIN)).toBeEnabled();
    await expect(buttonNamed(reopened, RESPIN)).toHaveCount(0);
    await expect(reopened.getByText('還沒有結果', { exact: true })).toBeVisible();
    expect(await readResult(reopened)).toBeNull();
    for (const label of LABELS) {
      await selectTab(reopened, label);
      expect(await readResult(reopened), `${label}不應有結果`).toBeNull();
    }
    await expect(reopened.getByText(/歷史|轉盤結果|轉過/)).toHaveCount(0);
  } finally {
    const closers: Promise<unknown>[] = [];
    if (first !== null) closers.push(first.app.close().catch(() => undefined));
    if (second !== null) closers.push(second.app.close().catch(() => undefined));
    await Promise.all(closers);
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    } catch (error) {
      console.warn(`清理暫存目錄失敗：${userDataDir}`, error);
      cleanupError = error;
    }
  }
  if (cleanupError) throw cleanupError;
});

test('一般動畫約三秒且無跳過方式', async () => {
  const launched = await launchApp({ meals: LUNCH_SEED, tab: '午餐' });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    await installProbe(page);

    // 畫面上沒有任何「跳過」的控制項（按鈕、連結、核取方塊、帶 aria-label／title 的元素）
    const skipControls = await page.evaluate(() =>
      Array.from(document.querySelectorAll('button, a, input, select, [role], [aria-label], [title]'))
        .map((element) =>
          [element.textContent, element.getAttribute('aria-label'), element.getAttribute('title')].filter(Boolean).join(' '),
        )
        .filter((text) => /跳過|略過|skip/i.test(text)),
    );
    expect(skipControls).toEqual([]);

    await buttonNamed(page, SPIN).click();
    await expect(buttonNamed(page, SPINNING)).toBeVisible();

    // 轉動期間試著跳過：Escape、Enter、Space、點轉盤按鈕、點轉盤舞台、連點
    const viewport = await page.evaluate(() => ({ width: window.innerWidth, height: window.innerHeight }));
    const box = await buttonNamed(page, SPINNING).boundingBox();
    expect(box).not.toBeNull();
    if (box === null) throw new Error('unreachable');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Space');
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.click(viewport.width * 0.3, viewport.height * 0.45);
    await page.mouse.dblclick(viewport.width * 0.3, viewport.height * 0.45);

    // 約 1 秒時還在轉；約 2 秒時還在轉（沒有被跳過）
    await page.waitForTimeout(800);
    await expect(buttonNamed(page, SPINNING)).toBeVisible();
    expect(await readResult(page)).toBeNull();
    await page.waitForTimeout(800);
    await expect(buttonNamed(page, SPINNING)).toBeVisible();
    expect(await readResult(page)).toBeNull();

    // 約 3 秒後停下並顯示結果（容許 2.8–3.4 秒）
    const result = await waitForResult(page, 6000);
    expect(LUNCH as readonly string[]).toContain(result.name);
    await expect(buttonNamed(page, RESPIN)).toBeVisible();
    const probe = await readProbe(page);
    if (probe.clickAt === null || probe.endAt === null) throw new Error('沒有量到轉動時間');
    const seconds = (probe.endAt - probe.clickAt) / 1000;
    expect(seconds, `轉動時間 ${seconds.toFixed(2)} 秒`).toBeGreaterThanOrEqual(2.8);
    expect(seconds, `轉動時間 ${seconds.toFixed(2)} 秒`).toBeLessThanOrEqual(3.4);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('減少動畫時直接顯示結果', async () => {
  const launched = await launchApp({ meals: LUNCH_SEED, tab: '午餐' });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await installProbe(page);

    for (let i = 0; i < 6; i++) {
      await anySpinButton(page).click();
      let result: MealResult;
      if (i === 0) {
        // 第一次：按下後 1 秒內就出現結果（不是 3 秒）
        result = await waitForResult(page, 1000);
      } else {
        // 之後每次畫面上本來就有上一次的結果：等 500ms 後讀取新的結果
        await page.waitForTimeout(500);
        const current = await readResult(page);
        expect(current, `第 ${i + 1} 次按下後 500ms 應已有結果`).not.toBeNull();
        if (current === null) throw new Error('unreachable');
        result = current;
      }
      expect(result.label).toBe('午餐');
      expect(LUNCH as readonly string[]).toContain(result.name);
      await expect(buttonNamed(page, RESPIN)).toBeVisible();
      // 圓盤直接顯示在結果位置：結果扇區的中心線在指針下；結果沒有再變動
      await page.waitForTimeout(500);
      expect(await readResult(page), `第 ${i + 1} 次的結果不應再變動`).toEqual(result);
      await expectResultSectorAtPointer(page, LUNCH, result.name);
    }
    // 沒有出現過「轉動中…」（不播放轉動動畫）
    const probe = await readProbe(page);
    expect(probe.sawSpinning).toBe(false);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('轉動中時段分頁新增與操作引導皆停用', async () => {
  const launched = await launchApp({ meals: LUNCH_SEED, tab: '午餐' });
  let cleanupError: unknown;
  try {
    const { page } = launched;

    const addTrigger = page.getByRole('button', { name: '新增餐點', exact: true });
    const guide = page.getByRole('button', { name: '操作引導', exact: true });
    await expect(addTrigger).toBeEnabled();
    await expect(guide).toBeEnabled();
    for (const label of LABELS) await expect(tabOf(page, label)).toBeEnabled();
    await expect(page.getByText(LOCK_MESSAGE, { exact: true })).toHaveCount(0);

    // 取得各控制項位置後開始轉動（轉動期間要盡快完成所有嘗試，轉動只有 3 秒）
    const pointOf = async (locator: Locator): Promise<Point> => {
      const box = await locator.boundingBox();
      expect(box).not.toBeNull();
      if (box === null) throw new Error('unreachable');
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    };
    const tabPoints: Record<string, Point> = {};
    for (const label of LABELS) tabPoints[label] = await pointOf(tabOf(page, label));
    const addPoint = await pointOf(addTrigger);
    const guidePoint = await pointOf(guide);

    await buttonNamed(page, SPIN).click();
    await expect(buttonNamed(page, SPINNING)).toBeVisible();

    // 狀態：全部停用，結果區左側顯示提示文字
    for (const label of LABELS) await expect(tabOf(page, label), `${label}分頁`).toBeDisabled();
    await expect(addTrigger).toBeDisabled();
    await expect(guide).toBeDisabled();
    await expect(page.getByText(LOCK_MESSAGE, { exact: true })).toBeVisible();

    // 行為：點時段分頁、方向鍵、點「新增餐點」、點「操作引導」都不會發生
    for (const label of LABELS) await page.mouse.click(tabPoints[label].x, tabPoints[label].y);
    // 試著讓目前的分頁取得焦點再按方向鍵（停用的分頁取不到焦點時，等於在別處按方向鍵）
    await tabOf(page, '午餐').focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowRight');
    await page.mouse.click(addPoint.x, addPoint.y);
    await page.mouse.click(guidePoint.x, guidePoint.y);

    // 嘗試完之後轉盤還在轉（確認以上嘗試都發生在轉動期間）
    await expect(buttonNamed(page, SPINNING)).toBeVisible();
    await expect(page.getByText('午餐的餐點', { exact: true })).toBeVisible();
    for (const other of LABELS) {
      if (other !== '午餐') await expect(page.getByText(`${other}的餐點`, { exact: true })).toHaveCount(0);
    }
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(await readResult(page)).toBeNull();

    // 停下並顯示結果後，才恢復可操作
    const result = await waitForResult(page, 6000);
    expect(result.label).toBe('午餐');
    await expect(buttonNamed(page, RESPIN)).toBeVisible();
    for (const label of LABELS) await expect(tabOf(page, label), `${label}分頁`).toBeEnabled();
    await expect(addTrigger).toBeEnabled();
    await expect(guide).toBeEnabled();
    await expect(page.getByText(LOCK_MESSAGE, { exact: true })).toHaveCount(0);

    // 停下後可以正常切換時段
    await selectTab(page, '晚餐');
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('轉盤扇區依建立時間順時針排列', async () => {
  // 依序建立「蛋餅」「飯糰」「三明治」並都勾早餐（種子的建立順序＝清單順序）
  const names = ['蛋餅', '飯糰', '三明治'] as const;
  const launched = await launchApp({ meals: names.map((name) => ({ name, periods: ['早餐'] })), tab: '早餐' });
  let cleanupError: unknown;
  try {
    const { page } = launched;

    // 自 12 點方向順時針：第 i 格的中心線在 (i + 0.5) × 120°（轉盤尚未轉動）
    const angles = await sectorAngles(page, names);
    const clockwise = [...names].sort((a, b) => angles[a] - angles[b]);
    expect(clockwise, `各扇區角度：${JSON.stringify(angles)}`).toEqual([...names]);
    names.forEach((name, i) => {
      const expected = (i + 0.5) * 120;
      expect(circularDistance(angles[name], expected), `「${name}」應在約 ${expected}°，實際 ${angles[name].toFixed(1)}°`).toBeLessThanOrEqual(35);
    });
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('結果區寬度小於 700 時改用精簡版', async () => {
  test.setTimeout(120_000);
  const longName = '紅燒半筋半肉牛麵'; // 8 字
  const launched = await launchApp({ meals: [longName, '滷肉飯', '排骨飯'].map((name) => ({ name, periods: ['午餐'] })), tab: '午餐' });
  let cleanupError: unknown;
  try {
    const { app, page } = launched;
    await page.emulateMedia({ reducedMotion: 'reduce' });

    // 對照組：預設視窗（結果區寬度 ≥ 700）用寬版，高 112、名稱 32px
    // 午餐 3 個，8 字名稱是建立順序第 1 個（k＝0、n＝3）
    await spinForced(page, 0, 3, longName);
    await page.waitForTimeout(300);
    const wide = await regionMetrics(page, longName);
    expect(wide, '寬版：應找得到結果卡與「再轉一次」按鈕').not.toBeNull();
    if (wide === null) throw new Error('unreachable');
    expect(wide.regionWidth).toBeGreaterThanOrEqual(700);
    expect(Math.abs(wide.regionHeight - 112)).toBeLessThanOrEqual(1);
    expect(wide.nameFontSize).toBe(32);

    // 把視窗內容寬調成 1024（轉盤舞台約 612，結果區 < 700）
    await app.evaluate(({ BrowserWindow }) => {
      BrowserWindow.getAllWindows()[0].setContentSize(1024, 720);
    });
    await expect.poll(() => page.evaluate(() => window.innerWidth), { message: '視窗內容寬應為 1024' }).toBe(1024);

    // 轉出 8 字名稱
    await spinForced(page, 0, 3, longName);
    await page.waitForTimeout(400);

    const compact = await regionMetrics(page, longName);
    expect(compact, '精簡版：應找得到結果卡與「再轉一次」按鈕').not.toBeNull();
    if (compact === null) throw new Error('unreachable');
    // 結果區寬度 < 700 → 精簡版：高 104、名稱 26px、右側按鈕 64 高
    expect(compact.regionWidth).toBeLessThan(700);
    expect(Math.abs(compact.regionHeight - 104), `精簡版結果區高度 ${compact.regionHeight}`).toBeLessThanOrEqual(1);
    expect(compact.nameFontSize).toBe(26);
    expect(Math.abs(compact.buttonHeight - 64)).toBeLessThanOrEqual(1);
    // 8 字名稱完整顯示：單行、沒有省略、寬度約 8 × 26 = 208，且在結果區之內
    expect(compact.nameTruncated).toBe(false);
    expect(compact.nameWidth).toBeGreaterThanOrEqual(8 * 26 - 2);
    expect(compact.nameHeight).toBeLessThanOrEqual(26 * 1.6);
    expect(compact.nameLeft).toBeGreaterThanOrEqual(compact.regionLeft - 0.5);
    expect(compact.nameRight).toBeLessThanOrEqual(compact.regionRight + 0.5);
    // 名稱與「再轉一次」不重疊，按鈕也沒有超出結果區
    expect(compact.nameRight).toBeLessThanOrEqual(compact.buttonLeft + 0.5);
    expect(compact.buttonRight).toBeLessThanOrEqual(compact.regionRight + 0.5);
    // 沒有水平溢出：只量結果區與轉盤（主畫面窄版的文件層級水平捲軸屬 #27，Amber 2026-12-30 裁決，不在本檔量）
    expect(compact.regionOverflowsX, '結果區內容不得橫向溢出').toBe(false);
    expect(compact.regionRight, '結果區不得超出視窗寬').toBeLessThanOrEqual(compact.viewportWidth + 0.5);
    expect(compact.wheelRight, '應找得到轉盤').not.toBeNull();
    expect(compact.wheelRight ?? Infinity, '轉盤不得超出視窗寬').toBeLessThanOrEqual(compact.viewportWidth + 0.5);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

// AC-14（U-10，契約 §7.4）：寫字模式轉盤根元素的 aria-label 為「〇〇轉盤，N 個餐點」，不含方向鍵提示，tabindex 為 -1。
// 種子建立「蛋餅」「飯糰」「三明治」（建立順序＝清單順序）；「再新增一個」是受測行為（數量即時更新），所以經畫面新增。
test('寫字模式轉盤的 aria-label 為時段與餐點數', async () => {
  const launched = await launchApp({
    meals: ['蛋餅', '飯糰', '三明治'].map((name) => ({ name, periods: ['早餐'] })),
    tab: '早餐',
  });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    const wheel = page.locator('[aria-roledescription="轉盤"]');
    const sectorLabels = page.getByTestId('wheel-sector-label');

    // 3 個餐點、轉盤直徑夠大 → 寫字模式（扇區名稱以 DOM 文字節點呈現，契約 §7.4）
    await expect(wheel).toHaveCount(1);
    await expect(sectorLabels, '三個餐點應為寫字模式').toHaveCount(3);
    await expect(wheel).toHaveAttribute('role', 'group');
    await expect(wheel).toHaveAttribute('aria-label', '早餐轉盤，3 個餐點');
    expect(await wheel.getAttribute('aria-label'), '寫字模式不含方向鍵提示').not.toContain('用左右方向鍵查看名稱');
    await expect(wheel).toHaveAttribute('tabindex', '-1');

    // 再新增一個勾早餐的餐點 → 數量即時更新為 4（仍是寫字模式）
    await addMealViaUi(page, '早餐', '燒餅', ['早餐']);
    await expect(wheel).toHaveAttribute('aria-label', '早餐轉盤，4 個餐點');
    expect(await wheel.getAttribute('aria-label'), '寫字模式不含方向鍵提示').not.toContain('用左右方向鍵查看名稱');
    await expect(wheel).toHaveAttribute('tabindex', '-1');
    await expect(sectorLabels, '四個餐點仍為寫字模式').toHaveCount(4);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});
