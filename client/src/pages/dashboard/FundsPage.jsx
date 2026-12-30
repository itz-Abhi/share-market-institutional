import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import QRCode from 'qrcode';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  Wallet,
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  CheckCircle2,
  XCircle,
  Send,
  Landmark,
  Filter,
  QrCode,
  Smartphone,
  Copy,
  Check,
  Download,
  ExternalLink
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

const DEFAULT_PAYMENT_CONFIG = {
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

const UPI_REGEX = /^[a-zA-Z0-9.\-_]{2,}@[a-zA-Z]{2,}$/;
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;

export const FundsPage = () => {
  const { user, refreshSession } = useAuth();
  const { addToast } = useToast();
  const [searchParams] = useSearchParams();

  const [balanceSummary, setBalanceSummary] = useState(null);
  const [paymentConfig, setPaymentConfig] = useState(DEFAULT_PAYMENT_CONFIG);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [txnType, setTxnType] = useState('PAYIN');
  const [amount, setAmount] = useState('');
  // Top-level mode: 'QR' | 'UPI' | 'BANK'
  const [paymentMode, setPaymentMode] = useState('QR');
  const [bankChannel, setBankChannel] = useState('IMPS');
  const [upiId, setUpiId] = useState('');
  const [bankHolder, setBankHolder] = useState('');
  const [bankName, setBankName] = useState('');
  const [bankAccountNo, setBankAccountNo] = useState('');
  const [bankIfsc, setBankIfsc] = useState('');
  const [utrReference, setUtrReference] = useState('');
  const [userNote, setUserNote] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copiedField, setCopiedField] = useState('');

  const [typeFilter, setTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const fetchFundData = async () => {
    try {
      setLoading(true);
      const res = await api.get('/funds/my');
      if (res.success && res.data) {
        const summary = res.data.balanceSummary;
        setBalanceSummary(summary);
        if (res.data.paymentConfig) {
          setPaymentConfig(res.data.paymentConfig);
        }
        if (summary?.linked_bank) {
          setBankHolder((prev) => prev || summary.linked_bank.account_holder || '');
          setBankName((prev) => prev || summary.linked_bank.bank_name || '');
          setBankAccountNo((prev) => prev || summary.linked_bank.account_number || '');
          setBankIfsc((prev) => prev || summary.linked_bank.ifsc_code || '');
        }
        setTransactions(res.data.transactions || []);
      }
    } catch (err) {
      addToast(err.message || 'Failed to load PayIn / Payout details', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const paramType = String(searchParams.get('type') || '').toUpperCase();
    if (paramType === 'PAYIN' || paramType === 'PAYOUT') {
      setTxnType(paramType);
    }
  }, [searchParams]);

  useEffect(() => {
    fetchFundData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const upiDeepLink = useMemo(() => {
    const targetUpi = txnType === 'PAYIN' ? paymentConfig.upi.upi_id : upiId.trim();
    if (!targetUpi) return '';
    const params = new URLSearchParams({
      pa: targetUpi,
      pn: txnType === 'PAYIN' ? paymentConfig.upi.payee_name : bankHolder || 'Client Payout',
      cu: 'INR',
      tn: txnType === 'PAYIN' ? 'GrowSmart PayIn' : 'GrowSmart Payout'
    });
    const numAmt = Number(amount);
    if (Number.isFinite(numAmt) && numAmt >= 1) {
      params.set('am', numAmt.toFixed(2));
    }
    return `upi://pay?${params.toString()}`;
  }, [txnType, paymentConfig, upiId, bankHolder, amount]);

  const useCustomPayinQr =
    txnType === 'PAYIN' &&
    paymentConfig?.upi?.qr_mode === 'CUSTOM_IMAGE' &&
    Boolean(paymentConfig?.upi?.custom_qr_image);

  useEffect(() => {
    let active = true;
    if (useCustomPayinQr) {
      setQrDataUrl('');
      return undefined;
    }
    const shouldRenderQr =
      paymentMode === 'QR' &&
      (txnType === 'PAYIN' || (txnType === 'PAYOUT' && UPI_REGEX.test(upiId.trim())));

    if (!shouldRenderQr || !upiDeepLink) {
      setQrDataUrl('');
      return undefined;
    }

    QRCode.toDataURL(upiDeepLink, {
      width: 220,
      margin: 2,
      color: { dark: '#070E1D', light: '#FFFFFF' }
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [paymentMode, txnType, upiDeepLink, upiId]);

  const handleCopy = async (label, value) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      addToast(`${label} copied`, 'success');
      setTimeout(() => setCopiedField(''), 1800);
    } catch {
      addToast(`Unable to copy ${label}`, 'warning');
    }
  };

  const activePayinQrSrc = useCustomPayinQr ? paymentConfig.upi.custom_qr_image : qrDataUrl;

  const handleDownloadQr = () => {
    if (!activePayinQrSrc) return;
    const a = document.createElement('a');
    a.href = activePayinQrSrc;
    a.download = `growsmart-upi-qr-${amount || 'payin'}.png`;
    a.click();
  };

  const handleRequestSubmit = async (e) => {
    e.preventDefault();
    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount < 1) {
      addToast('Please enter a valid amount (minimum ₹1).', 'warning');
      return;
    }
    if (txnType === 'PAYOUT' && numAmount > Number(balanceSummary?.withdrawable_balance || 0)) {
      addToast(
        `Insufficient withdrawable balance (${formatINR(balanceSummary?.withdrawable_balance)}).`,
        'warning'
      );
      return;
    }

    const cleanUpi = upiId.trim();
    const cleanUtr = utrReference.trim();

    if (txnType === 'PAYIN' && !cleanUtr) {
      addToast('Please enter the UTR / Transaction Reference ID after completing payment.', 'warning');
      return;
    }

    if ((paymentMode === 'QR' || paymentMode === 'UPI') && txnType === 'PAYOUT') {
      if (!UPI_REGEX.test(cleanUpi)) {
        addToast('Please enter a valid UPI ID (e.g. name@okaxis) to receive your payout.', 'warning');
        return;
      }
    }

    if (paymentMode === 'BANK' && txnType === 'PAYOUT') {
      const cleanAcc = bankAccountNo.replace(/\D/g, '');
      const cleanIfsc = bankIfsc.trim().toUpperCase();
      if (!bankHolder.trim() || !bankName.trim() || !/^\d{9,18}$/.test(cleanAcc) || !IFSC_REGEX.test(cleanIfsc)) {
        addToast('Please enter valid Bank Account details (Holder, Bank Name, 9-18 digit Account No, and 11-char IFSC).', 'warning');
        return;
      }
    }

    const resolvedMethod = paymentMode === 'BANK' ? bankChannel : paymentMode;

    try {
      setSubmitting(true);
      const res = await api.post('/funds/request', {
        txn_type: txnType,
        amount: numAmount,
        payment_method: resolvedMethod,
        utr_reference: cleanUtr,
        upi_id: paymentMode === 'QR' || paymentMode === 'UPI' ? cleanUpi : '',
        bank_account_holder: paymentMode === 'BANK' ? bankHolder.trim() : '',
        bank_name: paymentMode === 'BANK' ? bankName.trim() : '',
        bank_account_number: paymentMode === 'BANK' ? bankAccountNo.replace(/\D/g, '') : '',
        bank_ifsc: paymentMode === 'BANK' ? bankIfsc.trim().toUpperCase() : '',
        user_note: userNote.trim()
      });
      if (res.success) {
        addToast(res.message || 'Request submitted to Admin.', 'success');
        setAmount('');
        setUtrReference('');
        setUserNote('');
        await fetchFundData();
        refreshSession?.();
      }
    } catch (err) {
      addToast(err.message || 'Unable to submit request', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredTxns = useMemo(() => {
    return transactions.filter((t) => {
      if (typeFilter !== 'ALL' && t.txn_type !== typeFilter) return false;
      if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
      return true;
    });
  }, [transactions, typeFilter, statusFilter]);

  return (
    <div className="space-y-5 md:space-y-6 max-w-7xl mx-auto">
      {/* Mobile Main Wallet Card (< md, matches reference Wallet UI) */}
      <div className="md:hidden space-y-3">
        <div className="bg-gradient-to-br from-[#0D52F4] via-[#1361F6] to-[#0B46D9] text-white rounded-2xl p-4 shadow-lg shadow-blue-600/20 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-100">
              <Wallet className="w-4 h-4 text-white/90" />
              <span>Main Wallet</span>
            </div>
            <div className="inline-flex items-center gap-1.5 pl-2.5 pr-1 py-0.5 rounded-full bg-white/15 border border-white/20 text-[11px] font-bold text-white">
              <span className="tabular-nums">{user?.client_code || 'Investor'}</span>
              <span className="w-5 h-5 rounded-full bg-white text-[#0D52F4] flex items-center justify-center text-[10px] font-extrabold">
                {user?.full_name?.charAt(0).toUpperCase() || 'U'}
              </span>
            </div>
          </div>

          <div>
            <p className="text-2xl font-extrabold tracking-tight tabular-nums">
              {formatINR(balanceSummary?.available_balance)}
            </p>
            <p className="text-[11px] text-blue-100/90 mt-0.5 tabular-nums">
              Withdrawable: {formatINR(balanceSummary?.withdrawable_balance)} · Pending: {balanceSummary?.pending_count || 0}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setTxnType('PAYOUT')}
              className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                txnType === 'PAYOUT'
                  ? 'bg-white text-[#0D52F4] shadow-xs'
                  : 'bg-white/15 border border-white/20 text-white'
              }`}
            >
              <ArrowUpRight className="w-3.5 h-3.5" /> Withdraw
            </button>
            <button
              type="button"
              onClick={() => setTxnType('PAYIN')}
              className={`py-2 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors ${
                txnType === 'PAYIN'
                  ? 'bg-white text-[#0D52F4] shadow-xs'
                  : 'bg-white/15 border border-white/20 text-white'
              }`}
            >
              <ArrowDownLeft className="w-3.5 h-3.5" /> + Add Funds
            </button>
          </div>
        </div>
      </div>

      {/* Desktop Capital & Balance Summary Strip (>= md unchanged) */}
      <div className="hidden md:grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-gradient-to-br from-[#070E1D] to-[#172C5C] text-white p-4 sm:p-5 rounded-2xl shadow-md border border-finblue-500/20">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-blue-200">Available Balance</span>
            <Wallet className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-xl sm:text-2xl font-extrabold mt-1.5 tabular-nums">
            {formatINR(balanceSummary?.available_balance)}
          </p>
          <p className="text-[11px] text-blue-200/80 mt-0.5 tabular-nums">
            Withdrawable: {formatINR(balanceSummary?.withdrawable_balance)}
          </p>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/90 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Total PayIn</span>
            <ArrowDownLeft className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-xl sm:text-2xl font-extrabold text-navy-950 mt-1.5 tabular-nums">
            {formatINR(balanceSummary?.total_deposit)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">Approved deposits</p>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/90 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Total Payout</span>
            <ArrowUpRight className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-xl sm:text-2xl font-extrabold text-navy-950 mt-1.5 tabular-nums">
            {formatINR(balanceSummary?.total_withdrawn)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">Settled withdrawals</p>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-amber-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-amber-700">Pending Requests</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-xl sm:text-2xl font-extrabold text-amber-600 mt-1.5 tabular-nums">
            {balanceSummary?.pending_count || 0}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            In: {formatINR(balanceSummary?.pending_payin_amount)} · Out: {formatINR(balanceSummary?.pending_payout_amount)}
          </p>
        </div>
      </div>

      {/* Main Split: Request Form + History Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Send PayIn / Payout Request Form */}
        <div className="lg:col-span-4 bg-white rounded-3xl border border-slate-200/90 p-5 shadow-xs space-y-4">
          <div className="space-y-1">
            <h2 className="text-base font-extrabold text-navy-950">Send PayIn / Payout Request</h2>
            <p className="text-[11.5px] text-slate-500 leading-relaxed">
              Submit a fund request below. Only the Administrator can credit (PayIn) or withdraw (Payout) your account balance.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100">
            <button
              type="button"
              onClick={() => setTxnType('PAYIN')}
              className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                txnType === 'PAYIN'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-navy-950'
              }`}
            >
              <ArrowDownLeft className="w-3.5 h-3.5" /> PayIn Request
            </button>
            <button
              type="button"
              onClick={() => setTxnType('PAYOUT')}
              className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                txnType === 'PAYOUT'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-navy-950'
              }`}
            >
              <ArrowUpRight className="w-3.5 h-3.5" /> Payout Request
            </button>
          </div>

          <div className="px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center gap-2 text-xs text-slate-700">
            <Landmark className="w-4 h-4 text-finblue-600 shrink-0" />
            <div className="min-w-0">
              <span className="text-[10px] font-bold uppercase text-slate-400 block">Linked Bank Reference</span>
              <span className="font-bold truncate block">{balanceSummary?.bank_snapshot || 'Linked Settlement Bank'}</span>
            </div>
          </div>

          <form onSubmit={handleRequestSubmit} className="space-y-3">
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">Amount (₹) *</label>
              <input
                type="number"
                min="1"
                step="any"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Enter amount in INR"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-bold text-navy-950 focus:bg-white focus:border-finblue-500 focus:outline-none tabular-nums"
              />
              <div className="flex flex-wrap gap-1.5 pt-1">
                {[5000, 10000, 25000, 50000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAmount(String(preset))}
                    className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-finblue-700 text-[10.5px] font-bold text-slate-600 transition-colors"
                  >
                    +₹{preset.toLocaleString('en-IN')}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">
                {txnType === 'PAYIN' ? 'Choose Payment Method' : 'Choose Payout Destination'}
              </label>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200/70">
                {[
                  { id: 'QR', label: 'QR Code', icon: QrCode },
                  { id: 'UPI', label: 'UPI ID', icon: Smartphone },
                  { id: 'BANK', label: 'Bank A/C', icon: Landmark }
                ].map((mode) => {
                  const Icon = mode.icon;
                  const active = paymentMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setPaymentMode(mode.id)}
                      className={`py-2 px-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all ${
                        active
                          ? 'bg-navy-950 text-white shadow-xs'
                          : 'text-slate-600 hover:text-navy-950 hover:bg-white/60'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{mode.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Mode-Specific Setup Panel */}
            {paymentMode === 'QR' && (
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-3">
                {txnType === 'PAYIN' ? (
                  <>
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-finblue-700 block">
                          Scan &amp; Pay via QR
                        </span>
                        <span className="text-xs font-bold text-navy-950">{paymentConfig.upi.payee_name}</span>
                      </div>
                      {Number(amount) >= 1 && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10.5px] font-extrabold tabular-nums">
                          {formatINR(amount)}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-col items-center bg-white p-3 rounded-xl border border-slate-200/80">
                      {activePayinQrSrc ? (
                        <img src={activePayinQrSrc} alt="PayIn UPI QR Code" className="w-40 h-40 object-contain" />
                      ) : (
                        <div className="w-40 h-40 flex items-center justify-center text-[11px] text-slate-400">
                          Generating QR...
                        </div>
                      )}
                      <p className="text-[10.5px] text-slate-500 text-center mt-1.5">{paymentConfig.upi.qr_note}</p>
                      <div className="flex items-center gap-2 mt-2">
                        <button
                          type="button"
                          onClick={() => handleCopy('UPI ID', paymentConfig.upi.upi_id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[10.5px] font-bold text-slate-700"
                        >
                          {copiedField === 'UPI ID' ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                          {paymentConfig.upi.upi_id}
                        </button>
                        {activePayinQrSrc && (
                          <button
                            type="button"
                            onClick={handleDownloadQr}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-[10.5px] font-bold text-finblue-700"
                          >
                            <Download className="w-3 h-3" /> Save QR
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[11px] font-bold text-slate-700">Your UPI ID (Optional)</label>
                      <input
                        type="text"
                        maxLength={100}
                        value={upiId}
                        onChange={(e) => setUpiId(e.target.value)}
                        placeholder="e.g. yourname@okicici"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 focus:border-finblue-500 focus:outline-none"
                      />
                    </div>
                  </>
                ) : (
                  <div className="space-y-2.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 block">
                      Receive Payout via QR / UPI
                    </span>
                    <div className="space-y-1">
                      <label className="block text-[11px] font-bold text-slate-700">Your UPI ID / QR Handle *</label>
                      <input
                        type="text"
                        maxLength={100}
                        required
                        value={upiId}
                        onChange={(e) => setUpiId(e.target.value)}
                        placeholder="e.g. yourname@okaxis or 9876543210@ybl"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 focus:border-finblue-500 focus:outline-none"
                      />
                    </div>
                    {qrDataUrl && (
                      <div className="flex items-center gap-3 bg-white p-2.5 rounded-xl border border-slate-200/80">
                        <img src={qrDataUrl} alt="Your Payout QR" className="w-16 h-16 object-contain shrink-0" />
                        <div className="text-[11px] text-slate-600">
                          <span className="font-bold text-navy-950 block">Payout QR Preview</span>
                          Admin will transfer {Number(amount) >= 1 ? formatINR(amount) : 'payout'} to{' '}
                          <span className="font-mono font-semibold">{upiId.trim()}</span>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {paymentMode === 'UPI' && (
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-3">
                {txnType === 'PAYIN' ? (
                  <>
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-finblue-700 block">
                        Pay to GrowSmart UPI ID
                      </span>
                      <div className="flex items-center justify-between gap-2 bg-white px-3 py-2.5 rounded-xl border border-slate-200">
                        <div className="min-w-0">
                          <span className="font-mono text-xs font-extrabold text-navy-950 block truncate">
                            {paymentConfig.upi.upi_id}
                          </span>
                          <span className="text-[10.5px] text-slate-500 block truncate">
                            {paymentConfig.upi.payee_name}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopy('UPI ID', paymentConfig.upi.upi_id)}
                          className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-700"
                        >
                          {copiedField === 'UPI ID' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                          Copy
                        </button>
                      </div>
                      {upiDeepLink && (
                        <a
                          href={upiDeepLink}
                          className="inline-flex items-center gap-1.5 text-[11px] font-bold text-finblue-600 hover:underline pt-0.5"
                        >
                          <ExternalLink className="w-3 h-3" /> Open in UPI App
                        </a>
                      )}
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[11px] font-bold text-slate-700">Your UPI ID (Optional)</label>
                      <input
                        type="text"
                        maxLength={100}
                        value={upiId}
                        onChange={(e) => setUpiId(e.target.value)}
                        placeholder="e.g. yourname@okicici"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 focus:border-finblue-500 focus:outline-none"
                      />
                    </div>
                  </>
                ) : (
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 block">
                      Payout to Your UPI ID
                    </span>
                    <label className="block text-[11px] font-bold text-slate-700">Your UPI ID *</label>
                    <input
                      type="text"
                      maxLength={100}
                      required
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      placeholder="e.g. yourname@okaxis or 9876543210@ybl"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 focus:border-finblue-500 focus:outline-none"
                    />
                    <p className="text-[10.5px] text-slate-500">
                      Ensure this UPI ID is linked to your verified bank account.
                    </p>
                  </div>
                )}
              </div>
            )}

            {paymentMode === 'BANK' && (
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-3">
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-700">Transfer Type</label>
                  <select
                    value={bankChannel}
                    onChange={(e) => setBankChannel(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-800 focus:border-finblue-500 focus:outline-none"
                  >
                    <option value="IMPS">IMPS (Instant)</option>
                    <option value="NEFT">NEFT</option>
                    <option value="RTGS">RTGS</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                  </select>
                </div>

                {txnType === 'PAYIN' ? (
                  <div className="bg-white p-3 rounded-xl border border-slate-200 space-y-2 text-xs">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-finblue-700 block">
                      Transfer to GrowSmart Bank Account
                    </span>
                    <div className="space-y-1.5 text-[11.5px]">
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">Account Name</span>
                        <span className="font-bold text-navy-950 text-right">{paymentConfig.bank.account_name}</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">Bank</span>
                        <span className="font-semibold text-slate-800 text-right">
                          {paymentConfig.bank.bank_name} ({paymentConfig.bank.account_type})
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">Account No.</span>
                        <button
                          type="button"
                          onClick={() => handleCopy('Account Number', paymentConfig.bank.account_number)}
                          className="inline-flex items-center gap-1 font-mono font-bold text-navy-950 hover:text-finblue-600"
                        >
                          {paymentConfig.bank.account_number}
                          {copiedField === 'Account Number' ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                        </button>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">IFSC Code</span>
                        <button
                          type="button"
                          onClick={() => handleCopy('IFSC Code', paymentConfig.bank.ifsc_code)}
                          className="inline-flex items-center gap-1 font-mono font-bold text-navy-950 hover:text-finblue-600"
                        >
                          {paymentConfig.bank.ifsc_code}
                          {copiedField === 'IFSC Code' ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 block">
                      Destination Bank Account for Payout
                    </span>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={bankHolder}
                      onChange={(e) => setBankHolder(e.target.value)}
                      placeholder="Account Holder Name *"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 focus:border-finblue-500 focus:outline-none"
                    />
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      placeholder="Bank Name (e.g. HDFC Bank) *"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 focus:border-finblue-500 focus:outline-none"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        required
                        maxLength={18}
                        value={bankAccountNo}
                        onChange={(e) => setBankAccountNo(e.target.value.replace(/\D/g, ''))}
                        placeholder="Account Number *"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-mono text-slate-900 focus:border-finblue-500 focus:outline-none"
                      />
                      <input
                        type="text"
                        required
                        maxLength={11}
                        value={bankIfsc}
                        onChange={(e) => setBankIfsc(e.target.value.toUpperCase())}
                        placeholder="IFSC (e.g. HDFC0000240) *"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-mono uppercase text-slate-900 focus:border-finblue-500 focus:outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">
                {txnType === 'PAYIN' ? 'UTR / Payment Reference ID *' : 'Preferred Reference / Remark (Optional)'}
              </label>
              <input
                type="text"
                maxLength={100}
                required={txnType === 'PAYIN'}
                value={utrReference}
                onChange={(e) => setUtrReference(e.target.value)}
                placeholder={
                  txnType === 'PAYIN'
                    ? paymentMode === 'BANK'
                      ? 'Enter IMPS / NEFT / RTGS UTR number'
                      : 'Enter 12-digit UPI / QR UTR number'
                    : 'Optional payout reference'
                }
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-900 focus:bg-white focus:border-finblue-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">Note for Admin (Optional)</label>
              <textarea
                rows={2}
                maxLength={500}
                value={userNote}
                onChange={(e) => setUserNote(e.target.value)}
                placeholder="Any remarks for Admin verification..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-900 focus:bg-white focus:border-finblue-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className={`w-full py-2.5 px-4 rounded-xl text-white font-bold text-xs shadow-md flex items-center justify-center gap-2 transition-all disabled:opacity-50 ${
                txnType === 'PAYIN'
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-amber-600 hover:bg-amber-700'
              }`}
            >
              <Send className="w-3.5 h-3.5" />
              <span>{submitting ? 'Sending Request...' : `Send ${txnType === 'PAYIN' ? 'PayIn' : 'Payout'} Request`}</span>
            </button>
          </form>
        </div>

        {/* Right: PayIn & Payout History */}
        <div className="lg:col-span-8 bg-white rounded-3xl border border-slate-200/90 p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-base font-extrabold text-navy-950">PayIn &amp; Payout History ({filteredTxns.length})</h2>
              <p className="text-xs text-slate-500">All your submitted requests and direct Admin fund entries</p>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-700 focus:outline-none"
              >
                <option value="ALL">All Types</option>
                <option value="PAYIN">PayIn Only</option>
                <option value="PAYOUT">Payout Only</option>
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-700 focus:outline-none"
              >
                <option value="ALL">All Statuses</option>
                <option value="PENDING">Pending</option>
                <option value="APPROVED">Approved</option>
                <option value="REJECTED">Rejected</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="py-12 text-center text-slate-400 text-xs">Loading PayIn / Payout history...</div>
          ) : filteredTxns.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs space-y-1">
              <p className="font-semibold text-slate-500">No PayIn / Payout records found.</p>
              <p>Submit a PayIn or Payout request using the form on the left.</p>
            </div>
          ) : (
            <>
              {/* Mobile Stacked Transaction Cards (< md — zero horizontal overflow) */}
              <div className="md:hidden divide-y divide-slate-100">
                {filteredTxns.map((t) => {
                  const isPayIn = t.txn_type === 'PAYIN';
                  return (
                    <div key={`m-txn-${t.id}`} className="py-3.5 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                              isPayIn ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'
                            }`}
                          >
                            {isPayIn ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-mono text-xs font-extrabold text-finblue-700 truncate">
                                {t.reference_id}
                              </span>
                              <span
                                className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold ${
                                  isPayIn ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'
                                }`}
                              >
                                {t.txn_type}
                              </span>
                            </div>
                            <span className="text-[10.5px] text-slate-400 block mt-0.5">
                              {new Date(t.created_at).toLocaleString('en-IN')} · {t.initiated_by === 'ADMIN_DIRECT' ? 'Admin Entry' : 'Your Request'}
                            </span>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <p className="text-sm font-extrabold text-navy-950 tabular-nums">
                            {isPayIn ? '+' : '-'}{formatINR(t.amount)}
                          </p>
                          <span
                            className={`inline-flex items-center gap-1 mt-0.5 px-2 py-0.5 rounded-full text-[9.5px] font-bold border ${
                              STATUS_BADGE[t.status] || STATUS_BADGE.PENDING
                            }`}
                          >
                            {t.status === 'APPROVED' && <CheckCircle2 className="w-2.5 h-2.5" />}
                            {t.status === 'REJECTED' && <XCircle className="w-2.5 h-2.5" />}
                            {t.status === 'PENDING' && <Clock className="w-2.5 h-2.5" />}
                            {t.status}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-1.5 pl-10.5 text-[11px] text-slate-600">
                        <span className="font-bold text-slate-700">
                          {t.payment_method}
                          {t.bank_account_snapshot ? ` · ${t.bank_account_snapshot}` : ''}
                        </span>
                        {t.utr_reference && (
                          <span className="font-mono text-[10.5px] text-slate-500 bg-slate-50 px-1.5 py-0.5 rounded border border-slate-200/70">
                            UTR: {t.utr_reference}
                          </span>
                        )}
                      </div>

                      {(t.admin_note || t.user_note) && (
                        <p className="pl-10.5 text-[11px] text-slate-500 line-clamp-2">
                          {t.admin_note || t.user_note}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table (>= md unchanged) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="py-2.5 px-3">Ref ID &amp; Date</th>
                      <th className="py-2.5 px-3">Type</th>
                      <th className="py-2.5 px-3">Amount</th>
                      <th className="py-2.5 px-3">Mode / UTR</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredTxns.map((t) => (
                      <tr key={t.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className="font-mono font-bold text-finblue-700 block">{t.reference_id}</span>
                          <span className="text-[10.5px] text-slate-400">
                            {new Date(t.created_at).toLocaleString('en-IN')}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              t.txn_type === 'PAYIN'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            {t.txn_type === 'PAYIN' ? (
                              <ArrowDownLeft className="w-3 h-3" />
                            ) : (
                              <ArrowUpRight className="w-3 h-3" />
                            )}
                            {t.txn_type}
                          </span>
                          <span className="block text-[10px] text-slate-400 mt-0.5">
                            {t.initiated_by === 'ADMIN_DIRECT' ? 'Admin Entry' : 'Your Request'}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-extrabold text-navy-950 tabular-nums whitespace-nowrap">
                          {formatINR(t.amount)}
                        </td>
                        <td className="py-3 px-3">
                          <span className="font-bold text-slate-700 block">{t.payment_method}</span>
                          {t.bank_account_snapshot && (
                            <span className="text-[10.5px] text-slate-500 block">{t.bank_account_snapshot}</span>
                          )}
                          {t.utr_reference && (
                            <span className="text-[10.5px] font-mono text-slate-500 block">{t.utr_reference}</span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              STATUS_BADGE[t.status] || STATUS_BADGE.PENDING
                            }`}
                          >
                            {t.status === 'APPROVED' && <CheckCircle2 className="w-3 h-3" />}
                            {t.status === 'REJECTED' && <XCircle className="w-3 h-3" />}
                            {t.status === 'PENDING' && <Clock className="w-3 h-3" />}
                            {t.status}
                          </span>
                        </td>
                        <td className="py-3 px-3 max-w-[200px]">
                          {t.admin_note ? (
                            <p className="text-slate-700 font-medium line-clamp-2">{t.admin_note}</p>
                          ) : t.user_note ? (
                            <p className="text-slate-500 line-clamp-2">{t.user_note}</p>
                          ) : (
                            <span className="text-slate-400">—</span>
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
      </div>
    </div>
  );
};
