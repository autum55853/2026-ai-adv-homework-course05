// QA 驗收測試：Issue #12 AC-1、AC-2、AC-3、AC-4、AC-5、AC-6、AC-8、AC-9、AC-15、AC-17、AC-19
// （AC-7 為單元測試，見 tests/acceptance/unit/meal-name.test.ts；AC-10 至 AC-14、AC-18 見 persistence.spec.ts）
// 依據：Issue #12「規則或規格」「錯誤與邊界情境」「驗收條件」「驗收測試」；
//       設計稿 docs/design/exports/13、14、15、16、35、47、02 與 docs/design/README.md §3.1、§4.6、§4.10、§8.3、§8.9。
//
// 假設（Issue 未明確定義，採最保守寫法；見 QA 回報的「契約缺口」）：
//  - 啟動方式：經 support/hunger-app.ts 的 launchApp(plan)（契約 §9），每個測試使用全新的暫存 userData 目錄，
//    空餐點庫＝完成引導的設定檔＋`{ "version": 1, "meals": [] }` 種子（§9.3）。時段分頁沿用 #11 的假設：`getByRole('tab')`、以可見文字區分。
//  - 本檔驗收的就是「經畫面新增」，所以餐點一律經由畫面新增，不用種子取代受測行為（契約 §9.6）。
//  - 「新增餐點」入口＝名稱為「新增餐點」的 button；對話框＝名稱為「新增餐點」的 dialog（標題文字當作它的名稱）。
//  - 名稱欄＝名稱含「餐點名稱」的 textbox；四個時段＝對話框內名稱為「早餐／午餐／晚餐／宵夜」的 checkbox；
//    「取消」「＋ 新增」為對話框內的 button（✕ 的名稱未定義，見 persistence.spec.ts 的假設）。
//  - 字數＝對話框內只含「n／8」的文字（全形斜線 U+FF0F）；紅字＝computed color 為 #B91C1C。
//  - 欄位錯誤（followups Q-14，契約 §7.1.4、§7.7）：名稱欄或時段群組（role="group"、名稱「適用時段」）設 aria-invalid="true"，
//    與紅框／紅字並存；名稱空白不算欄位錯誤，名稱欄不設 aria-invalid="true"。
//  - 時段分頁計數徽章＝分頁內 data-testid="period-badge" 的元素，文字只有數字（契約 §7.2、§7.14）。
//  - 按鈕旁原因＝「新增」按鈕的 aria-describedby 所指元素的文字（Issue §4.10）；欄位錯誤＝對話框內的可見文字。
//  - 清單列＝role 為 listitem 的元素；列上的時段標籤＝列內只含「早餐／午餐／晚餐／宵夜」的文字元素。
//  - 清單面板標題「〇〇的餐點」、副標「N 個・依新增時間排序」沿用 #11 的文案。
//  - 視窗外框尺寸（AC-19）以 BrowserWindow.setBounds（並補 setSize）設定，先離開最大化／最小化／全螢幕並輪詢到外框確實變成 480×600
//    （官方文件：setBounds／setSize 指含框架的視窗外框，setContentSize 才是內容區）。
import * as fs from 'node:fs';
import * as path from 'node:path';
import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { LABELS, closeApp, launchApp, selectTab } from './support/hunger-app';
import type { Label } from './support/hunger-app';

// Issue／設計稿 §3.1 規定的顏色，換算成瀏覽器 computed style 的格式
const ERROR_FG = 'rgb(185, 28, 28)'; // color-error #B91C1C
const MUTED_FG = 'rgb(87, 83, 78)'; // color-text-muted #57534E

// Issue 的停用原因文字（§8.9 優先序；「餐點已存在」為本 Issue 的暫定值）
const REASONS = ['名稱不可空白', '名稱最多 8 個字', '名稱太長', '餐點已存在', '至少勾選一個時段'] as const;

const ACUTE = '́'; // 組合重音符號

function tabOf(page: Page, label: Label): Locator {
  return page.getByRole('tab').filter({ hasText: label });
}

function triggerOf(page: Page): Locator {
  return page.getByRole('button', { name: '新增餐點', exact: true });
}

function dialogOf(page: Page): Locator {
  return page.getByRole('dialog', { name: '新增餐點' });
}

function nameInput(dialog: Locator): Locator {
  return dialog.getByRole('textbox', { name: '餐點名稱' });
}

// 時段群組（契約 §7.7：role="group"、名稱「適用時段」）
function periodGroup(dialog: Locator): Locator {
  return dialog.getByRole('group', { name: '適用時段', exact: true });
}

// aria-invalid 是否為 "true"（沒有錯誤時不設或設 "false"，契約 §7.1.4）
async function isInvalid(locator: Locator): Promise<boolean> {
  return (await locator.getAttribute('aria-invalid')) === 'true';
}

function periodBox(dialog: Locator, label: Label): Locator {
  // 「修改既有餐點」狀態（#18）下，這次新加的時段旁會出現「新加」標籤，標籤在 label 內所以會被算進無障礙名稱（同 add-duplicate.spec.ts 的 periodBox）
  return dialog.getByRole('checkbox', { name: new RegExp(`^${label}(\\s*新加)?$`) });
}

function addButton(dialog: Locator): Locator {
  // 畫面文字「＋ 新增」：圖示不算名稱，但容許名稱帶有「＋」符號
  return dialog.getByRole('button', { name: /^[＋+]?\s*新增$/ });
}

function cancelButton(dialog: Locator): Locator {
  return dialog.getByRole('button', { name: '取消', exact: true });
}

// 在目前正在看的時段開啟新增表單
async function openDialog(page: Page): Promise<Locator> {
  await triggerOf(page).click();
  const dialog = dialogOf(page);
  await expect(dialog).toBeVisible();
  return dialog;
}

// 把四個時段勾成指定的組合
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

// 以畫面操作新增一個餐點：切到 tab 時段、開表單、輸入名稱、勾成指定的時段、按「新增」
async function addMealViaUi(page: Page, tab: Label, name: string, periods: readonly Label[]): Promise<void> {
  await selectTab(page, tab);
  const dialog = await openDialog(page);
  await nameInput(dialog).fill(name);
  await setPeriods(dialog, periods);
  await expect(addButton(dialog)).toBeEnabled();
  await addButton(dialog).click();
  await expect(dialog).toBeHidden();
}

