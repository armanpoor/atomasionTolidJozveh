/**
 * Browser-Safe Shared Types, Constants, Pure Deterministic Reverse/Bilinear
 * Calculators (Tool 1), and Post-Remap Crisis/Relearn Triage Logic (Tool 2)
 * for Session 5B (20-Lesson Book — Part 2: Lessons 11 to 20).
 *
 * ZERO Node.js built-ins and ZERO LLM calls — safe for both client UI & server engines.
 */

import {
  VOL_05_ADVANCED_REMAP_ID,
  VOL_09_DYNO_TOOLS_ID,
  VOL_10_REMAP_WINOLS_ID,
  type DedupDecisionEntry,
  type FigureBlueprintEntry,
  type SourceVideoRefEntry,
} from './notebook20LessonsPart1Shared.ts';

export const SESSION5B_OWNER_EMAIL = 'hossein.roosta.90@gmail.com';
export const SESSION5B_OWNER_DISPLAY_NAME = 'حسین روستا (Hossein Roosta)';
export const SESSION5B_BATCH_ID = 'batch-session5b-20lessons-part2-v1';
export const SESSION5B_SOURCE_FILE_RELATIVE = 'public/assets/aistudio/5_6_a396131b.md';
export const SESSION5B_SOURCE_FILE_NAME = '5_6_a396131b.md';
export const SESSION5B_NOTEBOOK_NAME_FA = 'مفاهیم پایه کارخان';
export const SESSION5B_EXPORT_DATE_FA = '۱۴۰۵/۹/۱۰';
export const SESSION5B_TOTAL_SOURCE_BYTES = 947891;
export const SESSION5B_EXPECTED_HALF2_SECTIONS = 11; // Lessons 11..17, 18-P1, 18-P2, 19, 20
export const SESSION5B_EXPECTED_HALF2_LESSONS = 10; // Logical Lessons 11..20
export const SESSION5B_EXPECTED_HALF2_RAW_BYTES = 479518; // Byte length matched with DeferredToPart2Ledger
export const SESSION5B_EXPECTED_HALF2_FIGURES = 44;
export const SESSION5B_EXPECTED_HALF2_FOOTERS = 11;
export const SESSION5B_EXPECTED_HALF2_PROMPTS = 20;
export const SESSION5B_EXPECTED_HALF2_FORMULAS = 9;

// ============================================================================
// 6 NEW CANONICAL CHAPTER IDs FOR SESSION 5B (STRICTLY 3 EXISTING VOLUMES: 5, 9, 10)
// ============================================================================
export const CH_S5B_TNM_KIT_ME744_7ZONES_ID = 'ch-s5b-tnm-kit-me744-7zones';
export const CH_S5B_POST_REMAP_CRISIS_ID = 'ch-s5b-post-remap-crisis-relearn';
export const CH_S5B_WINOLS_SETUP_CHINESE_BOSCH_ID = 'ch-s5b-winols-setup-chinese-bosch';
export const CH_S5B_MANUAL_MAP_AXIS_FACTOR_ID = 'ch-s5b-manual-map-axis-factor';
export const CH_S5B_DAMOS_A2L_LOOKALIKE_LOCK_ID = 'ch-s5b-damos-a2l-lookalike-lock';
export const CH_S5B_DYNO_WIDEBAND_DRAGY_7RUNS_ID = 'ch-s5b-dyno-wideband-dragy-7runs';

export const SESSION5B_TARGET_VOLUME_IDS = [
  VOL_05_ADVANCED_REMAP_ID,
  VOL_09_DYNO_TOOLS_ID,
  VOL_10_REMAP_WINOLS_ID,
] as const;

export const SESSION5B_CHAPTER_IDS = [
  CH_S5B_TNM_KIT_ME744_7ZONES_ID,
  CH_S5B_WINOLS_SETUP_CHINESE_BOSCH_ID,
  CH_S5B_MANUAL_MAP_AXIS_FACTOR_ID,
  CH_S5B_DAMOS_A2L_LOOKALIKE_LOCK_ID,
  CH_S5B_DYNO_WIDEBAND_DRAGY_7RUNS_ID,
  CH_S5B_POST_REMAP_CRISIS_ID,
] as const;

export const SESSION5B_QUICK_SEARCH_CHIPS: readonly string[] = [
  'NOREAD',
  'WDmapi1100.dll',
  'Change by Edit',
  'Close Without Saving',
  'A2L 12668',
  'Look-Alike',
  'C03SU4C2',
  'Plex V2/V3',
  'LSU 4.9',
  'Dragy GPS',
  'Boot Mode',
  'Idle Hunting 2x2',
  'CRUISE ECOMAX',
  'تست شمع',
];

// ============================================================================
// SESSION 5B SCORECARD & ARTIFACT TYPES
// ============================================================================

export type Session5BArtifactCategory =
  | 'external_notebook_toc'
  | 'internal_master_outline'
  | 'embedded_source_audit_footer'
  | 'ai_continuation_prompt'
  | 'half1_already_ingested_5a';

export interface Session5BRemovedArtifactEntry {
  id: string;
  category: Session5BArtifactCategory;
  lessonNumber: number | null;
  lineStart: number;
  lineEnd: number;
  byteLength: number;
  excerpt: string;
  reasonFa: string;
}

export interface Session5BSensorResult {
  name: string;
  titleFa: string;
  status: 'PASS' | 'FAIL';
  summaryFa: string;
  details: Record<string, unknown>;
}

