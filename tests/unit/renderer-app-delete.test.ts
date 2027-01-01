// @vitest-environment jsdom
// 刪除餐點的整合行為（Issue #17）：App 接上清單的刪除按鈕、確認框、window.hunger.deleteMeal、計數、清單與焦點。
import { createElement } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { App } from '../../src/renderer/App';
import type { ApiResult, HungerApi, Meal, MealsState } from '../../src/shared/hunger-api';
import type { Period } from '../../src/shared/period';
import type { Mounted } from './support/render';
import { click, endTransition, keydown, mount, type } from './support/render';

let mounted: Mounted | undefined;
let state: ApiResult<{ meals: MealsState }>;
let addMeal: HungerApi['addMeal'];
let deleteMeal: HungerApi['deleteMeal'];

const meal = (id: string, name: string, periods: Period[]): Meal => ({ id, name, periods, createdAt: '2026-12-25T12:00:00+08:00' });

beforeEach(() => {
  // 只假造 Date（時段預選）：保留真實計時器，React 的 act() 才不會卡住
  vi.useFakeTimers({ toFake: ['Date'] });
  state = { ok: true, meals: { status: 'ok', meals: [] } };
  addMeal = vi.fn(async (name, periods) => ({ ok: true, meal: meal('new-1', name, periods) }));
  deleteMeal = vi.fn(async () => ({ ok: true }) as const);
  window.hunger = { getInitialState: async () => state, addMeal: (name, periods) => addMeal(name, periods), deleteMeal: (id) => deleteMeal(id) };
  window.matchMedia = vi.fn(() => ({ matches: false })) as unknown as typeof window.matchMedia;
});

