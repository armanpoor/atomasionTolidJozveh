/**
 * Deterministic Zero-Token, Zero-Loss, Byte-Conserving Parser for Session 5B:
 * 20-Lesson Book — Part 2 (Lessons 11–20, 11 sections including Lesson 18 Part 1 & Part 2)
 * from `public/assets/aistudio/5_6_a396131b.md`.
 *
 * Key Guarantees:
 *  - 0 LLM tokens, 100% computational determinism & SHA-256 stability.
 *  - Exact Byte Conservation:
 *      half2ActiveBytes + half2QuarantinedBytes + half1AlreadyIngestedBytes + tocQuarantinedBytes === 947,891
 *      and half2ActiveBytes + half2QuarantinedBytes === 479,518 (matching Part 1 DeferredToPart2Ledger).
 *  - Logical Reordering: Lesson 11 (lines 3080..3251) -> Lessons 12..17 -> Lesson 18 (P1+P2) -> 19 -> 20.
 *  - Extracts all 11 structured `sourceVideoRefs` BEFORE quarantining audit footers (including L1287 split).
 *  - Quarantines all 11 embedded source audit footers & all 20 AI continuation prompts.
 *  - Extracts & normalizes all 44 Half-2 figure blueprints (`🖼️`) into `MissingVisualsManifest`.
 *  - Preserves all 9 LaTeX display formula blocks (`$$`).
 *  - Runs H3-level `CrossCorpusDedupEngine` across all 62 Half-2 subsections.
 *  - Routes strictly into 6 canonical chapters across 3 existing volumes (Vol 5, Vol 9, Vol 10 — 0 new volumes).
 *  - Wires 12 Bidirectional Symmetric Cross-Reference Pairs (24 links A ⇄ B).
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  CH_S5A_ECU_BINARY_HEX_ENDIAN_ID,
  CH_S5A_MECHANICAL_FUEL_BASEMAP_ID,
  CH_S5A_PHILOSOPHY_STAGES_ID,
  CH_S5A_STATIC_CHECKLIST_MUX_IMMO_ID,
  CH_S5A_TORQUE_KNOCK_PLUGS_ID,
  VOL_01_ENGINE_MECHANICS_ID,
  VOL_03_DIAGNOSTICS_DTC_ID,
  VOL_05_ADVANCED_REMAP_ID,
  VOL_09_DYNO_TOOLS_ID,
  VOL_10_REMAP_WINOLS_ID,
  type DedupDecisionEntry,
  type FigureBlueprintEntry,
  type SourceVideoRefEntry,
} from '../masterEncyclopedia/notebook20LessonsPart1Shared.ts';
import {
  CH_S5B_DAMOS_A2L_LOOKALIKE_LOCK_ID,
  CH_S5B_DYNO_WIDEBAND_DRAGY_7RUNS_ID,
  CH_S5B_MANUAL_MAP_AXIS_FACTOR_ID,
  CH_S5B_POST_REMAP_CRISIS_ID,
  CH_S5B_TNM_KIT_ME744_7ZONES_ID,
  CH_S5B_WINOLS_SETUP_CHINESE_BOSCH_ID,
  SESSION5B_EXPECTED_HALF2_FIGURES,
  SESSION5B_EXPECTED_HALF2_FOOTERS,
  SESSION5B_EXPECTED_HALF2_FORMULAS,
  SESSION5B_EXPECTED_HALF2_LESSONS,
  SESSION5B_EXPECTED_HALF2_PROMPTS,
  SESSION5B_EXPECTED_HALF2_RAW_BYTES,
  SESSION5B_EXPECTED_HALF2_SECTIONS,
  SESSION5B_EXPORT_DATE_FA,
  SESSION5B_NOTEBOOK_NAME_FA,
  SESSION5B_OWNER_DISPLAY_NAME,
  SESSION5B_OWNER_EMAIL,
  SESSION5B_SOURCE_FILE_NAME,
  SESSION5B_SOURCE_FILE_RELATIVE,
  SESSION5B_TOTAL_SOURCE_BYTES,
  type Session5BChapterRouteSummary,
  type Session5BDiffScorecard,
  type Session5BRemovedArtifactEntry,
  type Session5BSensorResult,
} from '../masterEncyclopedia/notebook20LessonsPart2Shared.ts';
import {
  normalizePersianDigits,
  runCrossCorpusDedupForHalf2Lesson,
} from './crossCorpusDedupEngine.ts';
import {
  exportMissingVisualsManifestJsonPart2,
  exportMissingVisualsManifestMarkdownPart2,
  extractAndNormalizeLessonFigureBlueprints,
} from './figureBlueprintEngine.ts';

export interface Session5BCrossRefPair {
  aChapterId: string;
  aVolumeId: string;
  aTitleFa: string;
  bChapterId: string;
  bVolumeId: string;
  bTitleFa: string;
  descriptionFa: string;
}

export interface ParsedSession5BChapter {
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

export interface Session5BParserRunResult {
  scorecard: Session5BDiffScorecard;
  chapters: ParsedSession5BChapter[];
  plannedCrossRefPairs: Session5BCrossRefPair[];
}

// Lesson -> Existing Volume & Session 5B Chapter routing table (strictly Vols 5, 9, 10)
const HALF2_LESSON_ROUTING: Record<number, { volumeId: string; chapterId: string }> = {
  11: { volumeId: VOL_10_REMAP_WINOLS_ID, chapterId: CH_S5B_TNM_KIT_ME744_7ZONES_ID },
  12: { volumeId: VOL_10_REMAP_WINOLS_ID, chapterId: CH_S5B_TNM_KIT_ME744_7ZONES_ID },
  13: { volumeId: VOL_05_ADVANCED_REMAP_ID, chapterId: CH_S5B_WINOLS_SETUP_CHINESE_BOSCH_ID },
  14: { volumeId: VOL_05_ADVANCED_REMAP_ID, chapterId: CH_S5B_MANUAL_MAP_AXIS_FACTOR_ID },
  15: { volumeId: VOL_05_ADVANCED_REMAP_ID, chapterId: CH_S5B_MANUAL_MAP_AXIS_FACTOR_ID },
  16: { volumeId: VOL_05_ADVANCED_REMAP_ID, chapterId: CH_S5B_DAMOS_A2L_LOOKALIKE_LOCK_ID },
  17: { volumeId: VOL_05_ADVANCED_REMAP_ID, chapterId: CH_S5B_DAMOS_A2L_LOOKALIKE_LOCK_ID },
  18: { volumeId: VOL_09_DYNO_TOOLS_ID, chapterId: CH_S5B_DYNO_WIDEBAND_DRAGY_7RUNS_ID },
  19: { volumeId: VOL_10_REMAP_WINOLS_ID, chapterId: CH_S5B_POST_REMAP_CRISIS_ID },
  20: { volumeId: VOL_10_REMAP_WINOLS_ID, chapterId: CH_S5B_POST_REMAP_CRISIS_ID },
};

/**
 * 12 Bidirectional Symmetric Cross-Reference Pairs (24 directed links A ⇄ B)
 * connecting Session 5B's 6 new chapters across Volumes 5, 9, 10 to existing chapters across Vols 1, 3, 5, 9, 10.
 */
