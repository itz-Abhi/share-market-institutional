import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  HelpCircle, ChevronDown, PhoneCall, CheckCircle2,
  ArrowRight, ShieldCheck, MessageSquareMore
} from 'lucide-react';

const faqCategories = [
  { id: 'demat', label: 'Demat & Enquiries' },
  { id: 'safety', label: 'Pricing & Safety' },
  { id: 'platform', label: 'Charts & Data' },
];

const faqsByCategory = {
  demat: [
    {
      id: '01',
      tag: 'Demat Onboarding',
      q: 'How does Demat account opening & trading work with GrowSmart?',
      a: 'GrowSmart is an independent stock market discovery and partner broker enquiry hub. When you click Open Demat or submit an enquiry, your request is routed to an authorized SEBI-registered partner broker who guides your paperless eKYC directly.',
    },
    {
      id: '02',
      tag: 'eKYC Documents',
      q: 'What documents are required to open a partner Demat account?',
      a: 'Standard partner eKYC requires your PAN card, Aadhaar (linked to your mobile number for Aadhaar eSign), and an active bank account proof. Your KYC verification and Demat activation happen directly with the SEBI-registered partner.',
    },
    {
      id: '03',
      tag: 'Enquiry Process',
      q: 'What happens after I submit a Buy or Sell enquiry?',
      a: 'Submitting any Buy, Sell, or Demat enquiry instantly generates a Reference Ticket ID (#ENQ-...) with your consent recorded. An authorized partner broker representative then connects with you to assist further.',
    },
    {
      id: '04',
      tag: 'Support Desk',
      q: 'How quickly will a partner broker respond to my enquiry?',
      a: 'Once you confirm consent and submit a request, your ticket appears immediately inside your Investor Dashboard and an authorized relationship representative typically reaches out within the same business day.',
    },
    {
      id: '05',
      tag: 'Ticket Tracking',
      q: 'Where can I check the status of my submitted enquiries?',
      a: 'Sign in to your free GrowSmart account and open Investor Dashboard → My Broker Enquiries to view every Reference Ticket ID, enquiry timestamp, and live callback status update.',
    },
    {
      id: '06',
      tag: 'Optional Demat',
      q: 'Do I need a Demat account just to explore stocks on GrowSmart?',
      a: 'Not at all. You can freely browse the Markets Screener, inspect 60-day charts, save stocks to your Watchlist, and use all 4 investment calculators without opening a Demat account.',
    },
  ],
  safety: [
    {
      id: '01',
      tag: 'Zero Capital Risk',
      q: 'Are Buy / Sell Enquiry buttons real stock exchange orders?',
      a: 'No. Clicking Buy or Sell inside the Markets Screener raises an expression-of-interest Reference Ticket (#ENQ-...) to connect with a partner broker. Zero live exchange orders, bank debits, or share transfers happen on GrowSmart.',
    },
    {
      id: '02',
      tag: 'Transparent Fees',
      q: 'Does GrowSmart charge any platform fees or hidden commission?',
      a: 'GrowSmart charges ₹0 platform fees for equity screening, candlestick charts, watchlists, SIP/Lumpsum calculators, and broker enquiry routing. There are zero hidden spreads or markups.',
    },
    {
      id: '03',
      tag: 'Partner Brokerage',
      q: 'What brokerage applies after opening a Demat account via partner?',
      a: 'Through our SEBI-registered partner brokers, equity delivery & direct mutual funds carry ₹0 brokerage, while Intraday and F&O orders are capped at a flat ₹10 max per executed order (plus statutory exchange taxes).',
    },
    {
      id: '04',
      tag: 'Regulatory Clarity',
      q: 'Is GrowSmart a SEBI-registered broker or Depository Participant?',
      a: 'No. GrowSmart is an informational, educational, and discovery technology platform. All regulated Demat issuance, KYC, and trade execution services are provided strictly by authorized SEBI-registered partner brokers.',
    },
    {
      id: '05',
      tag: 'Data Privacy',
      q: 'How is my personal contact and account data kept safe?',
      a: 'Every enquiry requires explicit checkbox consent before routing, user passwords are encrypted, and GrowSmart never collects bank PINs, Demat custody credentials, or automatic fund mandates.',
    },
    {
      id: '06',
      tag: 'Return Disclaimer',
      q: 'Does GrowSmart guarantee stock returns or provide paid tips?',
      a: 'Never. Stock market investments are subject to market risks. GrowSmart offers objective ratios, historical charts, and mathematical calculators purely for investor education and self-research.',
    },
  ],
  platform: [
    {
      id: '01',
      tag: 'Live Screener',
      q: 'Where can I view candlestick charts, ratios, and Watchlists?',
      a: 'Click Markets in the top header or use the Live Market Terminal on the homepage to explore Large Cap, Mid Cap & Small Cap equities with 60-day candlesticks and fundamental ratios.',
    },
    {
      id: '02',
      tag: 'Market Data',
      q: 'Are the stock prices and indices currently live or demo?',
      a: 'GrowSmart currently operates in clearly labelled DEMO MODE with realistic NSE/BSE benchmark values and 60-day historical OHLCV series until an authorized exchange market-data feed is connected.',
    },
    {
      id: '03',
      tag: 'Smart Calculators',
      q: 'How do the SIP, Lumpsum & Equity R:R Calculators work?',
      a: 'Switch tabs inside the Calculator section to project SIP compounding, lumpsum growth, Risk-Reward equity position sizing, and target corpus monthly SIPs instantaneously with visual breakdown rings.',
    },
    {
      id: '04',
      tag: 'Technical Charts',
      q: 'What indicators and chart controls are available on stocks?',
      a: 'Each chart supports Candlestick and Area modes, 1W / 1M / 3M / 6M timeframe switching, live crosshair OHLC + volume inspection, zoom buttons, and optional scroll-zoom locking.',
    },
    {
      id: '05',
      tag: 'Saved Watchlist',
      q: 'How do I save favourite stocks and track them later?',
      a: 'Sign in and click the Watchlist Star icon on any stock card inside the Markets Screener or Stock Detail page to add or remove companies from your personal Saved Watchlist.',
    },
    {
      id: '06',
      tag: 'Valuation Metrics',
      q: 'Which fundamental ratios can I compare before enquiring?',
      a: 'Every stock detail page displays Market Capitalisation, P/E Ratio, Dividend Yield, Day High/Low momentum bars, and 52-Week Range indicators for disciplined comparison.',
    },
  ],
};

