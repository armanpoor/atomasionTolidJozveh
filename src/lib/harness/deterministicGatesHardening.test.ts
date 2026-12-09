import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractConditionalModifiersAndCausal,
  extractNumericInvariantLedger,
  normalizeKnowledgeUnitInvariants,
  STAGE2_EXTRACTION_RESPONSE_SCHEMA,
} from './stage2ExtractionEngine.ts';
import {
  auditSromCausalAndConditionalDrift,
  buildCoveBlindVerifierPrompt,
  buildDefaultStage5Report,
  detectChattyToneRemnants,
  evaluateCoveVerificationResults,
  evaluateNumericInvariantGate,
  runMechanicalGenerationGates,
  scrubChattyToneFromSectionIR,
} from './stage4And5Gates.ts';
import {
  buildLayer2JudgePrompt,
  buildStatelessAuthorPrompt,
} from './promptBuilder.ts';
import { runLayer1DeterministicGuard } from './layer1Guard.ts';
import type {
  BlueprintSection,
  HarnessSourceChunk,
  KnowledgeUnit,
  LivingGlossary,
  PedagogicalState,
  RollingSummary,
  SemanticBlock,
  SemanticSectionIR,
  SourceSpan,
} from './types.ts';

function makeGlossary(): LivingGlossary {
  return {
    version: 1,
    frozen: true,
    updatedAt: '2026-01-01T00:00:00Z',
    entries: [
      {
        id: 'gl-lspi',
        canonicalTerm: 'پیش‌اشتعالی سرعت پایین (LSPI)',
        enEquivalents: ['LSPI'],
        faEquivalents: ['پیش‌اشتعالی سرعت پایین'],
        forbiddenVariants: ['احتراق پیش‌رس عادی'],
        category: 'general',
        sourceChunkIds: ['c1'],
      },
      {
        id: 'gl-map',
        canonicalTerm: 'فشار منیفولد (MAP)',
        enEquivalents: ['MAP'],
        faEquivalents: ['سنسور مپ'],
        forbiddenVariants: ['سنسور باد ورودی'],
        category: 'ecu',
        sourceChunkIds: ['c1'],
      },
    ],
    deltaEntries: [],
  };
}

function makeSection(overrides?: Partial<BlueprintSection>): BlueprintSection {
  return {
    sectionId: 'sec-test-1',
    chapterId: 'ch-1',
    chapterOrder: 1,
    chapterTitle: 'فصل اول: کالیبراسیون احتراق و نقشه‌خوانی',
    sectionOrder: 1,
    title: '۱-۱. آدرس‌های هگز، پین‌اوت و مرز دتونیشن با LSPI',
    sourceChunkIds: ['c1'],
    sourceWordCount: 40,
    estimatedInputTokens: 220,
    estimatedOutputTokens: 440,
    estimatedCostUsd: 0.01,
    ecuPlatformTags: ['ME7.4.4', 'SIM2K-241'],
    ...overrides,
  };
}

function makeIR(
  sectionId: string,
  title: string,
  blocks: SemanticBlock[],
  extra?: Partial<SemanticSectionIR>
): SemanticSectionIR {
  return {
    sectionId,
    chapterId: 'ch-1',
    title,
    blocks,
    sourceChunkIds: ['c1'],
    generatedAt: '2026-01-01T00:00:00Z',
    modelUsed: 'gemini-2.5-pro',
    tierUsed: 'flagship',
    ...extra,
  };
}

function makeChunk(id: string, fileName: string, text: string): HarnessSourceChunk {
  return {
    id,
    fileName,
    text,
    wordCount: text.trim().split(/\s+/).filter(Boolean).length,
  };
}

function makeRollingSummary(): RollingSummary {
  return {
    maxTokensBudget: 600,
    entries: [],
    chapterDigests: [],
    compiledText: '',
  };
}

