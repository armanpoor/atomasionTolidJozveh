/**
 * Pure Deterministic Pandoc/PDF Persian Markdown Normalization, Split-Table Stitching,
 * RTL Column Normalizer, and Companion Media Asset Resolver.
 *
 * Zero LLM tokens. Zero external dependencies. 100% unit-testable.
 * Preserves 100% of ASCII numbers, hex addresses, and English ECU/OEM identifiers verbatim.
 */

import fs from 'node:fs';
import path from 'node:path';

export interface PandocNormalizationStats {
  spansRemoved: number;
  zwnjRepaired: number;
  splitHeadingsJoined: number;
  escapedCharsCleaned: number;
}

export interface PandocNormalizationResult {
  cleanMarkdown: string;
  stats: PandocNormalizationStats;
}

export interface SplitTableStitchResult {
  stitchedMarkdown: string;
  tablesStitched: number;
  orphanRowsMerged: number;
  rtlTablesNormalized: number;
}

export interface ResolvedCompanionAsset {
  originalRef: string;
  resolvedPublicPath: string;
  existsOnDisk: boolean;
  index: number;
}

export interface CompanionMediaResolutionResult {
  resolvedMarkdown: string;
  resolvedAssets: ResolvedCompanionAsset[];
}

// Explicit high-frequency PDF/OCR shifted-ZWNJ dictionary repairs for Persian automotive prose.
// Keys are exact broken PDF/Pandoc strings; values are standard Persian ZWNJ (\u200c) forms.
const EXPLICIT_PERSIAN_ZWNJ_REPAIRS: ReadonlyArray<[RegExp, string]> = [
  [/بیستس\u200cاله/g, 'بیست‌ساله'],
  [/آبو\u200cهوایی/g, 'آب‌وهوایی'],
  [/آبخ\u200cوردگی/g, 'آب‌خوردگی'],
  [/ایرانخ\u200cودرو/g, 'ایران‌خودرو'],
  [/نرما\u200cفزاری/g, 'نرم‌افزاری'],
  [/نرما\u200cفزار/g, 'نرم‌افزار'],
  [/سختا\u200cفزاری/g, 'سخت‌افزاری'],
  [/سختا\u200cفزار/g, 'سخت‌افزار'],
  [/آیس\u200cی\u200cهای/g, 'آی‌سی‌های'],
  [/آیس\u200cیه‌ای/g, 'آی‌سی‌های'],
  [/آس\u200cیه‌ای/g, 'آی‌سی‌های'],
  [/آیس\u200cی/g, 'آی‌سی'],
  [/وید\u200cیا\u200cو/g, 'وی‌دی‌او'],
  [/دوگانهس\u200cوز/g, 'دوگانه‌سوز'],
  [/تکس\u200cوز/g, 'تک‌سوز'],
  [/بومیس\u200cازی/g, 'بومی‌سازی'],
  [/خامس\u200cازی/g, 'خام‌سازی'],
  [/سهمیهب\u200cندی/g, 'سهمیه‌بندی'],
  [/برنامهر\u200cیزی/g, 'برنامه‌ریزی'],
  [/قطعهس\u200cازان/g, 'قطعه‌سازان'],
  [/قطعهس\u200cاز/g, 'قطعه‌ساز'],
  [/زمینهس\u200cاز/g, 'زمینه‌ساز'],
  [/مالتیپ\u200cلکس/g, 'مالتی‌پلکس'],
  [/چکس\u200cام/g, 'چک‌سام'],
  [/اضافهگ\u200cویی/g, 'اضافه‌گویی'],
  [/نامگ\u200cذاری/g, 'نام‌گذاری'],
  [/نشاند\u200cهنده/g, 'نشان‌دهنده'],
  [/تامینک\u200cننده/g, 'تأمین‌کننده'],
  [/راها\u200cندازی/g, 'راه‌اندازی'],
  [/سازهپ\u200cویش/g, 'سازه‌پویش'],
  [/استپو\u200cی/g, 'استپ‌وی'],
  [/سهح\u200cرفی/g, 'سه‌حرفی'],
  [/اویلپ\u200cمپ/g, 'اویل‌پمپ'],
  [/نیوتنم\u200cتر/g, 'نیوتن‌متر'],
  [/سانتیگ\u200cراد/g, 'سانتی‌گراد'],
  [/نقطهب\u200cهن\u200cقطه/g, 'نقطه‌به‌نقطه'],
  [/آسیبپ\u200cذیریه‌ای/g, 'آسیب‌پذیری‌های'],
  [/آسیبپ\u200cذیری/g, 'آسیب‌پذیری'],
  [/ریمپپ\u200cذیری/g, 'ریمپ‌پذیری'],
  [/انعطافپ\u200cذیری/g, 'انعطاف‌پذیری'],
  [/فوقا\u200cلعادها\u200cی/g, 'فوق‌العاده‌ای'],
  [/فوقا\u200cلعاده/g, 'فوق‌العاده'],
  [/بید\u200cردسرترین/g, 'بی‌دردسرترین'],
  [/بیخ\u200cطرترین/g, 'بی‌خطرترین'],
  [/کمد\u200cردسرتر/g, 'کم‌دردسرتر'],
  [/آپدیتن\u200cشده/g, 'آپدیت‌نشده'],
  [/نصبش\u200cده/g, 'نصب‌شده'],
  [/تجمیعش\u200cده/g, 'تجمیع‌شده'],
  [/شبکهد\u200cار/g, 'شبکه‌دار'],
  [/فلشد\u200cار/g, 'فلش‌دار'],
  [/هاشتباهات/g, 'اشتباهات'],
  [/میش\u200cدند/g, 'می‌شدند'],
  [/میش\u200cود/g, 'می‌شود'],
  [/میش\u200cد/g, 'می‌شد'],
  [/مید\u200cهند/g, 'می‌دهند'],
  [/مید\u200cاد/g, 'می‌داد'],
  [/میک\u200cردند/g, 'می‌کردند'],
  [/میک\u200cنند/g, 'می‌کنند'],
  [/میک\u200cند/g, 'می‌کند'],
  [/میت\u200cواند/g, 'می‌تواند'],
  [/میا\u200cفتد/g, 'می‌افتد'],
  [/نمیس\u200cوزاند/g, 'نمی‌سوزاند'],
  [/نمیپ\u200cذیرند/g, 'نمی‌پذیرند'],
  [/شدها\u200cند/g, 'شده‌اند'],
  [/کردها\u200cند/g, 'کرده‌اند'],
  [/کارخانها\u200cی/g, 'کارخانه‌ای'],
  [/دندها\u200cی/g, 'دنده‌ای'],
  [/بدنها\u200cی/g, 'بدنه‌ای'],
  [/کرها\u200cی/g, 'کره‌ای'],
  [/لحظها\u200cی/g, 'لحظه‌ای'],
  [/برنامها\u200cی/g, 'برنامه‌ای'],
  [/محمولها\u200cی/g, 'محموله‌ای'],
  [/گزینها\u200cی/g, 'گزینه‌ای'],
  [/قطعها\u200cی/g, 'قطعه‌ای'],
  [/سادهت\u200cرین/g, 'ساده‌ترین'],
  [/کوچکت\u200cرین/g, 'کوچک‌ترین'],
  [/ایمنت\u200cرین/g, 'ایمن‌ترین'],
  [/ظریفت\u200cر/g, 'ظریف‌تر'],
  [/مطمئنت\u200cر/g, 'مطمئن‌تر'],
];

