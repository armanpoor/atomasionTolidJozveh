/**
 * Browser-Safe Shared Types, Constants, Figure Blueprint Parser,
 * and Pure Deterministic Engineering Calculators for Session 5A
 * (20-Lesson Book — Part 1: Lessons 1 to 10).
 *
 * ZERO Node.js built-ins so both React UI components and server ingestors/parsers
 * import this file safely.
 */

export const SESSION5A_OWNER_EMAIL = 'hossein.roosta.90@gmail.com';
export const SESSION5A_OWNER_DISPLAY_NAME = 'حسین روستا (Hossein Roosta)';
export const SESSION5A_BATCH_ID = 'batch-session5a-20lessons-part1-v1';
export const SESSION5A_SOURCE_FILE_RELATIVE = 'public/assets/aistudio/5_6_a396131b.md';
export const SESSION5A_SOURCE_FILE_NAME = '5_6_a396131b.md';
export const SESSION5A_NOTEBOOK_NAME_FA = 'مفاهیم پایه کارخان';
export const SESSION5A_EXPORT_DATE_FA = '۱۴۰۵/۹/۱۰';
export const SESSION5A_TOTAL_SOURCE_BYTES = 947891;
export const SESSION5A_EXPECTED_HALF1_LESSONS = 10;
export const SESSION5A_EXPECTED_HALF1_FIGURES = 43;
export const SESSION5A_EXPECTED_HALF2_FIGURES = 44;
export const SESSION5A_EXPECTED_HALF1_FORMULAS = 10;

// ============================================================================
// CANONICAL TARGET EXISTING VOLUME IDs (STRICTLY ZERO NEW VOLUMES!)
// ============================================================================
export const VOL_01_ENGINE_MECHANICS_ID = 'vol-ref-01-engine-mechanics';
export const VOL_02_ELECTRICAL_MULTIPLEX_ID = 'vol-ref-02-electrical-multiplex';
export const VOL_03_DIAGNOSTICS_DTC_ID = 'vol-ref-03-diagnostics-dtc';
export const VOL_04_ECU_FUNDAMENTALS_ID = 'vol-ref-04-ecu-fundamentals';
export const VOL_05_ADVANCED_REMAP_ID = 'vol-ref-05-advanced-remap-winols';
export const VOL_09_DYNO_TOOLS_ID = 'vol-master-09-test-tools-dyno';
export const VOL_10_REMAP_WINOLS_ID = 'vol-master-10-remap-tuning-winols';

// ============================================================================
// 7 NEW CANONICAL CHAPTER IDs FOR SESSION 5A (ROUTED INTO 4 EXISTING VOLUMES)
// ============================================================================
export const CH_S5A_PHILOSOPHY_STAGES_ID = 'ch-s5a-remap-philosophy-stages';
export const CH_S5A_ECU_BINARY_HEX_ENDIAN_ID = 'ch-s5a-ecu-binary-hex-endian';
export const CH_S5A_TORQUE_KNOCK_PLUGS_ID = 'ch-s5a-torque-chain-knock-plugs';
export const CH_S5A_LABEL_IPCO_BOSCH_AECS_DELTA_ID = 'ch-s5a-label-ipco-bosch-aecs-delta';
export const CH_S5A_STATIC_CHECKLIST_MUX_IMMO_ID = 'ch-s5a-static-checklist-mux-immo';
export const CH_S5A_DYNAMIC_LIVE_DATA_IRAN_ID = 'ch-s5a-dynamic-live-data-iran';
export const CH_S5A_MECHANICAL_FUEL_BASEMAP_ID = 'ch-s5a-mechanical-fuel-basemap';

export const SESSION5A_CHAPTER_IDS = [
  CH_S5A_PHILOSOPHY_STAGES_ID,
  CH_S5A_ECU_BINARY_HEX_ENDIAN_ID,
  CH_S5A_TORQUE_KNOCK_PLUGS_ID,
  CH_S5A_LABEL_IPCO_BOSCH_AECS_DELTA_ID,
  CH_S5A_STATIC_CHECKLIST_MUX_IMMO_ID,
  CH_S5A_DYNAMIC_LIVE_DATA_IRAN_ID,
  CH_S5A_MECHANICAL_FUEL_BASEMAP_ID,
] as const;

export const SESSION5A_QUICK_SEARCH_CHIPS: readonly string[] = [
  'MAP 400',
  'Base Map',
  'Wet Compression',
  'Endian',
  'LoHi',
  'NGK Bosch',
  'Remap Gap',
  'AECS وکیوم',
  'Dwell Time',
  'Partial Dump',
  'TPROT',
  'چک‌لیست ۱۱ گانه',
];

// ============================================================================
// LEDGER, DEDUP, FIGURE BLUEPRINT & UNIFIED AUDIT REGISTRY TYPES
// ============================================================================

export type Session5AArtifactCategory =
  | 'external_notebook_toc'
  | 'internal_master_outline'
  | 'embedded_source_audit_footer'
  | 'ai_continuation_prompt';

export interface Session5ARemovedArtifactEntry {
  id: string;
  category: Session5AArtifactCategory;
  lessonNumber: number | null;
  lineStart: number;
  lineEnd: number;
  byteLength: number;
  excerpt: string;
  reasonFa: string;
}

export interface SourceVideoRefEntry {
  lessonNumber: number;
  targetChapterId: string;
  rawFilesLineFa: string;
  videoFileNames: string[];
}

export interface DeferredLessonEntry {
  lessonNumber: number;
  partLabelFa: string;
  titleFa: string;
  lineStart: number;
  lineEnd: number;
  byteLength: number;
  wordCount: number;
  figureCount: number;
  sha256: string;
  deferredToSession: '5B';
}

export type DedupDecisionStatus =
  | 'EXCLUSIVE_NEW'
  | 'DELTA_ENRICHMENT'
  | 'ALREADY_COVERED_CROSSREF';

export interface DedupDecisionEntry {
  id: string;
  lessonNumber: number;
  sectionCode: string;
  sectionTitleFa: string;
  status: DedupDecisionStatus;
  sourceWordCount: number;
  injectedWordCount: number;
  targetVolumeId: string;
  targetChapterId: string;
  existingCoveredVolumeId: string | null;
  existingCoveredChapterId: string | null;
  existingCoveredAnchorId: string | null;
  rationaleFa: string;
  preservedExclusiveHighlightsFa: string[];
}

export interface FigureBlueprintEntry {
  id: string;
  figureCode: string;
  lessonNumber: number;
  targetVolumeId: string;
  targetChapterId: string;
  sourceLineNumber: number;
  referenceVideoFile: string;
  videoSection: string;
  requiredScreenshotDescFa: string;
  status: 'pending_upload' | 'asset_ready';
  rawTag: string;
}

export interface Session5ASensorResult {
  name: string;
  titleFa: string;
  status: 'PASS' | 'FAIL';
  summaryFa: string;
  details: Record<string, unknown>;
}

