import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../../services/api';
import { useEnquiryModal } from '../../context/EnquiryModalContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useLiveStockStream } from '../../hooks/useLiveStockStream';
import { TradingChart } from '../../components/common/TradingChart';
import { ChangeBadge, CategoryBadge } from '../../components/common/Badge';
import {
  TrendingUp,
  TrendingDown,
  Star,
  ArrowLeft,
  ShieldCheck,
  Building2,
  Clock,
  ChevronRight,
  RefreshCw,
} from 'lucide-react';

const POLL_INTERVAL_MS = 15000;

const formatPrice = (value) =>
  Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const RangeSliderCard = ({ title, lowLabel, highLabel, low, high, current, accentColor = 'bg-finblue-600' }) => {
  const min = Number(low) || 0;
  const max = Number(high) || 0;
  const curr = Number(current) || 0;
  const span = max - min;
  const pct = span > 0 ? Math.min(100, Math.max(0, ((curr - min) / span) * 100)) : 50;

  return (
    <div className="p-4 rounded-2xl bg-slate-50/90 border border-slate-200/70 space-y-2.5">
      <div className="flex justify-between items-center text-xs tabular-nums">
        <span className="text-slate-500 font-medium">
          {lowLabel}: <strong className="text-navy-950">₹{formatPrice(min)}</strong>
        </span>
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">{title}</span>
        <span className="text-slate-500 font-medium">
          {highLabel}: <strong className="text-navy-950">₹{formatPrice(max)}</strong>
        </span>
      </div>
      <div className="relative h-2 rounded-full bg-slate-200/90">
        <div
          className={`h-full rounded-full ${accentColor} opacity-80 transition-all duration-300`}
          style={{ width: `${pct}%` }}
        />
        <span
          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-navy-950 border-2 border-white shadow-sm transition-all duration-300"
          style={{ left: `${pct}%` }}
        />
      </div>
    </div>
  );
};

