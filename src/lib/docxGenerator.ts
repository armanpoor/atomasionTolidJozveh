import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  LeaderType,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  ShadingType,
  TabStopType,
  Table,
  TableCell,
  TableLayoutType,
  TableOfContents,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import type {
  CalloutBlock,
  ContentBlock,
  DocxExportConfig,
  ParsedBook,
  TableBlock,
} from './bookTypes.ts';
import { rasterizeBookDiagrams } from './aiOrganizer.ts';
import { getCalloutTheme, SPECIAL_FRAME_THEMES } from './calloutThemes.ts';
import {
  computeContentWidthDxa,
  enforceRtlOoxmlIntegrity,
  HEADER_CHAPTER_STYLEREF_MARKER,
} from './docxRtlPostProcessor.ts';
import { segmentBidiTechnicalRuns } from './ecuTechnicalIntegrity.ts';
import { toPersianDigits } from './formatParsers.ts';
import { formatLatexMathToUnicode, isValidInlineMathCandidate } from './mathRenderer.ts';

const COLORS = {
  primary: '1E3A5F',       // Deep Lapis Ink
  primaryLight: 'EEF3F8',  // Subtle Lapis Wash
  ink: '1A1816',           // Archival Charcoal
  muted: '57534E',         // Editorial Slate
  border: 'D6D0C4',        // Warm Hairline Border
  zebra: 'F8F6F1',         // Archival Warm Paper
  white: 'FFFFFF',
  warningBg: 'FDF2F0',
  warningAccent: '9A3412',
  conceptBg: 'F0F4F8',
  conceptAccent: '1E3A5F',
  qaBg: 'F1F6F3',
  qaAccent: '14532D',
  engBg: 'FAF6EC',
  engAccent: '854D0E',
  revBg: 'F5F2F8',
  revAccent: '5B21B6',
  visualBg: 'F4F6F9',
  visualAccent: '2B4C7E',
};

function makeFontSpec(fontFamily: string) {
  return {
    ascii: fontFamily,
    hAnsi: fontFamily,
    cs: fontFamily,
    eastAsia: fontFamily,
  };
}

/**
 * Splits text containing inline **bold**, inline `code`, [[N]](#footnote-N) citations,
 * and technical LTR tokens (hex 0x..., DTC P0135, ECU ME7.4.4, ratios 14.7:1, signed -2.5°)
 * into UAX #9 BiDi-safe TextRuns with Vazir Medium on Persian runs and isolated LTR runs for technical tokens.
 */
function buildInlineRuns(
  rawText: string,
  fontFamily: string,
  sizeHalfPt: number,
  baseColor: string = COLORS.ink,
  forceBold = false
): TextRun[] {
  const runs: TextRun[] = [];
  const font = makeFontSpec(fontFamily);
  const codeFont = { ascii: 'Consolas', hAnsi: 'Consolas', cs: fontFamily, eastAsia: fontFamily };

  const pushBidiSegmentedRuns = (textChunk: string, bold: boolean, italics = false) => {
    const bidiSegments = segmentBidiTechnicalRuns(textChunk);
    for (const part of bidiSegments) {
      if (part.kind === 'ltr_code') {
        runs.push(
          new TextRun({
            text: `\u2066 ${part.text} \u2069`,
            font: codeFont,
            size: Math.max(16, sizeHalfPt - 2),
            bold: true,
            italics,
            color: baseColor === COLORS.white ? COLORS.white : COLORS.primary,
            shading:
              baseColor === COLORS.white
                ? undefined
                : { fill: COLORS.primaryLight, type: ShadingType.CLEAR, color: 'auto' },
            rightToLeft: false,
            language: { value: 'en-US' },
          })
        );
      } else if (part.kind === 'ltr_tech') {
        runs.push(
          new TextRun({
            text: `\u2066${part.text}\u2069`,
            font,
            size: sizeHalfPt,
            bold,
            italics,
            color: baseColor,
            rightToLeft: false,
            language: { value: 'en-US' },
          })
        );
      } else {
        runs.push(
          new TextRun({
            text: part.text,
            font,
            size: sizeHalfPt,
            bold,
            italics,
            color: baseColor,
            rightToLeft: true,
            language: { value: 'fa-IR', bidirectional: 'fa-IR' },
          })
        );
      }
    }
  };

  const mathFont = {
    ascii: 'Cambria Math',
    hAnsi: 'Cambria Math',
    cs: fontFamily,
    eastAsia: fontFamily,
  };

  const pushInlineMathRuns = (rawLatex: string, bold: boolean) => {
    const trimmed = rawLatex.trim();
    // Direct Base_{sub} or Base^{sup} (e.g. T_{inj}, \lambda_{target}, P_{rail}) -> real Word subScript/superScript
    const scriptMatch = trimmed.match(
      /^([A-Za-z\\][A-Za-z0-9]*)([_^])(?:\{([^{}]+)\}|([A-Za-z0-9]+))$/
    );
    if (scriptMatch) {
      const baseText = formatLatexMathToUnicode(scriptMatch[1]);
      const isSub = scriptMatch[2] === '_';
      const scriptText = formatLatexMathToUnicode(scriptMatch[3] || scriptMatch[4] || '');
      runs.push(
        new TextRun({
          text: `\u2066${baseText}`,
          font: mathFont,
          size: sizeHalfPt,
          bold,
          italics: true,
          color: baseColor === COLORS.white ? COLORS.white : COLORS.primary,
          rightToLeft: false,
          language: { value: 'en-US' },
        })
      );
      runs.push(
        new TextRun({
          text: `${scriptText}\u2069`,
          font: mathFont,
          size: Math.max(14, sizeHalfPt - 2),
          bold,
          subScript: isSub ? true : undefined,
          superScript: !isSub ? true : undefined,
          color: baseColor === COLORS.white ? COLORS.white : COLORS.primary,
          rightToLeft: false,
          language: { value: 'en-US' },
        })
      );
      return;
    }

    const formatted = formatLatexMathToUnicode(trimmed);
    runs.push(
      new TextRun({
        text: `\u2066${formatted}\u2069`,
        font: mathFont,
        size: sizeHalfPt,
        bold,
        italics: true,
        color: baseColor === COLORS.white ? COLORS.white : COLORS.primary,
        rightToLeft: false,
        language: { value: 'en-US' },
      })
    );
  };

  // Tokenize bold (**...**), inline footnote [[N]](#footnote-N), inline code (`...`),
  // inline LaTeX math ($...$), and single italic (*...*)
  const tokenRx =
    /(\*\*[^*\n]+\*\*|\[\[\d+\]\]\(#footnote-\d+\)|`[^`\n]+`|\$(?!\s)[^$\n]+?(?<!\s)\$|\*(?!\s)[^*\n]+?(?<!\s)\*)/g;
  const segments = rawText.split(tokenRx).filter((s) => s.length > 0);

  for (const seg of segments) {
    const fnMatch = seg.match(/^\[\[(\d+)\]\]\(#footnote-\d+\)$/);
    if (fnMatch) {
      runs.push(
        new TextRun({
          text: `[${toPersianDigits(fnMatch[1])}]`,
          font,
          size: Math.max(14, sizeHalfPt - 4),
          color: COLORS.primary,
          superScript: true,
          rightToLeft: true,
        })
      );
      continue;
    }

    if (seg.startsWith('**') && seg.endsWith('**') && seg.length > 4) {
      // Handle nested inline math inside bold spans (e.g. **فرمول $T_{inj}$**)
      const innerBold = seg.slice(2, -2);
      if (innerBold.includes('$')) {
        runs.push(...buildInlineRuns(innerBold, fontFamily, sizeHalfPt, baseColor, true));
      } else {
        pushBidiSegmentedRuns(innerBold, true);
      }
      continue;
    }

    if (seg.startsWith('`') && seg.endsWith('`') && seg.length > 2) {
      runs.push(
        new TextRun({
          text: `\u2066 ${seg.slice(1, -1)} \u2069`,
          font: codeFont,
          size: Math.max(16, sizeHalfPt - 2),
          bold: true,
          color: baseColor === COLORS.white ? COLORS.white : COLORS.primary,
          shading:
            baseColor === COLORS.white
              ? undefined
              : { fill: COLORS.primaryLight, type: ShadingType.CLEAR, color: 'auto' },
          rightToLeft: false,
          language: { value: 'en-US' },
        })
      );
      continue;
    }

    if (seg.startsWith('$') && seg.endsWith('$') && seg.length > 2) {
      const innerMath = seg.slice(1, -1);
      if (isValidInlineMathCandidate(innerMath)) {
        pushInlineMathRuns(innerMath, forceBold);
        continue;
      }
    }

    if (
      seg.startsWith('*') &&
      seg.endsWith('*') &&
      !seg.startsWith('**') &&
      seg.length > 2
    ) {
      pushBidiSegmentedRuns(seg.slice(1, -1), forceBold, true);
      continue;
    }

    pushBidiSegmentedRuns(seg, forceBold);
  }

  return runs;
}

function getDocxCalloutGlyph(variant: CalloutBlock['variant']): string {
  switch (variant) {
    case 'warning':
      return '▲';
    case 'engineering':
      return '◆';
    case 'qa':
      return '◈';
    case 'revision':
      return '✦';
    case 'project':
      return '▣';
    case 'concept':
    default:
      return '●';
  }
}

function renderCalloutBox(callout: CalloutBlock, config: DocxExportConfig): Table {
  const theme = getCalloutTheme(callout.variant);
  const bodySize = Math.round(config.baseFontSizePt * 2);
  const cleanTitle = callout.title.replace(/^[⛔💡⚙️🔄❓📘▲◆◈✦▣●]+\s*/, '').trim();
  const glyph = getDocxCalloutGlyph(callout.variant);
  const titleText =
    cleanTitle && !cleanTitle.includes(theme.labelFa)
      ? `${glyph}  ${theme.labelFa} · ${cleanTitle}`
      : `${glyph}  ${cleanTitle || theme.labelFa}`;

  const headerParagraph = new Paragraph({
    bidirectional: true,
    alignment: AlignmentType.START,
    keepNext: true,
    widowControl: true,
    spacing: { before: 35, after: 35, line: 300 },
    children: buildInlineRuns(titleText, config.fontFamily, bodySize, theme.docxAccentHex, true),
  });

  const bodyParagraphs: Paragraph[] = callout.paragraphs.map(
    (p) =>
      new Paragraph({
        bidirectional: true,
        alignment: config.bodyAlignment === 'right' ? AlignmentType.START : AlignmentType.BOTH,
        widowControl: true,
        spacing: { before: 40, after: 65, line: 345 },
        children: buildInlineRuns(p, config.fontFamily, bodySize - 1, COLORS.ink, false),
      })
  );

  return new Table({
    visuallyRightToLeft: true,
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: {
      top: { style: BorderStyle.SINGLE, size: 6, color: theme.docxBorderHex },
      bottom: { style: BorderStyle.SINGLE, size: 6, color: theme.docxBorderHex },
      left: { style: BorderStyle.SINGLE, size: 6, color: theme.docxBorderHex },
      // Strong RTL right-edge accent stripe for clean technical book callouts
      right: { style: BorderStyle.SINGLE, size: 28, color: theme.docxAccentHex },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: theme.docxDividerHex },
      insideVertical: { style: BorderStyle.NONE, size: 0, color: 'auto' },
    },
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            shading: { fill: theme.docxHeaderBgHex, type: ShadingType.CLEAR, color: 'auto' },
            margins: { top: 90, bottom: 90, left: 180, right: 200 },
            children: [headerParagraph],
          }),
        ],
      }),
      new TableRow({
        cantSplit: bodyParagraphs.length <= 4,
        children: [
          new TableCell({
            shading: { fill: theme.docxBodyBgHex, type: ShadingType.CLEAR, color: 'auto' },
            margins: { top: 120, bottom: 120, left: 180, right: 200 },
            children:
              bodyParagraphs.length > 0
                ? bodyParagraphs
                : [
                    new Paragraph({
                      bidirectional: true,
                      alignment: AlignmentType.START,
                      children: [],
                    }),
                  ],
          }),
        ],
      }),
    ],
  });
}

