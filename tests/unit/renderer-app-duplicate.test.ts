// @vitest-environment jsdom
// 新增時撞名改為修改既有餐點的整合行為（Issue #18）：App 接上新增表單的「儲存時段」、「帶我去看」高亮、不足彈窗與焦點。
import { createElement } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { App } from '../../src/renderer/App';
import type { ApiResult, HungerApi, Meal, MealsState } from '../../src/shared/hunger-api';
import type { Period } from '../../src/shared/period';
import type { Mounted } from './support/render';
import { click, keydown, mount, type } from './support/render';

let mounted: Mounted | undefined;
let state: ApiResult<{ meals: MealsState }>;
let addMeal: HungerApi['addMeal'];
let updateMealPeriods: HungerApi['updateMealPeriods'];
let scrolled: Element[];

const meal = (id: string, name: string, periods: Period[]): Meal => ({ id, name, periods, createdAt: '2026-12-25T12:00:00+08:00' });

beforeEach(() => {
  // 只假造 Date（時段預選）：保留真實計時器，React 的 act() 才不會卡住
  vi.useFakeTimers({ toFake: ['Date'] });
  state = { ok: true, meals: { status: 'ok', meals: [] } };
  addMeal = vi.fn(async (name, periods) => ({ ok: true, meal: meal('new-1', name, periods) }));
  // 預設成功：回傳 state 中該餐點換成新時段後的樣子（名稱、id 與建立時間不變）
  updateMealPeriods = vi.fn(async (id, periods) => {
    const found = state.ok && state.meals.status === 'ok' ? state.meals.meals.find((item) => item.id === id) : undefined;
    return { ok: true, meal: { ...(found as Meal), periods } };
  });
  window.hunger = {
    getInitialState: async () => ({ onboardingCompleted: true, ...state }) as Awaited<ReturnType<HungerApi['getInitialState']>>,
    addMeal: (name, periods) => addMeal(name, periods),
    updateMealPeriods: (id, periods) => updateMealPeriods(id, periods),
  };
  window.matchMedia = vi.fn(() => ({ matches: false })) as unknown as typeof window.matchMedia;
  // jsdom 沒有 scrollIntoView：記下哪一列被捲動
  scrolled = [];
  Object.defineProperty(Element.prototype, 'scrollIntoView', {
    configurable: true,
    value(this: Element) {
      scrolled.push(this);
    },
  });
});

afterEach(async () => {
  await mounted?.unmount();
  mounted = undefined;
  vi.useRealTimers();
  vi.restoreAllMocks();
  Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
});

const withMeals = (meals: Meal[]) => {
  state = { ok: true, meals: { status: 'ok', meals } };
};

// 12:00 開啟＝預選午餐；開啟時若不足 3 個會跳窗，與彈窗無關的測試把它關掉
async function open(options: { keepPopup?: boolean } = {}) {
  vi.setSystemTime(new Date(2026, 11, 23, 12, 0));
  mounted = await mount(createElement(App));
  const container = mounted.container;
  if (options.keepPopup !== true) await dismissPopup(container);
  return { container, tabs: Array.from(container.querySelectorAll<HTMLButtonElement>('[role="tab"]')) };
}

const popupOf = (container: HTMLElement) => container.querySelector<HTMLElement>('.dialog-popup');
const popupButton = (container: HTMLElement, label: string) =>
  Array.from((popupOf(container) as HTMLElement).querySelectorAll<HTMLButtonElement>('button')).find((button) => button.textContent === label) as HTMLButtonElement;

async function dismissPopup(container: HTMLElement) {
  if (popupOf(container) !== null) await click(popupButton(container, '稍後再說'));
}

// 點分頁；若這次切換跳出不足彈窗，與彈窗無關的測試把它關掉
async function clickTab(container: HTMLElement, tab: HTMLElement) {
  await click(tab);
  await dismissPopup(container);
}

