// QA 驗收測試：Issue #15 AC-1、AC-2、AC-3、AC-4、AC-7、AC-8、AC-9、AC-10（AC-5、AC-6 為單元測試，見 tests/acceptance/unit/wheel-label.test.ts）
// 依據：Issue #15「規則或規格」「錯誤與邊界情境」「驗收條件」「驗收測試」；
//       設計稿 docs/design/exports/04、05、06、31、43 與 docs/design/README.md §3.3、§4.2、§4.10、§8.3、§8.5。
//
// 啟動方式（契約 §9，followups Q-02）：所有測試只經由 launchWithMeals() 啟動並準備初始狀態；
//   launchWithMeals() 把「每個時段的餐點」轉成種子（§9.3，建立順序＝建立時間順序＝清單順序），
//   交給共用模組 support/hunger-app.ts 的 launchApp(plan) 啟動（引導已完成、不足彈窗與時段切換都由共用模組處理）。
//   本檔驗收的是轉盤密度，不是新增餐點，所以餐點不再經畫面新增。
//
// 假設（Issue 未明確定義，採最保守寫法；見 QA 回報的「契約缺口」）：
//  - 時段分頁沿用 #11（getByRole('tab')、面板標題「〇〇的餐點」）；新增餐點沿用 #12（dialog「新增餐點」、
//    textbox「餐點名稱」、時段 checkbox、button「＋ 新增」）；清單列＝role 為 listitem 的元素；
//    「轉盤！／轉動中…／再轉一次」按鈕與 aria-live「〇〇就吃：名稱」沿用 #13；彈窗沿用 #14。
//  - 視窗內容區以 BrowserWindow.setContentSize 設定（官方文件：setContentSize 為內容區）。
//    寫字／不寫字測試用 1280×800（左右並排、D = min(480, 舞台寬, 舞台高 − 132) = 480）；清單底部提示用 1024×720（最小尺寸）。
//  - 寫字模式的扇區名稱沿用 #13 的假設＝DOM 文字節點（不在清單列、對話框、分頁、按鈕、aria-live 內、字級 ≤ 20px）。
//    Issue 也允許 Canvas fillText；若 Engineer 用 Canvas 畫字，AC-1、AC-2 無法以 DOM 判讀（缺口）。
//  - 轉盤元素＝帶有 aria-roledescription="轉盤" 的元素（Issue「鍵盤檢視」；不寫字模式必有）；
//    其外框視為轉盤 Frame（D × D，圓心＝外框中心，圓盤半徑 R = (D − 20) / 2）。
//  - 扇區順序＝新增時間順序，自 12 點方向順時針（設計稿 §4.1）；扇區角度寬 360 / N。
//    轉盤第一次轉動前圓盤未旋轉；停下後結果扇區的中心線對準 12 點（§4.2）。
//  - 「滑鼠標籤」＝可見、pointer-events 為 none、不在清單列／對話框／分頁／按鈕內，且文字只有餐點名稱的元素；
//    「鍵盤標籤」＝同上，但文字含餐點名稱與第二行「k／N・← → 切換」。標籤底色元素＝標籤本身或往上 3 層內第一個有底色的祖先。
//  - 清單「本次結果」列＝名稱所在的 listitem，樣式取自該列或它的直接子元素；標籤文字「本次結果」所在元素有 #0F766E 底白字。
//  - 清單內捲容器＝清單列往上第一個 overflow-y 為 auto／scroll 且內容比可視高度高的祖先。
//    「還有 N 個，向下捲動」以文字定位（全形逗號）；N 為可視範圍下方尚未顯示的列數（容許範圍見 AC-4 的測試）。
//  - 減少動畫以 page.emulateMedia({ reducedMotion: 'reduce' })；一般動畫明確設為 'no-preference'。
import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { LABELS, closeApp, forceNextResult, launchApp } from './support/hunger-app';
import type { Label, Launched, MealSeed } from './support/hunger-app';

const SPIN = '轉盤！';
const RESPIN = '再轉一次';
const SPINNING = '轉動中…';

// Issue／設計稿 §3.1、§8.5 規定的顏色，換算成瀏覽器 computed style 的格式
const RESULT_ROW_BG = 'rgb(255, 237, 213)'; // #FFEDD5
const RESULT_BORDER = 'rgb(194, 65, 12)'; // #C2410C
const RESULT_TAG_BG = 'rgb(15, 118, 110)'; // #0F766E
const WHITE = 'rgb(255, 255, 255)';
const TAG_BG_RGB = 'rgb(28, 25, 23)'; // #1C1917（alpha 0.85 = #D9）

interface Size {
  width: number;
  height: number;
}
const WIDE: Size = { width: 1280, height: 800 };
const MIN_SIZE: Size = { width: 1024, height: 720 };

// 每個餐點名稱都是「餐點」＋兩位數：互不相同、不互為子字串、不超過 8 個字
function mealNames(count: number): string[] {
  return Array.from({ length: count }, (_, i) => `餐點${String(i + 1).padStart(2, '0')}`);
}

// ---------- 啟動與準備初始狀態（唯一入口） ----------

interface MealsPlan {
  // 每個時段要有的餐點（只勾該時段）；沒列出的時段保持空
  meals: Partial<Record<Label, readonly string[]>>;
  // 視窗內容區尺寸；預設 1280×800
  size?: Size;
  // 啟動完成後停在哪個時段；預設為 meals 裡最後一個有餐點的時段
  tab?: Label;
}

// 啟動 App 並準備初始狀態：餐點以種子寫入（依 LABELS 順序、同時段依給定順序），經共用 launchApp(plan) 啟動。
async function launchWithMeals(plan: MealsPlan): Promise<Launched> {
  const seeds: MealSeed[] = [];
  let last: Label | undefined;
  for (const label of LABELS) {
    const names = plan.meals[label];
    if (names === undefined || names.length === 0) continue;
    for (const name of names) seeds.push({ name, periods: [label] });
    last = label;
  }
  const size = plan.size ?? WIDE;
  return launchApp({
    meals: seeds,
    tab: plan.tab ?? last,
    size: { kind: 'content', width: size.width, height: size.height },
  });
}

// #14 的彈窗：若出現（切到停在不足 3 個的時段）就按「稍後再說」；沒出現就直接回傳。
async function dismissNotEnoughPopup(page: Page): Promise<void> {
  const popup = page.getByRole('dialog', { name: /(早餐|午餐|晚餐|宵夜)還不能轉盤/ });
  try {
    await popup.waitFor({ state: 'visible', timeout: 1000 });
  } catch {
    return;
  }
  await popup.getByRole('button', { name: '稍後再說', exact: true }).click();
  await expect(popup).toBeHidden();
}

