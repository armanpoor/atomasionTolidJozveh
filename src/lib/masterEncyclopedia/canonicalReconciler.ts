/**
 * Canonical 10-Volume Matrix Reconciler & Zero-Loss Merger.
 *
 * Idempotently transforms the raw ingested corpus into the single authoritative
 * non-overlapping 10-volume taxonomy:
 *  - Syncs Volumes 1–10 titles, descriptions, and automotiveDomain tags.
 *  - Moves any residual Hybrid/EV chapters out of Vol 6 into Vol 8.
 *  - Separates Vol 5 (Foundations/WinOLS/TNM/DAMOS) from Vol 10 (Platform/Vehicle Calibration).
 *  - Consolidates Vol 4 Iran/China ECU history duplicates into 6 unified genealogical chapters
 *    (`ch-v4-hist-01`..`ch-v4-hist-06`) via Zero-Loss Union-Merge with `[مبدأ: ...]` origin labels.
 *  - Executes clean cross-volume splits & merges:
 *      * ch-remap-01 + compression/fuel tests -> Vol 1 Ch 1
 *      * Base Map & oversized throttle -> Vol 10 ch-remap-09
 *      * ch-remap-02 -> Vol 2 Ch 1
 *      * ch-net-03-kline-vs-p2p -> prepended at start of Vol 2 Ch 2 + multiplex sections
 *      * Immo/Immo-Off (Vol 2/3) + Brick Recovery (ch-s5b-post-remap-crisis) -> Vol 4 Ch 6
 *      * ch-remap-10 -> Vol 9 vol9_l10
 *      * ch-remap-25-dena-turbo-melt-case -> case study appended to Vol 10 vol10_l20
 *      * vol10_l17..20 ↔ Vol 9 dyno chapters aligned with direct A ⇄ B links
 *  - Rewrites every cross-reference through `CANONICAL_CHAPTER_REDIRECT_MAP` and enforces
 *    100% symmetric A ⇄ B bidirectional links across all active chapters.
 */

import crypto from 'node:crypto';
import {
  countMasterWords,
  createMasterChapter,
  createMasterKnowledgeUnit,
  createMasterVolume,
  deleteMasterChapter,
  deleteMasterKnowledgeUnit,
  listMasterChapters,
  listMasterKnowledgeUnits,
  listMasterVolumes,
  moveMasterChapterToVolume,
  recalculateVolumeAndChapterStats,
  updateMasterChapter,
  updateMasterKnowledgeUnit,
  updateMasterVolume,
  type MasterChapterRow,
  type MasterKnowledgeUnitRow,
  type MasterVolumeRow,
} from '../../db/masterEncyclopediaRepository.ts';
import {
  CANONICAL_VOLUMES_MAP,
  VOL4_UNIFIED_HISTORY_CHAPTER_IDS,
  rewriteCrossReferencesToCanonical,
  unionMergeSectionedMarkdown,
  type SectionedMergeSource,
} from './canonicalMatrixRedirect.ts';
import { scrubRemainingLazyAndChattyLosslessly } from './trilogyFormalizer.ts';
import { getStarterChapterSeedSpec } from './starterVolumesRichIngestor.ts';
import {
  getCanonicalRemapChapter01SourceForReconcile,
  getCanonicalRemapChapter02SourceForReconcile,
} from './remapAndProgrammersIngestor.ts';
import { getCanonicalKLineVsP2pSourceForReconcile } from './combustionKnockEgtNetworkIngestor.ts';
import { runNotebook20LessonsPart1Parser } from '../harness/notebook20LessonsPart1Parser.ts';
import {
  getVol4HistLeadInMarkdown,
  getVol4HistCapstoneMarkdown,
  getVol4HistFigures,
  getVol4HistAnchors,
} from './volume4LineageEnrichment.ts';
import {
  getVol5LeadInMarkdown,
  getVol5CapstoneMarkdown,
  getVol5Figures,
  getVol5Anchors,
} from './volume5PedagogicalEnrichment.ts';
import {
  getVol6TcuLeadInMarkdown,
  getVol6TcuCapstoneMarkdown,
  getVol6TcuFigures,
  getVol6TcuAnchors,
} from './vol6TransmissionChassisContent.ts';
import {
  getVol8Ecu14LeadInMarkdown,
  getVol8Ecu14CapstoneMarkdown,
  getVol8Ecu14Figures,
  getVol8Ecu14Anchors,
} from './vol8HybridEvContent.ts';
import {
  applyVol9PedagogyToUnitTexts,
  getVol9ChapterFigureAssets,
} from './vol9DynoPedagogyContent.ts';

const RECONCILER_OWNER_EMAIL = 'hossein.roosta.90@gmail.com';
const RECONCILER_OWNER_NAME = 'حسین روستا (Hossein Roosta)';
const RECONCILER_BATCH_ID = 'batch-canonical-matrix-unification-v1';

const VOL_01 = 'vol-ref-01-engine-mechanics';
const VOL_02 = 'vol-ref-02-electrical-multiplex';
const VOL_04 = 'vol-ref-04-ecu-fundamentals';
const VOL_05 = 'vol-ref-05-advanced-remap-winols';
const VOL_06 = 'vol-ref-06-transmission-chassis-ev';
const VOL_08 = 'vol-ref-08-hybrid-ev';
const VOL_09 = 'vol-master-09-test-tools-dyno';
const VOL_10 = 'vol-master-10-remap-tuning-winols';

function sha256Hex(text: string): string {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex');
}

function sortUnitsForChapter(units: MasterKnowledgeUnitRow[]): MasterKnowledgeUnitRow[] {
  return [...units].sort((a, b) => {
    const ma = ((a.technicalMetadataJson || {}) as Record<string, unknown>).chunkIndex;
    const mb = ((b.technicalMetadataJson || {}) as Record<string, unknown>).chunkIndex;
    const na = typeof ma === 'number' ? ma : Number.POSITIVE_INFINITY;
    const nb = typeof mb === 'number' ? mb : Number.POSITIVE_INFINITY;
    if (na !== nb) return na - nb;
    return a.id.localeCompare(b.id);
  });
}

function getChapterFullMarkdown(units: MasterKnowledgeUnitRow[]): string {
  return sortUnitsForChapter(units)
    .map((u) => u.cleanText.trim())
    .filter(Boolean)
    .join('\n\n');
}

function uniqueByJson<T>(items: T[], keyFn?: (item: T) => string): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of items) {
    if (!item) continue;
    const k = keyFn ? keyFn(item) : JSON.stringify(item);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(item);
  }
  return out;
}

interface AggregatedChapterMetadata {
  visualPayloads: unknown[];
  figureAssets: unknown[];
  figureBlueprints: unknown[];
  sourceVideoRefs: unknown[];
  calibrationComparisons: unknown[];
  lockedAssets: unknown[];
  lockedTokens: string[];
  canonicalAnchors: string[];
  crossReferences: Array<Record<string, unknown>>;
  distinctSourceHashes: string[];
  sourceOriginIds: string[];
  rawExtras: Record<string, unknown>;
}

function aggregateUnitMetadata(units: MasterKnowledgeUnitRow[]): AggregatedChapterMetadata {
  const visualPayloads: unknown[] = [];
  const figureAssets: unknown[] = [];
  const figureBlueprints: unknown[] = [];
  const sourceVideoRefs: unknown[] = [];
  const calibrationComparisons: unknown[] = [];
  const lockedAssets: unknown[] = [];
  const lockedTokens: string[] = [];
  const canonicalAnchors: string[] = [];
  const crossReferences: Array<Record<string, unknown>> = [];
  const distinctSourceHashes = new Set<string>();
  const sourceOriginIds = new Set<string>();
  const rawExtras: Record<string, unknown> = {};

  for (const u of sortUnitsForChapter(units)) {
    distinctSourceHashes.add(u.sourceUploadHash);
    for (const h of u.distinctSourceHashesJson || []) {
      distinctSourceHashes.add(h);
    }
    const meta = (u.technicalMetadataJson || {}) as Record<string, unknown>;
    if (Array.isArray(meta.visualPayloads)) visualPayloads.push(...meta.visualPayloads);
    if (Array.isArray(meta.figureAssets)) figureAssets.push(...meta.figureAssets);
    if (Array.isArray(meta.figureBlueprints)) figureBlueprints.push(...meta.figureBlueprints);
    if (Array.isArray(meta.sourceVideoRefs)) sourceVideoRefs.push(...meta.sourceVideoRefs);
    if (Array.isArray(meta.calibrationComparisons)) {
      calibrationComparisons.push(...meta.calibrationComparisons);
    }
    if (Array.isArray(meta.lockedAssets)) lockedAssets.push(...meta.lockedAssets);
    if (Array.isArray(meta.lockedTokens)) {
      for (const tok of meta.lockedTokens) {
        if (typeof tok === 'string') lockedTokens.push(tok);
      }
    }
    for (const arrKey of ['canonicalAnchors', 'anchorIds']) {
      const val = meta[arrKey];
      if (Array.isArray(val)) {
        for (const a of val) {
          if (typeof a === 'string' && a.trim()) canonicalAnchors.push(a.trim());
        }
      }
    }
    for (const strKey of ['canonicalAnchorId', 'redLinesAnchorId', 'tableAnchorPrefix']) {
      if (typeof meta[strKey] === 'string' && (meta[strKey] as string).trim()) {
        canonicalAnchors.push((meta[strKey] as string).trim());
      }
    }
    if (Array.isArray(meta.sourceOriginIds)) {
      for (const s of meta.sourceOriginIds) {
        if (typeof s === 'string' && s.trim()) sourceOriginIds.add(s.trim());
      }
    }
    if (Array.isArray(meta.crossReferences)) {
      for (const r of meta.crossReferences) {
        if (r && typeof r === 'object') {
          crossReferences.push(r as Record<string, unknown>);
        }
      }
    }
    for (const [k, v] of Object.entries(meta)) {
      if (
        v !== undefined &&
        v !== null &&
        !(k in rawExtras) &&
        ![
          'chunkIndex',
          'totalChunksInChapter',
          'continuedFrom',
          'continuesTo',
          'visualPayloads',
          'figureAssets',
          'figureBlueprints',
          'sourceVideoRefs',
          'calibrationComparisons',
          'lockedAssets',
          'lockedTokens',
          'canonicalAnchors',
          'anchorIds',
          'crossReferences',
          'sourceOriginIds',
        ].includes(k)
      ) {
        rawExtras[k] = v;
      }
    }
  }

  return {
    visualPayloads: uniqueByJson(visualPayloads),
    figureAssets: uniqueByJson(figureAssets),
    figureBlueprints: uniqueByJson(figureBlueprints),
    sourceVideoRefs: uniqueByJson(sourceVideoRefs),
    calibrationComparisons: uniqueByJson(calibrationComparisons),
    lockedAssets: uniqueByJson(lockedAssets),
    lockedTokens: Array.from(new Set(lockedTokens)),
    canonicalAnchors: Array.from(new Set(canonicalAnchors)),
    crossReferences,
    distinctSourceHashes: Array.from(distinctSourceHashes).filter(Boolean),
    sourceOriginIds: Array.from(sourceOriginIds),
    rawExtras,
  };
}

/**
 * Splits large merged markdown cleanly on atomic paragraph/table/code boundaries
 * without breaking tables or math blocks.
 */
