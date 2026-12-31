import React, { useEffect, useRef, useState } from 'react';
import { NavLink, Link, Outlet, useNavigate, Navigate, useLocation } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { FinvexaLogo } from '../components/common/FinvexaLogo';
import {
  ShieldCheck,
  LayoutDashboard,
  Inbox,
  Users,
  TrendingUp,
  MessageSquare,
  FileText,
  ArrowLeft,
  LogOut,
  Menu,
  X,
  Search,
  Wallet,
  CandlestickChart,
  PlusCircle,
  Activity,
  Briefcase,
  History,
  SlidersHorizontal,
  Megaphone,
  LineChart,
  CreditCard,
  Mail,
  Bell,
  Headphones,
  MessageSquareHeart,
  UserX,
  PhoneCall,
  Camera,
  Loader2
} from 'lucide-react';

const adminPageMeta = {
  '/admin': {
    title: 'Executive Overview',
    subtitle: 'Client status summary (Total, Approved, Pending, Reject, Blocked) & live desk queue'
  },
  '/admin/funds': {
    title: 'Client PayIn / Payout & History',
    subtitle: 'Add or withdraw client funds and process incoming PayIn / Payout requests'
  },
  '/admin/trades': {
    title: 'Client Trades (Equity, F&O & MCX)',
    subtitle: 'Admin-managed trade placement & settlement for NSE, NFO Future/Options & MCX Options/Futures'
  },
  '/admin/kyc': {
    title: 'Demat KYC Verification Queue',
    subtitle: 'Inspect 5-step onboarding proofs, Aadhaar/PAN status & activate partner Demat'
  },
  '/admin/enquiries': {
    title: 'Broker Enquiry Desk',
    subtitle: 'Track incoming Buy/Sell callback requests, notes & CSV exports'
  },
  '/admin/brokers': {
    title: 'Broker ID & Mobile References',
    subtitle: 'Assign Broker IDs & mobile numbers displayed in Buy/Sell Contact Broker modal'
  },
  '/admin/users': {
    title: 'User Accounts Directory',
    subtitle: 'Manage investor identities, KYC statuses & account controls'
  },
  '/admin/stocks': {
    title: 'Securities Directory',
    subtitle: 'Create, update, or deactivate listed equity universe records'
  },
  '/admin/messages': {
    title: 'Support & Contact Inbox',
    subtitle: 'Review public contact desk messages and resolution status'
  },
  '/admin/logs': {
    title: 'Security & Audit Logs',
    subtitle: 'Immutable log of admin logins, KYC reviews & status transitions'
  },
  '/admin/promotions': {
    title: 'Promotions Ads',
    subtitle: 'Manage promotional banners, referral offers, and ad placements'
  },
  '/admin/market-insights': {
    title: 'Market Insights',
    subtitle: 'Publish index outlooks, sectoral notes, and analyst research calls'
  },
  '/admin/tax-subscription': {
    title: 'Tax & Subscription',
    subtitle: 'Configure AMC plans, brokerage slabs, and statutory GST/STT rules'
  },
  '/admin/bulk-email': {
    title: 'Bulk Email',
    subtitle: 'Send targeted email announcements to client segments'
  },
  '/admin/notifications': {
    title: 'Notifications',
    subtitle: 'Broadcast real-time in-app, SMS, and push alerts to investors'
  },
  '/admin/broker-support': {
    title: 'Broker Support',
    subtitle: 'Handle priority client support queries and RM escalations'
  },
  '/admin/feedback-tickets': {
    title: 'Feedback Ticket',
    subtitle: 'Review client ratings, suggestions, and product feedback'
  },
  '/admin/account-closure': {
    title: 'Account Closure',
    subtitle: 'Verify zero open positions/balance and process Demat closure requests'
  }
};

const ADMIN_IDLE_TIMEOUT_MS = 30 * 1000;
const ADMIN_LAST_ACTIVE_KEY = 'finvexa_admin_last_active';

