import React from 'react';
import { ArrowUpRight, ArrowDownRight } from 'lucide-react';

export const ChangeBadge = ({ change = 0, changePercent = 0, size = 'sm' }) => {
  const isPositive = Number(change) >= 0;
  const isZero = Number(change) === 0;

  const sizeClasses = size === 'lg' ? 'px-3 py-1 text-sm' : 'px-2 py-0.5 text-xs';

  if (isZero) {
    return (
      <span className={`inline-flex items-center font-semibold rounded-lg bg-slate-100 text-slate-600 ${sizeClasses}`}>
        0.00 (0.00%)
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-0.5 font-bold rounded-lg ${
        isPositive ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
      } ${sizeClasses}`}
    >
      {isPositive ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
      <span>
        {isPositive ? '+' : ''}{Number(change).toFixed(2)} ({isPositive ? '+' : ''}{Number(changePercent).toFixed(2)}%)
      </span>
    </span>
  );
};

export const CategoryBadge = ({ category = 'Large Cap' }) => {
  const colorMap = {
    'Large Cap': 'bg-blue-50 text-blue-700 border-blue-200/80',
    'Mid Cap': 'bg-purple-50 text-purple-700 border-purple-200/80',
    'Small Cap': 'bg-amber-50 text-amber-700 border-amber-200/80',
    'Index': 'bg-slate-100 text-slate-800 border-slate-200',
    'Sectoral': 'bg-teal-50 text-teal-700 border-teal-200/80',
  };

  const style = colorMap[category] || 'bg-slate-100 text-slate-700 border-slate-200';

  return (
    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${style}`}>
      {category}
    </span>
  );
};
