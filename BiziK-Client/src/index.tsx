import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource/ubuntu/latin-400.css';
import '@fontsource/ubuntu/latin-500.css';
import '@fontsource/ubuntu/latin-700.css';
import './index.css';
import axios from 'axios';
import App from './App';
import { wakeServer } from './services/userService';

wakeServer();

// The server no longer accepts the sign-in: after the reload the page itself asks to sign in again
axios.interceptors.response.use(undefined, (error) => {
  if (error.response?.status === 401) {
    sessionStorage.removeItem('token');
    window.location.reload();
  }
  return Promise.reject(error);
});

// A tab left open during a release asks for page files that no longer exist: load the new version.
// Once per version (its file name is the mark), so a file that is really unreachable does not reload forever.
window.addEventListener('vite:preloadError', () => {
  if (sessionStorage.getItem('reloadedFrom') === import.meta.url) return;
  sessionStorage.setItem('reloadedFrom', import.meta.url);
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

