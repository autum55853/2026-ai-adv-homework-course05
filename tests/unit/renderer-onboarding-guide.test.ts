// @vitest-environment jsdom
import { act, createElement, useState } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { OnboardingGuide } from '../../src/renderer/OnboardingGuide';
import type { Box } from '../../src/renderer/guide-layout';
import { GUIDE_STEPS } from '../../src/renderer/guide-steps';
import type { Mounted } from './support/render';
import { click, keydown, mount } from './support/render';

let mounted: Mounted | undefined;
let fixture: HTMLElement;
let selectedTab: HTMLButtonElement;
let helpButton: HTMLButtonElement;
let spinButton: HTMLButtonElement;
let reason: HTMLElement;
let tablist: HTMLElement;
let addButton: HTMLButtonElement;
// 各元素目前的位置（視窗座標）；jsdom 沒有版面，getBoundingClientRect 改讀這張表
const rects = new Map<Element, Box>();
let frames: Array<() => void>;
let scrollIntoView: ReturnType<typeof vi.fn>;
let cancelAnimationFrame: ReturnType<typeof vi.fn>;
const finished: boolean[] = [];

const CARD_HEIGHT = 220;

function setViewport(width: number, height: number) {
  Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: width });
  Object.defineProperty(document.documentElement, 'clientHeight', { configurable: true, value: height });
}

beforeEach(() => {
  finished.length = 0;
  rects.clear();
  frames = [];
  setViewport(1280, 800);
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const box = this.classList.contains('guide-card')
      ? { left: 0, top: 0, width: 400, height: CARD_HEIGHT }
      : (rects.get(this) ?? { left: 0, top: 0, width: 0, height: 0 });
    return { ...box, x: box.left, y: box.top, right: box.left + box.width, bottom: box.top + box.height, toJSON: () => box } as DOMRect;
  });
  scrollIntoView = vi.fn();
  Element.prototype.scrollIntoView = scrollIntoView as unknown as typeof Element.prototype.scrollIntoView;
  cancelAnimationFrame = vi.fn();
  vi.stubGlobal('requestAnimationFrame', (callback: () => void) => frames.push(callback));
  vi.stubGlobal('cancelAnimationFrame', cancelAnimationFrame);

  // 主畫面上的三個聚光目標、選中的分頁與頁首「操作引導」（結構與 class 沿用主畫面，見 guide-steps.ts）
  fixture = document.createElement('div');
  document.body.appendChild(fixture);
  const make = <K extends keyof HTMLElementTagNameMap>(tag: K, attributes: Record<string, string>, text: string, parent: HTMLElement = fixture) => {
    const element = document.createElement(tag);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    element.textContent = text;
    parent.appendChild(element);
    return element;
  };
  helpButton = make('button', { class: 'guide-button', type: 'button' }, '操作引導');
  tablist = make('div', { role: 'tablist' }, '');
  selectedTab = make('button', { role: 'tab', 'aria-selected': 'true', type: 'button' }, '午餐', tablist);
  const panel = make('section', { 'data-testid': 'meal-list-panel' }, '');
  const header = make('div', { class: 'meal-panel-header' }, '', panel);
  addButton = make('button', { type: 'button' }, '新增餐點', header);
  spinButton = make('button', { class: 'spin-button', type: 'button', 'aria-describedby': 'reason' }, '轉盤！');
  reason = make('p', { id: 'reason' }, '還差 3 個才能轉');
  rects.set(tablist, { left: 393, top: 50, width: 488, height: 44 });
  rects.set(addButton, { left: 1113, top: 152, width: 122, height: 44 });
  rects.set(spinButton, { left: 686, top: 662, width: 138, height: 64 });
  rects.set(reason, { left: 697, top: 730, width: 120, height: 20 });
});

afterEach(async () => {
  await mounted?.unmount();
  mounted = undefined;
  fixture.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
});

// 掛上引導；結束（略過、Esc、開始新增餐點）時把引導卸載，並記下是不是「開始新增餐點」
function Host() {
  const [open, setOpen] = useState(true);
  return open
    ? createElement(OnboardingGuide, {
        onFinish: (startAdding: boolean) => {
          finished.push(startAdding);
          setOpen(false);
        },
        fallbackFocusRef: { current: selectedTab },
      })
    : null;
}

async function open(): Promise<HTMLElement> {
  mounted = await mount(createElement(Host));
  return mounted.container;
}

function card(): HTMLElement {
  return document.querySelector('.guide-card') as HTMLElement;
}

function button(name: string): HTMLButtonElement | undefined {
  return Array.from(card().querySelectorAll('button')).find((item) => item.textContent === name);
}

function buttonNames(): string[] {
  return Array.from(card().querySelectorAll('button')).map((item) => item.textContent ?? '');
}

