import { createClient } from '@supabase/supabase-js'
import { config } from './config'
import { logger } from './logger'

// Validate config on import
let supabaseUrl: string
let supabaseAnonKey: string

try {
  supabaseUrl = config.supabase.url
  supabaseAnonKey = config.supabase.anonKey
} catch (error) {
  // Fallback for cases where config validation fails (e.g., during build)
  logger.warn('Config validation failed, using environment variables directly', { error })
  supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co'
  supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder'
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
})

// Log initialization
if (typeof window !== 'undefined') {
  logger.debug('Supabase client initialized', {
    url: supabaseUrl,
    hasKey: !!supabaseAnonKey,
  })
}
