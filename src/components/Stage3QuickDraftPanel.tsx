import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  Copy,
  FileText,
  FolderTree,
  Layers,
  Loader2,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import type { ContentUnitDto, SourceFileDto } from '../lib/bookTypes';
import { toPersianDigits } from '../lib/formatParsers';
import {
  buildQuickDraftStructure,
  type QuickDraftBlockCounts,
  type QuickDraftHeadingNode,
  type QuickDraftStrategy,
} from '../lib/quickDraftBuilder';

interface Stage3QuickDraftPanelProps {
  projectId: string;
  projectTitle: string;
  sourceFiles: SourceFileDto[];
  contentUnits: ContentUnitDto[];
  applying: boolean;
  onApplyToStage3: (strategy: QuickDraftStrategy) => Promise<void>;
  onApplyAndPreviewStage4: (strategy: QuickDraftStrategy) => Promise<void>;
  onClose: () => void;
}

function formatBlockMixFa(counts: QuickDraftBlockCounts): string {
  const items: string[] = [];
  if (counts.paragraphs > 0) items.push(`${toPersianDigits(counts.paragraphs)} پاراگراف`);
  if (counts.tables > 0) items.push(`${toPersianDigits(counts.tables)} جدول`);
  if (counts.callouts > 0) items.push(`${toPersianDigits(counts.callouts)} کادر نکته`);
  if (counts.lists > 0) items.push(`${toPersianDigits(counts.lists)} فهرست`);
  if (counts.equations > 0) items.push(`${toPersianDigits(counts.equations)} فرمول`);
  if (counts.other > 0) items.push(`${toPersianDigits(counts.other)} بلوک فنی`);
  return items.join(' · ') || 'بدون واحد متنی';
}

const HeadingTreeBranch: React.FC<{
  nodes: QuickDraftHeadingNode[];
  level?: number;
}> = ({ nodes, level = 0 }) => {
  if (nodes.length === 0) return null;

  return (
    <ul
      className={
        level === 0
          ? 'space-y-2 pr-3 border-r-2 border-[#D6D0C4] dark:border-[#334155]'
          : 'mt-2 space-y-2 pr-3 border-r border-dashed border-[#D6D0C4] dark:border-[#334155]'
      }
    >
      {nodes.map((node) => (
        <li key={node.id} className="space-y-1">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="h-1.5 w-1.5 rounded-full bg-[#1E3A5F] dark:bg-[#2B5B9E] shrink-0" />
              <span className="text-xs font-bold text-[#1A1816] dark:text-[#E8ECF2]">{node.title}</span>
              <span className="text-[11px] text-[#78716C] dark:text-[#8E9BB0] tabular-nums">
                ({toPersianDigits(node.unitCount)} واحد · {toPersianDigits(node.wordCount.toLocaleString('en-US'))} کلمه)
              </span>
            </div>
            {node.sourceFileNames.length > 0 && (
              <span className="text-[10.5px] text-[#78716C] dark:text-[#8E9BB0] truncate max-w-[220px]">
                {node.sourceFileNames.join('، ')}
              </span>
            )}
          </div>

          {node.firstSnippet && (
            <p className="text-[11px] text-[#57534E] dark:text-[#A8B3C5] leading-5 pr-3 line-clamp-2">
              {node.firstSnippet}
            </p>
          )}

          {node.children.length > 0 && (
            <HeadingTreeBranch nodes={node.children} level={level + 1} />
          )}
        </li>
      ))}
    </ul>
  );
};

