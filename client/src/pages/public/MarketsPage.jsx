import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { useEnquiryModal } from '../../context/EnquiryModalContext';
import { useToast } from '../../context/ToastContext';
import { useLiveStockStream } from '../../hooks/useLiveStockStream';
import {
  Search,
  RefreshCw,
  TrendingUp,
  TrendingDown,
  BookmarkCheck,
  BarChart2,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  ArrowUpDown,
  Star
} from 'lucide-react';

const formatINR = (val) =>
  Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

const MARKET_SEGMENTS = [
  { id: 'EQUITY', label: 'Indian Equities (NSE/BSE)' },
  { id: 'NFO_FUT', label: 'NFO Futures' },
  { id: 'NFO_OPT', label: 'NFO Options' },
  { id: 'MCX_FUT', label: 'MCX Futures' },
  { id: 'MCX_OPT', label: 'MCX Options' }
];

const CATEGORIES = ['All', 'Large Cap', 'Mid Cap', 'Small Cap'];
const SORT_OPTIONS = [
  { value: 'market_cap', label: 'Market Cap' },
  { value: 'day_change_percent', label: 'Day Change %' },
  { value: 'current_price', label: 'Price' },
  { value: 'symbol', label: 'Symbol (A-Z)' }
];

export const MarketsPage = () => {
  const { openEnquiry } = useEnquiryModal();
  const { addToast } = useToast();

  const [indices, setIndices] = useState([]);
  const [stocks, setStocks] = useState([]);
  const [derivatives, setDerivatives] = useState([]);
  const [activeSegment, setActiveSegment] = useState('EQUITY');
  const [totalStocks, setTotalStocks] = useState(0);
  const [feedMeta, setFeedMeta] = useState({ mode: 'LIVE', provider: 'YAHOO' });
  const [dataSourceNotice, setDataSourceNotice] = useState('');

  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [sort, setSort] = useState('market_cap');
  const [order, setOrder] = useState('desc');
  const [page, setPage] = useState(1);
  const limit = 25;
  const [loadingMore, setLoadingMore] = useState(false);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [watchlistIds, setWatchlistIds] = useState(new Set());

  const fetchWatchlist = useCallback(async () => {
    try {
      const res = await api.get('/watchlist');
      if (res?.success && Array.isArray(res.data?.watchlist)) {
        setWatchlistIds(new Set(res.data.watchlist.map((w) => w.id)));
      }
    } catch {
      // ignore watchlist fetch error
    }
  }, []);

  const toggleWatchlist = async (stock) => {
    const inList = watchlistIds.has(stock.id);
    try {
      if (inList) {
        await api.delete(`/watchlist/${stock.id}`);
        setWatchlistIds((prev) => {
          const next = new Set(prev);
          next.delete(stock.id);
          return next;
        });
        addToast(`${stock.symbol} removed from watchlist`, 'info');
      } else {
        await api.post('/watchlist', { stock_id: stock.id });
        setWatchlistIds((prev) => new Set(prev).add(stock.id));
        addToast(`${stock.symbol} added to watchlist`, 'success');
      }
    } catch (err) {
      addToast(err.message || 'Could not update watchlist', 'error');
    }
  };

  const fetchIndices = useCallback(async (forceRefresh = false) => {
    try {
      const res = await api.get(`/stocks/indices${forceRefresh ? '?refresh=true' : ''}`);
      if (res?.success && Array.isArray(res.data?.indices)) {
        setIndices(res.data.indices);
      }
    } catch {
      // ignore index fetch error
    }
  }, []);

  const fetchDerivatives = useCallback(async (forceRefresh = false) => {
    try {
      const res = await api.get('/stocks/derivatives', {
        params: forceRefresh ? { refresh: true } : undefined,
      });
      if (res?.success && Array.isArray(res.data?.contracts)) {
        setDerivatives(res.data.contracts);
      }
    } catch {
      // ignore derivatives fetch error
    }
  }, []);

  const fetchStocks = useCallback(
    async (forceRefresh = false, silent = false) => {
      try {
        if (forceRefresh && !silent) setRefreshing(true);
        else if (!silent && page === 1) setLoading(true);
        else if (!silent && page > 1) setLoadingMore(true);

        const params = new URLSearchParams({
          page: String(page),
          limit: String(limit),
          sort,
          order
        });
        if (category !== 'All') params.set('category', category);
        if (searchQuery.trim()) params.set('search', searchQuery.trim());
        if (forceRefresh) params.set('refresh', 'true');

        const res = await api.get(`/stocks?${params.toString()}`);
        if (res?.success && res.data) {
          const incoming = res.data.stocks || [];
          setStocks((prev) => {
            if (page === 1) return incoming;
            const seen = new Set(prev.map((s) => s.id));
            return [...prev, ...incoming.filter((s) => !seen.has(s.id))];
          });
          setTotalStocks(Number(res.data.total || 0));
          if (res.data.feedMeta) setFeedMeta(res.data.feedMeta);
          if (res.data.dataSourceNotice) setDataSourceNotice(res.data.dataSourceNotice);
        }
      } catch (err) {
        addToast(err.message || 'Unable to load market stocks.', 'error');
      } finally {
        setLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
      }
    },
    [page, limit, sort, order, category, searchQuery, addToast]
  );

  useEffect(() => {
    fetchIndices(false);
    fetchDerivatives();
    fetchWatchlist();
  }, [fetchIndices, fetchDerivatives, fetchWatchlist]);

  useEffect(() => {
    fetchStocks(false);
  }, [fetchStocks]);

  // Live auto-refresh every 15 seconds so prices update automatically with the market across all 4 segments
  useEffect(() => {
    const interval = setInterval(() => {
      fetchIndices(false);
      if (activeSegment === 'EQUITY') {
        fetchStocks(false, true);
      } else {
        fetchDerivatives(false);
      }
    }, 15000);
    return () => clearInterval(interval);
  }, [fetchIndices, fetchStocks, fetchDerivatives, activeSegment]);

  // Real-time Yahoo Finance SSE stream for Equity stocks, Benchmark Indices, NFO & MCX on MarketsPage
  const marketStreamSymbols = [
    ...indices.map((idx) => idx.key).filter(Boolean),
    ...(activeSegment === 'EQUITY'
      ? stocks.map((s) => s.symbol)
      : derivatives.map((d) => d.stream_key).filter(Boolean)),
  ];
  const handleMarketTick = useCallback((tick) => {
    const sym = String(tick.symbol || '').trim().toUpperCase();
    const nextPrice = Number(tick.price);
    if (!sym || !Number.isFinite(nextPrice) || nextPrice <= 0) return;

    setIndices((prev) =>
      prev.map((idx) => {
        if (String(idx.key || '').trim().toUpperCase() !== sym) return idx;
        const nextVal = Number(nextPrice.toFixed(2));
        const prevVal = Number(idx.value || nextVal);
        const change =
          tick.change !== null && tick.change !== undefined
            ? Number(tick.change)
            : Number(idx.change || 0);
        const changePercent =
          tick.changePercent !== null && tick.changePercent !== undefined
            ? Number(tick.changePercent)
            : Number(idx.changePercent || 0);
        return {
          ...idx,
          value: nextVal,
          change,
          changePercent,
          isPositive: change >= 0,
          source: 'LIVE',
          _prev: prevVal,
        };
      })
    );

    setStocks((prev) =>
      prev.map((item) => {
        if (String(item.symbol || '').trim().toUpperCase() !== sym) return item;
        const prevClose = Number(item.previous_close || item.current_price || nextPrice);
        const dayChange =
          tick.change !== null && tick.change !== undefined
            ? Number(tick.change)
            : Number((nextPrice - prevClose).toFixed(2));
        const dayChangePct =
          tick.changePercent !== null && tick.changePercent !== undefined
            ? Number(tick.changePercent)
            : prevClose > 0
            ? Number(((dayChange / prevClose) * 100).toFixed(2))
            : Number(item.day_change_percent || 0);

        return {
          ...item,
          current_price: Number(nextPrice.toFixed(2)),
          day_change: dayChange,
          day_change_percent: dayChangePct,
          day_high: tick.dayHigh ?? item.day_high,
          day_low: tick.dayLow ?? item.day_low,
          volume: tick.volume ?? item.volume,
          data_source: 'LIVE',
        };
      })
    );

    setDerivatives((prev) =>
      prev.map((c) => {
        if (String(c.stream_key || '').trim().toUpperCase() !== sym) return c;
        const unitScale = Number(c.unit_scale) || 1;
        const fxRate = c.is_usd_commodity ? Number(c.usdinr_rate) || 85 : 1;
        const liveSpot = nextPrice * fxRate * unitScale;
        if (!Number.isFinite(liveSpot) || liveSpot <= 0) return c;

        let nextContractPrice = Number(c.current_price);
        if (c.instrument_type === 'FUTURES') {
          const prem = Number(c.fut_premium_pct) || 0.0025;
          nextContractPrice = Number((liveSpot * (1 + prem)).toFixed(2));
        } else if (c.instrument_type === 'OPTIONS' && Number(c.strike_price) > 0) {
          const k = Number(c.strike_price);
          const step = Number(c.strike_step) || 50;
          const isMcx = c.exchange === 'MCX';
          const timeValueAtAtm = Math.max(2, liveSpot * (isMcx ? 0.012 : 0.0085));
          const distRatio = Math.abs(k - liveSpot) / Math.max(liveSpot * 0.03, step);
          const timeValue = Math.max(0.5, timeValueAtAtm * Math.exp(-distRatio * 0.85));
          const intrinsic = c.option_type === 'CE' ? Math.max(0, liveSpot - k) : Math.max(0, k - liveSpot);
          nextContractPrice = Math.max(0.5, Number((intrinsic + timeValue).toFixed(2)));
        }

        const prevClose = Number(c.previous_close) || nextContractPrice;
        const dayChange = Number((nextContractPrice - prevClose).toFixed(2));
        const dayChangePct = prevClose > 0 ? Number(((dayChange / prevClose) * 100).toFixed(2)) : 0;

        return {
          ...c,
          current_price: nextContractPrice,
          day_change: dayChange,
          day_change_percent: dayChangePct,
          underlying_spot: Number(liveSpot.toFixed(2)),
          data_source: 'LIVE',
        };
      })
    );
  }, []);

  useLiveStockStream(marketStreamSymbols, handleMarketTick, marketStreamSymbols.length > 0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setSearchQuery(searchInput);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const hasMoreStocks = stocks.length < totalStocks;

  const handleRefreshAll = () => {
    setPage(1);
    fetchIndices(true);
    fetchDerivatives(true);
    fetchStocks(true);
  };

  const filteredDerivatives = derivatives.filter((c) => {
    if (activeSegment === 'NFO_FUT' && !(c.exchange === 'NFO' && c.instrument_type === 'FUTURES')) {
      return false;
    }
    if (activeSegment === 'NFO_OPT' && !(c.exchange === 'NFO' && c.instrument_type === 'OPTIONS')) {
      return false;
    }
    if (activeSegment === 'MCX_FUT' && !(c.exchange === 'MCX' && c.instrument_type === 'FUTURES')) {
      return false;
    }
    if (activeSegment === 'MCX_OPT' && !(c.exchange === 'MCX' && c.instrument_type === 'OPTIONS')) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      return (
        String(c.symbol || '').toLowerCase().includes(q) ||
        String(c.name || '').toLowerCase().includes(q) ||
        String(c.underlying || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const openDerivativeEnquiry = (contract, type) => {
    const fallbackStockId = stocks[0]?.id || 1;
    openEnquiry(
      {
        id: fallbackStockId,
        symbol: contract.symbol,
        name: contract.name,
        exchange: contract.exchange,
        current_price: contract.current_price,
        day_change_percent: contract.day_change_percent,
        lot_size: contract.lot_size || 1
      },
      type
    );
  };

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-extrabold text-navy-950 tracking-tight">
              Indian Stock Markets
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {totalStocks > 0
              ? `${totalStocks.toLocaleString('en-IN')}+ listed NSE/BSE equities with live market quotes & charts.`
              : 'Live NSE/BSE equities directory with real-time market quotes & charts.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleRefreshAll}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200/90 hover:border-finblue-300 text-navy-950 text-xs font-semibold transition-all shadow-2xs disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-finblue-600 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? 'Refreshing...' : 'Refresh Live'}</span>
          </button>
          <Link
            to="/dashboard/watchlist"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-navy-950 hover:bg-finblue-600 text-white text-xs font-semibold transition-all shadow-2xs"
          >
            <BookmarkCheck className="w-3.5 h-3.5" />
            <span>My Watchlist</span>
          </Link>
        </div>
      </div>

      {/* Market Segment Switcher (Equities, NFO Futures, NFO Options, MCX) */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 sm:flex-wrap touch-scroll">
        {MARKET_SEGMENTS.map((seg) => (
          <button
            key={seg.id}
            type="button"
            onClick={() => setActiveSegment(seg.id)}
            className={`px-4 py-2 rounded-2xl text-xs font-extrabold border transition-all shrink-0 whitespace-nowrap ${
              activeSegment === seg.id
                ? 'bg-navy-950 text-white border-navy-950 shadow-sm'
                : 'bg-white text-slate-600 border-slate-200 hover:border-finblue-300 hover:text-navy-950'
            }`}
          >
            {seg.label}
          </button>
        ))}
      </div>

      {/* Search & Filter Controls */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-3.5 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative w-full lg:w-80 shrink-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={
              activeSegment === 'EQUITY'
                ? 'Search stocks (e.g. RELIANCE, TCS)...'
                : activeSegment === 'NFO_FUT'
                ? 'Search NFO Futures...'
                : activeSegment === 'NFO_OPT'
                ? 'Search NFO Options...'
                : activeSegment === 'MCX_FUT'
                ? 'Search MCX Futures (GOLD, SILVER, CRUDE)...'
                : 'Search MCX Options (GOLDM, CRUDE, SILVER)...'
            }
            className="w-full pl-9 pr-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-navy-950 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-finblue-500"
          />
        </div>

        {activeSegment !== 'EQUITY' && (
          <span className="text-xs font-semibold text-slate-500">
            Showing <strong className="text-navy-950">{filteredDerivatives.length}</strong>{' '}
            {MARKET_SEGMENTS.find((s) => s.id === activeSegment)?.label} contracts
          </span>
        )}

        {activeSegment === 'EQUITY' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setCategory(cat);
                    setPage(1);
                  }}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-colors ${
                    category === cat ? 'bg-white text-navy-950 shadow-2xs' : 'text-slate-500 hover:text-navy-950'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setPage(1);
                }}
                className="bg-transparent font-bold text-navy-950 focus:outline-none"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
                className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-extrabold text-slate-600 uppercase"
              >
                {order}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Market Directory Table */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs overflow-hidden">
        {activeSegment !== 'EQUITY' ? (
          filteredDerivatives.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              No contracts matched your search in this segment.
            </div>
          ) : (
            <>
            {/* Mobile Derivative Cards */}
            <div className="md:hidden divide-y divide-slate-100">
              {filteredDerivatives.map((c) => {
                const pos = Number(c.day_change_percent || 0) >= 0;
                return (
                  <div key={`m-${c.code}`} className="p-3.5 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-navy-950 truncate">{c.symbol}</p>
                        <p className="text-[10.5px] text-slate-500">
                          {c.exchange} • {c.instrument_type} · Lot {c.lot_size || 1}
                        </p>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <p className="text-xs font-extrabold text-navy-950">₹{formatINR(c.current_price)}</p>
                        <span
                          className={`inline-block text-[10px] font-bold px-1.5 py-0.5 rounded ${
                            pos ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {pos ? '+' : ''}
                          {Number(c.day_change_percent || 0).toFixed(2)}%
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[10.5px] text-slate-500">
                      <span>Exp: {c.expiry_date || '—'} · OI: {c.open_interest || '—'}</span>
                      <div className="inline-flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => openDerivativeEnquiry(c, 'BUY')}
                          className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold"
                        >
                          Buy
                        </button>
                        <button
                          type="button"
                          onClick={() => openDerivativeEnquiry(c, 'SELL')}
                          className="px-3 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold"
                        >
                          Sell
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/90 border-b border-slate-200/80 text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Contract</th>
                    <th className="py-3 px-3 hidden sm:table-cell">Expiry &amp; Lot</th>
                    <th className="py-3 px-3 text-right">LTP</th>
                    <th className="py-3 px-3 text-right">Day Change</th>
                    <th className="py-3 px-3 text-right hidden md:table-cell">Open Interest</th>
                    <th className="py-3 px-4 text-right">Trade Request</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredDerivatives.map((c) => {
                    const pos = Number(c.day_change_percent || 0) >= 0;
                    return (
                      <tr key={c.code} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4">
                          <p className="font-bold text-navy-950">{c.symbol}</p>
                          <p className="text-[11px] text-slate-500">
                            {c.exchange} • {c.instrument_type} · {c.sector}
                          </p>
                        </td>
                        <td className="py-3 px-3 hidden sm:table-cell text-slate-600">
                          <span className="font-semibold">{c.expiry_date || '—'}</span>
                          <span className="block text-[10.5px] text-slate-400">Lot Size: {c.lot_size || 1}</span>
                        </td>
                        <td className="py-3 px-3 text-right font-extrabold text-navy-950 tabular-nums">
                          ₹{formatINR(c.current_price)}
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums">
                          <span
                            className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md font-bold text-[11px] ${
                              pos ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {pos ? '+' : ''}
                            {Number(c.day_change_percent || 0).toFixed(2)}%
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right text-slate-600 font-medium hidden md:table-cell tabular-nums">
                          {c.open_interest || '—'}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openDerivativeEnquiry(c, 'BUY')}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition-colors"
                            >
                              Buy
                            </button>
                            <button
                              type="button"
                              onClick={() => openDerivativeEnquiry(c, 'SELL')}
                              className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold transition-colors"
                            >
                              Sell
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            </>
          )
        ) : loading ? (
          <div className="p-10 text-center text-xs text-slate-500">
            Loading live market quotes...
          </div>
        ) : stocks.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            No stocks matched your search or filter.
          </div>
        ) : (
          <>
            {/* Mobile Stock Cards */}
            <div className="md:hidden divide-y divide-slate-100">
              {stocks.map((stock) => {
                const pos = Number(stock.day_change_percent || 0) >= 0;
                return (
                  <div key={`m-stk-${stock.id}`} className="p-3.5 space-y-2.5">
                    <div className="flex items-start justify-between gap-2.5">
                      <Link
                        to={`/dashboard/stocks/${stock.id}`}
                        className="flex items-center gap-2.5 min-w-0 flex-1"
                      >
                        <div className="w-8 h-8 rounded-lg bg-navy-950 text-white flex items-center justify-center font-extrabold text-[10px] shrink-0">
                          {String(stock.symbol || '').slice(0, 3)}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-navy-950 truncate">{stock.symbol}</p>
                          <p className="text-[10.5px] text-slate-500 truncate">{stock.name}</p>
                        </div>
                      </Link>
                      <div className="text-right shrink-0 tabular-nums">
                        <p className="text-xs font-extrabold text-navy-950">₹{formatINR(stock.current_price)}</p>
                        <span
                          className={`inline-block text-[10px] font-bold px-1.5 py-0.5 rounded ${
                            pos ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {pos ? '+' : ''}
                          {Number(stock.day_change_percent || 0).toFixed(2)}%
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-semibold">
                        {stock.category || stock.sector || 'Equity'}
                      </span>
                      <div className="inline-flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleWatchlist(stock)}
                          className={`p-1.5 rounded-lg border ${
                            watchlistIds.has(stock.id)
                              ? 'bg-amber-50 border-amber-200 text-amber-500'
                              : 'bg-white border-slate-200 text-slate-400'
                          }`}
                          aria-label="Toggle watchlist"
                        >
                          <Star className={`w-3.5 h-3.5 ${watchlistIds.has(stock.id) ? 'fill-amber-400' : ''}`} />
                        </button>
                        <Link
                          to={`/dashboard/stocks/${stock.id}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 text-navy-950 text-[11px] font-bold"
                        >
                          <BarChart2 className="w-3 h-3 text-finblue-600" />
                          Chart
                        </Link>
                        <button
                          type="button"
                          onClick={() => openEnquiry(stock, 'BUY')}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold"
                        >
                          Buy
                        </button>
                        <button
                          type="button"
                          onClick={() => openEnquiry(stock, 'SELL')}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-[11px] font-bold"
                        >
                          Sell
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/90 border-b border-slate-200/80 text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Company / Symbol</th>
                    <th className="py-3 px-3 hidden sm:table-cell">Category</th>
                    <th className="py-3 px-3 text-right">Live Price</th>
                    <th className="py-3 px-3 text-right">Day Change</th>
                    <th className="py-3 px-3 text-right hidden md:table-cell">Market Cap</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {stocks.map((stock) => {
                    const pos = Number(stock.day_change_percent || 0) >= 0;
                    return (
                      <tr key={stock.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4">
                          <Link
                            to={`/dashboard/stocks/${stock.id}`}
                            className="flex items-center gap-3 group min-w-0"
                          >
                            <div className="w-8 h-8 rounded-lg bg-navy-950 text-white flex items-center justify-center font-extrabold text-[10px] shrink-0">
                              {String(stock.symbol || '').slice(0, 3)}
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-navy-950 group-hover:text-finblue-600 transition-colors truncate">
                                {stock.symbol}
                              </p>
                              <p className="text-[11px] text-slate-500 truncate max-w-[220px]">
                                {stock.name}
                              </p>
                            </div>
                          </Link>
                        </td>
                        <td className="py-3 px-3 hidden sm:table-cell">
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10.5px] font-semibold">
                            {stock.category || stock.sector || 'Equity'}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-extrabold text-navy-950 tabular-nums">
                          ₹{formatINR(stock.current_price)}
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums">
                          <span
                            className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md font-bold text-[11px] ${
                              pos ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {pos ? '+' : ''}
                            {Number(stock.day_change_percent || 0).toFixed(2)}%
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right text-slate-600 font-medium hidden md:table-cell tabular-nums">
                          {stock.market_cap || '—'}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => toggleWatchlist(stock)}
                              className={`p-1.5 rounded-lg border transition-colors ${
                                watchlistIds.has(stock.id)
                                  ? 'bg-amber-50 border-amber-200 text-amber-500'
                                  : 'bg-white border-slate-200 text-slate-400 hover:text-amber-500'
                              }`}
                              title={watchlistIds.has(stock.id) ? 'Remove from Watchlist' : 'Add to Watchlist'}
                            >
                              <Star className={`w-3.5 h-3.5 ${watchlistIds.has(stock.id) ? 'fill-amber-400' : ''}`} />
                            </button>
                            <Link
                              to={`/dashboard/stocks/${stock.id}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-navy-950 text-[11px] font-bold transition-colors"
                              title="View Live Chart"
                            >
                              <BarChart2 className="w-3.5 h-3.5 text-finblue-600" />
                              <span className="hidden sm:inline">Chart</span>
                            </Link>
                            <button
                              type="button"
                              onClick={() => openEnquiry(stock, 'BUY')}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition-colors"
                            >
                              Buy
                            </button>
                            <button
                              type="button"
                              onClick={() => openEnquiry(stock, 'SELL')}
                              className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold transition-colors"
                            >
                              Sell
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Load +25 More Footer */}
            <div className="px-4 py-3.5 border-t border-slate-100 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                Showing <strong className="text-navy-950">{stocks.length}</strong> of{' '}
                <strong className="text-navy-950">{totalStocks.toLocaleString('en-IN')}</strong> live NSE/BSE equities
              </span>

              {hasMoreStocks && (
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-navy-950 hover:bg-finblue-600 text-white font-bold text-xs shadow-xs transition-colors disabled:opacity-50 self-end sm:self-auto"
                >
                  {loadingMore ? 'Loading +25...' : 'Show +25 More'}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