export interface Session5BByteConservation {
  totalSourceBytes: number;
  half2RawBytes: number;
  half2ActiveBytes: number;
  half2QuarantinedBytes: number;
  half1AlreadyIngestedBytes: number;
  tocQuarantinedBytes: number;
  computedTotalBytes: number;
  exactMatch: boolean;
}

export interface Session5BChapterRouteSummary {
  chapterId: string;
  volumeId: string;
  titleFa: string;
  sourceLessons: number[];
  wordCount: number;
  figureBlueprintsCount: number;
  sourceVideoRefsCount: number;
  crossRefCount: number;
  anchorsCount: number;
}

export interface Session5BDiffScorecard {
  sessionId: 'session5b_20l_part2';
  generatedAt: string;
  ownerEmail: string;
  ownerDisplayName: string;
  sourceFileName: string;
  notebookNameFa: string;
  exportDateFa: string;
  sourceFileSha256: string;
  outputSha256: string;
  half2SectionsParsed: number;
  half2LogicalLessonsParsed: number;
  half2OrderedSequence: number[];
  half2RawWordCount: number;
  half2InjectedWordCount: number;
  half2FormulaBlocksCount: number;
  half2FiguresCount: number;
  half2AuditFootersCount: number;
  half2AiPromptsCount: number;
  byteConservation: Session5BByteConservation;
  dedupSummary: {
    totalSubsectionsAudited: number;
    exclusiveNewCount: number;
    deltaEnrichmentCount: number;
    alreadyCoveredCrossRefCount: number;
    duplicateBulkPreventedWords: number;
  };
  bidirectionalCrossRefPairsCount: number;
  canonicalAnchorsCount: number;
  antiBrickTrapsAddedCount: number;
  sourceVideoRefs: SourceVideoRefEntry[];
  chapterRoutes: Session5BChapterRouteSummary[];
  dedupDecisionLedger: DedupDecisionEntry[];
  removedArtifactsLedger: Session5BRemovedArtifactEntry[];
  missingVisualsManifest: FigureBlueprintEntry[];
  sensors: Session5BSensorResult[];
  allSensorsPassed: boolean;
}

// ============================================================================
// TOOL 1 PURE LOGIC: WINOLS DIAG-TO-DUMP REVERSE CALCULATOR & 2D BILINEAR SOLVER
// ============================================================================

export type EcuBitWidth = 8 | 16;
export type EcuEndianness = 'LoHi' | 'HiLo';

export interface DiagReversePreset {
  id: string;
  titleFa: string;
  ecuFamily: string;
  parameterFa: string;
  sampleRealValue: number;
  unit: string;
  factor: number;
  offset: number;
  bitWidth: EcuBitWidth;
  endianness: EcuEndianness;
  signed: boolean;
  lessonRefFa: string;
}

export const DIAG_REVERSE_PRESETS: readonly DiagReversePreset[] = [
  {
    id: 'mvm315_m78_fan_97c',
    titleFa: 'دمای فن MVM 315 (Bosch M7.8)',
    ecuFamily: 'Bosch M7.8',
    parameterFa: 'دمای روشن شدن فن رادیاتور',
    sampleRealValue: 97,
    unit: '°C',
    factor: 0.75,
    offset: -48,
    bitWidth: 8,
    endianness: 'HiLo',
    signed: false,
    lessonRefFa: 'درس ۱۷-۲ (جستجوی ۱۹۳ و ۱۸۹ در دامپ)',
  },
  {
    id: 'bosch_ect_102c',
    titleFa: 'دمای آب ۱۰۲ درجه دیاگ (Bosch)',
    ecuFamily: 'Bosch M7.4.4 / ME7.4.4',
    parameterFa: 'دمای مایع خنک‌کننده (ECT)',
    sampleRealValue: 102,
    unit: '°C',
    factor: 0.75,
    offset: -48,
    bitWidth: 8,
    endianness: 'HiLo',
    signed: false,
    lessonRefFa: 'درس ۱۷-۲ (۱۰۲°C ⇄ عدد خام ۲۰۰)',
  },
  {
    id: 'bosch_stoich_afr_147',
    titleFa: 'نسبت استوکیومتری ۱۴.۷ AFR (Bosch Lambda)',
    ecuFamily: 'Bosch ME17 / ME7.9.7 / ME7.4.4',
    parameterFa: 'نسبت هوا به سوخت (AFR)',
    sampleRealValue: 14.7,
    unit: 'AFR',
    factor: 0.11484375,
    offset: 0,
    bitWidth: 8,
    endianness: 'HiLo',
    signed: false,
    lessonRefFa: 'درس ۱۷-۲ (۱۴.۷ ÷ ۰.۱۱۴۸ ≈ ۱۲۸)',
  },
  {
    id: 'bosch_lambda_098',
    titleFa: 'ضریب لامبدا با مرجع ۱۲۸ (λ = 0.98)',
    ecuFamily: 'Bosch ME17 / ME7.9.7',
    parameterFa: 'ضریب λ (λ=1.00 = 128)',
    sampleRealValue: 0.98,
    unit: 'λ',
    factor: 0.0078125,
    offset: 0,
    bitWidth: 8,
    endianness: 'HiLo',
    signed: false,
    lessonRefFa: 'درس ۱۷-۱ (1 / 128 = 0.0078125)',
  },
  {
    id: 'bosch_spark_075',
    titleFa: 'زاویه آوانس جرقه بوش (ME7.4.4)',
    ecuFamily: 'Bosch ME7.4.4',
    parameterFa: 'آوانس جرقه (Spark Advance)',
    sampleRealValue: 24,
    unit: '° BTDC',
    factor: 0.75,
    offset: 0,
    bitWidth: 8,
    endianness: 'HiLo',
    signed: true,
    lessonRefFa: 'درس ۱۲ و ۱۵ (خام ۳۲ × ۰.۷۵ = ۲۴°)',
  },
  {
    id: 'siemens_spark_0375',
    titleFa: 'زاویه آوانس جرقه زیمنس (CI/CG/SSAT)',
    ecuFamily: 'Siemens / Continental',
    parameterFa: 'آوانس جرقه زیمنس',
    sampleRealValue: 18,
    unit: '° BTDC',
    factor: 0.375,
    offset: -48,
    bitWidth: 8,
    endianness: 'LoHi',
    signed: false,
    lessonRefFa: 'درس ۱۵-۶ (Factor = 0.375, Offset = -48)',
  },
  {
    id: 'mvm530_egt_4391',
    titleFa: 'جدول EGT ۸×۸ (MVM 530 ME7.9.7)',
    ecuFamily: 'Bosch ME7.9.7 / ME17',
    parameterFa: 'دمای اگزوز مدل‌شده',
    sampleRealValue: 850,
    unit: '°C',
    factor: 4.391,
    offset: 0,
    bitWidth: 8,
    endianness: 'HiLo',
    signed: false,
    lessonRefFa: 'درس ۱۷-۱ (الگوی Look-Alike 8x8 با فاکتور ۴.۳۹۱)',
  },
];

