import { UtensilsCrossed } from 'lucide-react';
import type { TransitionEvent } from 'react';
import { MIN_MEALS_PER_PERIOD } from '../shared/period';
import { labelFlipped, mixWithWhite, sectorCenterAngle, sectorColors, sectorPath, wheelMetrics } from '../shared/wheel';

// 外圈 5px、扇區框 2px、結果扇區框 5px（設計稿 §3.3）
const RING_WIDTH = 5;
const SECTOR_STROKE = 2;
// 扇區名稱：16px、字重 500、一行高 24（設計稿 §3.3，D = 480 且 N ≤ 12；13 個以上的分級與不寫字屬 #15）
const LABEL_HEIGHT = 24;
export const MAX_LABELLED_SECTORS = 12;

interface WheelProps {
  // Frame 邊長 D（border-box D×D，契約 §7.4）
  size: number;
  periodLabel: string;
  // 目前時段勾選的餐點名稱，依建立順序（自 12 點順時針）
  names: readonly string[];
  // 圓盤目前（轉動中是目標）的累計旋轉角度
  deg: number;
  // 決定名稱正反的靜止角度：轉動中維持起轉時的角度，停下後才依停下的位置重新判斷
  orientationDeg: number;
  spinning: boolean;
  // 結果扇區的索引；null 表示沒有結果
  highlight: number | null;
  onSpinEnd: () => void;
}

// 轉盤（設計稿 03a–03d、04；契約 §7.4）。只有圓盤（扇區＋名稱）會轉；指針、中心軸、外圈陰影固定。
// 扇區用 SVG path 畫（座標由數字算出，不拼 SVG 標記），名稱是圓盤內的 DOM 文字節點（SEC-D #9）。
// 不足 3 個畫虛線圓形佔位（沒有圓盤、扇區與名稱），中央餐具圖示與「〇〇目前 K 個餐點」（#14，設計稿 10、12）。
export function Wheel({ size, periodLabel, names, deg, orientationDeg, spinning, highlight, onSpinEnd }: WheelProps) {
  const count = names.length;
  const placeholder = count < MIN_MEALS_PER_PERIOD;
  const metrics = wheelMetrics(size);
  const discRadius = metrics.discDiameter / 2;
  const sectorRadius = discRadius - RING_WIDTH;
  const colors = sectorColors(count);

  // 名稱沿半徑排列：自中心軸外 12px 起，到指針伸進圓盤的深度內側 6px 止
  const labelStart = metrics.hubDiameter / 2 + 12;
  const labelLength = discRadius - metrics.pointerDepth - 6 - labelStart;

  function handleTransitionEnd(event: TransitionEvent<HTMLDivElement>) {
    // 扇區淡化的 transition 也會冒泡到圓盤上，只有圓盤自己的 transform 結束才算轉完
    if (event.target === event.currentTarget && event.propertyName === 'transform') onSpinEnd();
  }

  return (
    <div
      className="wheel"
      role="group"
      aria-roledescription="轉盤"
      aria-label={`${periodLabel}轉盤，${count} 個餐點`}
      tabIndex={-1}
      style={{ width: size, height: size }}
    >
      <div className={placeholder ? 'wheel-shadow wheel-shadow-muted' : 'wheel-shadow'} style={{ width: metrics.discDiameter, height: metrics.discDiameter }} />
      {placeholder ? (
        // 虛線圓形佔位（設計稿 10、12）：文字與根元素的 aria-label 同義，所以對輔助科技隱藏，避免唸兩次
        <div className="wheel-empty" aria-hidden="true" style={{ width: metrics.discDiameter, height: metrics.discDiameter }}>
          <p className="wheel-empty-text">{`${periodLabel}目前 ${count} 個餐點`}</p>
        </div>
      ) : (
        <div
          className={spinning ? 'wheel-disc wheel-disc-spinning' : 'wheel-disc'}
          aria-hidden="true"
          style={{ width: metrics.discDiameter, height: metrics.discDiameter, transform: `rotate(${deg}deg)` }}
          onTransitionEnd={handleTransitionEnd}
        >
          <svg
            className="wheel-sectors"
            viewBox={`${-sectorRadius} ${-sectorRadius} ${sectorRadius * 2} ${sectorRadius * 2}`}
            width={sectorRadius * 2}
            height={sectorRadius * 2}
          >
            {colors.map((color, index) => (
              <path
                key={index}
                className="wheel-sector"
                d={sectorPath(count, index, sectorRadius)}
                strokeWidth={SECTOR_STROKE}
                style={{ fill: highlight === null || highlight === index ? color : mixWithWhite(color) }}
              />
            ))}
            {highlight !== null && <path className="wheel-sector-highlight" d={sectorPath(count, highlight, sectorRadius)} />}
          </svg>
          {count <= MAX_LABELLED_SECTORS &&
            names.map((name, index) => {
              const flipped = labelFlipped(count, index, orientationDeg);
              return (
                <div
                  key={index}
                  data-testid="wheel-sector-label"
                  data-sector-index={index}
                  className={flipped ? 'wheel-label wheel-label-flipped' : 'wheel-label'}
                  style={{
                    width: labelLength,
                    height: LABEL_HEIGHT,
                    // 先把方塊中心移到半徑中點、繞自己中心翻轉，再整個繞圓心轉到該格的中心線
                    transform: `rotate(${sectorCenterAngle(count, index) - 90}deg) translateX(${labelStart + labelLength / 2}px) rotate(${flipped ? 180 : 0}deg) translateX(${-labelLength / 2}px)`,
                  }}
                >
                  {name}
                </div>
              );
            })}
        </div>
      )}
      <svg
        className={placeholder ? 'wheel-pointer wheel-pointer-muted' : 'wheel-pointer'}
        aria-hidden="true"
        width={metrics.pointerWidth}
        height={metrics.pointerHeight}
        style={{ left: (size - metrics.pointerWidth) / 2, top: 10 + metrics.pointerDepth - metrics.pointerHeight }}
      >
        <polygon points={`1,1 ${metrics.pointerWidth - 1},1 ${metrics.pointerWidth / 2},${metrics.pointerHeight - 1}`} />
      </svg>
      <div className={placeholder ? 'wheel-hub wheel-hub-muted' : 'wheel-hub'} style={{ width: metrics.hubDiameter, height: metrics.hubDiameter }}>
        <UtensilsCrossed aria-hidden="true" size={metrics.hubDiameter / 2} strokeWidth={2} />
      </div>
    </div>
  );
}
