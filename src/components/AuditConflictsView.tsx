import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Cpu,
  ExternalLink,
  FileCheck2,
  Globe,
  Layers,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  AuditReportDto,
  ConflictDto,
  DedupClusterDto,
} from '../lib/bookTypes';
import type { TechnicalIntegrityAuditReport } from '../lib/ecuTechnicalIntegrity';
import type { EntityMicroRoutingReport } from '../lib/entityMicroRouter';
import type { NumericDiscrepancyReport } from '../lib/numericDiscrepancyAnalyzer';
import { toPersianDigits } from '../lib/formatParsers';
import { computeHarnessComparisonProof, formatUsdClean } from '../lib/tokenOptimizer';
import { NumericDiscrepancyAnalyzer } from './NumericDiscrepancyAnalyzer';

interface AuditConflictsViewProps {
  auditReport: AuditReportDto | null;
  clusters: DedupClusterDto[];
  conflicts: ConflictDto[];
  groundingConflictId: string | null;
  resolvingConflictId: string | null;
  rescanningConflicts?: boolean;
  hasIngestedFiles?: boolean;
  hasDedupResults?: boolean;
  hasOutline?: boolean;
  runningDedup?: boolean;
  ingestingWorkspaceQueue?: boolean;
  onRunDedup?: () => Promise<void>;
  onIngestWorkspaceQueue?: () => Promise<void>;
  onProceedToOutline?: () => void;
  onRescanConflicts?: () => Promise<void>;
  onCheckConflictWithGoogle: (conflictId: string) => Promise<void>;
  onResolveConflict: (
    conflictId: string,
    status: 'keep_both' | 'choose_a' | 'choose_b' | 'resolved_web',
    note: string
  ) => Promise<void>;
}

const STATUS_LABELS: Record<ConflictDto['status'], { label: string; cls: string }> = {
  open: { label: 'در انتظار تصمیم', cls: 'bg-[#FDF2F0] dark:bg-[#2D1616] text-[#9A3412] dark:text-[#FCA5A5] border-[#E6BFB7] dark:border-[#5C2626]' },
  keep_both: { label: 'حفظ هر دو روایت', cls: 'bg-[#EEF3F8] dark:bg-[#172436] text-[#1E3A5F] dark:text-[#7EB3F5] border-[#C6D5E6] dark:border-[#2E486B]' },
  choose_a: { label: 'اولویت با روایت ۱', cls: 'bg-[#EEF6F0] dark:bg-[#112A1E] text-[#14532D] dark:text-[#6EE7B7] border-[#C7DDD0] dark:border-[#1E4D36]' },
  choose_b: { label: 'اولویت با روایت ۲', cls: 'bg-[#EEF6F0] dark:bg-[#112A1E] text-[#14532D] dark:text-[#6EE7B7] border-[#C7DDD0] dark:border-[#1E4D36]' },
  resolved_web: { label: 'تأییدشده با جستجوی گوگل', cls: 'bg-[#F7F4FA] dark:bg-[#221A33] text-[#5B21B6] dark:text-[#C4B5FD] border-[#D7CBE6] dark:border-[#43336B]' },
};

