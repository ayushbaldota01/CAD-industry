
'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useDropzone } from 'react-dropzone'
import { supabase } from '@/lib/supabaseClient'
import { demoStore } from '@/lib/demoStore'
import { validateFile, sanitizeFilename } from '@/lib/fileUtils'
import { config } from '@/lib/config'
import { logger } from '@/lib/logger'
import { useCreateModel } from '@/hooks/useModels'

export default function UploadPage() {
    const [file, setFile] = useState<File | null>(null)
    const [name, setName] = useState('')
    const [uploading, setUploading] = useState(false)
    const [uploadProgress, setUploadProgress] = useState(0)
    const [uploadError, setUploadError] = useState<string | null>(null)
    const [userId, setUserId] = useState<string | null>(null)
    const router = useRouter()
    const createModel = useCreateModel()

    useEffect(() => {
        checkUser()
    }, [])

    const checkUser = async () => {
        const { data: { user } } = await supabase.auth.getUser()
        if (user) {
            setUserId(user.id)
        } else if (config.features.demoMode) {
            const mock = localStorage.getItem('cad-viewer-demo-user')
            if (mock) {
                const u = JSON.parse(mock)
                setUserId(u.id)
            }
        }
    }

    const onDrop = useCallback(async (acceptedFiles: File[]) => {
        if (acceptedFiles?.length > 0) {
            const f = acceptedFiles[0]
            setUploadError(null)
            
            try {
                // Validate file
                await validateFile(f)
                setFile(f)
                setName(sanitizeFilename(f.name).split('.')[0])
            } catch (error: any) {
                setUploadError(error.message || 'Invalid file')
                logger.error('File validation failed', error)
            }
        }
    }, [])

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        accept: {
            'model/gltf-binary': ['.glb', '.GLB'],
            'model/gltf+json': ['.gltf', '.GLTF'],
            'model/stl': ['.stl', '.STL'],
            'model/obj': ['.obj', '.OBJ'],
            'application/pdf': ['.pdf', '.PDF'],
            'application/octet-stream': [
                '.step', '.STEP', 
                '.stp', '.STP', 
                '.sldprt', '.SLDPRT', 
                '.sldasm', '.SLDASM'
            ]
        },
        maxFiles: 1
    })

    const handleUpload = async () => {
        if (!file || !userId) return
        setUploading(true)
        setUploadProgress(0)
        setUploadError(null)

        try {
            // Validate file again before upload
            await validateFile(file)

            const isDemo = config.features.demoMode || !userId

            if (isDemo) {
                logger.warn('Using Local Demo Store')
                setUploadProgress(50)
                await new Promise(r => setTimeout(r, 800))
                setUploadProgress(100)
                const record = demoStore.addFile(file)
                router.push(`/view/${record.id}?name=${encodeURIComponent(record.name)}&type=${record.type}&local=true`)
                return
            }

            const fileExt = file.name.split('.').pop()?.toLowerCase() || ''
            const sanitizedName = sanitizeFilename(name || file.name)
            const fileName = `${userId}/${Date.now()}.${fileExt}`
            
            // Upload via API route (bypasses RLS issues)
            setUploadProgress(10)
            const formData = new FormData()
            formData.append('file', file)
            formData.append('fileName', fileName)
            formData.append('userId', userId)

            const uploadResponse = await fetch('/api/upload', {
                method: 'POST',
                body: formData,
            })

            if (!uploadResponse.ok) {
                const errorData = await uploadResponse.json()
                throw new Error(errorData.error || 'Upload failed')
            }

            const uploadResult = await uploadResponse.json()
            logger.info('File uploaded via API', { fileName, path: uploadResult.path })
            setUploadProgress(60)

            // Create model record
            const modelData = await createModel.mutateAsync({
                owner_id: userId,
                name: sanitizedName,
                storage_key: fileName,
                file_type: fileExt,
                width: 0,
                height: 0
            }) as unknown as { id: string; name: string }

            setUploadProgress(100)
            logger.info('File uploaded successfully', { modelId: modelData.id })
            
            router.push(`/view/${modelData.id}?name=${encodeURIComponent(modelData.name)}`)

        } catch (error: any) {
            logger.error('Upload failed', error)
            setUploadError(error.message || 'Upload failed. Please try again.')
            
            if (config.features.demoMode && confirm('Upload failed. Load locally for viewing only?')) {
                const record = demoStore.addFile(file)
                router.push(`/view/${record.id}?name=${encodeURIComponent(record.name)}&type=${record.type === '3D' ? '3D' : 'PDF'}&local=true`)
            }
        } finally {
            setUploading(false)
            setTimeout(() => setUploadProgress(0), 1000)
        }
    }

    return (
        <main className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-8 flex items-center justify-center">
            <div className="w-full max-w-2xl">
                <div className="flex justify-between items-center mb-8">
                    <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Upload Asset</h1>
                    <Link href="/" className="text-sm font-medium text-slate-500 hover:text-indigo-600 transition flex items-center gap-1">
                        ← Back to Dashboard
                    </Link>
                </div>

                <div className="bg-white rounded-2xl shadow-xl border border-slate-100 overflow-hidden">
                    <div className="p-8 space-y-6">
                        <div>
                            <label className="block text-sm font-semibold text-slate-700 mb-2">Project Name</label>
                            <input
                                type="text"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="e.g. Prototype V1"
                                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:bg-white transition outline-none"
                            />
                        </div>

                        <div
                            {...getRootProps()}
                            className={`relative border-4 border-dashed rounded-2xl p-12 text-center transition-all duration-200 cursor-pointer ${isDragActive ? 'border-indigo-500 bg-indigo-50 scale-[1.02]' : 'border-slate-200 hover:border-indigo-300 hover:bg-slate-50'}`}
                        >
                            <input {...getInputProps()} />
                            <div className="space-y-4 pointer-events-none">
                                <div className={`w-16 h-16 mx-auto rounded-2xl flex items-center justify-center text-3xl transition-colors ${file ? 'bg-indigo-100 text-indigo-600' : 'bg-slate-100 text-slate-400'}`}>
                                    {file ? '📄' : '☁️'}
                                </div>
                                {file ? (
                                    <div>
                                        <p className="font-semibold text-slate-900 text-lg">{file.name}</p>
                                        <p className="text-slate-500 text-sm">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                                    </div>
                                ) : (
                                    <div>
                                        <p className="font-semibold text-slate-900 text-lg">Drop your file here</p>
                                        <p className="text-slate-500 text-sm">
                                            Supports: GLB, GLTF, STL, OBJ, PDF
                                            <br />
                                            <span className="text-indigo-600 font-medium">SolidWorks: STEP, STP, SLDPRT (Part), SLDASM (Assembly)</span>
                                        </p>
                                    </div>
                                )}
                            </div>
                        </div>

                        {uploadError && (
                            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                                {uploadError}
                            </div>
                        )}

                        {uploading && uploadProgress > 0 && (
                            <div className="w-full bg-slate-200 rounded-full h-2">
                                <div 
                                    className="bg-indigo-600 h-2 rounded-full transition-all duration-300"
                                    style={{ width: `${uploadProgress}%` }}
                                />
                            </div>
                        )}

                        <button
                            onClick={handleUpload}
                            disabled={!file || uploading || !userId}
                            className={`w-full py-4 px-6 rounded-xl font-bold text-white text-lg shadow-lg tracking-wide transition-all ${!file || uploading || !userId ? 'bg-slate-300 cursor-not-allowed' : 'bg-indigo-600 hover:bg-indigo-700 hover:shadow-indigo-500/25 active:scale-[0.98]'}`}
                        >
                            {uploading ? `Uploading... ${uploadProgress}%` : 'Launch Viewer'}
                        </button>
                    </div>
                </div>
            </div>
        </main>
    )
}
