import { CircleHelp, UtensilsCrossed } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { AddMealDialog } from './AddMealDialog';
import { DeleteMealDialog } from './DeleteMealDialog';
import { EditMealDialog } from './EditMealDialog';
import { MealListPanel } from './MealListPanel';
import { NotEnoughDialog } from './NotEnoughDialog';
import { OnboardingGuide } from './OnboardingGuide';
import { PeriodTabs } from './PeriodTabs';
import { ResultArea } from './ResultArea';
import type { SpinPhase } from './ResultArea';
import { Wheel } from './Wheel';
import { firstAvailable, neighborsOf } from './focus-after-removal';
import type { Neighbors } from './focus-after-removal';
import { useNotEnoughPopup } from './use-not-enough-popup';
import type { Meal } from '../shared/hunger-api';
import { MIN_MEALS_PER_PERIOD, PERIODS, PERIOD_LABELS, missingMeals, periodAt } from '../shared/period';
import type { Period } from '../shared/period';
import { pickIndex, spinDelta } from '../shared/wheel';

// 餐點庫的載入狀態：載入完成前不顯示主畫面，避免徽章先閃出 0 個再跳成真實數量。
// missing＝引導已完成但餐點庫檔不存在（#21 判斷；完整畫面屬 #26），unreadable＝讀不到或損毀（完整畫面屬 #25）。
type Library = { status: 'loading' } | { status: 'ready'; meals: Meal[] } | { status: 'missing' } | { status: 'unreadable' };

// 轉盤 Frame 邊長 D：1280×800 版面用 480；隨視窗變化的公式屬 #27（設計稿 §8.3）
const WHEEL_SIZE = 480;

// 一個轉盤（目前時段＋勾選它的餐點）的轉動狀態，只存在記憶體裡，不寫入磁碟（PRD Q2）。
// key 變了（換時段、這個時段的餐點變動）就視為另一個轉盤，從未轉過重新開始；
// 結果依時段保留、編輯或刪除後清除屬 #20。
interface WheelState {
  key: string;
  // 圓盤累計旋轉角度（轉動中是目標角度）；每次從目前角度繼續轉
  deg: number;
  // 這次起轉前的角度：轉動中名稱的正反以它為準，停下後才依停下的位置重新判斷
  from: number;
  phase: SpinPhase;
  // 結果扇區（phase 為 'done' 時有值）
  index: number | null;
}

function freshWheel(key: string): WheelState {
  return { key, deg: 0, from: 0, phase: 'idle', index: null };
}

function countByPeriod(meals: readonly Meal[]): Record<Period, number> {
  return Object.fromEntries(PERIODS.map((period) => [period, meals.filter((meal) => meal.periods.includes(period)).length])) as Record<
    Period,
    number
  >;
}

