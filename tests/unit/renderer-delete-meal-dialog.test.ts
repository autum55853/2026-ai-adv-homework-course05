// @vitest-environment jsdom
import { act, createElement } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { DeleteMealDialog } from '../../src/renderer/DeleteMealDialog';
import type { Meal } from '../../src/shared/hunger-api';
import type { Period } from '../../src/shared/period';
import type { Mounted } from './support/render';
import { click, keydown, mount } from './support/render';

let mounted: Mounted | undefined;
const cleanups: (() => void)[] = [];

afterEach(async () => {
  await mounted?.unmount();
  mounted = undefined;
  for (const cleanup of cleanups.splice(0)) cleanup();
  vi.restoreAllMocks();
});

const meal = (name: string, periods: Period[]): Meal => ({ id: 'm-1', name, periods, createdAt: '2026-12-25T12:00:00+08:00' });

function counts(values: Partial<Record<Period, number>>): Record<Period, number> {
  return { breakfast: 0, lunch: 0, dinner: 0, latenight: 0, ...values };
}

// 掛在 document 上的一顆按鈕，代表「使用者按的刪除圖示按鈕」（取得焦點後才開啟確認框）
function focusedOpener(): HTMLButtonElement {
  const opener = document.createElement('button');
  document.body.appendChild(opener);
  cleanups.push(() => opener.remove());
  opener.focus();
  return opener;
}

interface Options {
  meal?: Meal;
  counts?: Record<Period, number>;
  onConfirm?: () => Promise<boolean>;
  onCancel?: () => void;
}

async function open(options: Options = {}) {
  const onConfirm = options.onConfirm ?? vi.fn(async () => true);
  const onCancel = options.onCancel ?? vi.fn();
  mounted = await mount(
    createElement(DeleteMealDialog, {
      meal: options.meal ?? meal('漢堡', ['breakfast', 'latenight']),
      counts: options.counts ?? counts({ breakfast: 4, latenight: 3 }),
      onConfirm,
      onCancel,
    }),
  );
  const root = mounted.container;
  const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('button'));
  const byText = (label: string) => buttons.find((button) => button.textContent === label) as HTMLButtonElement;
  return {
    root,
    dialog: root.querySelector('[role="dialog"]') as HTMLElement,
    cancel: byText('取消'),
    confirm: byText('刪除'),
    closeButton: root.querySelector('button[aria-label="關閉"]') as HTMLButtonElement,
    onConfirm,
    onCancel,
  };
}

const lines = (root: HTMLElement, selector: string) => Array.from(root.querySelectorAll(selector)).map((line) => line.textContent);

test('對話框語意：role="dialog"、aria-modal，名稱是標題「刪除「X」？」，圖示不讀出', async () => {
  const { dialog, root } = await open();
  expect(dialog.getAttribute('aria-modal')).toBe('true');
  const title = root.querySelector('h2') as HTMLElement;
  expect(title.textContent).toBe('刪除「漢堡」？');
  expect(dialog.getAttribute('aria-labelledby')).toBe(title.id);
  expect(root.querySelector('.popup-icon svg')?.getAttribute('aria-hidden')).toBe('true');
});

test('固定內容：說明、所屬時段標籤（依固定順序）、提示', async () => {
  const { root } = await open({ meal: meal('水餃', ['breakfast', 'dinner', 'latenight']), counts: counts({ breakfast: 5, dinner: 5, latenight: 5 }) });
  expect(root.querySelector('.confirm-text')?.textContent).toBe('會從整個餐點庫刪除，以下所有時段都會同時移除它：');
  expect(lines(root, '.confirm-tag')).toEqual(['早餐', '晚餐', '宵夜']);
  expect(root.querySelector('.confirm-note')?.textContent).toBe('只想讓它離開某個時段？請改用「編輯」取消勾選。');
});

test('標題與時段標籤以文字節點顯示，名稱裡的 HTML 不會變成元素（SEC-A #3）', async () => {
  const { root } = await open({ meal: meal('<i>炸</i>', ['lunch']), counts: counts({ lunch: 1 }) });
  expect(root.querySelector('h2')?.textContent).toBe('刪除「<i>炸</i>」？');
  expect(root.querySelector('i')).toBeNull();
});

test('預設焦點在「取消」', async () => {
  const { cancel, confirm } = await open();
  expect(document.activeElement).toBe(cancel);
  expect(document.activeElement).not.toBe(confirm);
});

