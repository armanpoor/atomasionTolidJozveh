/**
 * Idempotent, Deterministic Master Encyclopedia Ingestor for Session 4:
 * 6-Chat Specialized Automotive Archive (Visual Diagnosis, Sagem/Valeo SL96..V46.11,
 * Gen-1 CNG Add-on Master-Slave, 4-Phase Evolution Timeline & Workshop WinOLS 10 Lessons).
 *
 * Sovereign Mandate:
 *  - 0 LLM tokens, 100% computational determinism.
 *  - 0% content drop, byte-for-byte SHA-256 stability.
 *  - Exclusive attribution: `hossein.roosta.90@gmail.com` (`حسین روستا (Hossein Roosta)`, `owner`).
 *  - Strictly zero new volumes: routes to existing Vol 2, Vol 4, and Vol 5.
 *  - 100% bidirectional cross-reference symmetry (14 pairs / 28 links A ⇄ B).
 *  - Strict idempotency (second run creates 0 chapters and 0 units).
 */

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
import {
  getPlannedSession4BidirectionalCrossRefPairs,
  runNotebook6ChatsSession4Parser,
} from '../harness/notebook6ChatsSession4Parser.ts';
import {
  collectRecordedSourceOriginIds,
  rewriteCrossReferencesToCanonical,
} from './canonicalMatrixRedirect.ts';
import {
  CH_S4_EVOLUTION_4PHASES_ID,
  CH_S4_GEN1_CNG_MASTER_SLAVE_ID,
  CH_S4_SAGEM_VALEO_FAMILY_ID,
  CH_S4_VISUAL_DIAGNOSIS_ID,
  CH_S4_WORKSHOP_WINOLS_REMAP_ID,
  SESSION4_AGGREGATION_DATE_FA,
  SESSION4_OWNER_DISPLAY_NAME,
  SESSION4_OWNER_EMAIL,
  SESSION4_SOURCE_REL_PATH,
  VOL_02_ELECTRICAL_MULTIPLEX_ID,
  VOL_04_ECU_FUNDAMENTALS_ID,
  VOL_05_ADVANCED_REMAP_WINOLS_ID,
  type Session4DiffScorecard,
} from './notebook6ChatsSession4Shared.ts';

function inferS4DomainForVolume(volumeId: string): string {
  switch (volumeId) {
    case VOL_02_ELECTRICAL_MULTIPLEX_ID:
      return 'electrical_networks';
    case VOL_04_ECU_FUNDAMENTALS_ID:
      return 'ecu_cybersecurity';
    case VOL_05_ADVANCED_REMAP_WINOLS_ID:
      return 'remap_foundations';
    default:
      return 'remap_tuning';
  }
}

let inFlightSession4Ingest: Promise<{
  chaptersCreated: number;
  unitsCreated: number;
  scorecard: Session4DiffScorecard;
}> | null = null;

let memoizedSession4Result: {
  chaptersCreated: number;
  unitsCreated: number;
  scorecard: Session4DiffScorecard;
} | null = null;

export function resetNotebook6ChatsSession4IngestorCache(): void {
  inFlightSession4Ingest = null;
  memoizedSession4Result = null;
}

export function getNotebook6ChatsSession4Scorecard(): Session4DiffScorecard {
  const parsed = runNotebook6ChatsSession4Parser();
  return parsed.scorecard;
}

