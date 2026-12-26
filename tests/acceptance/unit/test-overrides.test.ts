// QA 驗收測試：Issue #10 AC-9（Amber 2026-12-22 裁決 D3）
// 依據：Issue #10「測試目錄與驗收測試契約」testOverrides(isPackaged, env) 規則與模組表
// 假設：單元測試框架為 Vitest（Issue 未指定；見 QA 回報的待釐清問題）。
// 契約 §1.1.1、§4.3.1（followups Q-09）：本檔由 #19 → #23 → #25 依序修改；測試名稱用中性的「已知故障值」，
// 每張 Issue 把自己的新值加進 KNOWN_FAULTS（#19：meals-write；#23：maplog-write；#25：meals-rename），
// 打包案例固定放入「當下全部已知值」並斷言 faults 為空陣列。
import { expect, test } from 'vitest';
import { testOverrides } from '../../../src/shared/test-overrides';

// 當下全部已知故障值（契約 §4.3）；新增值時只改這裡與下方「新值在未打包時被接受」的斷言
const KNOWN_FAULTS = ['maplog-delete-prev', 'maplog-rename', 'meals-write', 'maplog-write', 'meals-rename'] as const;

test('打包版本一律不覆寫且只認已知故障值', () => {
  // --- isPackaged === true：不論環境變數為何，一律不覆寫、不注入故障 ---
  expect(
    testOverrides(true, {
      HUNGER_TEST_USER_DATA_DIR: 'C:\\Temp\\hunger-test',
      HUNGER_TEST_FAULTS: KNOWN_FAULTS.join(','),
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
  // 規格只要求「只有已知值」，沒有規定順序，所以排序後比較（混入的 unknown 與空字串被忽略）。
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

  // --- 新值在未打包時被接受（契約 §4.3，#19 新增 meals-write）：單獨、與其他已知值並列、帶重複與空白 ---
  expect(testOverrides(false, { HUNGER_TEST_FAULTS: 'meals-write' }).faults).toEqual(['meals-write']);
  // --- 新值在未打包時被接受（#23 新增 maplog-write） ---
  expect(testOverrides(false, { HUNGER_TEST_FAULTS: 'maplog-write' }).faults).toEqual(['maplog-write']);
  // --- 新值在未打包時被接受（#25 新增 meals-rename） ---
  expect(testOverrides(false, { HUNGER_TEST_FAULTS: 'meals-rename' }).faults).toEqual(['meals-rename']);
  const all = testOverrides(false, { HUNGER_TEST_FAULTS: ` ${KNOWN_FAULTS.join(' , ')} ,meals-write` });
  expect([...all.faults].sort()).toEqual([...KNOWN_FAULTS].sort());
});
