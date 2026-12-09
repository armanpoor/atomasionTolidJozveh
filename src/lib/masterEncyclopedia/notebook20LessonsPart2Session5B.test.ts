import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';

import {
  clearInMemoryMasterEncyclopediaStore,
  listMasterChapters,
  listMasterKnowledgeUnits,
  listMasterVolumes,
  setForceInMemoryMasterEncyclopedia,
} from '../../db/masterEncyclopediaRepository.ts';
import {
  ensureAllOfficialEncyclopediaIngested,
  resetCombustionIngestMemoCache,
} from './combustionKnockEgtNetworkIngestor.ts';
import { resetIranEcu14IngestorCache } from './iranEcuHistory14LessonsIngestor.ts';
import { resetNotebook5ChatsIngestorCache } from './notebook5ChatsIngestor.ts';
import { resetNotebook6ChatsSession4IngestorCache } from './notebook6ChatsSession4Ingestor.ts';
import { resetSession5AIngestMemoCache } from './notebook20LessonsPart1Ingestor.ts';
import {
  ensureNotebook20LessonsPart2Ingested,
  resetSession5BIngestMemoCache,
} from './notebook20LessonsPart2Ingestor.ts';
import {
  exportSession5BCleanJson,
  exportSession5BCleanMarkdown,
  exportSession5BDedupLedgerJson,
  exportSession5BMissingVisualsJson,
  exportSession5BMissingVisualsMarkdown,
  getPlannedSession5BBidirectionalCrossRefPairs,
  resetSession5BParserCache,
  runNotebook20LessonsPart2Parser,
} from '../harness/notebook20LessonsPart2Parser.ts';
import { normalizePersianDigits } from '../harness/crossCorpusDedupEngine.ts';
import { buildUnifiedAuditRegistrySnapshot } from '../harness/deterministicAuditRegistry.ts';
import {
  VOL_05_ADVANCED_REMAP_ID,
  VOL_09_DYNO_TOOLS_ID,
  VOL_10_REMAP_WINOLS_ID,
  splitLineWithFigureBlueprint,
} from './notebook20LessonsPart1Shared.ts';
import {
  CRISIS_TRIAGE_SCENARIOS,
  CH_S5B_DAMOS_A2L_LOOKALIKE_LOCK_ID,
  CH_S5B_DYNO_WIDEBAND_DRAGY_7RUNS_ID,
  CH_S5B_MANUAL_MAP_AXIS_FACTOR_ID,
  CH_S5B_POST_REMAP_CRISIS_ID,
  CH_S5B_TNM_KIT_ME744_7ZONES_ID,
  CH_S5B_WINOLS_SETUP_CHINESE_BOSCH_ID,
  DIAG_REVERSE_PRESETS,
  MULTIPLEX_RELEARN_PROTOCOLS,
  SESSION5B_CHAPTER_IDS,
  SESSION5B_EXPECTED_HALF2_FIGURES,
  SESSION5B_EXPECTED_HALF2_FOOTERS,
  SESSION5B_EXPECTED_HALF2_FORMULAS,
  SESSION5B_EXPECTED_HALF2_LESSONS,
  SESSION5B_EXPECTED_HALF2_PROMPTS,
  SESSION5B_EXPECTED_HALF2_RAW_BYTES,
  SESSION5B_EXPECTED_HALF2_SECTIONS,
  SESSION5B_OWNER_DISPLAY_NAME,
  SESSION5B_OWNER_EMAIL,
  SESSION5B_QUICK_SEARCH_CHIPS,
  SESSION5B_TOTAL_SOURCE_BYTES,
  SPARK_PLUG_DIAGNOSTIC_ATLAS,
  calcIdleHuntingRevertPlan,
  solveBilinear2DInterpolation,
  solveDiagToDumpReverse,
} from './notebook20LessonsPart2Shared.ts';
import {
  WORKSHOP_TRAP_AND_TOOL_BUG_REGISTRY,
  matchWorkshopTrapsAndToolBugs,
  resolveAnchor,
  resolveSession5BAnchorForQuery,
} from './automotiveDomainEngine.ts';
import {
  buildParsedBookForEncyclopedia,
  compileEncyclopediaToDocxBuffer,
} from './masterExporters.ts';