async function flushFrames() {
  const pending = frames;
  frames = [];
  await act(async () => {
    pending.forEach((callback) => callback());
  });
}

describe('說明卡內容（Issue #21「三步聚光燈」、契約 §7.10）', () => {
  test('說明卡是 role=dialog、aria-modal、aria-label「操作引導」，步驟標題不當作名稱', async () => {
    await open();
    expect(card().getAttribute('role')).toBe('dialog');
    expect(card().getAttribute('aria-modal')).toBe('true');
    expect(card().getAttribute('aria-label')).toBe('操作引導');
    expect(card().querySelector('h2')?.textContent).toBe('先選時段');
  });

  test('三步的膠囊、標題與內文逐字為 Issue 規定的文案，內文以 aria-describedby 關聯', async () => {
    await open();
    for (const [index, step] of GUIDE_STEPS.entries()) {
      expect(card().querySelector('.guide-pill')?.textContent).toBe(`${index + 1}／3`);
      expect(card().querySelector('h2')?.textContent).toBe(step.title);
      const body = card().querySelector('.guide-body') as HTMLElement;
      expect(body.textContent).toBe(step.body);
      expect(card().getAttribute('aria-describedby')).toBe(body.id);
      if (index < 2) await click(button('下一步') as HTMLElement);
    }
    expect(GUIDE_STEPS.map((step) => step.title)).toEqual(['先選時段', '新增餐點', '轉盤決定']);
    expect(GUIDE_STEPS[0].body).toBe(
      'Hunger 開啟時會依電腦時間自動選好時段（例如 12:00 會停在「午餐」），你也可以隨時點這裡切換。數字是該時段目前的餐點數。',
    );
    expect(GUIDE_STEPS[1].body).toBe(
      '每個時段至少要 3 個餐點才能轉盤。按「新增餐點」輸入名稱（最多 8 個字）並勾選適合的時段；同一個餐點可以勾好幾個時段，不用重複輸入。',
    );
    expect(GUIDE_STEPS[2].body).toBe(
      '補滿 3 個餐點後，按結果區右邊的「轉盤！」，Hunger 會隨機選出一個。點結果的左半邊，就會用瀏覽器開啟 Google Maps 搜尋這個餐點。之後可從右上角「操作引導」再看一次。',
    );
  });

  test('每一步的按鈕：第 1 步「略過引導」「下一步」；第 2 步再加「上一步」；第 3 步「下一步」換成「開始新增餐點」', async () => {
    await open();
    expect(buttonNames()).toEqual(['略過引導', '下一步']);
    await click(button('下一步') as HTMLElement);
    expect(buttonNames()).toEqual(['略過引導', '上一步', '下一步']);
    await click(button('下一步') as HTMLElement);
    expect(buttonNames()).toEqual(['略過引導', '上一步', '開始新增餐點']);
  });

  test('「上一步」回到前一步，「下一步」再往前', async () => {
    await open();
    await click(button('下一步') as HTMLElement);
    await click(button('下一步') as HTMLElement);
    await click(button('上一步') as HTMLElement);
    expect(card().querySelector('.guide-pill')?.textContent).toBe('2／3');
    await click(button('上一步') as HTMLElement);
    expect(card().querySelector('.guide-pill')?.textContent).toBe('1／3');
    await click(button('下一步') as HTMLElement);
    expect(card().querySelector('.guide-pill')?.textContent).toBe('2／3');
  });

  test('每步顯示時焦點在該步的主要按鈕：第 1、2 步「下一步」，第 3 步「開始新增餐點」', async () => {
    await open();
    expect(document.activeElement).toBe(button('下一步'));
    await click(button('下一步') as HTMLElement);
    expect(document.activeElement).toBe(button('下一步'));
    await click(button('下一步') as HTMLElement);
    expect(document.activeElement).toBe(button('開始新增餐點'));
    await click(button('上一步') as HTMLElement);
    expect(document.activeElement).toBe(button('下一步'));
  });
});

