// @vitest-environment jsdom
import { createElement, createRef } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { ResultArea } from '../../src/renderer/ResultArea';
import type { SpinPhase } from '../../src/renderer/ResultArea';
import type { Mounted } from './support/render';
import { click, mount } from './support/render';

let mounted: Mounted | undefined;

afterEach(async () => {
  await mounted?.unmount();
  mounted = undefined;
});

interface Options {
  phase?: SpinPhase;
  resultName?: string | null;
  // 還差幾個才能轉（0 ＝ 夠了）
  missing?: number;
  onSpin?: () => void;
  onAdd?: () => void;
}

async function mountArea(options: Options = {}) {
  const spinButtonRef = createRef<HTMLButtonElement>();
  const addButtonRef = createRef<HTMLButtonElement>();
  mounted = await mount(
    createElement(ResultArea, {
      periodLabel: '午餐',
      phase: options.phase ?? 'idle',
      resultName: options.resultName ?? null,
      missing: options.missing ?? 0,
      onSpin: options.onSpin ?? (() => undefined),
      onAdd: options.onAdd ?? (() => undefined),
      spinButtonRef,
      addButtonRef,
    }),
  );
  const container = mounted.container;
  return {
    container,
    spinButtonRef,
    addButtonRef,
    area: container.querySelector('[data-testid="result-area"]') as HTMLElement,
    button: container.querySelector('.spin-button') as HTMLButtonElement,
    announcer: container.querySelector('[data-testid="result-announcer"]') as HTMLElement,
  };
}

