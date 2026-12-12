import type { CalibrationEvidenceTier, StrictCalibrationMapSpec } from './ecuBinaryAnalyzer.ts';

import {
  resolveCanonicalChapterTarget,
  VOL4_UNIFIED_HISTORY_CHAPTER_IDS,
} from './canonicalMatrixRedirect.ts';

export type AutomotiveDomainId =
  | 'engine_mechanics'
  | 'electrical_networks'
  | 'diagnostics_obd'
  | 'ecu_cybersecurity'
  | 'remap_foundations'
  | 'transmission_drivetrain'
  | 'chassis_brakes'
  | 'body_hvac'
  | 'hybrid_ev'
  | 'test_tools_dyno'
  | 'remap_tuning';

export interface AutomotiveDomainDefinition {
  id: AutomotiveDomainId;
  defaultVolumeNumber: number;
  titleFa: string;
  shortLabelFa: string;
  pedagogicalOrder: number;
  keywords: RegExp[];
}

export const STRICT_NULL_DISPLAY_FA = 'نامشخص / نیازمند بررسی روی فایل خودرو';

export const AUTOMOTIVE_DOMAIN_TAXONOMY: readonly AutomotiveDomainDefinition[] = [
  {
    id: 'engine_mechanics',
    defaultVolumeNumber: 1,
    titleFa: 'جلد ۱: مکانیک، ساختار موتور، احتراق و تست کمپرس (PFI / GDI)',
    shortLabelFa: 'مکانیک موتور و احتراق',
    pedagogicalOrder: 1,
    keywords: [
      /\b(pfi|gdi|t-?gdi|mpi|crdi|common\s*rail|camshaft|crankshaft|piston|compression\s*(?:ratio|test)|wet\s*compression|valvetrain|vvt|vanos|vtec|combustion|stoichiometric|injector|mbt|detonation|pre-?ignition)\b/i,
      /(مکانیک\s*موتور|احتراق|سوخت‌رسانی|پاشش\s*مستقیم|سرسیلندر|میل‌لنگ|پیستون|سوپاپ|نسبت\s*تراکم|تست\s*کمپرس|کمپرس\s*(?:خشک|تر)|فشار\s*ریل|انژکتور|ناک|کوبش)/i,
    ],
  },
  {
    id: 'electrical_networks',
    defaultVolumeNumber: 2,
    titleFa: 'جلد ۲: برق، سنسورها، عملگرها، شبکهٔ مالتی‌پلکس و پروتکل‌های K-Line / CAN',
    shortLabelFa: 'برق، سنسورها و مالتی‌پلکس',
    pedagogicalOrder: 2,
    keywords: [
      /\b(k-?line|iso\s*9141|iso\s*14230|p2p|can-?bus|can-?fd|lin-?bus|flexray|doip|automotive\s*ethernet|pinout|wiring\s*diagram|ckp|cmp|maf|map\s*sensor|tps|o2\s*sensor|wideband|hall\s*effect|alternator|bcm|bsi)\b/i,
      /(برق\s*خودرو|شبکه\s*مالتی‌پلکس|کن\s*باس|ک[یـ]?لاین|سیم‌کشی|پیناوت|سنسور\s*اکسیژن|سنسور\s*دور\s*موتور|سنسور\s*مپ|سنسور\s*ماف|دینام|استارت|کویل|اکوماکس|رله\s*دوبل)/i,
    ],
  },
  {
    id: 'diagnostics_obd',
    defaultVolumeNumber: 3,
    titleFa: 'جلد ۳: عیب‌یابی تخصصی، دیاگ، کدهای خطا (DTC) و تحلیل داده‌های زنده',
    shortLabelFa: 'دیاگ و داده‌های زنده',
    pedagogicalOrder: 3,
    keywords: [
      /\b(obd-?ii|obd2|obdonuds|zevonuds|j1979-?2|uds|iso\s*14229|dtc|pids?|freeze\s*frame|stft|ltft|live\s*data|mode\s*(?:0?[1-9]|10)|bidirectional|tsb|[pbcu][0-3][0-9a-f]{3}|p0[0-9a-f]{3}|u0[0-9a-f]{3})\b/i,
      /(دیاگ|عیب‌یابی|کد\s*خطا|داده‌های\s*زنده|فریز\s*فریم|تریم\s*سوخت|تست\s*عملگر|بولتن\s*فنی|چراغ\s*چک)/i,
    ],
  },
  {
    id: 'ecu_cybersecurity',
    defaultVolumeNumber: 4,
    titleFa: 'جلد ۴: معماری سخت‌افزار و تبارشناسی جامع ECU، پروگرامرها، ایموبلایزر و ریکاوری بریک',
    shortLabelFa: 'سخت‌افزار، تبارشناسی و امنیت ECU',
    pedagogicalOrder: 4,
    keywords: [
      /\b(sgw|security\s*gateway|sfd2?|seed-?key|bench\s*mode|boot\s*mode|tricore|jtag|bdm|gpt|obd\s*lock|cybersecurity|immo-?off|immobilizer|virgin|brick\s*recovery|sl96|s2000|pcmflash|multi-?prog|tnm\s*5000|tnm\s*7000|crouse|kesens|lznf)\b/i,
      /(امنیت\s*سایبری|قفل\s*ایسیو|تبارشناسی|سخت‌افزار\s*ایسیو|ایموبلایزر|بی‌کد|ریکاوری\s*بریک|دروازه\s*امنیتی|بنچ\s*مود|بوت\s*مود|پروگرامر|ساژم|کروز|کسنس)/i,
    ],
  },
  {
    id: 'remap_foundations',
    defaultVolumeNumber: 5,
    titleFa: 'جلد ۵: مبانی مهندسی ریمپ، باینری/هگز، محوریابی، WinOLS / TNM / DAMOS و زنجیرهٔ گشتاورمدار',
    shortLabelFa: 'مبانی ریمپ و WinOLS / DAMOS',
    pedagogicalOrder: 5,
    keywords: [
      /\b(endian(?:ness)?|lohi|hilo|checksum|noread|asap2|damos|map\s*pack|axis\s*detection|fce6|2d\s*mode|3d\s*mode|factor\s*offset|torque\s*chain|stage\s*[123]\s*(?:definition|philosophy|overview|guide)|pop\s*and\s*bang|binary|hex\s*dump)\b/i,
      /(مبانی\s*مهندسی\s*ریمپ|فلسفه\s*(?:ریمپ|استیج)|محوریابی|باینری|هگزادسیمال|چک‌لیست\s*۱۱\s*گانه|چک‌سام|زنجیره\s*گشتاورمدار|استخراج\s*دستی\s*نقشه|داموس|نوار\s*عنوان\s*دمو)/i,
    ],
  },
  {
    id: 'transmission_drivetrain',
    defaultVolumeNumber: 6,
    titleFa: 'جلد ۶: گیربکس (AT / CVT / DCT) و شاسی، تعلیق، فرمان و ترمز (ABS / ESP / EPS)',
    shortLabelFa: 'گیربکس و انتقال قدرت',
    pedagogicalOrder: 6,
    keywords: [
      /\b(tcu|tcm|automatic\s*transmission|manual\s*transmission|dct|dsg|cvt|torque\s*converter|valve\s*body|mechatronic|clutch|differential|al4|dp0|zf\s*8hp)\b/i,
      /(گیربکس|جعبه‌دنده|تورک\s*کانورتر|ساعت\s*گیربکس|مکاترونیک|کلاچ|دیفرانسیل|دوکلاچه)/i,
    ],
  },
  {
    id: 'chassis_brakes',
    defaultVolumeNumber: 6,
    titleFa: 'جلد ۶: گیربکس (AT / CVT / DCT) و شاسی، تعلیق، فرمان و ترمز (ABS / ESP / EPS)',
    shortLabelFa: 'تعلیق، فرمان و ترمز',
    pedagogicalOrder: 6,
    keywords: [
      /\b(abs|esp|esc|ebd|eps|sas|steering\s*angle|brake\s*caliper|suspension|steering\s*rack|wheel\s*alignment|tpms)\b/i,
      /(تعلیق|جلوبندی|فرمان\s*برقی|ترمز|لنت|کمک‌فنر|زاویه\s*فرمان|کمبر|کاستر)/i,
    ],
  },
  {
    id: 'body_hvac',
    defaultVolumeNumber: 7,
    titleFa: 'جلد ۷: بدنه (BCM / Keyless)، تهویه مطبوع (HVAC)، ایمنی (SRS) و سامانه‌های ADAS',
    shortLabelFa: 'بدنه، HVAC و ADAS',
    pedagogicalOrder: 7,
    keywords: [
      /\b(hvac|a\/c\s*compressor|refrigerant|r134a|r1234yf|airbag|srs|adas|peps|keyless|parasitic\s*draw|central\s*locking)\b/i,
      /(کولر\s*خودرو|تهویه\s*مطبوع|کمپرسور\s*کولر|ایربگ|کیسه\s*هوا|بدنه\s*خودرو|کی‌لس|قفل\s*مرکزی)/i,
    ],
  },
  {
    id: 'hybrid_ev',
    defaultVolumeNumber: 8,
    titleFa: 'جلد ۸: خودروهای هیبریدی و برقی (HEV / PHEV / EV / BMS / Inverter)',
    shortLabelFa: 'هیبریدی و برقی (EV)',
    pedagogicalOrder: 8,
    keywords: [
      /\b(hev|phev|bev|bms|hcu|vcu|mcu|high\s*voltage|inverter|dc-?dc|regenerative\s*braking|traction\s*motor|obc|ccs2|hvil|imd|loto|soh|soc)\b/i,
      /(خودرو(?:ی|های)?\s*برقی|خودرو(?:ی|های)?\s*هیبریدی|باتری\s*ولتاژ\s*بالا|اینورتر|مدیریت\s*باتری|موتور\s*کششی|شارژر\s*خودرو)/i,
    ],
  },
  {
    id: 'test_tools_dyno',
    defaultVolumeNumber: 9,
    titleFa: 'جلد ۹: داینومتر، ابزارهای تست، لاگ‌گیری و تحلیل گراف',
    shortLabelFa: 'داینومتر، لاگ‌گیری و گراف',
    pedagogicalOrder: 9,
    keywords: [
      /\b(dyno|dynamometer|oscilloscope|multimeter|datalog|data\s*logging|wideband\s*afr|lsu\s*4\.9|egt\s*probe|dragy|inertia\s*dyno|eddy\s*current|coast-?down|smoothing\s*factor|sae\s*j1349|din\s*70020|iso\s*1585|5252|7023\.?5|7024|heat\s*soak|strapping|tire\s*slip|transport\s*delay|drivetrain\s*loss)\b/i,
      /(داینو|داینومتر|دینامومتر|اسیلوسکوپ|مولتی‌متر|دیتالاگ|دیتالاگینگ|درگی|تست\s*موتور|اینرسی|غلتک|ضریب\s*اصلاح|افت\s*انتقال\s*قدرت|تست\s*کوست\s*داون|تقاطع\s*۵۲۵۲|گراف\s*خوانی|نمودار\s*گشتاور|تحلیل\s*گراف)/i,
    ],
  },
  {
    id: 'remap_tuning',
    defaultVolumeNumber: 10,
    titleFa: 'جلد ۱۰: دایره‌المعارف کالیبراسیون عملی خودروبه‌خودرو و ECUبه‌ECU (بازار ایران و چین)',
    shortLabelFa: 'کالیبراسیون عملی ایران و چین',
    pedagogicalOrder: 10,
    keywords: [
      /\b(winols|a2l|xdf|remap|remapping|chiptuning|kfzw|kfzwop|lamfa|ldrxn|kfmirl|kfmiop|me7\.4\.4|me7\.4\.9|me7\.8\.8|me17\.9\.71|med17|edc17|sim2k|j34|j35|pl4|v46|ezu|easyu|cbar|cr3|m15|tu5|tu5p|xu7|xu7p|ef7|tc7|aecs|fc34|chery|kmc|0x14000|0x68000|58982|0x18000)\b/i,
      /(کالیبراسیون\s*عملی|ریمپ\s*(?:۲۰۶|تیبا|ساینا|کوئیک|دنا|پارس|سمند|شاهین|تارا|چری|جک)|زیمنس\s*(?:تیبا|پژو|سمند|پلاس)|والئو\s*j34|لوازمی|توربو\s*دنا|توربوشارژ\s*چینی|آدرس\s*هگز|جدول\s*جرقه|جدول\s*سوخت)/i,
    ],
  },
] as const;

export function getAutomotiveDomainDefinition(domainId: string): AutomotiveDomainDefinition {
  return (
    AUTOMOTIVE_DOMAIN_TAXONOMY.find((d) => d.id === domainId) ??
    AUTOMOTIVE_DOMAIN_TAXONOMY[0]
  );
}

// ============================================================================
// ADAPTIVE AUTOMOTIVE CLASSIFIER + HIGH-PRECISION REMAP MODE DETECTOR
// ============================================================================

const HIGH_PRECISION_REMAP_TRIGGERS: readonly RegExp[] = [
  /\b(winols|damos|asap2|\.a2l|\.xdf|\.ols|\.kp|remap|remapping|chiptuning|kfzw|kfzwop|lamfa|ldrxn|kfmirl|kfmiop|kflbts|kfmres|checksum|hilo|lohi)\b/i,
  /\b0x[0-9a-f]{4,}\b/i,
  /(ریمپ|وینولز|داموس|کالیبراسیون\s*ecu|آدرس\s*هگز|جدول\s*جرقه|جدول\s*سوخت|نقشه\s*جرقه|نقشه\s*بوست|کات‌آف|داینو\s*ریمپ)/i,
];

export interface AutomotiveClassificationResult {
  primaryDomain: AutomotiveDomainId;
  secondaryDomains: AutomotiveDomainId[];
  highPrecisionRemapMode: boolean;
  remapSignalsMatched: string[];
  pedagogicalRank: number; // 1 = foundation -> 5 = advanced calibration
}

const COMPILED_DOMAIN_KEYWORDS = AUTOMOTIVE_DOMAIN_TAXONOMY.map((domain) => ({
  id: domain.id,
  regexes: domain.keywords.map((kw) => new RegExp(kw.source, 'gi')),
}));

export function classifyAutomotiveContent(text: string, fileName = ''): AutomotiveClassificationResult {
  const combined = `${fileName}\n${text}`;
  const scores = new Map<AutomotiveDomainId, number>();

  for (const domain of COMPILED_DOMAIN_KEYWORDS) {
    let score = 0;
    for (const rx of domain.regexes) {
      rx.lastIndex = 0;
      const matches = combined.match(rx);
      if (matches && matches.length > 0) {
        score += Math.min(matches.length, 4) * 2;
      }
    }
    if (score > 0) {
      scores.set(domain.id, score);
    }
  }

  const remapSignalsMatched: string[] = [];
  for (const trig of HIGH_PRECISION_REMAP_TRIGGERS) {
    const m = combined.match(trig);
    if (m) remapSignalsMatched.push(m[0]);
  }
  const ext = fileName.split('.').pop()?.toLowerCase() ?? '';
  if (['bin', 'ori', 'mod', 'ols', 'kp', 'dam', 'damos', 'a2l', 'xdf', 'hex', 'mpc', 'fls', 'epr'].includes(ext)) {
    remapSignalsMatched.push(`.${ext}`);
  }

  const highPrecisionRemapMode = remapSignalsMatched.length > 0;

  const sorted = Array.from(scores.entries()).sort((a, b) => b[1] - a[1]);
  let primaryDomain: AutomotiveDomainId = sorted[0]?.[0] ?? 'engine_mechanics';
  const hasSpecificEcuOrVehicleCalibration =
    /\b(me7\.4\.4|me7\.4\.9|me7\.8\.8|me17|med17|edc17|sim2k|j34|j35|pl4|v46|ezu|easyu|cbar|m15|tu5|xu7|ef7|tc7|aecs|fc34|kfzw|lamfa|ldrxn)\b/i.test(
      combined
    );
  if (
    hasSpecificEcuOrVehicleCalibration &&
    (scores.get('remap_tuning') ?? 0) > 0 &&
    primaryDomain === 'remap_foundations' &&
    (scores.get('remap_tuning') ?? 0) >= (scores.get('remap_foundations') ?? 0)
  ) {
    primaryDomain = 'remap_tuning';
  } else if (
    highPrecisionRemapMode &&
    (!sorted[0] ||
      ((scores.get('remap_tuning') ?? 0) >= sorted[0][1] * 0.7 &&
        (hasSpecificEcuOrVehicleCalibration || (scores.get('remap_foundations') ?? 0) < (scores.get('remap_tuning') ?? 0))))
  ) {
    primaryDomain = 'remap_tuning';
  }
  const secondaryDomains = sorted
    .map(([id]) => id)
    .filter((id) => id !== primaryDomain)
    .slice(0, 3);

  // Estimate pedagogical rank (1=basics/intro -> 5=advanced remap/cybersecurity)
  let pedagogicalRank = 2;
  if (/(مقدمه|مبانی|آشنایی|مفاهیم\s*پایه|پیش‌نیاز|اصول\s*اولیه|basics|introduction)/i.test(combined)) {
    pedagogicalRank = 1;
  } else if (
    highPrecisionRemapMode ||
    primaryDomain === 'ecu_cybersecurity' ||
    primaryDomain === 'remap_foundations'
  ) {
    pedagogicalRank = 5;
  } else if (/(عیب‌یابی\s*پیشرفته|اسیلوسکوپ|داینو|آنالیز|تست\s*عملگر|advanced|calibration)/i.test(combined)) {
    pedagogicalRank = 4;
  } else if (/(عیب‌یابی|دیاگ|کد\s*خطا|تست|سنسور|شبکه)/i.test(combined)) {
    pedagogicalRank = 3;
  }

  return {
    primaryDomain,
    secondaryDomains,
    highPrecisionRemapMode,
    remapSignalsMatched,
    pedagogicalRank,
  };
}

// ============================================================================
// STRICT NULL POLICY & NO INVENTED MAP NAMES NORMALIZER
// ============================================================================