test('Mechanism 1a: Stage 2 deterministic Numeric/Hex/Pinout/Factor/Unit Ledger extraction', () => {
  const sourceText = `
    در ایسیوهای ME7.4.4، CBAR و SIM2K-241 خطای P0135 و U0100 بررسی می‌شود.
    نقشه گشتاور در آدرس هگز 0x1A4F0 و بافر کمکی WinOLS در 0F3B و آدرس 48200 قرار دارد.
    پایه Pin 64 (پین ۶۴) خروجی انژکتور است و مقاومت سنسور 120 Ω و 4.7 kΩ با تغذیه 5 V و جریان 350 mA است.
    حداکثر فشار منیفولد 220 kPa، گشتاور 180 Nm، دور موتور 3500 RPM، ریتارد جرقه -2.5° و نسبت سوخت 14.7 AFR (0.85 λ) است.
    تنظیمات ضریب Factor: 0.039 و Offset: -40 می‌باشد.
  `;

  const ledger = extractNumericInvariantLedger(sourceText, ['S_001']);

  assert.ok(ledger.hexAddresses.includes('0x1A4F0'), 'Should lock 0x1A4F0');
  assert.ok(ledger.hexAddresses.includes('0x0F3B') || ledger.hexAddresses.includes('0xF3B'), 'Should lock 4-char mixed WinOLS 0F3B');
  assert.ok(ledger.hexAddresses.includes('0x48200'), 'Should lock context-prefixed 5-digit WinOLS 48200');
  assert.ok(ledger.ecuDtcCodes.includes('P0135'), 'Should lock DTC P0135');
  assert.ok(ledger.ecuDtcCodes.includes('U0100'), 'Should lock DTC U0100');
  assert.ok(ledger.ecuDtcCodes.includes('ME7.4.4'), 'Should lock ME7.4.4');
  assert.ok(ledger.ecuDtcCodes.includes('CBAR'), 'Should lock CBAR');
  assert.ok(ledger.ecuDtcCodes.includes('SIM2K-241'), 'Should lock SIM2K-241');
  assert.ok(ledger.pinNumbers.includes('Pin 64'), 'Should lock Pin 64');
  assert.ok(ledger.factorOffsets.some((f) => f.kind === 'factor' && f.value === '0.039'));
  assert.ok(ledger.factorOffsets.some((f) => f.kind === 'offset' && f.value === '-40'));

  const measKeys = new Set(ledger.measurements.map((m) => m.key));
  assert.ok(measKeys.has('220|kpa'));
  assert.ok(measKeys.has('120|ohm'));
  assert.ok(measKeys.has('4.7|kohm'));
  assert.ok(measKeys.has('5|v'));
  assert.ok(measKeys.has('350|ma'));
  assert.ok(measKeys.has('180|nm'));
  assert.ok(measKeys.has('3500|rpm'));
  assert.ok(measKeys.has('-2.5|deg'));
  assert.ok(measKeys.has('14.7|afr'));
  assert.ok(measKeys.has('0.85|lambda'));
});

test('Mechanism 1b: Stage 4 rejects fabricated hex address (0xDEAD1 / WinOLS 2B4F0) & pin (Pin 99)', () => {
  const sourceText = 'در ایسیو ME7.4.4 آدرس 0x1A4F0 و پین 64 مربوط به فشار 220 kPa است.';
  const sourceLedger = extractNumericInvariantLedger(sourceText);

  const fabricatedHexSection = makeIR(
    'sec-hex-fail',
    'تست جعل هگز',
    [
      {
        id: 'b1',
        kind: 'paragraph',
        sourceChunkIds: ['c1'],
        text: 'در ایسیو ME7.4.4 آدرس 0x1A4F0 و پین 64 برای فشار 220 kPa استفاده می‌شود و آدرس 0xDEAD1 به همراه 2B4F0 روی پین 99 نیز فعال است.',
      },
    ],
    { coveredKnowledgeUnitIds: ['ku1'] }
  );

  const gate = evaluateNumericInvariantGate({
    sectionIR: fabricatedHexSection,
    sourceText,
    sourceLedger,
  });

  assert.equal(gate.passed, false);
  const invHexIssues = gate.issues.filter((i) => i.kind === 'invented_hex_or_pin');
  assert.ok(invHexIssues.some((i) => i.offendingToken === '0xDEAD1'), 'Must reject invented 0xDEAD1');
  assert.ok(invHexIssues.some((i) => i.offendingToken === '0x2B4F0'), 'Must reject invented WinOLS 2B4F0');
  assert.ok(invHexIssues.some((i) => i.offendingToken === 'Pin 99'), 'Must reject invented Pin 99');
});

