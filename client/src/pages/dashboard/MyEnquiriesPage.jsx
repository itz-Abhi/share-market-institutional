import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useEnquiryModal } from '../../context/EnquiryModalContext';
import {
  Inbox,
  ShieldAlert,
  MessageSquare,
  Pencil,
  Plus,
  X,
  RefreshCw,
  TrendingUp,
  TrendingDown,
  Check
} from 'lucide-react';

const DEFAULT_TICKER_KEYS = ['NIFTY 50', 'BANK NIFTY', 'SENSEX'];

const formatINR = (val, signed = false) => {
  const num = Number(val) || 0;
  const abs = Math.abs(Math.round(num * 100) / 100).toLocaleString('en-IN', {
    minimumFractionDigits: num % 1 !== 0 ? 2 : 0,
    maximumFractionDigits: 2
  });
  if (signed && num > 0) return `+₹${abs}`;
  if (num < 0) return `-₹${abs}`;
  return `₹${abs}`;
};

export const MyEnquiriesPage = () => {
  const [enquiries, setMyEnquiries] = useState([]);
  const [trades, setTrades] = useState([]);
  const [tradeSummary, setTradeSummary] = useState(null);
  const [marketIndices, setMarketIndices] = useState([]);
  const [marketStocks, setMarketStocks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [mobileTab, setMobileTab] = useState('ORDERS'); // 'ORDERS' | 'POSITIONS'
  const [editTickerOpen, setEditTickerOpen] = useState(false);
  const [refreshingMarket, setRefreshingMarket] = useState(false);
  const [tickerKeys, setTickerKeys] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('finvexa_mobile_positions_ticker') || 'null');
      return Array.isArray(saved) && saved.length > 0 ? saved : DEFAULT_TICKER_KEYS;
    } catch {
      return DEFAULT_TICKER_KEYS;
    }
  });
  const { addToast } = useToast();
  const { openEnquiry } = useEnquiryModal();

  const prevPricesRef = useRef({});
  const [priceFlash, setPriceFlash] = useState({});

  useEffect(() => {
    fetchAllData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Mobile-only 10s live auto-refresh for Orders & Positions (Live)
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const pollLive = async () => {
      if (!mq.matches) return;
      try {
        const [tradesRes, idxRes, stkRes] = await Promise.all([
          api.get('/trades/my').catch(() => null),
          api.get('/stocks/indices').catch(() => null),
          api.get('/stocks?limit=30').catch(() => null)
        ]);
        const flashes = {};
        if (tradesRes?.success && tradesRes.data) {
          setTrades(tradesRes.data.trades || []);
          setTradeSummary(tradesRes.data.summary || null);
        }
        if (idxRes?.success && Array.isArray(idxRes.data?.indices)) {
          idxRes.data.indices.forEach((idx) => {
            const key = String(idx.name || idx.symbol || idx.key).toUpperCase();
            const nextVal = Number(idx.value || 0);
            const prevVal = prevPricesRef.current[key];
            if (prevVal !== undefined && nextVal !== prevVal) {
              flashes[key] = nextVal > prevVal ? 'up' : 'down';
            }
            prevPricesRef.current[key] = nextVal;
          });
          setMarketIndices(idxRes.data.indices);
        }
        if (stkRes?.success && Array.isArray(stkRes.data?.stocks)) {
          stkRes.data.stocks.forEach((s) => {
            const key = String(s.symbol || '').toUpperCase();
            const nextVal = Number(s.current_price || 0);
            const prevVal = prevPricesRef.current[key];
            if (prevVal !== undefined && nextVal !== prevVal) {
              flashes[key] = nextVal > prevVal ? 'up' : 'down';
            }
            prevPricesRef.current[key] = nextVal;
          });
          setMarketStocks(stkRes.data.stocks);
        }
        if (Object.keys(flashes).length > 0) {
          setPriceFlash(flashes);
          setTimeout(() => setPriceFlash({}), 1200);
        }
      } catch {
        // ignore transient polling error
      }
    };

    const interval = setInterval(pollLive, 10000);
    return () => clearInterval(interval);
  }, []);

  const fetchAllData = async () => {
    try {
      setLoading(true);
      const [enqRes, tradesRes, idxRes, stkRes] = await Promise.all([
        api.get('/enquiries/my').catch(() => null),
        api.get('/trades/my').catch(() => null),
        api.get('/stocks/indices').catch(() => null),
        api.get('/stocks?limit=20').catch(() => null)
      ]);
      if (enqRes?.success && enqRes.data?.enquiries) {
        setMyEnquiries(enqRes.data.enquiries);
      }
      if (tradesRes?.success && tradesRes.data) {
        setTrades(tradesRes.data.trades || []);
        setTradeSummary(tradesRes.data.summary || null);
      }
      if (idxRes?.success && Array.isArray(idxRes.data?.indices)) {
        setMarketIndices(idxRes.data.indices);
      }
      if (stkRes?.success && Array.isArray(stkRes.data?.stocks)) {
        setMarketStocks(stkRes.data.stocks);
      }
    } catch (err) {
      addToast(err.message || 'Error fetching orders data', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleRefreshMarket = async () => {
    try {
      setRefreshingMarket(true);
      const [idxRes, stkRes] = await Promise.all([
        api.get('/stocks/indices?refresh=true').catch(() => null),
        api.get('/stocks?limit=20').catch(() => null)
      ]);
      if (idxRes?.success && Array.isArray(idxRes.data?.indices)) {
        setMarketIndices(idxRes.data.indices);
      }
      if (stkRes?.success && Array.isArray(stkRes.data?.stocks)) {
        setMarketStocks(stkRes.data.stocks);
      }
    } finally {
      setRefreshingMarket(false);
    }
  };

  const saveTickerKeys = (nextKeys) => {
    const cleaned = nextKeys.length > 0 ? nextKeys : DEFAULT_TICKER_KEYS;
    setTickerKeys(cleaned);
    try {
      localStorage.setItem('finvexa_mobile_positions_ticker', JSON.stringify(cleaned));
    } catch {
      // ignore storage errors
    }
  };

  const toggleTickerKey = (label) => {
    const exists = tickerKeys.includes(label);
    const next = exists ? tickerKeys.filter((k) => k !== label) : [...tickerKeys, label];
    saveTickerKeys(next);
  };

  const openPositions = useMemo(() => trades.filter((t) => t.status === 'OPEN'), [trades]);
  const filtered = enquiries.filter((e) => filterStatus === 'ALL' || e.status === filterStatus);

  const orderTrackedSymbols = useMemo(() => {
    const set = new Set();
    openPositions.forEach((t) => t.symbol && set.add(String(t.symbol).toUpperCase()));
    enquiries.forEach((e) => e.stock_symbol && set.add(String(e.stock_symbol).toUpperCase()));
    return Array.from(set);
  }, [openPositions, enquiries]);

  const stockMap = useMemo(
    () => new Map(marketStocks.map((s) => [String(s.symbol || '').toUpperCase(), s])),
    [marketStocks]
  );

  const enrichedOpenPositions = useMemo(() => {
    return openPositions.map((t) => {
      const sym = String(t.symbol || '').toUpperCase();
      const liveStock = stockMap.get(sym);
      const entry = Number(t.entry_price || 0);
      const qty = Number(t.quantity || 0);
      const serverLtp = Number(t.current_price || entry);
      const liveLtp = Number(liveStock?.current_price || serverLtp || entry);
      const isSell = t.side === 'SELL';
      const computedLivePnl = entry > 0 && qty > 0 ? (liveLtp - entry) * qty * (isSell ? -1 : 1) : Number(t.pnl || 0);
      const displayPnl = liveStock?.current_price ? computedLivePnl : Number(t.pnl ?? computedLivePnl);
      const invested = entry * qty;
      const pnlPct = invested > 0 ? (displayPnl / invested) * 100 : 0;
      return {
        ...t,
        liveLtp,
        displayPnl,
        pnlPct
      };
    });
  }, [openPositions, stockMap]);

  const totalLiveOpenPnl = useMemo(
    () => enrichedOpenPositions.reduce((sum, t) => sum + Number(t.displayPnl || 0), 0),
    [enrichedOpenPositions]
  );

  const orderLiveItems = useMemo(() => {
    return orderTrackedSymbols.map((sym) => {
      const live = stockMap.get(sym);
      const pos = enrichedOpenPositions.find((t) => String(t.symbol || '').toUpperCase() === sym);
      const enq = enquiries.find((e) => String(e.stock_symbol || '').toUpperCase() === sym);
      const price = Number(live?.current_price ?? pos?.liveLtp ?? enq?.current_price ?? 0);
      const change = Number(live?.day_change ?? 0);
      const pct = Number(live?.day_change_percent ?? 0);
      return {
        key: sym,
        label: sym,
        sub: live?.company_name || live?.name || pos?.contract_name || enq?.stock_name || 'NSE Equity',
        stockId: live?.id || enq?.stock_id || null,
        price,
        change,
        pct,
        kind: 'STOCK',
        position: pos || null
      };
    });
  }, [orderTrackedSymbols, stockMap, enrichedOpenPositions, enquiries]);

  const allAvailableTickerItems = useMemo(() => {
    const idxList = marketIndices.map((idx) => ({
      key: String(idx.name || idx.symbol || idx.key).toUpperCase(),
      label: idx.name || idx.symbol || idx.key,
      price: Number(idx.value || 0),
      change: Number(idx.change || 0),
      pct: Number(idx.changePercent || 0),
      kind: 'INDEX'
    }));
    const stkList = marketStocks.map((s) => ({
      key: String(s.symbol).toUpperCase(),
      label: s.symbol,
      sub: s.company_name,
      stockId: s.id,
      price: Number(s.current_price || 0),
      change: Number(s.day_change || 0),
      pct: Number(s.day_change_percent || 0),
      kind: 'STOCK'
    }));
    return [...idxList, ...stkList];
  }, [marketIndices, marketStocks]);

  const activeTickerItems = useMemo(() => {
    const upperKeys = new Set([
      ...tickerKeys.map((k) => k.toUpperCase()),
      ...orderTrackedSymbols
    ]);
    const matched = allAvailableTickerItems.filter((item) => upperKeys.has(item.key));
    return matched.length > 0 ? matched : allAvailableTickerItems.slice(0, 3);
  }, [allAvailableTickerItems, tickerKeys, orderTrackedSymbols]);

  return (
    <div className="space-y-4 md:space-y-6 max-w-7xl mx-auto">
      {/* Mobile-Only Orders / Positions View (< md) */}
      <div className="md:hidden space-y-3.5">
        {/* Segmented Orders / Positions Switcher */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-white border border-slate-200/90 shadow-2xs">
          <button
            type="button"
            onClick={() => setMobileTab('ORDERS')}
            className={`py-2 px-3 rounded-xl text-xs font-extrabold transition-all ${
              mobileTab === 'ORDERS'
                ? 'bg-navy-950 text-white shadow-xs'
                : 'text-slate-600 hover:text-navy-950'
            }`}
          >
            Orders ({openPositions.length})
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('POSITIONS')}
            className={`py-2 px-3 rounded-xl text-xs font-extrabold transition-all ${
              mobileTab === 'POSITIONS'
                ? 'bg-navy-950 text-white shadow-xs'
                : 'text-slate-600 hover:text-navy-950'
            }`}
          >
            Positions (Live)
          </button>
        </div>

        {/* TAB 1: ORDERS -> Shows Current Positions */}
        {mobileTab === 'ORDERS' && (
          <div className="space-y-3">
            {/* Current Positions Summary */}
            <div className="bg-gradient-to-r from-[#070E1D] via-[#0B1528] to-[#172C5C] text-white rounded-2xl p-3.5 flex items-center justify-between shadow-md">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-200 block">
                  Current Positions
                </span>
                <p className="text-base font-extrabold tabular-nums mt-0.5">
                  {openPositions.length} Active {openPositions.length === 1 ? 'Position' : 'Positions'}
                </p>
              </div>
              <div className="text-right">
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-200 block">
                  Open MTM P&amp;L
                </span>
                <p
                  className={`text-base font-extrabold tabular-nums mt-0.5 ${
                    totalLiveOpenPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {formatINR(totalLiveOpenPnl, true)}
                </p>
              </div>
            </div>

            {/* Current Open Positions List */}
            {loading ? (
              <div className="space-y-2.5">
                {[1, 2].map((i) => (
                  <div key={i} className="h-24 bg-white rounded-2xl border border-slate-200 animate-pulse" />
                ))}
              </div>
            ) : openPositions.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200/90 p-6 text-center space-y-2">
                <p className="text-sm font-bold text-navy-950">No Open Positions</p>
                <p className="text-xs text-slate-500">
                  Your current active positions will appear here as soon as a trade is placed.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {enrichedOpenPositions.map((t) => {
                  const pnl = Number(t.displayPnl || 0);
                  const pnlPct = Number(t.pnlPct || 0);
                  const up = pnl >= 0;
                  const isBuy = t.side === 'BUY';
                  return (
                    <div
                      key={t.id}
                      className="bg-white rounded-2xl border border-slate-200/90 p-3.5 shadow-2xs space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9.5px] font-extrabold uppercase ${
                                isBuy ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                              }`}
                            >
                              {t.side}
                            </span>
                            <span className="text-sm font-extrabold text-navy-950 truncate">{t.symbol}</span>
                          </div>
                          <p className="text-[10.5px] text-slate-500 mt-0.5">
                            {t.exchange} · {t.instrument_type} · Qty: <strong className="text-slate-700">{t.quantity}</strong>
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className={`text-sm font-extrabold tabular-nums ${up ? 'text-emerald-600' : 'text-rose-600'}`}>
                            P&amp;L: {formatINR(pnl, true)}
                            <span className="ml-1 text-[10px] font-bold">
                              ({pnlPct >= 0 ? '+' : ''}{pnlPct.toFixed(2)}%)
                            </span>
                          </p>
                          <p className="text-[10.5px] text-slate-500 tabular-nums">
                            LTP ₹{Number(t.liveLtp || t.entry_price || 0).toLocaleString('en-IN')}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-1.5 border-t border-slate-100 text-[10.5px] text-slate-500 tabular-nums">
                        <span>Avg Entry: <strong className="text-slate-800">₹{Number(t.entry_price || 0).toLocaleString('en-IN')}</strong></span>
                        <span className="px-2 py-0.5 rounded-full bg-blue-50 text-finblue-700 font-bold text-[10px]">
                          {t.position_type || 'POSITION'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Submitted Order Enquiries (if any) */}
            {enquiries.length > 0 && (
              <div className="bg-white rounded-2xl border border-slate-200/90 p-3.5 shadow-2xs space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-navy-950">Recent Order Requests ({enquiries.length})</span>
                  <button
                    type="button"
                    onClick={() => openEnquiry(null, 'BUY', fetchAllData)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-finblue-600 text-white text-[11px] font-bold"
                  >
                    <Plus className="w-3 h-3" />
                    <span>New Request</span>
                  </button>
                </div>
                <div className="divide-y divide-slate-100">
                  {enquiries.slice(0, 5).map((enq) => (
                    <div key={`m-enq-${enq.id}`} className="py-2 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <span
                          className={`inline-block mr-1.5 px-1.5 py-0.5 rounded text-[9.5px] font-bold uppercase ${
                            enq.enquiry_type === 'BUY' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {enq.enquiry_type}
                        </span>
                        <span className="font-bold text-navy-950">{enq.stock_symbol}</span>
                        <span className="text-[10.5px] text-slate-400 block">
                          Qty: {enq.quantity || '-'} · ₹{Number(enq.current_price || 0).toFixed(2)}
                        </span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 ${
                          enq.status === 'NEW'
                            ? 'bg-amber-100 text-amber-800'
                            : enq.status === 'CONTACTED'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {enq.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: POSITIONS -> Live Price Movement ONLY for Ordered / Position Stocks */}
        {mobileTab === 'POSITIONS' && (
          <div className="space-y-3">
            {/* Live Scrolling Ticker Strip for Ordered Stocks Only */}
            <div className="flex items-center bg-[#070E1D] text-white rounded-2xl border border-finblue-500/25 shadow-md overflow-hidden py-2 pl-3 pr-2 gap-2">
              <div className="flex items-center gap-1 shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-[9.5px] font-extrabold uppercase tracking-wider text-emerald-300">Live</span>
              </div>

              <div className="flex-1 overflow-hidden">
                {orderLiveItems.length > 0 ? (
                  <div className="animate-ticker">
                    {[0, 1].map((dup) => (
                      <div key={dup} className="flex items-center gap-4 pr-4">
                        {orderLiveItems.map((item) => {
                          const up = item.pct >= 0;
                          return (
                            <div key={`pos-${dup}-${item.key}`} className="flex items-center gap-1.5 whitespace-nowrap text-[11px]">
                              <span className="font-bold text-slate-200">{item.label}</span>
                              <span className="font-semibold text-white tabular-nums">
                                ₹{item.price.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                              </span>
                              <span
                                className={`font-bold tabular-nums text-[10px] px-1.5 py-0.5 rounded-md ${
                                  up ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                                }`}
                              >
                                {up ? '▲' : '▼'} {Math.abs(item.pct).toFixed(2)}%
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                ) : (
                  <span className="text-[11px] text-slate-400">No active ordered stocks to track</span>
                )}
              </div>

              <button
                type="button"
                onClick={handleRefreshMarket}
                className="shrink-0 p-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white transition-colors"
                aria-label="Refresh live prices"
              >
                <RefreshCw className={`w-3 h-3 ${refreshingMarket ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {/* Your Order & Position Stocks (Live Price Movement) */}
            {orderLiveItems.length > 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
                <div className="px-3.5 py-3 flex items-center justify-between border-b border-slate-100">
                  <div>
                    <h2 className="text-sm font-extrabold text-navy-950 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                      Your Order Stocks (Live)
                    </h2>
                    <p className="text-[10.5px] text-slate-500">Live price movement for your ordered stocks only</p>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-700">
                    {orderLiveItems.length} Tracked
                  </span>
                </div>
                <div className="divide-y divide-slate-100 px-3.5">
                  {orderLiveItems.map((item) => {
                    const up = item.pct >= 0;
                    const flash = priceFlash[item.key];
                    const row = (
                      <div className="py-3 flex items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                              up ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'
                            }`}
                          >
                            {up ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-navy-950 truncate">{item.label}</p>
                            <p className="text-[10px] text-slate-500 truncate">
                              {item.position
                                ? `${item.position.side} · Qty ${item.position.quantity} · Avg ₹${Number(item.position.entry_price || 0).toLocaleString('en-IN')}`
                                : item.sub}
                            </p>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <p
                            className={`text-xs font-extrabold tabular-nums px-1.5 py-0.5 rounded transition-colors duration-300 ${
                              flash === 'up'
                                ? 'bg-emerald-100 text-emerald-800'
                                : flash === 'down'
                                ? 'bg-rose-100 text-rose-800'
                                : 'text-navy-950'
                            }`}
                          >
                            ₹{item.price.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                          </p>
                          {item.position ? (
                            <span
                              className={`inline-block mt-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums ${
                                item.position.displayPnl >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                              }`}
                            >
                              P&amp;L: {formatINR(item.position.displayPnl, true)} ({item.position.pnlPct >= 0 ? '+' : ''}{item.position.pnlPct.toFixed(2)}%)
                            </span>
                          ) : (
                            <span
                              className={`inline-block mt-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums ${
                                up ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                              }`}
                            >
                              {up ? '▲' : '▼'} {up ? '+' : ''}{item.change.toFixed(2)} ({up ? '+' : ''}{item.pct.toFixed(2)}%)
                            </span>
                          )}
                        </div>
                      </div>
                    );
                    return item.stockId ? (
                      <Link key={`ord-live-${item.key}`} to={`/dashboard/stocks/${item.stockId}`} className="block active:bg-slate-50">
                        {row}
                      </Link>
                    ) : (
                      <div key={`ord-live-${item.key}`}>{row}</div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-slate-200/90 p-6 text-center space-y-3">
                <p className="text-sm font-bold text-navy-950">No Ordered Stocks Yet</p>
                <p className="text-xs text-slate-500">
                  Place an order request for any stock (e.g. TCS, RELIANCE) to track its live price movement here.
                </p>
                <button
                  type="button"
                  onClick={() => openEnquiry(null, 'BUY', fetchAllData)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-finblue-600 text-white text-xs font-bold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Request Trade via Broker</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Edit / Add Live Ticker Modal */}
        {editTickerOpen && (
          <div
            className="fixed inset-0 z-50 bg-navy-950/70 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setEditTickerOpen(false)}
          >
            <div
              className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-md max-h-[80vh] flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-extrabold text-navy-950">Customize Live Ticker</h3>
                  <p className="text-[11px] text-slate-500">Add or remove indices &amp; stocks shown on Positions</p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditTickerOpen(false)}
                  className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 overflow-y-auto space-y-4">
                <div>
                  <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Benchmark Indices
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {marketIndices.map((idx) => {
                      const key = String(idx.name || idx.symbol || idx.key).toUpperCase();
                      const selected = tickerKeys.includes(key);
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => toggleTickerKey(key)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                            selected
                              ? 'bg-navy-950 text-white border-navy-950'
                              : 'bg-slate-50 text-slate-700 border-slate-200'
                          }`}
                        >
                          {selected && <Check className="w-3 h-3 text-emerald-400" />}
                          {idx.name || idx.symbol}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Stocks (Tap to Add / Remove)
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {marketStocks.map((s) => {
                      const key = String(s.symbol).toUpperCase();
                      const selected = tickerKeys.includes(key);
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => toggleTickerKey(key)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                            selected
                              ? 'bg-finblue-600 text-white border-finblue-600'
                              : 'bg-slate-50 text-slate-700 border-slate-200'
                          }`}
                        >
                          {selected ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                          {s.symbol}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="p-3.5 border-t border-slate-100 flex items-center justify-between gap-2 bg-slate-50">
                <button
                  type="button"
                  onClick={() => saveTickerKeys(DEFAULT_TICKER_KEYS)}
                  className="text-xs font-bold text-slate-600 hover:text-navy-950 px-3 py-1.5"
                >
                  Reset Default
                </button>
                <button
                  type="button"
                  onClick={() => setEditTickerOpen(false)}
                  className="px-5 py-2 rounded-xl bg-navy-950 text-white text-xs font-bold"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Desktop View (>= md unchanged) */}
      <div className="hidden md:block space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-950 flex items-center gap-2">
            <Inbox className="w-6 h-6 text-finblue-600" />
            My Broker Enquiries
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Track status updates and partner broker feedback for all your submitted Buy and Sell enquiries.
          </p>
        </div>

        {/* Filter Pills & New Request */}
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-xl text-xs">
            {['ALL', 'NEW', 'CONTACTED', 'CLOSED'].map((st) => (
              <button
                key={st}
                onClick={() => setFilterStatus(st)}
                className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
                  filterStatus === st ? 'bg-white text-navy-950 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => openEnquiry(null, 'BUY', fetchAllData)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-finblue-600 hover:bg-finblue-700 text-white text-xs font-bold shadow-xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Request Trade via Broker</span>
          </button>
        </div>
      </div>

      {/* Notice Banner */}
      <div className="p-3.5 bg-blue-50/70 rounded-2xl border border-blue-200 text-xs text-blue-900 flex items-center gap-2.5">
        <ShieldAlert className="w-4 h-4 text-finblue-600 shrink-0" />
        <span>
          Enquiries are requests for contact from SEBI-registered partner brokerages. No funds were deducted and no trade orders were placed on GrowSmart.
        </span>
      </div>

      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-28 bg-white rounded-2xl border border-slate-200 animate-pulse"></div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-3">
          <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto text-slate-400">
            <Inbox className="w-8 h-8" />
          </div>
          <h3 className="font-bold text-navy-950 text-lg">No Enquiries Found</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            You currently have no broker enquiries under status "{filterStatus}".
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((enq) => {
            const isBuy = enq.enquiry_type === 'BUY';
            return (
              <div
                key={enq.id}
                className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-sm space-y-3 hover:border-slate-300 transition-all"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold tracking-wide uppercase ${
                      isBuy ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                    }`}>
                      {enq.enquiry_type}
                    </span>
                    <span className="font-bold text-navy-950 text-base">
                      {enq.stock_name} ({enq.stock_symbol})
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-xs">
                    <span className="font-mono text-slate-400">Ref: {enq.reference_id}</span>
                    <span className={`px-2.5 py-0.5 rounded-full font-bold uppercase text-[11px] ${
                      enq.status === 'NEW' ? 'bg-amber-100 text-amber-800' :
                      enq.status === 'CONTACTED' ? 'bg-blue-100 text-blue-800' :
                      'bg-emerald-100 text-emerald-800'
                    }`}>
                      {enq.status}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs text-slate-600">
                  <div>
                    <span className="text-slate-400 block">Indicative Price:</span>
                    <strong className="text-slate-800">₹{Number(enq.current_price).toFixed(2)}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Quantity Interest:</span>
                    <strong className="text-slate-800">{enq.quantity > 0 ? enq.quantity : 'Not specified'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Submitted At:</span>
                    <strong className="text-slate-800">{new Date(enq.created_at).toLocaleDateString()} {new Date(enq.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Last Update:</span>
                    <strong className="text-slate-800">{new Date(enq.updated_at || enq.created_at).toLocaleDateString()}</strong>
                  </div>
                </div>

                {enq.message && (
                  <div className="p-3 rounded-xl bg-slate-50 text-xs text-slate-600 border border-slate-100">
                    <span className="font-semibold text-slate-700 block mb-0.5">Your submitted notes:</span>
                    {enq.message}
                  </div>
                )}

                {/* Admin notes if attached */}
                {enq.notes && enq.notes.length > 0 && (
                  <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-100 text-xs text-emerald-900 space-y-1">
                    <div className="font-bold flex items-center gap-1.5 text-emerald-800">
                      <MessageSquare className="w-3.5 h-3.5" /> Broker Desk Response:
                    </div>
                    {enq.notes.map((n, idx) => (
                      <p key={idx} className="leading-relaxed pl-5">
                        "{n.note}" <span className="text-[10px] text-emerald-700 block mt-0.5">— {new Date(n.created_at).toLocaleDateString()}</span>
                      </p>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      </div>
    </div>
  );
};