afterEach(async () => {
  await mounted?.unmount();
  mounted = undefined;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function withMeals(meals: Meal[]) {
  state = { ok: true, meals: { status: 'ok', meals } };
}

// 12:00 開啟＝預選午餐；開啟時若不足 3 個會跳窗，與彈窗無關的測試把它關掉
async function open(options: { keepPopup?: boolean } = {}) {
  vi.setSystemTime(new Date(2026, 11, 23, 12, 0));
  mounted = await mount(createElement(App));
  const container = mounted.container;
  if (options.keepPopup !== true) await dismissPopup(container);
  return { container, tabs: Array.from(container.querySelectorAll<HTMLButtonElement>('[role="tab"]')) };
}

const popupOf = (container: HTMLElement) => container.querySelector<HTMLElement>('.dialog-popup');
const confirmOf = (container: HTMLElement) => container.querySelector<HTMLElement>('.dialog-confirm');

async function dismissPopup(container: HTMLElement) {
  const later = Array.from(container.querySelectorAll<HTMLButtonElement>('.dialog-popup button')).find((button) => button.textContent === '稍後再說');
  if (later !== undefined) await click(later);
}

function deleteButton(container: HTMLElement, name: string): HTMLButtonElement {
  return container.querySelector(`button[aria-label="刪除 ${name}"]`) as HTMLButtonElement;
}

function confirmButtons(container: HTMLElement) {
  const buttons = Array.from((confirmOf(container) as HTMLElement).querySelectorAll<HTMLButtonElement>('button'));
  const byText = (label: string) => buttons.find((button) => button.textContent === label) as HTMLButtonElement;
  return { cancel: byText('取消'), confirm: byText('刪除'), close: confirmOf(container)?.querySelector('button[aria-label="關閉"]') as HTMLButtonElement };
}

// 按某一列的刪除圖示按鈕（先把焦點放上去，與使用者實際操作相同）並確認
async function openDelete(container: HTMLElement, name: string) {
  const trigger = deleteButton(container, name);
  trigger.focus();
  await click(trigger);
  return trigger;
}

async function confirmDelete(container: HTMLElement, name: string) {
  await openDelete(container, name);
  await click(confirmButtons(container).confirm);
}

const names = (container: HTMLElement) => Array.from(container.querySelectorAll('li .meal-name')).map((row) => row.textContent);
const badges = (container: HTMLElement) => Array.from(container.querySelectorAll('[data-testid="period-badge"]')).map((badge) => badge.textContent);
const shellInert = (container: HTMLElement) => container.querySelector('.app-shell')?.hasAttribute('inert');
const headerAdd = (container: HTMLElement) => container.querySelector('[data-testid="meal-list-panel"] button') as HTMLButtonElement;

// 午餐 5 個：蛋餅、鍋貼、飯糰、牛肉麵、滷肉飯
const LUNCH5 = [
  meal('1', '蛋餅', ['lunch']),
  meal('2', '鍋貼', ['lunch']),
  meal('3', '飯糰', ['lunch']),
  meal('4', '牛肉麵', ['lunch']),
  meal('5', '滷肉飯', ['lunch']),
];

test('每列有「刪除」按鈕；按下先出現確認框（不是直接刪）：標題、背景 inert、預設焦點在「取消」', async () => {
  withMeals(LUNCH5);
  const { container } = await open();
  expect(confirmOf(container)).toBeNull();
  expect(shellInert(container)).toBe(false);

  await openDelete(container, '鍋貼');
  expect(confirmOf(container)?.querySelector('h2')?.textContent).toBe('刪除「鍋貼」？');
  expect(confirmOf(container)?.getAttribute('role')).toBe('dialog');
  expect(shellInert(container)).toBe(true);
  expect(document.activeElement).toBe(confirmButtons(container).cancel);
  expect(deleteMeal).not.toHaveBeenCalled();
  expect(names(container)).toEqual(['蛋餅', '鍋貼', '飯糰', '牛肉麵', '滷肉飯']);
});

test.each([['取消'], ['✕'], ['Esc']])('以「%s」離開確認框：餐點仍在、不呼叫 deleteMeal、不跳窗，焦點回到那一列的刪除按鈕', async (how) => {
  withMeals(LUNCH5);
  const { container } = await open();
  const trigger = await openDelete(container, '鍋貼');
  const { cancel, close } = confirmButtons(container);

  if (how === '取消') await click(cancel);
  else if (how === '✕') await click(close);
  else await keydown(document.body, 'Escape');

  expect(confirmOf(container)).toBeNull();
  expect(shellInert(container)).toBe(false);
  expect(deleteMeal).not.toHaveBeenCalled();
  expect(popupOf(container)).toBeNull();
  expect(names(container)).toEqual(['蛋餅', '鍋貼', '飯糰', '牛肉麵', '滷肉飯']);
  expect(badges(container)).toEqual(['0', '5', '0', '0']);
  expect(document.activeElement).toBe(trigger);
});

test('確認框列出所屬時段，並以刪除前的各時段數量算出「刪除後剩幾個」', async () => {
  withMeals([
    meal('1', '漢堡', ['breakfast', 'latenight']),
    meal('2', '蛋餅', ['breakfast']),
    meal('3', '吐司', ['breakfast']),
    meal('4', '飯糰', ['breakfast']),
    meal('5', '鹹酥雞', ['lunch']),
  ]);
  const { container, tabs } = await open();
  await click(tabs[0]);
  await dismissPopup(container);
  await openDelete(container, '漢堡');
  const dialog = confirmOf(container) as HTMLElement;
  expect(Array.from(dialog.querySelectorAll('.confirm-tag')).map((tag) => tag.textContent)).toEqual(['早餐', '宵夜']);
  expect(Array.from(dialog.querySelectorAll('.confirm-line')).map((line) => line.textContent)).toEqual([
    '刪除後宵夜只剩 0 個，還差 3 個才能轉盤',
    '早餐會剩 3 個，仍可轉盤。',
  ]);
});

test('確認刪除：呼叫 deleteMeal(id)，餐點從它所屬的所有時段消失、計數與清單立即更新、確認框關閉背景恢復', async () => {
  withMeals([
    meal('1', '漢堡', ['breakfast', 'latenight']),
    meal('2', '蛋餅', ['breakfast']),
    meal('3', '吐司', ['breakfast']),
    meal('4', '飯糰', ['breakfast']),
    meal('5', '鹹酥雞', ['latenight']),
    meal('6', '滷味', ['latenight']),
    meal('7', '蚵仔煎', ['latenight']),
  ]);
  const { container, tabs } = await open();
  await click(tabs[0]);
  await dismissPopup(container);
  expect(badges(container)).toEqual(['4', '0', '0', '4']);

  await confirmDelete(container, '漢堡');

  expect(deleteMeal).toHaveBeenCalledTimes(1);
  expect(deleteMeal).toHaveBeenCalledWith('1');
  expect(confirmOf(container)).toBeNull();
  expect(shellInert(container)).toBe(false);
  expect(names(container)).toEqual(['蛋餅', '吐司', '飯糰']);
  expect(badges(container)).toEqual(['3', '0', '0', '3']);
  expect(container.querySelector('.meal-panel-subtitle')?.textContent).toBe('3 個・依新增時間排序');
  expect(container.textContent).not.toContain('漢堡'); // 轉盤扇區也沒有
  expect(popupOf(container)).toBeNull(); // 早餐仍有 3 個
  await click(tabs[3]);
  expect(names(container)).toEqual(['鹹酥雞', '滷味', '蚵仔煎']);
});

test('刪除失敗（main 沒有成功）：餐點與計數不變、確認框保持開啟，可以再按（失敗畫面屬 #19）', async () => {
  deleteMeal = vi.fn(async () => ({ ok: false, error: 'write-failed' }) as const);
  withMeals(LUNCH5);
  const { container } = await open();
  await confirmDelete(container, '鍋貼');

  expect(deleteMeal).toHaveBeenCalledTimes(1);
  expect(confirmOf(container)).not.toBeNull();
  expect(confirmButtons(container).confirm.disabled).toBe(false);
  expect(names(container)).toEqual(['蛋餅', '鍋貼', '飯糰', '牛肉麵', '滷肉飯']);
  expect(badges(container)).toEqual(['0', '5', '0', '0']);
  expect(popupOf(container)).toBeNull();

  await click(confirmButtons(container).confirm);
  expect(deleteMeal).toHaveBeenCalledTimes(2);
});

test('轉動中：所有刪除按鈕停用，按了也不會出現確認框；轉盤停下後恢復', async () => {
  withMeals(LUNCH5);
  const { container } = await open();
  const allDisabled = () => Array.from(container.querySelectorAll<HTMLButtonElement>('li button[aria-label^="刪除 "]')).map((button) => button.disabled);
  expect(allDisabled()).toEqual([false, false, false, false, false]);

  await click(container.querySelector('.spin-button') as HTMLButtonElement);
  expect(allDisabled()).toEqual([true, true, true, true, true]);
  await click(deleteButton(container, '鍋貼'));
  expect(confirmOf(container)).toBeNull();

  await endTransition(container.querySelector('.wheel-disc') as HTMLElement);
  expect(allDisabled()).toEqual([false, false, false, false, false]);
});

// ---------- 刪除成功後的焦點（U-04，契約 §7.8） ----------

test('刪除中間一列：焦點到原位置的下一列「刪除」；再刪最後一列：到上一列「刪除」', async () => {
  withMeals(LUNCH5);
  const { container } = await open();

  await confirmDelete(container, '鍋貼');
  expect(names(container)).toEqual(['蛋餅', '飯糰', '牛肉麵', '滷肉飯']);
  expect(document.activeElement).toBe(deleteButton(container, '飯糰'));

  await confirmDelete(container, '滷肉飯');
  expect(names(container)).toEqual(['蛋餅', '飯糰', '牛肉麵']);
  expect(document.activeElement).toBe(deleteButton(container, '牛肉麵'));
});

test('刪除第一列：焦點到新的第一列（原位置的下一列）', async () => {
  withMeals(LUNCH5);
  const { container } = await open();
  await confirmDelete(container, '蛋餅');
  expect(document.activeElement).toBe(deleteButton(container, '鍋貼'));
});

test('刪除清單唯一的一列：焦點到清單標題的「新增餐點」；刪除前就不足 3 個（1 → 0）不跳窗', async () => {
  withMeals([meal('1', '鹹酥雞', ['latenight'])]);
  const { container, tabs } = await open();
  await click(tabs[3]);
  await dismissPopup(container); // 宵夜只有 1 個：切過來時依規則 1 跳窗，關掉
  expect(names(container)).toEqual(['鹹酥雞']);

  await confirmDelete(container, '鹹酥雞');

  expect(names(container)).toEqual([]);
  expect(badges(container)).toEqual(['0', '0', '0', '0']);
  expect(popupOf(container)).toBeNull();
  expect(document.activeElement).toBe(headerAdd(container));
});

test('刪除成功後焦點移動只做一次：之後別的操作（新增）不會被拉回刪除按鈕', async () => {
  withMeals(LUNCH5);
  const { container } = await open();
  await confirmDelete(container, '鍋貼');
  expect(document.activeElement).toBe(deleteButton(container, '飯糰'));

  const trigger = headerAdd(container);
  trigger.focus();
  await click(trigger);
  const dialog = container.querySelector('[role="dialog"]') as HTMLElement;
  await type(dialog.querySelector('input[type="text"]') as HTMLInputElement, '燒餅');
  await click(dialog.querySelector('button[type="submit"]') as HTMLButtonElement);
  expect(document.activeElement).toBe(trigger);
});

// ---------- 刪除造成目前時段不足：立即跳窗（規則 2，AC-6） ----------

const BREAKFAST3 = [meal('1', '蛋餅', ['breakfast']), meal('2', '飯糰', ['breakfast']), meal('3', '三明治', ['breakfast'])];

async function openBreakfast(extra: Meal[] = []) {
  withMeals([...BREAKFAST3, ...extra]);
  const opened = await open();
  await click(opened.tabs[0]);
  await dismissPopup(opened.container);
  return opened;
}

test('目前時段刪除前剛好 3 個、刪除後 2 個：立即跳出「早餐還不能轉盤」，焦點先進彈窗，背景 inert', async () => {
  const { container } = await openBreakfast();
  await confirmDelete(container, '飯糰');

  expect(confirmOf(container)).toBeNull();
  const popup = popupOf(container) as HTMLElement;
  expect(popup.querySelector('h2')?.textContent).toBe('早餐還不能轉盤');
  expect(popup.querySelector('.popup-text')?.textContent).toContain('早餐目前有 2 個餐點');
  expect(popup.contains(document.activeElement)).toBe(true);
  expect(shellInert(container)).toBe(true);
  expect(badges(container)).toEqual(['2', '0', '0', '0']);
});

test.each([['稍後再說'], ['✕'], ['Esc']])('刪除造成跳窗後以「%s」關閉：焦點在相鄰列的「刪除」（中間列取下一列、最後一列取上一列）', async (how) => {
  async function closePopup(container: HTMLElement) {
    const popup = popupOf(container) as HTMLElement;
    if (how === '稍後再說') await click(Array.from(popup.querySelectorAll('button')).find((button) => button.textContent === '稍後再說') as HTMLButtonElement);
    else if (how === '✕') await click(popup.querySelector('button[aria-label="關閉"]') as HTMLButtonElement);
    else await keydown(document.body, 'Escape');
    expect(popupOf(container)).toBeNull();
  }

  const middle = await openBreakfast();
  await confirmDelete(middle.container, '飯糰');
  await closePopup(middle.container);
  expect(document.activeElement).toBe(deleteButton(middle.container, '三明治'));
  await mounted?.unmount();
  mounted = undefined;

  const last = await openBreakfast();
  await confirmDelete(last.container, '三明治');
  await closePopup(last.container);
  expect(document.activeElement).toBe(deleteButton(last.container, '飯糰'));
});

test('不受「只跳一次」限制：這個時段已經跳過窗，補回 3 個後再刪一次，仍立即跳窗', async () => {
  let next = 0;
  addMeal = vi.fn(async (name, periods) => ({ ok: true, meal: meal(`new-${(next += 1)}`, name, periods) }));
  const { container } = await openBreakfast();
  await confirmDelete(container, '飯糰');
  expect(popupOf(container)).not.toBeNull();
  await dismissPopup(container);

  const trigger = headerAdd(container);
  await click(trigger);
  const dialog = container.querySelector('[role="dialog"]') as HTMLElement;
  await type(dialog.querySelector('input[type="text"]') as HTMLInputElement, '燒餅');
  await click(dialog.querySelector('button[type="submit"]') as HTMLButtonElement);
  expect(badges(container)[0]).toBe('3');
  expect(popupOf(container)).toBeNull();

  await confirmDelete(container, '燒餅');
  expect(popupOf(container)?.querySelector('h2')?.textContent).toBe('早餐還不能轉盤');
});

test('跳窗後按彈窗的「新增〇〇餐點」：焦點交給新增表單，關閉表單後到結果區的按鈕，不被拉回刪除按鈕', async () => {
  const { container } = await openBreakfast();
  await confirmDelete(container, '飯糰');
  const add = Array.from((popupOf(container) as HTMLElement).querySelectorAll('button')).find((button) => button.textContent === '新增早餐餐點') as HTMLButtonElement;
  await click(add);

  expect(popupOf(container)).toBeNull();
  const dialog = container.querySelector('[role="dialog"]') as HTMLElement;
  expect(dialog.querySelector('h2')?.textContent).toBe('新增餐點');
  expect(dialog.contains(document.activeElement)).toBe(true);

  await keydown(document.body, 'Escape');
  expect(document.activeElement).toBe(container.querySelector('.not-enough-add'));
});

test('跳窗之後別的時候開的彈窗不沿用刪除的焦點：切到不足的時段跳窗，關閉後回到使用者點的分頁', async () => {
  const { container, tabs } = await openBreakfast([meal('4', '鍋貼', ['dinner'])]);
  await confirmDelete(container, '飯糰');
  await dismissPopup(container);

  tabs[2].focus();
  await click(tabs[2]); // 晚餐 1 個：第一次切到，依規則 1 跳窗
  expect(popupOf(container)?.querySelector('h2')?.textContent).toBe('晚餐還不能轉盤');
  await keydown(document.body, 'Escape');
  expect(document.activeElement).toBe(tabs[2]);
});

test('刪除其他時段也有的餐點：目前時段仍足夠就不跳窗，即使另一個時段因此不足（只有目前時段才跳窗）', async () => {
  const { container } = await openBreakfast([meal('4', '漢堡', ['breakfast', 'lunch']), meal('5', '牛肉麵', ['lunch']), meal('6', '滷肉飯', ['lunch'])]);
  expect(badges(container)).toEqual(['4', '3', '0', '0']);
  await confirmDelete(container, '漢堡');
  expect(popupOf(container)).toBeNull();
  expect(badges(container)).toEqual(['3', '2', '0', '0']);
});

test('刪除之後目前時段仍有 4 個以上：不跳窗', async () => {
  withMeals(LUNCH5);
  const { container } = await open();
  await confirmDelete(container, '鍋貼');
  expect(popupOf(container)).toBeNull();
  expect(badges(container)).toEqual(['0', '4', '0', '0']);
});

test('刪除前目前時段 3 個、刪到 2 個後，再刪到 1 個：不會再跳（刪除前已經不足）', async () => {
  const { container } = await openBreakfast();
  await confirmDelete(container, '飯糰');
  await dismissPopup(container);
  await confirmDelete(container, '蛋餅');
  expect(popupOf(container)).toBeNull();
  expect(badges(container)).toEqual(['1', '0', '0', '0']);
  expect(document.activeElement).toBe(deleteButton(container, '三明治'));
});
