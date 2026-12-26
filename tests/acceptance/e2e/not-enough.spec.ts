// QA 驗收測試：Issue #14 AC-1 至 AC-12（十二條都是 integration，沒有單元測試）
// AC-10（2026-12-26，契約批次 qa-sync，U-05；契約 §7.6）：檔尾的 integration 測試。晚餐只有 1 個餐點、這次開啟第一次來到晚餐而跳出彈窗，按彈窗的「新增晚餐餐點」開表單後：
//  按「取消」、Esc、✕ 關閉，或新增一個勾晚餐的餐點成功（晚餐變成 2 個、仍不足），焦點都在結果區的「新增晚餐餐點」（四種各自全新啟動；啟動方式同 AC-12）。
// AC-11、AC-12（2026-12-26，契約 v3.4 §7.4、§7.6，缺口 (c)、(b)）：
//  - AC-11：虛線佔位的轉盤根元素 `[aria-roledescription="轉盤"]` 的 aria-label、tabindex、無扇區名稱元素
//    （`data-testid="wheel-sector-label"`，契約 §7.14）。
//  - AC-12：補到第 3 個後表單關閉的焦點移到「轉盤！」；彈窗入口與結果區按鈕入口各跑一次（各用一次全新啟動，
//    因為晚餐補到 3 個後無法回到 2 個）。開啟時預選時段依電腦時間：若剛好是晚餐，改以「關閉後同目錄重開」
//    讓彈窗在開啟時以 K = 2 跳出。啟動方式與本檔其他測試相同（全新 userData＋經畫面新增；Q-01、Q-03 同步時整檔一起換成種子）。
// 依據：Issue #14「規則或規格」「錯誤與邊界情境」「驗收條件」「驗收測試」；
//       設計稿 docs/design/exports/10、11、12、44、46 與 docs/design/README.md §3.3、§4.4、§4.10、§8.3。
//
// 假設（Issue 未明確定義，採最保守寫法；見 QA 回報的「契約缺口」）：
//  - 啟動方式沿用 #10：`electron.launch({ args: ['.'] })`，每個測試使用全新的暫存 userData 目錄（＝空餐點庫）；
//    時段分頁沿用 #11（`getByRole('tab')`、以可見文字區分、面板標題「〇〇的餐點」）；
//    餐點一律經由畫面新增，沿用 #12 的對話框定位（dialog「新增餐點」、textbox「餐點名稱」、時段 checkbox、button「＋ 新增」、
//    ✕ 的無障礙名稱為「關閉」）；「轉盤！」按鈕與 aria-live 結果沿用 #13。
//  - 空餐點庫開啟時，預選時段（依電腦時間）K = 0，依規則一「開啟時就停在不足時段」會跳窗；本檔不依賴目前時間，
//    由彈窗標題「〇〇還不能轉盤」讀出開啟時停在哪個時段，其餘三個時段用「其他時段」稱呼。
//    首次引導（#21）尚未實作；本檔假設空餐點庫開啟時沒有引導遮罩，直接顯示主畫面與彈窗。
//  - 彈窗＝名稱含「〇〇還不能轉盤」的 dialog（標題文字當作無障礙名稱）；內文、強調框以對話框文字（textContent）比對；
//    按鈕名稱：「稍後再說」、「＋ 新增〇〇餐點」（容許名稱不帶「＋」）、✕＝「關閉」；彈窗開啟時預設焦點在主要按鈕。
//    彈窗被 Esc／✕／稍後再說關閉後，焦點回到「觸發元素」＝使用者按下的時段分頁（§4.10）。
//  - 「這次開啟」＝App 行程的一次生命週期：以關閉後用同一個 userData 目錄重新啟動模擬下一次開啟。
//  - 頁內提示（結果區不足 3 個的白卡）以文字定位（exact）：「至少需要 3 個餐點才能轉盤」、「還差 N 個」、「新增〇〇餐點」按鈕、
//    停用的「轉盤！」與其 aria-describedby 指向的「還差 N 個才能轉」（14px、#57534E、按鈕正下方 4px）。
//    結果區元素＝「還差 N 個」文字元素與「轉盤！」按鈕的最近共同祖先；寬版高 112、「還差 N 個」26px；精簡版高 120、24px。
//  - 轉盤佔位：中央文字「〇〇目前 K 個餐點」是單一文字元素；K ≥ 3 時佔位消失、轉盤顯示扇區。
//    扇區名稱沿用 #13 的假設（文字節點：不在清單列、對話框、分頁、按鈕、aria-live 內，字級 ≤ 20px）。
//  - 虛線列＝文字「還需要第 k 個餐點」所在元素或其祖先（到清單列為止、最多往上 4 層）有 dashed 框線；
//    空狀態文字：「這個時段還沒有餐點」、「按「新增餐點」加入第一個」。
//  - 視窗尺寸：AC-8 以 `BrowserWindow.setContentSize(1024, 720)` 設定內容區（#13 同一手段）；
//    AC-9 以 `BrowserWindow.setSize(480, 600)` 設定含框架的外框（#10「測試工具契約」：把視窗「外框」設為指定尺寸；
//    官方文件：setSize 為外框、setContentSize 為內容區）。
//  - 減少動畫以 `page.emulateMedia({ reducedMotion: 'reduce' })`；一般動畫明確設為 'no-preference'。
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
const MUTED_FG = 'rgb(87, 83, 78)'; // color-text-muted #57534E（§3.1）

// 每個時段專用的餐點名稱（互不相同、不超過 8 個字）
const NAMES: Record<Label, readonly [string, string, string]> = {
  早餐: ['蛋餅', '飯糰', '燒餅'],
  午餐: ['牛肉麵', '滷肉飯', '排骨飯'],
  晚餐: ['火鍋', '水餃', '炒飯'],
  宵夜: ['鹹酥雞', '滷味', '蚵仔煎'],
};

function makeUserDataDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'hunger-e2e-'));
}

// 以指定的 userData 目錄啟動（重開 App 時傳入同一個目錄）
async function launchWith(userDataDir: string): Promise<Launched> {
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined) env[key] = value;
  }
  // 不要讓外部環境影響測試：故障注入一律不開；ELECTRON_RUN_AS_NODE 會讓 Electron 變成純 Node。
  delete env.HUNGER_TEST_FAULTS;
  delete env.ELECTRON_RUN_AS_NODE;
  env.HUNGER_TEST_USER_DATA_DIR = userDataDir;

  const app = await electron.launch({ args: ['.'], cwd: process.cwd(), env });
  const page = await app.firstWindow();
  await page.waitForLoadState('load');
  // 一般動畫為預設：不受執行機器的「顯示動畫」系統設定影響
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(page.getByRole('tab')).toHaveCount(4);
  return { app, page, userDataDir };
}

async function launchApp(): Promise<Launched> {
  return launchWith(makeUserDataDir());
}

// 關閉 App 並刪除暫存目錄。清理失敗時「回傳」錯誤而不是拋出（理由同 skeleton.spec.ts：
// finally 中拋出會蓋掉 try 區塊內原本的斷言錯誤）。呼叫端的寫法：
//   finally { cleanupError = await closeApp(launched); }
//   if (cleanupError) throw cleanupError;
async function closeApp({ app, userDataDir }: Launched): Promise<unknown> {
  await app.close().catch(() => undefined);
  try {
    fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    return undefined;
  } catch (error) {
    console.warn(`清理暫存目錄失敗：${userDataDir}`, error);
    return error;
  }
}

