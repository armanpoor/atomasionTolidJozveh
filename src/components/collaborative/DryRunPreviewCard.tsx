import React, { useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, ShieldAlert, Sparkles, X } from 'lucide-react';
import type { ProjectHealthMonitorReport } from '../../lib/masterEncyclopedia/smartClusteringAndHealthMonitor';

export interface DryRunPreviewData {
  gatekeeperDecision: string;
  gatekeeperReasonFa: string;
  detectedVolumeTitle: string;
  brokenTablesMergedCount: number;
  primaryCluster: {
    familyId: string;
    clusterTitleFa: string;
    subChapterTitleFa: string;
  };
  crossReferenceRoutedCount: number;
  routedLinesPreview: Array<{
    originChapterTitle: string;
    targetClusterTitleFa: string;
    targetSubChapterTitleFa: string;
    signals: string[];
  }>;
  phoneticCorrectionsCount: number;
  tokenAccounting: {
    inputHexCount: number;
    outputHexCount: number;
    inputDtcCount: number;
    outputDtcCount: number;
    zeroLossVerified: boolean;
  };
  healthReport: ProjectHealthMonitorReport;
}

interface Props {
  preview: DryRunPreviewData;
  onClose: () => void;
}

export const DryRunPreviewCard: React.FC<Props> = ({ preview, onClose }) => {
  const [expanded, setExpanded] = useState(true);
  const isRejected = preview.gatekeeperDecision === 'rejected';

  return (
    <section
      aria-label="پیش‌نمایش خوشه‌بندی هوشمند"
      data-testid="dry-run-preview-card"
      className="mt-4 rounded-xl border border-[#C6D4E6] dark:border-[#2C4263] bg-[#F7FAFD] dark:bg-[#131C28] text-xs text-[#1A1816] dark:text-[#E8ECF2]"
    >
      {/* Summary Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {isRejected ? (
            <ShieldAlert className="h-4 w-4 shrink-0 text-[#9E2A2B] dark:text-[#FCA5A5]" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1F6B43] dark:text-[#6EE7B7]" />
          )}
          <span className="font-bold text-[#1A1816] dark:text-[#E8ECF2]">
            {isRejected
              ? 'دروازه‌بان: محتوا غیرمرتبط با حوزه خودرو تشخیص داده شد'
              : `تأیید حوزه خودرو · سلامت ساختار ${preview.healthReport.healthScorePercent}%`}
          </span>
          <span aria-hidden="true" className="text-[#9E9589] dark:text-[#5B6B82]">·</span>
          <span className="truncate text-[#1E3A5F] dark:text-[#7EB3F5] font-medium">
            {preview.detectedVolumeTitle}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="dry-run-toggle-details"
            aria-expanded={expanded}
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-lg border border-[#D4DFED] dark:border-[#2C4263] bg-white dark:bg-[#192332] px-2.5 py-1 text-[11px] font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#EEF4FB] dark:hover:bg-[#223146] cursor-pointer"
          >
            <span>{expanded ? 'بستن جزئیات' : 'جزئیات گزارش'}</span>
            {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن پیش‌نمایش خوشه‌بندی"
            className="flex h-[34px] w-[34px] items-center justify-center rounded-lg text-[#6B645B] dark:text-[#8E9BB0] hover:bg-[#E7EFF8] dark:hover:bg-[#223146] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Collapsible Detailed Clustering & Health Breakdown */}
      {expanded && (
        <div className="border-t border-[#DCE6F2] dark:border-[#243652] px-4 py-3.5 space-y-3">
          {preview.gatekeeperReasonFa && (
            <p className="text-xs leading-6 text-[#3E3934] dark:text-[#CBD5E1]">
              {preview.gatekeeperReasonFa}
            </p>
          )}

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div className="rounded-lg border border-[#E2EAF3] dark:border-[#263852] bg-white dark:bg-[#161D27] p-3">
              <p className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">جلد و خوشه اصلی مقصد</p>
              <p className="mt-1 font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                {preview.primaryCluster.clusterTitleFa}
              </p>
              <p className="mt-0.5 text-[11px] text-[#1E3A5F] dark:text-[#7EB3F5]">
                {preview.primaryCluster.subChapterTitleFa}
              </p>
            </div>

            <div className="rounded-lg border border-[#E2EAF3] dark:border-[#263852] bg-white dark:bg-[#161D27] p-3">
              <p className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
                مسیریابی متقاطع و ترمیم جدول
              </p>
              <p className="mt-1 font-bold text-[#1A1816] dark:text-[#E8ECF2] tabular-nums">
                {preview.crossReferenceRoutedCount} خط ارجاع (↗ / ↙) ·{' '}
                {preview.brokenTablesMergedCount} جدول ترمیم‌شده
              </p>
              {preview.phoneticCorrectionsCount > 0 && (
                <p className="mt-0.5 text-[11px] text-[#1F6B43] dark:text-[#6EE7B7] tabular-nums">
                  {preview.phoneticCorrectionsCount} اصطلاح آوایی اصلاح شد
                </p>
              )}
            </div>

            <div className="rounded-lg border border-[#E2EAF3] dark:border-[#263852] bg-white dark:bg-[#161D27] p-3">
              <p className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
                حسابداری توکن‌های حیاتی (Zero-Loss)
              </p>
              <p className="mt-1 font-bold text-[#1F6B43] dark:text-[#6EE7B7] tabular-nums">
                هگز: {preview.tokenAccounting.outputHexCount}/{preview.tokenAccounting.inputHexCount} ·
                DTC: {preview.tokenAccounting.outputDtcCount}/{preview.tokenAccounting.inputDtcCount}
              </p>
              <p className="mt-0.5 text-[11px] text-[#5A544C] dark:text-[#A8B3C5]">
                {preview.tokenAccounting.zeroLossVerified
                  ? 'حفظ ۱۰۰٪ اعداد و آدرس‌های هگز تأیید شد'
                  : 'بررسی تطابق آدرس‌های فنی'}
              </p>
            </div>
          </div>

          {preview.routedLinesPreview.length > 0 && (
            <div className="rounded-lg border border-[#DCE6F2] dark:border-[#263852] bg-white dark:bg-[#161D27] p-3">
              <p className="mb-1.5 flex items-center gap-1.5 font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span>گزاره‌های منتقل‌شده به خوشه‌های تخصصی دیگر (↗ / ↙):</span>
              </p>
              <ul className="space-y-1 text-[11px] text-[#3E3934] dark:text-[#CBD5E1]">
                {preview.routedLinesPreview.map((item, idx) => (
                  <li key={idx} className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-[#1E3A5F] dark:text-[#7EB3F5]">
                      ↗ از «{item.originChapterTitle}»
                    </span>
                    <span>به</span>
                    <span className="font-bold text-[#1F6B43] dark:text-[#6EE7B7]">
                      «{item.targetSubChapterTitleFa}»
                    </span>
                    <span className="text-[#6B645B] dark:text-[#8E9BB0]">
                      ({item.signals.join('، ')})
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {preview.healthReport.ecuCompletenessSnapshot.length > 0 && (
            <div className="rounded-lg border border-[#DCE6F2] dark:border-[#263852] bg-white dark:bg-[#161D27] p-3">
              <p className="mb-2 font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                پایش سلامت پوشش پارامترهای ریمپ در کتابخانه مرجع:
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {preview.healthReport.ecuCompletenessSnapshot.slice(0, 4).map((ecu) => (
                  <div
                    key={ecu.familyId}
                    className="flex items-center justify-between rounded-lg border border-[#EFEAE0] dark:border-[#222D3D] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-1.5"
                  >
                    <span className="font-medium text-[#1A1816] dark:text-[#E8ECF2]">
                      {ecu.shortNameFa}
                    </span>
                    <span className="font-bold text-[#1E3A5F] dark:text-[#7EB3F5] tabular-nums">
                      {ecu.coveragePercent}% ({10 - ecu.missingCount}/10)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
