/**
 * Pure deterministic workshop calibration calculators, ECU Hex-Finder Cheat-Sheet
 * catalog, and 287-term bilingual glossary parser for the Master Automotive Encyclopedia.
 *
 * Zero LLM tokens. Zero external dependencies. 100% unit-testable.
 */

export const WINOLS_SAFETY_DISCLAIMER_FA =
  'نیازمند بازبینی متخصص — آماده فلش مستقیم نیست';
export const STRICT_NULL_PLACEHOLDER = 'نامشخص / نیازمند بررسی روی فایل خودرو';

// ============================================================================
// 1. CALIBRATION & BINARY MICRO-CALCULATORS
// ============================================================================

export function roundTo(value: number, decimals = 2): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

/** Siemens Spark Advance: Physical (°BTDC) = Raw * 0.375 - 48 */
export function calcSiemensSparkFromRaw(raw: number): {
  raw: number;
  advanceDegBtdc: number;
  formula: string;
} {
  const advanceDegBtdc = roundTo(raw * 0.375 - 48, 2);
  return {
    raw,
    advanceDegBtdc,
    formula: `${raw} × 0.375 - 48 = ${advanceDegBtdc}° BTDC`,
  };
}

export function calcSiemensSparkRawFromDeg(advanceDegBtdc: number): {
  advanceDegBtdc: number;
  raw: number;
  formula: string;
} {
  const raw = Math.round((advanceDegBtdc + 48) / 0.375);
  return {
    advanceDegBtdc,
    raw,
    formula: `(${advanceDegBtdc} + 48) / 0.375 ≈ ${raw}`,
  };
}

/** Bosch ME17 / EasyU RPM (16-bit LoHi): RPM = Raw * 0.25 = Raw / 4 */
export function calcMe17RpmFromRaw(raw: number): {
  raw: number;
  rpm: number;
  formula: string;
} {
  const rpm = roundTo(raw * 0.25, 1);
  return {
    raw,
    rpm,
    formula: `${raw} × 0.25 = ${rpm} RPM`,
  };
}

export function calcMe17RawFromRpm(rpm: number): {
  rpm: number;
  raw: number;
  formula: string;
} {
  const raw = Math.round(rpm / 0.25);
  return {
    rpm,
    raw,
    formula: `${rpm} × 4 = ${raw}`,
  };
}

/** Bosch ME7.4.4 / ME7.4.5 Lambda Desire: AFR = Raw * 0.1148 (14.7 / 128), Lambda = AFR / 14.7 */
export function calcBoschLambdaFromRaw(raw: number): {
  raw: number;
  afr: number;
  lambda: number;
  mixtureStateFa: string;
  formula: string;
} {
  const afr = roundTo(raw * 0.1148, 2);
  const lambda = roundTo(afr / 14.7, 3);
  let mixtureStateFa = 'استوکیومتری (نرمال)';
  if (afr < 11.8) mixtureStateFa = 'بسیار غنی (مناسب بوست توربو / محافظت EGT)';
  else if (afr < 13.4) mixtureStateFa = 'غنی قدرت (مناسب WOT تنفس طبیعی)';
  else if (afr > 15.2) mixtureStateFa = 'رقیق (خطر ناک و افزایش دما زیر بار)';

  return {
    raw,
    afr,
    lambda,
    mixtureStateFa,
    formula: `${raw} × 0.1148 = ${afr} AFR (λ = ${lambda})`,
  };
}

export function calcBoschLambdaRawFromAfr(targetAfr: number): {
  targetAfr: number;
  raw: number;
  lambda: number;
  formula: string;
} {
  const raw = Math.round(targetAfr / 0.1148);
  const lambda = roundTo(targetAfr / 14.7, 3);
  return {
    targetAfr,
    raw,
    lambda,
    formula: `${targetAfr} / 0.1148 ≈ ${raw} (λ = ${lambda})`,
  };
}

/** Bosch EGT: Kelvin = Raw * 0.0234375, Celsius = Kelvin - 273.15 (37253 -> ~600 °C) */
export function calcBoschEgtFromRaw(raw: number): {
  raw: number;
  kelvin: number;
  celsius: number;
  formula: string;
} {
  const kelvin = roundTo(raw * 0.0234375, 2);
  const celsius = roundTo(kelvin - 273.15, 2);
  return {
    raw,
    kelvin,
    celsius,
    formula: `${raw} × 0.0234375 - 273.15 = ${celsius} °C (${kelvin} K)`,
  };
}

export function calcBoschEgtRawFromCelsius(celsius: number): {
  celsius: number;
  kelvin: number;
  raw: number;
  formula: string;
} {
  const kelvin = roundTo(celsius + 273.15, 2);
  const raw = Math.round(kelvin / 0.0234375);
  return {
    celsius,
    kelvin,
    raw,
    formula: `(${celsius} + 273.15) / 0.0234375 ≈ ${raw}`,
  };
}

/** Bosch S2 Coolant/Air Temperature: °C = Raw * 0.5 - 48 */
export function calcBoschS2TempFromRaw(raw: number): {
  raw: number;
  celsius: number;
  formula: string;
} {
  const celsius = roundTo(raw * 0.5 - 48, 2);
  return {
    raw,
    celsius,
    formula: `${raw} × 0.5 - 48 = ${celsius} °C`,
  };
}

export function calcBoschS2RawFromCelsius(celsius: number): {
  celsius: number;
  raw: number;
  formula: string;
} {
  const raw = Math.round((celsius + 48) / 0.5);
  return {
    celsius,
    raw,
    formula: `(${celsius} + 48) / 0.5 = ${raw}`,
  };
}

/** Shahin / Bosch ME7.4.9 WOT Threshold: % = Raw * 0.78125 (100 / 128) */
export function calcShahinWotFromRaw(raw: number): {
  raw: number;
  wotPercent: number;
  formula: string;
} {
  const wotPercent = roundTo(raw * 0.78125, 2);
  return {
    raw,
    wotPercent,
    formula: `${raw} × 0.78125 = ${wotPercent}%`,
  };
}

export function calcShahinWotRawFromPercent(wotPercent: number): {
  wotPercent: number;
  raw: number;
  formula: string;
} {
  const raw = Math.round(wotPercent / 0.78125);
  return {
    wotPercent,
    raw,
    formula: `${wotPercent} / 0.78125 ≈ ${raw}`,
  };
}

/** Absolute Pressure (mbar) <-> Gauge Boost (Bar & PSI) at Sea Level (1000 mbar) or Shiraz (840 mbar) */
export function calcAbsoluteToGaugePressure(params: {
  absoluteMbar: number;
  ambientMbar?: number;
}): {
  absoluteMbar: number;
  ambientMbar: number;
  gaugeMbar: number;
  gaugeBar: number;
  gaugePsi: number;
  regimeFa: string;
} {
  const ambientMbar = params.ambientMbar ?? 1000;
  const gaugeMbar = roundTo(params.absoluteMbar - ambientMbar, 1);
  const gaugeBar = roundTo(gaugeMbar / 1000, 3);
  const gaugePsi = roundTo(gaugeBar * 14.5038, 2);
  const regimeFa =
    gaugeMbar > 10
      ? 'فشار مثبت (بوست توربو)'
      : gaugeMbar < -10
        ? 'خلأ منیفولد (Vacuum)'
        : 'فشار اتمسفر محیط';

  return {
    absoluteMbar: params.absoluteMbar,
    ambientMbar,
    gaugeMbar,
    gaugeBar,
    gaugePsi,
    regimeFa,
  };
}

/** Injector Flow Scaling: Reduction % = ((V_new - V_stock) / V_new) * 100 */
export function calcInjectorFlowScaling(params: {
  stockFlowCc: number;
  newFlowCc: number;
}): {
  stockFlowCc: number;
  newFlowCc: number;
  fuelTableReductionPercent: number;
  scaleMultiplier: number;
  guidanceFa: string;
} {
  const safeNew = Math.max(1, params.newFlowCc);
  const safeStock = Math.max(1, params.stockFlowCc);
  const fuelTableReductionPercent = roundTo(((safeNew - safeStock) / safeNew) * 100, 2);
  const scaleMultiplier = roundTo(safeStock / safeNew, 4);
  const guidanceFa =
    fuelTableReductionPercent > 0
      ? `کاهش ${fuelTableReductionPercent}% در جداول سوخت (ضریب ${scaleMultiplier}×) برای جلوگیری از خام‌سوزی سوزن سنگین`
      : fuelTableReductionPercent < 0
        ? `افزایش ${Math.abs(fuelTableReductionPercent)}% در جداول سوخت (ضریب ${scaleMultiplier}×) برای جبران سوزن کوچک‌تر`
        : 'بدون نیاز به تغییر مقیاس سوخت (دبی یکسان)';

  return {
    stockFlowCc: safeStock,
    newFlowCc: safeNew,
    fuelTableReductionPercent,
    scaleMultiplier,
    guidanceFa,
  };
}

// ============================================================================
// 2. WORKSHOP CHEAT-SHEET & HEX-FINDER CATALOG (برگه تقلب پای خودرو)
// ============================================================================

export interface EcuCheatSheetEntry {
  id: string;
  ecuFamily: string;
  vehiclesFa: string;
  targetMapFa: string;
  searchPattern: string;
  bitAndByteOrder: string;
  factorOffset: string;
  ceilingOrRange: string;
  egtOrSafetyRuleFa: string;
  chapterRef: number;
  safetyDisclaimerFa: string;
}

