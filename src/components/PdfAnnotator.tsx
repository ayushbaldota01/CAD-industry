
'use client'

import React, { useEffect, useRef, useState } from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import { v4 as uuidv4 } from 'uuid'
import { logger } from '@/lib/logger'

// Configure PDF.js worker with better error handling
if (typeof window !== 'undefined') {
    try {
        pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.js`
    } catch (error) {
        logger.error('Failed to configure PDF.js worker', error)
        // Fallback to local worker if CDN fails
        pdfjsLib.GlobalWorkerOptions.workerSrc = `/pdf.worker.min.js`
    }
}

export type OverlayItem = {
    id: string
    type: 'callout' | 'text' | 'arrow' | 'freehand' | 'dimension'
    points: { x: number; y: number }[] // Normalized 0..1
    text?: string
    color?: string
}

type Props = {
    pdfUrl: string
    overlayJson?: OverlayItem[]
    onSaveOverlay: (items: OverlayItem[]) => void
}

export default function PdfAnnotator({ pdfUrl, overlayJson = [], onSaveOverlay }: Props) {
    const [pdf, setPdf] = useState<pdfjsLib.PDFDocumentProxy | null>(null)
    const [pageNumber, setPageNumber] = useState(1)
    const [totalPages, setTotalPages] = useState(0)
    const [scale, setScale] = useState(1.0)
    const [items, setItems] = useState<OverlayItem[]>(overlayJson)
    const [tool, setTool] = useState<OverlayItem['type'] | 'none'>('none')
    const [currentPath, setCurrentPath] = useState<{ x: number; y: number }[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [loadingProgress, setLoadingProgress] = useState(0)

    const canvasRef = useRef<HTMLCanvasElement>(null)
    const containerRef = useRef<HTMLDivElement>(null)
    const renderTaskRef = useRef<any>(null) // Store current render task to cancel it
    const [viewportDims, setViewportDims] = useState({ width: 0, height: 0 })

    // Load PDF with improved error handling and CORS support
    useEffect(() => {
        const loadPdf = async () => {
            if (!pdfUrl) {
                setError('No PDF URL provided')
                setLoading(false)
                return
            }

            setLoading(true)
            setError(null)
            setLoadingProgress(0)

            try {
                logger.info('Loading PDF', { pdfUrl })
                
                // Configure PDF.js with CORS support for Supabase URLs
                const loadingTask = pdfjsLib.getDocument({
                    url: pdfUrl,
                    // Enable CORS for cross-origin requests (Supabase)
                    httpHeaders: {},
                    withCredentials: false,
                    // Better compatibility with AutoCAD PDFs
                    verbosity: 0, // Reduce console noise
                    // Handle password-protected PDFs
                    password: '',
                })

                // Track loading progress
                loadingTask.onProgress = (progress: { loaded: number; total: number }) => {
                    if (progress.total > 0) {
                        const percent = Math.round((progress.loaded / progress.total) * 100)
                        setLoadingProgress(percent)
                    }
                }

                const doc = await loadingTask.promise
                setPdf(doc)
                setTotalPages(doc.numPages)
                setPageNumber(1) // Reset to first page
                logger.info('PDF loaded successfully', { 
                    numPages: doc.numPages, 
                    pdfUrl 
                })
            } catch (err: any) {
                logger.error('Error loading PDF', err, { pdfUrl })
                
                // Provide user-friendly error messages
                let errorMessage = 'Failed to load PDF'
                if (err.message?.includes('Invalid PDF')) {
                    errorMessage = 'Invalid PDF file. The file may be corrupted or not a valid PDF.'
                } else if (err.message?.includes('Missing PDF')) {
                    errorMessage = 'PDF file not found. Please check the file URL.'
                } else if (err.message?.includes('Password')) {
                    errorMessage = 'This PDF is password protected. Password-protected PDFs are not supported.'
                } else if (err.message?.includes('CORS') || err.message?.includes('Network')) {
                    errorMessage = 'Network error loading PDF. Please check your connection and try again.'
                } else if (err.name === 'InvalidPDFException') {
                    errorMessage = 'Invalid PDF format. This may be an AutoCAD PDF that needs special handling.'
                } else {
                    errorMessage = `Error loading PDF: ${err.message || 'Unknown error'}`
                }
                
                setError(errorMessage)
            } finally {
                setLoading(false)
                setLoadingProgress(0)
            }
        }
        
        loadPdf()
    }, [pdfUrl])

    // Render Page with proper canvas management
    useEffect(() => {
        if (!pdf || !canvasRef.current) return

        const renderPage = async () => {
            try {
                // Cancel any previous render task to prevent canvas conflicts
                if (renderTaskRef.current) {
                    try {
                        renderTaskRef.current.cancel()
                    } catch (cancelError) {
                        // Ignore cancel errors
                    }
                    renderTaskRef.current = null
                }

                const page = await pdf.getPage(pageNumber)
                const viewport = page.getViewport({ scale })

                const canvas = canvasRef.current!
                const context = canvas.getContext('2d')

                if (!context) {
                    logger.error('Could not get canvas context')
                    setError('Failed to initialize canvas')
                    return
                }

                // Set canvas dimensions
                canvas.height = viewport.height
                canvas.width = viewport.width
                setViewportDims({ width: viewport.width, height: viewport.height })

                // Clear canvas completely before rendering
                context.clearRect(0, 0, canvas.width, canvas.height)
                
                // Render with better quality for AutoCAD PDFs
                const renderContext = {
                    canvasContext: context,
                    viewport: viewport,
                    // Enable text layer for better rendering
                    enableWebGL: false,
                }

                // Store render task so we can cancel it if needed
                const renderTask = page.render(renderContext)
                renderTaskRef.current = renderTask

                // Wait for render to complete
                await renderTask.promise
                
                // Clear the ref after successful render
                renderTaskRef.current = null
                logger.debug('PDF page rendered successfully', { pageNumber, scale })
            } catch (err: any) {
                // Check if error is due to cancellation (this is expected)
                if (err.name === 'RenderingCancelledException' || err.message?.includes('cancelled')) {
                    logger.debug('PDF render cancelled (expected)', { pageNumber })
                    return // Don't show error for cancelled renders
                }
                
                logger.error('Error rendering PDF page', err, { pageNumber })
                setError(`Failed to render page ${pageNumber}: ${err.message || 'Unknown error'}`)
                renderTaskRef.current = null
            }
        }
        
        renderPage()

        // Cleanup: Cancel render on unmount or dependency change
        return () => {
            if (renderTaskRef.current) {
                try {
                    renderTaskRef.current.cancel()
                } catch (cancelError) {
                    // Ignore cancel errors during cleanup
                }
                renderTaskRef.current = null
            }
        }
    }, [pdf, pageNumber, scale])

    // Coords handling
    const getNormCoords = (e: React.MouseEvent) => {
        if (!containerRef.current) return { x: 0, y: 0 }
        const rect = containerRef.current.getBoundingClientRect()
        return {
            x: (e.clientX - rect.left) / rect.width,
            y: (e.clientY - rect.top) / rect.height
        }
    }

    const handleMouseDown = (e: React.MouseEvent) => {
        if (tool === 'none') return
        const coords = getNormCoords(e)
        setCurrentPath([coords])
    }

    const handleMouseMove = (e: React.MouseEvent) => {
        if (tool === 'none' || currentPath.length === 0) return

        const coords = getNormCoords(e)

        if (tool === 'freehand') {
            setCurrentPath(prev => [...prev, coords])
        } else {
            // For click-drag shapes (arrow, dimension), just update end point
            setCurrentPath([currentPath[0], coords])
        }
    }

    const handleMouseUp = () => {
        if (tool === 'none' || currentPath.length === 0) return

        let newItem: OverlayItem = {
            id: uuidv4(),
            type: tool,
            points: currentPath,
            color: 'red'
        }

        if (tool === 'callout' || tool === 'text') {
            const text = prompt('Enter annotation text:')
            if (text) newItem.text = text
            else return // Cancel if no text
        }

        setItems(prev => [...prev, newItem])
        setCurrentPath([])
    }

    const handleSave = () => {
        onSaveOverlay(items)
    }

    const renderOverlayItem = (item: OverlayItem, index?: number) => {
        const w = viewportDims.width
        const h = viewportDims.height

        const denorm = (p: { x: number, y: number }) => ({ x: p.x * w, y: p.y * h })

        switch (item.type) {
            case 'freehand':
                const pathData = item.points.map((p, i) => {
                    const dp = denorm(p)
                    return `${i === 0 ? 'M' : 'L'} ${dp.x} ${dp.y}`
                }).join(' ')
                return <path key={item.id} d={pathData} stroke={item.color} strokeWidth="2" fill="none" />

            case 'arrow':
                if (item.points.length < 2) return null
                const start = denorm(item.points[0])
                const end = denorm(item.points[item.points.length - 1])
                return (
                    <g key={item.id}>
                        <line x1={start.x} y1={start.y} x2={end.x} y2={end.y} stroke={item.color} strokeWidth="2" markerEnd="url(#arrowhead)" />
                    </g>
                )

            case 'dimension':
                if (item.points.length < 2) return null
                const dStart = denorm(item.points[0])
                const dEnd = denorm(item.points[item.points.length - 1])
                return (
                    <g key={item.id}>
                        <line x1={dStart.x} y1={dStart.y} x2={dEnd.x} y2={dEnd.y} stroke="blue" strokeWidth="2" />
                        <text x={(dStart.x + dEnd.x) / 2} y={(dStart.y + dEnd.y) / 2} fill="blue" fontSize="12">
                            Dist
                        </text>
                    </g>
                )

            case 'text':
            case 'callout':
                if (item.points.length === 0) return null
                const p = denorm(item.points[0])
                return (
                    <text key={item.id} x={p.x} y={p.y} fill="red" fontSize="14" fontWeight="bold">
                        {item.text || 'Annotation'}
                    </text>
                )

            default: return null
        }
    }

    // Show loading state
    if (loading) {
        return (
            <div className="flex flex-col h-full bg-slate-900 text-white items-center justify-center">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-indigo-500 mx-auto mb-4"></div>
                    <p className="text-lg mb-2">Loading PDF...</p>
                    {loadingProgress > 0 && (
                        <div className="w-64 bg-slate-700 rounded-full h-2 mx-auto mb-2">
                            <div 
                                className="bg-indigo-600 h-2 rounded-full transition-all duration-300"
                                style={{ width: `${loadingProgress}%` }}
                            ></div>
                        </div>
                    )}
                    <p className="text-sm text-slate-400">Reading AutoCAD PDF file</p>
                </div>
            </div>
        )
    }

    // Show error state
    if (error) {
        return (
            <div className="flex flex-col h-full bg-slate-900 text-white items-center justify-center p-8">
                <div className="text-center max-w-md">
                    <div className="text-5xl mb-4">⚠️</div>
                    <h3 className="text-xl font-bold text-red-400 mb-2">PDF Loading Error</h3>
                    <p className="text-slate-300 mb-4">{error}</p>
                    <div className="bg-slate-800 p-4 rounded-lg text-left text-sm mb-4">
                        <p className="font-semibold mb-2">Troubleshooting:</p>
                        <ul className="list-disc list-inside space-y-1 text-slate-400">
                            <li>Check if the PDF file is not corrupted</li>
                            <li>Ensure the file is accessible (not password protected)</li>
                            <li>Try downloading and re-uploading the PDF</li>
                            <li>For AutoCAD PDFs, try exporting as standard PDF</li>
                        </ul>
                    </div>
                    <button
                        onClick={() => window.location.reload()}
                        className="px-4 py-2 bg-indigo-600 rounded hover:bg-indigo-700 transition"
                    >
                        Retry
                    </button>
                </div>
            </div>
        )
    }

    return (
        <div className="flex flex-col h-full bg-slate-900 text-white">
            {/* Enhanced Toolbar */}
            <div className="flex gap-2 p-2 bg-slate-800 border-b border-slate-700 flex-wrap">
                {/* Navigation */}
                <div className="flex items-center gap-2 mr-4">
                    <button 
                        onClick={() => setPageNumber(prev => Math.max(1, prev - 1))}
                        disabled={pageNumber <= 1}
                        className="px-3 py-1 rounded bg-slate-700 hover:bg-slate-600 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        ← Prev
                    </button>
                    <span className="px-3 py-1 text-sm">
                        Page {pageNumber} / {totalPages}
                    </span>
                    <button 
                        onClick={() => setPageNumber(prev => Math.min(totalPages, prev + 1))}
                        disabled={pageNumber >= totalPages}
                        className="px-3 py-1 rounded bg-slate-700 hover:bg-slate-600 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        Next →
                    </button>
                </div>

                {/* Zoom Controls */}
                <div className="flex items-center gap-2 mr-4">
                    <button 
                        onClick={() => setScale(prev => Math.max(0.5, prev - 0.25))}
                        className="px-2 py-1 rounded bg-slate-700 hover:bg-slate-600 text-sm"
                    >
                        −
                    </button>
                    <span className="px-2 text-sm min-w-[60px] text-center">
                        {Math.round(scale * 100)}%
                    </span>
                    <button 
                        onClick={() => setScale(prev => Math.min(3, prev + 0.25))}
                        className="px-2 py-1 rounded bg-slate-700 hover:bg-slate-600 text-sm"
                    >
                        +
                    </button>
                </div>

                <div className="h-6 w-px bg-slate-600"></div>

                {/* Annotation Tools */}
                <button onClick={() => setTool('none')} className={`px-3 py-1 rounded text-sm ${tool === 'none' ? 'bg-indigo-600' : 'bg-slate-700 hover:bg-slate-600'}`} title="Select tool">
                    Select
                </button>
                <button onClick={() => setTool('freehand')} className={`px-3 py-1 rounded text-sm ${tool === 'freehand' ? 'bg-indigo-600' : 'bg-slate-700 hover:bg-slate-600'}`} title="Draw freehand">
                    ✏️ Draw
                </button>
                <button onClick={() => setTool('arrow')} className={`px-3 py-1 rounded text-sm ${tool === 'arrow' ? 'bg-indigo-600' : 'bg-slate-700 hover:bg-slate-600'}`} title="Add arrow">
                    ➡️ Arrow
                </button>
                <button onClick={() => setTool('text')} className={`px-3 py-1 rounded text-sm ${tool === 'text' ? 'bg-indigo-600' : 'bg-slate-700 hover:bg-slate-600'}`} title="Add text annotation">
                    📝 Text
                </button>
                <button onClick={() => setTool('dimension')} className={`px-3 py-1 rounded text-sm ${tool === 'dimension' ? 'bg-indigo-600' : 'bg-slate-700 hover:bg-slate-600'}`} title="Add dimension">
                    📏 Dimension
                </button>
                <button onClick={() => setTool('callout')} className={`px-3 py-1 rounded text-sm ${tool === 'callout' ? 'bg-indigo-600' : 'bg-slate-700 hover:bg-slate-600'}`} title="Add callout">
                    💬 Callout
                </button>

                <div className="flex-1" />
                
                {/* Save Button */}
                <button 
                    onClick={handleSave} 
                    className="px-4 py-1 bg-green-600 rounded hover:bg-green-500 font-medium"
                    title={`Save ${items.length} annotation${items.length !== 1 ? 's' : ''}`}
                >
                    💾 Save ({items.length})
                </button>
            </div>

            {/* Viewer Area */}
            <div className="flex-1 overflow-auto flex justify-center p-8 relative bg-slate-950">
                <div
                    ref={containerRef}
                    className="relative shadow-2xl"
                    style={{ width: viewportDims.width, height: viewportDims.height }}
                    onMouseDown={handleMouseDown}
                    onMouseMove={handleMouseMove}
                    onMouseUp={handleMouseUp}
                >
                    <canvas ref={canvasRef} className="absolute inset-0" />

                    <svg className="absolute inset-0 pointer-events-none" style={{ width: '100%', height: '100%' }}>
                        <defs>
                            <marker id="arrowhead" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
                                <polygon points="0 0, 10 3.5, 0 7" fill="red" />
                            </marker>
                        </defs>
                        {items.map((item) => renderOverlayItem(item))}

                        {/* Current drawing path */}
                        {currentPath.length > 0 && renderOverlayItem({
                            id: 'temp',
                            type: tool as any,
                            points: currentPath,
                            color: 'rgba(255, 0, 0, 0.5)'
                        })}
                    </svg>
                </div>
            </div>
        </div>
    )
}