// 「新增」按鈕旁的原因：aria-describedby 所指元素的文字；沒有指向任何元素時回傳 null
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

// 停用：帶 disabled 屬性（Issue §4.10；不接受只靠 aria-disabled）
async function expectDisabledWithReason(dialog: Locator, reason: (typeof REASONS)[number]): Promise<void> {
  const button = addButton(dialog);
  await expect(button).toBeDisabled();
  await expect(button).toHaveJSProperty('disabled', true);
  await expect.poll(() => reasonOf(button), { message: `按鈕旁原因應為「${reason}」` }).toBe(reason);
  // 按鈕旁只顯示一個原因：其他原因文字不會出現在「按鈕旁」（欄位錯誤的文字另行檢查）
  await expect(dialog.getByText(reason, { exact: true }).first()).toBeVisible();
}

async function expectEnabledWithoutReason(dialog: Locator): Promise<void> {
  const button = addButton(dialog);
  await expect(button).toBeEnabled();
  await expect(button).toHaveJSProperty('disabled', false);
  for (const reason of REASONS) {
    await expect(dialog.getByText(reason, { exact: true }), `可新增時不應出現「${reason}」`).toHaveCount(0);
  }
}

// 字數「n／8」（全形斜線）
function countText(dialog: Locator, text: string): Locator {
  return dialog.getByText(text, { exact: true });
}

async function colorOf(locator: Locator): Promise<string> {
  return locator.evaluate((el) => getComputedStyle(el).color);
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

// 時段分頁上的計數徽章（契約 §7.2：分頁內 data-testid="period-badge" 的元素，文字只有數字）
async function badgeCount(page: Page, label: Label): Promise<number | null> {
  const badge = tabOf(page, label).getByTestId('period-badge');
  if ((await badge.count()) === 0) return null;
  const text = ((await badge.first().textContent()) ?? '').trim();
  return /^\d+$/.test(text) ? Number(text) : null;
}

async function badgeCounts(page: Page): Promise<Record<Label, number | null>> {
  return {
    早餐: await badgeCount(page, '早餐'),
    午餐: await badgeCount(page, '午餐'),
    晚餐: await badgeCount(page, '晚餐'),
    宵夜: await badgeCount(page, '宵夜'),
  };
}

function rowsOf(page: Page): Locator {
  return page.getByRole('listitem');
}

// 目前時段清單由上往下的餐點列文字
async function rowTexts(page: Page): Promise<string[]> {
  return rowsOf(page).evaluateAll((rows) => rows.map((row) => (row.textContent ?? '').trim()));
}

// 一列上顯示的時段標籤集合（只含時段文字的元素）
async function expectRowTags(row: Locator, tags: readonly Label[]): Promise<void> {
  for (const label of LABELS) {
    await expect(row.getByText(label, { exact: true }), `列上「${label}」標籤`).toHaveCount(tags.includes(label) ? 1 : 0);
  }
}

// 讀取資料檔（Issue 規定固定檔名 hunger-meals.json，位於 userData 根目錄）；不存在時回傳 null
function readMealsFile(userDataDir: string): string | null {
  const file = path.join(userDataDir, 'hunger-meals.json');
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
}

// 蒐集 JSON 內所有字串值（不假設 JSON 結構）
function collectStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) for (const item of value) collectStrings(item, out);
  else if (value !== null && typeof value === 'object') for (const item of Object.values(value)) collectStrings(item, out);
  return out;
}

async function expectToBeCentered(dialog: Locator): Promise<void> {
  const geometry = await dialog.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height, innerWidth: window.innerWidth, innerHeight: window.innerHeight };
  });
  expect(Math.abs(geometry.x + geometry.width / 2 - geometry.innerWidth / 2), '水平置中').toBeLessThanOrEqual(2);
  expect(Math.abs(geometry.y + geometry.height / 2 - geometry.innerHeight / 2), '垂直置中').toBeLessThanOrEqual(2);
}

