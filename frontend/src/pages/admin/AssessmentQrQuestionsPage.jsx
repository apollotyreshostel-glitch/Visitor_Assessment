import React, { useState, useEffect, useCallback } from 'react';
import {
  QrCode,
  Download,
  FileText,
  Printer,
  Copy,
  Check,
  Plus,
  Edit3,
  Trash2,
  ArrowUp,
  ArrowDown,
  Send,
  Save,
  History,
  ToggleLeft,
  ToggleRight,
  ExternalLink
} from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { ModernLoader } from '../../components/common/ModernLoader';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { EmptyState } from '../../components/common/EmptyState';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { exportQrCodePdf } from '../../utils/exportUtils';
import { formatDateTimeIST, formatQuestionType } from '../../utils/formatters';

function createEmptyQuestionForm() {
  return {
    questionId: null,
    prompt: '',
    type: 'single_choice',
    marks: 1,
    explanation: '',
    isEnabled: true,
    isRequired: true,
    options: [
      { optionId: `opt_${Math.random().toString(36).slice(2, 8)}`, text: '' },
      { optionId: `opt_${Math.random().toString(36).slice(2, 8)}`, text: '' }
    ],
    correctOptionIds: []
  };
}

export function AssessmentQrQuestionsPage() {
  const { hasPermission } = useAuth();
  const { settings } = useSettings();

  const canManageQr = hasPermission('manage_qr_code');
  const canAddQ = hasPermission('add_questions');
  const canEditQ = hasPermission('edit_questions');
  const canDeleteQ = hasPermission('delete_questions');

  const [activeTab, setActiveTab] = useState(canManageQr ? 'qr' : 'questions');

  // QR State
  const [qrInfo, setQrInfo] = useState(null);
  const [qrUrlInput, setQrUrlInput] = useState('');
  const [qrActiveInput, setQrActiveInput] = useState(true);
  const [qrLoading, setQrLoading] = useState(false);
  const [qrSaving, setQrSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  // Questionnaire State
  const [questionnaire, setQuestionnaire] = useState(null);
  const [versions, setVersions] = useState([]);
  const [metaForm, setMetaForm] = useState({
    title: '',
    description: '',
    passPercentage: '',
    autoEvaluateEnabled: false
  });
  const [qLoading, setQLoading] = useState(false);
  const [metaSaving, setMetaSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Question Modal
  const [qModalOpen, setQModalOpen] = useState(false);
  const [qForm, setQForm] = useState(createEmptyQuestionForm());
  const [qSaving, setQSaving] = useState(false);

  // Delete Confirm
  const [deleteConfirm, setDeleteConfirm] = useState({ open: false, question: null, loading: false });

  const loadQr = useCallback(async () => {
    if (!canManageQr) return;
    setQrLoading(true);
    try {
      const res = await apiClient.get('/qr');
      setQrInfo(res.data.data);
      setQrUrlInput(res.data.data.customPublicBaseUrl || '');
      setQrActiveInput(res.data.data.isActive);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load QR configuration.'));
    } finally {
      setQrLoading(false);
    }
  }, [canManageQr]);

  const loadQuestionnaire = useCallback(async () => {
    if (!canAddQ && !canEditQ && !canDeleteQ && !canManageQr) return;
    setQLoading(true);
    try {
      const res = await apiClient.get('/questionnaires');
      const q = res.data.data.questionnaire;
      setQuestionnaire(q);
      setVersions(res.data.data.versions || []);
      setMetaForm({
        title: q.title || '',
        description: q.description || '',
        passPercentage:
          q.passPercentage === null || q.passPercentage === undefined
            ? ''
            : String(q.passPercentage),
        autoEvaluateEnabled: Boolean(q.autoEvaluateEnabled)
      });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load questionnaire.'));
    } finally {
      setQLoading(false);
    }
  }, [canAddQ, canEditQ, canDeleteQ, canManageQr]);

  useEffect(() => {
    loadQr();
    loadQuestionnaire();
  }, [loadQr, loadQuestionnaire]);

  const handleSaveQr = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setQrSaving(true);
    try {
      const res = await apiClient.put('/qr', {
        customPublicBaseUrl: qrUrlInput.trim(),
        isActive: qrActiveInput
      });
      setQrInfo(res.data.data);
      setSuccessMsg('Fixed QR code configuration saved.');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setQrSaving(false);
    }
  };

  const handleCopyUrl = async () => {
    if (!qrInfo?.registrationUrl) return;
    await navigator.clipboard.writeText(qrInfo.registrationUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadPng = () => {
    if (!qrInfo?.qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrInfo.qrDataUrl;
    link.download = 'apollo-tyres-visitor-qr.png';
    link.click();
  };

  const handleSaveMeta = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setMetaSaving(true);
    try {
      const res = await apiClient.put('/questionnaires/meta', {
        title: metaForm.title,
        description: metaForm.description,
        passPercentage:
          metaForm.passPercentage === '' ? null : Number(metaForm.passPercentage),
        autoEvaluateEnabled: metaForm.autoEvaluateEnabled
      });
      setQuestionnaire(res.data.data);
      setSuccessMsg('Draft questionnaire settings saved.');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setMetaSaving(false);
    }
  };

  const openAddQuestionModal = () => {
    setQForm(createEmptyQuestionForm());
    setQModalOpen(true);
  };

  const openEditQuestionModal = (q) => {
    const initialOptions =
      q.options && q.options.length >= 2
        ? q.options.map((o) => ({ ...o }))
        : [
            { optionId: `opt_${Math.random().toString(36).slice(2, 8)}`, text: '' },
            { optionId: `opt_${Math.random().toString(36).slice(2, 8)}`, text: '' }
          ];
    setQForm({
      questionId: q.questionId,
      prompt: q.prompt || '',
      type: q.type || 'single_choice',
      marks: q.marks ?? 1,
      explanation: q.explanation || '',
      isEnabled: q.isConfigured === false ? true : q.isEnabled,
      isRequired: q.isConfigured === false ? true : q.isRequired,
      options: initialOptions,
      correctOptionIds: [...(q.correctOptionIds || [])]
    });
    setQModalOpen(true);
  };

  const handleTypeChange = (newType) => {
    if (newType === 'true_false') {
      setQForm((prev) => ({
        ...prev,
        type: newType,
        options: [
          { optionId: 'opt_true', text: 'True' },
          { optionId: 'opt_false', text: 'False' }
        ],
        correctOptionIds: []
      }));
    } else {
      setQForm((prev) => ({
        ...prev,
        type: newType,
        correctOptionIds:
          newType === 'single_choice'
            ? prev.correctOptionIds.slice(0, 1)
            : prev.correctOptionIds
      }));
    }
  };

  const toggleCorrectOption = (optionId) => {
    setQForm((prev) => {
      if (prev.type === 'multiple_choice') {
        const exists = prev.correctOptionIds.includes(optionId);
        return {
          ...prev,
          correctOptionIds: exists
            ? prev.correctOptionIds.filter((id) => id !== optionId)
            : [...prev.correctOptionIds, optionId]
        };
      }
      const isSelected = prev.correctOptionIds.includes(optionId);
      return {
        ...prev,
        correctOptionIds: isSelected ? [] : [optionId]
      };
    });
  };

  const handleSaveQuestion = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setQSaving(true);
    try {
      const payload = {
        prompt: qForm.prompt,
        type: qForm.type,
        marks: Number(qForm.marks),
        explanation: qForm.explanation,
        isEnabled: qForm.isEnabled,
        isRequired: qForm.isRequired,
        options: qForm.options.filter((o) => o.text.trim().length > 0),
        correctOptionIds: qForm.correctOptionIds
      };
      let res;
      if (qForm.questionId) {
        res = await apiClient.put(`/questionnaires/questions/${qForm.questionId}`, payload);
        setSuccessMsg('Question updated in draft.');
      } else {
        res = await apiClient.post('/questionnaires/questions', payload);
        setSuccessMsg('Question added to draft.');
      }
      setQuestionnaire(res.data.data);
      setQModalOpen(false);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setQSaving(false);
    }
  };

  const handleToggleQuestionEnabled = async (q) => {
    setError('');
    try {
      const res = await apiClient.put(`/questionnaires/questions/${q.questionId}`, {
        prompt: q.prompt,
        type: q.type,
        marks: q.marks,
        explanation: q.explanation || '',
        isEnabled: !q.isEnabled,
        isRequired: q.isRequired,
        options: q.options,
        correctOptionIds: q.correctOptionIds
      });
      setQuestionnaire(res.data.data);
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleMoveQuestion = async (index, direction) => {
    const sorted = [...(questionnaire?.questions || [])].sort((a, b) => a.order - b.order);
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= sorted.length) return;
    const temp = sorted[index];
    sorted[index] = sorted[targetIdx];
    sorted[targetIdx] = temp;
    try {
      const res = await apiClient.patch('/questionnaires/reorder', {
        orderedQuestionIds: sorted.map((q) => q.questionId)
      });
      setQuestionnaire(res.data.data);
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleDeleteQuestion = async () => {
    if (!deleteConfirm.question) return;
    setDeleteConfirm((p) => ({ ...p, loading: true }));
    setError('');
    try {
      const res = await apiClient.delete(
        `/questionnaires/questions/${deleteConfirm.question.questionId}`
      );
      setQuestionnaire(res.data.data);
      setSuccessMsg('Question removed from draft.');
      setDeleteConfirm({ open: false, question: null, loading: false });
    } catch (err) {
      setError(getApiErrorMessage(err));
      setDeleteConfirm((p) => ({ ...p, loading: false }));
    }
  };

  const handlePublish = async () => {
    setError('');
    setSuccessMsg('');
    setPublishing(true);
    try {
      const res = await apiClient.post('/questionnaires/publish');
      setQuestionnaire(res.data.data.questionnaire);
      setSuccessMsg(res.data.message);
      loadQuestionnaire();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setPublishing(false);
    }
  };

  const sortedQuestions = [...(questionnaire?.questions || [])].sort(
    (a, b) => a.order - b.order
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 no-print">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Assessment QR &amp; Questions
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Manage the permanent visitor registration QR code and safety assessment versions.
          </p>
        </div>

        {/* Sub-navigation tabs */}
        <div className="inline-flex p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-card">
          {canManageQr && (
            <button
              type="button"
              onClick={() => setActiveTab('qr')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
                activeTab === 'qr'
                  ? 'text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
              style={
                activeTab === 'qr'
                  ? { backgroundColor: 'var(--color-primary, #7C3AED)' }
                  : undefined
              }
            >
              Fixed QR Code
            </button>
          )}
          {(canAddQ || canEditQ || canDeleteQ) && (
            <button
              type="button"
              onClick={() => setActiveTab('questions')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
                activeTab === 'questions'
                  ? 'text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
              style={
                activeTab === 'questions'
                  ? { backgroundColor: 'var(--color-primary, #7C3AED)' }
                  : undefined
              }
            >
              Question Paper
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveTab('versions')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
              activeTab === 'versions'
                ? 'text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
            style={
              activeTab === 'versions'
                ? { backgroundColor: 'var(--color-primary, #7C3AED)' }
                : undefined
            }
          >
            Published Versions ({versions.length})
          </button>
        </div>
      </div>

      <ErrorBanner message={error} />
      {successMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 dark:border-emerald-900 p-3.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300 no-print">
          {successMsg}
        </div>
      )}

      {/* TAB A: FIXED QR CODE */}
      {activeTab === 'qr' && canManageQr && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200/80 dark:border-slate-800 shadow-card flex flex-col items-center text-center">
            {qrLoading ? (
              <LoadingSpinner label="Generating permanent QR code..." />
            ) : qrInfo ? (
              <>
                <div className="flex items-center justify-between w-full mb-4 no-print">
                  <span className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <QrCode className="h-4 w-4 text-[var(--purple-700)]" />
                    Permanent Visitor QR Code
                  </span>
                  <StatusBadge status={qrInfo.isActive ? 'Active' : 'Inactive'} />
                </div>

                <div className="p-6 rounded-2xl bg-white border-2 border-purple-100 shadow-sm">
                  <img
                    src={qrInfo.qrDataUrl}
                    alt="Apollo Tyres Fixed Visitor Registration QR"
                    className="w-60 h-60 object-contain"
                  />
                  <p className="text-xs font-bold text-[var(--purple-700)] mt-3">
                    {settings?.content?.appTitle || 'Apollo Tyres Visitor Assessment'}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5 break-all max-w-xs">
                    {qrInfo.registrationUrl}
                  </p>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-center gap-2 no-print">
                  <button
                    type="button"
                    onClick={handleDownloadPng}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white"
                    style={{ backgroundColor: 'var(--color-primary, #7C3AED)' }}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download PNG
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      exportQrCodePdf({
                        qrDataUrl: qrInfo.qrDataUrl,
                        registrationUrl: qrInfo.registrationUrl,
                        appTitle: settings?.content?.appTitle
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[var(--red)] text-white"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    Download PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Print QR
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700"
                  >
                    {copied ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copied ? 'Copied!' : 'Copy URL'}
                  </button>
                  <a
                    href={qrInfo.registrationUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 text-[var(--purple-700)]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open Form
                  </a>
                </div>
              </>
            ) : null}
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200/80 dark:border-slate-800 shadow-card space-y-5 no-print">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                QR Endpoint &amp; Status Settings
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                This QR code remains fixed for all visitors. Only change the base URL if your
                production frontend domain changes.
              </p>
            </div>

            <form onSubmit={handleSaveQr} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Active Fixed Registration URL
                </label>
                <input
                  type="text"
                  readOnly
                  value={qrInfo?.registrationUrl || ''}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-3 py-2 text-xs text-slate-600 dark:text-slate-300"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Custom Public Frontend Origin (optional override)
                </label>
                <input
                  type="url"
                  placeholder="https://visitors.apollotyres.com"
                  value={qrUrlInput}
                  onChange={(e) => setQrUrlInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Leave blank to use the default environment registration URL.
                </p>
              </div>

              <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    QR Registration Active Status
                  </p>
                  <p className="text-[11px] text-slate-500">
                    When inactive, public visitor scans display an inactive notice.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setQrActiveInput((p) => !p)}
                  className="text-[var(--purple-700)]"
                >
                  {qrActiveInput ? (
                    <ToggleRight className="h-8 w-8 text-emerald-600" />
                  ) : (
                    <ToggleLeft className="h-8 w-8 text-slate-400" />
                  )}
                </button>
              </div>

              <button
                type="submit"
                disabled={qrSaving}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white"
                style={{ backgroundColor: 'var(--color-btn-primary-bg, #7C3AED)' }}
              >
                {qrSaving ? (
                  <ModernLoader type="button" text="Saving…" />
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    Save QR Settings
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB B: QUESTION PAPER MANAGEMENT */}
      {activeTab === 'questions' && (
        <div className="space-y-6">
          {qLoading ? (
            <LoadingSpinner label="Loading question paper..." />
          ) : questionnaire ? (
            <>
              {/* Questionnaire Draft Header & Publish Controls */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-card space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-3">
                    <StatusBadge status={questionnaire.status} />
                    <span className="text-xs text-slate-500">
                      Published Version:{' '}
                      <strong>
                        {questionnaire.publishedVersionNumber
                          ? `v${questionnaire.publishedVersionNumber}`
                          : 'None published yet'}
                      </strong>
                    </span>
                    {questionnaire.documentReference && (
                      <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        Doc Ref: {questionnaire.documentReference}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {canAddQ && (
                      <button
                        type="button"
                        onClick={openAddQuestionModal}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-[var(--purple-600)] text-[var(--purple-700)] hover:bg-purple-50 transition"
                      >
                        <Plus className="h-4 w-4" />
                        Add Question
                      </button>
                    )}
                    {(canAddQ || canEditQ) && (
                      <button
                        type="button"
                        disabled={publishing || sortedQuestions.length === 0}
                        onClick={handlePublish}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white disabled:opacity-50 transition"
                        style={{ backgroundColor: 'var(--color-primary, #7C3AED)' }}
                      >
                        <Send className="h-3.5 w-3.5" />
                        {publishing ? (
                          <ModernLoader type="button" text="Publishing…" />
                        ) : (
                          'Publish Question Paper'
                        )}
                      </button>
                    )}
                  </div>
                </div>

                <form onSubmit={handleSaveMeta} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Assessment Title
                    </label>
                    <input
                      type="text"
                      required
                      disabled={!canEditQ}
                      value={metaForm.title}
                      onChange={(e) => setMetaForm((m) => ({ ...m, title: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Official Pass % (optional)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      placeholder="Leave blank if unset"
                      disabled={!canEditQ}
                      value={metaForm.passPercentage}
                      onChange={(e) =>
                        setMetaForm((m) => ({ ...m, passPercentage: e.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={!canEditQ}
                        checked={metaForm.autoEvaluateEnabled}
                        onChange={(e) =>
                          setMetaForm((m) => ({
                            ...m,
                            autoEvaluateEnabled: e.target.checked
                          }))
                        }
                        className="rounded text-[var(--purple-700)]"
                      />
                      Auto Evaluate
                    </label>
                    {canEditQ && (
                      <button
                        type="submit"
                        disabled={metaSaving}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-900 dark:bg-slate-700 text-white"
                      >
                        <Save className="h-3.5 w-3.5" />
                        Save Draft
                      </button>
                    )}
                  </div>
                </form>
              </div>

              {/* Questions List */}
              {sortedQuestions.length === 0 ? (
                <EmptyState
                  title="No questions configured yet"
                  description="Add official Apollo Tyres visitor safety questions, configure answer keys, and publish to make the assessment live."
                  action={
                    canAddQ && (
                      <button
                        type="button"
                        onClick={openAddQuestionModal}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white"
                        style={{ backgroundColor: 'var(--color-primary, #7C3AED)' }}
                      >
                        <Plus className="h-4 w-4" />
                        Add First Question
                      </button>
                    )
                  }
                />
              ) : (
                <div className="space-y-3">
                  {sortedQuestions.map((q, idx) => {
                    const isUnconfigured = q.isConfigured === false;
                    return (
                      <div
                        key={q.questionId}
                        className={`bg-white dark:bg-slate-900 rounded-2xl p-5 border shadow-card transition ${
                          isUnconfigured
                            ? 'border-amber-300 bg-amber-50/40 dark:bg-amber-950/20'
                            : q.isEnabled
                            ? 'border-slate-200/80 dark:border-slate-800'
                            : 'border-dashed border-slate-300 opacity-65'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="space-y-2 flex-1">
                            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                              <span className="px-2 py-0.5 rounded bg-purple-100 text-[var(--purple-700)]">
                                S.No. {q.order || idx + 1}
                              </span>
                              {isUnconfigured ? (
                                <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300">
                                  Not Configured
                                </span>
                              ) : (
                                <>
                                  <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                    {formatQuestionType(q.type)}
                                  </span>
                                  <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700">
                                    {q.marks} Mark(s)
                                  </span>
                                  <StatusBadge status={q.isEnabled ? 'Active' : 'Inactive'} />
                                  {(!q.correctOptionIds || q.correctOptionIds.length === 0) && (
                                    <span className="text-amber-600 font-semibold">
                                      • Answer key not set
                                    </span>
                                  )}
                                </>
                              )}
                            </div>

                            {isUnconfigured ? (
                              <p className="text-xs text-amber-800 dark:text-amber-200">
                                This question number was blank in the official PDF (
                                {questionnaire.documentReference || 'FR-89S-91/00/14.02.2023'}). It
                                is excluded from the public visitor assessment until you configure
                                it.
                              </p>
                            ) : (
                              <>
                                <p className="text-sm font-bold text-slate-900 dark:text-white">
                                  {q.prompt}
                                </p>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                                  {q.options.map((opt) => {
                                    const isCorrect = q.correctOptionIds?.includes(opt.optionId);
                                    return (
                                      <div
                                        key={opt.optionId}
                                        className={`px-3 py-1.5 rounded-lg text-xs border ${
                                          isCorrect
                                            ? 'bg-emerald-50 border-emerald-300 text-emerald-800 font-semibold'
                                            : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                                        }`}
                                      >
                                        {opt.text} {isCorrect && '✓'}
                                      </div>
                                    );
                                  })}
                                </div>
                                {q.explanation && (
                                  <p className="text-xs text-slate-500 pt-1">
                                    <strong>Explanation:</strong> {q.explanation}
                                  </p>
                                )}
                              </>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {canEditQ && (
                              <>
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => handleMoveQuestion(idx, -1)}
                                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-30"
                                  title="Move Up"
                                >
                                  <ArrowUp className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === sortedQuestions.length - 1}
                                  onClick={() => handleMoveQuestion(idx, 1)}
                                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-30"
                                  title="Move Down"
                                >
                                  <ArrowDown className="h-3.5 w-3.5" />
                                </button>
                                {!isUnconfigured && (
                                  <button
                                    type="button"
                                    onClick={() => handleToggleQuestionEnabled(q)}
                                    className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700"
                                  >
                                    {q.isEnabled ? 'Disable' : 'Enable'}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => openEditQuestionModal(q)}
                                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[var(--purple-700)] inline-flex items-center gap-1"
                                  title={isUnconfigured ? 'Configure Question' : 'Edit Question'}
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                  {isUnconfigured ? 'Configure' : ''}
                                </button>
                              </>
                            )}
                            {canDeleteQ && (
                              <button
                                type="button"
                                onClick={() =>
                                  setDeleteConfirm({ open: true, question: q, loading: false })
                                }
                                className="p-1.5 rounded-lg border border-red-200 text-[var(--red)] hover:bg-red-50"
                                title="Delete Question"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : null}
        </div>
      )}

      {/* TAB C: PUBLISHED VERSIONS */}
      {activeTab === 'versions' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200/80 dark:border-slate-800 shadow-card">
          <div className="flex items-center gap-2 mb-4">
            <History className="h-4 w-4 text-[var(--purple-700)]" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Immutable Published Questionnaire Versions
            </h3>
          </div>
          {versions.length === 0 ? (
            <EmptyState
              title="No published versions yet"
              description="Publishing creates an immutable snapshot so past visitor results are never altered."
            />
          ) : (
            <div className="space-y-3">
              {versions.map((ver) => (
                <div
                  key={ver._id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">
                      Version v{ver.versionNumber} — {ver.title}
                    </p>
                    <p className="text-slate-500 mt-0.5">
                      {ver.totalActiveQuestions} Active Questions • {ver.totalMarks} Total Marks •
                      Auto-Evaluate: {ver.autoEvaluateEnabled ? 'Enabled' : 'Disabled'}
                    </p>
                  </div>
                  <span className="text-slate-400">
                    Published {formatDateTimeIST(ver.publishedAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Question Modal */}
      <Modal
        open={qModalOpen}
        onClose={() => setQModalOpen(false)}
        title={qForm.questionId ? 'Edit Assessment Question' : 'Add Assessment Question'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveQuestion} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Question Prompt *
            </label>
            <textarea
              required
              rows={2}
              value={qForm.prompt}
              onChange={(e) => setQForm((f) => ({ ...f, prompt: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Question Type
              </label>
              <select
                value={qForm.type}
                onChange={(e) => handleTypeChange(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
              >
                <option value="single_choice">Single-Choice MCQ</option>
                <option value="multiple_choice">Multiple-Choice MCQ</option>
                <option value="true_false">True / False</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Marks
              </label>
              <input
                type="number"
                min="0"
                step="0.5"
                required
                value={qForm.marks}
                onChange={(e) => setQForm((f) => ({ ...f, marks: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
              />
            </div>
            <div className="flex items-end gap-4 pb-2">
              <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={qForm.isEnabled}
                  onChange={(e) => setQForm((f) => ({ ...f, isEnabled: e.target.checked }))}
                />
                Enabled
              </label>
              <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={qForm.isRequired}
                  onChange={(e) => setQForm((f) => ({ ...f, isRequired: e.target.checked }))}
                />
                Required
              </label>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-semibold text-slate-700 dark:text-slate-300">
                Answer Options (check the official correct answer(s))
              </label>
              {qForm.type !== 'true_false' && (
                <button
                  type="button"
                  onClick={() =>
                    setQForm((f) => ({
                      ...f,
                      options: [
                        ...f.options,
                        { optionId: `opt_${Math.random().toString(36).slice(2, 8)}`, text: '' }
                      ]
                    }))
                  }
                  className="text-xs font-semibold text-[var(--purple-700)] hover:underline"
                >
                  + Add Option
                </button>
              )}
            </div>

            {qForm.options.map((opt, idx) => {
              const checked = qForm.correctOptionIds.includes(opt.optionId);
              return (
                <div key={opt.optionId} className="flex items-center gap-2">
                  <input
                    type={qForm.type === 'multiple_choice' ? 'checkbox' : 'radio'}
                    name="correctOption"
                    checked={checked}
                    onChange={() => toggleCorrectOption(opt.optionId)}
                    title="Mark as correct answer"
                  />
                  <input
                    type="text"
                    required
                    readOnly={qForm.type === 'true_false'}
                    placeholder={`Option ${idx + 1}`}
                    value={opt.text}
                    onChange={(e) => {
                      const val = e.target.value;
                      setQForm((f) => ({
                        ...f,
                        options: f.options.map((o) =>
                          o.optionId === opt.optionId ? { ...o, text: val } : o
                        )
                      }));
                    }}
                    className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                  />
                  {qForm.type !== 'true_false' && qForm.options.length > 2 && (
                    <button
                      type="button"
                      onClick={() =>
                        setQForm((f) => ({
                          ...f,
                          options: f.options.filter((o) => o.optionId !== opt.optionId),
                          correctOptionIds: f.correctOptionIds.filter(
                            (id) => id !== opt.optionId
                          )
                        }))
                      }
                      className="p-1.5 text-[var(--red)] hover:bg-red-50 rounded-lg"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Answer Explanation (shown after assessment submission)
            </label>
            <textarea
              rows={2}
              value={qForm.explanation}
              onChange={(e) => setQForm((f) => ({ ...f, explanation: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setQModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={qSaving}
              className="px-4 py-2 rounded-xl font-semibold text-white"
              style={{ backgroundColor: 'var(--color-primary, #7C3AED)' }}
            >
              {qSaving ? <ModernLoader type="button" text="Saving…" /> : 'Save Question'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={deleteConfirm.open}
        onClose={() => setDeleteConfirm({ open: false, question: null, loading: false })}
        onConfirm={handleDeleteQuestion}
        title="Delete Question"
        message={`Are you sure you want to remove "${deleteConfirm.question?.prompt}" from the draft questionnaire? Historical assessment results will remain untouched.`}
        confirmLabel="Delete Question"
        loading={deleteConfirm.loading}
      />
    </div>
  );
}
