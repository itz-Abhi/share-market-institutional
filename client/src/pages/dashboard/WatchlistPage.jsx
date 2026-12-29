import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { useEnquiryModal } from '../../context/EnquiryModalContext';
import { useToast } from '../../context/ToastContext';
import { useLiveStockStream } from '../../hooks/useLiveStockStream';
import { ChangeBadge, CategoryBadge } from '../../components/common/Badge';
import { TableRowSkeleton } from '../../components/common/LoadingSkeleton';
import { Star, Trash2, TrendingUp, TrendingDown, ArrowRight, Search, PlusCircle } from 'lucide-react';

export const WatchlistPage = () => {
  const [watchlist, setWatchlist] = useState([]);
  const [loading, setLoading] = useState(true);
  const [mobileSearch, setMobileSearch] = useState('');
  const [mobileFilter, setMobileFilter] = useState('ALL');
  const { openEnquiry } = useEnquiryModal();
  const { addToast } = useToast();

  useEffect(() => {
    fetchWatchlist();
  }, []);

  const handleWatchlistTick = useCallback((tick) => {
    const sym = String(tick.symbol || '').trim().toUpperCase();
    const nextPrice = Number(tick.price);
    if (!sym || !Number.isFinite(nextPrice) || nextPrice <= 0) return;

    setWatchlist((prev) =>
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
  }, []);

  useLiveStockStream(
    watchlist.map((s) => s.symbol),
    handleWatchlistTick,
    watchlist.length > 0
  );

  const fetchWatchlist = async () => {
    try {
      setLoading(true);
      const res = await api.get('/watchlist');
      if (res.success && res.data?.items) {
        setWatchlist(res.data.items);
      }
    } catch (err) {
      addToast(err.message || 'Error loading watchlist', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleRemove = async (stockId, stockSymbol) => {
    try {
      await api.delete(`/watchlist/${stockId}`);
      setWatchlist((prev) => prev.filter((item) => item.id !== stockId));
      addToast(`${stockSymbol} removed from your watchlist`, 'info');
    } catch (err) {
      addToast(err.message || 'Failed to remove stock', 'error');
    }
  };

  const gainerCount = watchlist.filter((s) => Number(s.day_change_percent || 0) >= 0).length;
  const loserCount = watchlist.length - gainerCount;

  const filteredMobileWatchlist = watchlist.filter((s) => {
    const pct = Number(s.day_change_percent || 0);
    if (mobileFilter === 'GAINERS' && pct < 0) return false;
    if (mobileFilter === 'LOSERS' && pct >= 0) return false;
    const q = mobileSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      String(s.symbol || '').toLowerCase().includes(q) ||
      String(s.name || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4 md:space-y-6 max-w-7xl mx-auto">
      {/* Mobile App Watchlist Header (< md) */}
      <div className="md:hidden space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-extrabold text-navy-950 tracking-tight">Watchlist</h1>
              <span className="px-2 py-0.5 rounded-full bg-slate-200/80 text-[10.5px] font-extrabold text-navy-950 tabular-nums">
                {watchlist.length}
              </span>
            </div>
            <p className="text-[11px] font-semibold text-slate-500 mt-0.5 tabular-nums">
              <span className="text-emerald-600">{gainerCount} Gainers</span>
              <span className="mx-1.5 text-slate-300">•</span>
              <span className="text-rose-600">{loserCount} Losers</span>
            </p>
          </div>
          <Link
            to="/dashboard/markets"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-navy-950 text-white font-bold text-xs shadow-sm active:scale-95 transition-transform"
          >
            <PlusCircle className="w-3.5 h-3.5" /> Add Stock
          </Link>
        </div>

        {watchlist.length > 0 && (
          <div className="space-y-2">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={mobileSearch}
                onChange={(e) => setMobileSearch(e.target.value)}
                placeholder="Search symbol or company..."
                className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-white border border-slate-200/90 text-xs font-medium text-navy-950 focus:border-finblue-500 focus:outline-none shadow-2xs"
              />
            </div>

            <div className="flex items-center gap-1.5">
              {[
                { id: 'ALL', label: `All (${watchlist.length})` },
                { id: 'GAINERS', label: `Gainers (${gainerCount})` },
                { id: 'LOSERS', label: `Losers (${loserCount})` }
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setMobileFilter(f.id)}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold transition-colors ${
                    mobileFilter === f.id
                      ? 'bg-navy-950 text-white'
                      : 'bg-white border border-slate-200 text-slate-600'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Desktop Header (>= md unchanged) */}
      <div className="hidden md:flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-950 flex items-center gap-2">
            <Star className="w-6 h-6 text-amber-500 fill-amber-500" />
            My Personal Watchlist
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Persisted in database. Fast access to monitor price fluctuations and dispatch partner broker enquiries.
          </p>
        </div>
        <Link
          to="/dashboard/markets"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-finblue-600 text-white font-bold text-xs shadow-md hover:bg-finblue-700 transition-colors"
        >
          <PlusCircle className="w-4 h-4" /> Add More Stocks
        </Link>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <table className="w-full">
            <tbody>
              {Array.from({ length: 4 }).map((_, i) => (
                <TableRowSkeleton key={i} columns={6} />
              ))}
            </tbody>
          </table>
        </div>
      ) : watchlist.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-4">
          <div className="w-16 h-16 bg-amber-50 rounded-full flex items-center justify-center mx-auto text-amber-500">
            <Star className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-navy-950">Your Watchlist is Empty</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Browse our securities database to monitor price action and track opportunities.
          </p>
          <Link
            to="/dashboard/markets"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-finblue-600 text-white font-bold text-xs shadow-md hover:bg-finblue-700 transition-colors"
          >
            Explore Market Screener
          </Link>
        </div>
      ) : (
        <div className="md:bg-white md:rounded-2xl md:border md:border-slate-200/90 md:shadow-sm overflow-hidden">
          {/* Responsive Mobile Watchlist Cards (< md) */}
          <div className="md:hidden space-y-2.5">
            {filteredMobileWatchlist.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-xs text-slate-500">
                No stocks match your search/filter.
              </div>
            ) : (
              filteredMobileWatchlist.map((stock) => {
                const up = Number(stock.day_change_percent || 0) >= 0;
                return (
                  <div
                    key={`wl-m-${stock.id}`}
                    className="bg-white rounded-2xl border border-slate-200/90 p-3.5 shadow-2xs space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2.5">
                      <Link to={`/dashboard/stocks/${stock.id}`} className="flex items-center gap-2.5 min-w-0 flex-1">
                        <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200/70 flex items-center justify-center font-extrabold text-[11px] text-navy-950 shrink-0">
                          {String(stock.symbol || '').slice(0, 3)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-extrabold text-sm text-navy-950 truncate">{stock.symbol}</span>
                            <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0">
                              {stock.category}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-500 block truncate">{stock.name}</span>
                        </div>
                      </Link>

                      <div className="text-right shrink-0">
                        <p className="font-extrabold text-sm text-navy-950 tabular-nums">
                          ₹{Number(stock.current_price).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </p>
                        <span
                          className={`inline-block mt-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums ${
                            up ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {up ? '+' : ''}{Number(stock.day_change_percent || 0).toFixed(2)}%
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-1.5 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => openEnquiry(stock, 'BUY', fetchWatchlist)}
                        className="py-1.5 text-[11px] font-bold rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200/70 active:bg-emerald-600 active:text-white transition-colors"
                      >
                        Buy
                      </button>
                      <button
                        type="button"
                        onClick={() => openEnquiry(stock, 'SELL', fetchWatchlist)}
                        className="py-1.5 text-[11px] font-bold rounded-xl bg-rose-50 text-rose-700 border border-rose-200/70 active:bg-rose-600 active:text-white transition-colors"
                      >
                        Sell
                      </button>
                      <Link
                        to={`/dashboard/stocks/${stock.id}`}
                        className="py-1.5 text-[11px] font-bold rounded-xl bg-slate-50 text-navy-950 border border-slate-200/80 flex items-center justify-center gap-1"
                      >
                        Chart <ArrowRight className="w-3 h-3" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleRemove(stock.id, stock.symbol)}
                        className="py-1.5 text-[11px] font-bold rounded-xl text-rose-600 bg-rose-50/50 border border-rose-200/60 flex items-center justify-center gap-1"
                        title="Remove from Watchlist"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop Watchlist Table (>= md unchanged) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-4">Security</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4 text-right">Price (₹)</th>
                  <th className="py-3.5 px-4 text-right">Day Change</th>
                  <th className="py-3.5 px-4 text-right">Market Cap</th>
                  <th className="py-3.5 px-4 text-center">Broker Enquiry</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {watchlist.map((stock) => (
                  <tr key={stock.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4">
                      <Link to={`/dashboard/stocks/${stock.id}`} className="font-bold text-navy-950 hover:text-finblue-600 block">
                        {stock.symbol}
                      </Link>
                      <span className="text-xs text-slate-400 block truncate max-w-[180px]">{stock.name}</span>
                    </td>
                    <td className="py-3.5 px-4">
                      <CategoryBadge category={stock.category} />
                    </td>
                    <td className="py-3.5 px-4 text-right font-extrabold text-navy-950">
                      ₹{Number(stock.current_price).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <ChangeBadge change={stock.day_change} changePercent={stock.day_change_percent} />
                    </td>
                    <td className="py-3.5 px-4 text-right text-xs font-semibold text-slate-700">
                      {stock.market_cap}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => openEnquiry(stock, 'BUY', fetchWatchlist)}
                          className="px-2.5 py-1 text-xs font-bold rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white transition-colors"
                        >
                          Buy
                        </button>
                        <button
                          onClick={() => openEnquiry(stock, 'SELL', fetchWatchlist)}
                          className="px-2.5 py-1 text-xs font-bold rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-600 hover:text-white transition-colors"
                        >
                          Sell
                        </button>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          to={`/dashboard/stocks/${stock.id}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-finblue-600 hover:bg-blue-50 transition-colors"
                          title="View Chart"
                        >
                          <ArrowRight className="w-4 h-4" />
                        </Link>
                        <button
                          onClick={() => handleRemove(stock.id, stock.symbol)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          title="Remove from Watchlist"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
