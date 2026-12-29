import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  Zap,
  Building2,
  Briefcase,
  CalendarCheck,
  Coins,
  ArrowRight,
  CheckCircle2,
  Calculator,
  ShieldCheck,
  X
} from 'lucide-react';
import { InvestmentCalculators } from '../../components/home/InvestmentCalculators';

const PRODUCTS = [
  {
    id: 'stocks',
    title: 'Stocks (Equity)',
    badge: 'NSE • BSE Cash',
    tagline: 'Direct ownership in listed Indian blue-chip, mid-cap & emerging companies.',
    icon: BarChart3,
    iconBg: 'bg-blue-50 text-finblue-600 border-blue-200',
    accentText: 'text-finblue-600',
    calculatorTab: null,
    calculatorLabel: null,
    primaryLink: { to: '/register', label: 'Open Demat' },
    highlights: [
      'Delivery (CNC) & Intraday (MIS) market tracking',
      '60-Day technical candlestick charts & 52-week range',
      'P/E ratio, market cap & sector-wise comparison'
    ],
    details: {
      exchange: 'NSE & BSE (Cash Segment)',
      settlement: 'T+1 Rolling Settlement',
      minInvestment: '1 Share (From ₹10+)',
      idealFor: 'Long-term wealth creation & active swing/intraday traders',
      taxNote: 'STCG (<1 yr) 20% | LTCG (>1 yr, above ₹1.25L) 12.5%',
      overview:
        'Invest directly in top Indian companies across Nifty 50, Nifty Next 50, Midcap, and Smallcap indices. Track live price action, corporate announcements, and valuation multiples before placing partner-assisted orders.'
    }
  },
  {
    id: 'fno',
    title: 'F&O (Futures & Options)',
    badge: 'NFO Derivatives',
    tagline: 'Index & stock derivatives for hedging, leverage, and tactical strategies.',
    icon: Zap,
    iconBg: 'bg-purple-50 text-purple-600 border-purple-200',
    accentText: 'text-purple-600',
    calculatorTab: null,
    calculatorLabel: null,
    primaryLink: { to: '/markets?segment=NFO_FUTURES', label: 'Explore F&O Contracts' },
    highlights: [
      'NIFTY, BANKNIFTY, FINNIFTY & Stock F&O contracts',
      'Weekly & monthly expiry tracking with lot-size clarity',
      'Stop-loss & target risk-reward planning tools'
    ],
    details: {
      exchange: 'NSE F&O (NFO)',
      settlement: 'Cash / Physical Settlement on Expiry',
      minInvestment: '1 Lot (Margin based)',
      idealFor: 'Experienced traders & portfolio hedgers',
      taxNote: 'Treated as Non-Speculative Business Income (Slab Rate)',
      overview:
        'Trade index and stock Futures & Options with structured risk management. Requires F&O segment activation with income proof (ITR / Form 16 / Bank Statement) during Demat onboarding.'
    }
  },
  {
    id: 'ipo',
    title: 'IPO',
    badge: 'Mainboard & SME',
    tagline: 'Apply early in upcoming public issues with seamless UPI/ASBA Demat flow.',
    icon: Building2,
    iconBg: 'bg-amber-50 text-amber-600 border-amber-200',
    accentText: 'text-amber-600',
    calculatorTab: null,
    calculatorLabel: null,
    primaryLink: { to: '/register', label: 'Open Demat for IPO' },
    highlights: [
      'Upcoming Mainboard & SME IPO issue details',
      'Price band, lot size & issue open/close dates',
      'Direct Demat credit on allotment via partner desk'
    ],
    details: {
      exchange: 'NSE & BSE Primary Market',
      settlement: 'T+3 Listing Post Issue Closure',
      minInvestment: '1 Lot (~₹14,000 – ₹15,000 Retail)',
      idealFor: 'Listing-gain seekers & early-stage growth investors',
      taxNote: 'STCG / LTCG applies based on holding period post listing',
      overview:
        'Participate in India’s primary capital markets by applying to Mainboard and SME IPOs. Funds remain blocked in your bank account via ASBA/UPI until allotment is finalized.'
    }
  },
  {
    id: 'mutual-funds',
    title: 'Mutual Funds',
    badge: 'Equity • Debt • Hybrid',
    tagline: 'Professionally managed diversified portfolios tailored to your risk appetite.',
    icon: Briefcase,
    iconBg: 'bg-sky-50 text-sky-600 border-sky-200',
    accentText: 'text-sky-600',
    calculatorTab: 'lumpsum',
    calculatorLabel: 'Lumpsum Calculator',
    primaryLink: { to: '/register', label: 'Start Investing' },
    highlights: [
      'Large-cap, Flexi-cap, ELSS tax-saver & Debt funds',
      'Lumpsum & Goal-based portfolio allocation insights',
      'Transparent NAV tracking & risk-o-meter alignment'
    ],
    details: {
      exchange: 'AMFI / BSE StAR MF / NSE MFSS',
      settlement: 'T+1 to T+3 Unit Allotment / Redemption',
      minInvestment: '₹500 – ₹5,000 Lumpsum',
      idealFor: 'Hands-off diversification & tax-saving (ELSS 80C)',
      taxNote: 'Equity MF: STCG 20% / LTCG 12.5%; Debt MF: Slab rate',
      overview:
        'Build a balanced portfolio across Equity, Hybrid, Liquid, and Index Mutual Funds without tracking daily stock ticks. Use the Lumpsum Calculator below to project long-term compounding.'
    }
  },
  {
    id: 'sip',
    title: 'SIP (Systematic Investment)',
    badge: 'Automated Monthly',
    tagline: 'Disciplined monthly investing with rupee-cost averaging & compounding.',
    icon: CalendarCheck,
    iconBg: 'bg-emerald-50 text-emerald-600 border-emerald-200',
    accentText: 'text-emerald-600',
    calculatorTab: 'sip',
    calculatorLabel: 'Open SIP Calculator',
    primaryLink: { to: '/register', label: 'Start Monthly SIP' },
    highlights: [
      'Start from ₹500/month with flexible step-up options',
      'Rupee-cost averaging reduces market timing stress',
      'Goal-linked SIP planning for retirement, home & education'
    ],
    details: {
      exchange: 'Auto-Debit Mandate (NACH / UPI AutoPay)',
      settlement: 'Monthly / Weekly Scheduled Installments',
      minInvestment: 'From ₹500 / month',
      idealFor: 'Salaried investors & long-term wealth builders',
      taxNote: 'Each SIP installment is treated as a separate unit lot for tax',
      overview:
        'Automate your wealth creation with regular monthly SIP contributions. Pair your plan with our interactive SIP & Goal Planners below to estimate corpus growth over 5 to 30 years.'
    }
  },
  {
    id: 'commodities',
    title: 'Commodities',
    badge: 'MCX Bullion & Energy',
    tagline: 'Trade Gold, Silver, Crude Oil, Natural Gas & Base Metals on MCX.',
    icon: Coins,
    iconBg: 'bg-orange-50 text-orange-600 border-orange-200',
    accentText: 'text-orange-600',
    calculatorTab: null,
    calculatorLabel: null,
    primaryLink: { to: '/markets?segment=MCX_FUTURES', label: 'Explore MCX Markets' },
    highlights: [
      'Bullion (Gold, Silver) & Energy (Crude Oil, Natural Gas)',
      'Extended market hours up to 11:30 PM / 11:55 PM IST',
      'Mini & Mega contract lots for flexible capital sizing'
    ],
    details: {
      exchange: 'MCX (Multi Commodity Exchange)',
      settlement: 'Cash / Compulsory Delivery per Contract',
      minInvestment: 'Contract Margin (Mini / Standard Lots)',
      idealFor: 'Inflation hedging & global macro/commodity traders',
      taxNote: 'Non-speculative business income (CTT applicable on non-agri)',
      overview:
        'Diversify beyond equities by tracking global bullion, energy, and industrial metal futures on MCX. Use the Risk-Reward Calculator to size your stop-loss and target before entering.'
    }
  }
];

