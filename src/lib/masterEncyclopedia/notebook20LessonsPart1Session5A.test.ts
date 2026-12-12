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
import {
  ensureNotebook20LessonsPart1Ingested,
  resetSession5AIngestMemoCache,
} from './notebook20LessonsPart1Ingestor.ts';
import {
  exportSession5ACleanJson,
  exportSession5ACleanMarkdown,
  exportSession5ADedupLedgerJson,
  exportSession5AMissingVisualsJson,
  exportSession5AMissingVisualsMarkdown,
  getPlannedSession5ABidirectionalCrossRefPairs,
  resetSession5AParserCache,
  runNotebook20LessonsPart1Parser,
} from '../harness/notebook20LessonsPart1Parser.ts';
import { buildUnifiedAuditRegistrySnapshot } from '../harness/deterministicAuditRegistry.ts';
import {
  buildPreRemapIntakeFormText,
  calcBaseMapSafeZone,
  calcDrivetrainAndHorsepower,
  CH_S5A_DYNAMIC_LIVE_DATA_IRAN_ID,
  CH_S5A_ECU_BINARY_HEX_ENDIAN_ID,
  CH_S5A_LABEL_IPCO_BOSCH_AECS_DELTA_ID,
  CH_S5A_MECHANICAL_FUEL_BASEMAP_ID,
  CH_S5A_PHILOSOPHY_STAGES_ID,
  CH_S5A_STATIC_CHECKLIST_MUX_IMMO_ID,
  CH_S5A_TORQUE_KNOCK_PLUGS_ID,
  compareSparkPlugHeatRange,
  computePreRemapOverallVerdict,
  convertEcuNumericBuffer,
  evaluateCompressionTest,
  evaluateFuelSystemTest,
  evaluateLiveDataHealth,
  parseHexPairToDecimal,
  PRE_REMAP_11_POINT_CHECKLIST,
  SESSION5A_CHAPTER_IDS,
  SESSION5A_EXPECTED_HALF1_FIGURES,
  SESSION5A_EXPECTED_HALF1_FORMULAS,
  SESSION5A_EXPECTED_HALF1_LESSONS,
  SESSION5A_EXPECTED_HALF2_FIGURES,
  SESSION5A_OWNER_DISPLAY_NAME,
  SESSION5A_OWNER_EMAIL,
  SESSION5A_QUICK_SEARCH_CHIPS,
  SESSION5A_TOTAL_SOURCE_BYTES,
  splitLineWithFigureBlueprint,
  VOL_01_ENGINE_MECHANICS_ID,
  VOL_03_DIAGNOSTICS_DTC_ID,
  VOL_04_ECU_FUNDAMENTALS_ID,
  VOL_10_REMAP_WINOLS_ID,
} from './notebook20LessonsPart1Shared.ts';
import {
  matchWorkshopTrapsAndToolBugs,
  resolveAnchor,
  resolveSession5AAnchorForQuery,
  WORKSHOP_TRAP_AND_TOOL_BUG_REGISTRY,
} from './automotiveDomainEngine.ts';
import {
  buildParsedBookForEncyclopedia,
  compileEncyclopediaToDocxBuffer,
} from './masterExporters.ts';

