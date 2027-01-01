import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        // Force-check for a newer SW on every visit so returning users
        // never stay stuck on a stale cached build (e.g. missing intro).
        reg.update().catch(() => undefined);
        let reloading = false;
        reg.addEventListener('updatefound', () => {
          const worker = reg.installing;
          if (!worker) return;
          worker.addEventListener('statechange', () => {
            // A new worker took control: reload once so the fresh HTML/JS
            // (network-first) renders immediately instead of next visit.
            if (worker.state === 'activated' && navigator.serviceWorker.controller && !reloading) {
              reloading = true;
              window.location.reload();
            }
          });
        });
      })
      .catch(() => undefined);
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