test('按鈕：「取消」（一般）、「刪除」（危險色、垃圾桶圖示不讀出）、右上 ✕「關閉」', async () => {
  const { cancel, confirm, closeButton } = await open();
  expect(cancel.className).toBe('control');
  expect(confirm.className).toBe('control control-danger');
  expect(confirm.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  expect(closeButton.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  expect([cancel, confirm, closeButton].map((button) => button.getAttribute('type'))).toEqual(['button', 'button', 'button']);
});

test('有時段會不足：不足的行是錯誤樣式（警示圖示），仍可轉的行在同一個錯誤框內、沒有警示圖示；不足的行排在前面', async () => {
  // 早餐 4 個→剩 3（仍可轉）；宵夜 1 個→剩 0（不足，原本就不足也列為錯誤）
  const { root } = await open({ counts: counts({ breakfast: 4, latenight: 1 }) });
  const box = root.querySelector('.confirm-status') as HTMLElement;
  expect(box.classList.contains('confirm-status-error')).toBe(true);
  expect(Array.from(box.children).map((line) => line.textContent)).toEqual(['刪除後宵夜只剩 0 個，還差 3 個才能轉盤', '早餐會剩 3 個，仍可轉盤。']);
  const [short, enough] = Array.from(box.children);
  expect(short.classList.contains('confirm-line-short')).toBe(true);
  expect(short.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  expect(enough.classList.contains('confirm-line-short')).toBe(false);
  expect(enough.querySelector('svg')).toBeNull();
});

test('兩個時段都會不足：兩條錯誤、沒有一般文字（依時段固定順序）', async () => {
  const { root } = await open({ counts: counts({ breakfast: 3, latenight: 3 }) });
  expect(lines(root, '.confirm-line')).toEqual(['刪除後早餐只剩 2 個，還差 1 個才能轉盤', '刪除後宵夜只剩 2 個，還差 1 個才能轉盤']);
  expect(root.querySelectorAll('.confirm-line-short')).toHaveLength(2);
});

test('沒有任何時段會不足：一般文字，不顯示錯誤樣式框', async () => {
  // 刪除後各剩 3 個：恰好 3 個仍可轉（邊界）
  const { root } = await open({ counts: counts({ breakfast: 4, latenight: 4 }) });
  const box = root.querySelector('.confirm-status') as HTMLElement;
  expect(box.classList.contains('confirm-status-error')).toBe(false);
  expect(lines(root, '.confirm-line')).toEqual(['早餐會剩 3 個，仍可轉盤。', '宵夜會剩 3 個，仍可轉盤。']);
  expect(root.querySelector('.confirm-line-short')).toBeNull();
  expect(root.querySelector('.confirm-status svg')).toBeNull();
});

test('單一時段、人數很多時：只有一條一般文字', async () => {
  const { root } = await open({ meal: meal('蛋餅', ['lunch']), counts: counts({ lunch: 12 }) });
  expect(lines(root, '.confirm-line')).toEqual(['午餐會剩 11 個，仍可轉盤。']);
  expect(root.querySelector('.confirm-status-error')).toBeNull();
});

test('取消、右上 ✕、Esc 都呼叫 onCancel，不呼叫 onConfirm', async () => {
  const { cancel, closeButton, onCancel, onConfirm } = await open();
  await click(cancel);
  await click(closeButton);
  await keydown(document, 'Escape');
  expect(onCancel).toHaveBeenCalledTimes(3);
  expect(onConfirm).not.toHaveBeenCalled();
});

test('按「刪除」呼叫 onConfirm 一次；處理中「刪除」停用；成功時維持停用（呼叫端會關閉對話框）', async () => {
  let resolve: (deleted: boolean) => void = () => undefined;
  const onConfirm = vi.fn(() => new Promise<boolean>((done) => (resolve = done)));
  const { confirm } = await open({ onConfirm });
  await click(confirm);
  expect(onConfirm).toHaveBeenCalledTimes(1);
  expect(confirm.disabled).toBe(true);
  await click(confirm);
  expect(onConfirm).toHaveBeenCalledTimes(1);
  await act(async () => resolve(true));
  expect(confirm.disabled).toBe(true);
});

test('刪除失敗（回傳 false）：確認框保持開啟，「刪除」恢復可按（失敗畫面屬 #19）', async () => {
  const onConfirm = vi.fn(async () => false);
  const { confirm, dialog } = await open({ onConfirm });
  await click(confirm);
  expect(dialog.isConnected).toBe(true);
  expect(confirm.disabled).toBe(false);
  await click(confirm);
  expect(onConfirm).toHaveBeenCalledTimes(2);
});

test('關閉後焦點回到開啟前取得焦點的元素（刪除圖示按鈕）', async () => {
  const opener = focusedOpener();
  await open();
  expect(document.activeElement).not.toBe(opener);
  await mounted?.unmount();
  mounted = undefined;
  expect(document.activeElement).toBe(opener);
});

test('開啟前取得焦點的元素已不在文件中（刪除成功後那一列消失）：不搶焦點、不出錯', async () => {
  const opener = focusedOpener();
  const focus = vi.spyOn(opener, 'focus');
  await open();
  opener.remove();
  await mounted?.unmount();
  mounted = undefined;
  expect(focus).not.toHaveBeenCalled();
});

test('開啟前沒有任何元素取得焦點時，關閉不會出錯', async () => {
  const spy = vi.spyOn(document, 'activeElement', 'get').mockReturnValue(null);
  await open();
  await mounted?.unmount();
  mounted = undefined;
  expect(spy).toHaveBeenCalled();
});

test('Tab 焦點限制在對話框內（共用行為）：「刪除」按 Tab 回到第一個可聚焦元素', async () => {
  const { confirm, closeButton } = await open();
  confirm.focus();
  await keydown(confirm, 'Tab');
  expect(document.activeElement).toBe(closeButton);
});

test('中間內容可捲動時，按鈕列上方加分隔線；視窗大小改變時重新判斷', async () => {
  let scrollHeight = 500;
  Object.defineProperty(HTMLElement.prototype, 'scrollHeight', {
    configurable: true,
    get() {
      return (this as HTMLElement).classList.contains('dialog-body') ? scrollHeight : 0;
    },
  });
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
    configurable: true,
    get() {
      return (this as HTMLElement).classList.contains('dialog-body') ? 300 : 0;
    },
  });
  cleanups.push(() => {
    Reflect.deleteProperty(HTMLElement.prototype, 'scrollHeight');
    Reflect.deleteProperty(HTMLElement.prototype, 'clientHeight');
  });

  const { root } = await open();
  const footer = root.querySelector('.dialog-footer') as HTMLElement;
  expect(footer.classList.contains('dialog-footer-divided')).toBe(true);

  scrollHeight = 300;
  await act(async () => {
    window.dispatchEvent(new Event('resize'));
  });
  expect(footer.classList.contains('dialog-footer-divided')).toBe(false);
});

test('內容放得下時沒有分隔線', async () => {
  const { root } = await open();
  expect(root.querySelector('.dialog-footer')?.classList.contains('dialog-footer-divided')).toBe(false);
});
