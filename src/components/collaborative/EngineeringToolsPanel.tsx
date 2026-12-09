import React, { useEffect } from 'react';
import {
  BookMarked,
  Calculator,
  CheckCircle2,
  FileCode2,
  RefreshCw,
  ShieldAlert,
  Wrench,
  X,
} from 'lucide-react';
import type { ApiClient } from '../../lib/apiClient';
import type { WorkshopDrawerTab } from './WorkshopToolsDrawer';
import { IranEcuHistoricalMatrixWidget } from './IranEcuHistoricalMatrixWidget';
import { Session4VisualDiagnosisWidget } from './Session4VisualDiagnosisWidget';
import { Session4CngTopologyWidget } from './Session4CngTopologyWidget';
import { Session4CtsJumperWidget } from './Session4CtsJumperWidget';
import { Session4EvolutionTimelineWidget } from './Session4EvolutionTimelineWidget';

interface EngineeringToolsPanelProps {
  open: boolean;
  onClose: () => void;
  apiClient: ApiClient;
  activeVolumeId: string | null | undefined;
  activeQuickS4Tool: 'visual' | 'cng' | 'jumper' | 'timeline' | null;
  onSelectQuickS4Tool: (tool: 'visual' | 'cng' | 'jumper' | 'timeline' | null) => void;
  onOpenWorkshopTab: (tab: WorkshopDrawerTab) => void;
  onJumpGlossary: () => void;
  onRefreshLibrary: () => void;
  onNavigateCrossReference: (
    volumeId: string,
    chapterId?: string,
    anchorId?: string | null
  ) => void;
}