export interface DiagReverseInput {
  realValue: number;
  factor: number;
  offset: number;
  bitWidth: EcuBitWidth;
  endianness: EcuEndianness;
  signed?: boolean;
}

export interface DiagReverseResult {
  valid: boolean;
  errorMessageFa: string | null;
  rawDecimalExact: number;
  rawDecimalRounded: number;
  clampedDecimal: number;
  actualPhysicalValue: number;
  quantizationError: number;
  outOfRange: boolean;
  rangeMin: number;
  rangeMax: number;
  hexHiLo: string;
  hexLoHi: string;
  ctrlBSearchPattern: string;
  binaryString: string;
  winolsProperties: {
    factor: number;
    offset: number;
    signed: boolean;
    precision: number;
    dataOrganization: '8-Bit' | '16-Bit (HiLo)' | '16-Bit (LoHi)';
  };
  lessonHintFa: string;
}

export function solveDiagToDumpReverse(input: DiagReverseInput): DiagReverseResult {
  const safeFactor = Number(input.factor);
  const safeOffset = Number(input.offset) || 0;
  const safeReal = Number(input.realValue);

  if (!Number.isFinite(safeReal) || !Number.isFinite(safeFactor) || safeFactor === 0) {
    return {
      valid: false,
      errorMessageFa: 'مقدار Factor نمی‌تواند صفر یا نامعتبر باشد.',
      rawDecimalExact: 0,
      rawDecimalRounded: 0,
      clampedDecimal: 0,
      actualPhysicalValue: 0,
      quantizationError: 0,
      outOfRange: false,
      rangeMin: 0,
      rangeMax: 255,
      hexHiLo: '00',
      hexLoHi: '00',
      ctrlBSearchPattern: '00',
      binaryString: '00000000',
      winolsProperties: {
        factor: safeFactor || 1,
        offset: safeOffset,
        signed: Boolean(input.signed),
        precision: 2,
        dataOrganization: '8-Bit',
      },
      lessonHintFa: 'ورودی عددی نامعتبر است.',
    };
  }

  const rawExact = (safeReal - safeOffset) / safeFactor;
  const rawRounded = Math.round(rawExact);

  const isSigned = Boolean(input.signed);
  const rangeMin =
    input.bitWidth === 8 ? (isSigned ? -128 : 0) : isSigned ? -32768 : 0;
  const rangeMax =
    input.bitWidth === 8 ? (isSigned ? 127 : 255) : isSigned ? 32767 : 65535;

  const outOfRange = rawRounded < rangeMin || rawRounded > rangeMax;
  const clamped = Math.max(rangeMin, Math.min(rangeMax, rawRounded));

  // Two's complement unsigned encoding for bit formatting
  const modBase = input.bitWidth === 8 ? 256 : 65536;
  const unsignedBitsVal = ((clamped % modBase) + modBase) % modBase;

  let hexHiLo = '';
  let hexLoHi = '';
  if (input.bitWidth === 8) {
    hexHiLo = unsignedBitsVal.toString(16).toUpperCase().padStart(2, '0');
    hexLoHi = hexHiLo;
  } else {
    const hiByte = ((unsignedBitsVal >> 8) & 0xff).toString(16).toUpperCase().padStart(2, '0');
    const loByte = (unsignedBitsVal & 0xff).toString(16).toUpperCase().padStart(2, '0');
    hexHiLo = `${hiByte} ${loByte}`;
    hexLoHi = `${loByte} ${hiByte}`;
  }

  const ctrlBSearchPattern =
    input.bitWidth === 8
      ? hexHiLo
      : input.endianness === 'LoHi'
        ? hexLoHi
        : hexHiLo;

  const actualPhysical = Number((clamped * safeFactor + safeOffset).toFixed(4));
  const quantErr = Number(Math.abs(actualPhysical - safeReal).toFixed(4));
  const binaryString = unsignedBitsVal.toString(2).padStart(input.bitWidth, '0');

  let lessonHintFa =
    'در پنجره جستجوی WinOLS (Ctrl+F روی Decimal یا Ctrl+B روی Hex) مقدار به‌دست‌آمده را جستجو و خانه مجاور (مثلاً -1 و +1) را کنترل کنید.';
  if (clamped === 193 && safeFactor === 0.75 && safeOffset === -48) {
    lessonHintFa =
      'تطابق دقیق درس ۱۷-۲ (فن MVM 315 M7.8): عدد خام ۱۹۳ معادل ۹۶.۷۵ ≈ ۹۷°C است و در کنار عدد ۱۸۹ (۹۳.۷۵°C) قرار دارد.';
  } else if (clamped === 200 && safeFactor === 0.75 && safeOffset === -48) {
    lessonHintFa =
      'تطابق دقیق درس ۱۷-۲ (دمای آب بوش): عدد خام ۲۰۰ معادل ۱۰۲.۰۰°C در جدول دمای آب یا فن است.';
  } else if (clamped === 128 && Math.abs(actualPhysical - 14.7) < 0.05) {
    lessonHintFa =
      'تطابق دقیق درس ۱۷-۱ و ۱۷-۲: عدد خام ۱۲۸ (0x80) معادل نسبت استوکیومتری ۱۴.۷۰ AFR (λ = 1.00) است.';
  }

  return {
    valid: true,
    errorMessageFa: outOfRange
      ? `عدد خام (${rawRounded}) خارج از بازه مجاز ${rangeMin}..${rangeMax} است و روی نزدیک‌ترین حد مجاز کلمپ شد.`
      : null,
    rawDecimalExact: Number(rawExact.toFixed(4)),
    rawDecimalRounded: rawRounded,
    clampedDecimal: clamped,
    actualPhysicalValue: actualPhysical,
    quantizationError: quantErr,
    outOfRange,
    rangeMin,
    rangeMax,
    hexHiLo,
    hexLoHi,
    ctrlBSearchPattern,
    binaryString,
    winolsProperties: {
      factor: safeFactor,
      offset: safeOffset,
      signed: isSigned,
      precision: Math.abs(safeFactor) < 0.1 ? 3 : 2,
      dataOrganization:
        input.bitWidth === 8
          ? '8-Bit'
          : input.endianness === 'LoHi'
            ? '16-Bit (LoHi)'
            : '16-Bit (HiLo)',
    },
    lessonHintFa,
  };
}

