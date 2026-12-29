import React, { useState, useEffect } from 'react';
import { Link, NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { FinvexaLogo } from '../components/common/FinvexaLogo';
import { InvestorAwarenessSheet } from '../components/dashboard/InvestorAwarenessSheet';
import {
  LayoutDashboard, TrendingUp, Star, Inbox, FileBarChart2, Newspaper,
  User, LogOut, Shield, Menu, X, Home, ArrowRight, Wallet, CandlestickChart, Bell,
  ArrowDownLeft, ArrowUpRight, FileSpreadsheet, ChevronRight, Briefcase, ClipboardList,
  ArrowDown, ArrowUp, Receipt, ArrowLeft, Layers, Activity,
  ArrowLeftRight, Download, Newspaper as NewspaperIcon, Clock, Calendar, Calculator,
  Lock, Eye, EyeOff
} from 'lucide-react';

const formatINR = (val) => '₹' + Math.round(Number(val) || 0).toLocaleString('en-IN');

const pageMetaByPath = {
  '/dashboard': { title: 'Dashboard Overview', subtitle: 'Account summary, linked bank & Demat reference' },
  '/dashboard/markets': { title: 'Stock Markets & Live Charts', subtitle: 'NSE Equity, F&O & MCX live market feed' },
  '/dashboard/funds': { title: 'PayIn / Payout & History', subtitle: 'Send deposit/withdrawal requests and view Admin settlement history' },
  '/dashboard/trades': { title: 'My Trades (Equity, F&O & MCX)', subtitle: 'View Broker-placed Equity, Future & Options, and MCX positions' },
  '/dashboard/watchlist': { title: 'Saved Watchlist', subtitle: 'Monitor shortlisted Indian equities' },
  '/dashboard/enquiries': { title: 'My Broker Enquiries', subtitle: 'Track Demat, Buy & Sell callback tickets' },
  '/dashboard/reports': { title: 'Reports & P&L', subtitle: 'Ledger, Trade & Charge, Tradebook & P&L statements' },
  '/dashboard/news': { title: 'Market Pulse News', subtitle: 'Curated sector trends & economic insights' },
  '/dashboard/profile': { title: 'Personal, KYC & Demat Profile', subtitle: 'Manage KYC, nominees, bank & Demat credentials' },
};

export const DashboardLayout = () => {
  const { user, impersonatedBy, exitImpersonation, logout, isAdmin, updateSessionToken, refreshSession } = useAuth();
  const { addToast } = useToast();
  const [exitingImpersonation, setExitingImpersonation] = useState(false);
  const [tempCurrentPwd, setTempCurrentPwd] = useState('');
  const [tempNewPwd, setTempNewPwd] = useState('');
  const [tempConfirmPwd, setTempConfirmPwd] = useState('');
  const [savingTempPwd, setSavingTempPwd] = useState(false);
  const [showTempPwds, setShowTempPwds] = useState(false);

  const handleForcePasswordChange = async (e) => {
    e.preventDefault();
    if (tempNewPwd !== tempConfirmPwd) {
      addToast('New password and confirm password do not match.', 'warning');
      return;
    }
    try {
      setSavingTempPwd(true);
      const res = await api.put('/users/change-password', {
        current_password: tempCurrentPwd,
        new_password: tempNewPwd,
        confirm_password: tempConfirmPwd
      });
      if (res.success) {
        if (res?.data?.token) {
          updateSessionToken(res.data.token);
        }
        addToast('Password updated successfully!', 'success');
        setTempCurrentPwd('');
        setTempNewPwd('');
        setTempConfirmPwd('');
        await refreshSession();
      }
    } catch (err) {
      addToast(err.message || 'Failed to update password', 'error');
    } finally {
      setSavingTempPwd(false);
    }
  };
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [walletOpen, setWalletOpen] = useState(false);
  const [walletInfoModal, setWalletInfoModal] = useState(null); // 'TIMINGS' | 'HOLIDAYS' | 'CALCULATOR' | null
  const [calcSide, setCalcSide] = useState('BUY');
  const [calcQty, setCalcQty] = useState('10');
  const [calcPrice, setCalcPrice] = useState('1000');
  const [notifications, setNotifications] = useState([]);
  const [balanceSummary, setBalanceSummary] = useState(null);
  const [fundTransactions, setFundTransactions] = useState([]);
  const [clientTrades, setClientTrades] = useState([]);
  const [feedMode, setFeedMode] = useState('LIVE');
  const [lastSeenNotifId, setLastSeenNotifId] = useState(() => {
    try {
      return Number(localStorage.getItem('finvexa_last_notif_id') || 0);
    } catch {
      return 0;
    }
  });

  useEffect(() => {
    let active = true;
    const syncHeaderData = () => {
      Promise.all([
        api.get('/users/portal-feed').catch(() => null),
        api.get('/funds/my').catch(() => null),
        api.get('/trades/my').catch(() => null),
        api.get('/health').catch(() => null)
      ]).then(([feedRes, fundsRes, tradesRes, healthRes]) => {
        if (!active) return;
        if (healthRes?.mode) {
          setFeedMode(String(healthRes.mode).toUpperCase() === 'DEMO' ? 'DEMO' : 'LIVE');
        }
        if (feedRes?.success) {
          const combined = [
            ...(feedRes.data?.notifications || []).map((n) => ({ ...n, kind: 'Notice' })),
            ...(feedRes.data?.insights || []).slice(0, 3).map((i) => ({ ...i, kind: 'Insight' }))
          ];
          setNotifications(combined);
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
      });
    };

    syncHeaderData();
    const intervalId = setInterval(() => {
      if (document.visibilityState === 'visible') syncHeaderData();
    }, 10000);
    window.addEventListener('finvexa:trades-updated', syncHeaderData);
    window.addEventListener('focus', syncHeaderData);
    return () => {
      active = false;
      clearInterval(intervalId);
      window.removeEventListener('finvexa:trades-updated', syncHeaderData);
      window.removeEventListener('focus', syncHeaderData);
    };
  }, []);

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
  const netProfit = Number(user?.net_profit || 0);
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

  const rawProfilePhotoUrl =
    user?.avatar_url ||
    user?.profile_image ||
    user?.kyc_documents?.photograph?.url ||
    user?.kyc_documents?.photograph?.data_url ||
    '';

  const apiBase = import.meta.env.VITE_API_BASE_URL || '/api';
  const profilePhotoUrl = rawProfilePhotoUrl.startsWith('/api/')
    ? `${apiBase.replace(/\/$/, '')}${rawProfilePhotoUrl.slice(4)}`
    : rawProfilePhotoUrl;

  const latestNotifId = notifications.reduce((m, n) => Math.max(m, Number(n.id) || 0), 0);
  const hasUnread = latestNotifId > lastSeenNotifId;

  const toggleNotifications = () => {
    const next = !notifOpen;
    setNotifOpen(next);
    if (next && latestNotifId > 0) {
      setLastSeenNotifId(latestNotifId);
      try {
        localStorage.setItem('finvexa_last_notif_id', String(latestNotifId));
      } catch {
        // ignore storage errors
      }
    }
  };

  const pageMeta = pageMetaByPath[location.pathname] || {
    title: 'Investor Workspace',
    subtitle: 'GrowSmart Portfolio & Discovery Hub',
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const navItemClass = ({ isActive }) =>
    `flex items-center gap-3.5 px-4 py-3 rounded-2xl text-[13.5px] font-semibold transition-all ${
      isActive
        ? 'bg-navy-950 text-white shadow-md shadow-navy-950/15'
        : 'text-slate-600 hover:text-navy-950 hover:bg-slate-100/90'
    }`;

  return (
    <div className="min-h-screen w-full overflow-x-clip md:h-screen md:overflow-hidden bg-[#E8EDF5] flex flex-col md:flex-row">
      {/* Mobile Sticky Top Header (Native Fintech App Bar) */}
      <div className="md:hidden sticky top-0 z-30 flex items-center justify-between gap-3 px-4 py-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] bg-white/95 backdrop-blur-xl border-b border-slate-200/80 shadow-[0_2px_14px_rgba(7,14,29,0.05)]">
        {/* Left: Clean GrowSmart Brand Logo */}
        <div className="flex items-center min-w-0">
          <FinvexaLogo size="sm" showTagline={false} linkTo="/dashboard" />
        </div>

        {/* Right: Sleek Circular Action Controls */}
        <div className="flex items-center gap-2 shrink-0 relative">
          {/* Wallet Icon Button (opens balance modal on click) */}
          <button
            type="button"
            onClick={() => {
              setNotifOpen(false);
              setWalletOpen(true);
            }}
            className="w-9 h-9 rounded-full bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 flex items-center justify-center transition-all active:scale-95"
            aria-label="Open wallet balance"
            title="Investor Wallet"
          >
            <Wallet className="w-[18px] h-[18px]" />
          </button>

          {/* Notifications Bell */}
          <button
            type="button"
            onClick={toggleNotifications}
            className="relative w-9 h-9 rounded-full bg-slate-100/90 hover:bg-slate-200/80 text-slate-700 flex items-center justify-center transition-all active:scale-95"
            aria-label="Notifications"
            title="Notifications"
          >
            <Bell className="w-[18px] h-[18px]" />
            {hasUnread && (
              <span className="absolute top-1.5 right-2 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white" />
            )}
          </button>

          {/* User Profile Image / Avatar */}
          <Link
            to="/dashboard/profile"
            className="relative w-9 h-9 rounded-full p-[2px] bg-gradient-to-tr from-finblue-600 to-emerald-400 shrink-0 active:scale-95 transition-transform"
            aria-label="My Profile"
            title={user?.full_name || 'Profile'}
          >
            <div className="w-full h-full rounded-full overflow-hidden bg-navy-950 text-white flex items-center justify-center font-extrabold text-xs">
              {profilePhotoUrl ? (
                <img
                  src={profilePhotoUrl}
                  alt={user?.full_name || 'User'}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span>{user?.full_name?.charAt(0).toUpperCase() || 'U'}</span>
              )}
            </div>
          </Link>

          {/* Mobile Notifications Dropdown */}
          {notifOpen && (
            <div className="absolute right-0 top-11 w-[calc(100vw-1.75rem)] max-w-xs bg-white border border-slate-200 rounded-2xl shadow-xl p-3 z-50">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
                <span className="text-xs font-extrabold text-navy-950 uppercase tracking-wider">
                  Desk Alerts &amp; Insights
                </span>
                <button
                  type="button"
                  onClick={() => setNotifOpen(false)}
                  className="text-slate-400 hover:text-navy-950"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              {notifications.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">No recent announcements.</p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {notifications.map((item) => (
                    <div key={`mob-${item.kind}-${item.id}`} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-blue-50 text-finblue-700">
                          {item.kind}
                        </span>
                        <span className="text-[10px] text-slate-400">{item.extra?.date || ''}</span>
                      </div>
                      <p className="text-xs font-bold text-navy-950 mt-1">{item.title}</p>
                      {(item.extra?.message || item.subtitle) && (
                        <p className="text-[11px] text-slate-600 mt-0.5 line-clamp-2">
                          {item.extra?.message || item.subtitle}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Slide-Over Backdrop */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="md:hidden fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-xs"
          aria-hidden="true"
        />
      )}

      {/* Responsive Sidebar (Slide-Over Drawer on Mobile | Fixed Docked Sidebar on Desktop) */}
      <aside
        className={`${
          sidebarOpen ? 'flex fixed inset-y-0 left-0 z-50 w-[272px] shadow-2xl' : 'hidden'
        } md:static md:flex md:h-screen md:w-[272px] md:shadow-sm bg-white/95 backdrop-blur-xl border-r border-slate-300/80 flex-col shrink-0`}
      >
        <div className="h-16 px-5 border-b border-slate-100 hidden md:flex items-center shrink-0">
          <FinvexaLogo size="md" linkTo="/dashboard" />
        </div>

        {/* User Identity Card */}
        <div className="p-3.5 mx-4 mt-3.5 mb-1.5 bg-slate-50/90 rounded-2xl border border-slate-200/80 flex items-center gap-3 shrink-0">
          <div className="w-10 h-10 rounded-xl overflow-hidden bg-gradient-to-tr from-navy-950 to-finblue-600 text-white flex items-center justify-center font-extrabold text-base shadow-xs shrink-0">
            {profilePhotoUrl ? (
              <img src={profilePhotoUrl} alt={user?.full_name || 'User'} className="w-full h-full object-cover" />
            ) : (
              <span>{user?.full_name?.charAt(0).toUpperCase() || 'U'}</span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-extrabold text-navy-950 truncate">{user?.full_name}</p>
            <p className="text-xs text-slate-400 truncate">{user?.email}</p>
            {user?.client_code && (
              <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full bg-blue-50 border border-blue-200/80 text-[10.5px] font-bold text-finblue-700 tabular-nums">
                ID: {user.client_code}
              </span>
            )}
          </div>
        </div>

        {/* Navigation Links (Evenly Proportioned, Zero Clipping) */}
        <nav className="flex-1 px-4 py-2 flex flex-col justify-between overflow-y-auto">
          <div className="space-y-1.5">
            <p className="px-3 pt-1 pb-0.5 text-[10.5px] font-extrabold uppercase tracking-widest text-slate-400">
              Workspace
            </p>
            <NavLink to="/dashboard" end className={navItemClass} onClick={() => setSidebarOpen(false)}>
              <LayoutDashboard className="w-[18px] h-[18px] shrink-0" />
              <span>Overview</span>
            </NavLink>
            <NavLink to="/dashboard/markets" className={navItemClass} onClick={() => setSidebarOpen(false)}>
              <TrendingUp className="w-[18px] h-[18px] shrink-0" />
              <span>Stock Markets</span>
            </NavLink>
            <NavLink to="/dashboard/watchlist" className={navItemClass} onClick={() => setSidebarOpen(false)}>
              <Star className="w-[18px] h-[18px] shrink-0" />
              <span>My Watchlist</span>
            </NavLink>
            <NavLink to="/dashboard/enquiries" className={navItemClass} onClick={() => setSidebarOpen(false)}>
              <Inbox className="w-[18px] h-[18px] shrink-0" />
              <span>My Enquiries</span>
            </NavLink>

            <div className="pt-2.5 mt-2 border-t border-slate-100 space-y-1.5">
              <p className="px-3 pt-0.5 pb-0.5 text-[10.5px] font-extrabold uppercase tracking-widest text-slate-400">
                Statements &amp; Account
              </p>
              <NavLink to="/dashboard/funds" className={navItemClass} onClick={() => setSidebarOpen(false)}>
                <Wallet className="w-[18px] h-[18px] shrink-0" />
                <span>PayIn / Payout</span>
              </NavLink>
              <NavLink to="/dashboard/trades" className={navItemClass} onClick={() => setSidebarOpen(false)}>
                <CandlestickChart className="w-[18px] h-[18px] shrink-0" />
                <span>My Trades (MCX/F&amp;O)</span>
              </NavLink>
              <NavLink to="/dashboard/reports" className={navItemClass} onClick={() => setSidebarOpen(false)}>
                <FileBarChart2 className="w-[18px] h-[18px] shrink-0" />
                <span>Reports &amp; P&amp;L</span>
              </NavLink>
              <NavLink to="/dashboard/news" className={navItemClass} onClick={() => setSidebarOpen(false)}>
                <Newspaper className="w-[18px] h-[18px] shrink-0" />
                <span>Market Pulse News</span>
              </NavLink>
              <NavLink to="/dashboard/profile" className={navItemClass} onClick={() => setSidebarOpen(false)}>
                <User className="w-[18px] h-[18px] shrink-0" />
                <span>Personal &amp; Profile</span>
              </NavLink>
            </div>

            {isAdmin && (
              <div className="pt-2.5 mt-2 border-t border-slate-100">
                <span className="px-3 text-[10.5px] font-bold uppercase tracking-wider text-amber-700 block mb-1">
                  Staff Administration
                </span>
                <NavLink
                  to="/admin"
                  className="flex items-center gap-3 px-4 py-2.5 rounded-2xl text-[13.5px] font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 transition-colors"
                >
                  <Shield className="w-[18px] h-[18px] text-amber-600" />
                  Admin Console
                </NavLink>
              </div>
            )}
          </div>
        </nav>

        {/* Bottom Utility Actions */}
        <div className="p-3.5 space-y-1 shrink-0 bg-white/95 border-t border-slate-100">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3.5 px-4 py-2.5 rounded-xl text-[13.5px] font-bold text-rose-600 hover:bg-rose-50 transition-colors"
          >
            <LogOut className="w-[18px] h-[18px]" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Right Main Pane (Locked Top Header + Independent Scrollable Body) */}
      <div className="flex-1 flex flex-col min-w-0 md:h-screen md:overflow-hidden">
        {/* Desktop Pinned Workspace Header */}
        <header className="hidden md:flex items-center justify-between h-[68px] px-8 bg-white/80 backdrop-blur-xl border-b border-slate-300/70 shrink-0 z-20">
          <div className="min-w-0">
            <h2 className="text-base font-extrabold text-navy-950 tracking-tight truncate">
              {pageMeta.title}
            </h2>
            <p className="text-xs text-slate-500 truncate">{pageMeta.subtitle}</p>
          </div>

          <div className="flex items-center gap-3 shrink-0 relative">
            <button
              type="button"
              onClick={toggleNotifications}
              className="relative p-2 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 hover:text-navy-950 transition-colors"
              title="Notifications & Desk Alerts"
            >
              <Bell className="w-4 h-4" />
              {hasUnread && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white" />
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-12 w-80 bg-white border border-slate-200 rounded-2xl shadow-xl p-3 z-40">
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
                  <span className="text-xs font-extrabold text-navy-950 uppercase tracking-wider">
                    Desk Alerts &amp; Insights
                  </span>
                  <button
                    type="button"
                    onClick={() => setNotifOpen(false)}
                    className="text-slate-400 hover:text-navy-950"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                {notifications.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">No recent announcements.</p>
                ) : (
                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {notifications.map((item) => (
                      <div key={`${item.kind}-${item.id}`} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-blue-50 text-finblue-700">
                            {item.kind}
                          </span>
                          <span className="text-[10px] text-slate-400">{item.extra?.date || ''}</span>
                        </div>
                        <p className="text-xs font-bold text-navy-950 mt-1">{item.title}</p>
                        {(item.extra?.message || item.subtitle) && (
                          <p className="text-[11px] text-slate-600 mt-0.5 line-clamp-2">
                            {item.extra?.message || item.subtitle}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-700">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              {feedMode === 'DEMO' ? 'Investor Portal • Demo' : 'Investor Portal • Live'}
            </span>
          </div>
        </header>

        {/* Scrollable Content Viewport ONLY */}
        <main className="flex-1 overflow-y-auto p-4 pb-24 sm:p-6 md:pb-8 lg:p-8 touch-scroll">
          {impersonatedBy && (
            <div className="mb-4 px-4 py-2.5 rounded-2xl bg-navy-950 text-white flex flex-wrap items-center justify-between gap-2 shadow-sm">
              <div className="flex items-center gap-2 text-xs">
                <Shield className="w-4 h-4 text-amber-400 shrink-0" />
                <span>
                  Viewing Client Panel as <strong>{user?.full_name}</strong>
                  {user?.client_code ? ` (${user.client_code})` : ''} · Signed in by{' '}
                  <strong>{impersonatedBy.full_name}</strong> ({impersonatedBy.role})
                </span>
              </div>
              <button
                type="button"
                disabled={exitingImpersonation}
                onClick={async () => {
                  try {
                    setExitingImpersonation(true);
                    await exitImpersonation();
                    navigate('/admin/users');
                  } catch {
                    setExitingImpersonation(false);
                  }
                }}
                className="px-3 py-1 rounded-xl bg-amber-400 hover:bg-amber-300 text-navy-950 text-xs font-extrabold transition-colors disabled:opacity-60"
              >
                {exitingImpersonation ? 'Returning...' : 'Return to Admin'}
              </button>
            </div>
          )}
          <Outlet />
        </main>
      </div>

      {/* Mobile Web-to-App Bottom Navigation Bar */}
      <nav
        aria-label="User App Bottom Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-xl border-t border-slate-200/80 shadow-[0_-8px_24px_-6px_rgba(7,14,29,0.08)] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 h-[64px] max-w-lg mx-auto px-1">
          {[
            { to: '/dashboard', label: 'Home', icon: Home, end: true },
            { to: '/dashboard/watchlist', label: 'Watchlist', icon: Star },
            { to: '/dashboard/trades', label: 'Portfolio', icon: Briefcase },
            { to: '/dashboard/enquiries', label: 'Orders', icon: ClipboardList },
            { to: '/dashboard/profile', label: 'Profile', icon: User }
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.end}
                onClick={() => {
                  setNotifOpen(false);
                  setSidebarOpen(false);
                }}
                className={({ isActive }) =>
                  `relative flex flex-col items-center justify-center gap-1 min-h-[48px] rounded-2xl transition-all active:scale-95 select-none ${
                    isActive ? 'text-finblue-600' : 'text-slate-500 hover:text-navy-950'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span className="absolute top-0 w-7 h-[3px] rounded-full bg-finblue-600" />
                    )}
                    <div
                      className={`flex items-center justify-center w-9 h-7 rounded-full transition-colors ${
                        isActive ? 'bg-finblue-600/10 text-finblue-600' : ''
                      }`}
                    >
                      <Icon className="w-[18px] h-[18px]" strokeWidth={isActive ? 2.4 : 1.9} />
                    </div>
                    <span
                      className={`text-[10px] leading-none tracking-tight ${
                        isActive ? 'font-extrabold text-finblue-700' : 'font-semibold'
                      }`}
                    >
                      {tab.label}
                    </span>
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      </nav>
      {/* Mobile / Header Investor Wallet Modal (Matches Reference Mobile Wallet UI) */}
      {walletOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-100 md:bg-navy-950/70 md:backdrop-blur-sm flex items-stretch md:items-center justify-center md:p-4 overflow-y-auto"
          onClick={() => setWalletOpen(false)}
        >
          <div
            className="bg-[#F3F6FB] md:bg-white md:rounded-3xl md:border md:border-slate-200/90 md:shadow-2xl max-w-md w-full min-h-full md:min-h-0 overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Bar */}
            <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-md px-4 py-3 border-b border-slate-200/70 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setWalletOpen(false)}
                className="p-1.5 -ml-1.5 rounded-full text-navy-950 hover:bg-slate-100"
                aria-label="Close wallet"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h3 className="text-sm font-extrabold text-navy-950">Funds</h3>
              <span className="w-8" />
            </div>

            <div className="p-4 space-y-4 pb-8">
              {/* Institutional Navy-Teal Main Wallet Card */}
              <div className="bg-gradient-to-br from-[#070E1D] via-[#0F1E3A] to-[#0F3443] text-white rounded-2xl p-4 shadow-lg shadow-navy-950/25 border border-white/10 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                    <Wallet className="w-4 h-4 text-emerald-400" />
                    <span>Main Wallet</span>
                  </div>
                  <div className="inline-flex items-center gap-1.5 pl-2.5 pr-1 py-0.5 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold text-white">
                    <span className="tabular-nums">{user?.client_code || 'Investor'}</span>
                    <span className="w-5 h-5 rounded-full bg-emerald-400 text-navy-950 flex items-center justify-center text-[10px] font-extrabold">
                      {user?.full_name?.charAt(0).toUpperCase() || 'U'}
                    </span>
                  </div>
                </div>

                <p className="text-2xl font-extrabold tracking-tight tabular-nums">
                  {formatINR(availableWalletBalance)}
                </p>

                <div className="grid grid-cols-2 gap-2.5">
                  <Link
                    to="/dashboard/funds?type=PAYOUT"
                    onClick={() => setWalletOpen(false)}
                    className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <ArrowDown className="w-3.5 h-3.5" /> Withdraw
                  </Link>
                  <Link
                    to="/dashboard/funds?type=PAYIN"
                    onClick={() => setWalletOpen(false)}
                    className="py-2.5 px-3 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-navy-950 text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-xs transition-colors"
                  >
                    <ArrowUp className="w-3.5 h-3.5" /> + Add Funds
                  </Link>
                </div>
              </div>

              {/* 3 Quick Action Tiles */}
              <div className="bg-white rounded-2xl border border-slate-200/80 p-3 grid grid-cols-3 gap-2 shadow-2xs">
                <Link
                  to="/dashboard/funds?type=PAYIN"
                  onClick={() => setWalletOpen(false)}
                  className="flex flex-col items-center gap-1.5 py-2 rounded-xl hover:bg-slate-50 transition-colors"
                >
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <ArrowUp className="w-4 h-4" />
                  </div>
                  <span className="text-[11px] font-bold text-slate-700">Add Fund</span>
                </Link>
                <Link
                  to="/dashboard/funds?type=PAYOUT"
                  onClick={() => setWalletOpen(false)}
                  className="flex flex-col items-center gap-1.5 py-2 rounded-xl hover:bg-slate-50 transition-colors"
                >
                  <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
                    <ArrowDown className="w-4 h-4" />
                  </div>
                  <span className="text-[11px] font-bold text-slate-700">Withdraw</span>
                </Link>
                <Link
                  to="/dashboard/reports"
                  onClick={() => setWalletOpen(false)}
                  className="flex flex-col items-center gap-1.5 py-2 rounded-xl hover:bg-slate-50 transition-colors"
                >
                  <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                    <Receipt className="w-4 h-4" />
                  </div>
                  <span className="text-[11px] font-bold text-slate-700">Statement</span>
                </Link>
              </div>

              {/* Funds Summary (2x2 Compact Grid) */}
              <div className="space-y-2">
                <h4 className="text-xs font-extrabold text-navy-950 px-1">Funds Summary</h4>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="bg-white rounded-2xl border border-slate-200/80 p-3 shadow-2xs">
                    <span className="text-[10.5px] font-semibold text-slate-500 block">Available Funds</span>
                    <span className="text-sm font-extrabold text-navy-950 tabular-nums mt-0.5 block">
                      {formatINR(availableWalletBalance)}
                    </span>
                  </div>
                  <div className="bg-white rounded-2xl border border-slate-200/80 p-3 shadow-2xs">
                    <span className="text-[10.5px] font-semibold text-slate-500 block">Ledger Balance</span>
                    <span className="text-sm font-extrabold text-navy-950 tabular-nums mt-0.5 block">
                      {formatINR(ledgerBalance)}
                    </span>
                  </div>
                  <div className="bg-white rounded-2xl border border-slate-200/80 p-3 shadow-2xs">
                    <span className="text-[10.5px] font-semibold text-slate-500 block">Funds Added Today</span>
                    <span className="text-sm font-extrabold text-emerald-600 tabular-nums mt-0.5 block">
                      +{formatINR(fundAddToday)}
                    </span>
                  </div>
                  <div className="bg-white rounded-2xl border border-slate-200/80 p-3 shadow-2xs">
                    <span className="text-[10.5px] font-semibold text-slate-500 block">Used Margin</span>
                    <span className="text-sm font-extrabold text-navy-950 tabular-nums mt-0.5 block">
                      {formatINR(totalMarginUsed)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Margin Used Breakdown (3-Column Grid) */}
              <div className="space-y-2">
                <h4 className="text-xs font-extrabold text-navy-950 px-1">Margin Used</h4>
                <div className="grid grid-cols-3 gap-2">
                  <div className="bg-white rounded-2xl border border-slate-200/80 p-2.5 shadow-2xs space-y-1">
                    <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                      <Activity className="w-3.5 h-3.5" />
                    </div>
                    <span className="text-[10px] font-semibold text-slate-500 block">Booked F&amp;O</span>
                    <span className="text-xs font-extrabold text-navy-950 tabular-nums block">
                      {formatINR(bookedFnOMargin)}
                    </span>
                  </div>
                  <div className="bg-white rounded-2xl border border-slate-200/80 p-2.5 shadow-2xs space-y-1">
                    <div className="w-7 h-7 rounded-lg bg-blue-50 text-[#0D52F4] flex items-center justify-center">
                      <Layers className="w-3.5 h-3.5" />
                    </div>
                    <span className="text-[10px] font-semibold text-slate-500 block">Equity</span>
                    <span className="text-xs font-extrabold text-navy-950 tabular-nums block">
                      {formatINR(bookedEquityMargin)}
                    </span>
                  </div>
                  <div className="bg-white rounded-2xl border border-slate-200/80 p-2.5 shadow-2xs space-y-1">
                    <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                      <TrendingUp className="w-3.5 h-3.5" />
                    </div>
                    <span className="text-[10px] font-semibold text-slate-500 block">ETF Today</span>
                    <span className="text-xs font-extrabold text-navy-950 tabular-nums block">
                      {formatINR(bookedEtfTodayMargin)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Market & Tools Card */}
              <div className="space-y-2">
                <div className="px-1">
                  <h4 className="text-xs font-extrabold text-navy-950">Market &amp; Tools</h4>
                  <p className="text-[10.5px] text-slate-500">Calculators, schedules &amp; updates</p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 shadow-2xs">
                  <button
                    type="button"
                    onClick={() => setWalletInfoModal('CALCULATOR')}
                    className="w-full text-left px-4 py-3 flex items-center justify-between gap-2 hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                        <Calculator className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-navy-950 block">Brokerage Calculator</span>
                        <span className="text-[10.5px] text-slate-500 block">Estimate charges &amp; tax</span>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>

                  <Link
                    to="/dashboard/news"
                    onClick={() => setWalletOpen(false)}
                    className="px-4 py-3 flex items-center justify-between gap-2 hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-blue-50 text-[#0D52F4] flex items-center justify-center shrink-0">
                        <NewspaperIcon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-navy-950 block">Market News</span>
                        <span className="text-[10.5px] text-slate-500 block">Latest update</span>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </Link>

                  {[
                    { key: 'TIMINGS', title: 'Market Timings', sub: 'Trading hours', icon: Clock, tone: 'bg-emerald-50 text-emerald-600' },
                    { key: 'HOLIDAYS', title: 'Market Holidays', sub: 'Close dates', icon: Calendar, tone: 'bg-rose-50 text-rose-600' }
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setWalletInfoModal(item.key)}
                        className="w-full text-left px-4 py-3 flex items-center justify-between gap-2 hover:bg-slate-50 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${item.tone}`}>
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <span className="text-xs font-bold text-navy-950 block">{item.title}</span>
                            <span className="text-[10.5px] text-slate-500 block">{item.sub}</span>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Reports & Statements Quick Links */}
              <div className="space-y-2">
                <div className="px-1">
                  <h4 className="text-xs font-extrabold text-navy-950">Reports &amp; Statements</h4>
                  <p className="text-[10.5px] text-slate-500">Access your trading data</p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 shadow-2xs">
                  {[
                    { to: '/dashboard/reports', title: 'Profit & Loss', sub: 'Performance analytics', icon: TrendingUp, tone: 'bg-emerald-50 text-emerald-600', badge: 'NEW' },
                    { to: '/dashboard/funds', title: 'Fund Transactions', sub: 'Deposits & withdrawals', icon: Wallet, tone: 'bg-amber-50 text-amber-600' },
                    { to: '/dashboard/reports', title: 'Statement (Ledger)', sub: 'Transaction history', icon: FileSpreadsheet, tone: 'bg-blue-50 text-[#0D52F4]' },
                    { to: '/dashboard/reports', title: 'Trades & Charges', sub: 'Detailed breakdown', icon: ArrowLeftRight, tone: 'bg-indigo-50 text-indigo-600' },
                    { to: '/dashboard/reports', title: 'Download Reports', sub: 'Excel & PDF format', icon: Download, tone: 'bg-slate-100 text-slate-700' }
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.title}
                        to={item.to}
                        onClick={() => setWalletOpen(false)}
                        className="px-4 py-3 flex items-center justify-between gap-2 hover:bg-slate-50 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${item.tone}`}>
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-navy-950">{item.title}</span>
                              {item.badge && (
                                <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-600 text-[9px] font-extrabold">
                                  {item.badge}
                                </span>
                              )}
                            </div>
                            <span className="text-[10.5px] text-slate-500 block">{item.sub}</span>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                      </Link>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Market Timings / Holidays / Brokerage Calculator Info Modal */}
      {walletInfoModal && (
        <div
          className="fixed inset-0 z-[60] bg-navy-950/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setWalletInfoModal(null)}
        >
          <div
            className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-navy-950">
                {walletInfoModal === 'TIMINGS'
                  ? 'Market Timings (IST)'
                  : walletInfoModal === 'HOLIDAYS'
                  ? 'Market Holidays (NSE / BSE)'
                  : 'Brokerage Calculator'}
              </h3>
              <button
                type="button"
                onClick={() => setWalletInfoModal(null)}
                className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 text-xs">
              {walletInfoModal === 'TIMINGS' && (
                <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 bg-slate-50/60">
                  {[
                    { seg: 'Pre-Open Session (Equity)', time: '09:00 AM – 09:08 AM' },
                    { seg: 'Normal Market (NSE / BSE)', time: '09:15 AM – 03:30 PM' },
                    { seg: 'NFO Futures & Options', time: '09:15 AM – 03:30 PM' },
                    { seg: 'Currency Derivatives', time: '09:00 AM – 05:00 PM' },
                    { seg: 'MCX Commodities', time: '09:00 AM – 11:30 PM' }
                  ].map((r) => (
                    <div key={r.seg} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-700">{r.seg}</span>
                      <span className="font-extrabold text-navy-950 tabular-nums">{r.time}</span>
                    </div>
                  ))}
                </div>
              )}

              {walletInfoModal === 'HOLIDAYS' && (
                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 rounded-2xl border border-slate-200/80 bg-slate-50/60">
                  {[
                    { date: '26 Jan 2026', day: 'Republic Day' },
                    { date: '03 Mar 2026', day: 'Holi' },
                    { date: '26 Mar 2026', day: 'Shri Ram Navami' },
                    { date: '31 Mar 2026', day: 'Mahavir Jayanti' },
                    { date: '03 Apr 2026', day: 'Good Friday' },
                    { date: '14 Apr 2026', day: 'Dr. Baba Saheb Ambedkar Jayanti' },
                    { date: '01 May 2026', day: 'Maharashtra Day' },
                    { date: '15 Aug 2026', day: 'Independence Day' },
                    { date: '02 Oct 2026', day: 'Mahatma Gandhi Jayanti' },
                    { date: '20 Oct 2026', day: 'Dussehra' },
                    { date: '08 Nov 2026', day: 'Diwali (Laxmi Pujan)' },
                    { date: '25 Dec 2026', day: 'Christmas' }
                  ].map((h) => (
                    <div key={h.date} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-700">{h.day}</span>
                      <span className="font-extrabold text-rose-600 tabular-nums">{h.date}</span>
                    </div>
                  ))}
                </div>
              )}

              {walletInfoModal === 'CALCULATOR' && (() => {
                const qty = Math.max(0, Number(calcQty) || 0);
                const price = Math.max(0, Number(calcPrice) || 0);
                const turnover = qty * price;
                const brokerage = turnover > 0 ? 10 : 0;
                const stt = turnover * 0.001;
                const exchangeTxn = turnover * 0.0000325;
                const gst = (brokerage + exchangeTxn) * 0.18;
                const sebi = turnover * 0.000001;
                const stamp = calcSide === 'BUY' ? turnover * 0.00015 : 0;
                const totalCharges = brokerage + stt + exchangeTxn + gst + sebi + stamp;
                return (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100">
                      {['BUY', 'SELL'].map((side) => (
                        <button
                          key={side}
                          type="button"
                          onClick={() => setCalcSide(side)}
                          className={`py-1.5 rounded-lg font-extrabold text-xs ${
                            calcSide === side
                              ? side === 'BUY'
                                ? 'bg-emerald-600 text-white'
                                : 'bg-rose-600 text-white'
                              : 'text-slate-600'
                          }`}
                        >
                          {side}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10.5px] font-bold text-slate-500 block mb-1">Quantity</label>
                        <input
                          type="number"
                          min="1"
                          value={calcQty}
                          onChange={(e) => setCalcQty(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-bold text-navy-950"
                        />
                      </div>
                      <div>
                        <label className="text-[10.5px] font-bold text-slate-500 block mb-1">Price (₹)</label>
                        <input
                          type="number"
                          min="1"
                          value={calcPrice}
                          onChange={(e) => setCalcPrice(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-bold text-navy-950"
                        />
                      </div>
                    </div>
                    <div className="rounded-2xl border border-slate-200/80 bg-slate-50 p-3 space-y-1.5">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Turnover</span>
                        <span className="font-bold text-navy-950 tabular-nums">₹{turnover.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Brokerage (Max ₹10)</span>
                        <span className="font-semibold text-slate-800 tabular-nums">₹{brokerage.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">STT + Exchange + SEBI + Stamp</span>
                        <span className="font-semibold text-slate-800 tabular-nums">₹{(stt + exchangeTxn + sebi + stamp).toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">GST (18%)</span>
                        <span className="font-semibold text-slate-800 tabular-nums">₹{gst.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between pt-1.5 border-t border-slate-200">
                        <span className="font-extrabold text-navy-950">Est. Total Charges</span>
                        <span className="font-extrabold text-[#0D52F4] tabular-nums">₹{totalCharges.toFixed(2)}</span>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* First-Login Temporary Password Change Modal */}
      {Boolean(user?.must_change_password) && !impersonatedBy && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-navy-950">Change Temporary Password</h3>
                <p className="text-xs text-slate-500">
                  For your security, please set your own permanent password before continuing.
                </p>
              </div>
            </div>

            <form onSubmit={handleForcePasswordChange} className="space-y-3">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700">Temporary / Current Password *</label>
                <div className="relative">
                  <input
                    type={showTempPwds ? 'text' : 'password'}
                    required
                    value={tempCurrentPwd}
                    onChange={(e) => setTempCurrentPwd(e.target.value)}
                    placeholder="Enter temporary password from email"
                    className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-navy-950 focus:bg-white focus:border-finblue-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowTempPwds((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-navy-950"
                  >
                    {showTempPwds ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700">New Password *</label>
                <input
                  type={showTempPwds ? 'text' : 'password'}
                  required
                  value={tempNewPwd}
                  onChange={(e) => setTempNewPwd(e.target.value)}
                  placeholder="Min 8 chars (A-Z, a-z, 0-9, special)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-navy-950 focus:bg-white focus:border-finblue-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700">Confirm New Password *</label>
                <input
                  type={showTempPwds ? 'text' : 'password'}
                  required
                  value={tempConfirmPwd}
                  onChange={(e) => setTempConfirmPwd(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-navy-950 focus:bg-white focus:border-finblue-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={savingTempPwd}
                className="w-full py-2.5 px-4 rounded-xl bg-navy-950 hover:bg-finblue-600 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-50"
              >
                {savingTempPwd ? 'Updating Password...' : 'Update Password & Continue'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Mobile Post-Login Investor Awareness Sheet */}
      <InvestorAwarenessSheet userId={user?.id} />
    </div>
  );
};
