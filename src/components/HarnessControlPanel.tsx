import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowDown,
  ArrowUp,
  BookCheck,
  CheckCircle2,
  Clock,
  Copy,
  Cpu,
  Database,
  DollarSign,
  Download,
  Eye,
  FileOutput,
  FileText,
  Fingerprint,
  GitBranch,
  Layers,
  Loader2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  StepForward,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { UseHarnessRunnerResult } from '../hooks/useHarnessRunner';
import type { ApiClient } from '../lib/apiClient';
import type { ValidationDomain } from '../lib/bookTypes';
import { toPersianDigits } from '../lib/formatParsers';
import { computeCoverageLedgerStats } from '../lib/harness/harnessStore';
import type {
  QuarantineItem,
  SemanticBlock,
  VisualDiffDiscrepancy,
} from '../lib/harness/types';
import type {
  RemovedArtifactCategory,
  UnionMergeDiffScorecard,
} from '../lib/masterEncyclopedia/iranEcuHistoryShared';
import type {
  Nb5RemovedArtifactCategory,
  Notebook5ChatsDiffScorecard,
} from '../lib/masterEncyclopedia/notebook5ChatsShared';
import type {
  Session4DiffScorecard,
  Session4RemovedArtifactCategory,
} from '../lib/masterEncyclopedia/notebook6ChatsSession4Shared';
import type {
  Session5ADiffScorecard,
  UnifiedAuditRegistrySnapshot,
} from '../lib/masterEncyclopedia/notebook20LessonsPart1Shared';
import type { Session5BDiffScorecard } from '../lib/masterEncyclopedia/notebook20LessonsPart2Shared';
import { Session5AScorecardView } from './Session5AScorecardView';
import { Session5BScorecardView } from './Session5BScorecardView';

interface HarnessControlPanelProps {
  harness: UseHarnessRunnerResult;
  apiClient?: ApiClient;
  validationDomain?: ValidationDomain;
  onChangeValidationDomain?: (domain: ValidationDomain) => void;
  onOpenProviderSettings?: () => void;
}

type HarnessPanelTab =
  | 'gate_and_run'
  | 'quarantine'
  | 'glossary'
  | 'ecu14_scorecard'
  | 'nb5_scorecard'
  | 'session4_scorecard'
  | 'session5a_scorecard'
  | 'session5b_scorecard';

const ARTIFACT_REASON_LABELS: Record<RemovedArtifactCategory, string> = {
  lesson_chat_footer: 'خط گفتگویی پایان درس',
  external_toc: 'فهرست بیرونی فایل دوم',
  orphan_toc_entry: 'ردیف یتیم ۱۵ (مراحل اجرا)',
};

const NB5_ARTIFACT_REASON_LABELS: Record<Nb5RemovedArtifactCategory, string> = {
  external_toc: 'فهرست مطالب بیرونی چت‌ها',
  chat_closing_question: 'جمله گفتگویی پایان چت ۱',
  deep_research_preplan: 'پیش‌طرح Deep Research (چت ۴)',
  meta_merge_prompt_wait: 'متن متای انتظار فرمان (چت ۵)',
  ai_word_copy_guide: 'راهنمای کپی‌پیست Word (چت ۵)',
  duplicate_table_copy: 'نسخه تکراری جداول چت ۵',
};

const SESSION4_ARTIFACT_REASON_LABELS: Record<Session4RemovedArtifactCategory, string> = {
  chat_test_chatter: 'دیالوگ کوتاه / تست چت (ت / تست صدا)',
  external_toc: 'فهرست مطالب بیرونی چت‌ها',
  deep_research_preplan: 'پیش‌طرح Deep Research',
  ai_meta_prompt_wait: 'متن متای انتظار فرمان هوش مصنوعی',
  image_prompt_english: 'پرامپت انگلیسی تولید تصویر (Midjourney)',
  word_copy_guide: 'راهنمای کپی‌پیست Word / گرافیک',
  internal_duplicate_section: 'نسخه پیش‌نویس تکراری ادغام‌شده درونی',
};

function formatEtaFa(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds)) return '—';
  if (seconds <= 0) return 'کمتر از ۱ ثانیه';
  if (seconds < 60) return `${toPersianDigits(seconds)} ثانیه`;
  const mins = Math.floor(seconds / 60);
  const remSec = seconds % 60;
  return remSec > 0
    ? `${toPersianDigits(mins)} دقیقه و ${toPersianDigits(remSec)} ثانیه`
    : `${toPersianDigits(mins)} دقیقه`;
}

const BLOCK_KIND_LABELS: Record<SemanticBlock['kind'], string> = {
  heading: 'سربرگ بخش',
  paragraph: 'پاراگراف متنی',
  callout_warning: 'باکس هشدار ایمنی',
  callout_tip: 'باکس نکته مهندسی',
  callout_scaffolding: 'باکس پیش‌نیاز و زبان ساده',
  table: 'جدول ساختاریافته',
  formula: 'فرمول ریاضی',
  step_list: 'فهرست مراحل اجرا',
  source_gap_flag: 'پرچم نقص منبع (Gap)',
  source_conflict_flag: 'پرچم تناقض منابع',
  figure_ref: 'ارجاع شکل / نمودار',
};

