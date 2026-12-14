import React, { useEffect, useState } from 'react';
import { BarChart3, Download, FileSpreadsheet, RefreshCw, Upload } from 'lucide-react';
import { apiFetch, downloadFile } from '../../lib/api';
import { useApp } from '../../context/AppContext';

export function ReportsAndDataPage() {
  const { showToast } = useApp();
  const [tab, setTab] = useState<'analytics' | 'import' | 'sheets'>('analytics');

  // Analytics
  const [analytics, setAnalytics] = useState<any>(null);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Import
  const [preview, setPreview] = useState<any>(null);
  const [batches, setBatches] = useState<any[]>([]);
  const [importBatchId, setImportBatchId] = useState('');

  // Google Sheets
  const [gsData, setGsData] = useState<any>({ configs: [], sync_logs: [] });
  const [gsForm, setGsForm] = useState({
    google_account_email: 'admin@school.local',
    spreadsheet_id: '',
    spreadsheet_name: 'Student Master Sheet',
    sheet_tab: 'Students',
    auto_sync: false,
    conflict_policy: 'manual_review',
  });

  const loadAnalytics = () => {
    const q = new URLSearchParams();
    if (dateFrom) q.set('date_from', dateFrom);
    if (dateTo) q.set('date_to', dateTo);
    apiFetch(`/api/reports/analytics?${q.toString()}`)
      .then(setAnalytics)
      .catch((e) => showToast(e.message, 'error'));
  };

  const loadSheets = () => {
    apiFetch('/api/data/google-sheets/configs')
      .then(setGsData)
      .catch((e) => showToast(e.message, 'error'));
  };

  useEffect(() => {
    loadAnalytics();
    loadSheets();
    apiFetch('/api/academics/batches').then(setBatches).catch(() => {});
  }, []);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await apiFetch('/api/data/import/preview', { method: 'POST', body: fd });
      setPreview(res);
      showToast(`প্রিভিউ প্রস্তুত: ${res.valid_count} টি সঠিক, ${res.error_count} টি ত্রুটি`);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleConfirmImport = async () => {
    if (!preview?.valid_rows?.length) return;
    try {
      const rows = preview.valid_rows.map((r: any) => ({
        ...r,
        batch_id: importBatchId ? Number(importBatchId) : null,
      }));
      const res = await apiFetch<{ message: string }>('/api/data/import/confirm', {
        method: 'POST',
        body: JSON.stringify({ rows }),
      });
      showToast(res.message);
      setPreview(null);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleSaveGsConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/data/google-sheets/configs', {
        method: 'POST',
        body: JSON.stringify(gsForm),
      });
      showToast('Google Spreadsheet সংযুক্ত হয়েছে');
      setGsForm({ ...gsForm, spreadsheet_id: '' });
      loadSheets();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleSync = async (configId: number, direction: string) => {
    try {
      const res = await apiFetch<{ message: string }>('/api/data/google-sheets/sync', {
        method: 'POST',
        body: JSON.stringify({ config_id: configId, direction }),
      });
      showToast(res.message);
      loadSheets();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">রিপোর্ট, অ্যানালিটিক্স ও ডাটা সিঙ্ক</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            CSV, Excel, PDF এক্সপোর্ট, বাল্ক ইমপোর্ট এবং Google Sheets টু-ওয়ে সিঙ্ক্রোনাইজেশন
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setTab('analytics')}
            className={`px-3.5 py-2 rounded-lg text-sm font-medium cursor-pointer ${
              tab === 'analytics' ? 'bg-green-600 text-white' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700'
            }`}
          >
            রিপোর্ট ও এক্সপোর্ট
          </button>
          <button
            onClick={() => setTab('import')}
            className={`px-3.5 py-2 rounded-lg text-sm font-medium cursor-pointer ${
              tab === 'import' ? 'bg-green-600 text-white' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700'
            }`}
          >
            CSV / Excel ইমপোর্ট
          </button>
          <button
            onClick={() => setTab('sheets')}
            className={`px-3.5 py-2 rounded-lg text-sm font-medium cursor-pointer ${
              tab === 'sheets' ? 'bg-green-600 text-white' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700'
            }`}
          >
            Google Sheets সিঙ্ক
          </button>
        </div>
      </div>

      {tab === 'analytics' && (
        <div className="space-y-5">
          {/* Export Buttons */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
              <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
              <button onClick={loadAnalytics} className="px-3.5 py-1.5 rounded-lg bg-green-600 text-white text-sm cursor-pointer">
                ফিল্টার
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <button onClick={() => downloadFile('/api/data/export/students?format=csv', 'students.csv')} className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium flex items-center gap-1 cursor-pointer">
                <Download className="w-3.5 h-3.5" /> শিক্ষার্থী CSV
              </button>
              <button onClick={() => downloadFile('/api/data/export/students?format=xlsx', 'students.xlsx')} className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium flex items-center gap-1 cursor-pointer">
                <FileSpreadsheet className="w-3.5 h-3.5 text-green-600" /> শিক্ষার্থী Excel
              </button>
              <button onClick={() => downloadFile('/api/data/export/attendance?format=xlsx', 'attendance.xlsx')} className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium flex items-center gap-1 cursor-pointer">
                <FileSpreadsheet className="w-3.5 h-3.5 text-green-600" /> উপস্থিতি Excel
              </button>
              <button onClick={() => downloadFile('/api/data/export/attendance?format=pdf', 'attendance.pdf')} className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium flex items-center gap-1 cursor-pointer">
                <Download className="w-3.5 h-3.5 text-red-600" /> উপস্থিতি PDF
              </button>
            </div>
          </div>

          {analytics && (
            <>
              {/* Visual Trend Bar */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                <h2 className="font-semibold mb-4 flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-green-600" /> দৈনিক উপস্থিতি ট্রেন্ড
                </h2>
                {analytics.daily_trend.length === 0 ? (
                  <p className="text-sm text-slate-500">পর্যাপ্ত ডাটা নেই</p>
                ) : (
                  <div className="space-y-2.5">
                    {analytics.daily_trend.slice(-10).map((d: any) => {
                      const total = d.present + d.late + d.absent || 1;
                      const pPct = Math.round(((d.present + d.late) / total) * 100);
                      return (
                        <div key={d.date} className="grid grid-cols-12 items-center gap-3 text-xs">
                          <div className="col-span-3 sm:col-span-2 font-mono">{d.date}</div>
                          <div className="col-span-6 sm:col-span-8 bg-slate-100 dark:bg-slate-800 rounded-full h-3 overflow-hidden">
                            <div className="bg-green-600 h-full rounded-full" style={{ width: `${pPct}%` }} />
                          </div>
                          <div className="col-span-3 sm:col-span-2 text-right font-semibold">
                            {pPct}% ({d.present + d.late}/{total})
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Highest vs Lowest */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                  <h3 className="font-semibold mb-3 text-green-700 dark:text-green-400">সর্বোচ্চ উপস্থিতি</h3>
                  <div className="space-y-2 text-sm">
                    {analytics.highest_attendance.map((s: any) => (
                      <div key={s.student_id} className="flex justify-between p-2 rounded bg-slate-50 dark:bg-slate-800/60">
                        <span>{s.full_name} ({s.student_code})</span>
                        <span className="font-bold text-green-600">{s.percentage}%</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                  <h3 className="font-semibold mb-3 text-amber-600">সর্বনিম্ন উপস্থিতি</h3>
                  <div className="space-y-2 text-sm">
                    {analytics.lowest_attendance.map((s: any) => (
                      <div key={s.student_id} className="flex justify-between p-2 rounded bg-slate-50 dark:bg-slate-800/60">
                        <span>{s.full_name} ({s.student_code})</span>
                        <span className="font-bold text-red-600">{s.percentage}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {tab === 'import' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="font-bold text-lg flex items-center gap-2">
            <Upload className="w-5 h-5 text-green-600" /> CSV বা Excel (XLSX) থেকে শিক্ষার্থী ইমপোর্ট
          </h2>
          <p className="text-xs text-slate-500">
            কলামের নাম: <code>full_name, phone, email, gender, present_address, emergency_contact</code>
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <input type="file" accept=".csv,.xlsx" onChange={handleFileUpload} className="text-sm" />
            <select
              value={importBatchId}
              onChange={(e) => setImportBatchId(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            >
              <option value="">ব্যাচ নির্বাচন (ঐচ্ছিক)</option>
              {batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>

          {preview && (
            <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
              <div className="text-sm font-medium">
                মোট সারি: {preview.total_rows} | সঠিক: <span className="text-green-600">{preview.valid_count}</span> | ত্রুটি: <span className="text-red-600">{preview.error_count}</span>
              </div>
              {preview.errors.length > 0 && (
                <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300 space-y-1">
                  {preview.errors.map((er: any) => (
                    <div key={er.row}>সারি #{er.row} ({er.full_name || 'N/A'}): {er.errors.join(', ')}</div>
                  ))}
                </div>
              )}
              {preview.valid_count > 0 && (
                <button onClick={handleConfirmImport} className="px-5 py-2 rounded-lg bg-green-600 text-white text-sm font-medium cursor-pointer">
                  {preview.valid_count} জন শিক্ষার্থী নিশ্চিত ও ইমপোর্ট করুন
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {tab === 'sheets' && (
        <div className="space-y-5">
          <form onSubmit={handleSaveGsConfig} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <h2 className="font-bold text-base">Google Spreadsheet সংযুক্ত করুন</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                required
                placeholder="Google Account Email"
                value={gsForm.google_account_email}
                onChange={(e) => setGsForm({ ...gsForm, google_account_email: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
              <input
                required
                placeholder="Spreadsheet ID *"
                value={gsForm.spreadsheet_id}
                onChange={(e) => setGsForm({ ...gsForm, spreadsheet_id: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
              <input
                required
                placeholder="Spreadsheet Name"
                value={gsForm.spreadsheet_name}
                onChange={(e) => setGsForm({ ...gsForm, spreadsheet_name: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <select
                value={gsForm.conflict_policy}
                onChange={(e) => setGsForm({ ...gsForm, conflict_policy: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              >
                <option value="manual_review">Conflict Policy: Admin Review</option>
                <option value="website_wins">Website Wins</option>
                <option value="sheets_wins">Google Sheets Wins</option>
              </select>
              <button type="submit" className="px-4 py-2 rounded-lg bg-green-600 text-white text-sm font-medium cursor-pointer">
                সংযুক্ত করুন
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {gsData.configs.map((c: any) => (
              <div key={c.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-bold">{c.spreadsheet_name}</h3>
                    <p className="text-xs text-slate-500">{c.google_account_email} • ID: {c.spreadsheet_id}</p>
                    <p className="text-xs text-green-600 mt-1">
                      সর্বশেষ সিঙ্ক: {c.last_sync_at ? new Date(c.last_sync_at).toLocaleString() : 'এখনো হয়নি'}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => handleSync(c.id, 'two_way')} className="px-3 py-1.5 rounded-lg bg-green-600 text-white text-xs flex items-center gap-1 cursor-pointer">
                    <RefreshCw className="w-3.5 h-3.5" /> Two-way Sync
                  </button>
                  <button onClick={() => handleSync(c.id, 'export')} className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs cursor-pointer">
                    Sheets-এ পাঠান
                  </button>
                  <button onClick={() => handleSync(c.id, 'import')} className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs cursor-pointer">
                    Sheets থেকে আনুন
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
