// @vitest-environment jsdom
import { createElement } from 'react';
import { afterEach, expect, test } from 'vitest';
import { MealListPanel } from '../../src/renderer/MealListPanel';
import type { Mounted } from './support/render';
import { mount } from './support/render';

let mounted: Mounted | undefined;

afterEach(async () => {
  await mounted?.unmount();
  mounted = undefined;
});

test('標題為「〇〇的餐點」，副標為「N 個・依新增時間排序」', async () => {
  mounted = await mount(createElement(MealListPanel, { period: 'dinner', count: 5 }));
  expect(mounted.container.querySelector('h2')?.textContent).toBe('晚餐的餐點');
  expect(mounted.container.querySelector('.meal-panel-subtitle')?.textContent).toBe('5 個・依新增時間排序');
  expect(mounted.container.querySelector('section')?.getAttribute('aria-labelledby')).toBe(
    mounted.container.querySelector('h2')?.id,
  );
});

test('N 為 0 時顯示空狀態（圖示不讀出）', async () => {
  mounted = await mount(createElement(MealListPanel, { period: 'latenight', count: 0 }));
  expect(mounted.container.querySelector('h2')?.textContent).toBe('宵夜的餐點');
  expect(mounted.container.querySelector('.meal-panel-subtitle')?.textContent).toBe('0 個・依新增時間排序');
  expect(mounted.container.textContent).toContain('這個時段還沒有餐點');
  expect(mounted.container.textContent).toContain('按「新增餐點」加入第一個');
  expect(mounted.container.querySelector('.meal-panel-empty svg')?.getAttribute('aria-hidden')).toBe('true');
});

test('N 大於 0 時不顯示空狀態', async () => {
  mounted = await mount(createElement(MealListPanel, { period: 'breakfast', count: 1 }));
  expect(mounted.container.textContent).not.toContain('這個時段還沒有餐點');
});
