import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useAnnotations } from './useAnnotations'
import { apiClient } from '@/lib/api/client'
import { config } from '@/lib/config'

// Mock dependencies
jest.mock('@/lib/api/client')
jest.mock('@/lib/config')
jest.mock('@/lib/supabaseClient', () => ({
  supabase: {
    channel: jest.fn(() => ({
      on: jest.fn(() => ({
        subscribe: jest.fn(),
      })),
    })),
    removeChannel: jest.fn(),
    auth: {
      getUser: jest.fn(() => Promise.resolve({ data: { user: { id: 'user-123' } } })),
    },
  },
}))

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
}

describe('useAnnotations', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    ;(config as any).features = { demoMode: false }
  })

  it('should fetch annotations', async () => {
    const mockAnnotations = [
      {
        id: '1',
        text: 'Test annotation',
        position: { x: 1, y: 2, z: 3 },
        type: 'point',
      },
    ]

    ;(apiClient.getAnnotations as jest.Mock).mockResolvedValue(mockAnnotations)

    const { result } = renderHook(() => useAnnotations('model-123'), {
      wrapper: createWrapper(),
    })

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })

    expect(result.current.annotations).toHaveLength(1)
    expect(result.current.annotations[0].text).toBe('Test annotation')
  })

  it('should handle demo mode', () => {
    ;(config as any).features = { demoMode: true }

    const { result } = renderHook(() => useAnnotations('model-123'), {
      wrapper: createWrapper(),
    })

    expect(result.current.annotations).toEqual([])
    expect(apiClient.getAnnotations).not.toHaveBeenCalled()
  })

  it('should create annotation', async () => {
    ;(apiClient.createAnnotation as jest.Mock).mockResolvedValue({ id: 'new-1' })
    ;(apiClient.getAnnotations as jest.Mock).mockResolvedValue([])

    const { result } = renderHook(() => useAnnotations('model-123'), {
      wrapper: createWrapper(),
    })

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })

    await result.current.createAnnotation(
      { position: [1, 2, 3], normal: [0, 1, 0] },
      'New annotation'
    )

    expect(apiClient.createAnnotation).toHaveBeenCalledWith(
      expect.objectContaining({
        model_id: 'model-123',
        text: 'New annotation',
      })
    )
  })
})

