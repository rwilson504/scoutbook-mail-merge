import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App.js';
import { precacheCarlito } from './adapters/pdf/load-fonts.js';
import './styles.css';

const container = document.getElementById('root');
if (!container) throw new Error('Root element missing');

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// After the first render, so the fonts never delay the page the leader is waiting on.
const warm = (): void => precacheCarlito();
if (window.requestIdleCallback) window.requestIdleCallback(warm);
else window.setTimeout(warm, 0);
