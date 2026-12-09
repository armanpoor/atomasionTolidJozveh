/**
 * Deterministic Block / H3-Level Cross-Corpus Deduplication Engine (Session 5A).
 *
 * Audits every numbered H3 subsection (`۱-۱` .. `۱۰-۶`, 56 subsections total) across
 * Lessons 1–10 against the existing official encyclopedia volumes (Vols 1–10) and classifies
 * each subsection deterministically into:
 *   - `EXCLUSIVE_NEW`            (100% full zero-loss injection)
 *   - `DELTA_ENRICHMENT`         (extracts strictly new delta: formulas, tables, clinical rules,
 *                                 exclusive warnings & figure blueprints + Cross-Reference card;
 *                                 drops duplicate textbook bulk)
 *   - `ALREADY_COVERED_CROSSREF` (does NOT re-insert duplicate prose into the book; records exact
 *                                 existing volume/chapter/anchor in DedupDecisionLedger and emits
 *                                 only a compact Cross-Reference pointer + figure blueprint card)
 *
 * Zero LLM tokens · 100% computational determinism.
 */

import {
  VOL_01_ENGINE_MECHANICS_ID,
  VOL_02_ELECTRICAL_MULTIPLEX_ID,
  VOL_03_DIAGNOSTICS_DTC_ID,
  VOL_04_ECU_FUNDAMENTALS_ID,
  VOL_05_ADVANCED_REMAP_ID,
  VOL_09_DYNO_TOOLS_ID,
  VOL_10_REMAP_WINOLS_ID,
  type DedupDecisionEntry,
  type DedupDecisionStatus,
} from '../masterEncyclopedia/notebook20LessonsPart1Shared.ts';
import {
  CH_S5A_ECU_BINARY_HEX_ENDIAN_ID,
  CH_S5A_MECHANICAL_FUEL_BASEMAP_ID,
  CH_S5A_PHILOSOPHY_STAGES_ID,
  CH_S5A_STATIC_CHECKLIST_MUX_IMMO_ID,
  CH_S5A_TORQUE_KNOCK_PLUGS_ID,
} from '../masterEncyclopedia/notebook20LessonsPart1Shared.ts';

export interface DedupRuleSpec {
  status: DedupDecisionStatus;
  existingCoveredVolumeId: string | null;
  existingCoveredChapterId: string | null;
  existingCoveredAnchorId: string | null;
  existingCoveredTitleFa: string | null;
  rationaleFa: string;
  preservedExclusiveHighlightsFa: string[];
  /**
   * For `DELTA_ENRICHMENT`, paragraphs matching any of these regexes (plus any display formula `$$`,
   * markdown table, figure blueprint `🖼️`, or safety/golden-tip callout `⚠️`/`💡`) are preserved verbatim.
   */
  deltaKeepPatterns?: RegExp[];
}

const PERSIAN_TO_LATIN_DIGITS: Record<string, string> = {
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9',
};

export function normalizePersianDigits(input: string): string {
  return input.replace(/[۰-۹]/g, (d) => PERSIAN_TO_LATIN_DIGITS[d] || d);
}

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/**
 * Canonical rule matrix for every subsection that overlaps with existing encyclopedia chapters.
 * All other subsections in Lessons 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 default to `EXCLUSIVE_NEW` (100% zero-loss).
 */
