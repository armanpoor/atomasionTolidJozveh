/**
 * Stage 1 Deterministic Ingest Engine:
 * - MinerU / Docling pre-extracted Markdown detection (pass-through without destructive re-parsing)
 * - Auto-domain detection (`ecu_winols` vs `general_persian_technical`)
 * - Atomic Figure (`[[FIG_xxx]]`) & Table (`[[TBL_xxx]]`) locking
 * - Deterministic source span numbering (`S_001` .. `S_n`) with file & page metadata
 * - Heavy formula/table PDF page detection & Text-vs-Vision Dual-Read Diff
 */

import type {
  LockedFigureAsset,
  LockedTableAsset,
  SourceSpan,
  ValidationDomain,
  VisualDiffDiscrepancy,
} from './types.ts';

export interface Stage1InputFile {
  fileId: string;
  fileName: string;
  text: string;
  pageTexts?: string[];
  extractedImages?: Array<{
    caption?: string;
    pageNumber?: number;
    imageBase64?: string;
    mimeType?: 'image/png' | 'image/jpeg' | 'image/webp' | 'image/svg+xml';
  }>;
}

export interface Stage1ExtractionResult {
  detectedDomain: ValidationDomain;
  mineruDoclingDetectedFiles: string[];
  sourceSpans: SourceSpan[];
  nonEmptySpanCount: number;
  lockedFigures: LockedFigureAsset[];
  lockedTables: LockedTableAsset[];
  heavyPdfPagesByFile: Record<string, number[]>;
}

const MINERU_DOCLING_MARKERS = [
  /<!--\s*(?:mineru|docling|magic-pdf)/i,
  /generated\s+by\s+(?:mineru|docling|magic-pdf)/i,
  /!\[[^\]]*\]\((?:\.?\/)?images\/[a-f0-9_-]{6,}\.(?:png|jpe?g|webp)\)/i,
  /\$\$(?:[\s\S]{10,}?)\$\$/m,
];

/**
 * Detects whether an uploaded Markdown file was already extracted by MinerU or Docling
 * so we preserve its structure cleanly without destructive re-OCR or layout stripping.
 */
export function detectMinerUOrDoclingMarkdown(text: string, fileName: string): boolean {
  const ext = fileName.toLowerCase().trim();
  if (!ext.endsWith('.md') && !ext.endsWith('.markdown')) {
    return false;
  }
  let hits = 0;
  for (const rx of MINERU_DOCLING_MARKERS) {
    if (rx.test(text)) hits++;
  }
  if (/<!--\s*(?:mineru|docling|magic-pdf)/i.test(text) || /generated\s+by\s+(?:mineru|docling)/i.test(text)) {
    return true;
  }
  // Has MinerU image directory conventions + structured LaTeX/tables
  const hasImageDir = /!\[[^\]]*\]\((?:\.?\/)?images\/[^)]+\)/i.test(text);
  const hasMdTable = /^\|.+\|\s*\n\|\s*[-:| ]+\|/m.test(text);
  return hits >= 2 || (hasImageDir && hasMdTable);
}

const ECU_SIGNAL_RX =
  /\b(?:winols|damos|a2l|ecu|edc1[567]|me7\.?\d*|med17|sim2k|sagem|valeo|dtc|p0[0-9a-f]{3}|hex\s*dump|checksum|immobilizer|immo|afr|lambda|knock|boost|wastegate|maf|map\s*sensor|eeprom|obd)\b|(?:آوانس\s*جرقه|انژکتور|ایسیو|توربوشارژ|پاشش\s*سوخت|ناک\s*سنسور|نقشه\s*کالیبراسیون|دامپ\s*هگز|میل[‌ ]?لنگ)/gi;

const GENERAL_SCIENTIFIC_SIGNAL_RX =
  /\b(?:algorithm|matrix|eigenvalue|differential|integral|theorem|proof|lemma|entropy|thermodynamics|quantum|circuit|transistor|mosfet|capacitor|inductor|fft|fourier|laplace|neural|gradient|regression|protein|enzyme|genome|polymer|catalyst|syntax|compiler)\b|(?:قضیه|اثبات|ماتریس|مشتق|انتگرال|الگوریتم|آنتروپی|ترمودینامیک|ترانزیستور|خازن|القاگر|تبدیل\s*فوریه|شبکه\s*عصبی|گرادیان|آنزیم|مولکول|واکنش\s*شیمیایی|تابع|بازه|معادله\s*دیفرانسیل|نورون|سیستم\s*کنترلی|مدار\s*منطقی)/gi;

