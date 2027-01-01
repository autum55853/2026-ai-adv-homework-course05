// @vitest-environment jsdom
import { act, createElement } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { Wheel } from '../../src/renderer/Wheel';
import type { Mounted } from './support/render';
import { blur, endTransition, focus, keydown, mount, mouseDown, mouseOut, mouseOver } from './support/render';

let mounted: Mounted | undefined;

afterEach(async () => {
  await mounted?.unmount();
  mounted = undefined;
});

interface Options {
  size?: number;
  periodLabel?: string;
  names?: string[];
  deg?: number;
  orientationDeg?: number;
  spinning?: boolean;
  highlight?: number | null;
  onSpinEnd?: () => void;
}

async function mountWheel(options: Options = {}) {
  mounted = await mount(
    createElement(Wheel, {
      size: options.size ?? 480,
      periodLabel: options.periodLabel ?? '午餐',
      names: options.names ?? ['牛肉麵', '滷肉飯', '排骨飯'],
      deg: options.deg ?? 0,
      orientationDeg: options.orientationDeg ?? 0,
      spinning: options.spinning ?? false,
      highlight: options.highlight ?? null,
      onSpinEnd: options.onSpinEnd ?? (() => undefined),
    }),
  );
  const container = mounted.container;
  return {
    container,
    root: container.querySelector('[aria-roledescription="轉盤"]') as HTMLElement,
    disc: container.querySelector('.wheel-disc') as HTMLElement,
    labels: Array.from(container.querySelectorAll<HTMLElement>('[data-testid="wheel-sector-label"]')),
    sectors: Array.from(container.querySelectorAll<SVGPathElement>('.wheel-sector')),
    highlight: container.querySelector('.wheel-sector-highlight'),
  };
}

// jsdom 把 style 的十六進位色換成 rgb()
function rgb(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16));
  return `rgb(${r}, ${g}, ${b})`;
}

test('轉盤根元素：role=group、aria-roledescription=轉盤、border-box 為 D×D，寫字模式不可聚焦（tabindex=-1）', async () => {
  const { root } = await mountWheel();
  expect(root.getAttribute('role')).toBe('group');
  expect(root.getAttribute('aria-roledescription')).toBe('轉盤');
  expect(root.getAttribute('aria-label')).toBe('午餐轉盤，3 個餐點');
  expect(root.getAttribute('tabindex')).toBe('-1');
  expect(root.style.width).toBe('480px');
  expect(root.style.height).toBe('480px');
});

test('aria-label 為「〇〇轉盤，N 個餐點」，不含方向鍵提示，餐點數即時跟著名稱數量', async () => {
  const { root } = await mountWheel({ periodLabel: '早餐', names: ['蛋餅', '飯糰', '三明治', '燒餅'] });
  expect(root.getAttribute('aria-label')).toBe('早餐轉盤，4 個餐點');
  expect(root.getAttribute('aria-label')).not.toContain('用左右方向鍵查看名稱');
});

test('扇區名稱是圓盤內的 DOM 文字節點：data-testid、data-sector-index 依建立順序，16px、字重 500', async () => {
  const { labels, disc } = await mountWheel({ names: ['蛋餅', '飯糰', '三明治'] });
  expect(labels.map((label) => label.textContent)).toEqual(['蛋餅', '飯糰', '三明治']);
  expect(labels.map((label) => label.getAttribute('data-sector-index'))).toEqual(['0', '1', '2']);
  expect(labels.every((label) => label.firstChild?.nodeType === Node.TEXT_NODE && label.childNodes.length === 1)).toBe(true);
  expect(labels.every((label) => disc.contains(label))).toBe(true);
  expect(labels.every((label) => label.querySelector('svg, canvas') === null)).toBe(true);
});

