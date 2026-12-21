import React, { useState, useEffect, useCallback } from 'react';
import {
  CheckCircle2,
  XCircle,
  ArrowLeft,
  ArrowRight,
  Download,
  ShieldCheck,
  AlertTriangle,
  FileCheck2
} from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../api/client';
import { useSettings } from '../../context/SettingsContext';
import { BrandLogo } from '../../components/common/BrandLogo';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { ModernLoader } from '../../components/common/ModernLoader';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { StatusBadge } from '../../components/common/StatusBadge';
import { SearchableSelect } from '../../components/common/SearchableSelect';
import { formatDateTimeIST, formatQuestionType } from '../../utils/formatters';
import { exportVisitorAcknowledgementPdf } from '../../utils/exportUtils';

const STEPS = [
  { num: 1, title: 'Visitor Details' },
  { num: 2, title: 'Safety Assessment' },
  { num: 3, title: 'Health & Safety Declaration' },
  { num: 4, title: 'Assessment Result' },
  { num: 5, title: 'Final Review & Submit' }
];

function normalizeIndianMobileInput(raw) {
  const digits = String(raw || '').replace(/[\s\-()]/g, '');
  if (digits.startsWith('+91')) return digits.slice(3);
  if (digits.startsWith('91') && digits.length === 12) return digits.slice(2);
  if (digits.startsWith('0') && digits.length === 11) return digits.slice(1);
  return digits;
}

const inputClass =
  'w-full rounded-[8px] border-[1.5px] border-[var(--gray-300)] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-sm text-[var(--gray-900)] dark:text-white outline-none transition focus:border-[var(--purple-600)] focus:ring-[3px] focus:ring-[var(--purple-100)]';

const readonlyInputClass =
  'w-full rounded-[8px] border-[1.5px] border-[var(--border)] dark:border-slate-700 bg-[var(--bg-soft)] dark:bg-slate-800/80 px-3 py-2.5 text-sm text-[var(--gray-700)] dark:text-slate-300 cursor-not-allowed';

const primaryBtnClass =
  'inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-[8px] text-[13.5px] font-bold text-white shadow-[var(--shadow-sm)] bg-[var(--color-btn-primary-bg,var(--purple-600))] hover:bg-[var(--purple-700)] transition disabled:opacity-55 disabled:cursor-not-allowed';

const ghostBtnClass =
  'inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-[8px] text-[13px] font-bold bg-white dark:bg-slate-900 text-[var(--purple-700)] dark:text-purple-300 border-[1.5px] border-[var(--gray-300)] dark:border-slate-700 hover:border-[var(--purple-500)] hover:bg-[var(--purple-50)] dark:hover:bg-slate-800 transition disabled:opacity-55';

