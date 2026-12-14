import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  FileSpreadsheet,
  FileText,
  Printer,
  Eye,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Lock
} from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { EmptyState } from '../../components/common/EmptyState';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import { formatDateTimeIST } from '../../utils/formatters';
import {
  exportVisitorReportsExcel,
  exportVisitorReportsPdf
} from '../../utils/exportUtils';

export function ReportsPage() {
  const { hasPermission, user } = useAuth();
  const { settings } = useSettings();
  const canExport = hasPermission('export_reports');

  const [filters, setFilters] = useState({
    search: '',
    company: '',
    buArea: '',
    regStartDate: '',
    regEndDate: '',
    expStartDate: '',
    expEndDate: '',
    validityStatus: ''
  });
  const [sortBy, setSortBy] = useState('registrationTimestamp');
  const [sortOrder, setSortOrder] = useState('desc');
  const [page, setPage] = useState(1);

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1, limit: 15 });
  const [filterOptions, setFilterOptions] = useState({ companies: [], buAreas: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);

  const [detailModal, setDetailModal] = useState({ open: false, loading: false, data: null, error: '' });
  const [healthDetails, setHealthDetails] = useState({ loading: false, data: null, error: '' });

  const fetchReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiClient.get('/reports/visitors', {
        params: {
          ...filters,
          sortBy,
          sortOrder,
          page,
          limit: 15
        }
      });
      setItems(res.data.data.items);
      setPagination(res.data.data.pagination);
      setFilterOptions(res.data.data.filters);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to fetch visitor reports.'));
    } finally {
      setLoading(false);
    }
  }, [filters, sortBy, sortOrder, page]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const handleSort = (column) => {
    if (sortBy === column) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(column);
      setSortOrder('asc');
    }
    setPage(1);
  };

  const resetFilters = () => {
    setFilters({
      search: '',
      company: '',
      buArea: '',
      regStartDate: '',
      regEndDate: '',
      expStartDate: '',
      expEndDate: '',
      validityStatus: ''
    });
    setPage(1);
  };

  const handleExport = async (type) => {
    setExporting(true);
    try {
      const res = await apiClient.get('/reports/visitors', {
        params: { ...filters, sortBy, sortOrder, exportAll: 'true' }
      });
      const allItems = res.data.data.items;
      if (type === 'excel') {
        exportVisitorReportsExcel(allItems);
      } else if (type === 'pdf') {
        exportVisitorReportsPdf(allItems, settings?.content?.appTitle);
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Export failed.'));
    } finally {
      setExporting(false);
    }
  };

  const openDetails = async (id) => {
    setDetailModal({ open: true, loading: true, data: null, error: '' });
    setHealthDetails({ loading: false, data: null, error: '' });
    try {
      const res = await apiClient.get(`/reports/visitors/${id}`);
      setDetailModal({ open: true, loading: false, data: res.data.data, error: '' });
    } catch (err) {
      setDetailModal({
        open: true,
        loading: false,
        data: null,
        error: getApiErrorMessage(err)
      });
    }
  };

  const loadRestrictedHealthDeclaration = async (id) => {
    setHealthDetails({ loading: true, data: null, error: '' });
    try {
      const res = await apiClient.get(`/reports/visitors/${id}/health-declaration`);
      setHealthDetails({ loading: false, data: res.data.data, error: '' });
    } catch (err) {
      setHealthDetails({ loading: false, data: null, error: getApiErrorMessage(err) });
    }
  };

  const columns = [
    { key: 'visitorId', label: 'Visitor ID' },
    { key: 'visitorName', label: 'Visitor Name' },
    { key: 'companyName', label: 'Company Name' },
    { key: 'whomToMeet', label: 'Whom to Meet' },
    { key: 'buArea', label: 'BU / Area of Visit' },
    { key: 'mobileNumber', label: 'Mobile Number' },
    { key: 'registrationTimestamp', label: 'Registration Date' },
    { key: 'visitDateTime', label: 'Visit Date' },
    { key: 'expiryDate', label: 'Expiry Date' }
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 no-print">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Visitor Reports
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Search, filter, inspect, and export registered visitor records and validity status.
          </p>
        </div>

        {canExport && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={exporting || items.length === 0}
              onClick={() => handleExport('excel')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 transition"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Export Excel
            </button>
            <button
              type="button"
              disabled={exporting || items.length === 0}
              onClick={() => handleExport('pdf')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] text-xs font-bold bg-[var(--red)] text-white hover:opacity-90 disabled:opacity-50 transition"
            >
              <FileText className="h-4 w-4" />
              Export PDF
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 transition"
            >
              <Printer className="h-4 w-4" />
              Print Report
            </button>
          </div>
        )}
      </div>

      {/* Filters Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-card space-y-3 no-print">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search name, mobile, company, ID..."
              value={filters.search}
              onChange={(e) => {
                setFilters((f) => ({ ...f, search: e.target.value }));
                setPage(1);
              }}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
          </div>

          <select
            value={filters.company}
            onChange={(e) => {
              setFilters((f) => ({ ...f, company: e.target.value }));
              setPage(1);
            }}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
          >
            <option value="">All Companies</option>
            {filterOptions.companies.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={filters.buArea}
            onChange={(e) => {
              setFilters((f) => ({ ...f, buArea: e.target.value }));
              setPage(1);
            }}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
          >
            <option value="">All BU / Areas</option>
            {filterOptions.buAreas.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          <select
            value={filters.validityStatus}
            onChange={(e) => {
              setFilters((f) => ({ ...f, validityStatus: e.target.value }));
              setPage(1);
            }}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
          >
            <option value="">All Validity Statuses</option>
            <option value="Active">Active</option>
            <option value="Expired">Expired</option>
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Reg. Date From
            </label>
            <input
              type="date"
              value={filters.regStartDate}
              onChange={(e) => {
                setFilters((f) => ({ ...f, regStartDate: e.target.value }));
                setPage(1);
              }}
              className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Reg. Date To
            </label>
            <input
              type="date"
              value={filters.regEndDate}
              onChange={(e) => {
                setFilters((f) => ({ ...f, regEndDate: e.target.value }));
                setPage(1);
              }}
              className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Expiry Date From
            </label>
            <input
              type="date"
              value={filters.expStartDate}
              onChange={(e) => {
                setFilters((f) => ({ ...f, expStartDate: e.target.value }));
                setPage(1);
              }}
              className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Expiry Date To
            </label>
            <input
              type="date"
              value={filters.expEndDate}
              onChange={(e) => {
                setFilters((f) => ({ ...f, expEndDate: e.target.value }));
                setPage(1);
              }}
              className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
          </div>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Filters
          </button>
        </div>
      </div>

      <ErrorBanner message={error} onRetry={fetchReports} />

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-card overflow-hidden">
        {loading ? (
          <LoadingSpinner label="Loading visitor reports..." />
        ) : items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No matching visitor records"
              description="Try clearing filters or wait for visitors to complete QR registration."
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    {columns.map((col) => (
                      <th key={col.key} className="px-4 py-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleSort(col.key)}
                          className="inline-flex items-center gap-1 hover:text-[var(--purple-700)]"
                        >
                          {col.label}
                          <ArrowUpDown className="h-3 w-3 opacity-60" />
                        </button>
                      </th>
                    ))}
                    <th className="px-4 py-3 whitespace-nowrap">Validity Status</th>
                    <th className="px-4 py-3 text-right whitespace-nowrap no-print">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {items.map((v) => (
                    <tr
                      key={v.id}
                      className="hover:bg-purple-50/40 dark:hover:bg-slate-800/40 transition"
                    >
                      <td className="px-4 py-3 font-bold text-[var(--purple-700)] dark:text-purple-300 whitespace-nowrap">
                        {v.visitorId}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {v.visitorName}
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {v.companyName}
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {v.whomToMeet}
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {v.buArea}
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {v.mobileNumber}
                      </td>
                      <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                        {formatDateTimeIST(v.registrationTimestamp)}
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {v.visitDateString} {v.visitTimeString}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {formatDateTimeIST(v.expiryDate)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <StatusBadge status={v.validityStatus} />
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap no-print">
                        <button
                          type="button"
                          onClick={() => openDetails(v.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] text-xs font-semibold text-[var(--purple-700)] dark:text-purple-300 bg-[var(--purple-50)] dark:bg-purple-950/40 hover:bg-[var(--purple-100)] transition"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500 no-print">
              <span>
                Showing page <strong>{pagination.page}</strong> of{' '}
                <strong>{pagination.totalPages}</strong> ({pagination.total} total records)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Visitor Details Modal */}
      <Modal
        open={detailModal.open}
        onClose={() => setDetailModal({ open: false, loading: false, data: null, error: '' })}
        title={detailModal.data ? `Visitor Record: ${detailModal.data.visitorId}` : 'Visitor Details'}
        maxWidth="max-w-3xl"
      >
        {detailModal.loading ? (
          <LoadingSpinner label="Loading visitor record..." />
        ) : detailModal.error ? (
          <ErrorBanner message={detailModal.error} />
        ) : detailModal.data ? (
          <div className="space-y-6 text-sm">
            <div className="flex items-center justify-between p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60">
              <div>
                <p className="text-base font-bold text-slate-900 dark:text-white">
                  {detailModal.data.visitorName}
                </p>
                <p className="text-xs text-slate-500">{detailModal.data.companyName}</p>
              </div>
              <StatusBadge status={detailModal.data.validityStatus} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-slate-400 block">Visitor ID</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {detailModal.data.visitorId}
                </span>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-slate-400 block">Mobile Number</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {detailModal.data.mobileNumber}
                </span>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-slate-400 block">Whom to Meet</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {detailModal.data.whomToMeet}
                </span>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-slate-400 block">BU / Area of Visit</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {detailModal.data.buArea}
                </span>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-slate-400 block">Visit Date &amp; Time (IST)</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {detailModal.data.visitDateString} {detailModal.data.visitTimeString}
                </span>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-slate-400 block">Expiry Date &amp; Time</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {formatDateTimeIST(detailModal.data.expiryDate)}
                </span>
              </div>
            </div>

            {detailModal.data.assessment && (
              <div className="p-4 rounded-xl border border-purple-200 dark:border-purple-900 bg-purple-50/40 dark:bg-purple-950/20">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--purple-700)] dark:text-purple-300 mb-2">
                  Safety Assessment Summary (v{detailModal.data.assessment.versionNumber})
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <span className="text-slate-500 block">Marks</span>
                    <strong>
                      {detailModal.data.assessment.obtainedMarks} /{' '}
                      {detailModal.data.assessment.maximumMarks}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Percentage</span>
                    <strong>{detailModal.data.assessment.percentage}%</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Correct / Wrong</span>
                    <strong>
                      {detailModal.data.assessment.correctCount} /{' '}
                      {detailModal.data.assessment.incorrectCount}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Status</span>
                    <StatusBadge status={detailModal.data.assessment.assessmentStatus} />
                  </div>
                </div>
              </div>
            )}

            {(detailModal.data.signature?.signatureText ||
              detailModal.data.signature?.signatureDataUrl) && (
              <div>
                <h4 className="text-xs font-bold text-[var(--gray-700)] dark:text-slate-300 mb-2">
                  Visitor Signature
                </h4>
                {detailModal.data.signature.signatureText ? (
                  <div className="px-3.5 py-2.5 rounded-[8px] border border-[var(--border)] dark:border-slate-800 bg-[var(--bg-soft)] dark:bg-slate-800/60 inline-block text-sm font-semibold text-[var(--gray-900)] dark:text-white">
                    {detailModal.data.signature.signatureText}
                  </div>
                ) : (
                  <div className="p-3 rounded-xl border border-[var(--border)] dark:border-slate-800 bg-white inline-block">
                    <img
                      src={detailModal.data.signature.signatureDataUrl}
                      alt="Visitor Signature"
                      className="h-24 w-auto object-contain"
                    />
                  </div>
                )}
              </div>
            )}

            {/* Sensitive Health Declaration (Restricted to Super Admin) */}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs text-slate-500">
                  Health Declaration Acknowledged:{' '}
                  <strong>
                    {detailModal.data.healthDeclarationSummary?.acknowledged ? 'Yes' : 'No'}
                  </strong>
                </div>
                {user?.roleType === 'super_admin' && !healthDetails.data && (
                  <button
                    type="button"
                    onClick={() => loadRestrictedHealthDeclaration(detailModal.data.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 transition"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    {healthDetails.loading ? 'Loading...' : 'View Sensitive Health Responses'}
                  </button>
                )}
              </div>

              {healthDetails.error && (
                <p className="text-xs text-red-600 mt-2">{healthDetails.error}</p>
              )}

              {healthDetails.data && (
                <div className="mt-3 p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900 space-y-2">
                  <p className="text-[11px] font-bold uppercase text-amber-800 dark:text-amber-300">
                    Protected Health &amp; Safety Declaration Responses
                  </p>
                  {healthDetails.data.responses.map((r) => (
                    <div
                      key={r.declarationId}
                      className="flex items-center justify-between gap-3 text-xs"
                    >
                      <span className="text-slate-700 dark:text-slate-200">{r.statement}</span>
                      <span className="font-bold px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                        {r.answer}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
