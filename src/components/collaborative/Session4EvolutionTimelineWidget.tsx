import React, { useMemo, useState } from 'react';
import {
  ArrowUpLeft,
  CalendarRange,
  Cpu,
  History,
  Wrench,
} from 'lucide-react';
import { toPersianDigits } from '../../lib/formatParsers';
import {
  CH_S4_EVOLUTION_4PHASES_ID,
  EVOLUTION_4PHASE_TIMELINE_NODES,
  VOL_04_ECU_FUNDAMENTALS_ID,
  type EvolutionPhaseFilter,
  type EvolutionTimelineNode,
} from '../../lib/masterEncyclopedia/notebook6ChatsSession4Shared';

interface Props {
  onJumpToChapterAnchor?: (volumeId: string, chapterId: string, anchorId: string) => void;
  onJumpToLocalAnchor?: (anchorId: string) => void;
  className?: string;
}

const PHASE_FILTERS: Array<{ id: EvolutionPhaseFilter; labelFa: string }> = [
  { id: 'all', labelFa: 'همه دوره‌ها' },
  { id: 'phase1_70s', labelFa: 'فاز ۱ (دهه ۷۰)' },
  { id: 'phase2_80s', labelFa: 'فاز ۲ (دهه ۸۰)' },
  { id: 'phase3_90s', labelFa: 'فاز ۳ (دهه ۹۰)' },
  { id: 'phase4_1400s', labelFa: 'فاز ۴ (دهه ۱۴۰۰)' },
  { id: 'china_delphi', labelFa: 'چینی و دلفی' },
  { id: 'imported', labelFa: 'وارداتی (کره/ژاپن)' },
];

