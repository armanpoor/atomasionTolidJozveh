import React, { useMemo, useState } from 'react';
import { Database, ShieldCheck } from 'lucide-react';

interface SanitizedSvgWidgetProps {
  svgMarkup: string;
  titleFa?: string;
  skillName?: string;
  skillVersion?: number;
  uploadHash?: string;
  heightPx?: number;
}

/**
 * Hard sanitizes raw SVG markup to completely neutralize any injection payload
 */
export function sanitizeSvgContent(rawSvg: string): string {
  if (!rawSvg) return '';

  return rawSvg
    // Strip XML declarations & DOCTYPE
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    // Strip all script tags and contents
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    // Strip foreignObject (which can embed HTML)
    .replace(/<foreignObject\b[^<]*(?:(?!<\/foreignObject>)<[^<]*)*<\/foreignObject>/gi, '')
    // Strip on* event handlers (e.g. onload, onerror, onclick)
    .replace(/\s+on\w+\s*=\s*(["'][^"']*["']|[^\s>]+)/gi, '')
    // Strip javascript: URLs
    .replace(/href\s*=\s*["']\s*javascript:[^"']*["']/gi, 'href=""')
    .replace(/xlink:href\s*=\s*["']\s*javascript:[^"']*["']/gi, 'xlink:href=""')
    .trim();
}

export function SanitizedSvgWidget({
  svgMarkup,
  titleFa = 'طرح‌واره برداری ایزوله',
  skillName = 'sanitized-svg',
  skillVersion = 1,
  uploadHash,
  heightPx = 360,
}: SanitizedSvgWidgetProps) {
  const [showRawData, setShowRawData] = useState(false);

  const cleanSvg = useMemo(() => sanitizeSvgContent(svgMarkup), [svgMarkup]);

  // Construct hermetic iframe HTML with default-src 'none' CSP
  const srcDocHtml = useMemo(() => {
    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:;">
  <style>
    body {
      margin: 0;
      padding: 16px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #FFFFFF;
      font-family: sans-serif;
    }
    svg {
      max-width: 100%;
      height: auto;
      max-height: ${heightPx - 32}px;
    }
  </style>
</head>
<body>
  ${cleanSvg}
</body>
</html>`;
  }, [cleanSvg, heightPx]);

  return (
    <div className="my-6 overflow-hidden rounded-xl border border-slate-300 dark:border-[#263142] bg-white dark:bg-[#161D27] shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-[#263142] bg-slate-50/80 dark:bg-[#101620] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded bg-emerald-100 dark:bg-emerald-950/60 px-2 py-0.5 text-[11px] font-bold text-emerald-900 dark:text-emerald-200 inline-flex items-center gap-1">
            <ShieldCheck className="h-3 w-3" />
            <span>مسیر C · وکتور ایزوله (Sandbox)</span>
          </span>
          <span className="text-xs font-semibold text-slate-800 dark:text-[#E8ECF2]">
            {skillName} v{skillVersion}
          </span>
          {uploadHash && (
            <span className="text-[10px] text-slate-400 dark:text-[#7E8EA6] font-mono" dir="ltr">
              [{uploadHash.slice(0, 8)}]
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowRawData((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-[#2E3B4E] bg-white dark:bg-[#1C2532] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-[#CBD5E1] hover:bg-slate-50 dark:hover:bg-[#232F40] transition-colors cursor-pointer"
        >
          <Database className="h-3.5 w-3.5" />
          <span>{showRawData ? 'بستن منبع' : 'داده خام و منبع'}</span>
        </button>
      </div>

      <div className="px-4 py-2.5 text-sm font-bold text-slate-900 dark:text-[#F8FAFC] border-b border-slate-100 dark:border-[#263142]">
        {titleFa}
      </div>

      <div className="p-4 bg-slate-50/40 dark:bg-[#0D1117]/60 flex items-center justify-center">
        <iframe
          sandbox=""
          srcDoc={srcDocHtml}
          title={titleFa}
          style={{ width: '100%', height: `${heightPx}px`, border: 'none' }}
          className="rounded-lg bg-white border border-slate-200 dark:border-[#263142] shadow-2xs"
        />
      </div>

      {showRawData && (
        <div className="border-t border-slate-200 dark:border-[#263142] bg-slate-50 dark:bg-[#101620] p-4">
          <div className="mb-2 text-xs font-semibold text-slate-700 dark:text-[#CBD5E1]">کد برداری SVG پاکسازی‌شده:</div>
          <pre className="rounded border border-slate-200 dark:border-[#263142] bg-white dark:bg-[#0D1117] p-3 font-mono text-xs text-slate-800 dark:text-[#E8ECF2] overflow-x-auto max-h-48" dir="ltr">
            {cleanSvg}
          </pre>
        </div>
      )}
    </div>
  );
}