export function normalizeRemapMapRecord(
  input: Partial<StrictCalibrationMapSpec> & { hexAddress: string; evidenceTier?: CalibrationEvidenceTier }
): StrictCalibrationMapSpec {
  const cleanHex = `0x${input.hexAddress.trim().replace(/^0x/i, '').toUpperCase()}`;
  const rawName = (input.mapName ?? '').trim();
  const isGenericOrEmpty =
    !rawName || /^(?:unknown|unnamed|map|table|بدون\s*نام|نامشخص|-)$/i.test(rawName);
  const mapName = isGenericOrEmpty ? `UNKNOWN_MAP_${cleanHex}` : rawName;

  const cleanOptionalText = (val?: string | null): string | null => {
    if (val === undefined || val === null) return null;
    const trimmed = val.trim();
    if (!trimmed || /^(?:null|n\/a|unknown|نامشخص|تخمینی|حدودی|-)$/i.test(trimmed)) {
      return null;
    }
    return trimmed;
  };

  return {
    mapName,
    hexAddress: cleanHex,
    dimensions:
      input.dimensions ??
      (input.cols && input.rows ? `${input.cols}x${input.rows}` : null),
    rows: input.rows ?? null,
    cols: input.cols ?? null,
    bitWidth: input.bitWidth ?? null,
    byteOrder: input.byteOrder ?? null,
    signed: input.signed ?? null,
    factor: typeof input.factor === 'number' && Number.isFinite(input.factor) ? input.factor : null,
    offset: typeof input.offset === 'number' && Number.isFinite(input.offset) ? input.offset : null,
    unit: cleanOptionalText(input.unit),
    xAxisLabel: cleanOptionalText(input.xAxisLabel),
    yAxisLabel: cleanOptionalText(input.yAxisLabel),
    stockValue: cleanOptionalText(input.stockValue),
    safeChangeRange: cleanOptionalText(input.safeChangeRange),
    evidenceTier: input.evidenceTier ?? 'text_or_screenshot_reported',
    humanReviewRequired: true,
    flashReady: false,
    notesFa: cleanOptionalText(input.notesFa),
  };
}

export function formatStrictNullableField(value: string | number | null | undefined): string {
  if (value === null || value === undefined || String(value).trim() === '') {
    return STRICT_NULL_DISPLAY_FA;
  }
  return String(value);
}

// ============================================================================
// PHYSICAL UNIT NORMALIZER (Bar↔PSI, Nm↔lb-ft, Lambda↔AFR, HP↔kW, °C↔°F)
// ============================================================================

export type CanonicalPhysicalQuantity =
  | 'pressure_bar'
  | 'torque_nm'
  | 'mixture_lambda'
  | 'power_kw'
  | 'temperature_c'
  | 'voltage_v'
  | 'ignition_deg';

export interface NormalizedPhysicalMeasurement {
  quantity: CanonicalPhysicalQuantity;
  canonicalValue: number;
  canonicalUnit: string;
  rawText: string;
}

const PERSIAN_DIGITS_TO_ASCII: Record<string, string> = {
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
  '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
  '٫': '.',
};

function normalizeNumberString(raw: string): number {
  const ascii = raw.replace(/[۰-۹٫]/g, (c) => PERSIAN_DIGITS_TO_ASCII[c] ?? c).replace(/,/g, '');
  return Number(ascii);
}

export function normalizePhysicalMeasurement(
  value: number,
  rawUnit: string
): NormalizedPhysicalMeasurement | null {
  if (!Number.isFinite(value)) return null;
  const u = rawUnit.trim().toLowerCase();

  // Pressure -> Bar
  if (u === 'bar' || u === 'بار') {
    return { quantity: 'pressure_bar', canonicalValue: Number(value.toFixed(4)), canonicalUnit: 'bar', rawText: `${value} ${rawUnit}` };
  }
  if (u === 'psi') {
    return { quantity: 'pressure_bar', canonicalValue: Number((value / 14.5037738).toFixed(4)), canonicalUnit: 'bar', rawText: `${value} ${rawUnit}` };
  }
  if (u === 'kpa') {
    return { quantity: 'pressure_bar', canonicalValue: Number((value / 100).toFixed(4)), canonicalUnit: 'bar', rawText: `${value} ${rawUnit}` };
  }

  // Torque -> Nm
  if (u === 'nm' || u === 'n.m' || u === 'n-m' || u === 'نیوتن‌متر' || u === 'نیوتن متر') {
    return { quantity: 'torque_nm', canonicalValue: Number(value.toFixed(3)), canonicalUnit: 'Nm', rawText: `${value} ${rawUnit}` };
  }
  if (u === 'lb-ft' || u === 'lbft' || u === 'ft-lb' || u === 'ftlb') {
    return { quantity: 'torque_nm', canonicalValue: Number((value * 1.35581795).toFixed(3)), canonicalUnit: 'Nm', rawText: `${value} ${rawUnit}` };
  }

  // Air-Fuel Mixture -> Lambda (gasoline stoich 14.7)
  if (u === 'lambda' || u === 'λ' || u === 'لامبدا') {
    return { quantity: 'mixture_lambda', canonicalValue: Number(value.toFixed(4)), canonicalUnit: 'lambda', rawText: `${value} ${rawUnit}` };
  }
  if (u === 'afr') {
    return { quantity: 'mixture_lambda', canonicalValue: Number((value / 14.7).toFixed(4)), canonicalUnit: 'lambda', rawText: `${value} ${rawUnit}` };
  }

  // Power -> kW
  if (u === 'kw' || u === 'کیلووات') {
    return { quantity: 'power_kw', canonicalValue: Number(value.toFixed(3)), canonicalUnit: 'kW', rawText: `${value} ${rawUnit}` };
  }
  if (u === 'hp' || u === 'bhp' || u === 'whp' || u === 'اسب بخار' || u === 'اسب‌بخار') {
    return { quantity: 'power_kw', canonicalValue: Number((value * 0.745699872).toFixed(3)), canonicalUnit: 'kW', rawText: `${value} ${rawUnit}` };
  }

  // Temperature -> Celsius
  if (u === 'c' || u === '°c' || u === 'درجه سانتی‌گراد' || u === 'سانتی‌گراد') {
    return { quantity: 'temperature_c', canonicalValue: Number(value.toFixed(2)), canonicalUnit: '°C', rawText: `${value} ${rawUnit}` };
  }
  if (u === 'f' || u === '°f' || u === 'فارنهایت') {
    return { quantity: 'temperature_c', canonicalValue: Number((((value - 32) * 5) / 9).toFixed(2)), canonicalUnit: '°C', rawText: `${value} ${rawUnit}` };
  }

  // Voltage -> V
  if (u === 'v' || u === 'volt' || u === 'volts' || u === 'ولت') {
    return { quantity: 'voltage_v', canonicalValue: Number(value.toFixed(3)), canonicalUnit: 'V', rawText: `${value} ${rawUnit}` };
  }

  // Ignition advance -> deg
  if (u === 'deg' || u === '°' || u === 'درجه' || u === 'btdc') {
    return { quantity: 'ignition_deg', canonicalValue: Number(value.toFixed(2)), canonicalUnit: 'deg', rawText: `${value} ${rawUnit}` };
  }

  return null;
}

export function extractPhysicalMeasurements(text: string): NormalizedPhysicalMeasurement[] {
  const results: NormalizedPhysicalMeasurement[] = [];
  const patterns: Array<{ regex: RegExp; unitOverride?: string }> = [
    // Prefix forms: AFR 12.8:1 or Lambda 0.87
    { regex: /\bAFR\s*[:=]?\s*([0-9۰-۹]+(?:[.٫][0-9۰-۹]+)?)(?::1)?/gi, unitOverride: 'afr' },
    { regex: /\b(?:Lambda|λ|لامبدا)\s*[:=]?\s*([0-9۰-۹]+(?:[.٫][0-9۰-۹]+)?)/gi, unitOverride: 'lambda' },
    // Suffix forms: 1.2 bar, 17.4 psi, 240 Nm, 177 lb-ft, 150 HP, 112 kW, 12.6 V, 18 درجه
    {
      regex:
        /([+-]?[0-9۰-۹]+(?:[.٫][0-9۰-۹]+)?)\s*(bar|psi|kpa|nm|n\.m|lb-ft|ft-lb|kw|hp|bhp|whp|°c|°f|volts?|volt|v|deg|btdc|بار|نیوتن‌متر|نیوتن\s+متر|کیلووات|اسب‌بخار|اسب\s+بخار|ولت|درجه)(?![A-Za-z])/gi,
    },
  ];

  for (const p of patterns) {
    let m: RegExpExecArray | null;
    while ((m = p.regex.exec(text)) !== null) {
      const val = normalizeNumberString(m[1]);
      const unit = p.unitOverride ?? m[2];
      const norm = normalizePhysicalMeasurement(val, unit);
      if (norm) {
        results.push(norm);
      }
    }
  }
  return results;
}

/**
 * Checks whether two physical measurements represent the same value within relative tolerance (default 3.5%).
 * Example: 1.0 bar vs 14.5 psi -> true (equivalent, NOT a conflict!).
 * Example: Lambda 0.85 vs AFR 12.5:1 -> true (equivalent!).
 */
export function areMeasurementsEquivalent(
  a: NormalizedPhysicalMeasurement,
  b: NormalizedPhysicalMeasurement,
  relativeTolerance = 0.035
): boolean {
  if (a.quantity !== b.quantity) return false;
  const maxAbs = Math.max(Math.abs(a.canonicalValue), Math.abs(b.canonicalValue), 0.001);
  const diff = Math.abs(a.canonicalValue - b.canonicalValue);
  return diff / maxAbs <= relativeTolerance || diff <= 0.03;
}

// ============================================================================
// 4-STAGE CANONICAL AUTOMOTIVE ENTITY RESOLVER (Funnel: Key Normalizer -> Graph -> Trigram)
// ============================================================================

export interface CanonicalAutomotiveEntitySeed {
  id: string;
  entityType: 'ecu' | 'vehicle' | 'engine' | 'protocol' | 'component';
  canonicalName: string;
  aliases: string[];
  /** Associated engine codes or vehicle models for cross-scope resolution */
  relatedEngineCodes?: string[];
  relatedVehicles?: string[];
  domainTag: AutomotiveDomainId;
}

export interface CanonicalEntityResolutionResult {
  entity: CanonicalAutomotiveEntitySeed;
  matchStage: 'exact_key' | 'alias_graph' | 'trigram_fuzzy';
  matchedAlias: string;
  confidence: number;
}

/**
 * Stage 1 Deterministic Entity Key Normalizer:
 * - Converts Persian/Arabic digits to ASCII, unifies ي/ی and ك/ک, strips Tatweel & ZWNJ.
 * - Uses positive lookahead `/(\d)\s*[.\-_/]\s*(?=\d)/g` so multi-dot codes like `"ME7.4.4"`
 *   compress cleanly to `"me744"` in a single pass without consuming the middle digit.
 * - IMPORTANT: Only run this on entity/alias lookup keys, NEVER on raw prose with measurements.
 */
