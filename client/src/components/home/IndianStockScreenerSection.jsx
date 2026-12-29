import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { TradingViewEmbed } from '../common/TradingViewEmbed';

const SCREENER_CONFIG = {
  width: '100%',
  height: 550,
  defaultColumn: 'overview',
  defaultScreen: 'most_capitalized',
  market: 'india',
  showToolbar: true,
  colorTheme: 'light',
  locale: 'en',
  isTransparent: false,
};

/**
 * Live Indian Stock Screener section powered by TradingView's official
 * Stock Screener embed widget, placed at the bottom of the Home page.
 */
export const IndianStockScreenerSection = () => {
  return (
    <section id="indian-stock-screener" className="py-12 sm:py-16 bg-slate-50/70 border-t border-slate-200/60">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-navy-950 tracking-tight">
              Indian Stock Screener
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Live NSE/BSE market screener with real-time price, technical rating, volume &amp; valuation metrics.
            </p>
          </div>
          <Link
            to="/markets"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-700 hover:text-emerald-800 transition-colors"
          >
            Open GrowSmart Markets
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-lg shadow-slate-900/5 p-3 sm:p-5 overflow-hidden">
          <TradingViewEmbed
            scriptSrc="https://s3.tradingview.com/external-embedding/embed-widget-screener.js"
            config={SCREENER_CONFIG}
            minHeight={550}
          />
        </div>
      </div>
    </section>
  );
};
