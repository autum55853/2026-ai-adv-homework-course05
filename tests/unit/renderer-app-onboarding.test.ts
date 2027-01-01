// @vitest-environment jsdom
// App 與首次使用引導的整合（Issue #21）：何時自動顯示、結束後記錄完成、不跳不足彈窗、從「操作引導」重看。
// 引導本身的畫面與版面在 renderer-onboarding-guide.test.ts。
import { act, createElement } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { App } from '../../src/renderer/App';
import type { Meal, MealsState } from '../../src/shared/hunger-api';
import type { Mounted } from './support/render';
import { click, keydown, mount, type } from './support/render';

let mounted: Mounted | undefined;
let initial: { meals: MealsState; onboardingCompleted: boolean };
let completeOnboarding: ReturnType<typeof vi.fn>;

const meal = (id: string, name: string, periods: Meal['periods']): Meal => ({ id, name, periods, createdAt: '2026-12-25T12:00:00+08:00' });
const LUNCH = [meal('1', '牛肉麵', ['lunch']), meal('2', '滷肉飯', ['lunch']), meal('3', '排骨飯', ['lunch'])];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 23, 12, 0)); // 午餐
  initial = { meals: { status: 'ok', meals: [] }, onboardingCompleted: false };
  completeOnboarding = vi.fn(async () => ({ ok: true }));
  window.hunger = {
    getInitialState: async () => ({ ok: true, ...initial }),
    addMeal: async (name, periods) => ({ ok: true, meal: meal('new-1', name, periods) }),
    completeOnboarding: () => completeOnboarding() as ReturnType<typeof window.hunger.completeOnboarding>,
  };
  window.matchMedia = vi.fn(() => ({ matches: false })) as unknown as typeof window.matchMedia;
});

