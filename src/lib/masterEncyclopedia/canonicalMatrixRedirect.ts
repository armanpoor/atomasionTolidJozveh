/**
 * Canonical 10-Volume Matrix, Chapter Redirect Map & Zero-Loss Union-Merge Utilities.
 *
 * Strictly browser-safe (zero Node.js built-ins) so both backend ingestors/reconcilers
 * and React UI components can resolve canonical chapter targets, provenance origins,
 * and migration banners deterministically.
 */

export interface CanonicalVolumeSpec {
  id: string;
  volumeNumber: number;
  title: string;
  shortLabelFa: string;
  description: string;
  automotiveDomain: string;
  missionSummaryFa: string;
}

export type CanonicalMergeType = 'moved' | 'union_merged' | 'split_routed';

export interface CanonicalRedirectEntry {
  legacyChapterId: string;
  legacyVolumeId: string;
  sourceTitleFa: string;
  canonicalVolumeId: string;
  canonicalChapterId: string;
  canonicalAnchorId?: string;
  targetTitleFa: string;
  mergeType: CanonicalMergeType;
  reasonFa: string;
  secondaryTargets?: Array<{
    volumeId: string;
    chapterId: string;
    anchorId?: string;
    labelFa: string;
  }>;
}

export interface CanonicalTargetResolution {
  targetVolumeId: string;
  targetChapterId: string;
  targetAnchorId?: string;
  redirected: boolean;
  redirectInfo?: CanonicalRedirectEntry;
}

export const CANONICAL_VOLUMES_MAP: Record<string, CanonicalVolumeSpec> = {
  'vol-ref-01-engine-mechanics': {
    id: 'vol-ref-01-engine-mechanics',
    volumeNumber: 1,
    title: 'جلد ۱: مکانیک، ساختار موتور، احتراق و تست کمپرس (PFI / GDI)',
    shortLabelFa: 'مکانیک موتور و احتراق',
    description:
      'دایره‌المعارف ده‌فصلی و تمام‌مصور مکانیک و فیزیک پیشرانه از صفر مطلق: پایین‌موتور و اطلس ایران/چین، سرسیلندر و CVVT، تست کمپرس و لیک‌داون، سوخت PFI/GDI/CNG، توربوشارژ و کاتالیزور، خنک‌کاری و روغن API SP، فیزیک احتراق و جرقه، حسگرها و مالتی‌پلکس، انتقال قدرت پیش از داینو و پل گشتاور/توان به جلدهای ۲ تا ۱۰.',
    automotiveDomain: 'engine_mechanics',
    missionSummaryFa: 'ساختار متعادل ۱۰ فصلی مکانیک، فیزیک پیشرانه، حسگرها و ابزارهای پایه بدون انباشت WinOLS.',
  },
  'vol-ref-02-electrical-multiplex': {
    id: 'vol-ref-02-electrical-multiplex',
    volumeNumber: 2,
    title: 'جلد ۲: برق، سنسورها، عملگرها، شبکهٔ مالتی‌پلکس و پروتکل‌های K-Line / CAN',
    shortLabelFa: 'برق، سنسورها و مالتی‌پلکس',
    description:
      'مدارات برق خودرو، سنسورها و عملگرها با اسیلوسکوپ، عیب‌یابی زیرکاپوت، خط ارتباطی K-Line در برابر P2P، شبکه‌های CAN / LIN / FlexRay / DoIP و مالتی‌پلکس ایرانی (BSI، BCM، اکوماکس).',
    automotiveDomain: 'electrical_networks',
    missionSummaryFa: 'برق، سنسورها و عملگرها (همراه با فصل ۲ ریمپ)، پروتکل K-Line/P2P و شبکه مالتی‌پلکس (بدون بخش ایموبلایزر منتقل‌شده به جلد ۴).',
  },
  'vol-ref-03-diagnostics-dtc': {
    id: 'vol-ref-03-diagnostics-dtc',
    volumeNumber: 3,
    title: 'جلد ۳: عیب‌یابی تخصصی، دیاگ، کدهای خطا (DTC) و تحلیل داده‌های زنده',
    shortLabelFa: 'دیاگ و داده‌های زنده',
    description:
      'تفسیر تخصصی کدهای خطا (DTC)، تحلیل پارامترهای زنده (Live Data موتورهای ایران)، فریز فریم (Freeze Frame)، تریم سوخت (STFT / LTFT) و استانداردهای OBD2 / OBDonUDS.',
    automotiveDomain: 'diagnostics_obd',
    missionSummaryFa: 'عیب‌یابی تخصصی، دیاگ، DTC و داده‌های زنده (چک‌لیست پیش از ریمپ به جلد ۵ و تست کمپرس مکانیکی به جلد ۱ منتقل شده است).',
  },
  'vol-ref-04-ecu-fundamentals': {
    id: 'vol-ref-04-ecu-fundamentals',
    volumeNumber: 4,
    title: 'جلد ۴: معماری سخت‌افزار و تبارشناسی جامع ECU (۶ فصل واحد)، پروگرامرها، ایموبلایزر و ریکاوری بریک',
    shortLabelFa: 'سخت‌افزار و تبارشناسی ECU / امنیت',
    description:
      'معماری سخت‌افزاری ECU و ۱۷ درس پروگرامرها (PCMFlash/TNM/Multi-Prog)، ۶ فصل تبارشناسی واحد ایران و چین (ساژم/والئو، بوش، زیمنس/کروز/CNG، نسل مدرن داخلی/چینی/دلفی)، ایموبلایزر/Immo-Off و پروتکل‌های ریکاوری ECU بریک‌شده.',
    automotiveDomain: 'ecu_cybersecurity',
    missionSummaryFa: 'تبارشناسی یکپارچه ECUهای ایران و چین در ۶ فصل با ادغام زیان‌صفر، معماری سخت‌افزار، پروگرامرها، Immo-Off و ریکاوری بریک.',
  },
  'vol-ref-05-advanced-remap-winols': {
    id: 'vol-ref-05-advanced-remap-winols',
    volumeNumber: 5,
    title: 'جلد ۵: مبانی مهندسی ریمپ، باینری/هگز، محوریابی، WinOLS / TNM / DAMOS و زنجیرهٔ گشتاورمدار',
    shortLabelFa: 'مبانی مهندسی ریمپ و WinOLS / DAMOS',
    description:
      'فلسفه استیج‌های ریمپ و چک‌لیست ۱۱گانه پیش از ریمپ، حساب باینری/هگز و Endianness (LoHi/HiLo)، الفبای محوریابی و ساختار A2L/DAMOS/KP/TNM، زنجیره گشتاورمدار ۸ ناحیه جرقه، استخراج دستی جداول، کنترل ناک/EGT و قوانین ضدقفل NOREAD.',
    automotiveDomain: 'remap_foundations',
    missionSummaryFa: 'مرجع واحد تمام مبانی مهندسی ریمپ، باینری، محوریابی، WinOLS/TNM/DAMOS و چک‌لیست پیش‌تست بدون تداخل با کالیبراسیون خودروبه‌خودرو.',
  },
  'vol-ref-06-transmission-chassis-ev': {
    id: 'vol-ref-06-transmission-chassis-ev',
    volumeNumber: 6,
    title: 'جلد ۶: گیربکس (AT / CVT / DCT) و شاسی، تعلیق، فرمان و ترمز (ABS / ESP / EPS)',
    shortLabelFa: 'گیربکس و سیستم‌های شاسی',
    description:
      'معماری، ساعت هیدرولیک و کنترلرهای گیربکس اتوماتیک (AT/CVT/AL4) و دوکلاچه (DCT خشک و تر)، سیستم‌های کنترل پایداری ABS/ESP، سنسور زاویه فرمان SAS و فرمان برقی EPS (بدون مباحث هیبرید/EV).',
    automotiveDomain: 'chassis_brakes',
    missionSummaryFa: 'منحصراً گیربکس (AT/CVT/DCT)، سیستم تعلیق، فرمان و ترمز (تمام سرفصل‌های هیبرید و برقی به جلد ۸ منتقل شده است).',
  },
  'vol-ref-07-body-hvac-adas': {
    id: 'vol-ref-07-body-hvac-adas',
    volumeNumber: 7,
    title: 'جلد ۷: بدنه (BCM / Keyless)، تهویه مطبوع (HVAC)، ایمنی (SRS) و سامانه‌های ADAS',
    shortLabelFa: 'بدنه، HVAC و ADAS',
    description:
      'الکترونیک بدنه (BCM، PEPS و مدیریت جریان خواب)، سایکل تبرید HVAC (R134a / R1234yf)، سیستم ایمنی کیسه هوا (SRS Airbag / Crash Data) و کالیبراسیون استاتیک و پویای رادار/دوربین ADAS.',
    automotiveDomain: 'body_hvac',
    missionSummaryFa: 'الکترونیک بدنه، تهویه مطبوع، ایربگ SRS و کالیبراسیون ADAS.',
  },
  'vol-ref-08-hybrid-ev': {
    id: 'vol-ref-08-hybrid-ev',
    volumeNumber: 8,
    title: 'جلد ۸: خودروهای هیبریدی و برقی (HEV / PHEV / EV / BMS / Inverter)',
    shortLabelFa: 'هیبریدی و برقی (EV)',
    description:
      'ایمنی ولتاژ بالا (HV 500Ω/V · LOTO)، کنترلرهای HCU/VCU/MCU/BMS، اینورترهای IGBT/SiC، مبدل DC-DC، شارژر OBC/CCS2 و ترمز احیاکننده برای کل ناوگان هیبرید و برقی ایران و جهان.',
    automotiveDomain: 'hybrid_ev',
    missionSummaryFa: 'مرجع یکپارچه خودروهای هیبریدی و برقی شامل تمام فصول منتقل‌شده از جلد ۶.',
  },
  'vol-master-09-test-tools-dyno': {
    id: 'vol-master-09-test-tools-dyno',
    volumeNumber: 9,
    title: 'جلد ۹: داینومتر، ابزارهای تست، لاگ‌گیری و تحلیل گراف',
    shortLabelFa: 'داینومتر، لاگ‌گیری و تحلیل گراف',
    description:
      'فیزیک داینومترهای اینرسی و ترمزدار، استانداردهای تصحیح SAE/DIN، تحلیل منحنی‌های گشتاور/توان، سنسور وایدبند LSU 4.9، دیتالاگینگ، ابزار تست ناک/EGT و درگی (Dragy).',
    automotiveDomain: 'test_tools_dyno',
    missionSummaryFa: 'مرجع یکپارچه تست موتور روی داینو، دیتالاگینگ و تحلیل گراف بدون تکرار مطالب ریمپ عملی جلد ۱۰.',
  },
  'vol-master-10-remap-tuning-winols': {
    id: 'vol-master-10-remap-tuning-winols',
    volumeNumber: 10,
    title: 'جلد ۱۰: دایره‌المعارف کالیبراسیون عملی خودروبه‌خودرو و ECUبه‌ECU (بازار ایران و چین)',
    shortLabelFa: 'کالیبراسیون عملی ایران و چین',
    description:
      'اطلس کاربردی کالیبراسیون پلتفرم به پلتفرم خودروهای ایران و چین: بوش ME7.4.4/ME7.4.9/ME17، والئو J34/PL4، خانواده زیمنس/کروز (M15، XU7، TU5، EF7 CBAR/CVR، XU7 Plus)، کالیبراسیون NA/CVVT/لوازمی/توربو/TGDI و پرونده کلینیکی ذوب توربو دنا.',
    automotiveDomain: 'remap_tuning',
    missionSummaryFa: 'منحصراً کالیبراسیون عملی خودروبه‌خودرو و ECUبه‌ECU بازار ایران و چین (تمام مبانی عمومی WinOLS/باینری به جلد ۵ منتقل شده است).',
  },
};

