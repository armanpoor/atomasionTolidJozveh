import {
  CANONICAL_CHAPTER_REDIRECT_MAP,
  type CanonicalRedirectEntry,
} from '../../lib/masterEncyclopedia/canonicalMatrixRedirect';

export type ReaderFontSize = 'sm' | 'md' | 'lg' | 'xl';
export type ReaderLineHeight = 'compact' | 'balanced' | 'relaxed';
export type ReaderLightPaper = 'white' | 'sepia';
export type ReaderDarkPaper = 'navy' | 'soft_dark';

export interface ReaderPreferences {
  fontSize: ReaderFontSize;
  lineHeight: ReaderLineHeight;
  lightPaper: ReaderLightPaper;
  darkPaper: ReaderDarkPaper;
}

export const DEFAULT_READER_PREFERENCES: ReaderPreferences = {
  fontSize: 'md',
  lineHeight: 'balanced',
  lightPaper: 'white',
  darkPaper: 'navy',
};

export const READER_PREFERENCES_STORAGE_KEY = 'ecu_ref_reader_prefs_v1';

const VALID_FONT_SIZES = new Set<ReaderFontSize>(['sm', 'md', 'lg', 'xl']);
const VALID_LINE_HEIGHTS = new Set<ReaderLineHeight>(['compact', 'balanced', 'relaxed']);
const VALID_LIGHT_PAPERS = new Set<ReaderLightPaper>(['white', 'sepia']);
const VALID_DARK_PAPERS = new Set<ReaderDarkPaper>(['navy', 'soft_dark']);

export function sanitizeReaderPreferences(raw: unknown): ReaderPreferences {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_READER_PREFERENCES };
  }
  const obj = raw as Record<string, unknown>;
  return {
    fontSize: VALID_FONT_SIZES.has(obj.fontSize as ReaderFontSize)
      ? (obj.fontSize as ReaderFontSize)
      : DEFAULT_READER_PREFERENCES.fontSize,
    lineHeight: VALID_LINE_HEIGHTS.has(obj.lineHeight as ReaderLineHeight)
      ? (obj.lineHeight as ReaderLineHeight)
      : DEFAULT_READER_PREFERENCES.lineHeight,
    lightPaper: VALID_LIGHT_PAPERS.has(obj.lightPaper as ReaderLightPaper)
      ? (obj.lightPaper as ReaderLightPaper)
      : DEFAULT_READER_PREFERENCES.lightPaper,
    darkPaper: VALID_DARK_PAPERS.has(obj.darkPaper as ReaderDarkPaper)
      ? (obj.darkPaper as ReaderDarkPaper)
      : DEFAULT_READER_PREFERENCES.darkPaper,
  };
}

export function loadReaderPreferences(storage?: Pick<Storage, 'getItem'> | null): ReaderPreferences {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    if (!store) return { ...DEFAULT_READER_PREFERENCES };
    const raw = store.getItem(READER_PREFERENCES_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_READER_PREFERENCES };
    return sanitizeReaderPreferences(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_READER_PREFERENCES };
  }
}

export function saveReaderPreferences(
  prefs: ReaderPreferences,
  storage?: Pick<Storage, 'setItem'> | null
): void {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    if (!store) return;
    store.setItem(READER_PREFERENCES_STORAGE_KEY, JSON.stringify(sanitizeReaderPreferences(prefs)));
  } catch {
    // Ignore storage quota or privacy-mode failures gracefully
  }
}

const FONT_SIZE_PX_MAP: Record<ReaderFontSize, string> = {
  sm: '14px',
  md: '15.5px',
  lg: '17px',
  xl: '19px',
};

const LINE_HEIGHT_MAP: Record<ReaderLineHeight, string> = {
  compact: '1.72',
  balanced: '1.95',
  relaxed: '2.1',
};

export function getReaderTypographyVars(prefs: ReaderPreferences): Record<string, string> {
  return {
    '--reader-font-size': FONT_SIZE_PX_MAP[prefs.fontSize],
    '--reader-line-height': LINE_HEIGHT_MAP[prefs.lineHeight],
  };
}

