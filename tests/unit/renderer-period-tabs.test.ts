// @vitest-environment jsdom
import { createElement, createRef } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { PeriodTabs } from '../../src/renderer/PeriodTabs';
import type { Mounted } from './support/render';
import { click, keydown, mount } from './support/render';

let mounted: Mounted | undefined;

afterEach(async () => {
  await mounted?.unmount();
  mounted = undefined;
});

const COUNTS = { breakfast: 0, lunch: 2, dinner: 3, latenight: 12 };

async function mountTabs(selected: 'breakfast' | 'lunch' | 'dinner' | 'latenight' = 'lunch', onSelect = vi.fn()) {
  mounted = await mount(createElement(PeriodTabs, { selected, counts: COUNTS, onSelect }));
  const tablist = mounted.container.querySelector('[role="tablist"]');
  const tabs = Array.from(mounted.container.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
  return { tablist, tabs, onSelect };
}

test('分頁容器與四個分頁依序為早餐、午餐、晚餐、宵夜', async () => {
  const { tablist, tabs } = await mountTabs();
  expect(tablist?.getAttribute('aria-label')).toBe('時段');
  expect(tabs.map((tab) => tab.tagName)).toEqual(['BUTTON', 'BUTTON', 'BUTTON', 'BUTTON']);
  expect(tabs.map((tab) => tab.textContent)).toEqual(['早餐0', '午餐2', '晚餐3', '宵夜12']);
});

test('只有選中的分頁 aria-selected 為 true 且 tabindex 為 0（roving tabindex）', async () => {
  const { tabs } = await mountTabs('dinner');
  expect(tabs.map((tab) => tab.getAttribute('aria-selected'))).toEqual(['false', 'false', 'true', 'false']);
  expect(tabs.map((tab) => tab.getAttribute('tabindex'))).toEqual(['-1', '-1', '0', '-1']);
});

test('徽章文字只有數字；數量少於 3 個時為錯誤樣式並帶一個無文字的 SVG 圖示', async () => {
  const { tabs } = await mountTabs();
  const badges = tabs.map((tab) => tab.querySelector('[data-testid="period-badge"]'));
  expect(badges.map((badge) => badge?.textContent)).toEqual(['0', '2', '3', '12']);
  expect(badges.map((badge) => badge?.classList.contains('badge-error'))).toEqual([true, true, false, false]);
  expect(badges.map((badge) => badge?.querySelectorAll('svg').length)).toEqual([1, 1, 0, 0]);
  const icon = badges[0]?.querySelector('svg');
  expect(icon?.getAttribute('aria-hidden')).toBe('true');
  expect(icon?.textContent).toBe('');
});

test('點擊分頁會通知選取的時段', async () => {
  const { tabs, onSelect } = await mountTabs();
  await click(tabs[3]);
  expect(onSelect).toHaveBeenCalledExactlyOnceWith('latenight');
});

test('方向鍵只移動焦點、不選取，並在兩端循環', async () => {
  const { tabs, onSelect } = await mountTabs('lunch');

  tabs[3].focus();
  expect(await keydown(tabs[3], 'ArrowRight')).toBe(false); // 已 preventDefault
  expect(document.activeElement).toBe(tabs[0]); // 宵夜 → 早餐

  await keydown(tabs[0], 'ArrowLeft');
  expect(document.activeElement).toBe(tabs[3]); // 早餐 → 宵夜

  await keydown(tabs[3], 'ArrowLeft');
  expect(document.activeElement).toBe(tabs[2]);
  await keydown(tabs[2], 'ArrowRight');
  expect(document.activeElement).toBe(tabs[3]);

  expect(onSelect).not.toHaveBeenCalled();
});

test('其他按鍵不移動焦點、也不攔截', async () => {
  const { tabs, onSelect } = await mountTabs('lunch');
  tabs[1].focus();
  expect(await keydown(tabs[1], 'ArrowDown')).toBe(true);
  expect(await keydown(tabs[1], 'a')).toBe(true);
  expect(document.activeElement).toBe(tabs[1]);
  expect(onSelect).not.toHaveBeenCalled();
});

test('預設可以操作；disabled 時四個分頁都是原生 disabled，點擊不會選取', async () => {
  const enabled = await mountTabs('lunch');
  expect(enabled.tabs.map((tab) => tab.disabled)).toEqual([false, false, false, false]);
  await mounted?.unmount();

  const onSelect = vi.fn();
  mounted = await mount(createElement(PeriodTabs, { selected: 'lunch', counts: COUNTS, onSelect, disabled: true }));
  const tabs = Array.from(mounted.container.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
  expect(tabs.map((tab) => tab.hasAttribute('disabled'))).toEqual([true, true, true, true]);
  await click(tabs[3]);
  expect(onSelect).not.toHaveBeenCalled();
  // 停用不改變選中狀態與 roving tabindex
  expect(tabs.map((tab) => tab.getAttribute('aria-selected'))).toEqual(['false', 'true', 'false', 'false']);
  expect(tabs.map((tab) => tab.getAttribute('tabindex'))).toEqual(['-1', '0', '-1', '-1']);
});

test('selectedTabRef 永遠指到目前選中的分頁（彈窗關閉後的焦點用）', async () => {
  const selectedTabRef = createRef<HTMLButtonElement>();
  mounted = await mount(createElement(PeriodTabs, { selected: 'dinner', counts: COUNTS, onSelect: vi.fn(), selectedTabRef }));
  const tabs = Array.from(mounted.container.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
  expect(selectedTabRef.current).toBe(tabs[2]);
  await mounted.unmount();
  mounted = await mount(createElement(PeriodTabs, { selected: 'breakfast', counts: COUNTS, onSelect: vi.fn(), selectedTabRef }));
  expect(selectedTabRef.current).toBe(mounted.container.querySelector('[role="tab"]'));
});
