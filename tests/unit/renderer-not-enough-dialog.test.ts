// @vitest-environment jsdom
import { createElement, createRef } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { NotEnoughDialog } from '../../src/renderer/NotEnoughDialog';
import type { Mounted } from './support/render';
import { click, keydown, mount } from './support/render';

let mounted: Mounted | undefined;
const extras: HTMLElement[] = [];

afterEach(async () => {
  await mounted?.unmount();
  mounted = undefined;
  for (const element of extras.splice(0)) element.remove();
});

// 掛在 document 上的一顆按鈕，代表「使用者點的分頁」等原本取得焦點的元素
function focusedOpener(): HTMLButtonElement {
  const opener = document.createElement('button');
  document.body.appendChild(opener);
  extras.push(opener);
  opener.focus();
  return opener;
}

interface Options {
  periodLabel?: string;
  count?: number;
  onLater?: () => void;
  onAdd?: () => void;
}

async function open(options: Options = {}) {
  const fallback = document.createElement('button');
  document.body.appendChild(fallback);
  extras.push(fallback);
  const onLater = options.onLater ?? vi.fn();
  const onAdd = options.onAdd ?? vi.fn();
  const fallbackFocusRef = createRef<HTMLElement>();
  (fallbackFocusRef as { current: HTMLElement | null }).current = fallback;
  mounted = await mount(
    createElement(NotEnoughDialog, { periodLabel: options.periodLabel ?? '晚餐', count: options.count ?? 1, onLater, onAdd, fallbackFocusRef }),
  );
  const root = mounted.container;
  const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('button'));
  const byText = (label: string) => buttons.find((button) => button.textContent === label) as HTMLButtonElement;
  return {
    root,
    dialog: root.querySelector('[role="dialog"]') as HTMLElement,
    later: byText('稍後再說'),
    add: buttons.find((button) => button.classList.contains('control-primary')) as HTMLButtonElement,
    closeButton: root.querySelector('button[aria-label="關閉"]') as HTMLButtonElement,
    fallback,
    onLater,
    onAdd,
  };
}

test('對話框語意：role="dialog"、aria-modal，名稱是標題「〇〇還不能轉盤」，圖示不讀出', async () => {
  const { dialog, root } = await open({ periodLabel: '宵夜' });
  expect(dialog.getAttribute('aria-modal')).toBe('true');
  const title = root.querySelector('h2') as HTMLElement;
  expect(title.textContent).toBe('宵夜還不能轉盤');
  expect(dialog.getAttribute('aria-labelledby')).toBe(title.id);
  expect(root.querySelector('.popup-icon svg')?.getAttribute('aria-hidden')).toBe('true');
});

test.each([
  [0, 3],
  [1, 2],
  [2, 1],
])('目前 %i 個：內文、強調框「還差 %i 個」與預先勾選說明（設計稿 11）', async (count, missing) => {
  const { dialog } = await open({ periodLabel: '晚餐', count });
  expect(dialog.querySelector('.popup-text')?.textContent).toBe(`每個時段至少需要 3 個餐點才能轉盤。晚餐目前有 ${count} 個餐點。`);
  expect(dialog.querySelector('.shortfall-need')?.textContent).toBe(`還差 ${missing} 個`);
  expect(dialog.querySelector('.shortfall-hint')?.textContent).toBe('新增的餐點會預先勾選「晚餐」');
});

test('按鈕：「稍後再說」、主要按鈕「新增〇〇餐點」（預設焦點）、右上 ✕「關閉」；主要按鈕的圖示不讀出', async () => {
  const { later, add, closeButton } = await open({ periodLabel: '宵夜' });
  expect(later.getAttribute('type')).toBe('button');
  expect(add.textContent).toBe('新增宵夜餐點');
  expect(add.getAttribute('type')).toBe('button');
  expect(add.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  expect(closeButton.textContent).toBe('');
  expect(closeButton.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  expect(document.activeElement).toBe(add);
});

test('「稍後再說」、✕ 與 Esc 都等同稍後再說；「新增〇〇餐點」只通知 onAdd', async () => {
  const { later, add, closeButton, onLater, onAdd } = await open();
  await click(later);
  await click(closeButton);
  expect(await keydown(document.body, 'Escape')).toBe(false); // preventDefault
  expect(onLater).toHaveBeenCalledTimes(3);
  expect(onAdd).not.toHaveBeenCalled();
  await click(add);
  expect(onAdd).toHaveBeenCalledTimes(1);
  expect(onLater).toHaveBeenCalledTimes(3);
});

test('輸入法組字中的 Esc 只用來取消組字，不關閉彈窗', async () => {
  const { onLater } = await open();
  expect(await keydown(document.body, 'Escape', { isComposing: true })).toBe(true);
  expect(onLater).not.toHaveBeenCalled();
});

test('焦點限制在彈窗內：Tab 從最後一個回到第一個，Shift+Tab 從第一個回到最後一個', async () => {
  const { add, closeButton, later } = await open();
  // 順序：✕、稍後再說、新增〇〇餐點
  add.focus();
  expect(await keydown(add, 'Tab')).toBe(false);
  expect(document.activeElement).toBe(closeButton);
  expect(await keydown(closeButton, 'Tab', { shiftKey: true })).toBe(false);
  expect(document.activeElement).toBe(add);
  later.focus();
  expect(await keydown(later, 'Tab')).toBe(true); // 中間的按鈕照瀏覽器原本的順序
});

test('關閉後焦點回到原本取得焦點的元素（使用者點的分頁）', async () => {
  const opener = focusedOpener();
  const { add, fallback } = await open();
  expect(document.activeElement).toBe(add);
  await mounted?.unmount();
  mounted = undefined;
  expect(document.activeElement).toBe(opener);
  expect(document.activeElement).not.toBe(fallback);
});

test('開啟時沒有焦點元素（開啟 App 時自動跳出）：關閉後焦點回到選中的分頁（fallbackFocusRef）', async () => {
  (document.activeElement as HTMLElement).blur();
  expect(document.activeElement).toBe(document.body);
  const { fallback } = await open();
  await mounted?.unmount();
  mounted = undefined;
  expect(document.activeElement).toBe(fallback);
});

test('原本取得焦點的元素已經不在（例如被移除）：改回到 fallbackFocusRef', async () => {
  const opener = focusedOpener();
  const { fallback } = await open();
  opener.remove();
  await mounted?.unmount();
  mounted = undefined;
  expect(document.activeElement).toBe(fallback);
});

test('整個畫面一起卸載（選中的分頁也已脫離文件）：不會出錯，焦點不變', async () => {
  (document.activeElement as HTMLElement).blur();
  const { fallback } = await open();
  fallback.remove();
  await mounted?.unmount();
  mounted = undefined;
  expect(document.activeElement).toBe(document.body);
});
