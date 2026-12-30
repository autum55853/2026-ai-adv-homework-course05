// @vitest-environment jsdom
import { act, createElement } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { App } from '../../src/renderer/App';
import type { ApiResult, HungerApi, Meal, MealsState } from '../../src/shared/hunger-api';
import type { Mounted } from './support/render';
import { click, endTransition, keydown, mount, type } from './support/render';

let mounted: Mounted | undefined;

const meal = (id: string, name: string, periods: Meal['periods']): Meal => ({ id, name, periods, createdAt: '2026-12-25T12:00:00+08:00' });

// window.hunger 的假實作：getInitialState 回傳 state，addMeal 預設成功並回傳新餐點
let state: ApiResult<{ meals: MealsState }>;
let addMeal: HungerApi['addMeal'];
// 系統是否設定減少動畫：jsdom 沒有 matchMedia，這裡以 reducedMotion 回答 `(prefers-reduced-motion: reduce)`
let reducedMotion: boolean;
let matchMedia: ReturnType<typeof vi.fn>;

// 只假造 Date：保留真實計時器，React 的 act() 才不會卡住
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  state = { ok: true, meals: { status: 'ok', meals: [] } };
  addMeal = vi.fn(async (name, periods) => ({ ok: true, meal: meal('new-1', name, periods) }));
  window.hunger = { getInitialState: async () => state, addMeal: (name, periods) => addMeal(name, periods) };
  reducedMotion = false;
  matchMedia = vi.fn((query: string) => ({ matches: reducedMotion && query === '(prefers-reduced-motion: reduce)' }));
  window.matchMedia = matchMedia as unknown as typeof window.matchMedia;
});