export const ECU_CHEAT_SHEET_ENTRIES: EcuCheatSheetEntry[] = [
  {
    id: 'cheat-me744-lambda',
    ecuFamily: 'Bosch ME7.4.4 / ME7.4.5',
    vehiclesFa: 'پژو ۲۰۶ تیپ ۵ (TU5)، ۲۰۷، پارس و ۴۰۵ برقی',
    targetMapFa: 'Lambda Desire / لیمیترهای لامدا و EGT',
    searchPattern: '141 (سقف رقیق‌سازی) · 90 (کف غنی‌سازی) · 37253 (EGT)',
    bitAndByteOrder: '8-bit / 16-bit LoHi',
    factorOffset: 'Lambda: Raw × 0.1148 | EGT: Raw × 0.0234375 - 273.15',
    ceilingOrRange: 'Lambda Floor 90 / Cap 141 | TH Cap 33751 | EGT 37253 (600°C)',
    egtOrSafetyRuleFa:
      'ابتدا جدول EGT (37253) سردسازی و سقف TH (33751) کنترل شود؛ Lambda Delay از 80 به 30 (۳ ثانیه) کاهش یابد.',
    chapterRef: 11,
    safetyDisclaimerFa: WINOLS_SAFETY_DISCLAIMER_FA,
  },
  {
    id: 'cheat-me749-speed',
    ecuFamily: 'Bosch ME7.4.9 / M7.4.4',
    vehiclesFa: 'سمند EF7، پژو پارس، ۴۰۵ و شاهین',
    targetMapFa: 'حذف لیمیتر سرعت ۱۷۵ km/h و آستانه WOT شاهین',
    searchPattern: '1311 0',
    bitAndByteOrder: '16-bit LoHi',
    factorOffset: 'Shahin WOT: Raw × 0.78125 (100 / 128)',
    ceilingOrRange: 'تغییر عدد بعدی از 2400 (175 km/h) به 3200 (250 km/h)',
    egtOrSafetyRuleFa:
      'پس از رشته 1311 0 عدد 2400 را به 3200 تغییر دهید؛ هرگز بدون بررسی سلامت ترمز و لاستیک لیمیتر را حذف نکنید.',
    chapterRef: 14,
    safetyDisclaimerFa: WINOLS_SAFETY_DISCLAIMER_FA,
  },
  {
    id: 'cheat-me17-pedal-cutoff',
    ecuFamily: 'Bosch ME17 (ME17.9.7 / ME17.9.71)',
    vehiclesFa: 'دنا، دنا پلاس، پژو ۲۰۷ و رانا (موتور EF7 / TU5)',
    targetMapFa: 'Pedal Map، کات‌آف رگباری و حذف خطای Misfire',
    searchPattern: '66 65534 65535 · 25600 (6400 RPM) · 1600 / 18000',
    bitAndByteOrder: '16-bit LoHi',
    factorOffset: 'RPM: Raw × 0.25 (Raw / 4)',
    ceilingOrRange: 'سقف قفل ۱۶ بیتی: 65535 / 65000 (در ویرایش -15% پدال بازگردانی شود)',
    egtOrSafetyRuleFa:
      'در ویرایش جدول پدال (-15% به روش بوش)، تمام خانه‌های 65535 و 65000 باید به مقدار اصلی برگردند. برای کات‌آف رگباری: 794→200، 400→50، 800→100.',
    chapterRef: 12,
    safetyDisclaimerFa: WINOLS_SAFETY_DISCLAIMER_FA,
  },
  {
    id: 'cheat-me17-dephia',
    ecuFamily: 'Bosch ME17 / DEPHIA Binary',
    vehiclesFa: 'خانواده Bosch ME17 و سیستم‌های دوگانه‌سوز/بنزینی',
    targetMapFa: 'جستجوی کد خطا (DTC / DEPHIA) در ساختار باینری',
    searchPattern: '154 209 000 000 · 94 127 255',
    bitAndByteOrder: '16-bit LoHi / Hex 8-bit',
    factorOffset: STRICT_NULL_PLACEHOLDER,
    ceilingOrRange: 'جدول ماسک خطا و سوییچ DTC (0000 برای غیرفعال‌سازی هدفمند)',
    egtOrSafetyRuleFa:
      'حذف کد خطای DTC تنها پس از رفع عیب مکانیکی و با تطبیق جدول Fault Class مجاز است؛ هرگز خطاهای ایمنی/ناک را کورکورانه پاک نکنید.',
    chapterRef: 8,
    safetyDisclaimerFa: WINOLS_SAFETY_DISCLAIMER_FA,
  },
  {
    id: 'cheat-sagem-s2000',
    ecuFamily: 'Sagem S2000 (PL4 / SL96)',
    vehiclesFa: 'پژو ۴۰۵، پارس XU7، سمند XU7، پراید و پژو ۲۰۶ تیپ ۲',
    targetMapFa: 'جداول جرقه اصلی، سوخت WOT، سنسور اکسیژن و کات‌آف',
    searchPattern: '16 400 · 5 31 63',
    bitAndByteOrder: '8-bit / 16-bit HiLo',
    factorOffset: 'Spark & Fuel: بررسی محورها با Copy Address در WinOLS 2.24',
    ceilingOrRange: 'کالیبراسیون تدریجی جرقه (حداکثر +2 تا +3 واحد در ناحیه امن بدون ناک)',
    egtOrSafetyRuleFa:
      'پس از هر ویرایش روی S2000، چک‌سام را با پروگرامر TNM یا WinOLS چک کنید و در نمای 2D Inverse جای محور دور و بار را قبل از ادیت بررسی نمایید.',
    chapterRef: 13,
    safetyDisclaimerFa: WINOLS_SAFETY_DISCLAIMER_FA,
  },
  {
    id: 'cheat-easyu-ezu',
    ecuFamily: 'EasyU / EZU (2.5 / 2.8)',
    vehiclesFa: 'پژو ۲۰۶، ۲۰۷، رانا، سورن و دنا با ایسیو ایزی‌یو',
    targetMapFa: 'دور موتور، دریچه گاز، بک‌فایر و جداول سوخت/جرقه',
    searchPattern: '26 26 0 26 -> 2 32 2 10',
    bitAndByteOrder: '16-bit LoHi',
    factorOffset: 'RPM: Raw × 0.25',
    ceilingOrRange: 'سقف‌های محافظتی گشتاور و جدول Overrun (DFCO)',
    egtOrSafetyRuleFa:
      'در EZU پیش از فعال‌سازی پاپ‌اندبنگ/بک‌فایر از سلامت کاتالیزور (تخلیه یا داون‌پایپ) و دمای اگزوز مطمئن شوید.',
    chapterRef: 15,
    safetyDisclaimerFa: WINOLS_SAFETY_DISCLAIMER_FA,
  },
  {
    id: 'cheat-siemens-cg',
    ecuFamily: 'Siemens CG (No-Flash & Flash)',
    vehiclesFa: 'پراید، تیبا، ساینا، کوییک و سمند/پژو زیمنس',
    targetMapFa: 'جدول جرقه 12×16، چاله افت جرقه و جدول حجمی 8×12',
    searchPattern: '20 11 2 · 05 05 (کد محدودیت سرعت)',
    bitAndByteOrder: '8-bit / 16-bit LoHi',
    factorOffset: 'Spark: Raw × 0.375 - 48 (°BTDC)',
    ceilingOrRange: 'اصلاح چاله افت جرقه (+2 تا +3 واحد) و تفکیک دو نسل ۱۴۰۳/۱۴۰۴',
    egtOrSafetyRuleFa:
      'در نسخه No-Flash و Flash زیمنس CG، حتماً از فایل مرجع آزموده استفاده کنید و از ایجاد آوانس افراطی در ناحیه ناک پراید/تیبا پرهیز نمایید.',
    chapterRef: 16,
    safetyDisclaimerFa: WINOLS_SAFETY_DISCLAIMER_FA,
  },
  {
    id: 'cheat-gharb-maw',
    ecuFamily: 'Gharb Steel & MAW (غرب استیل و ماو)',
    vehiclesFa: 'پژو پارس، ۴۰۵، ساینا، کوییک و خودروهای مجهز به ماو',
    targetMapFa: 'رفع کله‌زدن (Anti-Jerk)، پدال گاز و جداول جرقه/سوخت',
    searchPattern: '20 152',
    bitAndByteOrder: '16-bit LoHi',
    factorOffset: 'مطابق الگوی مشتق‌شده از ساختار زیمنس/کانتیننتال',
    ceilingOrRange: 'بهینه‌سازی تدریجی Anti-Jerk و منحنی دریچه گاز بدون افت خلأ',
    egtOrSafetyRuleFa:
      'در غرب استیل/ماو تغییر افراطی Anti-Jerk موجب ضربه به دسته موتور می‌شود؛ اصلاح را پله‌ای و با تست جاده انجام دهید.',
    chapterRef: 17,
    safetyDisclaimerFa: WINOLS_SAFETY_DISCLAIMER_FA,
  },
  {
    id: 'cheat-acs-dena-turbo',
    ecuFamily: 'ACS (دنا پلاس توربو / XU7P)',
    vehiclesFa: 'دنا پلاس توربوشارژ (EF7-TC) دنده‌ای و اتوماتیک، XU7P',
    targetMapFa: 'Torque Desire، Boost Limiter 1×17، Boost 1280 و ۷ جدول VE',
    searchPattern: '1280 (Boost Pressure) · 32768 / 39322 (Torque) · 110 / 117 (Lambda)',
    bitAndByteOrder: '16-bit 255 HiLo (الزامی)',
    factorOffset: 'Boost Absolute (mbar) | Lambda: عدد 110 و 117→100',
    ceilingOrRange:
      'سقف سخت Torque Desire اول: 32768 | ردیف 39322 دست‌نخورده | +15% روی ۴ خانه آخر دو جدول 1×17 Boost Limiter',
    egtOrSafetyRuleFa:
      'خط قرمز مطلق: به جدول EGT در موتور پرخوران دست نزنید! ابتدا سلامت شمع سرد بررسی شود؛ در سرگاز تا 3000 RPM با ناک ریتارد کنید (جلوگیری از LSPI) و AFR تخت‌گاز را روی 11.0 تا 11.5 قفل نمایید.',
    chapterRef: 18,
    safetyDisclaimerFa: WINOLS_SAFETY_DISCLAIMER_FA,
  },
  {
    id: 'cheat-mp50',
    ecuFamily: 'MP5.0',
    vehiclesFa: 'خودروهای اقتصادی و کلاسیک بازار ایران (MP5.0)',
    targetMapFa: 'جداول پایه جرقه، سوخت و محدودکننده دور',
    searchPattern: '139 0 2 32 34',
    bitAndByteOrder: '8-bit / 16-bit LoHi',
    factorOffset: STRICT_NULL_PLACEHOLDER,
    ceilingOrRange: 'اصلاح محافظه‌کارانه سوخت و جرقه در بار متوسط و بالا',
    egtOrSafetyRuleFa:
      'به‌دلیل ساختار قدیمی مدار حفاظت ناک، پیش از هر افزایش آوانس، سلامت سنسور ناک و کیفیت سوخت بررسی شود.',
    chapterRef: 19,
    safetyDisclaimerFa: WINOLS_SAFETY_DISCLAIMER_FA,
  },
  {
    id: 'cheat-bosch-s2',
    ecuFamily: 'Bosch S2',
    vehiclesFa: 'خانواده Bosch S2 (سایپا / ایران‌خودرو)',
    targetMapFa: 'دمای آب و فن، جداول سوخت و جرقه',
    searchPattern: STRICT_NULL_PLACEHOLDER,
    bitAndByteOrder: '8-bit / 16-bit LoHi',
    factorOffset: 'Temp (°C) = Raw × 0.5 - 48',
    ceilingOrRange: 'کاهش کنترل‌شده دمای فن با رعایت ترموستات مکانیکی',
    egtOrSafetyRuleFa:
      'دمای فن را هرگز پایین‌تر از دمای باز شدن کامل ترموستات مکانیکی تنظیم نکنید تا فن یکسره نشود.',
    chapterRef: 20,
    safetyDisclaimerFa: WINOLS_SAFETY_DISCLAIMER_FA,
  },
  {
    id: 'cheat-mp73',
    ecuFamily: 'Bosch MP7.3',
    vehiclesFa: 'خودروهای مجهز به MP7.3 (خانواده کلاسیک انژکتوری)',
    targetMapFa: 'جداول جرقه پایه، بار کامل و کات‌آف',
    searchPattern: STRICT_NULL_PLACEHOLDER,
    bitAndByteOrder: '8-bit',
    factorOffset: STRICT_NULL_PLACEHOLDER,
    ceilingOrRange: 'تنظیم تدریجی منحنی جرقه و اصلاح تاخیر دریچه',
    egtOrSafetyRuleFa:
      'ذخیره فایل بکاپ کامل (Full Backup) قبل از رایت و بررسی چک‌سام در پروگرامر الزامی است.',
    chapterRef: 21,
    safetyDisclaimerFa: WINOLS_SAFETY_DISCLAIMER_FA,
  },
  {
    id: 'cheat-siemens-ssat',
    ecuFamily: 'Siemens SSAT (بنزین و CNG)',
    vehiclesFa: 'سمند، پژو ۴۰۵ و پارس دوگانه‌سوز/تک‌سوز SSAT',
    targetMapFa: 'تفکیک جدول جرقه بنزین و CNG و مهار ناک افراطی فابریک',
    searchPattern: '05 05 (لیمیتر سرعت) · مقایسه ۲بعدی با دامپ مرجع زیمنس',
    bitAndByteOrder: '8-bit / 16-bit LoHi',
    factorOffset: 'Spark: Raw × 0.375 - 48',
    ceilingOrRange: 'کاهش آوانس افراطی بنزین در ناحیه ناک؛ تفکیک کامل مپ CNG',
    egtOrSafetyRuleFa:
      'ناک شدید و شتاب تیز در SSAT ناشی از آوانس بیش از حد جدول اصلی است؛ جدول بنزین و گاز را کاملاً جداگانه کالیبره کنید.',
    chapterRef: 22,
    safetyDisclaimerFa: WINOLS_SAFETY_DISCLAIMER_FA,
  },
  {
    id: 'cheat-valeo-j34-tnm',
    ecuFamily: 'Valeo J34 (Calib 9661960880 · TNM ۱۴۰۴)',
    vehiclesFa: 'پژو ۲۰۶ تیپ ۲/۵، ۲۰۷، رانا و پارس (والئو J34)',
    targetMapFa: '۵ جدول اصلی (Spark 16×14، Injection 9×9، Lambda 2/3، Engine Torque 16×16) + باگ Pedal 1/2',
    searchPattern: 'Spark 16×14 · Injection 9×9 · Lambda2 16×16 · Lambda3 16×11 · Torque 16×16',
    bitAndByteOrder: '8-bit / 16-bit (ST10F273 / 832 KB)',
    factorOffset: 'Lambda Sensor 3: در صورت نیاز به تغییر فقط ۲- واحد کم شود',
    ceilingOrRange: 'Spark 16×14 (محورهای TNM اشتباه است) | Pedal 1 و Pedal 2 در TNM ۱۴۰۴ خراب و یکسان‌اند',
    egtOrSafetyRuleFa:
      'هشدار ابزار TNM ۱۴۰۴: جداول Pedal 1 و Pedal 2 در TNM خراب هستند؛ برای پدال از WinOLS یا فایل آماده استفاده کنید و روی Lambda Sensor 3 بیش از ۲ واحد کم نکنید.',
    chapterRef: 23,
    safetyDisclaimerFa: WINOLS_SAFETY_DISCLAIMER_FA,
  },
  {
    id: 'cheat-siemens-vdo-continental',
    ecuFamily: 'Siemens VDO & Continental (C1–C3 / CI4–CI8 / SIM2K-34VR & 48VR / EMS3132)',
    vehiclesFa: 'پراید، پژو ۴۰۵، پارس، سمند XU7، روآ، مزدا ۲۰۰۰، تندر ۹۰ (K4M)، کیا ریو (SIMK42)',
    targetMapFa: 'آوانس جرقه، دمای فن XU7، کات‌آف و تفکیک فلش ۴۴ پایه در برابر ۴۸ پایه',
    searchPattern: 'M29F400FB (۴۴ پایه VDO) · M29F400BB (۴۸ پایه Continental) · فایل‌های 2005–2009 (34VR)',
    bitAndByteOrder: '8-bit / 16-bit LoHi (512 KB / 256 KB)',
    factorOffset: 'Spark: Raw × 0.375 - 48 (°BTDC)',
    ceilingOrRange: 'آوانس جرقه +۳ تا +۵ درجه | فن XU7 از ۹۱ به ۸۴°C | کات‌آف ۵۳۰۰ به ۶۰۰۰/۶۲۰۰ RPM',
    egtOrSafetyRuleFa:
      'تشابه نام SIM2K-34VR (تک‌سوز) و SIM2K-48VR (دوگانه‌سوز CA/CB) و سوکت CGE روی 34VR تله کارگاهی است؛ ایموبلایزر از CI4 به بعد الزامی است.',
    chapterRef: 24,
    safetyDisclaimerFa: WINOLS_SAFETY_DISCLAIMER_FA,
  },
  {
    id: 'cheat-siemens-crouse-noflash',
    ecuFamily: 'Siemens Crouse (CGE / CEE / CR1–CR3 / CIZ–CIU / CCX / CIX34–48 / No-Flash 9B00)',
    vehiclesFa: 'پراید، تیبا، ساینا، رانا، ۲۰۶ اکوماکس، سمند EF7، نیسان زامیاد و آریسان',
    targetMapFa: 'قانون ۳ کد ایمنی، ضدبریک CCX، قفل 9B00 بدون فلش و سنسور طوسی CIZ→CIU',
    searchPattern: 'Boot Reference · Software Reference · Calibration Number · 9B00 · Auto-Detect',
    bitAndByteOrder: '16-bit LoHi (سوکت ۸۹ پین ایران‌خودرو / ۹۰ پین سایپا)',
    factorOffset: 'CR3 + هدرز: تا +۸ اسب بخار و +۱۱ نیوتن‌متر گشتاور',
    ceilingOrRange: 'ولتاژ OBD الزامی ≥ 12.5V (در No-Flash: CGD / CGE / S100) | احیا: JTAG / K-TAG / GPT',
    egtOrSafetyRuleFa:
      'تله مرگبار CCX (ECMB / PGM 10): هرگز دستی انتخاب نشود (فقط Auto-Detect)! عدم تطابق Calibration در CEE کیلومترشمار را قطع می‌کند؛ در CIZ با سنسور طوسی از دامپ CIU استفاده شود.',
    chapterRef: 24,
    safetyDisclaimerFa: WINOLS_SAFETY_DISCLAIMER_FA,
  },
  {
    id: 'cheat-kesens-lznf-s48',
    ecuFamily: 'Kesens LZNF (SPC56) & SSAT (طرح زیمنس چینی) + S48 پیروز شفق',
    vehiclesFa: 'پراید، تیبا، ساینا و خودروهای دوگانه‌سوز قدیمی مجهز به S48',
    targetMapFa: 'تشخیص چشمی لیبل، جلوگیری از بریک Auto-ID در LZNF ۱۳۹۷ و پروتکل ساژم در S48',
    searchPattern: 'لیبل Kesens / LZNF / SSAT (پردازنده ۳۲ بیتی SPC56) · S48 (پروتکل ساژم/والئو)',
    bitAndByteOrder: '32-bit HiLo (SPC56) / Sagem Protocol (S48)',
    factorOffset: STRICT_NULL_PLACEHOLDER,
    ceilingOrRange: 'فقط فایل اختصاصی LZNF برای رفع عطسه موتور؛ قفل سخت MCU در SSAT',
    egtOrSafetyRuleFa:
      'هرگز فایل زیمنس روی SSAT یا LZNF دانلود نشود (دیاگ‌های قدیمی LZNF 1397 را اشتباهاً زیمنس می‌شناسند). ایسیو گاز S48 زیمنس نیست و با پروتکل ساژم برنامه‌ریزی می‌شود.',
    chapterRef: 24,
    safetyDisclaimerFa: WINOLS_SAFETY_DISCLAIMER_FA,
  },
];

