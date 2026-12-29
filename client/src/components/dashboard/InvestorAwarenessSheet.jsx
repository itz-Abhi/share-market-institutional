import React, { useState, useEffect } from 'react';
import { Check, ShieldCheck } from 'lucide-react';

const CONTENT = {
  en: {
    headingLine1: 'Samajh se',
    headingLine2: 'Investing Simple',
    sublabel: 'Investor Awareness',
    points: [
      'Understand before you invest',
      'Choose Regulated Investment Products',
      'Start Early, Stay Invested',
      'Beware of Investment Frauds'
    ],
    cta: 'Okay',
    footer: 'Investor Education & Awareness'
  },
  hi: {
    headingLine1: 'समझ से',
    headingLine2: 'निवेश आसान',
    sublabel: 'निवेशक जागरूकता',
    points: [
      'निवेश करने से पहले पूरी जानकारी समझें',
      'विनियमित निवेश उत्पाद ही चुनें',
      'जल्दी शुरुआत करें, निवेशित रहें',
      'निवेश धोखाधड़ी से सावधान रहें'
    ],
    cta: 'ठीक है',
    footer: 'निवेशक शिक्षा एवं जागरूकता'
  }
};

export const InvestorAwarenessSheet = ({ userId }) => {
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState('en');

  const storageKey = userId ? `finvexa_awareness_seen_${userId}` : 'finvexa_awareness_seen';

  useEffect(() => {
    try {
      const seen = sessionStorage.getItem(storageKey);
      if (!seen) {
        setOpen(true);
      }
    } catch {
      setOpen(true);
    }
  }, [storageKey]);

  const handleClose = () => {
    setOpen(false);
    try {
      sessionStorage.setItem(storageKey, '1');
    } catch {
      // ignore storage errors
    }
  };

  if (!open) return null;

  const t = CONTENT[lang];

  return (
    <div
      className="md:hidden fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-end justify-center animate-in fade-in duration-200"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-t-[28px] overflow-hidden shadow-2xl pb-[max(1.25rem,env(safe-area-inset-bottom))]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top GrowSmart Navy-FinBlue Banner with Illustration */}
        <div className="relative bg-gradient-to-br from-[#EFF6FF] via-[#F8FAFC] to-[#DBEAFE] dark:from-[#0B1528] dark:via-[#0F172A] dark:to-[#172C5C] px-5 pt-5 pb-6 overflow-hidden">
          {/* Language Switcher Pill */}
          <div className="inline-flex items-center bg-white/90 rounded-full p-0.5 shadow-2xs border border-blue-200/80 mb-4">
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-3 py-1 rounded-full text-xs font-bold transition-all ${
                lang === 'en' ? 'bg-finblue-600 text-white shadow-xs' : 'text-slate-500'
              }`}
            >
              Eng
            </button>
            <button
              type="button"
              onClick={() => setLang('hi')}
              className={`px-3 py-1 rounded-full text-xs font-bold transition-all ${
                lang === 'hi' ? 'bg-finblue-600 text-white shadow-xs' : 'text-slate-500'
              }`}
            >
              हिंदी
            </button>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="z-10">
              <h2 className="text-[22px] font-extrabold text-navy-950 leading-[1.2] tracking-tight">
                {t.headingLine1}
                <br />
                {t.headingLine2}
              </h2>
              <p className="text-[11px] font-semibold text-slate-500 mt-2">
                {t.sublabel} • <span className="font-extrabold text-finblue-600">GrowSmart</span>
              </p>
            </div>

            {/* Clean Chart + Shield Vector Graphic in GrowSmart Colors */}
            <div className="w-28 h-24 shrink-0 relative flex items-center justify-center">
              <svg viewBox="0 0 120 100" fill="none" className="w-full h-full drop-shadow-sm">
                <ellipse cx="62" cy="86" rx="44" ry="8" fill="#BFDBFE" opacity="0.55" />
                <rect x="26" y="56" width="14" height="28" rx="3" fill="#CBD5E1" />
                <rect x="45" y="42" width="14" height="42" rx="3" fill="#93C5FD" />
                <rect x="64" y="28" width="14" height="56" rx="3" fill="#3B82F6" />
                <path
                  d="M22 44 L44 30 L56 36 L76 14"
                  stroke="#10B981"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M66 13 L77 13 L77 24"
                  stroke="#10B981"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M84 44 L104 51 V66 C104 77 95 85 84 89 C73 85 64 77 64 66 V51 L84 44 Z"
                  fill="#2563EB"
                />
                <path
                  d="M76 66 L82 72 L93 60"
                  stroke="#FFFFFF"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </div>
        </div>

        {/* Checklist Conditions */}
        <div className="px-5 pt-5 pb-3 space-y-3.5 bg-white">
          {t.points.map((point) => (
            <div key={point} className="flex items-start gap-3">
              <span className="w-5 h-5 rounded-full bg-blue-50 text-finblue-600 flex items-center justify-center shrink-0 mt-0.5">
                <Check className="w-3.5 h-3.5 stroke-[2.5]" />
              </span>
              <p className="text-[13.5px] font-medium text-slate-800 leading-snug">{point}</p>
            </div>
          ))}

          <div className="pt-2">
            <button
              type="button"
              onClick={handleClose}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-navy-950 via-navy-900 to-finblue-700 hover:from-finblue-600 hover:to-finblue-700 active:scale-[0.99] text-white font-bold text-sm shadow-lg shadow-finblue-600/20 transition-all"
            >
              {t.cta}
            </button>
          </div>

          <div className="flex items-center justify-center gap-1.5 pt-1 text-[11px] font-semibold text-slate-500">
            <ShieldCheck className="w-4 h-4 text-finblue-600" />
            <span>{t.footer}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