test('每個名稱方塊寬度固定（可用長度 L）、高 24，中心落在起訖半徑的中點；左半圈翻轉 180°', async () => {
  const { labels } = await mountWheel({ names: ['蛋餅', '飯糰', '三明治'] });
  // D = 480、N = 3、16px（設計稿 §8.5）：圓盤半徑 230，中心軸半徑 32 → 起點 max(32 + 8, 0.65 × 16 ÷ sin 60° = 12) = 40；
  // 指針深度 30 → 終點 230 − 30 − 6 = 194；L = 154，中點半徑 117
  expect(labels.map((label) => [label.style.width, label.style.height, label.style.fontSize])).toEqual([
    ['154px', '24px', '16px'],
    ['154px', '24px', '16px'],
    ['154px', '24px', '16px'],
  ]);
  expect(labels.map((label) => label.style.transform)).toEqual([
    'rotate(-30deg) translateX(117px) rotate(0deg) translateX(-77px)', // 中心線 60°
    'rotate(90deg) translateX(117px) rotate(0deg) translateX(-77px)', // 180°：邊界不翻轉
    'rotate(210deg) translateX(117px) rotate(180deg) translateX(-77px)', // 300°：左半圈
  ]);
  expect(labels.map((label) => label.classList.contains('wheel-label-flipped'))).toEqual([false, false, true]);
});

test('名稱正反依 orientationDeg 判斷：轉動中用起轉角度，停下後才依停下的位置重新判斷', async () => {
  const { labels } = await mountWheel({ names: ['蛋餅', '飯糰', '三明治'], deg: 2100, orientationDeg: 0, spinning: true });
  expect(labels.map((label) => label.classList.contains('wheel-label-flipped'))).toEqual([false, false, true]);
  await mounted?.unmount();
  const stopped = await mountWheel({ names: ['蛋餅', '飯糰', '三明治'], deg: 2100, orientationDeg: 2100 });
  // 2100 mod 360 = 300：中心線移到 0°、120°、240°
  expect(stopped.labels.map((label) => label.classList.contains('wheel-label-flipped'))).toEqual([false, false, true]);
  await mounted?.unmount();
  const other = await mountWheel({ names: ['蛋餅', '飯糰', '三明治'], deg: 1980, orientationDeg: 1980 });
  // 1980 mod 360 = 180：中心線移到 240°、0°、120°
  expect(other.labels.map((label) => label.classList.contains('wheel-label-flipped'))).toEqual([true, false, false]);
});

const numbered = (count: number, prefix = '餐點') => Array.from({ length: count }, (_, i) => `${prefix}${String(i + 1).padStart(2, '0')}`);

test('字級依 N 分級：12 個以下 16px、13–24 個 13px（設計稿 §8.5 規則 1），名稱都寫在扇區上', async () => {
  const twelve = await mountWheel({ names: numbered(12) });
  expect(twelve.labels).toHaveLength(12);
  expect(twelve.labels.every((label) => label.style.fontSize === '16px')).toBe(true);
  await mounted?.unmount();
  const thirteen = await mountWheel({ names: numbered(13) });
  expect(thirteen.labels).toHaveLength(13);
  expect(thirteen.labels.every((label) => label.style.fontSize === '13px')).toBe(true);
  await mounted?.unmount();
  const twentyFour = await mountWheel({ names: numbered(24) });
  expect(twentyFour.labels).toHaveLength(24);
  expect(twentyFour.labels.every((label) => label.style.fontSize === '13px')).toBe(true);
  expect(twentyFour.sectors).toHaveLength(24);
});

test('D 小於 440 時 12 個以下改用 14px；文字起點與可用長度隨 N 與 D 變（驗算表 D 400／N 12 → L 126）', async () => {
  const { labels } = await mountWheel({ size: 400, names: numbered(12) });
  expect(labels.every((label) => label.style.fontSize === '14px')).toBe(true);
  // D 400：R = 190、h = 28（起點 36）、p = 22（終點 162）→ L = 126，中點半徑 99
  expect(labels[0].style.width).toBe('126px');
  expect(labels[0].style.transform).toBe('rotate(-75deg) translateX(99px) rotate(0deg) translateX(-63px)');
});

test('13–24 個：文字起點依 0.65 × 字級 ÷ sin(π/N) 往外移（N 20、13px → 起點 54.02、L 139.98）', async () => {
  const { labels } = await mountWheel({ names: numbered(20) });
  expect(Number.parseFloat(labels[0].style.width)).toBeCloseTo(194 - (0.65 * 13) / Math.sin(Math.PI / 20), 3);
});

