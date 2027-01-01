import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, RefObject } from 'react';
import { computeLayout } from './guide-layout';
import type { Box, GuideLayout } from './guide-layout';
import { GUIDE_STEPS, locateTarget } from './guide-steps';
import { useDialogKeys } from './use-dialog-keys';

interface OnboardingGuideProps {
  // 結束引導：startAdding 為 true 表示按了最後一步的「開始新增餐點」（呼叫端接著開啟新增表單）。
  // 略過、Esc 與開始新增餐點都記為已完成，由呼叫端負責記錄。
  onFinish: (startAdding: boolean) => void;
  // 沒有觸發元素（第一次開啟時自動顯示）時，結束後焦點回到它，也就是選中的分頁（契約 §7.1.3、§7.6）
  fallbackFocusRef: RefObject<HTMLElement | null>;
}

function px(box: Box): CSSProperties {
  return { left: box.left, top: box.top, width: box.width, height: box.height };
}

// 首次使用引導（設計稿 07–09，契約 §7.10）：3 步聚光燈。聚光區以四塊 55% 遮罩圍出（外加 3px 白框），說明卡貼著聚光目標；
// 說明卡是 role="dialog" 的對話框，背景由呼叫端加 inert，Tab 只在說明卡內循環，Esc 等同「略過引導」。
// 視窗改變大小時即時重新定位（rAF 節流）、停在同一步；重新定位只讀 DOM 版面，不呼叫任何 IPC、不改變完成狀態（Issue #21 S-2）。
export function OnboardingGuide({ onFinish, fallbackFocusRef }: OnboardingGuideProps) {
  const [step, setStep] = useState(0);
  const [layout, setLayout] = useState<GuideLayout | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const primaryRef = useRef<HTMLButtonElement>(null);
  // 開啟當下取得焦點的元素（頁首「操作引導」）；第一次自動顯示時沒有，這時是 body
  const opener = useRef(document.activeElement as HTMLElement);
  // 按「開始新增餐點」時，焦點由接著開啟的新增表單接手，不還給觸發元素
  const handOffFocus = useRef(false);
  const bodyId = useId();
  const current = GUIDE_STEPS[step];
  const last = step === GUIDE_STEPS.length - 1;

  const finish = useCallback(
    (startAdding: boolean) => {
      handOffFocus.current = startAdding;
      onFinish(startAdding);
    },
    [onFinish],
  );
  const skip = useCallback(() => finish(false), [finish]);

  // 依當下版面重算聚光與說明卡的位置：目標跑出可視範圍時先捲到畫面中央再量
  const reposition = useCallback(() => {
    const { element, box } = locateTarget(current.target);
    const root = document.documentElement;
    const viewport = { width: root.clientWidth, height: root.clientHeight };
    const before = box();
    if (before.top < 0 || before.top + before.height > viewport.height) element.scrollIntoView({ block: 'center' });
    const card = cardRef.current as HTMLDivElement;
    setLayout(computeLayout(box(), viewport, card.getBoundingClientRect().height));
  }, [current]);

  // 進入每一步（內容換了）：在畫面繪出之前先量好位置，說明卡不會先出現在錯的地方
  useLayoutEffect(() => {
    reposition();
  }, [reposition]);

  // 每步顯示時焦點在該步的主要按鈕（契約 §7.10：第 1、2 步「下一步」，第 3 步「開始新增餐點」）
  useEffect(() => {
    (primaryRef.current as HTMLButtonElement).focus();
  }, [step]);

  // 視窗改變大小：rAF 節流，一個畫面最多重算一次
  useEffect(() => {
    let frame = 0;
    function onResize() {
      if (frame !== 0) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        reposition();
      });
    }
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      cancelAnimationFrame(frame);
    };
  }, [reposition]);

  // 結束後把焦點還給觸發元素；它已經不在（或根本沒有）時回到選中的分頁。按「開始新增餐點」時由新增表單接手焦點。
  useEffect(() => {
    const target = opener.current;
    // 引導顯示期間選中的分頁不會變（背景 inert），所以開啟當下記下來就是結束時要回去的那一個
    const fallback = fallbackFocusRef.current as HTMLElement;
    return () => {
      if (handOffFocus.current) return;
      // 整個畫面一起卸載時兩者都已脫離文件，focus() 不會有任何作用
      (target !== document.body && target.isConnected ? target : fallback).focus();
    };
  }, [fallbackFocusRef]);

  useDialogKeys(cardRef, skip);

  const cardStyle: CSSProperties =
    layout === null
      ? { visibility: 'hidden' }
      : ({ left: layout.card.left, top: layout.card.top, width: layout.card.width, '--arrow-left': `${layout.arrowLeft}px` } as CSSProperties);

  return (
    <div className="guide-layer">
      {layout !== null && (
        <>
          <div className="guide-mask" style={px(layout.masks.top)} />
          <div className="guide-mask" style={px(layout.masks.bottom)} />
          <div className="guide-mask" style={px(layout.masks.left)} />
          <div className="guide-mask" style={px(layout.masks.right)} />
          <div className="guide-spot" style={px(layout.spot)} />
        </>
      )}
      <div
        ref={cardRef}
        className="guide-card"
        role="dialog"
        aria-modal="true"
        aria-label="操作引導"
        aria-describedby={bodyId}
        data-placement={layout?.card.placement}
        style={cardStyle}
      >
        <div className="guide-card-header">
          <span className="guide-pill">{`${step + 1}／${GUIDE_STEPS.length}`}</span>
          <h2 className="guide-title">{current.title}</h2>
        </div>
        <p id={bodyId} className="guide-body">
          {current.body}
        </p>
        <div className="guide-footer">
          <button type="button" className="guide-skip" onClick={skip}>
            略過引導
          </button>
          <div className="guide-actions">
            {step > 0 && (
              <button key="prev" type="button" className="control" onClick={() => setStep(step - 1)}>
                上一步
              </button>
            )}
            {last ? (
              <button key="start" ref={primaryRef} type="button" className="control control-primary" onClick={() => finish(true)}>
                開始新增餐點
              </button>
            ) : (
              <button key="next" ref={primaryRef} type="button" className="control control-primary" onClick={() => setStep(step + 1)}>
                下一步
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
