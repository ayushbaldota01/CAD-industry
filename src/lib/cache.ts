/**
 * Simple in-memory cache implementation
 * For production, use Redis or similar distributed cache
 */

interface CacheEntry<T> {
  data: T
  expiresAt: number
}

class Cache {
  private store = new Map<string, CacheEntry<any>>()

  /**
   * Get value from cache
   */
  get<T>(key: string): T | null {
    const entry = this.store.get(key)
    
    if (!entry) {
      return null
    }

    // Check if expired
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key)
      return null
    }

    return entry.data as T
  }

  /**
   * Set value in cache with TTL
   */
  set<T>(key: string, value: T, ttlMs: number = 60000): void {
    this.store.set(key, {
      data: value,
      expiresAt: Date.now() + ttlMs,
    })
  }

  /**
   * Delete value from cache
   */
  delete(key: string): void {
    this.store.delete(key)
  }

  /**
   * Clear all cache
   */
  clear(): void {
    this.store.clear()
  }

  /**
   * Check if key exists and is not expired
   */
  has(key: string): boolean {
    const entry = this.store.get(key)
    if (!entry) return false
    
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key)
      return false
    }
    
    return true
  }

  /**
   * Clean up expired entries
   */
  cleanup(): void {
    const now = Date.now()
    for (const [key, entry] of this.store.entries()) {
      if (now > entry.expiresAt) {
        this.store.delete(key)
      }
    }
  }
}

// Singleton instance
export const cache = new Cache()

// Cleanup expired entries every 5 minutes
if (typeof window === 'undefined') {
  setInterval(() => {
    cache.cleanup()
  }, 5 * 60 * 1000)
}

/**
 * Cache key generators
 */
export const cacheKeys = {
  model: (id: string) => `model:${id}`,
  models: (page: number, pageSize: number, ownerId?: string) => 
    `models:${page}:${pageSize}:${ownerId || 'all'}`,
  annotations: (modelId: string) => `annotations:${modelId}`,
  comments: (annotationId: string) => `comments:${annotationId}`,
  snapshot: (id: string) => `snapshot:${id}`,
}

