import { CircleAlert, Info, Plus, RotateCw } from 'lucide-react';
import { useId } from 'react';
import type { Ref } from 'react';

export type SpinPhase = 'idle' | 'spinning' | 'done';

interface ResultAreaProps {
  periodLabel: string;
  phase: SpinPhase;
  // 結果的完整名稱；phase 為 'done' 時才有值
  resultName: string | null;
  // 目前時段還差幾個餐點才能轉盤；0 代表已經足夠，大於 0 時結果區改成不足 3 個的提示卡
  missing: number;
  onSpin: () => void;
  // 提示卡上「新增〇〇餐點」：直接開新增表單並預勾這個時段（US-06 AC3）
  onAdd: () => void;
  spinButtonRef?: Ref<HTMLButtonElement>;
  addButtonRef?: Ref<HTMLButtonElement>;
}

// 結果區（設計稿 01、03a、04、12、40、41、44；契約 §7.5）。根元素是左側內容與轉盤按鈕的最近共同祖先。
// 版型（寬版 112／精簡版 104，不足 3 個時 112／120）由外層 .result-slot 的 container query 依結果區本身的寬度切換（< 700 為精簡版）。
// 結果朗讀用另一個專用的 aria-live 元素；可見的結果卡不放在任何 aria-live 元素內。
// 結果卡左側是不同的元素（placeholder → 結果），所以每次出現結果都會重新播放淡入。
export function ResultArea({ periodLabel, phase, resultName, missing, onSpin, onAdd, spinButtonRef, addButtonRef }: ResultAreaProps) {
  const reasonId = useId();
  const hasResult = phase === 'done' && resultName !== null;
  const spinning = phase === 'spinning';

  // 不足 3 個（設計稿 12、44）：實線白卡——左側警示與「還差 N 個」、「新增〇〇餐點」、分隔線、右側停用的「轉盤！」，
  // 按鈕正下方 4px 是原因「還差 N 個才能轉」，停用按鈕以 aria-describedby 指向它。結果保留但不足屬 #20。
  const notEnough = (
    <div data-testid="result-area" className="result-area result-area-not-enough">
      <div className="not-enough-main">
        <CircleAlert className="not-enough-icon" aria-hidden="true" size={28} strokeWidth={2} />
        <div className="not-enough-text">
          <p className="not-enough-title">至少需要 3 個餐點才能轉盤</p>
          <p className="not-enough-need">{`還差 ${missing} 個`}</p>
        </div>
      </div>
      <button ref={addButtonRef} type="button" className="control control-primary not-enough-add" onClick={onAdd}>
        <Plus aria-hidden="true" size={18} strokeWidth={2} />
        {`新增${periodLabel}餐點`}
      </button>
      <div className="result-divider" />
      <div className="spin-column">
        <button ref={spinButtonRef} type="button" className="control control-primary spin-button" disabled aria-describedby={reasonId}>
          <RotateCw aria-hidden="true" size={22} strokeWidth={2} />
          轉盤！
        </button>
        <p id={reasonId} className="spin-reason">
          <Info aria-hidden="true" size={14} strokeWidth={2} />
          {`還差 ${missing} 個才能轉`}
        </p>
      </div>
    </div>
  );

  const normal = (
    <div data-testid="result-area" className={hasResult ? 'result-area result-area-card' : 'result-area result-area-placeholder'}>
      {hasResult ? (
        <>
          <div className="result-main result-fade-in">
            <p className="result-caption">{`${periodLabel}就吃`}</p>
            <p className="result-name">{resultName}</p>
          </div>
          <div className="result-divider result-fade-in" />
        </>
      ) : spinning ? (
        <div className="result-main">
          <p className="result-placeholder-title result-placeholder-title-strong">轉動中…</p>
          <p className="result-placeholder-hint result-placeholder-hint-small">轉盤停下後，才能切換時段或修改餐點</p>
        </div>
      ) : (
        <div className="result-main">
          <p className="result-placeholder-title">還沒有結果</p>
          <p className="result-placeholder-hint">按右邊的「轉盤！」讓 Hunger 幫你選一個</p>
        </div>
      )}
      <button ref={spinButtonRef} type="button" className="control control-primary spin-button" disabled={spinning} onClick={onSpin}>
        <RotateCw aria-hidden="true" size={22} strokeWidth={2} />
        {spinning ? '轉動中…' : hasResult ? '再轉一次' : '轉盤！'}
      </button>
    </div>
  );

  return (
    <div className="result-slot">
      {missing > 0 ? notEnough : normal}
      <div data-testid="result-announcer" className="visually-hidden" aria-live="polite">
        {hasResult ? `${periodLabel}就吃：${resultName}` : ''}
      </div>
    </div>
  );
}
