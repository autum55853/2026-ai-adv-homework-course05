// Issue #37「引導第 3 步開啟的新增表單關閉後，焦點移到清單標題「新增餐點」」的驗收測試（QA 撰寫，Engineer 不可修改）。
// 測試契約：docs/specs/test-contract.md v3.7 §7.1.3、§7.3、§7.6（末句）、§7.10（#37 條）、§9.2、§9.3。
// 依 Amber 2026-12-28 裁決 D3，本檔是新檔，不放進 #21 的 onboarding.spec.ts。
//
// 規則（§7.10）：說明卡與其「開始新增餐點」按鈕已隨引導結束而消失，所以由第 3 步開啟的新增表單，
// 以「取消」、Esc、✕ 關閉或「新增」成功後關閉，焦點一律移到清單標題的「新增餐點」按鈕；
// 不論目前時段是否不足、這次新增是否補到 3 個，都不套用 §7.6 結果區的「新增〇〇餐點」或「轉盤！」（缺口 (b)）。
// 第一次自動顯示的引導（D2）與從頁首「操作引導」重看的引導規則相同。
//
// 定位（只用契約已定義的介面；沒有新發明任何 data-testid）：
//  - 頁首「操作引導」按鈕：role button、名稱「操作引導」（§7.2）。
//  - 說明卡：role dialog、名稱「操作引導」（§7.10，aria-label）；卡內步驟膠囊「n／3」、按鈕「下一步」「開始新增餐點」。
//  - 新增表單：role dialog、名稱「新增餐點」；名稱欄 textbox「餐點名稱」；時段 checkbox（名稱容許帶「新加」）；主按鈕「新增」；「取消」；✕「關閉」（§7.1.3、§7.7）。
//  - 清單標題的「新增餐點」：清單面板 `data-testid="meal-list-panel"` 內、名稱「新增餐點」的 button（§7.3；與 #17 delete-meal.spec.ts 的 listHeaderAddButton 同一寫法）。
//  - 結果區的「新增〇〇餐點」與「轉盤！」「再轉一次」：`data-testid="result-area"` 內的 button（§7.5）。
//  - 餐點數量：清單面板內的 listitem（§7.3：只有真的餐點才是 listitem）、分頁徽章 `data-testid="period-badge"`（§7.2，文字只有數字）。
//  - 頁內提示「還差 N 個」：以文字比對（#14、#21 現行寫法）。
//  - 焦點：以 Playwright 的 toBeFocused 斷言；失敗時另外讀 document.activeElement 說明實際落在哪裡（只用於訊息）。
//
// 種子與啟動（§9.2、§9.3）：重看情境以 `launchApp({ meals, tab })`（預設 onboarding 'completed'＝已完成引導的設定檔種子）啟動，
// 再經畫面按頁首「操作引導」→「下一步」×2 →「開始新增餐點」；第一次情境以 `launchApp({ onboarding: 'show', meals: [] })` 啟動，
// 引導自動顯示，同樣走到第 3 步按「開始新增餐點」。每一種關閉方式各自重新啟動一次 App，彼此不互相影響。
//
// AC-5、AC-6（2027-01-02，契約 v3.12 §7.6、§7.10，followups Q-46；#37 已合併後由 QA 另開分支補寫）：檔尾兩個測試。
//  - 撞名後同一個對話框的名稱由「新增餐點」改為「修改既有餐點」（§7.7），所以這兩個測試的表單定位用 formDialogOf（兩個名稱都算），
//    不綁「新增餐點」標題（ops/lessons.md L-026 (b)）；「帶我去看」「儲存時段」「不足彈窗」沿用 #18、#14 的定位寫法。
//  - AC-6 的「焦點先在彈窗」＝彈窗主要按鈕「新增午餐餐點」取得焦點（§7.6），且此時清單標題「新增餐點」沒有焦點。
//
// 解讀（Issue 沒有明寫、本檔採用的做法；QA 回報已列為待釐清）：
//  - 「沒有新增餐點」＝清單面板的 listitem 數、分頁徽章與 hunger-meals.json 內的餐點數都沒變（檔案依契約 §8.4 等 1 秒後讀）。
//  - 「頁內提示消失」＝畫面上沒有任何符合 /^還差 \d 個$/ 的文字。
//  - AC-4 的目前時段依電腦時間而定（第一次開啟預選目前時段，§7.2、#11），所以讀面板標題「〇〇的餐點」取得，不寫死。
import * as fs from 'node:fs';
import * as path from 'node:path';
import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { LABELS, closeApp, launchApp } from './support/hunger-app';
import type { Label, Launched, MealSeed } from './support/hunger-app';

