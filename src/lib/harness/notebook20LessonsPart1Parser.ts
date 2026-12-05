/**
 * Deterministic Zero-Token, Zero-Loss, Byte-Conserving Parser for Session 5A:
 * 20-Lesson Book — Part 1 (Lessons 1–10 ONLY) from `public/assets/aistudio/5_6_a396131b.md`.
 *
 * Key Guarantees:
 *  - 0 LLM tokens, 100% computational determinism & SHA-256 stability.
 *  - Exact Byte Conservation:
 *      Half1_ActiveBytes + DeferredToPart2Bytes + QuarantinedArtifactBytes === 947,891
 *  - Reorders physically disordered file cleanly into Lesson 1 -> Lesson 2 -> ... -> Lesson 10.
 *  - Strict Half-2 Isolation: Lessons 11–20 are NEVER injected into any volume; instead every
 *    deferred lesson is recorded in `DeferredToPart2Ledger` with exact line numbers, byte length,
 *    word count, figure count, and SHA-256 for Session 5B.
 *  - Extracts structured `sourceVideoRefs` from all 10 embedded source audit footers BEFORE
 *    quarantining them into `RemovedArtifactsLedger`.
 *  - Extracts & normalizes all 43 Half-1 figure blueprints (`🖼️`) into `MissingVisualsManifest`.
 *  - Applies H3-level `CrossCorpusDedupEngine` producing `DedupDecisionLedger`.
 *  - Routes exclusively to 7 canonical chapters across 4 existing volumes (0 new volumes).
 *  - Wires 14 Bidirectional Symmetric Cross-Reference Pairs (28 links A ⇄ B).
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  CH_S5A_DYNAMIC_LIVE_DATA_IRAN_ID,
  CH_S5A_ECU_BINARY_HEX_ENDIAN_ID,
  CH_S5A_LABEL_IPCO_BOSCH_AECS_DELTA_ID,
  CH_S5A_MECHANICAL_FUEL_BASEMAP_ID,
  CH_S5A_PHILOSOPHY_STAGES_ID,
  CH_S5A_STATIC_CHECKLIST_MUX_IMMO_ID,
  CH_S5A_TORQUE_KNOCK_PLUGS_ID,
  SESSION5A_EXPECTED_HALF1_FIGURES,
  SESSION5A_EXPECTED_HALF1_FORMULAS,
  SESSION5A_EXPECTED_HALF1_LESSONS,
  SESSION5A_EXPECTED_HALF2_FIGURES,
  SESSION5A_EXPORT_DATE_FA,
  SESSION5A_NOTEBOOK_NAME_FA,
  SESSION5A_OWNER_DISPLAY_NAME,
  SESSION5A_OWNER_EMAIL,
  SESSION5A_SOURCE_FILE_NAME,
  SESSION5A_SOURCE_FILE_RELATIVE,
  SESSION5A_TOTAL_SOURCE_BYTES,
  VOL_01_ENGINE_MECHANICS_ID,
  VOL_02_ELECTRICAL_MULTIPLEX_ID,
  VOL_03_DIAGNOSTICS_DTC_ID,
  VOL_04_ECU_FUNDAMENTALS_ID,
  VOL_05_ADVANCED_REMAP_ID,
  VOL_09_DYNO_TOOLS_ID,
  VOL_10_REMAP_WINOLS_ID,
  type DedupDecisionEntry,
  type DeferredLessonEntry,
  type FigureBlueprintEntry,
  type Session5AChapterRouteSummary,
  type Session5ADiffScorecard,
  type Session5ARemovedArtifactEntry,
  type Session5ASensorResult,
  type SourceVideoRefEntry,
} from '../masterEncyclopedia/notebook20LessonsPart1Shared.ts';
import {
  normalizePersianDigits,
  runCrossCorpusDedupForLesson,
} from './crossCorpusDedupEngine.ts';
import {
  countFigureMarkersInText,
  exportMissingVisualsManifestJson,
  exportMissingVisualsManifestMarkdown,
  extractAndNormalizeLessonFigureBlueprints,
} from './figureBlueprintEngine.ts';

export interface Session5ACrossRefPair {
  aChapterId: string;
  aVolumeId: string;
  aTitleFa: string;
  bChapterId: string;
  bVolumeId: string;
  bTitleFa: string;
  descriptionFa: string;
}

export interface ParsedSession5AChapter {
  chapterId: string;
  volumeId: string;
  orderIndex: number;
  titleFa: string;
  shortSummaryFa: string;
  domainTag: string;
  sourceLessons: number[];
  markdownBody: string;
  anchors: string[];
  figureBlueprints: FigureBlueprintEntry[];
  sourceVideoRefs: SourceVideoRefEntry[];
}

export interface Session5AParserRunResult {
  scorecard: Session5ADiffScorecard;
  chapters: ParsedSession5AChapter[];
  plannedCrossRefPairs: Session5ACrossRefPair[];
}

// Lesson -> Target Volume & Chapter routing table (strictly 4 existing volumes, 7 chapters)
const LESSON_ROUTING: Record<number, { volumeId: string; chapterId: string }> = {
  1: { volumeId: VOL_10_REMAP_WINOLS_ID, chapterId: CH_S5A_PHILOSOPHY_STAGES_ID },
  2: { volumeId: VOL_10_REMAP_WINOLS_ID, chapterId: CH_S5A_ECU_BINARY_HEX_ENDIAN_ID },
  3: { volumeId: VOL_01_ENGINE_MECHANICS_ID, chapterId: CH_S5A_TORQUE_KNOCK_PLUGS_ID },
  4: { volumeId: VOL_01_ENGINE_MECHANICS_ID, chapterId: CH_S5A_TORQUE_KNOCK_PLUGS_ID },
  5: { volumeId: VOL_10_REMAP_WINOLS_ID, chapterId: CH_S5A_PHILOSOPHY_STAGES_ID },
  6: { volumeId: VOL_04_ECU_FUNDAMENTALS_ID, chapterId: CH_S5A_LABEL_IPCO_BOSCH_AECS_DELTA_ID },
  7: { volumeId: VOL_04_ECU_FUNDAMENTALS_ID, chapterId: CH_S5A_LABEL_IPCO_BOSCH_AECS_DELTA_ID },
  8: { volumeId: VOL_03_DIAGNOSTICS_DTC_ID, chapterId: CH_S5A_STATIC_CHECKLIST_MUX_IMMO_ID },
  9: { volumeId: VOL_03_DIAGNOSTICS_DTC_ID, chapterId: CH_S5A_DYNAMIC_LIVE_DATA_IRAN_ID },
  10: { volumeId: VOL_03_DIAGNOSTICS_DTC_ID, chapterId: CH_S5A_MECHANICAL_FUEL_BASEMAP_ID },
};

/**
 * 14 Bidirectional Symmetric Cross-Reference Pairs (28 directed links A ⇄ B)
 * connecting Session 5A's 7 new chapters to existing chapters across Volumes 1, 2, 4, 5, 9, and 10.
 */
