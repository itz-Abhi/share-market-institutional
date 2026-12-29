import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { AuthShell } from '../../components/auth/AuthShell';
import { sanitizeEmail, isValidEmail } from '../../utils/validators';
import { Mail, CheckCircle2, ArrowLeft, Lock, ArrowRight, Eye, EyeOff, KeyRound } from 'lucide-react';

export const ForgotPasswordPage = () => {
  const [email, setEmail] = useState('');
  const [step, setStep] = useState('REQUEST'); // REQUEST | VERIFY | DONE
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const { addToast } = useToast();
  const navigate = useNavigate();

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    if (!isValidEmail(email)) {
      addToast('Please enter a valid registered email address.', 'warning');
      return;
    }
    try {
      setSubmitting(true);
      const res = await api.post('/auth/forgot-password', { email });
      setStep('VERIFY');
      addToast(res?.message || 'Reset OTP sent to your email if registered.', 'info');
    } catch (err) {
      addToast(err.message || 'Unable to send reset OTP.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(otp.trim())) {
      addToast('Please enter the 6-digit OTP sent to your email.', 'warning');
      return;
    }
    if (
      newPassword.length < 8 ||
      !/[A-Z]/.test(newPassword) ||
      !/[a-z]/.test(newPassword) ||
      !/[0-9]/.test(newPassword) ||
      !/[^A-Za-z0-9]/.test(newPassword)
    ) {
      addToast('Password must be 8+ chars with uppercase, lowercase, number, and special char.', 'warning');
      return;
    }
    if (newPassword !== confirmPassword) {
      addToast('New Password and Confirm Password do not match.', 'warning');
      return;
    }

    try {
      setSubmitting(true);
      const res = await api.post('/auth/reset-password', {
        email,
        otp: otp.trim(),
        new_password: newPassword
      });
      if (res?.success) {
        setStep('DONE');
        addToast(res.message || 'Password updated successfully.', 'success');
      }
    } catch (err) {
      addToast(err.message || 'Invalid or expired OTP.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell maxWidth="max-w-[440px]">
      <div className="space-y-4 w-full">
        <div className="space-y-1 text-center">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-finblue-600">
            <Lock className="w-3 h-3" />
            Security Verification
          </span>
          <h2 className="text-2xl font-extrabold text-navy-950 tracking-tight">
            Reset your password
          </h2>
          <p className="text-xs text-slate-500">
            {step === 'REQUEST'
              ? 'Enter your registered email address to receive a 6-digit reset OTP.'
              : step === 'VERIFY'
              ? `Enter the 6-digit OTP sent to ${email} and set a new password.`
              : 'Your password has been updated successfully.'}
          </p>
        </div>

        {step === 'DONE' ? (
          <div className="p-6 rounded-2xl bg-emerald-50/70 border border-emerald-200 text-center space-y-4">
            <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-xs">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h4 className="font-bold text-navy-950 text-base">Password Updated</h4>
            <p className="text-xs text-slate-600 leading-relaxed">
              Your password for <strong>{email}</strong> has been updated. You can now sign in with your new password.
            </p>
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-navy-950 hover:bg-finblue-600 text-white text-xs font-bold transition-colors shadow-sm"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Return to Sign In
            </button>
          </div>
        ) : step === 'VERIFY' ? (
          <form onSubmit={handleResetSubmit} className="space-y-3.5">
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">6-Digit Email OTP *</label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  maxLength={6}
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="123456"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 text-sm font-semibold tracking-widest text-slate-900 focus:bg-white focus:border-finblue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">New Password *</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 8 chars (Upper, Lower, Num, Special)"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 text-sm text-slate-900 focus:bg-white focus:border-finblue-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">Confirm New Password *</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 text-sm text-slate-900 focus:bg-white focus:border-finblue-500 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-navy-950 via-navy-900 to-finblue-700 hover:from-finblue-600 hover:to-finblue-700 text-white font-bold text-sm shadow-lg transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {submitting ? 'Updating Password...' : 'Verify OTP & Reset Password'}
              {!submitting && <ArrowRight className="w-4 h-4" />}
            </button>

            <div className="flex items-center justify-between pt-2 text-xs">
              <button
                type="button"
                onClick={handleRequestOtp}
                disabled={submitting}
                className="font-semibold text-finblue-600 hover:underline"
              >
                Resend OTP
              </button>
              <button
                type="button"
                onClick={() => setStep('REQUEST')}
                className="font-semibold text-slate-500 hover:text-navy-950"
              >
                Change Email
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleRequestOtp} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="recovery_email" className="block text-xs font-bold text-slate-700 tracking-wide">
                Registered Email Address
              </label>
              <div className="relative group">
                <Mail className="w-4 h-4 text-slate-400 group-focus-within:text-finblue-600 transition-colors absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="recovery_email"
                  type="email"
                  maxLength={191}
                  required
                  value={email}
                  onChange={(e) => setEmail(sanitizeEmail(e.target.value))}
                  placeholder="name@example.com"
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 bg-slate-50/70 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-finblue-500 focus:ring-4 focus:ring-finblue-500/10 focus:outline-none transition-all"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-navy-950 via-navy-900 to-finblue-700 hover:from-finblue-600 hover:to-finblue-700 text-white font-bold text-sm shadow-lg shadow-finblue-600/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {submitting ? 'Sending Reset OTP...' : 'Send Reset OTP'}
              {!submitting && <ArrowRight className="w-4 h-4" />}
            </button>

            <div className="text-center pt-3 border-t border-slate-100">
              <Link to="/login" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-navy-950 transition-colors">
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
              </Link>
            </div>
          </form>
        )}
      </div>
    </AuthShell>
  );
};