test('整個轉盤一起判斷：只要有一個名稱放不下（16px 的 10 個字 160 > L 153.8），整個轉盤都不寫字', async () => {
  const names = [...numbered(11), '十個字的餐點名稱很長喔'.slice(0, 10)];
  expect([...names[11]]).toHaveLength(10);
  const { labels, sectors, root } = await mountWheel({ names });
  expect(labels).toHaveLength(0);
  expect(sectors).toHaveLength(12);
  expect(root.getAttribute('aria-label')).toBe('午餐轉盤，12 個餐點，用左右方向鍵查看名稱');
  await mounted?.unmount();
  // 8 個字 128 ≤ 153.8：寫得下
  const fits = await mountWheel({ names: [...numbered(11), '八個字的餐點名稱'] });
  expect(fits.labels).toHaveLength(12);
});

test('可用長度依當下的 D 判斷：同一組名稱在 D 439（14px、L 145.5）寫得下 10 個字、寫不下 11 個字', async () => {
  // 量測替身的字寬 = 字級 × 字數（tests/unit/support/dom-stubs.ts）：10 個字 140 ≤ 145.5、11 個字 154 > 145.5
  const ten = await mountWheel({ size: 439, names: [...numbered(11), '十個字的餐點名稱很長'] });
  expect(ten.labels).toHaveLength(12);
  await mounted?.unmount();
  const eleven = await mountWheel({ size: 439, names: [...numbered(11), '十一個字的餐點名稱很長喔'.slice(0, 11)] });
  expect(eleven.labels).toHaveLength(0);
  await mounted?.unmount();
  // D 480（16px、L 153.8）：9 個字 144 寫得下
  const nine = await mountWheel({ names: [...numbered(11), '九個字的餐點名稱呀'] });
  expect(nine.labels).toHaveLength(12);
});

test('25 個以上一律不寫字（與名稱長短無關），扇區仍畫出', async () => {
  const { labels, sectors, root } = await mountWheel({ names: numbered(25, 'A') });
  expect(labels).toHaveLength(0);
  expect(sectors).toHaveLength(25);
  expect(root.getAttribute('aria-label')).toBe('午餐轉盤，25 個餐點，用左右方向鍵查看名稱');
});

test('aria-label 與 tabindex：寫得下字時不可聚焦、不提方向鍵；不寫字時是 Tab 停駐點並提示方向鍵；轉動中不可聚焦', async () => {
  const writing = await mountWheel({ names: numbered(12) });
  expect(writing.root.getAttribute('aria-label')).toBe('午餐轉盤，12 個餐點');
  expect(writing.root.getAttribute('tabindex')).toBe('-1');
  await mounted?.unmount();
  const silent = await mountWheel({ names: numbered(30) });
  expect(silent.root.getAttribute('aria-label')).toBe('午餐轉盤，30 個餐點，用左右方向鍵查看名稱');
  expect(silent.root.getAttribute('tabindex')).toBe('0');
  expect(silent.root.getAttribute('role')).toBe('group');
  await mounted?.unmount();
  const spinning = await mountWheel({ names: numbered(30), spinning: true });
  expect(spinning.root.getAttribute('tabindex')).toBe('-1');
  expect(spinning.root.getAttribute('aria-label')).toBe('午餐轉盤，30 個餐點，用左右方向鍵查看名稱');
});

// ---- 不寫字時用滑鼠查看（設計稿 §8.5、稿 31） ----

const tagOf = (container: HTMLElement) => container.querySelector<HTMLElement>('[data-testid="wheel-name-tag"]');
const sectorAt = (container: HTMLElement, index: number) => container.querySelector<SVGPathElement>(`.wheel-sector[data-sector="${index}"]`) as SVGPathElement;
const announcer = (container: HTMLElement) => container.querySelector('[aria-live="polite"]');

