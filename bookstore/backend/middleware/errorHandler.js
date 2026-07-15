const ApiError = require('../utils/ApiError');

/**
 * Catches 404s for any route that isn't matched by the router chain.
 */
const notFound = (req, res, next) => {
  next(ApiError.notFound(`Route not found - ${req.originalUrl}`));
};

/**
 * Converts known error types (Mongoose, JWT, etc.) into ApiError instances
 * so the final handler always deals with a consistent shape.
 */
const normalizeError = (err) => {
  if (err instanceof ApiError) return err;

  // Mongoose invalid ObjectId
  if (err.name === 'CastError') {
    return ApiError.badRequest(`Invalid ${err.path}: ${err.value}`);
  }

  // Mongoose validation errors
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map((e) => e.message);
    return ApiError.badRequest('Validation failed', errors);
  }

  // Mongoose duplicate key
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0];
    return ApiError.conflict(`Duplicate value for field: ${field}`);
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    return ApiError.unauthorized('Invalid authentication token');
  }
  if (err.name === 'TokenExpiredError') {
    return ApiError.unauthorized('Authentication token expired');
  }

  // Multer file upload errors
  if (err.name === 'MulterError') {
    return ApiError.badRequest(`File upload error: ${err.message}`);
  }

  // Fallback: unknown/unexpected error
  return ApiError.internal(err.message || 'Something went wrong');
};

/**
 * Final centralized error handler. Must be registered last, after all routes.
 */
const errorHandler = (err, req, res, next) => {
  const apiError = normalizeError(err);

  if (process.env.NODE_ENV !== 'production') {
    console.error(`[${req.method} ${req.originalUrl}]`, err);
  }

  res.status(apiError.statusCode).json({
    success: false,
    message: apiError.message,
    errors: apiError.errors && apiError.errors.length ? apiError.errors : undefined,
    stack: process.env.NODE_ENV === 'production' ? undefined : err.stack,
  });
};

module.exports = { notFound, errorHandler };