const SUBSECTION_DEDUP_RULES: Record<string, DedupRuleSpec> = {
  // Lesson 2: 2-2 general Flash/EEPROM board overview overlaps Vol 4 ch-1 & ch-prog-l01 -> keep delta
  '2-2': {
    status: 'DELTA_ENRICHMENT',
    existingCoveredVolumeId: VOL_04_ECU_FUNDAMENTALS_ID,
    existingCoveredChapterId: 'vol-ref-04-ecu-fundamentals-ch-1',
    existingCoveredAnchorId: 'ecu:flash-eeprom-architecture',
    existingCoveredTitleFa: 'ساختار حافظه‌های Flash/EEPROM و درس ۱ پروگرامرها (جلد ۴ و ۱۰)',
    rationaleFa:
      'کلیات معرفی حافظه‌های Flash/EEPROM و پین‌اوت در جلد ۴ و فصل پروگرامرها ثبت شده است؛ صرفاً دلتای تعامل پردازنده با دامپ کالیبراسیون، تفکیک ایموبلایزر/ایپرام در ریمپ و نکات عملی کارگاهی استخراج شد.',
    preservedExclusiveHighlightsFa: [
      'تفکیک نقش پردازنده، EEPROM و Flash در عملیات ریمپ نرم‌افزاری',
      'هشدارهای ایمنی دستکاری ایپرام و ایموبلایزر هنگام خوانش دامپ',
      'بلوپرینت تصویری کالبدشکافی برد ECU (شکل ۲-۲)',
    ],
    deltaKeepPatterns: [
      /پردازنده|میکروکنترلر|CPU|TriCore|ST10/i,
      /EEPROM|ایپرام|ایموبلایزر|کد سوئیچ/i,
      /Flash|فلش|کالیبراسیون|نقشه|Map|دامپ/i,
      /⚠️|💡|هشدار|نکته طلایی/i,
    ],
  },

  // Lesson 3: 3-3 AFR/Lambda basics overlap Vol 1 ch-comb-01-wot-afr-lambda-flame & Vol 9 vol9_f10..f13
  '3-3': {
    status: 'DELTA_ENRICHMENT',
    existingCoveredVolumeId: VOL_01_ENGINE_MECHANICS_ID,
    existingCoveredChapterId: 'ch-comb-01-wot-afr-lambda-flame',
    existingCoveredAnchorId: 'comb:wot-afr-lambda',
    existingCoveredTitleFa: 'مهندسی AFR، لاندا و سرعت شعله در WOT (جلد ۱) و فرمول‌های جلد ۹ (vol9_f10..f13)',
    rationaleFa:
      'مبانی نسبت استوکیومتری ۱۴.۷:۱ و لاندا قبلاً در جلد ۱ (ch-comb-01-wot-afr-lambda-flame) و جلد ۹ پوشش کامل دارند؛ صرفاً فرمول‌های عددی، جدول مرجع کارگاهی و هشدارهای استراتژی کالیبراسیون سوخت حفظ شد.',
    preservedExclusiveHighlightsFa: [
      'فرمول‌های محاسباتی AFR و ضریب لاندا ($$)',
      'جداول عددی پنجره‌های ریمپ سوخت (Closed-Loop / Open-Loop / WOT)',
      'نکات عملی و بلوپرینت تصویری شکل ۳-۳',
    ],
    deltaKeepPatterns: [
      /14\.7|۱۴٫۷|12\.5|۱۲٫۵|13\.0|λ|lambda/i,
      /Closed-Loop|Open-Loop|WOT|Power Enrichment|خنک‌کاری|غنی/i,
      /⚠️|💡|هشدار|نکته طلایی|مثال عددی/i,
    ],
  },

  // Lesson 4: 4-4 Basic knock causes already covered in Vol 1 ch-3 & Vol 5 ch-adv-03-knock-lspi-draper
  '4-4': {
    status: 'DELTA_ENRICHMENT',
    existingCoveredVolumeId: VOL_05_ADVANCED_REMAP_ID,
    existingCoveredChapterId: 'ch-adv-03-knock-lspi-draper',
    existingCoveredAnchorId: 'adv:knock-lspi-draper',
    existingCoveredTitleFa: 'تحلیل ناک، LSPI و معادله دریپر (جلد ۵) و مبانی ناک (جلد ۱ فصل ۳)',
    rationaleFa:
      'مبانی فیزیکی ناک و عوامل ایجاد آن در جلد ۱ (فصل ۳) و جلد ۵ (ch-adv-03-knock-lspi-draper) با عمق کامل موجود است؛ در اینجا صرفاً دلتای کارگاهی «خطر فایل‌های آماده کپی‌شده»، عوامل چهارگانه کاربردی و هشدارهای تخریب پیستون حفظ شد.',
    preservedExclusiveHighlightsFa: [
      'هشدار کلینیکی خطر فایل‌های آماده و کپی‌شده (Ready-Made Files)',
      'خلاصه عوامل چهارگانه ناک در بنزین ایران و اثر آن بر آوانس',
      'بلوپرینت تصویری شکل ۴-۴',
    ],
    deltaKeepPatterns: [
      /فایل.{0,15}آماده|کپی|بنزین ایران|اکتان/i,
      /عوامل چهارگانه|چهار عامل|سنسور ناک|ریتارد/i,
      /⚠️|💡|هشدار|نکته طلایی/i,
    ],
  },

  // Lesson 6: 6-3 Bosch family already deeply covered in ch-nb5-bosch-27pt-reference & ch-ecu14-l04/l05
  '6-3': {
    status: 'ALREADY_COVERED_CROSSREF',
    existingCoveredVolumeId: VOL_04_ECU_FUNDAMENTALS_ID,
    existingCoveredChapterId: 'ch-nb5-bosch-27pt-reference',
    existingCoveredAnchorId: 'nb5:bosch-me744-me749-me17',
    existingCoveredTitleFa: 'مرجع ۲۷بندی ایسیوهای بوش (جلد ۴: ch-nb5-bosch-27pt-reference و ch-ecu14-l04/l05)',
    rationaleFa:
      'معرفی کامل خانواده بوش ME7.4.4، ME7.4.5، ME7.4.9، ME17.9.71 و M7.9.7 با جزئیات بسیار عمیق‌تر در «مرجع ۲۷بندی بوش» و تاریخچه ۱۴ درسی (جلد ۴) ثبت شده است؛ برای جلوگیری از تکرار و تورم جلد ۴، بدنه تکراری حذف و ارجاع متقابل دقیق درج شد.',
    preservedExclusiveHighlightsFa: [
      'جلوگیری از درج مجدد مشخصات تکراری ME7.4.4 / ME7.4.9 / ME17 در جلد ۴',
      'ارجاع مستقیم به مرجع ۲۷بندی بوش و حفظ ردیابی شکل ۶-۳ در مانیفست تصاویر',
    ],
  },

  // Lesson 6: 6-4 Siemens 18 families & Delphi overlap ch-siemens-hw-evolution & ch-remap-24-siemens-iran-matrix
  '6-4': {
    status: 'DELTA_ENRICHMENT',
    existingCoveredVolumeId: VOL_04_ECU_FUNDAMENTALS_ID,
    existingCoveredChapterId: 'ch-siemens-hw-evolution',
    existingCoveredAnchorId: 'siemens:hw-evolution-matrix',
    existingCoveredTitleFa: 'تکامل سخت‌افزار زیمنس (جلد ۴) و ماتریس ۲۰ ساله زیمنس ایران (جلد ۱۰: ch-remap-24-siemens-iran-matrix)',
    rationaleFa:
      'خانواده ۱۸گانه زیمنس و دلفی در جلد ۴ (ch-siemens-hw-evolution، ch-ecu14-l09/l10) و جلد ۱۰ (ch-remap-24-siemens-iran-matrix) ثبت شده‌اند؛ صرفاً دلتای انحصاری شامل «قانون طلایی ممنوعیت انتقال فایل بین دو خودروی ال۹۰ (K4M/EMS3132)»، هشدار ممنوعیت انتخاب دستی زیمنس CCX، و نکته الگوریتمی WinOLS حفظ شد.',
    preservedExclusiveHighlightsFa: [
      'قانون طلایی ممنوعیت انتقال فایل دامپ بین دو خودروی ال۹۰ / ساندرو (Siemens K4M / EMS3132)',
      'هشدار ممنوعیت انتخاب دستی زیمنس دوگانه‌سوز CCX',
      'دلتای تشخیص لیبل SIM2K-242 / Delphi و اصل الگوریتمی WinOLS + شکل ۶-۴',
    ],
    deltaKeepPatterns: [
      /K4M|EMS3132|ال۹۰|تندر ۹۰|ساندرو/i,
      /ممنوعیت انتقال فایل|ممنوعیت اکید انتخاب دستی|CCX/i,
      /SIM2K-242|WinOLS|الگوریتمی/i,
      /⚠️|💡/i,
    ],
  },

  // Lesson 7: 7-1 Sagem/Valeo already completely covered in ch-s4-sagem-valeo-sl96-v46
  '7-1': {
    status: 'ALREADY_COVERED_CROSSREF',
    existingCoveredVolumeId: VOL_04_ECU_FUNDAMENTALS_ID,
    existingCoveredChapterId: 'ch-s4-sagem-valeo-sl96-v46',
    existingCoveredAnchorId: 's4:sagem-valeo-sl96-v46',
    existingCoveredTitleFa: 'مرجع جامع خانواده ساژم و والئو از SL96 تا V46.11 (جلد ۴: ch-s4-sagem-valeo-sl96-v46)',
    rationaleFa:
      'تمامی نسل‌های ساژم S2000/SL96/PL4 و والئو J34/J35/V46 با جزئیات آی‌سی و ترفندهای مداری در فصل جامع سشن ۴ (جلد ۴) ثبت شده‌اند؛ بدنه تکراری حذف و ارجاع متقابل دقیق ثبت شد.',
    preservedExclusiveHighlightsFa: [
      'جلوگیری از تکرار خانواده ساژم و والئو در جلد ۴',
      'ارجاع مستقیم به فصل ch-s4-sagem-valeo-sl96-v46 و حفظ ردیابی شکل ۷-۱',
    ],
  },

  // Lesson 7: 7-2 Domestic/Asian ECUs overlap ch-ecu14-l07 & ch-s4-iran-china-4phase-timeline -> keep S100/EasyU/S2/MAW delta
  '7-2': {
    status: 'DELTA_ENRICHMENT',
    existingCoveredVolumeId: VOL_04_ECU_FUNDAMENTALS_ID,
    existingCoveredChapterId: 'ch-ecu14-l07',
    existingCoveredAnchorId: 'ecu14:domestic-asian-ecus',
    existingCoveredTitleFa: 'درس ۷ و ۸ تاریخچه ۱۴ درسی و تایم‌لاین ۴ فاز سشن ۴ (جلد ۴: ch-ecu14-l07 / ch-s4-iran-china-4phase-timeline)',
    rationaleFa:
      'کلیات ایسیوهای بومی و آسیایی در سشن ۲ و ۴ وجود دارد؛ در اینجا صرفاً دلتای عملیاتی کارگاهی شامل شرط کد EM100 و حساسیت جرقه‌زنی غرب استیل MAW، ترفند انتخاب دستی S100 کددار از پشت لیبل، و تفکیک عملیاتی EasyU / EF S2 Petrol / LZNF استخراج شد.',
    preservedExclusiveHighlightsFa: [
      'هشدار حساسیت مدار جرقه‌زنی و شرط کد EM100 در غرب استیل MAW',
      'روش عملی انتخاب دستی S100 کددار از روی برچسب پشت ایسیو و S100 TU5i',
      'دلتای عملیاتی EasyU / EasyU2.0 و EF S2 Petrol + شکل ۷-۲',
    ],
    deltaKeepPatterns: [
      /MAW|EM100|غرب استیل/i,
      /S100|پشت لیبل|TU5i/i,
      /EasyU|EF S2 Petrol|LZNF/i,
      /⚠️|💡/i,
    ],
  },

  // Lesson 7: 7-3 New-gen Iran ECUs overlap ch-s4-workshop-winols-10lessons -> keep exclusive 3-way AECS Dena+ Turbo split!
  '7-3': {
    status: 'DELTA_ENRICHMENT',
    existingCoveredVolumeId: VOL_05_ADVANCED_REMAP_ID,
    existingCoveredChapterId: 'ch-s4-workshop-winols-10lessons',
    existingCoveredAnchorId: 's4:aecs-ezam-saga',
    existingCoveredTitleFa: 'کتابچه ریمپ کارگاهی سشن ۴ (جلد ۵: ch-s4-workshop-winols-10lessons) و درس ۸ تاریخچه (جلد ۴)',
    rationaleFa:
      'کدهای کالیبراسیون AECS/عظام/ساغا در سشن ۴ ثبت شده‌اند؛ در اینجا دلتای حیاتی و انحصاری «تفکیک سه‌گانه AECS دنا پلاس توربو (دستی MT، اتوماتیک دارای پمپ خلاء AT-Vacuum و اتوماتیک بدون پمپ خلاء)» همراه با هشدار ضد-بریک، AECS FCCO4 و FC50 MA استخراج شد.',
    preservedExclusiveHighlightsFa: [
      'تفکیک سه‌گانه انحصاری AECS دنا پلاس توربو: MT / AT دارای پمپ خلاء / AT بدون پمپ خلاء',
      'هشدار ضد-بریک ممنوعیت جابه‌جایی فایل بین سه نسخه دنا پلاس توربو',
      'دلتای AECS FCCO4 (تارا/۲۰۷ اتومات)، FC50 MA (XU7P) و IPCO I16 + شکل ۷-۳',
    ],
    deltaKeepPatterns: [
      /AECS|پمپ خلاء|Vacuum Pump|دنا پلاس توربو|FCCO4|FC50 MA/i,
      /IPCO I16|ساغا|Kesens Turbo|M15TC/i,
      /⚠️|💡/i,
    ],
  },

  // Lesson 7: 7-4 5 programming methods already covered in Vol 4 ch-prog-l03 & ch-prog-l04
  '7-4': {
    status: 'ALREADY_COVERED_CROSSREF',
    existingCoveredVolumeId: VOL_04_ECU_FUNDAMENTALS_ID,
    existingCoveredChapterId: 'ch-prog-l03',
    existingCoveredAnchorId: 'prog:obd-bench-boot-jtag-gpt',
    existingCoveredTitleFa: 'روش‌های پنج‌گانه دسترسی پروگرامرها: OBD / Bench / Boot / GPT / JTAG (جلد ۴: ch-prog-l03 و ch-prog-l04)',
    rationaleFa:
      'پروتکل‌های پنج‌گانه برنامه‌ریزی (OBD، Bench، K-TAG/Boot، GPT و JTAG) و معرفی پروگرامرها قبلاً با جزئیات کامل در جلد ۴ (فصول ch-prog-l03 و ch-prog-l04) ثبت شده‌اند؛ برای جلوگیری از تکرار، بدنه حذف و ارجاع متقابل دقیق ثبت شد.',
    preservedExclusiveHighlightsFa: [
      'جلوگیری از درج مجدد توضیحات تکراری OBD/Bench/Boot/GPT/JTAG در جلد ۴',
      'ارجاع متقابل به ch-prog-l03 و ch-prog-l04 در جلد ۴ و حفظ ردیابی شکل ۷-۴',
    ],
  },
};

