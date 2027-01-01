import { expect, test, vi } from 'vitest';
import { createQuitGate } from '../../src/shared/quit-gate';

// 可手動放行的 drain：模擬關閉當下仍在進行的寫入
function deferred() {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}
const makeEvent = () => ({ preventDefault: vi.fn() });

test('第一次要結束：先攔下，等寫入清空後才再次要求結束', async () => {
  const pending = deferred();
  const quit = vi.fn();
  const gate = createQuitGate(() => pending.promise, quit);
  const first = makeEvent();

  gate(first);
  expect(first.preventDefault).toHaveBeenCalledTimes(1);
  await Promise.resolve();
  expect(quit).not.toHaveBeenCalled();

  pending.resolve();
  await vi.waitFor(() => expect(quit).toHaveBeenCalledTimes(1));

  // 再次要求結束（由 quit 觸發）：放行，不再攔
  const second = makeEvent();
  gate(second);
  expect(second.preventDefault).not.toHaveBeenCalled();
  expect(quit).toHaveBeenCalledTimes(1);
});

test('等待期間重複要求結束：一樣攔下，只等一次、只結束一次', async () => {
  const pending = deferred();
  const drain = vi.fn(() => pending.promise);
  const quit = vi.fn();
  const gate = createQuitGate(drain, quit);
  const events = [makeEvent(), makeEvent(), makeEvent()];

  events.forEach(gate);
  expect(events.every((event) => event.preventDefault.mock.calls.length === 1)).toBe(true);
  expect(drain).toHaveBeenCalledTimes(1);

  pending.resolve();
  await vi.waitFor(() => expect(quit).toHaveBeenCalledTimes(1));
});

test('等待失敗也要結束，不能讓 App 關不掉', async () => {
  const pending = deferred();
  const quit = vi.fn();
  const gate = createQuitGate(() => pending.promise, quit);

  gate(makeEvent());
  pending.reject(new Error('boom'));
  await vi.waitFor(() => expect(quit).toHaveBeenCalledTimes(1));
});
