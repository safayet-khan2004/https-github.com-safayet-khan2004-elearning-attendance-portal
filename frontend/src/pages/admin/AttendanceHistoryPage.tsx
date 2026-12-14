import { useEffect, useState } from 'react';
import { Edit2, History, Trash2 } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useApp } from '../../context/AppContext';

export function AttendanceHistoryPage() {
  const { showToast } = useApp();
  const [tab, setTab] = useState<'records' | 'audit'>('records');
  const [records, setRecords] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sessionFilter, setSessionFilter] = useState('');

  const [editing, setEditing] = useState<any>(null);
  const [editStatus, setEditStatus] = useState('P');
  const [editTime, setEditTime] = useState('');
  const [editReason, setEditReason] = useState('');

  const loadData = async () => {
    try {
      const q = new URLSearchParams();
      if (dateFrom) q.set('date_from', dateFrom);
      if (dateTo) q.set('date_to', dateTo);
      if (sessionFilter) q.set('session_type', sessionFilter);

      const [recs, logs] = await Promise.all([
        apiFetch(`/api/attendance/history?${q.toString()}`),
        apiFetch('/api/attendance/audit-logs'),
      ]);
      setRecords(recs);
      setAuditLogs(logs);
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  useEffect(() => {
    loadData();
  }, [dateFrom, dateTo, sessionFilter]);

  const handleSaveEdit = async () => {
    if (!editReason.trim()) {
      showToast('পরিবর্তনের কারণ উল্লেখ করা আবশ্যক', 'error');
      return;
    }
    try {
      await apiFetch(`/api/attendance/records/${editing.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          status: editStatus,
          arrival_time: editStatus === 'L' ? editTime : null,
          reason: editReason,
        }),
      });
      showToast('উপস্থিতি সংশোধন ও অডিট লগ সংরক্ষিত হয়েছে');
      setEditing(null);
      setEditReason('');
      loadData();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const handleDelete = async (id: number) => {
    const reason = prompt('মুছে ফেলার কারণ লিখুন:');
    if (!reason) return;
    try {
      await apiFetch(`/api/attendance/records/${id}?reason=${encodeURIComponent(reason)}`, {
        method: 'DELETE',
      });
      showToast('রেকর্ড মুছে ফেলা হয়েছে ও অডিট লগ সংরক্ষিত হয়েছে');
      loadData();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">উপস্থিতির ইতিহাস ও অডিট লগ</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            পূর্বের উপস্থিতি সংশোধন করুন এবং প্রতিটি পরিবর্তনের পূর্ণাঙ্গ অডিট লগ দেখুন
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setTab('records')}
            className={`px-4 py-2 rounded-lg text-sm font-medium cursor-pointer ${
              tab === 'records'
                ? 'bg-green-600 text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700'
            }`}
          >
            উপস্থিতি রেকর্ড
          </button>
          <button
            onClick={() => setTab('audit')}
            className={`px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-1.5 cursor-pointer ${
              tab === 'audit'
                ? 'bg-green-600 text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700'
            }`}
          >
            <History className="w-4 h-4" /> অডিট লগ ({auditLogs.length})
          </button>
        </div>
      </div>

      {tab === 'records' ? (
        <>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs text-slate-500 mb-1">শুরুর তারিখ</label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">শেষ তারিখ</label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">সেশন</label>
              <select
                value={sessionFilter}
                onChange={(e) => setSessionFilter(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              >
                <option value="">সকল সেশন</option>
                <option value="morning">সকাল (Morning)</option>
                <option value="afternoon">বিকাল (Afternoon)</option>
              </select>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-left text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-3">তারিখ</th>
                  <th className="px-4 py-3">সেশন</th>
                  <th className="px-4 py-3">আইডি</th>
                  <th className="px-4 py-3">শিক্ষার্থী</th>
                  <th className="px-4 py-3">স্ট্যাটাস</th>
                  <th className="px-4 py-3">আগমনের সময়</th>
                  <th className="px-4 py-3 text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody>
                {records.map((r) => (
                  <tr key={r.id} className="border-b border-slate-100 dark:border-slate-800/60">
                    <td className="px-4 py-3">{r.attendance_date}</td>
                    <td className="px-4 py-3">
                      {r.session_type === 'morning' ? 'সকাল' : 'বিকাল'}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">{r.student_code}</td>
                    <td className="px-4 py-3 font-medium">{r.student_name}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                          r.status === 'P'
                            ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300'
                            : r.status === 'A'
                            ? 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300'
                            : 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300'
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs">{r.arrival_time || '—'}</td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <button
                        onClick={() => {
                          setEditing(r);
                          setEditStatus(r.status);
                          setEditTime(r.arrival_time || '09:20');
                        }}
                        className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-green-600 cursor-pointer"
                        title="সম্পাদনা"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(r.id)}
                        className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-red-600 cursor-pointer"
                        title="মুছুন"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-left text-xs text-slate-500">
              <tr>
                <th className="px-4 py-3">শিক্ষার্থী</th>
                <th className="px-4 py-3">তারিখ ও সেশন</th>
                <th className="px-4 py-3">পূর্বের স্ট্যাটাস</th>
                <th className="px-4 py-3">নতুন স্ট্যাটাস</th>
                <th className="px-4 py-3">কারণ</th>
                <th className="px-4 py-3">পরিবর্তনকারী</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.map((l) => (
                <tr key={l.id} className="border-b border-slate-100 dark:border-slate-800/60">
                  <td className="px-4 py-3">
                    <div className="font-medium">{l.student_name}</div>
                    <div className="text-xs text-slate-500">{l.student_code}</div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {l.attendance_date} ({l.session_type === 'morning' ? 'সকাল' : 'বিকাল'})
                  </td>
                  <td className="px-4 py-3">
                    {l.previous_status} {l.previous_arrival_time ? `(${l.previous_arrival_time})` : ''}
                  </td>
                  <td className="px-4 py-3 font-semibold text-green-600">
                    {l.updated_status} {l.updated_arrival_time ? `(${l.updated_arrival_time})` : ''}
                  </td>
                  <td className="px-4 py-3 text-xs">{l.modification_reason}</td>
                  <td className="px-4 py-3 text-xs">
                    <div>{l.modified_by_name}</div>
                    <div className="text-slate-400">{new Date(l.modified_at).toLocaleString()}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Edit Modal */}
      {editing && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-bold">উপস্থিতি সংশোধন ({editing.student_name})</h3>
            <div>
              <label className="block text-sm font-medium mb-1">নতুন স্ট্যাটাস</label>
              <select
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              >
                <option value="P">উপস্থিত (P)</option>
                <option value="A">অনুপস্থিত (A)</option>
                <option value="L">দেরি (L)</option>
                <option value="LEAVE">ছুটি (LEAVE)</option>
              </select>
            </div>
            {editStatus === 'L' && (
              <div>
                <label className="block text-sm font-medium mb-1">আগমনের সময়</label>
                <input
                  type="time"
                  value={editTime}
                  onChange={(e) => setEditTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                />
              </div>
            )}
            <div>
              <label className="block text-sm font-medium mb-1">পরিবর্তনের কারণ *</label>
              <textarea
                rows={2}
                value={editReason}
                onChange={(e) => setEditReason(e.target.value)}
                placeholder="যেমন: শিক্ষার্থীর মেডিকেল সার্টিফিকেট প্রদর্শন"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm cursor-pointer"
              >
                বাতিল
              </button>
              <button
                onClick={handleSaveEdit}
                className="px-4 py-2 rounded-lg bg-green-600 text-white text-sm font-medium cursor-pointer"
              >
                সংরক্ষণ করুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
