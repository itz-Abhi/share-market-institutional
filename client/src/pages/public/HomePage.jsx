import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import hero3dImg from '../../assets/growsmart-hero-3d.jpg';
import { StickyTerminalShowcase } from '../../components/home/StickyTerminalShowcase';
import { AboutGrowSmartSection } from '../../components/home/AboutGrowSmartSection';
import { InvestmentCalculators } from '../../components/home/InvestmentCalculators';
import { PricingSection } from '../../components/home/PricingSection';
import { HowGrowSmartWorksSection } from '../../components/home/HowGrowSmartWorksSection';
import { FaqAndCtaSection } from '../../components/home/FaqAndCtaSection';
import {
  ArrowRight,
  Zap,
  BarChart3,
  Building2,
  Briefcase,
  CalendarCheck,
  Coins,
  PlayCircle,
} from 'lucide-react';

const CATEGORY_CARDS = [
  {
    title: 'Stocks',
    subtitle: 'Invest in Top Companies',
    icon: BarChart3,
    iconBox: 'bg-blue-50 text-finblue-600 border-blue-200',
    to: '/markets?segment=EQUITY',
  },
  {
    title: 'F&O',
    subtitle: 'Trade with Confidence',
    icon: Zap,
    iconBox: 'bg-purple-50 text-purple-600 border-purple-200',
    to: '/markets?segment=NFO_FUTURES',
  },
  {
    title: 'IPO',
    subtitle: 'Apply for Upcoming IPOs',
    icon: Building2,
    iconBox: 'bg-amber-50 text-amber-600 border-amber-200',
    to: '/products',
  },
  {
    title: 'Mutual Funds',
    subtitle: 'Plan for a Better Future',
    icon: Briefcase,
    iconBox: 'bg-sky-50 text-sky-600 border-sky-200',
    to: '/products',
  },
  {
    title: 'SIP',
    subtitle: 'Invest Regularly',
    icon: CalendarCheck,
    iconBox: 'bg-emerald-50 text-emerald-600 border-emerald-200',
    hash: 'calculator',
  },
  {
    title: 'Commodities',
    subtitle: 'Trade in Gold & More',
    icon: Coins,
    iconBox: 'bg-orange-50 text-orange-600 border-orange-200',
    to: '/markets?segment=MCX_FUTURES',
  },
];

