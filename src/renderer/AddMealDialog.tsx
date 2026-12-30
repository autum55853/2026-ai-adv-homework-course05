import { CircleAlert, Info, Plus, X } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { Meal } from '../shared/hunger-api';
import { MAX_NAME_CHARS, countChars, isSameName } from '../shared/meal-name';
import { nameProblem } from '../shared/meals';
import type { NameProblem } from '../shared/meals';
import { PERIODS, PERIOD_LABELS } from '../shared/period';
import type { Period } from '../shared/period';

interface AddMealDialogProps {
  // 開啟時預先勾選「目前正在看的時段」（PRD Q17）
  initialPeriod: Period;
  // 目前餐點庫的全部餐點，只用來即時比對同名（以 main 的判斷為準）
  meals: readonly Meal[];
  // 回傳 true 代表新增成功（呼叫端會關閉表單）；失敗時表單保持開啟（失敗畫面屬 #19）
  onSubmit: (name: string, periods: Period[]) => Promise<boolean>;
  onClose: () => void;
}

// 按鈕旁原因與欄位錯誤的優先序見 docs/design/README.md §8.9：
// 1 名稱不可空白 → 2 名稱最多 8 個字 → 3 名稱太長 → 4 餐點已存在（本 Issue 暫定，#18 取代）→ 5 至少勾選一個時段
const PROBLEM_REASONS: Readonly<Record<NameProblem, string>> = {
  empty: '名稱不可空白',
  'too-many-chars': `名稱最多 ${MAX_NAME_CHARS} 個字`,
  'too-long': '名稱太長',
};
const DUPLICATE_REASON = '餐點已存在';
const NO_PERIOD_REASON = '至少勾選一個時段';

const FOCUSABLE = 'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

// 新增餐點表單（Issue #12「表單呈現」、契約 §7.1.3、§7.7）。
export function AddMealDialog({ initialPeriod, meals, onSubmit, onClose }: AddMealDialogProps) {
  const [name, setName] = useState('');
  const [selected, setSelected] = useState<Period[]>([initialPeriod]);
  const [submitting, setSubmitting] = useState(false);
  const [scrollable, setScrollable] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  // 開啟當下取得焦點的元素（觸發按鈕）；關閉後焦點回到它（設計 §4.10）
  const opener = useRef<Element | null>(document.activeElement);
  const titleId = useId();
  const nameId = useId();
  const nameDescriptionId = useId();
  const groupLabelId = useId();
  const reasonId = useId();

  const problem = nameProblem(name);
  const charCount = countChars(name);
  const noPeriod = selected.length === 0;
  const duplicate = problem === null && meals.some((meal) => isSameName(meal.name, name));
  const reason =
    problem !== null ? PROBLEM_REASONS[problem] : duplicate ? DUPLICATE_REASON : noPeriod ? NO_PERIOD_REASON : null;
  const tooManyChars = problem === 'too-many-chars';

  // 開啟時焦點在名稱欄；關閉（取消、✕、Esc、新增成功）後焦點回到觸發的按鈕
  useEffect(() => {
    const target = opener.current;
    nameRef.current?.focus();
    return () => {
      if (target instanceof HTMLElement && target.isConnected) target.focus();
    };
  }, []);

  // Esc 等同取消；對話框開啟期間焦點限制在框內（Tab 在最後一個與第一個之間循環）。
  // 用 document 層級監聽，焦點掉到 body 時也攔得到。輸入法組字中的 Esc 只用來取消組字，不關閉表單。
  useEffect(() => {
    // 監聽只在表單掛載期間存在，這時 ref 一定已指向對話框
    const dialog = dialogRef.current as HTMLDivElement;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        if (event.isComposing) return;
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE));
      const first = items[0];
      const last = items[items.length - 1];
      const inside = dialog.contains(document.activeElement);
      if (event.shiftKey ? !inside || document.activeElement === first : !inside || document.activeElement === last) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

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

  function toggle(period: Period) {
    setSelected((current) => (current.includes(period) ? current.filter((item) => item !== period) : [...current, period]));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (reason !== null || submitting) return;
    setSubmitting(true);
    // 依契約 §3.2 的固定順序送出
    const added = await onSubmit(name.trim(), PERIODS.filter((period) => selected.includes(period)));
    // 成功時呼叫端會卸載這張表單，不再更新狀態
    if (!added) setSubmitting(false);
  }

  return (
    <div className="dialog-scrim">
      <div ref={dialogRef} className="dialog" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="dialog-header">
          <h2 id={titleId} className="dialog-title">
            新增餐點
          </h2>
          <button type="button" className="icon-button" aria-label="關閉" onClick={onClose}>
            <X aria-hidden="true" size={20} strokeWidth={2} />
          </button>
        </div>
        <form className="dialog-form" noValidate onSubmit={(event) => void submit(event)}>
          <div ref={bodyRef} className="dialog-body">
            <div className="field">
              <label htmlFor={nameId} className="field-label">
                餐點名稱
                <span aria-hidden="true" className="required-mark">
                  {' *'}
                </span>
              </label>
              <input
                ref={nameRef}
                id={nameId}
                className="text-input"
                type="text"
                value={name}
                placeholder="例如：牛肉麵"
                autoComplete="off"
                aria-required="true"
                aria-invalid={tooManyChars ? 'true' : undefined}
                aria-describedby={nameDescriptionId}
                onChange={(event) => setName(event.target.value)}
              />
              <div className="field-meta">
                <div id={nameDescriptionId} className="field-description">
                  {tooManyChars ? (
                    <p role="alert" className="field-error">
                      <CircleAlert aria-hidden="true" size={14} strokeWidth={2} />
                      {`名稱最多 ${MAX_NAME_CHARS} 個字（目前 ${charCount} 個字）`}
                    </p>
                  ) : (
                    <p className="field-help">最多 8 個字（含空格與符號；組合的表情符號算 1 個字）</p>
                  )}
                </div>
                <span className={tooManyChars ? 'char-count char-count-error' : 'char-count'}>
                  {`${charCount}／${MAX_NAME_CHARS}`}
                </span>
              </div>
            </div>

            <div className="field">
              <div className="field-label">
                <span id={groupLabelId}>適用時段</span>
                （至少勾選一個）
                <span aria-hidden="true" className="required-mark">
                  {' *'}
                </span>
              </div>
              <div
                role="group"
                aria-labelledby={groupLabelId}
                aria-invalid={noPeriod ? 'true' : undefined}
                className="period-options"
              >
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
                  </label>
                ))}
              </div>
              {noPeriod && (
                <p role="alert" className="field-error">
                  <CircleAlert aria-hidden="true" size={14} strokeWidth={2} />
                  {NO_PERIOD_REASON}
                </p>
              )}
            </div>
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
                disabled={reason !== null || submitting}
                aria-describedby={reason === null ? undefined : reasonId}
              >
                <Plus aria-hidden="true" size={18} strokeWidth={2} />
                新增
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
