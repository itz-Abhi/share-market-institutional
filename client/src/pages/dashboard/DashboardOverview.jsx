import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useEnquiryModal } from '../../context/EnquiryModalContext';
import { useToast } from '../../context/ToastContext';
import api from '../../services/api';
import { ChangeBadge, CategoryBadge } from '../../components/common/Badge';
import {
  TrendingUp, TrendingDown, Star, Inbox, ArrowRight,
  ShieldCheck, Clock, Zap, Landmark, ArrowDownLeft, ArrowUpRight,
  BadgeIndianRupee, IdCard, Eye, EyeOff, FileSpreadsheet,
  Wallet, X, ChevronRight, LayoutGrid, Search, UserCheck,
  Copy, Check, Share2, Gift
} from 'lucide-react';

const formatINR = (val) => '₹' + Math.round(Number(val) || 0).toLocaleString('en-IN');

const BRAND_ACCENTS = {
  RELIANCE: 'from-amber-500 to-yellow-600',
  TCS: 'from-blue-600 to-indigo-700',
  HDFCBANK: 'from-blue-800 to-rose-600',
  INFY: 'from-sky-600 to-blue-700',
  ICICIBANK: 'from-orange-600 to-red-700',
  SBIN: 'from-sky-500 to-blue-700',
  BHARTIARTL: 'from-red-600 to-rose-700',
  ITC: 'from-navy-950 to-blue-700',
  LT: 'from-amber-600 to-stone-700',
  TATAMOTORS: 'from-blue-700 to-slate-800',
  SUNPHARMA: 'from-orange-500 to-amber-600',
  TITAN: 'from-slate-800 to-amber-600',
  WIPRO: 'from-indigo-600 to-emerald-600',
  HCLTECH: 'from-blue-600 to-cyan-600',
  BAJFINANCE: 'from-blue-700 to-sky-600',
  MARUTI: 'from-red-600 to-blue-800',
  AXISBANK: 'from-rose-800 to-pink-700',
  KOTAKBANK: 'from-red-700 to-blue-900',
  HAL: 'from-sky-700 to-indigo-900',
  BEL: 'from-blue-700 to-teal-700',
  NTPC: 'from-emerald-600 to-blue-700',
  SUZLON: 'from-emerald-500 to-teal-700',
  ETERNAL: 'from-rose-600 to-red-700',
  ZOMATO: 'from-rose-600 to-red-700'
};

const LOGO_BADGE_COLORS = [
  'from-blue-600 to-indigo-700',
  'from-emerald-600 to-teal-700',
  'from-violet-600 to-purple-700',
  'from-amber-600 to-orange-700',
  'from-rose-600 to-pink-700',
  'from-cyan-600 to-blue-700',
  'from-navy-950 to-finblue-600'
];

const COMPANY_DOMAINS = {
  RELIANCE: 'ril.com',
  TCS: 'tcs.com',
  HDFCBANK: 'hdfcbank.com',
  INFY: 'infosys.com',
  ICICIBANK: 'icicibank.com',
  SBIN: 'sbi.co.in',
  BHARTIARTL: 'airtel.in',
  ITC: 'itcportal.com',
  LT: 'larsentoubro.com',
  TATAMOTORS: 'tatamotors.com',
  SUNPHARMA: 'sunpharma.com',
  CIPLA: 'cipla.com',
  TITAN: 'titan.co.in',
  WIPRO: 'wipro.com',
  HCLTECH: 'hcltech.com',
  BAJFINANCE: 'bajajfinserv.in',
  BAJAJFINSV: 'bajajfinserv.in',
  MARUTI: 'marutisuzuki.com',
  AXISBANK: 'axisbank.com',
  KOTAKBANK: 'kotak.com',
  HAL: 'hal-india.co.in',
  BEL: 'bel-india.in',
  NTPC: 'ntpc.co.in',
  SUZLON: 'suzlon.com',
  ETERNAL: 'zomato.com',
  ZOMATO: 'zomato.com',
  PERSISTENT: 'persistent.com',
  ASIANPAINT: 'asianpaints.com',
  ULTRACEMCO: 'ultratechcement.com',
  NESTLEIND: 'nestle.in',
  ONGC: 'ongcindia.com',
  POWERGRID: 'powergrid.in',
  ADANIENT: 'adani.com',
  ADANIPORTS: 'adaniports.com',
  JSWSTEEL: 'jsw.in',
  TATASTEEL: 'tatasteel.com',
  MM: 'mahindra.com',
  DRREDDY: 'drreddys.com',
  COALINDIA: 'coalindia.in',
  INDUSINDBK: 'indusind.com',
  TECHM: 'techmahindra.com',
  HINDUNILVR: 'hul.co.in',
  BAJAJAUTO: 'bajajauto.com',
  EICHERMOT: 'eichermotors.com',
  HEROMOTOCO: 'heromotocorp.com',
  BPCL: 'bharatpetroleum.in',
  IOC: 'iocl.com',
  DIVISLAB: 'divislabs.com',
  APOLLOHOSP: 'apollohospitals.com',
  TRENT: 'trentlimited.com',
  DMART: 'dmartindia.com',
  PAYTM: 'paytm.com',
  NYKAA: 'nykaa.com',
  POLYCAB: 'polycab.com',
  DIXON: 'dixoninfo.com',
  IRCTC: 'irctc.co.in',
  COFORGE: 'coforge.com',
  KPITTECH: 'kpit.com',
  INDIGO: 'goindigo.in',
  IREDA: 'ireda.in',
  CGPOWER: 'cgglobal.com',
  TATATECH: 'tatatechnologies.com',
  VEDL: 'vedantalimited.com',
  HINDALCO: 'hindalco.com',
  GAIL: 'gailonline.com',
  BHEL: 'bhel.com',
  SAIL: 'sail.co.in',
  PNB: 'pnbindia.in',
  BANKBARODA: 'bankofbaroda.in',
  CANBK: 'canarabank.com',
  YESBANK: 'yesbank.in',
  IDFCFIRSTB: 'idfcfirstbank.com',
  IDEA: 'myvi.in',
  NHPC: 'nhpcindia.com',
  PFC: 'pfcindia.com',
  RECLTD: 'recindia.nic.in',
  DLF: 'dlf.in',
  GODREJCP: 'godrejcp.com',
  DABUR: 'dabur.com',
  MARICO: 'marico.com',
  BRITANNIA: 'britannia.co.in',
  LTIM: 'ltimindtree.com',
  MPHASIS: 'mphasis.com'
};

const hasCompanyLogo = (symbol = '') =>
  Boolean(COMPANY_DOMAINS[String(symbol || '').toUpperCase().replace(/[^A-Z0-9]/g, '')]);

