// QA 驗收測試：Issue #17 AC-1 至 AC-11（十一條都是 integration，沒有單元測試；AC-9 對應「錯誤與邊界情境」表「繞過 renderer」列）
// 依據：Issue #17「規則或規格」「錯誤與邊界情境」「驗收條件」「驗收測試」；
//       設計稿 docs/design/exports/22、50、11 與 docs/design/README.md §4.4 第 2 點、§4.7、§4.10、§8.3「對話框」。
//
// 啟動方式（契約 §9，followups Q-02）：所有測試只經由 launchWithMeals() 啟動並準備初始狀態；
//   launchWithMeals() 把依建立順序排列的 { name, periods }[] 當成種子（§9.3，建立順序＝建立時間順序＝清單順序），
//   交給共用模組 support/hunger-app.ts 的 launchApp(plan) 啟動（引導已完成、開啟時的不足彈窗與時段切換都由共用模組處理）。
//   本檔驗收的是刪除，不是新增餐點，所以餐點不再經畫面新增。
//   重開 App（驗證重開後資料仍在）也走同一個函式：傳入 userDataDir 且 meals 為空＝沿用該目錄、不重寫餐點庫（§9.2）。
//   meals 是依建立順序排列的 { name, periods }[]（一個餐點可勾多個時段），與 #16 的 launchWithMeals 同形。
//   selectTab() 內仍以 dismissNotEnoughPopup() 處理切換時段時的「〇〇還不能轉盤」彈窗。
//
// 假設（Issue 未明確定義，採最保守寫法；見 QA 回報的「契約缺口」）：
//  - 時段分頁沿用 #11（getByRole('tab')、面板標題「〇〇的餐點」）；新增餐點沿用 #12（dialog「新增餐點」、textbox「餐點名稱」、
//    時段 checkbox、button「＋ 新增」）；清單列＝role 為 listitem 的元素；「轉盤！／轉動中…／再轉一次」按鈕沿用 #13；
//    不足彈窗與頁內提示沿用 #14（彈窗＝名稱含「〇〇還不能轉盤」的 dialog、按鈕「稍後再說」）。
//  - 刪除入口＝名稱為「刪除 X」的 button（Issue：aria-label="刪除 X"，X 為餐點名稱）。
//  - 確認對話框＝名稱為「刪除「X」？」的 dialog（標題文字當作無障礙名稱；全形引號「」與全形問號）。
//    對話框內：說明文字、時段標籤（只含時段名稱的文字元素）、不足／仍可轉的各一行文字、提示文字，
//    按鈕「取消」「刪除」（圖示不算名稱）與 ✕（無障礙名稱沿用 #12 的假設「關閉」）。
//  - 錯誤樣式：不足那一行文字的 computed color 為 #B91C1C（Issue §3.1 color-error），且該文字元素或其祖先（到對話框為止）有 #B91C1C 的框線
//    （＝紅框；設計稿 22 的紅框內也放了「仍可轉盤」那一行，所以不斷言一般文字行不在紅框內，只斷言它不是紅字）。
//    「沒有任何時段不足 → 不顯示錯誤樣式框」＝對話框內「不在按鈕裡」的元素都沒有 #B91C1C 框線。
//  - 焦點：關閉確認框（取消、✕、Esc）後焦點回到觸發的「刪除 X」按鈕（設計 §4.10 對話框總則；沿用 #12、#16 的做法）。
//  - 轉動中鎖定訊息「轉盤停下後，才能切換時段或修改餐點」沿用 #16（設計 §3.3／§4.2 的鎖定說明）。
//  - 資料檔固定檔名 hunger-meals.json、位於 userData 根目錄（#12 Issue 規定）；JSON 結構 Issue 未定義，
//    測試不假設結構：蒐集所有字串值，餐點 id 取「含該名稱字串值且有 id 欄位」的物件（缺口）。
//  - 繞過 renderer：以 renderer 呼叫 preload 暴露的 `window.hunger.deleteMeal(id)`（位置參數：餐點 id）。
//    方法名稱與拒絕的表現方式 Issue 皆未定義，測試只斷言「資料檔不變」，不斷言拒絕的表現方式；
//    並以同一個 API 送出合法請求作為對照組。
//  - 視窗尺寸：AC-8 以 `BrowserWindow.setSize(480, 600)` 設定含框架的外框（#10「測試工具契約」；官方文件：setSize 為外框、
//    setContentSize 為內容區）；其餘測試的內容區尺寸以 `setContentSize(1280, 800)` 設定。
//    窄版只檢查確認對話框：先在桌面寬度開啟確認框再縮小視窗，因此不依賴 #27 的主畫面窄版版面。
//  - 對話框共用窄版規則（Issue #12）：寬 = 內容寬 − 32、最大高 = 內容高 − 32、置中；寬度 < 640 時標題 20px（桌面 22px）；
//    確認框桌面寬 520–540；標題列與底部按鈕列固定、中間內容在框內垂直捲動；任何寬度都沒有水平捲軸。
//  - 「在名稱含 HTML 的餐點上，標題與時段標籤以文字節點顯示」（SEC-A #3）：以名稱 `<i>炸</i>`（剛好 8 個字）驗證。
import * as fs from 'node:fs';
import * as path from 'node:path';
import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { LABELS, appFiles, applySize, closeApp, dismissAnyPopup, launchApp, skipOnboardingIfShown } from './support/hunger-app';
import type { Label, Launched, MealSeed } from './support/hunger-app';

const SPIN = '轉盤！';
const RESPIN = '再轉一次';
const SPINNING = '轉動中…';
const LOCK_MESSAGE = '轉盤停下後，才能切換時段或修改餐點';
const MEALS_FILE = 'hunger-meals.json';

// Issue／設計稿 §3.1 規定的顏色，換算成瀏覽器 computed style 的格式
const ERROR_FG = 'rgb(185, 28, 28)'; // color-error #B91C1C

const ONLY_REMOVE_NOTE = '只想讓它離開某個時段？請改用「編輯」取消勾選。';
const DESCRIPTION = '會從整個餐點庫刪除，以下所有時段都會同時移除它：';

interface Size {
  width: number;
  height: number;
}
const WIDE: Size = { width: 1280, height: 800 };

// ---------- 啟動與準備初始狀態（唯一入口） ----------

interface LaunchPlan {
  // 依建立順序排列的餐點（建立時間順序＝清單順序）；沿用 userDataDir 重開時給空陣列＝不重寫餐點庫
  meals: readonly MealSeed[];
  // 視窗內容區尺寸；預設 1280×800
  size?: Size;
  // 啟動完成後停在哪個時段；預設為第一個餐點的第一個時段（沒有餐點、也沒指定時不切換）
  tab?: Label;
  // 沿用既有的 userData 目錄（重開 App 用）；不指定就建立全新的暫存目錄
  userDataDir?: string;
}

// 啟動 App 並準備初始狀態：餐點以種子寫入，經共用 launchApp(plan) 啟動。
// 沿用既有 userDataDir（重開 App）時不寫種子、不重寫餐點庫：契約 §9.2.1（P-06）規定 meals 未給且引導已完成時
// launchApp 會直接拋出，所以重開改用 launchApp({ userDataDir, mainScreen: false }) 啟動，
// 再自己補上等價的 §9.4 步驟（做法同 persistence.spec.ts 的 reopenApp，followups Q-38）。
async function launchWithMeals(plan: LaunchPlan): Promise<Launched> {
  const size = plan.size ?? WIDE;
  if (plan.userDataDir !== undefined) return reopenWith(plan.userDataDir, plan.tab, size);
  return launchApp({
    meals: plan.meals,
    tab: plan.tab,
    size: { kind: 'content', width: size.width, height: size.height },
  });
}

// 重開 App：等四個分頁、調成預設內容區、略過引導（若有）、關掉開啟時的不足彈窗（若有）、切到指定時段（若有）、套用尺寸
async function reopenWith(userDataDir: string, tab: Label | undefined, size: Size): Promise<Launched> {
  const launched = await launchApp({ userDataDir, mainScreen: false });
  try {
    const { app, page } = launched;
    await expect(page.locator('[role="tab"]')).toHaveCount(4);
    await applySize(app, page, { kind: 'content', width: WIDE.width, height: WIDE.height });
    const skipped = await skipOnboardingIfShown(page, 1500);
    await dismissAnyPopup(page, skipped ? 300 : 600);
    if (tab !== undefined) await selectTab(page, tab);
    await applySize(app, page, { kind: 'content', width: size.width, height: size.height });
  } catch (error) {
    await launched.app.close().catch(() => undefined);
    throw error;
  }
  return launched;
}