const listAdd = (container: HTMLElement) => container.querySelector('[data-testid="meal-list-panel"] button') as HTMLButtonElement;
const resultAdd = (container: HTMLElement) => container.querySelector<HTMLButtonElement>('.not-enough-add');
const spinButton = (container: HTMLElement) => container.querySelector('.spin-button') as HTMLButtonElement;
const dialogOf = (container: HTMLElement) => container.querySelector<HTMLElement>('[role="dialog"][aria-labelledby]:not(.dialog-popup)');
const dialogTitle = (container: HTMLElement) => dialogOf(container)?.querySelector('h2')?.textContent;
const boxes = (container: HTMLElement) => Array.from((dialogOf(container) as HTMLElement).querySelectorAll<HTMLInputElement>('input[type="checkbox"]'));
const submitButton = (container: HTMLElement) => (dialogOf(container) as HTMLElement).querySelector('button[type="submit"]') as HTMLButtonElement;
const nameInput = (container: HTMLElement) => (dialogOf(container) as HTMLElement).querySelector('input[type="text"]') as HTMLInputElement;
const rows = (container: HTMLElement) => Array.from(container.querySelectorAll('li')).map((row) => row.textContent);
const names = (container: HTMLElement) => Array.from(container.querySelectorAll('li .meal-name')).map((row) => row.textContent);
const badges = (container: HTMLElement) => Array.from(container.querySelectorAll('[data-testid="period-badge"]')).map((badge) => badge.textContent);
const shellInert = (container: HTMLElement) => container.querySelector('.app-shell')?.hasAttribute('inert');
const highlighted = (container: HTMLElement) => Array.from(container.querySelectorAll('li[aria-current="true"]'));

// 午餐剛好 3 個；牛肉麵只勾晚餐，滷肉飯午餐與晚餐（＝已在目前時段）
const FILLER = [meal('1', '排骨飯', ['lunch']), meal('2', '雞腿飯', ['lunch']), meal('3', '炒麵', ['lunch'])];
const BEEF = meal('4', '牛肉麵', ['dinner']);
const BRAISED = meal('5', '滷肉飯', ['lunch', 'dinner']);

// 從清單標題的「新增餐點」開表單並輸入名稱（先把焦點放上去，與使用者實際操作相同）
async function openAddAndType(container: HTMLElement, name: string) {
  const trigger = listAdd(container);
  trigger.focus();
  await click(trigger);
  await type(nameInput(container), name);
  return trigger;
}

test('撞名儲存：只呼叫 updateMealPeriods（既有 id 與時段），不新增第二筆；清單、計數更新，表單關閉、焦點回到清單的「新增餐點」', async () => {
  withMeals([...FILLER, BEEF]);
  const { container, tabs } = await open();
  const trigger = await openAddAndType(container, ' 牛肉麵 ');

  expect(dialogTitle(container)).toBe('修改既有餐點');
  expect(boxes(container).map((box) => box.checked)).toEqual([false, true, true, false]);
  await click(boxes(container)[3]); // 再加勾宵夜
  await click(submitButton(container));

  expect(updateMealPeriods).toHaveBeenCalledTimes(1);
  expect(updateMealPeriods).toHaveBeenCalledWith('4', ['lunch', 'dinner', 'latenight']);
  expect(addMeal).not.toHaveBeenCalled();
  expect(dialogOf(container)).toBeNull();
  expect(shellInert(container)).toBe(false);
  expect(document.activeElement).toBe(trigger);
  expect(names(container)).toEqual(['排骨飯', '雞腿飯', '炒麵', '牛肉麵']); // 建立順序不變、仍只有一筆
  expect(rows(container)[3]).toBe('牛肉麵午餐晚餐宵夜');
  expect(badges(container)).toEqual(['0', '4', '1', '1']);
  expect(popupOf(container)).toBeNull();
  await clickTab(container, tabs[2]);
  expect(names(container)).toEqual(['牛肉麵']);
});

