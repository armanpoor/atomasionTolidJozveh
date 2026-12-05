import React, { useState } from 'react';
import {
  AlertTriangle,
  Columns2,
  Maximize2,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import type {
  CalibrationComparisonPair,
  EncyclopediaFigureAsset,
} from '../../lib/masterEncyclopedia/remapAndProgrammersVisuals';

interface CalibrationBeforeAfterCardProps {
  pair: CalibrationComparisonPair;
  onZoom: (figure: EncyclopediaFigureAsset) => void;
}

type ViewMode = 'side-by-side' | 'before' | 'after';

export const CalibrationBeforeAfterCard: React.FC<CalibrationBeforeAfterCardProps> = ({
  pair,
  onZoom,
}) => {
  const [mode, setMode] = useState<ViewMode>('side-by-side');
  const [beforeError, setBeforeError] = useState(false);
  const [afterError, setAfterError] = useState(false);

  const openLightbox = (kind: 'before' | 'after') => {
    const isBefore = kind === 'before';
    onZoom({
      id: `${pair.id}-${kind}`,
      src: isBefore ? pair.beforeImagePath : pair.afterImagePath,
      altFa: `${pair.order}) ${pair.mapName} — ${isBefore ? 'قبل از تغییر (ORI)' : 'بعد از تغییر / اختلاف مقداری'}`,
      captionFa: isBefore ? pair.beforeCaptionFa : pair.afterCaptionFa,
      figureCode: `VALEO-J34-M${pair.order}-${kind.toUpperCase()}`,
      aspectRatio: '16:9',
    });
  };

  const renderTile = (kind: 'before' | 'after') => {
    const isBefore = kind === 'before';
    const imgSrc = isBefore ? pair.beforeImagePath : pair.afterImagePath;
    const caption = isBefore ? pair.beforeCaptionFa : pair.afterCaptionFa;
    const failed = isBefore ? beforeError : afterError;
    const badgeLabel = isBefore ? 'قبل از تغییر · ORI' : 'بعد از تغییر · MOD / Diff';

    return (
      <div className="flex flex-col overflow-hidden rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117]">
        <div className="flex items-center justify-between gap-2 border-b border-[#EAE4D9] dark:border-[#263142] bg-white dark:bg-[#161D27] px-3 py-2">
          <span
            className={`text-[11px] font-bold ${
              isBefore ? 'text-[#44403C] dark:text-[#CBD5E1]' : 'text-[#1E3A5F] dark:text-[#7EB3F5]'
            }`}
          >
            {badgeLabel}
          </span>
          <button
            type="button"
            onClick={() => openLightbox(kind)}
            data-testid={`zoom-${pair.id}-${kind}`}
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#111720] px-2 py-0.5 text-[11px] font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#EFEAE0] dark:hover:bg-[#232E3E] cursor-pointer"
          >
            <Maximize2 className="h-3 w-3" />
            <span>بزرگ‌نمایی</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => openLightbox(kind)}
          className="group relative block w-full overflow-hidden bg-[#0F172A]/5 dark:bg-[#0B0F17] text-right focus:outline-none cursor-zoom-in"
          aria-label={`بزرگ‌نمایی ${caption}`}
        >
          {failed ? (
            <div className="flex h-48 flex-col items-center justify-center gap-2 bg-[#F5F2EB] dark:bg-[#161D27] p-4 text-center text-xs text-[#6B645B] dark:text-[#8E9BB0]">
              <AlertTriangle className="h-5 w-5 text-[#9A3412] dark:text-[#FCA5A5]" />
              <span>تصویر جدول در دسترس نیست ({imgSrc})</span>
            </div>
          ) : (
            <img
              src={imgSrc}
              alt={caption}
              referrerPolicy="no-referrer"
              loading="lazy"
              onError={() => (isBefore ? setBeforeError(true) : setAfterError(true))}
              className="h-auto w-full object-contain transition-transform duration-200 group-hover:scale-[1.01]"
            />
          )}
        </button>

        <div className="border-t border-[#EAE4D9] dark:border-[#263142] bg-white dark:bg-[#161D27] px-3 py-2 text-[11.5px] leading-5 text-[#4A453F] dark:text-[#CBD5E1]">
          {caption}
        </div>
      </div>
    );
  };

  return (
    <section
      data-testid={`j34-comparison-card-${pair.order}`}
      className="overflow-hidden rounded-xl border border-[#DFD9CC] dark:border-[#263142] bg-white dark:bg-[#161D27] shadow-2xs"
    >
      {/* Card Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAE4D9] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#111720] px-4 py-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#1E3A5F] dark:bg-[#2B5B9E] font-mono text-xs font-bold tabular-nums text-white">
              {pair.order}
            </span>
            <h5 className="font-mono text-sm font-bold text-[#1A1816] dark:text-[#E8ECF2]" dir="ltr">
              {pair.mapName}
            </h5>
            <span
              className="rounded border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#1A2332] px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-[#1E3A5F] dark:text-[#7EB3F5]"
              dir="ltr"
            >
              {pair.dimensions}
            </span>
          </div>
          <p className="mt-1 text-[11.5px] text-[#6B645B] dark:text-[#8E9BB0]">
            <span className="font-mono" dir="ltr">
              {pair.calibrationRef}
            </span>{' '}
            · {pair.displayModeFa}
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#0D1117] p-1">
          <button
            type="button"
            data-testid={`mode-before-${pair.order}`}
            onClick={() => setMode('before')}
            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
              mode === 'before'
                ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white'
                : 'text-[#44403C] dark:text-[#CBD5E1] hover:bg-[#F5F2EB] dark:hover:bg-[#1A2332]'
            }`}
          >
            <SlidersHorizontal className="h-3 w-3" />
            <span>قبل از تغییر (ORI)</span>
          </button>
          <button
            type="button"
            data-testid={`mode-after-${pair.order}`}
            onClick={() => setMode('after')}
            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
              mode === 'after'
                ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white'
                : 'text-[#44403C] dark:text-[#CBD5E1] hover:bg-[#F5F2EB] dark:hover:bg-[#1A2332]'
            }`}
          >
            <Sparkles className="h-3 w-3" />
            <span>بعد از تغییر / اختلاف (Diff)</span>
          </button>
          <button
            type="button"
            data-testid={`mode-side-${pair.order}`}
            onClick={() => setMode('side-by-side')}
            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
              mode === 'side-by-side'
                ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white'
                : 'text-[#44403C] dark:text-[#CBD5E1] hover:bg-[#F5F2EB] dark:hover:bg-[#1A2332]'
            }`}
          >
            <Columns2 className="h-3 w-3" />
            <span>مقایسه کنار هم</span>
          </button>
        </div>
      </div>

      {/* Warning Callout (if present — hairline warm styling, zero border-l-4/r-4) */}
      {pair.safetyWarningFa && (
        <div className="flex items-start gap-2 border-b border-[#E7D8B6] dark:border-[#5C4412] bg-[#FCF7EA] dark:bg-[#2A200D] px-4 py-2.5 text-xs leading-6 font-medium text-[#78350F] dark:text-[#FCD34D]">
          <AlertTriangle className="mt-1 h-4 w-4 shrink-0 text-[#B45309] dark:text-[#FBBF24]" />
          <span>{pair.safetyWarningFa}</span>
        </div>
      )}

      {/* Body */}
      <div className="p-4">
        <p className="mb-3 text-xs leading-6 text-[#3E3934] dark:text-[#CBD5E1]">{pair.summaryFa}</p>

        {mode === 'side-by-side' ? (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {renderTile('before')}
            {renderTile('after')}
          </div>
        ) : mode === 'before' ? (
          <div>{renderTile('before')}</div>
        ) : (
          <div>{renderTile('after')}</div>
        )}
      </div>
    </section>
  );
};
