import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  Eye,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  XCircle,
  RotateCcw
} from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { EmptyState } from '../../components/common/EmptyState';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import { formatDateTimeIST, formatQuestionType } from '../../utils/formatters';

export function AssessmentPanelPage() {
  const { hasPermission } = useAuth();
  const canViewDetails = hasPermission('view_assessment_details');

  const [filters, setFilters] = useState({
    search: '',
    startDate: '',
    endDate: '',
    company: '',
    status: ''
  });
  const [sortBy, setSortBy] = useState('assessmentDate');
  const [sortOrder, setSortOrder] = useState('desc');
  const [page, setPage] = useState(1);

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [filterOptions, setFilterOptions] = useState({ companies: [], statuses: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [detailModal, setDetailModal] = useState({
    open: false,
    loading: false,
    data: null,
    error: ''
  });

  const fetchAssessments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiClient.get('/assessments', {
        params: { ...filters, sortBy, sortOrder, page, limit: 15 }
      });
      setItems(res.data.data.items);
      setPagination(res.data.data.pagination);
      setFilterOptions(res.data.data.filters);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load assessment records.'));
    } finally {
      setLoading(false);
    }
  }, [filters, sortBy, sortOrder, page]);

  useEffect(() => {
    fetchAssessments();
  }, [fetchAssessments]);

  const handleSort = (col) => {
    if (sortBy === col) {
      setSortOrder((p) => (p === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortOrder('asc');
    }
    setPage(1);
  };

  const openDetails = async (id) => {
    setDetailModal({ open: true, loading: true, data: null, error: '' });
    try {
      const res = await apiClient.get(`/assessments/${id}`);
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

  const columns = [
    { key: 'visitorCode', label: 'Visitor ID' },
    { key: 'visitorName', label: 'Visitor Name' },
    { key: 'companyName', label: 'Company Name' },
    { key: 'mobileNumber', label: 'Mobile Number' },
    { key: 'assessmentDate', label: 'Assessment Date' },
    { key: 'totalQuestionsEvaluated', label: 'Questions Evaluated' },
    { key: 'maximumMarks', label: 'Max Marks' },
    { key: 'obtainedMarks', label: 'Obtained Marks' },
    { key: 'percentage', label: 'Percentage' },
    { key: 'assessmentStatus', label: 'Assessment Status' }
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Assessment Panel
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Backend-verified safety assessment scores and preserved question-wise audit records.
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-card grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
        <div className="relative lg:col-span-2">
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Search</label>
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Visitor ID, name, company, mobile..."
              value={filters.search}
              onChange={(e) => {
                setFilters((f) => ({ ...f, search: e.target.value }));
                setPage(1);
              }}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">From Date</label>
          <input
            type="date"
            value={filters.startDate}
            onChange={(e) => {
              setFilters((f) => ({ ...f, startDate: e.target.value }));
              setPage(1);
            }}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
          />
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">To Date</label>
          <input
            type="date"
            value={filters.endDate}
            onChange={(e) => {
              setFilters((f) => ({ ...f, endDate: e.target.value }));
              setPage(1);
            }}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
          />
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Company</label>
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
        </div>

        <div className="flex gap-2">
          <div className="flex-1">
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Status</label>
            <select
              value={filters.status}
              onChange={(e) => {
                setFilters((f) => ({ ...f, status: e.target.value }));
                setPage(1);
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            >
              <option value="">All Statuses</option>
              {filterOptions.statuses.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => {
              setFilters({ search: '', startDate: '', endDate: '', company: '', status: '' });
              setPage(1);
            }}
            title="Reset filters"
            className="self-end p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <RotateCcw className="h-4 w-4 text-slate-500" />
          </button>
        </div>
      </div>

      <ErrorBanner message={error} onRetry={fetchAssessments} />

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-card overflow-hidden">
        {loading ? (
          <LoadingSpinner label="Loading assessment results..." />
        ) : items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No assessment records found"
              description="Submitted visitor safety assessments will appear here."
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
                    {canViewDetails && (
                      <th className="px-4 py-3 text-right whitespace-nowrap">Details</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {items.map((a) => (
                    <tr
                      key={a.id}
                      className="hover:bg-purple-50/40 dark:hover:bg-slate-800/40 transition"
                    >
                      <td className="px-4 py-3 font-bold text-[var(--purple-700)] dark:text-purple-300 whitespace-nowrap">
                        {a.visitorId || '—'}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {a.visitorName}
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {a.companyName}
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {a.mobileNumber}
                      </td>
                      <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                        {formatDateTimeIST(a.assessmentDate)}
                      </td>
                      <td className="px-4 py-3 font-medium whitespace-nowrap">
                        {a.totalQuestionsEvaluated}
                      </td>
                      <td className="px-4 py-3 font-medium whitespace-nowrap">
                        {a.maximumMarks}
                      </td>
                      <td className="px-4 py-3 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        {a.obtainedMarks}
                      </td>
                      <td className="px-4 py-3 font-bold whitespace-nowrap">
                        {a.percentage}%
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <StatusBadge status={a.assessmentStatus} />
                      </td>
                      {canViewDetails && (
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openDetails(a.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] text-xs font-semibold text-[var(--purple-700)] dark:text-purple-300 bg-[var(--purple-50)] dark:bg-purple-950/40 hover:bg-[var(--purple-100)] transition"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Review
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
              <span>
                Page <strong>{pagination.page}</strong> of{' '}
                <strong>{pagination.totalPages}</strong> ({pagination.total} records)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Detailed Assessment Modal */}
      <Modal
        open={detailModal.open}
        onClose={() => setDetailModal({ open: false, loading: false, data: null, error: '' })}
        title={
          detailModal.data
            ? `Assessment Review — ${detailModal.data.visitorName} (${detailModal.data.visitorId || 'Visitor'})`
            : 'Assessment Review'
        }
        subtitle={
          detailModal.data
            ? `Questionnaire Snapshot v${detailModal.data.versionNumber} • ${formatDateTimeIST(detailModal.data.assessmentDate)}`
            : undefined
        }
        maxWidth="max-w-4xl"
      >
        {detailModal.loading ? (
          <LoadingSpinner label="Loading question-wise assessment details..." />
        ) : detailModal.error ? (
          <ErrorBanner message={detailModal.error} />
        ) : detailModal.data ? (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs">
              <div>
                <span className="text-slate-500 block">Questions</span>
                <strong className="text-base">{detailModal.data.totalQuestionsEvaluated}</strong>
              </div>
              <div>
                <span className="text-slate-500 block">Score</span>
                <strong className="text-base">
                  {detailModal.data.obtainedMarks} / {detailModal.data.maximumMarks}
                </strong>
              </div>
              <div>
                <span className="text-slate-500 block">Percentage</span>
                <strong className="text-base">{detailModal.data.percentage}%</strong>
              </div>
              <div>
                <span className="text-slate-500 block">Correct / Incorrect</span>
                <strong className="text-base text-emerald-600">
                  {detailModal.data.correctCount}
                </strong>{' '}
                /{' '}
                <strong className="text-base text-[var(--red)]">
                  {detailModal.data.incorrectCount}
                </strong>
              </div>
              <div>
                <span className="text-slate-500 block">Status</span>
                <div className="mt-1">
                  <StatusBadge status={detailModal.data.assessmentStatus} />
                </div>
              </div>
            </div>

            <div className="space-y-4">
              {detailModal.data.questionBreakdown.length === 0 ? (
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-xs text-slate-600 dark:text-slate-300">
                  Individual question-wise responses were not recorded for this bulk-imported historical assessment entry.
                </div>
              ) : (
                detailModal.data.questionBreakdown.map((q, idx) => {
                const optionMap = new Map(q.options.map((o) => [o.optionId, o.text]));
                const visitorText =
                  q.selectedOptionIds.map((id) => optionMap.get(id) || id).join(', ') ||
                  'No Answer';
                const correctText =
                  q.correctOptionIds.map((id) => optionMap.get(id) || id).join(', ') ||
                  'Answer key not configured';

                return (
                  <div
                    key={q.questionId}
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          S.No. {q.order || idx + 1} • {formatQuestionType(q.type)}
                        </span>
                        <h4 className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                          {q.prompt}
                        </h4>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 text-xs font-bold">
                        {q.isCorrect === true && (
                          <span className="inline-flex items-center gap-1 text-emerald-600">
                            <CheckCircle2 className="h-4 w-4" />
                            +{q.marksAwarded} / {q.marksPossible}
                          </span>
                        )}
                        {q.isCorrect === false && (
                          <span className="inline-flex items-center gap-1 text-[var(--red)]">
                            <XCircle className="h-4 w-4" />
                            0 / {q.marksPossible}
                          </span>
                        )}
                        {q.isCorrect === null && (
                          <span className="text-amber-600">Max {q.marksPossible}</span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                        <span className="text-slate-400 block mb-0.5">Visitor Answer</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {visitorText}
                        </span>
                      </div>
                      <div className="p-2.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/20">
                        <span className="text-emerald-700 dark:text-emerald-300 block mb-0.5">
                          Official Correct Answer
                        </span>
                        <span className="font-semibold text-emerald-900 dark:text-emerald-200">
                          {correctText}
                        </span>
                      </div>
                    </div>

                    {q.explanation && (
                      <p className="text-xs text-slate-600 dark:text-slate-400 bg-purple-50/50 dark:bg-purple-950/20 p-2.5 rounded-lg">
                        <strong>Explanation:</strong> {q.explanation}
                      </p>
                    )}
                  </div>
                );
              })
              )}
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