test('字面不同的撞名儲存：名稱維持既有寫法（畫面與呼叫參數都不帶輸入的名稱）', async () => {
  withMeals([meal('1', 'Subway', ['dinner']), ...FILLER.map((item, index) => ({ ...item, id: `f${index}` }))]);
  const { container } = await open();
  await openAddAndType(container, 'ｓｕｂｗａｙ');
  expect(dialogTitle(container)).toBe('修改既有餐點');
  await click(submitButton(container));

  expect(updateMealPeriods).toHaveBeenCalledWith('1', ['lunch', 'dinner']);
  expect(names(container)).toContain('Subway');
  expect(container.textContent).not.toContain('ｓｕｂｗａｙ');
});

test('儲存失敗：表單保持開啟並保留輸入與勾選，清單與計數不變，不跳窗', async () => {
  updateMealPeriods = vi.fn(async () => ({ ok: false, error: 'write-failed' }) as const);
  withMeals([...FILLER, BEEF]);
  const { container } = await open();
  await openAddAndType(container, '牛肉麵');
  await click(submitButton(container));

  expect(updateMealPeriods).toHaveBeenCalledTimes(1);
  expect(dialogTitle(container)).toBe('修改既有餐點');
  expect(nameInput(container).value).toBe('牛肉麵');
  expect(boxes(container).map((box) => box.checked)).toEqual([false, true, true, false]);
  expect(submitButton(container).disabled).toBe(false);
  expect(badges(container)).toEqual(['0', '3', '1', '0']);
  expect(popupOf(container)).toBeNull();
});

test('取消、✕、Esc：不呼叫 updateMealPeriods、清單與計數維持原樣', async () => {
  withMeals([...FILLER, BEEF]);
  const { container } = await open();
  for (const leave of ['取消', '✕', 'Esc']) {
    await openAddAndType(container, '牛肉麵');
    await click(boxes(container)[3]);
    const dialog = dialogOf(container) as HTMLElement;
    if (leave === 'Esc') await keydown(document.body, 'Escape');
    else await click(Array.from(dialog.querySelectorAll('button')).find((b) => (leave === '✕' ? b.getAttribute('aria-label') === '關閉' : b.textContent === leave)) as HTMLButtonElement);
    expect(dialogOf(container), leave).toBeNull();
  }
  expect(updateMealPeriods).not.toHaveBeenCalled();
  expect(addMeal).not.toHaveBeenCalled();
  expect(badges(container)).toEqual(['0', '3', '1', '0']);
  expect(rows(container)).toEqual(['排骨飯午餐', '雞腿飯午餐', '炒麵午餐']);
});

// ---------- 帶我去看 ----------

async function showMe(container: HTMLElement) {
  await openAddAndType(container, '滷肉飯');
  const button = dialogOf(container)?.querySelector('.existing-notice button') as HTMLButtonElement;
  await click(button);
}

test('帶我去看：表單關閉、不儲存任何變更；清單捲到那一列並高亮「你剛才輸入的」；焦點回到清單的「新增餐點」', async () => {
  withMeals([...FILLER, BRAISED]);
  const { container } = await open();
  const trigger = await openAddAndType(container, '滷肉飯');
  expect(dialogTitle(container)).toBe('修改既有餐點');
  await click(dialogOf(container)?.querySelector('.existing-notice button') as HTMLButtonElement);

  expect(dialogOf(container)).toBeNull();
  expect(shellInert(container)).toBe(false);
  expect(updateMealPeriods).not.toHaveBeenCalled();
  expect(addMeal).not.toHaveBeenCalled();
  expect(badges(container)).toEqual(['0', '4', '1', '0']);
  const [row] = highlighted(container);
  expect(highlighted(container)).toHaveLength(1);
  expect(row.querySelector('.meal-name')?.textContent).toBe('滷肉飯');
  expect(row.querySelector('.meal-badge')?.textContent).toBe('你剛才輸入的');
  expect(scrolled).toEqual([row]);
  expect(document.activeElement).toBe(trigger);
});

