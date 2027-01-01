import { CircleAlert, Trash2, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import type { Meal } from '../shared/hunger-api';
import { MIN_MEALS_PER_PERIOD, PERIOD_LABELS, missingMeals } from '../shared/period';
import type { Period } from '../shared/period';
import { useBodyScrollable } from './use-body-scrollable';
import { useDialogKeys } from './use-dialog-keys';

interface DeleteMealDialogProps {
  meal: Meal;
  // 各時段目前（刪除前）的餐點數，用來算「刪除後還剩幾個」
  counts: Readonly<Record<Period, number>>;
  // 回傳 true 代表刪除成功（呼叫端會關閉確認框）；失敗時確認框保持開啟（失敗畫面屬 #19）
  onConfirm: () => Promise<boolean>;
  // 取消、右上 ✕、Esc 都走這裡
  onCancel: () => void;
}

// 刪除確認（Issue #17，設計稿 22、50，契約 §7.8）：說明它會從整個餐點庫移除、列出所屬全部時段，
// 並逐一說明刪除後各時段是否還夠 3 個。尺寸、內距、遮罩與窄版規則沿用對話框共用樣式（.dialog）。
// 標題中的名稱與時段標籤都是 React 的文字節點，不使用 innerHTML 類 API（SEC-A #3）。
export function DeleteMealDialog({ meal, counts, onConfirm, onCancel }: DeleteMealDialogProps) {
  const [submitting, setSubmitting] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  // 開啟當下取得焦點的元素（那一列的刪除按鈕）；取消關閉後焦點回到它（設計 §4.10）
  const opener = useRef<Element | null>(document.activeElement);
  const titleId = useId();
  const scrollable = useBodyScrollable(bodyRef);

  // 預設焦點在「取消」。刪除成功時那一列已經不在文件中，焦點由呼叫端依契約 §7.8 移到相鄰列，這裡不搶。
  useEffect(() => {
    const target = opener.current;
    (cancelRef.current as HTMLButtonElement).focus();
    return () => {
      if (target instanceof HTMLElement && target.isConnected) target.focus();
    };
  }, []);

  useDialogKeys(dialogRef, onCancel);

  async function confirm() {
    setSubmitting(true);
    const deleted = await onConfirm();
    // 成功時呼叫端會卸載這張確認框，不再更新狀態
    if (!deleted) setSubmitting(false);
  }

  // 它所屬的每個時段，刪除後剩幾個；不足 3 個的排在前面（設計稿 22）。仍可轉的行在有不足時放進同一個錯誤框。
  const after = meal.periods.map((period) => ({ period, left: counts[period] - 1 }));
  const short = after.filter(({ left }) => left < MIN_MEALS_PER_PERIOD);
  const enough = after.filter(({ left }) => left >= MIN_MEALS_PER_PERIOD);

  return (
    <div className="dialog-scrim">
      <div ref={dialogRef} className="dialog dialog-confirm" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="dialog-header">
          <span className="popup-icon">
            <Trash2 aria-hidden="true" size={22} strokeWidth={2} />
          </span>
          <h2 id={titleId} className="dialog-title popup-title">{`刪除「${meal.name}」？`}</h2>
          <button type="button" className="icon-button" aria-label="關閉" onClick={onCancel}>
            <X aria-hidden="true" size={20} strokeWidth={2} />
          </button>
        </div>
        <div ref={bodyRef} className="dialog-body">
          <p className="confirm-text">會從整個餐點庫刪除，以下所有時段都會同時移除它：</p>
          <div className="confirm-tags">
            {meal.periods.map((period) => (
              <span key={period} className="confirm-tag">
                {PERIOD_LABELS[period]}
              </span>
            ))}
          </div>
          <div className={short.length > 0 ? 'confirm-status confirm-status-error' : 'confirm-status'}>
            {short.map(({ period, left }) => (
              <p key={period} className="confirm-line confirm-line-short">
                <CircleAlert aria-hidden="true" size={16} strokeWidth={2} />
                {`刪除後${PERIOD_LABELS[period]}只剩 ${left} 個，還差 ${missingMeals(left)} 個才能轉盤`}
              </p>
            ))}
            {enough.map(({ period, left }) => (
              <p key={period} className="confirm-line">{`${PERIOD_LABELS[period]}會剩 ${left} 個，仍可轉盤。`}</p>
            ))}
          </div>
          <p className="confirm-note">只想讓它離開某個時段？請改用「編輯」取消勾選。</p>
        </div>
        <div className={scrollable ? 'dialog-footer dialog-footer-divided' : 'dialog-footer'}>
          <div className="dialog-actions">
            <button ref={cancelRef} type="button" className="control" onClick={onCancel}>
              取消
            </button>
            <button type="button" className="control control-danger" disabled={submitting} onClick={() => void confirm()}>
              <Trash2 aria-hidden="true" size={18} strokeWidth={2} />
              刪除
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