test('Mechanism 1c: Stage 4 rejects unit conversion (220 kPa -> 2.2 bar) & allows derived calculation inside formula block only', () => {
  const sourceText = 'در ایسیو ME7.4.4 آدرس 0x1A4F0 دارای فشار بوست 220 kPa و Factor: 0.039 است.';
  const sourceLedger = extractNumericInvariantLedger(sourceText);
  const chunks: HarnessSourceChunk[] = [makeChunk('c1', 'src.txt', sourceText)];

  const convertedUnitSection = makeIR(
    'sec-unit-fail',
    'تست تبدیل واحد',
    [
      {
        id: 'b1',
        kind: 'paragraph',
        sourceChunkIds: ['c1'],
        text: 'در ایسیو ME7.4.4 آدرس 0x1A4F0 فشار برابر با 2.2 bar و ضریب Factor: 0.039 ثبت شده است.',
      },
    ],
    { coveredKnowledgeUnitIds: ['ku1'] }
  );

  const unitGate = evaluateNumericInvariantGate({
    sectionIR: convertedUnitSection,
    sourceText,
    sourceLedger,
  });
  assert.equal(unitGate.passed, false);
  assert.ok(
    unitGate.issues.some((i) => i.kind === 'unit_mismatch_or_conversion'),
    'Must reject kPa -> bar conversion'
  );

  const validWithFormula = makeIR(
    'sec-formula-ok',
    'تست بلوک فرمول مجاز',
    [
      {
        id: 'b1',
        kind: 'paragraph',
        sourceChunkIds: ['c1'],
        text: 'در ایسیو ME7.4.4 در آدرس 0x1A4F0 مقدار فشار مطلق بوست دقیقاً 220 kPa با ضریب Factor: 0.039 قفل شده است.',
      },
      {
        id: 'b2',
        kind: 'formula',
        sourceChunkIds: ['c1'],
        latex: 'P_{raw} = 220 / 0.039 \\approx 5641',
        readable: 'محاسبه خام فشار از روی مقدار مرجع: 220 / 0.039 = 5641 kPa',
      },
    ],
    { coveredKnowledgeUnitIds: ['ku1'] }
  );

  const formulaGate = evaluateNumericInvariantGate({
    sectionIR: validWithFormula,
    sourceText,
    sourceLedger,
  });
  assert.equal(formulaGate.passed, true, 'Formula block calculation must be allowed when source values remain locked');

  const l1FormulaRes = runLayer1DeterministicGuard(validWithFormula, chunks, makeGlossary(), {
    validationDomain: 'ecu_winols',
    requireAllChunksCovered: true,
    minWordRatio: 0.1,
    minWordRatioWhenEntitiesPreserved: 0.1,
  });
  assert.equal(l1FormulaRes.passed, true, 'Layer 1 guard must also permit derived formula block values');

  const badHexInFormula = makeIR('sec-formula-badhex', 'هگز جعلی در فرمول', [
    {
      id: 'b1',
      kind: 'paragraph',
      sourceChunkIds: ['c1'],
      text: 'در ایسیو ME7.4.4 در آدرس 0x1A4F0 فشار 220 kPa و Factor: 0.039 است.',
    },
    {
      id: 'b2',
      kind: 'formula',
      sourceChunkIds: ['c1'],
      readable: 'مقدار خوانده‌شده از 0xBEEF برابر با 5641 kPa',
    },
  ]);
  const badHexGate = evaluateNumericInvariantGate({
    sectionIR: badHexInFormula,
    sourceText,
    sourceLedger,
  });
  assert.equal(badHexGate.passed, false);
  assert.ok(badHexGate.issues.some((i) => i.kind === 'invented_hex_or_pin' && i.offendingToken === '0xBEEF'));
});

