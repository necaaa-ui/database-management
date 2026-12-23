import React, { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth, getRoleDashboard, VALID_ROLES } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { redirectToPortalLogin } from './services/api';
import StudentDashboard from './pages/StudentDashboard';
import StaffDashboard from './pages/StaffDashboard';
import BackOfficeDashboard from './pages/BackOfficeDashboard';
import HeadOfficerDashboard from './pages/HeadOfficerDashboard';
import AdminDashboard from './pages/AdminDashboard';
import BaseDashboard from './pages/BaseDashboard';
import AnalyticsDashboard from './pages/AnalyticsDashboard';
import Unauthorized from './pages/Unauthorized';

const PortalLoginRedirect = () => {
  useEffect(() => {
    redirectToPortalLogin();
  }, []);

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B0F19] flex flex-col items-center justify-center px-4 text-slate-900 dark:text-slate-100">
      <div className="w-full max-w-sm bg-white dark:bg-[#151D2F] p-8 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-lg text-center">
        <div className="w-10 h-10 mx-auto mb-4 rounded-full border-4 border-[#7C3AED]/20 border-t-[#7C3AED] animate-spin" />
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          Redirecting to NEC Alumni Portal
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
          Please sign in via the official Vaave Alumni Portal...
        </p>
      </div>
    </div>
  );
};

const RoleGuard = ({ children, allowedRoles }) => {
  const { user, loading, isAuthenticated } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B0F19] flex flex-col items-center justify-center px-4 text-slate-900 dark:text-slate-100">
        <div className="w-full max-w-sm bg-white dark:bg-[#151D2F] p-8 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-lg text-center">
          <div className="w-10 h-10 mx-auto mb-4 rounded-full border-4 border-[#7C3AED]/20 border-t-[#7C3AED] animate-spin" />
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Verifying Session
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
            Loading your institutional workspace...
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <PortalLoginRedirect />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return children;
};

const RootRedirect = () => {
  const { user, loading, isAuthenticated } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B0F19] flex flex-col items-center justify-center px-4 text-slate-900 dark:text-slate-100">
        <div className="w-10 h-10 rounded-full border-4 border-[#7C3AED]/20 border-t-[#7C3AED] animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <PortalLoginRedirect />;
  }

  const target = getRoleDashboard(user.role);
  if (!target || target === '/') {
    return <Navigate to="/unauthorized" replace />;
  }

  return <Navigate to={target} replace />;
};

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/login" element={<PortalLoginRedirect />} />
      <Route path="/register" element={<PortalLoginRedirect />} />
      <Route path="/unauthorized" element={<Unauthorized />} />

      {/* Direct Role Dashboard Routes */}
      <Route
        path="/student"
        element={
          <RoleGuard allowedRoles={['STUDENT_COORDINATOR']}>
            <StudentDashboard />
          </RoleGuard>
        }
      />
      <Route
        path="/staff"
        element={
          <RoleGuard allowedRoles={['STAFF_COORDINATOR']}>
            <StaffDashboard />
          </RoleGuard>
        }
      />
      <Route
        path="/back-office"
        element={
          <RoleGuard allowedRoles={['CHAMBER_BACK_OFFICER', 'BACK_OFFICER']}>
            <BackOfficeDashboard />
          </RoleGuard>
        }
      />
      <Route
        path="/head-office"
        element={
          <RoleGuard allowedRoles={['HEAD_OFFICER']}>
            <HeadOfficerDashboard />
          </RoleGuard>
        }
      />
      <Route
        path="/head-officer"
        element={
          <RoleGuard allowedRoles={['HEAD_OFFICER']}>
            <HeadOfficerDashboard />
          </RoleGuard>
        }
      />
      <Route
        path="/admin"
        element={
          <RoleGuard allowedRoles={['ADMIN']}>
            <AdminDashboard />
          </RoleGuard>
        }
      />

      {/* Unified Role-Resolved Dashboard Route */}
      <Route
        path="/dashboard"
        element={
          <RoleGuard allowedRoles={VALID_ROLES}>
            <BaseDashboard />
          </RoleGuard>
        }
      />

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

const resolveRouterBasename = () => {
  if (import.meta.env.VITE_APP_BASE_PATH) return import.meta.env.VITE_APP_BASE_PATH;
  if (typeof window !== 'undefined' && window.location.pathname.startsWith('/database-management')) {
    return '/database-management';
  }
  return '/';
};

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <Router basename={resolveRouterBasename()}>
          <AppRoutes />
        </Router>
      </AuthProvider>
    </ThemeProvider>
  );
}