export const StockDetailPage = () => {
  const { id } = useParams();
  const [stock, setStock] = useState(null);
  const [historicalData, setHistoricalData] = useState([]);
  const [timeframe, setTimeframe] = useState('3M');
  const [loading, setLoading] = useState(true);
  const [loadingRange, setLoadingRange] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [feedMeta, setFeedMeta] = useState({ mode: 'DEMO', provider: 'DEMO', lastUpdated: null });
  const [isSaved, setIsSaved] = useState(false);

  const { openEnquiry } = useEnquiryModal();
  const { user } = useAuth();
  const { addToast } = useToast();

  useEffect(() => {
    const checkWatchlistStatus = async () => {
      if (!user || !stock?.id) {
        setIsSaved(false);
        return;
      }
      try {
        const res = await api.get('/watchlist');
        if (res.success && Array.isArray(res.data?.items)) {
          setIsSaved(res.data.items.some((item) => item.id === stock.id));
        }
      } catch {
        // Ignore silent watchlist status prefetch error
      }
    };
    checkWatchlistStatus();
  }, [user, stock?.id]);

  const fetchStockDetails = useCallback(
    async ({ silent = false, rangeSwitch = false, forceRefresh = false, targetRange = timeframe } = {}) => {
      try {
        if (!silent && !rangeSwitch) setLoading(true);
        else if (rangeSwitch) setLoadingRange(true);
        else setIsRefreshing(true);

        const params = new URLSearchParams();
        params.append('range', targetRange);
        if (forceRefresh) params.append('refresh', 'true');

        const res = await api.get(`/stocks/${id}?${params.toString()}`);
        if (res.success && res.data?.stock) {
          setStock(res.data.stock);
          setHistoricalData(res.data.historicalData || []);
          if (res.data.feedMeta) {
            setFeedMeta(res.data.feedMeta);
          }
        }
      } catch (err) {
        if (!silent) {
          addToast(err.message || 'Error loading security information', 'error');
        }
      } finally {
        setLoading(false);
        setLoadingRange(false);
        setIsRefreshing(false);
      }
    },
    [id, timeframe, addToast]
  );

  useEffect(() => {
    fetchStockDetails({ silent: false, targetRange: timeframe });
  }, [id]);

  useEffect(() => {
    if (!autoRefresh) return undefined;
    const timer = setInterval(() => {
      if (!document.hidden) {
        fetchStockDetails({ silent: true, targetRange: timeframe });
      }
    }, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [autoRefresh, timeframe, fetchStockDetails]);

  // Real-time Yahoo Finance SSE stream for the active stock
  const handleDetailTick = useCallback((tick) => {
    const sym = String(tick.symbol || '').trim().toUpperCase();
    const nextPrice = Number(tick.price);
    if (!sym || !Number.isFinite(nextPrice) || nextPrice <= 0) return;

    setStock((prev) => {
      if (!prev || String(prev.symbol || '').trim().toUpperCase() !== sym) return prev;
      const prevClose = Number(prev.previous_close || prev.current_price || nextPrice);
      const dayChange =
        tick.change !== null && tick.change !== undefined
          ? Number(tick.change)
          : Number((nextPrice - prevClose).toFixed(2));
      const dayChangePct =
        tick.changePercent !== null && tick.changePercent !== undefined
          ? Number(tick.changePercent)
          : prevClose > 0
          ? Number(((dayChange / prevClose) * 100).toFixed(2))
          : Number(prev.day_change_percent || 0);

      return {
        ...prev,
        current_price: Number(nextPrice.toFixed(2)),
        day_change: dayChange,
        day_change_percent: dayChangePct,
        day_high: tick.dayHigh ?? prev.day_high,
        day_low: tick.dayLow ?? prev.day_low,
        volume: tick.volume ?? prev.volume,
        data_source: 'LIVE',
      };
    });
  }, []);

  useLiveStockStream(stock?.symbol ? [stock.symbol] : [], handleDetailTick, autoRefresh && Boolean(stock?.symbol));

  const handleTimeframeChange = (nextTf) => {
    if (nextTf === timeframe) return;
    setTimeframe(nextTf);
    fetchStockDetails({ silent: true, rangeSwitch: true, targetRange: nextTf });
  };

  const handleWatchlistToggle = async () => {
    if (!user) {
      addToast('Please log in to save this security to your personal watchlist.', 'warning');
      return;
    }
    if (!stock?.id) return;

    try {
      if (isSaved) {
        await api.delete(`/watchlist/${stock.id}`);
        setIsSaved(false);
        addToast(`${stock.symbol} removed from watchlist`, 'info');
      } else {
        const res = await api.post('/watchlist', { stock_id: stock.id });
        setIsSaved(true);
        addToast(res.message || `${stock.symbol} added to watchlist!`, 'success');
      }
    } catch (err) {
      addToast(err.message || 'Could not update watchlist', 'error');
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6 animate-pulse">
        <div className="h-4 bg-slate-200 rounded w-40" />
        <div className="h-44 bg-white rounded-3xl border border-slate-200" />
        <div className="h-[440px] bg-white rounded-3xl border border-slate-200" />
      </div>
    );
  }

  if (!stock) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h2 className="text-2xl font-bold text-navy-950">Security Not Found</h2>
        <p className="text-sm text-slate-500">The requested stock symbol does not exist in our directory.</p>
        <Link
          to="/dashboard/markets"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-finblue-600 hover:underline"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Market Screener
        </Link>
      </div>
    );
  }

  const isLiveFeed = feedMeta.mode === 'LIVE' || stock.data_source === 'LIVE';

  return (
    <div className="max-w-7xl mx-auto px-0 sm:px-6 lg:px-8 py-2 sm:py-6 space-y-4 sm:space-y-6">
      {/* Top Breadcrumb + Feed Sync Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
          <Link to="/dashboard" className="hover:text-navy-950 transition-colors">
            Dashboard
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
          <Link to="/dashboard/markets" className="hover:text-navy-950 transition-colors">
            Markets
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
          <span className="text-navy-950 font-bold truncate">{stock.symbol}</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10.5px] font-semibold whitespace-nowrap ${
              isLiveFeed
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-amber-50 border-amber-200 text-amber-800'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isLiveFeed ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
              }`}
            />
            {isLiveFeed
              ? feedMeta.provider === 'YAHOO'
                ? 'NSE • LIVE'
                : `NSE • LIVE (${feedMeta.provider})`
              : 'Demo Feed'}
          </span>

          <button
            type="button"
            onClick={() => setAutoRefresh((prev) => !prev)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border text-[10.5px] font-semibold whitespace-nowrap transition-colors ${
              autoRefresh
                ? 'bg-emerald-50/70 border-emerald-200 text-emerald-700'
                : 'bg-white border-slate-200 text-slate-500'
            }`}
            title="Toggle automatic 15-second live price refresh"
          >
            <span className={`w-1.5 h-1.5 rounded-full ${autoRefresh ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`} />
            <span>Auto 15s</span>
          </button>

          <button
            type="button"
            onClick={() => fetchStockDetails({ silent: true, forceRefresh: true, targetRange: timeframe })}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white border border-slate-200 hover:border-finblue-300 text-navy-950 text-[10.5px] font-semibold whitespace-nowrap transition-all disabled:opacity-60"
            title="Refresh price and chart now"
          >
            <RefreshCw className={`w-3 h-3 text-finblue-600 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Primary Stock Header Card */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 p-4 sm:p-7 shadow-card space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-6 pb-5 border-b border-slate-100">
          {/* Identity */}
          <div className="space-y-2">
            <div className="flex items-start sm:items-center gap-3">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-gradient-to-br from-[#070E1D] to-[#172C5C] text-white flex items-center justify-center font-bold text-xs sm:text-sm tracking-wider shadow-sm shrink-0">
                {stock.symbol.slice(0, 2)}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <h1 className="text-lg sm:text-3xl font-extrabold text-navy-950 tracking-tight leading-tight">
                    {stock.name}
                  </h1>
                  <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 font-mono font-bold text-[11px]">
                    {stock.exchange}: {stock.symbol}
                  </span>
                  <CategoryBadge category={stock.category} />
                </div>
                <p className="text-[11px] sm:text-xs text-slate-500 flex flex-wrap items-center gap-1.5 sm:gap-2 mt-1">
                  <span className="inline-flex items-center gap-1">
                    <Building2 className="w-3 h-3 text-slate-400" />
                    <strong className="text-slate-700">{stock.sector}</strong>
                  </span>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Clock className="w-3 h-3 text-slate-400" />
                    {new Date(feedMeta.lastUpdated || stock.last_updated_at || Date.now()).toLocaleTimeString('en-IN', {
                      hour12: true,
                    })}
                  </span>
                </p>
              </div>
            </div>
          </div>

          {/* Live Price & Broker Enquiry CTAs */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
            <div className="flex items-center justify-between sm:block text-left sm:text-right tabular-nums">
              <p className="text-2xl sm:text-3xl font-extrabold text-navy-950">
                ₹{formatPrice(stock.current_price)}
              </p>
              <div className="sm:mt-1">
                <ChangeBadge change={stock.day_change} changePercent={stock.day_change_percent} size="lg" />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => openEnquiry(stock, 'BUY')}
                className="flex-1 sm:flex-none justify-center px-4 sm:px-5 py-2.5 rounded-xl sm:rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm shadow-sm transition-all flex items-center gap-1.5 whitespace-nowrap"
              >
                <TrendingUp className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span>Buy</span>
              </button>
              <button
                type="button"
                onClick={() => openEnquiry(stock, 'SELL')}
                className="flex-1 sm:flex-none justify-center px-4 sm:px-5 py-2.5 rounded-xl sm:rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs sm:text-sm shadow-sm transition-all flex items-center gap-1.5 whitespace-nowrap"
              >
                <TrendingDown className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span>Sell</span>
              </button>
              <button
                type="button"
                onClick={handleWatchlistToggle}
                className={`p-2.5 rounded-xl sm:rounded-2xl border transition-colors shrink-0 ${
                  isSaved
                    ? 'bg-amber-50 border-amber-200 text-amber-500'
                    : 'bg-white border-slate-200 text-slate-400 hover:text-amber-500 hover:bg-amber-50'
                }`}
                title={isSaved ? 'Remove from Watchlist' : 'Add to Watchlist'}
              >
                <Star className={`w-5 h-5 ${isSaved ? 'fill-amber-400 text-amber-500' : ''}`} />
              </button>
            </div>
          </div>
        </div>

        {/* Day's Range & 52-Week Range Meters */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <RangeSliderCard
            title="Day's Range"
            lowLabel="Day Low"
            highLabel="Day High"
            low={stock.day_low}
            high={stock.day_high}
            current={stock.current_price}
            accentColor="bg-finblue-600"
          />
          <RangeSliderCard
            title="52-Week Range"
            lowLabel="52W Low"
            highLabel="52W High"
            low={stock.year_low}
            high={stock.year_high}
            current={stock.current_price}
            accentColor="bg-emerald-500"
          />
        </div>
      </div>

      {/* Interactive Price & Volume Chart */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm sm:text-lg font-extrabold text-navy-950 tracking-tight">
            Technical Price Action &amp; Volume
          </h2>
          <Link
            to="/dashboard/markets"
            className="text-xs font-semibold text-finblue-600 hover:text-finblue-700 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>All Stocks</span>
          </Link>
        </div>

        <TradingChart
          data={historicalData}
          stockSymbol={stock.symbol}
          timeframe={timeframe}
          onTimeframeChange={handleTimeframeChange}
          loadingRange={loadingRange}
        />
      </section>

      {/* Fundamentals & Partner Broker Desk */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/90 p-6 shadow-card space-y-4">
          <h3 className="font-bold text-navy-950 text-base">Key Financial Statistics</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 tabular-nums">
            <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-50 border border-slate-100">
              <p className="text-xs text-slate-400 font-medium">Market Cap</p>
              <p className="text-sm font-bold text-navy-950 mt-1">
                {/^\d/.test(String(stock.market_cap || '')) ? `₹${stock.market_cap}` : (stock.market_cap || 'N/A')}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
              <p className="text-xs text-slate-400 font-medium">P/E Ratio (TTM)</p>
              <p className="text-sm font-bold text-navy-950 mt-1">
                {stock.pe_ratio ? `${Number(stock.pe_ratio).toFixed(1)}x` : 'N/A'}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
              <p className="text-xs text-slate-400 font-medium">Dividend Yield</p>
              <p className="text-sm font-bold text-navy-950 mt-1">{stock.dividend_yield}%</p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
              <p className="text-xs text-slate-400 font-medium">Previous Close</p>
              <p className="text-sm font-bold text-navy-950 mt-1">₹{formatPrice(stock.previous_close)}</p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
              <p className="text-xs text-slate-400 font-medium">Traded Volume</p>
              <p className="text-sm font-bold text-navy-950 mt-1">
                {Number(stock.volume || 0).toLocaleString('en-IN')}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
              <p className="text-xs text-slate-400 font-medium">Exchange Segment</p>
              <p className="text-sm font-bold text-navy-950 mt-1">{stock.exchange} Equities</p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-card space-y-2.5">
            <h3 className="font-bold text-navy-950 text-base">Company Overview</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {stock.description || 'Enterprise profile information curated for analytical review.'}
            </p>
          </div>

          <div className="bg-gradient-to-br from-[#070E1D] via-[#0B1528] to-[#172C5C] text-white rounded-3xl p-6 shadow-elevated space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-400 uppercase tracking-widest">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Direct Broker Facilitation</span>
            </div>
            <h4 className="text-lg font-bold text-white">Interested in {stock.name}?</h4>
            <p className="text-xs text-slate-300 leading-relaxed">
              Submit an enquiry to connect with our registered partner brokerage desk. Zero platform execution fees and guided callback assistance.
            </p>
            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => openEnquiry(stock, 'BUY')}
                className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-white transition-colors text-center"
              >
                Submit Buy Enquiry
              </button>
              <button
                type="button"
                onClick={() => openEnquiry(stock, 'SELL')}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 font-bold text-xs text-white transition-colors text-center"
              >
                Submit Sell Enquiry
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Regulatory Disclosure */}
      <div className="rounded-2xl bg-white/80 border border-slate-200/80 px-4 py-3 flex items-start gap-2.5 text-xs text-slate-500">
        <ShieldCheck className="w-4 h-4 text-finblue-600 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong className="text-slate-700">Risk & Compliance Disclosure:</strong> Market quotes and OHLC historical charts are provided for educational and research analysis. Submitting a Buy/Sell enquiry routes a callback request to an authorized partner broker — GrowSmart does not execute exchange orders directly.
        </p>
      </div>
    </div>
  );
};
