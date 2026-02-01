'use client';

import React, { useState } from 'react';

interface JsonViewerProps {
    data: any;
    title: string;
    defaultExpanded?: boolean;
}

export default function JsonViewer({ data, title, defaultExpanded = false }: JsonViewerProps) {
    const [isExpanded, setIsExpanded] = useState(defaultExpanded);
    const [copied, setCopied] = useState(false);

    const copyToClipboard = () => {
        navigator.clipboard.writeText(JSON.stringify(data, null, 2));
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const formatJson = (obj: any, indent: number = 0): React.ReactNode => {
        if (obj === null) return <span className="text-gray-500">null</span>;
        if (obj === undefined) return <span className="text-gray-500">undefined</span>;

        const indentStr = '  '.repeat(indent);

        if (typeof obj === 'string') {
            return <span className="text-green-400">"{obj}"</span>;
        }

        if (typeof obj === 'number') {
            return <span className="text-blue-400">{obj}</span>;
        }

        if (typeof obj === 'boolean') {
            return <span className="text-purple-400">{obj.toString()}</span>;
        }

        if (Array.isArray(obj)) {
            if (obj.length === 0) {
                return <span className="text-gray-400">[]</span>;
            }

            return (
                <span>
                    <span className="text-gray-400">[</span>
                    {obj.map((item, index) => (
                        <div key={index} style={{ marginLeft: '1rem' }}>
                            {formatJson(item, indent + 1)}
                            {index < obj.length - 1 && <span className="text-gray-400">,</span>}
                        </div>
                    ))}
                    <div>{indentStr}<span className="text-gray-400">]</span></div>
                </span>
            );
        }

        if (typeof obj === 'object') {
            const keys = Object.keys(obj);
            if (keys.length === 0) {
                return <span className="text-gray-400">{'{}'}</span>;
            }

            return (
                <span>
                    <span className="text-gray-400">{'{'}</span>
                    {keys.map((key, index) => (
                        <div key={key} style={{ marginLeft: '1rem' }}>
                            <span className="text-cyan-400">"{key}"</span>
                            <span className="text-gray-400">: </span>
                            {formatJson(obj[key], indent + 1)}
                            {index < keys.length - 1 && <span className="text-gray-400">,</span>}
                        </div>
                    ))}
                    <div>{indentStr}<span className="text-gray-400">{'}'}</span></div>
                </span>
            );
        }

        return <span>{String(obj)}</span>;
    };

    return (
        <div className="glass-panel rounded-xl overflow-hidden">
            {/* Header */}
            <div className="flex justify-between items-center p-4 bg-white/5 border-b border-white/10">
                <div className="flex items-center space-x-3">
                    <button
                        onClick={() => setIsExpanded(!isExpanded)}
                        className="text-primary hover:text-purple-400 transition-colors"
                    >
                        <span className="text-xl">{isExpanded ? '▼' : '▶'}</span>
                    </button>
                    <h3 className="text-lg font-bold text-white">{title}</h3>
                    <span className="text-xs px-2 py-1 bg-primary/20 text-primary rounded">
                        JSON
                    </span>
                </div>
                <button
                    onClick={copyToClipboard}
                    className="px-3 py-1 bg-white/10 hover:bg-white/20 text-white text-sm rounded transition-colors"
                >
                    {copied ? '✓ Copied!' : '📋 Copy'}
                </button>
            </div>

            {/* Content */}
            {isExpanded && (
                <div className="p-4 bg-black/30 overflow-x-auto">
                    <pre className="text-sm font-mono text-white whitespace-pre">
                        {formatJson(data)}
                    </pre>
                </div>
            )}
        </div>
    );
}
