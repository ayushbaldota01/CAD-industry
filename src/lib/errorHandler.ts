import { logger } from './logger'

/**
 * Application error types
 */
export class AppError extends Error {
  constructor(
    message: string,
    public code: string,
    public statusCode: number = 500,
    public context?: Record<string, unknown>
  ) {
    super(message)
    this.name = 'AppError'
    Object.setPrototypeOf(this, AppError.prototype)
  }
}

export class ValidationError extends AppError {
  constructor(message: string, public fields?: Record<string, string | string[]>) {
    super(message, 'VALIDATION_ERROR', 400, { fields })
    this.name = 'ValidationError'
  }
}

export class AuthenticationError extends AppError {
  constructor(message: string = 'Authentication required') {
    super(message, 'AUTHENTICATION_ERROR', 401)
    this.name = 'AuthenticationError'
  }
}

export class AuthorizationError extends AppError {
  constructor(message: string = 'Insufficient permissions') {
    super(message, 'AUTHORIZATION_ERROR', 403)
    this.name = 'AuthorizationError'
  }
}

export class NotFoundError extends AppError {
  constructor(resource: string = 'Resource') {
    super(`${resource} not found`, 'NOT_FOUND', 404)
    this.name = 'NotFoundError'
  }
}

export class RateLimitError extends AppError {
  constructor(message: string = 'Rate limit exceeded') {
    super(message, 'RATE_LIMIT_EXCEEDED', 429)
    this.name = 'RateLimitError'
  }
}

/**
 * Handle and log errors consistently
 */
export function handleError(error: unknown, context?: Record<string, unknown>): AppError {
  // Already an AppError
  if (error instanceof AppError) {
    logger.error(error.message, error, { ...context, code: error.code })
    return error
  }

  // Standard Error
  if (error instanceof Error) {
    logger.error('Unexpected error occurred', error, context)
    return new AppError(
      error.message || 'An unexpected error occurred',
      'INTERNAL_ERROR',
      500,
      context
    )
  }

  // Unknown error type
  logger.error('Unknown error type', error, context)
  return new AppError(
    'An unexpected error occurred',
    'UNKNOWN_ERROR',
    500,
    context
  )
}

/**
 * Create user-friendly error messages
 */
export function getUserFriendlyMessage(error: AppError): string {
  switch (error.code) {
    case 'VALIDATION_ERROR':
      return 'Please check your input and try again.'
    case 'AUTHENTICATION_ERROR':
      return 'Please log in to continue.'
    case 'AUTHORIZATION_ERROR':
      return "You don't have permission to perform this action."
    case 'NOT_FOUND':
      return 'The requested resource was not found.'
    case 'RATE_LIMIT_EXCEEDED':
      return 'Too many requests. Please try again later.'
    default:
      return 'Something went wrong. Please try again later.'
  }
}

/**
 * Error response formatter for API routes
 */
export function formatErrorResponse(error: unknown) {
  const appError = handleError(error)
  
  return {
    error: {
      message: appError.message,
      code: appError.code,
      ...(process.env.NODE_ENV === 'development' && {
        stack: appError.stack,
        context: appError.context,
      }),
    },
  }
}

