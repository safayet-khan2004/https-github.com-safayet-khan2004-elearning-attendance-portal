import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, ShieldCheck, User } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useApp } from '../context/AppContext';
import { ThemeToggle } from '../components/ThemeToggle';

const LOGO_URL = 'https://e-laeltd.com/_next/image?url=%2Fimages%2Felogo.png&w=256&q=75';

export function LoginPage() {
  const { loginSuccess, showToast } = useApp();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Email OTP state
  const [otpStep, setOtpStep] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpHint, setOtpHint] = useState('');
  const [devOtp, setDevOtp] = useState('');

  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotIdent, setForgotIdent] = useState('');
  const [resetMsg, setResetMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const data = await apiFetch<any>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          identifier,
          password,
          remember_me: rememberMe,
          otp_code: otpStep ? otpCode : null,
        }),
      });

      if (data.otp_required) {
        setOtpStep(true);
        setOtpHint(data.message || 'আপনার ইমেইলে OTP পাঠানো হয়েছে');
        setDevOtp(data.dev_otp || '');
        showToast('ইমেইল ভেরিফিকেশন OTP পাঠানো হয়েছে', 'info');
        return;
      }

      loginSuccess(data.access_token, data.user);
      showToast('সফলভাবে লগইন হয়েছে!');
      if (data.user.role === 'student') {
        navigate('/student/dashboard');
      } else {
        navigate('/admin/dashboard');
      }
    } catch (err: any) {
      showToast(err.message || 'লগইন ব্যর্থ হয়েছে', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ message: string; reset_token?: string }>('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ identifier: forgotIdent }),
      });
      setResetMsg(
        res.reset_token
          ? `${res.message} (রিসেট টোকেন: ${res.reset_token})`
          : res.message
      );
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-center items-center p-4">
      <div className="absolute top-4 right-4 flex items-center gap-3">
        <Link to="/" className="text-sm text-green-700 dark:text-green-400 hover:underline">
          হোম পেজ
        </Link>
        <ThemeToggle />
      </div>

      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-6 sm:p-8">
        <div className="flex flex-col items-center text-center mb-6">
          <img
            src={LOGO_URL}
            alt="E-learnig & Earning Ltd."
            className="h-14 w-auto object-contain rounded-xl bg-white p-1.5 border border-slate-200 dark:border-slate-700 mb-3"
          />
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {otpStep ? 'Email OTP যাচাইকরণ' : 'অ্যাকাউন্ট লগইন'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {otpStep
              ? otpHint
              : 'ইমেইল, ফোন নম্বর অথবা স্টুডেন্ট আইডি দিয়ে লগইন করুন'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {!otpStep ? (
            <>
              <div>
                <label className="block text-sm font-medium mb-1.5 text-slate-700 dark:text-slate-300">
                  ইমেইল / ফোন / স্টুডেন্ট আইডি
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="আপনার ইমেইল বা আইডি দিন"
                    className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1.5 text-slate-700 dark:text-slate-300">
                  পাসওয়ার্ড
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-9 pr-10 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-sm">
                <label className="flex items-center gap-2 cursor-pointer text-slate-600 dark:text-slate-400">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded text-green-600 focus:ring-green-500"
                  />
                  মনে রাখুন
                </label>
                <button
                  type="button"
                  onClick={() => setForgotOpen(true)}
                  className="text-green-700 dark:text-green-400 hover:underline cursor-pointer"
                >
                  পাসওয়ার্ড ভুলে গেছেন?
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-3">
              {devOtp && (
                <div className="p-3 rounded-lg bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 text-xs text-green-800 dark:text-green-300">
                  SMTP কনফিগার না থাকায় লোকাল ভেরিফিকেশন কোড: <strong className="text-sm font-mono">{devOtp}</strong>
                </div>
              )}
              <div>
                <label className="block text-sm font-medium mb-1.5 text-slate-700 dark:text-slate-300">
                  ৬ ডিজিটের Email OTP কোড
                </label>
                <div className="relative">
                  <ShieldCheck className="w-4 h-4 text-green-600 absolute left-3 top-3" />
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="6-digit OTP"
                    className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm tracking-widest font-mono focus:outline-none focus:ring-2 focus:ring-green-500"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setOtpStep(false);
                  setOtpCode('');
                  setDevOtp('');
                }}
                className="text-xs text-slate-500 hover:underline cursor-pointer"
              >
                ← ফিরে যান
              </button>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-green-600 hover:bg-green-700 text-white font-medium transition-colors disabled:opacity-60 cursor-pointer"
          >
            {submitting
              ? 'যাচাই করা হচ্ছে...'
              : otpStep
              ? 'OTP যাচাই ও লগইন করুন'
              : 'লগইন করুন'}
          </button>
        </form>
      </div>

      {/* Forgot Password Modal */}
      {forgotOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-sm w-full p-6">
            <h2 className="text-lg font-bold mb-2">পাসওয়ার্ড পুনরুদ্ধার</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
              আপনার ইমেইল বা ফোন নম্বর দিন:
            </p>
            <form onSubmit={handleForgot} className="space-y-3">
              <input
                type="text"
                required
                value={forgotIdent}
                onChange={(e) => setForgotIdent(e.target.value)}
                placeholder="ইমেইল বা ফোন"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
              {resetMsg && (
                <div className="p-2.5 rounded-lg bg-green-50 dark:bg-green-950/40 text-green-700 dark:text-green-300 text-xs">
                  {resetMsg}
                </div>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setForgotOpen(false);
                    setResetMsg('');
                  }}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-sm cursor-pointer"
                >
                  বন্ধ করুন
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-green-600 text-white text-sm cursor-pointer"
                >
                  পাঠান
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
