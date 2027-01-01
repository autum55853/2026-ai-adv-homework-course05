import { UtensilsCrossed } from 'lucide-react';
import { useState } from 'react';
import type { KeyboardEvent, MouseEvent, TransitionEvent } from 'react';
import { MIN_MEALS_PER_PERIOD } from '../shared/period';
import { labelFlipped, mixWithWhite, sectorCenterAngle, sectorColors, sectorPath, wheelMetrics } from '../shared/wheel';
import { labelRadii, labelsFit, nextSector, sectorFontPx, tagCenter } from '../shared/wheel-label';
import { measureTextWidth } from './text-measure';
import { useFontsLoaded } from './use-fonts-loaded';

// 外圈 5px、扇區框 2px、結果扇區框 5px、被指到（滑鼠或鍵盤）的扇區框 4px（設計稿 §3.3、§8.5）
const RING_WIDTH = 5;
const SECTOR_STROKE = 2;
const SECTOR_PICKED_STROKE = 4;
// 扇區名稱：字重 500、一行高 24（設計稿 §3.3；字級與起訖位置依 §8.5 的判斷規則）
const LABEL_HEIGHT = 24;
const LABEL_WEIGHT = 500;
// 名稱標籤（設計稿 §8.5、稿 31、43）：名稱 15px 粗體、行高 22、內距 6×10；鍵盤模式第二行提示 13px
const TAG_NAME_PX = 15;
const TAG_NAME_WEIGHT = 700;
const TAG_HINT_PX = 13;
const TAG_HINT_WEIGHT = 500;
const TAG_LINE_HEIGHT = 22;
const TAG_PAD_X = 10;
const TAG_PAD_Y = 6;

