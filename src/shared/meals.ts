// 餐點庫的資料規則（契約 §2.2 hunger-meals.json、Issue #12「名稱規則」「時段」「本機保存」）。
// main 與 renderer 共用；main 端的判斷為準，renderer 的檢查不能當作防護（SEC-C #6）。
import type { Meal } from './hunger-api';
import { MAX_NAME_CHARS, MAX_NAME_UTF16_LENGTH, countChars, nameKey, normalizeName, utf16Length } from './meal-name';
import { PERIODS } from './period';
import type { Period } from './period';

export const MEALS_FILE_NAME = 'hunger-meals.json';
const MEALS_FILE_VERSION = 1;

// 名稱不合規的原因，順序就是按鈕旁原因的優先序 1–3（docs/design/README.md §8.9）。
export type NameProblem = 'empty' | 'too-many-chars' | 'too-long';

export function nameProblem(raw: string): NameProblem | null {
  if (normalizeName(raw) === '') return 'empty';
  if (countChars(raw) > MAX_NAME_CHARS) return 'too-many-chars';
  if (utf16Length(raw) > MAX_NAME_UTF16_LENGTH) return 'too-long';
  return null;
}

const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
// 契約 §2.1.5：讀取驗證接受的時間字串（另需 Date.parse 不是 NaN）。
const TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?[+-]\d{2}:\d{2}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasExactKeys(record: Record<string, unknown>, keys: readonly string[]): boolean {
  const actual = Object.keys(record).sort();
  const expected = [...keys].sort();
  return actual.length === expected.length && actual.every((key, index) => key === expected[index]);
}

// 時段 id 的非空、不重複陣列；回傳依契約 §3.2 固定順序排列的結果，不合規回傳 null。
export function parsePeriods(value: unknown): Period[] | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  const known: readonly unknown[] = PERIODS;
  const seen = new Set<unknown>();
  for (const item of value) {
    if (!known.includes(item) || seen.has(item)) return null;
    seen.add(item);
  }
  return PERIODS.filter((period) => seen.has(period));
}

function parseMeal(value: unknown): Meal | null {
  if (!isRecord(value) || !hasExactKeys(value, ['id', 'name', 'periods', 'createdAt'])) return null;
  const { id, name, periods, createdAt } = value;
  if (typeof id !== 'string' || !ID_PATTERN.test(id)) return null;
  // 名稱必須已經 trim，並通過名稱規則
  if (typeof name !== 'string' || normalizeName(name) !== name || nameProblem(name) !== null) return null;
  const parsedPeriods = parsePeriods(periods);
  if (parsedPeriods === null) return null;
  if (typeof createdAt !== 'string' || !TIMESTAMP_PATTERN.test(createdAt) || Number.isNaN(Date.parse(createdAt))) return null;
  return { id, name, periods: parsedPeriods, createdAt };
}

// 解析 hunger-meals.json 的內容。不符 schema 的判斷是「整份」（契約 §2.1.4）：任一欄位缺少、型別不對、
// 多出未列的鍵、任一筆不合規、id 或名稱（依 nameKey）重複，就整份回傳 null，不修正、不略過壞掉的筆數。
export function parseMealsFile(text: string): Meal[] | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(data) || !hasExactKeys(data, ['version', 'meals'])) return null;
  if (data.version !== MEALS_FILE_VERSION || !Array.isArray(data.meals)) return null;
  const meals: Meal[] = [];
  const ids = new Set<string>();
  const keys = new Set<string>();
  for (const item of data.meals) {
    const meal = parseMeal(item);
    if (meal === null || ids.has(meal.id) || keys.has(nameKey(meal.name))) return null;
    ids.add(meal.id);
    keys.add(nameKey(meal.name));
    meals.push(meal);
  }
  return meals;
}

// 寫出檔案內容：UTF-8、無 BOM、一個 JSON 物件（契約 §2.1.2）；陣列順序就是建立順序（§2.2.3）。
export function serializeMeals(meals: readonly Meal[]): string {
  const data = {
    version: MEALS_FILE_VERSION,
    meals: meals.map((meal) => ({ id: meal.id, name: meal.name, periods: meal.periods, createdAt: meal.createdAt })),
  };
  return `${JSON.stringify(data, null, 2)}\n`;
}

function pad(value: number, width = 2): string {
  return String(value).padStart(width, '0');
}

// 寫出的時間字串（契約 §2.1.5）：YYYY-MM-DDTHH:mm:ss±HH:mm，本機時間、秒為整數、不帶小數、不使用 Z。
// offsetMinutes 是本機時間比 UTC 快幾分鐘（呼叫端以 -date.getTimezoneOffset() 傳入）。
export function formatTimestamp(date: Date, offsetMinutes: number): string {
  const local = new Date(date.getTime() + offsetMinutes * 60_000);
  const sign = offsetMinutes < 0 ? '-' : '+';
  const absolute = Math.abs(offsetMinutes);
  const day = `${pad(local.getUTCFullYear(), 4)}-${pad(local.getUTCMonth() + 1)}-${pad(local.getUTCDate())}`;
  const time = `${pad(local.getUTCHours())}:${pad(local.getUTCMinutes())}:${pad(local.getUTCSeconds())}`;
  return `${day}T${time}${sign}${pad(Math.floor(absolute / 60))}:${pad(absolute % 60)}`;
}
