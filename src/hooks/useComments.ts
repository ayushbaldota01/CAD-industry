import React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/lib/api/client'
import { config } from '@/lib/config'
import { logger } from '@/lib/logger'
import { supabase } from '@/lib/supabaseClient'
import type { Comment, UseCommentsReturn } from '@/types'

export function useComments(annotationId: string | null): UseCommentsReturn {
  const queryClient = useQueryClient()

  // Fetch comments
  const { data, isLoading } = useQuery({
    queryKey: ['comments', annotationId],
    queryFn: async () => {
      if (!annotationId) return []
      
      if (config.features.demoMode) {
        return []
      }

      const comments = await apiClient.getComments(annotationId) as any[]
      return comments.map((c: any) => ({
        ...c,
        author_email: c.author?.email,
      })) as Comment[]
    },
    enabled: !!annotationId && !config.features.demoMode,
    staleTime: 10 * 1000,
  })

  // Realtime subscription
  React.useEffect(() => {
    if (!annotationId || config.features.demoMode) return

    const channel = supabase
      .channel(`comments:${annotationId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'comments',
          filter: `annotation_id=eq.${annotationId}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ['comments', annotationId] })
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [annotationId, queryClient])

  // Create comment mutation
  const createMutation = useMutation({
    mutationFn: async (text: string) => {
      if (!annotationId) {
        throw new Error('Annotation ID is required')
      }

      if (config.features.demoMode) {
        logger.warn('Demo mode: comment creation skipped')
        return
      }

      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        throw new Error('Please login')
      }

      await apiClient.createComment({
        annotation_id: annotationId,
        author_id: user.id,
        text,
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['comments', annotationId] })
      logger.info('Comment created successfully')
    },
    onError: (error) => {
      logger.error('Failed to create comment', error)
    },
  })

  const addComment = async (text: string) => {
    await createMutation.mutateAsync(text)
  }

  return {
    comments: data || [],
    loading: isLoading,
    addComment,
  }
}
