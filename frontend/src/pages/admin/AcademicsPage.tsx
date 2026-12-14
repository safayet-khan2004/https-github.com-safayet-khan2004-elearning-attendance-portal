import React, { useEffect, useState } from 'react';
import { Copy, Link2, Plus, Power, Trash2 } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useApp } from '../../context/AppContext';

export function AcademicsPage() {
  const { showToast } = useApp();
  const [tab, setTab] = useState<'courses' | 'batches' | 'labs'>('batches');
  const [courses, setCourses] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [labs, setLabs] = useState<any[]>([]);

  const [courseForm, setCourseForm] = useState({ name: '', duration: '৬ মাস', description: '' });
  const [labForm, setLabForm] = useState({ name: '', lab_number: '', capacity: 30 });
  const [batchForm, setBatchForm] = useState({
    name: '',
    max_students: '',
    lab_id: '',
    start_date: '',
  });

  const loadAll = async () => {
    try {
      const [c, b, l] = await Promise.all([
        apiFetch('/api/academics/courses'),
        apiFetch('/api/academics/batches'),
        apiFetch('/api/academics/labs'),
      ]);
      setCourses(c);
      setBatches(b);
      setLabs(l);
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/academics/courses', { method: 'POST', body: JSON.stringify(courseForm) });
      showToast('কোর্স তৈরি হয়েছে');
      setCourseForm({ name: '', duration: '৬ মাস', description: '' });
      loadAll();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const handleCreateLab = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/academics/labs', { method: 'POST', body: JSON.stringify(labForm) });
      showToast('ল্যাব তৈরি হয়েছে');
      setLabForm({ name: '', lab_number: '', capacity: 30 });
      loadAll();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const handleCreateBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/academics/batches', {
        method: 'POST',
        body: JSON.stringify({
          name: batchForm.name,
          max_students: batchForm.max_students ? Number(batchForm.max_students) : null,
          lab_id: batchForm.lab_id ? Number(batchForm.lab_id) : null,
          start_date: batchForm.start_date || null,
        }),
      });
      showToast('ব্যাচ এবং স্বতন্ত্র রেজিস্ট্রেশন লিংক তৈরি হয়েছে');
      setBatchForm({
        name: '',
        max_students: '',
        lab_id: '',
        start_date: '',
      });
      loadAll();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const copyRegLink = (slug: string) => {
    const url = `${window.location.origin}/register/${slug}`;
    navigator.clipboard.writeText(url);
    showToast(`লিংক কপি হয়েছে: /register/${slug}`);
  };

  const toggleLink = async (linkId: number) => {
    try {
      await apiFetch(`/api/academics/registration-links/${linkId}/toggle`, { method: 'PATCH' });
      showToast('রেজিস্ট্রেশন লিংকের অবস্থা পরিবর্তিত হয়েছে');
      loadAll();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const deleteItem = async (type: 'courses' | 'batches' | 'labs', id: number) => {
    if (!confirm('নিশ্চিতভাবে মুছে ফেলতে চান?')) return;
    try {
      await apiFetch(`/api/academics/${type}/${id}`, { method: 'DELETE' });
      showToast('সফলভাবে মুছে ফেলা হয়েছে');
      loadAll();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">কোর্স, ব্যাচ ও ল্যাব ব্যবস্থাপনা</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          কোর্স, ব্যাচ, কম্পিউটার ল্যাব এবং প্রতিটি ব্যাচের জন্য স্বতন্ত্র রেজিস্ট্রেশন লিংক পরিচালনা করুন
        </p>
      </div>

      <div className="flex gap-2">
        <button
          onClick={() => setTab('batches')}
          className={`px-4 py-2 rounded-lg text-sm font-medium cursor-pointer ${
            tab === 'batches' ? 'bg-green-600 text-white' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700'
          }`}
        >
          ব্যাচ ও নিবন্ধন লিংক ({batches.length})
        </button>
        <button
          onClick={() => setTab('courses')}
          className={`px-4 py-2 rounded-lg text-sm font-medium cursor-pointer ${
            tab === 'courses' ? 'bg-green-600 text-white' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700'
          }`}
        >
          কোর্স ({courses.length})
        </button>
        <button
          onClick={() => setTab('labs')}
          className={`px-4 py-2 rounded-lg text-sm font-medium cursor-pointer ${
            tab === 'labs' ? 'bg-green-600 text-white' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700'
          }`}
        >
          শ্রেণিকক্ষ / ল্যাব ({labs.length})
        </button>
      </div>

      {tab === 'batches' && (
        <div className="space-y-5">
          <form onSubmit={handleCreateBatch} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <h2 className="font-semibold text-base">নতুন ব্যাচ তৈরি করুন</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <input
                required
                placeholder="ব্যাচের নাম *"
                value={batchForm.name}
                onChange={(e) => setBatchForm({ ...batchForm, name: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
              <input
                type="number"
                min={1}
                placeholder="মোট শিক্ষার্থী (Total Student)"
                value={batchForm.max_students}
                onChange={(e) => setBatchForm({ ...batchForm, max_students: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
              <select
                value={batchForm.lab_id}
                onChange={(e) => setBatchForm({ ...batchForm, lab_id: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              >
                <option value="">ল্যাব নির্বাচন করুন</option>
                {labs.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
              <input
                type="date"
                title="ক্লাস শুরুর তারিখ"
                value={batchForm.start_date}
                onChange={(e) => setBatchForm({ ...batchForm, start_date: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
              <button type="submit" className="px-4 py-2 rounded-lg bg-green-600 hover:bg-green-700 text-white text-sm font-medium flex items-center justify-center gap-1 cursor-pointer">
                <Plus className="w-4 h-4" /> ব্যাচ তৈরি
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {batches.map((b) => (
              <div key={b.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold text-base">{b.name}</h3>
                    <p className="text-xs text-slate-500">{b.course_name} • {b.lab_name || 'ল্যাব নির্ধারিত নয়'} • শিক্ষার্থী: {b.total_students}</p>
                  </div>
                  <button onClick={() => deleteItem('batches', b.id)} className="text-red-500 p-1 cursor-pointer">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {b.registration_links?.map((ln: any) => (
                  <div key={ln.id} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 truncate">
                      <Link2 className="w-4 h-4 text-green-600 shrink-0" />
                      <span className="font-mono truncate">/register/{ln.slug}</span>
                      <span className="text-slate-500">({ln.registration_count} জন)</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => copyRegLink(ln.slug)}
                        className="px-2 py-1 rounded bg-green-600 text-white flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3 h-3" /> কপি
                      </button>
                      <button
                        onClick={() => toggleLink(ln.id)}
                        className={`px-2 py-1 rounded flex items-center gap-1 cursor-pointer ${
                          ln.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                        }`}
                      >
                        <Power className="w-3 h-3" /> {ln.is_active ? 'সক্রিয়' : 'বন্ধ'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'courses' && (
        <div className="space-y-5">
          <form onSubmit={handleCreateCourse} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              required
              placeholder="কোর্সের নাম *"
              value={courseForm.name}
              onChange={(e) => setCourseForm({ ...courseForm, name: e.target.value })}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
            <input
              placeholder="সময়কাল (যেমন: ৬ মাস)"
              value={courseForm.duration}
              onChange={(e) => setCourseForm({ ...courseForm, duration: e.target.value })}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
            <input
              placeholder="বিবরণ"
              value={courseForm.description}
              onChange={(e) => setCourseForm({ ...courseForm, description: e.target.value })}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
            <button type="submit" className="px-4 py-2 rounded-lg bg-green-600 text-white text-sm font-medium cursor-pointer">
              + কোর্স তৈরি
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {courses.map((c) => (
              <div key={c.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex justify-between items-start">
                <div>
                  <h3 className="font-bold">{c.name}</h3>
                  <p className="text-xs text-slate-500 mt-1">{c.description}</p>
                  <div className="text-xs text-green-600 mt-2">সময়কাল: {c.duration} • ব্যাচ: {c.total_batches} • শিক্ষার্থী: {c.total_students}</div>
                </div>
                <button onClick={() => deleteItem('courses', c.id)} className="text-red-500 p-1 cursor-pointer">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'labs' && (
        <div className="space-y-5">
          <form onSubmit={handleCreateLab} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              required
              placeholder="ল্যাবের নাম *"
              value={labForm.name}
              onChange={(e) => setLabForm({ ...labForm, name: e.target.value })}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
            <input
              required
              placeholder="ল্যাব নম্বর (LAB-103) *"
              value={labForm.lab_number}
              onChange={(e) => setLabForm({ ...labForm, lab_number: e.target.value })}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
            <input
              type="number"
              placeholder="ধারণক্ষমতা"
              value={labForm.capacity}
              onChange={(e) => setLabForm({ ...labForm, capacity: Number(e.target.value) })}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
            <button type="submit" className="px-4 py-2 rounded-lg bg-green-600 text-white text-sm font-medium cursor-pointer">
              + ল্যাব তৈরি
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {labs.map((l) => (
              <div key={l.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex justify-between items-start">
                <div>
                  <h3 className="font-bold">{l.name} ({l.lab_number})</h3>
                  <p className="text-xs text-slate-500 mt-1">ধারণক্ষমতা: {l.capacity} জন • বর্তমান শিক্ষার্থী: {l.total_students} জন</p>
                </div>
                <button onClick={() => deleteItem('labs', l.id)} className="text-red-500 p-1 cursor-pointer">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
