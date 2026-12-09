import type {
  ChapterNode,
  ContentBlock,
  ContentUnitDto,
  GlossaryEntry,
  OutlineNodeDto,
  ParsedBook,
  SectionNode,
  SourceFileDto,
  TableIndexEntry,
  ValidationDomain,
} from '../bookTypes.ts';
import { extractEcuPlatforms, extractTechnicalEntities } from '../ecuTechnicalIntegrity.ts';
import { toPersianDigits } from '../formatParsers.ts';
import { estimateTokens } from '../tokenOptimizer.ts';
import { deterministicHash } from '../zeroLossPipeline.ts';
import {
  auditMasterBlueprint,
  autoSplitOversizedBlueprintSections,
  chunkSourceTextStructureAware,
  computeSourceCorpusFingerprint,
  DEFAULT_MAX_SECTION_INPUT_TOKENS,
} from './chunkingAndBlueprint.ts';
import { estimateHarnessRunCost } from './patchAndBudget.ts';
import { buildImmutableCachedPrefix } from './promptBuilder.ts';
import { buildCoreCombustionGlossaryHarnessEntries } from '../masterEncyclopedia/coreCombustionGlossary.ts';
import type {
  BlueprintSection,
  CoverageLedger,
  GlossaryTermEntry,
  HarnessSourceChunk,
  HarnessState,
  LivingGlossary,
  LockedFigureAsset,
  LockedTableAsset,
  MasterBlueprint,
  SemanticBlock,
  SemanticSectionIR,
} from './types.ts';