export interface ParsedH3Block {
  sectionCode: string; // normalized Latin e.g. '1-1', '6-4'
  rawHeadingLine: string;
  sectionTitleFa: string;
  bodyLines: string[];
}

export interface DedupLessonResult {
  lessonNumber: number;
  dedupedMarkdown: string;
  decisions: DedupDecisionEntry[];
  sourceWordsTotal: number;
  injectedWordsTotal: number;
}

/**
 * Splits a normalized lesson markdown string into intro lines + numbered H3 subsections.
 */
export function splitLessonIntoH3Blocks(lessonMarkdown: string): {
  introLines: string[];
  h3Blocks: ParsedH3Block[];
} {
  const lines = lessonMarkdown.split('\n');
  const introLines: string[] = [];
  const h3Blocks: ParsedH3Block[] = [];
  let current: ParsedH3Block | null = null;

  for (const line of lines) {
    const h3Match = line.match(/^###\s+([۰-۹0-9]+[-–][۰-۹0-9]+)\.?\s*(.*)$/);
    if (h3Match) {
      if (current) h3Blocks.push(current);
      const sectionCode = normalizePersianDigits(h3Match[1]).replace('–', '-');
      current = {
        sectionCode,
        rawHeadingLine: line,
        sectionTitleFa: h3Match[2].trim(),
        bodyLines: [],
      };
    } else if (current) {
      current.bodyLines.push(line);
    } else {
      introLines.push(line);
    }
  }
  if (current) h3Blocks.push(current);
  return { introLines, h3Blocks };
}

/**
 * Extracts strictly non-duplicate delta blocks from a `DELTA_ENRICHMENT` subsection:
 * Always preserves:
 *   - Display formulas (`$$ ... $$`)
 *   - Markdown tables (`| ... |`)
 *   - Figure blueprint tags (`🖼️ **[شکل ...]**`)
 *   - Clinical warnings & golden tips (`⚠️`, `💡`)
 *   - Any paragraph/list item matching the subsection's `deltaKeepPatterns`
 * Plus appends a clear Cross-Reference box pointing to the already-covered official chapter.
 */
function extractDeltaMarkdown(
  block: ParsedH3Block,
  rule: DedupRuleSpec,
  sessionLabelFa = 'سشن ۵A'
): string {
  const lines = block.bodyLines;
  const keptBlocks: string[] = [];
  let inFormula = false;
  let formulaBuffer: string[] = [];
  let tableBuffer: string[] = [];

  const flushTable = () => {
    if (tableBuffer.length > 0) {
      keptBlocks.push(tableBuffer.join('\n'));
      tableBuffer = [];
    }
  };

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const trimmed = line.trim();

    // Display math block `$$ ... $$`
    if (trimmed.startsWith('$$')) {
      flushTable();
      if (trimmed.length > 2 && trimmed.endsWith('$$')) {
        keptBlocks.push(line);
      } else if (!inFormula) {
        inFormula = true;
        formulaBuffer = [line];
      } else {
        formulaBuffer.push(line);
        keptBlocks.push(formulaBuffer.join('\n'));
        formulaBuffer = [];
        inFormula = false;
      }
      continue;
    }
    if (inFormula) {
      formulaBuffer.push(line);
      continue;
    }

    // Markdown tables
    if (/^\|.*\|$/.test(trimmed)) {
      tableBuffer.push(line);
      continue;
    } else if (tableBuffer.length > 0) {
      flushTable();
    }

    if (!trimmed) continue;

    // Always keep Figure Blueprint tags
    if (trimmed.includes('🖼️')) {
      keptBlocks.push(line);
      continue;
    }

    // Keep safety callouts, golden tips, or lines matching exclusive delta patterns
    const matchesPattern =
      (rule.deltaKeepPatterns || []).some((rx) => rx.test(trimmed)) ||
      trimmed.startsWith('**⚠️') ||
      trimmed.startsWith('**💡');

    if (matchesPattern) {
      keptBlocks.push(line);
    }
  }

  flushTable();
  if (formulaBuffer.length > 0) {
    keptBlocks.push(formulaBuffer.join('\n'));
  }

  // Ensure every preserved bullet group has clean paragraph spacing
  const deltaIntro = `> **دلتای انحصاری ${sessionLabelFa} (بدون تکرار بدنه پیشین):** بدنه پایه این مبحث پیش‌تر در **${rule.existingCoveredTitleFa}** ثبت شده است؛ در ادامه صرفاً جزئیات، هشدارها، اعداد و تفکیک‌های جدید و غیرتکراری استخراج‌شده ارائه می‌شود.`;

  const crossRefFooter = `> **ارجاع متقابل (Cross-Reference):** برای مطالعه بدنه مرجع کامل، به فصل \`${rule.existingCoveredChapterId}\` در جلد \`${rule.existingCoveredVolumeId}\` مراجعه کنید.`;

  return [
    block.rawHeadingLine,
    '',
    deltaIntro,
    '',
    ...keptBlocks.flatMap((b) => [b, '']),
    crossRefFooter,
  ].join('\n');
}

