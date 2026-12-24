import React, { useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import api from '../services/api';
import { AlertBanner, SELECT_CLASS } from './ui/Primitives';

export default function VerifiedExport() {
  const [fromDate, setFrom] = useState('');
  const [toDate, setTo] = useState('');
  const [format, setFormat] = useState('xlsx');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  async function download(event) {
    event.preventDefault();
    if (busy) return;
    if (!fromDate || !toDate || fromDate > toDate) {
      setNotice({ type: 'error', message: 'Select both dates. From Date must be on or before To Date.' });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const { data, headers } = await api.get('/admin/export-verified-alumni', {
        params: { fromDate, toDate, format }, responseType: 'blob', withCredentials: true
      });
      const mime = format === 'csv' ? 'text/csv' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      if (!data.size || !data.type.startsWith(mime)) throw new Error('Unexpected download response.');
      const url = URL.createObjectURL(data);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'verified-alumni_' + fromDate + '_to_' + toDate + '.' + format;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      const count = headers['x-export-count'];
      setNotice({ type: 'success', message: count ? 'Download started. Records exported: ' + count : 'Verified sheet download started.' });
    } catch (error) {
      let payload = error.response?.data;
      if (payload instanceof Blob) {
        try { payload = JSON.parse(await payload.text()); } catch { payload = null; }
      }
      setNotice({ type: 'error', message: payload?.message || 'Unable to download the verified sheet. Please retry.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#151D2F]">
      <h2 className="font-bold text-slate-900 dark:text-white">Export Verified Alumni Sheet</h2>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Admin approvals only. Both dates are inclusive, in India Standard Time.</p>
      <form onSubmit={download} className="mt-4 flex flex-wrap items-end gap-3 text-xs font-semibold text-slate-700 dark:text-slate-200">
        <label className="grid flex-1 gap-1.5">From Date
          <input type="date" className={SELECT_CLASS} value={fromDate} disabled={busy} onChange={e => setFrom(e.target.value)} />
        </label>
        <label className="grid flex-1 gap-1.5">To Date
          <input type="date" className={SELECT_CLASS} value={toDate} disabled={busy} onChange={e => setTo(e.target.value)} />
        </label>
        <label className="grid max-w-full gap-1.5">Format
          <select className={SELECT_CLASS} disabled={busy} value={format} onChange={e => setFormat(e.target.value)}>
            <option value="xlsx">.xlsx (Google Sheets / Excel)</option>
            <option value="csv">.csv (Google Sheets Import)</option>
          </select>
        </label>
        <button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-[#7C3AED] px-4 py-3 text-white hover:bg-violet-700 disabled:opacity-60">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
          {busy ? 'Generating...' : 'Download Verified Sheet'}
        </button>
      </form>
      {notice && <div role="status" className="fixed right-4 top-5 z-50 max-w-sm">
        <AlertBanner {...notice} onClose={() => setNotice(null)} />
      </div>}
    </section>
  );
}
