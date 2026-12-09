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
import {
  ensureNotebook5ChatsEncyclopediaIngested,
  getNotebook5ChatsScorecard,
  resetNotebook5ChatsIngestorCache,
} from './notebook5ChatsIngestor.ts';
import {
  evaluateNb5CrossRefSymmetrySensor,
  exportNotebook5ChatsCleanJson,
  exportNotebook5ChatsCleanMarkdown,
  runNotebook5ChatsZeroLossParser,
} from '../harness/notebook5ChatsZeroLossParser.ts';
import {
  buildWinolsIgnitionHeatmapCells,
  CH_NB5_BOSCH_27PT_ID,
  CH_NB5_IMMO_MULTIPLEX_ID,
  CH_NB5_SIEMENS_CGD_KESENS_ID,
  CH_NB5_WINOLS_8ZONES_TORQUE_ID,
  NB5_OWNER_DISPLAY_NAME,
  NB5_OWNER_EMAIL,
  VOL_02_ELECTRICAL_MULTIPLEX_ID,
  VOL_04_ECU_FUNDAMENTALS_ID,
  VOL_05_ADVANCED_REMAP_WINOLS_ID,
  WINOLS_IGNITION_8_ZONES,
  WINOLS_KICKDOWN_STEPS,
} from './notebook5ChatsShared.ts';
import {
  matchWorkshopTrapsAndToolBugs,
  resolveNb5AnchorForQuery,
} from './automotiveDomainEngine.ts';
import { compileEncyclopediaToDocxBuffer } from './masterExporters.ts';

