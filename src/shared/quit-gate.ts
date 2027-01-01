// 關閉 App 前的閘門（L-023）：第一次要結束時先攔下，等進行中的寫入完成才真的結束。
// 畫面上看不到的寫入（例如「引導已完成」的旗標）若在關閉時還沒落地，下次開啟就會遺失。
// drain 失敗也一定要結束，不能讓 App 關不掉；等待期間重複的結束要求一樣攔下，只等一次、只結束一次。
interface QuitEvent {
  preventDefault(): void;
}

export function createQuitGate(drain: () => Promise<void>, quit: () => void): (event: QuitEvent) => void {
  let draining = false;
  let drained = false;
  return (event) => {
    if (drained) return;
    event.preventDefault();
    if (draining) return;
    draining = true;
    void drain()
      .catch(() => undefined)
      .then(() => {
        drained = true;
        quit();
      });
  };
}
