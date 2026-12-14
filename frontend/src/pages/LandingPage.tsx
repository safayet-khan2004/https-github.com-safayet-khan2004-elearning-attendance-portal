import { Link } from 'react-router-dom';
import { CalendarCheck, CheckCircle2, Clock, ShieldCheck, Users } from 'lucide-react';
import { ThemeToggle } from '../components/ThemeToggle';

const LOGO_URL = 'https://e-laeltd.com/_next/image?url=%2Fimages%2Felogo.png&w=256&q=75';

export function LandingPage() {
  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Header */}
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src={LOGO_URL}
              alt="E-learnig & Earning Ltd."
              className="h-10 w-auto object-contain rounded-lg bg-white p-1 border border-slate-200 dark:border-slate-700"
            />
            <div>
              <h1 className="text-lg font-bold text-slate-900 dark:text-white leading-tight">
                E-learnig &amp; Earning Ltd.
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                শিক্ষার্থী ও উপস্থিতি ব্যবস্থাপনা সিস্টেম
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Link
              to="/login"
              className="px-4 py-2 rounded-lg text-sm font-medium border border-green-600 text-green-700 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-950/40 transition-colors"
            >
              লগইন করুন
            </Link>
            <Link
              to="/register/batch-01"
              className="hidden sm:inline-flex px-4 py-2 rounded-lg text-sm font-medium bg-green-600 text-white hover:bg-green-700 transition-colors"
            >
              ব্যাচ নিবন্ধন
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="flex-1">
        <section className="py-16 sm:py-24 px-4 sm:px-6 bg-slate-50/70 dark:bg-slate-900/40 border-b border-slate-200 dark:border-slate-800">
          <div className="max-w-5xl mx-auto text-center">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300 mb-5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              সেন্ট্রালাইজড ডিজিটাল ম্যানেজমেন্ট সিস্টেম
            </span>
            <h2 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-white mb-5">
              স্মার্ট শিক্ষার্থী নিবন্ধন ও{' '}
              <span className="text-green-600 dark:text-green-400">দৈনিক উপস্থিতি</span> ব্যবস্থাপনা
            </h2>
            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-2xl mx-auto mb-8">
              প্রতিদিন সকাল সেশনের দৈনিক উপস্থিতি, ব্যাচ-ভিত্তিক নিবন্ধন লিংক, দেরিতে উপস্থিতির সময় ও অডিট লগ, ইন্টারঅ্যাক্টিভ ক্যালেন্ডার এবং তাৎক্ষণিক রিপোর্ট — সবকিছু এক প্ল্যাটফর্মে।
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/login"
                className="px-6 py-3 rounded-lg bg-green-600 text-white font-medium hover:bg-green-700 transition-colors shadow-sm"
              >
                Log in
              </Link>
              <Link
                to="/register/batch-01"
                className="px-6 py-3 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-medium hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              >
                Registration
              </Link>
            </div>
          </div>
        </section>

        {/* Features Grid */}
        <section className="py-14 px-4 sm:px-6 max-w-6xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="w-10 h-10 rounded-lg bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-400 flex items-center justify-center mb-4">
                <Clock className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-semibold mb-2">দৈনিক সকাল সেশন</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                প্রতিদিন একবার সকাল সেশনে শিক্ষার্থীদের উপস্থিতি, অনুপস্থিতি ও দেরির সময় সংরক্ষণ ও পরিচালনা করা হয়।
              </p>
            </div>

            <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="w-10 h-10 rounded-lg bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-400 flex items-center justify-center mb-4">
                <CalendarCheck className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-semibold mb-2">ইন্টারঅ্যাক্টিভ ক্যালেন্ডার</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                শিক্ষার্থীরা ড্যাশবোর্ডে রঙিন ক্যালেন্ডারের মাধ্যমে দৈনিক উপস্থিতি, অনুপস্থিতি ও দেরির সময় দেখতে পারবে।
              </p>
            </div>

            <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="w-10 h-10 rounded-lg bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-400 flex items-center justify-center mb-4">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-semibold mb-2">অডিট লগ ও এক্সপোর্ট</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                উপস্থিতির যেকোনো পরিবর্তনের অডিট লগ সংরক্ষিত থাকে এবং CSV, Excel, PDF ও Google Sheets-এ সিঙ্ক করা যায়।
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 py-6 px-4 text-center text-sm text-slate-500 dark:text-slate-400">
        <div className="flex items-center justify-center gap-2">
          <Users className="w-4 h-4 text-green-600" />
          <span>© ২০২৬ E-learnig &amp; Earning Ltd. — শিক্ষার্থী ও উপস্থিতি ব্যবস্থাপনা সিস্টেম</span>
        </div>
      </footer>
    </div>
  );
}
