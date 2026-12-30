import { CircleHelp, UtensilsCrossed } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AddMealDialog } from './AddMealDialog';
import { MealListPanel } from './MealListPanel';
import { PeriodTabs } from './PeriodTabs';
import type { Meal } from '../shared/hunger-api';
import { PERIODS, periodAt } from '../shared/period';
import type { Period } from '../shared/period';

// 餐點庫的載入狀態：載入完成前不顯示主畫面，避免徽章先閃出 0 個再跳成真實數量。
type Library = { status: 'loading' } | { status: 'ready'; meals: Meal[] } | { status: 'unreadable' };

function countByPeriod(meals: readonly Meal[]): Record<Period, number> {
  return Object.fromEntries(PERIODS.map((period) => [period, meals.filter((meal) => meal.periods.includes(period)).length])) as Record<
    Period,
    number
  >;
}

export function App() {
  // 只在開啟 App（主畫面第一次顯示）時依電腦時間預選一次；之後不自動切換（PRD F1、US-01 AC5）。
  const [selected, setSelected] = useState<Period>(() => periodAt(new Date()));
  const [library, setLibrary] = useState<Library>({ status: 'loading' });
  const [adding, setAdding] = useState(false);
  // 表單開啟當下「目前正在看的時段」（PRD Q17）；表單開著時背景是 inert，不會被切換
  const closeDialog = useCallback(() => setAdding(false), []);

  useEffect(() => {
    let active = true;
    void window.hunger.getInitialState().then((result) => {
      if (!active) return;
      // 讀不到（含主程序判定的讀取失敗狀態）一律不當成空餐點庫；錯誤畫面屬 #25
      setLibrary(result.ok && result.meals.status === 'ok' ? { status: 'ready', meals: result.meals.meals } : { status: 'unreadable' });
    });
    return () => {
      active = false;
    };
  }, []);

  if (library.status === 'loading') return null;

  if (library.status === 'unreadable') {
    // 完整的錯誤畫面、重試與重新開始屬 #25；這裡只保證「不以可寫入的空餐點庫運作」。
    return (
      <main className="load-error">
        <h2 className="load-error-title">讀不到你的餐點資料</h2>
        <p className="load-error-text">Hunger 沒有清除任何資料。</p>
      </main>
    );
  }

  const { meals } = library;
  const inPeriod = meals.filter((meal) => meal.periods.includes(selected));

  async function addMeal(name: string, periods: Period[]): Promise<boolean> {
    const result = await window.hunger.addMeal(name, periods);
    // 記憶體中的餐點庫只在 main 回報寫入成功後才更新（SEC-C #3）；失敗的畫面處理屬 #19
    if (!result.ok) return false;
    setLibrary({ status: 'ready', meals: [...meals, result.meal] });
    setAdding(false);
    return true;
  }

  return (
    <>
      <div className="app-shell" inert={adding}>
        <header className="app-header">
          <div className="brand">
            <span className="brand-logo">
              <UtensilsCrossed aria-hidden="true" size={24} strokeWidth={2} />
            </span>
            <div className="brand-text">
              <h1 className="brand-name">Hunger</h1>
              <p className="brand-subtitle">現在吃什麼</p>
            </div>
          </div>
          <PeriodTabs selected={selected} counts={countByPeriod(meals)} onSelect={setSelected} />
          {/* 點擊行為屬 #21，本 Issue 只放出按鈕（可聚焦、暫時沒有動作） */}
          <button type="button" className="control guide-button">
            <CircleHelp aria-hidden="true" size={20} strokeWidth={2} />
            操作引導
          </button>
        </header>
        <main className="app-main">
          <MealListPanel period={selected} meals={inPeriod} onAdd={() => setAdding(true)} />
        </main>
      </div>
      {adding && <AddMealDialog initialPeriod={selected} meals={meals} onSubmit={addMeal} onClose={closeDialog} />}
    </>
  );
}
