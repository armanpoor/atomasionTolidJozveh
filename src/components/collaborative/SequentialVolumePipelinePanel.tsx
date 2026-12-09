import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  Download,
  Eye,
  FileCheck2,
  GitBranch,
  Layers,
  Loader2,
  Lock,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import type { ApiClient } from '../../lib/apiClient';
import { toPersianDigits } from '../../lib/formatParsers';
import type {
  SequentialVolumePipelineState,
  VolumeChapterRewriteRecord,
  VolumeExecutionMode,
  VolumePipelineEntry,
  VolumePipelineStatus,
  WaveAuditSummaryReport,
} from '../../lib/harness/volumePipelineEngine';
import type { VisualDiffDiscrepancy } from '../../lib/harness/types';
import type { TenVolumeGrandAuditReport } from '../../lib/masterEncyclopedia/tenVolumeGrandAudit';
import { MasterUnitRichRenderer } from './MasterUnitRichRenderer';
import {
  resolveDefaultExpandedWaves,
  resolveStage45PrimaryAction,
  type PipelineWaveId,
} from './secondaryPanelsLogic';

interface Props {
  apiClient: ApiClient;
  onPublishedToLibrary?: (volumeId: string) => void;
}

type InnerSubTab = 'hitl' | 'stage4_5' | 'glossary' | 'audit_report';
type HitlSectionTab = 'diffs' | 'bridges' | 'graph';

function statusMetaFa(status: VolumePipelineStatus): {
  label: string;
  toneClass: string;
} {
  switch (status) {
    case 'locked_waiting_prerequisite':
      return {
        label: 'قفل (منتظر جلد قبل)',
        toneClass: 'text-[#8C8375] dark:text-[#64748B]',
      };
    case 'ready_for_stages_1_3':
      return {
        label: 'آماده مراحل ۱ تا ۳',
        toneClass: 'text-[#1E3A5F] dark:text-[#7EB3F5]',
      };
    case 'awaiting_hitl_approval':
      return {
        label: 'منتظر تأیید HITL',
        toneClass: 'text-[#9A3412] dark:text-[#FBBF24]',
      };
    case 'hitl_approved_ready_stage4':
      return {
        label: 'مجاز به مرحله ۴',
        toneClass: 'text-[#1E3A5F] dark:text-[#7EB3F5]',
      };
    case 'rewriting_stage4_5':
      return {
        label: 'در حال نگارش و ممیزی',
        toneClass: 'text-[#9A3412] dark:text-[#FBBF24]',
      };
    case 'verified_ready_to_sync':
      return {
        label: 'آماده همگام‌سازی',
        toneClass: 'text-[#166534] dark:text-[#6EE7B7]',
      };
    case 'synced_and_completed':
      return {
        label: 'تکمیل و همگام‌سازی‌شده',
        toneClass: 'text-[#166534] dark:text-[#6EE7B7]',
      };
  }
}

function buildMarkdownAuditReport(state: SequentialVolumePipelineState): string {
  const formatWave = (w: WaveAuditSummaryReport) => {
    const rows = w.perVolumeMetrics
      .map(
        (m) =>
          `| جلد ${toPersianDigits(m.volumeNumber)} | ${m.shortTitleFa} | ${
            m.hitlApproved ? 'تأییدشده' : 'در انتظار'
          } | ${toPersianDigits(m.verifiedChapters)} / ${toPersianDigits(
            m.totalChapters
          )} | ${toPersianDigits(m.coveragePercent)}٪ | ${toPersianDigits(
            m.reverseQaScorePercent
          )}٪ | ${toPersianDigits(m.misconceptionsCount)} | ${toPersianDigits(
            m.surgicalPatchesCount
          )} | +${toPersianDigits(m.newlyAddedConcepts)} / +${toPersianDigits(
            m.newlyAddedGlossaryTerms
          )} |`
      )
      .join('\n');

    return [
      `## ${w.waveLabelFa}`,
      `- جلدهای تکمیل و همگام‌سازی‌شده: ${toPersianDigits(w.completedVolumesCount)} از ${toPersianDigits(w.totalVolumesCount)}`,
      `- پوشش فصل‌های ممیزی‌شده (full_3_layer): ${toPersianDigits(w.verifiedChaptersCount)} از ${toPersianDigits(w.totalChaptersCount)} (${toPersianDigits(w.overallCoveragePercent)}٪)`,
      `- میانگین امتیاز ممیزی معکوس کور (Reverse Blind QA): ${toPersianDigits(w.avgReverseBlindQaScore)}٪`,
      `- دارایی‌های قفل‌شده حفظ‌شده ([[FIG_xxx]]/[[TBL_xxx]]): ${toPersianDigits(w.totalLockedAssetsPreserved)} از ${toPersianDigits(w.totalLockedAssetsExpected)}`,
      `- کل اصلاحات جراحی (Surgical Patch): ${toPersianDigits(w.totalSurgicalPatchesApplied)}`,
      '',
      '| جلد | عنوان | HITL Gate | فصل‌های ممیزی‌شده | پوشش | Blind QA | کج‌فهمی | Surgical Patch | همگام‌سازی مفهوم/واژه |',
      '| --- | --- | --- | --- | --- | --- | --- | --- | --- |',
      rows,
    ].join('\n');
  };

  return [
    '# گزارش ممیزی خط‌لولهٔ ۵ مرحله‌ای ضدحذف و ضدتوهم (کل ۱۰ جلد: ۱، ۲، ۳، ۴، ۶، ۷، ۸، ۵، ۹ و ۱۰)',
    '',
    `- حالت ممیزی مرحله ۵: **full_3_layer**`,
    `- کل مفاهیم تثبیت‌شده در PedagogicalState: ${toPersianDigits(state.pedagogicalState.taughtConcepts.length)}`,
    `- کل اصطلاحات قفل‌شده در LivingGlossary (نسخه ${toPersianDigits(state.livingGlossary.version)}): ${toPersianDigits(state.livingGlossary.entries.length)}`,
    '',
    formatWave(state.wave1Report),
    '',
    formatWave(state.wave2Report),
    '',
    formatWave(state.wave3Report),
  ].join('\n');
}

