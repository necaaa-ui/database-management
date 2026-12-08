import React from 'react';
import Navbar from '../Navbar';
import { AlertCircle, CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';

export const INPUT_CLASS =
  'w-full bg-white dark:bg-[#1E293B] border border-slate-300/90 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#7C3AED] dark:focus:border-purple-400 focus:ring-2 focus:ring-[#7C3AED]/15 transition-all';

export const SELECT_CLASS =
  'bg-white dark:bg-[#1E293B] border border-slate-300/90 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-white font-medium focus:outline-none focus:border-[#7C3AED] dark:focus:border-purple-400 focus:ring-2 focus:ring-[#7C3AED]/15 cursor-pointer transition-all';

export const TABLE_HEAD_CLASS =
  'bg-slate-50/90 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 uppercase font-semibold text-[11px] tracking-wider border-b border-slate-200/80 dark:border-slate-800';

export const TABLE_ROW_CLASS =
  'hover:bg-[#F5F3FF]/50 dark:hover:bg-slate-800/50 transition-colors';

export const formatRemarkText = (text) => {
  if (typeof text !== 'string') return text;
  return text
    .replace(/LEVEL_3_HOD/g, 'Level-3 Head Officer')
    .replace(/\bHOD\b/gi, 'Head Officer');
};

/**
 * Standard widescreen authenticated layout shell with sticky Navbar.
 */
export const PageShell = ({ children }) => (
  <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B0F19] text-slate-900 dark:text-slate-100 flex flex-col transition-colors">
    <Navbar />
    <main className="flex-1 max-w-[1600px] w-[96%] mx-auto py-7 space-y-6">
      {children}
    </main>
  </div>
);

/**
 * Standardized role dashboard hero header card.
 */
export const PageBanner = ({ title, subtitle, icon: Icon, iconTint = 'violet', actions }) => {
  const tintMap = {
    violet: 'bg-[#F5F3FF] dark:bg-purple-950/50 text-[#7C3AED] dark:text-purple-400 border-purple-200/80 dark:border-purple-800/60',
    sky: 'bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400 border-sky-200/80 dark:border-sky-800/60',
    emerald: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border-emerald-200/80 dark:border-emerald-800/60'
  };

  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-[#151D2F] p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm">
      <div className="flex items-start sm:items-center gap-3.5">
        {Icon && (
          <div className={`p-2.5 rounded-xl border shrink-0 ${tintMap[iconTint] || tintMap.violet}`}>
            <Icon className="w-6 h-6" />
          </div>
        )}
        <div>
          <h2 className="text-xl font-extrabold font-display text-slate-900 dark:text-white tracking-tight">
            {title}
          </h2>
          {subtitle && (
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
              {subtitle}
            </p>
          )}
        </div>
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">
          {actions}
        </div>
      )}
    </div>
  );
};

export const PanelCard = ({ children, className = '' }) => (
  <div className={`bg-white dark:bg-[#151D2F] rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm ${className}`}>
    {children}
  </div>
);

export const FilterBar = ({ children, className = '' }) => (
  <div className={`bg-white dark:bg-[#151D2F] p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4 ${className}`}>
    {children}
  </div>
);

export const TableWrapper = ({ children, className = '' }) => (
  <div className={`bg-white dark:bg-[#151D2F] rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden ${className}`}>
    {children}
  </div>
);

/**
 * Consistent underline + pill-badge navigation tab bar across dashboards.
 */
