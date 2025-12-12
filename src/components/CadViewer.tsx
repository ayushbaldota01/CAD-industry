
'use client'

import React, { useRef, useState, useImperativeHandle, forwardRef, Suspense, useEffect } from 'react'
import { Canvas, useThree, useLoader, ThreeEvent } from '@react-three/fiber'
import { OrbitControls, Html, useGLTF, Center, Line } from '@react-three/drei'
import * as THREE from 'three'
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js'
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js'
import type { ToolType } from './ViewerToolbar'
import { logger } from '@/lib/logger'

// Re-export for convenience
export type { ToolType } from './ViewerToolbar'

export type Annotation = {
    id: string
    position: [number, number, number]
    normal: [number, number, number]
    text: string
    type?: 'note' | 'cloud'
}

export type Measurement = {
    id: string
    start: [number, number, number]
    end: [number, number, number]
    distance: number
}

export type CadViewerProps = {
    modelUrl: string
    modelName?: string
    annotations: Annotation[]
    activeTool: ToolType
    onAnnotate?: (data: { position: [number, number, number]; normal: [number, number, number] }, tool: ToolType) => void
    onAnnotationSelect?: (annotation: Annotation) => void
    snapPreviewPosition?: { x: number; y: number; type: 'vertex' | 'edge' } | null
    onSnapPreviewChange?: (position: { x: number; y: number; type: 'vertex' | 'edge' } | null) => void
}

export type CadViewerRef = {
    exportCamera: () => { position: number[]; target: number[]; fov: number }
    takeSnapshot: () => string
    undoMeasurement?: () => void
    redoMeasurement?: () => void
    canUndo?: boolean
    canRedo?: boolean
}

// Enhanced Error Boundary for 3D model loading
class ModelErrorBoundary extends React.Component<
    { children: React.ReactNode; url?: string },
    { hasError: boolean; error: Error | null }
> {
    constructor(props: { children: React.ReactNode; url?: string }) {
        super(props)
        this.state = { hasError: false, error: null }
    }
    
    static getDerivedStateFromError(error: Error) {
        return { hasError: true, error }
    }
    
    componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
        // Handle Promise errors specifically
        let errorMessage = 'Unknown error'
        if (error instanceof Error) {
            errorMessage = error.message
        } else if (typeof error === 'string') {
            errorMessage = error
        } else if (
            error &&
            typeof error === 'object' &&
            'message' in error &&
            typeof (error as any).message === 'string'
        ) {
            errorMessage = String((error as any).message)
        }
        
        // Check for Promise-related errors
        const isPromiseError = errorMessage.includes('[object Promise]') || 
                              errorMessage.includes('Promise') ||
                              error instanceof Promise
        
        logger.error('Model loading error caught by ErrorBoundary', error, {
            url: this.props.url,
            isPromiseError,
            componentStack: errorInfo.componentStack
        })
    }
    
    componentDidUpdate(prevProps: { url?: string }) {
        // Reset error state if URL changes (new model loaded)
        if (prevProps.url !== this.props.url && this.state.hasError) {
            this.setState({ hasError: false, error: null })
        }
    }
    
    render() {
        if (this.state.hasError) {
            const error = this.state.error
            const errorMessage = error instanceof Error ? error.message : String(error || 'Unknown error')
            const isPromiseError = errorMessage.includes('[object Promise]') || 
                                  errorMessage.includes('Promise') ||
                                  error instanceof Promise
            
            return (
                <Html center>
                    <div className="bg-red-900/90 text-red-200 p-6 rounded-xl border border-red-700 text-center max-w-md backdrop-blur-md select-none">
                        <div className="text-4xl mb-3">❌</div>
                        <h3 className="font-bold text-lg text-red-100 mb-2">Failed to Load 3D Model</h3>
                        <p className="text-sm text-red-200 mb-3">
                            {isPromiseError 
                                ? 'Model is still loading or network error occurred. Please wait a moment and try refreshing.'
                                : 'There was an error loading the 3D model. It might be corrupted or in an unsupported format.'}
                        </p>
                        {!isPromiseError && errorMessage !== 'Unknown error' && (
                            <p className="text-xs text-red-300 mb-4 font-mono bg-red-800/50 p-2 rounded">
                                {errorMessage.length > 150 ? errorMessage.substring(0, 150) + '...' : errorMessage}
                            </p>
                        )}
                        <div className="bg-red-800/50 p-3 rounded text-xs text-left space-y-1 mb-4">
                            <p className="font-semibold mb-2">Possible solutions:</p>
                            <ul className="list-disc list-inside space-y-1 text-red-200">
                                <li>Check if the file URL is accessible</li>
                                <li>Verify the file is a valid GLB/GLTF/STL/OBJ format</li>
                                <li>Check browser console for network/CORS errors</li>
                                <li>Try refreshing the page</li>
                                <li>Ensure the file source allows CORS</li>
                            </ul>
                        </div>
                        {this.props.url && (
                            <p className="text-xs text-red-400 mt-3 font-mono break-all">
                                {this.props.url.length > 100 ? this.props.url.substring(0, 100) + '...' : this.props.url}
                            </p>
                        )}
                        <button
                            onClick={() => window.location.reload()}
                            className="mt-4 px-4 py-2 bg-red-700 rounded hover:bg-red-600 transition text-sm font-medium"
                        >
                            Refresh Page
                        </button>
                    </div>
                </Html>
            )
        }
        return this.props.children
    }
}

