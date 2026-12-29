import { CircleHelp, UtensilsCrossed } from 'lucide-react';
import { useState } from 'react';
import { MealListPanel } from './MealListPanel';
import { PeriodTabs } from './PeriodTabs';
import { periodAt } from '../shared/period';
import type { Period } from '../shared/period';

// 餐點資料由 #12 接上之前，每個時段都是 0 個餐點。
const NO_MEALS: Readonly<Record<Period, number>> = { breakfast: 0, lunch: 0, dinner: 0, latenight: 0 };

export function App() {
  // 只在開啟 App（主畫面第一次顯示）時依電腦時間預選一次；之後不自動切換（PRD F1、US-01 AC5）。
  const [selected, setSelected] = useState<Period>(() => periodAt(new Date()));

  return (
    <>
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
        <PeriodTabs selected={selected} counts={NO_MEALS} onSelect={setSelected} />
        {/* 點擊行為屬 #21，本 Issue 只放出按鈕（可聚焦、暫時沒有動作） */}
        <button type="button" className="control guide-button">
          <CircleHelp aria-hidden="true" size={20} strokeWidth={2} />
          操作引導
        </button>
      </header>
      <main className="app-main">
        <MealListPanel period={selected} count={NO_MEALS[selected]} />
      </main>
    </>
  );
}