export const Stage3QuickDraftPanel: React.FC<Stage3QuickDraftPanelProps> = ({
  projectId,
  projectTitle,
  sourceFiles,
  contentUnits,
  applying,
  onApplyToStage3,
  onApplyAndPreviewStage4,
  onClose,
}) => {
  const [strategy, setStrategy] = useState<QuickDraftStrategy>('heading_tree');
  const [expandedChapterIds, setExpandedChapterIds] = useState<Record<string, boolean>>({});
  const [allExpanded, setAllExpanded] = useState(true);
  const [copiedMarkdown, setCopiedMarkdown] = useState(false);
  const [activeAction, setActiveAction] = useState<'stage3' | 'stage4' | null>(null);

  const quickDraft = useMemo(
    () =>
      buildQuickDraftStructure({
        projectId,
        projectTitle,
        sourceFiles,
        contentUnits,
        strategy,
      }),
    [projectId, projectTitle, sourceFiles, contentUnits, strategy]
  );

  const isChapterExpanded = (chapterId: string): boolean => {
    if (chapterId in expandedChapterIds) {
      return expandedChapterIds[chapterId];
    }
    return allExpanded;
  };

  const toggleChapter = (chapterId: string) => {
    const current = isChapterExpanded(chapterId);
    setExpandedChapterIds((prev) => ({ ...prev, [chapterId]: !current }));
  };

  const handleToggleAll = () => {
    const next = !allExpanded;
    setAllExpanded(next);
    const map: Record<string, boolean> = {};
    for (const ch of quickDraft.chapters) {
      map[ch.id] = next;
    }
    setExpandedChapterIds(map);
  };

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(quickDraft.outlineMarkdown);
      setCopiedMarkdown(true);
      window.setTimeout(() => setCopiedMarkdown(false), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  const handleApplyStage3 = async () => {
    setActiveAction('stage3');
    try {
      await onApplyToStage3(strategy);
    } finally {
      setActiveAction(null);
    }
  };

  const handleApplyStage4 = async () => {
    setActiveAction('stage4');
    try {
      await onApplyAndPreviewStage4(strategy);
    } finally {
      setActiveAction(null);
    }
  };

  return (
    <section
      aria-label="پیش‌نویس سریع ساختار فصل‌ها"
      className="rounded-xl border border-[#BBD3C5] bg-[#F8FBF9] dark:bg-[#161D27] overflow-hidden shadow-xs"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#D9E7DF] bg-[#EFF7F2] dark:bg-[#1C2532] px-4 py-3.5 sm:px-5">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#14532D] dark:text-[#6EE7B7]">
            <Zap className="h-4 w-4 shrink-0" />
            <span>پیش‌نویس سریع ساختار فصل‌ها (آنی · بدون انتظار برای بازبینی کامل)</span>
          </div>
          <p className="text-xs text-[#2F523D] leading-5">
            ساختار اولیه بر اساس فایل‌های استخراج‌شده و درخت عناوین آن‌ها تولید شده است تا پیش از اجرای غنی‌سازی، هارنس یا بازبینی عمیق بتوانید چیدمان فصل‌ها و زیربخش‌ها را بررسی کنید.
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="بستن پنل پیش‌نویس سریع"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#C7DCCF] bg-white dark:bg-[#161D27] text-[#2F523D] hover:bg-[#E7F2EC] dark:hover:bg-[#232E3E] cursor-pointer shrink-0"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Controls & Metrics Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2ECE6] bg-white dark:bg-[#161D27] px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setStrategy('heading_tree')}
            aria-pressed={strategy === 'heading_tree'}
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
              strategy === 'heading_tree'
                ? 'border-[#14532D] dark:border-[#2D7A52] bg-[#14532D] dark:bg-[#1D6B40] text-white'
                : 'border-[#D6D0C4] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] text-[#44403C] dark:text-[#B8C4D6] hover:bg-[#EFECE4] dark:hover:bg-[#232E3E]'
            }`}
          >
            <FolderTree className="h-3.5 w-3.5" />
            <span>بر اساس درخت عناوین فایل‌ها</span>
          </button>

          <button
            type="button"
            onClick={() => setStrategy('by_source_file')}
            aria-pressed={strategy === 'by_source_file'}
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
              strategy === 'by_source_file'
                ? 'border-[#14532D] dark:border-[#2D7A52] bg-[#14532D] dark:bg-[#1D6B40] text-white'
                : 'border-[#D6D0C4] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] text-[#44403C] dark:text-[#B8C4D6] hover:bg-[#EFECE4] dark:hover:bg-[#232E3E]'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>تفکیک بر اساس هر فایل منبع</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleToggleAll}
            className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-[#D6D0C4] dark:border-[#334155] bg-white dark:bg-[#161D27] px-2.5 py-1 text-[11px] font-semibold text-[#44403C] dark:text-[#B8C4D6] hover:bg-[#F5F3EE] dark:hover:bg-[#232E3E] cursor-pointer"
          >
            <Layers className="h-3.5 w-3.5 text-[#1E3A5F] dark:text-[#7EB3F5]" />
            <span>{allExpanded ? 'بستن شاخه‌ها' : 'باز کردن همه شاخه‌ها'}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyMarkdown}
            className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-[#D6D0C4] dark:border-[#334155] bg-white dark:bg-[#161D27] px-2.5 py-1 text-[11px] font-semibold text-[#44403C] dark:text-[#B8C4D6] hover:bg-[#F5F3EE] dark:hover:bg-[#232E3E] cursor-pointer"
          >
            {copiedMarkdown ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#14532D] dark:text-[#6EE7B7]" />
                <span className="text-[#14532D] dark:text-[#6EE7B7]">ساختار کپی شد</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                <span>کپی درخت سرفصل‌ها</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Summary Numbers */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-b border-[#E2ECE6] bg-[#FCFBF8] dark:bg-[#131922] px-4 py-3 sm:px-5 text-xs">
        <div>
          <div className="text-[11px] text-[#78716C] dark:text-[#8E9BB0]">فایل‌های استخراج‌شده</div>
          <div className="font-extrabold text-[#1A1816] dark:text-[#E8ECF2] tabular-nums mt-0.5">
            {toPersianDigits(quickDraft.summary.totalSourceFiles)} فایل
          </div>
        </div>
        <div>
          <div className="text-[11px] text-[#78716C] dark:text-[#8E9BB0]">ساختار پیشنهادی</div>
          <div className="font-extrabold text-[#14532D] dark:text-[#6EE7B7] tabular-nums mt-0.5">
            {toPersianDigits(quickDraft.summary.totalChapters)} فصل ·{' '}
            {toPersianDigits(quickDraft.summary.totalSubsections)} زیربخش
          </div>
        </div>
        <div>
          <div className="text-[11px] text-[#78716C] dark:text-[#8E9BB0]">حجم محتوای حفظ‌شده</div>
          <div className="font-extrabold text-[#1A1816] dark:text-[#E8ECF2] tabular-nums mt-0.5">
            {toPersianDigits(quickDraft.summary.totalWords.toLocaleString('en-US'))} کلمه (
            {toPersianDigits(quickDraft.summary.totalActiveUnits)} واحد)
          </div>
        </div>
        <div>
          <div className="text-[11px] text-[#78716C] dark:text-[#8E9BB0]">پوشش استخراج و زمان مطالعه</div>
          <div className="font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5] tabular-nums mt-0.5">
            پوشش {toPersianDigits(quickDraft.summary.coveragePercent)}٪ · حدود{' '}
            {toPersianDigits(quickDraft.summary.estimatedReadingMinutes)} دقیقه
          </div>
        </div>
      </div>

      {/* Hierarchical Chapter Tree List */}
      <div className="max-h-[420px] overflow-y-auto px-4 py-3.5 sm:px-5 space-y-2.5 bg-[#FAF9F6] dark:bg-[#0D1117]">
        {quickDraft.chapters.map((chapter) => {
          const expanded = isChapterExpanded(chapter.id);
          return (
            <div
              key={chapter.id}
              className="rounded-lg border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] overflow-hidden"
            >
              <button
                type="button"
                onClick={() => toggleChapter(chapter.id)}
                className="w-full text-right px-3.5 py-2.5 flex items-start justify-between gap-3 hover:bg-[#FCFBF8] dark:hover:bg-[#232E3E] transition-colors cursor-pointer"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <span className="mt-0.5 text-[#57534E] dark:text-[#A8B3C5] shrink-0">
                    {expanded ? (
                      <ChevronDown className="h-4 w-4" />
                    ) : (
                      <ChevronLeft className="h-4 w-4" />
                    )}
                  </span>
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#EEF7F1] dark:bg-[#1C2532] text-xs font-extrabold tabular-nums text-[#14532D] dark:text-[#6EE7B7]">
                    {toPersianDigits(chapter.order)}
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-sm font-extrabold text-[#1A1816] dark:text-[#E8ECF2] leading-6">
                      {chapter.title}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#78716C] dark:text-[#8E9BB0]">
                      <span className="tabular-nums">
                        {toPersianDigits(chapter.wordCount.toLocaleString('en-US'))} کلمه (
                        {toPersianDigits(chapter.sharePercent)}٪)
                      </span>
                      <span>·</span>
                      <span>{formatBlockMixFa(chapter.blockCounts)}</span>
                      {chapter.sourceFileNames.length > 0 && (
                        <>
                          <span>·</span>
                          <span className="text-[#44403C] dark:text-[#B8C4D6]">
                            منبع: {chapter.sourceFileNames.join('، ')}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {chapter.subsectionCount > 0 && (
                  <span className="shrink-0 text-[11px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5] tabular-nums pt-0.5">
                    {toPersianDigits(chapter.subsectionCount)} زیربخش
                  </span>
                )}
              </button>

              {expanded && (
                <div className="border-t border-[#EFECE4] dark:border-[#222D3D] bg-[#FCFBF8] dark:bg-[#131922] px-4 py-3 space-y-2.5">
                  {chapter.tree.length > 0 ? (
                    <HeadingTreeBranch nodes={chapter.tree} />
                  ) : (
                    <div className="text-xs text-[#57534E] dark:text-[#A8B3C5] leading-5">
                      <span className="font-semibold text-[#1A1816] dark:text-[#E8ECF2]">متن مستقیم زیر فصل: </span>
                      {chapter.leadExcerpt || 'محتوای این فصل آماده بررسی در پیش‌نمایش است.'}
                    </div>
                  )}

                  {chapter.tree.length > 0 && chapter.directUnitCount > 0 && chapter.leadExcerpt && (
                    <div className="pt-1.5 border-t border-[#EFECE4] dark:border-[#222D3D] text-[11px] text-[#57534E] dark:text-[#A8B3C5] leading-5">
                      <span className="font-semibold text-[#44403C] dark:text-[#B8C4D6]">
                        مقدمه مستقیم فصل ({toPersianDigits(chapter.directUnitCount)} واحد):{' '}
                      </span>
                      {chapter.leadExcerpt}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[#D9E7DF] bg-[#EFF7F2] dark:bg-[#1C2532] px-4 py-3.5 sm:px-5">
        <p className="text-[11.5px] text-[#2F523D] leading-5">
          تمام واحدهای متنی استخراج‌شده بدون افت در این فصل‌بندی حفظ می‌شوند؛ پس از بررسی ساختار، هر زمان خواستید می‌توانید غنی‌سازی یا بازبینی کامل را اجرا کنید.
        </p>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={applying || quickDraft.chapters.length === 0}
            onClick={handleApplyStage3}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#14532D] dark:border-[#2D7A52] bg-white dark:bg-[#161D27] px-3.5 py-2 text-xs font-bold text-[#14532D] dark:text-[#6EE7B7] hover:bg-[#E7F4EC] dark:hover:bg-[#232E3E] disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            {applying && activeAction === 'stage3' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FolderTree className="h-3.5 w-3.5" />
            )}
            <span>اعمال ساختار در ویرایشگر مرحله ۳</span>
          </button>

          <button
            type="button"
            disabled={applying || quickDraft.chapters.length === 0}
            onClick={handleApplyStage4}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#14532D] dark:bg-[#1D6B40] px-4 py-2 text-xs font-bold text-white hover:bg-[#104224] disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            {applying && activeAction === 'stage4' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            <span>مشاهده فوری پیش‌نویس در مرحله ۴ (بدون غنی‌سازی)</span>
          </button>
        </div>
      </div>
    </section>
  );
};
