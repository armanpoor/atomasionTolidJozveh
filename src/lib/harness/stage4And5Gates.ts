/**
 * Stage 4 Mechanical Generation Gates & Stage 5 Multi-Layer Verification:
 * - Mechanical & Deterministic Gates (zero LLM trust):
 *   1) `finish_reason` truncation detector
 *   2) Lazy-elision detector ("و غیره", "به همین ترتیب", "ادامه در منبع", "...")
 *   3) Deterministic Numeric / Hex / Pinout / Factor / Unit Invariant Gate (Stage 4)
 *   4) Chatty/Telegram tone deterministic post-processing scrubber & rejection gate
 *   5) INSUFFICIENT_SOURCE_DATA honest gap flag awareness
 *   6) Minimum words-per-fact floor + 100% locked [[FIG_xxx]]/[[TBL_xxx]] & KnowledgeUnit coverage
 * - Stage 5 Audits:
 *   - SROM Structural Drift & Causal/Conditional Direction Monitor (Anti-MontageLie)
 *   - Blind Chain-of-Verification (CoVe): output-derived questions verified strictly against S_i without author reasoning
 *   - QAFactEval Reverse Blind QA & Misconception Audit
 */

import { Type } from '@google/genai';
import {
  normalizePersianStrict,
  UNIT_DIMENSION_FAMILIES,
} from './layer1Guard.ts';
import { evaluateOutputTruncation } from './orchestrationGuard.ts';
import {
  extractNumericInvariantLedger,
  mergeNumericInvariantLedgers,
} from './stage2ExtractionEngine.ts';
import type {
  AuditIntensityMode,
  BlindCoveClaimItem,
  KnowledgeUnit,
  Layer1Issue,
  MisconceptionFinding,
  NumericInvariantLedger,
  PedagogicalState,
  ReverseQaItem,
  SemanticBlock,
  SemanticSectionIR,
  SourceSpan,
  SromDriftFinding,
  Stage5AuditReport,
} from './types.ts';

const UNIT_TO_DIM: Record<string, string> = {};
for (const [dim, units] of Object.entries(UNIT_DIMENSION_FAMILIES)) {
  for (const u of units) UNIT_TO_DIM[u] = dim;
}

const LAZY_ELISION_PATTERNS: Array<{ rx: RegExp; label: string }> = [
  { rx: /(?:^|\s)و\s*غیره(?:\s|[،.!؟]|$)/g, label: 'و غیره' },
  { rx: /(?:^|\s)الی\s*آخر(?:\s|[،.!؟]|$)/g, label: 'الی آخر' },
  { rx: /به\s*همین\s*ترتیب(?:\s+الی\s*آخر)?/g, label: 'به همین ترتیب' },
  { rx: /ادامه\s*(?:مطلب\s*)?در\s*(?:منبع|فایل\s*اصلی|جزوه)/g, label: 'ادامه در منبع' },
  { rx: /برای\s*(?:خلاصه‌سازی|پرهیز\s*از\s*طولانی\s*شدن)\s*حذف\s*شد/g, label: 'حذف برای اختصار' },
  { rx: /\betc\.?(?:\s|$)/gi, label: 'etc.' },
  { rx: /\.{4,}|…{2,}/g, label: 'سه‌نقطه تکرارشونده (حذف متن)' },
];

const CHATTY_TONE_PATTERNS: Array<{ rx: RegExp; label: string; cleanLineOnlyRx?: RegExp }> = [
  { rx: /(?:^|[\s«"(])(?:شاگرد|دوست|هنرجوی)\s*(?:من|عزیز)(?:[\s.!؟»"),]|$)/g, label: 'خطاب چتی شاگرد/دوست من' },
  { rx: /بگو\s*درس\s*بعدی/g, label: 'بگو درس بعدی' },
  { rx: /بریم\s*(?:سراغ\s*)?درس\s*بعدی/g, label: 'بریم درس بعدی' },
  { rx: /(?:اگه|اگر)\s*س[وؤ]ال[ی]?\s*(?:داری|دارید)\s*بپرس(?:ید)?/g, label: 'اگه سوالی داری بپرس' },
  { rx: /س[وؤ]ال[ی]?\s*(?:بود|هست|داشتید)\s*بپرس(?:ید)?/g, label: 'سوالی بود بپرس' },
  { rx: /پارت\s*\d+\s*از\s*\d+/g, label: 'پارت X از Y' },
  { rx: /فوتر\s*ممیزی\s*هوش\s*مصنوعی[^\n]*/g, label: 'فوتر ممیزی هوش مصنوعی' },
  { rx: /تولید\s*شده\s*توسط\s*هوش\s*مصنوعی/g, label: 'امضای هوش مصنوعی' },
];

// Clean removable footer/standalone sign-offs for deterministic post-processing scrubbing
const CHATTY_SCRUB_PATTERNS: RegExp[] = [
  /(?:^|[.!؟\n]+\s*)فوتر\s*ممیزی\s*هوش\s*مصنوعی[^\n]*/g,
  /(?:^|[.!؟،\n]\s*)پارت\s*\d+\s*از\s*\d+(?:\s*(?:تمام\s*شد|به\s*پایان\s*رسید|[-–:|][^\n.]{0,30}))?[.!؟،]*/g,
  /(?:^|[.!؟،\n]\s*)(?:اگه|اگر)\s*س[وؤ]ال[ی]?\s*(?:داری|دارید)\s*بپرس(?:ید)?[.!؟\s]*(?=\n|$)/g,
  /(?:^|[.!؟\n]+\s*)(?:بگو|بریم(?:\s*سراغ)?)\s*درس\s*بعدی[.!؟\s]*(?=\n|$)/g,
  /(?:^|\s)(?:شاگرد|دوست|هنرجوی)\s*(?:من|عزیز)[،!:\s]*/g,
];

export function serializeSemanticBlocksText(blocks: SemanticBlock[]): string {
  const parts: string[] = [];
  for (const b of blocks) {
    if (b.title) parts.push(b.title);
    if (b.text) parts.push(b.text);
    if (Array.isArray(b.items)) parts.push(...b.items);
    if (Array.isArray(b.headers)) parts.push(...b.headers);
    if (Array.isArray(b.rows)) {
      for (const r of b.rows) {
        if (Array.isArray(r)) parts.push(...r);
      }
    }
    if (b.latex) parts.push(b.latex);
    if (b.readable) parts.push(b.readable);
    if (b.caption) parts.push(b.caption);
    if (b.gapReason) parts.push(b.gapReason);
    if (b.missingInfo) parts.push(b.missingInfo);
    if (b.lockedToken) parts.push(b.lockedToken);
  }
  return parts.join(' ').trim();
}

function getUniqueIRBlocks(sectionIR: SemanticSectionIR): SemanticBlock[] {
  const allBlocks = [
    ...(sectionIR.scaffoldingBlocks || []),
    ...(sectionIR.authoritativeCoreBlocks || []),
    ...(sectionIR.blocks || []),
  ];
  const uniqueMap = new Map<string, SemanticBlock>();
  for (const b of allBlocks) {
    if (!uniqueMap.has(b.id)) uniqueMap.set(b.id, b);
  }
  return Array.from(uniqueMap.values());
}

function serializeSingleBlockText(b: SemanticBlock): string {
  const parts: string[] = [];
  if (b.title) parts.push(b.title);
  if (b.text) parts.push(b.text);
  if (Array.isArray(b.items)) parts.push(...b.items);
  if (Array.isArray(b.headers) && b.headers.length > 0) parts.push(b.headers.join(' | '));
  if (Array.isArray(b.rows)) {
    for (const r of b.rows) {
      if (Array.isArray(r) && r.length > 0) parts.push(r.join(' | '));
    }
  }
  if (b.latex) parts.push(b.latex);
  if (b.readable) parts.push(b.readable);
  if (b.caption) parts.push(b.caption);
  if (b.gapReason) parts.push(b.gapReason);
  if (b.missingInfo) parts.push(b.missingInfo);
  return parts.join('\n').trim();
}

