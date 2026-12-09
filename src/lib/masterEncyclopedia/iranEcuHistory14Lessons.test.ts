import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';
import {
  clearInMemoryMasterEncyclopediaStore,
  listMasterChapters,
  listMasterKnowledgeUnits,
  listMasterVolumes,
  setForceInMemoryMasterEncyclopedia,
} from '../../db/masterEncyclopediaRepository.ts';
import {
  ECU14_FILE1_REL_PATH,
  ECU14_FILE2_REL_PATH,
  ECU14_OWNER_DISPLAY_NAME,
  ECU14_OWNER_EMAIL,
  evaluateCrossRefSymmetrySensor,
  exportMergedCorpusJson,
  exportMergedCorpusMarkdown,
  runZeroLossUnionMerger,
} from '../harness/zeroLossUnionMerger.ts';
import {
  VOL_04_ECU_FUNDAMENTALS_ID,
  VOL_06_TRANSMISSION_EV_ID,
  ensureIranEcuHistory14LessonsIngested,
  extractIranEcuHistoricalMatrix,
  getIranEcu14UnionMergeScorecard,
  resetIranEcu14IngestorCache,
} from './iranEcuHistory14LessonsIngestor.ts';
import {
  filterIranEcuMatrixEntries,
  normalizePersianSearchText,
} from './iranEcuHistoryShared.ts';
import {
  ensureAllOfficialEncyclopediaIngested,
  resetCombustionIngestMemoCache,
} from './combustionKnockEgtNetworkIngestor.ts';
import { compileEncyclopediaToDocxBuffer } from './masterExporters.ts';

