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

const VOL_02_ID = 'vol-ref-02-electrical-multiplex';
const OWNER_EMAIL = 'hossein.roosta.90@gmail.com';
const PREVIOUS_VOL2_BASELINE_WORDS = 13_680;

const EXPECTED_VOL2_CHAPTER_IDS = [
  'vol-ref-02-electrical-multiplex-ch-1',
  'vol-ref-02-electrical-multiplex-ch-2',
  'ch-s4-visual-diagnosis-underhood',
  'ch-s4-gen1-cng-master-slave',
] as const;

const EXPECTED_VOL2_ASSETS = [
  '/assets/encyclopedia/vol2/vol2_fig01_ohms_law_relay_vdrop.png',
  '/assets/encyclopedia/vol2/vol2_fig02_vr_vs_hall_60_2.png',
  '/assets/encyclopedia/vol2/vol2_fig03_engine_sensors_real.jpg',
  '/assets/encyclopedia/vol2/vol2_fig04_ignition_coil_waveform.png',
  '/assets/encyclopedia/vol2/vol2_fig05_bosch_lsu49_cutaway.jpg',
  '/assets/encyclopedia/vol2/vol2_fig06_multiplex_kline_can_lin.png',
  '/assets/encyclopedia/vol2/vol2_fig07_can_scope_signals.png',
  '/assets/encyclopedia/vol2_can_scope_waveforms.jpg',
  '/assets/encyclopedia/vol2/vol2_fig08_underhood_visual_diag.jpg',
  '/assets/encyclopedia/vol2/vol2_fig09_cng_master_slave_harness.png',
  '/assets/encyclopedia/vol2/vol2_fig10_multimeter_scope_testing.jpg',
] as const;

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