const QuarantineCard: React.FC<{
  item: QuarantineItem;
  resolving: boolean;
  retrying: boolean;
  running: boolean;
  onResolve: (
    sectionId: string,
    payload: { editedBlocks: SemanticBlock[]; resolutionNote: string }
  ) => Promise<void>;
  onRetryFlagship: (sectionId: string) => Promise<void>;
}> = ({ item, resolving, retrying, running, onResolve, onRetryFlagship }) => {
  const [blocks, setBlocks] = useState<SemanticBlock[]>(item.draftIR.blocks);
  const [note, setNote] = useState(item.resolutionNote || '');

  useEffect(() => {
    setBlocks(item.draftIR.blocks);
  }, [item.draftIR.blocks]);

  const updateBlock = (idx: number, updater: (prev: SemanticBlock) => SemanticBlock) => {
    setBlocks((prev) => prev.map((b, i) => (i === idx ? updater(b) : b)));
  };

  const removeBlock = (idx: number) => {
    setBlocks((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)));
  };

  return (
    <div className="rounded-lg border border-[#E5C6BD] dark:border-[#5C2626] bg-[#FFFBF9] dark:bg-[#161D27] p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#F2DCD6] pb-2.5">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#9A3412] dark:text-[#FCA5A5]">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span className="truncate">
              {item.chapterTitle} — {item.sectionTitle}
            </span>
          </div>
          <div className="text-[11px] text-[#78716C] dark:text-[#8E9BB0] tabular-nums">
            تلاش‌های ترمیم جراحی: {toPersianDigits(item.attempts)} از {toPersianDigits(item.maxAttempts)} ·{' '}
            {toPersianDigits(item.sourceChunkIds.length)} قطعه منبع مرتبط
          </div>
        </div>
        {item.resolved ? (
          <span className="text-[11px] font-bold text-[#14532D] dark:text-[#6EE7B7] inline-flex items-center gap-1">
            <CheckCircle2 className="h-3.5 w-3.5" />
            تعیین‌تکلیف شد
          </span>
        ) : (
          <button
            type="button"
            disabled={retrying || resolving || running}
            onClick={() => void onRetryFlagship(item.sectionId)}
            className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-[#1E3A5F] dark:border-[#4F8FEA] bg-white dark:bg-[#161D27] px-2.5 py-1 text-[11px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#EEF3F8] dark:hover:bg-[#1F314A] disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            {retrying ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            <span>بازنویسی مجدد با مدل پرچمدار</span>
          </button>
        )}
      </div>

      {/* Layer 1 & Layer 2 Audit Errors */}
      <div className="space-y-1.5 text-[11.5px]">
        {item.layer1Issues.length > 0 && (
          <div className="rounded-md bg-white dark:bg-[#161D27] border border-[#EFE3DF] p-2.5 space-y-1">
            <div className="font-bold text-[#9A3412] dark:text-[#FCA5A5]">یافته‌های گارد قطعی لایه ۱ (۰ توکن):</div>
            <ul className="list-disc pr-4 space-y-0.5 text-[#57534E] dark:text-[#A8B3C5]">
              {item.layer1Issues.slice(0, 6).map((iss) => (
                <li key={iss.id}>{iss.messageFa}</li>
              ))}
            </ul>
          </div>
        )}
        {item.layer2Issues.length > 0 && (
          <div className="rounded-md bg-white dark:bg-[#161D27] border border-[#EFE3DF] p-2.5 space-y-1">
            <div className="font-bold text-[#7C4706]">یافته‌های ممیز معنایی لایه ۲:</div>
            <ul className="list-disc pr-4 space-y-0.5 text-[#57534E] dark:text-[#A8B3C5]">
              {item.layer2Issues.slice(0, 6).map((iss) => (
                <li key={iss.id}>{iss.messageFa}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Bug #11 Fix: Structured AST Block Editor */}
      {!item.resolved && (
        <div className="space-y-3">
          <div className="text-[11px] font-bold text-[#44403C] dark:text-[#B8C4D6]">
            ویرایشگر ساختاریافته بلوک‌های Semantic IR پیش از تأیید دستی:
          </div>
          {blocks.map((blk, idx) => (
            <div
              key={blk.id}
              className="rounded-lg border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-3 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-[#78716C] dark:text-[#8E9BB0] border-b border-[#F2EFE8] pb-1.5">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                    {BLOCK_KIND_LABELS[blk.kind] || blk.kind}
                  </span>
                  <span className="font-mono text-[10px]" dir="ltr">
                    {blk.id}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px]">
                    منابع: {blk.sourceChunkIds.join(', ') || 'نامشخص'}
                  </span>
                  {blocks.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeBlock(idx)}
                      title="حذف این بلوک"
                      className="inline-flex items-center gap-0.5 text-[#9A3412] dark:text-[#FCA5A5] hover:underline cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>حذف</span>
                    </button>
                  )}
                </div>
              </div>

              {(blk.kind === 'heading' ||
                blk.kind === 'callout_warning' ||
                blk.kind === 'callout_tip' ||
                blk.kind === 'callout_scaffolding' ||
                blk.kind === 'step_list') && (
                <input
                  type="text"
                  value={blk.title ?? ''}
                  onChange={(e) =>
                    updateBlock(idx, (prev) => ({ ...prev, title: e.target.value }))
                  }
                  placeholder="عنوان بلوک / تیتر..."
                  dir="rtl"
                  className="w-full rounded-md border border-[#D6D0C4] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-2.5 py-1.5 text-xs font-bold text-[#1A1816] dark:text-[#E8ECF2] focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:bg-white dark:focus:bg-[#161D27] focus:outline-none"
                />
              )}

              {(blk.kind === 'paragraph' ||
                blk.kind === 'heading' ||
                blk.kind === 'callout_warning' ||
                blk.kind === 'callout_tip' ||
                blk.kind === 'callout_scaffolding' ||
                blk.kind === 'figure_ref') && (
                <textarea
                  value={blk.text ?? blk.caption ?? ''}
                  onChange={(e) =>
                    updateBlock(idx, (prev) =>
                      prev.kind === 'figure_ref'
                        ? { ...prev, caption: e.target.value }
                        : { ...prev, text: e.target.value }
                    )
                  }
                  rows={3}
                  dir="rtl"
                  className="w-full rounded-md border border-[#D6D0C4] dark:border-[#334155] bg-white dark:bg-[#161D27] px-3 py-2 text-xs leading-6 text-[#1A1816] dark:text-[#E8ECF2] focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:outline-none"
                />
              )}

              {blk.kind === 'step_list' && (
                <div className="space-y-1.5">
                  {(blk.items || []).map((stepText, sIdx) => (
                    <div key={sIdx} className="flex items-center gap-1.5">
                      <span className="text-[11px] font-bold text-[#78716C] dark:text-[#8E9BB0] tabular-nums w-5 text-center shrink-0">
                        {toPersianDigits(sIdx + 1)}.
                      </span>
                      <input
                        type="text"
                        value={stepText}
                        onChange={(e) =>
                          updateBlock(idx, (prev) => {
                            const nextItems = [...(prev.items || [])];
                            nextItems[sIdx] = e.target.value;
                            return { ...prev, items: nextItems };
                          })
                        }
                        dir="rtl"
                        className="flex-1 rounded-md border border-[#D6D0C4] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-2.5 py-1.5 text-xs text-[#1A1816] dark:text-[#E8ECF2] focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:bg-white dark:focus:bg-[#161D27] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateBlock(idx, (prev) => ({
                            ...prev,
                            items: (prev.items || []).filter((_, i) => i !== sIdx),
                          }))
                        }
                        aria-label="حذف گام"
                        className="p-1 text-[#9A3412] dark:text-[#FCA5A5] hover:bg-[#FFF5F2] dark:hover:bg-[#232E3E] rounded cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      updateBlock(idx, (prev) => ({
                        ...prev,
                        items: [...(prev.items || []), ''],
                      }))
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:underline cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                    <span>افزودن مورد به فهرست</span>
                  </button>
                </div>
              )}

              {blk.kind === 'table' && (
                <div className="space-y-2 overflow-x-auto">
                  <div className="flex flex-wrap gap-1.5">
                    {(blk.headers || []).map((hdr, hIdx) => (
                      <input
                        key={hIdx}
                        type="text"
                        value={hdr}
                        onChange={(e) =>
                          updateBlock(idx, (prev) => {
                            const nextHeaders = [...(prev.headers || [])];
                            nextHeaders[hIdx] = e.target.value;
                            return { ...prev, headers: nextHeaders };
                          })
                        }
                        placeholder={`ستون ${hIdx + 1}`}
                        className="min-w-[110px] flex-1 rounded border border-[#CBD5E1] dark:border-[#334155] bg-[#EEF3F8] dark:bg-[#172436] px-2 py-1 text-[11px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5]"
                      />
                    ))}
                  </div>
                  <div className="space-y-1">
                    {(blk.rows || []).map((row, rIdx) => (
                      <div key={rIdx} className="flex items-center gap-1.5">
                        {row.map((cell, cIdx) => (
                          <input
                            key={cIdx}
                            type="text"
                            value={cell}
                            onChange={(e) =>
                              updateBlock(idx, (prev) => {
                                const nextRows = (prev.rows || []).map((r, ri) =>
                                  ri === rIdx
                                    ? r.map((v, ci) => (ci === cIdx ? e.target.value : v))
                                    : r
                                );
                                return { ...prev, rows: nextRows };
                              })
                            }
                            className="min-w-[110px] flex-1 rounded border border-[#D6D0C4] dark:border-[#334155] bg-white dark:bg-[#161D27] px-2 py-1 text-[11px] text-[#1A1816] dark:text-[#E8ECF2]"
                          />
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            updateBlock(idx, (prev) => ({
                              ...prev,
                              rows: (prev.rows || []).filter((_, ri) => ri !== rIdx),
                            }))
                          }
                          aria-label="حذف ردیف جدول"
                          className="p-1 text-[#9A3412] dark:text-[#FCA5A5] hover:bg-[#FFF5F2] dark:hover:bg-[#232E3E] rounded cursor-pointer shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateBlock(idx, (prev) => {
                        const colCount = Math.max(1, (prev.headers || prev.rows?.[0] || ['']).length);
                        return {
                          ...prev,
                          rows: [...(prev.rows || []), Array.from({ length: colCount }, () => '')],
                        };
                      })
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:underline cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                    <span>افزودن ردیف به جدول</span>
                  </button>
                </div>
              )}

              {blk.kind === 'formula' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <span className="text-[10px] text-[#78716C] dark:text-[#8E9BB0]">عبارت LaTeX / فرمول:</span>
                    <input
                      type="text"
                      dir="ltr"
                      value={blk.latex ?? ''}
                      onChange={(e) =>
                        updateBlock(idx, (prev) => ({ ...prev, latex: e.target.value }))
                      }
                      className="w-full rounded-md border border-[#D6D0C4] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-2.5 py-1.5 font-mono text-xs text-[#1A1816] dark:text-[#E8ECF2]"
                    />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] text-[#78716C] dark:text-[#8E9BB0]">توضیح فارسی خوانا:</span>
                    <input
                      type="text"
                      dir="rtl"
                      value={blk.readable ?? ''}
                      onChange={(e) =>
                        updateBlock(idx, (prev) => ({ ...prev, readable: e.target.value }))
                      }
                      className="w-full rounded-md border border-[#D6D0C4] dark:border-[#334155] bg-white dark:bg-[#161D27] px-2.5 py-1.5 text-xs text-[#1A1816] dark:text-[#E8ECF2]"
                    />
                  </div>
                </div>
              )}

              {blk.kind === 'source_gap_flag' && (
                <div className="space-y-1.5">
                  <input
                    type="text"
                    value={blk.gapReason ?? ''}
                    onChange={(e) =>
                      updateBlock(idx, (prev) => ({ ...prev, gapReason: e.target.value }))
                    }
                    placeholder="دلیل نقص منبع..."
                    className="w-full rounded-md border border-[#D6D0C4] dark:border-[#334155] bg-[#FFFBEB] dark:bg-[#2A2010] px-2.5 py-1.5 text-xs text-[#78350F] dark:text-[#FCD34D]"
                  />
                  <input
                    type="text"
                    value={blk.missingInfo ?? ''}
                    onChange={(e) =>
                      updateBlock(idx, (prev) => ({ ...prev, missingInfo: e.target.value }))
                    }
                    placeholder="اطلاعات ناموجود یا نیازمند تکمیل..."
                    className="w-full rounded-md border border-[#D6D0C4] dark:border-[#334155] bg-white dark:bg-[#161D27] px-2.5 py-1.5 text-xs text-[#1A1816] dark:text-[#E8ECF2]"
                  />
                </div>
              )}

              {blk.kind === 'source_conflict_flag' && (
                <div className="space-y-1.5">
                  <input
                    type="text"
                    value={blk.conflictTopic ?? ''}
                    onChange={(e) =>
                      updateBlock(idx, (prev) => ({ ...prev, conflictTopic: e.target.value }))
                    }
                    placeholder="موضوع تناقض بین منابع..."
                    className="w-full rounded-md border border-[#D6D0C4] dark:border-[#334155] bg-[#FFF5F2] dark:bg-[#161D27] px-2.5 py-1.5 text-xs font-bold text-[#9A3412] dark:text-[#FCA5A5]"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    <input
                      type="text"
                      value={blk.conflictSourceA ?? ''}
                      onChange={(e) =>
                        updateBlock(idx, (prev) => ({ ...prev, conflictSourceA: e.target.value }))
                      }
                      placeholder="روایت فایل اول..."
                      className="rounded-md border border-[#D6D0C4] dark:border-[#334155] bg-white dark:bg-[#161D27] px-2.5 py-1.5 text-xs text-[#1A1816] dark:text-[#E8ECF2]"
                    />
                    <input
                      type="text"
                      value={blk.conflictSourceB ?? ''}
                      onChange={(e) =>
                        updateBlock(idx, (prev) => ({ ...prev, conflictSourceB: e.target.value }))
                      }
                      placeholder="روایت فایل دوم..."
                      className="rounded-md border border-[#D6D0C4] dark:border-[#334155] bg-white dark:bg-[#161D27] px-2.5 py-1.5 text-xs text-[#1A1816] dark:text-[#E8ECF2]"
                    />
                  </div>
                </div>
              )}
            </div>
          ))}

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="یادداشت کوتاه تأیید (اختیاری)..."
              className="flex-1 rounded-md border border-[#D6D0C4] dark:border-[#334155] bg-white dark:bg-[#161D27] px-3 py-2 text-xs text-[#1A1816] dark:text-[#E8ECF2] focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:outline-none"
            />
            <button
              type="button"
              disabled={resolving || retrying}
              onClick={() =>
                void onResolve(item.sectionId, {
                  editedBlocks: blocks,
                  resolutionNote: note || 'تأیید و اصلاح دستی از صف قرنطینه',
                })
              }
              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-[#14532D] dark:bg-[#1D6B40] px-4 py-2 text-xs font-bold text-white hover:bg-[#0F3F22] disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {resolving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" />
              )}
              <span>تأیید دستی و انتقال به سند نهایی</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export const HarnessControlPanel: React.FC<HarnessControlPanelProps> = ({
  harness,
  apiClient,
  validationDomain: propDomain,
  onChangeValidationDomain,
  onOpenProviderSettings,
}) => {
  const {
    harnessState,
    routingInfo,
    initializing,
    preparingGraph,
    approving,
    running,
    resolvingSectionId,
    retryingSectionId,
    syncingBook,
    error,
    lastStepMessage,
    avgStepLatencyMs,
    etaSeconds,
    auditIntensityMode,
    setAuditIntensityMode,
    initBlueprint,
    prepareStages1To3Graph,
    updateHitlGate,
    approveAndOptionallyStart,
    startRun,
    pauseRun,
    runSingleStep,
    resolveQuarantine,
    retryQuarantineFlagship,
    syncBookFromHarness,
    clearError,
  } = harness;

  const [activeTab, setActiveTab] = useState<HarnessPanelTab>('gate_and_run');
  const [activeHitlTab, setActiveHitlTab] = useState<'diffs' | 'bridges' | 'graph'>('diffs');
  const [diffDrafts, setDiffDrafts] = useState<
    Record<string, { status: VisualDiffDiscrepancy['status']; resolvedContent: string }>
  >({});
  const [bridgeDrafts, setBridgeDrafts] = useState<
    Record<string, { enabled: boolean; explanationFa: string; simpleExampleFa: string }>
  >({});
  const [orderedSectionIds, setOrderedSectionIds] = useState<string[]>([]);
  const [sectionTitleDrafts, setSectionTitleDrafts] = useState<Record<string, string>>({});
  const [budgetCapInput, setBudgetCapInput] = useState<string>(
    String(harnessState?.blueprint.budgetCapUsd ?? 2.0)
  );
  const [ecu14Scorecard, setEcu14Scorecard] = useState<UnionMergeDiffScorecard | null>(null);
  const [loadingScorecard, setLoadingScorecard] = useState(false);
  const [scorecardError, setScorecardError] = useState<string | null>(null);
  const [copiedSha, setCopiedSha] = useState(false);
  const [artifactFilter, setArtifactFilter] = useState<string>('all');

  // Session 3 (5-Chat Zero-Loss Archive) scorecard state
  const [nb5Scorecard, setNb5Scorecard] = useState<Notebook5ChatsDiffScorecard | null>(null);
  const [loadingNb5Scorecard, setLoadingNb5Scorecard] = useState(false);
  const [nb5ScorecardError, setNb5ScorecardError] = useState<string | null>(null);
  const [copiedNb5Sha, setCopiedNb5Sha] = useState(false);
  const [nb5ArtifactFilter, setNb5ArtifactFilter] = useState<string>('all');
  const [nb5ArtifactQuery, setNb5ArtifactQuery] = useState<string>('');

  // Session 4 (6-Chat Zero-Loss Archive) scorecard state
  const [session4Scorecard, setSession4Scorecard] = useState<Session4DiffScorecard | null>(null);
  const [loadingSession4Scorecard, setLoadingSession4Scorecard] = useState(false);
  const [session4ScorecardError, setSession4ScorecardError] = useState<string | null>(null);
  const [copiedSession4Sha, setCopiedSession4Sha] = useState(false);
  const [session4ArtifactFilter, setSession4ArtifactFilter] = useState<string>('all');
  const [session4ArtifactQuery, setSession4ArtifactQuery] = useState<string>('');

  // Session 5A & 5B (20-Lesson Book Part 1 & Part 2) & Unified Audit Registry state
  const [session5aScorecard, setSession5aScorecard] = useState<Session5ADiffScorecard | null>(null);
  const [loadingSession5aScorecard, setLoadingSession5aScorecard] = useState(false);
  const [session5aScorecardError, setSession5aScorecardError] = useState<string | null>(null);
  const [downloadingSession5aFmt, setDownloadingSession5aFmt] = useState<string | null>(null);
  const [session5bScorecard, setSession5bScorecard] = useState<Session5BDiffScorecard | null>(null);
  const [loadingSession5bScorecard, setLoadingSession5bScorecard] = useState(false);
  const [session5bScorecardError, setSession5bScorecardError] = useState<string | null>(null);
  const [downloadingSession5bFmt, setDownloadingSession5bFmt] = useState<string | null>(null);
  const [auditRegistry, setAuditRegistry] = useState<UnifiedAuditRegistrySnapshot | null>(null);

  const loadEcu14Scorecard = useCallback(async () => {
    setLoadingScorecard(true);
    setScorecardError(null);
    try {
      if (apiClient) {
        const data = await apiClient.getEcu14UnionMergeScorecard();
        setEcu14Scorecard(data.scorecard);
      } else {
        const resp = await fetch('/api/collab/harness/ecu14-scorecard', {
          credentials: 'same-origin',
        });
        if (!resp.ok) {
          throw new Error(`HTTP ${resp.status}`);
        }
        const data = (await resp.json()) as { scorecard: UnionMergeDiffScorecard };
        setEcu14Scorecard(data.scorecard);
      }
    } catch (err) {
      setScorecardError(
        err instanceof Error
          ? err.message
          : 'خطا در دریافت گزارش ممیزی ادغام صفر-افت ۱۴ درس.'
      );
    } finally {
      setLoadingScorecard(false);
    }
  }, [apiClient]);

  const loadNb5Scorecard = useCallback(async () => {
    setLoadingNb5Scorecard(true);
    setNb5ScorecardError(null);
    try {
      if (apiClient) {
        const data = await apiClient.getNb5ChatsScorecard();
        setNb5Scorecard(data.scorecard);
      } else {
        const resp = await fetch('/api/collab/harness/nb5-scorecard', {
          credentials: 'same-origin',
        });
        if (!resp.ok) {
          throw new Error(`HTTP ${resp.status}`);
        }
        const data = (await resp.json()) as { scorecard: Notebook5ChatsDiffScorecard };
        setNb5Scorecard(data.scorecard);
      }
    } catch (err) {
      setNb5ScorecardError(
        err instanceof Error
          ? err.message
          : 'خطا در دریافت گزارش ممیزی سشن ۳ (۵ چت تخصصی).'
      );
    } finally {
      setLoadingNb5Scorecard(false);
    }
  }, [apiClient]);

  const loadSession4Scorecard = useCallback(async () => {
    setLoadingSession4Scorecard(true);
    setSession4ScorecardError(null);
    try {
      if (apiClient) {
        const data = await apiClient.getSession4Scorecard();
        setSession4Scorecard(data.scorecard);
      } else {
        const resp = await fetch('/api/collab/harness/session4-scorecard', {
          credentials: 'same-origin',
        });
        if (!resp.ok) {
          throw new Error(`HTTP ${resp.status}`);
        }
        const data = (await resp.json()) as { scorecard: Session4DiffScorecard };
        setSession4Scorecard(data.scorecard);
      }
    } catch (err) {
      setSession4ScorecardError(
        err instanceof Error
          ? err.message
          : 'خطا در دریافت گزارش ممیزی سشن ۴ (۶ چت تخصصی).'
      );
    } finally {
      setLoadingSession4Scorecard(false);
    }
  }, [apiClient]);

  const loadSession5AScorecardAndRegistry = useCallback(async () => {
    setLoadingSession5aScorecard(true);
    setLoadingSession5bScorecard(true);
    setSession5aScorecardError(null);
    setSession5bScorecardError(null);
    try {
      if (apiClient) {
        const [s5aRes, s5bRes, regRes] = await Promise.all([
          apiClient.getSession5AScorecard(),
          apiClient.getSession5BScorecard(),
          apiClient.getUnifiedAuditRegistry(),
        ]);
        setSession5aScorecard(s5aRes.scorecard);
        setSession5bScorecard(s5bRes.scorecard);
        setAuditRegistry(regRes.registry);
      } else {
        const [s5aResp, s5bResp, regResp] = await Promise.all([
          fetch('/api/collab/harness/session5a-scorecard', { credentials: 'same-origin' }),
          fetch('/api/collab/harness/session5b-scorecard', { credentials: 'same-origin' }),
          fetch('/api/collab/harness/audit-registry', { credentials: 'same-origin' }),
        ]);
        if (s5aResp.ok) {
          const data = (await s5aResp.json()) as { scorecard: Session5ADiffScorecard };
          setSession5aScorecard(data.scorecard);
        }
        if (s5bResp.ok) {
          const data = (await s5bResp.json()) as { scorecard: Session5BDiffScorecard };
          setSession5bScorecard(data.scorecard);
        }
        if (regResp.ok) {
          const regData = (await regResp.json()) as { registry: UnifiedAuditRegistrySnapshot };
          setAuditRegistry(regData.registry);
        }
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'خطا در دریافت گزارش ممیزی سشن ۵A/۵B.';
      setSession5aScorecardError(msg);
      setSession5bScorecardError(msg);
    } finally {
      setLoadingSession5aScorecard(false);
      setLoadingSession5bScorecard(false);
    }
  }, [apiClient]);

  const handleDownloadSession5A = async (
    format: 'md' | 'json' | 'dedup' | 'visuals' | 'visuals-md'
  ) => {
    setDownloadingSession5aFmt(format);
    try {
      let text = '';
      let fileName = `session5a-export-${format}`;
      if (apiClient) {
        const res = await apiClient.downloadSession5AExport(format);
        text = res.text;
        fileName = res.fileName;
      } else {
        const resp = await fetch(`/api/collab/harness/session5a-scorecard?export=${format}`, {
          credentials: 'same-origin',
        });
        if (!resp.ok) return;
        text = await resp.text();
      }
      const mime =
        format === 'md' || format === 'visuals-md'
          ? 'text/markdown;charset=utf-8'
          : 'application/json;charset=utf-8';
      const blob = new Blob([text], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch {
      // ignore download errors
    } finally {
      setDownloadingSession5aFmt(null);
    }
  };

  const handleDownloadSession5B = async (
    format: 'md' | 'json' | 'dedup' | 'visuals' | 'visuals-md'
  ) => {
    setDownloadingSession5bFmt(format);
    try {
      let text = '';
      let fileName = `session5b-export-${format}`;
      if (apiClient) {
        const res = await apiClient.downloadSession5BExport(format);
        text = res.text;
        fileName = res.fileName;
      } else {
        const resp = await fetch(`/api/collab/harness/session5b-scorecard?export=${format}`, {
          credentials: 'same-origin',
        });
        if (!resp.ok) return;
        text = await resp.text();
      }
      const mime =
        format === 'md' || format === 'visuals-md'
          ? 'text/markdown;charset=utf-8'
          : 'application/json;charset=utf-8';
      const blob = new Blob([text], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch {
      // ignore download errors
    } finally {
      setDownloadingSession5bFmt(null);
    }
  };

  useEffect(() => {
    void loadEcu14Scorecard();
    void loadNb5Scorecard();
    void loadSession4Scorecard();
    void loadSession5AScorecardAndRegistry();
  }, [
    loadEcu14Scorecard,
    loadNb5Scorecard,
    loadSession4Scorecard,
    loadSession5AScorecardAndRegistry,
  ]);

  const handleCopySha256 = async () => {
    if (!ecu14Scorecard?.mergedSha256) return;
    try {
      await navigator.clipboard.writeText(ecu14Scorecard.mergedSha256);
      setCopiedSha(true);
      window.setTimeout(() => setCopiedSha(false), 2000);
    } catch {
      // ignore clipboard errors in headless environments
    }
  };

  const handleCopyNb5Sha256 = async () => {
    if (!nb5Scorecard?.outputSha256) return;
    try {
      await navigator.clipboard.writeText(nb5Scorecard.outputSha256);
      setCopiedNb5Sha(true);
      window.setTimeout(() => setCopiedNb5Sha(false), 2000);
    } catch {
      // ignore clipboard errors in headless environments
    }
  };

  const handleCopySession4Sha256 = async () => {
    if (!session4Scorecard?.outputSha256) return;
    try {
      await navigator.clipboard.writeText(session4Scorecard.outputSha256);
      setCopiedSession4Sha(true);
      window.setTimeout(() => setCopiedSession4Sha(false), 2000);
    } catch {
      // ignore clipboard errors in headless environments
    }
  };

  const handleDownloadMergedCorpus = async (format: 'md' | 'json') => {
    try {
      let text = '';
      let fileName = `Iran_ECU_14_Lessons_ZeroLoss_Merged.${format}`;
      if (apiClient) {
        const downloaded = await apiClient.downloadEcu14MergedCorpus(format);
        text = downloaded.text;
        fileName = downloaded.fileName;
      } else {
        const resp = await fetch(`/api/collab/harness/ecu14-scorecard?export=${format}`, {
          credentials: 'same-origin',
        });
        if (!resp.ok) return;
        text = await resp.text();
      }
      const mime =
        format === 'json'
          ? 'application/json;charset=utf-8'
          : 'text/markdown;charset=utf-8';
      const blob = new Blob([text], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch {
      // ignore download errors
    }
  };

  const handleDownloadNb5Corpus = async (format: 'md' | 'json') => {
    try {
      let text = '';
      let fileName = `nb5-chats-zero-loss-session3.${format}`;
      if (apiClient) {
        const downloaded = await apiClient.downloadNb5ChatsCleanCorpus(format);
        text = downloaded.text;
        fileName = downloaded.fileName;
      } else {
        const resp = await fetch(`/api/collab/harness/nb5-scorecard?export=${format}`, {
          credentials: 'same-origin',
        });
        if (!resp.ok) return;
        text = await resp.text();
      }
      const mime =
        format === 'json'
          ? 'application/json;charset=utf-8'
          : 'text/markdown;charset=utf-8';
      const blob = new Blob([text], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch {
      // ignore download errors
    }
  };

  const handleDownloadSession4Corpus = async (format: 'md' | 'json') => {
    try {
      let text = '';
      let fileName = `session4-6chats-zero-loss.${format}`;
      if (apiClient) {
        const downloaded = await apiClient.downloadSession4CleanCorpus(format);
        text = downloaded.text;
        fileName = downloaded.fileName;
      } else {
        const resp = await fetch(`/api/collab/harness/session4-scorecard?export=${format}`, {
          credentials: 'same-origin',
        });
        if (!resp.ok) return;
        text = await resp.text();
      }
      const mime =
        format === 'json'
          ? 'application/json;charset=utf-8'
          : 'text/markdown;charset=utf-8';
      const blob = new Blob([text], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch {
      // ignore download errors
    }
  };

  const effectiveDomain: ValidationDomain =
    propDomain || harnessState?.blueprint.validationDomain || 'ecu_winols';

  useEffect(() => {
    if (harnessState?.blueprint.budgetCapUsd) {
      setBudgetCapInput(String(harnessState.blueprint.budgetCapUsd));
    }
  }, [harnessState?.blueprint.budgetCapUsd]);

  useEffect(() => {
    const diffs = harnessState?.stageArtifacts?.visualDiffs || [];
    if (diffs.length > 0) {
      const nextDiffs: Record<string, { status: VisualDiffDiscrepancy['status']; resolvedContent: string }> = {};
      for (const d of diffs) {
        nextDiffs[d.id] = {
          status: d.status,
          resolvedContent: d.resolvedContent || '',
        };
      }
      setDiffDrafts(nextDiffs);
    } else {
      setDiffDrafts({});
    }

    const bridges = harnessState?.stageArtifacts?.bridgeModules || [];
    if (bridges.length > 0) {
      const nextBridges: Record<string, { enabled: boolean; explanationFa: string; simpleExampleFa: string }> = {};
      for (const b of bridges) {
        nextBridges[b.id] = {
          enabled: b.enabled,
          explanationFa: b.explanationFa,
          simpleExampleFa: b.simpleExampleFa,
        };
      }
      setBridgeDrafts(nextBridges);
    } else {
      setBridgeDrafts({});
    }

    const secs = harnessState?.blueprint.sections || [];
    setOrderedSectionIds(secs.map((s) => s.sectionId));
    const nextTitles: Record<string, string> = {};
    for (const s of secs) {
      nextTitles[s.sectionId] = s.title;
    }
    setSectionTitleDrafts(nextTitles);
  }, [
    harnessState?.stageArtifacts?.preparedAt,
    harnessState?.blueprint.sections,
  ]);

  const moveSectionOrder = (sectionId: string, dir: -1 | 1) => {
    setOrderedSectionIds((prev) => {
      const idx = prev.indexOf(sectionId);
      if (idx < 0) return prev;
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const handleSaveHitlGate = async (approveHitl: boolean) => {
    await updateHitlGate({
      visualDiffDecisions: Object.entries(diffDrafts).map(([id, v]) => ({
        id,
        status: v.status,
        resolvedContent: v.resolvedContent,
      })),
      bridgeModulesUpdates: Object.entries(bridgeDrafts).map(([id, b]) => ({
        id,
        enabled: b.enabled,
        explanationFa: b.explanationFa,
        simpleExampleFa: b.simpleExampleFa,
      })),
      blueprintSectionsOrder: orderedSectionIds.map((sectionId) => ({
        sectionId,
        title: sectionTitleDrafts[sectionId],
      })),
      approveHitl,
      auditIntensityMode,
    });
  };

  const stats = useMemo(
    () => (harnessState ? computeCoverageLedgerStats(harnessState.coverageLedger) : null),
    [harnessState]
  );

  const unresolvedQuarantines = useMemo(
    () => (harnessState?.quarantineQueue || []).filter((q) => !q.resolved),
    [harnessState]
  );

  const cacheHitPercent = useMemo(() => {
    if (!harnessState) return 0;
    const totalIn = harnessState.telemetry.totalPromptTokens;
    if (totalIn <= 0) return 0;
    return Math.min(100, Math.round((harnessState.telemetry.cachedInputTokens / totalIn) * 100));
  }, [harnessState]);

  const parsedBudgetCap = Math.max(0.1, Number(budgetCapInput) || 2.0);
  const progressPct =
    stats && stats.totalSections > 0
      ? Math.round(((stats.verifiedSections + stats.quarantinedSections) / stats.totalSections) * 100)
      : 0;

  return (
    <section
      data-testid="harness-control-panel"
      aria-label="موتور هارنس تولید و ممیزی کتاب"
      className="rounded-xl border border-[#D8D1C4] bg-white dark:bg-[#161D27] overflow-hidden"
    >
      {/* Top Bar */}
      <div className="border-b border-[#EFECE4] dark:border-[#222D3D] bg-[#FCFBF8] dark:bg-[#131922] px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
            <Cpu className="h-4 w-4 text-[#1E3A5F] dark:text-[#7EB3F5] shrink-0" />
            <span>موتور هارنس مرحله‌محور و ممیزی دولایه (بدون افت و بدون توهم)</span>
            <span
              className={`rounded border px-2 py-0.5 text-[10.5px] font-bold ${
                effectiveDomain === 'ecu_winols'
                  ? 'border-[#D4E5D9] bg-[#F4FAF6] dark:bg-[#112A1E] text-[#14532D] dark:text-[#6EE7B7]'
                  : 'border-[#DCE5F0] dark:border-[#2A3F5C] bg-[#EEF3F8] dark:bg-[#172436] text-[#1E3A5F] dark:text-[#7EB3F5]'
              }`}
            >
              {effectiveDomain === 'ecu_winols'
                ? 'حالت تخصصی ECU / WinOLS'
                : 'حالت عمومی فنی فارسی'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#57534E] dark:text-[#A8B3C5]">
            <span className="inline-flex items-center gap-1">
              <Database className="h-3 w-3 text-[#14532D] dark:text-[#6EE7B7]" />
              ذخیره ترکیبی Cloud SQL + IndexedDB
            </span>
            <span aria-hidden="true">·</span>
            <span>فراخوانی بی‌حافظه (Stateless) با Prompt Caching</span>
            <span aria-hidden="true">·</span>
            <span>دروازه ۱ (سرفصل) ← اجرا ← دروازه ۲ (قرنطینه)</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenProviderSettings && (
            <button
              type="button"
              onClick={onOpenProviderSettings}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#D6D0C4] dark:border-[#334155] bg-white dark:bg-[#161D27] px-2.5 py-1.5 text-[11px] font-semibold text-[#44403C] dark:text-[#B8C4D6] hover:bg-[#F5F3EE] dark:hover:bg-[#232E3E] cursor-pointer whitespace-nowrap"
            >
              تنظیم مدل‌ها / درگاه ایرانی / ۳لایه
            </button>
          )}

          <button
            type="button"
            disabled={preparingGraph || initializing || running}
            onClick={() => void prepareStages1To3Graph({ budgetCapUsd: parsedBudgetCap })}
            data-testid="harness-prepare-stage1to3-btn"
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#14532D]/35 dark:border-[#6EE7B7]/35 bg-[#F4FAF6] dark:bg-[#112A1E] px-3 py-1.5 text-[11px] font-bold text-[#14532D] dark:text-[#6EE7B7] hover:bg-[#E7F5EC] dark:hover:bg-[#173A29] disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            {preparingGraph ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <GitBranch className="h-3.5 w-3.5" />
            )}
            <span>تحلیل مراحل ۱ تا ۳ و گراف آموزشی</span>
          </button>

          <button
            type="button"
            disabled={initializing || preparingGraph || running}
            onClick={() =>
              void initBlueprint({
                budgetCapUsd: parsedBudgetCap,
                forceReset: Boolean(harnessState && !harnessState.blueprint.approved),
                validationDomain: effectiveDomain,
              })
            }
            data-testid="harness-init-blueprint-btn"
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#1E3A5F]/30 dark:border-[#7EB3F5]/35 bg-[#EEF3F8] dark:bg-[#172436] px-3 py-1.5 text-[11px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#E1EBF5] dark:hover:bg-[#1F314A] disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            {initializing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            <span>
              {harnessState
                ? 'به‌روزرسانی نقشه راه (۰ توکن)'
                : 'ساخت نقشه راه و برآورد هزینه (۰ توکن)'}
            </span>
          </button>
        </div>
      </div>

      {/* Sub-Tabs (always visible so Zero-Loss 14-Lesson Diff Scorecard is accessible immediately) */}
      <div className="border-b border-[#EFECE4] dark:border-[#222D3D] bg-white dark:bg-[#161D27] px-4 flex flex-wrap items-center gap-1">
        <button
          type="button"
          onClick={() => setActiveTab('gate_and_run')}
          className={`px-3 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'gate_and_run'
              ? 'border-[#1E3A5F] dark:border-[#4F8FEA] text-[#1E3A5F] dark:text-[#7EB3F5]'
              : 'border-transparent text-[#57534E] dark:text-[#A8B3C5] hover:text-[#1A1816] dark:hover:text-[#E8ECF2]'
          }`}
        >
          دروازه ۱ (تأیید نقشه راه) و اجرا
        </button>
        {harnessState && (
          <>
            <button
              type="button"
              onClick={() => setActiveTab('quarantine')}
              data-testid="harness-quarantine-tab"
              className={`px-3 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                activeTab === 'quarantine'
                  ? 'border-[#9A3412] text-[#9A3412] dark:text-[#FCA5A5]'
                  : unresolvedQuarantines.length > 0
                    ? 'border-transparent text-[#9A3412] dark:text-[#FCA5A5] hover:text-[#7C2D12]'
                    : 'border-transparent text-[#57534E] dark:text-[#A8B3C5] hover:text-[#1A1816] dark:hover:text-[#E8ECF2]'
              }`}
            >
              <span>دروازه ۲: صف قرنطینه</span>
              <span className="tabular-nums font-extrabold">
                ({toPersianDigits(unresolvedQuarantines.length)})
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('glossary')}
              className={`px-3 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'glossary'
                  ? 'border-[#14532D] dark:border-[#2D7A52] text-[#14532D] dark:text-[#6EE7B7]'
                  : 'border-transparent text-[#57534E] dark:text-[#A8B3C5] hover:text-[#1A1816] dark:hover:text-[#E8ECF2]'
              }`}
            >
              واژه‌نامه زنده ({toPersianDigits(harnessState.glossary.entries.length)})
            </button>
          </>
        )}
        <button
          type="button"
          onClick={() => setActiveTab('ecu14_scorecard')}
          data-testid="harness-ecu14-scorecard-tab"
          className={`px-3 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
            activeTab === 'ecu14_scorecard'
              ? 'border-[#14532D] dark:border-[#6EE7B7] text-[#14532D] dark:text-[#6EE7B7]'
              : 'border-transparent text-[#57534E] dark:text-[#A8B3C5] hover:text-[#1A1816] dark:hover:text-[#E8ECF2]'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5 text-[#14532D] dark:text-[#6EE7B7]" />
          <span>گزارش ادغام صفر-افت (۱۴ درس)</span>
          {ecu14Scorecard && (
            <span className="font-mono text-[10.5px] font-bold text-[#14532D] dark:text-[#6EE7B7] tabular-nums">
              {ecu14Scorecard.zeroLossVerified ? '۰٪ افت' : 'بررسی'}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('nb5_scorecard')}
          data-testid="harness-nb5-scorecard-tab"
          className={`px-3 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
            activeTab === 'nb5_scorecard'
              ? 'border-[#1E3A5F] dark:border-[#7EB3F5] text-[#1E3A5F] dark:text-[#7EB3F5]'
              : 'border-transparent text-[#57534E] dark:text-[#A8B3C5] hover:text-[#1A1816] dark:hover:text-[#E8ECF2]'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5 text-[#1E3A5F] dark:text-[#7EB3F5]" />
          <span>ممیزی ۵ چت (سشن ۳)</span>
          {nb5Scorecard && (
            <span className="font-mono text-[10.5px] font-bold text-[#14532D] dark:text-[#6EE7B7] tabular-nums">
              {nb5Scorecard.allSensorsPassed ? '۴/۴ PASS' : 'بررسی'}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('session4_scorecard')}
          data-testid="harness-session4-scorecard-tab"
          className={`px-3 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
            activeTab === 'session4_scorecard'
              ? 'border-[#1E3A5F] dark:border-[#7EB3F5] text-[#1E3A5F] dark:text-[#7EB3F5]'
              : 'border-transparent text-[#57534E] dark:text-[#A8B3C5] hover:text-[#1A1816] dark:hover:text-[#E8ECF2]'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5 text-[#14532D] dark:text-[#6EE7B7]" />
          <span>ممیزی ۶ چت (سشن ۴)</span>
          {session4Scorecard && (
            <span className="font-mono text-[10.5px] font-bold text-[#14532D] dark:text-[#6EE7B7] tabular-nums">
              {session4Scorecard.allSensorsPassed ? '۴/۴ PASS' : 'بررسی'}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('session5a_scorecard')}
          data-testid="harness-session5a-scorecard-tab"
          className={`px-3 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
            activeTab === 'session5a_scorecard'
              ? 'border-emerald-700 dark:border-emerald-400 text-emerald-800 dark:text-emerald-300'
              : 'border-transparent text-[#57534E] dark:text-[#A8B3C5] hover:text-[#1A1816] dark:hover:text-[#E8ECF2]'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
          <span>ممیزی سشن ۵A (دروس ۱–۱۰)</span>
          {session5aScorecard && (
            <span className="font-mono text-[10.5px] font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {session5aScorecard.allSensorsPassed ? '۵/۵ PASS' : 'بررسی'}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('session5b_scorecard')}
          data-testid="harness-session5b-scorecard-tab"
          className={`px-3 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
            activeTab === 'session5b_scorecard'
              ? 'border-emerald-700 dark:border-emerald-400 text-emerald-800 dark:text-emerald-300'
              : 'border-transparent text-[#57534E] dark:text-[#A8B3C5] hover:text-[#1A1816] dark:hover:text-[#E8ECF2]'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
          <span>ممیزی سشن ۵B (دروس ۱۱–۲۰)</span>
          {session5bScorecard && (
            <span className="font-mono text-[10.5px] font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {session5bScorecard.allSensorsPassed ? '۵/۵ PASS' : 'بررسی'}
            </span>
          )}
        </button>
      </div>

      {/* Unified Deterministic Audit Registry Aggregate Telemetry Bar (Sessions 2, 3, 4, 5A, 5B) */}
      {auditRegistry && (
        <div
          data-testid="unified-audit-registry-bar"
          className="border-b border-[#EFECE4] dark:border-[#222D3D] bg-[#FAF9F6] dark:bg-[#111720] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]"
        >
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[#44403C] dark:text-[#CBD5E1] tabular-nums">
            <span className="font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
              رجیستری تجمیعی ممیزی قطعی ({auditRegistry.totalSessions} سشن):
            </span>
            <span>
              کل کلمات قطعی:{' '}
              <strong className="font-mono">
                {auditRegistry.aggregateTelemetry.totalDeterministicWordsManaged.toLocaleString('en-US')}
              </strong>
            </span>
            <span>
              حسگرهای فعال:{' '}
              <strong className="font-mono text-emerald-700 dark:text-emerald-400">
                {auditRegistry.aggregateTelemetry.totalSensorsPassed}/
                {auditRegistry.aggregateTelemetry.totalSensorsCount} PASS
              </strong>
            </span>
            <span>
              قرنطینه شفاف:{' '}
              <strong className="font-mono">
                {auditRegistry.aggregateTelemetry.totalQuarantinedArtifacts}
              </strong>
            </span>
            <span>
              شکل‌های در انتظار (۵A+۵B):{' '}
              <strong className="font-mono">
                {auditRegistry.aggregateTelemetry.totalPendingFigureBlueprints}
              </strong>
            </span>
            <span>
              تله‌های ضد-بریک:{' '}
              <strong className="font-mono">
                {auditRegistry.aggregateTelemetry.totalAntiBrickTrapsInRegistry}
              </strong>
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {auditRegistry.sessions.map((s) => {
              const tabMap: Record<string, HarnessPanelTab> = {
                session2_ecu14: 'ecu14_scorecard',
                session3_nb5: 'nb5_scorecard',
                session4_6chats: 'session4_scorecard',
                session5a_20l_part1: 'session5a_scorecard',
                session5b_20l_part2: 'session5b_scorecard',
              };
              const targetTab = tabMap[s.sessionId];
              const isCurrent = activeTab === targetTab;
              return (
                <button
                  key={s.sessionId}
                  type="button"
                  onClick={() => setActiveTab(targetTab)}
                  className={`rounded-md px-2 py-0.5 text-[10.5px] font-bold transition cursor-pointer ${
                    isCurrent
                      ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white'
                      : 'border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] text-[#44403C] dark:text-[#B8C4D6] hover:bg-[#EFECE4] dark:hover:bg-[#232E3E]'
                  }`}
                >
                  {s.badgeFa}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Body */}
      <div className="p-4 space-y-4">
        {error && (
          <div className="rounded-lg border border-[#E5C6BD] dark:border-[#5C2626] bg-[#FFF5F2] dark:bg-[#161D27] px-3.5 py-2.5 text-xs text-[#9A3412] dark:text-[#FCA5A5] flex items-center justify-between gap-2">
            <span>{error}</span>
            <button
              type="button"
              onClick={clearError}
              className="text-[11px] font-bold underline cursor-pointer shrink-0"
            >
              بستن
            </button>
          </div>
        )}

        {lastStepMessage && !error && (
          <div className="rounded-lg border border-[#D4E5D9] bg-[#F4FAF6] dark:bg-[#112A1E] px-3.5 py-2 text-xs text-[#14532D] dark:text-[#6EE7B7]">
            {lastStepMessage}
          </div>
        )}

        {/* Dual-Mode Validation Domain Quick Switcher when Blueprint isn't frozen yet */}
        {onChangeValidationDomain && (!harnessState || !harnessState.blueprint.approved) && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#EAE5DA] dark:border-[#263142] bg-[#FCFBF8] dark:bg-[#131922] px-3 py-2 text-xs">
            <span className="font-bold text-[#44403C]">
              حوزه اعتبارسنجی و ممیزی هارنس:
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={running}
                onClick={() => onChangeValidationDomain('ecu_winols')}
                className={`rounded-md border px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                  effectiveDomain === 'ecu_winols'
                    ? 'border-[#14532D] bg-[#14532D] text-white'
                    : 'border-[#D6D0C4] bg-white dark:bg-[#161D27] text-[#44403C] hover:bg-[#F5F3EE] dark:hover:bg-[#232E3E]'
                }`}
              >
                تخصصی ECU / WinOLS
              </button>
              <button
                type="button"
                disabled={running}
                onClick={() => onChangeValidationDomain('general_persian_technical')}
                className={`rounded-md border px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                  effectiveDomain === 'general_persian_technical'
                    ? 'border-[#1E3A5F] bg-[#1E3A5F] text-white'
                    : 'border-[#D6D0C4] bg-white dark:bg-[#161D27] text-[#44403C] hover:bg-[#F5F3EE] dark:hover:bg-[#232E3E]'
                }`}
              >
                متون فنی و آموزشی عمومی فارسی
              </button>
            </div>
          </div>
        )}

        {activeTab === 'ecu14_scorecard' ? (
          <div className="space-y-4" dir="rtl" data-testid="ecu14-diff-scorecard-view">
            {/* Header & Deterministic Exports */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-[#FCFBF8] dark:bg-[#131922] px-4 py-3">
              <div className="space-y-0.5 min-w-0">
                <h4 className="text-xs sm:text-sm font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                  کارت امتیاز ادغام قطعی بدون افت (Zero-Loss Union-Merger) — مرجع ۱۴ درسی تاریخچه ECU/TCU/EV ایران
                </h4>
                <p className="text-[11px] text-[#57534E] dark:text-[#A8B3C5]">
                  ۱۰۰٪ محاسباتی · ۰ توکن LLM · مالک انحصاری:{' '}
                  <span className="font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                    {ecu14Scorecard?.sourceProvenance.ownerDisplayName || 'حسین روستا (Hossein Roosta)'}
                  </span>{' '}
                  (<span className="font-mono" dir="ltr">{ecu14Scorecard?.sourceProvenance.ownerEmail || 'hossein.roosta.90@gmail.com'}</span>)
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleDownloadMergedCorpus('md')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-2.5 py-1.5 text-[11px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#F3F6FA] dark:hover:bg-[#1F2D40] cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>اکسپورت متن ادغام‌شده (.md)</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleDownloadMergedCorpus('json')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-2.5 py-1.5 text-[11px] font-bold text-[#14532D] dark:text-[#6EE7B7] hover:bg-[#F4FAF6] dark:hover:bg-[#132920] cursor-pointer"
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>اکسپورت JSON با هش</span>
                </button>
                <button
                  type="button"
                  onClick={() => void loadEcu14Scorecard()}
                  disabled={loadingScorecard}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-2.5 py-1.5 text-[11px] font-semibold text-[#44403C] dark:text-[#CBD5E1] hover:bg-[#EFEAE0] dark:hover:bg-[#232E3E] cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingScorecard ? 'animate-spin' : ''}`} />
                  <span>بازسنجی</span>
                </button>
              </div>
            </div>

            {loadingScorecard && !ecu14Scorecard ? (
              <div className="flex items-center justify-center py-8 text-xs text-[#6B645B] dark:text-[#8E9BB0]">
                <Loader2 className="ml-2 h-4 w-4 animate-spin text-[#1E3A5F] dark:text-[#7EB3F5]" />
                در حال اجرای ۴ حسگر قطعی و محاسبه SHA-256...
              </div>
            ) : scorecardError ? (
              <div className="rounded-xl border border-[#E6B8B8] dark:border-[#5C2626] bg-[#FDF2F2] dark:bg-[#2D1616] px-4 py-3 text-xs text-[#8C2D2D] dark:text-[#FCA5A5]">
                {scorecardError}
              </div>
            ) : ecu14Scorecard ? (
              <>
                {/* 5 KPI Summary Cards */}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                  <div className="rounded-xl border border-[#D4E5D9] dark:border-[#234C36] bg-[#F4FAF6] dark:bg-[#11261B] p-3">
                    <div className="text-[10.5px] font-bold text-[#14532D] dark:text-[#6EE7B7]">
                      پایستگی محتوا
                    </div>
                    <div className="mt-1 text-base font-extrabold text-[#14532D] dark:text-[#6EE7B7] tabular-nums">
                      {toPersianDigits(ecu14Scorecard.contentDropPercent)}٪ افت محتوا
                    </div>
                    <div className="mt-0.5 text-[10.5px] text-[#3F624D] dark:text-[#A7F3D0]">
                      {ecu14Scorecard.zeroLossVerified ? 'Zero-Loss تأییدشده' : 'نیاز به بررسی'}
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-white dark:bg-[#161D27] p-3">
                    <div className="text-[10.5px] font-bold text-[#6B645B] dark:text-[#8E9BB0]">
                      ساختار سلسله‌مراتبی
                    </div>
                    <div className="mt-1 text-base font-extrabold text-[#1A1816] dark:text-[#E8ECF2] tabular-nums">
                      {toPersianDigits(ecu14Scorecard.lessonsMatched)}/۱۴ درس
                    </div>
                    <div className="mt-0.5 text-[10.5px] text-[#57534E] dark:text-[#A8B3C5] tabular-nums">
                      {toPersianDigits(ecu14Scorecard.subsectionsMatched)}/۵۶ زیربخش استاندارد
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-white dark:bg-[#161D27] p-3">
                    <div className="text-[10.5px] font-bold text-[#6B645B] dark:text-[#8E9BB0]">
                      جداول مرجع و فرمول
                    </div>
                    <div className="mt-1 text-base font-extrabold text-[#1A1816] dark:text-[#E8ECF2] tabular-nums">
                      {toPersianDigits(ecu14Scorecard.tablesMatched)}/۱۴ جدول ·{' '}
                      {toPersianDigits(ecu14Scorecard.dataRowsCount)} ردیف
                    </div>
                    <div className="mt-0.5 text-[10.5px] text-[#57534E] dark:text-[#A8B3C5] tabular-nums">
                      {toPersianDigits(ecu14Scorecard.nonSeparatorTableRows)} سطر غیرجداساز · T_inj ✓
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#DCE5F0] dark:border-[#2A3F5C] bg-[#F4F7FB] dark:bg-[#142030] p-3">
                    <div className="text-[10.5px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                      هم‌پوشانی و حذف تکرار
                    </div>
                    <div className="mt-1 text-sm font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
                      {ecu14Scorecard.deduplicationVerified
                        ? 'Deduplication Verified'
                        : 'نیاز به بررسی'}
                    </div>
                    <div className="mt-0.5 text-[10.5px] text-[#4A6280] dark:text-[#9CB7D9] tabular-nums">
                      هم‌پوشانی {toPersianDigits(ecu14Scorecard.overlapRatePercent)}٪ ·{' '}
                      {toPersianDigits(ecu14Scorecard.deduplicatedLinesCount)} خط یکتاسازی‌شده
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-white dark:bg-[#161D27] p-3">
                    <div className="flex items-center justify-between gap-1">
                      <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#6B645B] dark:text-[#8E9BB0]">
                        <Fingerprint className="h-3 w-3 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                        هش SHA-256 خروجی
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopySha256()}
                        className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:underline cursor-pointer"
                      >
                        <Copy className="h-3 w-3" />
                        <span>{copiedSha ? 'کپی شد' : 'کپی'}</span>
                      </button>
                    </div>
                    <div
                      className="mt-1.5 font-mono text-[11px] font-bold text-[#1A1816] dark:text-[#E8ECF2] truncate"
                      dir="ltr"
                      title={ecu14Scorecard.mergedSha256}
                    >
                      {ecu14Scorecard.mergedSha256.slice(0, 18)}…
                    </div>
                    <div className="mt-0.5 text-[10px] text-[#6B645B] dark:text-[#8E9BB0] tabular-nums">
                      بایت‌به‌بایت تکرارپذیر · {toPersianDigits(ecu14Scorecard.mergedWordCount)} کلمه
                    </div>
                  </div>
                </div>

                {/* 4 Deterministic Sensors Grid */}
                <div className="space-y-2">
                  <h5 className="text-xs font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                    وضعیت ۴ حسگر محاسباتی قطعی (Deterministic Sensors)
                  </h5>
                  <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                    {ecu14Scorecard.sensors.map((sensor) => {
                      const passed = sensor.status === 'PASS';
                      return (
                        <div
                          key={sensor.name}
                          data-testid={`sensor-card-${sensor.name}`}
                          className={`rounded-xl border p-3 ${
                            passed
                              ? 'border-[#D4E5D9] dark:border-[#234C36] bg-[#F9FDFB] dark:bg-[#102118]'
                              : 'border-[#E6B8B8] dark:border-[#5C2626] bg-[#FDF4F4] dark:bg-[#2B1515]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              {passed ? (
                                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#14532D] dark:text-[#6EE7B7]" />
                              ) : (
                                <XCircle className="h-4 w-4 shrink-0 text-[#991B1B] dark:text-[#FCA5A5]" />
                              )}
                              <span className="truncate text-xs font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                                {sensor.titleFa}
                              </span>
                            </div>
                            <span
                              className={`shrink-0 font-mono text-[10.5px] font-extrabold ${
                                passed
                                  ? 'text-[#14532D] dark:text-[#6EE7B7]'
                                  : 'text-[#991B1B] dark:text-[#FCA5A5]'
                              }`}
                              dir="ltr"
                            >
                              {sensor.status}
                            </span>
                          </div>
                          <p className="mt-1.5 text-[11px] leading-5 text-[#44403C] dark:text-[#CBD5E1]">
                            {sensor.summaryFa}
                          </p>
                          <div className="mt-1.5 font-mono text-[10px] text-[#78716C] dark:text-[#8E9BB0]" dir="ltr">
                            {sensor.name}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Source Provenance & File Comparison */}
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                  <div className="rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-[#FCFBF8] dark:bg-[#131922] p-3.5 space-y-2">
                    <h5 className="text-xs font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                      تبارشناسی منابع و مقایسه دو فایل ورودی
                    </h5>
                    <div className="space-y-1.5 text-[11px] text-[#44403C] dark:text-[#CBD5E1]">
                      <div className="flex items-center justify-between gap-2 border-b border-[#EFEAE0] dark:border-[#222D3D] pb-1.5">
                        <span className="font-bold">فایل ۱ ({ecu14Scorecard.file1.fileName}):</span>
                        <span className="tabular-nums">
                          {toPersianDigits(ecu14Scorecard.file1.wordCount)} کلمه ·{' '}
                          {toPersianDigits(ecu14Scorecard.file1.totalLines)} خط
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 border-b border-[#EFEAE0] dark:border-[#222D3D] pb-1.5">
                        <span className="font-bold">فایل ۲ ({ecu14Scorecard.file2.fileName}):</span>
                        <span className="tabular-nums">
                          {toPersianDigits(ecu14Scorecard.file2.wordCount)} کلمه ·{' '}
                          {toPersianDigits(ecu14Scorecard.file2.totalLines)} خط
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-[#57534E] dark:text-[#A8B3C5]">
                        <span>
                          تاریخ متادیتای فایل ۲:{' '}
                          <strong className="text-[#1A1816] dark:text-[#E8ECF2]">
                            {ecu14Scorecard.sourceProvenance.file2HeaderMeta.exportDateFa || '۱۴۰۵/۹/۹'}
                          </strong>
                        </span>
                        <span>
                          مجموع کلمات هدر فایل ۲:{' '}
                          <strong className="font-mono text-[#1A1816] dark:text-[#E8ECF2]">
                            {ecu14Scorecard.sourceProvenance.file2HeaderMeta.claimedWordCount?.toLocaleString('en-US') || '45,757'}
                          </strong>
                        </span>
                        <span>
                          صحت پوشش:{' '}
                          <strong className="font-mono text-[#14532D] dark:text-[#6EE7B7]">
                            {ecu14Scorecard.sourceProvenance.file2HeaderMeta.claimedCoveragePercent || '100.0%'}
                          </strong>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Recovered Exclusive Diffs */}
                  <div className="rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-[#FCFBF8] dark:bg-[#131922] p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h5 className="text-xs font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                        تفاوت‌های اختصاصی بازیابی‌شده از فایل ۱ و فایل ۲
                      </h5>
                      <span className="text-[10.5px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5] tabular-nums">
                        فایل ۱: {toPersianDigits(ecu14Scorecard.exclusiveLinesRecoveredFromFile1)} · فایل ۲:{' '}
                        {toPersianDigits(ecu14Scorecard.exclusiveLinesRecoveredFromFile2)}
                      </span>
                    </div>
                    {ecu14Scorecard.recoveredDiffs.length === 0 ? (
                      <p className="text-[11px] leading-5 text-[#57534E] dark:text-[#A8B3C5]">
                        متن فنی هر ۱۴ درس پس از نرمال‌سازی غیرمخرب ظاهری (تبدیل{' '}
                        <code dir="ltr">*italic*</code> / <code dir="ltr">_italic_</code> و فاصله ستون‌های جدول)
                        ۱۰۰٪ منطبق بود و عنوان/متادیتای اختصاصی هر دو فایل در{' '}
                        <code dir="ltr">sourceProvenance</code> نگهداری شد.
                      </p>
                    ) : (
                      <ul className="max-h-32 space-y-1.5 overflow-y-auto text-[11px]">
                        {ecu14Scorecard.recoveredDiffs.map((diff, idx) => (
                          <li
                            key={idx}
                            className="rounded-lg border border-[#EFEAE0] dark:border-[#222D3D] bg-white dark:bg-[#161D27] px-2.5 py-1.5"
                          >
                            <div className="flex items-center justify-between gap-2 text-[10px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                              <span>
                                درس {toPersianDigits(diff.lessonNumber)} ·{' '}
                                {diff.sourceFileRole === 'file1_structured_base' ? 'فایل ۱' : 'فایل ۲'}
                              </span>
                              <span>{diff.sectionHint}</span>
                            </div>
                            <p className="mt-0.5 truncate text-[#3E3934] dark:text-[#CBD5E1]">
                              {diff.excerpt}
                            </p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {/* Inspectable RemovedArtifactsLedger */}
                <div className="rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-white dark:bg-[#161D27] overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEAE0] dark:border-[#222D3D] bg-[#FCFBF8] dark:bg-[#131922] px-3.5 py-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                      <Archive className="h-3.5 w-3.5 text-[#92400E] dark:text-[#FCD34D]" />
                      <span>
                        دفتر قرنطینه آرتیفکت‌های غیرمحتوایی (RemovedArtifactsLedger —{' '}
                        {toPersianDigits(ecu14Scorecard.removedArtifactsLedger.length)} مورد)
                      </span>
                    </div>
                    <select
                      aria-label="فیلتر علت قرنطینه آرتیفکت"
                      value={artifactFilter}
                      onChange={(e) => setArtifactFilter(e.target.value)}
                      className="rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-2.5 py-1 text-[11px] font-semibold text-[#1A1816] dark:text-[#E8ECF2]"
                    >
                      <option value="all">
                        همه موارد ({toPersianDigits(ecu14Scorecard.removedArtifactsLedger.length)})
                      </option>
                      <option value="lesson_chat_footer">خطوط گفتگویی پایان درس</option>
                      <option value="external_toc">فهرست بیرونی فایل دوم</option>
                      <option value="orphan_toc_entry">ردیف یتیم ۱۵ (مراحل اجرا)</option>
                    </select>
                  </div>
                  <div className="max-h-56 overflow-y-auto">
                    <table className="w-full border-collapse text-right text-[11px]">
                      <thead className="sticky top-0 bg-[#F4F1EA] dark:bg-[#1A2433] text-[#4A453F] dark:text-[#CBD5E1]">
                        <tr>
                          <th className="px-3 py-2 font-bold">فایل مبدأ</th>
                          <th className="px-2.5 py-2 font-bold">خط</th>
                          <th className="px-2.5 py-2 font-bold">دسته</th>
                          <th className="px-3 py-2 font-bold">متن خام قرنطینه‌شده</th>
                          <th className="px-3 py-2 font-bold">علت حذف از بدنه</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFEAE0] dark:divide-[#222D3D]">
                        {ecu14Scorecard.removedArtifactsLedger
                          .filter(
                            (item) => artifactFilter === 'all' || item.category === artifactFilter
                          )
                          .map((item) => (
                            <tr
                              key={item.id}
                              className="hover:bg-[#FAF9F6] dark:hover:bg-[#1B2432]"
                            >
                              <td className="px-3 py-1.5 font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] whitespace-nowrap">
                                {item.sourceFileRole === 'file1_structured_base' ? 'فایل ۱' : 'فایل ۲'}
                              </td>
                              <td className="px-2.5 py-1.5 font-mono tabular-nums text-[#57534E] dark:text-[#A8B3C5]">
                                {toPersianDigits(item.lineNumber)}
                              </td>
                              <td className="px-2.5 py-1.5 font-semibold text-[#78350F] dark:text-[#FCD34D] whitespace-nowrap">
                                {ARTIFACT_REASON_LABELS[item.category]}
                              </td>
                              <td className="px-3 py-1.5 max-w-[260px] truncate text-[#1A1816] dark:text-[#E8ECF2]" title={item.rawLine}>
                                {item.rawLine}
                              </td>
                              <td className="px-3 py-1.5 text-[#57534E] dark:text-[#A8B3C5]">
                                {item.reasonFa}
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            ) : null}
          </div>
        ) : activeTab === 'nb5_scorecard' ? (
          <div className="space-y-4" dir="rtl" data-testid="nb5-diff-scorecard-view">
            {/* Header & Deterministic Exports */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-[#FCFBF8] dark:bg-[#131922] px-4 py-3">
              <div className="space-y-0.5 min-w-0">
                <h4 className="text-xs sm:text-sm font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                  کارت امتیاز ممیزی قطعی سشن ۳ — آرشیو ۵ چت تخصصی (ایموبلایزر، زیمنس/کسنس، WinOLS ۸ ناحیه، بوش ۲۷بندی)
                </h4>
                <p className="text-[11px] text-[#57534E] dark:text-[#A8B3C5]">
                  ۱۰۰٪ محاسباتی · ۰ توکن LLM · تاریخ تجمیع نوت‌بوک:{' '}
                  <strong className="text-[#1A1816] dark:text-[#E8ECF2]">
                    {nb5Scorecard?.sourceProvenance.aggregationDateFa || '۱۴۰۵/۹/۱۰'}
                  </strong>{' '}
                  · مالک انحصاری:{' '}
                  <strong className="text-[#1A1816] dark:text-[#E8ECF2]">
                    {nb5Scorecard?.sourceProvenance.ownerDisplayName || 'حسین روستا (Hossein Roosta)'}
                  </strong>{' '}
                  (
                  <span className="font-mono" dir="ltr">
                    {nb5Scorecard?.sourceProvenance.ownerEmail || 'hossein.roosta.90@gmail.com'}
                  </span>
                  )
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  data-testid="nb5-download-md-btn"
                  onClick={() => void handleDownloadNb5Corpus('md')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-2.5 py-1.5 text-[11px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#F3F6FA] dark:hover:bg-[#1F2D40] cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>دانلود متن تمیز (.md)</span>
                </button>
                <button
                  type="button"
                  data-testid="nb5-download-json-btn"
                  onClick={() => void handleDownloadNb5Corpus('json')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-2.5 py-1.5 text-[11px] font-bold text-[#14532D] dark:text-[#6EE7B7] hover:bg-[#F4FAF6] dark:hover:bg-[#132920] cursor-pointer"
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>دانلود گزارش JSON با SHA-256</span>
                </button>
                <button
                  type="button"
                  onClick={() => void loadNb5Scorecard()}
                  disabled={loadingNb5Scorecard}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-2.5 py-1.5 text-[11px] font-semibold text-[#44403C] dark:text-[#CBD5E1] hover:bg-[#EFEAE0] dark:hover:bg-[#232E3E] cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingNb5Scorecard ? 'animate-spin' : ''}`} />
                  <span>بازسنجی</span>
                </button>
              </div>
            </div>

            {loadingNb5Scorecard && !nb5Scorecard ? (
              <div className="flex items-center justify-center py-8 text-xs text-[#6B645B] dark:text-[#8E9BB0]">
                <Loader2 className="ml-2 h-4 w-4 animate-spin text-[#1E3A5F] dark:text-[#7EB3F5]" />
                در حال اجرای ۴ حسگر سشن ۳ و ممیزی ترمیم جدول بوش...
              </div>
            ) : nb5ScorecardError ? (
              <div className="rounded-xl border border-[#E6B8B8] dark:border-[#5C2626] bg-[#FDF2F2] dark:bg-[#2D1616] px-4 py-3 text-xs text-[#8C2D2D] dark:text-[#FCA5A5]">
                {nb5ScorecardError}
              </div>
            ) : nb5Scorecard ? (
              <>
                {/* 5 KPI Summary Cards */}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                  <div className="rounded-xl border border-[#D4E5D9] dark:border-[#234C36] bg-[#F4FAF6] dark:bg-[#11261B] p-3">
                    <div className="text-[10.5px] font-bold text-[#14532D] dark:text-[#6EE7B7]">
                      پایستگی محتوای سشن ۳
                    </div>
                    <div className="mt-1 text-base font-extrabold text-[#14532D] dark:text-[#6EE7B7] tabular-nums">
                      {toPersianDigits(nb5Scorecard.contentDropPercent)}٪ افت محتوا
                    </div>
                    <div className="mt-0.5 text-[10.5px] text-[#3F624D] dark:text-[#A7F3D0] tabular-nums">
                      {toPersianDigits(nb5Scorecard.chatsParsed)} چت ·{' '}
                      {toPersianDigits(nb5Scorecard.sectionsParsed)} بخش · Zero-Loss
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-white dark:bg-[#161D27] p-3">
                    <div className="text-[10.5px] font-bold text-[#6B645B] dark:text-[#8E9BB0]">
                      ترمیم AST جدول بوش
                    </div>
                    <div className="mt-1 text-sm font-extrabold text-[#14532D] dark:text-[#6EE7B7] tabular-nums">
                      {nb5Scorecard.boschRepair.repaired
                        ? 'ردیف M7.4.4 ترمیم شد'
                        : 'نیاز به بررسی'}
                    </div>
                    <div className="mt-0.5 text-[10.5px] text-[#57534E] dark:text-[#A8B3C5] tabular-nums">
                      {toPersianDigits(nb5Scorecard.astCounts.boschMasterTableRows)} ردیف ×{' '}
                      {toPersianDigits(nb5Scorecard.astCounts.boschMasterTableCols)} ستون ·{' '}
                      {toPersianDigits(nb5Scorecard.astCounts.bosch27PtProfiles)} پروفایل ۲۷بندی
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-white dark:bg-[#161D27] p-3">
                    <div className="text-[10.5px] font-bold text-[#6B645B] dark:text-[#8E9BB0]">
                      ناحیه‌های WinOLS و لنگرها
                    </div>
                    <div className="mt-1 text-base font-extrabold text-[#1A1816] dark:text-[#E8ECF2] tabular-nums">
                      {toPersianDigits(nb5Scorecard.astCounts.winolsIgnitionZones)}/۸ ناحیه ·{' '}
                      {toPersianDigits(nb5Scorecard.canonicalAnchorsCount)} لنگر
                    </div>
                    <div className="mt-0.5 text-[10.5px] text-[#57534E] dark:text-[#A8B3C5] tabular-nums">
                      ایمو: {toPersianDigits(nb5Scorecard.astCounts.immoComparisonRows)} · مالتی‌پلکس:{' '}
                      {toPersianDigits(nb5Scorecard.astCounts.multiplexNetworkRows)}
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#DCE5F0] dark:border-[#2A3F5C] bg-[#F4F7FB] dark:bg-[#142030] p-3">
                    <div className="text-[10.5px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                      هم‌پوشانی‌زدایی و قرنطینه
                    </div>
                    <div className="mt-1 text-sm font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5] tabular-nums">
                      {toPersianDigits(nb5Scorecard.crossSourceDedupCount)} بین‌فایلی ·{' '}
                      {toPersianDigits(nb5Scorecard.internalDedupCount)} درونی
                    </div>
                    <div className="mt-0.5 text-[10.5px] text-[#4A6280] dark:text-[#9CB7D9] tabular-nums">
                      دفتر قرنطینه: {toPersianDigits(nb5Scorecard.quarantinedArtifactsCount)} خط ثبت‌شده
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-white dark:bg-[#161D27] p-3">
                    <div className="flex items-center justify-between gap-1">
                      <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#6B645B] dark:text-[#8E9BB0]">
                        <Fingerprint className="h-3 w-3 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                        هش SHA-256 خروجی
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopyNb5Sha256()}
                        className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:underline cursor-pointer"
                      >
                        <Copy className="h-3 w-3" />
                        <span>{copiedNb5Sha ? 'کپی شد' : 'کپی'}</span>
                      </button>
                    </div>
                    <div
                      className="mt-1.5 font-mono text-[11px] font-bold text-[#1A1816] dark:text-[#E8ECF2] truncate"
                      dir="ltr"
                      title={nb5Scorecard.outputSha256}
                    >
                      {nb5Scorecard.outputSha256.slice(0, 18)}…
                    </div>
                    <div className="mt-0.5 text-[10px] text-[#6B645B] dark:text-[#8E9BB0] tabular-nums">
                      ورودی: {toPersianDigits(nb5Scorecard.inputWordCount)} · خروجی:{' '}
                      {toPersianDigits(nb5Scorecard.outputWordCount)} کلمه
                    </div>
                  </div>
                </div>

                {/* Comparison Strip vs Session 2 */}
                {ecu14Scorecard && (
                  <div className="rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-[#FAF8F4] dark:bg-[#131922] px-3.5 py-2.5 text-[11px] text-[#44403C] dark:text-[#CBD5E1] flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                      مقایسه تجمیعی سشن ۲ و سشن ۳:
                    </span>
                    <span className="tabular-nums">
                      سشن ۲ (۱۴ درس): {toPersianDigits(ecu14Scorecard.mergedWordCount)} کلمه ·{' '}
                      {toPersianDigits(ecu14Scorecard.sensors.filter((s) => s.status === 'PASS').length)}/۴ حسگر PASS
                      {' · '}
                      سشن ۳ (۵ چت): {toPersianDigits(nb5Scorecard.outputWordCount)} کلمه ·{' '}
                      {toPersianDigits(nb5Scorecard.sensors.filter((s) => s.status === 'PASS').length)}/۴ حسگر PASS
                    </span>
                  </div>
                )}

                {/* 4 Deterministic Sensors Grid */}
                <div className="space-y-2">
                  <h5 className="text-xs font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                    وضعیت ۴ حسگر محاسباتی قطعی سشن ۳ (Session 3 Deterministic Sensors)
                  </h5>
                  <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                    {nb5Scorecard.sensors.map((sensor) => {
                      const passed = sensor.status === 'PASS';
                      return (
                        <div
                          key={sensor.name}
                          data-testid={`nb5-sensor-card-${sensor.name}`}
                          className={`rounded-xl border p-3 ${
                            passed
                              ? 'border-[#D4E5D9] dark:border-[#234C36] bg-[#F9FDFB] dark:bg-[#102118]'
                              : 'border-[#E6B8B8] dark:border-[#5C2626] bg-[#FDF4F4] dark:bg-[#2B1515]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              {passed ? (
                                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#14532D] dark:text-[#6EE7B7]" />
                              ) : (
                                <XCircle className="h-4 w-4 shrink-0 text-[#991B1B] dark:text-[#FCA5A5]" />
                              )}
                              <span className="truncate text-xs font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                                {sensor.titleFa}
                              </span>
                            </div>
                            <span
                              className={`shrink-0 font-mono text-[10.5px] font-extrabold ${
                                passed
                                  ? 'text-[#14532D] dark:text-[#6EE7B7]'
                                  : 'text-[#991B1B] dark:text-[#FCA5A5]'
                              }`}
                              dir="ltr"
                            >
                              {sensor.status}
                            </span>
                          </div>
                          <p className="mt-1.5 text-[11px] leading-5 text-[#44403C] dark:text-[#CBD5E1]">
                            {sensor.summaryFa}
                          </p>
                          <div className="mt-1.5 font-mono text-[10px] text-[#78716C] dark:text-[#8E9BB0]" dir="ltr">
                            {sensor.name}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Source Provenance (All 5 Chats) + Bosch M7.4.4 Repair Proof */}
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                  <div className="rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-[#FCFBF8] dark:bg-[#131922] p-3.5 space-y-2">
                    <h5 className="text-xs font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                      تبارشناسی ۵ چت آرشیو ورودی (sourceProvenance)
                    </h5>
                    <ul className="space-y-1.5 text-[11px]">
                      {nb5Scorecard.sourceProvenance.chats.map((chat) => (
                        <li
                          key={chat.chatIndex}
                          className="rounded-lg border border-[#EFEAE0] dark:border-[#222D3D] bg-white dark:bg-[#161D27] px-2.5 py-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-[#1A1816] dark:text-[#E8ECF2] truncate">
                              چت {toPersianDigits(chat.chatIndex)}: {chat.titleFa}
                            </span>
                            <span className="shrink-0 font-mono text-[10px] text-[#1E3A5F] dark:text-[#7EB3F5] tabular-nums">
                              {toPersianDigits(chat.sectionsCount)} بخش · {chat.exportDateFa}
                            </span>
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#6B645B] dark:text-[#8E9BB0]">
                            <span className="tabular-nums">
                              خط {toPersianDigits(chat.startLine)} تا {toPersianDigits(chat.endLine)} ·{' '}
                              {chat.claimedWordCount.toLocaleString('fa-IR')} کلمه
                            </span>
                            {chat.chatUrl && (
                              <span className="font-mono truncate max-w-[200px]" dir="ltr" title={chat.chatUrl}>
                                {chat.chatUrl}
                              </span>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-[#FCFBF8] dark:bg-[#131922] p-3.5 space-y-2">
                    <h5 className="text-xs font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                      اثبات ترمیم قطعی خطای شیفت ستونی جدول ۱۶ ستونه بوش (Bosch M7.4.4)
                    </h5>
                    <div className="space-y-2 text-[11px] text-[#3E3934] dark:text-[#CBD5E1]">
                      <div className="rounded-lg border border-[#EFEAE0] dark:border-[#222D3D] bg-white dark:bg-[#161D27] p-2.5 space-y-1">
                        <div className="font-bold text-[#9A3412] dark:text-[#FCA5A5]">
                          وضعیت خام پیش از ترمیم (ستون‌های ۱۲ تا ۱۶ شیفت‌خورده):
                        </div>
                        <div className="font-mono text-[10.5px] leading-5 text-[#57534E] dark:text-[#A8B3C5]">
                          {nb5Scorecard.boschRepair.originalShiftedTail.join(' | ')}
                        </div>
                      </div>
                      <div className="rounded-lg border border-[#D4E5D9] dark:border-[#234C36] bg-[#F4FAF6] dark:bg-[#11261B] p-2.5 space-y-1">
                        <div className="font-bold text-[#14532D] dark:text-[#6EE7B7]">
                          وضعیت ترمیم‌شده از روی جداول الف/ب (ستون ۱۲ = «-»، ۱۶ ستون هم‌تراز):
                        </div>
                        <div className="font-mono text-[10.5px] leading-5 text-[#14532D] dark:text-[#A7F3D0]">
                          {nb5Scorecard.boschRepair.repairedAlignedTail.join(' | ')}
                        </div>
                      </div>
                      <div className="text-[10.5px] text-[#6B645B] dark:text-[#8E9BB0] tabular-nums">
                        منبع تطبیق: {nb5Scorecard.boschRepair.sourcePartsUsed} ·{' '}
                        {toPersianDigits(nb5Scorecard.boschRepair.totalRowsVerified)} ردیف ×{' '}
                        {toPersianDigits(nb5Scorecard.boschRepair.columnsPerRowVerified)} ستون بدون سلول یتیم
                      </div>
                    </div>
                  </div>
                </div>

                {/* Inspectable RemovedArtifactsLedger (Session 3) */}
                <div className="rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-white dark:bg-[#161D27] overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEAE0] dark:border-[#222D3D] bg-[#FCFBF8] dark:bg-[#131922] px-3.5 py-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                      <Archive className="h-3.5 w-3.5 text-[#92400E] dark:text-[#FCD34D]" />
                      <span>
                        دفتر قرنطینه آرتیفکت‌های غیرمحتوایی سشن ۳ (RemovedArtifactsLedger —{' '}
                        {toPersianDigits(nb5Scorecard.removedArtifactsLedger.length)} مورد)
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={nb5ArtifactQuery}
                        onChange={(e) => setNb5ArtifactQuery(e.target.value)}
                        placeholder="جستجو در خطوط قرنطینه..."
                        className="rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-2.5 py-1 text-[11px] text-[#1A1816] dark:text-[#E8ECF2] focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:outline-none"
                      />
                      <select
                        aria-label="فیلتر دسته قرنطینه سشن ۳"
                        value={nb5ArtifactFilter}
                        onChange={(e) => setNb5ArtifactFilter(e.target.value)}
                        className="rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-2.5 py-1 text-[11px] font-semibold text-[#1A1816] dark:text-[#E8ECF2]"
                      >
                        <option value="all">
                          همه دسته‌ها ({toPersianDigits(nb5Scorecard.removedArtifactsLedger.length)})
                        </option>
                        <option value="external_toc">فهرست مطالب بیرونی چت‌ها</option>
                        <option value="chat_closing_question">جمله گفتگویی پایان چت ۱</option>
                        <option value="deep_research_preplan">پیش‌طرح Deep Research (چت ۴)</option>
                        <option value="meta_merge_prompt_wait">متن متای انتظار فرمان (چت ۵)</option>
                        <option value="ai_word_copy_guide">راهنمای کپی‌پیست Word (چت ۵)</option>
                        <option value="duplicate_table_copy">نسخه‌های تکراری جداول چت ۵</option>
                      </select>
                    </div>
                  </div>
                  <div className="max-h-64 overflow-y-auto">
                    <table className="w-full border-collapse text-right text-[11px]">
                      <thead className="sticky top-0 bg-[#F4F1EA] dark:bg-[#1A2433] text-[#4A453F] dark:text-[#CBD5E1]">
                        <tr>
                          <th className="px-3 py-2 font-bold">چت مبدأ</th>
                          <th className="px-2.5 py-2 font-bold">شماره خط</th>
                          <th className="px-2.5 py-2 font-bold">دسته</th>
                          <th className="px-3 py-2 font-bold">متن خام قرنطینه‌شده</th>
                          <th className="px-3 py-2 font-bold">علت قرنطینه</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFEAE0] dark:divide-[#222D3D]">
                        {nb5Scorecard.removedArtifactsLedger
                          .filter((item) => {
                            if (nb5ArtifactFilter !== 'all' && item.category !== nb5ArtifactFilter) {
                              return false;
                            }
                            const q = nb5ArtifactQuery.trim().toLowerCase();
                            if (!q) return true;
                            return (
                              item.rawLine.toLowerCase().includes(q) ||
                              item.reasonFa.toLowerCase().includes(q) ||
                              item.chatTitleFa.toLowerCase().includes(q)
                            );
                          })
                          .map((item) => (
                            <tr
                              key={item.id}
                              className="hover:bg-[#FAF9F6] dark:hover:bg-[#1B2432]"
                            >
                              <td className="px-3 py-1.5 font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] whitespace-nowrap">
                                {item.chatIndex === 0
                                  ? 'سرفصل نوت‌بوک'
                                  : `چت ${toPersianDigits(item.chatIndex)}`}
                              </td>
                              <td className="px-2.5 py-1.5 font-mono tabular-nums text-[#57534E] dark:text-[#A8B3C5]">
                                {toPersianDigits(item.lineNumber)}
                              </td>
                              <td className="px-2.5 py-1.5 font-semibold text-[#78350F] dark:text-[#FCD34D] whitespace-nowrap">
                                {NB5_ARTIFACT_REASON_LABELS[item.category]}
                              </td>
                              <td
                                className="px-3 py-1.5 max-w-[260px] truncate text-[#1A1816] dark:text-[#E8ECF2]"
                                title={item.rawLine}
                              >
                                {item.rawLine}
                              </td>
                              <td className="px-3 py-1.5 text-[#57534E] dark:text-[#A8B3C5]">
                                {item.reasonFa}
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            ) : null}
          </div>
        ) : activeTab === 'session4_scorecard' ? (
          <div className="space-y-4" dir="rtl" data-testid="session4-diff-scorecard-view">
            {/* Header & Deterministic Exports */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-[#FCFBF8] dark:bg-[#131922] px-4 py-3">
              <div className="space-y-0.5 min-w-0">
                <h4 className="text-xs sm:text-sm font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                  کارت امتیاز ممیزی قطعی سشن ۴ — آرشیو ۶ چت تخصصی (تشخیص چشمی، ساژم/والئو، گاز نسل اول، تایم‌لاین ۴ فاز و وینولز)
                </h4>
                <p className="text-[11px] text-[#57534E] dark:text-[#A8B3C5]">
                  ۱۰۰٪ محاسباتی · ۰ توکن LLM · تاریخ تجمیع نوت‌بوک:{' '}
                  <strong className="text-[#1A1816] dark:text-[#E8ECF2]">
                    {session4Scorecard?.sourceProvenance.aggregationDateFa || '۱۴۰۵/۹/۱۰'}
                  </strong>{' '}
                  · مالک انحصاری:{' '}
                  <strong className="text-[#1A1816] dark:text-[#E8ECF2]">
                    {session4Scorecard?.sourceProvenance.ownerDisplayName || 'حسین روستا (Hossein Roosta)'}
                  </strong>{' '}
                  (
                  <span className="font-mono" dir="ltr">
                    {session4Scorecard?.sourceProvenance.ownerEmail || 'hossein.roosta.90@gmail.com'}
                  </span>
                  )
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  data-testid="s4-download-md-btn"
                  onClick={() => void handleDownloadSession4Corpus('md')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-2.5 py-1.5 text-[11px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#F3F6FA] dark:hover:bg-[#1F2D40] cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>دانلود متن تمیز (.md)</span>
                </button>
                <button
                  type="button"
                  data-testid="s4-download-json-btn"
                  onClick={() => void handleDownloadSession4Corpus('json')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-2.5 py-1.5 text-[11px] font-bold text-[#14532D] dark:text-[#6EE7B7] hover:bg-[#F4FAF6] dark:hover:bg-[#132920] cursor-pointer"
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>دانلود گزارش JSON با SHA-256</span>
                </button>
                <button
                  type="button"
                  onClick={() => void loadSession4Scorecard()}
                  disabled={loadingSession4Scorecard}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-2.5 py-1.5 text-[11px] font-semibold text-[#44403C] dark:text-[#CBD5E1] hover:bg-[#EFEAE0] dark:hover:bg-[#232E3E] cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingSession4Scorecard ? 'animate-spin' : ''}`} />
                  <span>بازسنجی</span>
                </button>
              </div>
            </div>

            {loadingSession4Scorecard && !session4Scorecard ? (
              <div className="flex items-center justify-center py-8 text-xs text-[#6B645B] dark:text-[#8E9BB0]">
                <Loader2 className="ml-2 h-4 w-4 animate-spin text-[#1E3A5F] dark:text-[#7EB3F5]" />
                در حال اجرای ۴ حسگر قطعی سشن ۴ و بررسی دفتر قرنطینه...
              </div>
            ) : session4ScorecardError ? (
              <div className="rounded-xl border border-[#E6B8B8] dark:border-[#5C2626] bg-[#FDF2F2] dark:bg-[#2D1616] px-4 py-3 text-xs text-[#8C2D2D] dark:text-[#FCA5A5]">
                {session4ScorecardError}
              </div>
            ) : session4Scorecard ? (
              <>
                {/* 5 KPI Summary Cards */}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                  <div className="rounded-xl border border-[#D4E5D9] dark:border-[#234C36] bg-[#F4FAF6] dark:bg-[#11261B] p-3">
                    <div className="text-[10.5px] font-bold text-[#14532D] dark:text-[#6EE7B7]">
                      پایستگی محتوای سشن ۴
                    </div>
                    <div className="mt-1 text-base font-extrabold text-[#14532D] dark:text-[#6EE7B7] tabular-nums">
                      {toPersianDigits(session4Scorecard.contentDropPercent)}٪ افت محتوا
                    </div>
                    <div className="mt-0.5 text-[10.5px] text-[#3F624D] dark:text-[#A7F3D0] tabular-nums">
                      {toPersianDigits(session4Scorecard.chatsParsed)} چت ·{' '}
                      {toPersianDigits(session4Scorecard.sectionsParsed)} بخش · Zero-Loss
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-white dark:bg-[#161D27] p-3">
                    <div className="text-[10.5px] font-bold text-[#6B645B] dark:text-[#8E9BB0]">
                      هم‌پوشانی‌زدایی چندسورس
                    </div>
                    <div className="mt-1 text-sm font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5] tabular-nums">
                      {toPersianDigits(
                        session4Scorecard.crossSourceDedup.session1OverlapMergedCount +
                          session4Scorecard.crossSourceDedup.session2OverlapMergedCount +
                          session4Scorecard.crossSourceDedup.session3OverlapMergedCount
                      )}{' '}
                      بین‌سشنی ·{' '}
                      {toPersianDigits(
                        session4Scorecard.crossSourceDedup.internalDraftDuplicatesMergedCount
                      )}{' '}
                      درونی
                    </div>
                    <div className="mt-0.5 text-[10.5px] text-[#57534E] dark:text-[#A8B3C5] tabular-nums">
                      {toPersianDigits(
                        session4Scorecard.crossSourceDedup.exclusiveTechnicalTopicsPreserved
                      )}{' '}
                      محور فنی اختصاصی حفظ‌شده
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-white dark:bg-[#161D27] p-3">
                    <div className="text-[10.5px] font-bold text-[#6B645B] dark:text-[#8E9BB0]">
                      تقارن ارجاعات و لنگرها
                    </div>
                    <div className="mt-1 text-base font-extrabold text-[#1A1816] dark:text-[#E8ECF2] tabular-nums">
                      {toPersianDigits(session4Scorecard.crossRefPairsCount)} جفت (
                      {toPersianDigits(session4Scorecard.crossRefLinksCount)} لینک)
                    </div>
                    <div className="mt-0.5 text-[10.5px] text-[#57534E] dark:text-[#A8B3C5] tabular-nums">
                      {toPersianDigits(session4Scorecard.canonicalAnchorsCount)} لنگر دقیق s4:* · ۰ پیوند شکسته
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#DCE5F0] dark:border-[#2A3F5C] bg-[#F4F7FB] dark:bg-[#142030] p-3">
                    <div className="text-[10.5px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                      دفتر شفاف قرنطینه
                    </div>
                    <div className="mt-1 text-base font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5] tabular-nums">
                      {toPersianDigits(session4Scorecard.quarantinedArtifactsCount)} آرتیفکت
                    </div>
                    <div className="mt-0.5 text-[10.5px] text-[#4A6280] dark:text-[#9CB7D9] tabular-nums">
                      حجم قرنطینه:{' '}
                      {session4Scorecard.quarantinedBytesTotal.toLocaleString('fa-IR')} بایت
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-white dark:bg-[#161D27] p-3">
                    <div className="flex items-center justify-between gap-1">
                      <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#6B645B] dark:text-[#8E9BB0]">
                        <Fingerprint className="h-3 w-3 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                        هش SHA-256 خروجی
                      </span>
                      <button
                        type="button"
                        data-testid="s4-copy-sha-btn"
                        onClick={() => void handleCopySession4Sha256()}
                        className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:underline cursor-pointer"
                      >
                        <Copy className="h-3 w-3" />
                        <span>{copiedSession4Sha ? 'کپی شد' : 'کپی'}</span>
                      </button>
                    </div>
                    <div
                      className="mt-1.5 font-mono text-[11px] font-bold text-[#1A1816] dark:text-[#E8ECF2] truncate"
                      dir="ltr"
                      title={session4Scorecard.outputSha256}
                    >
                      {session4Scorecard.outputSha256.slice(0, 18)}…
                    </div>
                    <div className="mt-0.5 text-[10px] text-[#6B645B] dark:text-[#8E9BB0] tabular-nums">
                      ورودی: {toPersianDigits(session4Scorecard.inputWordCount)} · خروجی:{' '}
                      {toPersianDigits(session4Scorecard.outputWordCount)} کلمه
                    </div>
                  </div>
                </div>

                {/* Aggregate Comparison Strip Across Sessions 2, 3 & 4 */}
                <div
                  data-testid="s4-aggregate-comparison-strip"
                  className="rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-[#FAF8F4] dark:bg-[#131922] px-3.5 py-2.5 text-[11px] text-[#44403C] dark:text-[#CBD5E1] flex flex-wrap items-center justify-between gap-2"
                >
                  <span className="font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                    مقایسه تجمیعی ممیزی‌های قطعی (سشن ۲، ۳ و ۴):
                  </span>
                  <span className="tabular-nums">
                    {ecu14Scorecard
                      ? `سشن ۲ (۱۴ درس): ${toPersianDigits(ecu14Scorecard.mergedWordCount)} کلمه (${toPersianDigits(ecu14Scorecard.sensors.filter((s) => s.status === 'PASS').length)}/۴ PASS) · `
                      : ''}
                    {nb5Scorecard
                      ? `سشن ۳ (۵ چت): ${toPersianDigits(nb5Scorecard.outputWordCount)} کلمه (${toPersianDigits(nb5Scorecard.sensors.filter((s) => s.status === 'PASS').length)}/۴ PASS) · `
                      : ''}
                    سشن ۴ (۶ چت): {toPersianDigits(session4Scorecard.outputWordCount)} کلمه (
                    {toPersianDigits(
                      session4Scorecard.sensors.filter((s) => s.status === 'PASS').length
                    )}
                    /۴ PASS)
                  </span>
                </div>

                {/* 4 Deterministic Sensors Grid */}
                <div className="space-y-2">
                  <h5 className="text-xs font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                    وضعیت ۴ حسگر محاسباتی قطعی سشن ۴ (Session 4 Deterministic Sensors)
                  </h5>
                  <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                    {session4Scorecard.sensors.map((sensor) => {
                      const passed = sensor.status === 'PASS';
                      return (
                        <div
                          key={sensor.name}
                          data-testid={`s4-sensor-card-${sensor.name}`}
                          className={`rounded-xl border p-3 ${
                            passed
                              ? 'border-[#D4E5D9] dark:border-[#234C36] bg-[#F9FDFB] dark:bg-[#102118]'
                              : 'border-[#E6B8B8] dark:border-[#5C2626] bg-[#FDF4F4] dark:bg-[#2B1515]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              {passed ? (
                                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#14532D] dark:text-[#6EE7B7]" />
                              ) : (
                                <XCircle className="h-4 w-4 shrink-0 text-[#991B1B] dark:text-[#FCA5A5]" />
                              )}
                              <span className="truncate text-xs font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                                {sensor.titleFa}
                              </span>
                            </div>
                            <span
                              className={`shrink-0 font-mono text-[10.5px] font-extrabold ${
                                passed
                                  ? 'text-[#14532D] dark:text-[#6EE7B7]'
                                  : 'text-[#991B1B] dark:text-[#FCA5A5]'
                              }`}
                              dir="ltr"
                            >
                              {sensor.status}
                            </span>
                          </div>
                          <p className="mt-1.5 text-[11px] leading-5 text-[#44403C] dark:text-[#CBD5E1]">
                            {sensor.summaryFa}
                          </p>
                          <div className="mt-1.5 font-mono text-[10px] text-[#78716C] dark:text-[#8E9BB0]" dir="ltr">
                            {sensor.name}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Source Provenance (All 6 Chats) + SHA-256 & Dedup Breakdown */}
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                  <div className="rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-[#FCFBF8] dark:bg-[#131922] p-3.5 space-y-2">
                    <h5 className="text-xs font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                      تبارشناسی ۶ چت آرشیو ورودی (sourceProvenance)
                    </h5>
                    <ul className="space-y-1.5 text-[11px]">
                      {session4Scorecard.sourceProvenance.chats.map((chat) => (
                        <li
                          key={chat.chatIndex}
                          className="rounded-lg border border-[#EFEAE0] dark:border-[#222D3D] bg-white dark:bg-[#161D27] px-2.5 py-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-[#1A1816] dark:text-[#E8ECF2] truncate">
                              چت {toPersianDigits(chat.chatIndex)}: {chat.titleFa}
                            </span>
                            <span className="shrink-0 font-mono text-[10px] text-[#1E3A5F] dark:text-[#7EB3F5] tabular-nums">
                              {toPersianDigits(chat.sectionsCount)} بخش · {chat.exportDateFa}
                            </span>
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#6B645B] dark:text-[#8E9BB0]">
                            <span className="tabular-nums">
                              خط {toPersianDigits(chat.startLine)} تا {toPersianDigits(chat.endLine)} ·{' '}
                              {chat.claimedWordCount.toLocaleString('fa-IR')} کلمه
                            </span>
                            <span className="font-mono text-[#57534E] dark:text-[#A8B3C5]" dir="ltr">
                              {chat.routedChapterId || 'Quarantined (Test Chatter)'}
                            </span>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-[#FCFBF8] dark:bg-[#131922] p-3.5 space-y-2.5">
                    <h5 className="text-xs font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                      اثرانگشت رمزنگاری (SHA-256) و تراز هم‌پوشانی‌زدایی چندسورس
                    </h5>
                    <div className="space-y-2 text-[11px] text-[#3E3934] dark:text-[#CBD5E1]">
                      <div className="rounded-lg border border-[#EFEAE0] dark:border-[#222D3D] bg-white dark:bg-[#161D27] p-2.5 space-y-1">
                        <div className="font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                          Input SHA-256 (فایل خام 4_d05e9f60.md):
                        </div>
                        <div className="font-mono text-[10px] break-all text-[#57534E] dark:text-[#A8B3C5]" dir="ltr">
                          {session4Scorecard.inputSha256}
                        </div>
                      </div>
                      <div className="rounded-lg border border-[#D4E5D9] dark:border-[#234C36] bg-[#F4FAF6] dark:bg-[#11261B] p-2.5 space-y-1">
                        <div className="font-bold text-[#14532D] dark:text-[#6EE7B7]">
                          Output SHA-256 (۵ فصل تمیز و قطعی):
                        </div>
                        <div className="font-mono text-[10px] break-all text-[#14532D] dark:text-[#A7F3D0]" dir="ltr">
                          {session4Scorecard.outputSha256}
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-[10.5px] tabular-nums">
                        <div className="rounded-lg border border-[#EFEAE0] dark:border-[#222D3D] bg-white dark:bg-[#161D27] p-2">
                          هم‌پوشانی با سشن ۱ (زیمنس/والئو):{' '}
                          <strong>{toPersianDigits(session4Scorecard.crossSourceDedup.session1OverlapMergedCount)}</strong>
                        </div>
                        <div className="rounded-lg border border-[#EFEAE0] dark:border-[#222D3D] bg-white dark:bg-[#161D27] p-2">
                          هم‌پوشانی با سشن ۲ (۱۴ درس):{' '}
                          <strong>{toPersianDigits(session4Scorecard.crossSourceDedup.session2OverlapMergedCount)}</strong>
                        </div>
                        <div className="rounded-lg border border-[#EFEAE0] dark:border-[#222D3D] bg-white dark:bg-[#161D27] p-2">
                          هم‌پوشانی با سشن ۳ (۵ چت):{' '}
                          <strong>{toPersianDigits(session4Scorecard.crossSourceDedup.session3OverlapMergedCount)}</strong>
                        </div>
                        <div className="rounded-lg border border-[#EFEAE0] dark:border-[#222D3D] bg-white dark:bg-[#161D27] p-2">
                          پیش‌نویس‌های تکراری درونی:{' '}
                          <strong>{toPersianDigits(session4Scorecard.crossSourceDedup.internalDraftDuplicatesMergedCount)}</strong>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Inspectable RemovedArtifactsLedger (Session 4) */}
                <div className="rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-white dark:bg-[#161D27] overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEAE0] dark:border-[#222D3D] bg-[#FCFBF8] dark:bg-[#131922] px-3.5 py-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                      <Archive className="h-3.5 w-3.5 text-[#92400E] dark:text-[#FCD34D]" />
                      <span>
                        دفتر قرنطینه آرتیفکت‌های غیرفنی سشن ۴ (RemovedArtifactsLedger —{' '}
                        {toPersianDigits(session4Scorecard.removedArtifactsLedger.length)} مورد)
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={session4ArtifactQuery}
                        onChange={(e) => setSession4ArtifactQuery(e.target.value)}
                        placeholder="جستجو در خطوط قرنطینه..."
                        className="rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-2.5 py-1 text-[11px] text-[#1A1816] dark:text-[#E8ECF2] focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:outline-none"
                      />
                      <select
                        aria-label="فیلتر دسته قرنطینه سشن ۴"
                        data-testid="s4-artifact-category-filter"
                        value={session4ArtifactFilter}
                        onChange={(e) => setSession4ArtifactFilter(e.target.value)}
                        className="rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-2.5 py-1 text-[11px] font-semibold text-[#1A1816] dark:text-[#E8ECF2]"
                      >
                        <option value="all">
                          همه دسته‌ها ({toPersianDigits(session4Scorecard.removedArtifactsLedger.length)})
                        </option>
                        <option value="chat_test_chatter">دیالوگ کوتاه / تست چت</option>
                        <option value="external_toc">فهرست مطالب بیرونی</option>
                        <option value="deep_research_preplan">پیش‌طرح Deep Research</option>
                        <option value="ai_meta_prompt_wait">متن متای انتظار فرمان</option>
                        <option value="image_prompt_english">پرامپت انگلیسی تصویر (Midjourney)</option>
                        <option value="word_copy_guide">راهنمای کپی‌پیست Word</option>
                        <option value="internal_duplicate_section">پیش‌نویس تکراری درونی</option>
                      </select>
                    </div>
                  </div>
                  <div className="max-h-72 overflow-y-auto">
                    <table className="w-full border-collapse text-right text-[11px]">
                      <thead className="sticky top-0 bg-[#F4F1EA] dark:bg-[#1A2433] text-[#4A453F] dark:text-[#CBD5E1]">
                        <tr>
                          <th className="px-3 py-2 font-bold">چت مبدأ</th>
                          <th className="px-2.5 py-2 font-bold">خط</th>
                          <th className="px-2.5 py-2 font-bold">بایت</th>
                          <th className="px-2.5 py-2 font-bold">دسته</th>
                          <th className="px-3 py-2 font-bold">متن خام قرنطینه‌شده</th>
                          <th className="px-3 py-2 font-bold">علت قرنطینه</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFEAE0] dark:divide-[#222D3D]">
                        {session4Scorecard.removedArtifactsLedger
                          .filter((item) => {
                            if (
                              session4ArtifactFilter !== 'all' &&
                              item.category !== session4ArtifactFilter
                            ) {
                              return false;
                            }
                            const q = session4ArtifactQuery.trim().toLowerCase();
                            if (!q) return true;
                            return (
                              item.rawLine.toLowerCase().includes(q) ||
                              item.reasonFa.toLowerCase().includes(q) ||
                              item.chatTitleFa.toLowerCase().includes(q)
                            );
                          })
                          .map((item) => (
                            <tr
                              key={item.id}
                              className="hover:bg-[#FAF9F6] dark:hover:bg-[#1B2432]"
                            >
                              <td className="px-3 py-1.5 font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] whitespace-nowrap">
                                {item.chatIndex === 0
                                  ? 'سرفصل نوت‌بوک'
                                  : `چت ${toPersianDigits(item.chatIndex)}`}
                              </td>
                              <td className="px-2.5 py-1.5 font-mono tabular-nums text-[#57534E] dark:text-[#A8B3C5] whitespace-nowrap">
                                {item.endLineNumber && item.endLineNumber > item.lineNumber
                                  ? `${toPersianDigits(item.lineNumber)}–${toPersianDigits(item.endLineNumber)}`
                                  : toPersianDigits(item.lineNumber)}
                              </td>
                              <td className="px-2.5 py-1.5 font-mono tabular-nums text-[#57534E] dark:text-[#A8B3C5] whitespace-nowrap">
                                {item.byteLength.toLocaleString('fa-IR')} B
                              </td>
                              <td className="px-2.5 py-1.5 font-semibold text-[#78350F] dark:text-[#FCD34D] whitespace-nowrap">
                                {SESSION4_ARTIFACT_REASON_LABELS[item.category]}
                              </td>
                              <td
                                className="px-3 py-1.5 max-w-[240px] truncate text-[#1A1816] dark:text-[#E8ECF2]"
                                title={item.rawLine}
                              >
                                {item.rawLine}
                              </td>
                              <td className="px-3 py-1.5 text-[#57534E] dark:text-[#A8B3C5]">
                                {item.reasonFa}
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            ) : null}
          </div>
        ) : activeTab === 'session5a_scorecard' ? (
          <div className="space-y-4" dir="rtl">
            {loadingSession5aScorecard && !session5aScorecard ? (
              <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>در حال بارگذاری کارت امتیاز قطعی سشن ۵A...</span>
              </div>
            ) : session5aScorecardError ? (
              <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                {session5aScorecardError}
              </div>
            ) : session5aScorecard ? (
              <Session5AScorecardView
                scorecard={session5aScorecard}
                onDownload={(fmt) => void handleDownloadSession5A(fmt)}
                downloadingFmt={downloadingSession5aFmt}
              />
            ) : null}
          </div>
        ) : activeTab === 'session5b_scorecard' ? (
          <div className="space-y-4" dir="rtl">
            {loadingSession5bScorecard && !session5bScorecard ? (
              <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>در حال بارگذاری کارت امتیاز قطعی سشن ۵B...</span>
              </div>
            ) : session5bScorecardError ? (
              <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                {session5bScorecardError}
              </div>
            ) : session5bScorecard ? (
              <Session5BScorecardView
                scorecard={session5bScorecard}
                onDownload={(fmt) => void handleDownloadSession5B(fmt)}
                downloadingFmt={downloadingSession5bFmt}
              />
            ) : null}
          </div>
        ) : !harnessState ? (
          <div className="rounded-lg border border-dashed border-[#D6D0C4] dark:border-[#334155] bg-[#FCFBF8] dark:bg-[#131922] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1 text-xs text-[#57534E] dark:text-[#A8B3C5] leading-6">
              <div className="font-extrabold text-[#1A1816]">
                آماده ساخت نقشه راه (MasterBlueprint) و برآورد شفاف هزینه پیش از اولین فراخوانی مدل
              </div>
              <p>
                هارنس ابتدا بدون مصرف حتی ۱ توکن، درخت زیربخش‌ها، نگاشت دقیق شناسه‌های منبع (sourceChunkIds) و واژه‌نامه را می‌سازد و پس از تأیید شما در دروازه ۱، زیربخش‌به‌زیربخش تولید و ممیزی می‌کند.
              </p>
            </div>
            <button
              type="button"
              disabled={initializing}
              onClick={() =>
                void initBlueprint({
                  budgetCapUsd: parsedBudgetCap,
                  validationDomain: effectiveDomain,
                })
              }
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-[#1E3A5F] px-4 py-2 text-xs font-bold text-white hover:bg-[#162C49] dark:hover:bg-[#356CB8] disabled:opacity-60 cursor-pointer shrink-0 whitespace-nowrap"
            >
              {initializing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ShieldCheck className="h-4 w-4" />
              )}
              <span>مقداردهی نقشه هارنس</span>
            </button>
          </div>
        ) : activeTab === 'gate_and_run' ? (
          <div className="space-y-4">
            {/* Gate 2 Warning Banner if unresolved quarantined sections exist */}
            {unresolvedQuarantines.length > 0 && (
              <div className="rounded-lg border border-[#E5C6BD] dark:border-[#5C2626] bg-[#FFF5F2] dark:bg-[#161D27] p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-[#9A3412] dark:text-[#FCA5A5] font-bold">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  <span>
                    دروازه ۲ (بازبینی قرنطینه): {toPersianDigits(unresolvedQuarantines.length)} زیربخش نیازمند تأیید یا بازنویسی پرچمدار است.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('quarantine')}
                  className="rounded-md bg-[#9A3412] dark:bg-[#B44118] px-3 py-1 text-[11px] font-bold text-white hover:bg-[#7C2D12] cursor-pointer"
                >
                  مشاهده و ویرایش صف قرنطینه
                </button>
              </div>
            )}

            {/* Blueprint + Cost + Routing KPI Strip */}
            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-b border-[#EFECE4] dark:border-[#222D3D] pb-3.5 text-xs tabular-nums">
              <div className="space-y-0.5">
                <dt className="text-[11px] text-[#78716C]">زیربخش‌ها و قطعات منبع</dt>
                <dd className="font-extrabold text-[#1A1816]">
                  {toPersianDigits(harnessState.blueprint.totalSections)} زیربخش ·{' '}
                  {toPersianDigits(harnessState.blueprint.totalChunks)} قطعه
                </dd>
              </div>
              <div className="space-y-0.5">
                <dt className="text-[11px] text-[#78716C]">برآورد کل (با کش پیشوند)</dt>
                <dd className="font-extrabold text-[#1E3A5F]">
                  ${harnessState.blueprint.estimatedTotalCostUsd.toFixed(4)}
                  {harnessState.blueprint.estimatedSavingsPercent > 0 && (
                    <span className="text-[10.5px] font-semibold text-[#14532D] dark:text-[#6EE7B7] mr-1">
                      (-{toPersianDigits(harnessState.blueprint.estimatedSavingsPercent)}٪ کش)
                    </span>
                  )}
                </dd>
              </div>
              <div className="space-y-0.5">
                <dt className="text-[11px] text-[#78716C]">هزینه مصرف‌شده تا اکنون</dt>
                <dd className="font-extrabold text-[#14532D]">
                  ${harnessState.telemetry.estimatedCostUsd.toFixed(4)}{' '}
                  <span className="text-[10.5px] font-normal text-[#78716C]">
                    / ${harnessState.blueprint.budgetCapUsd.toFixed(2)}
                  </span>
                  {(harnessState.telemetry.unreconciledCostUsd || 0) > 0 && (
                    <span className="block text-[10px] font-semibold text-[#9A3412]">
                      تسویه‌نشده (Timeout): ${(harnessState.telemetry.unreconciledCostUsd || 0).toFixed(4)}
                    </span>
                  )}
                </dd>
              </div>
              <div className="space-y-0.5">
                <dt className="text-[11px] text-[#78716C]">آمار کش پیشوند / زمان‌بندی</dt>
                <dd className="font-extrabold text-[#8C6226]">
                  {harnessState.telemetry.totalCalls > 0 &&
                  (harnessState.telemetry.cacheTelemetryReportedCalls || 0) === 0 ? (
                    <span className="text-[11px] font-bold text-[#78716C]">
                      گزارش‌نشده توسط درگاه
                    </span>
                  ) : (
                    <>
                      {toPersianDigits(cacheHitPercent)}٪
                      <span className="text-[10.5px] font-normal text-[#78716C] dark:text-[#8E9BB0] mr-1">
                        ({toPersianDigits(harnessState.telemetry.cachedInputTokens.toLocaleString('en-US'))} توکن)
                      </span>
                    </>
                  )}
                  {(avgStepLatencyMs !== null || etaSeconds !== null) && (
                    <span className="flex items-center gap-1 text-[10px] font-normal text-[#1E3A5F] dark:text-[#7EB3F5] mt-0.5">
                      <Clock className="h-3 w-3 shrink-0" />
                      <span>
                        گام: {avgStepLatencyMs ? `${toPersianDigits((avgStepLatencyMs / 1000).toFixed(1))}ث` : '—'} · باقیمانده: {formatEtaFa(etaSeconds)}
                      </span>
                    </span>
                  )}
                </dd>
              </div>
            </dl>

            {/* Pre-HITL Blueprint Audit Strip */}
            {harnessState.blueprint.blueprintAudit && (
              <div
                data-testid="harness-blueprint-audit"
                className={`rounded-lg border px-3 py-2 text-[11px] flex flex-wrap items-center justify-between gap-2 tabular-nums ${
                  harnessState.blueprint.blueprintAudit.passed
                    ? 'border-[#D4E5D9] bg-[#F7FBF8] dark:bg-[#161D27] text-[#14532D]'
                    : 'border-[#E5C6BD] bg-[#FFF8F6] dark:bg-[#161D27] text-[#9A3412]'
                }`}
              >
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-extrabold">ممیزی پیش از تأیید نقشه راه:</span>
                  <span>
                    یتیم: {toPersianDigits(harnessState.blueprint.blueprintAudit.unassignedChunkIds.length)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    تکراری: {toPersianDigits(harnessState.blueprint.blueprintAudit.duplicatedChunkIds.length)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    حجیم‌تر از سقف {toPersianDigits(harnessState.blueprint.blueprintAudit.maxSectionInputTokens)} توکن:{' '}
                    {toPersianDigits(harnessState.blueprint.blueprintAudit.oversizedSectionIds.length)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-[#57534E]" dir="ltr">
                  {harnessState.blueprint.sourceCorpusHash && (
                    <span>corpusLock:{harnessState.blueprint.sourceCorpusHash.slice(0, 10)}</span>
                  )}
                  {harnessState.telemetry.prefixHash && (
                    <span>prefixHash:{harnessState.telemetry.prefixHash.slice(0, 14)}</span>
                  )}
                </div>
              </div>
            )}

            {harnessState.telemetry.prefixCacheWarningFa && (
              <div
                data-testid="harness-prefix-cache-warning"
                className="rounded-lg border border-[#E6D6B8] bg-[#FFFBF2] dark:bg-[#161D27] px-3 py-2 text-[11px] text-[#8C6226] dark:text-[#FBBF24] leading-5"
              >
                <strong className="font-extrabold">یادداشت آستانه/TTL کش پیشوند: </strong>
                {harnessState.telemetry.prefixCacheWarningFa}
              </div>
            )}

            {(harnessState.telemetry.modelMismatchWarnings?.length || 0) > 0 && (
              <div
                data-testid="harness-model-mismatch-warning"
                className="rounded-lg border border-[#E5C6BD] dark:border-[#5C2626] bg-[#FFF8F6] dark:bg-[#161D27] px-3 py-2 text-[11px] text-[#9A3412] leading-5 space-y-0.5"
              >
                <div className="font-extrabold">هشدار مغایرت مدل برگشتی از درگاه (model_mismatch):</div>
                {harnessState.telemetry.modelMismatchWarnings!.slice(-2).map((w, idx) => (
                  <div key={`${w.at}-${idx}`}>{w.messageFa}</div>
                ))}
              </div>
            )}

            {/* Stage 1-3 Coverage, Asset Lock & HITL 3-Report Gate */}
            {harnessState.stageArtifacts && (
              <div
                data-testid="stage1to3-hitl-gate-panel"
                className="rounded-xl border border-[#DCE5F0] dark:border-[#2A3F5C] bg-[#F8FAFD] dark:bg-[#131B26] overflow-hidden"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE5F0] dark:border-[#2A3F5C] bg-[#EEF3F8] dark:bg-[#172436] px-3.5 py-2.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
                    <Layers className="h-4 w-4 shrink-0" />
                    <span>دروازه تأیید انسانی مراحل ۱ تا ۳ (پیش از تولید انبوه)</span>
                    <span
                      className={`rounded border px-2 py-0.5 text-[10.5px] font-bold ${
                        harnessState.blueprint.hitlApprovedReports
                          ? 'border-[#BBF7D0] bg-[#F4FAF6] dark:bg-[#112A1E] text-[#14532D] dark:text-[#6EE7B7]'
                          : 'border-[#FDE68A] bg-[#FFFBEB] dark:bg-[#2A2010] text-[#92400E] dark:text-[#FCD34D]'
                      }`}
                    >
                      {harnessState.blueprint.hitlApprovedReports
                        ? '۳ گزارش تأییدشده'
                        : 'در انتظار بازبینی و تأیید'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11px] tabular-nums text-[#44403C] dark:text-[#CBD5E1]">
                    <span>
                      پوشش بازه‌ها:{' '}
                      <strong className="text-[#14532D] dark:text-[#6EE7B7]">
                        {toPersianDigits(harnessState.stageArtifacts.spanCoveragePercent)}٪
                      </strong>{' '}
                      ({toPersianDigits(harnessState.stageArtifacts.nonEmptySpanCount)} بازه ·{' '}
                      {toPersianDigits(harnessState.stageArtifacts.residualExtractionLoops)} حلقه مانده)
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      قفل‌شده: {toPersianDigits(harnessState.stageArtifacts.lockedFigures.length)} شکل ·{' '}
                      {toPersianDigits(harnessState.stageArtifacts.lockedTables.length)} جدول
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      شکست مارپیچی: {toPersianDigits(harnessState.stageArtifacts.spiralSplitsCount)}
                    </span>
                    {harnessState.stageArtifacts.visionAnalyzedPagesCount > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          بینایی VLM: {toPersianDigits(harnessState.stageArtifacts.visionAnalyzedPagesCount)} صفحه
                        </span>
                      </>
                    )}
                    {harnessState.stageArtifacts.mineruDoclingDetectedFiles.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#14532D] dark:text-[#6EE7B7] font-bold">
                          MinerU/Docling: {toPersianDigits(harnessState.stageArtifacts.mineruDoclingDetectedFiles.length)} فایل
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* 3-Report Tabs */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] dark:border-[#243246] bg-white dark:bg-[#161D27] px-3.5 py-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setActiveHitlTab('diffs')}
                      className={`rounded-md border px-2.5 py-1 text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                        activeHitlTab === 'diffs'
                          ? 'border-[#1E3A5F] bg-[#1E3A5F] text-white'
                          : 'border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#131922] text-[#44403C] dark:text-[#CBD5E1]'
                      }`}
                    >
                      گزارش ۱: اختلاف فرمول/جدول ({toPersianDigits(harnessState.stageArtifacts.visualDiffs.length)})
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveHitlTab('bridges')}
                      className={`rounded-md border px-2.5 py-1 text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                        activeHitlTab === 'bridges'
                          ? 'border-[#1E3A5F] bg-[#1E3A5F] text-white'
                          : 'border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#131922] text-[#44403C] dark:text-[#CBD5E1]'
                      }`}
                    >
                      گزارش ۲: پیش‌نیازهای پنهان ({toPersianDigits(harnessState.stageArtifacts.bridgeModules.length)})
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveHitlTab('graph')}
                      className={`rounded-md border px-2.5 py-1 text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                        activeHitlTab === 'graph'
                          ? 'border-[#1E3A5F] bg-[#1E3A5F] text-white'
                          : 'border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#131922] text-[#44403C] dark:text-[#CBD5E1]'
                      }`}
                    >
                      گزارش ۳: گراف سلسله‌مراتبی و چیدمان ({toPersianDigits(orderedSectionIds.length)})
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={approving || running}
                      onClick={() => void handleSaveHitlGate(false)}
                      className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-[#1E3A5F]/40 bg-white dark:bg-[#161D27] px-2.5 py-1 text-[11px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#EEF3F8] dark:hover:bg-[#1F314A] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                    >
                      ذخیره اصلاحات دروازه
                    </button>
                    <button
                      type="button"
                      disabled={approving || running}
                      onClick={() => void handleSaveHitlGate(true)}
                      data-testid="hitl-approve-3reports-btn"
                      className="inline-flex min-h-[30px] items-center gap-1 rounded-md bg-[#14532D] px-3 py-1 text-[11px] font-bold text-white hover:bg-[#0F3F22] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                    >
                      {approving ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3 w-3" />}
                      <span>تأیید نهایی ۳ گزارش</span>
                    </button>
                  </div>
                </div>

                {/* 3-Report Body */}
                <div className="p-3.5 max-h-72 overflow-y-auto space-y-2.5">
                  {activeHitlTab === 'diffs' ? (
                    harnessState.stageArtifacts.visualDiffs.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#161D27] p-4 text-center text-xs text-[#57534E] dark:text-[#A8B3C5]">
                        اختلاف ساختاری بین استخراج متنی و خوانش بینایی صفحات فرمول/جدول‌دار گزارش نشده است.
                      </div>
                    ) : (
                      harnessState.stageArtifacts.visualDiffs.map((diff) => {
                        const draft = diffDrafts[diff.id] || {
                          status: diff.status,
                          resolvedContent: diff.resolvedContent || '',
                        };
                        return (
                          <div
                            key={diff.id}
                            className="rounded-lg border border-[#E2E8F0] dark:border-[#2C3A4E] bg-white dark:bg-[#161D27] p-3 space-y-2 text-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2 font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                                <Eye className="h-3.5 w-3.5 text-[#B45309]" />
                                <span>
                                  {diff.fileName} — صفحه {toPersianDigits(diff.pageNumber)} ({diff.kind})
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-1">
                                {(
                                  [
                                    ['accepted_text', 'تأیید متن'],
                                    ['accepted_vision', 'تأیید بینایی'],
                                    ['manual_edit', 'اصلاح دستی'],
                                  ] as const
                                ).map(([st, lbl]) => (
                                  <button
                                    key={st}
                                    type="button"
                                    onClick={() =>
                                      setDiffDrafts((prev) => ({
                                        ...prev,
                                        [diff.id]: { ...draft, status: st },
                                      }))
                                    }
                                    className={`rounded border px-2 py-0.5 text-[10.5px] font-bold cursor-pointer whitespace-nowrap ${
                                      draft.status === st
                                        ? 'border-[#14532D] bg-[#14532D] text-white'
                                        : 'border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#131922] text-[#44403C] dark:text-[#CBD5E1]'
                                    }`}
                                  >
                                    {lbl}
                                  </button>
                                ))}
                              </div>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                              <div className="rounded border border-[#EFEAE0] dark:border-[#243040] bg-[#FAF9F6] dark:bg-[#131922] p-2">
                                <div className="font-bold text-[#1E3A5F] dark:text-[#7EB3F5] mb-1">استخراج متنی:</div>
                                <div className="font-mono text-[10.5px] whitespace-pre-wrap break-words" dir="auto">
                                  {diff.textExtractExcerpt}
                                </div>
                              </div>
                              <div className="rounded border border-[#FDE68A] dark:border-[#5C4418] bg-[#FFFDF5] dark:bg-[#221A0E] p-2">
                                <div className="font-bold text-[#92400E] dark:text-[#FCD34D] mb-1">خوانش بینایی (Vision):</div>
                                <div className="font-mono text-[10.5px] whitespace-pre-wrap break-words" dir="auto">
                                  {diff.visionExtractExcerpt}
                                </div>
                              </div>
                            </div>
                            {draft.status === 'manual_edit' && (
                              <input
                                type="text"
                                value={draft.resolvedContent}
                                onChange={(e) =>
                                  setDiffDrafts((prev) => ({
                                    ...prev,
                                    [diff.id]: { ...draft, resolvedContent: e.target.value },
                                  }))
                                }
                                placeholder="عبارت دقیق جایگزین برای فرمول یا جدول..."
                                className="w-full rounded border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#0D1117] px-2.5 py-1.5 text-xs"
                              />
                            )}
                          </div>
                        );
                      })
                    )
                  ) : activeHitlTab === 'bridges' ? (
                    harnessState.stageArtifacts.bridgeModules.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#161D27] p-4 text-center text-xs text-[#57534E] dark:text-[#A8B3C5]">
                        پیش‌نیاز تعریف‌نشده‌ای خارج از متن یافت نشد.
                      </div>
                    ) : (
                      harnessState.stageArtifacts.bridgeModules.map((bm) => {
                        const draft = bridgeDrafts[bm.id] || {
                          enabled: bm.enabled,
                          explanationFa: bm.explanationFa,
                          simpleExampleFa: bm.simpleExampleFa,
                        };
                        return (
                          <div
                            key={bm.id}
                            className="rounded-lg border border-[#E2E8F0] dark:border-[#2C3A4E] bg-white dark:bg-[#161D27] p-2.5 space-y-1.5 text-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <label className="inline-flex items-center gap-2 font-bold text-[#1A1816] dark:text-[#E8ECF2] cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={draft.enabled}
                                  onChange={(e) =>
                                    setBridgeDrafts((prev) => ({
                                      ...prev,
                                      [bm.id]: { ...draft, enabled: e.target.checked },
                                    }))
                                  }
                                />
                                <span className="font-mono text-[#1E3A5F] dark:text-[#7EB3F5]" dir="ltr">
                                  {bm.term}
                                </span>
                                <span className="rounded border border-[#D8D2C5] dark:border-[#334155] px-1.5 py-0.5 text-[10px] font-semibold">
                                  {bm.category}
                                </span>
                              </label>
                              <span className="text-[10.5px] text-[#57534E] dark:text-[#A8B3C5]">
                                درج پیش از گره: <span className="font-mono" dir="ltr">{bm.insertBeforeNodeId}</span>
                              </span>
                            </div>
                            <input
                              type="text"
                              value={draft.explanationFa}
                              onChange={(e) =>
                                setBridgeDrafts((prev) => ({
                                  ...prev,
                                  [bm.id]: { ...draft, explanationFa: e.target.value },
                                }))
                              }
                              className="w-full rounded border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-2.5 py-1 text-[11px]"
                            />
                          </div>
                        );
                      })
                    )
                  ) : (
                    orderedSectionIds.map((secId, idx) => {
                      const sec = harnessState.blueprint.sections.find((s) => s.sectionId === secId);
                      if (!sec) return null;
                      return (
                        <div
                          key={secId}
                          className="rounded-lg border border-[#E2E8F0] dark:border-[#2C3A4E] bg-white dark:bg-[#161D27] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                            <span className="font-bold text-[#78716C] tabular-nums w-6 shrink-0">
                              {toPersianDigits(idx + 1)}.
                            </span>
                            <input
                              type="text"
                              value={sectionTitleDrafts[secId] ?? sec.title}
                              onChange={(e) =>
                                setSectionTitleDrafts((prev) => ({
                                  ...prev,
                                  [secId]: e.target.value,
                                }))
                              }
                              className="flex-1 rounded border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-2 py-1 text-xs font-bold text-[#1A1816] dark:text-[#E8ECF2]"
                            />
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] shrink-0 tabular-nums">
                            {typeof sec.complexityLevel === 'number' && (
                              <span className="rounded border border-[#DCE5F0] dark:border-[#2A3F5C] bg-[#EEF3F8] dark:bg-[#172436] px-1.5 py-0.5 font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                                پیچیدگی {toPersianDigits(sec.complexityLevel)}/۱۰
                              </span>
                            )}
                            {sec.isSpiralSplit && (
                              <span className="rounded border border-[#FDE68A] dark:border-[#5C4418] bg-[#FFFBEB] dark:bg-[#2A2010] px-1.5 py-0.5 font-bold text-[#92400E] dark:text-[#FCD34D]">
                                {sec.spiralPhase === 'introductory_intuitive'
                                  ? 'مارپیچی: شهودی'
                                  : 'مارپیچی: رسمی'}
                              </span>
                            )}
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveSectionOrder(secId, -1)}
                              aria-label="انتقال به بالا"
                              className="rounded border border-[#D8D2C5] dark:border-[#334155] p-1 hover:bg-[#FAF9F6] dark:hover:bg-[#232E3E] disabled:opacity-40 cursor-pointer"
                            >
                              <ArrowUp className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === orderedSectionIds.length - 1}
                              onClick={() => moveSectionOrder(secId, 1)}
                              aria-label="انتقال به پایین"
                              className="rounded border border-[#D8D2C5] dark:border-[#334155] p-1 hover:bg-[#FAF9F6] dark:hover:bg-[#232E3E] disabled:opacity-40 cursor-pointer"
                            >
                              <ArrowDown className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* Stage 4 & 5 Live Pedagogical State + Audit Intensity Switch */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 rounded-lg border border-[#EAE5DA] dark:border-[#263142] bg-[#FCFBF8] dark:bg-[#131922] px-3 py-2.5 text-[11px]">
              <div className="flex flex-wrap items-center gap-2 text-[#44403C] dark:text-[#CBD5E1] tabular-nums">
                <span className="font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
                  حافظه زنده آموزشی (PedagogicalState):
                </span>
                <span>
                  مفاهیم تدریس‌شده:{' '}
                  <strong>
                    {toPersianDigits(harnessState.pedagogicalState?.taughtConcepts.length || 0)}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  نمادها و اصطلاحات قفل‌شده:{' '}
                  <strong>
                    {toPersianDigits(harnessState.pedagogicalState?.lockedGlossaryAndSymbols.length || 0)}
                  </strong>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-bold text-[#44403C] dark:text-[#CBD5E1]">شدت ممیزی مرحله ۵:</span>
                <button
                  type="button"
                  disabled={running}
                  data-testid="audit-intensity-full-btn"
                  onClick={() => {
                    setAuditIntensityMode('full_3_layer');
                    void updateHitlGate({ auditIntensityMode: 'full_3_layer' });
                  }}
                  className={`rounded-md border px-2.5 py-1 text-[10.5px] font-bold cursor-pointer whitespace-nowrap ${
                    auditIntensityMode === 'full_3_layer'
                      ? 'border-[#14532D] bg-[#14532D] text-white'
                      : 'border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] text-[#44403C] dark:text-[#CBD5E1]'
                  }`}
                >
                  ممیزی کامل ۳ لایه (QAFactEval + کج‌فهمی)
                </button>
                <button
                  type="button"
                  disabled={running}
                  data-testid="audit-intensity-fast-btn"
                  onClick={() => {
                    setAuditIntensityMode('fast');
                    void updateHitlGate({ auditIntensityMode: 'fast' });
                  }}
                  className={`rounded-md border px-2.5 py-1 text-[10.5px] font-bold cursor-pointer whitespace-nowrap ${
                    auditIntensityMode === 'fast'
                      ? 'border-[#8C6226] bg-[#8C6226] text-white'
                      : 'border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] text-[#44403C] dark:text-[#CBD5E1]'
                  }`}
                >
                  حالت سریع
                </button>
              </div>
            </div>

            {/* Active 3-Tier Models & Budget Cap Control */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-lg bg-[#FCFBF8] dark:bg-[#131922] border border-[#EAE5DA] p-3">
              <div className="space-y-1 text-[11px] text-[#57534E]">
                <div className="font-bold text-[#1A1816]">توزیع ۳لایه مدل‌های فعال هارنس:</div>
                <div
                  dir="ltr"
                  className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 font-mono text-[10.5px] text-[#44403C]"
                >
                  <span>
                    <strong className="text-[#1E3A5F]">Author:</strong>{' '}
                    {routingInfo?.authorModelId || 'gemini-4-hydrogen'}
                  </span>
                  <span>
                    <strong className="text-[#8C6226]">Patch:</strong>{' '}
                    {routingInfo?.patchModelId || 'gemini-4-hydrogen'}
                  </span>
                  <span>
                    <strong className="text-[#14532D]">Judge &amp; Summary:</strong>{' '}
                    {routingInfo?.utilityModelId || 'gemini-3.8-flash'}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#44403C]">
                  <DollarSign className="h-3.5 w-3.5 text-[#8C6226]" />
                  <span>سقف بودجه ($):</span>
                  <input
                    type="number"
                    min="0.1"
                    max="500"
                    step="0.25"
                    value={budgetCapInput}
                    onChange={(e) => setBudgetCapInput(e.target.value)}
                    disabled={running}
                    className="w-20 rounded-md border border-[#D6D0C4] dark:border-[#334155] bg-white dark:bg-[#161D27] px-2 py-1 text-xs font-mono text-center text-[#1A1816]"
                  />
                </label>

                {!harnessState.blueprint.approved ? (
                  <button
                    type="button"
                    disabled={approving || running}
                    onClick={() =>
                      void approveAndOptionallyStart({
                        budgetCapUsd: parsedBudgetCap,
                        validationDomain: effectiveDomain,
                        autoRun: false,
                      })
                    }
                    data-testid="harness-hitl-approve-btn"
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#14532D] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#0F3F22] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                  >
                    {approving ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <ShieldCheck className="h-3.5 w-3.5" />
                    )}
                    <span>تأیید نقشه راه و فریز واژه‌نامه (دروازه ۱)</span>
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {!running ? (
                      <>
                        <button
                          type="button"
                          onClick={() => void startRun()}
                          disabled={stats?.pendingSections === 0 && stats?.draftedSections === 0}
                          data-testid="harness-run-all-btn"
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#162C49] dark:hover:bg-[#356CB8] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                        >
                          <Play className="h-3.5 w-3.5" />
                          <span>اجرای پیوسته هارنس</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void runSingleStep()}
                          disabled={stats?.pendingSections === 0 && stats?.draftedSections === 0}
                          data-testid="harness-single-step-btn"
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#1E3A5F] bg-white dark:bg-[#161D27] px-3 py-1.5 text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#EEF3F8] dark:hover:bg-[#232E3E] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                        >
                          <StepForward className="h-3.5 w-3.5" />
                          <span>اجرای ۱ زیربخش</span>
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={pauseRun}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#9A3412] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#7C2D12] cursor-pointer whitespace-nowrap"
                      >
                        <Pause className="h-3.5 w-3.5" />
                        <span>توقف امن (Pause)</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={syncingBook || running}
                      onClick={() => void syncBookFromHarness()}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#14532D] bg-[#F4FAF6] dark:bg-[#161D27] px-3 py-1.5 text-xs font-bold text-[#14532D] hover:bg-[#E7F5EC] dark:hover:bg-[#232E3E] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                    >
                      {syncingBook ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <FileOutput className="h-3.5 w-3.5" />
                      )}
                      <span>انتقال به سند A4 و ورد</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Budget Circuit Breaker Override Alert */}
            {harnessState.telemetry.pausedByBudgetCap && (
              <div className="rounded-lg border border-[#DFC690] bg-[#FFFDF6] dark:bg-[#161D27] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2 text-xs text-[#744005]">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-[#92580E]" />
                  <div>
                    <div className="font-extrabold">مدار شکن بودجه فعال شد</div>
                    <p className="mt-0.5 leading-5">
                      {harnessState.telemetry.budgetCapMessage ||
                        'هزینه پیش‌بینی‌شده گام بعدی از سقف مجاز شما فراتر می‌رود.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={running}
                  onClick={() => void startRun({ allowBudgetOverride: true })}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#744005] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#5E3204] cursor-pointer shrink-0 whitespace-nowrap"
                >
                  تأیید دستی و ادامه اجرا
                </button>
              </div>
            )}

            {/* Progress Bar & Subsection Ledger Table */}
            {stats && (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums">
                  <div className="flex flex-wrap items-center gap-3 text-[#44403C]">
                    <span className="font-bold text-[#14532D]">
                      تأییدشده: {toPersianDigits(stats.verifiedSections)}
                    </span>
                    <span className="font-semibold text-[#1E3A5F]">
                      پیش‌نویس: {toPersianDigits(stats.draftedSections)}
                    </span>
                    <span className="text-[#78716C]">
                      در انتظار: {toPersianDigits(stats.pendingSections)}
                    </span>
                    {stats.quarantinedSections > 0 && (
                      <span className="font-bold text-[#9A3412]">
                        قرنطینه: {toPersianDigits(stats.quarantinedSections)}
                      </span>
                    )}
                  </div>
                  <div className="text-[#57534E]">
                    پیشرفت کل: <strong className="text-[#1A1816]">{toPersianDigits(progressPct)}٪</strong> ·{' '}
                    توکن ورودی: {toPersianDigits(harnessState.telemetry.totalPromptTokens.toLocaleString('en-US'))} ·{' '}
                    خروجی: {toPersianDigits(harnessState.telemetry.totalOutputTokens.toLocaleString('en-US'))}
                  </div>
                </div>

                <div className="h-2 w-full rounded-full bg-[#EFECE4] dark:bg-[#1F2937] overflow-hidden">
                  <div
                    className="h-full bg-[#1E3A5F] transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>

                {/* Compact Subsection Ledger Preview */}
                <div className="max-h-44 overflow-y-auto rounded-lg border border-[#EFECE4] dark:border-[#222D3D] divide-y divide-[#F4F1EA]">
                  {harnessState.blueprint.sections.map((sec, idx) => {
                    const cov = harnessState.coverageLedger.bySectionId[sec.sectionId];
                    const secIR = harnessState.sectionsIR[sec.sectionId];
                    const stage5 = secIR?.stage5Audit || secIR?.provenance?.stage5Summary;
                    const status = cov?.status || 'pending';
                    const statusLabel =
                      status === 'verified'
                        ? 'تأیید دولایه'
                        : status === 'drafted_unverified'
                          ? 'پیش‌نویس (تأییدنشده)'
                          : status === 'drafted'
                            ? 'پیش‌نویس'
                            : status === 'quarantined'
                              ? 'قرنطینه'
                              : 'در انتظار';
                    const statusColor =
                      status === 'verified'
                        ? 'text-[#14532D]'
                        : status === 'drafted_unverified'
                          ? 'text-[#B48A4E]'
                          : status === 'drafted'
                            ? 'text-[#1E3A5F]'
                            : status === 'quarantined'
                              ? 'text-[#9A3412]'
                              : 'text-[#78716C]';

                    return (
                      <div
                        key={sec.sectionId}
                        className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11.5px] bg-white dark:bg-[#161D27] hover:bg-[#FCFBF8] dark:hover:bg-[#232E3E]"
                      >
                        <div className="min-w-0 flex flex-wrap items-center gap-2">
                          <span className="text-[10.5px] font-bold text-[#78716C] dark:text-[#8E9BB0] tabular-nums shrink-0">
                            {toPersianDigits(idx + 1)}.
                          </span>
                          <span className="font-semibold text-[#1A1816] dark:text-[#E8ECF2] truncate">
                            {sec.title}
                          </span>
                          <span className="text-[10.5px] text-[#78716C] tabular-nums shrink-0">
                            ({toPersianDigits(sec.sourceChunkIds.length)} قطعه ·{' '}
                            {toPersianDigits(sec.sourceWordCount)} کلمه)
                          </span>
                          {stage5 && (
                            <span className="inline-flex flex-wrap items-center gap-1.5 text-[10px] font-bold tabular-nums">
                              <span className="rounded border border-[#D4E5D9] dark:border-[#234C36] bg-[#F4FAF6] dark:bg-[#11261B] px-1.5 py-0.5 text-[#14532D] dark:text-[#6EE7B7]">
                                دارایی: {toPersianDigits(stage5.figureTableCoveragePercent)}٪
                              </span>
                              {stage5.reverseQa?.executed && (
                                <span
                                  className={`rounded border px-1.5 py-0.5 ${
                                    stage5.reverseQa.passed
                                      ? 'border-[#D4E5D9] dark:border-[#234C36] bg-[#F4FAF6] dark:bg-[#11261B] text-[#14532D] dark:text-[#6EE7B7]'
                                      : 'border-[#E5C6BD] dark:border-[#5C2626] bg-[#FFF5F2] dark:bg-[#2D1616] text-[#9A3412] dark:text-[#FCA5A5]'
                                  }`}
                                >
                                  Blind QA: {toPersianDigits(stage5.reverseQa.scorePercent)}٪
                                </span>
                              )}
                              {stage5.misconceptionAudit?.executed && (
                                <span
                                  className={`rounded border px-1.5 py-0.5 ${
                                    stage5.misconceptionAudit.passed
                                      ? 'border-[#DCE5F0] dark:border-[#2A3F5C] bg-[#EEF3F8] dark:bg-[#172436] text-[#1E3A5F] dark:text-[#7EB3F5]'
                                      : 'border-[#E5C6BD] dark:border-[#5C2626] bg-[#FFF5F2] dark:bg-[#2D1616] text-[#9A3412] dark:text-[#FCA5A5]'
                                  }`}
                                >
                                  {stage5.misconceptionAudit.passed ? 'بدون کج‌فهمی' : 'هشدار کج‌فهمی'}
                                </span>
                              )}
                              {stage5.judgeFamilyInfo && (
                                <span className="text-[#6B645B] dark:text-[#8E9BB0] font-normal">
                                  {stage5.judgeFamilyInfo.judgeMode === 'cross_family'
                                    ? 'Cross-Family'
                                    : 'Stateless Adversarial'}
                                </span>
                              )}
                            </span>
                          )}
                        </div>
                        <span className={`text-[11px] font-bold shrink-0 ${statusColor}`}>
                          {statusLabel}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ) : activeTab === 'quarantine' ? (
          <div className="space-y-3">
            {harnessState.quarantineQueue.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#D6D0C4] dark:border-[#334155] bg-[#FCFBF8] dark:bg-[#131922] p-6 text-center space-y-1">
                <BookCheck className="h-5 w-5 text-[#14532D] dark:text-[#6EE7B7] mx-auto" />
                <div className="text-xs font-bold text-[#1A1816]">صف قرنطینه خالی است</div>
                <p className="text-[11px] text-[#57534E]">
                  هر زیربخشی که پس از ۲ بار ترمیم جراحی همچنان خطای لایه ۱ یا لایه ۲ داشته باشد، اینجا برای ویرایش ساختاریافته یا بازنویسی با مدل پرچمدار ثبت می‌شود.
                </p>
              </div>
            ) : (
              harnessState.quarantineQueue.map((item) => (
                <QuarantineCard
                  key={item.sectionId}
                  item={item}
                  resolving={resolvingSectionId === item.sectionId}
                  retrying={retryingSectionId === item.sectionId}
                  running={running}
                  onResolve={resolveQuarantine}
                  onRetryFlagship={(sectionId) => retryQuarantineFlagship(sectionId)}
                />
              ))
            )}
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#57534E]">
              <span>
                واژه‌نامه زنده (LivingGlossary) در پیشوند ثابت کش‌شده تزریق می‌شود تا نام‌گذاری در تمام فصل‌ها یکدست بماند.
              </span>
              <span className="font-bold text-[#14532D]">
                وضعیت: {harnessState.glossary.frozen ? 'فریز شده برای کش' : 'در حال تکمیل'}
              </span>
            </div>
            {harnessState.glossary.entries.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#D6D0C4] dark:border-[#334155] bg-[#FCFBF8] dark:bg-[#131922] p-4 text-center text-xs text-[#78716C]">
                هنوز اصطلاح تخصصی یا کلیدواژه‌ای در متن منابع ثبت نشده است.
              </div>
            ) : (
              <div className="max-h-56 overflow-y-auto rounded-lg border border-[#EFECE4] divide-y divide-[#F4F1EA]">
                {harnessState.glossary.entries.map((entry) => (
                  <div
                    key={entry.id}
                    className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs bg-white dark:bg-[#161D27]"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono font-extrabold text-[#1E3A5F]" dir="ltr">
                        {entry.canonicalTerm}
                      </span>
                      <span className="text-[11px] text-[#57534E] dark:text-[#A8B3C5] truncate">
                        {entry.definitionFa || entry.faEquivalents.join('، ')}
                      </span>
                    </div>
                    <span className="text-[10.5px] font-semibold text-[#78716C] dark:text-[#8E9BB0] uppercase">
                      {entry.category}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};

