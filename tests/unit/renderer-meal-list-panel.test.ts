// @vitest-environment jsdom
import { createElement, createRef } from 'react';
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

async function mountPanel(props: { period?: 'breakfast' | 'lunch' | 'dinner' | 'latenight'; meals?: Meal[]; onAdd?: () => void } = {}) {
  mounted = await mount(createElement(MealListPanel, { period: props.period ?? 'dinner', meals: props.meals ?? [], onAdd: props.onAdd ?? (() => undefined) }));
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
  mounted = await mount(createElement(MealListPanel, { period: 'lunch', meals: [], onAdd: () => undefined, addButtonRef: ref }));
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

  mounted = await mount(createElement(MealListPanel, { period: 'dinner', meals: [], onAdd, addDisabled: true }));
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
