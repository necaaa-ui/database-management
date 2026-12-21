import React from 'react';
import { useAuth, getRoleDashboard } from '../context/AuthContext';
import { VAAVE_LOGIN_URL } from '../services/api';
import { Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft, ExternalLink } from 'lucide-react';

const Unauthorized = () => {
  const { user } = useAuth();
  const targetHome = user ? getRoleDashboard(user.role) : null;

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B0F19] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white dark:bg-[#151D2F] p-8 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xl text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
          {user ? 'RBAC Access Boundary Restricted' : 'Institutional Registry Access Required'}
        </h2>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          {user ? (
            <>
              Your current account role (<strong className="text-rose-600 dark:text-rose-300">{user.role}</strong>) is not authorized to access this functional module.
            </>
          ) : (
            'Your account is either inactive or not registered in the NEC Alumni CRM registry. Please contact an administrator.'
          )}
        </p>
        <div className="pt-2 flex flex-col sm:flex-row gap-2.5 justify-center">
          {targetHome && targetHome !== '/' && (
            <Link
              to={targetHome}
              className="inline-flex items-center justify-center gap-2 bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold px-4 py-2.5 rounded-lg text-xs shadow-sm transition-all"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Return to Assigned Workspace</span>
            </Link>
          )}
          <a
            href={VAAVE_LOGIN_URL}
            className="inline-flex items-center justify-center gap-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-bold px-4 py-2.5 rounded-lg text-xs border border-slate-200 dark:border-slate-700 transition-all"
          >
            <ExternalLink className="w-4 h-4" />
            <span>Back to NEC Alumni Portal</span>
          </a>
        </div>
      </div>
    </div>
  );
};

export default Unauthorized;
