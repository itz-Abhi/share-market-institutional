import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { AuthShell } from '../../components/auth/AuthShell';
import { PinInput } from '../../components/auth/PinInput';
import { FinvexaLogo } from '../../components/common/FinvexaLogo';
import { BlockedAccountNotice } from '../../components/common/BlockedAccountNotice';
import { sanitizeEmail, isValidEmail } from '../../utils/validators';
import { Lock, Mail, ArrowRight, Eye, EyeOff, Sparkles, KeyRound } from 'lucide-react';

export const LoginPage = () => {
  const [identifier, setIdentifier] = useState('');
  const [authMode, setAuthMode] = useState('password'); // 'password' | 'pin'
  const [password, setPassword] = useState('');
  const [securityPin, setSecurityPin] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [blockedInfo, setBlockedInfo] = useState(null);

  const { user, loading: authLoading, login, logout } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const from = location.state?.from?.pathname || '/dashboard';

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanId = String(identifier || '').trim();
    if (cleanId.length < 3) {
      addToast('Please enter a valid Email Address or Client ID.', 'warning');
      return;
    }
    if (authMode === 'password' && !password) {
      addToast('Please enter your password.', 'warning');
      return;
    }
    if (authMode === 'pin' && !/^\d{6}$/.test(securityPin)) {
      addToast('Please enter your 6-digit Security PIN.', 'warning');
      return;
    }

    try {
      setSubmitting(true);
      setBlockedInfo(null);
      const user = await login(
        cleanId,
        authMode === 'password' ? password : '',
        authMode === 'pin' ? securityPin : ''
      );
      addToast(`Welcome back, ${user.full_name}!`, 'success');
      const isPanelUser = user.roles?.includes('ADMIN') || user.roles?.includes('BROKER');
      navigate(from === '/admin' && !isPanelUser ? '/dashboard' : from);
    } catch (err) {
      if (err.data?.account_blocked) {
        setBlockedInfo(err.data);
        addToast('Your account is blocked. Please contact Admin.', 'error');
      } else {
        addToast(err.message || 'Invalid credentials. Please check and try again.', 'error');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (blockedInfo) {
    return (
      <AuthShell maxWidth="max-w-[460px]">
        <BlockedAccountNotice
          blockedInfo={blockedInfo}
          onReset={() => setBlockedInfo(null)}
          resetLabel="Sign in with another account"
        />
      </AuthShell>
    );
  }

  if (!authLoading && user) {
    return (
      <AuthShell maxWidth="max-w-[440px]">
        <div className="space-y-4 w-full text-center">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-finblue-600 flex items-center justify-center mx-auto font-extrabold text-lg">
            {user.full_name?.charAt(0).toUpperCase() || 'U'}
          </div>
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-emerald-600">
              Active Session
            </span>
            <h2 className="text-xl font-extrabold text-navy-950">
              Already signed in as {user.full_name}
            </h2>
            <p className="text-xs text-slate-500">{user.email}</p>
          </div>
          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              onClick={() => navigate((user.roles?.includes('ADMIN') || user.roles?.includes('BROKER')) ? '/admin' : '/dashboard')}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-navy-950 via-navy-900 to-finblue-700 text-white font-bold text-sm shadow-md hover:opacity-95 transition-all flex items-center justify-center gap-2"
            >
              Go to Dashboard <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={async () => {
                await logout();
                addToast('Signed out. You can sign in with another account.', 'info');
              }}
              className="w-full py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs transition-all"
            >
              Sign Out &amp; Switch Account
            </button>
          </div>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell maxWidth="max-w-[440px]">
      <div className="space-y-3 sm:space-y-4 w-full">
        
        {/* Mobile-Only Clean Brand Logo */}
        <div className="sm:hidden flex justify-center pb-1">
          <FinvexaLogo size="md" showTagline={false} linkTo="/" />
        </div>

        {/* Desktop Header */}
        <div className="hidden sm:block space-y-1 text-center">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-finblue-600">
            <Sparkles className="w-3 h-3" />
            Account Authentication
          </span>
          <h2 className="text-2xl font-extrabold text-navy-950 tracking-tight">
            Sign in to GrowSmart
          </h2>
          <p className="text-xs text-slate-500">
            Enter your investor credentials to access your dashboard.
          </p>
        </div>

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-3.5">
          {/* Mode Toggle: Password OR Security PIN */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200/80">
            <button
              type="button"
              onClick={() => setAuthMode('password')}
              className={`py-1.5 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                authMode === 'password'
                  ? 'bg-white text-navy-950 shadow-xs'
                  : 'text-slate-500 hover:text-navy-950'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Password</span>
            </button>
            <button
              type="button"
              onClick={() => setAuthMode('pin')}
              className={`py-1.5 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                authMode === 'pin'
                  ? 'bg-white text-navy-950 shadow-xs'
                  : 'text-slate-500 hover:text-navy-950'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Quick PIN</span>
            </button>
          </div>

          <div className="space-y-1">
            <label htmlFor="login_email" className="block text-[11px] sm:text-xs font-bold text-slate-700 tracking-wide">
              Email Address or Client ID
            </label>
            <div className="relative group">
              <Mail className="w-4 h-4 text-slate-400 group-focus-within:text-finblue-600 transition-colors absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="login_email"
                type="text"
                maxLength={191}
                required
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value.includes('@') ? sanitizeEmail(e.target.value) : e.target.value.trim())}
                placeholder="name@example.com or FX-1001"
                className="w-full pl-10 pr-4 py-2 sm:py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-finblue-500 focus:ring-4 focus:ring-finblue-500/10 focus:outline-none transition-all"
              />
            </div>
          </div>

          {authMode === 'password' ? (
            <div className="space-y-1">
              <div className="flex justify-between items-center">
                <label htmlFor="login_password" className="text-[11px] sm:text-xs font-bold text-slate-700 tracking-wide">
                  Password
                </label>
                <Link to="/forgot-password" className="text-[11px] text-finblue-600 hover:text-finblue-700 font-semibold hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative group">
                <Lock className="w-4 h-4 text-slate-400 group-focus-within:text-finblue-600 transition-colors absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login_password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-10 pr-10 py-2 sm:py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-finblue-500 focus:ring-4 focus:ring-finblue-500/10 focus:outline-none transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 rounded-lg transition-colors"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          ) : (
            <PinInput
              value={securityPin}
              onChange={setSecurityPin}
              label="6-Digit Security PIN *"
              idPrefix="login-pin"
              length={6}
            />
          )}

          <p className="hidden sm:flex text-[11px] font-medium text-slate-500 items-center justify-between px-0.5">
            <span>Protected by 3-attempt security lockout policy</span>
            <span className="font-mono text-slate-400">
              {authMode === 'password' ? 'Password Mode' : 'PIN Mode'}
            </span>
          </p>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-navy-950 via-navy-900 to-finblue-700 hover:from-finblue-600 hover:to-finblue-700 text-white font-bold text-sm shadow-lg shadow-finblue-600/20 hover:shadow-xl transition-all flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.99]"
          >
            {submitting ? 'Authenticating...' : 'Sign In to Account'}
            {!submitting && <ArrowRight className="w-4 h-4" />}
          </button>
        </form>

        {/* Footer Switch */}
        <div className="text-center pt-2.5 sm:pt-3 border-t border-slate-100 text-[11px] sm:text-xs text-slate-500">
          <span>Don&apos;t have a GrowSmart account yet? </span>
          <Link to="/register" className="block sm:inline mt-1 sm:mt-0 font-bold text-finblue-600 hover:text-finblue-700 hover:underline">
            Create Free Account →
          </Link>
        </div>

      </div>
    </AuthShell>
  );
};
