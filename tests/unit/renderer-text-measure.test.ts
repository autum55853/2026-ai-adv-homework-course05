// @vitest-environment jsdom
import { createElement } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { FONT_FAMILY, measureTextWidth } from '../../src/renderer/text-measure';
import { useFontsLoaded } from '../../src/renderer/use-fonts-loaded';
import type { Mounted } from './support/render';
import { mount } from './support/render';

let mounted: Mounted | undefined;

afterEach(async () => {
  await mounted?.unmount();
  mounted = undefined;
  vi.restoreAllMocks();
});

test('measureTextWidth：用 canvas 2D 依「字重 字級px 字型」量寬（字型與 styles.css 的 --font-sans 相同）', () => {
  // 共用替身（tests/unit/support/dom-stubs.ts）：每個字寬 = 字級
  const context = document.createElement('canvas').getContext('2d') as CanvasRenderingContext2D;
  expect(measureTextWidth('牛肉麵', 13, 500)).toBe(39);
  expect(context.font).toBe(`500 13px ${FONT_FAMILY}`);
  expect(measureTextWidth('牛肉麵', 15, 700)).toBe(45);
  expect(context.font).toBe(`700 15px ${FONT_FAMILY}`);
  expect(measureTextWidth('', 16, 500)).toBe(0);
  expect(FONT_FAMILY).toBe("'Noto Sans TC Variable', 'Microsoft JhengHei UI', 'Microsoft JhengHei', sans-serif");
});

// 掛一個只呼叫 useFontsLoaded 的元件，回傳 load 被呼叫時的參數與重繪次數
async function mountFontsProbe(text: string) {
  const renders = { count: 0 };
  function Probe({ value }: { value: string }) {
    renders.count += 1;
    useFontsLoaded(value);
    return null;
  }
  mounted = await mount(createElement(Probe, { value: text }));
  return { renders, rerender: (value: string) => mounted?.rerender(createElement(Probe, { value })) };
}

test('useFontsLoaded：載入這些字需要的字型（字重 500），載完後重繪一次讓寬度以真正的字型重量', async () => {
  const load = vi.spyOn(document.fonts, 'load');
  const { renders } = await mountFontsProbe('牛肉麵鍋貼');
  expect(load).toHaveBeenCalledTimes(1);
  expect(load).toHaveBeenCalledWith(`500 16px ${FONT_FAMILY}`, '牛肉麵鍋貼');
  // 第一次繪製＋載完後的重繪
  expect(renders.count).toBe(2);
});

test('useFontsLoaded：文字變了才重新載入；卸載後才載完的不再更新畫面', async () => {
  let release: () => void = () => undefined;
  const pending = new Promise<FontFace[]>((resolve) => {
    release = () => resolve([]);
  });
  const load = vi.spyOn(document.fonts, 'load').mockReturnValueOnce(pending);
  const { renders } = await mountFontsProbe('蛋餅');
  expect(renders.count).toBe(1); // 還在載入
  await mounted?.unmount();
  mounted = undefined;
  release();
  await pending;
  expect(renders.count).toBe(1); // 已卸載，不會再 setState
  expect(load).toHaveBeenCalledTimes(1);
});

test('useFontsLoaded：載入失敗不影響畫面（沿用目前量到的寬度）', async () => {
  vi.spyOn(document.fonts, 'load').mockRejectedValueOnce(new Error('network'));
  const { renders } = await mountFontsProbe('蛋餅');
  expect(renders.count).toBe(1);
});

test('useFontsLoaded：換了文字就再載一次', async () => {
  const load = vi.spyOn(document.fonts, 'load');
  const { rerender } = await mountFontsProbe('蛋餅');
  rerender('燒餅');
  await vi.waitFor(() => expect(load).toHaveBeenCalledTimes(2));
  expect(load).toHaveBeenLastCalledWith(`500 16px ${FONT_FAMILY}`, '燒餅');
});