test('Mechanism 2: SROM conditionalModifiers & causalDirection extraction and LSPI MontageLie detection', () => {
  assert.ok(
    STAGE2_EXTRACTION_RESPONSE_SCHEMA.properties.units.items.required.includes('conditionalModifiers')
  );
  assert.ok(
    STAGE2_EXTRACTION_RESPONSE_SCHEMA.properties.units.items.required.includes('causalDirection')
  );

  const lspiQuote =
    'ریتارد جرقه برای کنترل دتونیشن مؤثر است اما برای پیش‌اشتعالی LSPI بی‌اثر است و فقط اگر در دمای بالاتر از 90 درجه باک پر شود ریسک کاهش می‌یابد.';
  const extracted = extractConditionalModifiersAndCausal(lspiQuote);
  assert.ok(extracted.conditionalModifiers.length >= 2, 'Should extract conditional modifiers and inefficacy tag');
  assert.ok(
    extracted.conditionalModifiers.some((m) => m.includes('بی‌اثر')),
    'Should extract بی‌اثر modifier'
  );
  assert.ok(
    extracted.conditionalModifiers.some((m) => m.includes('فقط اگر')),
    'Should extract فقط اگر modifier'
  );

  const rawKu: KnowledgeUnit = {
    id: 'ku-lspi',
    kind: 'ReasoningBlock',
    reasoningSubtype: 'causal_chain',
    titleFa: 'تمایز دتونیشن و LSPI',
    contentFa: lspiQuote,
    decontextualizedText: lspiQuote,
    subjectPrefix: 'کنترل پیش‌اشتعالی LSPI',
    sourceSpanIds: ['S_001'],
    verbatimQuote: lspiQuote,
    lockedTokens: [],
    conditionalModifiers: [],
    causalDirection: '',
    prerequisites: [],
    complexityLevel: 7,
    clusterId: 'lspi_knock',
    clusterTitleFa: 'احتراق غیرعادی',
    relatedTerms: ['LSPI', 'دتونیشن'],
  };
  const normalizedKu = normalizeKnowledgeUnitInvariants(rawKu);
  assert.ok(normalizedKu.conditionalModifiers.length >= 2);
  assert.notEqual(normalizedKu.causalDirection, 'بدون جهت علّی خاص');

  const montageLieIR = makeIR('sec-lspi-lie', 'تست مونتاژ دروغین LSPI', [
    {
      id: 'b1',
      kind: 'paragraph',
      sourceChunkIds: ['c1'],
      text: 'تنظیم ریتارد جرقه بسیار ساده است و برای کنترل دتونیشن و LSPI هر دو را حل می‌کند.',
    },
  ]);

  const driftBad = auditSromCausalAndConditionalDrift({
    sectionIR: montageLieIR,
    assignedKnowledgeUnits: [normalizedKu],
  });
  assert.equal(driftBad.passed, false);
  assert.ok(
    driftBad.findings.some((f) => f.driftType === 'inefficacy_negation_lost'),
    'Must flag MontageLie losing بی‌اثر distinction on LSPI'
  );
  assert.ok(
    driftBad.findings.some((f) => f.driftType === 'dropped_conditional_modifier'),
    'Must flag dropped فقط اگر conditional modifier'
  );

  const faithfulIR = makeIR('sec-lspi-ok', 'تست حفظ قید LSPI', [
    {
      id: 'b1',
      kind: 'paragraph',
      sourceChunkIds: ['c1'],
      text: 'ریتارد جرقه صرفاً برای مهار دتونیشن مؤثر است اما برای پیش‌اشتعالی سرعت پایین (LSPI) کاملاً بی‌اثر است و فقط اگر در دمای بالاتر از 90 درجه ترکیب بهینه شود ریسک کاهش می‌یابد.',
    },
  ]);

  const driftOk = auditSromCausalAndConditionalDrift({
    sectionIR: faithfulIR,
    assignedKnowledgeUnits: [normalizedKu],
  });
  assert.equal(driftOk.passed, true, 'Faithful SROM preservation must pass audit');
});

