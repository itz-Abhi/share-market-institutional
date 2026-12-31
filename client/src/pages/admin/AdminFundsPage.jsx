import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import QRCode from 'qrcode';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { downloadTransactionsPdf } from '../../utils/adminDownload';
import {
  Wallet,
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  CheckCircle2,
  XCircle,
  Search,
  Send,
  History,
  Users,
  SlidersHorizontal,
  Download,
  FileText,
  QrCode,
  Upload,
  Trash2,
  Save,
  Landmark,
  Smartphone
} from 'lucide-react';

const formatINR = (val) =>
  '₹' +
  Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: Number(val || 0) % 1 !== 0 ? 2 : 0,
    maximumFractionDigits: 2
  });

const STATUS_BADGE = {
  PENDING: 'bg-amber-50 text-amber-800 border-amber-200',
  APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  REJECTED: 'bg-rose-50 text-rose-700 border-rose-200'
};

const FINANCE_TABS = [
  { id: 'requests', label: '1. PayIn / Payout', icon: Wallet },
  { id: 'history', label: '2. Transaction History', icon: History },
  { id: 'wallets', label: '3. Client Wallet', icon: Users },
  { id: 'manual', label: '4. Manual PayIn / Payout', icon: SlidersHorizontal },
  { id: 'settings', label: '5. QR & Payment Settings', icon: QrCode }
];

const DEFAULT_ADMIN_PAYMENT_CONFIG = {
  upi: {
    upi_id: 'growsmart.pay@icici',
    payee_name: 'GrowSmart Capital Services',
    qr_note: 'Scan with any UPI app (GPay, PhonePe, Paytm, BHIM)',
    qr_mode: 'DYNAMIC',
    custom_qr_image: ''
  },
  bank: {
    account_name: 'GrowSmart Capital Services Pvt. Ltd.',
    bank_name: 'HDFC Bank Ltd.',
    account_number: '50200084910245',
    ifsc_code: 'HDFC0000240',
    account_type: 'Current Account',
    branch: 'Mumbai Fort Branch'
  }
};

