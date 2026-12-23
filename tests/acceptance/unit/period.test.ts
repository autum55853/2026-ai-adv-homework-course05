// QA 驗收測試：Issue #11 AC-2（時段預選的分鐘邊界；時間以電腦本地時、分判斷）
// 依據：Issue #11「規則或規格」（時段時間範圍、驗收測試介面）、「錯誤與邊界情境」、「驗收條件」AC-2。
// 介面：`src/shared/period.ts` 匯出 `periodAt(date: Date): 'breakfast' | 'lunch' | 'dinner' | 'latenight'`。
//
// 日期一律以 `new Date(年, 月, 日, 時, 分, 秒, 毫秒)` 建立（本地時間），所以不受執行測試的電腦時區影響。
import { expect, test } from 'vitest';
import { periodAt } from '../../../src/shared/period';

type Period = 'breakfast' | 'lunch' | 'dinner' | 'latenight';

// 與實作無關的判斷依據：直接照 Issue 的時間表（以「當天第幾分鐘」表示，半開區間）。
//   早餐 05:00–10:29 → [300, 630)  /  午餐 10:30–14:59 → [630, 900)
//   晚餐 15:00–20:59 → [900, 1260)  /  宵夜 21:00–04:59 → [1260, 1440) 與 [0, 300)
function expectedPeriod(minuteOfDay: number): Period {
  if (minuteOfDay >= 300 && minuteOfDay < 630) return 'breakfast';
  if (minuteOfDay >= 630 && minuteOfDay < 900) return 'lunch';
  if (minuteOfDay >= 900 && minuteOfDay < 1260) return 'dinner';
  return 'latenight';
}

test('periodAt 依分鐘邊界回傳正確時段', () => {
  const at = (hour: number, minute: number, second = 0, ms = 0, day = 23) =>
    new Date(2026, 11, day, hour, minute, second, ms);

  // --- AC-2 列出的八個時間點，加上 00:00（Issue：「另含 00:00 → 宵夜」） ---
  expect(periodAt(at(5, 0))).toBe('breakfast');
  expect(periodAt(at(10, 29))).toBe('breakfast');
  expect(periodAt(at(10, 30))).toBe('lunch');
  expect(periodAt(at(14, 59))).toBe('lunch');
  expect(periodAt(at(15, 0))).toBe('dinner');
  expect(periodAt(at(20, 59))).toBe('dinner');
  expect(periodAt(at(21, 0))).toBe('latenight');
  expect(periodAt(at(4, 59))).toBe('latenight');
  expect(periodAt(at(0, 0))).toBe('latenight');

  // --- 錯誤與邊界情境：跨午夜 ---
  expect(periodAt(at(23, 59))).toBe('latenight');
  expect(periodAt(at(0, 1))).toBe('latenight');
  expect(periodAt(at(4, 0))).toBe('latenight');

  // --- 以「分鐘」判斷：同一分鐘內的秒與毫秒不影響結果 ---
  expect(periodAt(at(10, 29, 59, 999))).toBe('breakfast');
  expect(periodAt(at(10, 30, 0, 0))).toBe('lunch');
  expect(periodAt(at(14, 59, 59, 999))).toBe('lunch');
  expect(periodAt(at(15, 0, 0, 0))).toBe('dinner');
  expect(periodAt(at(20, 59, 59, 999))).toBe('dinner');
  expect(periodAt(at(21, 0, 0, 0))).toBe('latenight');
  expect(periodAt(at(4, 59, 59, 999))).toBe('latenight');
  expect(periodAt(at(5, 0, 0, 0))).toBe('breakfast');

  // --- 只看時、分：不同日期（含跨月、跨年、閏日）結果相同 ---
  for (const day of [1, 15, 31]) {
    expect(periodAt(at(10, 29, 0, 0, day))).toBe('breakfast');
    expect(periodAt(at(10, 30, 0, 0, day))).toBe('lunch');
  }
  expect(periodAt(new Date(2027, 0, 1, 0, 0))).toBe('latenight');
  expect(periodAt(new Date(2028, 1, 29, 15, 0))).toBe('dinner');

  // --- 四段接續沒有空檔：一整天 1440 個分鐘，每一分鐘都對得上，而且只會是四個值之一 ---
  const allowed: Period[] = ['breakfast', 'lunch', 'dinner', 'latenight'];
  const counts: Record<Period, number> = { breakfast: 0, lunch: 0, dinner: 0, latenight: 0 };
  for (let minuteOfDay = 0; minuteOfDay < 1440; minuteOfDay += 1) {
    const result = periodAt(at(Math.floor(minuteOfDay / 60), minuteOfDay % 60));
    expect(allowed).toContain(result);
    expect(result, `第 ${minuteOfDay} 分鐘（${Math.floor(minuteOfDay / 60)}:${String(minuteOfDay % 60).padStart(2, '0')}）`).toBe(
      expectedPeriod(minuteOfDay),
    );
    counts[result] += 1;
  }
  // 各段分鐘數：早餐 330、午餐 270、晚餐 360、宵夜 480（21:00–23:59 共 180，加 00:00–04:59 共 300）
  expect(counts).toEqual({ breakfast: 330, lunch: 270, dinner: 360, latenight: 480 });
});