export const ProductsPage = () => {
  const [showCalculator, setShowCalculator] = useState(false);
  const [calcTab, setCalcTab] = useState('sip');
  const calculatorRef = useRef(null);

  const handleOpenCalculator = (tabKey) => {
    setCalcTab(tabKey);
    setShowCalculator(true);
    setTimeout(() => {
      if (calculatorRef.current) {
        calculatorRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 60);
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-12 space-y-8 sm:space-y-14">
      {/* Header */}
      <div className="text-center max-w-3xl mx-auto space-y-3 sm:space-y-4">
        <span className="inline-block text-[11px] sm:text-xs font-bold uppercase tracking-widest text-finblue-600 bg-finblue-50 px-3 py-1 rounded-full border border-finblue-200">
          Investment &amp; Trading Products
        </span>
        <h1 className="text-2xl sm:text-5xl font-extrabold text-navy-950 tracking-tight leading-tight">
          Everything You Need Across Asset Classes
        </h1>
        <p className="text-xs sm:text-base text-slate-600 leading-relaxed px-1">
          Explore Stocks, F&amp;O, IPOs, Mutual Funds, SIPs, and Commodities with interactive financial calculators.
        </p>
      </div>

      {/* 6 Product Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
        {PRODUCTS.map((product) => {
          const Icon = product.icon;

          return (
            <div
              key={product.id}
              className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 p-4 sm:p-6 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between gap-4 sm:gap-5"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 ${product.iconBg}`}>
                    <Icon className="w-6 h-6" />
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-[10.5px] font-bold text-slate-700">
                    {product.badge}
                  </span>
                </div>

                <div>
                  <h2 className="text-xl font-extrabold text-navy-950">{product.title}</h2>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mt-1.5">
                    {product.tagline}
                  </p>
                </div>

                <ul className="space-y-2 text-xs text-slate-700">
                  {product.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Card Actions: Explore + Open Matching Calculator */}
              <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <Link
                  to={product.primaryLink.to}
                  className={`inline-flex items-center gap-1.5 font-bold text-xs sm:text-sm ${product.accentText} hover:underline`}
                >
                  <span>{product.primaryLink.label}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>

                {product.calculatorTab && (
                  <button
                    type="button"
                    onClick={() => handleOpenCalculator(product.calculatorTab)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-finblue-50 hover:bg-finblue-100 border border-finblue-200 text-[11px] font-bold text-finblue-700 transition-colors"
                  >
                    <Calculator className="w-3.5 h-3.5" />
                    <span>{product.calculatorLabel}</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Integrated Interactive Investment Calculator (Opens only on click) */}
      {showCalculator && (
        <div ref={calculatorRef} id="products-calculator" className="scroll-mt-20 space-y-3">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowCalculator(false)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 shadow-2xs transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              <span>Close Calculator</span>
            </button>
          </div>
          <InvestmentCalculators externalTab={calcTab} onTabChange={setCalcTab} />
        </div>
      )}

      {/* Bottom Partner Advisory Strip */}
      <div className="rounded-3xl bg-gradient-to-r from-[#070E1D] via-[#0B1528] to-[#0F1E3A] text-white p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-lg">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-emerald-300 text-xs font-bold uppercase tracking-wider">
            <ShieldCheck className="w-4 h-4" />
            <span>Partner-Assisted Onboarding</span>
          </div>
          <h3 className="text-xl sm:text-2xl font-extrabold">Ready to Activate Your Demat &amp; Trading Account?</h3>
          <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
            Open your account in 5 simple digital steps and get access to Equity, F&amp;O, IPOs, Mutual Funds, SIPs, and MCX Commodities.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Link
            to="/register"
            className="px-5 py-2.5 rounded-xl bg-finblue-600 hover:bg-finblue-500 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors"
          >
            <span>Open Demat Account</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            to="/contact"
            className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs sm:text-sm font-bold transition-colors"
          >
            Talk to Advisor
          </Link>
        </div>
      </div>
    </div>
  );
};