export function extractInsufficientSourceDataFlags(sectionIR: SemanticSectionIR): string[] {
  const flags: string[] = [];
  for (const b of getUniqueIRBlocks(sectionIR)) {
    if (b.kind === 'source_gap_flag') {
      const combined = `${b.gapReason || ''} ${b.missingInfo || ''} ${b.text || ''}`.trim();
      if (/INSUFFICIENT_SOURCE_DATA/i.test(combined)) {
        flags.push(`[${b.id}] ${combined}`);
      }
    }
  }
  return flags;
}

// ============================================================================
// CHATTY-TONE / TELEGRAM DETERMINISTIC SCRUBBER & STAGE 4 REJECTION GATE
// ============================================================================

function scrubSingleStringChatty(raw: string): { text: string; removed: string[] } {
  const removed: string[] = [];
  // Normalize Persian lines while preserving newline boundaries so line/footer patterns match accurately
  let working = (raw || '')
    .split('\n')
    .map((line) => normalizePersianStrict(line))
    .join('\n');
  for (const rx of CHATTY_SCRUB_PATTERNS) {
    rx.lastIndex = 0;
    const matches = working.match(rx) || [];
    for (const m of matches) {
      const cleanMatch = m.trim();
      if (cleanMatch) removed.push(cleanMatch);
    }
    working = working.replace(rx, '\n');
  }
  working = working
    .replace(/[^\S\n]{2,}/g, ' ')
    .replace(/\n+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return { text: working, removed };
}

/**
 * Deterministic post-processing scrubber that strips trailing/standalone chatty & Telegram remnants
 * from SemanticSectionIR blocks. Stage 4 gate still validates afterwards and rejects if anything remains!
 */
export function scrubChattyToneFromSectionIR(sectionIR: SemanticSectionIR): {
  sectionIR: SemanticSectionIR;
  scrubbedCount: number;
  removedSnippets: string[];
  emptiedBlockIds: string[];
} {
  const removedSnippets: string[] = [];
  const emptiedBlockIds: string[] = [];
  let scrubbedCount = 0;

  const scrubBlock = (b: SemanticBlock): SemanticBlock => {
    const next: SemanticBlock = { ...b };
    let blockTouched = false;
    if (typeof b.title === 'string') {
      const res = scrubSingleStringChatty(b.title);
      if (res.removed.length > 0) {
        removedSnippets.push(...res.removed);
        scrubbedCount += res.removed.length;
        next.title = res.text;
        blockTouched = true;
      }
    }
    if (typeof b.text === 'string') {
      const res = scrubSingleStringChatty(b.text);
      if (res.removed.length > 0) {
        removedSnippets.push(...res.removed);
        scrubbedCount += res.removed.length;
        next.text = res.text;
        blockTouched = true;
      }
    }
    if (Array.isArray(b.items)) {
      next.items = b.items
        .map((it) => {
          const res = scrubSingleStringChatty(it);
          if (res.removed.length > 0) {
            removedSnippets.push(...res.removed);
            scrubbedCount += res.removed.length;
            blockTouched = true;
          }
          return res.text;
        })
        .filter(Boolean);
    }
    if (
      blockTouched &&
      (next.kind === 'paragraph' ||
        next.kind === 'callout_warning' ||
        next.kind === 'callout_tip' ||
        next.kind === 'callout_scaffolding') &&
      !(next.text || '').trim()
    ) {
      emptiedBlockIds.push(next.id);
    }
    return next;
  };

  const blocks = (sectionIR.blocks || []).map(scrubBlock);
  const scaffoldingBlocks = sectionIR.scaffoldingBlocks?.map(scrubBlock);
  const authoritativeCoreBlocks = sectionIR.authoritativeCoreBlocks?.map(scrubBlock);

  return {
    sectionIR: {
      ...sectionIR,
      blocks,
      ...(scaffoldingBlocks ? { scaffoldingBlocks } : {}),
      ...(authoritativeCoreBlocks ? { authoritativeCoreBlocks } : {}),
    },
    scrubbedCount,
    removedSnippets: Array.from(new Set(removedSnippets)),
    emptiedBlockIds: Array.from(new Set(emptiedBlockIds)),
  };
}

/**
 * Stage 4 deterministic gate checking EVERY block for remaining chatty/Telegram leftovers.
 */
export function detectChattyToneRemnants(sectionIR: SemanticSectionIR): {
  remnants: string[];
  issues: Layer1Issue[];
} {
  const remnants = new Set<string>();
  const issues: Layer1Issue[] = [];

  for (const block of getUniqueIRBlocks(sectionIR)) {
    const text = normalizePersianStrict(serializeSingleBlockText(block));
    if (!text) continue;
    for (const pat of CHATTY_TONE_PATTERNS) {
      pat.rx.lastIndex = 0;
      const matches = text.match(pat.rx) || [];
      if (matches.length > 0) {
        const snippet = (matches[0] ?? '').trim();
        remnants.add(`${pat.label}: «${snippet}»`);
        issues.push({
          id: `l1-chatty-${block.id}-${issues.length + 1}`,
          kind: 'chatty_tone_detected',
          severity: 'error',
          blockId: block.id,
          offendingToken: snippet,
          messageFa: `[chatty_tone_detected] باقی‌ماندهٔ لحن چتی/تلگرامی («${snippet}») در بلوک ${block.id} شناسایی شد و باید کاملاً حذف شود.`,
        });
      }
    }
  }

  return {
    remnants: Array.from(remnants),
    issues,
  };
}

// ============================================================================
// STAGE 4 DETERMINISTIC NUMERIC / HEX / PINOUT / UNIT INVARIANT GATE
// ============================================================================

/**
 * Deterministic Stage 4 Numeric/Hex/Pinout/Factor/Unit Invariant Gate:
 * (a) Zero locked source hex/pin/ECU/DTC/Factor/Offset/measurement may drop or change digits/units.
 * (b) Zero ungrounded new hex addresses (0x..., $..., 4-6 digit WinOLS) or pin numbers may be invented ANYWHERE;
 *     new numeric values outside explicit `formula` blocks trigger immediate error halt for surgical patch.
 */
export function evaluateNumericInvariantGate(params: {
  sectionIR: SemanticSectionIR;
  sourceText: string;
  sourceLedger?: NumericInvariantLedger;
}): {
  passed: boolean;
  sourceLedger: NumericInvariantLedger;
  issues: Layer1Issue[];
} {
  const sourceLedger = params.sourceLedger ?? extractNumericInvariantLedger(params.sourceText);
  const issues: Layer1Issue[] = [];

  const sourceHexSet = new Set(sourceLedger.hexAddresses);
  const sourcePinSet = new Set(sourceLedger.pinNumbers);
  const sourceEcuDtcSet = new Set(sourceLedger.ecuDtcCodes);
  const sourceFoKeys = new Set(sourceLedger.factorOffsets.map((f) => `${f.kind}:${f.value}`));
  const sourceMeasKeys = new Set(sourceLedger.measurements.map((m) => m.key));
  const sourceUnitSet = new Set(sourceLedger.measurements.map((m) => m.unit));
  const sourceUnitsByVal = new Map<string, Set<string>>();
  for (const m of sourceLedger.measurements) {
    const s = sourceUnitsByVal.get(m.value) || new Set<string>();
    s.add(m.unit);
    sourceUnitsByVal.set(m.value, s);
  }

  const nonMetaTexts: string[] = [];
  const allBlocks = getUniqueIRBlocks(params.sectionIR);

  for (const block of allBlocks) {
    const blockText = serializeSingleBlockText(block);
    if (!blockText) continue;

    if (block.kind === 'source_gap_flag' || block.kind === 'source_conflict_flag') {
      // Even in meta flags, check that no fake hex address or fake pin was invented
      const metaLedger = extractNumericInvariantLedger(blockText);
      for (const hex of metaLedger.hexAddresses) {
        if (!sourceHexSet.has(hex)) {
          issues.push({
            id: `l1-inv-hex-${block.id}-${hex}`,
            kind: 'invented_hex_or_pin',
            severity: 'error',
            blockId: block.id,
            offendingToken: hex,
            messageFa: `[invented_hex_or_pin] آدرس هگز جعلی «${hex}» در بلوک ${block.id} در منبع وجود ندارد.`,
          });
        }
      }
      for (const pin of metaLedger.pinNumbers) {
        if (!sourcePinSet.has(pin)) {
          issues.push({
            id: `l1-inv-pin-${block.id}-${pin}`,
            kind: 'invented_hex_or_pin',
            severity: 'error',
            blockId: block.id,
            offendingToken: pin,
            messageFa: `[invented_hex_or_pin] شماره پین جعلی «${pin}» در بلوک ${block.id} در منبع وجود ندارد.`,
          });
        }
      }
      continue;
    }

    nonMetaTexts.push(blockText);
    const blockLedger = extractNumericInvariantLedger(blockText);
    const isFormulaBlock = block.kind === 'formula';

    // (b1) Invented hex addresses or pin numbers are NEVER permitted (not even in formulas)
    for (const hex of blockLedger.hexAddresses) {
      if (!sourceHexSet.has(hex)) {
        issues.push({
          id: `l1-inv-hex-${block.id}-${hex}`,
          kind: 'invented_hex_or_pin',
          severity: 'error',
          blockId: block.id,
          offendingToken: hex,
          messageFa: `[invented_hex_or_pin] آدرس هگز «${hex}» در بلوک ${block.id} در دفترکل قفل‌شدهٔ منبع وجود ندارد (اختراع آدرس هگز ممنوع).`,
        });
      }
    }
    for (const pin of blockLedger.pinNumbers) {
      if (!sourcePinSet.has(pin)) {
        issues.push({
          id: `l1-inv-pin-${block.id}-${pin}`,
          kind: 'invented_hex_or_pin',
          severity: 'error',
          blockId: block.id,
          offendingToken: pin,
          messageFa: `[invented_hex_or_pin] شماره پین «${pin}» در بلوک ${block.id} در دفترکل قفل‌شدهٔ منبع وجود ندارد (اختراع پین‌اوت ممنوع).`,
        });
      }
    }

    // (b2) Formula blocks MAY perform explicit formula calculations cleanly; prose/table blocks MUST NOT invent values/units
    if (!isFormulaBlock) {
      for (const fo of blockLedger.factorOffsets) {
        if (!sourceFoKeys.has(`${fo.kind}:${fo.value}`)) {
          issues.push({
            id: `l1-inv-fo-${block.id}-${fo.raw}`,
            kind: 'hallucinated_technical_fact',
            severity: 'error',
            blockId: block.id,
            offendingToken: fo.raw,
            messageFa: `ضریب/آفست «${fo.raw}» در بلوک ${block.id} خارج از دفترکل قفل‌شدهٔ منبع است.`,
          });
        }
      }

      for (const m of blockLedger.measurements) {
        const unsignedOk =
          m.sign === '' && sourceMeasKeys.has(`${m.value}|${m.unit}`);
        const explicitPlusOk =
          m.sign === '+' && sourceMeasKeys.has(`${m.value}|${m.unit}`);
        if (sourceMeasKeys.has(m.key) || unsignedOk || explicitPlusOk) {
          continue;
        }
        const sameValueDiffUnit = sourceUnitsByVal.get(m.value);
        if (sameValueDiffUnit && !sameValueDiffUnit.has(m.unit)) {
          issues.push({
            id: `l1-unit-drift-${block.id}-${m.raw}`,
            kind: 'unit_mismatch_or_conversion',
            severity: 'error',
            blockId: block.id,
            offendingToken: m.raw,
            messageFa: `انحراف یا تبدیل غیرمجاز واحد در بلوک ${block.id}: «${m.raw}» به جای واحد اصلی منبع [${Array.from(sameValueDiffUnit).join(', ')}].`,
          });
          continue;
        }
        const dim = UNIT_TO_DIM[m.unit];
        const competingSourceUnit = dim
          ? Array.from(sourceUnitSet).find((su) => UNIT_TO_DIM[su] === dim && su !== m.unit)
          : undefined;
        if (competingSourceUnit) {
          issues.push({
            id: `l1-unit-conv-${block.id}-${m.raw}`,
            kind: 'unit_mismatch_or_conversion',
            severity: 'error',
            blockId: block.id,
            offendingToken: m.raw,
            messageFa: `تبدیل واحد غیرمجاز در بلوک ${block.id}: واحد «${m.unit}» (${m.raw}) به جای «${competingSourceUnit}» منبع آمده است.`,
          });
          continue;
        }
        issues.push({
          id: `l1-inv-meas-${block.id}-${m.raw}`,
          kind: 'hallucinated_technical_fact',
          severity: 'error',
          blockId: block.id,
          offendingToken: m.raw,
          messageFa: `مقدار فنی غیرمستند «${m.raw}» در بلوک ${block.id} خارج از دفترکل منبع و بیرون از بلوک فرمول است.`,
        });
      }

      for (const code of blockLedger.ecuDtcCodes) {
        if (!sourceEcuDtcSet.has(code)) {
          issues.push({
            id: `l1-inv-code-${block.id}-${code}`,
            kind: 'hallucinated_technical_fact',
            severity: 'error',
            blockId: block.id,
            offendingToken: code,
            messageFa: `کد ECU/DTC غیرمستند «${code}» در بلوک ${block.id} در منبع وجود ندارد.`,
          });
        }
      }
    }
  }

  // (a) Verify every locked item from sourceLedger survived intact across the rewritten section
  const fullOutLedger = extractNumericInvariantLedger(nonMetaTexts.join('\n'));
  const outHexSet = new Set(fullOutLedger.hexAddresses);
  const outPinSet = new Set(fullOutLedger.pinNumbers);
  const outCodeSet = new Set(fullOutLedger.ecuDtcCodes);
  const outFoKeys = new Set(fullOutLedger.factorOffsets.map((f) => `${f.kind}:${f.value}`));
  const outMeasKeys = new Set(fullOutLedger.measurements.map((m) => m.key));
  const outMeasUnits = new Set(fullOutLedger.measurements.map((m) => m.unit));

  for (const hex of sourceLedger.hexAddresses) {
    if (!outHexSet.has(hex)) {
      issues.push({
        id: `l1-miss-hex-${hex}`,
        kind: 'missing_technical_anchor',
        severity: 'error',
        offendingToken: hex,
        messageFa: `آدرس هگز قفل‌شدهٔ منبع «${hex}» در بازنویسی حذف یا دچار تغییر رقم شده است.`,
      });
    }
  }
  for (const pin of sourceLedger.pinNumbers) {
    if (!outPinSet.has(pin)) {
      issues.push({
        id: `l1-miss-pin-${pin}`,
        kind: 'missing_technical_anchor',
        severity: 'error',
        offendingToken: pin,
        messageFa: `شماره پین قفل‌شدهٔ منبع «${pin}» در بازنویسی حذف یا تغییر داده شده است.`,
      });
    }
  }
  for (const code of sourceLedger.ecuDtcCodes) {
    if (!outCodeSet.has(code)) {
      issues.push({
        id: `l1-miss-code-${code}`,
        kind: 'missing_technical_anchor',
        severity: 'error',
        offendingToken: code,
        messageFa: `کد ECU/DTC قفل‌شدهٔ منبع «${code}» در بازنویسی حفظ نشده است.`,
      });
    }
  }
  for (const fo of sourceLedger.factorOffsets) {
    if (!outFoKeys.has(`${fo.kind}:${fo.value}`)) {
      issues.push({
        id: `l1-miss-fo-${fo.raw}`,
        kind: 'missing_technical_anchor',
        severity: 'error',
        offendingToken: fo.raw,
        messageFa: `ضریب قفل‌شدهٔ «${fo.raw}» در بازنویسی حفظ نشده است.`,
      });
    }
  }
  for (const m of sourceLedger.measurements) {
    const matched =
      outMeasKeys.has(m.key) ||
      (m.sign === '' && outMeasKeys.has(`+${m.value}|${m.unit}`));
    if (!matched) {
      const dim = UNIT_TO_DIM[m.unit];
      const hasConvertedUnit = dim
        ? Array.from(outMeasUnits).some((ou) => UNIT_TO_DIM[ou] === dim && ou !== m.unit)
        : false;
      issues.push({
        id: `l1-miss-meas-${m.key}`,
        kind: hasConvertedUnit ? 'unit_mismatch_or_conversion' : 'missing_technical_anchor',
        severity: 'error',
        offendingToken: m.raw,
        messageFa: hasConvertedUnit
          ? `مقدار قفل‌شدهٔ «${m.raw}» در خروجی حذف شده و واحد معادل دیگری به جای آن نشسته است (تبدیل واحد غیرمجاز).`
          : `مقدار قفل‌شدهٔ «${m.raw}» از منبع در خروجی حفظ نشده یا رقم آن تغییر کرده است.`,
      });
    }
  }

  return {
    passed: issues.every((i) => i.severity !== 'error'),
    sourceLedger,
    issues,
  };
}

/**
 * Detects lazy-elision phrases in generated output that did NOT exist verbatim in the section's source text.
 */
export function detectLazyElisionPhrases(
  outputText: string,
  sourceText: string
): string[] {
  const found: string[] = [];
  const srcLower = (sourceText || '').toLowerCase();

  for (const pat of LAZY_ELISION_PATTERNS) {
    const matches = outputText.match(pat.rx) || [];
    if (matches.length === 0) continue;

    // Only flag if the source itself did NOT already contain this phrase at >= matching count
    const srcMatches = srcLower.match(pat.rx) || [];
    if (matches.length > srcMatches.length) {
      found.push(`${pat.label} (${matches.length}×)`);
    }
  }
  return Array.from(new Set(found));
}

/**
 * Evaluates word-density-per-fact floor to reject silent LLM over-summarization,
 * while permitting honest INSUFFICIENT_SOURCE_DATA refusal blocks without failing.
 */
export function evaluateWordsPerFactDensity(params: {
  outputText: string;
  assignedUnitsCount: number;
  sourceWordCount: number;
  hasInsufficientSourceDataFlag?: boolean;
}): {
  wordsPerFactRatio: number;
  minWordsPerFactRequired: number;
  passed: boolean;
} {
  const outputWords = params.outputText.split(/\s+/).filter(Boolean).length;
  const facts = Math.max(1, params.assignedUnitsCount);
  const wordsPerFactRatio = Math.round((outputWords / facts) * 10) / 10;

  if (params.hasInsufficientSourceDataFlag) {
    return {
      wordsPerFactRatio,
      minWordsPerFactRequired: 0,
      passed: outputWords >= 5,
    };
  }

  // Dual-layer output (scaffolding + scientific core) should NEVER compress below ~18 words/unit
  // unless the entire section's raw source itself is ultra-short (< 25 words total).
  const expectedFloorBySource =
    params.sourceWordCount < 25
      ? Math.max(6, Math.round((params.sourceWordCount * 0.7) / facts))
      : 18;
  const minWordsPerFactRequired = expectedFloorBySource;

  const passed =
    outputWords >= Math.max(10, Math.round(params.sourceWordCount * 0.65)) &&
    wordsPerFactRatio >= minWordsPerFactRequired;

  return {
    wordsPerFactRatio,
    minWordsPerFactRequired,
    passed,
  };
}

/**
 * Checks that every assigned [[FIG_xxx]] / [[TBL_xxx]] locked token and every assigned KnowledgeUnit ID
 * is preserved inside the drafted section IR.
 */
export function checkLockedTokensAndKnowledgeCoverage(params: {
  sectionIR: SemanticSectionIR;
  expectedLockedTokens: string[];
  expectedKnowledgeUnitIds: string[];
}): {
  missingLockedTokens: string[];
  figureTableCoveragePercent: number;
  uncoveredKnowledgeUnitIds: string[];
  knowledgeUnitCoveragePercent: number;
} {
  const allBlocks = [
    ...(params.sectionIR.scaffoldingBlocks || []),
    ...(params.sectionIR.authoritativeCoreBlocks || []),
    ...(params.sectionIR.blocks || []),
  ];
  const fullSerialized = serializeSemanticBlocksText(allBlocks);

  const missingLockedTokens = (params.expectedLockedTokens || []).filter((tok) => {
    const inText = fullSerialized.includes(tok);
    const inBlockProp = allBlocks.some((b) => b.lockedToken === tok || b.assetId === tok.replace(/[\[\]]/g, ''));
    return !inText && !inBlockProp;
  });

  const totalTokens = (params.expectedLockedTokens || []).length;
  const figureTableCoveragePercent =
    totalTokens === 0
      ? 100
      : Math.round(((totalTokens - missingLockedTokens.length) / totalTokens) * 1000) / 10;

  const coveredSet = new Set(params.sectionIR.coveredKnowledgeUnitIds || []);
  const expectedUnits = params.expectedKnowledgeUnitIds || [];
  const uncoveredKnowledgeUnitIds = expectedUnits.filter((uid) => !coveredSet.has(uid));
  const knowledgeUnitCoveragePercent =
    expectedUnits.length === 0
      ? 100
      : Math.round(((expectedUnits.length - uncoveredKnowledgeUnitIds.length) / expectedUnits.length) * 1000) / 10;

  return {
    missingLockedTokens,
    figureTableCoveragePercent,
    uncoveredKnowledgeUnitIds,
    knowledgeUnitCoveragePercent,
  };
}

/**
 * Runs all Stage 4 Mechanical Gates + Numeric Invariant Gate + Chatty-Tone Gate
 * and produces actionable Layer1Issues if anything failed.
 */
export function runMechanicalGenerationGates(params: {
  sectionIR: SemanticSectionIR;
  finishReason?: string | null;
  sourceText: string;
  sourceWordCount: number;
  expectedLockedTokens: string[];
  assignedKnowledgeUnits: KnowledgeUnit[];
  sourceLedger?: NumericInvariantLedger;
}): {
  issues: Layer1Issue[];
  mechanicalGates: Stage5AuditReport['mechanicalGates'];
  numericInvariantGatePassed: boolean;
  insufficientSourceDataFlags: string[];
  figureTableCoveragePercent: number;
  missingLockedTokens: string[];
  knowledgeUnitCoveragePercent: number;
  uncoveredKnowledgeUnitIds: string[];
} {
  const issues: Layer1Issue[] = [];
  const uniqueBlocks = getUniqueIRBlocks(params.sectionIR);
  const outputText = serializeSemanticBlocksText(uniqueBlocks);

  const insufficientSourceDataFlags = extractInsufficientSourceDataFlags(params.sectionIR);
  const hasInsufficientSourceDataFlag = insufficientSourceDataFlags.length > 0;

  const trunc = evaluateOutputTruncation({
    finishReason: params.finishReason,
    sectionId: params.sectionIR.sectionId,
  });
  if (trunc.issue) issues.push(trunc.issue);

  // Chatty/Telegram leftovers gate
  const chattyCheck = detectChattyToneRemnants(params.sectionIR);
  issues.push(...chattyCheck.issues);

  const lazyElisionPhrases = detectLazyElisionPhrases(outputText, params.sourceText);
  if (lazyElisionPhrases.length > 0) {
    issues.push({
      id: `l1-lazy-elision-${params.sectionIR.sectionId}`,
      kind: 'lazy_elision_detected',
      severity: 'error',
      messageFa: `[lazy_elision_detected] عبارات تنبلانهٔ حذف محتوا در خروجی مشاهده شد: ${lazyElisionPhrases.join('، ')}. تمامی نکات باید کامل نوشته شوند.`,
      offendingToken: lazyElisionPhrases[0],
    });
  }

  // Deterministic Numeric / Hex / Pinout / Factor / Unit Invariant Gate
  const combinedSourceLedger = mergeNumericInvariantLedgers([
    params.sourceLedger,
    extractNumericInvariantLedger(params.sourceText),
    ...params.assignedKnowledgeUnits.map((u) => u.numericLedger),
  ]);
  const numericGate = evaluateNumericInvariantGate({
    sectionIR: params.sectionIR,
    sourceText: params.sourceText,
    sourceLedger: combinedSourceLedger,
  });
  issues.push(...numericGate.issues);

  const density = evaluateWordsPerFactDensity({
    outputText,
    assignedUnitsCount: params.assignedKnowledgeUnits.length,
    sourceWordCount: params.sourceWordCount,
    hasInsufficientSourceDataFlag,
  });
  if (!density.passed) {
    issues.push({
      id: `l1-low-density-${params.sectionIR.sectionId}`,
      kind: 'low_fact_density',
      severity: 'error',
      messageFa: `[low_fact_density] نسبت کلمه به واحد دانش (${density.wordsPerFactRatio}) کمتر از حداقل مجاز (${density.minWordsPerFactRequired}) است و نشان‌دهندهٔ خلاصه‌سازی بیش از حد است.`,
    });
  }

  const cov = checkLockedTokensAndKnowledgeCoverage({
    sectionIR: params.sectionIR,
    expectedLockedTokens: params.expectedLockedTokens,
    expectedKnowledgeUnitIds: params.assignedKnowledgeUnits.map((u) => u.id),
  });

  if (cov.missingLockedTokens.length > 0) {
    issues.push({
      id: `l1-missing-locked-${params.sectionIR.sectionId}`,
      kind: 'missing_locked_asset_token',
      severity: 'error',
      messageFa: `[missing_locked_asset_token] توکن‌های قفل‌شدهٔ تصویر/جدول در خروجی حذف شده‌اند: ${cov.missingLockedTokens.join('، ')}`,
      offendingToken: cov.missingLockedTokens[0],
    });
  }

  if (
    !hasInsufficientSourceDataFlag &&
    params.assignedKnowledgeUnits.length > 0 &&
    cov.uncoveredKnowledgeUnitIds.length > 0 &&
    // Only strict-fail if coveredKnowledgeUnitIds array was actually emitted by the prompt mode
    Array.isArray(params.sectionIR.coveredKnowledgeUnitIds)
  ) {
    issues.push({
      id: `l1-missing-ku-${params.sectionIR.sectionId}`,
      kind: 'missing_knowledge_unit',
      severity: 'error',
      messageFa: `[missing_knowledge_unit] ${cov.uncoveredKnowledgeUnitIds.length} واحد دانش منبع در پوشش زیربخش جا افتاده است: ${cov.uncoveredKnowledgeUnitIds.slice(0, 5).join('، ')}`,
      offendingToken: cov.uncoveredKnowledgeUnitIds[0],
    });
  }

  return {
    issues,
    numericInvariantGatePassed: numericGate.passed,
    insufficientSourceDataFlags,
    mechanicalGates: {
      finishReason: params.finishReason ?? null,
      truncated: trunc.truncated,
      lazyElisionPhrases,
      chattyToneRemnants: chattyCheck.remnants,
      wordsPerFactRatio: density.wordsPerFactRatio,
      minWordsPerFactRequired: density.minWordsPerFactRequired,
      passed:
        !trunc.truncated &&
        lazyElisionPhrases.length === 0 &&
        chattyCheck.remnants.length === 0 &&
        numericGate.passed &&
        density.passed,
    },
    figureTableCoveragePercent: cov.figureTableCoveragePercent,
    missingLockedTokens: cov.missingLockedTokens,
    knowledgeUnitCoveragePercent: cov.knowledgeUnitCoveragePercent,
    uncoveredKnowledgeUnitIds: cov.uncoveredKnowledgeUnitIds,
  };
}

// ============================================================================
// STAGE 5 SROM STRUCTURAL DRIFT & CAUSAL/CONDITIONAL AUDIT (ANTI-MONTAGELIE)
// ============================================================================

const CONFLATION_OVERGENERALIZATION_RX =
  /(?:هر\s*دو(?:\s*مورد|\s*پدیده|\s*مشکل)?\s*را\s*(?:حل|برطرف|رفع|کنترل)\s*می‌کند|برای\s*هر\s*دو\s*(?:حالت|پدیده|مورد)?\s*م[وؤ]ثر\s*است|هر\s*دو\s*را\s*درمان\s*می‌کند)/;
const NEGATION_INEFFICACY_MARKER_RX =
  /(?:بی[\s\u200c]*اثر|اثر(?:ی)?\s*ندارد|م[وؤ]ثر\s*نیست|ناکارآمد|جواب\s*نمی‌دهد|حل\s*نمی‌کند|رفع\s*نمی‌کند|برطرف\s*نمی‌کند|کنترل\s*نمی‌کند|مانع\s*نمی‌شود|ممنوع|نباید|مجاز\s*نیست)/;

/**
 * Deterministically audits whether the rewritten output dropped SROM conditional modifiers
 * ("فقط اگر", "به شرطی که", "پیش از/پس از", "در دمای بالاتر از", "ممنوعیت", "بی‌اثر")
 * or conflated an effective-vs-ineffective contrast (e.g. knock vs LSPI).
 */
export function auditSromCausalAndConditionalDrift(params: {
  sectionIR: SemanticSectionIR;
  assignedKnowledgeUnits: KnowledgeUnit[];
}): {
  executed: boolean;
  findings: SromDriftFinding[];
  passed: boolean;
} {
  const uniqueBlocks = getUniqueIRBlocks(params.sectionIR).filter(
    (b) => b.kind !== 'source_gap_flag'
  );
  const outNormalized = normalizePersianStrict(serializeSemanticBlocksText(uniqueBlocks));
  const outWords = outNormalized.replace(/\u200c/g, ' ');
  const findings: SromDriftFinding[] = [];

  for (const u of params.assignedKnowledgeUnits || []) {
    const modifiers = (u.conditionalModifiers || []).map((m) => normalizePersianStrict(m)).filter(Boolean);
    const causalDir = normalizePersianStrict(u.causalDirection || '');
    const combinedUnitMeta = `${modifiers.join(' ')} ${causalDir} ${normalizePersianStrict(u.verbatimQuote || '')}`;

    if (modifiers.length === 0 && (!causalDir || causalDir === 'بدون جهت علّی خاص')) {
      continue;
    }

    // 1. Inefficacy / Contrast Polarity Loss (e.g. ignition retard effective for detonation, ineffective for LSPI -> "solves both")
    const hasInefficacySource = NEGATION_INEFFICACY_MARKER_RX.test(combinedUnitMeta.replace(/\u200c/g, ' '));
    if (hasInefficacySource) {
      const conflatedOutput = CONFLATION_OVERGENERALIZATION_RX.test(outWords);
      const outputHasNegation = NEGATION_INEFFICACY_MARKER_RX.test(outWords);
      if (conflatedOutput || !outputHasNegation) {
        findings.push({
          id: `srom-ineff-${u.id}`,
          unitId: u.id,
          severity: 'error',
          driftType: 'inefficacy_negation_lost',
          expectedModifiers: modifiers,
          expectedCausalDirection: causalDir,
          explanationFa: conflatedOutput
            ? `مونتاژ گمراه‌کننده در واحد ${u.id}: قید بی‌اثر بودن/نفی («${modifiers.join('؛ ')}») به تعمیم نادرست «هر دو را حل می‌کند/برای هر دو مؤثر است» تبدیل شده است.`
            : `حذف قید بی‌اثر بودن/نفی در واحد ${u.id}: متن بازنویسی‌شده قید بازدارنده یا بی‌اثری مندرج در «${causalDir || modifiers[0]}» را حفظ نکرده است.`,
          offendingExcerptFa: conflatedOutput ? outWords.match(CONFLATION_OVERGENERALIZATION_RX)?.[0] : undefined,
        });
      }
    }

    // 2. Conditional qualifiers check
    const hasIffOrOnlyIf = modifiers.some((m) => /(?:فقط|تنها)\s+اگر|اگر\s+و\s+تنها\s+اگر|به[\s\u200c]+شرطی[\s\u200c]+که/.test(m));
    if (hasIffOrOnlyIf) {
      const outHasCond =
        /(?:فقط|تنها)\s+(?:اگر|در\s*صورتی\s*که|در\s*صورت|زمانی\s*که)|اگر\s+و\s+تنها\s+اگر|به[\s\u200c]+شرطی[\s\u200c]+که|مشروط\s+به/.test(
          outWords
        );
      if (!outHasCond) {
        findings.push({
          id: `srom-cond-${u.id}`,
          unitId: u.id,
          severity: 'error',
          driftType: 'dropped_conditional_modifier',
          expectedModifiers: modifiers,
          expectedCausalDirection: causalDir,
          explanationFa: `حذف قید شرط ضروری در واحد ${u.id}: شرط «فقط اگر / به شرطی که» از بازنویسی حذف شده است.`,
        });
      }
    }

    const hasBefore = modifiers.some((m) => /(?:پیش|قبل)\s+از/.test(m));
    if (hasBefore && !/(?:پیش|قبل)\s+از|ابتدا/.test(outWords)) {
      findings.push({
        id: `srom-before-${u.id}`,
        unitId: u.id,
        severity: 'error',
        driftType: 'dropped_conditional_modifier',
        expectedModifiers: modifiers,
        expectedCausalDirection: causalDir,
        explanationFa: `حذف ترتیب زمانی «پیش از / قبل از» در واحد ${u.id}.`,
      });
    }

    const hasAfter = modifiers.some((m) => /(?:پس|بعد)\s+از/.test(m));
    if (hasAfter && !/(?:پس|بعد)\s+از|سپس/.test(outWords)) {
      findings.push({
        id: `srom-after-${u.id}`,
        unitId: u.id,
        severity: 'error',
        driftType: 'dropped_conditional_modifier',
        expectedModifiers: modifiers,
        expectedCausalDirection: causalDir,
        explanationFa: `حذف ترتیب زمانی «پس از / بعد از» در واحد ${u.id}.`,
      });
    }

    const hasTempCond = modifiers.some((m) => /در\s+دمای\s+(?:بالا[\s\u200c]*تر|بیش[\s\u200c]*تر|کم[\s\u200c]*تر|پایین[\s\u200c]*تر|زیر|بالای)/.test(m));
    if (hasTempCond && !/دما(?:ی)?\s*(?:بالا[\s\u200c]*تر|بیش[\s\u200c]*تر|کم[\s\u200c]*تر|پایین[\s\u200c]*تر|زیر|بالای)/.test(outWords)) {
      findings.push({
        id: `srom-temp-${u.id}`,
        unitId: u.id,
        severity: 'error',
        driftType: 'dropped_conditional_modifier',
        expectedModifiers: modifiers,
        expectedCausalDirection: causalDir,
        explanationFa: `حذف قید دمایی («در دمای بالاتر/کمتر از ...») در واحد ${u.id}.`,
      });
    }

    // 3. Causal Direction Reversal Check (e.g. A -> [باعث/منجر به] B turned into B باعث/منجر به A)
    const dirArrowMatch = causalDir.match(/^(.{3,50}?)\s*->\s*\[(?:باعث|موجب|منجر\s+به|سبب)\]\s*(.{3,50})$/);
    if (dirArrowMatch) {
      const causeTerms = dirArrowMatch[1].split(/\s+/).filter((w) => w.length >= 4);
      const effectTerms = dirArrowMatch[2].split(/\s+/).filter((w) => w.length >= 4);
      if (causeTerms.length > 0 && effectTerms.length > 0) {
        const revPattern = new RegExp(
          `(?:${effectTerms.slice(0, 2).join('|')})[^.!؟]{0,35}(?:باعث|موجب|منجر\\s+به|سبب)[^.!؟]{0,35}(?:${causeTerms.slice(0, 2).join('|')})`
        );
        const fwdPattern = new RegExp(
          `(?:${causeTerms.slice(0, 2).join('|')})[^.!؟]{0,35}(?:باعث|موجب|منجر\\s+به|سبب)[^.!؟]{0,35}(?:${effectTerms.slice(0, 2).join('|')})`
        );
        if (revPattern.test(outWords) && !fwdPattern.test(outWords)) {
          findings.push({
            id: `srom-rev-${u.id}`,
            unitId: u.id,
            severity: 'error',
            driftType: 'causal_direction_flipped',
            expectedModifiers: modifiers,
            expectedCausalDirection: causalDir,
            explanationFa: `جابه‌جایی علت و معلول در واحد ${u.id}: جهت علّی منبع («${causalDir}») در خروجی برعکس شده است.`,
          });
        }
      }
    }
  }

  const hasError = findings.some((f) => f.severity === 'error');
  return {
    executed: params.assignedKnowledgeUnits.length > 0,
    findings,
    passed: !hasError,
  };
}

// ============================================================================
// STAGE 5 BLIND CHAIN-OF-VERIFICATION (CoVe) PROMPTS & EVALUATOR
// ============================================================================

export const BLIND_COVE_QUESTIONS_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    questions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          outputClaimFa: { type: Type.STRING },
          questionFa: { type: Type.STRING },
        },
        required: ['id', 'outputClaimFa', 'questionFa'],
      },
    },
  },
  required: ['questions'],
};