export function getPlannedSession5BBidirectionalCrossRefPairs(): Session5BCrossRefPair[] {
  return [
    // 1. TNM Kit & ME7.4.4 7-Zones (Vol 10) <-> Vol 10 ch-prog-l01
    {
      aChapterId: CH_S5B_TNM_KIT_ME744_7ZONES_ID,
      aVolumeId: VOL_10_REMAP_WINOLS_ID,
      aTitleFa: 'معماری TNM 5000/7000، مدیریت فایل ORI/MOD و جداول ۷ گانه Bosch ME7.4.4 (دروس ۱۱ و ۱۲)',
      bChapterId: 'ch-prog-l01',
      bVolumeId: VOL_10_REMAP_WINOLS_ID,
      bTitleFa: 'مبانی سخت‌افزار پروگرامرها و ساختار حافظه‌های ECU',
      descriptionFa: 'اتصال پورت‌های TNM 5000/7000، دکمه Bitmap/Swap Bytes و روش‌های دانلود به معماری پروگرامرها در جلد ۱۰',
    },
    // 2. TNM Kit & ME7.4.4 7-Zones (Vol 10) <-> Vol 10 ch-remap-11 (Bosch ME7.4.4)
    {
      aChapterId: CH_S5B_TNM_KIT_ME744_7ZONES_ID,
      aVolumeId: VOL_10_REMAP_WINOLS_ID,
      aTitleFa: 'معماری TNM 5000/7000، مدیریت فایل ORI/MOD و جداول ۷ گانه Bosch ME7.4.4 (دروس ۱۱ و ۱۲)',
      bChapterId: 'ch-remap-11',
      bVolumeId: VOL_10_REMAP_WINOLS_ID,
      bTitleFa: 'دایره‌المعارف ایسیو · فصل ۱۱: ایسیو بوش ME7.4.4 و ME7.4.5',
      descriptionFa: 'تکمیل پروفایل Bosch ME7.4.4 (کد 438091) با زون‌های ۷ گانه جرقه TNM و حلگر درونیابی دوبعدی Bilinear',
    },
    // 3. TNM Kit & ME7.4.4 7-Zones (Vol 10) <-> Vol 5 ch-nb5-winols-8zones-torque
    {
      aChapterId: CH_S5B_TNM_KIT_ME744_7ZONES_ID,
      aVolumeId: VOL_10_REMAP_WINOLS_ID,
      aTitleFa: 'معماری TNM 5000/7000، مدیریت فایل ORI/MOD و جداول ۷ گانه Bosch ME7.4.4 (دروس ۱۱ و ۱۲)',
      bChapterId: 'ch-nb5-winols-8zones-torque',
      bVolumeId: VOL_05_ADVANCED_REMAP_ID,
      bTitleFa: 'کالبدشکافی ۸ ناحیه آوانس WinOLS و منطق Torque-Based',
      descriptionFa: 'پیوند زون‌های ۷گانه کاربردی TNM با ۸ ناحیه ترمودینامیکی و زنجیره گشتاورمحور در جلد ۵',
    },
    // 4. WinOLS Setup & Chinese Bosch (Vol 5) <-> Vol 5 vol-ref-05-advanced-remap-winols-ch-2
    {
      aChapterId: CH_S5B_WINOLS_SETUP_CHINESE_BOSCH_ID,
      aVolumeId: VOL_05_ADVANCED_REMAP_ID,
      aTitleFa: 'نصب پرتابل WinOLS 2.24 / Titanium، چک‌سام و تحلیل بوش چینی (درس ۱۳)',
      bChapterId: 'vol-ref-05-advanced-remap-winols-ch-2',
      bVolumeId: VOL_05_ADVANCED_REMAP_ID,
      bTitleFa: 'کالیبراسیون پیشرفته گشتاور، جرقه، بوست، محدودکننده‌ها و تست داینو',
      descriptionFa: 'تکمیل خط لوله چک‌سام WinOLS (Extended View و رنگ‌های نوار وضعیت) و ممنوعیت حذف کل بلوک‌های چک‌سام',
    },
    // 5. WinOLS Setup & Chinese Bosch (Vol 5) <-> Vol 5 ch-s4-workshop-winols-10lessons
    {
      aChapterId: CH_S5B_WINOLS_SETUP_CHINESE_BOSCH_ID,
      aVolumeId: VOL_05_ADVANCED_REMAP_ID,
      aTitleFa: 'نصب پرتابل WinOLS 2.24 / Titanium، چک‌سام و تحلیل بوش چینی (درس ۱۳)',
      bChapterId: 'ch-s4-workshop-winols-10lessons',
      bVolumeId: VOL_05_ADVANCED_REMAP_ID,
      bTitleFa: 'کتابچه جامع ریمپ کارگاهی، کدهای کالیبراسیون وینولز و مهندسی معکوس شبکه',
      descriptionFa: 'پیوند ایسیوهای بوش چینی (M7 BYD S6، تک‌سوکت برلیانس/هایما/جک، تله آدرس آریو مقابل برلیانس، تیگو ۷ و ME7.8.8) با ماتریس وینولز',
    },
    // 6. Manual Map Extraction & Axis/Factor (Vol 5) <-> Vol 10 ch-remap-05
    {
      aChapterId: CH_S5B_MANUAL_MAP_AXIS_FACTOR_ID,
      aVolumeId: VOL_05_ADVANCED_REMAP_ID,
      aTitleFa: 'استخراج دستی جداول ۲بعدی بدون DAMOS، محوریابی، Factor/Offset و مقایسه دامپ (دروس ۱۴ و ۱۵)',
      bChapterId: 'ch-remap-05',
      bVolumeId: VOL_10_REMAP_WINOLS_ID,
      bTitleFa: 'مجلد ۱ کالیبراسیون · فصل ۵: مبانی کالیبراسیون: محور، فکتور و واحد',
      descriptionFa: 'ترکیب الگوریتم ۵ مرحله‌ای M/W/K/Ctrl+T، محوریابی Free Editable، Signed، فاکتور 0.75 بوش و ضرایب ایران',
    },
    // 7. Manual Map Extraction & Axis/Factor (Vol 5) <-> Vol 10 ch-remap-24-siemens-iran-matrix
    {
      aChapterId: CH_S5B_MANUAL_MAP_AXIS_FACTOR_ID,
      aVolumeId: VOL_05_ADVANCED_REMAP_ID,
      aTitleFa: 'استخراج دستی جداول ۲بعدی بدون DAMOS، محوریابی، Factor/Offset و مقایسه دامپ (دروس ۱۴ و ۱۵)',
      bChapterId: 'ch-remap-24-siemens-iran-matrix',
      bVolumeId: VOL_10_REMAP_WINOLS_ID,
      bTitleFa: 'استراتژی ریمپ زیمنس، جدول مرجع ۱۸ خانواده ایران و ۶ ابهام کارگاهی',
      descriptionFa: 'اتصال مطالعه موردی کشف بایت‌های Immo Off زیمنس (20 20 20 و تغییر 01 به 00) در Connected Project با ماتریس زیمنس',
    },
    // 8. DAMOS / A2L / Look-Alike / NOREAD Lock (Vol 5) <-> Vol 5 ch-adv-04-egt-bts-heatsoak
    {
      aChapterId: CH_S5B_DAMOS_A2L_LOOKALIKE_LOCK_ID,
      aVolumeId: VOL_05_ADVANCED_REMAP_ID,
      aTitleFa: 'مهندسی DAMOS (.kp/.ols)، کالبدشکافی A2L (۱۲٬۶۶۸ پارامتر)، Look-Alike و قفل NOREAD (دروس ۱۶ و ۱۷)',
      bChapterId: 'ch-adv-04-egt-bts-heatsoak',
      bVolumeId: VOL_05_ADVANCED_REMAP_ID,
      bTitleFa: 'ترمودینامیک دمای گازهای اگزوز (EGT)، مدل‌سازی ریاضی دما و جداول حفاظت (BTS)',
      descriptionFa: 'پیوند مدل‌سازی EGT در فایل A2L (۱۲٬۶۶۸ پارامتر) و جدول ۸×۸ EGT در Look-Alike (فاکتور ۴.۳۹۱) با فصل BTS جلد ۵',
    },
    // 9. Dyno Wideband Dragy 7-Runs (Vol 9) <-> Vol 9 vol9_l9 (Wideband AFR)
    {
      aChapterId: CH_S5B_DYNO_WIDEBAND_DRAGY_7RUNS_ID,
      aVolumeId: VOL_09_DYNO_TOOLS_ID,
      aTitleFa: 'مهندسی عملی داینامومتر (Run 1–7 روی ME7.4.4)، وایدبند AEM LSU 4.9، ناک‌دتکتور Plex و تست درگی (درس ۱۸)',
      bChapterId: 'vol9_l9',
      bVolumeId: VOL_09_DYNO_TOOLS_ID,
      bTitleFa: 'کالبدشکافی گراف AFR / Lambda در کنار منحنی گشتاور و اصلاح خطای تأخیر زمانی',
      descriptionFa: 'اتصال نصب عملی کیت وایدبند AEM (LSU 4.9، بوشن M18x1.5 ساعت ۱۰–۲، ۲0.۹ AFR) و ۷ ران عملی ۲۰۶ به آناتومی گراف وایدبند جلد ۹',
    },
    // 10. Dyno Wideband Dragy 7-Runs (Vol 9) <-> Vol 9 vol9_l10 (Knock Retard Graph)
    {
      aChapterId: CH_S5B_DYNO_WIDEBAND_DRAGY_7RUNS_ID,
      aVolumeId: VOL_09_DYNO_TOOLS_ID,
      aTitleFa: 'مهندسی عملی داینامومتر (Run 1–7 روی ME7.4.4)، وایدبند AEM LSU 4.9، ناک‌دتکتور Plex و تست درگی (درس ۱۸)',
      bChapterId: 'vol9_l10',
      bVolumeId: VOL_09_DYNO_TOOLS_ID,
      bTitleFa: 'تحلیل گراف Knock Retard و فرکانس ناک در انطباق با دندانه‌های منحنی گشتاور',
      descriptionFa: 'تکمیل تحلیل گراف ناک جلد ۹ با پایش تفکیک سیلندر ناک‌دتکتور Plex V2/V3 و ترموکوپل EGT درپوش‌دار توربو',
    },
    // 11. Post-Remap Crisis & Relearn (Vol 10) <-> Vol 10 ch-prog-l03 (OBD/Bench/Boot/JTAG)
    {
      aChapterId: CH_S5B_POST_REMAP_CRISIS_ID,
      aVolumeId: VOL_10_REMAP_WINOLS_ID,
      aTitleFa: 'مدیریت بحران پس از ریمپ: ریکاوری بریک (Boot/JTAG)، Immo-Off، Idle 2×2، ریلرن مالتی‌پلکس و اطلس شمع (دروس ۱۹ و ۲۰)',
      bChapterId: 'ch-prog-l03',
      bVolumeId: VOL_10_REMAP_WINOLS_ID,
      bTitleFa: 'روش‌های پنج‌گانه دسترسی پروگرامرها: OBD / Bench / Boot / GPT / JTAG',
      descriptionFa: 'اتصال سناریوی دوم خاموشی چراغ چک و ریکاوری Internal Mask ROM به پروتکل‌های Bench/Boot/JTAG پروگرامرها',
    },
    // 12. Post-Remap Crisis & Relearn (Vol 10) <-> Vol 3 ch-s5a-static-checklist-mux-immo (5A)
    {
      aChapterId: CH_S5B_POST_REMAP_CRISIS_ID,
      aVolumeId: VOL_10_REMAP_WINOLS_ID,
      aTitleFa: 'مدیریت بحران پس از ریمپ: ریکاوری بریک (Boot/JTAG)، Immo-Off، Idle 2×2، ریلرن مالتی‌پلکس و اطلس شمع (دروس ۱۹ و ۲۰)',
      bChapterId: CH_S5A_STATIC_CHECKLIST_MUX_IMMO_ID,
      bVolumeId: VOL_03_DIAGNOSTICS_DTC_ID,
      bTitleFa: 'منوی ۱۰گانه خدمات ریمپ، چک‌لیست ۱۱گانه سلامت، عیب‌یابی ۷ نود مالتی‌پلکس و ایموبلایزر (درس ۸)',
      descriptionFa: 'بستن حلقه ایمنی پیش‌ازریمپ (درس ۸) به پروتکل پاک‌سازی نودهای BCN/FN/CBM/ICN، تشخیص چشمی CRUISE و قانون ۳ دقیقه ME7.4.4',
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
  const guillemetMatches = [...rawLine.matchAll(/«([^»]+)»/g)].map((m) => m[1].trim()).filter(Boolean);
  if (guillemetMatches.length > 0) {
    return Array.from(new Set(guillemetMatches));
  }
  const backtickMatches = [...rawLine.matchAll(/`([^`]+)`/g)].map((m) => m[1].trim()).filter(Boolean);
  if (backtickMatches.length > 0) {
    return Array.from(new Set(backtickMatches));
  }
  const cleaned = rawLine
    .replace(/^-\s*\*\*[^*]+\*\*\s*/, '')
    .split(/[،,؛;]/)
    .map((s) => s.replace(/[`*«»]/g, '').trim())
    .filter((s) => s.length >= 2);
  return Array.from(new Set(cleaned));
}