// ============================================================================
// 3. 287-TERM BILINGUAL GLOSSARY PARSER (Appendix A)
// ============================================================================

export interface GlossaryEntry {
  id: string;
  term: string;
  definition: string;
  chapterNumberFa: string;
  chapterNumber: number | null;
}

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

export function persianDigitsToAscii(input: string): string {
  return input.replace(/[۰-۹]/g, (ch) => {
    const idx = PERSIAN_DIGITS.indexOf(ch);
    return idx >= 0 ? String(idx) : ch;
  });
}

export function parseGlossaryEntriesFromMarkdown(appendixMarkdown: string): GlossaryEntry[] {
  const entries: GlossaryEntry[] = [];
  const lines = appendixMarkdown.split('\n');
  let seq = 0;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed.startsWith('|') || !trimmed.endsWith('|')) continue;
    if (/^\|\s*-{2,}/.test(trimmed)) continue;

    const cells = trimmed
      .slice(1, -1)
      .split('|')
      .map((c) => c.trim());
    if (cells.length < 3) continue;

    const termClean = cells[0].replace(/^\*\*|\*\*$/g, '').trim();
    const defClean = cells[1].trim();
    const chFa = cells[2].trim();

    if (!termClean || termClean === 'اصطلاح' || defClean === 'تعریف') continue;

    seq += 1;
    const asciiNum = parseInt(persianDigitsToAscii(chFa).replace(/[^\d]/g, ''), 10);
    entries.push({
      id: `gloss-${seq}`,
      term: termClean,
      definition: defClean,
      chapterNumberFa: chFa,
      chapterNumber: Number.isFinite(asciiNum) && asciiNum >= 1 && asciiNum <= 24 ? asciiNum : null,
    });
  }

  return entries;
}

// ============================================================================
// 4. CROUSE / SIEMENS ECU CODE DECODER & ANTI-BRICK PRE-FLIGHT CHECKLIST
// ============================================================================

export interface CrouseAlphabetLetter {
  letter: string;
  meaningFa: string;
  shortTagFa: string;
}

export const CROUSE_ALPHABET_LETTERS: readonly CrouseAlphabetLetter[] = [
  { letter: 'C', meaningFa: 'کروز (Crouse) یا مجهز به شبکه CAN', shortTagFa: 'کروز / CAN' },
  { letter: 'G', meaningFa: 'موتور بنزینی و تک‌سوز (Gasoline)', shortTagFa: 'تک‌سوز بنزینی' },
  { letter: 'B', meaningFa: 'سیستم دوگانه‌سوز کارخانه‌ای (Bi-Fuel CNG)', shortTagFa: 'دوگانه‌سوز' },
  { letter: 'I', meaningFa: 'مجهز به سیستم ایموبلایزر (ضدسرقت)', shortTagFa: 'ایموبلایزردار' },
  { letter: 'E', meaningFa: 'استاندارد یورو ۴ (EOBD) یا پلتفرم شبکه اکوماکس', shortTagFa: 'یورو ۴ / اکوماکس' },
  { letter: 'S', meaningFa: 'اختصاصی سایپا یا طراحی برد کوتاه', shortTagFa: 'سایپا / برد کوتاه' },
  { letter: 'X', meaningFa: 'پلتفرم X100 (پراید/تیبا) یا خودروهای کار (وانت)', shortTagFa: 'X100 / خودروی کار' },
  { letter: 'Z', meaningFa: 'موتور ملی EF7 یا وانت زامیاد', shortTagFa: 'موتور EF7 / زامیاد' },
];

