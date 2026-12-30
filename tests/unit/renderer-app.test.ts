// @vitest-environment jsdom
import { act, createElement } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { App } from '../../src/renderer/App';
import type { ApiResult, HungerApi, Meal, MealsState } from '../../src/shared/hunger-api';
import type { Mounted } from './support/render';
import { click, keydown, mount, type } from './support/render';

let mounted: Mounted | undefined;

const meal = (id: string, name: string, periods: Meal['periods']): Meal => ({ id, name, periods, createdAt: '2026-12-25T12:00:00+08:00' });

// window.hunger 的假實作：getInitialState 回傳 state，addMeal 預設成功並回傳新餐點
let state: ApiResult<{ meals: MealsState }>;
let addMeal: HungerApi['addMeal'];

// 只假造 Date：保留真實計時器，React 的 act() 才不會卡住
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  state = { ok: true, meals: { status: 'ok', meals: [] } };
  addMeal = vi.fn(async (name, periods) => ({ ok: true, meal: meal('new-1', name, periods) }));
  window.hunger = { getInitialState: async () => state, addMeal: (name, periods) => addMeal(name, periods) };
});

afterEach(async () => {
  await mounted?.unmount();
  mounted = undefined;
  vi.useRealTimers();
});

async function openAt(hour: number, minute: number) {
  vi.setSystemTime(new Date(2026, 11, 23, hour, minute));
  mounted = await mount(createElement(App));
  const tabs = Array.from(mounted.container.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
  return { container: mounted.container, tabs };
}

function selectedTabLabels(tabs: HTMLElement[]): string[] {
  return tabs.filter((tab) => tab.getAttribute('aria-selected') === 'true').map((tab) => tab.textContent?.slice(0, 2) ?? '');
}

test('頁首左側顯示品牌圖示、「Hunger」與副標「現在吃什麼」', async () => {
  const { container } = await openAt(12, 0);

  const brand = container.querySelector('.brand');
  expect(brand?.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true'); // 裝飾用圖示，不讀出
  expect(brand?.textContent).toBe('Hunger現在吃什麼');
  expect(container.querySelector('h1')?.textContent).toBe('Hunger');
});

test('頁首依序為品牌、時段分頁、「操作引導」按鈕（暫時沒有動作）', async () => {
  const { container } = await openAt(12, 0);

  const header = container.querySelector('header');
  expect(Array.from(header?.children ?? []).map((child) => child.className)).toEqual([
    'brand',
    'period-tabs',
    'control guide-button',
  ]);
  const guide = container.querySelector<HTMLButtonElement>('.guide-button');
  expect(guide?.tagName).toBe('BUTTON');
  expect(guide?.getAttribute('type')).toBe('button');
  expect(guide?.textContent).toBe('操作引導');
  expect(guide?.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
});

test.each([
  [5, 0, '早餐'],
  [10, 29, '早餐'],
  [10, 30, '午餐'],
  [14, 59, '午餐'],
  [15, 0, '晚餐'],
  [20, 59, '晚餐'],
  [21, 0, '宵夜'],
  [4, 59, '宵夜'],
  [0, 0, '宵夜'],
])('%i:%i 開啟時預選「%s」，清單標題跟著顯示', async (hour, minute, label) => {
  const { container, tabs } = await openAt(hour, minute);

  expect(selectedTabLabels(tabs)).toEqual([label]);
  expect(container.querySelector('h2')?.textContent).toBe(`${label}的餐點`);
});

test('點擊其他分頁後，該分頁變成選中、清單標題改為該時段', async () => {
  const { container, tabs } = await openAt(12, 0);
  expect(selectedTabLabels(tabs)).toEqual(['午餐']);

  await click(tabs[3]);

  expect(selectedTabLabels(tabs)).toEqual(['宵夜']);
  expect(container.querySelector('h2')?.textContent).toBe('宵夜的餐點');
});

test('方向鍵到頭循環只移動焦點，Enter 才選取', async () => {
  const { container, tabs } = await openAt(12, 0);

  tabs[3].focus();
  await keydown(tabs[3], 'ArrowRight');
  expect(document.activeElement).toBe(tabs[0]);
  expect(selectedTabLabels(tabs)).toEqual(['午餐']);
  expect(container.querySelector('h2')?.textContent).toBe('午餐的餐點');

  // 瀏覽器會把 Enter／Space 轉成 button 的 click；jsdom 不會，所以這裡直接 click 代表選取
  await click(tabs[0]);
  expect(selectedTabLabels(tabs)).toEqual(['早餐']);
});

test('四個時段目前都是 0 個餐點：徽章為錯誤樣式，清單顯示空狀態', async () => {
  const { container, tabs } = await openAt(12, 0);

  for (const tab of tabs) {
    const badge = tab.querySelector('[data-testid="period-badge"]');
    expect(badge?.textContent).toBe('0');
    expect(badge?.classList.contains('badge-error')).toBe(true);
    expect(badge?.querySelector('svg')).not.toBeNull();
  }
  expect(container.textContent).toContain('0 個・依新增時間排序');
  expect(container.textContent).toContain('這個時段還沒有餐點');
});

test('App 開著時間走過時段邊界，不會自動切換（14:50 開啟停在午餐，15:01 仍是午餐）', async () => {
  const { container, tabs } = await openAt(14, 50);
  expect(selectedTabLabels(tabs)).toEqual(['午餐']);

  vi.setSystemTime(new Date(2026, 11, 23, 15, 1));
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50)); // 給任何計時器或更新一點真實時間
  });

  expect(selectedTabLabels(tabs)).toEqual(['午餐']);
  expect(container.querySelector('h2')?.textContent).toBe('午餐的餐點');
});

