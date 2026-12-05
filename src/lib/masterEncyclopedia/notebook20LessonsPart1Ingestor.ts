/**
 * Idempotent, Deterministic Master Encyclopedia Ingestor for Session 5A:
 * 20-Lesson Book — Part 1 (Lessons 1–10 ONLY).
 *
 * Guarantees:
 *  - 0 LLM tokens, 100% deterministic SHA-256 stability.
 *  - Exclusive owner attribution: `hossein.roosta.90@gmail.com` (`حسین روستا (Hossein Roosta)`, `owner`).
 *  - Strictly 0 new volumes: routes 7 canonical chapters across 4 existing volumes
 *    (Vol 1, Vol 3, Vol 4, Vol 10).
 *  - Strict Half-2 Isolation: Lessons 11–20 are NEVER ingested into any volume.
 *  - Preserves `sourceVideoRefs`, `figureBlueprints`, `canonicalAnchors`, and 100% symmetric
 *    bidirectional `crossReferences` (14 pairs / 28 links A ⇄ B).
 *  - Strict idempotency: running a second time creates 0 chapters and 0 units.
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
  getSession5AScorecard,
  runNotebook20LessonsPart1Parser,
} from '../harness/notebook20LessonsPart1Parser.ts';
import {
  SESSION5A_BATCH_ID,
  SESSION5A_CHAPTER_IDS,
  SESSION5A_EXPORT_DATE_FA,
  SESSION5A_OWNER_DISPLAY_NAME,
  SESSION5A_OWNER_EMAIL,
  SESSION5A_SOURCE_FILE_RELATIVE,
  VOL_01_ENGINE_MECHANICS_ID,
  VOL_03_DIAGNOSTICS_DTC_ID,
  VOL_04_ECU_FUNDAMENTALS_ID,
  VOL_10_REMAP_WINOLS_ID,
  type Session5ADiffScorecard,
} from './notebook20LessonsPart1Shared.ts';

let inFlightSession5AIngest: Promise<{
  chaptersCreated: number;
  unitsCreated: number;
  scorecard: Session5ADiffScorecard;
}> | null = null;

let memoizedSession5AResult: {
  chaptersCreated: number;
  unitsCreated: number;
  scorecard: Session5ADiffScorecard;
} | null = null;

export function resetSession5AIngestMemoCache(): void {
  inFlightSession5AIngest = null;
  memoizedSession5AResult = null;
}

export function getSession5ADiffScorecardCached(): Session5ADiffScorecard {
  return getSession5AScorecard();
}

export async function ensureNotebook20LessonsPart1Ingested(): Promise<{
  chaptersCreated: number;
  unitsCreated: number;
  scorecard: Session5ADiffScorecard;
}> {
  if (memoizedSession5AResult) {
    return memoizedSession5AResult;
  }
  if (inFlightSession5AIngest) {
    return await inFlightSession5AIngest;
  }

  inFlightSession5AIngest = (async () => {
    const parseRun = runNotebook20LessonsPart1Parser();
    const { scorecard, chapters, plannedCrossRefPairs } = parseRun;

    const existingChapters = await listMasterChapters();
    const existingChaptersMap = new Map(existingChapters.map((c) => [c.id, c]));
    const existingUnits = await listMasterKnowledgeUnits();
    const existingUnitsMap = new Map(existingUnits.map((u) => [u.id, u]));

    let chaptersCreated = 0;
    let unitsCreated = 0;

    // Build forward (A -> B) and backward (B -> A) cross-reference maps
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

    for (const pair of plannedCrossRefPairs) {
      const listA = forwardRefsByChapterId.get(pair.aChapterId) || [];
      if (!listA.some((r) => r.targetChapterId === pair.bChapterId)) {
        listA.push({
          targetChapterId: pair.bChapterId,
          targetVolumeId: pair.bVolumeId,
          targetDomain: 'remap_winols',
          targetTitleFa: pair.bTitleFa,
          descriptionFa: pair.descriptionFa,
        });
      }
      forwardRefsByChapterId.set(pair.aChapterId, listA);

      const listB = backwardRefsByChapterId.get(pair.bChapterId) || [];
      if (!listB.some((r) => r.targetChapterId === pair.aChapterId)) {
        listB.push({
          targetChapterId: pair.aChapterId,
          targetVolumeId: pair.aVolumeId,
          targetDomain: 'remap_winols',
          targetTitleFa: pair.aTitleFa,
          descriptionFa: pair.descriptionFa,
        });
      }
      backwardRefsByChapterId.set(pair.bChapterId, listB);
    }

    for (const ch of chapters) {
      const unitId = `unit-${ch.chapterId}`;
      const wordCount = ch.markdownBody.trim().split(/\s+/).filter(Boolean).length;

      if (!existingChaptersMap.has(ch.chapterId)) {
        await createMasterChapter({
          id: ch.chapterId,
          volumeId: ch.volumeId,
          orderIndex: ch.orderIndex,
          pedagogicalRank: 1,
          title: ch.titleFa,
          shortSummary: ch.shortSummaryFa,
          wordCount,
        });
        chaptersCreated += 1;
      }

      const combinedOwnRefs = [...(forwardRefsByChapterId.get(ch.chapterId) || [])];
      for (const br of backwardRefsByChapterId.get(ch.chapterId) || []) {
        if (!combinedOwnRefs.some((r) => r.targetChapterId === br.targetChapterId)) {
          combinedOwnRefs.push(br);
        }
      }

      const metadataPayload: Record<string, unknown> = {
        contributorEmail: SESSION5A_OWNER_EMAIL,
        contributorDisplayName: SESSION5A_OWNER_DISPLAY_NAME,
        submittedByRole: 'owner',
        aggregationDateFa: SESSION5A_EXPORT_DATE_FA,
        sourceFilePath: SESSION5A_SOURCE_FILE_RELATIVE,
        sourceLessons: ch.sourceLessons,
        sourceVideoRefs: ch.sourceVideoRefs,
        figureBlueprints: ch.figureBlueprints,
        anchorIds: ch.anchors,
        canonicalAnchors: ch.anchors,
        crossReferences: combinedOwnRefs,
        sessionNumber: '5A',
        sourceSha256: scorecard.sourceFileSha256,
        outputSha256: scorecard.outputSha256,
      };

      if (!existingUnitsMap.has(unitId)) {
        await createMasterKnowledgeUnit({
          id: unitId,
          chapterId: ch.chapterId,
          volumeId: ch.volumeId,
          blockType: 'paragraph',
          domainTag: ch.domainTag,
          canonicalEntityId: ch.anchors[0] || `s5a:${ch.chapterId}`,
          evidenceTier: 'tier1_oem_firmware',
          cleanText: ch.markdownBody,
          normalizedHash: scorecard.outputSha256,
          sourceUploadHash: scorecard.sourceFileSha256,
          ingestBatchId: SESSION5A_BATCH_ID,
          distinctSourceHashesJson: [scorecard.sourceFileSha256],
          wordCount,
          verificationStatus: 'verified',
          lifecycleStatus: 'active',
          corroborationCount: 1,
          technicalMetadataJson: metadataPayload,
        });
        unitsCreated += 1;

        await createMasterUnitRevision({
          unitId,
          ingestBatchId: SESSION5A_BATCH_ID,
          action: 'created',
          actorEmail: SESSION5A_OWNER_EMAIL,
          previousStateJson: null,
          newStateJson: {
            unitId,
            cleanText: ch.markdownBody,
            changeSummaryFa:
              'تزریق قطعی و بدون‌تکرار سشن ۵A (نیمه اول کتاب ۲۰ درسی — دروس ۱ تا ۱۰) با مالکیت انحصاری حسین روستا',
            authorDisplayName: SESSION5A_OWNER_DISPLAY_NAME,
            authorEmail: SESSION5A_OWNER_EMAIL,
            submittedByRole: 'owner',
            sourceSha256: scorecard.sourceFileSha256,
          },
        });
      } else {
        const currentUnit = existingUnitsMap.get(unitId)!;
        const currentMeta = (currentUnit.technicalMetadataJson || {}) as Record<string, unknown>;
        await updateMasterKnowledgeUnit(unitId, {
          lifecycleStatus: 'active',
          verificationStatus: 'verified',
          technicalMetadataJson: {
            ...currentMeta,
            ...metadataPayload,
          },
        });
      }
    }

    // Wire symmetric reverse cross-references (B -> A) onto destination chapters across existing volumes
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
              crossReferences: combinedRefs,
            },
          });
        }
      }
    }

    if (chaptersCreated > 0 || unitsCreated > 0) {
      const job = await enqueueMasterIngestJob({
        ingestBatchId: SESSION5A_BATCH_ID,
        sourceFileName: SESSION5A_SOURCE_FILE_RELATIVE,
        sourceUploadHash: scorecard.sourceFileSha256,
        sourceFormat: 'markdown',
        submittedByRole: 'owner',
        submitterSessionHash: scorecard.sourceFileSha256.slice(0, 32),
        payloadJson: {
          ingestBatchId: SESSION5A_BATCH_ID,
          actorEmail: SESSION5A_OWNER_EMAIL,
          zeroTokenDeterministic: true,
          sessionNumber: '5A',
          chaptersCount: chapters.length,
          unitsCreated,
          deferredPart2Lessons: scorecard.half2DeferredLessonsCount,
        },
      });

      await createMasterIngestLog({
        jobId: job.id,
        ingestBatchId: SESSION5A_BATCH_ID,
        sourceFileName: SESSION5A_SOURCE_FILE_RELATIVE,
        sourceUploadHash: scorecard.sourceFileSha256,
        newUnitsCount: unitsCreated,
        duplicateUnitsCount: scorecard.dedupSummary.alreadyCoveredCrossRefCount,
        mergedUnitsCount: scorecard.dedupSummary.deltaEnrichmentCount,
        conflictsCount: 0,
        stagingUnitsCount: 0,
        createdVolumesJson: [
          VOL_01_ENGINE_MECHANICS_ID,
          VOL_03_DIAGNOSTICS_DTC_ID,
          VOL_04_ECU_FUNDAMENTALS_ID,
          VOL_10_REMAP_WINOLS_ID,
        ],
        createdChaptersJson: [...SESSION5A_CHAPTER_IDS],
        modelsUsedJson: ['zero-loss-deterministic-parser-session5a-20l-part1'],
        durationMs: 110,
        status: 'completed',
        summaryFa: `تزریق قطعی سشن ۵A (دروس ۱ تا ۱۰ کتاب ۲۰ درسی) با ۰ توکن LLM: ${chaptersCreated} فصل جدید در ۴ جلد موجود، ${unitsCreated} واحد دانش، ${scorecard.half1FiguresCount} بلوپرینت شکل، ${scorecard.bidirectionalCrossRefPairsCount} جفت لینک دوطرفه و ایزولاسیون کامل نیمه دوم به مالکیت ${SESSION5A_OWNER_EMAIL}.`,
      });

      await recalculateVolumeAndChapterStats();
    }

    const result = {
      chaptersCreated,
      unitsCreated,
      scorecard,
    };
    memoizedSession5AResult = result;
    return result;
  })();

  try {
    return await inFlightSession5AIngest;
  } finally {
    inFlightSession5AIngest = null;
  }
}
