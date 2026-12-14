import { useEffect, useState } from 'react';
import { Check, Lock, Search, Unlock, Clock } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useApp } from '../../context/AppContext';

export function AttendanceTakePage() {
  const { showToast } = useApp();
  const [batches, setBatches] = useState<any[]>([]);
  const [labs, setLabs] = useState<any[]>([]);

  const [attDate, setAttDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [batchId, setBatchId] = useState<number>(1);
  const [labId, setLabId] = useState<string>('');
  const [sessionType] = useState<'morning'>('morning');
  const [search, setSearch] = useState('');

  const [sheet, setSheet] = useState<any>(null);
  const [rows, setRows] = useState<any[]>([]);
  const [lockSession, setLockSession] = useState(false);
  const [loading, setLoading] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    Promise.all([apiFetch('/api/academics/batches'), apiFetch('/api/academics/labs')])
      .then(([b, l]) => {
        setBatches(b);
        setLabs(l);
        if (b.length > 0) setBatchId(b[0].id);
      })
      .catch((e) => showToast(e.message, 'error'));
  }, []);

  const loadSheet = async () => {
    if (!batchId || !attDate) return;
    setLoading(true);
    try {
      const q = new URLSearchParams({
        attendance_date: attDate,
        batch_id: String(batchId),
        session_type: sessionType,
      });
      if (labId) q.set('lab_id', labId);
      const data = await apiFetch(`/api/attendance/sheet?${q.toString()}`);
      setSheet(data);
      setRows(data.students);
      setLockSession(data.is_locked);
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (batchId) loadSheet();
  }, [attDate, batchId, labId, sessionType]);

  const setAllStatus = (status: 'P' | 'A') => {
    setRows((prev) =>
      prev.map((r) => ({ ...r, status, arrival_time: '' }))
    );
  };

  const updateRow = (studentId: number, status: 'P' | 'A' | 'L', arrival_time?: string) => {
    setRows((prev) =>
      prev.map((r) =>
        r.student_id === studentId
          ? {
              ...r,
              status,
              arrival_time:
                status === 'L'
                  ? arrival_time ?? r.arrival_time ?? (sessionType === 'morning' ? '09:20' : '14:20')
                  : '',
            }
          : r
      )
    );
  };

  const handleSubmit = async () => {
    for (const r of rows) {
      if (r.status === 'L' && !r.arrival_time) {
        showToast(`${r.full_name} এর জন্য Arrival Time দিন`, 'error');
        setConfirmOpen(false);
        return;
      }
    }
    try {
      const res = await apiFetch<{ message: string }>('/api/attendance/submit', {
        method: 'POST',
        body: JSON.stringify({
          attendance_date: attDate,
          course_id: sheet.course_id,
          batch_id: batchId,
          lab_id: labId ? Number(labId) : sheet.lab_id,
          session_type: sessionType,
          lock_session: lockSession,
          records: rows.map((r) => ({
            student_id: r.student_id,
            status: r.status,
            arrival_time: r.status === 'L' ? r.arrival_time : null,
          })),
        }),
      });
      showToast(res.message);
      setConfirmOpen(false);
      loadSheet();
    } catch (e: any) {
      showToast(e.message, 'error');
      setConfirmOpen(false);
    }
  };

  const handleReopen = async () => {
    if (!sheet?.session_id) return;
    try {
      await apiFetch(`/api/attendance/sessions/${sheet.session_id}/reopen`, { method: 'POST' });
      showToast('সেশন পুনরায় খোলা হয়েছে');
      loadSheet();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const filteredRows = rows.filter(
    (r) =>
      r.full_name.toLowerCase().includes(search.toLowerCase()) ||
      r.student_code.toLowerCase().includes(search.toLowerCase())
  );

  const presentCount = rows.filter((r) => r.status === 'P').length;
  const lateCount = rows.filter((r) => r.status === 'L').length;
  const absentCount = rows.filter((r) => r.status === 'A').length;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">দৈনিক উপস্থিতি গ্রহণ</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          যেকোনো তারিখ নির্বাচন করে প্রতিদিন একবার সকাল সেশনের উপস্থিতি নিন
        </p>
      </div>

      {/* Controls */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">তারিখ</label>
          <input
            type="date"
            value={attDate}
            onChange={(e) => setAttDate(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">ব্যাচ নির্বাচন</label>
          <select
            value={batchId}
            onChange={(e) => setBatchId(Number(e.target.value))}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          >
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} ({b.course_name})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">ল্যাব (ঐচ্ছিক ফিল্টার)</label>
          <select
            value={labId}
            onChange={(e) => setLabId(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          >
            <option value="">সকল ল্যাব</option>
            {labs.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">সেশন</label>
          <div className="py-2 px-3 rounded-lg text-sm font-medium border bg-green-600 text-white border-green-600 text-center">
            সকাল সেশন (দৈনিক ১ বার)
          </div>
        </div>
      </div>

      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="নাম বা আইডি খুঁজুন..."
              className="pl-9 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
          </div>
          {!sheet?.is_locked && (
            <>
              <button
                type="button"
                onClick={() => setAllStatus('P')}
                className="px-3 py-1.5 rounded-lg bg-green-50 dark:bg-green-950/40 text-green-700 dark:text-green-300 border border-green-200 dark:border-green-800 text-xs font-medium cursor-pointer"
              >
                সবাইকে উপস্থিত (P)
              </button>
              <button
                type="button"
                onClick={() => setAllStatus('A')}
                className="px-3 py-1.5 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800 text-xs font-medium cursor-pointer"
              >
                সবাইকে অনুপস্থিত (A)
              </button>
            </>
          )}
        </div>

        <div className="flex items-center gap-4 text-xs font-medium">
          <span className="text-green-600">উপস্থিত: {presentCount}</span>
          <span className="text-amber-600">দেরি: {lateCount}</span>
          <span className="text-red-600">অনুপস্থিত: {absentCount}</span>
        </div>
      </div>

      {sheet?.is_locked && (
        <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-amber-800 dark:text-amber-300">
            <Lock className="w-4 h-4" />
            <span>এই সেশনের উপস্থিতি লক করা আছে। পরিবর্তন করতে হলে Reopen করুন।</span>
          </div>
          <button
            onClick={handleReopen}
            className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-medium flex items-center gap-1 cursor-pointer"
          >
            <Unlock className="w-3.5 h-3.5" /> Reopen করুন
          </button>
        </div>
      )}

      {/* Attendance Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-slate-500">তালিকা লোড হচ্ছে...</div>
        ) : filteredRows.length === 0 ? (
          <div className="p-8 text-center text-slate-500">এই ব্যাচে কোনো সক্রিয় শিক্ষার্থী পাওয়া যায়নি।</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-left text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-3">স্টুডেন্ট আইডি</th>
                  <th className="px-4 py-3">শিক্ষার্থীর নাম</th>
                  <th className="px-4 py-3">ল্যাব</th>
                  <th className="px-4 py-3">উপস্থিতি স্ট্যাটাস (P / A / L)</th>
                  <th className="px-4 py-3">আগমনের সময় (দেরি হলে)</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((r) => (
                  <tr key={r.student_id} className="border-b border-slate-100 dark:border-slate-800/60">
                    <td className="px-4 py-3 font-mono text-xs">{r.student_code}</td>
                    <td className="px-4 py-3 font-medium">{r.full_name}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{r.lab_name || '-'}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {(['P', 'A', 'L'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            disabled={sheet?.is_locked}
                            onClick={() => updateRow(r.student_id, st)}
                            className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-50 ${
                              r.status === st
                                ? st === 'P'
                                  ? 'bg-green-600 text-white border-green-600'
                                  : st === 'A'
                                  ? 'bg-red-600 text-white border-red-600'
                                  : 'bg-amber-500 text-white border-amber-500'
                                : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {st === 'P' ? 'উপস্থিত (P)' : st === 'A' ? 'অনুপস্থিত (A)' : 'দেরি (L)'}
                          </button>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {r.status === 'L' ? (
                        <div className="flex items-center gap-1.5">
                          <Clock className="w-4 h-4 text-amber-500" />
                          <input
                            type="time"
                            disabled={sheet?.is_locked}
                            value={r.arrival_time || ''}
                            onChange={(e) => updateRow(r.student_id, 'L', e.target.value)}
                            className="px-2 py-1 rounded border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-800 text-xs"
                          />
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Submit Bar */}
      {!sheet?.is_locked && filteredRows.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={lockSession}
              onChange={(e) => setLockSession(e.target.checked)}
              className="rounded text-green-600"
            />
            জমা দেওয়ার পর সেশন লক করুন (Attendance Lock)
          </label>
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="px-6 py-2.5 rounded-lg bg-green-600 hover:bg-green-700 text-white font-medium flex items-center gap-2 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            উপস্থিতি সংরক্ষণ করুন
          </button>
        </div>
      )}

      {/* Confirmation Dialog */}
      {confirmOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6">
            <h3 className="text-lg font-bold mb-2">উপস্থিতি নিশ্চিতকরণ</h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 mb-4">
              তারিখ: <strong>{attDate}</strong> | সেশন: <strong>{sessionType === 'morning' ? 'সকাল' : 'বিকাল'}</strong>
              <br />
              উপস্থিত: <strong>{presentCount}</strong>, দেরি: <strong>{lateCount}</strong>, অনুপস্থিত: <strong>{absentCount}</strong>
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setConfirmOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm cursor-pointer"
              >
                বাতিল
              </button>
              <button
                onClick={handleSubmit}
                className="px-4 py-2 rounded-lg bg-green-600 text-white text-sm font-medium cursor-pointer"
              >
                নিশ্চিত ও সংরক্ষণ করুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
