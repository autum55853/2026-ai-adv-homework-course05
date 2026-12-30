// @vitest-environment jsdom
import { act, createElement } from 'react';
import { afterEach, expect, test } from 'vitest';
import { useNotEnoughPopup } from '../../src/renderer/use-not-enough-popup';
import type { Mounted } from './support/render';
import { mount } from './support/render';

let mounted: Mounted | undefined;

afterEach(async () => {
  await mounted?.unmount();
  mounted = undefined;
});

// 把 hook 掛在一個空元件裡，回傳最新一次的結果
async function setup() {
  const holder: { current: ReturnType<typeof useNotEnoughPopup> | null } = { current: null };
  function Probe() {
    holder.current = useNotEnoughPopup();
    return null;
  }
  mounted = await mount(createElement(Probe));
  const hook = () => holder.current as ReturnType<typeof useNotEnoughPopup>;
  const call = async (action: () => void) => {
    await act(async () => action());
  };
  return { hook, call };
}

test('一開始沒有彈窗', async () => {
  const { hook } = await setup();
  expect(hook().open).toBeNull();
});

test('第一次到達不足 3 個的時段：跳窗；關閉後同一時段這次開啟不再跳', async () => {
  const { hook, call } = await setup();
  await call(() => hook().arrive('dinner', 1));
  expect(hook().open).toBe('dinner');

  await call(() => hook().dismiss());
  expect(hook().open).toBeNull();

  await call(() => hook().arrive('dinner', 1));
  expect(hook().open).toBeNull();
  await call(() => hook().arrive('dinner', 0)); // 數量變了也一樣：同一時段只跳一次
  expect(hook().open).toBeNull();
});

test('不同時段各跳一次', async () => {
  const { hook, call } = await setup();
  await call(() => hook().arrive('dinner', 2));
  await call(() => hook().dismiss());
  await call(() => hook().arrive('latenight', 0));
  expect(hook().open).toBe('latenight');
});

test('到達時已經足夠（3 個以上）：不跳窗，也不算跳過；之後變成不足再到達仍跳一次', async () => {
  const { hook, call } = await setup();
  await call(() => hook().arrive('lunch', 3));
  expect(hook().open).toBeNull();
  await call(() => hook().arrive('lunch', 12));
  expect(hook().open).toBeNull();

  await call(() => hook().arrive('lunch', 2)); // 刪除後變成不足，再切過去
  expect(hook().open).toBe('lunch');
});

test('show：儲存或刪除造成不足時直接跳窗，不受只跳一次限制（#16、#17、#18 呼叫）', async () => {
  const { hook, call } = await setup();
  await call(() => hook().arrive('dinner', 1));
  await call(() => hook().dismiss());

  await call(() => hook().show('dinner'));
  expect(hook().open).toBe('dinner');
  await call(() => hook().dismiss());
  await call(() => hook().show('dinner'));
  expect(hook().open).toBe('dinner');
});

test('show 跳過的窗也算「這次開啟已跳過窗」：之後第一次切到該時段不再重複跳', async () => {
  const { hook, call } = await setup();
  await call(() => hook().show('breakfast'));
  await call(() => hook().dismiss());
  await call(() => hook().arrive('breakfast', 2));
  expect(hook().open).toBeNull();
});

test('arrive、show、dismiss 的函式身分穩定（可放進 effect 的依賴陣列）', async () => {
  const { hook, call } = await setup();
  const before = { arrive: hook().arrive, show: hook().show, dismiss: hook().dismiss };
  await call(() => hook().arrive('dinner', 0));
  expect({ arrive: hook().arrive, show: hook().show, dismiss: hook().dismiss }).toEqual(before);
  expect(hook().arrive).toBe(before.arrive);
  expect(hook().dismiss).toBe(before.dismiss);
});
