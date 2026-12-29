import { Soup } from 'lucide-react';
import { PERIOD_LABELS } from '../shared/period';
import type { Period } from '../shared/period';

interface MealListPanelProps {
  period: Period;
  count: number;
}

// 右側清單面板（設計稿 01、10）：標題「〇〇的餐點」、副標「N 個・依新增時間排序」。
// 本 Issue 沒有新增功能，只做面板外框與 N 為 0 的空狀態；餐點列由 #12 接上。
export function MealListPanel({ period, count }: MealListPanelProps) {
  return (
    <section className="meal-panel" aria-labelledby="meal-panel-title">
      <div className="meal-panel-header">
        <h2 id="meal-panel-title" className="meal-panel-title">
          {`${PERIOD_LABELS[period]}的餐點`}
        </h2>
        <p className="meal-panel-subtitle">{`${count} 個・依新增時間排序`}</p>
      </div>
      {count === 0 && (
        <div className="meal-panel-empty">
          <Soup aria-hidden="true" size={32} strokeWidth={2} />
          <p className="meal-panel-empty-title">這個時段還沒有餐點</p>
          <p className="meal-panel-empty-hint">按「新增餐點」加入第一個</p>
        </div>
      )}
    </section>
  );
}