// GLTF Loader Component with proper error handling and auto-scaling
// Note: useGLTF hook errors are caught by error boundary, not try-catch
function GLTFModel({ url, onPointerDown, onPointerMove }: { 
    url: string
    onPointerDown?: (e: ThreeEvent<MouseEvent>) => void
    onPointerMove?: (e: ThreeEvent<PointerEvent>) => void
}) {
    const { camera } = useThree()
    const modelRef = useRef<THREE.Group>(null)
    
    // Hooks must be called unconditionally - errors are handled by error boundary
    // Preload for better performance (non-blocking)
    try {
        useGLTF.preload(url, 'https://www.gstatic.com/draco/versioned/decoders/1.5.6/')
    } catch (preloadError) {
        // Preload errors are non-critical, just log
        logger.debug('GLTF preload warning', { url, error: preloadError })
    }
    
    // useGLTF hook - errors will be caught by ModelErrorBoundary
    const gltf = useGLTF(url, 'https://www.gstatic.com/draco/versioned/decoders/1.5.6/')
    
    // Validate gltf object
    if (!gltf || !gltf.scene) {
        logger.warn('GLTF loaded but scene is null', { url })
        return (
            <Html center>
                <div className="bg-red-900/90 text-white p-6 rounded-xl border border-red-700 text-center max-w-md backdrop-blur-md">
                    <div className="text-4xl mb-3">⚠️</div>
                    <h3 className="font-bold text-lg mb-2 text-red-200">Invalid GLTF Model</h3>
                    <p className="text-sm mb-3 text-red-300">
                        Model loaded but scene is empty or invalid
                    </p>
                </div>
            </Html>
        )
    }
    
    // Auto-fit model to viewport on load and ensure materials are visible
    useEffect(() => {
        if (!gltf.scene || !modelRef.current) return
        
        try {
            // Ensure all meshes have visible materials
            gltf.scene.traverse((child) => {
                if (child instanceof THREE.Mesh) {
                    // If material is missing or transparent, add a default material
                    if (!child.material || 
                        (Array.isArray(child.material) && child.material.length === 0) ||
                        (child.material as THREE.Material).transparent && (child.material as THREE.Material).opacity < 0.1) {
                        child.material = new THREE.MeshStandardMaterial({ 
                            color: 0x888888,
                            metalness: 0.3,
                            roughness: 0.7
                        })
                    }
                    // Ensure geometry is valid
                    if (child.geometry) {
                        child.geometry.computeBoundingBox()
                    }
                }
            })
            
            // Calculate bounding box
            const box = new THREE.Box3().setFromObject(gltf.scene)
            const size = box.getSize(new THREE.Vector3())
            const center = box.getCenter(new THREE.Vector3())
            
            // Check if model has valid geometry
            if (size.length() < 0.001) {
                logger.warn('Model has zero or near-zero size', { size: size.toArray(), url })
                return
            }
            
            // Center the model
            gltf.scene.position.sub(center)
            
            // Auto-scale to fit viewport (target size ~3 units)
            const maxDimension = Math.max(size.x, size.y, size.z)
            if (maxDimension > 0) {
                const targetSize = 3
                const scale = targetSize / maxDimension
                gltf.scene.scale.set(scale, scale, scale)
                logger.info('Model auto-scaled and centered', { 
                    originalSize: maxDimension.toFixed(3),
                    scale: scale.toFixed(3),
                    center: center.toArray()
                })
            }
            
            // Update camera to look at centered model
            if (camera instanceof THREE.PerspectiveCamera) {
                const distance = maxDimension * 2.5
                camera.position.set(distance, distance, distance)
                camera.lookAt(0, 0, 0)
                camera.updateProjectionMatrix()
                logger.info('Camera positioned for model view', { 
                    position: camera.position.toArray(),
                    distance: distance.toFixed(2)
                })
            }
        } catch (error) {
            logger.error('Error auto-fitting model', error, { url })
        }
    }, [gltf.scene, camera, url])
    
    return (
        <group ref={modelRef}>
            <primitive object={gltf.scene} onPointerDown={onPointerDown} onPointerMove={onPointerMove} />
        </group>
    )
}

// STL Model Component with auto-scaling
function STLModel({ url, onPointerDown, onPointerMove }: {
    url: string
    onPointerDown?: (e: ThreeEvent<MouseEvent>) => void
    onPointerMove?: (e: ThreeEvent<PointerEvent>) => void
}) {
    const { camera } = useThree()
    const meshRef = useRef<THREE.Mesh>(null)
    const geometry = useLoader(STLLoader, url)
    
    if (!geometry) {
        return (
            <Html center>
                <div className="bg-red-900/90 text-white p-6 rounded-xl border border-red-700 text-center max-w-sm">
                    <div className="text-4xl mb-3">❌</div>
                    <h3 className="font-bold text-lg mb-2">STL Load Error</h3>
                    <p className="text-sm">STL geometry is null or invalid</p>
                </div>
            </Html>
        )
    }
    
    // Auto-fit STL model to viewport
    useEffect(() => {
        if (!geometry || !meshRef.current) return
        
        try {
            geometry.computeBoundingBox()
            const box = geometry.boundingBox
            if (!box) return
            
            const size = box.getSize(new THREE.Vector3())
            const center = box.getCenter(new THREE.Vector3())
            
            if (size.length() < 0.001) {
                logger.warn('STL model has zero or near-zero size', { size: size.toArray() })
                return
            }
            
            // Center the geometry
            geometry.translate(-center.x, -center.y, -center.z)
            
            // Auto-scale
            const maxDimension = Math.max(size.x, size.y, size.z)
            if (maxDimension > 0) {
                const targetSize = 3
                const scale = targetSize / maxDimension
                meshRef.current.scale.set(scale, scale, scale)
                logger.info('STL model auto-scaled and centered', { 
                    originalSize: maxDimension.toFixed(3),
                    scale: scale.toFixed(3)
                })
            }
            
            // Update camera
            if (camera instanceof THREE.PerspectiveCamera) {
                const distance = maxDimension * 2
                camera.position.set(distance, distance, distance)
                camera.lookAt(0, 0, 0)
                camera.updateProjectionMatrix()
            }
        } catch (error) {
            logger.error('Error auto-fitting STL model', error)
        }
    }, [geometry, camera])
    
    return (
        <mesh ref={meshRef} geometry={geometry} onPointerDown={onPointerDown} onPointerMove={onPointerMove}>
            <meshStandardMaterial color="#a0a0a0" />
        </mesh>
    )
}

// OBJ Model Component with auto-scaling
function OBJModel({ url, onPointerDown, onPointerMove }: {
    url: string
    onPointerDown?: (e: ThreeEvent<MouseEvent>) => void
    onPointerMove?: (e: ThreeEvent<PointerEvent>) => void
}) {
    const { camera } = useThree()
    const objRef = useRef<THREE.Group>(null)
    const obj = useLoader(OBJLoader, url)
    
    if (!obj) {
        return (
            <Html center>
                <div className="bg-red-900/90 text-white p-6 rounded-xl border border-red-700 text-center max-w-sm">
                    <div className="text-4xl mb-3">❌</div>
                    <h3 className="font-bold text-lg mb-2">OBJ Load Error</h3>
                    <p className="text-sm">OBJ object is null or invalid</p>
                </div>
            </Html>
        )
    }
    
    // Auto-fit OBJ model to viewport
    useEffect(() => {
        if (!obj || !objRef.current) return
        
        try {
            const box = new THREE.Box3().setFromObject(obj)
            const size = box.getSize(new THREE.Vector3())
            const center = box.getCenter(new THREE.Vector3())
            
            if (size.length() < 0.001) {
                logger.warn('OBJ model has zero or near-zero size', { size: size.toArray() })
                return
            }
            
            // Center the object
            obj.position.sub(center)
            
            // Auto-scale
            const maxDimension = Math.max(size.x, size.y, size.z)
            if (maxDimension > 0) {
                const targetSize = 3
                const scale = targetSize / maxDimension
                obj.scale.set(scale, scale, scale)
                logger.info('OBJ model auto-scaled and centered', { 
                    originalSize: maxDimension.toFixed(3),
                    scale: scale.toFixed(3)
                })
            }
            
            // Update camera
            if (camera instanceof THREE.PerspectiveCamera) {
                const distance = maxDimension * 2
                camera.position.set(distance, distance, distance)
                camera.lookAt(0, 0, 0)
                camera.updateProjectionMatrix()
            }
        } catch (error) {
            logger.error('Error auto-fitting OBJ model', error)
        }
    }, [obj, camera])
    
    return (
        <group ref={objRef}>
            <primitive object={obj} onPointerDown={onPointerDown} onPointerMove={onPointerMove} />
        </group>
    )
}

