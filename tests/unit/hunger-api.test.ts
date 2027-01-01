import { expect, test } from 'vitest';
import { IPC_CHANNELS } from '../../src/shared/hunger-api';

test('IPC 通道只有契約 §3.3 目前列出的六個方法，名稱互不相同', () => {
  expect(Object.keys(IPC_CHANNELS).sort()).toEqual([
    'addMeal',
    'completeOnboarding',
    'deleteMeal',
    'editMeal',
    'getInitialState',
    'updateMealPeriods',
  ]);
  const names = Object.values(IPC_CHANNELS);
  expect(new Set(names).size).toBe(names.length);
  for (const name of names) expect(name).toMatch(/^hunger:[a-z-]+$/);
});