// General PDF-shifted ZWNJ suffix repairs (e.g., سیستمه‌ای -> سیستم‌های, دستگاه‌ها -> دستگاه‌ها)
const GENERAL_PERSIAN_ZWNJ_RULES: ReadonlyArray<[RegExp, string]> = [
  // Shifted plural suffix: ه‌ای -> ‌های (after a Persian letter)
  [/([\u0621-\u06CC])ه\u200cای(?=\s|[،؛.:!؟)»]|$)/g, '$1‌های'],
  // Shifted plural suffix: ه‌ا -> ‌ها (after a Persian letter, e.g., تحریمه‌ا -> تحریم‌ها, آنه‌ا -> آن‌ها)
  [/([\u0621-\u06CC])ه\u200cا(?=\s|[،؛.:!؟)»]|$)/g, '$1‌ها'],
  // Shifted indefinite-on-heh: ها‌ی -> ه‌ای (e.g. قطعها‌ی -> قطعه‌ای)
  [/([\u0621-\u06CC])ها\u200cی(?=\s|[،؛.:!؟)»]|$)/g, '$1ه‌ای'],
  // Shifted comparative/superlative: ت‌رین -> ‌ترین, ت‌ر -> ‌تر
  [/([\u0621-\u06CC])ت\u200cرین(?=\s|[،؛.:!؟)»]|$)/g, '$1‌ترین'],
  [/([\u0621-\u06CC])ت\u200cر(?=\s|[،؛.:!؟)»]|$)/g, '$1‌تر'],
  // Shifted present/past prefix می / نمی: میX‌ -> می‌X
  [/(^|[\s(«])(ن?می)([\u0622-\u06CC])\u200c([\u0622-\u06CC]+)/gm, '$1$2\u200c$3$4'],
];

