import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  BAKHSH1_FILENAME,
  BAKHSH2_FILENAME,
  BAKHSH_OWNER_EMAIL,
  VOL_10_BAKHSH_ID,
  ensureBakhshSiemensSeriesIngested,
  parseBakhshSiemensCorpus,
  resetBakhshIngestorCacheForTests,
} from './bakhshSiemensSeriesIngestor.ts';
import {
  ensureAllOfficialEncyclopediaIngested,
  resetCombustionIngestMemoCache,
} from './combustionKnockEgtNetworkIngestor.ts';
import { auditAllEncyclopediaVolumesStructure } from './masterExporters.ts';
import { resetStarterRichIngestorCacheForTests } from './starterVolumesRichIngestor.ts';
import { resetDynoIngestorCacheForTests } from './dynoEncyclopediaIngestor.ts';
import { resetValeoSiemensIngestorCacheForTests } from './valeoAndSiemensIngestor.ts';
import { resetCollaborationStoreForTests } from '../../db/collaborationRepository.ts';
import {
  clearInMemoryMasterEncyclopediaStore,
  listMasterChapters,
  listMasterKnowledgeUnits,
  listMasterVolumes,
  setForceInMemoryMasterEncyclopedia,
} from '../../db/masterEncyclopediaRepository.ts';

