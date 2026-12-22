import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource/ubuntu/latin-400.css';
import '@fontsource/ubuntu/latin-500.css';
import '@fontsource/ubuntu/latin-700.css';
import './index.css';
import App from './App';
import { wakeServer } from './services/userService';

wakeServer();

// A tab left open during a release asks for page files that no longer exist: load the new version.
// At most once in ten seconds, so a file that is really unreachable does not reload forever.
window.addEventListener('vite:preloadError', () => {
  if (Date.now() - Number(sessionStorage.getItem('reloadedAt')) < 10000) return;
  sessionStorage.setItem('reloadedAt', String(Date.now()));
  window.location.reload();
});

const root = ReactDOM.createRoot(
  document.getElementById('root') as HTMLElement
);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

