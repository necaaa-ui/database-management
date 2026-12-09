import React, { useEffect, useRef } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { AuthProvider, useAuth, getRoleDashboard, VALID_ROLES } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import Login from './pages/Login';
import StudentRegister from './pages/StudentRegister';
import BaseDashboard from './pages/BaseDashboard';
import AnalyticsDashboard from './pages/AnalyticsDashboard';
import Unauthorized from './pages/Unauthorized';

// Role Guard Component
const RoleGuard = ({ children, allowedRoles }) => {
  const { user, isAuthenticated } = useAuth();

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return children;
};

// Guest Guard Component (allows fresh SSO callbacks, otherwise redirects to /dashboard)
const GuestGuard = ({ children }) => {
  const { user, isAuthenticated } = useAuth();
  const location = useLocation();
  const params = new URLSearchParams(location.search);

  if (params.has('sso_token') || params.has('sso_error')) {
    return children;
  }

  if (isAuthenticated && user) {
    const target = getRoleDashboard(user.role);
    if (target && target !== '/login') {
      return <Navigate to={target} replace />;
    }
  }

  return children;
};

// Root Redirect Component
const RootRedirect = () => {
  const { user, isAuthenticated } = useAuth();
  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }
  const target = getRoleDashboard(user.role);
  return <Navigate to={target && target !== '/login' ? target : '/login'} replace />;
};

function AppRoutes() {
  const location = useLocation();
  const navigate = useNavigate();
  const { loginWithSSOToken } = useAuth();
  const handledSSOTokenRef = useRef(null);

  const params = new URLSearchParams(location.search);
  const ssoToken = params.get('sso_token');

  useEffect(() => {
    if (!ssoToken || handledSSOTokenRef.current === ssoToken) {
      return;
    }
    handledSSOTokenRef.current = ssoToken;

    loginWithSSOToken(ssoToken).then((res) => {
      if (res.success) {
        navigate(res.targetPath || '/dashboard', { replace: true });
      } else {
        navigate(`/login?sso_error=${encodeURIComponent(res.message || 'Vaave SSO authentication failed.')}`, {
          replace: true
        });
      }
    });
  }, [ssoToken, loginWithSSOToken, navigate]);

  if (ssoToken) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B0F19] flex flex-col items-center justify-center px-4 text-slate-900 dark:text-slate-100">
        <div className="w-full max-w-sm bg-white dark:bg-[#151D2F] p-8 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-lg text-center">
          <div className="w-10 h-10 mx-auto mb-4 rounded-full border-4 border-[#7C3AED]/20 border-t-[#7C3AED] animate-spin" />
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Signing in via NEC Alumni SSO
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
            Verifying your institutional role and loading your dashboard...
          </p>
        </div>
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route
        path="/login"
        element={
          <GuestGuard>
            <Login />
          </GuestGuard>
        }
      />
      <Route
        path="/register"
        element={
          <GuestGuard>
            <StudentRegister />
          </GuestGuard>
        }
      />
      <Route path="/unauthorized" element={<Unauthorized />} />

      {/* Unified Role-Resolved Dashboard Route */}
      <Route
        path="/dashboard"
        element={
          <RoleGuard allowedRoles={VALID_ROLES}>
            <BaseDashboard />
          </RoleGuard>
        }
      />

      {/* Legacy Role Paths Redirected to Unified /dashboard */}
      <Route path="/student" element={<Navigate to="/dashboard" replace />} />
      <Route path="/staff" element={<Navigate to="/dashboard" replace />} />
      <Route path="/back-office" element={<Navigate to="/dashboard" replace />} />
      <Route path="/head-officer" element={<Navigate to="/dashboard" replace />} />
      <Route path="/head-office" element={<Navigate to="/dashboard" replace />} />
      <Route path="/admin" element={<Navigate to="/dashboard" replace />} />

      {/* Analytics Dashboard Route for Head Officer, Admin, and Back Officer */}
      <Route
        path="/analytics"
        element={
          <RoleGuard allowedRoles={['HEAD_OFFICER', 'ADMIN', 'CHAMBER_BACK_OFFICER', 'BACK_OFFICER']}>
            <AnalyticsDashboard />
          </RoleGuard>
        }
      />

      <Route
        path="/dashboard/analytics"
        element={
          <RoleGuard allowedRoles={['HEAD_OFFICER', 'ADMIN', 'CHAMBER_BACK_OFFICER', 'BACK_OFFICER']}>
            <AnalyticsDashboard />
          </RoleGuard>
        }
      />

      <Route path="*" element={<RootRedirect />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <GoogleOAuthProvider clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID || '111111111111-exampleclientid.apps.googleusercontent.com'}>
        <AuthProvider>
          <Router basename={import.meta.env.VITE_APP_BASE_PATH || '/'}>
            <AppRoutes />
          </Router>
        </AuthProvider>
      </GoogleOAuthProvider>
    </ThemeProvider>
  );
}
