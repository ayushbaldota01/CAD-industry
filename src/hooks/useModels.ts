import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/lib/api/client'
import { logger } from '@/lib/logger'
import type { Model } from '@/types'

/**
 * Hook to fetch models with React Query
 */
export function useModels(options: {
  page?: number
  pageSize?: number
  ownerId?: string
  enabled?: boolean
} = {}) {
  const { page = 1, pageSize = 20, ownerId, enabled = true } = options

  return useQuery({
    queryKey: ['models', page, pageSize, ownerId],
    queryFn: () => apiClient.getModels({ page, pageSize, ownerId }),
    enabled,
    staleTime: 30 * 1000, // 30 seconds
  })
}

/**
 * Hook to fetch a single model
 */
export function useModel(id: string | null, enabled: boolean = true) {
  return useQuery({
    queryKey: ['model', id],
    queryFn: () => {
      if (!id) throw new Error('Model ID is required')
      return apiClient.getModel(id)
    },
    enabled: enabled && !!id,
  })
}

/**
 * Hook to create a model
 */
export function useCreateModel() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: {
      owner_id: string
      name: string
      storage_key: string
      file_type: string
      width?: number
      height?: number
    }) => apiClient.createModel(data),
    onSuccess: () => {
      // Invalidate models list to refetch
      queryClient.invalidateQueries({ queryKey: ['models'] })
      logger.info('Model created successfully')
    },
    onError: (error) => {
      logger.error('Failed to create model', error)
    },
  })
}

