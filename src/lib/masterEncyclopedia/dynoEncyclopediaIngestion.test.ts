import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanPandocAutomotiveMarkdown,
  computeDynoPhysicsSnapshot,
  computeAtmosphericCorrectionFactors,
  computeDraperKnockFrequency,
  parseDynoCorpusWithLock,
  ensureOfficialDynoEncyclopediaIngested,
  buildDynoFoundationSvgPayload,
  buildTu5DynoChartPayload,
  buildAtmosphericSpecTablePayload,
  buildEf7Tc7DynoChartPayload,
  buildDynoDiagnosticFlowchart,
  buildTu5WinolsKfzwMapPayload,
  buildCheryKmcWinolsLdrxnMapPayload,
  buildIranianEcuCalibrationMatrixPayload,
  OWNER_EMAIL,
  STRICT_NULL_PLACEHOLDER,
  WINOLS_SAFETY_DISCLAIMER_FA,
  VOL_9_ID,
  VOL_10_ID,
} from './dynoEncyclopediaIngestor.ts';
import { detectExecutableCode } from '../../services/skillValidator.ts';
import {
  listMasterVolumes,
  listMasterChapters,
  listMasterKnowledgeUnits,
  listMasterIngestLogs,
  listMasterIngestJobs,
} from '../../db/masterEncyclopediaRepository.ts';

