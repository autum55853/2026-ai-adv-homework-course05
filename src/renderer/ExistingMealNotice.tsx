import { ArrowRight, Info } from 'lucide-react';
import { useEffect, useRef } from 'react';

interface ExistingMealNoticeProps {
  // main 端既有的名稱（不是使用者輸入的寫法），一律以文字節點顯示（SEC-D #9、SEC-E #5）
  existingName: string;
  // 去掉前後空白後與既有名稱逐字相同；只差大小寫或全形半形算字面不同，標題改為「已有類似名稱：X」
  literal: boolean;
  // 目前時段的名稱（早餐、午餐…）
  periodLabel: string;
  // 既有那一筆原本就已勾選目前時段（G3）：不自動加勾，改提示「已在〇〇清單中」並提供「帶我去看」
  inCurrentPeriod: boolean;
  onShowMe: () => void;
}

// 「帶我去看」出現時取得焦點（設計稿 18、33）。只在按鈕掛上的那一刻搶焦點：
// 使用者在同樣的 G3 狀態之間改打別的名稱時，按鈕維持原樣、焦點留在名稱欄。
function ShowMeButton({ onShowMe }: { onShowMe: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    (ref.current as HTMLButtonElement).focus();
  }, []);
  return (
    <button ref={ref} type="button" className="control" onClick={onShowMe}>
      <ArrowRight aria-hidden="true" size={18} strokeWidth={2} />
      帶我去看
    </button>
  );
}

// 新增時撞名的綠色提示框（設計稿 17、18、32、33、34，docs/design/README.md §4.6、§8.8 並存規則表）。
// 標題與內文只有四種組合（字面相同／不同 × 是否已在目前時段）；只有標題列會因字面不同而改成「已有類似名稱」。
export function ExistingMealNotice({ existingName, literal, periodLabel, inCurrentPeriod, onShowMe }: ExistingMealNoticeProps) {
  const title = literal
    ? inCurrentPeriod
      ? `「${existingName}」已經在${periodLabel}清單中`
      : `「${existingName}」已經在餐點庫裡，不會新增第二筆`
    : `已有類似名稱：${existingName}`;
  const added = `下面是它目前的時段，已自動加勾「${periodLabel}」（標示「新加」）。`;
  const inList = '可以按「帶我去看」回到清單找到它；或在下面調整它的其他時段。';
  let text: string;
  if (inCurrentPeriod) {
    text = literal ? `不需要再新增。${inList}` : `「${existingName}」已經在${periodLabel}清單中，不需要再新增。${inList}`;
  } else {
    text = literal
      ? `${added}按「儲存時段」才會儲存；按取消則維持原樣。`
      : `「${existingName}」已經在餐點庫裡，不會新增第二筆。${added}按「儲存時段」才會儲存，名稱維持「${existingName}」；按取消則維持原樣。`;
  }
  return (
    <div className="existing-notice">
      <Info aria-hidden="true" size={20} strokeWidth={2} />
      <div className="existing-notice-content">
        <p className="existing-notice-title">{title}</p>
        <p className="existing-notice-text">{text}</p>
        {inCurrentPeriod && <ShowMeButton onShowMe={onShowMe} />}
      </div>
    </div>
  );
}