describe('Bakhsh1 & Bakhsh2 Zero-Loss Ingestion + Volumes 7 & 8 Revival Suite', () => {
  it('1. parses Bakhsh1 & Bakhsh2 into 10 Volume 10 chapters while preserving 100% of ledgers and hex/decimal anchors', () => {
    const bakhsh1Path = path.resolve(process.cwd(), 'public', 'assets', 'aistudio', BAKHSH1_FILENAME);
    const bakhsh2Path = path.resolve(process.cwd(), 'public', 'assets', 'aistudio', BAKHSH2_FILENAME);
    assert.equal(fs.existsSync(bakhsh1Path), true, 'Bakhsh1 markdown file must exist on disk');
    assert.equal(fs.existsSync(bakhsh2Path), true, 'Bakhsh2 markdown file must exist on disk');

    const { chapters, scorecard } = parseBakhshSiemensCorpus();

    assert.equal(scorecard.unassignedCount, 0, 'All content from Bakhsh1 & Bakhsh2 must be assigned');
    assert.equal(scorecard.zeroTruncationVerified, true, 'Zero truncation verification must pass');
    assert.equal(chapters.length, 10, 'Must produce 1 roadmap chapter + 9 lesson chapters (10 total)');
    assert.ok(scorecard.bakhsh1Words >= 65000, `Expected Bakhsh1 ~77.5k raw words, got ${scorecard.bakhsh1Words}`);
    assert.ok(scorecard.bakhsh2Words >= 20000, `Expected Bakhsh2 ~25.3k raw words, got ${scorecard.bakhsh2Words}`);
    assert.ok(scorecard.totalWords >= 80000, `Expected combined >= 80k clean words after verified chat-ledger stripping, got ${scorecard.totalWords}`);
    assert.equal(scorecard.ledgerAnchorsCoveragePercent, 100, '100% of ledger anchors must be preserved in main body');
    assert.ok(scorecard.ledgerBlocksVerifiedAndStripped >= 100, 'Repetitive chat-ledger blocks must be audited and stripped');

    const expectedChapterIds = [
      'ch-bakhsh-00-roadmap-audit',
      'ch-bakhsh-l01',
      'ch-bakhsh-l02',
      'ch-bakhsh-l03',
      'ch-bakhsh-l04',
      'ch-bakhsh-l05',
      'ch-bakhsh-l06',
      'ch-bakhsh-l07',
      'ch-bakhsh-l08',
      'ch-bakhsh-l09',
    ];
    assert.deepEqual(
      chapters.map((c) => c.id),
      expectedChapterIds,
      'Must emit canonical chapter IDs for roadmap + lessons 1..9'
    );

    const ch8 = chapters.find((c) => c.id === 'ch-bakhsh-l08')!;
    assert.ok(
      ch8.sourceFiles.includes(BAKHSH1_FILENAME) && ch8.sourceFiles.includes(BAKHSH2_FILENAME),
      'ch-bakhsh-l08 must unify Dars 8-1 from Bakhsh1 and Dars 8-2/8-3 from Bakhsh2 sequentially'
    );

    const fullText = chapters.flatMap((c) => c.units.map((u) => u.cleanText)).join('\n');
    for (const anchor of ['0x14000', '0x68000', '58982', 'FCE6']) {
      assert.ok(fullText.includes(anchor), `Parsed corpus must preserve hex/decimal anchor ${anchor}`);
      assert.ok(scorecard.preservedHexAnchors.includes(anchor), `Scorecard must confirm preservation of ${anchor}`);
    }
  });

  it('2. idempotently ingests Bakhsh1 & Bakhsh2 into Volume 10 and keeps Volumes 1..10 completely unbroken', async () => {
    setForceInMemoryMasterEncyclopedia(true);
    clearInMemoryMasterEncyclopediaStore();
    await resetCollaborationStoreForTests();
    resetBakhshIngestorCacheForTests();
    resetStarterRichIngestorCacheForTests();
    resetDynoIngestorCacheForTests();
    resetValeoSiemensIngestorCacheForTests();
    resetCombustionIngestMemoCache();

    // First verify standalone Bakhsh ingestion idempotency
    const firstBakhsh = await ensureBakhshSiemensSeriesIngested();
    assert.equal(firstBakhsh.chaptersCount, 10);
    assert.ok(firstBakhsh.unitsCreated >= 25, `Expected >= 25 Bakhsh units created, got ${firstBakhsh.unitsCreated}`);
    assert.equal(firstBakhsh.unassignedCount, 0);

    resetBakhshIngestorCacheForTests();
    const secondBakhsh = await ensureBakhshSiemensSeriesIngested();
    assert.equal(secondBakhsh.unitsCreated, 0, 'Re-running Bakhsh ingestor must be 100% idempotent');
    assert.equal(secondBakhsh.unitsUpdated, 0, 'Re-running Bakhsh ingestor must not mutate unchanged units');

    // Run full encyclopedia ingestion orchestrator
    await ensureAllOfficialEncyclopediaIngested();

    const [volumes, chapters, units] = await Promise.all([
      listMasterVolumes(),
      listMasterChapters(),
      listMasterKnowledgeUnits(),
    ]);

    const audit = auditAllEncyclopediaVolumesStructure({ volumes, chapters, units });

    assert.equal(audit.totalVolumes, 10, 'Master Encyclopedia must contain all 10 volumes');
    assert.deepEqual(audit.missingVolumeNumbers, [], 'Volumes 1..10 must have zero gaps');

    const vol6 = volumes.find((v) => v.id === 'vol-ref-06-transmission-chassis-ev');
    const vol7 = volumes.find((v) => v.id === 'vol-ref-07-body-hvac-adas');
    const vol8 = volumes.find((v) => v.id === 'vol-ref-08-hybrid-ev');

    assert.ok(vol6, 'Volume 6 must preserve its canonical ID vol-ref-06-transmission-chassis-ev');
    assert.equal(vol6.volumeNumber, 6);
    assert.equal(vol6.automotiveDomain, 'chassis_brakes');
    assert.equal(
      chapters.some((c) => c.id === 'vol-ref-06-transmission-chassis-ev-ch-2'),
      false,
      'Legacy EV starter chapter ch-2 must no longer remain in Volume 6'
    );

    assert.ok(vol7, 'Volume 7 (vol-ref-07-body-hvac-adas) must exist');
    assert.equal(vol7.volumeNumber, 7);
    assert.equal(vol7.automotiveDomain, 'body_hvac');
    const vol7Units = units.filter((u) => u.volumeId === vol7.id && u.lifecycleStatus === 'active');
    assert.ok(vol7Units.length >= 2, 'Volume 7 must contain populated Body/HVAC & SRS/ADAS reference chapters');

    assert.ok(vol8, 'Volume 8 (vol-ref-08-hybrid-ev) must exist');
    assert.equal(vol8.volumeNumber, 8);
    assert.equal(vol8.automotiveDomain, 'hybrid_ev');
    const vol8Units = units.filter((u) => u.volumeId === vol8.id && u.lifecycleStatus === 'active');
    assert.ok(vol8Units.length >= 2, 'Volume 8 must contain populated HEV/PHEV/EV & BMS reference chapters');

    // Verify Bakhsh units inside Volume 10 retain owner attribution and anchors
    const bakhshVol10Units = units.filter(
      (u) => u.volumeId === VOL_10_BAKHSH_ID && u.chapterId.startsWith('ch-bakhsh-') && u.lifecycleStatus === 'active'
    );
    assert.ok(bakhshVol10Units.length >= 25);
    const meta0 = (bakhshVol10Units[0].technicalMetadataJson || {}) as Record<string, unknown>;
    assert.equal(meta0.contributorEmail, BAKHSH_OWNER_EMAIL);
    const bakhshCombined = bakhshVol10Units.map((u) => u.cleanText).join('\n');
    for (const anchor of ['0x14000', '0x68000', '58982', 'FCE6']) {
      assert.ok(bakhshCombined.includes(anchor), `Ingested Volume 10 Bakhsh units must retain ${anchor}`);
    }
  });
});
