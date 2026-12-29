import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useEnquiryModal } from '../../context/EnquiryModalContext';
import {
  CandlestickChart,
  Clock,
  CheckCircle2,
  ShieldCheck,
  ArrowRight,
  Filter,
  Eye,
  EyeOff,
  TrendingUp,
  TrendingDown,
  Wallet,
  FileText,
  Percent,
  Layers,
  RefreshCw,
  Edit3,
  BarChart3,
  FileSpreadsheet,
  Receipt,
  Sprout,
  ChevronRight
} from 'lucide-react';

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

const formatPct = (val) => {
  const num = Number(val) || 0;
  return `${num >= 0 ? '+' : ''}${num.toFixed(2)}%`;
};

const getTradeValuation = (t) => {
  const qty = Number(t?.quantity || 0);
  const entry = Number(t?.entry_price || 0);
  const invested = t?.invested_value !== undefined ? Number(t.invested_value) : qty * entry;
  const pnl = Number(t?.display_pnl ?? t?.unrealized_pnl ?? 0);
  const currentValue = t?.current_value !== undefined ? Number(t.current_value) : invested + pnl;
  const livePrice =
    t?.live_price !== undefined
      ? Number(t.live_price)
      : t?.exit_price !== null && t?.exit_price !== undefined
      ? Number(t.exit_price)
      : entry;
  const pnlPercent = t?.pnl_percent !== undefined ? Number(t.pnl_percent) : invested > 0 ? (pnl / invested) * 100 : 0;
  return { invested, currentValue, livePrice, pnl, pnlPercent };
};