/**
 * Automatically identifies whether the corpus belongs to ECU/WinOLS calibration
 * or general Persian scientific/engineering literature.
 */
export function detectDomainFromCorpus(text: string): ValidationDomain {
  const sample = (text || '').slice(0, 60_000);
  const ecuMatches = sample.match(ECU_SIGNAL_RX) || [];
  const generalMatches = sample.match(GENERAL_SCIENTIFIC_SIGNAL_RX) || [];
  if (ecuMatches.length >= 4 && ecuMatches.length >= generalMatches.length) {
    return 'ecu_winols';
  }
  return 'general_persian_technical';
}

function parseMarkdownTableBlock(rawBlock: string): { headers: string[]; rows: string[][] } | null {
  const lines = rawBlock
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.startsWith('|') && l.includes('|'));
  if (lines.length < 2) return null;

  const splitRow = (line: string): string[] => {
    const trimmed = line.replace(/^\|/, '').replace(/\|$/, '');
    return trimmed.split('|').map((c) => c.trim());
  };

  const headers = splitRow(lines[0]);
  if (headers.length === 0) return null;

  const isSeparator = (line: string) => /^\|?\s*[:\-]+\s*(?:\|\s*[:\-]+\s*)+\|?$/.test(line);
  const startRowIdx = isSeparator(lines[1]) ? 2 : 1;
  const rows: string[][] = [];
  for (let i = startRowIdx; i < lines.length; i++) {
    if (isSeparator(lines[i])) continue;
    const cells = splitRow(lines[i]);
    if (cells.length > 0) {
      while (cells.length < headers.length) cells.push('');
      rows.push(cells.slice(0, headers.length));
    }
  }
  return { headers, rows };
}

function splitLinesPreservingBlocks(text: string): string[] {
  return String(text || '').replace(/\r\n/g, '\n').split('\n');
}

/**
 * Extracts and locks every table (`[[TBL_001]]`) and figure/image (`[[FIG_001]]`),
 * then splits all remaining content into deterministically numbered spans `S_001` .. `S_n`.
 */
