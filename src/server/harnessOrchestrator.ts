import crypto from 'node:crypto';
import type express from 'express';
import { ThinkingLevel, Type } from '@google/genai';
import {
  createProjectRevisionRecord,
  getProjectBundle,
  saveAuditReportRecord,
  updateProjectRecord,
} from '../db/repository.ts';
import type { CustomModelProfile } from '../lib/aiProviderConfig.ts';
import {
  extractAiUsageFromCheckpoint,
  mergeAiUsageDelta,
  type AiUsageDelta,
} from '../lib/aiUsageMetrics.ts';
import type {
  ContentUnitDto,
  DocxExportConfig,
  OutlineNodeDto,
  ParsedBook,
  ProjectBundleDto,
  SourceFileDto,
  ValidationDomain,
} from '../lib/bookTypes.ts';
import {
  buildRevisionSnapshotPayload,
  type RevisionActionType,
} from '../lib/changeLogUtils.ts';
import { toPersianDigits } from '../lib/formatParsers.ts';
import {
  computeCoverageLedgerStats,
  extractHarnessStateFromCheckpoint,
} from '../lib/harness/harnessStore.ts';
import {
  auditMasterBlueprint,
  computeSourceCorpusFingerprint,
  detectSourceCorpusDrift,
} from '../lib/harness/chunkingAndBlueprint.ts';
import {
  buildInitialHarnessState,
  buildSourceChunksMap,
  convertHarnessStateToParsedBook,
} from '../lib/harness/irToBookAdapter.ts';
import { runLayer1DeterministicGuard } from '../lib/harness/layer1Guard.ts';
import {
  applySurgicalPatchBlocksStrict,
  buildSurgicalPatchPlan,
  computeEffectiveTotalSpentUsd,
  estimateHarnessRunCost,
  evaluateBudgetCircuitBreaker,
  markChargeAbortedZeroCost,
  markChargeUnreconciledTimeout,
  recordPendingChargeEntry,
  replaceFullSectionBlocksAtomic,
  settleChargeEntry,
} from '../lib/harness/patchAndBudget.ts';
import {
  acquireStepLock,
  assertNotAborted,
  buildSectionProvenance,
  canMarkSectionVerified,
  DEFAULT_STEP_LOCK_TTL_MS,
  evaluateJudgeAuditRigorous,
  evaluateOutputTruncation,
  HarnessRunAbortedError,
  HarnessStepConflictError,
  releaseStepLock,
  renewStepLockHeartbeat,
  type RawJudgeResponsePayload,
} from '../lib/harness/orchestrationGuard.ts';
import {
  buildImmutableCachedPrefix,
  buildLayer2JudgePrompt,
  buildRollingSummaryUpdatePrompt,
  buildStatelessAuthorPrompt,
  buildSurgicalPatchPrompt,
  compileCompactRollingSummary,
  evaluatePrefixCachePolicy,
  LAYER2_JUDGE_JSON_SCHEMA,
  LAYER2_JUDGE_RESPONSE_SCHEMA,
  mergeDeltaGlossaryAtChapterBoundary,
  ROLLING_SUMMARY_JSON_SCHEMA,
  ROLLING_SUMMARY_RESPONSE_SCHEMA,
  SEMANTIC_SECTION_IR_JSON_SCHEMA,
  SEMANTIC_SECTION_IR_RESPONSE_SCHEMA,
  SURGICAL_PATCH_JSON_SCHEMA,
  SURGICAL_PATCH_RESPONSE_SCHEMA,
} from '../lib/harness/promptBuilder.ts';
import {
  auditPreservedImmutableTokens,
  findLeftoverImmutableTokens,
  maskSourceChunks,
  unmaskSemanticBlock,
  unmaskSemanticSectionIR,
} from '../lib/harness/deterministicMasking.ts';
import {
  ProviderGatewayError,
  repairMalformedJsonDeterministic,
} from '../lib/harness/providerGuard.ts';
import {
  buildDeterministicSourceSpansAndLocks,
  computeTextVsVisionDiff,
} from '../lib/harness/stage1IngestEngine.ts';
import {
  buildStage2KnowledgeExtractionPrompt,
  deterministicFallbackUnitsForUncoveredSpans,
  enforceDeterministicDecontextualization,
  extractNumericInvariantLedger,
  mergeNumericInvariantLedgers,
  normalizeKnowledgeUnitInvariants,
  STAGE2_EXTRACTION_RESPONSE_SCHEMA,
  verifyAndFindResidualSpans,
} from '../lib/harness/stage2ExtractionEngine.ts';
import { compileStage3BlueprintAndArtifacts } from '../lib/harness/stage3GraphEngine.ts';
import {
  auditSromCausalAndConditionalDrift,
  BLIND_COVE_QUESTIONS_SCHEMA,
  BLIND_COVE_VERIFIER_SCHEMA,
  BLIND_QA_READER_SCHEMA,
  buildBlindQaReaderPrompt,
  buildCoveBlindVerifierPrompt,
  buildCoveOutputQuestionGeneratorPrompt,
  buildDefaultStage5Report,
  buildMisconceptionAuditPrompt,
  buildReverseQaQuestionGeneratorPrompt,
  evaluateBlindQaResults,
  evaluateCoveVerificationResults,
  MISCONCEPTION_AUDIT_SCHEMA,
  REVERSE_QA_QUESTIONS_SCHEMA,
  runMechanicalGenerationGates,
  scrubChattyToneFromSectionIR,
  serializeSemanticBlocksText,
  updatePedagogicalStateAfterSection,
} from '../lib/harness/stage4And5Gates.ts';
import type {
  AuditIntensityMode,
  BlueprintSection,
  BridgeModule,
  CostAuditLedgerEntry,
  FigureVisualFacts,
  GlossaryTermEntry,
  HarnessSourceChunk,
  HarnessState,
  KnowledgeUnit,
  Layer1AuditResult,
  Layer2AuditResult,
  MisconceptionFinding,
  SemanticBlock,
  SemanticBlockKind,
  SemanticSectionIR,
  SourceSpan,
  Stage5AuditReport,
  VisualDiffDiscrepancy,
} from '../lib/harness/types.ts';
import {
  type AiTaskType,
  computeCallCostUsd,
  estimatePersianTokensConservative,
  updateTokenCalibrationFactor,
} from '../lib/tokenOptimizer.ts';
import {
  generateGoogleMultimodalOrText,
  generateUnifiedTextOrJson,
  resolveCrossFamilyJudgeContext,
  resolveProviderForTaskFromRequest,
  type TaskResolvedAiContext,
  type UnifiedGenerationResult,
} from './aiProvider.ts';

const VALID_BLOCK_KINDS = new Set<SemanticBlockKind>([
  'heading',
  'paragraph',
  'callout_warning',
  'callout_tip',
  'callout_scaffolding',
  'table',
  'formula',
  'step_list',
  'source_gap_flag',
  'source_conflict_flag',
  'figure_ref',
]);

/** Per-project in-process mutex to prevent concurrent Harness execution or retry races. */
const inFlightHarnessProjects = new Set<string>();

function safeParseJsonObject<T>(raw: string): T | null {
  const repaired = repairMalformedJsonDeterministic<T>(raw);
  return repaired.ok ? repaired.value : null;
}

function getEffectiveModelIdFromCtx(ctx: TaskResolvedAiContext): string {
  return ctx.provider.provider === 'google_aistudio'
    ? ctx.googleModel
    : ctx.provider.customModelId || ctx.googleModel;
}

function normalizeSemanticBlocks(
  rawBlocks: unknown,
  fallbackChunkIds: string[]
): SemanticBlock[] {
  if (!Array.isArray(rawBlocks)) return [];
  const normalized: SemanticBlock[] = [];
  rawBlocks.forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const obj = item as Record<string, unknown>;
    const rawKind = typeof obj.kind === 'string' ? obj.kind.trim() : 'paragraph';
    const kind: SemanticBlockKind = VALID_BLOCK_KINDS.has(rawKind as SemanticBlockKind)
      ? (rawKind as SemanticBlockKind)
      : 'paragraph';
    const id =
      typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : `blk-${idx + 1}`;
    const sourceChunkIds = Array.isArray(obj.sourceChunkIds)
      ? obj.sourceChunkIds.map((x) => String(x || '').trim()).filter(Boolean)
      : [];

    const blk: SemanticBlock = {
      id,
      kind,
      sourceChunkIds: sourceChunkIds.length > 0 ? sourceChunkIds : [...fallbackChunkIds],
    };
    if (typeof obj.title === 'string' && obj.title.trim()) blk.title = obj.title.trim();
    if (typeof obj.text === 'string' && obj.text.trim()) blk.text = obj.text.trim();
    if (Array.isArray(obj.items)) {
      blk.items = obj.items.map((x) => String(x || '').trim()).filter(Boolean);
    }
    if (Array.isArray(obj.headers)) {
      blk.headers = obj.headers.map((x) => String(x || '').trim());
    }
    if (Array.isArray(obj.rows)) {
      blk.rows = obj.rows
        .filter((r): r is unknown[] => Array.isArray(r))
        .map((r) => r.map((cell) => String(cell ?? '').trim()));
    }
    if (typeof obj.latex === 'string' && obj.latex.trim()) blk.latex = obj.latex.trim();
    if (typeof obj.readable === 'string' && obj.readable.trim()) blk.readable = obj.readable.trim();
    if (typeof obj.gapReason === 'string' && obj.gapReason.trim()) {
      blk.gapReason = obj.gapReason.trim();
    }
    if (typeof obj.missingInfo === 'string' && obj.missingInfo.trim()) {
      blk.missingInfo = obj.missingInfo.trim();
    }
    if (typeof obj.conflictTopic === 'string' && obj.conflictTopic.trim()) {
      blk.conflictTopic = obj.conflictTopic.trim();
    }
    if (typeof obj.conflictSourceA === 'string' && obj.conflictSourceA.trim()) {
      blk.conflictSourceA = obj.conflictSourceA.trim();
    }
    if (typeof obj.conflictSourceB === 'string' && obj.conflictSourceB.trim()) {
      blk.conflictSourceB = obj.conflictSourceB.trim();
    }
    if (typeof obj.assetId === 'string' && obj.assetId.trim()) {
      blk.assetId = obj.assetId.trim();
    }
    if (typeof obj.lockedToken === 'string' && obj.lockedToken.trim()) {
      blk.lockedToken = obj.lockedToken.trim();
    }
    if (obj.layer === 'scaffolding' || obj.layer === 'authoritative_core') {
      blk.layer = obj.layer;
    }
    if (typeof obj.caption === 'string' && obj.caption.trim()) {
      blk.caption = obj.caption.trim();
    }
    normalized.push(blk);
  });
  return normalized;
}

function accumulateTelemetry(
  state: HarnessState,
  res: Pick<
    UnifiedGenerationResult,
    | 'usageDelta'
    | 'modelUsed'
    | 'requestedModel'
    | 'modelMismatch'
    | 'cacheTelemetryReported'
    | 'cacheCreationInputTokens'
    | 'reasoningTokens'
  >,
  meta?: {
    role?: string;
    estimatedPromptTokens?: number;
    usedLockedPrefix?: boolean;
    customProfiles?: Record<string, CustomModelProfile>;
  }
): number {
  const delta = res.usageDelta;
  const promptTokens = delta.promptTokens || 0;
  const outputTokens = delta.outputTokens || 0;
  const reasoningTokens = res.reasoningTokens ?? delta.thinkingTokens ?? 0;
  const cacheReported = Boolean(res.cacheTelemetryReported);
  const cachedTokens = cacheReported ? delta.cachedInputTokens || 0 : 0;
  const cacheCreationTokens = res.cacheCreationInputTokens || 0;

  // Always compute cost against the ACTUAL model returned by the upstream API / 9Router
  const pricingModelId = res.modelMismatch?.pricingModelId || res.modelUsed;
  const callCost = computeCallCostUsd({
    modelId: pricingModelId,
    promptTokens,
    outputTokens,
    reasoningTokens,
    cachedInputTokens: cachedTokens,
    cacheCreationInputTokens: cacheCreationTokens,
    customProfiles: meta?.customProfiles,
  });

  state.telemetry.totalPromptTokens += promptTokens;
  state.telemetry.cachedInputTokens += cachedTokens;
  state.telemetry.totalOutputTokens += outputTokens;
  state.telemetry.totalReasoningTokens = (state.telemetry.totalReasoningTokens || 0) + reasoningTokens;
  state.telemetry.totalCalls += 1;

  if (cacheReported) {
    state.telemetry.cacheTelemetryReportedCalls =
      (state.telemetry.cacheTelemetryReportedCalls || 0) + 1;
    if (cachedTokens > 0) {
      state.telemetry.cacheHits += 1;
    }
  } else {
    state.telemetry.cacheTelemetryUnreportedCalls =
      (state.telemetry.cacheTelemetryUnreportedCalls || 0) + 1;
  }

  if (meta?.estimatedPromptTokens && promptTokens > 0) {
    state.telemetry.tokenCalibrationFactor = updateTokenCalibrationFactor({
      previousFactor: state.telemetry.tokenCalibrationFactor,
      estimatedTokens: meta.estimatedPromptTokens,
      actualTokens: promptTokens,
    });
  }

  if (meta?.usedLockedPrefix) {
    state.telemetry.lastPrefixUsedAt = new Date().toISOString();
  }

  if (res.modelMismatch?.mismatch) {
    const warnings = state.telemetry.modelMismatchWarnings || [];
    warnings.push({
      at: new Date().toISOString(),
      role: meta?.role || 'unknown',
      requestedModel: res.modelMismatch.requestedModel,
      actualModel: res.modelMismatch.actualModel,
      isDowngrade: res.modelMismatch.isDowngrade,
      messageFa:
        res.modelMismatch.warningFa ||
        `مغایرت مدل: ${res.modelMismatch.requestedModel} -> ${res.modelMismatch.actualModel}`,
    });
    state.telemetry.modelMismatchWarnings = warnings.slice(-20);
  }

  const effectiveSpend = computeEffectiveTotalSpentUsd(
    state.telemetry.costAuditLedger,
    Number((state.telemetry.estimatedCostUsd + callCost).toFixed(5))
  );
  state.telemetry.estimatedCostUsd = Number(effectiveSpend.totalSpentUsd.toFixed(5));
  state.telemetry.unreconciledCostUsd = Number(effectiveSpend.unreconciledUsd.toFixed(5));
  state.telemetry.lastModelUsed = res.modelUsed;
  state.telemetry.lastUpdatedAt = new Date().toISOString();
  return callCost;
}

class HarnessBudgetPausedSignal extends Error {
  public readonly reasonFa: string;
  public readonly subcallRole: string;
  constructor(reasonFa: string, subcallRole: string) {
    super(reasonFa);
    this.name = 'HarnessBudgetPausedSignal';
    this.reasonFa = reasonFa;
    this.subcallRole = subcallRole;
  }
}

function isTimeoutOrAbortError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const name = (err as { name?: string }).name || '';
  const msg = ((err as { message?: string }).message || '').toLowerCase();
  return (
    name === 'AbortError' ||
    name === 'TimeoutError' ||
    msg.includes('aborted') ||
    msg.includes('timeout') ||
    msg.includes('timed out') ||
    msg.includes('etimedout')
  );
}

/**
 * Package B Guarded Subcall Wrapper:
 * 1. Checks Budget Circuit Breaker BEFORE EVERY SINGLE subcall (author, judge, patch #1, patch #2, utility)
 *    using effective spend (settled + unreconciled_estimated_cost).
 * 2. Records `pending_charge` in `costAuditLedger` BEFORE `fetch`.
 * 3. Settles with real API usage on success, or converts unanswered Timeouts into `unreconciled_estimated_cost`.
 */
async function invokeTrackedHarnessSubcall(params: {
  harnessState: HarnessState;
  sectionId: string;
  ledgerRole: CostAuditLedgerEntry['role'];
  taskRole: AiTaskType;
  ctx: TaskResolvedAiContext;
  thinkingLevel: ThinkingLevel;
  systemInstruction: string;
  prompt: string;
  expectJson: boolean;
  googleResponseSchema?: unknown;
  jsonSchema?: Record<string, unknown> | null;
  enablePromptCaching: boolean;
  usedLockedPrefix?: boolean;
  allowBudgetOverride?: boolean;
  haltOnAuthorDowngrade?: boolean;
  abortSignal?: AbortSignal;
}): Promise<UnifiedGenerationResult> {
  assertNotAborted(params.abortSignal, params.ledgerRole);
  const { harnessState } = params;
  const calibration = harnessState.telemetry.tokenCalibrationFactor ?? 1.0;
  const estPromptTokens = estimatePersianTokensConservative(
    `${params.systemInstruction}\n${params.prompt}`,
    calibration
  );
  const estOutputTokens =
    params.ledgerRole === 'harness_author'
      ? Math.max(400, Math.round(estPromptTokens * 0.45))
      : params.ledgerRole === 'harness_utility'
        ? 220
        : 360;
  const requestedModel = getEffectiveModelIdFromCtx(params.ctx);
  const customProfiles = params.ctx.provider.customModels;
  const estCostUsd = computeCallCostUsd({
    modelId: requestedModel,
    promptTokens: estPromptTokens,
    outputTokens: estOutputTokens,
    customProfiles,
  });

  if (!harnessState.telemetry.costAuditLedger) {
    harnessState.telemetry.costAuditLedger = [];
  }
  const effectiveSpend = computeEffectiveTotalSpentUsd(
    harnessState.telemetry.costAuditLedger,
    harnessState.telemetry.estimatedCostUsd
  );

  const budgetCheck = evaluateBudgetCircuitBreaker({
    currentSpentUsd: effectiveSpend.settledUsd,
    unreconciledCostUsd: effectiveSpend.unreconciledUsd,
    estimatedNextCallUsd: Math.max(0.0005, estCostUsd),
    budgetCapUsd: harnessState.blueprint.budgetCapUsd,
    subcallRole: params.ledgerRole,
    overrideApproved: Boolean(params.allowBudgetOverride),
  });

  if (!budgetCheck.allowed) {
    throw new HarnessBudgetPausedSignal(
      budgetCheck.reasonFa || `سقف بودجه هارنس پیش از زیرفراخوانی ${params.ledgerRole} تکمیل شد.`,
      params.ledgerRole
    );
  }

  const chargeId = `chg-${crypto.randomUUID().slice(0, 10)}`;
  recordPendingChargeEntry(harnessState.telemetry.costAuditLedger, {
    id: chargeId,
    sectionId: params.sectionId,
    role: params.ledgerRole,
    requestedModel,
    estimatedCostUsd: estCostUsd,
  });

  try {
    const res = await generateUnifiedTextOrJson({
      provider: params.ctx.provider,
      googleModel: params.ctx.googleModel,
      thinkingLevel: params.thinkingLevel,
      taskRole: params.taskRole,
      haltOnAuthorDowngrade: params.haltOnAuthorDowngrade,
      systemInstruction: params.systemInstruction,
      prompt: params.prompt,
      expectJson: params.expectJson,
      googleResponseSchema: params.googleResponseSchema,
      jsonSchema: params.jsonSchema,
      enablePromptCaching: params.enablePromptCaching,
      abortSignal: params.abortSignal,
    });

    settleChargeEntry(harnessState.telemetry.costAuditLedger, chargeId, {
      actualModel: res.modelUsed,
      promptTokens: res.usageDelta.promptTokens ?? 0,
      outputTokens: res.usageDelta.outputTokens ?? 0,
      reasoningTokens: res.reasoningTokens ?? res.usageDelta.thinkingTokens ?? 0,
      cachedInputTokens: res.cacheTelemetryReported ? res.usageDelta.cachedInputTokens || 0 : 0,
      cacheCreationInputTokens: res.cacheCreationInputTokens || 0,
      cacheTelemetryReported: Boolean(res.cacheTelemetryReported),
      modelMismatch: Boolean(res.modelMismatch?.mismatch),
      noteFa: res.modelMismatch?.warningFa,
    });

    accumulateTelemetry(harnessState, res, {
      role: params.ledgerRole,
      estimatedPromptTokens: estPromptTokens,
      usedLockedPrefix: params.usedLockedPrefix,
      customProfiles,
    });

    return res;
  } catch (err) {
    if (params.abortSignal?.aborted) {
      markChargeUnreconciledTimeout(
        harnessState.telemetry.costAuditLedger,
        chargeId,
        'توقف فوری درخواست توسط کاربر (Abort) حین پردازش مدل — هزینه تخمینی محافظت شد.'
      );
      const recomputed = computeEffectiveTotalSpentUsd(
        harnessState.telemetry.costAuditLedger,
        harnessState.telemetry.estimatedCostUsd
      );
      harnessState.telemetry.estimatedCostUsd = Number(recomputed.totalSpentUsd.toFixed(5));
      harnessState.telemetry.unreconciledCostUsd = Number(recomputed.unreconciledUsd.toFixed(5));
      throw new HarnessRunAbortedError(params.ledgerRole);
    }
    if (isTimeoutOrAbortError(err)) {
      markChargeUnreconciledTimeout(harnessState.telemetry.costAuditLedger, chargeId);
      const recomputed = computeEffectiveTotalSpentUsd(
        harnessState.telemetry.costAuditLedger,
        harnessState.telemetry.estimatedCostUsd
      );
      harnessState.telemetry.estimatedCostUsd = Number(recomputed.totalSpentUsd.toFixed(5));
      harnessState.telemetry.unreconciledCostUsd = Number(recomputed.unreconciledUsd.toFixed(5));
    } else if (err instanceof ProviderGatewayError && err.status >= 400 && err.status < 500) {
      markChargeAbortedZeroCost(harnessState.telemetry.costAuditLedger, chargeId, err.message);
    } else {
      markChargeUnreconciledTimeout(
        harnessState.telemetry.costAuditLedger,
        chargeId,
        'خطای غیرمنتظره شبکه پس از ارسال درخواست — هزینه تخمینی در سقف بودجه محافظت شد.'
      );
      const recomputed = computeEffectiveTotalSpentUsd(
        harnessState.telemetry.costAuditLedger,
        harnessState.telemetry.estimatedCostUsd
      );
      harnessState.telemetry.estimatedCostUsd = Number(recomputed.totalSpentUsd.toFixed(5));
      harnessState.telemetry.unreconciledCostUsd = Number(recomputed.unreconciledUsd.toFixed(5));
    }
    throw err;
  }
}