export interface Bilinear2DInput {
  x1: number; // lower RPM/X axis
  x2: number; // upper RPM/X axis
  y1: number; // lower Load/Y axis
  y2: number; // upper Load/Y axis
  q11: number; // value at (x1, y1)
  q21: number; // value at (x2, y1)
  q12: number; // value at (x1, y2)
  q22: number; // value at (x2, y2)
  x: number; // target X (RPM)
  y: number; // target Y (Load)
}

export interface Bilinear2DResult {
  valid: boolean;
  errorMessageFa: string | null;
  wx: number; // (x - x1) / (x2 - x1)
  wy: number; // (y - y1) / (y2 - y1)
  r1: number; // interpolated along X at y1
  r2: number; // interpolated along X at y2
  finalValue: number;
  extrapolated: boolean;
  stepsFa: [string, string, string];
}

export function solveBilinear2DInterpolation(input: Bilinear2DInput): Bilinear2DResult {
  const { x1, x2, y1, y2, q11, q21, q12, q22, x, y } = input;
  if (x1 === x2 || y1 === y2) {
    return {
      valid: false,
      errorMessageFa: 'مقادیر محورهای دو سر بازه (x1 و x2 یا y1 و y2) نباید برابر باشند.',
      wx: 0,
      wy: 0,
      r1: 0,
      r2: 0,
      finalValue: 0,
      extrapolated: false,
      stepsFa: ['', '', ''],
    };
  }

  const wx = (x - x1) / (x2 - x1);
  const wy = (y - y1) / (y2 - y1);
  const r1 = q11 + wx * (q21 - q11);
  const r2 = q12 + wx * (q22 - q12);
  const finalValue = r1 + wy * (r2 - r1);

  const round2 = (n: number) => Number(n.toFixed(3));
  const minX = Math.min(x1, x2);
  const maxX = Math.max(x1, x2);
  const minY = Math.min(y1, y2);
  const maxY = Math.max(y1, y2);
  const extrapolated = x < minX || x > maxX || y < minY || y > maxY;

  return {
    valid: true,
    errorMessageFa: extrapolated
      ? 'نقطه هدف خارج از محدوده ۴ سلول مرجع قرار دارد (نتیجه برون‌یابی شده است).'
      : null,
    wx: round2(wx),
    wy: round2(wy),
    r1: round2(r1),
    r2: round2(r2),
    finalValue: round2(finalValue),
    extrapolated,
    stepsFa: [
      `گام ۱ (درونیابی افقی در سطر Y₁=${y1}): R₁ = ${q11} + ${round2(wx)} × (${q21} - ${q11}) = ${round2(r1)}`,
      `گام ۲ (درونیابی افقی در سطر Y₂=${y2}): R₂ = ${q12} + ${round2(wx)} × (${q22} - ${q12}) = ${round2(r2)}`,
      `گام ۳ (درونیابی عمودی در محور Y=${y}): Final = ${round2(r1)} + ${round2(wy)} × (${round2(r2)} - ${round2(r1)}) = ${round2(finalValue)}`,
    ],
  };
}

// ============================================================================
// TOOL 2 PURE LOGIC & ATLAS: POST-REMAP CRISIS & RELEARN DIAGNOSTIC WIZARD
// ============================================================================

