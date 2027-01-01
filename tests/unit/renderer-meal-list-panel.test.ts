// @vitest-environment jsdom
import { act, createElement, createRef } from 'react';
import type { RefObject } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, test, vi } from 'vitest';
import { MealListPanel } from '../../src/renderer/MealListPanel';
import type { Meal } from '../../src/shared/hunger-api';
import type { Mounted } from './support/render';
import { click, mount } from './support/render';

let mounted: Mounted | undefined;

afterEach(async () => {
  await mounted?.unmount();
  mounted = undefined;
});

const meal = (id: string, name: string, periods: Meal['periods']): Meal => ({ id, name, periods, createdAt: '2026-12-25T12:00:00+08:00' });

interface PanelProps {
  period?: 'breakfast' | 'lunch' | 'dinner' | 'latenight';
  meals?: Meal[];
  onAdd?: () => void;
  onEdit?: (meal: Meal) => void;
  onDelete?: (meal: Meal) => void;
  editDisabled?: boolean;
  deleteDisabled?: boolean;
  highlightedId?: string | null;
  editButtonsRef?: RefObject<Map<string, HTMLButtonElement>>;
  deleteButtons?: RefObject<Map<string, HTMLButtonElement>>;
  resultId?: string | null;
}

function panelElement(props: PanelProps) {
  return createElement(MealListPanel, {
    period: props.period ?? 'dinner',
    meals: props.meals ?? [],
    onAdd: props.onAdd ?? (() => undefined),
    onEdit: props.onEdit ?? (() => undefined),
    onDelete: props.onDelete ?? (() => undefined),
    editDisabled: props.editDisabled,
    deleteDisabled: props.deleteDisabled,
    highlightedId: props.highlightedId,
    editButtonsRef: props.editButtonsRef,
    deleteButtons: props.deleteButtons ?? { current: new Map<string, HTMLButtonElement>() },
    resultId: props.resultId,
  });
}

async function mountPanel(props: PanelProps = {}) {
  mounted = await mount(panelElement(props));
  return mounted.container;
}

test('根元素帶 data-testid="meal-list-panel"，標題為「〇〇的餐點」，副標為「N 個・依新增時間排序」', async () => {
  const container = await mountPanel({ meals: [meal('1', '滷肉飯', ['dinner']), meal('2', '牛排', ['dinner'])] });
  const section = container.querySelector('section');
  expect(section?.getAttribute('data-testid')).toBe('meal-list-panel');
  expect(container.querySelector('h2')?.textContent).toBe('晚餐的餐點');
  expect(container.querySelector('.meal-panel-subtitle')?.textContent).toBe('2 個・依新增時間排序');
  expect(section?.getAttribute('aria-labelledby')).toBe(container.querySelector('h2')?.id);
});

