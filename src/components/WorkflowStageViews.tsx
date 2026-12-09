import React, { useRef } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  Eye,
  FileAudio,
  FileCode,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Layers,
  Loader2,
  Mic,
  Printer,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  AiModelId,
  AuditReportDto,
  ConflictDto,
  DeepReviewReportDto,
  DocxExportConfig,
  OutlineNodeDto,
  ParsedBook,
  ProjectBundleDto,
  ProjectSummaryDto,
  SourceFileDto,
  ValidationDomain,
  WorkflowMode,
} from '../lib/bookTypes';
import type { AiQuotaProbeResponse } from '../lib/aiProviderConfig';
import type { HarnessState } from '../lib/harness/types';
import type { WinolsExtractionReport } from '../lib/winolsMapGuide';
import { BOOK_WORKFLOW_STAGES, WorkflowProgressSnapshot } from '../lib/bookWorkflow';
import { toPersianDigits } from '../lib/formatParsers';
import { ProjectsDashboardWidget } from './ProjectsDashboardWidget';
import { Stage5QualityDashboard } from './Stage5QualityDashboard';

interface StageIngestViewProps {
  projects: ProjectSummaryDto[];
  activeProjectId: string | null;
  activeBundle?: ProjectBundleDto | null;
  activeAiModel: AiModelId;
  audioEngineLabel?: string;
  probeData: AiQuotaProbeResponse | null;
  sourceFiles: SourceFileDto[];
  contentUnitsCount: number;
  queuedFilesCount: number;
  processing: boolean;
  transcribingAudio?: boolean;
  progress: WorkflowProgressSnapshot;
  onSelectProject: (projectId: string) => void;
  onCreateProject: (mode: WorkflowMode) => void;
  onOpenProviderSettings: () => void;
  onRunStage1Ingest: () => Promise<void>;
  onTranscribeAudioFile?: (file: File) => Promise<void>;
  onRunStage2Dedup: () => Promise<void>;
  onGoToStage2: () => void;
  onLoadDemoFiles: () => void;
  onIngestWorkspaceQueue?: () => Promise<void>;
  ingestingWorkspaceQueue?: boolean;
  onOpenMobileSidebar: () => void;
  onOpenGoogleDriveImport?: () => void;
}

const ROLE_LABELS: Record<string, string> = {
  master: 'سند مادر (اصلی)',
  supplement: 'جزوه تکمیلی',
  standard: 'فایل منبع استاندارد',
};