export type CrisisScenarioId =
  | 'flash_100pct_mismatch'
  | 'bricked_no_mil'
  | 'immo_off_trap'
  | 'hidden_knock_load'
  | 'throttle_cut_over_5000'
  | 'idle_hunting_after_pedal';

export interface CrisisTriageStep {
  stepNumber: number;
  actionTitleFa: string;
  criticalRuleFa: string;
  targetLessonRefFa: string;
}

export interface CrisisScenarioSpec {
  id: CrisisScenarioId;
  titleFa: string;
  symptomFa: string;
  severity: 'critical' | 'high' | 'medium';
  immediateStopRuleFa: string;
  steps: CrisisTriageStep[];
}

export const CRISIS_TRIAGE_SCENARIOS: readonly CrisisScenarioSpec[] = [
  {
    id: 'bricked_no_mil',
    titleFa: 'سناریوی ۲: خاموشی چراغ چک و قطع ارتباط حین دانلود (Bricked ECU)',
    symptomFa:
      'وقفه دانلود در میانه Write، استارت نخوردن خودرو و خاموش ماندن دائم چراغ چک (خرابی ناحیه Bootloader در حافظه فلش).',
    severity: 'critical',
    immediateStopRuleFa:
      'سوئیچ خودرو را به هیچ عنوان نبندید! با بستن سوئیچ دسترسی باس OBD در حالت ریکاوری از بین می‌رود.',
    steps: [
      {
        stepNumber: 1,
        actionTitleFa: 'پایدارسازی ولتاژ باتری و پورت USB (۱۳.۵–۱۴.۰ ولت)',
        criticalRuleFa:
          'اتصال شارژر تثبیت‌کننده (Battery Support)، خاموش کردن مصرف‌کننده‌ها/فن و قرار دادن لپ‌تاپ در حالت High Performance بدون Sleep.',
        targetLessonRefFa: 'درس ۱۹-۶ (چک‌لیست ۴ گانه تغذیه)',
      },
      {
        stepNumber: 2,
        actionTitleFa: 'تلاش مجدد فوری از طریق OBD بدون بستن سوئیچ',
        criticalRuleFa:
          'تا زمانی که سوئیچ باز است، بلافاصله فایل دامپ کامل/اورجینال یا فایل کارخانه صحیح را دوباره Write کنید.',
        targetLessonRefFa: 'درس ۱۹-۲ (پروتکل واکنش سریع)',
      },
      {
        stepNumber: 3,
        actionTitleFa: 'انتقال روی میز کار: Bench / Boot Mode Recovery (TNM / K-TAG / JTAG / GPT)',
        criticalRuleFa:
          'در صورت قطع سوئیچ یا عدم پاسخ OBD، درب ایسیو را باز کرده و با اتصال Boot Pin (مقاومت ۱ تا ۱۰ کیلواهم) پردازنده را به Internal Mask ROM بوت و بکاپ کامل / فایل Bitmap را تزریق کنید.',
        targetLessonRefFa: 'درس ۱۹-۶ (Boot Mode) و ۱۱-۴ (Bitmap)',
      },
      {
        stepNumber: 4,
        actionTitleFa: 'تصدیق چک‌سام دستی در TNM 7000 (در خطای چک‌سام پس از رایت)',
        criticalRuleFa:
          'در صورت خطای چک‌سام پس از تغییر جداول روی میز، رایت روی میز با تصحیح چک‌سام پروگرمر بدون نیاز به خودرو.',
        targetLessonRefFa: 'درس ۱۷-۳ (اصلاح دستی چک‌سام TNM 7000)',
      },
    ],
  },
  {
    id: 'flash_100pct_mismatch',
    titleFa: 'سناریوی ۱: خطای ۱۰۰٪ پس از دانلود به‌دلیل انتخاب اشتباه فایل (یورو ۴/۵)',
    symptomFa:
      'دانلود به ۱۰۰٪ می‌رسد اما خودرو استارت نمی‌خورد، خطاهای نامرتبط ثبت می‌شود یا کد سخت‌افزار با کالیبراسیون هم‌خوانی ندارد (مانند EasyU یورو ۴ روی دنا/۲۰۷ EF7 یورو ۵).',
    severity: 'high',
    immediateStopRuleFa:
      'از تکیه صرف به Auto Detect پروگرمر خودداری کنید و لیبل فیزیکی ایسیو و کد کالیبراسیون I110 / یورو ۵ را تطبیق دهید.',
    steps: [
      {
        stepNumber: 1,
        actionTitleFa: 'تطبیق دستی کلاس آلایندگی (Euro 4 vs Euro 5) و نوع گیربکس',
        criticalRuleFa:
          'در ایسیوهای کروز/EasyU، انتخاب دستی دقیق نسخه سخت‌افزاری از منوی پروگرمر الزامی است.',
        targetLessonRefFa: 'درس ۱۹-۲ (سناریوی اول)',
      },
      {
        stepNumber: 2,
        actionTitleFa: 'بازگردانی فایل بکاپ ORI یا دانلود نسخه صحیح کارخانه',
        criticalRuleFa:
          'تا تأیید کامل استارت و نبود DTC اشتباه، جدول کالیبراسیون را روی فایل اشتباه اعمال نکنید.',
        targetLessonRefFa: 'درس ۱۱-۵ (مدیریت فایل ORI)',
      },
    ],
  },
  {
    id: 'immo_off_trap',
    titleFa: 'تله خودروهای بی‌کد شده (Immo-Off) در بازار ایران',
    symptomFa:
      'ایسیو قبلاً با امولاتور یا دستکاری بایت‌های دامپ بی‌کد شده است؛ با ریختن فایل استاندارد/ریمپ آماده، کد ضدسرقت دوباره فعال و خودرو خاموش می‌شود.',
    severity: 'critical',
    immediateStopRuleFa:
      'هرگز فایل استوک/آماده استاندارد را پیش از چک کردن وضعیت خطای ایموبلایزر و برچسب تعمیرگاه قبلی روی خودرو رایت نکنید.',
    steps: [
      {
        stepNumber: 1,
        actionTitleFa: 'بررسی چراغ چک/قفل و خطای ایموبلایزر در دیاگ پیش از ریمپ',
        criticalRuleFa:
          'اگر خودرو فاقد سوئیچ تگ‌دار سالم است یا قبلاً Immo-Off شده، این وضعیت را به مشتری اعلام و در فایل ثبت کنید.',
        targetLessonRefFa: 'درس ۱۹-۳ (چالش ایسیوهای بی‌کد)',
      },
      {
        stepNumber: 2,
        actionTitleFa: 'ریمپ منحصراً روی همان دامپ خوانده‌شده Immo-Off یا تعریف کلید با Access Code',
        criticalRuleFa:
          'تغییرات کالیبراسیون را فقط روی همان فایل ایموآف اعمال کنید؛ در زیمنس موقعیت بایت 20 20 20 (01→00) را دست‌نخورده نگه دارید.',
        targetLessonRefFa: 'درس ۱۵-۵ و ۱۹-۳',
      },
    ],
  },
  {
    id: 'hidden_knock_load',
    titleFa: 'پایش ناک پنهان زیر بار (دنده سنگین/سربالایی) و صدای زور زدن موتور',
    symptomFa:
      'در دور آرام یا دیاگ عادی خطایی دیده نمی‌شود، اما زیر بار در دور پایین صدای فلزی ناک یا در دور بالا صدای گرفتگی/زور زدن موتور شنیده می‌شود.',
    severity: 'high',
    immediateStopRuleFa:
      'افزایش هم‌زمان بیش‌ازحد آوانس بدون آزمایش با سوخت بااکتان، فشار معکوس قبل از TDC و شکستگی رینگ/پیستون ایجاد می‌کند.',
    steps: [
      {
        stepNumber: 1,
        actionTitleFa: 'اجرای تست مکمل اکتان استاندارد (تفکیک کیفیت سوخت از کالیبراسیون)',
        criticalRuleFa:
          'اگر با مکمل اکتان صدا رفع شد منشأ سوخت جایگاه است؛ در هر حالت جدول باید با اکتان واقعی سوخت ایران ایمن شود.',
        targetLessonRefFa: 'درس ۲۰-۱ (تحلیل آکوستیک و تست اکتان)',
      },
      {
        stepNumber: 2,
        actionTitleFa: 'استراتژی دوگانه: ریتارد نقطه‌ای جدول جرقه + غنی‌سازی هم‌زمان سوخت',
        criticalRuleFa:
          'در سلول‌های دور پایین/بار بالا آوانس را ریتارد کرده و سوخت (Lambda/KFLBTS) را برای خنک‌کاری تبخیری غنی‌تر کنید.',
        targetLessonRefFa: 'درس ۱۹-۴ (مهار ناک)',
      },
    ],
  },
  {
    id: 'throttle_cut_over_5000',
    titleFa: 'کُپ ناگهانی یا گاز خوردن پله‌پله دریچه گاز برقی بالای ۵۰۰۰ RPM',
    symptomFa:
      'خودرو تا ۵۰۰۰ RPM روان است اما از ۵۰۰۰ RPM به بالا ناگهان توان بریده، دریچه بسته یا پله‌پله گاز می‌خورد (ناسازگاری گشتاور و بار موتور).',
    severity: 'high',
    immediateStopRuleFa:
      'تا تست خطی بودن ولتاژ پتانسیومترهای پدال و دریچه گاز در دیاگ انجام نشده است، درصدهای تند را نگه ندارید.',
    steps: [
      {
        stepNumber: 1,
        actionTitleFa: 'بررسی هم‌خوانی ولتاژ پدال و دریچه گاز (Throttle/Pedal Trace) در دیاگ',
        criticalRuleFa:
          'اطمینان از نبود افت ولتاژ مکانیکی پتانسیومتر قبل از دستکاری مجدد فایل.',
        targetLessonRefFa: 'درس ۲۰-۴ (عیب‌یابی ۳ مرحله‌ای بالای ۵۰۰۰ RPM)',
      },
      {
        stepNumber: 2,
        actionTitleFa: 'بازگردانی ۴ گروه جدول به فابریک و آزمون مجدد بالای ۵۰۰۰ RPM',
        criticalRuleFa:
          'چهار جدول Engine Load، Optimum Torque، Pedal Position و Throttle Position را به فابریک برگردانید و در صورت رفع عیب، با شیب ملایم‌تر اصلاح کنید.',
        targetLessonRefFa: 'درس ۲۰-۴ (پروتکل ۴ جدول)',
      },
    ],
  },
  {
    id: 'idle_hunting_after_pedal',
    titleFa: 'نوسان دور آرام یا بالا ایستادن دور موتور (۱۱۰۰–۱۲۰۰ RPM) پس از ریمپ پدال',
    symptomFa:
      'پس از حذف تاخیر پدال گاز، دور آرام موتور هنگام رها کردن پدال روی ۱۱۰۰ تا ۱۲۰۰ RPM قفل می‌شود یا نوسان موجی دارد.',
    severity: 'medium',
    immediateStopRuleFa:
      'در ناحیه ۰٪ پدال گاز (بخش ابتدایی جداول) نباید هیچ‌گونه درصد افزایشی اعمال شود.',
    steps: [
      {
        stepNumber: 1,
        actionTitleFa: 'بازگردانی ۲ سطر اول و ۲ ستون اول جداول دوبعدی به مقادیر فابریک (ORI)',
        criticalRuleFa:
          'برای جداول Optimum Torque، Pedal Position و Throttle Position دقیقاً سطرهای ۱–۲ و ستون‌های ۱–۲ به حالت کارخانه بازگردد.',
        targetLessonRefFa: 'درس ۱۹-۵ (فرمول طلایی ۲×۲)',
      },
      {
        stepNumber: 2,
        actionTitleFa: 'بازگردانی ۲ خانه اول در جداول یک‌بعدی (Bosch ME7.4.4)',
        criticalRuleFa:
          'در جداول ۱بعدی ME7.4.4 دو سلول آغازین دست‌نخورده بمانند و سپس ۳ دقیقه سوئیچ جهت Adaptation بسته شود.',
        targetLessonRefFa: 'درس ۱۹-۵ و ۱۸-۴ (قانون ۳ دقیقه)',
      },
    ],
  },
];