/**
 * Builds a compact, non-duplicate Cross-Reference block for `ALREADY_COVERED_CROSSREF` subsections
 * (keeping any figure blueprint tag so the visual manifest & renderer stay 100% aligned, without
 * copying any duplicate body prose into the target volume).
 */
function buildAlreadyCoveredCrossRefBlock(
  block: ParsedH3Block,
  rule: DedupRuleSpec,
  sessionLabelFa = 'سشن ۵A'
): string {
  const figureTags = block.bodyLines.filter((l) => l.includes('🖼️'));
  const lines: string[] = [
    block.rawHeadingLine,
    '',
    `> **پوشش کامل در کتابخانه مرجع (بدون درج تکراری · Cross-Reference):** محتوای فنی این زیربخش پیش‌تر با عمق مرجع در **${rule.existingCoveredTitleFa}** (\`${rule.existingCoveredChapterId}\`) ثبت شده است. مطابق قانون طلایی بدون‌تکرار ${sessionLabelFa}، از درج مجدد بدنه تکراری خودداری و ارجاع مستقیم در دفتر ممیزی \`DedupDecisionLedger\` ثبت گردید.`,
  ];
  if (figureTags.length > 0) {
    lines.push('');
    lines.push(...figureTags);
  }
  return lines.join('\n');
}

/**
 * Runs deterministic H3-level cross-corpus deduplication for a single Half-1 lesson.
 */