export const ECU_DECODER_PRESET_CODES: readonly string[] = [
  'CGE',
  'CCX',
  'CEE',
  'CR3',
  'CIZ',
  'CIX48',
  'CGD',
  'LZNF',
  'SSAT',
  'S48',
  'J34',
  'EZU',
  'SIM2K-34VR',
  '5WP4.11',
];

export interface DecodedAntiBrickAlert {
  severity: 'critical' | 'high' | 'warning';
  codeFa: string;
  titleFa: string;
  detailFa: string;
}

export interface DecodedEcuReport {
  inputNormalized: string;
  matchedCode: string;
  familyTitleFa: string;
  generationFa: string;
  flashArchitectureFa: string;
  connectorPinsFa: string;
  throttleTypeFa: string;
  vehiclesFa: string;
  letterBreakdown: CrouseAlphabetLetter[];
  antiBrickAlerts: DecodedAntiBrickAlert[];
  preFlightChecklistFa: string[];
  targetReference: {
    volumeId: string;
    chapterId: string;
    labelFa: string;
  };
}

export function decodeSiemensOrIranianEcuCode(rawInput: string): DecodedEcuReport {
  const inputNormalized = (rawInput || '').trim().toUpperCase().replace(/\s+/g, ' ');
  const compact = inputNormalized.replace(/[\s\-_]/g, '');

  const extractCrouseLetters = (token: string): CrouseAlphabetLetter[] => {
    const seen = new Set<string>();
    const out: CrouseAlphabetLetter[] = [];
    for (const ch of token.toUpperCase()) {
      if (seen.has(ch)) continue;
      const found = CROUSE_ALPHABET_LETTERS.find((l) => l.letter === ch);
      if (found) {
        seen.add(ch);
        out.push(found);
      }
    }
    return out;
  };

  // 1. Valeo J34
  if (/^(?:VALEO)?J34P?$|^9661960880$/.test(compact)) {
    return {
      inputNormalized: inputNormalized || 'J34',
      matchedCode: 'Valeo J34 (Calib 9661960880)',
      familyTitleFa: 'ایسیو والئو Valeo J34 (کالیبراسیون مرجع 9661960880)',
      generationFa: 'میکروکنترلر داخلی ST10F273/275 (پلتفرم پژو/والئو)',
      flashArchitectureFa: 'حافظه داخلی ۸۳۲ کیلوبایت ST10F273/275 (خواندن/نوشتن با TNM یا WinOLS)',
      connectorPinsFa: 'سوکت‌های سه‌تکه والئو/ساژم (32 / 48 / 32 پین)',
      throttleTypeFa: 'سیمی / برقی بسته به تیپ ۲۰۶ و ۲۰۷',
      vehiclesFa: 'پژو ۲۰۶ تیپ ۲ و ۵، پژو ۲۰۷، رانا، پارس',
      letterBreakdown: [],
      antiBrickAlerts: [
        {
          severity: 'high',
          codeFa: 'باگ TNM ۱۴۰۴',
          titleFa: 'خرابی جداول Pedal 1 و Pedal 2 در نرم‌افزار TNM ۱۴۰۴',
          detailFa:
            'هر دو جدول Pedal 1 و Pedal 2 در TNM یکسان نمایش داده می‌شوند در حالی که دو جدول مستقل هستند. از WinOLS یا فایل آماده معتبر استفاده کنید.',
        },
        {
          severity: 'warning',
          codeFa: 'محورهای TNM',
          titleFa: 'اشتباه بودن محورهای Spark Advance 16×14 و محدودیت ۲- روی Lambda Sensor 3',
          detailFa:
            'محورهای جدول Spark Advance 16×14 در TNM اشتباه است. روی جدول Lambda Sensor 3 (16×11) در صورت تغییر، فقط ۲ واحد کم کنید.',
        },
      ],
      preFlightChecklistFa: [
        'ذخیره کامل دامپ اورجینال (ORI 832 KB) پیش از هرگونه ویرایش',
        'استفاده از WinOLS یا فایل آماده برای جداول Pedal 1 و Pedal 2 (عدم اتکا به TNM ۱۴۰۴)',
        'مقایسه دقیق ۵ جدول (Spark 16×14، Injection 9×9، Lambda2 16×16، Lambda3 16×11، Torque 16×16) در حالت اختلاف مقداری',
      ],
      targetReference: {
        volumeId: 'vol-master-10-remap-tuning-winols',
        chapterId: 'ch-remap-23-valeo-j34',
        labelFa: 'جلد ۱۰ · فصل ۲۳: اطلس تصویری ۵ جدول Valeo J34 و باگ‌های TNM ۱۴۰۴',
      },
    };
  }

  // 2. CCX / ECMB / PGM 10 (Fatal Bootloader Brick)
  if (/^(?:CCX|ECMB|PGM10)$/.test(compact) || compact.includes('CCX') || compact.includes('PGM10')) {
    return {
      inputNormalized,
      matchedCode: 'CCX (ECMB / SIM2K-48VR / PGM 10)',
      familyTitleFa: 'زیمنس دوگانه‌سوز فوق‌حساس CCX (برچسب سخت‌افزاری ECMB / لیبل تجاری PGM 10)',
      generationFa: 'نسل مالتی‌پلکس دوگانه‌سوز کروز / کنتیننتال',
      flashArchitectureFa: 'فلش ۴۸ پایه M29F400BB / معماری دوگانه‌سوز SIM2K-48VR',
      connectorPinsFa: 'ایران‌خودرو: ۸۹ پین (سوکت زیمنس)',
      throttleTypeFa: 'سیمی و مکانیکی (تفاوت جزئی کنترل استپر و دور آرام در PGM 10)',
      vehiclesFa: 'سمند و پژو ۴۰۵ / پارس دوگانه‌سوز',
      letterBreakdown: extractCrouseLetters('CCX'),
      antiBrickAlerts: [
        {
          severity: 'critical',
          codeFa: 'تله مرگبار بریک',
          titleFa: 'هرگز مدل CCX را به صورت دستی در پروگرامر انتخاب نکنید!',
          detailFa:
            'انتخاب دستی مدل ایسیو در پروگرامر هسته مرکزی (Bootloader) را نابود کرده و ایسیو کاملاً Brick و غیرقابل استفاده می‌شود. منحصراً از Auto-Detect استفاده کنید.',
        },
        {
          severity: 'high',
          codeFa: 'لیبل PGM 10',
          titleFa: 'تطابق دقیق کدهای نرم‌افزاری در لیبل تجاری PGM 10',
          detailFa:
            'جداول سوخت مشابه زیمنس دوگانه‌سوز است اما کنترل استپر موتور و دور آرام تفاوت جزئی دارد؛ هر ۳ کد Boot/SW/Cal را دقیق تطبیق دهید.',
        },
      ],
      preFlightChecklistFa: [
        'استفاده اجباری از گزینه Auto-Detect در پروگرامر (منع مطلق انتخاب دستی)',
        'تطبیق هر سه کد Boot Reference، Software Reference و Calibration Number',
        'تثبیت ولتاژ باتری بالای ۱۲.۵ ولت پیش از شروع فرآیند خواندن و نوشتن',
      ],
      targetReference: {
        volumeId: 'vol-ref-04-ecu-fundamentals',
        chapterId: 'ch-siemens-hw-evolution',
        labelFa: 'جلد ۴ · فصل چهارم زیمنس: تله مرگبار CCX و لیبل PGM 10',
      },
    };
  }

  // 3. Kesens LZNF / SPC56 / SSAT (Chinese Clones)
  if (/^(?:LZNF|SPC56|SSAT|KESENS)$/.test(compact) || compact.includes('LZNF') || compact.includes('SSAT') || compact.includes('KESENS')) {
    return {
      inputNormalized,
      matchedCode: compact.includes('SSAT') ? 'SSAT (Kesens / سازه‌پویش)' : 'LZNF (Kesens SPC56 32-bit)',
      familyTitleFa: 'طرح زیمنس چینی — پروژه کسنس (Kesens شانگهای / سازه‌پویش): LZNF و SSAT',
      generationFa: 'کلون چینی با قاب مشابه CGE — پردازنده ۳۲ بیتی SPC56 (زیمنس واقعی نیست!)',
      flashArchitectureFa: 'میکروکنترلر ۳۲ بیتی SPC56 (قفل نرم‌افزاری شدید در SSAT)',
      connectorPinsFa: 'سایپا: ۹۰ پین / ایران‌خودرو: ۸۹ پین (قاب ظاهری مشابه CGE)',
      throttleTypeFa: 'سیمی و مکانیکی',
      vehiclesFa: 'پراید، تیبا، ساینا، کوییک و محصولات مختلف ایران‌خودرو و سایپا',
      letterBreakdown: [],
      antiBrickAlerts: [
        {
          severity: 'critical',
          codeFa: 'باگ Auto-ID ۱۳۹۷',
          titleFa: 'دیاگ‌های قدیمی LZNF (مخصوصاً تولید ۱۳۹۷) را اشتباهاً «زیمنس معمولی» می‌شناسند!',
          detailFa:
            'دانلود فایل زیمنس روی LZNF یا SSAT باعث قفل شدن میکروکنترلر یا از کار افتادن کامل ایسیو می‌شود. بررسی چشمی لیبل کاغذی (Kesens / LZNF / SSAT) الزامی است.',
        },
        {
          severity: 'high',
          codeFa: 'ایراد عطسه موتور',
          titleFa: 'رفع عطسه موتور پراید/تیبا در LZNF فقط با فایل اختصاصی خود',
          detailFa:
            'برای رفع ایراد عطسه موتور روی پردازنده SPC56 منحصراً از فایل اختصاصی LZNF استفاده کنید.',
        },
      ],
      preFlightChecklistFa: [
        'بازرسی چشمی مستقیم لیبل کاغذی روی بدنه ایسیو برای تایید عبارت Kesens / LZNF / SSAT',
        'عدم اعتماد به Auto-ID دستگاه‌های دیاگ قدیمی و آپدیت‌نشده',
        'ممنوعیت مطلق دانلود فایل‌های زیمنس کروز روی بردهای SSAT و LZNF',
      ],
      targetReference: {
        volumeId: 'vol-master-10-remap-tuning-winols',
        chapterId: 'ch-remap-24-siemens-iran-matrix',
        labelFa: 'جلد ۱۰ · فصل ۲۴: جدول ۱۸ خانواده زیمنس و ابهام Auto-ID روی LZNF',
      },
    };
  }

  // 4. Pirooz Shafagh S48
  if (/^S48$/.test(compact) || compact.includes('SAX500')) {
    const isSax = compact.includes('SAX500');
    return {
      inputNormalized,
      matchedCode: isSax ? 'Valeo SAX500 (CNG تندر ۹۰)' : 'S48 (پیروز شفق — معماری ساژم/والئو)',
      familyTitleFa: isSax
        ? 'ایسیو گاز والئو SAX500 (همکار شبکه‌ای EMS3132 در تندر ۹۰ دوگانه‌سوز)'
        : 'ایسیو گاز S48 ساخت پیروز شفق (زیمنس نیست!)',
      generationFa: 'معماری ساژم و والئو (تأمین‌کننده داخلی / همکاری شبکه‌ای CNG)',
      flashArchitectureFa: 'پروتکل اختصاصی ساژم / والئو (غیرسازگار با پروتکل زیمنس)',
      connectorPinsFa: 'سوکت اختصاصی سیستم گاز (جدا از ایسیو بنزین زیمنس)',
      throttleTypeFa: 'سیمی و مکانیکی',
      vehiclesFa: isSax ? 'رنو تندر ۹۰ دوگانه‌سوز کارخانه‌ای' : 'خودروهای دوگانه‌سوز قدیمی (در کنار ایسیو بنزین زیمنس)',
      letterBreakdown: [],
      antiBrickAlerts: [
        {
          severity: 'warning',
          codeFa: 'تله پروتکل',
          titleFa: 'ایسیو S48 زیمنس نیست؛ منحصراً با پروتکل ساژم برنامه‌ریزی شود',
          detailFa:
            'پیروز شفق تأمین‌کننده بوده و برد S48 بر پایه معماری ساژم/والئو طراحی شده است. انتخاب منوی زیمنس برای S48 نادرست است.',
        },
      ],
      preFlightChecklistFa: [
        'انتخاب پروتکل ساژم/والئو در پروگرامر به‌جای پروتکل زیمنس',
        'تفکیک کامل سیم‌کشی و ایسیو بنزین (زیمنس) از ایسیو گاز (S48 / SAX500)',
      ],
      targetReference: {
        volumeId: 'vol-ref-04-ecu-fundamentals',
        chapterId: 'ch-siemens-hw-evolution',
        labelFa: 'جلد ۴ · فصل چهارم زیمنس: افسانه زیمنس پیروز شفق (S48)',
      },
    };
  }

  // 5. No-Flash Era (CGD / CGE / S100 / 9B00)
  if (/^(?:CGD|CGE|S100|9B00|NOFLASH)$/.test(compact) || compact.includes('9B00') || compact.includes('NOFLASH')) {
    return {
      inputNormalized,
      matchedCode: compact === 'CGD' ? 'CGD (No-Flash)' : compact === 'S100' ? 'S100 (No-Flash)' : 'CGE (Flash & No-Flash · 9B00 Guard)',
      familyTitleFa: 'زیمنس کروز بنزینی یورو ۴ — خانواده CGE / CGD / S100 (عصر بدون فلش ۱۳۹۷–۱۳۹۹)',
      generationFa: 'نسل سوم و پنجم کروز (نسخه‌های فلش‌دار ۴۸ پایه و بدون فلش داخلی)',
      flashArchitectureFa: 'حافظه ادغام‌شده درون میکروکنترلر (No-Flash) یا فلش ۴۸ پایه M29F400BB (بررسی با Auto-Detect)',
      connectorPinsFa: 'ایران‌خودرو: ۸۹ پین | سایپا: ۹۰ پین',
      throttleTypeFa: 'سیمی و مکانیکی',
      vehiclesFa: 'پارس، پژو ۴۰۵، سمند، پراید، تیبا، نیسان',
      letterBreakdown: extractCrouseLetters(compact === 'S100' || compact === '9B00' ? 'CGE' : compact),
      antiBrickAlerts: [
        {
          severity: 'critical',
          codeFa: 'قفل 9B00 (<12.5V)',
          titleFa: 'افت ولتاژ زیر ۱۲.۵ ولت هنگام دانلود OBD باعث قفل 9B00 می‌شود',
          detailFa:
            'در نسخه‌های بدون فلش (CGD / CGE No-Flash / S100)، افت ولتاژ باتری زیر 12.5V هنگام دانلود OBD منجر به خطای 9B00 شده و احیا فقط روی میز کار با JTAG، K-TAG یا GPT ممکن است.',
        },
        {
          severity: 'high',
          codeFa: 'بحران ۱۳۹۶',
          titleFa: 'محموله ۱۳۹۶ با برچسب دروغین CGE فلش‌دار روی برد واقعی No-Flash',
          detailFa:
            'در اواخر ۱۳۹۶ بردهایی با برچسب CGE فلش‌دار عرضه شدند که جای آی‌سی ۴۸ پایه آن‌ها خالی بود. همچنین روی پلاستیک سوکت SIM2K-34VR نیز CGE حک شده است. حتماً با Auto-Detect حافظه را استعلام کنید.',
        },
      ],
      preFlightChecklistFa: [
        'اتصال شارژر/منبع تغذیه پایدار و تایید ولتاژ بالای 12.5V پیش از دانلود OBD',
        'استعلام سخت‌افزار و نوع حافظه (Flash در برابر No-Flash) با Auto-Detect پروگرامر',
        'بررسی برچسب E4 و کد ۴رقمی جهت عدم اشتباه با SIM2K-34VR یا کلون چینی Kesens',
      ],
      targetReference: {
        volumeId: 'vol-ref-04-ecu-fundamentals',
        chapterId: 'ch-siemens-hw-evolution',
        labelFa: 'جلد ۴ · فصل پنجم زیمنس: عصر بدون فلش و خطای قفل 9B00',
      },
    };
  }

  // 6. CEE / CBM E4 / C4E (Ecomax 500 kbps)
  if (/^(?:CEE|CBME4|C4E)$/.test(compact)) {
    return {
      inputNormalized,
      matchedCode: 'CEE / CBM E4 (نام منوی معادل: C4E)',
      familyTitleFa: 'زیمنس شبکه‌دار اکوماکس یورو ۴ (برد بلند — سرعت شبکه 500 kbps)',
      generationFa: 'نسل بومی‌سازی کروز مالتی‌پلکس (۱۳۹۲–۱۳۹۶)',
      flashArchitectureFa: 'فلش ۴۸ پایه M29F400BB / معماری شبکه‌دار CIM اکوماکس',
      connectorPinsFa: 'ایران‌خودرو: ۸۹ پین (مالتی‌پلکس اکوماکس 500 kbps)',
      throttleTypeFa: 'سیمی و مکانیکی',
      vehiclesFa: 'پژو ۲۰۶ تیپ ۵، پژو پارس مالتی‌پلکس یورو ۴',
      letterBreakdown: extractCrouseLetters('CEE'),
      antiBrickAlerts: [
        {
          severity: 'high',
          codeFa: 'قانون ۳ کد (کیلومترشمار)',
          titleFa: 'عدم تطابق Calibration Number عقربه کیلومترشمار را کاملاً قطع می‌کند!',
          detailFa:
            'در خانواده CEE / CBM E4 باید هر سه کد Boot Reference، Software Reference و Calibration Number دقیقاً منطبق باشند تا عقربه کیلومتر پشت آمپر از کار نیفتد.',
        },
        {
          severity: 'warning',
          codeFa: 'خطای نگارشی C4E',
          titleFa: 'نام C4E در برخی دستگاه‌ها همان CBM E4 / CGE شبکه‌دار است',
          detailFa:
            'الگوریتم دانلود و ریمپ در نام‌های C4E و CBM E4 / CEE کاملاً یکسان است.',
        },
      ],
      preFlightChecklistFa: [
        'تطبیق کامل Boot Reference + Software Reference + Calibration Number پیش از دانلود',
        'اطمینان از پایداری شبکه CAN اکوماکس (500 kbps) و ولتاژ باتری',
      ],
      targetReference: {
        volumeId: 'vol-master-10-remap-tuning-winols',
        chapterId: 'ch-remap-24-siemens-iran-matrix',
        labelFa: 'جلد ۱۰ · فصل ۲۴: قانون سه‌کد زیمنس و ابهام C4E در برابر CGE',
      },
    };
  }

  // 7. CIZ / CIU (EF7 Grey 3-Pin CTS Trick)
  if (/^(?:CIZ|CIU)$/.test(compact)) {
    return {
      inputNormalized,
      matchedCode: `${compact} (EF7 زیمنس بنزینی)`,
      familyTitleFa: 'زیمنس اختصاصی موتور ملی EF7 بنزینی (CIZ و CIU)',
      generationFa: 'نسل بومی‌سازی کروز (۱۳۹۲–۱۳۹۶)',
      flashArchitectureFa: 'فلش ۴۸ پایه / معماری اختصاصی EF7 کروز',
      connectorPinsFa: 'ایران‌خودرو: ۸۹ پین',
      throttleTypeFa: 'سیمی و مکانیکی',
      vehiclesFa: 'سمند و دنا تک‌سوز بنزینی (موتور EF7 دریچه سیمی)',
      letterBreakdown: extractCrouseLetters(compact),
      antiBrickAlerts: [
        {
          severity: 'high',
          codeFa: 'ترفند سنسور طوسی',
          titleFa: 'یکسره‌شدن فن در CIZ با سنسور دمای آب طوسی ۳ پین → استفاده از دامپ CIU',
          detailFa:
            'در سمندهای EF7 مجهز به CIZ که سنسور دمای آب طوسی (۳ پین) دارند، دانلود فایل CIZ پارامتر دما را به هم می‌ریزد و فن یکسره می‌شود. از دامپ CIU استفاده کنید.',
        },
      ],
      preFlightChecklistFa: [
        'بررسی رنگ و تعداد پین سنسور دمای آب (سنسور طوسی ۳ پین نیازمند دامپ CIU است)',
        'تطبیق سه کد Boot/SW/Cal و ذخیره بکاپ قبل از تغییر',
      ],
      targetReference: {
        volumeId: 'vol-ref-04-ecu-fundamentals',
        chapterId: 'ch-siemens-hw-evolution',
        labelFa: 'جلد ۴ · فصل سوم زیمنس: خانواده EF7 و ترفند CIZ → CIU',
      },
    };
  }

  // 8. CIX34 / CIX48 (Commercial Zamyad / Arisan)
  if (/^(?:CIX34|CIX48|C34|C48)$/.test(compact)) {
    return {
      inputNormalized,
      matchedCode: 'CIX34 (C34) / CIX48 (C48)',
      familyTitleFa: 'زیمنس خودروهای کار — وانت نیسان زامیاد و وانت آریسان (تک و دوگانه)',
      generationFa: 'نسل بومی‌سازی کروز (۱۳۹۲–۱۳۹۶)',
      flashArchitectureFa: 'معماری خودروهای کار کروز (فاقد دانلود بازگشتی پایدار OBD)',
      connectorPinsFa: 'ایران‌خودرو (آریسان): ۸۹ پین | زامیاد: ۹۰ پین',
      throttleTypeFa: 'سیمی و مکانیکی',
      vehiclesFa: 'وانت نیسان زامیاد و وانت آریسان (تک‌سوز و دوگانه‌سوز)',
      letterBreakdown: extractCrouseLetters('CIX'),
      antiBrickAlerts: [
        {
          severity: 'high',
          codeFa: 'محدودیت OBD',
          titleFa: 'فاقد دانلود بازگشتی مستقیم و پایدار از پورت دیاگ (OBD)',
          detailFa:
            'گزارش‌های کارگاهی حاکی از ناپایداری شدید دانلود بازگشتی OBD است. ایمن‌ترین روش، خام‌سازی (Virginize) و تعریف کلید مجدد یا برنامه‌ریزی مستقیم روی برد با برد کاتک (Catek) و K-TAG است.',
        },
      ],
      preFlightChecklistFa: [
        'پرهیز از دانلود بازگشتی مستقیم از پورت OBD در صورت ناپایداری ارتباط',
        'آماده‌سازی ابزار خام‌سازی (Virginize) و تعریف کلید یا برد کاتک (Catek) / K-TAG',
      ],
      targetReference: {
        volumeId: 'vol-master-10-remap-tuning-winols',
        chapterId: 'ch-remap-24-siemens-iran-matrix',
        labelFa: 'جلد ۱۰ · فصل ۲۴: جدول ۱۸ خانواده و ابهام دانلود CIX34/CIX48',
      },
    };
  }

  // 9. CR1 / CR2 / CR3 (Short-board Saipa / Rana)
  if (/^CR[123]$/.test(compact)) {
    return {
      inputNormalized,
      matchedCode: `${compact} (سری برد کوتاه CR)`,
      familyTitleFa: 'زیمنس برد کوتاه کروز — سری CR (CR1 پراید، CR2 رانا/پارس، CR3 تیبا/ساینا)',
      generationFa: 'نسل سوم کروز (۱۳۹۲–۱۳۹۶)',
      flashArchitectureFa: 'برد کوتاه مقاوم در برابر حرارت (فلش ۴۸ پایه / کروز)',
      connectorPinsFa: compact === 'CR2' ? 'ایران‌خودرو (رانا/پارس): ۸۹ پین' : 'سایپا (پراید/تیبا/ساینا): ۹۰ پین',
      throttleTypeFa: 'سیمی و مکانیکی',
      vehiclesFa: compact === 'CR1' ? 'پراید بنزینی' : compact === 'CR2' ? 'رانا و پژو پارس' : 'تیبا و ساینا (محبوب تیونرها)',
      letterBreakdown: extractCrouseLetters('CR'),
      antiBrickAlerts: [
        {
          severity: 'warning',
          codeFa: 'پتانسیل ریمپ CR3',
          titleFa: 'تنظیم اصولی کات‌آف و آوانس بدون ناک (+۸ hp / +۱۱ Nm همراه با هدرز)',
          detailFa:
            'در CR3 تیبا، ریمپ مرحله اول همراه با هدرز تا ۸ اسب بخار قدرت و ۱۱ نیوتن‌متر گشتاور اضافه می‌کند و کات‌آف از ۵۳۰۰ به ۶۰۰۰ یا ۶۲۰۰ RPM قابل ارتقا است.',
        },
      ],
      preFlightChecklistFa: [
        'بررسی سلامت مکانیکی و کیفیت سوخت پیش از +۳ تا +۵ درجه آوانس جرقه',
        'تطبیق کامل سه کد Boot Reference، Software Reference و Calibration Number',
      ],
      targetReference: {
        volumeId: 'vol-master-10-remap-tuning-winols',
        chapterId: 'ch-remap-24-siemens-iran-matrix',
        labelFa: 'جلد ۱۰ · فصل ۲۴: دستاوردهای ریمپ CR3 و استراتژی زیمنس',
      },
    };
  }

  // 10. EZU / EasyU 2.0 / 2.5 / 2.8 / CBR (32-bit Modern)
  if (/^(?:EZU|EASYU|CBR)/.test(compact) || compact.includes('EASYU')) {
    const isCbr = compact.startsWith('CBR');
    return {
      inputNormalized,
      matchedCode: isCbr ? 'CBR (دوگانه‌سوز مدرن شبکه‌دار)' : 'EZU / EasyU (2.0 / 2.5 / 2.8)',
      familyTitleFa: isCbr
        ? 'پلتفرم مدرن و پایدار دوگانه‌سوز شبکه‌دار CBR'
        : 'پردازنده‌های سریع ۳۲ بیتی دریچه گاز برقی EZU و EasyU (2.0 / 2.5 / 2.8)',
      generationFa: 'نسل ششم: یورو ۵، کنترل پایداری ESC و پردازنده‌های ۳۲ بیتی (۱۴۰۰–۱۴۰۵)',
      flashArchitectureFa: 'میکروکنترلر ۳۲ بیتی (الگوریتم گشتاورمحور + حساسیت شدید به Checksum)',
      connectorPinsFa: 'ایران‌خودرو: ۸۹ پین / سایپا: ۹۰ پین (شبکه اکوماکس / SMS سازه‌پویش / NBCM تارا)',
      throttleTypeFa: isCbr ? 'سیمی و مکانیکی (دوگانه‌سوز مدرن)' : 'برقی (الکترونیکی) — رفع تاخیر پدال با جداول درخواست راننده و گشتاور بازدارنده',
      vehiclesFa: isCbr
        ? 'سمند EF7 دوگانه‌سوز، پارس و آریسان دوگانه‌سوز'
        : '۲۰۶ و ۲۰۷ مدل بالا، دنا، رانا پلاس، تارا، ساینا S، کوییک S، پارس XU7P (2.8 اختصاصی EF7 برقی)',
      letterBreakdown: isCbr ? extractCrouseLetters('CBR') : [],
      antiBrickAlerts: [
        {
          severity: 'critical',
          codeFa: 'قفل Checksum',
          titleFa: 'اصلاح چک‌سام (Checksum) در EZU و EasyU کاملاً حیاتی است',
          detailFa:
            'اگر چک‌سام پس از ویرایش اصلاح نشود، ایسیو تغییرات را خطا تلقی کرده و موتور را قفل می‌کند.',
        },
      ],
      preFlightChecklistFa: [
        'محاسبه و تایید خودکار Checksum پیش از رایت فایل ریمپ‌شده',
        'تطبیق کامل نسخه سخت‌افزار (EasyU 2.0 در برابر 2.5 و 2.8 EF7)',
        'پشتیبانی ولتاژ پایدار بالای ۱۲.۵ ولت هنگام ارتباط با شبکه CAN / NBCM',
      ],
      targetReference: {
        volumeId: 'vol-master-10-remap-tuning-winols',
        chapterId: 'ch-remap-15',
        labelFa: 'جلد ۱۰ · فصل ۱۵ (ریمپ EasyU/EZU) و فصل ۲۴ (زیمنس ایران)',
      },
    };
  }

  // 11. Gen 1 VDO (5WP4.11, C1-C3, CI4-CI5, SIMK42)
  if (/^(?:5WP411|C1|C2|C3|CI4|CI5|SIMK42|SIM2K341)$/.test(compact)) {
    const isNoImmo = /^C[123]$/.test(compact);
    return {
      inputNormalized,
      matchedCode: compact === '5WP411' ? 'Siemens 5WP4.11' : compact,
      familyTitleFa:
        compact === 'SIMK42' || compact === 'SIM2K341'
          ? 'زیمنس کره‌ای SIMK42 (SIM2K-341) — کیا ریو سایپا'
          : isNoImmo
            ? 'زیمنس VDO نسل اول بدون ایموبلایزر (C1 / C2 / C3)'
            : 'زیمنس VDO نسل اول ۱۶ بیتی (5WP4.11 / CI4 / CI5)',
      generationFa: 'فصل اول: آغاز انژکتور و زیمنس‌های اولیه VDO (۱۳۸۴ تا ۱۳۸۶)',
      flashArchitectureFa: 'پردازنده ۱۶ بیتی + آی‌سی فلش ۴۴ پایه بزرگ M29F400FB (بدنه آلومینیومی ضخیم)',
      connectorPinsFa: 'ایران‌خودرو: ۸۹ پین | سایپا (پراید/ریو): ۹۰ پین',
      throttleTypeFa: 'سیمی و مکانیکی (کابل سیمی)',
      vehiclesFa: 'پراید انژکتوری سری اول، پژو ۴۰۵، سمند، پیکان وانت، کیا ریو (SIMK42)',
      letterBreakdown: extractCrouseLetters(compact),
      antiBrickAlerts: [
        {
          severity: 'warning',
          codeFa: isNoImmo ? 'بدون ایموبلایزر' : 'ایموبلایزر CI4+',
          titleFa: isNoImmo
            ? 'ساده‌ترین بستر ریمپ بدون قفل ضدسرقت؛ مراقبت در برابر آب‌خوردگی پراید و نوسان دینام'
            : 'لحاظ کردن کد ایموبلایزر در فایل دانلود (CI4 و CI5 به بعد)',
          detailFa: isNoImmo
            ? 'فاقد سیستم ضدسرقت؛ در پراید محل نصب ایسیو در برابر آب‌خوردگی شستشوی موتور و خرابی آفتامات دینام (Overcharge) آسیب‌پذیر است.'
            : 'از CI4 به بعد، برای روشن شدن خودرو پس از دانلود/ریمپ باید ناحیه کد ایموبلایزر حفظ یا تعریف شود.',
        },
      ],
      preFlightChecklistFa: [
        'تایید نوع آی‌سی ۴۴ پایه بزرگ M29F400FB و سلامت پایه‌ها در صورت خواندن با آداپتور',
        'حفظ ناحیه کد ایموبلایزر در مدل‌های CI4 و CI5 به بعد',
        'کنترل ولتاژ شارژ دینام (جلوگیری از Overcharge) و عایق‌بندی رطوبت در پراید',
      ],
      targetReference: {
        volumeId: 'vol-ref-04-ecu-fundamentals',
        chapterId: 'ch-siemens-hw-evolution',
        labelFa: 'جلد ۴ · فصل اول زیمنس: VDO نسل اول و فلش ۴۴ پایه M29F400FB',
      },
    };
  }

  // 12. Gen 2 Continental (CI6-CI8, CIO/CIP/CIR/CID, SIM2K-34VR, SIM2K-48VR, EMS3132) or General Crouse
  const is34vr = compact.includes('34VR');
  const is48vr = compact.includes('48VR') || /^CA[02456]$/.test(compact) || /^CB[78E]$/.test(compact);
  const isEms = compact.includes('EMS3132');
  const parsedLetters = extractCrouseLetters(compact);

  return {
    inputNormalized: inputNormalized || 'SIEMENS',
    matchedCode: is34vr
      ? 'SIM2K-34VR (تک‌سوز بنزینی · ۲۰۰۵–۲۰۰۹)'
      : is48vr
        ? 'SIM2K-48VR (دوگانه‌سوز CA/CB)'
        : isEms
          ? 'Continental EMS3132 (رنو K4M)'
          : inputNormalized || 'Siemens / Crouse Family',
    familyTitleFa: is34vr
      ? 'پلتفرم کنتیننتال تک‌سوز SIM2K-34VR (کالیبراسیون‌های ۲۰۰۵ تا ۲۰۰۹)'
      : is48vr
        ? 'پلتفرم دوگانه‌سوز کنتیننتال SIM2K-48VR (سری CA0–CA6 و CB7/CB8/CBE)'
        : isEms
          ? 'ایسیو اختصاصی کنتیننتال EMS3132 برای موتور رنو K4M (ال۹۰ / ساندرو / استپ‌وی)'
          : `کدخوانی الفبایی زیمنس / کروز (${inputNormalized || 'عمومی'})`,
    generationFa: is34vr || is48vr || isEms
      ? 'فصل دوم: عصر کنتیننتال (۱۳۸۶ تا ۱۳۹۱)'
      : 'خانواده زیمنس / کانتیننتال / کروز (۱۳۸۴ تا ۱۴۰۵)',
    flashArchitectureFa: isEms
      ? 'معماری اختصاصی رنو کنتیننتال (۲۵۶ کیلوبایت / نسخه‌های یورو ۲ و یورو ۴ دنده‌ای و اتوماتیک)'
      : 'آی‌سی فلش ۴۸ پایه ریز M29F400BB (۵۱۲ کیلوبایت) — در مدل‌های ۱۳۹۶+ بررسی No-Flash با Auto-Detect',
    connectorPinsFa: 'ایران‌خودرو: ۸۹ پین | سایپا: ۹۰ پین',
    throttleTypeFa: isEms ? 'سیمی / مجهز به پتانسیومتر' : 'سیمی و مکانیکی',
    vehiclesFa: isEms
      ? 'رنو تندر ۹۰ (ال۹۰)، ساندرو، استپ‌وی (همراه با SAX500 در دوگانه‌سوز)'
      : is48vr
        ? 'پژو ۴۰۵ و پارس دوگانه‌سوز، روآ سال، مزدا ۲۰۰۰ دوگانه‌سوز (مدل ۸۸+)'
        : 'پژو ۴۰۵، پارس، سمند XU7، پراید، تیبا، ساینا، روآ',
    letterBreakdown: parsedLetters,
    antiBrickAlerts: [
      ...(is34vr
        ? [
            {
              severity: 'high' as const,
              codeFa: 'تله سوکت CGE',
              titleFa: 'حک عبارت CGE روی پلاستیک سوکت SIM2K-34VR ربطی به برد یورو ۴ ندارد',
              detailFa:
                'کروز از یک قالب پلاستیکی مشترک برای کاهش هزینه استفاده کرده است. هرگز SIM2K-34VR (تک‌سوز) را با CGE یورو ۴ یا SIM2K-48VR (دوگانه‌سوز) اشتباه نگیرید.',
            },
          ]
        : []),
      {
        severity: 'warning',
        codeFa: 'قانون ۳ کد',
        titleFa: 'تطبیق Boot Reference + Software Reference + Calibration Number و ولتاژ ≥ 12.5V',
        detailFa:
          'همواره پیش از رایت، هر سه کد مرجع را تطبیق دهید، بکاپ کامل ذخیره کنید و با Auto-Detect نوع حافظه (Flash / No-Flash) را تایید نمایید.',
      },
    ],
    preFlightChecklistFa: [
      'استعلام سخت‌افزار با Auto-Detect و بررسی چشمی لیبل کاغذی (عدم اشتباه با کلون‌های Kesens/SSAT)',
      'تطبیق هر سه کد Boot Reference، Software Reference و Calibration Number',
      'تامین ولتاژ پایدار بالای ۱۲.۵ ولت در کل زمان خواندن و نوشتن OBD',
    ],
    targetReference: {
      volumeId: 'vol-master-10-remap-tuning-winols',
      chapterId: 'ch-remap-24-siemens-iran-matrix',
      labelFa: 'جلد ۱۰ · فصل ۲۴: جدول مرجع ۱۸ خانواده زیمنس و استراتژی ریمپ',
    },
  };
}

