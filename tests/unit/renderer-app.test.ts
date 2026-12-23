// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, test } from 'vitest';
import { App } from '../../src/renderer/App';

// React 的 act() 需要這個旗標，否則會警告
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

test('空殼畫面的頁首左側顯示品牌圖示、「Hunger」與副標「現在吃什麼」', async () => {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(createElement(App));
  });

  const header = container.querySelector('header');
  expect(header).not.toBeNull();
  expect(header?.querySelector('svg')).not.toBeNull(); // 品牌圖示（內嵌 SVG，不連網）
  expect(header?.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true'); // 裝飾用圖示，不讀出
  expect(header?.textContent).toBe('Hunger現在吃什麼');
  expect(container.querySelector('h1')?.textContent).toBe('Hunger');

  await act(async () => {
    root.unmount();
  });
  container.remove();
});
