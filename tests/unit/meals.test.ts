import { describe, expect, test } from 'vitest';
import { formatTimestamp, MEALS_FILE_NAME, nameProblem, parseMealsFile, parsePeriods, serializeMeals } from '../../src/shared/meals';

const ACUTE = '́';

function file(meals: unknown[], extra: Record<string, unknown> = {}): string {
  return JSON.stringify({ version: 1, meals, ...extra });
}

function meal(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return { id: 'm-0001', name: '牛肉麵', periods: ['lunch', 'dinner'], createdAt: '2026-12-25T12:00:00+08:00', ...overrides };
}

test('資料檔檔名固定為 hunger-meals.json', () => {
  expect(MEALS_FILE_NAME).toBe('hunger-meals.json');
});

describe('nameProblem（按鈕旁原因的優先序 1–3）', () => {
  test('空字串與只有空白：empty', () => {
    expect(nameProblem('')).toBe('empty');
    expect(nameProblem(' \t　')).toBe('empty');
  });

  test('超過 8 個字：too-many-chars，8 個字合法', () => {
    expect(nameProblem('招牌紅燒半筋半肉麵')).toBe('too-many-chars');
    expect(nameProblem('紅燒半筋半肉牛麵')).toBeNull();
  });

  test('UTF-16 長度超過 64（trim 後）：too-long，剛好 64 合法', () => {
    expect(nameProblem(`a${ACUTE.repeat(64)}`)).toBe('too-long');
    expect(nameProblem(`a${ACUTE.repeat(63)}`)).toBeNull();
    expect(nameProblem(` a${ACUTE.repeat(63)} `)).toBeNull();
  });

  test('同時超過 8 字與 64：優先回報 too-many-chars', () => {
    expect(nameProblem(`abcdefghi${ACUTE.repeat(60)}`)).toBe('too-many-chars');
  });
});

describe('parsePeriods', () => {
  test('依契約 §3.2 的固定順序回傳', () => {
    expect(parsePeriods(['latenight', 'breakfast'])).toEqual(['breakfast', 'latenight']);
    expect(parsePeriods(['lunch'])).toEqual(['lunch']);
  });

  test.each([
    ['空陣列', []],
    ['未知時段', ['brunch']],
    ['已知與未知混合', ['lunch', 'brunch']],
    ['重複', ['lunch', 'lunch']],
    ['不是陣列', 'lunch'],
    ['null', null],
    ['陣列內不是字串', [1]],
    ['時段物件', [{ id: 'lunch' }]],
  ])('拒絕：%s', (_title, value) => {
    expect(parsePeriods(value)).toBeNull();
  });
});

