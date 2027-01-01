import { expect, test } from 'vitest';
import { firstAvailable, neighborsOf } from '../../src/renderer/focus-after-removal';

test.each([
  ['中間列：下一列與上一列都有', ['a', 'b', 'c', 'd'], 'b', { next: 'c', prev: 'a' }],
  ['第一列：沒有上一列', ['a', 'b', 'c'], 'a', { next: 'b', prev: null }],
  ['最後一列：沒有下一列', ['a', 'b', 'c'], 'c', { next: null, prev: 'b' }],
  ['只有一列：兩邊都沒有', ['a'], 'a', { next: null, prev: null }],
])('neighborsOf %s', (_title, ids, removed, expected) => {
  expect(neighborsOf(ids, removed)).toEqual(expected);
});

test('firstAvailable：取第一個存在的候選，順序不變', () => {
  expect(firstAvailable(['下一列', '上一列'], '標題')).toBe('下一列');
  expect(firstAvailable([undefined, '上一列'], '標題')).toBe('上一列');
});

test('firstAvailable：候選都不存在（或沒有候選）時用 fallback', () => {
  expect(firstAvailable([undefined, undefined], '標題')).toBe('標題');
  expect(firstAvailable([], '標題')).toBe('標題');
});
