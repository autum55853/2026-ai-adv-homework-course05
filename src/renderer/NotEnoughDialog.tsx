import { CircleAlert, Plus, X } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import type { RefObject } from 'react';
import { MIN_MEALS_PER_PERIOD, missingMeals } from '../shared/period';
import { useDialogKeys } from './use-dialog-keys';

interface NotEnoughDialogProps {
  periodLabel: string;
  // 這個時段目前勾選的餐點數（小於 3）
  count: number;
  // 「稍後再說」、右上 ✕、Esc 都走這裡
  onLater: () => void;
  // 「新增〇〇餐點」：呼叫端關掉彈窗並開啟新增表單、預勾這個時段（US-06 AC3）
  onAdd: () => void;
  // 開啟時沒有任何元素取得焦點（開啟 App 時自動跳出）：關閉後焦點回到它，也就是選中的分頁（設計 §4.10、契約 §7.6）
  fallbackFocusRef: RefObject<HTMLElement | null>;
}

// 不足 3 個的彈跳視窗（設計稿 11、46；Issue #14「彈窗內容」）。尺寸、內距、遮罩與窄版規則沿用對話框共用樣式（.dialog）。
// 何時跳出由呼叫端決定（use-not-enough-popup.ts）。結果保留時的文案屬 #20。
export function NotEnoughDialog({ periodLabel, count, onLater, onAdd, fallbackFocusRef }: NotEnoughDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const primaryRef = useRef<HTMLButtonElement>(null);
  // 開啟當下取得焦點的元素（使用者點的分頁）；關閉後焦點回到它
  const opener = useRef(document.activeElement as HTMLElement);
  const titleId = useId();

  // 開啟時焦點在主要按鈕；關閉（稍後再說、✕、Esc）後焦點回到觸發的元素，它已經不在（或根本沒有）時回到選中的分頁。
  // 按「新增〇〇餐點」時這裡也會跑，但表單隨後會接手焦點，最後仍落在表單上。
  useEffect(() => {
    const target = opener.current;
    // 選中的分頁在彈窗開著時不會變（背景 inert），所以開啟當下記下來就是關閉時要回去的那一個
    const fallback = fallbackFocusRef.current as HTMLElement;
    (primaryRef.current as HTMLButtonElement).focus();
    return () => {
      // 整個畫面一起卸載時兩者都已脫離文件，focus() 不會有任何作用
      (target !== document.body && target.isConnected ? target : fallback).focus();
    };
  }, [fallbackFocusRef]);

  useDialogKeys(dialogRef, onLater);

  return (
    <div className="dialog-scrim">
      <div ref={dialogRef} className="dialog dialog-popup" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="dialog-header">
          <span className="popup-icon">
            <CircleAlert aria-hidden="true" size={24} strokeWidth={2} />
          </span>
          <h2 id={titleId} className="dialog-title popup-title">{`${periodLabel}還不能轉盤`}</h2>
          <button type="button" className="icon-button" aria-label="關閉" onClick={onLater}>
            <X aria-hidden="true" size={20} strokeWidth={2} />
          </button>
        </div>
        <div className="dialog-body">
          <p className="popup-text">{`每個時段至少需要 ${MIN_MEALS_PER_PERIOD} 個餐點才能轉盤。${periodLabel}目前有 ${count} 個餐點。`}</p>
          <div className="shortfall-box">
            <p className="shortfall-need">{`還差 ${missingMeals(count)} 個`}</p>
            <p className="shortfall-hint">{`新增的餐點會預先勾選「${periodLabel}」`}</p>
          </div>
        </div>
        <div className="dialog-footer">
          <div className="dialog-actions">
            <button type="button" className="control" onClick={onLater}>
              稍後再說
            </button>
            <button ref={primaryRef} type="button" className="control control-primary" onClick={onAdd}>
              <Plus aria-hidden="true" size={18} strokeWidth={2} />
              {`新增${periodLabel}餐點`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
