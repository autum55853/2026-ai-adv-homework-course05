import { Plus, Soup, Trash2 } from 'lucide-react';
import type { Ref, RefObject } from 'react';
import type { Meal } from '../shared/hunger-api';
import { PERIOD_LABELS, missingMeals } from '../shared/period';
import type { Period } from '../shared/period';

interface MealListPanelProps {
  period: Period;
  // 已經是勾選目前時段的餐點，依建立順序（先建立的在上，契約 §2.2.3）
  meals: readonly Meal[];
  onAdd: () => void;
  // 按下某一列的「刪除」；開確認框的是呼叫端
  onDelete: (meal: Meal) => void;
  // 每一列的「刪除」按鈕登記在這裡（以餐點 id 為鍵、列移除時登出），刪除成功後呼叫端要把焦點移到相鄰列的按鈕（契約 §7.8）
  deleteButtons: RefObject<Map<string, HTMLButtonElement>>;
  addButtonRef?: Ref<HTMLButtonElement>;
  // 轉盤轉動中「新增餐點」與各列「刪除」用原生 disabled 停用（契約 §7.1.2）
  addDisabled?: boolean;
  deleteDisabled?: boolean;
}

// 右側清單面板（設計稿 01、02、10，契約 §7.3）：標題「〇〇的餐點」、副標「N 個・依新增時間排序」、
// 標題右側「新增餐點」按鈕、每列顯示名稱與它所屬全部時段的標籤，右側是「刪除」圖示按鈕（#17）；
// 不足 3 個時另有虛線列與空狀態（#14）。
// 名稱一律以文字節點顯示（React 預設跳脫），不使用 innerHTML 類 API（SEC-A #3、SEC-D #9）；
// 刪除按鈕的 aria-label 也是 React 屬性繫結，不會被當成 HTML。
export function MealListPanel({
  period,
  meals,
  onAdd,
  onDelete,
  deleteButtons,
  addButtonRef,
  addDisabled = false,
  deleteDisabled = false,
}: MealListPanelProps) {
  return (
    <section className="meal-panel" aria-labelledby="meal-panel-title" data-testid="meal-list-panel">
      <div className="meal-panel-header">
        <div>
          <h2 id="meal-panel-title" className="meal-panel-title">
            {`${PERIOD_LABELS[period]}的餐點`}
          </h2>
          <p className="meal-panel-subtitle">{`${meals.length} 個・依新增時間排序`}</p>
        </div>
        <button ref={addButtonRef} type="button" className="control control-primary" disabled={addDisabled} onClick={onAdd}>
          <Plus aria-hidden="true" size={18} strokeWidth={2} />
          新增餐點
        </button>
      </div>
      {meals.length === 0 ? (
        <div className="meal-panel-empty">
          <Soup aria-hidden="true" size={32} strokeWidth={2} />
          <p className="meal-panel-empty-title">這個時段還沒有餐點</p>
          <p className="meal-panel-empty-hint">按「新增餐點」加入第一個</p>
        </div>
      ) : (
        <div className="meal-list-body">
          <ul className="meal-list">
            {meals.map((meal) => (
              <li key={meal.id} className="meal-row">
                <div className="meal-row-main">
                  <span className="meal-name">{meal.name}</span>
                  <span className="meal-tags">
                    {meal.periods.map((mealPeriod) => (
                      <span key={mealPeriod} className="period-tag">
                        {PERIOD_LABELS[mealPeriod]}
                      </span>
                    ))}
                  </span>
                </div>
                <div className="meal-row-actions">
                  <button
                    ref={(element) => {
                      deleteButtons.current.set(meal.id, element as HTMLButtonElement);
                      return () => {
                        deleteButtons.current.delete(meal.id);
                      };
                    }}
                    type="button"
                    className="icon-button icon-button-danger"
                    aria-label={`刪除 ${meal.name}`}
                    disabled={deleteDisabled}
                    onClick={() => onDelete(meal)}
                  >
                    <Trash2 aria-hidden="true" size={20} strokeWidth={2} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {/* 不足 3 個時，在既有餐點之後以虛線列標出還缺的位置（設計稿 12）；它們不是餐點，所以放在 <ul> 之外、不是 listitem（契約 §7.3） */}
          {Array.from({ length: missingMeals(meals.length) }, (_, offset) => (
            <div key={offset} className="meal-row-pending">{`還需要第 ${meals.length + offset + 1} 個餐點`}</div>
          ))}
        </div>
      )}
    </section>
  );
}
