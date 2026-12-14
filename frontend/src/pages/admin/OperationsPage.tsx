import React, { useEffect, useState } from 'react';
import { Calendar, Check, Database, Plus, Settings, Shield, Trash2, UserCheck, UserX, X } from 'lucide-react';
import { apiFetch, downloadFile } from '../../lib/api';
import { useApp } from '../../context/AppContext';

export function OperationsPage() {
  const { user, showToast } = useApp();
  const [tab, setTab] = useState<'leaves' | 'schedule' | 'settings' | 'logs'>('leaves');

  const [leaves, setLeaves] = useState<any[]>([]);
  const [schedules, setSchedules] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [, setSettings] = useState<any>({});
  const [staff, setStaff] = useState<any[]>([]);
  const [activityLogs, setActivityLogs] = useState<any[]>([]);

  const [schedForm, setSchedForm] = useState({
    class_date: new Date().toISOString().slice(0, 10),
    session_type: 'morning',
    start_time: '09:00',
    end_time: '12:00',
    course_id: '',
    batch_id: '',
    notes: '',
  });

  const [minPct, setMinPct] = useState('80');
  const [adminForm, setAdminForm] = useState({ full_name: '', email: '', password: '' });

  const loadAll = async () => {
    try {
      const [lv, sc, cr, bt, stg, stf, logs] = await Promise.all([
        apiFetch('/api/ops/leaves'),
        apiFetch('/api/ops/schedules'),
        apiFetch('/api/academics/courses'),
        apiFetch('/api/academics/batches'),
        apiFetch('/api/ops/settings'),
        apiFetch('/api/academics/staff'),
        apiFetch('/api/ops/activity-logs'),
      ]);
      setLeaves(lv);
      setSchedules(sc);
      setCourses(cr);
      setBatches(bt);
      setSettings(stg);
      setMinPct(stg.min_attendance_percentage || '80');
      setStaff(stf);
      setActivityLogs(logs);
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleLeaveReview = async (id: number, status: 'approved' | 'rejected') => {
    try {
      await apiFetch(`/api/ops/leaves/${id}/review`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      showToast(`ছুটির আবেদন ${status === 'approved' ? 'অনুমোদিত' : 'বাতিল'} হয়েছে`);
      loadAll();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const handleCreateSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/ops/schedules', {
        method: 'POST',
        body: JSON.stringify({
          ...schedForm,
          course_id: Number(schedForm.course_id),
          batch_id: Number(schedForm.batch_id),
        }),
      });
      showToast('ক্লাস সময়সূচি যুক্ত হয়েছে');
      loadAll();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const handleSaveSetting = async () => {
    try {
      await apiFetch('/api/ops/settings', {
        method: 'PUT',
        body: JSON.stringify({ key: 'min_attendance_percentage', value: minPct }),
      });
      showToast('সিস্টেম সেটিংস সংরক্ষিত হয়েছে');
      loadAll();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/academics/staff', {
        method: 'POST',
        body: JSON.stringify({
          full_name: adminForm.full_name || undefined,
          email: adminForm.email,
          password: adminForm.password,
          role: 'admin',
        }),
      });
      showToast('নতুন অ্যাডমিন সফলভাবে যোগ করা হয়েছে');
      setAdminForm({ full_name: '', email: '', password: '' });
      loadAll();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const handleToggleAdmin = async (id: number) => {
    try {
      await apiFetch(`/api/academics/staff/${id}/toggle`, { method: 'PATCH' });
      showToast('অ্যাডমিন স্ট্যাটাস পরিবর্তিত হয়েছে');
      loadAll();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const handleDeleteAdmin = async (id: number) => {
    if (!confirm('নিশ্চিতভাবে এই অ্যাডমিনকে সরাতে চান?')) return;
    try {
      await apiFetch(`/api/academics/staff/${id}`, { method: 'DELETE' });
      showToast('অ্যাডমিন অপসারণ করা হয়েছে');
      loadAll();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">ছুটি, সময়সূচি, সেটিংস ও অ্যাক্টিভিটি লগ</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          ছুটির আবেদন পর্যালোচনা, ক্লাস রুটিন, সিস্টেম সেটিংস ও ডাটাবেস ব্যাকআপ
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <button onClick={() => setTab('leaves')} className={`px-3.5 py-2 rounded-lg text-sm font-medium cursor-pointer ${tab === 'leaves' ? 'bg-green-600 text-white' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700'}`}>
          ছুটির আবেদন ({leaves.length})
        </button>
        <button onClick={() => setTab('schedule')} className={`px-3.5 py-2 rounded-lg text-sm font-medium cursor-pointer ${tab === 'schedule' ? 'bg-green-600 text-white' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700'}`}>
          ক্লাস সময়সূচি
        </button>
        <button onClick={() => setTab('settings')} className={`px-3.5 py-2 rounded-lg text-sm font-medium cursor-pointer ${tab === 'settings' ? 'bg-green-600 text-white' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700'}`}>
          সেটিংস ও স্টাফ
        </button>
        <button onClick={() => setTab('logs')} className={`px-3.5 py-2 rounded-lg text-sm font-medium cursor-pointer ${tab === 'logs' ? 'bg-green-600 text-white' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700'}`}>
          অ্যাক্টিভিটি লগ
        </button>
      </div>

      {tab === 'leaves' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-left text-xs text-slate-500">
              <tr>
                <th className="px-4 py-3">শিক্ষার্থী</th>
                <th className="px-4 py-3">তারিখ ও সেশন</th>
                <th className="px-4 py-3">কারণ</th>
                <th className="px-4 py-3">অবস্থা</th>
                <th className="px-4 py-3 text-right">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody>
              {leaves.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">কোনো ছুটির আবেদন নেই</td></tr>
              ) : (
                leaves.map((l) => (
                  <tr key={l.id} className="border-b border-slate-100 dark:border-slate-800/60">
                    <td className="px-4 py-3">
                      <div className="font-medium">{l.student_name}</div>
                      <div className="text-xs text-slate-500">{l.student_code}</div>
                    </td>
                    <td className="px-4 py-3 text-xs">{l.leave_date} ({l.session_type})</td>
                    <td className="px-4 py-3 text-xs">{l.reason}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs ${l.status === 'approved' ? 'bg-green-100 text-green-700' : l.status === 'rejected' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>
                        {l.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right space-x-1">
                      {l.status === 'pending' && (
                        <>
                          <button onClick={() => handleLeaveReview(l.id, 'approved')} className="p-1.5 rounded bg-green-50 text-green-600 cursor-pointer"><Check className="w-4 h-4" /></button>
                          <button onClick={() => handleLeaveReview(l.id, 'rejected')} className="p-1.5 rounded bg-red-50 text-red-600 cursor-pointer"><X className="w-4 h-4" /></button>
                        </>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'schedule' && (
        <div className="space-y-5">
          <form onSubmit={handleCreateSchedule} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input type="date" required value={schedForm.class_date} onChange={(e) => setSchedForm({ ...schedForm, class_date: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
            <select value={schedForm.session_type} onChange={(e) => setSchedForm({ ...schedForm, session_type: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm">
              <option value="morning">সকাল (Morning)</option>
              <option value="afternoon">বিকাল (Afternoon)</option>
            </select>
            <select required value={schedForm.course_id} onChange={(e) => setSchedForm({ ...schedForm, course_id: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm">
              <option value="">কোর্স *</option>
              {courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <select required value={schedForm.batch_id} onChange={(e) => setSchedForm({ ...schedForm, batch_id: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm">
              <option value="">ব্যাচ *</option>
              {batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <input placeholder="নোট / বিষয়" value={schedForm.notes} onChange={(e) => setSchedForm({ ...schedForm, notes: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
            <button type="submit" className="px-4 py-2 rounded-lg bg-green-600 text-white text-sm font-medium flex items-center justify-center gap-1 cursor-pointer">
              <Calendar className="w-4 h-4" /> সময়সূচি যোগ
            </button>
          </form>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
            {schedules.length === 0 ? (
              <p className="text-sm text-slate-500">কোনো ক্লাস সময়সূচি যোগ করা হয়নি।</p>
            ) : (
              schedules.map((s) => (
                <div key={s.id} className="flex justify-between items-center p-3 rounded-lg border border-slate-100 dark:border-slate-800 text-sm">
                  <div>
                    <div className="font-semibold">{s.class_date} • {s.session_type === 'morning' ? 'সকাল' : 'বিকাল'} ({s.start_time} - {s.end_time})</div>
                    <div className="text-xs text-slate-500">{s.notes || 'নিয়মিত ক্লাস'}</div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-xs bg-green-100 text-green-700">{s.status}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'settings' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <h2 className="font-bold flex items-center gap-2"><Settings className="w-4 h-4 text-green-600" /> সিস্টেম কনফিগারেশন</h2>
            <div>
              <label className="block text-sm font-medium mb-1">সর্বনিম্ন উপস্থিতি সতর্কতা হার (%)</label>
              <div className="flex gap-2">
                <input type="number" value={minPct} onChange={(e) => setMinPct(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm w-32" />
                {user?.role === 'super_admin' && (
                  <button onClick={handleSaveSetting} className="px-4 py-2 rounded-lg bg-green-600 text-white text-sm cursor-pointer">
                    সংরক্ষণ
                  </button>
                )}
              </div>
            </div>
            {user?.role === 'super_admin' && (
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  onClick={() => downloadFile('/api/ops/backup', 'school_backup.db')}
                  className="px-4 py-2 rounded-lg border border-green-600 text-green-700 dark:text-green-400 text-sm font-medium flex items-center gap-2 cursor-pointer"
                >
                  <Database className="w-4 h-4" /> ডাটাবেস ব্যাকআপ ডাউনলোড
                </button>
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <h2 className="font-bold flex items-center gap-2"><Shield className="w-4 h-4 text-green-600" /> অ্যাডমিন ব্যবস্থাপনা (Add Admin)</h2>
            {user?.role === 'super_admin' && (
              <form onSubmit={handleAddAdmin} className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2.5">
                <div className="text-xs font-semibold text-green-700 dark:text-green-400">নতুন অ্যাডমিন যোগ করুন</div>
                <input
                  placeholder="নাম (ঐচ্ছিক)"
                  value={adminForm.full_name}
                  onChange={(e) => setAdminForm({ ...adminForm, full_name: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                />
                <input
                  type="email"
                  required
                  placeholder="ইমেইল *"
                  value={adminForm.email}
                  onChange={(e) => setAdminForm({ ...adminForm, email: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="পাসওয়ার্ড * (কমপক্ষে ৬ অক্ষর)"
                  value={adminForm.password}
                  onChange={(e) => setAdminForm({ ...adminForm, password: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                />
                <button type="submit" className="w-full py-2 rounded-lg bg-green-600 hover:bg-green-700 text-white text-xs font-medium flex items-center justify-center gap-1 cursor-pointer">
                  <Plus className="w-3.5 h-3.5" /> অ্যাডমিন তৈরি করুন
                </button>
              </form>
            )}

            <div className="space-y-2">
              {staff.map((st) => (
                <div key={st.id} className="flex justify-between items-center p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-sm">
                  <div>
                    <div className="font-medium flex items-center gap-1.5">
                      {st.full_name}
                      {st.role === 'super_admin' && (
                        <span className="px-1.5 py-0.5 rounded bg-green-600 text-white text-[10px] font-semibold">
                          Owner
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500">{st.email} • {st.role === 'super_admin' ? 'মাস্টার অ্যাডমিন' : 'অ্যাডমিন'}</div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className={`px-2 py-0.5 rounded-full text-xs ${st.is_active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                      {st.is_active ? 'সক্রিয়' : 'নিষ্ক্রিয়'}
                    </span>
                    {user?.role === 'super_admin' && st.role !== 'super_admin' && (
                      <>
                        <button
                          onClick={() => handleToggleAdmin(st.id)}
                          title="সক্রিয়/নিষ্ক্রিয়"
                          className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-amber-600 cursor-pointer"
                        >
                          {st.is_active ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
                        </button>
                        <button
                          onClick={() => handleDeleteAdmin(st.id)}
                          title="মুছুন"
                          className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'logs' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-left text-xs text-slate-500">
              <tr>
                <th className="px-4 py-3">অ্যাডমিন</th>
                <th className="px-4 py-3">অ্যাকশন</th>
                <th className="px-4 py-3">বিবরণ</th>
                <th className="px-4 py-3">সময়</th>
              </tr>
            </thead>
            <tbody>
              {activityLogs.map((l) => (
                <tr key={l.id} className="border-b border-slate-100 dark:border-slate-800/60">
                  <td className="px-4 py-3 font-medium">{l.admin_name}</td>
                  <td className="px-4 py-3 font-mono text-xs">{l.action}</td>
                  <td className="px-4 py-3 text-xs">{l.details}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">{new Date(l.created_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