// ============================================================================
// 5. DRAPER KNOCK FREQUENCY CALCULATOR (FORMULA #9) & EGT / COOLING ANALYZER (#10)
// ============================================================================

export const CALCULATOR_FORMULA_COUNT = 10;

export interface DraperEnginePreset {
  id: string;
  engineCode: string;
  labelFa: string;
  boreMm: number;
  notesFa: string;
}

export const DRAPER_ENGINE_PRESETS: readonly DraperEnginePreset[] = [
  {
    id: 'ef7',
    engineCode: 'EF7 / EF7-TC',
    labelFa: 'موتور ملی EF7 (تنفس طبیعی و دنا توربو)',
    boreMm: 78.6,
    notesFa: 'قطر پیستون ۷۸.۶ mm · فرکانس پایه ~6.60–6.71 kHz',
  },
  {
    id: 'tu5',
    engineCode: 'TU5 / TU5P',
    labelFa: 'پژو ۲۰۶ / ۲۰۷ / پارس TU5',
    boreMm: 78.5,
    notesFa: 'قطر پیستون ۷۸.۵ mm · فرکانس پایه ~6.61–6.71 kHz',
  },
  {
    id: 'xu7',
    engineCode: 'XU7 / XU7P',
    labelFa: 'پژو ۴۰۵ / پارس / سمند XU7 و XU7P',
    boreMm: 83.0,
    notesFa: 'قطر پیستون ۸۳.۰ mm · فرکانس بم‌تر ~6.25–6.35 kHz',
  },
  {
    id: 'm15',
    engineCode: 'M15 / M15GSI',
    labelFa: 'تیبا / ساینا / کوییک / اطلس M15',
    boreMm: 76.0,
    notesFa: 'قطر پیستون ۷۶.۰ mm · فرکانس زیرتر ~6.83–6.93 kHz',
  },
  {
    id: 'k4m',
    engineCode: 'K4M',
    labelFa: 'رنو تندر ۹۰ / ساندرو K4M',
    boreMm: 79.5,
    notesFa: 'قطر پیستون ۷۹.۵ mm · فرکانس پایه ~6.53–6.63 kHz',
  },
];