test('Mechanism 3: Stateless Primacy/Recency Bookending, locked prefixHash & INSUFFICIENT_SOURCE_DATA non-halting gap recording', () => {
  const glossary = makeGlossary();
  const pedState: PedagogicalState = {
    taughtConcepts: [{ concept: 'آوانس جرقه', sectionId: 'sec-0', summaryFa: 'زاویه جرقه‌زنی پیش از TDC' }],
    lockedGlossaryAndSymbols: [{ symbolOrTerm: 'AFR', canonicalDefinitionFa: 'نسبت هوا به سوخت', unit: 'AFR', lockedInSectionId: 'sec-0' }],
    updatedAt: '2026-01-01T00:00:00Z',
  };
  const sourceSpans: SourceSpan[] = [
    {
      spanId: 'S_001',
      sourceFileId: 'f1',
      fileName: 'ecu.txt',
      lineStart: 1,
      lineEnd: 2,
      text: 'پین 64 در آدرس 0x1A4F0 با فشار 220 kPa کار می‌کند.',
      isEmpty: false,
      lockedTokenRefs: [],
    },
  ];
  const chunks: HarnessSourceChunk[] = [
    makeChunk('c1', 'ecu.txt', 'پین 64 در آدرس 0x1A4F0 با فشار 220 kPa کار می‌کند.'),
  ];

  const prompt1 = buildStatelessAuthorPrompt({
    glossary,
    section: makeSection({ sectionId: 'sec-1' }),
    sourceChunks: chunks,
    rollingSummary: makeRollingSummary(),
    pedagogicalState: pedState,
    sourceSpans,
  });
  const prompt2 = buildStatelessAuthorPrompt({
    glossary,
    section: makeSection({ sectionId: 'sec-2', title: 'بخش دوم' }),
    sourceChunks: chunks,
    rollingSummary: makeRollingSummary(),
    pedagogicalState: pedState,
    sourceSpans,
  });

  assert.equal(prompt1.prefixHash, prompt2.prefixHash);
  assert.equal(prompt1.immutableCachedPrefix, prompt2.immutableCachedPrefix);
  assert.ok(prompt1.immutableCachedPrefix.includes('INSUFFICIENT_SOURCE_DATA'));

  const srcStart = prompt1.dynamicSuffix.indexOf('<source_chunks>');
  const srcEnd = prompt1.dynamicSuffix.indexOf('</source_chunks>');
  assert.ok(srcStart > 0 && srcEnd > srcStart);
  const beforeSource = prompt1.dynamicSuffix.slice(0, srcStart);
  const afterSource = prompt1.dynamicSuffix.slice(srcEnd);

  for (const needle of ['LivingGlossary', 'PedagogicalState', '0x1A4F0', 'Pin 64', '220 kPa', 'S_001']) {
    assert.ok(beforeSource.includes(needle), `Primacy anchor must contain "${needle}"`);
    assert.ok(afterSource.includes(needle), `Recency anchor must contain "${needle}"`);
  }
  assert.ok(afterSource.includes('INSUFFICIENT_SOURCE_DATA'));

  const gapSection = makeIR('sec-gap-honest', 'زیربخش دارای خلأ داده منبع', [
    {
      id: 'g1',
      kind: 'source_gap_flag',
      sourceChunkIds: ['c1'],
      gapReason: 'INSUFFICIENT_SOURCE_DATA: پین‌اوت سنسور اکسیژن دوم و آدرس هگز جدول سرد در متن منبع ذکر نشده است.',
      missingInfo: 'INSUFFICIENT_SOURCE_DATA: شماره پین و آدرس جدول گرم‌کن سنسور',
      text: 'INSUFFICIENT_SOURCE_DATA — به علت فقدان عدد و پین مستند در منبع، از حدس خودداری شد.',
    },
  ]);

  const richButMissingSource =
    'این بند فقط توضیحات کلی درباره اهمیت بررسی مدار سنسور دارد و هیچ عدد یا شماره پین و آدرس هگزی برای جدول گرم‌کن ارائه نکرده است تا نویسنده ناچار به اعلام کمبود داده منبع شود و از حدس و گمان مهندسی خودداری کند.';
  const mechGap = runMechanicalGenerationGates({
    sectionIR: gapSection,
    finishReason: 'STOP',
    sourceText: richButMissingSource,
    sourceWordCount: 45,
    expectedLockedTokens: [],
    assignedKnowledgeUnits: [],
  });
  assert.equal(mechGap.mechanicalGates.passed, true, 'INSUFFICIENT_SOURCE_DATA section must pass mechanical gates');
  assert.equal(mechGap.numericInvariantGatePassed, true);
  assert.equal(mechGap.insufficientSourceDataFlags.length, 1);

  const l1Gap = runLayer1DeterministicGuard(
    gapSection,
    [makeChunk('c1', 'ecu.txt', richButMissingSource)],
    glossary,
    { requireAllChunksCovered: true }
  );
  assert.equal(l1Gap.passed, true, 'Layer 1 guard must allow honest INSUFFICIENT_SOURCE_DATA flag without low_word_ratio or bailout error');

  const report = buildDefaultStage5Report({
    auditIntensityMode: 'full_3_layer',
    mechanicalResult: mechGap,
    layer1Passed: l1Gap.passed,
  });
  assert.equal(report.overallPassed, true);
  assert.equal((report.insufficientSourceDataFlags || []).length, 1);
});

