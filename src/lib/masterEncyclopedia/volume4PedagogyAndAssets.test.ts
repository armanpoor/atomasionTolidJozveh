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
import {
  VOL4_UNIFIED_HISTORY_CHAPTER_IDS,
} from './canonicalMatrixRedirect.ts';
import { VOL_04_ECU_FUNDAMENTALS_ID } from './notebook20LessonsPart1Shared.ts';
import { ENCYCLOPEDIA_FIGURE_ASSETS } from './remapAndProgrammersVisuals.ts';

describe('Volume 4 (ECU Fundamentals): 26-Chapter Pedagogical & Zero-Loss Asset Audit', () => {
  it('verifies all 11 visual assets (6 real photos + 5 diagrams) exist on disk (> 10KB)', () => {
    const vol4FigureKeys = [
      'ecu_pcb_flash_macro',
      'bench_bdm_psu_setup',
      'pcmflash_sm2_powerbox',
      'tnm_programmer_zif_kit',
      'xhorse_multiprog_adapters',
      'smd_hotair_burnt_ecu',
      'vol4_fig02_ecu_internal_memory_map',
      'vol4_fig03_5_access_methods',
      'vol4_fig05_bench_powerbox_wiring_gpt',
      'vol4_fig09_brick_recovery_flowchart',
      'vol4_fig10_psu_current_triage_brick',
    ];

    for (const key of vol4FigureKeys) {
      const asset = ENCYCLOPEDIA_FIGURE_ASSETS[key];
      assert.ok(asset, `Asset ${key} must be registered in ENCYCLOPEDIA_FIGURE_ASSETS`);
      assert.ok(asset.src, `Asset ${key} should have a src URL`);
      const diskPath = path.resolve(process.cwd(), 'public', asset.src.replace(/^\//, ''));
      assert.ok(
        fs.existsSync(diskPath),
        `Asset file must exist on disk at ${diskPath}`
      );
      const stat = fs.statSync(diskPath);
      assert.ok(
        stat.size > 10 * 1024,
        `Asset ${asset.id} (${diskPath}) must be > 10KB (actual: ${stat.size} bytes)`
      );
    }
  });

  it('ingests all official encyclopedia content and verifies Volume 4 structure', async () => {
    await ensureAllOfficialEncyclopediaIngested();

    const [volumes, chapters, units] = await Promise.all([
      listMasterVolumes(),
      listMasterChapters(),
      listMasterKnowledgeUnits(),
    ]);

    const vol4 = volumes.find((v) => v.id === VOL_04_ECU_FUNDAMENTALS_ID);
    assert.ok(vol4, 'Volume 4 (vol-ref-04-ecu-fundamentals) must exist in repository');

    const vol4Chapters = chapters.filter((c) => c.volumeId === VOL_04_ECU_FUNDAMENTALS_ID);
    assert.equal(
      vol4Chapters.length,
      26,
      `Volume 4 must have exactly 26 canonical chapters (actual: ${vol4Chapters.length})`
    );

    // Verify presence of all 4 groups of Volume 4 chapters:
    // Group 1: 2 Starter Chapters
    assert.ok(vol4Chapters.some((c) => c.id === 'vol-ref-04-ecu-fundamentals-ch-1'));
    assert.ok(vol4Chapters.some((c) => c.id === 'vol-ref-04-ecu-fundamentals-ch-2'));

    // Group 2: 6 Unified Lineage Chapters
    assert.ok(vol4Chapters.some((c) => c.id === VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH1_ECU_HW_AND_TIMELINE));
    assert.ok(vol4Chapters.some((c) => c.id === VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH2_SAGEM_VALEO));
    assert.ok(vol4Chapters.some((c) => c.id === VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH3_BOSCH_LINEAGE));
    assert.ok(vol4Chapters.some((c) => c.id === VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH4_SIEMENS_CROUSE_CNG));
    assert.ok(vol4Chapters.some((c) => c.id === VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH5_MODERN_IRAN_CHINA_DELPHI));
    assert.ok(vol4Chapters.some((c) => c.id === VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH6_IMMO_AND_BRICK_RECOVERY));

    // Group 3: 1 Label / Delta Chapter
    assert.ok(vol4Chapters.some((c) => c.id === 'ch-s5a-label-ipco-bosch-aecs-delta'));

    // Group 4: 17 Programmer Lessons (ch-prog-l01 to ch-prog-l17)
    for (let i = 1; i <= 17; i++) {
      const progId = `ch-prog-l${String(i).padStart(2, '0')}`;
      assert.ok(
        vol4Chapters.some((c) => c.id === progId),
        `Programmer lesson ${progId} must exist in Volume 4`
      );
    }

    // Verify active units and total words of Volume 4
    const vol4Units = units.filter(
      (u) =>
        u.volumeId === VOL_04_ECU_FUNDAMENTALS_ID &&
        u.lifecycleStatus === 'active' &&
        u.verificationStatus !== 'rejected'
    );
    assert.ok(vol4Units.length > 0, 'Volume 4 must have active knowledge units');

    const totalWords = vol4Units.reduce((acc, u) => acc + (u.wordCount || 0), 0);
    const baseline = 159326;
    console.log(`[Volume 4 Audit] Total Word Count: ${totalWords.toLocaleString()} (Baseline: ${baseline.toLocaleString()})`);

    assert.ok(
      totalWords > baseline,
      `Volume 4 total words (${totalWords}) must strictly exceed baseline (${baseline})`
    );

    // Concatenate full Volume 4 text for deep content & term verification
    const fullVol4Text = vol4Units.map((u) => u.cleanText).join('\n\n');

    // 1. Verify Author Attribution
    assert.ok(
      fullVol4Text.includes('hossein.roosta.90@gmail.com'),
      'Author email hossein.roosta.90@gmail.com must be attributed'
    );
    assert.ok(
      fullVol4Text.includes('حسین روستا') || fullVol4Text.includes('Hossein Roosta'),
      'Author Hossein Roosta must be named'
    );

    // 2. Verify Key Hidden Terms from 117-Term Glossary
    const mandatoryTerms = [
      'PCB',
      'SMD',
      'MCU',
      'Flash',
      'EEPROM',
      'RAM',
      'TriCore',
      'CLK',
      'CAN',
      'BDM',
      'JTAG',
      'Boot',
      'Bench',
      'PSU',
      'Current Limit',
      'ESD',
      'Checksum',
      'CRC',
      'TPROT',
      'SGW',
      'ZIF',
      'ISP',
      'SOIC8',
      'TSOP48',
      'J2534',
      'SM2 Pro',
      'PowerBox',
      'Immo-Off',
      'Virgin',
      'Brick',
      'ASW',
    ];

    for (const term of mandatoryTerms) {
      assert.ok(
        fullVol4Text.includes(term),
        `Mandatory technical term "${term}" must be present and defined in Volume 4 text`
      );
    }

    // 3. Verify Hardware Safety Warnings
    assert.ok(fullVol4Text.includes('1kΩ') || fullVol4Text.includes('۱ کیلو') || fullVol4Text.includes('1000 اهم'), 'Boot pin protection resistor warning must be present');
    assert.ok(fullVol4Text.includes('12.5V') || fullVol4Text.includes('12.8V') || fullVol4Text.includes('13.0V') || fullVol4Text.includes('13.5V'), 'PSU voltage operating range must be present');
    assert.ok(fullVol4Text.includes('ESD') || fullVol4Text.includes('آنتی‌استاتیک'), 'ESD protection guideline must be present');
    assert.ok(fullVol4Text.includes('پین ۱') || fullVol4Text.includes('Pin 1'), 'IC Pin 1 orientation warning must be present');
    assert.ok(fullVol4Text.includes('بکاپ کامل') || fullVol4Text.includes('Full Backup'), 'Full Backup golden rule must be present');

    // 4. Verify Bridges to Volume 5 (.bin, WinOLS, Checksum, TPROT)
    assert.ok(fullVol4Text.includes('.bin') || fullVol4Text.includes('دامپ باینری'), 'Bridge to Volume 5 (.bin) must be present');
    assert.ok(fullVol4Text.includes('WinOLS'), 'WinOLS calibration bridge must be present');
    assert.ok(fullVol4Text.includes('TPROT'), 'TPROT security bridge must be present');

    // 5. Verify Bridges to Volumes 6–8 (TCU, SRS Crash Data, BCM/BSI, BMS/VCU)
    assert.ok(fullVol4Text.includes('TCU') || fullVol4Text.includes('گیربکس'), 'Bridge to Volume 6 (TCU) must be present');
    assert.ok(fullVol4Text.includes('Crash Data') || fullVol4Text.includes('ایربگ'), 'Bridge to Volume 7 (SRS Crash Data) must be present');
    assert.ok(fullVol4Text.includes('BCM') || fullVol4Text.includes('BSI'), 'Bridge to Volume 7 (BCM/BSI) must be present');
    assert.ok(fullVol4Text.includes('BMS') || fullVol4Text.includes('VCU') || fullVol4Text.includes('برقی'), 'Bridge to Volume 8 (BMS/VCU) must be present');

    // 6. Verify Figures Are Linked Inline
    assert.ok(fullVol4Text.includes('vol4_fig02_ecu_internal_memory_map.png'), 'Figure 4-2 must be linked');
    assert.ok(fullVol4Text.includes('vol4_fig03_5_access_methods.png'), 'Figure 4-3/4-7 must be linked');
    assert.ok(fullVol4Text.includes('vol4_fig05_bench_powerbox_wiring_gpt.png'), 'Figure 4-5 must be linked');
    assert.ok(fullVol4Text.includes('vol4_fig09_brick_recovery_flowchart.png'), 'Figure 4-9 must be linked');
    assert.ok(fullVol4Text.includes('vol4_fig10_psu_current_triage_brick.png'), 'Figure 4-10/4-11 must be linked');
    assert.ok(fullVol4Text.includes('ecu_pcb_flash_macro.jpg'), 'Real photo ecu_pcb_flash_macro must be linked');
    assert.ok(fullVol4Text.includes('bench_bdm_psu_setup.jpg'), 'Real photo bench_bdm_psu_setup must be linked');
    assert.ok(fullVol4Text.includes('pcmflash_sm2_powerbox.jpg'), 'Real photo pcmflash_sm2_powerbox must be linked');
    assert.ok(fullVol4Text.includes('tnm_programmer_zif_kit.jpg'), 'Real photo tnm_programmer_zif_kit must be linked');
    assert.ok(fullVol4Text.includes('smd_hotair_burnt_ecu.jpg'), 'Real photo smd_hotair_burnt_ecu must be linked');
    assert.ok(fullVol4Text.includes('xhorse_multiprog_adapters.jpg'), 'Real photo xhorse_multiprog_adapters must be linked');

    // 7. Verify Zero Loss of Critical ECU codes and pinouts
    const criticalEcuCodes = ['ME7.4.4', 'ME17.9.71', 'S2000', 'J34', 'SIM2K', 'CGE', 'CBAR', 'AECS', 'MT22'];
    for (const code of criticalEcuCodes) {
      assert.ok(
        fullVol4Text.includes(code),
        `Critical ECU family code ${code} must be preserved in Volume 4`
      );
    }
  });
});