export function getReaderCanvasSurfaceClasses(prefs: ReaderPreferences): {
  paperClass: string;
  unitSurfaceClass: string;
  stickyBarClass: string;
} {
  const lightPaperClass =
    prefs.lightPaper === 'sepia'
      ? 'bg-[#F7F1E3] border-[#DFD4BC] text-[#2B2216]'
      : 'bg-white border-[#E4DFD4] text-[#1A1816]';

  const darkPaperClass =
    prefs.darkPaper === 'soft_dark'
      ? 'dark:bg-[#191B1F] dark:border-[#2C313A] dark:text-[#E5E7EB]'
      : 'dark:bg-[#111824] dark:border-[#243247] dark:text-[#E8ECF2]';

  const lightUnitClass =
    prefs.lightPaper === 'sepia'
      ? 'border-[#E6DCC6]'
      : 'border-[#ECE7DC]';

  const darkUnitClass =
    prefs.darkPaper === 'soft_dark'
      ? 'dark:border-[#2A2F38]'
      : 'dark:border-[#222F42]';

  const lightStickyClass =
    prefs.lightPaper === 'sepia'
      ? 'bg-[#F7F1E3] border-[#DFD4BC]'
      : 'bg-white border-[#E8E3D9]';

  const darkStickyClass =
    prefs.darkPaper === 'soft_dark'
      ? 'dark:bg-[#191B1F] dark:border-[#2C313A]'
      : 'dark:bg-[#111824] dark:border-[#243247]';

  return {
    paperClass: `${lightPaperClass} ${darkPaperClass}`,
    unitSurfaceClass: `${lightUnitClass} ${darkUnitClass}`,
    stickyBarClass: `${lightStickyClass} ${darkStickyClass}`,
  };
}

// ============================================================================
// ON-THIS-PAGE HEADING EXTRACTION (MATCHES MasterUnitRichRenderer)
// ============================================================================

export interface ChapterHeadingItem {
  id: string;
  level: 2 | 3 | 4;
  text: string;
}