export const StageIngestView: React.FC<StageIngestViewProps> = ({
  projects,
  activeProjectId,
  activeBundle = null,
  activeAiModel,
  audioEngineLabel = 'Gemini Audio (gemini-3.5-transcribe)',
  probeData,
  sourceFiles,
  contentUnitsCount,
  queuedFilesCount,
  processing,
  transcribingAudio = false,
  progress,
  onSelectProject,
  onCreateProject,
  onOpenProviderSettings,
  onRunStage1Ingest,
  onTranscribeAudioFile,
  onRunStage2Dedup,
  onGoToStage2,
  onLoadDemoFiles,
  onIngestWorkspaceQueue,
  ingestingWorkspaceQueue = false,
  onOpenMobileSidebar,
  onOpenGoogleDriveImport,
}) => {
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const totalWords = sourceFiles.reduce((sum, f) => sum + (f.wordCount || 0), 0);

  const handleAudioSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onTranscribeAudioFile) return;
    await onTranscribeAudioFile(file);
  };

  const audioIngestCard = onTranscribeAudioFile ? (
    <div className="rounded-xl border border-[#D8E2EE] dark:border-[#2A3F5C] bg-[#F5F8FC] dark:bg-[#152030] p-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-start gap-3 min-w-0 flex-1">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white">
          <FileAudio className="h-5 w-5" />
        </div>
        <div className="min-w-0 space-y-0.5">
          <div className="text-xs sm:text-sm font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
            تبدیل ویس کارگاهی به جزوه متنی و افزودن مستقیم به پروژه
          </div>
          <p className="text-[11px] text-[#475569] dark:text-[#A8B3C5] leading-5">
            فایل صوتی (MP3 / WAV / M4A / OGG / WEBM) را آپلود کنید تا با موتور{' '}
            <span className="font-mono font-bold text-[#1E3A5F] dark:text-[#7EB3F5]" dir="ltr">
              {audioEngineLabel}
            </span>{' '}
            پیاده‌سازی و به‌عنوان منبع جزوه ثبت شود.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <input
          ref={audioInputRef}
          type="file"
          accept="audio/*,.mp3,.wav,.m4a,.ogg,.webm,.flac"
          onChange={(e) => void handleAudioSelected(e)}
          className="hidden"
        />
        <button
          type="button"
          onClick={onOpenProviderSettings}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#C6D5E6] dark:border-[#2E486B] bg-white dark:bg-[#161D27] px-3 py-1.5 text-[11px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#EEF3F8] dark:hover:bg-[#1F314A] cursor-pointer"
        >
          <Mic className="h-3.5 w-3.5" />
          <span>تغییر مدل صوت</span>
        </button>
        <button
          type="button"
          disabled={transcribingAudio || processing}
          onClick={() => audioInputRef.current?.click()}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#1E3A5F] dark:bg-[#2B5B9E] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#162C49] dark:hover:bg-[#356CB8] disabled:opacity-50 cursor-pointer"
        >
          {transcribingAudio ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Upload className="h-3.5 w-3.5" />
          )}
          <span>{transcribingAudio ? 'در حال تبدیل ویس به متن...' : 'آپلود فایل ویس'}</span>
        </button>
      </div>
    </div>
  ) : null;

  const dashboardSection = (
    <ProjectsDashboardWidget
      projects={projects}
      activeProjectId={activeProjectId}
      activeBundle={activeBundle}
      activeAiModel={activeAiModel}
      probeData={probeData}
      onSelectProject={onSelectProject}
      onCreateProject={onCreateProject}
      onOpenProviderSettings={onOpenProviderSettings}
    />
  );

  if (sourceFiles.length === 0) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-8 space-y-6">
        {dashboardSection}
        {audioIngestCard}
        <div className="rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-6 sm:p-8 text-center space-y-5">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#EEF3F8] dark:bg-[#172436] text-[#1E3A5F] dark:text-[#7EB3F5]">
            <Layers className="h-6 w-6" />
          </div>

          <div className="space-y-2 max-w-2xl mx-auto">
            <p className="text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
              مرحله ۱ از ۵ · دریافت و استخراج اتمی فایل‌ها
            </p>
            <h2 className="text-xl font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
              تدوین مرحله‌به‌مرحله کتاب بدون افت محتوا
            </h2>
            <p className="text-sm text-[#57534E] dark:text-[#A8B3C5] leading-7">
              در این استودیو همه کارها یک‌جا و بی‌کنترل انجام نمی‌شوند. در مرحله اول فقط فایل‌های ورودی شما خوانده و واحدهای متنی استخراج می‌شوند؛ سپس در مراحل بعدی با تأیید شما ادغام، فصل‌بندی، کادربندی و خروجی نهایی انجام می‌گیرد.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            {queuedFilesCount > 0 ? (
              <button
                type="button"
                disabled={processing}
                onClick={() => void onRunStage1Ingest()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#1E3A5F] dark:bg-[#2B5B9E] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#162C49] dark:hover:bg-[#356CB8] disabled:opacity-60 cursor-pointer shadow-xs"
              >
                {processing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                <span>
                  {processing
                    ? 'در حال استخراج فایل‌ها...'
                    : `اجرای مرحله ۱: استخراج ${toPersianDigits(queuedFilesCount)} فایل انتخاب‌شده`}
                </span>
              </button>
            ) : (
              onIngestWorkspaceQueue && (
                <button
                  type="button"
                  disabled={ingestingWorkspaceQueue || processing}
                  onClick={() => void onIngestWorkspaceQueue()}
                  data-testid="stage1-ingest-workspace-queue-btn"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#14532D] dark:bg-[#1D6B40] px-6 py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-[#0F3F22] disabled:opacity-60 cursor-pointer shadow-xs"
                >
                  {ingestingWorkspaceQueue ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ShieldCheck className="h-4 w-4" />
                  )}
                  <span>
                    {ingestingWorkspaceQueue
                      ? 'در حال استخراج و خوشه‌بندی ۷ فایل پروژه + ۱۰ نقشه J34...'
                      : 'واکشی و خوشه‌بندی ۷ فایل آپلودشده + ۱۰ تصویر J34 (۰٪ سهمیه شخصی)'}
                  </span>
                </button>
              )
            )}

            {queuedFilesCount > 0 && onIngestWorkspaceQueue && (
              <button
                type="button"
                disabled={ingestingWorkspaceQueue || processing}
                onClick={() => void onIngestWorkspaceQueue()}
                data-testid="stage1-ingest-workspace-queue-btn"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#14532D]/40 dark:border-[#244B34] bg-[#F2F7F4] dark:bg-[#112A1E] px-4 py-2 text-xs font-bold text-[#14532D] dark:text-[#6EE7B7] hover:bg-[#E1F0E5] dark:hover:bg-[#173A29] disabled:opacity-60 cursor-pointer"
              >
                {ingestingWorkspaceQueue ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ShieldCheck className="h-4 w-4" />
                )}
                <span>واکشی ۷ فایل پروژه + ۱۰ تصویر J34</span>
              </button>
            )}

            {queuedFilesCount === 0 && (
              <button
                type="button"
                onClick={onLoadDemoFiles}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#1E3A5F]/40 dark:border-[#4F8FEA]/50 bg-white dark:bg-[#161D27] px-4 py-2 text-xs sm:text-sm font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#EEF3F8] dark:hover:bg-[#1F314A] cursor-pointer"
              >
                <Sparkles className="h-4 w-4" />
                بارگذاری ۲ فایل نمونه
              </button>
            )}

            {onOpenGoogleDriveImport && (
              <button
                type="button"
                onClick={onOpenGoogleDriveImport}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#C6D5E6] dark:border-[#2E486B] bg-[#EEF3F8] dark:bg-[#172436] px-4 py-2 text-xs sm:text-sm font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#DFEAF5] dark:hover:bg-[#1F314A] cursor-pointer"
              >
                <FolderOpen className="h-4 w-4" />
                افزودن از Google Drive / Sheets
              </button>
            )}

            <button
              type="button"
              onClick={onOpenMobileSidebar}
              className="lg:hidden inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D6D0C4] dark:border-[#334155] bg-white dark:bg-[#161D27] px-4 py-2 text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#EEF3F8] dark:hover:bg-[#232E3E] cursor-pointer"
            >
              انتخاب فایل از دستگاه
            </button>
          </div>
        </div>

        {/* 5-Stage Authoring Workflow Overview */}
        <div className="rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-5 space-y-3.5">
          <div className="flex items-center justify-between border-b border-[#EFECE4] dark:border-[#222D3D] pb-2.5">
            <h3 className="text-sm font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
              نقشه راه ۵ مرحله‌ای تدوین کتاب
            </h3>
            <span className="text-[11px] text-[#78716C] dark:text-[#8E9BB0]">
              هر مرحله یک وظیفه مشخص و مستقل دارد
            </span>
          </div>

          <ol className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
            {BOOK_WORKFLOW_STAGES.map((st) => (
              <li
                key={st.stage}
                className={`rounded-lg border p-3 space-y-1.5 ${
                  st.stage === 1
                    ? 'border-[#1E3A5F] dark:border-[#4F8FEA] bg-[#F5F8FC] dark:bg-[#152030]'
                    : 'border-[#E7E2D8] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117]'
                }`}
              >
                <div className="text-xs font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
                  {st.shortTitleFa}
                </div>
                <p className="text-[11px] text-[#57534E] dark:text-[#A8B3C5] leading-5">
                  {st.singleResponsibilityFa}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-8 space-y-6">
      {dashboardSection}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2DDD3] dark:border-[#263142] pb-4">
        <div className="space-y-1">
          <p className="text-xs font-bold text-[#14532D] dark:text-[#6EE7B7]">
            مرحله ۱ تکمیل شد · استخراج اتمی بدون تغییر یا حذف محتوا
          </p>
          <h2 className="text-lg sm:text-xl font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
            فایل‌های منبع ثبت‌شده در پروژه
          </h2>
          <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#A8B3C5]">
            فایل‌های زیر استخراج و در پایگاه داده ثبت شده‌اند. هنوز ادغام یا تغییر فصل‌بندی انجام نشده تا ابتدا صحت ورودی‌ها را بررسی کنید.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onIngestWorkspaceQueue && (
            <button
              type="button"
              disabled={ingestingWorkspaceQueue || processing}
              onClick={() => void onIngestWorkspaceQueue()}
              data-testid="stage1-header-ingest-workspace-queue-btn"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#14532D]/40 dark:border-[#244B34] bg-[#F2F7F4] dark:bg-[#112A1E] px-3.5 py-2 text-xs font-bold text-[#14532D] dark:text-[#6EE7B7] hover:bg-[#E1F0E5] dark:hover:bg-[#173A29] disabled:opacity-50 cursor-pointer"
            >
              {ingestingWorkspaceQueue ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ShieldCheck className="h-4 w-4" />
              )}
              <span>
                {ingestingWorkspaceQueue
                  ? 'در حال استخراج ۷ فایل آپلودشده...'
                  : 'واکشی و خوشه‌بندی ۷ فایل آپلودشده + ۱۰ تصویر J34'}
              </span>
            </button>
          )}
          {onOpenGoogleDriveImport && (
            <button
              type="button"
              onClick={onOpenGoogleDriveImport}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#C6D5E6] dark:border-[#2E486B] bg-white dark:bg-[#161D27] px-3.5 py-2 text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#EEF3F8] dark:hover:bg-[#1F314A] cursor-pointer"
            >
              <FolderOpen className="h-4 w-4" />
              <span>افزودن از Google Drive / Sheets</span>
            </button>
          )}
          {queuedFilesCount > 0 && (
            <button
              type="button"
              disabled={processing}
              onClick={() => void onRunStage1Ingest()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#1E3A5F] dark:border-[#4F8FEA] bg-[#EEF3F8] dark:bg-[#172436] px-3.5 py-2 text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#DFEAF5] dark:hover:bg-[#1F314A] disabled:opacity-50 cursor-pointer"
            >
              {processing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              <span>
                جایگزینی و استخراج {toPersianDigits(queuedFilesCount)} فایل جدید صف
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Stage 1 KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-4">
          <div className="text-xs text-[#57534E] dark:text-[#A8B3C5]">تعداد فایل‌های منبع</div>
          <div className="mt-1 text-2xl font-extrabold tabular-nums text-[#1E3A5F] dark:text-[#7EB3F5]">
            {toPersianDigits(sourceFiles.length)}
          </div>
          <div className="mt-0.5 text-[11px] text-[#78716C] dark:text-[#8E9BB0]">ذخیره‌شده با شناسه منبع</div>
        </div>

        <div className="rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-4">
          <div className="text-xs text-[#57534E] dark:text-[#A8B3C5]">واحدهای متنی اتمی استخراج‌شده</div>
          <div className="mt-1 text-2xl font-extrabold tabular-nums text-[#14532D] dark:text-[#6EE7B7]">
            {toPersianDigits(contentUnitsCount)}
          </div>
          <div className="mt-0.5 text-[11px] text-[#78716C] dark:text-[#8E9BB0]">پاراگراف‌ها، جداول و تیترها</div>
        </div>

        <div className="rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-4">
          <div className="text-xs text-[#57534E] dark:text-[#A8B3C5]">مجموع کلمات ورودی</div>
          <div className="mt-1 text-2xl font-extrabold tabular-nums text-[#1A1816] dark:text-[#E8ECF2]">
            {toPersianDigits(totalWords.toLocaleString('en-US'))}
          </div>
          <div className="mt-0.5 text-[11px] text-[#78716C] dark:text-[#8E9BB0]">آماده برای ممیزی مرحله ۲</div>
        </div>
      </div>

      {audioIngestCard}

      {/* Ingested Source Files Table */}
      <div className="mobile-responsive-table-container touch-pan-x overflow-x-auto rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27]">
        <table className="w-full min-w-[540px] text-right text-xs">
          <thead>
            <tr className="bg-[#FAF9F6] dark:bg-[#0D1117] border-b border-[#E2DDD3] dark:border-[#263142] text-[#44403C] dark:text-[#B8C4D6]">
              <th className="px-4 py-2.5 font-bold">#</th>
              <th className="px-4 py-2.5 font-bold">نام فایل</th>
              <th className="px-4 py-2.5 font-bold">فرمت</th>
              <th className="px-4 py-2.5 font-bold">نقش در پروژه</th>
              <th className="px-4 py-2.5 font-bold">تعداد کلمات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFECE4] dark:divide-[#263142]">
            {sourceFiles.map((file, idx) => (
              <tr key={file.id} className="hover:bg-[#FCFBF8] dark:hover:bg-[#232E3E]">
                <td className="px-4 py-2.5 tabular-nums text-[#78716C] dark:text-[#8E9BB0]">
                  {toPersianDigits(idx + 1)}
                </td>
                <td className="px-4 py-2.5 font-semibold text-[#1A1816] dark:text-[#E8ECF2]">{file.fileName}</td>
                <td className="px-4 py-2.5 uppercase font-mono text-[11px] text-[#57534E] dark:text-[#A8B3C5]">
                  {file.format}
                </td>
                <td className="px-4 py-2.5 text-[#57534E] dark:text-[#A8B3C5]">
                  {ROLE_LABELS[file.fileRole] || file.fileRole}
                </td>
                <td className="px-4 py-2.5 tabular-nums font-semibold text-[#1E3A5F] dark:text-[#7EB3F5]">
                  {toPersianDigits((file.wordCount || 0).toLocaleString('en-US'))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Clear Next-Stage Transition CTA */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-xl border border-[#C6D5E6] dark:border-[#2E486B] bg-[#EEF3F8] dark:bg-[#172436] p-4 sm:p-5">
        <div className="space-y-1 text-right">
          <div className="text-sm font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
            گام بعدی: مرحله ۲ — ادغام بدون افت و کشف تناقض‌ها
          </div>
          <p className="text-xs text-[#3B5578] dark:text-[#A8C4E8] leading-6">
            با کلیک روی دکمه مقابل، فقط الگوریتم حذف تکراری بدون افت و شناسایی تناقض‌های واقعی اجرا می‌شود و گزارش آن برای تصمیم‌گیری شما باز می‌گردد.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
          {progress.hasDedupResults && (
            <button
              type="button"
              onClick={onGoToStage2}
              className="flex-1 sm:flex-none min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#1E3A5F] dark:border-[#4F8FEA] bg-white dark:bg-[#161D27] px-4 py-2 text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#F5F8FC] dark:hover:bg-[#232E3E] cursor-pointer"
            >
              <span>مشاهده نتایج مرحله ۲</span>
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            disabled={processing}
            onClick={() => void onRunStage2Dedup()}
            className="flex-1 sm:flex-none min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#1E3A5F] dark:bg-[#2B5B9E] px-5 py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-[#162C49] dark:hover:bg-[#356CB8] disabled:opacity-60 cursor-pointer shadow-xs"
          >
            {processing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>در حال ادغام و کشف تناقض...</span>
              </>
            ) : (
              <>
                <ShieldCheck className="h-4 w-4" />
                <span>
                  {progress.hasDedupResults
                    ? 'اجرای مجدد مرحله ۲ (ادغام و ممیزی)'
                    : 'اجرای مرحله ۲: ادغام و کشف تناقض'}
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

interface StageExportViewProps {
  book: ParsedBook;
  projectId?: string | null;
  auditReport: AuditReportDto | null;
  conflicts: ConflictDto[];
  outlineNodes?: OutlineNodeDto[];
  winolsGuideReport?: WinolsExtractionReport | null;
  harnessState?: HarnessState | null;
  deepReviewReport?: DeepReviewReportDto | null;
  validationDomain?: ValidationDomain;
  config: DocxExportConfig;
  exportingDocx: boolean;
  onFetchServerMetrics?: (projectId: string) => Promise<{
    metrics: any;
    chartData?: any;
    serverGeneratedAt?: string;
  }>;
  onDownloadDocx: () => Promise<void>;
  onDownloadMarkdown: () => void;
  onPrintPdf: () => void;
  onGoToStage4Preview: () => void;
  onGoToStage2Audit: () => void;
  onGoToStage3Outline?: () => void;
  onGoToStage4Winols?: () => void;
  onOpenGoogleWorkspaceExport?: () => void;
}

export const StageExportView: React.FC<StageExportViewProps> = ({
  book,
  projectId = null,
  auditReport,
  conflicts,
  outlineNodes = [],
  winolsGuideReport = null,
  harnessState = null,
  deepReviewReport = null,
  validationDomain = 'ecu_winols',
  config,
  exportingDocx,
  onFetchServerMetrics,
  onDownloadDocx,
  onDownloadMarkdown,
  onPrintPdf,
  onGoToStage4Preview,
  onGoToStage2Audit,
  onGoToStage3Outline,
  onGoToStage4Winols,
  onOpenGoogleWorkspaceExport,
}) => {
  const openConflicts = conflicts.filter((c) => c.status === 'open').length;
  const totalCallouts = book.chapters.reduce(
    (sum, ch) =>
      sum +
      ch.sections.reduce(
        (s, sec) => s + sec.blocks.filter((b) => b.type === 'callout').length,
        0
      ),
    0
  );
  const totalTables = book.chapters.reduce(
    (sum, ch) =>
      sum +
      ch.sections.reduce(
        (s, sec) => s + sec.blocks.filter((b) => b.type === 'table').length,
        0
      ),
    0
  );
  const coverage = auditReport?.coveragePercent ?? 100;

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-8 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2DDD3] dark:border-[#263142] pb-4">
        <div className="space-y-1">
          <p className="text-xs font-bold text-[#14532D] dark:text-[#6EE7B7]">
            مرحله ۵ از ۵ · تأیید نهایی و استودیو خروجی استاندارد
          </p>
          <h2 className="text-lg sm:text-xl font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
            سند نهایی آماده انتشار و دانلود است
          </h2>
          <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#A8B3C5]">
            «{book.title}» با کادرهای رنگی تفکیک‌شده، راست‌چین استاندارد و فونت {config.fontFamily} برای خروجی آماده است.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onGoToStage4Preview}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D6D0C4] dark:border-[#334155] bg-white dark:bg-[#161D27] px-3 py-1.5 text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#FAF9F6] dark:hover:bg-[#232E3E] cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>بازگشت به پیش‌نمایش (مرحله ۴)</span>
          </button>
        </div>
      </div>

      {/* Final Sign-Off Checklist */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-[#C7DDD0] dark:border-[#1E4D36] bg-[#F2F7F4] dark:bg-[#112A1E] p-4">
          <div className="text-xs font-medium text-[#14532D] dark:text-[#6EE7B7]">نرخ پوشش بدون افت</div>
          <div className="mt-1 text-2xl font-extrabold tabular-nums text-[#14532D] dark:text-[#6EE7B7]">
            {toPersianDigits(coverage)}٪
          </div>
          <div className="mt-0.5 text-[11px] text-[#3F6B50] dark:text-[#86EFAC]">تمام نکات یکتا حفظ شده</div>
        </div>

        <div className="rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-4">
          <div className="text-xs font-medium text-[#57534E] dark:text-[#A8B3C5]">ساختار نهایی کتاب</div>
          <div className="mt-1 text-2xl font-extrabold tabular-nums text-[#1E3A5F] dark:text-[#7EB3F5]">
            {toPersianDigits(book.chapters.length)} فصل
          </div>
          <div className="mt-0.5 text-[11px] text-[#78716C] dark:text-[#8E9BB0]">
            {toPersianDigits(
              book.chapters.reduce((sum, ch) => sum + ch.sections.length, 0)
            )}{' '}
            زیربخش سازمان‌یافته
          </div>
        </div>

        <div className="rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-4">
          <div className="text-xs font-medium text-[#57534E] dark:text-[#A8B3C5]">کادرهای رنگی و جداول</div>
          <div className="mt-1 text-2xl font-extrabold tabular-nums text-[#1E3A5F] dark:text-[#7EB3F5]">
            {toPersianDigits(totalCallouts + totalTables)}
          </div>
          <div className="mt-0.5 text-[11px] text-[#78716C] dark:text-[#8E9BB0]">
            {toPersianDigits(totalCallouts)} کادر موضوعی · {toPersianDigits(totalTables)} جدول
          </div>
        </div>

        <div
          className={`rounded-xl border p-4 ${
            openConflicts > 0
              ? 'border-[#F2B8B5] dark:border-[#5C2626] bg-[#FEF3F2] dark:bg-[#2D1616]'
              : 'border-[#C7DDD0] dark:border-[#1E4D36] bg-[#F2F7F4] dark:bg-[#112A1E]'
          }`}
        >
          <div
            className={`text-xs font-medium ${
              openConflicts > 0 ? 'text-[#9A2E1A] dark:text-[#FCA5A5]' : 'text-[#14532D] dark:text-[#6EE7B7]'
            }`}
          >
            وضعیت تناقض‌ها
          </div>
          <div
            className={`mt-1 text-2xl font-extrabold tabular-nums ${
              openConflicts > 0 ? 'text-[#9A2E1A] dark:text-[#FCA5A5]' : 'text-[#14532D] dark:text-[#6EE7B7]'
            }`}
          >
            {openConflicts > 0 ? `${toPersianDigits(openConflicts)} باز` : 'پاک و تأییدشده'}
          </div>
          {openConflicts > 0 ? (
            <button
              type="button"
              onClick={onGoToStage2Audit}
              className="mt-1 text-[11px] font-bold text-[#9A2E1A] dark:text-[#FCA5A5] underline cursor-pointer"
            >
              بازگشت به مرحله ۲ برای تعیین‌تکلیف
            </button>
          ) : (
            <div className="mt-0.5 text-[11px] text-[#3F6B50] dark:text-[#86EFAC]">بدون تناقض بی‌پاسخ</div>
          )}
        </div>
      </div>

      {/* Stage 5 Compact Quality & WinOLS Compliance Donut Dashboard */}
      <Stage5QualityDashboard
        book={book}
        projectId={projectId}
        outlineNodes={outlineNodes}
        auditReport={auditReport}
        conflicts={conflicts}
        winolsGuideReport={winolsGuideReport}
        harnessState={harnessState}
        deepReviewReport={deepReviewReport}
        validationDomain={validationDomain}
        onFetchServerMetrics={onFetchServerMetrics}
        onGoToStage2Audit={onGoToStage2Audit}
        onGoToStage3Outline={onGoToStage3Outline}
        onGoToStage4Winols={onGoToStage4Winols}
      />

      {openConflicts > 0 && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#F2B8B5] dark:border-[#5C2626] bg-[#FEF3F2] dark:bg-[#2D1616] px-4 py-3 text-xs text-[#9A2E1A] dark:text-[#FCA5A5]">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <div className="leading-6">
            هنوز {toPersianDigits(openConflicts)} تناقض در وضعیت «در انتظار تصمیم» دارید. هر دو روایت در کادر هشدار تناقض داخل سند حفظ شده‌اند؛ در صورت تمایل می‌توانید پیش از دانلود، از مرحله ۲ تصمیم نهایی را ثبت کنید.
          </div>
        </div>
      )}

      {/* Primary Word (.docx) Export Card */}
      <div className="rounded-2xl border-2 border-[#1E3A5F] dark:border-[#4F8FEA] bg-white dark:bg-[#161D27] p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white">
              <FileText className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                فایل استاندارد Microsoft Word (.docx)
              </h3>
              <p className="text-xs text-[#57534E] dark:text-[#A8B3C5] leading-6">
                شامل جلد کتاب، فهرست مطالب خودکار، سرفصل‌های استاندارد Heading، کادرهای رنگی تفکیک‌شده برای هر موضوع (هشدار قرمز، مهندسی لاجوردی، مفهومی فیروزه‌ای، پرسش‌وپاسخ بنفش، پروژه زمردی و پژوهش وب) و واژه‌نامه دوزبانه.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={exportingDocx}
            onClick={() => void onDownloadDocx()}
            className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#1E3A5F] dark:bg-[#2B5B9E] px-6 py-3 text-sm font-extrabold text-white hover:bg-[#162C49] dark:hover:bg-[#356CB8] disabled:opacity-60 cursor-pointer shrink-0 shadow-sm"
          >
            {exportingDocx ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>در حال ساخت فایل ورد...</span>
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                <span>دانلود فایل ورد (.docx)</span>
              </>
            )}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-4 border-t border-[#EFECE4] dark:border-[#222D3D] pt-3 text-[11px] text-[#57534E] dark:text-[#A8B3C5]">
          <span className="inline-flex items-center gap-1">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#14532D] dark:text-[#6EE7B7]" />
            فونت {config.fontFamily} · سایز {toPersianDigits(config.baseFontSizePt)}pt
          </span>
          <span className="inline-flex items-center gap-1">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#14532D] dark:text-[#6EE7B7]" />
            قطع {config.paperSize === 'B5' ? 'وزیری (B5)' : 'A4'} · راست‌چین کامل RTL
          </span>
          <span className="inline-flex items-center gap-1">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#14532D] dark:text-[#6EE7B7]" />
            {toPersianDigits(book.glossary.length)} مدخل واژه‌نامه · {toPersianDigits(book.footnotes.length)} پاورقی
          </span>
        </div>
      </div>

      {/* Secondary Formats */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-4 flex items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EEF3F8] dark:bg-[#172436] text-[#1E3A5F] dark:text-[#7EB3F5]">
              <FileCode className="h-4 w-4" />
            </div>
            <div>
              <h4 className="text-xs font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">نسخه Markdown (.md)</h4>
              <p className="text-[11px] text-[#57534E] dark:text-[#A8B3C5] mt-0.5">
                متن ساختاریافته و تمیز مناسب آرشیو Git یا نشر وب.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDownloadMarkdown}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-[#C8C1B4] dark:border-[#3B4A61] bg-[#FAF9F6] dark:bg-[#0D1117] px-3.5 py-1.5 text-xs font-bold text-[#1A1816] dark:text-[#E8ECF2] hover:bg-[#EFECE4] dark:hover:bg-[#232E3E] cursor-pointer shrink-0"
          >
            <Download className="h-3.5 w-3.5 text-[#1E3A5F] dark:text-[#7EB3F5]" />
            <span>دانلود MD</span>
          </button>
        </div>

        <div className="rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-4 flex items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F5F3EE] dark:bg-[#1C2532] text-[#44403C] dark:text-[#B8C4D6]">
              <Printer className="h-4 w-4" />
            </div>
            <div>
              <h4 className="text-xs font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">پیش‌نمایش چاپ استاندارد A4 / PDF</h4>
              <p className="text-[11px] text-[#57534E] dark:text-[#A8B3C5] mt-0.5">
                نمایش صفحه‌بندی دقیق A4 با حاشیه‌های استاندارد، فونت بهینه و ذخیره مستقیم PDF.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onPrintPdf}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-[#1E3A5F] dark:border-[#4F8FEA] bg-[#EEF3F8] dark:bg-[#172436] px-3.5 py-1.5 text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#DFEAF5] dark:hover:bg-[#1F314A] cursor-pointer shrink-0"
          >
            <Printer className="h-3.5 w-3.5 text-[#1E3A5F] dark:text-[#7EB3F5]" />
            <span>پیش‌نمایش چاپ A4 / PDF</span>
          </button>
        </div>
      </div>

      {onOpenGoogleWorkspaceExport && (
        <div className="rounded-xl border border-[#C7DDD0] dark:border-[#1E4D36] bg-[#F2F7F4] dark:bg-[#112A1E] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#14532D] dark:bg-[#1D6B40] text-white">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div className="space-y-0.5">
              <h4 className="text-xs sm:text-sm font-extrabold text-[#14532D] dark:text-[#6EE7B7]">
                ارسال به Google Drive و ساخت گزارش در Google Sheets
              </h4>
              <p className="text-[11px] text-[#3F6B50] dark:text-[#86EFAC] leading-5">
                ذخیره فایل Word (.docx) یا Markdown در درایو شخصی، به‌همراه خروجی جدول ممیزی پوشش، فصل‌ها و نقشه‌های WinOLS در Google Sheets (با تأییدیه قبل از هر تغییر).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenGoogleWorkspaceExport}
            className="min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#14532D] dark:bg-[#1D6B40] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#0F3F22] cursor-pointer shrink-0 shadow-xs"
          >
            <FolderOpen className="h-4 w-4" />
            <span>ارسال به Drive / Sheets</span>
          </button>
        </div>
      )}
    </div>
  );
};