export function buildDeterministicSourceSpansAndLocks(
  files: Stage1InputFile[]
): Stage1ExtractionResult {
  const lockedFigures: LockedFigureAsset[] = [];
  const lockedTables: LockedTableAsset[] = [];
  const sourceSpans: SourceSpan[] = [];
  const mineruDoclingDetectedFiles: string[] = [];
  const heavyPdfPagesByFile: Record<string, number[]> = {};

  let figSeq = 1;
  let tblSeq = 1;
  let spanSeq = 1;
  let combinedCorpusSample = '';

  for (const file of files) {
    combinedCorpusSample += '\n' + file.text.slice(0, 15_000);
    if (detectMinerUOrDoclingMarkdown(file.text, file.fileName)) {
      mineruDoclingDetectedFiles.push(file.fileName);
    }

    if (Array.isArray(file.pageTexts) && file.pageTexts.length > 0) {
      heavyPdfPagesByFile[file.fileName] = detectHeavyFormulaOrTablePdfPages(file.pageTexts);
    }

    // Track pre-extracted binary images (e.g. DOCX embedded media or PDF images)
    const preExtractedByPage = new Map<number, typeof file.extractedImages>();
    if (Array.isArray(file.extractedImages)) {
      for (const img of file.extractedImages) {
        const pg = img.pageNumber || 0;
        const arr = preExtractedByPage.get(pg) || [];
        arr.push(img);
        preExtractedByPage.set(pg, arr);
      }
    }

    const pagesToProcess: Array<{ pageNumber?: number; text: string }> =
      Array.isArray(file.pageTexts) && file.pageTexts.length > 0
        ? file.pageTexts.map((t, idx) => ({ pageNumber: idx + 1, text: t }))
        : [{ pageNumber: undefined, text: file.text }];

    // If extractedImages exist without explicit markdown markers, append them deterministically
    const consumedPreExtracted = new Set<string>();

    for (const page of pagesToProcess) {
      const lines = splitLinesPreservingBlocks(page.text);
      const processedLines: Array<{ lineNum: number; text: string; tokens: string[] }> = [];

      let i = 0;
      while (i < lines.length) {
        const line = lines[i];
        const trimmed = line.trim();

        // 1) Detect Markdown pipe tables
        if (
          trimmed.startsWith('|') &&
          i + 1 < lines.length &&
          /^\|?\s*[:\-]+\s*(?:\|\s*[:\-]+\s*)+\|?$/.test(lines[i + 1].trim())
        ) {
          const tableLines: string[] = [line];
          let j = i + 1;
          while (j < lines.length && lines[j].trim().startsWith('|')) {
            tableLines.push(lines[j]);
            j++;
          }
          const rawMarkdown = tableLines.join('\n');
          const parsed = parseMarkdownTableBlock(rawMarkdown);
          if (parsed) {
            const assetId = `TBL_${String(tblSeq++).padStart(3, '0')}`;
            const token = `[[${assetId}]]`;
            const prevLine = i > 0 ? lines[i - 1].trim() : '';
            const caption = /^(?:جدول|Table|جدول\s+\d+)/i.test(prevLine)
              ? prevLine
              : `جدول استخراج‌شده از ${file.fileName}${page.pageNumber ? ` (صفحه ${page.pageNumber})` : ''}`;

            lockedTables.push({
              token,
              assetId,
              sourceFileId: file.fileId,
              fileName: file.fileName,
              pageNumber: page.pageNumber,
              caption,
              headers: parsed.headers,
              rows: parsed.rows,
              rawMarkdown,
            });
            processedLines.push({
              lineNum: i + 1,
              text: `${token} (${caption})`,
              tokens: [token],
            });
            i = j;
            continue;
          }
        }

        // 2) Detect Markdown images ![alt](url) or explicit [[IMAGE:...]] / [شکل ...] markers
        const mdImageMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)]+)\)(.*)$/);
        const legacyImageMatch = trimmed.match(
          /^\[\[(?:IMAGE|FIG)\s*:\s*([^\]]+)\]\]$/i
        );
        const captionOnlyFigureMatch =
          !mdImageMatch &&
          !legacyImageMatch &&
          trimmed.length <= 240 &&
          /^(?:شکل|تصویر|نمودار|Figure|Fig\.?)\s*[۰-۹0-9]+(?:\.[۰-۹0-9]+)?\s*[:\-–]/i.test(
            trimmed
          );

        if (mdImageMatch || legacyImageMatch || captionOnlyFigureMatch) {
          const assetId = `FIG_${String(figSeq++).padStart(3, '0')}`;
          const token = `[[${assetId}]]`;
          let caption = '';
          if (mdImageMatch) {
            caption =
              (mdImageMatch[1] || '').trim() ||
              `تصویر استخراج‌شده (${mdImageMatch[2].trim()})`;
          } else if (legacyImageMatch) {
            caption = legacyImageMatch[1].trim();
          } else {
            caption = trimmed;
          }

          // Attach any matching extracted binary image on this page (or whole-file fallback when pageTexts wasn't split)
          let availableImg:
            | {
                caption?: string;
                pageNumber?: number;
                imageBase64?: string;
                mimeType?: 'image/png' | 'image/jpeg' | 'image/webp' | 'image/svg+xml';
              }
            | undefined;
          const targetPageKey = page.pageNumber || 0;
          const pageImgs = preExtractedByPage.get(targetPageKey) || [];
          const pageMatchIdx = pageImgs.findIndex(
            (_, idx) => !consumedPreExtracted.has(`${targetPageKey}:${idx}`)
          );
          if (pageMatchIdx >= 0) {
            availableImg = pageImgs[pageMatchIdx];
            consumedPreExtracted.add(`${targetPageKey}:${pageMatchIdx}`);
          } else if (page.pageNumber === undefined && Array.isArray(file.extractedImages)) {
            const globalIdx = file.extractedImages.findIndex(
              (img) =>
                !consumedPreExtracted.has(`${img.pageNumber || 0}:${(preExtractedByPage.get(img.pageNumber || 0) || []).indexOf(img)}`)
            );
            if (globalIdx >= 0) {
              availableImg = file.extractedImages[globalIdx];
              const pKey = availableImg.pageNumber || 0;
              const pIdx = (preExtractedByPage.get(pKey) || []).indexOf(availableImg);
              consumedPreExtracted.add(`${pKey}:${pIdx}`);
            }
          }

          lockedFigures.push({
            token,
            assetId,
            sourceFileId: file.fileId,
            fileName: file.fileName,
            pageNumber: page.pageNumber ?? availableImg?.pageNumber,
            caption,
            imageBase64: availableImg?.imageBase64,
            mimeType: availableImg?.mimeType,
          });

          processedLines.push({
            lineNum: i + 1,
            text: `${token} (${caption})`,
            tokens: [token],
          });
          i++;
          continue;
        }

        processedLines.push({
          lineNum: i + 1,
          text: line,
          tokens: [],
        });
        i++;
      }

      // Attach any unconsumed binary images on this file/page (if no text caption marker matched them)
      const unconsumedPageImgs = (preExtractedByPage.get(page.pageNumber || 0) || []).filter(
        (_, idx) => !consumedPreExtracted.has(`${page.pageNumber || 0}:${idx}`)
      );
      for (const extraImg of unconsumedPageImgs) {
        const assetId = `FIG_${String(figSeq++).padStart(3, '0')}`;
        const token = `[[${assetId}]]`;
        const caption =
          extraImg.caption?.trim() ||
          `تصویر استخراج‌شده از ${file.fileName}${page.pageNumber ? ` (صفحه ${page.pageNumber})` : ''}`;
        lockedFigures.push({
          token,
          assetId,
          sourceFileId: file.fileId,
          fileName: file.fileName,
          pageNumber: page.pageNumber,
          caption,
          imageBase64: extraImg.imageBase64,
          mimeType: extraImg.mimeType,
        });
        processedLines.push({
          lineNum: processedLines.length + 1,
          text: `${token} (${caption})`,
          tokens: [token],
        });
      }

      // Group processed lines into logical spans S_001..S_n (~1-4 sentences / atomic blocks, max ~450 chars)
      let bufferLines: typeof processedLines = [];
      const flushBuffer = () => {
        if (bufferLines.length === 0) return;
        const joinedText = bufferLines
          .map((l) => l.text)
          .join('\n')
          .trim();
        if (!joinedText) {
          bufferLines = [];
          return;
        }
        const spanId = `S_${String(spanSeq++).padStart(3, '0')}`;
        const tokenRefs = Array.from(
          new Set(bufferLines.flatMap((l) => l.tokens))
        );
        sourceSpans.push({
          spanId,
          sourceFileId: file.fileId,
          fileName: file.fileName,
          pageNumber: page.pageNumber,
          lineStart: bufferLines[0].lineNum,
          lineEnd: bufferLines[bufferLines.length - 1].lineNum,
          text: joinedText,
          isEmpty: false,
          lockedTokenRefs: tokenRefs,
        });
        bufferLines = [];
      };

      for (const item of processedLines) {
        const t = item.text.trim();
        if (!t) {
          flushBuffer();
          continue;
        }

        const isHeading = /^#{1,6}\s+/.test(t);
        const isLockedLine = item.tokens.length > 0;
        const currentLen = bufferLines.reduce((sum, x) => sum + x.text.length, 0);

        if (isHeading && bufferLines.length > 0) {
          flushBuffer();
          bufferLines.push(item);
          flushBuffer();
          continue;
        }

        if (isLockedLine && currentLen > 120) {
          flushBuffer();
        }

        bufferLines.push(item);

        // Flush on sentence/paragraph boundaries when buffer is informative enough
        if (currentLen + t.length >= 380 || isHeading) {
          flushBuffer();
        }
      }
      flushBuffer();
    }

    // Also consume file-level binary images if file had pageTexts undefined and images had pageNumber > 0
    if (Array.isArray(file.extractedImages)) {
      for (let idx = 0; idx < file.extractedImages.length; idx++) {
        const extraImg = file.extractedImages[idx];
        const key = `${extraImg.pageNumber || 0}:${idx}`;
        if (consumedPreExtracted.has(key)) continue;
        // Only add if pageNumber wasn't processed inside pagesToProcess
        const pageProcessed = pagesToProcess.some(
          (p) => (p.pageNumber || 0) === (extraImg.pageNumber || 0)
        );
        if (pageProcessed) continue;
        const assetId = `FIG_${String(figSeq++).padStart(3, '0')}`;
        const token = `[[${assetId}]]`;
        const caption =
          extraImg.caption?.trim() ||
          `تصویر استخراج‌شده از ${file.fileName}${extraImg.pageNumber ? ` (صفحه ${extraImg.pageNumber})` : ''}`;
        lockedFigures.push({
          token,
          assetId,
          sourceFileId: file.fileId,
          fileName: file.fileName,
          pageNumber: extraImg.pageNumber,
          caption,
          imageBase64: extraImg.imageBase64,
          mimeType: extraImg.mimeType,
        });
        const spanId = `S_${String(spanSeq++).padStart(3, '0')}`;
        sourceSpans.push({
          spanId,
          sourceFileId: file.fileId,
          fileName: file.fileName,
          pageNumber: extraImg.pageNumber,
          lineStart: 1,
          lineEnd: 1,
          text: `${token} (${caption})`,
          isEmpty: false,
          lockedTokenRefs: [token],
        });
      }
    }
  }

  return {
    detectedDomain: detectDomainFromCorpus(combinedCorpusSample),
    mineruDoclingDetectedFiles,
    sourceSpans,
    nonEmptySpanCount: sourceSpans.filter((s) => !s.isEmpty && s.text.trim().length > 0).length,
    lockedFigures,
    lockedTables,
    heavyPdfPagesByFile,
  };
}

