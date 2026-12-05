import React, { useMemo, useState } from 'react';
import {
  Flame,
  Gauge,
  Info,
  Layers,
  Play,
  RotateCcw,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  buildWinolsIgnitionHeatmapCells,
  WINOLS_IGNITION_8_ZONES,
  WINOLS_KICKDOWN_STEPS,
  WINOLS_MATRIX_LOAD_AXIS,
  WINOLS_MATRIX_RPM_AXIS,
  type WinolsHeatmapCell,
  type WinolsIgnitionZoneSpec,
} from '../../lib/masterEncyclopedia/notebook5ChatsShared';

interface Props {
  onJumpToAnchor?: (anchorId: string) => void;
  className?: string;
}

export const WinolsIgnition8ZonesWidget: React.FC<Props> = ({
  onJumpToAnchor,
  className = '',
}) => {
  const [selectedZoneNumber, setSelectedZoneNumber] = useState<number | null>(null);
  const [activeKickdownStep, setActiveKickdownStep] = useState<number | null>(null);
  const [hoveredCell, setHoveredCell] = useState<WinolsHeatmapCell | null>(null);

  const matrix = useMemo(() => buildWinolsIgnitionHeatmapCells(), []);

  // Determine active zone for details panel
  const activeZone: WinolsIgnitionZoneSpec | undefined = useMemo(() => {
    if (selectedZoneNumber) {
      return WINOLS_IGNITION_8_ZONES.find((z) => z.zoneNumber === selectedZoneNumber);
    }
    if (hoveredCell) {
      return WINOLS_IGNITION_8_ZONES.find((z) => z.zoneNumber === hoveredCell.zoneNumber);
    }
    if (activeKickdownStep) {
      const step = WINOLS_KICKDOWN_STEPS.find((s) => s.stepIndex === activeKickdownStep);
      if (step) {
        if (step.stepIndex === 1) return WINOLS_IGNITION_8_ZONES[1]; // Cruise
        if (step.stepIndex === 2) return WINOLS_IGNITION_8_ZONES[4]; // Tip-in / Low WOT
        if (step.stepIndex === 3) return WINOLS_IGNITION_8_ZONES[7]; // High WOT
      }
    }
    return WINOLS_IGNITION_8_ZONES[1]; // Default to Zone 2 (Cruise)
  }, [selectedZoneNumber, hoveredCell, activeKickdownStep]);

  // Heatmap cell color calculation
  const getCellBgColor = (cell: WinolsHeatmapCell): string => {
    const adv = cell.advanceDeg;
    if (adv < 0) return 'bg-[#3B82F6]/30 text-[#1E3A8A] dark:text-[#93C5FD]'; // Retard / Blue
    if (adv < 10) return 'bg-[#10B981]/25 text-[#065F46] dark:text-[#6EE7B7]'; // Low advance
    if (adv < 20) return 'bg-[#F59E0B]/30 text-[#92400E] dark:text-[#FCD34D]'; // Mid advance
    if (adv < 28) return 'bg-[#F97316]/35 text-[#9A3412] dark:text-[#FDBA74]'; // High advance
    return 'bg-[#EF4444]/40 text-[#991B1B] dark:text-[#FCA5A5]'; // Peak Cruise advance
  };

  return (
    <div
      dir="rtl"
      data-testid="winols-8zones-widget"
      className={`rounded-2xl border border-[#D8D1C4] dark:border-[#263142] bg-[#FAF8F5] dark:bg-[#0F141C] p-4 sm:p-5 shadow-xs ${className}`}
    >
      {/* Widget Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAE4D9] dark:border-[#222D3D] pb-3.5">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white">
              <Flame className="h-4 w-4" />
            </span>
            <h4 className="text-sm font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
              کالبدشکافی تعاملی ۸ ناحیه جدول آوانس جرقه WinOLS (Ignition Timing Advance)
            </h4>
          </div>
          <p className="text-xs text-[#57534E] dark:text-[#A8B3C5]">
            ماتریس حرارتی RPM (۶۰۰ تا ۶۵۲۰) در برابر بار موتور Load (۱۰٪ تا ۱۸۰٪) · شبیه‌ساز گام‌به‌گام Kick-down
          </p>
        </div>

        {/* Kick-down Simulator Stepper Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold text-[#6B645B] dark:text-[#8E9BB0] pl-1">
            شبیه‌ساز Kick-down:
          </span>
          {WINOLS_KICKDOWN_STEPS.map((step) => {
            const isActive = activeKickdownStep === step.stepIndex;
            return (
              <button
                key={step.stepIndex}
                type="button"
                data-testid={`kickdown-step-btn-${step.stepIndex}`}
                onClick={() => {
                  setActiveKickdownStep(isActive ? null : step.stepIndex);
                  setSelectedZoneNumber(null);
                }}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                  isActive
                    ? 'bg-[#1E3A5F] dark:bg-[#3B82F6] text-white shadow-xs'
                    : 'border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] text-[#1A1816] dark:text-[#CBD5E1] hover:bg-[#F3EFE6] dark:hover:bg-[#1E293B]'
                }`}
              >
                <Play className="h-3 w-3" />
                <span>گام {step.stepIndex}</span>
              </button>
            );
          })}
          {activeKickdownStep && (
            <button
              type="button"
              onClick={() => setActiveKickdownStep(null)}
              className="rounded-lg p-1 text-[#78716C] dark:text-[#8E9BB0] hover:text-[#1A1816] dark:hover:text-white"
              title="بازنشانی شبیه‌ساز"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* 8 Zones Quick Filter Chips */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#6B645B] dark:text-[#8E9BB0] pl-1">
          <Layers className="h-3 w-3" />
          فیلتر ناحیه‌ها:
        </span>
        {WINOLS_IGNITION_8_ZONES.map((zone) => {
          const isSelected = selectedZoneNumber === zone.zoneNumber;
          return (
            <button
              key={zone.id}
              type="button"
              data-testid={`winols-zone-chip-${zone.zoneNumber}`}
              onClick={() => {
                setSelectedZoneNumber(isSelected ? null : zone.zoneNumber);
                setActiveKickdownStep(null);
              }}
              className={`rounded-md px-2 py-0.5 text-[10.5px] font-semibold transition cursor-pointer ${
                isSelected
                  ? 'bg-[#14532D] dark:bg-[#059669] text-white'
                  : 'border border-[#E2DDD3] dark:border-[#2D3748] bg-white dark:bg-[#161D27] text-[#44403C] dark:text-[#CBD5E1] hover:bg-[#FAF8F4] dark:hover:bg-[#1E293B]'
              }`}
            >
              ناحیه {zone.zoneNumber} ({zone.id})
            </button>
          );
        })}
      </div>

      {/* Matrix and Inspector Split View */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Heatmap Grid (7 cols on lg) */}
        <div className="overflow-x-auto rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-2.5 lg:col-span-8">
          <div className="text-[11px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5] mb-2 flex items-center justify-between">
            <span>محور افقی: RPM (دور موتور) · محور عمودی: Load (بار نسبی هوا به درصد)</span>
            <span className="font-mono text-[10px] text-[#78716C] dark:text-[#8E9BB0]" dir="ltr">
              Unit: Grad KW (Advance °)
            </span>
          </div>

          <table className="w-full border-collapse text-center text-[10px]">
            <thead>
              <tr className="border-b border-[#EAE4D9] dark:border-[#263142] bg-[#FAF8F4] dark:bg-[#131922] text-[#6B645B] dark:text-[#8E9BB0]">
                <th className="px-1.5 py-1 text-right font-bold">Load \ RPM</th>
                {WINOLS_MATRIX_RPM_AXIS.map((rpm) => (
                  <th key={rpm} className="px-1 py-1 font-mono">
                    {rpm}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEAE0] dark:divide-[#222D3D]">
              {WINOLS_MATRIX_LOAD_AXIS.map((load, rowIdx) => (
                <tr key={load} className="hover:bg-[#FAF9F6] dark:hover:bg-[#1A2433]">
                  <td className="px-1.5 py-1 text-right font-mono font-bold text-[#6B645B] dark:text-[#8E9BB0] bg-[#FAF8F4]/50 dark:bg-[#131922]/50 whitespace-nowrap">
                    {load}%
                  </td>
                  {matrix[rowIdx].map((cell) => {
                    const isZoneMatch = selectedZoneNumber
                      ? cell.zoneNumber === selectedZoneNumber
                      : true;
                    const isStepMatch = activeKickdownStep
                      ? cell.isKickdownStep === activeKickdownStep
                      : false;
                    const isHovered =
                      hoveredCell?.rpm === cell.rpm && hoveredCell?.load === cell.load;

                    return (
                      <td
                        key={`${cell.load}-${cell.rpm}`}
                        onMouseEnter={() => setHoveredCell(cell)}
                        className={`px-1 py-1 font-mono font-bold transition-all cursor-pointer relative ${
                          getCellBgColor(cell)
                        } ${
                          !isZoneMatch
                            ? 'opacity-25'
                            : isStepMatch
                              ? 'ring-2 ring-[#1E3A5F] dark:ring-[#60A5FA] scale-105 z-10 font-extrabold shadow-sm'
                              : isHovered
                                ? 'ring-1 ring-[#D97706] scale-105 z-10'
                                : ''
                        }`}
                        title={`RPM: ${cell.rpm} | Load: ${cell.load}% | آوانس: ${cell.advanceDeg}° | ناحیه ${cell.zoneNumber}`}
                      >
                        {cell.advanceDeg >= 0 ? cell.advanceDeg.toFixed(1) : cell.advanceDeg.toFixed(2)}
                        {cell.isKickdownStep && (
                          <span className="absolute -top-1 -right-1 flex h-3 w-3 items-center justify-center rounded-full bg-[#1E3A5F] dark:bg-[#3B82F6] text-[8px] text-white">
                            {cell.isKickdownStep}
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Dynamic Zone & Kick-down Inspector (4 cols on lg) */}
        <div className="flex flex-col justify-between rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-3.5 lg:col-span-4 space-y-3">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 border-b border-[#EFEAE0] dark:border-[#222D3D] pb-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
                <Gauge className="h-4 w-4" />
                تحلیل ترمودینامیکی ناحیه
              </span>
              {activeZone && (
                <span className="rounded-full bg-[#EBF3FB] dark:bg-[#1E293B] px-2 py-0.5 text-[10px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                  ناحیه {activeZone.zoneNumber} از ۸
                </span>
              )}
            </div>

            {activeZone && (
              <div className="space-y-2 text-xs">
                <div className="font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                  {activeZone.titleFa}
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] text-[#57534E] dark:text-[#A8B3C5]">
                  <div className="rounded-lg bg-[#FAF8F5] dark:bg-[#131922] p-2">
                    <span className="font-bold text-[#1A1816] dark:text-[#E8ECF2]">محدوده دور:</span>{' '}
                    {activeZone.rpmRange[0]} تا {activeZone.rpmRange[1]} RPM
                  </div>
                  <div className="rounded-lg bg-[#FAF8F5] dark:bg-[#131922] p-2">
                    <span className="font-bold text-[#1A1816] dark:text-[#E8ECF2]">محدوده بار:</span>{' '}
                    {activeZone.loadRange[0]}٪ تا {activeZone.loadRange[1]}٪
                  </div>
                </div>
                <div className="rounded-lg bg-[#FAF8F5] dark:bg-[#131922] p-2 text-[11px]">
                  <span className="font-bold text-[#1A1816] dark:text-[#E8ECF2]">آوانس معمول:</span>{' '}
                  {activeZone.typicalAdvanceDeg[0]}° تا {activeZone.typicalAdvanceDeg[1]}° Grad KW
                </div>
                <p className="text-[11px] leading-5 text-[#3E3934] dark:text-[#CBD5E1]">
                  {activeZone.summaryFa}
                </p>
                <div className="rounded-lg border border-[#E9E3D5] dark:border-[#2C384A] bg-[#FCFBF8] dark:bg-[#111823] p-2.5 text-[10.5px] leading-5 text-[#6B5A3E] dark:text-[#D5C29D]">
                  <span className="font-bold text-[#854D0E] dark:text-[#FCD34D] block mb-0.5">
                    دیدگاه ترمودینامیکی احتراق:
                  </span>
                  {activeZone.thermodynamicInsightFa}
                </div>
              </div>
            )}

            {/* Active Kick-down detail if step active */}
            {activeKickdownStep && (
              <div className="rounded-lg border border-[#DCE5F0] dark:border-[#2A3F5C] bg-[#F4F7FB] dark:bg-[#142030] p-2.5 text-[11px] space-y-1">
                <div className="font-bold text-[#1E3A5F] dark:text-[#7EB3F5] flex items-center gap-1">
                  <Zap className="h-3.5 w-3.5" />
                  {WINOLS_KICKDOWN_STEPS[activeKickdownStep - 1]?.labelFa}
                </div>
                <p className="text-[10.5px] leading-4 text-[#4A6280] dark:text-[#9CB7D9]">
                  {WINOLS_KICKDOWN_STEPS[activeKickdownStep - 1]?.descriptionFa}
                </p>
              </div>
            )}
          </div>

          {/* Quick Jump to Text Anchor in Chapter */}
          {activeZone && onJumpToAnchor && (
            <button
              type="button"
              onClick={() => onJumpToAnchor(activeZone.anchorId)}
              className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#1E3A5F] dark:bg-[#2B5B9E] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#162D4A] dark:hover:bg-[#3B72BD] cursor-pointer shadow-xs"
            >
              <Info className="h-3.5 w-3.5" />
              <span>مشاهده توضیحات کامل در متن فصل</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
