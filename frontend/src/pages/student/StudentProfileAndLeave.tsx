import React, { useEffect, useState } from 'react';
import { Bell, Calendar, KeyRound, Send, User } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useApp } from '../../context/AppContext';

export function StudentProfileAndLeave({ mode }: { mode: 'profile' | 'leave' | 'notifications' }) {
  const { showToast } = useApp();
  const [profile, setProfile] = useState<any>(null);
  const [leaves, setLeaves] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [schedules, setSchedules] = useState<any[]>([]);

  const [editForm, setEditForm] = useState({ present_address: '', emergency_contact: '', email: '' });
  const [pwForm, setPwForm] = useState({ current_password: '', new_password: '' });
  const [leaveForm, setLeaveForm] = useState({
    leave_date: new Date().toISOString().slice(0, 10),
    session_type: 'morning',
    reason: '',
  });

  const loadData = async () => {
    try {
      const [p, lv, nf, sc] = await Promise.all([
        apiFetch('/api/students/me/profile'),
        apiFetch('/api/ops/leaves'),
        apiFetch('/api/ops/notifications'),
        apiFetch('/api/ops/schedules'),
      ]);
      setProfile(p);
      setEditForm({
        present_address: p.present_address || '',
        emergency_contact: p.emergency_contact || '',
        email: p.email || '',
      });
      setLeaves(lv);
      setNotifications(nf);
      setSchedules(sc);
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/students/me/profile', { method: 'PUT', body: JSON.stringify(editForm) });
      showToast('প্রোফাইল আপডেট হয়েছে');
      loadData();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const handleChangePw = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/auth/change-password', { method: 'POST', body: JSON.stringify(pwForm) });
      showToast('পাসওয়ার্ড পরিবর্তন হয়েছে');
      setPwForm({ current_password: '', new_password: '' });
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const handleApplyLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/ops/leaves', { method: 'POST', body: JSON.stringify(leaveForm) });
      showToast('ছুটির আবেদন জমা দেওয়া হয়েছে');
      setLeaveForm({ ...leaveForm, reason: '' });
      loadData();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  if (mode === 'profile') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleUpdateProfile} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="text-lg font-bold flex items-center gap-2"><User className="w-5 h-5 text-green-600" /> আমার প্রোফাইল</h2>
          <div className="text-sm text-slate-500">
            আইডি: <strong>{profile?.student_code}</strong> • কোর্স: <strong>{profile?.course_name}</strong> • ব্যাচ: <strong>{profile?.batch_name}</strong>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">ইমেইল</label>
            <input type="email" value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">বর্তমান ঠিকানা</label>
            <input value={editForm.present_address} onChange={(e) => setEditForm({ ...editForm, present_address: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">জরুরি যোগাযোগ</label>
            <input value={editForm.emergency_contact} onChange={(e) => setEditForm({ ...editForm, emergency_contact: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
          </div>
          <button type="submit" className="px-5 py-2 rounded-lg bg-green-600 text-white text-sm font-medium cursor-pointer">
            তথ্য সংরক্ষণ করুন
          </button>
        </form>

        <form onSubmit={handleChangePw} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 h-fit">
          <h2 className="text-lg font-bold flex items-center gap-2"><KeyRound className="w-5 h-5 text-green-600" /> পাসওয়ার্ড পরিবর্তন</h2>
          <input type="password" required placeholder="বর্তমান পাসওয়ার্ড" value={pwForm.current_password} onChange={(e) => setPwForm({ ...pwForm, current_password: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
          <input type="password" required minLength={6} placeholder="নতুন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)" value={pwForm.new_password} onChange={(e) => setPwForm({ ...pwForm, new_password: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
          <button type="submit" className="px-5 py-2 rounded-lg bg-green-600 text-white text-sm font-medium cursor-pointer">
            পাসওয়ার্ড আপডেট করুন
          </button>
        </form>
      </div>
    );
  }

  if (mode === 'leave') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleApplyLeave} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 h-fit">
          <h2 className="text-lg font-bold flex items-center gap-2"><Send className="w-5 h-5 text-green-600" /> ছুটির আবেদন</h2>
          <div>
            <label className="block text-sm font-medium mb-1">তারিখ</label>
            <input type="date" required value={leaveForm.leave_date} onChange={(e) => setLeaveForm({ ...leaveForm, leave_date: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">সেশন</label>
            <select value={leaveForm.session_type} onChange={(e) => setLeaveForm({ ...leaveForm, session_type: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm">
              <option value="morning">দৈনিক সকাল সেশন (Morning)</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">কারণ</label>
            <textarea required rows={3} value={leaveForm.reason} onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })} placeholder="ছুটির কারণ লিখুন..." className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
          </div>
          <button type="submit" className="px-5 py-2 rounded-lg bg-green-600 text-white text-sm font-medium cursor-pointer">
            আবেদন জমা দিন
          </button>
        </form>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
          <h2 className="text-lg font-bold">আমার ছুটির ইতিহাস</h2>
          {leaves.length === 0 ? (
            <p className="text-sm text-slate-500">কোনো ছুটির আবেদন নেই।</p>
          ) : (
            leaves.map((l) => (
              <div key={l.id} className="p-3 rounded-lg border border-slate-100 dark:border-slate-800 flex justify-between items-center text-sm">
                <div>
                  <div className="font-semibold">{l.leave_date} ({l.session_type})</div>
                  <div className="text-xs text-slate-500">{l.reason}</div>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-xs ${l.status === 'approved' ? 'bg-green-100 text-green-700' : l.status === 'rejected' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>
                  {l.status}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
        <h2 className="text-lg font-bold flex items-center gap-2"><Bell className="w-5 h-5 text-green-600" /> নোটিফিকেশন</h2>
        {notifications.length === 0 ? (
          <p className="text-sm text-slate-500">কোনো নোটিফিকেশন নেই।</p>
        ) : (
          notifications.map((n) => (
            <div key={n.id} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-sm">
              <div className="font-semibold">{n.title}</div>
              <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{n.message}</div>
            </div>
          ))
        )}
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
        <h2 className="text-lg font-bold flex items-center gap-2"><Calendar className="w-5 h-5 text-green-600" /> ক্লাস সময়সূচি</h2>
        {schedules.length === 0 ? (
          <p className="text-sm text-slate-500">কোনো নির্ধারিত ক্লাস সময়সূচি নেই।</p>
        ) : (
          schedules.map((s) => (
            <div key={s.id} className="p-3 rounded-lg border border-slate-100 dark:border-slate-800 text-sm">
              <div className="font-semibold">{s.class_date} • {s.session_type === 'morning' ? 'সকাল' : 'বিকাল'}</div>
              <div className="text-xs text-slate-500">{s.start_time} - {s.end_time} • {s.notes || 'নিয়মিত ক্লাস'}</div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
