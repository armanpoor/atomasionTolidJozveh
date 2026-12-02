import React, { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Cog,
  HelpCircle,
  Lightbulb,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';

import { MathFormula } from '../MathFormula';
import {
  formatLatexMathToUnicode,
  isValidInlineMathCandidate,
} from '../../lib/mathRenderer';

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
    /(\[\[KEY:[^\]]+\]\]|`[^`]+`|\$\$[^$]+\$\$|\\\[[^\]]+\\\]|\\\([^)]+\\\)|\$`[^`]+`\$|\$[^$\n]+\$|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\)|\[\^\d+\]|\b0x[0-9A-Fa-f]{2,}\b)/g;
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

/**
 * Renders inline formatting: bold (**...**), inline code (`...`),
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
          {renderInlineLeafParts(seg.slice(2, -2), `bi-${idx}`)}
        </strong>
      );
    }
    return <React.Fragment key={`t-${idx}`}>{renderInlineLeafParts(seg, `li-${idx}`)}</React.Fragment>;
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
    .split(/\s{2,}(?=[آ-یA-Za-z💡⛔❓⚙️🔄🔴📘⚠️])|\n+/)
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
// MAIN RICH MARKDOWN RENDERER
// ============================================================================

export const MasterUnitRichRenderer: React.FC<{ content: string }> = ({ content }) => {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const elements: React.ReactNode[] = [];
  let i = 0;
  let quizCounter = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const line = rawLine.trim();

    if (!line || line === '---') {
      i += 1;
      continue;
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
        elements.push(
          <div
            key={`tbl-${i}`}
            className="my-4 overflow-x-auto rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27]"
          >
            <table className="w-full border-collapse text-right text-xs">
              <thead>
                <tr className="border-b border-[#E2DDD3] dark:border-[#263142] bg-[#F7F4EE] dark:bg-[#1C2532] text-[#1E3A5F] dark:text-[#7EB3F5]">
                  {headers.map((h, hIdx) => (
                    <th key={hIdx} className="px-3.5 py-2.5 font-bold">
                      {renderRichInlineSegments(h)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE4] dark:divide-[#263142]">
                {bodyRows.map((row, rIdx) => (
                  <tr
                    key={rIdx}
                    className={rIdx % 2 === 1 ? 'bg-[#FAF9F6]/70 dark:bg-[#161D27]/70' : 'bg-white dark:bg-[#161D27]'}
                  >
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="px-3.5 py-2.5 leading-6 text-[#292524] dark:text-[#DCE3EE]">
                        {renderRichInlineSegments(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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

    // 5. Blockquotes (Clean editorial hairline style — no thick border-r-4 slop)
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
          <EditorialCalloutCard key={`bq-callout-${i}`} rawContent={combined} theme={theme} />
        );
      } else {
        elements.push(
          <blockquote
            key={`bq-${i}`}
            className="my-3.5 rounded-xl border border-[#DDD7CB] dark:border-[#334155] bg-[#F7F4EE] dark:bg-[#1C2532] px-4 py-3 text-[13px] leading-7 text-[#292524] dark:text-[#DCE3EE]"
          >
            {renderRichInlineSegments(combined)}
          </blockquote>
        );
      }
      continue;
    }

    // 6. Headings (##, ###, ####)
    if (line.startsWith('#### ')) {
      elements.push(
        <h5 key={`h5-${i}`} className="mt-4 mb-1.5 text-[13px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
          {renderRichInlineSegments(line.replace(/^####\s+/, ''))}
        </h5>
      );
      i += 1;
      continue;
    }
    if (line.startsWith('### ')) {
      elements.push(
        <h4
          key={`h4-${i}`}
          className="mt-5 mb-2 border-b border-[#EFECE4] dark:border-[#222D3D] pb-1.5 text-[14px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5]"
        >
          {renderRichInlineSegments(line.replace(/^###\s+/, ''))}
        </h4>
      );
      i += 1;
      continue;
    }
    if (line.startsWith('## ')) {
      elements.push(
        <h3
          key={`h3-${i}`}
          className="mt-6 mb-2.5 border-b border-[#E2DDD3] dark:border-[#263142] pb-2 text-[15.5px] font-extrabold text-[#1C1917] dark:text-[#E8ECF2]"
        >
          {renderRichInlineSegments(line.replace(/^##\s+/, ''))}
        </h3>
      );
      i += 1;
      continue;
    }
    if (line.startsWith('# ')) {
      elements.push(
        <h2
          key={`h2-${i}`}
          className="mt-6 mb-3 border-b border-[#D8D2C5] dark:border-[#334155] pb-2 text-base font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]"
        >
          {renderRichInlineSegments(line.replace(/^#\s+/, ''))}
        </h2>
      );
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
        ? 'my-2.5 space-y-2 pr-5 list-decimal text-[13.5px] leading-7 text-[#292524] dark:text-[#DCE3EE]'
        : 'my-2.5 space-y-2 pr-5 list-disc text-[13.5px] leading-7 text-[#292524] dark:text-[#DCE3EE]';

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
                    className="text-[13px] leading-7 text-[#292524] dark:text-[#DCE3EE]"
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
      <p key={`p-${i}`} className="my-2.5 text-[13.5px] leading-8 text-[#292524] dark:text-[#DCE3EE]">
        {renderRichInlineSegments(line)}
      </p>
    );
    i += 1;
  }

  return <div className="space-y-1">{elements}</div>;
};