/**
 * CoVe Step 1: Extracts atomic verification questions from rewritten output text ONLY
 * (never sees author justifications or internal traces).
 */
export function buildCoveOutputQuestionGeneratorPrompt(params: {
  sectionTitle: string;
  rewrittenTextOnly: string;
}): string {
  return `تو طراح پرسش‌های راستی‌آزمایی زنجیرهٔ کور (Blind CoVe Claim-to-Question Generator) هستی.
متن خروجی تولیدشده برای زیربخش «${params.sectionTitle}» را بخوان و بین ۳ تا ۶ پرسش راستی‌آزمایی دقیق از روی ادعاهای موجود در این متن بساز (اعداد، آدرس‌های هگز، پین‌اوت‌ها، شروط «فقط اگر/بی‌اثر» و جهت علّی).

متن خروجی (بدون دسترسی به منبع یا توجیه نویسنده):
${params.rewrittenTextOnly}

فقط JSON شامل آرایه questions با id, outputClaimFa و questionFa خروجی بده.`;
}

export const BLIND_COVE_VERIFIER_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    verifications: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          supportedBySource: { type: Type.BOOLEAN },
          contradictsSource: { type: Type.BOOLEAN },
          sourceSpanRef: { type: Type.STRING },
          noteFa: { type: Type.STRING },
        },
        required: ['id', 'supportedBySource', 'contradictsSource', 'noteFa'],
      },
    },
  },
  required: ['verifications'],
};

