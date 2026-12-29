import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  sanitizeMobile10,
  isValidMobile10,
  sanitizeEmail,
  isValidEmail,
  sanitizeName,
  isValidPersonName,
} from '../../utils/validators';
import {
  Mail,
  Phone,
  MapPin,
  Send,
  CheckCircle2,
  ShieldCheck,
  Clock,
  ArrowRight,
  Headphones,
  Copy,
  Check,
  User,
  FileText,
} from 'lucide-react';

const TOPIC_PILLS = [
  { label: 'Demat & KYC', subject: 'Demat & KYC Support' },
  { label: 'Account Blocked', subject: 'Account Blocked - Restore Access' },
  { label: 'PayIn / Payout', subject: 'Client PayIn / Payout Support' },
  { label: 'Partner Broker', subject: 'Partner Broker Onboarding' },
  { label: 'Reports & P&L', subject: 'Reports & P&L Help' },
  { label: 'General', subject: 'General Platform Inquiry' },
];

export const ContactPage = () => {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [searchParams] = useSearchParams();

  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    mobile_number: '',
    subject: '',
    message: '',
    consent_given: false,
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [copiedKey, setCopiedKey] = useState('');

  // Real Email OTP verification state
  const [otpInput, setOtpInput] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [emailVerificationToken, setEmailVerificationToken] = useState('');
  const [verifiedEmailSnapshot, setVerifiedEmailSnapshot] = useState('');

  const isEmailVerified =
    Boolean(emailVerificationToken) &&
    verifiedEmailSnapshot === sanitizeEmail(formData.email);

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const timer = setInterval(() => {
      setOtpCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [otpCooldown]);

  useEffect(() => {
    const qSubject = searchParams.get('subject') || '';
    const qEmail = searchParams.get('email') || '';
    const qName = searchParams.get('name') || '';

    setFormData((prev) => ({
      ...prev,
      full_name: prev.full_name || user?.full_name || qName || '',
      email: prev.email || user?.email || qEmail || '',
      mobile_number: prev.mobile_number || sanitizeMobile10(user?.mobile_number || ''),
      subject: prev.subject || qSubject || '',
    }));
  }, [user, searchParams]);

  const handleCopy = async (key, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(''), 1800);
    } catch {
      // Ignore clipboard permissions error
    }
  };

  const handleReset = () => {
    setSubmitted(false);
    setOtpInput('');
    setOtpSent(false);
    setOtpCooldown(0);
    setEmailVerificationToken('');
    setVerifiedEmailSnapshot('');
    setFormData({
      full_name: user?.full_name || '',
      email: user?.email || '',
      mobile_number: sanitizeMobile10(user?.mobile_number || ''),
      subject: '',
      message: '',
      consent_given: false,
    });
  };

  const handleSendOtp = async () => {
    const cleanEmail = sanitizeEmail(formData.email);
    if (!isValidEmail(cleanEmail)) {
      addToast('Please enter a valid email address first.', 'warning');
      return;
    }
    try {
      setOtpSending(true);
      const res = await api.post('/contact/send-otp', { email: cleanEmail });
      if (res.success) {
        setOtpSent(true);
        setOtpCooldown(30);
        addToast('Verification OTP sent to your email inbox!', 'success');
      }
    } catch (err) {
      addToast(err.message || 'Unable to send OTP to email.', 'error');
    } finally {
      setOtpSending(false);
    }
  };

  const handleVerifyOtp = async () => {
    const cleanEmail = sanitizeEmail(formData.email);
    const code = otpInput.trim();
    if (!/^\d{6}$/.test(code)) {
      addToast('Please enter the 6-digit OTP sent to your email.', 'warning');
      return;
    }
    try {
      setOtpVerifying(true);
      const res = await api.post('/contact/verify-otp', { email: cleanEmail, otp: code });
      if (res.success && res.data?.email_verification_token) {
        setEmailVerificationToken(res.data.email_verification_token);
        setVerifiedEmailSnapshot(cleanEmail);
        setOtpSent(false);
        setOtpInput('');
        addToast('Email verified successfully!', 'success');
      }
    } catch (err) {
      addToast(err.message || 'Invalid or expired OTP.', 'error');
    } finally {
      setOtpVerifying(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isValidPersonName(formData.full_name)) {
      addToast('Please enter a valid full name.', 'warning');
      return;
    }
    if (!isValidEmail(formData.email)) {
      addToast('Please enter a valid email address.', 'warning');
      return;
    }
    if (!isEmailVerified) {
      addToast('Please verify your email address with OTP before submitting.', 'warning');
      return;
    }
    if (formData.mobile_number && !isValidMobile10(formData.mobile_number)) {
      addToast('Mobile number must be exactly 10 valid Indian digits (starting with 6-9).', 'warning');
      return;
    }
    if (!formData.subject.trim()) {
      addToast('Please enter or select a subject for your inquiry.', 'warning');
      return;
    }
    if (formData.message.trim().length < 10) {
      addToast('Message must be at least 10 characters long.', 'warning');
      return;
    }
    if (!formData.consent_given) {
      addToast('Please confirm your consent before submitting.', 'warning');
      return;
    }

    try {
      setSubmitting(true);
      const res = await api.post('/contact', {
        ...formData,
        email_verification_token: emailVerificationToken,
      });
      if (res.success) {
        setSubmitted(true);
        addToast('Message received! Our desk will respond shortly.', 'success');
      }
    } catch (err) {
      addToast(err.message || 'Failed to send message', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#E8EDF5] flex-1 min-h-0 overflow-y-auto pt-4 pb-20 sm:py-4 sm:pb-6 px-3 sm:px-6 lg:px-8 flex items-start lg:items-center justify-center">
      <div className="max-w-6xl mx-auto w-full space-y-3">
        {/* Ultra-Compact Single-Line Header Row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-extrabold text-navy-950 tracking-tight">
              Contact the GrowSmart Desk
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white border border-slate-200/90 text-[11px] font-semibold text-finblue-600 shadow-sm">
              <Headphones className="w-3 h-3" />
              <span>Support &amp; Partner Desk</span>
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white border border-slate-200/90 text-[11px] font-semibold text-navy-950 shadow-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              SLA: &lt; 24 Hrs
            </span>
            <Link
              to="/faq"
              className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-white border border-slate-200/90 hover:border-finblue-300 text-[11px] font-semibold text-slate-700 hover:text-finblue-600 transition-colors shadow-sm"
            >
              <span>Browse FAQs</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>

        {/* Unified Single-Viewport Architectural Split Shell */}
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-elevated p-2 sm:p-2.5 grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-0">
          {/* Left Flush Dark-Navy Desk Card (Shown below form on mobile) */}
          <div className="order-2 lg:order-1 lg:col-span-5 relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#070E1D] via-[#0B1528] to-[#172C5C] text-white p-4 sm:p-6 flex flex-col justify-between gap-4">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-14 -top-14 w-48 h-48 rounded-full bg-finblue-500/20 blur-3xl"
            />

            <div className="relative space-y-4">
              <div>
                <h2 className="text-lg font-extrabold tracking-tight">Corporate Support Desk</h2>
                <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                  Direct Mumbai desk for Demat KYC, partner brokerage, and platform support.
                </p>
              </div>

              <div className="space-y-3 text-xs">
                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-blue-300 shrink-0">
                    <MapPin className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Headquarters</p>
                    <p className="text-slate-100 mt-0.5">Bandra Kurla Complex (BKC), Mumbai 400051</p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-blue-300 shrink-0">
                    <Mail className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Email Desk</p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <a
                        href="mailto:support@growsmart.in"
                        className="font-medium text-slate-100 hover:text-white truncate"
                      >
                        support@growsmart.in
                      </a>
                      <button
                        type="button"
                        onClick={() => handleCopy('email', 'support@growsmart.in')}
                        className="p-1 rounded-md bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white transition-colors"
                        title="Copy email"
                      >
                        {copiedKey === 'email' ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-blue-300 shrink-0">
                    <Phone className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Phone Line</p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="font-medium text-slate-100 tabular-nums">+91 (22) 4982-1000</span>
                      <button
                        type="button"
                        onClick={() => handleCopy('phone', '+912249821000')}
                        className="p-1 rounded-md bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white transition-colors"
                        title="Copy phone number"
                      >
                        {copiedKey === 'phone' ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-emerald-300 shrink-0">
                    <Clock className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Hours &amp; Partner Desk</p>
                    <p className="text-slate-100 mt-0.5">Mon – Fri • 9 AM – 6 PM IST • CDSL Partner Routing</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="relative p-3 rounded-xl bg-white/10 border border-white/15 text-[11px] text-slate-200 space-y-0.5">
              <p className="font-bold text-white flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>Strict Privacy Guarantee</span>
              </p>
              <p className="text-slate-300 leading-snug">
                Details are encrypted and used strictly to answer your request — never shared with third parties.
              </p>
            </div>
          </div>

          {/* Right Form Area (Shown first on mobile) */}
          <div className="order-1 lg:order-2 lg:col-span-7 p-3.5 sm:p-5 lg:px-6 flex flex-col justify-center">
            {submitted ? (
              <div className="py-8 text-center space-y-4">
                <div className="w-14 h-14 bg-emerald-50 border border-emerald-200 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-xl font-extrabold text-navy-950">Message Dispatched</h3>
                  <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
                    Our corporate desk logged your inquiry and will reply at{' '}
                    <strong className="text-navy-950">{formData.email}</strong> within 24 business hours.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-finblue-600 hover:bg-finblue-700 text-white font-bold text-xs shadow-sm transition-all"
                  >
                    <span>Send Another Inquiry</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <Link
                    to="/"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 text-navy-950 hover:bg-slate-50 font-bold text-xs transition-colors"
                  >
                    Back to Home
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                  <h3 className="text-base sm:text-lg font-extrabold text-navy-950">Send Us a Direct Message</h3>
                  <span className="text-[11px] font-semibold text-slate-400 whitespace-nowrap shrink-0">* Required</span>
                </div>

                {/* Topic Pills */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1">
                    Topic:
                  </span>
                  {TOPIC_PILLS.map((topic) => (
                    <button
                      key={topic.label}
                      type="button"
                      onClick={() => setFormData((prev) => ({ ...prev, subject: topic.subject }))}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all border ${
                        formData.subject === topic.subject
                          ? 'bg-finblue-600 text-white border-finblue-600 shadow-sm'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-finblue-300 hover:text-navy-950'
                      }`}
                    >
                      {topic.label}
                    </button>
                  ))}
                </div>

                {/* 2x2 Input Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-700">Full Name *</label>
                    <div className="relative">
                      <User className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        required
                        maxLength={100}
                        value={formData.full_name}
                        onChange={(e) => setFormData({ ...formData, full_name: sanitizeName(e.target.value) })}
                        placeholder="e.g. Ananya Sen"
                        className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-xs sm:text-sm font-medium text-navy-950 placeholder:text-slate-400 focus:bg-white focus:border-finblue-500 focus:ring-2 focus:ring-finblue-500/20 focus:outline-none transition-all"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="block text-[11px] font-bold text-slate-700">Email Address *</label>
                      {isEmailVerified && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600">
                          <CheckCircle2 className="w-3 h-3" />
                          Verified
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="relative flex-1 min-w-0">
                        <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="email"
                          maxLength={191}
                          required
                          value={formData.email}
                          onChange={(e) => {
                            const nextEmail = sanitizeEmail(e.target.value);
                            setFormData({ ...formData, email: nextEmail });
                            if (nextEmail !== verifiedEmailSnapshot) {
                              setEmailVerificationToken('');
                              setOtpSent(false);
                              setOtpInput('');
                            }
                          }}
                          placeholder="name@example.com"
                          className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-xs sm:text-sm font-medium text-navy-950 placeholder:text-slate-400 focus:bg-white focus:border-finblue-500 focus:ring-2 focus:ring-finblue-500/20 focus:outline-none transition-all"
                        />
                      </div>
                      {!isEmailVerified && (
                        <button
                          type="button"
                          onClick={handleSendOtp}
                          disabled={otpSending || otpCooldown > 0 || !isValidEmail(formData.email)}
                          className="px-2.5 py-2 rounded-xl bg-navy-950 hover:bg-finblue-700 text-white text-[11px] font-bold shrink-0 transition-colors disabled:opacity-50"
                        >
                          {otpSending
                            ? 'Sending...'
                            : otpCooldown > 0
                            ? `${otpCooldown}s`
                            : otpSent
                            ? 'Resend'
                            : 'Verify'}
                        </button>
                      )}
                    </div>
                    {otpSent && !isEmailVerified && (
                      <div className="flex items-center gap-1.5 pt-1">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          value={otpInput}
                          onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="Enter 6-digit OTP"
                          className="flex-1 min-w-0 px-3 py-1.5 rounded-xl border border-finblue-300 bg-white text-xs font-bold tracking-widest text-navy-950 placeholder:tracking-normal placeholder:font-normal focus:border-finblue-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleVerifyOtp}
                          disabled={otpVerifying || otpInput.length !== 6}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shrink-0 transition-colors disabled:opacity-50"
                        >
                          {otpVerifying ? 'Checking...' : 'Confirm OTP'}
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="block text-[11px] font-bold text-slate-700">Mobile (Optional)</label>
                      <span
                        className={`text-[10px] font-bold tabular-nums ${
                          isValidMobile10(formData.mobile_number) ? 'text-emerald-600' : 'text-slate-400'
                        }`}
                      >
                        {formData.mobile_number.length}/10
                      </span>
                    </div>
                    <div className="relative flex items-center">
                      <span className="absolute left-3 text-[11px] font-extrabold text-slate-500 select-none">
                        +91
                      </span>
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        value={formData.mobile_number}
                        onChange={(e) =>
                          setFormData({ ...formData, mobile_number: sanitizeMobile10(e.target.value) })
                        }
                        placeholder="9876543210"
                        className="w-full pl-10 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-xs sm:text-sm font-medium tabular-nums text-navy-950 placeholder:text-slate-400 focus:bg-white focus:border-finblue-500 focus:ring-2 focus:ring-finblue-500/20 focus:outline-none transition-all"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-700">Subject *</label>
                    <div className="relative">
                      <FileText className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        required
                        maxLength={160}
                        value={formData.subject}
                        onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                        placeholder="Select topic or type subject"
                        className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-xs sm:text-sm font-medium text-navy-950 placeholder:text-slate-400 focus:bg-white focus:border-finblue-500 focus:ring-2 focus:ring-finblue-500/20 focus:outline-none transition-all"
                      />
                    </div>
                  </div>
                </div>

                {/* Compact 2-Row Message Field */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="block text-[11px] font-bold text-slate-700">Message *</label>
                    <span className="text-[10px] font-medium text-slate-400 tabular-nums">
                      Min 10 chars ({formData.message.trim().length})
                    </span>
                  </div>
                  <textarea
                    rows="3"
                    required
                    value={formData.message}
                    onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                    placeholder="Share details on your Demat query, broker enquiry, or technical question..."
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-xs sm:text-sm font-medium text-navy-950 placeholder:text-slate-400 focus:bg-white focus:border-finblue-500 focus:ring-2 focus:ring-finblue-500/20 focus:outline-none transition-all resize-none"
                  />
                </div>

                <label
                  htmlFor="contact_consent"
                  className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/90 flex items-start gap-2 cursor-pointer select-none"
                >
                  <input
                    type="checkbox"
                    id="contact_consent"
                    checked={formData.consent_given}
                    onChange={(e) => setFormData({ ...formData, consent_given: e.target.checked })}
                    className="mt-0.5 w-3.5 h-3.5 text-finblue-600 rounded border-slate-300 focus:ring-finblue-500 cursor-pointer"
                  />
                  <span className="text-[11px] text-slate-600 leading-snug">
                    I consent to GrowSmart processing my inquiry solely to reply under the platform Privacy Policy.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 rounded-xl bg-finblue-600 hover:bg-finblue-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-finblue-600/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{submitting ? 'Dispatching Message...' : 'Send Message to Support Desk'}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
