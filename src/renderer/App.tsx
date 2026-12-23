import { UtensilsCrossed } from 'lucide-react';

// 空殼畫面：頁首左側為品牌圖示、「Hunger」與副標「現在吃什麼」（設計稿 01）。
export function App() {
  return (
    <header className="app-header">
      <div className="brand">
        <span className="brand-logo">
          <UtensilsCrossed aria-hidden="true" size={24} strokeWidth={2} />
        </span>
        <div className="brand-text">
          <h1 className="brand-name">Hunger</h1>
          <p className="brand-subtitle">現在吃什麼</p>
        </div>
      </div>
    </header>
  );
}
