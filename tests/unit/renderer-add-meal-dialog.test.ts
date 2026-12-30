// @vitest-environment jsdom
import { act, createElement } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { AddMealDialog } from '../../src/renderer/AddMealDialog';
import type { Meal } from '../../src/shared/hunger-api';
import type { Period } from '../../src/shared/period';
import type { Mounted } from './support/render';
import { click, keydown, mount, type } from './support/render';

const ACUTE = '́';
const SUBWAY: Meal = { id: 'm-1', name: 'Subway', periods: ['lunch'], createdAt: '2026-12-25T12:00:00+08:00' };

let mounted: Mounted | undefined;
const cleanups: (() => void)[] = [];

afterEach(async () => {
  await mounted?.unmount();
  mounted = undefined;
  for (const cleanup of cleanups.splice(0)) cleanup();
});

interface Options {
  initialPeriod?: Period;
  meals?: Meal[];
  onSubmit?: (name: string, periods: Period[]) => Promise<boolean>;
  onClose?: () => void;
}

async function open(options: Options = {}) {
  const onSubmit = options.onSubmit ?? vi.fn(async () => true);
  const onClose = options.onClose ?? vi.fn();
  mounted = await mount(
    createElement(AddMealDialog, { initialPeriod: options.initialPeriod ?? 'lunch', meals: options.meals ?? [], onSubmit, onClose }),
  );
  const root = mounted.container;
  const q = <T extends Element>(selector: string) => root.querySelector<T>(selector);
  return {
    root,
    dialog: q<HTMLElement>('[role="dialog"]') as HTMLElement,
    input: q<HTMLInputElement>('input[type="text"]') as HTMLInputElement,
    boxes: Array.from(root.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')),
    submit: q<HTMLButtonElement>('button[type="submit"]') as HTMLButtonElement,
    cancel: Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent === '取消') as HTMLButtonElement,
    closeButton: q<HTMLButtonElement>('button[aria-label="關閉"]') as HTMLButtonElement,
    form: q<HTMLFormElement>('form') as HTMLFormElement,
    onSubmit,
    onClose,
  };
}

const text = (root: HTMLElement, selector: string) => root.querySelector(selector)?.textContent ?? null;
const reasonOf = (root: HTMLElement, submit: HTMLElement) => {
  const id = submit.getAttribute('aria-describedby');
  return id === null ? null : (root.ownerDocument.getElementById(id)?.textContent ?? null);
};
const checked = (boxes: HTMLInputElement[]) => boxes.map((box) => box.checked);

