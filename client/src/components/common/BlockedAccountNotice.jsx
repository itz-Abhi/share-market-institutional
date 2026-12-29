import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, Mail, ArrowRight, RotateCcw } from 'lucide-react';

export const BlockedAccountNotice = ({ blockedInfo, onReset, resetLabel = 'Back to Login' }) => {
  const params = new URLSearchParams();
  params.set('subject', 'Account Blocked - Restore Access');
  if (blockedInfo?.email) params.set('email', blockedInfo.email);
  if (blockedInfo?.full_name) params.set('name', blockedInfo.full_name);

  return (
    <div className="w-full max-w-md mx-auto bg-white rounded-3xl border border-rose-200 shadow-xl p-6 sm:p-8 text-center space-y-5">
      <div className="w-16 h-16 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center mx-auto text-rose-600">
        <ShieldAlert className="w-8 h-8" />
      </div>

      <div className="space-y-2">
        <span className="inline-flex items-center px-3 py-1 rounded-full bg-rose-100 text-rose-800 text-[11px] font-extrabold uppercase tracking-wider">
          Account {blockedInfo?.status || 'BLOCKED'}
        </span>
        <h2 className="text-xl sm:text-2xl font-extrabold text-navy-950">
          Your Account is Blocked
        </h2>
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
          Access to your GrowSmart investor account has been restricted by the Administrator. Please contact Admin to review and restore your account access.
        </p>
      </div>

      {(blockedInfo?.client_code || blockedInfo?.email) && (
        <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1 text-left">
          {blockedInfo?.full_name && (
            <div className="flex justify-between gap-2">
              <span className="text-slate-400 font-semibold">Client</span>
              <span className="font-bold text-navy-950">{blockedInfo.full_name}</span>
            </div>
          )}
          {blockedInfo?.client_code && (
            <div className="flex justify-between gap-2">
              <span className="text-slate-400 font-semibold">Client Code</span>
              <span className="font-mono font-bold text-finblue-700">{blockedInfo.client_code}</span>
            </div>
          )}
          {blockedInfo?.email && (
            <div className="flex justify-between gap-2">
              <span className="text-slate-400 font-semibold">Email</span>
              <span className="font-medium truncate">{blockedInfo.email}</span>
            </div>
          )}
        </div>
      )}

      <div className="flex flex-col gap-2.5 pt-1">
        <Link
          to={`/contact?${params.toString()}`}
          className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-navy-950 to-finblue-700 hover:from-finblue-600 hover:to-finblue-700 text-white font-bold text-sm shadow-lg shadow-finblue-600/20 flex items-center justify-center gap-2 transition-all"
        >
          <Mail className="w-4 h-4" />
          <span>Contact Admin</span>
          <ArrowRight className="w-4 h-4" />
        </Link>

        {onReset && (
          <button
            type="button"
            onClick={onReset}
            className="w-full py-2.5 px-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{resetLabel}</span>
          </button>
        )}
      </div>
    </div>
  );
};