/**
 * Identifies 1-based PDF page numbers likely containing formulas, dense tables,
 * mixed Persian+Math layouts, or low-text scanned content requiring Gemini Vision Dual-Read.
 */
export function detectHeavyFormulaOrTablePdfPages(pageTexts: string[]): number[] {
  const heavyPages: number[] = [];
  for (let i = 0; i < pageTexts.length; i++) {
    const pageNum = i + 1;
    const raw = pageTexts[i] || '';
    const trimmed = raw.trim();

    // Scanned or almost unreadable OCR page
    if (trimmed.length > 0 && trimmed.length < 110) {
      heavyPages.push(pageNum);
      continue;
    }

    const mathHits = (
      trimmed.match(/[=∑∫√±≥≤∂∇≈×÷]|\\(?:frac|sum|int|sqrt|alpha|beta|lambda|eta|tau|omega)|\^\{?[0-9a-zA-Z-]+\}?/g) ||
      []
    ).length;

    const lines = trimmed.split(/\r?\n/);
    const tabularLines = lines.filter(
      (l) => /\|.*\|/.test(l) || /\S+\s{3,}\S+\s{3,}\S+/.test(l) || /\t.*\t/.test(l)
    ).length;

    const hasPersian = /[\u0600-\u06FF]/.test(trimmed);
    const latinMathRuns = (trimmed.match(/[A-Za-z_]{1,10}\s*[=+\-*/^]\s*[A-Za-z0-9_.()]+/g) || [])
      .length;

    if (
      mathHits >= 4 ||
      tabularLines >= 3 ||
      (hasPersian && (mathHits >= 2 || latinMathRuns >= 2))
    ) {
      heavyPages.push(pageNum);
    }
  }
  return heavyPages;
}