test('滑鼠移到扇區上：立即顯示該扇區的名稱標籤（純文字、不旋轉的絕對定位、aria-hidden），位置在中線上距圓心 0.62R', async () => {
  const { container } = await mountWheel({ names: numbered(30) });
  expect(tagOf(container)).toBeNull();
  await mouseOver(sectorAt(container, 8));
  const tag = tagOf(container) as HTMLElement;
  expect(tag.textContent).toBe('餐點09');
  expect(tag.getAttribute('aria-hidden')).toBe('true');
  expect(tag.querySelector('*')).toBeNull(); // 只有文字節點
  // 第 8 格中線 102°；D 480 → 中心 (240, 240)、0.62R = 142.6
  expect(Number.parseFloat(tag.style.left)).toBeCloseTo(240 + 142.6 * Math.sin((102 * Math.PI) / 180), 3);
  expect(Number.parseFloat(tag.style.top)).toBeCloseTo(240 - 142.6 * Math.cos((102 * Math.PI) / 180), 3);
  // 滑鼠標籤沒有第二行提示，也不朗讀
  expect(announcer(container)?.textContent).toBe('');
});

test('標籤位置跟著圓盤旋轉：圓盤轉了 258° 後第 8 格的中線在正上方', async () => {
  const { container } = await mountWheel({ names: numbered(30), deg: 258, orientationDeg: 258 });
  await mouseOver(sectorAt(container, 8));
  const tag = tagOf(container) as HTMLElement;
  expect(Number.parseFloat(tag.style.left)).toBeCloseTo(240, 3);
  expect(Number.parseFloat(tag.style.top)).toBeCloseTo(240 - 142.6, 3);
});

test('被指到的扇區疊一個 4px 的框；換到相鄰扇區就換，移開就消失', async () => {
  const { container } = await mountWheel({ names: numbered(30) });
  const picked = () => container.querySelector('.wheel-sector-picked');
  expect(picked()).toBeNull();
  await mouseOver(sectorAt(container, 3));
  expect(picked()?.getAttribute('stroke-width')).toBe('4');
  expect(picked()?.getAttribute('d')).toBe(sectorAt(container, 3).getAttribute('d'));
  await mouseOver(sectorAt(container, 4));
  expect(tagOf(container)?.textContent).toBe('餐點05');
  expect(picked()?.getAttribute('d')).toBe(sectorAt(container, 4).getAttribute('d'));
});

test('被指到的扇區就是結果扇區時，不重複疊框（結果框已是 5px）', async () => {
  const { container } = await mountWheel({ names: numbered(30), highlight: 5 });
  await mouseOver(sectorAt(container, 5));
  expect(tagOf(container)?.textContent).toBe('餐點06'); // 有結果時標籤也可用
  expect(container.querySelector('.wheel-sector-picked')).toBeNull();
  await mouseOver(sectorAt(container, 6));
  expect(container.querySelector('.wheel-sector-picked')).not.toBeNull();
});

test('游標移到中心軸、指針或外圈（不是扇區）、離開轉盤、或按下轉盤，標籤都隱藏', async () => {
  const { container, disc } = await mountWheel({ names: numbered(30) });
  const hub = container.querySelector('.wheel-hub') as HTMLElement;
  const hovered = async (target: Element, action: (element: Element) => Promise<void> = mouseOver) => {
    await mouseOver(sectorAt(container, 2));
    expect(tagOf(container)).not.toBeNull();
    await action(target);
    return tagOf(container);
  };
  expect(await hovered(hub)).toBeNull();
  expect(await hovered(disc)).toBeNull(); // 外圈（圓盤本身的框線）
  expect(await hovered(container.querySelector('[aria-roledescription="轉盤"]') as Element, mouseOut)).toBeNull();
  expect(await hovered(sectorAt(container, 2), mouseDown)).toBeNull();
  // 按下後游標移到別的扇區，標籤又出現
  await mouseOver(sectorAt(container, 7));
  expect(tagOf(container)?.textContent).toBe('餐點08');
});

