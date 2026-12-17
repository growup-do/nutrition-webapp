import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { C } from './tokens';
import './styles.css';

// CSS からも tokens.ts の色を使えるようにする（styles.css は var(--accent) などで参照する）
const root = document.documentElement.style;
root.setProperty('--accent', C.accent);
root.setProperty('--accent-dark', C.accentDark);
root.setProperty('--accent-soft', C.accentSoft);
root.setProperty('--accent-line', C.accentLine);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
