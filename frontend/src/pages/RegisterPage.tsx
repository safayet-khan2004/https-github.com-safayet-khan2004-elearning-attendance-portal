import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useApp } from '../context/AppContext';
import { ThemeToggle } from '../components/ThemeToggle';

const LOGO_URL = 'https://e-laeltd.com/_next/image?url=%2Fimages%2Felogo.png&w=256&q=75';
const BD_PHONE_REGEX = /^01[3-9]\d{8}$/;

interface LinkInfo {
  slug: string;
  course_id?: number;
  batch_id: number;
  batch_name: string;
  batch_number: string;
  course_name: string;
  lab_name?: string;
}

export function RegisterPage() {
  const { slug } = useParams<{ slug: string }>();
  const { showToast } = useApp();
  const [linkInfo, setLinkInfo] = useState<LinkInfo | null>(null);
  const [courses, setCourses] = useState<{ id: number; name: string }[]>([]);
  const [batches, setBatches] = useState<{ id: number; name: string; course_id: number }[]>([]);
  const [linkError, setLinkError] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [successCode, setSuccessCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [form, setForm] = useState({
    course_id: '',
    batch_id: '',
    full_name: '',
    phone: '',
    email: '',
    otp_code: '',
    gender: 'Male',
    date_of_birth: '',
    present_address: '',
    emergency_contact: '',
    password: '',
    confirm_password: '',
  });
  const [sendingOtp, setSendingOtp] = useState(false);
  const [otpSentMsg, setOtpSentMsg] = useState('');
  const [devOtp, setDevOtp] = useState('');

  useEffect(() => {
    setLoading(true);
    setLinkError('');
    Promise.all([
      apiFetch<LinkInfo>(`/api/auth/registration-link/${slug}`),
      apiFetch<{ courses: any[]; batches: any[] }>('/api/auth/public-academics'),
    ])
      .then(([data, acad]) => {
        setLinkInfo(data);
        setCourses(acad.courses);
        setBatches(acad.batches);
        setForm((prev) => ({
          ...prev,
          course_id: data.course_id ? String(data.course_id) : (acad.courses[0]?.id ? String(acad.courses[0].id) : ''),
          batch_id: data.batch_id ? String(data.batch_id) : (acad.batches[0]?.id ? String(acad.batches[0].id) : ''),
        }));
      })
      .catch((err) => setLinkError(err.message || 'রেজিস্ট্রেশন লিংক পাওয়া যায়নি'))
      .finally(() => setLoading(false));
  }, [slug]);

  const phoneInvalid = form.phone.length > 0 && !BD_PHONE_REGEX.test(form.phone);
  const emergencyInvalid =
    form.emergency_contact.length > 0 && !BD_PHONE_REGEX.test(form.emergency_contact);
  const passwordMismatch =
    form.confirm_password.length > 0 && form.password !== form.confirm_password;
  const passwordMatched =
    form.confirm_password.length > 0 && form.password === form.confirm_password;

  const handleSendOtp = async () => {
    if (!form.email || !form.email.includes('@')) {
      showToast('আগে সঠিক ইমেইল ঠিকানা লিখুন', 'error');
      return;
    }
    setSendingOtp(true);
    try {
      const res = await apiFetch<{ message: string; dev_otp?: string }>('/api/auth/send-otp', {
        method: 'POST',
        body: JSON.stringify({ email: form.email, purpose: 'register' }),
      });
      setOtpSentMsg(res.message);
      setDevOtp(res.dev_otp || '');
      showToast(res.message);
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setSendingOtp(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!BD_PHONE_REGEX.test(form.phone)) {
      showToast('সঠিক ১১ ডিজিটের বাংলাদেশি ফোন নম্বর দিন (013-019 দিয়ে শুরু)', 'error');
      return;
    }
    if (form.emergency_contact && !BD_PHONE_REGEX.test(form.emergency_contact)) {
      showToast('সঠিক ১১ ডিজিটের বাংলাদেশি জরুরি যোগাযোগ নম্বর দিন (013-019 দিয়ে শুরু)', 'error');
      return;
    }
    if (form.password !== form.confirm_password) {
      showToast('পাসওয়ার্ড এবং কনফার্ম পাসওয়ার্ড মেলেনি', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch<{ student_code: string; message: string }>(
        `/api/auth/register/${slug}`,
        {
          method: 'POST',
          body: JSON.stringify({
            ...form,
            course_id: form.course_id ? Number(form.course_id) : null,
            batch_id: form.batch_id ? Number(form.batch_id) : null,
          }),
        }
      );
      setSuccessCode(res.student_code);
      showToast('নিবন্ধন সফলভাবে জমা হয়েছে!');
    } catch (err: any) {
      showToast(err.message || 'নিবন্ধন ব্যর্থ হয়েছে', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-8 px-4">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <Link to="/" className="flex items-center gap-2 text-green-700 dark:text-green-400 font-bold">
            <img
              src={LOGO_URL}
              alt="E-learnig & Earning Ltd."
              className="h-8 w-auto object-contain rounded bg-white p-0.5 border border-slate-200 dark:border-slate-700"
            />
            <span>E-learnig &amp; Earning Ltd.</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link to="/login" className="text-sm text-slate-600 dark:text-slate-300 hover:underline">
              লগইন করুন
            </Link>
            <ThemeToggle />
          </div>
        </div>

        {loading ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center">
            লোড হচ্ছে...
          </div>
        ) : linkError ? (
          <div className="bg-white dark:bg-slate-900 border border-red-200 dark:border-red-900 rounded-2xl p-8 text-center">
            <AlertCircle className="w-10 h-10 text-red-500 mx-auto mb-3" />
            <h2 className="text-xl font-bold text-red-600 mb-2">লিংকটি কার্যকর নয়</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">{linkError}</p>
            <Link to="/" className="px-4 py-2 rounded-lg bg-green-600 text-white text-sm">
              হোম পেজে ফিরে যান
            </Link>
          </div>
        ) : successCode ? (
          <div className="bg-white dark:bg-slate-900 border border-green-200 dark:border-green-800 rounded-2xl p-8 text-center">
            <CheckCircle2 className="w-14 h-14 text-green-600 mx-auto mb-4" />
            <h2 className="text-2xl font-bold mb-2">নিবন্ধন সফল হয়েছে!</h2>
            <p className="text-slate-600 dark:text-slate-300 mb-4">
              আপনার স্টুডেন্ট আইডি: <strong className="text-green-700 dark:text-green-400">{successCode}</strong>
            </p>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
              আপনার আবেদনটি বর্তমানে <strong>অ্যাডমিন অনুমোদনের (Pending Approval)</strong> জন্য অপেক্ষমাণ রয়েছে। অনুমোদন পাওয়ার পর আপনি লগইন করতে পারবেন।
            </p>
            <Link to="/login" className="px-5 py-2.5 rounded-lg bg-green-600 text-white text-sm font-medium">
              লগইন পেজে যান
            </Link>
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm">
            <div className="mb-6 pb-4 border-b border-slate-200 dark:border-slate-800">
              <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300 mb-2">
                ব্যাচ-ভিত্তিক অনলাইন নিবন্ধন
              </span>
              <h1 className="text-2xl font-bold">শিক্ষার্থী নিবন্ধন ফর্ম</h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                কোর্স: <strong>{linkInfo?.course_name}</strong> | ব্যাচ: <strong>{linkInfo?.batch_name}</strong>
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">কোর্সের নাম *</label>
                  <select
                    required
                    value={form.course_id}
                    onChange={(e) => {
                      const cid = e.target.value;
                      const matching = batches.filter((b) => String(b.course_id) === cid);
                      setForm({
                        ...form,
                        course_id: cid,
                        batch_id: matching[0] ? String(matching[0].id) : form.batch_id,
                      });
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                  >
                    <option value="">কোর্স নির্বাচন করুন</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">ব্যাচ নির্বাচন *</label>
                  <select
                    required
                    value={form.batch_id}
                    onChange={(e) => setForm({ ...form, batch_id: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                  >
                    <option value="">ব্যাচ নির্বাচন করুন</option>
                    {batches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">পূর্ণ নাম *</label>
                  <input
                    type="text"
                    required
                    value={form.full_name}
                    onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                    placeholder="আপনার পূর্ণ নাম"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">ফোন নম্বর *</label>
                  <input
                    type="tel"
                    required
                    maxLength={11}
                    value={form.phone}
                    onChange={(e) =>
                      setForm({ ...form, phone: e.target.value.replace(/\D/g, '').slice(0, 11) })
                    }
                    placeholder="017XXXXXXXX (১১ ডিজিট)"
                    className={`w-full px-3 py-2 rounded-lg border bg-white dark:bg-slate-800 text-sm ${
                      phoneInvalid
                        ? 'border-red-500 focus:ring-red-500'
                        : 'border-slate-300 dark:border-slate-700'
                    }`}
                  />
                  {phoneInvalid && (
                    <p className="text-xs text-red-600 mt-1">
                      সঠিক বাংলাদেশি ১১ ডিজিটের নম্বর দিন (013, 014, 015, 016, 017, 018, 019)
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">ইমেইল *</label>
                  <div className="flex gap-2">
                    <input
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="example@email.com"
                      className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                    />
                    <button
                      type="button"
                      onClick={handleSendOtp}
                      disabled={sendingOtp}
                      className="px-3 py-2 rounded-lg bg-green-600 hover:bg-green-700 text-white text-xs font-medium shrink-0 cursor-pointer disabled:opacity-60"
                    >
                      {sendingOtp ? 'পাঠানো হচ্ছে...' : 'OTP পাঠান'}
                    </button>
                  </div>
                  {otpSentMsg && <p className="text-xs text-green-600 mt-1">{otpSentMsg}</p>}
                  {devOtp && (
                    <p className="text-xs text-amber-600 mt-0.5">
                      লোকাল ভেরিফিকেশন OTP: <strong className="font-mono">{devOtp}</strong>
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Email OTP কোড *</label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={form.otp_code}
                    onChange={(e) =>
                      setForm({ ...form, otp_code: e.target.value.replace(/\D/g, '').slice(0, 6) })
                    }
                    placeholder="৬ ডিজিটের OTP কোড"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono tracking-widest"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">লিঙ্গ</label>
                  <select
                    value={form.gender}
                    onChange={(e) => setForm({ ...form, gender: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                  >
                    <option value="Male">পুরুষ (Male)</option>
                    <option value="Female">নারী (Female)</option>
                    <option value="Other">অন্যান্য</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">জন্ম তারিখ</label>
                  <input
                    type="date"
                    value={form.date_of_birth}
                    onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">বর্তমান ঠিকানা</label>
                  <input
                    type="text"
                    value={form.present_address}
                    onChange={(e) => setForm({ ...form, present_address: e.target.value })}
                    placeholder="বাসা, রাস্তা, এলাকা, জেলা"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">জরুরি যোগাযোগ নম্বর</label>
                  <input
                    type="tel"
                    maxLength={11}
                    value={form.emergency_contact}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        emergency_contact: e.target.value.replace(/\D/g, '').slice(0, 11),
                      })
                    }
                    placeholder="017XXXXXXXX (১১ ডিজিট)"
                    className={`w-full px-3 py-2 rounded-lg border bg-white dark:bg-slate-800 text-sm ${
                      emergencyInvalid
                        ? 'border-red-500 focus:ring-red-500'
                        : 'border-slate-300 dark:border-slate-700'
                    }`}
                  />
                  {emergencyInvalid && (
                    <p className="text-xs text-red-600 mt-1">
                      সঠিক বাংলাদেশি ১১ ডিজিটের নম্বর দিন (013, 014, 015, 016, 017, 018, 019)
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">পাসওয়ার্ড *</label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      placeholder="কমপক্ষে ৬ অক্ষর"
                      className="w-full pl-3 pr-10 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      title={showPassword ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
                      className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">পাসওয়ার্ড নিশ্চিত করুন *</label>
                  <div className="relative">
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={form.confirm_password}
                      onChange={(e) => setForm({ ...form, confirm_password: e.target.value })}
                      placeholder="পুনরায় পাসওয়ার্ড দিন"
                      className={`w-full pl-3 pr-10 py-2 rounded-lg border bg-white dark:bg-slate-800 text-sm ${
                        passwordMismatch
                          ? 'border-red-500 focus:ring-red-500'
                          : passwordMatched
                          ? 'border-green-500 focus:ring-green-500'
                          : 'border-slate-300 dark:border-slate-700'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((v) => !v)}
                      title={showConfirmPassword ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
                      className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {passwordMismatch && (
                    <p className="text-xs text-red-600 mt-1">
                      পাসওয়ার্ড এবং কনফার্ম পাসওয়ার্ড মেলেনি!
                    </p>
                  )}
                  {passwordMatched && (
                    <p className="text-xs text-green-600 mt-1">
                      পাসওয়ার্ড মিলেছে ✓
                    </p>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-lg bg-green-600 hover:bg-green-700 text-white font-medium transition-colors cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'জমা দেওয়া হচ্ছে...' : 'নিবন্ধন সম্পন্ন করুন'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
