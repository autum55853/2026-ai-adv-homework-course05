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
  onDelete?: (meal: Meal) => void;
  deleteDisabled?: boolean;
  deleteButtons?: RefObject<Map<string, HTMLButtonElement>>;
}

function panelElement(props: PanelProps) {
  return createElement(MealListPanel, {
    period: props.period ?? 'dinner',
    meals: props.meals ?? [],
    onAdd: props.onAdd ?? (() => undefined),
    onDelete: props.onDelete ?? (() => undefined),
    deleteDisabled: props.deleteDisabled,
    deleteButtons: props.deleteButtons ?? { current: new Map<string, HTMLButtonElement>() },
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

// ---------- 刪除按鈕（Issue #17、設計稿 §4.7、契約 §7.3） ----------

function deleteButtons(container: HTMLElement): HTMLButtonElement[] {
  return Array.from(container.querySelectorAll<HTMLButtonElement>('li button'));
}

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