export const VOL4_UNIFIED_HISTORY_CHAPTER_IDS = {
  CH1_ECU_HW_AND_TIMELINE: 'ch-v4-hist-01-ecu-hw-arch-iran-timeline',
  CH2_SAGEM_VALEO: 'ch-v4-hist-02-sagem-valeo-psa',
  CH3_BOSCH_LINEAGE: 'ch-v4-hist-03-bosch-iran-lineage',
  CH4_SIEMENS_CROUSE_CNG: 'ch-v4-hist-04-siemens-crouse-continental-cng',
  CH5_MODERN_IRAN_CHINA_DELPHI: 'ch-v4-hist-05-modern-iran-china-delphi-gdi',
  CH6_IMMO_AND_BRICK_RECOVERY: 'ch-v4-hist-06-immo-immooff-brick-recovery',
} as const;

/**
 * Canonical Redirect Map from every legacy/moved/merged/split chapter ID to its single authoritative home.
 */
export const CANONICAL_CHAPTER_REDIRECT_MAP: Record<string, CanonicalRedirectEntry> = {
  // --- 1. Moves & Merges out of Vol 10 (Remap Book) ---
  'ch-remap-01': {
    legacyChapterId: 'ch-remap-01',
    legacyVolumeId: 'vol-master-10-remap-tuning-winols',
    sourceTitleFa: 'فصل ۱ مجلد کالیبراسیون: مبانی موتور و احتراق',
    canonicalVolumeId: 'vol-ref-01-engine-mechanics',
    canonicalChapterId: 'vol-ref-01-engine-mechanics-ch-1',
    canonicalAnchorId: 'merged-ch-remap-01',
    targetTitleFa: 'جلد ۱ · فصل ۱ تا ۷ (بازآرایی ده‌فصلی) و انتقال بخش‌های WinOLS به جلد ۵',
    mergeType: 'split_routed',
    reasonFa: 'مبانی فیزیکی موتور و احتراق به فصول متناسب ۱ تا ۷ جلد ۱ و بخش‌های کالیبراسیون WinOLS (۱-۶ تا ۱-۱۱ و ۱-۱۲) با حفظ ۱۰۰٪ داده‌ها به جلد ۵ منتقل شدند.',
    secondaryTargets: [
      {
        volumeId: 'vol-ref-01-engine-mechanics',
        chapterId: 'vol-ref-01-engine-mechanics-ch-4',
        anchorId: 'vol1-ch4-deadtime-sqrt-law',
        labelFa: 'مبانی لاندا و AFR در تمام‌گاز ← جلد ۱ (فصل ۴: سوخت‌رسانی)',
      },
      {
        volumeId: 'vol-ref-01-engine-mechanics',
        chapterId: 'vol-ref-01-engine-mechanics-ch-7',
        anchorId: 's5a:p-theta-mbt-knock-limit',
        labelFa: 'فیزیک احتراق، ناک و آوانس/ریتارد ← جلد ۱ (فصل ۷: احتراق و جرقه)',
      },
      {
        volumeId: 'vol-ref-05-advanced-remap-winols',
        chapterId: 'vol-ref-05-advanced-remap-winols-ch-2',
        labelFa: 'کالیبراسیون WinOLS (Lambda Min/Max، Start Spark، Warmup) ← جلد ۵ (فصل کالیبراسیون)',
      },
    ],
  },
  'ch-comb-01-wot-afr-lambda-flame': {
    legacyChapterId: 'ch-comb-01-wot-afr-lambda-flame',
    legacyVolumeId: 'vol-ref-01-engine-mechanics',
    sourceTitleFa: 'دینامیک سوخت، سرعت شعله و مهندسی لاندا در تمام‌گاز (WOT AFR)',
    canonicalVolumeId: 'vol-ref-01-engine-mechanics',
    canonicalChapterId: 'vol-ref-01-engine-mechanics-ch-4',
    canonicalAnchorId: 'vol1-ch4-mmt-e85-cng',
    targetTitleFa: 'جلد ۱ · فصل ۴: سوخت‌رسانی، استوکیومتری و دینامیک لاندا (+ جداول WOT در جلد ۵)',
    mergeType: 'split_routed',
    reasonFa: 'مفاهیم فیزیکی نسبت هوا به سوخت و استراتژی سوخت در فصول ۴ و ۷ جلد ۱ ادغام و منطق جداول کالیبراسیون LAMFA/KFLBTS به جلد ۵ منتقل شدند.',
    secondaryTargets: [
      {
        volumeId: 'vol-ref-01-engine-mechanics',
        chapterId: 'vol-ref-01-engine-mechanics-ch-7',
        anchorId: 's5a:p-theta-mbt-knock-limit',
        labelFa: 'سرعت شعله و نقطه MBT ← جلد ۱ (فصل ۷)',
      },
      {
        volumeId: 'vol-ref-05-advanced-remap-winols',
        chapterId: 'vol-ref-05-advanced-remap-winols-ch-2',
        labelFa: 'منطق جداول کالیبراسیون LAMFA / KFLBTS ← جلد ۵',
      },
    ],
  },
  'ch-s5a-torque-chain-knock-plugs': {
    legacyChapterId: 'ch-s5a-torque-chain-knock-plugs',
    legacyVolumeId: 'vol-ref-01-engine-mechanics',
    sourceTitleFa: 'سشن ۵A: زنجیره گشتاورمدار، نمودار P-θ، ناک و اطلس شمع‌ها',
    canonicalVolumeId: 'vol-ref-01-engine-mechanics',
    canonicalChapterId: 'vol-ref-01-engine-mechanics-ch-7',
    canonicalAnchorId: 's5a:p-theta-mbt-knock-limit',
    targetTitleFa: 'جلد ۱ · فصل ۷: فیزیک احتراق، نمودار P-θ، ناک و اطلس شمع‌ها (+ گشتاور در فصل ۱۰)',
    mergeType: 'split_routed',
    reasonFa: 'نمودار P-θ، MBT، ناک و اطلس ۸حالته شمع‌ها به فصل ۷ جلد ۱ و مفاهیم گشتاور/توان/VE به فصل ۱۰ جلد ۱ منتقل شدند (و جزئیات کالیبراسیون به جلد ۵ رفت).',
    secondaryTargets: [
      {
        volumeId: 'vol-ref-01-engine-mechanics',
        chapterId: 'vol-ref-01-engine-mechanics-ch-10',
        anchorId: 's5a:torque-hp-ve-5252-7127',
        labelFa: 'معادلات گشتاور، توان و VE ← جلد ۱ (فصل ۱۰)',
      },
      {
        volumeId: 'vol-ref-05-advanced-remap-winols',
        chapterId: 'vol-ref-05-advanced-remap-winols-ch-2',
        labelFa: 'جداول گشتاورمدار و آوانس جرقه در WinOLS ← جلد ۵',
      },
    ],
  },
  'ch-remap-02': {
    legacyChapterId: 'ch-remap-02',
    legacyVolumeId: 'vol-master-10-remap-tuning-winols',
    sourceTitleFa: 'فصل ۲ مجلد کالیبراسیون: سنسورها و عملگرها',
    canonicalVolumeId: 'vol-ref-02-electrical-multiplex',
    canonicalChapterId: 'vol-ref-02-electrical-multiplex-ch-1',
    canonicalAnchorId: 'merged-ch-remap-02',
    targetTitleFa: 'جلد ۲ · فصل ۱: سنسورها، عملگرها و تست با اسیلوسکوپ',
    mergeType: 'union_merged',
    reasonFa: 'مباحث عمومی سنسورها و عملگرها از جلد ۱۰ به فصل ۱ جلد ۲ ادغام زیان‌صفر شد.',
  },
  'ch-remap-03': {
    legacyChapterId: 'ch-remap-03',
    legacyVolumeId: 'vol-master-10-remap-tuning-winols',
    sourceTitleFa: 'فصل ۳ مجلد کالیبراسیون: سخت‌افزار ECU',
    canonicalVolumeId: 'vol-ref-04-ecu-fundamentals',
    canonicalChapterId: VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH1_ECU_HW_AND_TIMELINE,
    canonicalAnchorId: 'merged-ch-remap-03',
    targetTitleFa: 'جلد ۴ · تبارشناسی ۱: سخت‌افزار پایه ECU، حافظه‌ها و ۴ فاز تکامل ایران',
    mergeType: 'union_merged',
    reasonFa: 'معماری سخت‌افزاری پایه ECU از جلد ۱۰ با فصل یکپارچه تبارشناسی و سخت‌افزار جلد ۴ ادغام زیان‌صفر شد.',
  },
  'ch-remap-04': {
    legacyChapterId: 'ch-remap-04',
    legacyVolumeId: 'vol-master-10-remap-tuning-winols',
    sourceTitleFa: 'فصل ۴ مجلد کالیبراسیون: مبانی مهندسی ریمپ',
    canonicalVolumeId: 'vol-ref-05-advanced-remap-winols',
    canonicalChapterId: 'ch-remap-04',
    targetTitleFa: 'جلد ۵ · مبانی مهندسی ریمپ و منطق کالیبراسیون',
    mergeType: 'moved',
    reasonFa: 'با تفکیک جلد ۵ از جلد ۱۰، تمام فصول مبانی مهندسی ریمپ و WinOLS به خانه اصلی خود در جلد ۵ منتقل شدند.',
  },
  'ch-remap-05': {
    legacyChapterId: 'ch-remap-05',
    legacyVolumeId: 'vol-master-10-remap-tuning-winols',
    sourceTitleFa: 'فصل ۵ مجلد کالیبراسیون: باینری، هگز و سازماندهی داده',
    canonicalVolumeId: 'vol-ref-05-advanced-remap-winols',
    canonicalChapterId: 'ch-remap-05',
    targetTitleFa: 'جلد ۵ · باینری، هگز، محوریابی و جداول در فایل دامپ',
    mergeType: 'moved',
    reasonFa: 'مبانی فایل‌های باینری و هگز از جلد ۱۰ به جلد ۵ منتقل شد.',
  },
  'ch-remap-06': {
    legacyChapterId: 'ch-remap-06',
    legacyVolumeId: 'vol-master-10-remap-tuning-winols',
    sourceTitleFa: 'فصل ۶ مجلد کالیبراسیون: جریان کار WinOLS 2.24 و یافتن نقشه‌ها',
    canonicalVolumeId: 'vol-ref-05-advanced-remap-winols',
    canonicalChapterId: 'ch-remap-06',
    targetTitleFa: 'جلد ۵ · جریان کار WinOLS 2.24 و محوریابی نقشه‌ها',
    mergeType: 'moved',
    reasonFa: 'آموزش ابزار WinOLS و یافتن نقشه‌ها از جلد ۱۰ به جلد ۵ منتقل شد.',
  },
  'ch-remap-07': {
    legacyChapterId: 'ch-remap-07',
    legacyVolumeId: 'vol-master-10-remap-tuning-winols',
    sourceTitleFa: 'فصل ۷ مجلد کالیبراسیون: کار با DAMOS / A2L / Map Pack',
    canonicalVolumeId: 'vol-ref-05-advanced-remap-winols',
    canonicalChapterId: 'ch-remap-07',
    targetTitleFa: 'جلد ۵ · مهندسی DAMOS، A2L و Map Pack در WinOLS',
    mergeType: 'moved',
    reasonFa: 'مباحث DAMOS و A2L به خانه تخصصی خود در جلد ۵ منتقل شد.',
  },
  'ch-remap-08': {
    legacyChapterId: 'ch-remap-08',
    legacyVolumeId: 'vol-master-10-remap-tuning-winols',
    sourceTitleFa: 'فصل ۸ مجلد کالیبراسیون: زنجیره گشتاورمدار و چک‌سام',
    canonicalVolumeId: 'vol-ref-05-advanced-remap-winols',
    canonicalChapterId: 'ch-remap-08',
    targetTitleFa: 'جلد ۵ · زنجیره گشتاورمدار، محدودکننده‌ها و چک‌سام',
    mergeType: 'moved',
    reasonFa: 'مبانی زنجیره گشتاورمدار و محاسبه چک‌سام به جلد ۵ منتقل شد.',
  },
  'ch-remap-10': {
    legacyChapterId: 'ch-remap-10',
    legacyVolumeId: 'vol-master-10-remap-tuning-winols',
    sourceTitleFa: 'فصل ۱۰ مجلد کالیبراسیون: داینومتر و لاگ‌گیری پارامترها',
    canonicalVolumeId: 'vol-master-09-test-tools-dyno',
    canonicalChapterId: 'vol9_l10',
    canonicalAnchorId: 'merged-ch-remap-10',
    targetTitleFa: 'جلد ۹ · داینومتر و اصول جامع لاگ‌گیری و تحلیل گراف',
    mergeType: 'union_merged',
    reasonFa: 'فصل داینو و لاگ‌گیری از جلد ۱۰ به جلد ۹ (خانه اصلی ابزار تست و داینومتر) ادغام زیان‌صفر شد.',
  },
  'ch-remap-25-dena-turbo-melt-case': {
    legacyChapterId: 'ch-remap-25-dena-turbo-melt-case',
    legacyVolumeId: 'vol-master-10-remap-tuning-winols',
    sourceTitleFa: 'فصل ۲۵: پرونده کلینیکی ذوب شدن توربوشارژر دنا پلاس و تناقض AFR / EGT',
    canonicalVolumeId: 'vol-master-10-remap-tuning-winols',
    canonicalChapterId: 'vol10_l20',
    canonicalAnchorId: 'dena-turbo-melt-case',
    targetTitleFa: 'جلد ۱۰ · درس ۲۰: کالیبراسیون توربوشارژ و TGDI + پرونده کلینیکی ذوب توربو دنا',
    mergeType: 'union_merged',
    reasonFa: 'مطابق نقشه هم‌ترازی جلد ۱۰، پرونده کلینیکی ذوب توربو دنا به‌عنوان مطالعه موردی پایانی فصل پیشرانه‌های توربو/TGDI درج شد.',
  },

  // --- 2. Session 5A Moves & Splits ---
  'ch-s5a-remap-philosophy-stages': {
    legacyChapterId: 'ch-s5a-remap-philosophy-stages',
    legacyVolumeId: 'vol-master-10-remap-tuning-winols',
    sourceTitleFa: 'فلسفه ریمپ، شکاف یورو ۵ و استیج‌های ۱ تا ۳ (سشن ۵A)',
    canonicalVolumeId: 'vol-ref-05-advanced-remap-winols',
    canonicalChapterId: 'ch-s5a-remap-philosophy-stages',
    targetTitleFa: 'جلد ۵ · فلسفه ریمپ، شکاف NEDC/یورو ۵، استیج‌ها و تلفات گشتاور',
    mergeType: 'moved',
    reasonFa: 'فصل فلسفه و مبانی عمومی ریمپ از جلد ۱۰ به جلد ۵ منتقل شد.',
  },
  'ch-s5a-ecu-binary-hex-endian': {
    legacyChapterId: 'ch-s5a-ecu-binary-hex-endian',
    legacyVolumeId: 'vol-ref-04-ecu-fundamentals',
    sourceTitleFa: 'مبانی باینری، هگز و ترتیب بایت LoHi/HiLo (سشن ۵A)',
    canonicalVolumeId: 'vol-ref-05-advanced-remap-winols',
    canonicalChapterId: 'ch-s5a-ecu-binary-hex-endian',
    targetTitleFa: 'جلد ۵ · باینری، هگز، Endianness (LoHi/HiLo) و بافر ۸/۱۶ بیتی',
    mergeType: 'moved',
    reasonFa: 'فصل کار با داده‌های باینری و هگز از جلد ۴ به جلد ۵ (مبانی باینری/هگز و محوریابی) منتقل شد.',
  },
  'ch-s5a-static-checklist-mux-immo': {
    legacyChapterId: 'ch-s5a-static-checklist-mux-immo',
    legacyVolumeId: 'vol-ref-03-diagnostics-dtc',
    sourceTitleFa: 'چک‌لیست استاتیک ۱۱گانه پیش از ریمپ، مالتی‌پلکس و ایموبلایزر',
    canonicalVolumeId: 'vol-ref-05-advanced-remap-winols',
    canonicalChapterId: 'ch-s5a-static-checklist-mux-immo',
    canonicalAnchorId: 's5a:preremap-11-point-checklist',
    targetTitleFa: 'جلد ۵ · چک‌لیست ۱۱گانه پیش از ریمپ و منوی ۱۰گانه خدمات کالیبراسیون',
    mergeType: 'split_routed',
    reasonFa: 'چک‌لیست ۱۱گانه پیش از ریمپ از جلد ۳ به جلد ۵ منتقل شد؛ نودهای مالتی‌پلکس در جلد ۲ و ایموبلایزر در جلد ۴ تثبیت شدند.',
    secondaryTargets: [
      {
        volumeId: 'vol-ref-02-electrical-multiplex',
        chapterId: 'vol-ref-02-electrical-multiplex-ch-2',
        anchorId: 's5a:multiplex-7nodes-diagnostics',
        labelFa: 'بخش تشخیص نودهای مالتی‌پلکس ← جلد ۲ (فصل مالتی‌پلکس)',
      },
      {
        volumeId: 'vol-ref-04-ecu-fundamentals',
        chapterId: VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH6_IMMO_AND_BRICK_RECOVERY,
        anchorId: 's5a:immobilizer-5step-protocol',
        labelFa: 'پروتکل ۵مرحله‌ای ایموبلایزر ← جلد ۴ (ایموبلایزر و ریکاوری)',
      },
    ],
  },
  'ch-s5a-mechanical-fuel-basemap': {
    legacyChapterId: 'ch-s5a-mechanical-fuel-basemap',
    legacyVolumeId: 'vol-ref-03-diagnostics-dtc',
    sourceTitleFa: 'تست کمپرس، مدار سوخت، Base Map و دریچه گاز بزرگ‌تر (سشن ۵A)',
    canonicalVolumeId: 'vol-ref-01-engine-mechanics',
    canonicalChapterId: 'vol-ref-01-engine-mechanics-ch-3',
    canonicalAnchorId: 's5a:dry-wet-compression-10pct',
    targetTitleFa: 'جلد ۱ · فصل ۳: آزمون‌های سلامت مکانیکی، کمپرس خشک/تر و لیک‌داون',
    mergeType: 'split_routed',
    reasonFa: 'آزمون کمپرس خشک/تر و سلامت مکانیکی به فصل ۳ جلد ۱، مدار سوخت سه‌گانه به فصل ۴ جلد ۱، انتقال قدرت به فصل ۹ جلد ۱ و ساخت Base Map/دریچه بزرگ‌تر به فصل ۹ جلد ۱۰ منتقل شدند.',
    secondaryTargets: [
      {
        volumeId: 'vol-ref-01-engine-mechanics',
        chapterId: 'vol-ref-01-engine-mechanics-ch-4',
        anchorId: 's5a:fuel-system-3tests-bar-lh',
        labelFa: 'آزمون سه‌گانه سوخت‌رسانی ← جلد ۱ (فصل ۴)',
      },
      {
        volumeId: 'vol-master-10-remap-tuning-winols',
        chapterId: 'ch-remap-09',
        anchorId: 's5a:basemap-safe-zone-5-10pct',
        labelFa: 'ساخت Base Map و کالیبراسیون دریچه بزرگ‌تر ← جلد ۱۰ (فصل خودروهای لوازمی)',
      },
    ],
  },

  // --- 3. Session 5B Splits (Post-Remap Crisis vs Brick Recovery & Immo-Off) ---
  'ch-s5b-post-remap-crisis-relearn': {
    legacyChapterId: 'ch-s5b-post-remap-crisis-relearn',
    legacyVolumeId: 'vol-master-10-remap-tuning-winols',
    sourceTitleFa: 'مدیریت بحران پس از ریمپ، ریلرن و ریکاوری بریک',
    canonicalVolumeId: 'vol-master-10-remap-tuning-winols',
    canonicalChapterId: 'ch-s5b-post-remap-crisis-relearn',
    canonicalAnchorId: 's5b:idle-hunting-2x2-revert-formula',
    targetTitleFa: 'جلد ۱۰ · ریلرن خودروی کروز/اکومکس، رفع هانتینگ و برش دریچه بالای ۵۰۰۰ RPM',
    mergeType: 'split_routed',
    reasonFa: 'پروتکل‌های ریکاوری ECU بریک‌شده و تله ناک پنهان Immo-Off به فصل ۶ جلد ۴ منتقل و مباحث عملی خودروهای داخلی در جلد ۱۰ نگهداری شد.',
    secondaryTargets: [
      {
        volumeId: 'vol-ref-04-ecu-fundamentals',
        chapterId: VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH6_IMMO_AND_BRICK_RECOVERY,
        anchorId: 's5b:brick-triage-euro45-boot-mask-rom',
        labelFa: 'ریکاوری ECU بریک‌شده (Boot/JTAG/Mask ROM) و Immo-Off ← جلد ۴',
      },
    ],
  },

  // --- 4. Vol 4 Genealogy Union-Merge (6 Unified Chapters) & Immo Transfer from Vol 2 ---
  'ch-ecu14-l01': {
    legacyChapterId: 'ch-ecu14-l01',
    legacyVolumeId: 'vol-ref-04-ecu-fundamentals',
    sourceTitleFa: 'کتاب ۱۴ درسی · درس ۱: پیش‌تاریخی و نخستین ECUها (۱۳۷۱–۱۳۷۷)',
    canonicalVolumeId: 'vol-ref-04-ecu-fundamentals',
    canonicalChapterId: VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH1_ECU_HW_AND_TIMELINE,
    targetTitleFa: 'جلد ۴ · تبارشناسی ۱: سخت‌افزار پایه ECU، حافظه‌ها و ۴ فاز تکامل ایران (۱۳۷۱–۱۴۰۵)',
    mergeType: 'union_merged',
    reasonFa: 'ادغام زیان‌صفر تبارشناسی پایه ECUهای ایران با حفظ ۱۰۰٪ نکات منحصربه‌فرد در ۶ فصل واحد جلد ۴.',
  },
  'ch-ecu14-l02': {
    legacyChapterId: 'ch-ecu14-l02',
    legacyVolumeId: 'vol-ref-04-ecu-fundamentals',
    sourceTitleFa: 'کتاب ۱۴ درسی · درس ۲: نخستین انژکتورهای داخلی و SL96/S2000 اولیه',
    canonicalVolumeId: 'vol-ref-04-ecu-fundamentals',
    canonicalChapterId: VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH1_ECU_HW_AND_TIMELINE,
    targetTitleFa: 'جلد ۴ · تبارشناسی ۱: سخت‌افزار پایه ECU، حافظه‌ها و ۴ فاز تکامل ایران (۱۳۷۱–۱۴۰۵)',
    mergeType: 'union_merged',
    reasonFa: 'ادغام زیان‌صفر درس ۱ و ۲ با تایم‌لاین ۴ فاز و سخت‌افزار پایه در فصل اول تبارشناسی جلد ۴.',
  },
  'ch-s4-iran-china-4phase-timeline': {
    legacyChapterId: 'ch-s4-iran-china-4phase-timeline',
    legacyVolumeId: 'vol-ref-04-ecu-fundamentals',
    sourceTitleFa: 'تایم‌لاین ۴ فاز ایران، چین و وارداتی (سشن ۴)',
    canonicalVolumeId: 'vol-ref-04-ecu-fundamentals',
    canonicalChapterId: VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH1_ECU_HW_AND_TIMELINE,
    targetTitleFa: 'جلد ۴ · تبارشناسی ۱ و ۵: ماتریس ۴ فاز تکامل ایران و نسل مدرن/چینی',
    mergeType: 'split_routed',
    reasonFa: 'بخش‌های فاز ۱–۳ در فصل اول تبارشناسی و بخش‌های فاز ۴/چینی/وارداتی در فصل پنجم تبارشناسی جلد ۴ ادغام زیان‌صفر شدند.',
    secondaryTargets: [
      {
        volumeId: 'vol-ref-04-ecu-fundamentals',
        chapterId: VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH5_MODERN_IRAN_CHINA_DELPHI,
        anchorId: 's4:timeline:china-delphi',
        labelFa: 'فاز چهارم ایران، دلفی چین و کره‌ای/وارداتی ← تبارشناسی ۵ جلد ۴',
      },
    ],
  },
  'ch-ecu14-l03': {
    legacyChapterId: 'ch-ecu14-l03',
    legacyVolumeId: 'vol-ref-04-ecu-fundamentals',
    sourceTitleFa: 'کتاب ۱۴ درسی · درس ۳: ساژم و والئو PSA',
    canonicalVolumeId: 'vol-ref-04-ecu-fundamentals',
    canonicalChapterId: VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH2_SAGEM_VALEO,
    targetTitleFa: 'جلد ۴ · تبارشناسی ۲: خانواده جامع ساژم و والئو PSA (SL96 تا V46.11 و J34/J35)',
    mergeType: 'union_merged',
    reasonFa: 'ادغام زیان‌صفر خانواده ساژم و والئو بین کتاب ۱۴ درسی و سشن ۴ در فصل دوم تبارشناسی جلد ۴.',
  },
  'ch-s4-sagem-valeo-sl96-v46': {
    legacyChapterId: 'ch-s4-sagem-valeo-sl96-v46',
    legacyVolumeId: 'vol-ref-04-ecu-fundamentals',
    sourceTitleFa: 'ساژم و والئو از SL96 تا V46.11 و مدار بردهای رزین‌دار (سشن ۴)',
    canonicalVolumeId: 'vol-ref-04-ecu-fundamentals',
    canonicalChapterId: VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH2_SAGEM_VALEO,
    targetTitleFa: 'جلد ۴ · تبارشناسی ۲: خانواده جامع ساژم و والئو PSA (SL96 تا V46.11 و J34/J35)',
    mergeType: 'union_merged',
    reasonFa: 'ادغام زیان‌صفر با حفظ کامل آی‌سی‌ها، کدهای خطای S2000، جامپر منفی ۴۰ و تفاوت والئو PL4/J34/V46.',
  },
  'ch-ecu14-l04': {
    legacyChapterId: 'ch-ecu14-l04',
    legacyVolumeId: 'vol-ref-04-ecu-fundamentals',
    sourceTitleFa: 'کتاب ۱۴ درسی · درس ۴: تکامل خانواده بوش در ایران',
    canonicalVolumeId: 'vol-ref-04-ecu-fundamentals',
    canonicalChapterId: VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH3_BOSCH_LINEAGE,
    targetTitleFa: 'جلد ۴ · تبارشناسی ۳: دودمان جامع خانواده بوش ایران (MP5.2 تا ME17.9.71 و مرجع ۲۷نکته‌ای)',
    mergeType: 'union_merged',
    reasonFa: 'ادغام زیان‌صفر تبارشناسی بوش بین درس ۴ و مرجع ۲۷نکته‌ای سشن ۳ همراه با حفظ کامل جدول ۱۶ ستونه.',
  },
  'ch-nb5-bosch-27pt-reference': {
    legacyChapterId: 'ch-nb5-bosch-27pt-reference',
    legacyVolumeId: 'vol-ref-04-ecu-fundamentals',
    sourceTitleFa: 'مرجع ۲۷ نکته‌ای بوش ایران (سشن ۳)',
    canonicalVolumeId: 'vol-ref-04-ecu-fundamentals',
    canonicalChapterId: VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH3_BOSCH_LINEAGE,
    targetTitleFa: 'جلد ۴ · تبارشناسی ۳: دودمان جامع خانواده بوش ایران (MP5.2 تا ME17.9.71 و مرجع ۲۷نکته‌ای)',
    mergeType: 'union_merged',
    reasonFa: 'ادغام زیان‌صفر مرجع ۲۷نکته‌ای بوش و جدول ۱۶ستونه در فصل سوم تبارشناسی جلد ۴.',
  },
  'ch-ecu14-l05': {
    legacyChapterId: 'ch-ecu14-l05',
    legacyVolumeId: 'vol-ref-04-ecu-fundamentals',
    sourceTitleFa: 'کتاب ۱۴ درسی · درس ۵: زیمنس و کروز (VDO تا بدون فلش)',
    canonicalVolumeId: 'vol-ref-04-ecu-fundamentals',
    canonicalChapterId: VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH4_SIEMENS_CROUSE_CNG,
    targetTitleFa: 'جلد ۴ · تبارشناسی ۴: زیمنس، کروز، کنتیننتال، کسنس و دوگانه‌سوزهای CNG (۱۳۸۴–۱۴۰۵)',
    mergeType: 'union_merged',
    reasonFa: 'تجمیع زیان‌صفر تبارشناسی زیمنس/کروز/CNG بین درس ۵-۶، تکامل ۲۰ساله زیمنس و سشن ۳ در فصل چهارم جلد ۴.',
  },
  'ch-ecu14-l06': {
    legacyChapterId: 'ch-ecu14-l06',
    legacyVolumeId: 'vol-ref-04-ecu-fundamentals',
    sourceTitleFa: 'کتاب ۱۴ درسی · درس ۶: ایسیوهای دوگانه‌سوز و بای‌فیول CNG',
    canonicalVolumeId: 'vol-ref-04-ecu-fundamentals',
    canonicalChapterId: VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH4_SIEMENS_CROUSE_CNG,
    targetTitleFa: 'جلد ۴ · تبارشناسی ۴: زیمنس، کروز، کنتیننتال، کسنس و دوگانه‌سوزهای CNG (۱۳۸۴–۱۴۰۵)',
    mergeType: 'union_merged',
    reasonFa: 'ادغام زیان‌صفر خانواده بای‌فیول LZNF، CGD و CNG با محور زیمنس و کروز در فصل چهارم تبارشناسی جلد ۴.',
  },
  'ch-siemens-hw-evolution': {
    legacyChapterId: 'ch-siemens-hw-evolution',
    legacyVolumeId: 'vol-ref-04-ecu-fundamentals',
    sourceTitleFa: 'تکامل ۲۰ ساله زیمنس، الفبای کروز و عصر بدون فلش 9B00',
    canonicalVolumeId: 'vol-ref-04-ecu-fundamentals',
    canonicalChapterId: VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH4_SIEMENS_CROUSE_CNG,
    targetTitleFa: 'جلد ۴ · تبارشناسی ۴: زیمنس، کروز، کنتیننتال، کسنس و دوگانه‌سوزهای CNG (۱۳۸۴–۱۴۰۵)',
    mergeType: 'union_merged',
    reasonFa: 'ادغام زیان‌صفر سخت‌افزار ۴۴/۴۸ پین زیمنس، الفبای ۸حرفی کروز، تله CCX و عصر بدون فلش در فصل چهارم تبارشناسی جلد ۴.',
  },
  'ch-nb5-siemens-cgd-kesens': {
    legacyChapterId: 'ch-nb5-siemens-cgd-kesens',
    legacyVolumeId: 'vol-ref-04-ecu-fundamentals',
    sourceTitleFa: 'زیمنس CGD، کسنس، اکومکس و CIX34/CIX48 (سشن ۳)',
    canonicalVolumeId: 'vol-ref-04-ecu-fundamentals',
    canonicalChapterId: VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH4_SIEMENS_CROUSE_CNG,
    targetTitleFa: 'جلد ۴ · تبارشناسی ۴: زیمنس، کروز، کنتیننتال، کسنس و دوگانه‌سوزهای CNG (۱۳۸۴–۱۴۰۵)',
    mergeType: 'union_merged',
    reasonFa: 'ادغام زیان‌صفر نکات CGD، مقاومت ۱ کیلواهم، کلون کسنس و Immo-Off زیمنس در فصل چهارم و ششم جلد ۴.',
  },
  'ch-ecu14-l07': {
    legacyChapterId: 'ch-ecu14-l07',
    legacyVolumeId: 'vol-ref-04-ecu-fundamentals',
    sourceTitleFa: 'کتاب ۱۴ درسی · درس ۷: سازندگان مستقل ایرانی (کروز، عظام، کسنس، ساگا)',
    canonicalVolumeId: 'vol-ref-04-ecu-fundamentals',
    canonicalChapterId: VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH5_MODERN_IRAN_CHINA_DELPHI,
    targetTitleFa: 'جلد ۴ · تبارشناسی ۵: نسل جدید داخلی، چینی (بوش/دلفی) و وارداتی (Sim2K/کفیکو/دنسو)',
    mergeType: 'union_merged',
    reasonFa: 'ادغام زیان‌صفر دروس ۷ تا ۱۱ تاریخچه مدرن داخلی، چینی و وارداتی در فصل پنجم تبارشناسی جلد ۴.',
  },
  'ch-ecu14-l08': {
    legacyChapterId: 'ch-ecu14-l08',
    legacyVolumeId: 'vol-ref-04-ecu-fundamentals',
    sourceTitleFa: 'کتاب ۱۴ درسی · درس ۸: دنا توربو، AECS و خانواده EF7-TC',
    canonicalVolumeId: 'vol-ref-04-ecu-fundamentals',
    canonicalChapterId: VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH5_MODERN_IRAN_CHINA_DELPHI,
    targetTitleFa: 'جلد ۴ · تبارشناسی ۵: نسل جدید داخلی، چینی (بوش/دلفی) و وارداتی (Sim2K/کفیکو/دنسو)',
    mergeType: 'union_merged',
    reasonFa: 'ادغام زیان‌صفر تبارشناسی سخت‌افزاری AECS/EF7-TC در فصل پنجم جلد ۴.',
  },
  'ch-ecu14-l09': {
    legacyChapterId: 'ch-ecu14-l09',
    legacyVolumeId: 'vol-ref-04-ecu-fundamentals',
    sourceTitleFa: 'کتاب ۱۴ درسی · درس ۹: خانواده دلفی و ECUهای چینی (MT20..MT92 و ME7.8.8/MED17)',
    canonicalVolumeId: 'vol-ref-04-ecu-fundamentals',
    canonicalChapterId: VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH5_MODERN_IRAN_CHINA_DELPHI,
    targetTitleFa: 'جلد ۴ · تبارشناسی ۵: نسل جدید داخلی، چینی (بوش/دلفی) و وارداتی (Sim2K/کفیکو/دنسو)',
    mergeType: 'union_merged',
    reasonFa: 'ادغام زیان‌صفر سخت‌افزار خودروهای چینی و دلفی در فصل پنجم تبارشناسی جلد ۴.',
  },
  'ch-ecu14-l10': {
    legacyChapterId: 'ch-ecu14-l10',
    legacyVolumeId: 'vol-ref-04-ecu-fundamentals',
    sourceTitleFa: 'کتاب ۱۴ درسی · درس ۱۰: ECUهای کره‌ای و ژاپنی وارداتی',
    canonicalVolumeId: 'vol-ref-04-ecu-fundamentals',
    canonicalChapterId: VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH5_MODERN_IRAN_CHINA_DELPHI,
    targetTitleFa: 'جلد ۴ · تبارشناسی ۵: نسل جدید داخلی، چینی (بوش/دلفی) و وارداتی (Sim2K/کفیکو/دنسو)',
    mergeType: 'union_merged',
    reasonFa: 'ادغام زیان‌صفر Sim2K، کفیکو و دنسو در فصل پنجم تبارشناسی جلد ۴.',
  },
  'ch-ecu14-l11': {
    legacyChapterId: 'ch-ecu14-l11',
    legacyVolumeId: 'vol-ref-04-ecu-fundamentals',
    sourceTitleFa: 'کتاب ۱۴ درسی · درس ۱۱: جمع‌بندی نقشه راه سخت‌افزاری ۱۴۰۵',
    canonicalVolumeId: 'vol-ref-04-ecu-fundamentals',
    canonicalChapterId: VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH5_MODERN_IRAN_CHINA_DELPHI,
    targetTitleFa: 'جلد ۴ · تبارشناسی ۵: نسل جدید داخلی، چینی (بوش/دلفی) و وارداتی (Sim2K/کفیکو/دنسو)',
    mergeType: 'union_merged',
    reasonFa: 'ادغام زیان‌صفر نقشه راه ۱۴۰۵ در فصل پنجم تبارشناسی جلد ۴.',
  },
  'ch-nb5-immo-multiplex': {
    legacyChapterId: 'ch-nb5-immo-multiplex',
    legacyVolumeId: 'vol-ref-02-electrical-multiplex',
    sourceTitleFa: 'ایموبلایزر، Immo-Off و خطاهای شبکه مالتی‌پلکس (سشن ۳)',
    canonicalVolumeId: 'vol-ref-04-ecu-fundamentals',
    canonicalChapterId: VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH6_IMMO_AND_BRICK_RECOVERY,
    targetTitleFa: 'جلد ۴ · تبارشناسی ۶: امنیت، ایموبلایزر، Immo-Off و ریکاوری ECU بریک‌شده',
    mergeType: 'split_routed',
    reasonFa: 'بخش‌های ایموبلایزر و Immo-Off از جلد ۲ به فصل ۶ جلد ۴ منتقل شد؛ عیب‌یابی خالص شبکه مالتی‌پلکس در جلد ۲ فصل ۲ یکپارچه شد.',
    secondaryTargets: [
      {
        volumeId: 'vol-ref-02-electrical-multiplex',
        chapterId: 'vol-ref-02-electrical-multiplex-ch-2',
        anchorId: 'nb5-multiplex-section',
        labelFa: 'بخش خالص مالتی‌پلکس ← جلد ۲ (فصل شبکه مالتی‌پلکس)',
      },
    ],
  },

  // --- 5. Bakhsh1 & Bakhsh2 Moves (00, l01, l02 -> Vol 5; l03..l09 remain in Vol 10) ---
  'ch-bakhsh-00-roadmap-audit': {
    legacyChapterId: 'ch-bakhsh-00-roadmap-audit',
    legacyVolumeId: 'vol-master-10-remap-tuning-winols',
    sourceTitleFa: 'دایره‌المعارف زیمنس · بخش ۰: نقشه راه جامع ۲۲ فصلی و ماتریس ممیزی ۴۰ فصل',
    canonicalVolumeId: 'vol-ref-05-advanced-remap-winols',
    canonicalChapterId: 'ch-bakhsh-00-roadmap-audit',
    targetTitleFa: 'جلد ۵ · نقشه راه و ماتریس ممیزی مرجع WinOLS و TNM',
    mergeType: 'moved',
    reasonFa: 'طبق تفکیک جلد ۵ و ۱۰، نقشه راه و مبانی الفبای WinOLS/TNM از مجموعه زیمنس به جلد ۵ منتقل شد.',
  },
  'ch-bakhsh-l01': {
    legacyChapterId: 'ch-bakhsh-l01',
    legacyVolumeId: 'vol-master-10-remap-tuning-winols',
    sourceTitleFa: 'دایره‌المعارف زیمنس · درس ۱: پیش‌نیازهای الکترونیکی، حافظه EEPROM و دانلود TNM',
    canonicalVolumeId: 'vol-ref-05-advanced-remap-winols',
    canonicalChapterId: 'ch-bakhsh-l01',
    targetTitleFa: 'جلد ۵ · پیش‌نیازهای الکترونیکی، حافظه 18000، سلسله‌مراتب WinOLS و دانلود ایمن TNM',
    mergeType: 'moved',
    reasonFa: 'آموزش عمومی هگز، RAM/Flash/EEPROM و پروتکل دانلود WinOLS/TNM به جلد ۵ منتقل شد.',
  },
  'ch-bakhsh-l02': {
    legacyChapterId: 'ch-bakhsh-l02',
    legacyVolumeId: 'vol-master-10-remap-tuning-winols',
    sourceTitleFa: 'دایره‌المعارف زیمنس · درس ۲: اصول ناوبری 2D/3D، محوریابی FCE6 و سنگ روزتای تطبیقی',
    canonicalVolumeId: 'vol-ref-05-advanced-remap-winols',
    canonicalChapterId: 'ch-bakhsh-l02',
    targetTitleFa: 'جلد ۵ · اصول ناوبری 2D/3D، الگوریتم محوریابی FCE6 و نگاشت TNM ⟷ WinOLS',
    mergeType: 'moved',
    reasonFa: 'بخش الفبای محوریابی (FCE6 و 2D/3D) از جلد ۱۰ به خانه تخصصی خود در جلد ۵ منتقل شد.',
  },

  // --- 6. Hybrid/EV (Vol 6 -> Vol 8) & K-Line vs P2P (Vol 2 Ch 2 Head) ---
  'vol-ref-06-transmission-chassis-ev-ch-2': {
    legacyChapterId: 'vol-ref-06-transmission-chassis-ev-ch-2',
    legacyVolumeId: 'vol-ref-06-transmission-chassis-ev',
    sourceTitleFa: 'فصل قدیمی ۲ جلد ۶: خودروهای هیبریدی و برقی',
    canonicalVolumeId: 'vol-ref-08-hybrid-ev',
    canonicalChapterId: 'vol-ref-08-hybrid-ev-ch-1',
    targetTitleFa: 'جلد ۸ · ایمنی ولتاژ بالا، BMS و معماری خودروهای هیبریدی و برقی',
    mergeType: 'union_merged',
    reasonFa: 'تمام سرفصل‌های هیبرید و برقی از جلد ۶ به جلد ۸ (خانه انحصاری هیبریدی و برقی) منتقل شدند.',
  },
  'ch-ecu14-l14': {
    legacyChapterId: 'ch-ecu14-l14',
    legacyVolumeId: 'vol-ref-06-transmission-chassis-ev',
    sourceTitleFa: 'کتاب ۱۴ درسی · درس ۱۴: کنترلرهای هیبرید، پلاگین‌هیبرید و برقی (HCU / VCU / BMS)',
    canonicalVolumeId: 'vol-ref-08-hybrid-ev',
    canonicalChapterId: 'ch-ecu14-l14',
    targetTitleFa: 'جلد ۸ · درس ۱۴: کنترلرهای هیبرید و برقی (HCU / VCU / BMS) و ایمنی HV',
    mergeType: 'moved',
    reasonFa: 'فصل کنترلرهای هیبرید و برقی (چین و ایران) به طور کامل از جلد ۶ به جلد ۸ منتقل شد.',
  },
  'ch-net-03-kline-vs-p2p': {
    legacyChapterId: 'ch-net-03-kline-vs-p2p',
    legacyVolumeId: 'vol-ref-02-electrical-multiplex',
    sourceTitleFa: 'فصل ۳ جلد ۲: خط ارتباطی K-Line (ISO 9141/14230) در برابر P2P',
    canonicalVolumeId: 'vol-ref-02-electrical-multiplex',
    canonicalChapterId: 'vol-ref-02-electrical-multiplex-ch-2',
    canonicalAnchorId: 'kline-vs-p2p-protocol',
    targetTitleFa: 'جلد ۲ · فصل ۲: لایه ارتباطی K-Line در برابر P2P و معماری شبکه‌های مالتی‌پلکس',
    mergeType: 'union_merged',
    reasonFa: 'محتوای تخصصی K-Line در برابر P2P در ابتدای فصل شبکه مالتی‌پلکس جلد ۲ ادغام زیان‌صفر شد.',
  },
};

