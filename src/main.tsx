import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { StoreProvider } from './state/store';
import './theme.css';

// A tab left open across a deploy can ask for a page's code under its old file name, which the
// new deploy no longer has. Reload to pick up the new files (Vite's documented remedy:
// https://vite.dev/guide/build#load-error-handling), at most once every 10 seconds, so a real
// network failure shows its error instead of reloading over and over.
window.addEventListener('vite:preloadError', (event) => {
  const key = 'atlas:reloaded-for-update';
  const last = Number(sessionStorage.getItem(key) || 0);
  if (Date.now() - last < 10_000) return;
  sessionStorage.setItem(key, String(Date.now()));
  event.preventDefault();
  window.location.reload();
});

const root = document.getElementById('root');
if (!root) throw new Error('#root element missing from index.html');
createRoot(root).render(
  <StrictMode>
    <StoreProvider>
      <App />
    </StoreProvider>
  </StrictMode>,
);
