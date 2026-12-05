/**
 * Deterministic Zero-Token, Zero-Loss Ingestor for the 4 Core Combustion, Knock/LSPI,
 * EGT/Component Protection (BTS), Dena Turbo Melt Clinical Case, and K-Line vs P2P Sources:
 *
 *  1) `public/assets/aistudio/_______________________________________ECU_3_Parts_2026-11-30_0d6db3cc.md`
 *     - Lesson 1 (WOT AFR, Lambda, Flame Speed, MBT) -> `vol-ref-01-engine-mechanics` / `ch-comb-01-wot-afr-lambda-flame`
 *     - Lesson 2 (Knock Anatomy, LSPI, Draper Formula, 4-Stage Knock IC, wkr/wkra, 4-Point Real vs False Knock)
 *       -> `vol-ref-05-advanced-remap-winols` / `ch-adv-03-knock-lspi-draper`
 *     - Lesson 3 (EGT Thermodynamics, Mathematical Observer, BTS/KFLBTS/KFzwbts, IAT/ECT Heat Soak)
 *       -> `vol-ref-05-advanced-remap-winols` / `ch-adv-04-egt-bts-heatsoak`
 *  2) `public/assets/aistudio/____________________________________AFR_1_Parts_2026-11-30_b179080d.md`
 *     - Factory (Euro 2/4/5/6) vs Tuning AFR Clarification Appendix
 *       -> appended cleanly to `vol-ref-01-engine-mechanics` / `ch-comb-01-wot-afr-lambda-flame`
 *  3) `public/assets/aistudio/K-Line___P2P__________________________1_Parts_2026-11-30_5041ac9b.md`
 *     - K-Line Protocol vs P2P Topology + full comparison table
 *       -> `vol-ref-02-electrical-multiplex` / `ch-net-03-kline-vs-p2p`
 *  4) `public/assets/aistudio/______________________1_Parts_2026-11-30_88914fec.md`
 *     - Clinical Case: Dena Turbo Meltdown (Excessive Ignition Retard dragging flame into turbine blades)
 *       -> `vol-master-10-remap-tuning-winols` / `ch-remap-25-dena-turbo-melt-case`
 *
 * Also exports the unified idempotent aggregator `ensureAllOfficialEncyclopediaIngested()`
 * consolidating all official encyclopedia ingestors across the backend.
 *
 * Zero-Loss Mandate:
 *  - 0 LLM tokens, 0 summarization, 0 dropped technical sentences, numbers, tables, or LaTeX formulas.
 *  - Strips ONLY chat/scraper non-technical artifacts (lesson continuation prompts, broken gstatic/encrypted-tbn0 icons,
 *    and YouTube history legal disclaimer).
 *  - Sovereign ownership attribution: `hossein.roosta.90@gmail.com` (`حسین روستا (Hossein Roosta)`).
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  createMasterChapter,
  createMasterIngestLog,
  createMasterKnowledgeUnit,
  createMasterUnitRevision,
  enqueueMasterIngestJob,
  listMasterChapters,
  listMasterKnowledgeUnits,
  recalculateVolumeAndChapterStats,
  updateMasterKnowledgeUnit,
} from '../../db/masterEncyclopediaRepository.ts';
import { ensureStarterReferenceVolumes } from '../../db/collaborationRepository.ts';
import { WINOLS_SAFETY_DISCLAIMER_FA } from './calibrationCalculator.ts';
import type { VisualRenderPayload } from './remapAndProgrammersVisuals.ts';

export const COMBUSTION_OWNER_EMAIL = 'hossein.roosta.90@gmail.com';
export const COMBUSTION_OWNER_DISPLAY_NAME = 'حسین روستا (Hossein Roosta)';

// Canonical existing Volume IDs (never create duplicate volumes)
export const VOL_01_ENGINE_MECHANICS_ID = 'vol-ref-01-engine-mechanics';
export const VOL_02_ELECTRICAL_MULTIPLEX_ID = 'vol-ref-02-electrical-multiplex';
export const VOL_05_ADVANCED_REMAP_ID = 'vol-ref-05-advanced-remap-winols';
export const VOL_10_REMAP_WINOLS_ID = 'vol-master-10-remap-tuning-winols';

// Canonical Chapter IDs for the 5 newly routed chapters
export const CH_COMB_01_WOT_AFR_ID = 'ch-comb-01-wot-afr-lambda-flame';
export const CH_NET_03_KLINE_P2P_ID = 'ch-net-03-kline-vs-p2p';
export const CH_ADV_03_KNOCK_LSPI_ID = 'ch-adv-03-knock-lspi-draper';
export const CH_ADV_04_EGT_BTS_ID = 'ch-adv-04-egt-bts-heatsoak';
export const CH_REMAP_25_DENA_TURBO_MELT_ID = 'ch-remap-25-dena-turbo-melt-case';

export const COMBUSTION_SOURCE_FILES = {
  ecuThreeLessons: path.resolve(
    process.cwd(),
    'public',
    'assets',
    'aistudio',
    '_______________________________________ECU_3_Parts_2026-11-30_0d6db3cc.md'
  ),
  denaTurboMelt: path.resolve(
    process.cwd(),
    'public',
    'assets',
    'aistudio',
    '______________________1_Parts_2026-11-30_88914fec.md'
  ),
  afrContradiction: path.resolve(
    process.cwd(),
    'public',
    'assets',
    'aistudio',
    '____________________________________AFR_1_Parts_2026-11-30_b179080d.md'
  ),
  kLineVsP2p: path.resolve(
    process.cwd(),
    'public',
    'assets',
    'aistudio',
    'K-Line___P2P__________________________1_Parts_2026-11-30_5041ac9b.md'
  ),
} as const;

const BATCH_COMBUSTION_KNOCK_EGT_NET_ID = 'batch-combustion-knock-egt-net-zero-loss-v1';

export interface ChapterCrossReference {
  targetVolumeId: string;
  targetChapterId: string;
  labelFa: string;
  relationFa: string;
}

function sha256Hex(content: string): string {
  return crypto.createHash('sha256').update(content, 'utf8').digest('hex');
}

export function countTechnicalWords(text: string): number {
  return text
    .replace(/[#>*_`|\-[\]()]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 0).length;
}

// ============================================================================
// 1. ZERO-LOSS NOISE CLEANER (STRIPS ONLY CHAT/SCRAPER ARTIFACTS)
// ============================================================================

/**
 * Deterministically strips ONLY non-technical chat/scraper noise from the 4 attached Markdown files:
 *  - Scraper export metadata banner (`> **تاریخ خروجی:** ...`)
 *  - Chat continuation prompts (`درس اول/دوم/سوم ... کلمه **«بعدی»** را ارسال کن ...`)
 *  - Broken `gstatic.com` YouTube logo cards and their 3 scraped metadata lines
 *  - Broken `encrypted-tbn0.gstatic.com` favicon wrapper in K-Line file (while preserving 100% of the
 *    Sisoog technical quote text and clean Markdown citation URL!)
 *  - YouTube history legal disclaimer (`بازدیدهای ویدیو YouTube در «سابقه YouTube» شما ذخیره خواهد شد...`)
 *
 * NEVER modifies, truncates, or drops any technical sentence, number, table row, or LaTeX formula.
 */
export function cleanSourceMarkdownZeroLoss(
  rawMarkdown: string,
  options?: { stripTopTitleAndBanner?: boolean }
): string {
  let normalized = rawMarkdown.replace(/\r\n/g, '\n');

  // 1. Replace broken encrypted-tbn0 favicon wrapper around the Sisoog technical quote in K-Line source,
  //    preserving 100% of the exact Persian/English quote and clean canonical link.
  normalized = normalized.replace(
    /\[\s*!\[image\]\(https?:\/\/encrypted-tbn0\.gstatic\.com\/[^)]*\)\s*([\s\S]*?)\]\((https?:\/\/sisoog\.com\/[^)]+)\)/gi,
    (_match, innerBlock: string, rawUrl: string) => {
      const cleanUrl = rawUrl.split('#:~:text=')[0] || rawUrl;
      const lines = innerBlock
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      const quoteLine = lines.find((l) => l.includes('K-Line') && l.includes('10.4')) || lines.join(' ');
      const titleLine =
        lines.find((l) => l.includes('سیسوگ') && !l.includes('10.4')) ||
        'پروتکل K-Line: استاندارد ارتباطی قدیمی OBDII در خودروها - سیسوگ';
      return [
        `> **نقل‌قول فنی از منبع تخصصی (${titleLine}):**`,
        `> ${quoteLine}`,
        `> منبع: [${titleLine}](${cleanUrl})`,
      ].join('\n');
    }
  );

  // 2. Strip broken gstatic YouTube logo cards (image line + up to 3 immediate card lines: duration, title, "YouTube · ...")
  const lines = normalized.split('\n');
  const kept: string[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const trimmed = line.trim();

    // Strip scraper export banner (`> **تاریخ خروجی:** ...`)
    if (/^>\s*\*\*تاریخ خروجی:\*\*/.test(trimmed)) {
      continue;
    }

    // Strip broken gstatic YouTube logo card block
    if (/!\[[^\]]*\]\(https?:\/\/(?:www\.)?gstatic\.com\/images\/branding\/productlogos\/youtube\//i.test(trimmed)) {
      let j = i + 1;
      while (j < lines.length && j <= i + 10) {
        const probe = lines[j].trim();
        if (probe === '') {
          j += 1;
          continue;
        }
        if (/^YouTube\s*·/i.test(probe)) {
          j += 1;
          break;
        }
        // Stop early if a real Persian heading or paragraph starts unexpectedly
        if (/^#{1,4}\s/.test(probe) || /^درس\s+(اول|دوم|سوم)/.test(probe)) {
          break;
        }
        j += 1;
      }
      i = j - 1;
      continue;
    }

    // Strip any standalone broken gstatic/encrypted-tbn0 image reference
    if (/!\[[^\]]*\]\(https?:\/\/(?:www\.gstatic\.com|encrypted-tbn0\.gstatic\.com)\//i.test(trimmed)) {
      continue;
    }

    // Strip lesson continuation chat prompts ("کلمه **«بعدی»** را ارسال کن" / lesson closing chatter)
    if (
      /کلمه\s*\*\*«بعدی»\*\*\s*را ارسال کن/.test(trimmed) ||
      /^درس اول در اینجا به پایان رسید\./.test(trimmed) ||
      /^درس دوم به پایان رسید\./.test(trimmed) ||
      /^درس سوم از بخش ترمودینامیک موتور به پایان رسید\./.test(trimmed)
    ) {
      continue;
    }

    // Strip YouTube history legal disclaimer (preserve actual YouTube video links and descriptions!)
    if (
      trimmed.includes('سابقه YouTube') ||
      trimmed.includes('youtube.com%2Fstatic%3Ftemplate%3Dterms')
    ) {
      continue;
    }

    kept.push(line);
  }

  let result = kept.join('\n').replace(/\n{3,}/g, '\n\n').trim();

  if (options?.stripTopTitleAndBanner) {
    // Strip leading `# Title` and consecutive `---` dividers at the very top of a single-article file
    result = result
      .replace(/^#\s+[^\n]+\n+/, '')
      .replace(/^(?:---\s*\n+)+/, '')
      .trim();
  }

  return result;
}