/**
 * CoVe Step 2 (STRICTLY BLIND VERIFIER):
 * Judge model receives ONLY the output-derived verification questions and raw `S_i` source spans / chunks.
 * ZERO author text, ZERO author reasoning/justification, and ZERO explanations are passed!
 */
export function buildCoveBlindVerifierPrompt(params: {
  sourceSpans?: SourceSpan[];
  sourceChunksText?: string;
  questions: Array<{ id: string; outputClaimFa: string; questionFa: string }>;
}): string {
  const spansBlock =
    params.sourceSpans && params.sourceSpans.length > 0
      ? params.sourceSpans
          .filter((s) => !s.isEmpty && s.text.trim().length > 0)
          .map((s) => `[${s.spanId}] ${s.text}`)
          .join('\n')
      : params.sourceChunksText || '(منبع خالی است)';

  const qList = params.questions
    .map((q) => `- [${q.id}] پرسش راستی‌آزمایی: ${q.questionFa} | ادعای مورد بررسی: ${q.outputClaimFa}`)
    .join('\n');

  return `تو داور مستقل زنجیرهٔ راستی‌آزمایی کور (Blind CoVe Source Verifier) هستی.
تو هیچ دسترسی به متن توجیه یا استدلال نویسنده نداری و نباید چاپلوسی کنی.
تنها بر اساس بازه‌های منبع اصلی (S_i) زیر، هر ادعا/پرسش را بسنج:
- اگر منبع دقیقاً ادعا را تأیید می‌کند: supportedBySource=true و contradictsSource=false و شناسه S_i را بنویس.
- اگر منبع چنین عددی/حکمی ندارد یا قید شرطی/جهت علّی با منبع متناقض است: supportedBySource=false و در صورت تناقض contradictsSource=true.

بازه‌های منبع اصلی (S_i):
${spansBlock}

پرسش‌های راستی‌آزمایی:
${qList}

فقط JSON خروجی بده.`;
}

