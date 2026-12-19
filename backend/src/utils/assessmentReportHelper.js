export const DEFAULT_DECLARATION_TEXT =
  'I hereby declare that I understood and accepted the requirements of Apollo Tyres Ltd and abide by the rules and Regulations.';

/**
 * Maps an AssessmentResult + linked Visitor (with populated signatureId & healthDeclarationId)
 * into the canonical detailed assessment report shape used for review, PDF export, and print.
 */
export function buildDetailedAssessmentRecord({ result, visitor, declarationText }) {
  const sortedQuestions = [...(result.questionBreakdown || [])].sort(
    (a, b) => (a.order || 0) - (b.order || 0)
  );

  const questions = sortedQuestions.map((q) => {
    const optionTextById = new Map((q.options || []).map((opt) => [opt.optionId, opt.text]));
    const selectedAnswers = (q.selectedOptionIds || [])
      .map((id) => optionTextById.get(id) || id)
      .filter(Boolean);
    const correctAnswers = (q.correctOptionIds || [])
      .map((id) => optionTextById.get(id) || id)
      .filter(Boolean);

    return {
      questionNumber: q.order,
      questionId: q.questionId,
      prompt: q.prompt,
      type: q.type,
      options: (q.options || []).map((opt) => ({
        optionId: opt.optionId,
        text: opt.text
      })),
      selectedOptionIds: q.selectedOptionIds || [],
      selectedAnswers,
      correctOptionIds: q.correctOptionIds || [],
      correctAnswers,
      isCorrect: q.isCorrect,
      marksPossible: q.marksPossible,
      marksAwarded: q.marksAwarded
    };
  });

  const resolvedDeclarationText = declarationText || DEFAULT_DECLARATION_TEXT;

  return {
    visitorDbId: visitor?._id || result.visitorIdRef || null,
    visitorId: visitor?.visitorId || result.visitorCode || '',
    visitorName: visitor?.visitorName || result.visitorName,
    companyName: visitor?.companyName || result.companyName,
    whomToMeet: visitor?.whomToMeet || '—',
    buArea: visitor?.buArea || '—',
    mobileNumber: visitor?.mobileNumber || result.mobileNumber,
    registrationTimestamp: visitor?.registrationTimestamp || result.assessmentDate,
    expiryDate: visitor?.expiryDate || null,
    assessmentDate: result.assessmentDate,
    versionNumber: result.versionNumber,
    totalQuestionsEvaluated: result.totalQuestionsEvaluated,
    obtainedMarks: result.obtainedMarks,
    maximumMarks: result.maximumMarks,
    percentage: result.percentage,
    correctCount: result.correctCount,
    incorrectCount: result.incorrectCount,
    assessmentStatus: result.assessmentStatus,
    questions,
    safetyDeclaration: {
      text: resolvedDeclarationText,
      responses: (visitor?.healthDeclarationId?.responses || []).map((item) => ({
        declarationId: item.declarationId,
        statement: item.statement,
        answer: item.answer
      })),
      accepted: Boolean(visitor?.healthDeclarationId?.acknowledged ?? true),
      status: visitor?.healthDeclarationId
        ? visitor.healthDeclarationId.acknowledged
          ? 'Accepted'
          : 'Not Accepted'
        : 'Accepted',
      acceptedAt:
        visitor?.healthDeclarationId?.acknowledgedAt ||
        visitor?.registrationTimestamp ||
        result.assessmentDate,
      signatureText:
        visitor?.signatureId?.signatureText ||
        visitor?.signatureId?.signedByName ||
        visitor?.visitorName ||
        result.visitorName,
      signatureDataUrl: visitor?.signatureId?.signatureDataUrl || ''
    }
  };
}