// ---------- 分頁（沿用 #11 的假設） ----------

function tabOf(page: Page, label: Label): Locator {
  return page.getByRole('tab').filter({ hasText: label });
}

async function selectTab(page: Page, label: Label): Promise<void> {
  await tabOf(page, label).click();
  await dismissNotEnoughPopup(page);
  await expect(page.getByText(`${label}的餐點`, { exact: true })).toBeVisible();
}

// ---------- 轉盤控制項與結果（沿用 #13 的假設） ----------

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

// 讀取 aria-live 區域朗讀的結果「〇〇就吃：名稱」；沒有結果時回傳 null
async function readResult(page: Page): Promise<MealResult | null> {
  const texts = await page
    .locator('[aria-live="polite"]')
    .evaluateAll((elements) => elements.map((element) => (element.textContent ?? '').trim()));
  for (const text of texts) {
    const match = /^(早餐|午餐|晚餐|宵夜)就吃\s*[：:]?\s*(.+)$/s.exec(text);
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

// 減少動畫下轉一次：結果在按下後立即出現（等 250ms 讓畫面、清單捲動與標籤更新）
async function spinInstant(page: Page): Promise<MealResult> {
  await anySpinButton(page).click();
  const result = await waitForResult(page, 1000);
  await page.waitForTimeout(250);
  return result;
}

// ---------- 轉盤元素與幾何 ----------

function wheelOf(page: Page): Locator {
  return page.locator('[aria-roledescription="轉盤"]');
}

interface WheelGeometry {
  cx: number;
  cy: number;
  radius: number; // 圓盤半徑 R = (D − 20) / 2，D 取外框短邊
}

async function wheelGeometry(page: Page): Promise<WheelGeometry> {
  const wheel = wheelOf(page);
  await expect(wheel, '不寫字模式下轉盤元素（aria-roledescription="轉盤"）應存在且可見').toBeVisible();
  const box = await wheel.boundingBox();
  expect(box).not.toBeNull();
  const b = box ?? { x: 0, y: 0, width: 0, height: 0 };
  return { cx: b.x + b.width / 2, cy: b.y + b.height / 2, radius: (Math.min(b.width, b.height) - 20) / 2 };
}

// 自圓心 12 點方向起算的順時針角度（度，0–360）
function pointAt(geometry: WheelGeometry, radius: number, degrees: number): { x: number; y: number } {
  const rad = (degrees * Math.PI) / 180;
  return { x: geometry.cx + radius * Math.sin(rad), y: geometry.cy - radius * Math.cos(rad) };
}

function angleFromCenter(geometry: WheelGeometry, x: number, y: number): number {
  const degrees = (Math.atan2(x - geometry.cx, -(y - geometry.cy)) * 180) / Math.PI;
  return (degrees + 360) % 360;
}

function angularDistance(a: number, b: number): number {
  const diff = Math.abs(a - b) % 360;
  return Math.min(diff, 360 - diff);
}

async function hoverAt(page: Page, geometry: WheelGeometry, radius: number, degrees: number): Promise<void> {
  const point = pointAt(geometry, radius, degrees);
  await page.mouse.move(point.x, point.y);
}

// ---------- 寫字模式的扇區名稱（沿用 #13 的 DOM 文字節點假設） ----------

interface SectorLabel {
  fontSize: number;
  fontWeight: string;
  truncated: boolean;
}

// 每個名稱在圓盤上的扇區文字（可見、不在清單列／對話框／分頁／按鈕／朗讀區域、字級 ≤ 20px）
async function sectorLabels(page: Page, names: readonly string[]): Promise<Record<string, SectorLabel[]>> {
  return page.evaluate((wanted) => {
    const found: Record<string, { fontSize: number; fontWeight: string; truncated: boolean }[]> = {};
    for (const name of wanted) found[name] = [];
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
      const fontSize = parseFloat(style.fontSize);
      if (fontSize > 20) continue; // 結果卡的名稱（26／32px）不是扇區名稱
      const rect = element.getBoundingClientRect();
      if (rect.width < 8 || rect.height < 8) continue;
      found[own].push({
        fontSize,
        fontWeight: style.fontWeight,
        truncated: style.textOverflow === 'ellipsis' || (element.clientWidth > 0 && element.scrollWidth > element.clientWidth + 1),
      });
    }
    return found;
  }, names);
}

// ---------- 不寫字模式的名稱標籤（滑鼠與鍵盤） ----------

interface Tag {
  text: string;
  cx: number;
  cy: number;
  fontSize: number;
  fontWeight: number;
  lineHeight: string;
  color: string;
  background: string;
  padding: string;
  radius: string;
  pointerEvents: string;
  rotation: number; // 標籤與它所有祖先的旋轉角度總和（度）
}

// 找出畫面上的名稱標籤。hint 為 undefined：滑鼠標籤（文字只有餐點名稱）；否則鍵盤標籤（文字含名稱與 hint）。
// 回傳「最深」的符合元素（標籤本身，不含包住它的祖先）；正常情況下只會有 0 或 1 個。
async function readTags(page: Page, names: readonly string[], hint?: string): Promise<Tag[]> {
  return page.evaluate(
    ({ wanted, hintText }) => {
      const normalize = (text: string | null): string => (text ?? '').replace(/\s+/g, ' ').trim();
      const matches = (element: Element): string | null => {
        const text = normalize(element.textContent);
        if (hintText === null) return wanted.includes(text) ? text : null;
        if (!text.includes(hintText)) return null;
        return wanted.find((name) => text.includes(name)) ?? null;
      };
      const candidates: Element[] = [];
      for (const element of Array.from(document.querySelectorAll('body *'))) {
        if (element.closest('li, [role="listitem"], [role="dialog"], [role="tab"], button, [role="button"]')) continue;
        const style = getComputedStyle(element);
        if (style.visibility === 'hidden' || style.display === 'none' || style.pointerEvents !== 'none') continue;
        const rect = element.getBoundingClientRect();
        if (rect.width < 8 || rect.height < 8) continue;
        if (matches(element) !== null) candidates.push(element);
      }
      // 只留最深的：沒有其他候選元素在它裡面
      const deepest = candidates.filter((element) => !candidates.some((other) => other !== element && element.contains(other)));

      return deepest.map((element) => {
        const style = getComputedStyle(element);
        // 底色元素：本身或往上 3 層內第一個有底色（alpha > 0）的元素
        let backgroundElement: Element = element;
        let probe: Element | null = element;
        for (let depth = 0; depth < 4 && probe !== null; depth++) {
          const bg = getComputedStyle(probe).backgroundColor;
          if (bg !== 'transparent' && bg !== 'rgba(0, 0, 0, 0)') {
            backgroundElement = probe;
            break;
          }
          probe = probe.parentElement;
        }
        const bgStyle = getComputedStyle(backgroundElement);
        const rect = backgroundElement.getBoundingClientRect();

        let rotation = 0;
        for (let node: Element | null = element; node !== null; node = node.parentElement) {
          const nodeStyle = getComputedStyle(node);
          if (nodeStyle.transform !== 'none') {
            const matrix = new DOMMatrixReadOnly(nodeStyle.transform);
            rotation += (Math.atan2(matrix.b, matrix.a) * 180) / Math.PI;
          }
          if (nodeStyle.rotate !== 'none' && nodeStyle.rotate.endsWith('deg')) rotation += parseFloat(nodeStyle.rotate);
        }

        return {
          text: normalize(element.textContent),
          cx: rect.left + rect.width / 2,
          cy: rect.top + rect.height / 2,
          fontSize: parseFloat(style.fontSize),
          fontWeight: Number(style.fontWeight),
          lineHeight: style.lineHeight,
          color: style.color,
          background: bgStyle.backgroundColor,
          padding: `${bgStyle.paddingTop} ${bgStyle.paddingRight} ${bgStyle.paddingBottom} ${bgStyle.paddingLeft}`,
          radius: bgStyle.borderTopLeftRadius,
          pointerEvents: style.pointerEvents,
          rotation,
        };
      });
    },
    { wanted: names, hintText: hint ?? null },
  );
}

// 等到畫面上剛好有一個標籤並回傳；等不到就失敗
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

// 等一下再確認沒有任何標籤（標籤若會出現，立即出現；這裡多等 300ms 避免「還沒出現」被誤判成「不會出現」）
async function expectNoTag(page: Page, names: readonly string[], message: string, hint?: string): Promise<void> {
  await page.waitForTimeout(300);
  expect(await readTags(page, names, hint), message).toHaveLength(0);
}

// 解析 computed 顏色字串 rgb(r, g, b) 或 rgba(r, g, b, a)
function parseColor(color: string): { rgb: string; alpha: number } {
  const match = /^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)$/.exec(color);
  if (match === null) throw new Error(`無法解析顏色：${color}`);
  return { rgb: `rgb(${match[1]}, ${match[2]}, ${match[3]})`, alpha: match[4] === undefined ? 1 : Number(match[4]) };
}