export interface DraperKnockInput {
  boreMm: number;
  /** Combustion chamber gas temperature in Kelvin (default 2100 K; typical knock window 2000–2200 K) */
  gasTempK?: number;
  /** Heat capacity ratio γ of combustion gases (default 1.3) */
  gamma?: number;
  /** Specific gas constant R in J/(kg·K) (default 287) */
  gasConstantR?: number;
  /** Optional direct speed-of-sound override in m/s (e.g., 900 m/s calibration rule-of-thumb -> 527/B) */
  speedOfSoundOverrideMs?: number | null;
}

export interface DraperKnockResult {
  boreMm: number;
  boreMeters: number;
  gasTempK: number;
  gamma: number;
  gasConstantR: number;
  /** Speed of sound c in m/s (from √(γ·R·T) or override) */
  speedOfSoundMs: number;
  usedOverrideSpeedOfSound: boolean;
  /** 1st transverse Bessel mode (α₁,₀ = 1.841) */
  mode1Hz: number;
  mode1Khz: number;
  /** 2nd harmonic Bessel mode (α₂,₀ = 3.054) */
  mode2Hz: number;
  mode2Khz: number;
  /** Standard c=900 m/s workshop approximation (527 / B_m) */
  ruleOfThumb900MsKhz: number;
  ruleOfThumb900MsMode2Khz: number;
  /** Recommended Knock IC Band-Pass filter window (±5% around mode 1) */
  bandPassLowKhz: number;
  bandPassHighKhz: number;
  formulaNoteFa: string;
}

