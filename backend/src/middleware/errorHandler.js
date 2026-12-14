import { AppError } from '../utils/validity.js';

export function notFoundHandler(req, _res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'NOT_FOUND'));
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      code: err.code,
      details: err.details || undefined
    });
  }

  if (err?.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'record';
    return res.status(409).json({
      success: false,
      message: `Duplicate value for ${field}.`,
      code: 'DUPLICATE_KEY'
    });
  }

  if (err?.name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: 'Invalid identifier format.',
      code: 'INVALID_ID'
    });
  }

  if (err?.name === 'ValidationError') {
    return res.status(400).json({
      success: false,
      message: err.message,
      code: 'MONGOOSE_VALIDATION_ERROR'
    });
  }

  console.error('Unhandled API Error:', err);
  return res.status(500).json({
    success: false,
    message: 'An internal server error occurred.',
    code: 'INTERNAL_SERVER_ERROR'
  });
}