test('未轉過：虛線佔位，左側「還沒有結果」與提示，右側「轉盤！」可按，朗讀區是空的', async () => {
  const { area, button, announcer } = await mountArea();
  expect(area.className).toContain('result-area-placeholder');
  expect(area.textContent).toContain('還沒有結果');
  expect(area.textContent).toContain('按右邊的「轉盤！」讓 Hunger 幫你選一個');
  expect(button.textContent).toBe('轉盤！');
  expect(button.disabled).toBe(false);
  expect(button.getAttribute('type')).toBe('button');
  expect(button.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  expect(announcer.textContent).toBe('');
});


test('轉動中：按鈕原地變成「轉動中…」並停用，左側顯示鎖定說明，朗讀區是空的', async () => {
  const { area, button, announcer } = await mountArea({ phase: 'spinning', resultName: '牛肉麵' });
  expect(area.className).toContain('result-area-placeholder');
  expect(button.textContent).toBe('轉動中…');
  expect(button.disabled).toBe(true);
  expect(area.textContent).toContain('轉盤停下後，才能切換時段或修改餐點');
  expect(area.textContent).not.toContain('牛肉麵');
  expect(announcer.textContent).toBe('');
});

test('轉動中即使可以轉（missing 為 0）按鈕仍停用', async () => {
  const { button } = await mountArea({ phase: 'spinning', missing: 0 });
  expect(button.hasAttribute('disabled')).toBe(true);
});

test('有結果：實線卡片顯示「〇〇就吃」與完整名稱，右側「再轉一次」；朗讀區文字恰好是「〇〇就吃：名稱」', async () => {
  const { area, button, announcer, container } = await mountArea({ phase: 'done', resultName: '紅燒半筋半肉牛麵' });
  expect(area.className).toContain('result-area-card');
  expect(container.querySelector('.result-caption')?.textContent).toBe('午餐就吃');
  expect(container.querySelector('.result-name')?.textContent).toBe('紅燒半筋半肉牛麵');
  expect(button.textContent).toBe('再轉一次');
  expect(button.disabled).toBe(false);
  expect(announcer.textContent).toBe('午餐就吃：紅燒半筋半肉牛麵'); // 全形冒號
  expect(container.textContent).not.toContain('還沒有結果');
});

test('朗讀元素是專用的 aria-live="polite"；可見的結果卡不在任何 aria-live 元素內', async () => {
  const { container, announcer } = await mountArea({ phase: 'done', resultName: '牛肉麵' });
  expect(announcer.getAttribute('aria-live')).toBe('polite');
  expect(announcer.classList.contains('visually-hidden')).toBe(true);
  expect(container.querySelectorAll('[aria-live]')).toHaveLength(1);
  expect(container.querySelector('.result-name')?.closest('[aria-live]')).toBeNull();
  expect(container.querySelector('.result-caption')?.closest('[aria-live]')).toBeNull();
  expect(container.querySelector('button')?.closest('[aria-live]')).toBeNull();
});

test('結果區根元素是左側內容與轉盤按鈕的最近共同祖先（兩者都是它的直接子元素）', async () => {
  const { area, container } = await mountArea({ phase: 'done', resultName: '牛肉麵' });
  const name = container.querySelector('.result-name') as HTMLElement;
  const button = container.querySelector('button') as HTMLButtonElement;
  expect(name.closest('[data-testid="result-area"]')).toBe(area);
  expect(button.parentElement).toBe(area);
  expect((name.closest('.result-main') as HTMLElement).parentElement).toBe(area);
  expect(area.querySelectorAll('.result-divider')).toHaveLength(1);
});

test('phase 為 done 但沒有結果名稱時，不顯示結果卡（防呆：不會出現空的「就吃」）', async () => {
  const { area, announcer, button } = await mountArea({ phase: 'done', resultName: null });
  expect(area.className).toContain('result-area-placeholder');
  expect(announcer.textContent).toBe('');
  expect(button.textContent).toBe('轉盤！');
});

test('按下按鈕通知 onSpin；按鈕 ref 指到轉盤按鈕', async () => {
  const onSpin = vi.fn();
  const { button, spinButtonRef } = await mountArea({ onSpin });
  expect(spinButtonRef.current).toBe(button);
  await click(button);
  expect(onSpin).toHaveBeenCalledTimes(1);
});

test('停用的按鈕按下去不會通知 onSpin', async () => {
  const onSpin = vi.fn();
  const { button } = await mountArea({ phase: 'spinning', onSpin });
  await click(button);
  expect(onSpin).not.toHaveBeenCalled();
});

// ---------- 不足 3 個（#14，設計稿 12、10、44；契約 §7.5） ----------

test.each([[3], [2], [1]])('不足 3 個（還差 %i 個）：實線白卡，左側提示與「還差 N 個」，中間新增按鈕，分隔線，右側停用的「轉盤！」與原因', async (missing) => {
  const { area, container, button } = await mountArea({ missing });
  expect(area.className).toContain('result-area-not-enough');
  expect(area.className).not.toContain('result-area-placeholder');
  expect(area.textContent).not.toContain('還沒有結果');
  expect(container.querySelector('.not-enough-title')?.textContent).toBe('至少需要 3 個餐點才能轉盤');
  expect(container.querySelector('.not-enough-need')?.textContent).toBe(`還差 ${missing} 個`);
  expect(container.querySelector('.not-enough-icon')?.getAttribute('aria-hidden')).toBe('true');
  expect(area.querySelectorAll('.result-divider')).toHaveLength(1);
  expect(button.textContent).toBe('轉盤！');
  expect(button.disabled).toBe(true);
  expect(button.hasAttribute('disabled')).toBe(true); // 原生 disabled，不只 aria-disabled（契約 §7.1.2）
});

test('不足 3 個：停用的「轉盤！」用 aria-describedby 指向正下方的原因「還差 N 個才能轉」', async () => {
  const { button, container } = await mountArea({ missing: 2 });
  const reason = container.querySelector('.spin-reason') as HTMLElement;
  expect(reason.textContent).toBe('還差 2 個才能轉');
  expect(reason.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  expect(button.getAttribute('aria-describedby')).toBe(reason.id);
  expect(reason.id).not.toBe('');
  expect(button.parentElement).toBe(reason.parentElement); // 原因緊接在按鈕下方
  expect(button.nextElementSibling).toBe(reason);
});

test('足夠時（missing 為 0）轉盤按鈕沒有 aria-describedby，也沒有原因、新增按鈕、不足提示', async () => {
  const { button, container } = await mountArea({ missing: 0 });
  expect(button.hasAttribute('aria-describedby')).toBe(false);
  expect(container.querySelector('.spin-reason')).toBeNull();
  expect(container.querySelector('.not-enough-need')).toBeNull();
  expect(container.querySelectorAll('button')).toHaveLength(1);
});

test('不足 3 個：「新增〇〇餐點」按鈕名稱含時段、圖示不讀出，按下通知 onAdd，ref 指到它', async () => {
  const onAdd = vi.fn();
  const { container, addButtonRef } = await mountArea({ missing: 1, onAdd });
  const add = container.querySelector('.not-enough-add') as HTMLButtonElement;
  expect(add.textContent).toBe('新增午餐餐點');
  expect(add.getAttribute('type')).toBe('button');
  expect(add.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  expect(addButtonRef.current).toBe(add);
  await click(add);
  expect(onAdd).toHaveBeenCalledTimes(1);
});

test('結果區根元素是「還差 N 個」與「轉盤！」的最近共同祖先；新增按鈕、分隔線也是它的直接子元素', async () => {
  const { area, container, button } = await mountArea({ missing: 2 });
  const need = container.querySelector('.not-enough-need') as HTMLElement;
  expect(need.closest('[data-testid="result-area"]')).toBe(area);
  const side = (element: Element) => {
    let current: Element = element;
    while (current.parentElement !== area) current = current.parentElement as Element;
    return current;
  };
  expect(side(need)).not.toBe(side(button)); // 兩者在不同子樹，沒有再包一層同時含兩者的容器
  expect(container.querySelector('.not-enough-add')?.parentElement).toBe(area);
  expect(container.querySelector('.result-divider')?.parentElement).toBe(area);
});

test('不足 3 個時朗讀區是空的，且沒有任何 aria-live 以外的結果文字', async () => {
  const { announcer, container } = await mountArea({ missing: 3 });
  expect(announcer.textContent).toBe('');
  expect(container.querySelectorAll('[aria-live]')).toHaveLength(1);
  expect(container.querySelector('.not-enough-need')?.closest('[aria-live]')).toBeNull();
});