export const TabBar = ({ tabs, activeTab, onChange }) => (
  <div className="flex flex-wrap items-center border-b border-slate-200/80 dark:border-slate-800 gap-2 sm:gap-6">
    {tabs.map((tab) => {
      const Icon = tab.icon;
      const isActive = activeTab === tab.id;
      return (
        <button
          key={tab.id}
          type="button"
          onClick={() => onChange(tab.id)}
          className={`pb-3 px-1 text-sm font-bold flex items-center gap-2 border-b-2 transition-all whitespace-nowrap ${
            isActive
              ? 'border-[#7C3AED] text-[#7C3AED] dark:border-purple-400 dark:text-purple-300'
              : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          {Icon && (
            <Icon className={`w-4 h-4 ${isActive ? 'text-[#7C3AED] dark:text-purple-400' : 'text-slate-400 dark:text-slate-500'}`} />
          )}
          <span>{tab.label}</span>
          {tab.count !== undefined && tab.count !== null && (
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums border ${
                tab.badgeTone === 'danger'
                  ? 'bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-800'
                  : isActive
                  ? 'bg-[#EDE9FE] dark:bg-purple-950/70 text-[#7C3AED] dark:text-purple-300 border-purple-200 dark:border-purple-800'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              {tab.count}
            </span>
          )}
        </button>
      );
    })}
  </div>
);

/**
 * Semantic feedback banner for actions and API responses.
 */
export const AlertBanner = ({ type = 'info', message, onClose, className = '' }) => {
  if (!message) return null;

  const styles = {
    success: {
      wrap: 'bg-emerald-50/90 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800/80',
      Icon: CheckCircle2,
      iconColor: 'text-emerald-600 dark:text-emerald-400'
    },
    error: {
      wrap: 'bg-rose-50/90 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-800/80',
      Icon: AlertCircle,
      iconColor: 'text-rose-600 dark:text-rose-400'
    },
    warning: {
      wrap: 'bg-amber-50/90 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200 border-amber-200 dark:border-amber-800/80',
      Icon: AlertTriangle,
      iconColor: 'text-amber-600 dark:text-amber-400'
    },
    info: {
      wrap: 'bg-[#F5F3FF] dark:bg-purple-950/40 text-purple-900 dark:text-purple-200 border-purple-200 dark:border-purple-800/80',
      Icon: Info,
      iconColor: 'text-[#7C3AED] dark:text-purple-400'
    }
  };

  const cfg = styles[type] || styles.info;
  const IconComp = cfg.Icon;

  return (
    <div className={`p-4 rounded-xl border text-xs font-semibold flex items-center justify-between gap-3 shadow-sm ${cfg.wrap} ${className}`}>
      <div className="flex items-center gap-2.5">
        <IconComp className={`w-4 h-4 shrink-0 ${cfg.iconColor}`} />
        <span>{message}</span>
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg opacity-70 hover:opacity-100 transition"
          aria-label="Dismiss message"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};

/**
 * Unified modal container with backdrop blur, sticky header, and optional sticky footer.
 */
export const ModalShell = ({
  isOpen,
  onClose,
  title,
  subtitle,
  icon: Icon,
  iconTone = 'violet',
  maxWidth = 'max-w-4xl',
  headerExtra,
  footer,
  children
}) => {
  if (!isOpen) return null;

  const toneMap = {
    violet: 'bg-[#EDE9FE] dark:bg-purple-950/70 text-[#7C3AED] dark:text-purple-400 border-purple-200 dark:border-purple-800/60',
    rose: 'bg-rose-100 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-800/60',
    emerald: 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/60',
    amber: 'bg-amber-100 dark:bg-amber-950/70 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-800/60'
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/75 backdrop-blur-sm">
      <div className={`w-full ${maxWidth} bg-white dark:bg-[#151D2F] rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]`}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/90 dark:bg-[#1E293B] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {Icon && (
              <div className={`p-2 rounded-xl border shrink-0 ${toneMap[iconTone] || toneMap.violet}`}>
                <Icon className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-bold font-display text-slate-900 dark:text-white truncate">
                  {title}
                </h3>
                {headerExtra}
              </div>
              {subtitle && (
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                  {subtitle}
                </p>
              )}
            </div>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800 transition shrink-0"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          {children}
        </div>

        {footer && (
          <div className="px-6 py-4 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/90 dark:bg-[#1E293B] flex items-center justify-end gap-3 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export const ConfirmModal = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  subtitle,
  icon: Icon,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  loading = false,
  children
}) => (
  <ModalShell
    isOpen={isOpen}
    onClose={onClose}
    title={title}
    subtitle={subtitle}
    icon={Icon}
    iconTone="rose"
    maxWidth="max-w-md"
    footer={
      <>
        <button
          type="button"
          onClick={onClose}
          disabled={loading}
          className="px-4 py-2 rounded-lg text-xs font-semibold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={loading}
          className="px-4 py-2 rounded-lg text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-sm transition disabled:opacity-50"
        >
          {loading ? 'Processing...' : confirmLabel}
        </button>
      </>
    }
  >
    {children}
  </ModalShell>
);