// ---------- 分頁與新增餐點（沿用 #11、#12 的假設） ----------

function tabOf(page: Page, label: Label): Locator {
  return page.getByRole('tab').filter({ hasText: label });
}

function addDialogOf(page: Page): Locator {
  return page.getByRole('dialog', { name: '新增餐點' });
}

function periodBox(dialog: Locator, label: Label): Locator {
  return dialog.getByRole('checkbox', { name: label, exact: true });
}

async function checkedPeriods(dialog: Locator): Promise<Label[]> {
  const result: Label[] = [];
  for (const label of LABELS) {
    if (await periodBox(dialog, label).isChecked()) result.push(label);
  }
  return result;
}

// 在「目前正在看的時段」開啟新增表單、新增一個勾指定時段的餐點（不切換分頁）
async function addMealHere(page: Page, name: string, periods: readonly Label[]): Promise<void> {
  await page.getByRole('button', { name: '新增餐點', exact: true }).click();
  const dialog = addDialogOf(page);
  await expect(dialog).toBeVisible();
  await dialog.getByRole('textbox', { name: '餐點名稱' }).fill(name);
  for (const label of LABELS) {
    await periodBox(dialog, label).setChecked(periods.includes(label));
  }
  const add = dialog.getByRole('button', { name: /^[＋+]?\s*新增$/ });
  await expect(add).toBeEnabled();
  await add.click();
  await expect(dialog).toBeHidden();
}

// 在目前時段的畫面上，依序新增指定時段的餐點（每個餐點只勾一個時段）
async function seed(page: Page, plan: Partial<Record<Label, number>>): Promise<void> {
  for (const label of LABELS) {
    const count = plan[label] ?? 0;
    for (let i = 0; i < count; i++) await addMealHere(page, NAMES[label][i], [label]);
  }
}

// ---------- 彈跳視窗 ----------

// 名稱含「〇〇還不能轉盤」的 dialog；不指定時段時，四個時段都算
function popupOf(page: Page, label?: Label): Locator {
  return page.getByRole('dialog', { name: label === undefined ? /(早餐|午餐|晚餐|宵夜)還不能轉盤/ : `${label}還不能轉盤` });
}

function laterButton(popup: Locator): Locator {
  return popup.getByRole('button', { name: '稍後再說', exact: true });
}

function closeButton(popup: Locator): Locator {
  return popup.getByRole('button', { name: '關閉', exact: true });
}

function addNameRegex(label: Label): RegExp {
  return new RegExp(`^[＋+]?\\s*新增${label}餐點$`);
}

function popupAddButton(popup: Locator, label: Label): Locator {
  return popup.getByRole('button', { name: addNameRegex(label) });
}

// 頁內提示卡上的「新增〇〇餐點」按鈕（呼叫時彈窗必須已關閉，否則會同時對到彈窗上的同名按鈕）
function cardAddButton(page: Page, label: Label): Locator {
  return page.getByRole('button', { name: addNameRegex(label) });
}

// 開啟時預選的時段不足 3 個（空餐點庫），主畫面出現後會跳窗；由標題讀出是哪個時段，並回傳彈窗（尚未關閉）
async function readInitialPeriod(page: Page): Promise<Label> {
  const popup = popupOf(page);
  await expect(popup, '空餐點庫開啟時預選時段不足 3 個，主畫面出現後應跳出彈窗').toBeVisible();
  const match = /(早餐|午餐|晚餐|宵夜)還不能轉盤/.exec(await popup.innerText());
  if (match === null) throw new Error('彈窗標題應為「〇〇還不能轉盤」');
  return match[1] as Label;
}

async function dismissByLater(popup: Locator): Promise<void> {
  await laterButton(popup).click();
  await expect(popup).toBeHidden();
}

// 切到指定時段。k＝切過去那一刻該時段的餐點數；popped＝這次開啟已經跳過窗的時段。
// 規則一：這次開啟期間第一次切到、且當下不足 3 個 → 跳窗（本函式以「稍後再說」關閉）；否則不得跳窗。
async function goTab(page: Page, popped: Set<Label>, label: Label, k: number): Promise<void> {
  await tabOf(page, label).click();
  await expect(page.getByText(`${label}的餐點`, { exact: true })).toBeVisible();
  if (k < 3 && !popped.has(label)) {
    const popup = popupOf(page, label);
    await expect(popup, `第一次切到不足 3 個的「${label}」應跳窗`).toBeVisible();
    await dismissByLater(popup);
    popped.add(label);
  } else {
    await expectNoPopup(page, `切到「${label}」（K = ${k}，${popped.has(label) ? '這次開啟已跳過窗' : '已足夠'}）不應跳窗`);
  }
}

// 彈窗若會出現，在切換完成的同一個畫面更新內就會出現；多等一下再確認沒有彈窗
async function expectNoPopup(page: Page, message: string): Promise<void> {
  await page.waitForTimeout(300);
  await expect(popupOf(page), message).toHaveCount(0);
}

// ---------- 頁內提示（結果區不足 3 個的卡片）量測 ----------

interface Rect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

interface CardMetrics {
  regionWidth: number;
  regionHeight: number;
  region: Rect;
  hint: Rect;
  hintFontSize: number;
  spin: Rect;
  add: Rect | null;
  reasonText: string | null;
  reasonFontSize: number | null;
  reasonColor: string | null;
  reason: Rect | null;
  pageOverflowsX: boolean;
  innerWidth: number;
}

// 找到「還差 N 個」文字元素與「轉盤！」按鈕，量測兩者最近共同祖先（＝結果區）；彈窗內的同名文字不算
async function cardMetrics(page: Page, remain: number): Promise<CardMetrics | null> {
  return page.evaluate((need) => {
    const norm = (text: string | null): string => (text ?? '').replace(/\s+/g, ' ').trim();
    const visible = (element: Element): boolean =>
      element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden';
    const rectOf = (element: Element): { left: number; right: number; top: number; bottom: number } => {
      const r = element.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    };
    const wanted = `還差 ${need} 個`;
    const hint = Array.from(document.querySelectorAll('body *')).find(
      (element) =>
        !element.closest('[role="dialog"]') &&
        visible(element) &&
        norm(element.textContent) === wanted &&
        !Array.from(element.children).some((child) => norm(child.textContent) === wanted),
    );
    const spin = Array.from(document.querySelectorAll('button')).find(
      (button) => visible(button) && norm(button.textContent) === '轉盤！',
    );
    if (hint === undefined || spin === undefined) return null;
    let region: Element | null = hint.parentElement;
    while (region !== null && !region.contains(spin)) region = region.parentElement;
    if (region === null) return null;

    const add = Array.from(region.querySelectorAll('button')).find(
      (button) => visible(button) && /^[＋+]?\s*新增(早餐|午餐|晚餐|宵夜)餐點$/.test(norm(button.textContent)),
    );
    const ids = (spin.getAttribute('aria-describedby') ?? '').split(/\s+/).filter((id) => id !== '');
    const reason = ids.map((id) => document.getElementById(id)).find((element) => element !== null) ?? null;
    const root = document.documentElement;
    const regionRect = region.getBoundingClientRect();
    return {
      regionWidth: regionRect.width,
      regionHeight: regionRect.height,
      region: rectOf(region),
      hint: rectOf(hint),
      hintFontSize: parseFloat(getComputedStyle(hint).fontSize),
      spin: rectOf(spin),
      add: add === undefined ? null : rectOf(add),
      reasonText: reason === null ? null : norm(reason.textContent),
      reasonFontSize: reason === null ? null : parseFloat(getComputedStyle(reason).fontSize),
      reasonColor: reason === null ? null : getComputedStyle(reason).color,
      reason: reason === null ? null : rectOf(reason),
      pageOverflowsX: root.scrollWidth > root.clientWidth || document.body.scrollWidth > document.body.clientWidth,
      innerWidth: window.innerWidth,
    };
  }, remain);
}