test('新增表單預勾目前時段且焦點在名稱欄', async () => {
  const launched = await launchApp({ meals: [] });
  let cleanupError: unknown;
  try {
    const { page } = launched;

    // --- 在午餐開啟：表單出現、焦點在名稱欄、午餐預勾（AC-1） ---
    await selectTab(page, '午餐');
    const trigger = triggerOf(page);
    await expect(dialogOf(page)).toHaveCount(0);
    const dialog = await openDialog(page);
    await expect(dialog.getByText('新增餐點', { exact: true })).toBeVisible(); // 標題
    await expect(nameInput(dialog)).toBeVisible();
    await expect(nameInput(dialog)).toBeFocused();
    await expect(nameInput(dialog)).toHaveValue('');
    expect(await checkedPeriods(dialog)).toEqual(['午餐']);
    // 表單呈現（設計稿 13）：說明文字、字數 0／8、四個 44px 高的時段選項、「取消」與主按鈕
    await expect(dialog.getByText('最多 8 個字（含空格與符號；組合的表情符號算 1 個字）', { exact: true })).toBeVisible();
    await expect(countText(dialog, '0／8')).toBeVisible();
    await expect(dialog.getByText('適用時段（至少勾選一個）', { exact: false })).toBeVisible();
    await expect(nameInput(dialog)).toHaveAttribute('placeholder', '例如：牛肉麵');
    await expect(cancelButton(dialog)).toBeVisible();
    await expect(addButton(dialog)).toBeVisible();
    await expectToBeCentered(dialog);

    // --- 可再勾選或取消其他時段 ---
    await periodBox(dialog, '早餐').check();
    await periodBox(dialog, '午餐').uncheck();
    expect(await checkedPeriods(dialog)).toEqual(['早餐']);
    await periodBox(dialog, '晚餐').check();
    await periodBox(dialog, '宵夜').check();
    expect(await checkedPeriods(dialog)).toEqual(['早餐', '晚餐', '宵夜']);

    // --- 對話框開啟期間焦點限制在框內（Issue §4.10）：往前、往後各按 12 次 Tab ---
    for (const key of ['Tab', 'Shift+Tab']) {
      for (let i = 0; i < 12; i += 1) {
        await page.keyboard.press(key);
        const inside = await dialog.evaluate((el) => el.contains(document.activeElement));
        expect(inside, `按 ${key} 第 ${i + 1} 次後焦點離開對話框`).toBe(true);
      }
    }

    // --- Esc 等同取消，關閉後焦點回到觸發的按鈕 ---
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();

    // --- 預勾「目前正在看的時段」：四個時段各開一次，都只預勾該時段（PRD Q17） ---
    for (const label of LABELS) {
      await selectTab(page, label);
      const again = await openDialog(page);
      expect(await checkedPeriods(again), `在「${label}」開啟`).toEqual([label]);
      await expect(nameInput(again)).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(again).toBeHidden();
    }
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('新增勾選兩個時段的餐點後兩個時段都出現且計數加一', async () => {
  const launched = await launchApp({ meals: [] });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    await selectTab(page, '午餐');
    const before = await badgeCounts(page);
    expect(before).toEqual({ 早餐: 0, 午餐: 0, 晚餐: 0, 宵夜: 0 });

    // --- AC-2：輸入「牛肉麵」、午餐（預勾）加勾晚餐、按下新增 ---
    const dialog = await openDialog(page);
    await nameInput(dialog).fill('牛肉麵');
    await periodBox(dialog, '晚餐').check();
    expect(await checkedPeriods(dialog)).toEqual(['午餐', '晚餐']);
    await expectEnabledWithoutReason(dialog);
    await addButton(dialog).click();
    await expect(dialog).toBeHidden();
    // 關閉後焦點回到觸發的按鈕（成功新增也一樣）
    await expect(triggerOf(page)).toBeFocused();

    // --- 午餐清單：出現「牛肉麵」，列上有午餐、晚餐兩個標籤；副標 1 個 ---
    await expect(page.getByText('午餐的餐點', { exact: true })).toBeVisible();
    await expect(rowsOf(page)).toHaveCount(1);
    await expect(rowsOf(page).first().getByText('牛肉麵', { exact: true })).toBeVisible();
    await expectRowTags(rowsOf(page).first(), ['午餐', '晚餐']);
    await expect(page.getByText('1 個・依新增時間排序', { exact: true })).toBeVisible();

    // --- 晚餐清單：同樣出現，標籤相同 ---
    await selectTab(page, '晚餐');
    await expect(rowsOf(page)).toHaveCount(1);
    await expect(rowsOf(page).first().getByText('牛肉麵', { exact: true })).toBeVisible();
    await expectRowTags(rowsOf(page).first(), ['午餐', '晚餐']);
    await expect(page.getByText('1 個・依新增時間排序', { exact: true })).toBeVisible();

    // --- 早餐、宵夜清單：不出現，計數不變 ---
    for (const label of ['早餐', '宵夜'] as const) {
      await selectTab(page, label);
      await expect(rowsOf(page), `${label}清單`).toHaveCount(0);
      await expect(rowsOf(page).getByText('牛肉麵', { exact: true }), `${label}清單`).toHaveCount(0);
      await expect(page.getByText('0 個・依新增時間排序', { exact: true })).toBeVisible();
    }

    // --- 四個分頁計數：午餐、晚餐各加 1，早餐與宵夜不變 ---
    expect(await badgeCounts(page)).toEqual({ 早餐: 0, 午餐: 1, 晚餐: 1, 宵夜: 0 });
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('名稱空白時新增停用並顯示名稱不可空白', async () => {
  const launched = await launchApp({ meals: [] });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    await selectTab(page, '午餐');
    const dialog = await openDialog(page);
    const button = addButton(dialog);

    // --- AC-3：預設（空字串）：按鈕停用、帶 disabled 屬性，旁邊顯示「名稱不可空白」 ---
    await expectDisabledWithReason(dialog, '名稱不可空白');
    await expect(countText(dialog, '0／8')).toBeVisible();
    // 欄位不顯示紅字：「名稱不可空白」只出現一次（按鈕旁），名稱欄框線與字數不是錯誤色
    await expect(dialog.getByText('名稱不可空白', { exact: true })).toHaveCount(1);
    expect(await colorOf(countText(dialog, '0／8'))).not.toBe(ERROR_FG);
    const borderColor = await nameInput(dialog).evaluate((el) => getComputedStyle(el).borderTopColor);
    expect(borderColor).not.toBe(ERROR_FG);
    // 名稱空白不是欄位錯誤（契約 §7.7）：名稱欄不設 aria-invalid="true"
    expect(await isInvalid(nameInput(dialog)), '名稱空白時名稱欄不應 aria-invalid="true"').toBe(false);
    // 原因文字：靠右、位在按鈕列上方、顏色 #57534E（設計稿 13）
    const reasonEl = dialog.getByText('名稱不可空白', { exact: true });
    expect(await colorOf(reasonEl)).toBe(MUTED_FG);
    const reasonBox = await reasonEl.boundingBox();
    const buttonBox = await button.boundingBox();
    expect(reasonBox).not.toBeNull();
    expect(buttonBox).not.toBeNull();
    expect(reasonBox!.y + reasonBox!.height).toBeLessThanOrEqual(buttonBox!.y + 1);
    expect(Math.abs(reasonBox!.x + reasonBox!.width - (buttonBox!.x + buttonBox!.width))).toBeLessThanOrEqual(8);

    // Enter 在按鈕不能按時不會送出
    await nameInput(dialog).focus();
    await page.keyboard.press('Enter');
    await expect(dialog).toBeVisible();

    // --- 只有空格（半形、全形、Tab）：同樣停用，字數為 0（前後空白不算） ---
    for (const blank of ['   ', '　　', ' \t ']) {
      await nameInput(dialog).fill(blank);
      await expectDisabledWithReason(dialog, '名稱不可空白');
      await expect(countText(dialog, '0／8'), JSON.stringify(blank)).toBeVisible();
      await expect(dialog.getByText('名稱不可空白', { exact: true })).toHaveCount(1);
      await page.keyboard.press('Enter');
      await expect(dialog).toBeVisible();
    }

    // --- 輸入有效名稱後可新增；清空後又回到停用 ---
    await nameInput(dialog).fill('牛肉麵');
    await expectEnabledWithoutReason(dialog);
    await nameInput(dialog).fill('');
    await expectDisabledWithReason(dialog, '名稱不可空白');

    // --- 多個原因同時成立（名稱空白且未勾時段）：按鈕旁只顯示「名稱不可空白」（優先序 1） ---
    await periodBox(dialog, '午餐').uncheck();
    expect(await checkedPeriods(dialog)).toEqual([]);
    await expectDisabledWithReason(dialog, '名稱不可空白');
    expect(await reasonOf(button)).toBe('名稱不可空白');
    // 欄位錯誤仍會顯示「至少勾選一個時段」，但它不是按鈕旁的原因
    await expect(dialog.getByText('至少勾選一個時段', { exact: true })).toHaveCount(1);
    await expect(periodGroup(dialog)).toHaveAttribute('aria-invalid', 'true');
    expect(await isInvalid(nameInput(dialog)), '名稱空白不是欄位錯誤，名稱欄不應 aria-invalid="true"').toBe(false);

    // 沒有送出任何東西：清單仍是空的
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(rowsOf(page)).toHaveCount(0);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('前後空白的名稱儲存為去空白後的名稱', async () => {
  const launched = await launchApp({ meals: [] });
  let cleanupError: unknown;
  try {
    const { page, userDataDir } = launched;
    await selectTab(page, '午餐');
    const dialog = await openDialog(page);

    // --- AC-4：輸入「 牛肉麵 」（前後有空格）：字數顯示 3（前後空白不算） ---
    await nameInput(dialog).fill(' 牛肉麵 ');
    await expect(countText(dialog, '3／8')).toBeVisible();
    await expectEnabledWithoutReason(dialog);

    // 按 Enter 送出（Issue：Enter 在按鈕可按時送出）
    await nameInput(dialog).press('Enter');
    await expect(dialog).toBeHidden();

    // --- 顯示的名稱沒有前後空白（getByText 會自動修剪空白，所以直接讀 textContent） ---
    await expect(rowsOf(page)).toHaveCount(1);
    const shown = await rowsOf(page)
      .first()
      .getByText('牛肉麵', { exact: true })
      .evaluate((el) => el.textContent);
    expect(shown).toBe('牛肉麵');

    // --- 儲存的名稱也沒有前後空白：資料檔內所有字串值中，有一個正好是「牛肉麵」，沒有任何一個只差前後空白 ---
    await expect.poll(() => readMealsFile(userDataDir), { message: '資料檔 hunger-meals.json 應已寫入' }).not.toBeNull();
    const strings = collectStrings(JSON.parse(readMealsFile(userDataDir) ?? 'null'));
    expect(strings).toContain('牛肉麵');
    expect(strings.filter((s) => s !== '牛肉麵' && s.trim() === '牛肉麵')).toEqual([]);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('未勾任何時段時新增停用並顯示至少勾選一個時段', async () => {
  const launched = await launchApp({ meals: [] });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    await selectTab(page, '午餐');
    const dialog = await openDialog(page);
    await nameInput(dialog).fill('牛肉麵');
    await expectEnabledWithoutReason(dialog);
    expect(await hasErrorBorderAroundPeriods(dialog), '勾了時段時不應有紅框').toBe(false);
    expect(await isInvalid(periodGroup(dialog)), '勾了時段時時段群組不應 aria-invalid="true"').toBe(false);

    // --- AC-5：取消所有時段的勾選 ---
    await periodBox(dialog, '午餐').uncheck();
    expect(await checkedPeriods(dialog)).toEqual([]);
    await expectDisabledWithReason(dialog, '至少勾選一個時段');
    // 欄位與按鈕旁都有「至少勾選一個時段」，時段區以紅框標出
    await expect(dialog.getByText('至少勾選一個時段', { exact: true })).toHaveCount(2);
    expect(await hasErrorBorderAroundPeriods(dialog), '未勾任何時段時時段區應有紅框').toBe(true);
    await expect(periodGroup(dialog), '未勾任何時段時時段群組應 aria-invalid="true"').toHaveAttribute('aria-invalid', 'true');
    await nameInput(dialog).press('Enter');
    await expect(dialog).toBeVisible(); // 不能送出

    // 勾回任何一個時段即可新增，錯誤標示消失
    await periodBox(dialog, '宵夜').check();
    await expectEnabledWithoutReason(dialog);
    expect(await hasErrorBorderAroundPeriods(dialog)).toBe(false);
    expect(await isInvalid(periodGroup(dialog)), '勾回時段後時段群組不應 aria-invalid="true"').toBe(false);

    // 取消後沒有新增任何餐點
    await cancelButton(dialog).click();
    await expect(dialog).toBeHidden();
    await expect(rowsOf(page)).toHaveCount(0);
    expect(await badgeCounts(page)).toEqual({ 早餐: 0, 午餐: 0, 晚餐: 0, 宵夜: 0 });
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('九字停用八字可新增', async () => {
  const launched = await launchApp({ meals: [] });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    await selectTab(page, '午餐');
    const dialog = await openDialog(page);
    const input = nameInput(dialog);

    // --- AC-6：「招牌紅燒半筋半肉麵」（9 字）：輸入框不限制長度，字數 9／8 紅字，按鈕停用 ---
    await input.fill('招牌紅燒半筋半肉麵');
    await expect(input).toHaveValue('招牌紅燒半筋半肉麵'); // 可打超過 8 字
    const count = countText(dialog, '9／8');
    await expect(count).toBeVisible();
    expect(await colorOf(count)).toBe(ERROR_FG);
    const fieldError = dialog.getByText('名稱最多 8 個字（目前 9 個字）', { exact: true });
    await expect(fieldError).toBeVisible();
    expect(await colorOf(fieldError)).toBe(ERROR_FG);
    await expect(input, '9 個字有欄位錯誤，名稱欄應 aria-invalid="true"').toHaveAttribute('aria-invalid', 'true');
    await expectDisabledWithReason(dialog, '名稱最多 8 個字');
    // 按鈕旁原因與欄位錯誤是兩個不同的文字
    await expect(dialog.getByText('名稱最多 8 個字', { exact: true })).toHaveCount(1);
    await input.press('Enter');
    await expect(dialog).toBeVisible();

    // --- 改成「紅燒半筋半肉牛麵」（8 字）：按鈕可按，字數 8／8 不是紅字，欄位錯誤消失 ---
    await input.fill('紅燒半筋半肉牛麵');
    const count8 = countText(dialog, '8／8');
    await expect(count8).toBeVisible();
    expect(await colorOf(count8)).not.toBe(ERROR_FG);
    await expect(dialog.getByText(/名稱最多 8 個字（目前/)).toHaveCount(0);
    expect(await isInvalid(input), '8 個字沒有欄位錯誤，名稱欄不應 aria-invalid="true"').toBe(false);
    await expectEnabledWithoutReason(dialog);

    // --- 錯誤與邊界情境：組合 emoji 以 grapheme 計算（AC-7 在畫面上的呈現） ---
    // 「家庭餐👨‍👩‍👧」＝4 個字
    await input.fill('家庭餐\u{1F468}‍\u{1F469}‍\u{1F467}');
    await expect(countText(dialog, '4／8')).toBeVisible();
    await expectEnabledWithoutReason(dialog);
    // 7 個中文字＋👍🏽＝8 個字
    await input.fill('紅燒半筋半肉牛\u{1F44D}\u{1F3FD}');
    await expect(countText(dialog, '8／8')).toBeVisible();
    await expectEnabledWithoutReason(dialog);
    // 8 個中文字＋👍🏽＝9 個字 → 停用
    await input.fill('紅燒半筋半肉牛麵\u{1F44D}\u{1F3FD}');
    await expect(countText(dialog, '9／8')).toBeVisible();
    await expectDisabledWithReason(dialog, '名稱最多 8 個字');

    // 剛好 8 字的名稱可以真的新增並出現在清單
    await input.fill('紅燒半筋半肉牛麵');
    await addButton(dialog).click();
    await expect(dialog).toBeHidden();
    await expect(rowsOf(page)).toHaveCount(1);
    await expect(rowsOf(page).first().getByText('紅燒半筋半肉牛麵', { exact: true })).toBeVisible();
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('共用餐點只出現在勾選的時段', async () => {
  const launched = await launchApp({ meals: [] });
  let cleanupError: unknown;
  try {
    const { page } = launched;

    // 依序建立（建立順序＝清單順序）：滷肉飯（午、晚）、蛋餅（早）、牛排（晚）、鹹酥雞（宵）、水餃（四個時段）
    await addMealViaUi(page, '午餐', '滷肉飯', ['午餐', '晚餐']);
    await addMealViaUi(page, '早餐', '蛋餅', ['早餐']);
    await addMealViaUi(page, '晚餐', '牛排', ['晚餐']);
    await addMealViaUi(page, '宵夜', '鹹酥雞', ['宵夜']);
    await addMealViaUi(page, '早餐', '水餃', ['早餐', '午餐', '晚餐', '宵夜']);

    // --- AC-8：依序切到午餐、晚餐、早餐、宵夜，各時段只列出勾選該時段的餐點，每列顯示完整的時段標籤 ---
    const expected: Record<Label, { name: string; tags: Label[] }[]> = {
      午餐: [
        { name: '滷肉飯', tags: ['午餐', '晚餐'] },
        { name: '水餃', tags: ['早餐', '午餐', '晚餐', '宵夜'] },
      ],
      晚餐: [
        { name: '滷肉飯', tags: ['午餐', '晚餐'] },
        { name: '牛排', tags: ['晚餐'] },
        { name: '水餃', tags: ['早餐', '午餐', '晚餐', '宵夜'] },
      ],
      早餐: [
        { name: '蛋餅', tags: ['早餐'] },
        { name: '水餃', tags: ['早餐', '午餐', '晚餐', '宵夜'] },
      ],
      宵夜: [
        { name: '鹹酥雞', tags: ['宵夜'] },
        { name: '水餃', tags: ['早餐', '午餐', '晚餐', '宵夜'] },
      ],
    };
    for (const label of ['午餐', '晚餐', '早餐', '宵夜'] as const) {
      await selectTab(page, label);
      const meals = expected[label];
      const rows = rowsOf(page);
      await expect(rows, `${label}清單的列數`).toHaveCount(meals.length);
      for (const [index, meal] of meals.entries()) {
        const row = rows.nth(index);
        await expect(row.getByText(meal.name, { exact: true }), `${label}第 ${index + 1} 列`).toBeVisible();
        await expectRowTags(row, meal.tags);
      }
      await expect(page.getByText(`${meals.length} 個・依新增時間排序`, { exact: true })).toBeVisible();
      // 沒有勾選該時段的餐點不會出現
      for (const other of ['滷肉飯', '蛋餅', '牛排', '鹹酥雞', '水餃']) {
        const listed = meals.some((meal) => meal.name === other);
        await expect(rows.getByText(other, { exact: true }), `${label}清單的「${other}」`).toHaveCount(listed ? 1 : 0);
      }
    }

    // 四個分頁的計數：早餐 2（蛋餅、水餃）、午餐 2、晚餐 3、宵夜 2
    expect(await badgeCounts(page)).toEqual({ 早餐: 2, 午餐: 2, 晚餐: 3, 宵夜: 2 });
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('清單依建立時間先後排列', async () => {
  const launched = await launchApp({ meals: [] });
  let cleanupError: unknown;
  try {
    const { page } = launched;

    // --- AC-9：依序新增「蛋餅」「飯糰」「三明治」，三個都勾早餐 ---
    // 名稱刻意不是依筆畫或編碼排序（以編碼排序會是：三明治、蛋餅、飯糰）。
    for (const name of ['蛋餅', '飯糰', '三明治']) {
      await addMealViaUi(page, '早餐', name, ['早餐']);
    }

    await selectTab(page, '早餐');
    const rows = rowsOf(page);
    await expect(rows).toHaveCount(3);
    const expected = ['蛋餅', '飯糰', '三明治'];
    for (const [index, name] of expected.entries()) {
      await expect(rows.nth(index), `早餐第 ${index + 1} 列`).toContainText(name);
    }
    // 由上往下的實際順序（以畫面位置判斷，不只看 DOM 順序）
    const tops: number[] = [];
    for (const name of expected) {
      const box = await rowsOf(page).getByText(name, { exact: true }).boundingBox();
      expect(box, name).not.toBeNull();
      tops.push(box!.y);
    }
    expect(tops[0]).toBeLessThan(tops[1]);
    expect(tops[1]).toBeLessThan(tops[2]);
    await expect(page.getByText('3 個・依新增時間排序', { exact: true })).toBeVisible();

    // --- 之後再新增的餐點排在最後；先建立的餐點不會因為新增其他時段的餐點而移動 ---
    await addMealViaUi(page, '午餐', '便當', ['午餐', '早餐']);
    await selectTab(page, '早餐');
    expect((await rowTexts(page)).map((text) => text.replace(/(早餐|午餐|晚餐|宵夜)/g, ''))).toEqual([
      '蛋餅',
      '飯糰',
      '三明治',
      '便當',
    ]);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('UTF-16 長度超過 64 時新增停用並顯示名稱太長', async () => {
  const launched = await launchApp({ meals: [] });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    await selectTab(page, '午餐');
    const dialog = await openDialog(page);
    const input = nameInput(dialog);

    // --- AC-15：1 個英文字母後接 64 個組合重音符號（畫面上 1 個字、UTF-16 長度 65） ---
    await input.fill(`a${ACUTE.repeat(64)}`);
    const count = countText(dialog, '1／8');
    await expect(count).toBeVisible();
    expect(await colorOf(count), '字數照常顯示、不變紅').not.toBe(ERROR_FG);
    await expectDisabledWithReason(dialog, '名稱太長');
    // 名稱太長不顯示欄位錯誤（沒有紅字提示，「名稱太長」只出現在按鈕旁）
    await expect(dialog.getByText('名稱太長', { exact: true })).toHaveCount(1);
    await expect(dialog.getByText(/名稱最多 8 個字/)).toHaveCount(0);
    await input.press('Enter');
    await expect(dialog).toBeVisible();

    // --- 改成只接 63 個（UTF-16 長度 64）：可新增 ---
    await input.fill(`a${ACUTE.repeat(63)}`);
    await expect(countText(dialog, '1／8')).toBeVisible();
    await expectEnabledWithoutReason(dialog);

    // --- 前後空白不算在 64 內：63 個重音符號加前後空格仍可新增；65 加空格仍然太長 ---
    await input.fill(` a${ACUTE.repeat(63)} `);
    await expectEnabledWithoutReason(dialog);
    await input.fill(` a${ACUTE.repeat(64)} `);
    await expectDisabledWithReason(dialog, '名稱太長');

    // --- 同時超過 8 個字且 UTF-16 長度超過 64：按鈕旁顯示「名稱最多 8 個字」（優先序較前） ---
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

    // --- 剛好 64 的名稱可以真的新增，並以原字串顯示（沒有被截斷） ---
    await periodBox(dialog, '午餐').check();
    await input.fill(`a${ACUTE.repeat(63)}`);
    await addButton(dialog).click();
    await expect(dialog).toBeHidden();
    await expect(rowsOf(page)).toHaveCount(1);
    const shown = await rowsOf(page).first().evaluate((row) => row.textContent ?? '');
    expect(shown).toContain(`a${ACUTE.repeat(63)}`);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('全形英文與全形數字符號視為同名，進入修改既有餐點而不建立第二筆', async () => {
  const launched = await launchApp({ meals: [] });
  let cleanupError: unknown;
  try {
    const { page } = launched;

    // 餐點庫已有「Subway」「7-11」「1」（午餐）
    await addMealViaUi(page, '午餐', 'Subway', ['午餐']);
    await addMealViaUi(page, '午餐', '7-11', ['午餐']);
    await addMealViaUi(page, '午餐', '1', ['午餐']);
    await expect(rowsOf(page)).toHaveCount(3);

    await selectTab(page, '午餐');
    const dialog = await openDialog(page);
    // 同一個對話框在兩種狀態間切換（標題「新增餐點」⇄「修改既有餐點」）：名稱欄用不綁標題的定位（兩種狀態都找得到同一個欄位），
    // 進入「修改既有餐點」之後的斷言一律改用 modifyDialog，不能再用綁「新增餐點」標題的 dialog
    const modifyDialog = page.getByRole('dialog', { name: '修改既有餐點' });
    const input = nameInput(page.getByRole('dialog', { name: /^(新增餐點|修改既有餐點)$/ }));
    const saveButton = modifyDialog.getByRole('button', { name: /^[✓✔]?\s*儲存時段$/ });

    // --- AC-17（契約 §1.1、§7.7）：全形、大小寫、前後空白的變化都被判定為同名：
    //     同一個對話框改名「修改既有餐點」、主按鈕換成「儲存時段」，不再是「新增」；
    //     餐點已在目前時段（午餐），沒有可儲存的變更，按鈕停用，Enter 也送不出去 ---
    const sameAsSubway = ['ＳＵＢＷＡＹ', 'ｓｕｂｗａｙ', 'subway', 'SUBWAY', ' subway ', '　Ｓｕｂｗａｙ　'];
    for (const name of sameAsSubway) {
      await input.fill(name);
      await expect(modifyDialog, `輸入 ${JSON.stringify(name)}`).toBeVisible();
      await expect(page.getByRole('dialog', { name: '新增餐點' })).toHaveCount(0);
      await expect(addButton(modifyDialog)).toHaveCount(0);
      await expect(saveButton).toBeDisabled();
      expect(await checkedPeriods(modifyDialog)).toEqual(['午餐']);
      await input.press('Enter');
      await expect(modifyDialog, `輸入 ${JSON.stringify(name)} 後按 Enter`).toBeVisible();
      await expect(rowsOf(page)).toHaveCount(3);
    }
    for (const name of ['７－１１', '７-１１', '7－11']) {
      await input.fill(name);
      await expect(modifyDialog, `輸入 ${JSON.stringify(name)}`).toBeVisible();
      await expect(addButton(modifyDialog)).toHaveCount(0);
      await expect(saveButton).toBeDisabled();
    }

    // --- 不在全形對映範圍：「①」與「1」不同名，回到「新增餐點」，可新增 ---
    await input.fill('①');
    await expect(page.getByRole('dialog', { name: '新增餐點' })).toBeVisible();
    await expect(modifyDialog).toHaveCount(0);
    await expectEnabledWithoutReason(dialog);

    // 取消後清單沒有變多
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(rowsOf(page)).toHaveCount(3);
    expect(await badgeCounts(page)).toEqual({ 早餐: 0, 午餐: 3, 晚餐: 0, 宵夜: 0 });

    // --- 同名比對對整個餐點庫有效，不分時段：在晚餐開表單輸入全形的 Subway 同樣進入修改既有餐點
    //     （午餐維持勾選、晚餐為這次要加的時段），取消後餐點庫沒有變 ---
    await selectTab(page, '晚餐');
    const dinnerDialog = await openDialog(page);
    await nameInput(dinnerDialog).fill('ＳＵＢＷＡＹ');
    await expect(modifyDialog).toBeVisible();
    expect(await checkedPeriods(modifyDialog)).toEqual(['午餐', '晚餐']);
    await expect(addButton(modifyDialog)).toHaveCount(0);
    await nameInput(modifyDialog).fill('７－１１');
    await expect(modifyDialog).toBeVisible();
    expect(await checkedPeriods(modifyDialog)).toEqual(['午餐', '晚餐']);
    await page.keyboard.press('Escape');
    await expect(modifyDialog).toBeHidden();
    await expect(dinnerDialog).toBeHidden();
    await expect(rowsOf(page)).toHaveCount(0);
    expect(await badgeCounts(page)).toEqual({ 早餐: 0, 午餐: 3, 晚餐: 0, 宵夜: 0 });

    // --- 「①」真的可以新增（它與「1」是兩筆不同的餐點） ---
    await addMealViaUi(page, '午餐', '①', ['午餐']);
    await expect(rowsOf(page)).toHaveCount(4);
    expect(await badgeCounts(page)).toEqual({ 早餐: 0, 午餐: 4, 晚餐: 0, 宵夜: 0 });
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

test('窄版新增表單完整顯示且無水平捲軸', async () => {
  const launched = await launchApp({ meals: [] });
  let cleanupError: unknown;
  try {
    const { app, page } = launched;
    await selectTab(page, '午餐');

    // --- 桌面寬度的基準：表單寬 600、標題 22px、四個時段一列、沒有水平捲軸 ---
    const dialog = await openDialog(page);
    const desktop = await dialog.evaluate((el) => ({ width: el.getBoundingClientRect().width, inner: window.innerWidth }));
    expect(desktop.inner).toBeGreaterThanOrEqual(1100);
    expect(Math.abs(desktop.width - 600)).toBeLessThanOrEqual(2);
    expect(await dialog.getByText('新增餐點', { exact: true }).evaluate((el) => getComputedStyle(el).fontSize)).toBe('22px');
    const wide = await periodCells(dialog);
    for (let i = 1; i < LABELS.length; i += 1) {
      expect(Math.abs(wide[LABELS[i]].y - wide[LABELS[0]].y), '桌面寬度時段選項同一列').toBeLessThanOrEqual(2);
      expect(wide[LABELS[i]].x, '桌面寬度時段選項由左至右').toBeGreaterThan(wide[LABELS[i - 1]].x);
    }
    expect(await horizontalOverflow(dialog)).toEqual([]);

    // --- AC-19：把視窗外框設為 480×600（BrowserWindow.setBounds／setSize 指含標題列與框線的外框） ---
    // 先無條件離開「最大化／最小化／全螢幕」狀態：Windows 對最大化或貼齊（Snap）的視窗，setSize 可能被忽略或被還原，
    // 只處理 isMaximized() 不夠（Amber 2026-12-30 在 Windows 實測 AC-19 需手動調整視窗才能繼續）。
    // Windows 的狀態切換是非同步的，所以先送出、輪詢（逾時 15 秒）到三種狀態都解除，才設定外框。
    // 貼齊（Snap）的視窗 isMaximized() 常為 false，狀態輪詢不能證明已脫離貼齊，所以設定前先記下外框（before），
    // 設定後再輪詢 getBounds 的寬高真的變成目標，才當作「已脫離貼齊且縮窗生效」的證據。
    const before = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getBounds());
    // 前提斷言：縮窗前外框寬度必須大於目標 480，否則「縮窗後等於 480」可能只是原本就是 480，測不到「真的改了」
    expect(before.width, '縮窗前外框應大於目標，否則測不到「改了」').toBeGreaterThan(480);
    await app.evaluate(({ BrowserWindow }) => {
      const win = BrowserWindow.getAllWindows()[0];
      win.setFullScreen(false);
      win.unmaximize();
      win.restore();
    });
    await expect
      .poll(
        () =>
          app.evaluate(({ BrowserWindow }) => {
            const win = BrowserWindow.getAllWindows()[0];
            return win.isMaximized() || win.isMinimized() || win.isFullScreen();
          }),
        { message: '設定外框前，視窗應已離開最大化、最小化與全螢幕狀態', timeout: 15_000 },
      )
      .toBe(false);
    // 目標外框 480×600：x／y 取主要螢幕可用範圍（workArea）左上角偏移 40，但夾在 workArea 內，
    // 讓視窗盡量完整落在 workArea 內；workArea 比 480×600 小時，x／y 夾到 workArea 原點
    const targetBounds = await app.evaluate(({ screen }) => {
      const area = screen.getPrimaryDisplay().workArea;
      const width = 480;
      const height = 600;
      return {
        x: Math.max(area.x, Math.min(area.x + 40, area.x + area.width - width)),
        y: Math.max(area.y, Math.min(area.y + 40, area.y + area.height - height)),
        width,
        height,
      };
    });
    // setBounds 明確指定 x／y／width／height，不依賴當下視窗位置；保留 setSize(480, 600) 對應 Issue 的做法
    const applyBounds = () =>
      app.evaluate(({ BrowserWindow }, t) => {
        const win = BrowserWindow.getAllWindows()[0];
        win.setBounds(t);
        win.setSize(t.width, t.height);
      }, targetBounds);
    await applyBounds();
    // 輪詢到外框寬高等於目標；輪詢中若仍不符，重送 setBounds（最多 5 次），超過 15 秒仍不符就由 message 說明改前外框與目標
    let resends = 0;
    await expect
      .poll(
        async () => {
          const bounds = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getBounds());
          if ((bounds.width !== targetBounds.width || bounds.height !== targetBounds.height) && resends < 5) {
            resends += 1;
            await applyBounds();
          }
          return [bounds.width, bounds.height];
        },
        {
          message: `視窗外框應在 15 秒內變成 ${targetBounds.width}×${targetBounds.height}（已脫離貼齊／最大化）；設定前外框 ${JSON.stringify(before)}，目標 ${JSON.stringify(targetBounds)}，最多重送 5 次 setBounds`,
          timeout: 15_000,
          intervals: [250, 500, 1000, 1000, 2000],
        },
      )
      .toEqual([targetBounds.width, targetBounds.height]);
    const size = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getSize());
    expect(size).toEqual([480, 600]);
    await expect.poll(() => page.evaluate(() => window.innerWidth), { message: '視窗縮小後 renderer 的寬度應小於 480' }).toBeLessThan(480);
    const innerWidth = await page.evaluate(() => window.innerWidth);
    const innerHeight = await page.evaluate(() => window.innerHeight);
    // 前後對照：縮窗後 renderer 內容寬度必須明顯小於縮窗前（桌面基準），證明視窗真的被縮小而非原本就是窄的
    expect(innerWidth, `縮窗後內容寬度 ${innerWidth} 應小於縮窗前 ${desktop.inner}`).toBeLessThan(desktop.inner);
    // 「視窗內容寬度」：有垂直捲軸時 documentElement.clientWidth 比 innerWidth 小，兩種算法都接受
    const clientWidth = await page.evaluate(() => document.documentElement.clientWidth);
    expect(innerWidth).toBeGreaterThan(400);
    expect(innerHeight).toBeLessThan(600);

    // 表單寬度不超出視窗：寬 = 視窗內容寬 − 32、置中、最大高 = 內容高 − 32
    await expect(dialog).toBeVisible();
    const narrow = await dialog.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom };
    });
    expect(
      Math.min(Math.abs(narrow.width - (innerWidth - 32)), Math.abs(narrow.width - (clientWidth - 32))),
      `對話框寬 ${narrow.width}，內容寬 ${innerWidth}（扣除捲軸 ${clientWidth}）`,
    ).toBeLessThanOrEqual(2);
    // 前後對照：縮窗後對話框要比桌面寬度（600）明顯窄，證明版面確實隨視窗縮小而重排
    expect(narrow.width, `縮窗後對話框寬 ${narrow.width} 應明顯小於桌面寬度 ${desktop.width}（至少窄 100）`).toBeLessThan(desktop.width - 100);
    expect(narrow.x).toBeGreaterThanOrEqual(0);
    expect(narrow.right).toBeLessThanOrEqual(innerWidth);
    expect(narrow.height).toBeLessThanOrEqual(innerHeight - 32 + 1);
    expect(narrow.bottom).toBeLessThanOrEqual(innerHeight);
    await expectToBeCentered(dialog);

    // 寬度 < 640：標題 20px
    expect(await dialog.getByText('新增餐點', { exact: true }).evaluate((el) => getComputedStyle(el).fontSize)).toBe('20px');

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

    // 沒有水平捲軸、內容不超出對話框
    expect(await horizontalOverflow(dialog)).toEqual([]);

    // 名稱欄、「取消」「＋ 新增」都看得到也按得到（trial：做完可見、穩定、未被遮住的檢查但不實際點擊）
    const input = nameInput(dialog);
    const cancel = cancelButton(dialog);
    const submit = addButton(dialog);
    // 先填合法名稱：名稱空白時「＋ 新增」停用（AC-6），停用的按鈕做 click({ trial: true }) 會等到逾時；
    // 這裡要驗的是「新增」在窄版看得到也按得到，所以必須是可按的狀態
    await input.fill('牛肉麵');
    await expect(submit).toBeEnabled();
    for (const target of [input, cancel, submit]) {
      await expect(target).toBeVisible();
      await target.click({ trial: true });
      const box = await target.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(innerWidth);
      expect(box!.y + box!.height).toBeLessThanOrEqual(innerHeight);
    }
    // 按鈕維持同一列靠右：取消在左、新增在右
    const cancelBox = await cancel.boundingBox();
    const submitBox = await submit.boundingBox();
    expect(Math.abs(cancelBox!.y - submitBox!.y), '取消與新增同一列').toBeLessThanOrEqual(4);
    expect(submitBox!.x).toBeGreaterThan(cancelBox!.x);
    expect(Math.abs(submitBox!.x + submitBox!.width - (narrow.right - 20)), '按鈕靠右（對話框內距 20）').toBeLessThanOrEqual(8);

    // 長名稱（8 個字）與錯誤訊息出現時仍不破版
    await input.fill('招牌紅燒半筋半肉麵');
    await expect(dialog.getByText('名稱最多 8 個字（目前 9 個字）', { exact: true })).toBeVisible();
    expect(await horizontalOverflow(dialog)).toEqual([]);
    await periodBox(dialog, '午餐').uncheck();
    expect(await horizontalOverflow(dialog)).toEqual([]);
    await expect(submit).toBeVisible();
    await periodBox(dialog, '午餐').check();

    // 實際輸入並按下「新增」：按得到、存得進去
    await input.fill('牛肉麵');
    await expectEnabledWithoutReason(dialog);
    await submit.click();
    await expect(dialog).toBeHidden();
    await expect(rowsOf(page).getByText('牛肉麵', { exact: true })).toHaveCount(1);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});
