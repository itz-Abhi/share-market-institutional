import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ShieldCheck,
  Search,
  ChevronDown,
  BookOpen,
  ArrowRight,
  X,
  FileText,
  Lock,
  Scale,
} from 'lucide-react';

const FAQ_CATEGORIES = [
  { id: 'all', label: 'All Topics' },
  { id: 'demat', label: 'Demat & Enquiries' },
  { id: 'market', label: 'Live Data & Charts' },
  { id: 'safety', label: 'Reports & Security' },
];

const KNOWLEDGE_BASE_ITEMS = [
  {
    id: 1,
    category: 'demat',
    q: 'What is GrowSmart and how does it work?',
    a: 'GrowSmart is an Indian stock market discovery, candlestick analytics, and partner broker enquiry platform. You can screen all available NSE stocks, inspect TradingView charts, track your saved watchlist, and submit guided Buy/Sell or Demat enquiries to registered partner brokerages.',
  },
  {
    id: 2,
    category: 'demat',
    q: 'Is GrowSmart a SEBI-registered stock broker or Depository Participant?',
    a: 'No. GrowSmart is NOT a SEBI-registered broker, exchange trading member, depository participant (DP), or investment adviser (RIA). GrowSmart never executes exchange orders or holds client money or shares.',
  },
  {
    id: 3,
    category: 'demat',
    q: 'What happens when I submit a "Buy Enquiry" or "Sell Enquiry"?',
    a: 'Clicking Buy or Sell opens a dedicated enquiry ticket where you can enter optional share quantities and callback preferences. Upon submission, a unique Reference ID (e.g. ENQ-202612-1001) is generated and routed to an authorized partner broker desk for callback assistance.',
  },
  {
    id: 4,
    category: 'demat',
    q: 'What is the difference between CDSL, NSDL, DP ID, and BO ID?',
    a: 'CDSL and NSDL are India’s two government-recognized securities depositories where your shares sit electronically. Your Depository Participant (DP, e.g., Choice Equity Broking) acts as the intermediary with a unique DP ID (e.g., 8-digit 12081600), and your personal account inside CDSL is identified by your 8-digit BO ID — together forming your 16-digit Demat Account Number.',
  },
  {
    id: 5,
    category: 'demat',
    q: 'Does GrowSmart open Demat accounts directly?',
    a: 'No. When you request Demat onboarding or click "Open Demat", GrowSmart collects your onboarding enquiry and routes you to partner brokerage desks that complete statutory SEBI KYC, e-Sign, and CDSL/NSDL account activation on their regulated systems.',
  },
  {
    id: 6,
    category: 'market',
    q: 'Are stock prices and index levels live or demo?',
    a: 'GrowSmart clearly displays its active feed status on the Markets header badge. Currently, all available NSE equities in our catalog and 4 benchmark indices (NIFTY 50, SENSEX, BANK NIFTY, NIFTY IT) stream real exchange preview quotes refreshed every 15 seconds, while Angel One SmartAPI, Upstox, and DhanHQ adapters are built-in for commercial broker feeds.',
  },
  {
    id: 7,
    category: 'market',
    q: 'Why do Buy/Sell buttons open an enquiry instead of instant order execution?',
    a: 'Because GrowSmart is an informational and discovery platform rather than an exchange trading terminal. Routing requests as partner broker enquiries ensures compliance transparency while giving investors guided human callback support.',
  },
  {
    id: 8,
    category: 'market',
    q: 'Are SIP, Lumpsum, and Equity Risk-Reward calculators accurate?',
    a: 'Yes. All four planners use standard financial compounding formulas (monthly beginning-of-period SIP compounding, annual CAGR lumpsum growth, reverse SIP target calculation, and position risk-to-reward math). Figures are illustrative estimates and do not account for taxes or slippage.',
  },
  {
    id: 9,
    category: 'safety',
    q: 'How does GrowSmart protect my login and client account?',
    a: 'Every account uses 2-Factor authentication combining a strong password and a dedicated 6-digit Security PIN (both hashed using bcrypt), HttpOnly session cookies, and masked references for bank account, PAN, and Demat IDs inside the dashboard.',
  },
  {
    id: 10,
    category: 'safety',
    q: 'What statements are available under Reports & P&L?',
    a: 'Logged-in clients can inspect Ledger Reports (deposits, payouts, and closing balance), Trade & Charge breakdowns (brokerage, STT, exchange fees, stamp duty, GST, DP charges), Trade Reports (full tradebook), and Net P&L Summaries with date filters and CSV export.',
  },
  {
    id: 11,
    category: 'safety',
    q: 'Are market returns or stock tips guaranteed?',
    a: 'Never. Equity investments carry market risk, including possible loss of principal capital. GrowSmart provides analytics and educational tools only — never guaranteed returns or buy/sell stock tips.',
  },
];

