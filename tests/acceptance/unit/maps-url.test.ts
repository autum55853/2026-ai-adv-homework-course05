// QA 驗收測試：Issue #22 AC-2（單元測試；其餘驗收條件為 integration，見 tests/acceptance/e2e/open-maps.spec.ts）
// 依據：Issue #22「規則或規格」「網址組成」「驗收測試介面」「錯誤與邊界情境」「驗收條件」AC-2；
//       docs/security/2026-12-16-pr-pm-docs.md（SEC-A #1、#2）、SEC-C #4。
// 介面（Issue 指定）：`src/shared/maps-url.ts` 匯出 `buildMapsUrl(name: string): string`。
// 規則：網址固定為 `https://www.google.com/maps/search/?api=1&query=` 加上 `encodeURIComponent(餐點名稱)`；
//       空格必須編成 `%20`，不可用 `URLSearchParams`（會編成 `+`）。
import { expect, test } from 'vitest';
import { buildMapsUrl } from '../../../src/shared/maps-url';

const PREFIX = 'https://www.google.com/maps/search/?api=1&query=';

test('buildMapsUrl 以 encodeURIComponent 編碼空格與符號', () => {
  // --- AC-2：「A&W 漢堡#1」→ query 為 A%26W%20%E6%BC%A2%E5%A0%A1%231 ---
  const url = buildMapsUrl('A&W 漢堡#1');
  expect(url).toBe('https://www.google.com/maps/search/?api=1&query=A%26W%20%E6%BC%A2%E5%A0%A1%231');

  // 整個網址只有 api 與 query 兩個參數；& 與 # 沒有把名稱截斷或拆成其他參數
  const parsed = new URL(url);
  expect(parsed.protocol).toBe('https:');
  expect(parsed.host).toBe('www.google.com');
  expect(parsed.pathname).toBe('/maps/search/');
  expect([...parsed.searchParams.keys()]).toEqual(['api', 'query']);
  expect(parsed.searchParams.get('api')).toBe('1');
  expect(parsed.searchParams.get('query')).toBe('A&W 漢堡#1');
  expect(parsed.hash).toBe('');

  // 空格是 %20，不是 URLSearchParams 的 +
  expect(url).toContain('%20');
  expect(url).not.toContain('+');
  expect(url).not.toContain(' ');

  // --- 錯誤與邊界情境表：中文名稱 ---
  expect(buildMapsUrl('牛肉麵')).toBe(
    'https://www.google.com/maps/search/?api=1&query=%E7%89%9B%E8%82%89%E9%BA%B5',
  );

  // --- 所有保留字元與特殊字元：結果一律等於「固定前綴＋encodeURIComponent(名稱)」，且能還原成原名稱 ---
  const names = [
    'a b',
    'a+b', // + 必須編成 %2B，否則地圖端會讀成空格
    '50%off', // % 必須編成 %25
    'a=b&c=d',
    'what?',
    'a/b\\c',
    '#tag',
    '"引號" \'單引\'',
    '<i>炸</i>',
    '🍜 拉麵',
    '  前後空格  ', // buildMapsUrl 不負責 trim（餐點名稱在儲存時已 trim），編碼要忠實反映輸入
    'ＡＢＣ　全形',
  ];
  for (const name of names) {
    const built = buildMapsUrl(name);
    expect(built, `名稱 ${JSON.stringify(name)}`).toBe(PREFIX + encodeURIComponent(name));
    const roundTrip = new URL(built);
    expect([...roundTrip.searchParams.keys()], `名稱 ${JSON.stringify(name)} 的參數`).toEqual(['api', 'query']);
    expect(roundTrip.searchParams.get('query'), `名稱 ${JSON.stringify(name)} 還原`).toBe(name);
    expect(built, `名稱 ${JSON.stringify(name)} 不含空格`).not.toMatch(/\s/);
  }

  // --- 連結只帶餐點名稱：不同名稱只有 query 不同，沒有時段、時間等其他內容（US-09 AC6） ---
  expect(buildMapsUrl('滷肉飯')).toBe(PREFIX + encodeURIComponent('滷肉飯'));
  expect(buildMapsUrl('滷肉飯').startsWith(PREFIX)).toBe(true);
});
