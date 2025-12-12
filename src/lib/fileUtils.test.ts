import { validateFileSize, validateFileExtension, getFileTypeCategory, sanitizeFilename, formatFileSize } from './fileUtils'
import { ValidationError } from './errorHandler'

// Mock config
jest.mock('./config', () => ({
  config: {
    upload: {
      maxFileSize: 104857600, // 100MB
      allowedTypes: {
        '3d': ['.glb', '.gltf', '.stl', '.obj'],
        'pdf': ['.pdf'],
        'cad': ['.step', '.stp', '.sldprt', '.sldasm'],
      },
    },
  },
}))

describe('fileUtils', () => {
  describe('validateFileSize', () => {
    it('should accept valid file size', () => {
      expect(() => validateFileSize(1024)).not.toThrow()
    })

    it('should reject zero size', () => {
      expect(() => validateFileSize(0)).toThrow(ValidationError)
    })

    it('should reject negative size', () => {
      expect(() => validateFileSize(-1)).toThrow(ValidationError)
    })

    it('should reject file exceeding max size', () => {
      expect(() => validateFileSize(104857601)).toThrow(ValidationError)
    })
  })

  describe('validateFileExtension', () => {
    it('should accept valid extensions', () => {
      expect(validateFileExtension('model.glb', ['.glb', '.gltf'])).toBe(true)
      expect(validateFileExtension('document.pdf', ['.pdf'])).toBe(true)
    })

    it('should reject invalid extensions', () => {
      expect(validateFileExtension('file.txt', ['.glb', '.pdf'])).toBe(false)
      expect(validateFileExtension('file', ['.glb'])).toBe(false)
    })
  })

  describe('getFileTypeCategory', () => {
    it('should categorize 3D files', () => {
      expect(getFileTypeCategory('model.glb')).toBe('3d')
      expect(getFileTypeCategory('model.stl')).toBe('3d')
    })

    it('should categorize PDF files', () => {
      expect(getFileTypeCategory('document.pdf')).toBe('pdf')
    })

    it('should categorize CAD files', () => {
      expect(getFileTypeCategory('part.step')).toBe('cad')
      expect(getFileTypeCategory('assembly.stp')).toBe('cad')
    })

    it('should return unknown for unrecognized files', () => {
      expect(getFileTypeCategory('file.txt')).toBe('unknown')
    })
  })

  describe('sanitizeFilename', () => {
    it('should remove dangerous characters', () => {
      expect(sanitizeFilename('file<>name.txt')).toBe('file__name.txt')
      expect(sanitizeFilename('file/name.txt')).toBe('file_name.txt')
    })

    it('should handle path separators', () => {
      expect(sanitizeFilename('path/to/file.txt')).toBe('file.txt')
      expect(sanitizeFilename('path\\to\\file.txt')).toBe('file.txt')
    })

    it('should limit length', () => {
      const longName = 'a'.repeat(300) + '.txt'
      expect(sanitizeFilename(longName).length).toBeLessThanOrEqual(255)
    })
  })

  describe('formatFileSize', () => {
    it('should format bytes', () => {
      expect(formatFileSize(0)).toBe('0 Bytes')
      expect(formatFileSize(1024)).toContain('KB')
      expect(formatFileSize(1048576)).toContain('MB')
    })
  })
})

