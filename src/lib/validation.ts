import { z } from 'zod'

/**
 * Common validation schemas for the application
 */

// File upload validation
export const fileUploadSchema = z.object({
  name: z.string().min(1).max(255),
  size: z.number().positive().max(104857600), // 100MB default
  type: z.string().regex(/^(model|application|image)\//),
})

// Model creation validation
export const createModelSchema = z.object({
  name: z.string().min(1).max(255),
  storage_key: z.string().min(1),
  file_type: z.string().min(1).max(50),
  width: z.number().int().nonnegative().optional(),
  height: z.number().int().nonnegative().optional(),
})

// Annotation creation validation
export const createAnnotationSchema = z.object({
  model_id: z.string().uuid(),
  text: z.string().min(1).max(1000),
  type: z.enum(['point', 'area', 'comment']).default('point'),
  position: z.object({
    x: z.number().finite(),
    y: z.number().finite(),
    z: z.number().finite(),
  }),
  normal: z.object({
    x: z.number().finite(),
    y: z.number().finite(),
    z: z.number().finite(),
  }).optional(),
})

// Comment creation validation
export const createCommentSchema = z.object({
  annotation_id: z.string().uuid(),
  text: z.string().min(1).max(2000),
})

// Snapshot creation validation
export const createSnapshotSchema = z.object({
  modelId: z.string().uuid(),
  imageData: z.string().regex(/^data:image\/(png|jpeg|jpg);base64,/),
  camera: z.object({
    position: z.array(z.number()).length(3),
    target: z.array(z.number()).length(3),
    fov: z.number().positive(),
  }),
  annotations: z.array(z.object({
    id: z.string(),
    u: z.number().min(0).max(1),
    v: z.number().min(0).max(1),
  })).optional(),
})

// Share token creation validation
export const createShareTokenSchema = z.object({
  role: z.enum(['viewer', 'editor']).default('viewer'),
  expiresInDays: z.number().int().min(1).max(365).default(7),
})

// PDF overlay validation
export const pdfOverlaySchema = z.object({
  pdfKey: z.string().min(1),
  overlayJson: z.array(z.object({
    id: z.string(),
    type: z.enum(['callout', 'text', 'arrow', 'freehand', 'dimension']),
    points: z.array(z.object({
      x: z.number().min(0).max(1),
      y: z.number().min(0).max(1),
    })).min(1),
    text: z.string().optional(),
    color: z.string().optional(),
  })),
  pageIndex: z.number().int().nonnegative().default(0),
})

// Export PDF validation
export const exportPdfSchema = z.object({
  snapshotIds: z.array(z.string().uuid()).min(1),
  includeAnnotations: z.boolean().default(true),
  pageSize: z.enum(['A4', 'Letter']).default('A4'),
  modelId: z.string().uuid(),
})

/**
 * Type inference helpers
 */
export type FileUploadInput = z.infer<typeof fileUploadSchema>
export type CreateModelInput = z.infer<typeof createModelSchema>
export type CreateAnnotationInput = z.infer<typeof createAnnotationSchema>
export type CreateCommentInput = z.infer<typeof createCommentSchema>
export type CreateSnapshotInput = z.infer<typeof createSnapshotSchema>
export type CreateShareTokenInput = z.infer<typeof createShareTokenSchema>
export type PdfOverlayInput = z.infer<typeof pdfOverlaySchema>
export type ExportPdfInput = z.infer<typeof exportPdfSchema>

/**
 * Validation helper function
 */
export function validate<T>(schema: z.ZodSchema<T>, data: unknown): T {
  return schema.parse(data)
}

/**
 * Safe validation that returns result instead of throwing
 */
export function safeValidate<T>(schema: z.ZodSchema<T>, data: unknown): { success: true; data: T } | { success: false; error: z.ZodError } {
  const result = schema.safeParse(data)
  if (result.success) {
    return { success: true, data: result.data }
  }
  return { success: false, error: result.error }
}