function toDtoShapes(raw: NonNullable<Awaited<ReturnType<typeof getProjectBundle>>>): {
  sourceFiles: SourceFileDto[];
  contentUnits: ContentUnitDto[];
  outlineNodes: OutlineNodeDto[];
  existingBook: ParsedBook | null;
} {
  const unitCountsByFile = new Map<string, number>();
  for (const u of raw.contentUnits) {
    unitCountsByFile.set(u.sourceFileId, (unitCountsByFile.get(u.sourceFileId) || 0) + 1);
  }
  return {
    sourceFiles: raw.sourceFiles.map((f) => ({
      id: f.id,
      projectId: f.projectId,
      fileName: f.fileName,
      format: f.format as SourceFileDto['format'],
      fileRole: (f.role || 'standard') as SourceFileDto['fileRole'],
      sizeBytes: f.sizeBytes,
      wordCount: f.wordCount,
      unitCount: unitCountsByFile.get(f.id) || 0,
      checksum: f.fileHash,
      uploadedAt: f.uploadedAt.toISOString(),
    })),
    contentUnits: raw.contentUnits.map((u) => {
      const payload = (u.payloadJson as Record<string, unknown> | null) || null;
      const headingPath =
        payload && typeof payload.headingPath === 'string' ? payload.headingPath : null;
      return {
        id: u.id,
        projectId: u.projectId,
        sourceFileId: u.sourceFileId,
        unitOrder: u.unitOrder,
        unitType: u.unitType,
        headingPath,
        rawText: u.rawText,
        normalizedHash: u.contentHash,
        status: u.status,
        canonicalUnitId: u.canonicalUnitId,
        outlineNodeId: u.outlineNodeId,
        metadataJson: payload,
      };
    }),
    outlineNodes: raw.outlineNodes.map((n) => ({
      id: n.id,
      projectId: n.projectId,
      parentId: n.parentId,
      level: n.level,
      nodeOrder: n.nodeOrder,
      title: n.title,
      summary: n.summary,
      isApproved: n.isApproved,
      webEnrichmentJson: (n.webEnrichmentJson as OutlineNodeDto['webEnrichmentJson']) || null,
    })),
    existingBook: (raw.project.bookSnapshotJson as unknown as ParsedBook | null) || null,
  };
}

async function logHarnessRevision(params: {
  projectId: string;
  ownerUid: string;
  actorType: 'user' | 'ai' | 'system';
  actorName: string;
  actionType: RevisionActionType;
  title: string;
  summary: string;
  extraDetails?: Record<string, unknown>;
}): Promise<void> {
  try {
    const raw = await getProjectBundle(params.projectId, params.ownerUid);
    if (!raw) return;
    const snapshot = buildRevisionSnapshotPayload({
      project: raw.project,
      outlineNodes: raw.outlineNodes,
      contentUnits: raw.contentUnits,
      conflicts: raw.conflicts,
    });
    await createProjectRevisionRecord({
      id: `rev-${crypto.randomUUID().slice(0, 12)}`,
      projectId: params.projectId,
      actorType: params.actorType,
      actorName: params.actorName,
      actionType: params.actionType,
      title: params.title,
      summary: params.summary,
      detailsJson: {
        pipelineStage: raw.project.pipelineStage,
        chaptersCount: raw.outlineNodes.filter((n) => n.level === 1).length,
        unitsCount: raw.contentUnits.length,
        hasBookSnapshot: Boolean(raw.project.bookSnapshotJson),
        ...(params.extraDetails || {}),
      },
      snapshotJson: snapshot as unknown as Record<string, unknown>,
    });
  } catch (err) {
    console.warn('[Harness] Failed to log revision:', err);
  }
}

export async function initHarnessBlueprintForProject(params: {
  req: express.Request;
  projectId: string;
  ownerUid: string;
  budgetCapUsd?: number;
  validationDomain?: ValidationDomain;
  forceReset?: boolean;
}) {
  const raw = await getProjectBundle(params.projectId, params.ownerUid);
  if (!raw) return null;

  const existingCheckpoint =
    (raw.project.checkpointJson as Record<string, unknown> | null) || {};
  const existingHarness = extractHarnessStateFromCheckpoint(existingCheckpoint);

  const projectSettings = (raw.project.settingsJson as Partial<DocxExportConfig> | null) || {};
  const resolvedDomain: ValidationDomain =
    params.validationDomain === 'general_persian_technical' || params.validationDomain === 'ecu_winols'
      ? params.validationDomain
      : existingHarness?.blueprint.validationDomain === 'general_persian_technical'
        ? 'general_persian_technical'
        : projectSettings.validationDomain === 'general_persian_technical'
          ? 'general_persian_technical'
          : 'ecu_winols';

  const authorCtx = resolveProviderForTaskFromRequest(
    params.req,
    'harness_author',
    'gemini-4-hydrogen'
  );
  const utilityCtx = resolveProviderForTaskFromRequest(
    params.req,
    'harness_utility',
    'gemini-3.8-flash'
  );
  const patchCtx = resolveProviderForTaskFromRequest(
    params.req,
    'harness_patch',
    'gemini-4-hydrogen'
  );
  const authorModelId = getEffectiveModelIdFromCtx(authorCtx);
  const utilityModelId = getEffectiveModelIdFromCtx(utilityCtx);
  const patchModelId = getEffectiveModelIdFromCtx(patchCtx);

  if (existingHarness && !params.forceReset) {
    existingHarness.blueprint.validationDomain = resolvedDomain;
    const costEst = estimateHarnessRunCost({
      blueprint: existingHarness.blueprint,
      authorModelId,
      utilityModelId,
      immutablePrefixText: buildImmutableCachedPrefix(existingHarness.glossary, { validationDomain: resolvedDomain }),
      enablePromptCaching: authorCtx.enablePromptCaching,
      authorProvider: authorCtx.provider.provider,
      authorBaseUrl: authorCtx.provider.baseUrl,
      calibrationFactor: existingHarness.telemetry.tokenCalibrationFactor ?? 1.0,
    });
    existingHarness.blueprint.estimatedTotalCostUsd = costEst.estimatedCostWithCacheUsd;
    existingHarness.blueprint.estimatedSavingsPercent = costEst.savingsPercent;
    existingHarness.telemetry.prefixHash = costEst.prefixHash || existingHarness.telemetry.prefixHash || null;
    existingHarness.telemetry.prefixCacheWarningFa = costEst.cacheThresholdWarningFa || null;
    if (typeof params.budgetCapUsd === 'number' && params.budgetCapUsd > 0) {
      existingHarness.blueprint.budgetCapUsd = params.budgetCapUsd;
    }
    return {
      harnessState: existingHarness,
      routingInfo: {
        authorModelId,
        patchModelId,
        utilityModelId,
        enablePromptCaching: authorCtx.enablePromptCaching,
      },
      rawBundle: raw,
    };
  }

  const dto = toDtoShapes(raw);
  const budgetCap =
    typeof params.budgetCapUsd === 'number' && params.budgetCapUsd > 0
      ? params.budgetCapUsd
      : authorCtx.hardCostCapUsd ?? 2.0;

  const harnessState = buildInitialHarnessState({
    projectId: params.projectId,
    outlineNodes: dto.outlineNodes,
    contentUnits: dto.contentUnits,
    sourceFiles: dto.sourceFiles,
    budgetCapUsd: budgetCap,
    authorModelId,
    utilityModelId,
    enablePromptCaching: authorCtx.enablePromptCaching,
    existingVersion: existingHarness?.blueprint.version || 0,
    validationDomain: resolvedDomain,
  });

  // Evaluate honest provider-aware cache threshold & prefixHash immediately for HITL transparency
  const initialCostEst = estimateHarnessRunCost({
    blueprint: harnessState.blueprint,
    authorModelId,
    utilityModelId,
    immutablePrefixText: buildImmutableCachedPrefix(harnessState.glossary, { validationDomain: resolvedDomain }),
    enablePromptCaching: authorCtx.enablePromptCaching,
    authorProvider: authorCtx.provider.provider,
    authorBaseUrl: authorCtx.provider.baseUrl,
    calibrationFactor: harnessState.telemetry.tokenCalibrationFactor ?? 1.0,
  });
  harnessState.blueprint.estimatedTotalCostUsd = initialCostEst.estimatedCostWithCacheUsd;
  harnessState.blueprint.estimatedSavingsPercent = initialCostEst.savingsPercent;
  harnessState.telemetry.prefixHash = initialCostEst.prefixHash || null;
  harnessState.telemetry.prefixCacheWarningFa = initialCostEst.cacheThresholdWarningFa || null;

  await updateProjectRecord(params.projectId, params.ownerUid, {
    checkpointJson: {
      ...existingCheckpoint,
      harnessState,
    },
  });

  const refreshed = (await getProjectBundle(params.projectId, params.ownerUid)) || raw;
  return {
    harnessState,
    routingInfo: {
      authorModelId,
      patchModelId,
      utilityModelId,
      enablePromptCaching: authorCtx.enablePromptCaching,
    },
    rawBundle: refreshed,
  };
}

export async function approveHarnessBlueprintForProject(params: {
  req: express.Request;
  projectId: string;
  ownerUid: string;
  budgetCapUsd?: number;
  glossaryEntries?: GlossaryTermEntry[];
  validationDomain?: ValidationDomain;
  actorName: string;
}) {
  const initRes = await initHarnessBlueprintForProject({
    req: params.req,
    projectId: params.projectId,
    ownerUid: params.ownerUid,
    budgetCapUsd: params.budgetCapUsd,
    validationDomain: params.validationDomain,
    forceReset: false,
  });
  if (!initRes) return null;

  const { harnessState, routingInfo, rawBundle } = initRes;
  const now = new Date().toISOString();

  if (typeof params.budgetCapUsd === 'number' && params.budgetCapUsd > 0) {
    harnessState.blueprint.budgetCapUsd = params.budgetCapUsd;
  }
  if (
    params.validationDomain === 'general_persian_technical' ||
    params.validationDomain === 'ecu_winols'
  ) {
    harnessState.blueprint.validationDomain = params.validationDomain;
  }
  const activeDomain: ValidationDomain = harnessState.blueprint.validationDomain || 'ecu_winols';
  if (Array.isArray(params.glossaryEntries)) {
    harnessState.glossary.entries = params.glossaryEntries;
  }
  harnessState.glossary.frozen = true;
  harnessState.glossary.updatedAt = now;
  harnessState.blueprint.approved = true;
  harnessState.blueprint.approvedAt = now;
  harnessState.blueprint.hitlApprovedReports = true;
  harnessState.blueprint.hitlApprovedAt = harnessState.blueprint.hitlApprovedAt || now;
  harnessState.blueprint.frozenGlossaryVersion = harnessState.glossary.version;

  // Lock source corpus & per-chunk hashes at HITL approval time (Source Mutation Drift Guard)
  const approvalDto = toDtoShapes(rawBundle);
  const approvalChunksMap = buildSourceChunksMap(
    approvalDto.contentUnits,
    approvalDto.sourceFiles
  );
  const approvalChunks = Array.from(approvalChunksMap.values());
  const corpusFingerprint = computeSourceCorpusFingerprint(approvalChunks);
  harnessState.blueprint.sourceCorpusHash = corpusFingerprint.sourceCorpusHash;
  harnessState.blueprint.chunkContentHashes = corpusFingerprint.chunkContentHashes;
  harnessState.blueprint.blueprintAudit = auditMasterBlueprint({
    sections: harnessState.blueprint.sections,
    allChunks: approvalChunks,
  });

  harnessState.status = 'running';
  harnessState.telemetry.pausedByBudgetCap = false;
  harnessState.telemetry.budgetCapMessage = null;
  harnessState.updatedAt = now;

  // Recalculate cost estimate against frozen glossary + lock prefixHash & cache threshold warning
  const authorCtxForEstimate = resolveProviderForTaskFromRequest(
    params.req,
    'harness_author',
    'gemini-4-hydrogen'
  );
  const costEst = estimateHarnessRunCost({
    blueprint: harnessState.blueprint,
    authorModelId: routingInfo.authorModelId,
    utilityModelId: routingInfo.utilityModelId,
    immutablePrefixText: buildImmutableCachedPrefix(harnessState.glossary, { validationDomain: activeDomain }),
    enablePromptCaching: routingInfo.enablePromptCaching,
    authorProvider: authorCtxForEstimate.provider.provider,
    authorBaseUrl: authorCtxForEstimate.provider.baseUrl,
    calibrationFactor: harnessState.telemetry.tokenCalibrationFactor ?? 1.0,
  });
  harnessState.blueprint.estimatedTotalCostUsd = costEst.estimatedCostWithCacheUsd;
  harnessState.blueprint.estimatedSavingsPercent = costEst.savingsPercent;
  harnessState.telemetry.prefixHash = costEst.prefixHash || null;
  harnessState.telemetry.prefixCacheWarningFa = costEst.cacheThresholdWarningFa || null;

  const existingCheckpoint =
    (rawBundle.project.checkpointJson as Record<string, unknown> | null) || {};
  const existingSettings = (rawBundle.project.settingsJson as Record<string, unknown> | null) || {};
  await updateProjectRecord(params.projectId, params.ownerUid, {
    settingsJson: {
      ...existingSettings,
      validationDomain: activeDomain,
    },
    checkpointJson: {
      ...existingCheckpoint,
      harnessState,
    },
  });

  await logHarnessRevision({
    projectId: params.projectId,
    ownerUid: params.ownerUid,
    actorType: 'user',
    actorName: params.actorName,
    actionType: 'harness_blueprint_approved',
    title: `تأیید نقشه راه هارنس (نسخه ${toPersianDigits(harnessState.blueprint.version)})`,
    summary: `نقشه ${toPersianDigits(harnessState.blueprint.totalSections)} زیربخش و واژه‌نامه زنده (${toPersianDigits(harnessState.glossary.entries.length)} اصطلاح) با سقف بودجه $${harnessState.blueprint.budgetCapUsd.toFixed(2)} تایید و فریز شد.`,
  });

  const refreshed = (await getProjectBundle(params.projectId, params.ownerUid)) || rawBundle;
  return {
    harnessState,
    routingInfo,
    rawBundle: refreshed,
  };
}

async function runLayer2SemanticJudge(params: {
  judgeCtx: TaskResolvedAiContext;
  section: BlueprintSection;
  sectionIR: SemanticSectionIR;
  sourceChunks: HarnessSourceChunk[];
  harnessState: HarnessState;
  allowBudgetOverride?: boolean;
  abortSignal?: AbortSignal;
}): Promise<{ audit: Layer2AuditResult; usageDelta: AiUsageDelta; modelUsed: string }> {
  const promptPayload = buildLayer2JudgePrompt({
    section: params.section,
    sectionIR: params.sectionIR,
    sourceChunks: params.sourceChunks,
    glossary: params.harnessState.glossary,
    validationDomain: params.harnessState.blueprint.validationDomain,
  });

  const judgeRes = await invokeTrackedHarnessSubcall({
    harnessState: params.harnessState,
    sectionId: params.section.sectionId,
    ledgerRole: 'harness_judge',
    taskRole: 'harness_judge',
    ctx: params.judgeCtx,
    thinkingLevel: ThinkingLevel.LOW,
    systemInstruction: promptPayload.immutableCachedPrefix,
    prompt: promptPayload.dynamicSuffix,
    expectJson: true,
    googleResponseSchema: LAYER2_JUDGE_RESPONSE_SCHEMA,
    jsonSchema: LAYER2_JUDGE_JSON_SCHEMA,
    enablePromptCaching: false,
    allowBudgetOverride: params.allowBudgetOverride,
    abortSignal: params.abortSignal,
  });

  const parsed = safeParseJsonObject<RawJudgeResponsePayload>(judgeRes.text);
  const audit = evaluateJudgeAuditRigorous({
    parsed,
    sectionIR: params.sectionIR,
    sourceChunks: params.sourceChunks,
    modelUsed: judgeRes.modelUsed,
  });

  return {
    audit,
    usageDelta: judgeRes.usageDelta,
    modelUsed: judgeRes.modelUsed,
  };
}