function spinButton(page: Page): Locator {
  return page.getByRole('button', { name: SPIN, exact: true });
}

// 「轉盤！」停用（disabled 屬性，不接受只靠 aria-disabled），按了也不會開始轉動，且 aria-describedby 指向「還差 N 個才能轉」
async function expectSpinDisabledWithReason(page: Page, remain: number): Promise<CardMetrics> {
  const spin = spinButton(page);
  await expect(spin, `「轉盤！」應停用（還差 ${remain} 個）`).toBeDisabled();
  await expect(spin).toHaveJSProperty('disabled', true);
  await expect(page.getByText(`還差 ${remain} 個才能轉`, { exact: true })).toBeVisible();

  const metrics = await cardMetrics(page, remain);
  expect(metrics, `應找得到結果區的「還差 ${remain} 個」與「轉盤！」按鈕`).not.toBeNull();
  if (metrics === null) throw new Error('unreachable');
  expect(metrics.reasonText, '「轉盤！」的 aria-describedby 應指向「還差 N 個才能轉」').toBe(`還差 ${remain} 個才能轉`);
  expect(metrics.reasonFontSize).toBe(14);
  expect(metrics.reasonColor).toBe(MUTED_FG);
  const reason = metrics.reason;
  if (reason === null) throw new Error('unreachable');
  // 原因文字在按鈕正下方 4px
  expect(Math.abs(reason.top - metrics.spin.bottom - 4), `原因文字應在按鈕正下方 4px，實際相距 ${reason.top - metrics.spin.bottom}`).toBeLessThanOrEqual(2);
  expect(reason.left < metrics.spin.right && reason.right > metrics.spin.left, '原因文字與按鈕水平方向重疊').toBe(true);

  // 按了也不會開始轉
  await spin.click({ force: true });
  await page.waitForTimeout(200);
  await expect(page.getByRole('button', { name: '轉動中…', exact: true })).toHaveCount(0);
  return metrics;
}

// 目前畫面完全沒有任何不足 3 個的提示（彈窗必須已關閉）
async function expectNoNotEnoughHints(page: Page): Promise<void> {
  await expect(page.getByText('至少需要 3 個餐點才能轉盤', { exact: true })).toHaveCount(0);
  await expect(page.getByText(/^還差 [123] 個(才能轉)?$/)).toHaveCount(0);
  await expect(page.getByText(/^還需要第 [123] 個餐點$/)).toHaveCount(0);
  await expect(page.getByText(/^(早餐|午餐|晚餐|宵夜)目前 \d+ 個餐點$/)).toHaveCount(0);
  await expect(page.getByText('這個時段還沒有餐點', { exact: true })).toHaveCount(0);
}

// 文字元素或其祖先（到清單列為止、最多 4 層）有 dashed 框線
async function hasDashedBorder(text: Locator): Promise<boolean> {
  return text.evaluate((element) => {
    const sides = ['Top', 'Right', 'Bottom', 'Left'] as const;
    let current: Element | null = element;
    for (let depth = 0; depth < 5 && current !== null; depth++) {
      const style = getComputedStyle(current);
      const dashed = sides.some((side) => style[`border${side}Style`] === 'dashed' && parseFloat(style[`border${side}Width`]) > 0);
      if (dashed) return true;
      if (current.matches('li, [role="listitem"], ul, ol, [role="list"]')) break;
      current = current.parentElement;
    }
    return false;
  });
}

async function topOf(locator: Locator): Promise<number> {
  const box = await locator.boundingBox();
  expect(box, '元素應可見並有版面位置').not.toBeNull();
  if (box === null) throw new Error('unreachable');
  return box.y;
}

// 轉盤上屬於名稱的扇區文字數（沿用 #13 的假設：文字節點，不在清單列、對話框、分頁、按鈕、朗讀區域內，字級 ≤ 20px）
async function sectorLabelCounts(page: Page, names: readonly string[]): Promise<Record<string, number>> {
  return page.evaluate((wanted) => {
    const counts: Record<string, number> = {};
    for (const name of wanted) counts[name] = 0;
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
      counts[own] += 1;
    }
    return counts;
  }, names);
}

// 目前時段有 k 個餐點（k = 0、1、2）時，頁內提示的完整狀態（彈窗必須已關閉）
async function expectInPageHint(page: Page, label: Label, k: number): Promise<void> {
  const need = 3 - k;
  const names = NAMES[label].slice(0, k);

  // 結果區：實線白卡、左側「至少需要 3 個餐點才能轉盤」與 26px「還差 N 個」、中間「新增〇〇餐點」、右側停用的「轉盤！」
  await expect(page.getByText('至少需要 3 個餐點才能轉盤', { exact: true })).toBeVisible();
  await expect(page.getByText(`還差 ${need} 個`, { exact: true })).toBeVisible();
  const metrics = await expectSpinDisabledWithReason(page, need);
  expect(metrics.hintFontSize, '寬版「還差 N 個」為 26px').toBe(26);
  expect(metrics.regionWidth, '預設視窗的結果區寬度 ≥ 700（寬版）').toBeGreaterThanOrEqual(700);
  expect(Math.abs(metrics.regionHeight - 112), `寬版結果區高 112，實際 ${metrics.regionHeight}`).toBeLessThanOrEqual(1);
  expect(metrics.add, `結果區內應有「新增${label}餐點」按鈕`).not.toBeNull();
  await expect(cardAddButton(page, label)).toBeVisible();

  // 轉盤區：虛線圓形佔位與「〇〇目前 K 個餐點」，沒有扇區
  await expect(page.getByText(`${label}目前 ${k} 個餐點`, { exact: true })).toBeVisible();
  const sectors = await sectorLabelCounts(page, NAMES[label]);
  for (const name of NAMES[label]) expect(sectors[name], `不足 3 個時轉盤不顯示扇區「${name}」`).toBe(0);

  // 清單：K = 0 為空狀態；K = 1、2 在既有餐點之後以虛線列標出「還需要第 j 個餐點」（j = K+1…3）
  const empty = page.getByText('這個時段還沒有餐點', { exact: true });
  if (k === 0) {
    await expect(empty).toBeVisible();
    await expect(page.getByText('按「新增餐點」加入第一個', { exact: true })).toBeVisible();
  } else {
    await expect(empty).toHaveCount(0);
    await expect(page.getByText('按「新增餐點」加入第一個', { exact: true })).toHaveCount(0);
  }
  let previousTop = -1;
  for (const name of names) {
    const top = await topOf(page.getByText(name, { exact: true }));
    expect(top, `既有餐點「${name}」依新增順序由上往下`).toBeGreaterThan(previousTop);
    previousTop = top;
  }
  for (let j = 1; j <= 3; j++) {
    const row = page.getByText(`還需要第 ${j} 個餐點`, { exact: true });
    if (k >= 1 && j > k) {
      await expect(row, `K = ${k} 應有「還需要第 ${j} 個餐點」`).toBeVisible();
      expect(await hasDashedBorder(row), `「還需要第 ${j} 個餐點」應是虛線列`).toBe(true);
      const top = await topOf(row);
      expect(top, `虛線列在既有餐點之後、依 k 由上往下`).toBeGreaterThan(previousTop);
      previousTop = top;
    } else {
      await expect(row, `K = ${k} 不應有「還需要第 ${j} 個餐點」`).toHaveCount(0);
    }
  }
}