export function evaluateCoveVerificationResults(params: {
  questions: Array<{ id: string; outputClaimFa: string; questionFa: string }>;
  verifications: Array<{
    id: string;
    supportedBySource: boolean;
    contradictsSource: boolean;
    sourceSpanRef?: string;
    noteFa?: string;
  }>;
}): {
  items: BlindCoveClaimItem[];
  questionsCount: number;
  verifiedCount: number;
  failedCount: number;
  passed: boolean;
} {
  const vMap = new Map(params.verifications.map((v) => [v.id, v]));
  const items: BlindCoveClaimItem[] = params.questions.map((q) => {
    const v = vMap.get(q.id);
    const supported = Boolean(v && v.supportedBySource && !v.contradictsSource);
    return {
      id: q.id,
      questionFa: q.questionFa,
      outputClaimFa: q.outputClaimFa,
      supportedBySource: supported,
      contradictsSource: Boolean(v?.contradictsSource),
      sourceSpanRef: v?.sourceSpanRef,
      noteFa: v?.noteFa || (supported ? 'تاییدشده در منبع' : 'تایید نشد یا با منبع مغایرت دارد'),
    };
  });

  const questionsCount = items.length;
  const verifiedCount = items.filter((i) => i.supportedBySource && !i.contradictsSource).length;
  const failedCount = questionsCount - verifiedCount;

  return {
    items,
    questionsCount,
    verifiedCount,
    failedCount,
    passed: failedCount === 0,
  };
}

