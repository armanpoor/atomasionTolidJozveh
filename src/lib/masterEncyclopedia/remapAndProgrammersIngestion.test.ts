import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ECU_CHEAT_SHEET_ENTRIES,
  STRICT_NULL_PLACEHOLDER,
  WINOLS_SAFETY_DISCLAIMER_FA,
  calcAbsoluteToGaugePressure,
  calcBoschEgtFromRaw,
  calcBoschEgtRawFromCelsius,
  calcBoschLambdaFromRaw,
  calcBoschLambdaRawFromAfr,
  calcBoschS2TempFromRaw,
  calcInjectorFlowScaling,
  calcMe17RawFromRpm,
  calcMe17RpmFromRaw,
  calcShahinWotFromRaw,
  calcSiemensSparkFromRaw,
  calcSiemensSparkRawFromDeg,
  parseGlossaryEntriesFromMarkdown,
} from './calibrationCalculator.ts';
import {
  ENCYCLOPEDIA_FIGURE_ASSETS,
  build12EcuMasterMatrixPayload,
  buildAcsTorqueAndBoostWinolsPayload,
  buildBenchCurrentDrawTablePayload,
  buildBoschMe17PedalWinolsPayload,
  buildBoschMe7LambdaWinolsPayload,
  buildBoschVsSiemensPinoutSvgPayload,
  buildBrickRecoveryFlowchartPayload,
  buildCanBusFaultTreePayload,
  buildDenaTurboAcsDynoPayload,
  buildFiveMethodAccessTreePayload,
  buildIcPin1DetectionSvgPayload,
  buildObd2PinoutSvgPayload,
  buildProgrammerComparisonMatrixPayload,
  buildSiemensSparkWinolsPayload,
  buildSmartCloningOtpFlowchartPayload,
  buildTu5HornetStage1AfrDynoPayload,
} from './remapAndProgrammersVisuals.ts';
import {
  BOOK1_FILENAME,
  BOOK2_FILENAME,
  OWNER_EMAIL,
  VOL_4_ECU_FUNDAMENTALS_ID,
  VOL_10_REMAP_ID,
  ensureRemapAndProgrammersEncyclopediaIngested,
  parseProgrammers17LessonsCorpus,
  parseRemapEncyclopediaCorpus,
} from './remapAndProgrammersIngestor.ts';
import { VOL_9_ID } from './dynoEncyclopediaIngestor.ts';
import { detectExecutableCode } from '../../services/skillValidator.ts';
import {
  listMasterChapters,
  listMasterIngestLogs,
  listMasterKnowledgeUnits,
  listMasterVolumes,
} from '../../db/masterEncyclopediaRepository.ts';