const StockLogo = ({ symbol = '', className = 'w-9 h-9' }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const cleanSym = String(symbol || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const colorIdx = cleanSym.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % LOGO_BADGE_COLORS.length;
  const gradient = BRAND_ACCENTS[cleanSym] || LOGO_BADGE_COLORS[colorIdx];
  const shortLabel = cleanSym.length <= 4 ? cleanSym : cleanSym.slice(0, 3);
  const logoUrl = cleanSym ? `/api/stocks/logo/${encodeURIComponent(cleanSym)}` : null;

  return (
    <div className={`${className} rounded-full bg-white border border-slate-200/90 p-[2px] flex items-center justify-center shrink-0 shadow-2xs overflow-hidden`}>
      {logoUrl && !imgFailed ? (
        <img
          src={logoUrl}
          alt={cleanSym || 'Stock'}
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="w-full h-full rounded-full object-contain bg-white p-0.5"
        />
      ) : (
        <div className={`w-full h-full rounded-full bg-gradient-to-br ${gradient} text-white flex items-center justify-center font-black text-[9.5px] tracking-tighter leading-none`}>
          {shortLabel || 'STK'}
        </div>
      )}
    </div>
  );
};

const maskAccountNumber = (acc) => {
  if (!acc) return 'Not Linked';
  const clean = String(acc);
  if (clean.length <= 4) return clean;
  return '•••• •••• ' + clean.slice(-4);
};

export const DashboardOverview = () => {
  const { user } = useAuth();
  const { openEnquiry } = useEnquiryModal();

  const [watchlist, setWatchlist] = useState([]);
  const [myEnquiries, setMyEnquiries] = useState([]);
  const [featuredStocks, setFeaturedStocks] = useState([]);
  const [marketIndices, setMarketIndices] = useState([]);
  const [marketTab, setMarketTab] = useState('TRENDING');
  const [moversTab, setMoversTab] = useState('GAINERS'); // 'GAINERS' | 'LOSERS'
  const [moversCap, setMoversCap] = useState('ALL'); // 'ALL' | 'Large Cap' | 'Mid Cap' | 'Small Cap'
  const [mobileCategory, setMobileCategory] = useState('STOCKS');
  const [mobileSearch, setMobileSearch] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchingStocks, setSearchingStocks] = useState(false);
  const [productsOpen, setProductsOpen] = useState(false);
  const [portalPromos, setPortalPromos] = useState([]);
  const [portalInsights, setPortalInsights] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAccountNumber, setShowAccountNumber] = useState(false);
  const [showDematNumber, setShowDematNumber] = useState(false);
  const [walletOpen, setWalletOpen] = useState(false);
  const [referOpen, setReferOpen] = useState(false);
  const [copiedRefField, setCopiedRefField] = useState('');
  const { addToast } = useToast();
  const [balanceSummary, setBalanceSummary] = useState(null);
  const [fundTransactions, setFundTransactions] = useState([]);
  const [clientTrades, setClientTrades] = useState([]);

  const bank = user?.banking_details || {};
  const demat = user?.demat_details || {};
  const netProfit = Number(user?.net_profit || 0);
  const displayDpName = demat.dp_name ? String(demat.dp_name).replace(/FINVEXA/gi, 'GrowSmart') : '';
  const isKycLocked = Boolean(
    user?.kyc_documents?.pan_card ||
    /^(Active|Verified|Approved|KYC Submitted|Pending Verification)/i.test(String(user?.demat_status || ''))
  );

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);
        const [wlRes, enqRes, stRes, idxRes, feedRes, fundsRes, tradesRes] = await Promise.all([
          api.get('/watchlist'),
          api.get('/enquiries/my'),
          api.get('/stocks?limit=100'),
          api.get('/stocks/indices').catch(() => null),
          api.get('/users/portal-feed').catch(() => null),
          api.get('/funds/my').catch(() => null),
          api.get('/trades/my').catch(() => null),
        ]);

        if (wlRes.success && wlRes.data?.items) setWatchlist(wlRes.data.items);
        if (enqRes.success && enqRes.data?.enquiries) setMyEnquiries(enqRes.data.enquiries);
        if (stRes.success && stRes.data?.stocks) setFeaturedStocks(stRes.data.stocks);
        if (idxRes?.success && Array.isArray(idxRes.data?.indices)) setMarketIndices(idxRes.data.indices);
        if (feedRes?.success && feedRes.data) {
          setPortalPromos(feedRes.data.promotions || []);
          setPortalInsights(feedRes.data.insights || []);
        }
        if (fundsRes?.success && fundsRes.data?.balanceSummary) {
          setBalanceSummary(fundsRes.data.balanceSummary);
        }
        if (fundsRes?.success && Array.isArray(fundsRes.data?.transactions)) {
          setFundTransactions(fundsRes.data.transactions);
        }
        if (tradesRes?.success && Array.isArray(tradesRes.data?.trades)) {
          setClientTrades(tradesRes.data.trades);
        }
      } catch (err) {
        console.error('Failed to load dashboard data:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  // Mobile-only live ticker auto-refresh (Angel One / Groww style live price movement)
  const prevTickerPricesRef = useRef({});
  const [tickerFlash, setTickerFlash] = useState({});

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const pollLiveTicker = async () => {
      if (!mq.matches) return;
      try {
        const [idxRes, stRes] = await Promise.all([
          api.get('/stocks/indices').catch(() => null),
          api.get('/stocks?limit=15').catch(() => null)
        ]);
        const flashes = {};
        if (idxRes?.success && Array.isArray(idxRes.data?.indices)) {
          idxRes.data.indices.forEach((idx) => {
            const key = `idx-${idx.key || idx.name}`;
            const nextVal = Number(idx.value || 0);
            const prevVal = prevTickerPricesRef.current[key];
            if (prevVal !== undefined && nextVal !== prevVal) {
              flashes[key] = nextVal > prevVal ? 'up' : 'down';
            }
            prevTickerPricesRef.current[key] = nextVal;
          });
          setMarketIndices(idxRes.data.indices);
        }
        if (stRes?.success && Array.isArray(stRes.data?.stocks)) {
          const updatedMap = new Map(stRes.data.stocks.map((s) => [s.id, s]));
          stRes.data.stocks.forEach((s) => {
            const key = `stk-${s.id}`;
            const nextVal = Number(s.current_price || 0);
            const prevVal = prevTickerPricesRef.current[key];
            if (prevVal !== undefined && nextVal !== prevVal) {
              flashes[key] = nextVal > prevVal ? 'up' : 'down';
            }
            prevTickerPricesRef.current[key] = nextVal;
          });
          setFeaturedStocks((prev) =>
            prev.map((item) => (updatedMap.has(item.id) ? { ...item, ...updatedMap.get(item.id) } : item))
          );
        }
        if (Object.keys(flashes).length > 0) {
          setTickerFlash(flashes);
          setTimeout(() => setTickerFlash({}), 1200);
        }
      } catch {
        // ignore transient polling error
      }
    };

    const interval = setInterval(pollLiveTicker, 10000);
    return () => clearInterval(interval);
  }, []);

  // Real-time Yahoo Finance SSE stream for Overview stocks, benchmark indices & ticker bar
  const overviewSymbolsKey = [
    ...marketIndices.map((idx) => String(idx?.key || '').trim().toUpperCase()).filter(Boolean),
    ...featuredStocks
      .map((s) => String(s?.symbol || '').trim().toUpperCase())
      .filter(Boolean)
      .slice(0, 40),
  ]
    .filter((v, i, a) => a.indexOf(v) === i)
    .sort()
    .join(',');

  useEffect(() => {
    if (!overviewSymbolsKey) return;
    const baseUrl = import.meta.env.VITE_API_BASE_URL || '/api';
    const es = new EventSource(`${baseUrl}/stocks/stream?symbols=${encodeURIComponent(overviewSymbolsKey)}`);

    const handleTick = (e) => {
      try {
        const tick = JSON.parse(e.data);
        const sym = String(tick?.symbol || '').trim().toUpperCase();
        const nextPrice = Number(tick?.price);
        if (!sym || !Number.isFinite(nextPrice) || nextPrice <= 0) return;

        setMarketIndices((prev) =>
          prev.map((idx) => {
            if (String(idx.key || '').trim().toUpperCase() !== sym) return idx;
            const key = `idx-${idx.key || idx.name}`;
            const prevVal = prevTickerPricesRef.current[key];
            if (prevVal !== undefined && nextPrice !== prevVal) {
              const dir = nextPrice > prevVal ? 'up' : 'down';
              setTickerFlash((f) => ({ ...f, [key]: dir }));
              setTimeout(() => {
                setTickerFlash((f) => {
                  const copy = { ...f };
                  delete copy[key];
                  return copy;
                });
              }, 1000);
            }
            prevTickerPricesRef.current[key] = nextPrice;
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
              value: Number(nextPrice.toFixed(2)),
              change,
              changePercent,
              isPositive: change >= 0,
              source: 'LIVE',
            };
          })
        );

        setFeaturedStocks((prev) =>
          prev.map((item) => {
            if (String(item.symbol || '').trim().toUpperCase() !== sym) return item;
            const key = `stk-${item.id}`;
            const prevVal = prevTickerPricesRef.current[key];
            if (prevVal !== undefined && nextPrice !== prevVal) {
              const dir = nextPrice > prevVal ? 'up' : 'down';
              setTickerFlash((f) => ({ ...f, [key]: dir }));
              setTimeout(() => {
                setTickerFlash((f) => {
                  const copy = { ...f };
                  delete copy[key];
                  return copy;
                });
              }, 1000);
            }
            prevTickerPricesRef.current[key] = nextPrice;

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
              data_source: 'LIVE'
            };
          })
        );
      } catch {
        // ignore malformed tick
      }
    };

    es.addEventListener('tick', handleTick);
    return () => {
      es.removeEventListener('tick', handleTick);
      es.close();
    };
  }, [overviewSymbolsKey]);

  // Live sync for admin-placed trades and wallet balance across desktop & mobile
  useEffect(() => {
    const syncLivePortfolio = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const [fundsRes, tradesRes] = await Promise.all([
          api.get('/funds/my').catch(() => null),
          api.get('/trades/my').catch(() => null),
        ]);
        if (fundsRes?.success && fundsRes.data?.balanceSummary) {
          setBalanceSummary(fundsRes.data.balanceSummary);
        }
        if (fundsRes?.success && Array.isArray(fundsRes.data?.transactions)) {
          setFundTransactions(fundsRes.data.transactions);
        }
        if (tradesRes?.success && Array.isArray(tradesRes.data?.trades)) {
          setClientTrades(tradesRes.data.trades);
        }
      } catch {
        // ignore transient polling error
      }
    };

    const intervalId = setInterval(syncLivePortfolio, 5000);
    window.addEventListener('focus', syncLivePortfolio);
    document.addEventListener('visibilitychange', syncLivePortfolio);
    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', syncLivePortfolio);
      document.removeEventListener('visibilitychange', syncLivePortfolio);
    };
  }, []);

  useEffect(() => {
    const q = mobileSearch.trim();
    if (!q) {
      setSearchResults([]);
      setSearchingStocks(false);
      return undefined;
    }
    let active = true;
    setSearchingStocks(true);
    const timer = setTimeout(() => {
      api
        .get(`/stocks/search?q=${encodeURIComponent(q)}`)
        .then((res) => {
          if (!active) return;
          const items = res?.data?.results || res?.data?.stocks || res?.data?.items || res?.data || [];
          setSearchResults(Array.isArray(items) ? items.slice(0, 8) : []);
        })
        .catch(() => {
          if (active) setSearchResults([]);
        })
        .finally(() => {
          if (active) setSearchingStocks(false);
        });
    }, 220);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [mobileSearch]);

  const todayIso = new Date().toISOString().slice(0, 10);
  const isEtfTrade = (t) => {
    const sym = String(t?.symbol || '').toUpperCase();
    const name = String(t?.contract_name || '').toUpperCase();
    return sym.includes('ETF') || sym.endsWith('BEES') || name.includes('ETF');
  };
  const tradeValue = (t) => (Number(t?.quantity || 0) * Number(t?.entry_price || 0)) || 0;

  const activeTrades = clientTrades.filter((t) => t.status === 'OPEN');
  const bookedEquityMargin = activeTrades
    .filter((t) => t.instrument_type === 'EQUITY')
    .reduce((sum, t) => sum + tradeValue(t), 0);
  const bookedFnOMargin = activeTrades
    .filter((t) => t.instrument_type === 'FUTURES' || t.instrument_type === 'OPTIONS')
    .reduce((sum, t) => sum + tradeValue(t), 0);
  const bookedEtfTodayMargin = activeTrades
    .filter((t) => isEtfTrade(t))
    .reduce((sum, t) => sum + tradeValue(t), 0);
  const totalMarginUsed = bookedEquityMargin + bookedFnOMargin;
  const ledgerBalance = balanceSummary
    ? Number(balanceSummary.available_balance || 0)
    : Math.max(0, Number(user?.total_deposit || 0) - Number(user?.total_withdrawn || 0) + netProfit);
  const availableWalletBalance = Math.max(0, ledgerBalance - totalMarginUsed);
  const fundAddToday = fundTransactions
    .filter(
      (t) =>
        t.txn_type === 'PAYIN' &&
        t.status === 'APPROVED' &&
        String(t.created_at || '').slice(0, 10) === todayIso
    )
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const tickerItems = [
    ...marketIndices.map((idx) => ({
      id: `idx-${idx.key || idx.name}`,
      label: idx.name || idx.symbol || idx.key,
      price: Number(idx.value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 }),
      pct: Number(idx.changePercent || 0),
      isIndex: true
    })),
    ...featuredStocks.slice(0, 8).map((s) => ({
      id: `stk-${s.id}`,
      label: s.symbol,
      price: `₹${Number(s.current_price || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`,
      pct: Number(s.day_change_percent || 0),
      isIndex: false
    }))
  ];

  const topMoversList = (() => {
    let list = [...featuredStocks];
    if (moversCap !== 'ALL') {
      const capLower = moversCap.toLowerCase();
      list = list.filter((s) => String(s.category || s.market_cap_category || '').toLowerCase().includes(capLower.split(' ')[0]));
    }
    const withLogoFirst = (arr) => [
      ...arr.filter((s) => hasCompanyLogo(s.symbol)),
      ...arr.filter((s) => !hasCompanyLogo(s.symbol))
    ];
    if (moversTab === 'GAINERS') {
      const gainers = list
        .filter((s) => Number(s.day_change_percent || 0) >= 0)
        .sort((a, b) => Number(b.day_change_percent || 0) - Number(a.day_change_percent || 0));
      return withLogoFirst(gainers).slice(0, 5);
    }
    const losers = list
      .filter((s) => Number(s.day_change_percent || 0) < 0)
      .sort((a, b) => Number(a.day_change_percent || 0) - Number(b.day_change_percent || 0));
    return withLogoFirst(losers).slice(0, 5);
  })();

  const cycleMoversCap = () => {
    const order = ['ALL', 'Large Cap', 'Mid Cap', 'Small Cap'];
    const next = order[(order.indexOf(moversCap) + 1) % order.length];
    setMoversCap(next);
  };

  const mostBoughtSorted = [...featuredStocks]
    .sort((a, b) => Number(b.volume || 0) - Number(a.volume || 0));
  const mostBoughtList = [
    ...mostBoughtSorted.filter((s) => hasCompanyLogo(s.symbol)),
    ...mostBoughtSorted.filter((s) => !hasCompanyLogo(s.symbol))
  ].slice(0, 5);

  const mobileMarketStocks = (() => {
    const q = mobileSearch.trim().toLowerCase();
    const list = q
      ? featuredStocks.filter(
          (s) =>
            String(s.symbol || '').toLowerCase().includes(q) ||
            String(s.company_name || '').toLowerCase().includes(q)
        )
      : [...featuredStocks];
    if (marketTab === 'GAINERS') {
      return list
        .filter((s) => Number(s.day_change_percent || 0) >= 0)
        .sort((a, b) => Number(b.day_change_percent || 0) - Number(a.day_change_percent || 0))
        .slice(0, 6);
    }
    if (marketTab === 'LOSERS') {
      return list
        .filter((s) => Number(s.day_change_percent || 0) < 0)
        .sort((a, b) => Number(a.day_change_percent || 0) - Number(b.day_change_percent || 0))
        .slice(0, 6);
    }
    return list.slice(0, 6);
  })();

  const getUpcomingExpiry = (name = '') => {
    const n = String(name).toUpperCase();
    if (n.includes('BANK')) return 'Exp Wed';
    if (n.includes('NIFTY') && !n.includes('IT')) return 'Exp Tue';
    if (n.includes('SENSEX')) return 'Exp Thu';
    return '';
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Mobile-Only Trading App Home Header + Indices + Market Pulse */}
      <div className="md:hidden space-y-3">
        {/* 1. Products + Live Search Bar Row */}
        <div className="relative">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setProductsOpen(true)}
              className="flex flex-col items-center justify-center shrink-0 px-1.5 py-1 rounded-xl text-navy-950 active:scale-95 transition-transform"
            >
              <div className="w-8 h-8 rounded-xl bg-white border border-slate-200/90 shadow-2xs flex items-center justify-center text-[#0D52F4]">
                <LayoutGrid className="w-4 h-4" />
              </div>
              <span className="text-[9.5px] font-bold text-slate-600 mt-0.5">Products</span>
            </button>

            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={mobileSearch}
                onChange={(e) => setMobileSearch(e.target.value)}
                placeholder="Search NSE stocks..."
                className={`w-full pl-9 ${mobileSearch ? 'pr-8' : 'pr-3.5'} py-2.5 rounded-2xl bg-white border border-slate-200/90 text-xs font-semibold text-navy-950 placeholder:text-slate-400 shadow-2xs focus:border-[#0D52F4] focus:outline-none`}
              />
              {mobileSearch && (
                <button
                  type="button"
                  onClick={() => setMobileSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-navy-950"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Instant Live Search Results Dropdown across 2,445 NSE stocks */}
          {mobileSearch.trim().length > 0 && (
            <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 bg-white rounded-2xl border border-slate-200 shadow-xl divide-y divide-slate-100 max-h-72 overflow-y-auto">
              {searchingStocks ? (
                <div className="p-4 text-center text-xs text-slate-400">Searching NSE directory...</div>
              ) : searchResults.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-400">
                  No stocks found for &ldquo;{mobileSearch.trim()}&rdquo;
                </div>
              ) : (
                searchResults.map((s) => {
                  const pct = Number(s.day_change_percent || 0);
                  const up = pct >= 0;
                  return (
                    <Link
                      key={`sr-${s.id}`}
                      to={`/dashboard/stocks/${s.id}`}
                      onClick={() => setMobileSearch('')}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-2.5 active:bg-slate-50"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <StockLogo symbol={s.symbol} className="w-8 h-8" />
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-navy-950 truncate">{s.symbol}</p>
                          <p className="text-[10.5px] text-slate-500 truncate">{s.company_name || s.name}</p>
                        </div>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <p className="text-xs font-extrabold text-navy-950">
                          ₹{Number(s.current_price || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                        </p>
                        <span className={`text-[10px] font-bold ${up ? 'text-emerald-600' : 'text-rose-600'}`}>
                          {up ? '+' : ''}{pct.toFixed(2)}%
                        </span>
                      </div>
                    </Link>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* 2. Category Tabs Strip (Stocks, F&O, Mutual Funds, Commodity, Bonds) */}
        <div className="flex items-center gap-5 overflow-x-auto no-scrollbar border-b border-slate-200/90 px-1 pt-3">
          {[
            { id: 'STOCKS', label: 'Stocks' },
            { id: 'FNO', label: 'F&O' },
            { id: 'MF', label: 'Mutual Funds', badge: '₹500' },
            { id: 'COMMODITY', label: 'Commodity' },
            { id: 'BONDS', label: 'Bonds', badge: 'New' },
            { id: 'FD', label: 'FDs' }
          ].map((cat) => {
            const active = mobileCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setMobileCategory(cat.id)}
                className={`relative pb-2.5 pt-2 text-xs font-bold whitespace-nowrap transition-colors shrink-0 ${
                  active ? 'text-[#0D52F4]' : 'text-slate-600 hover:text-navy-950'
                }`}
              >
                {cat.badge && (
                  <span className="absolute -top-0.5 right-0 px-1.5 py-[1px] rounded-full bg-rose-500 text-white text-[8.5px] font-extrabold leading-tight">
                    {cat.badge}
                  </span>
                )}
                <span>{cat.label}</span>
                {active && (
                  <span className="absolute bottom-0 inset-x-0 h-[2.5px] rounded-full bg-[#0D52F4]" />
                )}
              </button>
            );
          })}
        </div>

        {/* 3. Live Scrolling Dark Ticker Strip with Real Expiry Date & Day */}
        <div className="relative flex items-center bg-[#070E1D] text-white rounded-2xl border border-finblue-500/25 shadow-md overflow-hidden py-2.5">
          <div className="shrink-0 z-20 flex items-center gap-1.5 pl-3 pr-2.5 bg-[#070E1D] border-r border-white/10">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-300">Live</span>
          </div>
          <div className="relative flex-1 overflow-hidden">
            <div className="pointer-events-none absolute inset-y-0 left-0 w-4 bg-gradient-to-r from-[#070E1D] to-transparent z-10" />
            <div className="pointer-events-none absolute inset-y-0 right-0 w-5 bg-gradient-to-l from-[#070E1D] to-transparent z-10" />
            {tickerItems.length > 0 ? (
              <div className="animate-ticker">
                {[0, 1].map((dup) => (
                  <div key={dup} className="flex items-center gap-5 pr-5">
                    {tickerItems.map((item) => {
                      const up = item.pct >= 0;
                      const exp = item.isIndex ? getUpcomingExpiry(item.label) : '';
                      const flash = tickerFlash[item.id];
                      const content = (
                        <>
                          <span className="font-extrabold text-white">{item.label}</span>
                          {exp && (
                            <span className="px-1.5 py-0.5 rounded bg-indigo-500/30 border border-indigo-400/30 text-[9px] font-bold text-indigo-200">
                              {exp}
                            </span>
                          )}
                          <span
                            className={`font-semibold tabular-nums px-1 rounded transition-colors duration-300 ${
                              flash === 'up'
                                ? 'bg-emerald-500/35 text-emerald-200'
                                : flash === 'down'
                                ? 'bg-rose-500/35 text-rose-200'
                                : 'text-slate-200'
                            }`}
                          >
                            {item.price}
                          </span>
                          <span
                            className={`font-bold tabular-nums text-[10px] px-1.5 py-0.5 rounded-md ${
                              up ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                            }`}
                          >
                            {up ? '▲' : '▼'} {Math.abs(item.pct).toFixed(2)}%
                          </span>
                        </>
                      );
                      return item.isIndex ? (
                        <div key={`${dup}-${item.id}`} className="flex items-center gap-1.5 whitespace-nowrap text-[11px]">
                          {content}
                        </div>
                      ) : (
                        <Link
                          key={`${dup}-${item.id}`}
                          to={`/dashboard/stocks/${item.id.replace('stk-', '')}`}
                          className="flex items-center gap-1.5 whitespace-nowrap text-[11px]"
                        >
                          {content}
                        </Link>
                      );
                    })}
                  </div>
                ))}
              </div>
            ) : (
              <div className="px-3 text-[11px] text-slate-400">Syncing live market feed...</div>
            )}
          </div>
        </div>

        {/* 5. Stocks You're Interested In (Horizontal Cards with Company Logos) */}
        {(watchlist.length > 0 || featuredStocks.length > 0) && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between px-0.5">
              <h2 className="text-sm font-extrabold text-navy-950 tracking-tight">
                Stocks You&apos;re Interested In
              </h2>
              <Link
                to="/dashboard/markets"
                className="text-[11px] font-bold text-[#0D52F4] inline-flex items-center gap-0.5"
              >
                View All <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
              {(() => {
                const sourceList = watchlist.length > 0 ? watchlist : featuredStocks;
                return [
                  ...sourceList.filter((s) => hasCompanyLogo(s.symbol)),
                  ...sourceList.filter((s) => !hasCompanyLogo(s.symbol))
                ].slice(0, 5);
              })().map((s) => {
                const pct = Number(s.day_change_percent || 0);
                const chg = Number(s.day_change || 0);
                const up = pct >= 0;
                return (
                  <Link
                    key={`int-${s.id}`}
                    to={`/dashboard/stocks/${s.id}`}
                    className="min-w-[138px] shrink-0 bg-white rounded-2xl p-3 border border-slate-200/90 shadow-2xs active:scale-[0.98] transition-transform flex flex-col justify-between gap-2.5"
                  >
                    <StockLogo symbol={s.symbol} companyName={s.company_name || s.name} className="w-9 h-9" />
                    <div>
                      <p className="text-xs font-extrabold text-navy-950 truncate">{s.symbol}</p>
                      <p className={`text-xs font-extrabold tabular-nums mt-0.5 ${up ? 'text-emerald-600' : 'text-rose-600'}`}>
                        ₹{Number(s.current_price || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}{' '}
                        <span className="text-[10px]">{up ? '▲' : '▼'}</span>
                      </p>
                      <p className="text-[10px] font-semibold text-slate-500 tabular-nums mt-0.5">
                        {chg >= 0 ? '+' : '-'}₹{Math.abs(chg).toFixed(2)} ({up ? '+' : ''}{pct.toFixed(2)}%)
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* 6. Top Movers (Gainers / Losers / Cap Filter + Horizontal Cards) */}
        {featuredStocks.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between px-0.5">
              <h2 className="text-sm font-extrabold text-navy-950 tracking-tight">Top Movers</h2>
              <Link
                to={moversCap === 'ALL' ? '/dashboard/markets' : `/dashboard/markets?category=${encodeURIComponent(moversCap)}`}
                className="text-[11px] font-bold text-[#0D52F4] inline-flex items-center gap-0.5"
              >
                View All <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              <button
                type="button"
                onClick={() => setMoversTab('GAINERS')}
                className={`px-3.5 py-1 rounded-full text-[11px] font-bold border transition-colors shrink-0 ${
                  moversTab === 'GAINERS'
                    ? 'bg-blue-50 border-[#0D52F4] text-[#0D52F4]'
                    : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                Gainers
              </button>
              <button
                type="button"
                onClick={() => setMoversTab('LOSERS')}
                className={`px-3.5 py-1 rounded-full text-[11px] font-bold border transition-colors shrink-0 ${
                  moversTab === 'LOSERS'
                    ? 'bg-rose-50 border-rose-500 text-rose-600'
                    : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                Losers
              </button>
              <span className="h-4 w-px bg-slate-300 shrink-0" />
              <button
                type="button"
                onClick={cycleMoversCap}
                className="px-3 py-1 rounded-full text-[11px] font-bold bg-white border border-slate-200 text-navy-950 inline-flex items-center gap-1 shrink-0"
              >
                <span>{moversCap === 'ALL' ? 'All Cap' : moversCap}</span>
                <span className="text-[9px] text-slate-400">◂▸</span>
              </button>
            </div>

            <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
              {topMoversList.length === 0 ? (
                <div className="w-full bg-white rounded-2xl border border-slate-200/90 p-4 text-center text-xs text-slate-400">
                  No stocks in this filter right now.
                </div>
              ) : (
                topMoversList.map((s) => {
                  const pct = Number(s.day_change_percent || 0);
                  const chg = Number(s.day_change || 0);
                  const up = pct >= 0;
                  return (
                    <Link
                      key={`mov-${s.id}`}
                      to={`/dashboard/stocks/${s.id}`}
                      className="min-w-[138px] shrink-0 bg-white rounded-2xl p-3 border border-slate-200/90 shadow-2xs active:scale-[0.98] transition-transform flex flex-col justify-between gap-2.5"
                    >
                      <StockLogo symbol={s.symbol} companyName={s.company_name || s.name} className="w-9 h-9" />
                      <div>
                        <p className="text-xs font-extrabold text-navy-950 truncate">{s.symbol}</p>
                        <p className={`text-xs font-extrabold tabular-nums mt-0.5 ${up ? 'text-emerald-600' : 'text-rose-600'}`}>
                          ₹{Number(s.current_price || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}{' '}
                          <span className="text-[10px]">{up ? '▲' : '▼'}</span>
                        </p>
                        <p className="text-[10px] font-semibold text-slate-500 tabular-nums mt-0.5">
                          {chg >= 0 ? '+' : '-'}₹{Math.abs(chg).toFixed(2)} ({up ? '+' : ''}{pct.toFixed(2)}%)
                        </p>
                      </div>
                    </Link>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* 7. Most Bought (Horizontal Cards with Company Logos) */}
        {mostBoughtList.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between px-0.5">
              <h2 className="text-sm font-extrabold text-navy-950 tracking-tight">Most Bought</h2>
              <Link
                to="/dashboard/markets"
                className="text-[11px] font-bold text-[#0D52F4] inline-flex items-center gap-0.5"
              >
                View All <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
              {mostBoughtList.map((s) => {
                const pct = Number(s.day_change_percent || 0);
                const chg = Number(s.day_change || 0);
                const up = pct >= 0;
                return (
                  <Link
                    key={`mb-${s.id}`}
                    to={`/dashboard/stocks/${s.id}`}
                    className="min-w-[138px] shrink-0 bg-white rounded-2xl p-3 border border-slate-200/90 shadow-2xs active:scale-[0.98] transition-transform flex flex-col justify-between gap-2.5"
                  >
                    <StockLogo symbol={s.symbol} companyName={s.company_name || s.name} className="w-9 h-9" />
                    <div>
                      <p className="text-xs font-extrabold text-navy-950 truncate">{s.symbol}</p>
                      <p className={`text-xs font-extrabold tabular-nums mt-0.5 ${up ? 'text-emerald-600' : 'text-rose-600'}`}>
                        ₹{Number(s.current_price || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}{' '}
                        <span className="text-[10px]">{up ? '▲' : '▼'}</span>
                      </p>
                      <p className="text-[10px] font-semibold text-slate-500 tabular-nums mt-0.5">
                        {chg >= 0 ? '+' : '-'}₹{Math.abs(chg).toFixed(2)} ({up ? '+' : ''}{pct.toFixed(2)}%)
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* Category Quick Redirect Banner when switching away from Stocks */}
        {mobileCategory !== 'STOCKS' && (
          <div className="bg-white rounded-2xl border border-slate-200/90 p-3.5 shadow-2xs flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-navy-950">
                {mobileCategory === 'FNO' && 'NFO Futures & Options'}
                {mobileCategory === 'MF' && 'Mutual Funds & SIPs (Start ₹500)'}
                {mobileCategory === 'COMMODITY' && 'MCX Commodities (Gold, Silver, Crude)'}
                {mobileCategory === 'BONDS' && 'Fixed Income & Bonds'}
                {mobileCategory === 'FD' && 'High-Yield Fixed Deposits (Up to 8.75% p.a.)'}
              </p>
              <p className="text-[10.5px] text-slate-500">
                Tap Explore to view live contracts &amp; investment options
              </p>
            </div>
            <Link
              to={
                mobileCategory === 'FD'
                  ? '/contact?subject=Fixed+Deposit+Investment'
                  : mobileCategory === 'MF' || mobileCategory === 'BONDS'
                  ? '/dashboard/trades'
                  : '/dashboard/markets'
              }
              className="shrink-0 px-3 py-1.5 rounded-xl bg-[#0D52F4] text-white text-[11px] font-bold"
            >
              Explore
            </Link>
          </div>
        )}

      </div>
      {/* Welcome Banner (Full-Width Rich Dark Navy Gradient — hidden on mobile) */}
      <div className="hidden md:flex bg-gradient-to-br from-[#070E1D] via-[#0B1528] to-[#172C5C] text-white rounded-2xl sm:rounded-3xl p-4 sm:p-7 shadow-xl border border-finblue-500/25 relative overflow-hidden md:flex-row md:items-center justify-between gap-4 sm:gap-6">
        <div
          aria-hidden="true"
          className="absolute -top-16 -right-12 w-60 h-60 rounded-full bg-finblue-500/20 blur-3xl pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-16 left-1/3 w-48 h-48 rounded-full bg-emerald-500/15 blur-3xl pointer-events-none"
        />

        <div className="space-y-2 max-w-xl relative z-10">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-semibold text-blue-200">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Investor Portal Active
            </div>
            {user?.client_code && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-finblue-600/25 border border-blue-400/30 text-xs font-bold text-white tabular-nums">
                <IdCard className="w-3.5 h-3.5 text-blue-300" />
                Client Code: {user.client_code}
              </div>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Welcome back, {user?.full_name}!
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Monitor your capital summary, linked bank &amp; Demat credentials, saved securities, and partner statements in one place.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0 relative z-10">
          <button
            type="button"
            onClick={() => setWalletOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 font-bold text-xs sm:text-sm text-white transition-colors flex items-center gap-2"
          >
            <Wallet className="w-4 h-4 text-emerald-400" />
            <span>Wallet</span>
            <span className="px-2 py-0.5 rounded-lg bg-emerald-500/20 border border-emerald-400/30 text-[11px] font-extrabold text-emerald-200 tabular-nums">
              {formatINR(availableWalletBalance)}
            </span>
          </button>

          <Link
            to="/dashboard/markets"
            className="px-5 py-2.5 rounded-xl bg-finblue-600 hover:bg-finblue-500 font-bold text-xs sm:text-sm text-white transition-colors shadow-lg shadow-finblue-600/30 flex items-center gap-1.5"
          >
            Explore Markets <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {/* Client Account & Capital Summary Cards (TL Account Fields — hidden on mobile) */}
      <div className="hidden md:grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200/90 shadow-xs space-y-1.5 sm:space-y-2 min-w-0">
          <div className="flex justify-between items-center gap-1">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-400 truncate">Client Identity</span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center shrink-0">
              <IdCard className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-finblue-600" />
            </div>
          </div>
          <p className="text-sm sm:text-lg font-extrabold text-navy-950 truncate">{user?.full_name || 'Investor'}</p>
          <p className="text-[11px] sm:text-xs font-bold text-finblue-600 tabular-nums truncate">
            Code: {user?.client_code || 'GS-1000'}
          </p>
        </div>

        <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200/90 shadow-xs space-y-1.5 sm:space-y-2 min-w-0">
          <div className="flex justify-between items-center gap-1">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-400 truncate">Total Deposit</span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center shrink-0">
              <ArrowDownLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-indigo-600" />
            </div>
          </div>
          <p className="text-base sm:text-2xl font-extrabold text-navy-950 tabular-nums truncate">
            {formatINR(user?.total_deposit)}
          </p>
          <p className="text-[11px] sm:text-xs text-slate-500 truncate">Capital added</p>
        </div>

        <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200/90 shadow-xs space-y-1.5 sm:space-y-2 min-w-0">
          <div className="flex justify-between items-center gap-1">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-400 truncate">Withdrawn</span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center shrink-0">
              <ArrowUpRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-600" />
            </div>
          </div>
          <p className="text-base sm:text-2xl font-extrabold text-navy-950 tabular-nums truncate">
            {formatINR(user?.total_withdrawn)}
          </p>
          <p className="text-[11px] sm:text-xs text-slate-500 truncate">Settled payouts</p>
        </div>

        <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200/90 shadow-xs space-y-1.5 sm:space-y-2 min-w-0">
          <div className="flex justify-between items-center gap-1">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-400 truncate">Net Profit</span>
            <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-xl border flex items-center justify-center shrink-0 ${
              netProfit >= 0 ? 'bg-emerald-50 border-emerald-100' : 'bg-rose-50 border-rose-100'
            }`}>
              <BadgeIndianRupee className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${netProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`} />
            </div>
          </div>
          <p className={`text-base sm:text-2xl font-extrabold tabular-nums truncate ${netProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
            {netProfit > 0 ? `+${formatINR(netProfit)}` : formatINR(netProfit)}
          </p>
          <p className="text-[11px] sm:text-xs text-slate-500 truncate">Statement summary</p>
        </div>
      </div>

      {/* Live Desk Promotions & Analyst Insights (from Admin Operations Hub) */}
      {(portalPromos.length > 0 || portalInsights.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {portalPromos.length > 0 && (
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200/80 rounded-2xl p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="inline-block px-2 py-0.5 rounded-full bg-finblue-600 text-white text-[10px] font-bold uppercase tracking-wider">
                  Featured Offer
                </span>
                <p className="text-sm font-extrabold text-navy-950 mt-1 truncate">{portalPromos[0].title}</p>
                {portalPromos[0].subtitle && (
                  <p className="text-xs text-slate-600 truncate">{portalPromos[0].subtitle}</p>
                )}
              </div>
              {/refer|invite/i.test(`${portalPromos[0].title || ''} ${portalPromos[0].meta_value || ''}`) ? (
                <button
                  type="button"
                  onClick={() => setReferOpen(true)}
                  className="shrink-0 px-3.5 py-2 rounded-xl bg-navy-950 hover:bg-finblue-600 text-white text-xs font-bold transition-colors"
                >
                  {portalPromos[0].meta_value || 'Invite Friend'}
                </button>
              ) : (
                <Link
                  to="/dashboard/markets"
                  className="shrink-0 px-3.5 py-2 rounded-xl bg-navy-950 hover:bg-finblue-600 text-white text-xs font-bold transition-colors"
                >
                  {portalPromos[0].meta_value || 'Explore'}
                </Link>
              )}
            </div>
          )}

          {portalInsights.length > 0 && (
            <div className="bg-white border border-slate-200/90 rounded-2xl p-4 flex items-center justify-between gap-3 shadow-xs">
              <div className="min-w-0">
                <span className="inline-block px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold uppercase tracking-wider">
                  Desk Insight • {portalInsights[0].subtitle || 'Research'}
                </span>
                <p className="text-sm font-extrabold text-navy-950 mt-1 truncate">{portalInsights[0].title}</p>
                {portalInsights[0].meta_value && (
                  <p className="text-xs text-slate-600 truncate">Target / Call: <span className="font-bold text-navy-950">{portalInsights[0].meta_value}</span></p>
                )}
              </div>
              <Link
                to="/dashboard/news"
                className="shrink-0 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-navy-950 text-xs font-bold transition-colors"
              >
                Read More
              </Link>
            </div>
          )}
        </div>
      )}

      {/* Mobile-Only Market Segments & Quick Access (replaces Bank & Demat on mobile Home) */}
      <div className="md:hidden bg-white rounded-2xl border border-slate-200/90 p-3.5 shadow-xs space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-extrabold text-navy-950 tracking-tight">Explore Segments</span>
          <Link to="/dashboard/markets" className="text-[11px] font-bold text-finblue-600 inline-flex items-center gap-0.5">
            All Markets <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {[
            { to: '/dashboard/markets', title: 'NSE / BSE Stocks', sub: 'Live equities & ETFs', icon: TrendingUp, tone: 'bg-blue-50 text-finblue-600 border-blue-100' },
            { to: '/dashboard/markets', title: 'NFO F&O', sub: 'Index & stock contracts', icon: Zap, tone: 'bg-indigo-50 text-indigo-600 border-indigo-100' },
            { to: '/dashboard/markets', title: 'MCX Commodities', sub: 'Gold, Silver & Crude', icon: BadgeIndianRupee, tone: 'bg-amber-50 text-amber-600 border-amber-100' },
            { to: '/dashboard/news', title: 'Market News', sub: 'Daily desk insights', icon: ShieldCheck, tone: 'bg-emerald-50 text-emerald-600 border-emerald-100' }
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.title}
                to={item.to}
                className="flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-50/80 border border-slate-200/70 active:scale-[0.98] transition-transform"
              >
                <div className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${item.tone}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11.5px] font-extrabold text-navy-950 truncate">{item.title}</p>
                  <p className="text-[10px] text-slate-500 truncate">{item.sub}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Linked Banking Details & Demat Account Details (Side-by-Side Balanced Row — hidden on mobile) */}
      <div className="hidden md:grid grid-cols-1 xl:grid-cols-2 gap-6 items-stretch">
        {/* Linked Banking Details */}
        <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 shadow-xs flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-finblue-600">
                  <Landmark className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold text-navy-950">Linked Banking Details</h2>
                  <p className="text-[11px] text-slate-500">
                    Verified settlement bank reference on file
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {bank.account_number && (
                  <button
                    type="button"
                    onClick={() => setShowAccountNumber((prev) => !prev)}
                    className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-bold text-slate-700 inline-flex items-center gap-1 transition-colors"
                  >
                    {showAccountNumber ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    <span>{showAccountNumber ? 'Mask' : 'Show'}</span>
                  </button>
                )}
                {!isKycLocked && (
                  <Link
                    to="/dashboard/profile"
                    className="px-3 py-1.5 rounded-xl bg-navy-950 hover:bg-finblue-600 text-white text-[11px] font-bold transition-colors inline-flex items-center gap-1"
                  >
                    <span>Edit Bank</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-2xl bg-slate-50/80 border border-slate-100">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Bank Name</p>
                <p className="font-extrabold text-navy-950 mt-1 truncate">{bank.bank_name || 'Not Added'}</p>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50/80 border border-slate-100">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Account Number</p>
                <p className="font-extrabold text-navy-950 mt-1 tabular-nums">
                  {showAccountNumber ? (bank.account_number || 'Not Added') : maskAccountNumber(bank.account_number)}
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50/80 border border-slate-100">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">IFSC Code</p>
                <p className="font-extrabold text-navy-950 mt-1 tabular-nums">{bank.ifsc_code || 'Not Added'}</p>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50/80 border border-slate-100">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Branch &amp; Holder</p>
                <p className="font-extrabold text-navy-950 mt-1 truncate">
                  {bank.branch_name ? `${bank.branch_name} (${user?.full_name})` : (user?.full_name || 'Not Added')}
                </p>
              </div>
            </div>
          </div>

          {/* Quick Personal, PAN, Nominee & Income Status Bar */}
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-2 text-slate-600">
              <span>PAN: <strong className="text-navy-950 tabular-nums">{user?.pan_number || 'Pending'}</strong></span>
              <span className="text-slate-300">•</span>
              <span>Nominees: <strong className="text-emerald-700">{Array.isArray(user?.nominees) ? user.nominees.length : 0} Linked</strong></span>
            </div>
            <Link
              to="/dashboard/profile"
              className="font-bold text-finblue-600 hover:underline inline-flex items-center gap-1"
            >
              KYC &amp; Nominee <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>

        {/* Linked Demat Account Details Card */}
        <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 shadow-xs flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
                  <FileSpreadsheet className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-sm sm:text-base font-extrabold text-navy-950">Demat Account Details</h2>
                    <span className="px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200/80 text-[10px] font-extrabold text-finblue-700">
                      {demat.depository || 'CDSL'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 truncate max-w-[230px]">
                    {displayDpName || 'Partner DP Pending'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {demat.demat_account_no && (
                  <button
                    type="button"
                    onClick={() => setShowDematNumber((prev) => !prev)}
                    className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-bold text-slate-700 inline-flex items-center gap-1 transition-colors"
                  >
                    {showDematNumber ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    <span>{showDematNumber ? 'Mask' : 'Show'}</span>
                  </button>
                )}
                {!isKycLocked && (
                  <Link
                    to="/dashboard/profile"
                    className="px-3 py-1.5 rounded-xl bg-navy-950 hover:bg-finblue-600 text-white text-[11px] font-bold transition-colors inline-flex items-center gap-1"
                  >
                    <span>Edit Demat</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-2xl bg-slate-50/80 border border-slate-100">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Demat Account No</p>
                <p className="font-extrabold text-navy-950 mt-1 tabular-nums truncate">
                  {showDematNumber ? (demat.demat_account_no || 'Not Added') : maskAccountNumber(demat.demat_account_no)}
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50/80 border border-slate-100">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">BO ID (BOI/ID)</p>
                <p className="font-extrabold text-navy-950 mt-1 tabular-nums">
                  {showDematNumber ? (demat.bo_id || 'Not Added') : maskAccountNumber(demat.bo_id)}
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50/80 border border-slate-100">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">DP ID</p>
                <p className="font-extrabold text-navy-950 mt-1 tabular-nums">{demat.dp_id || 'Not Added'}</p>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50/80 border border-slate-100">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Depository Participant</p>
                <p className="font-extrabold text-navy-950 mt-1 truncate">{displayDpName || 'Not Added'}</p>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="text-slate-600">
              Status:{' '}
              <strong className={demat.demat_account_no ? 'text-emerald-700' : 'text-amber-700'}>
                {demat.demat_status || (demat.demat_account_no ? 'Active (Partner Linked)' : 'Not Linked')}
              </strong>
            </span>
            <Link
              to="/dashboard/reports"
              className="font-bold text-finblue-600 hover:underline inline-flex items-center gap-1"
            >
              Ledger &amp; P&amp;L Reports <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>
      </div>

      {/* Grid: Watchlist Preview & Recent Enquiries */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left: Watchlist Preview (hidden on mobile) */}
        <div className="hidden md:block lg:col-span-7 bg-white rounded-3xl border border-slate-200/90 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Star className="w-5 h-5 text-amber-500 fill-amber-500" />
              <h2 className="text-base font-bold text-navy-950">Watchlist Summary</h2>
            </div>
            <Link to="/dashboard/watchlist" className="text-xs font-bold text-finblue-600 hover:text-finblue-700 flex items-center gap-1">
              View All ({watchlist.length}) <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {watchlist.length === 0 ? (
            <div className="py-8 text-center text-slate-400 space-y-2 text-xs">
              <p>Your watchlist is currently empty.</p>
              <Link to="/dashboard/markets" className="text-finblue-600 font-bold hover:underline">
                Explore Market Screener to add stocks
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {watchlist.slice(0, 4).map((s) => (
                <div key={s.id} className="py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5">
                  <div className="min-w-0 flex-1">
                    <Link to={`/dashboard/stocks/${s.id}`} className="font-bold text-sm text-navy-950 hover:text-finblue-600 block truncate">
                      {s.symbol}
                    </Link>
                    <span className="text-xs text-slate-500 truncate max-w-[160px] block">{s.name}</span>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-extrabold text-sm text-navy-950 tabular-nums">₹{Number(s.current_price).toFixed(2)}</p>
                    <ChangeBadge change={s.day_change} changePercent={s.day_change_percent} />
                  </div>
                  <div className="flex items-center gap-1.5 w-full sm:w-auto justify-end pt-1 sm:pt-0">
                    <button
                      onClick={() => openEnquiry(s, 'BUY')}
                      className="px-3 py-1.5 sm:px-2.5 sm:py-1 text-xs font-bold rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white transition-colors"
                    >
                      Buy
                    </button>
                    <button
                      onClick={() => openEnquiry(s, 'SELL')}
                      className="px-3 py-1.5 sm:px-2.5 sm:py-1 text-xs font-bold rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-600 hover:text-white transition-colors"
                    >
                      Sell
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Recent Enquiries (hidden on mobile) */}
        <div className="hidden md:block lg:col-span-5 bg-white rounded-3xl border border-slate-200/90 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Inbox className="w-5 h-5 text-finblue-600" />
              <h2 className="text-base font-bold text-navy-950">Recent Enquiries</h2>
            </div>
            <Link to="/dashboard/enquiries" className="text-xs font-bold text-finblue-600 hover:text-finblue-700 flex items-center gap-1">
              All Tickets <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {myEnquiries.length === 0 ? (
            <div className="py-8 text-center text-slate-400 space-y-2 text-xs">
              <p>No broker enquiries submitted yet.</p>
              <p className="text-slate-500">Click Buy or Sell on any stock page to create an enquiry.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {myEnquiries.slice(0, 3).map((enq) => (
                <div key={enq.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-100 space-y-2 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="font-mono font-bold text-finblue-600">{enq.reference_id}</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      enq.status === 'NEW' ? 'bg-amber-100 text-amber-800' :
                      enq.status === 'CONTACTED' ? 'bg-blue-100 text-blue-800' :
                      'bg-emerald-100 text-emerald-800'
                    }`}>
                      {enq.status}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-700">
                    <span>{enq.stock_name} ({enq.stock_symbol})</span>
                    <span className="font-bold">{enq.enquiry_type}</span>
                  </div>
                  <div className="text-[11px] text-slate-400 flex justify-between">
                    <span>Submitted: {new Date(enq.created_at).toLocaleDateString()}</span>
                    <span>Qty: {enq.quantity || 'Flexible'}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>
      {/* Wallet & Margin Used Modal */}
      {walletOpen && (
        <div
          className="fixed inset-0 z-50 bg-navy-950/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setWalletOpen(false)}
        >
          <div
            className="bg-white rounded-3xl border border-slate-200/90 shadow-2xl max-w-md w-full overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-[#070E1D] via-[#0B1528] to-[#172C5C] text-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center">
                  <Wallet className="w-4 h-4 text-emerald-300" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold">Investor Wallet</h3>
                  <p className="text-[11px] text-slate-300">Funds, statements &amp; margin breakdown</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setWalletOpen(false)}
                className="p-1.5 rounded-full text-slate-300 hover:text-white hover:bg-white/10"
                aria-label="Close wallet"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* Fund Summary */}
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Fund Summary
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200/80">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">1. Available Fund</p>
                    <p className="text-base font-extrabold text-navy-950 tabular-nums mt-0.5">
                      {formatINR(availableWalletBalance)}
                    </p>
                  </div>
                  <div className="p-3 rounded-2xl bg-blue-50/70 border border-blue-200/80">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-finblue-700">2. Ledger Balance</p>
                    <p className="text-base font-extrabold text-navy-950 tabular-nums mt-0.5">
                      {formatINR(ledgerBalance)}
                    </p>
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/90">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">3. Fund Add Today</p>
                    <p className="text-base font-extrabold text-navy-950 tabular-nums mt-0.5">
                      {formatINR(fundAddToday)}
                    </p>
                  </div>
                  <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-200/80">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">4. Used Margin</p>
                    <p className="text-base font-extrabold text-navy-950 tabular-nums mt-0.5">
                      {formatINR(totalMarginUsed)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Margin Used Breakdown */}
              <div className="rounded-2xl border border-slate-200/90 bg-slate-50/70 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Margin Used Breakdown
                  </span>
                  <span className="text-[11px] font-bold text-navy-950 tabular-nums">
                    Total: {formatINR(totalMarginUsed)}
                  </span>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between py-1.5 px-2.5 rounded-xl bg-white border border-slate-200/70">
                    <span className="font-semibold text-slate-700">1. Booked Stock / Equity</span>
                    <span className="font-extrabold text-navy-950 tabular-nums">{formatINR(bookedEquityMargin)}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5 px-2.5 rounded-xl bg-white border border-slate-200/70">
                    <span className="font-semibold text-slate-700">2. Booked F &amp; O</span>
                    <span className="font-extrabold text-navy-950 tabular-nums">{formatINR(bookedFnOMargin)}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5 px-2.5 rounded-xl bg-white border border-slate-200/70">
                    <span className="font-semibold text-slate-700">3. Booked ETF Today</span>
                    <span className="font-extrabold text-navy-950 tabular-nums">{formatINR(bookedEtfTodayMargin)}</span>
                  </div>
                </div>
              </div>

              {/* 3 Wallet Actions */}
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Wallet Actions</p>
                <div className="grid grid-cols-1 gap-2">
                  <Link
                    to="/dashboard/funds"
                    onClick={() => setWalletOpen(false)}
                    className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-slate-200 hover:border-amber-300 hover:bg-amber-50/50 transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center">
                        <ArrowUpRight className="w-4 h-4 text-amber-600" />
                      </div>
                      <div>
                        <p className="text-xs font-extrabold text-navy-950">Withdrawn</p>
                        <p className="text-[11px] text-slate-500">Request payout to linked bank</p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </Link>

                  <Link
                    to="/dashboard/funds"
                    onClick={() => setWalletOpen(false)}
                    className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/50 transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center">
                        <ArrowDownLeft className="w-4 h-4 text-emerald-600" />
                      </div>
                      <div>
                        <p className="text-xs font-extrabold text-navy-950">Add Funds</p>
                        <p className="text-[11px] text-slate-500">Deposit margin via PayIn</p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </Link>

                  <Link
                    to="/dashboard/reports"
                    onClick={() => setWalletOpen(false)}
                    className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-slate-200 hover:border-finblue-300 hover:bg-blue-50/50 transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center">
                        <FileSpreadsheet className="w-4 h-4 text-finblue-600" />
                      </div>
                      <div>
                        <p className="text-xs font-extrabold text-navy-950">Statement</p>
                        <p className="text-[11px] text-slate-500">View P&amp;L &amp; ledger reports</p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Products & Segments Quick Modal */}
      {productsOpen && (
        <div
          className="fixed inset-0 z-50 bg-navy-950/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setProductsOpen(false)}
        >
          <div
            className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-sm overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-navy-950">GrowSmart Products</h3>
              <button
                type="button"
                onClick={() => setProductsOpen(false)}
                className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 grid grid-cols-2 gap-2.5 text-xs">
              {[
                { label: 'Stocks (2,445+)', to: '/dashboard/markets', icon: TrendingUp, tone: 'bg-blue-50 text-[#0D52F4]' },
                { label: 'NFO & MCX F&O', to: '/dashboard/markets', icon: Zap, tone: 'bg-indigo-50 text-indigo-600' },
                { label: 'PayIn / Payout', to: '/dashboard/funds', icon: Wallet, tone: 'bg-emerald-50 text-emerald-600' },
                { label: 'Portfolio', to: '/dashboard/trades', icon: BadgeIndianRupee, tone: 'bg-amber-50 text-amber-600' },
                { label: 'Reports & P&L', to: '/dashboard/reports', icon: FileSpreadsheet, tone: 'bg-slate-100 text-navy-950' },
                { label: 'Market News', to: '/dashboard/news', icon: ShieldCheck, tone: 'bg-rose-50 text-rose-600' }
              ].map((p) => {
                const Icon = p.icon;
                return (
                  <Link
                    key={p.label}
                    to={p.to}
                    onClick={() => setProductsOpen(false)}
                    className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center gap-2.5 font-bold text-navy-950 active:scale-95 transition-transform"
                  >
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${p.tone}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-[11px] leading-tight">{p.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}
      {/* Refer & Earn Invite Modal */}
      {referOpen && (
        <div
          className="fixed inset-0 z-50 bg-navy-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setReferOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-blue-50 text-finblue-600 flex items-center justify-center">
                  <Gift className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-navy-950">Refer &amp; Earn ₹500</h3>
                  <p className="text-[11px] text-slate-500">Invite friends &amp; earn brokerage credit</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReferOpen(false)}
                className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {(() => {
              const refCode = user?.client_code || 'GS-CLIENT';
              const refLink = `${window.location.origin}/register?ref=${encodeURIComponent(refCode)}`;
              const copyValue = async (text, field, label) => {
                try {
                  await navigator.clipboard.writeText(text);
                  setCopiedRefField(field);
                  addToast(`${label} copied!`, 'success');
                  setTimeout(() => setCopiedRefField(''), 2000);
                } catch {
                  addToast('Could not copy automatically. Please select and copy manually.', 'error');
                }
              };
              const shareInvite = async () => {
                const msg = `Join me on GrowSmart for stock market research & Demat onboarding! Use my referral code ${refCode}: ${refLink}`;
                if (navigator.share) {
                  try {
                    await navigator.share({ title: 'Join GrowSmart', text: msg, url: refLink });
                    return;
                  } catch {
                    // fall back to WhatsApp share
                  }
                }
                window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
              };

              return (
                <div className="p-5 space-y-4 text-xs">
                  <div className="space-y-1.5">
                    <label className="block font-bold text-slate-700">Your Referral Code</label>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 font-mono font-extrabold text-sm text-navy-950">
                        {refCode}
                      </div>
                      <button
                        type="button"
                        onClick={() => copyValue(refCode, 'code', 'Referral code')}
                        className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-navy-950 font-bold inline-flex items-center gap-1.5 shrink-0"
                      >
                        {copiedRefField === 'code' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedRefField === 'code' ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block font-bold text-slate-700">Shareable Invite Link</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={refLink}
                        className="flex-1 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-600 font-medium focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => copyValue(refLink, 'link', 'Invite link')}
                        className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-navy-950 font-bold inline-flex items-center gap-1.5 shrink-0"
                      >
                        {copiedRefField === 'link' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedRefField === 'link' ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>

                  <ol className="space-y-1.5 text-[11px] text-slate-600 bg-slate-50 border border-slate-200/80 rounded-xl p-3 list-decimal list-inside">
                    <li>Share your referral code or invite link with a friend.</li>
                    <li>Your friend signs up and completes Demat / KYC onboarding.</li>
                    <li>Get <strong className="text-navy-950">₹500 brokerage credit</strong> once their account is active.</li>
                  </ol>

                  <button
                    type="button"
                    onClick={shareInvite}
                    className="w-full py-2.5 rounded-xl bg-navy-950 hover:bg-finblue-600 text-white font-bold text-xs inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <Share2 className="w-4 h-4" />
                    <span>Share Invite via WhatsApp / Apps</span>
                  </button>
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
};
