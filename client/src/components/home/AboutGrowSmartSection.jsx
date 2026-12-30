import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import mascotImg from '../../assets/growsmart-mascot.jpg';
import {
  ShieldCheck, ArrowRight, Compass, BarChart3, Users,
  CheckCircle2, Sparkles, Landmark, TrendingUp, Lock
} from 'lucide-react';

export const AboutGrowSmartSection = () => {
  const [activePillar, setActivePillar] = useState(0);

  const pillars = [
    {
      id: 0,
      num: '01',
      icon: BarChart3,
      badge: 'Technical & Fundamental',
      title: 'Unbiased Equity & Chart Discovery',
      desc: 'Analyse NSE/BSE bluechips, mid-caps, and sectoral leaders using interactive 60-day TradingView candlesticks, P/E multiples, and 52-week ranges — completely free from sponsored stock tips.',
      highlight: '60-Day OHLC + Live Ratios',
      color: 'text-finblue-600 bg-blue-50 border-blue-200',
    },
    {
      id: 1,
      num: '02',
      icon: Landmark,
      badge: 'Partner-Facilitated',
      title: 'Guided Demat Account Assistance',
      desc: 'Starting your market journey for the first time? Request a free consultation and get connected smoothly with authorized SEBI-registered partner brokerages for compliant KYC & Demat onboarding.',
      highlight: 'Zero Platform Onboarding Fee',
      color: 'text-emerald-600 bg-emerald-50 border-emerald-200',
    },
    {
      id: 2,
      num: '03',
      icon: Users,
      badge: 'Zero Capital Risk',
      title: 'Transparent Broker Enquiry Routing',
      desc: 'Every Buy or Sell interest you submit generates a trackable Reference Ticket ID. No real-money debits, no exchange orders, and no capital custody ever occur on GrowSmart.',
      highlight: '100% Non-Custodial Architecture',
      color: 'text-amber-600 bg-amber-50 border-amber-200',
    },
  ];

  const stats = [
    { label: 'Platform Charges', value: '₹0' },
    { label: 'Historical Window', value: '60 Days' },
    { label: 'Enquiry Tracking', value: 'Real-Time' },
  ];

  return (
    <section className="relative z-20 py-16 sm:py-24 overflow-hidden border-y border-slate-300/60 bg-gradient-to-b from-[#DFE6F1]/75 via-[#E8EDF5] to-[#E1E7F2]">
      
      {/* Subtle Background Ambient Lighting */}
      <div
        className="absolute top-24 right-[10%] w-[460px] h-[460px] rounded-full pointer-events-none"
        style={{
          background: 'radial-gradient(circle, rgba(37, 99, 235, 0.09) 0%, rgba(16, 185, 129, 0.05) 55%, transparent 75%)',
          filter: 'blur(70px)',
        }}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12 sm:space-y-14">
        
        {/* ========================================================
            1. TOP CENTERED EDITORIAL SECTION HEADING
           ======================================================== */}
        <div className="text-center max-w-3xl mx-auto space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/90 border border-slate-300/90 text-[11px] font-bold uppercase tracking-[0.18em] text-finblue-600 shadow-2xs">
            <Compass className="w-3.5 h-3.5" />
            About GrowSmart
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-navy-950 tracking-tight leading-[1.14]">
            Built for Smarter,{' '}
            <span className="text-finblue-600">Risk-Free Market Discovery</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-2xl mx-auto">
            We bridge the gap between raw financial data and trusted SEBI-registered partner brokerages — giving Indian investors clarity before they commit capital.
          </p>
        </div>

        {/* ========================================================
            2. INTERACTIVE SPLIT STAGE: ORBITAL MASCOT | INTERACTIVE PILLARS
           ======================================================== */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          
          {/* LEFT: Unique Orbital Mascot Showcase Stage */}
          <div className="lg:col-span-5 relative flex items-center justify-center py-6 overflow-hidden sm:overflow-visible">
            
            {/* Concentric Orbital Rings Behind Mascot */}
            <div className="absolute w-[280px] h-[280px] sm:w-[400px] sm:h-[400px] rounded-full border border-dashed border-finblue-600/20 pointer-events-none" />
            <div className="absolute w-[230px] h-[230px] sm:w-[330px] sm:h-[330px] rounded-full border border-emerald-500/20 pointer-events-none" />

            {/* Floating Satellite Card 1 (Top-Left — Synced with Pillar 0) */}
            <div
              onClick={() => setActivePillar(0)}
              className={`hidden sm:flex absolute top-6 -left-2 z-20 cursor-pointer items-center gap-2 px-3.5 py-2 rounded-2xl border backdrop-blur-md shadow-lg transition-all duration-300 ${
                activePillar === 0
                  ? 'bg-navy-950 text-white border-navy-800 scale-105'
                  : 'bg-white/95 text-navy-950 border-slate-200 hover:border-finblue-300'
              }`}
            >
              <div className={`w-7 h-7 rounded-xl flex items-center justify-center ${activePillar === 0 ? 'bg-finblue-600 text-white' : 'bg-blue-50 text-finblue-600'}`}>
                <TrendingUp className="w-3.5 h-3.5" />
              </div>
              <div className="text-[10px] leading-tight">
                <span className="font-extrabold block">60-Day Charts</span>
                <span className={activePillar === 0 ? 'text-blue-200' : 'text-slate-400'}>TradingView Engine</span>
              </div>
            </div>

            {/* Floating Satellite Card 2 (Mid-Right — Synced with Pillar 1) */}
            <div
              onClick={() => setActivePillar(1)}
              className={`hidden sm:flex absolute top-1/2 -right-3 -translate-y-1/2 z-20 cursor-pointer items-center gap-2 px-3.5 py-2 rounded-2xl border backdrop-blur-md shadow-lg transition-all duration-300 ${
                activePillar === 1
                  ? 'bg-navy-950 text-white border-navy-800 scale-105'
                  : 'bg-white/95 text-navy-950 border-slate-200 hover:border-emerald-300'
              }`}
            >
              <div className={`w-7 h-7 rounded-xl flex items-center justify-center ${activePillar === 1 ? 'bg-emerald-500 text-white' : 'bg-emerald-50 text-emerald-600'}`}>
                <Landmark className="w-3.5 h-3.5" />
              </div>
              <div className="text-[10px] leading-tight">
                <span className="font-extrabold block">Demat Support</span>
                <span className={activePillar === 1 ? 'text-emerald-200' : 'text-slate-400'}>Partner Guided</span>
              </div>
            </div>

            {/* Floating Satellite Card 3 (Bottom-Left — Synced with Pillar 2) */}
            <div
              onClick={() => setActivePillar(2)}
              className={`hidden sm:flex absolute bottom-8 left-0 z-20 cursor-pointer items-center gap-2 px-3.5 py-2 rounded-2xl border backdrop-blur-md shadow-lg transition-all duration-300 ${
                activePillar === 2
                  ? 'bg-navy-950 text-white border-navy-800 scale-105'
                  : 'bg-white/95 text-navy-950 border-slate-200 hover:border-amber-300'
              }`}
            >
              <div className={`w-7 h-7 rounded-xl flex items-center justify-center ${activePillar === 2 ? 'bg-amber-500 text-white' : 'bg-amber-50 text-amber-600'}`}>
                <Lock className="w-3.5 h-3.5" />
              </div>
              <div className="text-[10px] leading-tight">
                <span className="font-extrabold block">Zero Order Risk</span>
                <span className={activePillar === 2 ? 'text-amber-200' : 'text-slate-400'}>Non-Broker Hub</span>
              </div>
            </div>

            {/* Clean Tall Arch / Capsule Spotlight Frame (Full Head-to-Toe Mascot Visible, No Clipping) */}
            <div className="relative z-10 w-[290px] sm:w-[320px] h-[390px] sm:h-[420px] rounded-[2.5rem] bg-white border-2 border-white shadow-[0_24px_60px_-15px_rgba(15,23,42,0.18)] overflow-hidden flex flex-col justify-between p-3">
              {/* Top subtle gradient highlight */}
              <div className="h-1 w-20 mx-auto rounded-full bg-gradient-to-r from-navy-950 via-finblue-600 to-emerald-500 shrink-0" />

              {/* Full Mascot Artwork (object-contain so head & shoes never get clipped!) */}
              <div className="flex-1 flex items-center justify-center overflow-hidden">
                <img
                  src={mascotImg}
                  alt="GrowSmart Investor Discovery Guide"
                  className="w-full h-full object-contain scale-[1.16] select-none"
                />
              </div>

              {/* Clean Bottom Strip */}
              <div className="px-3.5 py-2 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between text-[10px] font-bold text-navy-950 shrink-0">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  GrowSmart Discovery Guide
                </span>
                <span className="text-finblue-600">SEBI Partner Network</span>
              </div>
            </div>

          </div>

          {/* RIGHT: Interactive Expandable Pillar Selector + Stats + CTAs */}
          <div className="lg:col-span-7 space-y-6">
            
            {/* Interactive 3-Step Selector Cards */}
            <div className="space-y-3">
              {pillars.map((item, idx) => {
                const Icon = item.icon;
                const isActive = activePillar === idx;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActivePillar(idx)}
                    className={`w-full text-left rounded-2xl border transition-all duration-200 p-4 sm:p-5 ${
                      isActive
                        ? 'bg-white border-finblue-500/60 shadow-lg shadow-finblue-600/10 ring-1 ring-finblue-500/20'
                        : 'bg-white/65 hover:bg-white/95 border-slate-200/90 shadow-2xs'
                    }`}
                  >
                    <div className="flex items-start gap-4">
                      {/* Step Number + Icon */}
                      <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 transition-colors ${
                        isActive ? 'bg-navy-950 text-white border-navy-950' : item.color
                      }`}>
                        <Icon className="w-5 h-5" />
                      </div>

                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-extrabold text-slate-400">{item.num}</span>
                            <h3 className={`font-bold text-sm sm:text-base ${isActive ? 'text-navy-950' : 'text-slate-800'}`}>
                              {item.title}
                            </h3>
                          </div>
                          <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                            isActive
                              ? 'bg-blue-50 text-finblue-700 border-blue-200'
                              : 'bg-slate-100 text-slate-500 border-slate-200'
                          }`}>
                            {item.badge}
                          </span>
                        </div>

                        {isActive && (
                          <div className="pt-1.5 space-y-2">
                            <p className="text-xs text-slate-600 leading-relaxed">
                              {item.desc}
                            </p>
                            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700">
                              <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                              {item.highlight}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Compact Trust Metrics Strip */}
            <div className="grid grid-cols-3 gap-2 sm:gap-3 pt-1">
              {stats.map((st, idx) => (
                <div key={idx} className="p-2.5 sm:p-3.5 rounded-2xl bg-white/80 border border-slate-200/90 text-center shadow-2xs">
                  <p className="text-base sm:text-lg font-extrabold text-navy-950 tabular-nums">{st.value}</p>
                  <p className="text-[10px] sm:text-[11px] font-medium text-slate-500">{st.label}</p>
                </div>
              ))}
            </div>

            {/* Action Buttons */}
            <div className="pt-1 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3">
              <Link
                to="/about"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-navy-950 hover:bg-finblue-600 text-white font-bold text-xs shadow-md transition-all"
              >
                Read Full About Story <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                to="/contact"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-white hover:bg-slate-50 border border-slate-300 text-navy-950 font-bold text-xs shadow-2xs transition-all"
              >
                Request Demat Callback
              </Link>
              <span className="inline-flex items-center justify-center sm:justify-start gap-1.5 text-[11px] text-slate-500 font-medium sm:ml-auto">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                Zero Trading Risk
              </span>
            </div>

          </div>

        </div>
      </div>
    </section>
  );
};
