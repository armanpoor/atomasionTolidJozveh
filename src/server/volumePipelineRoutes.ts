import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import { requireAuth } from '../middleware/auth.ts';
import {
  createMasterKnowledgeUnit,
  createMasterUnitRevision,
  getMasterVolumeById,
  listMasterChapters,
  listMasterKnowledgeUnits,
  recalculateVolumeAndChapterStats,
  updateMasterKnowledgeUnit,
} from '../db/masterEncyclopediaRepository.ts';
import {
  generateUnifiedTextOrJson,
  resolveProviderForTaskFromRequest,
  resolveThinkingLevelForGoogleModel,
} from './aiProvider.ts';
import {
  SEMANTIC_SECTION_IR_RESPONSE_SCHEMA,
} from '../lib/harness/promptBuilder.ts';
import {
  BLIND_QA_READER_SCHEMA,
  MISCONCEPTION_AUDIT_SCHEMA,
  REVERSE_QA_QUESTIONS_SCHEMA,
  buildBlindQaReaderPrompt,
  buildMisconceptionAuditPrompt,
  buildReverseQaQuestionGeneratorPrompt,
  evaluateBlindQaResults,
  serializeSemanticBlocksText,
} from '../lib/harness/stage4And5Gates.ts';
import {
  TARGET_VOLUME_SEQUENCE,
  applyDeterministicSurgicalPatch,
  applyHitlGateDecision,
  assembleDeterministicDualLayerChapter,
  buildVolumeStage4AuthorPrompt,
  canPrepareVolumeStages1To3,
  canRunVolumeStage4,
  createInitialSequentialVolumeState,
  evaluateChapterStage5Full3Layer,
  migrateSequentialPipelineStateTo10Volumes,
  prepareVolumeStages1To3Deterministic,
  recordChapterRewriteResult,
  syncVolumeStateToNextVolume,
  type SequentialVolumePipelineState,
  type SourceChapterInput,
  type SurgicalPatchLogEntry,
  type VolumeChapterRewriteRecord,
  type VolumeExecutionMode,
  type VolumePipelineEntry,
} from '../lib/harness/volumePipelineEngine.ts';
import { ensureAllOfficialEncyclopediaIngested } from '../lib/masterEncyclopedia/combustionKnockEgtNetworkIngestor.ts';
import { runTenVolumeGrandIntegrityAudit } from '../lib/masterEncyclopedia/tenVolumeGrandAudit.ts';
import { invalidateCollabLibraryCache } from './librarySnapshotService.ts';
import type {
  SemanticBlock,
  SemanticSectionIR,
  Stage5AuditReport,
  VisualDiffDiscrepancy,
} from '../lib/harness/types.ts';

const STATE_SNAPSHOT_FILE = path.resolve(
  process.cwd(),
  '.local-data',
  'sequential-volume-pipeline-state.json'
);

let pipelineState: SequentialVolumePipelineState | null = null;