export interface IdleHuntingRevertPlan {
  rowsCount: number;
  colsCount: number;
  is1DMap: boolean;
  revertCellCoordinates: Array<{ row: number; col: number }>;
  revertCellCount: number;
  summaryFa: string;
}

export function calcIdleHuntingRevertPlan(params: {
  rowsCount: number;
  colsCount: number;
  is1DMap?: boolean;
}): IdleHuntingRevertPlan {
  const safeRows = Math.max(1, Math.min(32, Math.round(params.rowsCount || 1)));
  const safeCols = Math.max(2, Math.min(32, Math.round(params.colsCount || 2)));
  const is1D = Boolean(params.is1DMap) || safeRows === 1;

  const revertCellCoordinates: Array<{ row: number; col: number }> = [];
  if (is1D) {
    // Two first cells in 1D tables (Bosch ME7.4.4 rule in Lesson 19-5)
    for (let c = 0; c < Math.min(2, safeCols); c += 1) {
      revertCellCoordinates.push({ row: 0, col: c });
    }
  } else {
    // First 2 rows OR first 2 columns (two first rows & two first columns restored to Original)
    for (let r = 0; r < safeRows; r += 1) {
      for (let c = 0; c < safeCols; c += 1) {
        if (r < 2 || c < 2) {
          revertCellCoordinates.push({ row: r, col: c });
        }
      }
    }
  }

  return {
    rowsCount: safeRows,
    colsCount: safeCols,
    is1DMap: is1D,
    revertCellCoordinates,
    revertCellCount: revertCellCoordinates.length,
    summaryFa: is1D
      ? `در جدول یک‌بعدی (${safeCols} سلول)، دقیقاً ۲ خانه اول (Index 0, 1) به مقدار فابریک کارخانه (Original) بازگردانده شود.`
      : `در جدول دوبعدی ${safeRows}×${safeCols}، دقیقاً ۲ سطر اول (RPM پایین) و ۲ ستون اول (بار/پدال صفر) شامل ${revertCellCoordinates.length} سلول به مقدار فابریک کارخانه بازگردانده شود.`,
  };
}

