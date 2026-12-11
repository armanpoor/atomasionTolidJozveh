import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Cog,
  HelpCircle,
  LayoutGrid,
  Lightbulb,
  Maximize2,
  RefreshCw,
  ShieldAlert,
  X,
  ZoomIn,
} from 'lucide-react';

import { MathFormula } from '../MathFormula';
import {
  formatLatexMathToUnicode,
  isValidInlineMathCandidate,
} from '../../lib/mathRenderer';
import {
  isBosch16ColMasterTable,
  splitBosch16ColTableToPartAB,
} from '../../lib/masterEncyclopedia/notebook5ChatsShared';
import { WinolsIgnition8ZonesWidget } from './WinolsIgnition8ZonesWidget';
import { Session4VisualDiagnosisWidget } from './Session4VisualDiagnosisWidget';
import { Session4CngTopologyWidget } from './Session4CngTopologyWidget';
import { Session4CtsJumperWidget } from './Session4CtsJumperWidget';
import { Session4EvolutionTimelineWidget } from './Session4EvolutionTimelineWidget';
import { FigureBlueprintCard } from './FigureBlueprintCard';
import { ResponsiveDataTable } from './ResponsiveDataTable';
import {
  extractHeadingExplicitAnchor,
  resolveCanonicalHeadingAnchorId,
} from './readingPreferences';
import { splitLineWithFigureBlueprint } from '../../lib/masterEncyclopedia/notebook20LessonsPart1Shared';

export { formatLatexMathToUnicode };

function sanitizeExternalHttpUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function renderInlineLeafParts(chunk: string, keyPrefix: string): React.ReactNode {
  const tokenRegex =
    /(\[\[KEY:[^\]]+\]\]|\[\[FIG_\d{3}\]\]|\[\[TBL_\d{3}\]\]|`[^`]+`|\$\$[^$]+\$\$|\\\[[^\]]+\\\]|\\\([^)]+\\\)|\$`[^`]+`\$|\$[^$\n]+\$|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\)|\[\^\d+\]|\b0x[0-9A-Fa-f]{2,}\b)/g;
  const parts = chunk.split(tokenRegex);

  return parts.map((part, idx) => {
    if (!part) return null;
    const key = `${keyPrefix}-${idx}`;

    if (part.startsWith('[[KEY:') && part.endsWith(']]')) {
      const keyLabel = part.slice(6, -2).trim();
      return (
        <kbd
          key={key}
          dir="ltr"
          className="mx-0.5 inline-block rounded border border-[#D8D2C5] dark:border-[#334155] bg-[#F7F4EE] dark:bg-[#1C2532] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5]"
        >
          {keyLabel}
        </kbd>
      );
    }

    if (/^\[\[FIG_\d{3}\]\]$/.test(part)) {
      const figCode = part.slice(2, -2);
      return (
        <span
          key={key}
          dir="ltr"
          title="دارایی تصویری قفل‌شده (Locked Asset)"
          className="mx-0.5 inline-flex items-center rounded border border-[#1E3A5F]/30 dark:border-[#4F8FEA]/40 bg-[#EFF5FC] dark:bg-[#152236] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5]"
        >
          {figCode}
        </span>
      );
    }

    if (/^\[\[TBL_\d{3}\]\]$/.test(part)) {
      const tblCode = part.slice(2, -2);
      return (
        <span
          key={key}
          dir="ltr"
          title="جدول فنی قفل‌شده (Locked Table Asset)"
          className="mx-0.5 inline-flex items-center rounded border border-[#166534]/30 dark:border-[#34D399]/40 bg-[#F0FAF4] dark:bg-[#112A1E] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#166534] dark:text-[#6EE7B7]"
        >
          {tblCode}
        </span>
      );
    }

    if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
      return (
        <code
          key={key}
          dir="ltr"
          className="mx-0.5 inline-block rounded border border-[#E6E0D5] dark:border-[#263142] bg-[#F7F4EE] dark:bg-[#1C2532] px-1.5 py-0.5 font-mono text-[11.5px] font-semibold tabular-nums text-[#1E3A5F] dark:text-[#7EB3F5]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    if (
      (part.startsWith('$$') && part.endsWith('$$') && part.length > 4) ||
      (part.startsWith('\\[') && part.endsWith('\\]') && part.length > 4)
    ) {
      return <MathFormula key={key} expr={part} displayMode />;
    }

    if (part.startsWith('\\(') && part.endsWith('\\)') && part.length > 4) {
      return <MathFormula key={key} expr={part} />;
    }

    if (part.startsWith('$`') && part.endsWith('`$') && part.length > 4) {
      return <MathFormula key={key} expr={part} />;
    }

    if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
      const inner = part.slice(1, -1);
      if (isValidInlineMathCandidate(inner)) {
        return <MathFormula key={key} expr={part} />;
      }
      return <React.Fragment key={key}>{part}</React.Fragment>;
    }

    const mdLinkMatch = part.match(/^\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)$/);
    if (mdLinkMatch) {
      const safeHref = sanitizeExternalHttpUrl(mdLinkMatch[2]);
      if (safeHref) {
        return (
          <a
            key={key}
            href={safeHref}
            target="_blank"
            rel="noopener noreferrer"
            className="mx-0.5 inline font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] underline decoration-[#1E3A5F]/40 dark:decoration-[#7EB3F5]/45 underline-offset-4 hover:text-[#142945] dark:hover:text-[#A3CCFA] transition-colors"
          >
            {mdLinkMatch[1]}
          </a>
        );
      }
      return <React.Fragment key={key}>{mdLinkMatch[1]}</React.Fragment>;
    }

    if (/^\[\^\d+\]$/.test(part)) {
      const fnNum = part.slice(2, -1);
      return (
        <sup
          key={key}
          dir="ltr"
          title={`پانویس مرجع شماره ${fnNum}`}
          className="mx-0.5 font-mono text-[10px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5]"
        >
          [{fnNum}]
        </sup>
      );
    }

    if (/^0x[0-9A-Fa-f]{2,}$/.test(part)) {
      return (
        <code
          key={key}
          dir="ltr"
          className="mx-0.5 inline-block rounded border border-[#E7D8B6] dark:border-[#5C4418] bg-[#FCF7EA] dark:bg-[#2A2010] px-1.5 py-0.5 font-mono text-[11.5px] font-bold tabular-nums text-[#78350F] dark:text-[#FCD34D]"
        >
          {part}
        </code>
      );
    }

    return <React.Fragment key={key}>{part}</React.Fragment>;
  });
}

