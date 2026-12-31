// QA 驗收測試：Issue #16 AC-1 至 AC-16（十六條都是 integration，沒有單元測試）
// 依據：Issue #16「規則或規格」「錯誤與邊界情境」「驗收條件」「驗收測試」；
//       設計稿 docs/design/exports/20、21、36、35、16、11、47 與 docs/design/README.md §4.4、§4.6、§4.10、§8.3、§8.8、§8.9。
//
// 啟動方式（契約 §9，followups Q-02）：所有測試只經由 launchWithMeals() 啟動並準備初始狀態；
//   launchWithMeals() 把依建立順序排列的 { name, periods }[] 當成種子（§9.3，建立順序＝建立時間順序＝清單順序），
//   交給共用模組 support/hunger-app.ts 的 launchApp(plan) 啟動（引導已完成、開啟時的不足彈窗與時段切換都由共用模組處理）。
//   本檔驗收的是編輯，不是新增餐點，所以餐點不再經畫面新增。
//   重開 App（驗證重開後資料仍在）也走同一個函式：傳入 userDataDir 且 meals 為空＝沿用該目錄、不重寫餐點庫（§9.2）。
//   與 #15 的差異：#15 的 meals 是「時段 → 名稱陣列」（每個餐點只勾一個時段）；本檔需要一個餐點勾多個時段，
//   所以 meals 為依建立順序排列的 { name, periods }[]，其餘參數（size?、tab?）同 #15。
//   selectTab() 內仍以 dismissNotEnoughPopup() 處理切換時段時的「〇〇還不能轉盤」彈窗。
//
// 假設（Issue 未明確定義，採最保守寫法；見 QA 回報的「契約缺口」）：
//  - 時段分頁沿用 #11（getByRole('tab')、面板標題「〇〇的餐點」）；新增餐點沿用 #12（dialog「新增餐點」、textbox「餐點名稱」、
//    時段 checkbox、button「＋ 新增」）；清單列＝role 為 listitem 的元素；列上的時段標籤＝列內只含時段名稱的文字元素；
//    「轉盤！／轉動中…／再轉一次」按鈕與 aria-live「〇〇就吃：名稱」沿用 #13；不足彈窗與頁內提示沿用 #14。
//  - 編輯入口＝名稱為「編輯 X」的 button（Issue：aria-label="編輯 X"，X 為餐點名稱）；
//    編輯表單＝名稱為「編輯餐點」的 dialog（標題文字當作無障礙名稱）；名稱欄＝名稱含「餐點名稱」的 textbox；
//    時段＝對話框內名稱為時段名的 checkbox；「取消」「✓ 儲存」為對話框內的 button（✓ 圖示不算名稱，容許名稱帶有「✓」）；
//    ✕ 的無障礙名稱沿用 #12 的假設「關閉」。
//  - 字數＝對話框內只含「n／8」的文字（全形斜線 U+FF0F）；紅字＝computed color 為 #B91C1C。
//  - 按鈕旁原因＝「儲存」按鈕的 aria-describedby 所指元素的文字（Issue §4.10）；欄位錯誤＝對話框內的可見文字。
//  - 時段說明列：「原本：〇〇、〇〇。只有按「儲存」才會套用變更；取消則維持原樣。」（Issue；時段依 早餐、午餐、晚餐、宵夜 順序列出）。
//    設計稿 36 寫的是「原本的時段：午餐」，與 Issue 及設計稿 20 不一致，本檔以 Issue 為準。
//  - 焦點：關閉編輯表單後焦點回到觸發的「編輯 X」按鈕（設計 §4.10 對話框總則；沿用 #12 的做法）。只在取消、✕、Esc 的流程斷言。
//  - 轉盤扇區名稱沿用 #13／#15 的假設＝DOM 文字節點（不在清單列、對話框、分頁、按鈕、aria-live 內、字級 ≤ 20px）；
//    轉盤中心取帶有 aria-roledescription="轉盤" 的元素外框中心，沒有時改用各扇區名稱中心的重心。
//    扇區順序＝新增時間順序，自 12 點方向順時針；轉盤第一次轉動前圓盤未旋轉。
//  - AC-10 的「直接送出不合規請求」：以 renderer 呼叫 preload 暴露的 `window.hunger.editMeal(id, name, periods)`
//    （位置參數：餐點 id、名稱字串、時段 id 陣列；時段 id 為 breakfast／lunch／dinner／latenight，沿用 #12）。
//    方法名稱、參數形式與拒絕的表現方式 Issue 皆未定義，測試只斷言「資料檔不變、重開後餐點庫不變」，不斷言拒絕的表現方式。
//    合法的餐點 id 由資料檔 hunger-meals.json 取得：JSON 內某個物件，其字串值含該餐點名稱，且有 `id` 欄位（JSON 結構 Issue 未定義，缺口）。
//  - 視窗尺寸：AC-14 以 `BrowserWindow.setSize(480, 600)` 設定含框架的外框（#10「測試工具契約」；官方文件：setSize 為外框、
//    setContentSize 為內容區）；其餘測試的內容區尺寸以 `setContentSize(1280, 800)` 設定。
//    窄版只檢查編輯表單：先在桌面寬度開啟表單再縮小視窗，因此不依賴 #27 的主畫面窄版版面。
//  - 「正在看的時段已經不足 3 個，編輯後數量不變」的情況 Issue 沒定義是否跳窗（§4.4 第 2 點只說「因此變成不足」），
//    所以本檔所有「儲存」都安排在「目前時段儲存前後都足夠」或「儲存讓它從足夠變成不足」的情境，不斷言這種灰色地帶。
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

// 停用原因文字（§8.9 優先序；編輯表單沒有「已在〇〇清單中」那一項）
const REASONS = ['名稱不可空白', '名稱最多 8 個字', '名稱太長', '餐點已存在', '至少勾選一個時段', '沒有可儲存的變更'] as const;
type Reason = (typeof REASONS)[number];

const ACUTE = '́'; // 組合重音符號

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

// ---------- 分頁與時段勾選（沿用 #11、#12 的假設） ----------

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

function periodBox(dialog: Locator, label: Label): Locator {
  return dialog.getByRole('checkbox', { name: label, exact: true });
}

async function setPeriods(dialog: Locator, periods: readonly Label[]): Promise<void> {
  for (const label of LABELS) {
    await periodBox(dialog, label).setChecked(periods.includes(label));
  }
}

async function checkedPeriods(dialog: Locator): Promise<Label[]> {
  const result: Label[] = [];
  for (const label of LABELS) {
    if (await periodBox(dialog, label).isChecked()) result.push(label);
  }
  return result;
}

// ---------- 編輯表單 ----------

function editButtonOf(page: Page, name: string): Locator {
  return page.getByRole('button', { name: `編輯 ${name}`, exact: true });
}

function editDialogOf(page: Page): Locator {
  return page.getByRole('dialog', { name: '編輯餐點' });
}

function nameInput(dialog: Locator): Locator {
  return dialog.getByRole('textbox', { name: '餐點名稱' });
}

function saveButton(dialog: Locator): Locator {
  // 畫面文字「✓ 儲存」：圖示不算名稱，但容許名稱帶有「✓」符號
  return dialog.getByRole('button', { name: /^[✓✔]?\s*儲存$/ });
}

function cancelButton(dialog: Locator): Locator {
  return dialog.getByRole('button', { name: '取消', exact: true });
}

function closeButton(dialog: Locator): Locator {
  return dialog.getByRole('button', { name: '關閉', exact: true });
}

// 開啟某個餐點的編輯表單（餐點必須在目前時段的清單中）
async function openEdit(page: Page, name: string): Promise<Locator> {
  await editButtonOf(page, name).click();
  const dialog = editDialogOf(page);
  await expect(dialog).toBeVisible();
  return dialog;
}

// 以畫面操作編輯一個餐點並儲存（儲存必須可按）
async function editMealViaUi(page: Page, name: string, change: { name?: string; periods?: readonly Label[] }): Promise<void> {
  const dialog = await openEdit(page, name);
  if (change.name !== undefined) await nameInput(dialog).fill(change.name);
  if (change.periods !== undefined) await setPeriods(dialog, change.periods);
  await expect(saveButton(dialog)).toBeEnabled();
  await saveButton(dialog).click();
  await expect(dialog).toBeHidden();
}

// 「儲存」按鈕旁的原因：aria-describedby 所指元素的文字；沒有指向任何元素時回傳 null
async function reasonOf(button: Locator): Promise<string | null> {
  return button.evaluate((el) => {
    const ids = (el.getAttribute('aria-describedby') ?? '').split(/\s+/).filter((id) => id !== '');
    const texts = ids
      .map((id) => document.getElementById(id))
      .filter((target): target is HTMLElement => target !== null)
      .map((target) => (target.textContent ?? '').trim())
      .filter((text) => text !== '');
    return texts.length === 0 ? null : texts.join(' ');
  });
}

// 停用：帶 disabled 屬性（Issue §4.10；不接受只靠 aria-disabled），按鈕旁只顯示指定的一個原因
async function expectDisabledWithReason(dialog: Locator, reason: Reason): Promise<void> {
  const button = saveButton(dialog);
  await expect(button).toBeDisabled();
  await expect(button).toHaveJSProperty('disabled', true);
  await expect.poll(() => reasonOf(button), { message: `按鈕旁原因應為「${reason}」` }).toBe(reason);
  await expect(dialog.getByText(reason, { exact: true }).first()).toBeVisible();
}

// 可儲存：按鈕可按、沒有任何停用原因、沒有任何欄位錯誤
async function expectEnabledWithoutReason(dialog: Locator): Promise<void> {
  const button = saveButton(dialog);
  await expect(button).toBeEnabled();
  await expect(button).toHaveJSProperty('disabled', false);
  for (const reason of REASONS) {
    await expect(dialog.getByText(reason, { exact: true }), `可儲存時不應出現「${reason}」`).toHaveCount(0);
  }
  await expect(dialog.getByText(/餐點已存在：/)).toHaveCount(0);
  await expect(dialog.getByText(/名稱最多 8 個字（目前/)).toHaveCount(0);
}

