import React from 'react';
import {
  Search, BarChart3, FileCheck2, Handshake,
  Sparkles, CheckCircle2
} from 'lucide-react';

const steps = [
  {
    step: '01',
    title: 'Explore Equities',
    desc: 'Open Markets to browse Large Cap, Mid Cap, and Small Cap Indian securities with instant filters.',
    tag: 'Markets Screener',
    to: '/markets',
    icon: Search,
    iconBox: 'bg-blue-50 text-finblue-600 border-blue-200/80 group-hover:bg-finblue-600 group-hover:text-white group-hover:border-finblue-600',
    pillStyle: 'bg-blue-50 text-finblue-700 border-blue-200/70',
    stepGlow: 'group-hover:text-finblue-600/20',
  },
  {
    step: '02',
    title: 'Analyse Charts',
    desc: 'Inspect 60-day TradingView candlesticks, P/E ratios, market cap, and 52-week high/low bands.',
    tag: 'Technicals & Ratios',
    to: '/markets',
    icon: BarChart3,
    iconBox: 'bg-purple-50 text-purple-600 border-purple-200/80 group-hover:bg-purple-600 group-hover:text-white group-hover:border-purple-600',
    pillStyle: 'bg-purple-50 text-purple-700 border-purple-200/70',
    stepGlow: 'group-hover:text-purple-600/20',
  },
  {
    step: '03',
    title: 'Submit Enquiry',
    desc: 'Raise a Demat, Buy, or Sell enquiry with zero fund debit and get an instant Reference Ticket ID.',
    tag: 'Zero Capital Risk',
    to: '/register',
    icon: FileCheck2,
    iconBox: 'bg-emerald-50 text-emerald-600 border-emerald-200/80 group-hover:bg-emerald-600 group-hover:text-white group-hover:border-emerald-600',
    pillStyle: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
    stepGlow: 'group-hover:text-emerald-600/20',
  },
  {
    step: '04',
    title: 'Broker Assistance',
    desc: 'An authorized SEBI-registered partner broker guides your paperless Demat KYC & direct execution.',
    tag: 'SEBI Partner Desk',
    to: '/contact',
    icon: Handshake,
    iconBox: 'bg-amber-50 text-amber-600 border-amber-200/80 group-hover:bg-amber-500 group-hover:text-white group-hover:border-amber-500',
    pillStyle: 'bg-amber-50 text-amber-700 border-amber-200/70',
    stepGlow: 'group-hover:text-amber-500/20',
  },
];

export const HowGrowSmartWorksSection = () => {
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10 relative z-20">
      {/* Centered Header */}
      <div className="text-center max-w-2xl mx-auto space-y-2.5">
        <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/90 border border-slate-200/90 text-[11px] font-bold uppercase tracking-widest text-finblue-600 shadow-2xs">
          <Sparkles className="w-3.5 h-3.5" />
          Friction-Free Process
        </div>
        <h2 className="text-2xl sm:text-3xl font-extrabold text-navy-950 tracking-tight">
          How GrowSmart Works
        </h2>
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
          From exploring markets to connecting with a licensed partner broker for guided Demat onboarding &amp; execution.
        </p>
      </div>

      {/* 4-Card Connected Row */}
      <div className="relative">
        {/* Subtle horizontal step connector line on desktop */}
        <div
          aria-hidden="true"
          className="hidden lg:block absolute top-11 left-[12%] right-[12%] h-0.5 bg-gradient-to-r from-blue-200 via-purple-200 to-amber-200 pointer-events-none"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 relative z-10">
          {steps.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="relative bg-white/95 backdrop-blur-xl rounded-3xl border border-slate-200/90 p-6 shadow-md transition-all duration-300 flex flex-col justify-between overflow-hidden"
              >
                <div className="space-y-4">
                  {/* Top Row: Icon/Logo Badge + Big Step Number */}
                  <div className="flex items-center justify-between">
                    <div
                      className={`w-12 h-12 rounded-2xl border flex items-center justify-center shadow-2xs ${item.iconBox}`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>

                    <span
                      className="text-3xl font-extrabold tabular-nums tracking-tight text-slate-200"
                    >
                      {item.step}
                    </span>
                  </div>

                  {/* Step Title & Description */}
                  <div className="space-y-1.5">
                    <h3 className="text-base font-extrabold text-navy-950">
                      {item.title}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </div>

                {/* Bottom Tag */}
                <div className="pt-4 mt-5 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[10px] font-bold ${item.pillStyle}`}
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    {item.tag}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