afterEach(async () => {
  await mounted?.unmount();
  mounted = undefined;
  vi.useRealTimers();
  vi.restoreAllMocks();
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

// ---------- 轉盤（#13） ----------

const LUNCH_MEALS = [meal('1', '牛肉麵', ['lunch']), meal('2', '滷肉飯', ['lunch']), meal('3', '排骨飯', ['lunch'])];

async function openLunch(meals: Meal[] = LUNCH_MEALS) {
  state = { ok: true, meals: { status: 'ok', meals } };
  const opened = await openAt(12, 0);
  const { container } = opened;
  return {
    ...opened,
    spinButton: () => container.querySelector('.spin-button') as HTMLButtonElement,
    disc: () => container.querySelector('.wheel-disc') as HTMLElement,
    wheel: () => container.querySelector('[aria-roledescription="轉盤"]') as HTMLElement,
    announcer: () => (container.querySelector('[data-testid="result-announcer"]') as HTMLElement).textContent,
    resultArea: () => container.querySelector('[data-testid="result-area"]') as HTMLElement,
    guide: () => container.querySelector('.guide-button') as HTMLButtonElement,
    labels: () => Array.from(container.querySelectorAll('[data-testid="wheel-sector-label"]')).map((label) => label.textContent),
  };
}

test('目前時段 3 個以上：轉盤依建立順序畫出名稱，結果區是未轉過的佔位，「轉盤！」可按', async () => {
  const { spinButton, wheel, labels, resultArea, announcer } = await openLunch();

  expect(wheel().getAttribute('aria-label')).toBe('午餐轉盤，3 個餐點');
  expect(labels()).toEqual(['牛肉麵', '滷肉飯', '排骨飯']);
  expect(resultArea().textContent).toContain('還沒有結果');
  expect(spinButton().textContent).toBe('轉盤！');
  expect(spinButton().disabled).toBe(false);
  expect(announcer()).toBe('');
});

test.each([[0], [1], [2]])('目前時段只有 %i 個：「轉盤！」停用、轉盤是空圓盤，按了也不會取亂數', async (count) => {
  const random = vi.spyOn(Math, 'random');
  const { spinButton, wheel, container, labels } = await openLunch(LUNCH_MEALS.slice(0, count));

  expect(spinButton().disabled).toBe(true);
  expect(wheel().getAttribute('aria-label')).toBe(`午餐轉盤，${count} 個餐點`);
  expect(container.querySelector('.wheel-empty')).not.toBeNull();
  expect(labels()).toEqual([]);
  await click(spinButton());
  expect(random).not.toHaveBeenCalled();
  expect(container.querySelector('.wheel-disc-spinning')).toBeNull();
});

test('只計算勾選目前時段的餐點：其他時段的餐點不上轉盤', async () => {
  const { labels, tabs } = await openLunch([...LUNCH_MEALS, meal('4', '鍋貼', ['dinner']), meal('5', '水餃', ['lunch', 'dinner'])]);
  expect(labels()).toEqual(['牛肉麵', '滷肉飯', '排骨飯', '水餃']);
  await click(tabs[2]); // 晚餐：鍋貼、水餃，不足 3 個
  expect(labels()).toEqual([]);
});

test('按下轉盤：按下當下才取一次亂數決定結果；圓盤轉 1800°–2160°；時段分頁、新增餐點、操作引導全部停用', async () => {
  const { spinButton, disc, announcer, container, tabs, resultArea, guide } = await openLunch();
  // 亂數在按下當下才取：mount 之後才替換 Math.random，仍要被用到（契約 §4.4.2）
  const random = vi.spyOn(Math, 'random').mockReturnValue(0.5); // 3 個餐點：index 1（滷肉飯）

  await click(spinButton());

  expect(random).toHaveBeenCalledTimes(1);
  expect(matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)');
  expect(disc().style.transform).toBe('rotate(1980deg)'); // 5 圈 + 中心線 180° 轉到 12 點還要 180°
  expect(disc().classList.contains('wheel-disc-spinning')).toBe(true);
  expect(spinButton().textContent).toBe('轉動中…');
  expect(spinButton().disabled).toBe(true);
  expect(resultArea().textContent).toContain('轉盤停下後，才能切換時段或修改餐點');
  expect(announcer()).toBe('');
  expect(container.querySelector('.result-name')).toBeNull();
  expect(tabs.map((tab) => tab.disabled)).toEqual([true, true, true, true]);
  expect(addButton(container).disabled).toBe(true);
  expect(guide().disabled).toBe(true);
  expect(container.querySelector('.wheel-sector-highlight')).toBeNull();

  // 轉動中點分頁、新增餐點都不會發生
  await click(tabs[3]);
  await click(addButton(container));
  expect(container.querySelector('h2')?.textContent).toBe('午餐的餐點');
  expect(container.querySelector('[role="dialog"]')).toBeNull();
  // 轉動中再按不會有第二次轉動、不會再取亂數
  await click(spinButton());
  expect(random).toHaveBeenCalledTimes(1);
  expect(disc().style.transform).toBe('rotate(1980deg)');
});

test('補間結束才顯示結果：朗讀「〇〇就吃：名稱」、結果扇區加粗、其他淡化，控制項恢復，焦點回到「再轉一次」', async () => {
  const { spinButton, disc, announcer, container, tabs, resultArea, guide } = await openLunch();
  vi.spyOn(Math, 'random').mockReturnValue(0.5);
  await click(spinButton());

  await endTransition(disc());

  expect(announcer()).toBe('午餐就吃：滷肉飯');
  expect(container.querySelector('.result-caption')?.textContent).toBe('午餐就吃');
  expect(container.querySelector('.result-name')?.textContent).toBe('滷肉飯');
  expect(resultArea().className).toContain('result-area-card');
  expect(spinButton().textContent).toBe('再轉一次');
  expect(spinButton().disabled).toBe(false);
  expect(disc().classList.contains('wheel-disc-spinning')).toBe(false);
  expect(disc().style.transform).toBe('rotate(1980deg)'); // 停在原處，不回彈
  expect(container.querySelector('.wheel-sector-highlight')).not.toBeNull();
  expect(tabs.map((tab) => tab.disabled)).toEqual([false, false, false, false]);
  expect(addButton(container).disabled).toBe(false);
  expect(guide().disabled).toBe(false);
  expect(document.activeElement).toBe(spinButton());
});

test('停下後名稱的正反依停下的位置重新判斷（轉動中不變）', async () => {
  const { spinButton, disc, container } = await openLunch();
  const flipped = () => Array.from(container.querySelectorAll('.wheel-label')).map((label) => label.classList.contains('wheel-label-flipped'));
  expect(flipped()).toEqual([false, false, true]); // 未轉：中心線 60°、180°、300°
  vi.spyOn(Math, 'random').mockReturnValue(0.5);
  await click(spinButton());
  expect(flipped()).toEqual([false, false, true]);
  await endTransition(disc());
  expect(flipped()).toEqual([true, false, false]); // 轉 1980°（= 180°）後中心線在 240°、0°、120°
});

test('再轉一次從目前角度繼續，總轉角仍是 1800°–2160°；新結果可以與上次相同', async () => {
  const { spinButton, disc, announcer } = await openLunch();
  const random = vi.spyOn(Math, 'random').mockReturnValue(0.5);
  await click(spinButton());
  await endTransition(disc());
  expect(announcer()).toBe('午餐就吃：滷肉飯');

  await click(spinButton());
  expect(spinButton().textContent).toBe('轉動中…');
  expect(announcer()).toBe(''); // 按下時先清空
  // 目前 1980°（= 180°）時滷肉飯的中心線（180° + 180°）已在 12 點，所以只轉 5 圈
  expect(disc().style.transform).toBe('rotate(3780deg)');
  await endTransition(disc());
  expect(announcer()).toBe('午餐就吃：滷肉飯');
  expect(random).toHaveBeenCalledTimes(2);

  random.mockReturnValue(0); // index 0：中心線 60°；目前 3780°（= 180°）時它在 240°，再轉 120° 才到 12 點
  await click(spinButton());
  expect(disc().style.transform).toBe(`rotate(${3780 + 1800 + 120}deg)`);
  await endTransition(disc());
  expect(announcer()).toBe('午餐就吃：牛肉麵');
});

test('轉動中收到其他 transition 結束或停下之後又收到結束：忽略，不會提早出結果或改動結果', async () => {
  const { spinButton, disc, announcer, container } = await openLunch();
  vi.spyOn(Math, 'random').mockReturnValue(0.5);

  await endTransition(disc()); // 還沒轉：忽略
  expect(announcer()).toBe('');
  expect(spinButton().textContent).toBe('轉盤！');

  await click(spinButton());
  await endTransition(disc(), 'opacity');
  await endTransition(container.querySelector('.wheel-sector') as Element, 'fill');
  expect(spinButton().textContent).toBe('轉動中…');
  expect(announcer()).toBe('');

  await endTransition(disc());
  expect(announcer()).toBe('午餐就吃：滷肉飯');
  await endTransition(disc()); // 停下之後的重複事件
  expect(announcer()).toBe('午餐就吃：滷肉飯');
  expect(spinButton().textContent).toBe('再轉一次');
});

test('減少動畫：不轉動，圓盤直接在結果位置，立即顯示結果，控制項不會停用，沒有「轉動中…」', async () => {
  reducedMotion = true;
  const { spinButton, disc, announcer, container, tabs } = await openLunch();
  vi.spyOn(Math, 'random').mockReturnValue(0.5);

  await click(spinButton());

  expect(disc().style.transform).toBe('rotate(1980deg)');
  expect(disc().classList.contains('wheel-disc-spinning')).toBe(false);
  expect(spinButton().textContent).toBe('再轉一次');
  expect(announcer()).toBe('午餐就吃：滷肉飯');
  expect(container.querySelector('.result-name')?.textContent).toBe('滷肉飯');
  expect(container.querySelector('.wheel-sector-highlight')).not.toBeNull();
  expect(tabs.map((tab) => tab.disabled)).toEqual([false, false, false, false]);
  expect(container.textContent).not.toContain('轉動中');
  expect(document.activeElement).toBe(spinButton());
});

test('減少動畫連續兩次相同結果：朗讀區先清空再寫入，文字有一次變化（契約 §7.5）', async () => {
  reducedMotion = true;
  const { spinButton, container, announcer } = await openLunch();
  vi.spyOn(Math, 'random').mockReturnValue(0.5);
  await click(spinButton());
  const live = container.querySelector('[data-testid="result-announcer"]') as HTMLElement;
  const records: MutationRecord[] = [];
  const observer = new MutationObserver((batch) => records.push(...batch));
  observer.observe(live, { childList: true, characterData: true, subtree: true });

  // 不包 act()：act 會把 flushSync 的提交延後到結束，看不出「先清空」是不是真的先提交到 DOM
  const flags = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
  flags.IS_REACT_ACT_ENVIRONMENT = false;
  spinButton().click();
  await new Promise((resolve) => setTimeout(resolve, 0)); // 讓第二次提交（寫入結果）完成
  flags.IS_REACT_ACT_ENVIRONMENT = true;

  records.push(...observer.takeRecords());
  observer.disconnect();
  expect(announcer()).toBe('午餐就吃：滷肉飯');
  // 清空（移除文字節點）與寫入（加回文字節點）各一次，即使結果與上次相同
  expect(records.map((record) => [record.removedNodes.length, record.addedNodes.length])).toEqual([
    [1, 0],
    [0, 1],
  ]);
});

test('減少動畫下焦點在轉盤按鈕時，轉完仍留在按鈕上', async () => {
  reducedMotion = true;
  const { spinButton } = await openLunch();
  spinButton().focus();
  await click(spinButton());
  expect(document.activeElement).toBe(spinButton());
});

test('轉動中焦點可以移動（轉盤根元素可程式聚焦）；停下後不搶走已在別處的焦點', async () => {
  const { spinButton, disc, wheel } = await openLunch();
  vi.spyOn(Math, 'random').mockReturnValue(0.5);
  await click(spinButton());
  wheel().focus();
  expect(document.activeElement).toBe(wheel());

  await endTransition(disc());

  expect(document.activeElement).toBe(wheel());
  expect(spinButton().textContent).toBe('再轉一次');
});

test('切換時段：轉盤回到未轉過（結果、加粗、角度都清掉）；再切回來也不保留（保留屬 #20）', async () => {
  const meals = [...LUNCH_MEALS, meal('4', '鍋貼', ['dinner']), meal('5', '水餃', ['dinner']), meal('6', '牛排', ['dinner'])];
  const { spinButton, disc, announcer, tabs, container, labels } = await openLunch(meals);
  vi.spyOn(Math, 'random').mockReturnValue(0.5);
  await click(spinButton());
  await endTransition(disc());
  expect(announcer()).toBe('午餐就吃：滷肉飯');

  await click(tabs[2]); // 晚餐
  expect(labels()).toEqual(['鍋貼', '水餃', '牛排']);
  expect(announcer()).toBe('');
  expect(container.querySelector('.result-name')).toBeNull();
  expect(container.querySelector('.wheel-sector-highlight')).toBeNull();
  expect(disc().style.transform).toBe('rotate(0deg)');
  expect(disc().classList.contains('wheel-disc-spinning')).toBe(false);
  expect(spinButton().textContent).toBe('轉盤！');

  await click(tabs[1]); // 回午餐
  expect(announcer()).toBe('');
  expect(spinButton().textContent).toBe('轉盤！');
  expect(disc().style.transform).toBe('rotate(0deg)');
});

test('目前時段的餐點變動（新增）：結果清掉、轉盤依新的餐點重畫；aria-label 的餐點數即時更新', async () => {
  const { spinButton, disc, announcer, container, wheel, labels } = await openLunch();
  vi.spyOn(Math, 'random').mockReturnValue(0.5);
  await click(spinButton());
  await endTransition(disc());
  expect(announcer()).toBe('午餐就吃：滷肉飯');

  await click(addButton(container));
  const dialog = container.querySelector('[role="dialog"]') as HTMLElement;
  await type(dialog.querySelector('input[type="text"]') as HTMLInputElement, '燒餅');
  await click(dialog.querySelector('button[type="submit"]') as HTMLButtonElement);

  expect(wheel().getAttribute('aria-label')).toBe('午餐轉盤，4 個餐點');
  expect(labels()).toEqual(['牛肉麵', '滷肉飯', '排骨飯', '燒餅']);
  expect(announcer()).toBe('');
  expect(spinButton().textContent).toBe('轉盤！');
});

test('新增的餐點不屬於目前時段時，目前時段的結果不受影響', async () => {
  const { spinButton, disc, announcer, container } = await openLunch();
  vi.spyOn(Math, 'random').mockReturnValue(0.5);
  await click(spinButton());
  await endTransition(disc());

  await click(addButton(container));
  const dialog = container.querySelector('[role="dialog"]') as HTMLElement;
  await type(dialog.querySelector('input[type="text"]') as HTMLInputElement, '鍋貼');
  const boxes = dialog.querySelectorAll<HTMLInputElement>('input[type="checkbox"]');
  await click(boxes[2]); // 加勾晚餐
  await click(boxes[1]); // 取消午餐
  await click(dialog.querySelector('button[type="submit"]') as HTMLButtonElement);

  expect(addMeal).toHaveBeenCalledWith('鍋貼', ['dinner']);
  expect(announcer()).toBe('午餐就吃：滷肉飯');
});

test('13 個以上餐點：圓盤照畫、不寫名稱（扇區字級分級與查看方式屬 #15），仍可轉', async () => {
  const meals = Array.from({ length: 13 }, (_, index) => meal(`m${index}`, `餐點${index}`, ['lunch']));
  const { spinButton, labels, container, wheel } = await openLunch(meals);
  expect(labels()).toEqual([]);
  expect(container.querySelectorAll('.wheel-sector')).toHaveLength(13);
  expect(wheel().getAttribute('aria-label')).toBe('午餐轉盤，13 個餐點');
  expect(spinButton().disabled).toBe(false);
});