const BESSEL_ALPHA_1_0 = 1.841;
const BESSEL_ALPHA_2_0 = 3.054;

/**
 * Pure deterministic Draper Acoustic Knock Resonance Calculator:
 *   c = √(γ · R · T)
 *   f_knock = (α_{m,n} · c) / (π · B)
 */
export function calcDraperKnockFrequency(input: DraperKnockInput): DraperKnockResult {
  const safeBoreMm = Math.max(40, Math.min(160, Number.isFinite(input.boreMm) ? input.boreMm : 78.6));
  const boreMeters = safeBoreMm / 1000;
  const gasTempK = Math.max(
    800,
    Math.min(3200, Number.isFinite(input.gasTempK) ? (input.gasTempK as number) : 2100)
  );
  const gamma = Math.max(
    1.1,
    Math.min(1.67, Number.isFinite(input.gamma) ? (input.gamma as number) : 1.3)
  );
  const gasConstantR = Math.max(
    200,
    Math.min(400, Number.isFinite(input.gasConstantR) ? (input.gasConstantR as number) : 287)
  );

  const hasOverride =
    typeof input.speedOfSoundOverrideMs === 'number' &&
    Number.isFinite(input.speedOfSoundOverrideMs) &&
    input.speedOfSoundOverrideMs > 200;

  const computedC = Math.sqrt(gamma * gasConstantR * gasTempK);
  const speedOfSoundMs = hasOverride ? (input.speedOfSoundOverrideMs as number) : computedC;

  const mode1Hz = (BESSEL_ALPHA_1_0 * speedOfSoundMs) / (Math.PI * boreMeters);
  const mode2Hz = (BESSEL_ALPHA_2_0 * speedOfSoundMs) / (Math.PI * boreMeters);
  const mode1Khz = mode1Hz / 1000;
  const mode2Khz = mode2Hz / 1000;

  const ref900Mode1Khz = (BESSEL_ALPHA_1_0 * 900) / (Math.PI * boreMeters) / 1000;
  const ref900Mode2Khz = (BESSEL_ALPHA_2_0 * 900) / (Math.PI * boreMeters) / 1000;

  const halfBandKhz = Math.max(0.25, Number((mode1Khz * 0.05).toFixed(2)));
  const bandPassLowKhz = Number(Math.max(1.0, mode1Khz - halfBandKhz).toFixed(2));
  const bandPassHighKhz = Number((mode1Khz + halfBandKhz).toFixed(2));

  return {
    boreMm: Number(safeBoreMm.toFixed(2)),
    boreMeters: Number(boreMeters.toFixed(5)),
    gasTempK: Math.round(gasTempK),
    gamma: Number(gamma.toFixed(3)),
    gasConstantR: Number(gasConstantR.toFixed(1)),
    speedOfSoundMs: Number(speedOfSoundMs.toFixed(2)),
    usedOverrideSpeedOfSound: hasOverride,
    mode1Hz: Math.round(mode1Hz),
    mode1Khz: Number(mode1Khz.toFixed(2)),
    mode2Hz: Math.round(mode2Hz),
    mode2Khz: Number(mode2Khz.toFixed(2)),
    ruleOfThumb900MsKhz: Number(ref900Mode1Khz.toFixed(2)),
    ruleOfThumb900MsMode2Khz: Number(ref900Mode2Khz.toFixed(2)),
    bandPassLowKhz,
    bandPassHighKhz,
    formulaNoteFa: `برای قطر پیستون ${safeBoreMm.toFixed(1)} mm و سرعت صوت ${speedOfSoundMs.toFixed(1)} m/s، فیلتر میان‌گذر آی‌سی ناک (CC195 / TPIC8101) باید روی بازه ${bandPassLowKhz} تا ${bandPassHighKhz} kHz (مرکز ${mode1Khz.toFixed(2)} kHz) تنظیم شود.`,
  };
}