test('Mechanism 4a: Chatty/Telegram scrubber & Stage 4 strict rejection on remaining "بگو درس بعدی" / "شاگرد من"', () => {
  const sourceText = 'در ایسیو ME7.4.4 آدرس 0x1A4F0 فشار 220 kPa را کنترل می‌کند و در صورت افت فشار باید نشتی منیفولد بررسی گردد تا احتراق کامل بماند.';
  const chattyIR = makeIR('sec-chatty', 'تست لحن چتی', [
    {
      id: 'b1',
      kind: 'paragraph',
      sourceChunkIds: ['c1'],
      text: 'در ایسیو ME7.4.4 آدرس 0x1A4F0 فشار 220 kPa را کنترل می‌کند و باید نشتی منیفولد بررسی شود تا احتراق دقیق و ایمن باقی بماند. بگو درس بعدی\nفوتر ممیزی هوش مصنوعی: تایید شد',
    },
    {
      id: 'b2',
      kind: 'callout_tip',
      sourceChunkIds: ['c1'],
      text: 'سلام شاگرد من! پارت ۱ از ۳ تمام شد، اگه سوالی داری بپرس.',
    },
  ]);

  const rawCheck = detectChattyToneRemnants(chattyIR);
  assert.ok(rawCheck.remnants.length >= 4, 'Must detect chatty phrases before scrubbing');
  assert.ok(rawCheck.issues.some((i) => i.kind === 'chatty_tone_detected'));

  const rawMech = runMechanicalGenerationGates({
    sectionIR: chattyIR,
    finishReason: 'STOP',
    sourceText,
    sourceWordCount: 24,
    expectedLockedTokens: [],
    assignedKnowledgeUnits: [],
  });
  assert.equal(rawMech.mechanicalGates.passed, false);
  assert.ok(rawMech.issues.some((i) => i.kind === 'chatty_tone_detected'));

  const scrubbed = scrubChattyToneFromSectionIR(chattyIR);
  assert.ok(scrubbed.scrubbedCount >= 4);
  const afterScrubCheck = detectChattyToneRemnants(scrubbed.sectionIR);
  assert.equal(afterScrubCheck.remnants.length, 0, 'Scrubbed IR should have zero chatty remnants');

  const sneakyMidSentenceIR = makeIR('sec-chatty-sneaky', 'تست باقی‌مانده چتی وسط جمله', [
    {
      id: 'b1',
      kind: 'paragraph',
      sourceChunkIds: ['c1'],
      text: 'در این مرحله بگو درس بعدی چه موضوعی باشد تا روی 0x1A4F0 با فشار 220 kPa در ME7.4.4 کار کنیم.',
    },
  ]);
  const postScrubSneaky = scrubChattyToneFromSectionIR(sneakyMidSentenceIR);
  const postGateSneaky = runMechanicalGenerationGates({
    sectionIR: postScrubSneaky.sectionIR,
    finishReason: 'STOP',
    sourceText,
    sourceWordCount: 24,
    expectedLockedTokens: [],
    assignedKnowledgeUnits: [],
  });
  assert.equal(postGateSneaky.mechanicalGates.passed, false);
  assert.ok(
    (postGateSneaky.mechanicalGates.chattyToneRemnants || []).some((r) => r.includes('بگو درس بعدی')),
    'Residual mid-sentence "بگو درس بعدی" must cause strict Stage 4 rejection'
  );
});