export function runCrossCorpusDedupForLesson(params: {
  lessonNumber: number;
  lessonMarkdown: string;
  targetVolumeId: string;
  targetChapterId: string;
}): DedupLessonResult {
  const { introLines, h3Blocks } = splitLessonIntoH3Blocks(params.lessonMarkdown);
  const decisions: DedupDecisionEntry[] = [];
  const renderedSections: string[] = [];

  const cleanIntro = introLines.join('\n').trim();
  if (cleanIntro) {
    renderedSections.push(cleanIntro);
  }

  let sourceWordsTotal = countWords(cleanIntro);
  let injectedWordsTotal = countWords(cleanIntro);

  for (const block of h3Blocks) {
    const rawBlockMarkdown = [block.rawHeadingLine, ...block.bodyLines].join('\n').trim();
    const sourceWords = countWords(rawBlockMarkdown);
    sourceWordsTotal += sourceWords;

    const rule = SUBSECTION_DEDUP_RULES[block.sectionCode];

    if (!rule) {
      // EXCLUSIVE_NEW -> 100% full zero-loss injection
      renderedSections.push(rawBlockMarkdown);
      injectedWordsTotal += sourceWords;

      // Also record helpful cross-reference metadata for L1-7 (drivetrain loss -> Vol 9 vol9_l3)
      // and L3-5 (Torque-Based -> Vol 5 ch-nb5-winols-8zones-torque) while keeping status EXCLUSIVE_NEW
      const softRef =
        block.sectionCode === '1-7'
          ? { vol: VOL_09_DYNO_TOOLS_ID, ch: 'vol9_l3', anchor: 'vol9:drivetrain-loss' }
          : block.sectionCode === '3-5'
            ? { vol: VOL_05_ADVANCED_REMAP_ID, ch: 'ch-nb5-winols-8zones-torque', anchor: 'nb5:optimum-torque-limp' }
            : block.sectionCode === '7-5'
              ? { vol: VOL_02_ELECTRICAL_MULTIPLEX_ID, ch: 'ch-net-03-kline-vs-p2p', anchor: 'net:kline-can-uds' }
              : null;

      decisions.push({
        id: `dedup-s5a-${block.sectionCode}`,
        lessonNumber: params.lessonNumber,
        sectionCode: block.sectionCode,
        sectionTitleFa: block.sectionTitleFa,
        status: 'EXCLUSIVE_NEW',
        sourceWordCount: sourceWords,
        injectedWordCount: sourceWords,
        targetVolumeId: params.targetVolumeId,
        targetChapterId: params.targetChapterId,
        existingCoveredVolumeId: softRef ? softRef.vol : null,
        existingCoveredChapterId: softRef ? softRef.ch : null,
        existingCoveredAnchorId: softRef ? softRef.anchor : null,
        rationaleFa:
          'محتوای ۱۰۰٪ جدید و غیرموجود در جلدهای قبلی دایره‌المعارف — با حفظ کامل تمام متن، جداول، فرمول‌ها، چک‌لیست‌ها و مثال‌های عددی (۰٪ افت) تزریق شد.',
        preservedExclusiveHighlightsFa: [
          `تزریق کامل زیربخش ${block.sectionCode} (${block.sectionTitleFa}) بدون هرگونه حذف`,
        ],
      });
      continue;
    }

    if (rule.status === 'DELTA_ENRICHMENT') {
      const deltaMd = extractDeltaMarkdown(block, rule);
      const injectedWords = countWords(deltaMd);
      renderedSections.push(deltaMd);
      injectedWordsTotal += injectedWords;

      decisions.push({
        id: `dedup-s5a-${block.sectionCode}`,
        lessonNumber: params.lessonNumber,
        sectionCode: block.sectionCode,
        sectionTitleFa: block.sectionTitleFa,
        status: 'DELTA_ENRICHMENT',
        sourceWordCount: sourceWords,
        injectedWordCount: injectedWords,
        targetVolumeId: params.targetVolumeId,
        targetChapterId: params.targetChapterId,
        existingCoveredVolumeId: rule.existingCoveredVolumeId,
        existingCoveredChapterId: rule.existingCoveredChapterId,
        existingCoveredAnchorId: rule.existingCoveredAnchorId,
        rationaleFa: rule.rationaleFa,
        preservedExclusiveHighlightsFa: rule.preservedExclusiveHighlightsFa,
      });
      continue;
    }

    // ALREADY_COVERED_CROSSREF -> do not copy duplicate bulk into volume
    const crossRefMd = buildAlreadyCoveredCrossRefBlock(block, rule);
    const injectedWords = countWords(crossRefMd);
    renderedSections.push(crossRefMd);
    injectedWordsTotal += injectedWords;

    decisions.push({
      id: `dedup-s5a-${block.sectionCode}`,
      lessonNumber: params.lessonNumber,
      sectionCode: block.sectionCode,
      sectionTitleFa: block.sectionTitleFa,
      status: 'ALREADY_COVERED_CROSSREF',
      sourceWordCount: sourceWords,
      injectedWordCount: injectedWords,
      targetVolumeId: params.targetVolumeId,
      targetChapterId: params.targetChapterId,
      existingCoveredVolumeId: rule.existingCoveredVolumeId,
      existingCoveredChapterId: rule.existingCoveredChapterId,
      existingCoveredAnchorId: rule.existingCoveredAnchorId,
      rationaleFa: rule.rationaleFa,
      preservedExclusiveHighlightsFa: rule.preservedExclusiveHighlightsFa,
    });
  }

  return {
    lessonNumber: params.lessonNumber,
    dedupedMarkdown: renderedSections.join('\n\n'),
    decisions,
    sourceWordsTotal,
    injectedWordsTotal,
  };
}

// ============================================================================
// SESSION 5B: HALF-2 H3 CROSS-CORPUS DEDUP MATRIX (LESSONS 11 TO 20)
// ============================================================================