export function VisitorRegistrationPage() {
  const { settings } = useSettings();
  const [initLoading, setInitLoading] = useState(true);
  const [initData, setInitData] = useState(null);
  const [activeBuAreas, setActiveBuAreas] = useState([]);
  const [activeHostEmployees, setActiveHostEmployees] = useState([]);
  const [error, setError] = useState('');

  const [step, setStep] = useState(1);

  // Step 1: Visitor Details (exact 7 fields in order)
  const [visitorDetails, setVisitorDetails] = useState({
    visitorName: '',
    companyName: '',
    whomToMeet: '',
    buArea: '',
    visitDateString: '',
    visitTimeString: '',
    mobileNumber: ''
  });
  const [checkingMobile, setCheckingMobile] = useState(false);
  const [alreadyRegisteredInfo, setAlreadyRegisteredInfo] = useState(null);

  // Step 2: Safety Assessment (one question at a time)
  const [questionIdx, setQuestionIdx] = useState(0);
  const [answers, setAnswers] = useState({});
  const [submittingAssessment, setSubmittingAssessment] = useState(false);

  // Step 3: Health & Safety Declaration + Signature
  const [declarationAnswers, setDeclarationAnswers] = useState({});
  const [acknowledged, setAcknowledged] = useState(false);
  const [signatureText, setSignatureText] = useState('');

  // Step 4: Backend Assessment Result
  const [attemptToken, setAttemptToken] = useState('');
  const [assessmentSummary, setAssessmentSummary] = useState(null);

  // Step 5: Final submission + confirmation
  const [idempotencyKey] = useState(() =>
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `vis_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
  );
  const [finalSubmitting, setFinalSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState(null);

  const loadInit = useCallback(async () => {
    setInitLoading(true);
    setError('');
    try {
      const [initRes, areasRes, employeesRes] = await Promise.all([
        apiClient.get('/visitors/public/init'),
        apiClient.get('/areas/public').catch(() => null),
        apiClient.get('/employees/public').catch(() => null)
      ]);
      const d = initRes.data.data;
      setInitData(d);

      const dynamicAreas = Array.isArray(areasRes?.data?.data)
        ? areasRes.data.data.map((a) => a.name).filter(Boolean)
        : Array.isArray(d.buAreas)
        ? d.buAreas
        : [];
      setActiveBuAreas(dynamicAreas);

      const dynamicEmployees = Array.isArray(employeesRes?.data?.data)
        ? employeesRes.data.data.map((emp) => emp.name).filter(Boolean)
        : Array.isArray(d.whomToMeetOptions)
        ? d.whomToMeetOptions
        : [];
      setActiveHostEmployees(dynamicEmployees);

      setVisitorDetails((prev) => ({
        ...prev,
        whomToMeet: dynamicEmployees.includes(prev.whomToMeet) ? prev.whomToMeet : '',
        buArea: dynamicAreas.includes(prev.buArea) ? prev.buArea : '',
        visitDateString: d.serverNow.dateString,
        visitTimeString: d.serverNow.timeString
      }));
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to initialize visitor portal.'));
    } finally {
      setInitLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInit();
  }, [loadInit]);

  const activeQuestions = initData?.questionnaire?.questions || [];
  const currentQuestion = activeQuestions[questionIdx];

  const validateStep1 = () => {
    if (!visitorDetails.visitorName.trim() || visitorDetails.visitorName.trim().length < 2) {
      setError('Please enter Visitor Name.');
      return false;
    }
    if (!visitorDetails.companyName.trim() || visitorDetails.companyName.trim().length < 2) {
      setError('Please enter Company Name.');
      return false;
    }
    if (!visitorDetails.whomToMeet.trim()) {
      setError('Please select Whom to Meet.');
      return false;
    }
    if (!visitorDetails.buArea.trim()) {
      setError('Please select BU / Area of Visit.');
      return false;
    }
    const cleanMobile = normalizeIndianMobileInput(visitorDetails.mobileNumber);
    if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
      setError('Please enter a valid 10-digit Indian mobile number (starting with 6-9).');
      return false;
    }
    setError('');
    return true;
  };

  const handleStep1Next = async (e) => {
    e.preventDefault();
    if (!validateStep1()) return;
    if (activeQuestions.length === 0) {
      setError('No published safety assessment questions are currently available.');
      return;
    }

    setCheckingMobile(true);
    setError('');
    try {
      const cleanMobile = normalizeIndianMobileInput(visitorDetails.mobileNumber);
      const res = await apiClient.post('/visitors/public/check-mobile', {
        mobileNumber: cleanMobile
      });
      if (res.data?.data?.alreadyRegistered) {
        setAlreadyRegisteredInfo(res.data.data);
        return;
      }
      setAlreadyRegisteredInfo(null);
      setStep(2);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to verify visitor registration status.'));
    } finally {
      setCheckingMobile(false);
    }
  };

  const handleSelectOption = (question, optionId) => {
    setAnswers((prev) => {
      const existing = prev[question.questionId] || [];
      if (question.type === 'multiple_choice') {
        const next = existing.includes(optionId)
          ? existing.filter((id) => id !== optionId)
          : [...existing, optionId];
        return { ...prev, [question.questionId]: next };
      }
      return { ...prev, [question.questionId]: [optionId] };
    });
  };

  const handleQuestionNext = async () => {
    if (!currentQuestion) return;
    const selected = answers[currentQuestion.questionId] || [];
    if (currentQuestion.isRequired && selected.length === 0) {
      setError('Please select an answer before continuing.');
      return;
    }
    setError('');

    if (questionIdx < activeQuestions.length - 1) {
      setQuestionIdx((i) => i + 1);
      return;
    }

    setSubmittingAssessment(true);
    try {
      const payload = {
        visitorDetails,
        answers: activeQuestions.map((q) => ({
          questionId: q.questionId,
          selectedOptionIds: answers[q.questionId] || []
        }))
      };
      const res = await apiClient.post('/visitors/public/assessment/submit', payload);
      setAttemptToken(res.data.data.attemptToken);
      setAssessmentSummary(res.data.data.summary);
      setStep(3);
    } catch (err) {
      if (err?.response?.data?.code === 'ALREADY_REGISTERED_ACTIVE') {
        setAlreadyRegisteredInfo({
          alreadyRegistered: true,
          message: err.response.data.message,
          activeVisitor: err.response.data.details || null
        });
        setStep(1);
        return;
      }
      setError(getApiErrorMessage(err, 'Failed to submit assessment.'));
    } finally {
      setSubmittingAssessment(false);
    }
  };

  const handleStep3Next = (e) => {
    e.preventDefault();
    const declarations = initData?.healthDeclarations || [];
    for (const decl of declarations) {
      if (decl.required && !declarationAnswers[decl.id]) {
        setError(`Please select Yes or No for: "${decl.text}"`);
        return;
      }
    }
    if (!acknowledged) {
      setError('Please accept the mandatory declaration acknowledgement.');
      return;
    }
    if (!signatureText.trim() || signatureText.trim().length < 2) {
      setError('Please enter your full name as signature before continuing.');
      return;
    }
    setError('');
    setStep(4);
  };

  const handleFinalSubmit = async () => {
    setError('');
    setFinalSubmitting(true);
    try {
      const declarations = initData?.healthDeclarations || [];
      const payload = {
        visitorDetails,
        attemptToken,
        healthDeclaration: {
          responses: declarations.map((d) => ({
            declarationId: d.id,
            answer: declarationAnswers[d.id] || 'No'
          })),
          acknowledged: true
        },
        signatureText: signatureText.trim(),
        submissionIdempotencyKey: idempotencyKey
      };
      const res = await apiClient.post('/visitors/public/register', payload);
      setConfirmation(res.data.data);
    } catch (err) {
      if (err?.response?.data?.code === 'ALREADY_REGISTERED_ACTIVE') {
        setAlreadyRegisteredInfo({
          alreadyRegistered: true,
          message: err.response.data.message,
          activeVisitor: err.response.data.details || null
        });
        setStep(1);
        return;
      }
      setError(getApiErrorMessage(err, 'Failed to complete final registration.'));
    } finally {
      setFinalSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{
        background:
          'radial-gradient(circle at 12% 15%, var(--purple-100, #EDE9FE) 0%, transparent 42%), radial-gradient(circle at 88% 85%, var(--purple-50, #F6F4FE) 0%, transparent 45%), var(--color-app-bg, var(--bg-soft, #FBFAFD))'
      }}
    >
      {/* Top Corporate Header (Hostel Management Style) */}
      <header className="bg-white dark:bg-slate-900 border-b border-[var(--border)] dark:border-slate-800 px-4 py-3.5 shadow-[var(--shadow-sm)]">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-4">
          <BrandLogo />
          <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-[var(--purple-100)] text-[var(--purple-700)]">
            Visitor Portal
          </span>
        </div>
      </header>

      <main className="flex-1 px-4 py-6 sm:py-8">
        <div className="max-w-3xl mx-auto space-y-5 fade-in-view">
          {/* Welcome Heading & Subtitle Card */}
          <div className="bg-white dark:bg-slate-900 rounded-[18px] px-6 py-5 border border-[var(--border)] dark:border-slate-800 shadow-[var(--shadow-md)] text-center space-y-1.5">
            <h1 className="font-head text-xl sm:text-2xl font-extrabold text-[var(--purple-900)] dark:text-white tracking-tight">
              {settings?.content?.visitorRegistrationHeading ||
                'Apollo Tyres Visitor Registration & Safety Assessment'}
            </h1>
            <p className="text-xs sm:text-[13.5px] text-[var(--gray-700)] dark:text-slate-400">
              {settings?.content?.instructionMessage ||
                'Please complete all five steps carefully before entering the premises.'}
            </p>
          </div>

          {initLoading ? (
            <LoadingSpinner label="Loading Apollo Tyres visitor assessment..." />
          ) : initData && !initData.qrActive ? (
            <div className="bg-white dark:bg-slate-900 rounded-[12px] p-8 border border-[#EFC7CD] text-center shadow-[var(--shadow-sm)]">
              <div className="h-12 w-12 rounded-full bg-[var(--red-bg)] text-[var(--red)] flex items-center justify-center mx-auto mb-3">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <h2 className="font-head text-lg font-extrabold text-[var(--gray-900)] dark:text-white">
                Visitor Registration Currently Inactive
              </h2>
              <p className="text-xs text-[var(--gray-500)] mt-1">
                Please contact Apollo Tyres Security or Super Admin for assistance.
              </p>
            </div>
          ) : initData && (!initData.questionnaire || activeQuestions.length === 0) ? (
            <div className="bg-white dark:bg-slate-900 rounded-[12px] p-8 border border-[#F6DFB0] text-center shadow-[var(--shadow-sm)]">
              <div className="h-12 w-12 rounded-full bg-[var(--amber-bg)] text-[var(--amber)] flex items-center justify-center mx-auto mb-3">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <h2 className="font-head text-lg font-extrabold text-[var(--gray-900)] dark:text-white">
                Assessment Portal Setup Incomplete
              </h2>
              <p className="text-xs text-[var(--gray-500)] mt-1">
                The official safety questionnaire has not yet been published by Super Admin.
              </p>
            </div>
          ) : confirmation ? (
            /* FINAL CONFIRMATION SCREEN */
            <div className="bg-white dark:bg-slate-900 rounded-[18px] border border-[var(--border)] shadow-[var(--shadow-md)] overflow-hidden fade-in-view">
              <div
                className="text-white p-6 text-center space-y-2"
                style={{ backgroundColor: 'var(--green, #1D8A5E)' }}
              >
                <ShieldCheck className="h-12 w-12 mx-auto" />
                <h2 className="font-head text-xl font-extrabold">
                  Registration Completed Successfully
                </h2>
                <p className="text-xs text-white/90">
                  Your Apollo Tyres Visitor ID and safety assessment record have been saved.
                </p>
              </div>

              <div className="p-6 space-y-5 text-xs">
                <div className="p-4 rounded-[12px] bg-[var(--purple-50)] dark:bg-purple-950/30 border border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <span className="text-[var(--gray-500)] font-semibold block">
                      Unique Visitor ID
                    </span>
                    <span className="font-head text-xl font-extrabold text-[var(--purple-700)] dark:text-purple-300">
                      {confirmation.visitorId}
                    </span>
                  </div>
                  <StatusBadge status={confirmation.validityStatus || 'Active'} />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 rounded-[10px] bg-[var(--bg-soft)] border border-[var(--border)] dark:bg-slate-800/60">
                    <span className="text-[var(--gray-500)] block">Visitor Name</span>
                    <strong className="text-sm text-[var(--gray-900)] dark:text-white">
                      {confirmation.visitorName}
                    </strong>
                  </div>
                  <div className="p-3 rounded-[10px] bg-[var(--bg-soft)] border border-[var(--border)] dark:bg-slate-800/60">
                    <span className="text-[var(--gray-500)] block">Company Name</span>
                    <strong className="text-sm text-[var(--gray-900)] dark:text-white">
                      {confirmation.companyName}
                    </strong>
                  </div>
                  <div className="p-3 rounded-[10px] bg-[var(--bg-soft)] border border-[var(--border)] dark:bg-slate-800/60">
                    <span className="text-[var(--gray-500)] block">Whom to Meet / BU Area</span>
                    <strong className="text-[var(--gray-900)] dark:text-white">
                      {confirmation.whomToMeet} ({confirmation.buArea})
                    </strong>
                  </div>
                  <div className="p-3 rounded-[10px] bg-[var(--bg-soft)] border border-[var(--border)] dark:bg-slate-800/60">
                    <span className="text-[var(--gray-500)] block">Valid Until (Expiry)</span>
                    <strong className="text-[var(--gray-900)] dark:text-white">
                      {formatDateTimeIST(confirmation.expiryDate)}
                    </strong>
                  </div>
                </div>

                <div className="p-4 rounded-[10px] border border-[var(--border)] dark:border-slate-800 flex items-center justify-between">
                  <div>
                    <span className="text-[var(--gray-500)] block">Safety Assessment Score</span>
                    <strong className="text-sm text-[var(--gray-900)] dark:text-white">
                      {confirmation.assessment?.obtainedMarks} /{' '}
                      {confirmation.assessment?.maximumMarks} (
                      {confirmation.assessment?.percentage}%)
                    </strong>
                  </div>
                  <StatusBadge status={confirmation.assessment?.assessmentStatus} />
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() =>
                      exportVisitorAcknowledgementPdf(
                        confirmation,
                        settings?.content?.appTitle
                      )
                    }
                    className={primaryBtnClass}
                  >
                    <Download className="h-4 w-4" />
                    Download Acknowledgement PDF
                  </button>
                </div>
              </div>
            </div>
          ) : alreadyRegisteredInfo ? (
            /* ALREADY REGISTERED WITH ACTIVE VALIDITY */
            <div className="bg-white dark:bg-slate-900 rounded-[18px] border border-[var(--border)] shadow-[var(--shadow-md)] overflow-hidden fade-in-view">
              <div
                className="text-white p-6 text-center space-y-2"
                style={{ backgroundColor: 'var(--green, #1D8A5E)' }}
              >
                <ShieldCheck className="h-12 w-12 mx-auto" />
                <h2 className="font-head text-xl font-extrabold">Already Registered</h2>
                <p className="text-xs text-white/90">
                  {alreadyRegisteredInfo.message ||
                    'This mobile number already has an active visitor pass. A new safety assessment is not required until the current validity expires.'}
                </p>
              </div>

              <div className="p-6 space-y-4 text-xs">
                {alreadyRegisteredInfo.activeVisitor && (
                  <>
                    <div className="p-4 rounded-[12px] bg-[var(--purple-50)] dark:bg-purple-950/30 border border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <span className="text-[var(--gray-500)] font-semibold block">
                          Active Visitor ID
                        </span>
                        <span className="font-head text-xl font-extrabold text-[var(--purple-700)] dark:text-purple-300">
                          {alreadyRegisteredInfo.activeVisitor.visitorId}
                        </span>
                      </div>
                      <StatusBadge
                        status={alreadyRegisteredInfo.activeVisitor.validityStatus || 'Active'}
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="p-3 rounded-[10px] bg-[var(--bg-soft)] border border-[var(--border)] dark:bg-slate-800/60">
                        <span className="text-[var(--gray-500)] block">Visitor Name</span>
                        <strong className="text-sm text-[var(--gray-900)] dark:text-white">
                          {alreadyRegisteredInfo.activeVisitor.visitorName}
                        </strong>
                      </div>
                      <div className="p-3 rounded-[10px] bg-[var(--bg-soft)] border border-[var(--border)] dark:bg-slate-800/60">
                        <span className="text-[var(--gray-500)] block">Valid Until (Expiry)</span>
                        <strong className="text-[var(--gray-900)] dark:text-white">
                          {formatDateTimeIST(alreadyRegisteredInfo.activeVisitor.expiryDate)}
                        </strong>
                      </div>
                    </div>
                  </>
                )}

                <div className="flex justify-center pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAlreadyRegisteredInfo(null);
                      setError('');
                    }}
                    className={ghostBtnClass}
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back to Visitor Details
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* 5-STEP WIZARD */
            <>
              {/* 5-Step Instruction & Progress Section */}
              <div className="bg-white dark:bg-slate-900 rounded-[12px] p-4 border border-[var(--border)] dark:border-slate-800 shadow-[var(--shadow-sm)]">
                <div className="grid grid-cols-5 gap-2">
                  {STEPS.map((s) => {
                    const active = step === s.num;
                    const completed = step > s.num;
                    return (
                      <div key={s.num} className="text-center space-y-1.5">
                        <div
                          className={`mx-auto h-8 w-8 rounded-full flex items-center justify-center text-xs font-extrabold transition ${
                            completed
                              ? 'bg-[var(--green)] text-white'
                              : active
                              ? 'bg-[var(--purple-600)] text-white shadow-[0_0_0_4px_var(--purple-100)]'
                              : 'bg-[var(--gray-100)] dark:bg-slate-800 text-[var(--gray-500)] border border-[var(--border)]'
                          }`}
                        >
                          {completed ? '✓' : s.num}
                        </div>
                        <p
                          className={`text-[10px] sm:text-[11px] leading-tight ${
                            completed
                              ? 'text-[var(--green)] font-semibold'
                              : active
                              ? 'text-[var(--purple-700)] dark:text-purple-300 font-bold'
                              : 'text-[var(--gray-500)] font-semibold'
                          }`}
                        >
                          {s.title}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              <ErrorBanner message={error} />

              {/* STEP 1 – VISITOR DETAILS */}
              {step === 1 && (
                <form
                  onSubmit={handleStep1Next}
                  className="bg-white dark:bg-slate-900 rounded-[12px] p-6 border border-[var(--border)] dark:border-slate-800 shadow-[var(--shadow-sm)] space-y-4 text-xs"
                >
                  <h2 className="font-head text-base font-extrabold text-[var(--purple-900)] dark:text-white">
                    Step 1 — Visitor Details
                  </h2>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[12.5px] font-semibold text-[var(--gray-700)] dark:text-slate-300 mb-1.5">
                        1. Visitor Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={visitorDetails.visitorName}
                        onChange={(e) =>
                          setVisitorDetails((v) => ({ ...v, visitorName: e.target.value }))
                        }
                        placeholder="Enter your full name"
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className="block text-[12.5px] font-semibold text-[var(--gray-700)] dark:text-slate-300 mb-1.5">
                        2. Company Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={visitorDetails.companyName}
                        onChange={(e) =>
                          setVisitorDetails((v) => ({ ...v, companyName: e.target.value }))
                        }
                        placeholder="Organization / Vendor name"
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="visitor-whom-to-meet-select"
                        className="block text-[12.5px] font-semibold text-[var(--gray-700)] dark:text-slate-300 mb-1.5"
                      >
                        3. Whom to Meet *
                      </label>
                      <SearchableSelect
                        id="visitor-whom-to-meet-select"
                        options={activeHostEmployees}
                        value={visitorDetails.whomToMeet}
                        loading={initLoading}
                        onChange={(selectedEmployee) => {
                          setVisitorDetails((v) => ({ ...v, whomToMeet: selectedEmployee }));
                          if (error) setError('');
                        }}
                        placeholder="Select Whom to Meet"
                        searchPlaceholder="Search employee by name..."
                        emptyMessage="No matching active employees found."
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="visitor-bu-area-select"
                        className="block text-[12.5px] font-semibold text-[var(--gray-700)] dark:text-slate-300 mb-1.5"
                      >
                        4. BU / Area of Visit *
                      </label>
                      <SearchableSelect
                        id="visitor-bu-area-select"
                        options={activeBuAreas}
                        value={visitorDetails.buArea}
                        loading={initLoading}
                        onChange={(selectedArea) => {
                          setVisitorDetails((v) => ({ ...v, buArea: selectedArea }));
                          if (error) setError('');
                        }}
                        placeholder="Select BU / Area of Visit"
                        searchPlaceholder="Search BU / Area of Visit..."
                        emptyMessage="No matching active areas found."
                      />
                    </div>

                    <div>
                      <label className="block text-[12.5px] font-semibold text-[var(--gray-700)] dark:text-slate-300 mb-1.5">
                        5. Date
                      </label>
                      <input
                        type="text"
                        readOnly
                        value={visitorDetails.visitDateString}
                        className={readonlyInputClass}
                      />
                    </div>

                    <div>
                      <label className="block text-[12.5px] font-semibold text-[var(--gray-700)] dark:text-slate-300 mb-1.5">
                        6. Time
                      </label>
                      <input
                        type="text"
                        readOnly
                        value={visitorDetails.visitTimeString}
                        className={readonlyInputClass}
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[12.5px] font-semibold text-[var(--gray-700)] dark:text-slate-300 mb-1.5">
                        7. Mobile Number (10-digit Indian format) *
                      </label>
                      <input
                        type="tel"
                        required
                        value={visitorDetails.mobileNumber}
                        onChange={(e) => {
                          setAlreadyRegisteredInfo(null);
                          setError('');
                          setVisitorDetails((v) => ({ ...v, mobileNumber: e.target.value }));
                        }}
                        placeholder="e.g. 9876543210"
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="submit"
                      disabled={checkingMobile}
                      className={primaryBtnClass}
                    >
                      {checkingMobile ? (
                        <ModernLoader type="button" text="Checking..." />
                      ) : (
                        <>
                          Proceed to Safety Assessment
                          <ArrowRight className="h-4 w-4" />
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}

              {/* STEP 2 – SAFETY ASSESSMENT (ONE QUESTION AT A TIME) */}
              {step === 2 && currentQuestion && (
                <div className="bg-white dark:bg-slate-900 rounded-[12px] p-6 border border-[var(--border)] dark:border-slate-800 shadow-[var(--shadow-sm)] space-y-5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--purple-700)] dark:text-purple-300">
                        S.No. {currentQuestion.order || questionIdx + 1} of {activeQuestions.length}
                      </span>
                      <p className="text-xs text-[var(--gray-500)]">
                        {formatQuestionType(currentQuestion.type)} • {currentQuestion.marks}{' '}
                        Mark(s)
                      </p>
                    </div>
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[var(--purple-100)] text-[var(--purple-700)]">
                      {Math.round(((questionIdx + 1) / activeQuestions.length) * 100)}%
                    </span>
                  </div>

                  <div className="w-full h-2 rounded-full bg-[var(--gray-100)] dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full transition-all rounded-full"
                      style={{
                        width: `${((questionIdx + 1) / activeQuestions.length) * 100}%`,
                        background:
                          'linear-gradient(90deg, var(--purple-600, #7C3AED) 0%, var(--purple-500, #8B5CF6) 100%)'
                      }}
                    />
                  </div>

                  <h3 className="font-head text-base sm:text-lg font-extrabold text-[var(--gray-900)] dark:text-white">
                    {currentQuestion.prompt}
                  </h3>

                  <div className="space-y-2.5">
                    {currentQuestion.options.map((opt) => {
                      const selected = (
                        answers[currentQuestion.questionId] || []
                      ).includes(opt.optionId);
                      return (
                        <button
                          key={opt.optionId}
                          type="button"
                          onClick={() => handleSelectOption(currentQuestion, opt.optionId)}
                          className={`w-full text-left p-4 rounded-[10px] border-[1.5px] text-sm font-semibold transition flex items-center gap-3 ${
                            selected
                              ? 'border-[var(--purple-600)] bg-[var(--purple-50)] dark:bg-purple-950/30 text-[var(--purple-900)] dark:text-purple-200 ring-2 ring-[var(--purple-100)]'
                              : 'border-[var(--gray-300)] dark:border-slate-700 bg-white dark:bg-slate-900 text-[var(--gray-900)] dark:text-slate-200 hover:border-[var(--purple-500)] hover:bg-[var(--purple-50)]/60 dark:hover:bg-slate-800'
                          }`}
                        >
                          <span
                            className={`h-4 w-4 shrink-0 flex items-center justify-center border text-[11px] ${
                              currentQuestion.type === 'multiple_choice'
                                ? 'rounded-[4px]'
                                : 'rounded-full'
                            } ${
                              selected
                                ? 'bg-[var(--purple-600)] border-[var(--purple-600)] text-white'
                                : 'border-[var(--gray-300)]'
                            }`}
                          >
                            {selected && '✓'}
                          </span>
                          <span>{opt.text}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-[var(--border)] dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        if (questionIdx > 0) setQuestionIdx((i) => i - 1);
                        else setStep(1);
                      }}
                      className={ghostBtnClass}
                    >
                      <ArrowLeft className="h-4 w-4" />
                      Previous
                    </button>

                    <button
                      type="button"
                      disabled={submittingAssessment}
                      onClick={handleQuestionNext}
                      className={primaryBtnClass}
                    >
                      {submittingAssessment ? (
                        <ModernLoader type="button" text="Evaluating…" />
                      ) : (
                        <>
                          {questionIdx < activeQuestions.length - 1
                            ? 'Next Question'
                            : 'Submit Assessment'}
                          <ArrowRight className="h-4 w-4" />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 3 – HEALTH & SAFETY DECLARATION */}
              {step === 3 && (
                <form
                  onSubmit={handleStep3Next}
                  className="bg-white dark:bg-slate-900 rounded-[12px] p-6 border border-[var(--border)] dark:border-slate-800 shadow-[var(--shadow-sm)] space-y-5 text-xs"
                >
                  <div>
                    <h2 className="font-head text-base font-extrabold text-[var(--purple-900)] dark:text-white">
                      Step 3 — Health &amp; Safety Declaration
                    </h2>
                    <p className="text-[var(--gray-500)] mt-0.5">
                      Please answer all declarations accurately and enter your full name as
                      signature.
                    </p>
                  </div>

                  {(initData?.healthDeclarations || []).length === 0 ? (
                    <div className="p-4 rounded-[8px] bg-[var(--amber-bg)] border border-[#F6DFB0] text-[var(--amber)]">
                      No custom health declaration items have been configured by Super Admin yet.
                      Please confirm the mandatory acknowledgement and sign below.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {initData.healthDeclarations.map((decl, idx) => (
                        <div
                          key={decl.id}
                          className="p-4 rounded-[10px] border border-[var(--border)] dark:border-slate-800 bg-[var(--bg-soft)]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <p className="text-sm font-medium text-[var(--gray-900)] dark:text-slate-200">
                            {idx + 1}. {decl.text} {decl.required && '*'}
                          </p>
                          <div className="flex items-center gap-4 shrink-0">
                            {['Yes', 'No'].map((opt) => (
                              <label
                                key={opt}
                                className="inline-flex items-center gap-1.5 font-semibold text-[var(--gray-700)] dark:text-slate-200 cursor-pointer"
                              >
                                <input
                                  type="radio"
                                  name={`decl_${decl.id}`}
                                  value={opt}
                                  checked={declarationAnswers[decl.id] === opt}
                                  onChange={() =>
                                    setDeclarationAnswers((prev) => ({
                                      ...prev,
                                      [decl.id]: opt
                                    }))
                                  }
                                  className="accent-[var(--purple-600)]"
                                />
                                {opt}
                              </label>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <label className="flex items-start gap-2.5 p-4 rounded-[10px] bg-[var(--purple-50)] dark:bg-purple-950/20 border border-[var(--border)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={acknowledged}
                      onChange={(e) => setAcknowledged(e.target.checked)}
                      className="mt-0.5 accent-[var(--purple-600)]"
                    />
                    <span className="text-xs font-semibold text-[var(--gray-900)] dark:text-slate-200">
                      {initData?.declarationAcknowledgementText}
                    </span>
                  </label>

                  <div>
                    <label className="block text-[12.5px] font-semibold text-[var(--gray-700)] dark:text-slate-300 mb-1.5">
                      Signature *
                    </label>
                    <input
                      type="text"
                      required
                      value={signatureText}
                      onChange={(e) => setSignatureText(e.target.value)}
                      placeholder="Enter your full name as signature"
                      className={inputClass}
                    />
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className={ghostBtnClass}
                    >
                      <ArrowLeft className="h-4 w-4" />
                      Previous
                    </button>
                    <button type="submit" className={primaryBtnClass}>
                      Continue to Assessment Result
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </form>
              )}

              {/* STEP 4 – ASSESSMENT RESULT */}
              {step === 4 && assessmentSummary && (
                <div className="bg-white dark:bg-slate-900 rounded-[12px] p-6 border border-[var(--border)] dark:border-slate-800 shadow-[var(--shadow-sm)] space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h2 className="font-head text-lg font-extrabold text-[var(--purple-900)] dark:text-white">
                        Step 4 — Safety Assessment Result
                      </h2>
                      <p className="text-xs text-[var(--gray-500)]">
                        Visitor: <strong className="text-[var(--gray-900)]">{assessmentSummary.visitorName}</strong>
                      </p>
                    </div>
                    <StatusBadge status={assessmentSummary.assessmentStatus} />
                  </div>

                  <div
                    className={`grid grid-cols-2 ${
                      assessmentSummary.autoEvaluateEnabled
                        ? 'sm:grid-cols-3 lg:grid-cols-6'
                        : 'sm:grid-cols-4'
                    } gap-3 text-center text-xs`}
                  >
                    <div className="p-3 rounded-[10px] bg-[var(--gray-100)] dark:bg-slate-800/60">
                      <span className="text-[var(--gray-500)] block">Evaluated</span>
                      <strong className="font-head text-base text-[var(--gray-900)] dark:text-white">
                        {assessmentSummary.totalQuestionsEvaluated}
                      </strong>
                    </div>
                    <div className="p-3 rounded-[10px] bg-[var(--gray-100)] dark:bg-slate-800/60">
                      <span className="text-[var(--gray-500)] block">Max Marks</span>
                      <strong className="font-head text-base text-[var(--gray-900)] dark:text-white">
                        {assessmentSummary.maximumMarks}
                      </strong>
                    </div>
                    <div className="p-3 rounded-[10px] bg-[var(--purple-50)] dark:bg-purple-950/30">
                      <span className="text-[var(--gray-700)] block">Obtained</span>
                      <strong className="font-head text-base text-[var(--purple-700)]">
                        {assessmentSummary.obtainedMarks}
                      </strong>
                    </div>
                    <div className="p-3 rounded-[10px] bg-[var(--purple-50)] dark:bg-purple-950/30">
                      <span className="text-[var(--gray-700)] block">Percentage</span>
                      <strong className="font-head text-base text-[var(--purple-700)]">
                        {assessmentSummary.percentage}%
                      </strong>
                    </div>
                    {assessmentSummary.autoEvaluateEnabled && (
                      <>
                        <div className="p-3 rounded-[10px] bg-[var(--green-bg)] dark:bg-emerald-950/30">
                          <span className="text-[var(--green)] block">Correct</span>
                          <strong className="font-head text-base text-[var(--green)]">
                            {assessmentSummary.correctCount}
                          </strong>
                        </div>
                        <div className="p-3 rounded-[10px] bg-[var(--red-bg)] dark:bg-red-950/30">
                          <span className="text-[var(--red)] block">Incorrect</span>
                          <strong className="font-head text-base text-[var(--red)]">
                            {assessmentSummary.incorrectCount}
                          </strong>
                        </div>
                      </>
                    )}
                  </div>

                  {!assessmentSummary.autoEvaluateEnabled && (
                    <div className="p-3.5 rounded-[8px] bg-[var(--amber-bg)] dark:bg-amber-950/30 border border-[#F6DFB0] dark:border-amber-900 text-xs text-[var(--amber)] dark:text-amber-200">
                      Your answers have been recorded under questionnaire version{' '}
                      <strong>v{assessmentSummary.versionNumber}</strong>. Correct and incorrect
                      answers are only displayed once the Super Admin configures the official answer
                      key.
                    </div>
                  )}

                  <div className="space-y-3">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--gray-500)]">
                      Question-Wise Review
                    </h3>
                    {assessmentSummary.questionBreakdown.map((q, idx) => {
                      const optMap = new Map(q.options.map((o) => [o.optionId, o.text]));
                      const yourAns = q.selectedOptionIds
                        .map((id) => optMap.get(id) || id)
                        .join(', ');
                      const corrAns = q.correctOptionIds
                        .map((id) => optMap.get(id) || id)
                        .join(', ');

                      return (
                        <div
                          key={q.questionId}
                          className="p-4 rounded-[10px] border border-[var(--border)] dark:border-slate-800 space-y-2 text-xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-bold text-[var(--gray-900)] dark:text-white">
                              S.No. {q.order || idx + 1}. {q.prompt}
                            </p>
                            {q.isCorrect === true && (
                              <CheckCircle2 className="h-4 w-4 text-[var(--green)] shrink-0" />
                            )}
                            {q.isCorrect === false && (
                              <XCircle className="h-4 w-4 text-[var(--red)] shrink-0" />
                            )}
                          </div>
                          <p>
                            <span className="text-[var(--gray-500)]">Your Answer:</span>{' '}
                            <strong className="text-[var(--gray-900)] dark:text-white">
                              {yourAns || 'None'}
                            </strong>
                          </p>
                          {assessmentSummary.autoEvaluateEnabled && (
                            <p className="text-[var(--green)] dark:text-emerald-300">
                              <span>Official Answer:</span> <strong>{corrAns}</strong>
                            </p>
                          )}
                          {q.explanation && (
                            <p className="text-[var(--gray-700)] bg-[var(--purple-50)] dark:bg-slate-800/60 p-2 rounded-[8px]">
                              {q.explanation}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <button
                      type="button"
                      onClick={() => setStep(3)}
                      className={ghostBtnClass}
                    >
                      <ArrowLeft className="h-4 w-4" />
                      Previous
                    </button>
                    <button
                      type="button"
                      onClick={() => setStep(5)}
                      className={primaryBtnClass}
                    >
                      Review &amp; Proceed
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 5 – FINAL REVIEW & SUBMISSION */}
              {step === 5 && (
                <div className="bg-white dark:bg-slate-900 rounded-[12px] p-6 border border-[var(--border)] dark:border-slate-800 shadow-[var(--shadow-sm)] space-y-5 text-xs">
                  <div className="flex items-center gap-2">
                    <FileCheck2 className="h-5 w-5 text-[var(--purple-700)]" />
                    <h2 className="font-head text-base font-extrabold text-[var(--purple-900)] dark:text-white">
                      Step 5 — Final Review &amp; Submission
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3 rounded-[10px] bg-[var(--bg-soft)] border border-[var(--border)] dark:bg-slate-800/60">
                      <span className="text-[var(--gray-500)] block">Visitor Name</span>
                      <strong className="text-[var(--gray-900)] dark:text-white">
                        {visitorDetails.visitorName}
                      </strong>
                    </div>
                    <div className="p-3 rounded-[10px] bg-[var(--bg-soft)] border border-[var(--border)] dark:bg-slate-800/60">
                      <span className="text-[var(--gray-500)] block">Company Name</span>
                      <strong className="text-[var(--gray-900)] dark:text-white">
                        {visitorDetails.companyName}
                      </strong>
                    </div>
                    <div className="p-3 rounded-[10px] bg-[var(--bg-soft)] border border-[var(--border)] dark:bg-slate-800/60">
                      <span className="text-[var(--gray-500)] block">Whom to Meet</span>
                      <strong className="text-[var(--gray-900)] dark:text-white">
                        {visitorDetails.whomToMeet}
                      </strong>
                    </div>
                    <div className="p-3 rounded-[10px] bg-[var(--bg-soft)] border border-[var(--border)] dark:bg-slate-800/60">
                      <span className="text-[var(--gray-500)] block">BU / Area of Visit</span>
                      <strong className="text-[var(--gray-900)] dark:text-white">
                        {visitorDetails.buArea}
                      </strong>
                    </div>
                    <div className="p-3 rounded-[10px] bg-[var(--bg-soft)] border border-[var(--border)] dark:bg-slate-800/60">
                      <span className="text-[var(--gray-500)] block">Date &amp; Time (IST)</span>
                      <strong className="text-[var(--gray-900)] dark:text-white">
                        {visitorDetails.visitDateString} {visitorDetails.visitTimeString}
                      </strong>
                    </div>
                    <div className="p-3 rounded-[10px] bg-[var(--bg-soft)] border border-[var(--border)] dark:bg-slate-800/60">
                      <span className="text-[var(--gray-500)] block">Mobile Number</span>
                      <strong className="text-[var(--gray-900)] dark:text-white">
                        {visitorDetails.mobileNumber}
                      </strong>
                    </div>
                  </div>

                  <div className="p-4 rounded-[10px] border border-[var(--border)] bg-[var(--purple-50)] flex items-center justify-between">
                    <div>
                      <span className="text-[var(--gray-700)] block">
                        Safety Assessment Completed
                      </span>
                      <strong className="text-sm text-[var(--purple-900)]">
                        Marks: {assessmentSummary?.obtainedMarks} /{' '}
                        {assessmentSummary?.maximumMarks} ({assessmentSummary?.percentage}%)
                      </strong>
                    </div>
                    <StatusBadge status={assessmentSummary?.assessmentStatus} />
                  </div>

                  <div className="p-4 rounded-[10px] border border-[var(--border)] dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <span className="text-[var(--gray-500)] block">
                        Health &amp; Safety Declaration
                      </span>
                      <strong className="text-[var(--green)]">
                        Completed &amp; Acknowledged
                      </strong>
                    </div>
                    {signatureText.trim() && (
                      <div>
                        <span className="text-[var(--gray-500)] block mb-1">
                          Signature
                        </span>
                        <div className="px-3 py-2 bg-[var(--bg-soft)] border border-[var(--border)] rounded-[8px] font-semibold text-[var(--gray-900)] dark:text-white">
                          {signatureText.trim()}
                        </div>
                      </div>
                    )}
                  </div>

                  {!initData?.validityConfigured && (
                    <div className="p-3.5 rounded-[8px] bg-[var(--amber-bg)] border border-[#F6DFB0] text-xs text-[var(--amber)]">
                      <strong>Administrator Notice:</strong> Visitor Validity Duration is not yet
                      configured in Admin Panel. Final submission requires validity rules to be
                      configured by Super Admin so an expiry date can be calculated.
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-2">
                    <button
                      type="button"
                      disabled={finalSubmitting}
                      onClick={() => setStep(4)}
                      className={ghostBtnClass}
                    >
                      <ArrowLeft className="h-4 w-4" />
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={finalSubmitting}
                      onClick={handleFinalSubmit}
                      className={primaryBtnClass}
                    >
                      {finalSubmitting ? (
                        <ModernLoader type="button" text="Submitting…" />
                      ) : (
                        <>
                          Final Submit
                          <CheckCircle2 className="h-4 w-4" />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </main>

      <footer className="py-4 border-t border-[var(--border)] dark:border-slate-800 text-center text-[11px] text-[var(--gray-500)]">
        {settings?.content?.footerText}
      </footer>
    </div>
  );
}