describe('Session 3: 5-Chat Specialized Archive Deterministic Zero-Loss Integration', () => {
  it('1. Deterministic 0-LLM Parser: 0% Drop, Byte-for-Byte SHA-256, Bosch M7.4.4 Shift Repair, Quarantine Ledger & 4 Sensors PASS', () => {
    const run1 = runNotebook5ChatsZeroLossParser();
    const run2 = runNotebook5ChatsZeroLossParser();

    // Byte-for-byte determinism across runs
    assert.equal(run1.scorecard.inputSha256, run2.scorecard.inputSha256);
    assert.equal(run1.scorecard.outputSha256, run2.scorecard.outputSha256);
    assert.equal(run1.scorecard.outputSha256.length, 64);

    // Zero-loss conservation & structural counts
    assert.equal(run1.scorecard.zeroLossVerified, true);
    assert.equal(run1.scorecard.contentDropPercent, 0);
    assert.equal(run1.scorecard.chatsParsed, 5);
    assert.equal(run1.scorecard.sectionsParsed, 15);
    assert.equal(run1.scorecard.allSensorsPassed, true);
    assert.equal(run1.scorecard.sensors.length, 4);
    for (const sensor of run1.scorecard.sensors) {
      assert.equal(sensor.status, 'PASS', `Sensor ${sensor.name} failed: ${sensor.summaryFa}`);
    }

    // Source Provenance completeness (notebook header + all 5 chat records with dates & URLs)
    assert.equal(run1.scorecard.sourceProvenance.ownerEmail, NB5_OWNER_EMAIL);
    assert.equal(run1.scorecard.sourceProvenance.ownerDisplayName, NB5_OWNER_DISPLAY_NAME);
    assert.equal(run1.scorecard.sourceProvenance.submittedByRole, 'owner');
    assert.equal(run1.scorecard.sourceProvenance.aggregationDateFa, '۱۴۰۵/۹/۱۰');
    assert.equal(run1.scorecard.sourceProvenance.chats.length, 5);
    for (const chat of run1.scorecard.sourceProvenance.chats) {
      assert.ok(chat.titleFa.length > 5, `Chat ${chat.chatIndex} must have title`);
      assert.ok(chat.chatUrl.startsWith('https://gemini.google.com/'), `Chat ${chat.chatIndex} must preserve URL`);
    }

    // Bosch M7.4.4 16-column shift repair verification
    assert.equal(run1.scorecard.boschRepair.repaired, true);
    assert.equal(run1.scorecard.boschRepair.totalRowsVerified, 8);
    assert.equal(run1.scorecard.boschRepair.columnsPerRowVerified, 16);
    assert.equal(run1.scorecard.astCounts.boschMasterTableRows, 8);
    assert.equal(run1.scorecard.astCounts.boschMasterTableCols, 16);
    assert.equal(run1.scorecard.astCounts.bosch27PtProfiles, 4);
    assert.equal(run1.scorecard.astCounts.winolsIgnitionZones, 8);

    const m744Row = run1.bosch16ColRows.find((r) => r[0].includes('M7.4.4') && !r[0].includes('ME7.4.4'));
    assert.ok(m744Row, 'Repaired Bosch M7.4.4 row must exist');
    assert.equal(m744Row.length, 16, 'Repaired Bosch M7.4.4 row must have exactly 16 columns');
    assert.equal(m744Row[11].trim(), '-', 'Bosch M7.4.4 col 12 (ایسیو بعدی) must be aligned to "-"');
    assert.ok(
      m744Row[15].includes('ایموبلایزر'),
      `Bosch M7.4.4 col 16 must align cleanly to last column, got: ${m744Row[15]}`
    );

    // RemovedArtifactsLedger must log all 6 artifact categories with exact line numbers (zero silent drops)
    const categories = new Set(run1.scorecard.removedArtifactsLedger.map((e) => e.category));
    for (const cat of [
      'external_toc',
      'chat_closing_question',
      'deep_research_preplan',
      'meta_merge_prompt_wait',
      'ai_word_copy_guide',
      'duplicate_table_copy',
    ] as const) {
      assert.ok(categories.has(cat), `RemovedArtifactsLedger must capture category: ${cat}`);
    }
    assert.ok(run1.scorecard.crossSourceDedupCount > 0, 'Must deduplicate overlapping Chat 2 Siemens lines');

    // Verify all critical technical tokens across all 5 chats are preserved without loss
    const combinedOutput = [
      run1.chapters.immoAndMultiplexVol2.markdownBody,
      run1.chapters.bosch27PtVol4.markdownBody,
      run1.chapters.siemensCgdKesensVol4.markdownBody,
      run1.chapters.winols8ZonesTorqueVol5.markdownBody,
    ].join('\n');

    const mustContainTokens = [
      // Chat 1: Immo & Immo Off
      'CIM1',
      'CIM2',
      'SSAT',
      'MAW',
      'Immo Off',
      // Chat 2: Exclusive CGD
      'CGD',
      'خطای ماندگار کویل',
      'JTAG',
      // Chat 3: WinOLS 8 Zones & Kick-down
      'Grad KW',
      '33.00',
      'DFCO',
      'پاپ‌اند‌بنگ',
      '-3.75',
      'Swirl',
      'BMEP',
      '21.75',
      '5.25',
      '8.25',
      // Chat 4: Siemens/KESENS/Multiplex/Remap
      'CEE',
      'CGE',
      'CIX34',
      'CIX48',
      'KESENS',
      'EcoMax',
      'NBCM',
      'X100 GSL EOBD',
      'X4CI1P08',
      // Chat 5: Bosch 27pt & all IC codes
      'KFPED',
      'KFZW',
      'KFLBTS',
      'B59233',
      '30348',
      '30344',
      'AM29F400BB',
      '95160',
      '95080',
      'ST10F275',
      'TLE7209',
      '95320',
      '30522',
      '30516',
      '30639',
      '30536',
      'SAK-TC1724N',
      'TC1728N',
      'ME17.9.71',
      'Virgin',
    ];
    const combinedAsciiDigits = combinedOutput.replace(/[۰-۹]/g, (d) =>
      String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
    );
    for (const token of mustContainTokens) {
      assert.ok(
        combinedOutput.includes(token) || combinedAsciiDigits.includes(token),
        `Session 3 clean corpus must preserve token: ${token}`
      );
    }

    // Verify quarantined conversational artifacts do NOT leak into chapter markdown bodies
    assert.equal(
      combinedOutput.includes('جمع‌بندی رو بنویس'),
      false,
      'Chat 5 meta wait prompt must be quarantined and not leaked into chapters'
    );
    assert.equal(
      combinedOutput.includes('این برنامه من برای حل این موضوع است'),
      false,
      'Chat 4 Deep Research pre-plan must be quarantined and not leaked into chapters'
    );

    // Deterministic export helpers
    const mdExport = exportNotebook5ChatsCleanMarkdown();
    const jsonExport = JSON.parse(exportNotebook5ChatsCleanJson()) as {
      outputSha256?: string;
      scorecard: { outputSha256: string; allSensorsPassed: boolean };
    };
    assert.ok(mdExport.includes('ME17.9.71'));
    assert.equal(jsonExport.scorecard.outputSha256, run1.scorecard.outputSha256);
    assert.equal(jsonExport.scorecard.allSensorsPassed, true);
  });

  it('2. Routing, Sovereign Ownership, Zero Duplication, Idempotency & 100% Bidirectional Cross-Ref Symmetry', async () => {
    setForceInMemoryMasterEncyclopedia(true);
    clearInMemoryMasterEncyclopediaStore();
    resetCombustionIngestMemoCache();
    resetIranEcu14IngestorCache();
    resetNotebook5ChatsIngestorCache();

    await ensureAllOfficialEncyclopediaIngested();

    const volumes1 = await listMasterVolumes();
    const chapters1 = await listMasterChapters();
    const units1 = await listMasterKnowledgeUnits();

    // No duplicate volumes created
    assert.equal(new Set(volumes1.map((v) => v.id)).size, volumes1.length);

    // Verify canonical routing & provenance into Vols 2, 4, 5
    const {
      VOL4_UNIFIED_HISTORY_CHAPTER_IDS,
      collectRecordedSourceOriginIds,
      resolveCanonicalChapterTarget,
    } = await import('./canonicalMatrixRedirect.ts');
    const chById = new Map(chapters1.map((c) => [c.id, c]));
    const recordedOrigins = collectRecordedSourceOriginIds(units1);

    assert.equal(
      resolveCanonicalChapterTarget(VOL_02_ELECTRICAL_MULTIPLEX_ID, CH_NB5_IMMO_MULTIPLEX_ID).targetChapterId,
      VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH6_IMMO_AND_BRICK_RECOVERY
    );
    assert.equal(
      resolveCanonicalChapterTarget(VOL_04_ECU_FUNDAMENTALS_ID, CH_NB5_BOSCH_27PT_ID).targetChapterId,
      VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH3_BOSCH_LINEAGE
    );
    assert.equal(
      resolveCanonicalChapterTarget(VOL_04_ECU_FUNDAMENTALS_ID, CH_NB5_SIEMENS_CGD_KESENS_ID).targetChapterId,
      VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH4_SIEMENS_CROUSE_CNG
    );
    assert.equal(chById.get(CH_NB5_WINOLS_8ZONES_TORQUE_ID)?.volumeId, VOL_05_ADVANCED_REMAP_WINOLS_ID);

    // Every Session 3 source origin & pre-existing Siemens/ECU14 origin preserved in sourceOriginIds
    for (const originId of [
      CH_NB5_IMMO_MULTIPLEX_ID,
      CH_NB5_BOSCH_27PT_ID,
      CH_NB5_SIEMENS_CGD_KESENS_ID,
      CH_NB5_WINOLS_8ZONES_TORQUE_ID,
      'ch-siemens-hw-evolution',
      'ch-ecu14-l01',
    ]) {
      assert.ok(recordedOrigins.has(originId), `Origin ${originId} must be preserved in sourceOriginIds`);
    }

    // Exclusive sovereign ownership on canonical destination chapters
    const nb5CanonicalIds = new Set<string>([
      'vol-ref-02-electrical-multiplex-ch-2',
      VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH3_BOSCH_LINEAGE,
      VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH4_SIEMENS_CROUSE_CNG,
      VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH6_IMMO_AND_BRICK_RECOVERY,
      CH_NB5_WINOLS_8ZONES_TORQUE_ID,
    ]);
    const nb5Units = units1.filter((u) => nb5CanonicalIds.has(u.chapterId));
    assert.ok(nb5Units.length >= 5, 'Canonical destination units for Session 3 must exist');
    for (const u of nb5Units) {
      const meta = (u.technicalMetadataJson || {}) as Record<string, unknown>;
      assert.equal(meta.contributorEmail, NB5_OWNER_EMAIL);
      assert.equal(meta.submittedByRole, 'owner');
    }

    // Live 100% Bidirectional Cross-Reference Symmetry (A <-> B) over canonicalized endpoints
    const { getPlannedNb5BidirectionalCrossRefPairs } = await import(
      '../harness/notebook5ChatsZeroLossParser.ts'
    );
    const validChapterIds = new Set(chapters1.map((c) => c.id));
    const liveEdgeSet = new Set<string>();
    const brokenLinks: string[] = [];
    for (const u of units1) {
      if (u.lifecycleStatus !== 'active' || u.verificationStatus === 'rejected') continue;
      const meta = (u.technicalMetadataJson || {}) as Record<string, unknown>;
      if (!Array.isArray(meta.crossReferences)) continue;
      for (const ref of meta.crossReferences as Array<Record<string, unknown>>) {
        const dst = String(ref.targetChapterId || '');
        if (!dst) continue;
        if (!validChapterIds.has(dst)) {
          brokenLinks.push(`${u.chapterId} -> ${dst}`);
        }
        liveEdgeSet.add(`${u.chapterId}::${dst}`);
      }
    }

    assert.equal(brokenLinks.length, 0, 'Must have 0 broken cross-reference links');
    const plannedNb5Pairs = getPlannedNb5BidirectionalCrossRefPairs();
    let verifiedSymmetricPairs = 0;
    for (const p of plannedNb5Pairs) {
      const aCanon = resolveCanonicalChapterTarget(p.aVolumeId, p.aChapterId).targetChapterId;
      const bCanon = resolveCanonicalChapterTarget(p.bVolumeId, p.bChapterId).targetChapterId;
      if (aCanon === bCanon) continue;
      assert.ok(
        liveEdgeSet.has(`${aCanon}::${bCanon}`),
        `Missing canonical forward edge ${aCanon} -> ${bCanon}`
      );
      assert.ok(
        liveEdgeSet.has(`${bCanon}::${aCanon}`),
        `Missing canonical reverse edge ${bCanon} -> ${aCanon}`
      );
      verifiedSymmetricPairs += 1;
    }
    assert.ok(verifiedSymmetricPairs >= 8, `Expected >= 8 distinct canonical symmetric pairs, got ${verifiedSymmetricPairs}`);

    // Strict Idempotency: second run creates 0 new chapters/units
    resetNotebook5ChatsIngestorCache();
    const secondRun = await ensureNotebook5ChatsEncyclopediaIngested();
    assert.equal(secondRun.chaptersCreated, 0);
    assert.equal(secondRun.unitsCreated, 0);

    const chapters2 = await listMasterChapters();
    const units2 = await listMasterKnowledgeUnits();
    assert.equal(chapters2.length, chapters1.length);
    assert.equal(units2.length, units1.length);

    const liveScorecard = getNotebook5ChatsScorecard();
    assert.equal(liveScorecard.allSensorsPassed, true);
  });

  it('3. Anti-Brick Workshop Guardrails, Technical Anchor Resolution & WinOLS 8-Zone Matrix Consistency', () => {
    // All 4 new anti-brick guardrails trigger on relevant queries
    const immoTrap = matchWorkshopTrapsAndToolBugs('Immo Off زیمنس سوکت ICU');
    assert.ok(
      immoTrap.some((t) => t.id === 'trap-siemens-immo-off-icu-disconnect'),
      'Must trigger Siemens Immo Off ICU physical disconnect redline'
    );

    const me17ConvertTrap = matchWorkshopTrapsAndToolBugs('تبدیل ME17 EF7 به TU5');
    assert.ok(
      me17ConvertTrap.some((t) => t.id === 'trap-me17-ef7-to-tu5-one-way'),
      'Must trigger ME17.9.71 one-way EF7->TU5 conversion guardrail'
    );

    const me17CaseTrap = matchWorkshopTrapsAndToolBugs('پلمپ ME17.9.71 GPT RSA');
    assert.ok(
      me17CaseTrap.some((t) => t.id === 'trap-me17-no-open-case-rsa-gpt'),
      'Must trigger ME17.9.71 no-open-case GPT/RSA guardrail'
    );

    const boschAcTrap = matchWorkshopTrapsAndToolBugs('بوش ایمو آف قطع کولر و فن');
    assert.ok(
      boschAcTrap.some((t) => t.id === 'trap-bosch-immo-off-ac-fan-cut'),
      'Must trigger Bosch Immo Off AC/Fan cut warning'
    );

    // Anchor resolver covers Bosch IC codes, CGD, KESENS, WinOLS & Kick-down
    assert.equal(resolveNb5AnchorForQuery(CH_NB5_BOSCH_27PT_ID, 'B59233'), 'nb5:bosch:p01');
    assert.equal(resolveNb5AnchorForQuery(CH_NB5_BOSCH_27PT_ID, '30639'), 'nb5:bosch:p03');
    assert.equal(resolveNb5AnchorForQuery(CH_NB5_BOSCH_27PT_ID, 'SAK-TC1724N'), 'nb5:bosch:p04');
    assert.equal(resolveNb5AnchorForQuery(CH_NB5_SIEMENS_CGD_KESENS_ID, 'CGD'), 'nb5:siemens:cgd');
    assert.equal(resolveNb5AnchorForQuery(CH_NB5_SIEMENS_CGD_KESENS_ID, 'KESENS'), 'nb5:siemens:kesens');
    assert.equal(resolveNb5AnchorForQuery(CH_NB5_WINOLS_8ZONES_TORQUE_ID, 'DFCO'), 'nb5:winols-ign:z03');
    assert.equal(resolveNb5AnchorForQuery(CH_NB5_WINOLS_8ZONES_TORQUE_ID, 'Kick-down'), 'nb5:winols-ign:kickdown');

    // Interactive WinOLS 8-zone heatmap matrix matches exact Chat 3 numeric invariants
    assert.equal(WINOLS_IGNITION_8_ZONES.length, 8);
    assert.equal(WINOLS_KICKDOWN_STEPS.length, 3);
    const cells = buildWinolsIgnitionHeatmapCells();
    const flat = cells.flat();
    const cellStart = flat.find((c) => c.rpm === 3000 && c.load === 40);
    const cellMid = flat.find((c) => c.rpm === 3000 && c.load === 140);
    const cellEnd = flat.find((c) => c.rpm === 6520 && c.load === 140);
    assert.equal(cellStart?.advanceDeg, 21.75);
    assert.equal(cellMid?.advanceDeg, 5.25);
    assert.equal(cellEnd?.advanceDeg, 8.25);
    assert.ok(flat.some((c) => c.advanceDeg === 33.0), 'Cruise peak 33.00 deg must exist');
    assert.ok(flat.some((c) => c.advanceDeg === -3.75), 'Tip-in negative retard -3.75 deg must exist');
  });

  it('4. Real DOCX A4 Generation for Vols 2, 4 & 5: Valid OOXML, RTL Tables, Bosch 16-Col Auto-Split & Provenance Table', async () => {
    setForceInMemoryMasterEncyclopedia(true);
    clearInMemoryMasterEncyclopediaStore();
    resetCombustionIngestMemoCache();
    resetIranEcu14IngestorCache();
    resetNotebook5ChatsIngestorCache();

    await ensureAllOfficialEncyclopediaIngested();

    const volumes = await listMasterVolumes();
    const chapters = await listMasterChapters();
    const units = await listMasterKnowledgeUnits();

    const [vol2Bytes, vol4Bytes, vol5Bytes] = await Promise.all([
      compileEncyclopediaToDocxBuffer({
        volumes,
        chapters,
        units,
        volumeId: VOL_02_ELECTRICAL_MULTIPLEX_ID,
      }),
      compileEncyclopediaToDocxBuffer({
        volumes,
        chapters,
        units,
        volumeId: VOL_04_ECU_FUNDAMENTALS_ID,
      }),
      compileEncyclopediaToDocxBuffer({
        volumes,
        chapters,
        units,
        volumeId: VOL_05_ADVANCED_REMAP_WINOLS_ID,
      }),
    ]);

    for (const [label, bytes, expectedTokens] of [
      ['Vol 2', vol2Bytes, ['EcoMax', 'NBCM', 'hossein.roosta.90@gmail.com', '۱۴۰۵/۹/۱۰']],
      [
        'Vol 4',
        vol4Bytes,
        [
          'CIM1',
          'B59233',
          'SAK-TC1724N',
          'CGD',
          'KESENS',
          'بخش الف: مشخصات عمومی و سخت‌افزاری',
          'بخش ب: جایگاه در ریمپ، بازار و زنجیره تأمین',
          'نکته آموزشی',
          'hossein.roosta.90@gmail.com',
          '۱۴۰۵/۹/۱۰',
        ],
      ],
      [
        'Vol 5',
        vol5Bytes,
        ['Grad KW', '21.75', '5.25', '8.25', 'DFCO', 'KFPED', 'X4CI1P08', 'hossein.roosta.90@gmail.com', '۱۴۰۵/۹/۱۰'],
      ],
    ] as const) {
      assert.ok(bytes.byteLength > 15_000, `${label} DOCX must be a valid non-trivial binary`);
      const zip = await JSZip.loadAsync(bytes);
      const xml = await zip.file('word/document.xml')!.async('string');
      const plain = xml.replace(/<[^>]+>/g, '').replace(/[\u2066-\u2069]/g, '');

      assert.ok(xml.includes('w:bidiVisual'), `${label} DOCX must emit w:bidiVisual`);
      assert.ok(xml.includes('w:tblHeader'), `${label} DOCX must emit w:tblHeader`);
      assert.ok(xml.includes('w:cantSplit'), `${label} DOCX must emit w:cantSplit`);
      assert.ok(xml.includes('Vazir'), `${label} DOCX must preserve Vazir font`);

      for (const token of expectedTokens) {
        assert.ok(plain.includes(token), `${label} DOCX word/document.xml must include "${token}"`);
      }

      // Assert ZERO wide >10-column tables survive in Vol 4 (proving Bosch 16-col table auto-split for A4)
      if (label === 'Vol 4') {
        const tblGrids = xml.match(/<w:tblGrid>[\s\S]*?<\/w:tblGrid>/g) || [];
        assert.ok(tblGrids.length > 0, 'Vol 4 must contain Word tables');
        for (const grid of tblGrids) {
          const cols = (grid.match(/<w:gridCol\b/g) || []).length;
          assert.ok(
            cols <= 10,
            `Vol 4 DOCX table must stay <= 10 columns for A4 portrait print safety (found ${cols} columns)`
          );
        }
      }
    }
  });
});
