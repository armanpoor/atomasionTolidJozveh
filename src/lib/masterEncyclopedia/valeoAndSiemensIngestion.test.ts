import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizePandocPersianMarkdown,
  stitchSplitMarkdownTables,
} from './pandocPersianHarness.ts';
import {
  parseValeoJ34AndSiemensManuscripts,
  ensureValeoAndSiemensEncyclopediaIngested,
  resetValeoSiemensIngestorCacheForTests,
  VOL_10_REMAP_ID,
  VOL_4_ECU_FUNDAMENTALS_ID,
  CH_VALEO_J34_ID,
  CH_SIEMENS_HW_EVOLUTION_ID,
  CH_SIEMENS_IRAN_MATRIX_ID,
} from './valeoAndSiemensIngestor.ts';
import { listMasterKnowledgeUnits } from '../../db/masterEncyclopediaRepository.ts';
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

  await t.test('parses Valeo J34 and 20-Year Siemens manuscripts with 10 locked [[FIG_001..010]] images, 5-pair table, and 18-family matrix', () => {
    const parsed = parseValeoJ34AndSiemensManuscripts();
    assert.ok(parsed.valeoJ34CalibrationPairs.length === 5, 'Must have 5 map pairs for Valeo J34');
    assert.equal(parsed.valeoJ34ResolvedAssets.length, 10, 'Must resolve strictly the 10 J34 map images');
    assert.equal(parsed.valeoJ34LockedFigures.length, 10, 'Must lock strictly 10 Valeo J34 figures');

    for (let i = 1; i <= 10; i++) {
      const token = `[[FIG_${String(i).padStart(3, '0')}]]`;
      assert.ok(parsed.valeoJ34CleanMarkdown.includes(token), `Valeo J34 Markdown must contain locked token ${token}`);
      const fig = parsed.valeoJ34LockedFigures[i - 1];
      assert.equal(fig.token, token);
      assert.equal(fig.existsOnDisk, true, `${fig.src} must exist on disk`);
      assert.ok(fig.src.includes(`image${i}_`), `Figure ${token} must map to image${i}_*.png`);
    }

    // Must NOT bind unrelated UI screenshots
    for (const uiFile of ['image_298598b3.png', 'image_870268d7.png', 'image_d50fd19b.png']) {
      assert.equal(parsed.valeoJ34CleanMarkdown.includes(uiFile), false, `Unrelated UI screenshot ${uiFile} must not be bound to J34`);
      assert.equal(parsed.valeoJ34LockedFigures.some((f) => f.src.includes(uiFile)), false);
    }

    // Must include structured 5-pair Markdown table
    assert.ok(parsed.valeoJ34CleanMarkdown.includes('| ردیف | نام جدول در TNM | ابعاد | دارایی قفل‌شده قبل (ORI) | دارایی قفل‌شده بعد / اختلاف (Diff) |'));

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

  await t.test('ingests chapters into Master Encyclopedia repository with zero data loss and locked J34 assets', async () => {
    resetValeoSiemensIngestorCacheForTests();
    const scorecard = await ensureValeoAndSiemensEncyclopediaIngested();
    assert.ok(scorecard.valeoJ34UnitsCreated >= 0);
    assert.ok(scorecard.siemensVol4UnitsCreated >= 0);
    assert.ok(scorecard.siemensVol10UnitsCreated >= 0);
    assert.equal(scorecard.valeoJ34LockedFiguresCount, 10);
    assert.equal(scorecard.zeroLossVerified, true);

    const units = await listMasterKnowledgeUnits();
    const j34Unit = units.find((u) => u.id === 'unit-valeo-j34-tnm-atlas-01');
    assert.ok(j34Unit, 'unit-valeo-j34-tnm-atlas-01 must exist');
    const meta = (j34Unit.technicalMetadataJson || {}) as Record<string, unknown>;
    assert.equal(Array.isArray(meta.lockedTokens) ? meta.lockedTokens.length : 0, 10);
    assert.equal(Array.isArray(meta.lockedAssets) ? meta.lockedAssets.length : 0, 10);
    for (let i = 1; i <= 10; i++) {
      assert.ok(j34Unit.cleanText.includes(`[[FIG_${String(i).padStart(3, '0')}]]`));
    }
  });
});
