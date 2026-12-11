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

const VOL_03_ID = 'vol-ref-03-diagnostics-dtc';
const OWNER_EMAIL = 'hossein.roosta.90@gmail.com';
const PREVIOUS_VOL3_BASELINE_WORDS = 5_476;
const TARGET_VOL3_MIN_WORDS = 15_000;

const EXPECTED_VOL3_CHAPTER_IDS = [
  'vol-ref-03-diagnostics-dtc-ch-1',
  'ch-s5a-dynamic-live-data-iran',
  'vol-ref-03-diagnostics-dtc-ch-2',
  'vol-ref-03-diagnostics-dtc-ch-3',
] as const;

const EXPECTED_VOL3_ASSETS = [
  '/assets/encyclopedia/vol3/vol3_fig01_obd2_dlc_pinout.png',
  '/assets/encyclopedia/vol3/vol3_fig02_obd_scanner_livedata.png',
  '/assets/encyclopedia/vol3/vol3_fig03_fuel_trim_vacuum_vs_pump.png',
  '/assets/encyclopedia/vol3/vol3_fig04_o2_b1s1_b1s2_p0420.png',
  '/assets/encyclopedia/vol3_fuel_trim_diagnostic.jpg',
  '/assets/encyclopedia/vol3/vol3_fig06_uds_iso14229_session_seedkey.png',
  '/assets/encyclopedia/vol3/vol3_fig07_bidirectional_actuator_tests.png',
  '/assets/encyclopedia/vol3/vol3_fig10_all_module_network_scan.png',
  '/assets/encyclopedia/vol3/vol3_fig05_dtc_structure_lifecycle.png',
  '/assets/encyclopedia/vol3/vol3_fig08_priority_hierarchy_pyramid.png',
  '/assets/encyclopedia/vol3/vol3_fig09_iran_engines_livedata_clinical.png',
] as const;

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