const CANONICAL_HEADING_ANCHOR_RULES: Array<[string, RegExp]> = [
  ['nb5:bosch:p01', /me7\.4\.4|m7\.4\.4|خانواده\s*اول/i],
  ['nb5:bosch:p02', /me7\.4\.5|خانواده\s*دوم/i],
  ['nb5:bosch:p03', /me7\.4\.9|خانواده\s*سوم/i],
  ['nb5:bosch:p04', /me17\.9\.71|خانواده\s*چهارم/i],
  ['nb5:bosch:torque', /گشتاور|kfped|منطق/i],
  ['nb5:bosch:sources', /وب‌سایت|فروشگاه|منابع\s*مرجع/i],
  ['nb5:bosch:history', /۴\s*پرده|چهار\s*پرده|تاریخی/i],
  ['nb5:bosch:market', /بازار\s*فروشگاهی|تحلیل\s*فروشگاهی|virgin/i],
  ['nb5:bosch:brands', /۶\s*برند|مقایسه.*برند/i],
  ['nb5:winols-ign:axes', /ساختار\s*محورها|grad\s*kw|جدول\s*سه‌بعدی/i],
  ['nb5:winols-ign:z01', /ناحیه\s*(?:۱|1|اول)|دور\s*آرام|\bidle\b/i],
  ['nb5:winols-ign:z02', /ناحیه\s*(?:۲|2|دوم)|کروز|\bcruise\b/i],
  ['nb5:winols-ign:z03', /ناحیه\s*(?:۳|3|سوم)|برگشت\s*گاز|overrun|dfco/i],
  ['nb5:winols-ign:z04', /ناحیه\s*(?:۴|4|چهارم)|تعویض\s*دنده|part\s*throttle/i],
  ['nb5:winols-ign:z05', /ناحیه\s*(?:۵|5|پنجم)|تخت\s*گاز\s*ناگهانی|tip-?in/i],
  ['nb5:winols-ign:z06', /ناحیه\s*(?:۶|6|ششم)|شتاب‌گیری|acceleration/i],
  ['nb5:winols-ign:z07', /ناحیه\s*(?:۷|7|هفتم)|تخت\s*گاز\s*دور\s*پایین|low\s*rpm\s*wot/i],
  ['nb5:winols-ign:z08', /ناحیه\s*(?:۸|8|هشتم)|تخت\s*گاز\s*دور\s*بالا|high\s*rpm\s*wot/i],
  ['nb5:winols-ign:kickdown', /kick-?down|سبقت|پیمایش\s*دینامیکی/i],
  ['nb5:winols-ign:torque-bosch', /گشتاورمحور\s*بوش|kfped|kfzw|kflbts/i],
  ['nb5:siemens:remap6', /راهنمای.*ریمپ\s*زیمنس|۶گانه\s*ریمپ/i],
  ['nb5:siemens:cgd', /زیمنس\s*cgd|\bcgd\b/i],
  ['nb5:siemens:kesens', /کسنس|kesens/i],
  ['nb5:immo:off', /immo\s*off|بی‌کد\s*کردن|قطع\s*فیزیکی\s*سوکت\s*icu/i],
  ['nb5:siemens:cim-boards', /\bcim\b|برد\s*بلند|برد\s*کوتاه/i],
  ['nb5:siemens:cix34-48', /cix34|cix48|زامیاد|آریسان/i],
  ['nb5:siemens:timeline5', /۵دوره|دوره.*زیمنس/i],
  ['nb5:siemens:definitive8', /x100|قطعی/i],
  ['nb5:siemens:risk5', /پرریسک/i],
  ['nb5:immo:arch', /ساختار\s*۴جزئی|ایموبلایزر/i],
  ['nb5:immo:siemens', /cim1|cim2|زیمنس.*کروز/i],
  ['nb5:immo:bosch', /ایموبلایزر.*بوش/i],
  ['nb5:mpx:ecomax', /اکوماکس|ecomax/i],
  ['nb5:mpx:sms', /اس‌ام‌اس|\bsms\b|p2p/i],
  ['nb5:mpx:nbcm', /nbcm|cbmlc|تجمیع/i],
  ['s4:visual:me749-hardware', /me7\.4\.9|st40f275|95320|تک‌سوز.*دوگانه/i],
  ['s4:visual:blind-connector', /مسدود|کور|ssat.*m7\.9\.7|کانکتور/i],
  ['s4:visual:coil-geometry', /هندسه\s*کوئل|مربعی.*خطی|متقاطع/i],
  ['s4:visual:s2000-van', /s2000-?35|پروتکل\s*van|فقدان\s*شبکه\s*can/i],
  ['s4:visual:maw-tu3-correction', /ماو|maw|مايفو|مایفو|maifu|دریچه\s*گاز\s*tu3/i],
  ['s4:visual:tu5p-coil-correction', /tu5p|کوئل\s*یکپارچه|۴\s*رابط/i],
  ['s4:visual:me17-throttle-o2', /me17|متریال\s*دریچه|تمام\s*فلزی\s*آلومینیومی/i],
  ['s4:visual:o2-socket-color', /رنگ\s*سوکت|سنسور\s*اکسیژن|خارهای\s*راهنما|طوسی/i],
  ['s4:sagem:sl96', /sl96|نسل\s*صفر|پدربزرگ|tms374/i],
  ['s4:sagem:s2000-codes', /s2000|10slc|11pk|تیپ\s*۱/i],
  ['s4:sagem:valeo-pl4', /pl4|والئو\s*pl4/i],
  ['s4:sagem:valeo-j34-j35', /j34|j35|al4|sd\s*v2/i],
  ['s4:sagem:valeo-v46', /v46\.11|v46/i],
  ['s4:sagem:resin-toluene', /رزین|تولوئن|تینر\s*فوری/i],
  ['s4:sagem:board-ics', /کدهای\s*آی‌سی|l9122|tle\s*4208g|l9823|am29f200bb|vb029sp/i],
  ['s4:sagem:siemens-socket-sagem', /زیمنس.*سوکت\s*ساژم|ci1.*ci3/i],
  ['s4:sagem:cts-minus40-jumper', /منفی\s*۴۰|-40|m1d4|m1a3|جامپر/i],
  ['s4:sagem:market-traps', /دام.*بازار|اشتباهات\s*رایج|تبدیل\s*s2000/i],
  ['s4:cng:master-slave-overview', /master-?slave|فرمانده.*فرمان‌بردار|ساختار\s*دوگانه\s*مجزا/i],
  ['s4:cng:omvl', /omvl|sam04|۵۶\s*پایه/i],
  ['s4:cng:landirenzo', /لندی‌رنزو|lc02|omegas/i],
  ['s4:cng:sax500-can', /sax500|ساکس\s*۵۰۰/i],
  ['s4:cng:siemens-blind-ci4', /زیمنس\s*۳\s*سوکت|ci4\+cng|ایسیو\s*گاز\s*کور/i],
  ['s4:cng:harness-voltage-drop', /افت\s*ولتاژ|دسته‌سیم\s*رابط/i],
  ['s4:timeline:phase1', /فاز\s*(?:اول|۱|1)|دهه\s*۷۰|mm8p|mp5\.2/i],
  ['s4:timeline:phase2', /فاز\s*(?:دوم|۲|2)|دهه\s*۸۰|6lpb|s3000/i],
  ['s4:timeline:phase3', /فاز\s*(?:سوم|۳|3)|دهه\s*۹۰|em1001|em1002/i],
  ['s4:timeline:phase4', /فاز\s*(?:چهارم|۴|4)|دهه\s*۱۴۰۰|fc34|sp16|ipco_i16/i],
  ['s4:timeline:china-delphi', /چینی|دلفی|mt92|f01r00dc3j|renesas/i],
  ['s4:timeline:imported', /وارداتی|کره‌ای|sim2k|کفیکو|دنسو/i],
  ['s4:timeline:conclusions-knock-can', /استنتاج|ناک\s*یورو\s*۵|noflash|تقه\s*گیربکس/i],
  ['s4:winols:bosch-calibration-codes', /9679018180|9664660080|پدال\s*۴سیم|درس\s*(?:۱|اول)/i],
  ['s4:winols:siemens-table', /جدول.*زیمنس|x4ci1p08|درس\s*(?:۲|دوم)/i],
  ['s4:winols:aecs-turbo-variants', /aecs|fc34|without\s*vacuum|توربو/i],
  ['s4:winols:ezam-saga-kesens', /اعزام|sp16|ساگا|کسنس/i],
  ['s4:winols:china-delphi-sim2k', /دلفی|sim2k|خودروهای\s*چینی/i],
  ['s5a:remap-gap-euro5-nedc', /شکاف\s*ریمپ|remap\s*gap|یورو\s*۴\s*و\s*۵|nedc/i],
  ['s5a:stages-1-2-3-drivetrain-loss', /سطوح\s*تیونینگ|stages|تلفات\s*انتقال\s*قدرت/i],
  ['s5a:winols-factor-offset-vocab', /واژگان\s*بنیادین|ضرایب\s*ریاضی|winols/i],
  ['s5a:pop-bang-catalyst-1000c', /hard\s*cut-?off|backfire|pop\s*&\s*bang|اصطلاحات\s*صوتی/i],
  ['s5a:full-vs-partial-dump', /full\s*dump|partial\s*dump|stft\/ltft|تخریب\s*کاتالیزور/i],
  ['s5a:ecu-3step-cycle', /چرخه\s*سه‌مرحله|تنظیمات\s*مکانیکی/i],
  ['s5a:binary-hex-decimal-tables', /سیستم‌های\s*عددی|باینری.*دسیمال.*هگز/i],
  ['s5a:8bit-vs-16bit-buffer-rule', /قانون\s*طلایی\s*اعداد\s*۸\s*بیتی|hex\s*dump|ساختار\s*فایل\s*دامپ/i],
  ['s5a:endianness-lohi-hilo', /اندیان|endianness|مبدل\s*adc|pwm|tricore/i],
  ['s5a:hp-torque-rpm-7127-ve', /فیزیک\s*و\s*دینامیک\s*گشتاور|راندمان\s*حجمی|فرمول\s*ریاضی\s*گشتاور/i],
  ['s5a:torque-based-4stage-chain', /بار\s*موتور|torque-?based|زنجیره\s*چهارمرحله/i],
  ['s5a:p-theta-mbt-knock-limit', /نقطه\s*mbt|مرز\s*ناک|نمودار\s*فشار-زاویه/i],
  ['s5a:preignition-vs-detonation', /pre-?ignition|واترمتانول|تفکیک\s*ناک\s*قابل\s*حل/i],
  ['s5a:spark-plug-ngk-vs-bosch', /کد\s*حرارتی\s*شمع|ngk\s*vs\s*bosch/i],
  ['s5a:label-reading-ipco-saipa', /لیبل|ایپکو|ipco|برچسب/i],
  ['s5a:bosch-global-naming-decode', /رمزگشایی\s*سیستم\s*نام‌گذاری\s*جهانی\s*بوش/i],
  ['s5a:siemens-k4m-l90-no-cross-copy', /خانواده\s*زیمنس|k4m|دلفی/i],
  ['s5a:aecs-denap-turbo-3variants', /ایسیوهای\s*نسل\s*جدید|aecs|عظام|ساغا|کسنوس/i],
  ['s5a:uds-seedkey-tprot-esd', /قفل\s*tprot|ایمنی\s*میز\s*کار|can\/uds/i],
  ['s5a:remap-10-services-menu', /منوی\s*۱۰\s*گانه|خدمات\s*کالیبراسیون/i],
  ['s5a:preremap-11-point-checklist', /چک‌لیست\s*۱۱\s*گانه|نقشه\s*راه\s*۴\s*مرحله/i],
  ['s5a:multiplex-7nodes-diagnostics', /نودهای\s*شبکه\s*مالتی‌پلکس|abs.*airbag/i],
  ['s5a:immobilizer-5step-protocol', /پروتکل\s*۵\s*گانه.*ضدسرقت|immobilizer/i],
  ['s5a:map-400mbar-maf-10kgh', /سیستم\s*تنفس|map.*maf|تغذیه\s*الکتریکی/i],
  ['s5a:cmp-vvt-dwell-waste-torque', /زمان‌بندی\s*سوپاپ|advance\s*&\s*dwell|مدل\s*گشتاور/i],
  ['s5a:o2-overrun-3000rpm-odometer', /سنسورهای\s*اکسیژن|دستکاری\s*کیلومتر|۳۰۰۰\s*rpm/i],
  ['s5a:iran-engines-livedata-table', /جدول\s*مرجع\s*مقادیر\s*استاندارد.*live\s*data|fuel\s*trim/i],
  ['s5a:dry-wet-compression-10pct', /تست\s*کمپرس|wet\s*compression/i],
  ['s5a:oversized-throttle-tps-50-60', /فرمول\s*تشخیص\s*دریچه\s*گاز\s*بزرگ‌تر|مسیر\s*تنفس\s*هوا/i],
  ['s5a:fuel-system-3tests-bar-lh', /آزمون‌های\s*سه‌گانه\s*سوخت‌رسانی/i],
  ['s5a:basemap-safe-zone-5-10pct', /برنامه\s*پایه|base\s*map/i],
];