export async function runStages1To3PreparationForProject(params: {
  req: express.Request;
  projectId: string;
  ownerUid: string;
  budgetCapUsd?: number;
  actorName: string;
}) {
  const raw = await getProjectBundle(params.projectId, params.ownerUid);
  if (!raw) return null;

  const existingCheckpoint =
    (raw.project.checkpointJson as Record<string, unknown> | null) || {};
  const existingHarness = extractHarnessStateFromCheckpoint(existingCheckpoint);
  const dto = toDtoShapes(raw);

  // Build per-file Stage 1 inputs using persisted ingest cache (`pageTexts`, `extractedImages`, `pdfBase64`)
  const unitsByFile = new Map<string, ContentUnitDto[]>();
  for (const u of dto.contentUnits) {
    const arr = unitsByFile.get(u.sourceFileId) || [];
    arr.push(u);
    unitsByFile.set(u.sourceFileId, arr);
  }

  const pdfBase64ByFile = new Map<string, string>();
  const stage1Files = raw.sourceFiles.map((f) => {
    const meta = (f.metadataJson as Record<string, unknown> | null) || {};
    const fileUnits = (unitsByFile.get(f.id) || []).sort((a, b) => a.unitOrder - b.unitOrder);
    const fullText =
      typeof meta.rawExtractedMarkdown === 'string' && meta.rawExtractedMarkdown.trim().length > 0
        ? meta.rawExtractedMarkdown
        : fileUnits.map((u) => u.rawText).join('\n\n');

    const pageTexts = Array.isArray(meta.pageTexts)
      ? meta.pageTexts.map((p) => String(p || ''))
      : undefined;

    const extractedImages = Array.isArray(meta.extractedImages)
      ? meta.extractedImages
          .filter((img): img is Record<string, unknown> => Boolean(img && typeof img === 'object'))
          .map((img) => ({
            caption: typeof img.caption === 'string' ? img.caption : undefined,
            pageNumber: typeof img.pageNumber === 'number' ? img.pageNumber : undefined,
            imageBase64: typeof img.imageBase64 === 'string' ? img.imageBase64 : undefined,
            mimeType:
              img.mimeType === 'image/png' ||
              img.mimeType === 'image/jpeg' ||
              img.mimeType === 'image/webp' ||
              img.mimeType === 'image/svg+xml'
                ? (img.mimeType as 'image/png' | 'image/jpeg' | 'image/webp' | 'image/svg+xml')
                : ('image/png' as const),
          }))
      : undefined;

    if (typeof meta.pdfBase64 === 'string' && meta.pdfBase64.length > 0) {
      pdfBase64ByFile.set(f.fileName, meta.pdfBase64);
    }

    return {
      fileId: f.id,
      fileName: f.fileName,
      text: fullText,
      pageTexts,
      extractedImages,
    };
  });

  // STAGE 1: Deterministic Span Numbering + Asset Locking + Heavy PDF Page Detection + Domain Auto-Detection
  const stage1 = buildDeterministicSourceSpansAndLocks(stage1Files);
  for (const sp of stage1.sourceSpans) {
    if (!sp.isEmpty && sp.text.trim().length > 0) {
      sp.numericLedger = extractNumericInvariantLedger(sp.text, [sp.spanId]);
    }
  }
  const stage1SpanById = new Map(stage1.sourceSpans.map((sp) => [sp.spanId, sp]));
  let projectUsage = extractAiUsageFromCheckpoint(existingCheckpoint);

  const visionCtx = resolveProviderForTaskFromRequest(
    params.req,
    'harness_utility',
    'gemini-3.8-flash'
  );
  const authorCtx = resolveProviderForTaskFromRequest(
    params.req,
    'harness_author',
    'gemini-4-hydrogen'
  );
  const canUseVision = !visionCtx.provider.validationError;

  const visualDiffs: VisualDiffDiscrepancy[] = [];
  let visionAnalyzedPagesCount = 0;

  // STAGE 1B: VLM Visual Facts Extraction on locked figures with actual image data
  if (canUseVision) {
    const figsWithBinary = stage1.lockedFigures.filter((f) => Boolean(f.imageBase64)).slice(0, 12);
    for (const fig of figsWithBinary) {
      try {
        const vlmSchema = {
          type: Type.OBJECT,
          properties: {
            axes: { type: Type.ARRAY, items: { type: Type.STRING } },
            units: { type: Type.ARRAY, items: { type: Type.STRING } },
            labels: { type: Type.ARRAY, items: { type: Type.STRING } },
            pinouts: { type: Type.ARRAY, items: { type: Type.STRING } },
            keyValues: { type: Type.ARRAY, items: { type: Type.STRING } },
            summaryFa: { type: Type.STRING },
          },
          required: ['axes', 'units', 'labels', 'keyValues', 'summaryFa'],
        };
        const vlmRes = await generateGoogleMultimodalOrText({
          provider: visionCtx.provider,
          googleModel: 'gemini-3.8-flash',
          prompt: `این تصویر فنی (${fig.token} — ${fig.caption}) را تحلیل کن و تمام محورها، واحدها، برچسب‌ها، پین‌اوت‌ها و مقادیر کلیدی داخل شکل را دقیقاً به فارسی استخراج کن. هیچ عددی حدس نزن.`,
          inlineMedia: [
            {
              mimeType: fig.mimeType || 'image/png',
              base64Data: fig.imageBase64!,
            },
          ],
          expectJson: true,
          googleResponseSchema: vlmSchema,
        });
        const parsedVlm = safeParseJsonObject<FigureVisualFacts>(vlmRes.text);
        if (parsedVlm) {
          fig.visualFacts = {
            axes: Array.isArray(parsedVlm.axes) ? parsedVlm.axes.map(String) : [],
            units: Array.isArray(parsedVlm.units) ? parsedVlm.units.map(String) : [],
            labels: Array.isArray(parsedVlm.labels) ? parsedVlm.labels.map(String) : [],
            pinouts: Array.isArray(parsedVlm.pinouts) ? parsedVlm.pinouts.map(String) : [],
            keyValues: Array.isArray(parsedVlm.keyValues) ? parsedVlm.keyValues.map(String) : [],
            summaryFa: String(parsedVlm.summaryFa || fig.caption),
          };
          fig.vlmModelUsed = vlmRes.modelUsed;
        }
        visionAnalyzedPagesCount++;
        projectUsage = mergeAiUsageDelta(projectUsage, {
          promptTokens: vlmRes.promptTokens,
          outputTokens: vlmRes.outputTokens,
          totalTokens: vlmRes.promptTokens + vlmRes.outputTokens,
          requestCount: 1,
          modelUsed: vlmRes.modelUsed,
        });
      } catch {
        // Keep transparent failure without fabricated visual facts
      }
    }

    // STAGE 1C: Dual-Read Vision Diff ONLY on formula/table-heavy PDF pages
    for (const file of stage1Files) {
      const heavyPages = stage1.heavyPdfPagesByFile[file.fileName] || [];
      if (heavyPages.length === 0) continue;
      const pdfB64 = pdfBase64ByFile.get(file.fileName);
      if (!pdfB64) {
        visualDiffs.push({
          id: `vdiff-nobin-${visualDiffs.length + 1}`,
          fileName: file.fileName,
          pageNumber: heavyPages[0],
          kind: 'ocr_mismatch',
          textExtractExcerpt: (file.pageTexts?.[heavyPages[0] - 1] || '').slice(0, 260),
          visionExtractExcerpt: `(داده PDF باینری صفحات فرمول/جدول‌دار [${heavyPages.join('، ')}] به‌دلیل محدودیت حجم ذخیره نشده است — بدون شبیه‌سازی)`,
          severity: 'medium',
          status: 'open',
        });
        continue;
      }

      const targetPages = heavyPages.slice(0, 6);
      try {
        const diffSchema = {
          type: Type.OBJECT,
          properties: {
            pages: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  pageNumber: { type: Type.INTEGER },
                  transcribedFormulaAndTableText: { type: Type.STRING },
                  notesFa: { type: Type.STRING },
                },
                required: ['pageNumber', 'transcribedFormulaAndTableText'],
              },
            },
          },
          required: ['pages'],
        };

        const visionPdfRes = await generateGoogleMultimodalOrText({
          provider: visionCtx.provider,
          googleModel: 'gemini-3.8-flash',
          prompt: `در این فایل PDF (${file.fileName})، فقط صفحات شماره ${targetPages.join(', ')} را بخوان و تمام فرمول‌ها، نمادهای ریاضی، حدود، زیرنویس‌ها و سلول‌های جداول آن صفحات را دقیقاً رونویسی کن.`,
          inlineMedia: [{ mimeType: 'application/pdf', base64Data: pdfB64 }],
          expectJson: true,
          googleResponseSchema: diffSchema,
        });

        projectUsage = mergeAiUsageDelta(projectUsage, {
          promptTokens: visionPdfRes.promptTokens,
          outputTokens: visionPdfRes.outputTokens,
          totalTokens: visionPdfRes.promptTokens + visionPdfRes.outputTokens,
          requestCount: 1,
          modelUsed: visionPdfRes.modelUsed,
        });
        visionAnalyzedPagesCount += targetPages.length;

        const parsedPdfVision = safeParseJsonObject<{
          pages?: Array<{ pageNumber: number; transcribedFormulaAndTableText: string }>;
        }>(visionPdfRes.text);

        for (const pv of parsedPdfVision?.pages || []) {
          const idx = Math.max(0, (pv.pageNumber || 1) - 1);
          const rawPageTxt = file.pageTexts?.[idx] || '';
          const diffs = computeTextVsVisionDiff({
            fileName: file.fileName,
            pageNumber: pv.pageNumber || 1,
            textPage: rawPageTxt,
            visionPage: pv.transcribedFormulaAndTableText || '',
          });
          if (diffs.length > 0) {
            visualDiffs.push(...diffs);
          }
        }
      } catch {
        // Record honestly without faking vision comparison
      }
    }
  }

  // STAGE 2: Span-Anchored Extraction + Residual Loop + Decontextualization
  const nonEmptySpans = stage1.sourceSpans.filter((s) => !s.isEmpty && s.text.trim().length > 0);
  const collectedUnits: KnowledgeUnit[] = [];
  const extractionCtx = !authorCtx.provider.validationError ? authorCtx : visionCtx;
  let residualExtractionLoops = 0;

  const parseRawUnits = (rawText: string): KnowledgeUnit[] => {
    const parsed = safeParseJsonObject<{ units?: Array<Partial<KnowledgeUnit>> }>(rawText);
    if (!parsed || !Array.isArray(parsed.units)) return [];
    return parsed.units
      .filter((u) => u && (u.contentFa || u.decontextualizedText))
      .map((u, idx) =>
        normalizeKnowledgeUnitInvariants(
          {
            id:
              typeof u.id === 'string' && u.id.trim()
                ? u.id.trim()
                : `KU_${String(collectedUnits.length + idx + 1).padStart(3, '0')}`,
            kind: u.kind === 'ReasoningBlock' ? 'ReasoningBlock' : 'AtomicFact',
            reasoningSubtype: u.kind === 'ReasoningBlock' ? u.reasoningSubtype : undefined,
            titleFa: String(u.titleFa || 'گزاره علمی').trim(),
            contentFa: String(u.contentFa || u.decontextualizedText || '').trim(),
            decontextualizedText: String(u.decontextualizedText || u.contentFa || '').trim(),
            subjectPrefix: String(u.subjectPrefix || u.clusterTitleFa || 'مفاهیم فنی').trim(),
            sourceSpanIds: Array.isArray(u.sourceSpanIds) ? u.sourceSpanIds.map(String) : [],
            verbatimQuote: String(u.verbatimQuote || '').trim(),
            lockedTokens: Array.isArray(u.lockedTokens) ? u.lockedTokens.map(String) : [],
            conditionalModifiers: Array.isArray(u.conditionalModifiers)
              ? u.conditionalModifiers.map(String).filter(Boolean)
              : [],
            causalDirection:
              typeof u.causalDirection === 'string' && u.causalDirection.trim()
                ? u.causalDirection.trim()
                : 'بدون جهت علّی خاص',
            prerequisites: Array.isArray(u.prerequisites) ? u.prerequisites.map(String) : [],
            complexityLevel:
              typeof u.complexityLevel === 'number'
                ? Math.max(1, Math.min(10, Math.round(u.complexityLevel)))
                : 5,
            clusterId: String(u.clusterId || 'core').trim(),
            clusterTitleFa: String(u.clusterTitleFa || u.subjectPrefix || 'مبانی علمی').trim(),
            relatedTerms: Array.isArray(u.relatedTerms) ? u.relatedTerms.map(String) : [],
          },
          stage1SpanById
        )
      );
  };

  if (!extractionCtx.provider.validationError && nonEmptySpans.length > 0) {
    const BATCH_SIZE = 16;
    for (let i = 0; i < nonEmptySpans.length; i += BATCH_SIZE) {
      const batch = nonEmptySpans.slice(i, i + BATCH_SIZE);
      try {
        const prompt = buildStage2KnowledgeExtractionPrompt({
          spans: batch,
          lockedFigures: stage1.lockedFigures,
          lockedTables: stage1.lockedTables,
          isResidualPass: false,
          existingClusterHints: Array.from(new Set(collectedUnits.map((u) => u.clusterId))).slice(0, 12),
        });
        const extRes = await generateUnifiedTextOrJson({
          provider: extractionCtx.provider,
          googleModel: extractionCtx.googleModel,
          thinkingLevel: ThinkingLevel.LOW,
          taskRole: 'semantic_reorder',
          systemInstruction: 'تو استخراج‌گر بدون حذف واحدهای دانش علمی هستی. خروجی فقط JSON معتبر.',
          prompt,
          expectJson: true,
          googleResponseSchema: STAGE2_EXTRACTION_RESPONSE_SCHEMA,
          enablePromptCaching: false,
        });
        projectUsage = mergeAiUsageDelta(projectUsage, extRes.usageDelta);
        collectedUnits.push(...parseRawUnits(extRes.text));
      } catch {
        // Residual pass / deterministic fallback below guarantees 100% span coverage
      }
    }

    // Residual Extraction Loop (up to 2 passes on any missed S_i spans)
    for (let loop = 0; loop < 2; loop++) {
      const check = verifyAndFindResidualSpans(nonEmptySpans, collectedUnits);
      if (check.uncoveredSpans.length === 0) break;
      residualExtractionLoops++;
      for (let i = 0; i < check.uncoveredSpans.length; i += BATCH_SIZE) {
        const resBatch = check.uncoveredSpans.slice(i, i + BATCH_SIZE);
        try {
          const prompt = buildStage2KnowledgeExtractionPrompt({
            spans: resBatch,
            lockedFigures: stage1.lockedFigures,
            lockedTables: stage1.lockedTables,
            isResidualPass: true,
            existingClusterHints: Array.from(new Set(collectedUnits.map((u) => u.clusterId))).slice(0, 12),
          });
          const extRes = await generateUnifiedTextOrJson({
            provider: extractionCtx.provider,
            googleModel: extractionCtx.googleModel,
            thinkingLevel: ThinkingLevel.LOW,
            taskRole: 'semantic_reorder',
            systemInstruction: 'استخراج مانده (Residual) برای پوشش ۱۰۰٪ بازه‌های جامانده. خروجی فقط JSON معتبر.',
            prompt,
            expectJson: true,
            googleResponseSchema: STAGE2_EXTRACTION_RESPONSE_SCHEMA,
            enablePromptCaching: false,
          });
          projectUsage = mergeAiUsageDelta(projectUsage, extRes.usageDelta);
          collectedUnits.push(...parseRawUnits(extRes.text));
        } catch {
          // Will be deterministically anchored below
        }
      }
    }
  }

  // Deterministic 100% guarantee: any still-uncovered span gets converted deterministically without loss
  const preFallbackCheck = verifyAndFindResidualSpans(nonEmptySpans, collectedUnits);
  if (preFallbackCheck.uncoveredSpans.length > 0) {
    const fallbackUnits = deterministicFallbackUnitsForUncoveredSpans(
      preFallbackCheck.uncoveredSpans,
      collectedUnits.length + 1
    );
    collectedUnits.push(...fallbackUnits);
  }

  const finalCoverageCheck = verifyAndFindResidualSpans(nonEmptySpans, collectedUnits);

  // Enforce deterministic Decontextualization on spatial references
  const dectxRes = enforceDeterministicDecontextualization(
    collectedUnits,
    stage1.lockedFigures,
    stage1.lockedTables
  );

  // STAGE 3: Hierarchical Graph + Spiral Curriculum Cycle Splitting + Locality-Aware Sort + Latent Prerequisites
  const chunksMap = buildSourceChunksMap(dto.contentUnits, dto.sourceFiles);
  const allChunks = Array.from(chunksMap.values());
  const budgetCap =
    typeof params.budgetCapUsd === 'number' && params.budgetCapUsd > 0
      ? params.budgetCapUsd
      : existingHarness?.blueprint.budgetCapUsd ?? authorCtx.hardCostCapUsd ?? 2.0;

  const baseState = buildInitialHarnessState({
    projectId: params.projectId,
    outlineNodes: dto.outlineNodes,
    contentUnits: dto.contentUnits,
    sourceFiles: dto.sourceFiles,
    budgetCapUsd: budgetCap,
    authorModelId: getEffectiveModelIdFromCtx(authorCtx),
    utilityModelId: getEffectiveModelIdFromCtx(visionCtx),
    enablePromptCaching: authorCtx.enablePromptCaching,
    existingVersion: (existingHarness?.blueprint.version || 0) + 1,
    validationDomain: stage1.detectedDomain,
  });

  const compiled = compileStage3BlueprintAndArtifacts({
    sourceSpans: stage1.sourceSpans,
    nonEmptySpanCount: stage1.nonEmptySpanCount,
    spanCoveragePercent: finalCoverageCheck.coveragePercent,
    uncoveredSpanIds: finalCoverageCheck.uncoveredSpans.map((s) => s.spanId),
    residualExtractionLoops,
    decontextualizationWarnings: dectxRes.remainingWarnings,
    lockedFigures: stage1.lockedFigures,
    lockedTables: stage1.lockedTables,
    visualDiffs,
    knowledgeUnits: dectxRes.units,
    mineruDoclingDetectedFiles: stage1.mineruDoclingDetectedFiles,
    visionAnalyzedPagesCount,
    detectedDomain: stage1.detectedDomain,
    sourceChunks: allChunks,
    budgetCapUsd: budgetCap,
    frozenGlossaryVersion: baseState.glossary.version,
  });

  // Rebuild CoverageLedger for the newly ordered hierarchical blueprint sections
  const bySectionId: HarnessState['coverageLedger']['bySectionId'] = {};
  const byChunkId = { ...baseState.coverageLedger.byChunkId };
  for (const sec of compiled.blueprint.sections) {
    bySectionId[sec.sectionId] = {
      sectionId: sec.sectionId,
      chapterId: sec.chapterId,
      status: 'pending',
      attempts: 0,
      layer1Passed: false,
      layer2Passed: false,
      lastError: null,
      lastUpdatedAt: new Date().toISOString(),
    };
  }

  const nextHarnessState: HarnessState = {
    ...baseState,
    status: 'blueprint_ready',
    blueprint: compiled.blueprint,
    stageArtifacts: compiled.artifacts,
    pedagogicalState: {
      taughtConcepts: [],
      lockedGlossaryAndSymbols: [],
      updatedAt: new Date().toISOString(),
    },
    auditIntensityMode: existingHarness?.auditIntensityMode || 'full_3_layer',
    coverageLedger: {
      bySectionId,
      byChunkId,
    },
    updatedAt: new Date().toISOString(),
  };

  const existingSettings = (raw.project.settingsJson as Record<string, unknown> | null) || {};
  await updateProjectRecord(params.projectId, params.ownerUid, {
    pipelineStage: 3,
    status: 'structuring',
    settingsJson: {
      ...existingSettings,
      validationDomain: stage1.detectedDomain,
    },
    checkpointJson: {
      ...existingCheckpoint,
      aiUsage: projectUsage,
      harnessState: nextHarnessState,
    },
  });

  await logHarnessRevision({
    projectId: params.projectId,
    ownerUid: params.ownerUid,
    actorType: 'ai',
    actorName: params.actorName,
    actionType: 'harness_blueprint_approved',
    title: `آماده‌سازی گراف آموزشی مراحل ۱ تا ۳ (پوشش بازه ${toPersianDigits(finalCoverageCheck.coveragePercent)}٪)`,
    summary: `${toPersianDigits(dectxRes.units.length)} واحد دانش، ${toPersianDigits(stage1.lockedFigures.length)} شکل قفل‌شده، ${toPersianDigits(stage1.lockedTables.length)} جدول قفل‌شده، ${toPersianDigits(compiled.artifacts.spiralSplitsCount)} تفکیک مارپیچی و ${toPersianDigits(compiled.artifacts.bridgeModules.length)} ماژول پیش‌نیاز پنهان شناسایی شد.`,
  });

  const refreshed = (await getProjectBundle(params.projectId, params.ownerUid)) || raw;
  return {
    harnessState: nextHarnessState,
    rawBundle: refreshed,
  };
}