describe('結束引導', () => {
  test('「略過引導」：結束、不開新增表單（onFinish(false)）', async () => {
    await open();
    await click(button('略過引導') as HTMLElement);
    expect(finished).toEqual([false]);
    expect(document.querySelector('.guide-card')).toBeNull();
  });

  test('Esc 等同「略過引導」，任一步都一樣', async () => {
    await open();
    await click(button('下一步') as HTMLElement);
    expect(await keydown(document.body, 'Escape')).toBe(false);
    expect(finished).toEqual([false]);
    expect(document.querySelector('.guide-card')).toBeNull();
  });

  test('輸入法組字中的 Esc 只取消組字，不結束引導', async () => {
    await open();
    await keydown(document.body, 'Escape', { isComposing: true });
    expect(finished).toEqual([]);
    expect(card()).not.toBeNull();
  });

  test('第 3 步「開始新增餐點」：結束並要求開啟新增表單（onFinish(true)）', async () => {
    await open();
    await click(button('下一步') as HTMLElement);
    await click(button('下一步') as HTMLElement);
    await click(button('開始新增餐點') as HTMLElement);
    expect(finished).toEqual([true]);
  });

  test('結束後焦點回到觸發的「操作引導」按鈕', async () => {
    helpButton.focus();
    await open();
    expect(document.activeElement).toBe(button('下一步'));
    await click(button('略過引導') as HTMLElement);
    expect(document.activeElement).toBe(helpButton);
  });

  test('第一次自動顯示（沒有觸發元素）：結束後焦點回到選中的分頁', async () => {
    await open();
    await keydown(document.body, 'Escape');
    expect(document.activeElement).toBe(selectedTab);
  });

  test('觸發元素已不在文件裡：回到選中的分頁', async () => {
    helpButton.focus();
    await open();
    helpButton.remove();
    await click(button('略過引導') as HTMLElement);
    expect(document.activeElement).toBe(selectedTab);
  });

  test('按「開始新增餐點」時不把焦點搶回去（新增表單接手焦點）', async () => {
    helpButton.focus();
    await open();
    await click(button('下一步') as HTMLElement);
    await click(button('下一步') as HTMLElement);
    await click(button('開始新增餐點') as HTMLElement);
    expect(document.activeElement).not.toBe(helpButton);
    expect(document.activeElement).not.toBe(selectedTab);
  });
});

describe('鍵盤：Tab 只在說明卡內循環', () => {
  test('焦點在最後一個按鈕按 Tab 回到第一個；在第一個按 Shift+Tab 回到最後一個', async () => {
    await open();
    (button('下一步') as HTMLElement).focus();
    expect(await keydown(document.activeElement as Element, 'Tab')).toBe(false);
    expect(document.activeElement).toBe(button('略過引導'));
    expect(await keydown(document.activeElement as Element, 'Tab', { shiftKey: true })).toBe(false);
    expect(document.activeElement).toBe(button('下一步'));
  });

  test('焦點不在說明卡內時，Tab 把焦點拉回說明卡', async () => {
    await open();
    (document.activeElement as HTMLElement).blur();
    await keydown(document.body, 'Tab');
    expect(card().contains(document.activeElement)).toBe(true);
  });
});

