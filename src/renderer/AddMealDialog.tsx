import { Plus } from 'lucide-react';
import { useRef, useState } from 'react';
import type { Meal } from '../shared/hunger-api';
import { MAX_NAME_CHARS, countChars, isSameName } from '../shared/meal-name';
import { nameProblem } from '../shared/meals';
import type { NameProblem } from '../shared/meals';
import type { Period } from '../shared/period';
import { MealFormDialog, MealNameField, NO_PERIOD_REASON, PeriodField, orderedPeriods } from './meal-form';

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

// 新增餐點表單（Issue #12「表單呈現」、契約 §7.1.3、§7.7）。
export function AddMealDialog({ initialPeriod, meals, onSubmit, onClose }: AddMealDialogProps) {
  const [name, setName] = useState('');
  const [selected, setSelected] = useState<Period[]>([initialPeriod]);
  const [submitting, setSubmitting] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);

  const problem = nameProblem(name);
  const charCount = countChars(name);
  const noPeriod = selected.length === 0;
  const duplicate = problem === null && meals.some((meal) => isSameName(meal.name, name));
  const reason =
    problem !== null ? PROBLEM_REASONS[problem] : duplicate ? DUPLICATE_REASON : noPeriod ? NO_PERIOD_REASON : null;
  const tooManyChars = problem === 'too-many-chars';

  async function submit() {
    if (reason !== null || submitting) return;
    setSubmitting(true);
    // 依契約 §3.2 的固定順序送出
    const added = await onSubmit(name.trim(), orderedPeriods(selected));
    // 成功時呼叫端會卸載這張表單，不再更新狀態
    if (!added) setSubmitting(false);
  }

  return (
    <MealFormDialog
      title="新增餐點"
      nameRef={nameRef}
      onClose={onClose}
      onSubmit={() => void submit()}
      reason={reason}
      submitLabel="新增"
      submitIcon={Plus}
      submitDisabled={reason !== null || submitting}
    >
      <MealNameField
        inputRef={nameRef}
        value={name}
        onChange={setName}
        charCount={charCount}
        charCountError={tooManyChars}
        error={tooManyChars ? `名稱最多 ${MAX_NAME_CHARS} 個字（目前 ${charCount} 個字）` : null}
      />
      <PeriodField selected={selected} onChange={setSelected} note={null} />
    </MealFormDialog>
  );
}
