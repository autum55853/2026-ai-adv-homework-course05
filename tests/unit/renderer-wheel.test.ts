// @vitest-environment jsdom
import { createElement } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { Wheel } from '../../src/renderer/Wheel';
import type { Mounted } from './support/render';
import { endTransition, mount } from './support/render';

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

test('每個名稱方塊寬度固定（150）、高 24，中心落在中心線的半徑中點；左半圈翻轉 180°', async () => {
  const { labels } = await mountWheel({ names: ['蛋餅', '飯糰', '三明治'] });
  // D = 480：圓盤半徑 230，中心軸 64（起點 32 + 12 = 44），指針深度 30 → 名稱長度 230 − 30 − 6 − 44 = 150，中點半徑 119
  expect(labels.map((label) => [label.style.width, label.style.height])).toEqual([['150px', '24px'], ['150px', '24px'], ['150px', '24px']]);
  expect(labels.map((label) => label.style.transform)).toEqual([
    'rotate(-30deg) translateX(119px) rotate(0deg) translateX(-75px)', // 中心線 60°
    'rotate(90deg) translateX(119px) rotate(0deg) translateX(-75px)', // 180°：邊界不翻轉
    'rotate(210deg) translateX(119px) rotate(180deg) translateX(-75px)', // 300°：左半圈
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

test('12 個以下才寫名稱；13 個以上沒有名稱元素，扇區仍畫出（字級分級與查看方式屬 #15）', async () => {
  const twelve = await mountWheel({ names: Array.from({ length: 12 }, (_, i) => `餐點${i}`) });
  expect(twelve.labels).toHaveLength(12);
  expect(twelve.sectors).toHaveLength(12);
  await mounted?.unmount();
  const thirteen = await mountWheel({ names: Array.from({ length: 13 }, (_, i) => `餐點${i}`) });
  expect(thirteen.labels).toHaveLength(0);
  expect(thirteen.sectors).toHaveLength(13);
  expect(thirteen.root.getAttribute('aria-label')).toBe('午餐轉盤，13 個餐點');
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
  expect(container.querySelector<HTMLElement>('[data-testid="wheel-sector-label"]')?.style.width).toBe('122px'); // 190 − 22 − 6 − 40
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