test('高亮維持到使用者下一次操作清單或切換時段為止', async () => {
  withMeals([...FILLER, BRAISED]);
  const { container, tabs } = await open();

  // 切換時段
  await showMe(container);
  expect(highlighted(container)).toHaveLength(1);
  await clickTab(container, tabs[2]);
  await clickTab(container, tabs[1]);
  expect(highlighted(container)).toHaveLength(0);

  // 開新增表單
  await showMe(container);
  await click(listAdd(container));
  expect(highlighted(container)).toHaveLength(0);
  await keydown(document.body, 'Escape');

  // 編輯、刪除某一列
  await showMe(container);
  await click(container.querySelector('button[aria-label="編輯 炒麵"]') as HTMLButtonElement);
  expect(highlighted(container)).toHaveLength(0);
  await keydown(document.body, 'Escape');

  await showMe(container);
  expect(highlighted(container)).toHaveLength(1);
  await click(container.querySelector('button[aria-label="刪除 炒麵"]') as HTMLButtonElement);
  expect(highlighted(container)).toHaveLength(0);
});

test('沒有開新表單也沒有切換時段的其他操作（轉盤）不會清掉高亮', async () => {
  withMeals([...FILLER, BRAISED]);
  const { container } = await open();
  await showMe(container);
  expect(highlighted(container)).toHaveLength(1);
  await click(spinButton(container));
  expect(highlighted(container)).toHaveLength(1);
});

// ---------- 儲存造成不足 3 個 ----------

// 午餐剛好 3 個，其中「滷肉飯」勾午餐與晚餐：在午餐撞名「滷肉飯」、取消午餐後儲存
async function saveAwayFromLunch(container: HTMLElement) {
  await click(listAdd(container));
  await type(nameInput(container), '滷肉飯');
  await click(boxes(container)[1]); // 取消午餐
  await click(submitButton(container));
}

const SHORT_AFTER = [BRAISED, meal('6', '牛肉麵', ['lunch']), meal('7', '鍋貼', ['lunch'])];

test('撞名儲存讓目前時段從 3 個變 2 個：立即跳「午餐還不能轉盤」彈窗，不受「只跳一次」限制', async () => {
  withMeals(SHORT_AFTER);
  const { container } = await open();
  await saveAwayFromLunch(container);

  expect(updateMealPeriods).toHaveBeenCalledWith('5', ['dinner']);
  expect(dialogOf(container)).toBeNull();
  expect(popupOf(container)?.querySelector('h2')?.textContent).toBe('午餐還不能轉盤');
  expect(shellInert(container)).toBe(true);
  expect(badges(container)).toEqual(['0', '2', '1', '0']);
  expect(names(container)).toEqual(['牛肉麵', '鍋貼']);
});

test.each([
  ['稍後再說', async () => click(popupButton(mounted?.container as HTMLElement, '稍後再說'))],
  ['Esc', async () => keydown(document.body, 'Escape')],
  ['✕', async () => click((popupOf(mounted?.container as HTMLElement) as HTMLElement).querySelector('button[aria-label="關閉"]') as HTMLButtonElement)],
])('彈窗以「%s」關閉：焦點回到清單標題的「新增餐點」（觸發元素，缺口 (a)）', async (_how, close) => {
  withMeals(SHORT_AFTER);
  const { container } = await open();
  await saveAwayFromLunch(container);
  await close();

  expect(popupOf(container)).toBeNull();
  expect(document.activeElement).toBe(listAdd(container));
  expect(document.activeElement).not.toBe(resultAdd(container));
  expect(shellInert(container)).toBe(false);
});

test('彈窗的「新增午餐餐點」：新增表單預勾午餐；取消後焦點到結果區的「新增午餐餐點」（AC-18）', async () => {
  withMeals(SHORT_AFTER);
  const { container } = await open();
  await saveAwayFromLunch(container);
  await click(popupButton(container, '新增午餐餐點'));

  expect(popupOf(container)).toBeNull();
  expect(dialogTitle(container)).toBe('新增餐點');
  await keydown(document.body, 'Escape');
  expect(dialogOf(container)).toBeNull();
  expect(document.activeElement).toBe(resultAdd(container));
  expect(popupOf(container)).toBeNull(); // 取消後不再跳窗
});