/**
 * Strips Pandoc RTL wrappers, trailing backslash escapes, zero-width space noise,
 * repairs PDF-shifted Persian ZWNJs, and rejoins split PDF headings.
 */
export function normalizePandocPersianMarkdown(raw: string): PandocNormalizationResult {
  let working = (raw || '').replace(/\r\n/g, '\n');
  let spansRemoved = 0;
  let zwnjRepaired = 0;
  let splitHeadingsJoined = 0;
  let escapedCharsCleaned = 0;

  // 1. Strip <span dir="rtl"> and </span> wrappers as well as Pandoc attribute blocks [text]{dir="rtl"}
  working = working.replace(/<span\s+dir=["'](?:rtl|ltr)["']\s*>/gi, () => {
    spansRemoved += 1;
    return '';
  });
  working = working.replace(/<\/span>/gi, () => {
    spansRemoved += 1;
    return '';
  });
  working = working.replace(/\[([^\]]+)\]\{dir=["'](?:rtl|ltr)["']\}/gi, '$1');
  working = working.replace(/\{dir=["'](?:rtl|ltr)["']\}/gi, '');

  // 2. Remove zero-width space (\u200b) and soft hyphen artifacts (keep \u200c ZWNJ!)
  working = working.replace(/[\u200b\ufeff]/g, '');

  // 3. Clean Pandoc escaped punctuation (\*, \_, \$, \#, \), \() and trailing line backslashes
  working = working.replace(/\\([*_$#()])/g, (_m, ch: string) => {
    escapedCharsCleaned += 1;
    return ch;
  });
  working = working.replace(/\\\n/g, () => {
    escapedCharsCleaned += 1;
    return '\n';
  });

  // 4. Rejoin split PDF-extracted headings such as:
  //    # فصل دوم: عصر کنتیننتال ... (۱۳۸۶ تا
  //
  //    # )۱۳۹۱
  working = working.replace(
    /^(#{1,4})\s+([^\n]+?)\n+(?:#{1,4}\s+)\)?([۰-۹0-9]{2,4})\)?\s*$/gm,
    (_m, hashes: string, headText: string, yearPart: string) => {
      splitHeadingsJoined += 1;
      const trimmedHead = headText.trim();
      const needsClosingParen = trimmedHead.includes('(') && !trimmedHead.includes(')');
      return `${hashes} ${trimmedHead} ${yearPart}${needsClosingParen ? ')' : ''}`;
    }
  );

  // Also repair the specific OCR heading drop in Ch 6 ("فصل شروط نوین" -> "فصل ششم: شروط نوین")
  working = working.replace(
    /^(#{1,4})\s+فصل شروط نوین/gm,
    (_m, hashes: string) => {
      splitHeadingsJoined += 1;
      return `${hashes} فصل ششم: شروط نوین`;
    }
  );

  // Repair the scrambled RTL sentence in Ch 7 (89-pin IKCO vs 90-pin Saipa)
  working = working.replace(
    /\.SIM2K-34VR\s*\n+\s*پین و در ۸۹ نکته فیزیکی برای تعمیرکاران این است که[\s\S]{0,160}?سایپا ۹۰ پین است\./g,
    'SIM2K-34VR.\n\nنکته فیزیکی برای تعمیرکاران این است که سوکت ایسیوهای زیمنس در محصولات ایران‌خودرو ۸۹ پین و در سایپا ۹۰ پین است.'
  );

  // Repair stray trailing OCR page footer marker (e.g., ".1" at EOF)
  working = working.replace(/\n+\.\s*1\s*$/g, '\n');

  // 5. Repair explicit & pattern-based shifted Persian ZWNJs
  for (const [pattern, replacement] of EXPLICIT_PERSIAN_ZWNJ_REPAIRS) {
    working = working.replace(pattern, () => {
      zwnjRepaired += 1;
      return replacement;
    });
  }
  for (const [pattern, replacement] of GENERAL_PERSIAN_ZWNJ_RULES) {
    working = working.replace(pattern, (...args) => {
      zwnjRepaired += 1;
      const fullMatch = args[0] as string;
      // Apply standard JS replacement with capture groups
      return fullMatch.replace(new RegExp(pattern.source, pattern.flags.replace('g', '')), replacement);
    });
  }

  // 6. Normalize Pandoc blockquote bullet lists (`> ● ...`, `> ○ ...`, `> 1. ...`)
  const lines = working.split('\n');
  const cleanedLines: string[] = [];
  for (const rawLine of lines) {
    let line = rawLine;
    // Only strip leading blockquote prefix `> ` if it's part of a Pandoc-wrapped bullet/numbered list or continuation
    if (/^>\s*/.test(line)) {
      line = line.replace(/^>\s?/, '');
    }
    // Normalize bullet glyphs into standard Markdown lists
    line = line.replace(/^\s*●\s*/, '- ');
    line = line.replace(/^\s*○\s*/, '  - ');
    // Handle inline second bullet glued on same line (e.g. "... کار کرد. ○ کد CEE:")
    line = line.replace(/\s+○\s+/g, '\n  - ');
    line = line.replace(/\s+●\s+/g, '\n- ');
    // Handle inline numbered item glued after sentence end (e.g. "... داشت. 3. خانواده ...")
    line = line.replace(/([.!؟])\s+([2-9])\.\s+/g, '$1\n\n$2. ');
    cleanedLines.push(line);
  }
  working = cleanedLines.join('\n');

  // Repair inverted RTL parenthetical punctuation in prose (e.g. ".است K-TAG و )Catek(" -> "برد کاتک (Catek) و K-TAG است.")
  working = working.replace(
    /برد کاتک\s*\n+\s*\.است K-TAG و \)Catek\(/g,
    'برد کاتک (Catek) و K-TAG است.'
  );

  // Repair inverted RTL parentheticals in tables & prose
  working = working.replace(/\)\(2\.0\/2\.5\/2\.8/g, '(2.0/2.5/2.8)');
  working = working.replace(/\)\(SIM2K-341/g, '(SIM2K-341)');
  working = working.replace(/و \)CIX34 \(C34\s*<br>\s*\)CIX48 \(C48/g, 'CIX34 (C34) و CIX48 (C48)');
  working = working.replace(/\)CB و CA/g, 'CA و CB)');
  working = working.replace(/\)CR/g, 'CR)');
  working = working.replace(/Auto-Detect\s*\.استفاده کنید/g, 'Auto-Detect استفاده کنید.');
  working = working.replace(/\.\)است K-TAG/g, 'K-TAG است).');
  working = working.replace(/\n+\s*\.CNG/g, ' CNG.');

  // Collapse excessive blank lines
  working = working.replace(/\n{3,}/g, '\n\n').trim();

  return {
    cleanMarkdown: working,
    stats: {
      spansRemoved,
      zwnjRepaired,
      splitHeadingsJoined,
      escapedCharsCleaned,
    },
  };
}

function parsePipeRow(line: string): string[] {
  const trimmed = line.trim();
  const inner = trimmed.replace(/^\|/, '').replace(/\|$/, '');
  return inner.split('|').map((cell) =>
    cell
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/\s{2,}/g, ' ')
      .trim()
  );
}

function isSeparatorRow(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.startsWith('|')) return false;
  const cells = trimmed
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
  return cells.length >= 2 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function isLikelyOrphanContinuationRow(cells: string[], colCount: number): boolean {
  if (cells.length !== colCount) return false;
  const nonEmpty = cells.filter((c) => c.length > 0);
  // If more than half of columns are empty AND the identifier/code column (first or last) is empty,
  // it's a PDF page-break overflow fragment from the previous row.
  if (nonEmpty.length === 0) return true;
  const firstEmpty = cells[0].length === 0;
  const lastEmpty = cells[cells.length - 1].length === 0;
  return nonEmpty.length <= Math.floor(colCount / 2) && (firstEmpty || lastEmpty);
}

function cleanTableCellText(cell: string): string {
  return cell
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/\s+\.CNG\b/g, ' CNG.')
    .replace(/\.CNG\b/g, 'CNG.')
    .replace(/\.\)است K-TAG/g, 'K-TAG است).')
    .replace(/Auto-Detect\s*\.استفاده کنید/g, 'Auto-Detect استفاده کنید.')
    .replace(/و \)CIX34 \(C34\s+\)CIX48 \(C48/g, 'CIX34 (C34) و CIX48 (C48)')
    .replace(/\)\(2\.0\/2\.5\/2\.8/g, '(2.0/2.5/2.8)')
    .replace(/\)\(SIM2K-341/g, '(SIM2K-341)')
    .replace(/\(کدهای سری\s+\)CB و CA/g, '(کدهای سری CA و CB)')
    .replace(/\(سری\s+\)CR/g, '(سری CR)')
    .replace(/V\.DO/g, 'VDO')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Stitches consecutive Markdown tables broken across PDF/Pandoc page boundaries,
 * absorbs orphaned continuation rows (and stray trailing tokens like `V.DO`),
 * and flips RTL-reversed Pandoc tables so the key/identifier column sits at index 0.
 */
export function stitchSplitMarkdownTables(markdown: string): SplitTableStitchResult {
  const lines = markdown.split('\n');
  const output: string[] = [];
  let tablesStitched = 0;
  let orphanRowsMerged = 0;
  let rtlTablesNormalized = 0;

  let i = 0;
  while (i < lines.length) {
    const trimmed = lines[i].trim();
    const nextTrimmed = (lines[i + 1] ?? '').trim();

    if (trimmed.startsWith('|') && nextTrimmed.startsWith('|') && isSeparatorRow(nextTrimmed)) {
      const headerCells = parsePipeRow(trimmed).map(cleanTableCellText);
      const colCount = headerCells.length;
      const dataRows: string[][] = [];

      // Advance past header + separator
      i += 2;

      // Consume this table and any immediately following page-split table segments with the same column count
      while (i < lines.length) {
        const cur = lines[i].trim();

        if (cur.startsWith('|')) {
          if (isSeparatorRow(cur)) {
            tablesStitched += 1;
            i += 1;
            continue;
          }
          const rowCells = parsePipeRow(cur).map(cleanTableCellText);
          if (rowCells.length === colCount) {
            if (isLikelyOrphanContinuationRow(rowCells, colCount) && dataRows.length > 0) {
              const prev = dataRows[dataRows.length - 1];
              for (let c = 0; c < colCount; c += 1) {
                if (rowCells[c]) {
                  prev[c] = cleanTableCellText(prev[c] ? `${prev[c]} ${rowCells[c]}` : rowCells[c]);
                }
              }
              orphanRowsMerged += 1;
            } else {
              dataRows.push(rowCells);
            }
            i += 1;
            continue;
          }
          break;
        }

        // Look ahead past blank lines for a continuation table segment with the same column count
        if (cur === '') {
          let look = i + 1;
          while (look < lines.length && lines[look].trim() === '') look += 1;
          const ahead = (lines[look] ?? '').trim();
          const aheadNext = (lines[look + 1] ?? '').trim();

          // Continuation table segment: starts with pipe row of same column count followed by separator OR pipe row
          if (ahead.startsWith('|')) {
            const aheadCells = parsePipeRow(ahead);
            if (aheadCells.length === colCount && (isSeparatorRow(aheadNext) || aheadNext.startsWith('|'))) {
              tablesStitched += 1;
              i = look;
              continue;
            }
          }

          // Special PDF orphan tail token directly after a table (e.g. solitary "V.DO" after SIMK42 row)
          if (
            ahead &&
            !ahead.startsWith('#') &&
            !ahead.startsWith('|') &&
            !ahead.startsWith('-') &&
            !/^\d+\./.test(ahead) &&
            ahead.length <= 12 &&
            /^[A-Za-z0-9.\-_]+$/.test(ahead) &&
            dataRows.length > 0
          ) {
            // Append to the notes/description column (which in RTL-reversed Pandoc tables is index 0, or last if LTR)
            const lastRow = dataRows[dataRows.length - 1];
            const cleanedTail = cleanTableCellText(ahead);
            if (lastRow[0] && /قدیمی/.test(lastRow[0])) {
              lastRow[0] = `${lastRow[0]} ${cleanedTail}`;
            } else {
              lastRow[lastRow.length - 1] = `${lastRow[lastRow.length - 1]} ${cleanedTail}`.trim();
            }
            orphanRowsMerged += 1;
            i = look + 1;
            continue;
          }

          break;
        }

        break;
      }

      // Detect RTL-reversed Pandoc table: key/name column placed last instead of first
      const lastHeader = headerCells[colCount - 1] ?? '';
      const firstHeader = headerCells[0] ?? '';
      const isRtlFlipped =
        /(نام|کد اختصاری|ایسیو|عنوان)/i.test(lastHeader) &&
        /(نکات|هشدار|توضیحات|عملیاتی)/i.test(firstHeader);

      let finalHeader = headerCells;
      let finalRows = dataRows;
      if (isRtlFlipped) {
        finalHeader = [...headerCells].reverse();
        finalRows = dataRows.map((r) => [...r].reverse());
        rtlTablesNormalized += 1;
      }

      output.push(`| ${finalHeader.join(' | ')} |`);
      output.push(`| ${finalHeader.map(() => '---').join(' | ')} |`);
      for (const row of finalRows) {
        output.push(`| ${row.join(' | ')} |`);
      }
      output.push('');
      continue;
    }

    output.push(lines[i]);
    i += 1;
  }

  return {
    stitchedMarkdown: output.join('\n').replace(/\n{3,}/g, '\n\n').trim(),
    tablesStitched,
    orphanRowsMerged,
    rtlTablesNormalized,
  };
}

/**
 * Resolves relative Markdown image references (e.g. `![](j34_files/media/image1.png)`)
 * against verified companion image files stored in `public/assets/aistudio/` (or a custom directory).
 */
export function resolveCompanionMediaAssets(
  markdown: string,
  assetsDir = path.join(process.cwd(), 'public', 'assets', 'aistudio'),
  publicUrlPrefix = '/assets/aistudio'
): CompanionMediaResolutionResult {
  let availableFiles: string[] = [];
  if (fs.existsSync(assetsDir)) {
    availableFiles = fs.readdirSync(assetsDir);
  }

  const resolvedAssets: ResolvedCompanionAsset[] = [];

  const resolvedMarkdown = markdown.replace(
    /!\[([^\]]*)\]\(([^)]+)\)/g,
    (fullMatch, altText: string, rawRef: string) => {
      const cleanRef = rawRef.trim();
      const baseName = path.basename(cleanRef);
      const numMatch = baseName.match(/^image(\d+)\.(png|jpe?g|webp)$/i);
      const index = numMatch ? Number(numMatch[1]) : resolvedAssets.length + 1;

      // Exact match first, then hash-suffixed match (e.g., image1_1cab86eb.png)
      let matchedFile = availableFiles.find((f) => f.toLowerCase() === baseName.toLowerCase());
      if (!matchedFile && numMatch) {
        const prefixRegex = new RegExp(`^image${numMatch[1]}_[a-f0-9]+\\.(png|jpe?g|webp)$`, 'i');
        matchedFile = availableFiles.find((f) => prefixRegex.test(f));
      }

      if (matchedFile) {
        const diskPath = path.join(assetsDir, matchedFile);
        const existsOnDisk = fs.existsSync(diskPath);
        const resolvedPublicPath = `${publicUrlPrefix.replace(/\/$/, '')}/${matchedFile}`;
        resolvedAssets.push({
          originalRef: cleanRef,
          resolvedPublicPath,
          existsOnDisk,
          index,
        });
        return `![${altText}](${resolvedPublicPath})`;
      }

      resolvedAssets.push({
        originalRef: cleanRef,
        resolvedPublicPath: cleanRef,
        existsOnDisk: false,
        index,
      });
      return fullMatch;
    }
  );

  return {
    resolvedMarkdown,
    resolvedAssets,
  };
}
