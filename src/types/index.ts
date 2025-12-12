/**
 * Comprehensive type definitions for the CAD Viewer application
 */

// Database Types
export interface User {
  id: string
  email: string | null
  full_name: string | null
  avatar_url: string | null
  created_at: string
}

export interface Model {
  id: string
  owner_id: string
  name: string
  storage_key: string
  file_type: string
  width: number | null
  height: number | null
  created_at: string
  updated_at: string
}

export interface Snapshot {
  id: string
  model_id: string
  camera_params: CameraParams | null
  file_key: string | null
  width: number | null
  height: number | null
  created_at: string
}

export interface Annotation {
  id: string
  model_id: string
  author_id: string | null
  snapshot_id: string | null
  type: 'point' | 'area' | 'comment'
  position: {
    x: number
    y: number
    z: number
  }
  text: string | null
  status: string
  created_at: string
  updated_at: string
}

export interface SnapshotAnnotation {
  id: string
  snapshot_id: string
  annotation_id: string | null
  u: number
  v: number
  created_at: string
}

export interface Comment {
  id: string
  annotation_id: string
  author_id: string | null
  text: string
  created_at: string
  author_email?: string
}

export interface ShareToken {
  id: string
  model_id: string
  token_hash: string
  role: 'viewer' | 'editor'
  expires_at: string | null
  created_at: string
}

export interface PdfOverlay {
  id: string
  pdf_key: string
  overlay_json: OverlayItem[]
  created_at: string
}

// 3D Viewer Types
export interface CameraParams {
  position: [number, number, number]
  target: [number, number, number]
  fov: number
}

export interface Annotation3D {
  id: string
  position: [number, number, number]
  normal: [number, number, number]
  text: string
  type?: 'note' | 'cloud'
}

export interface Measurement {
  id: string
  start: [number, number, number]
  end: [number, number, number]
  distance: number
}

// PDF Types
export interface OverlayItem {
  id: string
  type: 'callout' | 'text' | 'arrow' | 'freehand' | 'dimension'
  points: Array<{ x: number; y: number }>
  text?: string
  color?: string
}

// API Response Types
export interface ApiResponse<T = unknown> {
  data?: T
  error?: {
    message: string
    code: string
    stack?: string
    context?: Record<string, unknown>
  }
  success?: boolean
}

export interface PaginatedResponse<T> {
  data: T[]
  count: number
  page: number
  pageSize: number
  totalPages: number
}

// File Upload Types
export interface FileUploadProgress {
  file: File
  progress: number
  status: 'pending' | 'uploading' | 'success' | 'error'
  error?: string
}

export interface UploadResult {
  id: string
  name: string
  storage_key: string
  file_type: string
  url?: string
}

// Viewer Tool Types
export type ToolType = 'select' | 'comment' | 'measure' | 'cloud'

// Session Types
export interface Session {
  user: User | null
  access_token: string | null
  expires_at: number | null
}

// Share View Types
export interface SharedViewData {
  model: Model
  role: 'viewer' | 'editor'
  fileUrl: string
  annotations: Annotation[]
}

// Export Types
export interface ExportPdfOptions {
  snapshotIds: string[]
  includeAnnotations?: boolean
  pageSize?: 'A4' | 'Letter'
  modelId: string
}

export interface ExportPdfResult {
  success: boolean
  url: string
  file_key: string
}

// Component Props Types
export interface CadViewerProps {
  modelUrl: string
  modelName?: string
  annotations: Annotation3D[]
  activeTool: ToolType
  onAnnotate?: (data: { position: [number, number, number]; normal: [number, number, number] }, tool: ToolType) => void
  onAnnotationSelect?: (annotation: Annotation3D) => void
}

export interface CadViewerRef {
  exportCamera: () => CameraParams
  takeSnapshot: () => string
}

export interface PdfViewerProps {
  url: string
}

export interface PdfAnnotatorProps {
  pdfUrl: string
  overlayJson?: OverlayItem[]
  onSaveOverlay: (items: OverlayItem[]) => void
}

export interface CommentsSidebarProps {
  selectedAnnotation: Annotation3D | null
  onClose: () => void
}

// Hook Return Types
export interface UseAnnotationsReturn {
  annotations: Annotation3D[]
  loading: boolean
  error: string | null
  createAnnotation: (data: { position: [number, number, number]; normal: [number, number, number] }, text: string) => Promise<void>
  refresh: () => Promise<void>
}

export interface UseCommentsReturn {
  comments: Comment[]
  loading: boolean
  addComment: (text: string) => Promise<void>
}

// Error Types
export interface AppError {
  message: string
  code: string
  statusCode: number
  context?: Record<string, unknown>
}

// Configuration Types
export interface AppConfig {
  supabase: {
    url: string
    anonKey: string
    serviceRoleKey?: string
  }
  app: {
    url: string
    env: string
    isDevelopment: boolean
    isProduction: boolean
  }
  features: {
    demoMode: boolean
  }
  upload: {
    maxFileSize: number
    maxFilesPerUpload: number
    allowedTypes: {
      '3d': string[]
      'pdf': string[]
      'cad': string[]
    }
  }
  rateLimit: {
    requestsPerMinute: number
  }
  cdn: {
    url?: string
  }
}