export interface MultiplexRelearnProtocolSpec {
  id: string;
  networkNameFa: string;
  clusterVisualCueFa: string;
  nodesToClear: string[];
  keyOffRuleSeconds: number;
  keyOffRuleLabelFa: string;
  relearnStepsFa: string[];
}

export const MULTIPLEX_RELEARN_PROTOCOLS: readonly MultiplexRelearnProtocolSpec[] = [
  {
    id: 'ecomax_cruise',
    networkNameFa: 'شبکه اکومکس / کروز (ECOMAX / CRUISE MUX)',
    clusterVisualCueFa:
      'نشان قطعی چشمی: درج عبارت انگلیسی CRUISE در زیر عقربه دور موتور صفحه کیلومتر (از انتخاب شبکه SMS که خطای Not Connected می‌دهد پرهیز کنید).',
    nodesToClear: ['BCN', 'FN', 'CBM', 'ICN / ICM (پشت‌آمپر)'],
    keyOffRuleSeconds: 180,
    keyOffRuleLabelFa: '۳ دقیقه بستن کامل سوئیچ (برای ME7.4.4 الزامی) یا ۳۰ ثانیه در ایزی‌یو/کروز',
    relearnStepsFa: [
      'پاک‌سازی خطاهای ارتباطی موقت نودهای BCN، FN، CBM و پشت‌آمپر (ICN) پس از تست جاده.',
      'بستن کامل سوئیچ به مدت استاندارد (۱۸۰ ثانیه در Bosch ME7.4.4 برای ذخیره آداپتیشن دریچه گاز برقی).',
      'باز کردن سوئیچ به‌مدت ۲۰ تا ۳۰ ثانیه بدون فشردن پدال گاز جهت یاددهی نقاط صفر و انتهای دریچه برقی.',
      'پایش ۱ سیکل کامل روشن و خاموش شدن فن رادیاتور در دیاگ پیش از تحویل خودرو به مشتری.',
    ],
  },
  {
    id: 'sms_multiplex',
    networkNameFa: 'شبکه SMS / سازه‌پویش قدیم و سنسور استپر سیمی',
    clusterVisualCueFa:
      'نشان چشمی: عدم درج عبارت CRUISE زیر عقربه دور موتور و تطابق با نودهای BCM / CBM / ICM.',
    nodesToClear: ['BCN', 'FN', 'CBM', 'BCM', 'ICM'],
    keyOffRuleSeconds: 20,
    keyOffRuleLabelFa: '۲۰ ثانیه بستن کامل سوئیچ جهت صفر شدن موقعیت استپر (Home Position)',
    relearnStepsFa: [
      'اجرای گزینه «ریست پارامترهای تطبیقی (Adaptive Reset)» در منوی دیاگ.',
      'بستن سوئیچ به مدت ۲۰ ثانیه جهت بازگشت پین استپر موتور به نقطه صفر.',
      'باز کردن سوئیچ برای ۱۰ ثانیه بدون گاز دادن و سپس استارت آرام موتور.',
      'در صورت قفل بودن خطای کاذب پشت‌آمپر: جداسازی امن قطب منفی باتری پس از خواب شبکه یا ریست نود ICN.',
    ],
  },
];