// 字數「n／8」（全形斜線）
function countText(dialog: Locator, text: string): Locator {
  return dialog.getByText(text, { exact: true });
}

async function colorOf(locator: Locator): Promise<string> {
  return locator.evaluate((el) => getComputedStyle(el).color);
}

function originalText(periods: readonly Label[]): string {
  return `原本：${periods.join('、')}。只有按「儲存」才會套用變更；取消則維持原樣。`;
}

function existsFieldError(existing: string): string {
  return `餐點已存在：已有「${existing}」（比對時忽略前後空白與英文大小寫）`;
}

// 時段區是否有紅框：任一個時段選項（checkbox 本身或它到對話框之間的祖先）有 #B91C1C 的框線
async function hasErrorBorderAroundPeriods(dialog: Locator): Promise<boolean> {
  const results = await Promise.all(
    LABELS.map((label) =>
      periodBox(dialog, label).evaluate((box, errorColor) => {
        const root = box.closest('[role="dialog"], dialog');
        for (let cur: Element | null = box; cur && cur !== root; cur = cur.parentElement) {
          const style = getComputedStyle(cur);
          const sides = [style.borderTopColor, style.borderRightColor, style.borderBottomColor, style.borderLeftColor];
          const widths = [style.borderTopWidth, style.borderRightWidth, style.borderBottomWidth, style.borderLeftWidth];
          if (sides.some((color, i) => color === errorColor && parseFloat(widths[i]) > 0)) return true;
        }
        return false;
      }, ERROR_FG),
    ),
  );
  return results.some(Boolean);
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

// 一列上顯示的時段標籤集合（只含時段名稱的文字元素）
async function expectRowTags(row: Locator, tags: readonly Label[]): Promise<void> {
  for (const label of LABELS) {
    await expect(row.getByText(label, { exact: true }), `列上「${label}」標籤`).toHaveCount(tags.includes(label) ? 1 : 0);
  }
}

function rowNamed(page: Page, name: string): Locator {
  return rowsOf(page).filter({ has: page.getByText(name, { exact: true }) });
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

// ---------- 轉盤扇區順序（文字節點假設） ----------

// 目前時段轉盤上各名稱的扇區，依「自 12 點方向順時針的角度」由小到大排列的名稱
async function wheelOrder(page: Page, names: readonly string[]): Promise<string[]> {
  const found = await page.evaluate((wanted) => {
    const points: { name: string; x: number; y: number }[] = [];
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
      points.push({ name: own, x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
    }
    const wheel = document.querySelector('[aria-roledescription="轉盤"]');
    const wheelRect = wheel === null ? null : wheel.getBoundingClientRect();
    return {
      points,
      wheelCenter: wheelRect === null ? null : { x: wheelRect.left + wheelRect.width / 2, y: wheelRect.top + wheelRect.height / 2 },
    };
  }, names);

  for (const name of names) {
    expect(
      found.points.filter((point) => point.name === name),
      `圓盤上應剛好有一個「${name}」的扇區名稱（DOM 文字節點；可見、不在清單與結果卡內）`,
    ).toHaveLength(1);
  }
  const center = found.wheelCenter ?? {
    x: found.points.reduce((sum, p) => sum + p.x, 0) / found.points.length,
    y: found.points.reduce((sum, p) => sum + p.y, 0) / found.points.length,
  };
  return found.points
    .map((point) => ({
      name: point.name,
      angle: (((Math.atan2(point.x - center.x, -(point.y - center.y)) * 180) / Math.PI) + 360) % 360,
    }))
    .sort((a, b) => a.angle - b.angle)
    .map((item) => item.name);
}

// ---------- 直接呼叫 preload 暴露的編輯 API（AC-10） ----------

interface ApiCall {
  available: boolean;
  outcome: 'threw' | 'returned' | 'unavailable';
}

// 「名稱為帶有 toString() 的物件」：page.evaluate 無法序列化含函式的物件（Playwright 會把函式變成 undefined），
// 所以只傳這個可序列化的描述，由頁面端自己建構 { toString: () => text }（followups Q-38）。
interface ToStringObjectName {
  pageBuiltToStringObject: string;
}

async function callEditMeal(page: Page, id: unknown, name: unknown, periods: unknown): Promise<ApiCall> {
  return page.evaluate(
    async ({ i, n, p }) => {
      const api = (window as unknown as { hunger?: { editMeal?: (...args: unknown[]) => unknown } }).hunger;
      if (api === undefined || typeof api.editMeal !== 'function') return { available: false, outcome: 'unavailable' as const };
      try {
        const sent: unknown =
          typeof n === 'object' && n !== null && typeof (n as { pageBuiltToStringObject?: unknown }).pageBuiltToStringObject === 'string'
            ? { toString: () => (n as { pageBuiltToStringObject: string }).pageBuiltToStringObject }
            : n;
        await api.editMeal(i, sent, p);
        return { available: true, outcome: 'returned' as const };
      } catch {
        return { available: true, outcome: 'threw' as const };
      }
    },
    { i: id, n: name, p: periods },
  );
}

// =====================================================================================================================

test('改名後顯示新名稱且數量不變', async () => {
  const launched = await launchWithMeals({
    meals: [
      { name: '牛肉面', periods: ['午餐'] },
      { name: '滷肉飯', periods: ['午餐'] },
      { name: '排骨飯', periods: ['午餐'] },
      { name: '蛋餅', periods: ['早餐'] },
      { name: '水餃', periods: ['晚餐', '宵夜'] },
    ],
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { page, userDataDir } = launched;
    const before = await badgeCounts(page);
    expect(before).toEqual({ 早餐: 1, 午餐: 3, 晚餐: 1, 宵夜: 1 });
    expect(await rowNames(page)).toEqual(['牛肉面', '滷肉飯', '排骨飯']);

    // --- 編輯表單呈現（設計稿 20）：標題、預填名稱、字數、預勾時段、說明列、「取消」「✓ 儲存」 ---
    const dialog = await openEdit(page, '牛肉面');
    await expect(dialog.getByText('編輯餐點', { exact: true })).toBeVisible();
    await expect(nameInput(dialog)).toHaveValue('牛肉面');
    await expect(countText(dialog, '3／8')).toBeVisible();
    expect(await checkedPeriods(dialog)).toEqual(['午餐']);
    await expect(dialog.getByText(originalText(['午餐']), { exact: true })).toBeVisible();
    await expect(cancelButton(dialog)).toBeVisible();
    await expect(saveButton(dialog)).toBeVisible();

    // --- AC-1：把名稱改成「牛肉麵」並儲存 ---
    await nameInput(dialog).fill('牛肉麵');
    await expect(countText(dialog, '3／8')).toBeVisible();
    await expectEnabledWithoutReason(dialog);
    await saveButton(dialog).click();
    await expect(dialog).toBeHidden();

    // 午餐顯示「牛肉麵」，舊名稱消失，位置不變；所有時段的數量不變
    await expect(rowsOf(page)).toHaveCount(3);
    expect(await rowNames(page)).toEqual(['牛肉麵', '滷肉飯', '排骨飯']);
    await expect(rowsOf(page).getByText('牛肉面', { exact: true })).toHaveCount(0);
    await expectRowTags(rowNamed(page, '牛肉麵'), ['午餐']);
    await expect(page.getByText('3 個・依新增時間排序', { exact: true })).toBeVisible();
    expect(await badgeCounts(page)).toEqual(before);
    await expect(editButtonOf(page, '牛肉麵')).toBeVisible();
    await expect(editButtonOf(page, '牛肉面')).toHaveCount(0);

    // 其他時段的清單沒有被影響
    await selectTab(page, '晚餐'); // 晚餐只有 1 個：彈窗寬鬆處理
    expect(await badgeCounts(page)).toEqual(before);

    // 寫入資料檔：新名稱在、舊名稱不在
    await expect
      .poll(() => collectStrings(readMealsJson(userDataDir)), { message: '資料檔應含新名稱' })
      .toContain('牛肉麵');
    expect(collectStrings(readMealsJson(userDataDir))).not.toContain('牛肉面');
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('加勾時段後該時段出現且數量加一', async () => {
  const launched = await launchWithMeals({
    meals: [
      { name: '鍋貼', periods: ['晚餐'] },
      { name: '水餃', periods: ['晚餐'] },
      { name: '牛排', periods: ['晚餐'] },
      { name: '鹹酥雞', periods: ['宵夜'] },
      { name: '滷味', periods: ['宵夜'] },
    ],
    tab: '晚餐',
  });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    expect(await badgeCounts(page)).toEqual({ 早餐: 0, 午餐: 0, 晚餐: 3, 宵夜: 2 });

    // --- AC-2：「鍋貼」只勾晚餐，加勾宵夜並儲存 ---
    const dialog = await openEdit(page, '鍋貼');
    expect(await checkedPeriods(dialog)).toEqual(['晚餐']);
    await periodBox(dialog, '宵夜').check();
    expect(await checkedPeriods(dialog)).toEqual(['晚餐', '宵夜']);
    await expectEnabledWithoutReason(dialog);
    await saveButton(dialog).click();
    await expect(dialog).toBeHidden();
    // 晚餐前後都足夠：不應跳窗
    await expectNoPopup(page, '編輯後目前時段仍足夠，不應跳窗');

    // 晚餐不變：數量 3、「鍋貼」仍在原位置，列上標籤變成晚餐、宵夜
    await expect(rowsOf(page)).toHaveCount(3);
    expect(await rowNames(page)).toEqual(['鍋貼', '水餃', '牛排']);
    await expectRowTags(rowNamed(page, '鍋貼'), ['晚餐', '宵夜']);
    await expect(page.getByText('3 個・依新增時間排序', { exact: true })).toBeVisible();

    // 宵夜也出現「鍋貼」，宵夜數量加 1（2 → 3）；鍋貼最早建立，所以排第一
    await selectEnoughTab(page, '宵夜');
    await expect(rowsOf(page)).toHaveCount(3);
    expect(await rowNames(page)).toEqual(['鍋貼', '鹹酥雞', '滷味']);
    await expectRowTags(rowNamed(page, '鍋貼'), ['晚餐', '宵夜']);
    await expect(page.getByText('3 個・依新增時間排序', { exact: true })).toBeVisible();

    // 四個分頁計數：宵夜加 1，其他不變
    expect(await badgeCounts(page)).toEqual({ 早餐: 0, 午餐: 0, 晚餐: 3, 宵夜: 3 });
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('取消勾選造成目前時段不足時立即停用並跳窗', async () => {
  test.setTimeout(120_000);
  const launched = await launchWithMeals({
    meals: [
      { name: '牛肉麵', periods: ['午餐'] },
      { name: '滷肉飯', periods: ['午餐'] },
      { name: '鍋貼', periods: ['午餐', '晚餐'] },
      { name: '水餃', periods: ['晚餐'] },
      { name: '炒飯', periods: ['晚餐'] },
      { name: '鹹酥雞', periods: ['宵夜'] },
      { name: '滷味', periods: ['宵夜'] },
      { name: '蚵仔煎', periods: ['宵夜'] },
    ],
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    const spin = buttonNamed(page, SPIN);
    // 午餐（牛肉麵、滷肉飯、鍋貼）與晚餐（鍋貼、水餃、炒飯）、宵夜都剛好 3 個
    expect(await badgeCounts(page)).toEqual({ 早餐: 0, 午餐: 3, 晚餐: 3, 宵夜: 3 });
    await expect(spin).toBeEnabled();
    await expect(page.getByText('至少需要 3 個餐點才能轉盤', { exact: true })).toHaveCount(0);

    // --- 前置：取消的是「其他時段」的勾選：目前時段（午餐）不跳窗；切到被影響的時段才看到該時段的提示 ---
    // 在午餐編輯同時勾午餐與晚餐的「鍋貼」，取消晚餐、保留午餐。
    await editMealViaUi(page, '鍋貼', { periods: ['午餐'] });
    await expectNoPopup(page, '取消的是其他時段（晚餐）的勾選，目前時段（午餐）仍有 3 個，不應跳窗');
    await expect(spin).toBeEnabled();
    expect(await badgeCount(page, '午餐')).toBe(3);
    expect(await badgeCount(page, '晚餐')).toBe(2);
    // 切到晚餐：依 #14 規則顯示提示（彈窗是否跳取決於這次開啟是否已跳過，寬鬆處理），頁內提示常駐
    await selectTab(page, '晚餐');
    await expect(buttonNamed(page, SPIN)).toBeDisabled();
    await expect(page.getByText('至少需要 3 個餐點才能轉盤', { exact: true })).toBeVisible();
    await expect(page.getByText('還差 1 個才能轉', { exact: true })).toBeVisible();
    // 把鍋貼的晚餐補回去（在午餐看得到鍋貼）：午餐仍是 3 個，晚餐回到 3 個
    await selectEnoughTab(page, '午餐');
    await editMealViaUi(page, '鍋貼', { periods: ['午餐', '晚餐'] });
    await expectNoPopup(page, '加勾時段後目前時段（午餐）數量不變，不應跳窗');
    expect(await badgeCounts(page)).toEqual({ 早餐: 0, 午餐: 3, 晚餐: 3, 宵夜: 3 });

    // --- AC-3：正在看午餐（剛好 3 個），取消「鍋貼」的午餐勾選並儲存 ---
    await expect(spin).toBeEnabled();
    const dialog = await openEdit(page, '鍋貼');
    expect(await checkedPeriods(dialog)).toEqual(['午餐', '晚餐']);
    await periodBox(dialog, '午餐').uncheck();
    await expectEnabledWithoutReason(dialog);
    await saveButton(dialog).click();
    await expect(dialog).toBeHidden();

    // 立即跳出「午餐還不能轉盤」彈窗
    const popup = popupOf(page, '午餐');
    await expect(popup, '儲存後目前時段變成不足 3 個，應立即跳窗').toBeVisible();
    await dismissPopup(popup);

    // 頁內提示：午餐 2 個、立即不能轉
    expect(await badgeCount(page, '午餐')).toBe(2);
    await expect(spin).toBeDisabled();
    await expect(spin).toHaveJSProperty('disabled', true);
    await expect(page.getByText('至少需要 3 個餐點才能轉盤', { exact: true })).toBeVisible();
    await expect(page.getByText('還差 1 個才能轉', { exact: true })).toBeVisible();
    await expect(page.getByText('2 個・依新增時間排序', { exact: true })).toBeVisible();
    await expect(rowsOf(page).getByText('鍋貼', { exact: true })).toHaveCount(0);

    // 「鍋貼」仍在晚餐
    await selectTab(page, '晚餐');
    await expect(rowNamed(page, '鍋貼')).toHaveCount(1);
    await expectRowTags(rowNamed(page, '鍋貼'), ['晚餐']);
    expect(await badgeCount(page, '晚餐')).toBe(3);

    // --- 不受「只跳一次」限制：午餐這次開啟已經跳過窗，補回 3 個後再取消一次，仍會立即跳窗 ---
    // 在宵夜（3 個，儲存前後都足夠）把「蚵仔煎」加勾午餐，午餐回到 3 個；補到第 3 個時提示立即消失、轉盤可按（US-06 AC4）。
    await selectEnoughTab(page, '宵夜');
    await editMealViaUi(page, '蚵仔煎', { periods: ['午餐', '宵夜'] });
    await expectNoPopup(page, '宵夜前後都是 3 個，不應跳窗');
    expect(await badgeCount(page, '午餐')).toBe(3);
    await selectEnoughTab(page, '午餐');
    await expect(spin).toBeEnabled();
    await expect(page.getByText('至少需要 3 個餐點才能轉盤', { exact: true })).toHaveCount(0);

    await editMealViaUi(page, '蚵仔煎', { periods: ['宵夜'] });
    const popupAgain = popupOf(page, '午餐');
    await expect(popupAgain, '同一時段這次開啟已跳過窗，編輯造成不足仍應再跳一次（不受「只跳一次」限制）').toBeVisible();
    await dismissPopup(popupAgain);
    await expect(spin).toBeDisabled();
    expect(await badgeCount(page, '午餐')).toBe(2);

    // --- 儲存前目前時段就已不足（午餐 2 個）：儲存後數量不變或仍不足都不跳窗（Issue 規則、#14 規則 2；followups Q-15） ---
    await editMealViaUi(page, '牛肉麵', { name: '紅燒牛肉麵' });
    await expectNoPopup(page, '午餐儲存前已不足，改名後數量不變（2 個），不應跳窗');
    expect(await badgeCount(page, '午餐')).toBe(2);
    await editMealViaUi(page, '滷肉飯', { periods: ['晚餐'] });
    await expectNoPopup(page, '午餐儲存前已不足，取消勾選後仍不足（2 個變 1 個），不應再跳窗');
    expect(await badgeCount(page, '午餐')).toBe(1);
    await expect(spin).toBeDisabled();
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('空白超長與同名時儲存停用並顯示對應原因', async () => {
  test.setTimeout(120_000);
  const launched = await launchWithMeals({
    meals: [
      { name: '滷肉飯', periods: ['午餐'] },
      { name: '鍋貼', periods: ['午餐', '晚餐'] },
      { name: '牛肉麵', periods: ['午餐'] },
      { name: 'Subway', periods: ['午餐'] },
    ],
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    const dialog = await openEdit(page, '鍋貼');
    const input = nameInput(dialog);
    const button = saveButton(dialog);

    // --- AC-4：名稱改成空白（清空、只有半形／全形空格）：儲存停用，按鈕旁「名稱不可空白」 ---
    for (const blank of ['', '   ', '　　']) {
      await input.fill(blank);
      await expectDisabledWithReason(dialog, '名稱不可空白');
      await expect(countText(dialog, '0／8'), JSON.stringify(blank)).toBeVisible();
      await input.press('Enter');
      await expect(dialog, `名稱為 ${JSON.stringify(blank)} 時按 Enter 不應送出`).toBeVisible();
    }

    // --- 超過 8 個字：欄位「名稱最多 8 個字（目前 9 個字）」紅字、字數 9／8 紅字，按鈕旁「名稱最多 8 個字」 ---
    await input.fill('招牌紅燒半筋半肉麵');
    await expect(input).toHaveValue('招牌紅燒半筋半肉麵'); // 輸入框不限制長度
    const count = countText(dialog, '9／8');
    await expect(count).toBeVisible();
    expect(await colorOf(count)).toBe(ERROR_FG);
    const lengthError = dialog.getByText('名稱最多 8 個字（目前 9 個字）', { exact: true });
    await expect(lengthError).toBeVisible();
    expect(await colorOf(lengthError)).toBe(ERROR_FG);
    await expectDisabledWithReason(dialog, '名稱最多 8 個字');
    await expect(dialog.getByText('名稱最多 8 個字', { exact: true })).toHaveCount(1);
    await input.press('Enter');
    await expect(dialog).toBeVisible();

    // --- 與另一個既有餐點同名（忽略前後空白與英文大小寫）：欄位紅字顯示既有名稱，按鈕旁「餐點已存在」 ---
    const duplicates: { typed: string; existing: string }[] = [
      { typed: '滷肉飯 ', existing: '滷肉飯' },
      { typed: ' 滷肉飯', existing: '滷肉飯' },
      { typed: '　滷肉飯　', existing: '滷肉飯' },
      { typed: 'subway', existing: 'Subway' },
      { typed: 'SUBWAY', existing: 'Subway' },
      { typed: ' sUbWaY ', existing: 'Subway' },
    ];
    for (const item of duplicates) {
      await input.fill(item.typed);
      await expectDisabledWithReason(dialog, '餐點已存在');
      const fieldError = dialog.getByText(existsFieldError(item.existing), { exact: true });
      await expect(fieldError, `輸入 ${JSON.stringify(item.typed)} 的欄位錯誤`).toBeVisible();
      expect(await colorOf(fieldError)).toBe(ERROR_FG);
      // 說明列改為「正在編輯：原名（原本：〇〇、〇〇）」，且不顯示「已有類似名稱」（§8.8 最後一點）
      await expect(dialog.getByText('正在編輯：鍋貼（原本：午餐、晚餐）', { exact: true })).toBeVisible();
      await expect(dialog.getByText(originalText(['午餐', '晚餐']), { exact: true })).toHaveCount(0);
      await expect(dialog.getByText(/已有類似名稱/)).toHaveCount(0);
      await input.press('Enter');
      await expect(dialog, `輸入 ${JSON.stringify(item.typed)} 後按 Enter 不應送出`).toBeVisible();
    }
    // 按鈕旁「餐點已存在」與欄位錯誤是兩段不同的文字
    await expect(dialog.getByText('餐點已存在', { exact: true })).toHaveCount(1);

    // --- 優先序：名稱空白＞（超過 8 個字）＞同名＞未勾時段 ---
    await input.fill('');
    await periodBox(dialog, '午餐').uncheck();
    await periodBox(dialog, '晚餐').uncheck();
    await expectDisabledWithReason(dialog, '名稱不可空白');
    await expect(dialog.getByText('至少勾選一個時段', { exact: true })).toHaveCount(1); // 欄位錯誤仍在，但不是按鈕旁的原因
    await input.fill('subway');
    await expectDisabledWithReason(dialog, '餐點已存在');
    await expect(dialog.getByText('至少勾選一個時段', { exact: true })).toHaveCount(1);
    await input.fill('招牌紅燒半筋半肉麵');
    await expectDisabledWithReason(dialog, '名稱最多 8 個字');

    // --- 改成不重複的有效名稱、勾回時段：可儲存，所有錯誤消失 ---
    await input.fill('鍋貼麵');
    await periodBox(dialog, '午餐').check();
    await periodBox(dialog, '晚餐').check();
    await expectEnabledWithoutReason(dialog);
    await expect(button).toBeEnabled();

    // 以上都沒有儲存：放棄後清單不變
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    expect(await rowNames(page)).toEqual(['滷肉飯', '鍋貼', '牛肉麵', 'Subway']);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('一個時段都沒勾時儲存停用', async () => {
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
    const dialog = await openEdit(page, '蛋餅');
    expect(await checkedPeriods(dialog)).toEqual(['早餐']);
    expect(await hasErrorBorderAroundPeriods(dialog), '勾了時段時不應有紅框').toBe(false);

    // --- AC-5：取消早餐的勾選 ---
    await periodBox(dialog, '早餐').uncheck();
    expect(await checkedPeriods(dialog)).toEqual([]);
    await expectDisabledWithReason(dialog, '至少勾選一個時段');
    // 欄位與按鈕旁都有「至少勾選一個時段」，時段區以紅框標出（與新增共用，設計稿 16）
    await expect(dialog.getByText('至少勾選一個時段', { exact: true })).toHaveCount(2);
    expect(await hasErrorBorderAroundPeriods(dialog), '未勾任何時段時時段區應有紅框').toBe(true);
    await nameInput(dialog).press('Enter');
    await expect(dialog).toBeVisible(); // 不能送出

    // 勾回原本的早餐：回到「沒有可儲存的變更」（優先序 7），錯誤標示消失
    await periodBox(dialog, '早餐').check();
    await expectDisabledWithReason(dialog, '沒有可儲存的變更');
    expect(await hasErrorBorderAroundPeriods(dialog)).toBe(false);
    await expect(dialog.getByText('至少勾選一個時段', { exact: true })).toHaveCount(0);

    // 改勾別的時段（只勾午餐）即可儲存
    await periodBox(dialog, '早餐').uncheck();
    await periodBox(dialog, '午餐').check();
    await expectEnabledWithoutReason(dialog);

    // 放棄：清單與計數不變
    await cancelButton(dialog).click();
    await expect(dialog).toBeHidden();
    expect(await rowNames(page)).toEqual(['蛋餅', '飯糰', '三明治']);
    expect(await badgeCounts(page)).toEqual({ 早餐: 3, 午餐: 0, 晚餐: 0, 宵夜: 0 });
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('取消編輯維持原樣且重開後不變', async () => {
  test.setTimeout(150_000);
  let current: Launched | null = null;
  let cleanupError: unknown;
  try {
    const first = await launchWithMeals({
      meals: [
        { name: '鍋貼', periods: ['午餐', '晚餐'] },
        { name: '牛肉麵', periods: ['午餐'] },
        { name: '滷肉飯', periods: ['午餐'] },
        { name: '水餃', periods: ['晚餐'] },
        { name: '炒飯', periods: ['晚餐'] },
      ],
      tab: '午餐',
    });
    current = first;
    const { page, userDataDir } = first;
    const before = await snapshotUi(page);
    await selectTab(page, '午餐');
    expect(before.午餐.rows).toHaveLength(3);
    expect(before.晚餐.rows).toHaveLength(3);
    const fileBefore = readMealsJson(userDataDir);
    expect(fileBefore, '新增後應已有資料檔').not.toBeNull();
    const bytesBefore = readMealsBytes(userDataDir);

    // --- AC-6：改了名稱與時段後，以「取消」「Esc」「✕」三種方式離開，每次都用不同的新名稱 ---
    const ways: { newName: string; periods: readonly Label[]; leave: (dialog: Locator) => Promise<void> }[] = [
      { newName: '取消鈕改名', periods: ['晚餐', '宵夜'], leave: async (dialog) => cancelButton(dialog).click() },
      { newName: 'Esc 改名', periods: ['早餐', '午餐', '晚餐', '宵夜'], leave: async () => page.keyboard.press('Escape') },
      { newName: '叉叉改名', periods: ['宵夜'], leave: async (dialog) => closeButton(dialog).click() },
    ];
    for (const way of ways) {
      const dialog = await openEdit(page, '鍋貼');
      // 每次開啟都是原本的內容（上次改過但沒儲存的內容不會殘留）
      await expect(nameInput(dialog)).toHaveValue('鍋貼');
      expect(await checkedPeriods(dialog)).toEqual(['午餐', '晚餐']);
      await nameInput(dialog).fill(way.newName);
      await setPeriods(dialog, way.periods);
      await expect(saveButton(dialog)).toBeEnabled();
      await way.leave(dialog);
      await expect(dialog, `離開方式：${way.newName}`).toBeHidden();
      // 沒有儲存：不跳窗（午餐若真的少了鍋貼會變成 2 個），清單、計數、時段標籤都維持原樣
      await expectNoPopup(page, `放棄編輯（${way.newName}）不應跳窗`);
      await expect(page.getByText(way.newName, { exact: true })).toHaveCount(0);
      expect(await currentView(page, '午餐')).toEqual(before.午餐);
      await expect(editButtonOf(page, '鍋貼'), '關閉後焦點回到觸發的編輯按鈕').toBeFocused();
    }

    // --- 重開 App：所有時段的清單、順序、標籤、計數都與編輯前相同；資料檔沒被改動 ---
    await closeOnly(first);
    const second = await launchWithMeals({ meals: [], userDataDir });
    current = second;
    const after = await snapshotUi(second.page);
    expect(after).toEqual(before);
    expect(readMealsJson(userDataDir)).toEqual(fileBefore);
    expect(readMealsBytes(userDataDir)?.equals(bytesBefore ?? Buffer.alloc(0)), '只是取消編輯與重開，資料檔位元組不應改變').toBe(true);

    await selectTab(second.page, '午餐');
    const dialog = await openEdit(second.page, '鍋貼');
    await expect(nameInput(dialog)).toHaveValue('鍋貼');
    expect(await checkedPeriods(dialog)).toEqual(['午餐', '晚餐']);
    await second.page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  } finally {
    cleanupError = current === null ? undefined : await closeApp(current);
  }
  if (cleanupError) throw cleanupError;
});

test('轉動中無法編輯', async () => {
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
    const { page } = launched;
    const names = ['牛肉麵', '滷肉飯', '排骨飯'];

    // 轉盤停止時：每一列的編輯按鈕都可按
    for (const name of names) await expect(editButtonOf(page, name), `${name}的編輯按鈕`).toBeEnabled();

    // --- AC-7：開始轉動（一般動畫約 3 秒；以下嘗試要盡快完成） ---
    await buttonNamed(page, SPIN).click();
    await expect(buttonNamed(page, SPINNING)).toBeVisible();

    // 狀態：所有編輯按鈕停用（disabled 屬性，不接受只靠 aria-disabled），一次讀取避免超過轉動時間
    const states = await page.evaluate(() =>
      Array.from(document.querySelectorAll('button'))
        .filter((button) => (button.getAttribute('aria-label') ?? '').startsWith('編輯 '))
        .map((button) => ({ label: button.getAttribute('aria-label'), disabled: button.disabled })),
    );
    expect(states.map((state) => state.label).sort()).toEqual(names.map((name) => `編輯 ${name}`).sort());
    expect(states.every((state) => state.disabled), `轉動中編輯按鈕應全部停用：${JSON.stringify(states)}`).toBe(true);

    await expect(page.getByText(LOCK_MESSAGE, { exact: true })).toBeVisible();

    // 行為：強制點擊與鍵盤操作都開不了表單
    await editButtonOf(page, '牛肉麵').click({ force: true });
    await editButtonOf(page, '滷肉飯').focus().catch(() => undefined);
    await page.keyboard.press('Enter');
    await page.keyboard.press('Space');
    await page.waitForTimeout(200);
    await expect(editDialogOf(page)).toHaveCount(0);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    // 以上嘗試都發生在轉動期間
    await expect(buttonNamed(page, SPINNING)).toBeVisible();

    // --- 轉盤停下後才恢復：能開啟表單 ---
    await expect(buttonNamed(page, RESPIN)).toBeVisible({ timeout: 8000 });
    for (const name of names) await expect(editButtonOf(page, name), `${name}的編輯按鈕`).toBeEnabled();
    const dialog = await openEdit(page, '牛肉麵');
    await expect(nameInput(dialog)).toHaveValue('牛肉麵');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('改名與加勾時段不影響建立時間排序', async () => {
  test.setTimeout(120_000);
  let current: Launched | null = null;
  let cleanupError: unknown;
  try {
    // 建立順序：蛋餅（最早）、飯糰、三明治。早餐依序「蛋餅、飯糰、三明治」；午餐依序「飯糰、三明治」。
    // 名稱刻意不是依筆畫或編碼排序（以編碼排序會是：三明治、起司蛋餅、飯糰）。
    const first = await launchWithMeals({
      meals: [
        { name: '蛋餅', periods: ['早餐'] },
        { name: '飯糰', periods: ['早餐', '午餐'] },
        { name: '三明治', periods: ['早餐', '午餐'] },
      ],
      tab: '早餐',
    });
    current = first;
    const { page } = first;
    expect(await rowNames(page)).toEqual(['蛋餅', '飯糰', '三明治']);
    expect(await badgeCounts(page)).toEqual({ 早餐: 3, 午餐: 2, 晚餐: 0, 宵夜: 0 });

    // --- AC-8：把「蛋餅」改名為「起司蛋餅」並加勾午餐後儲存 ---
    await editMealViaUi(page, '蛋餅', { name: '起司蛋餅', periods: ['早餐', '午餐'] });
    await expectNoPopup(page, '早餐前後都是 3 個，不應跳窗');
    const expected = ['起司蛋餅', '飯糰', '三明治'];

    // 早餐：清單與轉盤順序是「起司蛋餅、飯糰、三明治」
    expect(await rowNames(page)).toEqual(expected);
    expect(await wheelOrder(page, expected)).toEqual(expected);
    await expectRowTags(rowNamed(page, '起司蛋餅'), ['早餐', '午餐']);
    // 由上往下的實際順序（以畫面位置判斷，不只看 DOM 順序）
    const tops: number[] = [];
    for (const name of expected) {
      const box = await rowsOf(page).getByText(name, { exact: true }).boundingBox();
      expect(box, name).not.toBeNull();
      tops.push(box?.y ?? Number.NaN);
    }
    expect(tops[0]).toBeLessThan(tops[1]);
    expect(tops[1]).toBeLessThan(tops[2]);

    // 午餐：同樣是「起司蛋餅、飯糰、三明治」（「起司蛋餅」最早建立，所以排第一；午餐變成 3 個，轉盤出現）
    await selectEnoughTab(page, '午餐');
    expect(await rowNames(page)).toEqual(expected);
    expect(await wheelOrder(page, expected)).toEqual(expected);
    expect(await badgeCounts(page)).toEqual({ 早餐: 3, 午餐: 3, 晚餐: 0, 宵夜: 0 });
    await expect(buttonNamed(page, SPIN)).toBeEnabled();

    // --- 重開 App 後變更仍在、順序不變 ---
    const snapshot = await snapshotUi(page);
    await closeOnly(first);
    const second = await launchWithMeals({ meals: [], userDataDir: first.userDataDir });
    current = second;
    expect(await snapshotUi(second.page)).toEqual(snapshot);
    await selectEnoughTab(second.page, '早餐');
    expect(await rowNames(second.page)).toEqual(expected);
    await selectEnoughTab(second.page, '午餐');
    expect(await rowNames(second.page)).toEqual(expected);
  } finally {
    cleanupError = current === null ? undefined : await closeApp(current);
  }
  if (cleanupError) throw cleanupError;
});

test('加勾時段補滿三個後可轉盤', async () => {
  const launched = await launchWithMeals({
    meals: [
      { name: '牛肉麵', periods: ['午餐'] },
      { name: '滷肉飯', periods: ['午餐'] },
      { name: '水餃', periods: ['晚餐'] },
      { name: '炒飯', periods: ['晚餐'] },
      { name: '牛排', periods: ['晚餐'] },
    ],
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    const spin = buttonNamed(page, SPIN);

    // 午餐只有 2 個：不能轉盤
    expect(await badgeCount(page, '午餐')).toBe(2);
    await expect(spin).toBeDisabled();
    await expect(page.getByText('還差 1 個才能轉', { exact: true })).toBeVisible();

    // --- AC-9：編輯原本只勾晚餐的「水餃」（晚餐 3 個，儲存前後都足夠），加勾午餐並儲存 ---
    await selectEnoughTab(page, '晚餐');
    await editMealViaUi(page, '水餃', { periods: ['午餐', '晚餐'] });
    await expectNoPopup(page, '晚餐前後都是 3 個，不應跳窗');
    expect(await badgeCounts(page)).toEqual({ 早餐: 0, 午餐: 3, 晚餐: 3, 宵夜: 0 });

    // 回到午餐：變成 3 個、提示消失、可以轉盤
    await selectEnoughTab(page, '午餐');
    expect(await rowNames(page)).toEqual(['牛肉麵', '滷肉飯', '水餃']);
    await expect(page.getByText('3 個・依新增時間排序', { exact: true })).toBeVisible();
    await expect(page.getByText('至少需要 3 個餐點才能轉盤', { exact: true })).toHaveCount(0);
    await expect(page.getByText(/^還差 \d 個(才能轉)?$/)).toHaveCount(0);
    await expect(spin).toBeEnabled();
    await expect(spin).toHaveJSProperty('disabled', false);

    // 真的可以轉：結果是午餐的三個餐點之一（減少動畫下結果立即出現）
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await anySpinButton(page).click();
    const holder: { value: MealResult | null } = { value: null };
    await expect
      .poll(
        async () => {
          holder.value = await readResult(page);
          return holder.value !== null;
        },
        { timeout: 2000, message: '應出現結果「午餐就吃：名稱」' },
      )
      .toBe(true);
    expect(holder.value?.label).toBe('午餐');
    expect(['牛肉麵', '滷肉飯', '水餃']).toContain(holder.value?.name);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('main 端拒絕不合規的編輯請求', async () => {
  test.setTimeout(150_000);
  let current: Launched | null = null;
  let cleanupError: unknown;
  try {
    const first = await launchWithMeals({
      meals: [
        { name: 'Subway', periods: ['午餐'] },
        { name: '漢堡王', periods: ['午餐'] },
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
    const subwayId = findMealId(json, 'Subway');
    const dumplingId = findMealId(json, '鍋貼');
    expect(burgerId, '資料檔中應找得到「漢堡王」的 id（JSON 內含該名稱且有 id 欄位的物件）').not.toBeUndefined();
    expect(subwayId).not.toBeUndefined();
    expect(dumplingId).not.toBeUndefined();

    // 前提：preload 有暴露編輯 API（名稱與簽章為 QA 假設，見契約缺口）；以不存在的 id 探測
    const missingId: unknown = typeof burgerId === 'number' ? 999_999 : 'no-such-meal-id';
    const probe = await callEditMeal(page, missingId, '牛肉麵', ['lunch']);
    expect(probe.available, 'window.hunger.editMeal 應存在（Issue §規則：IPC 參數為餐點 id、名稱字串、時段陣列）').toBe(true);
    expect(readMealsBytes(userDataDir)?.equals(baseline ?? Buffer.alloc(0))).toBe(true);

    // --- AC-10：renderer 直接呼叫 preload API，送出各種不合規的請求 ---
    const nineChars = '招牌紅燒半筋半肉麵'; // 9 個字
    const utf16Long = `a${ACUTE.repeat(64)}`; // 1 個字，但 UTF-16 長度 65
    const invalid: { title: string; id: unknown; name: unknown; periods: unknown }[] = [
      // 與另一筆同名（忽略前後空白、英文大小寫、全形）
      { title: '與另一筆只差大小寫', id: burgerId, name: 'SUBWAY', periods: ['lunch'] },
      { title: '與另一筆只差大小寫（小寫）', id: burgerId, name: 'subway', periods: ['lunch', 'dinner'] },
      { title: '與另一筆只差全形', id: burgerId, name: 'ＳＵＢＷＡＹ', periods: ['lunch'] },
      { title: '與另一筆只差全形小寫', id: burgerId, name: 'ｓｕｂｗａｙ', periods: ['breakfast'] },
      { title: '與另一筆只差前後空白', id: burgerId, name: '  Subway  ', periods: ['lunch'] },
      { title: '晚餐的餐點改成午餐餐點的名稱', id: dumplingId, name: '漢堡王', periods: ['dinner'] },
      // UTF-16 長度超過 64、超過 8 個字、空白
      { title: 'UTF-16 長度 65 的名稱', id: burgerId, name: utf16Long, periods: ['lunch'] },
      { title: '9 個字的名稱', id: burgerId, name: nineChars, periods: ['lunch'] },
      { title: '空名稱', id: burgerId, name: '', periods: ['lunch'] },
      { title: '只有空白的名稱', id: burgerId, name: '   ', periods: ['lunch'] },
      // id 不存在或型別不對
      { title: 'id 不存在', id: missingId, name: '牛肉麵', periods: ['lunch'] },
      { title: 'id 為空字串', id: '', name: '牛肉麵', periods: ['lunch'] },
      { title: 'id 為既有 id 加字尾', id: `${String(burgerId)}-x`, name: '牛肉麵', periods: ['lunch'] },
      { title: 'id 為 null', id: null, name: '牛肉麵', periods: ['lunch'] },
      { title: 'id 為 undefined', id: undefined, name: '牛肉麵', periods: ['lunch'] },
      { title: 'id 為物件', id: { id: burgerId }, name: '牛肉麵', periods: ['lunch'] },
      // 時段不合規
      { title: '空時段陣列', id: burgerId, name: '牛肉麵', periods: [] },
      { title: '未知時段值', id: burgerId, name: '牛肉麵', periods: ['brunch'] },
      { title: '已知與未知時段混合', id: burgerId, name: '牛肉麵', periods: ['lunch', 'brunch'] },
      { title: '時段不是陣列', id: burgerId, name: '牛肉麵', periods: 'lunch' },
      { title: '時段為 null', id: burgerId, name: '牛肉麵', periods: null },
      // 名稱型別不對
      { title: '名稱不是字串', id: burgerId, name: 12345, periods: ['lunch'] },
      { title: '名稱為 null', id: burgerId, name: null, periods: ['lunch'] },
      // 名稱是帶有 toString() 的物件（函式不能序列化，由頁面端建構；見 callEditMeal）
      { title: '名稱為物件', id: burgerId, name: { pageBuiltToStringObject: '牛肉麵' } satisfies ToStringObjectName, periods: ['lunch'] },
    ];
    for (const item of invalid) {
      const call = await callEditMeal(page, item.id, item.name, item.periods);
      expect(call.available, item.title).toBe(true);
      // 資料檔逐位元組不變（最直接的「不寫檔」證據）
      expect(readMealsBytes(userDataDir)?.equals(baseline ?? Buffer.alloc(0)), `${item.title}：資料檔不得改變`).toBe(true);
      expect(strayTempEntries(userDataDir), `${item.title}：不得留下暫存檔`).toEqual([]);
    }

    // 畫面上的餐點庫也沒有變（重新載入以取得 main 的真實狀態）
    await page.reload();
    await page.waitForLoadState('load');
    await expect(page.getByRole('tab')).toHaveCount(4);
    await dismissNotEnoughPopup(page);
    expect(await badgeCounts(page)).toEqual({ 早餐: 0, 午餐: 2, 晚餐: 1, 宵夜: 0 });

    // --- 對照組：同一個 API 送出合法請求會成功（證明上面的拒絕不是因為 API 壞掉或簽章猜錯） ---
    // 只改自己的大小寫：同名判斷要排除自己
    const okCase = await callEditMeal(page, subwayId, 'sUBWAY', ['lunch']);
    expect(okCase.outcome).toBe('returned');
    await expect
      .poll(() => collectStrings(readMealsJson(userDataDir)).includes('sUBWAY'), { message: '只改自己大小寫的合法請求應寫入資料檔' })
      .toBe(true);
    // 改名並改時段
    const okEdit = await callEditMeal(page, dumplingId, '水餃', ['dinner', 'latenight']);
    expect(okEdit.outcome).toBe('returned');
    await expect
      .poll(() => collectStrings(readMealsJson(userDataDir)).includes('水餃'), { message: '合法請求應寫入資料檔' })
      .toBe(true);
    expect(strayTempEntries(userDataDir)).toEqual([]);

    // 重開後：sUBWAY（午餐）、漢堡王（午餐）、水餃（晚餐、宵夜），沒有任何不合規的項目
    await closeOnly(first);
    const second = await launchWithMeals({ meals: [], userDataDir });
    current = second;
    expect(await badgeCounts(second.page)).toEqual({ 早餐: 0, 午餐: 2, 晚餐: 1, 宵夜: 1 });
    const strings = collectStrings(readMealsJson(userDataDir));
    expect(strings).toEqual(expect.arrayContaining(['sUBWAY', '漢堡王', '水餃']));
    for (const bad of ['Subway', '鍋貼', '', '   ', nineChars, utf16Long, 'SUBWAY', 'subway', 'ＳＵＢＷＡＹ', 'ｓｕｂｗａｙ', '  Subway  ', 'brunch', '牛肉麵']) {
      expect(strings, `資料檔不得含不合規或已被改掉的值 ${JSON.stringify(bad)}`).not.toContain(bad);
    }
  } finally {
    cleanupError = current === null ? undefined : await closeApp(current);
  }
  if (cleanupError) throw cleanupError;
});

test('沒有任何變更時儲存停用且只改大小寫算變更', async () => {
  test.setTimeout(120_000);
  const launched = await launchWithMeals({
    meals: [
      { name: 'Subway', periods: ['午餐'] },
      { name: '牛肉麵', periods: ['午餐'] },
      { name: '滷肉飯', periods: ['午餐'] },
    ],
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    const dialog = await openEdit(page, 'Subway');
    const input = nameInput(dialog);

    // --- AC-11：什麼都沒改：儲存停用，按鈕旁「沒有可儲存的變更」，沒有任何欄位錯誤 ---
    await expect(input).toHaveValue('Subway');
    await expect(countText(dialog, '6／8')).toBeVisible();
    await expectDisabledWithReason(dialog, '沒有可儲存的變更');
    await expect(dialog.getByText('沒有可儲存的變更', { exact: true })).toHaveCount(1);
    await expect(dialog.getByText(/餐點已存在：/)).toHaveCount(0);
    await input.press('Enter');
    await expect(dialog).toBeVisible(); // 不能送出

    // 只在名稱前後加空格：不算變更（編輯時前後空白不算）
    for (const padded of [' Subway ', '　Subway　', 'Subway  ']) {
      await input.fill(padded);
      await expectDisabledWithReason(dialog, '沒有可儲存的變更');
      await expect(countText(dialog, '6／8'), JSON.stringify(padded)).toBeVisible();
      await input.press('Enter');
      await expect(dialog).toBeVisible();
    }
    await input.fill('Subway');

    // 加勾宵夜後又取消：回到沒有變更
    await periodBox(dialog, '宵夜').check();
    await expectEnabledWithoutReason(dialog);
    await periodBox(dialog, '宵夜').uncheck();
    await expectDisabledWithReason(dialog, '沒有可儲存的變更');

    // 取消原本的午餐再勾回：同樣回到沒有變更；中間的「全部取消」狀態是「至少勾選一個時段」（優先序 5 在 7 之前）
    await periodBox(dialog, '午餐').uncheck();
    await expectDisabledWithReason(dialog, '至少勾選一個時段');
    await periodBox(dialog, '午餐').check();
    await expectDisabledWithReason(dialog, '沒有可儲存的變更');

    // --- 只改大小寫、全形寫法也算變更（排除自己的同名判斷）：儲存可以按，不顯示「餐點已存在」 ---
    for (const changed of ['subway', 'SUBWAY', 'ｓｕｂｗａｙ', 'ＳＵＢＷＡＹ']) {
      await input.fill(changed);
      await expectEnabledWithoutReason(dialog);
    }
    // 改了勾選的時段（名稱不變）也可以儲存
    await input.fill('Subway');
    await expectDisabledWithReason(dialog, '沒有可儲存的變更');
    await periodBox(dialog, '晚餐').check();
    await expectEnabledWithoutReason(dialog);
    await periodBox(dialog, '晚餐').uncheck();
    await expectDisabledWithReason(dialog, '沒有可儲存的變更');

    // --- 真的儲存「subway」：清單顯示 subway（不是 Subway），位置與數量不變 ---
    await input.fill('subway');
    await expectEnabledWithoutReason(dialog);
    await saveButton(dialog).click();
    await expect(dialog).toBeHidden();
    await expectNoPopup(page, '午餐前後都是 3 個，不應跳窗');
    expect(await rowNames(page)).toEqual(['subway', '牛肉麵', '滷肉飯']);
    await expect(rowsOf(page).getByText('Subway', { exact: true })).toHaveCount(0);
    expect(await badgeCounts(page)).toEqual({ 早餐: 0, 午餐: 3, 晚餐: 0, 宵夜: 0 });

    // 再開一次：預填的是新名稱，又回到「沒有可儲存的變更」
    const again = await openEdit(page, 'subway');
    await expect(nameInput(again)).toHaveValue('subway');
    await expectDisabledWithReason(again, '沒有可儲存的變更');
    await page.keyboard.press('Escape');
    await expect(again).toBeHidden();
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('改成其他餐點的全形寫法時儲存停用', async () => {
  test.setTimeout(120_000);
  const launched = await launchWithMeals({
    meals: [
      { name: 'Subway', periods: ['午餐'] },
      { name: '漢堡王', periods: ['午餐'] },
      { name: '7-11', periods: ['午餐'] },
      { name: '鍋貼', periods: ['午餐'] },
    ],
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    const before = await rowTexts(page);
    expect(before).toHaveLength(4);

    // --- AC-12：把「漢堡王」改成「ｓｕｂｗａｙ」：儲存停用，欄位顯示既有名稱「Subway」，按鈕旁「餐點已存在」 ---
    const burger = await openEdit(page, '漢堡王');
    for (const typed of ['ｓｕｂｗａｙ', 'ＳＵＢＷＡＹ', ' ｓｕｂｗａｙ ', 'ＳubＷay']) {
      await nameInput(burger).fill(typed);
      await expectDisabledWithReason(burger, '餐點已存在');
      const fieldError = burger.getByText(existsFieldError('Subway'), { exact: true });
      await expect(fieldError, `輸入 ${JSON.stringify(typed)} 的欄位錯誤（顯示 main 回傳的既有名稱，不是輸入的寫法）`).toBeVisible();
      expect(await colorOf(fieldError)).toBe(ERROR_FG);
      await expect(burger.getByText(/已有類似名稱/)).toHaveCount(0);
      await nameInput(burger).press('Enter');
      await expect(burger, `輸入 ${JSON.stringify(typed)} 後按 Enter 不應送出`).toBeVisible();
    }
    // 不在全形對映範圍：「ｓｕｂｗａｙ」多一個字就不同名，可儲存
    await nameInput(burger).fill('ｓｕｂｗａｙ二');
    await expectEnabledWithoutReason(burger);
    await page.keyboard.press('Escape');
    await expect(burger).toBeHidden();

    // --- 把「鍋貼」改成「７－１１」：儲存停用，按鈕旁「餐點已存在」，欄位顯示既有名稱「7-11」 ---
    const dumpling = await openEdit(page, '鍋貼');
    for (const typed of ['７－１１', '７-１１', '7－11', ' ７－１１ ']) {
      await nameInput(dumpling).fill(typed);
      await expectDisabledWithReason(dumpling, '餐點已存在');
      await expect(dumpling.getByText(existsFieldError('7-11'), { exact: true }), `輸入 ${JSON.stringify(typed)}`).toBeVisible();
      await nameInput(dumpling).press('Enter');
      await expect(dumpling).toBeVisible();
    }
    // 同名比對對整個餐點庫有效，不分時段：未勾午餐的名稱也算（把鍋貼勾成只有晚餐，仍不能改成「ｓｕｂｗａｙ」）
    await periodBox(dumpling, '午餐').uncheck();
    await periodBox(dumpling, '晚餐').check();
    await nameInput(dumpling).fill('ｓｕｂｗａｙ');
    await expectDisabledWithReason(dumpling, '餐點已存在');
    await page.keyboard.press('Escape');
    await expect(dumpling).toBeHidden();

    // 沒有儲存任何東西：清單與計數不變
    expect(await rowTexts(page)).toEqual(before);
    expect(await badgeCounts(page)).toEqual({ 早餐: 0, 午餐: 4, 晚餐: 0, 宵夜: 0 });
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('UTF-16 長度超過 64 時儲存停用並顯示名稱太長', async () => {
  test.setTimeout(120_000);
  const launched = await launchWithMeals({
    meals: [
      { name: '鍋貼', periods: ['午餐'] },
      { name: '牛肉麵', periods: ['午餐'] },
      { name: '滷肉飯', periods: ['午餐'] },
    ],
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    const dialog = await openEdit(page, '鍋貼');
    const input = nameInput(dialog);

    // --- AC-13：1 個英文字母後接 64 個組合重音符號（畫面上 1 個字、UTF-16 長度 65） ---
    await input.fill(`a${ACUTE.repeat(64)}`);
    const count = countText(dialog, '1／8');
    await expect(count).toBeVisible();
    expect(await colorOf(count), '字數照常顯示、不變紅').not.toBe(ERROR_FG);
    await expectDisabledWithReason(dialog, '名稱太長');
    // 名稱太長不顯示欄位錯誤：「名稱太長」只出現在按鈕旁
    await expect(dialog.getByText('名稱太長', { exact: true })).toHaveCount(1);
    await expect(dialog.getByText(/名稱最多 8 個字/)).toHaveCount(0);
    await input.press('Enter');
    await expect(dialog).toBeVisible();

    // --- 同時超過 8 個字：按鈕旁顯示「名稱最多 8 個字」（優先序 2 在 3 之前） ---
    await input.fill(`abcdefghi${ACUTE.repeat(60)}`);
    await expect(countText(dialog, '9／8')).toBeVisible();
    expect(await colorOf(countText(dialog, '9／8'))).toBe(ERROR_FG);
    await expectDisabledWithReason(dialog, '名稱最多 8 個字');
    await expect(dialog.getByText('名稱太長', { exact: true })).toHaveCount(0);
    await expect(dialog.getByText('名稱最多 8 個字（目前 9 個字）', { exact: true })).toBeVisible();

    // --- 名稱太長與未勾時段同時成立：按鈕旁顯示「名稱太長」（優先序 3 在 5 之前） ---
    await input.fill(`a${ACUTE.repeat(64)}`);
    await periodBox(dialog, '午餐').uncheck();
    await expectDisabledWithReason(dialog, '名稱太長');
    await periodBox(dialog, '午餐').check();

    // --- 前後空白不算在 64 內：63 個重音符號加前後空格可儲存；65 加空格仍然太長 ---
    await input.fill(` a${ACUTE.repeat(63)} `);
    await expectEnabledWithoutReason(dialog);
    await input.fill(` a${ACUTE.repeat(64)} `);
    await expectDisabledWithReason(dialog, '名稱太長');

    // --- 剛好 64 的名稱可以真的儲存，並以原字串顯示（沒有被截斷） ---
    await input.fill(`a${ACUTE.repeat(63)}`);
    await expect(countText(dialog, '1／8')).toBeVisible();
    await expectEnabledWithoutReason(dialog);
    await saveButton(dialog).click();
    await expect(dialog).toBeHidden();
    await expect(rowsOf(page)).toHaveCount(3);
    const shown = await rowsOf(page).first().evaluate((row) => row.textContent ?? '');
    expect(shown).toContain(`a${ACUTE.repeat(63)}`);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

// 對話框內「時段選項」的格子位置：由時段文字往上找到第一個高度 ≥ 44 的祖先（＝那一格）
async function periodCells(dialog: Locator): Promise<Record<Label, { x: number; y: number; width: number; height: number }>> {
  const entries = await Promise.all(
    LABELS.map(async (label) => {
      const rect = await dialog.getByText(label, { exact: true }).evaluate((el) => {
        const root = el.closest('[role="dialog"], dialog');
        let cur: Element | null = el;
        while (cur && cur !== root && cur.getBoundingClientRect().height < 43.5) cur = cur.parentElement;
        const r = (cur ?? el).getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height };
      });
      return [label, rect] as const;
    }),
  );
  return Object.fromEntries(entries) as Record<Label, { x: number; y: number; width: number; height: number }>;
}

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

test('窄版編輯表單完整顯示', async () => {
  test.setTimeout(120_000);
  const launched = await launchWithMeals({
    meals: [
      { name: '鍋貼', periods: ['早餐', '午餐', '晚餐', '宵夜'] },
      { name: '紅燒半筋半肉牛麵', periods: ['午餐'] },
      { name: '牛肉麵', periods: ['午餐'] },
    ],
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { app, page } = launched;

    // --- 桌面寬度的基準（同新增表單）：表單寬 600、標題 22px、四個時段一列、沒有水平捲軸 ---
    const dialog = await openEdit(page, '鍋貼');
    const desktop = await dialog.evaluate((el) => ({ width: el.getBoundingClientRect().width, inner: window.innerWidth }));
    expect(desktop.inner).toBeGreaterThanOrEqual(1100);
    expect(Math.abs(desktop.width - 600)).toBeLessThanOrEqual(2);
    expect(await dialog.getByText('編輯餐點', { exact: true }).evaluate((el) => getComputedStyle(el).fontSize)).toBe('22px');
    const wide = await periodCells(dialog);
    for (let i = 1; i < LABELS.length; i += 1) {
      expect(Math.abs(wide[LABELS[i]].y - wide[LABELS[0]].y), '桌面寬度時段選項同一列').toBeLessThanOrEqual(2);
      expect(wide[LABELS[i]].x, '桌面寬度時段選項由左至右').toBeGreaterThan(wide[LABELS[i - 1]].x);
    }
    expect(await horizontalOverflow(dialog)).toEqual([]);

    // --- AC-14：把視窗外框設為 480×600（BrowserWindow.setSize 指含標題列與框線的外框） ---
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

    // 表單不超出視窗：寬 = 視窗內容寬 − 32、置中、最大高 = 內容高 − 32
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
    expect(narrow.right).toBeLessThanOrEqual(innerWidth);
    expect(narrow.height).toBeLessThanOrEqual(innerHeight - 32 + 1);
    expect(narrow.bottom).toBeLessThanOrEqual(innerHeight);
    await expectToBeCentered(dialog);

    // 寬度 < 640：標題 20px
    expect(await dialog.getByText('編輯餐點', { exact: true }).evaluate((el) => getComputedStyle(el).fontSize)).toBe('20px');

    // 時段選項 2×2：每格 44 高、等寬
    const grid = await periodCells(dialog);
    const [b, l, d, n] = LABELS.map((label) => grid[label]); // 早餐、午餐、晚餐、宵夜
    expect(Math.abs(b.y - l.y), '早餐與午餐同一列').toBeLessThanOrEqual(2);
    expect(Math.abs(d.y - n.y), '晚餐與宵夜同一列').toBeLessThanOrEqual(2);
    expect(d.y, '第二列在第一列下方').toBeGreaterThan(b.y + 40);
    expect(Math.abs(b.x - d.x), '早餐與晚餐同一欄').toBeLessThanOrEqual(2);
    expect(Math.abs(l.x - n.x), '午餐與宵夜同一欄').toBeLessThanOrEqual(2);
    expect(l.x, '午餐在早餐右邊').toBeGreaterThan(b.x + 40);
    for (const cell of [b, l, d, n]) {
      expect(Math.abs(cell.height - 44), '每格 44 高').toBeLessThanOrEqual(1);
      expect(Math.abs(cell.width - b.width), '四格等寬').toBeLessThanOrEqual(2);
    }

    // 沒有水平捲軸、內容不超出對話框（含最長的說明列：原本四個時段）
    await expect(dialog.getByText(originalText(['早餐', '午餐', '晚餐', '宵夜']), { exact: true })).toBeVisible();
    expect(await horizontalOverflow(dialog)).toEqual([]);

    // 名稱欄、四個時段、「取消」「✓ 儲存」都看得到也按得到
    const input = nameInput(dialog);
    const cancel = cancelButton(dialog);
    const submit = saveButton(dialog);
    // 可達性不能用 click({ trial: true })：Playwright 的 actionability 要求按鈕可用，
    // 初始「沒有可儲存的變更」時「✓ 儲存」是停用的，trial click 會一路等到逾時（followups Q-38）。
    // 改成：捲進視野（對停用元素也可用）→ 外框在視窗內 → 外框中心點實際命中的就是該元素自己（含子孫，或 checkbox 的 label），
    // 沒有被別的元素遮住。
    const reachable = async (): Promise<void> => {
      const targets: Locator[] = [input, cancel, submit, ...LABELS.map((label) => periodBox(dialog, label))];
      for (const target of targets) {
        await expect(target).toBeVisible();
        await target.scrollIntoViewIfNeeded();
        const hit = await target.evaluate((el) => {
          const r = el.getBoundingClientRect();
          const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          if (top === null) return { found: false, ok: false };
          const labels = el instanceof HTMLInputElement ? Array.from(el.labels ?? []) : [];
          return { found: true, ok: el === top || el.contains(top) || labels.some((label) => label.contains(top)) };
        });
        expect(hit.found, '外框中心點應在視窗內').toBe(true);
        expect(hit.ok, '外框中心點應命中該元素本身（沒有被其他元素遮住）').toBe(true);
        const box = await target.boundingBox();
        expect(box).not.toBeNull();
        expect(box?.x ?? -1).toBeGreaterThanOrEqual(0);
        expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(innerWidth);
        expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(innerHeight);
      }
    };
    await reachable();
    // 按鈕維持同一列靠右：取消在左、儲存在右
    const cancelBox = await cancel.boundingBox();
    const submitBox = await submit.boundingBox();
    expect(Math.abs((cancelBox?.y ?? 0) - (submitBox?.y ?? 99)), '取消與儲存同一列').toBeLessThanOrEqual(4);
    expect(submitBox?.x ?? 0).toBeGreaterThan(cancelBox?.x ?? 99999);
    expect(Math.abs((submitBox?.x ?? 0) + (submitBox?.width ?? 0) - (narrow.right - 20)), '按鈕靠右（對話框內距 20）').toBeLessThanOrEqual(8);

    // 錯誤訊息全部出現時（欄位錯誤、正在編輯說明列、按鈕旁原因）仍不破版、仍按得到
    await input.fill('紅燒半筋半肉牛麵');
    await expectDisabledWithReason(dialog, '餐點已存在');
    await expect(dialog.getByText(existsFieldError('紅燒半筋半肉牛麵'), { exact: true })).toBeVisible();
    await expect(dialog.getByText('正在編輯：鍋貼（原本：早餐、午餐、晚餐、宵夜）', { exact: true })).toBeVisible();
    expect(await horizontalOverflow(dialog)).toEqual([]);
    await reachable();
    await input.fill('招牌紅燒半筋半肉麵');
    await expect(dialog.getByText('名稱最多 8 個字（目前 9 個字）', { exact: true })).toBeVisible();
    expect(await horizontalOverflow(dialog)).toEqual([]);
    await reachable();

    // 實際輸入並按下「儲存」：按得到、存得進去（午餐前後都是 3 個，不跳窗）
    await input.fill('鍋貼麵');
    await expectEnabledWithoutReason(dialog);
    await submit.click();
    await expect(dialog).toBeHidden();
    await expect(rowsOf(page).getByText('鍋貼麵', { exact: true })).toHaveCount(1);
    await expect(rowsOf(page).getByText('鍋貼', { exact: true })).toHaveCount(0);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

// ---------- AC-15、AC-16（契約批次 qa-sync：U-03、U-05） ----------

// 欄位本身或它到對話框之間的祖先，是否有 #B91C1C 的框線、外框線或陰影（紅框）
async function hasErrorBorderAround(field: Locator): Promise<boolean> {
  return field.evaluate((el, errorColor) => {
    const root = el.closest('[role="dialog"], dialog');
    for (let cur: Element | null = el; cur && cur !== root; cur = cur.parentElement) {
      const style = getComputedStyle(cur);
      const borders = [style.borderTopColor, style.borderRightColor, style.borderBottomColor, style.borderLeftColor];
      const widths = [style.borderTopWidth, style.borderRightWidth, style.borderBottomWidth, style.borderLeftWidth];
      if (borders.some((color, i) => color === errorColor && parseFloat(widths[i]) > 0)) return true;
      if (style.outlineColor === errorColor && parseFloat(style.outlineWidth) > 0 && style.outlineStyle !== 'none') return true;
      if (style.boxShadow.includes(errorColor)) return true;
    }
    return false;
  }, ERROR_FG);
}

// AC-15（U-03，契約 §7.7）：編輯時清空名稱不是欄位錯誤，只有主按鈕停用，原因寫在按鈕旁。
test('清空名稱時欄位不顯示紅字只在按鈕旁說明', async () => {
  test.setTimeout(120_000);
  const launched = await launchWithMeals({
    meals: [
      { name: '滷肉飯', periods: ['午餐'] },
      { name: '鍋貼', periods: ['午餐', '晚餐'] },
      { name: '牛肉麵', periods: ['午餐'] },
    ],
    tab: '午餐',
  });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    // Given 我正在編輯「鍋貼」
    const dialog = await openEdit(page, '鍋貼');
    const input = nameInput(dialog);
    const button = saveButton(dialog);
    await expect(input).toHaveValue('鍋貼');
    // 基準：還沒清空時名稱欄不是錯誤外觀
    expect(await input.getAttribute('aria-invalid'), '清空前名稱欄不應是 aria-invalid="true"').not.toBe('true');

    // When 我把名稱清空（含只有空白）
    for (const blank of ['', '   ']) {
      await input.fill(blank);
      const where = `名稱為 ${JSON.stringify(blank)}`;

      // Then 名稱欄沒有 aria-invalid（不設或 "false"）、不變紅
      expect(await input.getAttribute('aria-invalid'), `${where}：名稱欄不應 aria-invalid="true"`).not.toBe('true');
      expect(await hasErrorBorderAround(input), `${where}：名稱欄不應有紅框`).toBe(false);
      expect(await colorOf(input), `${where}：名稱欄文字不應是紅字`).not.toBe(ERROR_FG);

      // 欄位下方沒有錯誤文字：「名稱不可空白」整個對話框只出現一次（按鈕旁的原因），沒有其他欄位錯誤文字
      await expect(dialog.getByText('名稱不可空白', { exact: true }), `${where}：「名稱不可空白」只應出現在按鈕旁一次`).toHaveCount(1);
      await expect(dialog.getByText(/名稱最多 8 個字（目前/), where).toHaveCount(0);
      await expect(dialog.getByText(/餐點已存在：/), where).toHaveCount(0);
      await expect(dialog.getByText('名稱太長', { exact: true }), where).toHaveCount(0);

      // 「儲存」停用（原生 disabled），按鈕旁原因為「名稱不可空白」
      await expectDisabledWithReason(dialog, '名稱不可空白');

      // 這一則原因離「儲存」按鈕比離名稱欄近（在按鈕旁，不是欄位下方的錯誤文字）
      const reasonBox = await dialog.getByText('名稱不可空白', { exact: true }).boundingBox();
      const buttonBox = await button.boundingBox();
      const inputBox = await input.boundingBox();
      expect(reasonBox, `${where}：找不到原因文字`).not.toBeNull();
      expect(buttonBox).not.toBeNull();
      expect(inputBox).not.toBeNull();
      const centerY = (box: { y: number; height: number } | null): number => (box?.y ?? 0) + (box?.height ?? 0) / 2;
      expect(
        Math.abs(centerY(reasonBox) - centerY(buttonBox)),
        `${where}：原因文字應在「儲存」按鈕旁（離按鈕 ${Math.abs(centerY(reasonBox) - centerY(buttonBox))}px，離名稱欄 ${Math.abs(centerY(reasonBox) - centerY(inputBox))}px）`,
      ).toBeLessThan(Math.abs(centerY(reasonBox) - centerY(inputBox)));
    }

    // 放棄編輯：清單不變
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    expect(await rowNames(page)).toEqual(['滷肉飯', '鍋貼', '牛肉麵']);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

// AC-16（U-05，契約 §7.6）：編輯儲存造成目前時段不足、該列離開目前時段時，關閉不足彈窗後焦點移到相鄰列的「編輯」：
// 原位置的下一列；沒有下一列時取上一列。關閉方式涵蓋「稍後再說」、Esc、✕。
test('編輯造成不足時關閉彈窗後焦點移到相鄰列的編輯', async () => {
  test.setTimeout(300_000);
  const closers = ['稍後再說', 'Esc', '✕'] as const;
  const cases = [
    { edited: '鍋貼', focused: '飯糰', where: '中間列（原位置的下一列）' },
    { edited: '飯糰', focused: '鍋貼', where: '最後一列（沒有下一列時取上一列）' },
  ] as const;

  for (const { edited, focused, where } of cases) {
    for (const closer of closers) {
      const caseName = `取消${where}「${edited}」的午餐勾選，以「${closer}」關閉彈窗`;
      // Given 午餐剛好 3 個餐點，依序為「蛋餅」「鍋貼」「飯糰」，「鍋貼」與「飯糰」也勾晚餐，我正在看午餐
      const launched = await launchWithMeals({
        meals: [
          { name: '蛋餅', periods: ['午餐'] },
          { name: '鍋貼', periods: ['午餐', '晚餐'] },
          { name: '飯糰', periods: ['午餐', '晚餐'] },
        ],
        tab: '午餐',
      });
      let cleanupError: unknown;
      try {
        const { page } = launched;
        expect(await rowNames(page), caseName).toEqual(['蛋餅', '鍋貼', '飯糰']);
        expect(await badgeCount(page, '午餐'), caseName).toBe(3);

        // When 我取消該列的午餐勾選並儲存
        const dialog = await openEdit(page, edited);
        await periodBox(dialog, '午餐').uncheck();
        await expectEnabledWithoutReason(dialog);
        await saveButton(dialog).click();
        await expect(dialog, caseName).toBeHidden();

        // 目前時段變成 2 個，立即跳出「午餐還不能轉盤」彈窗；該列已離開午餐清單
        const popup = popupOf(page, '午餐');
        await expect(popup, `${caseName}：儲存後應立即跳窗`).toBeVisible();
        await expect(rowsOf(page).getByText(edited, { exact: true }), caseName).toHaveCount(0);
        await expect(editButtonOf(page, edited), `${caseName}：「編輯 ${edited}」已不在午餐清單`).toHaveCount(0);

        // 關閉彈窗
        if (closer === '稍後再說') await popup.getByRole('button', { name: '稍後再說', exact: true }).click();
        else if (closer === 'Esc') await page.keyboard.press('Escape');
        else await popup.getByRole('button', { name: '關閉', exact: true }).click();
        await expect(popup, `${caseName}：彈窗應關閉`).toBeHidden();

        // Then 焦點在相鄰列的「編輯」
        await expect(editButtonOf(page, focused), `${caseName}：焦點應在「編輯 ${focused}」`).toBeFocused();
      } finally {
        cleanupError = await closeApp(launched);
      }
      if (cleanupError) throw cleanupError;
    }
  }
});
