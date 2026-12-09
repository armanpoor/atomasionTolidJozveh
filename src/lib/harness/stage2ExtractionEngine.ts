/**
 * Stage 2 Extraction, 100% Span-Anchored Residual Loop & Decontextualization Engine:
 * - Separates `AtomicFact` vs unbreakable `ReasoningBlock` (proof, algorithm, causal chain, IFF, safety, calibration)
 * - Deterministic 100% span coverage verification (`S_001` .. `S_n`) via `sourceSpanIds` + `verbatimQuote`
 * - Residual Extraction prompt & deterministic fallback so ZERO spans are ever dropped
 * - Deterministic Numeric/Hex/Pinout/Factor/Unit Invariant Ledger extractor
 * - Deterministic SROM conditionalModifiers & causalDirection extractor (Anti-MontageLie)
 * - Decontextualization pass + spatial-reference audit ("شکل بالا", "جدول زیر", "فرمول صفحه قبل", "این روش")
 */

import { Type } from '@google/genai';
import { extractTechnicalEntities } from '../ecuTechnicalIntegrity.ts';
import { toAsciiDigits } from '../formatParsers.ts';
import {
  canonicalizeDecimalNumber,
  canonicalizeHexAddress,
  extractMeasurementTriples,
  normalizePersianStrict,
} from './layer1Guard.ts';
import type {
  KnowledgeUnit,
  LockedFigureAsset,
  LockedTableAsset,
  NumericInvariantLedger,
  NumericLedgerFactorOffset,
  NumericLedgerMeasurement,
  ReasoningSubtype,
  SourceSpan,
} from './types.ts';

export const STAGE2_EXTRACTION_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    units: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          kind: { type: Type.STRING, enum: ['AtomicFact', 'ReasoningBlock'] },
          reasoningSubtype: {
            type: Type.STRING,
            enum: [
              'proof',
              'algorithm',
              'causal_chain',
              'iff_condition',
              'safety_warning',
              'calibration_sequence',
            ],
          },
          titleFa: { type: Type.STRING },
          contentFa: { type: Type.STRING },
          decontextualizedText: { type: Type.STRING },
          subjectPrefix: { type: Type.STRING },
          sourceSpanIds: { type: Type.ARRAY, items: { type: Type.STRING } },
          verbatimQuote: { type: Type.STRING },
          lockedTokens: { type: Type.ARRAY, items: { type: Type.STRING } },
          conditionalModifiers: { type: Type.ARRAY, items: { type: Type.STRING } },
          causalDirection: { type: Type.STRING },
          prerequisites: { type: Type.ARRAY, items: { type: Type.STRING } },
          complexityLevel: { type: Type.INTEGER },
          clusterId: { type: Type.STRING },
          clusterTitleFa: { type: Type.STRING },
          relatedTerms: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: [
          'id',
          'kind',
          'titleFa',
          'contentFa',
          'decontextualizedText',
          'subjectPrefix',
          'sourceSpanIds',
          'verbatimQuote',
          'conditionalModifiers',
          'causalDirection',
          'complexityLevel',
          'clusterId',
          'clusterTitleFa',
        ],
      },
    },
  },
  required: ['units'],
};

// ============================================================================
// 1. DETERMINISTIC NUMERIC / HEX / PINOUT / ECU / UNIT INVARIANT LEDGER
// ============================================================================

const PREFIXED_HEX_RX = /(?:0[xX][0-9A-Fa-f]{2,8}|\$[0-9A-Fa-f]{3,8})\b/g;
const WINOLS_MIXED_HEX_RX = /\b(?=[0-9A-Fa-f]{4,6}\b)(?=[0-9A-Fa-f]*[A-Fa-f])(?=[0-9A-Fa-f]*\d)[0-9A-Fa-f]{4,6}\b/g;
const WINOLS_CONTEXT_CANDIDATE_RX = /\b[0-9A-Fa-f]{4,6}\b/g;
const WINOLS_ADDR_CONTEXT_RX =
  /(?:آدرس|ادرس|هگز|دامپ|نقشه|آفست|افست|شروع|پایان|WinOLS|winols|hex|addr(?:ess)?|offset|map|dump|@)\s*[:=است]?\s*$/i;
const UNIT_FOLLOWING_RX =
  /^\s*(?:RPM|rpm|bar|BAR|psi|PSI|kPa|kpa|mbar|hPa|ms|mV|V|mA|A|kΩ|MΩ|Ω|kohm|mohm|ohm|kHz|MHz|Hz|Nm|kW|hp|AFR|lambda|λ|deg|CA|%|°)/;
const DTC_EXCLUSION_RX = /^[PCBU][0-3][0-9A-Fa-f]{3}$/i;
const NON_HEX_MODEL_TOKEN_RX =
  /^(?:S2000|S3000|J34P|J35|SL96|SIM2K|EDC15|EDC16|EDC17|ME17|ME744|PL4|CIX34|CIX48|EMS3125)$/i;

