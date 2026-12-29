import React from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  Compass,
  Target,
  Layers,
  ArrowRight,
  Building2,
  CheckCircle2,
  MapPin,
  Clock,
  Lock,
  BarChart3,
} from 'lucide-react';

const BASE_HIGHLIGHTS = [
  { value: '4', label: 'Benchmark Indices', sub: 'NIFTY, SENSEX, BANK, IT' },
  { value: 'CDSL', label: 'Depository Desk', sub: 'Guided Partner Routing' },
  { value: '₹0', label: 'Discovery Access Fee', sub: 'Charts, SIP & Screener' },
];

const PILLARS = [
  {
    title: 'Our Mission',
    description:
      'Democratize clean, institutional-grade Indian equity discovery and valuation analytics without nudging investors into speculative trading or hidden charges.',
    icon: Compass,
    iconBox: 'bg-blue-50 text-finblue-600 border-blue-200/70',
  },
  {
    title: 'Our Vision',
    description:
      'Build India’s most transparent investment discovery hub — connecting retail and HNI investors smoothly with SEBI-registered partner brokerages.',
    icon: Target,
    iconBox: 'bg-emerald-50 text-emerald-600 border-emerald-200/70',
  },
  {
    title: 'Data & Architecture',
    description:
      'Built on MySQL 8.0, 2-Factor PIN authentication, TradingView candlesticks, and plug-and-play broker data adapters with clear feed disclosures.',
    icon: Layers,
    iconBox: 'bg-purple-50 text-purple-600 border-purple-200/70',
  },
];

const COMPLIANCE_POINTS = [
  {
    icon: ShieldCheck,
    title: 'Non-Custodial Platform',
    text: 'GrowSmart never holds client funds or securities. All Demat holdings reside with CDSL / NSDL via authorized partners.',
  },
  {
    icon: BarChart3,
    title: 'Zero Exchange Execution',
    text: 'We provide market discovery, screening, and calculators — actual trade execution happens strictly on registered broker terminals.',
  },
  {
    icon: Building2,
    title: 'Partner Broker Facilitation',
    text: 'Buy, Sell, and Demat requests route transparently as verified callback tickets to partner brokerage desks.',
  },
  {
    icon: Lock,
    title: '2-Factor Security PIN',
    text: 'Client accounts are protected with bcrypt password hashing, a dedicated 6-digit Security PIN, and masked KYC references.',
  },
];

const PLATFORM_HIGHLIGHTS = [
  { value: '100%', label: 'Non-Custodial', sub: 'Zero Fund Holding Risk' },
  ...BASE_HIGHLIGHTS,
];

export const AboutPage = () => {
  return (
    <div className="bg-[#E8EDF5] min-h-[calc(100vh-68px)] py-8 sm:py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* 1. Institutional Dark-Navy Hero Card */}
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#070E1D] via-[#0B1528] to-[#172C5C] text-white p-5 sm:p-10 shadow-elevated">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-16 w-72 h-72 rounded-full bg-finblue-500/20 blur-3xl"
          />

          <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] sm:text-xs font-semibold text-blue-100">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                About GrowSmart Technologies • Mumbai
              </span>

              <h1 className="text-[26px] sm:text-4xl font-extrabold tracking-tight leading-tight">
                Empowering Indian Investors Through Transparent Market Discovery
              </h1>

              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-2xl">
                GrowSmart is an Indian financial technology platform engineered to deliver live equity screening, interactive candlestick analytics, wealth calculators, and guided SEBI-registered partner Demat assistance in one unified portal.
              </p>

              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3 pt-2">
                <Link
                  to="/markets"
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-finblue-600 hover:bg-finblue-500 text-white text-xs sm:text-sm font-bold shadow-sm transition-all"
                >
                  <span>Explore Live Stocks</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/contact"
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs sm:text-sm font-semibold transition-all"
                >
                  <span>Contact Support Desk</span>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5 grid grid-cols-2 gap-2.5 sm:gap-3.5">
              {PLATFORM_HIGHLIGHTS.map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-2xl bg-white/10 border border-white/15 p-3.5 sm:p-4 backdrop-blur-sm space-y-1"
                >
                  <p className="text-xl sm:text-2xl font-extrabold text-white tabular-nums">{stat.value}</p>
                  <p className="text-xs font-bold text-blue-100 leading-snug">{stat.label}</p>
                  <p className="text-[11px] text-slate-300 leading-snug">{stat.sub}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 2. Mission, Vision & Architecture Pillars */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {PILLARS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="bg-white rounded-3xl border border-slate-200/90 p-7 shadow-card space-y-4"
              >
                <div className={`w-11 h-11 rounded-2xl border flex items-center justify-center ${item.iconBox}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-extrabold text-navy-950">{item.title}</h2>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{item.description}</p>
              </div>
            );
          })}
        </section>

        {/* 3. Regulatory Position & Operating Philosophy */}
        <section className="bg-white rounded-3xl border border-slate-200/90 p-7 sm:p-8 shadow-card space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-slate-100">
            <div className="space-y-1.5 max-w-2xl">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Regulatory &amp; Operating Clarity
              </span>
              <h2 className="text-2xl font-extrabold text-navy-950 tracking-tight">
                How GrowSmart Protects Investor Clarity
              </h2>
              <p className="text-xs sm:text-sm text-slate-600">
                We keep market research completely separate from trade execution so investors always understand every charge, disclosure, and counterparty.
              </p>
            </div>

            <Link
              to="/disclaimer"
              className="text-xs font-bold text-finblue-600 hover:text-finblue-700 inline-flex items-center gap-1 shrink-0"
            >
              <span>Read Platform Disclaimers</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {COMPLIANCE_POINTS.map((pt) => {
              const Icon = pt.icon;
              return (
                <div key={pt.title} className="p-4 rounded-2xl bg-slate-50/90 border border-slate-200/70 space-y-2">
                  <Icon className="w-5 h-5 text-finblue-600" />
                  <h3 className="font-bold text-sm text-navy-950">{pt.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{pt.text}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* 4. Corporate Headquarters Strip */}
        <section className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-7 shadow-card flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-2">
            <h3 className="text-lg font-extrabold text-navy-950">GrowSmart Technologies • Mumbai</h3>
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-finblue-600" />
                Bandra Kurla Complex (BKC), Mumbai 400051
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-emerald-600" />
                Mon – Fri • 9:00 AM – 6:00 PM IST
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3 shrink-0">
            <Link
              to="/register"
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-navy-950 hover:bg-finblue-600 text-white text-xs font-bold transition-colors shadow-sm"
            >
              <span>Open Demat Account</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              to="/contact"
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl border border-slate-200 text-navy-950 hover:bg-slate-50 text-xs font-bold transition-colors"
            >
              <span>Contact Team</span>
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
};