test('表單由結果區的「新增午餐餐點」開啟且撞名儲存讓午餐補到 3 個：焦點到可以按的「轉盤！」（缺口 (b)）', async () => {
  // 午餐 2 個：開啟時先跳窗（關掉）；牛肉麵只勾晚餐，撞名後自動加勾午餐 → 午餐補到 3 個
  withMeals([meal('1', '排骨飯', ['lunch']), meal('2', '雞腿飯', ['lunch']), BEEF]);
  const { container } = await open();
  await click(resultAdd(container) as HTMLButtonElement);
  await type(nameInput(container), '牛肉麵');
  await click(submitButton(container));

  expect(dialogOf(container)).toBeNull();
  expect(resultAdd(container)).toBeNull();
  expect(spinButton(container).disabled).toBe(false);
  expect(document.activeElement).toBe(spinButton(container));
  expect(popupOf(container)).toBeNull();
});

test('儲存前目前時段就已不足：數量不變或仍不足都不跳窗', async () => {
  // 午餐 2 個：牛肉麵、鍋貼（也勾晚餐）
  withMeals([meal('1', '牛肉麵', ['lunch']), meal('2', '鍋貼', ['lunch'])]);
  const { container } = await open();

  // 數量不變：鍋貼留在午餐、再加勾晚餐
  await click(listAdd(container));
  await type(nameInput(container), '鍋貼');
  await click(boxes(container)[2]);
  await click(submitButton(container));
  expect(updateMealPeriods).toHaveBeenLastCalledWith('2', ['lunch', 'dinner']);
  expect(popupOf(container)).toBeNull();
  expect(badges(container)[1]).toBe('2');

  // 仍不足：牛肉麵取消午餐、改勾晚餐（2 個變 1 個）
  await click(listAdd(container));
  await type(nameInput(container), '牛肉麵');
  await click(boxes(container)[1]);
  await click(boxes(container)[2]);
  await click(submitButton(container));
  expect(updateMealPeriods).toHaveBeenLastCalledWith('1', ['dinner']);
  expect(popupOf(container)).toBeNull();
  expect(badges(container)[1]).toBe('1');
  expect(spinButton(container).disabled).toBe(true);
});

test('其他時段因此不足：目前時段不跳窗，不影響之後切換時段的彈窗與焦點', async () => {
  // 晚餐 3 個（滷肉飯、牛肉麵、鍋貼），午餐 3 個；在午餐取消滷肉飯的晚餐 → 晚餐 2 個，午餐不變
  withMeals([BRAISED, meal('6', '牛肉麵', ['lunch', 'dinner']), meal('7', '鍋貼', ['lunch', 'dinner'])]);
  const { container, tabs } = await open();
  await click(listAdd(container));
  await type(nameInput(container), '滷肉飯');
  await click(boxes(container)[2]); // 取消晚餐（午餐保留）
  await click(submitButton(container));
  expect(updateMealPeriods).toHaveBeenCalledWith('5', ['lunch']);
  expect(popupOf(container)).toBeNull();
  expect(badges(container)).toEqual(['0', '3', '2', '0']);

  tabs[2].focus();
  await click(tabs[2]);
  expect(popupOf(container)?.querySelector('h2')?.textContent).toBe('晚餐還不能轉盤');
  await keydown(document.body, 'Escape');
  expect(document.activeElement).toBe(tabs[2]); // 這是切換時段造成的彈窗：焦點回到那個分頁，不是清單標題
});

test('撞名造成的彈窗關閉後，下一個由切換時段造成的彈窗仍把焦點還給分頁', async () => {
  withMeals([...SHORT_AFTER, meal('8', '炒飯', ['latenight'])]);
  const { container, tabs } = await open();
  await saveAwayFromLunch(container);
  await click(popupButton(container, '稍後再說'));
  expect(document.activeElement).toBe(listAdd(container));

  tabs[3].focus();
  await click(tabs[3]);
  expect(popupOf(container)?.querySelector('h2')?.textContent).toBe('宵夜還不能轉盤');
  await click(popupButton(container, '稍後再說'));
  expect(document.activeElement).toBe(tabs[3]);
});