function badges(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll('[data-testid="period-badge"]')).map((badge) => badge.textContent ?? '');
}

function rows(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll('li')).map((row) => row.textContent ?? '');
}

function addButton(container: HTMLElement): HTMLButtonElement {
  return container.querySelector('[data-testid="meal-list-panel"] button') as HTMLButtonElement;
}

test('餐點庫載入完成前不顯示主畫面', async () => {
  let resolve: (value: ApiResult<{ meals: MealsState }>) => void = () => undefined;
  window.hunger.getInitialState = () => new Promise((done) => (resolve = done));
  mounted = await mount(createElement(App));
  expect(mounted.container.querySelector('[role="tab"]')).toBeNull();
  expect(mounted.container.childElementCount).toBe(0);

  await act(async () => resolve({ ok: true, meals: { status: 'ok', meals: [] } }));
  expect(mounted.container.querySelectorAll('[role="tab"]')).toHaveLength(4);
});

test('載入完成前就卸載：不會更新已卸載的畫面', async () => {
  let resolve: (value: ApiResult<{ meals: MealsState }>) => void = () => undefined;
  window.hunger.getInitialState = () => new Promise((done) => (resolve = done));
  const pending = await mount(createElement(App));
  await pending.unmount();
  await act(async () => resolve({ ok: true, meals: { status: 'ok', meals: [] } }));
  expect(pending.container.isConnected).toBe(false);
});

test('已儲存的餐點出現在勾選的時段：徽章計數、清單依建立順序、每列顯示全部時段', async () => {
  state = {
    ok: true,
    meals: {
      status: 'ok',
      meals: [
        meal('1', '滷肉飯', ['lunch', 'dinner']),
        meal('2', '蛋餅', ['breakfast']),
        meal('3', '水餃', ['breakfast', 'lunch', 'dinner', 'latenight']),
      ],
    },
  };
  const { container, tabs } = await openAt(12, 0);

  expect(badges(container)).toEqual(['2', '2', '2', '1']);
  expect(rows(container)).toEqual(['滷肉飯午餐晚餐', '水餃早餐午餐晚餐宵夜']);
  expect(container.querySelector('.meal-panel-subtitle')?.textContent).toBe('2 個・依新增時間排序');

  await click(tabs[0]);
  expect(rows(container)).toEqual(['蛋餅早餐', '水餃早餐午餐晚餐宵夜']);
  await click(tabs[3]);
  expect(rows(container)).toEqual(['水餃早餐午餐晚餐宵夜']);
});

test.each([
  ['main 回報讀取失敗狀態', { ok: true, meals: { status: 'unreadable' } } as ApiResult<{ meals: MealsState }>],
  ['getInitialState 本身失敗', { ok: false, error: 'invalid-input' } as ApiResult<{ meals: MealsState }>],
])('%s：不當成空餐點庫，不顯示分頁、清單與新增入口', async (_title, result) => {
  state = result;
  const { container } = await openAt(12, 0);
  expect(container.querySelector('h2')?.textContent).toBe('讀不到你的餐點資料');
  expect(container.textContent).toContain('Hunger 沒有清除任何資料。');
  expect(container.querySelector('[role="tab"]')).toBeNull();
  expect(container.querySelector('button')).toBeNull();
  expect(container.querySelector('[data-testid="meal-list-panel"]')).toBeNull();
});

