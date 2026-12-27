'use client';

import { useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronRight, Loader2, ShieldAlert, Wrench } from 'lucide-react';
import type { ToolTraceEvent } from '@twiggy/shared';

export function ToolTraceCard({ traces }: { traces: ToolTraceEvent[] }) {
  const [expanded, setExpanded] = useState(false);

  if (!traces || traces.length === 0) return null;

  const hasBlocked = traces.some((t) => t.status === 'blocked');
  const isRunning = traces.some((t) => t.status === 'running');
  const mcpCount = traces.filter((t) => t.tool !== 'profile').length;

  return (
    <div className="mb-2.5 rounded-xl border border-[#EAE3DC] bg-[#FAF6F2] overflow-hidden text-xs">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center justify-between px-3 py-2 text-left hover:bg-[#F3EDE6] transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2 text-[#5B5B66] font-medium">
          {isRunning ? (
            <Loader2 className="w-3.5 h-3.5 text-[#EA580C] animate-spin" />
          ) : hasBlocked ? (
            <ShieldAlert className="w-3.5 h-3.5 text-[#B45309]" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5 text-[#15803D]" />
          )}
          <span>
            {isRunning
              ? 'Running MCP checks…'
              : `Genie verified ${mcpCount} MCP tool step${mcpCount === 1 ? '' : 's'}`}
          </span>
        </div>
        <span className="flex items-center gap-1 text-[#8A8A96]">
          <Wrench className="w-3 h-3" />
          {expanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
        </span>
      </button>

      <div className="px-3 pb-2.5 pt-0.5 space-y-1.5 border-t border-[#EFE9E2]">
        {traces.map((t) => (
          <div key={t.id} className="flex items-start gap-2 pt-1">
            <div className="mt-0.5 shrink-0">
              {t.status === 'running' ? (
                <Loader2 className="w-3 h-3 text-[#EA580C] animate-spin" />
              ) : t.status === 'blocked' ? (
                <ShieldAlert className="w-3 h-3 text-[#B45309]" />
              ) : (
                <CheckCircle2 className="w-3 h-3 text-[#15803D]" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-[#1A1A1F] truncate">{t.label}</span>
                <span className="text-[10px] font-mono text-[#8A8A96] shrink-0">
                  {t.tool !== 'profile' ? t.tool : 'context'}
                  {typeof t.durationMs === 'number' ? ` · ${t.durationMs}ms` : ''}
                </span>
              </div>
              {t.summary && (
                <p className={`text-[11px] mt-0.5 ${t.status === 'blocked' ? 'text-[#B45309]' : 'text-[#6B6B76]'}`}>
                  {t.summary}
                </p>
              )}
              {expanded && t.input && Object.keys(t.input).length > 0 && (
                <pre className="mt-1 p-1.5 rounded bg-white border border-[#EAE3DC] text-[10px] text-[#5B5B66] overflow-x-auto">
                  {JSON.stringify(t.input, null, 2)}
                </pre>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
