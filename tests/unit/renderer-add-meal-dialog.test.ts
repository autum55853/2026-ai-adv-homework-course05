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
  onSavePeriods?: (id: string, periods: Period[]) => Promise<boolean>;
  onShowExisting?: (meal: Meal) => void;
  onClose?: () => void;
}

async function open(options: Options = {}) {
  const onSubmit = options.onSubmit ?? vi.fn(async () => true);
  const onSavePeriods = options.onSavePeriods ?? vi.fn(async () => true);
  const onShowExisting = options.onShowExisting ?? vi.fn();
  const onClose = options.onClose ?? vi.fn();
  mounted = await mount(
    createElement(AddMealDialog, {
      initialPeriod: options.initialPeriod ?? 'lunch',
      meals: options.meals ?? [],
      onSubmit,
      onSavePeriods,
      onShowExisting,
      onClose,
    }),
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
    onSavePeriods,
    onShowExisting,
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

// ---------- 撞名：改為修改既有餐點（#18） ----------

const meal = (id: string, name: string, periods: Period[]): Meal => ({ id, name, periods, createdAt: '2026-12-25T12:00:00+08:00' });
// 預設正在看午餐。LIBRARY 裡：Subway、牛肉麵、7-11 只勾晚餐，蛋餅只勾早餐，滷肉飯勾午餐與晚餐（＝已在目前時段）
const SUBWAY_DINNER = meal('m-1', 'Subway', ['dinner']);
const BEEF = meal('m-2', '牛肉麵', ['dinner']);
const BRAISED = meal('m-4', '滷肉飯', ['lunch', 'dinner']);
const LIBRARY = [SUBWAY_DINNER, BEEF, meal('m-3', '蛋餅', ['breakfast']), BRAISED, meal('m-5', '7-11', ['dinner'])];

const h2 = (root: HTMLElement) => root.querySelector('h2')?.textContent;
const noticeTitle = (root: HTMLElement) => root.querySelector('.existing-notice-title')?.textContent ?? null;
const noticeText = (root: HTMLElement) => root.querySelector('.existing-notice-text')?.textContent ?? null;
const goSee = (root: HTMLElement) => root.querySelector<HTMLButtonElement>('.existing-notice button');
const helper = (root: HTMLElement) => root.querySelector('.field-help')?.textContent;
// 「新加」標籤貼在哪些時段旁
const newTagOwners = (root: HTMLElement) =>
  Array.from(root.querySelectorAll('.new-tag')).map((tag) => tag.closest('label')?.textContent?.replace('新加', ''));

const HELPER_GENERIC = '把名稱改成不重複，就會回到「新增餐點」';

test('字面相同且既有那一筆未勾目前時段：改為「修改既有餐點」，顯示既有勾選並自動加勾目前時段（標「新加」）', async () => {
  const { input, boxes, submit, root } = await open({ meals: LIBRARY });
  await type(input, ' 牛肉麵 ');

  expect(h2(root)).toBe('修改既有餐點');
  expect(root.querySelector('[role="dialog"]')?.getAttribute('aria-labelledby')).toBe(root.querySelector('h2')?.id);
  expect(submit.textContent).toBe('儲存時段');
  expect(submit.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  expect(noticeTitle(root)).toBe('「牛肉麵」已經在餐點庫裡，不會新增第二筆');
  expect(noticeText(root)).toBe('下面是它目前的時段，已自動加勾「午餐」（標示「新加」）。按「儲存時段」才會儲存；按取消則維持原樣。');
  expect(root.querySelector('.existing-notice svg')?.getAttribute('aria-hidden')).toBe('true');
  expect(goSee(root)).toBeNull();
  expect(helper(root)).toBe(HELPER_GENERIC);
  expect(root.querySelector('[role="group"]')?.previousElementSibling?.textContent).toContain('適用時段（可再調整）');
  expect(checked(boxes)).toEqual([false, true, true, false]);
  expect(newTagOwners(root)).toEqual(['午餐']);
  expect(submit.disabled).toBe(false);
  expect(reasonOf(root, submit)).toBeNull();
  expect(root.querySelector('.field-error')).toBeNull();
});

test('字面不同（大小寫、全形）：提示標題改為「已有類似名稱：X」，輔助文字說明名稱會維持既有寫法', async () => {
  const { input, boxes, root } = await open({ meals: LIBRARY });
  for (const typed of ['subway', 'ＳＵＢＷＡＹ', ' ｓｕｂｗａｙ ']) {
    await type(input, typed);
    expect(h2(root)).toBe('修改既有餐點');
    expect(noticeTitle(root)).toBe('已有類似名稱：Subway');
    expect(noticeText(root)).toBe(
      '「Subway」已經在餐點庫裡，不會新增第二筆。下面是它目前的時段，已自動加勾「午餐」（標示「新加」）。按「儲存時段」才會儲存，名稱維持「Subway」；按取消則維持原樣。',
    );
    expect(helper(root)).toBe('名稱會維持「Subway」。把名稱改成不重複，就會回到「新增餐點」');
    expect(checked(boxes)).toEqual([false, true, true, false]);
    expect(newTagOwners(root)).toEqual(['午餐']);
  }
  await type(input, '７－１１');
  expect(noticeTitle(root)).toBe('已有類似名稱：7-11');
  expect(checked(boxes)).toEqual([false, true, true, false]);
});

test('已在目前時段（G3）：不自動加勾、沒有「新加」，「帶我去看」取得焦點，儲存時段一開始停用並說明原因', async () => {
  const { input, boxes, submit, root, onShowExisting } = await open({ meals: LIBRARY });
  await type(input, '滷肉飯');

  expect(h2(root)).toBe('修改既有餐點');
  expect(noticeTitle(root)).toBe('「滷肉飯」已經在午餐清單中');
  expect(noticeText(root)).toBe('不需要再新增。可以按「帶我去看」回到清單找到它；或在下面調整它的其他時段。');
  expect(helper(root)).toBe(HELPER_GENERIC);
  expect(checked(boxes)).toEqual([false, true, true, false]);
  expect(root.querySelector('.new-tag')).toBeNull();
  const button = goSee(root) as HTMLButtonElement;
  expect(button.textContent).toBe('帶我去看');
  expect(button.getAttribute('type')).toBe('button');
  expect(button.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  expect(document.activeElement).toBe(button);
  expect(submit.disabled).toBe(true);
  expect(reasonOf(root, submit)).toBe('已在午餐清單中，沒有可儲存的變更');

  await click(button);
  expect(onShowExisting).toHaveBeenCalledWith(BRAISED);
});

test('已在目前時段且字面不同：標題「已有類似名稱：X」，內文第一句說已在目前時段清單中；勾選有改才可以按，改回去又停用', async () => {
  const { input, boxes, submit, root } = await open({ meals: [{ ...SUBWAY, periods: ['lunch', 'dinner'] }] });
  await type(input, ' subway ');
  expect(noticeTitle(root)).toBe('已有類似名稱：Subway');
  expect(noticeText(root)).toBe('「Subway」已經在午餐清單中，不需要再新增。可以按「帶我去看」回到清單找到它；或在下面調整它的其他時段。');
  expect(helper(root)).toBe('名稱會維持「Subway」。把名稱改成不重複，就會回到「新增餐點」');
  expect(goSee(root)).not.toBeNull();
  expect(submit.disabled).toBe(true);
  expect(reasonOf(root, submit)).toBe('已在午餐清單中，沒有可儲存的變更');

  await click(boxes[3]); // 加勾宵夜
  expect(submit.disabled).toBe(false);
  expect(reasonOf(root, submit)).toBeNull();
  await click(boxes[3]); // 改回去
  expect(submit.disabled).toBe(true);
  expect(reasonOf(root, submit)).toBe('已在午餐清單中，沒有可儲存的變更');
});

test('目前時段是早餐：提示與原因用「早餐」，自動加勾的是早餐', async () => {
  const { input, boxes, submit, root } = await open({ meals: LIBRARY, initialPeriod: 'breakfast' });
  await type(input, '牛肉麵');
  expect(noticeText(root)).toBe('下面是它目前的時段，已自動加勾「早餐」（標示「新加」）。按「儲存時段」才會儲存；按取消則維持原樣。');
  expect(checked(boxes)).toEqual([true, false, true, false]);
  await type(input, '蛋餅'); // 只勾早餐，正在看早餐 → G3
  expect(reasonOf(root, submit)).toBe('已在早餐清單中，沒有可儲存的變更');
});

test('只比勾選時段、不比名稱：勾選改回與既有相同時停用，原因「沒有可儲存的變更」，「新加」標籤隨勾選消失與回來', async () => {
  const { input, boxes, submit, root } = await open({ meals: LIBRARY });
  await type(input, ' SUBWAY '); // 與既有「Subway」只差大小寫與空白
  expect(checked(boxes)).toEqual([false, true, true, false]);
  expect(newTagOwners(root)).toEqual(['午餐']);
  expect(submit.disabled).toBe(false);

  await click(boxes[1]); // 取消自動加勾的午餐：勾選與原本（只有晚餐）相同
  expect(checked(boxes)).toEqual([false, false, true, false]);
  expect(submit.disabled).toBe(true);
  expect(reasonOf(root, submit)).toBe('沒有可儲存的變更');
  expect(newTagOwners(root)).toEqual([]);

  await click(boxes[1]);
  expect(submit.disabled).toBe(false);
  expect(newTagOwners(root)).toEqual(['午餐']);

  // 加勾其他時段（宵夜）不會多出「新加」標籤：標籤只標自動加勾的目前時段
  await click(boxes[3]);
  expect(newTagOwners(root)).toEqual(['午餐']);
});

test('撞名狀態四個時段都能改：全部取消時停用原因是「至少勾選一個時段」，優先於「沒有可儲存的變更」', async () => {
  const { input, boxes, submit, root } = await open({ meals: LIBRARY });
  await type(input, '滷肉飯');
  await click(boxes[1]);
  await click(boxes[2]);
  expect(checked(boxes)).toEqual([false, false, false, false]);
  expect(submit.disabled).toBe(true);
  expect(reasonOf(root, submit)).toBe('至少勾選一個時段');
  expect(root.querySelector('[role="group"]')?.getAttribute('aria-invalid')).toBe('true');

  await click(boxes[2]); // 只留晚餐：取消了午餐，可以儲存
  expect(submit.disabled).toBe(false);
});

test('儲存時段：只把既有餐點 id 與固定順序的時段交給 onSavePeriods，不呼叫 onSubmit', async () => {
  const onSavePeriods = vi.fn(async () => true);
  const { input, boxes, form, onSubmit } = await open({ meals: LIBRARY, onSavePeriods });
  await type(input, ' 牛肉麵 ');
  await click(boxes[3]); // 宵夜
  await click(boxes[0]); // 早餐
  await act(async () => {
    form.requestSubmit();
  });
  expect(onSavePeriods).toHaveBeenCalledTimes(1);
  expect(onSavePeriods).toHaveBeenCalledWith('m-2', ['breakfast', 'lunch', 'dinner', 'latenight']);
  expect(onSubmit).not.toHaveBeenCalled();
});

test('儲存時段中重複送出只會呼叫一次；失敗後表單保持開啟、保留輸入與勾選', async () => {
  let finish: (saved: boolean) => void = () => undefined;
  const onSavePeriods = vi.fn(() => new Promise<boolean>((resolve) => (finish = resolve)));
  const { input, boxes, submit, form } = await open({ meals: LIBRARY, onSavePeriods });
  await type(input, '牛肉麵');
  await act(async () => {
    form.requestSubmit();
  });
  expect(submit.disabled).toBe(true);
  await act(async () => {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
  expect(onSavePeriods).toHaveBeenCalledTimes(1);

  await act(async () => finish(false));
  expect(submit.disabled).toBe(false);
  expect(input.value).toBe('牛肉麵');
  expect(checked(boxes)).toEqual([false, true, true, false]);
});

test('按鈕停用時直接送出表單不會呼叫 onSavePeriods（G3 沒有變更）', async () => {
  const { input, form, onSavePeriods } = await open({ meals: LIBRARY });
  await type(input, '滷肉飯');
  await act(async () => {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
  expect(onSavePeriods).not.toHaveBeenCalled();
});

test('改成撞到另一筆：勾選整組換成那一筆原本的勾選再自動加勾目前時段；標題、內文跟著換，G3 與一般狀態互換', async () => {
  const { input, boxes, submit, root } = await open({ meals: LIBRARY });
  await type(input, '牛肉麵');
  await click(boxes[3]); // 使用者自己再勾宵夜
  expect(checked(boxes)).toEqual([false, true, true, true]);

  await type(input, '蛋餅'); // 早餐
  expect(noticeTitle(root)).toBe('「蛋餅」已經在餐點庫裡，不會新增第二筆');
  expect(checked(boxes)).toEqual([true, true, false, false]);
  expect(newTagOwners(root)).toEqual(['午餐']);
  expect(submit.disabled).toBe(false);

  await type(input, '滷肉飯'); // 午餐＋晚餐：G3
  expect(noticeTitle(root)).toBe('「滷肉飯」已經在午餐清單中');
  expect(goSee(root)).not.toBeNull();
  expect(checked(boxes)).toEqual([false, true, true, false]);
  expect(newTagOwners(root)).toEqual([]);
  expect(submit.disabled).toBe(true);
  expect(reasonOf(root, submit)).toBe('已在午餐清單中，沒有可儲存的變更');

  await type(input, '牛肉麵'); // 回到一般撞名
  expect(noticeTitle(root)).toBe('「牛肉麵」已經在餐點庫裡，不會新增第二筆');
  expect(goSee(root)).toBeNull();
  expect(checked(boxes)).toEqual([false, true, true, false]);
  expect(newTagOwners(root)).toEqual(['午餐']);
  expect(submit.disabled).toBe(false);
});

test('同一筆的名稱寫法改變（subway → Subway → ＳＵＢＷＡＹ）：使用者調整過的勾選不被重設', async () => {
  const { input, boxes, root } = await open({ meals: LIBRARY });
  await type(input, 'subway');
  await click(boxes[3]); // 加勾宵夜：午餐（新加）、晚餐（原本）、宵夜
  expect(checked(boxes)).toEqual([false, true, true, true]);
  await type(input, 'Subway');
  await type(input, 'ＳＵＢＷＡＹ');
  expect(checked(boxes)).toEqual([false, true, true, true]);
  expect(noticeTitle(root)).toBe('已有類似名稱：Subway');
});

test('名稱改到不重複：立即回到「新增餐點」，保留畫面當下的勾選，提示框、「新加」與輔助文字都移除', async () => {
  const onSubmit = vi.fn(async () => true);
  const { input, boxes, submit, root } = await open({ meals: LIBRARY, onSubmit });
  await type(input, '牛肉麵');
  await click(boxes[3]);
  expect(checked(boxes)).toEqual([false, true, true, true]);

  await type(input, '牛肉湯麵');
  expect(h2(root)).toBe('新增餐點');
  expect(submit.textContent).toBe('新增');
  expect(root.querySelector('.existing-notice')).toBeNull();
  expect(root.querySelector('.new-tag')).toBeNull();
  expect(helper(root)).toBe('最多 8 個字（含空格與符號；組合的表情符號算 1 個字）');
  expect(root.querySelector('[role="group"]')?.previousElementSibling?.textContent).toContain('適用時段（至少勾選一個）');
  expect(checked(boxes)).toEqual([false, true, true, true]);
  expect(submit.disabled).toBe(false);
});

test('回到新增後再次撞名：畫面上已勾的時段保留，再補上既有那一筆的勾選與目前時段', async () => {
  const { input, boxes, root } = await open({ meals: LIBRARY });
  await type(input, '牛肉麵');
  await click(boxes[3]);
  await type(input, '牛肉湯麵');
  await type(input, '牛肉麵');
  expect(checked(boxes)).toEqual([false, true, true, true]);
  await click(boxes[1]); // 取消午餐
  expect(checked(boxes)).toEqual([false, false, true, true]);
  expect(newTagOwners(root)).toEqual([]);

  // 回到新增、把午餐取消後再撞名：仍會自動加勾目前時段
  await type(input, '牛肉湯麵');
  await type(input, '牛肉麵');
  expect(checked(boxes)).toEqual([false, true, true, true]);
  expect(newTagOwners(root)).toEqual(['午餐']);
});

test('撞名提示以文字節點顯示既有名稱，不解析成 HTML', async () => {
  const tricky = meal('m-9', '<i>炸</i>', ['dinner']);
  const { input, root } = await open({ meals: [tricky] });
  await type(input, '<I>炸</I>');
  expect(noticeTitle(root)).toBe('已有類似名稱：<i>炸</i>');
  expect(root.querySelector('.existing-notice-title')?.children).toHaveLength(0);
  expect(root.querySelector('i')).toBeNull();
  await type(input, '<i>炸</i>');
  expect(noticeTitle(root)).toBe('「<i>炸</i>」已經在餐點庫裡，不會新增第二筆');
  expect(root.querySelector('.existing-notice-text')?.children).toHaveLength(0);
  expect(root.querySelector('.field-help')?.children).toHaveLength(0);
  expect(root.querySelectorAll('i, b, u, script')).toHaveLength(0);
});

test('「帶我去看」出現時才取得焦點：在同樣的 G3 狀態間改打別的名稱，不會把焦點從名稱欄搶走', async () => {
  const { input, root } = await open({ meals: [...LIBRARY, meal('m-6', '鍋貼', ['lunch'])] });
  await type(input, '滷肉飯');
  const first = goSee(root);
  expect(document.activeElement).toBe(first);

  input.focus();
  await type(input, ' 滷肉飯 ');
  await type(input, '鍋貼'); // 另一筆同樣已在午餐：仍是 G3，按鈕沒有重新出現
  expect(noticeTitle(root)).toBe('「鍋貼」已經在午餐清單中');
  expect(goSee(root)).toBe(first);
  expect(document.activeElement).toBe(input);

  // 離開 G3 再回來：按鈕重新出現，再次取得焦點
  await type(input, '牛肉麵');
  expect(goSee(root)).toBeNull();
  await type(input, '滷肉飯');
  expect(document.activeElement).toBe(goSee(root));
});

test('同名比對只看名稱規則：①與 1 不同名，名稱有問題（空白、太長）時不算撞名', async () => {
  const { input, submit, root } = await open({ meals: [...LIBRARY, meal('m-6', '1', ['dinner'])] });
  await type(input, '①');
  expect(h2(root)).toBe('新增餐點');
  expect(submit.disabled).toBe(false);
  await type(input, '   ');
  expect(h2(root)).toBe('新增餐點');
  expect(reasonOf(root, submit)).toBe('名稱不可空白');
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