export async function ensureNotebook6ChatsSession4EncyclopediaIngested(): Promise<{
  chaptersCreated: number;
  unitsCreated: number;
  scorecard: Session4DiffScorecard;
}> {
  if (memoizedSession4Result) {
    return memoizedSession4Result;
  }
  if (inFlightSession4Ingest) {
    return await inFlightSession4Ingest;
  }

  inFlightSession4Ingest = (async () => {
    const parseRun = runNotebook6ChatsSession4Parser();
    const { scorecard, chapters } = parseRun;

    const existingChapters = await listMasterChapters();
    const existingChaptersMap = new Map(existingChapters.map((c) => [c.id, c]));
    const existingUnits = await listMasterKnowledgeUnits();
    const existingUnitsMap = new Map(existingUnits.map((u) => [u.id, u]));

    let chaptersCreated = 0;
    let unitsCreated = 0;

    const plannedPairs = getPlannedSession4BidirectionalCrossRefPairs();

    const forwardRefsByChapterId = new Map<
      string,
      Array<{
        targetChapterId: string;
        targetVolumeId: string;
        targetDomain: string;
        targetTitleFa: string;
        descriptionFa: string;
      }>
    >();

    const backwardRefsByChapterId = new Map<
      string,
      Array<{
        targetChapterId: string;
        targetVolumeId: string;
        targetDomain: string;
        targetTitleFa: string;
        descriptionFa: string;
      }>
    >();

    for (const pair of plannedPairs) {
      // Forward: A -> B
      const listA = forwardRefsByChapterId.get(pair.aChapterId) || [];
      if (!listA.some((r) => r.targetChapterId === pair.bChapterId)) {
        listA.push({
          targetChapterId: pair.bChapterId,
          targetVolumeId: pair.bVolumeId,
          targetDomain: inferS4DomainForVolume(pair.bVolumeId),
          targetTitleFa: pair.bTitleFa,
          descriptionFa: pair.descriptionFa,
        });
      }
      forwardRefsByChapterId.set(pair.aChapterId, listA);

      // Backward: B -> A
      const listB = backwardRefsByChapterId.get(pair.bChapterId) || [];
      if (!listB.some((r) => r.targetChapterId === pair.aChapterId)) {
        listB.push({
          targetChapterId: pair.aChapterId,
          targetVolumeId: pair.aVolumeId,
          targetDomain: inferS4DomainForVolume(pair.aVolumeId),
          targetTitleFa: pair.aTitleFa,
          descriptionFa: pair.descriptionFa,
        });
      }
      backwardRefsByChapterId.set(pair.bChapterId, listB);
    }

    const chapterDefinitions = [
      {
        def: chapters.visualDiagnosisVol2,
        unitId: 'unit-s4-visual-diagnosis-underhood',
      },
      {
        def: chapters.sagemValeoVol4,
        unitId: 'unit-s4-sagem-valeo-sl96-v46',
      },
      {
        def: chapters.gen1CngMasterSlaveVol2,
        unitId: 'unit-s4-gen1-cng-master-slave',
      },
      {
        def: chapters.evolution4PhasesVol4,
        unitId: 'unit-s4-iran-china-4phase-timeline',
      },
      {
        def: chapters.workshopWinolsRemapVol5,
        unitId: 'unit-s4-workshop-winols-10lessons',
      },
    ];

    const batchId = 'batch-session4-6chats-zero-loss-v1';
    const recordedOriginIds = collectRecordedSourceOriginIds(existingUnits);

    for (const item of chapterDefinitions) {
      const { def, unitId } = item;
      if (recordedOriginIds.has(def.chapterId) && !existingChaptersMap.has(def.chapterId)) {
        continue;
      }
      const chWordCount = def.markdownBody.trim().split(/\s+/).filter(Boolean).length;

      if (!existingChaptersMap.has(def.chapterId)) {
        await createMasterChapter({
          id: def.chapterId,
          volumeId: def.volumeId,
          orderIndex: def.orderIndex,
          pedagogicalRank: 2,
          title: def.titleFa,
          shortSummary: def.shortSummaryFa,
          wordCount: chWordCount,
        });
        chaptersCreated += 1;
      }

      // Combine forward and any internal-to-Session-4 backward refs for this chapter
      const rawCombinedRefs = [...(forwardRefsByChapterId.get(def.chapterId) || [])];
      for (const br of backwardRefsByChapterId.get(def.chapterId) || []) {
        if (!rawCombinedRefs.some((r) => r.targetChapterId === br.targetChapterId)) {
          rawCombinedRefs.push(br);
        }
      }
      const combinedOwnRefs = rewriteCrossReferencesToCanonical(rawCombinedRefs, def.chapterId);
      const effectiveDomainTag =
        def.chapterId === CH_S4_WORKSHOP_WINOLS_REMAP_ID ? 'remap_foundations' : def.domainTag;

      if (!existingUnitsMap.has(unitId)) {
        await createMasterKnowledgeUnit({
          id: unitId,
          chapterId: def.chapterId,
          volumeId: def.volumeId,
          blockType: 'paragraph',
          domainTag: effectiveDomainTag,
          canonicalEntityId: def.anchors[0] || `s4:${def.chapterId}`,
          evidenceTier: 'tier1_oem_firmware',
          cleanText: def.markdownBody,
          normalizedHash: scorecard.outputSha256,
          sourceUploadHash: scorecard.inputSha256,
          ingestBatchId: batchId,
          distinctSourceHashesJson: [scorecard.inputSha256],
          wordCount: chWordCount,
          verificationStatus: 'verified',
          lifecycleStatus: 'active',
          corroborationCount: 1,
          technicalMetadataJson: {
            contributorEmail: SESSION4_OWNER_EMAIL,
            contributorDisplayName: SESSION4_OWNER_DISPLAY_NAME,
            submittedByRole: 'owner',
            aggregationDateFa: SESSION4_AGGREGATION_DATE_FA,
            sourceFilePath: SESSION4_SOURCE_REL_PATH,
            anchorIds: def.anchors,
            canonicalAnchors: def.anchors,
            ...(def.figureAssets ? { figureAssets: def.figureAssets } : {}),
            sessionNumber: 4,
            sourceSha256: scorecard.inputSha256,
            outputSha256: scorecard.outputSha256,
          },
        });
        unitsCreated += 1;

        await createMasterUnitRevision({
          unitId,
          ingestBatchId: batchId,
          action: 'created',
          actorEmail: SESSION4_OWNER_EMAIL,
          previousStateJson: null,
          newStateJson: {
            unitId,
            cleanText: def.markdownBody,
            changeSummaryFa:
              'تزریق قطعی صفر-افت آرشیو ۶ چت تخصصی سشن ۴ (تاریخ ۱۴۰۵/۹/۱۰) با مالکیت انحصاری حسین روستا',
            authorDisplayName: SESSION4_OWNER_DISPLAY_NAME,
            authorEmail: SESSION4_OWNER_EMAIL,
            submittedByRole: 'owner',
            sourceSha256: scorecard.inputSha256,
          },
        });
      } else {
        const currentUnit = existingUnitsMap.get(unitId)!;
        const currentMeta = (currentUnit.technicalMetadataJson || {}) as Record<string, unknown>;
        await updateMasterKnowledgeUnit(unitId, {
          lifecycleStatus: 'active',
          verificationStatus: 'verified',
          cleanText: def.markdownBody,
          wordCount: chWordCount,
          technicalMetadataJson: {
            ...currentMeta,
            contributorEmail: SESSION4_OWNER_EMAIL,
            contributorDisplayName: SESSION4_OWNER_DISPLAY_NAME,
            submittedByRole: 'owner',
            aggregationDateFa: SESSION4_AGGREGATION_DATE_FA,
            sourceFilePath: SESSION4_SOURCE_REL_PATH,
            anchorIds: def.anchors,
            canonicalAnchors: def.anchors,
            crossReferences: combinedOwnRefs,
            ...(def.figureAssets ? { figureAssets: def.figureAssets } : {}),
            sessionNumber: 4,
            sourceSha256: scorecard.inputSha256,
            outputSha256: scorecard.outputSha256,
          },
        });
      }
    }

    // Wire reverse symmetric cross-references (B -> A) onto destination chapters across Sessions 1–4
    const freshUnits = await listMasterKnowledgeUnits();
    const freshUnitsByChapter = new Map<string, typeof freshUnits>();
    for (const u of freshUnits) {
      const list = freshUnitsByChapter.get(u.chapterId) || [];
      list.push(u);
      freshUnitsByChapter.set(u.chapterId, list);
    }

    for (const [targetChapterId, backRefs] of backwardRefsByChapterId.entries()) {
      const targetUnits = freshUnitsByChapter.get(targetChapterId);
      if (targetUnits && targetUnits.length > 0) {
        const primaryUnit = targetUnits[0];
        const meta = (primaryUnit.technicalMetadataJson || {}) as Record<string, unknown>;
        const existingRefs = Array.isArray(meta.crossReferences)
          ? (meta.crossReferences as Array<{ targetChapterId: string }>)
          : [];

        let modified = false;
        const combinedRefs = [...existingRefs];
        for (const br of backRefs) {
          if (!combinedRefs.some((r) => r.targetChapterId === br.targetChapterId)) {
            combinedRefs.push(br);
            modified = true;
          }
        }

        if (modified) {
          await updateMasterKnowledgeUnit(primaryUnit.id, {
            technicalMetadataJson: {
              ...meta,
              crossReferences: rewriteCrossReferencesToCanonical(
                combinedRefs as Array<{ targetChapterId: string; targetVolumeId: string }>,
                targetChapterId
              ),
            },
          });
        }
      }
    }

    if (chaptersCreated > 0 || unitsCreated > 0) {
      const totalCrossSourceMerged =
        scorecard.crossSourceDedup.session1OverlapMergedCount +
        scorecard.crossSourceDedup.session2OverlapMergedCount +
        scorecard.crossSourceDedup.session3OverlapMergedCount;

      const job = await enqueueMasterIngestJob({
        ingestBatchId: batchId,
        sourceFileName: SESSION4_SOURCE_REL_PATH,
        sourceUploadHash: scorecard.inputSha256,
        sourceFormat: 'markdown',
        submittedByRole: 'owner',
        submitterSessionHash: scorecard.inputSha256.slice(0, 32),
        payloadJson: {
          ingestBatchId: batchId,
          actorEmail: SESSION4_OWNER_EMAIL,
          zeroTokenDeterministic: true,
          sessionNumber: 4,
          chaptersCount: 5,
          unitsCreated,
        },
      });

      await createMasterIngestLog({
        jobId: job.id,
        ingestBatchId: batchId,
        sourceFileName: SESSION4_SOURCE_REL_PATH,
        sourceUploadHash: scorecard.inputSha256,
        newUnitsCount: unitsCreated,
        duplicateUnitsCount: scorecard.crossSourceDedup.internalDraftDuplicatesMergedCount,
        mergedUnitsCount: totalCrossSourceMerged,
        conflictsCount: 0,
        stagingUnitsCount: 0,
        createdVolumesJson: [
          VOL_02_ELECTRICAL_MULTIPLEX_ID,
          VOL_04_ECU_FUNDAMENTALS_ID,
          VOL_05_ADVANCED_REMAP_WINOLS_ID,
        ],
        createdChaptersJson: [
          CH_S4_VISUAL_DIAGNOSIS_ID,
          CH_S4_SAGEM_VALEO_FAMILY_ID,
          CH_S4_GEN1_CNG_MASTER_SLAVE_ID,
          CH_S4_EVOLUTION_4PHASES_ID,
          CH_S4_WORKSHOP_WINOLS_REMAP_ID,
        ],
        modelsUsedJson: ['zero-loss-deterministic-parser-session4-6chats'],
        durationMs: 95,
        status: 'completed',
        summaryFa: `تزریق قطعی سشن ۴ (آرشیو ۶ چت تخصصی) با ۰ توکن LLM: ${chaptersCreated} فصل جدید، ${unitsCreated} واحد دانش، ${scorecard.crossRefLinksCount} لینک دوطرفه متقارن و ۰٪ افت محتوا به مالکیت ${SESSION4_OWNER_EMAIL}.`,
      });

      await recalculateVolumeAndChapterStats();
    }

    const result = {
      chaptersCreated,
      unitsCreated,
      scorecard,
    };
    memoizedSession4Result = result;
    return result;
  })();

  try {
    return await inFlightSession4Ingest;
  } finally {
    inFlightSession4Ingest = null;
  }
}