interface WheelProps {
  // Frame 邊長 D（border-box D×D，契約 §7.4）
  size: number;
  periodLabel: string;
  // 目前時段勾選的餐點名稱，依建立順序（自 12 點順時針）。名稱或時段換了，呼叫端要換 key，滑鼠與鍵盤的檢視狀態才會重來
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

// 寫得下字時名稱的排法：字級、起點半徑、可用長度
interface LabelLayout {
  fontPx: number;
  start: number;
  span: number;
}

// 寫不寫得下（設計稿 §8.5 規則 1–4）：整個轉盤一起判斷，N ≥ 25 或任何一個名稱放不下就整個不寫字（null）。
// 寬度以 canvas measureText 量（字型載入完成後會重繪再量一次，見 useFontsLoaded）。
function labelLayout(names: readonly string[], size: number): LabelLayout | null {
  const fontPx = sectorFontPx(names.length, size);
  if (fontPx === null) return null;
  const { start, end } = labelRadii(size, names.length, fontPx);
  const span = end - start;
  const widths = names.map((name) => measureTextWidth(name, fontPx, LABEL_WEIGHT));
  return labelsFit(widths, span) ? { fontPx, start, span } : null;
}

// 不寫字時被指到的扇區：滑鼠或鍵盤（只有鍵盤才有第二行提示與朗讀）
interface Picked {
  index: number;
  keyboard: boolean;
}

// 轉盤（設計稿 03a–03d、04；契約 §7.4）。只有圓盤（扇區＋名稱）會轉；指針、中心軸、外圈陰影固定。
// 扇區用 SVG path 畫（座標由數字算出，不拼 SVG 標記），名稱是圓盤內的 DOM 文字節點（SEC-D #9）。
// 不足 3 個畫虛線圓形佔位（沒有圓盤、扇區與名稱），中央餐具圖示與「〇〇目前 K 個餐點」（#14，設計稿 10、12）。
// 寫不下字時（#15）整個轉盤都不寫字，改由滑鼠移到扇區上、或用鍵盤方向鍵查看名稱（半透明標籤，文字一律以文字節點呈現）。
export function Wheel({ size, periodLabel, names, deg, orientationDeg, spinning, highlight, onSpinEnd }: WheelProps) {
  const count = names.length;
  const placeholder = count < MIN_MEALS_PER_PERIOD;
  const metrics = wheelMetrics(size);
  const discRadius = metrics.discDiameter / 2;
  const sectorRadius = discRadius - RING_WIDTH;
  const colors = sectorColors(count);
  const [picked, setPicked] = useState<Picked | null>(null);

  useFontsLoaded(names.join(''));
  const layout = placeholder ? null : labelLayout(names, size);
  // 只有不寫字的轉盤才能用滑鼠與鍵盤查看名稱；轉動中不偵測游標、標籤一律隱藏，停下後才恢復
  const viewable = !placeholder && layout === null;
  const interactive = viewable && !spinning;
  // 轉動開始時清掉舊的選取（停下後圓盤已轉到別處，舊的扇區不再是游標下的那個）
  if (spinning && picked !== null) setPicked(null);
  const shown = interactive ? picked : null;

  function handleTransitionEnd(event: TransitionEvent<HTMLDivElement>) {
    // 扇區淡化的 transition 也會冒泡到圓盤上，只有圓盤自己的 transform 結束才算轉完
    if (event.target === event.currentTarget && event.propertyName === 'transform') onSpinEnd();
  }

  // 游標進入扇區立即顯示該扇區的名稱；移到中心軸、指針、外圈或別處就隱藏
  function handleMouseOver(event: MouseEvent<HTMLDivElement>) {
    if (!interactive) return;
    const sector = (event.target as Element).getAttribute('data-sector');
    setPicked(sector === null ? null : { index: Number(sector), keyboard: false });
  }

  // 方向鍵：剛取得焦點時不選任何扇區；已有選取（含滑鼠指到的）就從它接著走，到頭循環。Enter／Space 不處理，不會轉盤。
  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!interactive) return;
    const next = nextSector(event.key, picked === null ? null : picked.index, count);
    if (next === null) return;
    event.preventDefault();
    setPicked({ index: next, keyboard: true });
  }

  // 標籤：名稱（鍵盤模式另有第二行「k／N・← → 切換」）；位置與大小以同一套字型量測
  let tag = null;
  if (shown !== null) {
    const name = names[shown.index];
    const hint = `${shown.index + 1}／${count}・← → 切換`;
    const textWidth = Math.max(
      measureTextWidth(name, TAG_NAME_PX, TAG_NAME_WEIGHT),
      shown.keyboard ? measureTextWidth(hint, TAG_HINT_PX, TAG_HINT_WEIGHT) : 0,
    );
    const box = { width: textWidth + TAG_PAD_X * 2, height: TAG_PAD_Y * 2 + TAG_LINE_HEIGHT * (shown.keyboard ? 2 : 1) };
    const center = tagCenter(size, count, shown.index, deg, box);
    tag = (
      <div data-testid="wheel-name-tag" className="wheel-name-tag" aria-hidden="true" style={{ left: center.x, top: center.y }}>
        {name}
        {shown.keyboard && <span className="wheel-name-tag-hint">{hint}</span>}
      </div>
    );
  }

  return (
    <div
      className="wheel"
      role="group"
      aria-roledescription="轉盤"
      aria-label={`${periodLabel}轉盤，${count} 個餐點${viewable ? '，用左右方向鍵查看名稱' : ''}`}
      tabIndex={interactive ? 0 : -1}
      style={{ width: size, height: size }}
      onMouseOver={handleMouseOver}
      onMouseLeave={() => setPicked(null)}
      onMouseDown={() => setPicked(null)}
      onKeyDown={handleKeyDown}
      onBlur={() => setPicked(null)}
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
                data-sector={index}
                d={sectorPath(count, index, sectorRadius)}
                strokeWidth={SECTOR_STROKE}
                style={{ fill: highlight === null || highlight === index ? color : mixWithWhite(color) }}
              />
            ))}
            {highlight !== null && <path className="wheel-sector-highlight" d={sectorPath(count, highlight, sectorRadius)} />}
            {/* 被指到的扇區框線 2 → 4px：疊在上面才不會被相鄰扇區的框線蓋住；結果扇區已是 5px，不再疊 */}
            {shown !== null && shown.index !== highlight && (
              <path className="wheel-sector-picked" d={sectorPath(count, shown.index, sectorRadius)} strokeWidth={SECTOR_PICKED_STROKE} />
            )}
          </svg>
          {layout !== null &&
            names.map((name, index) => {
              const flipped = labelFlipped(count, index, orientationDeg);
              return (
                <div
                  key={index}
                  data-testid="wheel-sector-label"
                  data-sector-index={index}
                  className={flipped ? 'wheel-label wheel-label-flipped' : 'wheel-label'}
                  style={{
                    width: layout.span,
                    height: LABEL_HEIGHT,
                    fontSize: layout.fontPx,
                    // 先把方塊中心移到起訖半徑的中點、繞自己中心翻轉，再整個繞圓心轉到該格的中心線
                    transform: `rotate(${sectorCenterAngle(count, index) - 90}deg) translateX(${layout.start + layout.span / 2}px) rotate(${flipped ? 180 : 0}deg) translateX(${-layout.span / 2}px)`,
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
      {tag}
      {/* 鍵盤檢視的朗讀（與結果朗讀各自獨立）：只有用鍵盤選到時才寫入；剛取得焦點時是空的，只會朗讀轉盤的 aria-label */}
      <p className="visually-hidden" aria-live="polite">
        {shown !== null && shown.keyboard ? `第 ${shown.index + 1} 個，共 ${count} 個：${names[shown.index]}` : ''}
      </p>
    </div>
  );
}