const NEXT = '下一步';
const START = '開始新增餐點';
const NEW_MEAL_NAME = '新加的蛋炒飯';
const DRAFT_NAME = '不會新增的草稿';
const LUNCH_ALL = ['牛肉麵', '滷肉飯', '排骨飯'] as const;
const MEALS_FILE = 'hunger-meals.json';

function lunchSeeds(count: number): readonly MealSeed[] {
  return LUNCH_ALL.slice(0, count).map((name) => ({ name, periods: ['午餐'] as const }));
}

// ---------- 定位 ----------

function guideButton(page: Page): Locator {
  return page.getByRole('button', { name: '操作引導', exact: true });
}

function guideCard(page: Page): Locator {
  return page.getByRole('dialog', { name: '操作引導', exact: true });
}

function addDialogOf(page: Page): Locator {
  return page.getByRole('dialog', { name: '新增餐點', exact: true });
}

// 新增表單與撞名後的「修改既有餐點」是同一個對話框，只有標題不同（§7.7）；撞名流程的測試用這個定位
function formDialogOf(page: Page): Locator {
  return page.getByRole('dialog', { name: /^(新增餐點|修改既有餐點)$/ });
}

function nameInput(dialog: Locator): Locator {
  return dialog.getByRole('textbox', { name: '餐點名稱' });
}

// 時段 checkbox：名稱容許帶有「新加」
function periodBox(dialog: Locator, label: Label): Locator {
  return dialog.getByRole('checkbox', { name: new RegExp(`^${label}(\\s*新加)?$`) });
}

async function setPeriods(dialog: Locator, periods: readonly Label[]): Promise<void> {
  for (const label of LABELS) {
    await periodBox(dialog, label).setChecked(periods.includes(label));
  }
}

function submitButton(dialog: Locator): Locator {
  return dialog.getByRole('button', { name: /^[＋+]?\s*新增$/ });
}

// 清單標題的「新增餐點」按鈕（清單面板內；結果區的「新增〇〇餐點」名稱不同，exact 比對不會混淆）
function listHeaderAddButton(page: Page): Locator {
  return page.getByTestId('meal-list-panel').getByRole('button', { name: '新增餐點', exact: true });
}

function tabOf(page: Page, label: Label): Locator {
  return page.locator('[role="tab"]').filter({ hasText: label });
}

function rowsOf(page: Page): Locator {
  return page.getByTestId('meal-list-panel').getByRole('listitem');
}

function hintOf(page: Page, remaining: number): Locator {
  return page.getByText(`還差 ${remaining} 個`, { exact: true });
}

