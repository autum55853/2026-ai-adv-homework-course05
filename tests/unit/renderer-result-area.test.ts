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
  canSpin?: boolean;
  onSpin?: () => void;
}

async function mountArea(options: Options = {}) {
  const spinButtonRef = createRef<HTMLButtonElement>();
  mounted = await mount(
    createElement(ResultArea, {
      periodLabel: '午餐',
      phase: options.phase ?? 'idle',
      resultName: options.resultName ?? null,
      canSpin: options.canSpin ?? true,
      onSpin: options.onSpin ?? (() => undefined),
      spinButtonRef,
    }),
  );
  const container = mounted.container;
  return {
    container,
    spinButtonRef,
    area: container.querySelector('[data-testid="result-area"]') as HTMLElement,
    button: container.querySelector('button') as HTMLButtonElement,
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

test('不足 3 個（canSpin 為 false）：「轉盤！」用原生 disabled 停用', async () => {
  const { button } = await mountArea({ canSpin: false });
  expect(button.textContent).toBe('轉盤！');
  expect(button.disabled).toBe(true);
  expect(button.hasAttribute('disabled')).toBe(true);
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

test('轉動中即使可以轉（canSpin 為 true）按鈕仍停用', async () => {
  const { button } = await mountArea({ phase: 'spinning', canSpin: true });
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
