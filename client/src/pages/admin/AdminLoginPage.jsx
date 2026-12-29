import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { PinInput } from '../../components/auth/PinInput';
import { sanitizeEmail, isValidEmail } from '../../utils/validators';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Shield,
  ShieldAlert
} from 'lucide-react';

export const AdminLoginPage = () => {
  const { user, isAdmin, adminLogin } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [securityPin, setSecurityPin] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (user && isAdmin) {
    return <Navigate to="/admin" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!isValidEmail(email)) {
      setError('Enter a valid administrator email address.');
      return;
    }
    if (!password) {
      setError('Administrator password is required.');
      return;
    }
    if (!/^\d{6}$/.test(securityPin)) {
      setError('Enter your 6-digit Admin Security PIN.');
      return;
    }

    setSubmitting(true);
    try {
      await adminLogin(email, password, securityPin);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err.message || 'Administrative authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="admin-panel font-poppins min-h-screen w-full bg-[#030610] text-slate-100 flex flex-col justify-center items-center px-4 py-6 relative overflow-hidden">
      {/* Perspective Cyber-Fintech Grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-35"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(56, 189, 248, 0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(56, 189, 248, 0.14) 1px, transparent 1px)',
          backgroundSize: '42px 42px',
          maskImage: 'radial-gradient(ellipse 72% 72% at 50% 50%, black 30%, transparent 88%)',
          WebkitMaskImage: 'radial-gradient(ellipse 72% 72% at 50% 50%, black 30%, transparent 88%)',
        }}
      />

      {/* Concentric Orbital Security Rings Centered Behind Card */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[620px] h-[620px] rounded-full border border-sky-400/15"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[820px] h-[820px] rounded-full border border-dashed border-emerald-400/15 animate-[spin_90s_linear_infinite]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[1040px] h-[1040px] rounded-full border border-indigo-400/10"
      />

      {/* Multi-Tone Aurora & Prism Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-36 -left-24 w-[520px] h-[520px] rounded-full bg-emerald-500/15 blur-[130px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-40 -right-24 w-[560px] h-[560px] rounded-full bg-finblue-600/25 blur-[140px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[480px] h-[480px] rounded-full bg-sky-500/10 blur-[110px]"
      />

      {/* Candlestick + Glowing Node Market Horizon */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1200 500"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.13]"
      >
        <defs>
          <linearGradient id="adminBgArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10B981" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M0 430 L90 395 L180 410 L270 345 L360 365 L450 285 L540 310 L630 230 L720 255 L810 180 L900 200 L990 130 L1080 150 L1200 70 L1200 500 L0 500 Z"
          fill="url(#adminBgArea)"
        />
        <path
          d="M0 430 L90 395 L180 410 L270 345 L360 365 L450 285 L540 310 L630 230 L720 255 L810 180 L900 200 L990 130 L1080 150 L1200 70"
          fill="none"
          stroke="#38BDF8"
          strokeWidth="2.2"
        />
        {[
          [270, 345],
          [450, 285],
          [630, 230],
          [810, 180],
          [990, 130],
          [1200, 70],
        ].map(([cx, cy], idx) => (
          <g key={idx}>
            <circle cx={cx} cy={cy} r="9" fill="#10B981" opacity="0.25" />
            <circle cx={cx} cy={cy} r="3.5" fill="#34D399" />
          </g>
        ))}
      </svg>

      {/* Subtle Corner Security Telemetry Pills (Desktop) */}
      <div aria-hidden="true" className="hidden lg:flex pointer-events-none absolute top-8 left-8 items-center gap-2 px-3 py-1.5 rounded-full bg-white/[0.03] border border-white/10 text-[10px] font-mono text-slate-400">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
        <span>TLS 1.3 • 256-BIT VAULT</span>
      </div>
      <div aria-hidden="true" className="hidden lg:flex pointer-events-none absolute bottom-8 right-8 items-center gap-2 px-3 py-1.5 rounded-full bg-white/[0.03] border border-white/10 text-[10px] font-mono text-slate-400">
        <span>NSE • BSE • MCX DESK</span>
      </div>

      <div className="relative z-10 w-full max-w-[440px] space-y-4">
        <div className="flex items-center justify-between text-xs">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-slate-400 hover:text-white font-medium transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Site
          </Link>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-finblue-600/20 border border-blue-400/30 text-blue-300 text-[10px] font-semibold uppercase tracking-wider backdrop-blur-sm">
            <Shield className="w-3 h-3 text-emerald-400" /> Admin &amp; Broker Portal
          </span>
        </div>

        <div className="rounded-2xl bg-[#091224]/85 backdrop-blur-xl border border-white/15 shadow-[0_30px_100px_rgba(0,0,0,0.9)] overflow-hidden">
          <div className="h-1 w-full bg-gradient-to-r from-emerald-400 via-sky-400 to-indigo-500" />

          <div className="p-6 sm:p-7 space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-finblue-600/20 border border-blue-400/30 flex items-center justify-center text-blue-400 shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-lg font-semibold text-white tracking-tight">
                  Admin Console
                </h1>
                <p className="text-xs text-slate-400">
                  Isolated staff sign-in · KYC, Demat &amp; Audit Control
                </p>
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-950/70 border border-rose-800 flex items-start gap-2 text-rose-300 text-xs font-medium">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Admin or Broker Email *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(sanitizeEmail(e.target.value))}
                    placeholder="admin@growsmart.internal or broker@growsmart.demo"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-[13px] text-white placeholder:text-slate-600 focus:border-amber-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Password *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter admin password"
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-[13px] text-white placeholder:text-slate-600 focus:border-amber-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-white border border-slate-200">
                <PinInput
                  value={securityPin}
                  onChange={setSecurityPin}
                  label="6-Digit Admin Security PIN *"
                  idPrefix="admin-pin"
                  length={6}
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-finblue-600 to-finblue-700 hover:from-finblue-500 hover:to-finblue-600 text-white font-semibold text-sm shadow-lg shadow-finblue-600/25 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {submitting ? 'Verifying Admin Session...' : 'Sign In to Admin Console'}
                {!submitting && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>

            <p className="text-[11px] text-slate-400 text-center pt-2 border-t border-slate-800">
              All administrative logins &amp; KYC reviews are audit-logged · 3-attempt lock active
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