// 只關閉 App，不刪目錄（需要重開的測試用）
async function closeOnly({ app }: Launched): Promise<void> {
  await app.close().catch(() => undefined);
}

// ---------- #14 的不足彈窗 ----------

function popupOf(page: Page, label?: Label): Locator {
  return page.getByRole('dialog', { name: label === undefined ? /(早餐|午餐|晚餐|宵夜)還不能轉盤/ : `${label}還不能轉盤` });
}

// 若出現（切到或開啟時停在不足 3 個的時段）就按「稍後再說」；沒出現就直接回傳。
async function dismissNotEnoughPopup(page: Page): Promise<void> {
  const popup = popupOf(page);
  try {
    await popup.waitFor({ state: 'visible', timeout: 1000 });
  } catch {
    return;
  }
  await popup.getByRole('button', { name: '稍後再說', exact: true }).click();
  await expect(popup).toBeHidden();
}

// 彈窗若會出現，在畫面更新的同一時間就會出現；多等一下再確認沒有彈窗
async function expectNoPopup(page: Page, message: string): Promise<void> {
  await page.waitForTimeout(300);
  await expect(popupOf(page), message).toHaveCount(0);
}

async function dismissPopup(popup: Locator): Promise<void> {
  await popup.getByRole('button', { name: '稍後再說', exact: true }).click();
  await expect(popup).toBeHidden();
}

// ---------- 分頁與新增餐點（沿用 #11、#12 的假設） ----------

function tabOf(page: Page, label: Label): Locator {
  return page.getByRole('tab').filter({ hasText: label });
}

// 切到指定時段；若跳出不足彈窗就關掉（不論這次開啟是否跳過）
async function selectTab(page: Page, label: Label): Promise<void> {
  await tabOf(page, label).click();
  await dismissNotEnoughPopup(page);
  await expect(page.getByText(`${label}的餐點`, { exact: true })).toBeVisible();
}

// 切到「已知有 3 個以上餐點」的時段：嚴格要求不跳窗
async function selectEnoughTab(page: Page, label: Label): Promise<void> {
  await tabOf(page, label).click();
  await expect(page.getByText(`${label}的餐點`, { exact: true })).toBeVisible();
  await expectNoPopup(page, `切到餐點足夠的「${label}」不應跳窗`);
}

function addDialogOf(page: Page): Locator {
  return page.getByRole('dialog', { name: '新增餐點' });
}

function periodBox(dialog: Locator, label: Label): Locator {
  return dialog.getByRole('checkbox', { name: label, exact: true });
}

async function setPeriods(dialog: Locator, periods: readonly Label[]): Promise<void> {
  for (const label of LABELS) {
    await periodBox(dialog, label).setChecked(periods.includes(label));
  }
}

// 在目前正在看的時段開啟新增表單，新增一個勾指定時段的餐點
async function addMealHere(page: Page, name: string, periods: readonly Label[]): Promise<void> {
  await page.getByRole('button', { name: '新增餐點', exact: true }).click();
  const dialog = addDialogOf(page);
  await expect(dialog).toBeVisible();
  await dialog.getByRole('textbox', { name: '餐點名稱' }).fill(name);
  await setPeriods(dialog, periods);
  const add = dialog.getByRole('button', { name: /^[＋+]?\s*新增$/ });
  await expect(add).toBeEnabled();
  await add.click();
  await expect(dialog).toBeHidden();
}

// ---------- 刪除確認 ----------

function deleteButtonOf(page: Page, name: string): Locator {
  return page.getByRole('button', { name: `刪除 ${name}`, exact: true });
}

function deleteDialogOf(page: Page, name: string): Locator {
  return page.getByRole('dialog', { name: `刪除「${name}」？` });
}

function cancelButton(dialog: Locator): Locator {
  return dialog.getByRole('button', { name: '取消', exact: true });
}

function confirmButton(dialog: Locator): Locator {
  return dialog.getByRole('button', { name: '刪除', exact: true });
}

function closeButton(dialog: Locator): Locator {
  return dialog.getByRole('button', { name: '關閉', exact: true });
}

// 開啟某個餐點的刪除確認（餐點必須在目前時段的清單中）
async function openDelete(page: Page, name: string): Promise<Locator> {
  await deleteButtonOf(page, name).click();
  const dialog = deleteDialogOf(page, name);
  await expect(dialog).toBeVisible();
  return dialog;
}

// 以畫面操作確認刪除（對話框必須已開啟）
async function confirmDelete(dialog: Locator): Promise<void> {
  await expect(confirmButton(dialog)).toBeEnabled();
  await confirmButton(dialog).click();
  await expect(dialog).toBeHidden();
}

// 「刪除後〇〇只剩 N 個，還差 3−N 個才能轉盤」（刪除後 < 3 個）
function shortLine(dialog: Locator, label: Label, left: number): Locator {
  return dialog.getByText(`刪除後${label}只剩 ${left} 個，還差 ${3 - left} 個才能轉盤`, { exact: true });
}

// 「〇〇會剩 N 個，仍可轉盤。」（刪除後 ≥ 3 個）
function enoughLine(dialog: Locator, label: Label, left: number): Locator {
  return dialog.getByText(`${label}會剩 ${left} 個，仍可轉盤。`, { exact: true });
}

function anyShortLine(dialog: Locator): Locator {
  return dialog.getByText(/^刪除後(早餐|午餐|晚餐|宵夜)只剩 \d+ 個，還差 \d+ 個才能轉盤$/);
}

function anyEnoughLine(dialog: Locator): Locator {
  return dialog.getByText(/^(早餐|午餐|晚餐|宵夜)會剩 \d+ 個，仍可轉盤。$/);
}

// 對話框內「所屬時段」標籤：只含時段名稱的文字元素
async function expectDialogTags(dialog: Locator, tags: readonly Label[]): Promise<void> {
  for (const label of LABELS) {
    await expect(dialog.getByText(label, { exact: true }), `確認框內「${label}」標籤`).toHaveCount(tags.includes(label) ? 1 : 0);
  }
}

async function colorOf(locator: Locator): Promise<string> {
  return locator.evaluate((el) => getComputedStyle(el).color);
}

// 文字元素或其祖先（到對話框為止）有 #B91C1C 的框線（＝紅框）
async function hasErrorBorderAround(line: Locator): Promise<boolean> {
  return line.evaluate((el, errorColor) => {
    const root = el.closest('[role="dialog"], dialog');
    for (let cur: Element | null = el; cur && cur !== root; cur = cur.parentElement) {
      const style = getComputedStyle(cur);
      const sides = [style.borderTopColor, style.borderRightColor, style.borderBottomColor, style.borderLeftColor];
      const widths = [style.borderTopWidth, style.borderRightWidth, style.borderBottomWidth, style.borderLeftWidth];
      if (sides.some((color, i) => color === errorColor && parseFloat(widths[i]) > 0)) return true;
    }
    return false;
  }, ERROR_FG);
}

// 對話框內「不在按鈕裡」的元素是否有 #B91C1C 的框線（＝有沒有錯誤樣式框）
async function hasAnyErrorBox(dialog: Locator): Promise<boolean> {
  return dialog.evaluate((root, errorColor) => {
    for (const el of Array.from(root.querySelectorAll('*'))) {
      if (el.closest('button') !== null) continue;
      const style = getComputedStyle(el);
      const sides = [style.borderTopColor, style.borderRightColor, style.borderBottomColor, style.borderLeftColor];
      const widths = [style.borderTopWidth, style.borderRightWidth, style.borderBottomWidth, style.borderLeftWidth];
      if (sides.some((color, i) => color === errorColor && parseFloat(widths[i]) > 0)) return true;
    }
    return false;
  }, ERROR_FG);
}

// 不足那一行：錯誤樣式（紅字、紅框）
async function expectErrorStyle(line: Locator, title: string): Promise<void> {
  await expect(line, `${title}應可見`).toBeVisible();
  expect(await colorOf(line.first()), `${title}應為紅字（#B91C1C）`).toBe(ERROR_FG);
  expect(await hasErrorBorderAround(line.first()), `${title}應在紅框內（#B91C1C 框線）`).toBe(true);
}

// 仍可轉盤那一行：一般文字（不是紅字）
async function expectPlainStyle(line: Locator, title: string): Promise<void> {
  await expect(line, `${title}應可見`).toBeVisible();
  expect(await colorOf(line.first()), `${title}應為一般文字，不是紅字`).not.toBe(ERROR_FG);
}