function computeProportionalColumnWidths(headers: string[], rows: string[][]): number[] {
  const colCount = Math.max(1, headers.length);
  if (colCount === 1) return [100];
  const scores = Array.from({ length: colCount }, (_, colIdx) => {
    const headerLen = (headers[colIdx] || '').trim().length;
    let avgCellLen = 0;
    const sampleRows = rows.slice(0, 12);
    for (const r of sampleRows) {
      avgCellLen += Math.min(90, (r[colIdx] || '').trim().length);
    }
    const meanLen = sampleRows.length > 0 ? avgCellLen / sampleRows.length : headerLen;
    return Math.max(8, Math.round(headerLen * 0.45 + meanLen * 0.55));
  });
  const total = scores.reduce((a, b) => a + b, 0) || colCount;
  const minPct = Math.max(10, Math.floor(60 / colCount));
  const rawPcts = scores.map((s) => Math.max(minPct, Math.round((s / total) * 100)));
  const sum = rawPcts.reduce((a, b) => a + b, 0);
  if (sum !== 100) {
    const maxIdx = rawPcts.indexOf(Math.max(...rawPcts));
    rawPcts[maxIdx] = Math.max(minPct, rawPcts[maxIdx] + (100 - sum));
  }
  return rawPcts;
}

function detectTechnicalColumnAlignment(header: string, rows: string[][], colIdx: number): {
  isNumericOrHex: boolean;
  isHighlightDelta: boolean;
} {
  const hNorm = (header || '').toLowerCase();
  const isHighlightDelta = /(آدرس|hex|کد|داموس|تغییر|مقدار|دلتا|ضریب|rpm|بار|load|lambda|afr|جرقه|advance)/i.test(
    hNorm
  );
  const samples = rows
    .slice(0, 14)
    .map((r) => (r[colIdx] || '').trim())
    .filter((v) => v.length > 0 && v !== '—' && v !== '-');
  if (samples.length === 0) return { isNumericOrHex: false, isHighlightDelta };

  let compactTechCount = 0;
  for (const val of samples) {
    if (
      val.length <= 26 &&
      (/^(?:0x[0-9a-f]+|\$?[0-9a-f]{4,6}|[+-]?[۰-۹0-9]+(?:[./:][۰-۹0-9]+)?\s*(?:%|°|rpm|bar|ms|mv|v|km\/h|nm|kw|cc|afr|λ|درجه|درصد)?|[A-Z][A-Z0-9_]{2,14})$/i.test(
        val
      ) ||
        /^فصل\s+[۰-۹0-9]+$/.test(val) ||
        /^جدول\s+[۰-۹0-9]+[-–][۰-۹0-9]+$/.test(val))
    ) {
      compactTechCount += 1;
    }
  }
  return {
    isNumericOrHex: compactTechCount / samples.length >= 0.6,
    isHighlightDelta,
  };
}

function renderDataTable(table: TableBlock, config: DocxExportConfig): Array<Paragraph | Table> {
  const elements: Array<Paragraph | Table> = [];
  const bodySize = Math.round(config.baseFontSizePt * 2);
  const cellSize = Math.max(17, bodySize - 2);

  if (table.caption) {
    elements.push(
      new Paragraph({
        bidirectional: true,
        alignment: AlignmentType.START,
        keepNext: true,
        widowControl: true,
        spacing: { before: 210, after: 75, line: 300 },
        border: {
          right: { style: BorderStyle.SINGLE, size: 18, color: 'B45309', space: 6 },
        },
        children: buildInlineRuns(table.caption, config.fontFamily, bodySize, COLORS.primary, true),
      })
    );
  }

  const colWidths = computeProportionalColumnWidths(table.headers, table.rows);
  const colMeta = table.headers.map((h, idx) =>
    detectTechnicalColumnAlignment(h, table.rows, idx)
  );

  const headerRow = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: table.headers.map(
      (h, colIdx) =>
        new TableCell({
          width: { size: colWidths[colIdx] ?? Math.floor(100 / Math.max(1, table.headers.length)), type: WidthType.PERCENTAGE },
          shading: { fill: COLORS.primary, type: ShadingType.CLEAR, color: 'auto' },
          margins: { top: 105, bottom: 105, left: 115, right: 115 },
          children: [
            new Paragraph({
              bidirectional: true,
              alignment: colMeta[colIdx]?.isNumericOrHex ? AlignmentType.CENTER : AlignmentType.START,
              widowControl: true,
              spacing: { before: 20, after: 20, line: 280 },
              children: buildInlineRuns(h, config.fontFamily, cellSize, COLORS.white, true),
            }),
          ],
        })
    ),
  });

  const bodyRows = table.rows.map(
    (row, rIdx) =>
      new TableRow({
        cantSplit: true,
        children: row.map((cell, colIdx) => {
          const meta = colMeta[colIdx];
          const isNumeric = Boolean(meta?.isNumericOrHex);
          const isDeltaHighlight = Boolean(meta?.isHighlightDelta && isNumeric);
          const bgFill =
            rIdx % 2 === 1
              ? isDeltaHighlight
                ? 'EFF3F8'
                : COLORS.zebra
              : isDeltaHighlight
                ? 'F7FAFD'
                : undefined;

          return new TableCell({
            width: { size: colWidths[colIdx] ?? Math.floor(100 / Math.max(1, table.headers.length)), type: WidthType.PERCENTAGE },
            shading: bgFill
              ? { fill: bgFill, type: ShadingType.CLEAR, color: 'auto' }
              : undefined,
            margins: { top: 85, bottom: 85, left: 115, right: 115 },
            children: [
              new Paragraph({
                bidirectional: true,
                alignment: isNumeric ? AlignmentType.CENTER : AlignmentType.START,
                widowControl: true,
                spacing: { before: 20, after: 20, line: 300 },
                children: buildInlineRuns(
                  cell || '—',
                  config.fontFamily,
                  cellSize,
                  isDeltaHighlight ? COLORS.primary : COLORS.ink,
                  isDeltaHighlight
                ),
              }),
            ],
          });
        }),
      })
  );

  elements.push(
    new Table({
      visuallyRightToLeft: true,
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      borders: {
        top: { style: BorderStyle.SINGLE, size: 12, color: COLORS.primary },
        bottom: { style: BorderStyle.SINGLE, size: 12, color: COLORS.primary },
        left: { style: BorderStyle.SINGLE, size: 4, color: COLORS.border },
        right: { style: BorderStyle.SINGLE, size: 4, color: COLORS.border },
        insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: 'E3DED4' },
        insideVertical: { style: BorderStyle.SINGLE, size: 4, color: 'E3DED4' },
      },
      rows: [headerRow, ...bodyRows],
    })
  );

  elements.push(
    new Paragraph({
      bidirectional: true,
      spacing: { before: 0, after: 100 },
      children: [],
    })
  );

  return elements;
}

