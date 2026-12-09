import React, { useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CloudUpload,
  ExternalLink,
  HardDrive,
  Loader2,
  RotateCcw,
  Sparkles,
  Table2,
} from 'lucide-react';
import type {
  KnowledgeWishlistItem,
  TeamContributionRecord,
} from '../../lib/collaboration/platformTypes';
import type { ProjectHealthMonitorReport } from '../../lib/masterEncyclopedia/smartClusteringAndHealthMonitor';
import { resolveContributionOutcomeSummary } from './contributeFormLogic';

export interface ContributionResultState {
  contribution: TeamContributionRecord;
  sheetRow: string[];
  recommendedDriveFolder: {
    categoryFolder: string;
    subFolder: string;
    displayPath: string;
  } | null;
  bountyFulfilled: KnowledgeWishlistItem | null;
  transcriptPreview?: string | null;
  crossReferenceRoutedCount?: number;
  projectHealthReport?: ProjectHealthMonitorReport | null;
  rawFile: File | null;
  textNoteMarkdown?: string | null;
}

interface Props {
  result: ContributionResultState;
  workspaceNotice: string | null;
  syncingWorkspace: boolean;
  creatingSuggestedBountyId: string | null;
  createdSuggestedBountyIds: string[];
  onOpenLibraryVolume: (volumeId: string) => void;
  onManualWorkspaceSyncClick: () => void;
  onCreateSuggestedBounty: (
    recId: string,
    bounty: NonNullable<ProjectHealthMonitorReport['recommendations'][number]['suggestedBounty']>
  ) => void;
  onResetForNew: () => void;
}

