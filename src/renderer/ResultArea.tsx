import { RotateCw } from 'lucide-react';
import type { Ref } from 'react';

export type SpinPhase = 'idle' | 'spinning' | 'done';

interface ResultAreaProps {
  periodLabel: string;
  phase: SpinPhase;
  // 結果的完整名稱；phase 為 'done' 時才有值
  resultName: string | null;
  // 目前時段勾選的餐點是否已達可轉的數量
  canSpin: boolean;
  onSpin: () => void;
  spinButtonRef?: Ref<HTMLButtonElement>;
}

// 結果區（設計稿 01、03a、04、40、41；契約 §7.5）。根元素是左側內容與轉盤按鈕的最近共同祖先。
// 版型（寬版 112／精簡版 104）由外層 .result-slot 的 container query 依結果區本身的寬度切換（< 700 為精簡版）。
// 結果朗讀用另一個專用的 aria-live 元素；可見的結果卡不放在任何 aria-live 元素內。
// 結果卡左側是不同的元素（placeholder → 結果），所以每次出現結果都會重新播放淡入。
export function ResultArea({ periodLabel, phase, resultName, canSpin, onSpin, spinButtonRef }: ResultAreaProps) {
  const hasResult = phase === 'done' && resultName !== null;
  const spinning = phase === 'spinning';

  return (
    <div className="result-slot">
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
        <button
          ref={spinButtonRef}
          type="button"
          className="control control-primary spin-button"
          disabled={spinning || !canSpin}
          onClick={onSpin}
        >
          <RotateCw aria-hidden="true" size={22} strokeWidth={2} />
          {spinning ? '轉動中…' : hasResult ? '再轉一次' : '轉盤！'}
        </button>
      </div>
      <div data-testid="result-announcer" className="visually-hidden" aria-live="polite">
        {hasResult ? `${periodLabel}就吃：${resultName}` : ''}
      </div>
    </div>
  );
}