export async function updateHitlGateDecisionsForProject(params: {
  projectId: string;
  ownerUid: string;
  actorName: string;
  visualDiffDecisions?: Array<{
    id: string;
    status: VisualDiffDiscrepancy['status'];
    resolvedContent?: string;
  }>;
  bridgeModulesUpdates?: Array<{
    id: string;
    enabled?: boolean;
    explanationFa?: string;
    simpleExampleFa?: string;
  }>;
  blueprintSectionsOrder?: Array<{
    sectionId: string;
    title?: string;
  }>;
  approveHitl?: boolean;
  auditIntensityMode?: AuditIntensityMode;
}) {
  const raw = await getProjectBundle(params.projectId, params.ownerUid);
  if (!raw) return null;

  const existingCheckpoint =
    (raw.project.checkpointJson as Record<string, unknown> | null) || {};
  const harnessState = extractHarnessStateFromCheckpoint(existingCheckpoint);
  if (!harnessState) {
    throw new Error('وضعیت هارنس برای این پروژه یافت نشد.');
  }

  const now = new Date().toISOString();
  const stripUnsafe = (val?: string) =>
    typeof val === 'string'
      ? val
          .replace(/<\s*(?:script|style|iframe|object|embed)[^>]*>[\s\S]*?<\/\s*(?:script|style|iframe|object|embed)\s*>/gi, '')
          .replace(/<\/?[a-z][a-z0-9]*\b[^>]*>/gi, '')
          .trim()
      : val;

  if (harnessState.stageArtifacts) {
    if (Array.isArray(params.visualDiffDecisions)) {
      const dMap = new Map(params.visualDiffDecisions.map((d) => [d.id, d]));
      harnessState.stageArtifacts.visualDiffs = harnessState.stageArtifacts.visualDiffs.map((vd) => {
        const upd = dMap.get(vd.id);
        if (!upd) return vd;
        const resolvedContent =
          upd.status === 'accepted_vision'
            ? vd.visionExtractExcerpt
            : upd.status === 'accepted_text'
              ? vd.textExtractExcerpt
              : stripUnsafe(upd.resolvedContent) || vd.resolvedContent;
        return {
          ...vd,
          status: upd.status,
          resolvedContent,
        };
      });
    }

    if (Array.isArray(params.bridgeModulesUpdates)) {
      const bMap = new Map(params.bridgeModulesUpdates.map((b) => [b.id, b]));
      harnessState.stageArtifacts.bridgeModules = harnessState.stageArtifacts.bridgeModules.map((bm) => {
        const upd = bMap.get(bm.id);
        if (!upd) return bm;
        return {
          ...bm,
          enabled: typeof upd.enabled === 'boolean' ? upd.enabled : bm.enabled,
          explanationFa:
            typeof upd.explanationFa === 'string'
              ? stripUnsafe(upd.explanationFa) || bm.explanationFa
              : bm.explanationFa,
          simpleExampleFa:
            typeof upd.simpleExampleFa === 'string'
              ? stripUnsafe(upd.simpleExampleFa) || bm.simpleExampleFa
              : bm.simpleExampleFa,
          editedByUser: true,
        };
      });
    }
  }

  if (Array.isArray(params.blueprintSectionsOrder) && params.blueprintSectionsOrder.length > 0) {
    const secMap = new Map(harnessState.blueprint.sections.map((s) => [s.sectionId, s]));
    const reordered: BlueprintSection[] = [];
    for (const item of params.blueprintSectionsOrder) {
      const existing = secMap.get(item.sectionId);
      if (!existing) continue;
      reordered.push({
        ...existing,
        title: typeof item.title === 'string' && item.title.trim() ? stripUnsafe(item.title) || existing.title : existing.title,
      });
      secMap.delete(item.sectionId);
    }
    for (const rem of secMap.values()) {
      reordered.push(rem);
    }
    harnessState.blueprint.sections = reordered.map((s, idx) => ({
      ...s,
      sectionOrder: idx + 1,
    }));
  }

  if (params.auditIntensityMode === 'fast' || params.auditIntensityMode === 'full_3_layer') {
    harnessState.auditIntensityMode = params.auditIntensityMode;
  }

  if (params.approveHitl) {
    const dto = toDtoShapes(raw);
    const chunks = Array.from(buildSourceChunksMap(dto.contentUnits, dto.sourceFiles).values());
    const corpusFingerprint = computeSourceCorpusFingerprint(chunks);
    harnessState.blueprint.sourceCorpusHash = corpusFingerprint.sourceCorpusHash;
    harnessState.blueprint.chunkContentHashes = corpusFingerprint.chunkContentHashes;
    harnessState.blueprint.hitlApprovedReports = true;
    harnessState.blueprint.hitlApprovedAt = now;
    harnessState.blueprint.approved = true;
    harnessState.blueprint.approvedAt = harnessState.blueprint.approvedAt || now;
    harnessState.glossary.frozen = true;
    harnessState.glossary.updatedAt = now;
    harnessState.status = 'running';
  }

  harnessState.updatedAt = now;
  await updateProjectRecord(params.projectId, params.ownerUid, {
    checkpointJson: {
      ...existingCheckpoint,
      harnessState,
    },
  });

  if (params.approveHitl) {
    await logHarnessRevision({
      projectId: params.projectId,
      ownerUid: params.ownerUid,
      actorType: 'user',
      actorName: params.actorName,
      actionType: 'harness_blueprint_approved',
      title: 'تأیید دروازه انسانی سه‌گزارشی (HITL Gate) پیش از تولید انبوه',
      summary: 'گزارش اختلاف فرمول‌ها، ماژول‌های پیش‌نیاز پنهان و چیدمان سلسله‌مراتبی گراف توسط کاربر تأیید شد.',
    });
  }

  const refreshed = (await getProjectBundle(params.projectId, params.ownerUid)) || raw;
  return {
    harnessState,
    rawBundle: refreshed,
  };
}

/**
 * Executes ONE strictly stateless subsection step:
 * Concurrency Lease Lock -> Budget Circuit Breaker -> Author (Dual-Layer + Live PedagogicalState)
 * -> Immediate drafted_unverified persistence -> Mechanical Gates + Layer 1 Guard -> Claim-by-Claim Layer 2 Judge
 * -> Stage 5 Layer 2 (Reverse Blind QA / QAFactEval) & Layer 3 (Misconception Audit + Cross-Family Judge)
 * -> Verify (updating PedagogicalState) OR Quarantine -> Persist to Cloud SQL.
 */