export const AuditConflictsView: React.FC<AuditConflictsViewProps> = ({
  auditReport,
  clusters,
  conflicts,
  groundingConflictId,
  resolvingConflictId,
  rescanningConflicts = false,
  hasIngestedFiles = true,
  hasDedupResults = true,
  hasOutline = false,
  runningDedup = false,
  ingestingWorkspaceQueue = false,
  onRunDedup,
  onIngestWorkspaceQueue,
  onProceedToOutline,
  onRescanConflicts,
  onCheckConflictWithGoogle,
  onResolveConflict,
}) => {
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [selectedFamilyFilter, setSelectedFamilyFilter] = useState<string>('all');

  const perFileCoverage =
    (auditReport?.detailsJson?.perFileCoverage as
      | Array<{
          fileId: string;
          fileName: string;
          role: string;
          totalUnits: number;
          coveredUnits: number;
          coveragePercent: number;
        }>
      | undefined) || [];

  const technicalIntegrity = auditReport?.detailsJson?.technicalIntegrity as
    | TechnicalIntegrityAuditReport
    | undefined;

  const numericDiscrepancyReport = auditReport?.detailsJson?.numericDiscrepancyReport as
    | NumericDiscrepancyReport
    | undefined;

  const entityMicroRoutingReport = auditReport?.detailsJson?.entityMicroRoutingReport as
    | EntityMicroRoutingReport
    | undefined;

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-8 space-y-8">
      {/* Header & KPI Strip */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-2.5 text-[#14532D] dark:text-[#6EE7B7]">
            <ShieldCheck className="h-6 w-6 shrink-0" />
            <div>
              <p className="text-[11px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                مرحله ۲ از ۵ · ادغام بدون افت و بررسی تناقض‌ها
              </p>
              <h2 className="text-lg sm:text-xl font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                داشبورد ممیزی پوشش ۱۰۰٪ و مدیریت تناقض‌ها
              </h2>
              <p className="text-xs text-[#57534E] dark:text-[#A8B3C5]">
                گزارش مستند حفظ تمام نکات یکتا از فایل‌های ورودی، ادغام تکراری‌ها و مقایسه روایت‌های متناقض
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onIngestWorkspaceQueue && (
              <button
                type="button"
                disabled={ingestingWorkspaceQueue || runningDedup}
                onClick={() => void onIngestWorkspaceQueue()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#14532D] dark:border-[#2D7A52] bg-[#EEF6F0] dark:bg-[#112A1E] px-3.5 py-2 text-xs font-bold text-[#14532D] dark:text-[#6EE7B7] hover:bg-[#DFEFE4] dark:hover:bg-[#173A29] cursor-pointer disabled:opacity-60"
              >
                {ingestingWorkspaceQueue ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                <span>
                  {ingestingWorkspaceQueue
                    ? 'در حال خوشه‌بندی ۷ فایل و ۱۰ تصویر...'
                    : 'تجمیع هوشمند ۷ فایل صف + ۱۰ تصویر J34 (۰٪ مصرف سهمیه)'}
                </span>
              </button>
            )}

            {hasIngestedFiles && onRunDedup && (
              <button
                type="button"
                disabled={runningDedup}
                onClick={() => void onRunDedup()}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold cursor-pointer disabled:opacity-60 ${
                  !hasDedupResults
                    ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white hover:bg-[#162C49] dark:hover:bg-[#356CB8]'
                    : 'border border-[#C6D5E6] dark:border-[#2E486B] bg-[#EEF3F8] dark:bg-[#172436] text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#DFEAF5] dark:hover:bg-[#1F314A]'
                }`}
              >
                {runningDedup ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
                <span>
                  {runningDedup
                    ? 'در حال ادغام و کشف تناقض...'
                    : hasDedupResults
                      ? 'اجرای مجدد ادغام و ممیزی'
                      : 'اجرای مرحله ۲: ادغام و کشف تناقض'}
                </span>
              </button>
            )}

            {hasOutline && onProceedToOutline && (
              <button
                type="button"
                onClick={onProceedToOutline}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#1E3A5F] dark:bg-[#2B5B9E] px-4 py-2 text-xs font-bold text-white hover:bg-[#162C49] dark:hover:bg-[#356CB8] cursor-pointer shadow-xs"
              >
                <span>ادامه به مرحله ۳: چیدمان فصل‌ها</span>
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {hasIngestedFiles && !hasDedupResults && (
          <div className="rounded-xl border border-[#C6D5E6] dark:border-[#2E486B] bg-[#EEF3F8] dark:bg-[#172436] p-5 text-xs text-[#1E3A5F] dark:text-[#7EB3F5] leading-6">
            فایل‌های مرحله ۱ استخراج شده‌اند، اما هنوز ادغام بدون افت و بررسی تناقض اجرا نشده است. دکمه <strong>«اجرای مرحله ۲: ادغام و کشف تناقض»</strong> را بزنید تا فقط همین مرحله اجرا شود و نتایج را بررسی کنید.
          </div>
        )}

        {auditReport && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-xl border border-[#C7DDD0] dark:border-[#1E4D36] bg-[#F2F7F4] dark:bg-[#112A1E] p-4">
              <div className="text-xs font-medium text-[#14532D] dark:text-[#6EE7B7]">نرخ پوشش دانش یکتا</div>
              <div className="mt-1 text-2xl font-extrabold tabular-nums text-[#14532D] dark:text-[#6EE7B7]">
                {toPersianDigits(auditReport.coveragePercent)}٪
              </div>
              <div className="mt-0.5 text-[11px] text-[#3F6B50]">
                {toPersianDigits(auditReport.uniqueUnitsPreserved)} از{' '}
                {toPersianDigits(auditReport.totalInputUnits)} واحد ورودی
              </div>
            </div>

            <div className="rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-4">
              <div className="text-xs font-medium text-[#57534E] dark:text-[#A8B3C5]">فایل‌های منبع تحلیل‌شده</div>
              <div className="mt-1 text-2xl font-extrabold tabular-nums text-[#1E3A5F] dark:text-[#7EB3F5]">
                {toPersianDigits(auditReport.totalSourceFiles)}
              </div>
              <div className="mt-0.5 text-[11px] text-[#78716C] dark:text-[#8E9BB0]">ردیابی کامل منبع هر بلوک</div>
            </div>

            <div className="rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-4">
              <div className="text-xs font-medium text-[#57534E] dark:text-[#A8B3C5]">تکراری‌های ادغام‌شده (بدون افت)</div>
              <div className="mt-1 text-2xl font-extrabold tabular-nums text-[#1E3A5F] dark:text-[#7EB3F5]">
                {toPersianDigits(auditReport.duplicatesMerged)}
              </div>
              <div className="mt-0.5 text-[11px] text-[#78716C] dark:text-[#8E9BB0]">
                در {toPersianDigits(clusters.length)} خوشه ادغام
              </div>
            </div>

            <div className="rounded-xl border border-[#E6BFB7] dark:border-[#5C2626] bg-[#FDF2F0] dark:bg-[#2D1616] p-4">
              <div className="text-xs font-medium text-[#9A3412] dark:text-[#FCA5A5]">تناقض‌های کشف‌شده</div>
              <div className="mt-1 text-2xl font-extrabold tabular-nums text-[#9A3412] dark:text-[#FCA5A5]">
                {toPersianDigits(conflicts.length)}
              </div>
              <div className="mt-0.5 text-[11px] text-[#9A3412] dark:text-[#FCA5A5]">
                {toPersianDigits(conflicts.filter((c) => c.status !== 'open').length)} مورد تعیین‌تکلیف‌شده
              </div>
            </div>
          </div>
        )}

        {/* Verifiable Engineering Superiority vs Raw LLM (Opus) & Coding Harnesses (Claude Code) */}
        {auditReport && (() => {
          const proof = computeHarnessComparisonProof({
            totalInputUnits: auditReport.totalInputUnits,
            uniqueUnitsPreserved: auditReport.uniqueUnitsPreserved,
            coveragePercent: auditReport.coveragePercent,
            duplicatesMerged: auditReport.duplicatesMerged,
            totalSourceFiles: auditReport.totalSourceFiles,
            conflictsCount: conflicts.length,
            technicalEntitiesTotal: technicalIntegrity?.totalEntitiesInSources,
            technicalEntitiesPreserved: technicalIntegrity?.preservedEntitiesCount,
          });
          return (
            <section
              data-testid="harness-superiority-proof-card"
              className="rounded-xl border border-[#C6D5E6] dark:border-[#2E486B] bg-white dark:bg-[#161D27] p-4 sm:p-5 space-y-4 shadow-[0_1px_2px_rgba(26,24,22,0.03)]"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EAE5DA] dark:border-[#263142] pb-3.5">
                <div className="space-y-0.5">
                  <div className="text-[11px] font-bold text-[#B45309] dark:text-[#FCD34D]">
                    اثبات فنی مزیت معماری (مقایسه واقعی بر اساس حجم همین پروژه)
                  </div>
                  <h3 className="text-sm sm:text-[15px] font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
                    چرا خروجی این موتور از مدل خام (Claude Opus) و Agentها (Claude Code) دقیق‌تر و کم‌هزینه‌تر است؟
                  </h3>
                </div>
                <div className="flex items-center gap-3 rounded-lg border border-[#C7DDD0] dark:border-[#1E4D36] bg-[#F2F7F4] dark:bg-[#112A1E] px-3 py-2 text-xs tabular-nums">
                  <div>
                    <div className="text-[10.5px] font-semibold text-[#14532D] dark:text-[#6EE7B7]">صرفه‌جویی توکن</div>
                    <div className="text-base font-extrabold text-[#14532D] dark:text-[#6EE7B7]">
                      {toPersianDigits(proof.tokenSavingsPercent)}٪ کمتر
                    </div>
                  </div>
                  <div className="h-7 w-px bg-[#C7DDD0] dark:bg-[#112A1E]" />
                  <div>
                    <div className="text-[10.5px] font-semibold text-[#1E3A5F] dark:text-[#7EB3F5]">برآورد هزینه (۳ سطحی / خام)</div>
                    <div className="font-mono text-xs font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]" dir="ltr">
                      {formatUsdClean(proof.estimatedOurMultiTierCostUsd)}{' '}
                      <span className="font-normal text-[#78716C] dark:text-[#8E9BB0] line-through">
                        {formatUsdClean(proof.estimatedRawOpusCostUsd)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {proof.proofPillars.map((pillar) => (
                  <div
                    key={pillar.id}
                    className="rounded-lg border border-[#E6E0D4] dark:border-[#263142] bg-[#FCFBF8] dark:bg-[#131922] p-3.5 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-xs font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">{pillar.titleFa}</h4>
                      <span className="rounded border border-[#C7DDD0] dark:border-[#1E4D36] bg-[#EEF6F0] dark:bg-[#112A1E] px-2 py-0.5 text-[10.5px] font-bold text-[#14532D] dark:text-[#6EE7B7] tabular-nums">
                        {toPersianDigits(pillar.ourMetricFa)}
                      </span>
                    </div>
                    <p className="text-[11.5px] leading-6 text-[#292524] dark:text-[#DCE3EE]">{pillar.detailFa}</p>
                    <p className="text-[11px] leading-5 text-[#9A3412] dark:text-[#FCA5A5]">
                      <strong>ریسک مدل خام / Agent:</strong> {pillar.rawLlmRiskFa}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          );
        })()}

        {/* Deterministic Technical Entity Integrity Gate (0% AI) */}
        {technicalIntegrity && technicalIntegrity.totalEntitiesInSources > 0 && (() => {
          const passed = technicalIntegrity.missingEntities.length === 0;
          const allSamples = [
            ...(technicalIntegrity.samples?.hexAddresses || []),
            ...(technicalIntegrity.samples?.dtcCodes || []),
            ...(technicalIntegrity.samples?.ecuModels || []),
            ...(technicalIntegrity.samples?.mapIdentifiers || []),
          ].slice(0, 14);
          return (
            <div
              data-testid="ecu-technical-integrity-card"
              className={`rounded-xl border p-4 sm:p-5 space-y-4 ${
                passed ? 'border-[#C7DDD0] dark:border-[#1E4D36] bg-white dark:bg-[#161D27]' : 'border-[#E6BFB7] dark:border-[#5C2626] bg-[#FDF2F0] dark:bg-[#2D1616]'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EFECE4] dark:border-[#222D3D] pb-3">
                <div className="flex items-start gap-2.5">
                  <Cpu
                    className={`mt-0.5 h-5 w-5 shrink-0 ${
                      passed ? 'text-[#1E3A5F] dark:text-[#7EB3F5]' : 'text-[#9A3412] dark:text-[#FCA5A5]'
                    }`}
                  />
                  <div>
                    <h3 className="text-sm font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                      ممیزی قطعی ضدتوهم کدهای فنی و مهندسی (۰٪ هوش مصنوعی)
                    </h3>
                    <p className="text-xs text-[#57534E] dark:text-[#A8B3C5] mt-0.5">
                      تطبیق خودکار و دقیق تمام آدرس‌های هگز، کدهای خطای OBD-II، مدل‌های ECU و نام مپ‌های کالیبراسیون میان فایل‌های ورودی و خروجی نهایی
                    </p>
                  </div>
                </div>
                <div className="text-left">
                  <div
                    className={`text-lg font-extrabold tabular-nums ${
                      passed ? 'text-[#14532D] dark:text-[#6EE7B7]' : 'text-[#9A3412] dark:text-[#FCA5A5]'
                    }`}
                  >
                    {toPersianDigits(technicalIntegrity.retentionPercent)}٪ حفظ کامل
                  </div>
                  <div className="text-[11px] text-[#57534E] dark:text-[#A8B3C5] tabular-nums">
                    {toPersianDigits(technicalIntegrity.preservedEntitiesCount)} از{' '}
                    {toPersianDigits(technicalIntegrity.totalEntitiesInSources)} شناسه فنی
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 divide-x divide-x-reverse divide-[#EFECE4] dark:divide-[#263142]">
                <div className="pr-0 sm:pr-2 first:pr-0">
                  <div className="text-[11px] font-semibold text-[#57534E] dark:text-[#A8B3C5]">آدرس‌های هگز (Hex)</div>
                  <div className="mt-1 text-lg font-extrabold tabular-nums text-[#1E3A5F] dark:text-[#7EB3F5]">
                    {toPersianDigits(technicalIntegrity.counts.hexAddresses)}
                  </div>
                </div>
                <div className="pr-3">
                  <div className="text-[11px] font-semibold text-[#57534E] dark:text-[#A8B3C5]">کدهای خطا (DTC)</div>
                  <div className="mt-1 text-lg font-extrabold tabular-nums text-[#1E3A5F] dark:text-[#7EB3F5]">
                    {toPersianDigits(technicalIntegrity.counts.dtcCodes)}
                  </div>
                </div>
                <div className="pr-3">
                  <div className="text-[11px] font-semibold text-[#57534E] dark:text-[#A8B3C5]">مدل‌های ایسیو (ECU)</div>
                  <div className="mt-1 text-lg font-extrabold tabular-nums text-[#1E3A5F] dark:text-[#7EB3F5]">
                    {toPersianDigits(technicalIntegrity.counts.ecuModels)}
                  </div>
                </div>
                <div className="pr-3">
                  <div className="text-[11px] font-semibold text-[#57534E] dark:text-[#A8B3C5]">نام مپ‌ها (WinOLS)</div>
                  <div className="mt-1 text-lg font-extrabold tabular-nums text-[#1E3A5F] dark:text-[#7EB3F5]">
                    {toPersianDigits(technicalIntegrity.counts.mapIdentifiers)}
                  </div>
                </div>
              </div>

              {allSamples.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px]">
                  <span className="font-semibold text-[#57534E] dark:text-[#A8B3C5] ml-1">شناسه‌های راستی‌آزمایی‌شده:</span>
                  {allSamples.map((val) => (
                    <code
                      key={val}
                      dir="ltr"
                      className="rounded border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#1E3A5F] dark:text-[#7EB3F5]"
                    >
                      {val}
                    </code>
                  ))}
                </div>
              )}

              {technicalIntegrity.missingEntities.length > 0 && (
                <div className="rounded-lg border border-[#E6BFB7] dark:border-[#5C2626] bg-white dark:bg-[#161D27] p-3 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#9A3412] dark:text-[#FCA5A5]">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>
                      هشدار امنیتی: {toPersianDigits(technicalIntegrity.missingEntities.length)} شناسه فنی در خروجی نهایی یافت نشد:
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5" dir="ltr">
                    {technicalIntegrity.missingEntities.map((val) => (
                      <code
                        key={`missing-${val}`}
                        className="rounded border border-[#E6BFB7] dark:border-[#5C2626] bg-[#FDF2F0] dark:bg-[#2D1616] px-2 py-0.5 font-mono text-[11px] font-bold text-[#9A3412] dark:text-[#FCA5A5]"
                      >
                        {val}
                      </code>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })()}
      </div>

      {/* Stage 2 Universal Entity-Centric Micro-Routing & Iranian-Market ECU Master Cluster Workbench */}
      {entityMicroRoutingReport && entityMicroRoutingReport.enabled && (
        <section
          data-testid="entity-micro-routing-workbench"
          className="rounded-xl border border-[#C7DDD0] dark:border-[#1E4D36] bg-white dark:bg-[#161D27] p-4 sm:p-5 space-y-5 shadow-[0_1px_2px_rgba(26,24,22,0.03)]"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EFECE4] dark:border-[#222D3D] pb-3.5">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 rounded-md border border-[#C7DDD0] dark:border-[#1E4D36] bg-[#EEF6F0] dark:bg-[#112A1E] px-2.5 py-0.5 text-[11px] font-bold text-[#14532D] dark:text-[#6EE7B7]">
                <Layers className="h-3.5 w-3.5" />
                <span>گردش‌کار جدید مرحله ۲ · خوشه‌بندی موضوعی ایسیوهای بازار ایران (ایرانی، چینی، کره‌ای)</span>
              </div>
              <h3 className="text-sm sm:text-base font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                مسیریابی تک‌خطی مطالب پراکنده با حفظ ارجاع در مبدأ و تجمیع بر اساس موتور و نسل
              </h3>
              <p className="text-xs text-[#57534E] dark:text-[#A8B3C5] leading-6">
                تمامی جملات و نکات پراکنده مربوط به ایسیوهای زیمنس، بوش، دلفی، والیو J34، ساژم، کیسنس/SSAT، ایزی‌یو، غرب استیل/MAW، ACS و کفیکو که در میانه فصول عمومی (داینو، ترمودینامیک، سنسورها و...) قرار داشتند، به زیرفصلِ موتور/نسلِ همان ایسیو منتقل شده و در فصل مبدأ ارجاع متقابل ثبت گردید.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-xs tabular-nums">
              <div className="rounded-lg border border-[#C7DDD0] dark:border-[#1E4D36] bg-[#F2F7F4] dark:bg-[#112A1E] px-3 py-2 text-center">
                <div className="text-[10.5px] font-semibold text-[#14532D] dark:text-[#6EE7B7]">نکات تک‌خطی شکارشده</div>
                <div className="text-base font-extrabold text-[#14532D] dark:text-[#6EE7B7]">
                  {toPersianDigits(entityMicroRoutingReport.totalRoutedExtracts)} مورد
                </div>
              </div>
              <div className="rounded-lg border border-[#C6D5E6] dark:border-[#2E486B] bg-[#EEF3F8] dark:bg-[#172436] px-3 py-2 text-center">
                <div className="text-[10.5px] font-semibold text-[#1E3A5F] dark:text-[#7EB3F5]">ارجاع‌های ثبت‌شده در مبدأ</div>
                <div className="text-base font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
                  {toPersianDigits(entityMicroRoutingReport.crossReferencesInsertedCount)} ارجاع
                </div>
              </div>
              <div className="rounded-lg border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-2 text-center">
                <div className="text-[10.5px] font-semibold text-[#57534E] dark:text-[#A8B3C5]">خوشه‌های مرجع فعال</div>
                <div className="text-base font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                  {toPersianDigits(entityMicroRoutingReport.clustersSummary.length)} بخش جامع
                </div>
              </div>
            </div>
          </div>

          {/* Master ECU & Technical Clusters Grid */}
          <div className="space-y-2.5">
            <div className="text-xs font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
              ساختار بخش‌های جامع ایسیوها و زیرفصل‌های استاندارد (بر اساس خانواده موتور و نسل):
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {entityMicroRoutingReport.clustersSummary.map((cl) => (
                <div
                  key={cl.familyId}
                  className="rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-[#FCFBF8] dark:bg-[#131922] p-3.5 space-y-2"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="font-extrabold text-xs text-[#1A1816] dark:text-[#E8ECF2]">{cl.masterTitleFa}</div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="rounded border border-[#C6D5E6] dark:border-[#2E486B] bg-[#EEF3F8] dark:bg-[#172436] px-2 py-0.5 text-[10.5px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5] tabular-nums">
                        {toPersianDigits(cl.totalUnitsCount)} واحد
                      </span>
                      {cl.routedExtractsCount > 0 && (
                        <span className="rounded border border-[#C7DDD0] dark:border-[#1E4D36] bg-[#EEF6F0] dark:bg-[#112A1E] px-2 py-0.5 text-[10.5px] font-bold text-[#14532D] dark:text-[#6EE7B7] tabular-nums">
                          +{toPersianDigits(cl.routedExtractsCount)} تزریق تک‌خطی
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="text-[11px] text-[#57534E] dark:text-[#A8B3C5]">{cl.marketCoverageFa}</p>
                  {cl.subChapterTitles.length > 0 && (
                    <div className="space-y-1 pt-1 border-t border-[#EFECE4] dark:border-[#222D3D]">
                      <div className="text-[10.5px] font-bold text-[#78716C] dark:text-[#8E9BB0]">
                        زیرفصل‌های تجمیع‌شده ({toPersianDigits(cl.subChapterTitles.length)} زیرفصل):
                      </div>
                      <ul className="space-y-1 text-[11px] text-[#292524] dark:text-[#DCE3EE] pr-3 list-disc">
                        {cl.subChapterTitles.map((sub, idx) => (
                          <li key={idx} className="leading-5">
                            {sub}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Filterable Single-Line & Sub-Block Routed Extracts Ledger */}
          {entityMicroRoutingReport.extractRecords.length > 0 && (
            <div className="space-y-3 pt-2 border-t border-[#EFECE4] dark:border-[#222D3D]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                  ردیاب جملات و نکات تک‌خطی منتقل‌شده به خوشه مرجع (با حفظ ارجاع در فصل مبدأ):
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedFamilyFilter('all')}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                      selectedFamilyFilter === 'all'
                        ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white'
                        : 'border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] text-[#57534E] dark:text-[#A8B3C5] hover:bg-[#EFECE4] dark:hover:bg-[#232E3E]'
                    }`}
                  >
                    همه ({toPersianDigits(entityMicroRoutingReport.extractRecords.length)})
                  </button>
                  {Array.from(
                    new Set(entityMicroRoutingReport.extractRecords.map((r) => r.familyId))
                  ).map((famId) => {
                    const count = entityMicroRoutingReport.extractRecords.filter(
                      (r) => r.familyId === famId
                    ).length;
                    const label =
                      entityMicroRoutingReport.extractRecords.find((r) => r.familyId === famId)
                        ?.familyShortNameFa || famId;
                    return (
                      <button
                        key={famId}
                        type="button"
                        onClick={() => setSelectedFamilyFilter(famId)}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                          selectedFamilyFilter === famId
                            ? 'bg-[#14532D] dark:bg-[#1D6B40] text-white'
                            : 'border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] text-[#57534E] dark:text-[#A8B3C5] hover:bg-[#EFECE4] dark:hover:bg-[#232E3E]'
                        }`}
                      >
                        {label} ({toPersianDigits(count)})
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="max-h-[420px] overflow-y-auto space-y-2.5 pr-1">
                {entityMicroRoutingReport.extractRecords
                  .filter(
                    (r) => selectedFamilyFilter === 'all' || r.familyId === selectedFamilyFilter
                  )
                  .slice(0, 40)
                  .map((rec) => (
                    <div
                      key={rec.id}
                      className="rounded-lg border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-3 text-xs space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                          از: {rec.sourceFileName} · {rec.originChapterTitleFa}
                        </span>
                        <span className="rounded border border-[#C7DDD0] dark:border-[#1E4D36] bg-[#EEF6F0] dark:bg-[#112A1E] px-2 py-0.5 text-[10.5px] font-bold text-[#14532D] dark:text-[#6EE7B7]">
                          مقصد: {rec.familyShortNameFa} ⟵ {rec.targetSubChapterTitleFa}
                        </span>
                      </div>
                      <p className="text-[#292524] dark:text-[#DCE3EE] leading-6 bg-white dark:bg-[#161D27] rounded border border-[#EFECE4] dark:border-[#222D3D] p-2">
                        <strong>متن فنی منتقل‌شده:</strong> {rec.extractedTextSnippet}
                      </p>
                      <p className="text-[11px] text-[#14532D] dark:text-[#6EE7B7] font-medium">
                        {rec.crossReferenceTextFa}
                      </p>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Deterministic Numeric Discrepancy & Statistical Comparison Module (Tables & Charts) */}
      <NumericDiscrepancyAnalyzer report={numericDiscrepancyReport} />

      {/* Conflicts Section */}
      <section className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#E2DDD3] dark:border-[#263142] pb-2.5">
          <div className="flex items-center gap-2 text-sm font-bold text-[#1A1816] dark:text-[#E8ECF2]">
            <AlertTriangle className="h-4 w-4 text-[#9A3412] dark:text-[#FCA5A5]" />
            <span>جدول تناقض‌های واقعی میان فایل‌ها (حفظ هر دو روایت)</span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-xs text-[#78716C] dark:text-[#8E9BB0]">
              هیچ روایتی بدون تصمیم شما حذف نمی‌شود
            </span>
            {onRescanConflicts && (
              <button
                type="button"
                disabled={rescanningConflicts}
                onClick={() => void onRescanConflicts()}
                title="پالایش مجدد با الگوریتم دقیق ضدخطا و تأیید معنایی برای حذف موارد مکمل و حفظ تنها تناقض‌های واقعی"
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#C6D5E6] dark:border-[#2E486B] bg-[#EEF3F8] dark:bg-[#172436] px-3 py-1 text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#DFEAF5] dark:hover:bg-[#1F314A] disabled:opacity-50 cursor-pointer"
              >
                {rescanningConflicts ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                <span>
                  {rescanningConflicts ? 'در حال پالایش دقیق...' : 'پالایش مجدد تناقض‌ها'}
                </span>
              </button>
            )}
          </div>
        </div>

        {conflicts.length === 0 ? (
          <div className="rounded-xl border border-[#C7DDD0] dark:border-[#1E4D36] bg-[#F2F7F4] dark:bg-[#112A1E] p-5 flex items-center gap-3 text-sm text-[#14532D] dark:text-[#6EE7B7]">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            <span>
              هیچ تناقض عددی یا محتوایی میان فایل‌های ورودی شناسایی نشد.
            </span>
          </div>
        ) : (
          <div className="space-y-4">
            {conflicts.map((conf) => {
              const badge = STATUS_LABELS[conf.status] || STATUS_LABELS.open;
              const isGrounding = groundingConflictId === conf.id;
              const isResolving = resolvingConflictId === conf.id;
              const note = notesById[conf.id] ?? conf.resolutionNote ?? '';

              return (
                <div
                  key={conf.id}
                  className="rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-4 sm:p-5 space-y-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFECE4] dark:border-[#222D3D] pb-3">
                    <div className="font-bold text-sm text-[#1A1816] dark:text-[#E8ECF2]">{conf.topic}</div>
                    <span
                      className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-[11px] font-semibold ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                  </div>

                  {/* Side-by-side comparison */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    <div className="rounded-lg border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-3.5 space-y-1.5">
                      <div className="text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                        روایت ۱ · {conf.fileAName}
                      </div>
                      <p className="text-xs sm:text-[13px] leading-7 text-[#292524] dark:text-[#DCE3EE]">
                        {conf.excerptA}
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-3.5 space-y-1.5">
                      <div className="text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                        روایت ۲ · {conf.fileBName}
                      </div>
                      <p className="text-xs sm:text-[13px] leading-7 text-[#292524] dark:text-[#DCE3EE]">
                        {conf.excerptB}
                      </p>
                    </div>
                  </div>

                  {/* Google Search Grounding Result */}
                  {conf.webGroundingJson && (
                    <div className="rounded-lg border border-[#D7CBE6] dark:border-[#43336B] bg-[#F7F4FA] dark:bg-[#221A33] p-3.5 space-y-2.5">
                      <div className="flex items-center gap-2 text-xs font-bold text-[#5B21B6] dark:text-[#C4B5FD]">
                        <Globe className="h-4 w-4 shrink-0" />
                        <span>نتیجه راستی‌آزمایی با جستجوی گوگل</span>
                      </div>
                      <p className="text-xs sm:text-[13px] leading-7 text-[#292524] dark:text-[#DCE3EE]">
                        {conf.webGroundingJson.summary}
                      </p>
                      {conf.webGroundingJson.sources?.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {conf.webGroundingJson.sources.map((s, i) => (
                            <a
                              key={i}
                              href={s.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-md border border-[#D7CBE6] dark:border-[#43336B] bg-white dark:bg-[#161D27] px-2.5 py-1 text-[11px] font-medium text-[#5B21B6] dark:text-[#C4B5FD] hover:bg-[#EFEAF7] dark:hover:bg-[#232E3E]"
                            >
                              <ExternalLink className="h-3 w-3 shrink-0" />
                              <span className="max-w-[220px] truncate">{s.title}</span>
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Resolution Controls */}
                  <div className="flex flex-col gap-3 pt-1">
                    <input
                      type="text"
                      value={note}
                      onChange={(e) =>
                        setNotesById((prev) => ({ ...prev, [conf.id]: e.target.value }))
                      }
                      placeholder="یادداشت ویراستار درباره این تناقض (اختیاری)..."
                      className="w-full rounded-lg border border-[#D6D0C4] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-2 text-xs text-[#1A1816] dark:text-[#E8ECF2] focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:bg-white dark:focus:bg-[#161D27] focus:outline-none"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={isGrounding}
                        onClick={() => onCheckConflictWithGoogle(conf.id)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D7CBE6] dark:border-[#43336B] bg-[#F7F4FA] dark:bg-[#221A33] px-3.5 py-1.5 text-xs font-bold text-[#5B21B6] dark:text-[#C4B5FD] hover:bg-[#ECE5F5] dark:hover:bg-[#2D2145] disabled:opacity-50 cursor-pointer"
                      >
                        {isGrounding ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Globe className="h-3.5 w-3.5" />
                        )}
                        بررسی با جستجوی گوگل
                      </button>

                      <button
                        type="button"
                        disabled={isResolving}
                        onClick={() => onResolveConflict(conf.id, 'keep_both', note)}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[#C6D5E6] dark:border-[#2E486B] bg-[#EEF3F8] dark:bg-[#172436] px-3 py-1.5 text-xs font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#E1EBF5] dark:hover:bg-[#1F314A] cursor-pointer"
                      >
                        حفظ هر دو در سند
                      </button>

                      <button
                        type="button"
                        disabled={isResolving}
                        onClick={() => onResolveConflict(conf.id, 'choose_a', note)}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[#D6D0C4] dark:border-[#334155] bg-white dark:bg-[#161D27] px-3 py-1.5 text-xs font-semibold text-[#1A1816] dark:text-[#E8ECF2] hover:bg-[#F5F3EE] dark:hover:bg-[#232E3E] cursor-pointer"
                      >
                        تأیید روایت ۱
                      </button>

                      <button
                        type="button"
                        disabled={isResolving}
                        onClick={() => onResolveConflict(conf.id, 'choose_b', note)}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[#D6D0C4] dark:border-[#334155] bg-white dark:bg-[#161D27] px-3 py-1.5 text-xs font-semibold text-[#1A1816] dark:text-[#E8ECF2] hover:bg-[#F5F3EE] dark:hover:bg-[#232E3E] cursor-pointer"
                      >
                        تأیید روایت ۲
                      </button>

                      {conf.webGroundingJson && (
                        <button
                          type="button"
                          disabled={isResolving}
                          onClick={() =>
                            onResolveConflict(
                              conf.id,
                              'resolved_web',
                              note || conf.webGroundingJson?.summary.slice(0, 220) || ''
                            )
                          }
                          className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-[#5B21B6] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#4C1D95] cursor-pointer"
                        >
                          ثبت نتیجه جستجوی گوگل
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Per-File Coverage Table */}
      {perFileCoverage.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[#1A1816] dark:text-[#E8ECF2] border-b border-[#E2DDD3] dark:border-[#263142] pb-2">
            <FileCheck2 className="h-4 w-4 text-[#1E3A5F] dark:text-[#7EB3F5]" />
            <span>پوشش محتوا به تفکیک هر فایل ورودی</span>
          </div>
          <div className="overflow-x-auto mobile-responsive-table-container touch-pan-x rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27]">
            <table className="w-full border-collapse text-right text-xs">
              <thead>
                <tr className="bg-[#FAF9F6] dark:bg-[#0D1117] text-[#57534E] dark:text-[#A8B3C5] border-b border-[#E2DDD3] dark:border-[#263142]">
                  <th className="px-4 py-3 font-bold">نام فایل</th>
                  <th className="px-4 py-3 font-bold">نقش</th>
                  <th className="px-4 py-3 font-bold">واحدهای ورودی</th>
                  <th className="px-4 py-3 font-bold">واحدهای پوشش‌داده‌شده</th>
                  <th className="px-4 py-3 font-bold">درصد پوشش</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE4] dark:divide-[#263142]">
                {perFileCoverage.map((row) => (
                  <tr key={row.fileId}>
                    <td className="px-4 py-2.5 font-semibold text-[#1A1816] dark:text-[#E8ECF2]" dir="auto">
                      {row.fileName}
                    </td>
                    <td className="px-4 py-2.5 text-[#57534E] dark:text-[#A8B3C5]">
                      {row.role === 'master'
                        ? 'مرجع (Master)'
                        : row.role === 'supplement'
                          ? 'تکمیلی'
                          : 'استاندارد'}
                    </td>
                    <td className="px-4 py-2.5 tabular-nums">{toPersianDigits(row.totalUnits)}</td>
                    <td className="px-4 py-2.5 tabular-nums">{toPersianDigits(row.coveredUnits)}</td>
                    <td className="px-4 py-2.5 font-bold tabular-nums text-[#14532D] dark:text-[#6EE7B7]">
                      {toPersianDigits(row.coveragePercent)}٪
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Dedup Clusters Inspector */}
      {clusters.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[#1A1816] dark:text-[#E8ECF2] border-b border-[#E2DDD3] dark:border-[#263142] pb-2">
            <Layers className="h-4 w-4 text-[#1E3A5F] dark:text-[#7EB3F5]" />
            <span>خوشه‌های ادغام بدون افت ({toPersianDigits(clusters.length)} مورد)</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {clusters.slice(0, 20).map((cl) => (
              <div
                key={cl.id}
                className="rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-3.5 space-y-1.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                    {cl.matchType === 'lossless_union'
                      ? 'ادغام بدون افت (Lossless Union)'
                      : cl.matchType === 'exact_hash'
                        ? 'حذف تکرار دقیق'
                        : 'ادغام هم‌پوشانی بالا'}
                  </span>
                  <span className="tabular-nums text-[#78716C] dark:text-[#8E9BB0]">
                    شباهت {toPersianDigits(Math.round(cl.similarityScore * 100))}٪
                  </span>
                </div>
                <p className="text-[#57534E] dark:text-[#A8B3C5] leading-6">{cl.losslessSummary}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