export interface Session5AByteConservation {
  totalSourceBytes: number;
  half1RawBytes: number;
  half1ActiveBytes: number;
  deferredToPart2Bytes: number;
  quarantinedArtifactBytes: number;
  computedTotalBytes: number;
  exactMatch: boolean;
}

export interface Session5AChapterRouteSummary {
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

export interface Session5ADiffScorecard {
  sessionId: 'session5a_20l_part1';
  generatedAt: string;
  ownerEmail: string;
  ownerDisplayName: string;
  sourceFileName: string;
  notebookNameFa: string;
  exportDateFa: string;
  sourceFileSha256: string;
  outputSha256: string;
  half1LessonsParsed: number;
  half1OrderedSequence: number[];
  half1RawWordCount: number;
  half1InjectedWordCount: number;
  half1FormulaBlocksCount: number;
  half1FiguresCount: number;
  half2DeferredLessonsCount: number;
  half2DeferredWordCount: number;
  half2DeferredFiguresCount: number;
  outlineValidatedLessons: number[];
  byteConservation: Session5AByteConservation;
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
  chapterRoutes: Session5AChapterRouteSummary[];
  dedupDecisionLedger: DedupDecisionEntry[];
  deferredToPart2Ledger: DeferredLessonEntry[];
  removedArtifactsLedger: Session5ARemovedArtifactEntry[];
  missingVisualsManifest: FigureBlueprintEntry[];
  sensors: Session5ASensorResult[];
  allSensorsPassed: boolean;
}

// Unified Harness Audit Registry Interfaces (Sessions 2, 3, 4, 5A, 5B)
export type UnifiedAuditSessionId =
  | 'session2_ecu14'
  | 'session3_nb5'
  | 'session4_6chats'
  | 'session5a_20l_part1'
  | 'session5b_20l_part2';

export interface UnifiedAuditSessionSummary {
  sessionId: UnifiedAuditSessionId;
  badgeFa: string;
  titleFa: string;
  subtitleFa: string;
  ownerEmail: string;
  inputWordCount: number;
  outputWordCount: number;
  quarantinedCount: number;
  sensorsPassed: number;
  sensorsTotal: number;
  allSensorsPassed: boolean;
  outputSha256: string;
  chaptersRoutedCount: number;
  highlightMetricFa: string;
}

export interface UnifiedAuditRegistrySnapshot {
  generatedAt: string;
  totalSessions: number;
  allSessionsHealthy: boolean;
  aggregateTelemetry: {
    totalDeterministicWordsManaged: number;
    totalQuarantinedArtifacts: number;
    totalSensorsPassed: number;
    totalSensorsCount: number;
    totalPendingFigureBlueprints: number;
    totalPendingFigureBlueprintsPart1?: number;
    totalPendingFigureBlueprintsPart2?: number;
    totalDeferredPart2Words: number;
    totalDedupSubsectionsAudited: number;
    totalAntiBrickTrapsInRegistry: number;
  };
  sessions: UnifiedAuditSessionSummary[];
}

// ============================================================================
// BROWSER-SAFE FIGURE BLUEPRINT TAG PARSER (HANDLES STANDALONE & GLUED TAGS)
// ============================================================================

export interface ParsedFigureBlueprintFields {
  figureCode: string;
  referenceVideoFile: string;
  videoSection: string;
  requiredScreenshotDescFa: string;
  rawTag: string;
}

export interface SplitFigureLineResult {
  beforeText: string;
  blueprint: ParsedFigureBlueprintFields | null;
  afterText: string;
}

function stripPersianQuotes(value: string): string {
  return value.replace(/^[«"'\s]+|[»"'\s]+$/g, '').trim();
}

/**
 * Parses a single `🖼️ **[شکل X-Y | فایل مرجع: ... | بخش ویدئو: ... | شرح تصویر/اسکرین‌شات مورد نیاز: ...]**`
 * block even when the original markdown export glued the closing `]` directly to a following bold heading
 * (e.g. `...»]۱. پردازنده مرکزی...**`).
 * Guarantees 0 dropped adjacent characters and restores balanced `**...**` on the detached trailing text.
 */
export function splitLineWithFigureBlueprint(rawLine: string): SplitFigureLineResult {
  const emojiIdx = rawLine.indexOf('🖼️');
  if (emojiIdx < 0) {
    return { beforeText: rawLine, blueprint: null, afterText: '' };
  }

  const openBracketIdx = rawLine.indexOf('[', emojiIdx);
  if (openBracketIdx < 0) {
    return { beforeText: rawLine, blueprint: null, afterText: '' };
  }

  // Find the closing `]` of the blueprint tag (ignoring any nested brackets if present)
  let depth = 0;
  let closeBracketIdx = -1;
  for (let i = openBracketIdx; i < rawLine.length; i += 1) {
    const ch = rawLine[i];
    if (ch === '[') depth += 1;
    else if (ch === ']') {
      depth -= 1;
      if (depth === 0) {
        closeBracketIdx = i;
        break;
      }
    }
  }

  if (closeBracketIdx < 0) {
    return { beforeText: rawLine, blueprint: null, afterText: '' };
  }

  const beforeText = rawLine.slice(0, emojiIdx).trim();
  const innerContent = rawLine.slice(openBracketIdx + 1, closeBracketIdx).trim();
  const afterClose = rawLine.slice(closeBracketIdx + 1);

  let afterText = '';
  let rawTag = '';
  if (afterClose.startsWith('**')) {
    rawTag = rawLine.slice(emojiIdx, closeBracketIdx + 3);
    afterText = afterClose.slice(2).trim();
  } else {
    rawTag = `${rawLine.slice(emojiIdx, closeBracketIdx + 1)}**`;
    const trailingTrimmed = afterClose.trim();
    if (trailingTrimmed) {
      // Because the source tag started with `**[` and did NOT close `**` immediately after `]`,
      // any trailing text containing a closing `**` (like `۱. عنوان...**` or `💡 نکته طلایی:** متن`)
      // was originally bold-opened! Restore its opening `**` cleanly if it has an odd number of `**`.
      const boldMarkerCount = (trailingTrimmed.match(/\*\*/g) || []).length;
      afterText = boldMarkerCount % 2 === 1 ? `**${trailingTrimmed}` : trailingTrimmed;
    }
  }

  const segments = innerContent.split('|').map((s) => s.trim()).filter(Boolean);
  const figureCode = segments[0] || 'شکل مرجع';

  let referenceVideoFile = 'منبع ویدئویی کارگاهی';
  let videoSection = 'بخش آموزشی مرتبط';
  let requiredScreenshotDescFa = innerContent;

  for (const seg of segments.slice(1)) {
    if (/^فایل\s*مرجع\s*[:：]/.test(seg)) {
      referenceVideoFile = stripPersianQuotes(seg.replace(/^فایل\s*مرجع\s*[:：]\s*/, ''));
    } else if (/^بخش\s*ویدئو\s*[:：]/.test(seg)) {
      videoSection = stripPersianQuotes(seg.replace(/^بخش\s*ویدئو\s*[:：]\s*/, ''));
    } else if (/^شرح\s*تصویر/.test(seg)) {
      requiredScreenshotDescFa = stripPersianQuotes(
        seg.replace(/^شرح\s*تصویر(?:\/اسکرین‌شات)?\s*مورد\s*نیاز\s*[:：]\s*/, '')
      );
    }
  }

  return {
    beforeText,
    blueprint: {
      figureCode,
      referenceVideoFile,
      videoSection,
      requiredScreenshotDescFa,
      rawTag,
    },
    afterText,
  };
}

// ============================================================================
// TOOL 1 PURE LOGIC: 11-POINT PRE-REMAP CHECKLIST + LIVE DATA + COMPRESSION + FUEL
// ============================================================================

export interface PreRemapChecklistItemSpec {
  id: string;
  stepNumber: number;
  categoryFa: 'الکترونیک و شبکه' | 'پارامتر زنده' | 'مکانیک و سوخت' | 'میدانی';
  titleFa: string;
  criticalStop: boolean;
  detailFa: string;
}

export const PRE_REMAP_11_POINT_CHECKLIST: readonly PreRemapChecklistItemSpec[] = [
  {
    id: 'chk-01',
    stepNumber: 1,
    categoryFa: 'الکترونیک و شبکه',
    titleFa: 'شناسایی نرم‌افزاری ECU و تفکیک DTCهای حیاتی از کاذب',
    criticalStop: true,
    detailFa: 'اسکن کامل خطاهای فعال؛ رفع قطعی خطاهای سنسور اکسیژن، ناک، مپ، کویل و دریچه گاز پیش از هرگونه ریمپ.',
  },
  {
    id: 'chk-02',
    stepNumber: 2,
    categoryFa: 'الکترونیک و شبکه',
    titleFa: 'بازرسی سلامت ۷ نود مالتی‌پلکس (ABS / Airbag / EPS / BCM / ICM / MFD / ECU)',
    criticalStop: false,
    detailFa: 'اطمینان از نبود خطای شبکه CAN و اجرای تست عملگرهای BCM و فن‌های خنک‌کننده.',
  },
  {
    id: 'chk-03',
    stepNumber: 3,
    categoryFa: 'الکترونیک و شبکه',
    titleFa: 'اجرای پروتکل ۵گانه ایموبلایزر (Immobilizer Status)',
    criticalStop: true,
    detailFa: 'بررسی تطابق سوئیچ، آنتن ترانسپوندر، وضعیت قفل/آزاد بودن ECU و ثبت کد ایمو پیش از دانلود.',
  },
  {
    id: 'chk-04',
    stepNumber: 4,
    categoryFa: 'پارامتر زنده',
    titleFa: 'تست دینامیک واکنش دریچه گاز برقی (DBW Snap Test)',
    criticalStop: true,
    detailFa: 'کنترل هم‌خوانی پتانسیومترهای دوگانه پدال گاز و دریچه و اطمینان از رسیدن به زاویه بازشدن کامل بدون گیرپاژ.',
  },
  {
    id: 'chk-05',
    stepNumber: 5,
    categoryFa: 'پارامتر زنده',
    titleFa: 'ارزیابی ولتاژ باتری/دینام، زمان پاشش انژکتور و فشار MAP / جریان MAF',
    criticalStop: true,
    detailFa: 'خط قرمز مطلق: MAP درجا بالای 400 mbar (نرمال 340–360 mbar) یا انحراف MAF از ~10 kg/h در EF7 EasyU.',
  },
  {
    id: 'chk-06',
    stepNumber: 6,
    categoryFa: 'پارامتر زنده',
    titleFa: 'پایش زمان‌بندی سوپاپ (CMP/VVT)، زاویه جرقه، Dwell Time و Waste Torque',
    criticalStop: false,
    detailFa: 'بررسی سلامت تایم تسمه/زنجیر، عدم وجود ناک ریتارد در حالت عادی و تعادل گشتاور هدررفته درجا.',
  },
  {
    id: 'chk-07',
    stepNumber: 7,
    categoryFa: 'پارامتر زنده',
    titleFa: 'تحلیل سنسور اکسیژن (0.1–0.9V Closed-Loop و افت 0.0V در Overrun) و STFT/LTFT (±5%)',
    criticalStop: true,
    detailFa: 'سنسور اکسیژن بالادست باید نوسان سریع 0.1 تا 0.9V داشته باشد و هنگام رهاکردن گاز (Overrun Fuel Cut) به 0.0V سقوط کند.',
  },
  {
    id: 'chk-08',
    stepNumber: 8,
    categoryFa: 'پارامتر زنده',
    titleFa: 'تست پایداری دور ثابت 3000 RPM و بررسی دستکاری کیلومتر ECU',
    criticalStop: false,
    detailFa: 'نگه‌داشتن موتور در 3000 RPM بدون بار برای کشف میس‌فایر، نوسان ولتاژ یا افت فشار سوخت پنهان.',
  },
  {
    id: 'chk-09',
    stepNumber: 9,
    categoryFa: 'مکانیک و سوخت',
    titleFa: 'تست کمپرس خشک و تر سیلندرها (تلرانس مجاز حداکثر ۱۰٪) و بررسی روغن‌سوزی/یاتاقان',
    criticalStop: true,
    detailFa: 'اختلاف بیش از ۱۰٪ بین سیلندرها یا دود آبی/صدای یاتاقان مانع قطعی ریمپ است.',
  },
  {
    id: 'chk-10',
    stepNumber: 10,
    categoryFa: 'مکانیک و سوخت',
    titleFa: 'آزمون‌های سه‌گانه سوخت‌رسانی (فشار 3.5–4.5 bar، دبی 90–120 L/h، افت فشار پسماند) و تشخیص دریچه گاز بزرگ‌تر',
    criticalStop: true,
    detailFa: 'تشخیص کلینیکی دریچه گاز بزرگ‌تر (مثلاً دریچه نیسان روی پژو) از اشباع MAP در TPS 50–60%.',
  },
  {
    id: 'chk-11',
    stepNumber: 11,
    categoryFa: 'میدانی',
    titleFa: 'ارزیابی کلاچ، جلوبندی/میزان‌فرمان، سیستم خنک‌کاری و تست میدانی پیش از ریمپ',
    criticalStop: false,
    detailFa: 'بکسواد صفحه کلاچ یا لرزش شاسی/میزان‌فرمان هم تست جاده و هم ایمنی غلتک داینو را مختل می‌کند.',
  },
];

export type IranEngineLiveDataCode = 'TU5' | 'EF7' | 'XU7' | 'M15';

export interface EngineLiveDataStandard {
  code: IranEngineLiveDataCode;
  titleFa: string;
  idleRpmRange: [number, number];
  mapIdleNormalMbar: [number, number];
  mapRedlineMbar: number;
  mafIdleTargetKgh: number | null;
  mafToleranceKgh: number | null;
  injTimeIdleMs: [number, number];
  sparkIdleDeg: [number, number];
  batteryChargingV: [number, number];
  fuelTrimLimitPct: number;
  notesFa: string;
}

export const IRAN_ENGINE_LIVE_DATA_STANDARDS: Record<IranEngineLiveDataCode, EngineLiveDataStandard> = {
  TU5: {
    code: 'TU5',
    titleFa: 'پیشرانه TU5 (پژو ۲۰۶ تیپ ۵ / ۲۰۷ / رانا)',
    idleRpmRange: [730, 820],
    mapIdleNormalMbar: [320, 360],
    mapRedlineMbar: 400,
    mafIdleTargetKgh: null,
    mafToleranceKgh: null,
    injTimeIdleMs: [2.6, 3.6],
    sparkIdleDeg: [4, 12],
    batteryChargingV: [13.6, 14.5],
    fuelTrimLimitPct: 5,
    notesFa: 'موتور ۱۶ سوپاپ حساس به نشتی خلا و تایم تسمه؛ فشار MAP بالای 400 mbar نشانه برهم‌خوردگی تایم یا نشتی شدید است.',
  },
  EF7: {
    code: 'EF7',
    titleFa: 'پیشرانه ملی EF7 (سمند / سورن / دنا — Bosch / EasyU)',
    idleRpmRange: [750, 850],
    mapIdleNormalMbar: [330, 370],
    mapRedlineMbar: 400,
    mafIdleTargetKgh: 10.0,
    mafToleranceKgh: 1.5,
    injTimeIdleMs: [2.5, 3.8],
    sparkIdleDeg: [5, 14],
    batteryChargingV: [13.6, 14.5],
    fuelTrimLimitPct: 5,
    notesFa: 'در EF7 با ایسیو EasyU سنسور MAF درجا باید حدود 10 kg/h باشد و سیستم CVVT باید زاویه پایدار نشان دهد.',
  },
  XU7: {
    code: 'XU7',
    titleFa: 'پیشرانه XU7 / XU7P (پژو ۴۰۵ / پارس / سمند)',
    idleRpmRange: [800, 900],
    mapIdleNormalMbar: [340, 380],
    mapRedlineMbar: 400,
    mafIdleTargetKgh: null,
    mafToleranceKgh: null,
    injTimeIdleMs: [3.0, 4.4],
    sparkIdleDeg: [6, 14],
    batteryChargingV: [13.5, 14.4],
    fuelTrimLimitPct: 5,
    notesFa: 'موتور ۸ سوپاپ حساس به فیلر سوپاپ و نشتی منیفولد؛ عبور MAP درجا از 400 mbar مانع قطعی ریمپ است.',
  },
  M15: {
    code: 'M15',
    titleFa: 'پیشرانه M15 (تیبا / ساینا / کوییک / اطلس)',
    idleRpmRange: [780, 880],
    mapIdleNormalMbar: [330, 375],
    mapRedlineMbar: 400,
    mafIdleTargetKgh: null,
    mafToleranceKgh: null,
    injTimeIdleMs: [2.7, 3.9],
    sparkIdleDeg: [5, 13],
    batteryChargingV: [13.6, 14.5],
    fuelTrimLimitPct: 5,
    notesFa: 'بررسی سلامت استپر/دریچه برقی و نوسان O2 پیش از ریمپ الزامی است.',
  },
};

export interface LiveDataValidationInput {
  engineCode: IranEngineLiveDataCode;
  mapIdleMbar: number;
  mafIdleKgh?: number | null;
  stftPct: number;
  ltftPct: number;
  o2IdleMinV: number;
  o2IdleMaxV: number;
  o2OverrunDropToZero: boolean;
  knockRetardIdleDeg: number;
  tpsAtMapSaturationPct?: number | null;
  mapAtHalfTpsMbar?: number | null;
  baroMbar?: number;
}

export interface LiveDataFinding {
  code: string;
  severity: 'stop' | 'warn' | 'ok';
  titleFa: string;
  detailFa: string;
}

export interface LiveDataValidationResult {
  verdict: 'PASS' | 'CONDITIONAL' | 'STOP';
  combinedFuelTrimPct: number;
  oversizedThrottleDetected: boolean;
  findings: LiveDataFinding[];
}

export function evaluateLiveDataHealth(input: LiveDataValidationInput): LiveDataValidationResult {
  const std = IRAN_ENGINE_LIVE_DATA_STANDARDS[input.engineCode];
  const findings: LiveDataFinding[] = [];
  let hasStop = false;
  let hasWarn = false;

  // 1. MAP Idle Redline (> 400 mbar)
  if (input.mapIdleMbar > std.mapRedlineMbar) {
    hasStop = true;
    findings.push({
      code: 'MAP_OVER_400_MBAR',
      severity: 'stop',
      titleFa: `خط قرمز MAP درجا (${input.mapIdleMbar} mbar > ${std.mapRedlineMbar} mbar)`,
      detailFa: `فشار منیفولد در دور آرام خارج از محدوده نرمال (${std.mapIdleNormalMbar[0]}–${std.mapIdleNormalMbar[1]} mbar) است. احتمال نشتی هوای کاذب، برهم‌خوردگی تایم تسمه/سوپاپ یا فیلر نامناسب بسیار بالاست — ریمپ ممنوع!`,
    });
  } else if (
    input.mapIdleMbar < std.mapIdleNormalMbar[0] - 25 ||
    input.mapIdleMbar > std.mapIdleNormalMbar[1] + 20
  ) {
    hasWarn = true;
    findings.push({
      code: 'MAP_BORDERLINE',
      severity: 'warn',
      titleFa: `MAP درجا در مرز هشدار (${input.mapIdleMbar} mbar)`,
      detailFa: `بازه ایده‌آل برای ${std.code} حدود ${std.mapIdleNormalMbar[0]} تا ${std.mapIdleNormalMbar[1]} mbar است؛ شلنگ‌های خلا و استپر/دریچه را بازبینی کنید.`,
    });
  } else {
    findings.push({
      code: 'MAP_OK',
      severity: 'ok',
      titleFa: `فشار MAP درجا نرمال (${input.mapIdleMbar} mbar)`,
      detailFa: `در محدوده سلامت پیشرانه ${std.code} قرار دارد.`,
    });
  }

  // 2. EF7 MAF (~10 kg/h)
  if (std.mafIdleTargetKgh !== null && std.mafToleranceKgh !== null && typeof input.mafIdleKgh === 'number' && Number.isFinite(input.mafIdleKgh)) {
    const dev = Math.abs(input.mafIdleKgh - std.mafIdleTargetKgh);
    if (dev > std.mafToleranceKgh * 2) {
      hasStop = true;
      findings.push({
        code: 'MAF_OUT_OF_RANGE',
        severity: 'stop',
        titleFa: `انحراف شدید سنسور MAF (${input.mafIdleKgh} kg/h در برابر هدف ~10 kg/h)`,
        detailFa: 'کثیفی المنت MAF، نشتی هوای پس از سنسور یا خرابی سنسور جرمی هوا باعث خطای مستقیم در محاسبه بار موتور می‌شود.',
      });
    } else if (dev > std.mafToleranceKgh) {
      hasWarn = true;
      findings.push({
        code: 'MAF_DRIFT',
        severity: 'warn',
        titleFa: `انحراف جزئی MAF (${input.mafIdleKgh} kg/h)`,
        detailFa: 'مقدار مرجع EF7 EasyU در دور آرام حدود 10 kg/h است؛ فیلتر هوا و المنت MAF بررسی شود.',
      });
    } else {
      findings.push({
        code: 'MAF_OK',
        severity: 'ok',
        titleFa: `جریان هوای MAF نرمال (${input.mafIdleKgh} kg/h)`,
        detailFa: 'مطابق با مرجع ~10 kg/h پیشرانه EF7 EasyU.',
      });
    }
  }

  // 3. STFT / LTFT (±5% standard window)
  const combinedFuelTrimPct = Number((input.stftPct + input.ltftPct).toFixed(2));
  if (Math.abs(input.stftPct) > 10 || Math.abs(input.ltftPct) > 10 || Math.abs(combinedFuelTrimPct) > 12) {
    hasStop = true;
    findings.push({
      code: 'FUEL_TRIM_CRITICAL',
      severity: 'stop',
      titleFa: `خطای بحرانی ضرایب اصلاح سوخت (STFT=${input.stftPct}%, LTFT=${input.ltftPct}%, جمع=${combinedFuelTrimPct}%)`,
      detailFa: 'انحراف شدید از بازه ±5% نشانه نشتی هوا، افت فشار سوخت یا انژکتور معیوب است؛ پیش از رفع عیب ریمپ انجام نشود.',
    });
  } else if (Math.abs(input.stftPct) > std.fuelTrimLimitPct || Math.abs(input.ltftPct) > std.fuelTrimLimitPct) {
    hasWarn = true;
    findings.push({
      code: 'FUEL_TRIM_WARN',
      severity: 'warn',
      titleFa: `خروج STFT/LTFT از بازه استاندارد ±${std.fuelTrimLimitPct}% (جمع ${combinedFuelTrimPct}%)`,
      detailFa: 'نیاز به بررسی فشار ریل سوخت، کثیفی سوزن‌ها یا نشتی کوچک مسیر هوا پیش از کالیبراسیون دقیق.',
    });
  } else {
    findings.push({
      code: 'FUEL_TRIM_OK',
      severity: 'ok',
      titleFa: `ضرایب سوخت تطبیقی نرمال (STFT=${input.stftPct}%, LTFT=${input.ltftPct}%)`,
      detailFa: `هر دو ضریب درون بازه استاندارد ±${std.fuelTrimLimitPct}% قرار دارند.`,
    });
  }

  // 4. O2 Closed-Loop (0.1–0.9V) & Overrun Fuel Cut drop to 0.0V
  if (!input.o2OverrunDropToZero) {
    hasStop = true;
    findings.push({
      code: 'O2_OVERRUN_NO_DROP',
      severity: 'stop',
      titleFa: 'سنسور اکسیژن هنگام رها کردن گاز (Overrun Fuel Cut) به 0.0V سقوط نمی‌کند',
      detailFa: 'نشانه چکه کردن انژکتور، تنبلی شدید سنسور اکسیژن یا نشتی سیستم سوخت‌رسانی است و ریمپ روی این وضعیت باعث خطای AFR می‌شود.',
    });
  } else if (input.o2IdleMinV > 0.25 || input.o2IdleMaxV < 0.7) {
    hasWarn = true;
    findings.push({
      code: 'O2_SLUGGISH',
      severity: 'warn',
      titleFa: `بازه نوسان سنسور اکسیژن ضعیف (${input.o2IdleMinV}V تا ${input.o2IdleMaxV}V)`,
      detailFa: 'سنسور اکسیژن سالم در حلقه بسته (Closed-Loop) باید بین 0.1V تا 0.9V نوسان سریع داشته باشد.',
    });
  } else {
    findings.push({
      code: 'O2_OK',
      severity: 'ok',
      titleFa: `سلامت سنسور اکسیژن تایید شد (${input.o2IdleMinV}–${input.o2IdleMaxV}V و افت 0.0V در Overrun)`,
      detailFa: 'پاسخ حلقه بسته و قطع سوخت Overrun طبیعی است.',
    });
  }

  // 5. Knock Retard
  if (input.knockRetardIdleDeg > 1.5) {
    hasStop = true;
    findings.push({
      code: 'KNOCK_RETARD_PRESENT',
      severity: 'stop',
      titleFa: `وجود ریتارد ناک فعال (${input.knockRetardIdleDeg}°)`,
      detailFa: 'پیش از ریمپ باید علت ناک واقعی یا کاذب (کیفیت سوخت، دمای موتور، شمع یا لق بودن سنسور) برطرف گردد.',
    });
  }

  // 6. Clinical Oversized Throttle Body Detection (Lesson 10: TPS 50–60% vs MAP saturation)
  const baro = input.baroMbar ?? 980;
  let oversizedThrottleDetected = false;
  if (
    typeof input.tpsAtMapSaturationPct === 'number' &&
    Number.isFinite(input.tpsAtMapSaturationPct) &&
    input.tpsAtMapSaturationPct >= 40 &&
    input.tpsAtMapSaturationPct <= 65 &&
    typeof input.mapAtHalfTpsMbar === 'number' &&
    input.mapAtHalfTpsMbar >= baro - 55
  ) {
    oversizedThrottleDetected = true;
    hasWarn = true;
    findings.push({
      code: 'OVERSIZED_THROTTLE_DETECTED',
      severity: 'warn',
      titleFa: `تشخیص کلینیکی دریچه گاز بزرگ‌تر از استاندارد (اشباع MAP=${input.mapAtHalfTpsMbar} mbar در TPS=${input.tpsAtMapSaturationPct}%)`,
      detailFa: 'وقتی در بازشدن ۵۰ تا ۶۰ درصد دریچه گاز (مثلاً نصب دریچه گاز نیسان روی پژو) فشار منیفولد به اتمسفر می‌رسد، نیمه دوم کورس پدال بی‌اثر شده و نیاز به بازتنظیم دقیق مپ پدال/بار دارد.',
    });
  }

  const verdict: 'PASS' | 'CONDITIONAL' | 'STOP' = hasStop
    ? 'STOP'
    : hasWarn
      ? 'CONDITIONAL'
      : 'PASS';

  return {
    verdict,
    combinedFuelTrimPct,
    oversizedThrottleDetected,
    findings,
  };
}

export interface CompressionTestResult {
  maxBar: number;
  minBar: number;
  deltaPercent: number;
  exceeds10PctRedline: boolean;
  diagnosisFa: string;
  wetInterpretationFa: string | null;
}

export function evaluateCompressionTest(
  dryCylindersBar: number[],
  wetCylindersBar?: number[]
): CompressionTestResult {
  const validDry = dryCylindersBar.filter((v) => Number.isFinite(v) && v > 0);
  if (validDry.length === 0) {
    return {
      maxBar: 0,
      minBar: 0,
      deltaPercent: 0,
      exceeds10PctRedline: false,
      diagnosisFa: 'حداقل فشار یک سیلندر را وارد کنید.',
      wetInterpretationFa: null,
    };
  }
  const maxBar = Math.max(...validDry);
  const minBar = Math.min(...validDry);
  const deltaPercent = Number((((maxBar - minBar) / maxBar) * 100).toFixed(2));
  const exceeds10PctRedline = deltaPercent > 10;

  let wetInterpretationFa: string | null = null;
  if (Array.isArray(wetCylindersBar) && wetCylindersBar.length === dryCylindersBar.length) {
    const lowestIdx = dryCylindersBar.indexOf(minBar);
    const wetVal = wetCylindersBar[lowestIdx];
    if (Number.isFinite(wetVal) && wetVal > 0) {
      const jumpBar = Number((wetVal - minBar).toFixed(2));
      if (jumpBar >= 1.2) {
        wetInterpretationFa = `در تست کمپرس تر (Wet Compression)، فشار سیلندر ${lowestIdx + 1} به میزان +${jumpBar} bar جهش کرد ← نشانه فرسودگی رینگ پیستون یا خط‌افتادگی دیواره سیلندر (ریمپ اکیداً ممنوع).`;
      } else {
        wetInterpretationFa = `در تست کمپرس تر، فشار سیلندر ${lowestIdx + 1} تغییر معناداری نکرد (+${jumpBar} bar) ← نشتی از ناحیه سوپاپ‌ها، سیت سوپاپ یا واشر سرسیلندر است (ریمپ تا رفع مکانیکی ممنوع).`;
      }
    }
  }

  const diagnosisFa = exceeds10PctRedline
    ? `خط قرمز مکانیکی! اختلاف کمپرس سیلندرها ${deltaPercent}% است (بیش از حد مجاز ۱۰٪) — ریمپ اکیداً ممنوع تا رفع عیب مکانیکی.`
    : minBar < 9.5
      ? `کمپرس کلی موتور پایین است (حداقل ${minBar} bar)؛ پیش از تیونینگ سلامت رینگ و سوپاپ بررسی شود.`
      : `توازن کمپرس سیلندرها قابل قبول است (اختلاف ${deltaPercent}% ≤ ۱۰٪، بازه ${minBar} تا ${maxBar} bar).`;

  return {
    maxBar,
    minBar,
    deltaPercent,
    exceeds10PctRedline,
    diagnosisFa,
    wetInterpretationFa,
  };
}

export interface FuelSystemTestResult {
  pressureOk: boolean;
  flowOk: boolean;
  residualHoldOk: boolean;
  verdict: 'PASS' | 'STOP';
  summaryFa: string;
}

export function evaluateFuelSystemTest(params: {
  railPressureBar: number;
  flowRateLh: number;
  residualHoldOk: boolean;
}): FuelSystemTestResult {
  const pressureOk = params.railPressureBar >= 3.5 && params.railPressureBar <= 4.5;
  const flowOk = params.flowRateLh >= 90 && params.flowRateLh <= 120;
  const verdict = pressureOk && flowOk && params.residualHoldOk ? 'PASS' : 'STOP';

  const issues: string[] = [];
  if (!pressureOk) {
    issues.push(`فشار ریل سوخت (${params.railPressureBar} bar) خارج از بازه استاندارد 3.5–4.5 bar است`);
  }
  if (!flowOk) {
    issues.push(`دبی پمپ بنزین (${params.flowRateLh} L/h) خارج از بازه استاندارد 90–120 L/h است`);
  }
  if (!params.residualHoldOk) {
    issues.push('افت فشار پسماند پس از خاموش‌کردن موتور (چکه انژکتور یا خرابی سوپاپ یک‌طرفه/رگولاتور)');
  }

  return {
    pressureOk,
    flowOk,
    residualHoldOk: params.residualHoldOk,
    verdict,
    summaryFa:
      issues.length === 0
        ? 'آزمون سه‌گانه سوخت‌رسانی کاملاً نرمال است (فشار 3.5–4.5 bar، دبی 90–120 L/h، حفظ فشار پسماند تاییدشده).'
        : `نقص سوخت‌رسانی: ${issues.join(' · ')}.`,
  };
}

export function computePreRemapOverallVerdict(params: {
  checkedStepIds: string[];
  liveData: LiveDataValidationResult;
  compression: CompressionTestResult;
  fuel: FuelSystemTestResult;
}): {
  verdict: 'PASS' | 'CONDITIONAL' | 'STOP';
  verdictLabelFa: string;
  uncheckedCriticalCount: number;
  checkedCount: number;
} {
  const checkedSet = new Set(params.checkedStepIds);
  const uncheckedCriticalCount = PRE_REMAP_11_POINT_CHECKLIST.filter(
    (item) => item.criticalStop && !checkedSet.has(item.id)
  ).length;

  const isStop =
    params.liveData.verdict === 'STOP' ||
    params.compression.exceeds10PctRedline ||
    params.fuel.verdict === 'STOP';

  if (isStop) {
    return {
      verdict: 'STOP',
      verdictLabelFa: 'توقف قطعی (STOP) — رفع عیب پیش از ریمپ الزامی است',
      uncheckedCriticalCount,
      checkedCount: checkedSet.size,
    };
  }

  if (params.liveData.verdict === 'CONDITIONAL' || uncheckedCriticalCount > 0 || checkedSet.size < 11) {
    return {
      verdict: 'CONDITIONAL',
      verdictLabelFa: 'مشروط (CONDITIONAL) — تکمیل موارد باقی‌مانده و بررسی هشدارها',
      uncheckedCriticalCount,
      checkedCount: checkedSet.size,
    };
  }

  return {
    verdict: 'PASS',
    verdictLabelFa: 'تأیید سلامت کامل (PASS) — خودرو آماده بکاپ‌گیری و ریمپ مهندسی است',
    uncheckedCriticalCount: 0,
    checkedCount: checkedSet.size,
  };
}

export function buildPreRemapIntakeFormText(params: {
  vehicleModel: string;
  plateOrVin: string;
  ecuModel: string;
  odometerKm: string;
  engineCode: IranEngineLiveDataCode;
  verdictLabelFa: string;
  checkedCount: number;
  liveData: LiveDataValidationResult;
  compression: CompressionTestResult;
  fuel: FuelSystemTestResult;
  customerNotes?: string;
}): string {
  const lines = [
    '══════════════════════════════════════════════════════════',
    'فرم پذیرش و صورت‌جلسه فنی سلامت خودرو پیش از ریمپ (استاندارد سشن ۵A)',
    '══════════════════════════════════════════════════════════',
    `خودرو: ${params.vehicleModel || 'ثبت‌نشده'} | پلاک/VIN: ${params.plateOrVin || 'ثبت‌نشده'}`,
    `پیشرانه: ${params.engineCode} | ایسیو: ${params.ecuModel || 'ثبت‌نشده'} | کیلومتر: ${params.odometerKm || 'ثبت‌نشده'}`,
    `نتیجه نهایی ممیزی پیش از ریمپ: ${params.verdictLabelFa}`,
    `وضعیت چک‌لیست ۱۱گانه: ${params.checkedCount} از ۱۱ مورد تکمیل شد`,
    '----------------------------------------------------------',
    `۱) خلاصه Live Data (${params.liveData.verdict}): جمع Fuel Trim = ${params.liveData.combinedFuelTrimPct}%`,
    ...params.liveData.findings.map((f) => `   - [${f.severity.toUpperCase()}] ${f.titleFa}`),
    `۲) تست کمپرس سیلندرها: حداقل ${params.compression.minBar} / حداکثر ${params.compression.maxBar} bar (اختلاف ${params.compression.deltaPercent}%)`,
    `   - ${params.compression.diagnosisFa}`,
    ...(params.compression.wetInterpretationFa ? [`   - ${params.compression.wetInterpretationFa}`] : []),
    `۳) آزمون سه‌گانه سوخت‌رسانی (${params.fuel.verdict}): ${params.fuel.summaryFa}`,
    ...(params.customerNotes?.trim() ? [`۴) یادداشت کارشناس / مشتری: ${params.customerNotes.trim()}`] : []),
    '----------------------------------------------------------',
    'تعهد ایمنی: پیش از هرگونه تغییر فایل، بکاپ کامل Full Dump ذخیره و چک‌سام تایید می‌شود.',
  ];
  return lines.join('\n');
}

// ============================================================================
// TOOL 2 PURE LOGIC: ECU BUFFER, ENDIANNESS, DRIVETRAIN LOSS, BASE MAP, SPARK PLUGS
// ============================================================================

export interface EcuBufferConversionResult {
  bitWidth: '8bit' | '16bit';
  decimal: number;
  clampedDecimal: number;
  hexBigEndianHiLo: string;
  hexLittleEndianLoHi: string;
  hiByteHex: string;
  loByteHex: string;
  binaryFormatted: string;
  maxRange: number;
  misreadAsTwo8BitValues: [number, number] | null;
  corruptionWarningFa: string;
}

export function convertEcuNumericBuffer(
  rawDecimal: number,
  bitWidth: '8bit' | '16bit'
): EcuBufferConversionResult {
  const maxRange = bitWidth === '8bit' ? 255 : 65535;
  const safeVal = Number.isFinite(rawDecimal) ? Math.round(rawDecimal) : 0;
  const clampedDecimal = Math.max(0, Math.min(maxRange, safeVal));

  if (bitWidth === '8bit') {
    const hex = clampedDecimal.toString(16).toUpperCase().padStart(2, '0');
    const bin = clampedDecimal.toString(2).padStart(8, '0');
    return {
      bitWidth,
      decimal: safeVal,
      clampedDecimal,
      hexBigEndianHiLo: hex,
      hexLittleEndianLoHi: hex,
      hiByteHex: hex,
      loByteHex: hex,
      binaryFormatted: `${bin.slice(0, 4)} ${bin.slice(4)}`,
      maxRange,
      misreadAsTwo8BitValues: null,
      corruptionWarningFa:
        'در مد ۸ بیتی (0 تا 255) هر سلول دقیقاً ۱ بایت است؛ اگر جدول واقعی ECU شانزده‌بیتی باشد و در مد ۸ بیتی ویرایش شود، بایت بالا و پایین از هم گسیخته شده و فایل خراب می‌شود.',
    };
  }

  const hiByte = (clampedDecimal >> 8) & 0xff;
  const loByte = clampedDecimal & 0xff;
  const hiByteHex = hiByte.toString(16).toUpperCase().padStart(2, '0');
  const loByteHex = loByte.toString(16).toUpperCase().padStart(2, '0');
  const bin16 = clampedDecimal.toString(2).padStart(16, '0');

  return {
    bitWidth,
    decimal: safeVal,
    clampedDecimal,
    hexBigEndianHiLo: `${hiByteHex} ${loByteHex}`,
    hexLittleEndianLoHi: `${loByteHex} ${hiByteHex}`,
    hiByteHex,
    loByteHex,
    binaryFormatted: `${bin16.slice(0, 4)} ${bin16.slice(4, 8)} ${bin16.slice(8, 12)} ${bin16.slice(12)}`,
    maxRange,
    misreadAsTwo8BitValues: [hiByte, loByte],
    corruptionWarningFa: `هشدار بحرانی ۸بیتی روی ۱۶بیتی: عدد ${clampedDecimal} در بافر 16-bit HiLo به‌صورت [${hiByteHex} ${loByteHex}] و در LoHi به‌صورت [${loByteHex} ${hiByteHex}] ذخیره می‌شود. خواندن آن در مد 8-bit آن را به دو عدد مجزای [${hiByte}] و [${loByte}] می‌شکند و ویرایش در مد ۸ بیتی نقشه را کاملاً تخریب (Corrupt) می‌کند!`,
  };
}

export function parseHexPairToDecimal(
  hexString: string,
  endianness: 'HiLo' | 'LoHi'
): { decimal: number; valid: boolean; normalizedBytes: string[] } {
  const cleaned = (hexString || '').replace(/0x/gi, '').replace(/[^0-9a-fA-F]/g, '').toUpperCase();
  if (cleaned.length === 0 || cleaned.length > 4) {
    return { decimal: 0, valid: false, normalizedBytes: [] };
  }
  const padded = cleaned.length <= 2 ? cleaned.padStart(2, '0') : cleaned.padStart(4, '0');
  if (padded.length === 2) {
    return {
      decimal: parseInt(padded, 16),
      valid: true,
      normalizedBytes: [padded],
    };
  }
  const b0 = padded.slice(0, 2);
  const b1 = padded.slice(2, 4);
  const valueHex = endianness === 'HiLo' ? `${b0}${b1}` : `${b1}${b0}`;
  return {
    decimal: parseInt(valueHex, 16),
    valid: true,
    normalizedBytes: [b0, b1],
  };
}

export type DrivetrainLayout = 'FWD' | 'RWD' | 'AWD';

export const DRIVETRAIN_LOSS_PRESETS: Record<
  DrivetrainLayout,
  { labelFa: string; minPct: number; typicalPct: number; maxPct: number }
> = {
  FWD: { labelFa: 'دیفرانسیل جلو (FWD · 12–15%)', minPct: 12, typicalPct: 13.5, maxPct: 15 },
  RWD: { labelFa: 'دیفرانسیل عقب (RWD · 15–18%)', minPct: 15, typicalPct: 16.5, maxPct: 18 },
  AWD: { labelFa: 'چهارچرخ محرک (AWD · 20–25%)', minPct: 20, typicalPct: 22.5, maxPct: 25 },
};

export function calcDrivetrainAndHorsepower(params: {
  mode: 'bhp_to_whp' | 'whp_to_bhp';
  powerInput: number;
  drivetrain: DrivetrainLayout;
  customLossPct?: number;
  torqueNm: number;
  rpm: number;
}): {
  lossPct: number;
  bhp: number;
  whp: number;
  drivetrainLossHp: number;
  calculatedHpFromTorqueRpm: number;
  calculatedKwFromTorqueRpm: number;
} {
  const preset = DRIVETRAIN_LOSS_PRESETS[params.drivetrain];
  const lossPct =
    typeof params.customLossPct === 'number' && Number.isFinite(params.customLossPct)
      ? Math.max(5, Math.min(35, params.customLossPct))
      : preset.typicalPct;
  const lossFactor = lossPct / 100;
  const safePower = Math.max(0, Number.isFinite(params.powerInput) ? params.powerInput : 0);

  const bhp =
    params.mode === 'bhp_to_whp'
      ? Number(safePower.toFixed(2))
      : Number((safePower / (1 - lossFactor)).toFixed(2));
  const whp =
    params.mode === 'bhp_to_whp'
      ? Number((safePower * (1 - lossFactor)).toFixed(2))
      : Number(safePower.toFixed(2));

  const safeTorque = Math.max(0, Number.isFinite(params.torqueNm) ? params.torqueNm : 0);
  const safeRpm = Math.max(0, Number.isFinite(params.rpm) ? params.rpm : 0);
  const calculatedHpFromTorqueRpm = Number(((safeTorque * safeRpm) / 7127).toFixed(2));
  const calculatedKwFromTorqueRpm = Number(((safeTorque * 2 * Math.PI * safeRpm) / 60000).toFixed(2));

  return {
    lossPct,
    bhp,
    whp,
    drivetrainLossHp: Number((bhp - whp).toFixed(2)),
    calculatedHpFromTorqueRpm,
    calculatedKwFromTorqueRpm,
  };
}

export interface BaseMapSafeZoneResult {
  targetFuelValue: number;
  targetSparkDeg: number;
  fuelInSafeZone: boolean;
  sparkInSafeZone: boolean;
  overallSafe: boolean;
  guidanceFa: string;
}

export function calcBaseMapSafeZone(params: {
  stockFuelValue: number;
  fuelEnrichmentPct: number;
  stockAdvanceDeg: number;
  sparkRetardPct: number;
}): BaseMapSafeZoneResult {
  const fuelInSafeZone = params.fuelEnrichmentPct >= 5 && params.fuelEnrichmentPct <= 10;
  const sparkInSafeZone = params.sparkRetardPct >= 5 && params.sparkRetardPct <= 10;
  const targetFuelValue = Number(
    (params.stockFuelValue * (1 + params.fuelEnrichmentPct / 100)).toFixed(3)
  );
  const targetSparkDeg = Number(
    (params.stockAdvanceDeg * (1 - params.sparkRetardPct / 100)).toFixed(2)
  );
  const overallSafe = fuelInSafeZone && sparkInSafeZone;

  const guidanceFa = overallSafe
    ? `در محدوده ایمن Base Map (درس ۱۰): غنی‌سازی +${params.fuelEnrichmentPct}% سوخت و ریتارد -${params.sparkRetardPct}% آوانس جرقه برای روشن‌سازی و آب‌بندی امن موتور تقویت‌شده تا رسیدن به داینو و وایدبند.`
    : `خارج از پنجره ایمن Base Map (+5% تا +10% سوخت و -5% تا -10% ریتارد جرقه)! مقادیر را به بازه استاندارد برگردانید تا خطر ذوب پیستون (رقیق‌شدن) یا شستشوی دیواره سیلندر رخ ندهد.`;

  return {
    targetFuelValue,
    targetSparkDeg,
    fuelInSafeZone,
    sparkInSafeZone,
    overallSafe,
    guidanceFa,
  };
}

export interface SparkPlugHeatRangePair {
  thermalLevelFa: string;
  ngkCode: number;
  boschCode: number;
  applicationFa: string;
}

export const NGK_VS_BOSCH_HEAT_RANGE_TABLE: readonly SparkPlugHeatRangePair[] = [
  { thermalLevelFa: 'گرم‌تر (Hotter)', ngkCode: 5, boschCode: 8, applicationFa: 'موتورهای شهری کم‌تراکم و ترافیک سنگین' },
  { thermalLevelFa: 'استاندارد فابریک (Stock NA)', ngkCode: 6, boschCode: 7, applicationFa: 'کد فابریک اغلب پیشرانه‌های تنفس طبیعی ایران (TU5 / XU7 / EF7 فابریک)' },
  { thermalLevelFa: 'یک پله سردتر (Stage 1/2 / تراکم بالاتر)', ngkCode: 7, boschCode: 6, applicationFa: 'پیشرانه‌های ریمپ‌شده پر فشار، تراکم بالا یا توربو شهری (EF7-TC)' },
  { thermalLevelFa: 'دو پله سردتر (High Boost / پیست)', ngkCode: 8, boschCode: 5, applicationFa: 'موتورهای توربوشارژ تقویت‌شده با بوست بالا برای پیشگیری از Pre-ignition' },
  { thermalLevelFa: 'بسیار سرد (مسابقه‌ای / Racing)', ngkCode: 9, boschCode: 4, applicationFa: 'مسابقات و بار حرارتی بسیار بالا (مستعد دوده‌زدن در ترافیک شهری)' },
];

export function compareSparkPlugHeatRange(
  brand: 'NGK' | 'Bosch',
  codeNumber: number
): {
  matchedPair: SparkPlugHeatRangePair;
  inverseRuleExplanationFa: string;
} {
  const matchedPair =
    NGK_VS_BOSCH_HEAT_RANGE_TABLE.find((row) =>
      brand === 'NGK' ? row.ngkCode === codeNumber : row.boschCode === codeNumber
    ) ?? NGK_VS_BOSCH_HEAT_RANGE_TABLE[1];

  return {
    matchedPair,
    inverseRuleExplanationFa:
      brand === 'NGK'
        ? `در استاندارد NGK عدد بالاتر = شمع سردتر است (دفع حرارت سریع‌تر). کد NGK ${matchedPair.ngkCode} معادل کد Bosch ${matchedPair.boschCode} است (${matchedPair.thermalLevelFa}).`
        : `در استاندارد Bosch عدد پایین‌تر = شمع سردتر است (دقیقاً برعکس NGK!). کد Bosch ${matchedPair.boschCode} معادل کد NGK ${matchedPair.ngkCode} است (${matchedPair.thermalLevelFa}).`,
  };
}
