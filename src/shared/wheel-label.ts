// 扇區名稱寫不寫得下、名稱標籤放在哪裡的純邏輯（Issue #15；docs/design/README.md §8.5）。
// 不碰 DOM：文字寬度由呼叫端量好再傳進來。
import { sectorCenterAngle, wheelMetrics } from './wheel';

// 字級（規則 1）：N ≤ 12 → D ≥ 440 用 16px，否則 14px；13 ≤ N ≤ 24 → 13px；N ≥ 25 一律不寫字（null）
export function sectorFontPx(n: number, d: number): number | null {
  if (n >= 25) return null;
  if (n >= 13) return 13;
  return d >= 440 ? 16 : 14;
}

export interface LabelRadii {
  // 文字起點半徑 r0 與終點半徑 r1（自圓心量起）
  start: number;
  end: number;
}

// 文字的起訖半徑（規則 2、3）：起點 r0 = max(h + 8, 0.65 × 字級 ÷ sin(π / N))——保證扇區在起點處的寬度至少 1.3 倍字級，
// h 為中心軸半徑；終點 r1 = R − p − 6，R 為圓盤半徑、p 為指針伸進圓盤的深度。n 須 ≥ 2（不足 3 個時轉盤是虛線佔位，不會來量）。
export function labelRadii(d: number, n: number, fontPx: number): LabelRadii {
  const metrics = wheelMetrics(d);
  const start = Math.max(metrics.hubDiameter / 2 + 8, (0.65 * fontPx) / Math.sin(Math.PI / n));
  const end = metrics.discDiameter / 2 - metrics.pointerDepth - 6;
  return { start, end };
}

// 可用長度 L = r1 − r0
export function labelSpan(d: number, n: number, fontPx: number): number {
  const { start, end } = labelRadii(d, n, fontPx);
  return end - start;
}

// 整個轉盤一起判斷（規則 4）：每一個名稱都 ≤ L 才寫字，只要一個放不下，整個轉盤都不寫字
export function labelsFit(widths: readonly number[], span: number): boolean {
  return widths.every((width) => width <= span);
}

// 鍵盤檢視（設計稿 §8.5「鍵盤」、U-01）：依按鍵與目前選中的扇區（null＝未選）回傳下一個要選的扇區；不是檢視用的按鍵回傳 null。
// Home／End 一定是第一個／最後一個；←／↑ 上一個、→／↓ 下一個（順時針），到頭循環；未選時第一次按 →／↓ 選第 1 個、←／↑ 選第 N 個。
export function nextSector(key: string, current: number | null, count: number): number | null {
  switch (key) {
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    case 'ArrowRight':
    case 'ArrowDown':
      return current === null ? 0 : (current + 1) % count;
    case 'ArrowLeft':
    case 'ArrowUp':
      return current === null ? count - 1 : (current + count - 1) % count;
    default:
      return null;
  }
}

export interface TagBox {
  width: number;
  height: number;
}

// 標籤離圓心的起始距離比例（0.62R）、壓到中心軸時的淨空（h + 4）、與轉盤舞台邊緣的留白
const TAG_RADIUS_RATIO = 0.62;
const HUB_CLEARANCE = 4;
const STAGE_MARGIN = 8;

// 名稱標籤的中心座標（以轉盤 Frame 左上角為原點）：放在第 index 格的中線上、距圓心 0.62R，文字不旋轉；
// 標籤方塊若碰到中心軸（半徑 h + 4）就沿中線往外推；最後整個方塊限制在 Frame 內、四邊各留 8px。
// rotationDeg 是圓盤目前的旋轉角度（中線跟著圓盤轉）。
export function tagCenter(d: number, n: number, index: number, rotationDeg: number, box: TagBox): { x: number; y: number } {
  const metrics = wheelMetrics(d);
  const discRadius = metrics.discDiameter / 2;
  const clearance = metrics.hubDiameter / 2 + HUB_CLEARANCE;
  const radians = ((sectorCenterAngle(n, index) + rotationDeg) * Math.PI) / 180;
  const along = (radius: number): { x: number; y: number } => ({ x: radius * Math.sin(radians), y: -radius * Math.cos(radians) });
  // 方塊到圓心的最短距離（圓心在方塊內時為 0）
  const gap = (radius: number): number => {
    const { x, y } = along(radius);
    return Math.hypot(Math.max(Math.abs(x) - box.width / 2, 0), Math.max(Math.abs(y) - box.height / 2, 0));
  };

  // 半徑越大方塊離圓心越遠，所以一定會停；推出界的部分由下面的舞台限制拉回來
  let radius = TAG_RADIUS_RATIO * discRadius;
  while (gap(radius) < clearance) radius += 1;

  const { x, y } = along(radius);
  const clamp = (value: number, size: number): number => Math.min(Math.max(value, STAGE_MARGIN + size / 2), d - STAGE_MARGIN - size / 2);
  return { x: clamp(d / 2 + x, box.width), y: clamp(d / 2 + y, box.height) };
}