test('清單標題的「新增餐點」按鈕位於面板之內，名稱只有「新增餐點」（圖示不讀出），按下呼叫 onAdd', async () => {
  const onAdd = vi.fn();
  const container = await mountPanel({ onAdd });
  const button = container.querySelector('[data-testid="meal-list-panel"] button') as HTMLButtonElement;
  expect(button.textContent).toBe('新增餐點');
  expect(button.getAttribute('type')).toBe('button');
  expect(button.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  await click(button);
  expect(onAdd).toHaveBeenCalledTimes(1);
});

test('可取得「新增餐點」按鈕的 ref（關閉表單後焦點用）', async () => {
  const ref = createRef<HTMLButtonElement>();
  mounted = await mount(createElement(MealListPanel, { ...panelElement({ period: 'lunch' }).props, addButtonRef: ref }));
  expect(ref.current?.textContent).toBe('新增餐點');
});

test('每列是 listitem：名稱與它所屬全部時段的標籤（依固定順序），沒有其他文字', async () => {
  const container = await mountPanel({
    meals: [meal('1', '滷肉飯', ['lunch', 'dinner']), meal('2', '水餃', ['breakfast', 'lunch', 'dinner', 'latenight'])],
  });
  const rows = Array.from(container.querySelectorAll('ul > li'));
  expect(rows.map((row) => row.querySelector('.meal-name')?.textContent)).toEqual(['滷肉飯', '水餃']);
  expect(rows.map((row) => Array.from(row.querySelectorAll('.period-tag')).map((tag) => tag.textContent))).toEqual([
    ['午餐', '晚餐'],
    ['早餐', '午餐', '晚餐', '宵夜'],
  ]);
  expect(rows.map((row) => row.textContent)).toEqual(['滷肉飯午餐晚餐', '水餃早餐午餐晚餐宵夜']);
  expect(container.querySelector('.meal-panel-empty')).toBeNull();
});

test('addDisabled 時「新增餐點」是原生 disabled，按下不會呼叫 onAdd；預設可按', async () => {
  const onAdd = vi.fn();
  const enabled = await mountPanel({ onAdd });
  expect((enabled.querySelector('[data-testid="meal-list-panel"] button') as HTMLButtonElement).disabled).toBe(false);
  await mounted?.unmount();

  mounted = await mount(createElement(MealListPanel, { ...panelElement({ onAdd }).props, addDisabled: true }));
  const button = mounted.container.querySelector('[data-testid="meal-list-panel"] button') as HTMLButtonElement;
  expect(button.hasAttribute('disabled')).toBe(true);
  await click(button);
  expect(onAdd).not.toHaveBeenCalled();
});

test('名稱以文字節點顯示，不當成 HTML', async () => {
  const container = await mountPanel({ meals: [meal('1', '<img src=x onerror=alert(1)>', ['dinner'])] });
  expect(container.querySelector('img')).toBeNull();
  expect(container.querySelector('.meal-name')?.textContent).toBe('<img src=x onerror=alert(1)>');
});

test('沒有餐點時顯示空狀態（圖示不讀出），空狀態不是 listitem', async () => {
  const container = await mountPanel({ period: 'latenight' });
  expect(container.querySelector('h2')?.textContent).toBe('宵夜的餐點');
  expect(container.querySelector('.meal-panel-subtitle')?.textContent).toBe('0 個・依新增時間排序');
  expect(container.textContent).toContain('這個時段還沒有餐點');
  expect(container.textContent).toContain('按「新增餐點」加入第一個');
  expect(container.querySelector('.meal-panel-empty svg')?.getAttribute('aria-hidden')).toBe('true');
  expect(container.querySelector('li')).toBeNull();
});

test.each([
  [1, ['還需要第 2 個餐點', '還需要第 3 個餐點']],
  [2, ['還需要第 3 個餐點']],
])('%i 個餐點：既有餐點之後以虛線列標出還缺的位置，虛線列不是 listitem（契約 §7.3）', async (count, expected) => {
  const meals = [meal('1', '滷肉飯', ['dinner']), meal('2', '牛排', ['dinner'])].slice(0, count);
  const container = await mountPanel({ meals });
  const pending = Array.from(container.querySelectorAll('.meal-row-pending'));
  expect(pending.map((row) => row.textContent)).toEqual(expected);
  expect(container.querySelectorAll('li')).toHaveLength(count);
  expect(container.querySelectorAll('li .meal-row-pending')).toHaveLength(0);
  expect(container.querySelectorAll('ul .meal-row-pending')).toHaveLength(0);
  // 依序排在餐點列之後（DOM 順序＝由上往下）
  const list = container.querySelector('ul') as HTMLElement;
  expect(pending.every((row) => list.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
  expect(pending.every((row) => row.getAttribute('role') === null)).toBe(true);
  expect(container.querySelector('.meal-panel-empty')).toBeNull();
});

test('0 個餐點只顯示空狀態，不顯示虛線列；3 個以上也沒有虛線列', async () => {
  const empty = await mountPanel();
  expect(empty.querySelector('.meal-row-pending')).toBeNull();
  await mounted?.unmount();
  const three = await mountPanel({ meals: [meal('1', 'a', ['dinner']), meal('2', 'b', ['dinner']), meal('3', 'c', ['dinner'])] });
  expect(three.querySelector('.meal-row-pending')).toBeNull();
  expect(three.querySelectorAll('li')).toHaveLength(3);
});

// ---------- 列尾按鈕：刪除（Issue #17）與編輯（Issue #16）（設計稿 §4.7、契約 §7.3） ----------

function rowButtons(container: HTMLElement, prefix: '編輯' | '刪除'): HTMLButtonElement[] {
  return Array.from(container.querySelectorAll<HTMLButtonElement>(`li button[aria-label^="${prefix} "]`));
}

function deleteButtons(container: HTMLElement): HTMLButtonElement[] {
  return rowButtons(container, '刪除');
}

function editButtons(container: HTMLElement): HTMLButtonElement[] {
  return rowButtons(container, '編輯');
}

test('每列右側有兩顆按鈕：先「編輯」、後「刪除」，都在各自那一列的動作區內', async () => {
  const container = await mountPanel({ meals: [meal('1', '滷肉飯', ['dinner']), meal('2', '牛排', ['dinner'])] });
  const rows = Array.from(container.querySelectorAll('li'));
  expect(rows.map((row) => Array.from(row.querySelectorAll('.meal-row-actions button')).map((button) => button.getAttribute('aria-label')))).toEqual([
    ['編輯 滷肉飯', '刪除 滷肉飯'],
    ['編輯 牛排', '刪除 牛排'],
  ]);
});

test('每列有「刪除」圖示按鈕：aria-label「刪除 X」，圖示不讀出，列的文字與名稱不受影響', async () => {
  const container = await mountPanel({ meals: [meal('1', '滷肉飯', ['dinner']), meal('2', '<b>牛</b>', ['dinner'])] });
  const buttons = deleteButtons(container);
  expect(buttons.map((button) => button.getAttribute('aria-label'))).toEqual(['刪除 滷肉飯', '刪除 <b>牛</b>']);
  for (const button of buttons) {
    expect(button.getAttribute('type')).toBe('button');
    expect(button.textContent).toBe('');
    expect(button.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(button.disabled).toBe(false);
  }
  // 名稱仍是文字節點；按鈕在各自那一列之內
  expect(container.querySelector('b')).toBeNull();
  expect(Array.from(container.querySelectorAll('li')).map((row) => row.textContent)).toEqual(['滷肉飯晚餐', '<b>牛</b>晚餐']);
});

test('按下某一列的刪除：以那一列的餐點呼叫 onDelete（只有一次）', async () => {
  const onDelete = vi.fn();
  const first = meal('1', '滷肉飯', ['dinner']);
  const second = meal('2', '牛排', ['lunch', 'dinner']);
  const container = await mountPanel({ meals: [first, second], onDelete });
  await click(deleteButtons(container)[1]);
  expect(onDelete).toHaveBeenCalledTimes(1);
  expect(onDelete).toHaveBeenCalledWith(second);
});

test('deleteDisabled 時所有刪除按鈕都是原生 disabled，按下不會呼叫 onDelete；預設可按', async () => {
  const onDelete = vi.fn();
  const meals = [meal('1', '滷肉飯', ['dinner']), meal('2', '牛排', ['dinner'])];
  mounted = await mount(panelElement({ meals, onDelete, deleteDisabled: true }));
  const buttons = deleteButtons(mounted.container);
  expect(buttons).toHaveLength(2);
  for (const button of buttons) {
    expect(button.hasAttribute('disabled')).toBe(true);
    await click(button);
  }
  expect(onDelete).not.toHaveBeenCalled();
});

test('刪除按鈕登記在 deleteButtons（以餐點 id 為鍵），列被移除時一併登出', async () => {
  const buttons = { current: new Map<string, HTMLButtonElement>() };
  const meals = [meal('1', '滷肉飯', ['dinner']), meal('2', '牛排', ['dinner'])];
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => root.render(panelElement({ meals, deleteButtons: buttons })));
  expect(Array.from(buttons.current.keys())).toEqual(['1', '2']);
  expect(buttons.current.get('2')?.getAttribute('aria-label')).toBe('刪除 牛排');
  expect(buttons.current.get('2')).toBe(deleteButtons(container)[1]);

  await act(async () => root.render(panelElement({ meals: [meals[1]], deleteButtons: buttons })));
  expect(Array.from(buttons.current.keys())).toEqual(['2']);
  expect(buttons.current.get('2')).toBe(deleteButtons(container)[0]);

  await act(async () => root.unmount());
  expect(buttons.current.size).toBe(0);
  container.remove();
});

test('每列有「編輯 X」圖示按鈕（原生 button、圖示不讀出、沒有文字），按下以該餐點呼叫 onEdit；名稱與標籤的文字不受影響', async () => {
  const lunch = meal('1', '滷肉飯', ['lunch', 'dinner']);
  const onEdit = vi.fn();
  const container = await mountPanel({ meals: [lunch, meal('2', '水餃', ['dinner'])], onEdit });
  const buttons = editButtons(container);
  expect(buttons.map((button) => button.getAttribute('aria-label'))).toEqual(['編輯 滷肉飯', '編輯 水餃']);
  expect(buttons[0].getAttribute('type')).toBe('button');
  expect(buttons[0].classList.contains('icon-button')).toBe(true);
  expect(buttons[0].textContent).toBe('');
  expect(buttons[0].querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  expect(buttons[0].disabled).toBe(false);
  await click(buttons[0]);
  expect(onEdit).toHaveBeenCalledTimes(1);
  expect(onEdit).toHaveBeenCalledWith(lunch);
});

test('editDisabled 時各列「編輯」是原生 disabled，按下不會呼叫 onEdit', async () => {
  const onEdit = vi.fn();
  mounted = await mount(panelElement({ meals: [meal('1', '滷肉飯', ['dinner'])], onEdit, editDisabled: true }));
  const button = editButtons(mounted.container)[0];
  expect(button.hasAttribute('disabled')).toBe(true);
  await click(button);
  expect(onEdit).not.toHaveBeenCalled();
  // 「新增餐點」與「刪除」另外用 addDisabled、deleteDisabled 控制，不被 editDisabled 帶動
  expect((mounted.container.querySelector('[data-testid="meal-list-panel"] button') as HTMLButtonElement).disabled).toBe(false);
  expect(deleteButtons(mounted.container)[0].disabled).toBe(false);
});

test('editButtonsRef 登記各列「編輯」按鈕（餐點 id → 按鈕），列離開清單或卸載後移除', async () => {
  const registry: RefObject<Map<string, HTMLButtonElement>> = { current: new Map() };
  const props = { editButtonsRef: registry };
  mounted = await mount(panelElement({ ...props, meals: [meal('a', '滷肉飯', ['dinner']), meal('b', '水餃', ['dinner'])] }));
  expect(Array.from(registry.current.keys()).sort()).toEqual(['a', 'b']);
  expect(registry.current.get('b')?.getAttribute('aria-label')).toBe('編輯 水餃');
  expect(registry.current.get('b')?.isConnected).toBe(true);

  await act(async () => {
    // 重新繪製成只剩一列：另一列的登記被移除
    mounted?.rerender(panelElement({ ...props, meals: [meal('b', '水餃', ['dinner'])] }));
  });
  expect(Array.from(registry.current.keys())).toEqual(['b']);

  await mounted.unmount();
  mounted = undefined;
  expect(registry.current.size).toBe(0);
});

// ---------- 本次結果與捲動提示（#15） ----------

const twelveMeals = () => Array.from({ length: 12 }, (_, i) => meal(`m${i}`, `餐點${String(i + 1).padStart(2, '0')}`, ['lunch']));
const scroller = (container: HTMLElement) => container.querySelector('[data-testid="meal-list-scroll"]') as HTMLElement;
const moreHint = (container: HTMLElement) => container.querySelector('.meal-list-more');

// jsdom 沒有版面：替內捲容器與各列編造尺寸（列高 62、列自容器頂端起往下排；容器可視高 clientHeight、捲動量 scrollTop）。
// 回傳 scrollTop 的存取，讓自動捲動改到的值可以讀出來。
function fakeLayout(container: HTMLElement, options: { clientHeight: number; scrollTop?: number; rowHeight?: number }) {
  const body = scroller(container);
  const rows = Array.from(container.querySelectorAll('li'));
  const rowHeight = options.rowHeight ?? 62;
  const state = { scrollTop: options.scrollTop ?? 0 };
  Object.defineProperty(body, 'clientHeight', { configurable: true, value: options.clientHeight });
  Object.defineProperty(body, 'scrollHeight', { configurable: true, value: rows.length * rowHeight });
  Object.defineProperty(body, 'scrollTop', { configurable: true, get: () => state.scrollTop, set: (value: number) => (state.scrollTop = value) });
  body.getBoundingClientRect = () => ({ top: 100, bottom: 100 + options.clientHeight }) as DOMRect;
  rows.forEach((row, index) => {
    row.getBoundingClientRect = () => {
      const top = 100 + index * rowHeight - state.scrollTop;
      return { top, bottom: top + rowHeight, height: rowHeight } as DOMRect;
    };
  });
  return state;
}

async function scrollTo(container: HTMLElement, state: { scrollTop: number }, top: number) {
  state.scrollTop = top;
  await act(async () => {
    scroller(container).dispatchEvent(new Event('scroll'));
  });
}

test('內捲容器帶 data-testid="meal-list-scroll"；沒有餐點時沒有這個容器', async () => {
  const container = await mountPanel({ meals: twelveMeals() });
  expect(scroller(container).querySelector('ul')).not.toBeNull();
  await mounted?.unmount();
  const empty = await mountPanel({});
  expect(empty.querySelector('[data-testid="meal-list-scroll"]')).toBeNull();
});

test('本次結果那一列設 aria-current="true"，名稱後有只含「本次結果」的標籤；其他列沒有', async () => {
  const container = await mountPanel({ meals: twelveMeals(), resultId: 'm4' });
  const rows = Array.from(container.querySelectorAll('li'));
  expect(rows.map((row) => row.getAttribute('aria-current'))).toEqual(rows.map((_, i) => (i === 4 ? 'true' : null)));
  expect(rows[4].classList.contains('meal-row-result')).toBe(true);
  expect(rows[4].querySelector('.meal-name-line')?.children[1].textContent).toBe('本次結果');
  expect(container.querySelectorAll('.result-badge')).toHaveLength(1);
  expect(rows[3].querySelector('.result-badge')).toBeNull();
  expect(rows[4].querySelector('.meal-name')?.textContent).toBe('餐點05'); // 名稱元素仍只含名稱
});

test('沒有結果（resultId 省略或 null）時沒有任何列標示', async () => {
  for (const resultId of [undefined, null]) {
    const container = await mountPanel({ meals: twelveMeals(), resultId });
    expect(container.querySelector('[aria-current]')).toBeNull();
    expect(container.querySelector('.result-badge')).toBeNull();
    await mounted?.unmount();
  }
});

test('放得下時不顯示「還有 N 個，向下捲動」', async () => {
  const container = await mountPanel({ meals: twelveMeals().slice(0, 3) });
  expect(moreHint(container)).toBeNull();
  fakeLayout(container, { clientHeight: 400 }); // 3 × 62 = 186，放得下
  await act(async () => {
    window.dispatchEvent(new Event('resize'));
  });
  expect(moreHint(container)).toBeNull();
});

test('放不下：底部顯示「還有 N 個，向下捲動」，N＝底緣超出可視範圍的列數（含只露出一部分的）；往下捲動後變少，捲到底隱藏', async () => {
  const container = await mountPanel({ meals: twelveMeals() });
  const layout = fakeLayout(container, { clientHeight: 300 });
  await act(async () => {
    window.dispatchEvent(new Event('resize')); // 視窗大小改變時重新量
  });
  // 列 i 的底緣 = 62 × (i + 1)；可視範圍底緣 300 → 第 5 列（底 310）起都超出：5–12 列共 8 個
  expect(moreHint(container)?.textContent).toBe('還有 8 個，向下捲動');
  expect(moreHint(container)?.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  expect(moreHint(container)?.parentElement?.getAttribute('data-testid')).toBe('meal-list-panel'); // 在內捲容器之外、面板之內
  expect(scroller(container).contains(moreHint(container))).toBe(false);

  await scrollTo(container, layout, 124); // 捲過 2 列：第 8 列（底 496 − 124 = 372）起超出 → 第 7 列底 434−124 = 310 也超出 → 6 個
  expect(moreHint(container)?.textContent).toBe('還有 6 個，向下捲動');
  await scrollTo(container, layout, 443); // 743 − 300 = 443：scrollTop + clientHeight = 743 ≥ scrollHeight − 1 → 捲到底
  expect(moreHint(container)).toBeNull();
  await scrollTo(container, layout, 0);
  expect(moreHint(container)?.textContent).toBe('還有 8 個，向下捲動');
});

test('餐點變少到放得下或清空後，提示消失', async () => {
  const container = await mountPanel({ meals: twelveMeals() });
  const layout = fakeLayout(container, { clientHeight: 300 });
  await scrollTo(container, layout, 0);
  expect(moreHint(container)).not.toBeNull();
  await act(async () => {
    mounted?.rerender(panelElement({ meals: [] }));
  });
  expect(moreHint(container)).toBeNull();
  expect(container.querySelector('.meal-panel-empty')).not.toBeNull();
});

test('結果列不在可視範圍時清單自動捲動，把它捲到可視範圍中央', async () => {
  const container = await mountPanel({ meals: twelveMeals() });
  const layout = fakeLayout(container, { clientHeight: 300 });
  await act(async () => {
    mounted?.rerender(panelElement({ meals: twelveMeals(), resultId: 'm10' }));
  });
  // 第 10 列（0 起算）頂 620、高 62；要放到可視高 300 的正中央：620 − (300 − 62) ÷ 2 = 501
  expect(layout.scrollTop).toBe(501);
});

test('結果列已完整可見就不捲動；只露出一部分（上緣或下緣）仍要捲', async () => {
  const container = await mountPanel({ meals: twelveMeals() });
  const layout = fakeLayout(container, { clientHeight: 300 });
  await act(async () => {
    mounted?.rerender(panelElement({ meals: twelveMeals(), resultId: 'm2' })); // 124–186，完整可見
  });
  expect(layout.scrollTop).toBe(0);
  await act(async () => {
    mounted?.rerender(panelElement({ meals: twelveMeals(), resultId: null }));
  });
  await act(async () => {
    mounted?.rerender(panelElement({ meals: twelveMeals(), resultId: 'm4' })); // 248–310：下緣露出不到
  });
  expect(layout.scrollTop).toBe(248 - (300 - 62) / 2); // 129
  await act(async () => {
    mounted?.rerender(panelElement({ meals: twelveMeals(), resultId: null }));
  });
  layout.scrollTop = 160; // 目標列 m2（124–186）上緣被捲出去
  await act(async () => {
    mounted?.rerender(panelElement({ meals: twelveMeals(), resultId: 'm2' }));
  });
  expect(layout.scrollTop).toBe(160 + (124 - 160) - (300 - 62) / 2); // 124 − 119 = 5
});

test('同一個結果重轉：resultId 先回 null 再出現，使用者捲走後會再捲回來', async () => {
  const container = await mountPanel({ meals: twelveMeals() });
  const layout = fakeLayout(container, { clientHeight: 300 });
  await act(async () => {
    mounted?.rerender(panelElement({ meals: twelveMeals(), resultId: 'm10' }));
  });
  expect(layout.scrollTop).toBe(501);
  await act(async () => {
    mounted?.rerender(panelElement({ meals: twelveMeals(), resultId: null }));
  });
  layout.scrollTop = 0; // 使用者自己捲回頂端
  await act(async () => {
    mounted?.rerender(panelElement({ meals: twelveMeals(), resultId: 'm10' }));
  });
  expect(layout.scrollTop).toBe(501);
});

// ---------- 「帶我去看」的高亮（#18，契約 §7.3、設計稿 19） ----------

// jsdom 沒有 scrollIntoView：補一個記錄呼叫的假實作，並記下是哪個元素被捲動
function stubScrollIntoView() {
  const scrolled: Element[] = [];
  const spy = vi.fn(function (this: Element) {
    scrolled.push(this);
  });
  Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: spy });
  return { scrolled, spy, restore: () => Reflect.deleteProperty(Element.prototype, 'scrollIntoView') };
}

test('highlightedId 指到的那一列：aria-current="true"、列內有只含「你剛才輸入的」的標籤、外觀加高亮樣式；其他列都沒有', async () => {
  const stub = stubScrollIntoView();
  try {
    const container = await mountPanel({
      meals: [meal('1', '滷肉飯', ['lunch', 'dinner']), meal('2', '水餃', ['lunch']), meal('3', '牛排', ['lunch'])],
      highlightedId: '2',
    });
    const rows = Array.from(container.querySelectorAll('ul > li'));
    expect(rows.map((row) => row.getAttribute('aria-current'))).toEqual([null, 'true', null]);
    expect(rows.map((row) => row.classList.contains('meal-row-highlight'))).toEqual([false, true, false]);
    const tags = Array.from(container.querySelectorAll('.meal-badge'));
    expect(tags.map((tag) => tag.textContent)).toEqual(['你剛才輸入的']);
    expect(tags[0].closest('li')).toBe(rows[1]);
    expect(rows[1].querySelector('.meal-name')?.textContent).toBe('水餃'); // 名稱文字節點不受標籤影響
    expect(rows.map((row) => row.textContent)).toEqual(['滷肉飯午餐晚餐', '水餃你剛才輸入的午餐', '牛排午餐']);
  } finally {
    stub.restore();
  }
});

test('高亮時清單捲到那一列（最小捲動量，底部不留空）；換一列高亮再捲一次，沒有高亮時不捲', async () => {
  const stub = stubScrollIntoView();
  try {
    const meals = [meal('1', '滷肉飯', ['lunch']), meal('2', '水餃', ['lunch'])];
    mounted = await mount(panelElement({ meals }));
    expect(stub.spy).not.toHaveBeenCalled();

    await act(async () => {
      mounted?.rerender(panelElement({ meals, highlightedId: '2' }));
    });
    expect(stub.spy).toHaveBeenCalledTimes(1);
    expect(stub.spy).toHaveBeenCalledWith({ block: 'nearest' });
    expect(stub.scrolled[0].querySelector('.meal-name')?.textContent).toBe('水餃');

    await act(async () => {
      mounted?.rerender(panelElement({ meals, highlightedId: '1' }));
    });
    expect(stub.scrolled[1].querySelector('.meal-name')?.textContent).toBe('滷肉飯');

    await act(async () => {
      mounted?.rerender(panelElement({ meals, highlightedId: null }));
    });
    expect(stub.spy).toHaveBeenCalledTimes(2);
    expect(mounted.container.querySelector('[aria-current]')).toBeNull();
    expect(mounted.container.querySelector('.meal-badge')).toBeNull();
  } finally {
    stub.restore();
  }
});

test('highlightedId 不在目前清單裡：沒有任何列高亮，也不會捲動或出錯', async () => {
  const stub = stubScrollIntoView();
  try {
    const container = await mountPanel({ meals: [meal('1', '滷肉飯', ['lunch'])], highlightedId: 'no-such-id' });
    expect(container.querySelector('[aria-current]')).toBeNull();
    expect(container.querySelector('.meal-badge')).toBeNull();
    expect(stub.spy).not.toHaveBeenCalled();
  } finally {
    stub.restore();
  }
});

// ---------- 「本次結果」與「你剛才輸入的」並存（#15 × #18 合併） ----------

test('結果列與高亮列是不同列時，兩個標籤各在自己那一列；自動捲到的是結果列，不是高亮列', async () => {
  const stub = stubScrollIntoView();
  try {
    const container = await mountPanel({ meals: twelveMeals() });
    const layout = fakeLayout(container, { clientHeight: 300 });
    await act(async () => {
      mounted?.rerender(panelElement({ meals: twelveMeals(), highlightedId: 'm0', resultId: 'm10' }));
    });
    const rows = Array.from(container.querySelectorAll('li'));
    expect(rows.map((row) => row.getAttribute('aria-current'))).toEqual(rows.map((_, i) => (i === 0 || i === 10 ? 'true' : null)));
    expect(rows[0].querySelector('.meal-badge')?.textContent).toBe('你剛才輸入的');
    expect(rows[0].querySelector('.result-badge')).toBeNull();
    expect(rows[10].querySelector('.result-badge')?.textContent).toBe('本次結果');
    expect(rows[10].querySelector('.meal-badge')).toBeNull();
    expect(layout.scrollTop).toBe(501); // 620 − (300 − 62) ÷ 2：捲到結果列 m10，不是第一個 aria-current 的高亮列 m0
  } finally {
    stub.restore();
  }
});

test('同一列既是結果又是高亮：兩個標籤都在，名稱後依序是「本次結果」「你剛才輸入的」', async () => {
  const stub = stubScrollIntoView();
  try {
    const container = await mountPanel({ meals: twelveMeals().slice(0, 3), highlightedId: 'm1', resultId: 'm1' });
    const row = container.querySelectorAll('li')[1];
    expect(row.getAttribute('aria-current')).toBe('true');
    expect(row.className).toBe('meal-row meal-row-result meal-row-highlight');
    expect(Array.from(row.querySelector('.meal-name-line')?.children ?? []).map((child) => child.textContent)).toEqual([
      '餐點02',
      '本次結果',
      '你剛才輸入的',
    ]);
  } finally {
    stub.restore();
  }
});
