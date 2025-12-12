import { NextResponse } from 'next/server'
import { formatErrorResponse } from '../errorHandler'
import { logger } from '../logger'
import type { NextRequest } from 'next/server'
import { z } from 'zod'

/**
 * Wrapper for API route handlers with error handling
 */
export function withErrorHandler<T = unknown>(
  handler: (req: NextRequest, context?: any) => Promise<T>
) {
  return async (req: NextRequest, context?: any) => {
    try {
      const result = await handler(req, context)
      return result
    } catch (error) {
      logger.error('API route error', error, {
        path: req.nextUrl.pathname,
        method: req.method,
      })
      
      const errorResponse = formatErrorResponse(error)
      const statusCode = error instanceof Error && 'statusCode' in error
        ? (error as any).statusCode
        : 500
      
      return NextResponse.json(errorResponse, { status: statusCode })
    }
  }
}

/**
 * Validate request body with Zod schema
 */
export function validateRequest<T extends z.ZodTypeAny>(
  schema: T,
  body: unknown
): z.infer<T> {
  const result = schema.safeParse(body)
  
  if (!result.success) {
    // Import ValidationError synchronously
    const { ValidationError } = require('../errorHandler')
    const fieldErrors: Record<string, string[]> = {}
    
    // Convert Zod errors to field errors
    result.error.errors.forEach((err) => {
      const path = err.path.join('.')
      if (!fieldErrors[path]) {
        fieldErrors[path] = []
      }
      fieldErrors[path].push(err.message)
    })
    
    throw new ValidationError(
      'Invalid request data',
      fieldErrors
    )
  }
  
  return result.data as z.infer<T>
}

