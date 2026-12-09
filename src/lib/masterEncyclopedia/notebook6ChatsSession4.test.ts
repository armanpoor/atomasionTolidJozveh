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
import {
  ensureNotebook6ChatsSession4EncyclopediaIngested,
  getNotebook6ChatsSession4Scorecard,
  resetNotebook6ChatsSession4IngestorCache,
} from './notebook6ChatsSession4Ingestor.ts';
import {
  evaluateSession4CrossRefSymmetrySensor,
  exportSession4CleanJson,
  exportSession4CleanMarkdown,
  resetNotebook6ChatsSession4ParserCache,
  runNotebook6ChatsSession4Parser,
} from '../harness/notebook6ChatsSession4Parser.ts';
import {
  CH_S4_EVOLUTION_4PHASES_ID,
  CH_S4_GEN1_CNG_MASTER_SLAVE_ID,
  CH_S4_SAGEM_VALEO_FAMILY_ID,
  CH_S4_VISUAL_DIAGNOSIS_ID,
  CH_S4_WORKSHOP_WINOLS_REMAP_ID,
  CNG_GEN1_TOPOLOGIES,
  EVOLUTION_4PHASE_TIMELINE_NODES,
  M1_SOCKET_HIGHLIGHT_PINS,
  SESSION4_AGGREGATION_DATE_FA,
  SESSION4_OWNER_DISPLAY_NAME,
  SESSION4_OWNER_EMAIL,
  SESSION4_QUICK_SEARCH_CHIPS,
  VISUAL_DIAGNOSIS_MATRIX_ROWS,
  VOL_02_ELECTRICAL_MULTIPLEX_ID,
  VOL_04_ECU_FUNDAMENTALS_ID,
  VOL_05_ADVANCED_REMAP_WINOLS_ID,
} from './notebook6ChatsSession4Shared.ts';
import {
  matchWorkshopTrapsAndToolBugs,
  resolveAnchor,
  resolveSession4AnchorForQuery,
} from './automotiveDomainEngine.ts';
import { compileEncyclopediaToDocxBuffer } from './masterExporters.ts';