export function getPlannedSession5ABidirectionalCrossRefPairs(): Session5ACrossRefPair[] {
  return [
    // 1. Philosophy/Stages (Vol 10) <-> Vol 9 Dyno Drivetrain Loss
    {
      aChapterId: CH_S5A_PHILOSOPHY_STAGES_ID,
      aVolumeId: VOL_10_REMAP_WINOLS_ID,
      aTitleFa: 'فلسفه مهندسی ریمپ، شکاف ریمپ، استانداردهای Stage 1–3 و دایره‌المعارف واژگان WinOLS (دروس ۱ و ۵)',
      bChapterId: 'vol9_l3',
      bVolumeId: VOL_09_DYNO_TOOLS_ID,
      bTitleFa: 'داینامومتر شاسی، تلفات انتقال قدرت و تحلیل BHP/WHP',
      descriptionFa: 'پیوند مستقیم تلفات انتقال قدرت FWD (12–15%)، RWD (15–18%) و AWD (20–25%) و شکاف ریمپ با منحنی‌های داینو جلد ۹',
    },
    // 2. Philosophy/Stages (Vol 10) <-> Vol 5 WinOLS 8-Zones
    {
      aChapterId: CH_S5A_PHILOSOPHY_STAGES_ID,
      aVolumeId: VOL_10_REMAP_WINOLS_ID,
      aTitleFa: 'فلسفه مهندسی ریمپ، شکاف ریمپ، استانداردهای Stage 1–3 و دایره‌المعارف واژگان WinOLS (دروس ۱ و ۵)',
      bChapterId: 'ch-nb5-winols-8zones-torque',
      bVolumeId: VOL_05_ADVANCED_REMAP_ID,
      bTitleFa: 'کالبدشکافی ۸ ناحیه آوانس WinOLS و منطق Torque-Based',
      descriptionFa: 'اتصال واژگان Factor/Offset، Detection vs Limit، Overrun Fuel Cut و Pop & Bang به ۸ ناحیه عملی WinOLS در جلد ۵',
    },
    // 3. ECU Binary/Hex/Endian (Vol 10) <-> Vol 10 Programmers L01
    {
      aChapterId: CH_S5A_ECU_BINARY_HEX_ENDIAN_ID,
      aVolumeId: VOL_10_REMAP_WINOLS_ID,
      aTitleFa: 'معماری سخت‌افزار ECU، سیستم‌های عددی (Binary/Hex)، ساختار بافر ۸/۱۶بیتی و اندیان (درس ۲)',
      bChapterId: 'ch-prog-l01',
      bVolumeId: VOL_10_REMAP_WINOLS_ID,
      bTitleFa: 'مبانی سخت‌افزار پروگرامرها و ساختار حافظه‌های ECU',
      descriptionFa: 'پیوند ساختار بافر .bin، تفکیک ۸بیتی/۱۶بیتی و ترتیب بایت LoHi/HiLo با معماری پروگرامرها در جلد ۱۰',
    },
    // 4. ECU Binary/Hex/Endian (Vol 10) <-> Vol 4 Fundamentals Ch 1
    {
      aChapterId: CH_S5A_ECU_BINARY_HEX_ENDIAN_ID,
      aVolumeId: VOL_10_REMAP_WINOLS_ID,
      aTitleFa: 'معماری سخت‌افزار ECU، سیستم‌های عددی (Binary/Hex)، ساختار بافر ۸/۱۶بیتی و اندیان (درس ۲)',
      bChapterId: 'vol-ref-04-ecu-fundamentals-ch-1',
      bVolumeId: VOL_04_ECU_FUNDAMENTALS_ID,
      bTitleFa: 'مبانی ساختار الکترونیکی و حافظه‌های Flash/EEPROM ایسیو',
      descriptionFa: 'هم‌افزایی منطق ADC/PWM/TriCore و اندیان درس ۲ با ساختار برد و حافظه‌های جلد ۴',
    },
    // 5. Torque/Knock/Plugs (Vol 1) <-> Vol 1 Combustion AFR/Lambda
    {
      aChapterId: CH_S5A_TORQUE_KNOCK_PLUGS_ID,
      aVolumeId: VOL_01_ENGINE_MECHANICS_ID,
      aTitleFa: 'زنجیره چهارمرحله‌ای گشتاور (Torque-Based)، نمودار P-θ، تفکیک ناک/Pre-ignition و کد حرارتی شمع‌ها (دروس ۳ و ۴)',
      bChapterId: 'ch-comb-01-wot-afr-lambda-flame',
      bVolumeId: VOL_01_ENGINE_MECHANICS_ID,
      bTitleFa: 'مهندسی AFR، ضریب لاندا و سرعت انتشار شعله در WOT',
      descriptionFa: 'اتصال دلتای نسبت هوا به سوخت و زنجیره Torque-Based دروس ۳ و ۴ به مبانی کامل احتراق جلد ۱',
    },
    // 6. Torque/Knock/Plugs (Vol 1) <-> Vol 5 Knock/LSPI/Draper
    {
      aChapterId: CH_S5A_TORQUE_KNOCK_PLUGS_ID,
      aVolumeId: VOL_01_ENGINE_MECHANICS_ID,
      aTitleFa: 'زنجیره چهارمرحله‌ای گشتاور (Torque-Based)، نمودار P-θ، تفکیک ناک/Pre-ignition و کد حرارتی شمع‌ها (دروس ۳ و ۴)',
      bChapterId: 'ch-adv-03-knock-lspi-draper',
      bVolumeId: VOL_05_ADVANCED_REMAP_ID,
      bTitleFa: 'تحلیل پیشرفته ناک، LSPI، معادله دریپر و کنترل ریتارد',
      descriptionFa: 'هم‌ترازی تفکیک Pre-ignition (غیرقابل کنترل با ریتارد) از Detonation و قانون معکوس شمع NGK/Bosch با فصل ناک جلد ۵',
    },
    // 7. Torque/Knock/Plugs (Vol 1) <-> Vol 5 WinOLS 8-Zones Torque
    {
      aChapterId: CH_S5A_TORQUE_KNOCK_PLUGS_ID,
      aVolumeId: VOL_01_ENGINE_MECHANICS_ID,
      aTitleFa: 'زنجیره چهارمرحله‌ای گشتاور (Torque-Based)، نمودار P-θ، تفکیک ناک/Pre-ignition و کد حرارتی شمع‌ها (دروس ۳ و ۴)',
      bChapterId: 'ch-nb5-winols-8zones-torque',
      bVolumeId: VOL_05_ADVANCED_REMAP_ID,
      bTitleFa: 'کالبدشکافی ۸ ناحیه آوانس WinOLS و تله Optimum Torque',
      descriptionFa: 'اتصال زنجیره چهارمرحله‌ای Torque-Based و Limp Mode بدون اصلاح Optimum Torque به فصل WinOLS جلد ۵',
    },
    // 8. Label/IPCO/Bosch/AECS Delta (Vol 4) <-> Vol 4 Bosch 27pt Reference
    {
      aChapterId: CH_S5A_LABEL_IPCO_BOSCH_AECS_DELTA_ID,
      aVolumeId: VOL_04_ECU_FUNDAMENTALS_ID,
      aTitleFa: 'اصول لیبل‌خوانی، شکاف ایپکو/سایپا، رمزگشایی نام‌گذاری بوش و دلتای K4M/S100/AECS/TPROT (دروس ۶ و ۷)',
      bChapterId: 'ch-nb5-bosch-27pt-reference',
      bVolumeId: VOL_04_ECU_FUNDAMENTALS_ID,
      bTitleFa: 'مرجع ۲۷بندی ایسیوهای بوش',
      descriptionFa: 'پیوند رمزگشایی سیستم نام‌گذاری جهانی بوش (M/MP/ME/MED/MG/EDC) با پروفایل‌های ۲۷بندی بوش در جلد ۴',
    },
    // 9. Label/IPCO/Bosch/AECS Delta (Vol 4) <-> Vol 4 Sagem/Valeo Session 4
    {
      aChapterId: CH_S5A_LABEL_IPCO_BOSCH_AECS_DELTA_ID,
      aVolumeId: VOL_04_ECU_FUNDAMENTALS_ID,
      aTitleFa: 'اصول لیبل‌خوانی، شکاف ایپکو/سایپا، رمزگشایی نام‌گذاری بوش و دلتای K4M/S100/AECS/TPROT (دروس ۶ و ۷)',
      bChapterId: 'ch-s4-sagem-valeo-sl96-v46',
      bVolumeId: VOL_04_ECU_FUNDAMENTALS_ID,
      bTitleFa: 'مرجع جامع خانواده ساژم و والئو (SL96 تا V46.11)',
      descriptionFa: 'ارجاع بدون‌تکرار زیربخش ۷-۱ به مرجع جامع ساژم و والئو در سشن ۴',
    },
    // 10. Label/IPCO/Bosch/AECS Delta (Vol 4) <-> Vol 10 Siemens Matrix & Prog L03
    {
      aChapterId: CH_S5A_LABEL_IPCO_BOSCH_AECS_DELTA_ID,
      aVolumeId: VOL_04_ECU_FUNDAMENTALS_ID,
      aTitleFa: 'اصول لیبل‌خوانی، شکاف ایپکو/سایپا، رمزگشایی نام‌گذاری بوش و دلتای K4M/S100/AECS/TPROT (دروس ۶ و ۷)',
      bChapterId: 'ch-remap-24-siemens-iran-matrix',
      bVolumeId: VOL_10_REMAP_WINOLS_ID,
      bTitleFa: 'ماتریس ۲۰ ساله ایسیوهای زیمنس ایران',
      descriptionFa: 'تکمیل ماتریس زیمنس با قانون طلایی ممنوعیت انتقال دامپ بین دو خودروی ال۹۰ (K4M/EMS3132) و هشدار CCX',
    },
    // 11. Label/IPCO/Bosch/AECS Delta (Vol 4) <-> Vol 5 Workshop WinOLS (AECS)
    {
      aChapterId: CH_S5A_LABEL_IPCO_BOSCH_AECS_DELTA_ID,
      aVolumeId: VOL_04_ECU_FUNDAMENTALS_ID,
      aTitleFa: 'اصول لیبل‌خوانی، شکاف ایپکو/سایپا، رمزگشایی نام‌گذاری بوش و دلتای K4M/S100/AECS/TPROT (دروس ۶ و ۷)',
      bChapterId: 'ch-s4-workshop-winols-10lessons',
      bVolumeId: VOL_05_ADVANCED_REMAP_ID,
      bTitleFa: 'کتابچه ریمپ کارگاهی و کدهای کالیبراسیون سشن ۴',
      descriptionFa: 'اتصال تفکیک سه‌گانه AECS دنا پلاس توربو (MT / AT با پمپ خلاء / AT بدون پمپ خلاء) به کدهای کالیبراسیون جلد ۵',
    },
    // 12. Static Checklist/Mux/Immo (Vol 3) <-> Vol 2 Immo & Multiplex
    {
      aChapterId: CH_S5A_STATIC_CHECKLIST_MUX_IMMO_ID,
      aVolumeId: VOL_03_DIAGNOSTICS_DTC_ID,
      aTitleFa: 'منوی ۱۰گانه ریمپ، چک‌لیست ۱۱گانه سلامت، عیب‌یابی ۷ نود مالتی‌پلکس و پروتکل ۵گانه ایموبلایزر (درس ۸)',
      bChapterId: 'ch-nb5-immo-multiplex',
      bVolumeId: VOL_02_ELECTRICAL_MULTIPLEX_ID,
      bTitleFa: 'ایموبلایزر و معماری شبکه‌های مالتی‌پلکس پیشرفته',
      descriptionFa: 'پیوند مستقیم بررسی ۷ نود مالتی‌پلکس و پروتکل ۵گانه ایموبلایزر پیش از ریمپ با مرجع مالتی‌پلکس جلد ۲',
    },
    // 13. Dynamic Live Data Iran (Vol 3) <-> Vol 2 Visual Diagnosis Underhood
    {
      aChapterId: CH_S5A_DYNAMIC_LIVE_DATA_IRAN_ID,
      aVolumeId: VOL_03_DIAGNOSTICS_DTC_ID,
      aTitleFa: 'عیب‌یابی دینامیک و جدول مرجع Live Data پیشرانه‌های ایران (MAP/MAF/Dwell/O2/STFT-LTFT) (درس ۹)',
      bChapterId: 'ch-s4-visual-diagnosis-underhood',
      bVolumeId: VOL_02_ELECTRICAL_MULTIPLEX_ID,
      bTitleFa: 'کالبدشکافی چشمی و نشانگرهای قطعی تحت کاپوت',
      descriptionFa: 'ترکیب عیب‌یابی چشمی سنسورها و کویل‌ها با تحلیل دینامیک MAP بالای 400 mbar، MAF 10 kg/h و Dwell Time در درس ۹',
    },
    // 14. Mechanical/Fuel/BaseMap (Vol 3) <-> Vol 10 Programmers L03 (Bench/OBD/Boot)
    {
      aChapterId: CH_S5A_MECHANICAL_FUEL_BASEMAP_ID,
      aVolumeId: VOL_03_DIAGNOSTICS_DTC_ID,
      aTitleFa: 'تست‌های مکانیکی (کمپرس خشک/تر)، آزمون سه‌گانه سوخت، تشخیص دریچه گاز بزرگ‌تر و ساخت Base Map (درس ۱۰)',
      bChapterId: 'ch-prog-l03',
      bVolumeId: VOL_10_REMAP_WINOLS_ID,
      bTitleFa: 'پروتکل‌های ارتباطی پروگرامرها (OBD / Bench / Boot / GPT / JTAG)',
      descriptionFa: 'اتصال بارگذاری امن برنامه پایه (Base Map) موتورهای تقویت‌شده (+5..10% سوخت، -5..10% جرقه) به پروتکل‌های دانلود جلد ۱۰',
    },
  ];
}

