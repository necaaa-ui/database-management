import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { ThemeToggle } from '../context/ThemeContext';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { GraduationCap, Lock, Mail, ArrowRight, ShieldCheck, UserCheck, AlertCircle, UserPlus, Eye, EyeOff } from 'lucide-react';
import { GoogleLogin } from '@react-oauth/google';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [logoError, setLogoError] = useState(false);

  const { login, loginWithGoogle, loginWithSSOToken } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const ssoToken = params.get('sso_token');
    const ssoError = params.get('sso_error');

    if (ssoError) {
      setError(ssoError);
      navigate('/login', { replace: true });
      return;
    }

    if (ssoToken) {
      let active = true;
      setSubmitting(true);
      setError('');
      loginWithSSOToken(ssoToken).then((res) => {
        if (!active) return;
        if (res.success) {
          navigate(res.targetPath, { replace: true });
        } else {
          setError(res.message);
          setSubmitting(false);
          navigate('/login', { replace: true });
        }
      });
      return () => {
        active = false;
      };
    }
  }, [location.search]);

  const handleGoogleSuccess = async (credentialResponse) => {
    setError('');
    setSubmitting(true);

    if (!credentialResponse.credential) {
      setError('Invalid Google Token Received');
      setSubmitting(false);
      return;
    }

    const res = await loginWithGoogle(credentialResponse.credential);

    if (res.success) {
      navigate(res.targetPath);
    } else {
      setError(res.message);
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    const res = await login(email, password);

    if (res.success) {
      navigate(res.targetPath);
    } else {
      setError(res.message);
      setSubmitting(false);
    }
  };

  const fillDemoAccount = (demoEmail) => {
    setEmail(demoEmail);
    setPassword('Password123!');
    setError('');
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B0F19] bg-[radial-gradient(ellipse_at_top,_rgba(124,58,237,0.09),_transparent_55%)] dark:bg-[radial-gradient(ellipse_at_top,_rgba(124,58,237,0.16),_transparent_55%)] flex flex-col justify-center items-center px-4 py-12 relative overflow-hidden text-slate-900 dark:text-slate-100 transition-colors">

      {/* Top Right Floating Theme Toggle */}
      <div className="absolute top-6 right-6 z-20">
        <ThemeToggle />
      </div>

      {/* Main Centered Auth Card */}
      <div className="w-full max-w-md bg-white dark:bg-[#151D2F] p-8 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xl shadow-slate-900/5 dark:shadow-black/30 relative z-10">

        {/* Institutional Branding Header */}
        <div className="text-center mb-7">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#F5F3FF] dark:bg-purple-950/60 border border-purple-200/90 dark:border-purple-800/70 flex items-center justify-center shadow-sm mb-4 overflow-hidden">
            {!logoError ? (
              <img
                src={`${import.meta.env.BASE_URL}favicon.ico`}
                alt="NEC Logo"
                onError={() => setLogoError(true)}
                className="w-9 h-9 object-contain"
              />
            ) : (
              <GraduationCap className="w-7 h-7 text-[#7C3AED] dark:text-purple-400" />
            )}
          </div>
          <h2 className="text-xl font-extrabold font-display text-slate-900 dark:text-white tracking-tight">
            National Engineering College
          </h2>
          <p className="text-[11px] text-[#7C3AED] dark:text-purple-400 font-bold mt-1 uppercase tracking-wider">
            Alumni Association, Kovilpatti
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium">
            Institutional Data Verification Portal
          </p>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mb-5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs font-semibold flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        {/* Google OAuth Login */}
        <div className="mb-5 flex justify-center w-full">
          <GoogleLogin
            onSuccess={handleGoogleSuccess}
            onError={() => {
              setError('Google Login Failed');
              setSubmitting(false);
            }}
            useOneTap
            shape="rectangular"
            theme="outline"
            size="large"
            text="continue_with"
          />
        </div>

        {/* Divider */}
        <div className="flex items-center gap-3.5 mb-5">
          <div className="flex-1 h-px bg-slate-200/80 dark:bg-slate-800"></div>
          <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
            Or continue with email
          </span>
          <div className="flex-1 h-px bg-slate-200/80 dark:bg-slate-800"></div>
        </div>

        {/* Email & Password Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1.5 uppercase tracking-wider">
              Institutional Email
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 dark:text-slate-500">
                <Mail className="w-4 h-4" />
              </div>
              <input
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@crm.com"
                className="w-full bg-white dark:bg-[#1E293B] border border-slate-300/90 dark:border-slate-700 rounded-xl pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-[#7C3AED] dark:focus:border-purple-400 focus:ring-2 focus:ring-[#7C3AED]/15 transition-all"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1.5 uppercase tracking-wider">
              Password
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 dark:text-slate-500">
                <Lock className="w-4 h-4" />
              </div>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-white dark:bg-[#1E293B] border border-slate-300/90 dark:border-slate-700 rounded-xl pl-10 pr-10 py-2.5 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-[#7C3AED] dark:focus:border-purple-400 focus:ring-2 focus:ring-[#7C3AED]/15 transition-all"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 focus:outline-none p-1 transition-colors"
                title={showPassword ? 'Hide password' : 'Show password'}
                tabIndex={-1}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full flex items-center justify-center gap-2 bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold py-2.5 px-4 rounded-lg shadow-sm shadow-purple-600/20 transition-all text-sm disabled:opacity-50 mt-2"
          >
            <span>{submitting ? 'Authenticating Role...' : 'Sign In to Portal'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {/* Self-Registration Link */}
        <div className="text-center mt-4">
          <Link
            to="/register"
            className="inline-flex items-center gap-1.5 text-xs text-[#7C3AED] dark:text-purple-400 hover:underline font-semibold transition-colors"
          >
            <UserPlus size={14} />
            <span>New Student Coordinator? Self-Register Here</span>
          </Link>
        </div>

        {/* Demo Quick Logins Box */}
        <div className="mt-6 pt-5 border-t border-slate-200/80 dark:border-slate-800">
          <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest text-center mb-3">
            Quick 1-Click Demo Accounts
          </p>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <button
              type="button"
              onClick={() => fillDemoAccount('student@crm.com')}
              className="p-2 rounded-lg bg-emerald-50/80 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 border border-emerald-200 dark:border-emerald-800/80 text-emerald-900 dark:text-emerald-300 text-left transition-colors font-semibold flex items-center justify-between"
            >
              <span>Student Coord.</span>
              <UserCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            </button>

            <button
              type="button"
              onClick={() => fillDemoAccount('staff@crm.com')}
              className="p-2 rounded-lg bg-sky-50/80 dark:bg-sky-950/40 hover:bg-sky-100 dark:hover:bg-sky-900/50 border border-sky-200 dark:border-sky-800/80 text-sky-900 dark:text-sky-300 text-left transition-colors font-semibold flex items-center justify-between"
            >
              <span>Staff Coord.</span>
              <UserCheck className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            </button>

            <button
              type="button"
              onClick={() => fillDemoAccount('backoffice@crm.com')}
              className="p-2 rounded-lg bg-amber-50/80 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/50 border border-amber-200 dark:border-amber-800/80 text-amber-900 dark:text-amber-300 text-left transition-colors font-semibold flex items-center justify-between"
            >
              <span>Back Officer</span>
              <UserCheck className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            </button>

            <button
              type="button"
              onClick={() => fillDemoAccount('head@crm.com')}
              className="p-2 rounded-lg bg-[#F5F3FF] dark:bg-purple-950/40 hover:bg-[#EDE9FE] dark:hover:bg-purple-900/50 border border-purple-200 dark:border-purple-800/80 text-[#6D28D9] dark:text-purple-300 text-left transition-colors font-semibold flex items-center justify-between"
            >
              <span>Head Officer</span>
              <ShieldCheck className="w-3.5 h-3.5 text-[#7C3AED] dark:text-purple-400" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => fillDemoAccount('admin@crm.com')}
            className="w-full mt-2 p-2 rounded-lg bg-rose-50/80 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 border border-rose-200 dark:border-rose-800/80 text-rose-900 dark:text-rose-300 font-semibold text-xs transition-colors flex items-center justify-center gap-2"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
            <span>Login as System Administrator (admin@crm.com)</span>
          </button>
        </div>

      </div>
    </div>
  );
};

export default Login;
