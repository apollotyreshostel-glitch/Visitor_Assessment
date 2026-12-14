import { getKolkataParts } from './dateTime.js';

export class AppError extends Error {
  constructor(message, statusCode = 400, code = 'BAD_REQUEST', details = null) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function calculateExpiryDate(visitDateTime, validityConfig) {
  if (
    !validityConfig ||
    !validityConfig.isConfigured ||
    typeof validityConfig.durationValue !== 'number' ||
    validityConfig.durationValue <= 0
  ) {
    throw new AppError(
      'Visitor validity duration has not been configured by the Super Admin.',
      422,
      'VALIDITY_NOT_CONFIGURED'
    );
  }

  const baseMs = new Date(visitDateTime).getTime();
  if (Number.isNaN(baseMs)) {
    throw new AppError('Invalid visit date/time for expiry calculation.', 400, 'INVALID_DATE');
  }

  const unitMs =
    validityConfig.durationUnit === 'hours' ? 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
  let expiry = new Date(baseMs + validityConfig.durationValue * unitMs);

  if (validityConfig.ruleMode === 'end_of_expiry_day') {
    const parts = getKolkataParts(expiry);
    expiry = new Date(`${parts.dateString}T23:59:59.999+05:30`);
  }

  return expiry;
}

export function computeValidityStatus(expiryDate, now = new Date()) {
  if (!expiryDate) return 'Expired';
  return now.getTime() <= new Date(expiryDate).getTime() ? 'Active' : 'Expired';
}