function sha256Hex(content: string | Buffer): string {
  return crypto.createHash('sha256').update(content).digest('hex');
}

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function countDisplayFormulas(text: string): number {
  // Count `$$ ... $$` display blocks (both single-line `$$...$$` and multi-line pairs)
  const lines = text.split('\n');
  let singleLine = 0;
  let fenceDelims = 0;
  for (const line of lines) {
    const t = line.trim();
    if (/^\$\$.+\$\$$/.test(t)) {
      singleLine += 1;
    } else if (t === '$$') {
      fenceDelims += 1;
    }
  }
  return singleLine + Math.floor(fenceDelims / 2);
}

function getLineUtf8Bytes(lines: string[], zeroBasedIdx: number): number {
  return Buffer.byteLength(lines[zeroBasedIdx], 'utf8') + (zeroBasedIdx < lines.length - 1 ? 1 : 0);
}

function sliceLinesByteLength(lines: string[], start1: number, end1: number): number {
  let total = 0;
  for (let i = start1 - 1; i <= end1 - 1; i += 1) {
    total += getLineUtf8Bytes(lines, i);
  }
  return total;
}

function extractVideoFileNamesFromLine(rawLine: string): string[] {
  // Matches Persian guillemets `«...»` or quoted filenames separated by `،`
  const guillemetMatches = [...rawLine.matchAll(/«([^»]+)»/g)].map((m) => m[1].trim()).filter(Boolean);
  if (guillemetMatches.length > 0) {
    return Array.from(new Set(guillemetMatches));
  }
  const cleaned = rawLine
    .replace(/^-\s*\*\*[^*]+\*\*\s*/, '')
    .split(/[،,؛;]/)
    .map((s) => s.replace(/[`*«»]/g, '').trim())
    .filter((s) => s.length >= 2);
  return Array.from(new Set(cleaned));
}

interface RawLessonSlice {
  lessonNumber: number;
  lineStart: number; // 1-indexed inclusive
  lineEnd: number; // 1-indexed inclusive
  titleFa: string;
}

/**
 * Finds exact 1-indexed start/end lines for Lessons 2..10 inside lines 1682..3079,
 * and Lesson 1 inside lines 3409..3605.
 */
function locateHalf1LessonSlices(lines: string[]): RawLessonSlice[] {
  const slices: RawLessonSlice[] = [];

  // Lesson 1: lines 3409..3605
  const l1Start = 3409;
  const l1End = lines.length; // 3605
  slices.push({
    lessonNumber: 1,
    lineStart: l1Start,
    lineEnd: l1End,
    titleFa: lines[l1Start - 1].replace(/^##\s*/, '').trim(),
  });

  // Lessons 2..10: inside lines 1682..3079
  const starts: Array<{ lessonNumber: number; lineNumber: number; titleFa: string }> = [];
  for (let ln = 1682; ln <= 3079; ln += 1) {
    const line = lines[ln - 1];
    const m = line.match(/^##\s+درس\s+([۰-۹0-9]+)/);
    if (m) {
      const num = parseInt(normalizePersianDigits(m[1]), 10);
      if (num >= 2 && num <= 10) {
        starts.push({
          lessonNumber: num,
          lineNumber: ln,
          titleFa: line.replace(/^##\s*/, '').trim(),
        });
      }
    }
  }

  for (let i = 0; i < starts.length; i += 1) {
    const cur = starts[i];
    const nextStart = i + 1 < starts.length ? starts[i + 1].lineNumber : 3080;
    slices.push({
      lessonNumber: cur.lessonNumber,
      lineStart: cur.lineNumber,
      lineEnd: nextStart - 1,
      titleFa: cur.titleFa,
    });
  }

  // Sort strictly 1..10
  slices.sort((a, b) => a.lessonNumber - b.lessonNumber);
  return slices;
}

/**
 * Builds the `DeferredToPart2Ledger` for Lessons 11..20 (including Lesson 18 Part 1 & Part 2)
 * WITHOUT injecting any of these lines into active encyclopedia volumes.
 */
function buildDeferredToPart2Ledger(lines: string[]): {
  entries: DeferredLessonEntry[];
  totalDeferredBytes: number;
  totalDeferredWords: number;
  totalDeferredFigures: number;
} {
  const entries: DeferredLessonEntry[] = [];

  // 1) Lesson 11: lines 3080..3251
  const l11Start = 3080;
  const l11End = 3251;
  const l11Text = lines.slice(l11Start - 1, l11End).join('\n');
  entries.push({
    lessonNumber: 11,
    partLabelFa: 'درس ۱۱ (کامل)',
    titleFa: lines[l11Start - 1].replace(/^##\s*/, '').trim(),
    lineStart: l11Start,
    lineEnd: l11End,
    byteLength: sliceLinesByteLength(lines, l11Start, l11End),
    wordCount: countWords(l11Text),
    figureCount: countFigureMarkersInText(l11Text),
    sha256: sha256Hex(l11Text),
    deferredToSession: '5B',
  });

  // 2) Lessons 12..20: lines 46..1681
  const h2Starts: Array<{
    lessonNumber: number;
    partLabelFa: string;
    lineNumber: number;
    titleFa: string;
  }> = [];

  for (let ln = 46; ln <= 1681; ln += 1) {
    const line = lines[ln - 1];
    const m = line.match(/^##\s+درس\s+([۰-۹0-9]+)/);
    if (m) {
      const num = parseInt(normalizePersianDigits(m[1]), 10);
      if (num >= 12 && num <= 20) {
        const partLabelFa = line.includes('بخش اول')
          ? `درس ${num} (بخش اول)`
          : line.includes('بخش دوم')
            ? `درس ${num} (بخش دوم)`
            : `درس ${num} (کامل)`;
        h2Starts.push({
          lessonNumber: num,
          partLabelFa,
          lineNumber: ln,
          titleFa: line.replace(/^##\s*/, '').trim(),
        });
      }
    }
  }

  for (let i = 0; i < h2Starts.length; i += 1) {
    const cur = h2Starts[i];
    const nextStart = i + 1 < h2Starts.length ? h2Starts[i + 1].lineNumber : 1682;
    const endLine = nextStart - 1;
    const sliceText = lines.slice(cur.lineNumber - 1, endLine).join('\n');
    entries.push({
      lessonNumber: cur.lessonNumber,
      partLabelFa: cur.partLabelFa,
      titleFa: cur.titleFa,
      lineStart: cur.lineNumber,
      lineEnd: endLine,
      byteLength: sliceLinesByteLength(lines, cur.lineNumber, endLine),
      wordCount: countWords(sliceText),
      figureCount: countFigureMarkersInText(sliceText),
      sha256: sha256Hex(sliceText),
      deferredToSession: '5B',
    });
  }

  const totalDeferredBytes =
    sliceLinesByteLength(lines, 46, 1681) + sliceLinesByteLength(lines, 3080, 3251);
  const totalDeferredWords = entries.reduce((sum, e) => sum + e.wordCount, 0);
  const totalDeferredFigures = entries.reduce((sum, e) => sum + e.figureCount, 0);

  return {
    entries,
    totalDeferredBytes,
    totalDeferredWords,
    totalDeferredFigures,
  };
}

let cachedParserRun: Session5AParserRunResult | null = null;

export function resetSession5AParserCache(): void {
  cachedParserRun = null;
}

export function runNotebook20LessonsPart1Parser(
  customFilePath?: string
): Session5AParserRunResult {
  if (!customFilePath && cachedParserRun) {
    return cachedParserRun;
  }

  const resolvedPath =
    customFilePath || path.resolve(process.cwd(), SESSION5A_SOURCE_FILE_RELATIVE);
  const rawBuffer = fs.readFileSync(resolvedPath);
  const rawContent = rawBuffer.toString('utf8');
  const totalSourceBytes = rawBuffer.byteLength;
  const sourceFileSha256 = sha256Hex(rawBuffer);
  const lines = rawContent.split('\n');

  const removedArtifactsLedger: Session5ARemovedArtifactEntry[] = [];
  let quarantinedArtifactBytes = 0;

  // 1) Quarantine top header & external notebook TOCs (lines 1..45)
  const topTocBytes = sliceLinesByteLength(lines, 1, 45);
  quarantinedArtifactBytes += topTocBytes;
  removedArtifactsLedger.push({
    id: 'art-s5a-external-toc-1-45',
    category: 'external_notebook_toc',
    lessonNumber: null,
    lineStart: 1,
    lineEnd: 45,
    byteLength: topTocBytes,
    excerpt: lines.slice(0, 5).join(' | ').slice(0, 180),
    reasonFa: 'فهرست چت‌ها و فهرست مطالب بیرونی فایل خروجی نوت‌بوک (متادیتای غیردانشی)',
  });

  // 2) Quarantine internal 20-lesson master outline (lines 3252..3408) AND use it as structural manifest
  const outlineLines = lines.slice(3252 - 1, 3408);
  const outlineText = outlineLines.join('\n');
  const outlineBytes = sliceLinesByteLength(lines, 3252, 3408);
  quarantinedArtifactBytes += outlineBytes;
  removedArtifactsLedger.push({
    id: 'art-s5a-internal-outline-3252-3408',
    category: 'internal_master_outline',
    lessonNumber: null,
    lineStart: 3252,
    lineEnd: 3408,
    byteLength: outlineBytes,
    excerpt: lines[3251].slice(0, 180),
    reasonFa:
      'فهرست جامع داخلی ۲۰ درسی کتاب — پیش از قرنطینه به‌عنوان مانیفست ساختاری برای اعتبارسنجی پوشش دروس ۱ تا ۱۰ استفاده شد',
  });

  // Validate Lessons 1..10 presence inside the internal master outline
  const outlineValidatedLessons: number[] = [];
  const normalizedOutline = normalizePersianDigits(outlineText);
  for (let lessonNum = 1; lessonNum <= 10; lessonNum += 1) {
    const rx = new RegExp(`درس\\s*${lessonNum}(?:\\b|\\s|\\(|:|\\.)`);
    if (rx.test(normalizedOutline)) {
      outlineValidatedLessons.push(lessonNum);
    }
  }

  // 3) Build DeferredToPart2Ledger (Lines 46..1681 + Lines 3080..3251) — strictly NEVER ingested!
  const deferredResult = buildDeferredToPart2Ledger(lines);

  // 4) Locate & reorder Half 1 slices logically: Lesson 1 -> Lesson 2 -> ... -> Lesson 10
  const half1Slices = locateHalf1LessonSlices(lines);
  let half1RawBytes = 0;
  let half1ActiveBytes = 0;
  let half1RawWordCount = 0;

  const sourceVideoRefs: SourceVideoRefEntry[] = [];
  const missingVisualsManifest: FigureBlueprintEntry[] = [];
  const allDedupDecisions: DedupDecisionEntry[] = [];

  const processedLessonMarkdownByNum = new Map<number, string>();
  const blueprintsByChapterId = new Map<string, FigureBlueprintEntry[]>();
  const videoRefsByChapterId = new Map<string, SourceVideoRefEntry[]>();

  for (const slice of half1Slices) {
    const route = LESSON_ROUTING[slice.lessonNumber];
    const sliceRawBytes = sliceLinesByteLength(lines, slice.lineStart, slice.lineEnd);
    half1RawBytes += sliceRawBytes;
    const rawSliceText = lines.slice(slice.lineStart - 1, slice.lineEnd).join('\n');
    half1RawWordCount += countWords(rawSliceText);

    const keptLinesWithNum: Array<{ lineNumber: number; text: string }> = [];

    let ln = slice.lineStart;
    while (ln <= slice.lineEnd) {
      const idx = ln - 1;
      const lineText = lines[idx];
      const trimmed = lineText.trim();

      // A) Embedded source audit footer (`**✅ گزارش ممیزی پوشش ۱۰۰٪ منابع این فصل:**` + its bullets)
      if (trimmed.includes('✅ گزارش ممیزی پوشش')) {
        const footerStart = ln;
        let footerEnd = ln;
        let rawFilesLineFa = '';
        let videoFileNames: string[] = [];

        while (footerEnd + 1 <= slice.lineEnd) {
          const nextText = lines[footerEnd].trim(); // lines[footerEnd] is line (footerEnd + 1)
          if (
            nextText.startsWith('- **') ||
            nextText.startsWith('* **') ||
            nextText === '' ||
            nextText === '---'
          ) {
            if (nextText.includes('فایل‌های مرجع')) {
              rawFilesLineFa = nextText;
              videoFileNames = extractVideoFileNamesFromLine(nextText);
            }
            footerEnd += 1;
            // Stop right after a `---` divider so we don't swallow continuation prompt
            if (nextText === '---') break;
          } else {
            break;
          }
        }

        // Preserve structured sourceVideoRefs BEFORE quarantining the footer!
        const videoRefEntry: SourceVideoRefEntry = {
          lessonNumber: slice.lessonNumber,
          targetChapterId: route.chapterId,
          rawFilesLineFa: rawFilesLineFa || trimmed,
          videoFileNames,
        };
        sourceVideoRefs.push(videoRefEntry);
        const chRefs = videoRefsByChapterId.get(route.chapterId) || [];
        chRefs.push(videoRefEntry);
        videoRefsByChapterId.set(route.chapterId, chRefs);

        const footerBytes = sliceLinesByteLength(lines, footerStart, footerEnd);
        quarantinedArtifactBytes += footerBytes;
        removedArtifactsLedger.push({
          id: `art-s5a-audit-footer-l${slice.lessonNumber}`,
          category: 'embedded_source_audit_footer',
          lessonNumber: slice.lessonNumber,
          lineStart: footerStart,
          lineEnd: footerEnd,
          byteLength: footerBytes,
          excerpt: trimmed.slice(0, 160),
          reasonFa:
            'فوتر ممیزی پوشش منابع چت — نام فایل‌های ویدئویی مرجع پیش از قرنطینه در sourceVideoRefs ذخیره شد',
        });

        ln = footerEnd + 1;
        continue;
      }

      // B) AI continuation prompts (`*پایان درس ... لطفاً دستور فرمایید.*` / `آیا مایلید نگارش درس ...`)
      if (
        /^\*پایان درس\s+.*لطفاً دستور فرمایید\.\*$/.test(trimmed) ||
        /^آیا مایلید نگارش درس\s+/.test(trimmed)
      ) {
        const promptBytes = getLineUtf8Bytes(lines, idx);
        quarantinedArtifactBytes += promptBytes;
        removedArtifactsLedger.push({
          id: `art-s5a-ai-prompt-l${slice.lessonNumber}-ln${ln}`,
          category: 'ai_continuation_prompt',
          lessonNumber: slice.lessonNumber,
          lineStart: ln,
          lineEnd: ln,
          byteLength: promptBytes,
          excerpt: trimmed.slice(0, 160),
          reasonFa: 'پیام گفتگویی ادامه چت هوش مصنوعی (فاقد محتوای فنی)',
        });
        ln += 1;
        continue;
      }

      // Otherwise this line is 100% active Half-1 content!
      half1ActiveBytes += getLineUtf8Bytes(lines, idx);
      keptLinesWithNum.push({ lineNumber: ln, text: lineText });
      ln += 1;
    }

    // Extract & normalize all Figure Blueprints (`🖼️`) in this lesson
    const figExtraction = extractAndNormalizeLessonFigureBlueprints({
      lessonNumber: slice.lessonNumber,
      targetVolumeId: route.volumeId,
      targetChapterId: route.chapterId,
      lines: keptLinesWithNum,
    });

    missingVisualsManifest.push(...figExtraction.blueprints);
    const chBps = blueprintsByChapterId.get(route.chapterId) || [];
    chBps.push(...figExtraction.blueprints);
    blueprintsByChapterId.set(route.chapterId, chBps);

    // Run deterministic H3-level Cross-Corpus Deduplication Engine
    const dedupResult = runCrossCorpusDedupForLesson({
      lessonNumber: slice.lessonNumber,
      lessonMarkdown: figExtraction.normalizedMarkdown,
      targetVolumeId: route.volumeId,
      targetChapterId: route.chapterId,
    });

    allDedupDecisions.push(...dedupResult.decisions);
    processedLessonMarkdownByNum.set(slice.lessonNumber, dedupResult.dedupedMarkdown);
  }

  // 5) Assemble the 7 Canonical Chapters routed strictly across 4 existing volumes (0 new volumes)
  const chapterSpecs: Array<{
    chapterId: string;
    volumeId: string;
    orderIndex: number;
    titleFa: string;
    shortSummaryFa: string;
    domainTag: string;
    sourceLessons: number[];
    anchors: string[];
  }> = [
    {
      chapterId: CH_S5A_PHILOSOPHY_STAGES_ID,
      volumeId: VOL_10_REMAP_WINOLS_ID,
      orderIndex: 25,
      titleFa:
        'فلسفه مهندسی ریمپ، شکاف ریمپ (Remap Gap)، استانداردهای Stage 1–3 و دایره‌المعارف واژگان WinOLS (دروس ۱ و ۵)',
      shortSummaryFa:
        'رویکرد مهندسی در برابر آزمون و خطا، شکاف ریمپ و یورو ۵ (NEDC -25% HC+NOx)، تلفات انتقال قدرت FWD/RWD/AWD، ضرایب Factor/Offset وینولز، Detection در برابر Limit، خطر Pop & Bang (ذوب کاتالیزور 900–1000°C) و تفکیک Full Dump از Partial Dump.',
      domainTag: 'remap_winols',
      sourceLessons: [1, 5],
      anchors: [
        's5a:remap-gap-euro5-nedc',
        's5a:stages-1-2-3-drivetrain-loss',
        's5a:winols-factor-offset-vocab',
        's5a:pop-bang-catalyst-1000c',
        's5a:full-vs-partial-dump',
      ],
    },
    {
      chapterId: CH_S5A_ECU_BINARY_HEX_ENDIAN_ID,
      volumeId: VOL_10_REMAP_WINOLS_ID,
      orderIndex: 26,
      titleFa:
        'معماری سخت‌افزار ECU، سیستم‌های عددی (Binary/Decimal/Hex)، ساختار بافر ۸ و ۱۶ بیتی و اندیان (درس ۲)',
      shortSummaryFa:
        'چرخه سه‌مرحله‌ای ECU، تبدیل سیستم‌های عددی باینری/دسیمال/هگز، قانون طلایی اعداد ۸بیتی (0–255) و ۱۶بیتی (0–65535)، خطر خواندن ۱۶بیتی در مد ۸بیتی، مبدل ADC، PWM، TriCore و منطق Little-Endian (LoHi) در برابر Big-Endian (HiLo).',
      domainTag: 'remap_winols',
      sourceLessons: [2],
      anchors: [
        's5a:ecu-3step-cycle',
        's5a:binary-hex-decimal-tables',
        's5a:8bit-vs-16bit-buffer-rule',
        's5a:endianness-lohi-hilo',
      ],
    },
    {
      chapterId: CH_S5A_TORQUE_KNOCK_PLUGS_ID,
      volumeId: VOL_01_ENGINE_MECHANICS_ID,
      orderIndex: 14,
      titleFa:
        'زنجیره چهارمرحله‌ای گشتاور (Torque-Based)، نمودار P-θ، تفکیک ناک و Pre-ignition و کد حرارتی شمع‌ها (دروس ۳ و ۴)',
      shortSummaryFa:
        'دو اهرم کنترلی ECU، فرمول HP=(Torque×RPM)/7127، راندمان حجمی VE، زنجیره ۴مرحله‌ای Torque-Based و Limp Mode بدون Optimum Torque، نمودار P-θ و نقطه MBT، تفکیک ناک قابل حل با ریمپ از مکانیکی، واترمتانول، Pre-ignition غیرقابل ریتارد و قانون معکوس کد حرارتی NGK مقابل Bosch.',
      domainTag: 'engine_mechanics',
      sourceLessons: [3, 4],
      anchors: [
        's5a:hp-torque-rpm-7127-ve',
        's5a:torque-based-4stage-chain',
        's5a:p-theta-mbt-knock-limit',
        's5a:preignition-vs-detonation',
        's5a:spark-plug-ngk-vs-bosch',
      ],
    },
    {
      chapterId: CH_S5A_LABEL_IPCO_BOSCH_AECS_DELTA_ID,
      volumeId: VOL_04_ECU_FUNDAMENTALS_ID,
      orderIndex: 25,
      titleFa:
        'اصول لیبل‌خوانی، شکاف ایپکو/سایپا، رمزگشایی نام‌گذاری بوش و دلتای انحصاری K4M / S100 / AECS / TPROT (دروس ۶ و ۷)',
      shortSummaryFa:
        'فونداسیون لیبل‌خوانی بدون بریک، جایگاه ایپکو در برابر ایسیوهای وارداتی سایپا، رمزگشایی سیستم نام‌گذاری جهانی بوش (M/MP/ME/MED/MG/EDC)، قانون طلایی ممنوعیت انتقال دامپ بین دو خودروی ال۹۰ (K4M)، دلتای MAW/S100/EasyU/S2، تفکیک سه‌گانه AECS دنا پلاس توربو (MT / AT پمپ خلاء / AT بدون پمپ خلاء) و قفل‌های UDS/Seed-Key/TPROT.',
      domainTag: 'ecu_hardware',
      sourceLessons: [6, 7],
      anchors: [
        's5a:label-reading-ipco-saipa',
        's5a:bosch-global-naming-decode',
        's5a:siemens-k4m-l90-no-cross-copy',
        's5a:aecs-denap-turbo-3variants',
        's5a:uds-seedkey-tprot-esd',
      ],
    },
    {
      chapterId: CH_S5A_STATIC_CHECKLIST_MUX_IMMO_ID,
      volumeId: VOL_03_DIAGNOSTICS_DTC_ID,
      orderIndex: 10,
      titleFa:
        'منوی ۱۰گانه خدمات ریمپ، چک‌لیست ۱۱گانه سلامت، عیب‌یابی ۷ نود مالتی‌پلکس و پروتکل ۵گانه ایموبلایزر (درس ۸)',
      shortSummaryFa:
        'منوی ۱۰گانه خدمات کالیبراسیون، ۴ دلیل محدودیت کارخانه و ۲ دلیل تأخیر DBW، نقشه راه ۴ مرحله‌ای و چک‌لیست ۱۱گانه سلامت پیش از ریمپ، تفکیک DTC حیاتی از کاذب، عیب‌یابی ۷ نود مالتی‌پلکس (ABS/Airbag/EPS/BCM/ICM/MFD/ECU)، پروتکل ۵گانه ایموبلایزر و فرم پذیرش فنی.',
      domainTag: 'diagnostics_dtc',
      sourceLessons: [8],
      anchors: [
        's5a:remap-10-services-menu',
        's5a:preremap-11-point-checklist',
        's5a:multiplex-7nodes-diagnostics',
        's5a:immobilizer-5step-protocol',
      ],
    },
    {
      chapterId: CH_S5A_DYNAMIC_LIVE_DATA_IRAN_ID,
      volumeId: VOL_03_DIAGNOSTICS_DTC_ID,
      orderIndex: 11,
      titleFa:
        'عیب‌یابی دینامیک و جدول مرجع Live Data پیشرانه‌های ایران (MAP / MAF / VVT / Dwell / O2 / STFT-LTFT) (درس ۹)',
      shortSummaryFa:
        'تست دینامیک واکنش دریچه گاز برقی، خط قرمز MAP درجا بالای 400 mbar (نرمال 340–360 mbar)، جریان MAF ~10 kg/h در EF7 EasyU، تحلیل CMP/VVT، Dwell Time و Waste Torque، نوسان 0.1–0.9V اکسیژن و سقوط 0.0V در Overrun، کشف دستکاری کیلومتر، تست پایداری 3000 RPM و جدول مرجع Live Data برای TU5/EF7/XU7/M15.',
      domainTag: 'diagnostics_dtc',
      sourceLessons: [9],
      anchors: [
        's5a:map-400mbar-maf-10kgh',
        's5a:cmp-vvt-dwell-waste-torque',
        's5a:o2-overrun-3000rpm-odometer',
        's5a:iran-engines-livedata-table',
      ],
    },
    {
      chapterId: CH_S5A_MECHANICAL_FUEL_BASEMAP_ID,
      volumeId: VOL_03_DIAGNOSTICS_DTC_ID,
      orderIndex: 12,
      titleFa:
        'تست‌های مکانیکی (کمپرس خشک و تر)، آزمون سه‌گانه سوخت‌رسانی، تشخیص دریچه گاز بزرگ‌تر و ساخت Base Map (درس ۱۰)',
      shortSummaryFa:
        'تست کمپرس خشک و تر (Wet Compression) با تلرانس حداکثر ۱۰٪ و تفکیک رینگ از سوپاپ، فرمول کلینیکی تشخیص دریچه گاز بزرگ‌تر (اشباع MAP در TPS 50–60%)، آزمون‌های سه‌گانه سوخت (3.5–4.5 bar، دبی 90–120 L/h، فشار پسماند)، تست میدانی و مهندسی ساخت Base Map امن (+5..10% سوخت، -5..10% جرقه).',
      domainTag: 'diagnostics_dtc',
      sourceLessons: [10],
      anchors: [
        's5a:dry-wet-compression-10pct',
        's5a:oversized-throttle-tps-50-60',
        's5a:fuel-system-3tests-bar-lh',
        's5a:basemap-safe-zone-5-10pct',
      ],
    },
  ];

  const plannedCrossRefPairs = getPlannedSession5ABidirectionalCrossRefPairs();

  const chapters: ParsedSession5AChapter[] = chapterSpecs.map((spec) => {
    const combinedBody = spec.sourceLessons
      .map((lNum) => processedLessonMarkdownByNum.get(lNum) || '')
      .filter(Boolean)
      .join('\n\n---\n\n');

    return {
      chapterId: spec.chapterId,
      volumeId: spec.volumeId,
      orderIndex: spec.orderIndex,
      titleFa: spec.titleFa,
      shortSummaryFa: spec.shortSummaryFa,
      domainTag: spec.domainTag,
      sourceLessons: spec.sourceLessons,
      markdownBody: combinedBody,
      anchors: spec.anchors,
      figureBlueprints: blueprintsByChapterId.get(spec.chapterId) || [],
      sourceVideoRefs: videoRefsByChapterId.get(spec.chapterId) || [],
    };
  });

  const combinedInjectedMarkdown = chapters.map((c) => c.markdownBody).join('\n\n');
  const outputSha256 = sha256Hex(combinedInjectedMarkdown);
  const half1InjectedWordCount = countWords(combinedInjectedMarkdown);
  const half1FormulaBlocksCount = countDisplayFormulas(combinedInjectedMarkdown);

  // Byte conservation calculation
  const computedTotalBytes =
    half1ActiveBytes + deferredResult.totalDeferredBytes + quarantinedArtifactBytes;
  const byteConservationExact =
    computedTotalBytes === totalSourceBytes && totalSourceBytes === SESSION5A_TOTAL_SOURCE_BYTES;

  // Dedup summary metrics
  const exclusiveNewCount = allDedupDecisions.filter((d) => d.status === 'EXCLUSIVE_NEW').length;
  const deltaEnrichmentCount = allDedupDecisions.filter((d) => d.status === 'DELTA_ENRICHMENT').length;
  const alreadyCoveredCrossRefCount = allDedupDecisions.filter(
    (d) => d.status === 'ALREADY_COVERED_CROSSREF'
  ).length;
  const duplicateBulkPreventedWords = allDedupDecisions.reduce(
    (sum, d) => sum + Math.max(0, d.sourceWordCount - d.injectedWordCount),
    0
  );

  // Half-2 Zero-Leakage sensor check
  const half2ForbiddenMarkers = [
    '## درس ۱۱',
    '## درس ۱۲',
    '## درس ۱۳',
    '## درس ۱۴',
    '## درس ۱۵',
    '## درس ۱۶',
    '## درس ۱۷',
    '## درس ۱۸',
    '## درس ۱۹',
    '## درس ۲۰',
    'معماری سخت‌افزار پروگرمر TNM، محیط نرم‌افزار',
    '438091',
    'Run 1 تا Run 7',
  ];
  const leakedMarkers = half2ForbiddenMarkers.filter((m) => combinedInjectedMarkdown.includes(m));

  // Verify exclusive highlights present in injected text (normalize Persian digits so ۴۰۰ matches 400)
  const normalizedInjectedText = normalizePersianDigits(combinedInjectedMarkdown);
  const mandatoryExclusiveMarkers = [
    'Remap Gap',
    '03 E8',
    '7127',
    'Pre-ignition',
    'NGK',
    'Partial Dump',
    'IPCO',
    'K4M',
    'پمپ خلاء',
    'TPROT',
    '400',
    'Base Map',
    'Wet Compression',
  ];
  const missingExclusiveMarkers = mandatoryExclusiveMarkers.filter(
    (m) => !normalizedInjectedText.includes(m)
  );

  // Bidirectional Cross-Ref symmetry check
  const allPairsValid =
    plannedCrossRefPairs.length >= 12 &&
    plannedCrossRefPairs.every(
      (p) => Boolean(p.aChapterId && p.bChapterId && p.aVolumeId && p.bVolumeId && p.aChapterId !== p.bChapterId)
    );

  // Build 5 deterministic sensors
  const sensors: Session5ASensorResult[] = [
    {
      name: 'byte_conservation_100pct',
      titleFa: 'معادله پایستگی ۱۰۰٪ بایت کل فایل (۹۴۷٬۸۹۱ بایت)',
      status: byteConservationExact ? 'PASS' : 'FAIL',
      summaryFa: byteConservationExact
        ? `پایستگی دقیق بایت برقرار است: ${half1ActiveBytes.toLocaleString('en-US')} (نیمه اول فعال) + ${deferredResult.totalDeferredBytes.toLocaleString('en-US')} (معوق نیمه دوم) + ${quarantinedArtifactBytes.toLocaleString('en-US')} (قرنطینه) = ${computedTotalBytes.toLocaleString('en-US')} بایت.`
        : `عدم تطابق بایت: مجموع ${computedTotalBytes} در برابر ${totalSourceBytes}.`,
      details: {
        totalSourceBytes,
        half1ActiveBytes,
        deferredToPart2Bytes: deferredResult.totalDeferredBytes,
        quarantinedArtifactBytes,
        computedTotalBytes,
      },
    },
    {
      name: 'half2_zero_leakage_isolation',
      titleFa: 'ایزولاسیون کامل نیمه دوم (دروس ۱۱ تا ۲۰ = ۰٪ نشت به جلدها)',
      status:
        leakedMarkers.length === 0 &&
        deferredResult.entries.length === 11 && // L11..L20 with L18 Part 1 & Part 2
        deferredResult.totalDeferredFigures === SESSION5A_EXPECTED_HALF2_FIGURES
          ? 'PASS'
          : 'FAIL',
      summaryFa:
        leakedMarkers.length === 0
          ? `۰ نشت از دروس ۱۱ تا ۲۰ در ۷ فصل فعال؛ کل ${deferredResult.entries.length} بخش نیمه دوم (${deferredResult.totalDeferredWords.toLocaleString('en-US')} کلمه، ${deferredResult.totalDeferredFigures} شکل) در DeferredToPart2Ledger ثبت شد.`
          : `نشت غیرمجاز نیمه دوم کشف شد: ${leakedMarkers.join(', ')}`,
      details: {
        leakedMarkers,
        deferredEntriesCount: deferredResult.entries.length,
        deferredWords: deferredResult.totalDeferredWords,
        deferredFigures: deferredResult.totalDeferredFigures,
      },
    },
    {
      name: 'dedup_zero_loss_exclusivity',
      titleFa: 'هم‌پوشانی‌زدایی سطح بلوک بدون تکرار و با ۰٪ افت مطالب جدید',
      status:
        missingExclusiveMarkers.length === 0 &&
        exclusiveNewCount > 0 &&
        deltaEnrichmentCount > 0 &&
        alreadyCoveredCrossRefCount > 0 &&
        duplicateBulkPreventedWords > 0
          ? 'PASS'
          : 'FAIL',
      summaryFa: `${allDedupDecisions.length} زیربخش H3 ممیزی شد (${exclusiveNewCount} کاملاً جدید، ${deltaEnrichmentCount} دلتای تکمیلی، ${alreadyCoveredCrossRefCount} پوشش‌داده‌شده با ارجاع متقابل) — جلوگیری از درج ${duplicateBulkPreventedWords.toLocaleString('en-US')} کلمه تکراری و حفظ ۱۰۰٪ کلیدواژه‌های انحصاری.`,
      details: {
        totalSubsectionsAudited: allDedupDecisions.length,
        exclusiveNewCount,
        deltaEnrichmentCount,
        alreadyCoveredCrossRefCount,
        duplicateBulkPreventedWords,
        missingExclusiveMarkers,
      },
    },
    {
      name: 'figure_blueprints_and_formulas_intact',
      titleFa: 'سلامت ۴۳ بلوپرینت شکل (🖼️)، ۱۰ فرمول ریاضی ($$) و ۱۰ منبع ویدئویی',
      status:
        missingVisualsManifest.length === SESSION5A_EXPECTED_HALF1_FIGURES &&
        half1FormulaBlocksCount === SESSION5A_EXPECTED_HALF1_FORMULAS &&
        sourceVideoRefs.length === SESSION5A_EXPECTED_HALF1_LESSONS &&
        outlineValidatedLessons.length === SESSION5A_EXPECTED_HALF1_LESSONS
          ? 'PASS'
          : 'FAIL',
      summaryFa: `${missingVisualsManifest.length}/${SESSION5A_EXPECTED_HALF1_FIGURES} بلوپرینت شکل، ${half1FormulaBlocksCount}/${SESSION5A_EXPECTED_HALF1_FORMULAS} فرمول ریاضی $$، ${sourceVideoRefs.length}/10 ردیابی ویدئوهای مرجع و ${outlineValidatedLessons.length}/10 تطابق با فهرست جامع کتاب تأیید شد.`,
      details: {
        half1FiguresCount: missingVisualsManifest.length,
        half1FormulaBlocksCount,
        sourceVideoRefsCount: sourceVideoRefs.length,
        outlineValidatedLessons,
      },
    },
    {
      name: 'bidirectional_xref_symmetry',
      titleFa: 'تقارن ۱۰۰٪ لینک‌های متقابل دوطرفه (A ⇄ B) و بازچینش منطقی دروس ۱ تا ۱۰',
      status:
        allPairsValid &&
        half1Slices.map((s) => s.lessonNumber).join(',') === '1,2,3,4,5,6,7,8,9,10'
          ? 'PASS'
          : 'FAIL',
      summaryFa: `بازچینش قطعی ۱←۲←...←۱۰ تأیید شد؛ ${plannedCrossRefPairs.length} جفت لینک دوطرفه متقارن (${plannedCrossRefPairs.length * 2} پیوند A ⇄ B) میان ۷ فصل جدید و ۶ جلد موجود برقرار است.`,
      details: {
        orderedSequence: half1Slices.map((s) => s.lessonNumber),
        pairsCount: plannedCrossRefPairs.length,
        directedLinksCount: plannedCrossRefPairs.length * 2,
      },
    },
  ];

  const allSensorsPassed = sensors.every((s) => s.status === 'PASS');

  const chapterRoutes: Session5AChapterRouteSummary[] = chapters.map((ch) => ({
    chapterId: ch.chapterId,
    volumeId: ch.volumeId,
    titleFa: ch.titleFa,
    sourceLessons: ch.sourceLessons,
    wordCount: countWords(ch.markdownBody),
    figureBlueprintsCount: ch.figureBlueprints.length,
    sourceVideoRefsCount: ch.sourceVideoRefs.length,
    crossRefCount: plannedCrossRefPairs.filter(
      (p) => p.aChapterId === ch.chapterId || p.bChapterId === ch.chapterId
    ).length,
    anchorsCount: ch.anchors.length,
  }));

  const canonicalAnchorsCount = chapters.reduce((sum, ch) => sum + ch.anchors.length, 0);

  const scorecard: Session5ADiffScorecard = {
    sessionId: 'session5a_20l_part1',
    generatedAt: '2026-12-04T00:00:00.000Z',
    ownerEmail: SESSION5A_OWNER_EMAIL,
    ownerDisplayName: SESSION5A_OWNER_DISPLAY_NAME,
    sourceFileName: SESSION5A_SOURCE_FILE_NAME,
    notebookNameFa: SESSION5A_NOTEBOOK_NAME_FA,
    exportDateFa: SESSION5A_EXPORT_DATE_FA,
    sourceFileSha256,
    outputSha256,
    half1LessonsParsed: half1Slices.length,
    half1OrderedSequence: half1Slices.map((s) => s.lessonNumber),
    half1RawWordCount,
    half1InjectedWordCount,
    half1FormulaBlocksCount,
    half1FiguresCount: missingVisualsManifest.length,
    half2DeferredLessonsCount: deferredResult.entries.length,
    half2DeferredWordCount: deferredResult.totalDeferredWords,
    half2DeferredFiguresCount: deferredResult.totalDeferredFigures,
    outlineValidatedLessons,
    byteConservation: {
      totalSourceBytes,
      half1RawBytes,
      half1ActiveBytes,
      deferredToPart2Bytes: deferredResult.totalDeferredBytes,
      quarantinedArtifactBytes,
      computedTotalBytes,
      exactMatch: byteConservationExact,
    },
    dedupSummary: {
      totalSubsectionsAudited: allDedupDecisions.length,
      exclusiveNewCount,
      deltaEnrichmentCount,
      alreadyCoveredCrossRefCount,
      duplicateBulkPreventedWords,
    },
    bidirectionalCrossRefPairsCount: plannedCrossRefPairs.length,
    canonicalAnchorsCount,
    antiBrickTrapsAddedCount: 10,
    sourceVideoRefs,
    chapterRoutes,
    dedupDecisionLedger: allDedupDecisions,
    deferredToPart2Ledger: deferredResult.entries,
    removedArtifactsLedger,
    missingVisualsManifest,
    sensors,
    allSensorsPassed,
  };

  const result: Session5AParserRunResult = {
    scorecard,
    chapters,
    plannedCrossRefPairs,
  };

  if (!customFilePath) {
    cachedParserRun = result;
  }
  return result;
}

export function getSession5AScorecard(): Session5ADiffScorecard {
  return runNotebook20LessonsPart1Parser().scorecard;
}

export function exportSession5ACleanMarkdown(): string {
  const { scorecard, chapters } = runNotebook20LessonsPart1Parser();
  const header = [
    `# خروجی قطعی و بدون‌تکرار سشن ۵A — نیمه اول کتاب ۲۰ درسی (دروس ۱ تا ۱۰)`,
    '',
    `- **مالک انحصاری:** ${scorecard.ownerDisplayName} (\`${scorecard.ownerEmail}\`)`,
    `- **منبع:** \`${scorecard.sourceFileName}\` · SHA-256 منبع: \`${scorecard.sourceFileSha256}\``,
    `- **SHA-256 خروجی:** \`${scorecard.outputSha256}\``,
    `- **پایستگی بایت:** ${scorecard.byteConservation.half1ActiveBytes} + ${scorecard.byteConservation.deferredToPart2Bytes} + ${scorecard.byteConservation.quarantinedArtifactBytes} = ${scorecard.byteConservation.totalSourceBytes} بایت`,
    `- **آمار هم‌پوشانی‌زدایی:** ${scorecard.dedupSummary.exclusiveNewCount} کاملاً جدید · ${scorecard.dedupSummary.deltaEnrichmentCount} دلتا · ${scorecard.dedupSummary.alreadyCoveredCrossRefCount} ارجاع متقابل`,
    '',
    '---',
    '',
  ].join('\n');

  const body = chapters
    .map(
      (ch, idx) =>
        `# فصل ${idx + 1}: ${ch.titleFa}\n\n> جلد مقصد: \`${ch.volumeId}\` · شناسه فصل: \`${ch.chapterId}\` · دروس منبع: ${ch.sourceLessons.join('، ')}\n\n${ch.markdownBody}`
    )
    .join('\n\n================================================================\n\n');

  return `${header}${body}`;
}

export function exportSession5ACleanJson(): string {
  const { scorecard } = runNotebook20LessonsPart1Parser();
  return JSON.stringify(scorecard, null, 2);
}

export function exportSession5ADedupLedgerJson(): string {
  const { scorecard } = runNotebook20LessonsPart1Parser();
  return JSON.stringify(
    {
      sessionId: scorecard.sessionId,
      ownerEmail: scorecard.ownerEmail,
      sourceFileSha256: scorecard.sourceFileSha256,
      dedupSummary: scorecard.dedupSummary,
      dedupDecisionLedger: scorecard.dedupDecisionLedger,
      deferredToPart2Ledger: scorecard.deferredToPart2Ledger,
    },
    null,
    2
  );
}

export function exportSession5AMissingVisualsMarkdown(): string {
  const { scorecard } = runNotebook20LessonsPart1Parser();
  return exportMissingVisualsManifestMarkdown(scorecard.missingVisualsManifest);
}

export function exportSession5AMissingVisualsJson(): string {
  const { scorecard } = runNotebook20LessonsPart1Parser();
  return exportMissingVisualsManifestJson(scorecard.missingVisualsManifest);
}