function persistStateSnapshot(state: SequentialVolumePipelineState): void {
  try {
    const dir = path.dirname(STATE_SNAPSHOT_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(STATE_SNAPSHOT_FILE, JSON.stringify(state), 'utf8');
  } catch {
    // Non-fatal in read-only or ephemeral environments
  }
}

function loadOrInitPipelineState(): SequentialVolumePipelineState {
  if (pipelineState) return pipelineState;
  try {
    if (fs.existsSync(STATE_SNAPSHOT_FILE)) {
      const raw = fs.readFileSync(STATE_SNAPSHOT_FILE, 'utf8');
      const parsed = JSON.parse(raw) as SequentialVolumePipelineState;
      if (parsed && Array.isArray(parsed.volumes) && parsed.volumes.length >= 7) {
        const migrated =
          parsed.volumes.length === TARGET_VOLUME_SEQUENCE.length && parsed.wave3Report
            ? parsed
            : migrateSequentialPipelineStateTo10Volumes(parsed);
        pipelineState = migrated;
        if (migrated !== parsed) {
          persistStateSnapshot(migrated);
        }
        return pipelineState;
      }
    }
  } catch {
    // Start fresh if snapshot is corrupted
  }
  pipelineState = createInitialSequentialVolumeState();
  return pipelineState;
}

function parseJsonSafe<T>(rawText: string): T | null {
  const cleaned = String(rawText || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '');
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const first = cleaned.indexOf('{');
    const last = cleaned.lastIndexOf('}');
    if (first >= 0 && last > first) {
      try {
        return JSON.parse(cleaned.slice(first, last + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

function isGeminiConfiguredOnServer(): boolean {
  const k = (process.env.GEMINI_API_KEY || '').trim();
  return Boolean(k && k !== 'MY_GEMINI_API_KEY');
}

let rehydratedPublishedVolumesOnce = false;

/**
 * Loads real chapters & knowledge units from Master Encyclopedia Repository for a given volume.
 * Always calls ensureAllOfficialEncyclopediaIngested() first so all 10 volumes (126 canonical chapters) are present.
 */
export async function loadLiveVolumeChapters(volumeId: string): Promise<{
  volumeTitle: string;
  chapters: SourceChapterInput[];
}> {
  await ensureAllOfficialEncyclopediaIngested();

  const spec = TARGET_VOLUME_SEQUENCE.find((v) => v.volumeId === volumeId);
  const volRow = await getMasterVolumeById(volumeId);
  const volumeTitle = volRow?.title || spec?.shortTitleFa || volumeId;

  const chapterRows = await listMasterChapters(volumeId);
  const units = await listMasterKnowledgeUnits({ volumeId });

  const unitsByChapter = new Map<string, typeof units>();
  for (const u of units) {
    if (u.lifecycleStatus && u.lifecycleStatus !== 'active') continue;
    const arr = unitsByChapter.get(u.chapterId) || [];
    arr.push(u);
    unitsByChapter.set(u.chapterId, arr);
  }

  const getChunkOrder = (u: (typeof units)[number]): number => {
    const meta = u.technicalMetadataJson as { chunkIndex?: number } | null | undefined;
    if (meta && typeof meta.chunkIndex === 'number') return meta.chunkIndex;
    return new Date(u.createdAt).getTime();
  };

  const chapters: SourceChapterInput[] = chapterRows
    .sort((a, b) => a.orderIndex - b.orderIndex)
    .map((ch, idx) => {
      const chUnits = (unitsByChapter.get(ch.id) || []).sort((a, b) => getChunkOrder(a) - getChunkOrder(b));
      const rawMarkdown = chUnits
        .map((u) => {
          const meta = u.technicalMetadataJson as { originalPreRewriteMarkdown?: string } | null | undefined;
          if (meta && typeof meta.originalPreRewriteMarkdown === 'string' && meta.originalPreRewriteMarkdown.trim().length > 40) {
            return meta.originalPreRewriteMarkdown.trim();
          }
          return u.cleanText.trim();
        })
        .filter(Boolean)
        .join('\n\n');
      const figureAssets: NonNullable<SourceChapterInput['figureAssets']> = [];
      const seenAssetSrc = new Set<string>();
      for (const u of chUnits) {
        const meta = u.technicalMetadataJson as
          | {
              figureAssets?: Array<{
                src?: string;
                captionFa?: string;
                connectionFa?: string;
                inspectionGuideFa?: string;
              }>;
            }
          | null
          | undefined;
        if (meta && Array.isArray(meta.figureAssets)) {
          for (const fa of meta.figureAssets) {
            if (fa.src && fa.captionFa && !seenAssetSrc.has(fa.src)) {
              seenAssetSrc.add(fa.src);
              figureAssets.push({
                src: fa.src,
                captionFa: fa.captionFa,
                connectionFa: fa.connectionFa,
                inspectionGuideFa: fa.inspectionGuideFa,
              });
            }
          }
        }
      }

      return {
        chapterId: ch.id,
        orderIndex: ch.orderIndex ?? idx + 1,
        title: ch.title,
        shortSummary: ch.shortSummary || '',
        rawMarkdown:
          rawMarkdown ||
          `محتوای مرجع فصل «${ch.title}»: ${ch.shortSummary || 'مباحث مهندسی و استاندارد کارگاهی این فصل.'}`,
        unitIds: chUnits.map((u) => u.id),
        figureAssets,
      };
    });

  return { volumeTitle, chapters };
}

/**
 * Rehydrates already-published dual-layer volumes from disk snapshot into Master Encyclopedia Repository
 * after server restarts (zero-loss metadata merge).
 */
export async function ensurePublishedVolumesRehydratedToMasterLibrary(
  state: SequentialVolumePipelineState
): Promise<void> {
  if (rehydratedPublishedVolumesOnce) return;
  rehydratedPublishedVolumesOnce = true;

  const syncedPublishedVols = state.volumes.filter((v) => {
    if (
      v.status !== 'synced_and_completed' ||
      !v.chapters.some((c) => c.status === 'verified' && c.compiledMasterMarkdown)
    ) {
      return false;
    }
    // Never allow a stale pre-overhaul disk snapshot for Volume 1 (< 10 chapters or missing capstone/inline assets)
    // to clobber the authoritative upgraded 10-chapter / 11-figure Volume 1 textbook in Master Library.
    if (v.volumeId === 'vol-ref-01-engine-mechanics') {
      const ch1 = v.chapters.find((c) => c.chapterId === 'vol-ref-01-engine-mechanics-ch-1');
      const isUpgradedVol1Snapshot =
        v.chapters.length === 10 &&
        Boolean(ch1?.compiledMasterMarkdown?.includes('vol1-ch1-capstone-quiz')) &&
        Boolean(ch1?.compiledMasterMarkdown?.includes('/assets/encyclopedia/vol1/'));
      if (!isUpgradedVol1Snapshot) {
        return false;
      }
    }
    return true;
  });
  if (syncedPublishedVols.length === 0) return;

  await ensureAllOfficialEncyclopediaIngested();
  for (const volEntry of syncedPublishedVols) {
    await publishVerifiedVolumeToMasterLibrary(volEntry, 'pipeline-startup-rehydrate');
  }
}

/**
 * Ensures Volume 1 has its Stages 1-3 HITL Gate package prepared on initial load
 * (and NEVER auto-approves HITL or unlocks Stage 4).
 */
export async function ensureInitialVol1Prepared(): Promise<SequentialVolumePipelineState> {
  let state = loadOrInitPipelineState();
  await ensurePublishedVolumesRehydratedToMasterLibrary(state);
  const vol1 = state.volumes.find((v) => v.volumeId === TARGET_VOLUME_SEQUENCE[0].volumeId);
  if (vol1 && vol1.status === 'ready_for_stages_1_3') {
    const live = await loadLiveVolumeChapters(vol1.volumeId);
    if (live.chapters.length > 0) {
      const prepared = prepareVolumeStages1To3Deterministic({
        state,
        volumeId: vol1.volumeId,
        volumeTitle: live.volumeTitle,
        chapters: live.chapters,
      });
      state = prepared.state;
      pipelineState = state;
      persistStateSnapshot(state);
    }
  }
  return state;
}

/**
 * Normalizes a Gemini JSON payload into a valid SemanticSectionIR.
 */
function normalizeGeminiSectionIR(
  parsed: Record<string, unknown>,
  chapter: VolumeChapterRewriteRecord,
  modelUsed: string
): SemanticSectionIR {
  const rawBlocks = Array.isArray(parsed.blocks) ? (parsed.blocks as Array<Record<string, unknown>>) : [];
  const sourceChunkIds = [`chunk-${chapter.chapterId}`];

  const blocks: SemanticBlock[] = rawBlocks.map((rb, idx) => ({
    id: typeof rb.id === 'string' && rb.id.trim() ? rb.id.trim() : `${chapter.chapterId}-ai-${idx + 1}`,
    kind: (typeof rb.kind === 'string' ? rb.kind : 'paragraph') as SemanticBlock['kind'],
    layer:
      rb.layer === 'scaffolding' || rb.kind === 'callout_scaffolding'
        ? 'scaffolding'
        : 'authoritative_core',
    sourceChunkIds:
      Array.isArray(rb.sourceChunkIds) && rb.sourceChunkIds.length > 0
        ? (rb.sourceChunkIds as string[])
        : sourceChunkIds,
    title: typeof rb.title === 'string' ? rb.title : undefined,
    text: typeof rb.text === 'string' ? rb.text : undefined,
    latex: typeof rb.latex === 'string' ? rb.latex : undefined,
    readable: typeof rb.readable === 'string' ? rb.readable : undefined,
    headers: Array.isArray(rb.headers) ? (rb.headers as string[]) : undefined,
    rows: Array.isArray(rb.rows) ? (rb.rows as string[][]) : undefined,
    items: Array.isArray(rb.items) ? (rb.items as string[]) : undefined,
    assetId: typeof rb.assetId === 'string' ? rb.assetId : undefined,
    lockedToken: typeof rb.lockedToken === 'string' ? rb.lockedToken : undefined,
    caption: typeof rb.caption === 'string' ? rb.caption : undefined,
  }));

  const newTaughtConcepts = Array.isArray(parsed.newTaughtConcepts)
    ? (parsed.newTaughtConcepts as Array<{ concept?: string; summaryFa?: string }>)
        .filter((c) => typeof c?.concept === 'string' && c.concept.trim().length > 0)
        .map((c) => ({
          concept: c.concept!.trim(),
          summaryFa: (c.summaryFa || '').trim(),
        }))
    : [
        {
          concept: chapter.title,
          summaryFa: `مباحث علمی و کارگاهی فصل «${chapter.title}»`,
        },
      ];

  const newLockedSymbols = Array.isArray(parsed.newLockedSymbols)
    ? (
        parsed.newLockedSymbols as Array<{
          symbolOrTerm?: string;
          canonicalDefinitionFa?: string;
          unit?: string;
        }>
      )
        .filter((s) => typeof s?.symbolOrTerm === 'string' && s.symbolOrTerm.trim().length > 0)
        .map((s) => ({
          symbolOrTerm: s.symbolOrTerm!.trim(),
          canonicalDefinitionFa: (s.canonicalDefinitionFa || '').trim(),
          unit: typeof s.unit === 'string' ? s.unit.trim() : undefined,
        }))
    : [];

  return {
    sectionId: chapter.chapterId,
    chapterId: chapter.chapterId,
    title: chapter.title,
    scaffoldingBlocks: blocks.filter((b) => b.kind === 'callout_scaffolding' || b.layer === 'scaffolding'),
    authoritativeCoreBlocks: blocks.filter((b) => b.kind !== 'callout_scaffolding' && b.layer !== 'scaffolding'),
    blocks,
    sourceChunkIds,
    coveredKnowledgeUnitIds: chapter.knowledgeUnits.map((u) => u.id),
    newTaughtConcepts,
    newLockedSymbols,
    generatedAt: new Date().toISOString(),
    modelUsed,
    tierUsed: 'flagship',
  };
}

/**
 * Executes Stage 4 + Immediate Stage 5 `full_3_layer` + Automatic Surgical Patch for ONE chapter.
 */
async function executeChapterStage4And5(params: {
  req: Request;
  state: SequentialVolumePipelineState;
  entry: VolumePipelineEntry;
  chapter: VolumeChapterRewriteRecord;
  executionMode: VolumeExecutionMode;
}): Promise<{
  state: SequentialVolumePipelineState;
  updatedChapter: VolumeChapterRewriteRecord;
}> {
  const { req, entry, chapter, executionMode } = params;
  let state = params.state;

  const enabledBridges = (entry.hitlArtifacts?.bridgeModules || []).filter((b) => b.enabled);
  const lockedFigures = entry.hitlArtifacts?.lockedFigures || [];
  const lockedTables = entry.hitlArtifacts?.lockedTables || [];

  let sectionIR: SemanticSectionIR;
  let finishReason: string = 'STOP';
  let modelUsed = 'deterministic-zero-loss-compiler';
  let externalReverseQa: Stage5AuditReport['reverseQa'] | undefined;
  let externalMisconceptionAudit: Stage5AuditReport['misconceptionAudit'] | undefined;

  if (executionMode === 'gemini_ai') {
    const resolved = resolveProviderForTaskFromRequest(req, 'harness_author', 'gemini-4-hydrogen');
    const thinkingLevel = resolveThinkingLevelForGoogleModel(resolved.googleModel, 'HIGH');
    const authorPrompt = buildVolumeStage4AuthorPrompt({
      volumeNumber: entry.volumeNumber,
      volumeTitle: entry.title,
      chapter,
      enabledBridgeModules: enabledBridges,
      lockedFigures,
      lockedTables,
      pedagogicalState: state.pedagogicalState,
      livingGlossary: state.livingGlossary,
    });

    const authorRes = await generateUnifiedTextOrJson({
      provider: resolved.provider,
      googleModel: resolved.googleModel,
      thinkingLevel,
      systemInstruction: authorPrompt.systemInstruction,
      prompt: authorPrompt.prompt,
      expectJson: true,
      googleResponseSchema: SEMANTIC_SECTION_IR_RESPONSE_SCHEMA,
    });

    finishReason = authorRes.finishReason || 'STOP';
    modelUsed = authorRes.modelUsed || resolved.googleModel;

    const parsedIR = parseJsonSafe<Record<string, unknown>>(authorRes.text);
    if (!parsedIR || !Array.isArray(parsedIR.blocks) || parsedIR.blocks.length === 0) {
      throw new Error(
        'خروجی JSON مرحلهٔ ۴ از مدل Gemini ناقص یا فاقد آرایهٔ blocks بود. بدون جعل داده متوقف شد؛ لطفاً مجدداً تلاش کنید.'
      );
    }

    sectionIR = normalizeGeminiSectionIR(parsedIR, chapter, modelUsed);

    // Stage 5 Live Reverse Blind QA (Q-Gen from Source -> Blind Reader with ZERO source access)
    const judgeResolved = resolveProviderForTaskFromRequest(req, 'harness_judge', 'gemini-4-neon');
    const judgeThinkingLevel = resolveThinkingLevelForGoogleModel(judgeResolved.googleModel, 'LOW');
    const rewrittenTextOnly = serializeSemanticBlocksText(sectionIR.blocks);

    try {
      const qGenPrompt = buildReverseQaQuestionGeneratorPrompt({
        sectionTitle: chapter.title,
        sourceChunksText: chapter.sourceMarkdown,
        knowledgeUnits: chapter.knowledgeUnits,
      });
      const qGenRes = await generateUnifiedTextOrJson({
        provider: judgeResolved.provider,
        googleModel: judgeResolved.googleModel,
        thinkingLevel: judgeThinkingLevel,
        systemInstruction:
          'فقط JSON معتبر مطابق اسکیما تولید کن. پرسش‌های دقیق عددی، پین‌اوت و مفهومی از منبع بساز.',
        prompt: qGenPrompt,
        expectJson: true,
        googleResponseSchema: REVERSE_QA_QUESTIONS_SCHEMA,
      });
      const parsedQ = parseJsonSafe<{
        questions?: Array<{
          id: string;
          targetFactId?: string;
          questionFa: string;
          expectedAnswerFa: string;
        }>;
      }>(qGenRes.text);

      if (parsedQ?.questions && parsedQ.questions.length > 0) {
        const blindPrompt = buildBlindQaReaderPrompt({
          rewrittenDualLayerTextOnly: rewrittenTextOnly,
          questions: parsedQ.questions.map((q) => ({ id: q.id, questionFa: q.questionFa })),
        });
        const blindRes = await generateUnifiedTextOrJson({
          provider: judgeResolved.provider,
          googleModel: judgeResolved.googleModel,
          thinkingLevel: judgeThinkingLevel,
          systemInstruction:
            'تو خوانندهٔ کور هستی و هیچ دسترسی به منبع نداری. فقط از متن بازنویسی‌شده پاسخ بده یا بگو اطلاعات کافی در متن نیست.',
          prompt: blindPrompt,
          expectJson: true,
          googleResponseSchema: BLIND_QA_READER_SCHEMA,
        });
        const parsedA = parseJsonSafe<{
          answers?: Array<{
            id: string;
            blindReaderAnswerFa: string;
            isAnswerableFromTextAlone: boolean;
          }>;
        }>(blindRes.text);

        if (parsedA?.answers && parsedA.answers.length > 0) {
          const evalRes = evaluateBlindQaResults({
            generatedQuestions: parsedQ.questions,
            blindAnswers: parsedA.answers,
          });
          externalReverseQa = {
            executed: true,
            ...evalRes,
          };
        }
      }
    } catch (qaErr) {
      console.warn('[volumePipeline] Live Reverse Blind QA fallback to deterministic check:', qaErr);
    }

    // Stage 5 Live Misconception & Dual-Layer Alignment Audit
    try {
      const scafOnly = serializeSemanticBlocksText(
        sectionIR.blocks.filter((b) => b.kind === 'callout_scaffolding' || b.layer === 'scaffolding')
      );
      const coreOnly = serializeSemanticBlocksText(
        sectionIR.blocks.filter((b) => b.kind !== 'callout_scaffolding' && b.layer !== 'scaffolding')
      );
      const miscPrompt = buildMisconceptionAuditPrompt({
        scaffoldingText: scafOnly,
        authoritativeCoreText: coreOnly,
      });
      const miscRes = await generateUnifiedTextOrJson({
        provider: judgeResolved.provider,
        googleModel: judgeResolved.googleModel,
        thinkingLevel: judgeThinkingLevel,
        systemInstruction:
          'فقط JSON معتبر تولید کن و تطابق کادر زبان ساده با متن علمی تخصصی را بدون چشم‌پوشی بررسی کن.',
        prompt: miscPrompt,
        expectJson: true,
        googleResponseSchema: MISCONCEPTION_AUDIT_SCHEMA,
      });
      const parsedMisc = parseJsonSafe<{
        hasContradictions?: boolean;
        findings?: Array<{
          id: string;
          severity: 'error' | 'warning';
          scaffoldingExcerptFa: string;
          coreExcerptFa: string;
          explanationFa: string;
          suggestedFixFa: string;
        }>;
      }>(miscRes.text);
      if (parsedMisc && Array.isArray(parsedMisc.findings)) {
        externalMisconceptionAudit = {
          executed: true,
          hasContradictions: Boolean(parsedMisc.hasContradictions),
          findings: parsedMisc.findings,
          passed: !parsedMisc.hasContradictions && parsedMisc.findings.every((f) => f.severity !== 'error'),
        };
      }
    } catch (miscErr) {
      console.warn('[volumePipeline] Live Misconception Audit fallback to deterministic check:', miscErr);
    }
  } else {
    // Explicit Deterministic Zero-Loss Dual-Layer Structural Mode
    sectionIR = assembleDeterministicDualLayerChapter({
      volumeNumber: entry.volumeNumber,
      volumeTitle: entry.title,
      chapter,
      enabledBridgeModules: enabledBridges,
      lockedFigures,
      lockedTables,
      pedagogicalState: state.pedagogicalState,
      livingGlossary: state.livingGlossary,
    });
  }

  // Immediate Stage 5 `full_3_layer` Audit
  let audit = evaluateChapterStage5Full3Layer({
    sectionIR,
    chapter,
    finishReason,
    priorPedagogicalState: state.pedagogicalState,
    priorLivingGlossary: state.livingGlossary,
    termProvenanceByVolume: state.termProvenanceByVolume,
    currentVolumeNumber: entry.volumeNumber,
    externalReverseQa,
    externalMisconceptionAudit,
  });

  const surgicalPatchHistory: SurgicalPatchLogEntry[] = [];

  // Automatic Surgical Patch (up to 2 passes) if ANY mandatory block, numeric anchor, or locked token failed
  if (!audit.stage5Report.overallPassed || !audit.structureCheck.passed) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      const patch = applyDeterministicSurgicalPatch({
        sectionIR: audit.cleanedIR,
        chapter,
        structureCheck: audit.structureCheck,
        stage5Report: audit.stage5Report,
        lockedFigures,
        lockedTables,
        pedagogicalState: state.pedagogicalState,
        livingGlossary: state.livingGlossary,
        volumeNumber: entry.volumeNumber,
        volumeTitle: entry.title,
      });

      const reAudit = evaluateChapterStage5Full3Layer({
        sectionIR: patch.patchedIR,
        chapter,
        finishReason: 'STOP',
        priorPedagogicalState: state.pedagogicalState,
        priorLivingGlossary: state.livingGlossary,
        termProvenanceByVolume: state.termProvenanceByVolume,
        currentVolumeNumber: entry.volumeNumber,
      });

      surgicalPatchHistory.push({
        attempt,
        patchedBlockIds: patch.patchedBlockIds,
        reasonSummaryFa: patch.reasonSummaryFa,
        passedAfterPatch: reAudit.stage5Report.overallPassed && reAudit.structureCheck.passed,
        patchedAt: new Date().toISOString(),
      });

      audit = reAudit;
      if (audit.stage5Report.overallPassed && audit.structureCheck.passed) {
        break;
      }
    }
  }

  state = recordChapterRewriteResult({
    state,
    volumeId: entry.volumeId,
    chapterId: chapter.chapterId,
    sectionIR: audit.cleanedIR,
    structureCheck: audit.structureCheck,
    stage5Report: audit.stage5Report,
    surgicalPatchHistory,
    executionModeUsed: executionMode,
    modelUsed,
  });

  pipelineState = state;
  persistStateSnapshot(state);

  const updatedVol = state.volumes.find((v) => v.volumeId === entry.volumeId)!;
  const updatedChapter = updatedVol.chapters.find((c) => c.chapterId === chapter.chapterId)!;

  return { state, updatedChapter };
}

/**
 * Publishes all verified dual-layer chapters of a volume back into Master Encyclopedia Repository
 * so ReferenceLibraryPanel renders the verified dual-layer edition live.
 * Critically merges all `crossReferences`, `figureAssets`, `calibrationComparisons`, `visualPayloads`,
 * `webFigures`, `sourceOriginIds`, and flags across multi-unit chapters BEFORE deprecating extra units!
 */
export async function publishVerifiedVolumeToMasterLibrary(
  entry: VolumePipelineEntry,
  actorEmail: string | null
): Promise<number> {
  await ensureAllOfficialEncyclopediaIngested();
  const batchId = `dual_layer_5stage_v${entry.volumeNumber}_${Date.now()}`;
  let publishedChapters = 0;

  for (const ch of entry.chapters) {
    if (ch.status !== 'verified' || !ch.compiledMasterMarkdown) continue;
    const existingUnits = await listMasterKnowledgeUnits({
      volumeId: entry.volumeId,
      chapterId: ch.chapterId,
    });
    const activeUnits = existingUnits
      .filter((u) => !u.lifecycleStatus || u.lifecycleStatus === 'active')
      .sort((a, b) => {
        const ca = (a.technicalMetadataJson as { chunkIndex?: number } | null)?.chunkIndex ?? 0;
        const cb = (b.technicalMetadataJson as { chunkIndex?: number } | null)?.chunkIndex ?? 0;
        return ca - cb;
      });

    if (activeUnits.length > 0) {
      const primary = activeUnits[0];
      const prevSnapshot = {
        cleanText: primary.cleanText,
        wordCount: primary.wordCount,
      };
      const existingMeta = (primary.technicalMetadataJson || {}) as Record<string, unknown>;

      // Merge multi-unit chapter metadata (zero-loss for crossReferences, figureAssets, comparisons, origins)
      const mergedCrossRefs: Array<Record<string, unknown>> = [];
      const seenXref = new Set<string>();
      const mergedFigures: Array<Record<string, unknown>> = [];
      const seenFigSrc = new Set<string>();
      const mergedComparisons: unknown[] = [];
      const mergedVisualPayloads: unknown[] = [];
      const mergedWebFigures: unknown[] = [];
      const mergedSourceOrigins = new Set<string>();
      const preservedScalarFields: Record<string, unknown> = {};

      for (const u of activeUnits) {
        const m = (u.technicalMetadataJson || {}) as Record<string, unknown>;
        if (Array.isArray(m.crossReferences)) {
          for (const cr of m.crossReferences) {
            if (!cr || typeof cr !== 'object') continue;
            const rec = cr as Record<string, unknown>;
            const k = `${String(rec.targetVolumeId || '')}::${String(rec.targetChapterId || '')}`;
            if (k !== '::' && !seenXref.has(k)) {
              seenXref.add(k);
              mergedCrossRefs.push(rec);
            }
          }
        }
        if (Array.isArray(m.figureAssets)) {
          for (const fa of m.figureAssets) {
            if (!fa || typeof fa !== 'object') continue;
            const rec = fa as Record<string, unknown>;
            const src = String(rec.src || '');
            if (src && !seenFigSrc.has(src)) {
              seenFigSrc.add(src);
              mergedFigures.push(rec);
            }
          }
        }
        if (Array.isArray(m.calibrationComparisons)) {
          mergedComparisons.push(...m.calibrationComparisons);
        }
        if (Array.isArray(m.visualPayloads)) {
          mergedVisualPayloads.push(...m.visualPayloads);
        }
        if (Array.isArray(m.webFigures)) {
          mergedWebFigures.push(...m.webFigures);
        }
        if (Array.isArray(m.sourceOriginIds)) {
          for (const oid of m.sourceOriginIds) {
            if (typeof oid === 'string' && oid) mergedSourceOrigins.add(oid);
          }
        }
        for (const scalarKey of [
          'ecu14LessonNumber',
          'nb5Session3',
          'sessionNumber',
          'nb6Session4',
          'nb20Part',
          'partNumber',
          'lessonNumber',
          'valeoJ34Assets',
          'interactiveWidgets',
        ]) {
          if (m[scalarKey] !== undefined && preservedScalarFields[scalarKey] === undefined) {
            preservedScalarFields[scalarKey] = m[scalarKey];
          }
        }
      }

      const preRewriteFromUnits = activeUnits
        .map((u) => {
          const m = u.technicalMetadataJson as { originalPreRewriteMarkdown?: string } | null | undefined;
          return m?.originalPreRewriteMarkdown && m.originalPreRewriteMarkdown.trim().length > 40
            ? m.originalPreRewriteMarkdown.trim()
            : u.cleanText.trim();
        })
        .filter(Boolean)
        .join('\n\n');

      const updatedMeta: Record<string, unknown> = {
        ...existingMeta,
        ...preservedScalarFields,
        ...(mergedCrossRefs.length > 0 ? { crossReferences: mergedCrossRefs } : {}),
        ...(mergedFigures.length > 0 ? { figureAssets: mergedFigures } : {}),
        ...(mergedComparisons.length > 0 ? { calibrationComparisons: mergedComparisons } : {}),
        ...(mergedVisualPayloads.length > 0 ? { visualPayloads: mergedVisualPayloads } : {}),
        ...(mergedWebFigures.length > 0 ? { webFigures: mergedWebFigures } : {}),
        ...(mergedSourceOrigins.size > 0 ? { sourceOriginIds: Array.from(mergedSourceOrigins) } : {}),
        originalPreRewriteMarkdown:
          typeof existingMeta.originalPreRewriteMarkdown === 'string' &&
          existingMeta.originalPreRewriteMarkdown.trim().length > 40 &&
          activeUnits.length === 1
            ? existingMeta.originalPreRewriteMarkdown
            : preRewriteFromUnits || ch.sourceMarkdown,
        dualLayerFiveStageVerified: true,
        dualLayerAuditMode: 'full_3_layer',
        dualLayerVerifiedAt: ch.updatedAt,
        dualLayerCoveragePercent: ch.coveragePercent,
        dualLayerReverseQaScore: ch.stage5Report?.reverseQa?.scorePercent ?? 100,
      };

      await updateMasterKnowledgeUnit(primary.id, {
        cleanText: ch.compiledMasterMarkdown,
        verificationStatus: 'verified',
        technicalMetadataJson: updatedMeta,
      });

      // Deprecate extra superseded fragments in the same chapter AFTER merging all metadata onto primary
      for (const extra of activeUnits.slice(1)) {
        await updateMasterKnowledgeUnit(extra.id, {
          lifecycleStatus: 'deprecated',
          supersedesUnitId: primary.id,
        });
      }

      await createMasterUnitRevision({
        ingestBatchId: batchId,
        unitId: primary.id,
        action: 'merged_enrichment',
        previousStateJson: prevSnapshot,
        newStateJson: {
          dualLayerFiveStageVerified: true,
          wordCount: ch.compiledMasterMarkdown.split(/\s+/).filter(Boolean).length,
          coveragePercent: ch.coveragePercent,
        },
        actorEmail,
      });
      publishedChapters += 1;
    } else {
      await createMasterKnowledgeUnit({
        volumeId: entry.volumeId,
        chapterId: ch.chapterId,
        blockType: 'reference_section',
        cleanText: ch.compiledMasterMarkdown,
        normalizedHash: `${batchId}_${ch.chapterId}`,
        distinctSourceHashesJson: [batchId],
        domainTag: 'automotive_master',
        evidenceTier: 'tier_1_oem_reference',
        verificationStatus: 'verified',
        lifecycleStatus: 'active',
        ingestBatchId: batchId,
        sourceUploadHash: batchId,
        technicalMetadataJson: {
          originalPreRewriteMarkdown: ch.sourceMarkdown,
          dualLayerFiveStageVerified: true,
          dualLayerAuditMode: 'full_3_layer',
          dualLayerVerifiedAt: ch.updatedAt,
          dualLayerCoveragePercent: ch.coveragePercent,
        },
      });
      publishedChapters += 1;
    }
  }

  await recalculateVolumeAndChapterStats();
  invalidateCollabLibraryCache();
  return publishedChapters;
}

// ============================================================================
// EXPRESS ROUTER
// ============================================================================

export function createVolumePipelineRouter() {
  const router = express.Router();

  // 1. GET /state — Returns full 7-volume sequential pipeline state (auto-preparing Vol 1 HITL Gate if fresh)
  router.get('/state', requireAuth, async (_req: Request, res: Response) => {
    try {
      const state = await ensureInitialVol1Prepared();
      res.json({
        ok: true,
        geminiConfigured: isGeminiConfiguredOnServer(),
        state,
      });
    } catch (err) {
      console.error('[volumePipeline] GET /state error:', err);
      res.status(500).json({ error: 'خطا در بارگذاری وضعیت خط‌لولهٔ ۵ مرحله‌ای جلدها.' });
    }
  });

  // 2. POST /:volumeId/prepare-hitl — Runs Stages 1–3 on real volume chapters & stops strictly at HITL Gate
  router.post('/:volumeId/prepare-hitl', requireAuth, async (req: Request, res: Response) => {
    try {
      const volumeId = String(req.params.volumeId || '').trim();
      let state = await ensureInitialVol1Prepared();

      const gate = canPrepareVolumeStages1To3(state, volumeId);
      if (!gate.allowed) {
        res.status(409).json({ error: gate.reasonFa || 'ترتیب پیش‌نیازی جلدها رعایت نشده است.' });
        return;
      }

      const live = await loadLiveVolumeChapters(volumeId);
      if (live.chapters.length === 0) {
        res.status(404).json({ error: 'هیچ فصلی در کتابخانه مرجع برای این جلد یافت نشد.' });
        return;
      }

      const prepared = prepareVolumeStages1To3Deterministic({
        state,
        volumeId,
        volumeTitle: live.volumeTitle,
        chapters: live.chapters,
      });

      state = prepared.state;
      pipelineState = state;
      persistStateSnapshot(state);

      res.json({
        ok: true,
        entry: prepared.entry,
        state,
      });
    } catch (err) {
      console.error('[volumePipeline] prepare-hitl error:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'خطا در اجرای مراحل ۱ تا ۳ و آماده‌سازی دروازه انسانی.',
      });
    }
  });

  // 3. POST /:volumeId/hitl-decision — Saves HITL edits (diffs, Bridge Modules, chapter graph) & optionally approves HITL
  router.post('/:volumeId/hitl-decision', requireAuth, async (req: Request, res: Response) => {
    try {
      const volumeId = String(req.params.volumeId || '').trim();
      const body = (req.body || {}) as {
        visualDiffDecisions?: Array<{
          id: string;
          status: VisualDiffDiscrepancy['status'];
          resolvedContent?: string;
        }>;
        bridgeModuleUpdates?: Array<{
          id: string;
          enabled: boolean;
          explanationFa?: string;
          simpleExampleFa?: string;
        }>;
        chapterOrderUpdates?: Array<{ chapterId: string; title?: string }>;
        approveHitl?: boolean;
      };

      const state = await ensureInitialVol1Prepared();
      const reqUser = (req as Request & { user?: { name?: string; email?: string } }).user;
      const actorName = reqUser?.name || reqUser?.email || 'ناظر فنی مرجع';

      const result = applyHitlGateDecision({
        state,
        volumeId,
        actorName,
        visualDiffDecisions: body.visualDiffDecisions,
        bridgeModuleUpdates: body.bridgeModuleUpdates,
        chapterOrderUpdates: body.chapterOrderUpdates,
        approveHitl: Boolean(body.approveHitl),
      });

      pipelineState = result.state;
      persistStateSnapshot(result.state);

      res.json({
        ok: true,
        entry: result.entry,
        state: result.state,
      });
    } catch (err) {
      console.error('[volumePipeline] hitl-decision error:', err);
      res.status(400).json({
        error: err instanceof Error ? err.message : 'خطا در ثبت تصمیم دروازه تأیید انسانی (HITL Gate).',
      });
    }
  });

  // 4. POST /:volumeId/rewrite-chapter — Stage 4 + Immediate Stage 5 full_3_layer + Surgical Patch for ONE chapter
  router.post('/:volumeId/rewrite-chapter', requireAuth, async (req: Request, res: Response) => {
    try {
      const volumeId = String(req.params.volumeId || '').trim();
      const body = (req.body || {}) as {
        chapterId?: string;
        executionMode?: VolumeExecutionMode;
      };
      const executionMode: VolumeExecutionMode =
        body.executionMode === 'gemini_ai' ? 'gemini_ai' : 'deterministic_zero_loss';

      const state = await ensureInitialVol1Prepared();
      const gate = canRunVolumeStage4(state, volumeId);
      if (!gate.allowed) {
        res.status(409).json({ error: gate.reasonFa });
        return;
      }

      const entry = state.volumes.find((v) => v.volumeId === volumeId)!;
      const chapter = body.chapterId
        ? entry.chapters.find((c) => c.chapterId === body.chapterId)
        : entry.chapters.find((c) => c.status !== 'verified') || entry.chapters[0];

      if (!chapter) {
        res.status(404).json({ error: 'فصل مورد نظر در این جلد یافت نشد.' });
        return;
      }

      const result = await executeChapterStage4And5({
        req,
        state,
        entry,
        chapter,
        executionMode,
      });

      res.json({
        ok: true,
        chapter: result.updatedChapter,
        state: result.state,
      });
    } catch (err) {
      const status = (err as { status?: number })?.status;
      const msg = err instanceof Error ? err.message : 'خطا در اجرای مرحله ۴ و ممیزی ۳ لایه مرحله ۵.';
      console.error('[volumePipeline] rewrite-chapter error:', err);
      if (status === 429) {
        res.status(429).json({
          error:
            'سهمیه فراخوانی Gemini API تکمیل شده است (کد ۴۲۹). لطفاً پس از لحظاتی مجدداً تلاش کنید یا حالت کامپایلر ساختاری قطعی بدون‌افت را انتخاب کنید.',
        });
        return;
      }
      if (status === 400 || status === 401 || status === 403 || msg.includes('API_KEY')) {
        res.status(status === 403 ? 403 : 400).json({
          error:
            'کلید API هوش مصنوعی در سرور پیکربندی نشده یا نامعتبر است. بدون تولید پاسخ جعلی متوقف شد؛ می‌توانید حالت «کامپایلر ساختاری قطعی بدون‌افت» را انتخاب کنید.',
        });
        return;
      }
      res.status(503).json({ error: msg });
    }
  });

  // 5. POST /:volumeId/rewrite-volume — Executes Stage 4 + Stage 5 full_3_layer across all unverified chapters of an approved volume
  router.post('/:volumeId/rewrite-volume', requireAuth, async (req: Request, res: Response) => {
    try {
      const volumeId = String(req.params.volumeId || '').trim();
      const body = (req.body || {}) as {
        executionMode?: VolumeExecutionMode;
        forceAllChapters?: boolean;
      };
      const executionMode: VolumeExecutionMode =
        body.executionMode === 'gemini_ai' ? 'gemini_ai' : 'deterministic_zero_loss';

      let state = await ensureInitialVol1Prepared();
      const gate = canRunVolumeStage4(state, volumeId);
      if (!gate.allowed) {
        res.status(409).json({ error: gate.reasonFa });
        return;
      }

      const initialEntry = state.volumes.find((v) => v.volumeId === volumeId)!;
      const targets = body.forceAllChapters
        ? initialEntry.chapters
        : initialEntry.chapters.filter((c) => c.status !== 'verified');

      let processedCount = 0;
      for (const targetCh of targets) {
        const freshEntry = state.volumes.find((v) => v.volumeId === volumeId)!;
        const freshCh = freshEntry.chapters.find((c) => c.chapterId === targetCh.chapterId)!;
        const step = await executeChapterStage4And5({
          req,
          state,
          entry: freshEntry,
          chapter: freshCh,
          executionMode,
        });
        state = step.state;
        processedCount += 1;
      }

      res.json({
        ok: true,
        processedCount,
        entry: state.volumes.find((v) => v.volumeId === volumeId),
        state,
      });
    } catch (err) {
      const status = (err as { status?: number })?.status;
      const msg = err instanceof Error ? err.message : 'خطا در بازنویسی دسته‌ای فصل‌های جلد.';
      console.error('[volumePipeline] rewrite-volume error:', err);
      res.status(status && status >= 400 && status < 600 ? status : 503).json({ error: msg });
    }
  });

  // 6. POST /:volumeId/sync-and-publish — End-of-Volume Sync of PedagogicalState + LivingGlossary & auto-prepare next volume HITL Gate
  router.post('/:volumeId/sync-and-publish', requireAuth, async (req: Request, res: Response) => {
    try {
      const volumeId = String(req.params.volumeId || '').trim();
      const body = (req.body || {}) as { publishToLibrary?: boolean };
      const publishToLibrary = body.publishToLibrary !== false;

      let state = await ensureInitialVol1Prepared();
      const entryBeforeSync = state.volumes.find((v) => v.volumeId === volumeId);
      if (!entryBeforeSync) {
        res.status(404).json({ error: 'جلد مورد نظر یافت نشد.' });
        return;
      }

      let publishedChaptersCount = 0;
      if (publishToLibrary) {
        const actorEmail =
          (req as Request & { user?: { email?: string } }).user?.email || null;
        publishedChaptersCount = await publishVerifiedVolumeToMasterLibrary(
          entryBeforeSync,
          actorEmail
        );
      }

      const synced = syncVolumeStateToNextVolume({
        state,
        volumeId,
        publishedToLibrary: publishToLibrary,
      });
      state = synced.state;

      // Immediately prepare Stages 1-3 HITL Gate for the newly unlocked next volume (strictly stopping at HITL Gate!)
      if (synced.unlockedNextVolumeId) {
        const liveNext = await loadLiveVolumeChapters(synced.unlockedNextVolumeId);
        if (liveNext.chapters.length > 0) {
          const nextPrepared = prepareVolumeStages1To3Deterministic({
            state,
            volumeId: synced.unlockedNextVolumeId,
            volumeTitle: liveNext.volumeTitle,
            chapters: liveNext.chapters,
          });
          state = nextPrepared.state;
        }
      }

      pipelineState = state;
      persistStateSnapshot(state);

      res.json({
        ok: true,
        syncRecord: synced.syncRecord,
        unlockedNextVolumeId: synced.unlockedNextVolumeId,
        publishedChaptersCount,
        state,
      });
    } catch (err) {
      console.error('[volumePipeline] sync-and-publish error:', err);
      res.status(409).json({
        error: err instanceof Error ? err.message : 'خطا در همگام‌سازی جلد با جلد بعدی.',
      });
    }
  });

  // 7. POST /reset — Resets all 10 volumes cleanly and prepares Volume 1 at HITL Gate
  router.post('/reset', requireAuth, async (_req: Request, res: Response) => {
    try {
      rehydratedPublishedVolumesOnce = true;
      pipelineState = createInitialSequentialVolumeState();
      const state = await ensureInitialVol1Prepared();
      persistStateSnapshot(state);
      res.json({
        ok: true,
        state,
      });
    } catch (err) {
      console.error('[volumePipeline] reset error:', err);
      res.status(500).json({ error: 'خطا در بازنشانی خط‌لولهٔ ۵ مرحله‌ای.' });
    }
  });

  // 8. GET /grand-audit — Runs deterministic 10-volume macro integrity audit (S_i, xrefs, assets, .docx media, hygiene)
  router.get('/grand-audit', requireAuth, async (req: Request, res: Response) => {
    try {
      const verifyDocxMedia = String(req.query.docx || '').trim() === '1';
      const report = await runTenVolumeGrandIntegrityAudit({ verifyDocxMedia });
      res.json({
        ok: true,
        report,
      });
    } catch (err) {
      console.error('[volumePipeline] grand-audit error:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'خطا در اجرای ممیزی یکپارچگی کل ۱۰ جلد.',
      });
    }
  });

  return router;
}
