import { act } from 'react';
import type { ReactElement } from 'react';
import { createRoot } from 'react-dom/client';

// React 的 act() 需要這個旗標，否則會警告
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

export interface Mounted {
  container: HTMLElement;
  // 用新的元素重新繪製同一個根（模擬 props 改變）
  rerender: (element: ReactElement) => void;
  unmount: () => Promise<void>;
}

// 把元素掛到 jsdom 的 document（要掛上才有焦點行為），回傳容器與卸載函式
export async function mount(element: ReactElement): Promise<Mounted> {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(element);
  });
  return {
    container,
    rerender: (next) => root.render(next),
    unmount: async () => {
      await act(async () => {
        root.unmount();
      });
      container.remove();
    },
  };
}

export async function click(element: Element): Promise<void> {
  await act(async () => {
    (element as HTMLElement).click();
  });
}

// 在元素上送出 keydown（會冒泡），回傳事件是否沒被 preventDefault
export async function keydown(element: Element, key: string, init: KeyboardEventInit = {}): Promise<boolean> {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
  await act(async () => {
    element.dispatchEvent(event);
  });
  return !event.defaultPrevented;
}

// 滑鼠：游標移進元素（mouseover 會冒泡，React 的 onMouseOver 收得到）、移出視窗（mouseout 且沒有去處，等於離開所有祖先）、在元素上按下
export async function mouseOver(element: Element): Promise<void> {
  await act(async () => {
    element.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
  });
}

export async function mouseOut(element: Element): Promise<void> {
  await act(async () => {
    element.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: null }));
  });
}

export async function mouseDown(element: Element): Promise<void> {
  await act(async () => {
    element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  });
}

// 焦點：真的讓元素取得／失去焦點（需要已掛在 document 上，mount() 會做）
export async function focus(element: HTMLElement): Promise<void> {
  await act(async () => {
    element.focus();
  });
}

export async function blur(element: HTMLElement): Promise<void> {
  await act(async () => {
    element.blur();
  });
}

// 觸發 CSS transition 結束（會冒泡）。jsdom 沒有 TransitionEvent，所以在一般事件上補 propertyName
export async function endTransition(target: Element, propertyName = 'transform'): Promise<void> {
  const event = Object.assign(new Event('transitionend', { bubbles: true }), { propertyName });
  await act(async () => {
    target.dispatchEvent(event);
  });
}

// 模擬使用者在文字欄位輸入：透過原生 setter 改值再送出 input 事件，React 的 onChange 才會被觸發
export async function type(input: HTMLInputElement, value: string): Promise<void> {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  await act(async () => {
    setter?.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
