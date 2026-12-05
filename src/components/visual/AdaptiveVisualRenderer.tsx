import React from 'react';
import { AlertTriangle, Clock, Sparkles } from 'lucide-react';
import type { SkillRendererType, SkillStatus } from '../../types/skill';
import { DeclarativeEChartsWidget } from './DeclarativeEChartsWidget';
import { DynoChartWidget, type DynoChartPayload } from './DynoChartWidget';
import { EngineeringSpecTableWidget, type EngineeringSpecTablePayload } from './EngineeringSpecTableWidget';
import { SanitizedSvgWidget } from './SanitizedSvgWidget';
import { TechnicalDiagramWidget, type TechnicalDiagramPayload } from './TechnicalDiagramWidget';
import { WinOlsMapWidget, type WinOlsMapPayload } from './WinOlsMapWidget';

export interface VisualRenderPayload {
  rendererType: SkillRendererType;
  skillId: string;
  skillVersion: number;
  status: SkillStatus;
  uploadHash?: string;
  data: Record<string, unknown>;
  validationError?: string;
}

interface AdaptiveVisualRendererProps {
  payload: VisualRenderPayload;
}

export function AdaptiveVisualRenderer({ payload }: AdaptiveVisualRendererProps) {
  const isStaging = payload.status === 'staging';
  const isDisabled = payload.status === 'disabled';

  if (isDisabled) {
    return (
      <div className="my-4 rounded-lg border border-slate-300 dark:border-[#263142] bg-slate-100 dark:bg-[#161D27] p-4 text-center text-xs text-slate-500 dark:text-[#94A3B8]">
        این مهارت بصری ({payload.skillId} v{payload.skillVersion}) توسط مدیر غیرفعال شده است.
      </div>
    );
  }

  // Fallback to Spec Table if validation failed
  if (payload.validationError) {
    const fallbackPayload: EngineeringSpecTablePayload = {
      titleFa: `بازیابی اضطراری: ${payload.skillId} (خطای اعتبارسنجی)`,
      rows: [
        {
          parameterFa: 'علت فعال‌سازی Fallback',
          tunedValue: payload.validationError,
          safetyNoteFa: 'رندر دکلراتیو برای جلوگیری از کرش رابط کاربری متوقف شد.',
        },
        ...Object.entries(payload.data)
          .filter(([k]) => typeof payload.data[k] === 'string' || typeof payload.data[k] === 'number')
          .slice(0, 8)
          .map(([k, v]) => ({
            parameterFa: k,
            tunedValue: String(v),
          })),
      ],
    };

    return (
      <div className="space-y-2">
        <div className="rounded-lg border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            خطای اعتبارسنجی داده‌های مهندسی؛ نمایش خودکار در قالب جدول ساختاریافته پارامترها (Fallback).
          </span>
        </div>
        <EngineeringSpecTableWidget
          payload={fallbackPayload}
          skillVersion={payload.skillVersion}
          uploadHash={payload.uploadHash}
        />
      </div>
    );
  }

  let content: React.ReactNode = null;

  switch (payload.rendererType) {
    case 'native-dyno':
      content = (
        <DynoChartWidget
          payload={payload.data as unknown as DynoChartPayload}
          skillVersion={payload.skillVersion}
          uploadHash={payload.uploadHash}
        />
      );
      break;

    case 'native-winols':
      content = (
        <WinOlsMapWidget
          payload={payload.data as unknown as WinOlsMapPayload}
          skillVersion={payload.skillVersion}
          uploadHash={payload.uploadHash}
        />
      );
      break;

    case 'native-mermaid':
      content = (
        <TechnicalDiagramWidget
          payload={payload.data as unknown as TechnicalDiagramPayload}
          skillVersion={payload.skillVersion}
          uploadHash={payload.uploadHash}
        />
      );
      break;

    case 'declarative-echarts':
      content = (
        <DeclarativeEChartsWidget
          options={(payload.data.options as Record<string, unknown>) || payload.data}
          titleFa={String(payload.data.titleFa || 'نمودار مهندسی دکلراتیو')}
          skillName={payload.skillId}
          skillVersion={payload.skillVersion}
          uploadHash={payload.uploadHash}
        />
      );
      break;

    case 'native-spec-table':
      content = (
        <EngineeringSpecTableWidget
          payload={payload.data as unknown as EngineeringSpecTablePayload}
          skillVersion={payload.skillVersion}
          uploadHash={payload.uploadHash}
        />
      );
      break;

    case 'sanitized-svg':
      content = (
        <SanitizedSvgWidget
          svgMarkup={String(payload.data.svgMarkup || payload.data.svg || '')}
          titleFa={String(payload.data.titleFa || 'وکتور ایزوله')}
          skillName={payload.skillId}
          skillVersion={payload.skillVersion}
          uploadHash={payload.uploadHash}
        />
      );
      break;

    default:
      content = (
        <div className="my-4 rounded-lg border border-slate-200 dark:border-[#263142] bg-slate-50 dark:bg-[#161D27] p-4 text-xs text-slate-600 dark:text-[#94A3B8]">
          رندر مناسب برای مهارت {payload.skillId} تعریف نشده است.
        </div>
      );
  }

  return (
    <div className="relative">
      {isStaging && (
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 dark:border-amber-800/60 bg-amber-50/90 dark:bg-amber-950/40 px-3.5 py-2 text-xs font-medium text-amber-900 dark:text-amber-200 shadow-2xs">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>
              مهارت پیشنهادی جدید (Staging) — در انتظار تایید مدیر در پنل حاکمیت مهارت‌ها
            </span>
          </div>
          <span className="font-mono text-[11px] text-amber-700 dark:text-amber-300 bg-amber-100/70 dark:bg-amber-900/50 px-2 py-0.5 rounded" dir="ltr">
            {payload.skillId} v{payload.skillVersion}
          </span>
        </div>
      )}
      {content}
    </div>
  );
}