/**
 * Updates live `PedagogicalState` deterministically after a subsection is verified,
 * recording newly taught concepts and locking introduced symbols/terms.
 */
export function updatePedagogicalStateAfterSection(
  current: PedagogicalState | undefined,
  sectionIR: SemanticSectionIR
): PedagogicalState {
  const next: PedagogicalState = {
    taughtConcepts: [...(current?.taughtConcepts || [])],
    lockedGlossaryAndSymbols: [...(current?.lockedGlossaryAndSymbols || [])],
    updatedAt: new Date().toISOString(),
  };

  const existingConceptKeys = new Set(
    next.taughtConcepts.map((c) => c.concept.trim().toLowerCase())
  );
  for (const item of sectionIR.newTaughtConcepts || []) {
    const key = (item.concept || '').trim().toLowerCase();
    if (!key || existingConceptKeys.has(key)) continue;
    existingConceptKeys.add(key);
    next.taughtConcepts.push({
      concept: item.concept.trim(),
      sectionId: sectionIR.sectionId,
      summaryFa: (item.summaryFa || '').trim(),
    });
  }

  const existingSymbolKeys = new Set(
    next.lockedGlossaryAndSymbols.map((s) => s.symbolOrTerm.trim().toLowerCase())
  );
  for (const sym of sectionIR.newLockedSymbols || []) {
    const key = (sym.symbolOrTerm || '').trim().toLowerCase();
    if (!key || existingSymbolKeys.has(key)) continue;
    existingSymbolKeys.add(key);
    next.lockedGlossaryAndSymbols.push({
      symbolOrTerm: sym.symbolOrTerm.trim(),
      canonicalDefinitionFa: (sym.canonicalDefinitionFa || '').trim(),
      unit: sym.unit?.trim(),
      lockedInSectionId: sectionIR.sectionId,
    });
  }

  return next;
}

