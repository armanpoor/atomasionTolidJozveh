import { describe, it, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';
import {
  clearInMemoryMasterEncyclopediaStore,
  createMasterKnowledgeUnit,
  listMasterChapters,
  listMasterKnowledgeUnits,
  listMasterVolumes,
  setForceInMemoryMasterEncyclopedia,
} from '../../db/masterEncyclopediaRepository.ts';
import {
  buildParsedBookForEncyclopedia,
  compileEncyclopediaToDocxBuffer,
} from './masterExporters.ts';
import {
  ensureStarterReferenceVolumes,
  resetCollaborationStoreForTests,
} from '../../db/collaborationRepository.ts';
import {
  STARTER_OWNER_DISPLAY_NAME,
  STARTER_OWNER_EMAIL,
  ensureStarterRichContentIngested,
  resetStarterRichIngestorCacheForTests,
} from './starterVolumesRichIngestor.ts';
import {
  ensureAllOfficialEncyclopediaIngested,
  resetCombustionIngestMemoCache,
} from './combustionKnockEgtNetworkIngestor.ts';
import { resetIranEcu14IngestorCache } from './iranEcuHistory14LessonsIngestor.ts';
import { resetDynoIngestorCacheForTests } from './dynoEncyclopediaIngestor.ts';
import { resetValeoSiemensIngestorCacheForTests } from './valeoAndSiemensIngestor.ts';
import { resetBakhshIngestorCacheForTests } from './bakhshSiemensSeriesIngestor.ts';
import {
  VOL8_AUTHOR_DISPLAY_NAME,
  VOL8_AUTHOR_EMAIL,
  VOL8_CH1_FIGURE_ASSETS,
  VOL8_CH1_MARKDOWN,
  VOL8_CH2_FIGURE_ASSETS,
  VOL8_CH2_MARKDOWN,
  VOL8_CH3_FIGURE_ASSETS,
  VOL8_CH3_MARKDOWN,
  VOL8_CH4_FIGURE_ASSETS,
  VOL8_CH4_MARKDOWN,
  VOL8_SUBMITTED_BY_ROLE,
  getVol8Ecu14CapstoneMarkdown,
  getVol8Ecu14LeadInMarkdown,
} from './vol8HybridEvContent.ts';

function countWords(text: string): number {
  return text
    .replace(/[#>*_`|\-[\]()]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 0).length;
}

describe('Volume 8 (Hybrid / EV / HV Safety / BMS / Inverter / VCU-HCU) Comprehensive Verification', () => {
  beforeEach(() => {
    setForceInMemoryMasterEncyclopedia(true);
    clearInMemoryMasterEncyclopediaStore();
    resetCollaborationStoreForTests();
    resetStarterRichIngestorCacheForTests();
    resetIranEcu14IngestorCache();
    resetDynoIngestorCacheForTests();
    resetValeoSiemensIngestorCacheForTests();
    resetBakhshIngestorCacheForTests();
    resetCombustionIngestMemoCache();
  });

  after(() => {
    setForceInMemoryMasterEncyclopedia(false);
  });

  it('1. meets mandatory expansion word-count targets (Ch1>=3800, Ch2>=3400, Ch3>=3600, Ch4>=3600, combined Vol 8 >=16500)', () => {
    const ch1Words = countWords(VOL8_CH1_MARKDOWN);
    const ch2Words = countWords(VOL8_CH2_MARKDOWN);
    const ch3Words = countWords(VOL8_CH3_MARKDOWN);
    const ch4Words = countWords(VOL8_CH4_MARKDOWN);

    assert.ok(ch1Words >= 3800, `Vol 8 Ch 1 word count (${ch1Words}) must be >= 3800`);
    assert.ok(ch2Words >= 3400, `Vol 8 Ch 2 word count (${ch2Words}) must be >= 3400`);
    assert.ok(ch3Words >= 3600, `Vol 8 Ch 3 word count (${ch3Words}) must be >= 3600`);
    assert.ok(ch4Words >= 3600, `Vol 8 Ch 4 word count (${ch4Words}) must be >= 3600`);

    const ch5BridgeWords =
      countWords(getVol8Ecu14LeadInMarkdown('ch-ecu14-l14')) +
      countWords(getVol8Ecu14CapstoneMarkdown('ch-ecu14-l14'));
    // Note: raw Lesson 14 contributes ~2,997 words in runtime corpus
    const combinedWithMinCh5 = ch1Words + ch2Words + ch3Words + ch4Words + ch5BridgeWords + 2900;
    assert.ok(
      combinedWithMinCh5 >= 16500,
      `Volume 8 combined word count (~${combinedWithMinCh5}) must be >= 16500`
    );
  });

  it('2. preserves 100% of original Volume 8 technical anchors across Chapters 1-4', () => {
    const ch1Required = [
      'ECE R100',
      'FMVSS 305',
      'ISO 6469',
      'Class B',
      '500 Ω/V',
      '100 Ω/V',
      '40 kΩ',
      '200 kΩ',
      '400 kΩ',
      'Class 0',
      'IEC 60903',
      '1000V VDE',
      'CAT III 1000V',
      'MSD',
      'HRC',
      'HVIL',
      'BDU',
      'Pre-charge',
      '500 تا 1500 میکروفاراد',
      'Inrush Current',
      'LOTO',
      'Live-Dead-Live',
    ];
    for (const token of ch1Required) {
      assert.ok(VOL8_CH1_MARKDOWN.includes(token), `Ch1 missing anchor: ${token}`);
    }

    const ch2Required = [
      'MHEV',
      'Series Hybrid',
      'Parallel Hybrid',
      'EREV',
      'PHEV',
      'DHT',
      'e-CVT',
      'BEV',
      'PMSM',
      'VCU',
      'HCU',
      'MCU',
      'BMS',
      'ICE ECU',
      'Slave',
      'CAN-FD',
      'DoIP',
      'تیگو ۸ پرو',
      '19.27 کیلووات‌ساعت',
      '545 نیوتن‌متر',
      'لاماری ایما',
      '130 کیلوواتی',
      'تویوتا کرولا',
      'KMC EJ7',
      'BYD',
      'VW ID.4',
    ];
    for (const token of ch2Required) {
      assert.ok(VOL8_CH2_MARKDOWN.includes(token), `Ch2 missing anchor: ${token}`);
    }

    const ch3Required = [
      'LFP',
      'NMC',
      '100S2P',
      '3.2 V',
      '3.7 V',
      '270',
      '150',
      '210',
      'CSC',
      '±2 mV',
      '30 تا 50 mV',
      'Dissipative Balancing',
      '50 تا 200',
      'Active / Energy-Transfer Balancing',
      'Coulomb Counting',
      'EKF',
      'SOC',
      'SOH',
      'SOP',
      '70 تا 75',
      'P0AA6',
      'IMD',
      '0.5 MΩ',
      'PTC Heater',
      'OBC',
      'PAG',
      'POE',
    ];
    for (const token of ch3Required) {
      assert.ok(VOL8_CH3_MARKDOWN.includes(token), `Ch3 missing anchor: ${token}`);
    }

    const ch4Required = [
      'IGBT',
      '8 تا 15 kHz',
      'SiC MOSFET',
      '40 تا 100 kHz',
      '98.5٪',
      'Resolver',
      '0.1°',
      'FOC',
      'E-Axle',
      'DC-DC Converter',
      '13.8V تا 14.4V',
      '1.5 kW',
      '3.0 kW',
      'OBC',
      'Type 2',
      'PP',
      'CP',
      '1 kHz',
      '16٪',
      '50٪',
      'CCS2',
      'ISO 15118',
      'DIN 70121',
      'GB/T',
      'GB/T 27930',
      'S+',
      'CC1',
      'Regenerative Braking',
      'iBooster',
      'SOC > 95%',
      '< 0°C',
      'Lithium Plating',
    ];
    for (const token of ch4Required) {
      assert.ok(VOL8_CH4_MARKDOWN.includes(token), `Ch4 missing anchor: ${token}`);
    }
  });

  it('3. enforces non-negotiable HV Life-Safety mandates + Vol 9 Dyno & Vol 10 Calibration bridges', () => {
    // HV Safety mandates in Ch1
    assert.ok(VOL8_CH1_MARKDOWN.includes('تست دمش هوا'), 'Ch1 must enforce glove air inflation test');
    assert.ok(VOL8_CH1_MARKDOWN.includes('۱۰ تا ۱۵ دقیقه'), 'Ch1 must mandate capacitor discharge wait');
    assert.ok(VOL8_CH1_MARKDOWN.includes('Live-Dead-Live'), 'Ch1 must mandate Live-Dead-Live procedure');
    assert.ok(VOL8_CH1_MARKDOWN.includes('60V DC'), 'Ch1 must require < 60V DC verification threshold');
    assert.ok(
      VOL8_CH1_MARKDOWN.includes('Thermal Runaway') && VOL8_CH1_MARKDOWN.includes('خودتأمین اکسیژن'),
      'Ch1 must warn about self-oxygenating lithium Thermal Runaway fire'
    );

    // Ch4 flat-tow warning & Vol 9 / Vol 10 forward bridges
    assert.ok(
      VOL8_CH4_MARKDOWN.includes('Back-EMF') && VOL8_CH4_MARKDOWN.includes('Flatbed'),
      'Ch4 must warn against flat-towing PMSM EVs'
    );
    assert.ok(
      VOL8_CH4_MARKDOWN.includes('Constant Torque Region') &&
        VOL8_CH4_MARKDOWN.includes('Field Weakening') &&
        VOL8_CH4_MARKDOWN.includes('9549') &&
        VOL8_CH4_MARKDOWN.includes('Dyno Mode'),
      'Ch4 must include the Volume 9 EV Dyno torque/field-weakening bridge'
    );
    assert.ok(
      VOL8_CH4_MARKDOWN.includes('VCU / HCU') &&
        VOL8_CH4_MARKDOWN.includes('Thermal Derating') &&
        VOL8_CH4_MARKDOWN.includes('OVP / UVP') &&
        VOL8_CH4_MARKDOWN.includes('P0AA6'),
      'Ch4 must include the Volume 10 safe calibration boundary bridge'
    );
  });

  it('4. verifies all 11 visual assets (1 preserved + 10 new) exist on disk, inline in markdown, and in figureAssets', () => {
    const pairs = [
      { md: VOL8_CH1_MARKDOWN, figs: VOL8_CH1_FIGURE_ASSETS },
      { md: VOL8_CH2_MARKDOWN, figs: VOL8_CH2_FIGURE_ASSETS },
      { md: VOL8_CH3_MARKDOWN, figs: VOL8_CH3_FIGURE_ASSETS },
      { md: VOL8_CH4_MARKDOWN, figs: VOL8_CH4_FIGURE_ASSETS },
    ];
    const allFigs = pairs.flatMap((p) => p.figs);
    assert.equal(allFigs.length, 11, 'Expected 1 preserved + 10 new figures (11 total)');
    assert.ok(
      allFigs.some((f) => f.src === '/assets/encyclopedia/vol6_ev_hv_bms_inverter.jpg'),
      'Must preserve legacy /assets/encyclopedia/vol6_ev_hv_bms_inverter.jpg'
    );

    for (const { md, figs } of pairs) {
      for (const fig of figs) {
        const diskPath = path.resolve(process.cwd(), 'public', fig.src.replace(/^\//, ''));
        assert.equal(fs.existsSync(diskPath), true, `Missing image file on disk: ${diskPath}`);
        const stat = fs.statSync(diskPath);
        assert.ok(stat.size > 10_000, `Image unexpectedly small: ${diskPath} (${stat.size} bytes)`);
        assert.ok(md.includes(fig.src), `Figure ${fig.src} must be embedded inline in markdown`);
        assert.ok(fig.connectionFa.length > 20, `Figure ${fig.id} missing connectionFa`);
        assert.ok(fig.inspectionGuideFa.length > 20, `Figure ${fig.id} missing inspectionGuideFa`);
      }
    }
  });

  it('5. starter ingestor upgrades stale Vol 8 units idempotently with Hossein Roosta attribution', async () => {
    await ensureStarterReferenceVolumes();

    await createMasterKnowledgeUnit({
      id: 'unit-starter-v8-ch1-01',
      volumeId: 'vol-ref-08-hybrid-ev',
      chapterId: 'vol-ref-08-hybrid-ev-ch-1',
      blockType: 'paragraph',
      ingestBatchId: 'legacy-v8-seed',
      sourceUploadHash: 'legacy-v8-hash',
      normalizedHash: 'legacy-v8-hash',
      distinctSourceHashesJson: ['legacy-v8-hash'],
      domainTag: 'hybrid_ev',
      canonicalEntityId: 'EV:HV_SAFETY_ISOLATION_STANDARDS',
      cleanText: 'محتوای قدیمی کوتاه جلد ۸',
      wordCount: 5,
      verificationStatus: 'verified',
      lifecycleStatus: 'active',
      technicalMetadataJson: {},
    });

    await ensureStarterRichContentIngested();

    const [allChapters, allUnits] = await Promise.all([
      listMasterChapters(),
      listMasterKnowledgeUnits(),
    ]);
    const vol8Chapters = allChapters.filter((c) => c.volumeId === 'vol-ref-08-hybrid-ev');
    const vol8Units = allUnits.filter((u) => u.volumeId === 'vol-ref-08-hybrid-ev');

    assert.equal(vol8Chapters.length, 4);
    assert.equal(vol8Units.length, 4);

    for (const u of vol8Units) {
      const meta = (u.technicalMetadataJson || {}) as Record<string, unknown>;
      assert.equal(meta.contributorEmail, VOL8_AUTHOR_EMAIL);
      assert.equal(VOL8_AUTHOR_EMAIL, STARTER_OWNER_EMAIL);
      assert.equal(meta.contributorDisplayName, VOL8_AUTHOR_DISPLAY_NAME);
      assert.equal(VOL8_AUTHOR_DISPLAY_NAME, STARTER_OWNER_DISPLAY_NAME);
      assert.equal(meta.submittedByRole, VOL8_SUBMITTED_BY_ROLE);
      assert.ok(u.wordCount >= 3400, `Ingested unit ${u.id} wordCount (${u.wordCount}) must be >= 3400`);
    }

    const prevWordCounts = vol8Units.map((u) => ({ id: u.id, wordCount: u.wordCount }));
    resetStarterRichIngestorCacheForTests();
    await ensureStarterRichContentIngested();
    const afterUnits = (await listMasterKnowledgeUnits()).filter(
      (u) => u.volumeId === 'vol-ref-08-hybrid-ev'
    );
    assert.equal(afterUnits.length, 4);
    assert.deepEqual(
      afterUnits.map((u) => ({ id: u.id, wordCount: u.wordCount })),
      prevWordCounts
    );
  });

  it('6. full official 10-volume ingest builds 5-chapter Vol 8 (>=16,500 words, zero-loss Lesson 14, Vol 6 separation) and exports RTL DOCX with >=11 images', async () => {
    await ensureAllOfficialEncyclopediaIngested();

    const [volumes, chapters, units] = await Promise.all([
      listMasterVolumes(),
      listMasterChapters(),
      listMasterKnowledgeUnits(),
    ]);

    const vol8 = volumes.find((v) => v.id === 'vol-ref-08-hybrid-ev');
    assert.ok(vol8, 'vol-ref-08-hybrid-ev must exist');
    assert.equal(vol8.volumeNumber, 8);

    const vol8Chapters = chapters
      .filter((c) => c.volumeId === 'vol-ref-08-hybrid-ev')
      .sort((a, b) => a.orderIndex - b.orderIndex);
    assert.deepEqual(
      vol8Chapters.map((c) => c.id),
      [
        'vol-ref-08-hybrid-ev-ch-1',
        'vol-ref-08-hybrid-ev-ch-2',
        'vol-ref-08-hybrid-ev-ch-3',
        'vol-ref-08-hybrid-ev-ch-4',
        'ch-ecu14-l14',
      ],
      'Volume 8 must have exact contiguous chapters 1..5 ending with enriched Lesson 14'
    );
    assert.deepEqual(
      vol8Chapters.map((c) => c.orderIndex),
      [1, 2, 3, 4, 5],
      'Volume 8 chapter orderIndex must be contiguous 1..5'
    );

    // Ensure complete Vol 6 separation
    const vol6Chapters = chapters.filter((c) => c.volumeId === 'vol-ref-06-transmission-chassis-ev');
    assert.equal(
      vol6Chapters.some(
        (c) => c.id === 'ch-ecu14-l14' || c.id === 'vol-ref-06-transmission-chassis-ev-ch-2'
      ),
      false,
      'Volume 6 must stay completely separated from Hybrid/EV chapters'
    );

    const vol8ActiveUnits = units.filter(
      (u) => u.volumeId === 'vol-ref-08-hybrid-ev' && u.lifecycleStatus === 'active'
    );
    const totalVol8Words = vol8ActiveUnits.reduce((acc, u) => acc + countWords(u.cleanText), 0);
    assert.ok(
      totalVol8Words >= 16500,
      `Live Volume 8 total words (${totalVol8Words}) must be >= 16500`
    );

    // Verify Ch 5 (ch-ecu14-l14) keeps original Lesson 14 content verbatim + new Lead-In/Capstone
    const l14Unit = vol8ActiveUnits.find((u) => u.chapterId === 'ch-ecu14-l14');
    assert.ok(l14Unit, 'ch-ecu14-l14 unit must exist in Vol 8');
    for (const marker of [
      'vol8-ch05-bridge',
      'vol8-ch-ecu14-l14-enriched',
      'تیگو ۸ پرو e+',
      'BYD DM-i',
      'Blade LFP',
      'HD120 E-CVT',
      'چانگان UNI-K iDD',
      'KMC EJ7',
      'Aurix TC275',
      'hossein.roosta.90@gmail.com',
    ]) {
      assert.ok(l14Unit.cleanText.includes(marker), `Ch 5 (ch-ecu14-l14) missing: ${marker}`);
    }

    // Verify DOCX build & embedded media + RTL XML
    const parsedBook = buildParsedBookForEncyclopedia({
      volumes,
      chapters,
      units,
      volumeId: 'vol-ref-08-hybrid-ev',
    });
    assert.equal(parsedBook.chapters.length, 5);

    const docxBuffer = await compileEncyclopediaToDocxBuffer({
      volumes,
      chapters,
      units,
      volumeId: 'vol-ref-08-hybrid-ev',
    });
    assert.ok(docxBuffer.byteLength > 100_000, 'Vol 8 DOCX buffer must include all 11 images');

    const zip = await JSZip.loadAsync(docxBuffer);
    const docXml = await zip.file('word/document.xml')!.async('string');
    assert.ok(docXml.includes('<w:bidi/>'), 'Vol 8 DOCX must enable RTL <w:bidi/>');
    assert.ok(docXml.includes('Hossein Roosta'), 'Vol 8 DOCX must preserve author attribution');

    const mediaFiles = Object.keys(zip.files).filter(
      (name) => name.startsWith('word/media/') && !name.endsWith('/')
    );
    assert.ok(
      mediaFiles.length >= 11,
      `Vol 8 DOCX must embed >= 11 visual assets in word/media/, got ${mediaFiles.length}`
    );
  });
});
