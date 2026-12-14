import React, { useState, useEffect, useRef, useCallback } from 'react';
import * as XLSX from 'xlsx';
import {
  Download,
  Upload,
  Check,
  X,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  FileSpreadsheet
} from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../api/client';
import { ModernLoader } from '../common/ModernLoader';
import { StatusBadge } from '../common/StatusBadge';
import { ErrorBanner } from '../common/ErrorBanner';
import { formatDateTimeIST } from '../../utils/formatters';

function downloadBlob(blobData, filename) {
  const blob = new Blob([blobData], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

export function BulkAssessmentUpload({ onImportSuccess }) {
  const fileInputRef = useRef(null);

  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [parsing, setParsing] = useState(false);
  const [parseProgress, setParseProgress] = useState(0);
  const [previewData, setPreviewData] = useState(null);
  const [filterTab, setFilterTab] = useState('all'); // all | valid | invalid | duplicate
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState(0);
  const [importResult, setImportResult] = useState(null);

  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const fetchHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const res = await apiClient.get('/assessments/bulk-history');
      setHistory(res.data.data?.batches || []);
    } catch {
      // Non-fatal on initial load
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  // Step 1: Download Excel Template (.xlsx)
  const handleDownloadTemplate = async () => {
    setDownloadingTemplate(true);
    setError('');
    setNotice('');
    try {
      const res = await apiClient.get('/assessments/bulk-template', {
        responseType: 'blob'
      });
      downloadBlob(res.data, 'Apollo-Visitor-Assessment-Template.xlsx');
      setNotice('Excel Template (.xlsx) downloaded successfully.');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to download Excel template.'));
    } finally {
      setDownloadingTemplate(false);
    }
  };

  // Step 2: Handle File Selection & Parse (.xlsx / .xls)
  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (e.target) e.target.value = '';
    if (!file) return;
    processFile(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  };

  const processFile = async (file) => {
    const lowerName = String(file.name || '').toLowerCase();
    if (!lowerName.endsWith('.xlsx') && !lowerName.endsWith('.xls')) {
      setError('Unsupported file format. Please upload a valid .xlsx or .xls Excel file.');
      return;
    }

    setError('');
    setNotice('');
    setSelectedFile(file);
    setPreviewData(null);
    setImportResult(null);
    setFilterTab('all');
    setParsing(true);
    setParseProgress(15);

    try {
      const data = await file.arrayBuffer();
      setParseProgress(40);

      const workbook = XLSX.read(data, { type: 'array' });
      setParseProgress(65);

      const sheetName = workbook.SheetNames[0];
      if (!sheetName) {
        throw new Error('No worksheet found inside the uploaded Excel file.');
      }
      const sheet = workbook.Sheets[sheetName];
      const jsonRows = XLSX.utils.sheet_to_json(sheet, { defval: '' });

      if (!Array.isArray(jsonRows) || jsonRows.length === 0) {
        throw new Error('No visitor assessment rows found in Sheet 1 of the uploaded Excel file.');
      }

      setParseProgress(85);

      const res = await apiClient.post('/assessments/bulk-preview', {
        rows: jsonRows
      });

      setParseProgress(100);
      setPreviewData(res.data.data);
      setNotice(
        `Analyzed ${res.data.data.summary.totalRows} row(s) from "${file.name}". Review validation status below before importing.`
      );
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to parse and validate Excel file.'));
      setSelectedFile(null);
    } finally {
      setParsing(false);
    }
  };

  const handleCancelImport = () => {
    setSelectedFile(null);
    setPreviewData(null);
    setFilterTab('all');
    setNotice('');
    setError('');
  };

  // Step 3: Confirm & Execute Import
  const handleConfirmImport = async () => {
    if (!previewData?.rows?.length) return;

    setError('');
    setNotice('');
    setImporting(true);
    setImportProgress(20);

    let timer;
    try {
      timer = setInterval(() => {
        setImportProgress((p) => (p < 85 ? p + 15 : p));
      }, 300);

      const res = await apiClient.post('/assessments/bulk-import', {
        rows: previewData.rows.map((r) => ({
          rowNumber: r.rowNumber,
          rawRow: r.rawRow
        })),
        filename: selectedFile?.name || 'visitor-assessment-upload.xlsx'
      });

      clearInterval(timer);
      setImportProgress(100);
      const batch = res.data.data.batch;
      setImportResult(batch);
      setPreviewData(null);
      setSelectedFile(null);
      setNotice(
        `Bulk import finished: ${batch.successfulCount} of ${batch.totalRows} record(s) imported into MongoDB.`
      );

      fetchHistory();
      if (onImportSuccess) onImportSuccess();
    } catch (err) {
      if (timer) clearInterval(timer);
      setError(getApiErrorMessage(err, 'Bulk import failed.'));
    } finally {
      setImporting(false);
    }
  };

  const handleDownloadBatchReport = async (batchId, type) => {
    setError('');
    try {
      const res = await apiClient.get(`/assessments/bulk-report/${batchId}/${type}`, {
        responseType: 'blob'
      });
      downloadBlob(res.data, `${batchId}-${type}-report.xlsx`);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to download batch report.'));
    }
  };

  const allRows = previewData?.rows || [];
  const filteredRows = allRows.filter((r) => {
    if (filterTab === 'valid') return r.status === 'VALID';
    if (filterTab === 'invalid') return r.status === 'INVALID';
    if (filterTab === 'duplicate') return r.status === 'DUPLICATE';
    return true;
  });

  return (
    <div className="space-y-5">
      <ErrorBanner message={error} />

      {notice && (
        <div className="rounded-xl border border-[#BBE7D4] bg-[var(--green-bg)] text-[var(--green)] px-4 py-3 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Step 1: Download Standard Excel Template */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[var(--border)] dark:border-slate-800 shadow-card overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border)] dark:border-slate-800">
          <h3 className="text-base font-bold text-[var(--gray-900)] dark:text-white">
            Step 1: Download Standard Excel Template
          </h3>
          <p className="text-xs text-[var(--gray-500)] dark:text-slate-400 mt-0.5">
            Use the official Apollo Tyres Ltd template with formatted columns, instructions, and sample visitor assessment rows.
          </p>
        </div>
        <div className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <p className="text-xs text-[var(--gray-700)] dark:text-slate-300 max-w-2xl leading-relaxed">
            The template includes sheets for <strong>Visitor Assessment Template</strong>,{' '}
            <strong>Instructions</strong>, and <strong>Sample Data</strong>. Mandatory fields
            marked with <code>*</code> are validated automatically before saving to MongoDB; invalid
            or duplicate rows are flagged and never imported.
          </p>
          <button
            type="button"
            onClick={handleDownloadTemplate}
            disabled={downloadingTemplate}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[8px] text-xs font-bold text-white bg-[var(--purple-600)] hover:bg-[var(--purple-700)] disabled:opacity-60 transition shrink-0 min-h-[40px]"
          >
            {downloadingTemplate ? (
              <ModernLoader type="button" text="Generating Template…" />
            ) : (
              <>
                <Download className="h-4 w-4" />
                Download Excel Template (.xlsx)
              </>
            )}
          </button>
        </div>
      </div>

      {/* Step 2: Upload Excel File Dropzone */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[var(--border)] dark:border-slate-800 shadow-card overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border)] dark:border-slate-800">
          <h3 className="text-base font-bold text-[var(--gray-900)] dark:text-white">
            Step 2: Upload Completed Visitor Assessment Excel File
          </h3>
          <p className="text-xs text-[var(--gray-500)] dark:text-slate-400 mt-0.5">
            Select or drag and drop your completed spreadsheet (.xlsx or .xls) for row-wise validation and preview.
          </p>
        </div>
        <div className="p-5">
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-[#c4b5fd] dark:border-purple-700 rounded-xl py-9 px-5 text-center bg-[var(--purple-50)] dark:bg-purple-950/20 hover:bg-[#efeafd] dark:hover:bg-purple-950/30 cursor-pointer transition"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls"
              className="hidden"
              onChange={handleFileChange}
            />
            <div className="w-12 h-12 rounded-full bg-[var(--purple-100)] dark:bg-purple-900/60 text-[var(--purple-700)] dark:text-purple-200 inline-flex items-center justify-center mb-3">
              <Upload className="h-6 w-6" />
            </div>
            <div className="text-sm font-bold text-[var(--purple-900)] dark:text-purple-100">
              {selectedFile
                ? selectedFile.name
                : 'Click to select or drag and drop Excel file (.xlsx, .xls)'}
            </div>
            <p className="text-xs text-[var(--gray-500)] dark:text-slate-400 mt-1">
              Validates mandatory visitor &amp; mark fields, Indian mobile numbers, dates, and duplicates before import.
            </p>
          </div>

          {parsing && (
            <div className="mt-5">
              <ModernLoader
                type="progress"
                text="Analyzing & Validating Spreadsheet..."
                sub="Checking mandatory fields, date/time formats, assessment marks, and duplicates..."
                progress={parseProgress}
              />
            </div>
          )}
        </div>
      </div>

      {/* Step 3: Interactive Validation Preview */}
      {previewData && !parsing && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[var(--border)] dark:border-slate-800 shadow-card overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--border)] dark:border-slate-800">
            <h3 className="text-base font-bold text-[var(--gray-900)] dark:text-white">
              Step 3: Visitor Assessment Preview &amp; Validation Report
            </h3>
            <p className="text-xs text-[var(--gray-500)] dark:text-slate-400 mt-0.5">
              Detected {previewData.summary.totalRows} row(s). Only VALID rows will be imported; invalid and duplicate rows are excluded.
            </p>
          </div>

          {previewData.configMessage && (
            <div className="mx-5 mt-4 p-3.5 rounded-xl border border-[#F6DFB0] bg-[var(--amber-bg)] text-[var(--amber)] text-xs font-semibold flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{previewData.configMessage}</span>
            </div>
          )}

          {/* Summary KPIs */}
          <div className="px-5 py-4 bg-[#faf5ff] dark:bg-slate-800/40 border-b border-[var(--border)] dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white dark:bg-slate-900 px-3.5 py-2.5 rounded-lg border border-[#e9d5ff] dark:border-slate-700">
              <div className="text-[11px] font-semibold text-[var(--gray-500)]">Total Records</div>
              <div className="text-xl font-extrabold text-[var(--purple-700)] dark:text-purple-300">
                {previewData.summary.totalRows}
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 px-3.5 py-2.5 rounded-lg border border-[#bbf7d0] dark:border-emerald-800">
              <div className="text-[11px] font-semibold text-[var(--gray-500)]">Ready (Valid)</div>
              <div className="text-xl font-extrabold text-[var(--green)]">
                {previewData.summary.validCount}
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 px-3.5 py-2.5 rounded-lg border border-[#fecaca] dark:border-red-800">
              <div className="text-[11px] font-semibold text-[var(--gray-500)]">Invalid / Failed</div>
              <div className="text-xl font-extrabold text-[var(--red)]">
                {previewData.summary.failedCount}
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 px-3.5 py-2.5 rounded-lg border border-[#fed7aa] dark:border-amber-800">
              <div className="text-[11px] font-semibold text-[var(--gray-500)]">Duplicates</div>
              <div className="text-xl font-extrabold text-[var(--amber)]">
                {previewData.summary.duplicateCount}
              </div>
            </div>
          </div>

          {/* Filter Bar & Confirm/Cancel Controls */}
          <div className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] dark:border-slate-800">
            <div className="flex flex-wrap gap-1.5">
              {[
                { key: 'all', label: `All (${allRows.length})` },
                { key: 'valid', label: `Valid (${previewData.summary.validCount})` },
                { key: 'invalid', label: `Invalid (${previewData.summary.failedCount})` },
                { key: 'duplicate', label: `Duplicates (${previewData.summary.duplicateCount})` }
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setFilterTab(t.key)}
                  className={`px-3 py-1.5 rounded-[8px] text-xs font-semibold transition ${
                    filterTab === t.key
                      ? 'bg-[var(--purple-600)] text-white shadow-sm'
                      : 'border border-[var(--gray-300)] dark:border-slate-700 text-[var(--gray-700)] dark:text-slate-300 hover:bg-[var(--purple-50)] dark:hover:bg-slate-800'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCancelImport}
                disabled={importing}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] text-xs font-semibold border border-[var(--gray-300)] dark:border-slate-700 text-[var(--gray-700)] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition"
              >
                <X className="h-3.5 w-3.5" />
                Cancel Import
              </button>
              <button
                type="button"
                onClick={handleConfirmImport}
                disabled={
                  importing ||
                  previewData.summary.validCount === 0 ||
                  !previewData.validityConfigured ||
                  !previewData.questionnaireReady
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] text-xs font-bold text-white bg-[var(--purple-600)] hover:bg-[var(--purple-700)] disabled:opacity-50 transition min-h-[38px]"
              >
                {importing ? (
                  <ModernLoader type="button" text="Importing Records…" />
                ) : (
                  <>
                    <Check className="h-4 w-4" />
                    Confirm &amp; Import {previewData.summary.validCount} Record(s)
                  </>
                )}
              </button>
            </div>
          </div>

          {importing ? (
            <div className="p-6">
              <ModernLoader
                type="progress"
                text="Saving Visitor Assessment Records to MongoDB..."
                sub="Generating Visitor IDs, computing configured validity expiry dates, and recording audit trails..."
                progress={importProgress}
                stats={{
                  current: previewData.summary.validCount,
                  total: previewData.summary.totalRows,
                  success: previewData.summary.validCount,
                  skipped: previewData.summary.failedCount + previewData.summary.duplicateCount
                }}
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    <th className="px-4 py-3 whitespace-nowrap">Row #</th>
                    <th className="px-4 py-3 whitespace-nowrap">Visitor Name</th>
                    <th className="px-4 py-3 whitespace-nowrap">Visitor ID</th>
                    <th className="px-4 py-3 whitespace-nowrap">Company</th>
                    <th className="px-4 py-3 whitespace-nowrap">Mobile</th>
                    <th className="px-4 py-3 whitespace-nowrap">Visit Date</th>
                    <th className="px-4 py-3 whitespace-nowrap">Marks</th>
                    <th className="px-4 py-3 whitespace-nowrap">Status</th>
                    <th className="px-4 py-3">Row-wise Validation Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {filteredRows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-8 text-center text-slate-400">
                        No rows match the selected filter.
                      </td>
                    </tr>
                  ) : (
                    filteredRows.map((r) => (
                      <tr
                        key={r.rowNumber}
                        className="hover:bg-purple-50/40 dark:hover:bg-slate-800/40 transition align-top"
                      >
                        <td className="px-4 py-3 font-semibold text-slate-500 whitespace-nowrap">
                          {r.rowNumber}
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                          {r.visitorName}
                        </td>
                        <td className="px-4 py-3 font-semibold text-[var(--purple-700)] dark:text-purple-300 whitespace-nowrap">
                          {r.visitorId}
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {r.companyName}
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {r.mobileNumber}
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {r.visitDateString}
                        </td>
                        <td className="px-4 py-3 font-semibold whitespace-nowrap">
                          {r.obtainedMarks === '—'
                            ? '—'
                            : `${r.obtainedMarks} / ${r.maximumMarks} (${r.percentage}%)`}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <StatusBadge status={r.status} />
                        </td>
                        <td className="px-4 py-3 min-w-[240px]">
                          {r.status === 'VALID' ? (
                            <span className="text-[var(--green)] font-semibold">
                              ✓ Valid — ready to import
                            </span>
                          ) : (
                            <div className="space-y-1">
                              {(r.errors || []).map((errMsg, idx) => (
                                <div
                                  key={idx}
                                  className={`flex items-start gap-1 font-medium ${
                                    r.status === 'DUPLICATE'
                                      ? 'text-[var(--amber)]'
                                      : 'text-[var(--red)]'
                                  }`}
                                >
                                  <XCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                                  <span>{errMsg}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Step 4: Import Results Summary */}
      {importResult && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[var(--border)] dark:border-slate-800 shadow-card overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--border)] dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-[var(--gray-900)] dark:text-white">
                Step 4: Import Results
              </h3>
              <p className="text-xs text-[var(--gray-500)] dark:text-slate-400">
                Batch ID: <strong>{importResult.batchId}</strong>
              </p>
            </div>
            <StatusBadge status={importResult.status} />
          </div>

          <div className="p-5 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-xl bg-[var(--purple-50)] dark:bg-purple-950/20 border border-[#DDD6FE] dark:border-purple-800">
                <span className="text-[11px] font-semibold text-[var(--gray-500)] block">
                  Total Records
                </span>
                <strong className="text-xl text-[var(--purple-700)] dark:text-purple-300">
                  {importResult.totalRows}
                </strong>
              </div>
              <div className="p-3.5 rounded-xl bg-[var(--green-bg)] dark:bg-emerald-950/30 border border-[#BBE7D4] dark:border-emerald-800">
                <span className="text-[11px] font-semibold text-[var(--green)] block">
                  Successfully Imported
                </span>
                <strong className="text-xl text-[var(--green)]">
                  {importResult.successfulCount}
                </strong>
              </div>
              <div className="p-3.5 rounded-xl bg-[var(--red-bg)] dark:bg-red-950/30 border border-[#EFC7CD] dark:border-red-800">
                <span className="text-[11px] font-semibold text-[var(--red)] block">
                  Failed Records
                </span>
                <strong className="text-xl text-[var(--red)]">
                  {importResult.failedCount}
                </strong>
              </div>
              <div className="p-3.5 rounded-xl bg-[var(--amber-bg)] dark:bg-amber-950/30 border border-[#F6DFB0] dark:border-amber-800">
                <span className="text-[11px] font-semibold text-[var(--amber)] block">
                  Duplicate Records
                </span>
                <strong className="text-xl text-[var(--amber)]">
                  {importResult.duplicateCount}
                </strong>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleDownloadBatchReport(importResult.batchId, 'success')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] text-xs font-semibold border border-[var(--gray-300)] dark:border-slate-700 text-[var(--purple-700)] dark:text-purple-200 hover:bg-[var(--purple-50)] dark:hover:bg-slate-800 transition"
              >
                <FileSpreadsheet className="h-4 w-4" />
                Download Imported Report (.xlsx)
              </button>
              {importResult.errors?.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleDownloadBatchReport(importResult.batchId, 'errors')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] text-xs font-bold bg-[var(--red)] text-white hover:opacity-90 transition"
                >
                  <AlertTriangle className="h-4 w-4" />
                  Download Error &amp; Duplicate Report ({importResult.errors.length})
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Step 5: Bulk Import History & Audit Log */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[var(--border)] dark:border-slate-800 shadow-card overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border)] dark:border-slate-800">
          <h3 className="text-base font-bold text-[var(--gray-900)] dark:text-white">
            Bulk Import History &amp; Audit Log
          </h3>
          <p className="text-xs text-[var(--gray-500)] dark:text-slate-400 mt-0.5">
            Historical log of all Excel batch imports, record counts, and downloadable batch reports.
          </p>
        </div>

        {loadingHistory ? (
          <div className="p-6">
            <ModernLoader
              text="Loading Import History..."
              sub="Fetching audit records from database"
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  <th className="px-4 py-3 whitespace-nowrap">Batch ID</th>
                  <th className="px-4 py-3 whitespace-nowrap">Date &amp; Time</th>
                  <th className="px-4 py-3 whitespace-nowrap">Uploaded By</th>
                  <th className="px-4 py-3 whitespace-nowrap">Filename</th>
                  <th className="px-4 py-3 whitespace-nowrap">Total</th>
                  <th className="px-4 py-3 whitespace-nowrap">Imported</th>
                  <th className="px-4 py-3 whitespace-nowrap">Failed</th>
                  <th className="px-4 py-3 whitespace-nowrap">Duplicates</th>
                  <th className="px-4 py-3 whitespace-nowrap">Status</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {history.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="px-4 py-8 text-center text-slate-400">
                      No bulk imports recorded yet.
                    </td>
                  </tr>
                ) : (
                  history.map((h) => (
                    <tr
                      key={h.batchId}
                      className="hover:bg-purple-50/40 dark:hover:bg-slate-800/40 transition"
                    >
                      <td className="px-4 py-3 font-bold text-[var(--purple-700)] dark:text-purple-300 whitespace-nowrap">
                        {h.batchId}
                      </td>
                      <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                        {formatDateTimeIST(h.uploadDate)}
                      </td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {h.uploadedByName || h.uploadedByEmail || 'Super Admin'}
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {h.originalFilename || '—'}
                      </td>
                      <td className="px-4 py-3 font-semibold whitespace-nowrap">
                        {h.totalRows || 0}
                      </td>
                      <td className="px-4 py-3 font-bold text-[var(--green)] whitespace-nowrap">
                        {h.successfulCount || 0}
                      </td>
                      <td className="px-4 py-3 font-bold text-[var(--red)] whitespace-nowrap">
                        {h.failedCount || 0}
                      </td>
                      <td className="px-4 py-3 font-bold text-[var(--amber)] whitespace-nowrap">
                        {h.duplicateCount || 0}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <StatusBadge status={h.status} />
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleDownloadBatchReport(h.batchId, 'all')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] text-xs font-semibold text-[var(--purple-700)] dark:text-purple-300 bg-[var(--purple-50)] dark:bg-purple-950/40 hover:bg-[var(--purple-100)] transition"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Report
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