export function resolveCanonicalHeadingAnchorId(
  headingText: string,
  allowedAnchors: Set<string>,
  usedAnchors: Set<string>
): string | undefined {
  if (allowedAnchors.size === 0) return undefined;
  const h = headingText.toLowerCase();

  for (const [anchorId, pattern] of CANONICAL_HEADING_ANCHOR_RULES) {
    if (allowedAnchors.has(anchorId) && !usedAnchors.has(anchorId) && pattern.test(h)) {
      usedAnchors.add(anchorId);
      return anchorId;
    }
  }
  return undefined;
}

export function extractHeadingExplicitAnchor(rawText: string): {
  cleanText: string;
  explicitAnchorId?: string;
} {
  const match = rawText.match(/\s*\{#([A-Za-z0-9_:-]+)\}\s*$/);
  if (!match) {
    return { cleanText: rawText };
  }
  return {
    cleanText: rawText.slice(0, match.index).trimEnd(),
    explicitAnchorId: match[1],
  };
}

function stripInlineMarkdownFormatting(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .trim();
}

export interface ExtractableUnitInput {
  id: string;
  cleanText: string;
  technicalMetadataJson?: Record<string, unknown> | null;
}

export function extractChapterHeadings(units: ExtractableUnitInput[]): ChapterHeadingItem[] {
  const headings: ChapterHeadingItem[] = [];

  for (const unit of units) {
    const meta = (unit.technicalMetadataJson || {}) as Record<string, unknown>;
    if (meta.isGlossaryChapter) continue;

    const anchorIds = Array.isArray(meta.anchorIds) ? (meta.anchorIds as string[]) : [];
    const allowedSet = new Set<string>(anchorIds);
    const usedSet = new Set<string>();
    const redLinesAnchorId = typeof meta.redLinesAnchorId === 'string' ? meta.redLinesAnchorId : undefined;
    const prefix = `toc-${unit.id}`;

    const lines = unit.cleanText.replace(/\r\n/g, '\n').split('\n');
    let inCodeFence = false;
    let headingCounter = 0;

    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i].trim();
      if (line.startsWith('```')) {
        inCodeFence = !inCodeFence;
        continue;
      }
      if (inCodeFence) continue;

      if (line.startsWith('# ')) {
        const { cleanText: rawText, explicitAnchorId } = extractHeadingExplicitAnchor(
          line.replace(/^#\s+/, '')
        );
        headingCounter += 1;
        const canonical = resolveCanonicalHeadingAnchorId(rawText, allowedSet, usedSet);
        headings.push({
          id: explicitAnchorId || canonical || `${prefix}-${headingCounter}`,
          level: 2,
          text: stripInlineMarkdownFormatting(rawText),
        });
      } else if (line.startsWith('## ')) {
        const { cleanText: rawText, explicitAnchorId } = extractHeadingExplicitAnchor(
          line.replace(/^##\s+/, '')
        );
        headingCounter += 1;
        const canonical = resolveCanonicalHeadingAnchorId(rawText, allowedSet, usedSet);
        const isRedLinesSection = /خط\s*قرمز|تله‌های\s*کارگاهی|قلق‌های\s*تجربی/.test(rawText);
        headings.push({
          id:
            explicitAnchorId ||
            canonical ||
            (isRedLinesSection && redLinesAnchorId ? redLinesAnchorId : `${prefix}-${headingCounter}`),
          level: 3,
          text: stripInlineMarkdownFormatting(rawText),
        });
      } else if (line.startsWith('### ')) {
        const { cleanText: rawText, explicitAnchorId } = extractHeadingExplicitAnchor(
          line.replace(/^###\s+/, '')
        );
        headingCounter += 1;
        const canonical = resolveCanonicalHeadingAnchorId(rawText, allowedSet, usedSet);
        headings.push({
          id: explicitAnchorId || canonical || `${prefix}-${headingCounter}`,
          level: 4,
          text: stripInlineMarkdownFormatting(rawText),
        });
      }
    }
  }

  return headings;
}

// ============================================================================
// ADJACENT CHAPTER NAVIGATION (PREV / NEXT BOOK-LIKE READING)
// ============================================================================

export interface ChapterNavTarget {
  volumeId: string;
  volumeTitle: string;
  chapterId: string;
  chapterTitle: string;
  isCrossVolume: boolean;
}

export interface VolumeForNav {
  id: string;
  title: string;
  chapters: Array<{ id: string; title: string }>;
}

export function getAdjacentChapters(
  volumes: VolumeForNav[],
  activeVolumeId: string | null | undefined,
  activeChapterId: string | null | undefined
): {
  prev: ChapterNavTarget | null;
  next: ChapterNavTarget | null;
  currentIndexInVolume: number;
  totalInVolume: number;
} {
  const flat: Array<{ volumeId: string; volumeTitle: string; chapterId: string; chapterTitle: string; indexInVolume: number; volumeTotal: number }> = [];
  for (const vol of volumes) {
    vol.chapters.forEach((ch, idx) => {
      flat.push({
        volumeId: vol.id,
        volumeTitle: vol.title,
        chapterId: ch.id,
        chapterTitle: ch.title,
        indexInVolume: idx,
        volumeTotal: vol.chapters.length,
      });
    });
  }

  const currentIdx = flat.findIndex(
    (item) => item.volumeId === activeVolumeId && item.chapterId === activeChapterId
  );

  if (currentIdx === -1) {
    return { prev: null, next: null, currentIndexInVolume: -1, totalInVolume: 0 };
  }

  const cur = flat[currentIdx];
  const prevItem = currentIdx > 0 ? flat[currentIdx - 1] : null;
  const nextItem = currentIdx < flat.length - 1 ? flat[currentIdx + 1] : null;

  return {
    prev: prevItem
      ? {
          volumeId: prevItem.volumeId,
          volumeTitle: prevItem.volumeTitle,
          chapterId: prevItem.chapterId,
          chapterTitle: prevItem.chapterTitle,
          isCrossVolume: prevItem.volumeId !== cur.volumeId,
        }
      : null,
    next: nextItem
      ? {
          volumeId: nextItem.volumeId,
          volumeTitle: nextItem.volumeTitle,
          chapterId: nextItem.chapterId,
          chapterTitle: nextItem.chapterTitle,
          isCrossVolume: nextItem.volumeId !== cur.volumeId,
        }
      : null,
    currentIndexInVolume: cur.indexInVolume,
    totalInVolume: cur.volumeTotal,
  };
}

export function buildRedirectLookupFallback(
  volId: string | null | undefined,
  chId: string | null | undefined,
  serverRedirectMap?: Record<string, CanonicalRedirectEntry>
): { cleanVol: string; serverRedirect?: CanonicalRedirectEntry } {
  const cleanVol = volId || CANONICAL_CHAPTER_REDIRECT_MAP[chId || '']?.legacyVolumeId || '';
  const serverRedirect = chId && serverRedirectMap?.[chId] ? serverRedirectMap[chId] : undefined;
  return { cleanVol, serverRedirect };
}