export const EngineeringToolsPanel: React.FC<EngineeringToolsPanelProps> = ({
  open,
  onClose,
  apiClient,
  activeVolumeId,
  activeQuickS4Tool,
  onSelectQuickS4Tool,
  onOpenWorkshopTab,
  onJumpGlossary,
  onRefreshLibrary,
  onNavigateCrossReference,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const matrixContextMode: 'overview' | 'vol4_ecu' | 'vol6_tcu_ev' | 'vol8_ev' =
    activeVolumeId === 'vol-ref-04-ecu-fundamentals'
      ? 'vol4_ecu'
      : activeVolumeId === 'vol-ref-06-transmission-chassis-ev'
        ? 'vol6_tcu_ev'
        : activeVolumeId === 'vol-ref-08-hybrid-ev'
          ? 'vol8_ev'
          : 'overview';

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/55 sm:items-center sm:p-4"
      onClick={onClose}
      dir="rtl"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="ابزارهای مهندسی و مراجع تعاملی"
        data-testid="engineering-tools-panel"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88vh] w-full flex-col overflow-hidden rounded-t-2xl border border-[#DFD9CC] dark:border-[#2C3B50] bg-white dark:bg-[#161D27] shadow-2xl sm:max-w-4xl sm:rounded-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#EFEAE0] dark:border-[#222D3D] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Wrench className="h-4 w-4 text-[#1E3A5F] dark:text-[#7EB3F5]" />
            <div>
              <h3 className="text-sm font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                ابزارهای مهندسی و مراجع تعاملی
              </h3>
              <p className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
                ماشین‌حساب‌ها، کدخوان زیمنس، ابزارهای تشخیص سشن ۴، واژه‌نامه و ماتریس تاریخی ایران
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن ابزارهای مهندسی"
            className="rounded-xl border border-[#E6E0D5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] p-2 text-[#5A544C] dark:text-[#A8B3C5] hover:bg-[#F1ECE1] dark:hover:bg-[#232E3E] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Category 1: Workshop Calculators & Diagnostics */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
                ۱. ابزارهای کارگاهی و محاسبات کالیبراسیون
              </h4>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="jump-glossary-btn"
                  onClick={() => {
                    onJumpGlossary();
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-1.5 text-xs font-semibold text-[#1A1816] dark:text-[#E8ECF2] hover:bg-[#F1ECE1] dark:hover:bg-[#232E3E] cursor-pointer"
                >
                  <BookMarked className="h-3.5 w-3.5 text-[#78350F] dark:text-[#FCD34D]" />
                  <span>واژه‌نامه تخصصی</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onRefreshLibrary();
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-1.5 text-xs font-semibold text-[#1A1816] dark:text-[#E8ECF2] hover:bg-[#F1ECE1] dark:hover:bg-[#232E3E] cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>بروزرسانی</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              <button
                type="button"
                data-testid="open-cheatsheet-btn"
                onClick={() => {
                  onOpenWorkshopTab('cheatsheet');
                  onClose();
                }}
                className="flex items-center gap-2.5 rounded-xl border border-[#1E3A5F]/25 dark:border-[#4F8FEA]/35 bg-[#F3F6FA] dark:bg-[#152030] px-3.5 py-2.5 text-right text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#E7EEF7] dark:hover:bg-[#1F314A] cursor-pointer"
              >
                <FileCode2 className="h-4 w-4 shrink-0" />
                <span>برگه تقلب پای خودرو</span>
              </button>

              <button
                type="button"
                data-testid="open-calculator-btn"
                onClick={() => {
                  onOpenWorkshopTab('calculator');
                  onClose();
                }}
                className="flex items-center gap-2.5 rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] px-3.5 py-2.5 text-right text-xs font-semibold text-[#1A1816] dark:text-[#E8ECF2] hover:border-[#1E3A5F] dark:hover:border-[#4F8FEA] cursor-pointer"
              >
                <Calculator className="h-4 w-4 shrink-0 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                <span>ماشین‌حساب کالیبراسیون</span>
              </button>

              <button
                type="button"
                data-testid="open-decoder-btn"
                onClick={() => {
                  onOpenWorkshopTab('decoder');
                  onClose();
                }}
                className="flex items-center gap-2.5 rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] px-3.5 py-2.5 text-right text-xs font-semibold text-[#1A1816] dark:text-[#E8ECF2] hover:border-[#B45309] cursor-pointer"
              >
                <ShieldAlert className="h-4 w-4 shrink-0 text-[#9A3412] dark:text-[#FCD34D]" />
                <span>کدخوان زیمنس و ضدبریک</span>
              </button>

              <button
                type="button"
                data-testid="open-preremap-tool-btn"
                onClick={() => {
                  onOpenWorkshopTab('preremap');
                  onClose();
                }}
                className="flex items-center gap-2.5 rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] px-3.5 py-2.5 text-right text-xs font-semibold text-[#1A1816] dark:text-[#E8ECF2] hover:border-emerald-600 cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                <span>چک‌لیست پیش از ریمپ</span>
              </button>

              <button
                type="button"
                data-testid="open-buffer-endian-tool-btn"
                onClick={() => {
                  onOpenWorkshopTab('buffer_endian');
                  onClose();
                }}
                className="flex items-center gap-2.5 rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] px-3.5 py-2.5 text-right text-xs font-semibold text-[#1A1816] dark:text-[#E8ECF2] hover:border-sky-600 cursor-pointer"
              >
                <Calculator className="h-4 w-4 shrink-0 text-sky-700 dark:text-sky-400" />
                <span>بافر/اندیان و Base Map</span>
              </button>

              <button
                type="button"
                data-testid="open-diag-reverse-tool-btn"
                onClick={() => {
                  onOpenWorkshopTab('diag_reverse');
                  onClose();
                }}
                className="flex items-center gap-2.5 rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] px-3.5 py-2.5 text-right text-xs font-semibold text-[#1A1816] dark:text-[#E8ECF2] hover:border-indigo-600 cursor-pointer"
              >
                <Calculator className="h-4 w-4 shrink-0 text-indigo-700 dark:text-indigo-400" />
                <span>معکوس دیاگ + Bilinear</span>
              </button>

              <button
                type="button"
                data-testid="open-post-remap-crisis-tool-btn"
                onClick={() => {
                  onOpenWorkshopTab('post_remap_crisis');
                  onClose();
                }}
                className="flex items-center gap-2.5 rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] px-3.5 py-2.5 text-right text-xs font-semibold text-[#1A1816] dark:text-[#E8ECF2] hover:border-rose-600 cursor-pointer sm:col-span-2 lg:col-span-3"
              >
                <ShieldAlert className="h-4 w-4 shrink-0 text-rose-700 dark:text-rose-400" />
                <span>جادوگر بحران پس از ریمپ و جدول Idle 2×2</span>
              </button>
            </div>
          </section>

          {/* Category 2: Session 4 Interactive Widgets */}
          <section
            data-testid="s4-quick-tools-bar"
            className="space-y-3 rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
                ۲. ابزارهای تعاملی تخصصی سشن ۴
              </h4>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'visual', label: 'ماتریس تشخیص چشمی' },
                    { id: 'cng', label: 'توپولوژی گاز نسل اول' },
                    {
                      id: 'jumper',
                      label: (
                        <>
                          جامپر <span dir="ltr" className="inline-block font-mono">-40°C</span> (M1D4-M1A3)
                        </>
                      ),
                    },
                    { id: 'timeline', label: 'تایم‌لاین ۴ فاز تکامل' },
                  ] as const
                ).map((tool) => {
                  const active = activeQuickS4Tool === tool.id;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      data-testid={`s4-quick-tool-btn-${tool.id}`}
                      onClick={() => onSelectQuickS4Tool(active ? null : tool.id)}
                      className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
                        active
                          ? 'border-[#1E3A5F] dark:border-[#4F8FEA] bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white'
                          : 'border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] text-[#3E3934] dark:text-[#CBD5E1] hover:border-[#1E3A5F] dark:hover:border-[#4F8FEA]'
                      }`}
                    >
                      {tool.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {activeQuickS4Tool === 'visual' && (
              <Session4VisualDiagnosisWidget
                onJumpToChapterAnchor={(volId, chId, anchorId) => {
                  onSelectQuickS4Tool(null);
                  onClose();
                  onNavigateCrossReference(volId, chId, anchorId);
                }}
              />
            )}
            {activeQuickS4Tool === 'cng' && <Session4CngTopologyWidget />}
            {activeQuickS4Tool === 'jumper' && <Session4CtsJumperWidget />}
            {activeQuickS4Tool === 'timeline' && (
              <Session4EvolutionTimelineWidget
                onJumpToChapterAnchor={(volId, chId, anchorId) => {
                  onSelectQuickS4Tool(null);
                  onClose();
                  onNavigateCrossReference(volId, chId, anchorId);
                }}
              />
            )}
          </section>

          {/* Category 3: Historical Iran ECU/TCU/EV Matrix (collapsed by default inside panel) */}
          <section className="space-y-2">
            <h4 className="text-xs font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
              ۳. ماتریس تاریخی و تبارشناسی ایسیوهای ایران
            </h4>
            <IranEcuHistoricalMatrixWidget
              key={`matrix-panel-${matrixContextMode}`}
              apiClient={apiClient}
              contextMode={matrixContextMode}
              defaultExpanded={false}
              onJumpToEntry={(volId, chId, anchorId) => {
                onClose();
                onNavigateCrossReference(volId, chId, anchorId);
              }}
            />
          </section>
        </div>
      </div>
    </div>
  );
};