export const Session4EvolutionTimelineWidget: React.FC<Props> = ({
  onJumpToChapterAnchor,
  onJumpToLocalAnchor,
  className = '',
}) => {
  const [phaseFilter, setPhaseFilter] = useState<EvolutionPhaseFilter>('all');
  const [selectedNodeId, setSelectedNodeId] = useState<string>(EVOLUTION_4PHASE_TIMELINE_NODES[4].id);

  const visibleNodes = useMemo(
    () =>
      phaseFilter === 'all'
        ? EVOLUTION_4PHASE_TIMELINE_NODES
        : EVOLUTION_4PHASE_TIMELINE_NODES.filter((n) => n.phase === phaseFilter),
    [phaseFilter]
  );

  const activeNode: EvolutionTimelineNode = useMemo(() => {
    const found = visibleNodes.find((n) => n.id === selectedNodeId);
    return found || visibleNodes[0] || EVOLUTION_4PHASE_TIMELINE_NODES[0];
  }, [visibleNodes, selectedNodeId]);

  const handleJump = (node: EvolutionTimelineNode) => {
    if (onJumpToChapterAnchor) {
      onJumpToChapterAnchor(VOL_04_ECU_FUNDAMENTALS_ID, CH_S4_EVOLUTION_4PHASES_ID, node.anchorId);
    } else if (onJumpToLocalAnchor) {
      onJumpToLocalAnchor(node.anchorId);
    }
  };

  return (
    <section
      dir="rtl"
      data-testid="s4-evolution-timeline-widget"
      className={`rounded-2xl border border-[#D8D1C4] dark:border-[#263142] bg-[#FAF8F5] dark:bg-[#0F141C] p-4 sm:p-5 ${className}`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EAE4D9] dark:border-[#222D3D] pb-3.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white">
              <History className="h-4 w-4" />
            </span>
            <h4 className="text-sm font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
              تایم‌لاین تعاملی ۴ فاز تکامل ایسیوها در ایران، چینی/دلفی و وارداتی (۱۳۷۲ تا ۱۴۰۳+)
            </h4>
          </div>
          <p className="text-xs text-[#57534E] dark:text-[#A8B3C5]">
            از زیمنس کیا و SL96 تا تریکور ME17.9.71، کسنس، AECS FC34، دلفی MT92 شصت‌وچهاربیتی Renesas و Sim2K
          </p>
        </div>

        <span className="text-[11px] font-bold text-[#6B645B] dark:text-[#8E9BB0] tabular-nums">
          {toPersianDigits(visibleNodes.length)} گره فعال از {toPersianDigits(EVOLUTION_4PHASE_TIMELINE_NODES.length)}
        </span>
      </div>

      {/* Phase Filter Bar */}
      <div className="mt-3.5 flex flex-wrap items-center gap-1.5" role="tablist" aria-label="فیلتر فازهای تایم‌لاین">
        {PHASE_FILTERS.map((f) => {
          const active = phaseFilter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`s4-timeline-filter-${f.id}`}
              onClick={() => {
                setPhaseFilter(f.id);
                const firstInFilter =
                  f.id === 'all'
                    ? EVOLUTION_4PHASE_TIMELINE_NODES[0]
                    : EVOLUTION_4PHASE_TIMELINE_NODES.find((n) => n.phase === f.id);
                if (firstInFilter) setSelectedNodeId(firstInFilter.id);
              }}
              className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                active
                  ? 'border-[#1E3A5F] dark:border-[#4F8FEA] bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white'
                  : 'border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] text-[#3E3934] dark:text-[#CBD5E1] hover:bg-[#F3EFE6] dark:hover:bg-[#1E293B]'
              }`}
            >
              {f.labelFa}
            </button>
          );
        })}
      </div>

      {/* Horizontal Alternating Timeline Rail */}
      <div className="mt-4 overflow-x-auto pb-2">
        <div className="relative flex min-w-max items-center gap-3 px-2 py-5">
          {/* Continuous spine line */}
          <div className="pointer-events-none absolute right-4 left-4 top-1/2 h-0.5 -translate-y-1/2 bg-[#D8D1C4] dark:bg-[#2B394F]" />

          {visibleNodes.map((node, index) => {
            const isSelected = node.id === activeNode.id;
            const isUpper = index % 2 === 0;
            return (
              <button
                key={node.id}
                type="button"
                data-testid={`s4-timeline-node-${node.id}`}
                onClick={() => setSelectedNodeId(node.id)}
                className={`relative z-10 flex w-[184px] shrink-0 flex-col rounded-xl border p-2.5 text-right transition cursor-pointer ${
                  isUpper ? '-translate-y-2' : 'translate-y-2'
                } ${
                  isSelected
                    ? 'border-[#1E3A5F] dark:border-[#4F8FEA] bg-[#1E3A5F] dark:bg-[#1E3A5F] text-white shadow-sm'
                    : 'border-[#DDD6C8] dark:border-[#2A3648] bg-white dark:bg-[#161D27] text-[#1A1816] dark:text-[#E8ECF2] hover:border-[#1E3A5F] dark:hover:border-[#4F8FEA]'
                }`}
              >
                <div className="flex items-center justify-between gap-1 text-[10px]">
                  <span
                    className={`font-bold ${
                      isSelected ? 'text-[#BFDBFE]' : 'text-[#6B645B] dark:text-[#8E9BB0]'
                    }`}
                  >
                    {node.phaseBadgeFa}
                  </span>
                  <span
                    className={`font-mono font-bold tabular-nums ${
                      isSelected ? 'text-white' : 'text-[#1E3A5F] dark:text-[#7EB3F5]'
                    }`}
                  >
                    {node.yearsFa}
                  </span>
                </div>
                <div className="mt-1 line-clamp-2 text-[11.5px] font-extrabold leading-4.5">
                  {node.ecuName}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Node Engineering Spec Card */}
      {activeNode && (
        <div
          data-testid="s4-timeline-detail-card"
          className="mt-3 rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-4 space-y-3"
        >
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#EFEAE0] dark:border-[#222D3D] pb-2.5">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
                <span className="inline-flex items-center gap-1 font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                  <CalendarRange className="h-3.5 w-3.5" />
                  {activeNode.phaseBadgeFa} ({activeNode.yearsFa})
                </span>
              </div>
              <h5 className="mt-1 text-sm font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                {activeNode.ecuName}
              </h5>
              <p className="mt-0.5 text-xs text-[#57534E] dark:text-[#A8B3C5]">
                خودروهای شاخص: {activeNode.vehiclesFa}
              </p>
            </div>

            {(onJumpToChapterAnchor || onJumpToLocalAnchor) && (
              <button
                type="button"
                onClick={() => handleJump(activeNode)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-2.5 py-1.5 text-[11px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#EFEAE0] dark:hover:bg-[#1F2D40] cursor-pointer"
              >
                <span>پرش به شرح کامل فاز</span>
                <ArrowUpLeft className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-lg border border-[#EAE4D9] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#111720] p-3">
              <div className="mb-1 flex items-center gap-1.5 text-[11px] font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
                <Cpu className="h-3.5 w-3.5" />
                <span>معماری سخت‌افزاری، پردازنده و شبکه</span>
              </div>
              <p className="text-xs leading-5.5 text-[#3E3934] dark:text-[#CBD5E1]">
                {activeNode.hwSpecFa}
              </p>
            </div>

            <div className="rounded-lg border border-[#D4E5D9] dark:border-[#234C36] bg-[#F4FAF6] dark:bg-[#102118] p-3">
              <div className="mb-1 flex items-center gap-1.5 text-[11px] font-extrabold text-[#14532D] dark:text-[#6EE7B7]">
                <Wrench className="h-3.5 w-3.5" />
                <span>نکات کلیدی ریمپ، کالیبراسیون و ایمنی</span>
              </div>
              <p className="text-xs leading-5.5 text-[#1E4630] dark:text-[#A7F3D0]">
                {activeNode.remapNotesFa}
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
