import React, { useEffect, useRef } from 'react';
import { Maximize2, Minimize2, RotateCcw, X } from 'lucide-react';
import {
  DEFAULT_READER_PREFERENCES,
  type ReaderDarkPaper,
  type ReaderFontSize,
  type ReaderLightPaper,
  type ReaderLineHeight,
  type ReaderPreferences,
} from './readingPreferences';

interface ReaderSettingsPopoverProps {
  open: boolean;
  onClose: () => void;
  preferences: ReaderPreferences;
  onChangePreferences: (next: ReaderPreferences) => void;
  focusMode: boolean;
  onToggleFocusMode: () => void;
}

const FONT_SIZE_OPTIONS: Array<{ id: ReaderFontSize; labelFa: string; sample: string }> = [
  { id: 'sm', labelFa: 'کوچک', sample: '۱۴' },
  { id: 'md', labelFa: 'استاندارد', sample: '۱۵.۵' },
  { id: 'lg', labelFa: 'بزرگ', sample: '۱۷' },
  { id: 'xl', labelFa: 'خیلی بزرگ', sample: '۱۹' },
];

const LINE_HEIGHT_OPTIONS: Array<{ id: ReaderLineHeight; labelFa: string }> = [
  { id: 'compact', labelFa: 'فشرده' },
  { id: 'balanced', labelFa: 'متعادل' },
  { id: 'relaxed', labelFa: 'راحت' },
];

const LIGHT_PAPER_OPTIONS: Array<{ id: ReaderLightPaper; labelFa: string; swatchClass: string }> = [
  { id: 'white', labelFa: 'سفید خالص', swatchClass: 'bg-white border-[#D8D2C5]' },
  { id: 'sepia', labelFa: 'کاغذی گرم (Sepia)', swatchClass: 'bg-[#F7F1E3] border-[#D4C3A3]' },
];

const DARK_PAPER_OPTIONS: Array<{ id: ReaderDarkPaper; labelFa: string; swatchClass: string }> = [
  { id: 'navy', labelFa: 'سرمه‌ای شب', swatchClass: 'bg-[#111824] border-[#334155]' },
  { id: 'soft_dark', labelFa: 'تاریک ملایم', swatchClass: 'bg-[#191B1F] border-[#3F4451]' },
];

