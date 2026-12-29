import React, { useState } from 'react';
import { AlertCircle, X } from 'lucide-react';

export const DisclaimerBanner = () => {
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) return null;

  return (
    <div className="bg-[#DFE5EE] text-slate-700 text-[11px] py-1.5 px-4 border-b border-slate-300/80 flex items-center justify-between relative z-50">
      <div className="max-w-7xl mx-auto flex items-center gap-2 text-center sm:text-left justify-center flex-1">
        <AlertCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0 hidden sm:inline" />
        <span>
          <strong className="text-slate-950 font-semibold">Regulatory Disclosure:</strong> GrowSmart is an educational & market discovery portal. Buy/Sell buttons are partner broker enquiries only — no real-money trading or Demat account issuance takes place.
        </span>
      </div>
      <button
        onClick={() => setDismissed(true)}
        className="text-slate-400 hover:text-slate-700 transition-colors ml-2"
        aria-label="Dismiss banner"
      >
        <X className="w-3 h-3" />
      </button>
    </div>
  );
};