function chunkMarkdownAtomically(markdown: string, maxChars = 14000): string[] {
  const clean = markdown.trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  const lines = clean.split('\n');
  const segments: string[] = [];
  let buf: string[] = [];
  let inFence = false;
  let inMath = false;
  let inTable = false;

  const flush = () => {
    const joined = buf.join('\n').trim();
    if (joined) segments.push(joined);
    buf = [];
  };

  for (const line of lines) {
    const t = line.trim();
    if (/^```/.test(t)) {
      if (!inFence && !inMath) {
        flush();
        inTable = false;
        inFence = true;
        buf.push(line);
      } else if (inFence) {
        buf.push(line);
        flush();
        inFence = false;
      } else {
        buf.push(line);
      }
      continue;
    }
    if (inFence) {
      buf.push(line);
      continue;
    }
    if (t === '$$') {
      if (!inMath) {
        flush();
        inTable = false;
        inMath = true;
        buf.push(line);
      } else {
        buf.push(line);
        flush();
        inMath = false;
      }
      continue;
    }
    if (inMath) {
      buf.push(line);
      continue;
    }
    if (t.startsWith('|')) {
      if (!inTable) {
        flush();
        inTable = true;
      }
      buf.push(line);
      continue;
    }
    if (inTable) {
      flush();
      inTable = false;
    }
    if (t === '') {
      flush();
      continue;
    }
    buf.push(line);
  }
  flush();

  const chunks: string[] = [];
  let currentParts: string[] = [];
  let currentLen = 0;

  for (const seg of segments) {
    if (currentParts.length > 0 && currentLen + seg.length + 2 > maxChars && currentLen >= 2000) {
      chunks.push(currentParts.join('\n\n'));
      currentParts = [seg];
      currentLen = seg.length;
    } else {
      currentParts.push(seg);
      currentLen += seg.length + 2;
    }
  }
  if (currentParts.length > 0) {
    chunks.push(currentParts.join('\n\n'));
  }
  return chunks.length > 0 ? chunks : [clean];
}

// ============================================================================
// DETERMINISTIC SECTION SPLITTERS (ZERO SILENT DROP)
// ============================================================================

function extractH3SectionsByPrefix(
  markdown: string,
  targetPrefixes: RegExp[]
): { extracted: string; remaining: string; matchedCount: number } {
  const lines = markdown.split('\n');
  const extractedLines: string[] = [];
  const remainingLines: string[] = [];

  let currentMode: 'keep' | 'extract' = 'keep';
  let matchedCount = 0;

  for (const line of lines) {
    const trimmed = line.trim();
    if (/^##(?!#)\s+/.test(trimmed)) {
      currentMode = 'keep';
      remainingLines.push(line);
      continue;
    }
    if (/^###\s+/.test(trimmed)) {
      if (targetPrefixes.some((re) => re.test(trimmed))) {
        currentMode = 'extract';
        matchedCount += 1;
        extractedLines.push(line);
      } else {
        currentMode = 'keep';
        remainingLines.push(line);
      }
      continue;
    }

    if (currentMode === 'extract') {
      extractedLines.push(line);
    } else {
      remainingLines.push(line);
    }
  }

  return {
    extracted: extractedLines.join('\n').replace(/\n{3,}/g, '\n\n').trim(),
    remaining: remainingLines.join('\n').replace(/\n{3,}/g, '\n\n').trim(),
    matchedCount,
  };
}

function splitS5aStaticChecklist(markdown: string): {
  remainingForVol5: string;
  multiplexForVol2: string;
  immoForVol4: string;
  didSplit: boolean;
} {
  const muxExtract = extractH3SectionsByPrefix(markdown, [/^###\s+۸-۵\./]);
  const immoExtract = extractH3SectionsByPrefix(muxExtract.remaining, [/^###\s+۸-۶\./]);

  if (muxExtract.matchedCount === 0 && immoExtract.matchedCount === 0) {
    return {
      remainingForVol5: markdown.trim(),
      multiplexForVol2: '',
      immoForVol4: '',
      didSplit: false,
    };
  }

  const pointerNotes: string[] = [];
  if (muxExtract.matchedCount > 0) {
    pointerNotes.push(
      '> ↗ **ارجاع ساختاری:** بخش «۸-۵. عیب‌یابی جامع نودهای شبکه مالتی‌پلکس» برای حفظ یکپارچگی موضوعی به **جلد ۲ · فصل ۲ (شبکه مالتی‌پلکس)** منتقل شده است.'
    );
  }
  if (immoExtract.matchedCount > 0) {
    pointerNotes.push(
      '> ↗ **ارجاع ساختاری:** بخش «۸-۶. پروتکل ۵ گانه ارزیابی سیستم ضدسرقت (Immobilizer)» به **جلد ۴ · فصل تبارشناسی ۶ (ایموبلایزر و ریکاوری بریک)** منتقل شده است.'
    );
  }

  const remainingForVol5 = [immoExtract.remaining, ...pointerNotes]
    .filter(Boolean)
    .join('\n\n')
    .trim();

  return {
    remainingForVol5,
    multiplexForVol2: muxExtract.extracted,
    immoForVol4: immoExtract.extracted,
    didSplit: true,
  };
}

function splitS5aMechanicalFuelBasemap(markdown: string): {
  mechanicalAndFuelForVol1: string;
  baseMapAndThrottleForVol10: string;
} {
  const lines = markdown.split('\n');
  const vol1Lines: string[] = [];
  const vol10Lines: string[] = [];
  let mode: 'vol1' | 'vol10' = 'vol1';

  for (const line of lines) {
    const t = line.trim();
    if (/^###\s+(?:۱۰-۳|۱۰-۵)\./.test(t)) {
      mode = 'vol10';
      vol10Lines.push(line);
      continue;
    }
    if (/^###\s+(?:۱۰-۱|۱۰-۲|۱۰-۴|۱۰-۶)\./.test(t)) {
      mode = 'vol1';
      vol1Lines.push(line);
      continue;
    }
    if (/^##(?!#)\s+/.test(t)) {
      mode = 'vol1';
      vol1Lines.push(line);
      continue;
    }
    if (mode === 'vol10') {
      vol10Lines.push(line);
    } else {
      vol1Lines.push(line);
    }
  }

  return {
    mechanicalAndFuelForVol1: vol1Lines.join('\n').replace(/\n{3,}/g, '\n\n').trim(),
    baseMapAndThrottleForVol10: vol10Lines.join('\n').replace(/\n{3,}/g, '\n\n').trim(),
  };
}

function splitS5bPostRemapCrisis(markdown: string): {
  remainingForVol10: string;
  brickAndImmoForVol4: string;
  didSplit: boolean;
} {
  const brickExtract = extractH3SectionsByPrefix(markdown, [
    /^###\s+۱۹-۱\./,
    /^###\s+۱۹-۲\./,
    /^###\s+۱۹-۳\./,
    /^###\s+۱۹-۶\./,
  ]);
  if (brickExtract.matchedCount === 0) {
    return {
      remainingForVol10: markdown.trim(),
      brickAndImmoForVol4: '',
      didSplit: false,
    };
  }
  const pointer =
    '> ↗ **ارجاع ساختاری:** پروتکل‌های امدادی «ریکاوری ECU بریک‌شده (Boot Mode / JTAG)»، «خطاهای دانلود» و «تله ناک پنهان ایسیوهای بی‌کد (Immo Off Trap)» به **جلد ۴ · فصل تبارشناسی ۶ (ایموبلایزر، Immo-Off و ریکاوری بریک)** منتقل شده‌اند.';
  return {
    remainingForVol10: `${brickExtract.remaining}\n\n${pointer}`.trim(),
    brickAndImmoForVol4: brickExtract.extracted,
    didSplit: true,
  };
}

function splitNb5ImmoMultiplex(markdown: string): {
  immoForVol4: string;
  multiplexForVol2: string;
} {
  const lines = markdown.split('\n');
  const splitIdx = lines.findIndex((l) =>
    /^##\s+۲\.\s+ساختار\s+شبکه‌های\s+مالتی‌پلکس/.test(l.trim())
  );
  if (splitIdx === -1) {
    return { immoForVol4: markdown.trim(), multiplexForVol2: '' };
  }
  return {
    immoForVol4: lines.slice(0, splitIdx).join('\n').trim(),
    multiplexForVol2: lines.slice(splitIdx).join('\n').trim(),
  };
}

function splitS4Timeline4Phases(markdown: string): {
  phases1to3: string;
  phase4Plus: string;
} {
  const lines = markdown.split('\n');
  const splitIdx = lines.findIndex((l) => /^##\s+فاز\s+چهارم/.test(l.trim()));
  if (splitIdx === -1) {
    return { phases1to3: markdown.trim(), phase4Plus: '' };
  }
  return {
    phases1to3: lines.slice(0, splitIdx).join('\n').trim(),
    phase4Plus: lines.slice(splitIdx).join('\n').trim(),
  };
}

// ============================================================================
// PERSISTENCE HELPERS (CHUNKING + METADATA CONSERVATION)
// ============================================================================

async function replaceChapterUnitsAtomically(params: {
  chapterId: string;
  volumeId: string;
  domainTag: string;
  title: string;
  shortSummary: string;
  orderIndex: number;
  pedagogicalRank: number;
  markdown: string;
  meta: AggregatedChapterMetadata;
  unitIdPrefix?: string;
}): Promise<void> {
  const existingChapters = await listMasterChapters();
  const existingCh = existingChapters.find((c) => c.id === params.chapterId);
  const wordCount = countMasterWords(params.markdown);

  if (!existingCh) {
    await createMasterChapter({
      id: params.chapterId,
      volumeId: params.volumeId,
      orderIndex: params.orderIndex,
      pedagogicalRank: params.pedagogicalRank,
      level: 1,
      title: params.title,
      shortSummary: params.shortSummary,
      wordCount,
    });
  } else {
    await updateMasterChapter(params.chapterId, {
      volumeId: params.volumeId,
      orderIndex: params.orderIndex,
      pedagogicalRank: params.pedagogicalRank,
      title: params.title,
      shortSummary: params.shortSummary,
      wordCount,
    });
  }

  const existingUnits = sortUnitsForChapter(
    await listMasterKnowledgeUnits({ chapterId: params.chapterId })
  );
  const chunks = chunkMarkdownAtomically(params.markdown);
  const prefix = params.unitIdPrefix || `unit-${params.chapterId}`;
  const normalizedCrossRefs = rewriteCrossReferencesToCanonical(
    params.meta.crossReferences as Array<{ targetVolumeId: string; targetChapterId?: string }>,
    params.chapterId
  );

  // Update existing first chunks or create/delete surplus chunks cleanly
  const targetUnitIds = chunks.map((_, idx) =>
    chunks.length === 1 && existingUnits[0]
      ? existingUnits[0].id
      : existingUnits[idx]?.id || (chunks.length === 1 ? prefix : `${prefix}-u${idx + 1}`)
  );

  // Remove any leftover surplus units beyond chunks.length
  for (let i = chunks.length; i < existingUnits.length; i++) {
    await deleteMasterKnowledgeUnit(existingUnits[i].id);
  }

  for (let i = 0; i < chunks.length; i++) {
    const chunkText = chunks[i];
    const unitId = targetUnitIds[i];
    const continuedFrom = i > 0 ? targetUnitIds[i - 1] : null;
    const continuesTo = i < chunks.length - 1 ? targetUnitIds[i + 1] : null;
    const isPrimary = i === 0;
    const existingUnit = existingUnits.find((u) => u.id === unitId);
    const chunkHash = sha256Hex(chunkText);

    const technicalMetadataJson: Record<string, unknown> = {
      ...(isPrimary ? params.meta.rawExtras : {}),
      title: chunks.length > 1 ? `${params.title} — بخش ${i + 1} از ${chunks.length}` : params.title,
      contributorEmail: RECONCILER_OWNER_EMAIL,
      contributorDisplayName: RECONCILER_OWNER_NAME,
      submittedByRole: 'owner',
      chunkIndex: i + 1,
      totalChunksInChapter: chunks.length,
      continuedFrom,
      continuesTo,
      sha256: chunkHash,
      sourceOriginIds: params.meta.sourceOriginIds,
      canonicalAnchors: isPrimary ? params.meta.canonicalAnchors : [],
      anchorIds: isPrimary ? params.meta.canonicalAnchors : [],
      visualPayloads: isPrimary ? params.meta.visualPayloads : [],
      figureAssets: isPrimary ? params.meta.figureAssets : [],
      figureBlueprints: isPrimary ? params.meta.figureBlueprints : [],
      sourceVideoRefs: isPrimary ? params.meta.sourceVideoRefs : [],
      calibrationComparisons: isPrimary ? params.meta.calibrationComparisons : [],
      lockedAssets: isPrimary ? params.meta.lockedAssets : [],
      lockedTokens: isPrimary ? params.meta.lockedTokens : [],
      crossReferences: isPrimary ? normalizedCrossRefs : [],
    };

    if (existingUnit) {
      await updateMasterKnowledgeUnit(unitId, {
        volumeId: params.volumeId,
        chapterId: params.chapterId,
        domainTag: params.domainTag,
        cleanText: chunkText,
        normalizedHash: chunkHash,
        wordCount: countMasterWords(chunkText),
        distinctSourceHashesJson:
          params.meta.distinctSourceHashes.length > 0
            ? params.meta.distinctSourceHashes
            : existingUnit.distinctSourceHashesJson,
        verificationStatus: 'verified',
        lifecycleStatus: 'active',
        technicalMetadataJson,
      });
    } else {
      await createMasterKnowledgeUnit({
        id: unitId,
        volumeId: params.volumeId,
        chapterId: params.chapterId,
        blockType: 'paragraph',
        domainTag: params.domainTag,
        canonicalEntityId: params.meta.canonicalAnchors[0] || `canonical:${params.chapterId}`,
        cleanText: chunkText,
        normalizedHash: chunkHash,
        distinctSourceHashesJson:
          params.meta.distinctSourceHashes.length > 0
            ? params.meta.distinctSourceHashes
            : [chunkHash],
        wordCount: countMasterWords(chunkText),
        evidenceTier: 'tier1_oem_firmware',
        verificationStatus: 'verified',
        lifecycleStatus: 'active',
        corroborationCount: Math.max(1, params.meta.sourceOriginIds.length),
        sourceUploadHash: params.meta.distinctSourceHashes[0] || chunkHash,
        ingestBatchId: RECONCILER_BATCH_ID,
        technicalMetadataJson,
      });
    }
  }
}

function mergeMetadataList(items: AggregatedChapterMetadata[], originIds: string[]): AggregatedChapterMetadata {
  const combined: AggregatedChapterMetadata = {
    visualPayloads: [],
    figureAssets: [],
    figureBlueprints: [],
    sourceVideoRefs: [],
    calibrationComparisons: [],
    lockedAssets: [],
    lockedTokens: [],
    canonicalAnchors: [],
    crossReferences: [],
    distinctSourceHashes: [],
    sourceOriginIds: Array.from(new Set(originIds)),
    rawExtras: {},
  };

  for (const m of items) {
    combined.visualPayloads.push(...m.visualPayloads);
    combined.figureAssets.push(...m.figureAssets);
    combined.figureBlueprints.push(...m.figureBlueprints);
    combined.sourceVideoRefs.push(...m.sourceVideoRefs);
    combined.calibrationComparisons.push(...m.calibrationComparisons);
    combined.lockedAssets.push(...m.lockedAssets);
    combined.lockedTokens.push(...m.lockedTokens);
    combined.canonicalAnchors.push(...m.canonicalAnchors);
    combined.crossReferences.push(...m.crossReferences);
    combined.distinctSourceHashes.push(...m.distinctSourceHashes);
    for (const s of m.sourceOriginIds) {
      if (!combined.sourceOriginIds.includes(s)) combined.sourceOriginIds.push(s);
    }
    for (const [k, v] of Object.entries(m.rawExtras)) {
      if (!(k in combined.rawExtras)) combined.rawExtras[k] = v;
    }
  }

  combined.visualPayloads = uniqueByJson(combined.visualPayloads);
  combined.figureAssets = uniqueByJson(combined.figureAssets);
  combined.figureBlueprints = uniqueByJson(combined.figureBlueprints);
  combined.sourceVideoRefs = uniqueByJson(combined.sourceVideoRefs);
  combined.calibrationComparisons = uniqueByJson(combined.calibrationComparisons);
  combined.lockedAssets = uniqueByJson(combined.lockedAssets);
  combined.lockedTokens = Array.from(new Set(combined.lockedTokens));
  combined.canonicalAnchors = Array.from(new Set(combined.canonicalAnchors));
  combined.distinctSourceHashes = Array.from(new Set(combined.distinctSourceHashes));
  return combined;
}

// ============================================================================
// MAIN IDEMPOTENT RECONCILER
// ============================================================================

export interface CanonicalReconcileReport {
  volumesSynced: number;
  unifiedVol4ChaptersBuilt: number;
  mergedLegacyChaptersRemoved: number;
  splitsExecuted: number;
  crossRefsNormalized: number;
  symmetricBackRefsAdded: number;
}

export async function reconcileAllVolumesToCanonicalMatrix(): Promise<CanonicalReconcileReport> {
  let volumesSynced = 0;
  let unifiedVol4ChaptersBuilt = 0;
  let mergedLegacyChaptersRemoved = 0;
  let splitsExecuted = 0;

  // --------------------------------------------------------------------------
  // 1. Synchronize all 10 volumes from CANONICAL_VOLUMES_MAP
  // --------------------------------------------------------------------------
  const existingVols = await listMasterVolumes();
  const volMap = new Map<string, MasterVolumeRow>(existingVols.map((v) => [v.id, v]));

  for (const spec of Object.values(CANONICAL_VOLUMES_MAP)) {
    const existing = volMap.get(spec.id);
    if (!existing) {
      const created = await createMasterVolume({
        id: spec.id,
        volumeNumber: spec.volumeNumber,
        title: spec.title,
        automotiveDomain: spec.automotiveDomain,
        description: spec.description,
        status: 'published',
      });
      volMap.set(spec.id, created);
      volumesSynced += 1;
    } else if (
      existing.title !== spec.title ||
      existing.description !== spec.description ||
      existing.automotiveDomain !== spec.automotiveDomain ||
      existing.volumeNumber !== spec.volumeNumber
    ) {
      await updateMasterVolume(spec.id, {
        volumeNumber: spec.volumeNumber,
        title: spec.title,
        description: spec.description,
        automotiveDomain: spec.automotiveDomain,
      });
      volumesSynced += 1;
    }
  }

  let chapters = await listMasterChapters();
  let chapterMap = new Map<string, MasterChapterRow>(chapters.map((c) => [c.id, c]));
  let allUnits = await listMasterKnowledgeUnits();
  const getUnitsForChapter = (chapterId: string) =>
    sortUnitsForChapter(
      allUnits.filter(
        (u) =>
          u.chapterId === chapterId &&
          u.lifecycleStatus === 'active' &&
          u.verificationStatus !== 'rejected'
      )
    );

  // --------------------------------------------------------------------------
  // 2. Evict any Hybrid/EV chapters remaining in Vol 6 -> Vol 8
  // --------------------------------------------------------------------------
  const residualVol6EvCh2 = chapterMap.get('vol-ref-06-transmission-chassis-ev-ch-2');
  const vol8Ch1 = chapterMap.get('vol-ref-08-hybrid-ev-ch-1');
  if (residualVol6EvCh2 && vol8Ch1) {
    const evUnits = getUnitsForChapter(residualVol6EvCh2.id);
    const v8Units = getUnitsForChapter(vol8Ch1.id);
    const merged = unionMergeSectionedMarkdown([
      {
        sourceChapterId: vol8Ch1.id,
        sourceLabelFa: 'جلد ۸ · ایمنی ولتاژ بالا و BMS',
        markdown: getChapterFullMarkdown(v8Units),
      },
      {
        sourceChapterId: residualVol6EvCh2.id,
        sourceLabelFa: 'فصل قدیمی ۲ جلد ۶ (هیبریدی و برقی)',
        markdown: getChapterFullMarkdown(evUnits),
      },
    ]);
    const meta = mergeMetadataList(
      [aggregateUnitMetadata(v8Units), aggregateUnitMetadata(evUnits)],
      merged.sourceOriginIds
    );
    meta.canonicalAnchors.push(...merged.preservedAnchors);
    await replaceChapterUnitsAtomically({
      chapterId: vol8Ch1.id,
      volumeId: VOL_08,
      domainTag: 'hybrid_ev',
      title: vol8Ch1.title,
      shortSummary: vol8Ch1.shortSummary || residualVol6EvCh2.shortSummary || '',
      orderIndex: vol8Ch1.orderIndex,
      pedagogicalRank: vol8Ch1.pedagogicalRank,
      markdown: merged.mergedMarkdown,
      meta,
    });
    await deleteMasterChapter(residualVol6EvCh2.id);
    mergedLegacyChaptersRemoved += 1;
  } else if (residualVol6EvCh2 && !vol8Ch1) {
    await moveMasterChapterToVolume(residualVol6EvCh2.id, VOL_08);
  } else if (!residualVol6EvCh2 && vol8Ch1) {
    // Fresh canonical seed: vol-ref-06-transmission-chassis-ev-ch-2 was already retired from Vol 6 starter.
    // Record its legacy origin ID on Vol 8 Ch 1 primary unit so 100% provenance tracking holds.
    const v8Units = getUnitsForChapter(vol8Ch1.id);
    if (v8Units.length > 0) {
      const primary = v8Units[0];
      const meta = (primary.technicalMetadataJson || {}) as Record<string, unknown>;
      const origins = Array.isArray(meta.sourceOriginIds)
        ? (meta.sourceOriginIds.filter((x): x is string => typeof x === 'string') as string[])
        : [];
      if (!origins.includes('vol-ref-06-transmission-chassis-ev-ch-2')) {
        const nextOrigins = Array.from(
          new Set([...origins, vol8Ch1.id, 'vol-ref-06-transmission-chassis-ev-ch-2'])
        );
        const nextMeta = { ...meta, sourceOriginIds: nextOrigins };
        await updateMasterKnowledgeUnit(primary.id, { technicalMetadataJson: nextMeta });
        primary.technicalMetadataJson = nextMeta;
      }
    }
  }

  const ecu14L14 = chapterMap.get('ch-ecu14-l14');
  if (ecu14L14 && ecu14L14.volumeId !== VOL_08) {
    await moveMasterChapterToVolume('ch-ecu14-l14', VOL_08);
    const l14Units = await listMasterKnowledgeUnits({ chapterId: 'ch-ecu14-l14' });
    for (const u of l14Units) {
      await updateMasterKnowledgeUnit(u.id, { domainTag: 'hybrid_ev' });
    }
    if (ecu14L14.title.includes('جلد ۶')) {
      await updateMasterChapter('ch-ecu14-l14', {
        title: ecu14L14.title.replace(/جلد\s*۶/g, 'جلد ۸'),
      });
    }
  }

  // --------------------------------------------------------------------------
  // 3. Enforce Vol 5 exclusivity for foundational remap / Bakhsh 0-2 / S5A
  // --------------------------------------------------------------------------
  const vol5ExclusiveChapterIds = [
    'ch-remap-04',
    'ch-remap-05',
    'ch-remap-06',
    'ch-remap-07',
    'ch-remap-08',
    'ch-s5a-remap-philosophy-stages',
    'ch-s5a-ecu-binary-hex-endian',
    'ch-s5a-static-checklist-mux-immo',
    'ch-bakhsh-00-roadmap-audit',
    'ch-bakhsh-l01',
    'ch-bakhsh-l02',
  ];
  for (const cid of vol5ExclusiveChapterIds) {
    const ch = chapterMap.get(cid);
    if (!ch) continue;
    if (ch.volumeId !== VOL_05) {
      await moveMasterChapterToVolume(cid, VOL_05);
    }
    const chUnits = await listMasterKnowledgeUnits({ chapterId: cid });
    for (const u of chUnits) {
      if (u.domainTag !== 'remap_foundations') {
        await updateMasterKnowledgeUnit(u.id, { domainTag: 'remap_foundations' });
      }
    }
  }

  // Refresh in-memory snapshot before splitting
  chapters = await listMasterChapters();
  chapterMap = new Map(chapters.map((c) => [c.id, c]));
  allUnits = await listMasterKnowledgeUnits();

  // --------------------------------------------------------------------------
  // 4. Perform deterministic source splits before merges
  // --------------------------------------------------------------------------
  // 4a. ch-s5a-static-checklist-mux-immo -> keep checklist in Vol 5, split 8-5 (Vol 2) & 8-6 (Vol 4)
  let s5aChecklistMuxPart = '';
  let s5aChecklistImmoPart = '';
  const chS5aChecklist = chapterMap.get('ch-s5a-static-checklist-mux-immo');
  if (chS5aChecklist) {
    const cUnits = getUnitsForChapter(chS5aChecklist.id);
    const splitRes = splitS5aStaticChecklist(getChapterFullMarkdown(cUnits));
    s5aChecklistMuxPart = splitRes.multiplexForVol2;
    s5aChecklistImmoPart = splitRes.immoForVol4;
    if (splitRes.didSplit) {
      const meta = aggregateUnitMetadata(cUnits);
      meta.sourceOriginIds = Array.from(
        new Set([...meta.sourceOriginIds, chS5aChecklist.id])
      );
      await replaceChapterUnitsAtomically({
        chapterId: chS5aChecklist.id,
        volumeId: VOL_05,
        domainTag: 'remap_foundations',
        title: 'منوی ۱۰ گانه خدمات و چک‌لیست ۱۱ گانه سلامت ECU پیش از ریمپ (سشن ۵A)',
        shortSummary:
          'منوی ۱۰گانه خدمات ریمپ، چک‌لیست ۱۱گانه سلامت و فرم پذیرش پیش از ریمپ (بخش مالتی‌پلکس در جلد ۲ و ایموبلایزر در جلد ۴ مستقر است).',
        orderIndex: chS5aChecklist.orderIndex,
        pedagogicalRank: chS5aChecklist.pedagogicalRank,
        markdown: splitRes.remainingForVol5,
        meta,
      });
      splitsExecuted += 1;
    }
  }

  if (!s5aChecklistMuxPart) {
    try {
      const parsedS5a = runNotebook20LessonsPart1Parser();
      const rawCh = parsedS5a.chapters.find((c) => c.chapterId === 'ch-s5a-static-checklist-mux-immo');
      if (rawCh) {
        const rawMd = rawCh.markdownBody;
        const splitRes = splitS5aStaticChecklist(rawMd);
        s5aChecklistMuxPart = splitRes.multiplexForVol2;
        if (!s5aChecklistImmoPart) s5aChecklistImmoPart = splitRes.immoForVol4;
      }

    } catch {
      // fallback
    }
  }


  // 4b. ch-s5a-mechanical-fuel-basemap -> split into Vol 1 Ch 1 (compress/fuel) & Vol 10 ch-remap-09 (Base Map/throttle)
  let mechForVol1 = '';
  let mechMeta: AggregatedChapterMetadata | null = null;
  let baseMapForVol10 = '';
  const chS5aMech = chapterMap.get('ch-s5a-mechanical-fuel-basemap');
  if (chS5aMech) {
    const mUnits = getUnitsForChapter(chS5aMech.id);
    mechMeta = aggregateUnitMetadata(mUnits);
    const splitRes = splitS5aMechanicalFuelBasemap(getChapterFullMarkdown(mUnits));
    mechForVol1 = splitRes.mechanicalAndFuelForVol1;
    baseMapForVol10 = splitRes.baseMapAndThrottleForVol10;
  }

  // 4c. ch-s5b-post-remap-crisis-relearn -> keep relearn/hunting/cut/plugs in Vol 10, split brick/Immo-Off to Vol 4 Ch 6
  let brickImmoFromS5b = '';
  let s5bCrisisMeta: AggregatedChapterMetadata | null = null;
  const chS5bCrisis = chapterMap.get('ch-s5b-post-remap-crisis-relearn');
  if (chS5bCrisis) {
    const cUnits = getUnitsForChapter(chS5bCrisis.id);
    s5bCrisisMeta = aggregateUnitMetadata(cUnits);
    const splitRes = splitS5bPostRemapCrisis(getChapterFullMarkdown(cUnits));
    brickImmoFromS5b = splitRes.brickAndImmoForVol4;
    if (splitRes.didSplit) {
      const meta = aggregateUnitMetadata(cUnits);
      meta.sourceOriginIds = Array.from(new Set([...meta.sourceOriginIds, chS5bCrisis.id]));
      await replaceChapterUnitsAtomically({
        chapterId: chS5bCrisis.id,
        volumeId: VOL_10,
        domainTag: 'remap_tuning',
        title:
          'ریلرن کروز/اکومکس، رفع هانتینگ دور آرام 2×2، برش دریچه بالای ۵۰۰۰ RPM و اطلس شمع‌ها',
        shortSummary:
          'پروتکل رفع نوسان دور آرام، مهار ناک، پایش حرارتی، یاددهی دریچه برقی و اطلس شمع‌ها پس از ریمپ (ریکاوری بریک و تله Immo-Off به جلد ۴ منتقل شد).',
        orderIndex: chS5bCrisis.orderIndex,
        pedagogicalRank: chS5bCrisis.pedagogicalRank,
        markdown: splitRes.remainingForVol10,
        meta,
      });
      splitsExecuted += 1;
    }
  }

  // 4d. ch-nb5-immo-multiplex -> split into Immo (Vol 4 Ch 6) & Multiplex (Vol 2 Ch 2)
  let immoFromNb5 = '';
  let muxFromNb5 = '';
  let nb5ImmoMuxMeta: AggregatedChapterMetadata | null = null;
  const chNb5ImmoMux = chapterMap.get('ch-nb5-immo-multiplex');
  if (chNb5ImmoMux) {
    const iUnits = getUnitsForChapter(chNb5ImmoMux.id);
    nb5ImmoMuxMeta = aggregateUnitMetadata(iUnits);
    const splitRes = splitNb5ImmoMultiplex(getChapterFullMarkdown(iUnits));
    immoFromNb5 = splitRes.immoForVol4;
    muxFromNb5 = splitRes.multiplexForVol2;
  }

  // 4e. ch-s4-iran-china-4phase-timeline -> split into Phases 1-3 (Vol 4 Hist 1) & Phase 4+ (Vol 4 Hist 5)
  let timelinePhases1to3 = '';
  let timelinePhase4Plus = '';
  let timelineMeta: AggregatedChapterMetadata | null = null;
  const chS4Timeline = chapterMap.get('ch-s4-iran-china-4phase-timeline');
  if (chS4Timeline) {
    const tUnits = getUnitsForChapter(chS4Timeline.id);
    timelineMeta = aggregateUnitMetadata(tUnits);
    const splitRes = splitS4Timeline4Phases(getChapterFullMarkdown(tUnits));
    timelinePhases1to3 = splitRes.phases1to3;
    timelinePhase4Plus = splitRes.phase4Plus;
  }

  // --------------------------------------------------------------------------
  // 5. Build Vol 4's 6 Unified Genealogical Chapters (Zero-Loss Union-Merge)
  // --------------------------------------------------------------------------
  const buildMetadataForIds = (ids: string[], extras: AggregatedChapterMetadata[] = []) => {
    const collected: AggregatedChapterMetadata[] = [];
    for (const id of ids) {
      const units = getUnitsForChapter(id);
      if (units.length > 0) {
        collected.push(aggregateUnitMetadata(units));
      }
    }
    collected.push(...extras);
    return mergeMetadataList(collected, ids);
  };

  interface Vol4UnifiedSpec {
    id: string;
    title: string;
    shortSummary: string;
    orderIndex: number;
    supersededFullChapterIds: string[];
    sources: SectionedMergeSource[];
    extraMetas: AggregatedChapterMetadata[];
  }

  const getBodyIfExists = (chapterId: string): string => {
    const units = getUnitsForChapter(chapterId);
    return units.length > 0 ? getChapterFullMarkdown(units) : '';
  };

  const vol4Specs: Vol4UnifiedSpec[] = [
    {
      id: VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH1_ECU_HW_AND_TIMELINE,
      title: 'تبارشناسی ۱ (ادغام زیان‌صفر): معماری سخت‌افزار پایه ECU، حافظه‌ها و ۴ فاز تکامل ایران (۱۳۷۱–۱۳۹۹)',
      shortSummary:
        'تلفیق بدون افت فصل ۳ ریمپ (سخت‌افزار/حافظه/میکروکنترلر)، دروس ۱ و ۲ کتاب ۱۴ درسی و فازهای ۱ تا ۳ تکامل ECU در ایران.',
      orderIndex: 3,
      supersededFullChapterIds: ['ch-remap-03', 'ch-ecu14-l01', 'ch-ecu14-l02'],
      sources: [
        {
          sourceChapterId: 'ch-remap-03',
          sourceLabelFa: 'مجلد ریمپ فصل ۳ (سخت‌افزار ECU)',
          markdown: getBodyIfExists('ch-remap-03'),
        },
        {
          sourceChapterId: 'ch-ecu14-l01',
          sourceLabelFa: 'کتاب ۱۴ درسی · درس ۱ (معماری حافظه و امنیت)',
          markdown: getBodyIfExists('ch-ecu14-l01'),
        },
        {
          sourceChapterId: 'ch-ecu14-l02',
          sourceLabelFa: 'کتاب ۱۴ درسی · درس ۲ (طلوع انژکتور ایران)',
          markdown: getBodyIfExists('ch-ecu14-l02'),
        },
        {
          sourceChapterId: 'ch-s4-iran-china-4phase-timeline',
          sourceLabelFa: 'سشن ۴ (فازهای ۱ تا ۳ تکامل ایران)',
          markdown: timelinePhases1to3,
        },
      ],
      extraMetas: timelineMeta ? [timelineMeta] : [],
    },
    {
      id: VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH2_SAGEM_VALEO,
      title: 'تبارشناسی ۲ (ادغام زیان‌صفر): خانواده جامع ساژم و والئو PSA (SL96، S2000، PL4، J34/J35 تا V46.11)',
      shortSummary:
        'ادغام کامل تاریخچه ساژم و والئو، آی‌سی‌های بردهای رزین‌دار، ترفند جامپر منفی ۴۰ درجه و کدهای کالیبره کارگاهی.',
      orderIndex: 4,
      supersededFullChapterIds: ['ch-ecu14-l03', 'ch-s4-sagem-valeo-sl96-v46'],
      sources: [
        {
          sourceChapterId: 'ch-ecu14-l03',
          sourceLabelFa: 'کتاب ۱۴ درسی · درس ۳ (ساژم و والئو PSA)',
          markdown: getBodyIfExists('ch-ecu14-l03'),
        },
        {
          sourceChapterId: 'ch-s4-sagem-valeo-sl96-v46',
          sourceLabelFa: 'سشن ۴ (ساژم SL96 تا والئو V46.11)',
          markdown: getBodyIfExists('ch-s4-sagem-valeo-sl96-v46'),
        },
      ],
      extraMetas: [],
    },
    {
      id: VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH3_BOSCH_LINEAGE,
      title: 'تبارشناسی ۳ (ادغام زیان‌صفر): دودمان کامل بوش ایران (MP5.2 تا ME17.9.71) و مرجع ۲۷ نکته‌ای',
      shortSummary:
        'ادغام بدون افت امپراتوری بوش ایران (MP7.3، M7.4.4، ME7.4.4، ME7.4.5، ME7.4.9، ME17) همراه با جدول ۱۶ ستونه سشن ۳.',
      orderIndex: 5,
      supersededFullChapterIds: ['ch-ecu14-l04', 'ch-nb5-bosch-27pt-reference'],
      sources: [
        {
          sourceChapterId: 'ch-ecu14-l04',
          sourceLabelFa: 'کتاب ۱۴ درسی · درس ۴ (بوش ایران)',
          markdown: getBodyIfExists('ch-ecu14-l04'),
        },
        {
          sourceChapterId: 'ch-nb5-bosch-27pt-reference',
          sourceLabelFa: 'سشن ۳ (مرجع ۲۷ نکته‌ای و جدول ۱۶ ستونه بوش)',
          markdown: getBodyIfExists('ch-nb5-bosch-27pt-reference'),
        },
      ],
      extraMetas: [],
    },
    {
      id: VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH4_SIEMENS_CROUSE_CNG,
      title: 'تبارشناسی ۴ (ادغام زیان‌صفر): زیمنس، کروز، کنتیننتال، کسنس و دوگانه‌سوزهای CNG (۱۳۸۴–۱۴۰۵)',
      shortSummary:
        'تلفیق کامل تاریخچه ۲۰ ساله زیمنس، الفبای ۸حرفی کروز، عصر بدون فلش (CGE/CBM/CGX)، مدل‌های CGD/CIX و سیستم‌های دوگانه‌سوز CNG.',
      orderIndex: 6,
      supersededFullChapterIds: [
        'ch-ecu14-l05',
        'ch-ecu14-l06',
        'ch-siemens-hw-evolution',
        'ch-nb5-siemens-cgd-kesens',
      ],
      sources: [
        {
          sourceChapterId: 'ch-ecu14-l05',
          sourceLabelFa: 'کتاب ۱۴ درسی · درس ۵ (زیمنس و کنتیننتال)',
          markdown: getBodyIfExists('ch-ecu14-l05'),
        },
        {
          sourceChapterId: 'ch-ecu14-l06',
          sourceLabelFa: 'کتاب ۱۴ درسی · درس ۶ (دوگانه‌سوزهای CNG)',
          markdown: getBodyIfExists('ch-ecu14-l06'),
        },
        {
          sourceChapterId: 'ch-siemens-hw-evolution',
          sourceLabelFa: 'مرجع تکامل ۲۰ ساله زیمنس و الفبای کروز',
          markdown: getBodyIfExists('ch-siemens-hw-evolution'),
        },
        {
          sourceChapterId: 'ch-nb5-siemens-cgd-kesens',
          sourceLabelFa: 'سشن ۳ (تکمله زیمنس CGD، کسنس و CIX)',
          markdown: getBodyIfExists('ch-nb5-siemens-cgd-kesens'),
        },
      ],
      extraMetas: [],
    },
    {
      id: VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH5_MODERN_IRAN_CHINA_DELPHI,
      title: 'تبارشناسی ۵ (ادغام زیان‌صفر): نسل مدرن داخلی (کروز/عظام/AECS/ساگا)، چینی (بوش/دلفی) و وارداتی',
      shortSummary:
        'تلفیق کامل دروس ۷ تا ۱۱ کتاب ۱۴ درسی همراه با فاز چهارم و ضمایم چینی/وارداتی سشن ۴ تا افق ۱۴۰۵.',
      orderIndex: 7,
      supersededFullChapterIds: [
        'ch-ecu14-l07',
        'ch-ecu14-l08',
        'ch-ecu14-l09',
        'ch-ecu14-l10',
        'ch-ecu14-l11',
      ],
      sources: [
        {
          sourceChapterId: 'ch-ecu14-l07',
          sourceLabelFa: 'کتاب ۱۴ درسی · درس ۷ (گذار یورو ۴/۵ داخلی)',
          markdown: getBodyIfExists('ch-ecu14-l07'),
        },
        {
          sourceChapterId: 'ch-ecu14-l08',
          sourceLabelFa: 'کتاب ۱۴ درسی · درس ۸ (نسل جدید داخلی ۱۴۰۰–۱۴۰۵)',
          markdown: getBodyIfExists('ch-ecu14-l08'),
        },
        {
          sourceChapterId: 'ch-ecu14-l09',
          sourceLabelFa: 'کتاب ۱۴ درسی · درس ۹ (موج اول بوش چین)',
          markdown: getBodyIfExists('ch-ecu14-l09'),
        },
        {
          sourceChapterId: 'ch-ecu14-l10',
          sourceLabelFa: 'کتاب ۱۴ درسی · درس ۱۰ (دلفی و ملکو)',
          markdown: getBodyIfExists('ch-ecu14-l10'),
        },
        {
          sourceChapterId: 'ch-ecu14-l11',
          sourceLabelFa: 'کتاب ۱۴ درسی · درس ۱۱ (توربو/GDI چین ME17/MED17/MG1)',
          markdown: getBodyIfExists('ch-ecu14-l11'),
        },
        {
          sourceChapterId: 'ch-s4-iran-china-4phase-timeline',
          sourceLabelFa: 'سشن ۴ (فاز چهارم + ضمیمه چینی و وارداتی)',
          markdown: timelinePhase4Plus,
        },
      ],
      extraMetas: timelineMeta ? [timelineMeta] : [],
    },
    {
      id: VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH6_IMMO_AND_BRICK_RECOVERY,
      title: 'تبارشناسی ۶ (انتقال متمرکز امنیت و امداد): ایموبلایزر، اصول Immo-Off و ریکاوری ECU بریک‌شده',
      shortSummary:
        'تجمیع کامل مباحث ایموبلایزر و Immo-Off از جلد ۲ و جلد ۳ به همراه پروتکل امدادی ریکاوری ECU بریک‌شده (Boot/JTAG/Mask ROM) و تله ناک پنهان از جلد ۱۰.',
      orderIndex: 8,
      supersededFullChapterIds: [],
      sources: [
        {
          sourceChapterId: 'ch-nb5-immo-multiplex',
          sourceLabelFa: 'سشن ۳ · بخش ایموبلایزر و Immo-Off (منتقل‌شده از جلد ۲)',
          markdown: immoFromNb5,
        },
        {
          sourceChapterId: 'ch-s5a-static-checklist-mux-immo',
          sourceLabelFa: 'سشن ۵A · بخش ۸-۶ پروتکل ۵گانه ایموبلایزر',
          markdown: s5aChecklistImmoPart,
        },
        {
          sourceChapterId: 'ch-s5b-post-remap-crisis-relearn',
          sourceLabelFa: 'سشن ۵B · خطاهای دانلود، تله Immo-Off و ریکاوری بریک',
          markdown: brickImmoFromS5b,
        },
      ],
      extraMetas: [nb5ImmoMuxMeta, s5bCrisisMeta].filter(
        (x): x is AggregatedChapterMetadata => x !== null
      ),
    },
  ];

  for (const spec of vol4Specs) {
    const activeSources = spec.sources.filter((s) => s.markdown.trim().length > 0);
    const existingTarget = chapterMap.get(spec.id);
    const existingUnits = existingTarget ? getUnitsForChapter(existingTarget.id) : [];
    const isEnriched = existingUnits.some(
      (u) =>
        u.cleanText.includes('hossein.roosta.90@gmail.com') &&
        u.cleanText.includes('vol4-hist')
    );

    if (activeSources.length === 0 && existingTarget && isEnriched) {
      // Already unified and enriched; keep idempotent!
      continue;
    }

    const sourcesForUnion: SectionedMergeSource[] = [];
    const extraMetas: AggregatedChapterMetadata[] = [...spec.extraMetas];
    if (existingTarget && isEnriched) {
      const existingMeta = aggregateUnitMetadata(existingUnits);
      const missingSources = activeSources.filter(
        (s) => !existingMeta.sourceOriginIds.includes(s.sourceChapterId)
      );
      if (missingSources.length === 0) {
        // Already contains every source origin ID and enriched
        for (const oldId of spec.supersededFullChapterIds) {
          if (chapterMap.has(oldId)) {
            await deleteMasterChapter(oldId);
            mergedLegacyChaptersRemoved += 1;
          }
        }
        continue;
      }
      sourcesForUnion.push({
        sourceChapterId: existingTarget.id,
        sourceLabelFa: 'محتوای پیشین ادغام‌شده',
        markdown: getChapterFullMarkdown(existingUnits),
      });
      extraMetas.push(existingMeta);
      sourcesForUnion.push(...missingSources);
    } else if (existingTarget && !isEnriched) {
      // Existing chapter needs pedagogical enrichment!
      const existingMeta = aggregateUnitMetadata(existingUnits);
      sourcesForUnion.push({
        sourceChapterId: existingTarget.id,
        sourceLabelFa: 'محتوای پایه ادغام‌شده',
        markdown: getChapterFullMarkdown(existingUnits),
      });
      extraMetas.push(existingMeta);
      const missingSources = activeSources.filter(
        (s) => !existingMeta.sourceOriginIds.includes(s.sourceChapterId)
      );
      sourcesForUnion.push(...missingSources);
    } else {
      sourcesForUnion.push(...activeSources);
    }

    if (sourcesForUnion.length === 0) continue;

    const merged = unionMergeSectionedMarkdown(sourcesForUnion);
    const combinedOriginIds = Array.from(
      new Set([
        ...spec.supersededFullChapterIds,
        ...sourcesForUnion.map((s) => s.sourceChapterId),
        ...merged.sourceOriginIds,
      ])
    ).filter((id) => id !== spec.id);

    const meta = buildMetadataForIds(
      spec.supersededFullChapterIds,
      extraMetas
    );
    meta.sourceOriginIds = Array.from(new Set([...meta.sourceOriginIds, ...combinedOriginIds]));

    const leadInMd = getVol4HistLeadInMarkdown(spec.id);
    const capstoneMd = getVol4HistCapstoneMarkdown(spec.id);
    const extraFigures = getVol4HistFigures(spec.id);
    const extraAnchors = getVol4HistAnchors(spec.id);

    meta.canonicalAnchors = Array.from(
      new Set([...meta.canonicalAnchors, ...merged.preservedAnchors, ...extraAnchors])
    );
    if (extraFigures.length > 0) {
      meta.figureAssets = Array.from(new Set([...meta.figureAssets, ...extraFigures]));
    }

    const fullPedagogicalMarkdown = [
      leadInMd,
      merged.mergedMarkdown,
      capstoneMd,
    ].filter(Boolean).join('\n\n');

    await replaceChapterUnitsAtomically({
      chapterId: spec.id,
      volumeId: VOL_04,
      domainTag: 'ecu_cybersecurity',
      title: spec.title,
      shortSummary: spec.shortSummary,
      orderIndex: spec.orderIndex,
      pedagogicalRank: 2,
      markdown: fullPedagogicalMarkdown,
      meta,
    });
    unifiedVol4ChaptersBuilt += 1;

    for (const oldId of spec.supersededFullChapterIds) {
      if (chapterMap.has(oldId)) {
        await deleteMasterChapter(oldId);
        mergedLegacyChaptersRemoved += 1;
      }
    }
  }

  // Also delete ch-s4-iran-china-4phase-timeline now that both Hist 1 and Hist 5 preserved it
  if (chapterMap.has('ch-s4-iran-china-4phase-timeline')) {
    await deleteMasterChapter('ch-s4-iran-china-4phase-timeline');
    mergedLegacyChaptersRemoved += 1;
  }

  // Refresh units & chapters after Vol 4 consolidation
  chapters = await listMasterChapters();
  chapterMap = new Map(chapters.map((c) => [c.id, c]));
  allUnits = await listMasterKnowledgeUnits();

  // --------------------------------------------------------------------------
  // 6. Cross-Volume Target Merges & Clean Evictions
  // --------------------------------------------------------------------------

  // 6a. Vol 1 Ch 1 <= ch-remap-01 + mechanical/fuel from ch-s5a-mechanical-fuel-basemap
  const buildVol1Ch1PostMergeCapstoneMarkdown = (): string => {
    return [
      '---',
      '',
      '## جمع‌بندی جامع تلفیقی، پل سنسوری به جلدهای بعدی و خودآزمایی تسلط فصل ۱ {#vol1-ch1-capstone-quiz}',
      '',
      'اکنون که مسیر کامل مکانیک پایه پیشرانه (از شناخت پیچ‌های سرسیلندر و تایمینگ تا نسبت تراکم، چرخه چهارزمانه، دبی سوخت و آزمون‌های کمپرس خشک و تر) را فرا گرفتید، باید بتوانید **ایرادات فیزیکی موتور** را به **زبان سنسورها و داده‌های زنده ECU** ترجمه کنید. هیچ نقشه نرم‌افزاری (Remap) در دنیا نمی‌تواند نشتی رینگ یا سوپاپ سوخته را ترمیم کند؛ بلکه عیب مکانیکی همیشه خود را به‌صورت ردپای مشخص در سنسورها و جداول جلدهای بعدی نشان می‌دهد.',
      '',
      '### جدول پل سنسوری و عیب‌یابی: از نقص مکانیکی فصل ۱ تا سنسورهای جلد ۲ و دیاگ جلد ۳',
      '',
      '| نقص مکانیکی آموخته‌شده در فصل ۱ | علامت مستقیم در آزمون کارگاهی | ردپای الکتریکی و دیتای زنده در ECU | ادامه مسیر در جلدهای ۲ و ۳ |',
      '| --- | --- | --- | --- |',
      '| نشت رینگ پیستون یا خراش جداره سیلندر | افت کمپرس خشک بیش از ۱۰٪ که با آزمون تر (افزودن ۵ تا ۱۰ سی‌سی روغن) به حالت نرمال برمی‌گردد | افزایش `Blow-by` در محفظه کارتل، لرزش دور آرام، خطای `P030x` (میس‌فایر) و افت توان در بار بالا | جلد ۲ فصل ۱ (سیگنال سنسور `CKP` و تحلیل میس‌فایر) · جلد ۳ فصل ۱ (تفسیر داده‌های زنده) |',
      '| سوختگی یا نشست نامناسب سوپاپ دود/هوا | افت کمپرس خشک که با آزمون تر هیچ تغییری نمی‌کند + نوسان عقربه وکیوم‌سنج | بالارفتن فشار منیفولد در دور آرام (`MAP > 400 mbar`)، مکث در گازخوری و نوسان کاذب `O2` به‌دلیل خروج اکسیژن نسوخته | جلد ۲ فصل ۱ (اسیلوسکوپ سنسور `MAP` و `O2`) · جلد ۳ فصل ۶ (`Dynamic Live Data`) |',
      '| جابه‌جایی ۱ تا ۲ دندانه در تایمینگ میل‌سوپاپ (`Valve Overlap` غلط) | راندمان حجمی ناقص و افت محسوس گشتاور در دور پایین یا بالا (بدون نشت کمپرس حاد) | انحراف زاویه همبستگی `CKP/CMP` (کد خطای `P0016`) و افت شدید خلأ در منیفولد هوا (`MAP > 420 mbar`) | جلد ۲ فصل ۱ (هم‌زمانی سیگنال میل‌لنگ و میل‌سوپاپ) · جلد ۱ فصل ۴ (`VE` و `MBT`) |',
      '| فیلر سفت سوپاپ در موتور `XU7P` (کمتر از ۰.۲۰ / ۰.۴۰ میلی‌متر در حالت سرد) | گیرکردن لحظه‌ای سوپاپ در حالت نیمه‌باز هنگام گرم‌شدن پیشرانه | لرزش سنگین دور آرام در دمای کاری بالا، ثبت خطای `Misfire` پس از گرم‌شدن موتور و احتمال برگشت شعله | جلد ۱ فصل ۳ (مدیریت حرارتی سرسیلندر) · جلد ۳ فصل ۲ (درخت تصمیم خطاهای احتراق) |',
      '| خرابی سرهم‌شدن یا نشتی انژکتور / افت دبی ریل سوخت | افت فشار در آزمایش سه‌گانه ریل سوخت یا افت سریع فشار ساکن پس از خاموش‌کردن پمپ | افزایش شدید `STFT` و `LTFT` به سمت مثبت (بالای `+10%`)، دیر روشن‌شدن صبحگاهی و کد خطای `P0171` | جلد ۱ فصل ۲ (فرمول جذر فشار و دینامیک `AFR`) · جلد ۳ فصل ۱ (`STFT/LTFT`) |',
      '| کربن‌گرفتگی سنگین تاج پیستون یا کف‌تراشی بیش از حد سرسیلندر | افزایش ناخواسته نسبت تراکم واقعی (`CR`) فراتر از تحمل اکتان بنزین | گزارش مستمر کوبش در سنسور ناک و اعمال ریتارد تطبیقی (`wkra`) در دورهای میانی و تحت بار | جلد ۱ فصل ۵ (نمودار $P-\\theta$ و ناک) · جلد ۵ فصل ۳ (فرمول دریپر و کنترل ناک) |',
      '',
      '### نقشه پل مفهومی رو‌به‌جلو به جلدهای ۵، ۹ و ۱۰',
      '',
      '1. **دروازه صفر ورود به جلد ۵ و جلد ۱۰ (`WinOLS` و ریمپ):** در جلسات حرفه‌ای ریمپ، پیش از باز کردن فایل باینری ECU، موتور باید از تمام آزمون‌های این فصل (تست کمپرس با اختلاف زیر ۱۰ درصد بین سیلندرها، فشار ساکن سوخت بدون نشت و خلأ منیفولد زیر `400 mbar` در دور آرام) سربلند بیرون بیاید؛ در غیر این صورت تغییر مپ‌های سوخت و جرقه تنها عیب مکانیکی را پنهان کرده یا سرعت تخریب موتور را دوچندان می‌کند.',
      '2. **دروازه ورود به جلد ۹ (داینو و ابزارهای تست):** تمام مفاهیم گشتاور، توان و راندمان حجمی که در بخش‌های بعدی همین جلد ۱ یاد می‌گیرید، پایه ریاضی تفسیر منحنی‌های داینو در جلد ۹ است.',
      '',
      '### خودآزمایی تعاملی و چندسطحی فصل ۱ (سطوح درک تا تحلیل عیب کارگاهی)',
      '',
      '**پرسش ۱ (درک مفهومی — چرخه چهارزمانه و تایمینگ سوپاپ‌ها):** چرا در طراحی موتورهای چهارزمانه بنزینی، سوپاپ دود دقیقاً در `BDC` بسته نمی‌شود و سوپاپ هوا کمی قبل از `TDC` باز می‌شود (`Valve Overlap`)؟ اگر این هم‌پوشانی در اثر بستن غلط تسمه تایم از بین برود یا بیش از حد زیاد شود، موتور چه رفتاری نشان می‌دهد؟',
      '',
      '> **پاسخ تشریحی:** وجود `Valve Overlap` به ستون گازهای در حال خروج اگزوز اجازه می‌دهد با اثر مکش دینامیکی (مومنتوم جریان)، باقی‌مانده دود محفظه را کامل تخلیه کرده و جریان هوای تازه را پیش از پایین‌رفتن پیستون به داخل سیلندر بکشد (بهبود راندمان حجمی در دورهای میانی و بالا). اگر تایمینگ غلط باعث جابه‌جایی و به هم خوردن این پنجره شود، یا دود در سیلندر حبس می‌شود و موتور در دور بالا خفه می‌کند، یا هوای تازه خام وارد اگزوز شده و فشار خلأ منیفولد در دور آرام به بالای `400 mbar` سقوط کرده و موتور دچار لرزش و میس‌فایر می‌شود.',
      '',
      '**پرسش ۲ (محاسبه مهندسی — گشتاور پیچ سرسیلندر `TTY` و فیلرگیری `XU7P`):** چرا در بستن پیچ‌های سرسیلندر با مشخصه `20 Nm + 260°` از زاویه‌سنج به‌جای یک عدد گشتاور تک‌مرحله‌ای استفاده می‌شود، و چرا اگر فیلر سوپاپ‌های دود موتور `XU7P` را به جای `0.40 mm` روی `0.20 mm` سرد ببندید، موتور پس از گرم‌شدن بد کار می‌کند؟',
      '',
      '> **پاسخ تشریحی:** در پیچ‌های الاستیک-پلاستیک (`TTY`)، بخش عمده گشتاور آچار صرف غلبه بر اصطکاک زیر سر پیچ و رزوه می‌شود و ممکن است به خطا منجر شود؛ اما چرخاندن به اندازه `260°` پس از یک گشتاور اولیه کم (`20 Nm`) مستقیماً کشش طولی دقیق پیچ در ناحیه تسلیم را تضمین می‌کند تا واشر سرسیلندر آب‌بندی یکنواختی داشته باشد. در `XU7P` نیز ساق سوپاپ دود دمای بسیار بالایی را تحمل می‌کند و هنگام رسیدن به دمای کاری دچار انبساط طولی بیشتری می‌شود؛ اگر لقی سرد کمتر از `0.40 mm` تنظیم شود، در حالت گرم لقی به صفر رسیده و سوپاپ کاملاً روی سیت نمی‌نشیند و کمپرس نشت می‌کند.',
      '',
      '**پرسش ۳ (تحلیل عیب کارگاهی — آزمون کمپرس خشک و تر):** روی یک موتور `EF7` بنزینی چهارسیلندر با نامیزانی دور آرام، فشار کمپرس خشک سیلندرهای ۱ تا ۴ به ترتیب `14.1`، `14.0`، `10.5` و `13.9 bar` اندازه‌گیری شده است. پس از تزریق ۷ سی‌سی روغن از دهانه شمع سیلندر ۳ (آزمون تر)، فشار کمپرس سیلندر ۳ همچنان روی `10.7 bar` باقی می‌ماند. ابتدا درصد افت سیلندر ۳ نسبت به میانگین یا حداکثر سالم را بسنجید و سپس تشخیص دقیق مکانیکی را بیان کنید.',
      '',
      '> **پاسخ تشریحی:** اختلاف سیلندر ۳ با بالاترین سیلندر سالم برابر است با `(14.1 - 10.5) / 14.1 = 25.53%` که بسیار فراتر از خط قرمز مجاز ۱۰ درصد است (و هرگونه ریمپ روی این موتور اکیداً ممنوع است). از آنجا که افزودن روغن باعث پرشدن درز رینگ‌ها و جهش فشار نشده (`10.5` به `10.7 bar` یعنی تغییر ناچیز)، رینگ‌های پیستون سالم هستند و نشتی در **بخش بالایی سیلندر (سرسیلندر)** رخ داده است؛ یعنی یا سوپاپ دود/هوا سوخته و کج شده، یا نشیمنگاه سوپاپ (Seat) آب‌بندی ندارد، یا واشر سرسیلندر در ناحیه همان سیلندر دچار نشتی شده است.',
      '',
      '**پرسش ۴ (کاربرد یکپارچه — انتخاب ابزار قفل تایمینگ و تمایز تزریق سوخت):** یک تعمیرکار قصد دارد تسمه تایم یک پیشرانه `TU5` را تعویض کند و سپس روی خودروی دیگری مجهز به موتور `GDI` توربوشارژ فشار سوخت ریل را با گیج عقربه‌ای کارگاهی `PFI` اندازه بگیرد. دو خطای استاندارد و ایمنی این دو اقدام را توضیح دهید.',
      '',
      '> **پاسخ تشریحی:** در `TU5` قفل کردن میل‌سوپاپ‌ها و میل‌لنگ بدون پین‌های استاندارد (`0132-AJ1`، `0132-AJ2` و `0132-QY`) و اتکا به علامت‌گذاری چشمی، احتمال خطای نیم‌دندانه یا یک‌دندانه و برخورد پیستون با سوپاپ را ایجاد می‌کند. در مورد دوم، سیستم `PFI` در فشار `3` تا `6 bar` کار می‌کند، در حالی که ریل سوخت سیستم `GDI` به‌وسیله پمپ فشارقوی مکانیکی (`HPFP`) فشاری بین `150` تا `350 bar` دارد؛ اتصال گیج کم‌فشار کارگاهی به ریل `GDI` موجب ترکیدن فوری گیج و خطر پاشش پرفشار بنزین و آتش‌سوزی است و فشار ریل `GDI` باید فقط از طریق سنسور فشار ریل (`FRP`) در دیاگ یا تجهیزات تست فشارقوی استاندارد خوانده شود.',
    ].join('\n');
  };

  const vol1Ch1 = chapterMap.get('vol-ref-01-engine-mechanics-ch-1');
  if (vol1Ch1) {
    // Purge any stale deprecated/rejected units in Volume 1 so active/archived rows never diverge
    for (const staleUnit of allUnits) {
      if (
        staleUnit.volumeId === VOL_01 &&
        (staleUnit.lifecycleStatus !== 'active' || staleUnit.verificationStatus === 'rejected')
      ) {
        await deleteMasterKnowledgeUnit(staleUnit.id);
      }
    }

    const v1Units = getUnitsForChapter(vol1Ch1.id);
    const v1Meta = aggregateUnitMetadata(v1Units);
    const currentFullMd = getChapterFullMarkdown(v1Units);
    const capstoneMd = buildVol1Ch1PostMergeCapstoneMarkdown();

    const isMissingMergedSources =
      chapterMap.has('ch-remap-01') ||
      Boolean(mechForVol1 && !v1Meta.sourceOriginIds.includes('ch-s5a-mechanical-fuel-basemap'));

    const isVol1Ch1Upgraded =
      currentFullMd.includes('## ۱-۰. ورود از سطح صفر مطلق') &&
      currentFullMd.includes('/assets/encyclopedia/vol1/vol1_fig01_dohc_cutaway.jpg') &&
      currentFullMd.includes('vol1-ch1-capstone-quiz') &&
      !currentFullMd.includes('`P-\\theta`') &&
      v1Meta.sourceOriginIds.includes('ch-remap-01') &&
      v1Meta.sourceOriginIds.includes('ch-s5a-mechanical-fuel-basemap') &&
      !v1Meta.rawExtras?.dualLayerFiveStageVerified;

    if (!isVol1Ch1Upgraded || isMissingMergedSources) {
      const starterCh1 = getStarterChapterSeedSpec('vol-ref-01-engine-mechanics-ch-1');
      const useStarterRebuild =
        !currentFullMd.includes('## ۱-۰. ورود از سطح صفر مطلق') ||
        !currentFullMd.includes('/assets/encyclopedia/vol1/vol1_fig01_dohc_cutaway.jpg') ||
        currentFullMd.includes('`P-\\theta`') ||
        Boolean(v1Meta.rawExtras?.dualLayerFiveStageVerified);

      const cleanedExistingExtras = { ...v1Meta.rawExtras };
      delete cleanedExistingExtras.originalPreRewriteMarkdown;
      delete cleanedExistingExtras.dualLayerFiveStageVerified;
      delete cleanedExistingExtras.dualLayerAuditMode;
      delete cleanedExistingExtras.dualLayerVerifiedAt;
      delete cleanedExistingExtras.dualLayerCoveragePercent;
      delete cleanedExistingExtras.dualLayerReverseQaScore;

      const starterBaseMeta: AggregatedChapterMetadata = {
        visualPayloads: useStarterRebuild ? [] : v1Meta.visualPayloads,
        figureAssets: starterCh1?.figureAssets ?? v1Meta.figureAssets,
        figureBlueprints: v1Meta.figureBlueprints,
        sourceVideoRefs: v1Meta.sourceVideoRefs,
        calibrationComparisons: v1Meta.calibrationComparisons,
        lockedAssets: v1Meta.lockedAssets,
        lockedTokens: v1Meta.lockedTokens,
        canonicalAnchors: v1Meta.canonicalAnchors,
        crossReferences: [
          ...(starterCh1?.crossReferences ?? []),
          ...v1Meta.crossReferences,
        ],
        distinctSourceHashes: v1Meta.distinctSourceHashes,
        sourceOriginIds: v1Meta.sourceOriginIds,
        rawExtras: {
          ...cleanedExistingExtras,
          ...(starterCh1?.webFigures ? { webFigures: starterCh1.webFigures } : {}),
          zeroTruncationVerified: true,
        },
      };

      const mergeSources: SectionedMergeSource[] = [];
      const extraMetas: AggregatedChapterMetadata[] = [starterBaseMeta];

      if (useStarterRebuild && starterCh1) {
        mergeSources.push({
          sourceChapterId: vol1Ch1.id,
          sourceLabelFa: 'جلد ۱ · فصل ۱ (مبانی مکانیک موتور از سطح صفر)',
          markdown: starterCh1.markdown.trim(),
        });
      } else {
        mergeSources.push({
          sourceChapterId: vol1Ch1.id,
          sourceLabelFa: 'جلد ۱ · فصل ۱ (مبانی مکانیک موتور)',
          markdown: currentFullMd,
        });
      }

      if (chapterMap.has('ch-remap-01')) {
        const r1Units = getUnitsForChapter('ch-remap-01');
        extraMetas.push(aggregateUnitMetadata(r1Units));
        if (useStarterRebuild || !v1Meta.sourceOriginIds.includes('ch-remap-01')) {
          mergeSources.push({
            sourceChapterId: 'ch-remap-01',
            sourceLabelFa: 'مبانی موتور و احتراق (منتقل‌شده از فصل ۱ ریمپ)',
            markdown: getChapterFullMarkdown(r1Units),
          });
        }
      } else if (useStarterRebuild || !v1Meta.sourceOriginIds.includes('ch-remap-01')) {
        const diskRemap01 = getCanonicalRemapChapter01SourceForReconcile();
        if (diskRemap01) {
          mergeSources.push({
            sourceChapterId: 'ch-remap-01',
            sourceLabelFa: 'مبانی موتور و احتراق (منتقل‌شده از فصل ۱ ریمپ)',
            markdown: diskRemap01.markdown,
          });
          extraMetas.push({
            visualPayloads: diskRemap01.visualPayloads,
            figureAssets: [],
            figureBlueprints: [],
            sourceVideoRefs: [],
            calibrationComparisons: [],
            lockedAssets: [],
            lockedTokens: [],
            canonicalAnchors: [],
            crossReferences: diskRemap01.crossReferences.map((r) => ({
              targetVolumeId: r.targetVolumeId,
              ...(r.targetChapterId ? { targetChapterId: r.targetChapterId } : {}),
              labelFa: r.targetLabelFa,
              relationFa: r.reasonFa,
            })),
            distinctSourceHashes: [],
            sourceOriginIds: ['ch-remap-01'],
            rawExtras: {},
          });
        }
      }

      let effectiveMechMd = mechForVol1;
      if (!effectiveMechMd && (useStarterRebuild || !v1Meta.sourceOriginIds.includes('ch-s5a-mechanical-fuel-basemap'))) {
        const s5aParsed = runNotebook20LessonsPart1Parser();
        const s5aMechCh = s5aParsed.chapters.find((c) => c.chapterId === 'ch-s5a-mechanical-fuel-basemap');
        if (s5aMechCh) {
          effectiveMechMd = splitS5aMechanicalFuelBasemap(s5aMechCh.markdownBody).mechanicalAndFuelForVol1;
        }
      }
      if (effectiveMechMd && (useStarterRebuild || !v1Meta.sourceOriginIds.includes('ch-s5a-mechanical-fuel-basemap'))) {
        if (mechMeta) extraMetas.push(mechMeta);
        mergeSources.push({
          sourceChapterId: 'ch-s5a-mechanical-fuel-basemap',
          sourceLabelFa: 'سشن ۵A · تست کمپرس خشک/تر و آزمون سه‌گانه سوخت‌رسانی',
          markdown: effectiveMechMd,
        });
      }

      const merged =
        mergeSources.length > 1
          ? unionMergeSectionedMarkdown(mergeSources)
          : {
              mergedMarkdown: mergeSources[0].markdown,
              sourceOriginIds: v1Meta.sourceOriginIds,
              preservedAnchors: v1Meta.canonicalAnchors,
            };

      const mergedWithCapstone = merged.mergedMarkdown.includes('vol1-ch1-capstone-quiz')
        ? merged.mergedMarkdown
        : `${merged.mergedMarkdown.trim()}\n\n${capstoneMd}`;

      const meta = mergeMetadataList(
        extraMetas,
        Array.from(
          new Set([
            ...v1Meta.sourceOriginIds,
            ...mergeSources.map((s) => s.sourceChapterId),
            'ch-remap-01',
            'ch-s5a-mechanical-fuel-basemap',
          ])
        )
      );
      meta.canonicalAnchors = Array.from(
        new Set([
          ...meta.canonicalAnchors,
          ...merged.preservedAnchors,
          'merged-ch-remap-01',
          'vol1-ch1-capstone-quiz',
        ])
      );

      await replaceChapterUnitsAtomically({
        chapterId: vol1Ch1.id,
        volumeId: VOL_01,
        domainTag: 'engine_mechanics',
        title: 'اصول مکانیک موتور، احتراق پایه و تست‌های کمپرس خشک/تر و سوخت (ادغام زیان‌صفر)',
        shortSummary:
          'تلفیق مکانیک پایه پیشرانه، ترمودینامیک احتراق از فصل ۱ ریمپ و تست کمپرس خشک/تر و سه‌گانه سوخت از سشن ۵A همراه با پل سنسوری و خودآزمایی تسلط.',
        orderIndex: vol1Ch1.orderIndex,
        pedagogicalRank: vol1Ch1.pedagogicalRank,
        markdown: mergedWithCapstone,
        meta,
      });
    }

    if (chapterMap.has('ch-remap-01')) {
      await deleteMasterChapter('ch-remap-01');
      mergedLegacyChaptersRemoved += 1;
    }
  }

  // 6b. Vol 10 ch-remap-09 <= Base Map & Oversized Throttle from ch-s5a-mechanical-fuel-basemap
  const chRemap09 = chapterMap.get('ch-remap-09');
  if (chRemap09 && baseMapForVol10) {
    const r9Units = getUnitsForChapter(chRemap09.id);
    const r9Meta = aggregateUnitMetadata(r9Units);
    if (!r9Meta.sourceOriginIds.includes('ch-s5a-mechanical-fuel-basemap')) {
      const merged = unionMergeSectionedMarkdown([
        {
          sourceChapterId: chRemap09.id,
          sourceLabelFa: 'مجلد کالیبراسیون · فصل ۹ (موتورهای لوازمی و پرخوران)',
          markdown: getChapterFullMarkdown(r9Units),
        },
        {
          sourceChapterId: 'ch-s5a-mechanical-fuel-basemap',
          sourceLabelFa: 'سشن ۵A · دریچه گاز بزرگ‌تر و مهندسی Base Map موتورهای تقویت‌شده',
          markdown: baseMapForVol10,
        },
      ]);
      const metas = mechMeta ? [r9Meta, mechMeta] : [r9Meta];
      const meta = mergeMetadataList(
        metas,
        Array.from(
          new Set([
            ...r9Meta.sourceOriginIds,
            'ch-remap-09',
            'ch-s5a-mechanical-fuel-basemap',
          ])
        )
      );
      meta.canonicalAnchors = Array.from(
        new Set([...meta.canonicalAnchors, ...merged.preservedAnchors])
      );
      await replaceChapterUnitsAtomically({
        chapterId: chRemap09.id,
        volumeId: VOL_10,
        domainTag: 'remap_tuning',
        title: 'موتورهای لوازمی، اتمسفریک و پرخوران + ساخت Base Map و دریچه گاز بزرگ‌تر',
        shortSummary:
          'کالیبراسیون عملی خودروهای لوازمی همراه با فرمول تشخیص دریچه گاز بزرگ‌تر و ساخت برنامه پایه (Base Map) امن پیش از داینو.',
        orderIndex: chRemap09.orderIndex,
        pedagogicalRank: chRemap09.pedagogicalRank,
        markdown: merged.mergedMarkdown,
        meta,
      });
    }
  }
  if (chapterMap.has('ch-s5a-mechanical-fuel-basemap')) {
    await deleteMasterChapter('ch-s5a-mechanical-fuel-basemap');
    mergedLegacyChaptersRemoved += 1;
  }

  // 6c. Vol 2 Ch 1 <= ch-remap-02 (Sensors & Actuators)
  const vol2Ch1 = chapterMap.get('vol-ref-02-electrical-multiplex-ch-1');
  if (vol2Ch1) {
    const v21Units = getUnitsForChapter(vol2Ch1.id);
    const v21Meta = aggregateUnitMetadata(v21Units);
    const currentFullMd = getChapterFullMarkdown(v21Units);

    const isVol2Ch1Upgraded =
      currentFullMd.includes('## ۱-۰. پیش‌سازمان‌دهنده و ورود از سطح صفر مطلق: فیزیک الکتریسیته') &&
      currentFullMd.includes('/assets/encyclopedia/vol2/vol2_fig01_ohms_law_relay_vdrop.png') &&
      (currentFullMd.includes('vol2-ch1-bloom-quizzes') || currentFullMd.includes('vol2-ch1-pedagogy-quiz')) &&
      v21Meta.sourceOriginIds.includes('ch-remap-02');

    const isMissingMergedSources = chapterMap.has('ch-remap-02');

    if (!isVol2Ch1Upgraded || isMissingMergedSources) {
      const starterCh1 = getStarterChapterSeedSpec('vol-ref-02-electrical-multiplex-ch-1');
      const starterBaseMeta: AggregatedChapterMetadata = {
        visualPayloads: v21Meta.visualPayloads,
        figureAssets: starterCh1?.figureAssets ?? v21Meta.figureAssets,
        figureBlueprints: v21Meta.figureBlueprints,
        sourceVideoRefs: v21Meta.sourceVideoRefs,
        calibrationComparisons: v21Meta.calibrationComparisons,
        lockedAssets: v21Meta.lockedAssets,
        lockedTokens: v21Meta.lockedTokens,
        canonicalAnchors: v21Meta.canonicalAnchors,
        crossReferences: [
          ...(starterCh1?.crossReferences ?? []),
          ...v21Meta.crossReferences,
        ],
        distinctSourceHashes: v21Meta.distinctSourceHashes,
        sourceOriginIds: v21Meta.sourceOriginIds,
        rawExtras: {
          ...v21Meta.rawExtras,
          ...(starterCh1?.webFigures ? { webFigures: starterCh1.webFigures } : {}),
          zeroTruncationVerified: true,
        },
      };

      const mergeSources: SectionedMergeSource[] = [];
      const extraMetas: AggregatedChapterMetadata[] = [starterBaseMeta];

      mergeSources.push({
        sourceChapterId: vol2Ch1.id,
        sourceLabelFa: 'جلد ۲ · فصل ۱ (سنسورها، عملگرها و اسیلوسکوپ از سطح صفر)',
        markdown: starterCh1?.markdown.trim() ?? currentFullMd,
      });

      if (chapterMap.has('ch-remap-02')) {
        const r2Units = getUnitsForChapter('ch-remap-02');
        extraMetas.push(aggregateUnitMetadata(r2Units));
        mergeSources.push({
          sourceChapterId: 'ch-remap-02',
          sourceLabelFa: 'مبانی سنسورها و عملگرها (منتقل‌شده از فصل ۲ ریمپ)',
          markdown: getChapterFullMarkdown(r2Units),
        });
      } else {
        const diskRemap02 = getCanonicalRemapChapter02SourceForReconcile();
        if (diskRemap02) {
          mergeSources.push({
            sourceChapterId: 'ch-remap-02',
            sourceLabelFa: 'مبانی سنسورها و عملگرها (منتقل‌شده از فصل ۲ ریمپ)',
            markdown: diskRemap02.markdown,
          });
          extraMetas.push({
            visualPayloads: diskRemap02.visualPayloads,
            figureAssets: [],
            figureBlueprints: [],
            sourceVideoRefs: [],
            calibrationComparisons: [],
            lockedAssets: [],
            lockedTokens: [],
            canonicalAnchors: [],
            crossReferences: diskRemap02.crossReferences.map((r) => ({
              targetVolumeId: r.targetVolumeId,
              ...(r.targetChapterId ? { targetChapterId: r.targetChapterId } : {}),
              labelFa: r.targetLabelFa,
              relationFa: r.reasonFa,
            })),
            distinctSourceHashes: [],
            sourceOriginIds: ['ch-remap-02'],
            rawExtras: {},
          });
        }
      }

      const merged = unionMergeSectionedMarkdown(mergeSources);
      const originIds = Array.from(
        new Set([
          ...v21Meta.sourceOriginIds,
          'ch-remap-02',
        ])
      );
      const meta = mergeMetadataList(extraMetas, originIds);
      meta.canonicalAnchors = Array.from(
        new Set([...meta.canonicalAnchors, ...merged.preservedAnchors, 'merged-ch-remap-02'])
      );
      await replaceChapterUnitsAtomically({
        chapterId: vol2Ch1.id,
        volumeId: VOL_02,
        domainTag: 'electrical_networks',
        title: 'سنسورها، عملگرها، شکل‌موج اسیلوسکوپ و کالیبراسیون ورودی‌ها (ادغام زیان‌صفر)',
        shortSummary:
          'تلفیق مرجع جامع سنسورها و عملگرها از جلد ۲ و فصل ۲ ریمپ با حفظ ۱۰۰٪ جداول و پارامترها.',
        orderIndex: vol2Ch1.orderIndex,
        pedagogicalRank: vol2Ch1.pedagogicalRank,
        markdown: merged.mergedMarkdown,
        meta,
      });
    }

    if (chapterMap.has('ch-remap-02')) {
      await deleteMasterChapter('ch-remap-02');
      mergedLegacyChaptersRemoved += 1;
    }
  }

  // 6d. Vol 2 Ch 2 <= PREPEND ch-net-03-kline-vs-p2p + APPEND multiplex parts (s5a 8-5 & nb5 mux)
  const vol2Ch2 = chapterMap.get('vol-ref-02-electrical-multiplex-ch-2');
  if (vol2Ch2) {
    const v22Units = getUnitsForChapter(vol2Ch2.id);
    const v22Meta = aggregateUnitMetadata(v22Units);
    const currentFullMd2 = getChapterFullMarkdown(v22Units);

    const isVol2Ch2Upgraded =
      currentFullMd2.includes('## ۲-۰. پیش‌سازمان‌دهنده و فلسفه پیدایش شبکه‌های مالتی‌پلکس') &&
      currentFullMd2.includes('/assets/encyclopedia/vol2/vol2_fig06_multiplex_kline_can_lin.png') &&
      (currentFullMd2.includes('vol2-ch2-bloom-quizzes') || currentFullMd2.includes('vol2-ch2-pedagogy-quiz')) &&
      v22Meta.sourceOriginIds.includes('ch-net-03-kline-vs-p2p');

    const isMissingMergedSources2 =
      chapterMap.has('ch-net-03-kline-vs-p2p') ||
      (s5aChecklistMuxPart && !v22Meta.sourceOriginIds.includes('ch-s5a-static-checklist-mux-immo')) ||
      (muxFromNb5 && !v22Meta.sourceOriginIds.includes('ch-nb5-immo-multiplex'));

    if (!isVol2Ch2Upgraded || isMissingMergedSources2) {
      const starterCh2 = getStarterChapterSeedSpec('vol-ref-02-electrical-multiplex-ch-2');
      const starterBaseMeta2: AggregatedChapterMetadata = {
        visualPayloads: v22Meta.visualPayloads,
        figureAssets: starterCh2?.figureAssets ?? v22Meta.figureAssets,
        figureBlueprints: v22Meta.figureBlueprints,
        sourceVideoRefs: v22Meta.sourceVideoRefs,
        calibrationComparisons: v22Meta.calibrationComparisons,
        lockedAssets: v22Meta.lockedAssets,
        lockedTokens: v22Meta.lockedTokens,
        canonicalAnchors: v22Meta.canonicalAnchors,
        crossReferences: [
          ...(starterCh2?.crossReferences ?? []),
          ...v22Meta.crossReferences,
        ],
        distinctSourceHashes: v22Meta.distinctSourceHashes,
        sourceOriginIds: v22Meta.sourceOriginIds,
        rawExtras: {
          ...v22Meta.rawExtras,
          ...(starterCh2?.webFigures ? { webFigures: starterCh2.webFigures } : {}),
          zeroTruncationVerified: true,
        },
      };

      const sourcesOrdered: SectionedMergeSource[] = [];
      const extraMetas: AggregatedChapterMetadata[] = [starterBaseMeta2];

      const klineCh = chapterMap.get('ch-net-03-kline-vs-p2p');
      if (klineCh) {
        const kUnits = getUnitsForChapter('ch-net-03-kline-vs-p2p');
        extraMetas.push(aggregateUnitMetadata(kUnits));
        sourcesOrdered.push({
          sourceChapterId: 'ch-net-03-kline-vs-p2p',
          sourceLabelFa: 'مقدمه پروتکل پایه · خط ارتباطی K-Line در برابر P2P {#kline-vs-p2p-protocol}',
          markdown: getChapterFullMarkdown(kUnits),
        });
      } else {
        const diskKline = getCanonicalKLineVsP2pSourceForReconcile();
        if (diskKline) {
          sourcesOrdered.push({
            sourceChapterId: 'ch-net-03-kline-vs-p2p',
            sourceLabelFa: 'مقدمه پروتکل پایه · خط ارتباطی K-Line در برابر P2P {#kline-vs-p2p-protocol}',
            markdown: diskKline.markdown,
          });
        }
      }

      sourcesOrdered.push({
        sourceChapterId: vol2Ch2.id,
        sourceLabelFa: 'جلد ۲ · فصل ۲ (معماری شبکه‌های CAN / LIN / BSI / BCM)',
        markdown: starterCh2?.markdown.trim() ?? currentFullMd2,
      });

      if (s5aChecklistMuxPart) {
        sourcesOrdered.push({
          sourceChapterId: 'ch-s5a-static-checklist-mux-immo',
          sourceLabelFa: 'سشن ۵A · عیب‌یابی ۷ نود مالتی‌پلکس (ABS / Airbag / EPS / BCM / ICM / MFD)',
          markdown: s5aChecklistMuxPart,
        });
      }

      if (muxFromNb5) {
        if (nb5ImmoMuxMeta) extraMetas.push(nb5ImmoMuxMeta);
        sourcesOrdered.push({
          sourceChapterId: 'ch-nb5-immo-multiplex',
          sourceLabelFa: 'سشن ۳ · شبکه‌های مالتی‌پلکس ایران (EcoMax / SMS / NBCM / CBMLC)',
          markdown: muxFromNb5,
        });
      }

      const merged = unionMergeSectionedMarkdown(sourcesOrdered);
      const originIds = Array.from(
        new Set([
          ...v22Meta.sourceOriginIds,
          ...sourcesOrdered.map((s) => s.sourceChapterId).filter((id) => id !== vol2Ch2.id),
        ])
      );
      const meta = mergeMetadataList(extraMetas, originIds);
      meta.canonicalAnchors = Array.from(
        new Set([...meta.canonicalAnchors, ...merged.preservedAnchors, 'kline-vs-p2p-protocol'])
      );
      await replaceChapterUnitsAtomically({
        chapterId: vol2Ch2.id,
        volumeId: VOL_02,
        domainTag: 'electrical_networks',
        title:
          'لایه ارتباطی K-Line در برابر P2P و معماری شبکه‌های مالتی‌پلکس (CAN / LIN / BSI / BCM / EcoMax)',
        shortSummary:
          'آغاز با تفکیک پروتکل سریال K-Line و P2P، ادامه با شبکه‌های CAN-BUS / LIN / DoIP و عیب‌یابی نودهای مالتی‌پلکس ایران.',
        orderIndex: vol2Ch2.orderIndex,
        pedagogicalRank: vol2Ch2.pedagogicalRank,
        markdown: merged.mergedMarkdown,
        meta,
      });
    }

    if (chapterMap.has('ch-net-03-kline-vs-p2p')) {
      await deleteMasterChapter('ch-net-03-kline-vs-p2p');
      mergedLegacyChaptersRemoved += 1;
    }
    if (chapterMap.has('ch-nb5-immo-multiplex')) {
      await deleteMasterChapter('ch-nb5-immo-multiplex');
      mergedLegacyChaptersRemoved += 1;
    }
  }


  // 6e. Vol 9 vol9_l10 <= ch-remap-10 (Dyno & Logging)
  const vol9L10 = chapterMap.get('vol9_l10');
  if (vol9L10 && chapterMap.has('ch-remap-10')) {
    const v9Units = getUnitsForChapter(vol9L10.id);
    const v9Meta = aggregateUnitMetadata(v9Units);
    const r10Units = getUnitsForChapter('ch-remap-10');
    const r10Meta = aggregateUnitMetadata(r10Units);

    if (!v9Meta.sourceOriginIds.includes('ch-remap-10')) {
      const merged = unionMergeSectionedMarkdown([
        {
          sourceChapterId: vol9L10.id,
          sourceLabelFa: 'جلد ۹ · درس دهم (تحلیل گراف ناک و داینو)',
          markdown: getChapterFullMarkdown(v9Units),
        },
        {
          sourceChapterId: 'ch-remap-10',
          sourceLabelFa: 'مجلد ریمپ فصل ۱۰ · اصول داینومتر و لاگ‌گیری پارامترها',
          markdown: getChapterFullMarkdown(r10Units),
        },
      ]);
      const meta = mergeMetadataList(
        [v9Meta, r10Meta],
        Array.from(new Set([...v9Meta.sourceOriginIds, 'ch-remap-10']))
      );
      meta.canonicalAnchors = Array.from(
        new Set([...meta.canonicalAnchors, ...merged.preservedAnchors, 'merged-ch-remap-10'])
      );
      await replaceChapterUnitsAtomically({
        chapterId: vol9L10.id,
        volumeId: VOL_09,
        domainTag: 'test_tools_dyno',
        title: `${vol9L10.title} + اصول جامع داینومتر و لاگ‌گیری پارامترها`,
        shortSummary:
          'ادغام زیان‌صفر تحلیل گراف ناک روی داینو با اصول دیتالاگینگ و راستی‌آزمایی پارامترها از فصل ۱۰ ریمپ.',
        orderIndex: vol9L10.orderIndex,
        pedagogicalRank: vol9L10.pedagogicalRank,
        markdown: merged.mergedMarkdown,
        meta,
      });
    }
    await deleteMasterChapter('ch-remap-10');
    mergedLegacyChaptersRemoved += 1;
  }

  // 6f. Vol 10 vol10_l20 <= ch-remap-25-dena-turbo-melt-case (#dena-turbo-melt-case)
  const vol10L20 = chapterMap.get('vol10_l20');
  const chDenaMelt = chapterMap.get('ch-remap-25-dena-turbo-melt-case');
  if (vol10L20 && chDenaMelt) {
    const l20Units = getUnitsForChapter(vol10L20.id);
    const l20Meta = aggregateUnitMetadata(l20Units);
    const meltUnits = getUnitsForChapter(chDenaMelt.id);
    const meltMeta = aggregateUnitMetadata(meltUnits);

    if (!l20Meta.sourceOriginIds.includes('ch-remap-25-dena-turbo-melt-case')) {
      const meltMarkdown = `## مطالعه موردی کلینیکی پایانی: ذوب شدن توربوشارژر دنا پلاس و تناقض AFR / EGT {#dena-turbo-melt-case}\n\n${getChapterFullMarkdown(meltUnits)}`;
      const merged = unionMergeSectionedMarkdown([
        {
          sourceChapterId: vol10L20.id,
          sourceLabelFa: 'جلد ۱۰ · درس بیستم (توربوشارژ ملی و TGDI چینی)',
          markdown: getChapterFullMarkdown(l20Units),
        },
        {
          sourceChapterId: 'ch-remap-25-dena-turbo-melt-case',
          sourceLabelFa: 'پرونده کلینیکی ذوب توربوشارژر دنا توربو (منتقل‌شده از رتبه ۲۵)',
          markdown: meltMarkdown,
        },
      ]);
      const meta = mergeMetadataList(
        [l20Meta, meltMeta],
        Array.from(
          new Set([...l20Meta.sourceOriginIds, 'ch-remap-25-dena-turbo-melt-case'])
        )
      );
      meta.canonicalAnchors = Array.from(
        new Set([...meta.canonicalAnchors, ...merged.preservedAnchors, 'dena-turbo-melt-case'])
      );
      await replaceChapterUnitsAtomically({
        chapterId: vol10L20.id,
        volumeId: VOL_10,
        domainTag: 'remap_tuning',
        title:
          'درس بیستم: کالیبراسیون پیشرانه‌های توربوشارژ ملی و TGDI + پرونده کلینیکی ذوب توربو دنا',
        shortSummary:
          'تحلیل گراف و کالیبراسیون عملی توربوشارژ (EF7-TC / M15TC / TGDI) همراه با مطالعه موردی کلینیکی ذوب توربو دنا و مرز حرارتی EGT.',
        orderIndex: vol10L20.orderIndex,
        pedagogicalRank: vol10L20.pedagogicalRank,
        markdown: merged.mergedMarkdown,
        meta,
      });
    }
    await deleteMasterChapter('ch-remap-25-dena-turbo-melt-case');
    mergedLegacyChaptersRemoved += 1;
  }

  // --------------------------------------------------------------------------
  // 7. Align vol10_l17..20 ↔ Vol 9 Dyno & Practical Vol 10 Chapters with Direct ↗ Links
  // --------------------------------------------------------------------------
  chapters = await listMasterChapters();
  chapterMap = new Map(chapters.map((c) => [c.id, c]));
  allUnits = await listMasterKnowledgeUnits();

  const directAlignmentLinks: Array<{
    fromId: string;
    toId: string;
    relationFa: string;
  }> = [
    {
      fromId: 'vol10_l17',
      toId: 'vol9_f3',
      relationFa: '↗ تحلیل پایه راندمان حجمی (VE) و آوانس MBT در جلد ۹ برای کالیبراسیون تنفس طبیعی',
    },
    {
      fromId: 'vol10_l17',
      toId: 'vol9_l1',
      relationFa: '↗ آناتومی ریاضی نمودار توان و گشتاور TU5 / EF7 در جلد ۹',
    },
    {
      fromId: 'vol10_l18',
      toId: 'vol9_l12',
      relationFa: '↗ استخراج نقشه تنفسی موتور و هم‌پوشانی میل‌سوپاپ CVVT روی گراف داینو (جلد ۹)',
    },
    {
      fromId: 'vol10_l18',
      toId: 'ch-remap-14',
      relationFa: '↗ پیوند مستقیم به کالیبراسیون عملی جداول VVT در ایسیو ME7.4.9',
    },
    {
      fromId: 'vol10_l19',
      toId: 'vol9_l8',
      relationFa: '↗ تکنیک روی‌هم‌اندازی نمودار (Delta Graph Overlay) پیش و پس از نصب هدرز و میل‌سوپاپ',
    },
    {
      fromId: 'vol10_l19',
      toId: 'ch-remap-09',
      relationFa: '↗ پیوند مستقیم به فصل موتورهای لوازمی، ساخت Base Map و دریچه گاز بزرگ‌تر',
    },
    {
      fromId: 'vol10_l20',
      toId: 'vol9_l9',
      relationFa: '↗ کالبدشکافی گراف AFR / Lambda زیر بوست توربو و اصلاح Transport Delay (جلد ۹)',
    },
    {
      fromId: 'vol10_l20',
      toId: 'vol9_l11',
      relationFa: '↗ تحلیل گراف فشار بوست MAP و دمای اگزوز EGT روی داینو (جلد ۹)',
    },
    {
      fromId: 'vol10_l20',
      toId: 'ch-adv-04-egt-bts-heatsoak',
      relationFa: '↗ پیوند به مبانی ترمودینامیکی EGT و حفاظت قطعات KFLBTS در جلد ۵',
    },
    {
      fromId: 'vol-ref-08-hybrid-ev-ch-4',
      toId: 'vol9_l1',
      relationFa: '↗ پل پیش‌نیازی از گشتاور دور صفر و ناحیه تضعیف میدان موتور برقی (جلد ۸) به آناتومی گراف داینو (جلد ۹)',
    },
    {
      fromId: 'vol-ref-08-hybrid-ev-ch-4',
      toId: 'vol10_l17',
      relationFa: '↗ پل پیش‌نیازی مرزبندی کالیبراسیون مجاز VCU/HCU در برابر ممنوعیت دستکاری BMS (جلد ۱۰)',
    },
    {
      fromId: 'vol-ref-08-hybrid-ev-ch-4',
      toId: 'ch-ecu14-l14',
      relationFa: '↗ ورود مستقیم به تبارشناسی کنترلرهای VCU / HCU / MCU / BMS بازار ایران و جهان (فصل ۵ جلد ۸)',
    },
    {
      fromId: 'ch-ecu14-l14',
      toId: 'vol-ref-08-hybrid-ev-ch-2',
      relationFa: '↗ بازگشت به توپولوژی‌های پنج‌گانه MHEV / HEV / PHEV / EREV / BEV در فصل ۲ جلد ۸',
    },
    {
      fromId: 'ch-ecu14-l14',
      toId: 'vol9_l1',
      relationFa: '↗ پیوند عملی کنترلرهای هیبرید/برقی به تفسیر نمودار توان و گشتاور روی داینو در جلد ۹',
    },
    {
      fromId: 'ch-ecu14-l14',
      toId: 'vol10_l17',
      relationFa: '↗ پیوند مستقیم مرزبندی کالیبراسیون VCU/HCU و خطوط قرمز ایمنی BMS به جلد ۱۰',
    },
  ];

  // Ensure reciprocal alignment entries exist directly on primary units
  const unitsByChapter = new Map<string, MasterKnowledgeUnitRow[]>();
  for (const u of allUnits) {
    const list = unitsByChapter.get(u.chapterId) || [];
    list.push(u);
    unitsByChapter.set(u.chapterId, list);
  }

  for (const link of directAlignmentLinks) {
    const srcCh = chapterMap.get(link.fromId);
    const dstCh = chapterMap.get(link.toId);
    if (!srcCh || !dstCh) continue;
    const srcUnits = sortUnitsForChapter(unitsByChapter.get(srcCh.id) || []);
    if (srcUnits.length === 0) continue;
    const primary = srcUnits[0];
    const meta = (primary.technicalMetadataJson || {}) as Record<string, unknown>;
    const existingRefs = Array.isArray(meta.crossReferences)
      ? ([...meta.crossReferences] as Array<Record<string, unknown>>)
      : [];
    if (!existingRefs.some((r) => r.targetChapterId === dstCh.id)) {
      const dstVol = CANONICAL_VOLUMES_MAP[dstCh.volumeId];
      existingRefs.push({
        targetVolumeId: dstCh.volumeId,
        targetChapterId: dstCh.id,
        targetDomain: dstVol?.automotiveDomain || 'remap_tuning',
        targetTitleFa: dstCh.title,
        labelFa: `جلد ${dstVol?.volumeNumber || ''} · ${dstCh.title}`,
        relationFa: link.relationFa,
        descriptionFa: link.relationFa,
      });
      const nextMeta = { ...meta, crossReferences: existingRefs };
      await updateMasterKnowledgeUnit(primary.id, {
        technicalMetadataJson: nextMeta,
      });
      primary.technicalMetadataJson = nextMeta;
    }
  }

  // --------------------------------------------------------------------------
  // 8. Global Cross-Reference Canonicalization & A ⇄ B Bidirectional Symmetry
  // --------------------------------------------------------------------------
  allUnits = await listMasterKnowledgeUnits();
  chapters = await listMasterChapters();
  chapterMap = new Map(chapters.map((c) => [c.id, c]));

  let crossRefsNormalized = 0;
  let symmetricBackRefsAdded = 0;

  // Group units fresh
  const freshUnitsByChapter = new Map<string, MasterKnowledgeUnitRow[]>();
  for (const u of allUnits) {
    if (u.lifecycleStatus !== 'active' || u.verificationStatus === 'rejected') continue;
    const arr = freshUnitsByChapter.get(u.chapterId) || [];
    arr.push(u);
    freshUnitsByChapter.set(u.chapterId, arr);
  }

  // Track directed edges A -> B from active units
  const directedEdges = new Map<string, Map<string, Record<string, unknown>>>();

  for (const [chId, chUnits] of freshUnitsByChapter.entries()) {
    const sorted = sortUnitsForChapter(chUnits);
    for (const u of sorted) {
      const meta = (u.technicalMetadataJson || {}) as Record<string, unknown>;
      if (!Array.isArray(meta.crossReferences) || meta.crossReferences.length === 0) continue;

      const rewritten = rewriteCrossReferencesToCanonical(
        meta.crossReferences as Array<{
          targetVolumeId: string;
          targetChapterId?: string;
          targetDomain?: string;
          targetTitleFa?: string;
          [key: string]: unknown;
        }>,
        chId
      ).filter((r) => {
        if (!r.targetChapterId) {
          return Boolean(CANONICAL_VOLUMES_MAP[r.targetVolumeId]);
        }
        return chapterMap.has(r.targetChapterId);
      });

      const enriched = rewritten.map((r) => {
        if (r.targetChapterId && chapterMap.has(r.targetChapterId)) {
          const tCh = chapterMap.get(r.targetChapterId)!;
          const tVol = CANONICAL_VOLUMES_MAP[tCh.volumeId];
          return {
            ...r,
            targetVolumeId: tCh.volumeId,
            targetDomain: tVol?.automotiveDomain || r.targetDomain || 'remap_tuning',
            targetTitleFa: r.targetTitleFa || tCh.title,
          };
        }
        return r;
      });

      const beforeJson = JSON.stringify(meta.crossReferences);
      const afterJson = JSON.stringify(enriched);
      if (beforeJson !== afterJson) {
        await updateMasterKnowledgeUnit(u.id, {
          technicalMetadataJson: {
            ...meta,
            crossReferences: enriched,
          },
        });
        crossRefsNormalized += 1;
      }

      for (const r of enriched) {
        if (!r.targetChapterId || r.targetChapterId === chId) continue;
        const inner = directedEdges.get(chId) || new Map<string, Record<string, unknown>>();
        if (!inner.has(r.targetChapterId)) {
          inner.set(r.targetChapterId, r as Record<string, unknown>);
        }
        directedEdges.set(chId, inner);
      }
    }
  }

  // Enforce A ⇄ B symmetry: for every A -> B where B exists, ensure B -> A is on B's primary unit
  for (const [aId, targetsMap] of directedEdges.entries()) {
    const chA = chapterMap.get(aId);
    if (!chA) continue;
    const volA = CANONICAL_VOLUMES_MAP[chA.volumeId];

    for (const [bId, origEdge] of targetsMap.entries()) {
      if (!chapterMap.has(bId)) continue;
      const reverseMap = directedEdges.get(bId);
      if (reverseMap && reverseMap.has(aId)) continue;

      const bUnits = sortUnitsForChapter(freshUnitsByChapter.get(bId) || []);
      if (bUnits.length === 0) continue;
      const bPrimary = bUnits[0];
      const bMeta = (bPrimary.technicalMetadataJson || {}) as Record<string, unknown>;
      const existingRefs = Array.isArray(bMeta.crossReferences)
        ? ([...bMeta.crossReferences] as Array<Record<string, unknown>>)
        : [];

      if (existingRefs.some((r) => r.targetChapterId === aId)) continue;

      const relText =
        (typeof origEdge.relationFa === 'string' && origEdge.relationFa) ||
        (typeof origEdge.descriptionFa === 'string' && origEdge.descriptionFa) ||
        `ارجاع متقابل مهندسی به ${chA.title}`;

      const candidateRef: Record<string, unknown> = {
        targetVolumeId: chA.volumeId,
        targetChapterId: chA.id,
        targetDomain: volA?.automotiveDomain || 'remap_tuning',
        targetTitleFa: chA.title,
        labelFa: `جلد ${volA?.volumeNumber ?? ''} · ${chA.title}`,
        relationFa: relText,
        descriptionFa: relText,
      };

      const nextRefs = rewriteCrossReferencesToCanonical(
        [...existingRefs, candidateRef] as Array<{
          targetVolumeId: string;
          targetChapterId?: string;
          targetDomain?: string;
          targetTitleFa?: string;
          [key: string]: unknown;
        }>,
        bId
      ).map((r) => {
        if (r.targetChapterId && chapterMap.has(r.targetChapterId)) {
          const tCh = chapterMap.get(r.targetChapterId)!;
          const tVol = CANONICAL_VOLUMES_MAP[tCh.volumeId];
          return {
            ...r,
            targetVolumeId: tCh.volumeId,
            targetDomain: tVol?.automotiveDomain || r.targetDomain || 'remap_tuning',
            targetTitleFa: r.targetTitleFa || tCh.title,
          };
        }
        return r;
      });

      const nextMeta = {
        ...bMeta,
        crossReferences: nextRefs,
      };

      await updateMasterKnowledgeUnit(bPrimary.id, {
        technicalMetadataJson: nextMeta,
      });
      bPrimary.technicalMetadataJson = nextMeta;

      const addedEdge =
        (nextRefs.find((r) => r.targetChapterId === aId) as Record<string, unknown> | undefined) ||
        candidateRef;
      if (!reverseMap) {
        directedEdges.set(bId, new Map([[aId, addedEdge]]));
      } else {
        reverseMap.set(aId, addedEdge);
      }
      symmetricBackRefsAdded += 1;
    }
  }

  // --------------------------------------------------------------------------
  // 8b. Global 10-Volume Lossless Lazy-Elision & Chatty-Remnant Hygiene Pass
  //     + Seamless Contiguous 1..20 Chapter Sequence for Volume 5
  //     + Vol 9 Practical Dyno Chapter Plain-Language Top Box
  // --------------------------------------------------------------------------
  const vol5UnifiedSequence: string[] = [
    'ch-s5a-remap-philosophy-stages',
    'ch-s5a-static-checklist-mux-immo',
    'ch-s5a-ecu-binary-hex-endian',
    'ch-remap-04',
    'ch-remap-05',
    'ch-remap-06',
    'ch-remap-07',
    'ch-remap-08',
    'vol-ref-05-advanced-remap-winols-ch-1',
    'ch-s5b-winols-setup-chinese-bosch',
    'ch-s5b-manual-map-axis-factor',
    'ch-s5b-damos-a2l-lookalike-lock',
    'ch-bakhsh-00-roadmap-audit',
    'ch-bakhsh-l01',
    'ch-bakhsh-l02',
    'ch-s4-workshop-winols-10lessons',
    'vol-ref-05-advanced-remap-winols-ch-2',
    'ch-nb5-winols-8zones-torque',
    'ch-adv-03-knock-lspi-draper',
    'ch-adv-04-egt-bts-heatsoak',
  ];
  chapters = await listMasterChapters();
  chapterMap = new Map(chapters.map((c) => [c.id, c]));
  allUnits = await listMasterKnowledgeUnits();

  const latestChaptersForOrder = chapters;
  for (let idx = 0; idx < vol5UnifiedSequence.length; idx++) {
    const cid = vol5UnifiedSequence[idx];
    const ch = latestChaptersForOrder.find((c) => c.id === cid && c.volumeId === VOL_05);
    const targetOrder = idx + 1;
    if (ch && ch.orderIndex !== targetOrder) {
      await updateMasterChapter(ch.id, { orderIndex: targetOrder });
    }

    if (ch) {
      const chUnits = sortUnitsForChapter(getUnitsForChapter(cid));
      const isEnriched = chUnits.some(
        (u) =>
          u.cleanText.includes('hossein.roosta.90@gmail.com') &&
          u.cleanText.includes(`vol5-${cid}-enriched`)
      );

      if (!isEnriched && chUnits.length > 0) {
        const leadInMd = getVol5LeadInMarkdown(cid);
        const capstoneMd = getVol5CapstoneMarkdown(cid);
        const extraFigures = getVol5Figures(cid);
        const extraAnchors = getVol5Anchors(cid);

        const fullExistingMarkdown = getChapterFullMarkdown(chUnits);
        const enrichedMarkdown = [
          leadInMd,
          fullExistingMarkdown,
          capstoneMd,
        ].filter(Boolean).join('\n\n');

        const meta = aggregateUnitMetadata(chUnits);
        meta.sourceOriginIds = Array.from(new Set([...meta.sourceOriginIds, cid]));
        meta.canonicalAnchors = Array.from(new Set([...meta.canonicalAnchors, ...extraAnchors]));
        if (extraFigures.length > 0) {
          meta.figureAssets = Array.from(new Set([...meta.figureAssets, ...extraFigures]));
        }

        await replaceChapterUnitsAtomically({
          chapterId: cid,
          volumeId: VOL_05,
          domainTag: 'remap_foundations',
          title: ch.title,
          shortSummary: ch.shortSummary || '',
          orderIndex: targetOrder,
          pedagogicalRank: ch.pedagogicalRank || 2,
          markdown: enrichedMarkdown,
          meta,
        });
      }
    }
  }

  // Refresh units after Volume 5 enrichment
  allUnits = await listMasterKnowledgeUnits();

  // --------------------------------------------------------------------------
  // 8c. Volume 6 Contiguous 1..5 Chapter Sequence & Zero-Loss TCU Bridges
  //     (Preserves 100% of ch-ecu14-l12 & ch-ecu14-l13 genealogy verbatim)
  // --------------------------------------------------------------------------
  const vol6UnifiedSequence: string[] = [
    'vol-ref-06-transmission-chassis-ev-ch-1',
    'vol-ref-06-transmission-chassis-ev-ch-troubleshoot',
    'vol-ref-06-transmission-chassis-ev-ch-chassis',
    'ch-ecu14-l12',
    'ch-ecu14-l13',
  ];
  chapters = await listMasterChapters();
  for (let idx = 0; idx < vol6UnifiedSequence.length; idx++) {
    const cid = vol6UnifiedSequence[idx];
    const ch = chapters.find((c) => c.id === cid && c.volumeId === VOL_06);
    const targetOrder = idx + 1;
    if (ch && ch.orderIndex !== targetOrder) {
      await updateMasterChapter(ch.id, { orderIndex: targetOrder });
    }

    if (ch && (cid === 'ch-ecu14-l12' || cid === 'ch-ecu14-l13')) {
      const chUnits = sortUnitsForChapter(
        allUnits.filter(
          (u) =>
            u.chapterId === cid &&
            u.lifecycleStatus === 'active' &&
            u.verificationStatus !== 'rejected'
        )
      );
      const marker = `vol6-${cid}-enriched`;
      const isEnriched = chUnits.some(
        (u) =>
          u.cleanText.includes('hossein.roosta.90@gmail.com') &&
          u.cleanText.includes(marker)
      );

      if (!isEnriched && chUnits.length > 0) {
        const primary = chUnits[0];
        const leadInMd = getVol6TcuLeadInMarkdown(cid);
        const capstoneMd = getVol6TcuCapstoneMarkdown(cid);
        const extraFigures = getVol6TcuFigures(cid);
        const extraAnchors = getVol6TcuAnchors(cid);

        const enrichedPrimaryText = [leadInMd, primary.cleanText.trim(), capstoneMd]
          .filter(Boolean)
          .join('\n\n');
        const nextHash = sha256Hex(enrichedPrimaryText);
        const prevMeta = (primary.technicalMetadataJson || {}) as Record<string, unknown>;
        const existingFigs = Array.isArray(prevMeta.figureAssets)
          ? (prevMeta.figureAssets as Array<Record<string, unknown>>)
          : [];
        const mergedFigs = uniqueByJson(
          [...existingFigs, ...extraFigures],
          (f) => String((f as Record<string, unknown>).src || JSON.stringify(f))
        );
        const existingAnchors = Array.isArray(prevMeta.canonicalAnchors)
          ? (prevMeta.canonicalAnchors.filter((x): x is string => typeof x === 'string') as string[])
          : [];
        const mergedAnchors = Array.from(new Set([...existingAnchors, ...extraAnchors]));

        await updateMasterKnowledgeUnit(primary.id, {
          cleanText: enrichedPrimaryText,
          normalizedHash: nextHash,
          wordCount: countMasterWords(enrichedPrimaryText),
          technicalMetadataJson: {
            ...prevMeta,
            contributorEmail: RECONCILER_OWNER_EMAIL,
            contributorDisplayName: RECONCILER_OWNER_NAME,
            submittedByRole: 'owner',
            sha256: nextHash,
            figureAssets: mergedFigs,
            canonicalAnchors: mergedAnchors,
            anchorIds: mergedAnchors,
          },
        });
        primary.cleanText = enrichedPrimaryText;
      }
    }
  }

  // --------------------------------------------------------------------------
  // 8d. Volume 8 Contiguous 1..5 Chapter Sequence & Zero-Loss Lesson 14 Bridges
  //     (Preserves 100% of ch-ecu14-l14 Hybrid/EV platform genealogy verbatim)
  // --------------------------------------------------------------------------
  const vol8UnifiedSequence: string[] = [
    'vol-ref-08-hybrid-ev-ch-1',
    'vol-ref-08-hybrid-ev-ch-2',
    'vol-ref-08-hybrid-ev-ch-3',
    'vol-ref-08-hybrid-ev-ch-4',
    'ch-ecu14-l14',
  ];
  chapters = await listMasterChapters();
  for (let idx = 0; idx < vol8UnifiedSequence.length; idx++) {
    const cid = vol8UnifiedSequence[idx];
    const ch = chapters.find((c) => c.id === cid && c.volumeId === VOL_08);
    const targetOrder = idx + 1;
    if (ch && ch.orderIndex !== targetOrder) {
      await updateMasterChapter(ch.id, { orderIndex: targetOrder });
    }

    if (ch && cid === 'ch-ecu14-l14') {
      const chUnits = sortUnitsForChapter(
        allUnits.filter(
          (u) =>
            u.chapterId === cid &&
            u.lifecycleStatus === 'active' &&
            u.verificationStatus !== 'rejected'
        )
      );
      const marker = 'vol8-ch-ecu14-l14-enriched';
      const isEnriched = chUnits.some(
        (u) =>
          u.cleanText.includes('hossein.roosta.90@gmail.com') &&
          u.cleanText.includes(marker)
      );

      if (!isEnriched && chUnits.length > 0) {
        const primary = chUnits[0];
        const leadInMd = getVol8Ecu14LeadInMarkdown(cid);
        const capstoneMd = getVol8Ecu14CapstoneMarkdown(cid);
        const extraFigures = getVol8Ecu14Figures(cid);
        const extraAnchors = getVol8Ecu14Anchors(cid);

        const enrichedPrimaryText = [leadInMd, primary.cleanText.trim(), capstoneMd]
          .filter(Boolean)
          .join('\n\n');
        const nextHash = sha256Hex(enrichedPrimaryText);
        const prevMeta = (primary.technicalMetadataJson || {}) as Record<string, unknown>;
        const existingFigs = Array.isArray(prevMeta.figureAssets)
          ? (prevMeta.figureAssets as Array<Record<string, unknown>>)
          : [];
        const mergedFigs = uniqueByJson(
          [...existingFigs, ...extraFigures],
          (f) => String((f as Record<string, unknown>).src || JSON.stringify(f))
        );
        const existingAnchors = Array.isArray(prevMeta.canonicalAnchors)
          ? (prevMeta.canonicalAnchors.filter((x): x is string => typeof x === 'string') as string[])
          : [];
        const mergedAnchors = Array.from(new Set([...existingAnchors, ...extraAnchors]));

        await updateMasterKnowledgeUnit(primary.id, {
          cleanText: enrichedPrimaryText,
          normalizedHash: nextHash,
          wordCount: countMasterWords(enrichedPrimaryText),
          technicalMetadataJson: {
            ...prevMeta,
            contributorEmail: RECONCILER_OWNER_EMAIL,
            contributorDisplayName: RECONCILER_OWNER_NAME,
            submittedByRole: 'owner',
            sha256: nextHash,
            figureAssets: mergedFigs,
            canonicalAnchors: mergedAnchors,
            anchorIds: mergedAnchors,
          },
        });
        primary.cleanText = enrichedPrimaryText;
      }
    }
  }

  const latestUnitsForHygiene = await listMasterKnowledgeUnits();
  // Ensure ch-s5b-dyno-wideband-dragy-7runs in Vol 9 has full 60-sec lead-in, safety box,
  // Standardized 7-Run Validation Report (Run 1–7), 4 visual figures, Ch21 quiz & owner attribution
  const s5bDynoUnits = sortUnitsForChapter(
    latestUnitsForHygiene.filter(
      (u) =>
        u.chapterId === 'ch-s5b-dyno-wideband-dragy-7runs' &&
        u.lifecycleStatus === 'active' &&
        u.verificationStatus !== 'rejected'
    )
  );
  if (s5bDynoUnits.length > 0) {
    const primaryS5b = s5bDynoUnits[0];
    const lastS5b = s5bDynoUnits[s5bDynoUnits.length - 1];
    const pedS5b = applyVol9PedagogyToUnitTexts({
      chapterId: 'ch-s5b-dyno-wideband-dragy-7runs',
      firstUnitText: primaryS5b.cleanText,
      lastUnitText: lastS5b.cleanText,
      isSingleUnit: s5bDynoUnits.length === 1,
    });
    const extraS5bFigs = getVol9ChapterFigureAssets('ch-s5b-dyno-wideband-dragy-7runs');
    const prevPrimaryMeta = (primaryS5b.technicalMetadataJson || {}) as Record<string, unknown>;
    const existingS5bFigs = Array.isArray(prevPrimaryMeta.figureAssets)
      ? (prevPrimaryMeta.figureAssets as Array<Record<string, unknown>>)
      : [];
    const seenS5bSrc = new Set(existingS5bFigs.map((f) => String(f.src || '')));
    const missingS5bFigs = extraS5bFigs.filter((f) => !seenS5bSrc.has(f.src));

    if (pedS5b.changed || missingS5bFigs.length > 0) {
      const nextPrimaryText = pedS5b.firstUnitText;
      const nextPrimaryHash = sha256Hex(nextPrimaryText);
      const mergedS5bFigs = [...existingS5bFigs, ...missingS5bFigs];
      const nextPrimaryMeta: Record<string, unknown> = {
        ...prevPrimaryMeta,
        contributorEmail: RECONCILER_OWNER_EMAIL,
        contributorDisplayName: RECONCILER_OWNER_NAME,
        submittedByRole: 'owner',
        figureAssets: mergedS5bFigs,
        sha256: nextPrimaryHash,
      };
      await updateMasterKnowledgeUnit(primaryS5b.id, {
        cleanText: nextPrimaryText,
        normalizedHash: nextPrimaryHash,
        wordCount: countMasterWords(nextPrimaryText),
        technicalMetadataJson: nextPrimaryMeta,
      });
      primaryS5b.cleanText = nextPrimaryText;
      primaryS5b.technicalMetadataJson = nextPrimaryMeta;

      if (s5bDynoUnits.length > 1 && lastS5b.cleanText !== pedS5b.lastUnitText) {
        const nextLastText = pedS5b.lastUnitText;
        const nextLastHash = sha256Hex(nextLastText);
        const prevLastMeta = (lastS5b.technicalMetadataJson || {}) as Record<string, unknown>;
        const nextLastMeta: Record<string, unknown> = {
          ...prevLastMeta,
          contributorEmail: RECONCILER_OWNER_EMAIL,
          contributorDisplayName: RECONCILER_OWNER_NAME,
          submittedByRole: 'owner',
          sha256: nextLastHash,
        };
        await updateMasterKnowledgeUnit(lastS5b.id, {
          cleanText: nextLastText,
          normalizedHash: nextLastHash,
          wordCount: countMasterWords(nextLastText),
          technicalMetadataJson: nextLastMeta,
        });
        lastS5b.cleanText = nextLastText;
        lastS5b.technicalMetadataJson = nextLastMeta;
      }
    }
  }

  for (const u of latestUnitsForHygiene) {
    if (u.lifecycleStatus !== 'active' || u.verificationStatus === 'rejected') continue;
    const { cleaned, changesCount } = scrubRemainingLazyAndChattyLosslessly(u.cleanText);
    if (changesCount > 0 && cleaned !== u.cleanText) {
      const nextHash = sha256Hex(cleaned);
      const prevMeta = (u.technicalMetadataJson || {}) as Record<string, unknown>;
      await updateMasterKnowledgeUnit(u.id, {
        cleanText: cleaned,
        normalizedHash: nextHash,
        wordCount: countMasterWords(cleaned),
        technicalMetadataJson: {
          ...prevMeta,
          sha256: nextHash,
        },
      });
    }
  }

  await recalculateVolumeAndChapterStats();

  return {
    volumesSynced,
    unifiedVol4ChaptersBuilt,
    mergedLegacyChaptersRemoved,
    splitsExecuted,
    crossRefsNormalized,
    symmetricBackRefsAdded,
  };
}