export const ContributionResultCard = React.forwardRef<HTMLElement, Props>(
  (
    {
      result,
      workspaceNotice,
      syncingWorkspace,
      creatingSuggestedBountyId,
      createdSuggestedBountyIds,
      onOpenLibraryVolume,
      onManualWorkspaceSyncClick,
      onCreateSuggestedBounty,
      onResetForNew,
    },
    ref
  ) => {
    const [healthExpanded, setHealthExpanded] = useState(false);
    const { contribution, projectHealthReport, transcriptPreview } = result;
    const summary = resolveContributionOutcomeSummary(contribution, projectHealthReport);

    return (
      <section
        ref={ref}
        aria-label="کارت نتیجه مشارکت"
        data-testid="contribution-result-card"
        className="rounded-2xl border border-[#DFD7C8] dark:border-[#263142] bg-white dark:bg-[#161D27] p-5 sm:p-6 shadow-[0_1px_2px_rgba(26,24,22,0.05)] space-y-5"
      >
        {/* Top Outcome Banner + Primary Bridge Action */}
        <div className="flex flex-col gap-4 border-b border-[#EFEAE0] dark:border-[#222D3D] pb-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                summary.isRejected
                  ? 'bg-[#FCECEC] dark:bg-[#2D1616] text-[#9E2A2B] dark:text-[#FCA5A5]'
                  : summary.isDuplicate
                    ? 'bg-[#F5EFE2] dark:bg-[#2A2214] text-[#8A6116] dark:text-[#FBBF24]'
                    : 'bg-[#E9F5EE] dark:bg-[#112A1E] text-[#1F6B43] dark:text-[#6EE7B7]'
              }`}
            >
              {summary.isRejected ? (
                <AlertCircle className="h-5 w-5" />
              ) : (
                <CheckCircle2 className="h-5 w-5" />
              )}
            </div>

            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B645B] dark:text-[#8E9BB0]">
                <span className="shrink-0">نتیجه ثبت در پایگاه دانش</span>
                <span aria-hidden="true">·</span>
                <span
                  dir="auto"
                  title={contribution.fileName}
                  className="max-w-[260px] truncate font-mono text-[11px]"
                >
                  {contribution.fileName}
                </span>
              </div>
              <h3 className="text-base sm:text-lg font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                {contribution.statusLabelFa}
              </h3>
              <p className="text-xs sm:text-sm leading-6 text-[#3E3934] dark:text-[#CBD5E1]">
                {contribution.reasonFa}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {summary.canOpenInLibrary && contribution.detectedVolumeId && (
              <button
                type="button"
                data-testid="result-open-library-btn"
                onClick={() => onOpenLibraryVolume(contribution.detectedVolumeId!)}
                className="inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap rounded-xl bg-[#1E3A5F] dark:bg-[#2B5B9E] px-4 py-2 text-xs sm:text-sm font-bold text-white transition hover:bg-[#162C49] dark:hover:bg-[#356CB8] cursor-pointer"
              >
                <BookOpen className="h-4 w-4 shrink-0" />
                <span>مطالعه در کتابخانه مرجع</span>
              </button>
            )}

            <button
              type="button"
              onClick={onResetForNew}
              className="inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-2 text-xs font-semibold text-[#4A453F] dark:text-[#CBD5E1] hover:bg-[#EFEAE0] dark:hover:bg-[#1F2A3A] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>درج مورد جدید</span>
            </button>
          </div>
        </div>

        {/* 4 Key Metrics Grid: Volume/Chapter, % New Content, Score, Drive/Sheets */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {/* 1. Destination Volume & Chapter */}
          <div className="rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-3.5">
            <p className="text-[11px] font-medium text-[#6B645B] dark:text-[#8E9BB0]">
              جلد و فصل مقصد
            </p>
            <p className="mt-1 text-xs font-bold leading-5 text-[#1A1816] dark:text-[#E8ECF2]">
              {summary.destinationVolumeTitle}
            </p>
            {summary.destinationChapterTitle && (
              <p className="mt-1 text-[11px] font-medium text-[#1E3A5F] dark:text-[#7EB3F5]">
                فصل: {summary.destinationChapterTitle}
              </p>
            )}
          </div>

          {/* 2. % New Content */}
          <div className="rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-3.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-[#6B645B] dark:text-[#8E9BB0]">
                درصد محتوای جدید
              </span>
              <span className="font-bold text-[#1F6B43] dark:text-[#6EE7B7] tabular-nums">
                {contribution.newPercent}% جدید
              </span>
            </div>
            {!summary.isRejected && (
              <>
                <div className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-[#E6E0D5] dark:bg-[#1C2532]">
                  <div
                    className="h-full bg-[#247A4D]"
                    style={{ width: `${contribution.newPercent}%` }}
                  />
                  <div
                    className="h-full bg-[#C8B89E] dark:bg-[#475569]"
                    style={{ width: `${contribution.duplicatePercent}%` }}
                  />
                </div>
                <p className="mt-2 text-[11px] text-[#5A544C] dark:text-[#A8B3C5] tabular-nums">
                  {contribution.newUnitsCount} جدید · {contribution.mergedUnitsCount} ادغام ·{' '}
                  {contribution.duplicateUnitsCount} تکراری
                </p>
              </>
            )}
          </div>

          {/* 3. Score */}
          <div className="rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-3.5">
            <p className="text-[11px] font-medium text-[#6B645B] dark:text-[#8E9BB0]">
              امتیاز مشارکت
            </p>
            <p
              className="mt-1 text-2xl font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5] tabular-nums"
              dir="ltr"
            >
              +{contribution.score}
            </p>
            {contribution.score > 0 && (
              <p className="mt-1 text-[11px] text-[#5A544C] dark:text-[#A8B3C5] tabular-nums">
                نوآوری +{contribution.scoreBreakdown.baseNoveltyScore}
                {contribution.scoreBreakdown.winolsBonus > 0
                  ? ` · WinOLS +${contribution.scoreBreakdown.winolsBonus}`
                  : ''}
                {contribution.scoreBreakdown.bountyBonus > 0
                  ? ` · نیاز +${contribution.scoreBreakdown.bountyBonus}`
                  : ''}
              </p>
            )}
          </div>

          {/* 4. Drive & Sheets Sync Status */}
          <div className="rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-3.5 space-y-1.5">
            <p className="text-[11px] font-medium text-[#6B645B] dark:text-[#8E9BB0]">
              وضعیت Drive و Sheets
            </p>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1A1816] dark:text-[#E8ECF2]">
              <HardDrive className="h-3.5 w-3.5 shrink-0 text-[#1E3A5F] dark:text-[#7EB3F5]" />
              {contribution.driveWebViewLink ? (
                <a
                  href={contribution.driveWebViewLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#1E3A5F] dark:text-[#7EB3F5] hover:underline"
                >
                  <span>باز کردن در Drive</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              ) : (
                <span className="truncate">{summary.driveStatusLabel}</span>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-[#5A544C] dark:text-[#A8B3C5]">
              <Table2 className="h-3.5 w-3.5 shrink-0 text-[#1E3A5F] dark:text-[#7EB3F5]" />
              <span>{summary.sheetsStatusLabel}</span>
            </div>
            {!contribution.sheetSynced && (
              <button
                type="button"
                disabled={syncingWorkspace}
                onClick={onManualWorkspaceSyncClick}
                className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:underline disabled:opacity-60 cursor-pointer"
              >
                {syncingWorkspace ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <CloudUpload className="h-3 w-3" />
                )}
                <span>
                  {summary.isAccepted
                    ? 'همگام‌سازی فوری با Drive و Sheets'
                    : 'ثبت گزارش در Google Sheets'}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Audio Transcript Preview (when uploaded audio) */}
        {transcriptPreview && (
          <div className="rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-3.5">
            <p className="mb-1 text-xs font-bold text-[#1A1816] dark:text-[#E8ECF2]">
              متن فنی استخراج‌شده از فایل صوتی:
            </p>
            <p className="text-xs leading-6 text-[#4A453F] dark:text-[#B8C4D6]">
              {transcriptPreview}...
            </p>
          </div>
        )}

        {/* Workspace Sync Feedback */}
        {workspaceNotice && (
          <p className="rounded-xl border border-[#DCE6F2] dark:border-[#2A3F5C] bg-[#F3F6FA] dark:bg-[#152030] px-3.5 py-2.5 text-xs leading-6 text-[#1E3A5F] dark:text-[#7EB3F5]">
            {workspaceNotice}
          </p>
        )}

        {/* Collapsible Deep Project Health Report & Suggested Bounties */}
        {projectHealthReport && (
          <div className="rounded-xl border border-[#DCE6F2] dark:border-[#263852] bg-[#F8FAFC] dark:bg-[#131B26]">
            <button
              type="button"
              data-testid="result-health-toggle"
              aria-expanded={healthExpanded}
              onClick={() => setHealthExpanded((prev) => !prev)}
              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-right text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5] cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 shrink-0" />
                <span>
                  گزارش سلامت ساختار و پیشنهادهای مرجع (شاخص سلامت{' '}
                  <span className="tabular-nums">{projectHealthReport.healthScorePercent}%</span>
                  {projectHealthReport.crossReferenceRoutedCount > 0
                    ? ` · ${projectHealthReport.crossReferenceRoutedCount} ارجاع متقاطع`
                    : ''}
                  )
                </span>
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold">
                {healthExpanded ? 'بستن' : 'مشاهده جزئیات'}
                {healthExpanded ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </span>
            </button>

            {healthExpanded && (
              <div className="border-t border-[#E3EAF2] dark:border-[#263852] p-4 space-y-3 text-xs">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <div className="rounded-lg border border-[#E3EAF2] dark:border-[#263852] bg-white dark:bg-[#161D27] p-3">
                    <p className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">خوشه تخصصی</p>
                    <p className="mt-0.5 font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                      {projectHealthReport.primaryCluster.clusterTitleFa}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#1E3A5F] dark:text-[#7EB3F5]">
                      {projectHealthReport.primaryCluster.subChapterTitleFa}
                    </p>
                  </div>

                  <div className="rounded-lg border border-[#E3EAF2] dark:border-[#263852] bg-white dark:bg-[#161D27] p-3">
                    <p className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
                      استاندارد WinOLS 2.24 و TNM
                    </p>
                    <p className="mt-0.5 font-bold text-[#1A1816] dark:text-[#E8ECF2]" dir="ltr">
                      Base Offset: {projectHealthReport.winOls224Audit.recommendedBaseOffsetHex}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#5A544C] dark:text-[#A8B3C5]">
                      {projectHealthReport.winOls224Audit.architectureLabelFa}
                    </p>
                  </div>

                  <div className="rounded-lg border border-[#E3EAF2] dark:border-[#263852] bg-white dark:bg-[#161D27] p-3">
                    <p className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
                      ممیزی صفر-افت هارنس ({contribution.tokensUsed} توکن)
                    </p>
                    <p className="mt-0.5 font-bold text-[#1F6B43] dark:text-[#6EE7B7] tabular-nums">
                      هگز: {projectHealthReport.tokenAccounting.outputHexCount}/
                      {projectHealthReport.tokenAccounting.inputHexCount} · DTC:{' '}
                      {projectHealthReport.tokenAccounting.outputDtcCount}/
                      {projectHealthReport.tokenAccounting.inputDtcCount}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#5A544C] dark:text-[#A8B3C5]">
                      حفظ ۱۰۰٪ آدرس‌ها و کدهای فنی تأیید شد
                    </p>
                  </div>
                </div>

                {projectHealthReport.ecuCompletenessSnapshot.length > 0 && (
                  <div className="rounded-lg border border-[#E3EAF2] dark:border-[#263852] bg-white dark:bg-[#161D27] p-3">
                    <p className="mb-2 font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                      ماتریس پوشش ۱۰ پارامتر حیاتی ریمپ در کتابخانه مرجع:
                    </p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {projectHealthReport.ecuCompletenessSnapshot.slice(0, 4).map((ecu) => (
                        <div
                          key={ecu.familyId}
                          className="flex items-center justify-between rounded-lg border border-[#EFEAE0] dark:border-[#222D3D] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-1.5"
                        >
                          <span className="font-semibold text-[#1A1816] dark:text-[#E8ECF2]">
                            {ecu.shortNameFa}
                          </span>
                          <span className="font-bold text-[#1E3A5F] dark:text-[#7EB3F5] tabular-nums">
                            {ecu.coveragePercent}% ({10 - ecu.missingCount}/10 نقشه)
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {projectHealthReport.recommendations.length > 0 && (
                  <div className="space-y-2">
                    <p className="font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                      پیشنهادهای خودکار بهبود ساختار و تکمیل مرجع:
                    </p>
                    {projectHealthReport.recommendations.map((rec) => {
                      const alreadyCreated = createdSuggestedBountyIds.includes(rec.id);
                      return (
                        <div
                          key={rec.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E3EAF2] dark:border-[#263852] bg-white dark:bg-[#161D27] p-2.5"
                        >
                          <div className="space-y-0.5">
                            <p className="font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                              {rec.titleFa}
                            </p>
                            <p className="text-[11px] text-[#4A453F] dark:text-[#B8C4D6]">
                              {rec.descriptionFa}
                            </p>
                          </div>
                          {rec.suggestedBounty && (
                            <button
                              type="button"
                              disabled={alreadyCreated || creatingSuggestedBountyId === rec.id}
                              onClick={() => onCreateSuggestedBounty(rec.id, rec.suggestedBounty!)}
                              className="whitespace-nowrap rounded-lg border border-[#C9B37E] bg-[#FDF8EC] dark:bg-[#1C2532] px-3 py-1.5 text-[11px] font-bold text-[#7A5712] dark:text-[#FBBF24] hover:bg-[#F8EDD4] dark:hover:bg-[#3A2C14] disabled:opacity-60 cursor-pointer"
                            >
                              {alreadyCreated
                                ? 'در لیست نیازها ثبت شد ✓'
                                : creatingSuggestedBountyId === rec.id
                                  ? 'در حال ثبت...'
                                  : `+ ثبت خودکار در لیست نیازها (+${rec.suggestedBounty.bonusScore} امتیاز)`}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>
    );
  }
);

ContributionResultCard.displayName = 'ContributionResultCard';
