import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  listMasterChapters,
  listMasterKnowledgeUnits,
  listMasterVolumes,
} from '../../db/masterEncyclopediaRepository.ts';
import { ensureAllOfficialEncyclopediaIngested } from './combustionKnockEgtNetworkIngestor.ts';
import { VOL_05_ADVANCED_REMAP_ID } from './notebook20LessonsPart1Shared.ts';
import { ENCYCLOPEDIA_FIGURE_ASSETS } from './remapAndProgrammersVisuals.ts';

describe('Volume 5 (Advanced ECU Remap & WinOLS): 20-Chapter Pedagogical & Zero-Loss Asset Audit', () => {
  it('verifies all 11 visual assets (1 preserved 3D anatomy + 10 educational assets) exist on disk (> 10KB)', () => {
    const vol5FigureKeys = [
      'vol5_winols_3d_map_anatomy',
      'vol5_fig01_binary_hex_endian',
      'vol5_fig02_3d_map_factor_offset',
      'vol5_fig03_winols_text_2d_3d_real',
      'vol5_fig04_damos_a2l_parameter_tree_real',
      'vol5_fig05_tnm_ecu_kit_2d_3d_real',
      'vol5_fig06_siemens_fce6_rosetta_stone',
      'vol5_fig07_ecm_titanium_vs_winols_real',
      'vol5_fig08_8zones_ignition_advance_map',
      'vol5_fig09_speed_density_vs_torque_based',
      'vol5_fig10_draper_knock_egt_bts_model',
    ];

    for (const key of vol5FigureKeys) {
      const asset = ENCYCLOPEDIA_FIGURE_ASSETS[key];
      assert.ok(asset, `Asset ${key} must be registered in ENCYCLOPEDIA_FIGURE_ASSETS`);
      assert.ok(asset.src, `Asset ${key} must have a src URL`);
      const diskPath = path.resolve(process.cwd(), 'public', asset.src.replace(/^\//, ''));
      assert.ok(
        fs.existsSync(diskPath),
        `Asset file must exist on disk at ${diskPath}`
      );
      const stat = fs.statSync(diskPath);
      assert.ok(
        stat.size > 10 * 1024,
        `Asset ${key} (${diskPath}) must be > 10KB (actual: ${stat.size} bytes)`
      );
    }
  });

  it('ingests all official encyclopedia content and verifies Volume 5 20-chapter structure', async () => {
    await ensureAllOfficialEncyclopediaIngested();

    const [volumes, chapters, units] = await Promise.all([
      listMasterVolumes(),
      listMasterChapters(),
      listMasterKnowledgeUnits(),
    ]);

    const vol5 = volumes.find((v) => v.id === VOL_05_ADVANCED_REMAP_ID);
    assert.ok(vol5, 'Volume 5 (vol-ref-05-advanced-remap-winols) must exist in repository');

    const vol5Chapters = chapters.filter((c) => c.volumeId === VOL_05_ADVANCED_REMAP_ID);
    assert.equal(
      vol5Chapters.length,
      20,
      `Volume 5 must have exactly 20 canonical chapters (actual: ${vol5Chapters.length})`
    );

    const expectedChapterIds = [
      'ch-s5a-remap-philosophy-stages',
      'ch-s5a-static-checklist-mux-immo',
      'ch-s5a-ecu-binary-hex-endian',
      'ch-remap-04',
      'ch-remap-05',
      'ch-remap-06',
      'ch-remap-07',
      'ch-remap-08',
      'vol-ref-05-advanced-remap-winols-ch-1',
      'ch-s5b-winols-setup-chinese-bosch',
      'ch-s5b-manual-map-axis-factor',
      'ch-s5b-damos-a2l-lookalike-lock',
      'ch-bakhsh-00-roadmap-audit',
      'ch-bakhsh-l01',
      'ch-bakhsh-l02',
      'ch-s4-workshop-winols-10lessons',
      'vol-ref-05-advanced-remap-winols-ch-2',
      'ch-nb5-winols-8zones-torque',
      'ch-adv-03-knock-lspi-draper',
      'ch-adv-04-egt-bts-heatsoak',
    ];

    for (let i = 0; i < expectedChapterIds.length; i++) {
      const cid = expectedChapterIds[i];
      const found = vol5Chapters.find((c) => c.id === cid);
      assert.ok(found, `Chapter ${cid} must exist in Volume 5`);
      assert.equal(found.orderIndex, i + 1, `Chapter ${cid} must have orderIndex ${i + 1}`);
    }

    // Verify active units and total words of Volume 5
    const vol5Units = units.filter(
      (u) =>
        u.volumeId === VOL_05_ADVANCED_REMAP_ID &&
        u.lifecycleStatus === 'active' &&
        u.verificationStatus !== 'rejected'
    );
    assert.ok(vol5Units.length > 0, 'Volume 5 must have active knowledge units');

    const totalWords = vol5Units.reduce((acc, u) => acc + (u.wordCount || 0), 0);
    const baseline = 88810;
    console.log(`[Volume 5 Audit] Total Word Count: ${totalWords.toLocaleString()} (Baseline: ${baseline.toLocaleString()})`);

    assert.ok(
      totalWords > baseline,
      `Volume 5 total words (${totalWords}) must strictly exceed baseline (${baseline})`
    );

    // Concatenate full Volume 5 text for deep content & term verification
    const fullVol5Text = vol5Units.map((u) => u.cleanText).join('\n\n');

    // 1. Verify Author Attribution
    assert.ok(
      fullVol5Text.includes('hossein.roosta.90@gmail.com'),
      'Author email hossein.roosta.90@gmail.com must be attributed'
    );
    assert.ok(
      fullVol5Text.includes('حسین روستا') || fullVol5Text.includes('Hossein Roosta'),
      'Author Hossein Roosta must be named'
    );

    // 2. Verify Worked Examples
    // Worked Example 1: 3000 RPM -> 0B B8 -> HiLo vs LoHi
    assert.ok(fullVol5Text.includes('3000') && fullVol5Text.includes('0B B8'), 'Worked example 3000 RPM to 0B B8 must be present');
    assert.ok(fullVol5Text.includes('HiLo') && fullVol5Text.includes('LoHi'), 'HiLo vs LoHi must be explained');

    // Worked Example 2: Factor 0.75, Offset -22.5, Raw 100 -> +52.5, Raw 20 -> -7.5
    assert.ok(fullVol5Text.includes('0.75') && fullVol5Text.includes('-22.5'), 'Factor 0.75 and Offset -22.5 must be present');
    assert.ok(fullVol5Text.includes('52.5') || fullVol5Text.includes('+52.5'), 'Raw 100 yielding 52.5 deg must be present');
    assert.ok(fullVol5Text.includes('-7.5'), 'Raw 20 yielding -7.5 deg must be present');

    // Worked Example 3: Draper knock resonance for TU5 (78.5 mm -> ~7.3 kHz)
    assert.ok(fullVol5Text.includes('78.5') || fullVol5Text.includes('0.0785'), 'TU5 bore 78.5 mm must be present');
    assert.ok(fullVol5Text.includes('7.3') || fullVol5Text.includes('7.4') || fullVol5Text.includes('7316') || fullVol5Text.includes('7465'), 'Calculated frequency ~7.3-7.5 kHz must be present');

    // 3. Verify Key Concepts & Terms
    const mandatoryTerms = [
      'Remap Gap',
      'Stage 1',
      'Stage 2',
      'Stage 3',
      'Speed-Density',
      'Torque-Based',
      'KFPED',
      'KFMIOP',
      'LDRXN',
      'LAMFA',
      'KFZW',
      'KFLBTS',
      'KFZWBTS',
      'wkr',
      'wkra',
      'FCE6',
      'NOREAD',
      'A2L',
      'DAMOS',
      'EGT Observer',
    ];

    for (const term of mandatoryTerms) {
      assert.ok(
        fullVol5Text.includes(term),
        `Mandatory technical concept "${term}" must be present in Volume 5 text`
      );
    }

    // 4. Verify WinOLS Shortcuts
    assert.ok(fullVol5Text.includes('Shift + F') || fullVol5Text.includes('Shift+F'), 'Shortcut Shift+F must be present');
    assert.ok(fullVol5Text.includes('Ctrl + K') || fullVol5Text.includes('Ctrl+K'), 'Shortcut Ctrl+K must be present');

    // 5. Verify Checklists & Self-Assessment Quizzes
    assert.ok(fullVol5Text.includes('چک‌لیست ۱۱گانه') || fullVol5Text.includes('چک‌لیست ۱۱ گانه'), '11-item pre-remap health checklist must be present');
    assert.ok(fullVol5Text.includes('خودآزمایی تسلط بخش ۱') || fullVol5Text.includes('فصول ۱ و ۲'), 'Part 1 quiz must be present');
    assert.ok(fullVol5Text.includes('خودآزمایی تسلط بخش ۲') || fullVol5Text.includes('فصول ۳ تا ۸'), 'Part 2 quiz must be present');
    assert.ok(fullVol5Text.includes('خودآزمایی تسلط بخش ۳') || fullVol5Text.includes('فصول ۹ تا ۱۶'), 'Part 3 quiz must be present');
    assert.ok(fullVol5Text.includes('خودآزمایی تسلط بخش ۴') || fullVol5Text.includes('فصول ۱۷ تا ۲۰'), 'Part 4 quiz must be present');

    // 6. Verify Figures Are Linked Inline
    assert.ok(fullVol5Text.includes('vol5_winols_3d_map_anatomy.jpg'), 'Figure 5-0 must be linked');
    assert.ok(fullVol5Text.includes('vol5_fig01_binary_hex_endian.png'), 'Figure 5-1 must be linked');
    assert.ok(fullVol5Text.includes('vol5_fig02_3d_map_factor_offset.png'), 'Figure 5-2 must be linked');
    assert.ok(fullVol5Text.includes('vol5_fig03_winols_text_2d_3d_real.png'), 'Figure 5-3 must be linked');
    assert.ok(fullVol5Text.includes('vol5_fig04_damos_a2l_parameter_tree_real.png'), 'Figure 5-4 must be linked');
    assert.ok(fullVol5Text.includes('vol5_fig05_tnm_ecu_kit_2d_3d_real.png'), 'Figure 5-5 must be linked');
    assert.ok(fullVol5Text.includes('vol5_fig06_siemens_fce6_rosetta_stone.png'), 'Figure 5-6 must be linked');
    assert.ok(fullVol5Text.includes('vol5_fig07_ecm_titanium_vs_winols_real.png'), 'Figure 5-7 must be linked');
    assert.ok(fullVol5Text.includes('vol5_fig08_8zones_ignition_advance_map.png'), 'Figure 5-8 must be linked');
    assert.ok(fullVol5Text.includes('vol5_fig09_speed_density_vs_torque_based.png'), 'Figure 5-9 must be linked');
    assert.ok(fullVol5Text.includes('vol5_fig10_draper_knock_egt_bts_model.png'), 'Figure 5-10 must be linked');
  });
});
