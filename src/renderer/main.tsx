import '@fontsource-variable/noto-sans-tc/wght.css';
import './styles.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';

const container = document.getElementById('root');
if (container === null) {
  throw new Error('找不到 #root，無法掛載畫面');
}

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