const SUBSECTION_DEDUP_RULES_PART2: Record<string, DedupRuleSpec> = {
  // Lesson 11-1 overlaps Vol 4 ch-prog-l01 -> keep exclusive TNM 5000/7000 hardware ports & OBD option warnings
  '11-1': {
    status: 'DELTA_ENRICHMENT',
    existingCoveredVolumeId: VOL_04_ECU_FUNDAMENTALS_ID,
    existingCoveredChapterId: 'ch-prog-l01',
    existingCoveredAnchorId: 'prog:hardware-architecture',
    existingCoveredTitleFa: 'مبانی سخت‌افزار پروگرامرها در جلد ۴ (ch-prog-l01)',
    rationaleFa:
      'معرفی عمومی تفاوت دیاگ با پروگرمر و سخت‌افزار پروگرمرها قبلاً در ch-prog-l01 ثبت شده است؛ صرفاً دلتای انحصاری سخت‌افزار TNM 5000/7000، پورت‌ها و مبدل‌های ZIF/OBD و بلوپرینت شکل ۱۱-۱ استخراج شد.',
    preservedExclusiveHighlightsFa: [
      'تفکیک چهار پورت و مبدل‌های اختصاصی TNM 5000 و TNM 7000',
      'نکات عملی تفکیک کارکرد پروگرمر از دیاگ و شکل ۱۱-۱',
    ],
    deltaKeepPatterns: [
      /TNM\s*5000|TNM\s*7000|ZIF|USB|OBD|JTAG|آداپتور/i,
      /پورت|درگاه|سوکت|ولتاژ/i,
      /⚠️|💡|هشدار|نکته طلایی/i,
    ],
  },

  // Lesson 11-6 overlaps Vol 5 ch-s5a-ecu-binary-hex-endian -> keep Swap Bytes & ORI/MOD archive rules
  '11-6': {
    status: 'DELTA_ENRICHMENT',
    existingCoveredVolumeId: VOL_05_ADVANCED_REMAP_ID,
    existingCoveredChapterId: CH_S5A_ECU_BINARY_HEX_ENDIAN_ID,
    existingCoveredAnchorId: 's5a:endianness-lohi-hilo',
    existingCoveredTitleFa: 'ساختار بافر ۸ و ۱۶ بیتی و اندیان در جلد ۵ (سشن ۵A درس ۲)',
    rationaleFa:
      'تئوری ۸/۱۶ بیتی و LoHi/HiLo در سشن ۵A پوشش کامل دارد؛ صرفاً دلتای کارگاهی منطق Swap Bytes در TNM ECU Kit، فایل بازیابی Bitmap و استاندارد نام‌گذاری ORI/MOD حفظ شد.',
    preservedExclusiveHighlightsFa: [
      'کاربرد عملی دکمه Swap Bytes در TNM ECU Kit',
      'استاندارد نام‌گذاری فایل‌های ORI / MOD و آرشیو کارگاهی',
    ],
    deltaKeepPatterns: [
      /Swap\s*Bytes|ORI|MOD|Bitmap|نام‌گذاری|بکاپ|آرشیو/i,
      /TNM\s*ECU\s*Kit|شماره\s*فنی/i,
      /⚠️|💡/i,
    ],
  },

  // Lesson 12-4 overlaps Vol 5 ch-nb5-winols-8zones-torque -> keep Bosch ME7.4.4 7-zone TNM map breakdown
  '12-4': {
    status: 'DELTA_ENRICHMENT',
    existingCoveredVolumeId: VOL_05_ADVANCED_REMAP_ID,
    existingCoveredChapterId: 'ch-nb5-winols-8zones-torque',
    existingCoveredAnchorId: 'nb5:winols-ign:z01',
    existingCoveredTitleFa: 'کالبدشکافی ۸ ناحیه آوانس WinOLS (جلد ۵: ch-nb5-winols-8zones-torque)',
    rationaleFa:
      'تحلیل ترمودینامیکی نواحی جرقه در سطح پیشرفته WinOLS در جلد ۵ ثبت شده است؛ در اینجا دلتای کاربردی نواحی ۷گانه جدول جرقه بوش ME7.4.4 در محیط TNM، بازه‌های درصدی کارگاهی و بلوپرینت شکل ۱۲-۳ استخراج شد.',
    preservedExclusiveHighlightsFa: [
      'مرزهای ۷گانه جدول جرقه بوش ME7.4.4 در محیط TNM',
      'جدول راهنمای مقادیر مجاز تغییر هر ناحیه و شکل ۱۲-۳',
    ],
    deltaKeepPatterns: [
      /ناحیه|زون|Zone|ME7\.4\.4|TNM|درصد|تخته|کروز|دور آرام|اورران/i,
      /کات‌آف|آوانس|ریتارد|WOT/i,
      /⚠️|💡/i,
    ],
  },

  // Lesson 12-5 already deeply covered in Vol 3 Base Map (10-5/10-6) and Vol 10 (Lesson 2)
  '12-5': {
    status: 'ALREADY_COVERED_CROSSREF',
    existingCoveredVolumeId: VOL_03_DIAGNOSTICS_DTC_ID,
    existingCoveredChapterId: CH_S5A_MECHANICAL_FUEL_BASEMAP_ID,
    existingCoveredAnchorId: 's5a:basemap-safe-zone-5-10pct',
    existingCoveredTitleFa: 'طراحی Base Map موتورهای تقویت‌شده و قانون ۸/۱۶ بیتی (دروس ۲ و ۱۰ سشن ۵A)',
    rationaleFa:
      'ساخت برنامه پایه (Base Map با حاشیه ایمن +۵–۱۰٪ سوخت و -۵–۱۰٪ جرقه) و قانون جداول ۸/۱۶ بیتی پیش‌تر در سشن ۵A (دروس ۲ و ۱۰) پوشش کامل دارند؛ بدنه تکراری حذف و ارجاع متقابل + شکل ۱۲-۴ ثبت شد.',
    preservedExclusiveHighlightsFa: [
      'جلوگیری از تکرار پروتکل Base Map و قانون ۸/۱۶ بیتی',
      'حفظ ردیابی شکل ۱۲-۴ در مانیفست تصاویر و ارجاع متقابل دقیق',
    ],
  },

  // Lesson 13-1 already covered in Vol 5 Ch-1 & Vol 10 Ch S5A Philosophy
  '13-1': {
    status: 'ALREADY_COVERED_CROSSREF',
    existingCoveredVolumeId: VOL_05_ADVANCED_REMAP_ID,
    existingCoveredChapterId: 'vol-ref-05-advanced-remap-winols-ch-1',
    existingCoveredAnchorId: 'winols:vs-ready-software',
    existingCoveredTitleFa: 'مبانی نقشه‌خوانی WinOLS 2.24 و مقایسه با نرم‌افزارهای آماده (جلد ۵ و جلد ۱۰ سشن ۵A)',
    rationaleFa:
      'تفاوت بنیادین WinOLS با نرم‌افزارهای دارای جداول آماده و درایورهای از پیش تعریف‌شده قبلاً در فصل ۱ جلد ۵ و درس ۱ سشن ۵A پوشش داده شده است؛ بدنه تکراری حذف و ارجاع متقابل ثبت شد.',
    preservedExclusiveHighlightsFa: [
      'جلوگیری از تکرار فلسفه WinOLS در برابر نرم‌افزارهای آماده',
      'ارجاع مستقیم به فصل ۱ جلد ۵ و چپتر فلسفه ریمپ سشن ۵A',
    ],
  },

  // Lesson 13-5 overlaps Vol 5 ch-2 Checksum -> keep Task list, Extended View, colors & all-blocks brick trap
  '13-5': {
    status: 'DELTA_ENRICHMENT',
    existingCoveredVolumeId: VOL_05_ADVANCED_REMAP_ID,
    existingCoveredChapterId: 'vol-ref-05-advanced-remap-winols-ch-2',
    existingCoveredAnchorId: 'winols:checksum-pipeline',
    existingCoveredTitleFa: 'مدیریت چک‌سام در فصل ۲ جلد ۵ (vol-ref-05-advanced-remap-winols-ch-2)',
    rationaleFa:
      'مفهوم پایه چک‌سام در جلد ۵ ثبت شده است؛ در اینجا صرفاً دلتای محیط کاربری WinOLS v2.24 شامل نوار Task، تفاوت پنجره Simplified و Extended View، رنگ‌های نوار وضعیت و تله مرگبار حذف همه بلوک‌های چک‌سام (All Blocks) + شکل ۱۳-۴ استخراج شد.',
    preservedExclusiveHighlightsFa: [
      'رمزگشایی کامل رنگ‌های نوار وضعیت چک‌سام WinOLS',
      'تله مرگبار حذف تمام بلوک‌های چک‌سام و بریک شدن ایسیو (trap-s5b-04)',
    ],
    deltaKeepPatterns: [
      /Task|Simplified|Extended|سبز|قرمز|زرد|نوار وضعیت|Checksum|چک‌سام/i,
      /پاک کردن|حذف|بلوک|بریک/i,
      /⚠️|💡/i,
    ],
  },

  // Lesson 15-6 overlaps Vol 5 ch-remap-05 -> keep Iran ECU Factor & Offset reference table
  '15-6': {
    status: 'DELTA_ENRICHMENT',
    existingCoveredVolumeId: VOL_05_ADVANCED_REMAP_ID,
    existingCoveredChapterId: 'ch-remap-05',
    existingCoveredAnchorId: 'remap:axis-factor-unit',
    existingCoveredTitleFa: 'مبانی محور، فکتور و واحد در جلد ۵ (ch-remap-05) و درس ۵ سشن ۵A',
    rationaleFa:
      'تعاریف نظری Factor و Offset پیش‌تر در ch-remap-05 و درس ۵ سشن ۵A ثبت شده‌اند؛ در اینجا جدول عملی ضرایب تبدیل پرکاربرد ایسیوهای بازار ایران (بوش 0.75، زیمنس 0.375/-48، دمای آب، لاندا و EGT) و نکات عددی حفظ شد.',
    preservedExclusiveHighlightsFa: [
      'جدول مرجع ضرایب Factor و Offset ایسیوهای ایران (ME7.4.4 / زیمنس / M7.8 / ME17)',
    ],
    deltaKeepPatterns: [
      /0\.75|0\.375|-48|0\.1148|4\.391|Factor|Offset|فاکتور|آفست/i,
      /⚠️|💡/i,
    ],
  },

  // Lesson 18-1 overlaps Vol 9 vol9_l2 (dyno types) & vol9_l7 (strapping) -> keep Dyno Control, Ramp Run & TU5 NFU
  '18-1': {
    status: 'DELTA_ENRICHMENT',
    existingCoveredVolumeId: VOL_09_DYNO_TOOLS_ID,
    existingCoveredChapterId: 'vol9_l2',
    existingCoveredAnchorId: 'vol9:dyno-roller-types',
    existingCoveredTitleFa: 'معماری داینومتر و مهار خودرو در جلد ۹ (vol9_l2 و vol9_l7)',
    rationaleFa:
      'مقایسه نظری تک‌رول و دورول و خطاهای مهار قبلاً در جلد ۹ (vol9_l2 و vol9_l7) تشریح شده است؛ در اینجا دلتای عملیاتی کارگاه شامل پنل Dyno Control (چراغ سبز/زرد Eddy Current/قرمز ترمز)، ۴ هشدار ایمنی اتاق داینو، پروتکل ۵ مرحله‌ای Ramp Run دنده ۳، مشخصات قطعات پژو ۲۰۶ TU5 NFU و شکل ۱۸-۱ حفظ شد.',
    preservedExclusiveHighlightsFa: [
      'عملکرد پنل Dyno Control و ترمز گردابی Eddy Current',
      'پروتکل ۵ مرحله‌ای تست Ramp Run در دنده ۳ و قطعات موتور TU5 NFU',
    ],
    deltaKeepPatterns: [
      /Dyno\s*Control|Eddy\s*Current|Ramp\s*Run|NFU|TU5|هورنت|NFS|پیسون/i,
      /دنده\s*۳|دنده\s*3|تایم|مهار|ایمنی|جلوگیری|دمنده|فن/i,
      /⚠️|💡/i,
    ],
  },

  // Lesson 18-6 overlaps Vol 9 vol9_l5 (SAE/STD/DIN) -> keep exact ventilation rules & 4-step M18x1.5 bung welding
  '18-6': {
    status: 'DELTA_ENRICHMENT',
    existingCoveredVolumeId: VOL_09_DYNO_TOOLS_ID,
    existingCoveredChapterId: 'vol9_l5',
    existingCoveredAnchorId: 'vol9:atmospheric-sae-din',
    existingCoveredTitleFa: 'استانداردهای تصحیح اتمسفری SAE / STD / DIN در جلد ۹ (vol9_l5)',
    rationaleFa:
      'فرمول‌های نظری تصحیح اتمسفری در vol9_l5 جلد ۹ موجود است؛ در اینجا دلتای کارگاهی شامل شرط دمای ۳۵ درجه اتاق داینو و سرعت دمنده ۶۰–۸۰ km/h، مقایسه دقیق ضرایب SAE J1349 با DIN 70020 و استاندارد ۴ مرحله‌ای جوشکاری مهره M18×1.5 وایدبند (فاصله ۴۵–۶۰ سانتی‌متری توربو و زاویه ساعت ۱۰ تا ۲) حفظ شد.',
    preservedExclusiveHighlightsFa: [
      'قوانین تهویه اتاق داینو (حداکثر ۳۵°C و دمنده ۶۰–۸۰ km/h)',
      'استاندارد ۴ گانه جوشکاری مهره M18×1.5 وایدبند و کالیبراسیون ۲۰.۹ هوای آزاد',
    ],
    deltaKeepPatterns: [
      /M18|Bung|بوشن|ساعت\s*۱۰|ساعت\s*10|۴۵\s*تا\s*۶۰|گریس\s*نسوز|Anti-Seize|۲۰\.۹/i,
      /SAE\s*J1349|DIN\s*70020|۳۵\s*درجه|۶۰\s*تا\s*۸۰|دمنده/i,
      /⚠️|💡/i,
    ],
  },

  // Lesson 19-4 overlaps Vol 5 ch-adv-03-knock-lspi-draper & Vol 1 ch-s5a-torque-chain-knock-plugs
  '19-4': {
    status: 'DELTA_ENRICHMENT',
    existingCoveredVolumeId: VOL_05_ADVANCED_REMAP_ID,
    existingCoveredChapterId: 'ch-adv-03-knock-lspi-draper',
    existingCoveredAnchorId: 'adv:knock-lspi-draper',
    existingCoveredTitleFa: 'تحلیل ناک، پیش‌احتراق و کنترل ریتارد در جلد ۵ (ch-adv-03-knock-lspi-draper)',
    rationaleFa:
      'فیزیک ناک و امواج ضربه‌ای در جلد ۵ پوشش کامل دارد؛ در اینجا دلتای کلینیکی پس از ریمپ شامل تشخیص شنیداری ناک پنهان دور پایین زیر بار (که در دیاگ دیده نمی‌شود) و استراتژی دوگانه اصلاح هم‌زمان جرقه + سوخت + شکل ۱۹-۲ حفظ شد.',
    preservedExclusiveHighlightsFa: [
      'تشخیص ناک پنهان زیر بار در دور پایین که در دیاگ عادی ثبت نمی‌شود',
      'استراتژی دوگانه ریتارد نقطه‌ای جرقه + غنی‌سازی هم‌زمان سوخت و شکل ۱۹-۲',
    ],
    deltaKeepPatterns: [
      /پنهان|زیر\s*بار|شنیداری|دنده\s*سنگین|سربالایی|دور\s*پایین/i,
      /دوگانه|ریتارد|غنی‌سازی|سوخت|خام|مکمل/i,
      /⚠️|💡/i,
    ],
  },
};

