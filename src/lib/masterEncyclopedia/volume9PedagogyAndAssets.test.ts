import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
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
import { resetDynoIngestorCacheForTests } from './dynoEncyclopediaIngestor.ts';
import { resetIranEcu14IngestorCache } from './iranEcuHistory14LessonsIngestor.ts';
import { resetNotebook5ChatsIngestorCache } from './notebook5ChatsIngestor.ts';
import { resetNotebook6ChatsSession4IngestorCache } from './notebook6ChatsSession4Ingestor.ts';
import { resetSession5AIngestMemoCache } from './notebook20LessonsPart1Ingestor.ts';
import { resetSession5BIngestMemoCache } from './notebook20LessonsPart2Ingestor.ts';
import { ENCYCLOPEDIA_FIGURE_ASSETS } from './remapAndProgrammersVisuals.ts';

const VOL_09_ID = 'vol-master-09-test-tools-dyno';
const BASELINE_VOL9_WORDS = 110_738;

describe('Volume 9 (Chassis Dyno, Wideband, Knock Monitor, Telemetry & Graph Analysis): 21-Chapter Zero-Loss, Pedagogy & Visual Asset Audit', () => {
  it('verifies all 11 visual assets (1 preserved + 10 new photos/diagrams) exist on disk as valid JPEGs (> 10KB)', () => {
    const vol9FigureKeys = [
      'vol9_dyno_roller_crossover',
      'vol9_fig01_chassis_dyno_strapping_real',
      'vol9_fig02_inertia_vs_eddy_current_dyno',
      'vol9_fig03_5252_crossover_coastdown',
      'vol9_fig04_smoothing0_vs_smoothing5',
      'vol9_fig05_heat_soak_3_runs_iat',
      'vol9_fig06_afr_transport_delay_knock_retard',
      'vol9_fig07_wideband_lsu49_aem_kit',
      'vol9_fig08_plex_knock_monitor_kit',
      'vol9_fig09_golden_visual_fault_signatures',
      'vol9_fig10_dragy_gps_telemetry',
    ];

    for (const key of vol9FigureKeys) {
      const asset = ENCYCLOPEDIA_FIGURE_ASSETS[key];
      assert.ok(asset, `Asset ${key} must be registered in ENCYCLOPEDIA_FIGURE_ASSETS`);
      assert.ok(asset.src.endsWith('.jpg'), `Asset ${key} must point to a .jpg path`);
      const diskPath = path.resolve(process.cwd(), 'public', asset.src.replace(/^\//, ''));
      assert.ok(fs.existsSync(diskPath), `Asset file must exist on disk at ${diskPath}`);
      const buf = fs.readFileSync(diskPath);
      assert.ok(buf.byteLength > 10 * 1024, `Asset ${key} must be > 10KB (actual: ${buf.byteLength})`);
      assert.equal(buf[0], 0xff, `Asset ${key} JPEG magic byte 0 must be 0xFF`);
      assert.equal(buf[1], 0xd8, `Asset ${key} JPEG magic byte 1 must be 0xD8`);
    }
  });

  it('ingests full encyclopedia cleanly, preserves all 110,738+ baseline words + equations, enriches all 21 chapters, and passes author & zero-hygiene checks', async () => {
    setForceInMemoryMasterEncyclopedia(true);
    clearInMemoryMasterEncyclopediaStore();
    resetCombustionIngestMemoCache();
    resetDynoIngestorCacheForTests();
    resetIranEcu14IngestorCache();
    resetNotebook5ChatsIngestorCache();
    resetNotebook6ChatsSession4IngestorCache();
    resetSession5AIngestMemoCache();
    resetSession5BIngestMemoCache();

    await ensureAllOfficialEncyclopediaIngested();

    const [volumes, chapters, units] = await Promise.all([
      listMasterVolumes(),
      listMasterChapters(),
      listMasterKnowledgeUnits(),
    ]);

    const vol9 = volumes.find((v) => v.id === VOL_09_ID);
    assert.ok(vol9, `Volume 9 (${VOL_09_ID}) must exist without ID renaming`);

    const vol9Chapters = chapters
      .filter((c) => c.volumeId === VOL_09_ID)
      .sort((a, b) => a.orderIndex - b.orderIndex);

    assert.equal(
      vol9Chapters.length,
      21,
      `Volume 9 must have strictly 21 chapters (4 foundation + 16 lessons + Ch 21 Run 1-7; actual: ${vol9Chapters.length})`
    );

    const expectedIds = [
      'vol9_f1', 'vol9_f2', 'vol9_f3', 'vol9_f4',
      'vol9_l1', 'vol9_l2', 'vol9_l3', 'vol9_l4',
      'vol9_l5', 'vol9_l6', 'vol9_l7', 'vol9_l8',
      'vol9_l9', 'vol9_l10', 'vol9_l11', 'vol9_l12',
      'vol9_l13', 'vol9_l14', 'vol9_l15', 'vol9_l16',
      'ch-s5b-dyno-wideband-dragy-7runs',
    ];
    for (const cid of expectedIds) {
      assert.ok(vol9Chapters.some((c) => c.id === cid), `Expected chapter ${cid} in Volume 9`);
    }

    const vol9Units = units.filter(
      (u) =>
        u.volumeId === VOL_09_ID &&
        u.lifecycleStatus === 'active' &&
        u.verificationStatus !== 'rejected'
    );
    const totalWords = vol9Units.reduce((acc, u) => acc + (u.wordCount || 0), 0);

    console.log(`[Volume 9 Audit] Chapters=${vol9Chapters.length}, ActiveUnits=${vol9Units.length}, TotalWords=${totalWords}`);

    assert.ok(
      totalWords > BASELINE_VOL9_WORDS,
      `Anti-truncation check: enriched Volume 9 word count (${totalWords}) must strictly exceed baseline (${BASELINE_VOL9_WORDS})`
    );

    // Every unit carries owner attribution (Hossein Roosta)
    for (const u of vol9Units) {
      const meta = (u.technicalMetadataJson || {}) as Record<string, unknown>;
      assert.equal(
        meta.contributorEmail,
        'hossein.roosta.90@gmail.com',
        `Unit ${u.id} must have contributorEmail hossein.roosta.90@gmail.com`
      );
      assert.equal(meta.submittedByRole, 'owner', `Unit ${u.id} must have submittedByRole owner`);
    }

    // All 21 chapters have both [پیش‌نیاز و زبان ساده] AND درک شهودی از صفر در ۶۰ ثانیه
    const unitsByChapter = new Map<string, typeof vol9Units>();
    for (const u of vol9Units) {
      const arr = unitsByChapter.get(u.chapterId) || [];
      arr.push(u);
      unitsByChapter.set(u.chapterId, arr);
    }

    for (const cid of expectedIds) {
      const chText = (unitsByChapter.get(cid) || []).map((u) => u.cleanText).join('\n\n');
      assert.ok(chText.includes('[پیش‌نیاز و زبان ساده]'), `Chapter ${cid} missing [پیش‌نیاز و زبان ساده]`);
      assert.ok(chText.includes('درک شهودی از صفر در ۶۰ ثانیه'), `Chapter ${cid} missing 60-second Advance Organizer`);
    }

    const fullVol9Text = vol9Units.map((u) => u.cleanText).join('\n\n');

    // Zero-loss scientific constants, tools, and merged ch-remap-10 markers
    const mandatoryTerms = [
      '5252', '7127', '7024', '9549',
      'SAE J1349', 'DIN 70020', 'STD',
      'Smoothing', 'Coast-Down', 'WHP', 'BHP',
      'Heat Soak', 'Strapping', 'Delta', 'Transport Delay',
      'MBT-Limited', 'Knock-Limited', 'Valve Float', 'Torque Intervention',
      'AEM', 'LSU 4.9', 'Plex Knock Monitor', 'Dragy', '±1%',
      'ME7.4.4', 'Run 1', 'Run 7',
      'حسین روستا', 'hossein.roosta.90@gmail.com',
      'هشدارهای حیاتی ایمنی کارگاهی روی داینومتر شاسی',
      'جدول کلید طلایی تشخیص بصری عیوب روی گراف داینو',
      'فرم استاندارد واحد ثبت گزارش ۷ مرحله‌ای داینو',
    ];
    for (const term of mandatoryTerms) {
      assert.ok(fullVol9Text.includes(term), `Mandatory Volume 9 term missing: ${term}`);
    }

    // ch-remap-10 anchor preserved in vol9_l10
    const l10MetaAnchors = (unitsByChapter.get('vol9_l10') || []).flatMap((u) => {
      const meta = (u.technicalMetadataJson || {}) as Record<string, unknown>;
      return Array.isArray(meta.canonicalAnchors) ? (meta.canonicalAnchors as string[]) : [];
    });
    assert.ok(
      l10MetaAnchors.includes('merged-ch-remap-10'),
      'vol9_l10 must retain merged-ch-remap-10 provenance anchor'
    );

    // 5 Section-End Self-Assessment Quizzes across milestone chapters
    for (const quizChapId of ['vol9_f4', 'vol9_l8', 'vol9_l12', 'vol9_l16', 'ch-s5b-dyno-wideband-dragy-7runs']) {
      const qText = (unitsByChapter.get(quizChapId) || []).map((u) => u.cleanText).join('\n\n');
      assert.ok(
        qText.includes('آزمون خودارزیابی') &&
          qText.includes('پرسش ۱') &&
          qText.includes('پرسش ۲') &&
          qText.includes('پرسش ۳'),
        `Milestone chapter ${quizChapId} must contain a 3-question self-assessment quiz`
      );
    }

    // All 11 assets attached in metadata; all 10 new images linked inline in Markdown
    const attachedSrcs = new Set(
      vol9Units.flatMap((u) => {
        const meta = (u.technicalMetadataJson || {}) as Record<string, unknown>;
        const figs = Array.isArray(meta.figureAssets) ? (meta.figureAssets as Array<{ src?: string }>) : [];
        return figs.map((f) => f.src || '');
      })
    );
    const expectedFiles = [
      'vol9_dyno_roller_crossover.jpg',
      'vol9_fig01_chassis_dyno_strapping_real.jpg',
      'vol9_fig02_inertia_vs_eddy_current_dyno.jpg',
      'vol9_fig03_5252_crossover_coastdown.jpg',
      'vol9_fig04_smoothing0_vs_smoothing5.jpg',
      'vol9_fig05_heat_soak_3_runs_iat.jpg',
      'vol9_fig06_afr_transport_delay_knock_retard.jpg',
      'vol9_fig07_wideband_lsu49_aem_kit.jpg',
      'vol9_fig08_plex_knock_monitor_kit.jpg',
      'vol9_fig09_golden_visual_fault_signatures.jpg',
      'vol9_fig10_dragy_gps_telemetry.jpg',
    ];
    for (const filename of expectedFiles) {
      assert.ok(
        Array.from(attachedSrcs).some((src) => src.endsWith(filename)),
        `Image ${filename} must be attached in Volume 9 figureAssets metadata`
      );
      if (filename !== 'vol9_dyno_roller_crossover.jpg') {
        assert.ok(
          fullVol9Text.includes(filename),
          `New educational image ${filename} must be embedded inline in Volume 9 Markdown`
        );
      }
    }

    // Zero lazy phrases
    for (const bad of ['و غیره', 'الی آخر', 'و امثالهم', 'به همین ترتیب', 'etc.']) {
      assert.ok(!fullVol9Text.includes(bad), `Lazy phrase "${bad}" must not appear in Volume 9`);
    }
  });
});
