import { supabase } from '../supabaseClient'
import { logger, logApiRequest } from '../logger'
import { handleError, formatErrorResponse, AppError } from '../errorHandler'
import type { ApiResponse } from '@/types'

/**
 * Typed API client with error handling and retry logic
 */
class ApiClient {
  private async request<T>(
    operation: () => Promise<{ data: T | null; error: any }>,
    operationName: string
  ): Promise<T> {
    const startTime = Date.now()
    
    try {
      const result = await operation()
      
      if (result.error) {
        throw handleError(result.error, { operation: operationName })
      }
      
      if (result.data === null) {
        throw new AppError('No data returned', 'NO_DATA', 404)
      }
      
      const duration = Date.now() - startTime
      logApiRequest('SUPABASE', operationName, 200, duration)
      
      return result.data
    } catch (error) {
      const duration = Date.now() - startTime
      const appError = handleError(error, { operation: operationName })
      logApiRequest('SUPABASE', operationName, appError.statusCode, duration)
      throw appError
    }
  }

  /**
   * Get models with pagination
   */
  async getModels(options: {
    page?: number
    pageSize?: number
    ownerId?: string
  } = {}): Promise<{ data: any[]; count: number }> {
    const { page = 1, pageSize = 20, ownerId } = options
    const start = (page - 1) * pageSize
    const end = start + pageSize - 1

    let query = supabase
      .from('models')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(start, end)

    if (ownerId) {
      query = query.eq('owner_id', ownerId)
    }

    const result = await query

    if (result.error) {
      throw handleError(result.error, { operation: 'getModels' })
    }

    return {
      data: result.data || [],
      count: result.count || 0,
    }
  }

  /**
   * Get single model
   */
  async getModel(id: string) {
    return this.request(
      async () => await supabase.from('models').select('*').eq('id', id).single(),
      `getModel(${id})`
    )
  }

  /**
   * Create model
   */
  async createModel(data: {
    owner_id: string
    name: string
    storage_key: string
    file_type: string
    width?: number
    height?: number
  }) {
    return this.request(
      async () => await supabase.from('models').insert(data).select().single(),
      'createModel'
    )
  }

  /**
   * Get annotations for a model
   */
  async getAnnotations(modelId: string) {
    return this.request(
      async () => await supabase
        .from('annotations')
        .select('*')
        .eq('model_id', modelId)
        .order('created_at', { ascending: true }),
      `getAnnotations(${modelId})`
    )
  }

  /**
   * Create annotation
   */
  async createAnnotation(data: {
    model_id: string
    author_id: string
    text: string
    type: 'point' | 'area' | 'comment'
    position: { x: number; y: number; z: number }
  }) {
    return this.request(
      async () => await supabase.from('annotations').insert(data).select().single(),
      'createAnnotation'
    )
  }

  /**
   * Get comments for an annotation
   */
  async getComments(annotationId: string) {
    return this.request(
      async () => await supabase
        .from('comments')
        .select(`
          *,
          author:users ( email )
        `)
        .eq('annotation_id', annotationId)
        .order('created_at', { ascending: true }),
      `getComments(${annotationId})`
    )
  }

  /**
   * Create comment
   */
  async createComment(data: {
    annotation_id: string
    author_id: string
    text: string
  }) {
    return this.request(
      async () => await supabase.from('comments').insert(data).select().single(),
      'createComment'
    )
  }
}

export const apiClient = new ApiClient()