test('按「新增餐點」開啟表單：預勾目前時段、背景 inert；取消後關閉、背景恢復、焦點回到按鈕且沒有新增', async () => {
  const { container, tabs } = await openAt(12, 0);
  await click(tabs[2]); // 晚餐
  const trigger = addButton(container);
  trigger.focus();
  expect(container.querySelector('[role="dialog"]')).toBeNull();
  expect(container.querySelector('.app-shell')?.hasAttribute('inert')).toBe(false);

  await click(trigger);
  const dialog = container.querySelector('[role="dialog"]') as HTMLElement;
  expect(dialog).not.toBeNull();
  expect(container.querySelector('.app-shell')?.hasAttribute('inert')).toBe(true);
  expect(Array.from(dialog.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')).map((box) => box.checked)).toEqual([false, false, true, false]);

  await keydown(document.body, 'Escape');
  expect(container.querySelector('[role="dialog"]')).toBeNull();
  expect(container.querySelector('.app-shell')?.hasAttribute('inert')).toBe(false);
  expect(document.activeElement).toBe(trigger);
  expect(addMeal).not.toHaveBeenCalled();
  expect(badges(container)).toEqual(['0', '0', '0', '0']);
});

test('新增成功：呼叫 addMeal（名稱、時段 id），清單與計數即時更新，表單關閉、焦點回到按鈕', async () => {
  const { container, tabs } = await openAt(12, 0);
  const trigger = addButton(container);
  trigger.focus();
  await click(trigger);
  const dialog = container.querySelector('[role="dialog"]') as HTMLElement;
  await type(dialog.querySelector('input[type="text"]') as HTMLInputElement, ' 牛肉麵 ');
  await click(dialog.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')[2]); // 加勾晚餐
  await click(dialog.querySelector('button[type="submit"]') as HTMLButtonElement);

  expect(addMeal).toHaveBeenCalledWith('牛肉麵', ['lunch', 'dinner']);
  expect(container.querySelector('[role="dialog"]')).toBeNull();
  expect(document.activeElement).toBe(trigger);
  expect(rows(container)).toEqual(['牛肉麵午餐晚餐']);
  expect(badges(container)).toEqual(['0', '1', '1', '0']);
  expect(container.querySelector('.meal-panel-subtitle')?.textContent).toBe('1 個・依新增時間排序');
  await click(tabs[2]);
  expect(rows(container)).toEqual(['牛肉麵午餐晚餐']);
  await click(tabs[0]);
  expect(rows(container)).toEqual([]);
});

test('同名的新增在表單內就被擋下（比對整個餐點庫，不分時段）', async () => {
  state = { ok: true, meals: { status: 'ok', meals: [meal('1', 'Subway', ['dinner'])] } };
  const { container } = await openAt(12, 0); // 午餐，清單看不到 Subway
  await click(addButton(container));
  const dialog = container.querySelector('[role="dialog"]') as HTMLElement;
  await type(dialog.querySelector('input[type="text"]') as HTMLInputElement, 'ＳＵＢＷＡＹ');
  expect((dialog.querySelector('button[type="submit"]') as HTMLButtonElement).disabled).toBe(true);
  expect(dialog.textContent).toContain('餐點已存在');
});

test('main 回報失敗：不更新清單與計數，表單保持開啟並保留輸入', async () => {
  addMeal = vi.fn(async () => ({ ok: false, error: 'write-failed' }) as const);
  const { container } = await openAt(12, 0);
  await click(addButton(container));
  const dialog = container.querySelector('[role="dialog"]') as HTMLElement;
  const input = dialog.querySelector('input[type="text"]') as HTMLInputElement;
  await type(input, '牛肉麵');
  await click(dialog.querySelector('button[type="submit"]') as HTMLButtonElement);

  expect(addMeal).toHaveBeenCalledTimes(1);
  expect(container.querySelector('[role="dialog"]')).not.toBeNull();
  expect(input.value).toBe('牛肉麵');
  expect(rows(container)).toEqual([]);
  expect(badges(container)).toEqual(['0', '0', '0', '0']);
});