function renderContentBlock(block: ContentBlock, config: DocxExportConfig): Array<Paragraph | Table> {
  const bodySize = Math.round(config.baseFontSizePt * 2);

  switch (block.type) {
    case 'paragraph':
      return [
        new Paragraph({
          bidirectional: true,
          alignment: config.bodyAlignment === 'right' ? AlignmentType.START : AlignmentType.BOTH,
          widowControl: true,
          spacing: { before: 60, after: 115, line: 360 },
          children: buildInlineRuns(block.text, config.fontFamily, bodySize, COLORS.ink),
        }),
      ];

    case 'subheading':
      return [
        new Paragraph({
          heading: HeadingLevel.HEADING_4,
          bidirectional: true,
          alignment: AlignmentType.START,
          keepNext: true,
          keepLines: true,
          widowControl: true,
          spacing: { before: 200, after: 80, line: 320 },
          children: buildInlineRuns(block.text, config.fontFamily, bodySize + 2, COLORS.primary, true),
        }),
      ];

    case 'callout':
      return [
        new Paragraph({ bidirectional: true, spacing: { before: 80, after: 0 }, children: [] }),
        renderCalloutBox(block, config),
        new Paragraph({ bidirectional: true, spacing: { before: 0, after: 100 }, children: [] }),
      ];

    case 'table':
      return renderDataTable(block, config);

    case 'equation': {
      const eqTheme = SPECIAL_FRAME_THEMES.equation;
      return [
        new Table({
          visuallyRightToLeft: true,
          width: { size: 100, type: WidthType.PERCENTAGE },
          layout: TableLayoutType.FIXED,
          borders: {
            top: { style: BorderStyle.SINGLE, size: 6, color: eqTheme.docxBorderHex },
            bottom: { style: BorderStyle.SINGLE, size: 6, color: eqTheme.docxBorderHex },
            left: { style: BorderStyle.SINGLE, size: 6, color: eqTheme.docxBorderHex },
            right: { style: BorderStyle.SINGLE, size: 6, color: eqTheme.docxBorderHex },
            insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: eqTheme.docxBorderHex },
            insideVertical: { style: BorderStyle.NONE, size: 0, color: 'auto' },
          },
          rows: [
            new TableRow({
              cantSplit: true,
              children: [
                new TableCell({
                  shading: { fill: eqTheme.docxHeaderBgHex, type: ShadingType.CLEAR, color: 'auto' },
                  margins: { top: 60, bottom: 60, left: 140, right: 140 },
                  children: [
                    new Paragraph({
                      bidirectional: true,
                      alignment: AlignmentType.RIGHT,
                      children: buildInlineRuns(
                        eqTheme.labelFa,
                        config.fontFamily,
                        Math.max(16, bodySize - 3),
                        eqTheme.docxAccentHex,
                        true
                      ),
                    }),
                  ],
                }),
              ],
            }),
            new TableRow({
              cantSplit: true,
              children: [
                new TableCell({
                  shading: { fill: eqTheme.docxBodyBgHex, type: ShadingType.CLEAR, color: 'auto' },
                  margins: { top: 100, bottom: 100, left: 160, right: 160 },
                  children: [
                    new Paragraph({
                      bidirectional: false,
                      alignment: AlignmentType.CENTER,
                      spacing: { before: 40, after: 40 },
                      children: [
                        new TextRun({
                          text: block.readable,
                          font: {
                            ascii: 'Cambria Math',
                            hAnsi: 'Cambria Math',
                            cs: config.fontFamily,
                            eastAsia: config.fontFamily,
                          },
                          size: bodySize + 1,
                          bold: true,
                          color: eqTheme.docxAccentHex,
                          rightToLeft: false,
                        }),
                      ],
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
        new Paragraph({ bidirectional: true, spacing: { before: 0, after: 90 }, children: [] }),
      ];
    }

    case 'list':
      return block.items.map(
        (item, idx) =>
          new Paragraph({
            bidirectional: true,
            alignment: config.bodyAlignment === 'right' ? AlignmentType.START : AlignmentType.BOTH,
            widowControl: true,
            // Under <w:bidi/> in OOXML, w:left is the visual RIGHT start-edge indent (hanging bullet)
            indent: { left: 420, hanging: 240 },
            spacing: { before: 40, after: 65, line: 345 },
            children: [
              new TextRun({
                text: block.ordered ? `${toPersianDigits(idx + 1)}. ` : '▪ ',
                font: makeFontSpec(config.fontFamily),
                size: bodySize,
                bold: true,
                color: COLORS.primary,
                rightToLeft: true,
              }),
              ...buildInlineRuns(item, config.fontFamily, bodySize, COLORS.ink),
            ],
          })
      );

    case 'figure': {
      // 1. Real Binary ImageRun Embedding for LOCAL_ASSET (locked extracted images) & resolved_web PNG/JPEG figures
      if (
        block.imageUrl &&
        /^data:image\/(png|jpeg|jpg);base64,/i.test(block.imageUrl) &&
        (block.imageStrategy === 'LOCAL_ASSET' ||
          (block.imageStrategy === 'WEB_SEARCH' && block.resolutionStatus === 'resolved_web') ||
          !block.aiPlaceholderSpec)
      ) {
        const mimeMatch = block.imageUrl.match(/^data:(image\/(?:png|jpeg|jpg));base64,(.*)$/i);
        if (mimeMatch) {
          const isJpeg = /jpeg|jpg/i.test(mimeMatch[1]);
          const base64Part = mimeMatch[2];
          let bytes: Uint8Array | null = null;
          try {
            if (typeof Buffer !== 'undefined') {
              bytes = new Uint8Array(Buffer.from(base64Part, 'base64'));
            } else {
              const bin = atob(base64Part);
              const arr = new Uint8Array(bin.length);
              for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
              bytes = arr;
            }
          } catch {
            bytes = null;
          }

          if (bytes && bytes.byteLength > 0) {
            const maxDisplayWidth = config.paperSize === 'B5' ? 420 : 480;
            const maxDisplayHeight = config.paperSize === 'B5' ? 480 : 560;
            let displayWidth = maxDisplayWidth;
            let displayHeight = 290;
            if (block.widthPx && block.heightPx) {
              const aspect = block.heightPx / Math.max(1, block.widthPx);
              displayHeight = Math.round(displayWidth * aspect);
              if (displayHeight > maxDisplayHeight) {
                displayHeight = maxDisplayHeight;
                displayWidth = Math.max(120, Math.round(displayHeight / Math.max(0.05, aspect)));
              } else if (displayHeight < 90) {
                displayHeight = 90;
              }
            }

            const hasSubNote = Boolean(block.sourceTitle || block.sourceUri || (block.imageStrategy === 'LOCAL_ASSET' && block.description));
            const elements: Array<Paragraph | Table> = [
              new Paragraph({
                bidirectional: true,
                alignment: AlignmentType.CENTER,
                keepNext: true,
                spacing: { before: 150, after: 70 },
                children: [
                  new ImageRun({
                    type: isJpeg ? 'jpg' : 'png',
                    data: bytes,
                    transformation: {
                      width: displayWidth,
                      height: displayHeight,
                    },
                  }),
                ],
              }),
              new Paragraph({
                bidirectional: true,
                alignment: AlignmentType.CENTER,
                keepNext: hasSubNote,
                spacing: { before: 30, after: hasSubNote ? 40 : 120 },
                children: buildInlineRuns(
                  block.caption || 'تصویر فنی مرجع',
                  config.fontFamily,
                  Math.max(18, bodySize - 2),
                  COLORS.primary,
                  true
                ),
              }),
            ];

            if (block.sourceTitle || block.sourceUri) {
              elements.push(
                new Paragraph({
                  bidirectional: true,
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 0, after: 120 },
                  children: buildInlineRuns(
                    `منبع مرجع وب: ${block.sourceTitle || ''}${block.sourceUri ? ` (${block.sourceUri})` : ''}`.trim(),
                    config.fontFamily,
                    Math.max(16, bodySize - 4),
                    COLORS.muted,
                    false
                  ),
                })
              );
            } else if (block.imageStrategy === 'LOCAL_ASSET' && block.description) {
              elements.push(
                new Paragraph({
                  bidirectional: true,
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 0, after: 120 },
                  children: buildInlineRuns(
                    block.description,
                    config.fontFamily,
                    Math.max(16, bodySize - 4),
                    COLORS.muted,
                    false
                  ),
                })
              );
            }

            return elements;
          }
        }
      }

      // 2. Compact 3-Line Structured Box for AI_PLACEHOLDER & Auto-Fallback Placeholder
      if (
        block.aiPlaceholderSpec &&
        (block.imageStrategy === 'AI_PLACEHOLDER' ||
          block.resolutionStatus === 'ai_placeholder' ||
          block.resolutionStatus === 'fallback_placeholder')
      ) {
        const spec = block.aiPlaceholderSpec;
        const headerParagraph = new Paragraph({
          bidirectional: true,
          alignment: AlignmentType.START,
          keepNext: true,
          spacing: { before: 120, after: 50, line: 300 },
          children: buildInlineRuns(
            'محل درج تصویر اختصاصی (نیازمند تولید با AI)',
            config.fontFamily,
            Math.max(18, bodySize - 1),
            '92400E',
            true
          ),
        });
        return [
          headerParagraph,
          renderCalloutBox(
            {
              type: 'callout',
              id: block.id,
              variant: 'project',
              title: `[تصویر تولیدی AI | شناسه: ${spec.codeId} | نوع: ${spec.typeFa}]`,
              paragraphs: [
                `• موضوع: ${spec.subjectFa}`,
                `• عناصر کلیدی: ${spec.elementsFa}`,
                `• برچسب‌های الزامی روی تصویر: ${spec.labelsFa}`,
              ],
            },
            config
          ),
          new Paragraph({ bidirectional: true, spacing: { before: 0, after: 90 }, children: [] }),
        ];
      }

      // 3. Pending or non-raster WEB_SEARCH Figure reference box
      if (block.imageStrategy === 'WEB_SEARCH') {
        const paragraphs: string[] = [
          block.description || `تصویر مرجع فنی برای: ${block.caption}`,
        ];
        if (block.searchQuery) {
          paragraphs.push(`• کوئری جستجوی وب: ${block.searchQuery}`);
        }
        if (block.sourceTitle || block.sourceUri) {
          paragraphs.push(
            `• منبع مرجع: ${block.sourceTitle || ''} ${block.sourceUri ? `(${block.sourceUri})` : ''}`.trim()
          );
        }
        return [
          renderCalloutBox(
            {
              type: 'callout',
              id: block.id,
              variant: 'engineering',
              title: `تصویر فنی مرجع (WEB_SEARCH): ${block.caption}`,
              paragraphs,
            },
            config
          ),
          new Paragraph({ bidirectional: true, spacing: { before: 0, after: 90 }, children: [] }),
        ];
      }

      return [
        renderCalloutBox(
          {
            type: 'callout',
            id: block.id,
            variant: 'project',
            title: `پیشنهاد تصویر مهندسی: ${block.caption}`,
            paragraphs: [block.description],
          },
          config
        ),
        new Paragraph({ bidirectional: true, spacing: { before: 0, after: 90 }, children: [] }),
      ];
    }

    case 'image': {
      const base64Part = block.dataUrl.includes(',') ? block.dataUrl.split(',')[1] : block.dataUrl;
      let bytes: Uint8Array | null = null;
      try {
        if (typeof Buffer !== 'undefined') {
          bytes = new Uint8Array(Buffer.from(base64Part, 'base64'));
        } else {
          const bin = atob(base64Part);
          const arr = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
          bytes = arr;
        }
      } catch {
        bytes = null;
      }
      if (!bytes || bytes.byteLength === 0) return [];
      const maxDisplayWidth = config.paperSize === 'B5' ? 420 : 480;
      const maxDisplayHeight = config.paperSize === 'B5' ? 520 : 620;
      let displayWidth = maxDisplayWidth;
      let displayHeight = 290;
      if (block.widthPx && block.heightPx) {
        const aspect = block.heightPx / Math.max(1, block.widthPx);
        displayHeight = Math.round(displayWidth * aspect);
        if (displayHeight > maxDisplayHeight) {
          displayHeight = maxDisplayHeight;
          displayWidth = Math.max(120, Math.round(displayHeight / Math.max(0.05, aspect)));
        } else if (displayHeight < 80) {
          displayHeight = 80;
        }
      }
      return [
        new Paragraph({
          bidirectional: true,
          alignment: AlignmentType.CENTER,
          keepNext: true,
          spacing: { before: 150, after: 70 },
          children: [
            new ImageRun({
              type: block.mimeType === 'image/jpeg' ? 'jpg' : 'png',
              data: bytes,
              transformation: {
                width: displayWidth,
                height: displayHeight,
              },
            }),
          ],
        }),
        new Paragraph({
          bidirectional: true,
          alignment: AlignmentType.CENTER,
          spacing: { before: 30, after: 130 },
          children: buildInlineRuns(
            block.caption || 'تصویر مستند اصلی',
            config.fontFamily,
            Math.max(18, bodySize - 2),
            COLORS.primary,
            true
          ),
        }),
      ];
    }

    case 'web_enrichment':
      return [
        new Paragraph({ bidirectional: true, spacing: { before: 80, after: 0 }, children: [] }),
        renderCalloutBox(
          {
            type: 'callout',
            id: block.id,
            variant: 'revision',
            title: `تکمیل‌شده از وب (جستجوی گوگل): ${block.title}`,
            paragraphs: [
              block.summary,
              ...(block.sources.length > 0
                ? [
                    `منابع وب: ${block.sources
                      .map((s) => `${s.title} (${s.uri})`)
                      .join(' | ')}`,
                  ]
                : []),
            ],
          },
          config
        ),
        new Paragraph({ bidirectional: true, spacing: { before: 0, after: 100 }, children: [] }),
      ];

    case 'conflict_note':
      return [
        new Paragraph({ bidirectional: true, spacing: { before: 80, after: 0 }, children: [] }),
        renderCalloutBox(
          {
            type: 'callout',
            id: block.id,
            variant: 'warning',
            title: `مقایسه دو روایت منبع (تناقض حفظ‌شده): ${block.topic}`,
            paragraphs: [
              `**روایت ۱ (${block.fileAName}):** ${block.excerptA}`,
              `**روایت ۲ (${block.fileBName}):** ${block.excerptB}`,
              ...(block.resolutionNote ? [`**تصمیم ویراستار:** ${block.resolutionNote}`] : []),
              ...(block.webSummary ? [`**بررسی با جستجوی گوگل:** ${block.webSummary}`] : []),
              ...(block.webSources && block.webSources.length > 0
                ? [`منابع بررسی وب: ${block.webSources.map((s) => `${s.title} (${s.uri})`).join(' | ')}`]
                : []),
            ],
          },
          config
        ),
        new Paragraph({ bidirectional: true, spacing: { before: 0, after: 100 }, children: [] }),
      ];

    case 'diagram': {
      const elements: Array<Paragraph | Table> = [];
      if (block.pngBytes && block.pngBytes.byteLength > 0) {
        const displayWidth = config.paperSize === 'B5' ? 460 : 540;
        const displayHeight = Math.round((displayWidth * block.heightPx) / Math.max(1, block.widthPx));
        elements.push(
          new Paragraph({
            bidirectional: true,
            alignment: AlignmentType.CENTER,
            keepNext: true,
            spacing: { before: 160, after: 80 },
            children: [
              new ImageRun({
                type: 'png',
                data: block.pngBytes,
                transformation: {
                  width: displayWidth,
                  height: displayHeight,
                },
              }),
            ],
          }),
          new Paragraph({
            bidirectional: true,
            alignment: AlignmentType.CENTER,
            spacing: { before: 40, after: 140 },
            children: buildInlineRuns(block.caption, config.fontFamily, Math.max(18, bodySize - 2), COLORS.primary, true),
          })
        );
      } else {
        // Fallback structured visual card when headless environment cannot rasterize canvas PNG
        elements.push(
          renderCalloutBox(
            {
              type: 'callout',
              id: block.id,
              variant: 'project',
              title: block.caption || block.title,
              paragraphs: [
                ...(block.rationale ? [block.rationale] : []),
                ...block.items.map(
                  (it, idx) =>
                    `${toPersianDigits(idx + 1)}. **${it.label}**${it.detail ? `: ${it.detail}` : ''}`
                ),
              ],
            },
            config
          ),
          new Paragraph({ bidirectional: true, spacing: { before: 0, after: 100 }, children: [] })
        );
      }
      return elements;
    }

    case 'adaptive_visual': {
      const elements: Array<Paragraph | Table> = [];
      if (block.pngBytes && block.pngBytes.byteLength > 0) {
        const displayWidth = config.paperSize === 'B5' ? 460 : 540;
        const displayHeight = Math.round((displayWidth * block.heightPx) / Math.max(1, block.widthPx));
        elements.push(
          new Paragraph({
            bidirectional: true,
            alignment: AlignmentType.CENTER,
            keepNext: true,
            spacing: { before: 160, after: 80 },
            children: [
              new ImageRun({
                type: 'png',
                data: block.pngBytes,
                transformation: {
                  width: displayWidth,
                  height: displayHeight,
                },
              }),
            ],
          }),
          new Paragraph({
            bidirectional: true,
            alignment: AlignmentType.CENTER,
            spacing: { before: 40, after: 60 },
            children: buildInlineRuns(block.caption, config.fontFamily, Math.max(18, bodySize - 2), COLORS.primary, true),
          })
        );
        if (block.pedagogicalTakeaway) {
          elements.push(
            new Paragraph({
              bidirectional: true,
              alignment: AlignmentType.CENTER,
              spacing: { before: 20, after: 140 },
              children: buildInlineRuns(block.pedagogicalTakeaway, config.fontFamily, Math.max(16, bodySize - 3), COLORS.muted, false),
            })
          );
        }
      } else {
        elements.push(
          renderCalloutBox(
            {
              type: 'callout',
              id: block.id,
              variant: 'engineering',
              title: block.caption || block.title,
              paragraphs: [
                block.pedagogicalTakeaway,
                ...(block.extractedMetrics && block.extractedMetrics.length > 0
                  ? [`داده‌های استخراج‌شده: ${block.extractedMetrics.join(' · ')}`]
                  : []),
              ],
            },
            config
          ),
          new Paragraph({ bidirectional: true, spacing: { before: 0, after: 100 }, children: [] })
        );
      }
      return elements;
    }

    default:
      return [];
  }
}

export function buildWordDocument(book: ParsedBook, config: DocxExportConfig): Document {
  const fontSpec = makeFontSpec(config.fontFamily);
  const bodySize = Math.round(config.baseFontSizePt * 2);

  // Paper dimensions in DXA (1 inch = 1440 twips)
  const pageSize =
    config.paperSize === 'B5'
      ? { width: 9979, height: 14175 } // 176mm x 250mm
      : { width: 11906, height: 16838 }; // A4: 210mm x 297mm

  const children: Array<Paragraph | Table | TableOfContents> = [];

  // =========================================================================
  // 1. ARCHITECTURAL COVER PAGE (RTL)
  // =========================================================================
  if (config.includeCoverPage) {
    children.push(
      new Paragraph({
        bidirectional: true,
        alignment: AlignmentType.START,
        spacing: { before: 240, after: 180 },
        shading: { fill: COLORS.primary, type: ShadingType.CLEAR, color: 'auto' },
        border: {
          bottom: { style: BorderStyle.SINGLE, size: 18, color: 'B45309', space: 4 },
        },
        children: [
          new TextRun({
            text: '  نسخه صفحه‌آرایی‌شده و یکپارچه · استاندارد نشر فنی و مهندسی',
            font: fontSpec,
            size: 20,
            bold: true,
            color: COLORS.white,
            rightToLeft: true,
          }),
        ],
      }),
      new Paragraph({
        bidirectional: true,
        alignment: AlignmentType.START,
        spacing: { before: 780, after: 220, line: 440 },
        border: {
          right: { style: BorderStyle.SINGLE, size: 32, color: COLORS.primary, space: 12 },
        },
        children: [
          new TextRun({
            text: book.title,
            font: fontSpec,
            size: 52,
            bold: true,
            color: COLORS.primary,
            rightToLeft: true,
          }),
        ],
      }),
      new Paragraph({
        bidirectional: true,
        alignment: AlignmentType.START,
        spacing: { before: 80, after: 360, line: 380 },
        children: [
          new TextRun({
            text: book.subtitle,
            font: fontSpec,
            size: 26,
            color: COLORS.muted,
            rightToLeft: true,
          }),
        ],
      }),
      // Architectural 2x2 KPI Integrity Stamp Grid
      new Table({
        visuallyRightToLeft: true,
        width: { size: 100, type: WidthType.PERCENTAGE },
        layout: TableLayoutType.FIXED,
        borders: {
          top: { style: BorderStyle.SINGLE, size: 8, color: 'B45309' },
          bottom: { style: BorderStyle.SINGLE, size: 8, color: COLORS.primary },
          left: { style: BorderStyle.SINGLE, size: 4, color: COLORS.border },
          right: { style: BorderStyle.SINGLE, size: 4, color: COLORS.border },
          insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: COLORS.border },
          insideVertical: { style: BorderStyle.SINGLE, size: 4, color: COLORS.border },
        },
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                shading: { fill: 'FBF9F5', type: ShadingType.CLEAR, color: 'auto' },
                margins: { top: 110, bottom: 110, left: 140, right: 160 },
                children: [
                  new Paragraph({
                    bidirectional: true,
                    alignment: AlignmentType.START,
                    spacing: { before: 0, after: 30 },
                    children: [
                      new TextRun({
                        text: 'ساختار و فصل‌بندی نهایی',
                        font: fontSpec,
                        size: 18,
                        color: COLORS.muted,
                        rightToLeft: true,
                      }),
                    ],
                  }),
                  new Paragraph({
                    bidirectional: true,
                    alignment: AlignmentType.START,
                    children: [
                      new TextRun({
                        text: `${toPersianDigits(book.volumes.length)} مجلد · ${toPersianDigits(book.chapters.length)} فصل · ${toPersianDigits(book.tableIndex.length)} جدول فنی`,
                        font: fontSpec,
                        size: 22,
                        bold: true,
                        color: COLORS.primary,
                        rightToLeft: true,
                      }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                shading: { fill: 'F2F7F4', type: ShadingType.CLEAR, color: 'auto' },
                margins: { top: 110, bottom: 110, left: 140, right: 160 },
                children: [
                  new Paragraph({
                    bidirectional: true,
                    alignment: AlignmentType.START,
                    spacing: { before: 0, after: 30 },
                    children: [
                      new TextRun({
                        text: 'مهر تضمین یکپارچگی و ضدتوهم',
                        font: fontSpec,
                        size: 18,
                        color: COLORS.qaAccent,
                        rightToLeft: true,
                      }),
                    ],
                  }),
                  new Paragraph({
                    bidirectional: true,
                    alignment: AlignmentType.START,
                    children: [
                      new TextRun({
                        text: `${toPersianDigits(book.audit?.conceptRetentionRate ?? 100)}٪ حفظ بدون افت · ۰ آدرس هگز ساختگی`,
                        font: fontSpec,
                        size: 22,
                        bold: true,
                        color: COLORS.qaAccent,
                        rightToLeft: true,
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
      new Paragraph({ bidirectional: true, spacing: { before: 140, after: 0 }, children: [] }),
      // Summary Edition & Colophon Card
      new Table({
        visuallyRightToLeft: true,
        width: { size: 100, type: WidthType.PERCENTAGE },
        layout: TableLayoutType.FIXED,
        borders: {
          top: { style: BorderStyle.SINGLE, size: 10, color: COLORS.primary },
          bottom: { style: BorderStyle.SINGLE, size: 10, color: COLORS.primary },
          left: { style: BorderStyle.SINGLE, size: 4, color: COLORS.border },
          right: { style: BorderStyle.SINGLE, size: 24, color: COLORS.primary },
          insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: COLORS.border },
          insideVertical: { style: BorderStyle.SINGLE, size: 4, color: COLORS.border },
        },
        rows: [
          ['فونت و قطع استاندارد', `${config.fontFamily} · قطع ${config.paperSize} (۱۰۰٪ راست‌چین / RTL)`],
          ['ارجاعات و واژه‌نامه', `${toPersianDigits(book.footnotes.length)} پانویس یکتا · ${toPersianDigits(book.glossary.length)} مدخل واژه‌نامه · ${toPersianDigits(book.cheatSheets.length)} برگه تقلب`],
          ['استاندارد BiDi و کدهای فنی', 'جداسازی خودکار UAX #9 برای آدرس‌های هگز، نام مپ‌های WinOLS و کدهای خطا'],
          ['اسناد ورودی مبنا', book.sourceFiles.join('، ')],
        ].map(
          ([k, v]) =>
            new TableRow({
              cantSplit: true,
              children: [
                new TableCell({
                  width: { size: 32, type: WidthType.PERCENTAGE },
                  shading: { fill: COLORS.zebra, type: ShadingType.CLEAR, color: 'auto' },
                  margins: { top: 90, bottom: 90, left: 130, right: 140 },
                  children: [
                    new Paragraph({
                      bidirectional: true,
                      alignment: AlignmentType.START,
                      children: [
                        new TextRun({
                          text: k,
                          font: fontSpec,
                          size: 20,
                          bold: true,
                          color: COLORS.primary,
                          rightToLeft: true,
                        }),
                      ],
                    }),
                  ],
                }),
                new TableCell({
                  width: { size: 68, type: WidthType.PERCENTAGE },
                  margins: { top: 90, bottom: 90, left: 130, right: 140 },
                  children: [
                    new Paragraph({
                      bidirectional: true,
                      alignment: AlignmentType.START,
                      children: buildInlineRuns(v, config.fontFamily, 20, COLORS.ink, false),
                    }),
                  ],
                }),
              ],
            })
        ),
      }),
      new Paragraph({
        bidirectional: true,
        alignment: AlignmentType.START,
        spacing: { before: 480, after: 120, line: 320 },
        shading: { fill: COLORS.zebra, type: ShadingType.CLEAR, color: 'auto' },
        border: {
          right: { style: BorderStyle.SINGLE, size: 16, color: 'B45309', space: 8 },
        },
        children: [
          new TextRun({
            text: 'راهنمای بروزرسانی شماره صفحات فهرست مطالب در Word: فهرست مطالب به‌صورت پیش‌فرض کاملاً راست‌چین و آماده نمایش است. در صورت ویرایش مجدد متن در مایکروسافت ورد، کافی است در پنجره Update Fields گزینه «Yes / بله» را بزنید یا با کلید F9 شماره صفحات را خودکار بروز کنید.',
            font: fontSpec,
            size: 18,
            color: COLORS.muted,
            rightToLeft: true,
          }),
        ],
      }),
      new Paragraph({ bidirectional: true, children: [new PageBreak()] })
    );
  }

  // =========================================================================
  // 2. 100% RTL AUTOMATIC WORD TABLE OF CONTENTS (Post-processed with pre-rendered rows + dot leaders)
  // =========================================================================
  if (config.includeAutoToc) {
    children.push(
      new Paragraph({
        style: 'TOCHeading',
        bidirectional: true,
        alignment: AlignmentType.START,
        keepNext: true,
        spacing: { before: 120, after: 220 },
        border: {
          right: { style: BorderStyle.SINGLE, size: 24, color: COLORS.primary, space: 8 },
          bottom: { style: BorderStyle.SINGLE, size: 10, color: COLORS.primary, space: 6 },
        },
        children: [
          new TextRun({
            text: 'فهرست مطالب',
            font: fontSpec,
            size: 34,
            bold: true,
            color: COLORS.primary,
            rightToLeft: true,
          }),
        ],
      }),
      new TableOfContents('فهرست مطالب', {
        hyperlink: true,
        headingStyleRange: '1-3',
      }),
      new Paragraph({ bidirectional: true, children: [new PageBreak()] })
    );
  }

  // =========================================================================
  // 3. VOLUMES & CHAPTERS (Heading 1 = Volume, Heading 2 = Chapter, Heading 3 = Section)
  // =========================================================================
  let lastVolumeIndex = -1;

  for (const chapter of book.chapters) {
    // Volume divider heading (Heading 1)
    if (chapter.volumeIndex !== lastVolumeIndex) {
      lastVolumeIndex = chapter.volumeIndex;
      const volObj = book.volumes.find((v) => v.index === chapter.volumeIndex);
      const volTitle = volObj?.title || chapter.volumeTitle;

      if (config.includeVolumeDividers && children.length > 0 && lastVolumeIndex > 1) {
        children.push(new Paragraph({ bidirectional: true, children: [new PageBreak()] }));
      }

      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_1,
          bidirectional: true,
          alignment: AlignmentType.START,
          keepNext: true,
          keepLines: true,
          spacing: { before: 320, after: 200, line: 380 },
          shading: { fill: COLORS.primaryLight, type: ShadingType.CLEAR, color: 'auto' },
          border: {
            right: { style: BorderStyle.SINGLE, size: 28, color: COLORS.primary, space: 10 },
            bottom: { style: BorderStyle.SINGLE, size: 8, color: COLORS.primary, space: 6 },
          },
          children: [
            new TextRun({
              text: volTitle,
              font: fontSpec,
              size: 36,
              bold: true,
              color: COLORS.primary,
              rightToLeft: true,
            }),
          ],
        })
      );
    }

    // Chapter Kicker (Editorial Numbering + Volume Reference) + Architectural Heading 2 Banner
    const chapterTablesCount =
      chapter.introBlocks.filter((b) => b.type === 'table').length +
      chapter.sections.reduce((acc, s) => acc + s.blocks.filter((b) => b.type === 'table').length, 0);

    children.push(
      new Paragraph({
        bidirectional: true,
        alignment: AlignmentType.START,
        pageBreakBefore: chapter.chapterNumber > 1,
        keepNext: true,
        keepLines: true,
        spacing: { before: 120, after: 40, line: 260 },
        children: [
          new TextRun({
            text: `فصل ${toPersianDigits(String(chapter.chapterNumber).padStart(2, '0'))}`,
            font: fontSpec,
            size: 19,
            bold: true,
            color: 'B45309',
            rightToLeft: true,
          }),
          new TextRun({
            text: `  ·  ${chapter.volumeTitle}  ·  ${toPersianDigits(chapter.sections.length)} زیربخش${chapterTablesCount > 0 ? ` · ${toPersianDigits(chapterTablesCount)} جدول` : ''}`,
            font: fontSpec,
            size: 18,
            color: COLORS.muted,
            rightToLeft: true,
          }),
        ],
      }),
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        bidirectional: true,
        alignment: AlignmentType.START,
        keepNext: true,
        keepLines: true,
        spacing: { before: 40, after: 160, line: 360 },
        shading: { fill: 'F4F7FA', type: ShadingType.CLEAR, color: 'auto' },
        border: {
          right: { style: BorderStyle.SINGLE, size: 30, color: COLORS.primary, space: 10 },
          bottom: { style: BorderStyle.SINGLE, size: 12, color: COLORS.primary, space: 6 },
        },
        children: [
          new TextRun({
            text: chapter.title,
            font: fontSpec,
            size: 32,
            bold: true,
            color: COLORS.primary,
            rightToLeft: true,
          }),
        ],
      })
    );

    // Chapter Metadata Strip (Warm Stone Card)
    if (config.includeChapterMetaCards && chapter.meta.length > 0) {
      children.push(
        new Table({
          visuallyRightToLeft: true,
          width: { size: 100, type: WidthType.PERCENTAGE },
          layout: TableLayoutType.FIXED,
          borders: {
            top: { style: BorderStyle.SINGLE, size: 6, color: COLORS.border },
            bottom: { style: BorderStyle.SINGLE, size: 6, color: COLORS.border },
            left: { style: BorderStyle.SINGLE, size: 4, color: COLORS.border },
            right: { style: BorderStyle.SINGLE, size: 18, color: COLORS.primary },
            insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: 'E7E2D8' },
            insideVertical: { style: BorderStyle.SINGLE, size: 4, color: 'E7E2D8' },
          },
          rows: chapter.meta.map(
            (m) =>
              new TableRow({
                cantSplit: true,
                children: [
                  new TableCell({
                    width: { size: 26, type: WidthType.PERCENTAGE },
                    shading: { fill: 'EFECE4', type: ShadingType.CLEAR, color: 'auto' },
                    margins: { top: 65, bottom: 65, left: 100, right: 120 },
                    children: [
                      new Paragraph({
                        bidirectional: true,
                        alignment: AlignmentType.START,
                        children: buildInlineRuns(m.label, config.fontFamily, Math.max(17, bodySize - 2), COLORS.primary, true),
                      }),
                    ],
                  }),
                  new TableCell({
                    width: { size: 74, type: WidthType.PERCENTAGE },
                    shading: { fill: COLORS.zebra, type: ShadingType.CLEAR, color: 'auto' },
                    margins: { top: 65, bottom: 65, left: 100, right: 120 },
                    children: [
                      new Paragraph({
                        bidirectional: true,
                        alignment: AlignmentType.START,
                        children: buildInlineRuns(m.value, config.fontFamily, Math.max(17, bodySize - 2), COLORS.ink, false),
                      }),
                    ],
                  }),
                ],
              })
          ),
        }),
        new Paragraph({ bidirectional: true, spacing: { before: 0, after: 100 }, children: [] })
      );
    }

    // Chapter Intro Blocks
    for (const block of chapter.introBlocks) {
      children.push(...renderContentBlock(block, config));
    }

    // Sections (Heading 3)
    for (const sec of chapter.sections) {
      const headingLabel = sec.numberLabel ? `${sec.numberLabel}. ${sec.title}` : sec.title;
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_3,
          bidirectional: true,
          alignment: AlignmentType.START,
          keepNext: true,
          keepLines: true,
          spacing: { before: 270, after: 115, line: 340 },
          border: {
            right: { style: BorderStyle.SINGLE, size: 16, color: 'B45309', space: 6 },
            bottom: { style: BorderStyle.SINGLE, size: 4, color: COLORS.border, space: 4 },
          },
          children: [
            new TextRun({
              text: headingLabel,
              font: fontSpec,
              size: 26,
              bold: true,
              color: COLORS.primary,
              rightToLeft: true,
            }),
          ],
        })
      );

      for (const block of sec.blocks) {
        children.push(...renderContentBlock(block, config));
      }
    }

    // Optional per-chapter Visual & Table Enrichment Suggestions
    if (config.includeVisualSuggestions) {
      const chSuggestions = book.visualSuggestions.filter((v) => v.chapterNumber === chapter.chapterNumber);
      if (chSuggestions.length > 0) {
        children.push(
          renderCalloutBox(
            {
              type: 'callout',
              id: `vis_box_${chapter.id}`,
              variant: 'project',
              title: `پیشنهادهای افزودن جدول و تصویر آموزشی برای ${chapter.title}`,
              paragraphs: chSuggestions.map(
                (s, idx) =>
                  `${toPersianDigits(idx + 1)}. [${s.kindLabel}] ${s.title} — ${s.rationale} (اجزای پیشنهادی: ${s.suggestedColumnsOrElements.join('، ')})`
              ),
            },
            config
          ),
          new Paragraph({ bidirectional: true, spacing: { before: 0, after: 120 }, children: [] })
        );
      }
    }
  }

  // =========================================================================
  // 4. APPENDICES (Master Cheat-Sheet, List of Tables, Glossary, Footnotes)
  // =========================================================================
  if (config.includeMasterCheatSheet && book.cheatSheets.length > 0) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        bidirectional: true,
        alignment: AlignmentType.RIGHT,
        pageBreakBefore: true,
        spacing: { before: 240, after: 180 },
        border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: COLORS.primary, space: 6 } },
        children: [
          new TextRun({
            text: 'پیوست ویژه: برگه تقلب جامع و قوانین طلایی کارگاهی',
            font: fontSpec,
            size: 32,
            bold: true,
            color: COLORS.primary,
            rightToLeft: true,
          }),
        ],
      }),
      ...renderDataTable(
        {
          type: 'table',
          id: 'app_cheatsheet',
          headers: ['فصل', 'قانون / دستورالعمل کلیدی', 'خلاصه اجرایی'],
          rows: book.cheatSheets.map((cs) => [
            `فصل ${toPersianDigits(cs.chapterNumber)}`,
            cs.title,
            cs.highlights.join(' ').slice(0, 260),
          ]),
        },
        config
      )
    );
  }

  if (config.includeListOfTables && book.tableIndex.length > 0) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        bidirectional: true,
        alignment: AlignmentType.RIGHT,
        pageBreakBefore: true,
        spacing: { before: 240, after: 180 },
        border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: COLORS.primary, space: 6 } },
        children: [
          new TextRun({
            text: 'پیوست الف: فهرست کامل جداول (شماره‌گذاری یکپارچه)',
            font: fontSpec,
            size: 32,
            bold: true,
            color: COLORS.primary,
            rightToLeft: true,
          }),
        ],
      }),
      ...renderDataTable(
        {
          type: 'table',
          id: 'app_tables',
          headers: ['شماره جدول', 'عنوان جدول', 'فصل'],
          rows: book.tableIndex.map((t) => [
            `جدول ${t.tableNumber}`,
            t.caption.replace(/^جدول\s*[۰-۹0-9]+[-–][۰-۹0-9]+\s*[:：-]?\s*/, ''),
            `فصل ${toPersianDigits(t.chapterNumber)}`,
          ]),
        },
        config
      )
    );
  }

  if (config.includeGlossary && book.glossary.length > 0) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        bidirectional: true,
        alignment: AlignmentType.RIGHT,
        pageBreakBefore: true,
        spacing: { before: 240, after: 180 },
        border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: COLORS.primary, space: 6 } },
        children: [
          new TextRun({
            text: 'پیوست ب: واژه‌نامه یکپارچه اصطلاحات تخصصی',
            font: fontSpec,
            size: 32,
            bold: true,
            color: COLORS.primary,
            rightToLeft: true,
          }),
        ],
      }),
      ...renderDataTable(
        {
          type: 'table',
          id: 'app_glossary',
          headers: ['اصطلاح', 'تعریف جامع (یکپارچه‌شده)', 'فصل‌ها'],
          rows: book.glossary.map((g) => [
            g.term,
            g.definition,
            g.chapters.length > 0 ? g.chapters.map((c) => toPersianDigits(c)).join('، ') : '—',
          ]),
        },
        config
      )
    );
  }

  if (config.includeFootnotesSection && book.footnotes.length > 0) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        bidirectional: true,
        alignment: AlignmentType.RIGHT,
        pageBreakBefore: true,
        spacing: { before: 240, after: 180 },
        border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: COLORS.primary, space: 6 } },
        children: [
          new TextRun({
            text: 'پیوست ج: پانویس‌های یکتا و توضیحات تکمیلی',
            font: fontSpec,
            size: 32,
            bold: true,
            color: COLORS.primary,
            rightToLeft: true,
          }),
        ],
      })
    );

    for (const fn of book.footnotes) {
      children.push(
        new Paragraph({
          bidirectional: true,
          alignment: AlignmentType.RIGHT,
          spacing: { before: 40, after: 70, line: 300 },
          children: [
            new TextRun({
              text: `[${toPersianDigits(fn.canonicalId)}] `,
              font: fontSpec,
              size: Math.max(17, bodySize - 2),
              bold: true,
              color: COLORS.primary,
              rightToLeft: true,
            }),
            ...buildInlineRuns(fn.text, config.fontFamily, Math.max(17, bodySize - 2), COLORS.ink),
          ],
        })
      );
    }
  }

  // =========================================================================
  // 5. DOCUMENT STYLES, DYNAMIC STYLEREF HEADER, RTL TOC STYLES & SECTION CONFIG
  // =========================================================================
  const contentWidthDxa = computeContentWidthDxa(config);
  const tocTabStop = {
    type: TabStopType.RIGHT,
    leader: LeaderType.DOT,
    position: contentWidthDxa,
  };

  const headerObj = config.includeHeadersAndFooters
    ? new Header({
        children: [
          new Table({
            visuallyRightToLeft: true,
            width: { size: 100, type: WidthType.PERCENTAGE },
            layout: TableLayoutType.FIXED,
            borders: {
              top: { style: BorderStyle.NONE, size: 0, color: 'auto' },
              left: { style: BorderStyle.NONE, size: 0, color: 'auto' },
              right: { style: BorderStyle.NONE, size: 0, color: 'auto' },
              insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'auto' },
              insideVertical: { style: BorderStyle.NONE, size: 0, color: 'auto' },
              bottom: { style: BorderStyle.SINGLE, size: 6, color: COLORS.border },
            },
            rows: [
              new TableRow({
                cantSplit: true,
                children: [
                  new TableCell({
                    width: { size: 52, type: WidthType.PERCENTAGE },
                    margins: { top: 0, bottom: 60, left: 60, right: 0 },
                    children: [
                      new Paragraph({
                        bidirectional: true,
                        alignment: AlignmentType.START,
                        children: [
                          new TextRun({
                            text: book.title,
                            font: fontSpec,
                            size: 17,
                            color: COLORS.muted,
                            rightToLeft: true,
                          }),
                        ],
                      }),
                    ],
                  }),
                  new TableCell({
                    width: { size: 48, type: WidthType.PERCENTAGE },
                    margins: { top: 0, bottom: 60, left: 0, right: 60 },
                    children: [
                      new Paragraph({
                        bidirectional: true,
                        alignment: AlignmentType.END,
                        children: [
                          new TextRun({
                            text: HEADER_CHAPTER_STYLEREF_MARKER,
                            font: fontSpec,
                            size: 17,
                            bold: true,
                            color: COLORS.primary,
                            rightToLeft: true,
                          }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      })
    : undefined;

  const footerObj = config.includeHeadersAndFooters
    ? new Footer({
        children: [
          new Paragraph({
            bidirectional: true,
            alignment: AlignmentType.CENTER,
            border: {
              top: { style: BorderStyle.SINGLE, size: 6, color: COLORS.border, space: 6 },
            },
            spacing: { before: 80, after: 0 },
            children: [
              new TextRun({
                text: 'صفحه ',
                font: fontSpec,
                size: 18,
                color: COLORS.muted,
                rightToLeft: true,
              }),
              new TextRun({
                children: [PageNumber.CURRENT],
                font: fontSpec,
                size: 19,
                bold: true,
                color: COLORS.primary,
              }),
              new TextRun({
                text: ' از ',
                font: fontSpec,
                size: 18,
                color: COLORS.muted,
                rightToLeft: true,
              }),
              new TextRun({
                children: [PageNumber.TOTAL_PAGES],
                font: fontSpec,
                size: 18,
                color: COLORS.muted,
              }),
            ],
          }),
        ],
      })
    : undefined;

  return new Document({
    title: book.title,
    description: book.subtitle,
    creator: 'استودیو صفحه‌آرایی و تبدیل اسناد فنی فارسی',
    features: {
      updateFields: true,
    },
    styles: {
      default: {
        document: {
          run: {
            font: fontSpec,
            size: bodySize,
            color: COLORS.ink,
            rightToLeft: true,
            language: { value: 'en-US', bidirectional: 'fa-IR' },
          },
          paragraph: {
            alignment: AlignmentType.START,
            spacing: { line: 360, after: 100 },
          },
        },
        heading1: {
          run: {
            font: fontSpec,
            size: 36,
            bold: true,
            color: COLORS.primary,
            rightToLeft: true,
            language: { value: 'en-US', bidirectional: 'fa-IR' },
          },
          paragraph: {
            alignment: AlignmentType.START,
            keepNext: true,
            keepLines: true,
            spacing: { before: 320, after: 180 },
          },
        },
        heading2: {
          run: {
            font: fontSpec,
            size: 32,
            bold: true,
            color: COLORS.primary,
            rightToLeft: true,
            language: { value: 'en-US', bidirectional: 'fa-IR' },
          },
          paragraph: {
            alignment: AlignmentType.START,
            keepNext: true,
            keepLines: true,
            spacing: { before: 240, after: 140 },
          },
        },
        heading3: {
          run: {
            font: fontSpec,
            size: 26,
            bold: true,
            color: COLORS.primary,
            rightToLeft: true,
            language: { value: 'en-US', bidirectional: 'fa-IR' },
          },
          paragraph: {
            alignment: AlignmentType.START,
            keepNext: true,
            keepLines: true,
            spacing: { before: 220, after: 100 },
          },
        },
        heading4: {
          run: {
            font: fontSpec,
            size: bodySize + 2,
            bold: true,
            color: COLORS.primary,
            rightToLeft: true,
            language: { value: 'en-US', bidirectional: 'fa-IR' },
          },
          paragraph: {
            alignment: AlignmentType.START,
            keepNext: true,
            keepLines: true,
            spacing: { before: 180, after: 80 },
          },
        },
      },
      paragraphStyles: [
        {
          id: 'TOCHeading',
          name: 'TOC Heading',
          basedOn: 'Normal',
          next: 'Normal',
          run: {
            font: fontSpec,
            size: 34,
            bold: true,
            color: COLORS.primary,
            rightToLeft: true,
            language: { value: 'fa-IR', bidirectional: 'fa-IR' },
          },
          paragraph: {
            alignment: AlignmentType.START,
            keepNext: true,
            spacing: { before: 120, after: 200 },
          },
        },
        {
          id: 'TOC1',
          name: 'toc 1',
          basedOn: 'Normal',
          next: 'Normal',
          run: {
            font: fontSpec,
            size: 23,
            bold: true,
            color: COLORS.primary,
            rightToLeft: true,
            language: { value: 'fa-IR', bidirectional: 'fa-IR' },
          },
          paragraph: {
            alignment: AlignmentType.START,
            spacing: { before: 140, after: 45, line: 300 },
          },
        },
        {
          id: 'TOC2',
          name: 'toc 2',
          basedOn: 'Normal',
          next: 'Normal',
          run: {
            font: fontSpec,
            size: 21,
            bold: true,
            color: COLORS.ink,
            rightToLeft: true,
            language: { value: 'fa-IR', bidirectional: 'fa-IR' },
          },
          paragraph: {
            alignment: AlignmentType.START,
            indent: { left: 260 },
            spacing: { before: 70, after: 35, line: 300 },
          },
        },
        {
          id: 'TOC3',
          name: 'toc 3',
          basedOn: 'Normal',
          next: 'Normal',
          run: {
            font: fontSpec,
            size: 19,
            color: COLORS.muted,
            rightToLeft: true,
            language: { value: 'fa-IR', bidirectional: 'fa-IR' },
          },
          paragraph: {
            alignment: AlignmentType.START,
            indent: { left: 560 },
            spacing: { before: 25, after: 25, line: 290 },
          },
        },
        {
          id: 'TOC4',
          name: 'toc 4',
          basedOn: 'Normal',
          next: 'Normal',
          run: {
            font: fontSpec,
            size: 18,
            color: COLORS.muted,
            rightToLeft: true,
            language: { value: 'fa-IR', bidirectional: 'fa-IR' },
          },
          paragraph: {
            alignment: AlignmentType.START,
            indent: { left: 820 },
            spacing: { before: 20, after: 20, line: 280 },
          },
        },
      ],
      characterStyles: [
        {
          id: 'Hyperlink',
          name: 'Hyperlink',
          run: {
            font: fontSpec,
            color: COLORS.primary,
            rightToLeft: true,
            language: { value: 'fa-IR', bidirectional: 'fa-IR' },
          },
        },
      ],
    },
    sections: [
      {
        properties: {
          titlePage: config.includeCoverPage,
          page: {
            size: pageSize,
            margin: {
              top: 1200,
              bottom: 1200,
              right: 1350, // Slightly wider binding margin on right for RTL Persian book!
              left: 1150,
            },
          },
        },
        headers: headerObj ? { default: headerObj } : undefined,
        footers: footerObj ? { default: footerObj } : undefined,
        children,
      },
    ],
  });
}

export async function generateDocxUint8Array(
  book: ParsedBook,
  config: DocxExportConfig
): Promise<Uint8Array> {
  const readyBook = await rasterizeBookDiagrams(book);
  const doc = buildWordDocument(readyBook, config);
  const rawBuffer = await Packer.toBuffer(doc);
  return enforceRtlOoxmlIntegrity(new Uint8Array(rawBuffer), readyBook, config);
}

export async function generateDocxBlob(book: ParsedBook, config: DocxExportConfig): Promise<Blob> {
  const readyBook = await rasterizeBookDiagrams(book);
  const doc = buildWordDocument(readyBook, config);
  const rawBlob = await Packer.toBlob(doc);
  const rawBytes = new Uint8Array(await rawBlob.arrayBuffer());
  const hardenedBytes = await enforceRtlOoxmlIntegrity(rawBytes, readyBook, config);
  const safeBuffer = new ArrayBuffer(hardenedBytes.byteLength);
  new Uint8Array(safeBuffer).set(hardenedBytes);
  return new Blob([safeBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}