export function normalizeAutomotiveEntityKey(rawKey: string): string {
  return (rawKey || '')
    .toLowerCase()
    .replace(/[۰-۹٫]/g, (c) => PERSIAN_DIGITS_TO_ASCII[c] ?? c)
    .replace(/[\u0640\u200c\u200e\u200f\u2066-\u2069]/g, '')
    .replace(/[يیى]/g, 'ی')
    .replace(/[كک]/g, 'ک')
    .replace(/ة/g, 'ه')
    .replace(/(\d)\s*[.\-_/]\s*(?=\d)/g, '$1')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Character 3-gram Dice similarity for fuzzy automotive alias matching (0..1).
 */
export function computeTrigramSimilarity(a: string, b: string): number {
  const normA = normalizeAutomotiveEntityKey(a).replace(/\s+/g, '');
  const normB = normalizeAutomotiveEntityKey(b).replace(/\s+/g, '');
  if (!normA || !normB) return 0;
  if (normA === normB) return 1;
  if (normA.length < 3 || normB.length < 3) {
    return normA === normB ? 1 : 0;
  }

  const buildTrigrams = (str: string): Set<string> => {
    const set = new Set<string>();
    for (let i = 0; i <= str.length - 3; i++) {
      set.add(str.slice(i, i + 3));
    }
    return set;
  };

  const triA = buildTrigrams(normA);
  const triB = buildTrigrams(normB);
  let intersection = 0;
  for (const t of triA) {
    if (triB.has(t)) intersection += 1;
  }
  return Number(((2 * intersection) / (triA.size + triB.size)).toFixed(4));
}

export const DEFAULT_CANONICAL_AUTOMOTIVE_ENTITIES: readonly CanonicalAutomotiveEntitySeed[] = [
  {
    id: 'ECU:BOSCH_ME7.4.4',
    entityType: 'ecu',
    canonicalName: 'Bosch ME7.4.4 (TU5 / NFU)',
    aliases: [
      'me7.4.4',
      'me744',
      'bosch me7.4.4',
      'بوش ۷.۴.۴',
      'بوش 7.4.4',
      'بوش هفت چهار چهار',
      '۲۰۶ تیپ ۵',
      '206 تیپ 5',
      'پژو ۲۰۶ تیپ ۵',
      'peugeot 206 type 5',
      'tu5 me7.4.4',
      'tu5jp4',
      'nfu 1.6',
      'موتور tu5',
    ],
    relatedEngineCodes: ['TU5', 'TU5JP4', 'NFU'],
    relatedVehicles: ['Peugeot 206 Type 5', 'Peugeot 207', 'Rana'],
    domainTag: 'remap_tuning',
  },
  {
    id: 'ECU:BOSCH_ME7.4.5',
    entityType: 'ecu',
    canonicalName: 'Bosch ME7.4.5 (TU5)',
    aliases: [
      'me7.4.5',
      'me745',
      'bosch me7.4.5',
      'بوش ۷.۴.۵',
      'بوش 7.4.5',
      '۲۰۶ اس دی ۷.۴.۵',
    ],
    relatedEngineCodes: ['TU5', 'TU5JP4', 'NFU'],
    relatedVehicles: ['Peugeot 206 SD', 'Peugeot 206 Type 5'],
    domainTag: 'remap_tuning',
  },
  {
    id: 'ECU:BOSCH_ME7.4.9',
    entityType: 'ecu',
    canonicalName: 'Bosch ME7.4.9 (EF7 / TU5)',
    aliases: [
      'me7.4.9',
      'me749',
      'bosch me7.4.9',
      'بوش ۷.۴.۹',
      'بوش 7.4.9',
      'ef7 bosch',
      'سمند ef7 بوش',
      'موتور ملی بوش ۷.۴.۹',
    ],
    relatedEngineCodes: ['EF7', 'TU5'],
    relatedVehicles: ['Samand EF7', 'Dena', 'Soren'],
    domainTag: 'remap_tuning',
  },
  {
    id: 'ECU:BOSCH_ME17.9.7',
    entityType: 'ecu',
    canonicalName: 'Bosch ME17.9.7 / ME17.9.71',
    aliases: [
      'me17.9.7',
      'me17.9.71',
      'me1797',
      'me17971',
      'بوش ۱۷.۹.۷',
      'بوش 17.9.7',
      'دنا پلاس توربو',
      'سورن توربو',
      'ef7 tc',
      'ef7 turbo',
    ],
    relatedEngineCodes: ['EF7-TC', 'EF7', 'TU5'],
    relatedVehicles: ['Dena Plus Turbo', 'Soren Turbo', 'Peugeot 207'],
    domainTag: 'remap_tuning',
  },
  {
    id: 'ECU:BOSCH_MED17',
    entityType: 'ecu',
    canonicalName: 'Bosch MED17 / MEVD17 (GDI/TGDI)',
    aliases: ['med17', 'med17.5', 'med17.7', 'mevd17', 'med175', 'بوش med17'],
    relatedEngineCodes: ['GDI', 'T-GDI', 'EP6'],
    domainTag: 'remap_tuning',
  },
  {
    id: 'ECU:BOSCH_EDC17',
    entityType: 'ecu',
    canonicalName: 'Bosch EDC17 (CRDi Diesel)',
    aliases: ['edc17', 'edc17c46', 'edc17cp14', 'edc17c60', 'بوش edc17'],
    relatedEngineCodes: ['CRDi', 'TDI', 'HDi'],
    domainTag: 'remap_tuning',
  },
  {
    id: 'ECU:SIEMENS_SIM2K',
    entityType: 'ecu',
    canonicalName: 'Siemens/Continental SIM2K',
    aliases: [
      'sim2k',
      'sim2k-241',
      'sim2k-34',
      'sim2k-141',
      'sim2k241',
      'sim2k34',
      'sim2k141',
      'زیمنس sim2k',
      'کنتیننتال sim2k',
    ],
    relatedEngineCodes: ['Theta-II', 'Nu', 'Gamma'],
    relatedVehicles: ['Hyundai', 'Kia'],
    domainTag: 'remap_tuning',
  },
  {
    id: 'ECU:SIEMENS_EMS3132',
    entityType: 'ecu',
    canonicalName: 'Siemens/Continental EMS3132 / Sirius32 (K4M)',
    aliases: [
      'ems3132',
      'sirius32',
      'ems3125',
      'تندر ۹۰',
      'ال ۹۰',
      'l90',
      'ساندرو',
      'موتور k4m',
      'k4m 1.6',
    ],
    relatedEngineCodes: ['K4M'],
    relatedVehicles: ['Tondar 90 (L90)', 'Renault Sandero', 'Renault Megane'],
    domainTag: 'remap_tuning',
  },
  {
    id: 'ECU:SIEMENS_MS43',
    entityType: 'ecu',
    canonicalName: 'Siemens MS43',
    aliases: ['ms43', 'siemens ms43', 'زیمنس ms43', 'bmw m54 ms43'],
    relatedEngineCodes: ['M54'],
    relatedVehicles: ['BMW E46 / E39'],
    domainTag: 'remap_tuning',
  },
  {
    id: 'ECU:VALEO_J34',
    entityType: 'ecu',
    canonicalName: 'Valeo J34P / J35 / V42 / S3000 (TU5 / K4M)',
    aliases: [
      'valeo j34',
      'j34',
      'j34p',
      'valeo j35',
      'valeo v42',
      'valeo s3000',
      '9661960880',
      'والئو j34',
      'والیو j34',
      'والئو جی ۳۴',
      'والیو جی ۳۴',
      'والئو',
      'والیو',
    ],
    relatedEngineCodes: ['TU5', 'TU5JP4', 'NFU', 'K4M'],
    relatedVehicles: ['Peugeot 206', 'Peugeot 207', 'Rana', 'Tondar 90'],
    domainTag: 'remap_tuning',
  },
  {
    id: 'ECU:SAGEM_S2000',
    entityType: 'ecu',
    canonicalName: 'Sagem S2000 / Valeo PL4 / SL96 (XU7)',
    aliases: [
      'sagem s2000',
      's2000',
      's2000pl4',
      's2000-10',
      's2000-11',
      's2000-3e',
      's2000-3f',
      's2000 valvetronic',
      'sl96',
      'ساژم s2000',
      'ساژم',
      'پژو ۴۰۵ xu7',
      'موتور xu7',
      'xu7jp',
    ],
    relatedEngineCodes: ['XU7', 'XU7JP', 'LFZ'],
    relatedVehicles: ['Peugeot 405', 'Peugeot Pars', 'Samand XU7', 'Pride'],
    domainTag: 'remap_tuning',
  },
  {
    id: 'ECU:SIEMENS_CROUSE_CG_CI_CR',
    entityType: 'ecu',
    canonicalName: 'Siemens / Crouse / Continental (5WP4 / CI / CG / CR / CIX / CCX / CBR / No-Flash 9B00 / PGM10 / S48)',
    aliases: [
      'زیمنس',
      'ایسیو زیمنس',
      'زیمنس کروز',
      'کانتیننتال',
      '5wp4.11',
      'm29f400fb',
      'm29f400bb',
      'c1',
      'c2',
      'c3',
      'ci1',
      'ci2',
      'ci3',
      'ci4',
      'ci5',
      'ci6',
      'ci7',
      'ci8',
      'cio',
      'cip',
      'cir',
      'cid',
      'sim2k-34vr',
      'sim2k-48vr',
      'simk42',
      'sim2k-341',
      'ems3132',
      'sax500',
      'cim',
      'cge',
      'cee',
      'cbm e4',
      'c4e',
      'cgk',
      'cgt',
      'cej',
      'ceh',
      'ce4',
      'cef',
      'ciz',
      'ciu',
      'cgx',
      'cgs',
      'cgd',
      'cr1',
      'cr2',
      'cr3',
      'cix34',
      'cix48',
      'ccx',
      'ecmb',
      'cbr',
      'cbar',
      'cbir',
      'cvr',
      'ptp',
      'no-flash',
      's100',
      '9b00',
      'pgm 10',
      's48',
      'زیمنس cg',
      'زیمنس ci',
    ],
    relatedEngineCodes: ['XU7', 'XU7P', 'XUP', 'TU5', 'EF7', 'M15', 'M13', 'Z24', 'K4M'],
    relatedVehicles: ['Peugeot 405', 'Peugeot Pars', 'Samand', 'Dena', 'Tiba', 'Saina', 'Quick', 'Pride', 'Zamyad', 'Tondar 90', 'Arisan', 'Kia Rio'],
    domainTag: 'remap_tuning',
  },
  {
    id: 'ECU:DELPHI_MT_FAMILY',
    entityType: 'ecu',
    canonicalName: 'Delphi MT20U / MT22.1 / MT34 / MT38 / MT60 / MT80 / MT86 / MT92 (Chinese & Korean Platforms)',
    aliases: [
      'delphi',
      'دلفی',
      'ایسیو دلفی',
      'mt20u',
      'mt20u2',
      'mt22.1',
      'mt22.1.1',
      'mt22u',
      'mt34',
      'mt38',
      'mt60',
      'mt62.1',
      'mt80',
      'mt86',
      'mt92',
      'mt92.1',
      'dcm3.4',
      'dcm6.2',
      'دلفی mt20',
      'دلفی mt22',
      'دلفی mt80',
      'دلفی mt92',
    ],
    relatedEngineCodes: ['ACTECO', 'SQRE4T15', 'SQRF4J16', '4G63', '4G69', 'G6DA', 'GDI', 'TGDI'],
    relatedVehicles: ['MVM', 'Chery', 'Fownix', 'Tiggo 7', 'Tiggo 8', 'Arrizo 5', 'JAC S5', 'KMC', 'Lifan', 'Great Wall', 'Hyundai', 'Kia'],
    domainTag: 'remap_tuning',
  },
  {
    id: 'ECU:BOSCH_MP_M7_MG1_S2',
    entityType: 'ecu',
    canonicalName: 'Bosch MP5.0 / MP7.3 / M7.9.7 / ME7.8.8 / MEG17.9.12 / MG1 / Bosch S2 (Iranian, Chinese & Korean)',
    aliases: [
      'mp5.0',
      'mp7.3',
      'm7.9.7',
      'm7.9.7.1',
      'me7.8.8',
      'm7.8',
      'meg17.9.12',
      'meg17.9.13',
      'meg17.9.21',
      'medg17.9.8',
      'mg1cs008',
      'mg1cs018',
      'mg1cs080',
      'md1',
      'bosch s2',
      'بوش s2',
      'بوش اس ۲',
      'بوش mp5',
      'بوش mp7.3',
    ],
    relatedEngineCodes: ['Z24', 'XU7', 'M15', 'Gamma', 'Theta-II', 'TGDI'],
    relatedVehicles: ['Zamyad', 'Peugeot 206', 'Samand', 'Saina', 'Quick', 'Chery', 'JAC', 'Hyundai', 'Kia'],
    domainTag: 'remap_tuning',
  },
  {
    id: 'ECU:EZU_EASYU',
    entityType: 'ecu',
    canonicalName: 'Crouse / Continental EZU (EasyU 2.0 / 2.5 / 2.8)',
    aliases: [
      'ezu',
      'easyu',
      'easyu 2.0',
      'easyu 2.5',
      'easyu 2.8',
      'easyu2.5',
      'easyu25',
      'ایسیو ezu',
      'ایزی یو',
    ],
    relatedEngineCodes: ['XU7', 'M15', 'M13'],
    relatedVehicles: ['Samand', 'Peugeot 405', 'Peugeot Pars', 'Tiba', 'Saina', 'Quick'],
    domainTag: 'remap_tuning',
  },
  {
    id: 'ECU:GHARB_STEEL_MAW_ACS',
    entityType: 'ecu',
    canonicalName: 'Gharb Steel (غرب استیل) / MAW / ACS (Iranian Domestic & Turbo Platforms)',
    aliases: [
      'غرب استیل',
      'gharb steel',
      'ایسیو غرب استیل',
      'maw',
      'ایسیو ماو',
      'ایسیو maw',
      'acs',
      'ایسیو acs',
      'ای سی اس',
    ],
    relatedEngineCodes: ['XU7', 'XU7P', 'EF7-TC', 'M15-TC', 'Z24'],
    relatedVehicles: ['Samand Bi-Fuel', 'Peugeot 405', 'Dena Plus Turbo', 'Shahin', 'Zamyad'],
    domainTag: 'remap_tuning',
  },
  {
    id: 'ECU:MAW_SSAT_KESENS',
    entityType: 'ecu',
    canonicalName: 'Kesens ME7.4.9 / Siemens SSAT / LZNF SPC56',
    aliases: [
      'ssat',
      'kesens',
      'lznf',
      'spc56',
      'ایسیو اس ست',
      'زیمنس ssat',
      'کسنس',
      'کیسنس',
      'کیسنس ۷.۴.۹',
      'موتور m15',
      'کوییک',
      'ساینا',
      'تیبا',
    ],
    relatedEngineCodes: ['M15', 'M13', 'TU5', 'XU7', 'EF7'],
    relatedVehicles: ['Quick', 'Saina', 'Tiba', 'Pride', 'Peugeot Pars', 'Samand'],
    domainTag: 'remap_tuning',
  },
  {
    id: 'ECU:KEFICO_KOREAN',
    entityType: 'ecu',
    canonicalName: 'Hyundai/Kia Kefico (CPEGD2 / CPGDSH2 / MEG17 / SIM2K)',
    aliases: [
      'kefico',
      'کفیکو',
      'ایسیو کفیکو',
      'cpegd2',
      'cpgdsh2',
    ],
    relatedEngineCodes: ['Gamma', 'Nu', 'Theta-II', 'Lambda', 'MPI', 'GDI'],
    relatedVehicles: ['Hyundai Elantra', 'Hyundai Sonata', 'Hyundai Tucson', 'Hyundai SantaFe', 'Kia Cerato', 'Kia Optima', 'Kia Sportage'],
    domainTag: 'remap_tuning',
  },
  {
    id: 'PROTOCOL:CAN_FD',
    entityType: 'protocol',
    canonicalName: 'CAN-FD / ISO 11898-1',
    aliases: ['can-fd', 'can fd', 'کن اف دی', 'iso 11898'],
    domainTag: 'electrical_networks',
  },
  {
    id: 'PROTOCOL:DOIP',
    entityType: 'protocol',
    canonicalName: 'DoIP / Automotive Ethernet (ISO 13400)',
    aliases: ['doip', 'automotive ethernet', 'iso 13400', 'اترنت خودرو'],
    domainTag: 'electrical_networks',
  },
  {
    id: 'PROTOCOL:OBDONUDS_J1979_2',
    entityType: 'protocol',
    canonicalName: 'OBDonUDS / SAE J1979-2',
    aliases: ['obdonuds', 'j1979-2', 'sae j1979-2', 'zevonuds'],
    domainTag: 'diagnostics_obd',
  },
  {
    id: 'SECURITY:SGW_SFD2',
    entityType: 'protocol',
    canonicalName: 'ECU Security Gateway (SGW / SFD / SFD2)',
    aliases: ['sgw', 'security gateway', 'sfd', 'sfd2', 'دروازه امنیتی', 'قفل ایسیو'],
    domainTag: 'ecu_cybersecurity',
  },
  {
    id: 'SYSTEM:EV_BMS',
    entityType: 'component',
    canonicalName: 'EV Battery Management System (BMS)',
    aliases: ['bms', 'battery management system', 'مدیریت باتری', 'باتری ولتاژ بالا'],
    domainTag: 'hybrid_ev',
  },
] as const;

/**
 * Full 4-Stage Canonical Automotive Entity Resolution Funnel:
 * Stage 1: Deterministic key normalization with multi-dot lookahead (`ME7.4.4` -> `me744`).
 * Stage 2: Exact & substring alias graph lookup across Iranian/Global vehicle-engine-ECU equivalences.
 * Stage 3: Character Trigram fuzzy matching (>= 0.72) on candidate technical tokens.
 */
export function resolveCanonicalAutomotiveEntityFunnel(
  text: string
): CanonicalEntityResolutionResult | null {
  if (!text || !text.trim()) return null;
  const lower = text.toLowerCase();
  const normalizedInputKey = normalizeAutomotiveEntityKey(text);

  // Stage 1 & 2: Direct alias or normalized key match
  for (const entity of DEFAULT_CANONICAL_AUTOMOTIVE_ENTITIES) {
    for (const alias of entity.aliases) {
      if (lower.includes(alias.toLowerCase())) {
        return {
          entity,
          matchStage: 'exact_key',
          matchedAlias: alias,
          confidence: 1.0,
        };
      }
      const normAlias = normalizeAutomotiveEntityKey(alias);
      if (normAlias.length >= 3 && normalizedInputKey.includes(normAlias)) {
        return {
          entity,
          matchStage: 'alias_graph',
          matchedAlias: alias,
          confidence: 0.95,
        };
      }
    }
  }

  // Stage 3: Trigram fuzzy matching against short candidate windows
  const words = normalizedInputKey.split(/\s+/).filter((w) => w.length >= 3);
  const windows: string[] = [...words];
  for (let i = 0; i < words.length - 1; i++) {
    windows.push(`${words[i]} ${words[i + 1]}`);
  }

  let bestEntity: CanonicalAutomotiveEntitySeed | null = null;
  let bestAlias = '';
  let bestScore = 0;

  for (const win of windows.slice(0, 35)) {
    for (const entity of DEFAULT_CANONICAL_AUTOMOTIVE_ENTITIES) {
      for (const alias of entity.aliases) {
        const sim = computeTrigramSimilarity(win, alias);
        if (sim >= 0.74 && sim > bestScore) {
          bestScore = sim;
          bestEntity = entity;
          bestAlias = alias;
        }
      }
    }
  }

  if (bestEntity) {
    return {
      entity: bestEntity,
      matchStage: 'trigram_fuzzy',
      matchedAlias: bestAlias,
      confidence: bestScore,
    };
  }

  return null;
}

export function resolveCanonicalAutomotiveEntity(
  text: string
): CanonicalAutomotiveEntitySeed | null {
  return resolveCanonicalAutomotiveEntityFunnel(text)?.entity ?? null;
}

// ============================================================================
// WORKSHOP TRAP & KNOWN TOOL-BUG REGISTRY (ضدبریک و باگ‌های شناخته‌شده ابزار)
// ============================================================================

export interface WorkshopTrapOrToolBugEntry {
  id: string;
  kind: 'tool_bug' | 'fatal_brick_trap' | 'hardware_trap';
  severity: 'critical' | 'high' | 'warning';
  titleFa: string;
  affectedCodes: string[];
  summaryFa: string;
  mitigationFa: string;
  targetVolumeId: string;
  targetChapterId: string;
  targetAnchorId?: string;
}

const RAW_WORKSHOP_TRAP_AND_TOOL_BUG_REGISTRY: readonly WorkshopTrapOrToolBugEntry[] = [
  {
    id: 'bug-tnm-1404-valeo-j34-pedal',
    kind: 'tool_bug',
    severity: 'high',
    titleFa: 'باگ شناخته‌شده TNM ۱۴۰۴ روی والئو Valeo J34 (جداول Pedal 1/2 و محورهای Spark 16×14)',
    affectedCodes: ['J34', 'VALEO J34', '9661960880', 'TNM', 'PEDAL 1', 'PEDAL 2', 'SPARK ADVANCE'],
    summaryFa:
      'در نسخه ۱۴۰۴ نرم‌افزار TNM، جداول Pedal 1 و Pedal 2 معیوب بوده و هر دو به‌صورت یکسان نمایش داده می‌شوند (در حالی که دو جدول متفاوت هستند)؛ همچنین محورهای جدول Spark Advance 16×14 در TNM اشتباه نمایش داده می‌شوند.',
    mitigationFa:
      'برای ویرایش جداول پدال گاز J34 از WinOLS یا فایل آماده معتبر استفاده کنید؛ روی جدول Lambda Sensor 3 (16×11) در صورت نیاز به تغییر، حداکثر ۲ واحد کم کنید.',
    targetVolumeId: 'vol-master-10-remap-tuning-winols',
    targetChapterId: 'ch-remap-23-valeo-j34',
  },
  {
    id: 'trap-siemens-ccx-manual-brick',
    kind: 'fatal_brick_trap',
    severity: 'critical',
    titleFa: 'تله مرگبار CCX (ECMB / SIM2K-48VR / PGM 10): انتخاب دستی مدل باعث نابودی Bootloader و بریک می‌شود',
    affectedCodes: ['CCX', 'ECMB', 'SIM2K-48VR', 'PGM 10', 'PGM10'],
    summaryFa:
      'در ایسیو دوگانه‌سوز CCX (و لیبل تجاری مشابه PGM 10)، انتخاب دستی مدل در پروگرامر هسته مرکزی (Bootloader) را تخریب کرده و ایسیو کاملاً Brick و خاموش می‌شود.',
    mitigationFa:
      'هرگز مدل را دستی انتخاب نکنید؛ منحصراً از گزینه Auto-Detect پروگرامر استفاده کرده و پیش از رایت بکاپ کامل بگیرید.',
    targetVolumeId: 'vol-ref-04-ecu-fundamentals',
    targetChapterId: 'ch-siemens-hw-evolution',
  },
  {
    id: 'trap-siemens-noflash-9b00-voltage',
    kind: 'fatal_brick_trap',
    severity: 'critical',
    titleFa: 'قفل 9B00 در ایسیوهای زیمنس بدون فلش (CGD / CGE No-Flash / S100) هنگام افت ولتاژ زیر 12.5V',
    affectedCodes: ['9B00', 'NO-FLASH', 'CGD', 'CGE', 'S100'],
    summaryFa:
      'به‌دلیل ادغام کامل حافظه درون میکروکنترلر، افت ولتاژ باتری به زیر ۱۲.۵ ولت هنگام دانلود OBD باعث خطای قفل 9B00 و از کار افتادن ارتباط دیاگ می‌شود.',
    mitigationFa:
      'پیش از دانلود OBD حتماً استابلایزر/شارژر بالای 12.5V متصل کنید؛ در صورت بروز قفل 9B00، احیا فقط روی میز کار با JTAG / K-TAG / GPT ممکن است.',
    targetVolumeId: 'vol-ref-04-ecu-fundamentals',
    targetChapterId: 'ch-siemens-hw-evolution',
  },
  {
    id: 'trap-lznf-1397-autoid-brick',
    kind: 'tool_bug',
    severity: 'critical',
    titleFa: 'باگ Auto-ID دستگاه‌های آپدیت‌نشده روی LZNF تولید ۱۳۹۷ و قفل شدید SSAT (کسنس چینی)',
    affectedCodes: ['LZNF', 'SPC56', 'SSAT', 'KESENS', 'کسنس'],
    summaryFa:
      'برخی دیاگ‌های قدیمی ایسیو چینی LZNF (پردازنده ۳۲ بیتی SPC56) را به اشتباه «زیمنس معمولی» شناسایی می‌کنند. دانلود فایل زیمنس روی LZNF یا SSAT میکروکنترلر را قفل یا از کار می‌اندازد.',
    mitigationFa:
      'پیش از هر دانلود، بررسی چشمی لیبل کاغذی (وجود کلمات Kesens / LZNF / SSAT) الزامی است و فقط از فایل اختصاصی همان خانواده استفاده شود.',
    targetVolumeId: 'vol-master-10-remap-tuning-winols',
    targetChapterId: 'ch-remap-24-siemens-iran-matrix',
  },
  {
    id: 'trap-cge-1396-fake-label',
    kind: 'hardware_trap',
    severity: 'critical',
    titleFa: 'بحران ۱۳۹۶ بردهای CGE: برچسب فلش‌دار روی برد واقعی No-Flash و حک قالب CGE روی سوکت SIM2K-34VR',
    affectedCodes: ['CGE', 'SIM2K-34VR', '1396', '۱۳۹۶', 'C4E'],
    summaryFa:
      'در اواخر ۱۳۹۶ محموله‌ای از کروز با لیبل CGE فلش‌دار عرضه شد که جایگاه آی‌سی ۴۸ پایه آن خالی و No-Flash بود. همچنین کروز از قالب پلاستیکی سوکت CGE روی SIM2K-34VR استفاده کرده است.',
    mitigationFa:
      'به نوشته روی پلاستیک سوکت یا برچسب CGE بسنده نکنید؛ استعلام حافظه با Auto-Detect و بررسی برچسب E4 و کد ۴رقمی الزامی است. نام C4E در برخی منوها خطای نگارشی همان CBM E4 / CGE شبکه‌دار است.',
    targetVolumeId: 'vol-master-10-remap-tuning-winols',
    targetChapterId: 'ch-remap-24-siemens-iran-matrix',
  },
  {
    id: 'trap-ciz-ciu-grey-cts',
    kind: 'hardware_trap',
    severity: 'high',
    titleFa: 'خطای یکسره‌شدن فن در EF7 با ایسیو CIZ و سنسور دمای آب طوسی ۳ پین',
    affectedCodes: ['CIZ', 'CIU', 'EF7'],
    summaryFa:
      'در برخی سمندهای EF7 مجهز به CIZ با سنسور دمای آب طوسی (۳ پین)، دانلود فایل CIZ پارامتر دما را به هم ریخته و باعث کارکرد یکسره فن می‌شود.',
    mitigationFa:
      'برای رفع یکسره‌شدن فن روی سنسور طوسی ۳ پین، به‌جای دامپ CIZ از دامپ CIU استفاده کنید.',
    targetVolumeId: 'vol-ref-04-ecu-fundamentals',
    targetChapterId: 'ch-siemens-hw-evolution',
  },
  {
    id: 'trap-cee-calibration-speedometer',
    kind: 'hardware_trap',
    severity: 'high',
    titleFa: 'قانون سه‌کد زیمنس: عدم تطابق شماره کالیبراسیون در CEE / CBM E4 عقربه کیلومتر را از کار می‌اندازد',
    affectedCodes: ['CEE', 'CBM E4', 'C4E', 'CALIBRATION', 'BOOT REFERENCE', 'SOFTWARE REFERENCE'],
    summaryFa:
      'در ایسیوهای زیمنس عدم تطابق Boot Reference مانع استارت، عدم تطابق Software Reference باعث روشن شدن چک/بدکارکردن، و در خانواده شبکه‌دار CEE/CBM E4 عدم تطابق Calibration Number باعث قطعی کامل عقربه کیلومترشمار می‌شود.',
    mitigationFa:
      'پیش از دانلود، هر سه شناسه Boot Reference، Software Reference و Calibration Number را دقیقاً تطبیق دهید و در EZU/EasyU چک‌سام را اصلاح کنید.',
    targetVolumeId: 'vol-master-10-remap-tuning-winols',
    targetChapterId: 'ch-remap-24-siemens-iran-matrix',
  },
  {
    id: 'trap-cix34-cix48-no-obd-rollback',
    kind: 'hardware_trap',
    severity: 'high',
    titleFa: 'ایسیو وانت CIX34 / CIX48: ناپایداری و نبود دانلود بازگشتی مطمئن از پورت OBD',
    affectedCodes: ['CIX34', 'CIX48', 'C34', 'C48', 'ZAMYAD', 'ARISAN'],
    summaryFa:
      'ایسیوهای وانت نیسان زامیاد و آریسان (CIX34 / CIX48) قابلیت دانلود بازگشتی مستقیم و پایدار از طریق پورت OBD را ندارند.',
    mitigationFa:
      'ایمن‌ترین روش، خام‌سازی (Virginize) و تعریف کلید مجدد یا برنامه‌ریزی مستقیم روی برد با برد کاتک (Catek) و K-TAG است.',
    targetVolumeId: 'vol-master-10-remap-tuning-winols',
    targetChapterId: 'ch-remap-24-siemens-iran-matrix',
  },
  {
    id: 'trap-s48-not-siemens',
    kind: 'hardware_trap',
    severity: 'warning',
    titleFa: 'افسانه زیمنس پیروز شفق (S48): این ایسیو زیمنس نیست و پروتکل ساژم/والئو دارد',
    affectedCodes: ['S48', 'پیروز شفق'],
    summaryFa:
      'ایسیو گاز S48 ساخت پیروز شفق بر پایه معماری ساژم و والئو است و هرگز نباید با پروتکل زیمنس برنامه‌ریزی شود.',
    mitigationFa:
      'برای دانلود و عیب‌یابی ایسیو گاز S48 منحصراً پروتکل ساژم را انتخاب کنید.',
    targetVolumeId: 'vol-ref-04-ecu-fundamentals',
    targetChapterId: 'ch-siemens-hw-evolution',
  },
  {
    id: 'trap-siemens-immo-off-icu-disconnect',
    kind: 'fatal_brick_trap',
    severity: 'critical',
    titleFa: 'خط قرمز قطع فیزیکی سوکت ICU پیش از باز کردن سوییچ در زیمنس Immo Off',
    affectedCodes: ['Siemens', 'Immo Off', 'ICU', 'زیمنس', 'سوکت', 'ایمو', 'بی‌کد', 'سوییچ'],
    summaryFa:
      'در فرآیند Immo Off زیمنس، پس از رایت دامپ اصلاح‌شده هگز، قطع فیزیکی سوکت ICU پیش از اولین باز کردن سوییچ خط قرمز مطلق است؛ باز کردن سوییچ با سوکت وصل، کد ایموبلایزر را مجدداً روی فلش بازنویسی و قفل می‌کند.',
    mitigationFa:
      'پیش از باز کردن سوئیچ پس از دانلود دامپ بی‌کد، سوکت یونیت ICU را فیزیکی جدا کنید یا پین خط ایمو به ایسیو را قطع نمایید.',
    targetVolumeId: 'vol-ref-04-ecu-fundamentals',
    targetChapterId: 'ch-nb5-siemens-cgd-kesens',
    targetAnchorId: 'nb5:siemens:immo-off',
  },
  {
    id: 'trap-me17-ef7-to-tu5-one-way',
    kind: 'hardware_trap',
    severity: 'critical',
    titleFa: 'قانون یک‌طرفه بودن تبدیل سخت‌افزاری بوش ME17.9.71 (EF7 به TU5)',
    affectedCodes: ['ME17', 'ME17.9.71', 'EF7', 'TU5', 'تبدیل', 'یک‌طرفه', 'سخت‌افزار', 'تبدیل me17 ef7 به tu5'],
    summaryFa:
      'تبدیل سخت‌افزاری بوش ME17.9.71 از موتور EF7 به TU5 یک‌طرفه است؛ به علت تفاوت پایه‌های درایور دریچه گاز و مدار کویل، بازگرداندن برد تبدیل‌شده به EF7 امکان‌پذیر نیست.',
    mitigationFa:
      'پیش از تغییر قطعات برد ME17 و دانلود دامپ TU5، از نیاز قطعی اطمینان حاصل کنید زیرا فرآیند غیرقابل بازگشت است.',
    targetVolumeId: 'vol-ref-04-ecu-fundamentals',
    targetChapterId: 'ch-nb5-bosch-27pt-reference',
    targetAnchorId: 'nb5:bosch:conversion',
  },
  {
    id: 'trap-me17-no-open-case-rsa-gpt',
    kind: 'fatal_brick_trap',
    severity: 'critical',
    titleFa: 'ممنوعیت مطلق باز کردن قاب پلمپ ME17.9.71 و الزام خواندن دامپ با پروتکل GPT/RSA',
    affectedCodes: ['ME17', 'ME17.9.71', 'GPT', 'RSA', 'پلمپ', 'قاب', 'تریکور', 'قفل', 'پلمپ me17.9.71 gpt rsa'],
    summaryFa:
      'در مدل‌های ME17 به دلیل قفل سخت‌افزاری RSA میکروکنترلر تریکور (SAK-TC1724N)، خواندن دامپ فقط از طریق Bench / GPT روی پین‌های سوکت مجاز است و باز کردن قاب چسب‌خورده باعث پارگی متالیزه‌ها و بریک قطعی می‌شود.',
    mitigationFa:
      'هرگز قاب ایسیو ME17 را باز نکنید؛ منحصراً از کابل رابط Bench و پروتکل Tricore GPT بدون دستکاری سخت‌افزاری استفاده نمایید.',
    targetVolumeId: 'vol-ref-04-ecu-fundamentals',
    targetChapterId: 'ch-nb5-bosch-27pt-reference',
    targetAnchorId: 'nb5:bosch:gpt-rsa',
  },
  {
    id: 'trap-bosch-immo-off-ac-fan-cut',
    kind: 'tool_bug',
    severity: 'high',
    titleFa: 'هشدار قطع دائم کولر و دور تند فن در بی‌کدسازی غیرتخصصی خانواده بوش (Immo Off)',
    affectedCodes: ['Bosch', 'بوش', 'ایمو آف', 'Immo Off', 'کولر', 'فن', 'قطع', 'بی‌کد', 'بوش ایمو آف قطع کولر و فن'],
    summaryFa:
      'اعمال پچ‌های ناقص بی‌کدسازی (Immo-Off) روی ایسیوهای بوش (به‌ویژه ME7.4.4 و ME7.4.9) مدار رله کولر و فعال‌سازی دور فن را در خط فرمان نرم‌افزار قطع یا یکسره می‌کند.',
    mitigationFa:
      'برای ایسیوهای بوش اولویت اول استفاده از دامپ خام (Virgin) و تعریف کلید مجدد با دیاگ است؛ در صورت اجبار به بی‌کد، از پچ‌های مهندسی‌شده بدون دستکاری کدهای کولر و فن استفاده کنید.',
    targetVolumeId: 'vol-ref-04-ecu-fundamentals',
    targetChapterId: 'ch-nb5-bosch-27pt-reference',
    targetAnchorId: 'nb5:bosch:immo-off-ac',
  },
  // =========================================================================
  // SESSION 4: 10 NEW WORKSHOP ANTI-BRICK GUARDRAILS & CLINICAL TRAPS
  // =========================================================================
  {
    id: 'trap-s4-maw-tu3-electric-maifu',
    kind: 'hardware_trap',
    severity: 'high',
    titleFa: 'تله دریچه گاز غرب استیل MAW موتور TU3: فاقد کابل و استپر است (تمام برقی مایفو MAIFU)',
    affectedCodes: ['MAW', 'MAIFU', 'مایفو', 'TU3', 'EM1001', 'EM1002', 'غرب استیل', 'دریچه گاز MAW TU3'],
    summaryFa:
      'برخلاف جداول اشتباه رایج بازار، ایسیو غرب استیل (MAW) روی پژو ۲۰۶ تیپ ۲ موتور TU3 هرگز دریچه گاز سیمی یا استپر موتور مجزا ندارد؛ بلکه منحصراً مجهز به دریچه گاز تمام برقی پلیمری مایفو (MAIFU) با فرمان PWM پل H است.',
    mitigationFa:
      'در عیب‌یابی ۲۰۶ مدل ۱۳۹۶+ با ایسیو MAW (EM1001/EM1002) به دنبال سیم گاز یا استپر نگردید؛ سیگنال دوگانه پدال برقی و مسیر پل H دریچه مایفو را بررسی کنید.',
    targetVolumeId: 'vol-ref-02-electrical-multiplex',
    targetChapterId: 'ch-s4-visual-diagnosis-underhood',
    targetAnchorId: 's4:visual:maw-tu3-correction',
  },
  {
    id: 'trap-s4-tu5p-integrated-coil-block',
    kind: 'hardware_trap',
    severity: 'high',
    titleFa: 'تله کوئل پیشرانه TU5P (تارا و ۲۰۷ ارتقایافته): بلوک واحد یکپارچه با ۴ رابط، نه ۴ کوئل مدادی تکی',
    affectedCodes: ['TU5P', 'EC5', 'تارا', 'کوئل TU5P', 'کوئل یکپارچه', 'کوئل مدادی تکی'],
    summaryFa:
      'پیشرانه TU5P (با ایسیو کسنس/SSAT/AECS) برخلاف EF7 و K4M دارای ۴ کوئل مدادی منفصل و تکی نیست؛ بلکه از یک مجموعه کوئل یکپارچه قالب‌گیری‌شده (Integrated Coil Pack) با ۴ بوت لاستیکی و یک سوکت واحد ۶ پایه استفاده می‌کند.',
    mitigationFa:
      'برای سفارش قطعه و عیب‌یابی جرقه‌زنی ترتیبی موتور TU5P، کل بلوک کوئل یکپارچه و سوکت ۶ پایه مشترک آن را تست کنید و با کوئل تکی EF7 اشتباه نگیرید.',
    targetVolumeId: 'vol-ref-02-electrical-multiplex',
    targetChapterId: 'ch-s4-visual-diagnosis-underhood',
    targetAnchorId: 's4:visual:tu5p-coil-correction',
  },
  {
    id: 'trap-s4-me17-aluminum-throttle-material',
    kind: 'hardware_trap',
    severity: 'high',
    titleFa: 'تله متریال دریچه گاز بوش ME17.9.71: الزام دریچه تمام فلزی آلومینیومی و منع دریچه پلاستیکی',
    affectedCodes: ['ME17', 'ME17.9.71', 'دریچه گاز ME17', 'آلومینیومی', 'پلاستیکی', 'فلزی'],
    summaryFa:
      'ایسیو بوش ME17.9.71 برای ثبات حرارتی یورو ۵ منحصراً از دریچه گاز تمام فلزی آلومینیومی بهره می‌برد. دریچه‌های پوسته پلاستیکی مختص نسل قدیم ME7.4.4 هستند و در دماهای بالای ۱۰۰ درجه دچار دفرمگی و نوسان دور آرام (Hunting) می‌شوند.',
    mitigationFa:
      'هرگز دریچه گاز پلاستیکی نسل قدیم را روی پلتفرم بوش ME17 نصب نکنید؛ همواره از دریچه گاز تمام فلزی آلومینیومی مطابق کالیبراسیون ME17 استفاده کنید.',
    targetVolumeId: 'vol-ref-02-electrical-multiplex',
    targetChapterId: 'ch-s4-visual-diagnosis-underhood',
    targetAnchorId: 's4:visual:me17-throttle-o2',
  },
  {
    id: 'trap-s4-o2-socket-color-absolutism',
    kind: 'fatal_brick_trap',
    severity: 'critical',
    titleFa: 'تله مطلق‌گرایی رنگ سوکت سنسور اکسیژن: خطر سوختن درایور هیتر ECU (سوکت مشکی ME17 و NTK)',
    affectedCodes: ['O2', 'سنسور اکسیژن', 'سوکت مشکی', 'سوکت طوسی', 'سوکت سبز', 'NTK', 'هیتر'],
    summaryFa:
      'تعمیم «سوکت مشکی = زیمنس و سوکت سبز = بوش/ساژم» یک خطای پرخطر است؛ در بوش ME17 سنسور اکسیژن بالایی مشکی و پایینی طوسی است و بسیاری از سنسورهای NTK جایگزین ساژم نیز با سوکت مشکی عرضه می‌شوند.',
    mitigationFa:
      'ملاک انتخاب سنسور اکسیژن هرگز صرفاً رنگ سوکت نیست؛ حتماً شیارها و خارهای راهنما (Keyways) و اهم مقاومت گرم‌کن (Heater) متناسب با درایور ECU را با مولتی‌متر بسنجید.',
    targetVolumeId: 'vol-ref-02-electrical-multiplex',
    targetChapterId: 'ch-s4-visual-diagnosis-underhood',
    targetAnchorId: 's4:visual:o2-socket-color',
  },
  {
    id: 'trap-s4-s2000-to-j34-conversion-impossible',
    kind: 'hardware_trap',
    severity: 'critical',
    titleFa: 'تله تبدیل نرم‌افزاری ساژم S2000 به والئو J34: غیرممکن به‌دلیل فقدان سخت‌افزار پل H دریچه برقی',
    affectedCodes: ['S2000', 'J34', 'تبدیل S2000 به J34', 'پل H', 'دریچه گاز برقی'],
    summaryFa:
      'تبلیغات تبدیل ساژم S2000 (مانند S2000-10 یا 3E دریچه سیمی) به والئو J34 صرفاً با دانلود برنامه کاملاً مردود است؛ برد S2000 فاقد مدار قدرت و آی‌سی‌های پل H درایور موتور DC دریچه گاز برقی موجود در J34 است.',
    mitigationFa:
      'برای خودروهای ۲۰۶ مجهز به دریچه گاز برقی فقط از سخت‌افزار اصیل Valeo J34 (یا J35 برای TU5) استفاده کنید و از ریختن دامپ J34 روی بردهای S2000 بپرهیزید.',
    targetVolumeId: 'vol-ref-04-ecu-fundamentals',
    targetChapterId: 'ch-s4-sagem-valeo-sl96-v46',
    targetAnchorId: 's4:sagem:market-traps',
  },
  {
    id: 'trap-s4-pl4-pride-vs-peugeot-swap',
    kind: 'fatal_brick_trap',
    severity: 'critical',
    titleFa: 'تله جابجایی والئو PL4 پراید (M13) و پژو ۴۰۵ (XU7): تفاوت مدار درایور و مقاومت‌های کویل',
    affectedCodes: ['PL4', 'FC5_PL4', 'PL4 پراید', 'PL4 پژو', 'M13', 'XU7', 'کویل زیمنسی'],
    summaryFa:
      'اگرچه ظاهر قاب PL4 پراید و پژو ۴۰۵ یکسان است، اما نسخه XU7 برای کویل دوبل پهن ساژمی و نسخه پراید (M13) با پین‌آوت و مقاومت‌های مسیر کویل زیمنسی طراحی شده است؛ جابجایی مستقیم باعث آسیب به درایور کویل و سوختن ایسیو می‌شود.',
    mitigationFa:
      'هرگز PL4 پراید را بدون تغییر دامپ و اصلاح سخت‌افزاری مقاومت‌های مسیر کویل روی برد، روی پژو ۴۰۵ نصب نکنید و وضعیت ایموبلایزر خودرو را پیش از نصب بررسی کنید.',
    targetVolumeId: 'vol-ref-04-ecu-fundamentals',
    targetChapterId: 'ch-s4-sagem-valeo-sl96-v46',
    targetAnchorId: 's4:sagem:valeo-pl4',
  },
  {
    id: 'trap-s4-s2000-11-vs-10-fan-pinout',
    kind: 'hardware_trap',
    severity: 'critical',
    titleFa: 'تله جابجایی S2000-11 پیکان/آردی و S2000-10 پژو ۴۰۵: تفاوت پین‌آوت رله فن و خطر جوش آوردن',
    affectedCodes: ['S2000-11', 'S2000-10', 'S2000-11 PK', 'پیکان', 'پین‌آوت فن', 'رله فن'],
    summaryFa:
      'جابجایی مستقیم (Plug & Play) ایسیو S2000-11 (پیکان و آردی OHV) با S2000-10 (پژو ۴۰۵ و سمند XU7) به دلیل تفاوت بنیادین پین‌آوت رله‌های فن و سیستم ایموبلایزر در مدل‌های ILC/PL4 باعث یکسره‌شدن فن، روشن نشدن موتور یا داغ کردن شدید و سوختن واشر می‌شود.',
    mitigationFa:
      'کد پسوند دقیق روی لیبل (10، 10SLC، 10ILC، 11، 11PK) و نقشه پین‌آوت رله فن را پیش از جایگزینی تطبیق دهید و برای مدل‌های بدون ایمو از فایل خام مناسب استفاده کنید.',
    targetVolumeId: 'vol-ref-04-ecu-fundamentals',
    targetChapterId: 'ch-s4-sagem-valeo-sl96-v46',
    targetAnchorId: 's4:sagem:s2000-codes',
  },
  {
    id: 'trap-s4-sagem-resin-instant-thinner',
    kind: 'hardware_trap',
    severity: 'high',
    titleFa: 'تله شستشوی رزین ساژم با تینر فوری: تخریب خازن‌ها و پلاستیک برد — الزام تولوئن و حرارت کنترل‌شده',
    affectedCodes: ['رزین ساژم', 'تینر فوری', 'تولوئن', 'کف‌تراشی', 'S2000', 'AM29F200BB'],
    summaryFa:
      'استفاده از تینر فوری برای حل کردن موم و رزین سخت ایسیوهای ساژم/والئو S2000 باعث تورم و تخریب خازن‌ها، آسیب شدید به کانکتورهای پلاستیکی و متالیزه برد مدار چاپی می‌شود.',
    mitigationFa:
      'از تینر فوری مطلقاً استفاده نکنید؛ در صورت ضرورت دسترسی فیزیکی به آی‌سی‌های برد (95080 / AM29F200BB)، منحصراً از تولوئن یا حلال اختصاصی رزین به همراه حرارت موضعی ملایم هیتر بهره ببرید (و در مدل‌های پشتیبانی‌شده از OBD/JTAG بدون باز کردن قاب استفاده کنید).',
    targetVolumeId: 'vol-ref-04-ecu-fundamentals',
    targetChapterId: 'ch-s4-sagem-valeo-sl96-v46',
    targetAnchorId: 's4:sagem:resin-toluene',
  },
  {
    id: 'trap-s4-cts-minus40-m1d4-m1a3-jumper',
    kind: 'hardware_trap',
    severity: 'high',
    titleFa: 'تله و ترفند بالینی خطای منفی ۴۰ درجه سنسور دمای آب (-40°C CTS): جامپر منفی M1D4 به M1A3',
    affectedCodes: ['M1D4', 'M1A3', 'M1D4-M1A3', '-40', 'منفی ۴۰', 'سنسور دمای آب', 'CTS', 'J34', 'S2000'],
    summaryFa:
      'ثبت خطای دائم سنسور دمای آب و نمایش عدد منفی ۴۰ درجه (-40°C) در دیاگ ایسیوهای والئو J34 و ساژم S2000 اغلب نه از خرابی سنسور، بلکه به دلیل قطعی مسیر منفی مرجع درون لایه‌های داخلی برد ECU است.',
    mitigationFa:
      'به‌جای تعویض کامل ایسیو، پس از تست سلامت سنسور و دسته‌سیم، با یک پل سیمی (جامپر) پشت سوکت M1 پایه M1D4 را به پایه منفی مرجع M1A3 متصل کنید تا ولتاژ مرجع بازیابی شود.',
    targetVolumeId: 'vol-ref-04-ecu-fundamentals',
    targetChapterId: 'ch-s4-sagem-valeo-sl96-v46',
    targetAnchorId: 's4:sagem:cts-minus40-jumper',
  },
  {
    id: 'trap-s4-torque-optimum-tcu-thump',
    kind: 'fatal_brick_trap',
    severity: 'critical',
    titleFa: 'تله ناهماهنگی جداول Torque Optimum با TCU گیربکس اتوماتیک: ضربه شدید و تقه AL4 / CVT',
    affectedCodes: ['Torque Optimum', 'TCU', 'AL4', 'CVT', 'AECS', 'FC34', 'EZU', 'ME17', 'تقه گیربکس'],
    summaryFa:
      'در خودروهای اتوماتیک مجهز به ایسیوهای AECS (FC34)، کروز EZU و بوش ME17، تبادل گشتاور با یونیت گیربکس (TCU) بر بستر شبکه CAN لحظه‌ای است. دستکاری غیرحرفه‌ای جداول Torque Optimum تعادل ECU و TCU را برهم زده و باعث تقه شدید، ضربه تعویض دنده و استهلاک کلاچ‌ها می‌شود.',
    mitigationFa:
      'در ریمپ خودروهای اتوماتیک (دنا پلاس توربو، تارا اتوماتیک، ۲۰۷ اتوماتیک و کوییک CVT) از دستکاری نامتوازن جداول گشتاور بپرهیزید و تغییرات Torque Request / Optimum را هماهنگ با محدوده ایمن TCU کالیبره کنید.',
    targetVolumeId: 'vol-ref-04-ecu-fundamentals',
    targetChapterId: 'ch-s4-iran-china-4phase-timeline',
    targetAnchorId: 's4:timeline:conclusions-knock-can',
  },
  // =========================================================================
  // SESSION 5A: 10 NEW PRE-REMAP, BUFFER, ENDIAN, AECS & CALIBRATION TRAPS
  // =========================================================================
  {
    id: 'trap-s5a-map-over-400mbar-no-remap',
    kind: 'fatal_brick_trap',
    severity: 'critical',
    titleFa: 'خط قرمز مطلق پیش از ریمپ: فشار MAP درجا بالای 400 mbar (نرمال 340–360 mbar)',
    affectedCodes: ['MAP', '400 mbar', 'MAP 400', 'نشتی خلا', 'تایم سوپاپ', 'Live Data'],
    summaryFa:
      'عبور فشار منیفولد در دور آرام از 400 mbar (در برابر بازه سلامت 340–360 mbar در موتورهای TU5/EF7/XU7/M15) نشانه قطعی نشتی هوا، برهم‌خوردگی تایم تسمه/سوپاپ یا فیلر نامناسب است و ریمپ روی آن فاجعه‌بار است.',
    mitigationFa:
      'ریمپ را فوراً متوقف (STOP) کنید؛ ابتدا نشتی خلا، تایم مکانیکی تسمه/سوپاپ و فیلر را رفع کنید تا MAP درجا به زیر 370 mbar بازگردد.',
    targetVolumeId: 'vol-ref-03-diagnostics-dtc',
    targetChapterId: 'ch-s5a-dynamic-live-data-iran',
    targetAnchorId: 's5a:map-400mbar-maf-10kgh',
  },
  {
    id: 'trap-s5a-k4m-l90-cross-car-dump',
    kind: 'fatal_brick_trap',
    severity: 'critical',
    titleFa: 'قانون طلایی ممنوعیت انتقال فایل دامپ بین دو خودروی ال۹۰ / ساندرو (Siemens K4M / EMS3132)',
    affectedCodes: ['K4M', 'EMS3132', 'L90', 'ال۹۰', 'تندر ۹۰', 'ساندرو', 'انتقال فایل'],
    summaryFa:
      'در معماری ایسیو زیمنس رنو K4M (EMS3132)، ناحیه کدهای امنیتی ایموبلایزر و پیکربندی داخل دامپ گره خورده است؛ رایت مستقیم فایل ریمپ‌شده یک ال۹۰ روی ال۹۰ دیگر باعث قفل شدن سیستم ضدسرقت و روشن نشدن خودرو می‌شود.',
    mitigationFa:
      'هرگز فایل یک خودروی K4M را روی خودروی دیگر رایت نکنید؛ همواره از دامپ اورجینال همان خودرو بکاپ بگیرید و تغییرات کالیبراسیون را منحصراً روی فایل خود خودرو اعمال کنید.',
    targetVolumeId: 'vol-ref-04-ecu-fundamentals',
    targetChapterId: 'ch-s5a-label-ipco-bosch-aecs-delta',
    targetAnchorId: 's5a:siemens-k4m-l90-no-cross-copy',
  },
  {
    id: 'trap-s5a-aecs-denap-turbo-3variants',
    kind: 'fatal_brick_trap',
    severity: 'critical',
    titleFa: 'تله سه‌گانه AECS دنا پلاس توربو: ممنوعیت جابجایی دامپ MT / AT دارای پمپ خلاء / AT بدون پمپ خلاء',
    affectedCodes: ['AECS', 'دنا پلاس توربو', 'پمپ خلاء', 'Vacuum Pump', 'AECS وکیوم', 'MT', 'AT'],
    summaryFa:
      'ایسیو AECS دنا پلاس توربو در سه نسخه کاملاً مجزا (دستی MT، اتوماتیک دارای پمپ خلاء برقی ترمز و اتوماتیک بدون پمپ خلاء) تولید شده است؛ جابجایی فایل یا جداول بین این سه نسخه باعث خطای بحرانی ترمز، تقه شدید گیربکس و از کار افتادن خودرو می‌شود.',
    mitigationFa:
      'پیش از ریمپ دنا پلاس توربو، وجود فیزیکی پمپ خلاء برقی زیر کاپوت و شناسه دقیق نسخه MT/AT را با چک‌لیست لیبل‌خوانی تطبیق دهید.',
    targetVolumeId: 'vol-ref-04-ecu-fundamentals',
    targetChapterId: 'ch-s5a-label-ipco-bosch-aecs-delta',
    targetAnchorId: 's5a:aecs-denap-turbo-3variants',
  },
  {
    id: 'trap-s5a-ngk-vs-bosch-inverse-heatrange',
    kind: 'hardware_trap',
    severity: 'high',
    titleFa: 'تله معکوس کد حرارتی شمع (NGK در برابر Bosch): عدد بالاتر در NGK سردتر و در Bosch گرم‌تر است',
    affectedCodes: ['NGK', 'Bosch', 'NGK Bosch', 'کد حرارتی', 'شمع سرد', 'شمع گرم', 'Heat Range'],
    summaryFa:
      'در سیستم کدگذاری NGK افزایش عدد به معنای شمع سردتر است (مثلاً NGK 7 سردتر از NGK 6)، اما در بوش دقیقاً برعکس بوده و کاهش عدد نشانه شمع سردتر است (Bosch 6 سردتر از Bosch 7). اشتباه در این قاعده باعث نصب شمع بیش‌ازحد گرم و ذوب الکترود/Pre-ignition می‌شود.',
    mitigationFa:
      'پیش از انتخاب شمع یک پله سردتر برای Stage 1/2 یا توربو، جدول تطبیق معکوس NGK مقابل Bosch را کنترل کنید (NGK 7 ⇄ Bosch 6).',
    targetVolumeId: 'vol-ref-01-engine-mechanics',
    targetChapterId: 'ch-s5a-torque-chain-knock-plugs',
    targetAnchorId: 's5a:spark-plug-ngk-vs-bosch',
  },
  {
    id: 'trap-s5a-preignition-not-retardable',
    kind: 'fatal_brick_trap',
    severity: 'critical',
    titleFa: 'تله کلینیکی Pre-ignition (خودسوزی پیش از جرقه): با ریتارد آوانس در ECU قابل مهار نیست',
    affectedCodes: ['Pre-ignition', 'Detonation', 'پیش‌احتراق', 'ناک', 'ریتارد', 'ذوب پیستون'],
    summaryFa:
      'برخلاف Detonation که پس از جرقه شمع رخ می‌دهد و با ریتارد آوانس مهار می‌شود، در Pre-ignition مخلوط پیش از رسیدن جرقه توسط نقطه داغ (شمع گرم/کربن/لبه سوپاپ) مشتعل می‌شود و ریتارد کردن جرقه در نقشه هیچ اثری بر متوقف کردن آن ندارد.',
    mitigationFa:
      'در برخورد با علائم Pre-ignition به ریتارد نرم‌افزاری اکتفا نکنید؛ فوراً کد حرارتی شمع، دمای محفظه احتراق، رسوب کربن و نشتی روغن را رفع کنید.',
    targetVolumeId: 'vol-ref-01-engine-mechanics',
    targetChapterId: 'ch-s5a-torque-chain-knock-plugs',
    targetAnchorId: 's5a:preignition-vs-detonation',
  },
  {
    id: 'trap-s5a-popbang-catalyst-melt-1000c',
    kind: 'hardware_trap',
    severity: 'high',
    titleFa: 'خطر ذوب کامل کاتالیزور (900–1000°C) و آسیب سوپاپ اگزوز در ریمپ Pop & Bang / Backfire',
    affectedCodes: ['Pop & Bang', 'Backfire', 'Hard Cut-off', 'کاتالیزور', 'پاپ اند بنگ', '1000°C'],
    summaryFa:
      'فعال‌سازی Pop & Bang و Backfire با ریتارد شدید جرقه و تأخیر در Overrun Fuel Cut باعث احتراق سوخت در منیفولد اگزوز، جهش دمای کاتالیزور به 900 تا 1000 درجه سانتی‌گراد و ذوب شدن شبکه سرامیکی آن (و آسیب پره توربو) می‌شود.',
    mitigationFa:
      'اعمال Pop & Bang روی خودروی دارای کاتالیزور فابریک اکیداً ممنوع است؛ فقط پس از نصب Downpipe/حذف کاتالیزور و با محدودسازی دمای EGT و بازه دور مجاز است.',
    targetVolumeId: 'vol-master-10-remap-tuning-winols',
    targetChapterId: 'ch-s5a-remap-philosophy-stages',
    targetAnchorId: 's5a:pop-bang-catalyst-1000c',
  },
  {
    id: 'trap-s5a-16bit-in-8bit-buffer-corrupt',
    kind: 'fatal_brick_trap',
    severity: 'critical',
    titleFa: 'تله ویرایش جدول ۱۶ بیتی (0–65535) در مد ۸ بیتی (0–255) و اشتباه اندیان LoHi/HiLo در Hex Dump',
    affectedCodes: ['8bit', '16bit', 'Endian', 'LoHi', 'HiLo', '03 E8', 'E8 03', 'Hex Dump', 'بافر'],
    summaryFa:
      'خواندن و تغییر دادن سلول‌های یک جدول ۱۶ بیتی در مد ۸ بیتی باعث گسیختگی بایت بالا و پایین (مثلاً تبدیل 03 E8 به دو عدد بی‌ربط) و تخریب کامل نقشه ECU و ایجاد خطای چک‌سام/کارکرد فاجعه‌بار موتور می‌شود.',
    mitigationFa:
      'پیش از ویرایش در WinOLS یا بافر پروگرامر، عرض بیت واقعی نقشه (8-bit مقابل 16-bit) و ترتیب بایت پردازنده (Little-Endian LoHi در برابر Big-Endian HiLo) را قطعی تنظیم کنید.',
    targetVolumeId: 'vol-master-10-remap-tuning-winols',
    targetChapterId: 'ch-s5a-ecu-binary-hex-endian',
    targetAnchorId: 's5a:endianness-lohi-hilo',
  },
  {
    id: 'trap-s5a-oversized-throttle-tps-map',
    kind: 'hardware_trap',
    severity: 'warning',
    titleFa: 'تله دریچه گاز بزرگ‌تر از استاندارد (مثلاً نیسان روی پژو): اشباع MAP در TPS 50–60%',
    affectedCodes: ['TPS', 'دریچه گاز بزرگتر', 'دریچه نیسان', 'اشباع MAP', 'TPS 50', 'TPS 60'],
    summaryFa:
      'نصب دریچه گاز با قطر بزرگ‌تر روی پیشرانه تنفس طبیعی باعث می‌شود در بازشدن تنها ۵۰ تا ۶۰ درصد دریچه گاز، فشار منیفولد (MAP) به فشار اتمسفر برسد و نیمه دوم کورس پدال عملاً بی‌اثر شده و محاسبه بار موتور مختل شود.',
    mitigationFa:
      'با تست Live Data رابطه TPS و MAP را بسنجید؛ در صورت اشباع زودهنگام MAP، از ریمپ کورکورانه پدال خودداری و نقشه بار/دریچه را متناسب با سطح مقطع جدید بازتنظیم کنید.',
    targetVolumeId: 'vol-ref-03-diagnostics-dtc',
    targetChapterId: 'ch-s5a-mechanical-fuel-basemap',
    targetAnchorId: 's5a:oversized-throttle-tps-50-60',
  },
  {
    id: 'trap-s5a-partial-vs-full-dump-confusion',
    kind: 'fatal_brick_trap',
    severity: 'critical',
    titleFa: 'تله اشتباه گرفتن Partial Dump (صرفاً جداول) با Full Dump (بکاپ کامل ضد-بریک)',
    affectedCodes: ['Partial Dump', 'Full Dump', 'بکاپ کامل', 'دامپ ناقص', 'OBD', 'Bench'],
    summaryFa:
      'خوانش OBD در بسیاری از ایسیوها صرفاً Partial Dump (ناحیه جداول کالیبراسیون) را ذخیره می‌کند و فاقد Bootloader، سیستم‌عامل و ناحیه EEPROM/Immo است؛ در صورت قطع برق یا قفل شدن ECU، این فایل به تنهایی قادر به احیای کامل ایسیو نیست.',
    mitigationFa:
      'پیش از عملیات‌های پرریسک یا روی ایسیوهای دارای قفل TPROT، حتماً بکاپ کامل Full Dump (Bench/Boot) تهیه و با نام‌گذاری استاندارد ORI آرشیو کنید.',
    targetVolumeId: 'vol-master-10-remap-tuning-winols',
    targetChapterId: 'ch-s5a-remap-philosophy-stages',
    targetAnchorId: 's5a:full-vs-partial-dump',
  },
  {
    id: 'trap-s5a-torque-based-pedal-without-optimum-limp',
    kind: 'fatal_brick_trap',
    severity: 'critical',
    titleFa: 'تله Limp Mode در سیستم‌های Torque-Based: افزایش پدال بدون اصلاح Torque Optimum (مرتبط با trap-s4-torque-optimum-tcu-thump)',
    affectedCodes: ['Torque-Based', 'Optimum Torque', 'Limp Mode', 'پدال', 'گشتاور', 'trap-s4-torque-optimum-tcu-thump'],
    summaryFa:
      'در زنجیره چهارمرحله‌ای Torque-Based (پدال ← گشتاور درخواستی ← محدودکننده/Optimum ← هوا/سوخت/جرقه)، افزایش درخواست پدال بدون هماهنگ‌سازی جداول Optimum Torque و Torque Limiter باعث تشخیص عدم تطابق گشتاور (Torque Monitoring) و ورود فوری موتور به Limp Mode (و تقه TCU در اتوماتیک) می‌شود.',
    mitigationFa:
      'تمامی حلقه‌های زنجیره چهارمرحله‌ای گشتاور را هم‌راستا با یکدیگر (و مطابق قیدهای trap-s4-torque-optimum-tcu-thump در گیربکس اتوماتیک) کالیبره کنید.',
    targetVolumeId: 'vol-ref-01-engine-mechanics',
    targetChapterId: 'ch-s5a-torque-chain-knock-plugs',
    targetAnchorId: 's5a:torque-based-4stage-chain',
  },
  // --- Session 5B Anti-Brick & Workshop Traps (Lessons 11–20) ---
  {
    id: 'trap-s5b-01-winols-titlebar-demo-export',
    kind: 'tool_bug',
    severity: 'high',
    titleFa: 'تله حالت Demo در نوار عنوان (Title Bar) WinOLS 2.24: غیرفعال بودن Export فایل باینری .bin',
    affectedCodes: ['WinOLS Demo', 'Demo', 'Title Bar', 'Export', 'WinOLS v2.24', '2.24'],
    summaryFa:
      'در صورت عدم اجرای کامل پچ/لودر یا باز شدن اشتباه نسخه اصلی WinOLS، عبارت «Demo» در نوار عنوان بالای پنجره ظاهر می‌شود و قابلیت Export خروجی فایل باینری (.bin) و چک‌سام غیرفعال یا مسدود می‌گردد.',
    mitigationFa:
      'همیشه پیش از شروع کار و استخراج جدول، نوار عنوان بالای WinOLS را بررسی کنید که واژه «Demo» دیده نشود و از آیکون پرتابل پچ‌شده اجرا کرده باشید.',
    targetVolumeId: 'vol-ref-05-advanced-remap-winols',
    targetChapterId: 'ch-s5b-winols-setup-chinese-bosch',
    targetAnchorId: 's5b:winols-224-portable-demo-trap',
  },
  {
    id: 'trap-s5b-02-ario-vs-brilliance-me7-address-swap',
    kind: 'fatal_brick_trap',
    severity: 'critical',
    titleFa: 'تله مرگبار جابه‌جایی آدرس‌های ایسیو آریو (Zotye Z300) و برلیانس در بوش ME7 چینی',
    affectedCodes: ['آریو', 'برلیانس', 'Ario', 'Brilliance', 'ME7 چینی', 'Z300', 'H330', 'H230'],
    summaryFa:
      'اگرچه ظاهر و سخت‌افزار تک‌سوکت بوش ME7 روی آریو و برلیانس مشابه دیده می‌شود، آدرس‌دهی نقشه‌های کالیبراسیون، فندک‌ها و بلوک‌های ایموبلایزر/چک‌سام آن‌ها متفاوت است و تزریق یا اعمال آدرس‌های برلیانس روی آریو (یا برعکس) موجب خرابی دامپ و عدم استارت یا بریک شدن ECU می‌شود.',
    mitigationFa:
      'هرگز Map Pack یا فایل کالیبره برلیانس را مستقیماً روی آریو رایت نکنید؛ ابتدا با ID فایل و ساختار ۸×۸/۱۶×۱۶ در WinOLS آدرس‌ها را تطبیق دهید.',
    targetVolumeId: 'vol-ref-05-advanced-remap-winols',
    targetChapterId: 'ch-s5b-winols-setup-chinese-bosch',
    targetAnchorId: 's5b:chinese-bosch-m7-me7-me788-ario-brilliance',
  },
  {
    id: 'trap-s5b-03-close-without-saving-damos-corrupt',
    kind: 'hardware_trap',
    severity: 'high',
    titleFa: 'قانون حیاتی Close Without Saving: ذخیره تصادفی روی پروژه مرجع DAMOS (.ols) باعث تخریب Map Pack می‌شود',
    affectedCodes: ['Close Without Saving', 'DAMOS', '.kp', '.ols', 'Map Pack', 'ذخیره پروژه'],
    summaryFa:
      'اگر هنگام بستن فایل DAMOS یا پروژه مرجع (.ols) در WinOLS گزینه Save را بزنید، تغییرات تستی یا بافرهای جابه‌جاشده درون مرجع اصلی بازنویسی شده و در تمام پروژه‌های آینده مشتریان آدرس‌ها و مقادیر مرجع را خراب می‌کند.',
    mitigationFa:
      'پس از اتمام استفاده یا Export نقشه به صورت .kp، پنجره DAMOS مرجع را همواره فقط با گزینه «Close Without Saving» ببندید و فایل مرجع را Read-Only نگهداری کنید.',
    targetVolumeId: 'vol-ref-05-advanced-remap-winols',
    targetChapterId: 'ch-s5b-damos-a2l-lookalike-lock',
    targetAnchorId: 's5b:kp-ols-close-without-saving-offset',
  },
  {
    id: 'trap-s5b-04-delete-all-checksum-blocks-brick',
    kind: 'fatal_brick_trap',
    severity: 'critical',
    titleFa: 'تله حذف تمام بلوک‌های چک‌سام در Task List وینولز ← بریک قطعی و ازکارافتادن خودرو',
    affectedCodes: ['Checksum', 'Task List', 'Delete Checksum', 'چک‌سام', 'Extended View', 'بریک'],
    summaryFa:
      'پاک کردن تمام بلوک‌های Checksum در پنجره Task یا انتخاب گزینه حذف یکپارچه هنگام وارد کردن فایل جدید، باعث می‌شود فایل خروجی بدون تصحیح CRC/Checksum محاسبه‌شده رایت شود و ECU پس از بستن سوئیچ وارد بوت‌بریک شود.',
    mitigationFa:
      'در پنجره Task List چک‌سام WinOLS، وضعیت سبز بودن تمام بلوک‌ها را تایید کنید و هرگز تمام بلوک‌های چک‌سام را حذف یا غیرفعال نکنید (در موارد ویژه بدون پلاگین از اصلاح چک‌سام با پروگرامر TNM 7000 پیش از رایت استفاده کنید).',
    targetVolumeId: 'vol-ref-05-advanced-remap-winols',
    targetChapterId: 'ch-s5b-winols-setup-chinese-bosch',
    targetAnchorId: 's5b:winols-checksum-extended-allblocks-trap',
  },
  {
    id: 'trap-s5b-05-titanium-exe-moved-from-folder',
    kind: 'tool_bug',
    severity: 'warning',
    titleFa: 'تله جابه‌جایی فایل .exe نرم‌افزار ECM Titanium بدون همراهی کتابخانه WDmapi1100.dll',
    affectedCodes: ['WDmapi1100.dll', 'ECM Titanium', 'Titanium', 'dll', 'پرتابل', 'اجرا نشدن'],
    summaryFa:
      'جابه‌جا کردن یا کپی مستقل فایل اجرایی Titanium.exe روی دسکتاپ بدون تمام فایل‌های پوشه مادر به‌ویژه WDmapi1100.dll موجب خطای Missing DLL و باز نشدن نرم‌افزار یا کرش هنگام بارگذاری درایور می‌شود.',
    mitigationFa:
      'پوشه کامل پرتابل ECM Titanium را یکجا نگهداری کرده و برای دسترسی سریع فقط Shortcut بسازید (نه Move کردن فایل .exe).',
    targetVolumeId: 'vol-ref-05-advanced-remap-winols',
    targetChapterId: 'ch-s5b-winols-setup-chinese-bosch',
    targetAnchorId: 's5b:ecm-titanium-wdmapi1100-portable',
  },
  {
    id: 'trap-s5b-06-k4m-l90-dump-cross-car-swap',
    kind: 'fatal_brick_trap',
    severity: 'critical',
    titleFa: 'تله انتقال مستقیم فایل ریمپ یا دامپ یک خودروی K4M (ال۹۰) روی خودروی K4M دیگر با سخت‌افزار متفاوت',
    affectedCodes: ['K4M', 'ال۹۰', 'L90', 'EMS3132', 'کپی فایل', 'تعویض دامپ'],
    summaryFa:
      'کپی یا رایت مستقیم فایل ریمپ‌شده یک دستگاه ال۹۰/ساندرو (K4M) روی خودروی دیگر بدون مطابقت کامل کد نرم‌افزار و کالیبراسیون، به‌دلیل اختلاف بلوک‌های Immo، UCH و ورژن کالیبراسیون باعث روشن نشدن خودرو یا قفل ایموبلایزر می‌شود.',
    mitigationFa:
      'فقط دامپ خوانده‌شده از همان ECU (ORI) را ویرایش و سپس مجدداً روی همان خودرو رایت کنید؛ در صورت جابه‌جایی کالیبراسیون از مقایسه Connected Project با Offset صحیح استفاده کنید.',
    targetVolumeId: 'vol-ref-05-advanced-remap-winols',
    targetChapterId: 'ch-s5b-manual-map-axis-factor',
    targetAnchorId: 's5b:connected-project-siemens-immo-202020',
  },
  {
    id: 'trap-s5b-07-exposed-egt-sensor-turbo-shred',
    kind: 'hardware_trap',
    severity: 'critical',
    titleFa: 'خطر فاجعه‌بار خرد شدن پره‌های توربو: نصب سنسور EGT نوک‌باز (Exposed Tip) قبل از توربین',
    affectedCodes: ['EGT', 'Exposed Tip', 'Type K', 'ترموکوپل', 'درپوش‌دار', 'Sheathed', 'توربین'],
    summaryFa:
      'سنسورهای دمای اگزوز تیپ K نوک‌باز (بدون غلاف فولادی) در دمای بالای ۸۵۰ تا ۹۵۰ درجه و پالس‌های سرعت‌بالای دود پیش از توربو شکننده هستند؛ کنده شدن نوک ترموکوپل مستقیم وارد پره داغ توربین شده و توربوشارژر را به‌کلی منهدم می‌کند.',
    mitigationFa:
      'برای خودروهای توربو پیش از هوزینگ اگزوز، اکیداً فقط از ترموکوپل تیپ K غلاف‌دار فولادی (Closed/Sheathed Inconel Tip) استفاده کنید.',
    targetVolumeId: 'vol-master-09-test-tools-dyno',
    targetChapterId: 'ch-s5b-dyno-wideband-dragy-7runs',
    targetAnchorId: 's5b:plex-knock-egt-sheathed-turbo',
  },
  {
    id: 'trap-s5b-08-me744-skip-3min-keyoff-throttle-limp',
    kind: 'hardware_trap',
    severity: 'high',
    titleFa: 'قانون ۳ دقیقه بستن سوئیچ در بوش ME7.4.4 (۲۰۶ تیپ ۵): استارت فوری ← خطای دریچه گاز و Limp Mode',
    affectedCodes: ['ME7.4.4', '۳ دقیقه', '3 دقیقه', 'آداپتیشن', 'دریچه گاز برقی', 'تیپ ۵', 'TU5'],
    summaryFa:
      'در ECU بوش ME7.4.4 پس از اتمام رایت فایل ریمپ و باز/بستن اولیه، حافظه تطبیقی دریچه گاز برقی (Throttle Adaptation) نیاز به فرصت کامل خاموشی و ذخیره‌سازی دارد؛ استارت زدن سریع پیش از تکمیل قانون ۳ دقیقه بستن سوئیچ سبب گاز نخوردن و ورود خودرو به حالت اضطراری Limp Mode می‌شود.',
    mitigationFa:
      'بلافاصله پس از دانلود فایل ME7.4.4، سوئیچ را ۳ دقیقه کامل ببندید (بدون قطع باتری یا باز کردن درب) تا صدای کلیک رله دوبل و آداپتیشن دریچه تکمیل شود، سپس سوئیچ باز کرده ۳۰ ثانیه مکث کنید.',
    targetVolumeId: 'vol-master-09-test-tools-dyno',
    targetChapterId: 'ch-s5b-dyno-wideband-dragy-7runs',
    targetAnchorId: 's5b:206-me744-run1-to-run7-3min-rule',
  },
  {
    id: 'trap-s5b-09-immo-off-overflashed-with-stock-brick',
    kind: 'fatal_brick_trap',
    severity: 'critical',
    titleFa: 'تله خودروهای Immo-Off بازار ایران: رایت فایل استوک استاندارد کد ضدسرقت را دوباره فعال و خودرو را خاموش می‌کند',
    affectedCodes: ['Immo-Off', 'Immo Off', 'ایموبلایزر', 'بی‌کد', 'چراغ کد', 'روشن نشدن', '20 20 20'],
    summaryFa:
      'بسیاری از خودروهای کارکرده در بازار ایران پیش‌تر به صورت نرم‌افزاری Immo-Off (حذف کد سوئیچ، مثلاً با بایت‌های 20 20 20 و تغییر 01 به 00 در زیمنس) شده‌اند؛ در صورت جایگزینی یک فایل استاندارد استوک یا فایل تیون‌شده از آرشیو بدون حفظ بلوک Immo-Off، کد ضدسرقت مجدداً فعال شده و خودرو استارت نمی‌خورد.',
    mitigationFa:
      'همیشه فقط روی دامپ ORI خوانده‌شده از خود خودرو ریمپ بزنید تا نواحی بی‌کد دست‌نخورده بمانند (یا بایت‌های ایمو را مقایسه و حفظ کنید و در صورت لزوم با اکسس‌کد تعریف کلید انجام دهید).',
    targetVolumeId: 'vol-master-10-remap-tuning-winols',
    targetChapterId: 'ch-s5b-post-remap-crisis-relearn',
    targetAnchorId: 's5b:immo-off-trap-hidden-knock',
  },
  {
    id: 'trap-s5b-10-throttle-cut-over-5000rpm-pedal-load',
    kind: 'hardware_trap',
    severity: 'high',
    titleFa: 'تله کُپ و برش دریچه گاز برقی بالای ۵۰۰۰ RPM: ریمپ نامتوازن پدال در برابر محدودکننده‌های بار/گشتاور',
    affectedCodes: ['۵۰۰۰', '5000', 'کپ', 'برش دریچه', 'دریچه گاز برقی', 'Throttle Cut', 'پدال'],
    summaryFa:
      'تغییر تهاجمی و نامتوازن جدول دریچه گاز/پدال بدون هماهنگ‌سازی نقشه بار مجاز (Desired Load / Optimum Torque) در دورهای بالای ۵۰۰۰ RPM باعث بسته شدن خودکار دریچه گاز توسط ناظر گشتاور ECU برای پیشگیری از Overshoot گشتاور می‌شود.',
    mitigationFa:
      'همبستگی جدول پدال را با محدودکننده گشتاور و راندمان حجمی در دور بالا حفظ کنید و در تست جاده Live Data زاویه واقعی دریچه (ETC) را بالای ۵۰۰۰ RPM پایش نمایید.',
    targetVolumeId: 'vol-master-10-remap-tuning-winols',
    targetChapterId: 'ch-s5b-post-remap-crisis-relearn',
    targetAnchorId: 's5b:throttle-cut-over-5000rpm-protocol',
  },
];

export const WORKSHOP_TRAP_AND_TOOL_BUG_REGISTRY: readonly WorkshopTrapOrToolBugEntry[] =
  RAW_WORKSHOP_TRAP_AND_TOOL_BUG_REGISTRY.map((entry) => {
    const resolved = resolveCanonicalChapterTarget(
      entry.targetVolumeId,
      entry.targetChapterId,
      entry.targetAnchorId
    );
    return {
      ...entry,
      targetVolumeId: resolved.targetVolumeId,
      targetChapterId: resolved.targetChapterId,
      ...(resolved.targetAnchorId ? { targetAnchorId: resolved.targetAnchorId } : {}),
    };
  });

export function matchWorkshopTrapsAndToolBugs(query: string): WorkshopTrapOrToolBugEntry[] {
  const clean = (query || '')
    .trim()
    .toLowerCase()
    .replace(/ك/g, 'ک')
    .replace(/ي/g, 'ی');
  if (!clean || clean.length < 2) return [];
  const tokens = clean.split(/[\s,/\\-]+/).filter((t) => t.length >= 2);

  return WORKSHOP_TRAP_AND_TOOL_BUG_REGISTRY.filter((entry) => {
    const titleNorm = entry.titleFa.toLowerCase().replace(/ك/g, 'ک').replace(/ي/g, 'ی');
    const summaryNorm = entry.summaryFa.toLowerCase().replace(/ك/g, 'ک').replace(/ي/g, 'ی');
    const codesNorm = entry.affectedCodes.map((c) =>
      c.toLowerCase().replace(/ك/g, 'ک').replace(/ي/g, 'ی')
    );
    const haystack = `${titleNorm} ${summaryNorm} ${codesNorm.join(' ')}`;

    if (haystack.includes(clean)) return true;

    // Check if entry's affected codes match any of query tokens
    const matchesCode = codesNorm.some((code) => {
      if (clean.includes(code)) return true;
      return tokens.some((tok) => tok === code || (code.length >= 3 && tok.includes(code)));
    });
    if (matchesCode) return true;

    // Specific intent matches (Session 3)
    if (
      (clean.includes('immo off') || clean.includes('ایمو آف') || clean.includes('بی‌کد')) &&
      (clean.includes('زیمنس') || clean.includes('icu') || clean.includes('سوکت')) &&
      entry.id === 'trap-siemens-immo-off-icu-disconnect'
    ) {
      return true;
    }
    if (
      (clean.includes('me17') || clean.includes('me17.9.71')) &&
      (clean.includes('ef7') || clean.includes('tu5') || clean.includes('تبدیل')) &&
      entry.id === 'trap-me17-ef7-to-tu5-one-way'
    ) {
      return true;
    }
    if (
      (clean.includes('me17') || clean.includes('me17.9.71') || clean.includes('تریکور')) &&
      (clean.includes('gpt') || clean.includes('rsa') || clean.includes('پلمپ')) &&
      entry.id === 'trap-me17-no-open-case-rsa-gpt'
    ) {
      return true;
    }
    if (
      (clean.includes('بوش') || clean.includes('bosch')) &&
      (clean.includes('ایمو') || clean.includes('immo')) &&
      (clean.includes('کولر') || clean.includes('فن') || clean.includes('قطع')) &&
      entry.id === 'trap-bosch-immo-off-ac-fan-cut'
    ) {
      return true;
    }

    // Specific intent matches (Session 4)
    if (
      (clean.includes('maw') || clean.includes('غرب استیل') || clean.includes('مایفو')) &&
      (clean.includes('tu3') || clean.includes('دریچه') || clean.includes('سیمی')) &&
      entry.id === 'trap-s4-maw-tu3-electric-maifu'
    ) {
      return true;
    }
    if (
      (clean.includes('tu5p') || clean.includes('تارا')) &&
      (clean.includes('کوئل') || clean.includes('کویل') || clean.includes('مدادی')) &&
      entry.id === 'trap-s4-tu5p-integrated-coil-block'
    ) {
      return true;
    }
    if (
      clean.includes('me17') &&
      (clean.includes('دریچه') || clean.includes('پلاستیکی') || clean.includes('آلومینیوم') || clean.includes('فلزی')) &&
      entry.id === 'trap-s4-me17-aluminum-throttle-material'
    ) {
      return true;
    }
    if (
      (clean.includes('اکسیژن') || clean.includes('o2')) &&
      (clean.includes('سوکت') || clean.includes('مشکی') || clean.includes('سبز') || clean.includes('رنگ') || clean.includes('ntk')) &&
      entry.id === 'trap-s4-o2-socket-color-absolutism'
    ) {
      return true;
    }
    if (
      (clean.includes('s2000') || clean.includes('ساژم')) &&
      clean.includes('j34') &&
      entry.id === 'trap-s4-s2000-to-j34-conversion-impossible'
    ) {
      return true;
    }
    if (
      clean.includes('pl4') &&
      (clean.includes('پراید') || clean.includes('پژو') || clean.includes('405') || clean.includes('۴۰۵') || clean.includes('جابجایی')) &&
      entry.id === 'trap-s4-pl4-pride-vs-peugeot-swap'
    ) {
      return true;
    }
    if (
      (clean.includes('s2000-11') || clean.includes('s2000-10') || clean.includes('پیکان')) &&
      (clean.includes('فن') || clean.includes('جابجایی') || clean.includes('پژو')) &&
      entry.id === 'trap-s4-s2000-11-vs-10-fan-pinout'
    ) {
      return true;
    }
    if (
      (clean.includes('رزین') || clean.includes('تینر') || clean.includes('تولوئن')) &&
      entry.id === 'trap-s4-sagem-resin-instant-thinner'
    ) {
      return true;
    }
    if (
      (clean.includes('m1d4') || clean.includes('m1a3') || clean.includes('-40') || clean.includes('منفی ۴۰') || clean.includes('منفی 40')) &&
      entry.id === 'trap-s4-cts-minus40-m1d4-m1a3-jumper'
    ) {
      return true;
    }
    if (
      (clean.includes('torque optimum') || clean.includes('تقه') || clean.includes('tcu') || clean.includes('al4') || clean.includes('cvt')) &&
      (clean.includes('aecs') || clean.includes('ezu') || clean.includes('me17') || clean.includes('گیربکس') || clean.includes('torque')) &&
      entry.id === 'trap-s4-torque-optimum-tcu-thump'
    ) {
      return true;
    }

    // Specific intent matches (Session 5A)
    if (
      (clean.includes('map') || clean.includes('مپ')) &&
      (clean.includes('400') || clean.includes('۴۰۰') || clean.includes('mbar') || clean.includes('خلا')) &&
      entry.id === 'trap-s5a-map-over-400mbar-no-remap'
    ) {
      return true;
    }
    if (
      (clean.includes('k4m') || clean.includes('ems3132') || clean.includes('ال۹۰') || clean.includes('l90') || clean.includes('ساندرو')) &&
      entry.id === 'trap-s5a-k4m-l90-cross-car-dump'
    ) {
      return true;
    }
    if (
      (clean.includes('aecs') || clean.includes('دنا')) &&
      (clean.includes('وکیوم') || clean.includes('خلاء') || clean.includes('vacuum') || clean.includes('توربو')) &&
      entry.id === 'trap-s5a-aecs-denap-turbo-3variants'
    ) {
      return true;
    }
    if (
      (clean.includes('ngk') || clean.includes('شمع')) &&
      (clean.includes('bosch') || clean.includes('بوش') || clean.includes('حرارتی') || clean.includes('سرد')) &&
      entry.id === 'trap-s5a-ngk-vs-bosch-inverse-heatrange'
    ) {
      return true;
    }
    if (
      (clean.includes('pre-ignition') || clean.includes('preignition') || clean.includes('پیش‌احتراق') || clean.includes('پیش احتراق')) &&
      entry.id === 'trap-s5a-preignition-not-retardable'
    ) {
      return true;
    }
    if (
      (clean.includes('pop') || clean.includes('پاپ') || clean.includes('backfire') || clean.includes('بک‌فایر') || clean.includes('کاتالیزور')) &&
      entry.id === 'trap-s5a-popbang-catalyst-melt-1000c'
    ) {
      return true;
    }
    if (
      (clean.includes('endian') || clean.includes('lohi') || clean.includes('hilo') || clean.includes('اندیان') || clean.includes('16bit') || clean.includes('8bit') || clean.includes('03 e8')) &&
      entry.id === 'trap-s5a-16bit-in-8bit-buffer-corrupt'
    ) {
      return true;
    }
    if (
      (clean.includes('دریچه') || clean.includes('tps')) &&
      (clean.includes('بزرگ') || clean.includes('نیسان') || clean.includes('اشباع') || clean.includes('50') || clean.includes('60')) &&
      entry.id === 'trap-s5a-oversized-throttle-tps-map'
    ) {
      return true;
    }
    if (
      (clean.includes('partial dump') || clean.includes('full dump') || clean.includes('دامپ ناقص') || clean.includes('بکاپ کامل')) &&
      entry.id === 'trap-s5a-partial-vs-full-dump-confusion'
    ) {
      return true;
    }
    if (
      (clean.includes('torque-based') || clean.includes('limp mode') || clean.includes('optimum torque') || clean.includes('لیمپ')) &&
      entry.id === 'trap-s5a-torque-based-pedal-without-optimum-limp'
    ) {
      return true;
    }

    // Specific intent matches (Session 5B)
    if (
      (clean.includes('demo') || clean.includes('title bar') || clean.includes('نوار عنوان') || clean.includes('winols 2.24') || clean.includes('export bin')) &&
      entry.id === 'trap-s5b-01-winols-titlebar-demo-export'
    ) {
      return true;
    }
    if (
      (clean.includes('آریو') || clean.includes('ario') || clean.includes('z300')) &&
      (clean.includes('برلیانس') || clean.includes('brilliance') || clean.includes('آدرس') || clean.includes('me7')) &&
      entry.id === 'trap-s5b-02-ario-vs-brilliance-me7-address-swap'
    ) {
      return true;
    }
    if (
      (clean.includes('close without saving') || (clean.includes('damos') && clean.includes('save'))) &&
      entry.id === 'trap-s5b-03-close-without-saving-damos-corrupt'
    ) {
      return true;
    }
    if (
      (clean.includes('checksum') || clean.includes('چک‌سام') || clean.includes('چک سام')) &&
      (clean.includes('delete') || clean.includes('حذف') || clean.includes('task') || clean.includes('بریک')) &&
      entry.id === 'trap-s5b-04-delete-all-checksum-blocks-brick'
    ) {
      return true;
    }
    if (
      (clean.includes('wdmapi1100') || (clean.includes('titanium') && (clean.includes('exe') || clean.includes('پرتابل') || clean.includes('dll')))) &&
      entry.id === 'trap-s5b-05-titanium-exe-moved-from-folder'
    ) {
      return true;
    }
    if (
      (clean.includes('k4m') || clean.includes('ل90') || clean.includes('ال۹۰') || clean.includes('l90')) &&
      (clean.includes('کپی') || clean.includes('رایت') || clean.includes('جا') || clean.includes('swap') || clean.includes('دامپ')) &&
      entry.id === 'trap-s5b-06-k4m-l90-dump-cross-car-swap'
    ) {
      return true;
    }
    if (
      (clean.includes('egt') || clean.includes('ترموکوپل') || clean.includes('type k')) &&
      (clean.includes('exposed') || clean.includes('نوک') || clean.includes('غلاف') || clean.includes('توربین') || clean.includes('شرد')) &&
      entry.id === 'trap-s5b-07-exposed-egt-sensor-turbo-shred'
    ) {
      return true;
    }
    if (
      (clean.includes('me7.4.4') || clean.includes('7.4.4') || clean.includes('۲۰۶') || clean.includes('tu5')) &&
      (clean.includes('۳ دقیقه') || clean.includes('3 دقیقه') || clean.includes('3min') || clean.includes('آداپتیشن')) &&
      entry.id === 'trap-s5b-08-me744-skip-3min-keyoff-throttle-limp'
    ) {
      return true;
    }
    if (
      (clean.includes('immo-off') || clean.includes('immo off') || clean.includes('بی‌کد') || clean.includes('20 20 20')) &&
      (clean.includes('استوک') || clean.includes('stock') || clean.includes('رایت') || clean.includes('روشن') || clean.includes('ایمو')) &&
      entry.id === 'trap-s5b-09-immo-off-overflashed-with-stock-brick'
    ) {
      return true;
    }
    if (
      (clean.includes('۵۰۰۰') || clean.includes('5000') || clean.includes('برش دریچه') || clean.includes('throttle cut') || clean.includes('کپ')) &&
      (clean.includes('دریچه') || clean.includes('پدال') || clean.includes('rpm') || clean.includes('دور')) &&
      entry.id === 'trap-s5b-10-throttle-cut-over-5000rpm-pedal-load'
    ) {
      return true;
    }

    return false;
  });
}

export function resolveNb5AnchorForQuery(chapterId: string, query: string): string | null {
  const q = (query || '')
    .trim()
    .toLowerCase()
    .replace(/ك/g, 'ک')
    .replace(/ي/g, 'ی');

  if (
    chapterId === 'ch-nb5-bosch-27pt-reference' ||
    chapterId === VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH3_BOSCH_LINEAGE
  ) {
    if (q.includes('b59233') || q.includes('me7.4.4') || q.includes('m7.4.4') || q.includes('۷۴۴')) return 'nb5:bosch:p01';
    if (q.includes('st10f275') || q.includes('30522') || q.includes('me7.4.5') || q.includes('۷۴۵')) return 'nb5:bosch:p02';
    if (q.includes('30639') || q.includes('tle7209') || q.includes('me7.4.9') || q.includes('۷۴۹')) return 'nb5:bosch:p03';
    if (q.includes('sak-tc1724n') || q.includes('tc1728n') || q.includes('me17') || q.includes('17.9.71')) return 'nb5:bosch:p04';
    if (q.includes('تبدیل') || q.includes('یک‌طرفه')) return 'nb5:bosch:conversion';
    if (q.includes('gpt') || q.includes('rsa') || q.includes('پلمپ')) return 'nb5:bosch:gpt-rsa';
    if (q.includes('کولر') || q.includes('فن') || q.includes('immo-off') || q.includes('بی‌کد')) return 'nb5:bosch:immo-off-ac';
    if (q.includes('جدول') || q.includes('۱۶ ستون') || q.includes('16 ستون')) return 'nb5:bosch:master-table';
    if (q.includes('بازار') || q.includes('فروشگاه') || q.includes('قیمت')) return 'nb5:bosch:market';
  }

  if (
    chapterId === 'ch-nb5-siemens-cgd-kesens' ||
    chapterId === VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH4_SIEMENS_CROUSE_CNG ||
    chapterId === VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH6_IMMO_AND_BRICK_RECOVERY
  ) {
    if (q.includes('cgd') || q.includes('کویل') || q.includes('مقاومت ۱ کیلو')) return 'nb5:siemens:cgd';
    if (q.includes('kesens') || q.includes('کسنس') || q.includes('سازه‌پویش') || q.includes('سازه پویش')) return 'nb5:siemens:kesens';
    if (q.includes('immo off') || q.includes('بی‌کد') || q.includes('icu') || q.includes('سوکت')) return 'nb5:siemens:immo-off';
    if (q.includes('cix34') || q.includes('cix48') || q.includes('k-tag') || q.includes('ktag') || q.includes('وانت')) return 'nb5:siemens:cix';
    if (q.includes('ecomax') || q.includes('اکومکس') || q.includes('nbcm') || q.includes('sms')) return 'nb5:siemens:multiplex';
    if (q.includes('ریمپ') || q.includes('کات‌آف') || q.includes('دمای فن') || q.includes('x4ci1p08')) return 'nb5:siemens:remap-guide';
  }

  if (chapterId === 'ch-nb5-winols-8zones-torque') {
    if (q.includes('dfco') || q.includes('overrun') || q.includes('اورران') || q.includes('پاپ‌اند‌بنگ') || q.includes('پاپ اند بنگ')) return 'nb5:winols-ign:z03';
    if (q.includes('kick-down') || q.includes('kickdown') || q.includes('کیک‌داون') || q.includes('کیک داون')) return 'nb5:winols-ign:kickdown';
    if (q.includes('idle') || q.includes('درجا') || q.includes('دور آرام') || q.includes('torque reserve')) return 'nb5:winols-ign:z01';
    if (q.includes('cruise') || q.includes('کروز') || q.includes('33.00') || q.includes('۳۳')) return 'nb5:winols-ign:z02';
    if (q.includes('part throttle') || q.includes('بار جزئی')) return 'nb5:winols-ign:z04';
    if (q.includes('tip-in') || q.includes('tipin') || q.includes('تیپ این') || q.includes('-3.75')) return 'nb5:winols-ign:z05';
    if (q.includes('swirl') || q.includes('tumble') || q.includes('شتاب‌گیری پیوسته')) return 'nb5:winols-ign:z06';
    if (q.includes('bmep') || q.includes('low rpm wot') || q.includes('پیک گشتاور')) return 'nb5:winols-ign:z07';
    if (q.includes('high rpm wot') || q.includes('egt') || q.includes('اوج توان')) return 'nb5:winols-ign:z08';
    if (q.includes('kfped') || q.includes('kfzw') || q.includes('kflbts') || q.includes('گشتاورمحور') || q.includes('torque-based')) return 'nb5:winols-ign:bosch-torque';
  }

  return null;
}

export function resolveSession4AnchorForQuery(chapterId: string, query: string): string | null {
  const q = (query || '')
    .trim()
    .toLowerCase()
    .replace(/ك/g, 'ک')
    .replace(/ي/g, 'ی');

  if (chapterId === 'ch-s4-visual-diagnosis-underhood') {
    if (q.includes('me7.4.9') || q.includes('st40f275') || q.includes('95320')) return 's4:visual:me749-hardware';
    if (q.includes('ssat') || q.includes('m7.9.7') || q.includes('سوکت کور') || q.includes('مسدود')) return 's4:visual:blind-connector';
    if (q.includes('maw') || q.includes('maifu') || q.includes('مایفو') || q.includes('tu3')) return 's4:visual:maw-tu3-correction';
    if (q.includes('tu5p') || q.includes('کوئل یکپارچه') || q.includes('کوئل مدادی')) return 's4:visual:tu5p-coil-correction';
    if (q.includes('me17') || q.includes('آلومینیومی') || q.includes('دریچه گاز')) return 's4:visual:me17-throttle-o2';
    if (q.includes('اکسیژن') || q.includes('o2') || q.includes('ntk') || q.includes('سوکت مشکی') || q.includes('طوسی')) return 's4:visual:o2-socket-color';
    if (q.includes('s2000-35') || q.includes('van')) return 's4:visual:s2000-van';
    if (q.includes('کوئل') || q.includes('کویل') || q.includes('dwell')) return 's4:visual:coil-geometry';
  }

  if (
    chapterId === 'ch-s4-sagem-valeo-sl96-v46' ||
    chapterId === VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH2_SAGEM_VALEO
  ) {
    if (q.includes('sl96') || q.includes('tms374') || q.includes('uv')) return 's4:sagem:sl96';
    if (q.includes('m1d4') || q.includes('m1a3') || q.includes('-40') || q.includes('منفی ۴۰') || q.includes('منفی 40') || q.includes('cts')) return 's4:sagem:cts-minus40-jumper';
    if (q.includes('رزین') || q.includes('تینر') || q.includes('تولوئن') || q.includes('کف‌تراشی')) return 's4:sagem:resin-toluene';
    if (q.includes('l9122') || q.includes('tle 4208g') || q.includes('l9823') || q.includes('am29f200bb') || q.includes('vb029sp') || q.includes('isl9v2040s')) return 's4:sagem:board-ics';
    if (q.includes('ci1') || q.includes('ci3') || q.includes('سوکت ساژم') || q.includes('لباس ساژم')) return 's4:sagem:siemens-socket-sagem';
    if (q.includes('pl4') || q.includes('fc5_pl4')) return 's4:sagem:valeo-pl4';
    if (q.includes('v46') || q.includes('v46.11')) return 's4:sagem:valeo-v46';
    if (q.includes('j34') || q.includes('j35') || q.includes('al4')) return 's4:sagem:valeo-j34-j35';
    if (q.includes('s2000-10') || q.includes('s2000-11') || q.includes('2a') || q.includes('3e') || q.includes('3f') || q.includes('s2000')) return 's4:sagem:s2000-codes';
    if (q.includes('تبدیل') || q.includes('اشتباهات')) return 's4:sagem:market-traps';
  }

  if (chapterId === 'ch-s4-gen1-cng-master-slave') {
    if (q.includes('omvl') || q.includes('sam04')) return 's4:cng:omvl';
    if (q.includes('لندی') || q.includes('landi') || q.includes('lc02') || q.includes('omegas')) return 's4:cng:landirenzo';
    if (q.includes('sax500') || q.includes('ساکس') || q.includes('ems3132')) return 's4:cng:sax500-can';
    if (q.includes('ci4+cng') || q.includes('زیمنس کور') || q.includes('زیمنس ۳ سوکت') || q.includes('3 سوکت')) return 's4:cng:siemens-blind-ci4';
    if (q.includes('افت ولتاژ') || q.includes('دسته‌سیم') || q.includes('دسته سیم')) return 's4:cng:harness-voltage-drop';
    if (q.includes('master') || q.includes('slave') || q.includes('امولاتور') || q.includes('ادوانسر')) return 's4:cng:master-slave-overview';
  }

  if (
    chapterId === 'ch-s4-iran-china-4phase-timeline' ||
    chapterId === VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH1_ECU_HW_AND_TIMELINE ||
    chapterId === VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH5_MODERN_IRAN_CHINA_DELPHI
  ) {
    if (q.includes('mm8p') || q.includes('زیمنس کیا') || q.includes('mp5.2') || q.includes('mp7.3') || q.includes('فاز اول')) return 's4:timeline:phase1';
    if (q.includes('6lpb') || q.includes('s3000') || q.includes('مگان') || q.includes('فاز دوم')) return 's4:timeline:phase2';
    if (q.includes('em1001') || q.includes('em1002') || q.includes('13540000') || q.includes('easyu') || q.includes('فاز سوم')) return 's4:timeline:phase3';
    if (q.includes('aecs') || q.includes('fc34') || q.includes('ezam') || q.includes('sp16') || q.includes('sp13') || q.includes('saga') || q.includes('ipco_i16') || q.includes('ezu') || q.includes('فاز چهارم')) return 's4:timeline:phase4';
    if (q.includes('mt92') || q.includes('mt80') || q.includes('mt22') || q.includes('mt20u2') || q.includes('f01r00dc3j') || q.includes('me7.8.8') || q.includes('renesas') || q.includes('دلفی')) return 's4:timeline:china-delphi';
    if (q.includes('sim2k') || q.includes('kefico') || q.includes('کفیکو') || q.includes('denso') || q.includes('دنسو') || q.includes('ویتارا')) return 's4:timeline:imported';
    if (q.includes('torque optimum') || q.includes('تقه') || q.includes('ناک') || q.includes('noflash')) return 's4:timeline:conclusions-knock-can';
  }

  if (chapterId === 'ch-s4-workshop-winols-10lessons') {
    if (q.includes('9679018180') || q.includes('9664660080') || q.includes('پدال ۴سیم') || q.includes('پدال 4سیم') || q.includes('بوش')) return 's4:winols:bosch-calibration-codes';
    if (q.includes('زیمنس') || q.includes('ccx') || q.includes('l90') || q.includes('cbr') || q.includes('lznf')) return 's4:winols:siemens-table';
    if (q.includes('aecs') || q.includes('fc34') || q.includes('without vacuum') || q.includes('with vacuum')) return 's4:winols:aecs-turbo-variants';
    if (q.includes('sp16') || q.includes('sp13') || q.includes('saga') || q.includes('ipco_i16') || q.includes('kesens') || q.includes('اعزام')) return 's4:winols:ezam-saga-kesens';
    if (q.includes('mt62') || q.includes('mt38') || q.includes('mt22') || q.includes('sim2k-240') || q.includes('sim2k') || q.includes('دلفی')) return 's4:winols:china-delphi-sim2k';
  }

  return null;
}

export function resolveSession5AAnchorForQuery(chapterId: string, query: string): string | null {
  const q = (query || '')
    .trim()
    .toLowerCase()
    .replace(/ك/g, 'ک')
    .replace(/ي/g, 'ی');

  if (chapterId === 'ch-s5a-remap-philosophy-stages') {
    if (q.includes('remap gap') || q.includes('شکاف ریمپ') || q.includes('nedc') || q.includes('یورو ۵') || q.includes('یورو 5')) {
      return 's5a:remap-gap-euro5-nedc';
    }
    if (q.includes('stage') || q.includes('استیج') || q.includes('fwd') || q.includes('rwd') || q.includes('awd') || q.includes('تلفات')) {
      return 's5a:stages-1-2-3-drivetrain-loss';
    }
    if (q.includes('factor') || q.includes('offset') || q.includes('detection') || q.includes('overrun') || q.includes('power enrichment')) {
      return 's5a:winols-factor-offset-vocab';
    }
    if (q.includes('pop') || q.includes('پاپ') || q.includes('backfire') || q.includes('hard cut') || q.includes('کاتالیزور') || q.includes('1000')) {
      return 's5a:pop-bang-catalyst-1000c';
    }
    if (q.includes('partial dump') || q.includes('full dump') || q.includes('دامپ') || q.includes('stft') || q.includes('ltft')) {
      return 's5a:full-vs-partial-dump';
    }
  }

  if (chapterId === 'ch-s5a-ecu-binary-hex-endian') {
    if (q.includes('endian') || q.includes('اندیان') || q.includes('lohi') || q.includes('hilo') || q.includes('03 e8') || q.includes('e8 03') || q.includes('adc') || q.includes('pwm') || q.includes('tricore')) {
      return 's5a:endianness-lohi-hilo';
    }
    if (q.includes('8bit') || q.includes('16bit') || q.includes('۸ بیتی') || q.includes('۱۶ بیتی') || q.includes('65535') || q.includes('255') || q.includes('بافر') || q.includes('hex dump')) {
      return 's5a:8bit-vs-16bit-buffer-rule';
    }
    if (q.includes('باینری') || q.includes('هگز') || q.includes('دسیمال') || q.includes('binary') || q.includes('hex')) {
      return 's5a:binary-hex-decimal-tables';
    }
    if (q.includes('چرخه') || q.includes('سه‌مرحله')) {
      return 's5a:ecu-3step-cycle';
    }
  }

  if (chapterId === 'ch-s5a-torque-chain-knock-plugs') {
    if (q.includes('ngk') || q.includes('bosch') || q.includes('شمع') || q.includes('کد حرارتی') || q.includes('heat range')) {
      return 's5a:spark-plug-ngk-vs-bosch';
    }
    if (q.includes('pre-ignition') || q.includes('preignition') || q.includes('پیش‌احتراق') || q.includes('detonation') || q.includes('واترمتانول')) {
      return 's5a:preignition-vs-detonation';
    }
    if (q.includes('mbt') || q.includes('atdc') || q.includes('نمودار فشار') || q.includes('knock limit') || q.includes('آوانس')) {
      return 's5a:p-theta-mbt-knock-limit';
    }
    if (q.includes('torque-based') || q.includes('گشتاورمحور') || q.includes('optimum torque') || q.includes('limp')) {
      return 's5a:torque-based-4stage-chain';
    }
    if (q.includes('7127') || q.includes('راندمان حجمی') || q.includes('ve') || q.includes('اسب بخار')) {
      return 's5a:hp-torque-rpm-7127-ve';
    }
  }

  if (chapterId === 'ch-s5a-label-ipco-bosch-aecs-delta') {
    if (q.includes('aecs') || q.includes('وکیوم') || q.includes('پمپ خلاء') || q.includes('vacuum') || q.includes('دنا پلاس توربو')) {
      return 's5a:aecs-denap-turbo-3variants';
    }
    if (q.includes('tprot') || q.includes('seed-key') || q.includes('uds') || q.includes('esd') || q.includes('ایمنی میز کار')) {
      return 's5a:uds-seedkey-tprot-esd';
    }
    if (q.includes('k4m') || q.includes('ems3132') || q.includes('ال۹۰') || q.includes('l90') || q.includes('ساندرو')) {
      return 's5a:siemens-k4m-l90-no-cross-copy';
    }
    if (q.includes('نام‌گذاری بوش') || q.includes('med') || q.includes('edc') || q.includes('mg1') || q.includes('بوش')) {
      return 's5a:bosch-global-naming-decode';
    }
    if (q.includes('ipco') || q.includes('ایپکو') || q.includes('لیبل') || q.includes('سایپا')) {
      return 's5a:label-reading-ipco-saipa';
    }
  }

  if (
    chapterId === 'ch-s5a-static-checklist-mux-immo' ||
    chapterId === 'vol-ref-02-electrical-multiplex-ch-2' ||
    chapterId === VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH6_IMMO_AND_BRICK_RECOVERY
  ) {
    if (q.includes('چک‌لیست') || q.includes('چک لیست') || q.includes('۱۱ گانه') || q.includes('11 گانه') || q.includes('۱۱گانه')) {
      return 's5a:preremap-11-point-checklist';
    }
    if (q.includes('مالتی‌پلکس') || q.includes('نود') || q.includes('abs') || q.includes('bcm') || q.includes('eps') || q.includes('icm')) {
      return 's5a:multiplex-7nodes-diagnostics';
    }
    if (q.includes('ایموبلایزر') || q.includes('immobilizer') || q.includes('پروتکل ۵')) {
      return 's5a:immobilizer-5step-protocol';
    }
    if (q.includes('منوی ۱۰') || q.includes('منوی 10') || q.includes('خدمات ریمپ')) {
      return 's5a:remap-10-services-menu';
    }
  }

  if (chapterId === 'ch-s5a-dynamic-live-data-iran') {
    if (q.includes('map') || q.includes('400') || q.includes('۴۰۰') || q.includes('maf') || q.includes('10 kg') || q.includes('مپ')) {
      return 's5a:map-400mbar-maf-10kgh';
    }
    if (q.includes('dwell') || q.includes('دول') || q.includes('vvt') || q.includes('cmp') || q.includes('waste torque')) {
      return 's5a:cmp-vvt-dwell-waste-torque';
    }
    if (q.includes('3000') || q.includes('۳۰۰۰') || q.includes('کیلومتر') || q.includes('overrun') || q.includes('اکسیژن')) {
      return 's5a:o2-overrun-3000rpm-odometer';
    }
    if (q.includes('live data') || q.includes('tu5') || q.includes('ef7') || q.includes('xu7') || q.includes('m15') || q.includes('stft') || q.includes('ltft')) {
      return 's5a:iran-engines-livedata-table';
    }
  }

  if (
    chapterId === 'ch-s5a-mechanical-fuel-basemap' ||
    chapterId === 'vol-ref-01-engine-mechanics-ch-1' ||
    chapterId === 'vol-ref-01-engine-mechanics-ch-3' ||
    chapterId === 'vol-ref-01-engine-mechanics-ch-4' ||
    chapterId === 'vol-ref-01-engine-mechanics-ch-7' ||
    chapterId === 'vol-ref-01-engine-mechanics-ch-10' ||
    chapterId === 'ch-remap-09'
  ) {
    if (q.includes('base map') || q.includes('بیس‌مپ') || q.includes('بیس مپ') || q.includes('برنامه پایه') || q.includes('آب‌بندی')) {
      return 's5a:basemap-safe-zone-5-10pct';
    }
    if (q.includes('wet compression') || q.includes('کمپرس') || q.includes('تر') || q.includes('رینگ') || q.includes('سوپاپ')) {
      return 's5a:dry-wet-compression-10pct';
    }
    if (q.includes('دریچه گاز بزرگ') || q.includes('tps') || q.includes('نیسان') || q.includes('اشباع')) {
      return 's5a:oversized-throttle-tps-50-60';
    }
    if (q.includes('سوخت') || q.includes('فشار ریل') || q.includes('دبی') || q.includes('90') || q.includes('120') || q.includes('پسماند')) {
      return 's5a:fuel-system-3tests-bar-lh';
    }
  }

  return null;
}

export function resolveSession5BAnchorForQuery(chapterId: string, query: string): string | null {
  const q = (query || '')
    .trim()
    .toLowerCase()
    .replace(/ك/g, 'ک')
    .replace(/ي/g, 'ی');

  if (chapterId === 'ch-s5b-tnm-kit-me744-7zones') {
    if (q.includes('tnm 5000') || q.includes('tnm 7000') || q.includes('tnm ecu kit') || q.includes('بافر')) {
      return 's5b:tnm-5000-7000-ecukit';
    }
    if (q.includes('swap bytes') || q.includes('bitmap') || q.includes('ori') || q.includes('mod')) {
      return 's5b:tnm-swap-bytes-bitmap-ori-mod';
    }
    if (q.includes('438091') || q.includes('me7.4.4') || q.includes('زون') || q.includes('۷ گانه') || q.includes('7 گانه')) {
      return 's5b:me744-438091-7-spark-zones';
    }
    if (q.includes('bilinear') || q.includes('درونیابی') || q.includes('فرمول') || q.includes('هگز')) {
      return 's5b:2d-bilinear-interpolation-hex';
    }
  }

  if (chapterId === 'ch-s5b-winols-setup-chinese-bosch') {
    if (q.includes('demo') || q.includes('winols') || q.includes('2.24') || q.includes('title bar')) {
      return 's5b:winols-224-portable-demo-trap';
    }
    if (q.includes('wdmapi1100') || q.includes('titanium') || q.includes('ecm')) {
      return 's5b:ecm-titanium-wdmapi1100-portable';
    }
    if (q.includes('چک‌سام') || q.includes('checksum') || q.includes('task') || q.includes('extended')) {
      return 's5b:winols-checksum-extended-allblocks-trap';
    }
    if (q.includes('آریو') || q.includes('برلیانس') || q.includes('byd') || q.includes('تیگو') || q.includes('me7.8.8') || q.includes('هایما') || q.includes('جک')) {
      return 's5b:chinese-bosch-m7-me7-me788-ario-brilliance';
    }
  }

  if (chapterId === 'ch-s5b-manual-map-axis-factor') {
    if (q.includes('m/w') || q.includes('ctrl+t') || q.includes('هارمونیک') || q.includes('استخراج دستی') || q.includes('زرد')) {
      return 's5b:manual-2d-harmonic-extraction-mwk';
    }
    if (q.includes('0ad6d') || q.includes('ctrl+g') || q.includes('f11') || q.includes('کیبورد') || q.includes('میانبر')) {
      return 's5b:winols-shortcuts-ctrl-g-0ad6d-f11';
    }
    if (q.includes('signed') || q.includes('0.75') || q.includes('map properties') || q.includes('free editable')) {
      return 's5b:map-properties-signed-factor-075';
    }
    if (q.includes('change by edit') || q.includes('shift+5') || q.includes('.bin') || q.includes('شیب')) {
      return 's5b:change-by-edit-bin-export';
    }
    if (q.includes('20 20 20') || q.includes('connected project') || q.includes('ایمو') || q.includes('01 به 00')) {
      return 's5b:connected-project-siemens-immo-202020';
    }
  }

  if (chapterId === 'ch-s5b-damos-a2l-lookalike-lock') {
    if (q.includes('close without saving') || q.includes('.kp') || q.includes('.ols') || q.includes('1053b') || q.includes('105330')) {
      return 's5b:kp-ols-close-without-saving-offset';
    }
    if (q.includes('a2l') || q.includes('12668') || q.includes('12,668') || q.includes('۱۲۶۶۸') || q.includes('dtc') || q.includes('بلوآف')) {
      return 's5b:a2l-12668-parameters-egt-boost';
    }
    if (q.includes('look-alike') || q.includes('look alike') || q.includes('هم‌شکل') || q.includes('4.391') || q.includes('me7.9.7')) {
      return 's5b:look-alike-me17-me797-4391';
    }
    if (q.includes('193') || q.includes('128') || q.includes('200') || q.includes('دیاگ') || q.includes('معکوس') || q.includes('mvm')) {
      return 's5b:diag-reverse-calc-193-128-200';
    }
    if (q.includes('noread') || q.includes('c03su4c2') || q.includes('karkhaneh1') || q.includes('010 editor') || q.includes('چک‌سام دستی')) {
      return 's5b:noread-lock-crack-c03su4c2';
    }
  }

  if (chapterId === 'ch-s5b-dyno-wideband-dragy-7runs') {
    if (q.includes('ramp run') || q.includes('dyno control') || q.includes('مهاربندی') || q.includes('داینو')) {
      return 's5b:dyno-control-ramp-run-tuf-nfu';
    }
    if (q.includes('lsu 4.9') || q.includes('lsu 4.2') || q.includes('aem') || q.includes('وایدبند') || q.includes('20.9') || q.includes('nernst')) {
      return 's5b:wideband-aem-lsu49-209-afr';
    }
    if (q.includes('plex') || q.includes('ناك') || q.includes('ناک') || q.includes('egt') || q.includes('درپوش') || q.includes('توربو')) {
      return 's5b:plex-knock-egt-sheathed-turbo';
    }
    if (q.includes('run 1') || q.includes('run 7') || q.includes('107') || q.includes('153') || q.includes('۳ دقیقه') || q.includes('me7.4.4')) {
      return 's5b:206-me744-run1-to-run7-3min-rule';
    }
    if (q.includes('dragy') || q.includes('gps') || q.includes('14.36') || q.includes('sae j1349') || q.includes('din 70020') || q.includes('m18')) {
      return 's5b:dragy-gps-ef7-sae-din-m18-bung';
    }
  }

  if (
    chapterId === 'ch-s5b-post-remap-crisis-relearn' ||
    chapterId === VOL4_UNIFIED_HISTORY_CHAPTER_IDS.CH6_IMMO_AND_BRICK_RECOVERY
  ) {
    if (q.includes('boot mode') || q.includes('jtag') || q.includes('mask rom') || q.includes('بریک') || q.includes('چراغ چک') || q.includes('یورو')) {
      return 's5b:brick-triage-euro45-boot-mask-rom';
    }
    if (q.includes('immo-off') || q.includes('immo off') || q.includes('ایموبلایزر') || q.includes('ناک پنهان')) {
      return 's5b:immo-off-trap-hidden-knock';
    }
    if (q.includes('idle') || q.includes('2x2') || q.includes('۲×۲') || q.includes('نوسان') || q.includes('هانتینگ')) {
      return 's5b:idle-hunting-2x2-revert-formula';
    }
    if (q.includes('5000') || q.includes('۵۰۰۰') || q.includes('کپ') || q.includes('برش دریچه') || q.includes('اکتان') || q.includes('آکوستیک')) {
      return 's5b:throttle-cut-over-5000rpm-protocol';
    }
    if (q.includes('cruise') || q.includes('ecomax') || q.includes('bcn') || q.includes('icn') || q.includes('شمع') || q.includes('آندوسکوپ') || q.includes('ریلرن')) {
      return 's5b:multiplex-cruise-relearn-spark-atlas';
    }
  }

  return null;
}

export function resolveAnchor(chapterId: string, query: string): string | null {
  return (
    resolveSession5BAnchorForQuery(chapterId, query) ??
    resolveSession5AAnchorForQuery(chapterId, query) ??
    resolveSession4AnchorForQuery(chapterId, query) ??
    resolveNb5AnchorForQuery(chapterId, query)
  );
}




