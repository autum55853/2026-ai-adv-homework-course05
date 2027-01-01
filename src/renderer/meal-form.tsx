import { CircleAlert, Info, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode, RefObject } from 'react';
import { MAX_NAME_CHARS } from '../shared/meal-name';
import { PERIODS, PERIOD_LABELS } from '../shared/period';
import type { Period } from '../shared/period';
import { useDialogKeys } from './use-dialog-keys';

// 新增、編輯餐點共用的表單骨架與欄位（Issue #12「表單呈現」、#16 編輯表單，契約 §7.1.3、§7.7）。
// 狀態與規則（哪些情況停用、顯示哪個原因）由各自的對話框決定，這裡只負責版型與無障礙屬性。

export const NO_PERIOD_REASON = '至少勾選一個時段';

// 依契約 §3.2 的固定順序整理勾選的時段
export function orderedPeriods(selected: readonly Period[]): Period[] {
  return PERIODS.filter((period) => selected.includes(period));
}

interface MealFormDialogProps {
  title: string;
  // 開啟時取得焦點的名稱欄
  nameRef: RefObject<HTMLInputElement | null>;
  // 取消、✕、Esc
  onClose: () => void;
  onSubmit: () => void;
  // 按鈕旁的停用原因（設計 §4.6、§8.9）；沒有原因時為 null
  reason: string | null;
  submitLabel: string;
  submitIcon: LucideIcon;
  submitDisabled: boolean;
  children: ReactNode;
}