test('轉動中不顯示標籤也不偵測游標；開始轉動時清掉舊的；停下後才恢復', async () => {
  const props = { names: numbered(30), size: 480 };
  const { container } = await mountWheel({ ...props });
  await mouseOver(sectorAt(container, 2));
  expect(tagOf(container)).not.toBeNull();
  mounted?.rerender(
    createElement(Wheel, { ...props, periodLabel: '午餐', deg: 1900, orientationDeg: 0, spinning: true, highlight: null, onSpinEnd: () => undefined }),
  );
  await act(async () => undefined);
  expect(tagOf(container)).toBeNull();
  await mouseOver(sectorAt(container, 4));
  expect(tagOf(container)).toBeNull();
  // 停下：舊的選取不會回來；游標動了才重新顯示
  mounted?.rerender(
    createElement(Wheel, { ...props, periodLabel: '午餐', deg: 1900, orientationDeg: 1900, spinning: false, highlight: 3, onSpinEnd: () => undefined }),
  );
  await act(async () => undefined);
  expect(tagOf(container)).toBeNull();
  await mouseOver(sectorAt(container, 4));
  expect(tagOf(container)?.textContent).toBe('餐點05');
});

test('寫得下字或不足 3 個時沒有標籤：滑鼠與鍵盤都不作用', async () => {
  const writing = await mountWheel({ names: numbered(12) });
  await mouseOver(writing.sectors[1]);
  await keydown(writing.root, 'ArrowRight');
  expect(tagOf(writing.container)).toBeNull();
  expect(announcer(writing.container)?.textContent).toBe('');
  await mounted?.unmount();
  const placeholder = await mountWheel({ names: ['鍋貼', '牛排'] });
  await mouseOver(placeholder.container.querySelector('.wheel-empty') as Element);
  await keydown(placeholder.root, 'ArrowRight');
  expect(tagOf(placeholder.container)).toBeNull();
});

test('標籤的文字是純文字：名稱含 HTML 字元時原樣顯示，不產生元素', async () => {
  const names = numbered(30);
  names[4] = '<b>x</b>';
  const { container, root } = await mountWheel({ names });
  await mouseOver(sectorAt(container, 4));
  expect(tagOf(container)?.textContent).toBe('<b>x</b>');
  await focus(root);
  await keydown(root, 'Home');
  await keydown(root, 'ArrowRight');
  await keydown(root, 'ArrowRight');
  await keydown(root, 'ArrowRight');
  await keydown(root, 'ArrowRight');
  expect(announcer(container)?.textContent).toBe('第 5 個，共 30 個：<b>x</b>');
  expect(tagOf(container)?.firstChild?.textContent).toBe('<b>x</b>');
  expect(container.querySelector('b')).toBeNull();
});

// ---- 不寫字時用鍵盤查看（設計稿 §8.5「鍵盤」、稿 43、U-01） ----

test('剛取得焦點：不選任何扇區、不顯示標籤、朗讀區是空的（只朗讀轉盤的 aria-label）', async () => {
  const { container, root } = await mountWheel({ names: numbered(30) });
  await focus(root);
  expect(document.activeElement).toBe(root);
  expect(tagOf(container)).toBeNull();
  expect(container.querySelector('.wheel-sector-picked')).toBeNull();
  expect(announcer(container)?.textContent).toBe('');
});

test('→／↓ 選下一個、←／↑ 選上一個；未選時 → 選第 1 個、← 選第 N 個；標籤第二行「k／N・← → 切換」並朗讀', async () => {
  const { container, root } = await mountWheel({ names: numbered(30) });
  await focus(root);
  expect(await keydown(root, 'ArrowRight')).toBe(false); // 已處理，不讓頁面捲動
  expect(tagOf(container)?.textContent).toBe('餐點011／30・← → 切換');
  expect(tagOf(container)?.querySelector('.wheel-name-tag-hint')?.textContent).toBe('1／30・← → 切換');
  expect(announcer(container)?.textContent).toBe('第 1 個，共 30 個：餐點01');
  await keydown(root, 'ArrowDown');
  expect(announcer(container)?.textContent).toBe('第 2 個，共 30 個：餐點02');
  await keydown(root, 'ArrowLeft');
  await keydown(root, 'ArrowUp');
  expect(announcer(container)?.textContent).toBe('第 30 個，共 30 個：餐點30'); // 第 1 個按 ← 循環到第 N 個
  await keydown(root, 'ArrowRight');
  expect(announcer(container)?.textContent).toBe('第 1 個，共 30 個：餐點01'); // 第 N 個按 → 回第 1 個
});

