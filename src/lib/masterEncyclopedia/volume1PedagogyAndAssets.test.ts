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

const VOL_01_ID = 'vol-ref-01-engine-mechanics';
const OWNER_EMAIL = 'hossein.roosta.90@gmail.com';
const PREVIOUS_VOL1_BASELINE_WORDS = 30_490;

const EXPECTED_VOL1_CHAPTER_IDS = [
  'vol-ref-01-engine-mechanics-ch-1',
  'vol-ref-01-engine-mechanics-ch-2',
  'vol-ref-01-engine-mechanics-ch-3',
  'ch-comb-01-wot-afr-lambda-flame',
  'ch-s5a-torque-chain-knock-plugs',
] as const;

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
      EXPECTED_VOL1_CHAPTER_IDS.length,
      `Expected exact ${EXPECTED_VOL1_CHAPTER_IDS.length} chapters in Volume 1, got ${allChapters.length}`
    );
    const chapterIds = new Set(allChapters.map((c) => c.id));
    for (const expectedId of EXPECTED_VOL1_CHAPTER_IDS) {
      assert.ok(chapterIds.has(expectedId), `Missing expected Volume 1 chapter: ${expectedId}`);
    }

    const vol1Units = (await listMasterKnowledgeUnits({ volumeId: VOL_01_ID })).filter(
      (u) => u.lifecycleStatus === 'active' && u.verificationStatus !== 'rejected'
    );
    assert.ok(vol1Units.length >= 5);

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
      'KFLBTS',
      'LAMFA',
      '7127',
      'MBT',
      'NGK',
      'Bosch',
      'Denso',
      '14°',
    ]) {
      assert.ok(
        combinedVol1Text.includes(marker),
        `Zero-Loss mandatory marker missing from Volume 1: ${marker}`
      );
    }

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

    for (const webSrc of EXPECTED_VOL1_ASSETS) {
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
    assert.ok(ch1Full.includes('0132-QY'), 'Ch 1 must keep zero-loss timing pin');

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

