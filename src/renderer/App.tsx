import { CircleHelp, UtensilsCrossed } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { AddMealDialog } from './AddMealDialog';
import { MealListPanel } from './MealListPanel';
import { NotEnoughDialog } from './NotEnoughDialog';
import { OnboardingGuide } from './OnboardingGuide';
import { PeriodTabs } from './PeriodTabs';
import { ResultArea } from './ResultArea';
import type { SpinPhase } from './ResultArea';
import { Wheel } from './Wheel';
import { useNotEnoughPopup } from './use-not-enough-popup';
import type { Meal } from '../shared/hunger-api';
import { PERIODS, PERIOD_LABELS, missingMeals, periodAt } from '../shared/period';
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
  const [wheel, setWheel] = useState<WheelState>(() => freshWheel(''));
  const spinButtonRef = useRef<HTMLButtonElement>(null);
  // 結果區的「新增〇〇餐點」（只在不足 3 個時存在）與選中的分頁，表單與彈窗關閉後的焦點用（契約 §7.6）
  const resultAddRef = useRef<HTMLButtonElement>(null);
  const selectedTabRef = useRef<HTMLButtonElement>(null);
  // 這次開啟時預選的時段：餐點庫載入完成、主畫面第一次出現時，用它判斷要不要跳窗
  const openedAt = useRef(selected);
  // 目前這張新增表單是從彈窗或結果區的「新增〇〇餐點」開的：關閉後焦點要到結果區（不足時是同一顆按鈕，補滿後是「轉盤！」）
  const refocusResult = useRef(false);
  // 正在等引導的「記錄完成」回來：這段時間引導還在，重複的結束要求不再送出
  const finishing = useRef(false);
  const { open: popupPeriod, arrive, markSeen, dismiss } = useNotEnoughPopup();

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
    setSelected(period);
    arrive(period, counts[period]);
  }

  // fromResult：從彈窗或結果區的按鈕開的表單，關閉後焦點到結果區；從清單標題開的不是
  function openAdd(fromResult: boolean) {
    refocusResult.current = fromResult;
    setAdding(true);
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
    if (startAdding) openAdd(false);
  }

  async function addMeal(name: string, periods: Period[]): Promise<boolean> {
    const result = await window.hunger.addMeal(name, periods);
    // 記憶體中的餐點庫只在 main 回報寫入成功後才更新（SEC-C #3）；失敗的畫面處理屬 #19
    if (!result.ok) return false;
    setLibrary({ status: 'ready', meals: [...meals, result.meal] });
    setAdding(false);
    return true;
  }

  return (
    <>
      <div className="app-shell" inert={adding || guiding || popupPeriod !== null}>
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
              onAdd={() => openAdd(true)}
              spinButtonRef={spinButtonRef}
              addButtonRef={resultAddRef}
            />
          </div>
          <MealListPanel period={selected} meals={inPeriod} onAdd={() => openAdd(false)} addDisabled={spinning} />
        </main>
      </div>
      {guiding && <OnboardingGuide onFinish={(startAdding) => void finishGuide(startAdding)} fallbackFocusRef={selectedTabRef} />}
      {popupPeriod !== null && (
        <NotEnoughDialog
          periodLabel={PERIOD_LABELS[popupPeriod]}
          count={counts[popupPeriod]}
          onLater={dismiss}
          onAdd={() => {
            dismiss();
            openAdd(true);
          }}
          fallbackFocusRef={selectedTabRef}
        />
      )}
      {adding && <AddMealDialog initialPeriod={selected} meals={meals} onSubmit={addMeal} onClose={closeDialog} />}
    </>
  );
}