describe('Volume 2 Pedagogy, Science Integrity, Bloom Quizzes, and Asset Pipeline', () => {
  it('strictly preserves zero-loss baseline, expands word count beyond 13,680, links all 11 assets inline and in DOCX with zero KaTeX errors', async () => {
    setForceInMemoryMasterEncyclopedia(true);
    clearInMemoryMasterEncyclopediaStore();
    resetStarterRichIngestorCacheForTests();
    resetCombustionIngestMemoCache();
    resetIranEcu14IngestorCache();
    resetNotebook5ChatsIngestorCache();
    resetNotebook6ChatsSession4IngestorCache();
    resetSession5AIngestMemoCache();

    await ensureAllOfficialEncyclopediaIngested();

    const volumes = await listMasterVolumes();
    const vol2 = volumes.find((v) => v.id === VOL_02_ID);
    assert.ok(vol2, 'Volume 2 must exist in Master Encyclopedia');

    const allChapters = await listMasterChapters(VOL_02_ID);
    assert.equal(
      allChapters.length,
      EXPECTED_VOL2_CHAPTER_IDS.length,
      `Volume 2 should have exactly ${EXPECTED_VOL2_CHAPTER_IDS.length} chapters, found ${allChapters.length}`
    );

    for (const expectedId of EXPECTED_VOL2_CHAPTER_IDS) {
      assert.ok(
        allChapters.some((c) => c.id === expectedId),
        `Missing expected Volume 2 chapter: ${expectedId}`
      );
    }

    const allUnits = await listMasterKnowledgeUnits();
    const vol2Units = allUnits.filter(
      (u) => u.volumeId === VOL_02_ID && u.lifecycleStatus === 'active'
    );
    assert.ok(vol2Units.length >= 4, 'Volume 2 must have active units across all chapters');

    // 1. Word count verification
    const chapterTextMap = new Map<string, string>();
    for (const ch of allChapters) {
      const chUnits = vol2Units
        .filter((u) => u.chapterId === ch.id)
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
      assert.ok(chUnits.length >= 1, `Chapter ${ch.id} must have active units`);
      chapterTextMap.set(ch.id, chUnits.map((u) => u.cleanText).join('\n\n'));
    }

    const totalVol2Words = Array.from(chapterTextMap.values()).reduce(
      (acc, txt) => acc + countWords(txt),
      0
    );
    assert.ok(
      totalVol2Words > PREVIOUS_VOL2_BASELINE_WORDS,
      `Volume 2 word count (${totalVol2Words}) must be strictly greater than baseline (${PREVIOUS_VOL2_BASELINE_WORDS})`
    );

    const combinedVol2Text = Array.from(chapterTextMap.values()).join('\n\n');

    // 2. Mandatory Zero-Loss markers across Volume 2
    for (const marker of [
      '120',
      '60',
      '10.4',
      '500',
      'CAN-H',
      'CAN-L',
      '2.5',
      '3.5',
      '1.5',
      'LSU 4.9',
      'Dwell',
      'ME7.4.9',
      'SSAT',
      'TU5P',
      'ME17',
      'Master-Slave',
      'DoIP',
      'LIN',
      '60-2',
      'OBD',
    ]) {
      assert.ok(
        combinedVol2Text.includes(marker),
        `Zero-Loss mandatory marker missing from Volume 2: ${marker}`
      );
    }

    // 3. Author metadata on ALL Volume 2 units
    for (const unit of vol2Units) {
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
      assert.equal(rx.test(combinedVol2Text), false, `Forbidden pattern found in Volume 2: ${rx}`);
    }

    // 5. All 4 chapters have interactive Bloom quizzes & worked numerical examples or diagnostics
    for (const chId of EXPECTED_VOL2_CHAPTER_IDS) {
      const txt = chapterTextMap.get(chId) || '';
      const quizMatches = txt.match(/\*\*پرسش\s+[۰-۹0-9]+/g) || [];
      const answerMatches = txt.match(/>\s*\*\*پاسخ تشریحی:\*\*/g) || [];
      assert.ok(quizMatches.length >= 3, `Chapter ${chId} should have >= 3 interactive questions, got ${quizMatches.length}`);
      assert.equal(
        answerMatches.length,
        quizMatches.length,
        `Chapter ${chId} question/answer block count mismatch: ${quizMatches.length} vs ${answerMatches.length}`
      );
    }
    console.log(
      '[Vol2 Verification] Chapters:',
      allChapters.length,
      'TotalWords:',
      totalVol2Words,
      'Baseline:',
      PREVIOUS_VOL2_BASELINE_WORDS
    );

    // 6. All 11 images exist on disk (>10KB), appear inline in Markdown, in figureAssets, and in DOCX word/media/*
    const allFigureAssetSrcs = new Set<string>();
    for (const unit of vol2Units) {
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
      units: vol2Units,
      volumeId: VOL_02_ID,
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

    for (const webSrc of EXPECTED_VOL2_ASSETS) {
      const diskPath = path.resolve(process.cwd(), 'public', webSrc.replace(/^\/+/, ''));
      assert.ok(fs.existsSync(diskPath), `Missing image asset on disk: ${diskPath}`);
      const buf = fs.readFileSync(diskPath);
      assert.ok(buf.byteLength > 10_000, `Image file too small/corrupt: ${webSrc} (${buf.byteLength} bytes)`);
      assert.ok(
        combinedVol2Text.includes(`](${webSrc})`),
        `Image not linked inline in Volume 2 Markdown: ${webSrc}`
      );
      assert.ok(
        allFigureAssetSrcs.has(webSrc),
        `Image missing from unit technicalMetadataJson.figureAssets: ${webSrc}`
      );
      const diskHash = crypto.createHash('sha256').update(buf).digest('hex');
      assert.ok(
        docxMediaHashes.has(diskHash),
        `Image missing from compiled Volume 2 DOCX word/media/*: ${webSrc}`
      );
    }

    // 7. Zero KaTeX math rendering errors across all display & inline formulas in Volume 2
    const displayBlocks = (combinedVol2Text.match(/\$\$[\s\S]*?\$\$/g) || []).map((b) =>
      b.replace(/^\$\$/, '').replace(/\$\$$/, '').trim()
    );
    assert.ok(displayBlocks.length >= 5, 'Expected display math formulas in Volume 2');
    for (const expr of displayBlocks) {
      const rendered = renderLatexToHtml(expr, true);
      assert.equal(rendered.ok, true, `KaTeX error on display formula: ${expr}`);
      assert.equal(rendered.html.includes('katex-error'), false, `KaTeX HTML error on: ${expr}`);
    }

    const withoutDisplay = combinedVol2Text.replace(/\$\$[\s\S]*?\$\$/g, ' ');
    const inlineRx = /\$([^$\n]+?)\$/g;
    let m: RegExpExecArray | null;
    while ((m = inlineRx.exec(withoutDisplay)) !== null) {
      const inner = m[1].trim();
      if (!inner) continue;
      if (/^[0-9]+$/.test(inner)) continue;
      const rendered = renderLatexToHtml(inner, false);
      assert.equal(rendered.ok, true, `KaTeX error on inline formula: ${inner}`);
      assert.equal(rendered.html.includes('katex-error'), false, `KaTeX inline HTML error on: ${inner}`);
    }
  });

  it('upgrades a pre-existing stale Volume 2 DB and remains 100% idempotent', async () => {
    setForceInMemoryMasterEncyclopedia(true);
    clearInMemoryMasterEncyclopediaStore();
    resetStarterRichIngestorCacheForTests();
    resetCombustionIngestMemoCache();
    resetIranEcu14IngestorCache();
    resetNotebook5ChatsIngestorCache();
    resetNotebook6ChatsSession4IngestorCache();
    resetSession5AIngestMemoCache();

    await createMasterVolume({
      id: VOL_02_ID,
      volumeNumber: 2,
      title: 'جلد ۲: برق، سنسورها، عملگرها، شبکه مالتی‌پلکس و پروتکل‌های K-Line / CAN',
      automotiveDomain: 'electrical_networks',
      description: 'جلد دوم',
      status: 'published',
    });

    for (const [idx, cid, uid] of [
      [1, 'vol-ref-02-electrical-multiplex-ch-1', 'unit-starter-v2-ch1-01'],
      [2, 'vol-ref-02-electrical-multiplex-ch-2', 'unit-starter-v2-ch2-01'],
    ] as const) {
      await createMasterChapter({
        id: cid,
        volumeId: VOL_02_ID,
        orderIndex: idx,
        pedagogicalRank: idx,
        title: `فصل قدیمی ${idx}`,
        shortSummary: 'نسخه قدیمی قبل از ارتقا',
      });
      await createMasterKnowledgeUnit({
        id: uid,
        volumeId: VOL_02_ID,
        chapterId: cid,
        domainTag: 'electrical_networks',
        cleanText: `متن قدیمی و ناقص فصل ${idx}`,
        normalizedHash: `stale-v2-${idx}`,
        sourceUploadHash: `stale-v2-src-${idx}`,
        distinctSourceHashesJson: [`stale-v2-src-${idx}`],
        ingestBatchId: 'stale-batch',
        lifecycleStatus: 'active',
        verificationStatus: 'verified',
        technicalMetadataJson: {
          contributorEmail: OWNER_EMAIL,
          submittedByRole: 'owner',
          sourceOriginIds: idx === 1 ? ['ch-remap-02'] : ['ch-net-03-kline-vs-p2p'],
        },
      });
    }

    // Run full ingestion + reconciliation against this stale DB
    await ensureAllOfficialEncyclopediaIngested();

    const ch1Active = (
      await listMasterKnowledgeUnits({ chapterId: 'vol-ref-02-electrical-multiplex-ch-1' })
    ).filter((u) => u.lifecycleStatus === 'active');
    const ch1Full = ch1Active.map((u) => u.cleanText).join('\n\n');
    assert.ok(ch1Full.includes('فیزیک الکتریسیته'), 'Ch 1 must rebuild zero-knowledge intro');
    assert.ok(ch1Full.includes('vol2_fig01_ohms_law_relay_vdrop.png'), 'Ch 1 must include inline fig 1');

    const allVol2UnitsAfterFirst = await listMasterKnowledgeUnits({ volumeId: VOL_02_ID });
    const totalWordsFirst = allVol2UnitsAfterFirst.reduce((sum, u) => sum + countWords(u.cleanText), 0);
    assert.ok(
      totalWordsFirst > PREVIOUS_VOL2_BASELINE_WORDS,
      `Upgraded stale DB Vol 2 words (${totalWordsFirst}) must exceed ${PREVIOUS_VOL2_BASELINE_WORDS}`
    );

    // Run a second time to verify 100% idempotency
    await ensureAllOfficialEncyclopediaIngested();
    const allVol2UnitsAfterSecond = await listMasterKnowledgeUnits({ volumeId: VOL_02_ID });
    const totalWordsSecond = allVol2UnitsAfterSecond.reduce((sum, u) => sum + countWords(u.cleanText), 0);
    assert.equal(totalWordsSecond, totalWordsFirst, 'Second ingestion pass must be 100% idempotent');

    // Verify zero {#...} anchor syntax leaks in TOC headings
    const headings = extractChapterHeadings(allVol2UnitsAfterSecond);
    const leakedHeading = headings.find((h) => /\{#/.test(h.text));
    assert.equal(leakedHeading, undefined, `Heading text leaked raw anchor syntax: ${leakedHeading?.text}`);
  });
});