// ============================================================================
// STAGE 5 LAYER 2 & LAYER 3 PROMPTS (REVERSE BLIND QA + MISCONCEPTION AUDIT)
// ============================================================================

export const REVERSE_QA_QUESTIONS_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    questions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          targetFactId: { type: Type.STRING },
          questionFa: { type: Type.STRING },
          expectedAnswerFa: { type: Type.STRING },
        },
        required: ['id', 'questionFa', 'expectedAnswerFa'],
      },
    },
  },
  required: ['questions'],
};

export function buildReverseQaQuestionGeneratorPrompt(params: {
  sectionTitle: string;
  sourceChunksText: string;
  knowledgeUnits?: KnowledgeUnit[];
}): string {
  const unitsText =
    params.knowledgeUnits && params.knowledgeUnits.length > 0
      ? params.knowledgeUnits
          .map(
            (u) =>
              `[${u.id} | ${u.kind}${u.reasoningSubtype ? `:${u.reasoningSubtype}` : ''}] ${u.decontextualizedText}`
          )
          .join('\n')
      : params.sourceChunksText;

  return `تو طراح آزمون ممیزی معکوس (QAFactEval Question Generator) هستی.
از روی حقایق و بلوک‌های استدلالی منبع زیر برای زیربخش «${params.sectionTitle}»، بین ۳ تا ۶ پرسش دقیق، تله‌دار و جزئی‌نگر طرح کن که تمام اعداد، شروط (اگر و تنها اگر/بی‌اثر)، هشدارها، ترتیب مراحل و روابط علّی کلیدی را بیازماید.

منبع حقیقت:
${unitsText}

فقط JSON خروجی بده.`;
}

export const BLIND_QA_READER_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    answers: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          blindReaderAnswerFa: { type: Type.STRING },
          isAnswerableFromTextAlone: { type: Type.BOOLEAN },
        },
        required: ['id', 'blindReaderAnswerFa', 'isAnswerableFromTextAlone'],
      },
    },
  },
  required: ['answers'],
};

/**
 * Notice: Blind Reader receives ZERO access to source chunks or source spans!
 * It reads ONLY the generated rewritten text to expose silent omissions or ambiguities.
 */
export function buildBlindQaReaderPrompt(params: {
  rewrittenDualLayerTextOnly: string;
  questions: Array<{ id: string; questionFa: string }>;
}): string {
  const qList = params.questions
    .map((q) => `- [${q.id}] ${q.questionFa}`)
    .join('\n');

  return `تو یک «خوانندهٔ نابینا نسبت به منبع اصلی (Blind Reader)» هستی و هیچ دسترسی به فایل مبدأ نداری.
تنها بر اساس متن بازنویسی‌شده زیر به پرسش‌ها پاسخ بده.
اگر پاسخی به‌طور صریح و دقیق در متن زیر پیدا نمی‌شود یا مبهم است، هرگز حدس نزن و \`isAnswerableFromTextAlone: false\` و عبارت دقیق «اطلاعات کافی در متن نیست» را بنویس.

متن بازنویسی‌شده زیربخش:
${params.rewrittenDualLayerTextOnly}

پرسش‌ها:
${qList}

فقط JSON خروجی بده.`;
}

