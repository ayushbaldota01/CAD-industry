import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { createClient } from '@supabase/supabase-js'
import { config } from '@/lib/config'
import { withErrorHandler } from '@/lib/api/routeHandler'
import { logger } from '@/lib/logger'
import { validateFile } from '@/lib/fileUtils'

async function handleUpload(req: NextRequest) {
  if (req.method !== 'POST') {
    return NextResponse.json({ error: 'Method not allowed' }, { status: 405 })
  }

  try {
    // Create Supabase client with cookies from request
    const supabase = createClient(
      config.supabase.url,
      config.supabase.anonKey,
      {
        auth: {
          storage: {
            getItem: (key: string) => {
              const cookies = req.cookies.getAll()
              const cookie = cookies.find(c => c.name === key)
              return cookie?.value || null
            },
            setItem: () => {},
            removeItem: () => {},
          },
        },
      }
    )

    // Get user session
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    const userId = user?.id || null

    if (!userId && !config.features.demoMode) {
      logger.warn('No authenticated user for upload')
      // Still allow upload but log it
    }

    // Parse form data
    const formData = await req.formData()
    const file = formData.get('file') as File
    const fileName = formData.get('fileName') as string
    const userIdParam = formData.get('userId') as string

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 })
    }

    if (!fileName) {
      return NextResponse.json({ error: 'No fileName provided' }, { status: 400 })
    }

    // Validate file
    await validateFile(file)

    // Check if admin client is properly configured
    if (!config.supabase.serviceRoleKey) {
      logger.error('Service role key not configured')
      return NextResponse.json(
        { error: 'Server configuration error: Service role key missing. Please add SUPABASE_SERVICE_ROLE_KEY to .env.local' },
        { status: 500 }
      )
    }

    // Check if bucket exists, create if it doesn't (admin can do this)
    const { data: buckets } = await supabaseAdmin.storage.listBuckets()
    const modelsBucket = buckets?.find(b => b.name === 'models')
    
    if (!modelsBucket) {
      logger.warn('Models bucket does not exist, attempting to create...')
      const { data: newBucket, error: createError } = await supabaseAdmin.storage.createBucket('models', {
        public: true,
        allowedMimeTypes: null,
        fileSizeLimit: 104857600, // 100MB
      })
      
      if (createError) {
        logger.error('Failed to create models bucket', createError)
        return NextResponse.json(
          { error: 'Storage bucket not found. Please create "models" bucket in Supabase Dashboard → Storage' },
          { status: 500 }
        )
      }
      logger.info('Models bucket created successfully')
    }

    // Use admin client to bypass RLS (since we're in API route)
    const fileBuffer = await file.arrayBuffer()
    const { data: uploadData, error: uploadError } = await supabaseAdmin.storage
      .from('models')
      .upload(fileName, fileBuffer, {
        contentType: file.type || 'application/octet-stream',
        upsert: false,
      })

    if (uploadError) {
      logger.error('Storage upload failed', uploadError, {
        fileName,
        bucket: 'models',
        hasServiceKey: !!config.supabase.serviceRoleKey,
      })
      
      // Provide helpful error message
      let errorMessage = 'Failed to upload file: ' + uploadError.message
      if (uploadError.message?.includes('row-level security')) {
        errorMessage = 'Storage RLS error. Please make the "models" bucket public in Supabase Dashboard → Storage → models → Settings → Toggle "Public bucket" ON'
      } else if (uploadError.message?.includes('Bucket not found')) {
        errorMessage = 'Storage bucket "models" not found. Please create it in Supabase Dashboard → Storage'
      }
      
      return NextResponse.json(
        { error: errorMessage },
        { status: 500 }
      )
    }

    logger.info('File uploaded successfully', { fileName, userId: userId || userIdParam })

    return NextResponse.json({
      success: true,
      path: uploadData.path,
      fileName: fileName,
    })
  } catch (error: any) {
    logger.error('Upload API error', error)
    return NextResponse.json(
      { error: error.message || 'Upload failed' },
      { status: 500 }
    )
  }
}

export const POST = withErrorHandler(handleUpload)