const COMPLIANCE_LINKS = [
  { to: '/terms', label: 'Terms of Service' },
  { to: '/privacy', label: 'Privacy Policy' },
  { to: '/disclaimer', label: 'Platform Disclaimer' },
  { to: '/risk-disclosure', label: 'Risk Disclosures' },
];

export const LegalDraftBanner = () => (
  <div className="p-3.5 rounded-2xl bg-amber-50/90 border border-amber-200/80 text-amber-900 text-xs flex items-start gap-2.5">
    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
    <span>
      <strong>Draft Compliance Notice:</strong> This policy document is provided for platform architecture review and requires formal legal sign-off prior to commercial production launch.
    </span>
  </div>
);

const LegalDocShell = ({ activePath, badge, title, subtitle, icon: Icon = FileText, children }) => (
  <div className="bg-[#E8EDF5] min-h-[calc(100vh-68px)] py-8 sm:py-10 px-4 sm:px-6 lg:px-8">
    <div className="max-w-4xl mx-auto space-y-5">
      {/* Compact Header Card */}
      <div className="rounded-3xl bg-gradient-to-r from-[#070E1D] via-[#0B1528] to-[#172C5C] text-white p-6 sm:p-7 shadow-elevated space-y-1.5">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold text-blue-100">
          <Icon className="w-3 h-3 text-emerald-400" />
          <span>{badge}</span>
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{title}</h1>
        <p className="text-xs sm:text-sm text-slate-300">{subtitle}</p>
      </div>

      {/* Quick Compliance Tab Bar */}
      <div className="flex flex-wrap items-center gap-2">
        {COMPLIANCE_LINKS.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
              activePath === item.to
                ? 'bg-navy-950 text-white border-navy-950 shadow-sm'
                : 'bg-white text-slate-600 border-slate-200/90 hover:text-navy-950 hover:border-finblue-300'
            }`}
          >
            {item.label}
          </Link>
        ))}
      </div>

      <LegalDraftBanner />

      <div className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-8 shadow-card space-y-5 text-xs sm:text-sm text-slate-700 leading-relaxed">
        {children}
      </div>
    </div>
  </div>
);

export const FAQPage = () => {
  const [selectedCat, setSelectedCat] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [openId, setOpenId] = useState(1);

  const visibleFaqs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return KNOWLEDGE_BASE_ITEMS.filter((item) => {
      if (selectedCat !== 'all' && item.category !== selectedCat) return false;
      if (!q) return true;
      return item.q.toLowerCase().includes(q) || item.a.toLowerCase().includes(q);
    });
  }, [selectedCat, searchQuery]);

  return (
    <div className="bg-[#E8EDF5] min-h-[calc(100vh-68px)] py-8 sm:py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Clean Compact Dark-Navy Header + Search */}
        <div className="rounded-3xl bg-gradient-to-r from-[#070E1D] via-[#0B1528] to-[#172C5C] text-white p-6 sm:p-8 shadow-elevated space-y-5">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold text-blue-100">
              <BookOpen className="w-3.5 h-3.5 text-emerald-400" />
              <span>Knowledge Base &amp; Help Center</span>
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Frequently Asked Questions
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Clear answers on CDSL/NSDL Demat terminology, live NSE market data, financial calculators, and partner broker enquiries.
            </p>
          </div>

          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search topics (e.g. CDSL, PIN, live prices, Demat)..."
              className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-white/10 border border-white/20 text-xs sm:text-sm text-white placeholder:text-slate-300 focus:bg-white/15 focus:outline-none focus:ring-2 focus:ring-finblue-400 transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear FAQ search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {FAQ_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSelectedCat(cat.id);
                  setOpenId(null);
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                  selectedCat === cat.id
                    ? 'bg-navy-950 text-white border-navy-950 shadow-sm'
                    : 'bg-white text-slate-600 border-slate-200/90 hover:text-navy-950 hover:border-finblue-300'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <span className="text-xs font-medium text-slate-500 tabular-nums">
            {visibleFaqs.length} {visibleFaqs.length === 1 ? 'topic' : 'topics'}
          </span>
        </div>

        {/* Clean Expandable Accordion List */}
        {visibleFaqs.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200/90 p-10 text-center space-y-3 shadow-card">
            <p className="text-sm font-bold text-navy-950">No matching questions found</p>
            <p className="text-xs text-slate-500">
              Try a different keyword or reach out directly to our Mumbai support desk.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCat('all');
              }}
              className="px-4 py-2 rounded-xl bg-navy-950 text-white text-xs font-semibold hover:bg-finblue-600 transition-colors"
            >
              Show All Questions
            </button>
          </div>
        ) : (
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-card divide-y divide-slate-100 overflow-hidden">
            {visibleFaqs.map((item, idx) => {
              const isOpen = openId === item.id;
              return (
                <div key={item.id} className="transition-colors">
                  <button
                    type="button"
                    onClick={() => setOpenId(isOpen ? null : item.id)}
                    className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-slate-50/80 transition-colors"
                  >
                    <div className="flex items-baseline gap-3 min-w-0">
                      <span className="text-xs font-bold text-finblue-600 tabular-nums shrink-0">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="font-bold text-sm text-navy-950 leading-snug">{item.q}</span>
                    </div>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-finblue-600' : ''
                      }`}
                    />
                  </button>

                  {isOpen && (
                    <div className="px-6 pb-5 pl-12 text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Restrained Bottom Help Bar */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-0.5">
            <h2 className="text-sm font-extrabold text-navy-950">Still need help with Demat or Market Tools?</h2>
            <p className="text-xs text-slate-500">
              Our Mumbai support desk responds within 24 business hours.
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              to="/contact"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-finblue-600 hover:bg-finblue-700 text-white text-xs font-bold transition-colors shadow-sm"
            >
              <span>Contact Support</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              to="/markets"
              className="px-4 py-2 rounded-xl border border-slate-200 text-navy-950 hover:bg-slate-50 text-xs font-bold transition-colors"
            >
              Explore Markets
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export const TermsPage = () => (
  <LegalDocShell
    activePath="/terms"
    badge="Legal & Platform Governance"
    title="Terms and Conditions of Use"
    subtitle="Rules governing usage of GrowSmart market discovery tools and partner broker enquiry routing."
    icon={Scale}
  >
    <div className="space-y-1.5">
      <h3 className="font-bold text-base text-navy-950">1. Acceptance of Terms</h3>
      <p>By accessing or utilizing the GrowSmart website and application, you agree to comply with and be bound by these Terms and Conditions.</p>
    </div>

    <div className="space-y-1.5">
      <h3 className="font-bold text-base text-navy-950">2. Informational Purpose &amp; No Brokerage Services</h3>
      <p>GrowSmart operates strictly as an information discovery and broker enquiry portal. GrowSmart is not a registered stock broker, trading member, or portfolio manager. The platform does not place orders on stock exchanges or hold custody of funds or securities.</p>
    </div>

    <div className="space-y-1.5">
      <h3 className="font-bold text-base text-navy-950">3. Nature of Enquiries</h3>
      <p>Clicking &ldquo;Buy Enquiry&rdquo; or &ldquo;Sell Enquiry&rdquo; constitutes a non-binding request for information and partner broker callback. It is not an order placement and does not execute a securities transaction.</p>
    </div>

    <div className="space-y-1.5">
      <h3 className="font-bold text-base text-navy-950">4. Limitation of Liability</h3>
      <p>GrowSmart Technologies and its affiliates shall not be liable for any direct, indirect, incidental, or consequential damages resulting from the use or inability to use the platform.</p>
    </div>
  </LegalDocShell>
);

export const PrivacyPage = () => (
  <LegalDocShell
    activePath="/privacy"
    badge="Data Protection & Security"
    title="Privacy Policy"
    subtitle="How GrowSmart safeguards your account credentials, KYC references, and contact submissions."
    icon={Lock}
  >
    <div className="space-y-1.5">
      <h3 className="font-bold text-base text-navy-950">1. Information Collection</h3>
      <p>We collect personal information that you provide directly when registering an account, submitting a broker enquiry, saving watchlists, or contacting our desk — including name, email, mobile number, and optional KYC/Demat reference fields.</p>
    </div>

    <div className="space-y-1.5">
      <h3 className="font-bold text-base text-navy-950">2. Use of Information</h3>
      <p>Your details are used solely to deliver requested portal features, persist watchlists and client reports, and forward your broker enquiries to authorized partner brokerages upon your explicit consent.</p>
    </div>

    <div className="space-y-1.5">
      <h3 className="font-bold text-base text-navy-950">3. Data Security &amp; 2FA Controls</h3>
      <p>We employ bcrypt hashing for passwords and 6-digit Security PINs, HttpOnly JWT cookie handling, masked bank/Demat identifiers in UI displays, and strict role-based access controls.</p>
    </div>
  </LegalDocShell>
);

export const DisclaimerPage = () => (
  <LegalDocShell
    activePath="/disclaimer"
    badge="Regulatory Clarity"
    title="Platform Disclaimer"
    subtitle="Important disclosures regarding market data feeds, educational content, and SEBI non-broker status."
    icon={ShieldCheck}
  >
    <p>
      The information, stock metrics, calculators, and technical charts provided on GrowSmart are for informational and educational discovery purposes only and should not be construed as financial, investment, legal, or tax advice.
    </p>
    <p>
      GrowSmart is not a registered investment adviser under Securities and Exchange Board of India (SEBI) regulations and does not provide stock recommendations, tips, or buy/sell calls.
    </p>
    <p>
      Market quotes may originate from preview or delayed feeds when broker APIs are not connected. Users are advised to conduct independent due diligence and consult certified financial planners before making investment decisions.
    </p>
  </LegalDocShell>
);

export const RiskDisclosurePage = () => (
  <LegalDocShell
    activePath="/risk-disclosure"
    badge="Investor Awareness"
    title="Risk Disclosure for Securities"
    subtitle="Standard capital market risk awareness before initiating any equity or derivatives transaction."
    icon={AlertTriangle}
  >
    <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 font-semibold">
      Warning: Securities investments are subject to market risks, including the potential loss of principal capital.
    </div>
    <p>
      Stock market fluctuations can be swift and unpredictable. Past returns and historical price patterns displayed on candlestick charts or calculators do not guarantee future profitability.
    </p>
    <p>
      GrowSmart urges all investors to read relevant statutory documents, scheme information, and corporate disclosures carefully before undertaking any trade through authorized SEBI-registered partner brokers.
    </p>
  </LegalDocShell>
);
