import { validate, safeValidate, createModelSchema, createAnnotationSchema, createCommentSchema } from './validation'
import { ValidationError } from './errorHandler'

describe('validation', () => {
  describe('createModelSchema', () => {
    it('should validate valid model data', () => {
      const validData = {
        name: 'Test Model',
        storage_key: 'user123/file.glb',
        file_type: 'glb',
        width: 100,
        height: 200,
      }

      expect(() => validate(createModelSchema, validData)).not.toThrow()
      const result = validate(createModelSchema, validData)
      expect(result.name).toBe('Test Model')
    })

    it('should reject missing required fields', () => {
      const invalidData = {
        name: 'Test Model',
        // missing storage_key and file_type
      }

      expect(() => validate(createModelSchema, invalidData)).toThrow()
    })

    it('should reject invalid types', () => {
      const invalidData = {
        name: 'Test Model',
        storage_key: 'user123/file.glb',
        file_type: 'glb',
        width: -1, // negative not allowed
      }

      expect(() => validate(createModelSchema, invalidData)).toThrow()
    })
  })

  describe('createAnnotationSchema', () => {
    it('should validate valid annotation data', () => {
      const validData = {
        model_id: '123e4567-e89b-12d3-a456-426614174000',
        text: 'Test annotation',
        type: 'point' as const,
        position: { x: 1, y: 2, z: 3 },
        normal: { x: 0, y: 1, z: 0 },
      }

      expect(() => validate(createAnnotationSchema, validData)).not.toThrow()
    })

    it('should reject invalid UUID', () => {
      const invalidData = {
        model_id: 'not-a-uuid',
        text: 'Test',
        position: { x: 1, y: 2, z: 3 },
      }

      expect(() => validate(createAnnotationSchema, invalidData)).toThrow()
    })
  })

  describe('createCommentSchema', () => {
    it('should validate valid comment data', () => {
      const validData = {
        annotation_id: '123e4567-e89b-12d3-a456-426614174000',
        text: 'This is a comment',
      }

      expect(() => validate(createCommentSchema, validData)).not.toThrow()
    })

    it('should reject empty text', () => {
      const invalidData = {
        annotation_id: '123e4567-e89b-12d3-a456-426614174000',
        text: '',
      }

      expect(() => validate(createCommentSchema, invalidData)).toThrow()
    })
  })

  describe('safeValidate', () => {
    it('should return success for valid data', () => {
      const validData = {
        name: 'Test',
        storage_key: 'key',
        file_type: 'glb',
      }

      const result = safeValidate(createModelSchema, validData)
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.name).toBe('Test')
      }
    })

    it('should return error for invalid data', () => {
      const invalidData = {
        name: '',
      }

      const result = safeValidate(createModelSchema, invalidData)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toBeInstanceOf(Error)
      }
    })
  })
})

