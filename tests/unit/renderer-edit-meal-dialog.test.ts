// @vitest-environment jsdom
import { act, createElement } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { EditMealDialog } from '../../src/renderer/EditMealDialog';
import type { Meal } from '../../src/shared/hunger-api';
import type { Period } from '../../src/shared/period';
import type { Mounted } from './support/render';
import { click, keydown, mount, type } from './support/render';

const ACUTE = '́';
const SUBWAY: Meal = { id: 'm-1', name: 'Subway', periods: ['lunch'], createdAt: '2026-12-25T12:00:00+08:00' };
const BURGER: Meal = { id: 'm-2', name: '漢堡王', periods: ['lunch', 'dinner'], createdAt: '2026-12-25T13:00:00+08:00' };
const SEVEN: Meal = { id: 'm-3', name: '7-11', periods: ['breakfast'], createdAt: '2026-12-25T14:00:00+08:00' };

let mounted: Mounted | undefined;

afterEach(async () => {
  await mounted?.unmount();
  mounted = undefined;
});

interface Options {
  meal?: Meal;
  meals?: Meal[];
  onSubmit?: (name: string, periods: Period[]) => Promise<boolean>;
  onClose?: () => void;
}

async function open(options: Options = {}) {
  const meal = options.meal ?? BURGER;
  const onSubmit = options.onSubmit ?? vi.fn(async () => true);
  const onClose = options.onClose ?? vi.fn();
  mounted = await mount(createElement(EditMealDialog, { meal, meals: options.meals ?? [SUBWAY, BURGER, SEVEN], onSubmit, onClose }));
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

const reasonOf = (root: HTMLElement, submit: HTMLElement) => {
  const id = submit.getAttribute('aria-describedby');
  return id === null ? null : (root.ownerDocument.getElementById(id)?.textContent ?? null);
};
const checked = (boxes: HTMLInputElement[]) => boxes.map((box) => box.checked);
const fieldErrors = (root: HTMLElement) => Array.from(root.querySelectorAll('.field-error')).map((error) => error.textContent);
const notes = (root: HTMLElement) => Array.from(root.querySelectorAll('.field-help')).map((note) => note.textContent);

test('對話框語意：role="dialog"、aria-modal、名稱為「編輯餐點」，✕ 為「關閉」，主按鈕「儲存」', async () => {
  const { dialog, closeButton, submit, root } = await open();
  expect(dialog.getAttribute('aria-modal')).toBe('true');
  expect(root.querySelector(`#${CSS.escape(dialog.getAttribute('aria-labelledby') ?? '')}`)?.textContent).toBe('編輯餐點');
  expect(closeButton.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  expect(submit.textContent).toBe('儲存');
  expect(submit.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
});

test('開啟時：焦點在名稱欄、預填目前名稱與勾選的時段、字數、說明「原本：…」；沒有變更所以儲存停用', async () => {
  const { input, boxes, submit, root } = await open();
  expect(document.activeElement).toBe(input);
  expect(input.value).toBe('漢堡王');
  expect(checked(boxes)).toEqual([false, true, true, false]);
  expect(root.querySelector('.char-count')?.textContent).toBe('3／8');
  expect(notes(root)).toEqual([
    '最多 8 個字（含空格與符號；組合的表情符號算 1 個字）',
    '原本：午餐、晚餐。只有按「儲存」才會套用變更；取消則維持原樣。',
  ]);
  expect(submit.disabled).toBe(true);
  expect(reasonOf(root, submit)).toBe('沒有可儲存的變更');
  expect(input.hasAttribute('aria-invalid')).toBe(false);
  expect(fieldErrors(root)).toEqual([]);
  expect(root.querySelector('[role="alert"]')).toBeNull();
});

test('「原本」依早餐、午餐、晚餐、宵夜順序列出四個時段', async () => {
  const meal: Meal = { ...SUBWAY, periods: ['breakfast', 'lunch', 'dinner', 'latenight'] };
  const { root } = await open({ meal, meals: [meal] });
  expect(notes(root)[1]).toBe('原本：早餐、午餐、晚餐、宵夜。只有按「儲存」才會套用變更；取消則維持原樣。');
});

test('改名即可儲存：按鈕可按、沒有原因、aria-describedby 移除；按下呼叫 onSubmit（trim 後的名稱、固定順序的時段）', async () => {
  const { input, submit, root, onSubmit } = await open();
  await type(input, ' 起司漢堡 ');
  expect(submit.disabled).toBe(false);
  expect(submit.hasAttribute('aria-describedby')).toBe(false);
  expect(root.querySelector('.dialog-reason')).toBeNull();
  await click(submit);
  expect(onSubmit).toHaveBeenCalledWith('起司漢堡', ['lunch', 'dinner']);
});

test('改勾時段即可儲存；時段依固定順序送出（不依勾選的先後）', async () => {
  const { boxes, submit, onSubmit } = await open();
  await click(boxes[3]); // 加勾宵夜
  await click(boxes[0]); // 加勾早餐
  expect(submit.disabled).toBe(false);
  await click(submit);
  expect(onSubmit).toHaveBeenCalledWith('漢堡王', ['breakfast', 'lunch', 'dinner', 'latenight']);
});

test.each([
  ['前後加半形空白', ' 漢堡王 '],
  ['前後加全形空白', '　漢堡王　'],
])('%s不算變更：儲存停用，原因「沒有可儲存的變更」', async (_title, typed) => {
  const { input, submit, root } = await open();
  await type(input, typed);
  expect(submit.disabled).toBe(true);
  expect(reasonOf(root, submit)).toBe('沒有可儲存的變更');
});

test('加勾又取消回到沒有變更；全部取消再勾回原本的也回到沒有變更', async () => {
  const { boxes, submit, root } = await open();
  await click(boxes[3]);
  expect(submit.disabled).toBe(false);
  await click(boxes[3]);
  expect(reasonOf(root, submit)).toBe('沒有可儲存的變更');
  await click(boxes[1]);
  await click(boxes[2]);
  expect(reasonOf(root, submit)).toBe('至少勾選一個時段');
  await click(boxes[1]);
  await click(boxes[2]);
  expect(reasonOf(root, submit)).toBe('沒有可儲存的變更');
});

test('名稱與原名稱逐字不同（只差大小寫或全形）就算變更，不需要其他變更', async () => {
  const { input, submit } = await open({ meal: SUBWAY, meals: [SUBWAY] });
  await type(input, 'subway');
  expect(submit.disabled).toBe(false);
  await type(input, 'ＳＵＢＷＡＹ');
  expect(submit.disabled).toBe(false);
  await type(input, 'Subway');
  expect(submit.disabled).toBe(true);
});

test('只改自己的大小寫或全形寫法：不算撞名、可儲存，也沒有「餐點已存在」', async () => {
  const { input, submit, root } = await open({ meal: SUBWAY });
  for (const typed of ['subway', 'SUBWAY', 'ｓｕｂｗａｙ', 'ＳＵＢＷＡＹ']) {
    await type(input, typed);
    expect(submit.disabled, typed).toBe(false);
    expect(root.textContent).not.toContain('餐點已存在');
  }
});

test('名稱清空：不是欄位錯誤（不設 aria-invalid、沒有紅字），只有按鈕旁「名稱不可空白」，字數 0／8（U-03）', async () => {
  const { input, submit, root } = await open();
  for (const blank of ['', '   ', '　']) {
    await type(input, blank);
    expect(input.hasAttribute('aria-invalid'), JSON.stringify(blank)).toBe(false);
    expect(fieldErrors(root)).toEqual([]);
    expect(root.querySelector('[role="alert"]')).toBeNull();
    expect(root.querySelector('.char-count')?.textContent).toBe('0／8');
    expect(submit.disabled).toBe(true);
    expect(reasonOf(root, submit)).toBe('名稱不可空白');
  }
});

test('超過 8 個字：欄位錯誤（含目前字數）、aria-invalid、字數紅字，按鈕旁「名稱最多 8 個字」', async () => {
  const { input, submit, root } = await open();
  await type(input, '招牌紅燒半筋半肉麵');
  expect(fieldErrors(root)).toEqual(['名稱最多 8 個字（目前 9 個字）']);
  expect(root.querySelector('.field-description [role="alert"]')).not.toBeNull();
  expect(input.getAttribute('aria-invalid')).toBe('true');
  expect(root.querySelector('.char-count')?.textContent).toBe('9／8');
  expect(root.querySelector('.char-count')?.classList.contains('char-count-error')).toBe(true);
  expect(reasonOf(root, submit)).toBe('名稱最多 8 個字');
  expect(submit.disabled).toBe(true);
});

test('UTF-16 長度超過 64：只有按鈕旁「名稱太長」，沒有欄位錯誤，字數照常不變紅', async () => {
  const { input, submit, root } = await open();
  await type(input, `a${ACUTE.repeat(64)}`);
  expect(fieldErrors(root)).toEqual([]);
  expect(input.hasAttribute('aria-invalid')).toBe(false);
  expect(root.querySelector('.char-count')?.textContent).toBe('1／8');
  expect(root.querySelector('.char-count')?.classList.contains('char-count-error')).toBe(false);
  expect(reasonOf(root, submit)).toBe('名稱太長');
  expect(submit.disabled).toBe(true);
  // 前後空白不算：剛好 64 可儲存
  await type(input, ` a${ACUTE.repeat(63)} `);
  expect(submit.disabled).toBe(false);
});

test('與其他餐點同名：欄位顯示既有名稱（文字節點）、aria-invalid，說明列改為「正在編輯：…」，按鈕旁「餐點已存在」', async () => {
  const { input, submit, root } = await open();
  for (const typed of ['subway', ' SUBWAY ', 'ｓｕｂｗａｙ', '　Ｓｕｂｗａｙ　']) {
    await type(input, typed);
    expect(fieldErrors(root), typed).toEqual(['餐點已存在：已有「Subway」（比對時忽略前後空白與英文大小寫）']);
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(notes(root)).toEqual(['正在編輯：漢堡王（原本：午餐、晚餐）']);
    expect(root.querySelector('.char-count')?.classList.contains('char-count-error')).toBe(false);
    expect(reasonOf(root, submit)).toBe('餐點已存在');
    expect(submit.disabled).toBe(true);
    expect(root.textContent).not.toContain('已有類似名稱');
  }
  await type(input, '７－１１'); // 全形數字與符號對映到 7-11
  expect(fieldErrors(root)).toEqual(['餐點已存在：已有「7-11」（比對時忽略前後空白與英文大小寫）']);
});

test('同名比對包含不同時段的餐點；改成不同名後說明列、欄位錯誤都恢復', async () => {
  const { input, submit, root } = await open();
  await type(input, 'subway');
  expect(submit.disabled).toBe(true);
  await type(input, 'subway2');
  expect(fieldErrors(root)).toEqual([]);
  expect(input.hasAttribute('aria-invalid')).toBe(false);
  expect(notes(root)[1]).toBe('原本：午餐、晚餐。只有按「儲存」才會套用變更；取消則維持原樣。');
  expect(submit.disabled).toBe(false);
});

test('名稱以文字節點顯示，既有名稱含 HTML 也不會被當成標籤', async () => {
  const sneaky: Meal = { ...SEVEN, name: '<b>x</b>' };
  const { input, root } = await open({ meals: [BURGER, sneaky] });
  await type(input, '<B>x</B>');
  expect(root.querySelector('.field-error b')).toBeNull();
  expect(fieldErrors(root)[0]).toContain('已有「<b>x</b>」');
});

test('一個時段都沒勾：時段群組 aria-invalid、紅框、欄位錯誤，按鈕旁「至少勾選一個時段」', async () => {
  const { boxes, submit, root } = await open({ meal: SEVEN, meals: [SEVEN] });
  await click(boxes[0]);
  expect(root.querySelector('[role="group"]')?.getAttribute('aria-invalid')).toBe('true');
  expect(root.querySelectorAll('.period-option-error')).toHaveLength(4);
  expect(fieldErrors(root)).toEqual(['至少勾選一個時段']);
  expect(reasonOf(root, submit)).toBe('至少勾選一個時段');
  expect(submit.disabled).toBe(true);
  await click(boxes[0]);
  expect(root.querySelector('[role="group"]')?.hasAttribute('aria-invalid')).toBe(false);
  expect(fieldErrors(root)).toEqual([]);
});

test('原因優先序：空白＞超過 8 個字＞名稱太長＞已存在＞未勾時段＞沒有變更', async () => {
  const { input, boxes, submit, root } = await open();
  await click(boxes[1]);
  await click(boxes[2]); // 全部取消
  await type(input, '');
  expect(reasonOf(root, submit)).toBe('名稱不可空白');
  await type(input, `abcdefghi${ACUTE.repeat(60)}`);
  expect(reasonOf(root, submit)).toBe('名稱最多 8 個字');
  await type(input, `a${ACUTE.repeat(64)}`);
  expect(reasonOf(root, submit)).toBe('名稱太長');
  await type(input, 'subway');
  expect(reasonOf(root, submit)).toBe('餐點已存在');
  await type(input, '漢堡王');
  expect(reasonOf(root, submit)).toBe('至少勾選一個時段');
  await click(boxes[1]);
  await click(boxes[2]);
  expect(reasonOf(root, submit)).toBe('沒有可儲存的變更');
});

test('停用時按 Enter（送出表單）不會呼叫 onSubmit', async () => {
  const { form, input, onSubmit } = await open();
  expect(await keydown(input, 'Enter')).toBe(true);
  await submitForm(form);
  expect(onSubmit).not.toHaveBeenCalled();
});

// jsdom 不會因 Enter 送出表單；直接送出 submit 事件，涵蓋「停用狀態下表單被送出」
async function submitForm(form: HTMLFormElement) {
  await act(async () => {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
}

test('儲存中不會重複送出；失敗（回傳 false）後按鈕恢復、輸入保留，可以再按', async () => {
  let resolve: (saved: boolean) => void = () => undefined;
  const onSubmit = vi.fn(() => new Promise<boolean>((done) => (resolve = done)));
  const { input, submit, form } = await open({ onSubmit });
  await type(input, '起司漢堡');
  await click(submit);
  expect(onSubmit).toHaveBeenCalledTimes(1);
  expect(submit.disabled).toBe(true);
  await submitForm(form); // 儲存中再送一次：忽略
  expect(onSubmit).toHaveBeenCalledTimes(1);

  await act(async () => resolve(false));
  expect(submit.disabled).toBe(false);
  expect(input.value).toBe('起司漢堡');
  await click(submit);
  expect(onSubmit).toHaveBeenCalledTimes(2);
});

test('取消、✕、Esc 都呼叫 onClose，不呼叫 onSubmit；輸入法組字中的 Esc 不關閉', async () => {
  const { input, cancel, closeButton, onClose, onSubmit } = await open();
  await type(input, '起司漢堡');
  await click(cancel);
  await click(closeButton);
  expect(await keydown(document.body, 'Escape')).toBe(false);
  expect(onClose).toHaveBeenCalledTimes(3);
  expect(await keydown(document.body, 'Escape', { isComposing: true })).toBe(true);
  expect(onClose).toHaveBeenCalledTimes(3);
  expect(onSubmit).not.toHaveBeenCalled();
});

test('關閉後焦點回到觸發的元素（編輯按鈕）；它已經不在時不處理', async () => {
  const trigger = document.createElement('button');
  document.body.appendChild(trigger);
  trigger.focus();
  await open();
  await mounted?.unmount();
  mounted = undefined;
  expect(document.activeElement).toBe(trigger);

  const gone = document.createElement('button');
  document.body.appendChild(gone);
  gone.focus();
  await open();
  gone.remove();
  await mounted?.unmount();
  mounted = undefined;
  expect(document.activeElement).toBe(document.body);
  trigger.remove();
});

test('焦點限制在對話框內（Tab 循環）', async () => {
  const { input, submit, closeButton } = await open({ meal: SEVEN, meals: [SEVEN] });
  // 順序：✕、名稱、四個時段、取消、儲存（停用，不可聚焦）；最後一個可聚焦的是「取消」
  const items = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"] button:not(:disabled), [role="dialog"] input'));
  const last = items[items.length - 1];
  last.focus();
  expect(await keydown(last, 'Tab')).toBe(false);
  expect(document.activeElement).toBe(closeButton);
  expect(submit.disabled).toBe(true);
  expect(input.isConnected).toBe(true);
});
