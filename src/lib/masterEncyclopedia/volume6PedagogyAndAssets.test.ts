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
import { ENCYCLOPEDIA_FIGURE_ASSETS } from './remapAndProgrammersVisuals.ts';

const VOL_06_ID = 'vol-ref-06-transmission-chassis-ev';

describe('Volume 6 (Transmission AT/CVT/DCT & Chassis ABS/ESP/EPB/EPS): 5-Chapter Pedagogical, Zero-Loss & Asset Audit', () => {
  it('verifies all 11 visual assets (1 preserved + 10 educational diagrams/photos) exist on disk (> 10KB)', () => {
    const vol6FigureKeys = [
      'vol6_transmission_al4_esp',
      'vol6_fig01_at_cvt_dct_comparison',
      'vol6_fig02_torque_converter_cutaway',
      'vol6_fig03_al4_valve_body_solenoids',
      'vol6_fig04_at_hydraulic_circuit_slip',
      'vol6_fig05_cvt_pulleys_pushbelt_real',
      'vol6_fig06_dct_mechatronic_cutaway',
      'vol6_fig07_esp_understeer_oversteer',
      'vol6_fig08_abs_esp_hcu_real',
      'vol6_fig09_eps_sas_adas_bridge',
      'vol6_fig10_epb_caliper_service_mode',
    ];

    for (const key of vol6FigureKeys) {
      const asset = ENCYCLOPEDIA_FIGURE_ASSETS[key];
      assert.ok(asset, `Asset ${key} must be registered in ENCYCLOPEDIA_FIGURE_ASSETS`);
      assert.ok(asset.src, `Asset ${key} must have a src URL`);
      const diskPath = path.resolve(process.cwd(), 'public', asset.src.replace(/^\//, ''));
      assert.ok(fs.existsSync(diskPath), `Asset file must exist on disk at ${diskPath}`);
      const stat = fs.statSync(diskPath);
      assert.ok(
        stat.size > 10 * 1024,
        `Asset ${key} (${diskPath}) must be > 10KB (actual: ${stat.size} bytes)`
      );
    }
  });

  it('ingests all official encyclopedia content and verifies Volume 6 5-chapter structure, depth targets, zero-loss TCU data, and bridges', async () => {
    await ensureAllOfficialEncyclopediaIngested();

    const [volumes, chapters, units] = await Promise.all([
      listMasterVolumes(),
      listMasterChapters(),
      listMasterKnowledgeUnits(),
    ]);

    // 1. Canonical Volume ID stability
    const vol6 = volumes.find((v) => v.id === VOL_06_ID);
    assert.ok(vol6, `Volume 6 (${VOL_06_ID}) must exist in repository without ID renaming`);

    // 2. Strict 5-chapter structure & scope boundary (no Hybrid/EV specialist chapters inside Vol 6)
    const vol6Chapters = chapters
      .filter((c) => c.volumeId === VOL_06_ID)
      .sort((a, b) => a.orderIndex - b.orderIndex);

    assert.equal(
      vol6Chapters.length,
      5,
      `Volume 6 must have exactly 5 canonical chapters (actual: ${vol6Chapters.length})`
    );

    const expectedChapterIds = [
      'vol-ref-06-transmission-chassis-ev-ch-1',
      'vol-ref-06-transmission-chassis-ev-ch-troubleshoot',
      'vol-ref-06-transmission-chassis-ev-ch-chassis',
      'ch-ecu14-l12',
      'ch-ecu14-l13',
    ];

    for (let i = 0; i < expectedChapterIds.length; i++) {
      const cid = expectedChapterIds[i];
      const found = vol6Chapters.find((c) => c.id === cid);
      assert.ok(found, `Chapter ${cid} must exist in Volume 6`);
      assert.equal(found.orderIndex, i + 1, `Chapter ${cid} must have orderIndex ${i + 1}`);
    }

    assert.ok(
      !vol6Chapters.some(
        (c) =>
          c.id === 'vol-ref-06-transmission-chassis-ev-ch-2' ||
          c.id === 'ch-ecu14-l14'
      ),
      'Hybrid/EV specialist chapters must remain in Volume 8, not Volume 6'
    );

    // 3. Active units & word-count expansion targets
    const vol6Units = units.filter(
      (u) =>
        u.volumeId === VOL_06_ID &&
        u.lifecycleStatus === 'active' &&
        u.verificationStatus !== 'rejected'
    );
    assert.ok(vol6Units.length >= 5, 'Volume 6 must have at least 5 active knowledge units');

    const chapterWords = new Map<string, number>();
    for (const u of vol6Units) {
      chapterWords.set(u.chapterId, (chapterWords.get(u.chapterId) || 0) + (u.wordCount || 0));
    }

    const ch1Words = chapterWords.get('vol-ref-06-transmission-chassis-ev-ch-1') || 0;
    const ch2Words = chapterWords.get('vol-ref-06-transmission-chassis-ev-ch-troubleshoot') || 0;
    const ch3Words = chapterWords.get('vol-ref-06-transmission-chassis-ev-ch-chassis') || 0;
    const ch4Words = chapterWords.get('ch-ecu14-l12') || 0;
    const ch5Words = chapterWords.get('ch-ecu14-l13') || 0;
    const totalWords = vol6Units.reduce((acc, u) => acc + (u.wordCount || 0), 0);

    console.log(
      `[Volume 6 Audit] Ch1=${ch1Words}, Ch2=${ch2Words}, Ch3=${ch3Words}, Ch4=${ch4Words}, Ch5=${ch5Words}, Total=${totalWords}`
    );

    assert.ok(ch1Words >= 3200, `Ch 1 must be >= 3,200 words (actual: ${ch1Words})`);
    assert.ok(ch2Words >= 3200, `Ch 2 must be >= 3,200 words (actual: ${ch2Words})`);
    assert.ok(ch3Words >= 3500, `Ch 3 must be >= 3,500 words (actual: ${ch3Words})`);
    assert.ok(ch4Words >= 3500, `Ch 4 (AT/CVT TCU) must be >= 3,500 words (actual: ${ch4Words})`);
    assert.ok(ch5Words >= 3200, `Ch 5 (DCT TCU) must be >= 3,200 words (actual: ${ch5Words})`);
    assert.ok(totalWords >= 16000, `Total Volume 6 must be >= 16,000 words (actual: ${totalWords})`);

    // 4. Author attribution (stored inside technicalMetadataJson)
    for (const u of vol6Units) {
      const meta = (u.technicalMetadataJson || {}) as Record<string, unknown>;
      assert.equal(
        meta.contributorEmail,
        'hossein.roosta.90@gmail.com',
        `Unit ${u.id} must have author email hossein.roosta.90@gmail.com in technicalMetadataJson`
      );
      assert.equal(
        meta.submittedByRole,
        'owner',
        `Unit ${u.id} must have submittedByRole owner in technicalMetadataJson`
      );
    }

    const fullVol6Text = vol6Units.map((u) => u.cleanText).join('\n\n');
    assert.ok(
      fullVol6Text.includes('حسین روستا') && fullVol6Text.includes('hossein.roosta.90@gmail.com'),
      'Author Hossein Roosta and email must be attributed in Volume 6 text'
    );

    // 5. Worked numerical examples & zero-knowledge concepts (Ch 1)
    assert.ok(
      fullVol6Text.includes('150') &&
        fullVol6Text.includes('3.5') &&
        fullVol6Text.includes('4.0') &&
        (fullVol6Text.includes('2100') || fullVol6Text.includes('۲۱۰۰')),
      'Worked gear ratio torque multiplication example (150 x 3.5 x 4.0 = 2100 Nm) must be present'
    );
    assert.ok(
      fullVol6Text.includes('Direct Drive') && fullVol6Text.includes('1:1'),
      'Direct Drive (1:1) must be explained'
    );
    assert.ok(
      fullVol6Text.includes('Impeller') &&
        fullVol6Text.includes('Turbine') &&
        fullVol6Text.includes('Stator') &&
        fullVol6Text.includes('TCC'),
      'Torque Converter core components (Impeller, Turbine, Stator, TCC) must be explained'
    );
    assert.ok(
      fullVol6Text.includes('Sun') &&
        fullVol6Text.includes('Planet') &&
        fullVol6Text.includes('Ring') &&
        fullVol6Text.includes('Valve Body'),
      'Planetary Gearset (Sun, Planet, Ring) and Valve Body must be explained'
    );

    // 6. Clinical AL4/DP0, CVT, DCT troubleshooting & Volume 9 Dyno Bridge (Ch 2)
    const ch2MandatoryTerms = [
      'P0741',
      'EVM',
      'EVLU',
      'LT 71141',
      '9 Nm',
      'Limp Mode',
      'Flare',
      'Kiss-Point',
      'Drivetrain Loss',
      'BHP',
      'WHP',
    ];
    for (const term of ch2MandatoryTerms) {
      assert.ok(
        fullVol6Text.includes(term),
        `Mandatory troubleshooting / dyno term "${term}" must be present in Volume 6`
      );
    }

    // 7. Chassis dynamics, EPB Service Mode safety, EPS/SAS, ADAS & EV bridges (Ch 3)
    const ch3MandatoryTerms = [
      'ABS',
      'EBD',
      'TCS',
      'ESP',
      'HCU',
      'Understeer',
      'Oversteer',
      'Yaw Rate',
      'EPB',
      'Service Mode',
      'EPS',
      'SAS',
      'AEB',
      'LKA',
      'e-CVT',
      'DHT',
    ];
    for (const term of ch3MandatoryTerms) {
      assert.ok(
        fullVol6Text.includes(term),
        `Mandatory chassis / bridge term "${term}" must be present in Volume 6`
      );
    }

    // 8. Zero-Loss Preservation of Chapters 4 & 5 TCU Genealogy
    const tcuZeroLossTerms = [
      'TA2000',
      'DAE 6AT',
      'Aisin',
      'Punch',
      'Wanliyang',
      '6DCT250',
      '7DCT300',
      'DF727',
      'DF733',
      '7DCT380',
    ];
    for (const term of tcuZeroLossTerms) {
      assert.ok(
        fullVol6Text.includes(term),
        `Zero-loss TCU genealogy family "${term}" must be preserved in Volume 6`
      );
    }

    // 9. All 11 figures linked inline AND attached in technicalMetadataJson.figureAssets
    const expectedFilenames = [
      'vol6_transmission_al4_esp.jpg',
      'vol6_fig01_at_cvt_dct_comparison.png',
      'vol6_fig02_torque_converter_cutaway.jpg',
      'vol6_fig03_al4_valve_body_solenoids.jpg',
      'vol6_fig04_at_hydraulic_circuit_slip.png',
      'vol6_fig05_cvt_pulleys_pushbelt_real.jpg',
      'vol6_fig06_dct_mechatronic_cutaway.jpg',
      'vol6_fig07_esp_understeer_oversteer.png',
      'vol6_fig08_abs_esp_hcu_real.jpg',
      'vol6_fig09_eps_sas_adas_bridge.png',
      'vol6_fig10_epb_caliper_service_mode.png',
    ];
    const allAttachedSrcs = new Set(
      vol6Units.flatMap((u) => {
        const meta = (u.technicalMetadataJson || {}) as Record<string, unknown>;
        const figs = Array.isArray(meta.figureAssets)
          ? (meta.figureAssets as Array<{ src?: string }>)
          : [];
        return figs.map((f) => f.src || '');
      })
    );
    for (const filename of expectedFilenames) {
      assert.ok(
        fullVol6Text.includes(filename),
        `Figure "${filename}" must be linked inline in Volume 6 Markdown`
      );
      assert.ok(
        Array.from(allAttachedSrcs).some((src) => src.endsWith(filename)),
        `Figure "${filename}" must be registered in figureAssets of an active Volume 6 unit`
      );
    }

    // 10. Self-assessment quizzes (3 Q&As each) across all 5 chapters & zero lazy phrases
    for (const cid of expectedChapterIds) {
      const chText = vol6Units
        .filter((u) => u.chapterId === cid)
        .map((u) => u.cleanText)
        .join('\n\n');
      assert.ok(
        chText.includes('خودارزیابی') &&
          chText.includes('پرسش ۱') &&
          chText.includes('پرسش ۲') &&
          chText.includes('پرسش ۳'),
        `Chapter ${cid} must include end-of-chapter self-assessment section with 3 Q&As`
      );
    }

    const lazyPhrases = ['و غیره', 'الی آخر', 'و امثالهم', 'به همین ترتیب', 'etc.'];
    for (const phrase of lazyPhrases) {
      assert.ok(
        !fullVol6Text.includes(phrase),
        `Lazy phrase "${phrase}" must not appear in Volume 6`
      );
    }
  });
});