export const FaqAndCtaSection = () => {
  const [activeCategory, setActiveCategory] = useState('demat');
  const [openFaqIndex, setOpenFaqIndex] = useState(0);

  const visibleFaqs = faqsByCategory[activeCategory] || faqsByCategory.demat;

  const handleCategoryChange = (catId) => {
    setActiveCategory(catId);
    setOpenFaqIndex(0);
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8 relative z-20">
      {/* Top Section Header + 3 Category Tabs (Placed Right Above Blue Card on Desktop) */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div className="space-y-1.5 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-finblue-600">
            <HelpCircle className="w-3.5 h-3.5" />
            Investor &amp; Demat Clarity
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-navy-950 tracking-tight">
            Frequently Asked Questions
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Clear answers on how GrowSmart connects investors with authorized SEBI-registered partner brokers safely and transparently.
          </p>
        </div>

        {/* 3 Category Filter Headings (Without 'All Questions') */}
        <div className="flex flex-wrap items-center gap-1.5 bg-white/85 backdrop-blur-md p-1.5 rounded-2xl sm:rounded-full border border-slate-200/90 shadow-2xs self-start lg:self-auto">
          {faqCategories.map((cat) => {
            const active = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleCategoryChange(cat.id)}
                className={`px-4 py-1.5 rounded-full text-[11px] font-bold transition-all whitespace-nowrap ${
                  active
                    ? 'bg-navy-950 text-white shadow-xs'
                    : 'text-slate-600 hover:text-navy-950 hover:bg-slate-100'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main 2-Column Grid: 6 FAQs Left | Dark Blue CTA Card Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-stretch">
        {/* LEFT: 6 Related FAQ Items */}
        <div className="lg:col-span-7 space-y-3">
          {visibleFaqs.map((item, idx) => {
            const isOpen = openFaqIndex === idx;
            return (
              <div
                key={`${activeCategory}-${item.id}`}
                className={`rounded-3xl border transition-all duration-200 overflow-hidden ${
                  isOpen
                    ? 'bg-white border-finblue-300 shadow-lg ring-2 ring-finblue-500/10'
                    : 'bg-white/90 hover:bg-white border-slate-200/90 shadow-xs'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setOpenFaqIndex(isOpen ? -1 : idx)}
                  aria-expanded={isOpen}
                  className="w-full px-5 py-4 flex items-center justify-between text-left gap-4 transition-colors"
                >
                  <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                    <span
                      className={`px-2.5 py-1 rounded-xl text-[11px] font-extrabold tabular-nums shrink-0 transition-colors ${
                        isOpen
                          ? 'bg-navy-950 text-white'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {item.id}
                    </span>

                    <div className="space-y-1 min-w-0">
                      <span
                        className={`inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                          isOpen
                            ? 'bg-blue-50 text-finblue-700 border border-blue-200/70'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {item.tag}
                      </span>
                      <p className="font-bold text-sm text-navy-950 leading-snug">
                        {item.q}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`w-8 h-8 rounded-full border flex items-center justify-center shrink-0 transition-all duration-200 ${
                      isOpen
                        ? 'bg-finblue-600 border-finblue-600 text-white rotate-180'
                        : 'bg-slate-50 border-slate-200 text-slate-500'
                    }`}
                  >
                    <ChevronDown className="w-4 h-4" />
                  </span>
                </button>

                {isOpen && (
                  <div className="px-5 pb-5 pt-3 border-t border-slate-100 text-xs sm:text-[13px] text-slate-600 leading-relaxed sm:pl-[4.25rem]">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* RIGHT: Dark Blue Partner Demat & Callback Card */}
        <div className="lg:col-span-5 bg-gradient-to-br from-[#070E1D] via-[#0B1528] to-[#172C5C] text-white rounded-3xl p-5 sm:p-8 shadow-2xl border border-finblue-500/30 flex flex-col justify-between space-y-5 sm:space-y-6 relative overflow-hidden">
          <div
            aria-hidden="true"
            className="absolute -top-16 -right-16 w-56 h-56 rounded-full bg-finblue-500/20 blur-3xl pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="absolute -bottom-16 -left-16 w-48 h-48 rounded-full bg-emerald-500/15 blur-3xl pointer-events-none"
          />

          <div className="space-y-5 relative z-10">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold text-blue-200">
              <PhoneCall className="w-3.5 h-3.5 text-emerald-400" />
              Partner Demat &amp; Equity Desk
            </div>

            <div className="space-y-2.5">
              <h3 className="text-2xl font-extrabold tracking-tight leading-snug">
                Ready to Start Your Stock Market &amp; Demat Journey?
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Create a free GrowSmart investor account to save watchlists, analyse charts, or request guided onboarding from a SEBI-registered partner broker.
              </p>
            </div>

            <div className="space-y-2.5 pt-1">
              {[
                '₹0 GrowSmart platform commission or hidden fees',
                'Guided Demat eKYC via SEBI-registered partner brokers',
                'No live order execution or bank fund debits on-site',
              ].map((point) => (
                <div
                  key={point}
                  className="flex items-start gap-2.5 p-3 rounded-2xl bg-white/5 border border-white/10 text-xs text-slate-200"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{point}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4 pt-2 border-t border-white/10 relative z-10">
            <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2.5 sm:gap-3">
              <Link
                to="/register"
                className="flex-1 min-w-[165px] px-5 py-3 rounded-full bg-finblue-600 hover:bg-finblue-500 text-white font-bold text-xs shadow-lg shadow-finblue-600/30 transition-all inline-flex items-center justify-center gap-1.5 group"
              >
                <span>Open Demat Account</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </Link>
              <Link
                to="/contact"
                className="px-5 py-3 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-xs transition-all inline-flex items-center justify-center gap-1.5"
              >
                <MessageSquareMore className="w-3.5 h-3.5 text-blue-300" />
                <span>Request Callback</span>
              </Link>
            </div>

            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-300 pt-1">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                Same-day partner desk response
              </span>
              <Link
                to="/faq"
                className="font-bold text-blue-300 hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                View All FAQs →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
