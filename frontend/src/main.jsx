import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';

// Suppress informational React Router future flag warnings
const originalWarn = console.warn;
console.warn = (...args) => {
  if (typeof args[0] === 'string' && args[0].includes('React Router Future Flag Warning')) {
    return;
  }
  originalWarn(...args);
};

// A callback served by the SPA means the reverse proxy missed the API.
// Strip the token and stop before the auth guard sends the user back to Vaave.
const misroutedCallback = /\/api\/dashboard\/sso\/?$/.test(window.location.pathname);
if (misroutedCallback) {
  window.history.replaceState(null, '', window.location.pathname);
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {misroutedCallback ? (
      <main className="mx-auto max-w-lg p-8" role="alert">
        <h1 className="text-xl font-bold">CRM sign-in is unavailable</h1>
        <p>The sign-in request reached the website instead of the CRM API. Please contact the administrator and report an SSO routing error.</p>
      </main>
    ) : <App />}
  </React.StrictMode>,
);