export const AdminLayout = () => {
  const { user, loading, isAdmin, isSuperAdmin, isBroker, logout, uploadAvatar } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [brokerProfileOpen, setBrokerProfileOpen] = useState(false);
  const [desktopProfileOpen, setDesktopProfileOpen] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [privacyShieldActive, setPrivacyShieldActive] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');
  const [quickResults, setQuickResults] = useState([]);
  const [showQuickResults, setShowQuickResults] = useState(false);
  const idleLoggingOutRef = useRef(false);
  const avatarInputRef = useRef(null);

  const apiBase = import.meta.env.VITE_API_BASE_URL || '/api';
  const avatarSrc = user?.avatar_url
    ? (user.avatar_url.startsWith('/api/')
        ? `${apiBase.replace(/\/$/, '')}${user.avatar_url.slice(4)}`
        : user.avatar_url)
    : null;

  const triggerAvatarPicker = () => {
    if (uploadingAvatar) return;
    avatarInputRef.current?.click();
  };

  const handleAvatarFileChange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!/^image\/(png|jpeg|jpg|webp)$/i.test(file.type)) {
      addToast('Please choose a PNG, JPG, or WebP image.', 'error');
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      addToast('Profile image must be smaller than 3 MB.', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result;
      const isValidImage = await new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img.naturalWidth > 0 && img.naturalHeight > 0);
        img.onerror = () => resolve(false);
        img.src = dataUrl;
      });
      if (!isValidImage) {
        addToast('Invalid or corrupted image file. Please select a genuine PNG, JPG, or WebP image.', 'error');
        return;
      }
      try {
        setUploadingAvatar(true);
        await uploadAvatar(dataUrl);
        addToast('Profile photo updated!', 'success');
      } catch (err) {
        addToast(err.message || 'Could not update profile photo.', 'error');
      } finally {
        setUploadingAvatar(false);
      }
    };
    reader.onerror = () => {
      addToast('Failed to read selected image file.', 'error');
    };
    reader.readAsDataURL(file);
  };

  const renderBrokerAvatar = (sizeClass = 'text-xs') => (
    avatarSrc ? (
      <img
        src={avatarSrc}
        alt={user?.full_name || 'Broker'}
        className="w-full h-full rounded-full object-cover"
      />
    ) : (
      <div className={`w-full h-full rounded-full bg-[#0B1528] text-white flex items-center justify-center font-extrabold ${sizeClass}`}>
        {user?.full_name?.charAt(0).toUpperCase() || 'B'}
      </div>
    )
  );

  const renderBrokerProfileMenu = (onClose) => (
    <>
      <div
        onClick={onClose}
        className="fixed inset-0 z-40 bg-slate-950/40 backdrop-blur-xs"
        aria-hidden="true"
      />
      <div className="absolute right-4 top-14 w-72 bg-white text-navy-950 rounded-2xl border border-slate-200 shadow-2xl p-3.5 z-50 space-y-3">
        <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
          <button
            type="button"
            onClick={triggerAvatarPicker}
            disabled={uploadingAvatar}
            title="Upload profile photo"
            className="relative w-11 h-11 rounded-full p-[2px] bg-gradient-to-tr from-[#070E1D] to-finblue-600 shrink-0 group focus:outline-none"
          >
            {renderBrokerAvatar('text-sm')}
            <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-finblue-600 text-white border-2 border-white flex items-center justify-center shadow-xs group-hover:bg-finblue-700 transition-colors">
              {uploadingAvatar ? <Loader2 className="w-2.5 h-2.5 animate-spin" /> : <Camera className="w-2.5 h-2.5" />}
            </span>
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-extrabold text-navy-950 truncate">{user?.full_name || 'Partner Broker'}</p>
            <p className="text-[11px] text-slate-500 truncate">{user?.email}</p>
            <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-700">
              Broker ID: {user?.managed_broker_code || 'PARTNER'}
            </span>
          </div>
        </div>

        <div className="space-y-1 text-xs">
          <Link
            to="/admin/kyc"
            onClick={onClose}
            className="flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-50 font-semibold text-slate-700"
          >
            <span>Demat KYC Queue</span>
            <ShieldCheck className="w-4 h-4 text-finblue-600" />
          </Link>
          <Link
            to="/admin/enquiries"
            onClick={onClose}
            className="flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-50 font-semibold text-slate-700"
          >
            <span>Broker Enquiries</span>
            <Inbox className="w-4 h-4 text-indigo-600" />
          </Link>
          <Link
            to="/admin/funds?tab=history"
            onClick={onClose}
            className="flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-50 font-semibold text-slate-700"
          >
            <span>Transaction History</span>
            <History className="w-4 h-4 text-emerald-600" />
          </Link>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="w-full py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </>
  );

  // Broker-only anti-screenshot / privacy shield protection (does not apply to Super Admin)
  useEffect(() => {
    if (loading || !user || !isBroker) {
      setPrivacyShieldActive(false);
      return undefined;
    }

    let shieldTimer = null;
    const triggerTempShield = (message) => {
      setPrivacyShieldActive(true);
      if (message) addToast(message, 'error');
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText('').catch(() => {});
      }
      clearTimeout(shieldTimer);
      shieldTimer = setTimeout(() => {
        if (document.hasFocus() && !document.hidden) {
          setPrivacyShieldActive(false);
        }
      }, 2200);
    };

    const handleKeyDown = (e) => {
      const key = String(e.key || '').toLowerCase();
      const mod = e.ctrlKey || e.metaKey;

      if (e.key === 'PrintScreen') {
        e.preventDefault();
        triggerTempShield('Screenshots are restricted in the Broker Panel.');
        return;
      }

      if (mod && (key === 'p' || key === 's')) {
        e.preventDefault();
        addToast('Printing and saving pages are disabled in the Broker Panel.', 'error');
        return;
      }

      if (e.metaKey && e.shiftKey && ['3', '4', '5', 's'].includes(key)) {
        e.preventDefault();
        triggerTempShield('Screenshots are restricted in the Broker Panel.');
      }
    };

    const handleKeyUp = (e) => {
      if (e.key === 'PrintScreen') {
        e.preventDefault();
        triggerTempShield('Screenshots are restricted in the Broker Panel.');
      }
    };

    const handleBlur = () => setPrivacyShieldActive(true);
    const handleFocus = () => {
      if (!document.hidden) setPrivacyShieldActive(false);
    };
    const handleVisibility = () => {
      if (document.hidden) {
        setPrivacyShieldActive(true);
      } else if (document.hasFocus()) {
        setPrivacyShieldActive(false);
      }
    };

    const handleContextMenu = (e) => e.preventDefault();
    const handleDragStart = (e) => e.preventDefault();

    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('keyup', handleKeyUp, true);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('dragstart', handleDragStart);

    return () => {
      clearTimeout(shieldTimer);
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('keyup', handleKeyUp, true);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('dragstart', handleDragStart);
    };
  }, [loading, user, isBroker, addToast]);

  // Auto-logout admin after 30 seconds of inactivity across tabs (Admin only, not Broker)
  useEffect(() => {
    if (loading || !user || !isAdmin || isBroker) return undefined;

    idleLoggingOutRef.current = false;
    const now = Date.now();
    try {
      localStorage.setItem(ADMIN_LAST_ACTIVE_KEY, String(now));
    } catch {
      // ignore storage errors
    }

    let lastRecorded = now;
    const markActive = () => {
      const ts = Date.now();
      if (ts - lastRecorded < 500) return;
      lastRecorded = ts;
      try {
        localStorage.setItem(ADMIN_LAST_ACTIVE_KEY, String(ts));
      } catch {
        // ignore storage errors
      }
    };

    const events = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'click'];
    events.forEach((ev) => window.addEventListener(ev, markActive, { passive: true }));

    const intervalId = setInterval(async () => {
      if (idleLoggingOutRef.current) return;
      let lastActive = lastRecorded;
      try {
        const stored = Number(localStorage.getItem(ADMIN_LAST_ACTIVE_KEY));
        if (Number.isFinite(stored) && stored > lastActive) {
          lastActive = stored;
        }
      } catch {
        // ignore storage errors
      }

      if (Date.now() - lastActive >= ADMIN_IDLE_TIMEOUT_MS) {
        idleLoggingOutRef.current = true;
        try {
          localStorage.removeItem(ADMIN_LAST_ACTIVE_KEY);
        } catch {
          // ignore
        }
        addToast('Admin logged out automatically after 30s of inactivity.', 'info');
        await logout();
        navigate('/admin/login', { replace: true });
      }
    }, 1000);

    return () => {
      clearInterval(intervalId);
      events.forEach((ev) => window.removeEventListener(ev, markActive));
    };
  }, [loading, user, isAdmin, isBroker, logout, navigate, addToast]);

  useEffect(() => {
    const q = quickQuery.trim();
    if (!isAdmin || q.length < 2) {
      setQuickResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await api.get(`/admin/users?search=${encodeURIComponent(q)}`);
        if (res?.success && Array.isArray(res.data?.users)) {
          setQuickResults(res.data.users.slice(0, 6));
        }
      } catch {
        setQuickResults([]);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [quickQuery, isAdmin]);

  if (loading) {
    return (
      <div className="admin-panel font-poppins min-h-screen flex items-center justify-center bg-[#070E1D] text-white font-semibold text-sm">
        Verifying Administrative Credentials...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/admin/login" replace />;
  }
  if (!isAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  const superAdminOnlyPaths = [
    '/admin/brokers',
    '/admin/stocks',
    '/admin/messages',
    '/admin/logs',
    '/admin/promotions',
    '/admin/market-insights',
    '/admin/tax-subscription',
    '/admin/bulk-email',
    '/admin/notifications',
    '/admin/broker-support',
    '/admin/feedback-tickets',
    '/admin/account-closure',
  ];
  if (isBroker && superAdminOnlyPaths.includes(location.pathname)) {
    return <Navigate to="/admin" replace />;
  }

  const pageMeta = adminPageMeta[location.pathname] || adminPageMeta['/admin'];

  const handleLogout = async () => {
    await logout();
    navigate('/admin/login');
  };

  const navItemClass = ({ isActive }) =>
    `flex items-center gap-3 px-3 py-2 rounded-lg text-[12.5px] font-medium transition-all ${
      isActive
        ? 'bg-finblue-600 text-white font-semibold shadow-sm shadow-finblue-600/25'
        : 'text-slate-300/90 hover:text-white hover:bg-white/[0.08]'
    }`;

  const subTabLinkClass = (path, tab, isDefault = false) => {
    const currentTab = new URLSearchParams(location.search).get('tab');
    const active = location.pathname === path && (currentTab === tab || (!currentTab && isDefault));
    return `flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-[12px] font-medium transition-all ${
      active
        ? 'bg-finblue-600 text-white font-semibold shadow-sm shadow-finblue-600/25'
        : 'text-slate-300/90 hover:text-white hover:bg-white/[0.08]'
    }`;
  };

  return (
    <div className={`admin-panel font-poppins min-h-screen w-full overflow-x-clip md:h-screen md:overflow-hidden bg-[#F1F5F9] flex flex-col md:flex-row ${isBroker ? 'broker-protected relative' : ''}`}>
      {/* Broker-Only Privacy Shield Overlay (activates on PrintScreen / Window Blur / Tab Switch) */}
      {isBroker && privacyShieldActive && (
        <div className="fixed inset-0 z-[100] bg-[#070E1D]/95 backdrop-blur-xl text-white flex flex-col items-center justify-center p-6 text-center select-none">
          <div className="w-14 h-14 rounded-2xl bg-rose-500/20 border border-rose-400/40 flex items-center justify-center mb-4">
            <ShieldCheck className="w-7 h-7 text-rose-300" />
          </div>
          <h2 className="text-lg sm:text-xl font-extrabold tracking-tight">Broker Privacy Shield Active</h2>
          <p className="text-xs sm:text-sm text-slate-300 max-w-md mt-2 leading-relaxed">
            Screen capture, printing, and background viewing are restricted in the Broker Panel. Click back inside this window to resume.
          </p>
        </div>
      )}
      {/* Mobile Top Header: Native App Bar for Broker, Original Compact Bar for Admin */}
      {isBroker ? (
        <div className="md:hidden sticky top-0 z-30 flex items-center justify-between gap-2 px-4 py-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] bg-[#0B1528]/95 backdrop-blur-xl text-white border-b border-slate-800 shadow-[0_2px_14px_rgba(7,14,29,0.18)]">
          <div className="flex items-center gap-2 min-w-0">
            <FinvexaLogo size="sm" variant="dark" showTagline={false} linkTo="/admin" />
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-[10px] font-semibold text-emerald-300 uppercase tracking-wider shrink-0">
              {user?.managed_broker_code || 'Broker'}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setMobileSearchOpen(true)}
              className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/15 text-slate-200 flex items-center justify-center transition-all active:scale-95"
              aria-label="Quick find client"
              title="Find Client"
            >
              <Search className="w-[17px] h-[17px]" />
            </button>
            <Link
              to="/admin/kyc"
              className="w-9 h-9 rounded-full bg-finblue-600/25 hover:bg-finblue-600/40 border border-blue-400/30 text-blue-200 flex items-center justify-center transition-all active:scale-95"
              aria-label="KYC Queue"
              title="Demat KYC Queue"
            >
              <ShieldCheck className="w-[17px] h-[17px]" />
            </Link>
            <button
              type="button"
              onClick={() => setBrokerProfileOpen((prev) => !prev)}
              className="relative w-9 h-9 rounded-full p-[2px] bg-gradient-to-tr from-emerald-400 to-finblue-500 shrink-0 active:scale-95 transition-transform"
              aria-label="Broker Profile"
              title={user?.full_name || 'Broker Profile'}
            >
              {renderBrokerAvatar('text-xs')}
            </button>
          </div>

          {brokerProfileOpen && renderBrokerProfileMenu(() => setBrokerProfileOpen(false))}
        </div>
      ) : (
        <div className="md:hidden sticky top-0 z-30 flex items-center justify-between gap-2 px-4 py-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] bg-[#0B1528]/95 backdrop-blur-xl text-white border-b border-slate-800 shadow-[0_2px_14px_rgba(7,14,29,0.18)]">
          <div className="flex items-center gap-2 min-w-0">
            <FinvexaLogo size="sm" variant="dark" showTagline={false} linkTo="/admin" />
            <span className="px-2 py-0.5 rounded-full bg-finblue-600/25 border border-blue-400/30 text-[10px] font-semibold text-blue-200 uppercase tracking-wider shrink-0">
              Admin
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setMobileSearchOpen(true)}
              className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/15 text-slate-200 flex items-center justify-center transition-all active:scale-95"
              aria-label="Quick find client"
              title="Find Client"
            >
              <Search className="w-[17px] h-[17px]" />
            </button>
            <Link
              to="/admin/kyc"
              className="w-9 h-9 rounded-full bg-finblue-600/25 hover:bg-finblue-600/40 border border-blue-400/30 text-blue-200 flex items-center justify-center transition-all active:scale-95"
              aria-label="KYC Queue"
              title="Demat KYC Queue"
            >
              <ShieldCheck className="w-[17px] h-[17px]" />
            </Link>
            <button
              type="button"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/15 text-slate-200 flex items-center justify-center transition-all active:scale-95"
              aria-label="Toggle admin menu"
            >
              {sidebarOpen ? <X className="w-[18px] h-[18px]" /> : <Menu className="w-[18px] h-[18px]" />}
            </button>
          </div>
        </div>
      )}

      {/* Mobile Quick Client Search Modal (Broker) */}
      {isBroker && mobileSearchOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-start justify-center p-4 pt-16"
          onClick={() => setMobileSearchOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-3 border-b border-slate-100 flex items-center gap-2">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="text"
                autoFocus
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder={isBroker ? 'Search your clients (name, ID, PAN)...' : 'Quick find client (name, ID, PAN)...'}
                className="flex-1 text-xs text-navy-950 placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setMobileSearchOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-navy-950"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
              {quickQuery.trim().length < 2 ? (
                <div className="p-4 text-xs text-slate-400 text-center">Type at least 2 characters to search...</div>
              ) : quickResults.length === 0 ? (
                <div className="p-4 text-xs text-slate-500 text-center">No matching clients</div>
              ) : (
                quickResults.map((c) => (
                  <div key={c.id} className="p-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-navy-950 truncate">{c.full_name}</p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {c.client_code || `#${c.id}`} · {c.mobile_number || c.email}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setMobileSearchOpen(false);
                          navigate(`/admin/trades?tab=new-order&clientId=${c.id}`);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-navy-950 text-white text-[10.5px] font-semibold"
                      >
                        Trade
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMobileSearchOpen(false);
                          navigate('/admin/users');
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-[10.5px] font-semibold"
                      >
                        Clients
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Slide-Over Backdrop */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="md:hidden fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-xs"
          aria-hidden="true"
        />
      )}

      {/* Fixed Dark Navy Executive Sidebar */}
      <aside
        className={`${
          sidebarOpen ? 'flex fixed inset-y-0 left-0 z-50 w-[264px] shadow-2xl' : 'hidden'
        } md:static md:flex md:h-screen md:w-[264px] bg-gradient-to-b from-[#070E1D] via-[#0B1528] to-[#0F1E3A] text-slate-200 border-r border-slate-800/90 flex-col shrink-0`}
      >
        {/* Brand Header */}
        <div className="h-16 px-5 border-b border-white/10 hidden md:flex items-center justify-between shrink-0">
          <FinvexaLogo size="sm" variant="dark" linkTo="/admin" />
          <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-[10px] font-semibold text-emerald-300 uppercase tracking-wider">
            {isBroker ? 'Broker' : 'Admin'}
          </span>
        </div>

        {/* Grouped Navigation (Scrollable if viewport is short) */}
        <nav className="flex-1 px-3 py-3 flex flex-col justify-between overflow-y-auto touch-scroll">
          <div className="space-y-3 pb-2">
            <div className="space-y-0.5">
              <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400/80">
                Core Desk
              </p>
              <NavLink to="/admin" end className={navItemClass} onClick={() => setSidebarOpen(false)}>
                <LayoutDashboard className="w-4 h-4 shrink-0" />
                <span>Overview</span>
              </NavLink>
              <NavLink to="/admin/kyc" className={navItemClass} onClick={() => setSidebarOpen(false)}>
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Demat KYC Queue</span>
              </NavLink>
            </div>

            <div className="space-y-0.5 pt-2.5 border-t border-white/10">
              <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400/80">
                Order &amp; Trade
              </p>
              <Link
                to="/admin/trades?tab=new-order"
                className={subTabLinkClass('/admin/trades', 'new-order', true)}
                onClick={() => setSidebarOpen(false)}
              >
                <PlusCircle className="w-3.5 h-3.5 shrink-0" />
                <span>1. New Order</span>
              </Link>
              <Link
                to="/admin/trades?tab=open-position"
                className={subTabLinkClass('/admin/trades', 'open-position')}
                onClick={() => setSidebarOpen(false)}
              >
                <Activity className="w-3.5 h-3.5 shrink-0" />
                <span>2. Open Position</span>
              </Link>
              <Link
                to="/admin/trades?tab=holding-position"
                className={subTabLinkClass('/admin/trades', 'holding-position')}
                onClick={() => setSidebarOpen(false)}
              >
                <Briefcase className="w-3.5 h-3.5 shrink-0" />
                <span>3. Holding Position</span>
              </Link>
            </div>

            <div className="space-y-0.5 pt-2.5 border-t border-white/10">
              <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400/80">
                Payment &amp; Finance
              </p>
              {!isBroker && (
                <Link
                  to="/admin/funds?tab=requests"
                  className={subTabLinkClass('/admin/funds', 'requests', true)}
                  onClick={() => setSidebarOpen(false)}
                >
                  <Wallet className="w-3.5 h-3.5 shrink-0" />
                  <span>1. PayIn / Payout</span>
                </Link>
              )}
              <Link
                to="/admin/funds?tab=history"
                className={subTabLinkClass('/admin/funds', 'history', isBroker)}
                onClick={() => setSidebarOpen(false)}
              >
                <History className="w-3.5 h-3.5 shrink-0" />
                <span>{isBroker ? 'Transaction History' : '2. Transaction History'}</span>
              </Link>
              <Link
                to="/admin/funds?tab=wallets"
                className={subTabLinkClass('/admin/funds', 'wallets')}
                onClick={() => setSidebarOpen(false)}
              >
                <Users className="w-3.5 h-3.5 shrink-0" />
                <span>{isBroker ? 'Client Wallet' : '3. Client Wallet'}</span>
              </Link>
              {!isBroker && (
                <Link
                  to="/admin/funds?tab=manual"
                  className={subTabLinkClass('/admin/funds', 'manual')}
                  onClick={() => setSidebarOpen(false)}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                  <span>4. Manual PayIn / Out</span>
                </Link>
              )}
            </div>

            <div className="space-y-0.5 pt-2.5 border-t border-white/10">
              <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400/80">
                Operations
              </p>
              <NavLink to="/admin/enquiries" className={navItemClass} onClick={() => setSidebarOpen(false)}>
                <Inbox className="w-4 h-4 shrink-0" />
                <span>Broker Enquiries</span>
              </NavLink>
              {isSuperAdmin && (
                <NavLink to="/admin/brokers" className={navItemClass} onClick={() => setSidebarOpen(false)}>
                  <PhoneCall className="w-4 h-4 shrink-0" />
                  <span>Broker IDs &amp; Contacts</span>
                </NavLink>
              )}
              <NavLink to="/admin/users" className={navItemClass} onClick={() => setSidebarOpen(false)}>
                <Users className="w-4 h-4 shrink-0" />
                <span>{isBroker ? 'My Clients' : 'User Accounts'}</span>
              </NavLink>
              {isSuperAdmin && (
                <NavLink to="/admin/stocks" className={navItemClass} onClick={() => setSidebarOpen(false)}>
                  <TrendingUp className="w-4 h-4 shrink-0" />
                  <span>Stock Directory</span>
                </NavLink>
              )}
            </div>

            {isSuperAdmin && (
              <>
                <div className="space-y-0.5 pt-2.5 border-t border-white/10">
                  <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400/80">
                    Governance
                  </p>
                  <NavLink to="/admin/messages" className={navItemClass} onClick={() => setSidebarOpen(false)}>
                    <MessageSquare className="w-4 h-4 shrink-0" />
                    <span>Support Messages</span>
                  </NavLink>
                  <NavLink to="/admin/logs" className={navItemClass} onClick={() => setSidebarOpen(false)}>
                    <FileText className="w-4 h-4 shrink-0" />
                    <span>Audit Logs</span>
                  </NavLink>
                </div>

                <div className="space-y-0.5 pt-2.5 border-t border-white/10">
                  <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400/80">
                    Growth &amp; Engagement
                  </p>
                  <NavLink to="/admin/promotions" className={navItemClass} onClick={() => setSidebarOpen(false)}>
                    <Megaphone className="w-4 h-4 shrink-0" />
                    <span>Promotions Ads</span>
                  </NavLink>
                  <NavLink to="/admin/market-insights" className={navItemClass} onClick={() => setSidebarOpen(false)}>
                    <LineChart className="w-4 h-4 shrink-0" />
                    <span>Market Insights</span>
                  </NavLink>
                  <NavLink to="/admin/tax-subscription" className={navItemClass} onClick={() => setSidebarOpen(false)}>
                    <CreditCard className="w-4 h-4 shrink-0" />
                    <span>Tax &amp; Subscription</span>
                  </NavLink>
                  <NavLink to="/admin/bulk-email" className={navItemClass} onClick={() => setSidebarOpen(false)}>
                    <Mail className="w-4 h-4 shrink-0" />
                    <span>Bulk Email</span>
                  </NavLink>
                  <NavLink to="/admin/notifications" className={navItemClass} onClick={() => setSidebarOpen(false)}>
                    <Bell className="w-4 h-4 shrink-0" />
                    <span>Notifications</span>
                  </NavLink>
                </div>

                <div className="space-y-0.5 pt-2.5 border-t border-white/10">
                  <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400/80">
                    Support &amp; Closure
                  </p>
                  <NavLink to="/admin/broker-support" className={navItemClass} onClick={() => setSidebarOpen(false)}>
                    <Headphones className="w-4 h-4 shrink-0" />
                    <span>Broker Support</span>
                  </NavLink>
                  <NavLink to="/admin/feedback-tickets" className={navItemClass} onClick={() => setSidebarOpen(false)}>
                    <MessageSquareHeart className="w-4 h-4 shrink-0" />
                    <span>Feedback Ticket</span>
                  </NavLink>
                  <NavLink to="/admin/account-closure" className={navItemClass} onClick={() => setSidebarOpen(false)}>
                    <UserX className="w-4 h-4 shrink-0" />
                    <span>Account Closure</span>
                  </NavLink>
                </div>
              </>
            )}
          </div>
        </nav>

        {/* Bottom Utility Actions */}
        <div className="p-3 border-t border-white/10 space-y-1 shrink-0">
          <Link
            to="/dashboard"
            onClick={() => setSidebarOpen(false)}
            className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-white/[0.08] transition-colors"
          >
            <ArrowLeft className="w-4 h-4 text-slate-400" />
            <span>Switch to Investor View</span>
          </Link>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-rose-400 hover:bg-rose-500/15 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Right Main Pane (Pinned Top Bar + Clean Viewport Body) */}
      <div className="flex-1 flex flex-col min-w-0 md:h-screen md:overflow-hidden">
        <header className="hidden md:flex items-center justify-between h-16 px-6 lg:px-8 bg-white border-b border-slate-200 shrink-0 z-20">
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-navy-950 tracking-tight truncate">
              {pageMeta.title}
            </h2>
            <p className="text-[11.5px] text-slate-500 truncate">{pageMeta.subtitle}</p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Global Quick Client Search */}
            <div className="relative w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={quickQuery}
                onFocus={() => setShowQuickResults(true)}
                onChange={(e) => {
                  setQuickQuery(e.target.value);
                  setShowQuickResults(true);
                }}
                placeholder="Quick find client (name, ID, PAN)..."
                className="admin-input w-full pl-8 pr-7 py-1.5 text-xs"
              />
              {quickQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setQuickQuery('');
                    setQuickResults([]);
                    setShowQuickResults(false);
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}

              {showQuickResults && quickQuery.trim().length >= 2 && (
                <div className="absolute right-0 mt-1.5 w-80 rounded-xl bg-white border border-slate-200 shadow-xl z-40 overflow-hidden divide-y divide-slate-100">
                  {quickResults.length === 0 ? (
                    <div className="p-3 text-xs text-slate-500 text-center">No matching clients</div>
                  ) : (
                    quickResults.map((c) => (
                      <div key={c.id} className="p-2.5 hover:bg-slate-50 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-navy-950 truncate">{c.full_name}</p>
                          <p className="text-[10.5px] text-slate-500 truncate">
                            {c.client_code || `#${c.id}`} · {c.mobile_number || c.email}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setShowQuickResults(false);
                              navigate(`/admin/trades?tab=new-order&clientId=${c.id}`);
                            }}
                            className="px-2 py-1 rounded bg-navy-950 hover:bg-finblue-600 text-white text-[10px] font-semibold"
                          >
                            Trade
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setShowQuickResults(false);
                              navigate('/admin/users');
                            }}
                            className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-semibold"
                          >
                            Profile
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            <Link
              to="/admin/kyc"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-navy-950 hover:bg-finblue-700 text-white text-xs font-semibold shadow-xs transition-colors"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>KYC Queue</span>
            </Link>
          </div>
        </header>

        <main className={`flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 lg:p-6 touch-scroll ${isBroker ? 'pb-24 md:pb-6' : ''}`}>
          <Outlet />
        </main>
      </div>

      {/* Mobile Web-to-App Bottom Navigation Bar (Broker Only) */}
      <input
        ref={avatarInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleAvatarFileChange}
        className="hidden"
      />
      {isBroker && (
        <nav
          aria-label="Broker App Bottom Navigation"
          className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-xl border-t border-slate-200/80 shadow-[0_-8px_24px_-6px_rgba(7,14,29,0.08)] pb-[env(safe-area-inset-bottom)]"
        >
          <div className="grid grid-cols-5 h-[64px] max-w-lg mx-auto px-1">
            {[
              { to: '/admin', label: 'Home', icon: LayoutDashboard, end: true },
              { to: '/admin/trades', label: 'Trades', icon: CandlestickChart },
              { to: '/admin/funds', label: 'Funds', icon: Wallet },
              { to: '/admin/users', label: 'Clients', icon: Users },
              { to: '/admin/enquiries', label: 'Enquiries', icon: Inbox },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <NavLink
                  key={tab.to}
                  to={tab.to}
                  end={tab.end}
                  onClick={() => {
                    setSidebarOpen(false);
                    setMobileSearchOpen(false);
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
      )}
    </div>
  );
};