export type EgtThermalRiskTier =
  | 'safe'
  | 'valve_catalyst_warning'
  | 'turbine_creep_melt_danger';

export interface EgtCoolingInput {
  engineType: 'na' | 'turbo';
  /** Target WOT AFR (gasoline stoich 14.7). If omitted, derived from `lambda`. */
  afr?: number;
  /** Target WOT Lambda. Used if `afr` is omitted. */
  lambda?: number;
  /** Ignition retard relative to MBT in degrees (θ_MBT - θ_actual >= 0) */
  ignitionRetardDeg: number;
  /** Engine air mass flow in g/s (e.g., 110 g/s for TU5 @ 5500 RPM WOT) */
  airMassFlowGs: number;
  /** Base combustion exhaust gas temperature at MBT & reference WOT AFR (°C) */
  baseEgtC?: number;
  /** EGT rise per degree of spark retard (default 20 °C/deg; typical 15–25 °C/deg) */
  kRetardCPerDeg?: number;
  /** Latent heat of vaporization ΔH_vap in J/g (default 340 J/g for gasoline) */
  latentHeatVapJPerG?: number;
}

export interface EgtCoolingResult {
  engineType: 'na' | 'turbo';
  afr: number;
  lambda: number;
  airMassFlowGs: number;
  fuelMassFlowGs: number;
  stoichFuelMassFlowGs: number;
  extraFuelVsStoichGs: number;
  /** Evaporative cooling power Q_cooling = ṁ_fuel × ΔH_vap */
  coolingPowerWatts: number;
  coolingPowerKw: number;
  stoichCoolingPowerWatts: number;
  stoichCoolingPowerKw: number;
  extraCoolingVsStoichWatts: number;
  /** Linear retard model T_after_retard = T_base + K_retard × (θ_MBT - θ_actual) */
  baseEgtC: number;
  kRetardCPerDeg: number;
  ignitionRetardDeg: number;
  retardDeltaTempC: number;
  egtAfterRetardC: number;
  mixtureDeltaTempC: number;
  estimatedNetEgtC: number;
  riskTier: EgtThermalRiskTier;
  riskLabelFa: string;
  adviceFa: string;
  componentThresholds: {
    exhaustValveC: number;
    catalystSinteringLowC: number;
    catalystSinteringHighC: number;
    turbineInconelC: number;
    turbineMeltDangerC: number;
  };
}

const GASOLINE_STOICH_AFR = 14.7;

/**
 * Pure deterministic EGT Retard Thermal Risk & Fuel Evaporative Cooling Analyzer:
 *   T_after_retard = T_base + K_retard · (θ_MBT - θ_actual)
 *   Q_cooling = ṁ_fuel · ΔH_vap   (ΔH_vap = 340 J/g)
 */
export function analyzeEgtAndFuelCooling(input: EgtCoolingInput): EgtCoolingResult {
  const engineType = input.engineType === 'turbo' ? 'turbo' : 'na';
  const resolvedAfr =
    typeof input.afr === 'number' && Number.isFinite(input.afr) && input.afr > 5
      ? input.afr
      : typeof input.lambda === 'number' && Number.isFinite(input.lambda) && input.lambda > 0.4
        ? input.lambda * GASOLINE_STOICH_AFR
        : engineType === 'turbo'
          ? 11.8
          : 12.64;

  const clampedAfr = Math.max(8.5, Math.min(18.0, resolvedAfr));
  const lambda = clampedAfr / GASOLINE_STOICH_AFR;

  const airMassFlowGs = Math.max(
    5,
    Math.min(1200, Number.isFinite(input.airMassFlowGs) ? input.airMassFlowGs : 110)
  );
  const latentHeatVapJPerG = Math.max(
    200,
    Math.min(1200, Number.isFinite(input.latentHeatVapJPerG) ? (input.latentHeatVapJPerG as number) : 340)
  );

  const fuelMassFlowGs = airMassFlowGs / clampedAfr;
  const stoichFuelMassFlowGs = airMassFlowGs / GASOLINE_STOICH_AFR;
  const extraFuelVsStoichGs = fuelMassFlowGs - stoichFuelMassFlowGs;

  const coolingPowerWatts = fuelMassFlowGs * latentHeatVapJPerG;
  const stoichCoolingPowerWatts = stoichFuelMassFlowGs * latentHeatVapJPerG;
  const extraCoolingVsStoichWatts = coolingPowerWatts - stoichCoolingPowerWatts;

  const baseEgtC =
    typeof input.baseEgtC === 'number' && Number.isFinite(input.baseEgtC)
      ? input.baseEgtC
      : engineType === 'turbo'
        ? 860
        : 780;
  const kRetardCPerDeg =
    typeof input.kRetardCPerDeg === 'number' && Number.isFinite(input.kRetardCPerDeg)
      ? Math.max(5, Math.min(40, input.kRetardCPerDeg))
      : 20;
  const ignitionRetardDeg = Math.max(
    0,
    Math.min(35, Number.isFinite(input.ignitionRetardDeg) ? input.ignitionRetardDeg : 0)
  );

  const retardDeltaTempC = kRetardCPerDeg * ignitionRetardDeg;
  const egtAfterRetardC = baseEgtC + retardDeltaTempC;

  // Physical mixture thermal shift relative to reference WOT lambda (0.86 NA / 0.80 Turbo)
  const refLambda = engineType === 'turbo' ? 0.8 : 0.86;
  const lambdaDiff = lambda - refLambda;
  const mixtureDeltaTempC =
    lambdaDiff >= 0
      ? Math.min(220, lambdaDiff * 750)
      : Math.max(-140, lambdaDiff * 550);

  const estimatedNetEgtC = egtAfterRetardC + mixtureDeltaTempC;

  const isLeanViolation =
    (engineType === 'na' && clampedAfr > 13.0) ||
    (engineType === 'turbo' && clampedAfr > 12.2);

  let riskTier: EgtThermalRiskTier = 'safe';
  let riskLabelFa = 'ایمن · درون آستانه حرارتی قطعات';
  let adviceFa =
    engineType === 'turbo'
      ? 'دمای برآوردی اگزوز و توان خنک‌کاری تبخیری سوخت در محدوده ایمن توربین Inconel 713c قرار دارد؛ جداول BTS/KFLBTS را دست‌نخورده نگه دارید.'
      : 'ترکیب AFR بار کامل و زاویه جرقه در محدوده ایمن سوپاپ دود و کاتالیزور قرار دارد.';

  if (estimatedNetEgtC >= 950 || (engineType === 'turbo' && ignitionRetardDeg >= 8 && clampedAfr > 12.2)) {
    riskTier = 'turbine_creep_melt_danger';
    riskLabelFa =
      estimatedNetEgtC >= 1050
        ? 'خطر بحرانی ذوب توربین و کاتالیزور (>۱۰۵۰°C)'
        : 'خطر خزش حرارتی توربین Inconel 713c (≥۹۵۰°C)';
    adviceFa =
      estimatedNetEgtC >= 1050
        ? 'هشدار فوری: کشیده شدن شعله به منیفولد دود باعث عبور دما از ۱۰۵۰°C و ذوب قطعی پره‌های توربین و کاتالیزور می‌شود! بلافاصله ریتارد افراطی را اصلاح کنید، اکتان/بوست را کنترل کرده و AFR را به بازه ایمن (۱۱.۲–۱۱.۸ توربو) غنی کنید.'
        : 'دمای اگزوز از حد ساختاری آلیاژ توربین Inconel 713c (۹۵۰°C) عبور کرده است؛ ریتارد جرقه را کاهش دهید و مداخله حفاظتی KFLBTS را فعال و ایمن نگه دارید.';
  } else if (estimatedNetEgtC >= 850 || isLeanViolation) {
    riskTier = 'valve_catalyst_warning';
    riskLabelFa =
      estimatedNetEgtC >= 900
        ? 'هشدار پخت کاتالیزور و خستگی سوپاپ دود (۹۰۰–۹۵۰°C)'
        : 'هشدار آستانه حرارتی سوپاپ دود (≥۸۵۰°C) / ریسک فقر سوخت';
    adviceFa = isLeanViolation
      ? `نسبت سوخت ${clampedAfr.toFixed(2)} برای حالت بار کامل ${engineType === 'turbo' ? 'توربو (سقف ایمن ۱۲.۰)' : 'تنفس طبیعی (سقف ایمن ۱۲.۸–۱۳.۰)'} بیش از حد فقیر است؛ با غنی‌سازی سوخت، توان خنک‌کاری تبخیری را افزایش دهید.`
      : 'دمای اگزوز در مرز افت استحکام سوپاپ دود (۸۵۰°C) و پخت کاتالیزور (۹۰۰°C) است؛ از ریتارد بیش‌ازحد و پاپ‌اند‌بنگ افراطی پرهیز کنید.';
  }

  return {
    engineType,
    afr: Number(clampedAfr.toFixed(2)),
    lambda: Number(lambda.toFixed(3)),
    airMassFlowGs: Number(airMassFlowGs.toFixed(1)),
    fuelMassFlowGs: Number(fuelMassFlowGs.toFixed(2)),
    stoichFuelMassFlowGs: Number(stoichFuelMassFlowGs.toFixed(2)),
    extraFuelVsStoichGs: Number(extraFuelVsStoichGs.toFixed(2)),
    coolingPowerWatts: Math.round(coolingPowerWatts),
    coolingPowerKw: Number((coolingPowerWatts / 1000).toFixed(2)),
    stoichCoolingPowerWatts: Math.round(stoichCoolingPowerWatts),
    stoichCoolingPowerKw: Number((stoichCoolingPowerWatts / 1000).toFixed(2)),
    extraCoolingVsStoichWatts: Math.round(extraCoolingVsStoichWatts),
    baseEgtC: Math.round(baseEgtC),
    kRetardCPerDeg: Number(kRetardCPerDeg.toFixed(1)),
    ignitionRetardDeg: Number(ignitionRetardDeg.toFixed(1)),
    retardDeltaTempC: Math.round(retardDeltaTempC),
    egtAfterRetardC: Math.round(egtAfterRetardC),
    mixtureDeltaTempC: Math.round(mixtureDeltaTempC),
    estimatedNetEgtC: Math.round(estimatedNetEgtC),
    riskTier,
    riskLabelFa,
    adviceFa,
    componentThresholds: {
      exhaustValveC: 850,
      catalystSinteringLowC: 900,
      catalystSinteringHighC: 950,
      turbineInconelC: 950,
      turbineMeltDangerC: 1050,
    },
  };
}