export const HomePage = () => {
  const location = useLocation();

  useEffect(() => {
    if (location.hash === '#calculator' || location.hash === '#pricing') {
      const targetId = location.hash.slice(1);
      const target = document.getElementById(targetId);
      if (target) {
        setTimeout(() => {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 60);
      }
    }
  }, [location.hash]);

  return (
    <div className="bg-[#E8EDF5] text-slate-900 min-h-screen selection:bg-finblue-500 selection:text-white relative overflow-x-clip">
      {/* ========================================================
          1. FULL-SCREEN SPLIT HERO + BOTTOM 6 FLOATING CARDS
         ======================================================== */}
      <section className="relative min-h-0 lg:min-h-[calc(100vh-72px)] flex flex-col justify-between pt-4 pb-5 sm:pt-8 sm:pb-7 px-4 sm:px-6 lg:px-8 overflow-hidden bg-gradient-to-b from-[#F5F8FC] via-[#EEF3FA] to-[#E8EDF5] border-b border-slate-300/70">
        {/* Sweeping Curved Background Wave (Reference Style in GrowSmart Blue/Slate Theme) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 600"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none select-none"
        >
          <defs>
            <linearGradient id="heroDiagonalWave" x1="0.2" y1="1" x2="1" y2="0">
              <stop offset="0%" stopColor="#DBEAFE" stopOpacity="0.45" />
              <stop offset="55%" stopColor="#BFDBFE" stopOpacity="0.42" />
              <stop offset="100%" stopColor="#93C5FD" stopOpacity="0.28" />
            </linearGradient>
            <linearGradient id="heroSecondaryWave" x1="0" y1="1" x2="1" y2="0.2">
              <stop offset="0%" stopColor="#EFF6FF" stopOpacity="0.2" />
              <stop offset="100%" stopColor="#DBEAFE" stopOpacity="0.55" />
            </linearGradient>
          </defs>
          <path
            d="M0,600 L420,600 C640,560 760,410 920,300 C1080,190 1240,95 1440,30 L1440,600 Z"
            fill="url(#heroDiagonalWave)"
          />
          <path
            d="M320,600 C580,540 720,350 960,250 C1150,170 1300,145 1440,120 L1440,600 Z"
            fill="url(#heroSecondaryWave)"
          />
        </svg>
        <div className="max-w-7xl mx-auto w-full my-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-center relative z-10 py-2">
          {/* Left Column: Tag, Headline, Subtext, Dual CTAs */}
          <div className="lg:col-span-6 space-y-4 text-center lg:text-left">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 border border-blue-200/80 text-xs font-bold text-finblue-700">
              <Zap className="w-3.5 h-3.5 text-finblue-600" />
              <span>Invest Smart. Grow Better.</span>
            </div>

            <h1 className="text-[26px] sm:text-4xl lg:text-[46px] font-extrabold tracking-tight text-navy-950 leading-[1.15] sm:leading-[1.12]">
              Your Journey Towards <br className="hidden sm:inline" />
              <span className="text-finblue-600">Smarter Investing</span> Starts Here.
            </h1>

            <p className="text-sm sm:text-[15px] text-slate-600 max-w-lg mx-auto lg:mx-0 leading-relaxed">
              Explore stocks, invest in mutual funds, trade in F&amp;O and MCX commodities with a trusted and secure platform.
            </p>

            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-center lg:justify-start gap-2.5 sm:gap-3 pt-1">
              <Link
                to="/register"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-finblue-600 hover:bg-finblue-700 text-white font-bold text-sm shadow-lg shadow-finblue-600/25 transition-all"
              >
                <span>Open Demat Account</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/products"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-white hover:bg-slate-50 text-navy-950 border border-slate-300 font-bold text-sm shadow-xs transition-all"
              >
                <PlayCircle className="w-4 h-4 text-finblue-600" />
                <span>Explore Products</span>
              </Link>
            </div>
          </div>

          {/* Right Column: Balanced 3D Bull & Phone (All Viewports) */}
          <div className="lg:col-span-6 relative flex items-center justify-center">
            <div className="relative w-full max-w-[360px] sm:max-w-[480px] lg:max-w-[600px] mx-auto">
              <img
                src={hero3dImg}
                alt="GrowSmart Nifty 50 3D Market Terminal & Bull"
                style={{
                  filter: 'brightness(1.22) contrast(1.08) saturate(1.08)',
                  maskImage: 'radial-gradient(ellipse 72% 72% at 50% 50%, black 42%, transparent 86%)',
                  WebkitMaskImage: 'radial-gradient(ellipse 72% 72% at 50% 50%, black 42%, transparent 86%)',
                }}
                className="w-full h-auto object-contain mix-blend-multiply select-none pointer-events-none"
              />
            </div>
          </div>
        </div>

        {/* Bottom 6 Separate Floating Cards Inside Hero (Display Only) */}
        <div className="max-w-7xl mx-auto w-full relative z-20 pt-4 sm:pt-5">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3.5">
            {CATEGORY_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="bg-white rounded-2xl border border-slate-200/80 shadow-md py-3 px-2.5 sm:py-4 sm:px-3 text-center select-none"
                >
                  <div className={`w-10 h-10 rounded-xl border flex items-center justify-center mx-auto mb-2 ${card.iconBox}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-sm font-extrabold text-navy-950">{card.title}</h3>
                  <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">{card.subtitle}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ========================================================
          2. STICKY TERMINAL & MULTI-ASSET SHOWCASE
         ======================================================== */}
      <StickyTerminalShowcase />
      <AboutGrowSmartSection />
      <InvestmentCalculators />
      <PricingSection />
      <HowGrowSmartWorksSection />
      <div className="pb-6">
        <FaqAndCtaSection />
      </div>
    </div>
  );
};