export const ReaderSettingsPopover: React.FC<ReaderSettingsPopoverProps> = ({
  open,
  onClose,
  preferences,
  onChangePreferences,
  focusMode,
  onToggleFocusMode,
}) => {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    document.body.classList.add('modal-open');
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const handleMouseDown = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        const target = e.target as HTMLElement | null;
        if (target?.closest('[data-testid="reader-settings-btn"]')) return;
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleMouseDown);
    return () => {
      document.body.classList.remove('modal-open');
      window.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleMouseDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-[2px] sm:absolute sm:inset-auto sm:left-0 sm:top-full sm:mt-2 sm:bg-transparent sm:backdrop-blur-none sm:z-40"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="تنظیمات تایپوگرافی و کاغذ مطالعه"
        data-testid="reader-settings-popover"
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:w-[350px] max-h-[85vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-[#DED8CC] dark:border-[#2C3B50] bg-white dark:bg-[#161D27] p-4 shadow-2xl pb-safe"
      >
        {/* Mobile Drag Handle */}
        <div className="flex justify-center pt-0.5 pb-2.5 sm:hidden" aria-hidden="true">
          <span className="h-1 w-10 rounded-full bg-[#D8D2C5] dark:bg-[#334155]" />
        </div>

        <div className="mb-3 flex items-center justify-between border-b border-[#EFEAE0] dark:border-[#222D3D] pb-2.5">
        <div>
          <h3 className="text-xs font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
            تنظیمات مطالعه (Aa)
          </h3>
          <p className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
            ذخیره خودکار برای جلسات بعدی
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onChangePreferences({ ...DEFAULT_READER_PREFERENCES })}
            title="بازنشانی تنظیمات مطالعه"
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-[#6B645B] dark:text-[#8E9BB0] hover:bg-[#F3EFE6] dark:hover:bg-[#232E3E] cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            <span>پیش‌فرض</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن تنظیمات مطالعه"
            className="rounded-lg p-1.5 text-[#6B645B] dark:text-[#8E9BB0] hover:bg-[#F3EFE6] dark:hover:bg-[#232E3E] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="space-y-4">
        {/* Font Size */}
        <div className="space-y-1.5">
          <label className="block text-[11.5px] font-bold text-[#3E3934] dark:text-[#CBD5E1]">
            اندازه متن
          </label>
          <div className="grid grid-cols-4 gap-1 rounded-xl border border-[#E6E0D5] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-1">
            {FONT_SIZE_OPTIONS.map((opt) => {
              const active = preferences.fontSize === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`reader-font-${opt.id}`}
                  onClick={() => onChangePreferences({ ...preferences, fontSize: opt.id })}
                  className={`flex flex-col items-center justify-center rounded-lg py-1.5 px-1 text-[11px] font-bold transition cursor-pointer ${
                    active
                      ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white'
                      : 'text-[#4A453F] dark:text-[#CBD5E1] hover:bg-[#EFEAE0] dark:hover:bg-[#1E2837]'
                  }`}
                >
                  <span>{opt.labelFa}</span>
                  <span className={`text-[10px] tabular-nums ${active ? 'text-white/80' : 'text-[#8C8375] dark:text-[#8E9BB0]'}`}>
                    {opt.sample}px
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Line Spacing */}
        <div className="space-y-1.5">
          <label className="block text-[11.5px] font-bold text-[#3E3934] dark:text-[#CBD5E1]">
            فاصله خطوط
          </label>
          <div className="grid grid-cols-3 gap-1 rounded-xl border border-[#E6E0D5] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-1">
            {LINE_HEIGHT_OPTIONS.map((opt) => {
              const active = preferences.lineHeight === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`reader-leading-${opt.id}`}
                  onClick={() => onChangePreferences({ ...preferences, lineHeight: opt.id })}
                  className={`rounded-lg py-1.5 px-2 text-[11.5px] font-bold transition cursor-pointer ${
                    active
                      ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white'
                      : 'text-[#4A453F] dark:text-[#CBD5E1] hover:bg-[#EFEAE0] dark:hover:bg-[#1E2837]'
                  }`}
                >
                  {opt.labelFa}
                </button>
              );
            })}
          </div>
        </div>

        {/* Reading Paper Background */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="space-y-1.5">
            <label className="block text-[11px] font-bold text-[#3E3934] dark:text-[#CBD5E1]">
              کاغذ حالت روشن
            </label>
            <div className="space-y-1">
              {LIGHT_PAPER_OPTIONS.map((opt) => {
                const active = preferences.lightPaper === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`reader-light-paper-${opt.id}`}
                    onClick={() => onChangePreferences({ ...preferences, lightPaper: opt.id })}
                    className={`flex w-full items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                      active
                        ? 'border-[#1E3A5F] dark:border-[#4F8FEA] bg-[#F3F6FA] dark:bg-[#152030] text-[#1E3A5F] dark:text-[#7EB3F5]'
                        : 'border-[#E6E0D5] dark:border-[#263142] text-[#4A453F] dark:text-[#CBD5E1] hover:bg-[#FAF9F6] dark:hover:bg-[#1C2532]'
                    }`}
                  >
                    <span className={`h-3.5 w-3.5 shrink-0 rounded-full border ${opt.swatchClass}`} />
                    <span className="truncate">{opt.labelFa}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-bold text-[#3E3934] dark:text-[#CBD5E1]">
              کاغذ حالت تاریک
            </label>
            <div className="space-y-1">
              {DARK_PAPER_OPTIONS.map((opt) => {
                const active = preferences.darkPaper === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`reader-dark-paper-${opt.id}`}
                    onClick={() => onChangePreferences({ ...preferences, darkPaper: opt.id })}
                    className={`flex w-full items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                      active
                        ? 'border-[#1E3A5F] dark:border-[#4F8FEA] bg-[#F3F6FA] dark:bg-[#152030] text-[#1E3A5F] dark:text-[#7EB3F5]'
                        : 'border-[#E6E0D5] dark:border-[#263142] text-[#4A453F] dark:text-[#CBD5E1] hover:bg-[#FAF9F6] dark:hover:bg-[#1C2532]'
                    }`}
                  >
                    <span className={`h-3.5 w-3.5 shrink-0 rounded-full border ${opt.swatchClass}`} />
                    <span className="truncate">{opt.labelFa}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Focus / Zen Mode toggle */}
        <div className="border-t border-[#EFEAE0] dark:border-[#222D3D] pt-3">
          <button
            type="button"
            data-testid="reader-focus-mode-popover-btn"
            onClick={() => {
              onToggleFocusMode();
              onClose();
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#1E3A5F]/25 dark:border-[#4F8FEA]/35 bg-[#F3F6FA] dark:bg-[#152030] px-3.5 py-2.5 text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#E7EEF7] dark:hover:bg-[#1E2E45] cursor-pointer"
          >
            {focusMode ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            <span>{focusMode ? 'خروج از حالت مطالعه متمرکز' : 'فعال‌سازی حالت مطالعه متمرکز (Focus)'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
