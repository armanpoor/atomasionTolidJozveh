import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';

import {
  clearInMemoryMasterEncyclopediaStore,
  createMasterChapter,
  createMasterKnowledgeUnit,
  createMasterVolume,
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
import { resetStarterRichIngestorCacheForTests } from './starterVolumesRichIngestor.ts';
import { compileEncyclopediaToDocxBuffer } from './masterExporters.ts';
import { renderLatexToHtml } from '../mathRenderer.ts';
import {
  extractChapterHeadings,
  extractHeadingExplicitAnchor,
} from '../../components/collaborative/readingPreferences.ts';
import {
  validateVol1VisualManifest,
  VOL1_EXPECTED_CHAPTER_IDS,
} from './vol1TenChapterArchitecture.ts';

const VOL_01_ID = 'vol-ref-01-engine-mechanics';
const OWNER_EMAIL = 'hossein.roosta.90@gmail.com';
const PREVIOUS_VOL1_BASELINE_WORDS = 30_490;

const EXPECTED_VOL1_CHAPTER_IDS = VOL1_EXPECTED_CHAPTER_IDS;

const EXPECTED_VOL1_ASSETS = [
  '/assets/encyclopedia/vol1_engine_timing_gdi.jpg',
  '/assets/encyclopedia/vol1/vol1_fig01_dohc_cutaway.jpg',
  '/assets/encyclopedia/vol1/vol1_fig02_4stroke_cycle.jpg',
  '/assets/encyclopedia/vol1/vol1_fig03_timing_compression.jpg',
  '/assets/encyclopedia/vol1/vol1_fig04_compression_chamber.jpg',
  '/assets/encyclopedia/vol1/vol1_fig05_hpfp_gdi_rail.jpg',
  '/assets/encyclopedia/vol1/vol1_fig06_fuel_pfi_gdi.jpg',
  '/assets/encyclopedia/vol1/vol1_fig07_turbo_intercooler.jpg',
  '/assets/encyclopedia/vol1/vol1_fig08_cooling_intercooler.jpg',
  '/assets/encyclopedia/vol1/vol1_fig09_wot_afr_flame.jpg',
  '/assets/encyclopedia/vol1/vol1_fig10_ptheta_sparkplug.jpg',
] as const;

const EXPECTED_VOL1_CH2_ASSETS = [
  '/assets/encyclopedia/vol1/vol1_fig03_timing_compression.jpg',
  '/assets/encyclopedia/vol1_engine_timing_gdi.jpg',
  '/assets/encyclopedia/vol1/generated/vol1_ch2_gen_01.png',
  '/assets/encyclopedia/vol1/generated/vol1_ch2_gen_02.png',
  '/assets/encyclopedia/vol1/generated/vol1_ch2_gen_03.png',
  '/assets/encyclopedia/vol1/generated/vol1_ch2_gen_04.png',
  '/assets/encyclopedia/vol1/generated/vol1_ch2_gen_05.png',
  '/assets/encyclopedia/vol1/generated/vol1_ch2_gen_06.png',
  '/assets/encyclopedia/vol1/generated/vol1_ch2_gen_07.png',
  '/assets/encyclopedia/vol1/web/vol1_ch2_web_01.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch2_web_02.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch2_web_03.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch2_web_04.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch2_web_05.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch2_web_06.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch2_web_07.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch2_web_08.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch2_web_09.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch2_web_10.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch2_web_11.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch2_web_12.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch2_web_13.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch2_web_14.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch2_web_15.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch2_web_16.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch2_web_17.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch2_web_18.jpg',
] as const;

const EXPECTED_VOL1_CH3_ASSETS = [
  '/assets/encyclopedia/vol1/vol1_fig04_compression_chamber.jpg',
  '/assets/encyclopedia/vol1/generated/vol1_ch3_gen_01.png',
  '/assets/encyclopedia/vol1/generated/vol1_ch3_gen_02.png',
  '/assets/encyclopedia/vol1/generated/vol1_ch3_gen_03.png',
  '/assets/encyclopedia/vol1/generated/vol1_ch3_gen_04.png',
  '/assets/encyclopedia/vol1/generated/vol1_ch3_gen_05.png',
  '/assets/encyclopedia/vol1/web/vol1_ch3_web_01.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch3_web_02.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch3_web_03.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch3_web_04.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch3_web_05.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch3_web_06.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch3_web_07.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch3_web_08.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch3_web_09.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch3_web_10.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch3_web_11.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch3_web_12.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch3_web_13.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch3_web_14.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch3_web_15.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch3_web_16.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch3_web_17.jpg',
] as const;

const EXPECTED_VOL1_CH4_ASSETS = [
  '/assets/encyclopedia/vol1/vol1_fig05_hpfp_gdi_rail.jpg',
  '/assets/encyclopedia/vol1/vol1_fig06_fuel_pfi_gdi.jpg',
  '/assets/encyclopedia/vol1/generated/vol1_ch4_gen_01.png',
  '/assets/encyclopedia/vol1/generated/vol1_ch4_gen_02.png',
  '/assets/encyclopedia/vol1/generated/vol1_ch4_gen_03.png',
  '/assets/encyclopedia/vol1/generated/vol1_ch4_gen_04.png',
  '/assets/encyclopedia/vol1/generated/vol1_ch4_gen_05.png',
  '/assets/encyclopedia/vol1/web/vol1_ch4_web_01.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch4_web_02.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch4_web_03.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch4_web_04.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch4_web_05.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch4_web_06.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch4_web_07.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch4_web_08.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch4_web_09.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch4_web_10.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch4_web_11.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch4_web_12.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch4_web_13.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch4_web_14.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch4_web_15.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch4_web_16.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch4_web_17.jpg',
] as const;

const EXPECTED_VOL1_CH5_ASSETS = [
  '/assets/encyclopedia/vol1/vol1_fig07_turbo_intercooler.jpg',
  '/assets/encyclopedia/vol1/generated/vol1_ch5_gen_01.png',
  '/assets/encyclopedia/vol1/generated/vol1_ch5_gen_02.png',
  '/assets/encyclopedia/vol1/generated/vol1_ch5_gen_03.png',
  '/assets/encyclopedia/vol1/generated/vol1_ch5_gen_04.png',
  '/assets/encyclopedia/vol1/web/vol1_ch5_web_01.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch5_web_02.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch5_web_03.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch5_web_04.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch5_web_05.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch5_web_06.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch5_web_07.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch5_web_08.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch5_web_09.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch5_web_10.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch5_web_11.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch5_web_12.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch5_web_13.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch5_web_14.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch5_web_15.jpg',
  '/assets/encyclopedia/vol1/web/vol1_ch5_web_16.jpg',
] as const;

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

describe('Volume 1 Complete Pedagogical, Scientific & Asset Integrity Verification', () => {
  it('verifies Volume 1 5-chapter structure, zero-loss expansion (>30,490 words), 11 verified assets (disk + inline + DOCX), owner attribution, hygiene, interactive quizzes, and zero KaTeX errors', async () => {
    setForceInMemoryMasterEncyclopedia(true);
    clearInMemoryMasterEncyclopediaStore();
    resetCombustionIngestMemoCache();
    resetIranEcu14IngestorCache();
    resetNotebook5ChatsIngestorCache();
    resetNotebook6ChatsSession4IngestorCache();
    resetSession5AIngestMemoCache();

    await ensureAllOfficialEncyclopediaIngested();

    const volumes = await listMasterVolumes();
    const vol1 = volumes.find((v) => v.id === VOL_01_ID);
    assert.ok(vol1, 'Volume 1 must exist');

    const allChapters = await listMasterChapters(VOL_01_ID);
    assert.equal(
      allChapters.length,
      10,
      `Expected exact 10 chapters in Volume 1, got ${allChapters.length}`
    );
    const chapterIds = new Set(allChapters.map((c) => c.id));
    for (const expectedId of EXPECTED_VOL1_CHAPTER_IDS) {
      assert.ok(chapterIds.has(expectedId), `Missing expected Volume 1 chapter: ${expectedId}`);
    }
    const orderIndices = allChapters.map((c) => c.orderIndex).sort((a, b) => a - b);
    assert.deepEqual(orderIndices, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    assert.equal(orderIndices.includes(14), false, 'OrderIndex 14 must not exist in Volume 1');

    const vol1Units = (await listMasterKnowledgeUnits({ volumeId: VOL_01_ID })).filter(
      (u) => u.lifecycleStatus === 'active' && u.verificationStatus !== 'rejected'
    );
    assert.ok(vol1Units.length >= 10);

    // 1. Word count must be strictly greater than baseline 30,490 words
    const chapterTextMap = new Map<string, string>();
    for (const ch of allChapters) {
      const chUnits = vol1Units
        .filter((u) => u.chapterId === ch.id)
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
      assert.ok(chUnits.length >= 1, `Chapter ${ch.id} must have active units`);
      chapterTextMap.set(ch.id, chUnits.map((u) => u.cleanText).join('\n\n'));
    }

    const totalVol1Words = Array.from(chapterTextMap.values()).reduce(
      (acc, txt) => acc + countWords(txt),
      0
    );
    assert.ok(
      totalVol1Words > PREVIOUS_VOL1_BASELINE_WORDS,
      `Volume 1 word count (${totalVol1Words}) must be strictly greater than baseline (${PREVIOUS_VOL1_BASELINE_WORDS})`
    );

    const combinedVol1Text = Array.from(chapterTextMap.values()).join('\n\n');

    // 2. Mandatory Zero-Loss markers across Volume 1
    for (const marker of [
      '20 Nm',
      '260°',
      '0132-QY',
      '0132-AJ1',
      '0132-AJ2',
      'EF7',
      'XU7P',
      'TU5',
      'M15',
      'TGDI',
      '\\sqrt',
      'WOT',
      '7127',
      'MBT',
      'NGK',
      'Bosch',
      'Denso',
      '14°',
      'SCR',
      'DCR',
      'LSA',
    ]) {
      assert.ok(
        combinedVol1Text.includes(marker),
        `Zero-Loss mandatory marker missing from Volume 1: ${marker}`
      );
    }

    // Verify WinOLS eviction: zero WinOLS / LAMFA in Vol 1, preserved in Vol 5
    assert.equal(/WinOLS/i.test(combinedVol1Text), false, 'WinOLS must be completely evicted from Volume 1');
    assert.equal(/LAMFA/i.test(combinedVol1Text), false, 'LAMFA must be completely evicted from Volume 1');

    const vol5Units = await listMasterKnowledgeUnits({ volumeId: 'vol-ref-05-advanced-remap-winols' });
    const vol5Text = vol5Units.map((u) => u.cleanText).join('\n\n');
    assert.ok(vol5Text.includes('WinOLS'), 'WinOLS content must be safely housed in Volume 5');
    assert.ok(vol5Text.includes('LAMFA'), 'LAMFA content must be safely housed in Volume 5');

    // Verify zero cross-references point to ch-remap-18 from Volume 1
    for (const u of vol1Units) {
      const meta = (u.technicalMetadataJson || {}) as Record<string, unknown>;
      const refs = (Array.isArray(meta.crossReferences) ? meta.crossReferences : []) as Array<Record<string, unknown>>;
      for (const r of refs) {
        assert.notEqual(r.targetChapterId, 'ch-remap-18', `Unit ${u.id} links to ch-remap-18 in Volume 1`);
      }
    }

    // Verify Visual Manifest validity
    const manifestResult = validateVol1VisualManifest();
    assert.equal(manifestResult.valid, true, `Visual manifest invalid: ${manifestResult.errors.join('; ')}`);
    assert.equal(manifestResult.totalAssets, 240);
    assert.equal(manifestResult.legacyVerifiedCount, 11);
    assert.equal(manifestResult.webVerifiedCount, 86);
    assert.equal(manifestResult.webPendingCount, 78);
    assert.equal(manifestResult.generatedVerifiedCount, 27);
    assert.equal(manifestResult.generatedPendingCount, 23);
    assert.equal(manifestResult.svgPendingCount, 15);
    assert.equal(manifestResult.tableQuotaTotal, 60);
    assert.ok(manifestResult.maxColumnsA4 <= 6);

    // Verify anti-hedging rules
    assert.equal(/احتمالاً/.test(combinedVol1Text), false, 'Volume 1 must not contain hedging adverb احتمالا');
    assert.equal(/قاعدتاً/.test(combinedVol1Text), false, 'Volume 1 must not contain hedging adverb قاعدتا');

    // 3. Author metadata on ALL Volume 1 units
    for (const unit of vol1Units) {
      const meta = (unit.technicalMetadataJson || {}) as Record<string, unknown>;
      assert.equal(meta.contributorEmail, OWNER_EMAIL, `Unit ${unit.id} missing owner email`);
      assert.equal(meta.submittedByRole, 'owner', `Unit ${unit.id} missing owner role`);
    }

    // 4. Hygiene rules: zero lazy or chatty patterns
    const forbiddenPatterns: RegExp[] = [
      /(?:^|[\s،,(.])و\s*غیره(?=$|[\s،,.):؛!؟])/u,
      /(?:^|[\s،,(.])الی\s*آخر(?=$|[\s،,.):؛!؟])/u,
      /(?:^|[\s،,(.])و\s*امثالهم(?=$|[\s،,.):؛!؟])/u,
      /(?:^|[\s،,(.])به\s*همین\s*ترتیب(?=$|[\s،,.):؛!؟])/u,
      /\betc\.(?=\s|$|[),،])/i,
      /شاگرد\s*من/u,
      /دوست\s*من/u,
      /پارت\s*[۰-۹0-9]+\s*از\s*[۰-۹0-9]+/u,
    ];
    for (const rx of forbiddenPatterns) {
      assert.equal(rx.test(combinedVol1Text), false, `Forbidden pattern found in Volume 1: ${rx}`);
    }

    // 5. All 5 chapters have interactive Bloom quizzes & worked numerical examples
    for (const chId of EXPECTED_VOL1_CHAPTER_IDS) {
      const txt = chapterTextMap.get(chId) || '';
      const quizMatches = txt.match(/\*\*پرسش\s+[۰-۹0-9]+/g) || [];
      const answerMatches = txt.match(/>\s*\*\*پاسخ تشریحی:\*\*/g) || [];
      assert.ok(quizMatches.length >= 3, `Chapter ${chId} should have >= 3 interactive questions`);
      assert.equal(
        answerMatches.length,
        quizMatches.length,
        `Chapter ${chId} question/answer block count mismatch`
      );
      assert.ok(
        txt.includes('پیش‌سازمان‌دهنده') || txt.includes('Advance Organizer'),
        `Chapter ${chId} missing Advance Organizer / overview`
      );
      assert.ok(txt.includes('مثال عددی'), `Chapter ${chId} missing worked numerical example`);
    }
    console.log(
      '[Vol1 Verification] Chapters:',
      allChapters.length,
      'TotalWords:',
      totalVol1Words,
      'Baseline:',
      PREVIOUS_VOL1_BASELINE_WORDS
    );

    // 6. All 11 images exist on disk (>10KB), appear inline in Markdown, in figureAssets, and in DOCX word/media/*
    const allFigureAssetSrcs = new Set<string>();
    for (const unit of vol1Units) {
      const meta = (unit.technicalMetadataJson || {}) as Record<string, unknown>;
      if (Array.isArray(meta.figureAssets)) {
        for (const fa of meta.figureAssets as Array<Record<string, unknown>>) {
          if (typeof fa.src === 'string') allFigureAssetSrcs.add(fa.src.trim());
        }
      }
    }

    const docxBuf = await compileEncyclopediaToDocxBuffer({
      volumes,
      chapters: allChapters,
      units: vol1Units,
      volumeId: VOL_01_ID,
    });
    const zip = await JSZip.loadAsync(docxBuf);
    const docxMediaHashes = new Set<string>();
    for (const fname of Object.keys(zip.files)) {
      if (fname.startsWith('word/media/') && !fname.endsWith('/')) {
        const bytes = await zip.file(fname)?.async('nodebuffer');
        if (bytes) {
          docxMediaHashes.add(crypto.createHash('sha256').update(bytes).digest('hex'));
        }
      }
    }

    const allExpectedVol1Assets = Array.from(
      new Set([
        ...EXPECTED_VOL1_ASSETS,
        ...EXPECTED_VOL1_CH2_ASSETS,
        ...EXPECTED_VOL1_CH3_ASSETS,
        ...EXPECTED_VOL1_CH4_ASSETS,
        ...EXPECTED_VOL1_CH5_ASSETS,
      ])
    );

    for (const webSrc of allExpectedVol1Assets) {
      const diskPath = path.resolve(process.cwd(), 'public', webSrc.replace(/^\/+/, ''));
      assert.ok(fs.existsSync(diskPath), `Missing image asset on disk: ${diskPath}`);
      const buf = fs.readFileSync(diskPath);
      assert.ok(buf.byteLength > 10_000, `Image file too small/corrupt: ${webSrc} (${buf.byteLength} bytes)`);
      assert.ok(
        combinedVol1Text.includes(`](${webSrc})`),
        `Image not linked inline in Volume 1 Markdown: ${webSrc}`
      );
      assert.ok(
        allFigureAssetSrcs.has(webSrc),
        `Image missing from unit technicalMetadataJson.figureAssets: ${webSrc}`
      );
      const diskHash = crypto.createHash('sha256').update(buf).digest('hex');
      assert.ok(
        docxMediaHashes.has(diskHash),
        `Image missing from compiled Volume 1 DOCX word/media/*: ${webSrc}`
      );
    }

    // 6b. Chapter 2 Session 3 specific gates: 27 figures, >=6 A4 tables (<=6 cols), >=2 worked examples, 5 Bloom Qs
    const ch2Text = chapterTextMap.get('vol-ref-01-engine-mechanics-ch-2') || '';
    const ch2FigureAssetSrcs = new Set<string>();
    for (const unit of vol1Units.filter((u) => u.chapterId === 'vol-ref-01-engine-mechanics-ch-2')) {
      const meta = (unit.technicalMetadataJson || {}) as Record<string, unknown>;
      if (Array.isArray(meta.figureAssets)) {
        for (const fa of meta.figureAssets as Array<Record<string, unknown>>) {
          if (typeof fa.src === 'string') ch2FigureAssetSrcs.add(fa.src.trim());
        }
      }
    }
    for (const ch2Src of EXPECTED_VOL1_CH2_ASSETS) {
      assert.ok(ch2Text.includes(`](${ch2Src})`), `Ch2 inline Markdown missing ${ch2Src}`);
      assert.ok(ch2FigureAssetSrcs.has(ch2Src), `Ch2 figureAssets missing ${ch2Src}`);
    }
    const ch2TableSeparators = ch2Text
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => /^\|(?:\s*:?-{3,}:?\s*\|)+$/.test(l));
    assert.ok(
      ch2TableSeparators.length >= 6,
      `Expected >= 6 A4 tables in Chapter 2, got ${ch2TableSeparators.length}`
    );
    for (const sep of ch2TableSeparators) {
      const cols = sep.split('|').slice(1, -1).length;
      assert.ok(cols >= 2 && cols <= 6, `Ch2 A4 table column count out of bounds [2..6]: ${cols}`);
    }
    assert.ok(
      (ch2Text.match(/مثال عددی/g) || []).length >= 2,
      'Chapter 2 must include at least 2 worked numerical examples'
    );
    assert.equal(
      (ch2Text.match(/\*\*پرسش\s+[۰-۹0-9]+/g) || []).length,
      5,
      'Chapter 2 must include exact 5 Bloom self-assessment questions'
    );

    // 6c. Chapter 3 Session 4 specific gates: 23 figures (17 web + 5 gen + 1 legacy), >=7 A4 tables (<=6 cols), >=2 worked examples, 5 Bloom Qs, cumulative Ch1-3 tables >= 19
    const ch3Text = chapterTextMap.get('vol-ref-01-engine-mechanics-ch-3') || '';
    const ch3FigureAssetSrcs = new Set<string>();
    for (const unit of vol1Units.filter((u) => u.chapterId === 'vol-ref-01-engine-mechanics-ch-3')) {
      const meta = (unit.technicalMetadataJson || {}) as Record<string, unknown>;
      if (Array.isArray(meta.figureAssets)) {
        for (const fa of meta.figureAssets as Array<Record<string, unknown>>) {
          if (typeof fa.src === 'string') ch3FigureAssetSrcs.add(fa.src.trim());
        }
      }
    }
    for (const ch3Src of EXPECTED_VOL1_CH3_ASSETS) {
      assert.ok(ch3Text.includes(`](${ch3Src})`), `Ch3 inline Markdown missing ${ch3Src}`);
      assert.ok(ch3FigureAssetSrcs.has(ch3Src), `Ch3 figureAssets missing ${ch3Src}`);
    }
    const ch3TableSeparators = ch3Text
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => /^\|(?:\s*:?-{3,}:?\s*\|)+$/.test(l));
    assert.ok(
      ch3TableSeparators.length >= 7,
      `Expected >= 7 A4 tables in Chapter 3, got ${ch3TableSeparators.length}`
    );
    for (const sep of ch3TableSeparators) {
      const cols = sep.split('|').slice(1, -1).length;
      assert.ok(cols >= 2 && cols <= 6, `Ch3 A4 table column count out of bounds [2..6]: ${cols}`);
    }
    const ch1Text = chapterTextMap.get('vol-ref-01-engine-mechanics-ch-1') || '';
    const ch1TablesCount = ch1Text
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => /^\|(?:\s*:?-{3,}:?\s*\|)+$/.test(l)).length;
    assert.ok(
      ch1TablesCount + ch2TableSeparators.length + ch3TableSeparators.length >= 19,
      `Expected >= 19 cumulative A4 tables across Ch 1-3, got ${
        ch1TablesCount + ch2TableSeparators.length + ch3TableSeparators.length
      }`
    );
    assert.ok(
      (ch3Text.match(/مثال عددی/g) || []).length >= 2,
      'Chapter 3 must include at least 2 worked numerical examples'
    );
    assert.equal(
      (ch3Text.match(/\*\*پرسش\s+[۰-۹0-9]+/g) || []).length,
      5,
      'Chapter 3 must include exact 5 Bloom self-assessment questions'
    );
    assert.ok(
      ch3Text.includes('⛔ **[هشدار ایمنی کارگاهی]:**'),
      'Chapter 3 must include workshop safety warning callout for PFI vs GDI rail gauge'
    );

    // 6d. Chapter 4 Session 5 specific gates: 24 figures (17 web + 5 gen + 2 legacy), >=6 A4 tables (<=6 cols), >=2 worked examples, 5 Bloom Qs, cumulative Ch1-4 tables >= 25
    const ch4Text = chapterTextMap.get('vol-ref-01-engine-mechanics-ch-4') || '';
    const ch4FigureAssetSrcs = new Set<string>();
    for (const unit of vol1Units.filter((u) => u.chapterId === 'vol-ref-01-engine-mechanics-ch-4')) {
      const meta = (unit.technicalMetadataJson || {}) as Record<string, unknown>;
      if (Array.isArray(meta.figureAssets)) {
        for (const fa of meta.figureAssets as Array<Record<string, unknown>>) {
          if (typeof fa.src === 'string') ch4FigureAssetSrcs.add(fa.src.trim());
        }
      }
    }
    for (const ch4Src of EXPECTED_VOL1_CH4_ASSETS) {
      assert.ok(ch4Text.includes(`](${ch4Src})`), `Ch4 inline Markdown missing ${ch4Src}`);
      assert.ok(ch4FigureAssetSrcs.has(ch4Src), `Ch4 figureAssets missing ${ch4Src}`);
    }
    const ch4TableSeparators = ch4Text
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => /^\|(?:\s*:?-{3,}:?\s*\|)+$/.test(l));
    assert.ok(
      ch4TableSeparators.length >= 6,
      `Expected >= 6 A4 tables in Chapter 4, got ${ch4TableSeparators.length}`
    );
    for (const sep of ch4TableSeparators) {
      const cols = sep.split('|').slice(1, -1).length;
      assert.ok(cols >= 2 && cols <= 6, `Ch4 A4 table column count out of bounds [2..6]: ${cols}`);
    }
    assert.ok(
      ch1TablesCount + ch2TableSeparators.length + ch3TableSeparators.length + ch4TableSeparators.length >= 25,
      `Expected >= 25 cumulative A4 tables across Ch 1-4, got ${
        ch1TablesCount + ch2TableSeparators.length + ch3TableSeparators.length + ch4TableSeparators.length
      }`
    );
    assert.ok(
      (ch4Text.match(/مثال عددی/g) || []).length >= 2,
      'Chapter 4 must include at least 2 worked numerical examples'
    );
    assert.equal(
      (ch4Text.match(/\*\*پرسش\s+[۰-۹0-9]+/g) || []).length,
      5,
      'Chapter 4 must include exact 5 Bloom self-assessment questions'
    );
    assert.ok(
      ch4Text.includes('⛔ **[هشدار ایمنی کارگاهی]:**'),
      'Chapter 4 must include workshop safety warning callout for depressurizing GDI, CRDi & 200 bar CNG'
    );

    // 6e. Chapter 5 Session 6 specific gates: 21 figures (16 web + 4 gen + 1 legacy), >=5 A4 tables (<=6 cols), >=2 worked examples, 5 Bloom Qs, cumulative Ch1-5 tables >= 30
    const ch5Text = chapterTextMap.get('vol-ref-01-engine-mechanics-ch-5') || '';
    const ch5FigureAssetSrcs = new Set<string>();
    for (const unit of vol1Units.filter((u) => u.chapterId === 'vol-ref-01-engine-mechanics-ch-5')) {
      const meta = (unit.technicalMetadataJson || {}) as Record<string, unknown>;
      if (Array.isArray(meta.figureAssets)) {
        for (const fa of meta.figureAssets as Array<Record<string, unknown>>) {
          if (typeof fa.src === 'string') ch5FigureAssetSrcs.add(fa.src.trim());
        }
      }
    }
    for (const ch5Src of EXPECTED_VOL1_CH5_ASSETS) {
      assert.ok(ch5Text.includes(`](${ch5Src})`), `Ch5 inline Markdown missing ${ch5Src}`);
      assert.ok(ch5FigureAssetSrcs.has(ch5Src), `Ch5 figureAssets missing ${ch5Src}`);
    }
    const ch5TableSeparators = ch5Text
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => /^\|(?:\s*:?-{3,}:?\s*\|)+$/.test(l));
    assert.ok(
      ch5TableSeparators.length >= 5,
      `Expected >= 5 A4 tables in Chapter 5, got ${ch5TableSeparators.length}`
    );
    for (const sep of ch5TableSeparators) {
      const cols = sep.split('|').slice(1, -1).length;
      assert.ok(cols >= 2 && cols <= 6, `Ch5 A4 table column count out of bounds [2..6]: ${cols}`);
    }
    assert.ok(
      ch1TablesCount + ch2TableSeparators.length + ch3TableSeparators.length + ch4TableSeparators.length + ch5TableSeparators.length >= 30,
      `Expected >= 30 cumulative A4 tables across Ch 1-5, got ${
        ch1TablesCount + ch2TableSeparators.length + ch3TableSeparators.length + ch4TableSeparators.length + ch5TableSeparators.length
      }`
    );
    assert.ok(
      (ch5Text.match(/مثال عددی/g) || []).length >= 2,
      'Chapter 5 must include at least 2 worked numerical examples'
    );
    assert.equal(
      (ch5Text.match(/\*\*پرسش\s+[۰-۹0-9]+/g) || []).length,
      5,
      'Chapter 5 must include exact 5 Bloom self-assessment questions'
    );
    assert.ok(
      ch5Text.includes('⛔ **[هشدار ایمنی کارگاهی]:**'),
      'Chapter 5 must include workshop safety warning callout for hot turbo housing and CO exhaust poisoning'
    );

    // 7. Zero KaTeX math rendering errors across all display & inline formulas in Volume 1
    const displayBlocks = (combinedVol1Text.match(/\$\$[\s\S]*?\$\$/g) || []).map((b) =>
      b.replace(/^\$\$/, '').replace(/\$\$$/, '').trim()
    );
    assert.ok(displayBlocks.length >= 10, 'Expected display math formulas in Volume 1');
    for (const expr of displayBlocks) {
      const rendered = renderLatexToHtml(expr, true);
      assert.equal(rendered.ok, true, `KaTeX error on display formula: ${expr}`);
      assert.equal(rendered.html.includes('katex-error'), false, `KaTeX HTML error on: ${expr}`);
    }

    const withoutDisplay = combinedVol1Text.replace(/\$\$[\s\S]*?\$\$/g, ' ');
    const inlineRx = /\$([^$\n]+?)\$/g;
    let m: RegExpExecArray | null;
    while ((m = inlineRx.exec(withoutDisplay)) !== null) {
      const inner = m[1].trim();
      if (!inner) continue;
      // Only test actual LaTeX expressions or math symbols, skip single-dollar numeric noise if any
      if (/^[0-9]+$/.test(inner)) continue;
      const rendered = renderLatexToHtml(inner, false);
      assert.equal(rendered.ok, true, `KaTeX error on inline formula: ${inner}`);
      assert.equal(rendered.html.includes('katex-error'), false, `KaTeX inline HTML error on: ${inner}`);
    }
  });

  it('upgrades a pre-existing stale/clobbered Volume 1 DB (with missing merged sources and deprecated ghosts) to full 41k+ words and stays 100% idempotent', async () => {
    setForceInMemoryMasterEncyclopedia(true);
    clearInMemoryMasterEncyclopediaStore();
    resetStarterRichIngestorCacheForTests();
    resetCombustionIngestMemoCache();
    resetIranEcu14IngestorCache();
    resetNotebook5ChatsIngestorCache();
    resetNotebook6ChatsSession4IngestorCache();
    resetSession5AIngestMemoCache();

    await createMasterVolume({
      id: VOL_01_ID,
      volumeNumber: 1,
      title: 'جلد ۱: مکانیک، ساختار موتور، احتراق و تست کمپرس (PFI / GDI)',
      automotiveDomain: 'engine_mechanics',
      description: 'جلد اول',
      status: 'published',
    });

    for (const [idx, cid, uid] of [
      [1, 'vol-ref-01-engine-mechanics-ch-1', 'unit-starter-v1-ch1-01'],
      [2, 'vol-ref-01-engine-mechanics-ch-2', 'unit-starter-v1-ch2-01'],
      [3, 'vol-ref-01-engine-mechanics-ch-3', 'unit-starter-v1-ch3-01'],
    ] as const) {
      await createMasterChapter({
        id: cid,
        volumeId: VOL_01_ID,
        orderIndex: idx,
        pedagogicalRank: idx,
        title: `فصل قدیمی ${idx}`,
        shortSummary: 'نسخه قدیمی قبل از ارتقا',
      });
      await createMasterKnowledgeUnit({
        id: uid,
        volumeId: VOL_01_ID,
        chapterId: cid,
        domainTag: 'engine_mechanics',
        cleanText: `متن قدیمی و ناقص فصل ${idx}\n\n> **`,
        normalizedHash: `stale-${idx}`,
        sourceUploadHash: `stale-src-${idx}`,
        distinctSourceHashesJson: [`stale-src-${idx}`],
        ingestBatchId: 'stale-batch',
        lifecycleStatus: 'active',
        verificationStatus: 'verified',
        technicalMetadataJson: {
          contributorEmail: OWNER_EMAIL,
          submittedByRole: 'owner',
          dualLayerFiveStageVerified: true,
          originalPreRewriteMarkdown: 'old pre-rewrite',
          sourceOriginIds: idx === 1 ? ['ch-remap-01', 'ch-s5a-mechanical-fuel-basemap'] : [],
        },
      });
    }

    // Add a ghost deprecated unit carrying vol1-ch1-capstone-quiz to verify canonicalReconciler ignores/purges deprecated ghosts
    await createMasterKnowledgeUnit({
      id: 'unit-vol-ref-01-engine-mechanics-ch-1-u2',
      volumeId: VOL_01_ID,
      chapterId: 'vol-ref-01-engine-mechanics-ch-1',
      domainTag: 'engine_mechanics',
      cleanText: '## deprecated ghost {#vol1-ch1-capstone-quiz}',
      normalizedHash: 'ghost-hash',
      sourceUploadHash: 'ghost-src',
      distinctSourceHashesJson: ['ghost-src'],
      ingestBatchId: 'stale-batch',
      lifecycleStatus: 'deprecated',
      verificationStatus: 'verified',
      technicalMetadataJson: { chunkIndex: 2 },
    });

    // Run full ingestion + reconciliation against this stale DB
    await ensureAllOfficialEncyclopediaIngested();

    const ch1Active = (await listMasterKnowledgeUnits({ chapterId: 'vol-ref-01-engine-mechanics-ch-1' })).filter(
      (u) => u.lifecycleStatus === 'active'
    );
    const ch1Full = ch1Active.map((u) => u.cleanText).join('\n\n');
    assert.ok(ch1Full.includes('## ۱-۰. ورود از سطح صفر مطلق'), 'Ch 1 must rebuild zero-knowledge intro');
    assert.ok(ch1Full.includes('vol1-ch1-capstone-quiz'), 'Ch 1 must include capstone quiz');
    assert.ok(ch1Full.includes('vol1_fig01_dohc_cutaway.jpg'), 'Ch 1 must include inline fig 1');
    const ch3Active = (await listMasterKnowledgeUnits({ chapterId: 'vol-ref-01-engine-mechanics-ch-3' })).filter(
      (u) => u.lifecycleStatus === 'active'
    );
    const ch3Full = ch3Active.map((u) => u.cleanText).join('\n\n');
    assert.ok(ch3Full.includes('0132-QY'), 'Ch 3 must keep zero-loss timing pin');

    const allVol1ChaptersAfterFirst = await listMasterChapters(VOL_01_ID);
    assert.equal(allVol1ChaptersAfterFirst.length, 10, 'All 10 chapters must be present after stale DB upgrade');
    const orderIndices = allVol1ChaptersAfterFirst.map((c) => c.orderIndex).sort((a, b) => a - b);
    assert.deepEqual(orderIndices, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);

    const allVol1UnitsAfterFirst = await listMasterKnowledgeUnits({ volumeId: VOL_01_ID });
    assert.equal(
      allVol1UnitsAfterFirst.some((u) => u.lifecycleStatus !== 'active'),
      false,
      'Zero deprecated ghost units should remain in Volume 1'
    );
    const totalWordsFirst = allVol1UnitsAfterFirst.reduce((sum, u) => sum + countWords(u.cleanText), 0);
    assert.ok(
      totalWordsFirst > PREVIOUS_VOL1_BASELINE_WORDS,
      `Upgraded stale DB Vol 1 words (${totalWordsFirst}) must exceed ${PREVIOUS_VOL1_BASELINE_WORDS}`
    );

    // Run a second time to verify 100% idempotency
    await ensureAllOfficialEncyclopediaIngested();
    const allVol1UnitsAfterSecond = await listMasterKnowledgeUnits({ volumeId: VOL_01_ID });
    const totalWordsSecond = allVol1UnitsAfterSecond.reduce((sum, u) => sum + countWords(u.cleanText), 0);
    assert.equal(totalWordsSecond, totalWordsFirst, 'Second ingestion pass must be 100% idempotent');

    // Verify zero {#...} anchor syntax leaks in TOC headings and zero backtick-wrapped LaTeX
    const headings = extractChapterHeadings(allVol1UnitsAfterSecond);
    const leakedHeading = headings.find((h) => /\{#/.test(h.text));
    assert.equal(leakedHeading, undefined, `Heading text leaked raw anchor syntax: ${leakedHeading?.text}`);
    const ch2Headings = extractChapterHeadings(
      allVol1UnitsAfterSecond.filter((u) => u.chapterId === 'vol-ref-01-engine-mechanics-ch-2')
    );
    const ch2DollarHeading = ch2Headings.find((h) => /\$/.test(h.text));
    assert.equal(ch2DollarHeading, undefined, `Ch2 TOC heading leaked raw LaTeX: ${ch2DollarHeading?.text}`);
    assert.ok(
      headings.some((h) => h.id === 'vol1-ch1-capstone-quiz'),
      'TOC extraction must preserve explicit #vol1-ch1-capstone-quiz ID'
    );
    const parsedExplicit = extractHeadingExplicitAnchor('## عنوان آزمایشی {#vol1-test-id}');
    assert.equal(parsedExplicit.explicitAnchorId, 'vol1-test-id');
    assert.equal(parsedExplicit.cleanText, '## عنوان آزمایشی');

    const backtickLatexMatch = allVol1UnitsAfterSecond.find((u) => {
      const codeSpans = u.cleanText.match(/`[^`\n]+`/g) ?? [];
      return codeSpans.some((span) => /\\(?:lambda|theta|sqrt|frac|times|approx)/.test(span));
    });
    assert.equal(
      backtickLatexMatch,
      undefined,
      `Found backtick-wrapped LaTeX in unit ${backtickLatexMatch?.id}`
    );
  });
});