export function App() {
  // 只在開啟 App（主畫面第一次顯示）時依電腦時間預選一次；之後不自動切換（PRD F1、US-01 AC5）。
  const [selected, setSelected] = useState<Period>(() => periodAt(new Date()));
  const [library, setLibrary] = useState<Library>({ status: 'loading' });
  const [adding, setAdding] = useState(false);
  // 首次使用引導是否顯示中（第一次開啟自動顯示，或按頁首「操作引導」重看）；步驟由引導自己管理
  const [guiding, setGuiding] = useState(false);
  // 表單開啟當下「目前正在看的時段」（PRD Q17）；表單開著時背景是 inert，不會被切換
  const closeDialog = useCallback(() => setAdding(false), []);
  // 正在編輯的餐點（開啟編輯表單當下的內容）；null 代表沒有編輯表單。與新增表單不會同時開著
  const [editing, setEditing] = useState<Meal | null>(null);
  const closeEdit = useCallback(() => setEditing(null), []);
  // 正在確認刪除的餐點（null＝沒有確認框）；確認框開著時背景是 inert
  const [deleting, setDeleting] = useState<Meal | null>(null);
  const closeDelete = useCallback(() => setDeleting(null), []);
  // 撞名表單的「帶我去看」要高亮的餐點 id（清單標示「你剛才輸入的」）；維持到使用者下一次操作清單或切換時段（Issue #18，暫定值）
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [wheel, setWheel] = useState<WheelState>(() => freshWheel(''));
  const spinButtonRef = useRef<HTMLButtonElement>(null);
  // 結果區的「新增〇〇餐點」（只在不足 3 個時存在）與選中的分頁，表單與彈窗關閉後的焦點用（契約 §7.6）
  const resultAddRef = useRef<HTMLButtonElement>(null);
  const selectedTabRef = useRef<HTMLButtonElement>(null);
  // 清單標題的「新增餐點」與各列「編輯」按鈕：編輯儲存造成不足、該列離開清單時，不足彈窗關閉後的焦點用（設計 §4.10，U-05）
  const listAddRef = useRef<HTMLButtonElement>(null);
  const editButtonsRef = useRef(new Map<string, HTMLButtonElement>());
  // 每一列的「刪除」按鈕（以餐點 id 為鍵）：刪除成功後焦點要移到相鄰列（契約 §7.8）
  const deleteButtons = useRef(new Map<string, HTMLButtonElement>());
  // 刪除成功後等著接手焦點的候選列 id（依序：原位置的下一列、上一列）；null＝沒有待處理的焦點
  const deleteFocus = useRef<string[] | null>(null);
  // 目前這個不足彈窗是編輯儲存或撞名儲存造成時，被儲存那一列原本的相鄰列；null＝不是（焦點回選中的分頁）。
  // 撞名儲存造成時兩邊都是 null（該列沒有離開清單的位置可接），焦點直接落到清單標題「新增餐點」
  const popupNeighbors = useRef<Neighbors | null>(null);
  // 這次開啟時預選的時段：餐點庫載入完成、主畫面第一次出現時，用它判斷要不要跳窗
  const openedAt = useRef(selected);
  // 目前這張新增表單是從彈窗或結果區的「新增〇〇餐點」開的：關閉後焦點要到結果區（不足時是同一顆按鈕，補滿後是「轉盤！」）
  const refocusResult = useRef(false);
  // 目前這張新增表單是從引導第 3 步「開始新增餐點」開的：觸發按鈕已隨說明卡消失，關閉後焦點到清單標題「新增餐點」（契約 §7.10，#37）
  const refocusList = useRef(false);
  // 正在等引導的「記錄完成」回來：這段時間引導還在，重複的結束要求不再送出
  const finishing = useRef(false);
  const { open: popupPeriod, arrive, show, markSeen, dismiss } = useNotEnoughPopup();
  const closePopup = useCallback(() => {
    popupNeighbors.current = null;
    dismiss();
  }, [dismiss]);
  // 彈窗開啟當下觸發的元素已經不在時，關閉後焦點去哪：編輯儲存造成 → 原位置的下一列「編輯」→ 上一列「編輯」→
  // 清單標題「新增餐點」；撞名儲存造成 → 清單標題「新增餐點」（開啟那張表單的按鈕，缺口 (a)）；
  // 其餘（開啟 App 時自動跳出等）→ 選中的分頁（設計 §4.10、契約 §7.6）。
  const popupFallback = useCallback((): HTMLElement => {
    const neighbors = popupNeighbors.current;
    if (neighbors === null) return selectedTabRef.current as HTMLElement;
    const candidates = [neighbors.next, neighbors.prev].map((id) => (id === null ? undefined : editButtonsRef.current.get(id)));
    return firstAvailable(candidates, listAddRef.current as HTMLElement);
  }, []);

  // 轉完後（轉動結束或減少動畫直接顯示結果）把焦點留在轉盤按鈕：轉動中按鈕停用會讓焦點掉回 body，
  // 鍵盤使用者才不用重頭 Tab。焦點在別的控制項上時不搶。結果點擊區的焦點屬 #22。
  useEffect(() => {
    if (wheel.phase !== 'done') return;
    const button = spinButtonRef.current as HTMLButtonElement;
    if (document.activeElement === document.body || document.activeElement === button) button.focus();
  }, [wheel.phase]);

  // 表單關閉後，從彈窗或結果區開的那次把焦點放到結果區：還不足 3 個時是「新增〇〇餐點」，
  // 這次新增讓該時段補到 3 個、按鈕已消失時是可以按的「轉盤！」（缺口 (b)）。從清單標題開的表單由表單自己把焦點還給那顆按鈕。
  useEffect(() => {
    if (adding || !refocusResult.current) return;
    refocusResult.current = false;
    ((resultAddRef.current ?? spinButtonRef.current) as HTMLButtonElement).focus();
  }, [adding]);

  // 引導開的表單關閉後（取消、✕、Esc、新增成功、帶我去看）：焦點到清單標題「新增餐點」，不論時段是否不足、是否補到 3 個，
  // 也不套用結果區規則（§7.6、§7.10）。撞名儲存造成不足彈窗時，焦點留給彈窗，彈窗關閉後同樣落在清單標題（#18 AC-19）。
  useEffect(() => {
    if (adding || !refocusList.current) return;
    refocusList.current = false;
    if (popupPeriod === null) (listAddRef.current as HTMLButtonElement).focus();
  }, [adding, popupPeriod]);

  // 刪除成功後的焦點（U-04，契約 §7.8）：第一個存在的——原位置的下一列「刪除」→ 上一列「刪除」→ 清單標題「新增餐點」。
  // 刪除造成不足彈窗時，焦點先進彈窗（彈窗開著就先不動），彈窗關閉後再依同一順序（U-05，§7.6）；
  // 彈窗自己關閉時會把焦點交還分頁，這個 effect 在它之後執行，所以最後落在這裡。
  useEffect(() => {
    const candidates = deleteFocus.current;
    if (candidates === null || popupPeriod !== null) return;
    deleteFocus.current = null;
    const next = candidates.map((id) => deleteButtons.current.get(id)).find((button) => button !== undefined);
    (next ?? (listAddRef.current as HTMLButtonElement)).focus();
  }, [library, popupPeriod]);

  useEffect(() => {
    let active = true;
    void window.hunger.getInitialState().then((result) => {
      if (!active) return;
      // 讀不到（含主程序判定的讀取失敗狀態）一律不當成空餐點庫；錯誤畫面屬 #25、#26，也不顯示引導
      if (!result.ok) {
        setLibrary({ status: 'unreadable' });
        return;
      }
      if (result.meals.status !== 'ok') {
        setLibrary({ status: result.meals.status });
        return;
      }
      const { meals } = result.meals;
      setLibrary({ status: 'ready', meals });
      if (!result.onboardingCompleted && meals.length === 0) {
        // 引導尚未完成且餐點庫是空的：自動顯示引導。引導已說明過目前時段，結束後不為它跳不足彈窗（設計 §4.4 例外）
        markSeen(openedAt.current);
        setGuiding(true);
        return;
      }
      // 開啟時就停在不足 3 個的時段：主畫面出現的同時跳窗一次（Issue #14 規則 1）
      arrive(openedAt.current, countByPeriod(meals)[openedAt.current]);
    });
    return () => {
      active = false;
    };
  }, [arrive, markSeen]);

  if (library.status === 'loading') return null;

  if (library.status === 'missing' || library.status === 'unreadable') {
    // 完整的錯誤畫面、重試與重新開始屬 #25、#26；這裡只保證「不以可寫入的空餐點庫運作」、不顯示引導與頁首。
    return (
      <main className="load-error">
        <h2 className="load-error-title">{library.status === 'missing' ? '找不到餐點資料' : '讀不到你的餐點資料'}</h2>
        <p className="load-error-text">Hunger 沒有清除任何資料。</p>
      </main>
    );
  }

  const { meals } = library;
  const inPeriod = meals.filter((meal) => meal.periods.includes(selected));
  const counts = countByPeriod(meals);

  // 換時段或這個時段的餐點變動：轉盤回到未轉過（在 render 中調整狀態，不會先畫出舊結果）
  const wheelKey = `${selected}:${inPeriod.map((meal) => meal.id).join(',')}`;
  const current = wheel.key === wheelKey ? wheel : freshWheel(wheelKey);
  if (current !== wheel) setWheel(current);
  const spinning = current.phase === 'spinning';

  // 結果在按下的當下就決定（PRD Q3）：在這裡才以全域 Math.random 取一次亂數（契約 §4.4.2，
  // 不可在載入時存成區域變數）；動畫只負責轉到那個位置。按鈕轉動中與不足 3 個時都是原生 disabled，不會進到這裡。
  function spin() {
    const index = pickIndex(inPeriod.length, () => Math.random());
    const deg = current.deg + spinDelta(inPeriod.length, index, current.deg);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // 減少動畫（G6）：不轉動，圓盤直接顯示在結果位置。先清空朗讀區再寫入，連續兩次相同結果也會有一次文字變化（契約 §7.5）
      flushSync(() => setWheel({ ...current, phase: 'idle', index: null }));
      setWheel({ ...current, deg, from: deg, phase: 'done', index });
    } else {
      setWheel({ ...current, deg, from: current.deg, phase: 'spinning', index });
    }
  }

  // 補間結束才算停下；只有轉動中才處理，其他時候的 transitionend 一律忽略
  function finishSpin() {
    setWheel((state) => (state.phase === 'spinning' ? { ...state, phase: 'done' } : state));
  }

  // 切換時段：這次開啟第一次切到、且當下不足 3 個的時段才跳窗（規則 1）；已經跳過或足夠的只看頁內提示
  function selectPeriod(period: Period) {
    setHighlightId(null);
    setSelected(period);
    arrive(period, counts[period]);
  }

  // origin：'result'＝從彈窗或結果區的按鈕開的表單，關閉後焦點到結果區；'guide'＝從引導第 3 步開的，關閉後焦點到清單標題「新增餐點」；
  // 'list'＝從清單標題開的，表單自己把焦點還給那顆按鈕
  function openAdd(origin: 'list' | 'result' | 'guide') {
    setHighlightId(null);
    refocusResult.current = origin === 'result';
    refocusList.current = origin === 'guide';
    setAdding(true);
  }

  // 「帶我去看」：關閉表單、不儲存任何變更，清單捲到那一筆並高亮（設計稿 19）
  function showExisting(target: Meal) {
    setAdding(false);
    setHighlightId(target.id);
  }

  // 結束引導（略過、Esc、開始新增餐點都算完成，Issue #21）：等 main 回報「記錄完成」才關引導，
  // 畫面上引導消失就代表旗標已落地（L-023：先關再背景寫入，使用者立刻關 App 時 Windows 寫檔較慢會遺失旗標）。
  // 記錄失敗（回報失敗或呼叫本身出錯）不擋使用者：引導照樣關閉，下次開啟會再顯示。
  // 等待期間（引導還在）的重複結束一律忽略，只記錄一次。開始新增餐點時，關閉後接著開啟新增表單（預勾目前時段）。
  async function finishGuide(startAdding: boolean) {
    if (finishing.current) return;
    finishing.current = true;
    try {
      await window.hunger.completeOnboarding();
    } catch {
      // 不擋使用者
    }
    finishing.current = false;
    setGuiding(false);
    if (startAdding) openAdd('guide');
  }

  async function addMeal(name: string, periods: Period[]): Promise<boolean> {
    const result = await window.hunger.addMeal(name, periods);
    // 記憶體中的餐點庫只在 main 回報寫入成功後才更新（SEC-C #3）；失敗的畫面處理屬 #19
    if (!result.ok) return false;
    setLibrary({ status: 'ready', meals: [...meals, result.meal] });
    setAdding(false);
    return true;
  }

  // 撞名表單的「儲存時段」：只把既有餐點 id 與時段交給 main（名稱不送，SEC-D #10）；main 回報寫入成功後才更新記憶體中的餐點庫（SEC-C #3），
  // 失敗的畫面處理屬 #19。規則 2（設計 §4.4）同編輯：儲存前目前時段 ≥ 3 個、儲存後 < 3 個才立即跳窗（C2）；儲存前就不足的不跳。
  // 關閉彈窗後的焦點：觸發元素是開啟這張表單的「新增餐點」，落在清單標題（缺口 (a)，popupNeighbors 兩邊都是 null）。
  async function savePeriods(id: string, periods: Period[]): Promise<boolean> {
    const result = await window.hunger.updateMealPeriods(id, periods);
    if (!result.ok) return false;
    const updated = meals.map((meal) => (meal.id === result.meal.id ? result.meal : meal));
    setLibrary({ status: 'ready', meals: updated });
    setAdding(false);
    const after = updated.filter((meal) => meal.periods.includes(selected)).length;
    if (inPeriod.length >= MIN_MEALS_PER_PERIOD && after < MIN_MEALS_PER_PERIOD) {
      popupNeighbors.current = { next: null, prev: null };
      show(selected);
    }
    return true;
  }

  // 儲存編輯：main 回報寫入成功後才更新記憶體中的餐點庫（SEC-C #3）；失敗的畫面處理屬 #19
  async function editMeal(target: Meal, name: string, periods: Period[]): Promise<boolean> {
    const result = await window.hunger.editMeal(target.id, name, periods);
    if (!result.ok) return false;
    const edited = meals.map((meal) => (meal.id === result.meal.id ? result.meal : meal));
    setLibrary({ status: 'ready', meals: edited });
    setEditing(null);
    // 規則 2（設計 §4.4）：儲存前目前時段 ≥ 3 個、儲存後 < 3 個才跳窗，不受「只跳一次」限制；
    // 儲存前就不足的，數量不變或仍不足都不跳。被編輯的這一列此時離開目前時段，關閉彈窗後焦點改放相鄰列。
    const after = edited.filter((meal) => meal.periods.includes(selected)).length;
    if (inPeriod.length >= MIN_MEALS_PER_PERIOD && after < MIN_MEALS_PER_PERIOD) {
      popupNeighbors.current = neighborsOf(
        inPeriod.map((meal) => meal.id),
        target.id,
      );
      show(selected);
    }
    return true;
  }

  // 確認刪除（#17）。記憶體中的餐點庫只在 main 回報寫入成功後才更新（SEC-C #3）；失敗的畫面處理屬 #19，
  // 這裡只讓確認框保持開啟。
  async function deleteConfirmed(target: Meal): Promise<boolean> {
    const result = await window.hunger.deleteMeal(target.id);
    if (!result.ok) return false;
    // 焦點候選：被刪那一列在目前清單中位置的下一列、上一列（slice 在界外時是空陣列，不用另外判斷）
    const position = inPeriod.findIndex((meal) => meal.id === target.id);
    deleteFocus.current = [position + 1, position - 1].flatMap((index) => inPeriod.slice(index, index + 1)).map((neighbour) => neighbour.id);
    setLibrary({ status: 'ready', meals: meals.filter((meal) => meal.id !== target.id) });
    setDeleting(null);
    // 規則 2（設計 §4.4）：刪除讓「目前時段」從 ≥ 3 個變成 < 3 個才立即跳窗，不受「只跳一次」限制；
    // 刪除前就不足的（例：宵夜只有 1 個並刪除它）不跳（P-08）。
    const before = counts[selected];
    if (before >= MIN_MEALS_PER_PERIOD && before - 1 < MIN_MEALS_PER_PERIOD) show(selected);
    return true;
  }

  return (
    <>
      <div className="app-shell" inert={adding || editing !== null || deleting !== null || guiding || popupPeriod !== null}>
        <header className="app-header">
          <div className="brand">
            <span className="brand-logo">
              <UtensilsCrossed aria-hidden="true" size={24} strokeWidth={2} />
            </span>
            <div className="brand-text">
              <h1 className="brand-name">Hunger</h1>
              <p className="brand-subtitle">現在吃什麼</p>
            </div>
          </div>
          <PeriodTabs selected={selected} counts={counts} onSelect={selectPeriod} disabled={spinning} selectedTabRef={selectedTabRef} />
          {/* 隨時重看引導，不受餐點庫是否為空限制；轉動中停用（#13） */}
          <button type="button" className="control guide-button" disabled={spinning} onClick={() => setGuiding(true)}>
            <CircleHelp aria-hidden="true" size={20} strokeWidth={2} />
            操作引導
          </button>
        </header>
        <main className="app-main">
          <div className="stage">
            <div className="stage-wheel">
              <Wheel
                key={wheelKey}
                size={WHEEL_SIZE}
                periodLabel={PERIOD_LABELS[selected]}
                names={inPeriod.map((meal) => meal.name)}
                deg={current.deg}
                orientationDeg={spinning ? current.from : current.deg}
                spinning={spinning}
                highlight={current.phase === 'done' ? current.index : null}
                onSpinEnd={finishSpin}
              />
            </div>
            <ResultArea
              periodLabel={PERIOD_LABELS[selected]}
              phase={current.phase}
              resultName={current.phase === 'done' ? inPeriod[current.index as number].name : null}
              missing={missingMeals(inPeriod.length)}
              onSpin={spin}
              onAdd={() => openAdd('result')}
              spinButtonRef={spinButtonRef}
              addButtonRef={resultAddRef}
            />
          </div>
          <MealListPanel
            period={selected}
            meals={inPeriod}
            onAdd={() => openAdd('list')}
            onEdit={(target) => {
              setHighlightId(null);
              setEditing(target);
            }}
            onDelete={(target) => {
              setHighlightId(null);
              setDeleting(target);
            }}
            highlightedId={highlightId}
            addButtonRef={listAddRef}
            editButtonsRef={editButtonsRef}
            deleteButtons={deleteButtons}
            addDisabled={spinning}
            editDisabled={spinning}
            deleteDisabled={spinning}
            resultId={current.phase === 'done' ? inPeriod[current.index as number].id : null}
          />
        </main>
      </div>
      {guiding && <OnboardingGuide onFinish={(startAdding) => void finishGuide(startAdding)} fallbackFocusRef={selectedTabRef} />}
      {popupPeriod !== null && (
        <NotEnoughDialog
          periodLabel={PERIOD_LABELS[popupPeriod]}
          count={counts[popupPeriod]}
          onLater={closePopup}
          onAdd={() => {
            // 刪除造成的彈窗改按「新增〇〇餐點」：焦點交給新增表單，不再移到刪除相鄰列
            deleteFocus.current = null;
            closePopup();
            openAdd('result');
          }}
          fallbackFocus={popupFallback}
        />
      )}
      {deleting !== null && (
        <DeleteMealDialog meal={deleting} counts={counts} onConfirm={() => deleteConfirmed(deleting)} onCancel={closeDelete} />
      )}
      {adding && (
        <AddMealDialog
          initialPeriod={selected}
          meals={meals}
          onSubmit={addMeal}
          onSavePeriods={savePeriods}
          onShowExisting={showExisting}
          onClose={closeDialog}
        />
      )}
      {editing !== null && (
        <EditMealDialog
          key={editing.id}
          meal={editing}
          meals={meals}
          onSubmit={(name, periods) => editMeal(editing, name, periods)}
          onClose={closeEdit}
        />
      )}
    </>
  );
}
