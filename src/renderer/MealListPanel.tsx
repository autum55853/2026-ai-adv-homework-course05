import { ChevronsDown, Pencil, Plus, Soup, Trash2 } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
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
  // 這次轉盤結果的餐點 id（null＝沒有結果）：該列高亮並標「本次結果」，不在可視範圍時清單自動捲到它（設計稿 04、05）
  resultId?: string | null;
  // 撞名「帶我去看」要高亮的餐點 id（#18，契約 §7.3）：那一列 aria-current="true"、名稱後加「你剛才輸入的」，清單捲到那一列；沒有時為 null
  highlightedId?: string | null;
}

// 內捲容器可視範圍下方尚未顯示的列數（契約 §7.3）：底緣超出可視範圍底緣的列，含只露出一部分的列。
// 放得下、或已捲到底（scrollTop + clientHeight ≥ scrollHeight − 1）時是 0。
function rowsBelow(body: HTMLElement | null): number {
  if (body === null || body.scrollTop + body.clientHeight >= body.scrollHeight - 1) return 0;
  const viewBottom = body.getBoundingClientRect().top + body.clientHeight;
  return Array.from(body.querySelectorAll('li')).filter((row) => row.getBoundingClientRect().bottom > viewBottom + 0.5).length;
}

// 每次繪製後與視窗大小改變時重新量（版面可能因提示出現而縮小，所以不能只量一次）；清單捲動時由回傳的 measure 更新。
// 數值沒變時 setState 不會造成多餘的繪製。
function useRowsBelow(bodyRef: RefObject<HTMLDivElement | null>) {
  const [below, setBelow] = useState(0);
  const measure = () => setBelow(rowsBelow(bodyRef.current));
  useLayoutEffect(() => {
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  });
  return { below, measure };
}

// 結果列不在可視範圍（沒有完整可見）時，把清單捲到它在可視範圍的正中央（捲到底或頂時就捲到最接近的位置）
function revealRow(body: HTMLElement, row: HTMLElement) {
  const viewTop = body.getBoundingClientRect().top;
  const rect = row.getBoundingClientRect();
  if (rect.top >= viewTop - 1 && rect.bottom <= viewTop + body.clientHeight + 1) return;
  body.scrollTop += rect.top - viewTop - (body.clientHeight - rect.height) / 2;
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
// 轉盤結果那一列高亮並標「本次結果」（#15）；撞名「帶我去看」的那一列高亮並標「你剛才輸入的」（#18）；
// 清單放不下時在面板內捲動，底部提示「還有 N 個，向下捲動」。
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
  resultId = null,
  highlightedId = null,
}: MealListPanelProps) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const { below, measure } = useRowsBelow(bodyRef);

  // 出現新結果（resultId 變成某個餐點）時，把它的列捲進可視範圍。每次轉盤都會先回到 null 再出現，同一個結果重轉也會再捲
  useEffect(() => {
    if (resultId === null) return;
    const body = bodyRef.current as HTMLElement;
    revealRow(body, body.querySelector('li.meal-row-result') as HTMLElement);
  }, [resultId]);

  // 撞名高亮列（只有一列）的元素：高亮出現時把清單捲到它。用最小捲動量，列完整進入可視範圍就好
  const highlightRef = useRef<HTMLLIElement>(null);
  useEffect(() => {
    highlightRef.current?.scrollIntoView({ block: 'nearest' });
  }, [highlightedId]);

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
        <>
          <div ref={bodyRef} className="meal-list-body" data-testid="meal-list-scroll" onScroll={measure}>
            <ul className="meal-list">
              {meals.map((meal) => {
                const isResult = meal.id === resultId;
                const highlighted = meal.id === highlightedId;
                return (
                  <li
                    key={meal.id}
                    ref={highlighted ? highlightRef : undefined}
                    className={['meal-row', isResult && 'meal-row-result', highlighted && 'meal-row-highlight'].filter(Boolean).join(' ')}
                    aria-current={isResult || highlighted ? 'true' : undefined}
                  >
                    <div className="meal-row-text">
                      <div className="meal-name-line">
                        <span className="meal-name">{meal.name}</span>
                        {isResult && <span className="result-badge">本次結果</span>}
                        {highlighted && <span className="meal-badge">你剛才輸入的</span>}
                      </div>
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
                );
              })}
            </ul>
            {/* 不足 3 個時，在既有餐點之後以虛線列標出還缺的位置（設計稿 12）；它們不是餐點，所以放在 <ul> 之外、不是 listitem（契約 §7.3） */}
            {Array.from({ length: missingMeals(meals.length) }, (_, offset) => (
              <div key={offset} className="meal-row-pending">{`還需要第 ${meals.length + offset + 1} 個餐點`}</div>
            ))}
          </div>
          {/* 清單放不下且下方還有列時的提示（設計稿 05）：在內捲容器之外、面板底部；捲到底或放得下時不顯示（契約 §7.3） */}
          {below > 0 && (
            <div className="meal-list-more">
              <ChevronsDown aria-hidden="true" size={14} strokeWidth={2} />
              <span>{`還有 ${below} 個，向下捲動`}</span>
            </div>
          )}
        </>
      )}
    </section>
  );
}
