import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileCode2,
  GitCompare,
  Image as ImageIcon,
  Layers,
  ShieldAlert,
  ShieldCheck,
  Video,
} from 'lucide-react';
import type { Session5ADiffScorecard } from '../lib/masterEncyclopedia/notebook20LessonsPart1Shared';

interface Session5AScorecardViewProps {
  scorecard: Session5ADiffScorecard;
  onDownload: (format: 'md' | 'json' | 'dedup' | 'visuals' | 'visuals-md') => void;
  downloadingFmt: string | null;
}

type Session5ASubTab = 'overview' | 'dedup' | 'deferred' | 'visuals' | 'quarantine';

export const Session5AScorecardView: React.FC<Session5AScorecardViewProps> = ({
  scorecard,
  onDownload,
  downloadingFmt,
}) => {
  const [subTab, setSubTab] = useState<Session5ASubTab>('overview');
  const [dedupFilter, setDedupFilter] = useState<string>('ALL');
  const [visualsChapterFilter, setVisualsChapterFilter] = useState<string>('ALL');

  const filteredDedup = useMemo(() => {
    if (dedupFilter === 'ALL') return scorecard.dedupDecisionLedger;
    return scorecard.dedupDecisionLedger.filter((d) => d.status === dedupFilter);
  }, [scorecard.dedupDecisionLedger, dedupFilter]);

  const filteredVisuals = useMemo(() => {
    if (visualsChapterFilter === 'ALL') return scorecard.missingVisualsManifest;
    return scorecard.missingVisualsManifest.filter(
      (v) => v.targetChapterId === visualsChapterFilter
    );
  }, [scorecard.missingVisualsManifest, visualsChapterFilter]);

  return (
    <div data-testid="session5a-scorecard-view" className="space-y-4">
      {/* Top Action & Proof Header */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                سشن ۵A: نیمه اول کتاب ۲۰ درسی (دروس ۱ تا ۱۰) · ادغام قطعی بدون تکرار
              </h3>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              مالک انحصاری: <span className="font-bold">{scorecard.ownerDisplayName}</span> (
              <span className="font-mono">{scorecard.ownerEmail}</span>) · منبع:{' '}
              <span className="font-mono">{scorecard.sourceFileName}</span> ({scorecard.notebookNameFa} ·{' '}
              {scorecard.exportDateFa})
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { fmt: 'md', label: 'دانلود Markdown' },
                { fmt: 'json', label: 'کارت امتیاز JSON' },
                { fmt: 'dedup', label: 'لجر Dedup + 5B' },
                { fmt: 'visuals', label: '۴۳ شکل JSON' },
                { fmt: 'visuals-md', label: '۴۳ شکل MD' },
              ] as const
            ).map((btn) => (
              <button
                key={btn.fmt}
                type="button"
                disabled={downloadingFmt === btn.fmt}
                onClick={() => onDownload(btn.fmt)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-[11px] font-bold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 transition disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        {/* Exact Byte Conservation Bar */}
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/25 px-3.5 py-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-extrabold text-emerald-900 dark:text-emerald-200">
              معادله پایستگی ۱۰۰٪ بایت (Byte Conservation):{' '}
              {scorecard.byteConservation.exactMatch ? 'تأیید دقیق (EXACT MATCH)' : 'خطا'}
            </span>
            <span className="font-mono tabular-nums text-[11px] text-emerald-800 dark:text-emerald-300" dir="ltr">
              {scorecard.byteConservation.half1ActiveBytes.toLocaleString('en-US')} +{' '}
              {scorecard.byteConservation.deferredToPart2Bytes.toLocaleString('en-US')} +{' '}
              {scorecard.byteConservation.quarantinedArtifactBytes.toLocaleString('en-US')} ==={' '}
              {scorecard.byteConservation.totalSourceBytes.toLocaleString('en-US')} B
            </span>
          </div>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-600 dark:text-slate-400 font-mono">
            <span>Source SHA-256: {scorecard.sourceFileSha256.slice(0, 16)}…</span>
            <span>Output SHA-256: {scorecard.outputSha256.slice(0, 16)}…</span>
            <span>ترتیب دروس: {scorecard.half1OrderedSequence.join(' ← ')}</span>
          </div>
        </div>

        {/* KPI Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {[
            {
              label: 'دروس فعال نیمه اول',
              value: `${scorecard.half1LessonsParsed} / 10`,
              sub: `${scorecard.chapterRoutes.length} فصل در ۴ جلد موجود`,
            },
            {
              label: 'کلمات تزریق‌شده',
              value: scorecard.half1InjectedWordCount.toLocaleString('en-US'),
              sub: `از ${scorecard.half1RawWordCount.toLocaleString('en-US')} کلمه خام`,
            },
            {
              label: 'هم‌پوشانی‌زدایی H3',
              value: `${scorecard.dedupSummary.totalSubsectionsAudited} زیربخش`,
              sub: `${scorecard.dedupSummary.duplicateBulkPreventedWords.toLocaleString('en-US')} کلمه تکراری حذف شد`,
            },
            {
              label: 'بلوپرینت شکل (🖼️)',
              value: `${scorecard.half1FiguresCount} شکل`,
              sub: `${scorecard.half1FormulaBlocksCount} فرمول $$ دست‌نخورده`,
            },
            {
              label: 'معوق به سشن ۵B',
              value: `${scorecard.half2DeferredWordCount.toLocaleString('en-US')} کلمه`,
              sub: `${scorecard.half2DeferredLessonsCount} بخش · ${scorecard.half2DeferredFiguresCount} شکل`,
            },
            {
              label: 'پیوند دوطرفه و تله‌ها',
              value: `${scorecard.bidirectionalCrossRefPairsCount} جفت A⇄B`,
              sub: `${scorecard.antiBrickTrapsAddedCount} تله ضد-بریک جدید`,
            },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-2.5"
            >
              <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                {kpi.label}
              </div>
              <div className="mt-1 text-sm font-extrabold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {kpi.value}
              </div>
              <div className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                {kpi.sub}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-2">
        {(
          [
            { id: 'overview', label: 'حسگرها، مسیریابی و ویدئوهای مرجع', icon: ShieldCheck },
            {
              id: 'dedup',
              label: `دفتر هم‌پوشانی‌زدایی (${scorecard.dedupDecisionLedger.length})`,
              icon: GitCompare,
            },
            {
              id: 'deferred',
              label: `دفتر تعویق نیمه دوم ۵B (${scorecard.deferredToPart2Ledger.length})`,
              icon: Layers,
            },
            {
              id: 'visuals',
              label: `مانیفست ۴۳ بلوپرینت شکل (${scorecard.missingVisualsManifest.length})`,
              icon: ImageIcon,
            },
            {
              id: 'quarantine',
              label: `قرنطینه (${scorecard.removedArtifactsLedger.length})`,
              icon: ShieldAlert,
            },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              data-testid={`session5a-subtab-${t.id}`}
              onClick={() => setSubTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                active
                  ? 'bg-slate-900 dark:bg-sky-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Sub-tab 1: Overview — Sensors + Chapter Routes + Source Video Refs */}
      {subTab === 'overview' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {scorecard.sensors.map((sensor) => (
              <div
                key={sensor.name}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
                    {sensor.titleFa}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-bold font-mono ${
                      sensor.status === 'PASS'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-rose-700 dark:text-rose-400'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {sensor.status}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                  {sensor.summaryFa}
                </p>
              </div>
            ))}
          </div>

          {/* 7 Routed Chapters Table */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-xs font-extrabold text-slate-900 dark:text-slate-100">
              مسیریابی ۷ فصل جدید در ۴ جلد موجود کتابخانه مرجع (صفر جلد جدید)
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-50/60 dark:bg-slate-950/40 text-[11px] text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-3 py-2 font-bold">فصل مقصد</th>
                    <th className="px-3 py-2 font-bold">جلد موجود</th>
                    <th className="px-3 py-2 font-bold">دروس منبع</th>
                    <th className="px-3 py-2 font-bold">کلمات</th>
                    <th className="px-3 py-2 font-bold">شکل‌ها</th>
                    <th className="px-3 py-2 font-bold">لینک دوطرفه</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {scorecard.chapterRoutes.map((ch) => (
                    <tr key={ch.chapterId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-3 py-2 font-bold text-slate-800 dark:text-slate-100">
                        <div>{ch.titleFa}</div>
                        <div className="text-[10px] font-mono text-slate-500">{ch.chapterId}</div>
                      </td>
                      <td className="px-3 py-2 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                        {ch.volumeId}
                      </td>
                      <td className="px-3 py-2 font-mono tabular-nums text-slate-700 dark:text-slate-200">
                        {ch.sourceLessons.map((l) => `L${l}`).join(', ')}
                      </td>
                      <td className="px-3 py-2 font-mono tabular-nums text-slate-700 dark:text-slate-200">
                        {ch.wordCount.toLocaleString('en-US')}
                      </td>
                      <td className="px-3 py-2 font-mono tabular-nums text-slate-700 dark:text-slate-200">
                        {ch.figureBlueprintsCount}
                      </td>
                      <td className="px-3 py-2 font-mono tabular-nums text-slate-700 dark:text-slate-200">
                        {ch.crossRefCount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Preserved Source Video Refs */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900 dark:text-slate-100">
              <Video className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              ردپای ساختاریافته ویدئوهای مرجع استخراج‌شده پیش از قرنطینه فوترها (sourceVideoRefs)
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {scorecard.sourceVideoRefs.map((ref) => (
                <div
                  key={ref.lessonNumber}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 p-2.5 text-[11px]"
                >
                  <div className="flex items-center justify-between gap-2 font-bold text-slate-800 dark:text-slate-100">
                    <span>درس {ref.lessonNumber}</span>
                    <span className="font-mono text-[10px] text-slate-500">
                      {ref.targetChapterId}
                    </span>
                  </div>
                  <div className="mt-1 text-slate-600 dark:text-slate-300 leading-relaxed">
                    {ref.videoFileNames.length > 0
                      ? ref.videoFileNames.join(' · ')
                      : ref.rawFilesLineFa}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Sub-tab 2: DedupDecisionLedger */}
      {subTab === 'dedup' && (
        <div
          data-testid="session5a-dedup-ledger-panel"
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800">
            <div className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
              دفتر ممیزی هم‌پوشانی‌زدایی سطح بلوک (DedupDecisionLedger · {filteredDedup.length} زیربخش)
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              {(
                [
                  { id: 'ALL', label: `همه (${scorecard.dedupDecisionLedger.length})` },
                  {
                    id: 'EXCLUSIVE_NEW',
                    label: `کاملاً جدید (${scorecard.dedupSummary.exclusiveNewCount})`,
                  },
                  {
                    id: 'DELTA_ENRICHMENT',
                    label: `دلتای تکمیلی (${scorecard.dedupSummary.deltaEnrichmentCount})`,
                  },
                  {
                    id: 'ALREADY_COVERED_CROSSREF',
                    label: `ارجاع متقابل بدون تکرار (${scorecard.dedupSummary.alreadyCoveredCrossRefCount})`,
                  },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setDedupFilter(f.id)}
                  className={`rounded-lg px-2.5 py-1 font-bold transition ${
                    dedupFilter === f.id
                      ? 'bg-slate-900 dark:bg-sky-600 text-white'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto max-h-[520px]">
            <table className="w-full text-right text-xs">
              <thead className="sticky top-0 bg-slate-100 dark:bg-slate-950 text-[11px] text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-3 py-2 font-bold">کد</th>
                  <th className="px-3 py-2 font-bold">زیربخش</th>
                  <th className="px-3 py-2 font-bold">وضعیت</th>
                  <th className="px-3 py-2 font-bold">منبع ← تزریق</th>
                  <th className="px-3 py-2 font-bold">ارجاع متقابل / دلیل مهندسی</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredDedup.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 align-top">
                    <td className="px-3 py-2 font-mono font-bold whitespace-nowrap text-slate-800 dark:text-slate-100">
                      {d.sectionCode}
                    </td>
                    <td className="px-3 py-2 font-semibold text-slate-800 dark:text-slate-100 min-w-[200px]">
                      {d.sectionTitleFa}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap font-mono text-[11px] font-bold">
                      <span
                        className={
                          d.status === 'EXCLUSIVE_NEW'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : d.status === 'DELTA_ENRICHMENT'
                              ? 'text-sky-700 dark:text-sky-400'
                              : 'text-amber-700 dark:text-amber-400'
                        }
                      >
                        {d.status}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums whitespace-nowrap text-[11px] text-slate-700 dark:text-slate-200">
                      {d.sourceWordCount} ← {d.injectedWordCount}
                    </td>
                    <td className="px-3 py-2 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                      <div>{d.rationaleFa}</div>
                      {d.existingCoveredChapterId && (
                        <div className="mt-0.5 font-mono text-[10px] text-sky-700 dark:text-sky-400">
                          پوشش مرجع: {d.existingCoveredVolumeId} / {d.existingCoveredChapterId}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Sub-tab 3: DeferredToPart2Ledger (Session 5B) */}
      {subTab === 'deferred' && (
        <div
          data-testid="session5a-deferred-ledger-panel"
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
        >
          <div className="px-4 py-3 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800">
            <div className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
              دفتر تعویق نیمه دوم برای سشن ۵B (DeferredToPart2Ledger — دروس ۱۱ تا ۲۰ · ۰٪ تزریق در جلدها)
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 tabular-nums">
              مجموع تعویقی: {scorecard.half2DeferredWordCount.toLocaleString('en-US')} کلمه ·{' '}
              {scorecard.byteConservation.deferredToPart2Bytes.toLocaleString('en-US')} بایت ·{' '}
              {scorecard.half2DeferredFiguresCount} بلوپرینت شکل
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-100 dark:bg-slate-950 text-[11px] text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-3 py-2 font-bold">درس</th>
                  <th className="px-3 py-2 font-bold">عنوان</th>
                  <th className="px-3 py-2 font-bold">بازه خط</th>
                  <th className="px-3 py-2 font-bold">بایت</th>
                  <th className="px-3 py-2 font-bold">کلمات</th>
                  <th className="px-3 py-2 font-bold">شکل</th>
                  <th className="px-3 py-2 font-bold">SHA-256</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {scorecard.deferredToPart2Ledger.map((item) => (
                  <tr key={`${item.lessonNumber}-${item.lineStart}`} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-2 font-bold whitespace-nowrap text-slate-800 dark:text-slate-100">
                      {item.partLabelFa}
                    </td>
                    <td className="px-3 py-2 text-slate-700 dark:text-slate-200">{item.titleFa}</td>
                    <td className="px-3 py-2 font-mono tabular-nums whitespace-nowrap text-slate-700 dark:text-slate-200">
                      L{item.lineStart}–L{item.lineEnd}
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums text-slate-700 dark:text-slate-200">
                      {item.byteLength.toLocaleString('en-US')}
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums text-slate-700 dark:text-slate-200">
                      {item.wordCount.toLocaleString('en-US')}
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums text-slate-700 dark:text-slate-200">
                      {item.figureCount}
                    </td>
                    <td className="px-3 py-2 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                      {item.sha256.slice(0, 12)}…
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Sub-tab 4: MissingVisualsManifest (43 Figure Blueprints) */}
      {subTab === 'visuals' && (
        <div
          data-testid="session5a-missing-visuals-panel"
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800">
            <div className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
              مانیفست ۴۳ بلوپرینت شکل سشن ۵A (MissingVisualsManifest · {filteredVisuals.length} شکل)
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="فیلتر بر اساس فصل"
                value={visualsChapterFilter}
                onChange={(e) => setVisualsChapterFilter(e.target.value)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="ALL">همه ۷ فصل ({scorecard.missingVisualsManifest.length})</option>
                {scorecard.chapterRoutes.map((ch) => (
                  <option key={ch.chapterId} value={ch.chapterId}>
                    {ch.chapterId} ({ch.figureBlueprintsCount})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => onDownload('visuals')}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-slate-800 dark:text-slate-100"
              >
                <FileCode2 className="w-3.5 h-3.5" />
                JSON
              </button>
              <button
                type="button"
                onClick={() => onDownload('visuals-md')}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-slate-800 dark:text-slate-100"
              >
                <Download className="w-3.5 h-3.5" />
                Markdown
              </button>
            </div>
          </div>

          <div className="overflow-x-auto max-h-[520px]">
            <table className="w-full text-right text-xs">
              <thead className="sticky top-0 bg-slate-100 dark:bg-slate-950 text-[11px] text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-3 py-2 font-bold">کد شکل</th>
                  <th className="px-3 py-2 font-bold">درس / فصل</th>
                  <th className="px-3 py-2 font-bold">فایل ویدئو و بخش</th>
                  <th className="px-3 py-2 font-bold">شرح تصویر مورد نیاز</th>
                  <th className="px-3 py-2 font-bold">خط</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredVisuals.map((fig) => (
                  <tr key={fig.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 align-top">
                    <td className="px-3 py-2 font-bold whitespace-nowrap text-slate-800 dark:text-slate-100">
                      {fig.figureCode}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap text-slate-800 dark:text-slate-100">
                      <div className="font-bold">درس {fig.lessonNumber}</div>
                      <div className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                        {fig.targetChapterId}
                      </div>
                    </td>
                    <td className="px-3 py-2 text-[11px] min-w-[180px]">
                      <div className="font-bold text-slate-800 dark:text-slate-100">
                        {fig.referenceVideoFile}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400">{fig.videoSection}</div>
                    </td>
                    <td className="px-3 py-2 text-[11px] text-slate-700 dark:text-slate-200 leading-relaxed">
                      {fig.requiredScreenshotDescFa}
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums text-[11px] text-slate-700 dark:text-slate-200">
                      L{fig.sourceLineNumber}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Sub-tab 5: RemovedArtifactsLedger */}
      {subTab === 'quarantine' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-xs font-extrabold text-slate-900 dark:text-slate-100">
            لجر قرنطینه شفاف (RemovedArtifactsLedger · {scorecard.removedArtifactsLedger.length} مورد ·{' '}
            {scorecard.byteConservation.quarantinedArtifactBytes.toLocaleString('en-US')} بایت)
          </div>
          <div className="overflow-x-auto max-h-[480px]">
            <table className="w-full text-right text-xs">
              <thead className="sticky top-0 bg-slate-100 dark:bg-slate-950 text-[11px] text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-3 py-2 font-bold">دسته</th>
                  <th className="px-3 py-2 font-bold">بازه خط</th>
                  <th className="px-3 py-2 font-bold">بایت</th>
                  <th className="px-3 py-2 font-bold">علت قرنطینه</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {scorecard.removedArtifactsLedger.map((art) => (
                  <tr key={art.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 align-top">
                    <td className="px-3 py-2 font-mono text-[11px] font-bold whitespace-nowrap text-slate-800 dark:text-slate-100">
                      {art.category}
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums whitespace-nowrap text-slate-700 dark:text-slate-200">
                      L{art.lineStart}–L{art.lineEnd}
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums text-slate-700 dark:text-slate-200">
                      {art.byteLength.toLocaleString('en-US')}
                    </td>
                    <td className="px-3 py-2 text-[11px] text-slate-700 dark:text-slate-300">
                      <div>{art.reasonFa}</div>
                      <div className="mt-0.5 text-[10px] text-slate-500 truncate max-w-xl">
                        {art.excerpt}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