export const TradesPage = () => {
  const { addToast } = useToast();
  const { openEnquiry } = useEnquiryModal();
  const [rawSummary, setRawSummary] = useState(null);
  const [rawTrades, setRawTrades] = useState([]);
  const [liveTickMap, setLiveTickMap] = useState({});
  const [streamConnected, setStreamConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [positionTab, setPositionTab] = useState('ALL'); // 'ALL' | 'OPEN_POSITION' | 'HOLDING' | 'CLOSED'
  const [exchangeFilter, setExchangeFilter] = useState('ALL');
  const [instrumentFilter, setInstrumentFilter] = useState('ALL');
  const [mobilePortfolioTab, setMobilePortfolioTab] = useState('OVERVIEW'); // 'OVERVIEW' | 'EQUITY' | 'DERIVATIVES' | 'MUTUAL_FUNDS' | 'BONDS'
  const [hideValues, setHideValues] = useState(false);

  const fetchMyTrades = useCallback(async ({ silent = false } = {}) => {
    try {
      if (!silent) setLoading(true);
      else setRefreshing(true);
      const res = await api.get('/trades/my');
      if (res.success && res.data) {
        setRawSummary(res.data.summary);
        setRawTrades(res.data.trades || []);
        window.dispatchEvent(new CustomEvent('finvexa:trades-updated'));
      }
    } catch (err) {
      if (!silent) addToast(err.message || 'Failed to load your trades', 'error');
    } finally {
      if (!silent) setLoading(false);
      setRefreshing(false);
    }
  }, [addToast]);

  useEffect(() => {
    fetchMyTrades();
    const intervalId = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchMyTrades({ silent: true });
      }
    }, 15000);
    const handleFocus = () => {
      if (document.visibilityState === 'visible') {
        fetchMyTrades({ silent: true });
      }
    };
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleFocus);
    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleFocus);
    };
  }, [fetchMyTrades]);

  const openEquitySymbolsKey = useMemo(() => {
    const syms = [
      ...new Set(
        rawTrades
          .filter((t) => t.status === 'OPEN' && t.instrument_type === 'EQUITY' && t.symbol)
          .map((t) => String(t.symbol).trim().toUpperCase())
      ),
    ].sort();
    return syms.join(',');
  }, [rawTrades]);

  useEffect(() => {
    if (!openEquitySymbolsKey) {
      setStreamConnected(false);
      return;
    }

    const baseUrl = import.meta.env.VITE_API_BASE_URL || '/api';
    const es = new EventSource(`${baseUrl}/stocks/stream?symbols=${encodeURIComponent(openEquitySymbolsKey)}`);

    const handleTick = (e) => {
      try {
        const tick = JSON.parse(e.data);
        if (!tick?.symbol || !Number.isFinite(Number(tick.price))) return;
        const sym = String(tick.symbol).trim().toUpperCase();
        setLiveTickMap((prev) => ({ ...prev, [sym]: tick }));
      } catch {
        // ignore malformed tick
      }
    };

    const handleStatus = (e) => {
      try {
        const st = JSON.parse(e.data);
        setStreamConnected(Boolean(st?.connected));
      } catch {
        // ignore
      }
    };

    es.addEventListener('tick', handleTick);
    es.addEventListener('status', handleStatus);
    es.onerror = () => {
      setStreamConnected(false);
    };

    return () => {
      es.removeEventListener('tick', handleTick);
      es.removeEventListener('status', handleStatus);
      es.close();
      setStreamConnected(false);
    };
  }, [openEquitySymbolsKey]);

  const trades = useMemo(() => {
    return rawTrades.map((t) => {
      if (t.status !== 'OPEN' || t.instrument_type !== 'EQUITY') return t;
      const sym = String(t.symbol || '').trim().toUpperCase();
      const tick = liveTickMap[sym];
      if (!tick || !Number.isFinite(Number(tick.price)) || Number(tick.price) <= 0) return t;

      const ltp = Math.round(Number(tick.price) * 100) / 100;
      const qty = Number(t.quantity || 0);
      const entry = Number(t.entry_price || 0);
      const charges = Number(t.charges || 0);
      const dir = t.side === 'SELL' ? -1 : 1;
      const unrealizedPnl = Math.round(((ltp - entry) * qty * dir - charges) * 100) / 100;
      const investedValue = Math.round(qty * entry * 100) / 100;
      const currentValue = Math.round((investedValue + unrealizedPnl) * 100) / 100;
      const pnlPercent = investedValue > 0 ? Math.round((unrealizedPnl / investedValue) * 10000) / 100 : 0;

      return {
        ...t,
        live_price: ltp,
        invested_value: investedValue,
        current_value: currentValue,
        unrealized_pnl: unrealizedPnl,
        display_pnl: unrealizedPnl,
        pnl_percent: pnlPercent,
        ltp_source: 'LIVE',
      };
    });
  }, [rawTrades, liveTickMap]);

  const isTodayTrade = useCallback((t) => {
    const ref = t?.closed_at || t?.created_at;
    if (!ref) return false;
    const d = new Date(ref);
    if (Number.isNaN(d.getTime())) return false;
    const now = new Date();
    return (
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate()
    );
  }, []);

  const summary = useMemo(() => {
    if (!rawSummary) return null;
    const openList = trades.filter((t) => t.status === 'OPEN');
    const holdingList = openList.filter((t) => t.position_type === 'HOLDING' || !isTodayTrade(t));

    const openInvested = Math.round(openList.reduce((s, t) => s + Number(t.invested_value || 0), 0) * 100) / 100;
    const openCurrentValue = Math.round(openList.reduce((s, t) => s + Number(t.current_value || 0), 0) * 100) / 100;
    const unrealizedPnl = Math.round(openList.reduce((s, t) => s + Number(t.unrealized_pnl || 0), 0) * 100) / 100;
    const unrealizedPnlPct = openInvested > 0 ? Math.round((unrealizedPnl / openInvested) * 10000) / 100 : 0;

    const holdingInvested = Math.round(holdingList.reduce((s, t) => s + Number(t.invested_value || 0), 0) * 100) / 100;
    const holdingCurrentValue = Math.round(holdingList.reduce((s, t) => s + Number(t.current_value || 0), 0) * 100) / 100;
    const holdingPnl = Math.round(holdingList.reduce((s, t) => s + Number(t.unrealized_pnl || 0), 0) * 100) / 100;
    const holdingPnlPct = holdingInvested > 0 ? Math.round((holdingPnl / holdingInvested) * 10000) / 100 : 0;

    return {
      ...rawSummary,
      holding_positions_count: holdingList.length,
      open_invested: openInvested,
      open_current_value: openCurrentValue,
      unrealized_pnl: unrealizedPnl,
      unrealized_pnl_pct: unrealizedPnlPct,
      holding_invested: holdingInvested,
      holding_current_value: holdingCurrentValue,
      holding_pnl: holdingPnl,
      holding_pnl_pct: holdingPnlPct,
    };
  }, [rawSummary, trades, isTodayTrade]);

  const filtered = useMemo(() => {
    return trades.filter((t) => {
      if (positionTab === 'ALL' && !isTodayTrade(t)) return false;
      if (positionTab === 'OPEN_POSITION' && !(t.status === 'OPEN' && t.position_type !== 'HOLDING' && isTodayTrade(t))) return false;
      if (positionTab === 'HOLDING' && !(t.status === 'OPEN' && (t.position_type === 'HOLDING' || !isTodayTrade(t)))) return false;
      if (positionTab === 'CLOSED' && !(t.status === 'CLOSED' && isTodayTrade(t))) return false;
      if (exchangeFilter !== 'ALL' && t.exchange !== exchangeFilter) return false;
      if (instrumentFilter !== 'ALL' && t.instrument_type !== instrumentFilter) return false;
      return true;
    });
  }, [trades, positionTab, exchangeFilter, instrumentFilter, isTodayTrade]);

  const equityTrades = useMemo(
    () => trades.filter((t) => t.instrument_type === 'EQUITY'),
    [trades]
  );
  const derivativeTrades = useMemo(
    () => trades.filter((t) => t.instrument_type === 'FUTURES' || t.instrument_type === 'OPTIONS'),
    [trades]
  );

  const portfolioStats = useMemo(() => {
    const calcInvested = (list) =>
      list
        .filter((t) => t.status === 'OPEN')
        .reduce((s, t) => s + (Number(t.quantity || 0) * Number(t.entry_price || 0)), 0);
    const calcPnl = (list) =>
      list
        .filter((t) => t.status === 'OPEN')
        .reduce((s, t) => s + Number(t.display_pnl || 0), 0);

    const eqInvested = calcInvested(equityTrades);
    const eqPnl = calcPnl(equityTrades);
    const derivInvested = calcInvested(derivativeTrades);
    const derivPnl = calcPnl(derivativeTrades);
    const totalInvested = eqInvested + derivInvested;
    const totalPnl = eqPnl + derivPnl;
    const currentValue = Math.max(0, totalInvested + totalPnl);
    const overallPct = totalInvested > 0 ? (totalPnl / totalInvested) * 100 : 0;
    const eqPct = eqInvested > 0 ? (eqPnl / eqInvested) * 100 : 0;
    const openMtm = Number(summary?.unrealized_pnl || 0);
    const openMtmPct = totalInvested > 0 ? (openMtm / totalInvested) * 100 : 0;

    return {
      totalInvested,
      totalPnl,
      currentValue,
      overallPct,
      eqInvested,
      eqPnl,
      eqPct,
      derivInvested,
      derivPnl,
      openMtm,
      openMtmPct
    };
  }, [equityTrades, derivativeTrades, summary]);

  const maskVal = (formatted) => (hideValues ? '••••••' : formatted);

  const renderMobileTradeCards = (list) => (
    <div className="bg-white rounded-2xl border border-slate-200/90 divide-y divide-slate-100 px-3.5 shadow-2xs">
      {list.length === 0 ? (
        <div className="py-10 text-center text-xs text-slate-400">
          No positions or trades in this segment yet.
        </div>
      ) : (
        list.map((t) => {
          const isBuy = t.side === 'BUY';
          const { invested, currentValue, livePrice, pnl, pnlPercent } = getTradeValuation(t);
          const up = pnl >= 0;
          return (
            <div key={`m-pf-${t.id}`} className="py-3.5 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9.5px] font-extrabold ${
                        isBuy
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {t.side}
                    </span>
                    <span className="font-extrabold text-sm text-navy-950 truncate">{t.symbol}</span>
                    <span className="px-1.5 py-0.5 rounded text-[9.5px] font-bold bg-slate-100 text-slate-700">
                      {t.exchange}
                    </span>
                    {t.order_type === 'LIMIT' && (
                      <span className="px-1.5 py-0.5 rounded text-[9.5px] font-bold bg-blue-50 text-finblue-700 border border-blue-200">
                        LIMIT
                      </span>
                    )}
                  </div>
                  <p className="text-[10.5px] text-slate-500 mt-0.5 truncate">
                    {t.contract_name} · Qty: {t.quantity}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className={`text-sm font-extrabold tabular-nums ${up ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {maskVal(formatINR(pnl, true))}
                  </p>
                  <span className={`text-[10px] font-bold tabular-nums block ${up ? 'text-emerald-600' : 'text-rose-600'}`}>
                    ({formatPct(pnlPercent)})
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[10.5px] text-slate-500 tabular-nums pt-1">
                <span>Buy: <strong className="text-slate-700">{formatINR(t.entry_price)}</strong></span>
                <span className="text-right inline-flex items-center justify-end gap-1">
                  {t.status === 'OPEN' && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />}
                  LTP: <strong className="text-slate-700">{formatINR(livePrice)}</strong>
                </span>
                <span>Invested: <strong className="text-slate-700">{maskVal(formatINR(invested))}</strong></span>
                <span className="text-right">Current: <strong className="text-slate-700">{maskVal(formatINR(currentValue))}</strong></span>
              </div>
            </div>
          );
        })
      )}
    </div>
  );

  return (
    <div className="space-y-5 md:space-y-6 max-w-7xl mx-auto">
      {/* Mobile-Only Holdings / Portfolio View (< md, matches reference screenshot) */}
      <div className="md:hidden space-y-4">
        {/* Top Holdings Title & Category Tabs */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h1 className="text-lg font-extrabold text-navy-950 tracking-tight">Holdings</h1>
            <Link
              to="/dashboard/markets"
              className="text-[11px] font-bold text-[#0D52F4] inline-flex items-center gap-1"
            >
              Explore Markets <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          <div className="flex items-center gap-4 overflow-x-auto no-scrollbar border-b border-slate-200/90">
            {[
              { id: 'OVERVIEW', label: 'Overview' },
              { id: 'EQUITY', label: 'Equity' },
              { id: 'MUTUAL_FUNDS', label: 'Mutual Funds' },
              { id: 'BONDS', label: 'Bonds' },
              { id: 'INVESTMENT_PICKS', label: 'Investment Picks' }
            ].map((tab) => {
              const active = mobilePortfolioTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMobilePortfolioTab(tab.id)}
                  className={`relative pb-2.5 text-xs font-bold whitespace-nowrap transition-colors ${
                    active ? 'text-[#0D52F4]' : 'text-slate-500 hover:text-navy-950'
                  }`}
                >
                  {tab.label}
                  {active && (
                    <span className="absolute bottom-0 inset-x-0 h-[2.5px] rounded-full bg-[#0D52F4]" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Hero Portfolio Value Card */}
        <div className="bg-gradient-to-br from-[#070E1D] via-[#0B1528] to-[#172C5C] text-white rounded-2xl p-4 shadow-lg border border-finblue-500/25 space-y-3.5">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xl font-extrabold tracking-tight tabular-nums">
                {maskVal(formatINR(portfolioStats.currentValue))}
              </span>
              <button
                type="button"
                onClick={() => setHideValues((prev) => !prev)}
                className="p-1 rounded-full text-slate-300 hover:text-white hover:bg-white/10"
                aria-label={hideValues ? 'Show values' : 'Hide values'}
              >
                {hideValues ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <div className="flex items-center gap-1.5 text-xs font-bold mt-1 tabular-nums">
              {portfolioStats.totalPnl >= 0 ? (
                <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <TrendingDown className="w-3.5 h-3.5 text-rose-400" />
              )}
              <span className="text-slate-300">
                {portfolioStats.totalPnl >= 0 ? 'Overall Gain' : 'Overall Loss'}
              </span>
              <span className={portfolioStats.totalPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                {maskVal(formatINR(portfolioStats.totalPnl, true))} ({portfolioStats.overallPct >= 0 ? '+' : ''}{portfolioStats.overallPct.toFixed(2)}%)
              </span>
            </div>
          </div>

          <div className="pt-3 border-t border-white/10 flex items-end justify-between gap-2 text-xs">
            <div>
              <span className="text-[10.5px] text-slate-300 block">Invested Value</span>
              <span className="text-sm font-extrabold tabular-nums mt-0.5 block">
                {maskVal(formatINR(portfolioStats.totalInvested))}
              </span>
            </div>
            <div className="text-right">
              <span className="text-[10.5px] text-slate-300 block">
                {portfolioStats.openMtm >= 0 ? "↑ Open MTM Gain" : "↓ Open MTM Loss"}
              </span>
              <span
                className={`text-xs font-extrabold tabular-nums mt-0.5 block ${
                  portfolioStats.openMtm >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {maskVal(formatINR(portfolioStats.openMtm, true))} ({portfolioStats.openMtmPct >= 0 ? '+' : ''}{portfolioStats.openMtmPct.toFixed(2)}%)
              </span>
            </div>
          </div>
        </div>

        {/* Tab Body */}
        {mobilePortfolioTab === 'OVERVIEW' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1 text-[11px] font-bold text-slate-500">
              <span>Assets</span>
              <span>Overall Gain/Loss</span>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/90 divide-y divide-slate-100 shadow-2xs overflow-hidden">
              {/* Equity Row */}
              <button
                type="button"
                onClick={() => setMobilePortfolioTab('EQUITY')}
                className="w-full text-left px-4 py-3.5 flex items-center justify-between gap-2 active:bg-slate-50 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#0D52F4] flex items-center justify-center shrink-0">
                    <TrendingUp className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-extrabold text-navy-950 block uppercase">Equity</span>
                    <span className="text-[11px] text-slate-500 block tabular-nums">
                      Invested Value {maskVal(formatINR(portfolioStats.eqInvested))}
                    </span>
                  </div>
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <span
                    className={`text-xs font-extrabold block ${
                      portfolioStats.eqPnl >= 0 ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {maskVal(formatINR(portfolioStats.eqPnl, true))}
                  </span>
                  <span
                    className={`text-[10.5px] font-bold block ${
                      portfolioStats.eqPct >= 0 ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {portfolioStats.eqPct >= 0 ? '+' : ''}{portfolioStats.eqPct.toFixed(2)}%
                  </span>
                </div>
              </button>

              {/* Mutual Funds Row */}
              <div className="px-4 py-3.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                    <Wallet className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-extrabold text-navy-950 block uppercase">Mutual Funds</span>
                    <span className="text-[11px] text-slate-500 block">Start SIPs with just ₹500</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobilePortfolioTab('MUTUAL_FUNDS')}
                  className="shrink-0 px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50/60 text-[#0D52F4] text-[10.5px] font-extrabold uppercase"
                >
                  Invest Now
                </button>
              </div>

              {/* Bonds Row */}
              <div className="px-4 py-3.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-extrabold text-navy-950 block uppercase">Bonds</span>
                    <span className="text-[11px] text-slate-500 block">Start investing in Bonds</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobilePortfolioTab('BONDS')}
                  className="shrink-0 px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50/60 text-[#0D52F4] text-[10.5px] font-extrabold uppercase"
                >
                  Invest Now
                </button>
              </div>

              {/* MTF Borrowing Row */}
              <div className="px-4 py-3.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-slate-100 text-navy-950 flex items-center justify-center shrink-0">
                    <Percent className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-extrabold text-navy-950 block">MTF Borrowing</span>
                    <span className="text-[11px] text-slate-500 block">Maximize your gains by 4x</span>
                  </div>
                </div>
                <Link
                  to="/dashboard/profile"
                  className="shrink-0 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-navy-950 text-[10.5px] font-extrabold uppercase"
                >
                  Get Started
                </Link>
              </div>
            </div>

            {/* Active SIPs Card */}
            <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold text-navy-950">Active SIPs</h3>
                <button
                  type="button"
                  onClick={() => setMobilePortfolioTab('MUTUAL_FUNDS')}
                  className="text-[10.5px] font-bold text-[#0D52F4]"
                >
                  Manage
                </button>
              </div>
              <button
                type="button"
                onClick={() => setMobilePortfolioTab('MUTUAL_FUNDS')}
                className="w-full text-left flex items-center justify-between gap-2 pt-1 active:opacity-80"
              >
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-extrabold text-navy-950">
                      {equityTrades[0]?.symbol || 'NIFTYBEES'}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[9.5px] font-bold text-slate-600 uppercase">
                      Monthly
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Next SIP Date: <strong className="text-slate-700">21st Every Month</strong>
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            </div>

            {/* GrowSmart Tools (3x2 Grid) */}
            <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs space-y-3">
              <h3 className="text-xs font-extrabold text-navy-950">GrowSmart Tools</h3>
              <div className="grid grid-cols-3 gap-2">
                {[
                  {
                    label: 'Buy Back',
                    icon: RefreshCw,
                    tone: 'bg-blue-50 text-[#0D52F4]',
                    to: '/contact?subject=Buy+Back+Order+Desk'
                  },
                  {
                    label: 'Edit Buy Price',
                    icon: Edit3,
                    tone: 'bg-indigo-50 text-indigo-600',
                    to: '/contact?subject=Avg+Buy+Price+Modification'
                  },
                  {
                    label: 'Profit & Loss',
                    icon: BarChart3,
                    tone: 'bg-emerald-50 text-emerald-600',
                    to: '/dashboard/reports'
                  },
                  {
                    label: 'Tax & Ledger',
                    icon: FileSpreadsheet,
                    tone: 'bg-amber-50 text-amber-600',
                    to: '/dashboard/reports'
                  },
                  {
                    label: 'Trades & Charges',
                    icon: Receipt,
                    tone: 'bg-slate-100 text-navy-950',
                    to: '/dashboard/reports'
                  },
                  {
                    label: 'Stock SIP',
                    icon: Sprout,
                    tone: 'bg-emerald-50 text-emerald-600',
                    onClick: () => setMobilePortfolioTab('MUTUAL_FUNDS')
                  }
                ].map((tool) => {
                  const Icon = tool.icon;
                  const cardCls =
                    'flex flex-col items-center justify-center gap-2 p-3 rounded-xl bg-slate-50/80 border border-slate-200/70 text-center active:scale-[0.97] transition-transform';
                  const inner = (
                    <>
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${tool.tone}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className="text-[10.5px] font-bold text-navy-950 leading-tight">{tool.label}</span>
                    </>
                  );
                  return tool.onClick ? (
                    <button key={tool.label} type="button" onClick={tool.onClick} className={cardCls}>
                      {inner}
                    </button>
                  ) : (
                    <Link key={tool.label} to={tool.to} className={cardCls}>
                      {inner}
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {mobilePortfolioTab === 'EQUITY' && renderMobileTradeCards(equityTrades)}

        {mobilePortfolioTab === 'INVESTMENT_PICKS' && (
          <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-navy-950">Investment Picks</h3>
                <p className="text-[11px] text-slate-500">Curated high-conviction ideas &amp; analyst picks</p>
              </div>
              <Link to="/dashboard/markets" className="text-[11px] font-bold text-[#0D52F4] inline-flex items-center gap-0.5">
                All <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              {[
                { name: 'Large Cap Leaders Basket', tag: 'Low Risk · Core Equity', horizon: '12–24M' },
                { name: 'Banking & Financials Momentum', tag: 'Medium Risk · Sectoral', horizon: '6–12M' },
                { name: 'Bluechip Dividend Compounders', tag: 'Steady Yield · Value', horizon: '24M+' }
              ].map((pick) => (
                <div key={pick.name} className="py-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-navy-950">{pick.name}</p>
                    <p className="text-[10.5px] text-slate-500">
                      {pick.tag} · <span className="text-emerald-600 font-bold">{pick.horizon}</span>
                    </p>
                  </div>
                  <Link
                    to="/dashboard/markets"
                    className="px-3 py-1.5 rounded-lg bg-[#0D52F4] text-white text-[10.5px] font-bold shrink-0"
                  >
                    Explore
                  </Link>
                </div>
              ))}
            </div>
          </div>
        )}

        {mobilePortfolioTab === 'MUTUAL_FUNDS' && (
          <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-navy-950">Curated Mutual Funds &amp; SIPs</h3>
                <p className="text-[11px] text-slate-500">Start systematic wealth building from ₹500/mo</p>
              </div>
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              {[
                { name: 'Nifty 50 Index Direct Growth', cat: 'Large Cap · Min ₹500', cagr: '14.8% 3Y' },
                { name: 'Flexi Cap Opportunities Fund', cat: 'Flexi Cap · Min ₹1,000', cagr: '18.2% 3Y' },
                { name: 'Midcap Growth Direct Plan', cat: 'Mid Cap · Min ₹500', cagr: '22.4% 3Y' }
              ].map((mf) => (
                <div key={mf.name} className="py-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-navy-950">{mf.name}</p>
                    <p className="text-[10.5px] text-slate-500">{mf.cat} · <span className="text-emerald-600 font-bold">{mf.cagr}</span></p>
                  </div>
                  <Link
                    to={`/contact?subject=Mutual+Fund+SIP+-+${encodeURIComponent(mf.name)}`}
                    className="px-3 py-1.5 rounded-lg bg-[#0D52F4] text-white text-[10.5px] font-bold shrink-0"
                  >
                    Start SIP
                  </Link>
                </div>
              ))}
            </div>
          </div>
        )}

        {mobilePortfolioTab === 'BONDS' && (
          <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs space-y-3">
            <div>
              <h3 className="text-sm font-extrabold text-navy-950">Fixed Income &amp; Bonds</h3>
              <p className="text-[11px] text-slate-500">High-rated Government &amp; Corporate Bonds</p>
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              {[
                { name: 'RBI Floating Rate Savings Bond', cat: 'Sovereign · 7Y Lock-in', yield: '8.05% p.a.' },
                { name: 'AAA PSU Tax-Free Bonds', cat: 'AAA Rated · Semi-Annual', yield: '7.45% p.a.' },
                { name: 'Senior Secured Corporate Bond', cat: 'AA+ Rated · 24M Tenure', yield: '9.20% p.a.' }
              ].map((b) => (
                <div key={b.name} className="py-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-navy-950">{b.name}</p>
                    <p className="text-[10.5px] text-slate-500">{b.cat} · <span className="text-emerald-600 font-bold">{b.yield}</span></p>
                  </div>
                  <Link
                    to={`/contact?subject=Bond+Investment+-+${encodeURIComponent(b.name)}`}
                    className="px-3 py-1.5 rounded-lg bg-[#0D52F4] text-white text-[10.5px] font-bold shrink-0"
                  >
                    Invest
                  </Link>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Desktop View (>= md unchanged) */}
      <div className="hidden md:block space-y-6">
      {/* Info Banner: Admin places trades for client */}
      <div className="bg-gradient-to-r from-[#070E1D] via-[#0B1528] to-[#172C5C] text-white rounded-2xl p-4 sm:p-5 shadow-md border border-finblue-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-emerald-400 shrink-0 mt-0.5">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-extrabold tracking-tight">
              My Trades &amp; Positions (Equity, F&amp;O &amp; MCX)
            </h1>
            <p className="text-xs text-slate-300 mt-0.5">
              All trades across NSE Equity, NFO Future &amp; Options, and MCX Options &amp; Futures are placed and managed by the GrowSmart Broker Desk.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => fetchMyTrades({ silent: true })}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold border border-white/15 transition-colors"
            title="Refresh live trades & LTP"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Live</span>
          </button>
          <button
            type="button"
            onClick={() => openEnquiry(null, 'BUY')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-finblue-600 hover:bg-finblue-500 text-white text-xs font-bold shadow-sm transition-colors shrink-0"
          >
            <span>Request Trade via Broker</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Trades</p>
          <p className="text-xl font-extrabold text-navy-950 mt-1 tabular-nums">{summary?.total_trades || 0}</p>
          <span className="text-[11px] text-slate-500">Broker executed</span>
        </div>

        <button
          type="button"
          onClick={() => setPositionTab('OPEN_POSITION')}
          className="text-left bg-white p-4 rounded-2xl border border-amber-200 hover:border-amber-400 shadow-2xs transition-all"
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700">Open Positions</p>
          <p className="text-xl font-extrabold text-amber-600 mt-1 tabular-nums">{summary?.open_positions_count || 0}</p>
          <span className="text-[11px] text-slate-500">Active positions</span>
        </button>

        <button
          type="button"
          onClick={() => setPositionTab('HOLDING')}
          className="text-left bg-white p-4 rounded-2xl border border-blue-200 hover:border-finblue-400 shadow-2xs transition-all"
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-finblue-700">Holding Positions</p>
          <p className="text-xl font-extrabold text-finblue-600 mt-1 tabular-nums">{summary?.holding_positions_count || 0}</p>
          <span className="text-[11px] text-slate-500">MCX &amp; Equity holdings</span>
        </button>

        <div className="bg-white p-4 rounded-2xl border border-indigo-200 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">MCX &amp; F&amp;O</p>
          <p className="text-xl font-extrabold text-indigo-600 mt-1 tabular-nums">
            {(summary?.mcx_trades || 0) + (summary?.fno_trades || 0) > 0
              ? `${summary?.mcx_trades || 0} MCX · ${summary?.fno_trades || 0} F&O`
              : '0'}
          </p>
          <span className="text-[11px] text-slate-500">Options &amp; Futures</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Open MTM P&amp;L</p>
          <p
            className={`text-xl font-extrabold mt-1 tabular-nums ${
              (summary?.unrealized_pnl || 0) >= 0 ? 'text-emerald-600' : 'text-rose-600'
            }`}
          >
            {formatINR(summary?.unrealized_pnl || 0, true)}
          </p>
          <span className="text-[11px] text-slate-500">Unrealized</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-emerald-200 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Account Net Profit</p>
          <p
            className={`text-xl font-extrabold mt-1 tabular-nums ${
              (summary?.account_net_profit || 0) >= 0 ? 'text-emerald-600' : 'text-rose-600'
            }`}
          >
            {formatINR(summary?.account_net_profit || 0, true)}
          </p>
          <span className="text-[11px] text-slate-500">Settled P&amp;L</span>
        </div>
      </div>

      {/* Live Portfolio & Holdings Summary */}
      {(() => {
        const isHoldingView = positionTab === 'HOLDING';
        const totalInv = isHoldingView
          ? Number(summary?.holding_invested ?? portfolioStats.totalInvested ?? 0)
          : Number(summary?.open_invested ?? portfolioStats.totalInvested ?? 0);
        const totalCurr = isHoldingView
          ? Number(summary?.holding_current_value ?? portfolioStats.currentValue ?? 0)
          : Number(summary?.open_current_value ?? portfolioStats.currentValue ?? 0);
        const totalPnl = isHoldingView
          ? Number(summary?.holding_pnl ?? 0)
          : Number(summary?.unrealized_pnl ?? 0);
        const totalPct = isHoldingView
          ? Number(summary?.holding_pnl_pct ?? (totalInv > 0 ? (totalPnl / totalInv) * 100 : 0))
          : Number(summary?.unrealized_pnl_pct ?? (totalInv > 0 ? (totalPnl / totalInv) * 100 : 0));
        const isUp = totalPnl >= 0;

        return (
          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-extrabold text-navy-950">
                  {isHoldingView ? 'Holdings Portfolio Summary' : 'Live Portfolio Summary (All Open Trades)'}
                </h2>
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  {streamConnected ? 'LIVE STREAM' : 'LIVE'}
                </span>
              </div>
              {!isHoldingView && (summary?.holding_positions_count || 0) > 0 && (
                <button
                  type="button"
                  onClick={() => setPositionTab('HOLDING')}
                  className="text-xs font-bold text-slate-600 hover:text-navy-950 inline-flex items-center gap-1.5 bg-slate-50 px-3 py-1 rounded-lg border border-slate-200/80 transition-colors"
                >
                  <span>Holdings Only ({summary.holding_positions_count}):</span>
                  <span className={`tabular-nums font-extrabold ${(summary?.holding_pnl || 0) >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {formatINR(summary?.holding_pnl || 0, true)} ({formatPct(summary?.holding_pnl_pct || 0)})
                  </span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Investment</p>
                <p className="text-xl sm:text-2xl font-extrabold text-navy-950 mt-1 tabular-nums">
                  {formatINR(totalInv)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Current Value</p>
                <p className="text-xl sm:text-2xl font-extrabold text-navy-950 mt-1 tabular-nums">
                  {formatINR(totalCurr)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  {isHoldingView ? 'Total Holdings Profit / Loss' : 'Total Unrealized Profit / Loss'}
                </p>
                <div className={`flex items-center gap-2 mt-1 tabular-nums ${isUp ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {isUp ? <TrendingUp className="w-5 h-5 shrink-0" /> : <TrendingDown className="w-5 h-5 shrink-0" />}
                  <span className="text-xl sm:text-2xl font-extrabold">
                    {formatINR(totalPnl, true)}
                  </span>
                  <span className={`text-xs font-extrabold px-2 py-0.5 rounded-full ${isUp ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                    {formatPct(totalPct)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Filter & Trades Table */}
      <div className="bg-white rounded-3xl border border-slate-200/90 p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'ALL', label: "Today's Trades" },
              { id: 'OPEN_POSITION', label: 'Open Position' },
              { id: 'HOLDING', label: 'Holding Position' },
              { id: 'CLOSED', label: "Today's Closed" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPositionTab(tab.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  positionTab === tab.id
                    ? 'bg-navy-950 text-white shadow-xs'
                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <Link
            to="/dashboard/reports"
            className="text-xs font-bold text-finblue-600 hover:text-finblue-700 inline-flex items-center gap-1"
          >
            <span>Past Trades in Reports</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <CandlestickChart className="w-5 h-5 text-finblue-600" />
            <div>
              <h2 className="text-base font-extrabold text-navy-950">Tradebook &amp; Positions ({filtered.length})</h2>
              <p className="text-xs text-slate-500">Today&apos;s trades, active positions, and open holdings (past closed trades are in Reports)</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={exchangeFilter}
              onChange={(e) => setExchangeFilter(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-700 focus:outline-none"
            >
              <option value="ALL">All Exchanges</option>
              <option value="MCX">MCX (Commodities)</option>
              <option value="NFO">NFO (Future &amp; Options)</option>
              <option value="NSE">NSE Equity</option>
              <option value="BSE">BSE Equity</option>
            </select>
            <select
              value={instrumentFilter}
              onChange={(e) => setInstrumentFilter(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-700 focus:outline-none"
            >
              <option value="ALL">All Instruments</option>
              <option value="OPTIONS">Options (CE/PE)</option>
              <option value="FUTURES">Futures</option>
              <option value="EQUITY">Equity</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-slate-400 text-xs">Loading your trades...</div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center text-slate-400 text-xs space-y-1">
            <p className="font-semibold text-slate-500">No trades found for the selected filters.</p>
            <p>Trades placed by the Broker Desk will appear here automatically.</p>
          </div>
        ) : (
          <>
            {/* Mobile Trade Cards (< md — zero horizontal overflow) */}
            <div className="md:hidden divide-y divide-slate-100">
              {filtered.map((t) => {
                const isBuy = t.side === 'BUY';
                const { invested, currentValue, livePrice, pnl, pnlPercent } = getTradeValuation(t);
                const up = pnl >= 0;
                return (
                  <div key={`m-trd-${t.id}`} className="py-3.5 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9.5px] font-extrabold ${
                              isBuy
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border border-rose-200'
                            }`}
                          >
                            {t.side}
                          </span>
                          <span className="font-extrabold text-sm text-navy-950 truncate">{t.symbol}</span>
                          <span className="px-1.5 py-0.5 rounded text-[9.5px] font-bold bg-slate-100 text-slate-700">
                            {t.exchange} · {t.instrument_type}
                          </span>
                        </div>
                        <p className="text-[10.5px] text-slate-500 mt-0.5 truncate">
                          {t.contract_name}
                          {t.expiry_date ? ` · Exp: ${t.expiry_date}` : ''}
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        <p className={`text-sm font-extrabold tabular-nums ${up ? 'text-emerald-600' : 'text-rose-600'}`}>
                          {formatINR(pnl, true)}
                        </p>
                        <span className={`text-[10px] font-bold tabular-nums block ${up ? 'text-emerald-600' : 'text-rose-600'}`}>
                          ({formatPct(pnlPercent)})
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-2 bg-slate-50/90 rounded-xl p-2.5 border border-slate-100 text-[10.5px] tabular-nums">
                      <div>
                        <span className="text-[9px] text-slate-400 uppercase font-bold block">Qty</span>
                        <span className="font-bold text-navy-950">{t.quantity}</span>
                      </div>
                      <div>
                        <span className="text-[9px] text-slate-400 uppercase font-bold block">Buy Price</span>
                        <span className="font-bold text-navy-950">{formatINR(t.entry_price)}</span>
                      </div>
                      <div>
                        <span className="text-[9px] text-slate-400 uppercase font-bold block">Live LTP</span>
                        <span className="font-bold text-navy-950">{formatINR(livePrice)}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-[9px] text-slate-400 uppercase font-bold block">Current</span>
                        <span className="font-bold text-navy-950">{formatINR(currentValue)}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-slate-400">
                      <span className="font-mono font-semibold text-finblue-700">{t.trade_ref} · Inv: {formatINR(invested)}</span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-bold border ${
                          t.status === 'OPEN'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        }`}
                      >
                        {t.status === 'OPEN' ? <Clock className="w-2.5 h-2.5" /> : <CheckCircle2 className="w-2.5 h-2.5" />}
                        {t.status}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 px-3">Trade Ref</th>
                    <th className="py-2.5 px-3">Stock / Contract</th>
                    <th className="py-2.5 px-3">Side &amp; Qty</th>
                    <th className="py-2.5 px-3">Buy Price</th>
                    <th className="py-2.5 px-3">Live Price / Exit</th>
                    <th className="py-2.5 px-3">Investment</th>
                    <th className="py-2.5 px-3">Current Value</th>
                    <th className="py-2.5 px-3">Live Profit / Loss</th>
                    <th className="py-2.5 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((t) => {
                    const { invested, currentValue, livePrice, pnl, pnlPercent } = getTradeValuation(t);
                    const isUp = pnl >= 0;
                    return (
                      <tr key={t.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className="font-mono font-bold text-finblue-700 block">{t.trade_ref}</span>
                          <span className="text-[10.5px] text-slate-400">
                            {new Date(t.created_at).toLocaleDateString('en-IN')}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-extrabold text-navy-950">{t.symbol}</span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold border ${
                                t.exchange === 'MCX'
                                  ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                  : t.exchange === 'NFO'
                                  ? 'bg-blue-50 text-finblue-700 border-blue-200'
                                  : 'bg-slate-100 text-slate-700 border-slate-200'
                              }`}
                            >
                              {t.exchange} · {t.instrument_type}
                            </span>
                          </div>
                          <span className="text-[10.5px] text-slate-500 block mt-0.5">
                            {t.contract_name}
                            {t.expiry_date ? ` · Exp: ${t.expiry_date}` : ''}
                          </span>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              t.side === 'BUY'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border border-rose-200'
                            }`}
                          >
                            {t.side}
                          </span>
                          <span className="block text-[11px] font-bold text-slate-700 mt-0.5 tabular-nums">
                            {t.quantity} Qty {t.lot_size > 1 ? `(${t.lots}×${t.lot_size})` : ''}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-bold text-navy-950 tabular-nums whitespace-nowrap">
                          {formatINR(t.entry_price)}
                        </td>
                        <td className="py-3 px-3 text-slate-800 font-bold tabular-nums whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5">
                            {t.status === 'OPEN' && t.ltp_source === 'LIVE' && (
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" title="Live market price" />
                            )}
                            {formatINR(livePrice)}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-semibold text-slate-700 tabular-nums whitespace-nowrap">
                          {formatINR(invested)}
                        </td>
                        <td className="py-3 px-3 font-bold text-navy-950 tabular-nums whitespace-nowrap">
                          {formatINR(currentValue)}
                        </td>
                        <td className="py-3 px-3 font-extrabold tabular-nums whitespace-nowrap">
                          <span className={`block ${isUp ? 'text-emerald-600' : 'text-rose-600'}`}>
                            {formatINR(pnl, true)}
                          </span>
                          <span className={`text-[10.5px] font-bold ${isUp ? 'text-emerald-600' : 'text-rose-600'}`}>
                            ({formatPct(pnlPercent)})
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              t.status === 'OPEN'
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            }`}
                          >
                            {t.status === 'OPEN' ? <Clock className="w-3 h-3" /> : <CheckCircle2 className="w-3 h-3" />}
                            {t.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
      </div>
    </div>
  );
};
