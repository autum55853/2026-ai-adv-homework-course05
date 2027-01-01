import { useCallback, useRef, useState } from 'react';
import { MIN_MEALS_PER_PERIOD } from '../shared/period';
import type { Period } from '../shared/period';

interface NotEnoughPopup {
  // 目前開著的不足彈窗是哪個時段；null 代表沒有彈窗
  open: Period | null;
  // 規則 1（設計 §4.4）：開啟時停在、或使用者切到時段 period，當下有 count 個餐點。
  // 這次開啟期間該時段還沒跳過窗、且不足 3 個才跳；已經足夠不算跳過，之後變成不足再到達仍會跳一次。
  arrive: (period: Period, count: number) => void;
  // 規則 2：儲存編輯、確認刪除、撞名儲存造成目前時段不足時直接跳窗，不受「只跳一次」限制
  // （呼叫端是 #16、#17、#18；判斷「操作前 ≥ 3、操作後 < 3」由它們負責）。
  show: (period: Period) => void;
  // 不跳窗、只記下「這次開啟已經提示過 period」：首次使用引導已經說明過目前時段，引導結束不再為它跳窗（設計 §4.4 例外）。
  markSeen: (period: Period) => void;
  dismiss: () => void;
}

// 不足 3 個彈窗的出現時機。「這次開啟」＝App 行程的一次生命週期，已跳過窗的時段只記在記憶體裡，不寫入磁碟。
// 跳過窗的時段不分是規則 1 還是規則 2 跳出的，一律算「這次開啟已跳過窗」。
export function useNotEnoughPopup(): NotEnoughPopup {
  const [open, setOpen] = useState<Period | null>(null);
  const popped = useRef(new Set<Period>());

  const show = useCallback((period: Period) => {
    popped.current.add(period);
    setOpen(period);
  }, []);

  const arrive = useCallback(
    (period: Period, count: number) => {
      if (count < MIN_MEALS_PER_PERIOD && !popped.current.has(period)) show(period);
    },
    [show],
  );

  const markSeen = useCallback((period: Period) => {
    popped.current.add(period);
  }, []);

  const dismiss = useCallback(() => setOpen(null), []);

  return { open, arrive, show, markSeen, dismiss };
}
