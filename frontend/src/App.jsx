import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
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