afterEach(async () => {
  await mounted?.unmount();
  mounted = undefined;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

async function open(): Promise<HTMLElement> {
  mounted = await mount(createElement(App));
  return mounted.container;
}

const guideCard = (container: HTMLElement) => container.querySelector('.guide-card') as HTMLElement | null;
const shellInert = (container: HTMLElement) => (container.querySelector('.app-shell') as HTMLElement).hasAttribute('inert');
const popup = (container: HTMLElement) => container.querySelector('.dialog-popup');
const addDialog = (container: HTMLElement) => container.querySelector('.dialog:not(.dialog-popup)');
const tab = (container: HTMLElement, index: number) => container.querySelectorAll<HTMLButtonElement>('[role="tab"]')[index];
const guideButton = (container: HTMLElement) => container.querySelector('.guide-button') as HTMLButtonElement;
const guideAction = (container: HTMLElement, name: string) =>
  Array.from((guideCard(container) as HTMLElement).querySelectorAll('button')).find((button) => button.textContent === name) as HTMLButtonElement;

test('引導未完成且餐點庫是空的：自動顯示第 1 步，背景 inert，不為目前時段跳不足彈窗，也還沒有記錄完成', async () => {
  const container = await open();

  expect(guideCard(container)).not.toBeNull();
  expect(guideCard(container)?.querySelector('.guide-pill')?.textContent).toBe('1／3');
  expect(shellInert(container)).toBe(true);
  expect(popup(container)).toBeNull();
  expect(tab(container, 1).getAttribute('aria-selected')).toBe('true'); // 12:00 預選午餐
  expect(completeOnboarding).not.toHaveBeenCalled();
});

test.each([
  ['引導已完成、餐點庫是空的', { meals: { status: 'ok', meals: [] }, onboardingCompleted: true } as typeof initial],
  ['引導未完成但餐點庫已有餐點（例如設定檔損毀）', { meals: { status: 'ok', meals: LUNCH }, onboardingCompleted: false } as typeof initial],
])('%s：不自動顯示引導', async (_title, state) => {
  initial = state;
  const container = await open();
  expect(guideCard(container)).toBeNull();
  expect(shellInert(container)).toBe(popup(container) !== null);
});

test('引導已完成、餐點庫是空的：照常為目前時段跳不足彈窗（規則 1）', async () => {
  initial = { meals: { status: 'ok', meals: [] }, onboardingCompleted: true };
  const container = await open();
  expect(popup(container)?.querySelector('h2')?.textContent).toBe('午餐還不能轉盤');
});

test('引導未完成但餐點庫有餐點、目前時段不足：照常跳不足彈窗，不顯示引導', async () => {
  initial = { meals: { status: 'ok', meals: [LUNCH[0]] }, onboardingCompleted: false };
  const container = await open();
  expect(guideCard(container)).toBeNull();
  expect(popup(container)?.querySelector('h2')?.textContent).toBe('午餐還不能轉盤');
});

test('「略過引導」：記錄完成、引導消失、背景恢復，不開新增表單、不跳彈窗，各時段都「還差 3 個」', async () => {
  const container = await open();
  await click(guideAction(container, '略過引導'));

  expect(completeOnboarding).toHaveBeenCalledTimes(1);
  expect(guideCard(container)).toBeNull();
  expect(shellInert(container)).toBe(false);
  expect(addDialog(container)).toBeNull();
  expect(popup(container)).toBeNull();
  expect(container.querySelector('.not-enough-need')?.textContent).toBe('還差 3 個');
  expect(Array.from(container.querySelectorAll('[data-testid="period-badge"]')).map((badge) => badge.textContent)).toEqual(['0', '0', '0', '0']);
});

test('Esc 等同「略過引導」，同樣記錄完成', async () => {
  const container = await open();
  await keydown(document.body, 'Escape');

  expect(completeOnboarding).toHaveBeenCalledTimes(1);
  expect(guideCard(container)).toBeNull();
  expect(addDialog(container)).toBeNull();
  expect(document.activeElement).toBe(tab(container, 1)); // 沒有觸發元素：焦點回到選中的分頁
});

test('第 3 步「開始新增餐點」：記錄完成、開啟新增表單並預勾目前時段，不為目前時段跳窗', async () => {
  const container = await open();
  await click(guideAction(container, '下一步'));
  await click(guideAction(container, '下一步'));
  await click(guideAction(container, '開始新增餐點'));

  expect(completeOnboarding).toHaveBeenCalledTimes(1);
  expect(guideCard(container)).toBeNull();
  const dialog = addDialog(container) as HTMLElement;
  expect(dialog.querySelector('h2')?.textContent).toBe('新增餐點');
  const checked = Array.from(dialog.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'))
    .filter((box) => box.checked)
    .map((box) => box.parentElement?.textContent);
  expect(checked).toEqual(['午餐']);
  expect(popup(container)).toBeNull();

  // 取消表單之後也不跳窗
  const cancel = Array.from(dialog.querySelectorAll('button')).find((button) => button.textContent === '取消') as HTMLElement;
  await click(cancel);
  expect(popup(container)).toBeNull();
});

test('引導結束後：目前時段不再跳窗（切走再切回也一樣），切到其他不足的時段仍依規則 1 跳窗一次', async () => {
  const container = await open();
  await click(guideAction(container, '略過引導'));

  await click(tab(container, 0)); // 早餐，0 個
  expect(popup(container)?.querySelector('h2')?.textContent).toBe('早餐還不能轉盤');
  await click(Array.from((popup(container) as HTMLElement).querySelectorAll('button')).find((b) => b.textContent === '稍後再說') as HTMLElement);

  await click(tab(container, 1)); // 回到午餐：引導已說明過，不跳窗
  expect(popup(container)).toBeNull();
  await click(tab(container, 0)); // 早餐這次開啟已經跳過，不再跳
  expect(popup(container)).toBeNull();
});

test('完成記錄失敗：不擋使用者，引導照樣關閉', async () => {
  completeOnboarding.mockResolvedValue({ ok: false, error: 'write-failed' });
  const container = await open();
  await click(guideAction(container, '略過引導'));
  expect(guideCard(container)).toBeNull();
  expect(shellInert(container)).toBe(false);
});

// 可手動放行的 completeOnboarding：模擬 Windows 上較慢的寫檔（L-023）
function holdCompletion() {
  let release!: (result: { ok: boolean; error?: string }) => void;
  completeOnboarding.mockImplementation(() => new Promise((resolve) => (release = resolve)));
  return (result: { ok: boolean; error?: string } = { ok: true }) => release(result);
}

test('記錄完成還沒回來之前引導不關（畫面上引導消失 = 旗標已落地）；回來之後才關', async () => {
  const release = holdCompletion();
  const container = await open();
  await click(guideAction(container, '略過引導'));

  expect(completeOnboarding).toHaveBeenCalledTimes(1);
  expect(guideCard(container)).not.toBeNull();
  expect(shellInert(container)).toBe(true);

  await act(async () => release());
  expect(guideCard(container)).toBeNull();
  expect(shellInert(container)).toBe(false);
});

test('等待記錄完成時重複結束（再按、Esc）：只記錄一次', async () => {
  const release = holdCompletion();
  const container = await open();
  await click(guideAction(container, '略過引導'));
  await click(guideAction(container, '略過引導'));
  await keydown(document.body, 'Escape');
  expect(completeOnboarding).toHaveBeenCalledTimes(1);

  await act(async () => release());
  expect(guideCard(container)).toBeNull();
});

test('等待記錄完成時按「開始新增餐點」：記錄回來後才開新增表單', async () => {
  const release = holdCompletion();
  const container = await open();
  await click(guideAction(container, '下一步'));
  await click(guideAction(container, '下一步'));
  await click(guideAction(container, '開始新增餐點'));
  expect(addDialog(container)).toBeNull();

  await act(async () => release());
  expect(guideCard(container)).toBeNull();
  expect(addDialog(container)).not.toBeNull();
});

test('記錄時拋出例外（IPC 失敗）：不擋使用者，引導照樣關閉，之後重看再結束還能再記錄', async () => {
  completeOnboarding.mockRejectedValueOnce(new Error('ipc failed'));
  const container = await open();
  await click(guideAction(container, '略過引導'));
  expect(guideCard(container)).toBeNull();
  expect(shellInert(container)).toBe(false);

  await click(guideButton(container));
  await click(guideAction(container, '略過引導'));
  expect(completeOnboarding).toHaveBeenCalledTimes(2);
  expect(guideCard(container)).toBeNull();
});

test('頁首「操作引導」：隨時重看，從第 1 步開始；餐點庫有餐點也可以', async () => {
  initial = { meals: { status: 'ok', meals: LUNCH }, onboardingCompleted: true };
  const container = await open();
  expect(guideCard(container)).toBeNull();

  guideButton(container).focus(); // 真的點擊按鈕時焦點會在按鈕上（jsdom 的 click() 不會移動焦點）
  await click(guideButton(container));
  expect(guideCard(container)?.querySelector('.guide-pill')?.textContent).toBe('1／3');
  expect(shellInert(container)).toBe(true);
  await click(guideAction(container, '下一步'));
  expect(guideCard(container)?.querySelector('.guide-pill')?.textContent).toBe('2／3');

  // 結束後再按一次：又從第 1 步開始
  await click(guideAction(container, '略過引導'));
  expect(document.activeElement).toBe(guideButton(container)); // 焦點回到觸發的按鈕
  await click(guideButton(container));
  expect(guideCard(container)?.querySelector('.guide-pill')?.textContent).toBe('1／3');
});

test('重看並結束：不觸發不足彈窗（規則 1 只在切到或開啟時判斷）', async () => {
  initial = { meals: { status: 'ok', meals: LUNCH }, onboardingCompleted: true };
  const container = await open();
  await click(guideButton(container));
  await click(guideAction(container, '略過引導'));
  expect(popup(container)).toBeNull();

  // 餐點庫是空的時也一樣：先把開啟時的彈窗關掉，重看並結束後不會再跳
  await mounted?.unmount();
  initial = { meals: { status: 'ok', meals: [] }, onboardingCompleted: true };
  const second = await open();
  await click(Array.from((popup(second) as HTMLElement).querySelectorAll('button')).find((b) => b.textContent === '稍後再說') as HTMLElement);
  await click(guideButton(second));
  await click(guideAction(second, '略過引導'));
  expect(popup(second)).toBeNull();
});

test('重看時按「開始新增餐點」：開啟新增表單；完成已記錄，仍會再呼叫（main 端已完成就不重寫）', async () => {
  initial = { meals: { status: 'ok', meals: LUNCH }, onboardingCompleted: true };
  const container = await open();
  await click(guideButton(container));
  await click(guideAction(container, '下一步'));
  await click(guideAction(container, '下一步'));
  await click(guideAction(container, '開始新增餐點'));
  expect(addDialog(container)).not.toBeNull();
  expect(completeOnboarding).toHaveBeenCalledTimes(1);
});

test('轉盤轉動中「操作引導」停用，按不了', async () => {
  initial = { meals: { status: 'ok', meals: LUNCH }, onboardingCompleted: true };
  const container = await open();
  await click(container.querySelector('.spin-button') as HTMLElement);
  expect(guideButton(container).disabled).toBe(true);
  await click(guideButton(container));
  expect(guideCard(container)).toBeNull();
});

// ---------- 由第 3 步「開始新增餐點」開啟的新增表單關閉後的焦點（Issue #37，契約 §7.10） ----------
// 說明卡（觸發按鈕所在處）已隨引導結束而消失，所以表單關閉後焦點落在清單標題的「新增餐點」；
// 不論時段是否不足、這次新增是否補到 3 個，都不落在結果區的「新增〇〇餐點」或轉盤按鈕。

const listAdd = () => document.querySelector('[data-testid="meal-list-panel"] button') as HTMLButtonElement;
const resultAdd = () => document.querySelector<HTMLButtonElement>('.not-enough-add');
const spinButton = () => document.querySelector('.spin-button') as HTMLButtonElement;
const formOf = (container: HTMLElement) => addDialog(container) as HTMLElement;
const formButton = (container: HTMLElement, name: string) =>
  Array.from(formOf(container).querySelectorAll('button')).find((button) => button.textContent === name || button.getAttribute('aria-label') === name) as HTMLButtonElement;

// 走到第 3 步按「開始新增餐點」，新增表單開啟
async function walkToForm(container: HTMLElement) {
  await click(guideAction(container, '下一步'));
  await click(guideAction(container, '下一步'));
  await click(guideAction(container, '開始新增餐點'));
  expect(addDialog(container)).not.toBeNull();
}

// 重看情境：先把焦點放在頁首「操作引導」（與實際點擊相同），再走到表單
async function reopenToForm(container: HTMLElement) {
  guideButton(container).focus();
  await click(guideButton(container));
  await walkToForm(container);
}

test.each([
  ['取消', async (container: HTMLElement) => click(formButton(container, '取消'))],
  ['Esc', async () => keydown(document.body, 'Escape')],
  ['✕', async (container: HTMLElement) => click(formButton(container, '關閉'))],
])('第一次引導開啟的新增表單以「%s」關閉：沒有新增，焦點在清單標題的「新增餐點」，不在結果區', async (_how, close) => {
  const addMeal = vi.fn();
  window.hunger.addMeal = addMeal;
  const container = await open();
  await walkToForm(container);
  await close(container);

  expect(addDialog(container)).toBeNull();
  expect(addMeal).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(listAdd());
  expect(document.activeElement).not.toBe(resultAdd());
  expect(container.querySelector('.not-enough-need')?.textContent).toBe('還差 3 個');
});

test('第一次引導開啟的新增表單新增成功（變 1 個）：焦點在清單標題的「新增餐點」，不在結果區的「新增午餐餐點」', async () => {
  const container = await open();
  await walkToForm(container);
  await type(formOf(container).querySelector('input[type="text"]') as HTMLInputElement, '蛋炒飯');
  await click(formOf(container).querySelector('button[type="submit"]') as HTMLButtonElement);

  expect(addDialog(container)).toBeNull();
  expect(document.activeElement).toBe(listAdd());
  expect(document.activeElement).not.toBe(resultAdd());
  expect(container.querySelector('.not-enough-need')?.textContent).toBe('還差 2 個');
});

test.each([
  ['取消', async (container: HTMLElement) => click(formButton(container, '取消'))],
  ['Esc', async () => keydown(document.body, 'Escape')],
  ['✕', async (container: HTMLElement) => click(formButton(container, '關閉'))],
])('重看引導開啟的新增表單以「%s」關閉：焦點在清單標題的「新增餐點」', async (_how, close) => {
  initial = { meals: { status: 'ok', meals: LUNCH }, onboardingCompleted: true };
  const container = await open();
  await reopenToForm(container);
  await close(container);

  expect(addDialog(container)).toBeNull();
  expect(document.activeElement).toBe(listAdd());
});

test('重看引導開啟的新增表單新增成功、午餐仍足夠：焦點在清單標題的「新增餐點」', async () => {
  initial = { meals: { status: 'ok', meals: LUNCH }, onboardingCompleted: true };
  const container = await open();
  await reopenToForm(container);
  await type(formOf(container).querySelector('input[type="text"]') as HTMLInputElement, '蛋炒飯');
  await click(formOf(container).querySelector('button[type="submit"]') as HTMLButtonElement);

  expect(addDialog(container)).toBeNull();
  expect(document.activeElement).toBe(listAdd());
});

test('重看引導開啟的新增表單新增成功、午餐 2 個補到 3 個：焦點在清單標題的「新增餐點」，不在可以按的「轉盤！」', async () => {
  initial = { meals: { status: 'ok', meals: LUNCH.slice(0, 2) }, onboardingCompleted: true };
  const container = await open();
  await click((popup(container) as HTMLElement).querySelectorAll('button')[0]); // 開啟時的不足彈窗：「稍後再說」
  await reopenToForm(container);
  await type(formOf(container).querySelector('input[type="text"]') as HTMLInputElement, '蛋炒飯');
  await click(formOf(container).querySelector('button[type="submit"]') as HTMLButtonElement);

  expect(resultAdd()).toBeNull();
  expect(spinButton().disabled).toBe(false);
  expect(document.activeElement).toBe(listAdd());
  expect(document.activeElement).not.toBe(spinButton());
});

test('重看引導開啟的新增表單新增成功、午餐 1 個仍不足：焦點在清單標題的「新增餐點」，不在結果區的「新增午餐餐點」', async () => {
  initial = { meals: { status: 'ok', meals: LUNCH.slice(0, 1) }, onboardingCompleted: true };
  const container = await open();
  await click((popup(container) as HTMLElement).querySelectorAll('button')[0]);
  await reopenToForm(container);
  await type(formOf(container).querySelector('input[type="text"]') as HTMLInputElement, '蛋炒飯');
  await click(formOf(container).querySelector('button[type="submit"]') as HTMLButtonElement);

  expect(resultAdd()).not.toBeNull();
  expect(container.querySelector('.not-enough-need')?.textContent).toBe('還差 1 個');
  expect(document.activeElement).toBe(listAdd());
  expect(document.activeElement).not.toBe(resultAdd());
});

test('引導開啟的表單撞名儲存、沒有造成不足：焦點在清單標題的「新增餐點」', async () => {
  const noodles = meal('4', '炒麵', ['dinner']);
  initial = { meals: { status: 'ok', meals: [...LUNCH, noodles] }, onboardingCompleted: true };
  window.hunger.updateMealPeriods = async (id, periods) => ({ ok: true, meal: { ...noodles, id, periods } });
  const container = await open();
  await reopenToForm(container);
  await type(formOf(container).querySelector('input[type="text"]') as HTMLInputElement, '炒麵');
  expect(formOf(container).querySelector('h2')?.textContent).toBe('修改既有餐點');
  await click(formOf(container).querySelector('button[type="submit"]') as HTMLButtonElement);

  expect(addDialog(container)).toBeNull();
  expect(popup(container)).toBeNull();
  expect(document.activeElement).toBe(listAdd());
});

test('引導開啟的表單撞名儲存造成不足彈窗：焦點先留在彈窗，彈窗關閉後落在清單標題的「新增餐點」（依 #18）', async () => {
  const braised = meal('4', '滷肉飯', ['lunch', 'dinner']);
  const others = [meal('5', '牛肉麵', ['lunch']), meal('6', '鍋貼', ['lunch'])];
  initial = { meals: { status: 'ok', meals: [braised, ...others] }, onboardingCompleted: true };
  window.hunger.updateMealPeriods = async (id, periods) => ({ ok: true, meal: { ...braised, id, periods } });
  const container = await open();
  await reopenToForm(container);
  await type(formOf(container).querySelector('input[type="text"]') as HTMLInputElement, '滷肉飯');
  await click(formOf(container).querySelectorAll<HTMLInputElement>('input[type="checkbox"]')[1]); // 取消午餐
  await click(formOf(container).querySelector('button[type="submit"]') as HTMLButtonElement);

  const dialog = popup(container) as HTMLElement;
  expect(dialog.querySelector('h2')?.textContent).toBe('午餐還不能轉盤');
  expect(dialog.contains(document.activeElement)).toBe(true); // 不被清單標題搶走

  await click(Array.from(dialog.querySelectorAll('button')).find((button) => button.textContent === '稍後再說') as HTMLElement);
  expect(popup(container)).toBeNull();
  expect(document.activeElement).toBe(listAdd());
});

test('引導開啟的表單按「帶我去看」關閉：焦點在清單標題的「新增餐點」', async () => {
  const braised = meal('4', '滷肉飯', ['lunch', 'dinner']);
  initial = { meals: { status: 'ok', meals: [...LUNCH, braised] }, onboardingCompleted: true };
  Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: () => undefined });
  const container = await open();
  await reopenToForm(container);
  await type(formOf(container).querySelector('input[type="text"]') as HTMLInputElement, '滷肉飯');
  await click(formOf(container).querySelector('.existing-notice button') as HTMLButtonElement);
  Reflect.deleteProperty(Element.prototype, 'scrollIntoView');

  expect(addDialog(container)).toBeNull();
  expect(document.activeElement).toBe(listAdd());
});

test('不是由引導開啟的表單不受影響：從結果區的「新增午餐餐點」開的表單，取消後焦點仍到結果區', async () => {
  initial = { meals: { status: 'ok', meals: LUNCH.slice(0, 1) }, onboardingCompleted: true };
  const container = await open();
  await click((popup(container) as HTMLElement).querySelectorAll('button')[0]);
  await reopenToForm(container); // 先經引導開一次再取消，確認旗標不會殘留
  await click(formButton(container, '取消'));
  expect(document.activeElement).toBe(listAdd());

  (resultAdd() as HTMLButtonElement).focus();
  await click(resultAdd() as HTMLButtonElement);
  await click(formButton(container, '取消'));
  expect(document.activeElement).toBe(resultAdd());
});