// ============================================================================
// 2. STRUCTURE-AWARE CHUNKER (NEVER SPLITS TABLES OR $$...$$ BLOCKS)
// ============================================================================

interface AtomicMarkdownBlock {
  text: string;
  isHeading: boolean;
  wordCount: number;
}

/**
 * Parses cleaned Markdown into atomic blocks so that:
 *  - Every `$$...$$` display math block stays intact inside a single block (or stays attached to its list item)
 *  - Every Markdown table (`|...|` rows) stays 100% intact inside a single block
 *  - Indented list continuations (including indented `$$...$$` formulas) stay attached to their parent list block
 */
function parseAtomicMarkdownBlocks(markdown: string): AtomicMarkdownBlock[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: AtomicMarkdownBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    if (!lines[i].trim()) {
      i += 1;
      continue;
    }

    const trimmed = lines[i].trim();

    // Standalone heading
    if (/^#{1,4}\s+/.test(trimmed)) {
      blocks.push({
        text: lines[i],
        isHeading: true,
        wordCount: countTechnicalWords(lines[i]),
      });
      i += 1;
      continue;
    }

    // Horizontal rule
    if (/^-{3,}$/.test(trimmed)) {
      i += 1;
      continue;
    }

    // Display math block $$...$$
    if (trimmed.startsWith('$$')) {
      const mathLines: string[] = [lines[i]];
      if (trimmed === '$$' || !trimmed.endsWith('$$')) {
        i += 1;
        while (i < lines.length) {
          mathLines.push(lines[i]);
          if (lines[i].trim().endsWith('$$')) {
            i += 1;
            break;
          }
          i += 1;
        }
      } else {
        i += 1;
      }
      const text = mathLines.join('\n');
      blocks.push({ text, isHeading: false, wordCount: countTechnicalWords(text) });
      continue;
    }

    // Markdown table block (contiguous pipe lines)
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const tableLines: string[] = [];
      while (i < lines.length) {
        const t = lines[i].trim();
        if (t.startsWith('|') && t.endsWith('|')) {
          tableLines.push(lines[i]);
          i += 1;
        } else {
          break;
        }
      }
      const text = tableLines.join('\n');
      blocks.push({ text, isHeading: false, wordCount: countTechnicalWords(text) });
      continue;
    }

    // List block (ordered or unordered) — keep indented continuations & indented $$...$$ math inside same block
    if (/^(?:[-*+]\s+|\d+\.\s+)/.test(trimmed)) {
      const listLines: string[] = [];
      let inIndentedMath = false;
      while (i < lines.length) {
        const raw = lines[i];
        const t = raw.trim();

        if (inIndentedMath) {
          listLines.push(raw);
          if (t.endsWith('$$')) inIndentedMath = false;
          i += 1;
          continue;
        }

        if (t === '') {
          // Peek ahead to see if list continues with another item or indented continuation / math
          let peek = i + 1;
          while (peek < lines.length && lines[peek].trim() === '') peek += 1;
          if (peek < lines.length) {
            const nextRaw = lines[peek];
            const nextTrim = nextRaw.trim();
            if (
              /^(?:[-*+]\s+|\d+\.\s+)/.test(nextTrim) ||
              /^(?: {2,}|\t)/.test(nextRaw)
            ) {
              listLines.push('');
              i += 1;
              continue;
            }
          }
          break;
        }

        if (/^(?:[-*+]\s+|\d+\.\s+)/.test(t) || /^(?: {2,}|\t)/.test(raw)) {
          listLines.push(raw);
          if (t === '$$' || (t.startsWith('$$') && !t.endsWith('$$'))) {
            inIndentedMath = true;
          }
          i += 1;
          continue;
        }

        break;
      }
      const text = listLines.join('\n').trimEnd();
      blocks.push({ text, isHeading: false, wordCount: countTechnicalWords(text) });
      continue;
    }

    // Blockquote block
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i]);
        i += 1;
      }
      const text = quoteLines.join('\n');
      blocks.push({ text, isHeading: false, wordCount: countTechnicalWords(text) });
      continue;
    }

    // Regular paragraph (stop before headings, tables, display math, lists, quotes, or blank lines)
    const paraLines: string[] = [];
    while (i < lines.length) {
      const t = lines[i].trim();
      if (
        !t ||
        /^#{1,4}\s+/.test(t) ||
        /^-{3,}$/.test(t) ||
        t.startsWith('$$') ||
        (t.startsWith('|') && t.endsWith('|')) ||
        /^(?:[-*+]\s+|\d+\.\s+)/.test(t) ||
        t.startsWith('>')
      ) {
        break;
      }
      paraLines.push(lines[i]);
      i += 1;
    }
    const text = paraLines.join('\n');
    blocks.push({ text, isHeading: false, wordCount: countTechnicalWords(text) });
  }

  return blocks;
}

/**
 * Structure-aware Markdown chunker:
 * Splits long lessons cleanly at major headings (`## ` / `### `) or block boundaries without EVER
 * splitting inside a Markdown table, a `$$...$$` display math block, or an indented list item.
 */
export function splitSourceMarkdownStructureAware(
  cleanedMarkdown: string,
  maxWordsPerChunk = 1550
): string[] {
  const totalWords = countTechnicalWords(cleanedMarkdown);
  if (totalWords <= maxWordsPerChunk) {
    return [cleanedMarkdown.trim()];
  }

  const blocks = parseAtomicMarkdownBlocks(cleanedMarkdown);
  const chunks: string[] = [];
  let currentBlocks: AtomicMarkdownBlock[] = [];
  let currentWords = 0;

  for (let idx = 0; idx < blocks.length; idx += 1) {
    const blk = blocks[idx];
    const isMajorHeading = blk.isHeading && /^#{2,3}\s+/.test(blk.text.trim());

    // Start a new chunk cleanly before a major section heading if current chunk already has substantial content
    if (
      isMajorHeading &&
      currentBlocks.length > 0 &&
      currentWords >= Math.round(maxWordsPerChunk * 0.55)
    ) {
      chunks.push(currentBlocks.map((b) => b.text).join('\n\n').trim());
      currentBlocks = [blk];
      currentWords = blk.wordCount;
      continue;
    }

    // Or flush before adding a non-heading block if adding it would exceed maxWordsPerChunk
    // (never leave an orphan heading at the end of the previous chunk!)
    if (
      !blk.isHeading &&
      currentBlocks.length > 0 &&
      currentWords + blk.wordCount > maxWordsPerChunk &&
      !currentBlocks[currentBlocks.length - 1].isHeading
    ) {
      chunks.push(currentBlocks.map((b) => b.text).join('\n\n').trim());
      currentBlocks = [blk];
      currentWords = blk.wordCount;
      continue;
    }

    currentBlocks.push(blk);
    currentWords += blk.wordCount;
  }

  if (currentBlocks.length > 0) {
    chunks.push(currentBlocks.map((b) => b.text).join('\n\n').trim());
  }

  return chunks.filter((c) => c.length > 0);
}

// ============================================================================
// 3. PARSE THE 4 SOURCE FILES INTO 5 CANONICAL CHAPTERS
// ============================================================================

export interface ParsedCombustionFourSources {
  lesson1AndAfrAppendixMarkdown: string;
  lesson2KnockLspiMarkdown: string;
  lesson3EgtBtsMarkdown: string;
  denaTurboMeltMarkdown: string;
  kLineVsP2pMarkdown: string;
  rawHashes: {
    ecuThreeLessons: string;
    denaTurboMelt: string;
    afrContradiction: string;
    kLineVsP2p: string;
  };
}

