import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useEnquiryModal } from '../../context/EnquiryModalContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import api from '../../services/api';
import {
  sanitizeMobile10,
  isValidMobile10,
  sanitizeEmail,
  isValidEmail,
  sanitizeName,
  isValidPersonName,
} from '../../utils/validators';
import {
  X,
  Send,
  ShieldCheck,
  CheckCircle2,
  TrendingUp,
  TrendingDown,
  ArrowRight,
  Copy,
  Check,
  UserCheck,
  Clock,
  PhoneCall,
} from 'lucide-react';

const QTY_PRESETS = [10, 25, 50, 100];
const LOT_PRESETS = [1, 2, 5, 10];
const CALLBACK_SLOTS = ['Anytime (Market Hrs)', 'Morning (9 AM–12 PM)', 'Afternoon (12–4 PM)', 'Evening (4–7 PM)'];

const ENQUIRY_MODE_CONFIG = {
  BUY: {
    badgeLabel: 'BUY ENQUIRY • FRESH ALLOCATION',
    headerGradient: 'from-[#070E1D] via-[#0B1528] to-[#064E3B]',
    avatarBg: 'bg-emerald-500 text-white',
    boxClass: 'bg-emerald-50/50 border-emerald-200/80',
    qtyLabel: 'Shares to Buy (Optional)',
    valueLabel: 'Est. Investment Capital',
    intentTitle: 'Buy Strategy',
    intentTags: ['Fresh Accumulation', 'Long-Term Hold', 'Breakout / Dip Buy'],
    activeChipClass: 'bg-emerald-600 text-white border-emerald-600',
    activeIntentClass: 'bg-emerald-50 border-emerald-300 text-emerald-700',
    submitLabel: 'Confirm Buy Enquiry',
    submitBtnClass: 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/25',
    receiptTitle: 'Buy Enquiry Dispatched',
    receiptSub: 'Our partner brokerage buy desk will reach out to assist your allocation.',
    notePlaceholder: 'Optional target entry price, holding horizon, or broker preference...',
    consentCopy:
      'I confirm this is a BUY callback enquiry for a partner broker — no live order is executed or funds debited on GrowSmart.',
  },
  SELL: {
    badgeLabel: 'SELL ENQUIRY • HOLDINGS EXIT',
    headerGradient: 'from-[#070E1D] via-[#0B1528] to-[#500724]',
    avatarBg: 'bg-rose-500 text-white',
    boxClass: 'bg-rose-50/50 border-rose-200/80',
    qtyLabel: 'Shares to Sell (Optional)',
    valueLabel: 'Est. Exit Proceeds',
    intentTitle: 'Exit Reason',
    intentTags: ['Profit Booking', 'Partial Exit', 'Portfolio Rebalance'],
    activeChipClass: 'bg-rose-600 text-white border-rose-600',
    activeIntentClass: 'bg-rose-50 border-rose-300 text-rose-700',
    submitLabel: 'Confirm Sell Enquiry',
    submitBtnClass: 'bg-rose-600 hover:bg-rose-700 shadow-rose-600/25',
    receiptTitle: 'Sell Enquiry Dispatched',
    receiptSub: 'Our partner brokerage exit desk will reach out regarding your Demat holding exit.',
    notePlaceholder: 'Optional exit target price, DP/CDSL holding note, or callback preference...',
    consentCopy:
      'I confirm this is a SELL callback enquiry for a partner broker — no Demat debit or exchange order executes on GrowSmart.',
  },
};