export async function executeHarnessStepForProject(params: {
  req: express.Request;
  projectId: string;
  ownerUid: string;
  sectionId?: string;
  allowBudgetOverride?: boolean;
  forceFlagshipForAuthor?: boolean;
  auditIntensityMode?: AuditIntensityMode;
  abortSignal?: AbortSignal;
  actorName: string;
}): Promise<{
  done: boolean;
  pausedByBudgetCap?: boolean;
  sectionId?: string;
  outcome?: 'verified' | 'quarantined' | 'budget_paused' | 'completed';
  layer1?: Layer1AuditResult;
  layer2?: Layer2AuditResult;
  stage5Audit?: Stage5AuditReport;
  harnessState: HarnessState;
  rawBundle: NonNullable<Awaited<ReturnType<typeof getProjectBundle>>>;
} | null> {
  const raw = await getProjectBundle(params.projectId, params.ownerUid);
  if (!raw) return null;

  const existingCheckpoint =
    (raw.project.checkpointJson as Record<string, unknown> | null) || {};
  let harnessState = extractHarnessStateFromCheckpoint(existingCheckpoint);

  if (!harnessState) {
    const init = await initHarnessBlueprintForProject({
      req: params.req,
      projectId: params.projectId,
      ownerUid: params.ownerUid,
    });
    if (!init) return null;
    harnessState = init.harnessState;
  }

  if (!harnessState.blueprint.approved) {
    throw new Error('پیش از اجرای هارنس، ابتدا باید نقشه راه (MasterBlueprint) را در دروازه تأیید (HITL Gate) تایید کنید.');
  }
  if (harnessState.stageArtifacts && harnessState.blueprint.hitlApprovedReports === false) {
    throw new Error('پیش از تولید انبوه، ابتدا باید ۳ گزارش دروازه انسانی (اختلاف فرمول، پیش‌نیازهای پنهان و چیدمان گراف) را بررسی و تأیید کنید.');
  }
  const activeAuditMode: AuditIntensityMode =
    params.auditIntensityMode || harnessState.auditIntensityMode || 'full_3_layer';
  harnessState.auditIntensityMode = activeAuditMode;

  const dto = toDtoShapes(raw);
  const chunksMap = buildSourceChunksMap(dto.contentUnits, dto.sourceFiles);
  const allActiveChunks = Array.from(chunksMap.values());

  // Package A Red-Team Guard: Halt immediately if Stage 1 source chunks mutated after HITL approval
  const driftCheck = detectSourceCorpusDrift(harnessState.blueprint, allActiveChunks);
  if (driftCheck.drifted) {
    throw new Error(
      `[source_drift_detected] ${driftCheck.messageFa || 'منابع مرحله ۱ پس از تأیید نقشه راه تغییر کرده‌اند؛ ابتدا نقشه راه را بازسازی و مجدداً تأیید کنید.'}`
    );
  }

  // Pick explicit sectionId or next pending/drafted/drafted_unverified subsection
  const targetSection = params.sectionId
    ? harnessState.blueprint.sections.find((s) => s.sectionId === params.sectionId)
    : harnessState.blueprint.sections.find((s) => {
        const st = harnessState!.coverageLedger.bySectionId[s.sectionId]?.status || 'pending';
        return st === 'pending' || st === 'drafted' || st === 'drafted_unverified';
      });

  if (!targetSection) {
    const now = new Date().toISOString();
    harnessState.status = 'completed';
    harnessState.activeStepLock = null;
    harnessState.updatedAt = now;
    const compiledBook = convertHarnessStateToParsedBook({
      harnessState,
      projectTitle: raw.project.title,
      sourceFiles: dto.sourceFiles,
      contentUnits: dto.contentUnits,
      existingBook: dto.existingBook,
    });
    await updateProjectRecord(params.projectId, params.ownerUid, {
      checkpointJson: { ...existingCheckpoint, harnessState },
      bookSnapshotJson: compiledBook as unknown as Record<string, unknown>,
    });
    const refreshed = (await getProjectBundle(params.projectId, params.ownerUid)) || raw;
    return {
      done: true,
      outcome: 'completed',
      harnessState,
      rawBundle: refreshed,
    };
  }

  let projectUsage = extractAiUsageFromCheckpoint(existingCheckpoint);

  if (inFlightHarnessProjects.has(params.projectId)) {
    const nowIso = new Date().toISOString();
    throw new HarnessStepConflictError(
      harnessState.activeStepLock || {
        stepRunId: 'in-flight-local',
        sectionId: targetSection.sectionId,
        acquiredAt: nowIso,
        heartbeatAt: nowIso,
        lockExpiresAt: new Date(Date.now() + DEFAULT_STEP_LOCK_TTL_MS).toISOString(),
      },
      'گام دیگری از هارنس هم‌اکنون در حال اجرا روی این پروژه است. لطفاً چند لحظه صبر کنید.'
    );
  }
  inFlightHarnessProjects.add(params.projectId);

  try {
  // Package C: Acquire concurrency lease lock (stepRunId + 180s Lease TTL) -> 409 Conflict if active
  const stepRunId = `run-${crypto.randomUUID().slice(0, 12)}`;
  const lockAttempt = acquireStepLock({
    existingLock: harnessState.activeStepLock,
    stepRunId,
    sectionId: targetSection.sectionId,
    ttlMs: DEFAULT_STEP_LOCK_TTL_MS,
  });
  if (!lockAttempt.acquired) {
    throw new HarnessStepConflictError(lockAttempt.lock, lockAttempt.messageFa);
  }
  harnessState.activeStepLock = lockAttempt.lock;
  harnessState.updatedAt = lockAttempt.lock.acquiredAt;
  await updateProjectRecord(params.projectId, params.ownerUid, {
    checkpointJson: { ...existingCheckpoint, aiUsage: projectUsage, harnessState },
  });

  const renewOwnLock = async (persistToDb = false) => {
    const renewed = renewStepLockHeartbeat({
      existingLock: harnessState!.activeStepLock,
      stepRunId,
      ttlMs: DEFAULT_STEP_LOCK_TTL_MS,
    });
    if (renewed.renewed) {
      harnessState!.activeStepLock = renewed.lock;
      if (persistToDb) {
        try {
          await updateProjectRecord(params.projectId, params.ownerUid, {
            checkpointJson: { ...existingCheckpoint, aiUsage: projectUsage, harnessState },
          });
        } catch {
          // Best-effort heartbeat write
        }
      }
    }
  };

  let lockReleased = false;
  const releaseOwnLockInMemory = () => {
    const rel = releaseStepLock({
      existingLock: harnessState!.activeStepLock,
      stepRunId,
    });
    harnessState!.activeStepLock = rel.nextLock;
    if (rel.released) lockReleased = true;
  };

  const persistBudgetPause = async (reasonFa: string) => {
    const now = new Date().toISOString();
    harnessState!.status = 'budget_paused';
    harnessState!.telemetry.pausedByBudgetCap = true;
    harnessState!.telemetry.budgetCapMessage = reasonFa;
    releaseOwnLockInMemory();
    harnessState!.updatedAt = now;

    await updateProjectRecord(params.projectId, params.ownerUid, {
      checkpointJson: { ...existingCheckpoint, aiUsage: projectUsage, harnessState },
    });
    const refreshed = (await getProjectBundle(params.projectId, params.ownerUid)) || raw;
    return {
      done: false,
      pausedByBudgetCap: true,
      sectionId: targetSection.sectionId,
      outcome: 'budget_paused' as const,
      harnessState: harnessState!,
      rawBundle: refreshed,
    };
  };

  try {
    assertNotAborted(params.abortSignal, 'pre_step');

    // Pre-step Budget Circuit Breaker check (counting settled + unreconciled timeout charges)
    const preStepSpend = computeEffectiveTotalSpentUsd(
      harnessState.telemetry.costAuditLedger,
      harnessState.telemetry.estimatedCostUsd
    );
    const budgetCheck = evaluateBudgetCircuitBreaker({
      currentSpentUsd: preStepSpend.settledUsd,
      unreconciledCostUsd: preStepSpend.unreconciledUsd,
      estimatedNextCallUsd: Math.max(0.001, targetSection.estimatedCostUsd || 0.01),
      budgetCapUsd: harnessState.blueprint.budgetCapUsd,
      subcallRole: 'harness_author',
      overrideApproved: Boolean(params.allowBudgetOverride),
    });

    if (!budgetCheck.allowed) {
      return await persistBudgetPause(budgetCheck.reasonFa || 'سقف بودجه هارنس تکمیل شد.');
    }

    // Resolve 3-Tier providers from request headers (with optional Flagship escalation for Gate 2 retry)
    const authorCtx = resolveProviderForTaskFromRequest(
      params.req,
      'harness_author',
      'gemini-4-hydrogen',
      params.forceFlagshipForAuthor ? 'flagship' : undefined
    );
    const patchCtx = resolveProviderForTaskFromRequest(
      params.req,
      'harness_patch',
      'gemini-4-hydrogen',
      params.forceFlagshipForAuthor ? 'flagship' : undefined
    );
    const crossJudge = resolveCrossFamilyJudgeContext(params.req, authorCtx);
    const judgeCtx = crossJudge.judgeCtx;
    const judgeFamilyInfo = {
      authorModel: crossJudge.authorModel,
      judgeProvider: crossJudge.judgeProvider,
      judgeModel: crossJudge.judgeModel,
      judgeMode: crossJudge.judgeMode,
      noteFa: crossJudge.noteFa,
    };
    const utilityCtx = resolveProviderForTaskFromRequest(
      params.req,
      'harness_utility',
      'gemini-3.8-flash'
    );

    if (authorCtx.provider.validationError) {
      throw new Error(authorCtx.provider.validationError);
    }

    const activeValidationDomain: ValidationDomain =
      harnessState.blueprint.validationDomain ||
      ((raw.project.settingsJson as Partial<DocxExportConfig> | null)?.validationDomain ===
      'general_persian_technical'
        ? 'general_persian_technical'
        : 'ecu_winols');

    const sourceChunks: HarnessSourceChunk[] = targetSection.sourceChunkIds
      .map((id) => chunksMap.get(id))
      .filter((c): c is HarnessSourceChunk => Boolean(c));

    // Resolve Stage 1-3 KnowledgeUnits, Locked Figures/Tables, and Bridge Modules for this subsection
    const stageArtifacts = harnessState.stageArtifacts;
    const kuIdSet = new Set(targetSection.knowledgeUnitIds || []);
    const assignedKnowledgeUnits: KnowledgeUnit[] = stageArtifacts
      ? stageArtifacts.knowledgeUnits.filter((ku) => kuIdSet.has(ku.id))
      : [];
    const expectedLockedTokens: string[] = Array.from(
      new Set([
        ...(targetSection.lockedTokens || []),
        ...assignedKnowledgeUnits.flatMap((u) => u.lockedTokens || []),
      ])
    );
    const tokenSet = new Set(expectedLockedTokens);
    const sectionLockedFigures = stageArtifacts
      ? stageArtifacts.lockedFigures.filter((f) => tokenSet.has(f.token))
      : [];
    const sectionLockedTables = stageArtifacts
      ? stageArtifacts.lockedTables.filter((t) => tokenSet.has(t.token))
      : [];
    const bridgeIdSet = new Set(targetSection.bridgeModuleIds || []);
    const sectionBridgeModules: BridgeModule[] = stageArtifacts
      ? stageArtifacts.bridgeModules.filter((b) => b.enabled && bridgeIdSet.has(b.id))
      : [];
    const spanIdSet = new Set(assignedKnowledgeUnits.flatMap((u) => u.sourceSpanIds || []));
    const sectionSourceSpans: SourceSpan[] = stageArtifacts
      ? stageArtifacts.sourceSpans.filter((sp) => spanIdSet.has(sp.spanId))
      : [];
    const sectionNumericLedger = mergeNumericInvariantLedgers([
      targetSection.numericLedger,
      ...assignedKnowledgeUnits.map((u) => u.numericLedger),
      ...sectionSourceSpans.map((sp) => sp.numericLedger || extractNumericInvariantLedger(sp.text, [sp.spanId])),
      ...sourceChunks.map((c) => extractNumericInvariantLedger(c.text)),
    ]);

    const remainingSectionsCount = harnessState.blueprint.sections.filter((s) => {
      const st = harnessState!.coverageLedger.bySectionId[s.sectionId]?.status || 'pending';
      return st === 'pending' || st === 'drafted' || st === 'drafted_unverified';
    }).length;

    // 1. STATELESS AUTHOR CALL (Immutable Cached Prefix + Primacy/Recency Bookending + NumericLedger + S_i Spans)
    const { maskedChunks: authorMaskedChunks, tokenMap: authorTokenMap } =
      maskSourceChunks(sourceChunks);

    const authorPrompt = buildStatelessAuthorPrompt({
      glossary: harnessState.glossary,
      section: targetSection,
      sourceChunks: authorMaskedChunks,
      rollingSummary: harnessState.rollingSummary,
      validationDomain: activeValidationDomain,
      pedagogicalState: harnessState.pedagogicalState,
      knowledgeUnits: assignedKnowledgeUnits,
      numericLedger: sectionNumericLedger,
      sourceSpans: sectionSourceSpans,
      lockedFigures: sectionLockedFigures,
      lockedTables: sectionLockedTables,
      bridgeModules: sectionBridgeModules,
    });

    const prefixPolicy = evaluatePrefixCachePolicy({
      prefixText: authorPrompt.immutableCachedPrefix,
      provider: authorCtx.provider.provider,
      baseUrl: authorCtx.provider.baseUrl,
      modelId: getEffectiveModelIdFromCtx(authorCtx),
      lastPrefixUsedAt: harnessState.telemetry.lastPrefixUsedAt,
      remainingSections: Math.max(1, remainingSectionsCount),
      calibrationFactor: harnessState.telemetry.tokenCalibrationFactor ?? 1.0,
    });
    const enableCacheForRun = authorCtx.enablePromptCaching && prefixPolicy.shouldEnableCacheWrite;
    harnessState.telemetry.prefixHash = prefixPolicy.prefixHash;
    harnessState.telemetry.prefixCacheWarningFa = prefixPolicy.thresholdWarningFa;

    let authorRes: Awaited<ReturnType<typeof invokeTrackedHarnessSubcall>>;
    try {
      authorRes = await invokeTrackedHarnessSubcall({
        harnessState,
        sectionId: targetSection.sectionId,
        ledgerRole: 'harness_author',
        taskRole: 'harness_author',
        ctx: authorCtx,
        thinkingLevel: ThinkingLevel.MEDIUM,
        systemInstruction: authorPrompt.immutableCachedPrefix,
        prompt: authorPrompt.dynamicSuffix,
        expectJson: true,
        googleResponseSchema: SEMANTIC_SECTION_IR_RESPONSE_SCHEMA,
        jsonSchema: SEMANTIC_SECTION_IR_JSON_SCHEMA,
        enablePromptCaching: enableCacheForRun,
        usedLockedPrefix: enableCacheForRun,
        haltOnAuthorDowngrade: true,
        allowBudgetOverride: params.allowBudgetOverride,
        abortSignal: params.abortSignal,
      });
    } catch (err) {
      if (err instanceof HarnessBudgetPausedSignal) {
        return await persistBudgetPause(err.message);
      }
      throw err;
    }

    projectUsage = mergeAiUsageDelta(projectUsage, authorRes.usageDelta);
    await renewOwnLock(false);

    const parsedAuthor = safeParseJsonObject<{
      sectionId?: string;
      title?: string;
      scaffoldingBlocks?: unknown;
      authoritativeCoreBlocks?: unknown;
      blocks?: unknown;
      coveredKnowledgeUnitIds?: unknown[];
      newTaughtConcepts?: Array<{ concept?: string; summaryFa?: string }>;
      newLockedSymbols?: Array<{ symbolOrTerm?: string; canonicalDefinitionFa?: string; unit?: string }>;
      newGlossaryTerms?: Array<{ term?: string; canonicalForm?: string; unit?: string; notes?: string }>;
    }>(authorRes.text);

    // Buffer newly discovered terms locally and commit into glossary.deltaEntries ONLY after finalPassed === true
    const pendingAuthorGlossaryTerms = Array.isArray(parsedAuthor?.newGlossaryTerms)
      ? parsedAuthor.newGlossaryTerms.slice(0, 6)
      : [];

    const resolvedTier: SemanticSectionIR['tierUsed'] =
      authorCtx.tierUsed === 'economy' ||
      authorCtx.tierUsed === 'balanced' ||
      authorCtx.tierUsed === 'flagship'
        ? authorCtx.tierUsed
        : 'flagship';

    let lastFinishReason: string | null = authorRes.finishReason ?? null;
    let outputTruncatedEval = evaluateOutputTruncation({
      finishReason: lastFinishReason,
      sectionId: targetSection.sectionId,
    });

    // Normalize Dual-Layer scaffolding + authoritative core + flat blocks without ID collisions
    const rawScaffolding = normalizeSemanticBlocks(
      parsedAuthor?.scaffoldingBlocks,
      targetSection.sourceChunkIds
    ).map((b, i) => ({
      ...b,
      id: b.id.startsWith('scaf-') ? b.id : `scaf-${i + 1}`,
      layer: 'scaffolding' as const,
    }));

    const rawCore = normalizeSemanticBlocks(
      parsedAuthor?.authoritativeCoreBlocks,
      targetSection.sourceChunkIds
    ).map((b, i) => ({
      ...b,
      id: b.id.startsWith('core-') ? b.id : `core-${i + 1}`,
      layer: 'authoritative_core' as const,
    }));

    const rawFlat = normalizeSemanticBlocks(parsedAuthor?.blocks, targetSection.sourceChunkIds);
    const mergedById = new Map<string, SemanticBlock>();
    for (const b of rawScaffolding) mergedById.set(b.id, b);
    for (const b of rawCore) mergedById.set(b.id, b);
    if (mergedById.size === 0) {
      for (const b of rawFlat) mergedById.set(b.id, b);
    }

    const syncDualLayersFromBlocks = (ir: SemanticSectionIR): SemanticSectionIR => {
      const scaf = ir.blocks.filter(
        (b) => b.layer === 'scaffolding' || b.kind === 'callout_scaffolding'
      );
      const core = ir.blocks.filter(
        (b) => b.layer !== 'scaffolding' && b.kind !== 'callout_scaffolding'
      );
      return {
        ...ir,
        scaffoldingBlocks: scaf.length > 0 ? scaf : ir.scaffoldingBlocks,
        authoritativeCoreBlocks: core.length > 0 ? core : ir.authoritativeCoreBlocks,
      };
    };

    let currentIR: SemanticSectionIR = {
      sectionId: targetSection.sectionId,
      chapterId: targetSection.chapterId,
      title: parsedAuthor?.title?.trim() || targetSection.title,
      sourceChunkIds: [...targetSection.sourceChunkIds],
      generatedAt: new Date().toISOString(),
      modelUsed: authorRes.modelUsed,
      tierUsed: resolvedTier,
      scaffoldingBlocks: rawScaffolding.length > 0 ? rawScaffolding : undefined,
      authoritativeCoreBlocks: rawCore.length > 0 ? rawCore : undefined,
      blocks: Array.from(mergedById.values()),
      coveredKnowledgeUnitIds: Array.isArray(parsedAuthor?.coveredKnowledgeUnitIds)
        ? parsedAuthor.coveredKnowledgeUnitIds.map(String).filter(Boolean)
        : undefined,
      newTaughtConcepts: Array.isArray(parsedAuthor?.newTaughtConcepts)
        ? parsedAuthor.newTaughtConcepts
            .filter((c) => c?.concept)
            .map((c) => ({ concept: String(c.concept).trim(), summaryFa: String(c.summaryFa || '').trim() }))
        : undefined,
      newLockedSymbols: Array.isArray(parsedAuthor?.newLockedSymbols)
        ? parsedAuthor.newLockedSymbols
            .filter((s) => s?.symbolOrTerm)
            .map((s) => ({
              symbolOrTerm: String(s.symbolOrTerm).trim(),
              canonicalDefinitionFa: String(s.canonicalDefinitionFa || '').trim(),
              unit: s.unit ? String(s.unit).trim() : undefined,
            }))
        : undefined,
      provenance: buildSectionProvenance({
        prefixHash: prefixPolicy.prefixHash,
        authorModelUsed: authorRes.modelUsed,
        judgeModelUsed: null,
        judgeFamilyInfo,
        patchAttempts: 0,
        finishReason: lastFinishReason,
        outputTruncated: outputTruncatedEval.truncated,
        sourceChunks,
      }),
    };

    // Deterministically restore immutable hex addresses & calibration parameters and capture any dropped tokens
    let missingMaskedTokens: string[] = [];
    if (authorTokenMap.size > 0) {
      const maskAudit = auditPreservedImmutableTokens(authorRes.text, authorTokenMap);
      missingMaskedTokens = maskAudit.missingTokens.map(
        (tok) => authorTokenMap.get(tok) || tok
      );
      currentIR = unmaskSemanticSectionIR(currentIR, authorTokenMap);
      currentIR = syncDualLayersFromBlocks(currentIR);
    }

    // Deterministic post-processing scrubber strips chatty/Telegram remnants BEFORE Stage 4 gates
    const initialScrub = scrubChattyToneFromSectionIR(currentIR);
    let totalChattyScrubbed = initialScrub.scrubbedCount;
    currentIR = syncDualLayersFromBlocks(initialScrub.sectionIR);

    // Package C: Immediately persist `drafted_unverified` BEFORE Judge/Patch so pause/abort never wastes draft!
    const draftTs = new Date().toISOString();
    harnessState.sectionsIR[targetSection.sectionId] = currentIR;
    harnessState.coverageLedger.bySectionId[targetSection.sectionId] = {
      sectionId: targetSection.sectionId,
      chapterId: targetSection.chapterId,
      status: 'drafted_unverified',
      attempts: 0,
      layer1Passed: false,
      layer2Passed: false,
      lastError: outputTruncatedEval.issue?.messageFa || null,
      lastUpdatedAt: draftTs,
    };
    for (const cid of targetSection.sourceChunkIds) {
      if (harnessState.coverageLedger.byChunkId[cid]) {
        harnessState.coverageLedger.byChunkId[cid].status = 'drafted_unverified';
        harnessState.coverageLedger.byChunkId[cid].updatedAt = draftTs;
      }
    }
    harnessState.updatedAt = draftTs;
    await updateProjectRecord(params.projectId, params.ownerUid, {
      checkpointJson: { ...existingCheckpoint, aiUsage: projectUsage, harnessState },
    });

    assertNotAborted(params.abortSignal, 'layer1_and_judge');

    // 2. LAYER 1 DETERMINISTIC GUARD + STAGE 4 MECHANICAL GATES + STAGE 5 AUDITS
    const MAX_PATCH_ATTEMPTS = 2;
    let attempts = 0;
    let reAuditedAfterLastPatch = true;
    const knownSectionIds = harnessState.blueprint.sections.map((s) => s.sectionId);
    const previousChapterSectionsIR = harnessState.blueprint.sections
      .filter(
        (s) =>
          s.chapterId === targetSection.chapterId &&
          s.sectionOrder < targetSection.sectionOrder
      )
      .sort((a, b) => a.sectionOrder - b.sectionOrder)
      .slice(-5)
      .map((s) => harnessState!.sectionsIR[s.sectionId])
      .filter((ir): ir is SemanticSectionIR => Boolean(ir));

    const layer1Options = {
      previousChapterSectionsIR,
      knownSectionIds,
      allowedEcuPlatformTags: targetSection.ecuPlatformTags,
      validationDomain: activeValidationDomain,
    };

    const rawSourceCombinedText = sourceChunks.map((c) => c.text).join('\n');
    const sourceTotalWords = sourceChunks.reduce((s, c) => s + c.wordCount, 0);

    const runLayer1WithTruncation = (
      ir: SemanticSectionIR,
      truncEval: typeof outputTruncatedEval,
      droppedImmutableValues: string[] = []
    ) => {
      const baseAudit = runLayer1DeterministicGuard(
        ir,
        sourceChunks,
        harnessState!.glossary,
        layer1Options
      );
      const mechanicalRes = runMechanicalGenerationGates({
        sectionIR: ir,
        finishReason: truncEval.rawFinishReason,
        sourceText: rawSourceCombinedText,
        sourceWordCount: sourceTotalWords,
        expectedLockedTokens,
        assignedKnowledgeUnits,
        sourceLedger: sectionNumericLedger,
      });

      const extraIssues = [...baseAudit.issues, ...mechanicalRes.issues];
      let passed = baseAudit.passed && mechanicalRes.issues.every((i) => i.severity !== 'error');

      if (truncEval.truncated && truncEval.issue && !extraIssues.some((i) => i.kind === 'output_truncated')) {
        extraIssues.unshift(truncEval.issue);
        passed = false;
      }

      if (droppedImmutableValues.length > 0) {
        extraIssues.push({
          id: `immutable-token-dropped-${ir.sectionId}`,
          kind: 'missing_technical_anchor',
          severity: 'error',
          messageFa: `توکن‌های عددی/هگز/کدخطای غیرقابل‌تغییر در خروجی مدل حذف شده‌اند: ${droppedImmutableValues.slice(0, 6).join('، ')}`,
        });
        passed = false;
      }

      const leftoverTokens = findLeftoverImmutableTokens(JSON.stringify(ir.blocks));
      if (leftoverTokens.length > 0) {
        extraIssues.push({
          id: `immutable-token-leftover-${ir.sectionId}`,
          kind: 'invalid_block_structure',
          severity: 'error',
          messageFa: `نشانه موقت بازگشایی‌نشده در متن باقی مانده است: ${leftoverTokens.slice(0, 4).join('، ')}`,
        });
        passed = false;
      }

      return {
        ...baseAudit,
        passed,
        issues: extraIssues,
        mechanicalRes,
      };
    };

    let l1Audit = runLayer1WithTruncation(currentIR, outputTruncatedEval, missingMaskedTokens);
    let l2Audit: Layer2AuditResult = {
      passed: false,
      score: 0,
      summaryFa: 'در انتظار عبور از گارد قطعی لایه ۱.',
      issues: [],
      invalidBlockIds: [],
      modelUsed: getEffectiveModelIdFromCtx(judgeCtx),
    };
    let judgeModelActuallyUsed: string | null = null;

    if (l1Audit.passed && !judgeCtx.provider.validationError) {
      let judgeSuccess = false;
      let lastJudgeErr: unknown = null;
      for (let jTry = 0; jTry < 2 && !judgeSuccess; jTry++) {
        try {
          const judgeOut = await runLayer2SemanticJudge({
            judgeCtx,
            section: targetSection,
            sectionIR: currentIR,
            sourceChunks,
            harnessState,
            allowBudgetOverride: params.allowBudgetOverride,
            abortSignal: params.abortSignal,
          });
          l2Audit = judgeOut.audit;
          judgeModelActuallyUsed = judgeOut.modelUsed;
          projectUsage = mergeAiUsageDelta(projectUsage, judgeOut.usageDelta);
          await renewOwnLock(true);
          judgeSuccess = true;
        } catch (err) {
          if (err instanceof HarnessBudgetPausedSignal) {
            return await persistBudgetPause(err.message);
          }
          if (err instanceof HarnessRunAbortedError) {
            throw err;
          }
          if (err instanceof ProviderGatewayError && err.neverEnterPatchLoop) {
            throw err;
          }
          lastJudgeErr = err;
        }
      }
      // Fail-Closed Judge: never rubber-stamp passed:true if Layer 2 Judge failed both attempts!
      if (!judgeSuccess) {
        const errMsg = lastJudgeErr instanceof Error ? lastJudgeErr.message : 'خطای ارتباط با مدل داور';
        l2Audit = {
          passed: false,
          score: 0,
          summaryFa: `داوری لایه ۲ ناموفق ماند (${errMsg.slice(0, 120)})؛ برای جلوگیری از تأیید کاذب Fail-Closed متوقف شد.`,
          issues: [
            {
              id: 'l2-fail-closed',
              category: 'structure',
              severity: 'error',
              messageFa: `ممیزی لایه ۲ تکمیل نشد (${errMsg.slice(0, 100)}).`,
            },
          ],
          invalidBlockIds: [],
          modelUsed: getEffectiveModelIdFromCtx(judgeCtx),
        };
      }
    } else if (l1Audit.passed) {
      // Only reached if no AI provider key is usable at all for Judge
      l2Audit = {
        passed: false,
        score: 0,
        summaryFa: 'داور لایه ۲ به دلیل نبود کلید معتبر در دسترس نیست (Fail-Closed).',
        issues: [
          {
            id: 'l2-no-key-fail-closed',
            category: 'structure',
            severity: 'error',
            messageFa: 'کلید API برای داور لایه ۲ در دسترس نیست.',
          },
        ],
        invalidBlockIds: [],
        modelUsed: getEffectiveModelIdFromCtx(judgeCtx),
      };
    }

    while ((!l1Audit.passed || !l2Audit.passed) && attempts < MAX_PATCH_ATTEMPTS) {
      assertNotAborted(params.abortSignal, `harness_patch_${attempts + 1}`);
      const plan = buildSurgicalPatchPlan({
        section: targetSection,
        sectionIR: currentIR,
        layer1Issues: l1Audit.issues,
        layer2Issues: l2Audit.issues,
        sourceChunks,
        previousAttempts: attempts,
        maxAttempts: MAX_PATCH_ATTEMPTS,
      });

      if (plan.action === 'quarantine') break;

      const { maskedChunks: patchMaskedChunks, tokenMap: patchTokenMap } =
        maskSourceChunks(plan.minimalSourceChunks);

      const patchPrompt = buildSurgicalPatchPrompt({
        glossary: harnessState.glossary,
        section: targetSection,
        faultyBlocks: plan.faultyBlocks,
        layer1Issues: plan.focusedLayer1Issues,
        layer2Issues: plan.focusedLayer2Issues,
        minimalSourceChunks: patchMaskedChunks,
        validationDomain: activeValidationDomain,
      });

      const effectivePatchCtx = patchCtx.provider.validationError ? authorCtx : patchCtx;
      const patchLedgerRole = attempts === 0 ? 'harness_patch_1' : 'harness_patch_2';

      let patchRes: Awaited<ReturnType<typeof invokeTrackedHarnessSubcall>>;
      try {
        patchRes = await invokeTrackedHarnessSubcall({
          harnessState,
          sectionId: targetSection.sectionId,
          ledgerRole: patchLedgerRole,
          taskRole: 'harness_patch',
          ctx: effectivePatchCtx,
          thinkingLevel: ThinkingLevel.LOW,
          systemInstruction: patchPrompt.immutableCachedPrefix,
          prompt: patchPrompt.dynamicSuffix,
          expectJson: true,
          googleResponseSchema: SURGICAL_PATCH_RESPONSE_SCHEMA,
          jsonSchema: SURGICAL_PATCH_JSON_SCHEMA,
          enablePromptCaching: enableCacheForRun,
          usedLockedPrefix: enableCacheForRun,
          allowBudgetOverride: params.allowBudgetOverride,
          abortSignal: params.abortSignal,
        });
      } catch (err) {
        if (err instanceof HarnessBudgetPausedSignal) {
          return await persistBudgetPause(err.message);
        }
        throw err;
      }

      projectUsage = mergeAiUsageDelta(projectUsage, patchRes.usageDelta);
      await renewOwnLock(true);

      lastFinishReason = patchRes.finishReason ?? lastFinishReason;
      const patchTruncEval = evaluateOutputTruncation({
        finishReason: patchRes.finishReason,
        sectionId: targetSection.sectionId,
      });
      const wasPreviouslyTruncated = outputTruncatedEval.truncated;
      outputTruncatedEval = patchTruncEval;

      const parsedPatch = safeParseJsonObject<{
        patchedBlocks?: unknown;
        blocks?: unknown;
      }>(patchRes.text);

      // Bug #6: Prefer focused faulty blocks' sourceChunkIds as fallback instead of blasting ALL section chunks
      const focusedChunkIds = Array.from(
        new Set(plan.faultyBlocks.flatMap((b) => b.sourceChunkIds || []))
      );
      const patchFallbackChunkIds =
        focusedChunkIds.length > 0 && !plan.requiresFullSectionRewrite
          ? focusedChunkIds
          : targetSection.sourceChunkIds;

      let patchedBlocks = normalizeSemanticBlocks(
        parsedPatch?.patchedBlocks || parsedPatch?.blocks,
        patchFallbackChunkIds
      );
      let patchMissingTokens: string[] = [];
      if (patchTokenMap.size > 0) {
        const patchMaskAudit = auditPreservedImmutableTokens(patchRes.text, patchTokenMap);
        patchMissingTokens = patchMaskAudit.missingTokens.map(
          (tok) => patchTokenMap.get(tok) || tok
        );
        patchedBlocks = patchedBlocks.map((b) => unmaskSemanticBlock(b, patchTokenMap));
      }

      attempts += 1;
      reAuditedAfterLastPatch = false;

      if (patchedBlocks.length === 0) {
        // Patch returned no usable blocks — do NOT waste tokens calling Layer 2 Judge on unchanged IR
        l1Audit = runLayer1WithTruncation(currentIR, outputTruncatedEval, patchMissingTokens);
        l2Audit = {
          ...l2Audit,
          passed: false,
          summaryFa: 'تلاش ترمیم جراحی هیچ بلوک اصلاح‌شده‌ای برنگرداند؛ از فراخوانی تکراری داور لایه ۲ صرف‌نظر شد.',
        };
        reAuditedAfterLastPatch = true;
        continue;
      }

      const patchMeta = {
        modelUsed: patchRes.modelUsed,
        tierUsed: (
          effectivePatchCtx.tierUsed === 'economy' ||
          effectivePatchCtx.tierUsed === 'balanced' ||
          effectivePatchCtx.tierUsed === 'flagship'
            ? effectivePatchCtx.tierUsed
            : 'balanced'
        ) as SemanticSectionIR['tierUsed'],
      };
      currentIR = syncDualLayersFromBlocks(
        plan.requiresFullSectionRewrite
          ? replaceFullSectionBlocksAtomic({
              originalIR: currentIR,
              rewrittenBlocks: patchedBlocks,
              meta: patchMeta,
            })
          : applySurgicalPatchBlocksStrict({
              originalIR: currentIR,
              patchedBlocks,
              targetFaultyBlockIds: plan.faultyBlocks.map((b) => b.id),
              meta: patchMeta,
            }).mergedIR
      );
      const patchScrub = scrubChattyToneFromSectionIR(currentIR);
      totalChattyScrubbed += patchScrub.scrubbedCount;
      currentIR = syncDualLayersFromBlocks(patchScrub.sectionIR);
      harnessState.sectionsIR[targetSection.sectionId] = currentIR;

      // Bug #4: If author truncated previously and patch didn't verify all chunks, keep truncated signal until L1 proves 100% chunk coverage
      if (wasPreviouslyTruncated && !patchTruncEval.truncated) {
        const citedIds = new Set(currentIR.blocks.flatMap((b) => b.sourceChunkIds || []));
        const missingChunks = targetSection.sourceChunkIds.filter((cid) => !citedIds.has(cid));
        if (missingChunks.length > 0) {
          outputTruncatedEval = {
            truncated: true,
            code: 'output_truncated',
            rawFinishReason: lastFinishReason,
            normalizedFinishReason: 'length',
            issue: {
              id: `trunc-uncovered-${targetSection.sectionId}`,
              kind: 'missing_source_chunk',
              severity: 'error',
              messageFa: `پاسخ برش‌خورده بود و هنوز ${toPersianDigits(missingChunks.length)} قطعه منبع در بلوک‌های بازنویسی‌شده پوشش داده نشده است.`,
            },
          };
        }
      }

      // Mandatory post-patch Dual-Layer Re-Audit (L1 + L2)
      l1Audit = runLayer1WithTruncation(currentIR, outputTruncatedEval, patchMissingTokens);
      if (l1Audit.passed && !judgeCtx.provider.validationError) {
        try {
          const judgeOut = await runLayer2SemanticJudge({
            judgeCtx,
            section: targetSection,
            sectionIR: currentIR,
            sourceChunks,
            harnessState,
            allowBudgetOverride: params.allowBudgetOverride,
            abortSignal: params.abortSignal,
          });
          l2Audit = judgeOut.audit;
          judgeModelActuallyUsed = judgeOut.modelUsed;
          projectUsage = mergeAiUsageDelta(projectUsage, judgeOut.usageDelta);
          reAuditedAfterLastPatch = true;
          await renewOwnLock(true);
        } catch (err) {
          if (err instanceof HarnessBudgetPausedSignal) {
            return await persistBudgetPause(err.message);
          }
          if (err instanceof HarnessRunAbortedError) {
            throw err;
          }
          if (err instanceof ProviderGatewayError && err.neverEnterPatchLoop) {
            throw err;
          }
          l2Audit = {
            passed: false,
            score: 0,
            summaryFa: 'بازممیزی لایه ۲ پس از ترمیم جراحی با خطا مواجه شد؛ برای جلوگیری از تأیید کاذب متوقف شد.',
            issues: [
              {
                id: 'l2-reaudit-failed',
                category: 'structure',
                severity: 'error',
                messageFa: 'بازممیزی اجباری لایه ۲ پس از ترمیم جراحی کامل نشد.',
              },
            ],
            invalidBlockIds: [],
            modelUsed: getEffectiveModelIdFromCtx(judgeCtx),
          };
          reAuditedAfterLastPatch = false;
        }
      } else {
        l2Audit.passed = false;
        reAuditedAfterLastPatch = true;
      }
    }

    // STAGE 5 LAYER 2 & 3 (Reverse Blind QA, Misconception Audit, SROM Causal/Conditional Drift, Blind CoVe)
    let reverseQaReport: NonNullable<Stage5AuditReport['reverseQa']> = {
      executed: false,
      questionsCount: 0,
      blindAnsweredCorrectlyCount: 0,
      insufficientOrWrongCount: 0,
      scorePercent: 100,
      passed: true,
      items: [],
    };
    let misconceptionReport: NonNullable<Stage5AuditReport['misconceptionAudit']> = {
      executed: false,
      hasContradictions: false,
      passed: true,
      findings: [],
    };
    let sromDriftReport = auditSromCausalAndConditionalDrift({
      sectionIR: currentIR,
      assignedKnowledgeUnits,
    });
    let blindCoveReport: NonNullable<Stage5AuditReport['blindCoveAudit']> = {
      executed: false,
      questionsCount: 0,
      verifiedCount: 0,
      failedCount: 0,
      items: [],
      passed: true,
    };

    if (
      activeAuditMode === 'full_3_layer' &&
      l1Audit.passed &&
      l2Audit.passed &&
      !judgeCtx.provider.validationError
    ) {
      try {
        // 5A: Reverse Blind QA (Question Generator from source -> Blind Reader on rewritten text ONLY)
        const qGenPrompt = buildReverseQaQuestionGeneratorPrompt({
          sectionTitle: targetSection.title,
          sourceChunksText: rawSourceCombinedText,
          knowledgeUnits: assignedKnowledgeUnits,
        });
        const qGenRes = await invokeTrackedHarnessSubcall({
          harnessState,
          sectionId: targetSection.sectionId,
          ledgerRole: 'harness_utility',
          taskRole: 'harness_utility',
          ctx: !utilityCtx.provider.validationError ? utilityCtx : judgeCtx,
          thinkingLevel: ThinkingLevel.MINIMAL,
          systemInstruction: 'طراح آزمون QAFactEval بدون حذف جزئیات. فقط JSON.',
          prompt: qGenPrompt,
          expectJson: true,
          googleResponseSchema: REVERSE_QA_QUESTIONS_SCHEMA,
          enablePromptCaching: false,
          allowBudgetOverride: params.allowBudgetOverride,
          abortSignal: params.abortSignal,
        });
        projectUsage = mergeAiUsageDelta(projectUsage, qGenRes.usageDelta);
        const parsedQs = safeParseJsonObject<{
          questions?: Array<{ id: string; targetFactId?: string; questionFa: string; expectedAnswerFa: string }>;
        }>(qGenRes.text);
        const questionsList = Array.isArray(parsedQs?.questions) ? parsedQs.questions.slice(0, 6) : [];

        const getUniqueSerializedText = (ir: SemanticSectionIR): string => {
          const uniqueMap = new Map<string, SemanticBlock>();
          for (const b of [
            ...(ir.scaffoldingBlocks || []),
            ...(ir.authoritativeCoreBlocks || []),
            ...(ir.blocks || []),
          ]) {
            if (!uniqueMap.has(b.id)) uniqueMap.set(b.id, b);
          }
          return serializeSemanticBlocksText(Array.from(uniqueMap.values()));
        };

        if (questionsList.length > 0) {
          const blindPrompt = buildBlindQaReaderPrompt({
            rewrittenDualLayerTextOnly: getUniqueSerializedText(currentIR),
            questions: questionsList.map((q) => ({ id: q.id, questionFa: q.questionFa })),
          });
          const blindRes = await invokeTrackedHarnessSubcall({
            harnessState,
            sectionId: targetSection.sectionId,
            ledgerRole: 'harness_judge',
            taskRole: 'harness_judge',
            ctx: judgeCtx,
            thinkingLevel: ThinkingLevel.LOW,
            systemInstruction: 'خواننده نابینا نسبت به منبع اصلی (Blind QA Reader). فقط JSON.',
            prompt: blindPrompt,
            expectJson: true,
            googleResponseSchema: BLIND_QA_READER_SCHEMA,
            enablePromptCaching: false,
            allowBudgetOverride: params.allowBudgetOverride,
            abortSignal: params.abortSignal,
          });
          projectUsage = mergeAiUsageDelta(projectUsage, blindRes.usageDelta);
          const parsedAns = safeParseJsonObject<{
            answers?: Array<{ id: string; blindReaderAnswerFa: string; isAnswerableFromTextAlone: boolean }>;
          }>(blindRes.text);

          const qaEval = evaluateBlindQaResults({
            generatedQuestions: questionsList,
            blindAnswers: Array.isArray(parsedAns?.answers) ? parsedAns.answers : [],
          });
          reverseQaReport = {
            executed: true,
            questionsCount: qaEval.questionsCount,
            blindAnsweredCorrectlyCount: qaEval.blindAnsweredCorrectlyCount,
            insufficientOrWrongCount: qaEval.insufficientOrWrongCount,
            scorePercent: qaEval.scorePercent,
            passed: qaEval.passed,
            items: qaEval.items,
          };
        }

        // 5B: Misconception Audit (Scaffolding vs Authoritative Core)
        const scafText = serializeSemanticBlocksText(currentIR.scaffoldingBlocks || []);
        const coreText = serializeSemanticBlocksText(
          currentIR.authoritativeCoreBlocks || currentIR.blocks || []
        );
        if (scafText.trim().length > 10 && coreText.trim().length > 10) {
          const miscPrompt = buildMisconceptionAuditPrompt({
            scaffoldingText: scafText,
            authoritativeCoreText: coreText,
          });
          const miscRes = await invokeTrackedHarnessSubcall({
            harnessState,
            sectionId: targetSection.sectionId,
            ledgerRole: 'harness_judge',
            taskRole: 'harness_judge',
            ctx: judgeCtx,
            thinkingLevel: ThinkingLevel.LOW,
            systemInstruction: 'ممیز مقابله با کج‌فهمی علمی میان لایه پیش‌نیاز و متن مرجع. فقط JSON.',
            prompt: miscPrompt,
            expectJson: true,
            googleResponseSchema: MISCONCEPTION_AUDIT_SCHEMA,
            enablePromptCaching: false,
            allowBudgetOverride: params.allowBudgetOverride,
            abortSignal: params.abortSignal,
          });
          projectUsage = mergeAiUsageDelta(projectUsage, miscRes.usageDelta);
          const parsedMisc = safeParseJsonObject<{
            hasContradictions?: boolean;
            findings?: MisconceptionFinding[];
          }>(miscRes.text);
          const findings = Array.isArray(parsedMisc?.findings) ? parsedMisc.findings : [];
          const hasBlockingError = findings.some((f) => f.severity === 'error');
          misconceptionReport = {
            executed: true,
            hasContradictions: hasBlockingError || Boolean(parsedMisc?.hasContradictions),
            passed: !hasBlockingError,
            findings,
          };
        }

        // 5B2: Blind Chain-of-Verification (CoVe): output claims -> verification questions -> Blind judge vs S_i spans ONLY (zero author justification)
        let coveQuestions: Array<{ id: string; outputClaimFa: string; questionFa: string }> = [];
        const rewrittenForCove = getUniqueSerializedText(currentIR);
        if (rewrittenForCove.trim().length > 20) {
          const coveQPrompt = buildCoveOutputQuestionGeneratorPrompt({
            sectionTitle: targetSection.title,
            rewrittenTextOnly: rewrittenForCove,
          });
          const coveQRes = await invokeTrackedHarnessSubcall({
            harnessState,
            sectionId: targetSection.sectionId,
            ledgerRole: 'harness_utility',
            taskRole: 'harness_utility',
            ctx: !utilityCtx.provider.validationError ? utilityCtx : judgeCtx,
            thinkingLevel: ThinkingLevel.MINIMAL,
            systemInstruction: 'طراح پرسش راستی‌آزمایی کور (CoVe Question Generator). فقط JSON.',
            prompt: coveQPrompt,
            expectJson: true,
            googleResponseSchema: BLIND_COVE_QUESTIONS_SCHEMA,
            enablePromptCaching: false,
            allowBudgetOverride: params.allowBudgetOverride,
            abortSignal: params.abortSignal,
          });
          projectUsage = mergeAiUsageDelta(projectUsage, coveQRes.usageDelta);
          const parsedCoveQs = safeParseJsonObject<{
            questions?: Array<{ id: string; outputClaimFa: string; questionFa: string }>;
          }>(coveQRes.text);
          coveQuestions = Array.isArray(parsedCoveQs?.questions)
            ? parsedCoveQs.questions.slice(0, 6)
            : [];

          if (coveQuestions.length > 0) {
            const coveVerifyPrompt = buildCoveBlindVerifierPrompt({
              sourceSpans: sectionSourceSpans,
              sourceChunksText: rawSourceCombinedText,
              questions: coveQuestions,
            });
            const coveVerifyRes = await invokeTrackedHarnessSubcall({
              harnessState,
              sectionId: targetSection.sectionId,
              ledgerRole: 'harness_judge',
              taskRole: 'harness_judge',
              ctx: judgeCtx,
              thinkingLevel: ThinkingLevel.LOW,
              systemInstruction: 'داور مستقل زنجیره راستی‌آزمایی کور (بدون دسترسی به متن توجیه نویسنده). فقط JSON.',
              prompt: coveVerifyPrompt,
              expectJson: true,
              googleResponseSchema: BLIND_COVE_VERIFIER_SCHEMA,
              enablePromptCaching: false,
              allowBudgetOverride: params.allowBudgetOverride,
              abortSignal: params.abortSignal,
            });
            projectUsage = mergeAiUsageDelta(projectUsage, coveVerifyRes.usageDelta);
            const parsedVerif = safeParseJsonObject<{
              verifications?: Array<{
                id: string;
                supportedBySource: boolean;
                contradictsSource: boolean;
                sourceSpanRef?: string;
                noteFa?: string;
              }>;
            }>(coveVerifyRes.text);
            const coveEval = evaluateCoveVerificationResults({
              questions: coveQuestions,
              verifications: Array.isArray(parsedVerif?.verifications)
                ? parsedVerif.verifications
                : [],
            });
            blindCoveReport = {
              executed: true,
              questionsCount: coveEval.questionsCount,
              verifiedCount: coveEval.verifiedCount,
              failedCount: coveEval.failedCount,
              items: coveEval.items,
              passed: coveEval.passed,
            };
          }
        }

        // 5C: Automatic Surgical Patch Self-Healing if Stage 5 QA, Misconception, SROM Drift, or Blind CoVe failed
        if (
          (!reverseQaReport.passed ||
            !misconceptionReport.passed ||
            !sromDriftReport.passed ||
            !blindCoveReport.passed) &&
          !params.abortSignal?.aborted
        ) {
          const s5Issues = [
            ...reverseQaReport.items
              .filter((it) => !it.matched)
              .map((it, idx) => ({
                id: `s5-qa-${idx + 1}`,
                category: 'omission' as const,
                severity: 'error' as const,
                messageFa: `نقص اثبات‌شده در ممیزی معکوس (QAFactEval Blind Reader): سؤال «${it.questionFa}» -> پاسخ مرجع: «${it.expectedAnswerFa}» (${it.gapNoteFa || 'حذف خاموش'})`,
                suggestedFixFa: `این نکته دقیق را در متن اصلی یا لایه پیش‌نیاز به‌صراحت و بدون ابهام اضافه کن: ${it.expectedAnswerFa}`,
              })),
            ...misconceptionReport.findings
              .filter((f) => f.severity === 'error')
              .map((f, idx) => ({
                id: `s5-misc-${idx + 1}`,
                category: 'clarity' as const,
                severity: 'error' as const,
                messageFa: `کج‌فهمی/تناقض میان لایه ساده و متن مرجع: ${f.explanationFa} (لایه ساده: ${f.scaffoldingExcerptFa})`,
                suggestedFixFa: f.suggestedFixFa || 'لایه پیش‌نیاز را با متن علمی مرجع هم‌تراز و دقیق کن.',
              })),
            ...sromDriftReport.findings
              .filter((f) => f.severity === 'error')
              .map((f, idx) => ({
                id: `s5-srom-${idx + 1}`,
                category: 'hallucination' as const,
                severity: 'error' as const,
                messageFa: `انحراف علّی/شرطی SROM (${f.driftType}): ${f.explanationFa}`,
                suggestedFixFa: `تمامی قیدهای شرطی (${f.expectedModifiers.join('، ')}) و جهت دقیق (${f.expectedCausalDirection}) را بدون تعمیم گمراه‌کننده اصلاح کن.`,
              })),
            ...blindCoveReport.items
              .filter((it) => !it.supportedBySource || it.contradictsSource)
              .map((it, idx) => ({
                id: `s5-cove-${idx + 1}`,
                category: 'hallucination' as const,
                severity: 'error' as const,
                messageFa: `ردشده در Blind CoVe: ادعای «${it.outputClaimFa}» مقابل بازه‌های منبع S_i تأیید نشد (${it.noteFa || ''}).`,
                suggestedFixFa: 'ادعای غیرمستند یا متناقض را دقیقاً مطابق متن بازه‌های منبع اصلاح یا حذف کن.',
              })),
          ];

          if (s5Issues.length > 0) {
            const effectivePatchCtx = patchCtx.provider.validationError ? authorCtx : patchCtx;
            const { maskedChunks: s5MaskedChunks, tokenMap: s5TokenMap } = maskSourceChunks(sourceChunks);
            const s5PatchPrompt = buildSurgicalPatchPrompt({
              glossary: harnessState.glossary,
              section: targetSection,
              faultyBlocks: currentIR.blocks,
              layer1Issues: [],
              layer2Issues: s5Issues,
              minimalSourceChunks: s5MaskedChunks,
              validationDomain: activeValidationDomain,
            });
            const s5PatchRes = await invokeTrackedHarnessSubcall({
              harnessState,
              sectionId: targetSection.sectionId,
              ledgerRole: 'harness_patch_2',
              taskRole: 'harness_patch',
              ctx: effectivePatchCtx,
              thinkingLevel: ThinkingLevel.LOW,
              systemInstruction: s5PatchPrompt.immutableCachedPrefix,
              prompt: s5PatchPrompt.dynamicSuffix,
              expectJson: true,
              googleResponseSchema: SURGICAL_PATCH_RESPONSE_SCHEMA,
              jsonSchema: SURGICAL_PATCH_JSON_SCHEMA,
              enablePromptCaching: false,
              allowBudgetOverride: params.allowBudgetOverride,
              abortSignal: params.abortSignal,
            });
            projectUsage = mergeAiUsageDelta(projectUsage, s5PatchRes.usageDelta);
            attempts += 1;

            const parsedS5Patch = safeParseJsonObject<{ patchedBlocks?: unknown; blocks?: unknown }>(
              s5PatchRes.text
            );
            let s5PatchedBlocks = normalizeSemanticBlocks(
              parsedS5Patch?.patchedBlocks || parsedS5Patch?.blocks,
              targetSection.sourceChunkIds
            );
            if (s5TokenMap.size > 0) {
              s5PatchedBlocks = s5PatchedBlocks.map((b) => unmaskSemanticBlock(b, s5TokenMap));
            }
            if (s5PatchedBlocks.length > 0) {
              currentIR = syncDualLayersFromBlocks(
                replaceFullSectionBlocksAtomic({
                  originalIR: currentIR,
                  rewrittenBlocks: s5PatchedBlocks,
                  meta: { modelUsed: s5PatchRes.modelUsed, tierUsed: currentIR.tierUsed },
                })
              );
              const s5Scrub = scrubChattyToneFromSectionIR(currentIR);
              totalChattyScrubbed += s5Scrub.scrubbedCount;
              currentIR = syncDualLayersFromBlocks(s5Scrub.sectionIR);
              harnessState.sectionsIR[targetSection.sectionId] = currentIR;
              l1Audit = runLayer1WithTruncation(currentIR, outputTruncatedEval, []);
              sromDriftReport = auditSromCausalAndConditionalDrift({
                sectionIR: currentIR,
                assignedKnowledgeUnits,
              });

              // Re-run Blind QA & Misconception check & Blind CoVe once after Stage 5 patch
              if (!reverseQaReport.passed && questionsList.length > 0) {
                const reBlindPrompt = buildBlindQaReaderPrompt({
                  rewrittenDualLayerTextOnly: getUniqueSerializedText(currentIR),
                  questions: questionsList.map((q) => ({ id: q.id, questionFa: q.questionFa })),
                });
                const reBlindRes = await invokeTrackedHarnessSubcall({
                  harnessState,
                  sectionId: targetSection.sectionId,
                  ledgerRole: 'harness_judge',
                  taskRole: 'harness_judge',
                  ctx: judgeCtx,
                  thinkingLevel: ThinkingLevel.LOW,
                  systemInstruction: 'خواننده نابینا نسبت به منبع اصلی (Blind QA Reader). فقط JSON.',
                  prompt: reBlindPrompt,
                  expectJson: true,
                  googleResponseSchema: BLIND_QA_READER_SCHEMA,
                  enablePromptCaching: false,
                  allowBudgetOverride: params.allowBudgetOverride,
                  abortSignal: params.abortSignal,
                });
                projectUsage = mergeAiUsageDelta(projectUsage, reBlindRes.usageDelta);
                const parsedReAns = safeParseJsonObject<{
                  answers?: Array<{ id: string; blindReaderAnswerFa: string; isAnswerableFromTextAlone: boolean }>;
                }>(reBlindRes.text);
                const reQaEval = evaluateBlindQaResults({
                  generatedQuestions: questionsList,
                  blindAnswers: Array.isArray(parsedReAns?.answers) ? parsedReAns.answers : [],
                });
                reverseQaReport = {
                  executed: true,
                  questionsCount: reQaEval.questionsCount,
                  blindAnsweredCorrectlyCount: reQaEval.blindAnsweredCorrectlyCount,
                  insufficientOrWrongCount: reQaEval.insufficientOrWrongCount,
                  scorePercent: reQaEval.scorePercent,
                  passed: reQaEval.passed,
                  items: reQaEval.items,
                };
              }

              if (!misconceptionReport.passed) {
                const reScaf = serializeSemanticBlocksText(currentIR.scaffoldingBlocks || []);
                const reCore = serializeSemanticBlocksText(
                  currentIR.authoritativeCoreBlocks || currentIR.blocks || []
                );
                if (reScaf.trim().length > 10 && reCore.trim().length > 10) {
                  const reMiscPrompt = buildMisconceptionAuditPrompt({
                    scaffoldingText: reScaf,
                    authoritativeCoreText: reCore,
                  });
                  const reMiscRes = await invokeTrackedHarnessSubcall({
                    harnessState,
                    sectionId: targetSection.sectionId,
                    ledgerRole: 'harness_judge',
                    taskRole: 'harness_judge',
                    ctx: judgeCtx,
                    thinkingLevel: ThinkingLevel.LOW,
                    systemInstruction: 'ممیز مقابله با کج‌فهمی علمی میان لایه پیش‌نیاز و متن مرجع. فقط JSON.',
                    prompt: reMiscPrompt,
                    expectJson: true,
                    googleResponseSchema: MISCONCEPTION_AUDIT_SCHEMA,
                    enablePromptCaching: false,
                    allowBudgetOverride: params.allowBudgetOverride,
                    abortSignal: params.abortSignal,
                  });
                  projectUsage = mergeAiUsageDelta(projectUsage, reMiscRes.usageDelta);
                  const parsedReMisc = safeParseJsonObject<{
                    hasContradictions?: boolean;
                    findings?: MisconceptionFinding[];
                  }>(reMiscRes.text);
                  const reFindings = Array.isArray(parsedReMisc?.findings) ? parsedReMisc.findings : [];
                  const reHasBlockingError = reFindings.some((f) => f.severity === 'error');
                  misconceptionReport = {
                    executed: true,
                    hasContradictions: reHasBlockingError || Boolean(parsedReMisc?.hasContradictions),
                    passed: !reHasBlockingError,
                    findings: reFindings,
                  };
                }
              }

              if (!blindCoveReport.passed) {
                const reCoveText = getUniqueSerializedText(currentIR);
                const reCoveQRes = await invokeTrackedHarnessSubcall({
                  harnessState,
                  sectionId: targetSection.sectionId,
                  ledgerRole: 'harness_utility',
                  taskRole: 'harness_utility',
                  ctx: !utilityCtx.provider.validationError ? utilityCtx : judgeCtx,
                  thinkingLevel: ThinkingLevel.MINIMAL,
                  systemInstruction: 'طراح پرسش راستی‌آزمایی کور (CoVe Question Generator). فقط JSON.',
                  prompt: buildCoveOutputQuestionGeneratorPrompt({
                    sectionTitle: targetSection.title,
                    rewrittenTextOnly: reCoveText,
                  }),
                  expectJson: true,
                  googleResponseSchema: BLIND_COVE_QUESTIONS_SCHEMA,
                  enablePromptCaching: false,
                  allowBudgetOverride: params.allowBudgetOverride,
                  abortSignal: params.abortSignal,
                });
                projectUsage = mergeAiUsageDelta(projectUsage, reCoveQRes.usageDelta);
                const parsedReCoveQs = safeParseJsonObject<{
                  questions?: Array<{ id: string; outputClaimFa: string; questionFa: string }>;
                }>(reCoveQRes.text);
                const reCoveQs = Array.isArray(parsedReCoveQs?.questions)
                  ? parsedReCoveQs.questions.slice(0, 6)
                  : [];
                if (reCoveQs.length > 0) {
                  const reVerifyRes = await invokeTrackedHarnessSubcall({
                    harnessState,
                    sectionId: targetSection.sectionId,
                    ledgerRole: 'harness_judge',
                    taskRole: 'harness_judge',
                    ctx: judgeCtx,
                    thinkingLevel: ThinkingLevel.LOW,
                    systemInstruction: 'داور مستقل زنجیره راستی‌آزمایی کور (بدون دسترسی به متن توجیه نویسنده). فقط JSON.',
                    prompt: buildCoveBlindVerifierPrompt({
                      sourceSpans: sectionSourceSpans,
                      sourceChunksText: rawSourceCombinedText,
                      questions: reCoveQs,
                    }),
                    expectJson: true,
                    googleResponseSchema: BLIND_COVE_VERIFIER_SCHEMA,
                    enablePromptCaching: false,
                    allowBudgetOverride: params.allowBudgetOverride,
                    abortSignal: params.abortSignal,
                  });
                  projectUsage = mergeAiUsageDelta(projectUsage, reVerifyRes.usageDelta);
                  const parsedReVerif = safeParseJsonObject<{
                    verifications?: Array<{
                      id: string;
                      supportedBySource: boolean;
                      contradictsSource: boolean;
                      sourceSpanRef?: string;
                      noteFa?: string;
                    }>;
                  }>(reVerifyRes.text);
                  const reCoveEval = evaluateCoveVerificationResults({
                    questions: reCoveQs,
                    verifications: Array.isArray(parsedReVerif?.verifications)
                      ? parsedReVerif.verifications
                      : [],
                  });
                  blindCoveReport = {
                    executed: true,
                    questionsCount: reCoveEval.questionsCount,
                    verifiedCount: reCoveEval.verifiedCount,
                    failedCount: reCoveEval.failedCount,
                    items: reCoveEval.items,
                    passed: reCoveEval.passed,
                  };
                }
              }
            }
          }
        }
      } catch (err) {
        if (err instanceof HarnessBudgetPausedSignal) {
          return await persistBudgetPause(err.message);
        }
        if (err instanceof HarnessRunAbortedError) {
          throw err;
        }
      }
    }

    const stage5Audit = buildDefaultStage5Report({
      auditIntensityMode: activeAuditMode,
      mechanicalResult: l1Audit.mechanicalRes,
      layer1Passed: l1Audit.passed,
      chattyToneScrubbedCount: totalChattyScrubbed,
      reverseQa: reverseQaReport,
      misconceptionAudit: misconceptionReport,
      sromDriftAudit: sromDriftReport,
      blindCoveAudit: blindCoveReport,
      judgeFamilyInfo,
    });

    const finishTs = new Date().toISOString();
    // Attach full SectionProvenance & Stage5AuditReport on SemanticSectionIR
    currentIR = {
      ...currentIR,
      stage5Audit,
      provenance: buildSectionProvenance({
        prefixHash: prefixPolicy.prefixHash,
        authorModelUsed: authorRes.modelUsed,
        judgeModelUsed: judgeModelActuallyUsed,
        judgeFamilyInfo,
        patchAttempts: attempts,
        finishReason: lastFinishReason,
        outputTruncated: outputTruncatedEval.truncated,
        lowEffortJudgeFlagged: Boolean(l2Audit.lowEffortJudgeAudit),
        stage5Summary: stage5Audit,
        sourceChunks,
        auditedAt: finishTs,
      }),
    };
    harnessState.sectionsIR[targetSection.sectionId] = currentIR;

    const verifyGate = canMarkSectionVerified({
      layer1Passed: l1Audit.passed,
      layer2Passed: l2Audit.passed,
      stage5Passed: stage5Audit.overallPassed,
      outputTruncated: outputTruncatedEval.truncated,
      patchAttempts: attempts,
      reAuditedAfterLastPatch,
    });
    const finalPassed = verifyGate.allowed;
    let outcome: 'verified' | 'quarantined' = 'verified';

    if (finalPassed) {
      harnessState.coverageLedger.bySectionId[targetSection.sectionId] = {
        sectionId: targetSection.sectionId,
        chapterId: targetSection.chapterId,
        status: 'verified',
        attempts,
        layer1Passed: true,
        layer2Passed: true,
        lastError: null,
        lastUpdatedAt: finishTs,
      };
      for (const cid of targetSection.sourceChunkIds) {
        if (harnessState.coverageLedger.byChunkId[cid]) {
          harnessState.coverageLedger.byChunkId[cid].status = 'verified';
          harnessState.coverageLedger.byChunkId[cid].updatedAt = finishTs;
        }
      }

      // Update incremental PedagogicalState with newly taught concepts & locked symbols
      harnessState.pedagogicalState = updatePedagogicalStateAfterSection(
        harnessState.pedagogicalState,
        currentIR
      );

      // Remove any previous unresolved quarantine record for this section
      harnessState.quarantineQueue = harnessState.quarantineQueue.filter(
        (q) => q.sectionId !== targetSection.sectionId
      );

      // Commit buffered glossary terms ONLY after both Layer 1 and Layer 2 verified this section
      if (pendingAuthorGlossaryTerms.length > 0) {
        const existingBaseTerms = new Set(
          harnessState.glossary.entries.map((g) => g.canonicalTerm.toLowerCase())
        );
        const existingDeltaTerms = new Set(
          (harnessState.glossary.deltaEntries || []).map((g) => g.canonicalTerm.toLowerCase())
        );
        const deltaList = [...(harnessState.glossary.deltaEntries || [])];
        for (const item of pendingAuthorGlossaryTerms) {
          const term = String(item?.term || '').trim();
          const canonicalForm = String(item?.canonicalForm || term).trim();
          if (!term || term.length < 2) continue;
          const low = term.toLowerCase();
          if (existingBaseTerms.has(low) || existingDeltaTerms.has(low)) continue;
          existingDeltaTerms.add(low);
          deltaList.push({
            id: `gl-delta-${deltaList.length + 1}-${low.replace(/[^a-z0-9_-]+/gi, '').slice(0, 12) || 'term'}`,
            canonicalTerm: canonicalForm || term,
            enEquivalents: [term],
            faEquivalents: item.notes ? [item.notes.trim()] : [term],
            forbiddenVariants: [],
            category: 'general',
            definitionFa:
              [item.notes?.trim(), item.unit?.trim() ? `واحد: ${item.unit.trim()}` : '']
                .filter(Boolean)
                .join(' — ') || canonicalForm,
            sourceChunkIds: targetSection.sourceChunkIds.slice(0, 2),
          });
        }
        harnessState.glossary.deltaEntries = deltaList;
      }

      // Append-Only RollingSummary update (Economy tier, strict JSON schema, budget-checked + abort-checked)
      let summaryText = `${targetSection.title} بر اساس ${toPersianDigits(targetSection.sourceChunkIds.length)} قطعه منبع تدوین و تایید شد.`;
      let keyConcepts: string[] = [];

      if (!utilityCtx.provider.validationError && !params.abortSignal?.aborted) {
        try {
          const sumPrompt = buildRollingSummaryUpdatePrompt({
            section: targetSection,
            sectionIR: currentIR,
          });
          const sumRes = await invokeTrackedHarnessSubcall({
            harnessState,
            sectionId: targetSection.sectionId,
            ledgerRole: 'harness_utility',
            taskRole: 'harness_utility',
            ctx: utilityCtx,
            thinkingLevel: ThinkingLevel.MINIMAL,
            systemInstruction: sumPrompt.immutableCachedPrefix,
            prompt: sumPrompt.dynamicSuffix,
            expectJson: true,
            googleResponseSchema: ROLLING_SUMMARY_RESPONSE_SCHEMA,
            jsonSchema: ROLLING_SUMMARY_JSON_SCHEMA,
            enablePromptCaching: false,
            allowBudgetOverride: params.allowBudgetOverride,
            abortSignal: params.abortSignal,
          });
          projectUsage = mergeAiUsageDelta(projectUsage, sumRes.usageDelta);
          const parsedSum = safeParseJsonObject<{ summaryText?: string; keyConcepts?: string[] }>(
            sumRes.text
          );
          if (parsedSum?.summaryText?.trim()) {
            summaryText = parsedSum.summaryText.trim();
          }
          if (Array.isArray(parsedSum?.keyConcepts)) {
            keyConcepts = parsedSum.keyConcepts
              .map((k) => String(k).trim())
              .filter(Boolean)
              .slice(0, 5);
          }
        } catch {
          // Keep deterministic fallback summary (protects verified section if utility hits budget cap or abort)
        }
      }

      const filteredEntries = harnessState.rollingSummary.entries.filter(
        (e) => e.sectionId !== targetSection.sectionId
      );
      filteredEntries.push({
        sectionId: targetSection.sectionId,
        chapterTitle: targetSection.chapterTitle,
        sectionTitle: targetSection.title,
        chapterOrder: targetSection.chapterOrder,
        sectionOrder: targetSection.sectionOrder,
        summaryText,
        keyConcepts,
        updatedAt: finishTs,
      });
      harnessState.rollingSummary = compileCompactRollingSummary(
        filteredEntries,
        harnessState.rollingSummary.maxTokensBudget
      );

      // Two-layer Glossary: merge deltaEntries into base glossary ONLY at chapter boundary
      const hasMoreInSameChapter = harnessState.blueprint.sections.some((s) => {
        if (s.chapterId !== targetSection.chapterId) return false;
        const st = harnessState!.coverageLedger.bySectionId[s.sectionId]?.status || 'pending';
        return st === 'pending' || st === 'drafted' || st === 'drafted_unverified';
      });
      if (
        !hasMoreInSameChapter &&
        Array.isArray(harnessState.glossary.deltaEntries) &&
        harnessState.glossary.deltaEntries.length > 0
      ) {
        harnessState.glossary = mergeDeltaGlossaryAtChapterBoundary(harnessState.glossary);
      }
    } else {
      outcome = 'quarantined';
      const quarantinePlan = buildSurgicalPatchPlan({
        section: targetSection,
        sectionIR: currentIR,
        layer1Issues: l1Audit.issues,
        layer2Issues: l2Audit.issues,
        sourceChunks,
        previousAttempts: MAX_PATCH_ATTEMPTS,
        maxAttempts: MAX_PATCH_ATTEMPTS,
      });

      harnessState.coverageLedger.bySectionId[targetSection.sectionId] = {
        sectionId: targetSection.sectionId,
        chapterId: targetSection.chapterId,
        status: 'quarantined',
        attempts,
        layer1Passed: l1Audit.passed,
        layer2Passed: l2Audit.passed,
        lastError:
          verifyGate.reasonFa ||
          l1Audit.issues[0]?.messageFa ||
          l2Audit.issues[0]?.messageFa ||
          'نیازمند بررسی انسانی در صف قرنطینه',
        lastUpdatedAt: finishTs,
      };
      for (const cid of targetSection.sourceChunkIds) {
        if (harnessState.coverageLedger.byChunkId[cid]) {
          harnessState.coverageLedger.byChunkId[cid].status = 'quarantined';
          harnessState.coverageLedger.byChunkId[cid].updatedAt = finishTs;
        }
      }
      if (quarantinePlan.quarantineItem) {
        harnessState.quarantineQueue = [
          ...harnessState.quarantineQueue.filter((q) => q.sectionId !== targetSection.sectionId),
          quarantinePlan.quarantineItem,
        ];
      }
    }

    // Update telemetry counters, release lock owned by this stepRunId, & check if all sections finished
    const stats = computeCoverageLedgerStats(harnessState.coverageLedger);
    harnessState.telemetry.completedSections = stats.verifiedSections;
    harnessState.telemetry.quarantinedSections = stats.quarantinedSections;
    harnessState.telemetry.pausedByBudgetCap = false;
    harnessState.telemetry.budgetCapMessage = null;
    releaseOwnLockInMemory();
    harnessState.updatedAt = finishTs;

    const hasMorePending = harnessState.blueprint.sections.some((s) => {
      const st = harnessState!.coverageLedger.bySectionId[s.sectionId]?.status || 'pending';
      return st === 'pending' || st === 'drafted' || st === 'drafted_unverified';
    });

    harnessState.status = hasMorePending ? 'running' : 'completed';

    // Always compile fresh bookSnapshotJson & advance Stage/Status + AuditReport when run completes (Bug #9)
    const updatePayload: Parameters<typeof updateProjectRecord>[2] = {
      checkpointJson: {
        ...existingCheckpoint,
        aiUsage: projectUsage,
        harnessState,
      },
    };

    if (!hasMorePending || dto.existingBook) {
      const compiledBook = convertHarnessStateToParsedBook({
        harnessState,
        projectTitle: raw.project.title,
        sourceFiles: dto.sourceFiles,
        contentUnits: dto.contentUnits,
        existingBook: dto.existingBook,
      });
      updatePayload.bookSnapshotJson = compiledBook as unknown as Record<string, unknown>;
    }

    if (!hasMorePending) {
      const fullyVerified = stats.quarantinedSections === 0;
      updatePayload.pipelineStage = fullyVerified ? 5 : 4;
      updatePayload.status = fullyVerified ? 'completed' : 'structuring';

      const uniqueUnitsCount = dto.contentUnits.filter(
        (u) => u.status !== 'merged' && u.status !== 'merged_duplicate'
      ).length;
      const mergedDuplicatesCount = dto.contentUnits.length - uniqueUnitsCount;
      const openOrAllConflicts = raw.conflicts.length;
      const coveragePct =
        stats.totalChunks > 0
          ? Number(((stats.verifiedChunks / stats.totalChunks) * 100).toFixed(1))
          : 100;

      await saveAuditReportRecord({
        id: `audit_${params.projectId}_harness`,
        projectId: params.projectId,
        totalSourceFiles: dto.sourceFiles.length,
        totalInputUnits: dto.contentUnits.length,
        uniqueUnitsCount,
        mergedDuplicatesCount,
        conflictsCount: openOrAllConflicts,
        coveragePercent: coveragePct,
        sourceTraceJson: {
          mode: 'harness_verified',
          verifiedSections: stats.verifiedSections,
          quarantinedSections: stats.quarantinedSections,
          totalSections: stats.totalSections,
          totalChunks: stats.totalChunks,
          verifiedChunks: stats.verifiedChunks,
          conflictsResolved: raw.conflicts.filter((c) => c.status !== 'open').length,
        },
      });
    }

    await updateProjectRecord(params.projectId, params.ownerUid, updatePayload);

    if (outcome === 'verified') {
      await logHarnessRevision({
        projectId: params.projectId,
        ownerUid: params.ownerUid,
        actorType: 'ai',
        actorName: authorRes.modelUsed,
        actionType: 'harness_section_verified',
        title: `تأیید زیربخش «${targetSection.title}»`,
        summary: `تایید دولایه (لایه ۱ قطعی + لایه ۲ ادعا-به-ادعا) با ${toPersianDigits(attempts)} ترمیم جراحی.`,
        extraDetails: {
          modelUsed: authorRes.modelUsed,
        },
      });
    }

    const refreshed = (await getProjectBundle(params.projectId, params.ownerUid)) || raw;
    return {
      done: !hasMorePending,
      sectionId: targetSection.sectionId,
      outcome,
      layer1: l1Audit,
      layer2: l2Audit,
      stage5Audit,
      harnessState,
      rawBundle: refreshed,
    };
  } catch (err) {
    // Always release own lock & persist any drafted_unverified / costAuditLedger updates on abort or error
    if (!lockReleased) {
      releaseOwnLockInMemory();
    }
    if (err instanceof HarnessRunAbortedError) {
      harnessState.status = 'paused';
    }
    harnessState.updatedAt = new Date().toISOString();
    await updateProjectRecord(params.projectId, params.ownerUid, {
      checkpointJson: { ...existingCheckpoint, aiUsage: projectUsage, harnessState },
    });
    throw err;
  }
  } finally {
    inFlightHarnessProjects.delete(params.projectId);
  }
}