// Inner model loader component
function InnerModel({ url, fileExt, onPointerDown, onPointerMove }: { 
    url: string
    fileExt?: string
    onPointerDown?: (e: ThreeEvent<MouseEvent>) => void
    onPointerMove?: (e: ThreeEvent<PointerEvent>) => void
}) {
    // 1. Handle GLTF/GLB (Scene Graph) - Wrapped in error boundary
    if (fileExt === 'gltf' || fileExt === 'glb') {
        return (
            <ModelErrorBoundary url={url}>
                <GLTFModel url={url} onPointerDown={onPointerDown} onPointerMove={onPointerMove} />
            </ModelErrorBoundary>
        )
    }

    // 2. Handle STL (Geometry) - useLoader errors caught by error boundary
    if (fileExt === 'stl') {
        return (
            <ModelErrorBoundary url={url}>
                <STLModel url={url} onPointerDown={onPointerDown} onPointerMove={onPointerMove} />
            </ModelErrorBoundary>
        )
    }

    // 3. Handle OBJ (Object/Group) - useLoader errors caught by error boundary
    if (fileExt === 'obj') {
        return (
            <ModelErrorBoundary url={url}>
                <OBJModel url={url} onPointerDown={onPointerDown} onPointerMove={onPointerMove} />
            </ModelErrorBoundary>
        )
    }

    // 4. Handle SolidWorks/CAD Parametric Formats - Show clear message immediately
    const cadFormats = ['step', 'stp', 'sldprt', 'sldasm', 'asm', 'prt']
    const fileExtLower = fileExt?.toLowerCase()
    if (fileExtLower && cadFormats.includes(fileExtLower)) {
        const formatName = fileExtLower === 'sldprt' ? 'SolidWorks Part File' :
                          fileExtLower === 'sldasm' ? 'SolidWorks Assembly File' :
                          fileExtLower === 'step' || fileExtLower === 'stp' ? 'STEP/STP File (ISO 10303)' :
                          fileExt?.toUpperCase() || 'CAD File'
        
        return (
            <Html center>
                <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white p-8 rounded-xl border-2 border-amber-500/50 text-center max-w-lg backdrop-blur-md select-none shadow-2xl">
                    <div className="text-6xl mb-4">🔧</div>
                    <h3 className="font-bold text-2xl text-amber-400 mb-3">CAD File Detected</h3>
                    <div className="mb-4">
                        <span className="font-mono bg-slate-800/80 px-3 py-1.5 rounded-lg text-amber-300 text-lg font-bold">
                            {fileExt?.toUpperCase()}
                        </span>
                        <p className="text-indigo-300 font-semibold mt-2 text-lg">{formatName}</p>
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
            </Html>
        )
    }

    // 5. Default Fallback
    return (
        <mesh onPointerDown={onPointerDown}>
            <boxGeometry args={[1, 1, 1]} />
            <meshStandardMaterial color="red" wireframe />
        </mesh>
    )
}

function Model({ url, name, onPointerDown, onPointerMove }: { 
    url: string
    name?: string
    onPointerDown?: (e: ThreeEvent<MouseEvent>) => void
    onPointerMove?: (e: ThreeEvent<PointerEvent>) => void
}) {
    // Priority: Extension from Name (for Blobs) -> Extension from URL -> Default
    const extFromName = name?.split('.').pop()?.toLowerCase()
    
    // Extract extension from URL, handling query parameters
    const urlWithoutQuery = url.split('?')[0].split('#')[0]
    const extFromUrl = urlWithoutQuery.split('.').pop()?.toLowerCase()

    // Valid extensions (case-insensitive)
    const validExts = ['glb', 'gltf', 'stl', 'obj', 'step', 'stp', 'sldprt', 'sldasm', 
                       'GLB', 'GLTF', 'STL', 'OBJ', 'STEP', 'STP', 'SLDPRT', 'SLDASM']
    
    // If extFromName is valid, use it; otherwise try extFromUrl
    let fileExt = 'glb' // default
    if (extFromName && validExts.includes(extFromName)) {
        fileExt = extFromName
    } else if (extFromUrl && validExts.includes(extFromUrl)) {
        fileExt = extFromUrl
    }
    // Default Fallback - Pass URL to error boundary for better error messages
    return (
        <ModelErrorBoundary url={url}>
            <InnerModel url={url} fileExt={fileExt} onPointerDown={onPointerDown} onPointerMove={onPointerMove} />
        </ModelErrorBoundary>
    )
}