// ---------- 清單與「本次結果」 ----------

function rowOf(page: Page, name: string): Locator {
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
        // 底色可能在標籤元素本身或它的父元素（到列為止）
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

// 全部列中標了「本次結果」的列數
async function markedRowCount(page: Page): Promise<number> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll('li, [role="listitem"]')).filter((row) =>
      Array.from(row.querySelectorAll('*')).some((element) => (element.textContent ?? '').trim() === '本次結果'),
    ).length,
  );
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
  expect(await markedRowCount(page), '清單中只有一列標示「本次結果」').toBe(1);
}

interface ListState {
  scrollable: boolean;
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
  rows: { name: string; fullyVisible: boolean; completelyBelow: boolean }[];
}

// 讀取清單內捲容器與各列的可視狀態；scrollTo 不是 undefined 時先捲動（'bottom' 為捲到底，立即捲動、不用平滑動畫）
async function listState(page: Page, names: readonly string[], scrollTo?: number | 'bottom'): Promise<ListState> {
  return page.evaluate(
    ({ wanted, target }) => {
      const rows = Array.from(document.querySelectorAll('li, [role="listitem"]'))
        .map((row) => ({ row, name: wanted.find((name) => (row.textContent ?? '').includes(name)) }))
        .filter((entry): entry is { row: Element; name: string } => entry.name !== undefined);
      if (rows.length === 0) return { scrollable: false, scrollTop: 0, scrollHeight: 0, clientHeight: 0, rows: [] };

      let scroller: Element | null = rows[0].row.parentElement;
      while (scroller !== null) {
        const overflowY = getComputedStyle(scroller).overflowY;
        if ((overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay') && scroller.scrollHeight > scroller.clientHeight) break;
        scroller = scroller.parentElement;
      }
      if (scroller === null) {
        return {
          scrollable: false,
          scrollTop: 0,
          scrollHeight: 0,
          clientHeight: 0,
          rows: rows.map((entry) => ({ name: entry.name, fullyVisible: true, completelyBelow: false })),
        };
      }
      if (target !== null) {
        scroller.scrollTo({ top: target === 'bottom' ? scroller.scrollHeight : target, behavior: 'instant' });
      }
      const box = scroller.getBoundingClientRect();
      const top = box.top + scroller.clientTop;
      const bottom = top + scroller.clientHeight;
      return {
        scrollable: true,
        scrollTop: scroller.scrollTop,
        scrollHeight: scroller.scrollHeight,
        clientHeight: scroller.clientHeight,
        rows: rows.map((entry) => {
          const rect = entry.row.getBoundingClientRect();
          return {
            name: entry.name,
            fullyVisible: rect.top >= top - 1 && rect.bottom <= bottom + 1,
            completelyBelow: rect.top >= bottom - 0.5,
          };
        }),
      };
    },
    { wanted: names, target: scrollTo ?? null },
  );
}

// ---------- 測試 ----------

test('寫得下時 13 到 24 個餐點的扇區名稱為 13px 且完整', async () => {
  test.setTimeout(240_000);
  // AC-1：D = 480、20 個餐點（含一個 8 字名稱）→ 每個扇區都寫字，13px，8 字名稱完整
  const longName = '八個字的餐點名稱';
  expect([...longName]).toHaveLength(8);
  const names = [...mealNames(19), longName];
  const launched = await launchWithMeals({ meals: { 午餐: names }, size: WIDE });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    await expect(page.getByText('午餐的餐點', { exact: true })).toBeVisible();
    await expect(page.getByRole('listitem')).toHaveCount(20);

    const labels = await sectorLabels(page, names);
    for (const name of names) {
      expect(labels[name], `圓盤上應剛好有一個「${name}」的扇區名稱（寫得下時每個扇區都寫字）`).toHaveLength(1);
      const label = labels[name][0];
      expect(label.fontSize, `「${name}」的扇區字級（13 ≤ N ≤ 24 → 13px）`).toBe(13);
      expect(label.fontWeight, `「${name}」的字重（500）`).toBe('500');
      expect(label.truncated, `「${name}」不應被截斷或加省略號`).toBe(false);
    }
    // 8 字名稱完整顯示：文字節點的內容就是完整的 8 個字（sectorLabels 以整段文字比對名稱）
    expect(labels[longName]).toHaveLength(1);

    // 寫得下字時，轉盤不是 Tab 停駐點（Issue「鍵盤檢視」：寫得下字時 tabindex="-1"）
    const wheelTabIndex = await page.evaluate(() => document.querySelector('[aria-roledescription="轉盤"]')?.getAttribute('tabindex') ?? null);
    expect(wheelTabIndex === null || wheelTabIndex === '-1', `寫得下字時轉盤不可為 Tab 停駐點，實際 tabindex = ${String(wheelTabIndex)}`).toBe(true);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('25 個以上不寫字且以結果卡與清單高亮呈現', async () => {
  test.setTimeout(240_000);
  // AC-2：30 個餐點 → 扇區內沒有名稱文字；轉出結果 → 結果卡顯示完整名稱、清單該列高亮並標「本次結果」
  const names = mealNames(30);
  const launched = await launchWithMeals({ meals: { 午餐: names }, size: WIDE });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    await expect(page.getByRole('listitem')).toHaveCount(30);

    // 不寫字：沒有任何名稱的扇區文字
    const before = await sectorLabels(page, names);
    for (const name of names) expect(before[name], `N = 30 時扇區內不可有「${name}」的文字`).toHaveLength(0);
    // 還沒有結果：沒有任何列標示「本次結果」
    expect(await markedRowCount(page)).toBe(0);

    await page.emulateMedia({ reducedMotion: 'reduce' });
    const first = await spinInstant(page);
    expect(names, '結果必須是這個時段的餐點之一').toContain(first.name);

    // 結果卡顯示完整名稱（字級 ≥ 20px 的獨立文字元素，不在清單列內）
    const cardHasName = await page.evaluate((wanted) => {
      return Array.from(document.querySelectorAll('body *')).some((element) => {
        const own = Array.from(element.childNodes)
          .filter((node) => node.nodeType === Node.TEXT_NODE)
          .map((node) => node.textContent ?? '')
          .join('')
          .trim();
        if (own !== wanted || element.closest('li, [role="listitem"], [role="dialog"], [role="tab"]')) return false;
        return parseFloat(getComputedStyle(element).fontSize) >= 20 && element.getBoundingClientRect().width > 0;
      });
    }, first.name);
    expect(cardHasName, `結果卡應以大字顯示完整名稱「${first.name}」`).toBe(true);

    // 扇區仍然沒有名稱文字（結果由結果卡與清單呈現）
    const after = await sectorLabels(page, names);
    for (const name of names) expect(after[name], `有結果後扇區內仍不可有「${name}」的文字`).toHaveLength(0);

    // 清單該列高亮並標「本次結果」
    await expectRowHighlighted(page, first.name);

    // 再轉一次：高亮換到新的結果列，舊的不再標示
    const second = await spinInstant(page);
    expect(names).toContain(second.name);
    await expectRowHighlighted(page, second.name);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('結果列不在可視範圍時清單自動捲動', async () => {
  test.setTimeout(300_000);
  // AC-3：左右並排、30 個餐點，結果列不在可視範圍 → 轉盤停下後清單自動捲動使該列完整可見
  // 指定結果（契約 §4.4、followups Q-18）：以 forceNextResult(page, 29, 30) 讓結果是第 30 個（清單最後一列，捲到頂端時一定看不到），只轉一次。
  const names = mealNames(30);
  const launched = await launchWithMeals({ meals: { 午餐: names }, size: WIDE });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    await expect(page.getByRole('listitem')).toHaveCount(30);
    expect(await page.evaluate(() => window.innerWidth), '左右並排版面：內容寬 ≥ 1180').toBeGreaterThanOrEqual(1180);
    await page.emulateMedia({ reducedMotion: 'reduce' });

    const initial = await listState(page, names, 0);
    expect(initial.scrollable, '30 個餐點時左右並排的清單應可內捲').toBe(true);
    expect(initial.rows.filter((row) => !row.fullyVisible).length, '應有列在可視範圍之外').toBeGreaterThan(0);

    // 清單捲到頂端，記下「看不到的列」：目標（第 30 個）必須在其中
    const target = names[29];
    const top = await listState(page, names, 0);
    expect(top.scrollTop).toBe(0);
    const hidden = new Set(top.rows.filter((row) => !row.fullyVisible).map((row) => row.name));
    expect(hidden.has(target), `第 30 個「${target}」在清單捲到頂端時應不在可視範圍`).toBe(true);

    await forceNextResult(page, 29, 30);
    const result = await spinInstant(page);
    expect(result.name, '指定第 30／30 個').toBe(target);

    // 轉盤停下後，結果列自動捲到完整可見（捲動可能有短暫動畫，輪詢等它完成）
    await expect
      .poll(
        async () => {
          const state = await listState(page, names);
          return state.rows.find((row) => row.name === result.name)?.fullyVisible ?? false;
        },
        { timeout: 3000, message: `結果「${result.name}」原本不在清單可視範圍，轉盤停下後清單應自動捲動使該列完整可見` },
      )
      .toBe(true);
    const after = await listState(page, names);
    expect(after.scrollTop, '清單確實有捲動').toBeGreaterThan(0);
    await expectRowHighlighted(page, result.name);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('清單底部顯示還有幾個向下捲動', async () => {
  test.setTimeout(240_000);
  // AC-4：左右並排、12 個餐點，清單底部顯示「還有 N 個，向下捲動」，N 等於可視範圍下方尚未顯示的列數。
  // 以最小尺寸 1024×720（左右並排、清單 340）確保 12 列裝不下。另有一個只有 3 個餐點的時段，確認放得下時不顯示。
  const names = mealNames(12);
  const few = ['火鍋', '水餃', '炒飯'] as const;
  const launched = await launchWithMeals({ meals: { 午餐: names, 晚餐: few }, size: MIN_SIZE, tab: '午餐' });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    expect(await page.evaluate(() => window.innerWidth), '左右並排版面：內容寬 ≥ 960').toBeGreaterThanOrEqual(960);
    await expect(page.getByRole('listitem')).toHaveCount(12);

    const indicator = page.getByText(/還有\s*\d+\s*個[，,]\s*向下捲動/);
    const state = await listState(page, names, 0);
    expect(state.scrollable, '12 個餐點在 1024×720 的左右並排清單應可內捲').toBe(true);
    await expect(indicator, '清單下方還有未顯示的列時，底部應顯示「還有 N 個，向下捲動」').toBeVisible();

    const text = (await indicator.innerText()).replace(/\s+/g, '');
    const shown = /還有(\d+)個[，,]向下捲動/.exec(text);
    expect(shown, `提示文字應為「還有 N 個，向下捲動」，實際「${text}」`).not.toBeNull();
    const n = Number(shown?.[1]);

    // 可視範圍下方尚未顯示的列數：完全在可視範圍下方的列是下限；沒有完整可見的列（含只露出一半的）是上限
    const hiddenBelow = state.rows.filter((row) => row.completelyBelow).length;
    const notFullyVisible = state.rows.filter((row) => !row.fullyVisible).length;
    expect(hiddenBelow, '至少有一列完全在可視範圍下方').toBeGreaterThan(0);
    expect(n, `N 應介於完全看不到的列數 ${hiddenBelow} 與沒有完整可見的列數 ${notFullyVisible} 之間`).toBeGreaterThanOrEqual(hiddenBelow);
    expect(n).toBeLessThanOrEqual(notFullyVisible);

    // 位置：在右側清單面板內（內容區右半邊），並帶有圖示（lucide:chevrons-down）
    const box = await indicator.boundingBox();
    expect(box).not.toBeNull();
    expect((box?.x ?? 0) + (box?.width ?? 0) / 2, '提示在清單面板（右半邊）').toBeGreaterThan(MIN_SIZE.width / 2);
    const hasIcon = await indicator.evaluate((element) => element.querySelector('svg') !== null || element.parentElement?.querySelector('svg') !== null);
    expect(hasIcon, '提示帶有向下箭頭圖示').toBe(true);

    // 往下捲動兩列後 N 變小（捲動事件是非同步的，輪詢等提示更新）
    await listState(page, names, 112);
    await expect
      .poll(
        async () => {
          if (!(await indicator.isVisible())) return 0;
          return Number(/還有(\d+)個/.exec((await indicator.innerText()).replace(/\s+/g, ''))?.[1]);
        },
        { timeout: 2000, message: `往下捲動後 N 應小於捲動前的 ${n}` },
      )
      .toBeLessThan(n);
    const bottom = await listState(page, names, 'bottom');
    expect(bottom.scrollTop + bottom.clientHeight, '已捲到底').toBeGreaterThanOrEqual(bottom.scrollHeight - 1);
    await expect(indicator, '捲到底時隱藏「還有 N 個，向下捲動」').toBeHidden();

    // 放得下時（3 個餐點）不顯示
    await selectTab(page, '晚餐');
    await expect(page.getByRole('listitem')).toHaveCount(3);
    await expect(indicator, '清單放得下時不顯示「還有 N 個，向下捲動」').toBeHidden();
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('不寫字時滑鼠移到扇區顯示名稱且轉動中不顯示', async () => {
  test.setTimeout(240_000);
  // AC-7：30 個餐點（不寫字）→ 滑鼠移到扇區上以半透明深色背景顯示名稱、文字不旋轉、標籤不擋滑鼠；
  //       離開轉盤或按下轉盤標籤消失；轉動期間不再出現，停下後恢復。
  const names = mealNames(30);
  const launched = await launchWithMeals({ meals: { 午餐: names }, size: WIDE });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    const wheel = await wheelGeometry(page);
    const rHover = 0.6 * wheel.radius;
    const sector = 360 / names.length;

    // 還沒移到轉盤上：沒有標籤
    await page.mouse.move(4, WIDE.height / 2);
    await expectNoTag(page, names, '游標不在轉盤上時不應有標籤');

    // 游標進入扇區立即顯示名稱
    await hoverAt(page, wheel, rHover, 100);
    const tag = await waitForTag(page, names, '游標進入扇區後應立即顯示該扇區的名稱');
    expect(names, '標籤顯示的是這個時段的餐點名稱').toContain(tag.text);

    // 樣式：#1C1917 85% 底、白字 15px 粗體、行高 22、內距 6×10、圓角 8、不擋滑鼠事件、文字不旋轉
    const bg = parseColor(tag.background);
    expect(bg.rgb, '標籤底色 #1C1917').toBe(TAG_BG_RGB);
    expect(Math.abs(bg.alpha - 0.85), '標籤底色 85% 不透明（#1C1917D9）').toBeLessThanOrEqual(0.02);
    expect(tag.color, '標籤字色白').toBe(WHITE);
    expect(tag.fontSize, '標籤字級 15px').toBe(15);
    expect(tag.fontWeight, '標籤粗體').toBeGreaterThanOrEqual(700);
    expect(tag.lineHeight, '標籤行高 22').toBe('22px');
    expect(tag.padding, '標籤內距 6×10').toBe('6px 10px 6px 10px');
    expect(tag.radius, '標籤圓角 8').toBe('8px');
    expect(tag.pointerEvents, '標籤 pointer-events: none').toBe('none');
    expect(angularDistance(tag.rotation, 0), `標籤文字不旋轉（含祖先的旋轉總和 ${tag.rotation.toFixed(1)}°）`).toBeLessThanOrEqual(1);

    // 位置：在被指到的扇區中線上（距游標所在角度不超過半個扇區）、距圓心約 0.62R
    const tagAngle = angleFromCenter(wheel, tag.cx, tag.cy);
    expect(angularDistance(tagAngle, 100), `標籤應在被指到的扇區中線上（角度差 ≤ 半個扇區 ${sector / 2}°）`).toBeLessThanOrEqual(sector / 2 + 1);
    const tagRadius = Math.hypot(tag.cx - wheel.cx, tag.cy - wheel.cy);
    expect(Math.abs(tagRadius - 0.62 * wheel.radius), `標籤中心應距圓心約 0.62R = ${(0.62 * wheel.radius).toFixed(1)}px，實際 ${tagRadius.toFixed(1)}px`).toBeLessThanOrEqual(6);

    // 標籤固定在扇區上、不跟著游標移動：同一個扇區內沿半徑移動游標，標籤名稱與位置不變
    for (const r of [0.45 * wheel.radius, 0.85 * wheel.radius]) {
      await hoverAt(page, wheel, r, 100);
      await page.waitForTimeout(150);
      const moved = await waitForTag(page, names, '同一扇區內移動游標，標籤應仍在');
      expect(moved.text, '同一扇區內標籤名稱不變').toBe(tag.text);
      expect(Math.hypot(moved.cx - tag.cx, moved.cy - tag.cy), '標籤固定在扇區上，不跟著游標移動').toBeLessThanOrEqual(1);
    }

    // 標籤不擋住滑鼠事件：游標直接放在標籤中心，標籤仍然顯示、該位置的最上層元素不是標籤
    await page.mouse.move(tag.cx, tag.cy);
    await page.waitForTimeout(150);
    const underTag = await waitForTag(page, names, '游標在標籤上時，標籤應仍顯示（標籤不擋住滑鼠事件）');
    expect(underTag.text).toBe(tag.text);
    const topIsTag = await page.evaluate(
      ({ x, y, text }) => (document.elementFromPoint(x, y)?.textContent ?? '').replace(/\s+/g, ' ').trim() === text,
      { x: tag.cx, y: tag.cy, text: tag.text },
    );
    expect(topIsTag, '標籤 pointer-events: none，該點的命中元素不是標籤').toBe(false);

    // 相鄰扇區：換成另一個名稱，標籤的中線角度差一個扇區（順時針 +12°）
    await hoverAt(page, wheel, rHover, 100 + sector);
    const next = await waitForTag(page, names, '游標移到相鄰扇區，應顯示相鄰扇區的名稱');
    expect(next.text, '相鄰扇區的名稱不同').not.toBe(tag.text);
    const step = (angleFromCenter(wheel, next.cx, next.cy) - tagAngle + 360) % 360;
    expect(Math.abs(step - sector), `相鄰扇區的標籤中線差 ${sector}°（實際 ${step.toFixed(1)}°）`).toBeLessThanOrEqual(2);

    // 離開轉盤：標籤隱藏
    await page.mouse.move(4, WIDE.height / 2);
    await expectNoTag(page, names, '游標離開轉盤後標籤應隱藏');

    // 按下轉盤：標籤隱藏
    await hoverAt(page, wheel, rHover, 200);
    await waitForTag(page, names, '游標回到轉盤上，標籤應再次顯示');
    await page.mouse.down();
    await expectNoTag(page, names, '按下轉盤時標籤應隱藏');
    await page.mouse.up();

    // 轉動中不顯示：先停在轉盤上，按「轉盤！」開始轉動；轉動期間每次游標移到轉盤上都不顯示標籤
    await hoverAt(page, wheel, rHover, 30);
    await waitForTag(page, names, '轉動前游標在轉盤上，應顯示標籤');
    await buttonNamed(page, SPIN).click();
    await expect(buttonNamed(page, SPINNING), '按下後應進入轉動中').toBeVisible();
    for (const degrees of [10, 80, 150, 220, 290]) {
      await hoverAt(page, wheel, rHover, degrees);
      await page.waitForTimeout(200);
      const stillSpinning = await buttonNamed(page, SPINNING).isVisible();
      if (!stillSpinning) break; // 已經停下（機器很快），後面改驗證「停下後恢復」
      expect(await readTags(page, names), `轉動中游標在轉盤上（${degrees}°）也不應顯示標籤`).toHaveLength(0);
    }

    // 停下後恢復：結果扇區的中心線對準 12 點，所以游標移到 12 點方向的扇區，標籤顯示的就是結果名稱
    const result = await waitForResult(page, 8000);
    await expect(buttonNamed(page, RESPIN), '停下後按鈕變為「再轉一次」').toBeVisible();
    await page.waitForTimeout(400);
    await page.mouse.move(4, WIDE.height / 2);
    await hoverAt(page, wheel, rHover, 0);
    const resumed = await waitForTag(page, names, '轉盤停下後，游標移到扇區上應恢復顯示標籤（有結果時也可用）');
    expect(resumed.text, '12 點方向（指針下）的扇區就是結果扇區，標籤應顯示結果名稱').toBe(result.name);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('不寫字時可用方向鍵查看扇區名稱且 Enter 不轉盤', async () => {
  test.setTimeout(300_000);
  // AC-8：30 個餐點 → Tab 停在「操作引導」之後、轉盤按鈕之前的轉盤上；→、End、Home 換標籤與朗讀；
  //       Enter／Space 不轉盤；12 個且寫得下 → 轉盤不是 Tab 停駐點。
  const names = mealNames(30);
  const twelve = ['蛋炒飯', '牛肉麵', '鍋貼', '水餃', '滷肉飯', '排骨飯', '燒餅', '豆漿', '飯糰', '蘿蔔糕', '蔥油餅', '蛋餅'] as const;
  const launched = await launchWithMeals({ meals: { 午餐: names, 晚餐: twelve }, size: WIDE, tab: '午餐' });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    const total = names.length;
    const wheel = wheelOf(page);

    // 轉盤屬性（Issue「鍵盤檢視」）
    await expect(wheel).toBeVisible();
    expect(await wheel.getAttribute('tabindex'), '不寫字模式：轉盤是 Tab 停駐點').toBe('0');
    expect(await wheel.getAttribute('role')).toBe('group');
    expect(await wheel.getAttribute('aria-roledescription')).toBe('轉盤');
    expect(await wheel.getAttribute('aria-label')).toBe(`午餐轉盤，${total} 個餐點，用左右方向鍵查看名稱`);

    // 焦點順序：操作引導 → 轉盤 → 轉盤按鈕
    const activeIsWheel = (): Promise<boolean> => page.evaluate(() => document.activeElement?.getAttribute('aria-roledescription') === '轉盤');
    const activeText = (): Promise<string> => page.evaluate(() => (document.activeElement?.textContent ?? '').replace(/\s+/g, ''));
    await buttonNamed(page, '操作引導').focus();
    await page.keyboard.press('Tab');
    await expect.poll(activeIsWheel, { message: '「操作引導」之後的下一個 Tab 停駐點應是轉盤' }).toBe(true);
    await page.keyboard.press('Tab');
    await expect.poll(activeIsWheel, { message: '轉盤之後的下一個 Tab 停駐點應是轉盤按鈕' }).toBe(false);
    expect(await activeText(), '轉盤之後的下一個 Tab 停駐點應是「轉盤！」按鈕').toBe(SPIN);
    await page.keyboard.press('Shift+Tab');
    await expect.poll(activeIsWheel, { message: 'Shift+Tab 應回到轉盤' }).toBe(true);

    // 方向鍵：標籤（含第二行「k／N・← → 切換」）與朗讀「第 k 個，共 N 個：名稱」
    const announcement = async (k: number): Promise<string> => {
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
      return expected;
    };
    const expectKey = async (key: string, k: number): Promise<void> => {
      await page.keyboard.press(key);
      await announcement(k);
      const tag = await waitForTag(page, names, `按 ${key} 後應顯示第 ${k} 個的標籤`, `${k}／${total}・← → 切換`);
      expect(tag.text, `標籤第一行是名稱、第二行是「${k}／${total}・← → 切換」`).toContain(names[k - 1]);
    };

    await expectKey('Home', 1);
    const tagFirst = (await readTags(page, names, `1／${total}・← → 切換`))[0];
    await expectKey('ArrowRight', 2);
    const tagSecond = (await readTags(page, names, `2／${total}・← → 切換`))[0];
    // →＝下一個（順時針）：標籤中線角度增加一個扇區
    const wheelBox = await wheelGeometry(page);
    const step = (angleFromCenter(wheelBox, tagSecond.cx, tagSecond.cy) - angleFromCenter(wheelBox, tagFirst.cx, tagFirst.cy) + 360) % 360;
    expect(Math.abs(step - 360 / total), `→ 應順時針換到下一個扇區（中線差 ${360 / total}°，實際 ${step.toFixed(1)}°）`).toBeLessThanOrEqual(2);
    await expectKey('ArrowDown', 3);
    await expectKey('ArrowLeft', 2);
    await expectKey('ArrowUp', 1);
    await expectKey('End', total);
    await expectKey('Home', 1);
    expect(await activeIsWheel(), '方向鍵操作期間焦點仍在轉盤上').toBe(true);

    // Enter／Space 不轉盤
    for (const key of ['Enter', 'Space']) {
      await page.keyboard.press(key);
      await page.waitForTimeout(700);
      expect(await buttonNamed(page, SPINNING).count(), `焦點在轉盤上按 ${key} 不應開始轉動`).toBe(0);
      expect(await readResult(page), `焦點在轉盤上按 ${key} 不應產生結果`).toBeNull();
      await expect(buttonNamed(page, SPIN), '「轉盤！」按鈕仍是未轉動狀態').toBeEnabled();
    }

    // 轉動中轉盤不可聚焦（tabindex="-1"）；停下後恢復
    await buttonNamed(page, SPIN).click();
    await expect(buttonNamed(page, SPINNING)).toBeVisible();
    expect(await wheel.getAttribute('tabindex'), '轉動中轉盤不可聚焦').toBe('-1');
    await waitForResult(page, 8000);
    await expect(buttonNamed(page, RESPIN)).toBeVisible();
    await expect.poll(() => wheel.getAttribute('tabindex'), { message: '停下後轉盤恢復為 Tab 停駐點' }).toBe('0');

    // 12 個且寫得下字：轉盤不是 Tab 停駐點，Tab 從「操作引導」直接到轉盤按鈕
    await selectTab(page, '晚餐');
    await expect(page.getByRole('listitem')).toHaveCount(12);
    const written = await sectorLabels(page, twelve);
    for (const name of twelve) expect(written[name], `N = 12 寫得下：「${name}」應寫在扇區上`).toHaveLength(1);
    const tabIndex = await page.evaluate(() => document.querySelector('[aria-roledescription="轉盤"]')?.getAttribute('tabindex') ?? null);
    expect(tabIndex === null || tabIndex === '-1', `寫得下字時轉盤不是 Tab 停駐點，實際 tabindex = ${String(tabIndex)}`).toBe(true);
    await buttonNamed(page, '操作引導').focus();
    await page.keyboard.press('Tab');
    expect(await activeIsWheel(), '寫得下字時 Tab 不應停在轉盤上').toBe(false);
    expect(await activeText(), '寫得下字時「操作引導」之後的下一個 Tab 停駐點是轉盤按鈕').toBe(SPIN);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('扇區標籤以純文字顯示含 HTML 字元的名稱', async () => {
  test.setTimeout(240_000);
  // AC-9：30 個餐點，其中一個名稱是「<b>x</b>」（8 個字元）→ 滑鼠移到它的扇區或用鍵盤選到它，
  //       標籤與朗讀內容都是原本的 8 個字元，頁面沒有因此產生 <b> 元素。
  const hostile = '<b>x</b>';
  expect([...hostile]).toHaveLength(8);
  const names = mealNames(30);
  names[4] = hostile; // 第 5 個（清單與轉盤的第 5 個）
  const launched = await launchWithMeals({ meals: { 午餐: names }, size: WIDE });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    await expect(page.getByRole('listitem')).toHaveCount(30);

    // 頁面中不能出現由名稱產生的 <b> 元素（內容為 x 的 <b>）
    const injectedBold = (): Promise<number> =>
      page.evaluate(() => Array.from(document.querySelectorAll('b')).filter((element) => (element.textContent ?? '') === 'x').length);
    expect(await injectedBold(), '清單顯示名稱後，頁面不可產生 <b>x</b> 元素').toBe(0);

    // 滑鼠：每個扇區各掃一次（取樣間隔 = 一個扇區，從 3° 起），找到標籤文字為 <b>x</b> 的扇區
    const wheel = await wheelGeometry(page);
    const sector = 360 / names.length;
    let foundByMouse: Tag | null = null;
    for (let i = 0; i < names.length && foundByMouse === null; i++) {
      await hoverAt(page, wheel, 0.6 * wheel.radius, 3 + i * sector);
      await page.waitForTimeout(60);
      const tags = await readTags(page, names);
      if (tags.length === 1 && tags[0].text === hostile) foundByMouse = tags[0];
    }
    expect(foundByMouse, '掃過所有扇區後，應有一個標籤以原字串顯示「<b>x</b>」').not.toBeNull();
    expect(foundByMouse?.text, '滑鼠標籤顯示原本的 8 個字元').toBe(hostile);
    expect(await injectedBold(), '滑鼠標籤顯示後，頁面不可產生 <b>x</b> 元素').toBe(0);
    // 鍵盤：Home 後按 4 次 →，選到第 5 個；標籤與朗讀都是原字串
    await page.mouse.move(4, WIDE.height / 2);
    await buttonNamed(page, '操作引導').focus();
    await page.keyboard.press('Tab');
    await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute('aria-roledescription')), { message: 'Tab 應停在轉盤上' }).toBe('轉盤');
    await page.keyboard.press('Home');
    for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
    const expected = `第 5 個，共 ${names.length} 個：${hostile}`;
    await expect
      .poll(
        async () => {
          const texts = await page.locator('[aria-live="polite"]').evaluateAll((elements) => elements.map((element) => (element.textContent ?? '').trim()));
          return texts.includes(expected);
        },
        { timeout: 2000, message: `朗讀內容應是原字串「${expected}」` },
      )
      .toBe(true);
    const keyboardTag = await waitForTag(page, names, '選到第 5 個時應顯示標籤', `5／${names.length}・← → 切換`);
    expect(keyboardTag.text, '鍵盤標籤含原本的 8 個字元').toContain(hostile);
    expect(await injectedBold(), '鍵盤選到它之後，頁面不可產生 <b>x</b> 元素').toBe(0);

    // 轉盤的 aria-label 與清單也不受影響（名稱沒有被當成 HTML 解讀）
    await expect(rowOf(page, hostile)).toHaveCount(1);
    expect(await rowOf(page, hostile).innerText()).toContain(hostile);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

// AC-10（U-01，契約 §7.4）：鍵盤檢視剛取得焦點時不選任何扇區；未選時 →／↓ 選第 1 個、←／↑ 選第 N 個；到頭循環；
// 焦點離開轉盤後標籤隱藏，下次進來重新從未選開始。
test('鍵盤檢視剛聚焦不選扇區且到頭循環', async () => {
  test.setTimeout(240_000);
  const names = mealNames(30);
  const total = names.length;
  const launched = await launchWithMeals({ meals: { 午餐: names }, size: WIDE, tab: '午餐' });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    const wheel = wheelOf(page);
    const KEY_HINT = '・← → 切換';
    const activeIsWheel = (): Promise<boolean> => page.evaluate(() => document.activeElement?.getAttribute('aria-roledescription') === '轉盤');
    const liveTexts = (): Promise<string[]> =>
      page.locator('[aria-live="polite"]').evaluateAll((elements) => elements.map((element) => (element.textContent ?? '').trim()));
    const visibleTagCount = (): Promise<number> => page.getByTestId('wheel-name-tag').filter({ visible: true }).count();
    // 沒有任何名稱標籤（滑鼠標籤與鍵盤標籤都沒有）
    const expectNoAnyTag = async (message: string): Promise<void> => {
      await page.waitForTimeout(300);
      expect(await readTags(page, names), `${message}：不應有滑鼠標籤`).toHaveLength(0);
      expect(await readTags(page, names, KEY_HINT), `${message}：不應有鍵盤標籤`).toHaveLength(0);
      expect(await visibleTagCount(), `${message}：不應有可見的名稱標籤`).toBe(0);
    };
    // 朗讀「第 k 個，共 N 個：名稱」並出現對應的鍵盤標籤
    const expectSelectedSector = async (k: number): Promise<void> => {
      const expected = `第 ${k} 個，共 ${total} 個：${names[k - 1]}`;
      await expect
        .poll(async () => (await liveTexts()).includes(expected), { timeout: 2000, message: `應朗讀「${expected}」` })
        .toBe(true);
      const tag = await waitForTag(page, names, `應顯示第 ${k} 個的標籤`, `${k}／${total}${KEY_HINT}`);
      expect(tag.text, `標籤第一行是名稱、第二行是「${k}／${total}${KEY_HINT}」`).toContain(names[k - 1]);
    };

    // 不寫字模式（30 個）：轉盤是 Tab 停駐點
    await expect(wheel).toBeVisible();
    expect(await wheel.getAttribute('tabindex'), '不寫字模式：轉盤是 Tab 停駐點').toBe('0');
    await page.mouse.move(4, WIDE.height / 2); // 滑鼠移開轉盤，避免滑鼠標籤干擾

    // Given 目前時段有 30 個餐點，When 我用 Tab 讓焦點進到轉盤
    await buttonNamed(page, '操作引導').focus();
    await page.keyboard.press('Tab');
    await expect.poll(activeIsWheel, { message: 'Tab 應讓焦點進到轉盤' }).toBe(true);

    // Then 沒有選中的扇區、名稱標籤不顯示、朗讀區沒有「第 k 個」的文字
    await expectNoAnyTag('剛取得焦點');
    expect((await liveTexts()).filter((text) => /第\s*\d+\s*個/.test(text)), '朗讀區不應有「第 k 個」的文字').toEqual([]);

    // When 我按 →，Then 選到第 1 個（「第 1 個，共 30 個：名稱」）
    await page.keyboard.press('ArrowRight');
    await expectSelectedSector(1);

    // When 我按 End 再按 →，Then 回到第 1 個（第 N 個按 → 回第 1 個）
    await page.keyboard.press('End');
    await expectSelectedSector(total);
    await page.keyboard.press('ArrowRight');
    await expectSelectedSector(1);

    // When 我按 ←，Then 到第 30 個（第 1 個按 ← 到第 N 個）
    await page.keyboard.press('ArrowLeft');
    await expectSelectedSector(total);
    expect(await activeIsWheel(), '方向鍵操作期間焦點仍在轉盤上').toBe(true);

    // When 我按 Tab 離開轉盤，Then 標籤隱藏
    await page.keyboard.press('Tab');
    await expect.poll(activeIsWheel, { message: 'Tab 後焦點應離開轉盤' }).toBe(false);
    await expectNoAnyTag('焦點離開轉盤後');

    // 再按 Shift+Tab 回到轉盤，Then 標籤隱藏、回到未選狀態
    await page.keyboard.press('Shift+Tab');
    await expect.poll(activeIsWheel, { message: 'Shift+Tab 應回到轉盤' }).toBe(true);
    await expectNoAnyTag('重新聚焦轉盤');

    // 這時按 ←，Then 選到第 30 個（若還記得上次選中的第 30 個，會變成第 29 個）
    await page.keyboard.press('ArrowLeft');
    await expectSelectedSector(total);
    expect(await readTags(page, names, `${total - 1}／${total}${KEY_HINT}`), '回到未選狀態後第一次按 ← 不應是第 29 個').toHaveLength(0);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});