test('Home／End 一定到第一個／最後一個；未選時 ← 直接選第 N 個', async () => {
  const { container, root } = await mountWheel({ names: numbered(30) });
  await keydown(root, 'ArrowLeft');
  expect(announcer(container)?.textContent).toBe('第 30 個，共 30 個：餐點30');
  await keydown(root, 'Home');
  expect(announcer(container)?.textContent).toBe('第 1 個，共 30 個：餐點01');
  await keydown(root, 'End');
  expect(announcer(container)?.textContent).toBe('第 30 個，共 30 個：餐點30');
  // 鍵盤選到的扇區也疊 4px 框
  expect(container.querySelector('.wheel-sector-picked')?.getAttribute('d')).toBe(sectorAt(container, 29).getAttribute('d'));
});

test('Enter、Space 與其他按鍵不處理（不轉盤、不攔截）；失去焦點後標籤隱藏、下次從未選開始', async () => {
  const { container, root } = await mountWheel({ names: numbered(30) });
  await focus(root);
  await keydown(root, 'ArrowRight');
  for (const key of ['Enter', ' ', 'Tab', 'a']) expect(await keydown(root, key)).toBe(true);
  expect(announcer(container)?.textContent).toBe('第 1 個，共 30 個：餐點01'); // 沒變
  await blur(root);
  expect(tagOf(container)).toBeNull();
  expect(announcer(container)?.textContent).toBe('');
  await focus(root);
  await keydown(root, 'ArrowLeft');
  expect(announcer(container)?.textContent).toBe('第 30 個，共 30 個：餐點30'); // 不是第 0 個的上一個（第 29 個）
});

test('滑鼠指到的扇區可以接著用方向鍵；轉動中方向鍵不作用', async () => {
  const { container, root } = await mountWheel({ names: numbered(30) });
  await mouseOver(sectorAt(container, 9));
  await keydown(root, 'ArrowRight');
  expect(announcer(container)?.textContent).toBe('第 11 個，共 30 個：餐點11');
  await mounted?.unmount();
  const spinning = await mountWheel({ names: numbered(30), spinning: true });
  expect(await keydown(spinning.root, 'ArrowRight')).toBe(true);
  expect(tagOf(spinning.container)).toBeNull();
});

test('標籤限制在轉盤內：D 280、第 8 格（中線 90°）的鍵盤標籤（名稱 120、提示 143 → 寬 163）被往外推後再拉回 Frame 內留 8px', async () => {
  const names = [...numbered(7), '八個字的餐點名稱', ...numbered(22)];
  const { container, root } = await mountWheel({ size: 280, names });
  await mouseOver(sectorAt(container, 7));
  // 滑鼠標籤只有名稱：寬 140；推出中心軸淨空後仍被拉回右緣留白內（280 − 8 − 70 = 202）
  expect(Number.parseFloat((tagOf(container) as HTMLElement).style.left)).toBe(202);
  await keydown(root, 'Home');
  for (let i = 0; i < 7; i += 1) await keydown(root, 'ArrowRight');
  const tag = tagOf(container) as HTMLElement;
  expect(tag.textContent).toBe('八個字的餐點名稱8／30・← → 切換');
  expect(Number.parseFloat(tag.style.left)).toBe(190.5); // 280 − 8 − 163 ÷ 2
  expect(Number.parseFloat(tag.style.top)).toBeCloseTo(140, 3);
});

test('圓盤只轉 transform：角度寫在 inline style，轉動中才有補間的 class；圓盤對輔助科技隱藏', async () => {
  const idle = await mountWheel({ deg: 3900 });
  expect(idle.disc.style.transform).toBe('rotate(3900deg)');
  expect(idle.disc.classList.contains('wheel-disc-spinning')).toBe(false);
  expect(idle.disc.getAttribute('aria-hidden')).toBe('true');
  await mounted?.unmount();
  const spinning = await mountWheel({ deg: 1980, spinning: true });
  expect(spinning.disc.style.transform).toBe('rotate(1980deg)');
  expect(spinning.disc.classList.contains('wheel-disc-spinning')).toBe(true);
});

