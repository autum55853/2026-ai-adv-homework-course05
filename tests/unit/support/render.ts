import { act } from 'react';
import type { ReactElement } from 'react';
import { createRoot } from 'react-dom/client';

// React 的 act() 需要這個旗標，否則會警告
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

export interface Mounted {
  container: HTMLElement;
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
export async function keydown(element: Element, key: string): Promise<boolean> {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  await act(async () => {
    element.dispatchEvent(event);
  });
  return !event.defaultPrevented;
}
