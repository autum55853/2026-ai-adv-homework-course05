// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeEach(() => {
  vi.resetModules(); // 每個測試都重新執行 main.tsx 的進入點程式
  // preload 暴露的 window.hunger 以假實作代替（空餐點庫、引導已完成）
  window.hunger = {
    getInitialState: async () => ({ ok: true, meals: { status: 'ok', meals: [] }, onboardingCompleted: true }),
    addMeal: async () => ({ ok: false, error: 'invalid-input' }),
    deleteMeal: async () => ({ ok: false, error: 'invalid-input' }),
    completeOnboarding: async () => ({ ok: true }),
  };
});

afterEach(() => {
  document.body.replaceChildren();
});

test('找得到 #root 時，把 App 掛載上去', async () => {
  const container = document.createElement('div');
  container.id = 'root';
  document.body.appendChild(container);

  await act(async () => {
    await import('../../src/renderer/main');
  });

  expect(container.querySelector('h1')?.textContent).toBe('Hunger');
  expect(container.textContent).toContain('現在吃什麼');
});

test('找不到 #root 時明確拋出錯誤，而不是靜默失敗', async () => {
  await expect(import('../../src/renderer/main')).rejects.toThrow('#root');
});
