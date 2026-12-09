import React from 'react';
import {
  CheckCircle2,
  Circle,
  Loader2,
  Lock,
  Pause,
  Play,
} from 'lucide-react';
import { ProjectStatus } from '../lib/bookTypes';
import {
  BOOK_WORKFLOW_STAGES,
  BookWorkflowStageId,
  getStageMeta,
  WorkflowProgressSnapshot,
} from '../lib/bookWorkflow';
import { toPersianDigits } from '../lib/formatParsers';

interface PipelineStepperProps {
  activeStage: BookWorkflowStageId;
  progress: WorkflowProgressSnapshot;
  status: ProjectStatus;
  progressPercent?: number;
  statusMessage?: string;
  busy?: boolean;
  openConflictsCount?: number;
  showDashboardOverview?: boolean;
  onToggleDashboardOverview?: () => void;
  onPauseToggle?: () => void;
  onSelectStageView?: (stage: BookWorkflowStageId) => void;
}

export const PipelineStepper: React.FC<PipelineStepperProps> = ({
  activeStage,
  progress,
  status,
  progressPercent,
  statusMessage,
  busy = false,
  openConflictsCount = 0,
  showDashboardOverview = false,
  onToggleDashboardOverview,
  onPauseToggle,
  onSelectStageView,
}) => {
  const isPaused = status === 'paused';
  const isWorking =
    busy || status === 'ingesting' || status === 'deduping' || status === 'structuring';

  const activeMeta = getStageMeta(activeStage);
  const completedCount = BOOK_WORKFLOW_STAGES.filter(
    (s) => progress.completedStages[s.stage]
  ).length;
  const completedOverallPercent = Math.round(
    (completedCount / BOOK_WORKFLOW_STAGES.length) * 100
  );

  return (
    <div
      data-testid="interactive-workflow-status-bar"
      className="border-b border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] px-4 py-2.5 sm:px-6 space-y-2"
    >
      {/* Top Completion Summary & Linear Progress Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5] whitespace-nowrap">
            نوار وضعیت تعاملی گردش کار
          </span>
          <span className="text-[#57534E] dark:text-[#A8B3C5] tabular-nums whitespace-nowrap">
            تکمیل‌شده:{' '}
            <strong className="text-[#14532D] dark:text-[#6EE7B7]">
              {toPersianDigits(completedCount)} از {toPersianDigits(BOOK_WORKFLOW_STAGES.length)}
            </strong>{' '}
            ({toPersianDigits(completedOverallPercent)}٪)
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <div
            className="hidden sm:block h-1.5 w-32 rounded-full bg-[#EFECE4] dark:bg-[#1F2937] overflow-hidden"
            role="progressbar"
            aria-valuenow={completedOverallPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="درصد پیشرفت مراحل تکمیل‌شده"
          >
            <div
              className="h-full bg-[#14532D] dark:bg-[#1D6B40] transition-all duration-300"
              style={{ width: `${completedOverallPercent}%` }}
            />
          </div>
          {statusMessage && isWorking && (
            <span className="text-[11px] text-[#57534E] dark:text-[#A8B3C5] hidden md:inline truncate max-w-[240px]">
              {statusMessage}
            </span>
          )}
          {typeof progressPercent === 'number' &&
            progressPercent > 0 &&
            progressPercent < 100 &&
            isWorking && (
              <span className="text-xs font-bold tabular-nums text-[#1E3A5F] dark:text-[#7EB3F5]">
                {toPersianDigits(progressPercent)}٪
              </span>
            )}
          {onPauseToggle && (isWorking || isPaused) && (
            <button
              type="button"
              onClick={onPauseToggle}
              className="inline-flex min-h-[30px] items-center gap-1.5 rounded-md border border-[#D6D0C4] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-2.5 py-1 text-[11px] font-semibold text-[#1A1816] dark:text-[#E8ECF2] hover:bg-[#EFECE4] dark:hover:bg-[#232E3E] cursor-pointer whitespace-nowrap shrink-0"
            >
              {isPaused ? (
                <>
                  <Play className="h-3 w-3 text-[#14532D] dark:text-[#6EE7B7]" />
                  <span>ادامه پردازش</span>
                </>
              ) : (
                <>
                  <Pause className="h-3 w-3 text-[#9A3412] dark:text-[#FCA5A5]" />
                  <span>توقف موقت</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Interactive Stage Buttons */}
      <ol
        className="flex overflow-x-auto sm:flex-wrap items-center gap-1.5 sm:gap-2 pb-1 sm:pb-0 touch-pan-x"
        aria-label="مراحل تدوین کتاب"
      >
        {BOOK_WORKFLOW_STAGES.map((item) => {
          const done = progress.completedStages[item.stage];
          const unlocked = progress.unlockedStages[item.stage];
          const active = activeStage === item.stage;
          const clickable = Boolean(onSelectStageView) && unlocked;

          return (
            <li key={item.stage} className="shrink-0">
              <button
                type="button"
                disabled={!clickable}
                aria-current={active ? 'step' : undefined}
                data-stage-status={
                  active ? 'active' : done ? 'completed' : unlocked ? 'unlocked' : 'locked'
                }
                title={
                  unlocked
                    ? `${item.titleFa}${done ? ' (تکمیل‌شده — کلیک برای هدایت مستقیم)' : ' — کلیک برای مشاهده'} · ${item.singleResponsibilityFa}`
                    : `ابتدا مرحله قبل را تکمیل کنید تا «${item.shortTitleFa}» باز شود`
                }
                onClick={() => clickable && onSelectStageView?.(item.stage)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors border whitespace-nowrap ${
                  active
                    ? 'border-[#1E3A5F] dark:border-[#4F8FEA] bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white cursor-pointer shadow-xs'
                    : done
                      ? 'border-[#C7DDD0] dark:border-[#1E4D36] bg-[#EEF6F0] dark:bg-[#112A1E] text-[#14532D] dark:text-[#6EE7B7] hover:bg-[#E1F0E5] dark:hover:bg-[#173A29] cursor-pointer'
                      : unlocked
                        ? 'border-[#D6D0C4] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#EFECE4] dark:hover:bg-[#232E3E] cursor-pointer'
                        : 'border-transparent bg-[#F5F3EE] dark:bg-[#1C2532] text-[#A8A29E] dark:text-[#6B788E] cursor-not-allowed'
                }`}
              >
                {active && isWorking ? (
                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                ) : done ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                ) : unlocked ? (
                  <Circle className="h-3 w-3 shrink-0 opacity-75" />
                ) : (
                  <Lock className="h-3 w-3 shrink-0 opacity-60" />
                )}
                <span className="hidden lg:inline">{item.titleFa}</span>
                <span className="lg:hidden">{item.shortTitleFa}</span>
                {done && !active && (
                  <span className="hidden xl:inline text-[10px] font-semibold opacity-80">
                    (تکمیل)
                  </span>
                )}
                {item.stage === 2 && openConflictsCount > 0 && (
                  <span
                    className={`rounded px-1 text-[10px] font-extrabold tabular-nums ${
                      active ? 'bg-white dark:bg-[#161D27] text-[#9A3412] dark:text-[#FCA5A5]' : 'bg-[#9A3412] dark:bg-[#B44118] text-white'
                    }`}
                  >
                    {toPersianDigits(openConflictsCount)}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ol>

      {/* Single-Responsibility Stage Scope Line */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F0EDE6] dark:border-[#263142] pt-1.5 text-[11px] text-[#57534E] dark:text-[#A8B3C5]">
        <span>
          <strong className="text-[#1E3A5F] dark:text-[#7EB3F5]">وظیفه این مرحله:</strong>{' '}
          {activeMeta.singleResponsibilityFa}
        </span>
        <div className="flex items-center gap-3">
          {activeStage !== 1 && onToggleDashboardOverview && (
            <button
              type="button"
              onClick={onToggleDashboardOverview}
              aria-expanded={showDashboardOverview}
              className="font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:underline cursor-pointer whitespace-nowrap"
            >
              {showDashboardOverview ? 'بستن داشبورد کلی' : 'نمایش داشبورد کلی پروژه‌ها'}
            </button>
          )}
          <span className="text-[#78716C] dark:text-[#8E9BB0] tabular-nums whitespace-nowrap">
            مرحله {toPersianDigits(activeStage)} از ۵
          </span>
        </div>
      </div>
    </div>
  );
};
