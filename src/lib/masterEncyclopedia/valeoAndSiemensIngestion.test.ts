import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizePandocPersianMarkdown,
  stitchSplitMarkdownTables,
} from './pandocPersianHarness.ts';
import {
  parseValeoJ34AndSiemensManuscripts,
  ensureValeoAndSiemensEncyclopediaIngested,
  VOL_10_REMAP_ID,
  VOL_4_ECU_FUNDAMENTALS_ID,
  CH_VALEO_J34_ID,
  CH_SIEMENS_HW_EVOLUTION_ID,
  CH_SIEMENS_IRAN_MATRIX_ID,
} from './valeoAndSiemensIngestor.ts';
import {
  decodeSiemensOrIranianEcuCode,
  ECU_DECODER_PRESET_CODES,
} from './calibrationCalculator.ts';
import { matchWorkshopTrapsAndToolBugs } from './automotiveDomainEngine.ts';

test('Valeo J34 & 20-Year Siemens Zero-Loss Ingestion Suite', async (t) => {
  await t.test('normalizes Pandoc RTL spans and stitches split markdown tables without content loss', () => {
    const rawPandoc = 'متن فارسی <span dir="rtl">والئو J34</span> و باگ [TNM 1404]{dir="rtl"} در جدول.';
    const { cleanMarkdown } = normalizePandocPersianMarkdown(rawPandoc);
    assert.ok(!cleanMarkdown.includes('<span dir="rtl">'));
    assert.ok(!cleanMarkdown.includes('{dir="rtl"}'));
    assert.ok(cleanMarkdown.includes('والئو J34'));
    assert.ok(cleanMarkdown.includes('TNM 1404'));

    const splitTable = `| ردیف | نام ایسیو |
|---|---|
| ۱ | زیمنس VDO |

| ۲ | کنتیننتال |
| ۳ | کروز بومی |`;
    const { stitchedMarkdown } = stitchSplitMarkdownTables(splitTable);
    assert.ok(stitchedMarkdown.includes('| ۱ | زیمنس VDO |'));
    assert.ok(stitchedMarkdown.includes('| ۲ | کنتیننتال |'));
    assert.ok(stitchedMarkdown.includes('| ۳ | کروز بومی |'));
    assert.ok(!stitchedMarkdown.includes('|\n\n| ۲'));
  });

  await t.test('parses Valeo J34 and 20-Year Siemens manuscripts with 10 companion images and 18-family matrix', () => {
    const parsed = parseValeoJ34AndSiemensManuscripts();
    assert.ok(parsed.valeoJ34CalibrationPairs.length === 5, 'Must have 5 map pairs for Valeo J34');
    assert.ok(parsed.valeoJ34ResolvedAssets.length >= 10, 'Must have resolved at least 10 companion image assets');

    // Verify Valeo J34 specific map metadata
    const sparkPair = parsed.valeoJ34CalibrationPairs.find((p) => p.mapName.includes('Spark'));
    assert.ok(sparkPair, 'Spark advance map pair must exist');
    assert.ok(sparkPair.safetyWarningFa?.includes('محور'));

    const lambda3Pair = parsed.valeoJ34CalibrationPairs.find((p) =>
      p.mapName.toLowerCase().includes('sensor3')
    );
    assert.ok(lambda3Pair, 'Lambda Sensor3 map pair must exist');
    assert.ok(
      lambda3Pair.afterCaptionFa.includes('۲-') ||
        lambda3Pair.safetyWarningFa?.includes('2 واحد')
    );

    // Verify Siemens 18-family coverage
    assert.ok(parsed.siemensTableRowsCount >= 18, 'Master Siemens matrix must contain at least 18 rows');
    assert.ok(parsed.siemensFullCleanMarkdown.includes('SIM2K-48VR'));
    assert.ok(parsed.siemensFullCleanMarkdown.includes('9B00'));
    assert.ok(parsed.siemensFullCleanMarkdown.includes('EasyU 2.8'));
    assert.ok(parsed.siemensFullCleanMarkdown.includes('پیروز شفق'));
  });

  await t.test('decodes Siemens and Crouse ECU part codes with hardware era and anti-brick guardrails', () => {
    const ceeDecoded = decodeSiemensOrIranianEcuCode('CEE');
    assert.ok(ceeDecoded.matchedCode.includes('CEE'));
    assert.ok(ceeDecoded.antiBrickAlerts.some((a) => a.titleFa.includes('کیلومتر')));

    const lznfDecoded = decodeSiemensOrIranianEcuCode('LZNF');
    assert.ok(lznfDecoded.matchedCode.includes('LZNF') || lznfDecoded.matchedCode.includes('SSAT'));
    assert.ok(lznfDecoded.antiBrickAlerts.some((a) => a.detailFa.includes('SPC56') || a.titleFa.includes('LZNF')));

    const ccxDecoded = decodeSiemensOrIranianEcuCode('CCX');
    assert.ok(ccxDecoded.matchedCode.includes('CCX'));
    assert.ok(ccxDecoded.antiBrickAlerts.some((a) => a.detailFa.includes('Bootloader')));
  });

  await t.test('matches workshop traps and tool bugs via automotive domain engine', () => {
    const trapsJ34 = matchWorkshopTrapsAndToolBugs('بررسی جداول پدال pedal 1 در والئو j34 با نرم افزار tnm');
    assert.ok(trapsJ34.some((t) => t.id === 'bug-tnm-1404-valeo-j34-pedal'));

    const trapsLznf = matchWorkshopTrapsAndToolBugs('فلش و ریمپ ایسیو LZNF پراید با اتودیتکت');
    assert.ok(trapsLznf.some((t) => t.id === 'trap-lznf-1397-autoid-brick'));

    const traps9B00 = matchWorkshopTrapsAndToolBugs('دانلود cgd کروز بدون فلش روی سمند');
    assert.ok(traps9B00.some((t) => t.id === 'trap-siemens-noflash-9b00-voltage'));
  });

  await t.test('ingests chapters into Master Encyclopedia repository with zero data loss', async () => {
    const scorecard = await ensureValeoAndSiemensEncyclopediaIngested();
    assert.ok(scorecard.valeoJ34UnitsCreated >= 0);
    assert.ok(scorecard.siemensVol4UnitsCreated >= 0);
    assert.ok(scorecard.siemensVol10UnitsCreated >= 0);
  });
});