const ViewerScene = forwardRef<CadViewerRef, CadViewerProps>(({ modelUrl, modelName, annotations, activeTool, onAnnotate, onAnnotationSelect, onSnapPreviewChange }, ref) => {
    const { camera, gl, scene, raycaster } = useThree()
    const controlsRef = useRef<any>(null)
    const [measurements, setMeasurements] = useState<Measurement[]>([])
    const [tempPoint, setTempPoint] = useState<[number, number, number] | null>(null)
    const [firstPointMarked, setFirstPointMarked] = useState<[number, number, number] | null>(null)
    const [snapPreview, setSnapPreview] = useState<{ point: [number, number, number]; type: 'vertex' | 'edge'; distance: number; mouseX?: number; mouseY?: number } | null>(null)
    
    // Undo/Redo history
    const [measurementHistory, setMeasurementHistory] = useState<Measurement[][]>([[]])
    const [historyIndex, setHistoryIndex] = useState(0)

    // WebGL Context Loss Detection and Recovery
    useEffect(() => {
        const canvas = gl.domElement
        
        const handleContextLost = (event: Event) => {
            event.preventDefault()
            logger.error('WebGL context lost in ViewerScene', {})
        }

        const handleContextRestored = () => {
            logger.info('WebGL context restored in ViewerScene', {})
            // Force scene update
            gl.forceContextRestore()
        }

        canvas.addEventListener('webglcontextlost', handleContextLost)
        canvas.addEventListener('webglcontextrestored', handleContextRestored)

        // Cleanup
        return () => {
            canvas.removeEventListener('webglcontextlost', handleContextLost)
            canvas.removeEventListener('webglcontextrestored', handleContextRestored)
        }
    }, [gl])

    // Cleanup on unmount - dispose resources
    useEffect(() => {
        return () => {
            // Cleanup geometries and materials to prevent memory leaks
            scene.traverse((object) => {
                if (object instanceof THREE.Mesh) {
                    if (object.geometry) {
                        object.geometry.dispose()
                    }
                    if (object.material) {
                        if (Array.isArray(object.material)) {
                            object.material.forEach(mat => mat.dispose())
                        } else {
                            object.material.dispose()
                        }
                    }
                }
            })
            
            // Clear scene
            while (scene.children.length > 0) {
                scene.remove(scene.children[0])
            }
            
            logger.debug('ViewerScene cleaned up', {})
        }
    }, [scene])
    
    // Handle reset view - fit model to viewport
    useEffect(() => {
        if (activeTool === 'reset' && controlsRef.current && scene) {
            // Calculate bounding box of all meshes in scene
            const box = new THREE.Box3()
            let hasGeometry = false
            
            scene.traverse((object) => {
                if (object instanceof THREE.Mesh && object.geometry) {
                    const objectBox = new THREE.Box3().setFromObject(object)
                    if (objectBox.min.length() > 0 || objectBox.max.length() > 0) {
                        box.expandByObject(object)
                        hasGeometry = true
                    }
                }
            })
            
            if (hasGeometry && !box.isEmpty()) {
                const size = box.getSize(new THREE.Vector3())
                const center = box.getCenter(new THREE.Vector3())
                const maxDimension = Math.max(size.x, size.y, size.z)
                
                // Position camera to view entire model
                const distance = maxDimension * 2.5
                camera.position.set(
                    center.x + distance,
                    center.y + distance,
                    center.z + distance
                )
                
                if (controlsRef.current.target) {
                    controlsRef.current.target.copy(center)
                }
                controlsRef.current.update()
                
                logger.info('Camera reset to fit model', { 
                    center: center.toArray(),
                    size: size.toArray(),
                    distance: distance.toFixed(2)
                })
            } else {
                // Fallback to default position
                camera.position.set(4, 4, 4)
                if (controlsRef.current.target) {
                    controlsRef.current.target.set(0, 0, 0)
                }
                controlsRef.current.update()
            }
        }
    }, [activeTool, camera, scene])

    // Cursor management based on tool
    useEffect(() => {
        const canvas = gl.domElement
        if (activeTool === 'measure') canvas.style.cursor = 'crosshair'
        else if (activeTool === 'comment' || activeTool === 'cloud') canvas.style.cursor = 'copy'
        else if (activeTool === 'reset') canvas.style.cursor = 'pointer'
        else canvas.style.cursor = 'default'
    }, [activeTool, gl.domElement])

    // Enhanced function to find nearest vertex or edge point for snapping
    // Uses raycasting and geometry analysis for precise corner/edge detection
    const findSnapPoint = (point: THREE.Vector3, object: THREE.Object3D | null): { point: THREE.Vector3; type: 'vertex' | 'edge' | 'none'; distance: number } => {
        const targetRoot = object ?? scene
        if (!targetRoot) return { point, type: 'none', distance: 0 }

        // Get model bounding box for adaptive threshold
        const boundingBox = new THREE.Box3().setFromObject(targetRoot)
        const modelSize = boundingBox.getSize(new THREE.Vector3())
        const maxDimension = Math.max(modelSize.x, modelSize.y, modelSize.z)
        
        // Adaptive snap threshold: lower bound for tiny parts, capped for huge models
        const snapThreshold = Math.max(0.008, Math.min(0.12, maxDimension * 0.015))
        
        let nearestPoint = point.clone()
        let minDistance = snapThreshold
        let snapType: 'vertex' | 'edge' | 'none' = 'none'

        // Collect all meshes from the target root (scene or intersected object)
        const meshes: THREE.Mesh[] = []
        targetRoot.traverse((child) => {
            if ((child as any).userData?.skipSnap) return
            if (child instanceof THREE.Mesh && child.geometry) {
                meshes.push(child)
            }
        })

        // If no meshes found, return original point
        if (meshes.length === 0) return { point, type: 'none', distance: 0 }

        // Check all meshes for vertices and edges
        for (const mesh of meshes) {
            const geometry = mesh.geometry
            if (!geometry) continue

            mesh.updateMatrixWorld(true)
            const worldMatrix = mesh.matrixWorld

            const positionAttribute = geometry.getAttribute('position') as THREE.BufferAttribute
            if (!positionAttribute) continue

            const vertexCount = positionAttribute.count
            const vertices: THREE.Vector3[] = []

            // Collect all vertices in world space
            for (let i = 0; i < vertexCount; i++) {
                const vertex = new THREE.Vector3().fromBufferAttribute(positionAttribute, i)
                vertex.applyMatrix4(worldMatrix)
                vertices.push(vertex)
            }

            // PRIORITY 1: Check all vertices (corners) - most important for dimensioning
            for (const vertex of vertices) {
                const dist = point.distanceTo(vertex)
                if (dist < minDistance) {
                    minDistance = dist
                    nearestPoint = vertex.clone()
                    snapType = 'vertex'
                }
            }

            // PRIORITY 2: Check edges - only if no vertex is close enough
            const indexAttribute = geometry.getIndex()
            
            if (indexAttribute) {
                // Indexed geometry - use EdgesGeometry approach
                const indices = indexAttribute.array
                const edgeMap = new Map<string, { start: THREE.Vector3; end: THREE.Vector3 }>()
                
                // Build edge map from faces
                for (let i = 0; i < indices.length; i += 3) {
                    const i0 = indices[i]
                    const i1 = indices[i + 1]
                    const i2 = indices[i + 2]
                    
                    // Create edges with sorted indices to avoid duplicates
                    const edges = [
                        [Math.min(i0, i1), Math.max(i0, i1)],
                        [Math.min(i1, i2), Math.max(i1, i2)],
                        [Math.min(i2, i0), Math.max(i2, i0)]
                    ]
                    
                    for (const [startIdx, endIdx] of edges) {
                        const edgeKey = `${startIdx}-${endIdx}`
                        if (!edgeMap.has(edgeKey)) {
                            edgeMap.set(edgeKey, {
                                start: vertices[startIdx],
                                end: vertices[endIdx]
                            })
                        }
                    }
                }
                
                // Check distance to all edges
                for (const { start, end } of edgeMap.values()) {
                    const edgeVec = new THREE.Vector3().subVectors(end, start)
                    const pointVec = new THREE.Vector3().subVectors(point, start)
                    const edgeLengthSq = edgeVec.lengthSq()
                    
                    if (edgeLengthSq < 1e-10) continue // Skip degenerate edges
                    
                    // Project point onto edge
                    const t = Math.max(0, Math.min(1, pointVec.dot(edgeVec) / edgeLengthSq))
                    const closestOnEdge = new THREE.Vector3().addVectors(
                        start,
                        edgeVec.multiplyScalar(t)
                    )
                    
                    const dist = point.distanceTo(closestOnEdge)
                    // Only snap to edge if no vertex is closer (vertex has priority)
                    if (dist < minDistance && snapType !== 'vertex') {
                        minDistance = dist
                        nearestPoint = closestOnEdge.clone()
                        snapType = 'edge'
                    }
                }
            } else {
                // Non-indexed geometry - check sequential edges
                for (let i = 0; i < vertices.length - 1; i++) {
                    const vStart = vertices[i]
                    const vEnd = vertices[i + 1]
                    
                    const edgeVec = new THREE.Vector3().subVectors(vEnd, vStart)
                    const pointVec = new THREE.Vector3().subVectors(point, vStart)
                    const edgeLengthSq = edgeVec.lengthSq()
                    
                    if (edgeLengthSq < 1e-10) continue
                    
                    const t = Math.max(0, Math.min(1, pointVec.dot(edgeVec) / edgeLengthSq))
                    const closestOnEdge = new THREE.Vector3().addVectors(
                        vStart,
                        edgeVec.multiplyScalar(t)
                    )
                    
                    const dist = point.distanceTo(closestOnEdge)
                    if (dist < minDistance && snapType !== 'vertex') {
                        minDistance = dist
                        nearestPoint = closestOnEdge.clone()
                        snapType = 'edge'
                    }
                }
            }
        }

        // Log successful snap for debugging
        if (snapType !== 'none') {
            logger.debug('Snap point found', { 
                type: snapType, 
                distance: minDistance.toFixed(4), 
                threshold: snapThreshold.toFixed(4),
                point: nearestPoint.toArray()
            })
        }

        return { point: nearestPoint, type: snapType, distance: minDistance }
    }

    const handlePointerDown = (e: ThreeEvent<MouseEvent>) => {
        // Prevent interaction if selecting tool
        if (activeTool === 'select') return

        e.stopPropagation()
        const { point, face, object } = e
        const normal = face?.normal || new THREE.Vector3(0, 1, 0)
        const targetObject = (object as THREE.Object3D) || null
        
        // Find snap point (corner or edge)
        const snapResult = findSnapPoint(point, targetObject)
        const snapPoint = snapResult.point
        const pArray = snapPoint.toArray() as [number, number, number]
        
        // Get mouse position in screen coordinates
        const mouseX = (e as any).clientX || (e as any).offsetX || 0
        const mouseY = (e as any).clientY || (e as any).offsetY || 0
        
        const newPreview = snapResult.type !== 'none' ? { 
            point: pArray, 
            type: snapResult.type, 
            distance: snapResult.distance,
            mouseX,
            mouseY
        } : null
        setSnapPreview(newPreview)
        // Notify parent component of mouse position for screen-space popup
        if (onSnapPreviewChange) {
            onSnapPreviewChange(newPreview && newPreview.mouseX !== undefined && newPreview.mouseY !== undefined
                ? { x: newPreview.mouseX, y: newPreview.mouseY, type: newPreview.type }
                : null)
        }

        if (activeTool === 'measure') {
            if (!tempPoint) {
                // Start measurement - mark first point clearly
                setTempPoint(pArray)
                setFirstPointMarked(pArray) // Mark first point for display
                logger.debug('Measurement started', { 
                    point: pArray, 
                    snapped: snapResult.type !== 'none',
                    snapType: snapResult.type,
                    snapDistance: snapResult.distance.toFixed(4)
                })
            } else {
                // End measurement - calculate and save
                const start = new THREE.Vector3(...tempPoint)
                const end = new THREE.Vector3(...pArray)
                const dist = start.distanceTo(end)

                // Only create measurement if distance is meaningful (> 0.001)
                if (dist > 0.001) {
                    const newMeasure: Measurement = {
                        id: 'm-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9),
                        start: tempPoint,
                        end: pArray,
                        distance: dist
                    }
                    
                    // Add to history
                    const newMeasurements = [...measurements, newMeasure]
                    setMeasurements(newMeasurements)
                    
                    // Update history (remove any future history if we're not at the end)
                    const newHistory = measurementHistory.slice(0, historyIndex + 1)
                    newHistory.push(newMeasurements)
                    setMeasurementHistory(newHistory)
                    setHistoryIndex(newHistory.length - 1)
                    
                    logger.info('Measurement created', { 
                        id: newMeasure.id, 
                        distance: dist,
                        formatted: dist >= 1 ? `${dist.toFixed(2)}m` : `${(dist * 1000).toFixed(0)}mm`
                    })
                } else {
                    logger.warn('Measurement too small, ignoring', { dist })
                }
                // Reset temp point for next measurement
                setTempPoint(null)
                setFirstPointMarked(null)
                setSnapPreview(null)
            }
        } else if (activeTool === 'comment' || activeTool === 'cloud') {
            // Annotations - pass tool type correctly
            onAnnotate?.({
                position: pArray,
                normal: normal.toArray() as [number, number, number]
            }, activeTool)
        }
    }

    // Undo function
    const handleUndo = () => {
        if (historyIndex > 0) {
            const newIndex = historyIndex - 1
            setHistoryIndex(newIndex)
            setMeasurements(measurementHistory[newIndex])
            logger.debug('Undo measurement', { newIndex })
        }
    }

    // Redo function
    const handleRedo = () => {
        if (historyIndex < measurementHistory.length - 1) {
            const newIndex = historyIndex + 1
            setHistoryIndex(newIndex)
            setMeasurements(measurementHistory[newIndex])
            logger.debug('Redo measurement', { newIndex })
        }
    }

    // Expose undo/redo functions via ref
    useImperativeHandle(ref, () => ({
        exportCamera: () => {
            const target = controlsRef.current?.target || new THREE.Vector3()
            return {
                position: camera.position.toArray(),
                target: target.toArray(),
                fov: (camera as THREE.PerspectiveCamera).fov
            }
        },
        takeSnapshot: () => {
            gl.render(scene, camera)
            return gl.domElement.toDataURL('image/png')
        },
        undoMeasurement: handleUndo,
        redoMeasurement: handleRedo,
        canUndo: historyIndex > 0,
        canRedo: historyIndex < measurementHistory.length - 1,
    }))

    // Mouse tracking for preview line
    const [mousePosition, setMousePosition] = useState<[number, number, number] | null>(null)
    
    // Track mouse movement for preview line
    useEffect(() => {
        if (activeTool !== 'measure' || !firstPointMarked) {
            setMousePosition(null)
            return
        }

        const handleMouseMove = (e: MouseEvent) => {
            // This will be handled by the pointer move event in the canvas
        }

        window.addEventListener('mousemove', handleMouseMove)
        return () => window.removeEventListener('mousemove', handleMouseMove)
    }, [activeTool, firstPointMarked])

    // Handle pointer move for preview line
    const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
        if (activeTool === 'measure' && firstPointMarked) {
            const { point, object } = e
            const targetObject = (object as THREE.Object3D) || null
            if (targetObject) {
                const snapResult = findSnapPoint(point, targetObject)
                setMousePosition(snapResult.point.toArray() as [number, number, number])
                
                // Get mouse position in screen coordinates
                const mouseX = (e as any).clientX || (e as any).offsetX || 0
                const mouseY = (e as any).clientY || (e as any).offsetY || 0
                
                const newPreview = snapResult.type !== 'none'
                    ? { 
                        point: snapResult.point.toArray() as [number, number, number], 
                        type: snapResult.type, 
                        distance: snapResult.distance,
                        mouseX,
                        mouseY
                    }
                    : null
                setSnapPreview(newPreview)
                // Notify parent component of mouse position for screen-space popup
                if (onSnapPreviewChange) {
                    onSnapPreviewChange(newPreview && newPreview.mouseX !== undefined && newPreview.mouseY !== undefined
                        ? { x: newPreview.mouseX, y: newPreview.mouseY, type: newPreview.type }
                        : null)
                }
            }
        } else if (activeTool === 'measure') {
            // Track mouse even when first point not marked, for snap preview
            const { point, object } = e
            const targetObject = (object as THREE.Object3D) || null
            if (targetObject) {
                const snapResult = findSnapPoint(point, targetObject)
                
                // Get mouse position in screen coordinates
                const mouseX = (e as any).clientX || (e as any).offsetX || 0
                const mouseY = (e as any).clientY || (e as any).offsetY || 0
                
                const newPreview = snapResult.type !== 'none'
                    ? { 
                        point: snapResult.point.toArray() as [number, number, number], 
                        type: snapResult.type, 
                        distance: snapResult.distance,
                        mouseX,
                        mouseY
                    }
                    : null
                setSnapPreview(newPreview)
                // Notify parent component of mouse position for screen-space popup
                if (onSnapPreviewChange) {
                    onSnapPreviewChange(newPreview && newPreview.mouseX !== undefined && newPreview.mouseY !== undefined
                        ? { x: newPreview.mouseX, y: newPreview.mouseY, type: newPreview.type }
                        : null)
                }
            }
        }
    }

    // Clear temp point when switching away from measure tool
    useEffect(() => {
        if (activeTool !== 'measure') {
            setTempPoint(null)
            setFirstPointMarked(null)
            setMousePosition(null)
            setSnapPreview(null)
            if (onSnapPreviewChange) {
                onSnapPreviewChange(null)
            }
        }
    }, [activeTool, onSnapPreviewChange])

    return (
        <>
            <ambientLight intensity={1.5} />
            <directionalLight position={[10, 10, 5]} intensity={2} castShadow />
            <hemisphereLight intensity={1} groundColor="black" />

            <Suspense fallback={<Html center><div className="text-white">Loading Model...</div></Html>}>
                <Model 
                    url={modelUrl} 
                    name={modelName} 
                    onPointerDown={handlePointerDown}
                    onPointerMove={activeTool === 'measure' ? handlePointerMove : undefined}
                />
            </Suspense>

            {/* Annotations */}
            {annotations.map((ann) => (
                <Html key={ann.id} position={ann.position}>
                    <div
                        className={`
                            px-2 py-1 rounded select-none cursor-pointer hover:scale-110 transition mt-[-5px] transform -translate-x-1/2 -translate-y-full border backdrop-blur-sm
                            ${ann.type === 'cloud'
                                ? 'bg-red-500/20 border-red-500 text-red-100 rounded-[50%]'
                                : 'bg-slate-900/80 border-slate-700 text-white rounded'}
                        `}
                        onClick={(e) => {
                            e.preventDefault()
                            onAnnotationSelect?.(ann)
                        }}
                        onPointerDown={(e) => e.stopPropagation()}
                    >
                        {ann.type === 'cloud' ? '☁️' : ''} {ann.text}
                    </div>
                    {ann.type !== 'cloud' && (
                        <div className="w-2 h-2 bg-indigo-500 rounded-full border border-white transform -translate-x-1/2 -translate-y-1/2" />
                    )}
                </Html>
            ))}

            {/* Live snap preview marker */}
            {snapPreview && (
                <group position={snapPreview.point} userData={{ skipSnap: true }}>
                    <mesh userData={{ skipSnap: true }}>
                        <sphereGeometry args={[0.012, 16, 16]} />
                        <meshBasicMaterial color={snapPreview.type === 'vertex' ? '#22c55e' : '#38bdf8'} />
                    </mesh>
                    <mesh userData={{ skipSnap: true }}>
                        <ringGeometry args={[0.018, 0.022, 32]} />
                        <meshBasicMaterial color={snapPreview.type === 'vertex' ? '#22c55e' : '#38bdf8'} transparent opacity={0.6} />
                    </mesh>
                </group>
            )}

            {/* Temporary Measurement Point - Clear and visible */}
            {tempPoint && (
                <group userData={{ skipSnap: true }}>
                    {/* Outer glow ring */}
                    <mesh position={tempPoint} userData={{ skipSnap: true }}>
                        <ringGeometry args={[0.02, 0.025, 32]} />
                        <meshBasicMaterial color="#FFD700" transparent opacity={0.6} />
                    </mesh>
                    {/* Center point - larger and brighter */}
                    <mesh position={tempPoint} userData={{ skipSnap: true }}>
                        <sphereGeometry args={[0.015, 16, 16]} />
                        <meshStandardMaterial 
                            color="#FFD700" 
                            emissive="#FFD700" 
                            emissiveIntensity={1.0}
                            metalness={0.2}
                            roughness={0.3}
                        />
                    </mesh>
                    {/* Pulsing effect */}
                    <mesh position={tempPoint} userData={{ skipSnap: true }}>
                        <sphereGeometry args={[0.02, 16, 16]} />
                        <meshBasicMaterial 
                            color="#FFD700" 
                            transparent 
                            opacity={0.3}
                        />
                    </mesh>
                </group>
            )}

            {/* Finished Measurements - Neat and professional */}
            {measurements.map((m, index) => {
                const midPoint: [number, number, number] = [
                    (m.start[0] + m.end[0]) / 2,
                    (m.start[1] + m.end[1]) / 2,
                    (m.start[2] + m.end[2]) / 2
                ]
                
                // Calculate distance with proper unit formatting
                const distance = m.distance
                let formattedDistance: string
                if (distance >= 1) {
                    formattedDistance = `${distance.toFixed(2)}m`
                } else if (distance >= 0.001) {
                    formattedDistance = `${(distance * 1000).toFixed(1)}mm`
                } else {
                    formattedDistance = `${(distance * 1000000).toFixed(0)}μm`
                }
                
                // Calculate direction vector for label offset (to avoid overlap)
                const dir = new THREE.Vector3(...m.end).sub(new THREE.Vector3(...m.start)).normalize()
                const offset = dir.multiplyScalar(0.05) // Offset label slightly perpendicular to line
                const labelPos: [number, number, number] = [
                    midPoint[0] + offset.x,
                    midPoint[1] + offset.y,
                    midPoint[2] + offset.z
                ]
                
                // Calculate perpendicular vector for extension lines
                const perp = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize()
                if (perp.length() < 0.1) {
                    // If parallel to Y axis, use X axis instead
                    perp.crossVectors(dir, new THREE.Vector3(1, 0, 0)).normalize()
                }
                const extLength = 0.03 // Extension line length
                
                return (
                    <group key={m.id} userData={{ skipSnap: true }}>
                        {/* Main measurement line - THICK and BRIGHT */}
                        <Line 
                            points={[m.start, m.end]} 
                            color="#FFD700" 
                            lineWidth={4}
                            dashed={false}
                        />
                        
                        {/* Extension lines (perpendicular lines at endpoints) - MORE VISIBLE */}
                        <group>
                            {/* Start extension line */}
                            <Line 
                                points={[
                                    [
                                        m.start[0] - perp.x * extLength, 
                                        m.start[1] - perp.y * extLength, 
                                        m.start[2] - perp.z * extLength
                                    ],
                                    [
                                        m.start[0] + perp.x * extLength, 
                                        m.start[1] + perp.y * extLength, 
                                        m.start[2] + perp.z * extLength
                                    ]
                                ]}
                                color="#FFD700"
                                lineWidth={3}
                            />
                            {/* End extension line */}
                            <Line 
                                points={[
                                    [
                                        m.end[0] - perp.x * extLength, 
                                        m.end[1] - perp.y * extLength, 
                                        m.end[2] - perp.z * extLength
                                    ],
                                    [
                                        m.end[0] + perp.x * extLength, 
                                        m.end[1] + perp.y * extLength, 
                                        m.end[2] + perp.z * extLength
                                    ]
                                ]}
                                color="#FFD700"
                                lineWidth={3}
                            />
                        </group>
                        
                        {/* Dimension label - LARGER and MORE VISIBLE */}
                        <Html position={labelPos} center>
                            <div 
                                className="bg-yellow-400 text-black text-sm font-extrabold px-3 py-1.5 rounded-lg border-3 border-yellow-600 shadow-2xl backdrop-blur-md whitespace-nowrap pointer-events-none"
                                style={{
                                    textShadow: '0 2px 4px rgba(0,0,0,0.5)',
                                    minWidth: '60px',
                                    textAlign: 'center',
                                    fontSize: '13px',
                                    fontWeight: '900',
                                    borderWidth: '3px',
                                    boxShadow: '0 4px 8px rgba(0,0,0,0.4), 0 0 12px rgba(255,215,0,0.6)'
                                }}
                            >
                                {formattedDistance}
                            </div>
                        </Html>
                        
                        {/* Start point marker - LARGER and BRIGHTER */}
                        <group position={m.start}>
                            {/* Outer ring */}
                            <mesh userData={{ skipSnap: true }}>
                                <ringGeometry args={[0.015, 0.02, 32]} />
                                <meshBasicMaterial color="#FFD700" transparent opacity={0.7} />
                            </mesh>
                            {/* Center sphere */}
                            <mesh userData={{ skipSnap: true }}>
                                <sphereGeometry args={[0.015, 16, 16]} />
                                <meshStandardMaterial 
                                    color="#FFD700" 
                                    emissive="#FFD700" 
                                    emissiveIntensity={1.2}
                                    metalness={0.2}
                                    roughness={0.3}
                                />
                            </mesh>
                        </group>
                        
                        {/* End point marker - LARGER and BRIGHTER */}
                        <group position={m.end}>
                            {/* Outer ring */}
                            <mesh userData={{ skipSnap: true }}>
                                <ringGeometry args={[0.015, 0.02, 32]} />
                                <meshBasicMaterial color="#FFD700" transparent opacity={0.7} />
                            </mesh>
                            {/* Center sphere */}
                            <mesh userData={{ skipSnap: true }}>
                                <sphereGeometry args={[0.015, 16, 16]} />
                                <meshStandardMaterial 
                                    color="#FFD700" 
                                    emissive="#FFD700" 
                                    emissiveIntensity={1.2}
                                    metalness={0.2}
                                    roughness={0.3}
                                />
                            </mesh>
                        </group>
                    </group>
                )
            })}

            <OrbitControls 
                ref={controlsRef} 
                makeDefault 
                enabled={activeTool === 'select' || activeTool === 'reset'} 
                enablePan={activeTool === 'select'}
                enableZoom={activeTool === 'select'}
                enableRotate={activeTool === 'select'}
            />
            {/* Disable Environment to reduce GPU load and prevent context loss */}
            {/* <Environment preset="city" /> */}
        </>
    )
})
ViewerScene.displayName = 'ViewerScene'

