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
  VOL7_AUTHOR_DISPLAY_NAME,
  VOL7_AUTHOR_EMAIL,
  VOL7_CH1_FIGURE_ASSETS,
  VOL7_CH1_MARKDOWN,
  VOL7_CH2_FIGURE_ASSETS,
  VOL7_CH2_MARKDOWN,
  VOL7_CH3_FIGURE_ASSETS,
  VOL7_CH3_MARKDOWN,
  VOL7_CH4_FIGURE_ASSETS,
  VOL7_CH4_MARKDOWN,
  VOL7_SUBMITTED_BY_ROLE,
} from './vol7BodyHvacSrsAdasContent.ts';

function countWords(text: string): number {
  return text
    .replace(/[#>*_`|\-[\]()]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 0).length;
}

describe('Volume 7 (BCM/LIN/PEPS, HVAC + HV Bridge, SRS + Pyrofuse, ADAS) Comprehensive Verification', () => {
  beforeEach(() => {
    setForceInMemoryMasterEncyclopedia(true);
    clearInMemoryMasterEncyclopediaStore();
    resetCollaborationStoreForTests();
    resetStarterRichIngestorCacheForTests();
  });

  after(() => {
    setForceInMemoryMasterEncyclopedia(false);
  });

  it('meets mandatory expansion word-count targets (>=3,500 per chapter and >=15,000 combined)', () => {
    const counts = [
      countWords(VOL7_CH1_MARKDOWN),
      countWords(VOL7_CH2_MARKDOWN),
      countWords(VOL7_CH3_MARKDOWN),
      countWords(VOL7_CH4_MARKDOWN),
    ];
    const total = counts.reduce((a, b) => a + b, 0);
    for (let i = 0; i < counts.length; i++) {
      assert.ok(
        counts[i] >= 3500,
        `Volume 7 Chapter ${i + 1} word count (${counts[i]}) must be >= 3500`
      );
    }
    assert.ok(total >= 15000, `Volume 7 combined word count (${total}) must be >= 15000`);
  });

  it('preserves 100% of original Volume 7 scientific anchors and zero-loss terms', () => {
    const ch1Required = [
      'BSI',
      'BCM',
      'FN',
      'BSM',
      'CCN',
      'RN',
      'ICN',
      '< 25 to 40 mA',
      '19.2 kbps',
      '1 kΩ',
      '30 kΩ',
      'Recessive',
      'Dominant',
      '125 kHz',
      '433',
      'PEPS',
      'Parasitic',
    ];
    for (const token of ch1Required) {
      assert.ok(VOL7_CH1_MARKDOWN.includes(token), `Ch1 missing zero-loss anchor: ${token}`);
    }

    const ch2Required = [
      'R134a',
      'R1234yf',
      'PAG',
      'POE',
      'TXV',
      '0.5 V',
      '4.5 V',
      'WOT Cutoff',
      '112°C',
      '115°C',
      'Heat Pump',
      'P0AA6',
      'A2L',
    ];
    for (const token of ch2Required) {
      assert.ok(VOL7_CH2_MARKDOWN.includes(token), `Ch2 missing zero-loss/bridge anchor: ${token}`);
    }

    const ch3Required = [
      'MEMS',
      'Squib',
      '1.8 Ω',
      '2.5 Ω',
      '3.2 Ω',
      '2.2 Ω',
      'Clock Spring',
      'Shorting Bar',
      'OCS',
      '95080',
      'XC2336',
      'MAC7242',
      'SPC560P',
      'RH850',
      'H8SX',
      'Pyrofuse',
      'Crash Signal',
    ];
    for (const token of ch3Required) {
      assert.ok(VOL7_CH3_MARKDOWN.includes(token), `Ch3 missing zero-loss/bridge anchor: ${token}`);
    }

    const ch4Required = [
      'SAE',
      '77 GHz',
      '24 GHz',
      'FMCW',
      '200 متر',
      'MPC',
      '1.75 m',
      'Thrust Line',
      'Corner Reflector',
      '60 to 90 km/h',
      'ESP',
      'EPS',
      'SAS',
      'LiDAR',
    ];
    for (const token of ch4Required) {
      assert.ok(VOL7_CH4_MARKDOWN.includes(token), `Ch4 missing zero-loss/bridge anchor: ${token}`);
    }
  });

  it('enforces mandatory Life-Safety & Legal Compliance boxes in HVAC (Ch2) and SRS Airbag (Ch3)', () => {
    // Ch2 HVAC safety mandates
    assert.ok(VOL7_CH2_MARKDOWN.includes('سوختگی انجمادی'), 'Ch2 must warn of frostbite');
    assert.ok(VOL7_CH2_MARKDOWN.includes('فسژن') && VOL7_CH2_MARKDOWN.includes('A2L'), 'Ch2 must warn of phosgene/no-venting and R1234yf A2L flammability');

    // Ch3 SRS 4 red-line rules
    assert.ok(VOL7_CH3_MARKDOWN.includes('۱۰ تا ۱۵ دقیقه'), 'Ch3 must mandate 10-15 min capacitor discharge wait');
    assert.ok(VOL7_CH3_MARKDOWN.includes('ممنوعیت مطلق اهم‌گیری'), 'Ch3 must strictly prohibit multimeter on Squib');
    assert.ok(VOL7_CH3_MARKDOWN.includes('رو به بالا'), 'Ch3 must mandate storing removed airbag face-up');
    assert.ok(VOL7_CH3_MARKDOWN.includes('2 تا 2.2 Ω'), 'Ch3 must specify 2 to 2.2 ohm simulator resistor on harness');
    assert.ok(
      VOL7_CH3_MARKDOWN.includes('جرم فنی') && VOL7_CH3_MARKDOWN.includes('پس از تعویض کامل تمام قطعات منفجرشده'),
      'Ch3 must explicitly state legal prohibition against permanent resistor bypassing'
    );
  });

  it('verifies all 11 visual assets exist on disk and are linked both inline and in figureAssets metadata', () => {
    const pairs = [
      { md: VOL7_CH1_MARKDOWN, figs: VOL7_CH1_FIGURE_ASSETS },
      { md: VOL7_CH2_MARKDOWN, figs: VOL7_CH2_FIGURE_ASSETS },
      { md: VOL7_CH3_MARKDOWN, figs: VOL7_CH3_FIGURE_ASSETS },
      { md: VOL7_CH4_MARKDOWN, figs: VOL7_CH4_FIGURE_ASSETS },
    ];
    const allFigs = pairs.flatMap((p) => p.figs);
    assert.equal(allFigs.length, 11, 'Expected 1 preserved + 10 new visual assets (11 total)');

    for (const { md, figs } of pairs) {
      for (const fig of figs) {
        const diskPath = path.resolve(process.cwd(), 'public', fig.src.replace(/^\//, ''));
        assert.equal(fs.existsSync(diskPath), true, `Missing image file on disk: ${diskPath}`);
        const stat = fs.statSync(diskPath);
        assert.ok(stat.size > 10_000, `Image file unexpectedly small: ${diskPath} (${stat.size} bytes)`);
        assert.ok(md.includes(fig.src), `Figure ${fig.src} must be embedded inline in markdown`);
        assert.ok(fig.connectionFa.length > 20, `Figure ${fig.id} missing connectionFa`);
        assert.ok(fig.inspectionGuideFa.length > 20, `Figure ${fig.id} missing inspectionGuideFa`);
      }
    }
  });

  it('ingests cleanly, upgrades stale pre-existing Volume 7 units, and records Hossein Roosta attribution', async () => {
    await ensureStarterReferenceVolumes();

    // Seed a legacy pre-expansion unit-starter-v7-ch1-01 to verify sync upgrade path
    await createMasterKnowledgeUnit({
      id: 'unit-starter-v7-ch1-01',
      volumeId: 'vol-ref-07-body-hvac-adas',
      chapterId: 'vol-ref-07-body-hvac-adas-ch-1',
      blockType: 'paragraph',
      ingestBatchId: 'legacy-test-seed',
      sourceUploadHash: 'legacy-hash',
      normalizedHash: 'legacy-hash',
      distinctSourceHashesJson: ['legacy-hash'],
      domainTag: 'body_hvac',
      canonicalEntityId: 'BODY:BCM_BSI_FN_LIN_NETWORK',
      cleanText: 'محتوای قدیمی کوتاه پیش از بسط جامع',
      wordCount: 7,
      verificationStatus: 'verified',
      lifecycleStatus: 'active',
      technicalMetadataJson: {},
    });

    await ensureStarterRichContentIngested();

    const [allChapters, allUnits] = await Promise.all([
      listMasterChapters(),
      listMasterKnowledgeUnits(),
    ]);
    const chapters = allChapters.filter((c) => c.volumeId === 'vol-ref-07-body-hvac-adas');
    const units = allUnits.filter((u) => u.volumeId === 'vol-ref-07-body-hvac-adas');

    assert.equal(chapters.length, 4);
    assert.equal(units.length, 4);

    for (const u of units) {
      const meta = (u.technicalMetadataJson || {}) as Record<string, unknown>;
      assert.equal(meta.contributorEmail, VOL7_AUTHOR_EMAIL);
      assert.equal(VOL7_AUTHOR_EMAIL, STARTER_OWNER_EMAIL);
      assert.equal(meta.contributorDisplayName, VOL7_AUTHOR_DISPLAY_NAME);
      assert.equal(VOL7_AUTHOR_DISPLAY_NAME, STARTER_OWNER_DISPLAY_NAME);
      assert.equal(meta.submittedByRole, VOL7_SUBMITTED_BY_ROLE);
      assert.ok(u.wordCount >= 3500, `Ingested unit ${u.id} wordCount (${u.wordCount}) must be >= 3500`);
      const figs = (meta.figureAssets as Array<unknown>) || [];
      assert.ok(figs.length >= 2, `Ingested unit ${u.id} must have >= 2 figureAssets`);
    }

    // Re-run must keep Volume 7 100% idempotent (still 4 chapters and 4 units with unchanged wordCount)
    const prevWordCounts = units.map((u) => ({ id: u.id, wordCount: u.wordCount }));
    resetStarterRichIngestorCacheForTests();
    await ensureStarterRichContentIngested();
    const afterVol7Units = (await listMasterKnowledgeUnits()).filter(
      (u) => u.volumeId === 'vol-ref-07-body-hvac-adas'
    );
    assert.equal(afterVol7Units.length, 4);
    assert.deepEqual(
      afterVol7Units.map((u) => ({ id: u.id, wordCount: u.wordCount })),
      prevWordCounts
    );
  });

  it('passes full pedagogical block structure, inspection guides, and compiles Volume 7 .docx with all 11 raster images', async () => {
    await ensureStarterReferenceVolumes();
    await ensureStarterRichContentIngested();

    const [volumes, chapters, units] = await Promise.all([
      listMasterVolumes(),
      listMasterChapters(),
      listMasterKnowledgeUnits(),
    ]);

    const parsed = buildParsedBookForEncyclopedia({
      volumes,
      chapters,
      units,
      volumeId: 'vol-ref-07-body-hvac-adas',
    });

    assert.equal(parsed.chapters.length, 4);
    for (const ch of parsed.chapters) {
      assert.ok(ch.sections.length >= 4, `${ch.id} should have >=4 sections`);
      const allBlocks = [...ch.introBlocks, ...ch.sections.flatMap((s) => s.blocks)];
      assert.ok(allBlocks.some((b) => b.type === 'table'), `${ch.id} missing table`);
      assert.ok(allBlocks.some((b) => b.type === 'image'), `${ch.id} missing embedded image`);
      assert.ok(
        allBlocks.some((b) => b.type === 'callout' && (b.variant === 'qa' || /پرسش و پاسخ/.test(b.title))),
        `${ch.id} missing Q&A callout`
      );
      assert.ok(
        allBlocks.some((b) => b.type === 'callout' && (b.variant === 'project' || /جمع‌بندی/.test(b.title))),
        `${ch.id} missing summary callout`
      );
    }

    const docxBytes = await compileEncyclopediaToDocxBuffer({
      volumes,
      chapters,
      units,
      volumeId: 'vol-ref-07-body-hvac-adas',
    });
    assert.ok(docxBytes.byteLength > 50_000, 'Volume 7 .docx buffer too small');
    const zip = await JSZip.loadAsync(docxBytes);
    const docXml = await zip.file('word/document.xml')?.async('string');
    assert.ok(docXml && docXml.includes('<w:bidi/>'), 'Volume 7 .docx missing RTL <w:bidi/>');
    const mediaFiles = Object.keys(zip.files).filter((f) => f.startsWith('word/media/'));
    assert.ok(
      mediaFiles.length >= 11,
      `Expected >= 11 embedded images in Volume 7 .docx word/media/, got ${mediaFiles.length}`
    );
  });
});