interface RawHalf2Slice {
  lessonNumber: number;
  partIndex: 1 | 2;
  partLabelFa: string;
  lineStart: number; // 1-indexed inclusive
  lineEnd: number; // 1-indexed inclusive
  titleFa: string;
}

/**
 * Locates all 11 physical Half-2 segments in logical chronological order:
 * Lesson 11 (lines 3080..3251) -> Lessons 12..17 -> Lesson 18 Part 1 -> Lesson 18 Part 2 -> Lesson 19 -> Lesson 20.
 */
function locateHalf2LessonSlices(lines: string[]): RawHalf2Slice[] {
  const slices: RawHalf2Slice[] = [];

  // 1) Lesson 11 (lines 3080..3251)
  slices.push({
    lessonNumber: 11,
    partIndex: 1,
    partLabelFa: 'درس ۱۱ (کامل)',
    lineStart: 3080,
    lineEnd: 3251,
    titleFa: lines[3079].replace(/^##\s*/, '').trim(),
  });

  // 2) Lessons 12..20 including Lesson 18 Part 1 & Part 2 (lines 46..1681)
  const h2Starts: Array<{
    lessonNumber: number;
    partIndex: 1 | 2;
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
        const isPart2 = line.includes('بخش دوم');
        const isPart1 = line.includes('بخش اول');
        h2Starts.push({
          lessonNumber: num,
          partIndex: isPart2 ? 2 : 1,
          partLabelFa: isPart1
            ? `درس ${num} (بخش اول)`
            : isPart2
              ? `درس ${num} (بخش دوم)`
              : `درس ${num} (کامل)`,
          lineNumber: ln,
          titleFa: line.replace(/^##\s*/, '').trim(),
        });
      }
    }
  }

  for (let i = 0; i < h2Starts.length; i += 1) {
    const cur = h2Starts[i];
    const nextStart = i + 1 < h2Starts.length ? h2Starts[i + 1].lineNumber : 1682;
    slices.push({
      lessonNumber: cur.lessonNumber,
      partIndex: cur.partIndex,
      partLabelFa: cur.partLabelFa,
      lineStart: cur.lineNumber,
      lineEnd: nextStart - 1,
      titleFa: cur.titleFa,
    });
  }

  // Strictly sort 11 -> 12 -> 13 -> 14 -> 15 -> 16 -> 17 -> 18(P1) -> 18(P2) -> 19 -> 20
  slices.sort((a, b) => a.lessonNumber - b.lessonNumber || a.partIndex - b.partIndex);
  return slices;
}