export function evaluateBlindQaResults(params: {
  generatedQuestions: Array<{
    id: string;
    targetFactId?: string;
    questionFa: string;
    expectedAnswerFa: string;
  }>;
  blindAnswers: Array<{
    id: string;
    blindReaderAnswerFa: string;
    isAnswerableFromTextAlone: boolean;
  }>;
}): {
  items: ReverseQaItem[];
  questionsCount: number;
  blindAnsweredCorrectlyCount: number;
  insufficientOrWrongCount: number;
  scorePercent: number;
  passed: boolean;
} {
  const answerMap = new Map(params.blindAnswers.map((a) => [a.id, a]));
  const items: ReverseQaItem[] = [];

  for (const q of params.generatedQuestions) {
    const ans = answerMap.get(q.id);
    const ansText = (ans?.blindReaderAnswerFa || '').trim();
    const isMissing =
      !ans ||
      !ans.isAnswerableFromTextAlone ||
      /اطلاعات کافی در متن نیست|ذکر نشده|نامشخص/.test(ansText);

    // Deterministic numeric/token verification between expectedAnswerFa and blindReaderAnswerFa
    const expectedNums = new Set((q.expectedAnswerFa.match(/\d+(?:\.\d+)?/g) || []));
    const ansNums = new Set((ansText.match(/\d+(?:\.\d+)?/g) || []));
    let numericMismatch = false;
    for (const n of expectedNums) {
      if (!ansNums.has(n)) {
        numericMismatch = true;
        break;
      }
    }

    const expectedWords = q.expectedAnswerFa
      .replace(/[^\u0600-\u06FFa-zA-Z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3);
    const overlapCount = expectedWords.filter((w) => ansText.includes(w)).length;
    const textSufficient =
      expectedWords.length === 0 || overlapCount >= Math.max(1, Math.floor(expectedWords.length * 0.25));

    const matched = !isMissing && !numericMismatch && textSufficient;

    items.push({
      id: q.id,
      targetFactId: q.targetFactId,
      questionFa: q.questionFa,
      expectedAnswerFa: q.expectedAnswerFa,
      blindReaderAnswerFa: ansText || 'اطلاعات کافی در متن نیست',
      matched,
      gapNoteFa: matched
        ? undefined
        : isMissing
          ? 'حذف خاموش: خواننده بدون منبع نتوانست پاسخ را در متن بیابد.'
          : numericMismatch
            ? 'عدم تطابق دقیق مقدار عددی بین پاسخ مرجع و متن بازنویسی‌شده.'
            : 'توضیح متن برای رسیدن به پاسخ دقیق منبع کافی نبود.',
    });
  }

  const questionsCount = items.length;
  const blindAnsweredCorrectlyCount = items.filter((i) => i.matched).length;
  const insufficientOrWrongCount = questionsCount - blindAnsweredCorrectlyCount;
  const scorePercent =
    questionsCount === 0 ? 100 : Math.round((blindAnsweredCorrectlyCount / questionsCount) * 100);

  return {
    items,
    questionsCount,
    blindAnsweredCorrectlyCount,
    insufficientOrWrongCount,
    scorePercent,
    passed: insufficientOrWrongCount === 0,
  };
}

export const MISCONCEPTION_AUDIT_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    hasContradictions: { type: Type.BOOLEAN },
    findings: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          severity: { type: Type.STRING, enum: ['error', 'warning'] },
          scaffoldingExcerptFa: { type: Type.STRING },
          coreExcerptFa: { type: Type.STRING },
          explanationFa: { type: Type.STRING },
          suggestedFixFa: { type: Type.STRING },
        },
        required: [
          'id',
          'severity',
          'scaffoldingExcerptFa',
          'coreExcerptFa',
          'explanationFa',
        ],
      },
    },
  },
  required: ['hasContradictions', 'findings'],
};

export function buildMisconceptionAuditPrompt(params: {
  scaffoldingText: string;
  authoritativeCoreText: string;
}): string {
  return `تو ممیز علمی مقابله با کج‌فهمی (Misconception Auditor) هستی.
متن «لایه پیش‌نیاز و زبان ساده» را با «متن علمی و تخصصی مرجع» مقایسه کن و بررسی کن آیا مثال‌ها یا ساده‌سازی‌های بخش اول باعث کج‌فهمی علمی، نقض علامت/جهت، یا تناقض با فرمول و واقعیت مهندسی در متن مرجع می‌شود یا نه.
تو هیچ توجیه یا استدلالی از نویسنده دریافت نمی‌کنی؛ قضاوت را کاملاً مستقل انجام بده.
اگر هیچ تناقضی نیست \`hasContradictions: false\` و \`findings: []\` برگردان.

[پیش‌نیاز و زبان ساده]:
${params.scaffoldingText || '(خالی)'}

[متن علمی و تخصصی مرجع]:
${params.authoritativeCoreText || '(خالی)'}

فقط JSON خروجی بده.`;
}

export function buildDefaultStage5Report(params: {
  auditIntensityMode: AuditIntensityMode;
  mechanicalResult: ReturnType<typeof runMechanicalGenerationGates>;
  layer1Passed: boolean;
  chattyToneScrubbedCount?: number;
  reverseQa?: Stage5AuditReport['reverseQa'];
  misconceptionAudit?: Stage5AuditReport['misconceptionAudit'];
  sromDriftAudit?: Stage5AuditReport['sromDriftAudit'];
  blindCoveAudit?: Stage5AuditReport['blindCoveAudit'];
  judgeFamilyInfo?: Stage5AuditReport['judgeFamilyInfo'];
}): Stage5AuditReport {
  const reversePassed =
    params.auditIntensityMode === 'fast' ||
    !params.reverseQa?.executed ||
    params.reverseQa.passed;
  const misconceptionPassed =
    params.auditIntensityMode === 'fast' ||
    !params.misconceptionAudit?.executed ||
    params.misconceptionAudit.passed;
  const sromPassed =
    !params.sromDriftAudit?.executed ||
    params.sromDriftAudit.passed;
  const covePassed =
    params.auditIntensityMode === 'fast' ||
    !params.blindCoveAudit?.executed ||
    params.blindCoveAudit.passed;

  const overallPassed =
    params.layer1Passed &&
    params.mechanicalResult.numericInvariantGatePassed &&
    params.mechanicalResult.mechanicalGates.passed &&
    params.mechanicalResult.missingLockedTokens.length === 0 &&
    params.mechanicalResult.uncoveredKnowledgeUnitIds.length === 0 &&
    reversePassed &&
    misconceptionPassed &&
    sromPassed &&
    covePassed;

  return {
    auditIntensityMode: params.auditIntensityMode,
    layer1DeterministicPassed: params.layer1Passed,
    numericInvariantGatePassed: params.mechanicalResult.numericInvariantGatePassed,
    chattyToneScrubbedCount: params.chattyToneScrubbedCount ?? 0,
    insufficientSourceDataFlags: params.mechanicalResult.insufficientSourceDataFlags,
    figureTableCoveragePercent: params.mechanicalResult.figureTableCoveragePercent,
    missingLockedTokens: params.mechanicalResult.missingLockedTokens,
    knowledgeUnitCoveragePercent: params.mechanicalResult.knowledgeUnitCoveragePercent,
    uncoveredKnowledgeUnitIds: params.mechanicalResult.uncoveredKnowledgeUnitIds,
    mechanicalGates: params.mechanicalResult.mechanicalGates,
    reverseQa: params.reverseQa,
    misconceptionAudit: params.misconceptionAudit,
    sromDriftAudit: params.sromDriftAudit,
    blindCoveAudit: params.blindCoveAudit,
    judgeFamilyInfo: params.judgeFamilyInfo,
    overallPassed,
    auditedAt: new Date().toISOString(),
  };
}

