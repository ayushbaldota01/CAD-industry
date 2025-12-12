
'use client'

import React, { useRef, useState, useEffect } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import PDFViewer from '@/components/PDFViewer'
import type { CadViewerRef, Annotation } from '@/components/CadViewer'
import { useAnnotations } from '@/hooks/useAnnotations'
import CommentsSidebar from '@/components/CommentsSidebar'
import { projectPoint } from '@/lib/projectionUtils'
import { demoStore } from '@/lib/demoStore'
import ViewerToolbar, { ToolType } from '@/components/ViewerToolbar'
import { supabase } from '@/lib/supabaseClient'
import { logger } from '@/lib/logger'

// Dynamically import CadViewer with no SSR
const CadViewer = dynamic(() => import('@/components/CadViewer'), {
    ssr: false,
    loading: () => <div className="text-white flex items-center justify-center h-full">Loading 3D Engine...</div>
})

export default function ViewPage({ params }: { params: Promise<{ id: string }> }) {
    const searchParams = useSearchParams()
    const name = searchParams.get('name') || 'Unknown File'
    const type = searchParams.get('type') || '3D'
    const isLocal = searchParams.get('local') === 'true'

    const resolvedParams = React.use(params)
    const id = resolvedParams.id

    const { annotations, createAnnotation } = useAnnotations(id)

    const viewerRef = useRef<CadViewerRef>(null)
    const [selectedAnnotation, setSelectedAnnotation] = useState<Annotation | null>(null)
    const [localUrl, setLocalUrl] = useState<string>('')
    const [activeTool, setActiveTool] = useState<ToolType>('select')
    const [undoRedoState, setUndoRedoState] = useState({ canUndo: false, canRedo: false })

    // Update undo/redo state when tool changes or periodically
    useEffect(() => {
        if (activeTool === 'measure') {
            const updateState = () => {
                setUndoRedoState({
                    canUndo: viewerRef.current?.canUndo || false,
                    canRedo: viewerRef.current?.canRedo || false
                })
            }
            // Update immediately and then periodically
            updateState()
            const interval = setInterval(updateState, 100)
            return () => clearInterval(interval)
        } else {
            setUndoRedoState({ canUndo: false, canRedo: false })
        }
    }, [activeTool])

    useEffect(() => {
        if (isLocal) {
            const demoFile = demoStore.getFile(id)
            if (demoFile) {
                setLocalUrl(demoFile.url)
                // Check if demo file is CAD format
                const fileName = demoFile.name || ''
                const fileExt = fileName.split('.').pop()?.toLowerCase() || ''
                const cadFormats = ['step', 'stp', 'sldprt', 'sldasm', 'asm', 'prt']
                setIsCadFile(cadFormats.includes(fileExt))
                setFileType(fileExt || 'glb')
                setLoadingFile(false)
            } else {
                logger.error('Demo file not found in memory store', { id })
            }
        }
    }, [id, isLocal])

    // Get file URL from Supabase storage or use local URL
    const [fileUrl, setFileUrl] = useState<string>('')
    const [loadingFile, setLoadingFile] = useState(true)
    const [fileError, setFileError] = useState<string | null>(null)
    const [fileType, setFileType] = useState<string>('')
    const [isCadFile, setIsCadFile] = useState(false) // Track if file is CAD format
    
    useEffect(() => {
        if (isLocal) {
            return // Already set in previous useEffect
        }
        
        // Fetch model data and get storage URL
        const fetchModelUrl = async () => {
            setLoadingFile(true)
            setFileError(null)
            
            try {
                logger.info('Fetching model data', { modelId: id })
                
                const { data: model, error: modelError } = await supabase
                    .from('models')
                    .select('storage_key, file_type, name')
                    .eq('id', id)
                    .single()
                
                if (modelError) {
                    logger.error('Failed to fetch model from database', modelError)
                    throw new Error('Model not found: ' + modelError.message)
                }
                
                if (!model) {
                    throw new Error('Model not found in database')
                }
                
                logger.info('Model found', { storage_key: model.storage_key, file_type: model.file_type })
                
                // Check if file is CAD format BEFORE creating WebGL context
                const detectedFileType = model.file_type || 'glb'
                const fileName = model.name || ''
                const cadFormats = ['step', 'stp', 'sldprt', 'sldasm', 'asm', 'prt']
                const fileExt = detectedFileType.toLowerCase() || fileName.split('.').pop()?.toLowerCase() || ''
                const isCad = cadFormats.includes(fileExt) || cadFormats.includes(detectedFileType.toLowerCase())
                
                setIsCadFile(isCad)
                
                if (isCad) {
                    logger.info('CAD file detected - skipping WebGL initialization', { fileType: detectedFileType, fileName })
                    setFileType(detectedFileType)
                    setLoadingFile(false)
                    return // Don't fetch URL for CAD files - they can't be rendered
                }
                
                if (model?.storage_key) {
                    // Try public URL first (if bucket is public)
                    const { data: publicUrlData } = supabase.storage
                        .from('models')
                        .getPublicUrl(model.storage_key)
                    
                    const publicUrl = publicUrlData.publicUrl
                    logger.info('Generated public URL', { url: publicUrl })
                    
                    // Verify URL is accessible (check if it's a valid URL)
                    if (publicUrl && publicUrl.includes('supabase.co')) {
                        setFileUrl(publicUrl)
                        setFileType(detectedFileType)
                        setLoadingFile(false)
                        
                        // Test if file is accessible
                        try {
                            const testResponse = await fetch(publicUrl, { method: 'HEAD' })
                            if (!testResponse.ok) {
                                logger.warn('Public URL not accessible, trying signed URL', { status: testResponse.status })
                                // Try signed URL as fallback
                                const { data: signedData, error: signedError } = await supabase.storage
                                    .from('models')
                                    .createSignedUrl(model.storage_key, 3600)
                                
                                if (signedData?.signedUrl) {
                                    logger.info('Using signed URL', { url: signedData.signedUrl })
                                    setFileUrl(signedData.signedUrl)
                                } else {
                                    throw new Error('Failed to create signed URL: ' + (signedError?.message || 'Unknown error'))
                                }
                            }
                        } catch (fetchError: any) {
                            logger.warn('Public URL test failed, using signed URL', fetchError)
                            // Try signed URL as fallback
                            const { data: signedData, error: signedError } = await supabase.storage
                                .from('models')
                                .createSignedUrl(model.storage_key, 3600)
                            
                            if (signedData?.signedUrl) {
                                logger.info('Using signed URL as fallback', { url: signedData.signedUrl })
                                setFileUrl(signedData.signedUrl)
                            } else {
                                throw new Error('Failed to create signed URL: ' + (signedError?.message || 'Unknown error'))
                            }
                        }
                    } else {
                        throw new Error('Invalid storage URL generated')
                    }
                } else {
                    throw new Error('Model has no storage_key')
                }
            } catch (error: any) {
                logger.error('Failed to fetch model URL', error, { modelId: id })
                setFileError(error.message || 'Failed to load model file')
                // Fallback to demo model for 3D
                if (type === '3D') {
                    logger.warn('Using fallback demo model')
                    setFileUrl('https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/DamagedHelmet/glTF-Binary/DamagedHelmet.glb')
                    setFileType('glb')
                }
                setLoadingFile(false)
            }
        }
        
        if (id && !isLocal) {
            fetchModelUrl()
        } else {
            setLoadingFile(false)
        }
    }, [id, isLocal, type])
    
    const finalFileUrl = isLocal ? localUrl : fileUrl

    const handleAnnotate = async (
        data: { position: [number, number, number]; normal: [number, number, number] },
        tool: ToolType
    ) => {
        // Better UI for annotation input
        const defaultText = tool === 'cloud' ? 'Revision needed' : 'Add comment here'
        const text = prompt(
            tool === 'cloud' 
                ? 'Enter revision note (or leave blank to cancel):' 
                : 'Enter annotation text (or leave blank to cancel):',
            defaultText
        )
        
        if (!text || text.trim() === '') {
            logger.debug('Annotation cancelled by user')
            return
        }

        try {
            await createAnnotation(data, text.trim(), tool === 'cloud' ? 'cloud' : 'point')
            logger.info('Annotation created successfully', { tool, text: text.trim() })
        } catch (e: any) {
            logger.error('Annotation creation failed', e)
            alert(`Failed to create annotation: ${e.message || 'Unknown error'}\n\nPlease check:\n- You are logged in\n- Backend is connected\n- Network connection is active`)
        }
    }

    const handleSnapshot = async () => {
        if (!viewerRef.current) return

        try {
            const imageData = viewerRef.current.takeSnapshot()
            const camera = viewerRef.current.exportCamera()

            const projectedAnnotations = annotations.map(ann => {
                const projection = projectPoint(camera, ann.position)
                if (projection) {
                    return { id: ann.id, u: projection.u, v: projection.v }
                }
                return null
            }).filter(Boolean)

            const targetId = id === 'demo' ? 'demo-model-id' : id

            const res = await fetch('/api/snapshots', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    modelId: targetId,
                    imageData,
                    camera,
                    annotations: projectedAnnotations
                })
            })

            const json = await res.json()

            if (res.ok) {
                alert(`Snapshot saved! URL: ${json.url}`)
            } else {
                throw new Error(json.error)
            }
        } catch (err: any) {
            logger.error('Snapshot creation failed', err)
            alert('Snapshot failed: ' + (err.message || 'Unknown error'))
        }
    }

    if (isLocal && !localUrl) {
        return <div className="h-screen flex items-center justify-center text-white bg-slate-950">Loading local file...</div>
    }

    return (
        <div className="h-screen flex flex-col bg-slate-950 text-white overflow-hidden relative">
            {/* Navbar */}
            <header className="h-16 border-b border-slate-800 flex items-center justify-between px-6 bg-slate-900 shadow-sm z-10 shrink-0">
                <div className="flex items-center gap-6">
                    <Link href="/" className="group flex items-center gap-2 text-slate-400 hover:text-white transition text-sm font-medium">
                        <span className="group-hover:-translate-x-1 transition-transform">←</span>
                        Back
                    </Link>
                    <div className="h-6 w-px bg-slate-700"></div>
                    <div>
                        <h1 className="font-semibold text-sm tracking-wide text-slate-100">{name}</h1>
                        <p className="text-xs text-slate-500">ID: {id}</p>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded border ${type === '3D' ? 'bg-indigo-500/10 border-indigo-500/20 text-indigo-400' : 'bg-red-500/10 border-red-500/20 text-red-400'}`}>
                        {type}
                    </span>
                    {isLocal && <span className="text-xs bg-yellow-900/50 text-yellow-500 px-2 py-0.5 rounded ml-2">Local Demo</span>}
                </div>

                    {/* TOOLBAR CENTERED */}
                    <div className="absolute left-1/2 -translate-x-1/2 top-2 flex items-center gap-3">
                        <ViewerToolbar 
                            activeTool={activeTool} 
                            onToolChange={(tool) => {
                                setActiveTool(tool)
                                // Auto-reset to select after using reset tool
                                if (tool === 'reset') {
                                    setTimeout(() => setActiveTool('select'), 200)
                                }
                            }} 
                        />
                        
                        {/* Undo/Redo buttons - only show when dimensioning */}
                        {activeTool === 'measure' && (
                            <div className="flex gap-2 bg-slate-900 border border-slate-700 rounded-lg shadow-xl p-2">
                                <button
                                    onClick={() => {
                                        if (viewerRef.current?.undoMeasurement) {
                                            viewerRef.current.undoMeasurement()
                                            // Update state after undo
                                            setTimeout(() => {
                                                setUndoRedoState({
                                                    canUndo: viewerRef.current?.canUndo || false,
                                                    canRedo: viewerRef.current?.canRedo || false
                                                })
                                            }, 10)
                                        }
                                    }}
                                    disabled={!undoRedoState.canUndo}
                                    className={`
                                        px-3 py-2 rounded-md transition-all text-sm font-medium
                                        ${undoRedoState.canUndo
                                            ? 'bg-slate-700 hover:bg-slate-600 text-white cursor-pointer'
                                            : 'bg-slate-800 text-slate-500 cursor-not-allowed opacity-50'}
                                    `}
                                    title="Undo last measurement (Ctrl+Z)"
                                >
                                    ↶ Undo
                                </button>
                                <button
                                    onClick={() => {
                                        if (viewerRef.current?.redoMeasurement) {
                                            viewerRef.current.redoMeasurement()
                                            // Update state after redo
                                            setTimeout(() => {
                                                setUndoRedoState({
                                                    canUndo: viewerRef.current?.canUndo || false,
                                                    canRedo: viewerRef.current?.canRedo || false
                                                })
                                            }, 10)
                                        }
                                    }}
                                    disabled={!undoRedoState.canRedo}
                                    className={`
                                        px-3 py-2 rounded-md transition-all text-sm font-medium
                                        ${undoRedoState.canRedo
                                            ? 'bg-slate-700 hover:bg-slate-600 text-white cursor-pointer'
                                            : 'bg-slate-800 text-slate-500 cursor-not-allowed opacity-50'}
                                    `}
                                    title="Redo measurement (Ctrl+Y)"
                                >
                                    ↷ Redo
                                </button>
                            </div>
                        )}
                    </div>

                <div className="flex gap-3">
                    <button
                        onClick={handleSnapshot}
                        className="px-3 py-1.5 bg-slate-800 border border-slate-700 rounded text-xs font-medium hover:bg-slate-700 transition"
                    >
                        Snapshot
                    </button>
                    <button className="px-3 py-1.5 bg-indigo-600 text-white rounded text-xs font-medium hover:bg-indigo-500 transition shadow-lg shadow-indigo-900/20">
                        Share View
                    </button>
                </div>
            </header>

            {/* Main View Area */}
            <div className="flex-1 relative bg-slate-950 overflow-hidden">
                {type === 'PDF' ? (
                    <div className="absolute inset-0 bg-slate-900 overflow-hidden">
                        {finalFileUrl ? (
                            <PDFViewer 
                                url={finalFileUrl} 
                                modelId={id}
                                storageKey={fileUrl.includes('supabase') ? fileUrl.split('/').pop()?.split('?')[0] : undefined}
                            />
                        ) : (
                            <div className="flex items-center justify-center h-full text-white">
                                <div className="text-center">
                                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-500 mx-auto mb-4"></div>
                                    <p className="text-lg mb-2">Loading PDF...</p>
                                    <p className="text-sm text-slate-400">Preparing AutoCAD PDF viewer</p>
                                </div>
                            </div>
                        )}
                    </div>
                ) : (
                    loadingFile ? (
                        <div className="absolute inset-0 flex items-center justify-center text-white">
                            <div className="text-center">
                                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-500 mx-auto mb-4"></div>
                                <p className="text-lg mb-2">Loading model...</p>
                                <p className="text-sm text-slate-400">Fetching file from storage</p>
                            </div>
                        </div>
                    ) : fileError ? (
                        <div className="absolute inset-0 flex items-center justify-center text-white">
                            <div className="text-center max-w-md">
                                <div className="text-4xl mb-4">⚠️</div>
                                <p className="text-lg mb-2 text-red-400">Failed to load model</p>
                                <p className="text-sm text-slate-400 mb-4">{fileError}</p>
                                <button
                                    onClick={() => window.location.reload()}
                                    className="px-4 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-700 transition"
                                >
                                    Retry
                                </button>
                            </div>
                        </div>
                    ) : isCadFile ? (
                        // Show CAD file message WITHOUT creating WebGL context
                        <div className="absolute inset-0 flex items-center justify-center bg-slate-950">
                            <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white p-8 rounded-xl border-2 border-amber-500/50 text-center max-w-lg backdrop-blur-md select-none shadow-2xl">
                                <div className="text-6xl mb-4">🔧</div>
                                <h3 className="font-bold text-2xl text-amber-400 mb-3">CAD File Detected</h3>
                                <div className="mb-4">
                                    <span className="font-mono bg-slate-800/80 px-3 py-1.5 rounded-lg text-amber-300 text-lg font-bold">
                                        {fileType.toUpperCase() || 'CAD'}
                                    </span>
                                    <p className="text-indigo-300 font-semibold mt-2 text-lg">
                                        {fileType.toLowerCase() === 'sldprt' ? 'SolidWorks Part File' :
                                         fileType.toLowerCase() === 'sldasm' ? 'SolidWorks Assembly File' :
                                         fileType.toLowerCase() === 'step' || fileType.toLowerCase() === 'stp' ? 'STEP/STP File (ISO 10303)' :
                                         'CAD File'}
                                    </p>
                                </div>
                                <div className="bg-slate-800/60 border border-slate-600 rounded-lg p-4 mb-4 text-left">
                                    <p className="text-sm text-slate-300 mb-3 leading-relaxed">
                                        <strong className="text-amber-400">This is a parametric CAD file</strong> that cannot be directly rendered in web browsers.
                                        <br /><br />
                                        Web browsers can only display <strong className="text-green-400">mesh formats</strong> like GLB, GLTF, STL, or OBJ.
                                    </p>
                                </div>
                                <div className="bg-amber-900/40 border-2 border-amber-600/60 rounded-lg p-4 mb-4">
                                    <p className="font-bold text-amber-200 mb-2 text-base">📋 How to View This File:</p>
                                    <ol className="text-left text-sm text-amber-100 space-y-2 list-decimal list-inside">
                                        <li>Open the file in <strong>SolidWorks</strong> (or your CAD software)</li>
                                        <li>Go to <span className="font-mono bg-amber-800/50 px-2 py-0.5 rounded">File → Export</span></li>
                                        <li>Choose <strong className="text-green-300">GLB</strong> (recommended) or <strong className="text-green-300">STL</strong> format</li>
                                        <li>Upload the exported file to view it in 3D</li>
                                    </ol>
                                </div>
                                <div className="bg-blue-900/30 border border-blue-600/50 rounded p-3 text-xs text-blue-200">
                                    <p className="font-semibold mb-1">💡 Tip:</p>
                                    <p>GLB format preserves colors and materials better than STL. STL is better for 3D printing.</p>
                                </div>
                                <p className="text-xs text-slate-400 italic mt-4 pt-4 border-t border-slate-700">
                                    In a production environment, this would be automatically converted server-side using CAD conversion tools.
                                </p>
                            </div>
                        </div>
                    ) : finalFileUrl ? (
                        <CadViewer
                            modelUrl={finalFileUrl}
                            modelName={name}
                            annotations={annotations}
                            activeTool={activeTool}
                            onAnnotate={handleAnnotate}
                            onAnnotationSelect={(ann) => setSelectedAnnotation(ann)}
                            ref={viewerRef}
                        />
                    ) : (
                        <div className="absolute inset-0 flex items-center justify-center text-white">
                            <div className="text-center">
                                <p className="text-lg mb-2">No file URL available</p>
                                <p className="text-sm text-slate-400">Please check the model configuration</p>
                            </div>
                        </div>
                    )
                )}

                {selectedAnnotation && (
                    <CommentsSidebar
                        selectedAnnotation={selectedAnnotation}
                        onClose={() => setSelectedAnnotation(null)}
                    />
                )}
            </div>

            {/* Remove Overlay Instructions (Tools serve this purpose now) */}
        </div>
    )
}
