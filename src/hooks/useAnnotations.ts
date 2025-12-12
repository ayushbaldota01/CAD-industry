
import React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/lib/api/client'
import { config } from '@/lib/config'
import { logger } from '@/lib/logger'
import type { Annotation3D, UseAnnotationsReturn } from '@/types'
import { supabase } from '@/lib/supabaseClient'

/**
 * Convert DB annotation to 3D viewer annotation
 */
function mapAnnotationTo3D(annotation: any): Annotation3D {
  return {
    id: annotation.id,
    text: annotation.text || '',
    position: annotation.position && typeof annotation.position === 'object'
      ? [annotation.position.x, annotation.position.y, annotation.position.z] as [number, number, number]
      : [0, 0, 0] as [number, number, number],
    normal: [0, 1, 0] as [number, number, number], // Default normal
    type: annotation.type === 'cloud' ? 'cloud' : 'note',
  }
}

export function useAnnotations(modelId: string | null): UseAnnotationsReturn {
  const queryClient = useQueryClient()

  // Fetch annotations
  const { data, isLoading, error } = useQuery({
    queryKey: ['annotations', modelId],
    queryFn: async () => {
      if (!modelId) return []
      
      if (config.features.demoMode) {
        return []
      }

      const annotations = await apiClient.getAnnotations(modelId) as any[]
      return annotations.map(mapAnnotationTo3D)
    },
    enabled: !!modelId && !config.features.demoMode,
    staleTime: 10 * 1000, // 10 seconds
  })

  // Realtime subscription
  React.useEffect(() => {
    if (!modelId || config.features.demoMode) return

    const channel = supabase
      .channel(`annotations:${modelId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'annotations',
          filter: `model_id=eq.${modelId}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ['annotations', modelId] })
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [modelId, queryClient])

  // Create annotation mutation
  const createMutation = useMutation({
    mutationFn: async ({
      data,
      text,
      type = 'point',
    }: {
      data: { position: [number, number, number]; normal: [number, number, number] }
      text: string
      type?: 'point' | 'cloud' | 'area' | 'comment'
    }) => {
      if (config.features.demoMode) {
        // Demo mode: return mock annotation
        return {
          id: 'demo-ann-' + Date.now(),
          text,
          position: data.position,
          normal: data.normal,
        }
      }

      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        throw new Error('You must be logged in to annotate.')
      }

      await apiClient.createAnnotation({
        model_id: modelId!,
        author_id: user.id,
        text,
        type: type === 'cloud' ? 'cloud' : 'point',
        position: {
          x: data.position[0],
          y: data.position[1],
          z: data.position[2],
        },
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['annotations', modelId] })
      logger.info('Annotation created successfully')
    },
    onError: (error) => {
      logger.error('Failed to create annotation', error)
    },
  })

  const createAnnotation = async (
    data: { position: [number, number, number]; normal: [number, number, number] },
    text: string,
    type: 'point' | 'cloud' | 'area' | 'comment' = 'point'
  ) => {
    await createMutation.mutateAsync({ data, text, type })
  }

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['annotations', modelId] })
  }

  return {
    annotations: data || [],
    loading: isLoading,
    error: error ? (error as Error).message : null,
    createAnnotation,
    refresh,
  }
}
