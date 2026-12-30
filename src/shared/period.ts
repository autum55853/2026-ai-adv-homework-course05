// 時段固定四個，順序與顯示名稱不可自訂（PRD Q1、契約 §3.2）。
export type Period = 'breakfast' | 'lunch' | 'dinner' | 'latenight';

export const PERIODS: readonly Period[] = ['breakfast', 'lunch', 'dinner', 'latenight'];

export const PERIOD_LABELS: Readonly<Record<Period, string>> = {
  breakfast: '早餐',
  lunch: '午餐',
  dinner: '晚餐',
  latenight: '宵夜',
};

// 每個時段至少要有幾個餐點才能轉盤；低於這個數字，徽章與提示改用錯誤樣式（PRD、設計稿 §4.1）。
export const MIN_MEALS_PER_PERIOD = 3;

// 還差幾個才能轉盤（PRD F6、US-06 AC2）；0 代表已經足夠。
export function missingMeals(count: number): number {
  return Math.max(0, MIN_MEALS_PER_PERIOD - count);
}

// 各時段的起點（當天第幾分鐘，半開區間）：早餐 05:00、午餐 10:30、晚餐 15:00、宵夜 21:00。
// 宵夜接到隔天 04:59，所以 00:00–04:59 也是宵夜；四段接續沒有空檔。
const BREAKFAST_START = 5 * 60;
const LUNCH_START = 10 * 60 + 30;
const DINNER_START = 15 * 60;
const LATENIGHT_START = 21 * 60;

// 依電腦本地時間的時、分判斷（秒與毫秒不影響結果）。
export function periodAt(date: Date): Period {
  const minuteOfDay = date.getHours() * 60 + date.getMinutes();
  if (minuteOfDay >= LATENIGHT_START || minuteOfDay < BREAKFAST_START) return 'latenight';
  if (minuteOfDay >= DINNER_START) return 'dinner';
  if (minuteOfDay >= LUNCH_START) return 'lunch';
  return 'breakfast';
}
