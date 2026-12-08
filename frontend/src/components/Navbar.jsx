import React, { useState } from 'react';
import { useAuth, getRoleDashboard } from '../context/AuthContext';
import { ThemeToggle } from '../context/ThemeContext';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { LogOut, Shield, Building2, BarChart3, GraduationCap, LayoutDashboard } from 'lucide-react';

const roleColorMap = {
  STUDENT_COORDINATOR: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700/80',
  STAFF_COORDINATOR: 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-700/80',
  CHAMBER_BACK_OFFICER: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700/80',
  BACK_OFFICER: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700/80',
  HEAD_OFFICER: 'bg-[#EDE9FE] text-[#6D28D9] border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-700/80',
  ADMIN: 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-700/80'
};

const roleLabelMap = {
  STUDENT_COORDINATOR: 'Student Coordinator',
  STAFF_COORDINATOR: 'Staff Coordinator',
  CHAMBER_BACK_OFFICER: 'Chamber Back Officer',
  BACK_OFFICER: 'Chamber Back Officer',
  HEAD_OFFICER: 'Head Officer',
  ADMIN: 'System Admin'
};

const Navbar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [logoError, setLogoError] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  if (!user) return null;

  const dashboardPath = getRoleDashboard(user.role);
  const isAnalyticsActive = location.pathname.startsWith('/analytics') || location.pathname.startsWith('/dashboard/analytics');
  const canViewAnalytics = ['ADMIN', 'HEAD_OFFICER', 'CHAMBER_BACK_OFFICER', 'BACK_OFFICER'].includes(user.role);

  return (
    <header className="sticky top-0 z-40 shadow-sm flex flex-col">

      {/* Top Institutional Header Bar */}
      <div className="bg-white/95 dark:bg-[#151D2F]/95 backdrop-blur-md text-slate-900 dark:text-slate-100 border-b border-slate-200/80 dark:border-slate-800 py-2.5 transition-colors">
        <div className="flex items-center justify-between max-w-[1600px] w-[96%] mx-auto gap-4">

          <Link to={dashboardPath} className="flex items-center gap-3 group min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#F5F3FF] dark:bg-purple-950/60 border border-purple-200/90 dark:border-purple-800/70 flex items-center justify-center shadow-sm group-hover:border-[#7C3AED] transition-all shrink-0 overflow-hidden">
              {!logoError ? (
                <img
                  src={`${import.meta.env.BASE_URL}favicon.ico`}
                  alt="NEC Logo"
                  onError={() => setLogoError(true)}
                  className="w-7 h-7 object-contain"
                />
              ) : (
                <GraduationCap className="w-5 h-5 text-[#7C3AED] dark:text-purple-400" />
              )}
            </div>
            <div className="min-w-0">
              <h1 className="font-extrabold font-display text-base sm:text-lg tracking-tight text-slate-900 dark:text-white group-hover:text-[#7C3AED] dark:group-hover:text-purple-300 transition-colors truncate">
                National Engineering College
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold tracking-wide truncate">
                Alumni Association, Kovilpatti
              </p>
            </div>
          </Link>

          {/* Right User Identity Pill, Theme Toggle & Logout */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden sm:flex items-center gap-2 bg-slate-50 dark:bg-slate-800/80 px-3 py-1.5 rounded-xl border border-slate-200/80 dark:border-slate-700">
              <div className="w-6 h-6 rounded-full bg-[#7C3AED] text-white flex items-center justify-center font-bold text-[11px]">
                {user.name ? user.name.charAt(0).toUpperCase() : 'U'}
              </div>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100 max-w-[180px] truncate">
                {user.name}
              </span>
            </div>

            <ThemeToggle />

            <button
              onClick={handleLogout}
              type="button"
              className="flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 px-3 py-2 rounded-lg border border-slate-200/80 dark:border-slate-700 transition-all"
              title="Sign out of system"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>

        </div>
      </div>

      {/* Primary Violet Navigation Strip */}
      <div className="bg-[#7C3AED] text-white border-b border-[#6D28D9] py-2 shadow-sm">
        <div className="flex items-center justify-between max-w-[1600px] w-[96%] mx-auto gap-4">

          <nav className="flex items-center gap-2 text-xs font-bold tracking-wider uppercase">
            <Link
              to={dashboardPath}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all ${
                !isAnalyticsActive
                  ? 'bg-white/15 text-white shadow-sm'
                  : 'text-purple-100 hover:bg-white/10 hover:text-white'
              }`}
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span>Dashboard</span>
            </Link>

            {canViewAnalytics && (
              <Link
                to="/analytics"
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all ${
                  isAnalyticsActive
                    ? 'bg-white/20 text-white shadow-sm ring-1 ring-white/25'
                    : 'bg-[#6D28D9] text-white hover:bg-[#5B21B6]'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Analytics</span>
                <span className="text-[9px] bg-rose-500 text-white font-extrabold px-1.5 py-0.5 rounded-full tracking-tight ml-0.5">
                  NEW
                </span>
              </Link>
            )}
          </nav>

          {/* Department & Role Pills */}
          <div className="flex items-center gap-2.5 shrink-0">
            {user.department && (
              <div className="hidden md:flex items-center gap-1.5 text-xs font-semibold text-purple-50 bg-[#6D28D9]/90 px-3 py-1 rounded-full border border-purple-400/30">
                <Building2 className="w-3.5 h-3.5 text-purple-200" />
                <span>{user.department}</span>
              </div>
            )}

            <div className={`flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full border shadow-sm ${roleColorMap[user.role] || 'bg-slate-100 text-slate-800 border-slate-200'}`}>
              <Shield className="w-3.5 h-3.5" />
              <span className="whitespace-nowrap">{roleLabelMap[user.role] || user.role}</span>
            </div>
          </div>

        </div>
      </div>

    </header>
  );
};

export default Navbar;