describe('Session 5A: 20-Lesson Book Part 1 (Lessons 1–10) Deterministic Integration', () => {
  it('1. Deterministic 0-LLM Parser: Exact Byte Conservation (947,891 B), Logical Reordering 1->10, SHA-256 Stability & All Sensors PASS', () => {
    resetSession5AParserCache();
    const run1 = runNotebook20LessonsPart1Parser();
    resetSession5AParserCache();
    const run2 = runNotebook20LessonsPart1Parser();

    // Byte-for-byte determinism across independent runs
    assert.equal(run1.scorecard.sourceFileSha256, run2.scorecard.sourceFileSha256);
    assert.equal(run1.scorecard.outputSha256, run2.scorecard.outputSha256);
    assert.equal(run1.scorecard.sourceFileSha256.length, 64);
    assert.equal(run1.scorecard.outputSha256.length, 64);

    // Exact byte conservation equation
    const bc = run1.scorecard.byteConservation;
    assert.equal(bc.totalSourceBytes, SESSION5A_TOTAL_SOURCE_BYTES);
    assert.equal(
      bc.half1ActiveBytes + bc.deferredToPart2Bytes + bc.quarantinedArtifactBytes,
      SESSION5A_TOTAL_SOURCE_BYTES
    );
    assert.equal(bc.computedTotalBytes, SESSION5A_TOTAL_SOURCE_BYTES);
    assert.equal(bc.exactMatch, true);

    // Logical reordering: Lesson 1 -> Lesson 2 -> ... -> Lesson 10
    assert.equal(run1.scorecard.half1LessonsParsed, SESSION5A_EXPECTED_HALF1_LESSONS);
    assert.deepEqual(run1.scorecard.half1OrderedSequence, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    assert.equal(run1.scorecard.outlineValidatedLessons.length, 10);

    // Exclusive sovereign owner attribution
    assert.equal(run1.scorecard.ownerEmail, SESSION5A_OWNER_EMAIL);
    assert.equal(run1.scorecard.ownerDisplayName, SESSION5A_OWNER_DISPLAY_NAME);

    // Half 1 figure blueprints & formulas
    assert.equal(run1.scorecard.half1FiguresCount, SESSION5A_EXPECTED_HALF1_FIGURES);
    assert.equal(run1.scorecard.half1FormulaBlocksCount, SESSION5A_EXPECTED_HALF1_FORMULAS);

    // All sensors PASS
    assert.equal(run1.scorecard.allSensorsPassed, true);
    assert.equal(run1.scorecard.sensors.length, 5);
    for (const sensor of run1.scorecard.sensors) {
      assert.equal(
        sensor.status,
        'PASS',
        `Session 5A sensor failed: ${sensor.name} — ${sensor.summaryFa} (${JSON.stringify(sensor.details)})`
      );
    }
  });

  it('2. Strict Half-2 Isolation (DeferredToPart2Ledger), Quarantine Ledger & Source Video Refs Preservation', () => {
    const { scorecard, chapters } = runNotebook20LessonsPart1Parser();

    // DeferredToPart2Ledger holds Lessons 11–20 (11 segments including L18 Part 1 & Part 2)
    assert.equal(scorecard.deferredToPart2Ledger.length, 11);
    assert.equal(scorecard.half2DeferredFiguresCount, SESSION5A_EXPECTED_HALF2_FIGURES);
    assert.ok(scorecard.half2DeferredWordCount >= 49000);
    for (const def of scorecard.deferredToPart2Ledger) {
      assert.ok(def.lessonNumber >= 11 && def.lessonNumber <= 20);
      assert.equal(def.deferredToSession, '5B');
      assert.equal(def.sha256.length, 64);
      assert.ok(def.byteLength > 0);
      assert.ok(def.lineEnd >= def.lineStart);
    }

    // Zero leakage of Half 2 lesson headings or quarantined AI continuation prompts into active chapters
    const allChapterText = chapters.map((c) => c.markdownBody).join('\n');
    for (const forbidden of [
      'آیا مایلید نگارش درس',
      'گزارش ممیزی پوشش ۱۰۰٪ منابع این فصل',
      'درس یازدهم:',
      'درس دوازدهم:',
      'درس سیزدهم:',
      'درس بیستم:',
    ]) {
      assert.ok(
        !allChapterText.includes(forbidden),
        `Forbidden quarantined/Half-2 marker leaked into active chapter body: ${forbidden}`
      );
    }

    // All 4 quarantine categories recorded in RemovedArtifactsLedger
    const categories = new Set(scorecard.removedArtifactsLedger.map((a) => a.category));
    assert.ok(categories.has('external_notebook_toc'));
    assert.ok(categories.has('internal_master_outline'));
    assert.ok(categories.has('embedded_source_audit_footer'));
    assert.ok(categories.has('ai_continuation_prompt'));

    // Exactly 10 embedded source audit footers quarantined AND 10 sourceVideoRefs extracted BEFORE quarantine
    const footerArtifacts = scorecard.removedArtifactsLedger.filter(
      (a) => a.category === 'embedded_source_audit_footer'
    );
    assert.equal(footerArtifacts.length, 10);
    assert.equal(scorecard.sourceVideoRefs.length, 10);
    for (const vref of scorecard.sourceVideoRefs) {
      assert.ok(vref.lessonNumber >= 1 && vref.lessonNumber <= 10);
      assert.ok(vref.videoFileNames.length > 0, `Lesson ${vref.lessonNumber} missing extracted video refs`);
    }
  });

  it('3. CrossCorpusDedupEngine (56 Subsections) & Glued Figure Blueprint Parser (43/43 Clean Cards)', () => {
    const { scorecard, chapters } = runNotebook20LessonsPart1Parser();

    // Dedup summary covers all 56 numbered H3 subsections across Lessons 1-10
    assert.equal(scorecard.dedupSummary.totalSubsectionsAudited, 56);
    assert.ok(scorecard.dedupSummary.exclusiveNewCount >= 40);
    assert.ok(scorecard.dedupSummary.deltaEnrichmentCount >= 5);
    assert.ok(scorecard.dedupSummary.alreadyCoveredCrossRefCount >= 3);
    assert.ok(scorecard.dedupSummary.duplicateBulkPreventedWords > 1500);

    // Verify glued figure blueprint detachment handles real glued pattern cleanly with zero dropped text
    const gluedSample =
      '🖼️ **[شکل ۱-۲ | فایل مرجع: session1.mp4 | بخش ویدئو: معماری | شرح تصویر/اسکرین‌شات مورد نیاز: نمای برد ایسیو]۱. پردازنده مرکزی (MCU) قلب تپنده سیستم است.**';
    const split = splitLineWithFigureBlueprint(gluedSample);
    assert.ok(split.blueprint !== null);
    assert.equal(split.blueprint?.figureCode, 'شکل ۱-۲');
    assert.ok(split.afterText.includes('۱. پردازنده مرکزی (MCU)'));

    // Verify all 43 Half-1 figure blueprints are present in manifest and exports work cleanly
    assert.equal(scorecard.missingVisualsManifest.length, 43);
    const mdExport = exportSession5AMissingVisualsMarkdown();
    const jsonExport = exportSession5AMissingVisualsJson();
    assert.ok(mdExport.includes('مانیفست جامع ۴۳ شکل'));
    const parsedManifest = JSON.parse(jsonExport);
    assert.equal(parsedManifest.totalFigures, 43);
    assert.equal(parsedManifest.items.length, 43);

    // Clean exporters return valid non-empty content
    assert.ok(exportSession5ACleanMarkdown().includes(SESSION5A_OWNER_EMAIL));
    assert.equal(JSON.parse(exportSession5ACleanJson()).sessionId, 'session5a_20l_part1');
    assert.equal(JSON.parse(exportSession5ADedupLedgerJson()).dedupDecisionLedger.length, 56);

    // Verify zero loss of mandatory exclusive technical markers across injected chapters
    const allChapterText = chapters.map((c) => c.markdownBody).join('\n');
    for (const marker of [
      'Remap Gap',
      '03 E8',
      '7127',
      'Pre-ignition',
      'NGK',
      'Partial Dump',
      'IPCO',
      'K4M',
      'پمپ خلاء',
      'TPROT',
      'Base Map',
      'Wet Compression',
    ]) {
      assert.ok(
        allChapterText.includes(marker),
        `Mandatory exclusive Session 5A technical detail missing: ${marker}`
      );
    }
  });

  it('4. Idempotent Ingestion: 0 New Volumes, 7 Chapters in 4 Existing Volumes, Owner Attribution & 100% Symmetric Bidirectional Cross-Refs', async () => {
    setForceInMemoryMasterEncyclopedia(true);
    clearInMemoryMasterEncyclopediaStore();
    resetCombustionIngestMemoCache();
    resetIranEcu14IngestorCache();
    resetNotebook5ChatsIngestorCache();
    resetNotebook6ChatsSession4IngestorCache();
    resetSession5AIngestMemoCache();

    await ensureAllOfficialEncyclopediaIngested();

    const volumes = await listMasterVolumes();
    // Strictly ZERO new volumes created beyond the official 10-volume encyclopedia
    assert.equal(volumes.length, 10, `Expected 10 official volumes, got ${volumes.length}`);

    const allChapters = await listMasterChapters();
    const allUnits = await listMasterKnowledgeUnits();
    const unitsByChapterId = new Map<string, typeof allUnits>();
    for (const u of allUnits) {
      const list = unitsByChapterId.get(u.chapterId) || [];
      list.push(u);
      unitsByChapterId.set(u.chapterId, list);
    }

    // Verify all 7 Session 5A chapters/sources exist in their canonical 10-volume matrix homes
    const {
      collectRecordedSourceOriginIds,
      resolveCanonicalChapterTarget,
    } = await import('./canonicalMatrixRedirect.ts');
    const VOL_05_REMAP_FOUNDATIONS_ID = 'vol-ref-05-advanced-remap-winols';
    const recordedOrigins = collectRecordedSourceOriginIds(allUnits);

    const expectedRoutes: Record<string, { volumeId: string; chapterId: string }> = {
      [CH_S5A_PHILOSOPHY_STAGES_ID]: {
        volumeId: VOL_05_REMAP_FOUNDATIONS_ID,
        chapterId: CH_S5A_PHILOSOPHY_STAGES_ID,
      },
      [CH_S5A_ECU_BINARY_HEX_ENDIAN_ID]: {
        volumeId: VOL_05_REMAP_FOUNDATIONS_ID,
        chapterId: CH_S5A_ECU_BINARY_HEX_ENDIAN_ID,
      },
      [CH_S5A_TORQUE_KNOCK_PLUGS_ID]: {
        volumeId: VOL_01_ENGINE_MECHANICS_ID,
        chapterId: 'vol-ref-01-engine-mechanics-ch-7',
      },
      [CH_S5A_LABEL_IPCO_BOSCH_AECS_DELTA_ID]: {
        volumeId: VOL_04_ECU_FUNDAMENTALS_ID,
        chapterId: CH_S5A_LABEL_IPCO_BOSCH_AECS_DELTA_ID,
      },
      [CH_S5A_STATIC_CHECKLIST_MUX_IMMO_ID]: {
        volumeId: VOL_05_REMAP_FOUNDATIONS_ID,
        chapterId: CH_S5A_STATIC_CHECKLIST_MUX_IMMO_ID,
      },
      [CH_S5A_DYNAMIC_LIVE_DATA_IRAN_ID]: {
        volumeId: VOL_03_DIAGNOSTICS_DTC_ID,
        chapterId: CH_S5A_DYNAMIC_LIVE_DATA_IRAN_ID,
      },
      [CH_S5A_MECHANICAL_FUEL_BASEMAP_ID]: {
        volumeId: VOL_01_ENGINE_MECHANICS_ID,
        chapterId: 'vol-ref-01-engine-mechanics-ch-3',
      },
    };

    for (const chId of SESSION5A_CHAPTER_IDS) {
      const expected = expectedRoutes[chId];
      assert.ok(recordedOrigins.has(chId), `Origin ${chId} must be preserved in sourceOriginIds`);
      const ch = allChapters.find((c) => c.id === expected.chapterId);
      assert.ok(ch, `Missing canonical destination chapter ${expected.chapterId} for ${chId}`);
      assert.equal(ch.volumeId, expected.volumeId);

      const chUnits = unitsByChapterId.get(expected.chapterId) || [];
      assert.ok(chUnits.length >= 1, `No units found in canonical chapter ${expected.chapterId}`);
      for (const u of chUnits) {
        const meta = (u.technicalMetadataJson || {}) as Record<string, unknown>;
        assert.equal(meta.contributorEmail, SESSION5A_OWNER_EMAIL);
        assert.equal(meta.submittedByRole, 'owner');
      }
    }

    // Verify 100% symmetric bidirectional cross-references (A -> B AND B -> A) across canonical endpoints
    const plannedPairs = getPlannedSession5ABidirectionalCrossRefPairs();
    assert.equal(plannedPairs.length, 14);
    for (const pair of plannedPairs) {
      const aCanon = resolveCanonicalChapterTarget(pair.aVolumeId, pair.aChapterId).targetChapterId;
      const bCanon = resolveCanonicalChapterTarget(pair.bVolumeId, pair.bChapterId).targetChapterId;
      if (aCanon === bCanon) continue;

      const aUnits = unitsByChapterId.get(aCanon) || [];
      const bUnits = unitsByChapterId.get(bCanon) || [];
      assert.ok(aUnits.length > 0, `Canonical Chapter A ${aCanon} has no units`);
      assert.ok(bUnits.length > 0, `Canonical Chapter B ${bCanon} has no units`);

      const aLinksToB = aUnits.some((u) => {
        const meta = (u.technicalMetadataJson || {}) as Record<string, unknown>;
        const refs = Array.isArray(meta.crossReferences)
          ? (meta.crossReferences as Array<{ targetChapterId?: string }>)
          : [];
        return refs.some((ref) => ref.targetChapterId === bCanon);
      });
      const bLinksToA = bUnits.some((u) => {
        const meta = (u.technicalMetadataJson || {}) as Record<string, unknown>;
        const refs = Array.isArray(meta.crossReferences)
          ? (meta.crossReferences as Array<{ targetChapterId?: string }>)
          : [];
        return refs.some((ref) => ref.targetChapterId === aCanon);
      });
      assert.equal(aLinksToB, true, `Missing canonical forward cross-ref ${aCanon} -> ${bCanon}`);
      assert.equal(bLinksToA, true, `Missing canonical reverse cross-ref ${bCanon} -> ${aCanon}`);
    }

    // Idempotency: reset memo and run Session 5A ingestor a second time -> 0 new chapters, 0 new units
    resetSession5AIngestMemoCache();
    const secondRun = await ensureNotebook20LessonsPart1Ingested();
    assert.equal(secondRun.chaptersCreated, 0);
    assert.equal(secondRun.unitsCreated, 0);
  });

  it('5. 10 Anti-Brick Traps (trap-s5a-*), Session 5A Anchor Resolution & Quick Search Chips', () => {
    const s5aTraps = WORKSHOP_TRAP_AND_TOOL_BUG_REGISTRY.filter((t) =>
      t.id.startsWith('trap-s5a-')
    );
    assert.equal(s5aTraps.length, 10, `Expected 10 Session 5A traps, found ${s5aTraps.length}`);

    // Spot-check intent matching across critical Session 5A traps
    assert.ok(
      matchWorkshopTrapsAndToolBugs('map 400 mbar ریمپ').some(
        (t) => t.id === 'trap-s5a-map-over-400mbar-no-remap'
      )
    );
    assert.ok(
      matchWorkshopTrapsAndToolBugs('خواندن جدول 16bit در مد 8bit lohi').some(
        (t) => t.id === 'trap-s5a-16bit-in-8bit-buffer-corrupt'
      )
    );
    assert.ok(
      matchWorkshopTrapsAndToolBugs('aecs پمپ خلاء وکیوم دنا').some(
        (t) => t.id === 'trap-s5a-aecs-denap-turbo-3variants'
      )
    );
    assert.ok(
      matchWorkshopTrapsAndToolBugs('k4m ال۹۰ انتقال فایل').some(
        (t) => t.id === 'trap-s5a-k4m-l90-cross-car-dump'
      )
    );
    assert.ok(
      matchWorkshopTrapsAndToolBugs('pop bang کاتالیزور 1000').some(
        (t) => t.id === 'trap-s5a-popbang-catalyst-melt-1000c'
      )
    );
    assert.ok(
      matchWorkshopTrapsAndToolBugs('torque-based limp mode optimum torque').some(
        (t) => t.id === 'trap-s5a-torque-based-pedal-without-optimum-limp'
      )
    );

    // Every Session 5A quick search chip resolves to a deterministic Session 5A anchor
    assert.equal(SESSION5A_QUICK_SEARCH_CHIPS.length, 12);
    for (const chip of SESSION5A_QUICK_SEARCH_CHIPS) {
      let resolved: string | null = null;
      let globalAnchor: string | null = null;
      for (const chId of SESSION5A_CHAPTER_IDS) {
        resolved = resolveSession5AAnchorForQuery(chId, chip);
        if (resolved) {
          globalAnchor = resolveAnchor(chId, chip);
          break;
        }
      }
      assert.ok(resolved, `Session 5A chip failed to resolve anchor: ${chip}`);
      assert.ok(globalAnchor, `Global resolveAnchor failed for Session 5A chip: ${chip}`);
    }
  });

  it('6. Pure Engineering Calculators: Tool 1 (Pre-Remap Checklist & Live Data) & Tool 2 (Buffer/Endian, 7127 HP, Base Map, NGK ⇄ Bosch)', () => {
    // Tool 1: 11-point checklist
    assert.equal(PRE_REMAP_11_POINT_CHECKLIST.length, 11);

    // Tool 1: MAP > 400 mbar triggers STOP
    const stopLive = evaluateLiveDataHealth({
      engineCode: 'TU5',
      mapIdleMbar: 435,
      stftPct: 1.5,
      ltftPct: 2.0,
      o2IdleMinV: 0.12,
      o2IdleMaxV: 0.85,
      o2OverrunDropToZero: true,
      knockRetardIdleDeg: 0,
    });
    assert.equal(stopLive.verdict, 'STOP');
    assert.ok(stopLive.findings.some((f) => f.code === 'MAP_OVER_400_MBAR'));

    // Tool 1: EF7 normal MAF ~10 kg/h + oversized throttle clinical detection (TPS 55% -> MAP 950 mbar)
    const ef7Throttle = evaluateLiveDataHealth({
      engineCode: 'EF7',
      mapIdleMbar: 350,
      mafIdleKgh: 10.2,
      stftPct: 1.0,
      ltftPct: -1.5,
      o2IdleMinV: 0.1,
      o2IdleMaxV: 0.88,
      o2OverrunDropToZero: true,
      knockRetardIdleDeg: 0,
      tpsAtMapSaturationPct: 55,
      mapAtHalfTpsMbar: 950,
      baroMbar: 980,
    });
    assert.equal(ef7Throttle.oversizedThrottleDetected, true);
    assert.equal(ef7Throttle.verdict, 'CONDITIONAL');
    assert.ok(ef7Throttle.findings.some((f) => f.code === 'MAF_OK'));

    // Tool 1: Compression > 10% STOP + Wet Compression interpretation (ring vs valve)
    const ringWearComp = evaluateCompressionTest([12.5, 12.2, 9.8, 12.4], [12.6, 12.3, 12.1, 12.5]);
    assert.equal(ringWearComp.exceeds10PctRedline, true);
    assert.ok(ringWearComp.wetInterpretationFa?.includes('رینگ پیستون'));

    const valveLeakComp = evaluateCompressionTest([12.5, 12.2, 9.8, 12.4], [12.6, 12.3, 10.1, 12.5]);
    assert.ok(valveLeakComp.wetInterpretationFa?.includes('سوپاپ'));

    // Tool 1: 3-way fuel test + overall verdict + intake form export
    const fuelOk = evaluateFuelSystemTest({
      railPressureBar: 3.8,
      flowRateLh: 105,
      residualHoldOk: true,
    });
    assert.equal(fuelOk.verdict, 'PASS');

    const overallStop = computePreRemapOverallVerdict({
      checkedStepIds: PRE_REMAP_11_POINT_CHECKLIST.map((x) => x.id),
      liveData: stopLive,
      compression: ringWearComp,
      fuel: fuelOk,
    });
    assert.equal(overallStop.verdict, 'STOP');

    const intakeText = buildPreRemapIntakeFormText({
      vehicleModel: 'پژو ۲۰۷ TU5',
      plateOrVin: 'IR-123456',
      ecuModel: 'Bosch ME7.4.4',
      odometerKm: '98000',
      engineCode: 'TU5',
      verdictLabelFa: overallStop.verdictLabelFa,
      checkedCount: 11,
      liveData: stopLive,
      compression: ringWearComp,
      fuel: fuelOk,
    });
    assert.ok(intakeText.includes('پژو ۲۰۷ TU5'));
    assert.ok(intakeText.includes('MAP_OVER_400_MBAR') || intakeText.includes('خط قرمز MAP'));

    // Tool 2: 16-bit Hex / Endian (1000 => 03 E8 HiLo / E8 03 LoHi) + 8-bit misread warning
    const buf1000 = convertEcuNumericBuffer(1000, '16bit');
    assert.equal(buf1000.hexBigEndianHiLo, '03 E8');
    assert.equal(buf1000.hexLittleEndianLoHi, 'E8 03');
    assert.deepEqual(buf1000.misreadAsTwo8BitValues, [3, 232]);
    assert.equal(parseHexPairToDecimal('E8 03', 'LoHi').decimal, 1000);
    assert.equal(parseHexPairToDecimal('03 E8', 'HiLo').decimal, 1000);

    // Tool 2: Drivetrain loss (FWD/RWD/AWD) + HP = (Torque * RPM) / 7127
    const dynoFwd = calcDrivetrainAndHorsepower({
      mode: 'bhp_to_whp',
      powerInput: 120,
      drivetrain: 'FWD',
      customLossPct: 15,
      torqueNm: 155,
      rpm: 5800,
    });
    assert.equal(dynoFwd.whp, 102);
    assert.equal(dynoFwd.calculatedHpFromTorqueRpm, Number(((155 * 5800) / 7127).toFixed(2)));

    // Tool 2: Base Map Safe Zone (+5..10% fuel, -5..10% spark)
    const safeBase = calcBaseMapSafeZone({
      stockFuelValue: 100,
      fuelEnrichmentPct: 8,
      stockAdvanceDeg: 25,
      sparkRetardPct: 7,
    });
    assert.equal(safeBase.overallSafe, true);
    assert.equal(safeBase.targetFuelValue, 108);
    assert.equal(safeBase.targetSparkDeg, 23.25);

    const unsafeBase = calcBaseMapSafeZone({
      stockFuelValue: 100,
      fuelEnrichmentPct: 2,
      stockAdvanceDeg: 25,
      sparkRetardPct: 15,
    });
    assert.equal(unsafeBase.overallSafe, false);

    // Tool 2: Inverse NGK <-> Bosch heat range comparator
    const ngk7 = compareSparkPlugHeatRange('NGK', 7);
    assert.equal(ngk7.matchedPair.boschCode, 6);
    const bosch5 = compareSparkPlugHeatRange('Bosch', 5);
    assert.equal(bosch5.matchedPair.ngkCode, 8);
  });

  it('7. DOCX Compilation with Standardized Figure Blueprint Callouts & Unified 4-Session Audit Registry', async () => {
    setForceInMemoryMasterEncyclopedia(true);
    clearInMemoryMasterEncyclopediaStore();
    resetCombustionIngestMemoCache();
    resetIranEcu14IngestorCache();
    resetNotebook5ChatsIngestorCache();
    resetNotebook6ChatsSession4IngestorCache();
    resetSession5AIngestMemoCache();

    await ensureAllOfficialEncyclopediaIngested();

    const volumes = await listMasterVolumes();
    const allChapters = await listMasterChapters();
    const allUnits = await listMasterKnowledgeUnits();

    // Verify Vol 10 (contains Lesson 1, 2, 5 with Figure Blueprints) builds DOCX callout boxes cleanly
    const vol10 = volumes.find((v) => v.id === VOL_10_REMAP_WINOLS_ID);
    assert.ok(vol10);
    const vol10Chapters = allChapters.filter((c) => c.volumeId === vol10.id);
    const vol10Units = allUnits.filter((u) => u.volumeId === vol10.id);

    const parsedBook = buildParsedBookForEncyclopedia({
      volumes,
      chapters: vol10Chapters,
      units: vol10Units,
      volumeId: VOL_10_REMAP_WINOLS_ID,
    });
    const blueprintCallouts = parsedBook.chapters
      .flatMap((c) => c.sections)
      .flatMap((s) => s.blocks)
      .concat(parsedBook.chapters.flatMap((c) => c.introBlocks))
      .filter((b) => b.type === 'callout' && b.title.includes('بلوپرینت شکل مرجع'));
    assert.ok(
      blueprintCallouts.length >= 10,
      `Expected standardized DOCX figure blueprint callouts in Vol 10, got ${blueprintCallouts.length}`
    );

    // Compile actual DOCX ZIP binary and confirm valid Word document XML
    const docxBuffer = await compileEncyclopediaToDocxBuffer({
      volumes,
      chapters: vol10Chapters,
      units: vol10Units,
      volumeId: VOL_10_REMAP_WINOLS_ID,
    });
    assert.ok(docxBuffer.length > 5000);
    assert.equal(docxBuffer[0], 0x50); // 'P'
    assert.equal(docxBuffer[1], 0x4b); // 'K'
    const zip = await JSZip.loadAsync(docxBuffer);
    const docXml = await zip.file('word/document.xml')?.async('string');
    assert.ok(docXml && docXml.includes('بلوپرینت شکل مرجع'));

    // Unified Deterministic Audit Registry aggregates Sessions 2, 3, 4, 5A (and 5B when registered)
    const registry = buildUnifiedAuditRegistrySnapshot();
    assert.ok(registry.totalSessions >= 4);
    assert.equal(registry.allSessionsHealthy, true);
    const sessionIds = registry.sessions.map((s) => s.sessionId);
    for (const expectedId of [
      'session2_ecu14',
      'session3_nb5',
      'session4_6chats',
      'session5a_20l_part1',
    ] as const) {
      assert.ok(sessionIds.includes(expectedId), `Missing ${expectedId} in audit registry`);
    }
    assert.ok(registry.aggregateTelemetry.totalPendingFigureBlueprints >= 43);
    assert.equal(registry.aggregateTelemetry.totalPendingFigureBlueprintsPart1 ?? 43, 43);
    assert.ok(registry.aggregateTelemetry.totalDedupSubsectionsAudited >= 56);
    assert.ok(registry.aggregateTelemetry.totalAntiBrickTrapsInRegistry >= 30);
  });
});
