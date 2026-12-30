import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

// Register the service worker so the game can be installed to the home screen
// (iPhone / iPad / Android / Windows / macOS) and works offline. Production only.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then(() => {
        // Chrome only offers the install prompt once a service worker controls
        // the page. On the very first visit the worker activates after load, so
        // reload once (per session) to hand control over — this makes the native
        // "Add to Home Screen" prompt available right away.
        if (navigator.serviceWorker.controller) return;
        const reloadOnce = () => {
          if (sessionStorage.getItem('krillion-sw-reloaded') === '1') return;
          sessionStorage.setItem('krillion-sw-reloaded', '1');
          window.location.reload();
        };
        navigator.serviceWorker.addEventListener('controllerchange', reloadOnce);
        // Safety net in case the worker claimed control before we listened.
        setTimeout(() => {
          if (navigator.serviceWorker.controller) reloadOnce();
        }, 1500);
      })
      .catch(() => {
        // Installability is a bonus; ignore registration failures.
      });
  });
}