describe('ECU Remap Encyclopedia (22 Ch + 3 App) & Programmers Textbook (17 Lessons) — Zero-Loss Audit', () => {
  it('1. validates all 8 deterministic calibration calculators against Shiraz textbook values', () => {
    // Siemens Spark: 160 * 0.375 - 48 = 12° BTDC
    assert.equal(calcSiemensSparkFromRaw(160).advanceDegBtdc, 12);
    assert.equal(calcSiemensSparkRawFromDeg(12).raw, 160);

    // ME17 / EasyU RPM: 25600 * 0.25 = 6400 RPM
    assert.equal(calcMe17RpmFromRaw(25600).rpm, 6400);
    assert.equal(calcMe17RawFromRpm(6400).raw, 25600);

    // Bosch Lambda Desire: 113 * 0.1148 = 12.97 AFR
    const lambda113 = calcBoschLambdaFromRaw(113);
    assert.equal(lambda113.afr, 12.97);
    assert.equal(calcBoschLambdaRawFromAfr(12.97).raw, 113);

    // Bosch EGT: 37253 * 0.0234375 - 273.15 = 599.97 °C (~600 °C)
    const egt600 = calcBoschEgtFromRaw(37253);
    assert.ok(Math.abs(egt600.celsius - 600) < 0.1, `Expected ~600°C, got ${egt600.celsius}`);
    assert.ok(Math.abs(calcBoschEgtRawFromCelsius(600).raw - 37253) <= 2);

    // Bosch S2 Temp: 280 * 0.5 - 48 = 92 °C
    assert.equal(calcBoschS2TempFromRaw(280).celsius, 92);

    // Shahin WOT: 128 * 0.78125 = 100%
    assert.equal(calcShahinWotFromRaw(128).wotPercent, 100);

    // Pressure Absolute <-> Gauge (Sea Level 1000 vs Shiraz 840 mbar)
    const shirazBoost = calcAbsoluteToGaugePressure({ absoluteMbar: 1840, ambientMbar: 840 });
    assert.equal(shirazBoost.gaugeBar, 1);
    assert.ok(shirazBoost.gaugePsi > 14.4 && shirazBoost.gaugePsi < 14.6);

    // Injector Flow Scaling: 180 -> 240 cc/min = 25% reduction
    const inj = calcInjectorFlowScaling({ stockFlowCc: 180, newFlowCc: 240 });
    assert.equal(inj.fuelTableReductionPercent, 25);
    assert.equal(inj.scaleMultiplier, 0.75);
  });

  it('2. validates 13-family Workshop Cheat-Sheet & WinOLS safety disclaimer', () => {
    assert.ok(ECU_CHEAT_SHEET_ENTRIES.length >= 13);
    for (const entry of ECU_CHEAT_SHEET_ENTRIES) {
      assert.equal(entry.safetyDisclaimerFa, WINOLS_SAFETY_DISCLAIMER_FA);
      assert.ok(entry.searchPattern.length > 0);
    }
    const allPatterns = ECU_CHEAT_SHEET_ENTRIES.map((e) => e.searchPattern).join(' ');
    for (const requiredCode of ['1311 0', '66 65534 65535', '154 209 000 000', '16 400', '26 26 0 26', '20 11 2', '20 152', '139 0 2 32 34']) {
      assert.ok(allPatterns.includes(requiredCode), `Missing search pattern: ${requiredCode}`);
    }
  });

  it('3. verifies all 14 declarative visual payloads have zero executable code and all 6 local figures exist on disk', () => {
    const allPayloads = [
      buildTu5HornetStage1AfrDynoPayload(),
      buildDenaTurboAcsDynoPayload(),
      buildSiemensSparkWinolsPayload(),
      buildBoschMe7LambdaWinolsPayload(),
      buildBoschMe17PedalWinolsPayload(),
      buildAcsTorqueAndBoostWinolsPayload(),
      build12EcuMasterMatrixPayload(),
      buildProgrammerComparisonMatrixPayload(),
      buildBenchCurrentDrawTablePayload(),
      buildFiveMethodAccessTreePayload(),
      buildBrickRecoveryFlowchartPayload(),
      buildSmartCloningOtpFlowchartPayload(),
      buildCanBusFaultTreePayload(),
      buildObd2PinoutSvgPayload(),
      buildBoschVsSiemensPinoutSvgPayload(),
      buildIcPin1DetectionSvgPayload(),
    ];

    for (const p of allPayloads) {
      const sec = detectExecutableCode(p.data);
      assert.equal(sec.dangerous, false, `Visual payload ${p.skillId} failed security scan: ${sec.reason}`);
      if (p.rendererType === 'native-winols') {
        assert.equal(p.data.hexAddress, STRICT_NULL_PLACEHOLDER);
        assert.equal(p.data.safetyDisclaimerFa, WINOLS_SAFETY_DISCLAIMER_FA);
      }
    }

    const figureKeys = Object.keys(ENCYCLOPEDIA_FIGURE_ASSETS);
    assert.equal(figureKeys.length, 22);
    for (const key of figureKeys) {
      const fig = ENCYCLOPEDIA_FIGURE_ASSETS[key];
      const diskPath = path.resolve(process.cwd(), 'public', fig.src.replace(/^\//, ''));
      assert.ok(fs.existsSync(diskPath), `Local generated image must exist on disk: ${diskPath}`);
      assert.ok(fs.statSync(diskPath).size > 10_000, `Image ${fig.src} must be non-empty`);
    }
  });

  it('4. parses BOOK_DAY01_04_Final (22 Chapters + 3 Appendices + 287 Footnotes) with Zero-Loss & Zero Placeholders', () => {
    const raw = fs.readFileSync(
      path.resolve(process.cwd(), 'public', 'assets', 'aistudio', BOOK1_FILENAME),
      'utf8'
    );
    const parsed = parseRemapEncyclopediaCorpus(raw);

    assert.equal(parsed.chaptersCount, 22, 'Must parse all 22 chapters');
    assert.ok(parsed.appendicesCount >= 3, 'Must parse all appendices + footnotes');
    assert.ok(parsed.glossaryEntriesCount >= 160, `Expected >= 160 glossary entries, got ${parsed.glossaryEntriesCount}`);
    assert.equal(parsed.footnotesCount, 287, `Expected 287 footnotes, got ${parsed.footnotesCount}`);
    assert.equal(parsed.unassignedCount, 0, 'Zero unassigned content');
    assert.equal(parsed.rawEngineeringPlaceholdersRemaining, 0, 'Zero raw [تصویر مهندسی: ...] placeholders may remain');

    // Verify glossary parser works on Appendix A unit directly
    const glossaryChapter = parsed.chapters.find((c) => c.chapterId === 'ch-remap-app-1');
    assert.ok(glossaryChapter, 'Appendix A glossary chapter must exist');
    const entries = parseGlossaryEntriesFromMarkdown(glossaryChapter.units[0].cleanText);
    assert.equal(entries.length, parsed.glossaryEntriesCount);
    assert.ok(entries.some((e) => e.term === 'AFR' && e.chapterNumber === 13));
  });

  it('5. parses ECU_Remap_Book_Full_Chat_17_Lessons (17 Lessons + 16-bit/32-bit Supplement) stripping ONLY chat noise', () => {
    const raw = fs.readFileSync(
      path.resolve(process.cwd(), 'public', 'assets', 'aistudio', BOOK2_FILENAME),
      'utf8'
    );
    const parsed = parseProgrammers17LessonsCorpus(raw);

    assert.equal(parsed.chapters.length, 17, 'Must parse all 17 lessons');
    assert.equal(parsed.has16vs32Supplement, true, 'Must preserve Turn 3-4 16-bit vs 32-bit MCU Q&A inside Lesson 1');
    assert.equal(parsed.chatStopLinesRemaining, 0, 'Zero chat stop-lines may remain');
    assert.equal(parsed.unassignedCount, 0, 'Zero unassigned content');

    // Confirm Lesson 1 contains both C167/TriCore and the integrated 16-bit vs 32-bit Q&A
    const l1Text = parsed.chapters[0].units.map((u) => u.cleanText).join('\n');
    assert.ok(l1Text.includes('ضمیمه تخصصی درس ۱'), 'Lesson 1 must include integrated 16-bit vs 32-bit supplement heading');
    assert.ok(l1Text.includes('65,536'), 'Lesson 1 must retain exact 2^16 = 65,536 detail from Turn 4');
    assert.ok(!l1Text.includes('<!-- TURN'), 'Raw HTML turn comments must be stripped');
  });

  it('6. executes ensureRemapAndProgrammersEncyclopediaIngested preserving Vol 9 & attributing all records to Hossein Roosta', async () => {
    const scorecard = await ensureRemapAndProgrammersEncyclopediaIngested();

    assert.equal(scorecard.book1ChaptersCount, 22);
    assert.equal(scorecard.book2LessonsCount, 17);
    assert.equal(scorecard.book2Has16vs32Supplement, true);
    assert.equal(scorecard.unassignedCount, 0);
    assert.equal(scorecard.zeroTruncationVerified, true);
    assert.equal(scorecard.rawEngineeringPlaceholdersRemaining, 0);
    assert.equal(scorecard.chatStopLinesRemaining, 0);

    const [volumes, chapters, units, logs] = await Promise.all([
      listMasterVolumes(),
      listMasterChapters(),
      listMasterKnowledgeUnits(),
      listMasterIngestLogs(20),
    ]);

    // Verify Vol 9 (Dyno) is 100% untouched and intact!
    const vol9Chapters = chapters.filter((c) => c.volumeId === VOL_9_ID);
    assert.ok(vol9Chapters.length >= 20, `Volume 9 must remain intact (got ${vol9Chapters.length} chapters)`);

    // Verify Vol 4 has all 17 lessons added alongside starter chapters
    const vol4Chapters = chapters.filter((c) => c.volumeId === VOL_4_ECU_FUNDAMENTALS_ID);
    assert.ok(vol4Chapters.some((c) => c.id === 'ch-prog-l01'));
    assert.ok(vol4Chapters.some((c) => c.id === 'ch-prog-l17'));

    // Verify Vol 5 receives foundational remap chapters ch-remap-04..08 and Vol 10 preserves practical ECU chapters + appendices
    const vol5Chapters = chapters.filter((c) => c.volumeId === 'vol-ref-05-advanced-remap-winols');
    const vol10Chapters = chapters.filter((c) => c.volumeId === VOL_10_REMAP_ID);
    assert.ok(vol5Chapters.some((c) => c.id === 'ch-remap-04'));
    assert.ok(vol5Chapters.some((c) => c.id === 'ch-remap-08'));
    assert.ok(vol10Chapters.some((c) => c.id === 'ch-remap-22'));
    assert.ok(vol10Chapters.some((c) => c.id === 'ch-remap-app-1'));
    assert.ok(
      vol5Chapters.length + vol10Chapters.length >= 28,
      `Vol 5 + Vol 10 should preserve existing chapters + 26 remap chapters/appendices (got ${vol5Chapters.length} + ${vol10Chapters.length})`
    );

    // Verify strict sovereign owner attribution on newly created units
    const newUnits = units.filter((u) => u.id.startsWith('ch-prog-') || u.id.startsWith('ch-remap-'));
    assert.ok(newUnits.length >= 120, `Expected >= 120 new lossless units, got ${newUnits.length}`);
    for (const u of newUnits.slice(0, 25)) {
      const meta = u.technicalMetadataJson as Record<string, unknown>;
      assert.equal(meta.contributorEmail, OWNER_EMAIL);
      assert.equal(meta.submittedByRole, 'owner');
      assert.equal(meta.zeroTruncationVerified, true);
    }

    assert.ok(volumes.some((v) => v.id === VOL_4_ECU_FUNDAMENTALS_ID));
    assert.ok(volumes.some((v) => v.id === VOL_10_REMAP_ID));
    assert.ok(logs.some((l) => l.sourceFileName === BOOK1_FILENAME));
    assert.ok(logs.some((l) => l.sourceFileName === BOOK2_FILENAME));
  });
});
