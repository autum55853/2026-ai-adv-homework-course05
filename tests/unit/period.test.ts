import { expect, test } from 'vitest';
import { MIN_MEALS_PER_PERIOD, PERIOD_LABELS, PERIODS, missingMeals, periodAt } from '../../src/shared/period';

test('時段固定四個，順序與顯示名稱為早餐、午餐、晚餐、宵夜', () => {
  expect(PERIODS).toEqual(['breakfast', 'lunch', 'dinner', 'latenight']);
  expect(PERIODS.map((period) => PERIOD_LABELS[period])).toEqual(['早餐', '午餐', '晚餐', '宵夜']);
});

test('每個時段至少 3 個餐點才能轉盤', () => {
  expect(MIN_MEALS_PER_PERIOD).toBe(3);
});

test('periodAt 以本地時、分判斷，並涵蓋跨午夜的宵夜', () => {
  const at = (hour: number, minute: number) => new Date(2026, 11, 23, hour, minute);
  expect(periodAt(at(0, 0))).toBe('latenight');
  expect(periodAt(at(4, 59))).toBe('latenight');
  expect(periodAt(at(5, 0))).toBe('breakfast');
  expect(periodAt(at(10, 30))).toBe('lunch');
  expect(periodAt(at(15, 0))).toBe('dinner');
  expect(periodAt(at(21, 0))).toBe('latenight');
});

test('missingMeals：還差幾個才能轉盤（0、1、2 個差 3、2、1；3 個以上為 0）', () => {
  expect([0, 1, 2, 3, 4, 12].map(missingMeals)).toEqual([3, 2, 1, 0, 0, 0]);
});