function countWords(text: string): number {
  const cleaned = (text || '').trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

const SINGLE_UNIT_SPLIT_THRESHOLD_TOKENS = 2200;

export function resolveChunkIdsForUnit(
  unitId: string,
  chunksMap: Map<string, HarnessSourceChunk>
): string[] {
  if (chunksMap.has(unitId)) return [unitId];
  const ids: string[] = [];
  for (let p = 1; ; p++) {
    const pid = `${unitId}_p${p}`;
    if (!chunksMap.has(pid)) break;
    ids.push(pid);
  }
  return ids;
}

export function buildSourceChunksMap(
  contentUnits: ContentUnitDto[],
  sourceFiles: SourceFileDto[]
): Map<string, HarnessSourceChunk> {
  const fileNameById = new Map(sourceFiles.map((f) => [f.id, f.fileName]));
  const map = new Map<string, HarnessSourceChunk>();
  for (const u of contentUnits) {
    const fileName = fileNameById.get(u.sourceFileId) || 'منبع ورودی';
    const meta = (u.metadataJson || {}) as Record<string, unknown>;
    if (estimateTokens(u.rawText) > SINGLE_UNIT_SPLIT_THRESHOLD_TOKENS) {
      const split = chunkSourceTextStructureAware({
        text: u.rawText,
        baseId: u.id,
        fileName,
        headingPath: u.headingPath,
        maxTokensPerChunk: 1800,
      });
      if (split.length > 1) {
        for (const sc of split) {
          map.set(sc.id, sc);
        }
        continue;
      }
    }
    map.set(u.id, {
      id: u.id,
      fileName,
      headingPath: u.headingPath,
      unitType: u.unitType,
      text: u.rawText,
      wordCount: countWords(u.rawText),
      continuedFromChunkId:
        typeof meta.continuedFromChunkId === 'string' ? meta.continuedFromChunkId : null,
      continuesToChunkId:
        typeof meta.continuesToChunkId === 'string' ? meta.continuesToChunkId : null,
      ecuPlatformTags: Array.from(extractEcuPlatforms(u.rawText)).sort(),
      contentHash: u.normalizedHash || deterministicHash((u.rawText || '').trim()),
    });
  }
  return map;
}

/**
 * Deterministically builds initial MasterBlueprint (with Blueprint Integrity Audit,
 * auto-splitting of sections exceeding maxSectionInputTokens, ECU platform tagging,
 * and Source Mutation Drift hashes), ECU/WinOLS LivingGlossary, RollingSummary,
 * and CoverageLedger directly from Stage 3 outline & contentUnits (0 tokens).
 */
export function buildInitialHarnessState(params: {
  projectId: string;
  outlineNodes: OutlineNodeDto[];
  contentUnits: ContentUnitDto[];
  sourceFiles: SourceFileDto[];
  budgetCapUsd?: number;
  authorModelId?: string;
  utilityModelId?: string;
  enablePromptCaching?: boolean;
  existingVersion?: number;
  maxSectionInputTokens?: number;
  validationDomain?: ValidationDomain;
}): HarnessState {
  const now = new Date().toISOString();
  const validationDomain: ValidationDomain = params.validationDomain || 'ecu_winols';
  const budgetCapUsd =
    typeof params.budgetCapUsd === 'number' && params.budgetCapUsd > 0
      ? params.budgetCapUsd
      : 2.0;
  const maxSectionInputTokens =
    params.maxSectionInputTokens ?? DEFAULT_MAX_SECTION_INPUT_TOKENS;

  const activeUnits = params.contentUnits
    .filter(
      (u) =>
        u.status !== 'merged' &&
        u.status !== 'merged_duplicate' &&
        u.rawText.trim().length > 0
    )
    .sort((a, b) => a.unitOrder - b.unitOrder);

  const chunksMap = buildSourceChunksMap(activeUnits, params.sourceFiles);
  const expandUnitChunkIds = (units: ContentUnitDto[]): string[] =>
    units.flatMap((u) => resolveChunkIdsForUnit(u.id, chunksMap));
  const allActiveChunks = Array.from(chunksMap.values());

  const sortedNodes = [...params.outlineNodes].sort((a, b) => a.nodeOrder - b.nodeOrder);
  const topChapters = sortedNodes.filter((n) => n.level <= 1 || !n.parentId);
  const childSectionsByParent = new Map<string, OutlineNodeDto[]>();
  for (const node of sortedNodes) {
    if (node.parentId) {
      const list = childSectionsByParent.get(node.parentId) || [];
      list.push(node);
      childSectionsByParent.set(node.parentId, list);
    }
  }

  const unitsByNodeId = new Map<string, ContentUnitDto[]>();
  const unassignedUnits: ContentUnitDto[] = [];
  for (const unit of activeUnits) {
    if (unit.outlineNodeId) {
      const arr = unitsByNodeId.get(unit.outlineNodeId) || [];
      arr.push(unit);
      unitsByNodeId.set(unit.outlineNodeId, arr);
    } else {
      unassignedUnits.push(unit);
    }
  }

  let rawBlueprintSections: BlueprintSection[] = [];
  let chapterIdx = 0;

  if (topChapters.length === 0) {
    const chunkSize = 8;
    const fallbackChapterId = 'ch-default-1';
    for (let i = 0; i < Math.max(1, activeUnits.length); i += chunkSize) {
      const slice = activeUnits.slice(i, i + chunkSize);
      if (slice.length === 0) break;
      const secOrder = Math.floor(i / chunkSize) + 1;
      const sourceWordCount = slice.reduce((acc, u) => acc + countWords(u.rawText), 0);
      rawBlueprintSections.push({
        sectionId: `sec-auto-${secOrder}`,
        chapterId: fallbackChapterId,
        chapterOrder: 1,
        chapterTitle: 'فصل ۱: محتوای یکپارچه سند',
        sectionOrder: secOrder,
        title: `بخش ${toPersianDigits(secOrder)}`,
        sourceChunkIds: expandUnitChunkIds(slice),
        sourceWordCount,
        estimatedInputTokens: 0,
        estimatedOutputTokens: 0,
        estimatedCostUsd: 0,
      });
    }
  } else {
    for (const ch of topChapters) {
      chapterIdx += 1;
      const children = (childSectionsByParent.get(ch.id) || []).sort(
        (a, b) => a.nodeOrder - b.nodeOrder
      );
      const chDirectUnits = unitsByNodeId.get(ch.id) || [];

      if (children.length > 0) {
        let secOrder = 0;
        if (chDirectUnits.length > 0) {
          secOrder += 1;
          rawBlueprintSections.push({
            sectionId: `${ch.id}__intro`,
            chapterId: ch.id,
            chapterOrder: chapterIdx,
            chapterTitle: ch.title,
            sectionOrder: secOrder,
            title: `مقدمه و کلیات ${ch.title}`,
            sourceChunkIds: expandUnitChunkIds(chDirectUnits),
            sourceWordCount: chDirectUnits.reduce((acc, u) => acc + countWords(u.rawText), 0),
            estimatedInputTokens: 0,
            estimatedOutputTokens: 0,
            estimatedCostUsd: 0,
          });
        }
        for (const child of children) {
          const childUnits = unitsByNodeId.get(child.id) || [];
          secOrder += 1;
          rawBlueprintSections.push({
            sectionId: child.id,
            chapterId: ch.id,
            chapterOrder: chapterIdx,
            chapterTitle: ch.title,
            sectionOrder: secOrder,
            title: child.title,
            sourceChunkIds: expandUnitChunkIds(childUnits),
            sourceWordCount: childUnits.reduce((acc, u) => acc + countWords(u.rawText), 0),
            estimatedInputTokens: 0,
            estimatedOutputTokens: 0,
            estimatedCostUsd: 0,
          });
        }
      } else {
        const maxChunksPerSub = 10;
        if (chDirectUnits.length <= maxChunksPerSub) {
          rawBlueprintSections.push({
            sectionId: ch.id,
            chapterId: ch.id,
            chapterOrder: chapterIdx,
            chapterTitle: ch.title,
            sectionOrder: 1,
            title: ch.title,
            sourceChunkIds: expandUnitChunkIds(chDirectUnits),
            sourceWordCount: chDirectUnits.reduce((acc, u) => acc + countWords(u.rawText), 0),
            estimatedInputTokens: 0,
            estimatedOutputTokens: 0,
            estimatedCostUsd: 0,
          });
        } else {
          for (let offset = 0; offset < chDirectUnits.length; offset += maxChunksPerSub) {
            const subUnits = chDirectUnits.slice(offset, offset + maxChunksPerSub);
            const subIdx = Math.floor(offset / maxChunksPerSub) + 1;
            rawBlueprintSections.push({
              sectionId: `${ch.id}__part_${subIdx}`,
              chapterId: ch.id,
              chapterOrder: chapterIdx,
              chapterTitle: ch.title,
              sectionOrder: subIdx,
              title: `${ch.title} (بخش ${toPersianDigits(subIdx)})`,
              sourceChunkIds: expandUnitChunkIds(subUnits),
              sourceWordCount: subUnits.reduce((acc, u) => acc + countWords(u.rawText), 0),
              estimatedInputTokens: 0,
              estimatedOutputTokens: 0,
              estimatedCostUsd: 0,
            });
          }
        }
      }
    }

    if (unassignedUnits.length > 0) {
      chapterIdx += 1;
      const unId = 'ch-unassigned-tail';
      rawBlueprintSections.push({
        sectionId: 'sec-unassigned-1',
        chapterId: unId,
        chapterOrder: chapterIdx,
        chapterTitle: 'ضمیمه: مطالب تکمیلی و تفکیک‌نشده',
        sectionOrder: 1,
        title: 'نکات تکمیلی استخراج‌شده از منابع',
        sourceChunkIds: expandUnitChunkIds(unassignedUnits),
        sourceWordCount: unassignedUnits.reduce((acc, u) => acc + countWords(u.rawText), 0),
        estimatedInputTokens: 0,
        estimatedOutputTokens: 0,
        estimatedCostUsd: 0,
      });
    }
  }

  // Enforce hard maxSectionInputTokens (6k–8k) with continuity-aware auto-splitting & ECU platform tagging
  const blueprintSections = autoSplitOversizedBlueprintSections({
    sections: rawBlueprintSections,
    chunkById: chunksMap,
    maxSectionInputTokens,
  });

  // Pre-HITL Blueprint Integrity Audit & Source Mutation Drift fingerprint
  const blueprintAudit = auditMasterBlueprint({
    sections: blueprintSections,
    allChunks: allActiveChunks,
    maxSectionInputTokens,
  });
  const corpusFingerprint = computeSourceCorpusFingerprint(allActiveChunks);

  // Build initial Automotive/ECU/WinOLS LivingGlossary deterministically from source units
  const fullText = activeUnits.map((u) => u.rawText).join('\n');
  const entities = extractTechnicalEntities(fullText);
  const glossaryEntries: GlossaryTermEntry[] = [];

  for (const ecu of entities.ecuModels.slice(0, 20)) {
    glossaryEntries.push({
      id: `gl-ecu-${ecu.toLowerCase()}`,
      canonicalTerm: ecu,
      enEquivalents: [ecu],
      faEquivalents: [`ایسیو ${ecu}`],
      forbiddenVariants: [],
      category: 'ecu',
      definitionFa: `پلتفرم سخت‌افزاری/نرم‌افزاری کنترلر موتور ${ecu}`,
      sourceChunkIds: activeUnits
        .filter((u) => u.rawText.toUpperCase().includes(ecu))
        .slice(0, 5)
        .map((u) => u.id),
    });
  }

  for (const mapCode of entities.mapIdentifiers.slice(0, 30)) {
    glossaryEntries.push({
      id: `gl-map-${mapCode.toLowerCase()}`,
      canonicalTerm: mapCode,
      enEquivalents: [mapCode],
      faEquivalents: [`نقشه ${mapCode}`],
      forbiddenVariants: [],
      category: 'winols_map',
      definitionFa: `شناسه جدول/نقشه کالیبراسیون WinOLS (${mapCode})`,
      sourceChunkIds: activeUnits
        .filter((u) => u.rawText.toUpperCase().includes(mapCode))
        .slice(0, 5)
        .map((u) => u.id),
    });
  }

  for (const dtc of entities.dtcCodes.slice(0, 25)) {
    glossaryEntries.push({
      id: `gl-dtc-${dtc.toLowerCase()}`,
      canonicalTerm: dtc,
      enEquivalents: [dtc],
      faEquivalents: [`کد خطای ${dtc}`],
      forbiddenVariants: [],
      category: 'dtc',
      definitionFa: `کد عیب استاندارد OBD-II (${dtc})`,
      sourceChunkIds: activeUnits
        .filter((u) => u.rawText.toUpperCase().includes(dtc))
        .slice(0, 5)
        .map((u) => u.id),
    });
  }

  // Merge canonical combustion/knock/EGT/network seed terms deterministically for ecu_winols domain
  // Deduplicate by canonicalTerm (case-insensitive) and sort deterministically by id so prefixHash stays byte-stable.
  const seenCanonicalKeys = new Set<string>(
    glossaryEntries.map((g) => g.canonicalTerm.trim().toLowerCase())
  );
  if (validationDomain === 'ecu_winols') {
    for (const seedEntry of buildCoreCombustionGlossaryHarnessEntries()) {
      const key = seedEntry.canonicalTerm.trim().toLowerCase();
      if (!seenCanonicalKeys.has(key)) {
        seenCanonicalKeys.add(key);
        glossaryEntries.push(seedEntry);
      }
    }
  }
  glossaryEntries.sort((a, b) => a.id.localeCompare(b.id));

  const glossary: LivingGlossary = {
    version: (params.existingVersion || 0) + 1,
    frozen: false,
    entries: glossaryEntries,
    updatedAt: now,
  };

  // Estimate cost using actual 3-tier pricing & Prompt Caching
  const prefixText = buildImmutableCachedPrefix(glossary, { validationDomain });
  const costEstimate = estimateHarnessRunCost({
    blueprint: { sections: blueprintSections },
    authorModelId: params.authorModelId || 'gemini-4-hydrogen',
    utilityModelId: params.utilityModelId || 'gemini-3.8-flash',
    immutablePrefixText: prefixText,
    enablePromptCaching: params.enablePromptCaching ?? true,
  });

  const estBySection = new Map(costEstimate.perSectionEstimates.map((e) => [e.sectionId, e]));
  for (const sec of blueprintSections) {
    const est = estBySection.get(sec.sectionId);
    if (est) {
      sec.estimatedInputTokens = est.estimatedInputTokens;
      sec.estimatedOutputTokens = est.estimatedOutputTokens;
      sec.estimatedCostUsd = est.estimatedCostUsd;
    }
  }

  // Initialize CoverageLedger
  const chunkWordMap = new Map(
    allActiveChunks.map((c) => [c.id, c.wordCount || countWords(c.text)])
  );
  const coverageLedger: CoverageLedger = {
    byChunkId: {},
    bySectionId: {},
  };

  for (const sec of blueprintSections) {
    coverageLedger.bySectionId[sec.sectionId] = {
      sectionId: sec.sectionId,
      chapterId: sec.chapterId,
      status: 'pending',
      attempts: 0,
      layer1Passed: false,
      layer2Passed: false,
      lastError: null,
      lastUpdatedAt: now,
    };
    for (const chunkId of sec.sourceChunkIds) {
      coverageLedger.byChunkId[chunkId] = {
        chunkId,
        sectionId: sec.sectionId,
        chapterId: sec.chapterId,
        status: 'pending',
        wordCount: chunkWordMap.get(chunkId) || 0,
        updatedAt: now,
      };
    }
  }

  const totalSourceWords = blueprintSections.reduce((acc, s) => acc + s.sourceWordCount, 0);
  const totalChunks = Object.keys(coverageLedger.byChunkId).length;

  const blueprint: MasterBlueprint = {
    version: (params.existingVersion || 0) + 1,
    approved: false,
    approvedAt: null,
    frozenGlossaryVersion: glossary.version,
    budgetCapUsd,
    totalSections: blueprintSections.length,
    totalChunks,
    totalSourceWords,
    estimatedTotalCostUsd: costEstimate.estimatedCostWithCacheUsd,
    estimatedSavingsPercent: costEstimate.savingsPercent,
    sections: blueprintSections,
    validationDomain,
    sourceCorpusHash: corpusFingerprint.sourceCorpusHash,
    chunkContentHashes: corpusFingerprint.chunkContentHashes,
    blueprintAudit,
  };

  return {
    schemaVersion: 1,
    projectId: params.projectId,
    status: 'blueprint_ready',
    blueprint,
    glossary,
    rollingSummary: {
      maxTokensBudget: 600,
      entries: [],
      compiledText: '',
    },
    coverageLedger,
    sectionsIR: {},
    quarantineQueue: [],
    telemetry: {
      totalPromptTokens: 0,
      cachedInputTokens: 0,
      totalOutputTokens: 0,
      cacheHits: 0,
      totalCalls: 0,
      estimatedCostUsd: 0,
      completedSections: 0,
      quarantinedSections: 0,
      pausedByBudgetCap: false,
      budgetCapMessage: null,
      lastModelUsed: null,
      lastUpdatedAt: now,
    },
    updatedAt: now,
  };
}

export interface LockedAssetResolutionMaps {
  lockedFiguresByToken?: Map<string, LockedFigureAsset>;
  lockedTablesByToken?: Map<string, LockedTableAsset>;
}

function buildFigureContentBlockFromLocked(
  id: string,
  fig: LockedFigureAsset,
  provenance: { sourceUnitIds?: string[]; sourceFileNames?: string[] },
  extraDescription?: string
): ContentBlock {
  const vfParts: string[] = [];
  if (fig.visualFacts?.summaryFa) vfParts.push(fig.visualFacts.summaryFa);
  if (fig.visualFacts?.axes?.length) vfParts.push(`محورها: ${fig.visualFacts.axes.join('، ')}`);
  if (fig.visualFacts?.units?.length) vfParts.push(`واحدها: ${fig.visualFacts.units.join('، ')}`);
  if (fig.visualFacts?.labels?.length) vfParts.push(`برچسب‌ها: ${fig.visualFacts.labels.join('، ')}`);
  if (fig.visualFacts?.pinouts?.length) vfParts.push(`پین‌اوت/اتصالات: ${fig.visualFacts.pinouts.join('، ')}`);
  if (fig.visualFacts?.keyValues?.length) vfParts.push(`مقادیر کلیدی: ${fig.visualFacts.keyValues.join('، ')}`);

  const dataUrl =
    fig.imageBase64 && fig.mimeType
      ? `data:${fig.mimeType};base64,${fig.imageBase64}`
      : undefined;

  return {
    type: 'figure',
    id,
    caption: fig.caption || `تصویر مرجع (${fig.assetId})`,
    description:
      vfParts.join(' | ') ||
      extraDescription ||
      `تصویر قفل‌شده ${fig.token} از ${fig.fileName}${fig.pageNumber ? ` (صفحه ${toPersianDigits(fig.pageNumber)})` : ''}`,
    imageUrl: dataUrl,
    mimeType: fig.mimeType,
    anchorId: fig.assetId,
    imageStrategy: dataUrl ? 'LOCAL_ASSET' : 'AI_PLACEHOLDER',
    resolutionStatus: dataUrl ? 'resolved_web' : 'ai_placeholder',
    ...provenance,
  };
}

function buildTableContentBlockFromLocked(
  id: string,
  tbl: LockedTableAsset,
  provenance: { sourceUnitIds?: string[]; sourceFileNames?: string[] }
): ContentBlock {
  return {
    type: 'table',
    id,
    caption: tbl.caption || `جدول مرجع (${tbl.assetId})`,
    headers: tbl.headers,
    rows: tbl.rows,
    generatedBy: 'local',
    ...provenance,
  };
}

/**
 * Deterministic 100%-code converter from a single SemanticBlock into a ParsedBook ContentBlock
 * compatible with BookPreview, PrintPreviewModal (A4 RTL Vazir Medium), and docxGenerator (.docx).
 */
export function semanticBlockToContentBlock(
  block: SemanticBlock,
  chunkToFileName: Map<string, string>,
  assetMaps?: LockedAssetResolutionMaps
): ContentBlock {
  const sourceFileNames = Array.from(
    new Set(
      (block.sourceChunkIds || [])
        .map((cid) => chunkToFileName.get(cid))
        .filter((name): name is string => Boolean(name))
    )
  );
  const provenance = {
    sourceUnitIds: [...(block.sourceChunkIds || [])],
    sourceFileNames: sourceFileNames.length > 0 ? sourceFileNames : undefined,
  };

  // Resolve explicit locked tokens attached to figure_ref or table blocks
  const candidateToken =
    block.lockedToken ||
    (block.assetId ? `[[${block.assetId.replace(/[\[\]]/g, '')}]]` : undefined);
  if (candidateToken && assetMaps?.lockedFiguresByToken?.has(candidateToken)) {
    const fig = assetMaps.lockedFiguresByToken.get(candidateToken)!;
    return buildFigureContentBlockFromLocked(block.id, fig, provenance, block.text);
  }
  if (candidateToken && assetMaps?.lockedTablesByToken?.has(candidateToken)) {
    const tbl = assetMaps.lockedTablesByToken.get(candidateToken)!;
    return buildTableContentBlockFromLocked(block.id, tbl, provenance);
  }

  switch (block.kind) {
    case 'heading':
      return {
        type: 'subheading',
        id: block.id,
        level: 3,
        text: (block.text || block.title || '').trim(),
        ...provenance,
      };
    case 'callout_scaffolding': {
      const rawTitle = (block.title || '').trim();
      const title = rawTitle.includes('پیش‌نیاز')
        ? rawTitle
        : `[پیش‌نیاز و زبان ساده] ${rawTitle || 'توضیح شهودی و مبانی بدون پیش‌نیاز'}`.trim();
      const paragraphs = [
        ...(block.text ? [block.text.trim()] : []),
        ...(Array.isArray(block.items) ? block.items.map((x) => `• ${x.trim()}`) : []),
      ].filter(Boolean);
      return {
        type: 'callout',
        id: block.id,
        variant: 'concept',
        title,
        paragraphs,
        ...provenance,
      };
    }
    case 'callout_warning':
      return {
        type: 'callout',
        id: block.id,
        variant: 'warning',
        title: (block.title || 'هشدار فنی و ایمنی کالیبراسیون').trim(),
        paragraphs: [(block.text || '').trim()].filter(Boolean),
        ...provenance,
      };
    case 'callout_tip':
      return {
        type: 'callout',
        id: block.id,
        variant: 'engineering',
        title: (block.title || 'نکته مهندسی و کارگاهی').trim(),
        paragraphs: [(block.text || '').trim()].filter(Boolean),
        ...provenance,
      };
    case 'table':
      return {
        type: 'table',
        id: block.id,
        caption: (block.title || 'جدول فنی').trim(),
        headers: Array.isArray(block.headers) ? block.headers : [],
        rows: Array.isArray(block.rows) ? block.rows : [],
        generatedBy: 'ai',
        ...provenance,
      };
    case 'formula':
      return {
        type: 'equation',
        id: block.id,
        latex: (block.latex || block.text || '').trim(),
        readable: (block.readable || block.text || block.latex || '').trim(),
        ...provenance,
      };
    case 'step_list':
      return {
        type: 'list',
        id: block.id,
        ordered: true,
        items: (block.items || []).map((it) => it.trim()).filter(Boolean),
        ...provenance,
      };
    case 'source_gap_flag':
      return {
        type: 'callout',
        id: block.id,
        variant: 'warning',
        title: `[نقص در منبع ورودی] ${block.title || 'اطلاعات تکمیلی در فایل‌های خام ثبت نشده است'}`.trim(),
        paragraphs: [
          block.gapReason ? `علت: ${block.gapReason}` : '',
          block.missingInfo ? `داده مفقود: ${block.missingInfo}` : '',
          block.text || '',
        ].filter(Boolean),
        ...provenance,
      };
    case 'source_conflict_flag':
      return {
        type: 'callout',
        id: block.id,
        variant: 'warning',
        title: `[تناقض بین منابع ورودی] ${block.conflictTopic || block.title || 'اختلاف داده‌های فنی'}`.trim(),
        paragraphs: [
          block.conflictSourceA ? `روایت منبع اول: ${block.conflictSourceA}` : '',
          block.conflictSourceB ? `روایت منبع دوم: ${block.conflictSourceB}` : '',
          block.text || '',
        ].filter(Boolean),
        ...provenance,
      };
    case 'figure_ref':
      return {
        type: 'figure',
        id: block.id,
        caption: (block.caption || block.title || 'تصویر مرجع').trim(),
        description: (block.text || `شناسه تصویر مرجع: ${block.assetId || 'نامشخص'}`).trim(),
        ...provenance,
      };
    case 'paragraph':
    default:
      return {
        type: 'paragraph',
        id: block.id,
        text: (block.text || '').trim(),
        ...provenance,
      };
  }
}

/**
 * Expands inline [[FIG_xxx]] and [[TBL_xxx]] locked tokens found in rendered paragraphs
 * into full FigureBlock / TableBlock entries directly below the referencing paragraph.
 */
function expandInlineLockedAssetTokens(
  blocks: ContentBlock[],
  assetMaps: LockedAssetResolutionMaps
): ContentBlock[] {
  const figMap = assetMaps.lockedFiguresByToken;
  const tblMap = assetMaps.lockedTablesByToken;
  if ((!figMap || figMap.size === 0) && (!tblMap || tblMap.size === 0)) {
    return blocks;
  }

  const emittedAssetTokens = new Set<string>();
  for (const b of blocks) {
    if (b.type === 'figure' && b.anchorId) {
      emittedAssetTokens.add(`[[${b.anchorId}]]`);
    }
  }

  const expanded: ContentBlock[] = [];
  const TOKEN_RX = /\[\[(FIG|TBL)_\d{3}\]\]/g;

  for (const blk of blocks) {
    const inlineTokens: string[] = [];
    if (blk.type === 'paragraph' && blk.text) {
      const matches = blk.text.match(TOKEN_RX) || [];
      for (const tok of matches) {
        if (!emittedAssetTokens.has(tok)) {
          inlineTokens.push(tok);
        }
      }
      // Replace raw token placeholder in prose with clean Persian label pointing to rendered block below
      let cleanText = blk.text;
      for (const tok of matches) {
        const fig = figMap?.get(tok);
        const tbl = tblMap?.get(tok);
        if (fig) {
          cleanText = cleanText.split(tok).join(`«${fig.caption}»`);
        } else if (tbl) {
          cleanText = cleanText.split(tok).join(`«${tbl.caption}»`);
        }
      }
      expanded.push({ ...blk, text: cleanText });
    } else {
      expanded.push(blk);
    }

    const prov = {
      sourceUnitIds: blk.sourceUnitIds,
      sourceFileNames: blk.sourceFileNames,
    };
    for (const tok of inlineTokens) {
      if (emittedAssetTokens.has(tok)) continue;
      emittedAssetTokens.add(tok);
      if (figMap?.has(tok)) {
        expanded.push(
          buildFigureContentBlockFromLocked(
            `${blk.id}-${tok.replace(/[\[\]]/g, '')}`,
            figMap.get(tok)!,
            prov
          )
        );
      } else if (tblMap?.has(tok)) {
        expanded.push(
          buildTableContentBlockFromLocked(
            `${blk.id}-${tok.replace(/[\[\]]/g, '')}`,
            tblMap.get(tok)!,
            prov
          )
        );
      }
    }
  }

  return expanded;
}

/**
 * Deterministic 100%-code compiler turning HarnessState Semantic IR into a full ParsedBook
 * ready for RTL A4 Print Preview (Vazir Medium) and standard .docx export.
 */
export function convertHarnessStateToParsedBook(params: {
  harnessState: HarnessState;
  projectTitle: string;
  sourceFiles: SourceFileDto[];
  contentUnits: ContentUnitDto[];
  existingBook?: ParsedBook | null;
}): ParsedBook {
  const { harnessState, projectTitle, sourceFiles, contentUnits, existingBook } = params;
  const fileNameById = new Map(sourceFiles.map((f) => [f.id, f.fileName]));
  const chunkToFileName = new Map<string, string>();
  const chunkTextById = new Map<string, string>();

  for (const unit of contentUnits) {
    chunkToFileName.set(unit.id, fileNameById.get(unit.sourceFileId) || 'منبع ورودی');
    chunkTextById.set(unit.id, unit.rawText);
  }

  const chapterGroups = new Map<
    string,
    { chapterOrder: number; chapterTitle: string; sections: BlueprintSection[] }
  >();

  for (const bpSec of harnessState.blueprint.sections) {
    const existing = chapterGroups.get(bpSec.chapterId);
    if (existing) {
      existing.sections.push(bpSec);
    } else {
      chapterGroups.set(bpSec.chapterId, {
        chapterOrder: bpSec.chapterOrder,
        chapterTitle: bpSec.chapterTitle,
        sections: [bpSec],
      });
    }
  }

  const sortedChapters = Array.from(chapterGroups.entries()).sort(
    (a, b) => a[1].chapterOrder - b[1].chapterOrder
  );

  const tableIndex: TableIndexEntry[] = [];
  const chunksMapForFallback = buildSourceChunksMap(contentUnits, sourceFiles);
  for (const [cid, chunk] of chunksMapForFallback.entries()) {
    chunkToFileName.set(cid, chunk.fileName);
    chunkTextById.set(cid, chunk.text);
  }

  const assetMaps: LockedAssetResolutionMaps = {
    lockedFiguresByToken: new Map(
      (harnessState.stageArtifacts?.lockedFigures || []).map((f) => [f.token, f])
    ),
    lockedTablesByToken: new Map(
      (harnessState.stageArtifacts?.lockedTables || []).map((t) => [t.token, t])
    ),
  };

  const chapters: ChapterNode[] = sortedChapters.map(([chapterId, group], idx) => {
    const chapterNumber = idx + 1;
    const chapterFileNames = new Set<string>();
    let chapterTableCounter = 0;

    const sections: SectionNode[] = group.sections
      .sort((a, b) => a.sectionOrder - b.sectionOrder)
      .map((bpSec, secIdx) => {
        const ir: SemanticSectionIR | undefined = harnessState.sectionsIR[bpSec.sectionId];
        let blocks: ContentBlock[] = [];

        if (ir) {
          const hasExplicitDualLayer =
            (Array.isArray(ir.scaffoldingBlocks) && ir.scaffoldingBlocks.length > 0) ||
            (Array.isArray(ir.authoritativeCoreBlocks) && ir.authoritativeCoreBlocks.length > 0);

          if (hasExplicitDualLayer) {
            const scafSem = ir.scaffoldingBlocks || [];
            const coreSem =
              ir.authoritativeCoreBlocks && ir.authoritativeCoreBlocks.length > 0
                ? ir.authoritativeCoreBlocks
                : ir.blocks.filter((b) => b.layer !== 'scaffolding' && b.kind !== 'callout_scaffolding');

            // Ensure [پیش‌نیاز و زبان ساده] renders as a distinct framed box ABOVE authoritative scientific core
            const scafRendered: ContentBlock[] = scafSem.map((blk) =>
              semanticBlockToContentBlock(
                blk.kind === 'callout_scaffolding'
                  ? blk
                  : { ...blk, kind: 'callout_scaffolding', layer: 'scaffolding' },
                chunkToFileName,
                assetMaps
              )
            );
            const coreRendered: ContentBlock[] = coreSem.map((blk) =>
              semanticBlockToContentBlock(blk, chunkToFileName, assetMaps)
            );
            blocks = expandInlineLockedAssetTokens([...scafRendered, ...coreRendered], assetMaps);
          } else if (Array.isArray(ir.blocks) && ir.blocks.length > 0) {
            blocks = expandInlineLockedAssetTokens(
              ir.blocks.map((blk) => semanticBlockToContentBlock(blk, chunkToFileName, assetMaps)),
              assetMaps
            );
          }
        }

        if (blocks.length === 0) {
          blocks = expandInlineLockedAssetTokens(
            bpSec.sourceChunkIds.map((cid, cIdx) => {
              const fname = chunkToFileName.get(cid);
              if (fname) chapterFileNames.add(fname);
              return {
                type: 'paragraph',
                id: `raw-${bpSec.sectionId}-${cIdx + 1}`,
                text: chunkTextById.get(cid) || '',
                sourceUnitIds: [cid],
                sourceFileNames: fname ? [fname] : undefined,
              };
            }),
            assetMaps
          );
        }

        const secFiles = new Set<string>();
        for (const blk of blocks) {
          for (const fn of blk.sourceFileNames || []) {
            secFiles.add(fn);
            chapterFileNames.add(fn);
          }
          if (blk.type === 'table') {
            chapterTableCounter += 1;
            const tableNumber = `${toPersianDigits(chapterNumber)}-${toPersianDigits(chapterTableCounter)}`;
            tableIndex.push({
              tableNumber,
              caption: blk.caption || `جدول ${tableNumber}`,
              chapterNumber,
              chapterTitle: group.chapterTitle,
              sectionTitle: bpSec.title,
              generatedBy: 'ai',
            });
          }
        }

        return {
          id: bpSec.sectionId,
          numberLabel: `${toPersianDigits(chapterNumber)}.${toPersianDigits(secIdx + 1)}`,
          title: ir?.title || bpSec.title,
          originalTitle: bpSec.title,
          sourceFileName: Array.from(secFiles)[0] || sourceFiles[0]?.fileName || 'منبع ورودی',
          sourceFileNames: Array.from(secFiles),
          blocks,
        };
      });

    return {
      id: chapterId,
      chapterNumber,
      title: group.chapterTitle,
      volumeIndex: 1,
      volumeTitle:
        harnessState.blueprint.validationDomain === 'general_persian_technical'
          ? 'جلد اول — نسخه تدوین‌شده با هارنس تخصصی'
          : 'جلد اول — نسخه تدوین‌شده با هارنس تخصصی ECU',
      meta: [
        {
          label: 'تعداد زیربخش',
          value: toPersianDigits(sections.length),
        },
        {
          label: 'منابع پوششی',
          value: toPersianDigits(Math.max(1, chapterFileNames.size)),
        },
      ],
      introBlocks: [],
      sections,
      sourceFileName: Array.from(chapterFileNames)[0] || sourceFiles[0]?.fileName || 'منبع ورودی',
    };
  });

  // Bug #19 fix: resolve actual chapter numbers for each glossary entry from IR/chunks
  const chapterChunkIndex = new Map<string, number>();
  sortedChapters.forEach(([, group], idx) => {
    const chNum = idx + 1;
    for (const bpSec of group.sections) {
      for (const cid of bpSec.sourceChunkIds) {
        chapterChunkIndex.set(cid, chNum);
      }
    }
  });
  const chapterSearchCorpus = chapters.map((ch) => ({
    chapterNumber: ch.chapterNumber,
    upperText: `${ch.title} ${ch.sections
      .map((s) =>
        `${s.title} ${s.blocks
          .map((b) =>
            b.type === 'paragraph' || b.type === 'subheading'
              ? b.text
              : b.type === 'callout'
                ? `${b.title} ${b.paragraphs.join(' ')}`
                : b.type === 'table'
                  ? `${b.caption || ''} ${b.headers.join(' ')} ${b.rows.flat().join(' ')}`
                  : ''
          )
          .join(' ')}`
      )
      .join(' ')}`.toUpperCase(),
  }));

  const glossary: GlossaryEntry[] = harnessState.glossary.entries.map((entry) => {
    const matchedChapters = new Set<number>();
    for (const cid of entry.sourceChunkIds || []) {
      const chNum = chapterChunkIndex.get(cid);
      if (chNum) matchedChapters.add(chNum);
    }
    const termUpper = entry.canonicalTerm.trim().toUpperCase();
    if (termUpper.length >= 2) {
      for (const cc of chapterSearchCorpus) {
        if (cc.upperText.includes(termUpper)) {
          matchedChapters.add(cc.chapterNumber);
        }
      }
    }
    const sortedMatched = Array.from(matchedChapters).sort((a, b) => a - b);
    return {
      term: entry.canonicalTerm,
      definition:
        entry.definitionFa ||
        (entry.faEquivalents.length ? entry.faEquivalents.join('، ') : entry.canonicalTerm),
      chapters: sortedMatched.length > 0 ? sortedMatched : [1],
    };
  });

  return {
    title: existingBook?.title || projectTitle || 'جزوه تخصصی ECU و WinOLS',
    subtitle:
      existingBook?.subtitle ||
      'تدوین‌شده با موتور هارنس مرحله‌محور، ممیزی قطعی لایه ۱ و حفظ صددرصدی جزئیات فنی',
    editionNote: `نسخه هارنس ${toPersianDigits(harnessState.blueprint.version)} · بدون حذف خاموش و بدون توهم فنی`,
    sourceFiles: sourceFiles.map((f) => f.fileName),
    volumes:
      existingBook?.volumes && existingBook.volumes.length > 0
        ? existingBook.volumes
        : [
            {
              id: 'vol-1',
              index: 1,
              title: 'جلد اول',
              subtitle: 'تدوین استاندارد و یکپارچه',
            },
          ],
    chapters,
    footnotes: existingBook?.footnotes || [],
    glossary: glossary.length > 0 ? glossary : existingBook?.glossary || [],
    tableIndex,
    cheatSheets: existingBook?.cheatSheets || [],
    visualSuggestions: existingBook?.visualSuggestions || [],
    sourceMapRows:
      existingBook?.sourceMapRows ||
      sourceFiles.map((f, idx) => [
        toPersianDigits(idx + 1),
        f.fileName,
        toPersianDigits(f.wordCount || 0),
        toPersianDigits(f.unitCount || 0),
      ]),
    audit: existingBook?.audit,
    aiReport: existingBook?.aiReport,
  };
}
