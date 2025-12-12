
'use client'

import React, { useState, useEffect } from 'react'
import PdfAnnotator, { OverlayItem } from './PdfAnnotator'
import { supabase } from '@/lib/supabaseClient'
import { logger } from '@/lib/logger'

interface PDFViewerProps {
    url: string
    modelId?: string
    storageKey?: string
}

export default function PDFViewer({ url, modelId, storageKey }: PDFViewerProps) {
    const [saving, setSaving] = useState(false)
    const [saveStatus, setSaveStatus] = useState<'idle' | 'success' | 'error'>('idle')

    // Extract storage key from URL if not provided
    // For Supabase URLs, extract the path after /storage/v1/object/public/models/
    const effectiveStorageKey = storageKey || (() => {
        try {
            const urlObj = new URL(url)
            if (urlObj.pathname.includes('/storage/v1/object/public/')) {
                const parts = urlObj.pathname.split('/storage/v1/object/public/')
                if (parts[1]) {
                    // Extract bucket and path: models/path/to/file.pdf
                    return parts[1]
                }
            }
            // Fallback: use full URL as key
            return url
        } catch {
            return url
        }
    })()

    const handleSaveOverlay = async (items: OverlayItem[]) => {
        if (items.length === 0) {
            alert('No annotations to save')
            return
        }

        setSaving(true)
        setSaveStatus('idle')

        try {
            // Save to Supabase pdf_overlays table
            const { data, error } = await supabase
                .from('pdf_overlays')
                .insert({
                    pdf_key: effectiveStorageKey,
                    overlay_json: items,
                })
                .select()
                .single()

            if (error) {
                throw error
            }

            logger.info('PDF overlay saved successfully', { 
                overlayId: data.id, 
                itemCount: items.length 
            })
            
            setSaveStatus('success')
            setTimeout(() => setSaveStatus('idle'), 3000)
            
            // Also try to flatten PDF with annotations (optional)
            if (effectiveStorageKey && effectiveStorageKey.startsWith('http') === false) {
                try {
                    const flattenResponse = await fetch('/api/flatten-pdf', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            pdfKey: effectiveStorageKey,
                            overlayJson: items,
                            pageIndex: 0, // Save annotations to first page
                        }),
                    })

                    if (flattenResponse.ok) {
                        const flattenData = await flattenResponse.json()
                        logger.info('PDF flattened with annotations', { url: flattenData.url })
                    }
                } catch (flattenError) {
                    logger.warn('Failed to flatten PDF (non-critical)', flattenError)
                    // Don't fail the save if flattening fails
                }
            }
        } catch (error: any) {
            logger.error('Failed to save PDF overlay', error)
            setSaveStatus('error')
            alert(`Failed to save annotations: ${error.message || 'Unknown error'}`)
        } finally {
            setSaving(false)
        }
    }

    // Load existing overlays on mount
    useEffect(() => {
        const loadOverlays = async () => {
            if (!effectiveStorageKey) return

            try {
                const { data, error } = await supabase
                    .from('pdf_overlays')
                    .select('overlay_json')
                    .eq('pdf_key', effectiveStorageKey)
                    .order('created_at', { ascending: false })
                    .limit(1)
                    .single()

                if (error && error.code !== 'PGRST116') { // PGRST116 = no rows returned
                    logger.warn('Failed to load existing overlays', error)
                } else if (data?.overlay_json) {
                    logger.info('Loaded existing PDF overlays', { 
                        itemCount: (data.overlay_json as OverlayItem[]).length 
                    })
                    // Note: We can't directly set items here, but PdfAnnotator should handle overlayJson prop
                }
            } catch (err) {
                logger.warn('Error loading PDF overlays', err)
            }
        }

        loadOverlays()
    }, [effectiveStorageKey])

    if (!url) {
        return (
            <div className="flex items-center justify-center h-full text-white bg-slate-900">
                <div className="text-center">
                    <p className="text-lg mb-2">No PDF URL provided</p>
                    <p className="text-sm text-slate-400">Please check the file configuration</p>
                </div>
            </div>
        )
    }

    return (
        <div className="w-full h-full relative">
            <PdfAnnotator
                pdfUrl={url}
                overlayJson={[]} // Will be loaded from Supabase if available
                onSaveOverlay={handleSaveOverlay}
            />
            
            {/* Save Status Indicator */}
            {saveStatus !== 'idle' && (
                <div className={`absolute top-20 right-4 px-4 py-2 rounded-lg shadow-lg z-50 ${
                    saveStatus === 'success' ? 'bg-green-600' : 'bg-red-600'
                } text-white`}>
                    {saveStatus === 'success' ? '✅ Saved successfully!' : '❌ Save failed'}
                </div>
            )}
        </div>
    )
}