test('扇區：每格一個 path，依序循環六色，7 個時最後一格改用備用色', async () => {
  const six = await mountWheel({ names: ['a', 'b', 'c', 'd', 'e', 'f'] });
  expect(six.sectors.map((sector) => sector.style.fill)).toEqual(['#FED7AA', '#FDE68A', '#BBF7D0', '#BAE6FD', '#DDD6FE', '#FBCFE8'].map(rgb));
  await mounted?.unmount();
  const seven = await mountWheel({ names: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] });
  expect(seven.sectors[6].style.fill).toBe(rgb('#FECACA'));
  expect(seven.sectors.every((sector) => sector.getAttribute('stroke-width') === '2')).toBe(true);
});

test('扇區用 path 的 d 屬性畫，內容只有數字與指令；不使用 innerHTML 拼出的標記', async () => {
  const { sectors, container } = await mountWheel();
  expect(sectors.every((sector) => /^[MLAZ\d .-]+$/.test(sector.getAttribute('d') ?? ''))).toBe(true);
  expect(container.querySelector('.wheel-sectors')?.getAttribute('viewBox')).toBe('-225 -225 450 450');
  expect(container.querySelector('script, foreignObject')).toBeNull();
});

test('有結果：結果扇區保持原色並疊一個加粗框，其他扇區淡化為原色與白色 50% 混合（名稱在 svg 之外，不跟著淡化）', async () => {
  const { sectors, highlight, labels, container } = await mountWheel({ highlight: 1 });
  expect(sectors.map((sector) => sector.style.fill)).toEqual([rgb('#FFEBD5'), rgb('#FDE68A'), rgb('#DDFBE8')]);
  expect(highlight?.getAttribute('d')).toBe(sectors[1].getAttribute('d'));
  expect(labels.every((label) => container.querySelector('svg')?.contains(label) === false)).toBe(true);
});

test('結果是第 0 個時也要加粗與淡化（索引 0 不是「沒有結果」）', async () => {
  const { sectors, highlight } = await mountWheel({ highlight: 0 });
  expect(sectors[0].style.fill).toBe(rgb('#FED7AA'));
  expect(sectors[1].style.fill).toBe(rgb('#FEF3C5')); // #FDE68A 與白色混合
  expect(highlight?.getAttribute('d')).toBe(sectors[0].getAttribute('d'));
});

test('沒有結果：所有扇區原色、沒有加粗框', async () => {
  const { sectors, highlight } = await mountWheel({ highlight: null });
  expect(sectors.map((sector) => sector.style.fill)).toEqual([rgb('#FED7AA'), rgb('#FDE68A'), rgb('#BBF7D0')]);
  expect(highlight).toBeNull();
});