export function MealFormDialog({
  title,
  nameRef,
  onClose,
  onSubmit,
  reason,
  submitLabel,
  submitIcon: SubmitIcon,
  submitDisabled,
  children,
}: MealFormDialogProps) {
  const [scrollable, setScrollable] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  // 開啟當下取得焦點的元素（觸發按鈕）；關閉後焦點回到它（設計 §4.10）
  const opener = useRef<Element | null>(document.activeElement);
  const titleId = useId();
  const reasonId = useId();

  // 開啟時焦點在名稱欄；關閉（取消、✕、Esc、儲存成功）後焦點回到觸發的按鈕。
  // 觸發的按鈕已經不在（例如編輯儲存後那一列離開目前時段）時不處理，由呼叫端決定焦點。
  useEffect(() => {
    const target = opener.current;
    nameRef.current?.focus();
    return () => {
      if (target instanceof HTMLElement && target.isConnected) target.focus();
    };
  }, [nameRef]);

  // Esc 等同取消；對話框開啟期間焦點限制在框內（共用行為見 use-dialog-keys.ts）
  useDialogKeys(dialogRef, onClose);

  // 中間內容可捲動時，底部按鈕列上方加 1px 分隔線（設計 §8.3「對話框」）。內容或視窗大小改變時重新量。
  useLayoutEffect(() => {
    function measure() {
      const body = bodyRef.current;
      setScrollable(body !== null && body.scrollHeight > body.clientHeight);
    }
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    onSubmit();
  }

  return (
    <div className="dialog-scrim">
      <div ref={dialogRef} className="dialog" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="dialog-header">
          <h2 id={titleId} className="dialog-title">
            {title}
          </h2>
          <button type="button" className="icon-button" aria-label="關閉" onClick={onClose}>
            <X aria-hidden="true" size={20} strokeWidth={2} />
          </button>
        </div>
        <form className="dialog-form" noValidate onSubmit={submit}>
          <div ref={bodyRef} className="dialog-body">
            {children}
          </div>

          <div className={scrollable ? 'dialog-footer dialog-footer-divided' : 'dialog-footer'}>
            <div className="dialog-reason-slot">
              {reason !== null && (
                <p id={reasonId} className="dialog-reason">
                  <Info aria-hidden="true" size={14} strokeWidth={2} />
                  {reason}
                </p>
              )}
            </div>
            <div className="dialog-actions">
              <button type="button" className="control" onClick={onClose}>
                取消
              </button>
              <button
                type="submit"
                className="control control-primary"
                disabled={submitDisabled}
                aria-describedby={reason === null ? undefined : reasonId}
              >
                <SubmitIcon aria-hidden="true" size={18} strokeWidth={2} />
                {submitLabel}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

const DEFAULT_NAME_HELP = '最多 8 個字（含空格與符號；組合的表情符號算 1 個字）';

interface MealNameFieldProps {
  inputRef: RefObject<HTMLInputElement | null>;
  value: string;
  onChange: (value: string) => void;
  charCount: number;
  // 字數「n／8」是否顯示成紅字（只有超過 8 個字時）
  charCountError: boolean;
  // 欄位錯誤文字；有值時欄位設 aria-invalid（契約 §7.1.4）。名稱空白不是欄位錯誤，呼叫端傳 null（契約 §7.7）。
  error: string | null;
  // 沒有錯誤時名稱欄下方的說明；不給就是字數規則（撞名流程改成「把名稱改成不重複，就會回到「新增餐點」」）
  helpText?: string;
}

export function MealNameField({ inputRef, value, onChange, charCount, charCountError, error, helpText = DEFAULT_NAME_HELP }: MealNameFieldProps) {
  const nameId = useId();
  const descriptionId = useId();
  return (
    <div className="field">
      <label htmlFor={nameId} className="field-label">
        餐點名稱
        <span aria-hidden="true" className="required-mark">
          {' *'}
        </span>
      </label>
      <input
        ref={inputRef}
        id={nameId}
        className="text-input"
        type="text"
        value={value}
        placeholder="例如：牛肉麵"
        autoComplete="off"
        aria-required="true"
        aria-invalid={error === null ? undefined : 'true'}
        aria-describedby={descriptionId}
        onChange={(event) => onChange(event.target.value)}
      />
      <div className="field-meta">
        <div id={descriptionId} className="field-description">
          {error === null ? (
            <p className="field-help">{helpText}</p>
          ) : (
            <p role="alert" className="field-error">
              <CircleAlert aria-hidden="true" size={14} strokeWidth={2} />
              {error}
            </p>
          )}
        </div>
        <span className={charCountError ? 'char-count char-count-error' : 'char-count'}>{`${charCount}／${MAX_NAME_CHARS}`}</span>
      </div>
    </div>
  );
}

interface PeriodFieldProps {
  selected: readonly Period[];
  onChange: (selected: Period[]) => void;
  // 時段下方的說明文字（編輯表單的「原本：…」）；沒有時為 null
  note: string | null;
  // 標題後面的括號說明；撞名流程（設計稿 17）改成「（可再調整）」
  hint?: string;
  // 旁邊要標示綠色「新加」的時段（撞名流程自動加勾的目前時段）；沒有時為 null
  newTag?: Period | null;
}

export function PeriodField({ selected, onChange, note, hint = '（至少勾選一個）', newTag = null }: PeriodFieldProps) {
  const groupLabelId = useId();
  const noPeriod = selected.length === 0;

  function toggle(period: Period) {
    onChange(selected.includes(period) ? selected.filter((item) => item !== period) : [...selected, period]);
  }

  return (
    <div className="field">
      <div className="field-label">
        <span id={groupLabelId}>適用時段</span>
        {hint}
        <span aria-hidden="true" className="required-mark">
          {' *'}
        </span>
      </div>
      <div role="group" aria-labelledby={groupLabelId} aria-invalid={noPeriod ? 'true' : undefined} className="period-options">
        {PERIODS.map((period) => (
          <label
            key={period}
            className={
              (selected.includes(period) ? 'period-option period-option-checked' : 'period-option') +
              (noPeriod ? ' period-option-error' : '')
            }
          >
            <input type="checkbox" checked={selected.includes(period)} onChange={() => toggle(period)} />
            <span>{PERIOD_LABELS[period]}</span>
            {newTag === period && <span className="new-tag">新加</span>}
          </label>
        ))}
      </div>
      {noPeriod && (
        <p role="alert" className="field-error">
          <CircleAlert aria-hidden="true" size={14} strokeWidth={2} />
          {NO_PERIOD_REASON}
        </p>
      )}
      {note !== null && <p className="field-help">{note}</p>}
    </div>
  );
}
