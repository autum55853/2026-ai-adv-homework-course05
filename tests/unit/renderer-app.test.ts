// @vitest-environment jsdom
import { act, createElement } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { App } from '../../src/renderer/App';
import type { Mounted } from './support/render';
import { click, keydown, mount } from './support/render';

let mounted: Mounted | undefined;

// 只假造 Date：保留真實計時器，React 的 act() 才不會卡住
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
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