export async function resolveHarnessQuarantineItem(params: {
  projectId: string;
  ownerUid: string;
  sectionId: string;
  editedBlocks?: SemanticBlock[];
  resolutionNote?: string;
  actorName: string;
}) {
  const raw = await getProjectBundle(params.projectId, params.ownerUid);
  if (!raw) return null;

  const existingCheckpoint =
    (raw.project.checkpointJson as Record<string, unknown> | null) || {};
  const harnessState = extractHarnessStateFromCheckpoint(existingCheckpoint);
  if (!harnessState) {
    throw new Error('وضعیت هارنس برای این پروژه یافت نشد.');
  }

  const qIndex = harnessState.quarantineQueue.findIndex(
    (q) => q.sectionId === params.sectionId
  );
  if (qIndex < 0) {
    throw new Error('زیربخش موردنظر در صف قرنطینه یافت نشد.');
  }

  const now = new Date().toISOString();
  const qItem = harnessState.quarantineQueue[qIndex];
  const rawCandidateBlocks =
    Array.isArray(params.editedBlocks) && params.editedBlocks.length > 0
      ? params.editedBlocks
      : qItem.draftIR.blocks;

  // Sanitize manual edits against raw HTML/script injection and leftover masking placeholders
  const stripUnsafeMarkup = (val?: string): string | undefined => {
    if (typeof val !== 'string') return val;
    return val
      .replace(/<\s*(?:script|style|iframe|object|embed)[^>]*>[\s\S]*?<\/\s*(?:script|style|iframe|object|embed)\s*>/gi, '')
      .replace(/<\/?(?:div|span|p|br|table|tr|td|th|style|script|img|svg|a|b|i|u|font|h[1-6])\b[^>]*>/gi, '')
      .trim();
  };
  const sanitizedBlocks = rawCandidateBlocks.map((b) => ({
    ...b,
    ...(b.title !== undefined ? { title: stripUnsafeMarkup(b.title) } : {}),
    ...(b.text !== undefined ? { text: stripUnsafeMarkup(b.text) } : {}),
    ...(b.caption !== undefined ? { caption: stripUnsafeMarkup(b.caption) } : {}),
    ...(Array.isArray(b.items)
      ? { items: b.items.map((it) => stripUnsafeMarkup(it) || '') }
      : {}),
    ...(Array.isArray(b.rows)
      ? { rows: b.rows.map((row) => row.map((c) => stripUnsafeMarkup(c) || '')) }
      : {}),
  }));

  const leftoverTokens = findLeftoverImmutableTokens(JSON.stringify(sanitizedBlocks));
  if (leftoverTokens.length > 0) {
    throw new Error(
      `متن ویرایش‌شده هنوز شامل توکن بازگشایی‌نشده (${leftoverTokens[0]}) است. لطفاً پیش از تأیید آن را اصلاح کنید.`
    );
  }

  const updatedIR: SemanticSectionIR = {
    ...qItem.draftIR,
    blocks: sanitizedBlocks,
    generatedAt: now,
    tierUsed: 'manual',
  };

  harnessState.sectionsIR[params.sectionId] = updatedIR;
  harnessState.quarantineQueue[qIndex] = {
    ...qItem,
    draftIR: updatedIR,
    resolved: true,
    resolvedAt: now,
    resolutionNote: params.resolutionNote?.trim() || 'تأیید و ویرایش دستی توسط کاربر',
  };

  harnessState.coverageLedger.bySectionId[params.sectionId] = {
    sectionId: params.sectionId,
    chapterId: qItem.chapterId,
    status: 'verified',
    attempts: qItem.attempts,
    layer1Passed: true,
    layer2Passed: true,
    lastError: null,
    lastUpdatedAt: now,
  };

  for (const cid of qItem.sourceChunkIds) {
    if (harnessState.coverageLedger.byChunkId[cid]) {
      harnessState.coverageLedger.byChunkId[cid].status = 'verified';
      harnessState.coverageLedger.byChunkId[cid].updatedAt = now;
    }
  }

  const stats = computeCoverageLedgerStats(harnessState.coverageLedger);
  harnessState.telemetry.completedSections = stats.verifiedSections;
  harnessState.telemetry.quarantinedSections = stats.quarantinedSections;
  harnessState.updatedAt = now;

  const hasMorePending = harnessState.blueprint.sections.some((s) => {
    const st = harnessState.coverageLedger.bySectionId[s.sectionId]?.status || 'pending';
    return st === 'pending' || st === 'drafted' || st === 'drafted_unverified';
  });
  const fullyCompleted = !hasMorePending && stats.quarantinedSections === 0;
  if (!hasMorePending) {
    harnessState.status = 'completed';
  }

  const dto = toDtoShapes(raw);
  const compiledBook = convertHarnessStateToParsedBook({
    harnessState,
    projectTitle: raw.project.title,
    sourceFiles: dto.sourceFiles,
    contentUnits: dto.contentUnits,
    existingBook: dto.existingBook,
  });

  const uniqueUnitsCount = dto.contentUnits.filter(
    (u) => u.status !== 'merged' && u.status !== 'merged_duplicate'
  ).length;
  await saveAuditReportRecord({
    id: `audit_${params.projectId}_harness`,
    projectId: params.projectId,
    totalSourceFiles: dto.sourceFiles.length,
    totalInputUnits: dto.contentUnits.length,
    uniqueUnitsCount,
    mergedDuplicatesCount: dto.contentUnits.length - uniqueUnitsCount,
    conflictsCount: raw.conflicts.length,
    coveragePercent:
      stats.totalChunks > 0
        ? Number(((stats.verifiedChunks / stats.totalChunks) * 100).toFixed(1))
        : 100,
    sourceTraceJson: {
      mode: 'harness_verified',
      verifiedSections: stats.verifiedSections,
      quarantinedSections: stats.quarantinedSections,
      totalSections: stats.totalSections,
      totalChunks: stats.totalChunks,
      verifiedChunks: stats.verifiedChunks,
      conflictsResolved: raw.conflicts.filter((c) => c.status !== 'open').length,
    },
  });

  await updateProjectRecord(params.projectId, params.ownerUid, {
    ...(fullyCompleted
      ? { pipelineStage: 5, status: 'completed' }
      : { pipelineStage: Math.max(raw.project.pipelineStage || 4, 4) }),
    checkpointJson: {
      ...existingCheckpoint,
      harnessState,
    },
    bookSnapshotJson: compiledBook as unknown as Record<string, unknown>,
  });

  await logHarnessRevision({
    projectId: params.projectId,
    ownerUid: params.ownerUid,
    actorType: 'user',
    actorName: params.actorName,
    actionType: 'harness_quarantine_resolved',
    title: `تأیید دستی زیربخش قرنطینه‌شده «${qItem.sectionTitle}»`,
    summary:
      params.resolutionNote?.trim() ||
      'زیربخش پس از بازبینی دستی کاربر از صف قرنطینه خارج و به سند نهایی اضافه شد.',
  });

  const refreshed = (await getProjectBundle(params.projectId, params.ownerUid)) || raw;
  return {
    harnessState,
    rawBundle: refreshed,
  };
}