describe('Session 2 — Zero-Loss Deterministic 14-Lesson Iran ECU/TCU/EV History Integration', () => {
  it('1. Zero-Loss Union-Merger: proves 0% content drop, exact 14/56/14/95/81 AST, $T_{inj}$, Quarantine Ledger, Provenance, and byte-identical SHA-256 idempotency', () => {
    const file1Text = fs.readFileSync(path.resolve(process.cwd(), ECU14_FILE1_REL_PATH), 'utf8');
    const file2Text = fs.readFileSync(path.resolve(process.cwd(), ECU14_FILE2_REL_PATH), 'utf8');

    // Run twice uncached (via explicit text input) to guarantee byte-for-byte reproducibility
    const run1 = runZeroLossUnionMerger({ file1Text, file2Text });
    const run2 = runZeroLossUnionMerger({ file1Text, file2Text });

    assert.equal(run1.mergedSha256, run2.mergedSha256, 'Merged SHA-256 must be byte-identical across runs');
    assert.equal(run1.mergedSha256.length, 64, 'SHA-256 must be 64 hex chars');
    assert.equal(run1.mergedMarkdown, run2.mergedMarkdown, 'Merged Markdown must be byte-identical');

    const sc = run1.scorecard;
    assert.equal(sc.contentDropPercent, 0, 'contentDropPercent must be strictly 0');
    assert.equal(sc.zeroLossVerified, true, 'zeroLossVerified must be true');
    assert.equal(sc.deduplicationVerified, true, 'deduplicationVerified must be true');

    // Exact AST structural invariants
    assert.equal(sc.lessonsMatched, 14, 'Must preserve exactly 14 lessons');
    assert.equal(sc.subsectionsMatched, 56, 'Must preserve exactly 56 ## subsections');
    assert.equal(sc.tablesMatched, 14, 'Must preserve exactly 14 end-of-lesson tables');
    assert.equal(sc.nonSeparatorTableRows, 95, 'Must preserve exactly 95 non-separator rows (14 headers + 81 data rows)');
    assert.equal(sc.dataRowsCount, 81, 'Must preserve exactly 81 5-column data rows');

    const astSensor = sc.sensors.find((s) => s.name === 'TableAndFormulaAstSensor');
    assert.ok(astSensor, 'TableAndFormulaAstSensor must be present');
    assert.equal(astSensor.metrics.tInjFormulaPreserved, true, '$T_{inj}$ formula must be preserved');

    // Verify all 4 deterministic sensors PASS
    assert.equal(sc.sensors.length, 4, 'Must have 4 deterministic sensors');
    for (const sensor of sc.sensors) {
      assert.equal(sensor.status, 'PASS', `Sensor ${sensor.name} must PASS: ${sensor.summaryFa}`);
    }

    // Verify RemovedArtifactsLedger captures chat footers + File 2 external TOC + orphan item 15 with line numbers
    const footers = sc.removedArtifactsLedger.filter((a) => a.category === 'lesson_chat_footer');
    const orphan15 = sc.removedArtifactsLedger.filter((a) => a.category === 'orphan_toc_entry');
    const tocItems = sc.removedArtifactsLedger.filter((a) => a.category === 'external_toc');
    assert.equal(footers.length, 28, 'Must quarantine all 28 chat lesson footer lines (14 per file)');
    assert.equal(orphan15.length, 1, 'Must quarantine orphan TOC row 15. مراحل اجرا');
    assert.ok(tocItems.length >= 14, 'Must quarantine File 2 external TOC items');
    for (const art of sc.removedArtifactsLedger) {
      assert.ok(art.lineNumber >= 1, 'Every quarantined artifact must record 1-indexed lineNumber');
      assert.ok(art.rawLine.length > 0, 'Every quarantined artifact must record rawLine');
      assert.ok(art.reasonFa.length > 0, 'Every quarantined artifact must record Persian reason');
    }

    // Verify sourceProvenance preserves BOTH titles + File 2 header metadata
    assert.equal(sc.sourceProvenance.ownerEmail, ECU14_OWNER_EMAIL);
    assert.equal(sc.sourceProvenance.ownerDisplayName, ECU14_OWNER_DISPLAY_NAME);
    assert.ok(sc.sourceProvenance.file1Title.length > 5, 'File 1 title must be captured');
    assert.ok(sc.sourceProvenance.file2Title.length > 5, 'File 2 title must be captured');
    assert.equal(sc.sourceProvenance.file2HeaderMeta.exportDateFa, '۱۴۰۵/۹/۹');
    assert.equal(sc.sourceProvenance.file2HeaderMeta.claimedWordCount, 45757);
    assert.equal(sc.sourceProvenance.file2HeaderMeta.claimedCoveragePercent, '100.0%');

    // Verify key technical tokens, market disambiguations, HW/SW codes, and formula are 100% present
    const mustContain = [
      'F01R00DC3J',
      'X4CI1P08',
      'FC34MA',
      'EC5_AT',
      'EPROM',
      '27C128',
      'Aurix',
      'TC275',
      'ALDL',
      'K-Line',
      'CAN-FD',
      'DoIP',
      'TPROT',
      'SGW',
      '$T_{inj}$',
      'MP5.2',
      'ME7.4.4',
      'سازه‌پویش',
      'اسپیکو',
      'Aisin',
      'Powertech',
    ];
    for (const token of mustContain) {
      assert.ok(run1.mergedMarkdown.includes(token), `Merged corpus must preserve technical token: ${token}`);
    }

    // Verify deterministic export helpers
    const exportedMd = exportMergedCorpusMarkdown(run1);
    const exportedJson = JSON.parse(exportMergedCorpusJson(run1)) as {
      mergedSha256: string;
      scorecard: { zeroLossVerified: boolean };
    };
    assert.equal(exportedMd, run1.mergedMarkdown, 'Exported MD must match canonical merged Markdown');
    assert.equal(exportedJson.mergedSha256, run1.mergedSha256);
    assert.equal(exportedJson.scorecard.zeroLossVerified, true);
  });

  it('2. Routing, Sovereign Ownership, Idempotency & 100% Bidirectional Cross-Ref Symmetry across Vols 2, 4, 5, 6, 10', async () => {
    setForceInMemoryMasterEncyclopedia(true);
    clearInMemoryMasterEncyclopediaStore();
    resetCombustionIngestMemoCache();
    resetIranEcu14IngestorCache();

    // First full official ingestion
    await ensureAllOfficialEncyclopediaIngested();
    const volumesAfter1 = await listMasterVolumes();
    const chaptersAfter1 = await listMasterChapters();
    const unitsAfter1 = await listMasterKnowledgeUnits();

    // Verify no duplicate volumes created
    const volIds = volumesAfter1.map((v) => v.id);
    assert.equal(new Set(volIds).size, volIds.length, 'Must not create duplicate volume IDs');
    assert.ok(volIds.includes(VOL_04_ECU_FUNDAMENTALS_ID), 'Vol 4 must exist');
    assert.ok(volIds.includes(VOL_06_TRANSMISSION_EV_ID), 'Vol 6 must exist');

    // Verify Lessons 1–11 unified into Vol 4 (ch-v4-hist-01..05), Lessons 12–13 in Vol 6, Lesson 14 in Vol 8
    const {
      VOL4_UNIFIED_HISTORY_CHAPTER_IDS,
      collectRecordedSourceOriginIds,
      resolveCanonicalChapterTarget,
    } = await import('./canonicalMatrixRedirect.ts');
    const VOL_08_HYBRID_EV_ID = 'vol-ref-08-hybrid-ev';
    assert.ok(volIds.includes(VOL_08_HYBRID_EV_ID), 'Vol 8 must exist');

    const vol4Chapters = chaptersAfter1.filter((c) => c.volumeId === VOL_04_ECU_FUNDAMENTALS_ID);
    const vol6Chapters = chaptersAfter1.filter((c) => c.volumeId === VOL_06_TRANSMISSION_EV_ID);
    const vol8Chapters = chaptersAfter1.filter((c) => c.volumeId === VOL_08_HYBRID_EV_ID);
    const recordedOrigins = collectRecordedSourceOriginIds(unitsAfter1);

    for (let n = 1; n <= 11; n++) {
      const chId = `ch-ecu14-l${String(n).padStart(2, '0')}`;
      const resolved = resolveCanonicalChapterTarget(VOL_04_ECU_FUNDAMENTALS_ID, chId);
      assert.equal(resolved.targetVolumeId, VOL_04_ECU_FUNDAMENTALS_ID);
      assert.ok(
        vol4Chapters.some((c) => c.id === resolved.targetChapterId),
        `Lesson ${n} (${chId}) canonical target ${resolved.targetChapterId} must exist in Volume 4`
      );
      assert.ok(recordedOrigins.has(chId), `Lesson ${n} (${chId}) must be tracked in sourceOriginIds`);
    }
    for (let n = 12; n <= 13; n++) {
      const chId = `ch-ecu14-l${String(n).padStart(2, '0')}`;
      assert.ok(
        vol6Chapters.some((c) => c.id === chId),
        `Lesson ${n} (${chId}) must be routed to Volume 6`
      );
    }
    assert.ok(
      vol8Chapters.some((c) => c.id === 'ch-ecu14-l14'),
      'Lesson 14 (ch-ecu14-l14) must be routed to Volume 8 (Hybrid/EV)'
    );

    // Verify pre-existing Vol 4 (Siemens HW merged into Hist 4) & Vol 6 chapter 1 preserved
    assert.ok(
      vol4Chapters.some((c) => c.id === VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH4_SIEMENS_CROUSE_CNG),
      'Unified Vol 4 Siemens/Crouse chapter must exist'
    );
    assert.ok(
      recordedOrigins.has('ch-siemens-hw-evolution'),
      'Pre-existing Vol 4 Siemens HW chapter must be preserved in sourceOriginIds'
    );
    assert.ok(
      vol6Chapters.some((c) => c.id === 'vol-ref-06-transmission-chassis-ev-ch-1'),
      'Pre-existing Vol 6 chapter 1 must be preserved'
    );

    // Verify sovereign ownership on all unified Vol 4 history units and Vol 6/8 ecu14 units
    const relevantChapterIds = new Set<string>([
      ...Object.values(VOL4_UNIFIED_HISTORY_CHAPTER_IDS),
      'ch-ecu14-l12',
      'ch-ecu14-l13',
      'ch-ecu14-l14',
    ]);
    const relevantUnits = unitsAfter1.filter((u) => relevantChapterIds.has(u.chapterId));
    assert.ok(relevantUnits.length >= 9, 'Unified Vol 4 history + Vol 6/8 ecu14 units must exist');
    for (const u of relevantUnits) {
      const meta = (u.technicalMetadataJson || {}) as Record<string, unknown>;
      assert.equal(meta.contributorEmail, ECU14_OWNER_EMAIL);
      assert.equal(meta.submittedByRole, 'owner', `Unit ${u.id} must have submittedByRole === 'owner'`);
    }

    // Verify 100% live Bidirectional Cross-Reference Symmetry (A <-> B, 0 broken links)
    const validChapterIds = new Set(chaptersAfter1.map((c) => c.id));
    const liveLinks: Array<{ sourceChapterId: string; targetChapterId: string }> = [];
    for (const u of unitsAfter1) {
      if (u.lifecycleStatus !== 'active' || u.verificationStatus === 'rejected') continue;
      const meta = (u.technicalMetadataJson || {}) as Record<string, unknown>;
      if (!Array.isArray(meta.crossReferences)) continue;
      for (const ref of meta.crossReferences as Array<Record<string, unknown>>) {
        const dst = String(ref.targetChapterId || '');
        if (!dst) continue;
        if (relevantChapterIds.has(u.chapterId) || relevantChapterIds.has(dst)) {
          liveLinks.push({ sourceChapterId: u.chapterId, targetChapterId: dst });
        }
      }
    }

    const symmetrySensor = evaluateCrossRefSymmetrySensor({
      links: liveLinks,
      validChapterIds,
    });
    assert.equal(
      symmetrySensor.status,
      'PASS',
      `Live CrossRefSymmetrySensor must PASS: ${symmetrySensor.summaryFa}`
    );
    assert.equal(symmetrySensor.metrics.brokenLinksCount, 0, 'Must have 0 broken cross-reference links');
    assert.equal(symmetrySensor.metrics.asymmetricEdgesCount, 0, 'Must have 0 asymmetric cross-reference edges');

    // Run idempotency check (second full run must create 0 duplicate chapters/units/cross-refs)
    resetIranEcu14IngestorCache();
    const secondIngest = await ensureIranEcuHistory14LessonsIngested();
    assert.equal(secondIngest.unitsCreated, 0, 'Second ingest must create 0 new units');
    assert.equal(secondIngest.backReferencesAdded, 0, 'Second ingest must add 0 duplicate cross-refs');

    const chaptersAfter2 = await listMasterChapters();
    const unitsAfter2 = await listMasterKnowledgeUnits();
    assert.equal(chaptersAfter2.length, chaptersAfter1.length, 'Chapter count must remain invariant on re-ingest');
    assert.equal(unitsAfter2.length, unitsAfter1.length, 'Unit count must remain invariant on re-ingest');

    const liveScorecard = await getIranEcu14UnionMergeScorecard();
    assert.equal(liveScorecard.zeroLossVerified, true);
    assert.ok(liveScorecard.sensors.every((s) => s.status === 'PASS'));
  });

  it('3. Interactive Matrix Widget: exact 81 rows, anti-false-match disambiguation (فیدلیتی / لیفان ۸۲۰), Persian/digit & HW/SW search, combinable filters', () => {
    const corpus = runZeroLossUnionMerger();
    const entries = extractIranEcuHistoricalMatrix(corpus);

    // Exact 81 entries extracted strictly from the 14 merged tables
    assert.equal(entries.length, 81, 'Matrix must contain exactly 81 rows (zero fabricated)');
    const vol4Entries = entries.filter((e) => e.targetVolumeId === VOL_04_ECU_FUNDAMENTALS_ID);
    const vol6Entries = entries.filter((e) => e.targetVolumeId === VOL_06_TRANSMISSION_EV_ID);
    const vol8Entries = entries.filter((e) => e.targetVolumeId === 'vol-ref-08-hybrid-ev');
    assert.equal(vol4Entries.length, 66, 'Vol 4 lessons 1-11 must yield 66 table rows');
    assert.equal(vol6Entries.length, 10, 'Vol 6 lessons 12-13 (TCU) must yield 10 table rows');
    assert.equal(vol8Entries.length, 5, 'Vol 8 lesson 14 (Hybrid/EV) must yield 5 table rows');

    // Anti-false-match test 1: "فیدلیتی" must match ONLY 6DCT250 & 7DCT300 and NEVER Wanliyang CVT
    const fidelityMatches = filterIranEcuMatrixEntries(entries, { query: 'فیدلیتی' });
    assert.ok(fidelityMatches.length >= 2, 'فیدلیتی must match its real DCT entries');
    assert.ok(
      fidelityMatches.some((e) => /6DCT250/i.test(e.ecuModel)),
      'فیدلیتی must match 6DCT250'
    );
    assert.ok(
      fidelityMatches.some((e) => /7DCT300/i.test(e.ecuModel)),
      'فیدلیتی must match 7DCT300'
    );
    assert.equal(
      fidelityMatches.some((e) => /Wanliyang/i.test(e.ecuModel)),
      false,
      'فیدلیتی MUST NEVER falsely match Wanliyang CVT (disambiguationNote must be excluded from search)'
    );

    // Verify Wanliyang CVT still preserved its disambiguationNote for display in detail card
    const wanliyangRow = entries.find((e) => /Wanliyang/i.test(e.ecuModel));
    assert.ok(wanliyangRow, 'Wanliyang CVT row must exist');
    assert.ok(
      wanliyangRow.disambiguationNote && wanliyangRow.disambiguationNote.includes('فیدلیتی'),
      'Wanliyang CVT row must retain disambiguationNote for UI card display'
    );

    // Anti-false-match test 2: "لیفان ۸۲۰" must NEVER match Punch CVT
    const lifan820Matches = filterIranEcuMatrixEntries(entries, { query: 'لیفان ۸۲۰' });
    assert.equal(
      lifan820Matches.some((e) => /Punch/i.test(e.ecuModel)),
      false,
      'لیفان ۸۲۰ MUST NEVER falsely match Punch CVT'
    );

    // Persian / Arabic Ye & Kaf normalization: "کوییک" === "كوييك"
    assert.equal(
      normalizePersianSearchText('کوییک'),
      normalizePersianSearchText('كوييك')
    );
    const quickFa = filterIranEcuMatrixEntries(entries, { query: 'کوییک' });
    const quickAr = filterIranEcuMatrixEntries(entries, { query: 'كوييك' });
    assert.ok(quickFa.length > 0, 'کوییک must return matching entries');
    assert.deepEqual(
      quickFa.map((e) => e.id),
      quickAr.map((e) => e.id),
      'Arabic كوييك and Persian کوییک must return identical results'
    );

    // Persian / Latin digit normalization: "۲۰۶" === "206"
    const p206Fa = filterIranEcuMatrixEntries(entries, { query: '۲۰۶' });
    const p206En = filterIranEcuMatrixEntries(entries, { query: '206' });
    assert.ok(p206Fa.length > 0, '۲۰۶ must return matching entries');
    assert.deepEqual(
      p206Fa.map((e) => e.id),
      p206En.map((e) => e.id),
      '۲۰۶ and 206 must return identical results'
    );

    // Exact HW/SW code lookups
    const hwMatches1 = filterIranEcuMatrixEntries(entries, { query: 'F01R00DC3J' });
    const hwMatches2 = filterIranEcuMatrixEntries(entries, { query: 'FC34MA' });
    const hwMatches3 = filterIranEcuMatrixEntries(entries, { query: 'X4CI1P08' });
    assert.ok(hwMatches1.length >= 1, 'F01R00DC3J must match');
    assert.ok(hwMatches2.length >= 1, 'FC34MA must match');
    assert.ok(hwMatches3.length >= 1, 'X4CI1P08 must match');

    // Combinable filters (scopePreset + category + protocol)
    const tcuFiltered = filterIranEcuMatrixEntries(entries, {
      scopePreset: 'vol6_tcu_ev',
      category: 'dct',
    });
    assert.ok(tcuFiltered.length >= 4, 'Combining vol6_tcu_ev + dct must return DCT entries');
    assert.ok(tcuFiltered.every((e) => e.category === 'dct'));

    const lockedCanFd = filterIranEcuMatrixEntries(entries, {
      protocol: 'canfd_doip',
    });
    assert.ok(lockedCanFd.length >= 1, 'canfd_doip protocol filter must return modern ECUs/EVs');
  });

  it('4. Real Vol 4 & Vol 6 DOCX Generation: preserves all 14 tables (81 rows), RTL/tblHeader/cantSplit, Section 3 warnings, clean $T_{inj}$ subscript (0 raw $ leaks), and Provenance table', async () => {
    setForceInMemoryMasterEncyclopedia(true);
    clearInMemoryMasterEncyclopediaStore();
    resetCombustionIngestMemoCache();
    resetIranEcu14IngestorCache();

    await ensureAllOfficialEncyclopediaIngested();
    const volumes = await listMasterVolumes();
    const chapters = await listMasterChapters();
    const units = await listMasterKnowledgeUnits();

    const vol4Bytes = await compileEncyclopediaToDocxBuffer({
      volumes,
      chapters,
      units,
      volumeId: VOL_04_ECU_FUNDAMENTALS_ID,
    });
    const vol6Bytes = await compileEncyclopediaToDocxBuffer({
      volumes,
      chapters,
      units,
      volumeId: VOL_06_TRANSMISSION_EV_ID,
    });

    const vol8Bytes = await compileEncyclopediaToDocxBuffer({
      volumes,
      chapters,
      units,
      volumeId: 'vol-ref-08-hybrid-ev',
    });

    assert.ok(vol4Bytes.byteLength > 20_000, 'Vol 4 DOCX must be a valid non-trivial binary');
    assert.ok(vol6Bytes.byteLength > 15_000, 'Vol 6 DOCX must be a valid non-trivial binary');
    assert.ok(vol8Bytes.byteLength > 10_000, 'Vol 8 DOCX must be a valid non-trivial binary');

    const zip4 = await JSZip.loadAsync(vol4Bytes);
    const zip6 = await JSZip.loadAsync(vol6Bytes);
    const zip8 = await JSZip.loadAsync(vol8Bytes);
    const xml4 = await zip4.file('word/document.xml')!.async('string');
    const xml6 = await zip6.file('word/document.xml')!.async('string');
    const xml8 = await zip8.file('word/document.xml')!.async('string');
    const plain4 = xml4.replace(/<[^>]+>/g, '').replace(/[\u2066-\u2069]/g, '');
    const plain6 = xml6.replace(/<[^>]+>/g, '').replace(/[\u2066-\u2069]/g, '');
    const plain8 = xml8.replace(/<[^>]+>/g, '').replace(/[\u2066-\u2069]/g, '');

    // Verify OOXML RTL table integrity markers & rendered plain text
    for (const [label, xml, plain] of [
      ['Vol 4', xml4, plain4],
      ['Vol 6', xml6, plain6],
      ['Vol 8', xml8, plain8],
    ] as const) {
      assert.ok(xml.includes('w:tblHeader'), `${label} DOCX must include w:tblHeader for repeating headers`);
      assert.ok(xml.includes('w:cantSplit'), `${label} DOCX must include w:cantSplit on table rows`);
      assert.ok(xml.includes('w:bidiVisual'), `${label} DOCX must include w:bidiVisual for RTL tables`);
      assert.ok(xml.includes('Vazir'), `${label} DOCX must preserve Vazir typography`);
      assert.ok(
        plain.includes('hossein.roosta.90@gmail.com'),
        `${label} DOCX must include Authenticity & Provenance owner email`
      );
      assert.ok(
        plain.includes('۱۴۰۵/۹/۹'),
        `${label} DOCX must include File 2 provenance date ۱۴۰۵/۹/۹`
      );
      assert.ok(
        plain.includes('خط قرمزها، تله‌های کارگاهی و قلق‌های تجربی'),
        `${label} DOCX must include Section 3 workshop red-lines warning boxes`
      );
      // Verify ZERO raw $T_{inj}$ LaTeX delimiter leak
      assert.equal(
        plain.includes('$T_{inj}$'),
        false,
        `${label} DOCX MUST NOT leak raw $T_{inj}$ into word/document.xml`
      );
    }

    // Verify Lesson 6 $T_{inj}$ in Vol 4 rendered with genuine OOXML subscript!
    assert.ok(
      xml4.includes('w:vertAlign w:val="subscript"'),
      'Vol 4 DOCX must render $T_{inj}$ with real OOXML subscript (<w:vertAlign w:val="subscript"/>)'
    );
    assert.ok(plain4.includes('Tinj'), 'Vol 4 DOCX must render T followed by subscript inj');

    // Verify every single one of the 81 table rows' primary family / identifier appears in its canonical Volume's DOCX
    const corpus = runZeroLossUnionMerger();
    for (const lesson of corpus.lessons) {
      const targetPlain =
        lesson.lessonNumber <= 11 ? plain4 : lesson.lessonNumber <= 13 ? plain6 : plain8;
      const targetName =
        lesson.lessonNumber <= 11 ? 'Vol 4' : lesson.lessonNumber <= 13 ? 'Vol 6' : 'Vol 8';
      assert.ok(
        targetPlain.includes(lesson.referenceTable.headers[0].replace(/\*\*/g, '').trim()),
        `${targetName} DOCX must contain Lesson ${lesson.lessonNumber} table header`
      );
      for (const row of lesson.referenceTable.rows) {
        const probe = row.cells[0]
          .replace(/\*\*/g, '')
          .replace(/\*/g, '')
          .replace(/_/g, '')
          .split(/[(/،]/)[0]
          .trim();
        if (probe.length >= 3) {
          assert.ok(
            targetPlain.includes(probe),
            `${targetName} DOCX must preserve Lesson ${lesson.lessonNumber} row ${row.rowIndex} ("${probe}")`
          );
        }
      }
    }
  });
});