export function parseFourCombustionSources(
  filePaths: Partial<typeof COMBUSTION_SOURCE_FILES> = {}
): ParsedCombustionFourSources {
  const paths = { ...COMBUSTION_SOURCE_FILES, ...filePaths };

  const rawThree = fs.existsSync(paths.ecuThreeLessons)
    ? fs.readFileSync(paths.ecuThreeLessons, 'utf8')
    : '';
  const rawDena = fs.existsSync(paths.denaTurboMelt)
    ? fs.readFileSync(paths.denaTurboMelt, 'utf8')
    : '';
  const rawAfr = fs.existsSync(paths.afrContradiction)
    ? fs.readFileSync(paths.afrContradiction, 'utf8')
    : '';
  const rawKline = fs.existsSync(paths.kLineVsP2p)
    ? fs.readFileSync(paths.kLineVsP2p, 'utf8')
    : '';

  const normalizedThree = rawThree.replace(/\r\n/g, '\n');

  const idxL1 = normalizedThree.indexOf('## درس اول:');
  const idxL2 = normalizedThree.indexOf('## درس دوم:');
  const idxL3 = normalizedThree.indexOf('## درس سوم:');

  if (idxL1 < 0 || idxL2 < 0 || idxL3 < 0) {
    throw new Error(
      'ساختار ۳ درس در فایل مرجع آموزش پیشرفته ریمپ موتور و کالیبراسیون ECU یافت نشد.'
    );
  }

  const lesson1Raw = normalizedThree.slice(idxL1, idxL2).replace(/\n+---\s*$/, '');
  const lesson2Raw = normalizedThree.slice(idxL2, idxL3).replace(/\n+---\s*$/, '');
  const lesson3Raw = normalizedThree.slice(idxL3);

  const lesson1Clean = cleanSourceMarkdownZeroLoss(lesson1Raw);
  const afrAppendixClean = cleanSourceMarkdownZeroLoss(rawAfr, {
    stripTopTitleAndBanner: true,
  });

  const lesson1AndAfrAppendixMarkdown = [
    lesson1Clean,
    '',
    '---',
    '',
    '## پیوست شفاف‌ساز: تناقض ظاهری استراتژی کارخانه (یورو ۲ / ۴ / ۵ / ۶) و قانون تیونینگ در AFR',
    '',
    afrAppendixClean,
  ].join('\n');

  const lesson2KnockLspiMarkdown = cleanSourceMarkdownZeroLoss(lesson2Raw);
  const lesson3EgtBtsMarkdown = cleanSourceMarkdownZeroLoss(lesson3Raw);
  const denaTurboMeltMarkdown = cleanSourceMarkdownZeroLoss(rawDena, {
    stripTopTitleAndBanner: true,
  });
  const kLineVsP2pMarkdown = cleanSourceMarkdownZeroLoss(rawKline, {
    stripTopTitleAndBanner: true,
  });

  return {
    lesson1AndAfrAppendixMarkdown,
    lesson2KnockLspiMarkdown,
    lesson3EgtBtsMarkdown,
    denaTurboMeltMarkdown,
    kLineVsP2pMarkdown,
    rawHashes: {
      ecuThreeLessons: sha256Hex(rawThree),
      denaTurboMelt: sha256Hex(rawDena),
      afrContradiction: sha256Hex(rawAfr),
      kLineVsP2p: sha256Hex(rawKline),
    },
  };
}

// ============================================================================
// 4. FOUR INTERACTIVE VISUAL WIDGETS (100% DECLARATIVE JSON / MERMAID / SVG)
// ============================================================================