function anyHint(page: Page): Locator {
  return page.getByText(/^還差 \d 個$/);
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

// ---------- 焦點 ----------

interface FocusInfo {
  area: '清單面板' | '結果區' | '說明卡' | '對話框' | '其他';
  label: string;
}

// 讀目前焦點元素（名稱＝aria-label 或可見文字）與它所在的區域，用於失敗訊息與「不在結果區」的斷言
async function focusInfo(page: Page): Promise<FocusInfo> {
  return page.evaluate((): FocusInfo => {
    const active = document.activeElement;
    if (active === null || active === document.body) return { area: '其他', label: '（沒有焦點元素：body）' };
    const label = (active.getAttribute('aria-label') ?? active.textContent ?? active.tagName).trim().replace(/\s+/g, ' ');
    let area: FocusInfo['area'] = '其他';
    if (active.closest('[role="dialog"]') !== null) {
      area = active.closest('[role="dialog"]')?.getAttribute('aria-label') === '操作引導' ? '說明卡' : '對話框';
    } else if (active.closest('[data-testid="result-area"]') !== null) area = '結果區';
    else if (active.closest('[data-testid="meal-list-panel"]') !== null) area = '清單面板';
    return { area, label };
  });
}

// 關閉後焦點在清單標題「新增餐點」，且不在結果區（「轉盤！」「再轉一次」「新增〇〇餐點」）
async function expectFocusOnListHeader(page: Page, how: string): Promise<void> {
  try {
    await expect(listHeaderAddButton(page)).toBeFocused({ timeout: 5000 });
  } catch (error) {
    const where = await focusInfo(page);
    throw new Error(`${how}：焦點應在清單標題的「新增餐點」，實際在${where.area}的「${where.label}」`, { cause: error });
  }
  const where = await focusInfo(page);
  expect(where.area, `${how}：焦點不可在結果區（「轉盤！」「再轉一次」「新增〇〇餐點」）`).not.toBe('結果區');
  expect(where, `${how}：焦點元素應是清單面板內名稱「新增餐點」的按鈕`).toEqual({ area: '清單面板', label: '新增餐點' });
}

// ---------- 引導與表單操作 ----------

async function expectGuideStep(page: Page, n: 1 | 2 | 3): Promise<void> {
  const card = guideCard(page);
  await expect(card, `第 ${n} 步：應顯示說明卡`).toBeVisible();
  await expect(card.getByText(new RegExp(`^\\s*${n}\\s*[／/]\\s*3\\s*$`)), `第 ${n} 步：步驟膠囊應為「${n}／3」`).toBeVisible();
}

// 從說明卡第 1 步走到第 3 步並按「開始新增餐點」：說明卡消失、新增表單開啟。回傳新增表單。
async function walkGuideToForm(page: Page): Promise<Locator> {
  await expectGuideStep(page, 1);
  await guideCard(page).getByRole('button', { name: NEXT, exact: true }).click();
  await expectGuideStep(page, 2);
  await guideCard(page).getByRole('button', { name: NEXT, exact: true }).click();
  await expectGuideStep(page, 3);
  await guideCard(page).getByRole('button', { name: START, exact: true }).click();
  await expect(guideCard(page), '按「開始新增餐點」後引導結束，說明卡消失').toBeHidden();
  const dialog = addDialogOf(page);
  await expect(dialog, '按「開始新增餐點」後新增表單開啟').toBeVisible();
  return dialog;
}

// 重看情境：已完成引導的種子啟動後，按頁首「操作引導」→ 第 3 步 →「開始新增餐點」
async function reopenGuideToForm(page: Page): Promise<Locator> {
  await guideButton(page).click();
  return walkGuideToForm(page);
}

interface CloseWay {
  how: string;
  close: (page: Page, dialog: Locator) => Promise<void>;
}

// 不新增的三種關閉方式：「取消」、Esc、✕（§7.1.3；表單內先打一個名稱再關，確認沒有新增）
const CANCEL_WAYS: readonly CloseWay[] = [
  {
    how: '取消',
    close: async (_page, dialog) => {
      await dialog.getByRole('button', { name: '取消', exact: true }).click();
    },
  },
  {
    how: 'Esc',
    close: async (page) => {
      await page.keyboard.press('Escape');
    },
  },
  {
    how: '✕',
    close: async (_page, dialog) => {
      await dialog.getByRole('button', { name: '關閉', exact: true }).click();
    },
  },
];

// ---------- 餐點庫檔 ----------

function mealNamesInFile(userDataDir: string): string[] {
  const parsed = JSON.parse(fs.readFileSync(path.join(userDataDir, MEALS_FILE), 'utf8')) as { meals: { name: string }[] };
  return parsed.meals.map((meal) => meal.name);
}

// ---------- 共用情境步驟 ----------

// 在表單內打名稱再用某種方式關閉（不新增）；回傳關閉前後都該相同的餐點數
async function expectCancelKeepsEverything(
  launched: Launched,
  dialog: Locator,
  way: CloseWay,
  period: Label,
  expected: { count: number; hint: number | null },
): Promise<void> {
  const { page, userDataDir } = launched;
  await nameInput(dialog).fill(DRAFT_NAME);
  await setPeriods(dialog, [period]);
  await way.close(page, dialog);
  await expect(dialog, `${way.how}：表單關閉`).toBeHidden();

  await expectFocusOnListHeader(page, `${way.how}：表單關閉後`);

  // 沒有新增餐點：清單、分頁徽章、頁內提示都沒變，名稱沒出現在畫面上
  await expect(rowsOf(page), `${way.how}：清單餐點數不變`).toHaveCount(expected.count);
  await expect(tabOf(page, period).getByTestId('period-badge'), `${way.how}：分頁徽章不變`).toHaveText(String(expected.count));
  await expect(page.getByText(DRAFT_NAME, { exact: true }), `${way.how}：沒有新增「${DRAFT_NAME}」`).toHaveCount(0);
  if (expected.hint === null) {
    await expect(anyHint(page), `${way.how}：餐點仍足夠，不顯示「還差 N 個」`).toHaveCount(0);
  } else {
    await expect(hintOf(page, expected.hint), `${way.how}：頁內提示「還差 ${expected.hint} 個」`).toBeVisible();
  }
  // 檔案在對應動作完成後至少 1 秒再讀（§8.4）
  await page.waitForTimeout(1000);
  expect(mealNamesInFile(userDataDir), `${way.how}：hunger-meals.json 沒有新增餐點`).toHaveLength(expected.count);
}

// 在表單內新增一個勾指定時段的餐點並確認表單關閉
async function submitNewMeal(dialog: Locator, period: Label): Promise<void> {
  await nameInput(dialog).fill(NEW_MEAL_NAME);
  await setPeriods(dialog, [period]);
  const add = submitButton(dialog);
  await expect(add).toBeEnabled();
  await add.click();
  await expect(dialog, '新增成功後表單關閉').toBeHidden();
}

// ---------- 測試 ----------

test('重看引導開啟的新增表單取消後焦點在清單的新增餐點', async () => {
  test.setTimeout(180_000);
  // AC-1：已完成引導、午餐 3 個、正在看午餐 → 操作引導 → 第 3 步「開始新增餐點」→「取消」（Esc、✕ 各一次）
  for (const way of CANCEL_WAYS) {
    const launched = await launchApp({ meals: lunchSeeds(3), tab: '午餐' });
    let cleanupError: unknown;
    try {
      const { page } = launched;
      await expect(rowsOf(page), '起始：午餐有 3 個餐點').toHaveCount(3);
      const dialog = await reopenGuideToForm(page);
      await expectCancelKeepsEverything(launched, dialog, way, '午餐', { count: 3, hint: null });
    } finally {
      cleanupError = await closeApp(launched);
    }
    if (cleanupError) throw cleanupError;
  }
});

test('重看引導開啟的新增表單新增成功後焦點在清單的新增餐點', async () => {
  test.setTimeout(120_000);
  // AC-2：同 AC-1 的起始狀態，經引導第 3 步開啟表單並新增一個勾午餐的餐點成功
  const launched = await launchApp({ meals: lunchSeeds(3), tab: '午餐' });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    await expect(rowsOf(page), '起始：午餐有 3 個餐點').toHaveCount(3);
    const dialog = await reopenGuideToForm(page);
    await submitNewMeal(dialog, '午餐');

    await expectFocusOnListHeader(page, '新增成功後');
    // 新增確實成功（午餐變成 4 個），仍足夠所以沒有頁內提示
    await expect(rowsOf(page), '午餐變成 4 個').toHaveCount(4);
    await expect(page.getByTestId('meal-list-panel').getByText(NEW_MEAL_NAME, { exact: true })).toBeVisible();
    await expect(tabOf(page, '午餐').getByTestId('period-badge')).toHaveText('4');
    await expect(anyHint(page), '午餐仍足夠，不顯示「還差 N 個」').toHaveCount(0);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('重看引導開啟的新增表單不論是否補到三個焦點都在清單的新增餐點', async () => {
  test.setTimeout(120_000);
  // AC-3：午餐 2 個（新增後補到 3 個，結果區原本有「新增午餐餐點」）與午餐 1 個（新增後 2 個，仍不足）
  const cases = [
    { start: 2, after: 3, hint: null as number | null },
    { start: 1, after: 2, hint: 1 as number | null },
  ];
  for (const { start, after, hint } of cases) {
    const label = `午餐 ${start} 個 → ${after} 個`;
    const launched = await launchApp({ meals: lunchSeeds(start), tab: '午餐' });
    let cleanupError: unknown;
    try {
      const { page } = launched;
      await expect(rowsOf(page), `${label}：起始午餐有 ${start} 個餐點`).toHaveCount(start);
      await expect(hintOf(page, 3 - start), `${label}：起始頁內提示「還差 ${3 - start} 個」`).toBeVisible();
      const dialog = await reopenGuideToForm(page);
      await submitNewMeal(dialog, '午餐');

      // 焦點在清單標題「新增餐點」：不在「轉盤！」，也不在結果區的「新增午餐餐點」（缺口 (b) 不適用於引導開啟的表單）
      await expectFocusOnListHeader(page, `${label}：新增成功後`);
      await expect(rowsOf(page), `${label}：午餐變成 ${after} 個`).toHaveCount(after);
      await expect(tabOf(page, '午餐').getByTestId('period-badge')).toHaveText(String(after));
      if (hint === null) {
        await expect(anyHint(page), `${label}：補到 3 個，頁內提示消失`).toHaveCount(0);
        await expect(
          page.getByTestId('result-area').getByRole('button', { name: '轉盤！', exact: true }),
          `${label}：補到 3 個，結果區出現可按的「轉盤！」`,
        ).toBeEnabled();
      } else {
        await expect(hintOf(page, hint), `${label}：仍不足，頁內提示「還差 ${hint} 個」`).toBeVisible();
        await expect(
          page.getByTestId('result-area').getByRole('button', { name: /^[＋+]?\s*新增午餐餐點$/ }),
          `${label}：仍不足，結果區仍有「新增午餐餐點」（但焦點不在它）`,
        ).toBeVisible();
      }
    } finally {
      cleanupError = await closeApp(launched);
    }
    if (cleanupError) throw cleanupError;
  }
});

test('第一次引導開啟的新增表單取消或新增成功後焦點在清單的新增餐點', async () => {
  test.setTimeout(240_000);
  // AC-4：第一次開啟 App、餐點庫全空（onboarding 'show'、meals []），引導自動顯示 → 第 3 步「開始新增餐點」
  // 取消（含 Esc、✕）：不新增，焦點在清單標題「新增餐點」，頁內提示「還差 3 個」
  for (const way of CANCEL_WAYS) {
    const launched = await launchApp({ onboarding: 'show', meals: [] });
    let cleanupError: unknown;
    try {
      const { page } = launched;
      const period = await currentPeriod(page);
      const dialog = await walkGuideToForm(page);
      await expectCancelKeepsEverything(launched, dialog, way, period, { count: 0, hint: 3 });
    } finally {
      cleanupError = await closeApp(launched);
    }
    if (cleanupError) throw cleanupError;
  }

  // 新增成功：新增一個勾目前時段的餐點（變 1 個），焦點在清單標題「新增餐點」，不在結果區的「新增〇〇餐點」，頁內提示「還差 2 個」
  const launched = await launchApp({ onboarding: 'show', meals: [] });
  let cleanupError: unknown;
  try {
    const { page } = launched;
    const period = await currentPeriod(page);
    const dialog = await walkGuideToForm(page);
    await submitNewMeal(dialog, period);

    await expectFocusOnListHeader(page, '新增成功後');
    await expect(rowsOf(page), `${period}變成 1 個`).toHaveCount(1);
    await expect(page.getByTestId('meal-list-panel').getByText(NEW_MEAL_NAME, { exact: true })).toBeVisible();
    await expect(tabOf(page, period).getByTestId('period-badge')).toHaveText('1');
    await expect(hintOf(page, 2), '頁內提示「還差 2 個」').toBeVisible();
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

// ---------- AC-5、AC-6：撞名流程（契約 v3.12 §7.6、§7.10，followups Q-46） ----------

const DUP_NAME = '滷肉飯';

// 午餐剛好 3 個，其中「滷肉飯」勾午餐與晚餐；我正在看午餐
const DUP_SEEDS: readonly MealSeed[] = [
  { name: DUP_NAME, periods: ['午餐', '晚餐'] },
  { name: '牛肉麵', periods: ['午餐'] },
  { name: '排骨飯', periods: ['午餐'] },
];

function popupOf(page: Page, label: Label): Locator {
  return page.getByRole('dialog', { name: `${label}還不能轉盤`, exact: true });
}

function saveButtonOf(dialog: Locator): Locator {
  return dialog.getByRole('button', { name: /^[✓✔]?\s*儲存時段$/ });
}

function goSeeButtonOf(dialog: Locator): Locator {
  return dialog.getByRole('button', { name: /^(→\s*)?帶我去看$/ });
}

function popupAddButton(popup: Locator, label: Label): Locator {
  return popup.getByRole('button', { name: new RegExp(`^[＋+]?\\s*新增${label}餐點$`) });
}

// 在引導開啟的表單輸入「滷肉飯」：進入撞名流程（標題改為「修改既有餐點」）。回傳同一個對話框（不綁標題）
async function typeDuplicateName(page: Page): Promise<Locator> {
  const dialog = formDialogOf(page);
  await nameInput(dialog).fill(DUP_NAME);
  await expect(page.getByRole('dialog', { name: '修改既有餐點', exact: true }), '輸入既有名稱後進入「修改既有餐點」').toBeVisible();
  return dialog;
}

test('重看引導開啟的新增表單按帶我去看後焦點在清單的新增餐點', async () => {
  test.setTimeout(120_000);
  // AC-5：已完成引導、午餐剛好 3 個（「滷肉飯」勾午餐與晚餐）、正在看午餐 → 操作引導 → 第 3 步「開始新增餐點」
  // → 輸入「滷肉飯」→「帶我去看」：表單關閉、不儲存，清單標示「你剛才輸入的」，焦點在清單標題「新增餐點」
  const launched = await launchApp({ meals: DUP_SEEDS, tab: '午餐' });
  let cleanupError: unknown;
  try {
    const { page, userDataDir } = launched;
    await expect(rowsOf(page), '起始：午餐有 3 個餐點').toHaveCount(3);
    const baseline = fs.readFileSync(path.join(userDataDir, MEALS_FILE));

    await reopenGuideToForm(page);
    const dialog = await typeDuplicateName(page);
    const goSee = goSeeButtonOf(dialog);
    await expect(goSee, '「滷肉飯」已在午餐清單中，提示「帶我去看」').toBeVisible();
    await goSee.click();
    await expect(dialog, '按「帶我去看」後表單關閉').toBeHidden();

    // 焦點在清單標題「新增餐點」，不在結果區
    await expectFocusOnListHeader(page, '按「帶我去看」後');

    // 沒有儲存任何變更：餐點數、分頁徽章、檔案內容都不變；清單中的「滷肉飯」標示「你剛才輸入的」
    await expect(rowsOf(page), '清單餐點數不變').toHaveCount(3);
    await expect(tabOf(page, '午餐').getByTestId('period-badge'), '午餐分頁徽章不變').toHaveText('3');
    await expect(
      rowsOf(page).filter({ hasText: DUP_NAME }).getByText('你剛才輸入的', { exact: true }),
      '清單中的「滷肉飯」標示「你剛才輸入的」',
    ).toBeVisible();
    await page.waitForTimeout(1000);
    expect(fs.readFileSync(path.join(userDataDir, MEALS_FILE)).equals(baseline), '帶我去看不得儲存任何變更（hunger-meals.json 位元組不變）').toBe(true);
  } finally {
    cleanupError = await closeApp(launched);
  }
  if (cleanupError) throw cleanupError;
});

test('重看引導開啟的新增表單撞名儲存造成不足時焦點先在彈窗關閉後到清單的新增餐點', async () => {
  test.setTimeout(240_000);
  // AC-6：同 AC-5 的起始狀態；輸入「滷肉飯」、取消午餐的勾選後按「儲存時段」→ 午餐剩 2 個，跳出「午餐還不能轉盤」彈窗，
  // 焦點先在彈窗的「新增午餐餐點」；以「稍後再說」、Esc、✕ 關閉後，焦點在清單標題「新增餐點」（每種關閉方式各自重新啟動）
  const closers: readonly CloseWay[] = [
    {
      how: '稍後再說',
      close: async (_page, popup) => {
        await popup.getByRole('button', { name: '稍後再說', exact: true }).click();
      },
    },
    {
      how: 'Esc',
      close: async (pg) => {
        await pg.keyboard.press('Escape');
      },
    },
    {
      how: '✕',
      close: async (_page, popup) => {
        await popup.getByRole('button', { name: '關閉', exact: true }).click();
      },
    },
  ];
  for (const way of closers) {
    const launched = await launchApp({ meals: DUP_SEEDS, tab: '午餐' });
    let cleanupError: unknown;
    try {
      const { page } = launched;
      await expect(rowsOf(page), `${way.how}：起始午餐有 3 個餐點`).toHaveCount(3);

      await reopenGuideToForm(page);
      const dialog = await typeDuplicateName(page);
      await periodBox(dialog, '午餐').uncheck();
      await expect(periodBox(dialog, '午餐'), `${way.how}：午餐已取消勾選`).not.toBeChecked();
      const save = saveButtonOf(dialog);
      await expect(save, `${way.how}：「儲存時段」可按`).toBeEnabled();
      await save.click();
      await expect(dialog, `${way.how}：儲存後表單關閉`).toBeHidden();

      // 立即跳出「午餐還不能轉盤」彈窗，焦點先在彈窗的「新增午餐餐點」，不被清單標題搶走
      const popup = popupOf(page, '午餐');
      await expect(popup, `${way.how}：撞名儲存造成午餐不足應跳窗`).toBeVisible();
      await expect(popupAddButton(popup, '午餐'), `${way.how}：焦點先在彈窗的「新增午餐餐點」`).toBeFocused();
      await expect(listHeaderAddButton(page), `${way.how}：彈窗開著時焦點不在清單標題的「新增餐點」`).not.toBeFocused();

      // 關閉彈窗：焦點到清單標題「新增餐點」（不在結果區的「新增午餐餐點」）
      await way.close(page, popup);
      await expect(popup, `${way.how}：彈窗關閉`).toBeHidden();
      await expectFocusOnListHeader(page, `${way.how}：彈窗關閉後`);

      // 午餐變成 2 個，頁內提示「還差 1 個」
      await expect(rowsOf(page), `${way.how}：午餐變成 2 個`).toHaveCount(2);
      await expect(tabOf(page, '午餐').getByTestId('period-badge')).toHaveText('2');
      await expect(hintOf(page, 1), `${way.how}：頁內提示「還差 1 個」`).toBeVisible();
    } finally {
      cleanupError = await closeApp(launched);
    }
    if (cleanupError) throw cleanupError;
  }
});
