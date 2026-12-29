import React from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2, ArrowRight, Sparkles, ShieldCheck,
  Layers, Landmark, Zap
} from 'lucide-react';

const pricingTiers = [
  {
    id: 'discovery',
    badge: 'Self-Research',
    title: 'Discovery & Tools',
    price: '₹0',
    period: '/ forever',
    subtitle: 'Full access to equity screener, charts, watchlist, and calculators with zero signup cost.',
    featured: false,
    icon: Layers,
    features: [
      'NSE & BSE stock discovery screener',
      'Interactive TradingView candlestick charts',
      'SIP, Lumpsum, Equity R:R & Goal calculators',
      'Live personal watchlist & market news',
    ],
    ctaLabel: 'Explore Markets',
    ctaTo: '/markets',
  },
  {
    id: 'demat',
    badge: 'Most Popular',
    title: 'Equity & Guided Demat',
    price: '₹0',
    period: '/ delivery',
    subtitle: 'Paperless partner-assisted Demat onboarding with zero GrowSmart platform commission.',
    featured: true,
    icon: Landmark,
    features: [
      'Everything in Discovery & Tools',
      'Guided paperless partner Demat setup',
      '₹0 equity delivery brokerage via partner',
      'Dedicated Buy / Sell enquiry ticket desk',
    ],
    ctaLabel: 'Open Demat',
    ctaTo: '/register',
  },
  {
    id: 'active',
    badge: 'Flat Partner Cap',
    title: 'Intraday & F&O Desk',
    price: '₹10',
    period: '/ order max',
    subtitle: 'Flat capped partner brokerage across intraday and derivatives with transparent risk tools.',
    featured: false,
    icon: Zap,
    features: [
      'Flat ₹10 cap per executed partner order',
      'Zero hidden percentage markup from GrowSmart',
      'Pre-trade position & risk-reward planner',
      'Priority partner relationship assistance',
    ],
    ctaLabel: 'Request Callback',
    ctaTo: '/contact',
  },
];

export const PricingSection = () => {
  return (
    <section
      id="pricing"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8 relative z-20 scroll-mt-20"
    >
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-finblue-600">
            <Sparkles className="w-3.5 h-3.5" />
            Transparent Pricing
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-navy-950 tracking-tight">
            Clear, Zero-Markup Investor &amp; Demat Pricing
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Use GrowSmart market research and calculators free forever. Partner Demat and brokerage plans carry clear flat-fee structures with no hidden platform spreads.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/90 border border-slate-200 text-[11px] font-semibold text-slate-600 shadow-2xs self-start sm:self-auto">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
          Zero GrowSmart Commission
        </span>
      </div>

      {/* 3-Card Tier Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        {pricingTiers.map((tier) => {
          const Icon = tier.icon;
          const isFeatured = tier.featured;

          return (
            <div
              key={tier.id}
              className={`rounded-3xl p-6 sm:p-7 flex flex-col justify-between transition-all duration-300 ${
                isFeatured
                  ? 'bg-gradient-to-br from-navy-950 via-navy-900 to-[#183166] text-white border border-finblue-500/40 shadow-2xl relative overflow-hidden lg:-translate-y-1'
                  : 'bg-white/95 backdrop-blur-xl text-slate-900 border border-slate-200/90 shadow-lg hover:shadow-xl hover:-translate-y-0.5'
              }`}
            >
              {isFeatured && (
                <div
                  aria-hidden="true"
                  className="absolute -top-16 -right-16 w-48 h-48 rounded-full bg-finblue-500/20 blur-2xl pointer-events-none"
                />
              )}

              <div className="space-y-5 relative z-10">
                {/* Top Badge & Icon */}
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center border ${
                      isFeatured
                        ? 'bg-white/10 border-white/15 text-blue-300'
                        : 'bg-blue-50 border-blue-100 text-finblue-600'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>

                  <span
                    className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                      isFeatured
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30'
                        : 'bg-slate-100 text-slate-600 border-slate-200'
                    }`}
                  >
                    {tier.badge}
                  </span>
                </div>

                {/* Title & Subtitle */}
                <div className="space-y-1.5">
                  <h3 className={`text-lg font-extrabold tracking-tight ${isFeatured ? 'text-white' : 'text-navy-950'}`}>
                    {tier.title}
                  </h3>
                  <p className={`text-xs leading-relaxed ${isFeatured ? 'text-slate-300' : 'text-slate-600'}`}>
                    {tier.subtitle}
                  </p>
                </div>

                {/* Price Block */}
                <div className={`py-4 border-y ${isFeatured ? 'border-white/10' : 'border-slate-100'}`}>
                  <div className="flex items-baseline gap-1.5">
                    <span
                      className={`text-3xl sm:text-4xl font-extrabold tabular-nums tracking-tight ${
                        isFeatured ? 'text-white' : 'text-navy-950'
                      }`}
                    >
                      {tier.price}
                    </span>
                    <span className={`text-xs font-semibold ${isFeatured ? 'text-blue-200' : 'text-slate-500'}`}>
                      {tier.period}
                    </span>
                  </div>
                </div>

                {/* Features List */}
                <ul className="space-y-2.5 text-xs">
                  {tier.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                          isFeatured ? 'text-emerald-400' : 'text-emerald-600'
                        }`}
                      />
                      <span className={isFeatured ? 'text-slate-200' : 'text-slate-700'}>
                        {feat}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Action CTA */}
              <div className="pt-6 relative z-10">
                <Link
                  to={tier.ctaTo}
                  className={`w-full py-3 px-4 rounded-2xl text-xs font-bold inline-flex items-center justify-center gap-2 transition-all group ${
                    isFeatured
                      ? 'bg-finblue-600 hover:bg-finblue-500 text-white shadow-lg shadow-finblue-600/30'
                      : 'bg-navy-950 hover:bg-finblue-600 text-white shadow-sm'
                  }`}
                >
                  <span>{tier.ctaLabel}</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