export const AdminFundsPage = () => {
  const { isBroker } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialClientId = searchParams.get('clientId') || '';
  const requestedTab = searchParams.get('tab');
  const activeTab = isBroker
    ? (requestedTab === 'wallets' ? 'wallets' : 'history')
    : (requestedTab || (initialClientId ? 'manual' : 'requests'));

  const visibleTabs = isBroker
    ? [
        { id: 'history', label: 'Transaction History', icon: History },
        { id: 'wallets', label: 'Client Wallet', icon: Users }
      ]
    : FINANCE_TABS;

  const [summary, setSummary] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);

  // Manual PayIn/Payout Form state
  const [selectedClientId, setSelectedClientId] = useState(initialClientId);
  const [txnType, setTxnType] = useState('PAYIN');
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('QR');
  const [utrReference, setUtrReference] = useState('');
  const [adminNote, setAdminNote] = useState('');
  const [submittingAdjust, setSubmittingAdjust] = useState(false);

  // Filters
  const [filterClientId, setFilterClientId] = useState(initialClientId);
  const [filterType, setFilterType] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [search, setSearch] = useState('');

  // Review Modal state
  const [reviewTarget, setReviewTarget] = useState(null);
  const [reviewDecision, setReviewDecision] = useState('APPROVE');
  const [reviewUtr, setReviewUtr] = useState('');
  const [reviewNote, setReviewNote] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  // Payment & QR Settings state
  const [paymentConfigForm, setPaymentConfigForm] = useState(DEFAULT_ADMIN_PAYMENT_CONFIG);
  const [savingConfig, setSavingConfig] = useState(false);
  const [previewQrDataUrl, setPreviewQrDataUrl] = useState('');

  const { addToast } = useToast();

  const switchTab = (tabId, extraParams = {}) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', tabId);
    Object.entries(extraParams).forEach(([k, v]) => {
      if (v) next.set(k, String(v));
      else next.delete(k);
    });
    setSearchParams(next);
  };

  const fetchFundsData = async () => {
    try {
      setLoading(true);
      const res = await api.get('/admin/funds');
      if (res.success && res.data) {
        setSummary(res.data.summary);
        setTransactions(res.data.transactions || []);
        const clientList = res.data.clients || [];
        setClients(clientList);
        if (!selectedClientId && clientList.length > 0) {
          setSelectedClientId(String(initialClientId || clientList[0].id));
        }
        if (res.data.paymentConfig) {
          setPaymentConfigForm(res.data.paymentConfig);
        }
      }
    } catch (err) {
      addToast(err.message || 'Failed to load Payment & Finance data', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFundsData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let active = true;
    const upiIdVal = String(paymentConfigForm?.upi?.upi_id || '').trim();
    const payeeVal = String(paymentConfigForm?.upi?.payee_name || '').trim() || 'GrowSmart';
    if (paymentConfigForm?.upi?.qr_mode === 'CUSTOM_IMAGE' || !upiIdVal) {
      setPreviewQrDataUrl('');
      return undefined;
    }
    const params = new URLSearchParams({
      pa: upiIdVal,
      pn: payeeVal,
      cu: 'INR',
      tn: 'GrowSmart PayIn'
    });
    QRCode.toDataURL(`upi://pay?${params.toString()}`, {
      width: 240,
      margin: 2,
      color: { dark: '#0B1D39', light: '#FFFFFF' }
    })
      .then((url) => {
        if (active) setPreviewQrDataUrl(url);
      })
      .catch(() => {
        if (active) setPreviewQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [paymentConfigForm?.upi?.upi_id, paymentConfigForm?.upi?.payee_name, paymentConfigForm?.upi?.qr_mode]);

  const handleQrImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(file.type)) {
      addToast('Please upload a PNG, JPG, or WebP QR image.', 'warning');
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      addToast('QR image must be under 3 MB.', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      const isValidImage = await new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img.naturalWidth > 0 && img.naturalHeight > 0);
        img.onerror = () => resolve(false);
        img.src = dataUrl;
      });
      if (!isValidImage) {
        addToast('Invalid or corrupted QR image. Please select a genuine PNG, JPG, or WebP image.', 'error');
        return;
      }
      setPaymentConfigForm((prev) => ({
        ...prev,
        upi: {
          ...prev.upi,
          qr_mode: 'CUSTOM_IMAGE',
          custom_qr_image: dataUrl
        }
      }));
      addToast('QR image loaded. Click Save Settings to publish it for clients.', 'info');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSavePaymentConfig = async (e) => {
    e.preventDefault();
    try {
      setSavingConfig(true);
      const res = await api.put('/admin/funds/payment-config', paymentConfigForm);
      if (res.success && res.data?.paymentConfig) {
        setPaymentConfigForm(res.data.paymentConfig);
        addToast(res.message || 'Payment & QR settings saved!', 'success');
      }
    } catch (err) {
      addToast(err.message || 'Failed to save payment settings', 'error');
    } finally {
      setSavingConfig(false);
    }
  };

  const selectedClient = useMemo(
    () => clients.find((c) => String(c.id) === String(selectedClientId)) || null,
    [clients, selectedClientId]
  );

  const projectedBalance = useMemo(() => {
    if (!selectedClient) return 0;
    const amt = Number(amount) || 0;
    return txnType === 'PAYIN'
      ? selectedClient.available_balance + amt
      : selectedClient.available_balance - amt;
  }, [selectedClient, amount, txnType]);

  const handleDirectAdjust = async (e) => {
    e.preventDefault();
    if (!selectedClientId) {
      addToast('Please select a client account.', 'warning');
      return;
    }
    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount < 1) {
      addToast('Please enter a valid amount (minimum ₹1).', 'warning');
      return;
    }

    try {
      setSubmittingAdjust(true);
      const res = await api.post('/admin/funds/adjust', {
        user_id: Number(selectedClientId),
        txn_type: txnType,
        amount: numAmount,
        payment_method: paymentMethod,
        utr_reference: utrReference.trim(),
        admin_note: adminNote.trim()
      });
      if (res.success) {
        addToast(res.message || 'Client wallet updated', 'success');
        setAmount('');
        setUtrReference('');
        setAdminNote('');
        await fetchFundsData();
        switchTab('history', { clientId: selectedClientId });
      }
    } catch (err) {
      addToast(err.message || 'Failed to execute manual PayIn / Payout', 'error');
    } finally {
      setSubmittingAdjust(false);
    }
  };

  const openReviewModal = (txn, decision) => {
    setReviewTarget(txn);
    setReviewDecision(decision);
    setReviewUtr(txn.utr_reference || '');
    setReviewNote('');
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!reviewTarget) return;
    if (reviewDecision === 'REJECT' && reviewNote.trim().length < 3) {
      addToast('Please enter a short reason for rejecting this request.', 'warning');
      return;
    }
    try {
      setSubmittingReview(true);
      const res = await api.patch(`/admin/funds/${reviewTarget.id}/review`, {
        decision: reviewDecision,
        utr_reference: reviewUtr.trim(),
        admin_note: reviewNote.trim()
      });
      if (res.success) {
        addToast(res.message || 'Request processed', 'success');
        setReviewTarget(null);
        await fetchFundsData();
      }
    } catch (err) {
      addToast(err.message || 'Failed to process request', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  const pendingRequests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions
      .filter((t) => t.status === 'PENDING')
      .filter((t) => {
        if (filterClientId && String(t.user_id) !== String(filterClientId)) return false;
        if (filterType !== 'ALL' && t.txn_type !== filterType) return false;
        if (!q) return true;
        return (
          t.reference_id.toLowerCase().includes(q) ||
          t.client_name.toLowerCase().includes(q) ||
          t.client_code.toLowerCase().includes(q) ||
          t.utr_reference.toLowerCase().includes(q)
        );
      });
  }, [transactions, filterClientId, filterType, search]);

  const filteredHistory = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((t) => {
      if (filterClientId && String(t.user_id) !== String(filterClientId)) return false;
      if (filterType !== 'ALL' && t.txn_type !== filterType) return false;
      if (filterStatus !== 'ALL' && t.status !== filterStatus) return false;
      if (!q) return true;
      return (
        t.reference_id.toLowerCase().includes(q) ||
        t.client_name.toLowerCase().includes(q) ||
        t.client_code.toLowerCase().includes(q) ||
        t.client_email.toLowerCase().includes(q) ||
        t.utr_reference.toLowerCase().includes(q)
      );
    });
  }, [transactions, filterClientId, filterType, filterStatus, search]);

  const filteredWallets = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.full_name?.toLowerCase().includes(q) ||
        c.client_code?.toLowerCase().includes(q) ||
        c.email?.toLowerCase().includes(q)
    );
  }, [clients, search]);

  const totalPendingCount = (summary?.pending_payin_count || 0) + (summary?.pending_payout_count || 0);
  const totalWalletBalance = useMemo(
    () => clients.reduce((s, c) => s + Number(c.available_balance || 0), 0),
    [clients]
  );

  const exportHistoryCsv = () => {
    const headers = ['Reference ID', 'Client Code', 'Client Name', 'Type', 'Amount (INR)', 'Mode', 'UTR', 'Source', 'Status', 'Admin Note', 'Date'];
    const rows = filteredHistory.map((t) => [
      t.reference_id,
      t.client_code,
      t.client_name,
      t.txn_type,
      t.amount,
      t.payment_method,
      t.utr_reference,
      t.initiated_by === 'ADMIN_DIRECT' ? 'Admin Manual' : 'Client Request',
      t.status,
      t.admin_note || t.user_note || '',
      new Date(t.created_at).toISOString()
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `growsmart-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    addToast('Transaction history CSV exported', 'success');
  };

  const exportHistoryPdf = () => {
    downloadTransactionsPdf(filteredHistory);
    addToast('Transaction history PDF exported', 'success');
  };

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      {/* Broker Compact Mobile Summary Card */}
      {isBroker && (
        <div className="md:hidden bg-white rounded-2xl border border-slate-200/90 shadow-2xs divide-y divide-slate-100 overflow-hidden">
          <div className="grid grid-cols-2 divide-x divide-slate-100">
            <div className="p-3">
              <p className="text-[10px] font-semibold uppercase text-emerald-700">Total PayIn</p>
              <p className="text-base font-extrabold text-emerald-600 tabular-nums mt-0.5">
                {formatINR(summary?.total_approved_payin)}
              </p>
            </div>
            <div className="p-3">
              <p className="text-[10px] font-semibold uppercase text-rose-700">Total Payout</p>
              <p className="text-base font-extrabold text-navy-950 tabular-nums mt-0.5">
                {formatINR(summary?.total_approved_payout)}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 divide-x divide-slate-100">
            <button type="button" onClick={() => switchTab('requests')} className="p-3 text-left active:bg-slate-50">
              <p className="text-[10px] font-semibold uppercase text-amber-700">Pending Req</p>
              <p className="text-base font-extrabold text-amber-600 tabular-nums mt-0.5">{totalPendingCount}</p>
            </button>
            <button type="button" onClick={() => switchTab('wallets')} className="p-3 text-left active:bg-slate-50">
              <p className="text-[10px] font-semibold uppercase text-finblue-700">Client Wallets</p>
              <p className="text-base font-extrabold text-navy-950 tabular-nums mt-0.5">
                {formatINR(totalWalletBalance)}
              </p>
            </button>
          </div>
        </div>
      )}

      {/* Top KPI Summary Cards (Desktop for Broker, Always for Admin) */}
      <div className={`${isBroker ? 'hidden md:grid' : 'grid'} grid-cols-2 lg:grid-cols-4 gap-3`}>
        <div className="admin-card p-4 border-emerald-200/90">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">Total PayIn</span>
            <ArrowDownLeft className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-xl sm:text-2xl font-bold text-emerald-600 mt-1.5 tabular-nums">
            {formatINR(summary?.total_approved_payin)}
          </p>
          <span className="text-[11.5px] text-slate-500">Approved client deposits</span>
        </div>

        <div className="admin-card p-4 border-rose-200/90">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-rose-700">Total Payout</span>
            <ArrowUpRight className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-xl sm:text-2xl font-bold text-navy-950 mt-1.5 tabular-nums">
            {formatINR(summary?.total_approved_payout)}
          </p>
          <span className="text-[11.5px] text-slate-500">Settled withdrawals</span>
        </div>

        <button
          type="button"
          onClick={() => switchTab('requests')}
          className="text-left admin-card p-4 border-amber-300/80 hover:border-amber-400 transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-700">Pending PayIn / Out</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-xl sm:text-2xl font-bold text-amber-600 mt-1.5 tabular-nums">{totalPendingCount}</p>
          <span className="text-[11.5px] text-slate-500 tabular-nums">
            In: {formatINR(summary?.pending_payin_amount)} · Out: {formatINR(summary?.pending_payout_amount)}
          </span>
        </button>

        <button
          type="button"
          onClick={() => switchTab('wallets')}
          className="text-left admin-card p-4 border-blue-200 hover:border-finblue-400 transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-finblue-700">Total Client Wallets</span>
            <Users className="w-4 h-4 text-finblue-600" />
          </div>
          <p className="text-xl sm:text-2xl font-bold text-navy-950 mt-1.5 tabular-nums">
            {formatINR(totalWalletBalance)}
          </p>
          <span className="text-[11.5px] text-slate-500">{clients.length} client wallets</span>
        </button>
      </div>

      {/* Payment & Finance Tab Bar (2x2 on mobile, wrap on desktop) */}
      <div className="admin-card p-1.5 sm:p-2 grid grid-cols-2 gap-1.5 md:flex md:flex-wrap md:items-center md:gap-2">
        {visibleTabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          const badge =
            tab.id === 'requests'
              ? totalPendingCount
              : tab.id === 'history'
              ? transactions.length
              : tab.id === 'wallets'
              ? clients.length
              : null;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => switchTab(tab.id)}
              className={`flex items-center justify-center md:justify-start gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-2 rounded-lg text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-all ${
                active
                  ? 'bg-navy-950 text-white shadow-xs'
                  : 'text-slate-600 hover:text-navy-950 hover:bg-slate-100'
              }`}
            >
              <Icon className={`w-4 h-4 ${active ? 'text-blue-400' : 'text-finblue-600'}`} />
              <span>{tab.label}</span>
              {badge !== null && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: PayIn / Payout (Pending Client Requests Queue) */}
      {!isBroker && activeTab === 'requests' && (
        <div className="admin-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-base font-semibold text-navy-950">
                Pending PayIn &amp; Payout Requests ({pendingRequests.length})
              </h2>
              <p className="text-xs text-slate-500">
                Review incoming client deposit (PayIn) and withdrawal (Payout) requests and approve or reject them.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="admin-input px-3 py-1.5 text-xs font-semibold text-slate-700"
              >
                <option value="ALL">All Types</option>
                <option value="PAYIN">PayIn Requests</option>
                <option value="PAYOUT">Payout Requests</option>
              </select>
              <div className="relative w-full sm:w-56">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search client, ref, UTR..."
                  className="admin-input w-full pl-8 pr-3 py-1.5 text-xs"
                />
              </div>
            </div>
          </div>

          {loading ? (
            <div className="py-12 text-center text-slate-400 text-xs">Loading requests...</div>
          ) : pendingRequests.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs space-y-2.5">
              <p className="font-semibold text-slate-600">No pending PayIn or Payout requests right now.</p>
              <div className="flex justify-center gap-2">
                <button
                  type="button"
                  onClick={() => switchTab('manual')}
                  className="px-4 py-2 rounded-lg bg-navy-950 text-white font-semibold text-xs"
                >
                  Manual PayIn / Payout
                </button>
                <button
                  type="button"
                  onClick={() => switchTab('history')}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 font-semibold text-xs"
                >
                  View Transaction History
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Mobile Card View (< md) */}
              <div className="md:hidden space-y-2.5">
                {pendingRequests.map((t) => (
                  <div key={`mob-pend-${t.id}`} className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-navy-950 truncate">{t.client_name}</p>
                        <p className="text-[11px] text-finblue-600 font-semibold tabular-nums">{t.client_code} · {t.reference_id}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-extrabold text-navy-950 tabular-nums">{formatINR(t.amount)}</p>
                        <span
                          className={`inline-block mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                            t.txn_type === 'PAYIN'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {t.txn_type}
                        </span>
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-600">
                      {t.payment_method} {t.utr_reference ? `· ${t.utr_reference}` : ''} — {t.bank_account_snapshot}
                    </p>
                    {t.user_note && <p className="text-[11px] text-slate-500 italic">{t.user_note}</p>}
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => openReviewModal(t, 'APPROVE')}
                        className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => openReviewModal(t, 'REJECT')}
                        className="px-3 py-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold transition-colors"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Client</th>
                    <th className="py-3 px-4">Ref &amp; Type</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4">Mode / UTR / Bank</th>
                    <th className="py-3 px-4">Client Note</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pendingRequests.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4">
                        <span className="font-semibold text-navy-950 block">{t.client_name}</span>
                        <span className="text-[11px] font-medium text-finblue-600 tabular-nums">{t.client_code}</span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="font-semibold text-slate-800 block tabular-nums">{t.reference_id}</span>
                        <span
                          className={`inline-block mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                            t.txn_type === 'PAYIN'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {t.txn_type}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-bold text-navy-950 tabular-nums whitespace-nowrap">
                        {formatINR(t.amount)}
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-semibold text-slate-700 block">
                          {t.payment_method} {t.utr_reference ? `· ${t.utr_reference}` : ''}
                        </span>
                        <span className="text-[11px] text-slate-500">{t.bank_account_snapshot}</span>
                      </td>
                      <td className="py-3 px-4 max-w-[200px] text-slate-600">{t.user_note || '—'}</td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openReviewModal(t, 'APPROVE')}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold transition-colors"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => openReviewModal(t, 'REJECT')}
                            className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-semibold transition-colors"
                          >
                            Reject
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}
        </div>
      )}

      {/* TAB 2: Transaction History */}
      {activeTab === 'history' && (
        <div className="admin-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-col gap-3 pb-3 border-b border-slate-100">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-navy-950">
                  Transaction History ({filteredHistory.length})
                </h2>
                <p className="text-xs text-slate-500">Complete audit history of all client PayIn &amp; Payout transactions</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-full sm:w-56">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search ref, client, UTR..."
                    className="admin-input w-full pl-8 pr-3 py-1.5 text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={exportHistoryCsv}
                    className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 sm:py-1.5 rounded-lg bg-navy-950 hover:bg-finblue-600 text-white text-xs font-semibold whitespace-nowrap transition-colors"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" /> Export CSV
                  </button>
                  <button
                    type="button"
                    onClick={exportHistoryPdf}
                    className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 sm:py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold whitespace-nowrap transition-colors"
                  >
                    <FileText className="w-3.5 h-3.5 shrink-0" /> Export PDF
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
              <select
                value={filterClientId}
                onChange={(e) => setFilterClientId(e.target.value)}
                className="admin-input col-span-2 w-full sm:w-auto px-3 py-1.5 text-xs font-semibold text-slate-700"
              >
                <option value="">All Clients</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.client_code} · {c.full_name}
                  </option>
                ))}
              </select>
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="admin-input w-full sm:w-auto px-3 py-1.5 text-xs font-semibold text-slate-700"
              >
                <option value="ALL">All Types</option>
                <option value="PAYIN">PayIn Only</option>
                <option value="PAYOUT">Payout Only</option>
              </select>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="admin-input w-full sm:w-auto px-3 py-1.5 text-xs font-semibold text-slate-700"
              >
                <option value="ALL">All Statuses</option>
                <option value="PENDING">Pending</option>
                <option value="APPROVED">Approved</option>
                <option value="REJECTED">Rejected</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="py-12 text-center text-slate-400 text-xs">Loading transaction history...</div>
          ) : filteredHistory.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs">No matching transactions found.</div>
          ) : (
            <>
              {/* Mobile Card View (< md) */}
              <div className="md:hidden space-y-2.5">
                {filteredHistory.map((t) => (
                  <div key={`mob-hist-${t.id}`} className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-navy-950 truncate">{t.client_name}</p>
                        <p className="text-[11px] text-finblue-600 font-semibold tabular-nums">{t.client_code}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-extrabold text-navy-950 tabular-nums">{formatINR(t.amount)}</p>
                        <span
                          className={`inline-flex items-center gap-1 mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                            STATUS_BADGE[t.status] || STATUS_BADGE.PENDING
                          }`}
                        >
                          {t.status}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-600 pt-1.5 border-t border-slate-100">
                      <span className="tabular-nums truncate">{t.reference_id}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border shrink-0 ${
                          t.txn_type === 'PAYIN'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {t.txn_type} · {t.payment_method}
                      </span>
                    </div>

                    {t.status === 'PENDING' ? (
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => openReviewModal(t, 'APPROVE')}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => openReviewModal(t, 'REJECT')}
                          className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-semibold"
                        >
                          Reject
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between text-[10.5px] text-slate-400">
                        <span>{t.utr_reference ? `UTR: ${t.utr_reference}` : 'No UTR'}</span>
                        <span className="tabular-nums">{new Date(t.processed_at || t.created_at).toLocaleDateString('en-IN')}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Client</th>
                    <th className="py-3 px-4">Ref &amp; Type</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4">Mode / UTR</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Date / Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredHistory.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4">
                        <span className="font-semibold text-navy-950 block">{t.client_name}</span>
                        <span className="text-[11px] font-medium text-finblue-600 tabular-nums">{t.client_code}</span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="font-semibold text-slate-800 block tabular-nums">{t.reference_id}</span>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                              t.txn_type === 'PAYIN'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            {t.txn_type}
                          </span>
                          <span className="text-[10.5px] text-slate-400">
                            {t.initiated_by === 'ADMIN_DIRECT' ? 'Admin Manual' : 'Client Req'}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-bold text-navy-950 tabular-nums whitespace-nowrap">
                        {formatINR(t.amount)}
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-semibold text-slate-700 block">{t.payment_method}</span>
                        <span className="text-[11px] text-slate-500 tabular-nums">
                          {t.utr_reference || '—'}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold border ${
                            STATUS_BADGE[t.status] || STATUS_BADGE.PENDING
                          }`}
                        >
                          {t.status === 'APPROVED' && <CheckCircle2 className="w-3 h-3" />}
                          {t.status === 'REJECTED' && <XCircle className="w-3 h-3" />}
                          {t.status === 'PENDING' && <Clock className="w-3 h-3" />}
                          {t.status}
                        </span>
                        {t.admin_note && (
                          <span className="block text-[10.5px] text-slate-500 mt-0.5 max-w-[180px] truncate" title={t.admin_note}>
                            {t.admin_note}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {t.status === 'PENDING' ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openReviewModal(t, 'APPROVE')}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => openReviewModal(t, 'REJECT')}
                              className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-semibold"
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 tabular-nums">
                            {new Date(t.processed_at || t.created_at).toLocaleDateString('en-IN')}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}
        </div>
      )}

      {/* TAB 3: Client Wallet */}
      {activeTab === 'wallets' && (
        <div className="admin-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-base font-semibold text-navy-950">
                Client Wallets ({filteredWallets.length})
              </h2>
              <p className="text-xs text-slate-500">
                Real-time client wallet balances, total PayIn, total Payout, trade P&amp;L, and quick manual adjustments
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search client name, code, email..."
                className="admin-input w-full pl-8 pr-3 py-1.5 text-xs"
              />
            </div>
          </div>

          {/* Mobile Card View (< md) */}
          <div className="md:hidden space-y-2.5">
            {filteredWallets.map((c) => (
              <div key={`mob-wal-${c.id}`} className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-navy-950 truncate">{c.full_name}</p>
                    <p className="text-[11px] text-finblue-600 font-semibold tabular-nums">{c.client_code}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-extrabold text-navy-950 tabular-nums">{formatINR(c.available_balance)}</p>
                    <p className="text-[10px] text-slate-400">Wallet Balance</p>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 text-[11px] bg-slate-50 rounded-lg p-2 tabular-nums">
                  <div>
                    <span className="text-slate-400 block text-[10px]">PayIn</span>
                    <strong className="text-emerald-700">{formatINR(c.total_deposit)}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Payout</span>
                    <strong className="text-amber-700">{formatINR(c.total_withdrawn)}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Net P&amp;L</span>
                    <strong className={c.net_profit >= 0 ? 'text-emerald-600' : 'text-rose-600'}>
                      {c.net_profit > 0 ? `+${formatINR(c.net_profit)}` : formatINR(c.net_profit)}
                    </strong>
                  </div>
                </div>
                <div className={`grid ${isBroker ? 'grid-cols-1' : 'grid-cols-2'} gap-2`}>
                  {!isBroker && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedClientId(String(c.id));
                        switchTab('manual', { clientId: c.id });
                      }}
                      className="px-2.5 py-2 rounded-lg bg-navy-950 hover:bg-finblue-600 text-white text-[11px] font-semibold transition-colors"
                    >
                      Manual PayIn/Out
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setFilterClientId(String(c.id));
                      switchTab('history', { clientId: c.id });
                    }}
                    className="px-2.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold transition-colors"
                  >
                    History
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Client</th>
                  <th className="py-3 px-4">Linked Bank</th>
                  <th className="py-3 px-4 text-right">Total PayIn</th>
                  <th className="py-3 px-4 text-right">Total Payout</th>
                  <th className="py-3 px-4 text-right">Net Trade P&amp;L</th>
                  <th className="py-3 px-4 text-right">Wallet Balance</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredWallets.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4">
                      <span className="font-semibold text-navy-950 block">{c.full_name}</span>
                      <span className="text-[11px] font-medium text-finblue-600 tabular-nums">{c.client_code}</span>
                    </td>
                    <td className="py-3 px-4 text-slate-600">{c.bank_snapshot}</td>
                    <td className="py-3 px-4 text-right font-semibold text-emerald-700 tabular-nums">
                      {formatINR(c.total_deposit)}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-amber-700 tabular-nums">
                      {formatINR(c.total_withdrawn)}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-semibold tabular-nums ${
                        c.net_profit >= 0 ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {c.net_profit > 0 ? `+${formatINR(c.net_profit)}` : formatINR(c.net_profit)}
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-navy-950 tabular-nums">
                      {formatINR(c.available_balance)}
                      {c.pending_requests_count > 0 && (
                        <span className="block text-[10.5px] font-semibold text-amber-600">
                          {c.pending_requests_count} pending
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {!isBroker && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedClientId(String(c.id));
                              switchTab('manual', { clientId: c.id });
                            }}
                            className="px-2.5 py-1 rounded-lg bg-navy-950 hover:bg-finblue-600 text-white text-[11px] font-semibold transition-colors"
                          >
                            Manual PayIn/Out
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setFilterClientId(String(c.id));
                            switchTab('history', { clientId: c.id });
                          }}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold transition-colors"
                        >
                          History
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

      {/* TAB 4: Manual PayIn / Payout */}
      {!isBroker && activeTab === 'manual' && (
        <div className="admin-card p-5 sm:p-6 max-w-3xl space-y-5">
          <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
            <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-finblue-600">
              <SlidersHorizontal className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-navy-950">Manually PayIn / Payout</h2>
              <p className="text-xs text-slate-500">
                Directly credit (PayIn) or debit (Payout) a client&apos;s wallet balance with instant ledger entry
              </p>
            </div>
          </div>

          <form onSubmit={handleDirectAdjust} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2 space-y-1">
              <label className="block text-xs font-semibold text-slate-700">Select Client Wallet *</label>
              <select
                value={selectedClientId}
                onChange={(e) => setSelectedClientId(e.target.value)}
                className="admin-input w-full px-3.5 py-2.5 text-xs font-semibold text-navy-950"
              >
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.client_code || `#${c.id}`} · {c.full_name} (Wallet: {formatINR(c.available_balance)})
                  </option>
                ))}
              </select>
            </div>

            {selectedClient && (
              <div className="sm:col-span-2 p-4 rounded-xl bg-slate-50 border border-slate-200/80 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400 block">Current Wallet</span>
                  <span className="font-bold text-navy-950 tabular-nums">{formatINR(selectedClient.available_balance)}</span>
                </div>
                <div>
                  <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400 block">Total PayIn</span>
                  <span className="font-semibold text-emerald-700 tabular-nums">{formatINR(selectedClient.total_deposit)}</span>
                </div>
                <div>
                  <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400 block">Total Payout</span>
                  <span className="font-semibold text-amber-700 tabular-nums">{formatINR(selectedClient.total_withdrawn)}</span>
                </div>
                <div>
                  <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400 block">After Entry</span>
                  <span className={`font-bold tabular-nums ${projectedBalance >= 0 ? 'text-finblue-700' : 'text-rose-600'}`}>
                    {formatINR(projectedBalance)}
                  </span>
                </div>
              </div>
            )}

            <div className="sm:col-span-2 space-y-1">
              <label className="block text-xs font-semibold text-slate-700">Transaction Type *</label>
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 border border-slate-200/70">
                <button
                  type="button"
                  onClick={() => setTxnType('PAYIN')}
                  className={`py-2.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                    txnType === 'PAYIN' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600'
                  }`}
                >
                  <ArrowDownLeft className="w-4 h-4" /> Manual PayIn (Add Funds)
                </button>
                <button
                  type="button"
                  onClick={() => setTxnType('PAYOUT')}
                  className={`py-2.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                    txnType === 'PAYOUT' ? 'bg-rose-600 text-white shadow-xs' : 'text-slate-600'
                  }`}
                >
                  <ArrowUpRight className="w-4 h-4" /> Manual Payout (Withdraw Funds)
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">Amount (₹) *</label>
              <input
                type="number"
                min="1"
                step="any"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Enter amount in INR"
                className="admin-input w-full px-3.5 py-2.5 text-sm font-bold text-navy-950 tabular-nums"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">Payment Mode</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="admin-input w-full px-3.5 py-2.5 text-xs font-semibold text-slate-800"
              >
                <option value="QR">QR Code</option>
                <option value="UPI">UPI</option>
                <option value="IMPS">IMPS</option>
                <option value="NEFT">NEFT</option>
                <option value="RTGS">RTGS</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">UTR / Reference Number</label>
              <input
                type="text"
                maxLength={100}
                value={utrReference}
                onChange={(e) => setUtrReference(e.target.value)}
                placeholder="Optional bank UTR / ref"
                className="admin-input w-full px-3.5 py-2.5 text-xs"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">Admin Note / Remark</label>
              <input
                type="text"
                maxLength={500}
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                placeholder="Reason or settlement remark"
                className="admin-input w-full px-3.5 py-2.5 text-xs"
              />
            </div>

            <div className="sm:col-span-2 pt-2">
              <button
                type="submit"
                disabled={submittingAdjust || clients.length === 0}
                className={`w-full py-3 px-4 rounded-xl text-white font-semibold text-xs shadow-sm flex items-center justify-center gap-2 transition-all disabled:opacity-50 ${
                  txnType === 'PAYIN' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                <Send className="w-4 h-4" />
                <span>
                  {submittingAdjust
                    ? 'Executing...'
                    : txnType === 'PAYIN'
                    ? 'Execute Manual PayIn (Credit Wallet)'
                    : 'Execute Manual Payout (Debit Wallet)'}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 5: QR & Payment Settings */}
      {!isBroker && activeTab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleSavePaymentConfig} className="lg:col-span-7 admin-card p-5 sm:p-6 space-y-5">
            <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
              <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-finblue-600">
                <QrCode className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-navy-950">PayIn QR &amp; Bank Settings</h2>
                <p className="text-xs text-slate-500">
                  Update the UPI ID, upload your custom QR/Barcode image, or edit receiving bank details shown to clients
                </p>
              </div>
            </div>

            {/* QR Display Mode */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700">Client PayIn QR Mode</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    setPaymentConfigForm((prev) => ({
                      ...prev,
                      upi: { ...prev.upi, qr_mode: 'DYNAMIC' }
                    }))
                  }
                  className={`p-3 rounded-xl border text-left transition-all ${
                    paymentConfigForm.upi.qr_mode !== 'CUSTOM_IMAGE'
                      ? 'border-finblue-600 bg-blue-50/70 ring-1 ring-finblue-600'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-bold text-navy-950">
                    <Smartphone className="w-4 h-4 text-finblue-600" />
                    Dynamic UPI QR (Recommended)
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Auto-generates QR from your UPI ID with client&apos;s exact PayIn amount pre-filled.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setPaymentConfigForm((prev) => ({
                      ...prev,
                      upi: { ...prev.upi, qr_mode: 'CUSTOM_IMAGE' }
                    }))
                  }
                  className={`p-3 rounded-xl border text-left transition-all ${
                    paymentConfigForm.upi.qr_mode === 'CUSTOM_IMAGE'
                      ? 'border-finblue-600 bg-blue-50/70 ring-1 ring-finblue-600'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-bold text-navy-950">
                    <Upload className="w-4 h-4 text-finblue-600" />
                    Custom QR / Barcode Image
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Display your uploaded PhonePe / GPay / Bank QR photo directly to clients.
                  </p>
                </button>
              </div>
            </div>

            {/* Custom QR Image Upload */}
            {paymentConfigForm.upi.qr_mode === 'CUSTOM_IMAGE' && (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-navy-950 block">Upload QR / Barcode Image</span>
                    <span className="text-[11px] text-slate-500">PNG, JPG, or WebP (max 3 MB)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-navy-950 hover:bg-navy-900 text-white text-xs font-semibold">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{paymentConfigForm.upi.custom_qr_image ? 'Change Image' : 'Upload QR'}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleQrImageUpload}
                        className="hidden"
                      />
                    </label>
                    {paymentConfigForm.upi.custom_qr_image && (
                      <button
                        type="button"
                        onClick={() =>
                          setPaymentConfigForm((prev) => ({
                            ...prev,
                            upi: { ...prev.upi, custom_qr_image: '' }
                          }))
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* UPI Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">Receiving UPI ID *</label>
                <input
                  type="text"
                  required
                  value={paymentConfigForm.upi.upi_id}
                  onChange={(e) =>
                    setPaymentConfigForm((prev) => ({
                      ...prev,
                      upi: { ...prev.upi, upi_id: e.target.value }
                    }))
                  }
                  placeholder="e.g. business@icici"
                  className="admin-input w-full px-3.5 py-2.5 text-xs font-semibold"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">Payee / Merchant Name *</label>
                <input
                  type="text"
                  required
                  value={paymentConfigForm.upi.payee_name}
                  onChange={(e) =>
                    setPaymentConfigForm((prev) => ({
                      ...prev,
                      upi: { ...prev.upi, payee_name: e.target.value }
                    }))
                  }
                  placeholder="e.g. GrowSmart Capital Services"
                  className="admin-input w-full px-3.5 py-2.5 text-xs"
                />
              </div>

              <div className="sm:col-span-2 space-y-1">
                <label className="block text-xs font-semibold text-slate-700">QR Instruction Note</label>
                <input
                  type="text"
                  value={paymentConfigForm.upi.qr_note}
                  onChange={(e) =>
                    setPaymentConfigForm((prev) => ({
                      ...prev,
                      upi: { ...prev.upi, qr_note: e.target.value }
                    }))
                  }
                  placeholder="Scan with any UPI app (GPay, PhonePe, Paytm, BHIM)"
                  className="admin-input w-full px-3.5 py-2.5 text-xs"
                />
              </div>
            </div>

            {/* Bank Details */}
            <div className="pt-2 border-t border-slate-100 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-navy-950">
                <Landmark className="w-4 h-4 text-finblue-600" />
                <span>Receiving Bank Account Details (NEFT / RTGS / IMPS)</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Account Holder Name *</label>
                  <input
                    type="text"
                    required
                    value={paymentConfigForm.bank.account_name}
                    onChange={(e) =>
                      setPaymentConfigForm((prev) => ({
                        ...prev,
                        bank: { ...prev.bank, account_name: e.target.value }
                      }))
                    }
                    className="admin-input w-full px-3.5 py-2 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Bank Name *</label>
                  <input
                    type="text"
                    required
                    value={paymentConfigForm.bank.bank_name}
                    onChange={(e) =>
                      setPaymentConfigForm((prev) => ({
                        ...prev,
                        bank: { ...prev.bank, bank_name: e.target.value }
                      }))
                    }
                    className="admin-input w-full px-3.5 py-2 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Account Number *</label>
                  <input
                    type="text"
                    required
                    value={paymentConfigForm.bank.account_number}
                    onChange={(e) =>
                      setPaymentConfigForm((prev) => ({
                        ...prev,
                        bank: { ...prev.bank, account_number: e.target.value }
                      }))
                    }
                    className="admin-input w-full px-3.5 py-2 text-xs font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">IFSC Code *</label>
                  <input
                    type="text"
                    required
                    value={paymentConfigForm.bank.ifsc_code}
                    onChange={(e) =>
                      setPaymentConfigForm((prev) => ({
                        ...prev,
                        bank: { ...prev.bank, ifsc_code: e.target.value.toUpperCase() }
                      }))
                    }
                    className="admin-input w-full px-3.5 py-2 text-xs font-mono uppercase"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Account Type</label>
                  <input
                    type="text"
                    value={paymentConfigForm.bank.account_type}
                    onChange={(e) =>
                      setPaymentConfigForm((prev) => ({
                        ...prev,
                        bank: { ...prev.bank, account_type: e.target.value }
                      }))
                    }
                    className="admin-input w-full px-3.5 py-2 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Branch</label>
                  <input
                    type="text"
                    value={paymentConfigForm.bank.branch}
                    onChange={(e) =>
                      setPaymentConfigForm((prev) => ({
                        ...prev,
                        bank: { ...prev.bank, branch: e.target.value }
                      }))
                    }
                    className="admin-input w-full px-3.5 py-2 text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={savingConfig}
                className="w-full py-3 px-4 rounded-xl bg-navy-950 hover:bg-navy-900 text-white font-semibold text-xs shadow-sm flex items-center justify-center gap-2 transition-all disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{savingConfig ? 'Saving Payment Settings...' : 'Save QR & Payment Settings'}</span>
              </button>
            </div>
          </form>

          {/* Live Client Preview */}
          <div className="lg:col-span-5 admin-card p-5 sm:p-6 space-y-4 h-fit">
            <div>
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-finblue-700 block">
                Live Client Preview
              </span>
              <h3 className="text-sm font-bold text-navy-950 mt-0.5">How Clients See PayIn QR</h3>
              <p className="text-xs text-slate-500">
                Mode: {paymentConfigForm.upi.qr_mode === 'CUSTOM_IMAGE' ? 'Custom Uploaded QR Image' : 'Dynamic UPI QR'}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/90 flex flex-col items-center text-center space-y-2.5">
              <span className="text-xs font-bold text-navy-950">{paymentConfigForm.upi.payee_name || 'Payee Name'}</span>
              <div className="bg-white p-3 rounded-xl border border-slate-200/80">
                {paymentConfigForm.upi.qr_mode === 'CUSTOM_IMAGE' ? (
                  paymentConfigForm.upi.custom_qr_image ? (
                    <img
                      src={paymentConfigForm.upi.custom_qr_image}
                      alt="Custom PayIn QR Preview"
                      className="w-44 h-44 object-contain"
                    />
                  ) : (
                    <div className="w-44 h-44 flex items-center justify-center text-xs text-slate-400 px-3">
                      Upload a QR image to preview here
                    </div>
                  )
                ) : previewQrDataUrl ? (
                  <img src={previewQrDataUrl} alt="Dynamic UPI QR Preview" className="w-44 h-44 object-contain" />
                ) : (
                  <div className="w-44 h-44 flex items-center justify-center text-xs text-slate-400">
                    Enter valid UPI ID
                  </div>
                )}
              </div>
              <p className="text-[11px] text-slate-500">{paymentConfigForm.upi.qr_note}</p>
              <span className="px-3 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-navy-950">
                {paymentConfigForm.upi.upi_id || 'upi@bank'}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs space-y-1">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 block">
                Bank Transfer Preview
              </span>
              <p className="font-bold text-navy-950">{paymentConfigForm.bank.account_name}</p>
              <p className="text-slate-600">{paymentConfigForm.bank.bank_name}</p>
              <p className="font-mono text-navy-950">
                A/C: {paymentConfigForm.bank.account_number} · IFSC: {paymentConfigForm.bank.ifsc_code}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Approve / Reject Request Modal */}
      {reviewTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-2xl space-y-4">
            <div>
              <span
                className={`inline-block px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold uppercase border ${
                  reviewDecision === 'APPROVE'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border-rose-200'
                }`}
              >
                {reviewDecision === 'APPROVE' ? 'Approve & Execute' : 'Reject Request'}
              </span>
              <h3 className="text-lg font-semibold text-navy-950 mt-2 tabular-nums">
                {reviewTarget.txn_type} · {formatINR(reviewTarget.amount)}
              </h3>
              <p className="text-xs text-slate-500">
                {reviewTarget.client_name} ({reviewTarget.client_code}) · Ref: {reviewTarget.reference_id}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-semibold uppercase text-slate-400">Payment Mode</span>
                <span className="font-bold text-navy-950">{reviewTarget.payment_method}</span>
              </div>
              {reviewTarget.bank_account_snapshot && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-semibold uppercase text-slate-400">Account / UPI</span>
                  <span className="font-semibold text-slate-800 text-right">{reviewTarget.bank_account_snapshot}</span>
                </div>
              )}
              {reviewTarget.utr_reference && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-semibold uppercase text-slate-400">Client UTR</span>
                  <span className="font-mono font-semibold text-slate-800">{reviewTarget.utr_reference}</span>
                </div>
              )}
            </div>

            {reviewTarget.user_note && (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
                <span className="text-[10.5px] font-semibold uppercase text-slate-400 block">Client Note</span>
                {reviewTarget.user_note}
              </div>
            )}

            <form onSubmit={handleReviewSubmit} className="space-y-3">
              {reviewDecision === 'APPROVE' && (
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">UTR / Settlement Reference</label>
                  <input
                    type="text"
                    maxLength={100}
                    value={reviewUtr}
                    onChange={(e) => setReviewUtr(e.target.value)}
                    placeholder="Enter or confirm UTR number"
                    className="admin-input w-full px-3.5 py-2 text-xs"
                  />
                </div>
              )}

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">
                  {reviewDecision === 'REJECT' ? 'Rejection Reason *' : 'Admin Remark (Optional)'}
                </label>
                <textarea
                  rows={2}
                  required={reviewDecision === 'REJECT'}
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder={
                    reviewDecision === 'REJECT'
                      ? 'Explain why this request is declined...'
                      : 'Optional settlement note...'
                  }
                  className="admin-input w-full px-3.5 py-2 text-xs"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReviewTarget(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReview}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold text-white shadow-sm disabled:opacity-50 ${
                    reviewDecision === 'APPROVE'
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-rose-600 hover:bg-rose-700'
                  }`}
                >
                  {submittingReview
                    ? 'Processing...'
                    : reviewDecision === 'APPROVE'
                    ? 'Confirm & Update Wallet'
                    : 'Confirm Reject'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
