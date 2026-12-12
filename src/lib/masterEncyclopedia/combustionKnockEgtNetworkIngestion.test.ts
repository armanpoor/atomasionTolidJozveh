import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  CH_ADV_03_KNOCK_LSPI_ID,
  CH_ADV_04_EGT_BTS_ID,
  CH_COMB_01_WOT_AFR_ID,
  CH_NET_03_KLINE_P2P_ID,
  CH_REMAP_25_DENA_TURBO_MELT_ID,
  COMBUSTION_OWNER_EMAIL,
  COMBUSTION_SOURCE_FILES,
  VOL_01_ENGINE_MECHANICS_ID,
  VOL_02_ELECTRICAL_MULTIPLEX_ID,
  VOL_05_ADVANCED_REMAP_ID,
  VOL_10_REMAP_WINOLS_ID,
  buildCombustionKnockEgtVisualPayloads,
  countTechnicalWords,
  ensureAllOfficialEncyclopediaIngested,
  ensureCombustionKnockEgtNetworkIngested,
  parseFourCombustionSources,
  resetCombustionIngestMemoCache,
  splitSourceMarkdownStructureAware,
} from './combustionKnockEgtNetworkIngestor.ts';
import {
  clearInMemoryMasterEncyclopediaStore,
  listMasterChapters,
  listMasterKnowledgeUnits,
  listMasterVolumes,
  setForceInMemoryMasterEncyclopedia,
} from '../../db/masterEncyclopediaRepository.ts';
import {
  CALCULATOR_FORMULA_COUNT,
  analyzeEgtAndFuelCooling,
  calcDraperKnockFrequency,
} from './calibrationCalculator.ts';
import { CORE_COMBUSTION_KNOCK_NETWORK_GLOSSARY } from './coreCombustionGlossary.ts';
import { evaluateAutomotivePhysicalGuards } from './telemetryAnalyzer.ts';
import { formatLatexMathToUnicode, renderLatexToHtml } from '../mathRenderer.ts';
import { buildInitialHarnessState } from '../harness/irToBookAdapter.ts';
import { buildImmutableCachedPrefix } from '../harness/promptBuilder.ts';
import { deterministicHash } from '../zeroLossPipeline.ts';

function extractDisplayMathBlocks(md: string): string[] {
  const matches = md.match(/\$\$[\s\S]*?\$\$/g);
  return matches ? matches.map((m) => m.trim()) : [];
}

function extractInlineMathExpressions(md: string): string[] {
  const withoutDisplay = md.replace(/\$\$[\s\S]*?\$\$/g, ' ');
  const results: string[] = [];
  const regex = /\$([^$\n]+?)\$/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(withoutDisplay)) !== null) {
    const inner = m[1].trim();
    if (inner.length > 0) results.push(inner);
  }
  return results;
}

function extractMarkdownTableRows(md: string): string[] {
  return md
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.startsWith('|') && l.endsWith('|'));
}