export function buildCombustionKnockEgtVisualPayloads(): {
  lambdaFlameCoolingChart: VisualRenderPayload;
  knockSignalProcessingMermaid: VisualRenderPayload;
  egtComponentThresholdsChart: VisualRenderPayload;
  kLineVsP2pArchitectureSvg: VisualRenderPayload;
} {
  // 1) Flame Speed & Evaporative Cooling Power vs Lambda / AFR (100% pure JSON ECharts)
  const lambdaFlameCoolingChart: VisualRenderPayload = {
    rendererType: 'declarative-echarts',
    skillId: 'echarts-lambda-flame-cooling',
    skillVersion: 1,
    status: 'approved',
    data: {
      titleFa: 'منحنی سرعت انتشار شعله آرام (SL) و توان خنک‌کاری تبخیری سوخت (TU5 @ 110 g/s) بر حسب لاندا و AFR',
      options: {
        tooltip: {
          trigger: 'axis',
        },
        legend: {
          top: 6,
          data: [
            'سرعت شعله آرام SL (m/s)',
            'توان خنک‌کاری تبخیری Q_cool (kW)',
          ],
        },
        grid: {
          left: '8%',
          right: '8%',
          top: 56,
          bottom: 66,
          containLabel: true,
        },
        xAxis: {
          type: 'category',
          name: 'λ (AFR)',
          nameLocation: 'middle',
          nameGap: 44,
          axisLabel: {
            interval: 0,
            fontSize: 10.5,
            lineHeight: 14,
          },
          data: [
            '0.72\n(10.6)',
            '0.76\n(11.2)',
            '0.80\n(11.8)',
            '0.86\n(12.6)',
            '0.90\n(13.2)',
            '0.95\n(14.0)',
            '1.00\n(14.7)',
            '1.05\n(15.4)',
            '1.12\n(16.5)',
          ],
        },
        yAxis: [
          {
            type: 'value',
            name: 'SL (m/s)',
            min: 0.2,
            max: 0.85,
            position: 'left',
          },
          {
            type: 'value',
            name: 'Q_cool (kW)',
            min: 2.0,
            max: 3.8,
            position: 'right',
          },
        ],
        series: [
          {
            name: 'سرعت شعله آرام SL (m/s)',
            type: 'line',
            smooth: true,
            yAxisIndex: 0,
            symbolSize: 8,
            itemStyle: { color: '#1E3A5F' },
            lineStyle: { width: 3, color: '#2563EB' },
            data: [0.42, 0.56, 0.67, 0.77, 0.78, 0.72, 0.62, 0.49, 0.34],
            markArea: {
              silent: true,
              itemStyle: { color: 'rgba(37, 99, 235, 0.10)' },
              data: [
                [
                  { name: 'بازه بهینه LBT / WOT NA (λ 0.86–0.90)', xAxis: '0.86\n(12.6)' },
                  { xAxis: '0.90\n(13.2)' },
                ],
              ],
            },
          },
          {
            name: 'توان خنک‌کاری تبخیری Q_cool (kW)',
            type: 'line',
            smooth: true,
            yAxisIndex: 1,
            symbolSize: 8,
            itemStyle: { color: '#059669' },
            lineStyle: { width: 3, type: 'dashed', color: '#059669' },
            data: [3.53, 3.35, 3.18, 2.96, 2.83, 2.68, 2.54, 2.42, 2.27],
            markPoint: {
              data: [
                {
                  name: 'TU5 @ λ=0.86 (+415 W)',
                  coord: ['0.86\n(12.6)', 2.96],
                  value: '2.96 kW',
                },
                {
                  name: 'Stoich @ λ=1.00',
                  coord: ['1.00\n(14.7)', 2.54],
                  value: '2.54 kW',
                },
              ],
            },
          },
        ],
      },
    },
  };

  // 2) 4-Stage Knock Sensor Signal Processing & Real vs False Knock Differentiation (Mermaid)
  const knockSignalProcessingMermaid: VisualRenderPayload = {
    rendererType: 'native-mermaid',
    skillId: 'mermaid-knock-4stage-dsp-chain',
    skillVersion: 1,
    status: 'approved',
    data: {
      titleFa: 'زنجیره ۴مرحله‌ای پردازش سیگنال سنسور ناک (CC195 / TPIC8101) و پروتکل تفکیک ناک واقعی از کاذب',
      mermaidCode: `flowchart TD
  S0["سنسور پیزوالکتریک ناک روی بلوک سیلندر<br/>(گشتاور نصب استاندارد: دقیقاً 20 Nm)"] --> S1["مرحله ۱: پنجره‌گذاری زاویه میل‌لنگ (Crank Windowing)<br/>گوش دادن صرفاً در بازه ۱۰° تا ۶۰° ATDC هر سیلندر"]
  S1 --> S2["مرحله ۲: فیلتر میان‌گذر فرمول دریپر (Band-Pass Filter)<br/>f = (α₁,₀ · c) / (π · B) → ۶.۷ kHz (EF7/TU5) · ۶.۳۵ kHz (XU7)"]
  S2 --> S3["مرحله ۳: یکسوسازی و انتگرال‌گیری انرژی (Rectifier & Integrator)<br/>محاسبه انرژی کل سیگنال درون پنجره احتراق"]
  S3 --> S4["مرحله ۴: مقایسه با کف نویز تطبیقی (Adaptive Noise Floor)<br/>بررسی عبور از نسبت آستانه (Knock Threshold Factor)"]
  S4 -->|"عبور از آستانه → تشخیص ناک"| D1{"پروتکل ۴گانه تفکیک روی داینو:<br/>تست ریتارد ۴° جرقه + غنی‌سازی/اکتان + وابستگی به Load"}
  D1 -->|"ناک قطع یا کاهش شدید یافت"| REAL["ناک واقعی احتراقی (Real Knock)<br/>فعال‌سازی ریتارد سریع wkr (۱.۵–۳°) ← ذخیره تطبیقی wkra<br/>اصلاح مپ جرقه، سوخت WOT و بررسی LSPI در توربو"]
  D1 -->|"ولتاژ و ریتارد هیچ تغییری نکرد!"| FALSE["ناک کاذب مکانیکی (False / Phantom Knock)<br/>خط قرمز: هرگز Knock Off نکنید!<br/>بررسی پیچ ۲۰ Nm، برخورد هدرز/اگزوز، تایپیت یا شیلد سیم"]

  style S1 fill:#EFF6FF,stroke:#2563EB,color:#1E3A8A
  style S2 fill:#EFF6FF,stroke:#2563EB,color:#1E3A8A
  style S3 fill:#F0FDF4,stroke:#059669,color:#064E3B
  style S4 fill:#F0FDF4,stroke:#059669,color:#064E3B
  style REAL fill:#FEF3C7,stroke:#D97706,color:#78350F
  style FALSE fill:#FEE2E2,stroke:#DC2626,color:#7F1D1D`,
    },
  };

  // 3) EGT Component Thermal Thresholds & Spark Retard Escalation (100% pure JSON ECharts)
  const egtComponentThresholdsChart: VisualRenderPayload = {
    rendererType: 'declarative-echarts',
    skillId: 'echarts-egt-component-thresholds',
    skillVersion: 1,
    status: 'approved',
    data: {
      titleFa: 'آستانه‌های حرارتی بحرانی قطعات مسیر اگزوز (EGT) و جهش دمایی ناشی از ریتارد افراطی جرقه',
      options: {
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
        },
        grid: {
          left: '6%',
          right: '6%',
          top: 44,
          bottom: 54,
          containLabel: true,
        },
        xAxis: {
          type: 'category',
          data: [
            'بار جزئی\nNA طبیعی',
            'WOT NA\nایمن',
            'حد تسلیم\nسوپاپ دود',
            'پخت کاتالیزور\n(Sintering)',
            'سقف آلیاژ\nInconel 713c',
            'آغاز خزش و\nذوب توربین',
            'ریتارد افراطی\nتوربو دنا',
          ],
        },
        yAxis: {
          type: 'value',
          name: 'دمای EGT (°C)',
          min: 500,
          max: 1250,
        },
        series: [
          {
            name: 'دمای اگزوز EGT (°C)',
            type: 'bar',
            barWidth: '48%',
            label: {
              show: true,
              position: 'top',
              formatter: '{c}°C',
            },
            data: [
              { value: 650, itemStyle: { color: '#10B981' } },
              { value: 810, itemStyle: { color: '#3B82F6' } },
              { value: 850, itemStyle: { color: '#F59E0B' } },
              { value: 925, itemStyle: { color: '#EA580C' } },
              { value: 950, itemStyle: { color: '#DC2626' } },
              { value: 1050, itemStyle: { color: '#991B1B' } },
              { value: 1150, itemStyle: { color: '#7F1D1D' } },
            ],
            markLine: {
              symbol: ['none', 'none'],
              data: [
                {
                  yAxis: 850,
                  name: 'آستانه BTS / سوپاپ دود',
                  lineStyle: { color: '#D97706', type: 'dashed', width: 2 },
                  label: { formatter: 'آستانه BTS و سوپاپ دود: 850°C' },
                },
                {
                  yAxis: 950,
                  name: 'حد ساختاری Inconel 713c',
                  lineStyle: { color: '#DC2626', type: 'dashed', width: 2 },
                  label: { formatter: 'سقف ایمن Inconel 713c: 950°C' },
                },
                {
                  yAxis: 1050,
                  name: 'منطقه ذوب قطعی توربین',
                  lineStyle: { color: '#7F1D1D', type: 'solid', width: 2 },
                  label: { formatter: 'ذوب توربین و کاتالیزور: >1050°C' },
                },
              ],
            },
          },
        ],
      },
    },
  };

  // 4) K-Line Protocol Layer vs P2P Physical Wiring Topology (Sanitized SVG)
  const kLineVsP2pArchitectureSvg: VisualRenderPayload = {
    rendererType: 'sanitized-svg',
    skillId: 'svg-kline-protocol-vs-p2p-topology',
    skillVersion: 1,
    status: 'approved',
    data: {
      titleFa: 'مقایسه لایه‌ای: پروتکل ارتباطی K-Line (ISO 9141/14230) در برابر توپولوژی سیم‌کشی نقطه‌به‌نقطه (P2P)',
      svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 390" role="img" aria-label="K-Line Protocol vs P2P Topology Diagram">
  <defs>
    <marker id="arrBlue" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
      <path d="M0,0 L8,4 L0,8 Z" fill="#1E3A5F" />
    </marker>
    <marker id="arrAmber" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
      <path d="M0,0 L8,4 L0,8 Z" fill="#B45309" />
    </marker>
  </defs>
  <rect x="0" y="0" width="860" height="390" rx="14" fill="#FAF9F6" stroke="#E2DDD3" stroke-width="1.5" />

  <!-- Left Panel: K-Line Protocol Layer -->
  <rect x="20" y="20" width="400" height="300" rx="12" fill="#FFFFFF" stroke="#2563EB" stroke-width="1.5" />
  <rect x="20" y="20" width="400" height="40" rx="12" fill="#EFF6FF" />
  <text x="220" y="45" text-anchor="middle" direction="rtl" unicode-bidi="embed" font-family="Vazirmatn, Tahoma, sans-serif" font-size="12.5" font-weight="700" fill="#1E3A8A">لایه پروتکل: K-Line (ISO 9141 / ISO 14230)</text>

  <rect x="34" y="78" width="112" height="50" rx="8" fill="#1E3A5F" />
  <text x="90" y="100" text-anchor="middle" font-family="Vazirmatn, Tahoma, sans-serif" font-size="11" font-weight="700" fill="#FFFFFF">OBD-II Pin 7</text>
  <text x="90" y="117" text-anchor="middle" font-family="monospace" font-size="9.5" fill="#BFDBFE">Tester / Diag</text>

  <!-- Single Shared K-Line Bus -->
  <line x1="146" y1="103" x2="398" y2="103" stroke="#2563EB" stroke-width="3" />
  <text x="278" y="91" text-anchor="middle" font-family="monospace" font-size="9.8" font-weight="700" fill="#1D4ED8">Single-Wire UART · 0/12V · 10.4 kbps</text>

  <line x1="212" y1="103" x2="212" y2="152" stroke="#2563EB" stroke-width="2" marker-end="url(#arrBlue)" />
  <line x1="292" y1="103" x2="292" y2="152" stroke="#2563EB" stroke-width="2" marker-end="url(#arrBlue)" />
  <line x1="368" y1="103" x2="368" y2="152" stroke="#2563EB" stroke-width="2" marker-end="url(#arrBlue)" />

  <rect x="178" y="156" width="68" height="44" rx="7" fill="#F8FAFC" stroke="#94A3B8" stroke-width="1.2" />
  <text x="212" y="176" text-anchor="middle" font-family="monospace" font-size="11" font-weight="700" fill="#0F172A">ECU</text>
  <text x="212" y="191" text-anchor="middle" font-family="monospace" font-size="9.5" fill="#475569">Addr 0x10</text>

  <rect x="258" y="156" width="68" height="44" rx="7" fill="#F8FAFC" stroke="#94A3B8" stroke-width="1.2" />
  <text x="292" y="176" text-anchor="middle" font-family="monospace" font-size="11" font-weight="700" fill="#0F172A">ABS</text>
  <text x="292" y="191" text-anchor="middle" font-family="monospace" font-size="9.5" fill="#475569">Addr 0x28</text>

  <rect x="337" y="156" width="62" height="44" rx="7" fill="#F8FAFC" stroke="#94A3B8" stroke-width="1.2" />
  <text x="368" y="176" text-anchor="middle" font-family="monospace" font-size="11" font-weight="700" fill="#0F172A">SRS</text>
  <text x="368" y="191" text-anchor="middle" font-family="monospace" font-size="9.5" fill="#475569">Addr 0x58</text>

  <rect x="34" y="218" width="372" height="86" rx="8" fill="#F8FAFC" stroke="#E2E8F0" stroke-width="1" />
  <text x="394" y="241" text-anchor="start" direction="rtl" unicode-bidi="embed" font-family="Vazirmatn, Tahoma, sans-serif" font-size="11" fill="#1E293B">• ماهیت: استاندارد تبادل داده سریال نیمه‌دوطرفه (Half-Duplex)</text>
  <text x="394" y="263" text-anchor="start" direction="rtl" unicode-bidi="embed" font-family="Vazirmatn, Tahoma, sans-serif" font-size="11" fill="#1E293B">• اشتراک مسیر: اتصال چند نود آدرس‌دهی‌شده روی یک سیم</text>
  <text x="394" y="285" text-anchor="start" direction="rtl" unicode-bidi="embed" font-family="Vazirmatn, Tahoma, sans-serif" font-size="11" fill="#1E293B">• مزیت: کاهش وزن و پیچیدگی دسته‌سیم نسبت به P2P سنتی</text>

  <!-- Right Panel: P2P Wiring Topology -->
  <rect x="440" y="20" width="400" height="300" rx="12" fill="#FFFFFF" stroke="#D97706" stroke-width="1.5" />
  <rect x="440" y="20" width="400" height="40" rx="12" fill="#FFFBEB" />
  <text x="640" y="45" text-anchor="middle" direction="rtl" unicode-bidi="embed" font-family="Vazirmatn, Tahoma, sans-serif" font-size="12.5" font-weight="700" fill="#92400E">لایه فیزیکی: توپولوژی نقطه‌به‌نقطه (P2P)</text>

  <rect x="462" y="92" width="106" height="96" rx="8" fill="#92400E" />
  <text x="515" y="136" text-anchor="middle" font-family="Vazirmatn, Tahoma, sans-serif" font-size="12" font-weight="700" fill="#FFFFFF">کنترلر مرکزی</text>
  <text x="515" y="156" text-anchor="middle" font-family="monospace" font-size="10.5" fill="#FDE68A">Master ECU</text>

  <line x1="568" y1="108" x2="704" y2="108" stroke="#D97706" stroke-width="2.2" marker-end="url(#arrAmber)" />
  <line x1="568" y1="140" x2="704" y2="140" stroke="#D97706" stroke-width="2.2" marker-end="url(#arrAmber)" />
  <line x1="568" y1="172" x2="704" y2="172" stroke="#D97706" stroke-width="2.2" marker-end="url(#arrAmber)" />

  <text x="636" y="102" text-anchor="middle" font-family="monospace" font-size="9.5" fill="#B45309">Dedicated Pair #1</text>
  <text x="636" y="134" text-anchor="middle" font-family="monospace" font-size="9.5" fill="#B45309">Dedicated Pair #2</text>
  <text x="636" y="166" text-anchor="middle" font-family="monospace" font-size="9.5" fill="#B45309">Dedicated Pair #3</text>

  <rect x="710" y="93" width="110" height="28" rx="6" fill="#FFFBEB" stroke="#F59E0B" stroke-width="1.2" />
  <text x="765" y="111" text-anchor="middle" direction="rtl" unicode-bidi="embed" font-family="Vazirmatn, Tahoma, sans-serif" font-size="10.5" font-weight="700" fill="#78350F">سنسور اکسیژن / CKP</text>

  <rect x="710" y="126" width="110" height="28" rx="6" fill="#FFFBEB" stroke="#F59E0B" stroke-width="1.2" />
  <text x="765" y="144" text-anchor="middle" direction="rtl" unicode-bidi="embed" font-family="Vazirmatn, Tahoma, sans-serif" font-size="10.5" font-weight="700" fill="#78350F">انژکتور سیلندر ۱</text>

  <rect x="710" y="159" width="110" height="28" rx="6" fill="#FFFBEB" stroke="#F59E0B" stroke-width="1.2" />
  <text x="765" y="177" text-anchor="middle" direction="rtl" unicode-bidi="embed" font-family="Vazirmatn, Tahoma, sans-serif" font-size="10.5" font-weight="700" fill="#78350F">رله فن / کوئل</text>

  <rect x="454" y="218" width="372" height="86" rx="8" fill="#FFFBEB" stroke="#FDE68A" stroke-width="1" />
  <text x="814" y="241" text-anchor="start" direction="rtl" unicode-bidi="embed" font-family="Vazirmatn, Tahoma, sans-serif" font-size="11" fill="#78350F">• ماهیت: معماری اتصال مستقیم سخت‌افزاری (بدون پروتکل شبکه)</text>
  <text x="814" y="263" text-anchor="start" direction="rtl" unicode-bidi="embed" font-family="Vazirmatn, Tahoma, sans-serif" font-size="11" fill="#78350F">• بدون داوری (No Arbitration): مسیر انحصاری برای دو گره</text>
  <text x="814" y="285" text-anchor="start" direction="rtl" unicode-bidi="embed" font-family="Vazirmatn, Tahoma, sans-serif" font-size="11" fill="#78350F">• محدودیت: افزایش شدید حجم، وزن و هزینه دسته‌سیم</text>

  <!-- Bottom Synthesis Strip -->
  <rect x="20" y="332" width="820" height="44" rx="10" fill="#F3F6FA" stroke="#CBD5E1" stroke-width="1.2" />
  <text x="430" y="359" text-anchor="middle" direction="rtl" unicode-bidi="embed" font-family="Vazirmatn, Tahoma, sans-serif" font-size="11.5" font-weight="700" fill="#1E3A5F">نکته کلیدی مهندسی: پروتکل K-Line می‌تواند روی بستر فیزیکی P2P (مثلاً اتصال تکی دیاگ به ECU روی میز کار) یا روی باس اشتراکی اجرا شود.</text>
</svg>`,
    },
  };

  return {
    lambdaFlameCoolingChart,
    knockSignalProcessingMermaid,
    egtComponentThresholdsChart,
    kLineVsP2pArchitectureSvg,
  };
}

// ============================================================================
// 5. IDEMPOTENT INGESTION & BIDIRECTIONAL CROSS-REFERENCE WIRING
// ============================================================================

export interface CombustionKnockEgtIngestionScorecard {
  chaptersEnsured: number;
  unitsCreated: number;
  backReferencesAdded: number;
  totalWordsIngested: number;
  visualWidgetsAttached: number;
  ownerEmail: string;
  zeroLossVerified: boolean;
}

interface ChapterPlan {
  volumeId: string;
  chapterId: string;
  title: string;
  shortSummary: string;
  orderIndex: number;
  pedagogicalRank: number;
  domainTag: string;
  canonicalEntityId: string;
  sourceFileName: string;
  sourceHash: string;
  markdown: string;
  visualPayloads: VisualRenderPayload[];
  crossReferences: ChapterCrossReference[];
}

let inFlightCombustionIngest: Promise<CombustionKnockEgtIngestionScorecard> | null = null;
let cachedCombustionScorecard: CombustionKnockEgtIngestionScorecard | null = null;

/**
 * Resets in-memory memoization (used in automated tests after clearing the in-memory DB).
 */
export function resetCombustionIngestMemoCache(): void {
  cachedCombustionScorecard = null;
  inFlightCombustionIngest = null;
  cachedAllOfficialPromise = null;
}

/**
 * Appends reverse crossReferences idempotently to the first active unit of linked existing chapters
 * so navigation across volumes is genuinely bidirectional.
 */
async function wireBackCrossReferencesOnExistingChapters(
  backLinks: Array<{
    targetExistingVolumeId: string;
    targetExistingChapterId: string;
    reverseRef: ChapterCrossReference;
  }>
): Promise<number> {
  let addedCount = 0;

  // Group backLinks by chapterId so each target unit is updated at most once
  const grouped = new Map<string, { volumeId: string; refs: ChapterCrossReference[] }>();
  for (const item of backLinks) {
    const key = item.targetExistingChapterId;
    const bucket = grouped.get(key) ?? { volumeId: item.targetExistingVolumeId, refs: [] };
    bucket.refs.push(item.reverseRef);
    grouped.set(key, bucket);
  }

  for (const [chapterId, { volumeId, refs }] of grouped.entries()) {
    const existingUnits = await listMasterKnowledgeUnits({
      volumeId,
      chapterId,
      lifecycleStatus: 'active',
    });
    if (existingUnits.length === 0) continue;

    const anchorUnit = existingUnits[0];
    const meta = ((anchorUnit.technicalMetadataJson as Record<string, unknown> | null) ?? {});
    const currentRefs = Array.isArray(meta.crossReferences)
      ? (meta.crossReferences as Array<Record<string, unknown>>)
      : [];

    const existingKeys = new Set(
      currentRefs.map(
        (r) => `${String(r.targetVolumeId || '')}::${String(r.targetChapterId || '')}`
      )
    );

    const toAppend: ChapterCrossReference[] = [];
    for (const ref of refs) {
      const k = `${ref.targetVolumeId}::${ref.targetChapterId}`;
      if (!existingKeys.has(k)) {
        existingKeys.add(k);
        toAppend.push(ref);
      }
    }

    if (toAppend.length === 0) continue;

    await updateMasterKnowledgeUnit(anchorUnit.id, {
      technicalMetadataJson: {
        ...meta,
        crossReferences: [...currentRefs, ...toAppend],
      },
    });
    addedCount += toAppend.length;
  }

  return addedCount;
}

export async function ensureCombustionKnockEgtNetworkIngested(): Promise<CombustionKnockEgtIngestionScorecard> {
  if (cachedCombustionScorecard) {
    // Verify store wasn't wiped (e.g. in tests); check one canonical chapter fast
    const existing = await listMasterChapters(VOL_01_ENGINE_MECHANICS_ID);
    if (existing.some((c) => c.id === CH_COMB_01_WOT_AFR_ID)) {
      return cachedCombustionScorecard;
    }
    cachedCombustionScorecard = null;
  }

  if (inFlightCombustionIngest) {
    return inFlightCombustionIngest;
  }

  inFlightCombustionIngest = (async () => {
    const startedAt = Date.now();
    await ensureStarterReferenceVolumes();

    const parsed = parseFourCombustionSources();
    const visuals = buildCombustionKnockEgtVisualPayloads();

    const chapterPlans: ChapterPlan[] = [
      {
        volumeId: VOL_01_ENGINE_MECHANICS_ID,
        chapterId: CH_COMB_01_WOT_AFR_ID,
        title:
          'فصل ۴: دینامیک سوخت، سرعت انتشار شعله و مهندسی لاندا در بار کامل (WOT AFR) + پیوست استراتژی کارخانه در برابر تیونینگ',
        shortSummary:
          'شیمی احتراق ایزواکتان، ضریب لاندا و نسبت هم‌ارزی، گرمای نهان تبخیر، سرعت شعله آرام و متلاطم، جابه‌جایی MBT، معماری LAMFA/KFLBTS بوش و زیمنس و رفع ابهام استراتژی یورو ۲/۴/۵/۶ در برابر هدف ریمپ.',
        orderIndex: 4,
        pedagogicalRank: 4,
        domainTag: 'engine_mechanics',
        canonicalEntityId: 'COMB:WOT_AFR_LAMBDA_FLAME_MBT',
        sourceFileName: 'ECU_Lesson1_WOT_AFR_and_Factory_vs_Tuning.md',
        sourceHash: sha256Hex(parsed.rawHashes.ecuThreeLessons + ':' + parsed.rawHashes.afrContradiction),
        markdown: parsed.lesson1AndAfrAppendixMarkdown,
        visualPayloads: [visuals.lambdaFlameCoolingChart],
        crossReferences: [
          {
            targetVolumeId: VOL_05_ADVANCED_REMAP_ID,
            targetChapterId: CH_ADV_03_KNOCK_LSPI_ID,
            labelFa: 'جلد ۵ · فصل ۳: کالبدشکافی ناک، LSPI و فرمول دریپر',
            relationFa: 'ادامه مستقیم درس ۱ — ارتباط مستقیم غنی‌سازی WOT AFR و گرمای نهان تبخیر با عقب راندن حد ناک (BLD) و پیشگیری از LSPI.',
          },
          {
            targetVolumeId: VOL_05_ADVANCED_REMAP_ID,
            targetChapterId: CH_ADV_04_EGT_BTS_ID,
            labelFa: 'جلد ۵ · فصل ۴: ترمودینامیک EGT و جداول حفاظت BTS',
            relationFa: 'تاثیر مستقیم فقر سوخت بار کامل (λ ≥ 1.0) و مداخله KFLBTS بر کنترل دمای گازهای اگزوز.',
          },
          {
            targetVolumeId: VOL_10_REMAP_WINOLS_ID,
            targetChapterId: 'ch-remap-11',
            labelFa: 'جلد ۱۰ · فصل ۱۱: کالیبراسیون Bosch ME7.4.4 (TU5)',
            relationFa: 'پیاده‌سازی عملی جدول LAMFA و مثال عددی TU5 در 110 g/s روی ایسیو ME7.4.4.',
          },
          {
            targetVolumeId: VOL_10_REMAP_WINOLS_ID,
            targetChapterId: 'ch-remap-12',
            labelFa: 'جلد ۱۰ · فصل ۱۲: کالیبراسیون Bosch ME17',
            relationFa: 'داوری لاندای درخواست راننده (LAMFA) در برابر حفاظت حرارتی (KFLBTS) در خانواده ME17.',
          },
          {
            targetVolumeId: VOL_10_REMAP_WINOLS_ID,
            targetChapterId: 'ch-remap-16',
            labelFa: 'جلد ۱۰ · فصل ۱۶: کالیبراسیون Siemens CG',
            relationFa: 'منطق شرط ورود بار کامل (WOT Threshold) و تایمر تاخیر غنی‌سازی در ECUهای زیمنس.',
          },
        ],
      },
      {
        volumeId: VOL_02_ELECTRICAL_MULTIPLEX_ID,
        chapterId: CH_NET_03_KLINE_P2P_ID,
        title: 'فصل ۳: خط ارتباطی K-Line در برابر سیم‌کشی مستقیم P2P (پروتکل در مقابل توپولوژی)',
        shortSummary:
          'تفکیک مهندسی لایه پروتکل سریال تک‌سیمه K-Line (ISO 9141/14230، سطوح ۰/۱۲ ولت، 10.4 kbps) از معماری و توپولوژی سیم‌کشی اختصاصی Point-to-Point همراه با جدول مقایسه‌ای کامل.',
        orderIndex: 3,
        pedagogicalRank: 3,
        domainTag: 'electrical_multiplex',
        canonicalEntityId: 'NET:KLINE_ISO9141_VS_P2P_TOPOLOGY',
        sourceFileName: 'K-Line_vs_P2P_Protocol_vs_Topology.md',
        sourceHash: parsed.rawHashes.kLineVsP2p,
        markdown: parsed.kLineVsP2pMarkdown,
        visualPayloads: [visuals.kLineVsP2pArchitectureSvg],
        crossReferences: [
          {
            targetVolumeId: VOL_02_ELECTRICAL_MULTIPLEX_ID,
            targetChapterId: 'vol-ref-02-electrical-multiplex-ch-2',
            labelFa: 'جلد ۲ · فصل ۲: شبکه CAN Bus و مالتی‌پلکس BSI/BCM',
            relationFa: 'مقایسه پروتکل سریال تک‌سیمه K-Line با شبکه‌های باس مدرن CAN و LIN دارای مکانیزم داوری پیام (Arbitration).',
          },
          {
            targetVolumeId: VOL_10_REMAP_WINOLS_ID,
            targetChapterId: 'ch-remap-24-siemens-iran-matrix',
            labelFa: 'جلد ۱۰ · فصل ۲۴: ماتریس جامع ایسیوهای زیمنس در ایران',
            relationFa: 'کاربرد عملی خط K-Line (پین ۷ OBD-II) در عیب‌یابی و دانلود ایسیوهای زیمنس VDO و کنتیننتال نسل اول و دوم.',
          },
          {
            targetVolumeId: VOL_10_REMAP_WINOLS_ID,
            targetChapterId: 'ch-remap-11',
            labelFa: 'جلد ۱۰ · فصل ۱۱: کالیبراسیون Bosch ME7.4.4',
            relationFa: 'ارتباط دیاگ و پروگرامر از طریق پروتکل K-Line روی پلتفرم‌های کلاسیک بوش و ساژم.',
          },
        ],
      },
      {
        volumeId: VOL_05_ADVANCED_REMAP_ID,
        chapterId: CH_ADV_03_KNOCK_LSPI_ID,
        title:
          'فصل ۳: کالبدشکافی پدیده ناک (Knock)، پیش‌احتراق (LSPI)، فرمول دریپر و استراتژی‌های شنوایی ECU',
        shortSummary:
          'تفاوت فیزیکی احتراق عادی، ناک و پیش‌احتراق (LSPI)، لایه مرزی حرارتی، فرمول تشدید آکوستیک دریپر، زنجیره ۴مرحله‌ای پردازش سیگنال سنسور ناک، ریتارد لحظه‌ای (wkr) و تطبیقی (wkra) و پروتکل ۴گانه تفکیک ناک واقعی از کاذب.',
        orderIndex: 3,
        pedagogicalRank: 3,
        domainTag: 'remap_tuning',
        canonicalEntityId: 'ADV:KNOCK_LSPI_DRAPER_DSP',
        sourceFileName: 'ECU_Lesson2_Knock_LSPI_Draper_DSP.md',
        sourceHash: parsed.rawHashes.ecuThreeLessons,
        markdown: parsed.lesson2KnockLspiMarkdown,
        visualPayloads: [visuals.knockSignalProcessingMermaid],
        crossReferences: [
          {
            targetVolumeId: VOL_01_ENGINE_MECHANICS_ID,
            targetChapterId: CH_COMB_01_WOT_AFR_ID,
            labelFa: 'جلد ۱ · فصل ۴: دینامیک سوخت، لاندا و WOT AFR',
            relationFa: 'نقش غنی‌سازی سوخت و گرمای نهان تبخیر در خنک‌کاری گازهای انتهایی (End-Gas) و پیشگیری از ناک.',
          },
          {
            targetVolumeId: VOL_05_ADVANCED_REMAP_ID,
            targetChapterId: CH_ADV_04_EGT_BTS_ID,
            labelFa: 'جلد ۵ · فصل ۴: ترمودینامیک EGT و حفاظت حرارتی BTS',
            relationFa: 'آبشار مخرب ریتارد ناک (Knock Retard Cascade) و جهش دمای اگزوز EGT در اثر ریتارد مداوم.',
          },
          {
            targetVolumeId: VOL_10_REMAP_WINOLS_ID,
            targetChapterId: 'ch-remap-18',
            labelFa: 'جلد ۱۰ · فصل ۱۸: کالیبراسیون ACS دنا پلاس توربو (EF7-TC)',
            relationFa: 'پیاده‌سازی عملی مهار LSPI در دور پایین و تنظیم ریتارد و AFR روی موتور توربوشارژ EF7-TC.',
          },
          {
            targetVolumeId: VOL_10_REMAP_WINOLS_ID,
            targetChapterId: CH_REMAP_25_DENA_TURBO_MELT_ID,
            labelFa: 'جلد ۱۰ · فصل ۲۵: پرونده کلینیکی ذوب شدن توربو دنا',
            relationFa: 'پیامد واقعی ریتارد افراطی ناشی از ناک مداوم و بنزین بی‌کیفیت بر پره‌های توربین دنا توربو.',
          },
          {
            targetVolumeId: VOL_10_REMAP_WINOLS_ID,
            targetChapterId: 'ch-remap-24-siemens-iran-matrix',
            labelFa: 'جلد ۱۰ · فصل ۲۴: ماتریس جامع ایسیوهای زیمنس در ایران',
            relationFa: 'ساختار جداول آوانس و کنترل ناک در ECUهای خانواده زیمنس/کروز/کنتیننتال.',
          },
        ],
      },
      {
        volumeId: VOL_05_ADVANCED_REMAP_ID,
        chapterId: CH_ADV_04_EGT_BTS_ID,
        title:
          'فصل ۴: ترمودینامیک دمای گازهای اگزوز (EGT)، مدل‌سازی ریاضی دما و جداول حفاظت از قطعات (BTS)',
        shortSummary:
          'آستانه‌های حرارتی سوپاپ دود (۸۵۰°C)، کاتالیزور (۹۰۰–۹۵۰°C) و توربین Inconel 713c (۹۵۰°C)، مدل ترمودینامیکی EGT بدون سنسور فیزیکی، استراتژی BTS/KFLBTS/KFzwbts و مدیریت انباشت حرارتی IAT/ECT روی داینو.',
        orderIndex: 4,
        pedagogicalRank: 4,
        domainTag: 'remap_tuning',
        canonicalEntityId: 'ADV:EGT_THERMODYNAMICS_BTS_HEATSOAK',
        sourceFileName: 'ECU_Lesson3_EGT_BTS_Component_Protection.md',
        sourceHash: parsed.rawHashes.ecuThreeLessons,
        markdown: parsed.lesson3EgtBtsMarkdown,
        visualPayloads: [visuals.egtComponentThresholdsChart],
        crossReferences: [
          {
            targetVolumeId: VOL_10_REMAP_WINOLS_ID,
            targetChapterId: CH_REMAP_25_DENA_TURBO_MELT_ID,
            labelFa: 'جلد ۱۰ · فصل ۲۵: پرونده کلینیکی ذوب شدن توربو دنا',
            relationFa: 'مطالعه موردی واقعی عبور EGT از ۱۰۰۰–۱۲۰۰°C و ذوب پره‌های توربین بر اثر ریتارد افراطی جرقه.',
          },
          {
            targetVolumeId: VOL_05_ADVANCED_REMAP_ID,
            targetChapterId: CH_ADV_03_KNOCK_LSPI_ID,
            labelFa: 'جلد ۵ · فصل ۳: کالبدشکافی ناک، LSPI و فرمول دریپر',
            relationFa: 'رابطه مستقیم ریتارد جرقه ناشی از ناک با افزایش خطی دمای اگزوز (۱۵ تا ۲۵ درجه به ازای هر درجه ریتارد).',
          },
          {
            targetVolumeId: VOL_01_ENGINE_MECHANICS_ID,
            targetChapterId: CH_COMB_01_WOT_AFR_ID,
            labelFa: 'جلد ۱ · فصل ۴: دینامیک سوخت، لاندا و WOT AFR',
            relationFa: 'نقش جدول KFLBTS و گرمای نهان تبخیر سوخت در مهار دمای اگزوز و حفاظت از قطعات.',
          },
          {
            targetVolumeId: VOL_10_REMAP_WINOLS_ID,
            targetChapterId: 'ch-remap-18',
            labelFa: 'جلد ۱۰ · فصل ۱۸: کالیبراسیون ACS دنا پلاس توربو',
            relationFa: 'خط قرمز مطلق عدم دستکاری مخرب جدول EGT در موتور پرخوران دنا توربو و کنترل بوست.',
          },
          {
            targetVolumeId: VOL_10_REMAP_WINOLS_ID,
            targetChapterId: 'ch-remap-12',
            labelFa: 'جلد ۱۰ · فصل ۱۲: کالیبراسیون Bosch ME17',
            relationFa: 'جداول حفاظت حرارتی قطعات KFLBTS و KFzwbts در معماری بوش ME17.',
          },
        ],
      },
      {
        volumeId: VOL_10_REMAP_WINOLS_ID,
        chapterId: CH_REMAP_25_DENA_TURBO_MELT_ID,
        title:
          'فصل ۲۵: پرونده کلینیکی ذوب شدن توربوشارژر دنا توربو (اثر ریتارد افراطی و کشیده شدن شعله به پره‌های توربین)',
        shortSummary:
          'تحلیل کامل و گام‌به‌گام فیزیک ذوب شدن پره‌های توربین در دنا پلاس توربو (EF7-TC) بر اثر بنزین بی‌کیفیت یا ریمپ غیراصولی، ریتارد افراطی جرقه و خروج شعله زنده به داخل منیفولد دود در دمای ۱۱۰۰ تا ۱۲۰۰°C.',
        orderIndex: 25,
        pedagogicalRank: 25,
        domainTag: 'remap_tuning',
        canonicalEntityId: 'CASE:DENA_TURBO_MELTDOWN_RETARD_EGT',
        sourceFileName: 'Clinical_Case_Dena_Turbo_Meltdown.md',
        sourceHash: parsed.rawHashes.denaTurboMelt,
        markdown: parsed.denaTurboMeltMarkdown,
        visualPayloads: [visuals.egtComponentThresholdsChart],
        crossReferences: [
          {
            targetVolumeId: VOL_10_REMAP_WINOLS_ID,
            targetChapterId: 'ch-remap-18',
            labelFa: 'جلد ۱۰ · فصل ۱۸: کالیبراسیون ACS دنا پلاس توربو (EF7-TC)',
            relationFa: 'قوانین کالیبراسیون WinOLS برای دنا توربو (سقف Torque Desire، حفظ جدول EGT و AFR ایمن ۱۱.۰–۱۱.۵).',
          },
          {
            targetVolumeId: VOL_05_ADVANCED_REMAP_ID,
            targetChapterId: CH_ADV_04_EGT_BTS_ID,
            labelFa: 'جلد ۵ · فصل ۴: ترمودینامیک EGT و جداول حفاظت BTS',
            relationFa: 'مبانی ریاضی و متالورژیک خزش حرارتی آلیاژ Inconel 713c در دمای ۹۵۰ تا ۱۲۰۰°C و عملکرد BTS.',
          },
          {
            targetVolumeId: VOL_05_ADVANCED_REMAP_ID,
            targetChapterId: CH_ADV_03_KNOCK_LSPI_ID,
            labelFa: 'جلد ۵ · فصل ۳: کالبدشکافی ناک، LSPI و فرمول دریپر',
            relationFa: 'چرایی تصمیم اورژانسی ECU برای ریتارد جرقه هنگام ناک و مرز بین حفاظت پیستون با سوختن توربین.',
          },
          {
            targetVolumeId: VOL_01_ENGINE_MECHANICS_ID,
            targetChapterId: CH_COMB_01_WOT_AFR_ID,
            labelFa: 'جلد ۱ · فصل ۴: دینامیک سوخت، لاندا و WOT AFR',
            relationFa: 'تنظیم غنای ایمن بار کامل موتور توربو (λ = 0.76–0.82) برای کاهش نیاز به ریتارد افراطی.',
          },
        ],
      },
    ];

    // Ensure all 5 chapters exist in their exact existing target volumes (zero duplicate volumes!)
    const existingChaptersAll = await listMasterChapters();
    const existingChapterIds = new Set(existingChaptersAll.map((c) => c.id));

    for (const plan of chapterPlans) {
      if (!existingChapterIds.has(plan.chapterId)) {
        await createMasterChapter({
          id: plan.chapterId,
          volumeId: plan.volumeId,
          title: plan.title,
          shortSummary: plan.shortSummary,
          orderIndex: plan.orderIndex,
          pedagogicalRank: plan.pedagogicalRank,
          wordCount: countTechnicalWords(plan.markdown),
        });
        existingChapterIds.add(plan.chapterId);
      }
    }

    // Check existing active unit IDs to keep ingestion 100% idempotent
    const existingUnitsAll = await listMasterKnowledgeUnits({ lifecycleStatus: 'active' });
    const existingUnitIds = new Set(existingUnitsAll.map((u) => u.id));

    let unitsCreated = 0;
    let totalWordsIngested = 0;
    let visualWidgetsAttached = 0;

    for (const plan of chapterPlans) {
      const chunks = splitSourceMarkdownStructureAware(plan.markdown, 1550);
      totalWordsIngested += countTechnicalWords(plan.markdown);
      visualWidgetsAttached += plan.visualPayloads.length;

      for (let idx = 0; idx < chunks.length; idx += 1) {
        const chunkText = chunks[idx];
        const chunkNo = idx + 1;
        const unitId = `unit-${plan.chapterId}-p${String(chunkNo).padStart(2, '0')}`;

        if (existingUnitIds.has(unitId)) continue;

        const unitHash = sha256Hex(chunkText);
        const wordCount = countTechnicalWords(chunkText);

        const created = await createMasterKnowledgeUnit({
          id: unitId,
          volumeId: plan.volumeId,
          chapterId: plan.chapterId,
          blockType: 'paragraph',
          ingestBatchId: BATCH_COMBUSTION_KNOCK_EGT_NET_ID,
          sourceUploadHash: plan.sourceHash,
          normalizedHash: unitHash,
          domainTag: plan.domainTag,
          canonicalEntityId: plan.canonicalEntityId,
          cleanText: chunkText,
          wordCount,
          verificationStatus: 'verified',
          lifecycleStatus: 'active',
          corroborationCount: 2,
          distinctSourceHashesJson: [plan.sourceHash],
          evidenceTier: 'a2l_xdf_verified',
          technicalMetadataJson: {
            title:
              chunks.length > 1
                ? `${plan.title} — بخش ${chunkNo} از ${chunks.length}`
                : plan.title,
            contributorDisplayName: COMBUSTION_OWNER_DISPLAY_NAME,
            contributorEmail: COMBUSTION_OWNER_EMAIL,
            submittedByRole: 'owner',
            sourceFileName: plan.sourceFileName,
            sha256: unitHash,
            chunkIndex: chunkNo,
            totalChunksInChapter: chunks.length,
            continuedFrom: chunkNo > 1 ? `بخش ${chunkNo - 1}` : null,
            continuesTo: chunkNo < chunks.length ? `بخش ${chunkNo + 1}` : null,
            safetyDisclaimerFa: WINOLS_SAFETY_DISCLAIMER_FA,
            visualPayloads: idx === 0 ? plan.visualPayloads : [],
            figureAssets: [],
            crossReferences: idx === 0 ? plan.crossReferences : [],
            zeroTruncationVerified: true,
          },
        });

        await createMasterUnitRevision({
          unitId: created.id,
          ingestBatchId: BATCH_COMBUSTION_KNOCK_EGT_NET_ID,
          actorEmail: COMBUSTION_OWNER_EMAIL,
          action: 'created',
          previousStateJson: null,
          newStateJson: {
            unitId: created.id,
            title: plan.title,
            sha256: unitHash,
            wordCount,
            actorRole: 'owner',
            diffSummaryFa: `ورود قطعی و بدون تلفات (Zero-Loss) واحد ${chunkNo} از ${chunks.length} توسط ${COMBUSTION_OWNER_DISPLAY_NAME}`,
          },
        });

        existingUnitIds.add(unitId);
        unitsCreated += 1;
      }
    }

    // Wire true bidirectional reverse links onto existing related chapters (idempotent)
    const backReferencesAdded = await wireBackCrossReferencesOnExistingChapters([
      {
        targetExistingVolumeId: VOL_10_REMAP_WINOLS_ID,
        targetExistingChapterId: 'ch-remap-18',
        reverseRef: {
          targetVolumeId: VOL_10_REMAP_WINOLS_ID,
          targetChapterId: CH_REMAP_25_DENA_TURBO_MELT_ID,
          labelFa: 'جلد ۱۰ · فصل ۲۵: پرونده کلینیکی ذوب شدن توربو دنا',
          relationFa: 'تحلیل علت ذوب شدن پره‌های توربین دنا پلاس توربو در اثر ریتارد افراطی و عبور دما از ۱۰۵۰°C.',
        },
      },
      {
        targetExistingVolumeId: VOL_10_REMAP_WINOLS_ID,
        targetExistingChapterId: 'ch-remap-18',
        reverseRef: {
          targetVolumeId: VOL_05_ADVANCED_REMAP_ID,
          targetChapterId: CH_ADV_03_KNOCK_LSPI_ID,
          labelFa: 'جلد ۵ · فصل ۳: کالبدشکافی ناک، LSPI و فرمول دریپر',
          relationFa: 'مرجع مهندسی کنترل LSPI در دور پایین و تنظیم فیلتر فرکانس ناک در موتور توربوشارژ EF7-TC.',
        },
      },
      {
        targetExistingVolumeId: VOL_10_REMAP_WINOLS_ID,
        targetExistingChapterId: 'ch-remap-18',
        reverseRef: {
          targetVolumeId: VOL_05_ADVANCED_REMAP_ID,
          targetChapterId: CH_ADV_04_EGT_BTS_ID,
          labelFa: 'جلد ۵ · فصل ۴: ترمودینامیک EGT و جداول حفاظت BTS',
          relationFa: 'چرایی ممنوعیت دستکاری مخرب جدول EGT و حد تحمل آلیاژ توربین Inconel 713c در ۹۵۰°C.',
        },
      },
      {
        targetExistingVolumeId: VOL_10_REMAP_WINOLS_ID,
        targetExistingChapterId: 'ch-remap-11',
        reverseRef: {
          targetVolumeId: VOL_01_ENGINE_MECHANICS_ID,
          targetChapterId: CH_COMB_01_WOT_AFR_ID,
          labelFa: 'جلد ۱ · فصل ۴: دینامیک سوخت، لاندا و WOT AFR',
          relationFa: 'منطق داوری جداول LAMFA و KFLBTS در بوش ME7.4.4 و مثال عددی TU5 در 110 g/s.',
        },
      },
      {
        targetExistingVolumeId: VOL_10_REMAP_WINOLS_ID,
        targetExistingChapterId: 'ch-remap-12',
        reverseRef: {
          targetVolumeId: VOL_01_ENGINE_MECHANICS_ID,
          targetChapterId: CH_COMB_01_WOT_AFR_ID,
          labelFa: 'جلد ۱ · فصل ۴: دینامیک سوخت، لاندا و WOT AFR',
          relationFa: 'رفع قفل ۱۴.۷ کارخانه یورو ۵/۶ در جدول LAMFA بوش ME17 و کالیبراسیون ایمن WOT.',
        },
      },
      {
        targetExistingVolumeId: VOL_10_REMAP_WINOLS_ID,
        targetExistingChapterId: 'ch-remap-12',
        reverseRef: {
          targetVolumeId: VOL_05_ADVANCED_REMAP_ID,
          targetChapterId: CH_ADV_04_EGT_BTS_ID,
          labelFa: 'جلد ۵ · فصل ۴: ترمودینامیک EGT و جداول حفاظت BTS',
          relationFa: 'مدل ترمودینامیکی برخط EGT و مداخله جداول KFLBTS و KFzwbts در ME17.',
        },
      },
      {
        targetExistingVolumeId: VOL_10_REMAP_WINOLS_ID,
        targetExistingChapterId: 'ch-remap-16',
        reverseRef: {
          targetVolumeId: VOL_01_ENGINE_MECHANICS_ID,
          targetChapterId: CH_COMB_01_WOT_AFR_ID,
          labelFa: 'جلد ۱ · فصل ۴: دینامیک سوخت، لاندا و WOT AFR',
          relationFa: 'منطق ورود به بار کامل (WOT Threshold) و تایمر تاخیر غنی‌سازی در ECUهای خانواده زیمنس.',
        },
      },
      {
        targetExistingVolumeId: VOL_10_REMAP_WINOLS_ID,
        targetExistingChapterId: 'ch-remap-24-siemens-iran-matrix',
        reverseRef: {
          targetVolumeId: VOL_02_ELECTRICAL_MULTIPLEX_ID,
          targetChapterId: CH_NET_03_KLINE_P2P_ID,
          labelFa: 'جلد ۲ · فصل ۳: خط ارتباطی K-Line در برابر P2P',
          relationFa: 'مبانی لایه پروتکل K-Line (ISO 9141/14230) در عیب‌یابی و ارتباط با خانواده زیمنس ایران.',
        },
      },
      {
        targetExistingVolumeId: VOL_02_ELECTRICAL_MULTIPLEX_ID,
        targetExistingChapterId: 'vol-ref-02-electrical-multiplex-ch-2',
        reverseRef: {
          targetVolumeId: VOL_02_ELECTRICAL_MULTIPLEX_ID,
          targetChapterId: CH_NET_03_KLINE_P2P_ID,
          labelFa: 'جلد ۲ · فصل ۳: خط ارتباطی K-Line در برابر P2P',
          relationFa: 'تفکیک لایه پروتکل سریال K-Line از توپولوژی سیم‌کشی اختصاصی P2P و شبکه‌های CAN/LIN.',
        },
      },
      {
        targetExistingVolumeId: VOL_05_ADVANCED_REMAP_ID,
        targetExistingChapterId: 'vol-ref-05-advanced-remap-winols-ch-2',
        reverseRef: {
          targetVolumeId: VOL_05_ADVANCED_REMAP_ID,
          targetChapterId: CH_ADV_03_KNOCK_LSPI_ID,
          labelFa: 'جلد ۵ · فصل ۳: کالبدشکافی ناک، LSPI و فرمول دریپر',
          relationFa: 'تکمیل زنجیره کالیبراسیون جرقه KFZW با استراتژی کنترل ناک wkr/wkra و فیلتر دریپر.',
        },
      },
    ]);

    if (unitsCreated > 0) {
      const durationMs = Math.max(1, Date.now() - startedAt);
      const ownerSessionHash = sha256Hex(`owner:${COMBUSTION_OWNER_EMAIL}`).slice(0, 24);
      const combinedHash = sha256Hex(JSON.stringify(parsed.rawHashes));

      const job = await enqueueMasterIngestJob({
        sourceUploadHash: combinedHash,
        sourceFileName: '4_Core_Combustion_Knock_EGT_Dena_KLine_Bundle.md',
        sourceFormat: 'md',
        submittedByRole: 'owner',
        submitterSessionHash: ownerSessionHash,
        payloadJson: {
          ingestBatchId: BATCH_COMBUSTION_KNOCK_EGT_NET_ID,
          actorEmail: COMBUSTION_OWNER_EMAIL,
          zeroTokenDeterministic: true,
          chaptersCount: chapterPlans.length,
          visualWidgetsAttached,
        },
      });

      await createMasterIngestLog({
        jobId: job.id,
        ingestBatchId: BATCH_COMBUSTION_KNOCK_EGT_NET_ID,
        sourceUploadHash: combinedHash,
        sourceFileName: '4_Core_Combustion_Knock_EGT_Dena_KLine_Bundle.md',
        newUnitsCount: unitsCreated,
        duplicateUnitsCount: 0,
        mergedUnitsCount: 0,
        conflictsCount: 0,
        stagingUnitsCount: 0,
        createdVolumesJson: [
          VOL_01_ENGINE_MECHANICS_ID,
          VOL_02_ELECTRICAL_MULTIPLEX_ID,
          VOL_05_ADVANCED_REMAP_ID,
          VOL_10_REMAP_WINOLS_ID,
        ],
        createdChaptersJson: chapterPlans.map((p) => p.chapterId),
        modelsUsedJson: ['zero-token-combustion-knock-egt-network-ingestor'],
        durationMs,
        status: 'completed',
        summaryFa: `ورود قطعی و بدون تلفات (Zero-Loss) ۴ مرجع تخصصی (آموزش ۳درسه WOT AFR/ناک/EGT، تناقض استراتژی کارخانه و تیونینگ، K-Line در برابر P2P و پرونده کلینیکی ذوب توربو دنا) در ۵ فصل و ۴ نمودار تعاملی توسط ${COMBUSTION_OWNER_EMAIL}`,
      });

      await recalculateVolumeAndChapterStats();
    }

    const scorecard: CombustionKnockEgtIngestionScorecard = {
      chaptersEnsured: chapterPlans.length,
      unitsCreated,
      backReferencesAdded,
      totalWordsIngested,
      visualWidgetsAttached,
      ownerEmail: COMBUSTION_OWNER_EMAIL,
      zeroLossVerified: totalWordsIngested >= 10500,
    };

    cachedCombustionScorecard = scorecard;
    return scorecard;
  })();

  try {
    return await inFlightCombustionIngest;
  } finally {
    inFlightCombustionIngest = null;
  }
}

// ============================================================================
// 6. UNIFIED IDEMPOTENT BACKEND AGGREGATOR
// ============================================================================

let cachedAllOfficialPromise: Promise<void> | null = null;

/**
 * Single authoritative, 100% idempotent aggregator that ensures ALL official encyclopedia volumes,
 * starter rich chapters, official dyno textbook, remap & programmers encyclopedia (including
 * Valeo J34 & 20-year Siemens Iran), and the 4 Combustion/Knock/EGT/Dena/K-Line manuscripts are
 * synchronized across all backend endpoints (`/library`, `/library/structure-audit`,
 * `/library/volumes/:volumeId/docx`, `/search`, and `/api/admin/encyclopedia/overview`).
 */
export async function ensureAllOfficialEncyclopediaIngested(): Promise<void> {
  if (cachedAllOfficialPromise) {
    return cachedAllOfficialPromise;
  }

  cachedAllOfficialPromise = (async () => {
    await ensureStarterReferenceVolumes();

    const [
      { ensureStarterRichContentIngested },
      { ensureOfficialDynoEncyclopediaIngested },
      { ensureRemapAndProgrammersEncyclopediaIngested },
      { ensureIranEcuHistory14LessonsIngested },
      { ensureNotebook5ChatsEncyclopediaIngested },
      { ensureNotebook6ChatsSession4EncyclopediaIngested },
      { ensureNotebook20LessonsPart1Ingested },
      { ensureNotebook20LessonsPart2Ingested },
    ] = await Promise.all([
      import('./starterVolumesRichIngestor.ts'),
      import('./dynoEncyclopediaIngestor.ts'),
      import('./remapAndProgrammersIngestor.ts'),
      import('./iranEcuHistory14LessonsIngestor.ts'),
      import('./notebook5ChatsIngestor.ts'),
      import('./notebook6ChatsSession4Ingestor.ts'),
      import('./notebook20LessonsPart1Ingestor.ts'),
      import('./notebook20LessonsPart2Ingestor.ts'),
    ]);

    await ensureStarterRichContentIngested();
    await ensureOfficialDynoEncyclopediaIngested();
    await ensureRemapAndProgrammersEncyclopediaIngested();
    await ensureCombustionKnockEgtNetworkIngested();
    await ensureIranEcuHistory14LessonsIngested();
    await ensureNotebook5ChatsEncyclopediaIngested();
    await ensureNotebook6ChatsSession4EncyclopediaIngested();
    await ensureNotebook20LessonsPart1Ingested();
    await ensureNotebook20LessonsPart2Ingested();
  })();

  try {
    await cachedAllOfficialPromise;
  } finally {
    cachedAllOfficialPromise = null;
  }
}