describe('parseMealsFile', () => {
  test('合法檔案：保留陣列順序，時段依固定順序', () => {
    const text = file([
      meal({ id: 'm-0001', name: '牛肉麵', periods: ['dinner', 'lunch'] }),
      meal({ id: 'm-0002', name: '蛋餅', periods: ['breakfast'], createdAt: '2026-12-25T12:00:01.123+08:00' }),
    ]);
    expect(parseMealsFile(text)).toEqual([
      { id: 'm-0001', name: '牛肉麵', periods: ['lunch', 'dinner'], createdAt: '2026-12-25T12:00:00+08:00' },
      { id: 'm-0002', name: '蛋餅', periods: ['breakfast'], createdAt: '2026-12-25T12:00:01.123+08:00' },
    ]);
  });

  test('空餐點庫是合法的', () => {
    expect(parseMealsFile(file([]))).toEqual([]);
  });

  test('不是 JSON：整份不合規', () => {
    expect(parseMealsFile('這不是 JSON {{{')).toBeNull();
    expect(parseMealsFile('')).toBeNull();
    expect(parseMealsFile('\uFEFF{"version":1,"meals":[]}')).toBeNull();
  });

  test.each([
    ['頂層是陣列', '[]'],
    ['頂層是 null', 'null'],
    ['頂層是字串', '"x"'],
    ['缺 version', JSON.stringify({ meals: [] })],
    ['缺 meals', JSON.stringify({ version: 1 })],
    ['version 不是 1', JSON.stringify({ version: 2, meals: [] })],
    ['version 是字串', JSON.stringify({ version: '1', meals: [] })],
    ['meals 不是陣列', JSON.stringify({ version: 1, meals: {} })],
    ['頂層多出未列的鍵', file([], { extra: 1 })],
  ])('頂層不符：%s', (_title, text) => {
    expect(parseMealsFile(text)).toBeNull();
  });

  test.each([
    ['餐點不是物件', 'x'],
    ['餐點是 null', null],
    ['餐點是陣列', []],
    ['缺 id', Object.fromEntries(Object.entries(meal()).filter(([key]) => key !== 'id'))],
    ['多出未列的鍵', meal({ extra: true })],
    ['id 不是字串', meal({ id: 1 })],
    ['id 含不允許的字元', meal({ id: 'm 1' })],
    ['id 空字串', meal({ id: '' })],
    ['id 超過 64 字元', meal({ id: 'a'.repeat(65) })],
    ['名稱不是字串', meal({ name: 1 })],
    ['名稱沒有 trim', meal({ name: ' 牛肉麵' })],
    ['名稱空白', meal({ name: '' })],
    ['名稱超過 8 字', meal({ name: '招牌紅燒半筋半肉麵' })],
    ['名稱 UTF-16 長度超過 64', meal({ name: `a${ACUTE.repeat(64)}` })],
    ['時段空陣列', meal({ periods: [] })],
    ['時段未知值', meal({ periods: ['brunch'] })],
    ['時段重複', meal({ periods: ['lunch', 'lunch'] })],
    ['時段不是陣列', meal({ periods: 'lunch' })],
    ['createdAt 不是字串', meal({ createdAt: 20261225 })],
    ['createdAt 格式不符（Z）', meal({ createdAt: '2026-12-25T12:00:00Z' })],
    ['createdAt 缺時區', meal({ createdAt: '2026-12-25T12:00:00' })],
    ['createdAt 日期不存在', meal({ createdAt: '2026-13-45T25:61:61+08:00' })],
  ])('任一筆不合規整份不合規：%s', (_title, item) => {
    expect(parseMealsFile(file([item]))).toBeNull();
    // 好的一筆不會讓壞的一筆被略過
    expect(parseMealsFile(file([meal({ id: 'ok-1', name: '蛋餅' }), item]))).toBeNull();
  });

  test('id 重複：整份不合規', () => {
    expect(parseMealsFile(file([meal({ name: '牛肉麵' }), meal({ name: '蛋餅' })]))).toBeNull();
  });

  test('依 nameKey 同名（大小寫、全形半形）：整份不合規；不同名則合法', () => {
    expect(parseMealsFile(file([meal({ id: 'a', name: 'Subway' }), meal({ id: 'b', name: 'ＳＵＢＷＡＹ' })]))).toBeNull();
    expect(parseMealsFile(file([meal({ id: 'a', name: '1' }), meal({ id: 'b', name: '①' })]))).not.toBeNull();
  });
});

describe('serializeMeals', () => {
  test('寫出 version 1 與依序排列的餐點，只有四個鍵，結尾換行、無 BOM', () => {
    const meals = [
      { id: 'm-0001', name: '牛肉麵', periods: ['lunch' as const], createdAt: '2026-12-25T12:00:00+08:00' },
    ];
    const text = serializeMeals(meals);
    expect(text.startsWith('{')).toBe(true);
    expect(text.endsWith('\n')).toBe(true);
    expect(JSON.parse(text)).toEqual({ version: 1, meals });
    expect(parseMealsFile(text)).toEqual(meals);
  });

  test('不會把多餘的欄位寫進檔案', () => {
    const extra = { id: 'm-0001', name: '牛肉麵', periods: ['lunch' as const], createdAt: '2026-12-25T12:00:00+08:00', nameKey: 'x' };
    expect(Object.keys(JSON.parse(serializeMeals([extra])).meals[0])).toEqual(['id', 'name', 'periods', 'createdAt']);
  });

  test('空餐點庫', () => {
    expect(JSON.parse(serializeMeals([]))).toEqual({ version: 1, meals: [] });
  });
});

describe('formatTimestamp（契約 §2.1.5）', () => {
  const instant = new Date('2026-12-25T04:05:06.789Z');

  test('UTC+8：本機時間、秒為整數、不帶小數、帶時區位移', () => {
    expect(formatTimestamp(instant, 480)).toBe('2026-12-25T12:05:06+08:00');
  });

  test('UTC+0 寫成 +00:00，不使用 Z', () => {
    expect(formatTimestamp(instant, 0)).toBe('2026-12-25T04:05:06+00:00');
  });

  test('負的位移與不整點的位移', () => {
    expect(formatTimestamp(instant, -330)).toBe('2026-12-24T22:35:06-05:30');
    expect(formatTimestamp(instant, 345)).toBe('2026-12-25T09:50:06+05:45');
  });

  test('跨日與月份、年份補零', () => {
    expect(formatTimestamp(new Date('2026-01-01T00:00:00Z'), -60)).toBe('2025-12-31T23:00:00-01:00');
    expect(formatTimestamp(new Date('0099-03-04T05:06:07Z'), 0)).toBe('0099-03-04T05:06:07+00:00');
  });

  test('寫出的字串符合讀取驗證的格式', () => {
    const text = formatTimestamp(instant, 480);
    expect(parseMealsFile(file([meal({ createdAt: text })]))).not.toBeNull();
  });
});