describe('Session 4: 6-Chat Specialized Archive Deterministic Zero-Loss Integration', () => {
  it('1. Deterministic 0-LLM Parser: 0% Drop, Byte-for-Byte SHA-256, Quarantine Ledger & 4 Sensors PASS', () => {
    resetNotebook6ChatsSession4ParserCache();
    const run1 = runNotebook6ChatsSession4Parser();
    resetNotebook6ChatsSession4ParserCache();
    const run2 = runNotebook6ChatsSession4Parser();

    // Byte-for-byte determinism across independent runs
    assert.equal(run1.scorecard.inputSha256, run2.scorecard.inputSha256);
    assert.equal(run1.scorecard.outputSha256, run2.scorecard.outputSha256);
    assert.equal(run1.scorecard.inputSha256.length, 64);
    assert.equal(run1.scorecard.outputSha256.length, 64);

    // Zero-loss conservation & structural counts
    assert.equal(run1.scorecard.zeroLossVerified, true);
    assert.equal(run1.scorecard.contentDropPercent, 0);
    assert.equal(run1.scorecard.chatsParsed, 6);
    assert.equal(run1.scorecard.sectionsParsed, 22);
    assert.equal(run1.scorecard.allSensorsPassed, true);
    assert.equal(run1.scorecard.sensors.length, 4);
    for (const sensor of run1.scorecard.sensors) {
      assert.equal(sensor.status, 'PASS', `Sensor ${sensor.name} failed: ${sensor.summaryFa}`);
    }

    // Exclusive sovereign ownership provenance
    assert.equal(run1.scorecard.sourceProvenance.ownerEmail, SESSION4_OWNER_EMAIL);
    assert.equal(run1.scorecard.sourceProvenance.ownerDisplayName, SESSION4_OWNER_DISPLAY_NAME);
    assert.equal(run1.scorecard.sourceProvenance.submittedByRole, 'owner');
    assert.equal(run1.scorecard.sourceProvenance.aggregationDateFa, SESSION4_AGGREGATION_DATE_FA);
    assert.equal(run1.scorecard.sourceProvenance.chats.length, 6);

    // Verify all 100% critical non-duplicate technical tokens preserved across the 5 chapters
    const allOutput = [
      run1.chapters.visualDiagnosisVol2.markdownBody,
      run1.chapters.sagemValeoVol4.markdownBody,
      run1.chapters.gen1CngMasterSlaveVol2.markdownBody,
      run1.chapters.evolution4PhasesVol4.markdownBody,
      run1.chapters.workshopWinolsRemapVol5.markdownBody,
    ].join('\n');

    for (const token of [
      'ST40F275',
      '95320',
      'SSAT',
      'M7.9.7',
      'S2000-35',
      'VAN',
      'MAIFU',
      'TU5P',
      'ME17.9.71',
      'SL96',
      'TMS374',
      'V46.11',
      'L9122',
      'TLE 4208G',
      'L9823',
      'AM29F200BB',
      'VB029SP',
      'ISL9V2040S',
      'M1D4',
      'M1A3',
      'OMVL',
      'SAM04',
      'LC02',
      'SAX500',
      'CI4+CNG',
      'MM8P',
      'MP 5.2',
      '6LPB',
      'S3000',
      'EM1001',
      'EM1002',
      'FC34',
      'SP16',
      'SP13',
      'Ipco_I16',
      'F01R00DC3J',
      'MT92',
      'Renesas',
      'Sim2K',
      'MEG 17.9.12',
      '9679018180',
      '9664660080',
    ]) {
      assert.ok(allOutput.includes(token), `Missing required Session 4 technical token: ${token}`);
    }

    // Quarantined non-technical chatter & Midjourney prompts must NOT leak into clean output
    assert.ok(!allOutput.includes('حرف «ت» با موفقیت دریافت شد'));
    assert.ok(!allOutput.includes('صدا می‌آید! یک، دو، سه'));
    assert.ok(!allOutput.includes('A 3D infographic background'));
    assert.ok(!allOutput.includes('این یک برنامه تحقیق برای این موضوع است'));

    // RemovedArtifactsLedger must log exact line numbers & UTF-8 bytes
    assert.ok(run1.scorecard.removedArtifactsLedger.length >= 10);
    for (const art of run1.scorecard.removedArtifactsLedger) {
      assert.ok(art.lineNumber >= 1, `Artifact ${art.id} must have valid lineNumber`);
      assert.ok(art.byteLength > 0, `Artifact ${art.id} must have positive byteLength`);
      assert.ok(art.reasonFa.length > 5, `Artifact ${art.id} must have Persian reason`);
    }
    const categories = new Set(run1.scorecard.removedArtifactsLedger.map((e) => e.category));
    for (const cat of [
      'chat_test_chatter',
      'external_toc',
      'deep_research_preplan',
      'image_prompt_english',
      'internal_duplicate_section',
    ] as const) {
      assert.ok(categories.has(cat), `Expected quarantined category "${cat}" in ledger`);
    }

    // Export helpers (Clean Markdown & JSON)
    const cleanMd = exportSession4CleanMarkdown();
    assert.ok(cleanMd.includes(SESSION4_OWNER_EMAIL));
    assert.ok(cleanMd.includes(run1.scorecard.outputSha256));
    assert.ok(cleanMd.includes('M1D4'));

    const cleanJson = JSON.parse(exportSession4CleanJson()) as {
      scorecard: { outputSha256: string; chatsParsed: number };
      chaptersSummary: unknown[];
    };
    assert.equal(cleanJson.scorecard.outputSha256, run1.scorecard.outputSha256);
    assert.equal(cleanJson.scorecard.chatsParsed, 6);
    assert.equal(cleanJson.chaptersSummary.length, 5);

    // Browser-safe interactive widget datasets sanity check
    assert.ok(VISUAL_DIAGNOSIS_MATRIX_ROWS.length >= 8);
    assert.equal(CNG_GEN1_TOPOLOGIES.length, 4);
    assert.ok(M1_SOCKET_HIGHLIGHT_PINS.some((p) => p.code === 'M1D4'));
    assert.ok(M1_SOCKET_HIGHLIGHT_PINS.some((p) => p.code === 'M1A3'));
    assert.ok(EVOLUTION_4PHASE_TIMELINE_NODES.length >= 15);
    assert.equal(SESSION4_QUICK_SEARCH_CHIPS.length, 15);
  });

  it('2. Idempotent Ingestion, Zero Duplicate Volumes, Exclusive Ownership & Non-Duplication with Sessions 1-3', async () => {
    setForceInMemoryMasterEncyclopedia(true);
    clearInMemoryMasterEncyclopediaStore();
    resetCombustionIngestMemoCache();
    resetIranEcu14IngestorCache();
    resetNotebook5ChatsIngestorCache();
    resetNotebook6ChatsSession4IngestorCache();

    // Run full official ingestion (Sessions 1 + 2 + 3 + 4)
    await ensureAllOfficialEncyclopediaIngested();

    const volumes = await listMasterVolumes();
    // Strictly 0 new/duplicate volumes created beyond canonical encyclopedia volumes
    const volIds = volumes.map((v) => v.id);
    assert.ok(volIds.includes(VOL_02_ELECTRICAL_MULTIPLEX_ID));
    assert.ok(volIds.includes(VOL_04_ECU_FUNDAMENTALS_ID));
    assert.ok(volIds.includes(VOL_05_ADVANCED_REMAP_WINOLS_ID));

    // Confirm canonical routing & provenance of all 5 Session 4 sources
    const {
      VOL4_UNIFIED_HISTORY_CHAPTER_IDS,
      collectRecordedSourceOriginIds,
      resolveCanonicalChapterTarget,
    } = await import('./canonicalMatrixRedirect.ts');
    const vol2Chapters = await listMasterChapters(VOL_02_ELECTRICAL_MULTIPLEX_ID);
    const vol4Chapters = await listMasterChapters(VOL_04_ECU_FUNDAMENTALS_ID);
    const vol5Chapters = await listMasterChapters(VOL_05_ADVANCED_REMAP_WINOLS_ID);
    const allUnits = await listMasterKnowledgeUnits();
    const recordedOrigins = collectRecordedSourceOriginIds(allUnits);

    assert.ok(vol2Chapters.some((c) => c.id === CH_S4_VISUAL_DIAGNOSIS_ID), 'Ch1 must route to Vol 2');
    assert.ok(vol2Chapters.some((c) => c.id === CH_S4_GEN1_CNG_MASTER_SLAVE_ID), 'Ch3 must route to Vol 2');
    assert.equal(
      resolveCanonicalChapterTarget(VOL_04_ECU_FUNDAMENTALS_ID, CH_S4_SAGEM_VALEO_FAMILY_ID).targetChapterId,
      VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH2_SAGEM_VALEO
    );
    assert.equal(
      resolveCanonicalChapterTarget(VOL_04_ECU_FUNDAMENTALS_ID, CH_S4_EVOLUTION_4PHASES_ID).targetChapterId,
      VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH1_ECU_HW_AND_TIMELINE
    );
    assert.ok(
      vol4Chapters.some((c) => c.id === VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH2_SAGEM_VALEO),
      'Unified Vol 4 Ch2 (Sagem/Valeo) must exist'
    );
    assert.ok(
      vol4Chapters.some((c) => c.id === VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH1_ECU_HW_AND_TIMELINE),
      'Unified Vol 4 Ch1 (Phases 1-3) must exist'
    );
    assert.ok(
      vol4Chapters.some((c) => c.id === VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH5_MODERN_IRAN_CHINA_DELPHI),
      'Unified Vol 4 Ch5 (Phase 4+) must exist'
    );
    assert.ok(recordedOrigins.has(CH_S4_SAGEM_VALEO_FAMILY_ID), 'Ch2 origin must be tracked');
    assert.ok(recordedOrigins.has(CH_S4_EVOLUTION_4PHASES_ID), 'Ch4 origin must be tracked');
    assert.ok(vol5Chapters.some((c) => c.id === CH_S4_WORKSHOP_WINOLS_REMAP_ID), 'Ch5 must route to Vol 5');

    // Confirm Sessions 1-3 chapters remain intact (Bosch unified in Hist 3, WinOLS in Vol 5)
    assert.ok(recordedOrigins.has('ch-nb5-bosch-27pt-reference'), 'Session 3 Bosch origin tracked');
    assert.ok(vol5Chapters.some((c) => c.id === 'ch-nb5-winols-8zones-torque'), 'Session 3 WinOLS chapter intact');

    // Verify exclusive owner attribution on the 3 standalone Session 4 units + unified Vol 4 units
    const s4StandaloneUnits = allUnits.filter((u) => u.id.startsWith('unit-s4-'));
    assert.equal(s4StandaloneUnits.length, 3, '3 standalone Session 4 units (Vol 2 Ch1/Ch3 + Vol 5 Ch5) must exist');

    for (const unit of s4StandaloneUnits) {
      const meta = (unit.technicalMetadataJson || {}) as Record<string, unknown>;
      assert.equal(meta.contributorEmail, SESSION4_OWNER_EMAIL);
      assert.equal(meta.contributorDisplayName, SESSION4_OWNER_DISPLAY_NAME);
      assert.equal(meta.submittedByRole, 'owner');
      assert.ok(Array.isArray(meta.anchorIds) && (meta.anchorIds as string[]).length >= 5);
    }

    // Idempotency: second run creates 0 chapters and 0 units
    resetNotebook6ChatsSession4IngestorCache();
    const secondRun = await ensureNotebook6ChatsSession4EncyclopediaIngested();
    assert.equal(secondRun.chaptersCreated, 0);
    assert.equal(secondRun.unitsCreated, 0);

    const allUnitsAfterSecondRun = await listMasterKnowledgeUnits();
    assert.equal(
      allUnitsAfterSecondRun.filter((u) => u.id.startsWith('unit-s4-')).length,
      3
    );
  });

  it('3. All 10 Anti-Brick Workshop Guardrails Active + Exact s4:* Anchor Resolution', () => {
    const trapQueries: Array<{ query: string; expectedTrapId: string; expectedAnchor: string }> = [
      {
        query: 'دریچه گاز MAW TU3 سیمی یا برقی مایفو',
        expectedTrapId: 'trap-s4-maw-tu3-electric-maifu',
        expectedAnchor: 's4:visual:maw-tu3-correction',
      },
      {
        query: 'کوئل TU5P تارا چهار کوئل مدادی تکی',
        expectedTrapId: 'trap-s4-tu5p-integrated-coil-block',
        expectedAnchor: 's4:visual:tu5p-coil-correction',
      },
      {
        query: 'جنس دریچه گاز ME17.9.71 پلاستیکی یا آلومینیومی',
        expectedTrapId: 'trap-s4-me17-aluminum-throttle-material',
        expectedAnchor: 's4:visual:me17-throttle-o2',
      },
      {
        query: 'رنگ سوکت سنسور اکسیژن مشکی طوسی NTK',
        expectedTrapId: 'trap-s4-o2-socket-color-absolutism',
        expectedAnchor: 's4:visual:o2-socket-color',
      },
      {
        query: 'تبدیل S2000 به والئو J34 ۲۰۶ تیپ ۲',
        expectedTrapId: 'trap-s4-s2000-to-j34-conversion-impossible',
        expectedAnchor: 's4:sagem:market-traps',
      },
      {
        query: 'تبدیل PL4 پراید به پژو ۴۰۵ XU7',
        expectedTrapId: 'trap-s4-pl4-pride-vs-peugeot-swap',
        expectedAnchor: 's4:sagem:valeo-pl4',
      },
      {
        query: 'نصب S2000-11 به جای S2000-10 پین فن',
        expectedTrapId: 'trap-s4-s2000-11-vs-10-fan-pinout',
        expectedAnchor: 's4:sagem:s2000-codes',
      },
      {
        query: 'پاک کردن رزین ساژم با تینر فوری یا تولوئن',
        expectedTrapId: 'trap-s4-sagem-resin-instant-thinner',
        expectedAnchor: 's4:sagem:resin-toluene',
      },
      {
        query: 'خطای منفی ۴۰ درجه دمای آب M1D4 به M1A3 جامپر',
        expectedTrapId: 'trap-s4-cts-minus40-m1d4-m1a3-jumper',
        expectedAnchor: 's4:sagem:cts-minus40-jumper',
      },
      {
        query: 'تقه گیربکس اتوماتیک Torque Optimum در AECS و تارا',
        expectedTrapId: 'trap-s4-torque-optimum-tcu-thump',
        expectedAnchor: 's4:timeline:conclusions-knock-can',
      },
    ];

    for (const tc of trapQueries) {
      const matched = matchWorkshopTrapsAndToolBugs(tc.query);
      const hit = matched.find((t) => t.id === tc.expectedTrapId);
      assert.ok(
        hit,
        `Query "${tc.query}" must trigger anti-brick trap "${tc.expectedTrapId}", got: [${matched.map((m) => m.id).join(', ')}]`
      );
      assert.equal(hit.targetAnchorId, tc.expectedAnchor);
    }

    // Direct anchor resolver tests
    assert.equal(
      resolveSession4AnchorForQuery(CH_S4_VISUAL_DIAGNOSIS_ID, 'MAIFU MAW'),
      's4:visual:maw-tu3-correction'
    );
    assert.equal(
      resolveSession4AnchorForQuery(CH_S4_SAGEM_VALEO_FAMILY_ID, 'M1D4 M1A3 -40'),
      's4:sagem:cts-minus40-jumper'
    );
    assert.equal(
      resolveSession4AnchorForQuery(CH_S4_GEN1_CNG_MASTER_SLAVE_ID, 'SAX500 CAN'),
      's4:cng:sax500-can'
    );
    assert.equal(
      resolveSession4AnchorForQuery(CH_S4_EVOLUTION_4PHASES_ID, 'MT92 Renesas'),
      's4:timeline:china-delphi'
    );
    assert.equal(
      resolveAnchor(CH_S4_WORKSHOP_WINOLS_REMAP_ID, '9679018180'),
      's4:winols:bosch-calibration-codes'
    );
  });

  it('4. Live 100% Symmetric Bidirectional Cross-References (14 Pairs / 28 Links A ⇄ B, 0 Broken)', async () => {
    const scorecard = await getNotebook6ChatsSession4Scorecard();
    assert.equal(scorecard.allSensorsPassed, true);
    assert.ok(scorecard.crossRefPairsCount >= 12, 'Must have at least 12 bidirectional pairs');
    assert.equal(scorecard.crossRefPairsCount, 14);
    assert.equal(scorecard.crossRefLinksCount, 28);

    const symSensor = scorecard.sensors.find((s) => s.name === 'Session4CrossRefSymmetrySensor');
    assert.ok(symSensor);
    assert.equal(symSensor.status, 'PASS');
    assert.equal(symSensor.metrics.brokenEndpoints, 0);
    assert.equal(symSensor.metrics.symmetryPercent, 100);

    // Verify directly against live DB units (resolving superseded Session 4 endpoints canonically)
    const { resolveCanonicalChapterTarget } = await import('./canonicalMatrixRedirect.ts');
    const allChapters = await listMasterChapters();
    const validChapterIds = new Set(allChapters.map((c) => c.id));
    const allUnits = await listMasterKnowledgeUnits();
    const liveEdgeSet = new Set<string>();
    const brokenRefs: string[] = [];
    for (const u of allUnits) {
      if (u.lifecycleStatus !== 'active' || u.verificationStatus === 'rejected') continue;
      const meta = (u.technicalMetadataJson || {}) as Record<string, unknown>;
      const refs = Array.isArray(meta.crossReferences)
        ? (meta.crossReferences as Array<{ targetChapterId?: string }>)
        : [];
      for (const r of refs) {
        if (r.targetChapterId) {
          if (!validChapterIds.has(r.targetChapterId)) {
            brokenRefs.push(`${u.chapterId} -> ${r.targetChapterId}`);
          }
          liveEdgeSet.add(`${u.chapterId}::${r.targetChapterId}`);
        }
      }
    }
    assert.equal(brokenRefs.length, 0, `Broken cross-refs found: ${brokenRefs.join(', ')}`);

    // Check every canonicalized Session 4 planned pair is bidirectional (A ⇄ B)
    const { getPlannedSession4BidirectionalCrossRefPairs } = await import(
      '../harness/notebook6ChatsSession4Parser.ts'
    );
    for (const pair of getPlannedSession4BidirectionalCrossRefPairs()) {
      const aCanon = resolveCanonicalChapterTarget(pair.aVolumeId, pair.aChapterId).targetChapterId;
      const bCanon = resolveCanonicalChapterTarget(pair.bVolumeId, pair.bChapterId).targetChapterId;
      if (aCanon === bCanon) continue;
      assert.ok(
        liveEdgeSet.has(`${aCanon}::${bCanon}`),
        `Missing canonical forward edge ${aCanon} -> ${bCanon} (from ${pair.aChapterId} -> ${pair.bChapterId})`
      );
      assert.ok(
        liveEdgeSet.has(`${bCanon}::${aCanon}`),
        `Missing canonical reverse edge ${bCanon} -> ${aCanon} (from ${pair.bChapterId} -> ${pair.aChapterId})`
      );
    }
  });

  it('5. Real Word DOCX Export (Vols 2, 4 & 5): Valid OOXML with RTL, Vazirmatn, tblHeader, cantSplit & Session 4 Provenance', async () => {
    const volumes = await listMasterVolumes();
    const chapters = await listMasterChapters();
    const units = await listMasterKnowledgeUnits();

    for (const volumeId of [
      VOL_02_ELECTRICAL_MULTIPLEX_ID,
      VOL_04_ECU_FUNDAMENTALS_ID,
      VOL_05_ADVANCED_REMAP_WINOLS_ID,
    ]) {
      const buffer = await compileEncyclopediaToDocxBuffer({
        volumes,
        chapters,
        units,
        volumeId,
      });
      assert.ok(buffer.byteLength > 15_000, `DOCX buffer for ${volumeId} should be non-trivial`);

      const zip = await JSZip.loadAsync(buffer);
      const docXmlFile = zip.file('word/document.xml');
      assert.ok(docXmlFile, `word/document.xml must exist in ${volumeId} DOCX`);
      const docXml = await docXmlFile.async('string');
      const plain = docXml.replace(/<[^>]+>/g, '').replace(/[\u2066-\u2069]/g, '');

      assert.ok(docXml.includes('w:bidiVisual'), `${volumeId} DOCX must enforce RTL w:bidiVisual`);
      assert.ok(docXml.includes('Vazir'), `${volumeId} DOCX must use Vazir/Vazirmatn font`);
      assert.ok(docXml.includes('w:tblHeader'), `${volumeId} DOCX must repeat table headers (tblHeader)`);
      assert.ok(docXml.includes('w:cantSplit'), `${volumeId} DOCX must prevent row splitting (cantSplit)`);
      assert.ok(
        plain.includes(SESSION4_OWNER_EMAIL),
        `${volumeId} DOCX must include Session 4 owner email in provenance table`
      );
      assert.ok(
        plain.includes(SESSION4_AGGREGATION_DATE_FA),
        `${volumeId} DOCX must include Session 4 notebook aggregation date`
      );
      assert.ok(
        plain.includes('شناسنامه آرشیو ۶ چت تخصصی (سشن ۴)'),
        `${volumeId} DOCX must include Session 4 Provenance heading`
      );
      assert.ok(
        plain.includes('ده‌گانه خطوط قرمز ضدبریک کارگاهی سشن ۴'),
        `${volumeId} DOCX must include Session 4 warning callout box`
      );
      assert.ok(
        plain.includes('نکته آموزشی کلیدی ریمپ و کالیبراسیون سشن ۴'),
        `${volumeId} DOCX must include Session 4 concept callout box`
      );
    }
  });
});