describe('聚光、遮罩與說明卡位置（設計稿 07–09）', () => {
  function styleOf(element: Element): Record<string, string> {
    const style = (element as HTMLElement).style;
    return { left: style.left, top: style.top, width: style.width, height: style.height };
  }

  test('第 1 步聚光在時段分頁整列：四塊遮罩圍出聚光區，說明卡在下方、箭頭指向分頁中心', async () => {
    await open();
    expect(styleOf(document.querySelector('.guide-spot') as Element)).toEqual({ left: '385px', top: '42px', width: '504px', height: '60px' });
    const masks = Array.from(document.querySelectorAll('.guide-mask')).map(styleOf);
    expect(masks).toEqual([
      { left: '0px', top: '0px', width: '1280px', height: '42px' },
      { left: '0px', top: '102px', width: '1280px', height: '698px' },
      { left: '0px', top: '42px', width: '385px', height: '60px' },
      { left: '889px', top: '42px', width: '391px', height: '60px' },
    ]);
    expect(card().style.left).toBe('437px');
    expect(card().style.top).toBe('130px');
    expect(card().style.width).toBe('400px');
    expect(card().getAttribute('data-placement')).toBe('below');
    expect(card().style.getPropertyValue('--arrow-left')).toBe('200px');
  });

  test('第 2 步聚光在清單標題的「新增餐點」按鈕', async () => {
    await open();
    await click(button('下一步') as HTMLElement);
    expect(styleOf(document.querySelector('.guide-spot') as Element)).toEqual({ left: '1105px', top: '144px', width: '138px', height: '60px' });
    expect(card().style.left).toBe('864px');
    expect(card().getAttribute('data-placement')).toBe('below');
  });

  test('第 3 步聚光在轉盤按鈕，連同下方的原因文字；說明卡放在上方', async () => {
    await open();
    await click(button('下一步') as HTMLElement);
    await click(button('下一步') as HTMLElement);
    // 轉盤按鈕 686..824 × 662..726 與原因文字 697..817 × 730..750 的聯集外擴 8px
    expect(styleOf(document.querySelector('.guide-spot') as Element)).toEqual({ left: '678px', top: '654px', width: '154px', height: '104px' });
    expect(card().getAttribute('data-placement')).toBe('above');
    expect(card().style.top).toBe(`${654 - 28 - CARD_HEIGHT}px`);
  });

  test('聚光目標沒有 aria-describedby 的原因文字（轉盤可按）時，只聚光按鈕本身', async () => {
    spinButton.removeAttribute('aria-describedby');
    await open();
    await click(button('下一步') as HTMLElement);
    await click(button('下一步') as HTMLElement);
    expect(styleOf(document.querySelector('.guide-spot') as Element)).toEqual({ left: '678px', top: '654px', width: '154px', height: '80px' });
  });

  test('aria-describedby 指到不存在的元素時，只聚光按鈕本身', async () => {
    spinButton.setAttribute('aria-describedby', 'gone');
    await open();
    await click(button('下一步') as HTMLElement);
    await click(button('下一步') as HTMLElement);
    expect(styleOf(document.querySelector('.guide-spot') as Element)).toEqual({ left: '678px', top: '654px', width: '154px', height: '80px' });
  });

  test('原因文字在按鈕上方時，聯集取兩者的最小與最大邊界', async () => {
    rects.set(reason, { left: 690, top: 600, width: 200, height: 20 });
    await open();
    await click(button('下一步') as HTMLElement);
    await click(button('下一步') as HTMLElement);
    // 聯集 686..890 × 600..726，外擴 8px
    expect(styleOf(document.querySelector('.guide-spot') as Element)).toEqual({ left: '678px', top: '592px', width: '220px', height: '142px' });
  });

  test('目標在可視範圍內：不捲動', async () => {
    await open();
    await click(button('下一步') as HTMLElement);
    await click(button('下一步') as HTMLElement);
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  test.each([
    ['上緣在視窗上方', { left: 1113, top: -30, width: 122, height: 44 }],
    ['下緣在視窗下方', { left: 1113, top: 790, width: 122, height: 44 }],
  ])('目標%s：先捲到畫面中央再量位置', async (_title, box) => {
    rects.set(addButton, box);
    scrollIntoView.mockImplementation(() => rects.set(addButton, { left: 1113, top: 378, width: 122, height: 44 }));
    await open();
    await click(button('下一步') as HTMLElement);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'center' });
    expect(scrollIntoView.mock.contexts).toEqual([addButton]);
    // 捲動之後的位置用來計算聚光與說明卡
    expect((document.querySelector('.guide-spot') as HTMLElement).style.top).toBe('370px');
  });
});

describe('視窗改變大小時即時重新定位（U-07、S-2）', () => {
  test('resize 之後在下一個畫面依新版面重算聚光與說明卡，停在同一步', async () => {
    await open();
    await click(button('下一步') as HTMLElement);
    expect(card().style.left).toBe('864px');

    setViewport(1000, 640);
    rects.set(addButton, { left: 833, top: 152, width: 122, height: 44 });
    window.dispatchEvent(new Event('resize'));
    // rAF 之前還沒有重算
    expect(card().style.left).toBe('864px');
    await flushFrames();

    expect(card().querySelector('.guide-pill')?.textContent).toBe('2／3');
    expect((document.querySelector('.guide-spot') as HTMLElement).style.left).toBe('825px');
    expect(card().style.left).toBe('584px');
    expect(document.querySelectorAll('.guide-mask')).toHaveLength(4);
  });

  test('連續很多次 resize：一個畫面只排一次 rAF', async () => {
    await open();
    for (let i = 0; i < 5; i += 1) window.dispatchEvent(new Event('resize'));
    expect(frames).toHaveLength(1);
    await flushFrames();
    window.dispatchEvent(new Event('resize'));
    expect(frames).toHaveLength(1);
  });

  test('重新定位不結束引導、不改變步驟，也不呼叫任何 IPC', async () => {
    const hunger = { getInitialState: vi.fn(), addMeal: vi.fn(), completeOnboarding: vi.fn() };
    window.hunger = hunger;
    await open();
    window.dispatchEvent(new Event('resize'));
    await flushFrames();
    expect(finished).toEqual([]);
    expect(hunger.getInitialState).not.toHaveBeenCalled();
    expect(hunger.addMeal).not.toHaveBeenCalled();
    expect(hunger.completeOnboarding).not.toHaveBeenCalled();
  });

  test('結束引導後移除 resize 監聽、取消排隊中的 rAF', async () => {
    await open();
    window.dispatchEvent(new Event('resize'));
    await click(button('略過引導') as HTMLElement);
    expect(cancelAnimationFrame).toHaveBeenCalledWith(1);
    const before = frames.length;
    window.dispatchEvent(new Event('resize'));
    expect(frames).toHaveLength(before);
  });
});
