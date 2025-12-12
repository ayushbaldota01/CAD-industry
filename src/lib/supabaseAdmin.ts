import { createClient } from '@supabase/supabase-js'
import { config } from './config'
import { logger } from './logger'

// Validate admin config
const supabaseUrl = config.supabase.url
const supabaseServiceKey = config.supabase.serviceRoleKey || ''

if (!supabaseServiceKey || supabaseServiceKey === '' || supabaseServiceKey.includes('placeholder')) {
  if (typeof window === 'undefined') {
    console.error('⚠️ CRITICAL: SUPABASE_SERVICE_ROLE_KEY is missing or invalid!')
    console.error('   Admin operations (file uploads, snapshots) will fail.')
    console.error('   Add SUPABASE_SERVICE_ROLE_KEY to .env.local')
    console.error('   Get it from: Supabase Dashboard → Settings → API → service_role key')
  }
}

// Note: This client has admin privileges. Use only in server-side API routes.
// If service key is missing, create client anyway but operations will fail with clear errors
export const supabaseAdmin = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseServiceKey || 'placeholder-key',
  {
    auth: {
        autoRefreshToken: false,
        persistSession: false
    }
  }
)

// Log initialization (server-side only)
if (typeof window === 'undefined') {
  logger.debug('Supabase admin client initialized', {
    url: supabaseUrl,
    hasServiceKey: !!supabaseServiceKey,
  })
}