function extractFormulaTokens(text: string): string[] {
  const formulas = new Set<string>();
  const matches =
    text.match(
      /[A-Za-z\u0370-\u03FF][A-Za-z0-9_\u0370-\u03FF]*\s*=\s*[^\n,;؛.]{2,60}/g
    ) || [];
  for (const m of matches) {
    formulas.add(m.replace(/\s+/g, ' ').trim());
  }
  return Array.from(formulas);
}

function extractNumericSignature(text: string): Set<string> {
  const out = new Set<string>();
  const matches = text.match(/[-+]?\d+(?:[.,]\d+)?/g) || [];
  for (const m of matches) {
    out.add(m.replace(',', '.'));
  }
  return out;
}

function countTableRowsApprox(text: string): number {
  return text
    .split(/\r?\n/)
    .filter((l) => /^\|.*\|$/.test(l.trim()) && !/^\|[\s:\-|]+\|$/.test(l.trim())).length;
}

/**
 * Deterministic Dual-Read Diff comparing `unpdf` text extraction vs Gemini Vision page reading
 * on formula/table-heavy PDF pages. Flags discrepancies for HITL verification.
 */
export function computeTextVsVisionDiff(params: {
  fileName: string;
  pageNumber: number;
  textPage: string;
  visionPage: string;
}): VisualDiffDiscrepancy[] {
  const { fileName, pageNumber, textPage, visionPage } = params;
  const diffs: VisualDiffDiscrepancy[] = [];

  const textClean = (textPage || '').trim();
  const visionClean = (visionPage || '').trim();
  if (!visionClean) return diffs;

  // 1. OCR missing/broken on scanned or corrupted text layer
  if (textClean.length < 100 && visionClean.length >= 120) {
    diffs.push({
      id: `vdiff-${fileName}-p${pageNumber}-ocr`,
      fileName,
      pageNumber,
      kind: 'ocr_mismatch',
      textExtractExcerpt: textClean.slice(0, 260) || '(متن قابل استخراج با unpdf بسیار ناچیز است)',
      visionExtractExcerpt: visionClean.slice(0, 420),
      severity: 'high',
      status: 'open',
    });
    return diffs;
  }

  // 2. Formula discrepancy
  const textFormulas = extractFormulaTokens(textClean);
  const visionFormulas = extractFormulaTokens(visionClean);
  const visionFormulaSet = new Set(visionFormulas.map((f) => f.replace(/\s+/g, '').toLowerCase()));
  const textFormulaSet = new Set(textFormulas.map((f) => f.replace(/\s+/g, '').toLowerCase()));

  const visionOnlyFormulas = visionFormulas.filter(
    (f) => !textFormulaSet.has(f.replace(/\s+/g, '').toLowerCase())
  );
  const textOnlyFormulas = textFormulas.filter(
    (f) => !visionFormulaSet.has(f.replace(/\s+/g, '').toLowerCase())
  );

  if (visionOnlyFormulas.length > 0 || textOnlyFormulas.length > 0) {
    diffs.push({
      id: `vdiff-${fileName}-p${pageNumber}-formula`,
      fileName,
      pageNumber,
      kind: 'formula',
      textExtractExcerpt:
        textOnlyFormulas.slice(0, 3).join(' | ') || textClean.slice(0, 280),
      visionExtractExcerpt:
        visionOnlyFormulas.slice(0, 3).join(' | ') || visionClean.slice(0, 280),
      severity: 'high',
      status: 'open',
    });
  }

  // 3. Table row/structure mismatch
  const textRows = countTableRowsApprox(textClean);
  const visionRows = countTableRowsApprox(visionClean);
  if (Math.abs(visionRows - textRows) >= 2 && (visionRows >= 2 || textRows >= 2)) {
    diffs.push({
      id: `vdiff-${fileName}-p${pageNumber}-table`,
      fileName,
      pageNumber,
      kind: 'table',
      textExtractExcerpt: `تعداد سطر جدول در استخراج متنی: ${textRows}`,
      visionExtractExcerpt: `تعداد سطر جدول در خوانش بینایی: ${visionRows}\n${visionClean.slice(0, 280)}`,
      severity: 'high',
      status: 'open',
    });
  }

  // 4. Critical numeric discrepancies (numbers seen by vision missing in text extract)
  const textNums = extractNumericSignature(textClean);
  const visionNums = extractNumericSignature(visionClean);
  const missingNumsInText = Array.from(visionNums).filter(
    (n) => n.length >= 2 && !textNums.has(n)
  );
  if (missingNumsInText.length >= 3) {
    diffs.push({
      id: `vdiff-${fileName}-p${pageNumber}-num`,
      fileName,
      pageNumber,
      kind: 'numeric',
      textExtractExcerpt: `مقادیر عددی استخراج متنی فاقد برخی اعداد خوانده‌شده در تصویر است (${textNums.size} عدد).`,
      visionExtractExcerpt: `اعداد متفاوت/اضافی در بینایی: ${missingNumsInText.slice(0, 8).join('، ')}`,
      severity: 'medium',
      status: 'open',
    });
  }

  return diffs;
}