test('對話框語意：role="dialog"、aria-modal、名稱為標題，✕ 為「關閉」', async () => {
  const { dialog, closeButton, root } = await open();
  expect(dialog.getAttribute('aria-modal')).toBe('true');
  expect(root.querySelector(`#${CSS.escape(dialog.getAttribute('aria-labelledby') ?? '')}`)?.textContent).toBe('新增餐點');
  expect(closeButton.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
});

test('開啟時：焦點在名稱欄、只預勾目前時段、字數 0／8、按鈕停用並以 aria-describedby 指向「名稱不可空白」', async () => {
  const { input, boxes, submit, root } = await open({ initialPeriod: 'dinner' });
  expect(document.activeElement).toBe(input);
  expect(input.value).toBe('');
  expect(input.placeholder).toBe('例如：牛肉麵');
  expect(checked(boxes)).toEqual([false, false, true, false]);
  expect(text(root, '.char-count')).toBe('0／8');
  expect(root.querySelector('.field-help')?.textContent).toBe('最多 8 個字（含空格與符號；組合的表情符號算 1 個字）');
  expect(submit.disabled).toBe(true);
  expect(reasonOf(root, submit)).toBe('名稱不可空白');
  // 名稱空白不是欄位錯誤：不設 aria-invalid、沒有欄位錯誤文字
  expect(input.hasAttribute('aria-invalid')).toBe(false);
  expect(root.querySelector('.field-error')).toBeNull();
  expect(root.querySelector('[role="alert"]')).toBeNull();
});

test('欄位與時段的可及名稱：名稱欄為「餐點名稱」，時段群組為「適用時段」，四個核取方塊為時段名', async () => {
  const { input, boxes, root } = await open();
  const label = root.querySelector(`label[for="${CSS.escape(input.id)}"]`);
  expect(label?.firstChild?.textContent).toBe('餐點名稱');
  expect(label?.querySelector('[aria-hidden="true"]')).not.toBeNull(); // 必填標記不讀出
  expect(input.getAttribute('aria-required')).toBe('true');
  const group = root.querySelector('[role="group"]') as HTMLElement;
  expect(root.ownerDocument.getElementById(group.getAttribute('aria-labelledby') ?? '')?.textContent).toBe('適用時段');
  expect(root.textContent).toContain('適用時段（至少勾選一個）');
  expect(boxes.map((box) => box.closest('label')?.textContent)).toEqual(['早餐', '午餐', '晚餐', '宵夜']);
});

test('輸入有效名稱後按鈕可按、原因消失；送出時帶入 trim 後的名稱與依固定順序排列的時段', async () => {
  const onSubmit = vi.fn(async () => true);
  const { input, boxes, submit, root, form } = await open({ onSubmit });
  await type(input, ' 牛肉麵 ');
  await click(boxes[3]); // 宵夜
  await click(boxes[0]); // 早餐
  expect(text(root, '.char-count')).toBe('3／8');
  expect(submit.disabled).toBe(false);
  expect(submit.hasAttribute('aria-describedby')).toBe(false);
  expect(root.querySelector('.dialog-reason')).toBeNull();

  await act(async () => {
    form.requestSubmit();
  });
  expect(onSubmit).toHaveBeenCalledTimes(1);
  expect(onSubmit).toHaveBeenCalledWith('牛肉麵', ['breakfast', 'lunch', 'latenight']);
});

test('按鈕不能按時直接送出表單也不會呼叫 onSubmit', async () => {
  const onSubmit = vi.fn(async () => true);
  const { form } = await open({ onSubmit });
  await act(async () => {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
  expect(onSubmit).not.toHaveBeenCalled();
});

test('送出中重複送出只會呼叫一次；失敗（回傳 false）後表單保持開啟、按鈕恢復可按', async () => {
  let finish: (added: boolean) => void = () => undefined;
  const onSubmit = vi.fn(() => new Promise<boolean>((resolve) => (finish = resolve)));
  const { input, submit, form } = await open({ onSubmit });
  await type(input, '牛肉麵');
  await act(async () => {
    form.requestSubmit();
  });
  expect(submit.disabled).toBe(true); // 送出中
  await act(async () => {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
  expect(onSubmit).toHaveBeenCalledTimes(1);

  await act(async () => finish(false));
  expect(submit.disabled).toBe(false);
  expect(input.value).toBe('牛肉麵'); // 保留使用者輸入
});

test('超過 8 字：字數與欄位錯誤為紅字樣式、名稱欄 aria-invalid、按鈕旁「名稱最多 8 個字」', async () => {
  const { input, submit, root } = await open();
  await type(input, '招牌紅燒半筋半肉麵');
  expect(text(root, '.char-count')).toBe('9／8');
  expect(root.querySelector('.char-count')?.classList.contains('char-count-error')).toBe(true);
  expect(input.getAttribute('aria-invalid')).toBe('true');
  const error = root.querySelector('.field-error');
  expect(error?.textContent).toBe('名稱最多 8 個字（目前 9 個字）');
  expect(error?.getAttribute('role')).toBe('alert');
  expect(root.querySelector('.field-help')).toBeNull(); // 說明文字被錯誤取代
  expect(submit.disabled).toBe(true);
  expect(reasonOf(root, submit)).toBe('名稱最多 8 個字');

  await type(input, '紅燒半筋半肉牛麵');
  expect(text(root, '.char-count')).toBe('8／8');
  expect(root.querySelector('.char-count')?.classList.contains('char-count-error')).toBe(false);
  expect(input.hasAttribute('aria-invalid')).toBe(false);
  expect(submit.disabled).toBe(false);
});

test('組合 emoji 以 grapheme 計算', async () => {
  const { input, root, submit } = await open();
  await type(input, '家庭餐\u{1F468}‍\u{1F469}‍\u{1F467}');
  expect(text(root, '.char-count')).toBe('4／8');
  expect(submit.disabled).toBe(false);
});

test('UTF-16 長度超過 64：只有按鈕旁「名稱太長」，不顯示欄位錯誤，字數不變紅', async () => {
  const { input, submit, root } = await open();
  await type(input, `a${ACUTE.repeat(64)}`);
  expect(text(root, '.char-count')).toBe('1／8');
  expect(root.querySelector('.char-count')?.classList.contains('char-count-error')).toBe(false);
  expect(root.querySelector('.field-error')).toBeNull();
  expect(input.hasAttribute('aria-invalid')).toBe(false);
  expect(submit.disabled).toBe(true);
  expect(reasonOf(root, submit)).toBe('名稱太長');

  await type(input, `a${ACUTE.repeat(63)}`);
  expect(submit.disabled).toBe(false);
});

test('同名（忽略大小寫與全形半形）：按鈕旁「餐點已存在」，沒有欄位錯誤；①與 1 不同名', async () => {
  const { input, submit, root } = await open({ meals: [SUBWAY, { ...SUBWAY, id: 'm-2', name: '1' }] });
  for (const name of ['ＳＵＢＷＡＹ', 'subway', ' Subway ']) {
    await type(input, name);
    expect(submit.disabled).toBe(true);
    expect(reasonOf(root, submit)).toBe('餐點已存在');
    expect(root.querySelector('.field-error')).toBeNull();
  }
  await type(input, '①');
  expect(submit.disabled).toBe(false);
});

test('未勾任何時段：時段群組 aria-invalid、每個選項紅框、欄位與按鈕旁都顯示「至少勾選一個時段」', async () => {
  const { input, boxes, submit, root } = await open();
  await type(input, '牛肉麵');
  await click(boxes[1]); // 取消預勾的午餐
  const group = root.querySelector('[role="group"]') as HTMLElement;
  expect(checked(boxes)).toEqual([false, false, false, false]);
  expect(group.getAttribute('aria-invalid')).toBe('true');
  expect(root.querySelectorAll('.period-option-error')).toHaveLength(4);
  const errors = Array.from(root.querySelectorAll('.field-error'));
  expect(errors.map((error) => error.textContent)).toEqual(['至少勾選一個時段']);
  expect(errors[0].getAttribute('role')).toBe('alert');
  expect(submit.disabled).toBe(true);
  expect(reasonOf(root, submit)).toBe('至少勾選一個時段');

  await click(boxes[3]);
  expect(group.hasAttribute('aria-invalid')).toBe(false);
  expect(root.querySelector('.period-option-error')).toBeNull();
  expect(root.querySelector('.field-error')).toBeNull();
  expect(root.querySelector('.period-option-checked')?.textContent).toBe('宵夜');
});

test('多個原因同時成立：按鈕旁只顯示優先序最前的一個', async () => {
  const { boxes, submit, root } = await open();
  await click(boxes[1]); // 名稱空白且未勾時段
  expect(reasonOf(root, submit)).toBe('名稱不可空白');
});

test('取消、✕、Esc 都呼叫 onClose；輸入法組字中的 Esc 不關閉', async () => {
  const onClose = vi.fn();
  const { cancel, closeButton, input } = await open({ onClose });
  await click(cancel);
  await click(closeButton);
  expect(onClose).toHaveBeenCalledTimes(2);

  expect(await keydown(input, 'Escape')).toBe(false); // preventDefault
  expect(onClose).toHaveBeenCalledTimes(3);

  await keydown(input, 'Escape', { isComposing: true });
  expect(onClose).toHaveBeenCalledTimes(3);
});

test('卸載後不再監聽 Esc', async () => {
  const onClose = vi.fn();
  await open({ onClose });
  await mounted?.unmount();
  mounted = undefined;
  await keydown(document.body, 'Escape');
  expect(onClose).not.toHaveBeenCalled();
});

test('焦點限制在對話框內：Tab 從最後一個回到第一個，Shift+Tab 從第一個回到最後一個', async () => {
  const { closeButton, input, boxes, submit } = await open();
  await type(input, '牛肉麵'); // 按鈕可按，最後一個可聚焦元素是「新增」
  expect(closeButton).toBe(
    Array.from(document.querySelectorAll<HTMLElement>('button, input')).find((element) => !(element as HTMLButtonElement).disabled),
  );

  submit.focus();
  expect(await keydown(submit, 'Tab')).toBe(false);
  expect(document.activeElement).toBe(closeButton);

  closeButton.focus();
  expect(await keydown(closeButton, 'Tab', { shiftKey: true })).toBe(false);
  expect(document.activeElement).toBe(submit);

  // 中間的元素交給瀏覽器，不攔截
  input.focus();
  expect(await keydown(input, 'Tab')).toBe(true);
  boxes[0].focus();
  expect(await keydown(boxes[0], 'Tab', { shiftKey: true })).toBe(true);
});

test('按鈕停用時，最後一個可聚焦元素是「取消」', async () => {
  const { cancel, closeButton } = await open();
  cancel.focus();
  await keydown(cancel, 'Tab');
  expect(document.activeElement).toBe(closeButton);
});

test('焦點跑到對話框外（例如 body）時，Tab 拉回第一個、Shift+Tab 拉回最後一個', async () => {
  const { closeButton, cancel } = await open();
  (document.activeElement as HTMLElement).blur();
  expect(document.activeElement).toBe(document.body);
  await keydown(document.body, 'Tab');
  expect(document.activeElement).toBe(closeButton);

  (document.activeElement as HTMLElement).blur();
  await keydown(document.body, 'Tab', { shiftKey: true });
  expect(document.activeElement).toBe(cancel);
});

test('其他按鍵不影響焦點與關閉', async () => {
  const onClose = vi.fn();
  const { input } = await open({ onClose });
  expect(await keydown(input, 'a')).toBe(true);
  expect(onClose).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(input);
});

test('關閉（卸載）後焦點回到開啟前取得焦點的按鈕', async () => {
  const trigger = document.createElement('button');
  document.body.appendChild(trigger);
  cleanups.push(() => trigger.remove());
  trigger.focus();
  const { input } = await open();
  expect(document.activeElement).toBe(input);

  await mounted?.unmount();
  mounted = undefined;
  expect(document.activeElement).toBe(trigger);
});

test('觸發按鈕已不在畫面上時，關閉不會出錯', async () => {
  const trigger = document.createElement('button');
  document.body.appendChild(trigger);
  trigger.focus();
  await open();
  trigger.remove();
  await mounted?.unmount();
  mounted = undefined;
  expect(document.activeElement).toBe(document.body);
});

test('開啟前沒有任何元素取得焦點時，關閉不會出錯', async () => {
  const spy = vi.spyOn(document, 'activeElement', 'get').mockReturnValue(null);
  cleanups.push(() => spy.mockRestore());
  await open();
  await mounted?.unmount();
  mounted = undefined;
  expect(spy).toHaveBeenCalled();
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