// 確認框固定出現的部分：說明、提示、按鈕
async function expectDialogChrome(dialog: Locator, name: string): Promise<void> {
  await expect(dialog.getByText(`刪除「${name}」？`, { exact: true }), '標題「刪除「X」？」').toBeVisible();
  await expect(dialog.getByText(DESCRIPTION, { exact: true })).toBeVisible();
  await expect(dialog.getByText(ONLY_REMOVE_NOTE, { exact: true })).toBeVisible();
  await expect(cancelButton(dialog)).toBeVisible();
  await expect(confirmButton(dialog)).toBeVisible();
  await expect(closeButton(dialog)).toBeVisible();
}

// ---------- 清單、計數與資料檔 ----------

function rowsOf(page: Page): Locator {
  return page.getByRole('listitem');
}

// 目前時段清單由上往下的餐點列文字（含時段標籤）
async function rowTexts(page: Page): Promise<string[]> {
  return rowsOf(page).evaluateAll((rows) => rows.map((row) => (row.textContent ?? '').trim()));
}

// 目前時段清單由上往下的餐點名稱（去掉列上的時段標籤文字）
async function rowNames(page: Page): Promise<string[]> {
  return (await rowTexts(page)).map((text) => text.replace(/(早餐|午餐|晚餐|宵夜)/g, ''));
}

// 時段分頁上的計數徽章（分頁文字裡最後一組數字）
async function badgeCount(page: Page, label: Label): Promise<number | null> {
  return tabOf(page, label).evaluate((el) => {
    const matches = (el.textContent ?? '').match(/\d+/g);
    return matches === null ? null : Number(matches[matches.length - 1]);
  });
}

async function badgeCounts(page: Page): Promise<Record<Label, number | null>> {
  return {
    早餐: await badgeCount(page, '早餐'),
    午餐: await badgeCount(page, '午餐'),
    晚餐: await badgeCount(page, '晚餐'),
    宵夜: await badgeCount(page, '宵夜'),
  };
}

interface TabView {
  badge: number | null;
  subtitle: string | null;
  rows: string[];
}

// 目前時段的畫面：計數、副標與清單列文字（含順序與時段標籤）
async function currentView(page: Page, label: Label): Promise<TabView> {
  const subtitleLocator = page.getByText(/^\d+ 個・依新增時間排序$/);
  const subtitle = (await subtitleLocator.count()) === 1 ? await subtitleLocator.first().innerText() : null;
  return { badge: await badgeCount(page, label), subtitle, rows: await rowTexts(page) };
}

// 整個餐點庫的畫面快照（每個時段切過去看一遍；彈窗寬鬆處理）
async function snapshotUi(page: Page): Promise<Record<Label, TabView>> {
  const result = {} as Record<Label, TabView>;
  for (const label of LABELS) {
    await selectTab(page, label);
    result[label] = await currentView(page, label);
  }
  return result;
}

// 讀取資料檔（Issue 規定固定檔名 hunger-meals.json，位於 userData 根目錄）；不存在時回傳 null
function readMealsBytes(userDataDir: string): Buffer | null {
  const file = path.join(userDataDir, MEALS_FILE);
  return fs.existsSync(file) ? fs.readFileSync(file) : null;
}

function readMealsJson(userDataDir: string): unknown {
  const bytes = readMealsBytes(userDataDir);
  return bytes === null ? null : (JSON.parse(bytes.toString('utf8')) as unknown);
}

function sameBytes(userDataDir: string, expected: Buffer | null): boolean {
  return readMealsBytes(userDataDir)?.equals(expected ?? Buffer.alloc(0)) ?? false;
}

// 蒐集 JSON 內所有字串值（不假設 JSON 結構）
function collectStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) for (const item of value) collectStrings(item, out);
  else if (value !== null && typeof value === 'object') for (const item of Object.values(value)) collectStrings(item, out);
  return out;
}

// 找出名稱為 name 的餐點的 id：JSON 內某個物件，字串值含 name 且有 id 欄位
function findMealId(json: unknown, name: string): unknown {
  const stack: unknown[] = [json];
  while (stack.length > 0) {
    const value = stack.pop();
    if (Array.isArray(value)) {
      stack.push(...(value as unknown[]));
    } else if (value !== null && typeof value === 'object') {
      const record = value as Record<string, unknown>;
      if ('id' in record && Object.values(record).includes(name)) return record.id;
      stack.push(...Object.values(record));
    }
  }
  return undefined;
}

// 資料目錄中 App 的殘留（契約 §2.7.3、§2.7.4）：暫存檔殘留 ∪ 非預期的 hunger- 檔案，判定共用 support helper 的 appFiles()。
// Chromium 自己的項目（Cache、Local Storage、Preferences 等）不屬於 App 資料，不算殘留（§2.7.4）。
function strayTempEntries(userDataDir: string): string[] {
  const f = appFiles(userDataDir);
  return [...f.tempResidue, ...f.unexpected].sort();
}

// ---------- 轉盤控制項與頁內提示（沿用 #13、#14 的假設） ----------

function buttonNamed(page: Page, name: string): Locator {
  return page.getByRole('button', { name, exact: true });
}

// 目前時段不足 3 個：轉盤停用、頁內提示常駐、「還差 N 個」
async function expectCannotSpin(page: Page, missing: number): Promise<void> {
  const spin = buttonNamed(page, SPIN);
  await expect(spin).toBeDisabled();
  await expect(spin).toHaveJSProperty('disabled', true);
  await expect(page.getByText('至少需要 3 個餐點才能轉盤', { exact: true })).toBeVisible();
  await expect(page.getByText(`還差 ${missing} 個`, { exact: true }).first()).toBeVisible();
  await expect(page.getByText(`還差 ${missing} 個才能轉`, { exact: true }).first()).toBeVisible();
}

async function expectCanSpin(page: Page): Promise<void> {
  await expect(buttonNamed(page, SPIN)).toBeEnabled();
  await expect(page.getByText('至少需要 3 個餐點才能轉盤', { exact: true })).toHaveCount(0);
}

// ---------- 直接呼叫 preload 暴露的刪除 API（繞過 renderer 的情境） ----------

interface ApiCall {
  available: boolean;
  outcome: 'threw' | 'returned' | 'unavailable';
}

async function callDeleteMeal(page: Page, id: unknown): Promise<ApiCall> {
  return page.evaluate(async (i) => {
    const api = (window as unknown as { hunger?: { deleteMeal?: (...args: unknown[]) => unknown } }).hunger;
    if (api === undefined || typeof api.deleteMeal !== 'function') return { available: false, outcome: 'unavailable' as const };
    try {
      await api.deleteMeal(i);
      return { available: true, outcome: 'returned' as const };
    } catch {
      return { available: true, outcome: 'threw' as const };
    }
  }, id);
}

// =====================================================================================================================