/**
 * Runs deterministic H3-level cross-corpus deduplication for a single Half-2 lesson (Lessons 11–20).
 */
export function runCrossCorpusDedupForHalf2Lesson(params: {
  lessonNumber: number;
  lessonMarkdown: string;
  targetVolumeId: string;
  targetChapterId: string;
}): DedupLessonResult {
  const { introLines, h3Blocks } = splitLessonIntoH3Blocks(params.lessonMarkdown);
  const decisions: DedupDecisionEntry[] = [];
  const renderedSections: string[] = [];

  const cleanIntro = introLines.join('\n').trim();
  if (cleanIntro) {
    renderedSections.push(cleanIntro);
  }

  let sourceWordsTotal = countWords(cleanIntro);
  let injectedWordsTotal = countWords(cleanIntro);

  for (const block of h3Blocks) {
    const rawBlockMarkdown = [block.rawHeadingLine, ...block.bodyLines].join('\n').trim();
    const sourceWords = countWords(rawBlockMarkdown);
    sourceWordsTotal += sourceWords;

    const rule = SUBSECTION_DEDUP_RULES_PART2[block.sectionCode];

    if (!rule) {
      // EXCLUSIVE_NEW -> 100% full zero-loss injection
      renderedSections.push(rawBlockMarkdown);
      injectedWordsTotal += sourceWords;

      const softRef =
        block.sectionCode === '12-2'
          ? { vol: VOL_10_REMAP_WINOLS_ID, ch: 'ch-remap-11', anchor: 'remap:me744-tables' }
          : block.sectionCode === '13-7'
            ? { vol: VOL_05_ADVANCED_REMAP_ID, ch: 'ch-s4-workshop-winols-10lessons', anchor: 's4:winols:china-delphi-sim2k' }
            : block.sectionCode === '16-4'
              ? { vol: VOL_05_ADVANCED_REMAP_ID, ch: 'ch-adv-04-egt-bts-heatsoak', anchor: 'adv:egt-model-bts' }
              : block.sectionCode === '17-5'
                ? { vol: VOL_10_REMAP_WINOLS_ID, ch: 'ch-remap-24-siemens-iran-matrix', anchor: 'siemens:calibration-codes' }
                : block.sectionCode === '18-2'
                  ? { vol: VOL_09_DYNO_TOOLS_ID, ch: 'vol9_l9', anchor: 'vol9:wideband-afr-lag' }
                  : block.sectionCode === '18-3'
                    ? { vol: VOL_09_DYNO_TOOLS_ID, ch: 'vol9_l10', anchor: 'vol9:knock-retard-graph' }
                    : block.sectionCode === '20-3'
                      ? { vol: VOL_05_ADVANCED_REMAP_ID, ch: CH_S5A_STATIC_CHECKLIST_MUX_IMMO_ID, anchor: 's5a:multiplex-7nodes-diagnostics' }
                      : block.sectionCode === '20-6'
                        ? { vol: VOL_01_ENGINE_MECHANICS_ID, ch: CH_S5A_TORQUE_KNOCK_PLUGS_ID, anchor: 's5a:spark-plug-ngk-vs-bosch' }
                        : block.sectionCode === '14-1' || block.sectionCode === '15-1'
                          ? { vol: VOL_05_ADVANCED_REMAP_ID, ch: CH_S5A_PHILOSOPHY_STAGES_ID, anchor: 's5a:winols-factor-offset-vocab' }
                          : null;

      decisions.push({
        id: `dedup-s5b-${block.sectionCode}`,
        lessonNumber: params.lessonNumber,
        sectionCode: block.sectionCode,
        sectionTitleFa: block.sectionTitleFa,
        status: 'EXCLUSIVE_NEW',
        sourceWordCount: sourceWords,
        injectedWordCount: sourceWords,
        targetVolumeId: params.targetVolumeId,
        targetChapterId: params.targetChapterId,
        existingCoveredVolumeId: softRef ? softRef.vol : null,
        existingCoveredChapterId: softRef ? softRef.ch : null,
        existingCoveredAnchorId: softRef ? softRef.anchor : null,
        rationaleFa:
          'محتوای ۱۰۰٪ جدید نیمه دوم کتاب ۲۰ درسی — با حفظ کامل تمامی فرمول‌ها، آدرس‌های هگز، جداول، چک‌لیست‌ها و مطالعه موردی‌ها (۰٪ افت) تزریق شد.',
        preservedExclusiveHighlightsFa: [
          `تزریق کامل زیربخش ${block.sectionCode} (${block.sectionTitleFa}) بدون حذف`,
        ],
      });
      continue;
    }

    if (rule.status === 'DELTA_ENRICHMENT') {
      const deltaMd = extractDeltaMarkdown(block, rule, 'سشن ۵B');
      const injectedWords = countWords(deltaMd);
      renderedSections.push(deltaMd);
      injectedWordsTotal += injectedWords;

      decisions.push({
        id: `dedup-s5b-${block.sectionCode}`,
        lessonNumber: params.lessonNumber,
        sectionCode: block.sectionCode,
        sectionTitleFa: block.sectionTitleFa,
        status: 'DELTA_ENRICHMENT',
        sourceWordCount: sourceWords,
        injectedWordCount: injectedWords,
        targetVolumeId: params.targetVolumeId,
        targetChapterId: params.targetChapterId,
        existingCoveredVolumeId: rule.existingCoveredVolumeId,
        existingCoveredChapterId: rule.existingCoveredChapterId,
        existingCoveredAnchorId: rule.existingCoveredAnchorId,
        rationaleFa: rule.rationaleFa,
        preservedExclusiveHighlightsFa: rule.preservedExclusiveHighlightsFa,
      });
      continue;
    }

    const crossRefMd = buildAlreadyCoveredCrossRefBlock(block, rule, 'سشن ۵B');
    const injectedWords = countWords(crossRefMd);
    renderedSections.push(crossRefMd);
    injectedWordsTotal += injectedWords;

    decisions.push({
      id: `dedup-s5b-${block.sectionCode}`,
      lessonNumber: params.lessonNumber,
      sectionCode: block.sectionCode,
      sectionTitleFa: block.sectionTitleFa,
      status: 'ALREADY_COVERED_CROSSREF',
      sourceWordCount: sourceWords,
      injectedWordCount: injectedWords,
      targetVolumeId: params.targetVolumeId,
      targetChapterId: params.targetChapterId,
      existingCoveredVolumeId: rule.existingCoveredVolumeId,
      existingCoveredChapterId: rule.existingCoveredChapterId,
      existingCoveredAnchorId: rule.existingCoveredAnchorId,
      rationaleFa: rule.rationaleFa,
      preservedExclusiveHighlightsFa: rule.preservedExclusiveHighlightsFa,
    });
  }

  return {
    lessonNumber: params.lessonNumber,
    dedupedMarkdown: renderedSections.join('\n\n'),
    decisions,
    sourceWordsTotal,
    injectedWordsTotal,
  };
}
