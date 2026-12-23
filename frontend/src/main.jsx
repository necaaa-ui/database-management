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

// Older Vaave buttons target a path served by Apache's SPA fallback.
const { pathname, hostname, search } = window.location;
const legacy = /^\/database-management\/api\/dashboard\/sso\/?$/.test(pathname);
const callback = legacy || /^\/(api|dbms)\/dashboard\/sso\/?$/.test(pathname);
const params = new URLSearchParams(search);
const canForward = legacy && hostname === 'necalumni.nec.edu.in' &&
  window.location.protocol === 'https:' && !params.has('error') &&
  ['token', 'sso_token', 'data'].some(key => params.get(key));

if (callback) window.history.replaceState(null, '', pathname);
if (canForward) {
  // Preserve the original encoding. Only Express can validate and issue a session.
  window.location.replace('/dbms/dashboard/sso' + search);
} else {
  ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
      {callback ? (
        <main className="mx-auto max-w-lg p-8" role="alert">
          <h1 className="text-xl font-bold">CRM sign-in is unavailable</h1>
          <p>Please retry from the alumni portal. If sign-in still fails, report an SSO callback error to the administrator.</p>
        </main>
      ) : <App />}
    </React.StrictMode>,
  );
}