test('刪除前確認並列出所屬時段', async () => {
  test.setTimeout(120_000);
  const launched = await launchWithMeals({
    meals: [
      { name: '漢堡', periods: ['早餐', '宵夜'] },
      { name: '蛋餅', periods: ['早餐'] },
      { name: '吐司', periods: ['早餐'] },
      { name: '飯糰', periods: ['早餐'] },
      { name: '<i>炸</i>', periods: ['午餐'] },
    ],
    tab: '早餐',
  });
  let cleanupError: unknown;
  try {
    const { page, userDataDir } = launched;
    expect(await badgeCounts(page)).toEqual({ 早餐: 4, 午餐: 1, 晚餐: 0, 宵夜: 1 });
    expect(await rowNames(page)).toEqual(['漢堡', '蛋餅', '吐司', '飯糰']);
    const bytesBefore = readMealsBytes(userDataDir);
    expect(bytesBefore, '新增後應已有資料檔').not.toBeNull();

    // --- AC-1：按「刪除」先出現確認框（不是直接刪掉） ---
    await expect(deleteDialogOf(page, '漢堡')).toHaveCount(0);
    const dialog = await openDelete(page, '漢堡');
    await expectDialogChrome(dialog, '漢堡');

    // 框中列出它所屬的全部時段標籤（早餐、宵夜），沒有其他時段
    await expectDialogTags(dialog, ['早餐', '宵夜']);

    // 刪除後宵夜只剩 0 個（原本就不足，仍列為錯誤）；早餐 4 個刪除後剩 3 個，仍可轉盤（一般文字）
    await expectErrorStyle(shortLine(dialog, '宵夜', 0), '「刪除後宵夜只剩 0 個，還差 3 個才能轉盤」');
    await expectPlainStyle(enoughLine(dialog, '早餐', 3), '「早餐會剩 3 個，仍可轉盤。」');
    await expect(anyShortLine(dialog), '只有宵夜會不足').toHaveCount(1);
    await expect(anyEnoughLine(dialog), '只有早餐仍可轉盤').toHaveCount(1);
    await expect(shortLine(dialog, '早餐', 3)).toHaveCount(0);
    await expect(enoughLine(dialog, '宵夜', 0)).toHaveCount(0);

    // 確認前「漢堡」仍在：清單、計數、資料檔都沒變
    expect(await rowNames(page)).toEqual(['漢堡', '蛋餅', '吐司', '飯糰']);
    expect(await badgeCounts(page)).toEqual({ 早餐: 4, 午餐: 1, 晚餐: 0, 宵夜: 1 });
    expect(sameBytes(userDataDir, bytesBefore), '確認前資料檔不得改變').toBe(true);

    await cancelButton(dialog).click();
    await expect(dialog).toBeHidden();
    expect(await rowNames(page)).toEqual(['漢堡', '蛋餅', '吐司', '飯糰']);

    // --- SEC-A #3：標題與時段標籤以文字節點顯示，名稱裡的 HTML 不會變成元素 ---
    await selectTab(page, '午餐');
    expect(await rowNames(page)).toEqual(['<i>炸</i>']);
    const htmlDialog = await openDelete(page, '<i>炸</i>');
    await expect(htmlDialog.getByText('刪除「<i>炸</i>」？', { exact: true }), '標題應逐字顯示名稱').toBeVisible();
    await expect(htmlDialog.locator('i'), '名稱中的 <i> 不得被解析成元素').toHaveCount(0);
    await expectDialogTags(htmlDialog, ['午餐']);
    await expectErrorStyle(shortLine(htmlDialog, '午餐', 0), '「刪除後午餐只剩 0 個，還差 3 個才能轉盤」');
    await expect(anyEnoughLine(htmlDialog)).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(htmlDialog).toBeHidden();
    expect(sameBytes(userDataDir, bytesBefore), '兩次確認框都沒有確認，資料檔不得改變').toBe(true);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('確認刪除後所有時段移除且重開後不存在', async () => {
  test.setTimeout(150_000);
  let current: Launched | null = null;
  let cleanupError: unknown;
  try {
    const first = await launchWithMeals({
      meals: [
        { name: '漢堡', periods: ['早餐', '宵夜'] },
        { name: '蛋餅', periods: ['早餐'] },
        { name: '吐司', periods: ['早餐'] },
        { name: '飯糰', periods: ['早餐'] },
        { name: '鹹酥雞', periods: ['宵夜'] },
        { name: '滷味', periods: ['宵夜'] },
        { name: '蚵仔煎', periods: ['宵夜'] },
      ],
      tab: '早餐',
    });
    current = first;
    const { page, userDataDir } = first;
    expect(await badgeCounts(page)).toEqual({ 早餐: 4, 午餐: 0, 晚餐: 0, 宵夜: 4 });
    const bytesBefore = readMealsBytes(userDataDir);

    // --- AC-2：確認刪除。兩個時段刪除後都仍有 3 個：確認框全是一般文字、沒有錯誤樣式框 ---
    const dialog = await openDelete(page, '漢堡');
    await expectPlainStyle(enoughLine(dialog, '早餐', 3), '「早餐會剩 3 個，仍可轉盤。」');
    await expectPlainStyle(enoughLine(dialog, '宵夜', 3), '「宵夜會剩 3 個，仍可轉盤。」');
    await expect(anyShortLine(dialog), '沒有任何時段會不足').toHaveCount(0);
    expect(await hasAnyErrorBox(dialog), '沒有任何時段會不足時不顯示錯誤樣式框').toBe(false);
    await confirmDelete(dialog);

    // 目前時段（早餐）刪除後仍有 3 個：不跳窗；清單、計數、轉盤立即更新
    await expectNoPopup(page, '刪除後早餐仍有 3 個，不應跳窗');
    expect(await rowNames(page)).toEqual(['蛋餅', '吐司', '飯糰']);
    expect(await badgeCounts(page)).toEqual({ 早餐: 3, 午餐: 0, 晚餐: 0, 宵夜: 3 });
    await expect(page.getByText('3 個・依新增時間排序', { exact: true })).toBeVisible();
    await expect(page.getByText('漢堡', { exact: true }), '畫面任何地方（含轉盤扇區）都不應再出現「漢堡」').toHaveCount(0);
    await expectCanSpin(page);

    // 宵夜也消失、數量減 1
    await selectEnoughTab(page, '宵夜');
    expect(await rowNames(page)).toEqual(['鹹酥雞', '滷味', '蚵仔煎']);
    await expect(page.getByText('3 個・依新增時間排序', { exact: true })).toBeVisible();
    await expect(page.getByText('漢堡', { exact: true })).toHaveCount(0);
    await expectCanSpin(page);

    // 資料檔：已寫入、「漢堡」不在了、其他餐點還在、原子寫入沒有留下暫存檔
    await expect
      .poll(() => collectStrings(readMealsJson(userDataDir)).includes('漢堡'), { message: '刪除後資料檔不應再有「漢堡」' })
      .toBe(false);
    expect(sameBytes(userDataDir, bytesBefore), '確認刪除後資料檔應已更新').toBe(false);
    const strings = collectStrings(readMealsJson(userDataDir));
    expect(strings).toEqual(expect.arrayContaining(['蛋餅', '吐司', '飯糰', '鹹酥雞', '滷味', '蚵仔煎']));
    expect(strayTempEntries(userDataDir), '不得留下暫存檔').toEqual([]);

    const afterDelete = await snapshotUi(page);
    const bytesAfterDelete = readMealsBytes(userDataDir);

    // --- 重開 App：所有時段的清單、順序、標籤、計數都與刪除後相同，「漢堡」仍不存在 ---
    await closeOnly(first);
    const second = await launchWithMeals({ meals: [], userDataDir });
    current = second;
    const afterRestart = await snapshotUi(second.page);
    expect(afterRestart).toEqual(afterDelete);
    expect(afterRestart.早餐.rows.join('|')).not.toContain('漢堡');
    expect(afterRestart.宵夜.rows.join('|')).not.toContain('漢堡');
    expect(afterRestart.早餐.badge).toBe(3);
    expect(afterRestart.宵夜.badge).toBe(3);
    expect(sameBytes(userDataDir, bytesAfterDelete), '只是重開，資料檔位元組不應改變').toBe(true);
    expect(collectStrings(readMealsJson(userDataDir))).not.toContain('漢堡');
  } finally {
    cleanupError = current === null ? undefined : await closeApp(current);
  }
  if (cleanupError) throw cleanupError;
});

test('取消刪除不變', async () => {
  test.setTimeout(150_000);
  let current: Launched | null = null;
  let cleanupError: unknown;
  try {
    const first = await launchWithMeals({
      meals: [
        { name: '漢堡', periods: ['早餐', '宵夜'] },
        { name: '蛋餅', periods: ['早餐'] },
        { name: '吐司', periods: ['早餐'] },
        { name: '鹹酥雞', periods: ['宵夜'] },
        { name: '滷味', periods: ['宵夜'] },
      ],
      tab: '早餐',
    });
    current = first;
    const { page, userDataDir } = first;
    const before = await snapshotUi(page);
    await selectTab(page, '早餐');
    expect(before.早餐.rows).toHaveLength(3);
    expect(before.宵夜.rows).toHaveLength(3);
    const bytesBefore = readMealsBytes(userDataDir);
    expect(bytesBefore, '新增後應已有資料檔').not.toBeNull();

    // --- AC-3：以「取消」「Esc」「✕」三種方式離開（若真的刪了，早餐會變 2 個而跳窗，所以也確認不跳窗） ---
    const ways: { title: string; leave: (dialog: Locator) => Promise<void> }[] = [
      { title: '取消鈕', leave: async (dialog) => cancelButton(dialog).click() },
      { title: 'Esc', leave: async () => page.keyboard.press('Escape') },
      { title: '叉叉', leave: async (dialog) => closeButton(dialog).click() },
    ];
    for (const way of ways) {
      const dialog = await openDelete(page, '漢堡');
      await expectErrorStyle(shortLine(dialog, '早餐', 2), '「刪除後早餐只剩 2 個，還差 1 個才能轉盤」');
      await way.leave(dialog);
      await expect(dialog, `離開方式：${way.title}`).toBeHidden();
      await expectNoPopup(page, `取消刪除（${way.title}）不應跳窗`);
      expect(await currentView(page, '早餐'), `離開方式：${way.title}，早餐的清單與計數不變`).toEqual(before.早餐);
      expect(await rowNames(page)).toEqual(['漢堡', '蛋餅', '吐司']);
      expect(sameBytes(userDataDir, bytesBefore), `離開方式：${way.title}，資料檔不得改變`).toBe(true);
      await expect(deleteButtonOf(page, '漢堡'), '關閉後焦點回到觸發的刪除按鈕').toBeFocused();
    }
    await expectCanSpin(page);

    // 所有時段的數量都不變
    expect(await snapshotUi(page)).toEqual(before);

    // --- 重開 App：所有時段與資料檔都與刪除前相同 ---
    await closeOnly(first);
    const second = await launchWithMeals({ meals: [], userDataDir });
    current = second;
    const after = await snapshotUi(second.page);
    expect(after).toEqual(before);
    expect(sameBytes(userDataDir, bytesBefore), '只是取消刪除與重開，資料檔位元組不應改變').toBe(true);
    expect(collectStrings(readMealsJson(userDataDir))).toContain('漢堡');
  } finally {
    cleanupError = current === null ? undefined : await closeApp(current);
  }
  if (cleanupError) throw cleanupError;
});

test('刪除造成兩時段不足時確認框提醒且刪除後皆不能轉', async () => {
  test.setTimeout(120_000);
  const launched = await launchWithMeals({
    meals: [
      { name: '漢堡', periods: ['早餐', '宵夜'] },
      { name: '蛋餅', periods: ['早餐'] },
      { name: '吐司', periods: ['早餐'] },
      { name: '鹹酥雞', periods: ['宵夜'] },
      { name: '滷味', periods: ['宵夜'] },
    ],
    tab: '早餐',
  });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    expect(await badgeCounts(page)).toEqual({ 早餐: 3, 午餐: 0, 晚餐: 0, 宵夜: 3 });
    await expectCanSpin(page);

    // --- AC-4：打開確認框，兩個時段各一條錯誤、沒有「仍可轉盤」的一般文字 ---
    const dialog = await openDelete(page, '漢堡');
    await expectErrorStyle(shortLine(dialog, '早餐', 2), '「刪除後早餐只剩 2 個，還差 1 個才能轉盤」');
    await expectErrorStyle(shortLine(dialog, '宵夜', 2), '「刪除後宵夜只剩 2 個，還差 1 個才能轉盤」');
    await expect(anyShortLine(dialog), '剛好兩條不足提醒').toHaveCount(2);
    await expect(anyEnoughLine(dialog), '沒有任何時段仍可轉盤').toHaveCount(0);
    await expectDialogTags(dialog, ['早餐', '宵夜']);

    // 確認刪除：目前時段（早餐）變成不足，跳窗（細節見 AC-6），關掉後頁內提示常駐
    await confirmDelete(dialog);
    await dismissNotEnoughPopup(page);
    expect(await badgeCounts(page)).toEqual({ 早餐: 2, 午餐: 0, 晚餐: 0, 宵夜: 2 });
    await expect(page.getByText('漢堡', { exact: true })).toHaveCount(0);

    // 早餐立即不能轉，提醒「還差 1 個」
    await expectCannotSpin(page, 1);

    // 切到宵夜：同樣不能轉，提醒「還差 1 個」（彈窗是否跳取決於這次開啟是否已跳過，寬鬆處理）
    await selectTab(page, '宵夜');
    await expectCannotSpin(page, 1);
    expect(await rowNames(page)).toEqual(['鹹酥雞', '滷味']);

    // 再切回早餐：仍然不能轉
    await selectTab(page, '早餐');
    await expectCannotSpin(page, 1);
    expect(await rowNames(page)).toEqual(['蛋餅', '吐司']);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('轉動中無法刪除', async () => {
  const launched = await launchWithMeals({
    meals: [
      { name: '牛肉麵', periods: ['午餐'] },
      { name: '滷肉飯', periods: ['午餐'] },
      { name: '排骨飯', periods: ['午餐'] },
    ],
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { page, userDataDir } = launched;
    const names = ['牛肉麵', '滷肉飯', '排骨飯'];
    const bytesBefore = readMealsBytes(userDataDir);

    // 轉盤停止時：每一列的刪除按鈕都可按
    for (const name of names) await expect(deleteButtonOf(page, name), `${name}的刪除按鈕`).toBeEnabled();

    // --- AC-5：開始轉動（一般動畫約 3 秒；以下嘗試要盡快完成） ---
    await buttonNamed(page, SPIN).click();
    await expect(buttonNamed(page, SPINNING)).toBeVisible();

    // 狀態：所有刪除按鈕停用（disabled 屬性，不接受只靠 aria-disabled），一次讀取避免超過轉動時間
    const states = await page.evaluate(() =>
      Array.from(document.querySelectorAll('button'))
        .filter((button) => (button.getAttribute('aria-label') ?? '').startsWith('刪除 '))
        .map((button) => ({ label: button.getAttribute('aria-label'), disabled: button.disabled })),
    );
    expect(states.map((state) => state.label).sort()).toEqual(names.map((name) => `刪除 ${name}`).sort());
    expect(states.every((state) => state.disabled), `轉動中刪除按鈕應全部停用：${JSON.stringify(states)}`).toBe(true);

    await expect(page.getByText(LOCK_MESSAGE, { exact: true })).toBeVisible();

    // 行為：強制點擊與鍵盤操作都開不了確認框
    await deleteButtonOf(page, '牛肉麵').click({ force: true });
    await deleteButtonOf(page, '滷肉飯').focus().catch(() => undefined);
    await page.keyboard.press('Enter');
    await page.keyboard.press('Space');
    await page.waitForTimeout(200);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByText('刪除「', { exact: false })).toHaveCount(0);
    // 以上嘗試都發生在轉動期間
    await expect(buttonNamed(page, SPINNING)).toBeVisible();
    // 沒有任何餐點被刪掉
    expect(await rowNames(page)).toEqual(names);
    expect(sameBytes(userDataDir, bytesBefore), '轉動中嘗試刪除，資料檔不得改變').toBe(true);

    // --- 轉盤停下後才恢復：能開啟確認框 ---
    await expect(buttonNamed(page, RESPIN)).toBeVisible({ timeout: 8000 });
    for (const name of names) await expect(deleteButtonOf(page, name), `${name}的刪除按鈕`).toBeEnabled();
    const dialog = await openDelete(page, '牛肉麵');
    await expect(confirmButton(dialog)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    expect(await rowNames(page)).toEqual(names);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('刪除造成目前時段不足時跳窗', async () => {
  test.setTimeout(150_000);
  const launched = await launchWithMeals({
    meals: [
      { name: '漢堡', periods: ['早餐', '午餐'] },
      { name: '蛋餅', periods: ['早餐'] },
      { name: '吐司', periods: ['早餐'] },
      { name: '飯糰', periods: ['早餐'] },
      { name: '牛肉麵', periods: ['午餐'] },
      { name: '滷肉飯', periods: ['午餐'] },
    ],
    tab: '早餐',
  });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    // 早餐 4 個（漢堡、蛋餅、吐司、飯糰），午餐剛好 3 個（漢堡、牛肉麵、滷肉飯）
    expect(await badgeCounts(page)).toEqual({ 早餐: 4, 午餐: 3, 晚餐: 0, 宵夜: 0 });
    await expectCanSpin(page);

    // --- 前置：刪除讓「其他時段」（午餐）變不足，目前時段（早餐）刪除後仍是 3 個：不跳窗 ---
    const first = await openDelete(page, '漢堡');
    await expectErrorStyle(shortLine(first, '午餐', 2), '「刪除後午餐只剩 2 個，還差 1 個才能轉盤」');
    await expectPlainStyle(enoughLine(first, '早餐', 3), '「早餐會剩 3 個，仍可轉盤。」');
    await confirmDelete(first);
    await expectNoPopup(page, '刪除後目前時段（早餐）仍有 3 個，不應跳窗');
    expect(await badgeCounts(page)).toEqual({ 早餐: 3, 午餐: 2, 晚餐: 0, 宵夜: 0 });
    await expectCanSpin(page);

    // --- AC-6：正在看早餐且早餐剛好 3 個，確認刪除其中一個 → 立即跳出「早餐還不能轉盤」 ---
    const second = await openDelete(page, '飯糰');
    await expectErrorStyle(shortLine(second, '早餐', 2), '「刪除後早餐只剩 2 個，還差 1 個才能轉盤」');
    await confirmDelete(second);
    const popup = popupOf(page, '早餐');
    await expect(popup, '確認刪除後目前時段變成不足 3 個，應立即跳窗').toBeVisible();
    await dismissPopup(popup);

    // 頁內提示：早餐 2 個、立即不能轉
    expect(await badgeCount(page, '早餐')).toBe(2);
    await expectCannotSpin(page, 1);
    await expect(page.getByText('2 個・依新增時間排序', { exact: true })).toBeVisible();
    await expect(rowsOf(page).getByText('飯糰', { exact: true })).toHaveCount(0);

    // --- 不受「只跳一次」限制：早餐這次開啟已經跳過窗，補回 3 個後再刪一次，仍會立即跳窗 ---
    await addMealHere(page, '飯糰', ['早餐']);
    await expectNoPopup(page, '新增補到第 3 個不應跳窗');
    expect(await badgeCount(page, '早餐')).toBe(3);
    await expectCanSpin(page);

    const third = await openDelete(page, '飯糰');
    await confirmDelete(third);
    const popupAgain = popupOf(page, '早餐');
    await expect(popupAgain, '同一時段這次開啟已跳過窗，刪除造成不足仍應再跳一次（不受「只跳一次」限制）').toBeVisible();
    await dismissPopup(popupAgain);
    await expectCannotSpin(page, 1);
    expect(await badgeCount(page, '早餐')).toBe(2);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('確認框預設焦點在取消', async () => {
  test.setTimeout(120_000);
  const launched = await launchWithMeals({
    meals: [
      { name: '漢堡', periods: ['早餐', '宵夜'] },
      { name: '蛋餅', periods: ['早餐'] },
      { name: '吐司', periods: ['早餐'] },
      { name: '飯糰', periods: ['早餐'] },
      { name: '鹹酥雞', periods: ['宵夜'] },
      { name: '滷味', periods: ['宵夜'] },
    ],
    tab: '早餐',
  });
  let cleanupError: unknown;
  try {
    const { page, userDataDir } = launched;
    expect(await badgeCounts(page)).toEqual({ 早餐: 4, 午餐: 0, 晚餐: 0, 宵夜: 3 });
    const bytesBefore = readMealsBytes(userDataDir);

    // --- AC-7：確認框一開啟，焦點就在「取消」（有不足提醒的確認框） ---
    const withError = await openDelete(page, '漢堡');
    await expectErrorStyle(shortLine(withError, '宵夜', 2), '「刪除後宵夜只剩 2 個，還差 1 個才能轉盤」');
    await expect(cancelButton(withError), '預設焦點在「取消」').toBeFocused();
    await expect(confirmButton(withError), '焦點不在「刪除」').not.toBeFocused();

    // 預設焦點上按 Enter＝取消：不會誤刪
    await page.keyboard.press('Enter');
    await expect(withError).toBeHidden();
    expect(await rowNames(page)).toEqual(['漢堡', '蛋餅', '吐司', '飯糰']);
    expect(sameBytes(userDataDir, bytesBefore), '在預設焦點上按 Enter 不得刪除').toBe(true);
    await expectNoPopup(page, '沒有刪除，不應跳窗');

    // 沒有任何不足提醒的確認框，預設焦點也在「取消」
    const plain = await openDelete(page, '蛋餅');
    await expectPlainStyle(enoughLine(plain, '早餐', 3), '「早餐會剩 3 個，仍可轉盤。」');
    await expect(anyShortLine(plain)).toHaveCount(0);
    await expect(cancelButton(plain), '預設焦點在「取消」').toBeFocused();
    await page.keyboard.press('Escape');
    await expect(plain).toBeHidden();

    // 再開一次：每次開啟都從「取消」開始（上一次的焦點不殘留）
    const again = await openDelete(page, '漢堡');
    await expect(cancelButton(again)).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(again).toBeHidden();
    expect(await rowNames(page)).toEqual(['漢堡', '蛋餅', '吐司', '飯糰']);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

// 對話框內不出現水平捲軸、內容不超出對話框（回傳有問題的元素描述；空陣列＝沒問題）。
// 只檢查對話框：主畫面的窄版版面屬 #27，不在本 Issue 範圍。
async function horizontalOverflow(dialog: Locator): Promise<string[]> {
  return dialog.evaluate((root) => {
    const problems: string[] = [];
    const dialogRect = root.getBoundingClientRect();
    for (const el of [root, ...Array.from(root.querySelectorAll('*'))]) {
      if (el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1) {
        problems.push(`${el.tagName.toLowerCase()} scrollWidth ${el.scrollWidth} > clientWidth ${el.clientWidth}`);
      }
      const style = getComputedStyle(el);
      if (style.overflowX === 'scroll') problems.push(`${el.tagName.toLowerCase()} overflow-x: scroll`);
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && (r.right > dialogRect.right + 1 || r.left < dialogRect.left - 1)) {
        problems.push(`${el.tagName.toLowerCase()} 超出對話框左右邊界（${Math.round(r.left)}–${Math.round(r.right)}）`);
      }
    }
    return problems;
  });
}

async function expectToBeCentered(dialog: Locator): Promise<void> {
  const geometry = await dialog.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height, innerWidth: window.innerWidth, innerHeight: window.innerHeight };
  });
  expect(Math.abs(geometry.x + geometry.width / 2 - geometry.innerWidth / 2), '水平置中').toBeLessThanOrEqual(2);
  expect(Math.abs(geometry.y + geometry.height / 2 - geometry.innerHeight / 2), '垂直置中').toBeLessThanOrEqual(2);
}

// 把對話框內所有「垂直可捲動」的元素捲到頂端或底端；回傳實際可捲動的元素數量
async function scrollDialogContent(dialog: Locator, to: 'top' | 'bottom'): Promise<number> {
  return dialog.evaluate((root, target) => {
    let count = 0;
    for (const el of [root, ...Array.from(root.querySelectorAll('*'))]) {
      const style = getComputedStyle(el);
      if ((style.overflowY === 'auto' || style.overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 1) {
        el.scrollTop = target === 'bottom' ? el.scrollHeight : 0;
        count += 1;
      }
    }
    return count;
  }, to);
}

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

async function boxOf(locator: Locator): Promise<Box> {
  const box = await locator.boundingBox();
  expect(box, '元素應有外框').not.toBeNull();
  return box ?? { x: 0, y: 0, width: 0, height: 0 };
}

test('窄版刪除確認完整顯示', async () => {
  test.setTimeout(120_000);
  const launched = await launchWithMeals({
    meals: [
      { name: '漢堡', periods: ['早餐', '宵夜'] },
      { name: '蛋餅', periods: ['早餐'] },
      { name: '吐司', periods: ['早餐'] },
      { name: '鹹酥雞', periods: ['宵夜'] },
      { name: '滷味', periods: ['宵夜'] },
    ],
    tab: '早餐',
  });
  let cleanupError: unknown;
  try {
    const { app, page, userDataDir } = launched;
    expect(await badgeCounts(page)).toEqual({ 早餐: 3, 午餐: 0, 晚餐: 0, 宵夜: 3 });

    // --- 桌面寬度的基準：確認框寬 520–540、標題 22px、沒有水平捲軸 ---
    const dialog = await openDelete(page, '漢堡');
    const desktop = await dialog.evaluate((el) => ({ width: el.getBoundingClientRect().width, inner: window.innerWidth }));
    expect(desktop.inner).toBeGreaterThanOrEqual(1100);
    expect(desktop.width, '確認框桌面寬度 520–540').toBeGreaterThanOrEqual(518);
    expect(desktop.width, '確認框桌面寬度 520–540').toBeLessThanOrEqual(542);
    const titleOf = dialog.getByText('刪除「漢堡」？', { exact: true });
    expect(await titleOf.evaluate((el) => getComputedStyle(el).fontSize)).toBe('22px');
    expect(await horizontalOverflow(dialog)).toEqual([]);

    // --- AC-8：把視窗外框設為 480×600（BrowserWindow.setSize 指含標題列與框線的外框） ---
    const size = await app.evaluate(({ BrowserWindow }) => {
      const win = BrowserWindow.getAllWindows()[0];
      if (win.isMaximized()) win.unmaximize();
      win.setSize(480, 600);
      return win.getSize();
    });
    expect(size).toEqual([480, 600]);
    await expect.poll(() => page.evaluate(() => window.innerWidth), { message: '視窗縮小後 renderer 的寬度應小於 480' }).toBeLessThan(480);
    const innerWidth = await page.evaluate(() => window.innerWidth);
    const innerHeight = await page.evaluate(() => window.innerHeight);
    // 「視窗內容寬度」：有垂直捲軸時 documentElement.clientWidth 比 innerWidth 小，兩種算法都接受
    const clientWidth = await page.evaluate(() => document.documentElement.clientWidth);
    expect(innerWidth).toBeGreaterThan(400);
    expect(innerHeight).toBeLessThan(600);

    // 對話框不超出視窗：寬 = 視窗內容寬 − 32、置中、最大高 = 內容高 − 32
    await expect(dialog).toBeVisible();
    const narrow = await dialog.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom };
    });
    expect(
      Math.min(Math.abs(narrow.width - (innerWidth - 32)), Math.abs(narrow.width - (clientWidth - 32))),
      `對話框寬 ${narrow.width}，內容寬 ${innerWidth}（扣除捲軸 ${clientWidth}）`,
    ).toBeLessThanOrEqual(2);
    expect(narrow.x).toBeGreaterThanOrEqual(0);
    expect(narrow.y).toBeGreaterThanOrEqual(0);
    expect(narrow.right).toBeLessThanOrEqual(innerWidth);
    expect(narrow.height).toBeLessThanOrEqual(innerHeight - 32 + 1);
    expect(narrow.bottom).toBeLessThanOrEqual(innerHeight);
    await expectToBeCentered(dialog);

    // 寬度 < 640：標題 20px
    expect(await titleOf.evaluate((el) => getComputedStyle(el).fontSize)).toBe('20px');

    // 內容與桌面文字相同：說明、標籤、兩條不足提醒、提示
    await expectDialogChrome(dialog, '漢堡');
    await expectDialogTags(dialog, ['早餐', '宵夜']);
    const lineBreakfast = shortLine(dialog, '早餐', 2);
    const lineLateNight = shortLine(dialog, '宵夜', 2);
    await expectErrorStyle(lineBreakfast, '「刪除後早餐只剩 2 個，還差 1 個才能轉盤」');
    await expectErrorStyle(lineLateNight, '「刪除後宵夜只剩 2 個，還差 1 個才能轉盤」');

    // 只出現垂直捲軸：沒有水平捲軸、內容不超出對話框左右邊界
    expect(await horizontalOverflow(dialog)).toEqual([]);

    // 「取消」「刪除」固定在底部：靠近對話框底緣、同一列或整列堆疊都接受，但不得被內容蓋住
    const cancel = cancelButton(dialog);
    const submit = confirmButton(dialog);
    const dialogBox = await boxOf(dialog);
    const cancelBox = await boxOf(cancel);
    const submitBox = await boxOf(submit);
    for (const [title, box] of [
      ['取消', cancelBox],
      ['刪除', submitBox],
    ] as const) {
      expect(box.x, `${title}在對話框內（左）`).toBeGreaterThanOrEqual(dialogBox.x);
      expect(box.x + box.width, `${title}在對話框內（右）`).toBeLessThanOrEqual(dialogBox.x + dialogBox.width + 1);
      expect(box.y + box.height, `${title}在對話框內（下）`).toBeLessThanOrEqual(dialogBox.y + dialogBox.height + 1);
    }
    const lowest = Math.max(cancelBox.y + cancelBox.height, submitBox.y + submitBox.height);
    expect(dialogBox.y + dialogBox.height - lowest, '按鈕列貼在對話框底部（只留內距與框線）').toBeLessThanOrEqual(40);

    // 兩條不足提醒在框內可（捲動）看到，且不被固定在底部的按鈕列蓋住
    const footerTop = Math.min(cancelBox.y, submitBox.y);
    for (const [title, line] of [
      ['早餐的不足提醒', lineBreakfast],
      ['宵夜的不足提醒', lineLateNight],
    ] as const) {
      await line.scrollIntoViewIfNeeded();
      await expect(line, title).toBeVisible();
      const box = await boxOf(line);
      const current = await boxOf(dialog);
      expect(box.y, `${title}在對話框內（上）`).toBeGreaterThanOrEqual(current.y - 1);
      expect(box.y + box.height, `${title}不被按鈕列蓋住`).toBeLessThanOrEqual(footerTop + 1);
      expect(box.x + box.width, `${title}在對話框內（右）`).toBeLessThanOrEqual(current.x + current.width + 1);
    }

    // 內容若可捲動：捲到底、捲回頂，按鈕列的位置都不動（固定在底部）
    await scrollDialogContent(dialog, 'top');
    const topBox = { cancel: await boxOf(cancel), submit: await boxOf(submit) };
    const scrollable = await scrollDialogContent(dialog, 'bottom');
    const bottomBox = { cancel: await boxOf(cancel), submit: await boxOf(submit) };
    expect(Math.abs(bottomBox.cancel.y - topBox.cancel.y), `捲動內容（${scrollable} 個可捲動區）時「取消」不應移動`).toBeLessThanOrEqual(1);
    expect(Math.abs(bottomBox.submit.y - topBox.submit.y), `捲動內容（${scrollable} 個可捲動區）時「刪除」不應移動`).toBeLessThanOrEqual(1);
    await scrollDialogContent(dialog, 'top');
    await expect(titleOf, '標題列固定，捲動後仍看得到').toBeVisible();

    // 看得到也按得到（trial：只做可點擊檢查，不實際點下去）
    for (const target of [cancel, submit, closeButton(dialog)]) {
      await expect(target).toBeVisible();
      await target.click({ trial: true });
      const box = await boxOf(target);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(innerWidth);
      expect(box.y + box.height).toBeLessThanOrEqual(innerHeight);
    }

    // 實際按下「刪除」：窄版也能完成刪除（資料檔更新；主畫面窄版版面不在本 Issue 範圍，所以改用資料檔確認）
    await submit.click();
    await expect(dialog).toBeHidden();
    await dismissNotEnoughPopup(page);
    await expect
      .poll(() => collectStrings(readMealsJson(userDataDir)).includes('漢堡'), { message: '窄版確認刪除後資料檔不應再有「漢堡」' })
      .toBe(false);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

// 對應 Issue「錯誤與邊界情境」表的「繞過 renderer」列（IPC 送出不存在的 id → main 拒絕、不寫檔；SEC-A #5）。
// 這一列沒有出現在 Issue「驗收測試」欄位，測試名稱由 QA 命名，見回報的「契約缺口」。
test('main 端拒絕不存在的餐點 id', async () => {
  test.setTimeout(150_000);
  let current: Launched | null = null;
  let cleanupError: unknown;
  try {
    const first = await launchWithMeals({
      meals: [
        { name: '漢堡王', periods: ['午餐'] },
        { name: '牛肉麵', periods: ['午餐'] },
        { name: '滷肉飯', periods: ['午餐'] },
        { name: '鍋貼', periods: ['晚餐'] },
      ],
      tab: '午餐',
    });
    current = first;
    const { page, userDataDir } = first;

    const baseline = readMealsBytes(userDataDir);
    expect(baseline, '新增後應已有資料檔').not.toBeNull();
    const json = readMealsJson(userDataDir);
    const burgerId = findMealId(json, '漢堡王');
    const dumplingId = findMealId(json, '鍋貼');
    expect(burgerId, '資料檔中應找得到「漢堡王」的 id（JSON 內含該名稱且有 id 欄位的物件）').not.toBeUndefined();
    expect(dumplingId).not.toBeUndefined();

    // 前提：preload 有暴露刪除 API（名稱與簽章為 QA 假設，見契約缺口）；以不存在的 id 探測
    const missingId: unknown = typeof burgerId === 'number' ? 999_999 : 'no-such-meal-id';
    const probe = await callDeleteMeal(page, missingId);
    expect(probe.available, 'window.hunger.deleteMeal 應存在（Issue §規則：IPC 參數只有餐點 id）').toBe(true);
    expect(sameBytes(userDataDir, baseline)).toBe(true);

    // --- renderer 直接呼叫 preload API，送出各種不合規的 id ---
    const invalid: { title: string; id: unknown }[] = [
      { title: 'id 不存在', id: missingId },
      { title: 'id 為空字串', id: '' },
      { title: 'id 為既有 id 加字尾', id: `${String(burgerId)}-x` },
      { title: 'id 為 null', id: null },
      { title: 'id 為 undefined', id: undefined },
      { title: 'id 為物件', id: { id: burgerId } },
      { title: 'id 為陣列', id: [burgerId] },
      { title: 'id 為布林值', id: true },
    ];
    for (const item of invalid) {
      const call = await callDeleteMeal(page, item.id);
      expect(call.available, item.title).toBe(true);
      // 資料檔逐位元組不變（最直接的「不寫檔」證據）
      expect(sameBytes(userDataDir, baseline), `${item.title}：資料檔不得改變`).toBe(true);
      expect(strayTempEntries(userDataDir), `${item.title}：不得留下暫存檔`).toEqual([]);
    }

    // 畫面上的餐點庫也沒有變（重新載入以取得 main 的真實狀態）
    await page.reload();
    await page.waitForLoadState('load');
    await expect(page.getByRole('tab')).toHaveCount(4);
    await dismissNotEnoughPopup(page);
    expect(await badgeCounts(page)).toEqual({ 早餐: 0, 午餐: 3, 晚餐: 1, 宵夜: 0 });

    // --- 對照組：同一個 API 送出合法 id 會成功（證明上面的拒絕不是因為 API 壞掉或簽章猜錯） ---
    const ok = await callDeleteMeal(page, dumplingId);
    expect(ok.outcome).toBe('returned');
    await expect
      .poll(() => collectStrings(readMealsJson(userDataDir)).includes('鍋貼'), { message: '合法請求應從資料檔刪除該餐點' })
      .toBe(false);
    expect(strayTempEntries(userDataDir)).toEqual([]);
    const afterOk = readMealsBytes(userDataDir);

    // 同一個 id 再送一次：餐點已不存在，視為不存在的 id，拒絕、不寫檔
    const again = await callDeleteMeal(page, dumplingId);
    expect(again.available).toBe(true);
    expect(sameBytes(userDataDir, afterOk), '重複刪除同一個 id：資料檔不得改變').toBe(true);

    // 重開後：只有「鍋貼」被刪掉，其他餐點完好
    await closeOnly(first);
    const second = await launchWithMeals({ meals: [], userDataDir });
    current = second;
    expect(await badgeCounts(second.page)).toEqual({ 早餐: 0, 午餐: 3, 晚餐: 0, 宵夜: 0 });
    const strings = collectStrings(readMealsJson(userDataDir));
    expect(strings).toEqual(expect.arrayContaining(['漢堡王', '牛肉麵', '滷肉飯']));
    expect(strings).not.toContain('鍋貼');
  } finally {
    cleanupError = current === null ? undefined : await closeApp(current);
  }
  if (cleanupError) throw cleanupError;
});

// ---------- AC-10、AC-11（契約批次 qa-sync：U-04、U-05；契約 §7.8、§7.6） ----------

// 清單標題的「新增餐點」按鈕（清單面板內；結果區的「新增〇〇餐點」名稱不同，不會混淆）
function listHeaderAddButton(page: Page): Locator {
  return page.getByTestId('meal-list-panel').getByRole('button', { name: '新增餐點', exact: true });
}

// AC-10（U-04）：刪除成功後焦點依序取第一個存在的——原位置的下一列「刪除 X」→ 上一列「刪除 X」→ 清單標題「新增餐點」。
test('刪除成功後焦點移到相鄰列的刪除或新增餐點', async () => {
  test.setTimeout(180_000);
  // Given 午餐有 5 個餐點，依序為「蛋餅」「鍋貼」「飯糰」「牛肉麵」「滷肉飯」；宵夜只有 1 個只勾宵夜的「鹹酥雞」
  const launched = await launchWithMeals({
    meals: [
      { name: '蛋餅', periods: ['午餐'] },
      { name: '鍋貼', periods: ['午餐'] },
      { name: '飯糰', periods: ['午餐'] },
      { name: '牛肉麵', periods: ['午餐'] },
      { name: '滷肉飯', periods: ['午餐'] },
      { name: '鹹酥雞', periods: ['宵夜'] },
    ],
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    expect(await rowNames(page)).toEqual(['蛋餅', '鍋貼', '飯糰', '牛肉麵', '滷肉飯']);

    // When 我（正在看午餐）確認刪除「鍋貼」，Then 焦點在「刪除 飯糰」（原位置的下一列）
    await confirmDelete(await openDelete(page, '鍋貼'));
    await expectNoPopup(page, '午餐刪除後剩 4 個，不應跳窗');
    expect(await rowNames(page)).toEqual(['蛋餅', '飯糰', '牛肉麵', '滷肉飯']);
    await expect(deleteButtonOf(page, '飯糰'), '刪除中間列後焦點應在下一列的「刪除 飯糰」').toBeFocused();

    // When 我再確認刪除最後一列「滷肉飯」，Then 焦點在「刪除 牛肉麵」（沒有下一列時取上一列）
    await confirmDelete(await openDelete(page, '滷肉飯'));
    await expectNoPopup(page, '午餐刪除後剩 3 個，不應跳窗');
    expect(await rowNames(page)).toEqual(['蛋餅', '飯糰', '牛肉麵']);
    await expect(deleteButtonOf(page, '牛肉麵'), '刪除最後一列後焦點應在上一列的「刪除 牛肉麵」').toBeFocused();

    // When 我（正在看宵夜）確認刪除唯一的「鹹酥雞」，Then 焦點在清單標題的「新增餐點」
    await selectTab(page, '宵夜');
    expect(await rowNames(page)).toEqual(['鹹酥雞']);
    await confirmDelete(await openDelete(page, '鹹酥雞'));
    // 宵夜刪除前後都不足 3 個（1 → 0）：#14 規則 2 只在「操作前 ≥ 3、操作後 < 3」才跳窗，所以不跳窗，
    // 焦點直接落在清單標題「新增餐點」（Issue #17 AC-10，P-08；觀察時間依契約 §8.4）
    await expectNoPopup(page, '宵夜刪除前就不足 3 個（1 → 0），不應跳出「宵夜還不能轉盤」');
    await expect(rowsOf(page)).toHaveCount(0);
    await expect(listHeaderAddButton(page), '清單沒有餐點列時焦點應在清單標題的「新增餐點」').toBeFocused();
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

// AC-11（U-05）：刪除造成目前時段不足而跳窗時，焦點先進彈窗；關閉彈窗（稍後再說／Esc／✕）後依 §7.8 落在相鄰列的「刪除」。
test('刪除造成不足時關閉彈窗後焦點移到相鄰列的刪除', async () => {
  test.setTimeout(300_000);
  const closers = ['稍後再說', 'Esc', '✕'] as const;
  const cases = [
    { deleted: '飯糰', focused: '三明治', where: '中間列（原位置的下一列）' },
    { deleted: '三明治', focused: '飯糰', where: '最後一列（沒有下一列時取上一列）' },
  ] as const;

  for (const { deleted, focused, where } of cases) {
    for (const closer of closers) {
      const caseName = `刪除${where}「${deleted}」，以「${closer}」關閉彈窗`;
      // Given 早餐剛好 3 個餐點，依序為「蛋餅」「飯糰」「三明治」，我正在看早餐
      const launched = await launchWithMeals({
        meals: [
          { name: '蛋餅', periods: ['早餐'] },
          { name: '飯糰', periods: ['早餐'] },
          { name: '三明治', periods: ['早餐'] },
        ],
        tab: '早餐',
      });
      let cleanupError: unknown;
      try {
        const { page } = launched;
        expect(await rowNames(page), caseName).toEqual(['蛋餅', '飯糰', '三明治']);
        expect(await badgeCount(page, '早餐'), caseName).toBe(3);

        // When 我確認刪除該列
        await confirmDelete(await openDelete(page, deleted));

        // 早餐剩 2 個，立即跳出「早餐還不能轉盤」，焦點先進彈窗
        const popup = popupOf(page, '早餐');
        await expect(popup, `${caseName}：確認刪除後應立即跳窗`).toBeVisible();
        await expect(popup.locator(':focus'), `${caseName}：焦點應先進彈窗`).toHaveCount(1);
        await expect(deleteButtonOf(page, deleted), `${caseName}：「刪除 ${deleted}」已不在清單`).toHaveCount(0);

        // 關閉彈窗
        if (closer === '稍後再說') await popup.getByRole('button', { name: '稍後再說', exact: true }).click();
        else if (closer === 'Esc') await page.keyboard.press('Escape');
        else await popup.getByRole('button', { name: '關閉', exact: true }).click();
        await expect(popup, `${caseName}：彈窗應關閉`).toBeHidden();

        // Then 焦點在相鄰列的「刪除」
        await expect(deleteButtonOf(page, focused), `${caseName}：焦點應在「刪除 ${focused}」`).toBeFocused();
      } finally {
        cleanupError = await closeApp(launched);
      }
      if (cleanupError) throw cleanupError;
    }
  }
});