// ---------- 結果（沿用 #13 的 aria-live 判讀） ----------

async function readResult(page: Page): Promise<{ label: string; name: string } | null> {
  const texts = await page
    .locator('[aria-live="polite"]')
    .evaluateAll((elements) => elements.map((element) => (element.textContent ?? '').trim()));
  for (const text of texts) {
    const match = /^(早餐|午餐|晚餐|宵夜)就吃\s*[：:]?\s*(.+)$/s.exec(text);
    if (match !== null) return { label: match[1], name: match[2].trim() };
  }
  return null;
}

async function waitForResult(page: Page, timeoutMs: number): Promise<{ label: string; name: string }> {
  const holder: { value: { label: string; name: string } | null } = { value: null };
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

// ---------- 窄版彈窗量測（沿用 #12 的做法） ----------

// 對話框內超出對話框左右邊界的元素（含對話框自己的水平捲動）
async function horizontalOverflow(dialog: Locator): Promise<string[]> {
  return dialog.evaluate((root) => {
    const rootRect = root.getBoundingClientRect();
    const problems: string[] = [];
    if (root.scrollWidth > root.clientWidth + 1) problems.push(`對話框水平可捲動 ${root.scrollWidth} > ${root.clientWidth}`);
    for (const element of Array.from(root.querySelectorAll('*'))) {
      const rect = element.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      if (rect.left < rootRect.left - 0.5 || rect.right > rootRect.right + 0.5) {
        problems.push(`${element.tagName.toLowerCase()}「${(element.textContent ?? '').trim().slice(0, 12)}」超出對話框`);
      }
    }
    return problems;
  });
}

// ---------- 測試 ----------

test('不足三個時轉盤停用並在首次到達時跳窗', async () => {
  test.setTimeout(120_000);
  const launched = await launchApp();
  let cleanupError: unknown;
  try {
    const { page } = launched;

    // --- K = 0：開啟時停在不足時段 → 跳窗（規則一「開啟時就停在不足時段」）---
    const initial = await readInitialPeriod(page);
    const popped = new Set<Label>([initial]);
    const popup = popupOf(page, initial);
    await expect(popup).toBeVisible();
    // 彈窗內容：標題、內文、強調框、兩顆按鈕、右上 ✕；主要按鈕預設焦點
    await expect(popup).toContainText(`${initial}還不能轉盤`);
    await expect(popup).toContainText(`每個時段至少需要 3 個餐點才能轉盤。${initial}目前有 0 個餐點。`);
    await expect(popup).toContainText('還差 3 個');
    await expect(popup).toContainText(`新增的餐點會預先勾選「${initial}」`);
    await expect(laterButton(popup)).toBeVisible();
    await expect(popupAddButton(popup, initial)).toBeVisible();
    await expect(closeButton(popup)).toBeVisible();
    await expect(popupAddButton(popup, initial), '主要按鈕「新增〇〇餐點」預設焦點').toBeFocused();
    await dismissByLater(popup);

    // 彈窗關閉後，頁內提示仍在：「轉盤！」停用、下方「還差 3 個才能轉」
    await expect(page.getByText(`${initial}的餐點`, { exact: true })).toBeVisible();
    await expectSpinDisabledWithReason(page, 3);

    // --- 準備其他三個時段：K = 1、2、3（在目前畫面上以只勾該時段的方式新增，不切換分頁、不會跳窗）---
    const others = LABELS.filter((label) => label !== initial);
    const [one, two, three] = others;
    await seed(page, { [one]: 1, [two]: 2, [three]: 3 });
    await expectNoPopup(page, '在目前時段新增其他時段的餐點，不應跳窗');
    await expectSpinDisabledWithReason(page, 3);

    // --- K = 1：這次開啟第一次切到 → 跳窗，內文與強調框用目前的數量 ---
    await tabOf(page, one).click();
    await expect(page.getByText(`${one}的餐點`, { exact: true })).toBeVisible();
    const popupOne = popupOf(page, one);
    await expect(popupOne, `第一次切到只有 1 個餐點的「${one}」應跳窗`).toBeVisible();
    await expect(popupOne).toContainText(`每個時段至少需要 3 個餐點才能轉盤。${one}目前有 1 個餐點。`);
    await expect(popupOne).toContainText('還差 2 個');
    await expect(popupOne).toContainText(`新增的餐點會預先勾選「${one}」`);
    await dismissByLater(popupOne);
    popped.add(one);
    await expectSpinDisabledWithReason(page, 2);

    // --- K = 2 ---
    await tabOf(page, two).click();
    await expect(page.getByText(`${two}的餐點`, { exact: true })).toBeVisible();
    const popupTwo = popupOf(page, two);
    await expect(popupTwo, `第一次切到只有 2 個餐點的「${two}」應跳窗`).toBeVisible();
    await expect(popupTwo).toContainText(`每個時段至少需要 3 個餐點才能轉盤。${two}目前有 2 個餐點。`);
    await expect(popupTwo).toContainText('還差 1 個');
    await expect(popupTwo).toContainText(`新增的餐點會預先勾選「${two}」`);
    await dismissByLater(popupTwo);
    popped.add(two);
    await expectSpinDisabledWithReason(page, 1);

    // --- K = 3：不跳窗、轉盤可按 ---
    await goTab(page, popped, three, 3);
    await expect(spinButton(page)).toBeEnabled();
    await expectNoNotEnoughHints(page);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('頁內提示顯示至少三個與還差幾個', async () => {
  test.setTimeout(120_000);
  const launched = await launchApp();
  let cleanupError: unknown;
  try {
    const { page } = launched;
    const label = await readInitialPeriod(page);
    await dismissByLater(popupOf(page, label));

    // K = 0：提示「還差 3 個」，清單為空狀態（不顯示虛線列，設計稿 10）
    await expectInPageHint(page, label, 0);

    // K = 1：「還差 2 個」，虛線列「還需要第 2 個」「還需要第 3 個」（設計稿 12）
    await addMealHere(page, NAMES[label][0], [label]);
    await expectInPageHint(page, label, 1);

    // K = 2：「還差 1 個」，虛線列只剩「還需要第 3 個」
    await addMealHere(page, NAMES[label][1], [label]);
    await expectInPageHint(page, label, 2);
    await expectNoPopup(page, '新增餐點後不應跳窗（只有切換時段與編輯、刪除會跳窗）');
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('提醒的新增入口預勾該時段', async () => {
  test.setTimeout(120_000);
  const launched = await launchApp();
  let cleanupError: unknown;
  try {
    const { page } = launched;
    const initial = await readInitialPeriod(page);
    const popped = new Set<Label>([initial]);

    // 四個時段各驗一次（含「晚餐」）：先從彈窗按「新增〇〇餐點」，再從提示卡按「新增〇〇餐點」
    for (const [index, label] of [initial, ...LABELS.filter((l) => l !== initial)].entries()) {
      if (index === 0) {
        await expect(popupOf(page, label), '開啟時停在不足的時段：彈窗仍開著').toBeVisible();
      } else {
        await tabOf(page, label).click();
        await expect(page.getByText(`${label}的餐點`, { exact: true })).toBeVisible();
        await expect(popupOf(page, label), `第一次切到不足 3 個的「${label}」應跳窗`).toBeVisible();
        popped.add(label);
      }

      // 彈窗上的主要按鈕：直接開啟新增表單，只預勾該時段，不需切換時段
      const popup = popupOf(page, label);
      await popupAddButton(popup, label).click();
      const dialog = addDialogOf(page);
      await expect(dialog, `從「${label}」彈窗按「新增${label}餐點」應開啟新增表單`).toBeVisible();
      expect(await checkedPeriods(dialog), `彈窗開啟的表單只預勾「${label}」`).toEqual([label]);
      await expect(dialog.getByRole('textbox', { name: '餐點名稱' })).toBeFocused();
      await expect(tabOf(page, label), '沒有切換時段').toBeVisible();
      await expect(page.getByText(`${label}的餐點`, { exact: true })).toBeVisible();

      // 從彈窗新增後取消：不新增、仍為不足狀態、不再跳窗
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await expectNoPopup(page, `取消新增後不應再跳出「${label}」的彈窗`);
      await expect(popupOf(page)).toHaveCount(0);
      await expect(page.getByText('還差 3 個', { exact: true })).toBeVisible();
      await expect(page.getByText('這個時段還沒有餐點', { exact: true })).toBeVisible();

      // 提示卡上的按鈕：同樣直接開啟新增表單、只預勾該時段
      await cardAddButton(page, label).click();
      const fromCard = addDialogOf(page);
      await expect(fromCard, `從「${label}」提示卡按「新增${label}餐點」應開啟新增表單`).toBeVisible();
      expect(await checkedPeriods(fromCard), `提示卡開啟的表單只預勾「${label}」`).toEqual([label]);
      await expect(fromCard.getByRole('textbox', { name: '餐點名稱' })).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(fromCard).toBeHidden();
      await expect(page.getByText(`${label}的餐點`, { exact: true })).toBeVisible();
      await expectNoPopup(page, `取消新增後不應跳窗`);
    }
    expect(popped.size).toBe(4);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('補滿第三個後立即可轉', async () => {
  test.setTimeout(120_000);
  const launched = await launchApp();
  let cleanupError: unknown;
  try {
    const { page } = launched;
    const label = await readInitialPeriod(page);
    await dismissByLater(popupOf(page, label));
    const [first, second, third] = NAMES[label];

    // 先補到 2 個：提示與停用的「轉盤！」
    await addMealHere(page, first, [label]);
    await addMealHere(page, second, [label]);
    await expectInPageHint(page, label, 2);

    // 從提示卡按「新增〇〇餐點」補第三個（不切換時段、不重開 App）
    await cardAddButton(page, label).click();
    const dialog = addDialogOf(page);
    await expect(dialog).toBeVisible();
    expect(await checkedPeriods(dialog)).toEqual([label]);
    await dialog.getByRole('textbox', { name: '餐點名稱' }).fill(third);
    await dialog.getByRole('button', { name: /^[＋+]?\s*新增$/ }).click();
    await expect(dialog).toBeHidden();

    // 提示立即消失、「轉盤！」立即可按、轉盤顯示扇區
    await expect(spinButton(page)).toBeEnabled();
    await expect(spinButton(page)).toHaveJSProperty('disabled', false);
    await expectNoNotEnoughHints(page);
    await expectNoPopup(page, '補滿第三個後不應跳窗');
    await expect(page.getByText(`${label}的餐點`, { exact: true })).toBeVisible();
    const sectors = await sectorLabelCounts(page, NAMES[label]);
    for (const name of NAMES[label]) expect(sectors[name], `補滿後轉盤應顯示扇區「${name}」`).toBe(1);

    // 馬上就能轉，結果來自這三個餐點
    await spinButton(page).click();
    const result = await waitForResult(page, 6000);
    expect(result.label).toBe(label);
    expect(NAMES[label] as readonly string[]).toContain(result.name);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('切換時段時各自顯示足夠或不足狀態', async () => {
  test.setTimeout(120_000);
  const launched = await launchApp();
  let cleanupError: unknown;
  try {
    const { page } = launched;
    const initial = await readInitialPeriod(page);
    await dismissByLater(popupOf(page, initial));
    const popped = new Set<Label>([initial]);

    // 午餐有 3 個、晚餐只有 1 個（在目前畫面上以只勾該時段的方式新增）
    await seed(page, { 午餐: 3, 晚餐: 1 });

    // 切到午餐：足夠，沒有提示、不跳窗、可以轉
    await goTab(page, popped, '午餐', 3);
    await expect(spinButton(page)).toBeEnabled();
    await expectNoNotEnoughHints(page);

    // 從午餐切到晚餐：顯示提醒且「還差 2 個」
    await goTab(page, popped, '晚餐', 1);
    await expectInPageHint(page, '晚餐', 1);

    // 切回午餐：又回到可以正常轉盤，晚餐的提示不會殘留
    await goTab(page, popped, '午餐', 3);
    await expect(spinButton(page)).toBeEnabled();
    await expectNoNotEnoughHints(page);

    // 再切晚餐：提示仍在（同一時段不再跳窗由 AC-6 驗證）
    await goTab(page, popped, '晚餐', 1);
    await expectInPageHint(page, '晚餐', 1);

    // 回午餐真的轉一次（減少動畫：結果立即出現）
    await goTab(page, popped, '午餐', 3);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await spinButton(page).click();
    const result = await waitForResult(page, 3000);
    expect(result.label).toBe('午餐');
    expect(NAMES.午餐 as readonly string[]).toContain(result.name);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('同一時段這次開啟只跳一次窗', async () => {
  test.setTimeout(120_000);
  const launched = await launchApp();
  let current = launched;
  let cleanupError: unknown;
  try {
    const { page } = launched;
    const initial = await readInitialPeriod(page);
    await dismissByLater(popupOf(page, initial));
    const popped = new Set<Label>([initial]);
    const [a, b] = LABELS.filter((label) => label !== initial);

    // 其他時段第一次切到：各跳一次
    await goTab(page, popped, a, 0);
    await goTab(page, popped, b, 0);

    // 切到其他時段再切回：開啟時停在的時段、以及已跳過窗的時段都不再跳窗，只有頁內提示
    for (let round = 0; round < 2; round++) {
      for (const label of [initial, a, b, initial, b, a]) {
        await goTab(page, popped, label, 0);
        await expectSpinDisabledWithReason(page, 3);
        await expect(page.getByText('至少需要 3 個餐點才能轉盤', { exact: true })).toBeVisible();
      }
    }

    // 下一次開啟（關閉後以同一個資料目錄重啟）：這次開啟的紀錄不延續，開啟時停在不足時段又跳窗一次
    await launched.app.close();
    current = await launchWith(launched.userDataDir);
    const reopened = await readInitialPeriod(current.page);
    await dismissByLater(popupOf(current.page, reopened));
    await expectSpinDisabledWithReason(current.page, 3);
  } finally {
    cleanupError = await closeApp(current);
  }
  if (cleanupError) throw cleanupError;
});

test('稍後再說與 Esc 關閉彈窗後頁內提示常駐', async () => {
  test.setTimeout(120_000);
  const launched = await launchApp();
  let cleanupError: unknown;
  try {
    const { page } = launched;
    const initial = await readInitialPeriod(page);
    const [a, b, c] = LABELS.filter((label) => label !== initial);

    // 開啟時的彈窗：按「稍後再說」→ 關閉、頁內提示仍在
    const first = popupOf(page, initial);
    await dismissByLater(first);
    await expectInPageHint(page, initial, 0);

    // 其他時段：按 Esc 關閉；彈窗開著時焦點限制在框內（往前、往後各按 12 次 Tab）
    await tabOf(page, a).click();
    const popupA = popupOf(page, a);
    await expect(popupA).toBeVisible();
    for (const key of ['Tab', 'Shift+Tab']) {
      for (let i = 0; i < 12; i += 1) {
        await page.keyboard.press(key);
        const inside = await popupA.evaluate((el) => el.contains(document.activeElement));
        expect(inside, `彈窗開啟時按 ${key} 第 ${i + 1} 次後焦點離開彈窗`).toBe(true);
      }
    }
    await page.keyboard.press('Escape');
    await expect(popupA).toBeHidden();
    await expect(tabOf(page, a), '關閉後焦點回到觸發的時段分頁').toBeFocused();
    await expect(page.getByText(`${a}的餐點`, { exact: true })).toBeVisible();
    await expectInPageHint(page, a, 0);

    // 其他時段：按右上 ✕ 關閉
    await tabOf(page, b).click();
    const popupB = popupOf(page, b);
    await expect(popupB).toBeVisible();
    await closeButton(popupB).click();
    await expect(popupB).toBeHidden();
    await expect(tabOf(page, b), '關閉後焦點回到觸發的時段分頁').toBeFocused();
    await expectInPageHint(page, b, 0);

    // 第四個時段：再按一次「稍後再說」
    await tabOf(page, c).click();
    const popupC = popupOf(page, c);
    await expect(popupC).toBeVisible();
    await dismissByLater(popupC);
    await expect(tabOf(page, c), '關閉後焦點回到觸發的時段分頁').toBeFocused();
    await expectInPageHint(page, c, 0);

    // 關閉後不再跳窗；頁內提示常駐
    await expectNoPopup(page, '關閉彈窗後不應再跳窗');
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('結果區變窄時改用精簡版不足提示', async () => {
  test.setTimeout(120_000);
  const launched = await launchApp();
  let cleanupError: unknown;
  try {
    const { app, page } = launched;
    const label = await readInitialPeriod(page);
    await dismissByLater(popupOf(page, label));
    await addMealHere(page, NAMES[label][0], [label]);

    // 對照組：預設視窗（結果區寬度 ≥ 700）用寬版，高 112、「還差 2 個」26px
    const wide = await cardMetrics(page, 2);
    expect(wide, '寬版：應找得到結果區的「還差 2 個」與「轉盤！」按鈕').not.toBeNull();
    if (wide === null) throw new Error('unreachable');
    expect(wide.regionWidth).toBeGreaterThanOrEqual(700);
    expect(Math.abs(wide.regionHeight - 112)).toBeLessThanOrEqual(1);
    expect(wide.hintFontSize).toBe(26);

    // 視窗內容寬 1024（轉盤舞台約 612，結果區 < 700）
    await app.evaluate(({ BrowserWindow }) => {
      const win = BrowserWindow.getAllWindows()[0];
      if (win.isMaximized()) win.unmaximize();
      win.setContentSize(1024, 720);
    });
    await expect.poll(() => page.evaluate(() => window.innerWidth), { message: '視窗內容寬應為 1024' }).toBe(1024);

    // 精簡版：高 120、「還差 2 個」24px；資訊不減少，且都在結果區與視窗之內
    await expect(page.getByText('還差 2 個', { exact: true })).toBeVisible();
    await expect(cardAddButton(page, label)).toBeVisible();
    const compact = await expectSpinDisabledWithReason(page, 2);
    expect(compact.regionWidth, `精簡版結果區寬度 ${compact.regionWidth}`).toBeLessThan(700);
    expect(Math.abs(compact.regionHeight - 120), `精簡版結果區高度 ${compact.regionHeight}`).toBeLessThanOrEqual(1);
    expect(compact.hintFontSize).toBe(24);
    expect(compact.add, `精簡版仍有「新增${label}餐點」按鈕`).not.toBeNull();
    const inside = (rect: Rect | null): boolean =>
      rect !== null &&
      rect.left >= compact.region.left - 0.5 &&
      rect.right <= compact.region.right + 0.5 &&
      rect.top >= compact.region.top - 0.5 &&
      rect.bottom <= compact.region.bottom + 0.5 &&
      rect.left >= 0 &&
      rect.right <= compact.innerWidth;
    expect(inside(compact.hint), '「還差 2 個」完整在結果區內').toBe(true);
    expect(inside(compact.add), `「新增${label}餐點」完整在結果區內`).toBe(true);
    expect(inside(compact.spin), '停用的「轉盤！」完整在結果區內').toBe(true);
    expect(inside(compact.reason), '「還差 2 個才能轉」完整在結果區內').toBe(true);
    // 左側（警示＋還差、新增按鈕）在左，右側（轉盤！與原因）在右，互不重疊
    const add = compact.add;
    if (add === null) throw new Error('unreachable');
    expect(compact.hint.right).toBeLessThanOrEqual(compact.spin.left + 0.5);
    expect(add.right).toBeLessThanOrEqual(compact.spin.left + 0.5);
    // 頁面沒有水平捲軸
    expect(compact.pageOverflowsX).toBe(false);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('窄版不足彈窗完整顯示', async () => {
  test.setTimeout(120_000);
  const launched = await launchApp();
  let cleanupError: unknown;
  try {
    const { app, page } = launched;
    const label = await readInitialPeriod(page);
    const popup = popupOf(page, label);
    await expect(popup).toBeVisible();

    // 把視窗外框設為 480×600（BrowserWindow.setSize 指含標題列與框線的外框）
    const size = await app.evaluate(({ BrowserWindow }) => {
      const win = BrowserWindow.getAllWindows()[0];
      if (win.isMaximized()) win.unmaximize();
      win.setSize(480, 600);
      return win.getSize();
    });
    expect(size).toEqual([480, 600]);
    await expect.poll(() => page.evaluate(() => window.innerWidth), { message: '視窗縮小後 renderer 的寬度應小於 480' }).toBeLessThan(480);
    const viewport = await page.evaluate(() => ({
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(viewport.innerWidth).toBeGreaterThan(400);
    expect(viewport.innerHeight).toBeLessThan(600);

    // 彈窗仍在、不超出視窗：寬 = 視窗內容寬 − 32（有垂直捲軸時以去掉捲軸的寬度也算）、置中、高 ≤ 內容高 − 32
    await expect(popup).toBeVisible();
    const box = await popup.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom };
    });
    expect(
      Math.min(Math.abs(box.width - (viewport.innerWidth - 32)), Math.abs(box.width - (viewport.clientWidth - 32))),
      `彈窗寬 ${box.width}，內容寬 ${viewport.innerWidth}（扣除捲軸 ${viewport.clientWidth}）`,
    ).toBeLessThanOrEqual(2);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.right).toBeLessThanOrEqual(viewport.innerWidth);
    expect(box.bottom).toBeLessThanOrEqual(viewport.innerHeight);
    expect(box.height).toBeLessThanOrEqual(viewport.innerHeight - 32 + 1);
    const centerX = box.x + box.width / 2;
    expect(
      Math.min(Math.abs(centerX - viewport.innerWidth / 2), Math.abs(centerX - viewport.clientWidth / 2)),
      '水平置中',
    ).toBeLessThanOrEqual(2);
    expect(Math.abs(box.y + box.height / 2 - viewport.innerHeight / 2), '垂直置中').toBeLessThanOrEqual(2);

    // 寬度 < 640：標題 20px；沒有水平捲軸、內容不超出彈窗
    const title = popup.getByText(`${label}還不能轉盤`, { exact: true });
    await expect(title).toBeVisible();
    expect(await title.evaluate((el) => getComputedStyle(el).fontSize)).toBe('20px');
    expect(await horizontalOverflow(popup)).toEqual([]);

    // 標題、「還差 N 個」、「稍後再說」「新增〇〇餐點」都看得到也按得到（trial：做完可見、穩定、未被遮住的檢查但不實際點擊）
    const need = popup.getByText('還差 3 個'); // 強調框內與「新增的餐點會預先勾選…」可能同一元素，故不用 exact
    const later = laterButton(popup);
    const primary = popupAddButton(popup, label);
    await expect(need).toBeVisible();
    await need.scrollIntoViewIfNeeded();
    for (const target of [title, need, later, primary]) {
      await expect(target).toBeVisible();
      const rect = await target.boundingBox();
      expect(rect, '元素應有版面位置').not.toBeNull();
      if (rect === null) throw new Error('unreachable');
      expect(rect.x).toBeGreaterThanOrEqual(0);
      expect(rect.x + rect.width).toBeLessThanOrEqual(viewport.innerWidth);
      expect(rect.y).toBeGreaterThanOrEqual(0);
      expect(rect.y + rect.height).toBeLessThanOrEqual(viewport.innerHeight);
    }
    await later.click({ trial: true });
    await primary.click({ trial: true });

    // 兩顆按鈕：同一列時「稍後再說」在左、主要按鈕在右；放不下堆疊時主要按鈕在上
    const laterBox = await later.boundingBox();
    const primaryBox = await primary.boundingBox();
    if (laterBox === null || primaryBox === null) throw new Error('按鈕應有版面位置');
    if (Math.abs(laterBox.y - primaryBox.y) <= 4) {
      expect(primaryBox.x, '同一列：主要按鈕在右').toBeGreaterThan(laterBox.x);
    } else {
      expect(primaryBox.y, '堆疊：主要按鈕在上').toBeLessThan(laterBox.y);
    }

    // 真的按得到：按「稍後再說」關閉，頁內提示仍在
    await later.click();
    await expect(popup).toBeHidden();
    await expect(page.getByText('還差 3 個才能轉', { exact: true })).toBeVisible();
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

// =====================================================================================================================
// AC-11、AC-12（契約 v3.4 同步，2026-12-26）
// =====================================================================================================================

// ---------- AC-11：虛線佔位的轉盤根元素 ----------

// 轉盤根元素（契約 §7.4：任何模式都存在，`aria-roledescription="轉盤"`）
function wheelRoot(page: Page): Locator {
  return page.locator('[aria-roledescription="轉盤"]');
}

// 目前時段有 k 個餐點（k = 0、1、2）時的虛線佔位：根元素 aria-label「〇〇轉盤，K 個餐點」、不含方向鍵提示、tabindex=-1、沒有扇區名稱元素
async function expectPlaceholderWheel(page: Page, label: Label, k: number): Promise<void> {
  const wheel = wheelRoot(page);
  await expect(wheel, `「${label}」（${k} 個）應只有一個轉盤根元素`).toHaveCount(1);
  await expect(wheel, `「${label}」（${k} 個）轉盤根元素的 aria-label`).toHaveAttribute('aria-label', `${label}轉盤，${k} 個餐點`);
  await expect(wheel, '虛線佔位不含「用左右方向鍵查看名稱」').not.toHaveAttribute('aria-label', /用左右方向鍵查看名稱/);
  await expect(wheel, '虛線佔位的轉盤根元素 tabindex 為 -1').toHaveAttribute('tabindex', '-1');
  await expect(page.getByTestId('wheel-sector-label'), '虛線佔位沒有扇區名稱元素').toHaveCount(0);
  await expect(page.getByText(`${label}目前 ${k} 個餐點`, { exact: true }), '仍是虛線佔位').toBeVisible();
}

test('虛線佔位轉盤的 aria-label 為時段與餐點數且不可聚焦', async () => {
  test.setTimeout(120_000);
  const launched = await launchApp();
  let cleanupError: unknown;
  try {
    const { page } = launched;
    const initial = await readInitialPeriod(page);
    await dismissByLater(popupOf(page, initial));
    const popped = new Set<Label>([initial]);

    // 宵夜只有 1 個餐點，我正在看宵夜（在目前畫面上以只勾宵夜的方式新增，再切到宵夜）
    await addMealHere(page, NAMES.宵夜[0], ['宵夜']);
    await goTab(page, popped, '宵夜', 1);
    await expectPlaceholderWheel(page, '宵夜', 1);

    // 虛線佔位不是 Tab 停駐點：連按 Tab 一圈，焦點從不落在轉盤根元素上（邊界情境「虛線佔位的無障礙名稱」）
    await page.evaluate(() => {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    });
    for (let i = 0; i < 20; i += 1) {
      await page.keyboard.press('Tab');
      const onWheel = await wheelRoot(page).evaluate((el) => el === document.activeElement);
      expect(onWheel, `第 ${i + 1} 次 Tab 後焦點不應停在虛線佔位上`).toBe(false);
    }

    // 新增一個勾宵夜的餐點（宵夜變成 2 個）：aria-label 即時變成「宵夜轉盤，2 個餐點」，仍是虛線佔位
    await addMealHere(page, NAMES.宵夜[1], ['宵夜']);
    await expectPlaceholderWheel(page, '宵夜', 2);

    // 早餐沒有任何餐點：「早餐轉盤，0 個餐點」
    await goTab(page, popped, '早餐', 0);
    await expectPlaceholderWheel(page, '早餐', 0);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

// ---------- AC-12：補到第 3 個後焦點移到「轉盤！」 ----------

interface DinnerTwo {
  launched: Launched;
  // 開啟時預選的時段（已用「稍後再說」關閉開啟時的彈窗）
  initial: Label;
}

// 啟動 App，把晚餐補到剛好 2 個（只勾晚餐；在目前畫面上新增，不切換分頁，因此晚餐這次開啟還沒被切到過，除非開啟時就停在晚餐）
async function launchWithDinnerTwo(): Promise<DinnerTwo> {
  return launchWithDinnerMeals(2);
}

// 啟動 App，把晚餐補到剛好 count 個（AC-10 用 1 個、AC-12 用 2 個；做法同上：開啟時的彈窗先關閉，再在目前畫面上新增只勾晚餐的餐點）
async function launchWithDinnerMeals(count: 1 | 2): Promise<DinnerTwo> {
  const launched = await launchApp();
  try {
    const { page } = launched;
    const initial = await readInitialPeriod(page);
    await dismissByLater(popupOf(page, initial));
    for (let i = 0; i < count; i += 1) await addMealHere(page, NAMES.晚餐[i], ['晚餐']);
    return { launched, initial };
  } catch (error) {
    await closeApp(launched);
    throw error;
  }
}

// 在已開啟的新增表單新增第 3 個晚餐餐點，並確認補到 3 個後：「新增晚餐餐點」消失、焦點在可以按的「轉盤！」、不跳窗
async function addThirdDinnerAndExpectSpinFocused(page: Page, how: string): Promise<void> {
  const dialog = addDialogOf(page);
  await expect(dialog, `${how}：應開啟新增表單`).toBeVisible();
  expect(await checkedPeriods(dialog), `${how}：表單只預勾「晚餐」`).toEqual(['晚餐']);
  await dialog.getByRole('textbox', { name: '餐點名稱' }).fill(NAMES.晚餐[2]);
  const add = dialog.getByRole('button', { name: /^[＋+]?\s*新增$/ });
  await expect(add).toBeEnabled();
  await add.click();
  await expect(dialog, `${how}：新增成功後表單關閉`).toBeHidden();

  await expect(cardAddButton(page, '晚餐'), `${how}：補到 3 個後「新增晚餐餐點」按鈕消失`).toHaveCount(0);
  const spin = spinButton(page);
  await expect(spin, `${how}：「轉盤！」可以按`).toBeEnabled();
  await expect(spin).toHaveJSProperty('disabled', false);
  await expect(spin, `${how}：焦點在「轉盤！」`).toBeFocused();
  await expectNoPopup(page, `${how}：補到第 3 個後不應跳窗`);
  await expectNoNotEnoughHints(page);
}

test('補到第三個後焦點移到轉盤按鈕', async () => {
  test.setTimeout(180_000);

  // --- 入口一：晚餐只有 2 個、這次開啟第一次切到晚餐而跳出彈窗 → 按彈窗的「新增晚餐餐點」---
  const viaPopup = await launchWithDinnerTwo();
  let current = viaPopup.launched;
  let cleanupError: unknown;
  try {
    if (viaPopup.initial === '晚餐') {
      // 開啟時就停在晚餐：關閉後以同一個資料目錄重開，開啟時停在晚餐（已有 2 個）→ 彈窗在開啟時跳出
      await viaPopup.launched.app.close();
      current = await launchWith(viaPopup.launched.userDataDir);
    } else {
      await tabOf(current.page, '晚餐').click();
    }
    const popup = popupOf(current.page, '晚餐');
    await expect(popup, '這次開啟第一次來到只有 2 個餐點的晚餐應跳窗').toBeVisible();
    await expect(popup).toContainText('晚餐目前有 2 個餐點');
    await popupAddButton(popup, '晚餐').click();
    await addThirdDinnerAndExpectSpinFocused(current.page, '彈窗入口');
  } finally {
    cleanupError = await closeApp(current);
  }
  if (cleanupError) throw cleanupError;

  // --- 入口二：晚餐只有 2 個、彈窗已關閉 → 直接按結果區的「新增晚餐餐點」---
  const viaCard = await launchWithDinnerTwo();
  try {
    const { page } = viaCard.launched;
    const popped = new Set<Label>([viaCard.initial]);
    await goTab(page, popped, '晚餐', 2); // 第一次切到會跳窗，由 goTab 以「稍後再說」關閉
    await expect(page.getByText('還差 1 個', { exact: true })).toBeVisible();
    await cardAddButton(page, '晚餐').click();
    await addThirdDinnerAndExpectSpinFocused(page, '結果區按鈕入口');
  } finally {
    cleanupError = await closeApp(viaCard.launched);
  }
  if (cleanupError) throw cleanupError;
});

// =====================================================================================================================
// AC-10（契約批次 qa-sync，U-05；契約 §7.6，2026-12-26）：彈窗開啟的新增表單關閉後，焦點在結果區的「新增晚餐餐點」
// =====================================================================================================================

test('從彈窗開啟的新增表單關閉後焦點在結果區的新增按鈕', async () => {
  test.setTimeout(480_000);

  // 表單關閉的四種方式；每一種都從同樣的起始狀態全新啟動（晚餐只有 1 個、彈窗要「這次開啟第一次」才會跳）
  const exits: readonly { how: string; remain: number; close: (page: Page, dialog: Locator) => Promise<void> }[] = [
    {
      how: '按「取消」',
      remain: 2,
      close: async (_page, dialog) => {
        await dialog.getByRole('button', { name: '取消', exact: true }).click();
      },
    },
    {
      how: 'Esc',
      remain: 2,
      close: async (page) => {
        await page.keyboard.press('Escape');
      },
    },
    {
      how: '✕',
      remain: 2,
      close: async (_page, dialog) => {
        await dialog.getByRole('button', { name: '關閉', exact: true }).click();
      },
    },
    {
      how: '新增一個勾晚餐的餐點成功（晚餐變成 2 個，仍不足）',
      remain: 1,
      close: async (_page, dialog) => {
        await dialog.getByRole('textbox', { name: '餐點名稱' }).fill(NAMES.晚餐[1]);
        const add = dialog.getByRole('button', { name: /^[＋+]?\s*新增$/ });
        await expect(add).toBeEnabled();
        await add.click();
      },
    },
  ];

  for (const { how, remain, close } of exits) {
    const started = await launchWithDinnerMeals(1);
    let current = started.launched;
    let cleanupError: unknown;
    try {
      if (started.initial === '晚餐') {
        // 開啟時就停在晚餐：關閉後以同一個資料目錄重開，開啟時停在晚餐（已有 1 個）→ 彈窗在開啟時跳出
        await started.launched.app.close();
        current = await launchWith(started.launched.userDataDir);
      } else {
        await tabOf(current.page, '晚餐').click();
      }
      const { page } = current;
      const popup = popupOf(page, '晚餐');
      await expect(popup, `${how}：這次開啟第一次來到只有 1 個餐點的晚餐應跳窗`).toBeVisible();
      await expect(popup).toContainText('晚餐目前有 1 個餐點');

      // 按彈窗的「新增晚餐餐點」：彈窗關閉、新增表單開啟並預勾晚餐
      await popupAddButton(popup, '晚餐').click();
      const dialog = addDialogOf(page);
      await expect(dialog, `${how}：應開啟新增表單`).toBeVisible();
      await expect(popup, `${how}：開啟新增表單後彈窗關閉`).toBeHidden();
      expect(await checkedPeriods(dialog), `${how}：表單只預勾「晚餐」`).toEqual(['晚餐']);

      // 關閉表單（或新增成功後表單關閉）
      await close(page, dialog);
      await expect(dialog, `${how}：表單關閉`).toBeHidden();

      // 焦點在結果區的「新增晚餐餐點」（此時彈窗已關閉，畫面上只有這一顆同名按鈕）
      await expect(cardAddButton(page, '晚餐'), `${how}：表單關閉後焦點應在結果區的「新增晚餐餐點」`).toBeFocused();
      await expect(page.getByText(`還差 ${remain} 個`, { exact: true }), `${how}：晚餐仍不足，頁內提示常駐`).toBeVisible();
      await expectNoPopup(page, `${how}：表單關閉後不應再跳窗`);
    } finally {
      cleanupError = await closeApp(current);
    }
    if (cleanupError) throw cleanupError;
  }
});
