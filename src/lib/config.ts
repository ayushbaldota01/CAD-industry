import { z } from 'zod'

/**
 * Environment variable schema with validation
 */
const envSchema = z.object({
  // Supabase Configuration
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional().or(z.literal('')),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().optional().or(z.literal('')),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  
  // Application Configuration
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  NEXT_PUBLIC_APP_URL: z.string().url().optional(),
  
  // Feature Flags
  NEXT_PUBLIC_ENABLE_DEMO_MODE: z.string().default('false'),
  
  // File Upload Limits (in bytes)
  NEXT_PUBLIC_MAX_FILE_SIZE: z.string().default('104857600'), // 100MB default
  NEXT_PUBLIC_MAX_FILES_PER_UPLOAD: z.string().default('1'),
  
  // Rate Limiting
  RATE_LIMIT_REQUESTS_PER_MINUTE: z.string().default('60'),
  
  // CDN Configuration
  NEXT_PUBLIC_CDN_URL: z.string().url().optional(),
})

/**
 * Validated environment configuration
 */
type EnvConfig = z.infer<typeof envSchema>

let envConfig: EnvConfig | null = null

/**
 * Get and validate environment configuration
 * Throws error if validation fails
 */
export function getConfig(): EnvConfig {
  if (envConfig) {
    return envConfig
  }

  try {
    envConfig = envSchema.parse({
      NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
      NODE_ENV: process.env.NODE_ENV,
      NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
      NEXT_PUBLIC_ENABLE_DEMO_MODE: process.env.NEXT_PUBLIC_ENABLE_DEMO_MODE,
      NEXT_PUBLIC_MAX_FILE_SIZE: process.env.NEXT_PUBLIC_MAX_FILE_SIZE,
      NEXT_PUBLIC_MAX_FILES_PER_UPLOAD: process.env.NEXT_PUBLIC_MAX_FILES_PER_UPLOAD,
      RATE_LIMIT_REQUESTS_PER_MINUTE: process.env.RATE_LIMIT_REQUESTS_PER_MINUTE,
      NEXT_PUBLIC_CDN_URL: process.env.NEXT_PUBLIC_CDN_URL,
    })
    return envConfig
  } catch (error) {
    if (error instanceof z.ZodError) {
      const missingVars = error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join('\n')
      throw new Error(`Environment configuration validation failed:\n${missingVars}`)
    }
    throw error
  }
}

/**
 * Application configuration object
 */
// Helper to safely get config with fallbacks
function safeGetConfig() {
  try {
    return getConfig()
  } catch {
    // Return defaults if config validation fails (e.g., during build)
    return {
      NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || '',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
      SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
      NODE_ENV: (process.env.NODE_ENV as any) || 'development',
      NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL || '',
      NEXT_PUBLIC_ENABLE_DEMO_MODE: 'false',
      NEXT_PUBLIC_MAX_FILE_SIZE: '104857600',
      NEXT_PUBLIC_MAX_FILES_PER_UPLOAD: '1',
      RATE_LIMIT_REQUESTS_PER_MINUTE: '60',
      NEXT_PUBLIC_CDN_URL: process.env.NEXT_PUBLIC_CDN_URL || '',
    }
  }
}

export const config = {
  // Supabase
  supabase: {
    url: safeGetConfig().NEXT_PUBLIC_SUPABASE_URL || '',
    anonKey: safeGetConfig().NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
    serviceRoleKey: safeGetConfig().SUPABASE_SERVICE_ROLE_KEY,
  },
  
  // App
  app: {
    url: safeGetConfig().NEXT_PUBLIC_APP_URL || (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000'),
    env: safeGetConfig().NODE_ENV,
    isDevelopment: safeGetConfig().NODE_ENV === 'development',
    isProduction: safeGetConfig().NODE_ENV === 'production',
  },
  
  // Features
  features: {
    demoMode: safeGetConfig().NEXT_PUBLIC_ENABLE_DEMO_MODE === 'true',
  },
  
  // File Upload
  upload: {
    maxFileSize: parseInt(String(safeGetConfig().NEXT_PUBLIC_MAX_FILE_SIZE || '104857600'), 10),
    maxFilesPerUpload: parseInt(String(safeGetConfig().NEXT_PUBLIC_MAX_FILES_PER_UPLOAD || '1'), 10),
    allowedTypes: {
      '3d': ['.glb', '.gltf', '.stl', '.obj'],
      'pdf': ['.pdf'],
      // SolidWorks and CAD formats (case-insensitive support)
      'cad': ['.step', '.stp', '.sldprt', '.sldasm'], // .STEP, .STP, .SLDPRT, .SLDASM also supported
    },
  },
  
  // Rate Limiting
  rateLimit: {
    requestsPerMinute: parseInt(String(safeGetConfig().RATE_LIMIT_REQUESTS_PER_MINUTE || '60'), 10),
  },
  
  // CDN
  cdn: {
    url: safeGetConfig().NEXT_PUBLIC_CDN_URL,
  },
}

/**
 * Validate configuration on module load (server-side only)
 * Skip validation during build to allow for missing env vars
 */
if (typeof window === 'undefined' && !process.env.NEXT_PHASE) {
  try {
    getConfig()
  } catch (error) {
    // During build, env vars might not be available, so just warn
    if (process.env.NODE_ENV === 'production' && process.env.NEXT_PUBLIC_SUPABASE_URL) {
      console.error('Configuration validation failed:', error)
      throw error
    }
    // Otherwise, just log a warning
    console.warn('Configuration validation skipped (env vars may not be available during build)')
  }
}

