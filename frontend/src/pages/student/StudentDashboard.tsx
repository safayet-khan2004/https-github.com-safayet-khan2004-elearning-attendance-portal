import { useEffect, useState } from 'react';
import { Calendar as CalIcon, CheckCircle2, ChevronLeft, ChevronRight, Clock, XCircle } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useApp } from '../../context/AppContext';

const MONTHS_BN = [
  'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
  'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর',
];

export function StudentDashboard() {
  const { showToast } = useApp();
  const [data, setData] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth()); // 0-indexed
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([apiFetch('/api/attendance/student/me'), apiFetch('/api/students/me/profile')])
      .then(([att, prof]) => {
        setData(att);
        setProfile(prof);
      })
      .catch((e) => showToast(e.message, 'error'))
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return <div className="py-12 text-center text-slate-500">ড্যাশবোর্ড লোড হচ্ছে...</div>;
  }

  const { summary, calendar, history } = data;

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstWeekday = new Date(year, month, 1).getDay(); // 0=Sun

  const prevMonth = () => {
    if (month === 0) {
      setMonth(11);
      setYear((y) => y - 1);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (month === 11) {
      setMonth(0);
      setYear((y) => y + 1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const statusBadge = (st?: string) => {
    if (!st) return <span className="text-slate-400">ক্লাস হয়নি</span>;
    if (st === 'P') return <span className="px-2 py-0.5 rounded bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300 text-xs font-semibold">উপস্থিত (P)</span>;
    if (st === 'L') return <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300 text-xs font-semibold">দেরি (L)</span>;
    if (st === 'A') return <span className="px-2 py-0.5 rounded bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300 text-xs font-semibold">অনুপস্থিত (A)</span>;
    return <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-700 text-xs font-semibold">{st}</span>;
  };

  const getDayStyle = (dayRec: any) => {
    if (!dayRec) return 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800';
    const statuses = [dayRec.morning?.status, dayRec.afternoon?.status].filter(Boolean);
    if (statuses.includes('A')) return 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900';
    if (statuses.includes('L')) return 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900';
    if (statuses.includes('P')) return 'bg-green-50 dark:bg-green-950/30 border-green-200 dark:border-green-900';
    return 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800';
  };

  const selectedRec = selectedDay ? calendar[selectedDay] : null;

  return (
    <div className="space-y-6">
      {/* Header Info */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{profile?.full_name}</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            আইডি: <strong className="text-green-700 dark:text-green-400">{profile?.student_code}</strong> • কোর্স: {profile?.course_name || '—'} • ব্যাচ: {profile?.batch_name || '—'} • ল্যাব: {profile?.lab_name || '—'}
          </p>
        </div>
        <div className="text-right">
          <div className="text-xs text-slate-500">সামগ্রিক উপস্থিতির হার</div>
          <div className="text-3xl font-bold text-green-600 dark:text-green-400">{summary.percentage}%</div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500">মোট ক্লাস সেশন</div>
          <div className="text-2xl font-bold mt-1">{summary.total_classes}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-green-600 flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> উপস্থিত (Present)</div>
          <div className="text-2xl font-bold text-green-600 mt-1">{summary.present}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-amber-600 flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> দেরি (Late)</div>
          <div className="text-2xl font-bold text-amber-600 mt-1">{summary.late}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-red-600 flex items-center gap-1"><XCircle className="w-3.5 h-3.5" /> অনুপস্থিত (Absent)</div>
          <div className="text-2xl font-bold text-red-600 mt-1">{summary.absent}</div>
        </div>
      </div>

      {/* Morning Session Breakdown */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <h2 className="font-semibold mb-2">দৈনিক উপস্থিতি সারসংক্ষেপ (সকাল সেশন)</h2>
        <div className="flex flex-wrap items-center justify-between gap-4 text-sm">
          <span>মোট ক্লাস: <strong>{summary.morning.total}</strong></span>
          <span className="text-green-600">উপস্থিত: <strong>{summary.morning.present}</strong></span>
          <span className="text-amber-600">দেরি: <strong>{summary.morning.late}</strong></span>
          <span className="text-red-600">অনুপস্থিত: <strong>{summary.morning.absent}</strong></span>
          <span className="font-bold text-green-700 dark:text-green-400">হার: {summary.morning.percentage}%</span>
        </div>
      </div>

      {/* Interactive Attendance Calendar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold flex items-center gap-2">
              <CalIcon className="w-5 h-5 text-green-600" /> উপস্থিতি ক্যালেন্ডার
            </h2>
            <div className="flex items-center gap-2">
              <button onClick={prevMonth} className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-sm font-semibold min-w-[120px] text-center">
                {MONTHS_BN[month]} {year}
              </span>
              <button onClick={nextMonth} className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-xs text-slate-500 mb-2">
            <div>রবি</div><div>সোম</div><div>মঙ্গল</div><div>বুধ</div><div>বৃহঃ</div><div>শুক্র</div><div>শনি</div>
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: firstWeekday }).map((_, i) => (
              <div key={`empty-${i}`} className="h-14" />
            ))}
            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const dayNum = idx + 1;
              const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
              const dayRec = calendar[dateKey];
              const isSelected = selectedDay === dateKey;

              return (
                <button
                  key={dateKey}
                  type="button"
                  onClick={() => setSelectedDay(dateKey)}
                  className={`h-14 rounded-lg border p-1.5 flex flex-col items-center justify-between transition-all cursor-pointer ${getDayStyle(dayRec)} ${
                    isSelected ? 'ring-2 ring-green-600' : ''
                  }`}
                >
                  <span className="text-xs font-semibold">{dayNum}</span>
                  <div className="flex gap-1">
                    {dayRec?.morning && (
                      <span
                        title="Morning"
                        className={`w-2 h-2 rounded-full ${
                          dayRec.morning.status === 'P' ? 'bg-green-600' : dayRec.morning.status === 'L' ? 'bg-amber-500' : 'bg-red-600'
                        }`}
                      />
                    )}
                    {dayRec?.afternoon && (
                      <span
                        title="Afternoon"
                        className={`w-2 h-2 rounded-full ${
                          dayRec.afternoon.status === 'P' ? 'bg-green-600' : dayRec.afternoon.status === 'L' ? 'bg-amber-500' : 'bg-red-600'
                        }`}
                      />
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-4 mt-4 text-xs text-slate-500">
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-green-600" /> উপস্থিত (P)</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> দেরি (L)</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-red-600" /> অনুপস্থিত (A)</span>
          </div>
        </div>

        {/* Selected Date Detail */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <h3 className="font-bold">তারিখের বিস্তারিত তথ্য</h3>
          {!selectedDay ? (
            <p className="text-sm text-slate-500">বিস্তারিত দেখতে ক্যালেন্ডারের যেকোনো তারিখে ক্লিক করুন।</p>
          ) : (
            <div className="space-y-3 text-sm">
              <div className="font-semibold text-green-700 dark:text-green-400">তারিখ: {selectedDay}</div>
              <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1">
                <div className="text-xs text-slate-500">সকাল সেশন (দৈনিক উপস্থিতি)</div>
                <div>{statusBadge(selectedRec?.morning?.status)}</div>
                {selectedRec?.morning?.arrival_time && (
                  <div className="text-xs text-amber-600">আগমনের সময়: {selectedRec.morning.arrival_time}</div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Attendance History */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 font-semibold">
          সাম্প্রতিক উপস্থিতি ইতিহাস
        </div>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-left text-xs text-slate-500">
            <tr>
              <th className="px-4 py-3">তারিখ</th>
              <th className="px-4 py-3">সেশন</th>
              <th className="px-4 py-3">স্ট্যাটাস</th>
              <th className="px-4 py-3">আগমনের সময়</th>
            </tr>
          </thead>
          <tbody>
            {history.slice(0, 20).map((h: any) => (
              <tr key={h.id} className="border-b border-slate-100 dark:border-slate-800/60">
                <td className="px-4 py-3">{h.date}</td>
                <td className="px-4 py-3">{h.session_type === 'morning' ? 'সকাল (Morning)' : 'বিকাল (Afternoon)'}</td>
                <td className="px-4 py-3">{statusBadge(h.status)}</td>
                <td className="px-4 py-3 text-xs">{h.arrival_time || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