describe('Volume 3 Diagnostics, DTC, Live Data, and Assets Pipeline', () => {
  it('strictly preserves zero-loss baseline, expands word count beyond 15,000, links all 11 assets inline and in DOCX with zero KaTeX errors', async () => {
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
    const vol3 = volumes.find((v) => v.id === VOL_03_ID);
    assert.ok(vol3, 'Volume 3 must exist in Master Encyclopedia');

    const allChapters = await listMasterChapters(VOL_03_ID);
    assert.equal(
      allChapters.length,
      EXPECTED_VOL3_CHAPTER_IDS.length,
      `Volume 3 should have exactly ${EXPECTED_VOL3_CHAPTER_IDS.length} chapters, found ${allChapters.length}`
    );

    for (const expectedId of EXPECTED_VOL3_CHAPTER_IDS) {
      assert.ok(
        allChapters.some((c) => c.id === expectedId),
        `Missing expected Volume 3 chapter: ${expectedId}`
      );
    }

    const allUnits = await listMasterKnowledgeUnits();
    const vol3Units = allUnits.filter(
      (u) => u.volumeId === VOL_03_ID && u.lifecycleStatus === 'active'
    );
    assert.ok(vol3Units.length >= 4, 'Volume 3 must have active units across all chapters');

    // 1. Word count verification
    const chapterTextMap = new Map<string, string>();
    for (const ch of allChapters) {
      const chUnits = vol3Units
        .filter((u) => u.chapterId === ch.id)
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
      assert.ok(chUnits.length >= 1, `Chapter ${ch.id} must have active units`);
      chapterTextMap.set(ch.id, chUnits.map((u) => u.cleanText).join('\n\n'));
    }

    const totalVol3Words = Array.from(chapterTextMap.values()).reduce(
      (acc, txt) => acc + countWords(txt),
      0
    );
    assert.ok(
      totalVol3Words >= TARGET_VOL3_MIN_WORDS,
      `Volume 3 word count (${totalVol3Words}) must be strictly >= target (${TARGET_VOL3_MIN_WORDS})`
    );

    // Verify Chapters 1, 2, and 3 each >= 3,000 words
    for (const chId of [
      'vol-ref-03-diagnostics-dtc-ch-1',
      'vol-ref-03-diagnostics-dtc-ch-2',
      'vol-ref-03-diagnostics-dtc-ch-3',
    ]) {
      const w = countWords(chapterTextMap.get(chId) || '');
      assert.ok(
        w >= 3_000,
        `Chapter ${chId} must have at least 3,000 words, got ${w}`
      );
    }

    const combinedVol3Text = Array.from(chapterTextMap.values()).join('\n\n');

    // 2. Mandatory Zero-Loss markers across Volume 3
    for (const marker of [
      'P061A',
      'P0011',
      'P0420',
      'P2135',
      'U0100',
      'P0171',
      'P0172',
      'Mode $06',
      'UDS',
      '0x27',
      '0x22',
      '0x10',
      '0x31',
      'Freeze Frame',
      'STFT',
      'LTFT',
      'TU5',
      'EF7',
      'XU7P',
      'M15',
      'TGDI',
      '2500 RPM',
      'DLC',
      'SAE J1962',
      'ISO 14229',
      'DoCAN',
    ]) {
      assert.ok(
        combinedVol3Text.includes(marker),
        `Zero-Loss mandatory marker missing from Volume 3: ${marker}`
      );
    }

    // 3. Author metadata on ALL Volume 3 units
    for (const unit of vol3Units) {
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
      assert.equal(rx.test(combinedVol3Text), false, `Forbidden pattern found in Volume 3: ${rx}`);
    }

    // 5. All 4 chapters have interactive Bloom quizzes & worked examples
    for (const chId of EXPECTED_VOL3_CHAPTER_IDS) {
      const txt = chapterTextMap.get(chId) || '';
      const quizMatches = txt.match(/\*\*پرسش\s+[۰-۹0-9]+/g) || [];
      const answerMatches = txt.match(/>\s*\*\*پاسخ تشریحی:\*\*/g) || [];
      assert.ok(
        quizMatches.length >= 3,
        `Chapter ${chId} should have >= 3 interactive questions, got ${quizMatches.length}`
      );
      assert.equal(
        answerMatches.length,
        quizMatches.length,
        `Chapter ${chId} question/answer block count mismatch: ${quizMatches.length} vs ${answerMatches.length}`
      );
    }
    console.log(
      '[Vol3 Verification] Chapters:',
      allChapters.length,
      'TotalWords:',
      totalVol3Words,
      'Baseline:',
      PREVIOUS_VOL3_BASELINE_WORDS
    );

    // 6. All 11 images exist on disk (>10KB), appear inline in Markdown, in figureAssets, and in DOCX word/media/*
    const allFigureAssetSrcs = new Set<string>();
    for (const unit of vol3Units) {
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
      units: vol3Units,
      volumeId: VOL_03_ID,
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

    for (const webSrc of EXPECTED_VOL3_ASSETS) {
      const diskPath = path.resolve(process.cwd(), 'public', webSrc.replace(/^\/+/, ''));
      assert.ok(fs.existsSync(diskPath), `Missing image asset on disk: ${diskPath}`);
      const buf = fs.readFileSync(diskPath);
      assert.ok(
        buf.byteLength > 10_000,
        `Image file too small/corrupt: ${webSrc} (${buf.byteLength} bytes)`
      );
      assert.ok(
        combinedVol3Text.includes(`](${webSrc})`),
        `Image not linked inline in Volume 3 Markdown: ${webSrc}`
      );
      assert.ok(
        allFigureAssetSrcs.has(webSrc),
        `Image missing from unit technicalMetadataJson.figureAssets: ${webSrc}`
      );
      const diskHash = crypto.createHash('sha256').update(buf).digest('hex');
      assert.ok(
        docxMediaHashes.has(diskHash),
        `Image missing from compiled Volume 3 DOCX word/media/*: ${webSrc}`
      );
    }

    // 7. Zero KaTeX math rendering errors across all display & inline formulas in Volume 3
    const displayBlocks = (combinedVol3Text.match(/\$\$[\s\S]+?\$\$/g) || []).map((b) =>
      b.replace(/^\$\$/, '').replace(/\$\$$/, '').trim()
    );
    assert.ok(displayBlocks.length >= 5, 'Expected display math formulas in Volume 3');
    for (const expr of displayBlocks) {
      const rendered = renderLatexToHtml(expr, true);
      assert.equal(rendered.ok, true, `KaTeX error on display formula: ${expr}`);
      assert.equal(rendered.html.includes('katex-error'), false, `KaTeX HTML error on: ${expr}`);
    }

    const withoutDisplay = combinedVol3Text.replace(/\$\$[\s\S]*?\$\$/g, ' ');
    const inlineRx = /\$([^$\n]+?)\$/g;
    let m: RegExpExecArray | null;
    while ((m = inlineRx.exec(withoutDisplay)) !== null) {
      const inner = m[1].trim();
      if (!inner) continue;
      if (/^[0-9]+$/.test(inner)) continue;
      const rendered = renderLatexToHtml(inner, false);
      assert.equal(rendered.ok, true, `KaTeX error on inline formula: ${inner}`);
      assert.equal(
        rendered.html.includes('katex-error'),
        false,
        `KaTeX inline HTML error on: ${inner}`
      );
    }
  });

  it('upgrades a pre-existing stale Volume 3 DB and remains 100% idempotent', async () => {
    setForceInMemoryMasterEncyclopedia(true);
    clearInMemoryMasterEncyclopediaStore();
    resetStarterRichIngestorCacheForTests();
    resetCombustionIngestMemoCache();
    resetIranEcu14IngestorCache();
    resetNotebook5ChatsIngestorCache();
    resetNotebook6ChatsSession4IngestorCache();
    resetSession5AIngestMemoCache();

    await createMasterVolume({
      id: VOL_03_ID,
      volumeNumber: 3,
      title: 'جلد ۳: عیب‌یابی تخصصی، دیاگ، کدهای خطا (DTC) و تحلیل داده‌های زنده',
      automotiveDomain: 'diagnostics_obd',
      description: 'جلد سوم',
      status: 'published',
    });

    for (const [idx, cid, uid] of [
      [1, 'vol-ref-03-diagnostics-dtc-ch-1', 'unit-starter-v3-ch1-01'],
      [2, 'vol-ref-03-diagnostics-dtc-ch-2', 'unit-starter-v3-ch2-01'],
      [3, 'vol-ref-03-diagnostics-dtc-ch-3', 'unit-starter-v3-ch3-01'],
    ] as const) {
      await createMasterChapter({
        id: cid,
        volumeId: VOL_03_ID,
        orderIndex: idx,
        pedagogicalRank: idx,
        title: `فصل قدیمی ${idx}`,
        shortSummary: 'نسخه قدیمی قبل از ارتقا',
      });
      await createMasterKnowledgeUnit({
        id: uid,
        volumeId: VOL_03_ID,
        chapterId: cid,
        domainTag: 'diagnostics_obd',
        cleanText: `متن قدیمی و ناقص فصل ${idx}`,
        normalizedHash: `stale-v3-${idx}`,
        sourceUploadHash: `stale-v3-src-${idx}`,
        distinctSourceHashesJson: [`stale-v3-src-${idx}`],
        ingestBatchId: 'stale-batch',
        lifecycleStatus: 'active',
        verificationStatus: 'verified',
        technicalMetadataJson: {
          contributorEmail: OWNER_EMAIL,
          submittedByRole: 'owner',
        },
      });
    }

    // Run full ingestion + reconciliation against this stale DB
    await ensureAllOfficialEncyclopediaIngested();

    const ch1Active = (
      await listMasterKnowledgeUnits({ chapterId: 'vol-ref-03-diagnostics-dtc-ch-1' })
    ).filter((u) => u.lifecycleStatus === 'active');
    const ch1Full = ch1Active.map((u) => u.cleanText).join('\n\n');
    assert.ok(ch1Full.includes('پورت ۱۶ پین عیب‌یابی OBD-II'), 'Ch 1 must rebuild zero-knowledge intro');
    assert.ok(
      ch1Full.includes('vol3_fig01_obd2_dlc_pinout.png'),
      'Ch 1 must include inline fig 1'
    );

    const allVol3UnitsAfterFirst = await listMasterKnowledgeUnits({ volumeId: VOL_03_ID });
    const totalWordsFirst = allVol3UnitsAfterFirst.reduce(
      (sum, u) => sum + countWords(u.cleanText),
      0
    );
    assert.ok(
      totalWordsFirst >= TARGET_VOL3_MIN_WORDS,
      `Upgraded stale DB Vol 3 words (${totalWordsFirst}) must exceed ${TARGET_VOL3_MIN_WORDS}`
    );

    // Run a second time to verify 100% idempotency
    await ensureAllOfficialEncyclopediaIngested();
    const allVol3UnitsAfterSecond = await listMasterKnowledgeUnits({ volumeId: VOL_03_ID });
    const totalWordsSecond = allVol3UnitsAfterSecond.reduce(
      (sum, u) => sum + countWords(u.cleanText),
      0
    );
    assert.equal(totalWordsSecond, totalWordsFirst, 'Second ingestion pass must be 100% idempotent');

    // Verify zero {#...} anchor syntax leaks in TOC headings
    const headings = extractChapterHeadings(allVol3UnitsAfterSecond);
    const leakedHeading = headings.find((h) => /\{#/.test(h.text));
    assert.equal(
      leakedHeading,
      undefined,
      `Heading text leaked raw anchor syntax: ${leakedHeading?.text}`
    );
  });
});