const CadViewerComponent = forwardRef<CadViewerRef, CadViewerProps>((props, ref) => {
    const canvasRef = useRef<HTMLDivElement>(null)
    const [contextLost, setContextLost] = useState(false)
    const [webglAvailable, setWebglAvailable] = useState<boolean | null>(null)
    const [snapPreviewPos, setSnapPreviewPos] = useState<{ x: number; y: number; type: 'vertex' | 'edge' } | null>(null)

    // Check WebGL availability before rendering
    useEffect(() => {
        const checkWebGL = () => {
            try {
                const canvas = document.createElement('canvas')
                const gl =
                    (canvas.getContext('webgl2') as WebGL2RenderingContext | null) ||
                    (canvas.getContext('webgl') as WebGLRenderingContext | null) ||
                    (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null)

                if (!gl || typeof gl.createTexture !== 'function') {
                    logger.error('WebGL not available', {})
                    setWebglAvailable(false)
                    return false
                }

                // Test context stability
                const testTexture = gl.createTexture()
                if (!testTexture) {
                    logger.warn('WebGL context test failed', {})
                    setWebglAvailable(false)
                    return false
                }
                gl.deleteTexture(testTexture)
                
                setWebglAvailable(true)
                logger.info('WebGL available and stable', {})
                return true
            } catch (error) {
                logger.error('WebGL check failed', error)
                setWebglAvailable(false)
                return false
            }
        }

        checkWebGL()
    }, [])

    // WebGL Context Loss Handler - Attach immediately
    useEffect(() => {
        if (webglAvailable === false) return

        const handleContextLost = (event: Event) => {
            event.preventDefault()
            logger.error('WebGL context lost', {})
            setContextLost(true)
        }

        const handleContextRestored = () => {
            logger.info('WebGL context restored', {})
            setContextLost(false)
        }

        // Attach to window first (catches early context loss)
        window.addEventListener('webglcontextlost', handleContextLost)
        window.addEventListener('webglcontextrestored', handleContextRestored)

        // Also attach to canvas when available
        const attachToCanvas = () => {
            const canvas = canvasRef.current?.querySelector('canvas')
            if (canvas) {
                canvas.addEventListener('webglcontextlost', handleContextLost)
                canvas.addEventListener('webglcontextrestored', handleContextRestored)
            }
        }

        // Try immediately and also after a short delay
        attachToCanvas()
        const timeout = setTimeout(attachToCanvas, 100)

        return () => {
            window.removeEventListener('webglcontextlost', handleContextLost)
            window.removeEventListener('webglcontextrestored', handleContextRestored)
            clearTimeout(timeout)
            
            const canvas = canvasRef.current?.querySelector('canvas')
            if (canvas) {
                canvas.removeEventListener('webglcontextlost', handleContextLost)
                canvas.removeEventListener('webglcontextrestored', handleContextRestored)
            }
        }
    }, [webglAvailable])

    // Conservative WebGL configuration to prevent context loss
    const glConfig = {
        preserveDrawingBuffer: false, // Disable to reduce memory pressure
        antialias: false, // Disable to reduce GPU load
        alpha: false, // Opaque background
        powerPreference: 'default' as const, // Use default to avoid forcing high-performance mode
        stencil: false, // Not needed
        depth: true, // Required
        failIfMajorPerformanceCaveat: false, // Allow fallback
        premultipliedAlpha: false,
        desynchronized: false, // Synchronized for stability
        // Additional stability settings
        xrCompatible: false, // Disable XR to reduce overhead
    }

    // Show error if WebGL not available
    if (webglAvailable === false) {
        return (
            <div className="w-full h-full relative bg-slate-900 border border-slate-800 rounded-lg overflow-hidden flex items-center justify-center">
                <div className="bg-red-900/90 text-red-200 p-6 rounded-xl border border-red-700 text-center max-w-md">
                    <div className="text-4xl mb-3">❌</div>
                    <h3 className="font-bold text-lg mb-2">WebGL Not Available</h3>
                    <p className="text-sm mb-4">
                        Your browser or system does not support WebGL, which is required for 3D rendering.
                    </p>
                    <p className="text-xs text-red-300 mb-4">
                        Please try updating your browser or graphics drivers.
                    </p>
                    <button
                        onClick={() => window.location.reload()}
                        className="px-4 py-2 bg-red-700 rounded hover:bg-red-600 transition text-sm font-medium"
                    >
                        Reload Page
                    </button>
                </div>
            </div>
        )
    }

    // Show error if context lost
    if (contextLost) {
        return (
            <div className="w-full h-full relative bg-slate-900 border border-slate-800 rounded-lg overflow-hidden flex items-center justify-center">
                <div className="bg-red-900/90 text-red-200 p-6 rounded-xl border border-red-700 text-center max-w-md">
                    <div className="text-4xl mb-3">⚠️</div>
                    <h3 className="font-bold text-lg mb-2">WebGL Context Lost</h3>
                    <p className="text-sm mb-4">
                        The graphics context was lost. This can happen due to GPU driver issues or system resource constraints.
                    </p>
                    <button
                        onClick={() => window.location.reload()}
                        className="px-4 py-2 bg-red-700 rounded hover:bg-red-600 transition text-sm font-medium"
                    >
                        Reload Page
                    </button>
                </div>
            </div>
        )
    }

    // Wait for WebGL check to complete
    if (webglAvailable === null) {
        return (
            <div className="w-full h-full relative bg-slate-900 border border-slate-800 rounded-lg overflow-hidden flex items-center justify-center">
                <div className="text-white">Initializing WebGL...</div>
            </div>
        )
    }

    return (
        <div ref={canvasRef} className="w-full h-full relative bg-slate-900 border border-slate-800 rounded-lg overflow-hidden group">
            <Canvas 
                shadows={false} // Disable shadows to reduce GPU load
                gl={glConfig} 
                camera={{ position: [4, 4, 4], fov: 50 }}
                dpr={1} // Use 1x pixel ratio to reduce memory
                frameloop="always" // Always render to ensure model is visible
                onCreated={({ gl, scene, camera }) => {
                    // Validate context after creation
                    if (!gl.getContext() || gl.getContext().isContextLost()) {
                        logger.error('WebGL context lost during initialization', {})
                        setContextLost(true)
                    } else {
                        logger.info('WebGL context created successfully', {})
                        // Log scene info for debugging
                        logger.debug('Scene initialized', { 
                            childrenCount: scene.children.length,
                            cameraPosition: (camera as THREE.PerspectiveCamera).position.toArray()
                        })
                    }
                }}
            >
                <ViewerScene {...props} ref={ref} onSnapPreviewChange={setSnapPreviewPos} />
            </Canvas>
            {/* Snap preview popup - positioned at cursor top-left */}
            {snapPreviewPos && (
                <div
                    style={{
                        position: 'fixed',
                        left: `${snapPreviewPos.x}px`,
                        top: `${snapPreviewPos.y}px`,
                        transform: 'translate(8px, calc(-100% - 8px))',
                        pointerEvents: 'none',
                        zIndex: 1000
                    }}
                >
                    <div className="text-xs px-2 py-1 rounded bg-slate-900/90 border border-slate-700 text-slate-100 shadow-lg whitespace-nowrap">
                        {snapPreviewPos.type === 'vertex' ? 'Corner snap' : 'Edge snap'}
                    </div>
                </div>
            )}
        </div>
    )
})
CadViewerComponent.displayName = 'CadViewerComponent'

export default CadViewerComponent
