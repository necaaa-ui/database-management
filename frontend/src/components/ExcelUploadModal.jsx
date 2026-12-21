import React, { useState } from 'react';
import { X, Upload, FileSpreadsheet, CheckCircle2, AlertCircle, Eye, AlertTriangle, Layers, ChevronDown, ChevronUp, Copy, Check, Filter } from 'lucide-react';
import * as XLSX from 'xlsx';
import api from '../services/api';

const ExcelUploadModal = ({ isOpen, onClose, onRefresh }) => {
  const [file, setFile] = useState(null);
  const [previewRows, setPreviewRows] = useState([]);
  const [sheetNames, setSheetNames] = useState([]);
  const [loading, setLoading] = useState(false);
  const [uploadResult, setUploadResult] = useState(null);
  const [showDuplicateAudit, setShowDuplicateAudit] = useState(true);
  const [auditFilter, setAuditFilter] = useState('ALL'); // 'ALL' | 'IN_FILE' | 'DB_UPDATED' | 'FAILED'

  if (!isOpen) return null;

  const formatPreviewCell = (cell, headerName = '') => {
    if (cell === undefined || cell === null || cell === '') return '';
    if (cell instanceof Date && !isNaN(cell.getTime())) {
      const y = cell.getFullYear();
      const m = String(cell.getMonth() + 1).padStart(2, '0');
      const d = String(cell.getDate()).padStart(2, '0');
      return `${d}-${m}-${y}`;
    }
    const normHdr = String(headerName || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const isDateCol = normHdr.includes('dateofbirth') || normHdr === 'dob' || normHdr.includes('birthdate') || normHdr.includes('updatedon') || normHdr.includes('date');
    if (isDateCol && typeof cell === 'number' && cell > 1000 && cell < 100000 && XLSX.SSF?.parse_date_code) {
      const parsed = XLSX.SSF.parse_date_code(cell);
      if (parsed && parsed.y && parsed.m && parsed.d) {
        return `${String(parsed.d).padStart(2, '0')}-${String(parsed.m).padStart(2, '0')}-${parsed.y}`;
      }
    }
    return String(cell).trim();
  };

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      setFile(selectedFile);
      setUploadResult(null);

      // Parse preview
      const reader = new FileReader();
      reader.onload = (evt) => {
        try {
          const bstr = evt.target.result;
          const wb = XLSX.read(bstr, { type: 'binary', cellDates: true });
          const allSheets = wb.SheetNames || [];
          setSheetNames(allSheets);

          const summarySheetRegex = /^(to\s*print|print|summary|overview|report|dataset\s*info)$/i;
          const alumniSheetRegex = /(alumni|graduated|alumni_data|alumni_master|cse|it|ece|eee|mech|civil|aids)/i;
          const nonSummarySheets = allSheets.filter((s) => !summarySheetRegex.test(s.trim()));
          const targetSheet =
            nonSummarySheets.find((s) => alumniSheetRegex.test(s)) ||
            nonSummarySheets[0] ||
            allSheets[0];

          const ws = wb.Sheets[targetSheet];
          const rawRows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });

          // Auto-detect header row in first 10 rows just like backend
          let headerIdx = 0;
          const coreKw = ['name', 'alumniname', 'fullname', 'email', 'emailid', 'phone', 'mobile', 'mobilephoneno'];
          for (let i = 0; i < Math.min(10, rawRows.length); i++) {
            const norms = (rawRows[i] || []).map((c) => String(c || '').toLowerCase().replace(/[^a-z0-9]/g, ''));
            const hits = norms.filter((n) => coreKw.includes(n)).length;
            if (hits >= 2) {
              headerIdx = i;
              break;
            }
          }

          const headers = (rawRows[headerIdx] || []).map((h) => String(h || '').trim());
          const colCount = headers.length;
          const nonEmptyDataRows = rawRows
            .slice(headerIdx + 1)
            .filter((r) => Array.isArray(r) && r.some((v) => v !== undefined && v !== null && String(v).trim() !== ''))
            .slice(0, 5)
            .map((r) => Array.from({ length: colCount }, (_, cIdx) => formatPreviewCell(r[cIdx], headers[cIdx])));

          setPreviewRows([headers, ...nonEmptyDataRows]);
        } catch (err) {
          console.error('Error parsing preview:', err);
        }
      };
      reader.readAsBinaryString(selectedFile);
    }
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!file) return;

    setLoading(true);
    setUploadResult(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      let response;
      try {
        response = await api.post('/admin/upload-master', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
      } catch (err1) {
        if (err1.response && err1.response.status === 404) {
          response = await api.post('/admin/upload-master-sheet', formData, {
            headers: { 'Content-Type': 'multipart/form-data' }
          });
        } else {
          throw err1;
        }
      }

      setAuditFilter('ALL');
      setUploadResult({ success: true, ...response.data });
      setLoading(false);
      if (onRefresh) onRefresh();
    } catch (error) {
      setLoading(false);
      const errData = error.response?.data || {};
      const errText = errData.message || 'Error executing Master Sheet ingestion';
      const details = errData.details || null;
      setAuditFilter('ALL');
      setUploadResult({
        success: false,
        message: errText,
        details,
        totalRows: errData.totalRows ?? errData.stats?.totalRows ?? 0,
        inserted: errData.inserted ?? 0,
        updated: errData.updated ?? 0,
        inFileDuplicates: errData.inFileDuplicates ?? 0,
        failed: errData.failed ?? errData.stats?.failedCount ?? 0,
        auditDetails: errData.auditDetails || {
          inFile: [],
          database: [],
          failed: errData.invalidRows || details?.validationErrors || []
        },
        detectedHeaders: errData.detectedHeaders || details?.detectedHeaders || [],
        invalidRows: errData.invalidRows || details?.validationErrors || []
      });
    }
  };

  const summaryCounts = {
    totalRows: uploadResult?.totalRows ?? uploadResult?.stats?.totalRows ?? uploadResult?.summary?.totalRowsScanned ?? 0,
    inserted: uploadResult?.inserted ?? uploadResult?.stats?.insertedCount ?? uploadResult?.summary?.insertedCount ?? 0,
    updated: uploadResult?.updated ?? uploadResult?.stats?.updatedCount ?? uploadResult?.summary?.updatedCount ?? 0,
    skipped: uploadResult?.inFileDuplicates ?? uploadResult?.stats?.inFileDuplicates ?? uploadResult?.summary?.inFileDuplicates ?? 0,
    failed: uploadResult?.failed ?? uploadResult?.stats?.failedCount ?? uploadResult?.summary?.failedCount ?? 0
  };

  const inFileList = (uploadResult?.auditDetails?.inFile || []).map((item) => ({
    ...item,
    _bucket: 'IN_FILE',
    alumniName: item.alumniName || item.name || 'Unknown',
    identityKey: item.identityKey || item.identifier || '—'
  }));
  const dbUpdatedList = (uploadResult?.auditDetails?.database || []).map((item) => ({
    ...item,
    _bucket: 'DB_UPDATED',
    alumniName: item.alumniName || item.name || 'Unknown',
    identityKey: item.identityKey || item.identifier || '—'
  }));
  const failedList = (uploadResult?.auditDetails?.failed || uploadResult?.invalidRows || []).map((item) => ({
    ...item,
    _bucket: 'FAILED',
    alumniName: item.alumniName || item.name || 'Unknown',
    identityKey: item.identityKey || item.email || '—'
  }));

  const combinedAuditRows = [...inFileList, ...dbUpdatedList, ...failedList].sort((a, b) => (a.row || 0) - (b.row || 0));
  const filteredAuditRows = combinedAuditRows.filter((item) => {
    if (auditFilter === 'ALL') return true;
    return item._bucket === auditFilter;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/70 backdrop-blur-sm animate-fade-in">
      <div className="bg-white dark:bg-[#151D2F] w-full max-w-4xl rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#1E293B]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-purple-100 dark:bg-purple-950/80 text-[#7C3AED] dark:text-purple-400">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Master Sheet Deduplication & Ingestion Pipeline</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">In-file pre-processing, bulk database cross-checking, and non-destructive upserts</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          
          {/* Result Summary Modal / Banner */}
          {uploadResult && (
            <div className={`p-5 rounded-2xl border text-xs font-semibold space-y-4 ${
              uploadResult.success 
                ? 'bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200 border-emerald-300 dark:border-emerald-800' 
                : 'bg-rose-50/70 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200 border-rose-300 dark:border-rose-800'
            }`}>
              <div className="flex items-center justify-between font-bold text-sm">
                <div className="flex items-center gap-2">
                  {uploadResult.success ? <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" /> : <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />}
                  <span>{uploadResult.message}</span>
                </div>
                {(uploadResult.sheetName || uploadResult.summary?.targetSheetName) && (
                  <span className="px-2.5 py-1 rounded-full bg-white dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 text-[11px] font-mono text-slate-700 dark:text-slate-300">
                    Sheet: {uploadResult.sheetName || uploadResult.summary?.targetSheetName}
                  </span>
                )}
              </div>

              {/* 5 Clear, Non-Overlapping Ingestion Metric Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 font-mono">
                <div className="bg-white dark:bg-[#1E293B] p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-center shadow-sm">
                  <span className="text-slate-500 dark:text-slate-400 text-[10px] uppercase font-bold tracking-wider block mb-0.5">Total Rows</span>
                  <span className="text-slate-900 dark:text-white font-extrabold text-base tabular-nums">{summaryCounts.totalRows}</span>
                </div>

                <div className="bg-emerald-50/80 dark:bg-emerald-950/50 p-3 rounded-xl border border-emerald-200 dark:border-emerald-800/80 text-center shadow-sm">
                  <span className="text-emerald-700 dark:text-emerald-400 text-[10px] uppercase font-bold tracking-wider block mb-0.5">Inserted</span>
                  <span className="text-emerald-800 dark:text-emerald-300 font-extrabold text-base tabular-nums">{summaryCounts.inserted}</span>
                  <span className="block text-[9px] text-emerald-600/80 dark:text-emerald-400/80 font-sans mt-0.5">New records added</span>
                </div>

                <div className="bg-sky-50/80 dark:bg-sky-950/50 p-3 rounded-xl border border-sky-200 dark:border-sky-800/80 text-center shadow-sm">
                  <span className="text-sky-700 dark:text-sky-400 text-[10px] uppercase font-bold tracking-wider block mb-0.5">Updated</span>
                  <span className="text-sky-800 dark:text-sky-300 font-extrabold text-base tabular-nums">{summaryCounts.updated}</span>
                  <span className="block text-[9px] text-sky-600/80 dark:text-sky-400/80 font-sans mt-0.5">Existing DB updated</span>
                </div>

                <div className="bg-amber-50/80 dark:bg-amber-950/50 p-3 rounded-xl border border-amber-200 dark:border-amber-800/80 text-center shadow-sm">
                  <span className="text-amber-700 dark:text-amber-400 text-[10px] uppercase font-bold tracking-wider block mb-0.5">Skipped</span>
                  <span className="text-amber-800 dark:text-amber-300 font-extrabold text-base tabular-nums">{summaryCounts.skipped}</span>
                  <span className="block text-[9px] text-amber-600/80 dark:text-amber-400/80 font-sans mt-0.5">In-file duplicates</span>
                </div>

                <div className="bg-rose-50/80 dark:bg-rose-950/50 p-3 rounded-xl border border-rose-200 dark:border-rose-800/80 text-center shadow-sm">
                  <span className="text-rose-700 dark:text-rose-400 text-[10px] uppercase font-bold tracking-wider block mb-0.5">Failed</span>
                  <span className="text-rose-800 dark:text-rose-300 font-extrabold text-base tabular-nums">{summaryCounts.failed}</span>
                  <span className="block text-[9px] text-rose-600/80 dark:text-rose-400/80 font-sans mt-0.5">Invalid / empty rows</span>
                </div>
              </div>

              {/* Expandable Audit Log Report (All, In-File Skipped, DB Updated, Failed) */}
              {combinedAuditRows.length > 0 && (
                <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm">
                  <div 
                    onClick={() => setShowDuplicateAudit(!showDuplicateAudit)}
                    className="p-3 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  >
                    <div className="flex items-center gap-2">
                      <Layers className="w-4 h-4 text-[#7C3AED] dark:text-purple-400" />
                      <span className="font-bold text-xs text-slate-800 dark:text-slate-200">
                        Ingestion Audit Details ({combinedAuditRows.length})
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                        {showDuplicateAudit ? 'Hide Table' : 'Expand Table'}
                      </span>
                      {showDuplicateAudit ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
                    </div>
                  </div>

                  {showDuplicateAudit && (
                    <div className="p-3 space-y-3">
                      {/* Filter Controls */}
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] pb-2 border-b border-slate-200 dark:border-slate-700">
                        <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400 font-medium">
                          <Filter className="w-3.5 h-3.5" />
                          <span>Filter Audit View:</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setAuditFilter('ALL')}
                            className={`px-2.5 py-1 rounded-md text-[10px] font-semibold transition ${auditFilter === 'ALL' ? 'bg-[#7C3AED] text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}
                          >
                            All ({combinedAuditRows.length})
                          </button>
                          <button
                            type="button"
                            onClick={() => setAuditFilter('IN_FILE')}
                            className={`px-2.5 py-1 rounded-md text-[10px] font-semibold transition ${auditFilter === 'IN_FILE' ? 'bg-amber-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-amber-700 dark:text-amber-400'}`}
                          >
                            In-File Skipped ({inFileList.length})
                          </button>
                          <button
                            type="button"
                            onClick={() => setAuditFilter('DB_UPDATED')}
                            className={`px-2.5 py-1 rounded-md text-[10px] font-semibold transition ${auditFilter === 'DB_UPDATED' ? 'bg-sky-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-sky-700 dark:text-sky-400'}`}
                          >
                            DB Updated ({dbUpdatedList.length})
                          </button>
                          <button
                            type="button"
                            onClick={() => setAuditFilter('FAILED')}
                            className={`px-2.5 py-1 rounded-md text-[10px] font-semibold transition ${auditFilter === 'FAILED' ? 'bg-rose-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-rose-700 dark:text-rose-400'}`}
                          >
                            Failed ({failedList.length})
                          </button>
                        </div>
                      </div>

                      {/* Audit Table */}
                      <div className="max-h-56 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-700">
                        <table className="w-full text-left text-[11px]">
                          <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold sticky top-0 z-10 border-b border-slate-200 dark:border-slate-700">
                            <tr>
                              <th className="p-2 w-12 text-center">Row</th>
                              <th className="p-2">Alumni Name</th>
                              <th className="p-2">Identity Key</th>
                              <th className="p-2">Category</th>
                              <th className="p-2">Action / Reason</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono text-slate-800 dark:text-slate-200">
                            {filteredAuditRows.length === 0 ? (
                              <tr>
                                <td colSpan={5} className="p-4 text-center text-slate-500 dark:text-slate-400 font-sans">
                                  No rows match this filter.
                                </td>
                              </tr>
                            ) : (
                              filteredAuditRows.map((item, idx) => (
                                <tr key={`${item._bucket}-${item.row}-${idx}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                                  <td className="p-2 text-center font-bold text-slate-500 dark:text-slate-400">#{item.row}</td>
                                  <td className="p-2 font-semibold text-slate-900 dark:text-white">{item.alumniName}</td>
                                  <td className="p-2 text-slate-600 dark:text-slate-300 truncate max-w-[160px]">{item.identityKey}</td>
                                  <td className="p-2 whitespace-nowrap">
                                    {item._bucket === 'IN_FILE' && (
                                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950/80 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-700">
                                        In-File Skipped
                                      </span>
                                    )}
                                    {item._bucket === 'DB_UPDATED' && (
                                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 dark:bg-sky-950/80 text-sky-900 dark:text-sky-300 border border-sky-300 dark:border-sky-700">
                                        DB Updated
                                      </span>
                                    )}
                                    {item._bucket === 'FAILED' && (
                                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 dark:bg-rose-950/80 text-rose-900 dark:text-rose-300 border border-rose-300 dark:border-rose-700">
                                        Failed
                                      </span>
                                    )}
                                  </td>
                                  <td className="p-2 text-slate-500 dark:text-slate-400 text-[10px] font-sans">{item.reason}</td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Detected Excel Headers on 400 Mapping Failure */}
              {!uploadResult.success && uploadResult.detectedHeaders?.length > 0 && (
                <div className="bg-white dark:bg-[#1E293B] p-3 rounded-xl border border-rose-200 dark:border-rose-800 space-y-1.5">
                  <div className="text-[11px] font-bold text-rose-700 dark:text-rose-400">
                    Detected Excel Headers ({uploadResult.detectedHeaders.length}):
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {uploadResult.detectedHeaders.map((hdr, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-[11px] font-mono text-rose-800 dark:text-rose-300"
                      >
                        {hdr}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Upload Dropzone */}
          <form onSubmit={handleUploadSubmit} className="space-y-4">
            <div className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-[#7C3AED] dark:hover:border-purple-400 rounded-2xl p-8 text-center bg-slate-50 dark:bg-slate-800/30 transition-colors">
              <Upload className="w-10 h-10 text-[#7C3AED] dark:text-purple-400 mx-auto mb-3" />
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">Drag & Drop your Master Sheet or Browse</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4">Supports Multi-sheet Excel (.xlsx, .xls) & CSV files</p>
              
              <input
                type="file"
                accept=".xlsx, .xls, .csv"
                onChange={handleFileChange}
                className="hidden"
                id="excel-file-input"
              />
              <label
                htmlFor="excel-file-input"
                className="inline-flex items-center gap-2 bg-[#7C3AED] hover:bg-[#6D28D9] text-white px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-all shadow-md shadow-purple-600/20"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Select Master Sheet File</span>
              </label>

              {file && (
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs">
                  <span className="p-2 bg-white dark:bg-[#1E293B] rounded-lg font-mono text-[#7C3AED] dark:text-purple-300 border border-slate-300 dark:border-slate-700 font-medium">
                    File: {file.name} ({(file.size / 1024).toFixed(1)} KB)
                  </span>
                  {sheetNames.length > 0 && (
                    <span className="p-2 bg-white dark:bg-[#1E293B] rounded-lg font-mono text-emerald-700 dark:text-emerald-300 border border-slate-300 dark:border-slate-700 font-medium">
                      Sheets ({sheetNames.length}): {sheetNames.join(', ')}
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Live Data Preview Table */}
            {previewRows.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                  <Eye className="w-4 h-4 text-[#7C3AED] dark:text-purple-400" />
                  Alumni Data Live Preview (First 5 Rows)
                </h4>
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#151D2F]">
                  <table className="w-full text-left text-xs text-slate-800 dark:text-slate-200">
                    <thead className="bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-700">
                      <tr>
                        {previewRows[0]?.map((cell, idx) => (
                          <th key={idx} className="p-2.5 whitespace-nowrap">{String(cell)}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {previewRows.slice(1).map((row, rIdx) => (
                        <tr key={rIdx} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                          {row.map((cell, cIdx) => (
                            <td key={cIdx} className="p-2.5 whitespace-nowrap text-slate-700 dark:text-slate-300 font-medium">
                              {cell !== '' && cell !== null && cell !== undefined ? String(cell) : <span className="text-slate-400 dark:text-slate-600">—</span>}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Submit button */}
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={!file || loading}
                className="flex items-center gap-2 bg-[#7C3AED] hover:bg-[#6D28D9] text-white px-5 py-2 rounded-xl text-xs font-bold shadow-md shadow-purple-600/20 disabled:opacity-50"
              >
                <Upload className="w-4 h-4" />
                <span>{loading ? 'Ingesting Master Sheet Data...' : 'Execute Alumni Data Ingestion'}</span>
              </button>
            </div>
          </form>

        </div>

      </div>
    </div>
  );
};

export default ExcelUploadModal;