describe('Session 5B: 20-Lesson Book Part 2 (Lessons 11–20) Deterministic Integration', () => {
  it('1. Deterministic 0-LLM Parser: Exact Byte Conservation (479,518 B Half-2 / 947,891 B Total), Logical Order 11->20, SHA-256 & All Sensors PASS', () => {
    resetSession5BParserCache();
    const run1 = runNotebook20LessonsPart2Parser();
    resetSession5BParserCache();
    const run2 = runNotebook20LessonsPart2Parser();

    // Byte-for-byte determinism across independent runs
    assert.equal(run1.scorecard.sourceFileSha256, run2.scorecard.sourceFileSha256);
    assert.equal(run1.scorecard.outputSha256, run2.scorecard.outputSha256);
    assert.equal(run1.scorecard.sourceFileSha256.length, 64);
    assert.equal(run1.scorecard.outputSha256.length, 64);

    // Exact Byte Conservation Law
    const bc = run1.scorecard.byteConservation;
    assert.equal(bc.totalSourceBytes, SESSION5B_TOTAL_SOURCE_BYTES);
    assert.equal(bc.half2RawBytes, SESSION5B_EXPECTED_HALF2_RAW_BYTES);
    assert.equal(bc.half2ActiveBytes + bc.half2QuarantinedBytes, SESSION5B_EXPECTED_HALF2_RAW_BYTES);
    assert.equal(
      bc.half2ActiveBytes + bc.half2QuarantinedBytes + bc.half1AlreadyIngestedBytes + bc.tocQuarantinedBytes,
      SESSION5B_TOTAL_SOURCE_BYTES
    );
    assert.equal(bc.computedTotalBytes, SESSION5B_TOTAL_SOURCE_BYTES);
    assert.equal(bc.exactMatch, true);

    // Logical Reordering: Lesson 11 (from EOF lines 3080..3251) -> Lessons 12..17 -> 18 (P1+P2) -> 19 -> 20
    assert.equal(run1.scorecard.half2SectionsParsed, SESSION5B_EXPECTED_HALF2_SECTIONS);
    assert.equal(run1.scorecard.half2LogicalLessonsParsed, SESSION5B_EXPECTED_HALF2_LESSONS);
    assert.deepEqual(run1.scorecard.half2OrderedSequence, [11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);

    // Exclusive Sovereign Owner Attribution
    assert.equal(run1.scorecard.ownerEmail, SESSION5B_OWNER_EMAIL);
    assert.equal(run1.scorecard.ownerDisplayName, SESSION5B_OWNER_DISPLAY_NAME);

    // Parity across 44 figures, 11 footers, 20 AI continuation prompts, 9 $$ formula blocks
    assert.equal(run1.scorecard.half2FiguresCount, SESSION5B_EXPECTED_HALF2_FIGURES);
    assert.equal(run1.scorecard.half2AuditFootersCount, SESSION5B_EXPECTED_HALF2_FOOTERS);
    assert.equal(run1.scorecard.half2AiPromptsCount, SESSION5B_EXPECTED_HALF2_PROMPTS);
    assert.equal(run1.scorecard.half2FormulaBlocksCount, SESSION5B_EXPECTED_HALF2_FORMULAS);

    // All 5 verification sensors PASS
    assert.equal(run1.scorecard.allSensorsPassed, true);
    assert.equal(run1.scorecard.sensors.length, 5);
    for (const sensor of run1.scorecard.sensors) {
      assert.equal(
        sensor.status,
        'PASS',
        `Session 5B sensor failed: ${sensor.name} — ${sensor.summaryFa} (${JSON.stringify(sensor.details)})`
      );
    }
  });

  it('2. Quarantine Isolation, 11 Source Video Refs & Glued Figure 18-3 Split Parity', () => {
    const { scorecard, chapters } = runNotebook20LessonsPart2Parser();

    // Zero leakage of quarantined AI continuation prompts or embedded footers or Half-1 headings
    const allChapterText = chapters.map((c) => c.markdownBody).join('\n');
    for (const forbidden of [
      'آیا مایلید نگارش درس',
      'گزارش ممیزی پوشش ۱۰۰٪ منابع این فصل',
      'درس اول:',
      'درس دهم:',
    ]) {
      assert.ok(
        !allChapterText.includes(forbidden),
        `Forbidden quarantined/Half-1 marker leaked into Session 5B chapter body: ${forbidden}`
      );
    }

    // All 11 audit footers quarantined AND all 11 sourceVideoRefs extracted BEFORE quarantine
    const footerArtifacts = scorecard.removedArtifactsLedger.filter(
      (a) => a.category === 'embedded_source_audit_footer'
    );
    assert.equal(footerArtifacts.length, 11);
    const promptArtifacts = scorecard.removedArtifactsLedger.filter(
      (a) => a.category === 'ai_continuation_prompt'
    );
    assert.equal(promptArtifacts.length, 20);
    assert.equal(scorecard.sourceVideoRefs.length, 11);
    for (const vref of scorecard.sourceVideoRefs) {
      assert.ok(vref.lessonNumber >= 11 && vref.lessonNumber <= 20);
      assert.ok(vref.videoFileNames.length > 0, `Lesson ${vref.lessonNumber} missing video refs`);
    }

    // Verify glued Line 1287 figure 18-3 pattern splits cleanly without dropping prose
    const glued183 =
      '🖼️ **[شکل ۱۸-۳ | فایل مرجع: session 18 p1.mp4 | بخش ویدئو: نصب سنسور ناک | شرح تصویر/اسکرین‌شات مورد نیاز: نمای نصب سنسور پیزوالکتریک روی بلوک]در تست خودروهای توربو، نصب سنسور EGT بدون غلاف خطرناک است.**';
    const split = splitLineWithFigureBlueprint(glued183);
    assert.ok(split.blueprint !== null);
    assert.equal(split.blueprint?.figureCode, 'شکل ۱۸-۳');
    assert.ok(split.afterText.includes('در تست خودروهای توربو'));
  });

  it('3. CrossCorpusDedupEngine (62 Subsections), Zero Loss of Mandatory Technical Markers & Exporters', () => {
    const { scorecard, chapters } = runNotebook20LessonsPart2Parser();

    // Dedup summary covers all 62 H3 subsections across Lessons 11–20
    assert.equal(scorecard.dedupSummary.totalSubsectionsAudited, 62);
    assert.ok(scorecard.dedupSummary.exclusiveNewCount >= 45);
    assert.ok(scorecard.dedupSummary.deltaEnrichmentCount >= 5);
    assert.ok(scorecard.dedupSummary.alreadyCoveredCrossRefCount >= 2);
    assert.ok(scorecard.dedupSummary.duplicateBulkPreventedWords > 1500);

    // Verify all 44 Half-2 figures manifest & exporters
    assert.equal(scorecard.missingVisualsManifest.length, 44);
    const mdVisuals = exportSession5BMissingVisualsMarkdown();
    const jsonVisuals = exportSession5BMissingVisualsJson();
    assert.ok(mdVisuals.includes('۴۴') || mdVisuals.includes('44'));
    const parsedManifest = JSON.parse(jsonVisuals);
    assert.equal(parsedManifest.totalFigures, 44);
    assert.equal(parsedManifest.items.length, 44);

    assert.ok(exportSession5BCleanMarkdown().includes(SESSION5B_OWNER_EMAIL));
    assert.equal(JSON.parse(exportSession5BCleanJson()).sessionId, 'session5b_20l_part2');
    assert.equal(JSON.parse(exportSession5BDedupLedgerJson()).dedupDecisionLedger.length, 62);

    // Zero loss of mandatory technical markers from Lessons 11–20
    const normalizedChapterText = normalizePersianDigits(
      chapters.map((c) => c.markdownBody).join('\n')
    );
    for (const marker of [
      'WDmapi1100.dll',
      '438091',
      '0AD6D',
      '12,668',
      '4.391',
      'NOREAD',
      'C03SU4C2',
      'KARKHANEH1',
      'LSU 4.9',
      '107',
      'Dragy',
      'Boot Mode',
      'CRUISE',
    ]) {
      assert.ok(
        normalizedChapterText.includes(normalizePersianDigits(marker)),
        `Mandatory Session 5B technical detail missing: ${marker}`
      );
    }
  });

  it('4. Idempotent Ingestion: Strictly 8 Volumes (0 New), 6 Chapters in Vols 5/9/10, Owner Attribution & 12 Symmetric Bidirectional Pairs', async () => {
    setForceInMemoryMasterEncyclopedia(true);
    clearInMemoryMasterEncyclopediaStore();
    resetCombustionIngestMemoCache();
    resetIranEcu14IngestorCache();
    resetNotebook5ChatsIngestorCache();
    resetNotebook6ChatsSession4IngestorCache();
    resetSession5AIngestMemoCache();
    resetSession5BIngestMemoCache();

    await ensureAllOfficialEncyclopediaIngested();

    const volumes = await listMasterVolumes();
    // Strictly 0 new volumes beyond the 10 official volumes
    assert.equal(volumes.length, 10, `Expected 10 volumes, found ${volumes.length}`);

    const allChapters = await listMasterChapters();
    const allUnits = await listMasterKnowledgeUnits();
    const unitsByChapterId = new Map<string, typeof allUnits>();
    for (const u of allUnits) {
      const list = unitsByChapterId.get(u.chapterId) || [];
      list.push(u);
      unitsByChapterId.set(u.chapterId, list);
    }

    const expectedRoutes: Record<string, string> = {
      [CH_S5B_TNM_KIT_ME744_7ZONES_ID]: VOL_10_REMAP_WINOLS_ID,
      [CH_S5B_POST_REMAP_CRISIS_ID]: VOL_10_REMAP_WINOLS_ID,
      [CH_S5B_WINOLS_SETUP_CHINESE_BOSCH_ID]: VOL_05_ADVANCED_REMAP_ID,
      [CH_S5B_MANUAL_MAP_AXIS_FACTOR_ID]: VOL_05_ADVANCED_REMAP_ID,
      [CH_S5B_DAMOS_A2L_LOOKALIKE_LOCK_ID]: VOL_05_ADVANCED_REMAP_ID,
      [CH_S5B_DYNO_WIDEBAND_DRAGY_7RUNS_ID]: VOL_09_DYNO_TOOLS_ID,
    };

    for (const chId of SESSION5B_CHAPTER_IDS) {
      const ch = allChapters.find((c) => c.id === chId);
      assert.ok(ch, `Missing ingested Session 5B chapter: ${chId}`);
      assert.equal(ch.volumeId, expectedRoutes[chId]);

      const chUnits = unitsByChapterId.get(chId) || [];
      assert.ok(chUnits.length >= 1, `No units found in Session 5B chapter ${chId}`);
      for (const u of chUnits) {
        const meta = (u.technicalMetadataJson || {}) as Record<string, unknown>;
        assert.equal(meta.contributorEmail, SESSION5B_OWNER_EMAIL);
        assert.equal(meta.submittedByRole, 'owner');
      }
    }

    // Verify 12 symmetric bidirectional cross-reference pairs (24 directed links A <-> B)
    const plannedPairs = getPlannedSession5BBidirectionalCrossRefPairs();
    assert.equal(plannedPairs.length, 12);
    for (const pair of plannedPairs) {
      const aUnits = unitsByChapterId.get(pair.aChapterId) || [];
      const bUnits = unitsByChapterId.get(pair.bChapterId) || [];
      assert.ok(aUnits.length > 0, `Chapter A ${pair.aChapterId} has no units`);
      assert.ok(bUnits.length > 0, `Chapter B ${pair.bChapterId} has no units`);

      const aLinksToB = aUnits.some((u) => {
        const meta = (u.technicalMetadataJson || {}) as Record<string, unknown>;
        const refs = Array.isArray(meta.crossReferences)
          ? (meta.crossReferences as Array<{ targetChapterId?: string }>)
          : [];
        return refs.some((ref) => ref.targetChapterId === pair.bChapterId);
      });
      const bLinksToA = bUnits.some((u) => {
        const meta = (u.technicalMetadataJson || {}) as Record<string, unknown>;
        const refs = Array.isArray(meta.crossReferences)
          ? (meta.crossReferences as Array<{ targetChapterId?: string }>)
          : [];
        return refs.some((ref) => ref.targetChapterId === pair.aChapterId);
      });

      assert.equal(aLinksToB, true, `Missing forward cross-ref ${pair.aChapterId} -> ${pair.bChapterId}`);
      assert.equal(bLinksToA, true, `Missing reverse cross-ref ${pair.bChapterId} -> ${pair.aChapterId}`);
    }

    // Strict idempotency check
    resetSession5BIngestMemoCache();
    const secondRun = await ensureNotebook20LessonsPart2Ingested();
    assert.equal(secondRun.chaptersCreated, 0);
    assert.equal(secondRun.unitsCreated, 0);
  });

  it('5. 10 Anti-Brick Traps (trap-s5b-01..10), Intent Matching, Anchor Resolution & 14 Quick Search Chips', () => {
    const s5bTraps = WORKSHOP_TRAP_AND_TOOL_BUG_REGISTRY.filter((t) =>
      t.id.startsWith('trap-s5b-')
    );
    assert.equal(s5bTraps.length, 10, `Expected 10 Session 5B traps, found ${s5bTraps.length}`);

    // Intent matching checks across critical traps
    assert.ok(
      matchWorkshopTrapsAndToolBugs('winols 2.24 demo title bar').some(
        (t) => t.id === 'trap-s5b-01-winols-titlebar-demo-export'
      )
    );
    assert.ok(
      matchWorkshopTrapsAndToolBugs('آریو برلیانس آدرس me7').some(
        (t) => t.id === 'trap-s5b-02-ario-vs-brilliance-me7-address-swap'
      )
    );
    assert.ok(
      matchWorkshopTrapsAndToolBugs('close without saving damos').some(
        (t) => t.id === 'trap-s5b-03-close-without-saving-damos-corrupt'
      )
    );
    assert.ok(
      matchWorkshopTrapsAndToolBugs('حذف تمام بلوک های checksum بریک').some(
        (t) => t.id === 'trap-s5b-04-delete-all-checksum-blocks-brick'
      )
    );
    assert.ok(
      matchWorkshopTrapsAndToolBugs('wdmapi1100 titanium exe').some(
        (t) => t.id === 'trap-s5b-05-titanium-exe-moved-from-folder'
      )
    );
    assert.ok(
      matchWorkshopTrapsAndToolBugs('k4m ال۹۰ کپی دامپ').some(
        (t) => t.id === 'trap-s5b-06-k4m-l90-dump-cross-car-swap'
      )
    );
    assert.ok(
      matchWorkshopTrapsAndToolBugs('egt exposed نوک توربین').some(
        (t) => t.id === 'trap-s5b-07-exposed-egt-sensor-turbo-shred'
      )
    );
    assert.ok(
      matchWorkshopTrapsAndToolBugs('me7.4.4 ۳ دقیقه آداپتیشن').some(
        (t) => t.id === 'trap-s5b-08-me744-skip-3min-keyoff-throttle-limp'
      )
    );
    assert.ok(
      matchWorkshopTrapsAndToolBugs('immo off استوک رایت').some(
        (t) => t.id === 'trap-s5b-09-immo-off-overflashed-with-stock-brick'
      )
    );
    assert.ok(
      matchWorkshopTrapsAndToolBugs('۵۰۰۰ rpm برش دریچه پدال').some(
        (t) => t.id === 'trap-s5b-10-throttle-cut-over-5000rpm-pedal-load'
      )
    );

    // All 14 Quick Search Chips resolve to Session 5B anchors cleanly
    assert.equal(SESSION5B_QUICK_SEARCH_CHIPS.length, 14);
    for (const chip of SESSION5B_QUICK_SEARCH_CHIPS) {
      let resolved: string | null = null;
      let globalAnchor: string | null = null;
      for (const chId of SESSION5B_CHAPTER_IDS) {
        resolved = resolveSession5BAnchorForQuery(chId, chip);
        if (resolved) {
          globalAnchor = resolveAnchor(chId, chip);
          break;
        }
      }
      assert.ok(resolved, `Session 5B chip failed to resolve anchor: ${chip}`);
      assert.ok(globalAnchor, `Global resolveAnchor failed for Session 5B chip: ${chip}`);
    }
  });

  it('6. Pure Engineering Calculators: Tool 1 (Diag-to-Dump Reverse & 2D Bilinear) & Tool 2 (Crisis Triage, Idle 2x2 Revert, Multiplex Relearn, Spark Plug Atlas)', () => {
    // Tool 1 Presets (7 presets)
    assert.equal(DIAG_REVERSE_PRESETS.length, 7);

    // MVM 315 M7.8 Fan 97°C (Factor 0.75, Offset -48) -> Raw 193 -> Hex C1
    const mvm315 = solveDiagToDumpReverse({
      realValue: 97,
      factor: 0.75,
      offset: -48,
      bitWidth: 8,
      endianness: 'HiLo',
      signed: false,
    });
    assert.equal(mvm315.valid, true);
    assert.equal(mvm315.clampedDecimal, 193);
    assert.equal(mvm315.hexHiLo, 'C1');
    assert.ok(mvm315.lessonHintFa.includes('۱۹۳'));

    // Bosch ECT 102°C (Factor 0.75, Offset -48) -> Raw 200 -> Hex C8
    const ect102 = solveDiagToDumpReverse({
      realValue: 102,
      factor: 0.75,
      offset: -48,
      bitWidth: 8,
      endianness: 'HiLo',
      signed: false,
    });
    assert.equal(ect102.clampedDecimal, 200);
    assert.equal(ect102.hexHiLo, 'C8');

    // Stoichiometric AFR 14.7 (Factor 0.11484375) -> Raw 128 -> Hex 80
    const stoich147 = solveDiagToDumpReverse({
      realValue: 14.7,
      factor: 0.11484375,
      offset: 0,
      bitWidth: 8,
      endianness: 'HiLo',
      signed: false,
    });
    assert.equal(stoich147.clampedDecimal, 128);
    assert.equal(stoich147.hexHiLo, '80');

    // Lesson 12 2D Bilinear Interpolation midpoint check
    const bilin = solveBilinear2DInterpolation({
      x1: 2500,
      x2: 3000,
      y1: 40,
      y2: 60,
      q11: 22,
      q21: 26,
      q12: 18,
      q22: 20,
      x: 2750,
      y: 50,
    });
    assert.equal(bilin.valid, true);
    assert.equal(bilin.wx, 0.5);
    assert.equal(bilin.wy, 0.5);
    assert.equal(bilin.r1, 24);
    assert.equal(bilin.r2, 19);
    assert.equal(bilin.finalValue, 21.5);
    assert.equal(bilin.extrapolated, false);

    // Tool 2: 6 Crisis Triage Scenarios + 2 Multiplex Relearn Protocols + 5-State Spark Plug Atlas
    assert.equal(CRISIS_TRIAGE_SCENARIOS.length, 6);
    assert.equal(MULTIPLEX_RELEARN_PROTOCOLS.length, 2);
    assert.equal(MULTIPLEX_RELEARN_PROTOCOLS[0].keyOffRuleSeconds, 180);
    assert.equal(SPARK_PLUG_DIAGNOSTIC_ATLAS.length, 5);

    // Idle Hunting 2x2 revert (8x8 => 2*8 + 2*8 - 4 = 28 cells) & 1D 2-cell revert
    const plan2D = calcIdleHuntingRevertPlan({ rowsCount: 8, colsCount: 8, is1DMap: false });
    assert.equal(plan2D.is1DMap, false);
    assert.equal(plan2D.revertCellCount, 28);

    const plan1D = calcIdleHuntingRevertPlan({ rowsCount: 1, colsCount: 16, is1DMap: true });
    assert.equal(plan1D.is1DMap, true);
    assert.equal(plan1D.revertCellCount, 2);
    assert.deepEqual(plan1D.revertCellCoordinates, [
      { row: 0, col: 0 },
      { row: 0, col: 1 },
    ]);
  });

  it('7. DOCX Compilation Across Vols 5, 9, 10 & Unified 5-Session Deterministic Audit Registry', async () => {
    setForceInMemoryMasterEncyclopedia(true);
    clearInMemoryMasterEncyclopediaStore();
    resetCombustionIngestMemoCache();
    resetIranEcu14IngestorCache();
    resetNotebook5ChatsIngestorCache();
    resetNotebook6ChatsSession4IngestorCache();
    resetSession5AIngestMemoCache();
    resetSession5BIngestMemoCache();

    await ensureAllOfficialEncyclopediaIngested();

    const volumes = await listMasterVolumes();
    const allChapters = await listMasterChapters();
    const allUnits = await listMasterKnowledgeUnits();

    for (const targetVolId of [
      VOL_05_ADVANCED_REMAP_ID,
      VOL_09_DYNO_TOOLS_ID,
      VOL_10_REMAP_WINOLS_ID,
    ] as const) {
      const volChapters = allChapters.filter((c) => c.volumeId === targetVolId);
      const volUnits = allUnits.filter((u) => u.volumeId === targetVolId);

      const parsedBook = buildParsedBookForEncyclopedia({
        volumes,
        chapters: volChapters,
        units: volUnits,
        volumeId: targetVolId,
      });
      const blueprintCallouts = parsedBook.chapters
        .flatMap((c) => c.sections)
        .flatMap((s) => s.blocks)
        .concat(parsedBook.chapters.flatMap((c) => c.introBlocks))
        .filter((b) => b.type === 'callout' && b.title.includes('بلوپرینت شکل مرجع'));
      assert.ok(
        blueprintCallouts.length >= 5,
        `Expected DOCX blueprint callouts in ${targetVolId}, got ${blueprintCallouts.length}`
      );

      const docxBuffer = await compileEncyclopediaToDocxBuffer({
        volumes,
        chapters: volChapters,
        units: volUnits,
        volumeId: targetVolId,
      });
      assert.ok(docxBuffer.length > 5000);
      assert.equal(docxBuffer[0], 0x50); // 'P'
      assert.equal(docxBuffer[1], 0x4b); // 'K'
      const zip = await JSZip.loadAsync(docxBuffer);
      const docXml = await zip.file('word/document.xml')?.async('string');
      assert.ok(docXml && docXml.includes('بلوپرینت شکل مرجع'));
    }

    // Unified 5-Session Deterministic Audit Registry
    const registry = buildUnifiedAuditRegistrySnapshot();
    assert.equal(registry.totalSessions, 5);
    assert.equal(registry.allSessionsHealthy, true);
    const sessionIds = registry.sessions.map((s) => s.sessionId);
    for (const expectedId of [
      'session2_ecu14',
      'session3_nb5',
      'session4_6chats',
      'session5a_20l_part1',
      'session5b_20l_part2',
    ] as const) {
      assert.ok(sessionIds.includes(expectedId), `Missing ${expectedId} in audit registry`);
    }
    assert.equal(registry.aggregateTelemetry.totalPendingFigureBlueprints, 87);
    assert.equal(registry.aggregateTelemetry.totalPendingFigureBlueprintsPart1, 43);
    assert.equal(registry.aggregateTelemetry.totalPendingFigureBlueprintsPart2, 44);
    assert.equal(registry.aggregateTelemetry.totalDeferredPart2Words, 0);
    assert.equal(registry.aggregateTelemetry.totalDedupSubsectionsAudited, 118);
    assert.ok(registry.aggregateTelemetry.totalAntiBrickTrapsInRegistry >= 40);
  });
});
