// 轉盤的純邏輯（Issue #13）：抽選、轉角、扇區幾何與配色。不碰 DOM、不碰亂數來源（亂數由呼叫端傳入）。

// 抽選（PRD F5、Q3）：random 回傳 [0, 1)，第 k 個索引對應的 random 區間是 [k/n, (k+1)/n)，每個索引長度皆為 1/n。
// Math.min 只擋浮點進位到 n 的極端情形，不改變上面的區間。
export function pickIndex(n: number, random: () => number): number {
  return Math.min(n - 1, Math.floor(random() * n));
}

function mod360(degrees: number): number {
  return ((degrees % 360) + 360) % 360;
}

// 第 index 格（0 起算、自 12 點順時針）的中心線角度；圓盤未旋轉時（契約 §7.4）。
export function sectorCenterAngle(n: number, index: number): number {
  return ((index + 0.5) * 360) / n;
}

// 名稱要不要翻轉 180°（設計稿 §3.3「左半圈的文字翻轉 180°，不會上下顛倒」）：以圓盤靜止時
// 該格中心線的實際位置判斷，落在左半圈（180°–360°）就翻轉。orientationDeg 是圓盤目前靜止的旋轉角度。
export function labelFlipped(n: number, index: number, orientationDeg: number): boolean {
  return mod360(sectorCenterAngle(n, index) + orientationDeg) > 180;
}

// 總轉角（設計稿 §4.2）：5 整圈（1800°）加上「從目前位置轉到結果扇區中心對準 12 點指針」的角度差（0°–360°），
// 範圍 1800° ≤ D < 2160°。currentDeg 是圓盤目前累計的旋轉角度，任意實數都可以。
export function spinDelta(n: number, index: number, currentDeg: number): number {
  const target = mod360(-((index + 0.5) * 360) / n);
  return 1800 + mod360(target - currentDeg);
}

// 扇區色（設計稿 §3.1）：依序循環；最後一格與第一格同色時，最後一格改用備用色。
const SECTOR_COLORS = ['#FED7AA', '#FDE68A', '#BBF7D0', '#BAE6FD', '#DDD6FE', '#FBCFE8'] as const;
const SECTOR_SPARE_COLOR = '#FECACA';

export function sectorColors(n: number): string[] {
  const colors: string[] = Array.from({ length: n }, (_, index) => SECTOR_COLORS[index % SECTOR_COLORS.length]);
  if (n > 1 && colors[n - 1] === colors[0]) colors[n - 1] = SECTOR_SPARE_COLOR;
  return colors;
}

// 結果出現後，未中選扇區淡化為「原色與白色 50% 混合」（設計稿 §3.1）。輸入與輸出都是 #RRGGBB。
export function mixWithWhite(hex: string): string {
  const channels = [1, 3, 5].map((start) => {
    const value = Number.parseInt(hex.slice(start, start + 2), 16);
    return Math.round((value + 255) / 2)
      .toString(16)
      .padStart(2, '0');
  });
  return `#${channels.join('').toUpperCase()}`;
}

const round3 = (value: number): number => Math.round(value * 1000) / 1000;

// 扇區的 SVG path（圓心在原點，半徑 radius；第 index 格自 12 點順時針）。座標四捨五入到小數 3 位。
// 本函式只回傳 path 的 d 屬性值（數字與指令字母），不拼任何 SVG 標記。
export function sectorPath(n: number, index: number, radius: number): string {
  const point = (degrees: number): string => {
    const radians = (degrees * Math.PI) / 180;
    return `${round3(radius * Math.sin(radians))} ${round3(-radius * Math.cos(radians))}`;
  };
  const start = (index * 360) / n;
  const end = ((index + 1) * 360) / n;
  const largeArc = end - start > 180 ? 1 : 0;
  return `M 0 0 L ${point(start)} A ${radius} ${radius} 0 ${largeArc} 1 ${point(end)} Z`;
}

// 轉盤元件以 Frame 邊長 D 為參數（設計稿 §3.3、§8.3）：圓盤直徑 = D − 20（內縮 10），
// 中心軸與指針依 D 分三級；指針伸進圓盤的深度 = 指針高 − 12。
export interface WheelMetrics {
  discDiameter: number;
  hubDiameter: number;
  pointerWidth: number;
  pointerHeight: number;
  pointerDepth: number;
}

export function wheelMetrics(d: number): WheelMetrics {
  const [hubDiameter, pointerWidth, pointerHeight] = d >= 440 ? [64, 36, 42] : d >= 320 ? [56, 30, 34] : [44, 24, 28];
  return { discDiameter: d - 20, hubDiameter, pointerWidth, pointerHeight, pointerDepth: pointerHeight - 12 };
}