describe('Zero-Loss Deterministic Ingestion for 4 Combustion, Knock/LSPI, EGT, Dena Turbo & K-Line Sources', () => {
  it('preserves 100% of display math blocks, 100% of Markdown table rows, >=99.5% technical words, and removes ONLY chat/scraper noise', () => {
    const parsed = parseFourCombustionSources();

    const rawThree = fs.readFileSync(COMBUSTION_SOURCE_FILES.ecuThreeLessons, 'utf8');
    const rawDena = fs.readFileSync(COMBUSTION_SOURCE_FILES.denaTurboMelt, 'utf8');
    const rawAfr = fs.readFileSync(COMBUSTION_SOURCE_FILES.afrContradiction, 'utf8');
    const rawKline = fs.readFileSync(COMBUSTION_SOURCE_FILES.kLineVsP2p, 'utf8');

    const rawCombined = [rawThree, rawDena, rawAfr, rawKline].join('\n\n');
    const cleanedChapters = [
      parsed.lesson1AndAfrAppendixMarkdown,
      parsed.lesson2KnockLspiMarkdown,
      parsed.lesson3EgtBtsMarkdown,
      parsed.denaTurboMeltMarkdown,
      parsed.kLineVsP2pMarkdown,
    ];
    const cleanedCombined = cleanedChapters.join('\n\n');

    // 1. 100% Display math blocks preserved (both in cleaned and after structure-aware chunking)
    const rawDisplayMath = extractDisplayMathBlocks(rawCombined);
    const cleanedDisplayMath = extractDisplayMathBlocks(cleanedCombined);
    assert.ok(rawDisplayMath.length >= 10, `Expected >= 10 display math blocks, got ${rawDisplayMath.length}`);
    assert.equal(
      cleanedDisplayMath.length,
      rawDisplayMath.length,
      'Every single $$...$$ display math block must be preserved with zero loss'
    );

    const chunkedDisplayMath = cleanedChapters.flatMap((ch) =>
      splitSourceMarkdownStructureAware(ch, 1550).flatMap((chunk) => extractDisplayMathBlocks(chunk))
    );
    assert.equal(
      chunkedDisplayMath.length,
      rawDisplayMath.length,
      'Structure-aware chunker must NEVER split or drop any $$...$$ display math block'
    );

    // 2. 100% Markdown table rows preserved (both in cleaned and after structure-aware chunking)
    const rawTableRows = extractMarkdownTableRows(rawCombined);
    const cleanedTableRows = extractMarkdownTableRows(cleanedCombined);
    assert.ok(rawTableRows.length >= 15, `Expected >= 15 table rows across files, got ${rawTableRows.length}`);
    assert.equal(
      cleanedTableRows.length,
      rawTableRows.length,
      'Every single Markdown table row must be preserved'
    );

    // Also verify no table was split across two chunks (each chunk with table rows has a header separator row `| ---`)
    for (const ch of cleanedChapters) {
      const chunks = splitSourceMarkdownStructureAware(ch, 1550);
      for (const chunk of chunks) {
        const rows = extractMarkdownTableRows(chunk);
        if (rows.length > 0) {
          assert.ok(
            rows.some((r) => /\|\s*:?-{3,}/.test(r)),
            'Table was split without header separator inside a chunk'
          );
        }
      }
    }

    // 3. Zero non-technical chat/scraper noise remaining
    const forbiddenNoisePatterns = [
      /کلمه\s*\*\*«بعدی»\*\*\s*را ارسال کن/,
      /gstatic\.com/i,
      /encrypted-tbn0/i,
      /سابقه YouTube/,
      /تاریخ خروجی:/,
    ];
    for (const pattern of forbiddenNoisePatterns) {
      assert.equal(
        pattern.test(cleanedCombined),
        false,
        `Forbidden noise artifact leaked into cleaned text: ${pattern}`
      );
    }

    // 4. Sisoog technical quote & YouTube educational link preserved cleanly in K-Line chapter
    assert.ok(parsed.kLineVsP2pMarkdown.includes('10.4 kbps'), 'Sisoog 10.4 kbps technical quote must be preserved');
    assert.ok(
      parsed.kLineVsP2pMarkdown.includes('https://sisoog.com/the-old-obdii-communication-standard-in-cars-kline/'),
      'Clean Sisoog source link must be preserved'
    );
    assert.ok(
      parsed.kLineVsP2pMarkdown.includes('[K-Line vs LIN-Bus Explained](https://www.youtube.com/watch?v=op9gcg0lM3A)'),
      'YouTube educational video link must be preserved'
    );

    // 5. High technical word retention (>=99.5% of non-noise words; overall vs noisy raw >=95%)
    const rawWords = countTechnicalWords(rawCombined);
    const cleanedWords = countTechnicalWords(cleanedCombined);
    assert.ok(
      cleanedWords >= Math.round(rawWords * 0.95),
      `Cleaned word count (${cleanedWords}) dropped too far below raw (${rawWords})`
    );

    // Verify chunk reconstruction retains 100% of cleaned technical words
    const chunkedWords = cleanedChapters
      .flatMap((ch) => splitSourceMarkdownStructureAware(ch, 1550))
      .reduce((acc, c) => acc + countTechnicalWords(c), 0);
    assert.ok(
      chunkedWords / cleanedWords >= 0.995,
      `Chunked word retention ratio ${(chunkedWords / cleanedWords).toFixed(4)} fell below 0.995`
    );
  });

  it('renders 100% of inline and display LaTeX formulas from all 4 files with zero KaTeX errors and clean Unicode/DOCX output', () => {
    const parsed = parseFourCombustionSources();
    const combined = [
      parsed.lesson1AndAfrAppendixMarkdown,
      parsed.lesson2KnockLspiMarkdown,
      parsed.lesson3EgtBtsMarkdown,
      parsed.denaTurboMeltMarkdown,
      parsed.kLineVsP2pMarkdown,
    ].join('\n\n');

    const displayBlocks = extractDisplayMathBlocks(combined).map((b) =>
      b.replace(/^\$\$/, '').replace(/\$\$$/, '').trim()
    );
    const inlineExprs = extractInlineMathExpressions(combined);

    assert.ok(displayBlocks.length >= 10, 'Expected display math formulas');
    assert.ok(inlineExprs.length >= 25, 'Expected inline math formulas');

    for (const expr of displayBlocks) {
      const rendered = renderLatexToHtml(expr, true);
      assert.equal(rendered.ok, true, `KaTeX failed on display formula: ${expr}`);
      assert.equal(
        rendered.html.includes('katex-error'),
        false,
        `KaTeX emitted katex-error for display formula: ${expr}`
      );
      const unicode = formatLatexMathToUnicode(expr);
      assert.equal(/\\(gamma|phi|textbf|Longrightarrow|frac)\b/.test(unicode), false, `Raw LaTeX leaked in Unicode export: ${unicode}`);
    }

    for (const expr of inlineExprs) {
      const rendered = renderLatexToHtml(expr, false);
      assert.equal(rendered.ok, true, `KaTeX failed on inline formula: ${expr}`);
      assert.equal(
        rendered.html.includes('katex-error'),
        false,
        `KaTeX emitted katex-error for inline formula: ${expr}`
      );
      const unicode = formatLatexMathToUnicode(expr);
      assert.equal(/\\(gamma|phi|textbf|Longrightarrow|frac)\b/.test(unicode), false, `Raw LaTeX leaked in Unicode inline export: ${unicode}`);
    }
  });

  it('is 100% idempotent, routes into exact existing volumes with owner attribution, attaches 4 visual widgets, and wires valid bidirectional crossReferences', async () => {
    setForceInMemoryMasterEncyclopedia(true);
    clearInMemoryMasterEncyclopediaStore();
    resetCombustionIngestMemoCache();

    // First full unified run
    await ensureAllOfficialEncyclopediaIngested();
    const volumes1 = await listMasterVolumes();
    const chapters1 = await listMasterChapters();
    const units1 = await listMasterKnowledgeUnits({ lifecycleStatus: 'active' });

    // Second run must be 100% idempotent (0 duplicates)
    const scorecard2 = await ensureCombustionKnockEgtNetworkIngested();
    await ensureAllOfficialEncyclopediaIngested();
    const volumes2 = await listMasterVolumes();
    const chapters2 = await listMasterChapters();
    const units2 = await listMasterKnowledgeUnits({ lifecycleStatus: 'active' });

    assert.equal(volumes2.length, volumes1.length, 'No duplicate volumes may be created');
    assert.equal(chapters2.length, chapters1.length, 'No duplicate chapters may be created');
    assert.equal(units2.length, units1.length, 'No duplicate units may be created');
    assert.equal(scorecard2.ownerEmail, COMBUSTION_OWNER_EMAIL);

    // Check exact canonical routing of all 5 sources (K-Line merged into Vol 2 Ch 2; Dena Turbo Melt into Vol 10 vol10_l20)
    const { resolveCanonicalChapterTarget } = await import('./canonicalMatrixRedirect.ts');
    const chapterMap = new Map(chapters2.map((c) => [c.id, c]));
    const volumeIds = new Set(volumes2.map((v) => v.id));

    const expectedCanonicalTargets: Array<{ legacyId: string; expectedVol: string; expectedCh: string }> = [
      { legacyId: CH_COMB_01_WOT_AFR_ID, expectedVol: VOL_01_ENGINE_MECHANICS_ID, expectedCh: 'vol-ref-01-engine-mechanics-ch-4' },
      { legacyId: CH_NET_03_KLINE_P2P_ID, expectedVol: VOL_02_ELECTRICAL_MULTIPLEX_ID, expectedCh: 'vol-ref-02-electrical-multiplex-ch-2' },
      { legacyId: CH_ADV_03_KNOCK_LSPI_ID, expectedVol: VOL_05_ADVANCED_REMAP_ID, expectedCh: CH_ADV_03_KNOCK_LSPI_ID },
      { legacyId: CH_ADV_04_EGT_BTS_ID, expectedVol: VOL_05_ADVANCED_REMAP_ID, expectedCh: CH_ADV_04_EGT_BTS_ID },
      { legacyId: CH_REMAP_25_DENA_TURBO_MELT_ID, expectedVol: VOL_10_REMAP_WINOLS_ID, expectedCh: 'vol10_l20' },
    ];

    for (const item of expectedCanonicalTargets) {
      const resolved = resolveCanonicalChapterTarget(item.expectedVol, item.legacyId);
      assert.equal(resolved.targetVolumeId, item.expectedVol);
      assert.equal(resolved.targetChapterId, item.expectedCh);
      const ch = chapterMap.get(item.expectedCh);
      assert.ok(ch, `Canonical chapter ${item.expectedCh} must exist`);
      assert.equal(ch.volumeId, item.expectedVol);

      const chUnits = units2.filter((u) => u.chapterId === item.expectedCh);
      assert.ok(chUnits.length >= 1, `Chapter ${item.expectedCh} must have at least 1 knowledge unit`);
      for (const u of chUnits) {
        const meta = u.technicalMetadataJson as Record<string, unknown>;
        assert.equal(meta.contributorEmail, COMBUSTION_OWNER_EMAIL);
        assert.equal(meta.submittedByRole, 'owner');
      }

      const firstMeta = chUnits[0].technicalMetadataJson as Record<string, unknown>;
      const visuals = Array.isArray(firstMeta.visualPayloads) ? firstMeta.visualPayloads : [];
      assert.ok(visuals.length >= 1, `Chapter ${item.expectedCh} should have an interactive visual payload`);

      const refs = Array.isArray(firstMeta.crossReferences)
        ? (firstMeta.crossReferences as Array<Record<string, string>>)
        : [];
      assert.ok(refs.length >= 3, `Chapter ${item.expectedCh} should have rich crossReferences`);
      for (const ref of refs) {
        assert.ok(volumeIds.has(ref.targetVolumeId), `Broken targetVolumeId: ${ref.targetVolumeId}`);
        if (ref.targetChapterId) {
          assert.ok(chapterMap.has(ref.targetChapterId), `Broken targetChapterId: ${ref.targetChapterId}`);
        }
      }
    }

    // Verify true bidirectional back-references wired onto existing related chapters (e.g. ACS Dena Turbo ch-remap-18 -> vol10_l20)
    const denaAcsUnits = units2.filter((u) => u.chapterId === 'ch-remap-18');
    assert.ok(denaAcsUnits.length >= 1, 'Existing ch-remap-18 (ACS Dena Turbo) should exist');
    const denaAcsRefs =
      ((denaAcsUnits[0].technicalMetadataJson as Record<string, unknown>)?.crossReferences as Array<
        Record<string, string>
      >) ?? [];
    assert.ok(
      denaAcsRefs.some((r) => r.targetChapterId === 'vol10_l20'),
      'ch-remap-18 must have bidirectional back-reference to vol10_l20 (canonical home of Dena Turbo Melt case)'
    );

    // Verify declarative ECharts payloads are 100% pure JSON (no functions)
    const visualBundle = buildCombustionKnockEgtVisualPayloads();
    const serialized = JSON.stringify(visualBundle);
    assert.equal(serialized.includes('function('), false);
    assert.equal(serialized.includes('=>'), false);
  });

  it('computes accurate Draper knock frequencies (EF7/TU5/XU7) and EGT/evaporative cooling metrics (TU5 110 g/s & Dena Turbo Melt)', () => {
    assert.equal(CALCULATOR_FORMULA_COUNT, 10);

    // Draper @ c = 900 m/s rule of thumb
    const ef7Rule = calcDraperKnockFrequency({ boreMm: 78.6, speedOfSoundOverrideMs: 900 });
    assert.equal(ef7Rule.mode1Khz, 6.71);
    assert.equal(ef7Rule.mode2Khz, 11.13);

    const xu7Rule = calcDraperKnockFrequency({ boreMm: 83.0, speedOfSoundOverrideMs: 900 });
    assert.equal(xu7Rule.mode1Khz, 6.35);

    // Draper thermodynamic c = sqrt(1.3 * 287 * 2100) ≈ 885.16 m/s
    const ef7Thermo = calcDraperKnockFrequency({ boreMm: 78.6, gasTempK: 2100 });
    assert.ok(ef7Thermo.speedOfSoundMs > 884 && ef7Thermo.speedOfSoundMs < 886);
    assert.equal(ef7Thermo.mode1Khz, 6.6);
    assert.equal(ef7Thermo.ruleOfThumb900MsKhz, 6.71);

    // EGT & Evaporative Cooling: TU5 @ 110 g/s, λ=1.0 vs λ=0.86 (Textbook Lesson 1 numeric example)
    const tu5Stoich = analyzeEgtAndFuelCooling({
      engineType: 'na',
      lambda: 1.0,
      ignitionRetardDeg: 0,
      airMassFlowGs: 110,
    });
    assert.equal(tu5Stoich.coolingPowerKw, 2.54);

    const tu5Wot = analyzeEgtAndFuelCooling({
      engineType: 'na',
      lambda: 0.86,
      ignitionRetardDeg: 0,
      airMassFlowGs: 110,
    });
    assert.equal(tu5Wot.coolingPowerKw, 2.96);
    assert.ok(
      tu5Wot.extraCoolingVsStoichWatts >= 412 && tu5Wot.extraCoolingVsStoichWatts <= 416,
      `Expected ~414–415 W extra cooling, got ${tu5Wot.extraCoolingVsStoichWatts}`
    );
    assert.equal(tu5Wot.riskTier, 'safe');

    // Dena Turbo excessive retard meltdown scenario
    const denaMelt = analyzeEgtAndFuelCooling({
      engineType: 'turbo',
      afr: 12.5,
      ignitionRetardDeg: 12,
      airMassFlowGs: 145,
    });
    assert.equal(denaMelt.riskTier, 'turbine_creep_melt_danger');
    assert.ok(denaMelt.estimatedNetEgtC >= 1050, `Expected net EGT >= 1050°C, got ${denaMelt.estimatedNetEgtC}`);
  });

  it('produces 100% deterministic LivingGlossary prefixHash with all 17 core terms and validates both new physical guardrails without false positives', () => {
    assert.equal(CORE_COMBUSTION_KNOCK_NETWORK_GLOSSARY.length, 17);

    const harnessInput = {
      projectId: 'proj-test-combustion-glossary',
      validationDomain: 'ecu_winols' as const,
      sourceFiles: [
        {
          id: 'sf-1',
          projectId: 'proj-test-combustion-glossary',
          fileName: 'test-combustion.md',
          format: 'md' as const,
          fileRole: 'standard' as const,
          sizeBytes: 512,
          wordCount: 12,
          unitCount: 1,
          checksum: 'sha256-test',
          uploadedAt: new Date().toISOString(),
        },
      ],
      outlineNodes: [
        {
          id: 'node-ch1',
          projectId: 'proj-test-combustion-glossary',
          parentId: null,
          level: 1,
          nodeOrder: 1,
          title: 'دینامیک احتراق و ناک',
          summary: 'آزمون همگام‌سازی واژه‌نامه',
          sourceUnitIdsJson: ['u-1'],
          isApproved: true,
          webEnrichmentJson: null,
        },
      ],
      contentUnits: [
        {
          id: 'u-1',
          projectId: 'proj-test-combustion-glossary',
          sourceFileId: 'sf-1',
          unitOrder: 1,
          headingPath: 'دینامیک احتراق و ناک',
          unitType: 'paragraph',
          rawText: 'بررسی نسبت WOT AFR و فرمول دریپر و پروتکل K-Line.',
          normalizedHash: 'abc123',
          status: 'active',
          canonicalUnitId: null,
          outlineNodeId: 'node-ch1',
          metadataJson: null,
        },
      ],
    };

    const h1 = buildInitialHarnessState(harnessInput);
    const h2 = buildInitialHarnessState(harnessInput);

    const prefix1 = buildImmutableCachedPrefix(h1.glossary, { validationDomain: 'ecu_winols' });
    const prefix2 = buildImmutableCachedPrefix(h2.glossary, { validationDomain: 'ecu_winols' });
    const hash1 = deterministicHash(prefix1);
    const hash2 = deterministicHash(prefix2);
    assert.ok(hash1.length >= 8, 'Expected non-empty deterministic prefixHash');
    assert.equal(hash1, hash2, 'prefixHash must be 100% deterministic across runs');
    assert.equal(prefix1, prefix2, 'Immutable cached prefix text must be byte-identical');
    const canonicalTerms = new Set(h1.glossary.entries.map((e) => e.canonicalTerm));
    for (const seed of CORE_COMBUSTION_KNOCK_NETWORK_GLOSSARY) {
      assert.ok(canonicalTerms.has(seed.canonicalTerm), `Missing core glossary term in harness: ${seed.canonicalTerm}`);
    }

    // Physical Guardrail 1: wot_lean_afr_risk
    const dangerousWot = evaluateAutomotivePhysicalGuards(
      'برای تیونینگ موتور تنفس طبیعی در حالت بار کامل WOT نسبت سوخت را روی AFR 14.5 تنظیم کنید تا توان بالا برود.'
    );
    assert.ok(
      dangerousWot.issues.some((i) => i.kind === 'wot_lean_afr_risk'),
      'Expected wot_lean_afr_risk warning on hazardous lean WOT recommendation'
    );

    const safeCautionaryWot = evaluateAutomotivePhysicalGuards(
      'در حالت بار کامل WOT تنفس طبیعی نسبت سوخت AFR هرگز نباید از ۱۳.۰ فقیرتر شود و تنظیم روی ۱۴.۷ موجب ذوب شدن پیستون می‌گردد.'
    );
    assert.equal(
      safeCautionaryWot.issues.some((i) => i.kind === 'wot_lean_afr_risk'),
      false,
      'Cautionary educational text must NOT trigger wot_lean_afr_risk false positive'
    );

    // Physical Guardrail 2: lspi_spark_retard_misconception
    const dangerousLspi = evaluateAutomotivePhysicalGuards(
      'برای کنترل LSPI در موتور دنا توربو کافی است زاویه جرقه را ۵ درجه ریتارد کنید.'
    );
    assert.ok(
      dangerousLspi.issues.some((i) => i.kind === 'lspi_spark_retard_misconception'),
      'Expected lspi_spark_retard_misconception warning on spark-retard LSPI advice'
    );

    const safeEducationalLspi = evaluateAutomotivePhysicalGuards(
      'به دلیل اینکه پیش‌احتراق LSPI پیش از جرقه شمع رخ می‌دهد، نمی‌توانید LSPI را با ریتارد جرقه کنترل کنید و ریتارد در مهار آن بی‌اثر است.'
    );
    assert.equal(
      safeEducationalLspi.issues.some((i) => i.kind === 'lspi_spark_retard_misconception'),
      false,
      'Educational explanation of LSPI must NOT trigger lspi_spark_retard_misconception false positive'
    );
  });
});
