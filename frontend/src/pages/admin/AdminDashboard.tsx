import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  Building2,
  CheckCircle2,
  Clock,
  Layers,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useApp } from '../../context/AppContext';

export function AdminDashboard() {
  const { showToast } = useApp();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    apiFetch('/api/reports/dashboard')
      .then(setData)
      .catch((e) => showToast(e.message, 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleQuickApprove = async (id: number) => {
    try {
      await apiFetch(`/api/students/${id}/approve`, { method: 'POST' });
      showToast('শিক্ষার্থীর নিবন্ধন অনুমোদিত হয়েছে');
      load();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  if (loading || !data) {
    return <div className="py-12 text-center text-slate-500">ড্যাশবোর্ড লোড হচ্ছে...</div>;
  }

  const cards = [
    { label: 'মোট শিক্ষার্থী', value: data.cards.total_students, icon: <Users className="w-5 h-5" />, color: 'text-green-600 bg-green-50 dark:bg-green-950/40' },
    { label: 'সক্রিয় শিক্ষার্থী', value: data.cards.active_students, icon: <UserCheck className="w-5 h-5" />, color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40' },
    { label: 'নিষ্ক্রিয় শিক্ষার্থী', value: data.cards.inactive_students, icon: <Users className="w-5 h-5" />, color: 'text-slate-600 bg-slate-100 dark:bg-slate-800' },
    { label: 'অপেক্ষমাণ নিবন্ধন', value: data.cards.pending_registrations, icon: <UserPlus className="w-5 h-5" />, color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/40' },
    { label: 'মোট কোর্স', value: data.cards.total_courses, icon: <BookOpen className="w-5 h-5" />, color: 'text-green-600 bg-green-50 dark:bg-green-950/40' },
    { label: 'মোট ব্যাচ', value: data.cards.total_batches, icon: <Layers className="w-5 h-5" />, color: 'text-green-600 bg-green-50 dark:bg-green-950/40' },
    { label: 'ল্যাব / শ্রেণিকক্ষ', value: data.cards.total_labs, icon: <Building2 className="w-5 h-5" />, color: 'text-green-600 bg-green-50 dark:bg-green-950/40' },
    { label: 'গড় উপস্থিতি হার', value: `${data.overall_percentage}%`, icon: <CheckCircle2 className="w-5 h-5" />, color: 'text-green-700 bg-green-100 dark:bg-green-900/40' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">অ্যাডমিন ওভারভিউ ড্যাশবোর্ড</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            আজকের তারিখ: {data.today_attendance.date}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/admin/academics"
            className="px-4 py-2 rounded-lg border border-green-600 text-green-700 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-950/30 text-sm font-medium transition-colors"
          >
            + নতুন কোর্স / ব্যাচ
          </Link>
          <Link
            to="/admin/attendance"
            className="px-4 py-2 rounded-lg bg-green-600 hover:bg-green-700 text-white text-sm font-medium transition-colors"
          >
            + আজকের উপস্থিতি নিন
          </Link>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {cards.map((c) => (
          <div
            key={c.label}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex items-center gap-3"
          >
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${c.color}`}>
              {c.icon}
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">{c.label}</div>
              <div className="text-xl font-bold">{c.value}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Daily Morning Attendance Overview */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <Clock className="w-5 h-5 text-green-600" />
          <h2 className="font-semibold text-base">আজকের দৈনিক উপস্থিতি (সকাল সেশন)</h2>
        </div>
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="p-3 rounded-lg bg-green-50 dark:bg-green-950/30 border border-green-100 dark:border-green-900">
            <div className="text-xs text-green-700 dark:text-green-400">উপস্থিত (P)</div>
            <div className="text-2xl font-bold text-green-700 dark:text-green-300">
              {data.today_attendance.morning.present}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-100 dark:border-red-900">
            <div className="text-xs text-red-700 dark:text-red-400">অনুপস্থিত (A)</div>
            <div className="text-2xl font-bold text-red-700 dark:text-red-300">
              {data.today_attendance.morning.absent}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-100 dark:border-amber-900">
            <div className="text-xs text-amber-700 dark:text-amber-400">দেরি (L)</div>
            <div className="text-2xl font-bold text-amber-700 dark:text-amber-300">
              {data.today_attendance.morning.late}
            </div>
          </div>
        </div>
      </div>

      {/* Low Attendance Warning & Recent Registrations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              কম উপস্থিতি সতর্কতা (&lt; {data.min_attendance_threshold}%)
            </h2>
          </div>
          {data.low_attendance_students.length === 0 ? (
            <p className="text-sm text-slate-500">সকল শিক্ষার্থীর উপস্থিতি সন্তোষজনক।</p>
          ) : (
            <div className="space-y-2">
              {data.low_attendance_students.map((st: any) => (
                <div
                  key={st.student_id}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-amber-50/60 dark:bg-amber-950/20 border border-amber-100 dark:border-amber-900/40 text-sm"
                >
                  <div>
                    <div className="font-medium">{st.full_name}</div>
                    <div className="text-xs text-slate-500">{st.student_code} • {st.batch_name}</div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300">
                    {st.percentage}%
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold">সাম্প্রতিক নিবন্ধন</h2>
            <Link to="/admin/students" className="text-xs text-green-700 dark:text-green-400 hover:underline">
              সব দেখুন
            </Link>
          </div>
          <div className="space-y-2">
            {data.recent_registrations.map((r: any) => (
              <div
                key={r.id}
                className="flex items-center justify-between p-2.5 rounded-lg border border-slate-100 dark:border-slate-800 text-sm"
              >
                <div>
                  <div className="font-medium">{r.full_name}</div>
                  <div className="text-xs text-slate-500">{r.student_code} • {r.batch_name}</div>
                </div>
                {r.approval_status === 'pending' ? (
                  <button
                    onClick={() => handleQuickApprove(r.id)}
                    className="px-3 py-1 rounded-lg bg-green-600 hover:bg-green-700 text-white text-xs cursor-pointer"
                  >
                    অনুমোদন দিন
                  </button>
                ) : (
                  <span className="px-2 py-0.5 rounded-full text-xs bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300">
                    {r.approval_status === 'approved' ? 'অনুমোদিত' : 'বাতিল'}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Batch-wise & Lab-wise Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h2 className="font-semibold mb-3">ব্যাচ-ভিত্তিক উপস্থিতি সারসংক্ষেপ</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs text-slate-500">
                  <th className="py-2">ব্যাচ</th>
                  <th className="py-2">উপস্থিত</th>
                  <th className="py-2">দেরি</th>
                  <th className="py-2">অনুপস্থিত</th>
                  <th className="py-2">হার</th>
                </tr>
              </thead>
              <tbody>
                {data.batch_summary.map((b: any) => (
                  <tr key={b.batch_id} className="border-b border-slate-100 dark:border-slate-800/60">
                    <td className="py-2 font-medium">{b.batch_name}</td>
                    <td className="py-2 text-green-600">{b.present}</td>
                    <td className="py-2 text-amber-600">{b.late}</td>
                    <td className="py-2 text-red-600">{b.absent}</td>
                    <td className="py-2 font-semibold">{b.percentage}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h2 className="font-semibold mb-3">ল্যাব-ভিত্তিক উপস্থিতি সারসংক্ষেপ</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs text-slate-500">
                  <th className="py-2">ল্যাব</th>
                  <th className="py-2">উপস্থিত</th>
                  <th className="py-2">দেরি</th>
                  <th className="py-2">অনুপস্থিত</th>
                  <th className="py-2">হার</th>
                </tr>
              </thead>
              <tbody>
                {data.lab_summary.map((l: any) => (
                  <tr key={l.lab_id} className="border-b border-slate-100 dark:border-slate-800/60">
                    <td className="py-2 font-medium">{l.lab_name}</td>
                    <td className="py-2 text-green-600">{l.present}</td>
                    <td className="py-2 text-amber-600">{l.late}</td>
                    <td className="py-2 text-red-600">{l.absent}</td>
                    <td className="py-2 font-semibold">{l.percentage}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
