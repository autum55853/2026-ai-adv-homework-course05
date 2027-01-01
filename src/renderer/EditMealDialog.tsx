import { Check } from 'lucide-react';
import { useRef, useState } from 'react';
import type { Meal } from '../shared/hunger-api';
import { MAX_NAME_CHARS, countChars, isSameName, normalizeName } from '../shared/meal-name';
import { nameProblem } from '../shared/meals';
import type { NameProblem } from '../shared/meals';
import { PERIOD_LABELS } from '../shared/period';
import type { Period } from '../shared/period';
import { MealFormDialog, MealNameField, NO_PERIOD_REASON, PeriodField, orderedPeriods } from './meal-form';

interface EditMealDialogProps {
  // 正在編輯的餐點（開啟當下的內容）；名稱欄與時段預填它
  meal: Meal;
  // 目前餐點庫的全部餐點，只用來即時比對同名（以 main 的判斷為準，比對時排除這一筆自己）
  meals: readonly Meal[];
  // 回傳 true 代表儲存成功（呼叫端會關閉表單）；失敗時表單保持開啟（失敗畫面屬 #19）
  onSubmit: (name: string, periods: Period[]) => Promise<boolean>;
  onClose: () => void;
}

// 按鈕旁原因的優先序見 docs/design/README.md §8.9：
// 1 名稱不可空白 → 2 名稱最多 8 個字 → 3 名稱太長 → 4 餐點已存在 → 5 至少勾選一個時段 → 7 沒有可儲存的變更
const PROBLEM_REASONS: Readonly<Record<NameProblem, string>> = {
  empty: '名稱不可空白',
  'too-many-chars': `名稱最多 ${MAX_NAME_CHARS} 個字`,
  'too-long': '名稱太長',
};
const DUPLICATE_REASON = '餐點已存在';
const UNCHANGED_REASON = '沒有可儲存的變更';

function periodLabels(periods: readonly Period[]): string {
  return periods.map((period) => PERIOD_LABELS[period]).join('、');
}

function samePeriods(a: readonly Period[], b: readonly Period[]): boolean {
  return a.length === b.length && a.every((period) => b.includes(period));
}

// 編輯餐點表單（Issue #16、設計稿 20、21、36；契約 §7.1.3、§7.7）。版型與欄位和新增表單共用（meal-form.tsx）。
export function EditMealDialog({ meal, meals, onSubmit, onClose }: EditMealDialogProps) {
  const [name, setName] = useState(meal.name);
  const [selected, setSelected] = useState<Period[]>(meal.periods);
  const [submitting, setSubmitting] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);

  const problem = nameProblem(name);
  const charCount = countChars(name);
  const noPeriod = selected.length === 0;
  // 同名判斷排除正在編輯的這一筆自己（只改自己的大小寫或全形寫法不算撞名）；顯示既有那一筆的名稱（SEC-D #9）
  const existing = problem === null ? meals.find((other) => other.id !== meal.id && isSameName(other.name, name)) : undefined;
  // 沒有變更＝trim 後的名稱與原名稱完全相同（只改大小寫算變更），而且勾選的時段集合相同（Spec 裁決 Q8）
  const unchanged = normalizeName(name) === meal.name && samePeriods(selected, meal.periods);
  const reason =
    problem !== null
      ? PROBLEM_REASONS[problem]
      : existing !== undefined
        ? DUPLICATE_REASON
        : noPeriod
          ? NO_PERIOD_REASON
          : unchanged
            ? UNCHANGED_REASON
            : null;
  const tooManyChars = problem === 'too-many-chars';
  // 名稱空白不是欄位錯誤（U-03）；名稱太長不顯示欄位錯誤（設計 §8.9）
  const fieldError = tooManyChars
    ? `名稱最多 ${MAX_NAME_CHARS} 個字（目前 ${charCount} 個字）`
    : existing === undefined
      ? null
      : `餐點已存在：已有「${existing.name}」（比對時忽略前後空白與英文大小寫）`;
  const originalPeriods = periodLabels(meal.periods);
  // 所有狀態都用同一段說明；只有撞名時改成「正在編輯：原名（原本：…）」（設計稿 21）
  const note =
    existing === undefined
      ? `原本：${originalPeriods}。只有按「儲存」才會套用變更；取消則維持原樣。`
      : `正在編輯：${meal.name}（原本：${originalPeriods}）`;

  async function submit() {
    if (reason !== null || submitting) return;
    setSubmitting(true);
    // 依契約 §3.2 的固定順序送出
    const saved = await onSubmit(name.trim(), orderedPeriods(selected));
    // 成功時呼叫端會卸載這張表單，不再更新狀態
    if (!saved) setSubmitting(false);
  }

  return (
    <MealFormDialog
      title="編輯餐點"
      nameRef={nameRef}
      onClose={onClose}
      onSubmit={() => void submit()}
      reason={reason}
      submitLabel="儲存"
      submitIcon={Check}
      submitDisabled={reason !== null || submitting}
    >
      <MealNameField
        inputRef={nameRef}
        value={name}
        onChange={setName}
        charCount={charCount}
        charCountError={tooManyChars}
        error={fieldError}
      />
      <PeriodField selected={selected} onChange={setSelected} note={note} />
    </MealFormDialog>
  );
}
