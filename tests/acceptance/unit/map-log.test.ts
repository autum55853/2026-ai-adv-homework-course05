// QA 驗收測試：Issue #23 AC-9、AC-13（另加一個「額外」測試）
// 依據：Issue #23「驗收測試介面」：src/shared/map-log.ts 匯出
//   makeRecord(now: Date, period: Period, name: string): MapLogRecord
//   appendWithCap(records: MapLogRecord[], record: MapLogRecord, max: number): MapLogRecord[]
// 額外測試（Issue 驗收測試欄沒列，但 AC-4「紀錄少於 10 筆時只新增一筆，不剔除任何紀錄」的純函式面）：
//   - appendWithCap 少於或剛好上限時不剔除任何紀錄
//
// 假設（Issue 未明確定義；見回報的契約缺口）：
//  - 單元測試框架為 Vitest（沿用 #10）。
//  - `time` 的格式：`YYYY-MM-DDTHH:mm:ss`，其後可有小數秒，結尾是本地時區位移 `+HH:mm` 或 `-HH:mm`（不接受 `Z`，因為 Issue 要求「含本地時區位移」）。
//  - 測試以 `new Date(年, 月 - 1, 日, 時, 分)`（本地時間）建立輸入，並以 `getTimezoneOffset()` 算出該時刻的預期位移，所以在任何時區執行都成立；
//    不改 process.env.TZ（Vitest worker 內改 TZ 的行為不穩定）。
//  - 不匯入 `MapLogRecord`、`Period` 型別（Issue 沒有指定它們的匯出位置），以 `ReturnType<typeof makeRecord>` 取得記錄型別，時段以字面值傳入。
import { expect, test } from 'vitest';
import { appendWithCap, makeRecord } from '../../../src/shared/map-log';

type Rec = ReturnType<typeof makeRecord>;

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