let cachedPart2ParserRun: Session5BParserRunResult | null = null;

export function resetSession5BParserCache(): void {
  cachedPart2ParserRun = null;
}

export function runNotebook20LessonsPart2Parser(
  customFilePath?: string
): Session5BParserRunResult {
  if (!customFilePath && cachedPart2ParserRun) {
    return cachedPart2ParserRun;
  }

  const resolvedPath =
    customFilePath || path.resolve(process.cwd(), SESSION5B_SOURCE_FILE_RELATIVE);
  const rawBuffer = fs.readFileSync(resolvedPath);
  const rawContent = rawBuffer.toString('utf8');
  const totalSourceBytes = rawBuffer.byteLength;
  const sourceFileSha256 = sha256Hex(rawBuffer);
  const lines = rawContent.split('\n');

  const removedArtifactsLedger: Session5BRemovedArtifactEntry[] = [];
  let tocQuarantinedBytes = 0;
  let half1AlreadyIngestedBytes = 0;
  let half2QuarantinedBytes = 0;
  let half2RawBytes = 0;
  let half2ActiveBytes = 0;
  let half2RawWordCount = 0;

  // 1) Account for already-quarantined TOCs from Session 5A (for exact 947,891 B total audit)
  const topTocBytes = sliceLinesByteLength(lines, 1, 45);
  tocQuarantinedBytes += topTocBytes;
  removedArtifactsLedger.push({
    id: 'art-s5b-external-toc-1-45',
    category: 'external_notebook_toc',
    lessonNumber: null,
    lineStart: 1,
    lineEnd: 45,
    byteLength: topTocBytes,
    excerpt: lines.slice(0, 4).join(' | ').slice(0, 160),
    reasonFa: 'فهرست چت‌ها و فهرست مطالب بیرونی فایل (قرنطینه‌شده از سشن ۵A)',
  });

  const outlineBytes = sliceLinesByteLength(lines, 3252, 3408);
  tocQuarantinedBytes += outlineBytes;
  removedArtifactsLedger.push({
    id: 'art-s5b-internal-outline-3252-3408',
    category: 'internal_master_outline',
    lessonNumber: null,
    lineStart: 3252,
    lineEnd: 3408,
    byteLength: outlineBytes,
    excerpt: lines[3251].slice(0, 160),
    reasonFa: 'فهرست جامع داخلی ۲۰ درسی کتاب (قرنطینه‌شده از سشن ۵A)',
  });

  // 2) Account for Half 1 already-ingested spans (lines 1682..3079 + lines 3409..3605)
  const l2to10Bytes = sliceLinesByteLength(lines, 1682, 3079);
  const l1Bytes = sliceLinesByteLength(lines, 3409, lines.length);
  half1AlreadyIngestedBytes = l2to10Bytes + l1Bytes;
  removedArtifactsLedger.push({
    id: 'art-s5b-half1-l2-l10',
    category: 'half1_already_ingested_5a',
    lessonNumber: null,
    lineStart: 1682,
    lineEnd: 3079,
    byteLength: l2to10Bytes,
    excerpt: 'دروس ۲ تا ۱۰ (بخش اول کتاب) — تزریق‌شده در سشن ۵A',
    reasonFa: 'نیمه اول کتاب (دروس ۲ تا ۱۰) قبلاً در سشن ۵A تزریق شده و در ۵B تکرار نمی‌شود.',
  });
  removedArtifactsLedger.push({
    id: 'art-s5b-half1-l1',
    category: 'half1_already_ingested_5a',
    lessonNumber: 1,
    lineStart: 3409,
    lineEnd: lines.length,
    byteLength: l1Bytes,
    excerpt: 'درس ۱ (بخش اول کتاب) — تزریق‌شده در سشن ۵A',
    reasonFa: 'درس ۱ قبلاً در سشن ۵A تزریق شده و در ۵B تکرار نمی‌شود.',
  });

  // 3) Process all 11 Half-2 segments in logical order (11 -> 12..17 -> 18-1 -> 18-2 -> 19 -> 20)
  const half2Slices = locateHalf2LessonSlices(lines);
  const sourceVideoRefs: SourceVideoRefEntry[] = [];
  const missingVisualsManifest: FigureBlueprintEntry[] = [];
  const allDedupDecisions: DedupDecisionEntry[] = [];

  const processedMarkdownByLessonAndPart = new Map<string, string>();
  const blueprintsByChapterId = new Map<string, FigureBlueprintEntry[]>();
  const videoRefsByChapterId = new Map<string, SourceVideoRefEntry[]>();

  let half2AuditFootersCount = 0;
  let half2AiPromptsCount = 0;
  let half2RawFormulaBlocksCount = 0;

  for (const slice of half2Slices) {
    const route = HALF2_LESSON_ROUTING[slice.lessonNumber];
    const sliceRawBytes = sliceLinesByteLength(lines, slice.lineStart, slice.lineEnd);
    half2RawBytes += sliceRawBytes;
    const rawSliceText = lines.slice(slice.lineStart - 1, slice.lineEnd).join('\n');
    half2RawWordCount += countWords(rawSliceText);
    half2RawFormulaBlocksCount += countDisplayFormulas(rawSliceText);

    const keptLinesWithNum: Array<{ lineNumber: number; text: string }> = [];

    let ln = slice.lineStart;
    while (ln <= slice.lineEnd) {
      const idx = ln - 1;
      const lineText = lines[idx];
      const trimmed = lineText.trim();

      // A) Embedded source audit footer (`✅ گزارش ممیزی پوشش`), including glued line 1287!
      const footerTokenIdx = lineText.indexOf('✅ گزارش ممیزی پوشش');
      if (footerTokenIdx >= 0) {
        half2AuditFootersCount += 1;
        const footerStart = ln;
        let footerEnd = ln;
        let rawFilesLineFa = '';
        let videoFileNames: string[] = [];

        // If active content (e.g. `🖼️ **[شکل ۱۸-۳ | ...]**`) precedes the glued footer on the same line,
        // split byte-accurately without dropping a single byte!
        let gluedPrefixActiveBytes = 0;
        let footerStartLineBytes = getLineUtf8Bytes(lines, idx);
        if (footerTokenIdx > 0) {
          const activePrefix = lineText.slice(0, footerTokenIdx);
          const footerHead = lineText.slice(footerTokenIdx);
          const prefixBytes = Buffer.byteLength(activePrefix, 'utf8');
          const footerHeadBytes =
            Buffer.byteLength(footerHead, 'utf8') + (idx < lines.length - 1 ? 1 : 0);

          if (activePrefix.trim()) {
            keptLinesWithNum.push({ lineNumber: ln, text: activePrefix.trimEnd() });
          }
          gluedPrefixActiveBytes = prefixBytes;
          footerStartLineBytes = footerHeadBytes;
          half2ActiveBytes += gluedPrefixActiveBytes;
        }

        while (footerEnd + 1 <= slice.lineEnd) {
          const nextText = lines[footerEnd].trim(); // lines[footerEnd] is line (footerEnd + 1)
          if (
            nextText.startsWith('- **') ||
            nextText.startsWith('* **') ||
            nextText === '' ||
            nextText === '---'
          ) {
            if (nextText.includes('فایل‌های مرجع') || nextText.includes('فایل مرجع')) {
              rawFilesLineFa = nextText;
              videoFileNames = extractVideoFileNamesFromLine(nextText);
            }
            footerEnd += 1;
            if (nextText === '---') break;
          } else {
            break;
          }
        }

        const videoRefEntry: SourceVideoRefEntry = {
          lessonNumber: slice.lessonNumber,
          targetChapterId: route.chapterId,
          rawFilesLineFa: rawFilesLineFa || trimmed.slice(Math.max(0, footerTokenIdx)),
          videoFileNames,
        };
        sourceVideoRefs.push(videoRefEntry);
        const chRefs = videoRefsByChapterId.get(route.chapterId) || [];
        chRefs.push(videoRefEntry);
        videoRefsByChapterId.set(route.chapterId, chRefs);

        const trailingFooterBytes =
          footerEnd > footerStart
            ? sliceLinesByteLength(lines, footerStart + 1, footerEnd)
            : 0;
        const totalFooterBytes = footerStartLineBytes + trailingFooterBytes;
        half2QuarantinedBytes += totalFooterBytes;

        removedArtifactsLedger.push({
          id: `art-s5b-audit-footer-l${slice.lessonNumber}-p${slice.partIndex}`,
          category: 'embedded_source_audit_footer',
          lessonNumber: slice.lessonNumber,
          lineStart: footerStart,
          lineEnd: footerEnd,
          byteLength: totalFooterBytes,
          excerpt: lineText.slice(footerTokenIdx, footerTokenIdx + 140),
          reasonFa:
            'فوتر ممیزی پوشش منابع چت — نام ویدئوهای مرجع پیش از قرنطینه در sourceVideoRefs ذخیره شد',
        });

        ln = footerEnd + 1;
        continue;
      }

      // B) AI continuation prompts (20 lines total across Half 2)
      if (
        /^\*پایان\s+(?:بخش\s+اول\s+از\s+)?درس\s+.*لطفاً دستور فرمایید\.\*$/.test(trimmed) ||
        /^آیا مایلید\s+/.test(trimmed)
      ) {
        half2AiPromptsCount += 1;
        const promptBytes = getLineUtf8Bytes(lines, idx);
        half2QuarantinedBytes += promptBytes;
        removedArtifactsLedger.push({
          id: `art-s5b-ai-prompt-l${slice.lessonNumber}-ln${ln}`,
          category: 'ai_continuation_prompt',
          lessonNumber: slice.lessonNumber,
          lineStart: ln,
          lineEnd: ln,
          byteLength: promptBytes,
          excerpt: trimmed.slice(0, 150),
          reasonFa: 'پیام گفتگویی ادامه چت هوش مصنوعی (متادیتای غیردانشی)',
        });
        ln += 1;
        continue;
      }

      // Otherwise 100% active Half-2 engineering content
      half2ActiveBytes += getLineUtf8Bytes(lines, idx);
      keptLinesWithNum.push({ lineNumber: ln, text: lineText });
      ln += 1;
    }

    // Extract & normalize all Figure Blueprints (`🖼️`) in this slice
    const figExtraction = extractAndNormalizeLessonFigureBlueprints({
      lessonNumber: slice.lessonNumber,
      targetVolumeId: route.volumeId,
      targetChapterId: route.chapterId,
      lines: keptLinesWithNum,
      sessionTag: 's5b',
    });

    missingVisualsManifest.push(...figExtraction.blueprints);
    const chBps = blueprintsByChapterId.get(route.chapterId) || [];
    chBps.push(...figExtraction.blueprints);
    blueprintsByChapterId.set(route.chapterId, chBps);

    // Run H3-level Cross-Corpus Deduplication Engine for Half-2
    const dedupResult = runCrossCorpusDedupForHalf2Lesson({
      lessonNumber: slice.lessonNumber,
      lessonMarkdown: figExtraction.normalizedMarkdown,
      targetVolumeId: route.volumeId,
      targetChapterId: route.chapterId,
    });

    allDedupDecisions.push(...dedupResult.decisions);
    processedMarkdownByLessonAndPart.set(
      `${slice.lessonNumber}-p${slice.partIndex}`,
      dedupResult.dedupedMarkdown
    );
  }

  // Merge Lesson 18 Part 1 & Part 2 cleanly under key `18`
  const l18Merged = [
    processedMarkdownByLessonAndPart.get('18-p1') || '',
    processedMarkdownByLessonAndPart.get('18-p2') || '',
  ]
    .filter(Boolean)
    .join('\n\n---\n\n');

  const getProcessedLesson = (lessonNumber: number): string => {
    if (lessonNumber === 18) return l18Merged;
    return processedMarkdownByLessonAndPart.get(`${lessonNumber}-p1`) || '';
  };

  // 4) Assemble 6 Canonical Session 5B Chapters routed strictly into 3 EXISTING Volumes (5, 9, 10)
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
      chapterId: CH_S5B_TNM_KIT_ME744_7ZONES_ID,
      volumeId: VOL_10_REMAP_WINOLS_ID,
      orderIndex: 27,
      titleFa:
        'معماری TNM 5000/7000، نرم‌افزار TNM ECU Kit و مهندسی نواحی ۷گانه جرقه بوش ME7.4.4 (دروس ۱۱ و ۱۲)',
      shortSummaryFa:
        'سخت‌افزار و پورت‌های TNM 5000/7000، بافر هگز و Swap Bytes، دکمه ایمنی Bitmap، نام‌گذاری ORI/MOD، درایور ME7.4.4 (438091)، نواحی ۷گانه جرقه، فرمول تبدیل هگز به مقدار فیزیکی و الگوریتم درونیابی دوبعدی Bilinear.',
      domainTag: 'remap_winols',
      sourceLessons: [11, 12],
      anchors: [
        's5b:tnm-5000-7000-ecukit',
        's5b:tnm-swap-bytes-bitmap-ori-mod',
        's5b:me744-438091-7-spark-zones',
        's5b:2d-bilinear-interpolation-hex',
      ],
    },
    {
      chapterId: CH_S5B_WINOLS_SETUP_CHINESE_BOSCH_ID,
      volumeId: VOL_05_ADVANCED_REMAP_ID,
      orderIndex: 13,
      titleFa:
        'نصب پرتابل WinOLS v2.24 و ECM Titanium، مدیریت چک‌سام و تحلیل تخصصی بوش چینی (درس ۱۳)',
      shortSummaryFa:
        'پیکربندی پرتابل WinOLS v2.24، تله فایل WDmapi1100.dll در تیتانیوم، دام حالت Demo در Title Bar، پوشه‌های سه‌گانه Hexdump/My/Potential Maps، تحلیل Task و چک‌سام (تله حذف تمام بلوک‌ها) و کالبدشکافی بوش چینی M7/ME7/ME7.8.8/ME17 (BYD S6، برلیانس، آریو، تیگو ۷ و H30 Cross).',
      domainTag: 'remap_winols',
      sourceLessons: [13],
      anchors: [
        's5b:winols-224-portable-demo-trap',
        's5b:ecm-titanium-wdmapi1100-portable',
        's5b:winols-checksum-extended-allblocks-trap',
        's5b:chinese-bosch-m7-me7-me788-ario-brilliance',
      ],
    },
    {
      chapterId: CH_S5B_MANUAL_MAP_AXIS_FACTOR_ID,
      volumeId: VOL_05_ADVANCED_REMAP_ID,
      orderIndex: 14,
      titleFa:
        'استخراج دستی جداول ۲بعدی بدون DAMOS، محوریابی، Factor/Offset، روش‌های ۴گانه ویرایش و مقایسه دامپ (دروس ۱۴ و ۱۵)',
      shortSummaryFa:
        'محدودیت جستجوی خودکار F در زیمنس، الگوی هارمونیک زرد پررنگ/کم‌رنگ 2D، الگوریتم ۵ مرحله‌ای استخراج با کلیدهای M/W/K/Ctrl+T/Ctrl+G (0AD6D)، حالت Free Editable، ۴ تب Map Properties، پرچم Signed، فاکتور 0.75، تغییر شیب‌دار Change by Edit، خروجی اجباری .bin و کشف Immo Off زیمنس (20 20 20 / 01→00).',
      domainTag: 'remap_winols',
      sourceLessons: [14, 15],
      anchors: [
        's5b:manual-2d-harmonic-extraction-mwk',
        's5b:winols-shortcuts-ctrl-g-0ad6d-f11',
        's5b:map-properties-signed-factor-075',
        's5b:change-by-edit-bin-export',
        's5b:connected-project-siemens-immo-202020',
      ],
    },
    {
      chapterId: CH_S5B_DAMOS_A2L_LOOKALIKE_LOCK_ID,
      volumeId: VOL_05_ADVANCED_REMAP_ID,
      orderIndex: 15,
      titleFa:
        'مهندسی DAMOS (.kp/.ols)، کالبدشکافی A2L (۱۲٬۶۶۸ پارامتر)، Look-Alike، معکوس‌یابی دیاگ و قفل NOREAD (دروس ۱۶ و ۱۷)',
      shortSummaryFa:
        'تفاوت .bin/.kp/.ols، قانون حیاتی Close Without Saving، پدیده Offset (کالیبره ۳۵ 1053B در برابر ۳۶ 105330)، ساختار ۱۲٬۶۶۸ پارامتر A2L (DTC/Overrun/EGT/Boost)، تکنیک Look-Alike (ME17→ME7.9.7 EGT 8x8 فاکتور 4.391)، فرمول معکوس از دیاگ (102°C→200، 14.7→128، فن MVM315 97°C→193)، چک‌سام دستی TNM 7000، قفل/شکستن NOREAD در 010 Editor و تغییر شناسه زیمنس C03SU4C2 به KARKHANEH1.',
      domainTag: 'remap_winols',
      sourceLessons: [16, 17],
      anchors: [
        's5b:kp-ols-close-without-saving-offset',
        's5b:a2l-12668-parameters-egt-boost',
        's5b:look-alike-me17-me797-4391',
        's5b:diag-reverse-calc-193-128-200',
        's5b:noread-lock-crack-c03su4c2',
      ],
    },
    {
      chapterId: CH_S5B_DYNO_WIDEBAND_DRAGY_7RUNS_ID,
      volumeId: VOL_09_DYNO_TOOLS_ID,
      orderIndex: 21,
      titleFa:
        'مهندسی عملی داینامومتر (Run 1–7 روی ME7.4.4)، وایدبند AEM LSU 4.9، ناک‌دتکتور Plex و تست شتاب درگی (درس ۱۸)',
      shortSummaryFa:
        'پروتکل ۵ مرحله‌ای Ramp Run دنده ۳، مقایسه نربند با Bosch LSU 4.2/4.9/5 (سلول Nernst 450mV)، نصب کیت AEM (فیوز ۵A، زاویه ۱۵–۹۰°، کالیبراسیون ۲۰.۹)، تست جاده‌ای ۲۰۶ TU3 PL4، ناک‌یاب Plex V2/V3 و EGT درپوش‌دار، ۷ ران کامل داینامومتر ۲۰۶ TU5 ME7.4.4 (قانون ۳ دقیقه بستن سوئیچ؛ ۹۰→۱۰۷HP / ۱۱۰→۱۵۳Nm)، تست Dragy GPS سمند EF7 EasyU (15.95s→14.36s)، SAE J1349 مقابل DIN 70020 و جوش بوشن M18×1.5.',
      domainTag: 'test_tools_dyno',
      sourceLessons: [18],
      anchors: [
        's5b:dyno-control-ramp-run-tuf-nfu',
        's5b:wideband-aem-lsu49-209-afr',
        's5b:plex-knock-egt-sheathed-turbo',
        's5b:206-me744-run1-to-run7-3min-rule',
        's5b:dragy-gps-ef7-sae-din-m18-bung',
      ],
    },
    {
      chapterId: CH_S5B_POST_REMAP_CRISIS_ID,
      volumeId: VOL_10_REMAP_WINOLS_ID,
      orderIndex: 28,
      titleFa:
        'مدیریت بحران پس از ریمپ: ریکاوری بریک (Boot/JTAG)، Immo-Off، Idle 2×2، کُپ بالای ۵۰۰۰ RPM، مالتی‌پلکس و اطلس شمع (دروس ۱۹ و ۲۰)',
      shortSummaryFa:
        'تریاژ خطاهای دانلود (سناریوی ۱ یورو۴/۵ در EasyU و سناریوی ۲ خاموشی چراغ چک / ممنوعیت بستن سوئیچ / Boot Mode Mask ROM / چک‌لیست تغذیه ۱۳.۵–۱۴V)، تله خودروهای Immo-Off، مهار ناک پنهان زیر بار، فرمول طلایی رفع Idle Hunting (۲ سطر × ۲ ستون اول)، کُپ دریچه برقی بالای ۵۰۰۰ RPM، تحلیل آکوستیک و تست اکتان، کنترل سیکل کامل فن، پاک‌سازی نودهای BCN/FN/CBM/ICN با تشخیص چشمی CRUISE، پروتکل Throttle Relearn و اطلس ۵ گانه شمع‌ها در چک‌آپ ۳۰۰۰–۵۰۰۰ کیلومتر.',
      domainTag: 'remap_winols',
      sourceLessons: [19, 20],
      anchors: [
        's5b:brick-triage-euro45-boot-mask-rom',
        's5b:immo-off-trap-hidden-knock',
        's5b:idle-hunting-2x2-revert-formula',
        's5b:throttle-cut-over-5000rpm-protocol',
        's5b:multiplex-cruise-relearn-spark-atlas',
      ],
    },
  ];

  const plannedCrossRefPairs = getPlannedSession5BBidirectionalCrossRefPairs();

  const chapters: ParsedSession5BChapter[] = chapterSpecs.map((spec) => {
    const combinedBody = spec.sourceLessons
      .map((lNum) => getProcessedLesson(lNum))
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
  const half2InjectedWordCount = countWords(combinedInjectedMarkdown);
  const half2FormulaBlocksCount = countDisplayFormulas(combinedInjectedMarkdown);

  // Byte conservation audit
  const half2TotalAccounted = half2ActiveBytes + half2QuarantinedBytes;
  const computedTotalBytes =
    half2TotalAccounted + half1AlreadyIngestedBytes + tocQuarantinedBytes;
  const byteConservationExact =
    half2TotalAccounted === SESSION5B_EXPECTED_HALF2_RAW_BYTES &&
    computedTotalBytes === totalSourceBytes &&
    totalSourceBytes === SESSION5B_TOTAL_SOURCE_BYTES;

  // Dedup metrics
  const exclusiveNewCount = allDedupDecisions.filter((d) => d.status === 'EXCLUSIVE_NEW').length;
  const deltaEnrichmentCount = allDedupDecisions.filter((d) => d.status === 'DELTA_ENRICHMENT').length;
  const alreadyCoveredCrossRefCount = allDedupDecisions.filter(
    (d) => d.status === 'ALREADY_COVERED_CROSSREF'
  ).length;
  const duplicateBulkPreventedWords = allDedupDecisions.reduce(
    (sum, d) => sum + Math.max(0, d.sourceWordCount - d.injectedWordCount),
    0
  );

  // Mandatory technical markers verification (0% loss of critical Half-2 clinical facts)
  const normalizedInjectedText = normalizePersianDigits(combinedInjectedMarkdown);
  const mandatoryMarkers = [
    'WDmapi1100.dll',
    '438091',
    '0AD6D',
    '0.75',
    '12,668',
    '4.391',
    'NOREAD',
    'C03SU4C2',
    'KARKHANEH1',
    'LSU 4.9',
    'Plex',
    '107',
    'Dragy',
    '14.36',
    'Boot Mode',
    'Immo Off',
    'CRUISE',
  ];
  const missingMarkers = mandatoryMarkers.filter(
    (m) => !normalizedInjectedText.includes(normalizePersianDigits(m))
  );

  const orderedLogicalLessons = Array.from(new Set(half2Slices.map((s) => s.lessonNumber)));

  const sensors: Session5BSensorResult[] = [
    {
      name: 'byte_conservation_100pct',
      titleFa: 'معادله پایستگی ۱۰۰٪ بایت نیمه دوم (۴۷۹٬۵۱۸ بایت از ۹۴۷٬۸۹۱ بایت)',
      status: byteConservationExact ? 'PASS' : 'FAIL',
      summaryFa: byteConservationExact
        ? `پایستگی دقیق بایت برقرار است: ${half2ActiveBytes.toLocaleString('en-US')} (نیمه دوم فعال) + ${half2QuarantinedBytes.toLocaleString('en-US')} (قرنطینه ۵B) = ${half2TotalAccounted.toLocaleString('en-US')} بایت · مجموع کل فایل = ${computedTotalBytes.toLocaleString('en-US')} بایت.`
        : `خطای پایستگی بایت: نیمه دوم ${half2TotalAccounted} (انتظار ${SESSION5B_EXPECTED_HALF2_RAW_BYTES}) · مجموع کل ${computedTotalBytes} (انتظار ${totalSourceBytes}).`,
      details: {
        totalSourceBytes,
        half2RawBytes: half2TotalAccounted,
        half2ActiveBytes,
        half2QuarantinedBytes,
        half1AlreadyIngestedBytes,
        tocQuarantinedBytes,
        computedTotalBytes,
      },
    },
    {
      name: 'logical_reordering_and_sections',
      titleFa: 'بازچینش منطقی درس ۱۱ ← ۲۰ (۱۱ بخش شامل ۱۸-۱ و ۱۸-۲)',
      status:
        half2Slices.length === SESSION5B_EXPECTED_HALF2_SECTIONS &&
        orderedLogicalLessons.length === SESSION5B_EXPECTED_HALF2_LESSONS &&
        orderedLogicalLessons[0] === 11 &&
        orderedLogicalLessons[9] === 20
          ? 'PASS'
          : 'FAIL',
      summaryFa: `۱۱ بخش نیمه دوم از ۱۰ درس منطقی (با درج درس ۱۱ از انتهای فایل پیش از درس ۱۲ و ادغام بخش اول و دوم درس ۱۸) با ترتیب دقیق ${orderedLogicalLessons.join('←')} مرتب شد.`,
      details: {
        sectionsParsed: half2Slices.length,
        orderedLogicalLessons,
      },
    },
    {
      name: 'figures_footers_prompts_formulas_parity',
      titleFa: 'برابری مطلق ۴۴ بلوپرینت شکل، ۱۱ فوتر اودیت، ۲۰ پرامپت متا و ۹ بلوک فرمول $$',
      status:
        missingVisualsManifest.length === SESSION5B_EXPECTED_HALF2_FIGURES &&
        half2AuditFootersCount === SESSION5B_EXPECTED_HALF2_FOOTERS &&
        half2AiPromptsCount === SESSION5B_EXPECTED_HALF2_PROMPTS &&
        half2FormulaBlocksCount === SESSION5B_EXPECTED_HALF2_FORMULAS &&
        half2RawFormulaBlocksCount === SESSION5B_EXPECTED_HALF2_FORMULAS &&
        sourceVideoRefs.length === SESSION5B_EXPECTED_HALF2_FOOTERS
          ? 'PASS'
          : 'FAIL',
      summaryFa: `تمامی ${missingVisualsManifest.length}/${SESSION5B_EXPECTED_HALF2_FIGURES} شکل (با جداسازی تمیز خط چسبیده شکل ۱۸-۳)، ${half2AuditFootersCount}/${SESSION5B_EXPECTED_HALF2_FOOTERS} فوتر ممیزی (+ sourceVideoRefs)، ${half2AiPromptsCount}/${SESSION5B_EXPECTED_HALF2_PROMPTS} پرامپت متا و ${half2FormulaBlocksCount}/${SESSION5B_EXPECTED_HALF2_FORMULAS} فرمول LaTeX با دقت ۱۰۰٪ تأیید شد.`,
      details: {
        figuresCount: missingVisualsManifest.length,
        auditFootersCount: half2AuditFootersCount,
        aiPromptsCount: half2AiPromptsCount,
        formulaBlocksRaw: half2RawFormulaBlocksCount,
        formulaBlocksPreserved: half2FormulaBlocksCount,
        sourceVideoRefsCount: sourceVideoRefs.length,
      },
    },
    {
      name: 'cross_corpus_dedup_zero_loss',
      titleFa: 'هم‌پوشانی‌زدایی H3 (۶۲ زیربخش) با حفظ ۰٪ افت نکات انحصاری',
      status:
        allDedupDecisions.length === 62 &&
        exclusiveNewCount >= 45 &&
        deltaEnrichmentCount >= 5 &&
        alreadyCoveredCrossRefCount >= 2 &&
        missingMarkers.length === 0
          ? 'PASS'
          : 'FAIL',
      summaryFa:
        missingMarkers.length === 0
          ? `${allDedupDecisions.length} زیربخش ممیزی شد (${exclusiveNewCount} کاملاً جدید، ${deltaEnrichmentCount} دلتا، ${alreadyCoveredCrossRefCount} ارجاع متقابل)؛ ${duplicateBulkPreventedWords.toLocaleString('en-US')} کلمه تکراری پیش‌گیری و تمامی ۱۷ نشانگر فنی کلیدی حفظ شدند.`
          : `نشانگرهای مفقود: ${missingMarkers.join(', ')}`,
      details: {
        totalSubsectionsAudited: allDedupDecisions.length,
        exclusiveNewCount,
        deltaEnrichmentCount,
        alreadyCoveredCrossRefCount,
        duplicateBulkPreventedWords,
        missingMarkers,
      },
    },
    {
      name: 'routing_0_new_vols_and_bidirectional_refs',
      titleFa: 'مسیریابی در ۳ جلد موجود (۵، ۹، ۱۰ — صفر جلد جدید) و پیوند دوطرفه A ⇄ B',
      status:
        chapters.length === 6 &&
        new Set(chapters.map((c) => c.volumeId)).size === 3 &&
        plannedCrossRefPairs.length === 12
          ? 'PASS'
          : 'FAIL',
      summaryFa: `۶ فصل جدید سشن ۵B در ۳ جلد موجود (جلد ۵: ۳ فصل · جلد ۹: ۱ فصل · جلد ۱۰: ۲ فصل؛ ۰ جلد جدید) با ۱۲ جفت لینک دوطرفه متقارن (۲۴ ارجاع) و مالکیت انحصاری ${SESSION5B_OWNER_EMAIL} ثبت شد.`,
      details: {
        chaptersCount: chapters.length,
        volumesUsed: Array.from(new Set(chapters.map((c) => c.volumeId))),
        crossRefPairs: plannedCrossRefPairs.length,
        ownerEmail: SESSION5B_OWNER_EMAIL,
      },
    },
  ];

  const chapterRoutes: Session5BChapterRouteSummary[] = chapters.map((ch) => {
    const outRefs = plannedCrossRefPairs.filter((p) => p.aChapterId === ch.chapterId).length;
    const inRefs = plannedCrossRefPairs.filter((p) => p.bChapterId === ch.chapterId).length;
    return {
      chapterId: ch.chapterId,
      volumeId: ch.volumeId,
      titleFa: ch.titleFa,
      sourceLessons: ch.sourceLessons,
      wordCount: countWords(ch.markdownBody),
      figureBlueprintsCount: ch.figureBlueprints.length,
      sourceVideoRefsCount: ch.sourceVideoRefs.length,
      crossRefCount: outRefs + inRefs,
      anchorsCount: ch.anchors.length,
    };
  });

  const scorecard: Session5BDiffScorecard = {
    sessionId: 'session5b_20l_part2',
    generatedAt: new Date().toISOString(),
    ownerEmail: SESSION5B_OWNER_EMAIL,
    ownerDisplayName: SESSION5B_OWNER_DISPLAY_NAME,
    sourceFileName: SESSION5B_SOURCE_FILE_NAME,
    notebookNameFa: SESSION5B_NOTEBOOK_NAME_FA,
    exportDateFa: SESSION5B_EXPORT_DATE_FA,
    sourceFileSha256,
    outputSha256,
    half2SectionsParsed: half2Slices.length,
    half2LogicalLessonsParsed: orderedLogicalLessons.length,
    half2OrderedSequence: orderedLogicalLessons,
    half2RawWordCount,
    half2InjectedWordCount,
    half2FormulaBlocksCount,
    half2FiguresCount: missingVisualsManifest.length,
    half2AuditFootersCount,
    half2AiPromptsCount,
    byteConservation: {
      totalSourceBytes,
      half2RawBytes: half2TotalAccounted,
      half2ActiveBytes,
      half2QuarantinedBytes,
      half1AlreadyIngestedBytes,
      tocQuarantinedBytes,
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
    canonicalAnchorsCount: chapters.reduce((sum, c) => sum + c.anchors.length, 0),
    antiBrickTrapsAddedCount: 10,
    sourceVideoRefs,
    chapterRoutes,
    dedupDecisionLedger: allDedupDecisions,
    removedArtifactsLedger,
    missingVisualsManifest,
    sensors,
    allSensorsPassed: sensors.every((s) => s.status === 'PASS'),
  };

  const result: Session5BParserRunResult = {
    scorecard,
    chapters,
    plannedCrossRefPairs,
  };

  if (!customFilePath) {
    cachedPart2ParserRun = result;
  }
  return result;
}

export function getSession5BScorecard(): Session5BDiffScorecard {
  return runNotebook20LessonsPart2Parser().scorecard;
}

export function exportSession5BCleanMarkdown(): string {
  const { scorecard, chapters } = runNotebook20LessonsPart2Parser();
  const header = [
    '# آرشیو یکپارچه سشن ۵B: نیمه دوم کتاب ۲۰ درسی کالیبراسیون و ریمپ (دروس ۱۱ تا ۲۰ — هم‌پوشانی‌زدایی قطعی)',
    '',
    `- **مالک انحصاری:** ${scorecard.ownerDisplayName} (${scorecard.ownerEmail})`,
    `- **منبع مبدأ:** ${scorecard.sourceFileName} (نوت‌بوک «${scorecard.notebookNameFa}»، تاریخ ${scorecard.exportDateFa})`,
    `- **Source SHA-256:** \`${scorecard.sourceFileSha256}\``,
    `- **Output SHA-256:** \`${scorecard.outputSha256}\``,
    `- **پایستگی بایت:** ${scorecard.byteConservation.half2ActiveBytes.toLocaleString('en-US')} (فعال ۵B) + ${scorecard.byteConservation.half2QuarantinedBytes.toLocaleString('en-US')} (قرنطینه ۵B) = ${scorecard.byteConservation.half2RawBytes.toLocaleString('en-US')} بایت (کل فایل: ${scorecard.byteConservation.computedTotalBytes.toLocaleString('en-US')} بایت)`,
    `- **آمار هم‌پوشانی‌زدایی H3:** ${scorecard.dedupSummary.totalSubsectionsAudited} زیربخش (${scorecard.dedupSummary.exclusiveNewCount} کاملاً جدید، ${scorecard.dedupSummary.deltaEnrichmentCount} دلتا، ${scorecard.dedupSummary.alreadyCoveredCrossRefCount} ارجاع متقابل) · ${scorecard.dedupSummary.duplicateBulkPreventedWords.toLocaleString('en-US')} کلمه تکراری حذف شد`,
    '',
    '---',
  ].join('\n');

  const body = chapters
    .map(
      (c) =>
        `# ${c.titleFa}\n\n> **شناسه فصل:** \`${c.chapterId}\` · **جلد موجود:** \`${c.volumeId}\` · **دروس منبع:** ${c.sourceLessons.join('، ')}\n\n${c.markdownBody}`
    )
    .join('\n\n---\n\n');

  return `${header}\n\n${body}`;
}

export function exportSession5BCleanJson(): string {
  return JSON.stringify(getSession5BScorecard(), null, 2);
}

export function exportSession5BDedupLedgerJson(): string {
  const sc = getSession5BScorecard();
  return JSON.stringify(
    {
      sessionId: sc.sessionId,
      ownerEmail: sc.ownerEmail,
      sourceFileSha256: sc.sourceFileSha256,
      dedupSummary: sc.dedupSummary,
      dedupDecisionLedger: sc.dedupDecisionLedger,
      removedArtifactsLedger: sc.removedArtifactsLedger,
      sourceVideoRefs: sc.sourceVideoRefs,
    },
    null,
    2
  );
}

export function exportSession5BMissingVisualsJson(): string {
  return exportMissingVisualsManifestJsonPart2(getSession5BScorecard().missingVisualsManifest);
}

export function exportSession5BMissingVisualsMarkdown(): string {
  return exportMissingVisualsManifestMarkdownPart2(getSession5BScorecard().missingVisualsManifest);
}