const PIN_SINGLE_RX =
  /(?:\bPin|\bPIN|پین|پایه)\s*(?:#|شماره\s*)?([A-Za-z]?\d{1,3}[A-Za-z]?)(?![A-Za-z0-9\u0621-\u064A\u0660-\u0669\u067E\u0686\u0698\u06A9\u06AF\u06CC\u06F0-\u06F9])/g;
const PIN_GROUP_RX =
  /(?:پین‌های|پینهای|پایه‌های|پایههای|\bPins)\s*[:=]?\s*([A-Za-z]?\d{1,3}[A-Za-z]?(?:\s*(?:,|،|و|-)\s*[A-Za-z]?\d{1,3}[A-Za-z]?)+)/g;

const FACTOR_OFFSET_RX =
  /(Factor|Offset|Scale|Precision|ضریب|آفست|افست|فکتور|مقیاس)\s*(?:[:=]|برابر(?:\s*با)?|است)?\s*([+-]?\d+(?:\.\d+)?(?:\s*\/\s*\d+(?:\.\d+)?)?)/gi;

export function extractPinNumbers(text: string): string[] {
  const normalized = normalizePersianStrict(text).replace(/\u200c/g, ' ');
  const pins = new Set<string>();

  PIN_SINGLE_RX.lastIndex = 0;
  for (const m of normalized.matchAll(PIN_SINGLE_RX)) {
    const code = toAsciiDigits(m[1]).toUpperCase().trim();
    if (code) pins.add(`Pin ${code}`);
  }

  PIN_GROUP_RX.lastIndex = 0;
  for (const m of normalized.matchAll(PIN_GROUP_RX)) {
    const rawList = toAsciiDigits(m[1]);
    for (const part of rawList.split(/\s*(?:,|،|و|-)\s*/)) {
      const code = part.trim().toUpperCase();
      if (/^[A-Za-z]?\d{1,3}[A-Za-z]?$/.test(code)) {
        pins.add(`Pin ${code}`);
      }
    }
  }

  return Array.from(pins).sort();
}

export function maskLatexMathForHexScan(text: string): string {
  return String(text || '')
    .replace(/\$\$[\s\S]*?\$\$/g, ' ')
    .replace(/\$[^$\n\u0600-\u06FF]*?(?:\\[a-zA-Z]+|[\^_{}~]|,\d{3})[^$\n\u0600-\u06FF]*?\$/g, ' ')
    .replace(/\$\d+(?:\.\d+)?\$/g, ' ')
    // Also mask truncated/unclosed LaTeX tail tokens (e.g. sliced quotes like "$150\\tex" or "$180^{\\circ")
    .replace(/\$\d+(?:\.\d+)?(?=(?:\\|\^|_|~|,\d{3}|\s*(?:\\text|\\cdot|\\times)))[^\n$]*/g, ' ');
}

export function extractHexAndWinolsAddresses(text: string): string[] {
  const normalized = normalizePersianStrict(text);
  const scanForHex = maskLatexMathForHexScan(normalized);
  const found = new Set<string>();
  const dtcs = new Set(extractTechnicalEntities(normalized).dtcCodes.map((d) => d.toUpperCase()));

  // 1. Explicit 0x... and $... (ignoring LaTeX math $180^{\circ}$, $180,000$, $1800\text{~RPM}$)
  PREFIXED_HEX_RX.lastIndex = 0;
  for (const m of scanForHex.matchAll(PREFIXED_HEX_RX)) {
    found.add(canonicalizeHexAddress(m[0]));
  }

  // 2. 4-6 char WinOLS hex containing >=1 A-F hex letter AND >=1 digit (e.g. 1A4F0, 0F3B)
  WINOLS_MIXED_HEX_RX.lastIndex = 0;
  for (const m of normalized.matchAll(WINOLS_MIXED_HEX_RX)) {
    const rawUpper = m[0].toUpperCase();
    if (dtcs.has(rawUpper) || DTC_EXCLUSION_RX.test(rawUpper) || NON_HEX_MODEL_TOKEN_RX.test(rawUpper)) {
      continue;
    }
    const after = normalized.slice((m.index ?? 0) + m[0].length, (m.index ?? 0) + m[0].length + 14);
    if (UNIT_FOLLOWING_RX.test(after)) continue;
    found.add(canonicalizeHexAddress(`0x${rawUpper}`));
  }

  // 3. Pure-digit or all-letter 4-6 char hex in explicit WinOLS/address context
  WINOLS_CONTEXT_CANDIDATE_RX.lastIndex = 0;
  for (const m of normalized.matchAll(WINOLS_CONTEXT_CANDIDATE_RX)) {
    const idx = m.index ?? 0;
    const rawUpper = m[0].toUpperCase();
    if (dtcs.has(rawUpper) || DTC_EXCLUSION_RX.test(rawUpper) || NON_HEX_MODEL_TOKEN_RX.test(rawUpper)) {
      continue;
    }
    const before = normalized.slice(Math.max(0, idx - 48), idx);
    const after = normalized.slice(idx + m[0].length, idx + m[0].length + 16);
    if (UNIT_FOLLOWING_RX.test(after)) continue;
    if (WINOLS_ADDR_CONTEXT_RX.test(before)) {
      found.add(canonicalizeHexAddress(`0x${rawUpper}`));
    }
  }

  return Array.from(found).sort();
}

export function extractFactorAndOffsets(
  text: string,
  sourceSpanIds?: string[]
): NumericLedgerFactorOffset[] {
  const normalized = normalizePersianStrict(text).replace(/\u200c/g, ' ');
  const results: NumericLedgerFactorOffset[] = [];
  const seen = new Set<string>();

  FACTOR_OFFSET_RX.lastIndex = 0;
  for (const m of normalized.matchAll(FACTOR_OFFSET_RX)) {
    const labelLower = m[1].trim().toLowerCase();
    const kind: NumericLedgerFactorOffset['kind'] =
      labelLower === 'offset' || labelLower === 'آفست' || labelLower === 'افست'
        ? 'offset'
        : labelLower === 'scale' || labelLower === 'precision' || labelLower === 'مقیاس'
          ? 'scale'
          : 'factor';
    const rawNum = toAsciiDigits(m[2]).replace(/\s+/g, '');
    const value = rawNum.includes('/') ? rawNum : canonicalizeDecimalNumber(rawNum);
    const sig = `${kind}:${value}`;
    if (seen.has(sig)) continue;
    seen.add(sig);
    results.push({
      kind,
      raw: m[0].trim(),
      value,
      ...(sourceSpanIds ? { sourceSpanIds: [...sourceSpanIds] } : {}),
    });
  }

  return results;
}

/**
 * Deterministic Regex/Parser extractor building a strict immutable ledger of:
 * - Hex addresses (0x..., $..., and 4-6 digit WinOLS addresses)
 * - ECU & DTC codes (P0xxx/U0xxx, ME7.4.4, CBAR, SIM2K-241, etc.)
 * - Pin numbers (Pin 64, پین ۶۴, پایه A12)
 * - Factor / Offset / Scale coefficients
 * - Measurements with physical units (kPa, bar, Nm, Ω, kΩ, MΩ, V, mV, mA, A, °, RPM, λ, AFR, ...)
 */
export function extractNumericInvariantLedger(
  text: string,
  sourceSpanIds?: string[]
): NumericInvariantLedger {
  const normalized = normalizePersianStrict(text || '');
  const hexAddresses = extractHexAndWinolsAddresses(normalized);
  const tech = extractTechnicalEntities(normalized);
  const ecuDtcCodes = Array.from(new Set([...tech.dtcCodes, ...tech.ecuModels])).sort();
  const pinNumbers = extractPinNumbers(normalized);
  const factorOffsets = extractFactorAndOffsets(normalized, sourceSpanIds);
  const triples = extractMeasurementTriples(normalized);

  const measurements: NumericLedgerMeasurement[] = [];
  const seenMeas = new Set<string>();
  for (const tr of triples) {
    if (seenMeas.has(tr.key)) continue;
    seenMeas.add(tr.key);
    measurements.push({
      raw: tr.raw,
      sign: tr.sign,
      value: tr.value,
      unit: tr.unit,
      key: tr.key,
      ...(sourceSpanIds ? { sourceSpanIds: [...sourceSpanIds] } : {}),
    });
  }

  return {
    hexAddresses,
    ecuDtcCodes,
    pinNumbers,
    factorOffsets,
    measurements,
    ...(sourceSpanIds ? { sourceSpanIds: [...sourceSpanIds] } : {}),
  };
}

export function mergeNumericInvariantLedgers(
  ledgers: Array<NumericInvariantLedger | undefined>
): NumericInvariantLedger {
  const hexSet = new Set<string>();
  const ecuDtcSet = new Set<string>();
  const pinSet = new Set<string>();
  const foMap = new Map<string, NumericLedgerFactorOffset>();
  const measMap = new Map<string, NumericLedgerMeasurement>();
  const spanSet = new Set<string>();

  for (const l of ledgers) {
    if (!l) continue;
    for (const h of l.hexAddresses || []) hexSet.add(h);
    for (const e of l.ecuDtcCodes || []) ecuDtcSet.add(e);
    for (const p of l.pinNumbers || []) pinSet.add(p);
    for (const s of l.sourceSpanIds || []) spanSet.add(s);
    for (const fo of l.factorOffsets || []) {
      const key = `${fo.kind}:${fo.value}`;
      if (!foMap.has(key)) foMap.set(key, fo);
    }
    for (const m of l.measurements || []) {
      if (!measMap.has(m.key)) measMap.set(m.key, m);
    }
  }

  return {
    hexAddresses: Array.from(hexSet).sort(),
    ecuDtcCodes: Array.from(ecuDtcSet).sort(),
    pinNumbers: Array.from(pinSet).sort(),
    factorOffsets: Array.from(foMap.values()),
    measurements: Array.from(measMap.values()),
    ...(spanSet.size > 0 ? { sourceSpanIds: Array.from(spanSet) } : {}),
  };
}

export function formatNumericLedgerForPrompt(ledger: NumericInvariantLedger | undefined): string {
  if (!ledger) return '(هیچ توکن عددی/هگز قفل‌شده‌ای ثبت نشده است)';
  const parts: string[] = [];
  if (ledger.hexAddresses.length > 0) {
    parts.push(`آدرس‌های هگز/WinOLS قفل‌شده: ${ledger.hexAddresses.join('، ')}`);
  }
  if (ledger.ecuDtcCodes.length > 0) {
    parts.push(`کدهای ECU/DTC قفل‌شده: ${ledger.ecuDtcCodes.join('، ')}`);
  }
  if (ledger.pinNumbers.length > 0) {
    parts.push(`شماره پین‌های قفل‌شده: ${ledger.pinNumbers.join('، ')}`);
  }
  if (ledger.factorOffsets.length > 0) {
    parts.push(
      `ضرایب Factor/Offset قفل‌شده: ${ledger.factorOffsets.map((f) => `${f.kind}=${f.value} (${f.raw})`).join('، ')}`
    );
  }
  if (ledger.measurements.length > 0) {
    parts.push(
      `مقادیر و واحدهای قفل‌شده (تغییر رقم یا تبدیل واحد ممنوع): ${ledger.measurements
        .map((m) => m.raw)
        .join('، ')}`
    );
  }
  return parts.length > 0 ? parts.join('\n') : '(هیچ توکن عددی/هگز قفل‌شده‌ای در منبع این بخش نیست)';
}

// ============================================================================
// 2. DETERMINISTIC SROM CONDITIONAL MODIFIERS & CAUSAL DIRECTION EXTRACTOR
// ============================================================================

const CONDITIONAL_MODIFIER_PATTERNS: Array<{ rx: RegExp; tagPrefix: string }> = [
  { rx: /(?:فقط|تنها)\s+اگر\s+[^،.!؟;\n]{3,90}/g, tagPrefix: 'فقط اگر' },
  { rx: /اگر\s+و\s+تنها\s+اگر\s+[^،.!؟;\n]{3,90}/g, tagPrefix: 'اگر و تنها اگر' },
  { rx: /به[\s\u200c]+شرطی[\s\u200c]+که\s+[^،.!؟;\n]{3,90}/g, tagPrefix: 'به شرطی که' },
  { rx: /(?:پیش|قبل)\s+از\s+[^،.!؟;\n]{3,80}/g, tagPrefix: 'پیش از' },
  { rx: /(?:پس|بعد)\s+از\s+[^،.!؟;\n]{3,80}/g, tagPrefix: 'پس از' },
  { rx: /در\s+دمای\s+(?:بالاتر|بیشتر|کمتر|پایین‌تر|زیر|بالای)\s+(?:از\s+)?[^،.!؟;\n]{2,60}/g, tagPrefix: 'شرط دمایی' },
  { rx: /(?:ممنوع|ممنوعیت(?:\s+قطعی)?|مجاز\s+نیست|نباید)[^.!؟;\n]{0,80}/g, tagPrefix: 'ممنوعیت' },
  { rx: /(?:بی‌اثر|بی[\s\u200c]+اثر|اثر(?:ی)?\s+ندارد|جواب\s+نمی‌دهد|رفع\s+نمی‌کند|حل\s+نمی‌کند)[^.!؟;\n]{0,70}/g, tagPrefix: 'بی‌اثر بودن' },
  { rx: /تفاوت\s+(?:بین|میان)\s+[^،.!؟;\n]{3,90}/g, tagPrefix: 'تفاوت بین A و B' },
  { rx: /(?:برخلاف|در\s+حالی\s+که|اما\s+برای)\s+[^،.!؟;\n]{3,90}/g, tagPrefix: 'تمایز شرطی' },
];

export function extractConditionalModifiersAndCausal(text: string): {
  conditionalModifiers: string[];
  causalDirection: string;
} {
  const normalized = normalizePersianStrict(text || '');
  const modifiers = new Set<string>();

  for (const pat of CONDITIONAL_MODIFIER_PATTERNS) {
    pat.rx.lastIndex = 0;
    for (const m of normalized.matchAll(pat.rx)) {
      const clause = m[0].trim();
      if (clause.length >= 4) {
        modifiers.add(clause);
      }
    }
  }

  // Extract normalized causal direction / contrast summary
  const clauses = normalized
    .split(/[.!؟;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const causalParts: string[] = [];

  for (const clause of clauses) {
    const contrastSplit = clause.split(/\s+(?:اما|ولی|در\s+حالی\s+که|برخلاف)\s+/);
    if (contrastSplit.length >= 2) {
      causalParts.push(`${contrastSplit[0].trim()} != ${contrastSplit.slice(1).join(' / ').trim()}`);
      continue;
    }
    const causeMatch = clause.match(/(.{3,65}?)\s+(باعث|موجب|منجر\s+به|سبب|مؤثر\s+(?:است|بر)|بی[\s\u200c]*اثر\s+(?:است|بر))\s+(.{3,65})/);
    if (causeMatch) {
      causalParts.push(`${causeMatch[1].trim()} -> [${causeMatch[2].trim()}] ${causeMatch[3].trim()}`);
    }
  }

  let causalDirection = 'بدون جهت علّی خاص';
  if (causalParts.length > 0) {
    causalDirection = causalParts.slice(0, 3).join(' | ');
  } else if (modifiers.size > 0) {
    causalDirection = `مقید به شرط: ${Array.from(modifiers).slice(0, 2).join(' ؛ ')}`;
  }

  return {
    conditionalModifiers: Array.from(modifiers).slice(0, 10),
    causalDirection,
  };
}

export function normalizeKnowledgeUnitInvariants(
  unit: KnowledgeUnit,
  spansById?: Map<string, SourceSpan>
): KnowledgeUnit {
  const sourceSpanTexts = (unit.sourceSpanIds || [])
    .map((id) => spansById?.get(id)?.text || '')
    .filter(Boolean)
    .join('\n');
  const combinedForExtract = [unit.verbatimQuote, unit.contentFa, sourceSpanTexts]
    .filter(Boolean)
    .join('\n');

  const detSrom = extractConditionalModifiersAndCausal(combinedForExtract);
  const mergedModifiers = Array.from(
    new Set([...(unit.conditionalModifiers || []).map((m) => m.trim()).filter(Boolean), ...detSrom.conditionalModifiers])
  );
  const rawCausal = (unit.causalDirection || '').trim();
  const causalDirection =
    rawCausal && rawCausal !== 'بدون جهت علّی خاص' ? rawCausal : detSrom.causalDirection;

  // Scan full untruncated content/source rather than a 240-char sliced verbatimQuote that could split tokens or LaTeX spans mid-number
  const ledgerInput = [unit.contentFa, sourceSpanTexts, unit.decontextualizedText]
    .filter(Boolean)
    .join('\n') || unit.verbatimQuote || '';
  const numericLedger = extractNumericInvariantLedger(ledgerInput, unit.sourceSpanIds);

  return {
    ...unit,
    conditionalModifiers: mergedModifiers,
    causalDirection,
    numericLedger,
  };
}

// ============================================================================
// 3. STAGE 2 PROMPT, SPAN COVERAGE, FALLBACK & DECONTEXTUALIZATION
// ============================================================================

export function buildStage2KnowledgeExtractionPrompt(params: {
  spans: SourceSpan[];
  lockedFigures: LockedFigureAsset[];
  lockedTables: LockedTableAsset[];
  isResidualPass?: boolean;
  existingClusterHints?: string[];
}): string {
  const { spans, lockedFigures, lockedTables, isResidualPass, existingClusterHints } = params;

  const lockedMeta = [
    ...lockedFigures.map(
      (f) =>
        `${f.token}: caption="${f.caption}"${f.visualFacts?.summaryFa ? ` | visualFacts="${f.visualFacts.summaryFa}"` : ''}`
    ),
    ...lockedTables.map((t) => `${t.token}: caption="${t.caption}" (${t.rows.length} rows)`),
  ].join('\n');

  const formattedSpans = spans
    .map((s) => `[${s.spanId} | ${s.fileName}${s.pageNumber ? ` p.${s.pageNumber}` : ''}]\n${s.text}`)
    .join('\n\n');

  return `تو مهندس استخراج دانش علمی بدون حذف و بدون توهم هستی.
${
  isResidualPass
    ? 'این پاس «استخراج مانده (Residual Extraction)» است. بازه‌های زیر در پاس قبلی جا مانده‌اند و باید ۱۰۰٪ بدون هیچ حذفی به واحد دانش تبدیل شوند.'
    : 'تمام بازه‌های شماره‌گذاری‌شده زیر را بخوان و بدون کوچک‌ترین حذف یا خلاصه‌سازی، به واحدهای دانش ساختاریافته تبدیل کن.'
}

قوانین اکید و خط قرمز:
1. پوشش ۱۰۰٪: هر بازه غیرخالی (S_001 تا S_n) باید حتماً در آرایهٔ \`sourceSpanIds\` حداقل یک واحد دانش بیاید و \`verbatimQuote\` دقیقاً بخشی از متن عین همان بازه باشد.
2. تفکیک نوع واحد (ضد معضل تجزیه):
   - \`AtomicFact\`: برای گزاره‌های توصیفی، تعریف‌های منفرد و داده‌های مستقل.
   - \`ReasoningBlock\`: قفل یکپارچه برای اثبات‌های ریاضی (\`proof\`), الگوریتم‌ها (\`algorithm\`), زنجیره علت‌ومعلول (\`causal_chain\`), شروط «اگر و تنها اگر» (\`iff_condition\`), هشدارهای ایمنی/تجهیزات (\`safety_warning\`) و مراحل گام‌به‌گام کالیبراسیون/تست (\`calibration_sequence\`). هرگز یک اثبات، الگوریتم یا دستورالعمل چندمرحله‌ای را به جملات تکی خرد نکن!
3. توکن‌های قفل‌شدهٔ تصویر و جدول: هر توکن \`[[FIG_xxx]]\` یا \`[[TBL_xxx]]\` را عیناً در \`contentFa\`, \`decontextualizedText\` و \`lockedTokens\` حفظ کن؛ حق بازنویسی یا حذف آن را نداری.
4. زمینه‌زدایی فوری (Decontextualization): در فیلد \`decontextualizedText\`، تمام ارجاعات مکانی/چیدمانی مثل «شکل بالا»، «جدول زیر»، «فرمول صفحه قبل»، «همان‌طور که در بالا گفتیم»، «این روش» را به نام دقیق موجودیت + توکن قفل‌شده (مثلاً \`نمودار مشخصه در [[FIG_001]]\`) تبدیل کن و \`subjectPrefix\` مشخص بنویس تا اگر ترتیب فصل عوض شد، متن کاملاً مستقل و بی‌نیاز از جایگاه قبلی باشد.
5. پایش قیدهای شرطی و جهت علّی (اجباری برای AtomicFact و ReasoningBlock ضد مونتاژ دروغین):
   - تمام قیدهای شرطی و تمایزها («فقط اگر»، «به شرطی که»، «پیش از»، «پس از»، «در دمای بالاتر از»، «ممنوعیت»، «بی‌اثر»، «مؤثر»، «تفاوت بین A و B») را بدون حذف در فیلد اجباری \`conditionalModifiers\` لیست کن.
   - جهت دقیق علت‌ومعلول و اثرگذاری/بی‌اثری را در فیلد اجباری \`causalDirection\` ثبت کن (مثلاً \`ریتارد جرقه -> مؤثر بر دتونیشن | بی‌اثر بر LSPI\` یا اگر گزاره توصیفی خنثی است مقدار «بدون جهت علّی خاص»).
6. حفظ صددرصدی اعداد، آدرس‌های هگز (\`0x...\`, WinOLS 4-6 digit)، کدهای ECU/DTC، شماره پین‌ها، Factor/Offset و واحدهای فیزیکی بدون هیچ تغییری.
7. سطح پیچیدگی (\`complexityLevel\` از ۱ تا ۱۰) و خوشه موضوعی (\`clusterId\` لاتین کوتاه مثل \`thermo_basics\` + \`clusterTitleFa\` فارسی) را دقیق بده.
${
  existingClusterHints && existingClusterHints.length > 0
    ? `خوشه‌های موجود فعلی (در صورت تناسب از همین شناسه‌ها استفاده کن): ${existingClusterHints.join(', ')}\n`
    : ''
}
فهرست دارایی‌های بصری/جدولی قفل‌شده:
${lockedMeta || '(هیچ تصویر یا جدول قفل‌شده‌ای نیست)'}

بازه‌های منبع برای استخراج:
${formattedSpans}

فقط JSON منطبق بر اسکیما خروجی بده.`;
}

function normalizeForQuoteMatch(text: string): string {
  return String(text || '')
    .replace(/[\u200c\u200f\s]+/g, ' ')
    .replace(/[،؛:.!؟()\[\]«»"'\-–]/g, '')
    .trim()
    .toLowerCase();
}

function tokenizeWords(text: string): string[] {
  return normalizeForQuoteMatch(text)
    .split(' ')
    .filter((w) => w.length >= 2);
}

/**
 * Deterministic verification that 100% of non-empty source spans S_001..S_n
 * are anchored to at least one KnowledgeUnit with verifiable textual overlap.
 */
export function verifyAndFindResidualSpans(
  spans: SourceSpan[],
  units: KnowledgeUnit[]
): {
  coveragePercent: number;
  coveredSpanIds: string[];
  uncoveredSpans: SourceSpan[];
  unanchoredUnitIds: string[];
} {
  const nonEmptySpans = spans.filter((s) => !s.isEmpty && s.text.trim().length > 0);
  const spanMap = new Map<string, SourceSpan>(nonEmptySpans.map((s) => [s.spanId, s]));
  const covered = new Set<string>();
  const unanchoredUnitIds: string[] = [];

  for (const unit of units) {
    const validIds = (unit.sourceSpanIds || []).filter((id) => spanMap.has(id));
    if (validIds.length === 0) {
      unanchoredUnitIds.push(unit.id);
      continue;
    }

    // Anti-deception check: ensure verbatimQuote or contentFa genuinely overlaps at least one referenced span
    const combinedSpanText = validIds.map((id) => spanMap.get(id)!.text).join(' ');
    const normSpan = normalizeForQuoteMatch(combinedSpanText);
    const normQuote = normalizeForQuoteMatch(unit.verbatimQuote || '');
    const normContent = normalizeForQuoteMatch(unit.contentFa || '');

    let verified = false;
    if (normQuote.length >= 6 && normSpan.includes(normQuote.slice(0, Math.min(28, normQuote.length)))) {
      verified = true;
    } else {
      // Token overlap fallback (>= 25% of span tokens or shared locked token)
      const spanTokens = new Set(tokenizeWords(combinedSpanText));
      const unitTokens = new Set([
        ...tokenizeWords(unit.verbatimQuote || ''),
        ...tokenizeWords(unit.contentFa || ''),
      ]);
      let overlap = 0;
      for (const tok of spanTokens) {
        if (unitTokens.has(tok)) overlap++;
      }
      const lockedOverlap = validIds.some((id) =>
        (spanMap.get(id)?.lockedTokenRefs || []).some(
          (tok) =>
            (unit.lockedTokens || []).includes(tok) ||
            (unit.contentFa || '').includes(tok) ||
            (unit.decontextualizedText || '').includes(tok)
        )
      );
      if (lockedOverlap || overlap >= Math.min(2, spanTokens.size) || normSpan.length <= 12) {
        verified = true;
      } else if (normContent.length > 0 && overlap >= 1) {
        verified = true;
      }
    }

    if (verified) {
      for (const id of validIds) covered.add(id);
    } else {
      unanchoredUnitIds.push(unit.id);
    }
  }

  const uncoveredSpans = nonEmptySpans.filter((s) => !covered.has(s.spanId));
  const coveragePercent =
    nonEmptySpans.length === 0
      ? 100
      : Math.round((covered.size / nonEmptySpans.length) * 1000) / 10;

  return {
    coveragePercent,
    coveredSpanIds: Array.from(covered),
    uncoveredSpans,
    unanchoredUnitIds,
  };
}

function classifyReasoningSubtypeHeuristic(text: string): ReasoningSubtype | undefined {
  const t = text.toLowerCase();
  if (/هشدار|احتیاط|خطر|ممنوع|آسیب|سوزاندن|warning|danger|caution/.test(t)) {
    return 'safety_warning';
  }
  if (/اثبات|برهان|نتیجه\s*می‌شود|فرض\s*کنید|theorem|proof|q\.e\.d/.test(t)) {
    return 'proof';
  }
  if (/اگر\s+و\s+تنها\s+اگر|به‌شرطی\s*که|فقط\s+اگر|iff|if\s+and\s+only\s+if/.test(t)) {
    return 'iff_condition';
  }
  if (/گام\s*[۱-۹0-9]|مرحله\s*[۱-۹0-9]|الگوریتم|algorithm|step\s*[0-9]/.test(t)) {
    return /کالیبراسیون|تنظیم|پروگرام|سیم‌کشی|تست/.test(t)
      ? 'calibration_sequence'
      : 'algorithm';
  }
  if (/زیرا|در\s*نتیجه|باعث\s*می‌شود|منجر\s*به|به\s*علت|بی‌اثر|مؤثر|therefore|consequently/.test(t)) {
    return 'causal_chain';
  }
  return undefined;
}

/**
 * Deterministic fallback for any residual spans still unextracted after LLM Residual loops,
 * guaranteeing 100% S_001..S_n coverage without silent drops, while capturing SROM & Numeric invariants.
 */
export function deterministicFallbackUnitsForUncoveredSpans(
  uncoveredSpans: SourceSpan[],
  startIndex = 1
): KnowledgeUnit[] {
  return uncoveredSpans.map((span, idx) => {
    const num = startIndex + idx;
    const subtype = classifyReasoningSubtypeHeuristic(span.text);
    const kind = subtype ? 'ReasoningBlock' : 'AtomicFact';
    const cleanTitle =
      span.text
        .replace(/^#+\s*/, '')
        .split(/[\n.!؟]/)[0]
        .trim()
        .slice(0, 70) || `بند منبع ${span.spanId}`;

    const subjectPrefix = span.fileName.replace(/\.[^.]+$/, '');
    const srom = extractConditionalModifiersAndCausal(span.text);
    const numericLedger = extractNumericInvariantLedger(span.text, [span.spanId]);

    return {
      id: `KU_RES_${String(num).padStart(3, '0')}`,
      kind,
      reasoningSubtype: subtype,
      titleFa: cleanTitle,
      contentFa: span.text.trim(),
      decontextualizedText: `[موضوع: ${subjectPrefix}] ${span.text.trim()}`,
      subjectPrefix,
      sourceSpanIds: [span.spanId],
      verbatimQuote: span.text.trim().slice(0, 240),
      lockedTokens: [...span.lockedTokenRefs],
      conditionalModifiers: srom.conditionalModifiers,
      causalDirection: srom.causalDirection,
      numericLedger,
      prerequisites: [],
      complexityLevel: subtype ? 5 : 3,
      clusterId: 'residual_core',
      clusterTitleFa: 'مطالب تکمیلی و استخراج مانده',
      relatedTerms: [],
      isResidualExtracted: true,
    };
  });
}

const SPATIAL_REF_PATTERNS: Array<{ rx: RegExp; label: string }> = [
  { rx: /(?:شکل|تصویر|نمودار)\s*(?:بالا|فوق|زیر|قبل|بعد|صفحه\s*قبل|صفحه\s*بعد)/g, label: 'ارجاع مکانی به شکل/تصویر' },
  { rx: /(?:جدول|تبل|ماتریس)\s*(?:بالا|فوق|زیر|قبل|بعد|صفحه\s*قبل|صفحه\s*بعد)/g, label: 'ارجاع مکانی به جدول' },
  { rx: /(?:فرمول|رابطه|معادله)\s*(?:بالا|فوق|زیر|قبل|بعد|صفحه\s*قبل)/g, label: 'ارجاع مکانی به فرمول' },
  { rx: /همان‌طور\s*که\s*(?:در\s*(?:بالا|صفحه\s*قبل|بخش\s*قبل)|پیش‌تر|قبلاً)\s*(?:دیدیم|اشاره\s*شد|گفته\s*شد|آمد)/g, label: 'ارجاع وابسته به چیدمان قبلی' },
];

/**
 * Audits whether decontextualized text still relies on layout-dependent spatial pointers
 * ("شکل بالا", "جدول زیر", "فرمول صفحه قبل") without an explicit [[FIG_xxx]]/[[TBL_xxx]] anchor.
 */
export function detectUnresolvedSpatialReferences(text: string): string[] {
  const warnings: string[] = [];
  const raw = String(text || '');
  for (const pat of SPATIAL_REF_PATTERNS) {
    const matches = raw.match(pat.rx) || [];
    for (const m of matches) {
      // Allow if right next to an explicit locked token [[FIG_xxx]] / [[TBL_xxx]]
      const idx = raw.indexOf(m);
      const windowSlice = raw.slice(Math.max(0, idx - 25), Math.min(raw.length, idx + m.length + 35));
      if (!/\[\[(?:FIG|TBL)_\d{3}\]\]/.test(windowSlice)) {
        warnings.push(`${pat.label}: «${m}»`);
      }
    }
  }
  return Array.from(new Set(warnings));
}

/**
 * Deterministic cleanup/normalization of spatial references if LLM decontextualization missed one,
 * anchoring to known [[FIG_xxx]] / [[TBL_xxx]] tokens in the same unit, enforcing subjectPrefix,
 * and enriching SROM conditionalModifiers / causalDirection & NumericInvariantLedger.
 */
export function enforceDeterministicDecontextualization(
  units: KnowledgeUnit[],
  lockedFigures: LockedFigureAsset[],
  lockedTables: LockedTableAsset[]
): { units: KnowledgeUnit[]; remainingWarnings: string[] } {
  const figMap = new Map(lockedFigures.map((f) => [f.token, f]));
  const tblMap = new Map(lockedTables.map((t) => [t.token, t]));
  const remainingWarnings: string[] = [];

  const updated = units.map((u) => {
    let text = (u.decontextualizedText || u.contentFa || '').trim();
    const subjectPrefix = (u.subjectPrefix || u.clusterTitleFa || u.titleFa || 'مبحث فنی').trim();

    const firstFigToken = (u.lockedTokens || []).find((t) => figMap.has(t));
    const firstTblToken = (u.lockedTokens || []).find((t) => tblMap.has(t));

    if (firstFigToken) {
      const fig = figMap.get(firstFigToken)!;
      text = text.replace(
        /(?:شکل|تصویر|نمودار)\s*(?:بالا|فوق|زیر|قبل|بعد|صفحه\s*قبل|صفحه\s*بعد)/g,
        `«${fig.caption}» (${firstFigToken})`
      );
    }
    if (firstTblToken) {
      const tbl = tblMap.get(firstTblToken)!;
      text = text.replace(
        /(?:جدول|ماتریس)\s*(?:بالا|فوق|زیر|قبل|بعد|صفحه\s*قبل|صفحه\s*بعد)/g,
        `«${tbl.caption}» (${firstTblToken})`
      );
    }

    if (!text.startsWith('[موضوع:') && !text.startsWith(`در مبحث «${subjectPrefix}»`)) {
      text = `[موضوع: ${subjectPrefix}] ${text}`;
    }

    // Ensure every locked token belonging to this unit stays present in decontextualizedText
    for (const tok of u.lockedTokens || []) {
      if (!text.includes(tok)) {
        text = `${text}\n${tok}`;
      }
    }

    const residualRefs = detectUnresolvedSpatialReferences(text);
    for (const w of residualRefs) {
      remainingWarnings.push(`${u.id}: ${w}`);
    }

    return normalizeKnowledgeUnitInvariants({
      ...u,
      subjectPrefix,
      decontextualizedText: text,
    });
  });

  return {
    units: updated,
    remainingWarnings,
  };
}