describe('Phase 4 — Automotive Dyno & WinOLS Ingestion, Pure Physics & Harness Audit', () => {
  it('1. cleans Pandoc Markdown artifacts and unescapes LaTeX and Persian text cleanly', () => {
    const rawPandoc = `
<span dir="rtl">**فصل اول:** مقدمه به فیزیک حرکت دورانی</span>
<!-- comment -->
فرمول کار: $\`W = \\tau \\cdot \\theta\`$
\`\`\` math
\\tau = I \\cdot \\alpha = I \\cdot \\frac{d\\omega}{dt}
\`\`\`
پژو 206 تیپ 5 با موتور TU5\\## و جدول \\|16x16\\| با آدرس 0x1C200
    `;

    const cleaned = cleanPandocAutomotiveMarkdown(rawPandoc);

    // Verifications:
    assert.equal(cleaned.includes('<span dir="rtl">'), false, 'Should strip span dir="rtl" tags');
    assert.equal(cleaned.includes('<!--'), false, 'Should strip HTML comments');
    assert.equal(cleaned.includes('\\#'), false, 'Should unescape hashes');
    assert.equal(cleaned.includes('\\|'), false, 'Should unescape pipes');
    assert.ok(cleaned.includes('$$'), 'Should normalize math blocks to $$');
    assert.ok(cleaned.includes('0x1C200'), 'Should preserve hex address');
    assert.ok(cleaned.includes('TU5'), 'Should preserve engine code');
  });

  it('2. verifies exact mathematical crossover points (5252 Imperial, 7024 Metric PS, 9549 kW)', () => {
    // Imperial: 200 lb-ft at 5252 RPM -> exactly 200 HP
    const imp = computeDynoPhysicsSnapshot({ torqueLbFt: 200, rpm: 5252 });
    assert.equal(imp.mechanicalHp, 200.0, 'At 5252 RPM, Torque[lb-ft] equals Horsepower[HP]');

    // Metric PS: 200 Nm at 7024 RPM -> ~200 PS
    const met = computeDynoPhysicsSnapshot({ torqueNm: 200, rpm: 7024 });
    assert.ok(
      Math.abs(met.metricPs - 200.0) <= 0.2,
      `At 7024 RPM, Torque[Nm] equals Metric PS (~200 PS, got ${met.metricPs})`
    );

    // kW: 200 Nm at 9549 RPM -> 200 kW
    const kw = computeDynoPhysicsSnapshot({ torqueNm: 200, rpm: 9549 });
    assert.equal(kw.powerKw, 200.0, 'At 9549 RPM, Torque[Nm] equals Power[kW]');

    // SAE J1349 vs DIN 70020
    const tehranCF = computeAtmosphericCorrectionFactors({ dryAirPressureHpa: 875, ambientTempC: 35 });
    assert.ok(tehranCF.cfSaeJ1349 > 1.1 && tehranCF.cfSaeJ1349 < 1.25, 'Tehran CF should be ~1.148');
    assert.ok(tehranCF.cfDin70020 > tehranCF.cfSaeJ1349, 'DIN 70020 yields slightly higher CF than SAE J1349');

    // Draper knock frequency for TU5 (Bore: 78.5mm)
    const tu5KnockKhz = computeDraperKnockFrequency(78.5);
    assert.ok(tu5KnockKhz >= 6.8 && tu5KnockKhz <= 7.4, `TU5 knock frequency should be ~7.1 kHz (got ${tu5KnockKhz})`);
  });

  it('3. executes parseDynoCorpusWithLock with Zero-Loss Corpus Lock (unassignedCount === 0)', () => {
    const sampleDyno1 = `# مبانی فیزیک داینومتر
گشتاور و توان در داینوهای اینرسی و ترمزدار بر اساس شتاب زاویه‌ای غلتک محاسبه می‌شود.

## ضرایب تصحیح SAE J1349
در ارتفاعات ایران استاندارد تصحیح روی موتورهای تنفس طبیعی اعمال می‌شود.`;

    const sampleDyno2 = `# درس ۱: اصول کارکرد داینومتر
بررسی نمودار توان و گشتاور موتور TU5 و تقاطع فیزیکی.

## درس ۱۷: کالیبراسیون و ریمپ در WinOLS
تنظیم جداول جرقه KFZW و سوخت LAMFA در موتورهای ایرانی.`;

    const { chaptersVol9, chaptersVol10, scorecard } = parseDynoCorpusWithLock(sampleDyno1, sampleDyno2);

    assert.equal(scorecard.unassignedCount, 0, 'Must have zero unassigned units');
    assert.ok(scorecard.totalChunks > 0, 'Must parse multiple chunks');
    assert.equal(scorecard.zeroTruncationVerified, true, 'Zero truncation must be verified');
    assert.ok(chaptersVol9.length >= 4, 'Volume 9 must contain foundation chapters');
    assert.ok(chaptersVol10.length >= 1, 'Volume 10 must contain WinOLS calibration chapters');

    // Check continuity pointers
    const allUnits = [...chaptersVol9, ...chaptersVol10].flatMap((c) => c.units);
    for (const u of allUnits) {
      assert.ok(u.sha256 && u.sha256.length === 64, 'Unit must have valid sha256');
      if (u.chunkIndex === 1) {
        assert.equal(u.continuedFrom, null, 'First chunk should not have continuedFrom');
      }
      if (u.chunkIndex === u.totalChunksInChapter) {
        assert.equal(u.continuesTo, null, 'Last chunk should not have continuesTo');
      }
    }
  });

  it('4. enforces Strict Null Placeholder and WinOLS 2.24 / TNM safety disclaimer', () => {
    assert.equal(STRICT_NULL_PLACEHOLDER, 'نامشخص / نیازمند بررسی روی فایل خودرو');
    assert.equal(WINOLS_SAFETY_DISCLAIMER_FA, 'نیازمند بازبینی متخصص — آماده فلش مستقیم نیست');
  });

  it('5. guarantees zero executable JavaScript or dangerous injection vectors in visual payloads', () => {
    const allVisuals = [
      buildDynoFoundationSvgPayload(),
      buildTu5DynoChartPayload(),
      buildAtmosphericSpecTablePayload(),
      buildEf7Tc7DynoChartPayload(),
      buildDynoDiagnosticFlowchart(),
      buildTu5WinolsKfzwMapPayload(),
      buildCheryKmcWinolsLdrxnMapPayload(),
      buildIranianEcuCalibrationMatrixPayload(),
    ];

    assert.ok(allVisuals.length >= 6, 'Must generate native visual payloads');
    for (const v of allVisuals) {
      const check = detectExecutableCode(v.data);
      assert.equal(
        check.dangerous,
        false,
        `Visual payload ${v.skillId} must not contain executable code: ${check.reason}`
      );
    }
  });

  it('6. executes ensureOfficialDynoEncyclopediaIngested attributing all records to Hossein Roosta', async () => {
    const scorecard = await ensureOfficialDynoEncyclopediaIngested();

    assert.equal(scorecard.unassignedCount, 0, 'Corpus lock must guarantee unassignedCount === 0');
    assert.ok(scorecard.totalChunks >= 300, `Expected >= 300 chunks from uploaded files, got ${scorecard.totalChunks}`);
    assert.ok(scorecard.vol9Chapters >= 20, 'Volume 9 chapters count check');
    assert.ok(scorecard.vol10Chapters >= 4, 'Volume 10 chapters count check');

    const volumes = await listMasterVolumes();
    const vol9 = volumes.find((v) => v.id === VOL_9_ID || v.volumeNumber === 9);
    const vol10 = volumes.find((v) => v.id === VOL_10_ID || v.volumeNumber === 10);

    assert.ok(vol9, 'Volume 9 must exist in master encyclopedia');
    assert.ok(vol10, 'Volume 10 must exist in master encyclopedia');
    assert.equal(vol9.automotiveDomain, 'test_tools_dyno');
    assert.equal(vol10.automotiveDomain, 'remap_tuning');

    const units = await listMasterKnowledgeUnits();
    const vol9Units = units.filter((u) => u.volumeId === VOL_9_ID);
    const vol10Units = units.filter((u) => u.volumeId === VOL_10_ID);

    assert.ok(vol9Units.length > 100, `Volume 9 units count check (got ${vol9Units.length})`);
    assert.ok(vol10Units.length >= 50, `Volume 10 units count check (got ${vol10Units.length})`);

    // Check attribution
    for (const u of vol9Units.slice(0, 10)) {
      const meta = u.technicalMetadataJson as Record<string, unknown>;
      assert.equal(meta.contributorEmail, OWNER_EMAIL, 'Contributor email must be hossein.roosta.90@gmail.com');
      assert.equal(meta.submittedByRole, 'owner', 'Submitted role must be owner');
    }

    const logs = await listMasterIngestLogs(5);
    const dynoLog = logs.find((l) => l.sourceFileName.includes('dyno'));
    assert.ok(dynoLog, 'Ingest log for dyno must be recorded');
    assert.ok(dynoLog.summaryFa?.includes(OWNER_EMAIL), 'Log summary must cite owner email');
  });
});
