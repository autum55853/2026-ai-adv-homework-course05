// 單元測試共用：jsdom 沒有的瀏覽器功能，補上可預測的替身（vitest setupFiles，見 vitest.config.mts）。
// - canvas 2D：jsdom 的 getContext 回傳 null。替身的 measureText 以「字級 × 字數」回傳寬度，所以 16px 的 8 個字寬 128。
// - document.fonts：jsdom 沒有 FontFaceSet。替身的 load 立即完成。
// 這裡用直接指派、不用 vi.spyOn：各測試檔的 vi.restoreAllMocks() 會還原 spyOn，替身就消失了。
// node 環境（tests/acceptance/unit）沒有 document，整份略過。
if (typeof document !== 'undefined') {
  const fakeContext = {
    font: '',
    measureText(text: string) {
      const px = Number(/(\d+(?:\.\d+)?)px/.exec(this.font)?.[1] ?? 0);
      return { width: [...text].length * px };
    },
  };
  HTMLCanvasElement.prototype.getContext = (() => fakeContext) as unknown as HTMLCanvasElement['getContext'];
  Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: { load: () => Promise.resolve([]) },
  });
}
