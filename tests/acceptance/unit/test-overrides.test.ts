// QA 驗收測試：Issue #10 AC-9（Amber 2026-12-22 裁決 D3）
// 依據：Issue #10「測試目錄與驗收測試契約」testOverrides(isPackaged, env) 規則與模組表
// 假設：單元測試框架為 Vitest（Issue 未指定；見 QA 回報的待釐清問題）。
import { expect, test } from 'vitest';
import { testOverrides } from '../../../src/shared/test-overrides';

test('打包版本一律不覆寫且只認兩個已知故障值', () => {
  // --- isPackaged === true：不論環境變數為何，一律不覆寫、不注入故障 ---
  expect(
    testOverrides(true, {
      HUNGER_TEST_USER_DATA_DIR: 'C:\\Temp\\hunger-test',
      HUNGER_TEST_FAULTS: 'maplog-delete-prev,maplog-rename',
    }),
  ).toEqual({ userDataDir: null, faults: [] });
  expect(testOverrides(true, { HUNGER_TEST_USER_DATA_DIR: 'C:\\Temp\\hunger-test' })).toEqual({
    userDataDir: null,
    faults: [],
  });
  expect(testOverrides(true, { HUNGER_TEST_FAULTS: 'maplog-rename' })).toEqual({
    userDataDir: null,
    faults: [],
  });
  expect(testOverrides(true, {})).toEqual({ userDataDir: null, faults: [] });

  // --- AC-9 第二段：未打包、故障值含未知值與空字串、userData 為空字串 ---
  const mixed = testOverrides(false, {
    HUNGER_TEST_USER_DATA_DIR: '',
    HUNGER_TEST_FAULTS: 'maplog-rename, unknown,,maplog-delete-prev',
  });
  expect(mixed.userDataDir).toBeNull();
  // 規格只要求「只有這兩個值」，沒有規定順序，所以排序後比較。
  expect([...mixed.faults].sort()).toEqual(['maplog-delete-prev', 'maplog-rename']);

  // --- 未打包：HUNGER_TEST_USER_DATA_DIR 為非空字串才回傳該路徑，否則 null ---
  expect(
    testOverrides(false, { HUNGER_TEST_USER_DATA_DIR: 'C:\\Temp\\hunger test' }).userDataDir,
  ).toBe('C:\\Temp\\hunger test');
  expect(testOverrides(false, { HUNGER_TEST_USER_DATA_DIR: undefined }).userDataDir).toBeNull();
  expect(testOverrides(false, {})).toEqual({ userDataDir: null, faults: [] });

  // --- 未打包：前後空白去除、重複值只留一次、未知值與空字串忽略且不報錯 ---
  expect(testOverrides(false, { HUNGER_TEST_FAULTS: '  maplog-delete-prev  ' }).faults).toEqual([
    'maplog-delete-prev',
  ]);
  expect(
    testOverrides(false, { HUNGER_TEST_FAULTS: 'maplog-rename, maplog-rename ,maplog-rename' })
      .faults,
  ).toEqual(['maplog-rename']);
  expect(testOverrides(false, { HUNGER_TEST_FAULTS: 'foo, ,bar,,' }).faults).toEqual([]);
  expect(testOverrides(false, { HUNGER_TEST_FAULTS: '' }).faults).toEqual([]);
  expect(testOverrides(false, { HUNGER_TEST_FAULTS: undefined }).faults).toEqual([]);

  // 兩個已知值都在、且帶重複：只留兩個，各一次
  const both = testOverrides(false, {
    HUNGER_TEST_FAULTS: 'maplog-delete-prev,maplog-rename,maplog-delete-prev',
  });
  expect([...both.faults].sort()).toEqual(['maplog-delete-prev', 'maplog-rename']);
});
