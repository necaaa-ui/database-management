import React from 'react';

const KpiCard = ({ title, value, subtitle, icon: Icon, color = 'violet' }) => {
  const iconStyles = {
    violet: 'bg-[#F5F3FF] dark:bg-purple-950/60 text-[#7C3AED] dark:text-purple-400 border-purple-200/70 dark:border-purple-800/60',
    indigo: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border-indigo-200/70 dark:border-indigo-800/60',
    emerald: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border-emerald-200/70 dark:border-emerald-800/60',
    purple: 'bg-[#F5F3FF] dark:bg-purple-950/60 text-[#7C3AED] dark:text-purple-400 border-purple-200/70 dark:border-purple-800/60',
    amber: 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border-amber-200/70 dark:border-amber-800/60',
    rose: 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border-rose-200/70 dark:border-rose-800/60',
    sky: 'bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 border-sky-200/70 dark:border-sky-800/60'
  };

  return (
    <div className="p-6 rounded-2xl bg-white dark:bg-[#151D2F] border border-slate-200/80 dark:border-slate-800 shadow-sm relative overflow-hidden group hover:shadow-md hover:border-slate-300 dark:hover:border-slate-700 transition-all duration-200">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider truncate">
            {title}
          </p>
          <h3 className="text-2xl lg:text-3xl font-extrabold font-display text-slate-900 dark:text-white mt-1.5 tracking-tight tabular-nums">
            {value}
          </h3>
          {subtitle && (
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 font-medium truncate">
              {subtitle}
            </p>
          )}
        </div>
        {Icon && (
          <div className={`w-12 h-12 rounded-xl flex items-center justify-center border shrink-0 group-hover:scale-105 transition-transform ${iconStyles[color] || iconStyles.violet}`}>
            <Icon className="w-6 h-6" />
          </div>
        )}
      </div>
    </div>
  );
};

export default KpiCard;
