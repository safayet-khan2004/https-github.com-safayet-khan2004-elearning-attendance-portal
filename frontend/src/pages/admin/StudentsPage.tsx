import React, { useEffect, useState } from 'react';
import { ArrowRightLeft, Check, Eye, Plus, Search, Trash2, UserCheck, UserX, X } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useApp } from '../../context/AppContext';

export function StudentsPage() {
  const { showToast } = useApp();
  const [students, setStudents] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [labs, setLabs] = useState<any[]>([]);

  const [tab, setTab] = useState<'all' | 'pending'>('all');
  const [search, setSearch] = useState('');
  const [courseFilter, setCourseFilter] = useState('');
  const [batchFilter, setBatchFilter] = useState('');

  const [addOpen, setAddOpen] = useState(false);
  const [profileData, setProfileData] = useState<any>(null);
  const [transferTarget, setTransferTarget] = useState<any>(null);
  const [transferBatchId, setTransferBatchId] = useState('');
  const [transferLabId, setTransferLabId] = useState('');
  const [transferNote, setTransferNote] = useState('');

  const [newForm, setNewForm] = useState({
    full_name: '',
    phone: '',
    email: '',
    gender: 'Male',
    present_address: '',
    emergency_contact: '',
    batch_id: '',
    lab_id: '',
    password: 'Student@123',
  });

  const loadAll = async () => {
    try {
      const q = new URLSearchParams();
      if (search) q.set('search', search);
      if (courseFilter) q.set('course_id', courseFilter);
      if (batchFilter) q.set('batch_id', batchFilter);
      if (tab === 'pending') q.set('approval_status', 'pending');

      const [st, c, b, l] = await Promise.all([
        apiFetch(`/api/students?${q.toString()}`),
        apiFetch('/api/academics/courses'),
        apiFetch('/api/academics/batches'),
        apiFetch('/api/academics/labs'),
      ]);
      setStudents(st);
      setCourses(c);
      setBatches(b);
      setLabs(l);
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  useEffect(() => {
    loadAll();
  }, [tab, search, courseFilter, batchFilter]);

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/students', {
        method: 'POST',
        body: JSON.stringify({
          ...newForm,
          batch_id: newForm.batch_id ? Number(newForm.batch_id) : null,
          lab_id: newForm.lab_id ? Number(newForm.lab_id) : null,
        }),
      });
      showToast('নতুন শিক্ষার্থী যোগ করা হয়েছে');
      setAddOpen(false);
      setNewForm({
        full_name: '',
        phone: '',
        email: '',
        gender: 'Male',
        present_address: '',
        emergency_contact: '',
        batch_id: '',
        lab_id: '',
        password: 'Student@123',
      });
      loadAll();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const handleApprove = async (id: number) => {
    try {
      await apiFetch(`/api/students/${id}/approve`, { method: 'POST' });
      showToast('নিবন্ধন অনুমোদিত হয়েছে');
      loadAll();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const handleReject = async (id: number) => {
    try {
      await apiFetch(`/api/students/${id}/reject`, { method: 'POST' });
      showToast('নিবন্ধন বাতিল করা হয়েছে');
      loadAll();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const handleToggleStatus = async (id: number) => {
    try {
      await apiFetch(`/api/students/${id}/toggle-status`, { method: 'PATCH' });
      showToast('অ্যাকাউন্ট স্ট্যাটাস পরিবর্তিত হয়েছে');
      loadAll();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const handleViewProfile = async (id: number) => {
    try {
      const data = await apiFetch(`/api/students/${id}`);
      setProfileData(data);
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch(`/api/students/${transferTarget.id}/transfer`, {
        method: 'POST',
        body: JSON.stringify({
          batch_id: transferBatchId ? Number(transferBatchId) : null,
          lab_id: transferLabId ? Number(transferLabId) : null,
          note: transferNote,
        }),
      });
      showToast('শিক্ষার্থী স্থানান্তর সম্পন্ন হয়েছে');
      setTransferTarget(null);
      loadAll();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('আপনি কি নিশ্চিতভাবে এই শিক্ষার্থীকে মুছে ফেলতে চান?')) return;
    try {
      await apiFetch(`/api/students/${id}`, { method: 'DELETE' });
      showToast('শিক্ষার্থী মুছে ফেলা হয়েছে');
      loadAll();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">শিক্ষার্থী ব্যবস্থাপনা</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            সকল শিক্ষার্থীর তথ্য, অনুমোদন, ব্যাচ ও ল্যাব স্থানান্তর পরিচালনা করুন
          </p>
        </div>

        <button
          onClick={() => setAddOpen(true)}
          className="px-4 py-2 rounded-lg bg-green-600 hover:bg-green-700 text-white text-sm font-medium flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> নতুন শিক্ষার্থী যোগ
        </button>
      </div>

      {/* Tabs & Filters */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex gap-2">
          <button
            onClick={() => setTab('all')}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium cursor-pointer ${
              tab === 'all' ? 'bg-green-600 text-white' : 'bg-slate-100 dark:bg-slate-800'
            }`}
          >
            সকল শিক্ষার্থী
          </button>
          <button
            onClick={() => setTab('pending')}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium cursor-pointer ${
              tab === 'pending' ? 'bg-amber-600 text-white' : 'bg-slate-100 dark:bg-slate-800'
            }`}
          >
            অপেক্ষমাণ নিবন্ধন (Pending)
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="নাম, আইডি, ফোন বা ইমেইল..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
          </div>
          <select
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          >
            <option value="">সকল কোর্স</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <select
            value={batchFilter}
            onChange={(e) => setBatchFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          >
            <option value="">সকল ব্যাচ</option>
            {batches.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-left text-xs text-slate-500">
            <tr>
              <th className="px-4 py-3">আইডি</th>
              <th className="px-4 py-3">নাম ও ফোন</th>
              <th className="px-4 py-3">কোর্স ও ব্যাচ</th>
              <th className="px-4 py-3">ল্যাব</th>
              <th className="px-4 py-3">অবস্থা</th>
              <th className="px-4 py-3 text-right">অ্যাকশন</th>
            </tr>
          </thead>
          <tbody>
            {students.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  কোনো শিক্ষার্থী পাওয়া যায়নি
                </td>
              </tr>
            ) : (
              students.map((s) => (
                <tr key={s.id} className="border-b border-slate-100 dark:border-slate-800/60">
                  <td className="px-4 py-3 font-mono text-xs">{s.student_code}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium">{s.full_name}</div>
                    <div className="text-xs text-slate-500">{s.phone}</div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <div className="font-medium">{s.batch_name || '—'}</div>
                    <div className="text-slate-500">{s.course_name || '—'}</div>
                  </td>
                  <td className="px-4 py-3 text-xs">{s.lab_name || '—'}</td>
                  <td className="px-4 py-3">
                    {s.approval_status === 'pending' ? (
                      <span className="px-2 py-0.5 rounded-full text-xs bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
                        অপেক্ষমাণ
                      </span>
                    ) : s.approval_status === 'rejected' ? (
                      <span className="px-2 py-0.5 rounded-full text-xs bg-red-100 text-red-700">বাতিল</span>
                    ) : (
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs ${
                          s.account_status === 'active'
                            ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {s.account_status === 'active' ? 'সক্রিয়' : 'নিষ্ক্রিয়'}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right space-x-1 whitespace-nowrap">
                    {s.approval_status === 'pending' && (
                      <>
                        <button
                          onClick={() => handleApprove(s.id)}
                          title="অনুমোদন"
                          className="p-1.5 rounded bg-green-50 text-green-600 hover:bg-green-100 cursor-pointer"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleReject(s.id)}
                          title="বাতিল"
                          className="p-1.5 rounded bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </>
                    )}
                    <button
                      onClick={() => handleViewProfile(s.id)}
                      title="প্রোফাইল দেখুন"
                      className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => {
                        setTransferTarget(s);
                        setTransferBatchId(s.batch_id ? String(s.batch_id) : '');
                        setTransferLabId(s.lab_id ? String(s.lab_id) : '');
                      }}
                      title="ব্যাচ / ল্যাব স্থানান্তর"
                      className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-green-600 cursor-pointer"
                    >
                      <ArrowRightLeft className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleToggleStatus(s.id)}
                      title="সক্রিয়/নিষ্ক্রিয়"
                      className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-amber-600 cursor-pointer"
                    >
                      {s.account_status === 'active' ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
                    </button>
                    <button
                      onClick={() => handleDelete(s.id)}
                      title="মুছুন"
                      className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Add Student Modal */}
      {addOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-lg w-full p-6">
            <h3 className="text-lg font-bold mb-4">নতুন শিক্ষার্থী যোগ করুন</h3>
            <form onSubmit={handleAddStudent} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  placeholder="পূর্ণ নাম *"
                  value={newForm.full_name}
                  onChange={(e) => setNewForm({ ...newForm, full_name: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                />
                <input
                  required
                  placeholder="ফোন নম্বর *"
                  value={newForm.phone}
                  onChange={(e) => setNewForm({ ...newForm, phone: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="email"
                  placeholder="ইমেইল"
                  value={newForm.email}
                  onChange={(e) => setNewForm({ ...newForm, email: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                />
                <select
                  value={newForm.batch_id}
                  onChange={(e) => setNewForm({ ...newForm, batch_id: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                >
                  <option value="">ব্যাচ নির্বাচন করুন</option>
                  {batches.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={newForm.lab_id}
                  onChange={(e) => setNewForm({ ...newForm, lab_id: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                >
                  <option value="">ল্যাব নির্বাচন করুন</option>
                  {labs.map((l) => (
                    <option key={l.id} value={l.id}>{l.name}</option>
                  ))}
                </select>
                <input
                  placeholder="ঠিকানা"
                  value={newForm.present_address}
                  onChange={(e) => setNewForm({ ...newForm, present_address: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setAddOpen(false)} className="px-4 py-2 rounded-lg border text-sm cursor-pointer">
                  বাতিল
                </button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-green-600 text-white text-sm font-medium cursor-pointer">
                  সংরক্ষণ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Profile Modal */}
      {profileData && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">{profileData.full_name}</h3>
              <button onClick={() => setProfileData(null)} className="p-1 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div><span className="text-slate-500">আইডি:</span> {profileData.student_code}</div>
              <div><span className="text-slate-500">ফোন:</span> {profileData.phone}</div>
              <div><span className="text-slate-500">কোর্স:</span> {profileData.course_name || '—'}</div>
              <div><span className="text-slate-500">ব্যাচ:</span> {profileData.batch_name || '—'}</div>
              <div><span className="text-slate-500">ল্যাব:</span> {profileData.lab_name || '—'}</div>
              <div><span className="text-slate-500">ঠিকানা:</span> {profileData.present_address || '—'}</div>
            </div>
            <div className="p-3 rounded-lg bg-green-50 dark:bg-green-950/30 border border-green-100 dark:border-green-900 grid grid-cols-4 text-center text-xs">
              <div>
                <div className="text-slate-500">মোট</div>
                <div className="text-base font-bold">{profileData.attendance_summary.total_sessions}</div>
              </div>
              <div>
                <div className="text-green-600">উপস্থিত</div>
                <div className="text-base font-bold text-green-600">{profileData.attendance_summary.present}</div>
              </div>
              <div>
                <div className="text-amber-600">দেরি</div>
                <div className="text-base font-bold text-amber-600">{profileData.attendance_summary.late}</div>
              </div>
              <div>
                <div className="text-green-700">হার</div>
                <div className="text-base font-bold text-green-700">{profileData.attendance_summary.percentage}%</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Transfer Modal */}
      {transferTarget && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-bold">ব্যাচ / ল্যাব স্থানান্তর ({transferTarget.full_name})</h3>
            <form onSubmit={handleTransfer} className="space-y-3">
              <div>
                <label className="block text-xs text-slate-500 mb-1">নতুন ব্যাচ</label>
                <select
                  value={transferBatchId}
                  onChange={(e) => setTransferBatchId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                >
                  <option value="">অপরিবর্তিত</option>
                  {batches.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">নতুন ল্যাব</label>
                <select
                  value={transferLabId}
                  onChange={(e) => setTransferLabId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                >
                  <option value="">অপরিবর্তিত</option>
                  {labs.map((l) => (
                    <option key={l.id} value={l.id}>{l.name}</option>
                  ))}
                </select>
              </div>
              <input
                placeholder="স্থানান্তরের নোট (ঐচ্ছিক)"
                value={transferNote}
                onChange={(e) => setTransferNote(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setTransferTarget(null)} className="px-4 py-2 rounded-lg border text-sm cursor-pointer">
                  বাতিল
                </button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-green-600 text-white text-sm cursor-pointer">
                  স্থানান্তর করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