export const SequentialVolumePipelinePanel: React.FC<Props> = ({
  apiClient,
  onPublishedToLibrary,
}) => {
  const [state, setState] = useState<SequentialVolumePipelineState | null>(null);
  const [geminiConfigured, setGeminiConfigured] = useState(false);
  const [selectedVolumeId, setSelectedVolumeId] = useState<string>('vol-ref-01-engine-mechanics');
  const [innerTab, setInnerTab] = useState<InnerSubTab>('hitl');
  const [hitlSubTab, setHitlSubTab] = useState<HitlSectionTab>('diffs');
  const [executionMode, setExecutionMode] = useState<VolumeExecutionMode>('deterministic_zero_loss');

  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  // Local HITL draft edits for the currently selected volume
  const [diffEdits, setDiffEdits] = useState<Record<string, VisualDiffDiscrepancy['status']>>({});
  const [bridgeEdits, setBridgeEdits] = useState<
    Record<string, { enabled: boolean; explanationFa: string; simpleExampleFa: string }>
  >({});
  const [chapterOrderDraft, setChapterOrderDraft] = useState<
    Array<{ chapterId: string; title: string }>
  >([]);

  // Expanded drawers in Stage 4 & 5 & progressive disclosure controls
  const [expandedReaderChapterId, setExpandedReaderChapterId] = useState<string | null>(null);
  const [expandedAuditChapterId, setExpandedAuditChapterId] = useState<string | null>(null);
  const [glossaryQuery, setGlossaryQuery] = useState('');
  const [grandAudit, setGrandAudit] = useState<TenVolumeGrandAuditReport | null>(null);
  const [grandAuditLoading, setGrandAuditLoading] = useState(false);

  const [showPipelineGuide, setShowPipelineGuide] = useState(false);
  const [showPedagogicalMetrics, setShowPedagogicalMetrics] = useState(false);
  const [showHitlNumericLedger, setShowHitlNumericLedger] = useState(false);
  const [showAuditDownloadMenu, setShowAuditDownloadMenu] = useState(false);
  const [expandedWaves, setExpandedWaves] = useState<Record<PipelineWaveId, boolean>>({
    wave_1_vols_1_to_3: true,
    wave_2_vols_4_6_7_8: false,
    wave_3_vols_5_9_10: false,
  });

  const runGrandAudit = useCallback(
    async (verifyDocx = false) => {
      setGrandAuditLoading(true);
      try {
        const res = await apiClient.getTenVolumeGrandAudit(verifyDocx);
        setGrandAudit(res.report);
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'خطا در اجرای ممیزی یکپارچگی کل ۱۰ جلد.'
        );
      } finally {
        setGrandAuditLoading(false);
      }
    },
    [apiClient]
  );

  const loadState = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiClient.getVolumePipelineState();
      setState(res.state);
      setGeminiConfigured(res.geminiConfigured);
      setSelectedVolumeId((prev) =>
        res.state.volumes.some((v) => v.volumeId === prev)
          ? prev
          : res.state.activeVolumeId
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در دریافت وضعیت خط‌لولهٔ ۵ مرحله‌ای.');
    } finally {
      setLoading(false);
    }
  }, [apiClient]);

  useEffect(() => {
    void loadState();
  }, [loadState]);

  useEffect(() => {
    if (innerTab === 'audit_report' && !grandAudit && !grandAuditLoading) {
      void runGrandAudit(false);
    }
  }, [innerTab, grandAudit, grandAuditLoading, runGrandAudit]);

  const activeVolume: VolumePipelineEntry | null = useMemo(() => {
    if (!state) return null;
    return (
      state.volumes.find((v) => v.volumeId === selectedVolumeId) || state.volumes[0] || null
    );
  }, [state, selectedVolumeId]);

  // Keep only the wave containing the currently selected/active volume expanded by default
  useEffect(() => {
    if (!state || !activeVolume) return;
    setExpandedWaves(resolveDefaultExpandedWaves(state.volumes, activeVolume.volumeId));
  }, [state?.volumes.length, activeVolume?.volumeId]);

  const toggleWaveAccordion = (waveId: PipelineWaveId) => {
    setExpandedWaves((prev) => ({ ...prev, [waveId]: !prev[waveId] }));
  };

  // Sync local HITL edit drafts whenever activeVolume changes
  useEffect(() => {
    if (!activeVolume?.hitlArtifacts) {
      setDiffEdits({});
      setBridgeEdits({});
      setChapterOrderDraft([]);
      return;
    }
    const nextDiffs: Record<string, VisualDiffDiscrepancy['status']> = {};
    for (const d of activeVolume.hitlArtifacts.visualDiffs) {
      nextDiffs[d.id] = d.status;
    }
    setDiffEdits(nextDiffs);

    const nextBridges: Record<
      string,
      { enabled: boolean; explanationFa: string; simpleExampleFa: string }
    > = {};
    for (const b of activeVolume.hitlArtifacts.bridgeModules) {
      nextBridges[b.id] = {
        enabled: b.enabled,
        explanationFa: b.explanationFa,
        simpleExampleFa: b.simpleExampleFa,
      };
    }
    setBridgeEdits(nextBridges);

    setChapterOrderDraft(
      activeVolume.hitlArtifacts.chapterOrder.map((c) => ({
        chapterId: c.chapterId,
        title: c.title,
      }))
    );
  }, [activeVolume?.volumeId, activeVolume?.hitlArtifacts?.preparedAt]);

  const handlePrepareHitl = async (volumeId: string) => {
    setBusyAction(`prepare-${volumeId}`);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await apiClient.prepareVolumeHitlGate(volumeId);
      setState(res.state);
      setSelectedVolumeId(volumeId);
      setInnerTab('hitl');
      setNoticeMsg(
        `خروجی مراحل ۱ تا ۳ برای جلد ${toPersianDigits(
          res.entry.volumeNumber
        )} آماده شد. لطفاً در دروازهٔ تأیید انسانی (HITL Gate) بررسی و تأیید کنید.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در آماده‌سازی مراحل ۱ تا ۳.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveOrApproveHitl = async (approveHitl: boolean) => {
    if (!activeVolume) return;
    setBusyAction(approveHitl ? 'approve-hitl' : 'save-hitl');
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await apiClient.submitVolumeHitlDecision(activeVolume.volumeId, {
        visualDiffDecisions: Object.entries(diffEdits).map(([id, status]) => ({ id, status })),
        bridgeModuleUpdates: Object.entries(bridgeEdits).map(([id, data]) => ({
          id,
          enabled: data.enabled,
          explanationFa: data.explanationFa,
          simpleExampleFa: data.simpleExampleFa,
        })),
        chapterOrderUpdates: chapterOrderDraft,
        approveHitl,
      });
      setState(res.state);
      if (approveHitl) {
        setInnerTab('stage4_5');
        setNoticeMsg(
          `دروازهٔ تأیید انسانی (HITL Gate) برای جلد ${toPersianDigits(
            res.entry.volumeNumber
          )} تأیید شد. مجوز اجرای مرحلهٔ ۴ و ممیزی ۳ لایه (full_3_layer) باز شد.`
        );
      } else {
        setNoticeMsg('ویرایش‌های پیش‌نویس دروازه انسانی ذخیره شد؛ مرحله ۴ تا تأیید نهایی همچنان قفل است.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در ثبت تصمیم دروازه انسانی.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRewriteSingleChapter = async (chapterId: string) => {
    if (!activeVolume) return;
    setBusyAction(`ch-${chapterId}`);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await apiClient.rewriteVolumeChapter(activeVolume.volumeId, {
        chapterId,
        executionMode,
      });
      setState(res.state);
      setExpandedReaderChapterId(chapterId);
      setNoticeMsg(
        `فصل «${res.chapter.title}» بازنویسی و بلافاصله در حالت full_3_layer ممیزی شد (پوشش ${toPersianDigits(
          res.chapter.coveragePercent
        )}٪ · Reverse Blind QA: ${toPersianDigits(
          res.chapter.stage5Report?.reverseQa?.scorePercent ?? 100
        )}٪).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در بازنویسی و ممیزی فصل.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRewriteFullVolume = async () => {
    if (!activeVolume) return;
    setBusyAction(`vol-${activeVolume.volumeId}`);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await apiClient.rewriteFullApprovedVolume(activeVolume.volumeId, {
        executionMode,
      });
      setState(res.state);
      const firstCh = res.entry.chapters[0];
      if (firstCh) setExpandedReaderChapterId(firstCh.chapterId);
      setNoticeMsg(
        `${toPersianDigits(res.processedCount)} فصل از جلد ${toPersianDigits(
          res.entry.volumeNumber
        )} با الگوی دولایه بازآفرینی و در حالت full_3_layer (به‌همراه Surgical Patch در صورت نیاز) ممیزی شد.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در بازنویسی کامل فصل‌های جلد.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSyncAndPublishVolume = async () => {
    if (!activeVolume) return;
    setBusyAction(`sync-${activeVolume.volumeId}`);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await apiClient.syncAndPublishVolume(activeVolume.volumeId, {
        publishToLibrary: true,
      });
      setState(res.state);
      const nextVol = res.unlockedNextVolumeId
        ? res.state.volumes.find((v) => v.volumeId === res.unlockedNextVolumeId)
        : null;

      if (activeVolume.volumeNumber === 3 && res.state.wave1Report.allVolumesPassedAndSynced) {
        setInnerTab('audit_report');
        setNoticeMsg(
          `موج اول (جلدهای ۱ ← ۲ ← ۳) با موفقیت ۱۰۰٪ ممیزی، در کتابخانه مرجع منتشر و به جلد ۴ همگام‌سازی شد. گزارش ممیزی موج اول آماده بررسی است و جلد ۴ در دروازهٔ HITL آمادهٔ ادامهٔ موج دوم است.`
        );
      } else if (nextVol) {
        setSelectedVolumeId(nextVol.volumeId);
        setInnerTab('hitl');
        setNoticeMsg(
          `جلد ${toPersianDigits(activeVolume.volumeNumber)} با +${toPersianDigits(
            res.syncRecord.newlyTaughtConceptsCount
          )} مفهوم و +${toPersianDigits(
            res.syncRecord.newlyLockedGlossaryTermsCount
          )} اصطلاح جدید همگام‌سازی و در کتابخانه منتشر شد. جلد ${toPersianDigits(
            nextVol.volumeNumber
          )} اکنون در دروازهٔ تأیید انسانی (HITL Gate) آماده بررسی مراحل ۱ تا ۳ است.`
        );
      } else {
        setInnerTab('audit_report');
        setNoticeMsg(
          `تمامی جلدهای زنجیره (۱ تا ۸) با موفقیت ممیزی، همگام‌سازی و در کتابخانه مرجع منتشر شدند.`
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در همگام‌سازی جلد با جلد بعدی.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleResetPipeline = async () => {
    setBusyAction('reset');
    setErrorMsg(null);
    setNoticeMsg(null);
    setConfirmResetOpen(false);
    try {
      const res = await apiClient.resetVolumePipeline();
      setState(res.state);
      setSelectedVolumeId(res.state.activeVolumeId);
      setInnerTab('hitl');
      setExpandedReaderChapterId(null);
      setExpandedAuditChapterId(null);
      setNoticeMsg('خط‌لولهٔ ۵ مرحله‌ای بازنشانی شد و جلد ۱ مجدداً در دروازهٔ HITL آماده بررسی است.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در بازنشانی خط‌لوله.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleMoveChapter = (idx: number, delta: -1 | 1) => {
    setChapterOrderDraft((prev) => {
      const target = idx + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const handleDownloadAuditReport = (format: 'md' | 'json') => {
    if (!state) return;
    const content =
      format === 'md' ? buildMarkdownAuditReport(state) : JSON.stringify(state, null, 2);
    const mime = format === 'md' ? 'text/markdown;charset=utf-8' : 'application/json;charset=utf-8';
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download =
      format === 'md'
        ? 'five-stage-audit-report-vols-1-to-8.md'
        : 'five-stage-audit-report-vols-1-to-8.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const filteredGlossary = useMemo(() => {
    if (!state) return [];
    const q = glossaryQuery.trim().toLowerCase();
    return state.livingGlossary.entries.filter((entry) => {
      if (!q) return true;
      return (
        entry.canonicalTerm.toLowerCase().includes(q) ||
        (entry.definitionFa || '').toLowerCase().includes(q)
      );
    });
  }, [state, glossaryQuery]);

  if (loading) {
    return (
      <div className="flex min-h-[360px] items-center justify-center rounded-2xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-8">
        <div className="flex items-center gap-3 text-sm font-semibold text-[#1E3A5F] dark:text-[#7EB3F5]">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span>در حال بارگذاری خط‌لولهٔ ۵ مرحله‌ای ضدحذف و ضدتوهم کل ۱۰ جلد…</span>
        </div>
      </div>
    );
  }

  if (!state || !activeVolume) {
    return (
      <div className="rounded-2xl border border-[#EBCAC4] dark:border-[#5C2626] bg-[#FDF5F3] dark:bg-[#2D1616] p-6 text-sm text-[#9A3412] dark:text-[#FCA5A5]">
        {errorMsg || 'وضعیت خط‌لولهٔ ۵ مرحله‌ای در دسترس نیست.'}
      </div>
    );
  }

  const wave1Vols = state.volumes.filter((v) => v.wave === 'wave_1_vols_1_to_3');
  const wave2Vols = state.volumes.filter((v) => v.wave === 'wave_2_vols_4_6_7_8');
  const wave3Vols = state.volumes.filter((v) => v.wave === 'wave_3_vols_5_9_10');
  const activeVerifiedCount = activeVolume.chapters.filter((c) => c.status === 'verified').length;
  const activeAllVerified =
    activeVolume.chapters.length > 0 && activeVerifiedCount === activeVolume.chapters.length;

  const activeWave1Done = state.wave1Report.completedVolumesCount;
  const activeWave2Done = state.wave2Report.completedVolumesCount;
  const activeWave3Done = state.wave3Report?.completedVolumesCount ?? 0;
  const totalCompletedVols = activeWave1Done + activeWave2Done + activeWave3Done;
  const stage45ActionPriority = resolveStage45PrimaryAction({
    allVerified: activeAllVerified,
    hasNextVolume: Boolean(activeVolume.nextVolumeId),
  });

  return (
    <div className="space-y-4 sm:space-y-5" data-testid="sequential-volume-pipeline-panel">
      {/* Header & Cumulative Cross-Volume State Strip (Progressive Disclosure) */}
      <section className="rounded-2xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3 sm:gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                خط‌لولهٔ ۵ مرحله‌ای ضدحذف و ضدتوهم (۱۰ جلد)
              </h2>
              <span className="rounded-md border border-[#E2DDD3] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-2 py-0.5 text-[11px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5] tabular-nums">
                {toPersianDigits(totalCompletedVols)} از ۱۰ جلد همگام‌سازی‌شده
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs text-[#57534E] dark:text-[#A8B3C5]">
                جلد فعال: <strong className="text-[#1A1816] dark:text-[#E8ECF2]">{activeVolume.shortTitleFa}</strong>
              </p>
              <button
                type="button"
                onClick={() => setShowPipelineGuide((v) => !v)}
                aria-expanded={showPipelineGuide}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:underline cursor-pointer"
              >
                <span>{showPipelineGuide ? 'بستن راهنما' : 'معماری HITL و انتقال بین‌جلدی'}</span>
                {showPipelineGuide ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
              </button>
            </div>
            {showPipelineGuide && (
              <p className="rounded-xl border border-[#EFEAE0] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-3 text-xs leading-6 text-[#57534E] dark:text-[#A8B3C5]">
                هر جلد ابتدا در مراحل ۱ تا ۳ استخراج، قفل‌گذاری دارایی‌ها و گراف‌سازی می‌شود و بدون تأیید صریح در{' '}
                <strong className="text-[#1E3A5F] dark:text-[#7EB3F5]">دروازهٔ تأیید انسانی (HITL Gate)</strong>{' '}
                مجاز به ورود به مرحلهٔ ۴ نیست. پس از بازآفرینی دولایه، ممیزی{' '}
                <strong dir="ltr" className="font-mono text-[#1E3A5F] dark:text-[#7EB3F5]">full_3_layer</strong>{' '}
                و اصلاح جراحی خودکار اجرا و در پایان هر جلد{' '}
                <span dir="ltr" className="font-mono">PedagogicalState</span> و{' '}
                <span dir="ltr" className="font-mono">LivingGlossary</span> به جلد بعدی منتقل می‌شود.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadState()}
              disabled={busyAction !== null}
              className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-1.5 text-xs font-semibold text-[#1A1816] dark:text-[#E8ECF2] hover:bg-[#EFECE4] dark:hover:bg-[#1E293B] cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>به‌روزرسانی</span>
            </button>
            {!confirmResetOpen ? (
              <button
                type="button"
                onClick={() => setConfirmResetOpen(true)}
                disabled={busyAction !== null}
                className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-xs font-semibold text-[#6B645B] dark:text-[#A8B3C5] hover:bg-[#FDF2F0] dark:hover:bg-[#3A1C1C] hover:text-[#9A3412] dark:hover:text-[#FCA5A5] cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>بازنشانی زنجیره</span>
              </button>
            ) : (
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#EBCAC4] dark:border-[#5C2626] bg-[#FDF5F3] dark:bg-[#2D1616] px-2.5 py-1.5 text-xs">
                <span className="font-semibold text-[#9A3412] dark:text-[#FCA5A5]">بازنشانی از جلد ۱؟</span>
                <button
                  type="button"
                  onClick={() => void handleResetPipeline()}
                  className="rounded-lg bg-[#9A3412] px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                >
                  تأیید
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmResetOpen(false)}
                  className="rounded-lg px-2 py-1 text-[11px] font-semibold text-[#57534E] dark:text-[#CBD5E1] cursor-pointer"
                >
                  انصراف
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Concise Summary Strip + Collapsible PedagogicalState & LivingGlossary Breakdown */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-[#EFECE4] dark:border-[#222D3D] pt-3.5">
          <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#F4F8FC] dark:bg-[#152030] border border-[#DCE6F2] dark:border-[#2A3F5C] px-2.5 py-1 text-[11px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
              موج ۱: {toPersianDigits(activeWave1Done)}/۳
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#FAF9F6] dark:bg-[#0D1117] border border-[#E2DDD3] dark:border-[#263142] px-2.5 py-1 text-[11px] font-bold text-[#1A1816] dark:text-[#E8ECF2]">
              موج ۲: {toPersianDigits(activeWave2Done)}/۴
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#FFFBF5] dark:bg-[#221A12] border border-[#E7D8B6] dark:border-[#5C4418] px-2.5 py-1 text-[11px] font-bold text-[#9A3412] dark:text-[#FBBF24]">
              موج ۳: {toPersianDigits(activeWave3Done)}/۳
            </span>
            <button
              type="button"
              onClick={() => setShowPedagogicalMetrics((v) => !v)}
              aria-expanded={showPedagogicalMetrics}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#C9DED2] dark:border-[#1E4D36] bg-[#F3F9F5] dark:bg-[#112A1E] px-2.5 py-1 text-[11px] font-bold text-[#166534] dark:text-[#6EE7B7] cursor-pointer"
            >
              <span>
                {toPersianDigits(state.pedagogicalState.taughtConcepts.length)} مفهوم ·{' '}
                {toPersianDigits(state.livingGlossary.entries.length)} اصطلاح
              </span>
              {showPedagogicalMetrics ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            </button>
          </div>

          <div
            role="radiogroup"
            aria-label="حالت موتور اجرای مرحله ۴ و ۵"
            className="flex w-full flex-wrap items-center gap-1 rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] p-1 text-[11px] sm:inline-flex sm:w-auto sm:flex-nowrap sm:gap-0 sm:p-0.5"
          >
            <button
              type="button"
              role="radio"
              aria-checked={executionMode === 'deterministic_zero_loss'}
              onClick={() => setExecutionMode('deterministic_zero_loss')}
              className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 sm:px-3 py-1.5 font-bold transition cursor-pointer ${
                executionMode === 'deterministic_zero_loss'
                  ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white'
                  : 'text-[#57534E] dark:text-[#A8B3C5] hover:text-[#1A1816] dark:hover:text-[#E8ECF2]'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span>کامپایلر قطعی بدون‌افت</span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={executionMode === 'gemini_ai'}
              onClick={() => setExecutionMode('gemini_ai')}
              className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 sm:px-3 py-1.5 font-bold transition cursor-pointer ${
                executionMode === 'gemini_ai'
                  ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white'
                  : 'text-[#57534E] dark:text-[#A8B3C5] hover:text-[#1A1816] dark:hover:text-[#E8ECF2]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>
                Gemini AI زنده{geminiConfigured ? '' : ' (نیاز به کلید)'}
              </span>
            </button>
          </div>
        </div>

        {showPedagogicalMetrics && (
          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5 rounded-xl border border-[#EFECE4] dark:border-[#222D3D] bg-[#FAF9F6] dark:bg-[#0D1117] p-3 text-xs tabular-nums">
            <div>
              <div className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">موج ۱ (جلد ۱ تا ۳)</div>
              <div className="mt-0.5 font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
                {toPersianDigits(activeWave1Done)} از ۳ جلد
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">موج ۲ (جلد ۴، ۶، ۷، ۸)</div>
              <div className="mt-0.5 font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                {toPersianDigits(activeWave2Done)} از ۴ جلد
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">موج ۳ (سه‌گانه ۵، ۹، ۱۰)</div>
              <div className="mt-0.5 font-extrabold text-[#9A3412] dark:text-[#FBBF24]">
                {toPersianDigits(activeWave3Done)} از ۳ جلد
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">PedagogicalState زنده</div>
              <div className="mt-0.5 font-extrabold text-[#166534] dark:text-[#6EE7B7]">
                {toPersianDigits(state.pedagogicalState.taughtConcepts.length)} مفهوم
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">LivingGlossary قفل‌شده</div>
              <div className="mt-0.5 font-extrabold text-[#166534] dark:text-[#6EE7B7]">
                {toPersianDigits(state.livingGlossary.entries.length)} اصطلاح · v{toPersianDigits(state.livingGlossary.version)}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Strict 10-Volume Prerequisite Chain (3 Collapsible Wave Accordions) */}
      <section className="space-y-3" aria-label="زنجیره موج‌های ۱۰ جلد">
        {[
          {
            id: 'wave_1_vols_1_to_3' as PipelineWaveId,
            title: 'فاز اول (موج ۱): جلدهای ۱ ← ۲ ← ۳',
            statusText: state.wave1Report.allVolumesPassedAndSynced
              ? 'تکمیل و ممیزی‌شده'
              : `${toPersianDigits(state.wave1Report.completedVolumesCount)} / ۳ همگام‌سازی‌شده`,
            accentClass: 'text-[#1E3A5F] dark:text-[#7EB3F5]',
            gridClass: 'grid grid-cols-1 gap-2 sm:grid-cols-3',
            vols: wave1Vols,
            activeTone: 'border-[#1E3A5F] dark:border-[#4F8FEA] bg-[#F4F8FC] dark:bg-[#152236]',
          },
          {
            id: 'wave_2_vols_4_6_7_8' as PipelineWaveId,
            title: 'فاز دوم (موج ۲): جلدهای ۴ ← ۶ ← ۷ ← ۸',
            statusText: state.wave1Report.allVolumesPassedAndSynced
              ? `${toPersianDigits(state.wave2Report.completedVolumesCount)} / ۴ همگام‌سازی‌شده`
              : 'قفل تا پایان همگام‌سازی جلد ۳',
            accentClass: 'text-[#1A1816] dark:text-[#E8ECF2]',
            gridClass: 'grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4',
            vols: wave2Vols,
            activeTone: 'border-[#1E3A5F] dark:border-[#4F8FEA] bg-[#F4F8FC] dark:bg-[#152236]',
          },
          ...(wave3Vols.length > 0
            ? [
                {
                  id: 'wave_3_vols_5_9_10' as PipelineWaveId,
                  title: 'فاز سوم (موج ۳ — سه‌گانه تخصصی): جلد ۵ ← جلد ۹ ← جلد ۱۰',
                  statusText: state.wave3Report?.allVolumesPassedAndSynced
                    ? 'تکمیل و ممیزی‌شده'
                    : state.wave2Report.allVolumesPassedAndSynced
                      ? 'بازشده برای سه‌گانه ریمپ و داینو'
                      : 'قفل تا پایان همگام‌سازی جلد ۸',
                  accentClass: 'text-[#9A3412] dark:text-[#FBBF24]',
                  gridClass: 'grid grid-cols-1 gap-2 sm:grid-cols-3',
                  vols: wave3Vols,
                  activeTone: 'border-[#9A3412] dark:border-[#F59E0B] bg-[#FFFBF5] dark:bg-[#221A12]',
                },
              ]
            : []),
        ].map((waveGroup) => {
          const isExpanded = expandedWaves[waveGroup.id];
          const containsSelected = waveGroup.vols.some(
            (v) => v.volumeId === activeVolume.volumeId
          );
          return (
            <div
              key={waveGroup.id}
              data-testid={`wave-accordion-${waveGroup.id}`}
              className="rounded-2xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] overflow-hidden"
            >
              <button
                type="button"
                onClick={() => toggleWaveAccordion(waveGroup.id)}
                aria-expanded={isExpanded}
                className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3 text-right hover:bg-[#FAF9F6] dark:hover:bg-[#1C2532] transition-colors cursor-pointer"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`text-xs font-extrabold ${waveGroup.accentClass}`}>
                    {waveGroup.title}
                  </span>
                  {containsSelected && (
                    <span className="rounded-md bg-[#EEF3F8] dark:bg-[#172436] px-2 py-0.5 text-[10px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                      فعال
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2.5 text-[11px] font-semibold text-[#6B645B] dark:text-[#8E9BB0] tabular-nums">
                  <span>{waveGroup.statusText}</span>
                  {isExpanded ? (
                    <ChevronUp className="h-4 w-4 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-[#6B645B] dark:text-[#8E9BB0]" />
                  )}
                </div>
              </button>

              {isExpanded && (
                <div className="border-t border-[#EFEAE0] dark:border-[#222D3D] p-3.5 sm:p-4">
                  <div className={waveGroup.gridClass}>
                    {waveGroup.vols.map((vol) => {
                      const isSelected = vol.volumeId === activeVolume.volumeId;
                      const meta = statusMetaFa(vol.status);
                      const verified = vol.chapters.filter((c) => c.status === 'verified').length;
                      return (
                        <button
                          key={vol.volumeId}
                          type="button"
                          data-testid={`volume-rail-btn-${vol.volumeNumber}`}
                          onClick={() => setSelectedVolumeId(vol.volumeId)}
                          className={`flex flex-col items-start gap-1.5 rounded-xl border p-3 text-right transition cursor-pointer ${
                            isSelected
                              ? waveGroup.activeTone
                              : 'border-[#E6E0D5] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] hover:border-[#C7BFB0] dark:hover:border-[#3B4C66]'
                          }`}
                        >
                          <div className="flex w-full items-center justify-between gap-1">
                            <span className="text-xs font-extrabold text-[#1A1816] dark:text-[#E8ECF2] tabular-nums">
                              جلد {toPersianDigits(vol.volumeNumber)}
                            </span>
                            {vol.status === 'locked_waiting_prerequisite' ? (
                              <Lock className="h-3.5 w-3.5 text-[#8C8375] dark:text-[#64748B]" />
                            ) : vol.status === 'synced_and_completed' ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-[#166534] dark:text-[#6EE7B7]" />
                            ) : (
                              <span className="text-[10px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5] tabular-nums">
                                {toPersianDigits(verified)}/{toPersianDigits(vol.chapters.length)}
                              </span>
                            )}
                          </div>
                          <div className="line-clamp-2 text-[11px] leading-5 text-[#4A453F] dark:text-[#CBD5E1]">
                            {vol.shortTitleFa.replace(/^جلد\s*[۰-۹0-9]+:\s*/, '')}
                          </div>
                          <div className={`text-[10px] font-bold ${meta.toneClass}`}>{meta.label}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </section>

      {/* Feedback Alerts */}
      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-[#EBCAC4] dark:border-[#5C2626] bg-[#FDF5F3] dark:bg-[#2D1616] px-4 py-3 text-xs leading-6 text-[#9A3412] dark:text-[#FCA5A5]"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
      {noticeMsg && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-[#C9DED2] dark:border-[#1E4D36] bg-[#F3F9F5] dark:bg-[#112A1E] px-4 py-3 text-xs leading-6 text-[#166534] dark:text-[#6EE7B7]"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{noticeMsg}</span>
        </div>
      )}

      {/* Active Volume Workspace Card */}
      <section className="rounded-2xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] overflow-hidden">
        {/* Volume Sub-Header + 4 Sub-Tabs */}
        <div className="border-b border-[#E2DDD3] dark:border-[#263142] bg-[#FCFBF8] dark:bg-[#131922] px-5 pt-4 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                {activeVolume.shortTitleFa}
              </h3>
              <p className="mt-0.5 text-[11px] text-[#6B645B] dark:text-[#8E9BB0] tabular-nums">
                وضعیت: <strong className={statusMetaFa(activeVolume.status).toneClass}>{statusMetaFa(activeVolume.status).label}</strong>
                {' · '}فصل‌ها: {toPersianDigits(activeVolume.chapters.length)}
                {' · '}مفاهیم به ارث‌رسیده از جلدهای قبل: {toPersianDigits(activeVolume.inheritedPedagogicalSnapshotCount)} مفهوم و {toPersianDigits(activeVolume.inheritedGlossarySnapshotCount)} اصطلاح
              </p>
            </div>

            {activeVolume.publishedToMasterLibrary && onPublishedToLibrary && (
              <button
                type="button"
                onClick={() => onPublishedToLibrary(activeVolume.volumeId)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#C9DED2] dark:border-[#1E4D36] bg-[#F3F9F5] dark:bg-[#112A1E] px-3 py-1.5 text-xs font-bold text-[#166534] dark:text-[#6EE7B7] hover:opacity-90 cursor-pointer"
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>مشاهده نسخهٔ منتشرشده در کتابخانه مرجع</span>
              </button>
            )}
          </div>

          <div
            role="tablist"
            aria-label="بخش‌های خط‌لوله جلد انتخاب‌شده"
            className="mt-3.5 flex items-center gap-1 overflow-x-auto pb-0.5"
          >
            {[
              {
                id: 'hitl' as const,
                label: 'دروازه تأیید انسانی (HITL Gate — مراحل ۱ تا ۳)',
                icon: <GitBranch className="h-3.5 w-3.5" />,
              },
              {
                id: 'stage4_5' as const,
                label: 'نگارش دولایه و ممیزی ۳لایه (مراحل ۴ و ۵)',
                icon: <FileCheck2 className="h-3.5 w-3.5" />,
              },
              {
                id: 'glossary' as const,
                label: 'واژه‌نامه زنده و وضعیت آموزشی',
                icon: <BookOpen className="h-3.5 w-3.5" />,
              },
              {
                id: 'audit_report' as const,
                label: 'گزارش ممیزی کل ۱۰ جلد و یکپارچگی',
                icon: <ShieldCheck className="h-3.5 w-3.5" />,
              },
            ].map((tab) => {
              const active = innerTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`pipeline-subtab-${tab.id}`}
                  onClick={() => setInnerTab(tab.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                    active
                      ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white'
                      : 'text-[#4A453F] dark:text-[#A8B3C5] hover:bg-[#EFEAE0] dark:hover:bg-[#222D3D]'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ================================================================ */}
        {/* SUB-TAB 1: MANDATORY HITL GATE (STAGES 1 TO 3)                   */}
        {/* ================================================================ */}
        {innerTab === 'hitl' && (
          <div className="p-5 space-y-5">
            {activeVolume.status === 'locked_waiting_prerequisite' ? (
              <div className="rounded-xl border border-[#E2DDD3] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] p-6 text-center space-y-2">
                <Lock className="mx-auto h-7 w-7 text-[#8C8375] dark:text-[#64748B]" />
                <h4 className="text-sm font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                  جلد {toPersianDigits(activeVolume.volumeNumber)} تا تکمیل و همگام‌سازی جلد پیش‌نیاز قفل است
                </h4>
                <p className="mx-auto max-w-xl text-xs leading-6 text-[#57534E] dark:text-[#A8B3C5]">
                  برای حفظ ترتیب اکید پیش‌نیازی (۱ ← ۲ ← ۳ ← ۴ ← ۶ ← ۷ ← ۸) و انتقال زندهٔ{' '}
                  <span dir="ltr" className="font-mono">PedagogicalState</span> و{' '}
                  <span dir="ltr" className="font-mono">LivingGlossary</span>، ابتدا جلد قبلی را در دروازهٔ HITL تأیید، بازنویسی، ممیزی و همگام‌سازی کنید.
                </p>
              </div>
            ) : !activeVolume.hitlArtifacts ? (
              <div className="rounded-xl border border-[#D6E0EC] dark:border-[#2A3F5C] bg-[#F5F8FC] dark:bg-[#152030] p-6 text-center space-y-3">
                <h4 className="text-sm font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
                  آماده‌سازی مراحل ۱ تا ۳ برای جلد {toPersianDigits(activeVolume.volumeNumber)}
                </h4>
                <p className="mx-auto max-w-xl text-xs leading-6 text-[#4A453F] dark:text-[#CBD5E1]">
                  اجرای قطعی استخراج و قفل‌گذاری دارایی‌های [[FIG_xxx]] / [[TBL_xxx]]، استخراج دفترکل عددی/پین‌اوت، تشخیص پیش‌نیازهای پنهان (Bridge Modules) و ساخت گراف توپولوژیک فصل‌ها.
                </p>
                <button
                  type="button"
                  onClick={() => void handlePrepareHitl(activeVolume.volumeId)}
                  disabled={busyAction !== null}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#1E3A5F] dark:bg-[#2B5B9E] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#162C49] cursor-pointer disabled:opacity-50"
                >
                  {busyAction === `prepare-${activeVolume.volumeId}` ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Play className="h-4 w-4" />
                  )}
                  <span>تولید خروجی مراحل ۱ تا ۳ و نمایش در دروازهٔ HITL</span>
                </button>
              </div>
            ) : (
              <>
                {/* HITL Gate Status Banner */}
                <div
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 ${
                    activeVolume.hitlApproved
                      ? 'border-[#C9DED2] dark:border-[#1E4D36] bg-[#F3F9F5] dark:bg-[#112A1E]'
                      : 'border-[#E7D8B6] dark:border-[#5C4418] bg-[#FCF7EA] dark:bg-[#2A2010]'
                  }`}
                >
                  <div className="space-y-1">
                    <div
                      className={`flex items-center gap-2 text-xs font-extrabold ${
                        activeVolume.hitlApproved
                          ? 'text-[#166534] dark:text-[#6EE7B7]'
                          : 'text-[#78350F] dark:text-[#FCD34D]'
                      }`}
                    >
                      {activeVolume.hitlApproved ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        <Lock className="h-4 w-4" />
                      )}
                      <span>
                        {activeVolume.hitlApproved
                          ? `دروازهٔ تأیید انسانی (HITL Gate) جلد ${toPersianDigits(activeVolume.volumeNumber)} تأیید شده است — مجوز مرحلهٔ ۴ باز است`
                          : `دروازهٔ تأیید انسانی (HITL Gate) قفل است — هیچ فصلی از جلد ${toPersianDigits(activeVolume.volumeNumber)} پیش از تأیید شما وارد مرحلهٔ ۴ نمی‌شود`}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#57534E] dark:text-[#CBD5E1] tabular-nums">
                      بازه‌های منبع (S_i): {toPersianDigits(activeVolume.hitlArtifacts.sourceSpansCount)} ({toPersianDigits(activeVolume.hitlArtifacts.spanCoveragePercent)}٪ پوشش)
                      {' · '}تصاویر قفل‌شده: {toPersianDigits(activeVolume.hitlArtifacts.lockedFigures.length)}
                      {' · '}جداول قفل‌شده: {toPersianDigits(activeVolume.hitlArtifacts.lockedTables.length)}
                      {' · '}اختلافات شناسایی‌شده: {toPersianDigits(activeVolume.hitlArtifacts.visualDiffs.length)}
                      {' · '}Bridge Modules جدید: {toPersianDigits(activeVolume.hitlArtifacts.bridgeModules.length)}
                      {' · '}آیتم‌های دفترکل عددی/پین‌اوت: {toPersianDigits(
                        activeVolume.hitlArtifacts.numericLedgerSummary.hexCount +
                          activeVolume.hitlArtifacts.numericLedgerSummary.dtcCount +
                          activeVolume.hitlArtifacts.numericLedgerSummary.pinCount +
                          activeVolume.hitlArtifacts.numericLedgerSummary.measurementCount
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleSaveOrApproveHitl(false)}
                      disabled={busyAction !== null}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-3 py-2 text-xs font-semibold text-[#1A1816] dark:text-[#E8ECF2] hover:bg-[#FAF9F6] cursor-pointer disabled:opacity-50"
                    >
                      ذخیره پیش‌نویس ویرایش‌ها
                    </button>
                    <button
                      type="button"
                      data-testid="approve-hitl-gate-btn"
                      onClick={() => void handleSaveOrApproveHitl(true)}
                      disabled={busyAction !== null}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#1E3A5F] dark:bg-[#2B5B9E] px-4 py-2 text-xs font-bold text-white hover:bg-[#162C49] dark:hover:bg-[#356CB8] cursor-pointer disabled:opacity-50"
                    >
                      {busyAction === 'approve-hitl' ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <ShieldCheck className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {activeVolume.hitlApproved
                          ? 'به‌روزرسانی تأیید HITL و رفتن به مرحله ۴'
                          : 'تأیید دروازه انسانی (HITL Gate) و باز کردن مجوز مرحله ۴'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* 3 HITL Inspection Sub-Views */}
                <div className="flex flex-wrap items-center gap-2 border-b border-[#EFECE4] dark:border-[#222D3D] pb-3">
                  {[
                    {
                      id: 'diffs' as const,
                      label: `۱. اختلافات استخراج/بینایی و دارایی‌های قفل‌شده (${toPersianDigits(activeVolume.hitlArtifacts.visualDiffs.length)})`,
                    },
                    {
                      id: 'bridges' as const,
                      label: `۲. پیش‌نیازهای پنهان / Bridge Modules (${toPersianDigits(activeVolume.hitlArtifacts.bridgeModules.length)})`,
                    },
                    {
                      id: 'graph' as const,
                      label: `۳. گراف چیدمان فصل‌ها (${toPersianDigits(chapterOrderDraft.length)} فصل)`,
                    },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      data-testid={`hitl-subtab-${item.id}`}
                      onClick={() => setHitlSubTab(item.id)}
                      className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                        hitlSubTab === item.id
                          ? 'bg-[#EFEAE0] dark:bg-[#222D3D] text-[#1E3A5F] dark:text-[#7EB3F5]'
                          : 'text-[#6B645B] dark:text-[#8E9BB0] hover:bg-[#FAF9F6] dark:hover:bg-[#1A2332]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                {/* HITL View 1: Extraction/Vision Diffs & Locked Assets */}
                {hitlSubTab === 'diffs' && (
                  <div className="space-y-4">
                    <div className="rounded-xl border border-[#EFECE4] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setShowHitlNumericLedger((v) => !v)}
                        aria-expanded={showHitlNumericLedger}
                        className="flex w-full flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-right text-xs cursor-pointer hover:bg-[#F3EFE6] dark:hover:bg-[#131922]"
                      >
                        <span className="font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                          دفترکل عددی / پین‌اوت و دارایی‌های قفل‌شده
                        </span>
                        <span className="inline-flex items-center gap-2 text-[11px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5] tabular-nums">
                          <span>
                            {toPersianDigits(
                              activeVolume.hitlArtifacts.numericLedgerSummary.hexCount +
                                activeVolume.hitlArtifacts.numericLedgerSummary.dtcCount +
                                activeVolume.hitlArtifacts.numericLedgerSummary.pinCount +
                                activeVolume.hitlArtifacts.numericLedgerSummary.measurementCount
                            )}{' '}
                            مورد عددی ·{' '}
                            {toPersianDigits(
                              activeVolume.hitlArtifacts.lockedFigures.length +
                                activeVolume.hitlArtifacts.lockedTables.length
                            )}{' '}
                            دارایی
                          </span>
                          {showHitlNumericLedger ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                        </span>
                      </button>
                      {showHitlNumericLedger && (
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 border-t border-[#EFECE4] dark:border-[#263142] p-3.5 text-xs tabular-nums">
                          <div>
                            <div className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">آدرس‌های هگز</div>
                            <div className="mt-0.5 font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
                              {toPersianDigits(activeVolume.hitlArtifacts.numericLedgerSummary.hexCount)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">کدهای خطا (DTC)</div>
                            <div className="mt-0.5 font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
                              {toPersianDigits(activeVolume.hitlArtifacts.numericLedgerSummary.dtcCount)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">شماره پین‌ها</div>
                            <div className="mt-0.5 font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
                              {toPersianDigits(activeVolume.hitlArtifacts.numericLedgerSummary.pinCount)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">مقادیر و واحدها</div>
                            <div className="mt-0.5 font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
                              {toPersianDigits(activeVolume.hitlArtifacts.numericLedgerSummary.measurementCount)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">دارایی [[FIG/TBL]]</div>
                            <div className="mt-0.5 font-extrabold text-[#166534] dark:text-[#6EE7B7]">
                              {toPersianDigits(
                                activeVolume.hitlArtifacts.lockedFigures.length +
                                  activeVolume.hitlArtifacts.lockedTables.length
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {activeVolume.hitlArtifacts.visualDiffs.length === 0 ? (
                      <p className="text-xs text-[#6B645B] dark:text-[#8E9BB0]">
                        هیچ اختلاف استخراج یا بینایی باز در این جلد ثبت نشده است.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {activeVolume.hitlArtifacts.visualDiffs.map((diff) => {
                          const currentStatus = diffEdits[diff.id] || diff.status;
                          return (
                            <div
                              key={diff.id}
                              className="rounded-xl border border-[#E6E0D5] dark:border-[#263142] bg-[#FCFBF8] dark:bg-[#111720] p-3.5"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="text-xs font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                                  {diff.fileName} · فصل {toPersianDigits(diff.pageNumber)}
                                  <span className="mr-2 font-normal text-[#6B645B] dark:text-[#8E9BB0]">
                                    ({diff.kind})
                                  </span>
                                </div>
                                <div className="inline-flex items-center gap-1">
                                  {(
                                    [
                                      ['accepted_text', 'پذیرش استاندارد متنی'],
                                      ['accepted_vision', 'پذیرش مرجع دیداری'],
                                    ] as const
                                  ).map(([val, label]) => (
                                    <button
                                      key={val}
                                      type="button"
                                      onClick={() =>
                                        setDiffEdits((prev) => ({ ...prev, [diff.id]: val }))
                                      }
                                      className={`whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                                        currentStatus === val
                                          ? 'border-[#1E3A5F] bg-[#1E3A5F] text-white dark:border-[#4F8FEA] dark:bg-[#2B5B9E]'
                                          : 'border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] text-[#4A453F] dark:text-[#CBD5E1]'
                                      }`}
                                    >
                                      {label}
                                    </button>
                                  ))}
                                </div>
                              </div>
                              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 text-[11.5px] leading-6">
                                <div className="rounded-lg border border-[#EFECE4] dark:border-[#222D3D] bg-white dark:bg-[#161D27] p-2.5 text-[#4A453F] dark:text-[#CBD5E1]">
                                  <strong className="text-[#1A1816] dark:text-[#E8ECF2]">استخراج مبدأ: </strong>
                                  {diff.textExtractExcerpt}
                                </div>
                                <div className="rounded-lg border border-[#EFECE4] dark:border-[#222D3D] bg-white dark:bg-[#161D27] p-2.5 text-[#1E3A5F] dark:text-[#93C5FD]">
                                  <strong>الزام مرحله ۴: </strong>
                                  {diff.visionExtractExcerpt}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* HITL View 2: Latent Prerequisites / Bridge Modules + Inherited Concepts */}
                {hitlSubTab === 'bridges' && (
                  <div className="space-y-4">
                    {activeVolume.hitlArtifacts.inheritedConceptsSkippedFromBridges.length > 0 && (
                      <div className="rounded-xl border border-[#C9DED2] dark:border-[#1E4D36] bg-[#F3F9F5] dark:bg-[#112A1E] p-3.5 text-xs leading-6 text-[#166534] dark:text-[#6EE7B7]">
                        <strong>حذف خودکار بازتعریف تکراری از جلدهای پیشین (Cross-Volume Sync): </strong>
                        مفاهیم زیر قبلاً در جلدهای قبل تدریس و در{' '}
                        <span dir="ltr" className="font-mono">PedagogicalState / LivingGlossary</span>{' '}
                        قفل شده‌اند، بنابراین در ماژول‌های پل این جلد دوباره از صفر تعریف نمی‌شوند:{' '}
                        <span className="font-bold">
                          {activeVolume.hitlArtifacts.inheritedConceptsSkippedFromBridges.join(' · ')}
                        </span>
                      </div>
                    )}

                    {activeVolume.hitlArtifacts.bridgeModules.length === 0 ? (
                      <p className="text-xs text-[#6B645B] dark:text-[#8E9BB0]">
                        پیش‌نیاز پنهان جدیدی خارج از مفاهیم تثبیت‌شده برای این جلد شناسایی نشد.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {activeVolume.hitlArtifacts.bridgeModules.slice(0, 14).map((bm) => {
                          const draft = bridgeEdits[bm.id] || {
                            enabled: bm.enabled,
                            explanationFa: bm.explanationFa,
                            simpleExampleFa: bm.simpleExampleFa,
                          };
                          return (
                            <div
                              key={bm.id}
                              className="rounded-xl border border-[#E6E0D5] dark:border-[#263142] bg-[#FCFBF8] dark:bg-[#111720] p-3.5 space-y-2"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="text-xs font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
                                  {bm.term}
                                  <span className="mr-2 font-normal text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
                                    دسته: {bm.category} · پیش از گره {bm.insertBeforeNodeId}
                                  </span>
                                </div>
                                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1A1816] dark:text-[#E8ECF2] cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={draft.enabled}
                                    onChange={(e) =>
                                      setBridgeEdits((prev) => ({
                                        ...prev,
                                        [bm.id]: { ...draft, enabled: e.target.checked },
                                      }))
                                    }
                                    className="h-4 w-4 accent-[#1E3A5F]"
                                  />
                                  <span>فعال در کادر پیش‌نیاز</span>
                                </label>
                              </div>
                              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                <input
                                  type="text"
                                  value={draft.explanationFa}
                                  onChange={(e) =>
                                    setBridgeEdits((prev) => ({
                                      ...prev,
                                      [bm.id]: { ...draft, explanationFa: e.target.value },
                                    }))
                                  }
                                  aria-label={`تعریف ساده ${bm.term}`}
                                  className="w-full rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-3 py-1.5 text-xs text-[#1A1816] dark:text-[#E8ECF2]"
                                />
                                <input
                                  type="text"
                                  value={draft.simpleExampleFa}
                                  onChange={(e) =>
                                    setBridgeEdits((prev) => ({
                                      ...prev,
                                      [bm.id]: { ...draft, simpleExampleFa: e.target.value },
                                    }))
                                  }
                                  aria-label={`مثال ملموس ${bm.term}`}
                                  className="w-full rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-3 py-1.5 text-xs text-[#1A1816] dark:text-[#E8ECF2]"
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* HITL View 3: Topological Chapter Graph */}
                {hitlSubTab === 'graph' && (
                  <div className="space-y-2.5">
                    <div className="text-xs text-[#6B645B] dark:text-[#8E9BB0] tabular-nums">
                      گره‌های گراف آموزشی: {toPersianDigits(activeVolume.hitlArtifacts.graphNodes.length)}
                      {' · '}شکافت‌های مارپیچی (Spiral Splits): {toPersianDigits(activeVolume.hitlArtifacts.spiralSplitsCount)}
                      {' · '}می‌توانید پیش از تأیید HITL ترتیب یا عنوان فصل‌ها را ویرایش کنید.
                    </div>
                    {chapterOrderDraft.map((item, idx) => {
                      const meta = activeVolume.hitlArtifacts?.chapterOrder.find(
                        (c) => c.chapterId === item.chapterId
                      );
                      return (
                        <div
                          key={item.chapterId}
                          className="flex flex-wrap items-center gap-3 rounded-xl border border-[#E6E0D5] dark:border-[#263142] bg-[#FCFBF8] dark:bg-[#111720] p-3"
                        >
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleMoveChapter(idx, -1)}
                              disabled={idx === 0}
                              aria-label="انتقال فصل به بالا"
                              className="rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] p-1 text-[#4A453F] dark:text-[#CBD5E1] disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveChapter(idx, 1)}
                              disabled={idx === chapterOrderDraft.length - 1}
                              aria-label="انتقال فصل به پایین"
                              className="rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] p-1 text-[#4A453F] dark:text-[#CBD5E1] disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <span className="w-12 text-xs font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5] tabular-nums">
                            فصل {toPersianDigits(idx + 1)}
                          </span>
                          <input
                            type="text"
                            value={item.title}
                            onChange={(e) =>
                              setChapterOrderDraft((prev) =>
                                prev.map((c, i) =>
                                  i === idx ? { ...c, title: e.target.value } : c
                                )
                              )
                            }
                            className="min-w-[220px] flex-1 rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-3 py-1.5 text-xs font-semibold text-[#1A1816] dark:text-[#E8ECF2]"
                          />
                          <div className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0] tabular-nums whitespace-nowrap">
                            {toPersianDigits(meta?.wordCount ?? 0)} واژه ·{' '}
                            {toPersianDigits(meta?.lockedAssetsCount ?? 0)} دارایی قفل‌شده ·{' '}
                            {toPersianDigits(meta?.numericAnchorsCount ?? 0)} لنگر عددی
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* ================================================================ */}
        {/* SUB-TAB 2: STAGE 4 DUAL-LAYER REWRITE & STAGE 5 FULL_3_LAYER     */}
        {/* ================================================================ */}
        {innerTab === 'stage4_5' && (
          <div className="p-5 space-y-5">
            {!activeVolume.hitlApproved ? (
              <div className="rounded-xl border border-[#E7D8B6] dark:border-[#5C4418] bg-[#FCF7EA] dark:bg-[#2A2010] p-6 text-center space-y-3">
                <Lock className="mx-auto h-7 w-7 text-[#9A3412] dark:text-[#FBBF24]" />
                <h4 className="text-sm font-extrabold text-[#78350F] dark:text-[#FCD34D]">
                  مرحلهٔ ۴ مسدود است — ابتدا دروازهٔ تأیید انسانی (HITL Gate) را تأیید کنید
                </h4>
                <p className="mx-auto max-w-xl text-xs leading-6 text-[#57534E] dark:text-[#CBD5E1]">
                  مطابق قانون ضدحذف و ضدتوهم، هیچ فصلی از جلد {toPersianDigits(activeVolume.volumeNumber)} بدون بررسی و تأیید صریح خروجی مراحل ۱ تا ۳ وارد نگارش انبوه نمی‌شود.
                </p>
                <button
                  type="button"
                  onClick={() => setInnerTab('hitl')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E3A5F] dark:bg-[#2B5B9E] px-4 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  <span>بازگشت به دروازهٔ HITL (مراحل ۱ تا ۳)</span>
                </button>
              </div>
            ) : (
              <>
                {/* Volume Stage 4 & 5 Action Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-4">
                  <div className="space-y-0.5 text-xs tabular-nums">
                    <div className="font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                      وضعیت ممیزی مرحلهٔ ۵ (full_3_layer):{' '}
                      <span className="text-[#1E3A5F] dark:text-[#7EB3F5]">
                        {toPersianDigits(activeVerifiedCount)} از {toPersianDigits(activeVolume.chapters.length)} فصل تأیید ۱۰۰٪ شده
                      </span>
                    </div>
                    <div className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
                      ترتیب بلوکی اجباری هر فصل: [پیش‌نیاز و زبان ساده] ← [متن علمی مرجع] ← [[FIG/TBL]] ← چک‌لیست + کلینیکی ایران + جمع‌بندی ۳۰ ثانیه‌ای + ارجاع به فصل بعد
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-testid="rewrite-full-volume-btn"
                      onClick={() => void handleRewriteFullVolume()}
                      disabled={busyAction !== null}
                      className={`inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-bold cursor-pointer disabled:opacity-50 ${
                        stage45ActionPriority.rewriteVariant === 'primary'
                          ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white hover:bg-[#162C49]'
                          : 'border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#FAF9F6] dark:hover:bg-[#1E293B]'
                      }`}
                    >
                      {busyAction === `vol-${activeVolume.volumeId}` ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Play className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {activeAllVerified
                          ? 'بازآفرینی و ممیزی مجدد جلد'
                          : `اجرای مرحله ۴ + ممیزی full_3_layer همهٔ فصل‌های جلد ${toPersianDigits(activeVolume.volumeNumber)}`}
                      </span>
                    </button>

                    <button
                      type="button"
                      data-testid="sync-publish-volume-btn"
                      onClick={() => void handleSyncAndPublishVolume()}
                      disabled={busyAction !== null || !activeAllVerified}
                      className={`inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-bold cursor-pointer disabled:opacity-40 ${
                        stage45ActionPriority.syncVariant === 'primary'
                          ? 'bg-[#166534] dark:bg-[#059669] text-white hover:opacity-95 shadow-xs'
                          : 'border border-[#C9DED2] dark:border-[#1E4D36] bg-[#F3F9F5] dark:bg-[#112A1E] text-[#166534] dark:text-[#6EE7B7]'
                      }`}
                    >
                      {busyAction === `sync-${activeVolume.volumeId}` ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <ArrowLeft className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {activeVolume.nextVolumeId
                          ? 'همگام‌سازی با جلد بعد + انتشار در کتابخانه'
                          : 'همگام‌سازی نهایی و انتشار در کتابخانه مرجع'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Per-Chapter Dual-Layer Cards */}
                <div className="space-y-3">
                  {activeVolume.chapters.map((ch: VolumeChapterRewriteRecord) => {
                    const readerOpen = expandedReaderChapterId === ch.chapterId;
                    const auditOpen = expandedAuditChapterId === ch.chapterId;
                    const qaScore = ch.stage5Report?.reverseQa?.scorePercent;
                    const patchesCount = ch.surgicalPatchHistory.length;

                    return (
                      <article
                        key={ch.chapterId}
                        data-testid={`chapter-card-${ch.chapterId}`}
                        className="rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-[#FCFBF8] dark:bg-[#111720] overflow-hidden"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                          <div className="space-y-1 min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5] tabular-nums">
                                فصل {toPersianDigits(ch.orderIndex)}
                              </span>
                              <h4 className="text-xs sm:text-sm font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                                {ch.title}
                              </h4>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#6B645B] dark:text-[#8E9BB0] tabular-nums">
                              <span>منبع: {toPersianDigits(ch.sourceWordCount)} واژه</span>
                              <span>·</span>
                              <span>دارایی قفل‌شده: {toPersianDigits(ch.expectedLockedTokens.length)}</span>
                              {ch.status === 'verified' && (
                                <>
                                  <span>·</span>
                                  <span className="font-bold text-[#166534] dark:text-[#6EE7B7]">
                                    ممیزی full_3_layer: پوشش {toPersianDigits(ch.coveragePercent)}٪
                                  </span>
                                  {typeof qaScore === 'number' && (
                                    <>
                                      <span>·</span>
                                      <span className="font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                                        Blind QA: {toPersianDigits(qaScore)}٪
                                      </span>
                                    </>
                                  )}
                                  {patchesCount > 0 && (
                                    <>
                                      <span>·</span>
                                      <span className="font-semibold text-[#9A3412] dark:text-[#FBBF24]">
                                        {toPersianDigits(patchesCount)} اصلاح جراحی
                                      </span>
                                    </>
                                  )}
                                </>
                              )}
                              {ch.status === 'failed' && ch.lastErrorFa && (
                                <span className="font-bold text-[#9A3412] dark:text-[#FCA5A5]">
                                  · {ch.lastErrorFa}
                                </span>
                              )}
                            </div>

                            {/* 4-Zone Structure Verification Strip */}
                            {ch.structureCheck && (
                              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                                {[
                                  ['[پیش‌نیاز و زبان ساده]', ch.structureCheck.hasScaffoldingTopBox],
                                  ['مثال ملموس و واژه‌نامه', ch.structureCheck.scaffoldingHasConcreteExample && ch.structureCheck.scaffoldingDefinesNewTerms],
                                  ['[متن علمی مرجع]', ch.structureCheck.hasAuthoritativeCore && ch.structureCheck.hasZeroChattyOrTeacherStudentTone],
                                  ['دارایی [[FIG/TBL]]', ch.structureCheck.hasAllLockedAssetsDescribed],
                                  ['چک‌لیست + کلینیکی ایران + ۳۰ ثانیه + فصل بعد', ch.structureCheck.hasPracticalChecklist && ch.structureCheck.hasIranWorkshopClinicalCase && ch.structureCheck.hasThirtySecondSummary && ch.structureCheck.hasNextChapterLink],
                                ].map(([label, ok]) => (
                                  <span
                                    key={String(label)}
                                    className={`inline-flex items-center gap-1 font-medium ${
                                      ok
                                        ? 'text-[#166534] dark:text-[#6EE7B7]'
                                        : 'text-[#9A3412] dark:text-[#FCA5A5]'
                                    }`}
                                  >
                                    {ok ? '✓' : '✕'} {String(label)}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void handleRewriteSingleChapter(ch.chapterId)}
                              disabled={busyAction !== null}
                              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#1E3A5F] dark:border-[#4F8FEA] bg-white dark:bg-[#161D27] px-3 py-1.5 text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#F4F8FC] dark:hover:bg-[#1B2B40] cursor-pointer disabled:opacity-50"
                            >
                              {busyAction === `ch-${ch.chapterId}` ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Cpu className="h-3.5 w-3.5" />
                              )}
                              <span>{ch.status === 'verified' ? 'بازبینی مجدد' : 'بازنویسی + ممیزی ۳لایه'}</span>
                            </button>

                            {ch.compiledMasterMarkdown && (
                              <button
                                type="button"
                                data-testid={`toggle-reader-${ch.chapterId}`}
                                onClick={() =>
                                  setExpandedReaderChapterId(readerOpen ? null : ch.chapterId)
                                }
                                className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-2.5 py-1.5 text-xs font-semibold text-[#1A1816] dark:text-[#E8ECF2] hover:bg-[#EFECE4] dark:hover:bg-[#1E293B] cursor-pointer"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                <span>متن دولایه</span>
                                {readerOpen ? (
                                  <ChevronUp className="h-3.5 w-3.5" />
                                ) : (
                                  <ChevronDown className="h-3.5 w-3.5" />
                                )}
                              </button>
                            )}

                            {ch.stage5Report && (
                              <button
                                type="button"
                                data-testid={`toggle-audit-${ch.chapterId}`}
                                onClick={() =>
                                  setExpandedAuditChapterId(auditOpen ? null : ch.chapterId)
                                }
                                className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-2.5 py-1.5 text-xs font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#EFECE4] dark:hover:bg-[#1E293B] cursor-pointer"
                              >
                                <ShieldCheck className="h-3.5 w-3.5" />
                                <span>گزارش مرحله ۵</span>
                                {auditOpen ? (
                                  <ChevronUp className="h-3.5 w-3.5" />
                                ) : (
                                  <ChevronDown className="h-3.5 w-3.5" />
                                )}
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Expandable Dual-Layer Chapter Preview */}
                        {readerOpen && ch.compiledMasterMarkdown && (
                          <div className="border-t border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-5">
                            <div className="mb-3 flex items-center justify-between text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
                              <span className="font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                                پیش‌نمایش نسخهٔ دولایه بازآفرینی‌شده (آماده انتشار در کتابخانه مرجع)
                              </span>
                              <span dir="ltr" className="font-mono">
                                {ch.modelUsed}
                              </span>
                            </div>
                            <MasterUnitRichRenderer content={ch.compiledMasterMarkdown} />
                          </div>
                        )}

                        {/* Expandable Stage 5 `full_3_layer` Audit Inspector */}
                        {auditOpen && ch.stage5Report && (
                          <div className="border-t border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-4 space-y-4 text-xs">
                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 tabular-nums">
                              <div className="rounded-lg border border-[#E6E0D5] dark:border-[#263142] bg-white dark:bg-[#161D27] p-2.5">
                                <div className="text-[10px] text-[#6B645B] dark:text-[#8E9BB0]">گیت finish_reason</div>
                                <div className="mt-0.5 font-extrabold text-[#166534] dark:text-[#6EE7B7]" dir="ltr">
                                  {ch.stage5Report.mechanicalGates.finishReason}
                                </div>
                              </div>
                              <div className="rounded-lg border border-[#E6E0D5] dark:border-[#263142] bg-white dark:bg-[#161D27] p-2.5">
                                <div className="text-[10px] text-[#6B645B] dark:text-[#8E9BB0]">دفترکل اعداد/پین‌اوت</div>
                                <div className="mt-0.5 font-extrabold text-[#166534] dark:text-[#6EE7B7]">
                                  {ch.stage5Report.numericInvariantGatePassed ? 'تأیید ۱۰۰٪' : 'نیاز به ترمیم'}
                                </div>
                              </div>
                              <div className="rounded-lg border border-[#E6E0D5] dark:border-[#263142] bg-white dark:bg-[#161D27] p-2.5">
                                <div className="text-[10px] text-[#6B645B] dark:text-[#8E9BB0]">Reverse Blind QA</div>
                                <div className="mt-0.5 font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
                                  {toPersianDigits(ch.stage5Report.reverseQa?.scorePercent ?? 100)}٪
                                </div>
                              </div>
                              <div className="rounded-lg border border-[#E6E0D5] dark:border-[#263142] bg-white dark:bg-[#161D27] p-2.5">
                                <div className="text-[10px] text-[#6B645B] dark:text-[#8E9BB0]">تطابق لایه ساده و علمی</div>
                                <div className="mt-0.5 font-extrabold text-[#166534] dark:text-[#6EE7B7]">
                                  {ch.stage5Report.misconceptionAudit?.passed ? 'بدون تناقض' : 'دارای تناقض'}
                                </div>
                              </div>
                              <div className="rounded-lg border border-[#E6E0D5] dark:border-[#263142] bg-white dark:bg-[#161D27] p-2.5">
                                <div className="text-[10px] text-[#6B645B] dark:text-[#8E9BB0]">پوشش واحدهای دانش و دارایی</div>
                                <div className="mt-0.5 font-extrabold text-[#166534] dark:text-[#6EE7B7]">
                                  {toPersianDigits(ch.stage5Report.figureTableCoveragePercent)}٪ /{' '}
                                  {toPersianDigits(ch.stage5Report.knowledgeUnitCoveragePercent)}٪
                                </div>
                              </div>
                            </div>

                            {/* Reverse Blind QA Details */}
                            {ch.stage5Report.reverseQa && ch.stage5Report.reverseQa.items.length > 0 && (
                              <div className="space-y-1.5">
                                <h5 className="text-[11px] font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
                                  ممیزی معکوس کور (Reverse Blind QA — صفر دسترسی به منبع برای داور)
                                </h5>
                                <div className="space-y-1.5">
                                  {ch.stage5Report.reverseQa.items.map((qa) => (
                                    <div
                                      key={qa.id}
                                      className="rounded-lg border border-[#E6E0D5] dark:border-[#263142] bg-white dark:bg-[#161D27] p-2.5 text-[11px] leading-6"
                                    >
                                      <div className="font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                                        {qa.matched ? '✓ ' : '✕ '}
                                        {qa.questionFa}
                                      </div>
                                      <div className="text-[#4A453F] dark:text-[#CBD5E1]">
                                        <strong>پاسخ خوانندهٔ کور: </strong>
                                        {qa.blindReaderAnswerFa}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Surgical Patch History */}
                            {ch.surgicalPatchHistory.length > 0 && (
                              <div className="space-y-1.5">
                                <h5 className="flex items-center gap-1.5 text-[11px] font-extrabold text-[#9A3412] dark:text-[#FBBF24]">
                                  <Wrench className="h-3.5 w-3.5" />
                                  <span>گزارش اصلاح جراحی خودکار (Surgical Patch)</span>
                                </h5>
                                {ch.surgicalPatchHistory.map((p) => (
                                  <div
                                    key={p.attempt}
                                    className="rounded-lg border border-[#E7D8B6] dark:border-[#5C4418] bg-[#FCF7EA] dark:bg-[#2A2010] p-2.5 text-[11px]"
                                  >
                                    تلاش {toPersianDigits(p.attempt)}: {p.reasonSummaryFa} — وضعیت پس از ترمیم:{' '}
                                    <strong>{p.passedAfterPatch ? 'تأیید ۱۰۰٪' : 'نیاز به بررسی'}</strong>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}

        {/* ================================================================ */}
        {/* SUB-TAB 3: LIVE LIVING GLOSSARY & PEDAGOGICAL STATE REGISTRY     */}
        {/* ================================================================ */}
        {innerTab === 'glossary' && (
          <div className="p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                  دفترکل زندهٔ LivingGlossary و PedagogicalState میان‌جلدی
                </h4>
                <p className="text-xs text-[#6B645B] dark:text-[#8E9BB0]">
                  هر اصطلاح فقط در جلد مبدأ تعریف و قفل می‌شود و در جلدهای بعدی بدون بازتعریف تکراری یا متناقض به ارث می‌رسد.
                </p>
              </div>
              <div className="relative min-w-[240px]">
                <Search className="pointer-events-none absolute right-3 top-2.5 h-3.5 w-3.5 text-[#8C8375]" />
                <input
                  type="text"
                  value={glossaryQuery}
                  onChange={(e) => setGlossaryQuery(e.target.value)}
                  placeholder="جستجو در اصطلاحات قفل‌شده…"
                  className="w-full rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] py-1.5 pl-3 pr-9 text-xs text-[#1A1816] dark:text-[#E8ECF2]"
                />
              </div>
            </div>

            {filteredGlossary.length === 0 ? (
              <div className="rounded-xl border border-[#E6E0D5] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-6 text-center text-xs text-[#6B645B] dark:text-[#8E9BB0]">
                هنوز هیچ جلدی همگام‌سازی (Sync) نشده است. پس از تکمیل و همگام‌سازی جلد ۱، تمام اصطلاحات و مفاهیم قفل‌شده به‌صورت زنده در این جدول ثبت می‌شوند.
              </div>
            ) : (
              <div className="overflow-x-auto mobile-responsive-table-container touch-pan-x rounded-xl border border-[#E2DDD3] dark:border-[#263142]">
                <table className="w-full border-collapse text-right text-xs">
                  <thead>
                    <tr className="border-b border-[#E2DDD3] dark:border-[#263142] bg-[#F7F4EE] dark:bg-[#1C2532] text-[#1E3A5F] dark:text-[#7EB3F5]">
                      <th className="px-3.5 py-2.5 font-bold">اصطلاح / نماد قفل‌شده</th>
                      <th className="px-3.5 py-2.5 font-bold">جلد مبدأ قفل‌گذاری</th>
                      <th className="px-3.5 py-2.5 font-bold">تعریف مرجع تثبیت‌شده</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE4] dark:divide-[#263142]">
                    {filteredGlossary.map((g) => {
                      const prov =
                        state.termProvenanceByVolume[g.canonicalTerm.trim().toLowerCase()];
                      return (
                        <tr key={g.id} className="bg-white dark:bg-[#161D27]">
                          <td className="px-3.5 py-2.5 font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5] whitespace-nowrap">
                            {g.canonicalTerm}
                          </td>
                          <td className="px-3.5 py-2.5 font-bold text-[#166534] dark:text-[#6EE7B7] whitespace-nowrap tabular-nums">
                            {prov ? `جلد ${toPersianDigits(prov.volumeNumber)}` : 'قفل‌شده'}
                          </td>
                          <td className="px-3.5 py-2.5 leading-6 text-[#292524] dark:text-[#DCE3EE]">
                            {g.definitionFa}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ================================================================ */}
        {/* SUB-TAB 4: WAVE 1 (VOLS 1–3) & WAVE 2 (4,6,7,8) AUDIT REPORT     */}
        {/* ================================================================ */}
        {innerTab === 'audit_report' && (
          <div className="p-5 space-y-6" data-testid="wave-audit-report-view">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                  گزارش ممیزی جامع کل ۱۰ جلد (موج ۱، موج ۲، موج ۳ و ممیزی یکپارچگی کلان)
                </h4>
                <p className="text-xs text-[#6B645B] dark:text-[#8E9BB0]">
                  ارزیابی پوشش ۱۰۰٪ شناسه‌های منبع (S_i)، ارجاعات متقابل (↗)، دارایی‌های [[FIG_xxx]] در پیش‌نمایش و .docx، و صفر خطای عددی/نگارشی
                </p>
              </div>
              <div className="relative flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void runGrandAudit(true)}
                  disabled={grandAuditLoading}
                  className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#1E3A5F] dark:bg-[#2B5B9E] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#162C49] cursor-pointer disabled:opacity-50"
                >
                  {grandAuditLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ShieldCheck className="h-3.5 w-3.5" />
                  )}
                  <span>اجرای ممیزی قطعی ۱۰ جلد (+ .docx)</span>
                </button>
                <div className="relative">
                  <button
                    type="button"
                    aria-haspopup="menu"
                    aria-expanded={showAuditDownloadMenu}
                    onClick={() => setShowAuditDownloadMenu((v) => !v)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-1.5 text-xs font-semibold text-[#1A1816] dark:text-[#E8ECF2] hover:bg-[#EFECE4] dark:hover:bg-[#1E293B] cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                    <span>دانلود گزارش</span>
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                  {showAuditDownloadMenu && (
                    <div
                      role="menu"
                      className="absolute left-0 z-20 mt-1.5 w-48 rounded-xl border border-[#E2DDD3] dark:border-[#334155] bg-white dark:bg-[#161D27] p-1.5 shadow-lg space-y-1"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setShowAuditDownloadMenu(false);
                          handleDownloadAuditReport('md');
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-right text-xs font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#EEF3F8] dark:hover:bg-[#222D3D] cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>دانلود گزارش Markdown</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setShowAuditDownloadMenu(false);
                          handleDownloadAuditReport('json');
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-right text-xs font-semibold text-[#1A1816] dark:text-[#E8ECF2] hover:bg-[#FAF9F6] dark:hover:bg-[#222D3D] cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>دانلود JSON ممیزی</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Live Deterministic 10-Volume Grand Integrity Audit Scorecard */}
            <div
              data-testid="ten-volume-grand-audit-card"
              className="rounded-xl border border-[#C9DED2] dark:border-[#1E4D36] bg-[#F6FBF8] dark:bg-[#0F1F18] p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-extrabold text-[#166534] dark:text-[#6EE7B7]">
                  <FileCheck2 className="h-4 w-4" />
                  <span>ممیزی یکپارچگی کلان ۱۰ جلد (صفر اعتماد به ادعای مدل)</span>
                </div>
                {grandAudit && (
                  <span className="text-[11px] font-bold text-[#166534] dark:text-[#6EE7B7] tabular-nums">
                    {grandAudit.passed ? 'تأیید ۱۰۰٪ یکپارچگی' : 'نیازمند بررسی'} ·{' '}
                    {toPersianDigits(grandAudit.summary.totalWords.toLocaleString('en-US'))} واژه
                  </span>
                )}
              </div>

              {grandAuditLoading && !grandAudit ? (
                <div className="flex items-center gap-2 text-xs text-[#57534E] dark:text-[#A8B3C5]">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>در حال اجرای اسکریپت ممیزی قطعی روی تمام ۱۰ جلد…</span>
                </div>
              ) : grandAudit ? (
                <>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 text-xs tabular-nums">
                    <div className="rounded-lg border border-[#D8E7DF] dark:border-[#1F3A2C] bg-white dark:bg-[#14231C] p-2.5">
                      <div className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">پوشش شناسه‌های S_i</div>
                      <div className="mt-0.5 font-extrabold text-[#166534] dark:text-[#6EE7B7]">
                        {toPersianDigits(grandAudit.summary.sourceSpanCoveragePercent)}٪ ({toPersianDigits(grandAudit.summary.coveredSourceSpans)}/{toPersianDigits(grandAudit.summary.totalSourceSpans)})
                      </div>
                    </div>
                    <div className="rounded-lg border border-[#D8E7DF] dark:border-[#1F3A2C] bg-white dark:bg-[#14231C] p-2.5">
                      <div className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">ارجاعات متقابل (↗)</div>
                      <div className="mt-0.5 font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
                        {toPersianDigits(grandAudit.summary.totalCrossRefs)} لینک · {toPersianDigits(grandAudit.summary.brokenCrossRefsCount)} شکسته
                      </div>
                    </div>
                    <div className="rounded-lg border border-[#D8E7DF] dark:border-[#1F3A2C] bg-white dark:bg-[#14231C] p-2.5">
                      <div className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">تصاویر [[FIG_xxx]]</div>
                      <div className="mt-0.5 font-extrabold text-[#166534] dark:text-[#6EE7B7]">
                        {toPersianDigits(grandAudit.summary.referencedImageAssetsCount)} دارایی · {toPersianDigits(grandAudit.summary.missingDiskAssetsCount)} مفقود
                      </div>
                    </div>
                    <div className="rounded-lg border border-[#D8E7DF] dark:border-[#1F3A2C] bg-white dark:bg-[#14231C] p-2.5">
                      <div className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">قفل اعداد/هگز/واحد</div>
                      <div className="mt-0.5 font-extrabold text-[#166534] dark:text-[#6EE7B7]">
                        {toPersianDigits(grandAudit.summary.numericHexUnitErrorsCount)} خطا
                      </div>
                    </div>
                    <div className="rounded-lg border border-[#D8E7DF] dark:border-[#1F3A2C] bg-white dark:bg-[#14231C] p-2.5">
                      <div className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">لحن چتی / دفترکل / تنبلانه</div>
                      <div className="mt-0.5 font-extrabold text-[#166534] dark:text-[#6EE7B7]">
                        {toPersianDigits(
                          grandAudit.summary.chattyToneRemnantsCount +
                            grandAudit.summary.chatLedgerRemnantsCount +
                            grandAudit.summary.lazyPhrasesCount
                        )}{' '}
                        مورد
                      </div>
                    </div>
                    <div className="rounded-lg border border-[#D8E7DF] dark:border-[#1F3A2C] bg-white dark:bg-[#14231C] p-2.5">
                      <div className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">Valeo J34 و جلد ۹</div>
                      <div className="mt-0.5 font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
                        {toPersianDigits(grandAudit.summary.vol10ValeoJ34ImagesLinked)}/۱۰ VLM · {grandAudit.summary.vol9TopBoxCoverage} کادر
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {grandAudit.trilogyChecks.map((chk) => (
                      <div
                        key={chk.key}
                        className="flex items-start gap-2 rounded-lg bg-white/80 dark:bg-[#14231C]/80 px-2.5 py-1.5 text-[11px]"
                      >
                        <CheckCircle2
                          className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                            chk.passed ? 'text-[#166534] dark:text-[#6EE7B7]' : 'text-[#9A3412]'
                          }`}
                        />
                        <div>
                          <div className="font-bold text-[#1A1816] dark:text-[#E8ECF2]">{chk.labelFa}</div>
                          <div className="text-[#57534E] dark:text-[#94A3B8]">{chk.detail}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : null}
            </div>

            {[state.wave1Report, state.wave2Report, ...(state.wave3Report ? [state.wave3Report] : [])].map((wave) => (
              <div
                key={wave.wave}
                className="rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-[#FCFBF8] dark:bg-[#111720] overflow-hidden"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2DDD3] dark:border-[#263142] bg-[#F7F4EE] dark:bg-[#1C2532] px-4 py-3">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
                    <Layers className="h-4 w-4" />
                    <span>{wave.waveLabelFa}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-bold tabular-nums">
                    <span className="text-[#1A1816] dark:text-[#E8ECF2]">
                      جلدهای تکمیل‌شده: {toPersianDigits(wave.completedVolumesCount)} / {toPersianDigits(wave.totalVolumesCount)}
                    </span>
                    <span className="text-[#166534] dark:text-[#6EE7B7]">
                      پوشش فصل‌ها: {toPersianDigits(wave.overallCoveragePercent)}٪
                    </span>
                    <span className="text-[#1E3A5F] dark:text-[#7EB3F5]">
                      میانگین Blind QA: {toPersianDigits(wave.avgReverseBlindQaScore)}٪
                    </span>
                    <span className="text-[#6B645B] dark:text-[#CBD5E1]">
                      Surgical Patch: {toPersianDigits(wave.totalSurgicalPatchesApplied)}
                    </span>
                  </div>
                </div>

                <div className="overflow-x-auto mobile-responsive-table-container touch-pan-x">
                  <table className="w-full border-collapse text-right text-xs tabular-nums">
                    <thead>
                      <tr className="border-b border-[#E2DDD3] dark:border-[#263142] text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
                        <th className="px-3.5 py-2.5 font-bold">جلد</th>
                        <th className="px-3.5 py-2.5 font-bold">وضعیت</th>
                        <th className="px-3.5 py-2.5 font-bold">HITL Gate</th>
                        <th className="px-3.5 py-2.5 font-bold">فصل‌های ممیزی‌شده</th>
                        <th className="px-3.5 py-2.5 font-bold">پوشش</th>
                        <th className="px-3.5 py-2.5 font-bold">Blind QA</th>
                        <th className="px-3.5 py-2.5 font-bold">کج‌فهمی</th>
                        <th className="px-3.5 py-2.5 font-bold">اصلاح جراحی</th>
                        <th className="px-3.5 py-2.5 font-bold">همگام‌سازی مفهوم / واژه</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFECE4] dark:divide-[#263142]">
                      {wave.perVolumeMetrics.map((m) => (
                        <tr key={m.volumeId} className="bg-white dark:bg-[#161D27]">
                          <td className="px-3.5 py-2.5 font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                            {m.shortTitleFa}
                          </td>
                          <td className={`px-3.5 py-2.5 font-bold whitespace-nowrap ${statusMetaFa(m.status).toneClass}`}>
                            {statusMetaFa(m.status).label}
                          </td>
                          <td className="px-3.5 py-2.5 whitespace-nowrap">
                            {m.hitlApproved ? 'تأییدشده' : 'قفل'}
                          </td>
                          <td className="px-3.5 py-2.5 whitespace-nowrap">
                            {toPersianDigits(m.verifiedChapters)} / {toPersianDigits(m.totalChapters)}
                          </td>
                          <td className="px-3.5 py-2.5 font-bold text-[#166534] dark:text-[#6EE7B7]">
                            {toPersianDigits(m.coveragePercent)}٪
                          </td>
                          <td className="px-3.5 py-2.5 font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                            {toPersianDigits(m.reverseQaScorePercent)}٪
                          </td>
                          <td className="px-3.5 py-2.5">{toPersianDigits(m.misconceptionsCount)}</td>
                          <td className="px-3.5 py-2.5">{toPersianDigits(m.surgicalPatchesCount)}</td>
                          <td className="px-3.5 py-2.5 whitespace-nowrap">
                            +{toPersianDigits(m.newlyAddedConcepts)} / +{toPersianDigits(m.newlyAddedGlossaryTerms)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