// 該時刻的本地時區位移，例如 +08:00
function localOffset(date: Date): string {
  const minutes = -date.getTimezoneOffset();
  const abs = Math.abs(minutes);
  return `${minutes >= 0 ? '+' : '-'}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

// `YYYY-MM-DDTHH:mm:ss`（本地時間）加上可有可無的小數秒與本地位移的完整格式
function timePattern(date: Date): RegExp {
  const clock = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  const offset = localOffset(date).replace('+', '\\+');
  return new RegExp(`^${clock}(\\.\\d+)?${offset}$`);
}

// 第 i 筆測試紀錄；時間字串刻意不遞增（見 AC-13 的「時鐘被調回」情境），名稱可辨識原本的位置
function rec(i: number, time = `2026-12-01T12:${pad(i)}:00+08:00`): Rec {
  return { time, period: 'lunch', name: `餐點${i}` } as Rec;
}

// 凍結陣列與其中的紀錄：若實作修改輸入（push、shift、splice、改欄位），在 ESM 嚴格模式下會直接丟出 TypeError
function frozen(records: Rec[]): Rec[] {
  for (const record of records) Object.freeze(record);
  return Object.freeze(records) as Rec[];
}

test('makeRecord 照實記錄點擊時間不換算日期', () => {
  // AC-9：Given 點擊時間 12 月 15 日 23:50 與 12 月 16 日 00:10、時段都是宵夜，When 以 makeRecord 產生兩筆並以 appendWithCap 依序加入，
  //       Then 兩筆的時間分別是 12 月 15 日 23:50 與 12 月 16 日 00:10（本地時間、含時區位移），不換算成前一天，也不合併
  const first = new Date(2026, 11, 15, 23, 50, 0, 0);
  const second = new Date(2026, 11, 16, 0, 10, 0, 0);
  const firstMs = first.getTime();
  const secondMs = second.getTime();

  const a = makeRecord(first, 'latenight', '牛肉麵');
  const b = makeRecord(second, 'latenight', '牛肉麵');

  // 本地時間的年月日時分秒，含本地時區位移；不是 UTC 換算、不是前一天
  expect(a.time).toMatch(timePattern(first));
  expect(b.time).toMatch(timePattern(second));
  expect(a.time.startsWith('2026-12-15T23:50:00')).toBe(true);
  expect(b.time.startsWith('2026-12-16T00:10:00')).toBe(true);
  // 字串代表的就是輸入的那個時刻
  expect(Date.parse(a.time)).toBe(firstMs);
  expect(Date.parse(b.time)).toBe(secondMs);

  // 每筆只有三個欄位：時間、時段、名稱（不含餐點 id）；時段與名稱照傳入值
  expect(Object.keys(a).sort()).toEqual(['name', 'period', 'time']);
  expect(a.period).toBe('latenight');
  expect(a.name).toBe('牛肉麵');

  // 不修改傳入的 Date
  expect(first.getTime()).toBe(firstMs);
  expect(second.getTime()).toBe(secondMs);

  // 以 appendWithCap 依序加入：兩筆各自保留，不合併
  const merged = appendWithCap(appendWithCap([], a, 10), b, 10);
  expect(merged).toHaveLength(2);
  expect(merged[0].time.startsWith('2026-12-15T23:50:00')).toBe(true);
  expect(merged[1].time.startsWith('2026-12-16T00:10:00')).toBe(true);
  expect(merged[0]).toEqual(a);
  expect(merged[1]).toEqual(b);

  // 秒與毫秒不進位、不換日：23:59:59.999 仍是同一天
  const lastSecond = new Date(2026, 11, 15, 23, 59, 59, 999);
  const edge = makeRecord(lastSecond, 'latenight', '牛肉麵');
  expect(edge.time.startsWith('2026-12-15T23:59:59')).toBe(true);
  expect(Date.parse(edge.time)).toBe(lastSecond.getTime());

  // 名稱照實記錄：不修剪、不改寫、不編碼
  const odd = makeRecord(first, 'lunch', ' A&W 漢堡#1 ');
  expect(odd.name).toBe(' A&W 漢堡#1 ');
  expect(odd.period).toBe('lunch');
});

test('appendWithCap 依陣列順序剔除且不修改輸入', () => {
  // AC-13：Given 10 筆紀錄與一筆新紀錄，When 呼叫 appendWithCap(records, record, 10)，Then 回傳 10 筆、第一筆是原本的第二筆、最後一筆是新紀錄，原陣列不變；
  //        Given 12 筆合法紀錄，When 新增一筆，Then 只保留最後 10 筆
  // 第一筆的時間比其他筆都晚（模擬電腦時鐘曾被調回）：依陣列順序剔除，不依時間排序。
  const ten = [rec(0, '2026-12-30T09:00:00+08:00'), ...Array.from({ length: 9 }, (_unused, i) => rec(i + 1))];
  const tenSnapshot = structuredClone(ten);
  const input = frozen(ten);
  const added = rec(10, '2026-12-02T08:00:00+08:00');

  const result = appendWithCap(input, added, 10);
  expect(result).toHaveLength(10);
  expect(result[0], '第一筆是原本的第二筆').toEqual(tenSnapshot[1]);
  expect(result[9], '最後一筆是新紀錄').toEqual(added);
  expect(result.slice(0, 9), '其餘依序前移').toEqual(tenSnapshot.slice(1));
  expect(result.map((r) => r.name), '時間最晚的第一筆（原陣列最前面）被剔除').not.toContain('餐點0');
  // 不修改輸入：回傳新陣列，原陣列與其中的紀錄都不變
  expect(result).not.toBe(input);
  expect(input).toHaveLength(10);
  expect(input).toEqual(tenSnapshot);

  // 12 筆合法紀錄（手動改過的檔案）：加一筆後只保留最後 10 筆
  const twelve = Array.from({ length: 12 }, (_unused, i) => rec(i));
  const twelveSnapshot = structuredClone(twelve);
  const inputTwelve = frozen(twelve);
  const added12 = rec(99);
  const result12 = appendWithCap(inputTwelve, added12, 10);
  expect(result12).toHaveLength(10);
  expect(result12.slice(0, 9), '原陣列最後 9 筆').toEqual(twelveSnapshot.slice(3));
  expect(result12[9]).toEqual(added12);
  expect(inputTwelve).toEqual(twelveSnapshot);
  expect(result12).not.toBe(inputTwelve);
});

test('appendWithCap 少於或剛好上限時不剔除任何紀錄', () => {
  // 額外：AC-4 後半「紀錄少於 10 筆，成功開啟一次，只新增一筆，不剔除任何紀錄」的純函式面；另驗 max 參數確實被使用、不寫死 10
  const added = rec(50);

  // 空陣列
  const fromEmpty = appendWithCap(frozen([]), added, 10);
  expect(fromEmpty).toEqual([added]);

  // 9 筆 + 1 筆 = 10 筆：全部保留
  const nine = Array.from({ length: 9 }, (_unused, i) => rec(i));
  const nineSnapshot = structuredClone(nine);
  const resultNine = appendWithCap(frozen(nine), added, 10);
  expect(resultNine).toHaveLength(10);
  expect(resultNine.slice(0, 9)).toEqual(nineSnapshot);
  expect(resultNine[9]).toEqual(added);

  // max 參數：上限為 3 時，3 筆再加一筆剔除最前面的一筆；2 筆再加一筆不剔除
  const three = Array.from({ length: 3 }, (_unused, i) => rec(i));
  expect(appendWithCap(frozen(three), added, 3)).toEqual([rec(1), rec(2), added]);
  expect(appendWithCap(frozen(three.slice(0, 2)), added, 3)).toEqual([rec(0), rec(1), added]);
});