function renderInlineEmphasisAndLeafParts(chunk: string, keyPrefix: string): React.ReactNode {
  // Handle single-asterisk *italic* safely without breaking **bold** or technical identifiers
  const italicRegex = /((?:^|[\s([«،؛:|])\*[^*\n]+?\*(?=$|[\s)\]».,،؛:|!?])|(?:^|[\s([«،؛:|])_[^_\n]+?_(?=$|[\s)\]».,،؛:|!?]))/g;
  const parts = chunk.split(italicRegex);

  return parts.map((part, idx) => {
    if (!part) return null;
    const m = part.match(/^([\s([«،؛:|]?)[*_]([^*_\n]+?)[*_]$/);
    if (m) {
      const lead = m[1] || '';
      const inner = m[2];
      return (
        <React.Fragment key={`${keyPrefix}-em-${idx}`}>
          {lead}
          <em className="italic text-[#4A453F] dark:text-[#A8B3C5]">
            {renderInlineLeafParts(inner, `${keyPrefix}-emi-${idx}`)}
          </em>
        </React.Fragment>
      );
    }
    return (
      <React.Fragment key={`${keyPrefix}-lf-${idx}`}>
        {renderInlineLeafParts(part, `${keyPrefix}-lfi-${idx}`)}
      </React.Fragment>
    );
  });
}

/**
 * Renders inline formatting: bold (**...**), italic (*...* / _..._), inline code (`...`),
 * inline/display math ($...$, $`...`$, \(...\), $$...$$), hex tokens (0x...),
 * keyboard tags ([[KEY:...]]), and footnotes ([^N]).
 */
export function renderRichInlineSegments(text: string): React.ReactNode {
  const cleaned = text
    .replace(/\\_/g, '_')
    .replace(/\\\$/g, '$')
    .replace(/\[\[(\d+)\]\]\(#footnote-\d+\)/g, '[^$1]');

  const boldTokenRegex = /(\*\*(?:[^*]|\*(?!\*))+\*\*)/g;
  const segments = cleaned.split(boldTokenRegex);

  return segments.map((seg, idx) => {
    if (!seg) return null;
    if (seg.startsWith('**') && seg.endsWith('**') && seg.length > 4) {
      return (
        <strong key={`b-${idx}`} className="font-bold text-[#1C1917] dark:text-[#E8ECF2]">
          {renderInlineEmphasisAndLeafParts(seg.slice(2, -2), `bi-${idx}`)}
        </strong>
      );
    }
    return (
      <React.Fragment key={`t-${idx}`}>
        {renderInlineEmphasisAndLeafParts(seg, `li-${idx}`)}
      </React.Fragment>
    );
  });
}

// ============================================================================
// CALLOUT STYLE DETECTOR (Editorial Hairline Surface — Zero border-l-4 slop!)
// ============================================================================

interface CalloutTheme {
  label: string;
  containerClass: string;
  iconColorClass: string;
  titleColorClass: string;
  Icon: React.ComponentType<{ className?: string }>;
}

function resolveCalloutTheme(text: string): CalloutTheme | null {
  const trimmed = text.replace(/^\*\*|\*\*$/g, '').trim();
  if (trimmed.includes('[پیش‌نیاز و زبان ساده]') || trimmed.includes('[پیش نیاز و زبان ساده]')) {
    return {
      label: 'پیش‌نیاز و زبان ساده (شروع از صفر مطلق)',
      containerClass: 'border-[#BDD4EE] dark:border-[#2C4A6E] bg-[#F0F6FC] dark:bg-[#132235]',
      iconColorClass: 'text-[#1E3A5F] dark:text-[#7EB3F5]',
      titleColorClass: 'text-[#1E3A5F] dark:text-[#7EB3F5]',
      Icon: Lightbulb,
    };
  }
  if (trimmed.startsWith('💡')) {
    return {
      label: 'نکته آموزشی و پیش‌نیاز',
      containerClass: 'border-[#D6E0EC] dark:border-[#2A3F5C] bg-[#F5F8FC] dark:bg-[#152030]',
      iconColorClass: 'text-[#1E3A5F] dark:text-[#7EB3F5]',
      titleColorClass: 'text-[#1E3A5F] dark:text-[#7EB3F5]',
      Icon: Lightbulb,
    };
  }
  if (trimmed.startsWith('⛔') || trimmed.startsWith('🔴')) {
    return {
      label: 'خط قرمز ایمنی و هشدار کارگاهی',
      containerClass: 'border-[#EBCAC4] dark:border-[#5C2626] bg-[#FDF5F3] dark:bg-[#2D1616]',
      iconColorClass: 'text-[#9A3412] dark:text-[#FCA5A5]',
      titleColorClass: 'text-[#7C2D12] dark:text-[#FCA5A5]',
      Icon: ShieldAlert,
    };
  }
  if (trimmed.startsWith('❓')) {
    return {
      label: 'پرسش و پاسخ فنی کارگاهی',
      containerClass: 'border-[#D8D2C5] dark:border-[#334155] bg-[#FAF8F3] dark:bg-[#131922]',
      iconColorClass: 'text-[#78350F] dark:text-[#FCD34D]',
      titleColorClass: 'text-[#1C1917] dark:text-[#E8ECF2]',
      Icon: HelpCircle,
    };
  }
  if (trimmed.startsWith('⚙️')) {
    return {
      label: 'تحلیل مهندسی و فرمول باینری',
      containerClass: 'border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#151D28]',
      iconColorClass: 'text-[#1E3A5F] dark:text-[#7EB3F5]',
      titleColorClass: 'text-[#0F172A] dark:text-[#E8ECF2]',
      Icon: Cog,
    };
  }
  if (trimmed.startsWith('🔄')) {
    return {
      label: 'فرایند و پروتکل اجرایی',
      containerClass: 'border-[#C9DED2] dark:border-[#1E4D36] bg-[#F3F9F5] dark:bg-[#112A1E]',
      iconColorClass: 'text-[#14532D] dark:text-[#6EE7B7]',
      titleColorClass: 'text-[#14532D] dark:text-[#6EE7B7]',
      Icon: RefreshCw,
    };
  }
  if (trimmed.startsWith('📘')) {
    return {
      label: 'جمع‌بندی مرجع',
      containerClass: 'border-[#D8D2C5] dark:border-[#334155] bg-[#F7F4EE] dark:bg-[#1C2532]',
      iconColorClass: 'text-[#1E3A5F] dark:text-[#7EB3F5]',
      titleColorClass: 'text-[#1E3A5F] dark:text-[#7EB3F5]',
      Icon: BookOpen,
    };
  }
  if (trimmed.startsWith('⚠️')) {
    return {
      label: 'هشدار فنی',
      containerClass: 'border-[#E7D8B6] dark:border-[#5C4418] bg-[#FCF7EA] dark:bg-[#2A2010]',
      iconColorClass: 'text-[#9A3412] dark:text-[#FCA5A5]',
      titleColorClass: 'text-[#78350F] dark:text-[#FCD34D]',
      Icon: AlertTriangle,
    };
  }
  return null;
}

const EditorialCalloutCard: React.FC<{ rawContent: string; theme: CalloutTheme }> = ({
  rawContent,
  theme,
}) => {
  const Icon = theme.Icon;
  // Split into readable paragraphs if Pandoc joined sentences with double spaces
  const paragraphs = rawContent
    .split(/\s{2,}(?=[آ-یA-Za-z0-9۰-۹💡⛔❓⚙️🔄🔴📘⚠️])|\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <aside className={`my-4 rounded-xl border p-4 ${theme.containerClass}`}>
      <div className="mb-2 flex items-center gap-2">
        <Icon className={`h-4 w-4 shrink-0 ${theme.iconColorClass}`} />
        <span className={`text-[11px] font-bold tracking-wide ${theme.titleColorClass}`}>
          {theme.label}
        </span>
      </div>
      <div className="space-y-2 text-[13px] leading-7 text-[#292524] dark:text-[#DCE3EE]">
        {paragraphs.map((p, idx) => (
          <p key={idx}>{renderRichInlineSegments(p)}</p>
        ))}
      </div>
    </aside>
  );
};

// ============================================================================
// COLLAPSIBLE SELF-ASSESSMENT QUIZ CARD (تمرین خودارزیابی)
// ============================================================================

const CollapsibleQuizCard: React.FC<{
  questionText: string;
  answerText: string;
  index: number;
}> = ({ questionText, answerText, index }) => {
  const [revealed, setRevealed] = useState(false);

  return (
    <div
      data-testid={`quiz-card-${index}`}
      className="my-3 overflow-hidden rounded-xl border border-[#DDD7CB] dark:border-[#334155] bg-white dark:bg-[#161D27]"
    >
      <div className="p-4">
        <div className="text-[13.5px] leading-7 text-[#1C1917] dark:text-[#E8ECF2]">
          {renderRichInlineSegments(questionText)}
        </div>
        <div className="mt-3 flex items-center justify-end">
          <button
            type="button"
            data-testid={`quiz-toggle-${index}`}
            onClick={() => setRevealed((prev) => !prev)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-1.5 text-xs font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#EFECE4] dark:hover:bg-[#232E3E] cursor-pointer"
          >
            {revealed ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                <span>پنهان کردن پاسخ تشریحی</span>
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                <span>مشاهده پاسخ تشریحی</span>
              </>
            )}
          </button>
        </div>
      </div>

      {revealed && (
        <div className="border-t border-[#E6E0D5] dark:border-[#263142] bg-[#F7F4EE] dark:bg-[#1C2532] px-4 py-3.5 text-[13px] leading-7 text-[#292524] dark:text-[#DCE3EE]">
          {renderRichInlineSegments(answerText)}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// BOSCH 16-COLUMN DUAL-MODE TABLE (UNIFIED STICKY vs PART A / PART B SPLIT)
// ============================================================================

const Bosch16ColDualModeTable: React.FC<{
  headers: string[];
  bodyRows: string[][];
  rowAnchors?: string[];
  activeHighlightId: string | null;
}> = ({ headers, bodyRows, rowAnchors, activeHighlightId }) => {
  const [viewMode, setViewMode] = useState<'unified_sticky' | 'split_ab' | 'cards'>('unified_sticky');
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const split = splitBosch16ColTableToPartAB(headers, bodyRows);

  useEffect(() => {
    if (!fullscreenOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFullscreenOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullscreenOpen]);

  const renderUnifiedTable = (isFullscreen = false) => (
    <table className="w-full min-w-[1480px] border-collapse text-right text-xs">
      <thead>
        <tr className="border-b border-[#E2DDD3] dark:border-[#263142] bg-[#F7F4EE] dark:bg-[#1C2532] text-[#1E3A5F] dark:text-[#7EB3F5]">
          {headers.map((h, hIdx) => (
            <th
              key={hIdx}
              className={
                hIdx === 0
                  ? `sticky right-0 z-20 min-w-[155px] border-l border-[#D8D1C4] dark:border-[#334155] bg-[#EFECE4] dark:bg-[#1A2433] px-3 py-2.5 font-extrabold shadow-xs ${
                      isFullscreen ? 'top-0' : ''
                    }`
                  : `px-3 py-2.5 font-bold whitespace-nowrap ${
                      isFullscreen ? 'sticky top-0 z-10 bg-[#F7F4EE] dark:bg-[#1C2532]' : ''
                    }`
              }
            >
              {renderRichInlineSegments(h)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-[#EFECE4] dark:divide-[#263142]">
        {bodyRows.map((row, rIdx) => {
          const rowAnchorId = !isFullscreen ? rowAnchors?.[rIdx] : undefined;
          const isHighlighted = Boolean(rowAnchorId && activeHighlightId === rowAnchorId);
          return (
            <tr
              key={rIdx}
              id={rowAnchorId}
              data-anchor-id={rowAnchorId}
              className={
                isHighlighted
                  ? 'bg-[#FEF3C7] dark:bg-[#3A2D10] ring-1 ring-inset ring-[#D97706]'
                  : rIdx % 2 === 1
                    ? 'bg-[#FAF9F6] dark:bg-[#131A24]'
                    : 'bg-white dark:bg-[#161D27]'
              }
            >
              {row.map((cell, cIdx) => (
                <td
                  key={cIdx}
                  className={
                    cIdx === 0
                      ? `sticky right-0 z-10 min-w-[155px] border-l border-[#E2DDD3] dark:border-[#334155] px-3 py-2.5 font-bold text-[#1A1816] dark:text-[#E8ECF2] ${
                          isHighlighted
                            ? 'bg-[#FEF3C7] dark:bg-[#3A2D10]'
                            : rIdx % 2 === 1
                              ? 'bg-[#F5F2EB] dark:bg-[#1A2433]'
                              : 'bg-[#FCFBF8] dark:bg-[#161D27]'
                        }`
                      : 'px-3 py-2.5 leading-6 text-[#292524] dark:text-[#DCE3EE]'
                  }
                >
                  {renderRichInlineSegments(cell)}
                </td>
              ))}
            </tr>
          );
        })}
      </tbody>
    </table>
  );

  return (
    <div
      data-testid="bosch-16col-master-table"
      className="my-5 space-y-2.5 rounded-xl border border-[#D8D1C4] dark:border-[#263142] bg-[#FCFBF8] dark:bg-[#111720] p-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
          جدول مرجع ۱۶ ستونه ایسیوهای بوش ایران ({bodyRows.length} مدل · ترمیم قطعی ردیف M7.4.4 تأییدشده)
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <div
            role="tablist"
            aria-label="حالت نمایش جدول ۱۶ ستونه بوش"
            className="inline-flex flex-wrap rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] p-0.5 text-[11px]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'unified_sticky'}
              data-testid="bosch-table-mode-unified"
              onClick={() => setViewMode('unified_sticky')}
              className={`rounded-md px-2.5 py-1 font-bold transition cursor-pointer whitespace-nowrap ${
                viewMode === 'unified_sticky'
                  ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white'
                  : 'text-[#57534E] dark:text-[#A8B3C5] hover:text-[#1A1816] dark:hover:text-[#E8ECF2]'
              }`}
            >
              جدول یکپارچه با ستون چسبان
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'split_ab'}
              data-testid="bosch-table-mode-split"
              onClick={() => setViewMode('split_ab')}
              className={`rounded-md px-2.5 py-1 font-bold transition cursor-pointer whitespace-nowrap ${
                viewMode === 'split_ab'
                  ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white'
                  : 'text-[#57534E] dark:text-[#A8B3C5] hover:text-[#1A1816] dark:hover:text-[#E8ECF2]'
              }`}
            >
              نمای دو جدولی بخش الف و ب
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'cards'}
              data-testid="bosch-table-mode-cards"
              onClick={() => setViewMode('cards')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-bold transition cursor-pointer whitespace-nowrap ${
                viewMode === 'cards'
                  ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white'
                  : 'text-[#57534E] dark:text-[#A8B3C5] hover:text-[#1A1816] dark:hover:text-[#E8ECF2]'
              }`}
            >
              <LayoutGrid className="h-3 w-3" />
              <span>نمای کارتی</span>
            </button>
          </div>

          <button
            type="button"
            data-testid="bosch-table-fullscreen-btn"
            onClick={() => setFullscreenOpen(true)}
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-2.5 py-1.5 text-[11px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#F3F6FA] dark:hover:bg-[#1F314A] cursor-pointer"
          >
            <Maximize2 className="h-3 w-3" />
            <span>نمای تمام‌صفحه جدول</span>
          </button>
        </div>
      </div>

      {viewMode === 'unified_sticky' ? (
        <div className="overflow-x-auto rounded-lg border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27]">
          {renderUnifiedTable(false)}
        </div>
      ) : viewMode === 'cards' ? (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {bodyRows.map((row, rIdx) => {
            const rowAnchorId = rowAnchors?.[rIdx];
            const isHighlighted = Boolean(rowAnchorId && activeHighlightId === rowAnchorId);
            return (
              <div
                key={rIdx}
                id={rowAnchorId}
                data-anchor-id={rowAnchorId}
                className={`rounded-xl border p-3.5 text-xs space-y-2 ${
                  isHighlighted
                    ? 'border-[#D97706] bg-[#FEF3C7] dark:bg-[#3A2D10]'
                    : 'border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27]'
                }`}
              >
                <div className="border-b border-[#EFEAE0] dark:border-[#222D3D] pb-1.5 font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
                  {renderRichInlineSegments(row[0] || `مدل ${rIdx + 1}`)}
                </div>
                <dl className="space-y-1.5">
                  {headers.slice(1).map((h, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2">
                      <dt className="col-span-5 font-semibold text-[#6B645B] dark:text-[#8E9BB0]">
                        {renderRichInlineSegments(h)}
                      </dt>
                      <dd className="col-span-7 text-[#292524] dark:text-[#DCE3EE]">
                        {renderRichInlineSegments(row[idx + 1] || '—')}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-4">
          {[
            { key: 'partA', data: split.partA, attachPrimaryIds: true },
            { key: 'partB', data: split.partB, attachPrimaryIds: false },
          ].map(({ key, data: part, attachPrimaryIds }) => (
            <div
              key={key}
              data-testid={`bosch-table-${key}`}
              className="overflow-x-auto rounded-lg border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27]"
            >
              <div className="border-b border-[#E2DDD3] dark:border-[#263142] bg-[#F7F4EE] dark:bg-[#1C2532] px-3.5 py-2 text-xs font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
                {part.titleFa}
              </div>
              <table className="w-full border-collapse text-right text-xs">
                <thead>
                  <tr className="border-b border-[#E2DDD3] dark:border-[#263142] bg-[#FAF8F4] dark:bg-[#151E2B] text-[#1E3A5F] dark:text-[#7EB3F5]">
                    {part.headers.map((h, hIdx) => (
                      <th key={hIdx} className="px-3 py-2 font-bold">
                        {renderRichInlineSegments(h)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE4] dark:divide-[#263142]">
                  {part.rows.map((row, rIdx) => {
                    const rowAnchorId = attachPrimaryIds ? rowAnchors?.[rIdx] : undefined;
                    const isHighlighted = Boolean(rowAnchorId && activeHighlightId === rowAnchorId);
                    return (
                      <tr
                        key={rIdx}
                        id={rowAnchorId}
                        data-anchor-id={rowAnchorId}
                        className={
                          isHighlighted
                            ? 'bg-[#FEF3C7] dark:bg-[#3A2D10] ring-1 ring-inset ring-[#D97706]'
                            : rIdx % 2 === 1
                              ? 'bg-[#FAF9F6]/70 dark:bg-[#131A24]'
                              : 'bg-white dark:bg-[#161D27]'
                        }
                      >
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className={`px-3 py-2 leading-6 ${
                              cIdx === 0
                                ? 'font-bold text-[#1A1816] dark:text-[#E8ECF2] whitespace-nowrap'
                                : 'text-[#292524] dark:text-[#DCE3EE]'
                            }`}
                          >
                            {renderRichInlineSegments(cell)}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}

      {fullscreenOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2 sm:p-6"
          onClick={() => setFullscreenOpen(false)}
          dir="rtl"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="نمای تمام‌صفحه جدول ۱۶ ستونه بوش"
            data-testid="bosch-table-fullscreen-modal"
            onClick={(e) => e.stopPropagation()}
            className="flex h-[90vh] w-full max-w-[96vw] flex-col overflow-hidden rounded-2xl border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#EFEAE0] dark:border-[#222D3D] px-5 py-3">
              <div className="text-xs font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
                جدول مرجع ۱۶ ستونه ایسیوهای بوش ایران ({bodyRows.length} مدل)
              </div>
              <button
                type="button"
                onClick={() => setFullscreenOpen(false)}
                aria-label="بستن نمای تمام‌صفحه جدول"
                className="inline-flex items-center gap-1 rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-1.5 text-xs font-bold text-[#1A1816] dark:text-[#E8ECF2] hover:bg-[#F1ECE1] dark:hover:bg-[#232E3E] cursor-pointer"
              >
                <X className="h-4 w-4" />
                <span>بستن</span>
              </button>
            </div>
            <div className="flex-1 overflow-auto p-3 sm:p-4">
              {renderUnifiedTable(true)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// MAIN RICH MARKDOWN RENDERER
// ============================================================================

export interface MasterUnitRichRendererProps {
  content: string;
  tableRowAnchors?: string[];
  anchorIds?: string[];
  redLinesAnchorId?: string;
  highlightedAnchorId?: string | null;
  enableWinolsWidget?: boolean;
  enableSession4Widgets?: boolean;
  tocIdPrefix?: string;
  onImageClick?: (fig: { src: string; captionFa: string; altFa?: string }) => void;
}

export const MasterUnitRichRenderer: React.FC<MasterUnitRichRendererProps> = ({
  content,
  tableRowAnchors,
  anchorIds,
  redLinesAnchorId,
  highlightedAnchorId,
  enableWinolsWidget,
  enableSession4Widgets,
  tocIdPrefix,
  onImageClick,
}) => {
  const [activeHighlightId, setActiveHighlightId] = useState<string | null>(null);

  useEffect(() => {
    if (!highlightedAnchorId) return;
    const el = document.getElementById(highlightedAnchorId);
    if (!el) return;
    setActiveHighlightId(highlightedAnchorId);
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const timer = window.setTimeout(() => {
      setActiveHighlightId((prev) => (prev === highlightedAnchorId ? null : prev));
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [highlightedAnchorId, content]);

  const lines = (content ?? '').replace(/\r\n/g, '\n').split('\n');
  const elements: React.ReactNode[] = [];
  let i = 0;
  let quizCounter = 0;
  let headingCounter = 0;
  let tableAnchorConsumed = false;
  const allowedAnchorSet = new Set<string>(Array.isArray(anchorIds) ? anchorIds : []);
  const usedHeadingAnchors = new Set<string>();

  while (i < lines.length) {
    const rawLine = lines[i] ?? '';
    const line = rawLine.trim();

    if (!line || line === '---') {
      i += 1;
      continue;
    }

    // 0. Session 5A Figure Blueprint Cards (`🖼️ **[شکل ...]**`)
    if (line.includes('🖼️')) {
      const split = splitLineWithFigureBlueprint(line);
      if (split.blueprint) {
        if (split.beforeText) {
          elements.push(
            <p
              key={`fig-pre-${i}`}
              className="my-3.5 text-[length:var(--reader-font-size,15.5px)] leading-[var(--reader-line-height,1.95)] text-[#292524] dark:text-[#DCE3EE]"
            >
              {renderRichInlineSegments(split.beforeText)}
            </p>
          );
        }
        elements.push(<FigureBlueprintCard key={`fig-bp-${i}`} blueprint={split.blueprint} />);
        if (split.afterText) {
          const afterTheme = resolveCalloutTheme(split.afterText);
          if (afterTheme) {
            elements.push(
              <EditorialCalloutCard
                key={`fig-post-co-${i}`}
                rawContent={split.afterText}
                theme={afterTheme}
              />
            );
          } else {
            elements.push(
              <p
                key={`fig-post-${i}`}
                className="my-3.5 text-[length:var(--reader-font-size,15.5px)] leading-[var(--reader-line-height,1.95)] text-[#292524] dark:text-[#DCE3EE]"
              >
                {renderRichInlineSegments(split.afterText)}
              </p>
            );
          }
        }
        i += 1;
        continue;
      }
    }

    // 0b. Standalone Markdown Image (`![alt](src)`) — inline Spatial Contiguity figures
    const mdImgMatch = line.match(/^!\[([^\]]*)\]\(([^)\s]+)\)(?:\s*(.*))?$/);
    if (mdImgMatch) {
      const altText = (mdImgMatch[1] ?? '').trim();
      const rawSrc = (mdImgMatch[2] ?? '').trim();
      const trailingCaption = (mdImgMatch[3] ?? '').trim();
      const caption = trailingCaption || altText;
      const safeSrc =
        rawSrc.startsWith('/') || rawSrc.startsWith('http://') || rawSrc.startsWith('https://')
          ? rawSrc
          : null;
      if (safeSrc) {
        elements.push(
          <figure
            key={`md-img-${i}`}
            className="my-5 overflow-hidden rounded-2xl border border-[#DDD7CB] dark:border-[#2C3748] bg-white dark:bg-[#141B24] shadow-sm"
          >
            <div className="relative bg-white flex items-center justify-center p-2 sm:p-3">
              <img
                src={safeSrc}
                alt={altText || caption || 'تصویر آموزشی مهندسی خودرو'}
                loading="lazy"
                referrerPolicy="no-referrer"
                onClick={() =>
                  onImageClick?.({
                    src: safeSrc,
                    captionFa: caption || altText || 'تصویر مرجع مهندسی',
                    altFa: altText || caption,
                  })
                }
                className={`max-h-[480px] w-full rounded-xl object-contain ${
                  onImageClick ? 'cursor-zoom-in' : ''
                }`}
              />
              {onImageClick && (
                <button
                  type="button"
                  onClick={() =>
                    onImageClick({
                      src: safeSrc,
                      captionFa: caption || altText || 'تصویر مرجع مهندسی',
                      altFa: altText || caption,
                    })
                  }
                  aria-label="بزرگ‌نمایی تصویر"
                  className="absolute bottom-4 left-4 inline-flex items-center gap-1.5 rounded-lg border border-[#D8D2C5] bg-white/95 px-2.5 py-1.5 text-[11px] font-bold text-[#1A1816] shadow-sm hover:bg-[#F7F4EE] cursor-pointer"
                >
                  <ZoomIn className="h-3.5 w-3.5 text-[#1E3A5F]" />
                  <span>بزرگ‌نمایی</span>
                </button>
              )}
            </div>
            {caption && (
              <figcaption className="border-t border-[#EFECE4] dark:border-[#222D3D] bg-[#FAF9F6] dark:bg-[#10161F] px-4 py-2.5 text-center text-[12.5px] font-medium leading-6 text-[#44403C] dark:text-[#CBD5E1]">
                {caption}
              </figcaption>
            )}
          </figure>
        );
        i += 1;
        continue;
      }
    }

    // 1. Display Math Block ($$ ... $$ or \[ ... \])
    if (line.startsWith('$$') || line.startsWith('\\[')) {
      const isBracket = line.startsWith('\\[');
      const closeToken = isBracket ? '\\]' : '$$';
      const mathLines: string[] = [];
      if (line.endsWith(closeToken) && line.length > 4) {
        mathLines.push(line.slice(2, -2).trim());
        i += 1;
      } else {
        const firstPart = line.slice(2).trim();
        if (firstPart) mathLines.push(firstPart);
        i += 1;
        while (i < lines.length && !lines[i].trim().endsWith(closeToken)) {
          mathLines.push(lines[i].trim());
          i += 1;
        }
        if (i < lines.length) {
          const closing = lines[i].trim().slice(0, -2).trim();
          if (closing) mathLines.push(closing);
          i += 1;
        }
      }

      elements.push(
        <MathFormula key={`math-${i}`} expr={mathLines.join(' ')} displayMode />
      );
      continue;
    }

    // 2. Code Blocks (```...```) — render ``` math / ``` latex as KaTeX display formulas
    if (line.startsWith('```')) {
      const fenceLang = line.slice(3).trim().toLowerCase();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      if (fenceLang === 'math' || fenceLang === 'latex' || fenceLang === 'tex') {
        elements.push(
          <MathFormula key={`math-fence-${i}`} expr={codeLines.join(' ')} displayMode />
        );
      } else {
        elements.push(
          <pre
            key={`code-${i}`}
            dir="ltr"
            className="my-3 overflow-x-auto rounded-lg border border-[#292524] bg-[#1C1917] p-3.5 font-mono text-xs leading-6 text-[#FAF9F6]"
          >
            <code>{codeLines.join('\n')}</code>
          </pre>
        );
      }
      continue;
    }

    // 3. Markdown Tables — including 1-column Pandoc Callout Tables (|  |\n| --- |\n| **💡 ...** |)
    if (line.startsWith('|')) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        tableLines.push(lines[i].trim());
        i += 1;
      }

      const parsedRows = tableLines
        .filter((l) => !/^\|[\s:|-]+\|$/.test(l))
        .map((l) =>
          l
            .replace(/^\|/, '')
            .replace(/\|$/, '')
            .split('|')
            .map((cell) => cell.trim())
        );

      // Detect 1-column callout table (empty header or single-cell body starting with callout icon)
      const nonEmptyRows = parsedRows.filter((row) => row.some((c) => c.length > 0));
      if (nonEmptyRows.length === 1 && nonEmptyRows[0].length === 1) {
        const cellContent = nonEmptyRows[0][0];
        const theme = resolveCalloutTheme(cellContent);
        if (theme) {
          elements.push(
            <EditorialCalloutCard key={`callout-tbl-${i}`} rawContent={cellContent} theme={theme} />
          );
          continue;
        }
        // Generic single-cell note box
        elements.push(
          <aside
            key={`note-tbl-${i}`}
            className="my-4 rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-4 text-[13px] leading-7 text-[#292524] dark:text-[#DCE3EE]"
          >
            {renderRichInlineSegments(cellContent)}
          </aside>
        );
        continue;
      }

      if (nonEmptyRows.length >= 2) {
        const headers = nonEmptyRows[0];
        const bodyRows = nonEmptyRows.slice(1);
        const attachRowAnchors =
          !tableAnchorConsumed &&
          Array.isArray(tableRowAnchors) &&
          tableRowAnchors.length === bodyRows.length;
        if (attachRowAnchors) {
          tableAnchorConsumed = true;
        }
        if (isBosch16ColMasterTable(headers)) {
          elements.push(
            <Bosch16ColDualModeTable
              key={`bosch-tbl-${i}`}
              headers={headers}
              bodyRows={bodyRows}
              rowAnchors={attachRowAnchors ? tableRowAnchors : undefined}
              activeHighlightId={activeHighlightId}
            />
          );
          continue;
        }
        elements.push(
          <ResponsiveDataTable
            key={`tbl-${i}`}
            headers={headers}
            bodyRows={bodyRows}
            renderInline={renderRichInlineSegments}
            rowAnchors={attachRowAnchors ? tableRowAnchors : undefined}
            activeHighlightId={activeHighlightId}
          />
        );
      }
      continue;
    }

    // 4. Interactive Self-Assessment Quiz Pair (**پرسش N:** ... followed by > **پاسخ تشریحی:** ...)
    if (/^\*\*پرسش\s+[۰-۹0-9]+/.test(line)) {
      const qLines: string[] = [line];
      let j = i + 1;
      while (
        j < lines.length &&
        lines[j].trim() !== '' &&
        !lines[j].trim().startsWith('>') &&
        !lines[j].trim().startsWith('#') &&
        !/^\*\*پرسش/.test(lines[j].trim())
      ) {
        qLines.push(lines[j].trim());
        j += 1;
      }
      // Skip blank lines between question and answer blockquote
      let k = j;
      while (k < lines.length && lines[k].trim() === '') k += 1;

      if (k < lines.length && lines[k].trim().startsWith('>')) {
        const aLines: string[] = [];
        while (k < lines.length && lines[k].trim().startsWith('>')) {
          aLines.push(lines[k].trim().replace(/^>\s?/, ''));
          k += 1;
        }
        quizCounter += 1;
        elements.push(
          <CollapsibleQuizCard
            key={`quiz-${i}`}
            index={quizCounter}
            questionText={qLines.join(' ')}
            answerText={aLines.join(' ')}
          />
        );
        i = k;
        continue;
      }
    }

    // 5. Blockquotes (Clean editorial hairline style — preserves paragraphs, numbered items & bullets)
    if (line.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      const combined = quoteLines.join(' ');
      const theme = resolveCalloutTheme(combined);
      if (theme) {
        elements.push(
          <EditorialCalloutCard
            key={`bq-callout-${i}`}
            rawContent={quoteLines.join('\n')}
            theme={theme}
          />
        );
      } else {
        const bqNodes: React.ReactNode[] = [];
        let bIdx = 0;
        while (bIdx < quoteLines.length) {
          const qLine = quoteLines[bIdx].trim();
          if (!qLine) {
            bIdx += 1;
            continue;
          }
          if (qLine.startsWith('- ') || qLine.startsWith('* ')) {
            const bullets: string[] = [];
            while (
              bIdx < quoteLines.length &&
              (quoteLines[bIdx].trim().startsWith('- ') || quoteLines[bIdx].trim().startsWith('* '))
            ) {
              bullets.push(quoteLines[bIdx].trim().replace(/^[-*]\s+/, ''));
              bIdx += 1;
            }
            bqNodes.push(
              <ul key={`bq-ul-${bIdx}`} className="list-disc pr-5 space-y-1.5">
                {bullets.map((b, idx) => (
                  <li key={idx}>{renderRichInlineSegments(b)}</li>
                ))}
              </ul>
            );
            continue;
          }
          if (qLine.startsWith('$$') || qLine.startsWith('\\[')) {
            const closeTok = qLine.startsWith('\\[') ? '\\]' : '$$';
            let expr = qLine;
            if (!(qLine.endsWith(closeTok) && qLine.length > 4)) {
              const parts = [qLine];
              bIdx += 1;
              while (bIdx < quoteLines.length && !quoteLines[bIdx].trim().endsWith(closeTok)) {
                parts.push(quoteLines[bIdx].trim());
                bIdx += 1;
              }
              if (bIdx < quoteLines.length) {
                parts.push(quoteLines[bIdx].trim());
              }
              expr = parts.join(' ');
            }
            bqNodes.push(<MathFormula key={`bq-m-${bIdx}`} expr={expr} displayMode />);
            bIdx += 1;
            continue;
          }
          bqNodes.push(<p key={`bq-p-${bIdx}`}>{renderRichInlineSegments(qLine)}</p>);
          bIdx += 1;
        }
        elements.push(
          <blockquote
            key={`bq-${i}`}
            className="my-3.5 space-y-2 rounded-xl border border-[#DDD7CB] dark:border-[#334155] bg-[#F7F4EE] dark:bg-[#1C2532] px-4 py-3 text-[13px] leading-7 text-[#292524] dark:text-[#DCE3EE]"
          >
            {bqNodes}
          </blockquote>
        );
      }
      continue;
    }

    // 6. Headings (##, ###, ####)
    if (line.startsWith('#### ')) {
      const { cleanText: headingText, explicitAnchorId } = extractHeadingExplicitAnchor(
        line.replace(/^####\s+/, '')
      );
      const headingAnchor =
        explicitAnchorId ||
        resolveCanonicalHeadingAnchorId(headingText, allowedAnchorSet, usedHeadingAnchors);
      const isHighlightedHeading = Boolean(headingAnchor && activeHighlightId === headingAnchor);
      elements.push(
        <h5
          key={`h5-${i}`}
          id={headingAnchor}
          data-anchor-id={headingAnchor}
          className={`mt-5 mb-2 rounded px-1 text-[13.5px] font-bold transition-colors duration-500 ${
            isHighlightedHeading
              ? 'bg-[#FEF3C7] dark:bg-[#3A2D10] text-[#78350F] dark:text-[#FCD34D] ring-1 ring-[#D97706]'
              : 'text-[#1E3A5F] dark:text-[#7EB3F5]'
          }`}
        >
          {renderRichInlineSegments(headingText)}
        </h5>
      );
      i += 1;
      continue;
    }
    if (line.startsWith('### ')) {
      const { cleanText: headingText, explicitAnchorId } = extractHeadingExplicitAnchor(
        line.replace(/^###\s+/, '')
      );
      headingCounter += 1;
      const headingAnchor =
        explicitAnchorId ||
        resolveCanonicalHeadingAnchorId(headingText, allowedAnchorSet, usedHeadingAnchors) ||
        (tocIdPrefix ? `${tocIdPrefix}-${headingCounter}` : undefined);
      const isHighlightedHeading = Boolean(headingAnchor && activeHighlightId === headingAnchor);
      elements.push(
        <h4
          key={`h4-${i}`}
          id={headingAnchor}
          data-anchor-id={headingAnchor}
          className={`mt-6 mb-2.5 border-b border-[#EFECE4] dark:border-[#222D3D] pb-1.5 text-[15px] font-bold transition-colors duration-500 ${
            isHighlightedHeading
              ? 'rounded bg-[#FEF3C7] dark:bg-[#3A2D10] px-2 pt-1 text-[#78350F] dark:text-[#FCD34D] ring-1 ring-[#D97706]'
              : 'text-[#1E3A5F] dark:text-[#7EB3F5]'
          }`}
        >
          {renderRichInlineSegments(headingText)}
        </h4>
      );
      i += 1;
      continue;
    }
    if (line.startsWith('## ')) {
      const { cleanText: headingText, explicitAnchorId } = extractHeadingExplicitAnchor(
        line.replace(/^##\s+/, '')
      );
      headingCounter += 1;
      const headingAnchor =
        explicitAnchorId ||
        resolveCanonicalHeadingAnchorId(headingText, allowedAnchorSet, usedHeadingAnchors);
      const isRedLinesSection =
        /خط\s*قرمز|تله‌های\s*کارگاهی|قلق‌های\s*تجربی/.test(headingText);

      if (isRedLinesSection) {
        const sectionLines: string[] = [];
        let j = i + 1;
        while (j < lines.length && !lines[j].trim().startsWith('## ') && !lines[j].trim().startsWith('# ')) {
          sectionLines.push(lines[j]);
          j += 1;
        }
        const effectiveRedAnchor =
          headingAnchor ||
          redLinesAnchorId ||
          (tocIdPrefix ? `${tocIdPrefix}-${headingCounter}` : undefined);
        const isHighlightedBox = Boolean(effectiveRedAnchor && activeHighlightId === effectiveRedAnchor);
        elements.push(
          <section
            key={`redlines-${i}`}
            id={effectiveRedAnchor}
            data-anchor-id={effectiveRedAnchor}
            data-testid="workshop-redlines-box"
            className={`my-6 rounded-xl border p-4 sm:p-5 transition-colors duration-500 ${
              isHighlightedBox
                ? 'border-[#D97706] bg-[#FEF3C7] dark:bg-[#3A2D10]'
                : 'border-[#EBCAC4] dark:border-[#5C2626] bg-[#FDF5F3] dark:bg-[#231416]'
            }`}
          >
            <div className="mb-3 flex items-center gap-2 border-b border-[#EBCAC4]/80 dark:border-[#5C2626] pb-2.5">
              <ShieldAlert className="h-4 w-4 shrink-0 text-[#9A3412] dark:text-[#FCA5A5]" />
              <h3 className="text-[15.5px] font-extrabold text-[#7C2D12] dark:text-[#FCA5A5]">
                {renderRichInlineSegments(headingText)}
              </h3>
            </div>
            <MasterUnitRichRenderer content={sectionLines.join('\n')} />
          </section>
        );
        i = j;
        continue;
      }

      const resolvedH3Id = headingAnchor || (tocIdPrefix ? `${tocIdPrefix}-${headingCounter}` : undefined);
      const isHighlightedHeading = Boolean(resolvedH3Id && activeHighlightId === resolvedH3Id);
      elements.push(
        <h3
          key={`h3-${i}`}
          id={resolvedH3Id}
          data-anchor-id={resolvedH3Id}
          className={`mt-7 mb-3 border-b border-[#E2DDD3] dark:border-[#263142] pb-2 text-[16.5px] font-extrabold transition-colors duration-500 ${
            isHighlightedHeading
              ? 'rounded bg-[#FEF3C7] dark:bg-[#3A2D10] px-2 pt-1 text-[#78350F] dark:text-[#FCD34D] ring-1 ring-[#D97706]'
              : 'text-[#1C1917] dark:text-[#E8ECF2]'
          }`}
        >
          {renderRichInlineSegments(headingText)}
        </h3>
      );
      i += 1;
      continue;
    }
    if (line.startsWith('# ')) {
      const { cleanText: headingText, explicitAnchorId } = extractHeadingExplicitAnchor(
        line.replace(/^#\s+/, '')
      );
      headingCounter += 1;
      const headingAnchor =
        explicitAnchorId ||
        resolveCanonicalHeadingAnchorId(headingText, allowedAnchorSet, usedHeadingAnchors) ||
        (tocIdPrefix ? `${tocIdPrefix}-${headingCounter}` : undefined);
      const isHighlightedHeading = Boolean(headingAnchor && activeHighlightId === headingAnchor);
      elements.push(
        <h2
          key={`h2-${i}`}
          id={headingAnchor}
          data-anchor-id={headingAnchor}
          className={`mt-8 mb-3.5 border-b border-[#D8D2C5] dark:border-[#334155] pb-2 text-[18px] font-extrabold transition-colors duration-500 ${
            isHighlightedHeading
              ? 'rounded bg-[#FEF3C7] dark:bg-[#3A2D10] px-2 pt-1 text-[#78350F] dark:text-[#FCD34D] ring-1 ring-[#D97706]'
              : 'text-[#1E3A5F] dark:text-[#7EB3F5]'
          }`}
        >
          {renderRichInlineSegments(headingText)}
        </h2>
      );
      if (
        enableWinolsWidget ||
        (enableWinolsWidget !== false &&
          (/۸\s*ناحیه.*winols|winols.*۸\s*ناحیه/i.test(headingText) ||
            headingText.includes('۸ ناحیه جدول آوانس جرقه WinOLS')))
      ) {
        elements.push(
          <div key={`winols-widget-block-${i}`} className="my-4">
            <WinolsIgnition8ZonesWidget
              onJumpToAnchor={(targetAnchorId) => {
                setActiveHighlightId(targetAnchorId);
                const el = document.getElementById(targetAnchorId);
                if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }}
            />
          </div>
        );
      }
      if (enableSession4Widgets !== false) {
        const scrollLocalAnchor = (targetAnchorId: string) => {
          setActiveHighlightId(targetAnchorId);
          const el = document.getElementById(targetAnchorId);
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        };
        if (headingText.includes('کالبدشکافی چشمی، نشانگرهای قطعی تحت کاپوت')) {
          elements.push(
            <div key={`s4-visual-widget-${i}`} className="my-4">
              <Session4VisualDiagnosisWidget onJumpToLocalAnchor={scrollLocalAnchor} />
            </div>
          );
        } else if (headingText.includes('مرجع جامع خانواده ساژم و والئو از نسل صفر')) {
          elements.push(
            <div key={`s4-jumper-widget-${i}`} className="my-4">
              <Session4CtsJumperWidget />
            </div>
          );
        } else if (headingText.includes('معماری سیستم‌های دوگانه‌سوز پایه گاز نسل اول')) {
          elements.push(
            <div key={`s4-cng-widget-${i}`} className="my-4">
              <Session4CngTopologyWidget />
            </div>
          );
        } else if (headingText.includes('تایم‌لاین تحلیلی ۴ فاز تکامل ایسیوها در ایران')) {
          elements.push(
            <div key={`s4-timeline-widget-${i}`} className="my-4">
              <Session4EvolutionTimelineWidget onJumpToLocalAnchor={scrollLocalAnchor} />
            </div>
          );
        }
      }
      i += 1;
      continue;
    }

    // 7 & 8. Unordered Bullet Lists & Ordered Numbered Lists
    // Preserves indented continuation paragraphs and indented $$...$$ / \[...\] display math inside <li>
    // without breaking list continuity.
    const isUnorderedStart = line.startsWith('- ') || line.startsWith('* ');
    const isOrderedStart = /^\d+[.)]\s+/.test(line);
    if (isUnorderedStart || isOrderedStart) {
      type ListItemChild =
        | { kind: 'paragraph'; text: string }
        | { kind: 'math'; expr: string };
      interface RichListItem {
        lead: string;
        children: ListItemChild[];
      }

      const isSameListMarker = (trimmed: string): boolean =>
        isOrderedStart
          ? /^\d+[.)]\s+/.test(trimmed)
          : trimmed.startsWith('- ') || trimmed.startsWith('* ');
      const stripListMarker = (trimmed: string): string =>
        isOrderedStart
          ? trimmed.replace(/^\d+[.)]\s+/, '')
          : trimmed.replace(/^[-*]\s+/, '');

      const items: RichListItem[] = [];

      while (i < lines.length) {
        const currentTrimmed = lines[i].trim();
        if (!isSameListMarker(currentTrimmed)) break;

        const currentItem: RichListItem = {
          lead: stripListMarker(currentTrimmed),
          children: [],
        };
        i += 1;

        // Collect indented continuation lines and indented display math blocks belonging to this item
        while (i < lines.length) {
          let lookahead = i;
          while (lookahead < lines.length && lines[lookahead].trim() === '') {
            lookahead += 1;
          }
          if (lookahead >= lines.length) {
            break;
          }

          const nextRaw = lines[lookahead];
          const nextTrimmed = nextRaw.trim();
          const isIndented = /^\s{2,}/.test(nextRaw);

          // If the next non-blank line is an indented block, attach it to the current list item
          if (isIndented && !isSameListMarker(nextTrimmed)) {
            i = lookahead;
            if (nextTrimmed.startsWith('$$') || nextTrimmed.startsWith('\\[')) {
              const isBracket = nextTrimmed.startsWith('\\[');
              const closeToken = isBracket ? '\\]' : '$$';
              const mathLines: string[] = [];
              if (nextTrimmed.endsWith(closeToken) && nextTrimmed.length > 4) {
                mathLines.push(nextTrimmed.slice(2, -2).trim());
                i += 1;
              } else {
                const firstPart = nextTrimmed.slice(2).trim();
                if (firstPart) mathLines.push(firstPart);
                i += 1;
                while (i < lines.length && !lines[i].trim().endsWith(closeToken)) {
                  mathLines.push(lines[i].trim());
                  i += 1;
                }
                if (i < lines.length) {
                  const closing = lines[i].trim().slice(0, -2).trim();
                  if (closing) mathLines.push(closing);
                  i += 1;
                }
              }
              currentItem.children.push({ kind: 'math', expr: mathLines.join(' ') });
            } else {
              currentItem.children.push({ kind: 'paragraph', text: nextTrimmed });
              i += 1;
            }
            continue;
          }

          // If the next non-blank line starts the next item of the SAME list, skip blanks and continue list
          if (isSameListMarker(nextTrimmed)) {
            i = lookahead;
          }
          break;
        }

        items.push(currentItem);
      }

      const ListTag = isOrderedStart ? 'ol' : 'ul';
      const listClass = isOrderedStart
        ? 'my-3.5 space-y-2.5 pr-5 list-decimal text-[length:var(--reader-font-size,15.5px)] leading-[var(--reader-line-height,1.95)] text-[#292524] dark:text-[#DCE3EE]'
        : 'my-3.5 space-y-2.5 pr-5 list-disc text-[length:var(--reader-font-size,15.5px)] leading-[var(--reader-line-height,1.95)] text-[#292524] dark:text-[#DCE3EE]';

      elements.push(
        <ListTag key={`${ListTag}-${i}`} className={listClass}>
          {items.map((item, idx) => (
            <li key={idx} className="space-y-1.5">
              <div>{renderRichInlineSegments(item.lead)}</div>
              {item.children.map((child, cIdx) =>
                child.kind === 'math' ? (
                  <MathFormula key={`li-m-${idx}-${cIdx}`} expr={child.expr} displayMode />
                ) : (
                  <p
                    key={`li-p-${idx}-${cIdx}`}
                    className="text-[length:var(--reader-font-size,15.5px)] leading-[var(--reader-line-height,1.95)] text-[#292524] dark:text-[#DCE3EE]"
                  >
                    {renderRichInlineSegments(child.text)}
                  </p>
                )
              )}
            </li>
          ))}
        </ListTag>
      );
      continue;
    }

    // 9. Standalone Callout Paragraph
    const paraTheme = resolveCalloutTheme(line);
    if (paraTheme) {
      elements.push(
        <EditorialCalloutCard key={`p-callout-${i}`} rawContent={line} theme={paraTheme} />
      );
      i += 1;
      continue;
    }

    // 10. Regular Paragraph
    elements.push(
      <p
        key={`p-${i}`}
        className="my-3.5 text-[length:var(--reader-font-size,15.5px)] leading-[var(--reader-line-height,1.95)] text-[#292524] dark:text-[#DCE3EE]"
      >
        {renderRichInlineSegments(line)}
      </p>
    );
    i += 1;
  }

  return <div className="space-y-1.5">{elements}</div>;
};