const formatINR = (val) =>
  Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export const BrokerEnquiryModal = () => {
  const { isOpen, stock, enquiryType, closeEnquiry, onSuccessCallback } = useEnquiryModal();
  const { user } = useAuth();
  const { addToast } = useToast();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [quantity, setQuantity] = useState('');
  const [lots, setLots] = useState('1');
  const [orderProduct, setOrderProduct] = useState('DELIVERY');
  const [priceType, setPriceType] = useState('MARKET');
  const [limitPrice, setLimitPrice] = useState('');
  const [intentTag, setIntentTag] = useState('');
  const [callbackSlot, setCallbackSlot] = useState(CALLBACK_SLOTS[0]);
  const [message, setMessage] = useState('');
  const [consentGiven, setConsentGiven] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedReceipt, setSubmittedReceipt] = useState(null);
  const [copiedRef, setCopiedRef] = useState(false);
  const [brokers, setBrokers] = useState([]);
  const [selectedBrokerCode, setSelectedBrokerCode] = useState('');
  const [copiedBrokerMobile, setCopiedBrokerMobile] = useState(false);
  const [stockList, setStockList] = useState([]);
  const [pickedStockId, setPickedStockId] = useState('');
  const [loadingStocks, setLoadingStocks] = useState(false);
  const [localType, setLocalType] = useState(null);

  const mode = (localType || enquiryType) === 'SELL' ? 'SELL' : 'BUY';
  const cfg = ENQUIRY_MODE_CONFIG[mode];
  const isBuy = mode === 'BUY';

  const activeStock = useMemo(
    () => stock || stockList.find((s) => String(s.id) === String(pickedStockId)) || stockList[0] || null,
    [stock, stockList, pickedStockId]
  );

  useEffect(() => {
    setLocalType(null);
  }, [isOpen, stock, enquiryType]);

  useEffect(() => {
    if (!isOpen || stock) return undefined;
    let cancelled = false;
    const loadStocks = async () => {
      try {
        setLoadingStocks(true);
        const res = await api.get('/stocks?limit=50');
        if (!cancelled && res.success && Array.isArray(res.data?.stocks)) {
          setStockList(res.data.stocks);
          if (res.data.stocks.length > 0) {
            setPickedStockId((prev) => prev || String(res.data.stocks[0].id));
          }
        }
      } catch {
        // ignore stock list errors
      } finally {
        if (!cancelled) setLoadingStocks(false);
      }
    };
    loadStocks();
    return () => {
      cancelled = true;
    };
  }, [isOpen, stock]);

  useEffect(() => {
    if (user) {
      setFullName(user.full_name || '');
      setEmail(user.email || '');
      setMobileNumber(sanitizeMobile10(user.mobile_number || ''));
    } else {
      setFullName('');
      setEmail('');
      setMobileNumber('');
    }
    setQuantity('');
    setLots('1');
    setOrderProduct('DELIVERY');
    setPriceType('MARKET');
    setLimitPrice(activeStock?.current_price ? String(Number(activeStock.current_price).toFixed(2)) : '');
    setIntentTag('');
    setCallbackSlot(CALLBACK_SLOTS[0]);
    setMessage('');
    setConsentGiven(false);
    setSubmittedReceipt(null);
    setCopiedRef(false);
    setCopiedBrokerMobile(false);
  }, [user, isOpen, stock, mode]);

  useEffect(() => {
    if (!isOpen) return undefined;
    let cancelled = false;
    const loadBrokers = async () => {
      try {
        const res = await api.get('/enquiries/brokers');
        if (!cancelled && res.success && Array.isArray(res.data?.brokers)) {
          setBrokers(res.data.brokers);
          if (res.data.brokers.length > 0) {
            setSelectedBrokerCode((prev) =>
              prev && res.data.brokers.some((b) => b.broker_code === prev)
                ? prev
                : res.data.brokers[0].broker_code
            );
          } else {
            setSelectedBrokerCode('');
          }
        }
      } catch {
        // Ignore silent broker list load errors
      }
    };
    loadBrokers();
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleEsc = (e) => {
      if (e.key === 'Escape') closeEnquiry();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, closeEnquiry]);

  const numericQty = useMemo(() => {
    const parsed = parseInt(quantity, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }, [quantity]);

  const numericLots = useMemo(() => {
    const parsed = parseInt(lots, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
  }, [lots]);

  const selectedBroker = useMemo(
    () => brokers.find((b) => b.broker_code === selectedBrokerCode) || brokers[0] || null,
    [brokers, selectedBrokerCode]
  );

  if (!isOpen) return null;

  if (!activeStock) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
        <div className="bg-white w-full max-w-md rounded-3xl p-6 shadow-2xl border border-slate-200 text-center space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-navy-950">Request Trade via Broker</h3>
            <button type="button" onClick={closeEnquiry} className="p-1 text-slate-400 hover:text-navy-950">
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs text-slate-500 py-4">
            {loadingStocks ? 'Loading available stocks...' : 'No stocks available right now. Please try again.'}
          </p>
        </div>
      </div>
    );
  }

  const unitPrice = Number(activeStock.current_price) || 0;
  const parsedLimit = parseFloat(limitPrice);
  const effectivePrice = priceType === 'LIMIT' && Number.isFinite(parsedLimit) && parsedLimit > 0 ? parsedLimit : unitPrice;
  const lotSize = Number(activeStock.lot_size) || 1;
  const effectiveQty = numericQty > 0 ? numericQty : numericLots * lotSize;
  const estimatedValue = effectiveQty * effectivePrice;
  const isDayPositive = Number(activeStock.day_change_percent) >= 0;

  const handleCopyBrokerMobile = async (num) => {
    try {
      await navigator.clipboard.writeText(num);
      setCopiedBrokerMobile(true);
      setTimeout(() => setCopiedBrokerMobile(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleCopyRef = async (refId) => {
    try {
      await navigator.clipboard.writeText(refId);
      setCopiedRef(true);
      setTimeout(() => setCopiedRef(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!isValidPersonName(fullName)) {
      addToast('Please enter a valid full name.', 'warning');
      return;
    }
    if (!isValidMobile10(mobileNumber)) {
      addToast('Mobile number must be exactly 10 valid Indian digits (starting with 6-9).', 'warning');
      return;
    }
    if (!isValidEmail(email)) {
      addToast('Please enter a valid email address.', 'warning');
      return;
    }
    if (!consentGiven) {
      addToast('Please confirm your consent acknowledging this is a broker enquiry.', 'warning');
      return;
    }

    const composedNotes = [
      `Order: ${orderProduct === 'INTRADAY' ? 'Intraday (MIS)' : 'Delivery (CNC)'}`,
      `Lots: ${numericLots}`,
      priceType === 'LIMIT' ? `Limit Price: ₹${formatINR(effectivePrice)}` : `Market Price: ₹${formatINR(unitPrice)}`,
      intentTag ? `${cfg.intentTitle}: ${intentTag}` : '',
      callbackSlot !== CALLBACK_SLOTS[0] ? `Callback: ${callbackSlot}` : '',
      message.trim(),
    ]
      .filter(Boolean)
      .join(' | ');

    try {
      setSubmitting(true);
      const payload = {
        stock_id: activeStock.id,
        enquiry_type: mode,
        full_name: fullName.trim(),
        email: email.trim(),
        mobile_number: mobileNumber.trim(),
        quantity: effectiveQty,
        message: composedNotes,
        consent_given: consentGiven,
        ...(selectedBroker?.broker_code ? { broker_code: selectedBroker.broker_code } : {}),
      };

      const res = await api.post('/enquiries', payload);
      if (res.success && res.data?.enquiry) {
        setSubmittedReceipt(res.data.enquiry);
        addToast(`${mode} enquiry submitted successfully!`, 'success');
        if (onSuccessCallback) {
          onSuccessCallback(res.data.enquiry);
        }
      }
    } catch (err) {
      addToast(err.message || 'Failed to submit enquiry. Please check your inputs.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-navy-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={closeEnquiry}
    >
      <div
        className="relative bg-white rounded-3xl shadow-2xl border border-slate-200/80 max-w-xl w-full max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Dedicated Mode Header (Pure BUY or Pure SELL) */}
        <div className={`shrink-0 bg-gradient-to-r ${cfg.headerGradient} text-white px-5 py-4 sm:px-6 sm:py-5`}>
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-2 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold tracking-wide ${
                    isBuy ? 'bg-emerald-500 text-white' : 'bg-rose-500 text-white'
                  }`}
                >
                  {isBuy ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                  <span>{cfg.badgeLabel}</span>
                </span>
                {user && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-semibold text-emerald-300">
                    <UserCheck className="w-3 h-3" />
                    <span>{user.client_code || 'Verified Client'}</span>
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center font-extrabold text-xs tracking-wider shrink-0 shadow ${cfg.avatarBg}`}
                >
                  {activeStock.symbol?.slice(0, 2)}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <h3 className="text-lg font-extrabold tracking-tight truncate">
                      {activeStock.name}
                    </h3>
                    <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-bold text-slate-200">
                      {activeStock.symbol} • {activeStock.exchange || 'NSE'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 tabular-nums mt-0.5">
                    Indicative Price:{' '}
                    <strong className="text-white">₹{formatINR(unitPrice)}</strong>{' '}
                    <span className={isDayPositive ? 'text-emerald-300 font-semibold' : 'text-rose-300 font-semibold'}>
                      ({isDayPositive ? '+' : ''}{Number(activeStock.day_change_percent || 0).toFixed(2)}%)
                    </span>
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={closeEnquiry}
              aria-label="Close modal"
              className="p-1.5 rounded-full text-slate-300 hover:text-white hover:bg-white/10 transition-colors shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto min-h-0">
        {submittedReceipt ? (
          <div className="p-6 space-y-4 text-center">
            <div
              className={`w-14 h-14 rounded-2xl flex items-center justify-center mx-auto border ${
                isBuy
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-600'
                  : 'bg-rose-50 border-rose-200 text-rose-600'
              }`}
            >
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div className="space-y-1">
              <h4 className="text-lg font-extrabold text-navy-950">{cfg.receiptTitle}</h4>
              <p className="text-xs text-slate-500">{cfg.receiptSub}</p>
            </div>

            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/90 text-left space-y-2.5 text-xs">
              <div className="flex justify-between items-center pb-2 border-b border-slate-200/70">
                <span className="text-slate-500 font-medium">Reference Ticket</span>
                <button
                  type="button"
                  onClick={() => handleCopyRef(submittedReceipt.reference_id)}
                  className="inline-flex items-center gap-1.5 font-mono font-bold text-finblue-600 hover:text-finblue-700"
                >
                  <span>{submittedReceipt.reference_id}</span>
                  {copiedRef ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Security</span>
                <span className="font-bold text-navy-950">
                  {submittedReceipt.stock_name} ({submittedReceipt.stock_symbol})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Desk Queue</span>
                <span className={`font-bold ${isBuy ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {submittedReceipt.enquiry_type} PARTNER DESK
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Order Setup</span>
                <span className="font-bold text-navy-950">
                  {orderProduct === 'INTRADAY' ? 'Intraday (MIS)' : 'Delivery (CNC)'} • {numericLots} Lot(s) •{' '}
                  {priceType === 'LIMIT' ? `Limit ₹${formatINR(effectivePrice)}` : `Market ₹${formatINR(unitPrice)}`}
                </span>
              </div>
              {Number(submittedReceipt.quantity || effectiveQty) > 0 && (
                <div className="flex justify-between tabular-nums">
                  <span className="text-slate-500">{cfg.valueLabel}</span>
                  <span className="font-bold text-navy-950">
                    {submittedReceipt.quantity || effectiveQty} shares (~₹{formatINR((submittedReceipt.quantity || effectiveQty) * effectivePrice)})
                  </span>
                </div>
              )}
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Status</span>
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-800">
                  NEW CALLBACK
                </span>
              </div>
              {submittedReceipt.broker_code && (
                <div className="pt-2 mt-1 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-slate-500 block">Assigned Broker Reference</span>
                    <span className="font-mono font-bold text-navy-950">
                      {submittedReceipt.broker_code}
                      {submittedReceipt.broker_name ? ` • ${submittedReceipt.broker_name}` : ''}
                    </span>
                  </div>
                  {submittedReceipt.broker_mobile && (
                    <div className="flex items-center gap-1.5">
                      <a
                        href={`tel:+91${submittedReceipt.broker_mobile}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                      >
                        <PhoneCall className="w-3 h-3" />
                        <span>+91 {submittedReceipt.broker_mobile}</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => handleCopyBrokerMobile(submittedReceipt.broker_mobile)}
                        className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-navy-950"
                        title="Copy broker mobile"
                      >
                        {copiedBrokerMobile ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200/80 text-[11px] text-slate-600 text-left flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-finblue-600 shrink-0 mt-0.5" />
              <span>
                Callback scheduled on <strong>+91 {mobileNumber}</strong> ({callbackSlot}). No order executed on GrowSmart.
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              {user && (
                <Link
                  to="/dashboard/enquiries"
                  onClick={closeEnquiry}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl text-xs font-bold bg-navy-950 text-white hover:bg-finblue-600 transition-colors"
                >
                  <span>View My Enquiries</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}
              <button
                type="button"
                onClick={closeEnquiry}
                className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-3.5">
            {!stock && stockList.length > 0 && (
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Select Instrument &amp; Side
                  </label>
                  <div className="inline-flex rounded-lg bg-white border border-slate-200 p-0.5 text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() => setLocalType('BUY')}
                      className={`px-2.5 py-1 rounded-md transition-colors ${
                        isBuy ? 'bg-emerald-500 text-white' : 'text-slate-600 hover:text-navy-950'
                      }`}
                    >
                      BUY
                    </button>
                    <button
                      type="button"
                      onClick={() => setLocalType('SELL')}
                      className={`px-2.5 py-1 rounded-md transition-colors ${
                        !isBuy ? 'bg-rose-500 text-white' : 'text-slate-600 hover:text-navy-950'
                      }`}
                    >
                      SELL
                    </button>
                  </div>
                </div>
                <select
                  value={String(activeStock.id)}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setPickedStockId(nextId);
                    const found = stockList.find((s) => String(s.id) === nextId);
                    if (found?.current_price) {
                      setLimitPrice(String(Number(found.current_price).toFixed(2)));
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-navy-950 focus:outline-none focus:ring-2 focus:ring-finblue-500"
                >
                  {stockList.map((s) => (
                    <option key={s.id} value={String(s.id)}>
                      {s.symbol} — {s.name} (₹{formatINR(s.current_price)})
                    </option>
                  ))}
                </select>
              </div>
            )}
            {/* Direct Broker Contact Reference Card */}
            {selectedBroker && (
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-finblue-50 border border-finblue-200 text-finblue-700 font-mono text-[11px] font-bold">
                      <UserCheck className="w-3 h-3" />
                      <span>{selectedBroker.broker_code}</span>
                    </span>
                    <span className="text-xs font-bold text-navy-950">
                      {selectedBroker.broker_name || 'Direct Broker Contact'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <a
                      href={`tel:+91${selectedBroker.mobile_number}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors shadow-xs"
                    >
                      <PhoneCall className="w-3.5 h-3.5" />
                      <span>+91 {selectedBroker.mobile_number}</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => handleCopyBrokerMobile(selectedBroker.mobile_number)}
                      className="p-1.5 rounded-xl border border-slate-200 bg-white text-slate-500 hover:text-navy-950 transition-colors"
                      title="Copy broker mobile number"
                    >
                      {copiedBrokerMobile ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {brokers.length > 1 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-200/70">
                    <span className="text-[11px] text-slate-500 font-medium">Select Broker ID:</span>
                    {brokers.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setSelectedBrokerCode(b.broker_code)}
                        className={`px-2 py-0.5 rounded-lg text-[11px] font-mono font-bold border transition-colors ${
                          b.broker_code === selectedBroker.broker_code
                            ? 'bg-navy-950 text-white border-navy-950'
                            : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        {b.broker_code}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Delivery / Intraday, No. of Lots, Market / Limit Price & Est Value Panel */}
            <div className={`p-3.5 rounded-2xl border ${cfg.boxClass} space-y-3`}>
              {/* Product Type: Delivery vs Intraday + Price Type: Market vs Limit */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Order Product
                  </label>
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-white border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setOrderProduct('DELIVERY')}
                      className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-colors ${
                        orderProduct === 'DELIVERY' ? cfg.activeChipClass : 'text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      Delivery
                    </button>
                    <button
                      type="button"
                      onClick={() => setOrderProduct('INTRADAY')}
                      className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-colors ${
                        orderProduct === 'INTRADAY' ? cfg.activeChipClass : 'text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      Intraday
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Price Type
                  </label>
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-white border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setPriceType('MARKET')}
                      className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-colors ${
                        priceType === 'MARKET' ? cfg.activeChipClass : 'text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      Market
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPriceType('LIMIT');
                        if (!limitPrice) setLimitPrice(unitPrice.toFixed(2));
                      }}
                      className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-colors ${
                        priceType === 'LIMIT' ? cfg.activeChipClass : 'text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      Limit
                    </button>
                  </div>
                </div>
              </div>

              {/* No. of Lots, Shares Qty, & Market / Limit Price */}
              <div className="grid grid-cols-2 sm:grid-cols-12 gap-2.5 items-end">
                <div className="sm:col-span-3">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                    No. of Lots
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={lots}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, '');
                      setLots(val);
                      const n = parseInt(val, 10);
                      if (Number.isFinite(n) && n > 0 && lotSize > 1) {
                        setQuantity(String(n * lotSize));
                      }
                    }}
                    placeholder="1"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-bold text-navy-950 tabular-nums focus:outline-none focus:ring-2 focus:ring-finblue-500"
                  />
                </div>

                <div className="sm:col-span-4">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                    {cfg.qtyLabel}
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={7}
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value.replace(/\D/g, ''))}
                    placeholder={`e.g. ${numericLots * lotSize}`}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-bold text-navy-950 tabular-nums focus:outline-none focus:ring-2 focus:ring-finblue-500"
                  />
                </div>

                <div className="col-span-2 sm:col-span-5">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                    {priceType === 'LIMIT' ? 'Limit Price (₹)' : 'Market Price (₹)'}
                  </label>
                  {priceType === 'LIMIT' ? (
                    <input
                      type="number"
                      step="0.05"
                      min="0.05"
                      value={limitPrice}
                      onChange={(e) => setLimitPrice(e.target.value)}
                      placeholder={unitPrice.toFixed(2)}
                      className="w-full px-3 py-2 rounded-xl border border-finblue-300 bg-white text-sm font-bold text-navy-950 tabular-nums focus:outline-none focus:ring-2 focus:ring-finblue-500"
                    />
                  ) : (
                    <div className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-100/80 text-sm font-extrabold text-navy-950 tabular-nums">
                      ₹{formatINR(unitPrice)}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-slate-500 font-medium">Lots:</span>
                  {LOT_PRESETS.map((lp) => (
                    <button
                      key={`lot-${lp}`}
                      type="button"
                      onClick={() => {
                        setLots(String(lp));
                        if (lotSize > 1) setQuantity(String(lp * lotSize));
                      }}
                      className={`px-2 py-0.5 rounded-lg text-[11px] font-bold tabular-nums border transition-colors ${
                        numericLots === lp
                          ? cfg.activeChipClass
                          : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      {lp}
                    </button>
                  ))}
                  <span className="text-[11px] text-slate-400 mx-0.5">|</span>
                  <span className="text-[11px] text-slate-500 font-medium">Qty:</span>
                  {QTY_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setQuantity(String(preset))}
                      className={`px-2 py-0.5 rounded-lg text-[11px] font-bold tabular-nums border transition-colors ${
                        Number(quantity) === preset
                          ? cfg.activeChipClass
                          : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>

                <span className="text-[11px] font-bold text-navy-950 tabular-nums">
                  {cfg.valueLabel}: ₹{formatINR(estimatedValue)}
                </span>
              </div>
            </div>

            {/* Balanced 2x2 Investor Contact Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={fullName}
                  onChange={(e) => setFullName(sanitizeName(e.target.value))}
                  placeholder="e.g. Rahul Sharma"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-navy-950 focus:outline-none focus:ring-2 focus:ring-finblue-500"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Mobile Number *
                  </label>
                  <span
                    className={`text-[10px] font-bold tabular-nums ${
                      isValidMobile10(mobileNumber) ? 'text-emerald-600' : 'text-slate-400'
                    }`}
                  >
                    {mobileNumber.length}/10
                  </span>
                </div>
                <div className="relative flex items-center">
                  <span className="absolute left-3 text-xs font-extrabold text-slate-500 select-none">
                    +91
                  </span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    value={mobileNumber}
                    onChange={(e) => setMobileNumber(sanitizeMobile10(e.target.value))}
                    placeholder="9876543210"
                    className="w-full pl-10 pr-3.5 py-2 rounded-xl border border-slate-200 text-sm text-navy-950 tabular-nums focus:outline-none focus:ring-2 focus:ring-finblue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  maxLength={191}
                  required
                  value={email}
                  onChange={(e) => setEmail(sanitizeEmail(e.target.value))}
                  placeholder="name@example.com"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-navy-950 focus:outline-none focus:ring-2 focus:ring-finblue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Preferred Callback Slot
                </label>
                <div className="relative">
                  <Clock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    value={callbackSlot}
                    onChange={(e) => setCallbackSlot(e.target.value)}
                    className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-navy-950 focus:outline-none focus:ring-2 focus:ring-finblue-500"
                  >
                    {CALLBACK_SLOTS.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Mode-Specific Intent Tags + Compact Note */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-500 mr-0.5">{cfg.intentTitle}:</span>
                {cfg.intentTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setIntentTag((prev) => (prev === tag ? '' : tag))}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all border ${
                      intentTag === tag
                        ? cfg.activeIntentClass
                        : 'bg-white border-slate-200 text-slate-500 hover:text-navy-950'
                    }`}
                  >
                    {tag}
                  </button>
                ))}
              </div>
              <textarea
                rows="2"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={cfg.notePlaceholder}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-navy-950 focus:outline-none focus:ring-2 focus:ring-finblue-500 resize-none"
              />
            </div>

            {/* Compliance Consent */}
            <label
              htmlFor="modal_consent"
              className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/90 flex items-start gap-2.5 cursor-pointer select-none"
            >
              <input
                type="checkbox"
                id="modal_consent"
                checked={consentGiven}
                onChange={(e) => setConsentGiven(e.target.checked)}
                className="mt-0.5 w-4 h-4 text-finblue-600 rounded border-slate-300 focus:ring-finblue-500"
              />
              <span className="text-[11px] text-slate-600 leading-snug">{cfg.consentCopy}</span>
            </label>

            {/* Footer Actions */}
            <div className="pt-0.5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={closeEnquiry}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:text-navy-950 hover:bg-slate-100 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white shadow-md transition-all ${cfg.submitBtnClass} disabled:opacity-50`}
              >
                <Send className="w-3.5 h-3.5" />
                <span>{submitting ? 'Submitting...' : cfg.submitLabel}</span>
              </button>
            </div>
          </form>
        )}
        </div>
      </div>
    </div>
  );
};