/**
 * Anchor-level overrides for split-routed chapters where specific sub-topics
 * belong to a secondary canonical volume/chapter.
 */
const ANCHOR_SPLIT_OVERRIDES: Record<
  string,
  { volumeId: string; chapterId: string; reasonFa?: string }
> = {
  // ch-s5a-mechanical-fuel-basemap -> Compression -> Vol 1 Ch 3, Fuel -> Vol 1 Ch 4, Base Map & Throttle -> Vol 10 ch-remap-09
  's5a:dry-wet-compression-10pct': {
    volumeId: 'vol-ref-01-engine-mechanics',
    chapterId: 'vol-ref-01-engine-mechanics-ch-3',
  },
  's5a:fuel-system-3tests-bar-lh': {
    volumeId: 'vol-ref-01-engine-mechanics',
    chapterId: 'vol-ref-01-engine-mechanics-ch-4',
  },
  's5a:p-theta-mbt-knock-limit': {
    volumeId: 'vol-ref-01-engine-mechanics',
    chapterId: 'vol-ref-01-engine-mechanics-ch-7',
  },
  's5a:torque-hp-ve-5252-7127': {
    volumeId: 'vol-ref-01-engine-mechanics',
    chapterId: 'vol-ref-01-engine-mechanics-ch-10',
  },
  's5a:basemap-safe-zone-5-10pct': {
    volumeId: 'vol-master-10-remap-tuning-winols',
    chapterId: 'ch-remap-09',
  },
  's5a:oversized-throttle-tps-50-60': {
    volumeId: 'vol-master-10-remap-tuning-winols',
    chapterId: 'ch-remap-09',
  },
  // ch-s5a-static-checklist-mux-immo -> Multiplex goes to Vol 2 ch-2, Immo goes to Vol 4 ch-6
  's5a:multiplex-7nodes-diagnostics': {
    volumeId: 'vol-ref-02-electrical-multiplex',
    chapterId: 'vol-ref-02-electrical-multiplex-ch-2',
  },
  's5a:immobilizer-5step-protocol': {
    volumeId: 'vol-ref-04-ecu-fundamentals',
    chapterId: VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH6_IMMO_AND_BRICK_RECOVERY,
  },
  // ch-s5b-post-remap-crisis-relearn -> Brick Recovery & Immo-Off Trap go to Vol 4 ch-6
  's5b:brick-triage-euro45-boot-mask-rom': {
    volumeId: 'vol-ref-04-ecu-fundamentals',
    chapterId: VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH6_IMMO_AND_BRICK_RECOVERY,
  },
  's5b:immo-off-trap-hidden-knock': {
    volumeId: 'vol-ref-04-ecu-fundamentals',
    chapterId: VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH6_IMMO_AND_BRICK_RECOVERY,
  },
  // ch-s4-iran-china-4phase-timeline -> Modern China/Delphi/Imported go to Vol 4 Hist 5
  's4:timeline:phase4': {
    volumeId: 'vol-ref-04-ecu-fundamentals',
    chapterId: VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH5_MODERN_IRAN_CHINA_DELPHI,
  },
  's4:timeline:china-delphi': {
    volumeId: 'vol-ref-04-ecu-fundamentals',
    chapterId: VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH5_MODERN_IRAN_CHINA_DELPHI,
  },
  's4:timeline:imported': {
    volumeId: 'vol-ref-04-ecu-fundamentals',
    chapterId: VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH5_MODERN_IRAN_CHINA_DELPHI,
  },
  // ch-nb5-bosch-27pt-reference Immo-off sub-anchor -> Hist 3 preserves Bosch Immo cross-link
  'nb5:siemens:immo-off': {
    volumeId: 'vol-ref-04-ecu-fundamentals',
    chapterId: VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH6_IMMO_AND_BRICK_RECOVERY,
  },
  'nb5:siemens:multiplex': {
    volumeId: 'vol-ref-02-electrical-multiplex',
    chapterId: 'vol-ref-02-electrical-multiplex-ch-2',
  },
  // ch-nb5-immo-multiplex multiplex anchors -> Vol 2 ch-2
  'nb5-multiplex-section': {
    volumeId: 'vol-ref-02-electrical-multiplex',
    chapterId: 'vol-ref-02-electrical-multiplex-ch-2',
  },
};