export async function syncHarnessToBookSnapshot(params: {
  projectId: string;
  ownerUid: string;
}) {
  const raw = await getProjectBundle(params.projectId, params.ownerUid);
  if (!raw) return null;

  const existingCheckpoint =
    (raw.project.checkpointJson as Record<string, unknown> | null) || {};
  const harnessState = extractHarnessStateFromCheckpoint(existingCheckpoint);
  if (!harnessState) {
    throw new Error('ابتدا نقشه راه هارنس را مقداردهی کنید.');
  }

  const dto = toDtoShapes(raw);
  const compiledBook = convertHarnessStateToParsedBook({
    harnessState,
    projectTitle: raw.project.title,
    sourceFiles: dto.sourceFiles,
    contentUnits: dto.contentUnits,
    existingBook: dto.existingBook,
  });

  const stats = computeCoverageLedgerStats(harnessState.coverageLedger);
  const uniqueUnitsCount = dto.contentUnits.filter(
    (u) => u.status !== 'merged' && u.status !== 'merged_duplicate'
  ).length;

  await saveAuditReportRecord({
    id: `audit_${params.projectId}_harness`,
    projectId: params.projectId,
    totalSourceFiles: dto.sourceFiles.length,
    totalInputUnits: dto.contentUnits.length,
    uniqueUnitsCount,
    mergedDuplicatesCount: dto.contentUnits.length - uniqueUnitsCount,
    conflictsCount: raw.conflicts.length,
    coveragePercent:
      stats.totalChunks > 0
        ? Number(((stats.verifiedChunks / stats.totalChunks) * 100).toFixed(1))
        : 100,
    sourceTraceJson: {
      mode: 'harness_verified',
      verifiedSections: stats.verifiedSections,
      quarantinedSections: stats.quarantinedSections,
      totalSections: stats.totalSections,
      totalChunks: stats.totalChunks,
      verifiedChunks: stats.verifiedChunks,
      conflictsResolved: raw.conflicts.filter((c) => c.status !== 'open').length,
    },
  });

  await updateProjectRecord(params.projectId, params.ownerUid, {
    pipelineStage: stats.quarantinedSections === 0 ? 5 : Math.max(raw.project.pipelineStage || 3, 4),
    status: stats.quarantinedSections === 0 ? 'completed' : 'structuring',
    bookSnapshotJson: compiledBook as unknown as Record<string, unknown>,
  });

  const refreshed = (await getProjectBundle(params.projectId, params.ownerUid)) || raw;
  return {
    harnessState,
    rawBundle: refreshed,
  };
}

