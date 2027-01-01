import { Check, Plus } from 'lucide-react';
import { useRef, useState } from 'react';
import type { Meal } from '../shared/hunger-api';
import { MAX_NAME_CHARS, countChars, isSameName, normalizeName } from '../shared/meal-name';
import { nameProblem } from '../shared/meals';
import type { NameProblem } from '../shared/meals';
import { PERIODS, PERIOD_LABELS } from '../shared/period';
import type { Period } from '../shared/period';
import { ExistingMealNotice } from './ExistingMealNotice';
import { MealFormDialog, MealNameField, NO_PERIOD_REASON, PeriodField, orderedPeriods } from './meal-form';

interface AddMealDialogProps {
  // 開啟時預先勾選「目前正在看的時段」（PRD Q17）
  initialPeriod: Period;
  // 目前餐點庫的全部餐點，用來即時比對同名（以 main 的判斷為準）；撞名時改為修改那一筆的時段（Issue #18）
  meals: readonly Meal[];
  // 回傳 true 代表新增成功（呼叫端會關閉表單）；失敗時表單保持開啟（失敗畫面屬 #19）
  onSubmit: (name: string, periods: Period[]) => Promise<boolean>;
  // 撞名狀態的「儲存時段」：只送既有餐點 id 與時段（SEC-D #10）；回傳值意義同 onSubmit
  onSavePeriods: (id: string, periods: Period[]) => Promise<boolean>;
  // 「帶我去看」：呼叫端關閉表單、不儲存，清單捲到那一筆並高亮
  onShowExisting: (meal: Meal) => void;
  onClose: () => void;
}

// 按鈕旁原因與欄位錯誤的優先序見 docs/design/README.md §8.9：
// 1 名稱不可空白 → 2 名稱最多 8 個字 → 3 名稱太長 → 5 至少勾選一個時段 → 6 已在〇〇清單中，沒有可儲存的變更 → 7 沒有可儲存的變更
// （4 是編輯時的「餐點已存在」；新增時撞名改走「修改既有餐點」，沒有這一項）
const PROBLEM_REASONS: Readonly<Record<NameProblem, string>> = {
  empty: '名稱不可空白',
  'too-many-chars': `名稱最多 ${MAX_NAME_CHARS} 個字`,
  'too-long': '名稱太長',
};
const UNCHANGED_REASON = '沒有可儲存的變更';
// 名稱欄下方的說明（撞名時取代字數規則；字面不同時多一句「名稱會維持…」，設計 §8.8）
const BACK_TO_ADD_HELP = '把名稱改成不重複，就會回到「新增餐點」';

function samePeriods(a: readonly Period[], b: readonly Period[]): boolean {
  return a.length === b.length && a.every((period) => b.includes(period));
}

// 依名稱比對餐點庫，找到的就是撞名的既有餐點；名稱本身不合規（空白、太長）時不算撞名。
function findExisting(meals: readonly Meal[], name: string): Meal | undefined {
  return nameProblem(name) === null ? meals.find((meal) => isSameName(meal.name, name)) : undefined;
}

// 新增餐點表單（Issue #12「表單呈現」、契約 §7.1.3、§7.7）。輸入已存在的名稱時，同一個對話框改為「修改既有餐點」（Issue #18）。
export function AddMealDialog({ initialPeriod, meals, onSubmit, onSavePeriods, onShowExisting, onClose }: AddMealDialogProps) {
  const [name, setName] = useState('');
  const [selected, setSelected] = useState<Period[]>([initialPeriod]);
  const [submitting, setSubmitting] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);

  const problem = nameProblem(name);
  const charCount = countChars(name);
  const noPeriod = selected.length === 0;
  const existing = findExisting(meals, name);
  // 既有那一筆原本是否已勾目前時段（G3）；勾選是否與它原本的相同（N1、Q8，只比勾選、不比名稱）
  const inCurrentPeriod = existing?.periods.includes(initialPeriod) === true;
  const unchanged = existing !== undefined && samePeriods(selected, existing.periods);
  const reason =
    problem !== null
      ? PROBLEM_REASONS[problem]
      : noPeriod
        ? NO_PERIOD_REASON
        : unchanged
          ? inCurrentPeriod
            ? `已在${PERIOD_LABELS[initialPeriod]}清單中，${UNCHANGED_REASON}`
            : UNCHANGED_REASON
          : null;
  const tooManyChars = problem === 'too-many-chars';
  // 只標自動加勾的目前時段；使用者自己勾的其他時段不標
  const newTag = existing !== undefined && !inCurrentPeriod && selected.includes(initialPeriod) ? initialPeriod : null;
  const literal = existing !== undefined && normalizeName(name) === existing.name;

  // 名稱改變時決定勾選（PRD F2、Spec 裁決 Q9、裁決 C3）：
  // - 撞到不同的一筆（原本沒撞名，或從 X 直接改撞 Y）：顯示那一筆的勾選並自動加勾目前時段；
  //   原本沒撞名時保留畫面當下已勾的時段，從 X 改撞 Y 時整組換成 Y 的勾選。
  // - 撞到同一筆（只改大小寫或全形寫法）：勾選不動。
  // - 改到不再撞名：勾選不動（保留畫面當下的勾選，不重設成只勾目前時段）。
  function changeName(value: string) {
    setName(value);
    const next = findExisting(meals, value);
    if (next === undefined || next.id === existing?.id) return;
    const kept = existing === undefined ? selected : [];
    setSelected(PERIODS.filter((period) => period === initialPeriod || next.periods.includes(period) || kept.includes(period)));
  }

  async function submit() {
    if (reason !== null || submitting) return;
    setSubmitting(true);
    // 依契約 §3.2 的固定順序送出
    const periods = orderedPeriods(selected);
    const done = existing === undefined ? await onSubmit(name.trim(), periods) : await onSavePeriods(existing.id, periods);
    // 成功時呼叫端會卸載這張表單，不再更新狀態
    if (!done) setSubmitting(false);
  }

  return (
    <MealFormDialog
      title={existing === undefined ? '新增餐點' : '修改既有餐點'}
      nameRef={nameRef}
      onClose={onClose}
      onSubmit={() => void submit()}
      reason={reason}
      submitLabel={existing === undefined ? '新增' : '儲存時段'}
      submitIcon={existing === undefined ? Plus : Check}
      submitDisabled={reason !== null || submitting}
    >
      {existing !== undefined && (
        <ExistingMealNotice
          existingName={existing.name}
          literal={literal}
          periodLabel={PERIOD_LABELS[initialPeriod]}
          inCurrentPeriod={inCurrentPeriod}
          onShowMe={() => onShowExisting(existing)}
        />
      )}
      <MealNameField
        inputRef={nameRef}
        value={name}
        onChange={changeName}
        charCount={charCount}
        charCountError={tooManyChars}
        error={tooManyChars ? `名稱最多 ${MAX_NAME_CHARS} 個字（目前 ${charCount} 個字）` : null}
        helpText={
          existing === undefined ? undefined : literal ? BACK_TO_ADD_HELP : `名稱會維持「${existing.name}」。${BACK_TO_ADD_HELP}`
        }
      />
      <PeriodField
        selected={selected}
        onChange={setSelected}
        note={null}
        hint={existing === undefined ? undefined : '（可再調整）'}
        newTag={newTag}
      />
    </MealFormDialog>
  );
}