/**
 * Resolves any legacy OR canonical chapter ID (+ optional anchor) to its single authoritative destination.
 */
export function resolveCanonicalChapterTarget(
  volumeId: string,
  chapterId?: string | null,
  anchorId?: string | null
): CanonicalTargetResolution {
  const cleanAnchor = anchorId?.trim() || undefined;
  if (cleanAnchor && ANCHOR_SPLIT_OVERRIDES[cleanAnchor]) {
    const ov = ANCHOR_SPLIT_OVERRIDES[cleanAnchor];
    const redirectEntry = chapterId ? CANONICAL_CHAPTER_REDIRECT_MAP[chapterId] : undefined;
    const isDifferent =
      ov.chapterId !== chapterId || ov.volumeId !== volumeId;
    return {
      targetVolumeId: ov.volumeId,
      targetChapterId: ov.chapterId,
      targetAnchorId: cleanAnchor,
      redirected: isDifferent,
      redirectInfo: redirectEntry
        ? {
            ...redirectEntry,
            canonicalVolumeId: ov.volumeId,
            canonicalChapterId: ov.chapterId,
            canonicalAnchorId: cleanAnchor,
          }
        : undefined,
    };
  }

  const cleanChapterId = chapterId?.trim() || '';
  if (cleanChapterId && CANONICAL_CHAPTER_REDIRECT_MAP[cleanChapterId]) {
    const entry = CANONICAL_CHAPTER_REDIRECT_MAP[cleanChapterId];
    const resolvedAnchor = cleanAnchor ?? entry.canonicalAnchorId;
    const actuallyMoved =
      entry.canonicalVolumeId !== volumeId ||
      entry.canonicalChapterId !== cleanChapterId ||
      Boolean(entry.canonicalAnchorId && entry.canonicalAnchorId !== cleanAnchor);
    return {
      targetVolumeId: entry.canonicalVolumeId,
      targetChapterId: entry.canonicalChapterId,
      targetAnchorId: resolvedAnchor,
      redirected: actuallyMoved,
      redirectInfo: entry,
    };
  }

  return {
    targetVolumeId: volumeId,
    targetChapterId: cleanChapterId,
    targetAnchorId: cleanAnchor,
    redirected: false,
  };
}