test('Mechanism 4b: Blind CoVe & Layer 2 Judge zero-justification isolation + CoVe evaluation', () => {
  const sourceSpans: SourceSpan[] = [
    {
      spanId: 'S_001',
      sourceFileId: 'f1',
      fileName: 'ecu.txt',
      lineStart: 1,
      lineEnd: 2,
      text: 'آدرس نقشه جرقه 0x1A4F0 است و فشار مرجع 220 kPa می‌باشد.',
      isEmpty: false,
      lockedTokenRefs: [],
    },
  ];

  const blindPrompt = buildCoveBlindVerifierPrompt({
    sourceSpans,
    questions: [
      {
        id: 'q1',
        outputClaimFa: 'آدرس نقشه جرقه 0x1A4F0 و فشار 220 kPa است.',
        questionFa: 'آیا آدرس 0x1A4F0 و فشار 220 kPa در منبع آمده است؟',
      },
      {
        id: 'q2',
        outputClaimFa: 'پین 88 خروجی سنسور است.',
        questionFa: 'آیا پین 88 در منبع وجود دارد؟',
      },
    ],
  });

  assert.ok(blindPrompt.includes('[S_001]'));
  assert.ok(!blindPrompt.includes('authorReasoning'), 'Blind CoVe verifier must never receive author reasoning');
  assert.ok(blindPrompt.includes('هیچ دسترسی به متن توجیه یا استدلال نویسنده نداری'));

  const irWithProvenance = makeIR(
    'sec-judge',
    'تست داور',
    [
      {
        id: 'b1',
        kind: 'paragraph',
        sourceChunkIds: ['c1'],
        text: 'آدرس 0x1A4F0 دارای فشار 220 kPa است.',
      },
    ],
    {
      provenance: {
        prefixHash: 'pfx_SECRET_AUTHOR_JUSTIFICATION_TOKEN',
        authorModelUsed: 'gemini-2.5-pro',
        patchAttempts: 0,
        sourceChunkHashes: { c1: 'hash1' },
        auditedAt: '2026-01-01T00:00:00Z',
      },
    }
  );
  const judgePayload = buildLayer2JudgePrompt({
    section: makeSection(),
    sectionIR: irWithProvenance,
    sourceChunks: [makeChunk('c1', 'ecu.txt', sourceSpans[0].text)],
    glossary: makeGlossary(),
  });
  assert.ok(!judgePayload.dynamicSuffix.includes('SECRET_AUTHOR_JUSTIFICATION_TOKEN'));

  const coveFail = evaluateCoveVerificationResults({
    questions: [
      { id: 'q1', outputClaimFa: 'آدرس 0x1A4F0', questionFa: 'آدرس چیست؟' },
      { id: 'q2', outputClaimFa: 'پین 88', questionFa: 'آیا پین 88 هست؟' },
    ],
    verifications: [
      { id: 'q1', supportedBySource: true, contradictsSource: false, sourceSpanRef: 'S_001', noteFa: 'درست' },
      { id: 'q2', supportedBySource: false, contradictsSource: true, noteFa: 'در منبع نیست' },
    ],
  });
  assert.equal(coveFail.passed, false);
  assert.equal(coveFail.verifiedCount, 1);
  assert.equal(coveFail.failedCount, 1);

  const covePass = evaluateCoveVerificationResults({
    questions: [{ id: 'q1', outputClaimFa: 'آدرس 0x1A4F0', questionFa: 'آدرس چیست؟' }],
    verifications: [
      { id: 'q1', supportedBySource: true, contradictsSource: false, sourceSpanRef: 'S_001', noteFa: 'تایید' },
    ],
  });
  assert.equal(covePass.passed, true);
  assert.equal(covePass.verifiedCount, 1);
});
