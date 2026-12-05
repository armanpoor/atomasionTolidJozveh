import React, { useEffect, useState } from 'react';
import { Maximize2, X, Image as ImageIcon } from 'lucide-react';
import type { EncyclopediaFigureAsset } from '../../lib/masterEncyclopedia/remapAndProgrammersVisuals';

interface TechnicalFigureCardProps {
  figure: EncyclopediaFigureAsset;
  onZoom: (figure: EncyclopediaFigureAsset) => void;
}

export const TechnicalFigureCard: React.FC<TechnicalFigureCardProps> = ({ figure, onZoom }) => {
  const [hasError, setHasError] = useState(false);

  return (
    <figure className="my-5 overflow-hidden rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117]">
      <div className="flex items-center justify-between gap-2 border-b border-[#E6E0D5] dark:border-[#263142] bg-white dark:bg-[#161D27] px-4 py-2">
        <span className="font-mono text-[11px] font-semibold tracking-wider text-[#78716C] dark:text-[#8E9BB0]" dir="ltr">
          {figure.figureCode}
        </span>
        <button
          type="button"
          onClick={() => onZoom(figure)}
          className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#111720] px-2.5 py-1 text-[11px] font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#EFECE4] dark:hover:bg-[#232E3E] cursor-pointer"
        >
          <Maximize2 className="h-3 w-3" />
          <span>بزرگ‌نمایی تصویر</span>
        </button>
      </div>

      {hasError ? (
        <div className="flex h-52 flex-col items-center justify-center gap-2 bg-[#F7F4EE] dark:bg-[#161D27] p-6 text-center text-xs text-[#78716C] dark:text-[#8E9BB0]">
          <ImageIcon className="h-7 w-7 text-[#A8A29E] dark:text-[#64748B]" />
          <span>تصویر فنی در مسیر محلی بارگذاری نشد ({figure.figureCode})</span>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => onZoom(figure)}
          aria-label={`بزرگ‌نمایی ${figure.altFa}`}
          className="group relative block w-full overflow-hidden bg-[#1C1917] focus:outline-none cursor-zoom-in"
        >
          <img
            src={figure.src}
            alt={figure.altFa}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setHasError(true)}
            className="aspect-video w-full object-cover transition-transform duration-300 group-hover:scale-[1.015]"
          />
        </button>
      )}

      <figcaption className="border-t border-[#E6E0D5] dark:border-[#263142] bg-white dark:bg-[#161D27] px-4 py-2.5 text-xs leading-6 text-[#44403C] dark:text-[#CBD5E1]">
        {figure.captionFa}
      </figcaption>
    </figure>
  );
};

interface TechnicalImageLightboxProps {
  figure: EncyclopediaFigureAsset | null;
  onClose: () => void;
}

export const TechnicalImageLightbox: React.FC<TechnicalImageLightboxProps> = ({
  figure,
  onClose,
}) => {
  useEffect(() => {
    if (!figure) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [figure, onClose]);

  if (!figure) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/80 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={figure.altFa}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        dir="rtl"
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#D8D2C5] dark:border-[#263142] bg-white dark:bg-[#161D27] shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#111720] px-5 py-3">
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5]" dir="ltr">
              {figure.figureCode}
            </span>
            <span className="text-xs font-bold text-[#1C1917] dark:text-[#E8ECF2]">{figure.altFa}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن نمایشگر تصویر"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#1A2332] text-[#44403C] dark:text-[#CBD5E1] hover:bg-[#EFECE4] dark:hover:bg-[#232E3E] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-1 items-center justify-center overflow-auto bg-[#1C1917] p-3">
          <img
            src={figure.src}
            alt={figure.altFa}
            referrerPolicy="no-referrer"
            className="max-h-[72vh] w-auto rounded-lg object-contain"
          />
        </div>

        <div className="border-t border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#111720] px-5 py-3 text-xs leading-6 text-[#292524] dark:text-[#CBD5E1]">
          {figure.captionFa}
        </div>
      </div>
    </div>
  );
};