export interface GenericCrossReference {
  targetVolumeId: string;
  targetChapterId?: string;
  targetAnchorId?: string;
  targetDomain?: string;
  targetTitleFa?: string;
  labelFa?: string;
  relationFa?: string;
  descriptionFa?: string;
}

/**
 * Rewrites every cross-reference link through `CANONICAL_CHAPTER_REDIRECT_MAP`,
 * removes self-references, and deduplicates identical `(targetVolumeId, targetChapterId, targetAnchorId)`.
 */
export function rewriteCrossReferencesToCanonical<T extends GenericCrossReference>(
  refs: T[],
  currentChapterId?: string
): T[] {
  const seen = new Set<string>();
  const out: T[] = [];

  for (const ref of refs) {
    if (!ref || !ref.targetVolumeId) continue;
    const resolved = resolveCanonicalChapterTarget(
      ref.targetVolumeId,
      ref.targetChapterId,
      ref.targetAnchorId
    );
    if (currentChapterId && resolved.targetChapterId === currentChapterId) {
      continue;
    }

    const dedupeKey = `${resolved.targetVolumeId}::${resolved.targetChapterId || '*'}::${resolved.targetAnchorId || ''}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const nextVolSpec = CANONICAL_VOLUMES_MAP[resolved.targetVolumeId];
    const nextRef: T = {
      ...ref,
      targetVolumeId: resolved.targetVolumeId,
      ...(resolved.targetChapterId ? { targetChapterId: resolved.targetChapterId } : {}),
      ...(resolved.targetAnchorId ? { targetAnchorId: resolved.targetAnchorId } : {}),
    };

    if (resolved.redirectInfo) {
      if (resolved.redirectInfo.targetTitleFa) {
        nextRef.targetTitleFa = resolved.redirectInfo.targetTitleFa;
      }
      if (ref.labelFa && nextVolSpec) {
        // Update outdated volume prefix in labelFa when volume changed
        const oldVolNum = CANONICAL_VOLUMES_MAP[resolved.redirectInfo.legacyVolumeId]?.volumeNumber;
        if (oldVolNum && oldVolNum !== nextVolSpec.volumeNumber) {
          nextRef.labelFa = ref.labelFa.replace(
            new RegExp(`جلد\\s*${oldVolNum}(?=[\\s·:،])`),
            `جلد ${nextVolSpec.volumeNumber}`
          );
        }
      }
    }
    out.push(nextRef);
  }
  return out;
}

/**
 * Zero-Loss Interleaved Union-Merge Utility:
 * Combines multiple attributed Markdown blocks section-by-section,
 * preserving 100% of unique lines/tables/code/anchors with explicit source tags `[مبدأ: ...]`,
 * while eliminating duplicate non-table prose lines within the unified chapter.
 */
export interface SectionedMergeSource {
  sourceChapterId: string;
  sourceLabelFa: string;
  markdown: string;
}

function normalizeDedupKey(line: string): string {
  return line
    .replace(/[#>*_`]/g, '')
    .replace(/\u200c/g, ' ')
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function unionMergeSectionedMarkdown(sources: SectionedMergeSource[]): {
  mergedMarkdown: string;
  deduplicatedLinesCount: number;
  sourceOriginIds: string[];
  preservedAnchors: string[];
} {
  const seenProseKeys = new Set<string>();
  let deduplicatedLinesCount = 0;
  const parts: string[] = [];
  const sourceOriginIds: string[] = [];
  const anchorsSet = new Set<string>();

  for (const src of sources) {
    const cleanBody = (src.markdown || '').trim();
    if (!cleanBody) continue;
    if (!sourceOriginIds.includes(src.sourceChapterId)) {
      sourceOriginIds.push(src.sourceChapterId);
    }

    // Extract anchor IDs like {#...} or <a id="..."></a>
    for (const m of cleanBody.matchAll(/\{#([A-Za-z0-9:_-]+)\}/g)) {
      anchorsSet.add(m[1]);
    }
    for (const m of cleanBody.matchAll(/id=["']([A-Za-z0-9:_-]+)["']/g)) {
      anchorsSet.add(m[1]);
    }

    const lines = cleanBody.split('\n');
    const keptLines: string[] = [];
    let inTable = false;
    let inFence = false;
    let inMath = false;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();

      if (/^```/.test(trimmed)) {
        inFence = !inFence;
        keptLines.push(line);
        continue;
      }
      if (inFence) {
        keptLines.push(line);
        continue;
      }

      if (trimmed === '$$') {
        inMath = !inMath;
        keptLines.push(line);
        continue;
      }
      if (inMath) {
        keptLines.push(line);
        continue;
      }

      if (trimmed.startsWith('|')) {
        inTable = true;
        keptLines.push(line);
        continue;
      }
      if (inTable && trimmed === '') {
        inTable = false;
        keptLines.push(line);
        continue;
      }

      if (trimmed === '') {
        keptLines.push(line);
        continue;
      }

      // Always keep headings, anchors, blockquotes, and HTML tags untouched so structure and anchors are 100% intact
      if (
        /^#{1,6}\s+/.test(trimmed) ||
        /^\{#/.test(trimmed) ||
        trimmed.startsWith('<a ') ||
        trimmed.startsWith('[[FIG_') ||
        trimmed.startsWith('---')
      ) {
        keptLines.push(line);
        continue;
      }

      const dedupKey = normalizeDedupKey(trimmed);
      // Only deduplicate substantial prose sentences (>= 45 chars normalized) to avoid collapsing short labels/formulas
      if (dedupKey.length >= 45) {
        if (seenProseKeys.has(dedupKey)) {
          deduplicatedLinesCount += 1;
          continue;
        }
        seenProseKeys.add(dedupKey);
      }

      keptLines.push(line);
    }

    const filteredBody = keptLines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    if (filteredBody) {
      parts.push(
        `> **[مبدأ: ${src.sourceLabelFa} · شناسه مبدأ: \`${src.sourceChapterId}\`]**\n\n${filteredBody}`
      );
    }
  }

  return {
    mergedMarkdown: parts.join('\n\n---\n\n'),
    deduplicatedLinesCount,
    sourceOriginIds,
    preservedAnchors: Array.from(anchorsSet),
  };
}

/**
 * Collects every chapterId and recorded `sourceOriginIds` across active units so
 * legacy ingestors can detect chapters that were already canonically merged/split
 * and remain 100% idempotent across server restarts and standalone calls.
 */
export function collectRecordedSourceOriginIds(
  units: ReadonlyArray<{ chapterId: string; technicalMetadataJson?: unknown }>
): Set<string> {
  const origins = new Set<string>();
  for (const u of units) {
    if (u.chapterId) origins.add(u.chapterId);
    const meta = (u.technicalMetadataJson || {}) as Record<string, unknown>;
    if (Array.isArray(meta.sourceOriginIds)) {
      for (const id of meta.sourceOriginIds) {
        if (typeof id === 'string' && id.trim()) {
          origins.add(id.trim());
        }
      }
    }
  }
  return origins;
}

