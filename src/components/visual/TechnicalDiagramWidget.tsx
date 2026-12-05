import React, { useEffect, useRef, useState } from 'react';
import mermaid from 'mermaid';
import { AlertTriangle, Database, RefreshCw, ZoomIn, ZoomOut } from 'lucide-react';
import { useTheme } from '../../contexts/ThemeContext';

export interface TechnicalDiagramPayload {
  title: string;
  dtcCode?: string;
  mermaidCode: string;
  descriptionFa?: string;
}

interface TechnicalDiagramWidgetProps {
  payload: TechnicalDiagramPayload;
  skillVersion?: number;
  uploadHash?: string;
}

export function TechnicalDiagramWidget({
  payload,
  skillVersion = 1,
  uploadHash,
}: TechnicalDiagramWidgetProps) {
  const { isDark } = useTheme();
  const containerRef = useRef<HTMLDivElement>(null);
  const [svgHtml, setSvgHtml] = useState<string>('');
  const [renderError, setRenderError] = useState<string | null>(null);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [showRawData, setShowRawData] = useState<boolean>(false);

  useEffect(() => {
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      theme: isDark ? 'dark' : 'neutral',
      fontFamily: 'Vazirmatn, sans-serif',
    });

    let isMounted = true;
    const diagramId = `mermaid-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    async function renderMermaid() {
      try {
        setRenderError(null);
        const { svg } = await mermaid.render(diagramId, payload.mermaidCode);
        if (isMounted) {
          setSvgHtml(svg);
        }
      } catch (err) {
        if (isMounted) {
          setRenderError(
            err instanceof Error ? err.message : 'خطا در کامپایل و رندر دیاگرام Mermaid'
          );
        }
      }
    }

    renderMermaid();

    return () => {
      isMounted = false;
    };
  }, [payload.mermaidCode, isDark]);

  return (
    <div className="my-6 overflow-hidden rounded-xl border border-slate-300 dark:border-[#263142] bg-white dark:bg-[#161D27] shadow-xs">
      {/* Header & Provenance */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-[#263142] bg-slate-50/80 dark:bg-[#101620] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded bg-teal-100 dark:bg-teal-950/60 px-2 py-0.5 text-[11px] font-bold text-teal-900 dark:text-teal-200">
            مسیر B · دیاگرام و فلوچارت
          </span>
          <span className="text-xs font-semibold text-slate-800 dark:text-[#E8ECF2]">
            ecu-diagnostic-flow v{skillVersion}
          </span>
          <span className="text-[11px] text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 px-1.5 py-0.5 rounded font-medium">
            تاییدشده (Approved)
          </span>
          {uploadHash && (
            <span className="text-[10px] text-slate-400 dark:text-[#7E8EA6] font-mono" dir="ltr">
              [{uploadHash.slice(0, 8)}]
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowRawData((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-[#2E3B4E] bg-white dark:bg-[#1C2532] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-[#CBD5E1] hover:bg-slate-50 dark:hover:bg-[#232F40] transition-colors cursor-pointer"
          >
            <Database className="h-3.5 w-3.5" />
            <span>{showRawData ? 'بستن منبع' : 'داده خام و منبع'}</span>
          </button>
        </div>
      </div>

      {/* Title & Zoom Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-[#263142] bg-white dark:bg-[#161D27] px-4 py-3">
        <div>
          <h4 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">{payload.title}</h4>
          {payload.dtcCode && (
            <span className="mt-0.5 inline-block font-mono text-xs font-bold text-rose-700 dark:text-rose-400" dir="ltr">
              DTC: {payload.dtcCode}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 bg-slate-100 dark:bg-[#0F141C] p-1 rounded-lg">
          <button
            type="button"
            onClick={() => setZoomLevel((z) => Math.max(0.6, z - 0.15))}
            className="p-1 rounded text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC] hover:bg-white dark:hover:bg-[#1E293B] transition-colors cursor-pointer"
            title="کوچک‌نمایی"
            aria-label="کوچک‌نمایی دیاگرام"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span className="px-2 text-xs font-mono font-medium text-slate-700 dark:text-[#E8ECF2] tabular-nums" dir="ltr">
            {Math.round(zoomLevel * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoomLevel((z) => Math.min(2.0, z + 0.15))}
            className="p-1 rounded text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC] hover:bg-white dark:hover:bg-[#1E293B] transition-colors cursor-pointer"
            title="بزرگ‌نمایی"
            aria-label="بزرگ‌نمایی دیاگرام"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoomLevel(1)}
            className="p-1 rounded text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC] hover:bg-white dark:hover:bg-[#1E293B] transition-colors ml-1 cursor-pointer"
            title="بازنشانی زوم"
            aria-label="بازنشانی بزرگ‌نمایی"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Render Canvas */}
      <div className="p-4 bg-slate-50/40 dark:bg-[#0D1117]/60 min-h-[220px] flex items-center justify-center overflow-auto" dir="ltr">
        {renderError ? (
          <div className="rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 p-4 text-right max-w-lg" dir="rtl">
            <div className="flex items-center gap-2 text-xs font-bold text-rose-800 dark:text-rose-200 mb-1">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
              <span>خطا در رسم دیاگرام عیب‌یابی</span>
            </div>
            <p className="text-xs text-rose-700 dark:text-rose-300 leading-relaxed">{renderError}</p>
          </div>
        ) : svgHtml ? (
          <div
            ref={containerRef}
            style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'top center' }}
            className="transition-transform duration-150 inline-block"
            dangerouslySetInnerHTML={{ __html: svgHtml }}
          />
        ) : (
          <div className="text-xs text-slate-400 dark:text-[#7E8EA6] font-medium">در حال ترسیم دیاگرام...</div>
        )}
      </div>

      {/* Source Code Toggle */}
      {showRawData && (
        <div className="border-t border-slate-200 dark:border-[#263142] bg-slate-50 dark:bg-[#101620] p-4">
          <div className="mb-2 text-xs font-semibold text-slate-700 dark:text-[#CBD5E1]">کد مرجع دکلراتیو Mermaid:</div>
          <pre className="rounded border border-slate-200 dark:border-[#263142] bg-white dark:bg-[#0D1117] p-3 font-mono text-xs text-slate-800 dark:text-[#E8ECF2] overflow-x-auto" dir="ltr">
            {payload.mermaidCode}
          </pre>
        </div>
      )}
    </div>
  );
}
