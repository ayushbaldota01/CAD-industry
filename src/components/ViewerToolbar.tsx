
'use client'

import React from 'react'

export type ToolType = 'select' | 'comment' | 'measure' | 'cloud' | 'section' | 'hide' | 'reset'

interface ViewerToolbarProps {
    activeTool: ToolType
    onToolChange: (tool: ToolType) => void
}

export default function ViewerToolbar({ activeTool, onToolChange }: ViewerToolbarProps) {
    const tools: { id: ToolType; label: string; icon: string; description: string }[] = [
        { 
            id: 'select', 
            label: 'Select / Orbit', 
            icon: 'M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122',
            description: 'Orbit, pan, and zoom the model'
        },
        { 
            id: 'comment', 
            label: 'Comment / Note', 
            icon: 'M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z',
            description: 'Add a comment or note annotation'
        },
        { 
            id: 'measure', 
            label: 'Dimensioning', 
            icon: 'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4',
            description: 'Measure distance between two points'
        },
        { 
            id: 'cloud', 
            label: 'Rev Cloud', 
            icon: 'M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z',
            description: 'Revision Cloud: Mark areas needing revision (CAD standard)'
        },
        { 
            id: 'section', 
            label: 'Section View', 
            icon: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z',
            description: 'View cross-section (coming soon)'
        },
        { 
            id: 'hide', 
            label: 'Hide/Show', 
            icon: 'M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21',
            description: 'Toggle visibility (coming soon)'
        },
        { 
            id: 'reset', 
            label: 'Reset View', 
            icon: 'M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15',
            description: 'Reset camera to default view'
        }
    ]

    return (
        <div className="flex gap-2 p-2 bg-slate-900 border border-slate-700 rounded-lg shadow-xl shadow-black/50 pointer-events-auto">
            {tools.map((tool) => (
                <button
                    key={tool.id}
                    onClick={() => onToolChange(tool.id)}
                    className={`
                        p-2.5 rounded-md transition-all relative group
                        ${activeTool === tool.id
                            ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/50 scale-105'
                            : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'}
                    `}
                    title={tool.label}
                >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                        <path strokeLinecap="round" strokeLinejoin="round" d={tool.icon} />
                    </svg>

                    {/* Enhanced Tooltip */}
                    <div className="absolute -bottom-12 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-[10px] px-2 py-1 rounded border border-slate-700 opacity-0 group-hover:opacity-100 transition whitespace-nowrap pointer-events-none z-50 shadow-xl">
                        <div className="font-semibold">{tool.label}</div>
                        <div className="text-[9px] text-slate-400 mt-0.5">{tool.description}</div>
                    </div>
                </button>
            ))}
        </div>
    )
}
