// @vitest-environment jsdom
import { act, createElement } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { App } from '../../src/renderer/App';
import type { ApiResult, HungerApi, Meal, MealsState } from '../../src/shared/hunger-api';
import type { Mounted } from './support/render';
import { click, endTransition, keydown, mount, type } from './support/render';

let mounted: Mounted | undefined;

const meal = (id: string, name: string, periods: Meal['periods']): Meal => ({ id, name, periods, createdAt: '2026-12-25T12:00:00+08:00' });

// window.hunger 的假實作：getInitialState 回傳 state（沒寫 onboardingCompleted 時視為引導已完成，才不會被首次使用引導蓋住；
// 首次使用引導的測試明確給 false），addMeal 預設成功並回傳新餐點，completeOnboarding 記錄呼叫
let state: ApiResult<{ meals: MealsState; onboardingCompleted?: boolean }>;
let addMeal: HungerApi['addMeal'];
let editMeal: HungerApi['editMeal'];
let deleteMeal: HungerApi['deleteMeal'];
let completeOnboarding: ReturnType<typeof vi.fn>;
// 系統是否設定減少動畫：jsdom 沒有 matchMedia，這裡以 reducedMotion 回答 `(prefers-reduced-motion: reduce)`
let reducedMotion: boolean;
let matchMedia: ReturnType<typeof vi.fn>;

// 只假造 Date：保留真實計時器，React 的 act() 才不會卡住
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  state = { ok: true, meals: { status: 'ok', meals: [] } };
  addMeal = vi.fn(async (name, periods) => ({ ok: true, meal: meal('new-1', name, periods) }));
  // editMeal 預設成功：回傳 state 中該餐點改成新名稱與時段後的樣子（id 與建立時間不變）
  editMeal = vi.fn(async (id, name, periods) => {
    const found = state.ok && state.meals.status === 'ok' ? state.meals.meals.find((item) => item.id === id) : undefined;
    return { ok: true, meal: { ...(found as Meal), name, periods } };
  });
  deleteMeal = vi.fn(async () => ({ ok: true }) as const);
  completeOnboarding = vi.fn(async () => ({ ok: true }));
  window.hunger = {
    getInitialState: async () => ({ onboardingCompleted: true, ...state }) as Awaited<ReturnType<HungerApi['getInitialState']>>,
    addMeal: (name, periods) => addMeal(name, periods),
    editMeal: (id, name, periods) => editMeal(id, name, periods),
    deleteMeal: (id) => deleteMeal(id),
    completeOnboarding: () => completeOnboarding() as ReturnType<HungerApi['completeOnboarding']>,
  };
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

// 開啟時停在不足 3 個的時段會跳出彈窗（#14）。與彈窗無關的測試用「稍後再說」把它關掉，再往下測。
function popupOf(container: HTMLElement): HTMLElement | null {
  return container.querySelector('.dialog-popup');
}