test('指針與中心軸固定不轉（不在圓盤內）：D = 480 時中心軸 64、指針 36×42，指針尖端伸進圓盤 30', async () => {
  const { container, disc } = await mountWheel();
  const pointer = container.querySelector<SVGElement>('.wheel-pointer');
  const hub = container.querySelector<HTMLElement>('.wheel-hub');
  expect(disc.contains(pointer)).toBe(false);
  expect(disc.contains(hub)).toBe(false);
  expect([pointer?.getAttribute('width'), pointer?.getAttribute('height')]).toEqual(['36', '42']);
  expect([pointer?.style.left, pointer?.style.top]).toEqual(['222px', '-2px']); // 置中；上緣在圓盤頂（10）往上 12
  expect([hub?.style.width, hub?.style.height]).toEqual(['64px', '64px']);
  expect(pointer?.getAttribute('aria-hidden')).toBe('true');
  expect(hub?.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
});

test('轉盤元件以 D 為參數：D = 400 時圓盤 380、中心軸 56、指針 30×34', async () => {
  const { container, root } = await mountWheel({ size: 400 });
  expect(root.style.width).toBe('400px');
  expect(container.querySelector<HTMLElement>('.wheel-disc')?.style.width).toBe('380px');
  expect(container.querySelector<HTMLElement>('.wheel-hub')?.style.width).toBe('56px');
  expect(container.querySelector('.wheel-pointer')?.getAttribute('width')).toBe('30');
  expect(container.querySelector<HTMLElement>('[data-testid="wheel-sector-label"]')?.style.width).toBe('126px'); // 起點 36（中心軸半徑 28 + 8）到終點 190 − 22 − 6 = 162
});

test('不足 3 個：虛線圓形佔位，沒有圓盤、扇區與名稱；根元素仍在且 aria-label 照格式（含 0 個），不可聚焦', async () => {
  const one = await mountWheel({ periodLabel: '宵夜', names: ['鍋貼'] });
  expect(one.root.getAttribute('role')).toBe('group');
  expect(one.root.getAttribute('aria-label')).toBe('宵夜轉盤，1 個餐點');
  expect(one.root.getAttribute('aria-label')).not.toContain('用左右方向鍵查看名稱');
  expect(one.root.getAttribute('tabindex')).toBe('-1');
  const placeholder = one.container.querySelector<HTMLElement>('.wheel-empty');
  expect(placeholder).not.toBeNull();
  expect(placeholder?.style.width).toBe('460px'); // D − 20，與圓盤同大
  expect([one.disc, one.container.querySelector('.wheel-sectors')]).toEqual([null, null]);
  expect(one.labels).toHaveLength(0);
  expect(one.container.querySelector('[data-testid="wheel-sector-label"]')).toBeNull();
  await mounted?.unmount();
  const none = await mountWheel({ periodLabel: '早餐', names: [] });
  expect(none.root.getAttribute('aria-label')).toBe('早餐轉盤，0 個餐點');
  expect(none.container.querySelector('.wheel-empty')).not.toBeNull();
});

test('不足 3 個：佔位中央是餐具圖示，下方文字「〇〇目前 K 個餐點」（0、1、2 個都照格式），圖示不讀出', async () => {
  for (const [periodLabel, names] of [
    ['宵夜', ['鍋貼']],
    ['早餐', []],
    ['晚餐', ['鍋貼', '牛排']],
  ] as const) {
    const { container } = await mountWheel({ periodLabel, names: [...names] });
    const text = container.querySelector('.wheel-empty-text');
    expect(text?.textContent).toBe(`${periodLabel}目前 ${names.length} 個餐點`);
    expect(container.querySelector('.wheel-empty')?.contains(text)).toBe(true);
    expect(container.querySelector('.wheel-hub svg')?.getAttribute('aria-hidden')).toBe('true');
    await mounted?.unmount();
  }
});

test('不足 3 個：指針、中心軸與陰影用停用色（不像還能轉），位置與可轉的轉盤相同', async () => {
  const { container } = await mountWheel({ names: ['鍋貼'] });
  const pointer = container.querySelector<SVGElement>('.wheel-pointer');
  const hub = container.querySelector<HTMLElement>('.wheel-hub');
  expect(pointer?.classList.contains('wheel-pointer-muted')).toBe(true);
  expect(hub?.classList.contains('wheel-hub-muted')).toBe(true);
  expect(container.querySelector('.wheel-shadow')?.classList.contains('wheel-shadow-muted')).toBe(true);
  expect([pointer?.style.left, pointer?.style.top]).toEqual(['222px', '-2px']);
  expect([hub?.style.width, hub?.style.height]).toEqual(['64px', '64px']);
  await mounted?.unmount();
  const full = await mountWheel();
  expect(full.container.querySelector('.wheel-pointer')?.classList.contains('wheel-pointer-muted')).toBe(false);
  expect(full.container.querySelector('.wheel-hub')?.classList.contains('wheel-hub-muted')).toBe(false);
  expect(full.container.querySelector('.wheel-shadow')?.classList.contains('wheel-shadow-muted')).toBe(false);
  expect(full.container.querySelector('.wheel-empty')).toBeNull();
});

test('補間結束（圓盤自己的 transform）才通知；其他屬性或子元素冒泡上來的事件不算', async () => {
  const onSpinEnd = vi.fn();
  const { disc, sectors } = await mountWheel({ spinning: true, onSpinEnd });

  await endTransition(disc, 'opacity');
  await endTransition(sectors[0], 'transform');
  await endTransition(sectors[0], 'fill');
  expect(onSpinEnd).not.toHaveBeenCalled();

  await endTransition(disc, 'transform');
  expect(onSpinEnd).toHaveBeenCalledTimes(1);
});
