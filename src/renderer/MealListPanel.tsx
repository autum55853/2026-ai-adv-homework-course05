import { Pencil, Plus, Soup, Trash2 } from 'lucide-react';
import type { RefObject, Ref } from 'react';
import type { Meal } from '../shared/hunger-api';
import { PERIOD_LABELS, missingMeals } from '../shared/period';
import type { Period } from '../shared/period';

interface MealListPanelProps {
  period: Period;
  // 已經是勾選目前時段的餐點，依建立順序（先建立的在上，契約 §2.2.3）
  meals: readonly Meal[];
  onAdd: () => void;
  // 按某一列的「編輯」圖示按鈕
  onEdit: (meal: Meal) => void;
  // 按下某一列的「刪除」；開確認框的是呼叫端
  onDelete: (meal: Meal) => void;
  addButtonRef?: Ref<HTMLButtonElement>;
  // 各列「編輯」按鈕（餐點 id → 按鈕），編輯儲存後那一列離開清單時，呼叫端用它找相鄰列的按鈕放焦點
  editButtonsRef?: RefObject<Map<string, HTMLButtonElement>>;
  // 每一列的「刪除」按鈕登記在這裡（以餐點 id 為鍵、列移除時登出），刪除成功後呼叫端要把焦點移到相鄰列的按鈕（契約 §7.8）
  deleteButtons: RefObject<Map<string, HTMLButtonElement>>;
  // 轉盤轉動中「新增餐點」用原生 disabled 停用（契約 §7.1.2）
  addDisabled?: boolean;
  // 轉盤轉動中各列「編輯」「刪除」同樣用原生 disabled 停用
  editDisabled?: boolean;
  deleteDisabled?: boolean;
}

// 把按鈕登記到 id → 按鈕的對照表；元件卸載或重繪時 React 以 null 呼叫，就從表中移除
function registerButton(registry: RefObject<Map<string, HTMLButtonElement>> | undefined, id: string, button: HTMLButtonElement | null) {
  if (registry === undefined) return;
  if (button === null) registry.current.delete(id);
  else registry.current.set(id, button);
}

// 右側清單面板（設計稿 01、02、10，契約 §7.3）：標題「〇〇的餐點」、副標「N 個・依新增時間排序」、
// 標題右側「新增餐點」按鈕、每列顯示名稱與它所屬全部時段的標籤，右側依序是「編輯」（#16）與「刪除」（#17）圖示按鈕；
// 不足 3 個時另有虛線列與空狀態（#14）。
// 名稱一律以文字節點顯示（React 預設跳脫），不使用 innerHTML 類 API（SEC-A #3、SEC-D #9）；
// 編輯、刪除按鈕的 aria-label 也是 React 屬性繫結，不會被當成 HTML。
export function MealListPanel({
  period,
  meals,
  onAdd,
  onEdit,
  onDelete,
  addButtonRef,
  editButtonsRef,
  deleteButtons,
  addDisabled = false,
  editDisabled = false,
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
                <div className="meal-row-text">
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
                    ref={(button) => registerButton(editButtonsRef, meal.id, button)}
                    type="button"
                    className="icon-button"
                    aria-label={`編輯 ${meal.name}`}
                    disabled={editDisabled}
                    onClick={() => onEdit(meal)}
                  >
                    <Pencil aria-hidden="true" size={20} strokeWidth={2} />
                  </button>
                  <button
                    ref={(button) => registerButton(deleteButtons, meal.id, button)}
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