async function dismissPopup(container: HTMLElement) {
  const later = Array.from(container.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')).find((button) => button.textContent === '稍後再說');
  if (later !== undefined) await click(later);
}

// 點分頁；若這次切換跳出不足彈窗，與彈窗無關的測試把它關掉
async function clickTab(container: HTMLElement, tab: HTMLElement) {
  await click(tab);
  await dismissPopup(container);
}

async function openAt(hour: number, minute: number, options: { keepPopup?: boolean } = {}) {
  vi.setSystemTime(new Date(2026, 11, 23, hour, minute));
  mounted = await mount(createElement(App));
  const tabs = Array.from(mounted.container.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
  if (options.keepPopup !== true) await dismissPopup(mounted.container);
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

test('頁首依序為品牌、時段分頁、「操作引導」按鈕', async () => {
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

  await clickTab(container, tabs[3]);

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
  await clickTab(container, tabs[0]);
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

type Initial = ApiResult<{ meals: MealsState; onboardingCompleted: boolean }>;

test('餐點庫載入完成前不顯示主畫面', async () => {
  let resolve: (value: Initial) => void = () => undefined;
  window.hunger.getInitialState = () => new Promise((done) => (resolve = done));
  mounted = await mount(createElement(App));
  expect(mounted.container.querySelector('[role="tab"]')).toBeNull();
  expect(mounted.container.childElementCount).toBe(0);

  await act(async () => resolve({ ok: true, meals: { status: 'ok', meals: [] }, onboardingCompleted: true }));
  expect(mounted.container.querySelectorAll('[role="tab"]')).toHaveLength(4);
});

test('載入完成前就卸載：不會更新已卸載的畫面', async () => {
  let resolve: (value: Initial) => void = () => undefined;
  window.hunger.getInitialState = () => new Promise((done) => (resolve = done));
  const pending = await mount(createElement(App));
  await pending.unmount();
  await act(async () => resolve({ ok: true, meals: { status: 'ok', meals: [] }, onboardingCompleted: false }));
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

  await clickTab(container, tabs[0]);
  expect(rows(container)).toEqual(['蛋餅早餐', '水餃早餐午餐晚餐宵夜']);
  await clickTab(container, tabs[3]);
  expect(rows(container)).toEqual(['水餃早餐午餐晚餐宵夜']);
});

test.each([
  ['main 回報讀取失敗狀態', { ok: true, meals: { status: 'unreadable' } } as typeof state, '讀不到你的餐點資料'],
  ['getInitialState 本身失敗', { ok: false, error: 'invalid-input' } as typeof state, '讀不到你的餐點資料'],
  ['main 回報引導已完成但餐點庫檔不存在', { ok: true, meals: { status: 'missing' }, onboardingCompleted: true } as typeof state, '找不到餐點資料'],
])('%s：不當成空餐點庫，不顯示分頁、清單與新增入口', async (_title, result, heading) => {
  state = result;
  const { container } = await openAt(12, 0);
  expect(container.querySelector('h2')?.textContent).toBe(heading);
  expect(container.textContent).toContain('Hunger 沒有清除任何資料。');
  expect(container.querySelector('[role="tab"]')).toBeNull();
  expect(container.querySelector('button')).toBeNull();
  expect(container.querySelector('[data-testid="meal-list-panel"]')).toBeNull();
});

test.each([
  ['讀不到（unreadable）', { ok: true, meals: { status: 'unreadable' }, onboardingCompleted: false } as typeof state],
  ['找不到（missing）', { ok: true, meals: { status: 'missing' }, onboardingCompleted: false } as typeof state],
])('餐點庫%s：即使引導尚未完成也不顯示引導（不當成第一次使用），也沒有「操作引導」按鈕', async (_title, result) => {
  state = result;
  const { container } = await openAt(12, 0);
  expect(container.querySelector('.guide-card')).toBeNull();
  expect(container.textContent).not.toContain('操作引導');
  expect(completeOnboarding).not.toHaveBeenCalled();
});

test('按「新增餐點」開啟表單：預勾目前時段、背景 inert；取消後關閉、背景恢復、焦點回到按鈕且沒有新增', async () => {
  const { container, tabs } = await openAt(12, 0);
  await clickTab(container, tabs[2]); // 晚餐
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
  await clickTab(container, tabs[2]);
  expect(rows(container)).toEqual(['牛肉麵午餐晚餐']);
  await clickTab(container, tabs[0]);
  expect(rows(container)).toEqual([]);
});

test('同名的新增改為修改既有餐點（比對整個餐點庫，不分時段；不會新增第二筆，整合行為見 renderer-app-duplicate.test.ts）', async () => {
  state = { ok: true, meals: { status: 'ok', meals: [meal('1', 'Subway', ['dinner'])] } };
  const { container } = await openAt(12, 0); // 午餐，清單看不到 Subway
  await click(addButton(container));
  const dialog = container.querySelector('[role="dialog"]') as HTMLElement;
  await type(dialog.querySelector('input[type="text"]') as HTMLInputElement, 'ＳＵＢＷＡＹ');
  expect(dialog.querySelector('h2')?.textContent).toBe('修改既有餐點');
  expect(dialog.textContent).toContain('已有類似名稱：Subway');
  expect(addMeal).not.toHaveBeenCalled();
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
  const { labels, tabs, container } = await openLunch([...LUNCH_MEALS, meal('4', '鍋貼', ['dinner']), meal('5', '水餃', ['lunch', 'dinner'])]);
  expect(labels()).toEqual(['牛肉麵', '滷肉飯', '排骨飯', '水餃']);
  await clickTab(container, tabs[2]); // 晚餐：鍋貼、水餃，不足 3 個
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

  await clickTab(container, tabs[2]); // 晚餐
  expect(labels()).toEqual(['鍋貼', '水餃', '牛排']);
  expect(announcer()).toBe('');
  expect(container.querySelector('.result-name')).toBeNull();
  expect(container.querySelector('.wheel-sector-highlight')).toBeNull();
  expect(disc().style.transform).toBe('rotate(0deg)');
  expect(disc().classList.contains('wheel-disc-spinning')).toBe(false);
  expect(spinButton().textContent).toBe('轉盤！');

  await clickTab(container, tabs[1]); // 回午餐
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

const manyLunch = (count: number) => Array.from({ length: count }, (_, index) => meal(`m${index}`, `餐點${index}`, ['lunch']));

test('13–24 個餐點且都寫得下：每個扇區寫名稱（13px），轉盤不是 Tab 停駐點，仍可轉（#15）', async () => {
  const { spinButton, labels, container, wheel } = await openLunch(manyLunch(13));
  expect(labels()).toHaveLength(13);
  expect(container.querySelectorAll('.wheel-sector')).toHaveLength(13);
  expect(container.querySelector<HTMLElement>('[data-testid="wheel-sector-label"]')?.style.fontSize).toBe('13px');
  expect(wheel().getAttribute('aria-label')).toBe('午餐轉盤，13 個餐點');
  expect(wheel().getAttribute('tabindex')).toBe('-1');
  expect(spinButton().disabled).toBe(false);
});

test('25 個以上餐點：整個轉盤不寫名稱，轉盤成為 Tab 停駐點（用方向鍵查看），仍可轉（#15）', async () => {
  const { spinButton, labels, container, wheel } = await openLunch(manyLunch(30));
  expect(labels()).toEqual([]);
  expect(container.querySelectorAll('.wheel-sector')).toHaveLength(30);
  expect(wheel().getAttribute('aria-label')).toBe('午餐轉盤，30 個餐點，用左右方向鍵查看名稱');
  expect(wheel().getAttribute('tabindex')).toBe('0');
  expect(spinButton().disabled).toBe(false);
});

test('不寫字的轉盤：換時段或餐點變動後，滑鼠與鍵盤選取從頭來過（不留舊的標籤）', async () => {
  const meals = [...manyLunch(30), meal('d1', '鍋貼', ['dinner']), meal('d2', '水餃', ['dinner']), meal('d3', '牛排', ['dinner'])];
  const { container, wheel, tabs } = await openLunch(meals);
  await keydown(wheel(), 'ArrowRight');
  expect(container.querySelector('[data-testid="wheel-name-tag"]')?.textContent).toContain('餐點0');
  await clickTab(container, tabs[2]); // 晚餐：只有 3 個，寫得下字
  expect(container.querySelector('[data-testid="wheel-name-tag"]')).toBeNull();
  await clickTab(container, tabs[1]); // 回午餐：重新從「未選」開始
  expect(container.querySelector('[data-testid="wheel-name-tag"]')).toBeNull();
  await keydown(wheel(), 'ArrowLeft');
  expect(container.querySelector('[data-testid="wheel-name-tag"]')?.textContent).toContain('餐點29');
});

test('轉盤停下後，清單該列標「本次結果」（aria-current）；再轉一次時先清掉，停下後換成新的結果（#15）', async () => {
  const { spinButton, disc, container } = await openLunch();
  const marked = () => Array.from(container.querySelectorAll('li[aria-current="true"]')).map((row) => row.querySelector('.meal-name')?.textContent);
  expect(marked()).toEqual([]);
  const random = vi.spyOn(Math, 'random').mockReturnValue(0.5); // 第 2 個：滷肉飯
  await click(spinButton());
  expect(marked()).toEqual([]); // 轉動中還沒有結果
  await endTransition(disc());
  expect(marked()).toEqual(['滷肉飯']);
  expect(container.querySelector('.result-badge')?.textContent).toBe('本次結果');
  random.mockReturnValue(0.9); // 第 3 個：排骨飯
  await click(spinButton());
  expect(marked()).toEqual([]);
  await endTransition(disc());
  expect(marked()).toEqual(['排骨飯']);
});

test('減少動畫：結果立即出現，清單該列同步標「本次結果」', async () => {
  reducedMotion = true;
  const { spinButton, container } = await openLunch();
  vi.spyOn(Math, 'random').mockReturnValue(0.1); // 第 1 個：牛肉麵
  await click(spinButton());
  expect(container.querySelector('li[aria-current="true"] .meal-name')?.textContent).toBe('牛肉麵');
});

// ---------- 不足 3 個（#14） ----------

const shellInert = (container: HTMLElement) => container.querySelector('.app-shell')?.hasAttribute('inert');
const cardNeed = (container: HTMLElement) => container.querySelector('.not-enough-need')?.textContent ?? null;
const cardAdd = (container: HTMLElement) => container.querySelector<HTMLButtonElement>('.not-enough-add');
const pendingRows = (container: HTMLElement) => Array.from(container.querySelectorAll('.meal-row-pending')).map((row) => row.textContent);
const popupButton = (container: HTMLElement, label: string) =>
  Array.from((popupOf(container) as HTMLElement).querySelectorAll<HTMLButtonElement>('button')).find((button) => button.textContent === label) as HTMLButtonElement;
const withMeals = (meals: Meal[]) => {
  state = { ok: true, meals: { status: 'ok', meals } };
};
const lunchMeals = (count: number) => LUNCH_MEALS.slice(0, count);

test('開啟時停在不足 3 個的時段：主畫面出現的同時跳窗，內容依目前數量；主要按鈕預設焦點、背景 inert', async () => {
  withMeals(lunchMeals(2));
  const { container } = await openAt(12, 0, { keepPopup: true });

  const popup = popupOf(container) as HTMLElement;
  expect(popup.getAttribute('role')).toBe('dialog');
  expect(popup.querySelector('h2')?.textContent).toBe('午餐還不能轉盤');
  expect(popup.querySelector('.popup-text')?.textContent).toBe('每個時段至少需要 3 個餐點才能轉盤。午餐目前有 2 個餐點。');
  expect(popup.querySelector('.shortfall-need')?.textContent).toBe('還差 1 個');
  expect(popup.querySelector('.shortfall-hint')?.textContent).toBe('新增的餐點會預先勾選「午餐」');
  expect(document.activeElement).toBe(popupButton(container, '新增午餐餐點'));
  expect(shellInert(container)).toBe(true);
  expect(container.querySelectorAll('.dialog-popup')).toHaveLength(1);
});

test('開啟時已經足夠（3 個以上）：不跳窗；餐點庫讀不到時也不跳窗', async () => {
  withMeals(lunchMeals(3));
  const enough = await openAt(12, 0, { keepPopup: true });
  expect(popupOf(enough.container)).toBeNull();
  expect(shellInert(enough.container)).toBe(false);
  await mounted?.unmount();

  state = { ok: true, meals: { status: 'unreadable' } };
  const unreadable = await openAt(12, 0, { keepPopup: true });
  expect(popupOf(unreadable.container)).toBeNull();
  expect(unreadable.container.querySelector('[role="dialog"]')).toBeNull();
});

test.each([['稍後再說'], ['✕'], ['Esc']])('開啟時跳出的彈窗以「%s」關閉：頁內提示常駐，背景恢復，焦點回到選中的分頁', async (how) => {
  withMeals(lunchMeals(1));
  const { container, tabs } = await openAt(12, 0, { keepPopup: true });
  expect(document.activeElement).toBe(popupButton(container, '新增午餐餐點'));

  if (how === '稍後再說') await click(popupButton(container, '稍後再說'));
  else if (how === '✕') await click(container.querySelector('.dialog-popup button[aria-label="關閉"]') as HTMLButtonElement);
  else await keydown(document.body, 'Escape');

  expect(popupOf(container)).toBeNull();
  expect(shellInert(container)).toBe(false);
  expect(document.activeElement).toBe(tabs[1]);
  expect(cardNeed(container)).toBe('還差 2 個');
  expect(container.querySelector<HTMLButtonElement>('.spin-button')?.disabled).toBe(true);
});

test('第一次切到不足 3 個的時段才跳窗，關閉後焦點回到使用者點的分頁；同一時段之後只有頁內提示', async () => {
  withMeals([...LUNCH_MEALS, meal('4', '鍋貼', ['dinner'])]);
  const { container, tabs } = await openAt(12, 0, { keepPopup: true });
  expect(popupOf(container)).toBeNull(); // 午餐 3 個，開啟時不跳

  tabs[2].focus(); // 使用者按下分頁時，焦點在那個分頁上
  await click(tabs[2]);
  expect(popupOf(container)?.querySelector('h2')?.textContent).toBe('晚餐還不能轉盤');
  expect(popupOf(container)?.querySelector('.popup-text')?.textContent).toContain('晚餐目前有 1 個餐點');
  expect(popupOf(container)?.querySelector('.shortfall-need')?.textContent).toBe('還差 2 個');
  await keydown(document.body, 'Escape');
  expect(popupOf(container)).toBeNull();
  expect(document.activeElement).toBe(tabs[2]);
  expect(cardNeed(container)).toBe('還差 2 個');

  await click(tabs[1]); // 午餐：足夠，不跳
  expect(popupOf(container)).toBeNull();
  expect(cardNeed(container)).toBeNull();
  await click(tabs[2]); // 晚餐第二次：只有頁內提示
  expect(popupOf(container)).toBeNull();
  expect(cardNeed(container)).toBe('還差 2 個');
  await click(tabs[2]); // 按已選中的分頁：什麼也不會發生
  expect(popupOf(container)).toBeNull();
});

test('各時段各跳一次：開啟時停在的時段切回來也不再跳；新的一次開啟重新計算（彈窗記錄只在記憶體）', async () => {
  withMeals([]);
  const { container, tabs } = await openAt(12, 0, { keepPopup: true });
  expect(popupOf(container)?.querySelector('h2')?.textContent).toBe('午餐還不能轉盤');
  await click(popupButton(container, '稍後再說'));

  await click(tabs[2]);
  expect(popupOf(container)?.querySelector('h2')?.textContent).toBe('晚餐還不能轉盤');
  await click(popupButton(container, '稍後再說'));
  await click(tabs[1]); // 午餐：開啟時已跳過
  await click(tabs[2]); // 晚餐：已跳過
  expect(popupOf(container)).toBeNull();
  await click(tabs[3]); // 宵夜：第一次
  expect(popupOf(container)?.querySelector('h2')?.textContent).toBe('宵夜還不能轉盤');
  await click(popupButton(container, '稍後再說'));

  await mounted?.unmount(); // 關閉 App 再開啟
  mounted = undefined;
  const reopened = await openAt(12, 0, { keepPopup: true });
  expect(popupOf(reopened.container)?.querySelector('h2')?.textContent).toBe('午餐還不能轉盤');
});

test('彈窗的「新增〇〇餐點」：彈窗關閉、新增表單預勾該時段；取消後不再跳窗，焦點到結果區的「新增〇〇餐點」（U-05）', async () => {
  withMeals([...lunchMeals(3), meal('4', '鍋貼', ['dinner'])]);
  const { container, tabs } = await openAt(12, 0, { keepPopup: true });
  tabs[2].focus();
  await click(tabs[2]);
  await click(popupButton(container, '新增晚餐餐點'));

  expect(popupOf(container)).toBeNull();
  const dialog = container.querySelector('[role="dialog"]') as HTMLElement;
  expect(dialog.querySelector('h2')?.textContent).toBe('新增餐點');
  expect(Array.from(dialog.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')).map((box) => box.checked)).toEqual([false, false, true, false]);
  expect(container.querySelector('h2.meal-panel-title')?.textContent).toBe('晚餐的餐點'); // 沒有切換時段

  await keydown(document.body, 'Escape');
  expect(container.querySelector('[role="dialog"]')).toBeNull();
  expect(document.activeElement).toBe(cardAdd(container));
  expect(cardNeed(container)).toBe('還差 2 個');
  expect(addMeal).not.toHaveBeenCalled();
});

test('新增後該時段仍不足：焦點在結果區的「新增〇〇餐點」；補到第 3 個後按鈕消失，焦點移到可以按的「轉盤！」（缺口 (b)）', async () => {
  let next = 0;
  addMeal = vi.fn(async (name, periods) => ({ ok: true, meal: meal(`new-${(next += 1)}`, name, periods) }));
  withMeals(lunchMeals(1));
  const { container } = await openAt(12, 0, { keepPopup: true });
  const addOne = async (name: string, openWith: () => Promise<void>) => {
    await openWith();
    const dialog = container.querySelector('[role="dialog"]') as HTMLElement;
    await type(dialog.querySelector('input[type="text"]') as HTMLInputElement, name);
    await click(dialog.querySelector('button[type="submit"]') as HTMLButtonElement);
  };

  // 從彈窗新增第 2 個：仍不足
  await addOne('燒餅', () => click(popupButton(container, '新增午餐餐點')));
  expect(container.querySelector('[role="dialog"]')).toBeNull();
  expect(cardNeed(container)).toBe('還差 1 個');
  expect(pendingRows(container)).toEqual(['還需要第 3 個餐點']);
  expect(document.activeElement).toBe(cardAdd(container));
  expect(popupOf(container)).toBeNull(); // 新增後不跳窗

  // 從結果區的按鈕新增第 3 個：補滿
  await addOne('飯糰', () => click(cardAdd(container) as HTMLButtonElement));
  expect(cardAdd(container)).toBeNull();
  expect(cardNeed(container)).toBeNull();
  const spin = container.querySelector('.spin-button') as HTMLButtonElement;
  expect(spin.disabled).toBe(false);
  expect(spin.textContent).toBe('轉盤！');
  expect(spin.hasAttribute('aria-describedby')).toBe(false);
  expect(document.activeElement).toBe(spin);
  expect(popupOf(container)).toBeNull();
  expect(pendingRows(container)).toEqual([]);
  expect(Array.from(container.querySelectorAll('[data-testid="wheel-sector-label"]')).map((label) => label.textContent)).toEqual(['牛肉麵', '燒餅', '飯糰']);
  expect(container.querySelector('.wheel-empty')).toBeNull();
});

test('補到第 3 個：從彈窗開的表單也是焦點到「轉盤！」', async () => {
  withMeals(lunchMeals(2));
  const { container } = await openAt(12, 0, { keepPopup: true });
  await click(popupButton(container, '新增午餐餐點'));
  const dialog = container.querySelector('[role="dialog"]') as HTMLElement;
  await type(dialog.querySelector('input[type="text"]') as HTMLInputElement, '燒餅');
  await click(dialog.querySelector('button[type="submit"]') as HTMLButtonElement);

  expect(cardAdd(container)).toBeNull();
  expect(document.activeElement).toBe(container.querySelector('.spin-button'));
  expect((container.querySelector('.spin-button') as HTMLButtonElement).disabled).toBe(false);
});

test('從清單標題的「新增餐點」開啟的表單不受影響：關閉後焦點回到那顆按鈕，即使補到第 3 個', async () => {
  withMeals(lunchMeals(2));
  const { container } = await openAt(12, 0);
  const trigger = addButton(container);
  trigger.focus();
  await click(trigger);
  const dialog = container.querySelector('[role="dialog"]') as HTMLElement;
  await type(dialog.querySelector('input[type="text"]') as HTMLInputElement, '燒餅');
  await click(dialog.querySelector('button[type="submit"]') as HTMLButtonElement);

  expect(cardAdd(container)).toBeNull(); // 補滿了
  expect(document.activeElement).toBe(trigger);
});

test('結果區的「新增〇〇餐點」開啟表單後取消：焦點回到同一顆按鈕', async () => {
  withMeals(lunchMeals(1));
  const { container } = await openAt(12, 0);
  const trigger = cardAdd(container) as HTMLButtonElement;
  trigger.focus();
  await click(trigger);
  expect(container.querySelector('[role="dialog"] h2')?.textContent).toBe('新增餐點');
  await keydown(document.body, 'Escape');
  expect(document.activeElement).toBe(trigger);
});

test.each([[0], [1], [2]])('頁內提示（%i 個）：結果區白卡、轉盤佔位、清單提示都依數量顯示', async (count) => {
  withMeals(lunchMeals(count));
  const { container } = await openAt(12, 0);

  expect(container.querySelector('.not-enough-title')?.textContent).toBe('至少需要 3 個餐點才能轉盤');
  expect(cardNeed(container)).toBe(`還差 ${3 - count} 個`);
  expect(cardAdd(container)?.textContent).toBe('新增午餐餐點');
  const spin = container.querySelector('.spin-button') as HTMLButtonElement;
  expect(spin.disabled).toBe(true);
  expect(container.querySelector('.spin-reason')?.textContent).toBe(`還差 ${3 - count} 個才能轉`);
  expect(spin.getAttribute('aria-describedby')).toBe(container.querySelector('.spin-reason')?.id);
  expect(container.querySelector('.wheel-empty-text')?.textContent).toBe(`午餐目前 ${count} 個餐點`);
  expect(container.querySelector('[aria-roledescription="轉盤"]')?.getAttribute('aria-label')).toBe(`午餐轉盤，${count} 個餐點`);
  expect(pendingRows(container)).toEqual({ 0: [], 1: ['還需要第 2 個餐點', '還需要第 3 個餐點'], 2: ['還需要第 3 個餐點'] }[count]);
  expect(container.textContent?.includes('這個時段還沒有餐點')).toBe(count === 0);
});

test('補滿第 3 個後提示立即消失、轉盤顯示扇區、「轉盤！」可按，不用切換時段（US-06 AC4）', async () => {
  withMeals(lunchMeals(2));
  const { container } = await openAt(12, 0);
  const random = vi.spyOn(Math, 'random').mockReturnValue(0.5);
  await click(cardAdd(container) as HTMLButtonElement);
  const dialog = container.querySelector('[role="dialog"]') as HTMLElement;
  await type(dialog.querySelector('input[type="text"]') as HTMLInputElement, '燒餅');
  await click(dialog.querySelector('button[type="submit"]') as HTMLButtonElement);

  expect(container.querySelector('.not-enough-title')).toBeNull();
  expect(container.querySelector('.spin-reason')).toBeNull();
  expect(container.querySelector('.wheel-empty-text')).toBeNull();
  const spin = container.querySelector('.spin-button') as HTMLButtonElement;
  expect(spin.disabled).toBe(false);
  await click(spin);
  expect(random).toHaveBeenCalledTimes(1);
  expect(container.querySelector('.wheel-disc-spinning')).not.toBeNull();
});

test('從足夠的時段切到不足的時段顯示提醒，切回來可以正常轉盤（US-06 AC7）', async () => {
  withMeals([...LUNCH_MEALS, meal('4', '鍋貼', ['dinner'])]);
  const { container, tabs } = await openAt(12, 0);
  expect(cardNeed(container)).toBeNull();
  expect((container.querySelector('.spin-button') as HTMLButtonElement).disabled).toBe(false);

  await clickTab(container, tabs[2]);
  expect(cardNeed(container)).toBe('還差 2 個');
  expect((container.querySelector('.spin-button') as HTMLButtonElement).disabled).toBe(true);

  await clickTab(container, tabs[1]);
  expect(cardNeed(container)).toBeNull();
  expect((container.querySelector('.spin-button') as HTMLButtonElement).disabled).toBe(false);
  expect(container.querySelector('.spin-reason')).toBeNull();
});

// ---------- 編輯餐點（#16） ----------

const editButton = (container: HTMLElement, name: string) => container.querySelector<HTMLButtonElement>(`button[aria-label="編輯 ${name}"]`) as HTMLButtonElement;
const editDialog = (container: HTMLElement) => container.querySelector<HTMLElement>('[role="dialog"][aria-labelledby]') as HTMLElement;
const dialogInput = (dialog: HTMLElement) => dialog.querySelector('input[type="text"]') as HTMLInputElement;
const dialogBoxes = (dialog: HTMLElement) => Array.from(dialog.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'));
const dialogSubmit = (dialog: HTMLElement) => dialog.querySelector('button[type="submit"]') as HTMLButtonElement;
const dialogTitle = (container: HTMLElement) => container.querySelector('[role="dialog"] h2')?.textContent;

// 午餐剛好 3 個：蛋餅、鍋貼（也在晚餐）、飯糰（也在晚餐）；晚餐另有水餃
const EDIT_MEALS = [
  meal('1', '蛋餅', ['lunch']),
  meal('2', '鍋貼', ['lunch', 'dinner']),
  meal('3', '飯糰', ['lunch', 'dinner']),
  meal('4', '水餃', ['dinner']),
];

test('每列有「編輯 X」圖示按鈕；按下開啟編輯表單，預填名稱與時段，背景 inert，焦點在名稱欄', async () => {
  withMeals(EDIT_MEALS);
  const { container } = await openAt(12, 0);
  expect(Array.from(container.querySelectorAll('button[aria-label^="編輯 "]')).map((button) => button.getAttribute('aria-label'))).toEqual([
    '編輯 蛋餅',
    '編輯 鍋貼',
    '編輯 飯糰',
  ]);
  const trigger = editButton(container, '鍋貼');
  trigger.focus();
  await click(trigger);

  const dialog = editDialog(container);
  expect(dialogTitle(container)).toBe('編輯餐點');
  expect(dialogInput(dialog).value).toBe('鍋貼');
  expect(dialogBoxes(dialog).map((box) => box.checked)).toEqual([false, true, true, false]);
  expect(document.activeElement).toBe(dialogInput(dialog));
  expect(shellInert(container)).toBe(true);
  expect(container.querySelectorAll('[role="dialog"]')).toHaveLength(1);
});

test('取消（Esc）：名稱與時段維持原樣，不呼叫 editMeal，焦點回到「編輯 X」，背景恢復', async () => {
  withMeals(EDIT_MEALS);
  const { container } = await openAt(12, 0);
  const trigger = editButton(container, '鍋貼');
  trigger.focus();
  await click(trigger);
  await type(dialogInput(editDialog(container)), '起司鍋貼');
  await click(dialogBoxes(editDialog(container))[1]); // 取消午餐
  await keydown(document.body, 'Escape');

  expect(container.querySelector('[role="dialog"]')).toBeNull();
  expect(shellInert(container)).toBe(false);
  expect(document.activeElement).toBe(trigger);
  expect(editMeal).not.toHaveBeenCalled();
  expect(rows(container)).toEqual(['蛋餅午餐', '鍋貼午餐晚餐', '飯糰午餐晚餐']);
  expect(badges(container)).toEqual(['0', '3', '3', '0']);
});

test('改名儲存：呼叫 editMeal(id, 名稱, 時段 id)，清單與位置更新、計數不變，表單關閉、焦點回到同一列的「編輯」', async () => {
  withMeals(EDIT_MEALS);
  const { container } = await openAt(12, 0);
  const trigger = editButton(container, '鍋貼');
  trigger.focus();
  await click(trigger);
  const dialog = editDialog(container);
  await type(dialogInput(dialog), ' 起司鍋貼 ');
  await click(dialogSubmit(dialog));

  expect(editMeal).toHaveBeenCalledWith('2', '起司鍋貼', ['lunch', 'dinner']);
  expect(container.querySelector('[role="dialog"]')).toBeNull();
  expect(shellInert(container)).toBe(false);
  expect(rows(container)).toEqual(['蛋餅午餐', '起司鍋貼午餐晚餐', '飯糰午餐晚餐']); // 位置不變
  expect(badges(container)).toEqual(['0', '3', '3', '0']);
  expect(container.querySelector('.meal-panel-subtitle')?.textContent).toBe('3 個・依新增時間排序');
  expect(document.activeElement).toBe(editButton(container, '起司鍋貼'));
  expect(popupOf(container)).toBeNull();
  expect(Array.from(container.querySelectorAll('[data-testid="wheel-sector-label"]')).map((label) => label.textContent)).toEqual(['蛋餅', '起司鍋貼', '飯糰']);
});

test('加勾其他時段：該時段出現這個餐點、計數加一；目前時段前後都足夠，不跳窗', async () => {
  withMeals(EDIT_MEALS);
  const { container, tabs } = await openAt(12, 0);
  await click(editButton(container, '蛋餅'));
  await click(dialogBoxes(editDialog(container))[3]); // 加勾宵夜
  await click(dialogSubmit(editDialog(container)));

  expect(editMeal).toHaveBeenCalledWith('1', '蛋餅', ['lunch', 'latenight']);
  expect(popupOf(container)).toBeNull();
  expect(badges(container)).toEqual(['0', '3', '3', '1']);
  expect(rows(container)[0]).toBe('蛋餅午餐宵夜');
  await clickTab(container, tabs[3]);
  expect(rows(container)).toEqual(['蛋餅午餐宵夜']);
});

test('加勾目前時段補到第 3 個：提示立即消失、「轉盤！」可按，不用切換時段', async () => {
  withMeals([meal('1', '蛋餅', ['lunch']), meal('2', '鍋貼', ['lunch']), meal('3', '水餃', ['dinner'])]);
  const { container, tabs } = await openAt(12, 0);
  expect(cardNeed(container)).toBe('還差 1 個');
  await clickTab(container, tabs[2]); // 晚餐（1 個）
  await click(editButton(container, '水餃'));
  await click(dialogBoxes(editDialog(container))[1]); // 加勾午餐
  await click(dialogSubmit(editDialog(container)));
  expect(popupOf(container)).toBeNull(); // 晚餐前後都是 1 個（儲存前就不足）
  await clickTab(container, tabs[1]);
  expect(cardNeed(container)).toBeNull();
  expect(container.querySelector<HTMLButtonElement>('.spin-button')?.disabled).toBe(false);
  expect(rows(container)).toEqual(['蛋餅午餐', '鍋貼午餐', '水餃午餐晚餐']);
});

test.each([
  { how: '稍後再說', edited: '鍋貼', focused: '飯糰', where: '中間列：原位置的下一列' },
  { how: '✕', edited: '鍋貼', focused: '飯糰', where: '中間列：原位置的下一列' },
  { how: 'Esc', edited: '鍋貼', focused: '飯糰', where: '中間列：原位置的下一列' },
  { how: '稍後再說', edited: '飯糰', focused: '鍋貼', where: '最後一列：沒有下一列時取上一列' },
  { how: 'Esc', edited: '蛋餅', focused: '鍋貼', where: '第一列：下一列' },
])('取消目前時段的勾選造成不足，以「$how」關閉：編輯「$edited」→ 焦點在「編輯 $focused」（$where）', async ({ how, edited, focused }) => {
  withMeals(EDIT_MEALS);
  const { container } = await openAt(12, 0);
  const trigger = editButton(container, edited);
  trigger.focus();
  await click(trigger);
  await click(dialogBoxes(editDialog(container))[1]); // 取消午餐
  if (edited === '蛋餅') await click(dialogBoxes(editDialog(container))[2]); // 蛋餅只勾午餐，改勾晚餐才可儲存
  await click(dialogSubmit(editDialog(container)));

  expect(editMeal).toHaveBeenCalledTimes(1);
  expect(container.querySelector('[role="dialog"][aria-labelledby] h2')?.textContent).toBe('午餐還不能轉盤');
  expect(popupOf(container)).not.toBeNull();
  expect(shellInert(container)).toBe(true);
  expect(cardNeed(container)).toBe('還差 1 個');
  expect(badges(container)[1]).toBe('2');
  expect(container.querySelector<HTMLButtonElement>('.spin-button')?.disabled).toBe(true);
  expect(container.querySelector(`button[aria-label="編輯 ${edited}"]`)).toBeNull();
  expect(document.activeElement).toBe(popupButton(container, '新增午餐餐點'));

  if (how === '稍後再說') await click(popupButton(container, '稍後再說'));
  else if (how === '✕') await click(container.querySelector('.dialog-popup button[aria-label="關閉"]') as HTMLButtonElement);
  else await keydown(document.body, 'Escape');

  expect(popupOf(container)).toBeNull();
  expect(shellInert(container)).toBe(false);
  expect(document.activeElement).toBe(editButton(container, focused));
});

test('不受「只跳一次」限制：同一時段已經跳過窗，補回 3 個後再取消仍會立即跳窗', async () => {
  withMeals(EDIT_MEALS);
  const { container, tabs } = await openAt(12, 0);
  // 第一次：取消鍋貼的午餐 → 午餐 3 變 2，跳窗
  await click(editButton(container, '鍋貼'));
  await click(dialogBoxes(editDialog(container))[1]);
  await click(dialogSubmit(editDialog(container)));
  expect(popupOf(container)?.querySelector('h2')?.textContent).toBe('午餐還不能轉盤');
  await click(popupButton(container, '稍後再說'));

  // 到晚餐（鍋貼、飯糰、水餃，3 個）把水餃加勾午餐：晚餐前後都是 3 個不跳窗，午餐回到 3 個
  await click(tabs[2]);
  expect(popupOf(container)).toBeNull();
  await click(editButton(container, '水餃'));
  await click(dialogBoxes(editDialog(container))[1]);
  await click(dialogSubmit(editDialog(container)));
  expect(popupOf(container)).toBeNull();
  await click(tabs[1]);
  expect(popupOf(container)).toBeNull(); // 午餐足夠，沒有彈窗
  expect(badges(container)[1]).toBe('3');

  // 第二次：午餐這次開啟已經跳過窗，取消水餃的午餐，午餐 3 變 2，仍然立即跳窗
  await click(editButton(container, '水餃'));
  await click(dialogBoxes(editDialog(container))[1]);
  await click(dialogSubmit(editDialog(container)));
  expect(popupOf(container)?.querySelector('h2')?.textContent).toBe('午餐還不能轉盤');
});

test('儲存前目前時段就不足：改名、取消勾選（仍不足）都不跳窗', async () => {
  withMeals([meal('1', '蛋餅', ['lunch']), meal('2', '鍋貼', ['lunch'])]);
  const { container } = await openAt(12, 0);
  await click(editButton(container, '蛋餅'));
  await type(dialogInput(editDialog(container)), '起司蛋餅');
  await click(dialogSubmit(editDialog(container)));
  expect(popupOf(container)).toBeNull();
  expect(badges(container)[1]).toBe('2');

  await click(editButton(container, '鍋貼'));
  await click(dialogBoxes(editDialog(container))[1]); // 取消午餐，改勾晚餐
  await click(dialogBoxes(editDialog(container))[2]);
  await click(dialogSubmit(editDialog(container)));
  expect(popupOf(container)).toBeNull(); // 2 個變 1 個，不再跳窗
  expect(badges(container)[1]).toBe('1');
  expect(container.querySelector<HTMLButtonElement>('.spin-button')?.disabled).toBe(true);
});

test('其他時段因此不足：目前時段不跳窗；切過去依 #14 規則跳一次，關閉後焦點回到那個分頁', async () => {
  withMeals([...EDIT_MEALS, meal('5', '炒飯', ['dinner'])]);
  const { container, tabs } = await openAt(12, 0);
  // 取消鍋貼的晚餐、保留午餐（晚餐 鍋貼、飯糰、水餃、炒飯 → 3 個，仍足夠）；再取消飯糰的晚餐 → 晚餐 2 個
  await click(editButton(container, '鍋貼'));
  await click(dialogBoxes(editDialog(container))[2]);
  await click(dialogSubmit(editDialog(container)));
  await click(editButton(container, '飯糰'));
  await click(dialogBoxes(editDialog(container))[2]);
  await click(dialogSubmit(editDialog(container)));
  expect(popupOf(container)).toBeNull();
  expect(badges(container)).toEqual(['0', '3', '2', '0']);

  tabs[2].focus();
  await click(tabs[2]);
  expect(popupOf(container)?.querySelector('h2')?.textContent).toBe('晚餐還不能轉盤');
  await keydown(document.body, 'Escape');
  expect(document.activeElement).toBe(tabs[2]); // 不是編輯造成的彈窗：焦點回到觸發的分頁
});

test('編輯造成的彈窗關閉後，下一個由切換時段造成的彈窗仍把焦點還給分頁（相鄰列的記錄已清除）', async () => {
  withMeals([...EDIT_MEALS, meal('5', '炒飯', ['latenight'])]);
  const { container, tabs } = await openAt(12, 0);
  await click(editButton(container, '蛋餅'));
  await click(dialogBoxes(editDialog(container))[1]); // 取消午餐、蛋餅改勾早餐
  await click(dialogBoxes(editDialog(container))[0]);
  await click(dialogSubmit(editDialog(container)));
  expect(popupOf(container)).not.toBeNull();
  await click(popupButton(container, '稍後再說'));
  expect(document.activeElement).toBe(editButton(container, '鍋貼'));

  tabs[3].focus();
  await click(tabs[3]); // 宵夜 1 個：第一次切到，跳窗
  expect(popupOf(container)?.querySelector('h2')?.textContent).toBe('宵夜還不能轉盤');
  await click(popupButton(container, '稍後再說'));
  expect(document.activeElement).toBe(tabs[3]);
});

test('編輯造成不足後按彈窗的「新增〇〇餐點」：彈窗關閉、新增表單開啟並預勾該時段', async () => {
  withMeals(EDIT_MEALS);
  const { container } = await openAt(12, 0);
  await click(editButton(container, '鍋貼'));
  await click(dialogBoxes(editDialog(container))[1]);
  await click(dialogSubmit(editDialog(container)));
  await click(popupButton(container, '新增午餐餐點'));

  expect(popupOf(container)).toBeNull();
  expect(dialogTitle(container)).toBe('新增餐點');
  expect(dialogBoxes(editDialog(container)).map((box) => box.checked)).toEqual([false, true, false, false]);
});

test('轉動中：每列的「編輯」是原生 disabled，按了不會開表單；轉盤停下後恢復', async () => {
  withMeals(EDIT_MEALS);
  const { container } = await openAt(12, 0);
  vi.spyOn(Math, 'random').mockReturnValue(0.5);
  await click(container.querySelector('.spin-button') as HTMLButtonElement);

  const buttons = Array.from(container.querySelectorAll<HTMLButtonElement>('button[aria-label^="編輯 "]'));
  expect(buttons).toHaveLength(3);
  expect(buttons.every((button) => button.hasAttribute('disabled'))).toBe(true);
  await click(buttons[0]);
  expect(container.querySelector('[role="dialog"]')).toBeNull();

  await endTransition(container.querySelector('.wheel-disc') as HTMLElement);
  expect(buttons.every((button) => !button.disabled)).toBe(true);
  await click(buttons[0]);
  expect(dialogTitle(container)).toBe('編輯餐點');
});

test('main 回報失敗：不更新清單與計數，表單保持開啟並保留輸入，不跳窗', async () => {
  editMeal = vi.fn(async () => ({ ok: false, error: 'write-failed' }) as const);
  withMeals(EDIT_MEALS);
  const { container } = await openAt(12, 0);
  await click(editButton(container, '鍋貼'));
  const dialog = editDialog(container);
  await type(dialogInput(dialog), '起司鍋貼');
  await click(dialogBoxes(dialog)[1]);
  await click(dialogSubmit(dialog));

  expect(editMeal).toHaveBeenCalledTimes(1);
  expect(editDialog(container)).not.toBeNull();
  expect(dialogInput(dialog).value).toBe('起司鍋貼');
  expect(rows(container)).toEqual(['蛋餅午餐', '鍋貼午餐晚餐', '飯糰午餐晚餐']);
  expect(badges(container)).toEqual(['0', '3', '3', '0']);
  expect(popupOf(container)).toBeNull();
});

test('編輯時同名在表單內就被擋下（比對整個餐點庫，排除自己）', async () => {
  withMeals(EDIT_MEALS);
  const { container } = await openAt(12, 0);
  await click(editButton(container, '蛋餅'));
  const dialog = editDialog(container);
  await type(dialogInput(dialog), '水餃'); // 水餃只在晚餐，清單看不到
  expect(dialogSubmit(dialog).disabled).toBe(true);
  expect(dialog.textContent).toContain('餐點已存在：已有「水餃」');
  await type(dialogInput(dialog), 'ＢＵＲＧＥＲ');
  expect(dialogSubmit(dialog).disabled).toBe(false);
});