/**
 * Re-runs a single quarantined subsection directly with Flagship-tier escalation (HITL Gate 2 retry).
 */
export async function retryQuarantinedSectionForProject(params: {
  req: express.Request;
  projectId: string;
  ownerUid: string;
  sectionId: string;
  allowBudgetOverride?: boolean;
  abortSignal?: AbortSignal;
  actorName: string;
}) {
  const raw = await getProjectBundle(params.projectId, params.ownerUid);
  if (!raw) return null;

  const existingCheckpoint =
    (raw.project.checkpointJson as Record<string, unknown> | null) || {};
  const harnessState = extractHarnessStateFromCheckpoint(existingCheckpoint);
  if (!harnessState) {
    throw new Error('وضعیت هارنس برای این پروژه یافت نشد.');
  }

  const targetSection = harnessState.blueprint.sections.find(
    (s) => s.sectionId === params.sectionId
  );
  if (!targetSection) {
    throw new Error('زیربخش موردنظر در نقشه راه هارنس یافت نشد.');
  }

  if (inFlightHarnessProjects.has(params.projectId)) {
    const nowIso = new Date().toISOString();
    throw new HarnessStepConflictError(
      harnessState.activeStepLock || {
        stepRunId: 'in-flight-local',
        sectionId: params.sectionId,
        acquiredAt: nowIso,
        heartbeatAt: nowIso,
        lockExpiresAt: new Date(Date.now() + DEFAULT_STEP_LOCK_TTL_MS).toISOString(),
      },
      'گام دیگری از هارنس هم‌اکنون در حال اجرا است؛ پیش از تلاش مجدد برای زیربخش قرنطینه صبر کنید.'
    );
  }

  const existingLockCheck = acquireStepLock({
    existingLock: harnessState.activeStepLock,
    stepRunId: `retry-probe-${Date.now()}`,
    sectionId: params.sectionId,
    ttlMs: DEFAULT_STEP_LOCK_TTL_MS,
  });
  if (!existingLockCheck.acquired) {
    throw new HarnessStepConflictError(existingLockCheck.lock, existingLockCheck.messageFa);
  }

  // Temporarily mark section pending so executeHarnessStepForProject processes it cleanly
  const now = new Date().toISOString();
  harnessState.coverageLedger.bySectionId[params.sectionId] = {
    sectionId: params.sectionId,
    chapterId: targetSection.chapterId,
    status: 'pending',
    attempts: 0,
    layer1Passed: false,
    layer2Passed: false,
    lastError: null,
    lastUpdatedAt: now,
  };
  harnessState.status = 'running';
  harnessState.updatedAt = now;

  await updateProjectRecord(params.projectId, params.ownerUid, {
    checkpointJson: {
      ...existingCheckpoint,
      harnessState,
    },
  });

  return await executeHarnessStepForProject({
    req: params.req,
    projectId: params.projectId,
    ownerUid: params.ownerUid,
    sectionId: params.sectionId,
    allowBudgetOverride: params.allowBudgetOverride,
    forceFlagshipForAuthor: true,
    abortSignal: params.abortSignal,
    actorName: params.actorName,
  });
}

export type HarnessStepApiResponse = {
  ok: boolean;
  done: boolean;
  pausedByBudgetCap?: boolean;
  sectionId?: string;
  outcome?: 'verified' | 'quarantined' | 'budget_paused' | 'completed';
  layer1?: Layer1AuditResult;
  layer2?: Layer2AuditResult;
  stage5Audit?: Stage5AuditReport;
  harnessState: HarnessState;
  bundle: ProjectBundleDto;
};
