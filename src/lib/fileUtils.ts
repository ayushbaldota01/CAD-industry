import { config } from './config'
import { logger } from './logger'
import { ValidationError } from './errorHandler'

/**
 * File type validation using magic numbers
 */
const FILE_SIGNATURES: Record<string, number[][]> = {
  'application/pdf': [[0x25, 0x50, 0x44, 0x46]], // %PDF
  'model/gltf-binary': [[0x67, 0x6C, 0x54, 0x46]], // glTF
  'model/stl': [
    [0x73, 0x6F, 0x6C, 0x69, 0x64], // "solid" (ASCII STL)
  ],
}

/**
 * Validate file type by checking magic numbers
 */
export async function validateFileType(file: File, expectedType: string): Promise<boolean> {
  // Read first bytes
  const buffer = await file.slice(0, 16).arrayBuffer()
  const bytes = new Uint8Array(buffer)

  const signatures = FILE_SIGNATURES[expectedType]
  if (!signatures) {
    // If we don't have a signature for this type, fall back to MIME type check
    return file.type === expectedType
  }

  // Check if any signature matches
  return signatures.some(signature => {
    return signature.every((byte, index) => bytes[index] === byte)
  })
}

/**
 * Validate file size
 */
export function validateFileSize(size: number): void {
  if (size <= 0) {
    throw new ValidationError('File size must be greater than 0')
  }

  if (size > config.upload.maxFileSize) {
    const maxSizeMB = (config.upload.maxFileSize / 1024 / 1024).toFixed(2)
    throw new ValidationError(`File size exceeds maximum of ${maxSizeMB}MB`)
  }
}

/**
 * Validate file extension (case-insensitive)
 */
export function validateFileExtension(filename: string, allowedExtensions: string[]): boolean {
  const ext = filename.toLowerCase().split('.').pop()
  if (!ext) return false

  return allowedExtensions.some(allowed => {
    // Handle both .ext and ext formats, case-insensitive
    const normalized = allowed.toLowerCase().replace(/^\./, '')
    return ext === normalized
  })
}

/**
 * Get file type category from extension (case-insensitive)
 */
export function getFileTypeCategory(filename: string): '3d' | 'pdf' | 'cad' | 'unknown' {
  // Normalize extension to lowercase, handling both .ext and ext formats
  const ext = filename.toLowerCase().split('.').pop() || ''
  
  // Normalize allowed types for comparison (remove leading dot, lowercase)
  const normalizeExt = (allowedExt: string) => allowedExt.toLowerCase().replace(/^\./, '')

  if (config.upload.allowedTypes['3d'].some(e => ext === normalizeExt(e))) {
    return '3d'
  }
  if (config.upload.allowedTypes.pdf.some(e => ext === normalizeExt(e))) {
    return 'pdf'
  }
  if (config.upload.allowedTypes.cad.some(e => ext === normalizeExt(e))) {
    return 'cad'
  }

  return 'unknown'
}

/**
 * Sanitize filename
 */
export function sanitizeFilename(filename: string): string {
  // Remove path components
  const basename = filename.split('/').pop() || filename.split('\\').pop() || filename

  // Remove dangerous characters
  return basename
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_{2,}/g, '_')
    .slice(0, 255) // Max filename length
}

/**
 * Format file size for display
 */
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes'

  const k = 1024
  const sizes = ['Bytes', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))

  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i]
}

/**
 * Comprehensive file validation
 */
export async function validateFile(file: File): Promise<void> {
  // Validate size
  validateFileSize(file.size)

  // Validate extension (case-insensitive)
  const category = getFileTypeCategory(file.name)
  if (category === 'unknown') {
    const allowed = [
      ...config.upload.allowedTypes['3d'],
      ...config.upload.allowedTypes.pdf,
      ...config.upload.allowedTypes.cad,
    ].join(', ')
    const fileExt = file.name.split('.').pop()?.toUpperCase() || 'UNKNOWN'
    throw new ValidationError(
      `File type "${fileExt}" not allowed. ` +
      `Allowed types: ${allowed} ` +
      `(SolidWorks: .STEP, .STP, .SLDPRT, .SLDASM)`
    )
  }

  // Validate MIME type
  const expectedMimeTypes: Record<string, string[]> = {
    '3d': ['model/gltf-binary', 'model/gltf+json', 'model/stl', 'model/obj'],
    'pdf': ['application/pdf'],
    'cad': ['application/octet-stream'],
  }

  const expectedTypes = expectedMimeTypes[category] || []
  if (expectedTypes.length > 0 && !expectedTypes.includes(file.type)) {
    logger.warn('File MIME type mismatch', {
      filename: file.name,
      declaredType: file.type,
      category,
    })
    // Don't throw, as MIME types can be unreliable
  }

  // Validate magic numbers for critical types
  if (category === 'pdf') {
    const isValid = await validateFileType(file, 'application/pdf')
    if (!isValid) {
      throw new ValidationError('File does not appear to be a valid PDF')
    }
  }

  logger.debug('File validation passed', {
    filename: file.name,
    size: file.size,
    type: file.type,
    category,
  })
}