export interface SparkPlugDiagnosticSpec {
  id: 'optimal' | 'overheating' | 'carbon_fouling' | 'oil_fouling' | 'detonation';
  titleFa: string;
  insulatorColorHex: string;
  depositBadgeColorHex: string;
  visualSignFa: string;
  thermodynamicCauseFa: string;
  calibrationActionFa: string;
}

export const SPARK_PLUG_DIAGNOSTIC_ATLAS: readonly SparkPlugDiagnosticSpec[] = [
  {
    id: 'optimal',
    titleFa: '۱. وضعیت ایده‌آل و سالم (Optimal)',
    insulatorColorHex: '#C8A27A',
    depositBadgeColorHex: '#15803D',
    visualSignFa: 'عایق چینی به رنگ قهوه‌ای روشن یا خاکستری مایل به زرد؛ الکترودها تمیز و بدون خوردگی.',
    thermodynamicCauseFa: 'تعادل کامل نسبت هوا به سوخت (AFR)، زاویه آوانس جرقه بهینه (MBT) و کد حرارتی صحیح شمع.',
    calibrationActionFa: 'تأیید سلامت کامل کالیبراسیون در بازرسی ۳۰۰۰ تا ۵۰۰۰ کیلومتر و عدم نیاز به تغییر در جداول.',
  },
  {
    id: 'overheating',
    titleFa: '۲. کبود شدن / داغ‌کردن (Overheating)',
    insulatorColorHex: '#E2E8F0',
    depositBadgeColorHex: '#2563EB',
    visualSignFa: 'تغییر رنگ بدنه فلزی به آبی/کبود و سفید شدن گچی نوک عایق سرامیکی.',
    thermodynamicCauseFa: 'دمای بسیار بالای محفظه احتراق ناشی از آوانس بیش‌ازحد جرقه، مخلوط رقیق (Lean) یا شمع بیش‌ازحد گرم.',
    calibrationActionFa: 'ریتارد نقطه‌ای جدول Spark Advance، غنی‌سازی سوخت (Lambda / Power Enrichment) و بررسی کد حرارتی شمع.',
  },
  {
    id: 'carbon_fouling',
    titleFa: '۳. دوده زدن خشک (Carbon Fouling)',
    insulatorColorHex: '#27272A',
    depositBadgeColorHex: '#52525B',
    visualSignFa: 'پوشش دوده سیاه و مخملی خشک روی الکترودها و بدنه رزوه شمع.',
    thermodynamicCauseFa: 'غنی بودن بیش‌ازحد مخلوط سوخت (Over-Rich)، ضعف کوئل یا رانندگی مداوم در بار سبک/ترافیک سرد.',
    calibrationActionFa: 'تعدیل (کاهش غنای) جداول پاشش سوخت در نواحی شهری و بار میانی و بررسی ولتاژ جرقه کوئل.',
  },
  {
    id: 'oil_fouling',
    titleFa: '۴. چرب و روغنی (Oil Fouling)',
    insulatorColorHex: '#18181B',
    depositBadgeColorHex: '#92400E',
    visualSignFa: 'رسوب دوده سیاه براق و چرب همراه با بوی روغن سوخته روی رزوه و الکترود.',
    thermodynamicCauseFa: 'روغن‌سوزی مکانیکی ناشی از فرسودگی رینگ پیستون یا لاستیک ساق سوپاپ و گایدها (غیرکالیبراسیونی).',
    calibrationActionFa: 'توقف تغییرات نرم‌افزاری و ارجاع خودرو به تعمیرکار مکانیک جهت رفع نشتی روغن پیش از بهره‌برداری.',
  },
  {
    id: 'detonation',
    titleFa: '۵. آثار دتوناسیون و ناک (Detonation)',
    insulatorColorHex: '#94A3B8',
    depositBadgeColorHex: '#B91C1C',
    visualSignFa: 'وجود نقاط ریز سیاه/خاکستری (پاشش ذرات ذوب‌شده فلز) روی عایق چینی یا ترک‌خوردگی عایق سرامیکی.',
    thermodynamicCauseFa: 'وقوع امواج ضربه‌ای و انفجارهای ثانویه ناک شدید در اتاق احتراق (همراه با ریسک ذوب تاج پیستون در آندوسکوپی).',
    calibrationActionFa: 'کاهش فوری آوانس جرقه در نواحی پربار، استفاده از بنزین با اکتان بالاتر، غنی‌سازی و بازرسی آندوسکوپی پیستون.',
  },
];
