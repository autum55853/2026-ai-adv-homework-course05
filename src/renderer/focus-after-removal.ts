// 清單中的某一列離開後，焦點要去的相鄰列（設計 §4.10「不足彈窗關閉後的焦點」、契約 §7.6，U-05）：
// 先取原位置的下一列，沒有下一列時取上一列。ids 是離開之前清單由上往下的餐點 id。
export interface Neighbors {
  next: string | null;
  prev: string | null;
}

export function neighborsOf(ids: readonly string[], removedId: string): Neighbors {
  const index = ids.indexOf(removedId);
  return { next: ids[index + 1] ?? null, prev: index > 0 ? ids[index - 1] : null };
}

// 取第一個存在的候選目標；候選都不存在時用 fallback（清單標題的「新增餐點」）。
export function firstAvailable<T>(candidates: readonly (T | undefined)[], fallback: T): T {
  return candidates.find((candidate) => candidate !== undefined) ?? fallback;
}
