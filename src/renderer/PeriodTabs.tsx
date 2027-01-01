import { CircleAlert } from 'lucide-react';
import type { KeyboardEvent, Ref } from 'react';
import { MIN_MEALS_PER_PERIOD, PERIOD_LABELS, PERIODS } from '../shared/period';
import type { Period } from '../shared/period';

interface PeriodTabsProps {
  selected: Period;
  counts: Readonly<Record<Period, number>>;
  onSelect: (period: Period) => void;
  // 轉盤轉動中四個分頁都用原生 disabled 停用（契約 §7.1.2）
  disabled?: boolean;
  // 指到目前選中的分頁：彈窗關閉後焦點在沒有觸發元素時回到它（契約 §7.6）
  selectedTabRef?: Ref<HTMLButtonElement>;
}

// 計數徽章：帶 data-testid 的元素本身就是徽章（契約 §7.2）。數量不足時套錯誤樣式並放一個 SVG 圖示，
// 錯誤不可只靠顏色表意；元素的文字只有數字（圖示是 aria-hidden 的 SVG，內部沒有文字）。
function CountBadge({ count }: { count: number }) {
  const insufficient = count < MIN_MEALS_PER_PERIOD;
  return (
    <span data-testid="period-badge" className={insufficient ? 'badge badge-error' : 'badge'}>
      {insufficient && <CircleAlert aria-hidden="true" size={14} strokeWidth={2} />}
      {count}
    </span>
  );
}

// 時段分頁（契約 §7.2）：roving tabindex；←／→ 只移動焦點並在兩端循環（U-02），Enter／Space 由 button 的 click 選取。
export function PeriodTabs({ selected, counts, onSelect, disabled = false, selectedTabRef }: PeriodTabsProps) {
  function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
    const current = tabs.findIndex((tab) => tab === event.target);
    tabs[(current + step + tabs.length) % tabs.length].focus();
  }

  return (
    <div className="period-tabs" role="tablist" aria-label="時段" onKeyDown={moveFocus}>
      {PERIODS.map((period) => (
        <button
          key={period}
          ref={period === selected ? selectedTabRef : undefined}
          type="button"
          role="tab"
          className="control period-tab"
          aria-selected={period === selected}
          tabIndex={period === selected ? 0 : -1}
          disabled={disabled}
          onClick={() => onSelect(period)}
        >
          {PERIOD_LABELS[period]}
          <CountBadge count={counts[period]} />
        </button>
      ))}
    </div>
  );
}
