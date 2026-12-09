/**
 * Strict Zero-Hallucination Technical Judge Executor for All 10 Volumes
 *
 * Acts as a demanding human editor & technical auditor ("قاضی بسیار سخت‌گیر"):
 * - Loads all canonical chapters across all 10 volumes in strict prerequisite sequence:
 *   1 -> 2 -> 3 -> 4 -> 6 -> 7 -> 8 -> 5 -> 9 -> 10
 * - Runs Stages 1-3 extraction & latent prerequisite discovery
 * - Inspects & edits every HITL artifact (rejects noise/boilerplate bridges, rewrites
 *   generic valid terms with verified non-hallucinated automotive explanations, audits VisualDiffs)
 * - Executes Stage 4 Dual-Layer Rewriting + Stage 5 `full_3_layer` + Automatic Surgical Patch
 * - Rejects & aborts immediately if any chapter has numeric/hex drift, chatty tone,
 *   lazy phrases, broken structure, or <100% blind QA coverage
 * - Publishes verified chapters to Master Encyclopedia Repository & syncs PedagogicalState + LivingGlossary
 */

import { ensureAllOfficialEncyclopediaIngested } from '../masterEncyclopedia/combustionKnockEgtNetworkIngestor.ts';
import {
  loadLiveVolumeChapters,
  publishVerifiedVolumeToMasterLibrary,
} from '../../server/volumePipelineRoutes.ts';
import type { BridgeModule, VisualDiffDiscrepancy } from './types.ts';
import { normalizeForGlossaryMatch } from './layer1Guard.ts';
import {
  TARGET_VOLUME_SEQUENCE,
  applyDeterministicSurgicalPatch,
  applyHitlGateDecision,
  assembleDeterministicDualLayerChapter,
  createInitialSequentialVolumeState,
  evaluateChapterStage5Full3Layer,
  prepareVolumeStages1To3Deterministic,
  recordChapterRewriteResult,
  syncVolumeStateToNextVolume,
  type SequentialVolumePipelineState,
  type SourceChapterInput,
  type SurgicalPatchLogEntry,
} from './volumePipelineEngine.ts';

export const STRICT_JUDGE_ACTOR_NAME =
  'قاضی سخت‌گیر ممیزی ۱۰ جلدی (Strict Zero-Hallucination Judge)';

const NOISE_OR_HEX_TERM_RX = /^(?:[0-9A-F]{2}|[A-Z]{1}|PDF|DOCX|HTML|HTTP|HTTPS|JSON|XML|CSV|MD|TXT|ZIP|PNG|JPG|JPEG|SVG|WEBP|FIG|TBL|HEX|DTC|SCALE|URL|API|ID|OK|UI|UX|VLM|AI|LLM|AST|DOM|RTL|LTR|TOC|QA|HITL|IR|SROM|TURN|USER|MODEL|SYSTEM|GEMINI|CLI|SSH|OS|PC|USB|SW|HW|IO|DB|SQL|TS|JS|CSS|RPM|KM|CC|KW|HP|NM|MS|HZ|KHZ|MHZ|VOL|CH|NO|OR|AND|FOR|NOT|IN|ON|OF|TO|BY|AT|AS|IS|IT|IF|VS|EX|EG|IE|ETC|MAX|MIN|AVG|STD|REF|NEW|OLD|XX|YY|ZZ)$/i;

/**
 * Curated, zero-invented-number automotive glossary definitions used by the Strict Judge
 * to replace generic Stage 3 boilerplate ONLY for verified automotive engineering terms.
 */
export const STRICT_JUDGE_BRIDGE_DICTIONARY: Record<
  string,
  { explanationFa: string; simpleExampleFa: string }
> = {
  ABS: {
    explanationFa:
      'سامانهٔ ترمز ضدقفل (ABS) با پایش لحظه‌ای سنسورهای سرعت چرخ، فشار هیدرولیک مدار ترمز را مدوله می‌کند تا چرخ‌ها هنگام ترمزگیری شدید قفل نشوند و فرمان‌پذیری خودرو حفظ شود.',
    simpleExampleFa:
      'در جادهٔ لغزنده، فعال شدن پالس سریع مدولاتور ABS مانع از سر خوردن مستقیم لاستیک می‌شود.',
  },
  ESP: {
    explanationFa:
      'برنامهٔ پایداری الکترونیکی (ESP) با ترکیب دادهٔ سنسور زاویه فرمان، ژیروسکوپ انحراف و سرعت چرخ‌ها، ترمز انتخابی و کاهش گشتاور را برای جلوگیری از بیش‌فرمانی یا کم‌فرمانی اعمال می‌کند.',
    simpleExampleFa:
      'هنگام پیچ تند روی سطح خیس، ترمزگیری لحظه‌ای روی یک چرخ منفرد خودرو را به مسیر ایمن برمی‌گرداند.',
  },
  TCU: {
    explanationFa:
      'واحد کنترل الکترونیکی گیربکس (TCU/TCM) با دریافت بار موتور، سرعت توربین و دمای روغن، زمان تعویض دنده و قفل تورک‌کانورتر را مدیریت می‌کند.',
    simpleExampleFa:
      'قبل از تعویض دندهٔ نرم در گیربکس اتوماتیک، TCU درخواست کاهش لحظه‌ای گشتاور را روی شبکهٔ CAN به ECU موتور ارسال می‌کند.',
  },
  CAN: {
    explanationFa:
      'گذرگاه شبکهٔ کنترلر (CAN Bus) شبکهٔ تفاضلی دوسیمه و مقاوم در برابر نویز برای انتقال پیام‌های اولویت‌دار بین واحدهای کنترل خودرو است.',
    simpleExampleFa:
      'فریم‌های سرعت چرخ از ABS و دور موتور از ECU به‌صورت مشترک روی یک زوج سیم به هم تابیده‌شده تبادل می‌شوند.',
  },
  OBD: {
    explanationFa:
      'پروتکل عیب‌یابی آنبرد (OBD) استاندارد دسترسی به داده‌های زنده، کدهای خطای آلایندگی و آزمون‌های آمادگی ECU است.',
    simpleExampleFa:
      'از طریق پورت استاندارد دیاگ خودرو می‌توان پارامترهای سوخت، خطاها و وضعیت سنسورهای اکسیژن را بازخوانی کرد.',
  },
  UDS: {
    explanationFa:
      'پروتکل خدمات عیب‌یابی یکپارچه (UDS) لایهٔ استاندارد صنعتی برای خواندن خطاهای اختصاصی سازنده، تست عملگرها، قفل امنیتی Seed-Key و برنامه‌ریزی دامپ ECU است.',
    simpleExampleFa:
      'عملیات فلش نرم‌افزار جدید یا تعریف قطعه در خودروهای مدرن در بستر سرویس‌های UDS اجرا می‌شود.',
  },
  MAP: {
    explanationFa:
      'سنسور فشار مطلق منیفولد (MAP) فشار مطلق هوای ورودی پیشرانه را می‌سنجد و در سیستم‌های چگالی-سرعت مبنای محاسبهٔ بار موتور است.',
    simpleExampleFa:
      'در حالت درجا خلأ منیفولد بالاست و با باز شدن ناگهانی دریچهٔ گاز فشار منیفولد فوراً بالا می‌رود.',
  },
  MAF: {
    explanationFa:
      'سنسور جرم هوای ورودی (MAF) جرم هوای مکیده‌شده به موتور را اندازه‌گیری می‌کند تا ECU مقدار سوخت متناسب را دقیق تزریق کند.',
    simpleExampleFa:
      'آلودگی المنت حسگر MAF می‌تواند گزارش جرم هوا را منحرف کرده و خطای سوخت‌رسانی ایجاد کند.',
  },
  STFT: {
    explanationFa:
      'اصلاح کوتاه‌مدت سوخت (STFT) واکنش سریع حلقهٔ بسته به سیگنال سنسور اکسیژن برای تنظیم فوری زمان پاشش در هر لحظه است.',
    simpleExampleFa:
      'هنگام نشت جزئی هوا، STFT بلافاصله درصد پاشش سوخت را بالا می‌برد تا نسبت احتراق ثابت بماند.',
  },
  LTFT: {
    explanationFa:
      'اصلاح بلندمدت سوخت (LTFT) حافظهٔ تطبیقی ECU برای جبران انحراف‌های تدریجی مکانیکی یا فرسودگی انژکتور و پمپ سوخت است.',
    simpleExampleFa:
      'مقدار پایدار LTFT در داده‌های زنده نشان می‌دهد عیب پیش از این در طول کارکرد موتور تثبیت شده است.',
  },
  PWM: {
    explanationFa:
      'مدولاسیون پهنای پالس (PWM) روش کنترل پیوستهٔ عملگرها (فن، شیر برقی، دریچه و پمپ) با تغییر نسبت زمان وصل سیگنال دیجیتال در هر چرخه است.',
    simpleExampleFa:
      'افزایش عرض پالس فرمان به شیر کنیستر یا ونتیلاتور بدون تغییر ولتاژ پایه، توان متوسط عملگر را بالا می‌برد.',
  },
  VVT: {
    explanationFa:
      'زمان‌بندی متغیر سوپاپ (VVT) زاویهٔ میل‌سوپاپ را نسبت به میل‌لنگ تنظیم می‌کند تا هم‌پوشانی و راندمان تنفس در تمام دورهای موتور بهینه بماند.',
    simpleExampleFa:
      'اختلال در فشار روغن یا شیر برقی کنترل VVT پاسخ گشتاور موتور در دور میانی را افت می‌دهد.',
  },
  TDC: {
    explanationFa:
      'نقطهٔ مرگ بالا (TDC) بالاترین موقعیت پیستون در سیلندر و مرجع زاویه‌ای تمام جداول آوانس جرقه و تایمینگ پاشش است.',
    simpleExampleFa:
      'زوایای آوانس جرقه در جداول کالیبراسیون بر حسب درجه پیش از رسیدن پیستون به TDC بیان می‌شوند.',
  },
  BDC: {
    explanationFa:
      'نقطهٔ مرگ پایین (BDC) پایین‌ترین موقعیت پیستون در سیلندر در انتهای کورس مکش یا قدرت است.',
    simpleExampleFa:
      'بسته شدن دقیق سوپاپ هوا کمی پس از عبور پیستون از BDC به پُرشدن بهتر سیلندر کمک می‌کند.',
  },
  AFR: {
    explanationFa:
      'نسبت هوا به سوخت (AFR) نسبت جرمی هوای ورودی به سوخت تزریق‌شده است که توازن توان، مصرف و دمای احتراق را تعیین می‌کند.',
    simpleExampleFa:
      'غنی‌شدن کنترل‌شده در تمام‌بار کمک می‌کند دمای گاز اگزوز و ریسک ناک مهار شوند.',
  },
  MBT: {
    explanationFa:
      'کمینه آوانس برای بیشینه گشتاور (MBT) بهینه‌ترین زاویهٔ جرقه‌ای است که بیشترین گشتاور مکانیکی را پیش از مرز کوبش ناک تولید می‌کند.',
    simpleExampleFa:
      'روی داینومتر با ثبت گشتاور در زوایای پله‌ای جرقه، نقطهٔ MBT بدون ورود به ناحیهٔ ناک شناسایی می‌شود.',
  },
  VE: {
    explanationFa:
      'راندمان حجمی (VE) نسبت جرم هوای واقعی واردشده به سیلندر در کورس مکش به ظرفیت تئوری هم‌حجم سیلندر است.',
    simpleExampleFa:
      'بهبود مسیر مکش و اگزوز باعث افزایش VE در دورهای اوج و نیاز به اصلاح جدول سوخت متناظر می‌شود.',
  },
  EGT: {
    explanationFa:
      'دمای گازهای اگزوز (EGT) نشانگر مستقیم بار حرارتی محفظهٔ احتراق، سوپاپ دود و مجموعهٔ توربوشارژر/کاتالیست است.',
    simpleExampleFa:
      'ریتارد بیش از حد جرقه انرژی سوخت را وارد مسیر اگزوز کرده و EGT را به‌سرعت بالا می‌برد.',
  },
  LSPI: {
    explanationFa:
      'پیش‌احتراق مخرب در دور پایین (LSPI) خودسوزی ناگهانی پیش از جرقه در موتورهای پرخوران تحت بار سنگین است که تنش شدیدی به رینگ و پیستون وارد می‌کند.',
    simpleExampleFa:
      'در موتورهای توربوشارژ، غنی‌سازی محافظتی و محدودکردن گشتاور دور پایین از وقوع LSPI پیشگیری می‌کند.',
  },
  BSI: {
    explanationFa:
      'واحد رابط هوشمند بدنه (BSI) گره مرکزی شبکهٔ مالتی‌پلکس در خودروهای PSA برای مدیریت ایموبلایزر، کلیدها و هماهنگی شبکه‌هاست.',
    simpleExampleFa:
      'عدم پاسخگویی کد امنیتی از BSI به ECU مانع آزادسازی فرمان پاشش و جرقه می‌شود.',
  },
  BCM: {
    explanationFa:
      'ماژول کنترل بدنه (BCM) وظیفهٔ مدیریت تغذیهٔ مصرف‌کننده‌های بدنه، بیدارسازی شبکهٔ ارتباطی و کنترل قفل مرکزی را بر عهده دارد.',
    simpleExampleFa:
      'خرابی خروجی رلهٔ تغذیه یا بیدارنشدن شبکه در BCM می‌تواند اختلال استارت و خطاهای ارتباطی ایجاد کند.',
  },
  IMMO: {
    explanationFa:
      'سامانهٔ ضدسرقت ایموبلایزر (IMMO) پروتکل رمزنگاری‌شدهٔ تطبیق کلید با کنترلر پیش از صدور مجوز روشن‌شدن پیشرانه است.',
    simpleExampleFa:
      'پیش از تعویض یا بی‌کد کردن ECU، ثبت نسخهٔ پشتیبان حافظهٔ ایموبلایزر ضروری است.',
  },
  EEPROM: {
    explanationFa:
      'حافظهٔ غیرفرار قابل بازنویسی بایتی (EEPROM) محل نگهداری کد ایموبلایزر، پیکربندی آپشن‌ها و پارامترهای تطبیقی ECU است.',
    simpleExampleFa:
      'در پروگرامر TNM، فایل EEPROM به‌عنوان پشتیبان مجزا از فایل Flash ذخیره و بایگانی می‌شود.',
  },
  CVT: {
    explanationFa:
      'گیربکس ضریب متغیر پیوسته (CVT) از پولی‌های مخروطی و تسمه یا زنجیر فلزی برای تغییر پیوستهٔ نسبت انتقال بدون تعویض پله‌ای استفاده می‌کند.',
    simpleExampleFa:
      'افت فشار هیدرولیک یا لغزش تسمه روی پولی در CVT بلافاصله روی نسبت سرعت شفت ورودی و خروجی آشکار می‌شود.',
  },
  DCT: {
    explanationFa:
      'گیربکس دوکلاچه (DCT) با دو کلاچ مجزا برای دنده‌های زوج و فرد، دندهٔ بعدی را از پیش درگیر نگه می‌دارد.',
    simpleExampleFa:
      'انطباق دقیق نقطهٔ درگیری کلاچ‌ها برای جلوگیری از لرزش یا تأخیر هنگام شروع حرکت الزامی است.',
  },
  BMS: {
    explanationFa:
      'سامانهٔ مدیریت باتری (BMS) کنترلر نظارت بر ولتاژ سلول‌ها، جریان شارژ و وضعیت دمایی پک ولتاژ بالای خودروهای برقی و هیبریدی است.',
    simpleExampleFa:
      'نامتوازن‌شدن یک گروه سلولی باعث می‌شود BMS جریان شارژ یا تخلیه را محدود کند.',
  },
  SOC: {
    explanationFa:
      'وضعیت شارژ (SOC) درصد انرژی قابل دسترس فعلی باتری ولتاژ بالا نسبت به ظرفیت مؤثر کنونی آن است.',
    simpleExampleFa:
      'پنجرهٔ کاری ایمن SOC توسط BMS مدیریت می‌شود تا از دشارژ عمیق یا شارژ بیش از حد جلوگیری شود.',
  },
  SOH: {
    explanationFa:
      'وضعیت سلامت باتری (SOH) شاخص مقایسهٔ ظرفیت و مقاومت داخلی فعلی پک باتری نسبت به وضعیت نو کارخانه است.',
    simpleExampleFa:
      'افت تدریجی SOH باعث کاهش برد حرکتی واقعی و افزایش حرارت سلول‌ها زیر بار می‌شود.',
  },
  IGBT: {
    explanationFa:
      'ترانزیستور دوقطبی گیت ایزوله (IGBT) کلید قدرت نیمه‌رسانا در اینورتر خودروهای برقی برای تولید موج سه‌فاز کنترل موتور کششی است.',
    simpleExampleFa:
      'پایش دمای ماژول IGBT از طریق سنسورهای NTC از آسیب اتصال کوتاه پل قدرت جلوگیری می‌کند.',
  },
  SAE: {
    explanationFa:
      'استاندارد تصحیح جوی انجمن مهندسان خودرو (SAE) روش همسان‌سازی توان اندازه‌گیری‌شده روی داینو نسبت به دما، فشار هوا و رطوبت است.',
    simpleExampleFa:
      'مقایسهٔ نتایج تیونینگ در فصول سرد و گرم تنها زمانی معتبر است که ضریب تصحیح استاندارد یکسان باشد.',
  },
  DIN: {
    explanationFa:
      'استاندارد تصحیح جوی اروپایی DIN چارچوب مرجع تبدیل توان خام چرخ یا موتور به شرایط جوی مبنای اروپایی است.',
    simpleExampleFa:
      'یکی‌نبودن انتخاب استاندارد تصحیح بین دو آزمون متوالی روی داینو اختلاف کاذب در عدد توان ایجاد می‌کند.',
  },
  WHP: {
    explanationFa:
      'توان سر چرخ (WHP) توان خالص اندازه‌گیری‌شده روی غلطک داینو پس از کسر تلفات گیربکس، پلوس و اصطکاک تایر است.',
    simpleExampleFa:
      'ثبت هم‌زمان پیش و پس از ریمپ با مقیاس یکسان WHP بهبود واقعی خودرو را بدون دخالت ضرایب فرضی نشان می‌دهد.',
  },
  FCE6: {
    explanationFa:
      'امضای باینری FCE6 الگوی مرجع هگزا دسیمال در دامپ‌های خانوادهٔ زیمنس و کنتیننتال برای مکان‌یابی بلوک محورهای نقشه است.',
    simpleExampleFa:
      'پس از یافتن الگوی محورها در فایل باینری می‌توان ابعاد جدول و محور دور/بار را دقیق استخراج کرد.',
  },
  LAMFA: {
    explanationFa:
      'جدول درخواست لامبدای راننده (LAMFA) در معماری Bosch ME نسبت هدف سوخت در بار درخواستی را تعیین می‌کند.',
    simpleExampleFa:
      'اصلاح هم‌زمان نقشهٔ درخواست گشتاور و LAMFA از افت کارایی در شتاب‌گیری جلوگیری می‌کند.',
  },
  KFZW: {
    explanationFa:
      'جدول پایه آوانس جرقه‌زنی (KFZW) نقشهٔ سه‌بعدی تعیین زاویهٔ جرقه بر حسب دور موتور و بار نسبی سیلندر در سیستم‌های بوش است.',
    simpleExampleFa:
      'افزایش بی‌محابای مقادیر KFZW بدون پایش ناک روی داینو یا دیاگ، پیشرانه را در معرض کوبش قرار می‌دهد.',
  },
  KFLBTS: {
    explanationFa:
      'جدول حفاظت حرارتی قطعات (KFLBTS) در سیستم‌های بوش برای خنک‌کاری محافظتی محفظه و اگزوز هنگام افزایش دمای مدل‌شده فعال می‌شود.',
    simpleExampleFa:
      'حفظ منطق حفاظتی KFLBTS در کنار تیونینگ سوخت، سلامت کاتالیست و سوپاپ دود را تضمین می‌کند.',
  },
  LDRXN: {
    explanationFa:
      'جدول سقف بار نسبی (LDRXN) حد بالای مجاز بار پرخوران را در دورهای مختلف در معماری موتورهای توربوشارژ بوش کنترل می‌کند.',
    simpleExampleFa:
      'بازگشایی اصولی این محدودکننده باید هم‌گام با سوخت، جرقه و محدودیت مکانیکی توربو انجام شود.',
  },
  ECU: {
    explanationFa:
      'واحد کنترل الکترونیکی (ECU) رایانهٔ مرکزی پیشرانه است که ورودی سنسورها را تحلیل کرده و فرمان لحظه‌ای پاشش، جرقه و کنترل گشتاور را صادر می‌کند.',
    simpleExampleFa:
      'تمامی جداول کالیبراسیون و منطق ایمنی خودرو در حافظهٔ غیرفرار همین واحد ذخیره و اجرا می‌شوند.',
  },
  GDI: {
    explanationFa:
      'سامانهٔ پاشش مستقیم بنزین (GDI) سوخت را با فشار بالا مستقیماً درون محفظهٔ احتراق می‌پاشد تا کنترل لایه‌بندی و خنک‌کاری بهتر انجام شود.',
    simpleExampleFa:
      'در موتورهای GDI ریمپ زاویهٔ و فشار پاشش تأثیر مستقیمی بر پیشگیری از خودسوزی و دودزایی دارد.',
  },
  PFI: {
    explanationFa:
      'پاشش چندنقطه‌ای منیفولد (PFI) سوخت را پشت سوپاپ هوا در مانیفولد ورودی تزریق می‌کند.',
    simpleExampleFa:
      'جبران دیوارهٔ منیفولد هنگام باز شدن سریع دریچهٔ گاز در سیستم‌های PFI اهمیت کلیدی دارد.',
  },
  TCC: {
    explanationFa:
      'کلاچ قفل‌کننده تورک‌کانورتر (TCC) با حذف لغزش هیدرولیکی مبدل گشتاور در دنده‌های پیمایشی، مصرف سوخت و دمای روغن گیربکس را کاهش می‌دهد.',
    simpleExampleFa:
      'تداخل فرمان قفل TCC با نوسان گشتاور موتور در دور پایین می‌تواند لرزش در اتاق خودرو ایجاد کند.',
  },
  LIN: {
    explanationFa:
      'گذرگاه محلی زیرمجموعه (LIN Bus) شبکهٔ تک‌سیمهٔ اقتصادی برای اتصال زیرماژول‌هایی مانند آلترناتور هوشمند، سنسور باتری و عملگرهای تهویه به گره مرکزی است.',
    simpleExampleFa:
      'قطع سیم LIN آلترناتور باعث ثبت خطای ارتباطی و بازگشت ولتاژ شارژ به حالت پایهٔ اضطراری می‌شود.',
  },
  HVAC: {
    explanationFa:
      'سامانهٔ گرمایش، تهویه و تبرید خودرو (HVAC) مدیریت کمپرسور، سنسور فشار مدار گاز و دریچه‌های توزیع هوای کابین را انجام می‌دهد.',
    simpleExampleFa:
      'سیگنال فشار مدار گاز مبرد از طریق همین سامانه به ECU منتقل می‌شود تا فن رادیاتور را در دندهٔ مناسب روشن کند.',
  },
  SRS: {
    explanationFa:
      'سامانهٔ ایمنی تکمیلی کیسه هوا (SRS) تحلیلگر شتاب‌سنج‌های تصادف، وضعیت پیش‌کشنده‌های کمربند و ماژول‌های ایربگ است.',
    simpleExampleFa:
      'ثبت کد تصادف در EEPROM کنترلر SRS نیازمند بازیابی اصولی طبق چک‌لیست ایمنی است.',
  },
  ADAS: {
    explanationFa:
      'سامانه‌های پیشرفتهٔ کمکی راننده (ADAS) با تلفیق دادهٔ رادار، دوربین و سنسورهای بدنه، کنترل پایداری و هشدار تصادف را پشتیبانی می‌کنند.',
    simpleExampleFa:
      'پس از تعویض شیشه یا تنظیم زوایای چرخ، کالیبراسیون مرجع سنسورهای ADAS ضروری است.',
  },
  OBC: {
    explanationFa:
      'شارژر داخلی خودرو (OBC) واحد تبدیل برق متناوب ورودی به جریان مستقیم تنظیم‌شده برای شارژ پک باتری ولتاژ بالاست.',
    simpleExampleFa:
      'خطای قفل سوکت شارژ یا سنسور دمای خنک‌کاری OBC مانع آغاز چرخهٔ شارژ می‌شود.',
  },
  CKP: {
    explanationFa:
      'سنسور موقعیت میل‌لنگ (CKP) دور لحظه‌ای موتور و زاویهٔ چرخش چرخ‌دندهٔ پالس‌ویل را برای سنکرون‌سازی جرقه و پاشش گزارش می‌دهد.',
    simpleExampleFa:
      'قطع سیگنال CKP معمولاً موجب قطع فوری جرقه و پاشش در اغلب ECUهای خودرویی می‌شود.',
  },
  CMP: {
    explanationFa:
      'سنسور موقعیت میل‌سوپاپ (CMP) فاز چرخهٔ چهارزمانه (تراکم یا تخلیه) هر سیلندر را برای اجرای پاشش ترتیبی و تشخیص فاز VVT مشخص می‌کند.',
    simpleExampleFa:
      'اختلاف فاز بین CKP و CMP یکی از سریع‌ترین راه‌های تشخیص جابه‌جایی تایمینگ یا خرابی فیدر است.',
  },
  TPS: {
    explanationFa:
      'سنسور موقعیت دریچهٔ گاز (TPS) میزان بازشدگی واقعی پولکی دریچه را به‌صورت ولتاژ پیوسته یا دو مسیر متقارن گزارش می‌کند.',
    simpleExampleFa:
      'عدم تطابق دو پتانسیومتر دریچهٔ گاز برقی کنترلر را وارد حالت حفاظتی کاهش توان می‌کند.',
  },
  IAT: {
    explanationFa:
      'سنسور دمای هوای ورودی (IAT) دمای جریان هوا را اندازه می‌گیرد تا ECU چگالی واقعی هوا را اصلاح کرده و در دماهای بالا جرقه را حفاظت کند.',
    simpleExampleFa:
      'پدیده‌های گرمایش کاذب روی داینو باعث بالارفتن کاذب عدد IAT و اعمال ریتارد حفاظتی جرقه می‌شود.',
  },
  ECT: {
    explanationFa:
      'سنسور دمای مایع خنک‌کنندهٔ موتور (ECT) دمای بلوک حرارتی را پایش می‌کند تا غنی‌سازی استارت سرد، کارکرد فن‌ها و مرزهای حرارتی تنظیم شوند.',
    simpleExampleFa:
      'خوانش کاذب دمای بسیار منفی توسط ECT در موتور گرم به خام‌سوزی و سیاه‌شدن شمع‌ها می‌انجامد.',
  },
  WOT: {
    explanationFa:
      'وضعیت تمام‌گاز یا دریچهٔ کاملاً باز (WOT) حالت بیشینهٔ بارگذاری است که در آن حلقهٔ بستهٔ لامبدا جای خود را به جداول غنی‌سازی توان و حفاظت حرارتی می‌دهد.',
    simpleExampleFa:
      'سنجش توان بیشینه روی داینومتر در وضعیت پایدار WOT از دور پایین تا دور کات‌آف انجام می‌شود.',
  },
};

export interface StrictJudgeAuditTelemetry {
  volumesProcessed: number;
  totalChaptersVerified: number;
  totalVisualDiffsAudited: number;
  visualDiffsEditedCount: number;
  totalBridgesAudited: number;
  bridgesRejectedCount: number;
  bridgesEditedCount: number;
  bridgesApprovedCount: number;
  surgicalPatchesAppliedCount: number;
  publishedToLibrary: boolean;
  perVolume: Array<{
    volumeNumber: number;
    volumeId: string;
    chaptersVerified: number;
    visualDiffsAudited: number;
    bridgesApproved: number;
    bridgesRejected: number;
    surgicalPatchesApplied: number;
    status: string;
  }>;
}

const AUDIT_LAZY_RX =
  /(?:^|[\s،,(.])(و\s*غیره|الی\s*آخر|و\s*امثالهم|به\s*همین\s*ترتیب)(?=$|[\s،,.):؛!؟])|\betc\.(?=\s|$|[),،])/iu;
const AUDIT_CHATTY_RX =
  /(شاگرد\s*من|بگو\s*درس\s*بعدی|«\s*استاد[!؟?]|پرسش\s*شاگرد\s*:|پاسخ\s*استاد|دوست\s*من|آماده‌ای\s*[؟?!])/u;
const AUDIT_LEDGER_RX =
  /(PRE-FLIGHT DATA LEDGER|POST-FLIGHT COVERAGE AUDIT|جدول جامع پوشش مفاهیم منبع|ادامه بده:\s*تولید درس|گزارش پوشش انتقال ۱۰۰٪|تیک ممیزی پوشش ۱۰۰٪|تمام جزئیات فنی از منبع اصلی انتقال یافت)/i;

/**
 * Strictly audits HITL Bridge Modules & Visual Diffs like a demanding human technical editor.
 */
function judgeAuditHitlArtifacts(params: {
  state: SequentialVolumePipelineState;
  entryChapters: SourceChapterInput[];
  visualDiffs: VisualDiffDiscrepancy[];
  bridgeModules: BridgeModule[];
}): {
  visualDiffDecisions: Array<{
    id: string;
    status: VisualDiffDiscrepancy['status'];
    resolvedContent?: string;
  }>;
  bridgeModuleUpdates: Array<{
    id: string;
    enabled: boolean;
    explanationFa?: string;
    simpleExampleFa?: string;
  }>;
  diffsEdited: number;
  bridgesRejected: number;
  bridgesEdited: number;
  bridgesApproved: number;
} {
  const combinedSourceLower = params.entryChapters.map((c) => c.rawMarkdown).join('\n');
  const taughtGlossaryKeys = new Set(
    params.state.livingGlossary.entries.map((e) => normalizeForGlossaryMatch(e.canonicalTerm))
  );

  // 1. Audit Visual Diffs explicitly (no blind open rubber-stamping)
  const visualDiffDecisions: Array<{
    id: string;
    status: VisualDiffDiscrepancy['status'];
    resolvedContent?: string;
  }> = [];
  let diffsEdited = 0;

  for (const diff of params.visualDiffs) {
    if (
      diff.kind === 'ocr_mismatch' &&
      diff.textExtractExcerpt.includes('گفتگویی/چتی')
    ) {
      // Confirm Stage 4 conversion of conversational chatty tone to formal prose
      visualDiffDecisions.push({
        id: diff.id,
        status: 'accepted_vision',
        resolvedContent: diff.visionExtractExcerpt,
      });
      diffsEdited++;
    } else if (
      diff.kind === 'numeric' ||
      diff.kind === 'formula' ||
      diff.kind === 'table'
    ) {
      // Lock authoritative raw extracted numbers/formulas/tables over heuristic vision summary
      visualDiffDecisions.push({
        id: diff.id,
        status: 'accepted_text',
        resolvedContent: diff.textExtractExcerpt,
      });
      diffsEdited++;
    } else {
      visualDiffDecisions.push({
        id: diff.id,
        status: 'accepted_text',
      });
    }
  }

  // 2. Audit Bridge Modules with extreme rigor
  const bridgeModuleUpdates: Array<{
    id: string;
    enabled: boolean;
    explanationFa?: string;
    simpleExampleFa?: string;
  }> = [];
  let bridgesRejected = 0;
  let bridgesEdited = 0;
  let bridgesApproved = 0;

  for (const bm of params.bridgeModules) {
    const term = (bm.term || '').trim();
    const upper = term.toUpperCase();
    const normTerm = normalizeForGlossaryMatch(term);
    const dictHit = STRICT_JUDGE_BRIDGE_DICTIONARY[upper];
    const hasGenericBoilerplate =
      /پیش[‌ ]?نیاز مفهومی برای|نماد ریاضی\/فیزیکی «.+» در این بخش بدون تعریف مقدماتی/i.test(
        bm.explanationFa || ''
      );

    // Criterion A: Block noise, file extensions, UI tags, single ASCII letters, or already-taught terms
    const isMathSymbol = /^[λητωΔσμφεκ]$/.test(term);
    const isNoise =
      NOISE_OR_HEX_TERM_RX.test(upper) ||
      (!isMathSymbol && /^[A-Z0-9]{1,2}$/.test(upper)) ||
      (!isMathSymbol && /[\u0600-\u06FF]/.test(term) && term.length > 45);

    const alreadyTaughtPriorVol = normTerm && taughtGlossaryKeys.has(normTerm);

    // Criterion B: Reject out-of-source generic hallucinations that neither have curated dictionary entry nor real definition
    if (isNoise || alreadyTaughtPriorVol) {
      bridgeModuleUpdates.push({ id: bm.id, enabled: false });
      bridgesRejected++;
      continue;
    }

    // Criterion C: Ensure term actually occurs cleanly in volume text
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const occursInText =
      isMathSymbol ||
      new RegExp(`(?:^|[^A-Za-z0-9_])${escaped}(?:$|[^A-Za-z0-9_])`).test(combinedSourceLower);

    if (!occursInText) {
      bridgeModuleUpdates.push({ id: bm.id, enabled: false });
      bridgesRejected++;
      continue;
    }

    if (dictHit) {
      const needsUpgrade =
        hasGenericBoilerplate ||
        bm.explanationFa.trim() !== dictHit.explanationFa.trim();
      bridgeModuleUpdates.push({
        id: bm.id,
        enabled: true,
        explanationFa: dictHit.explanationFa,
        simpleExampleFa: dictHit.simpleExampleFa,
      });
      if (needsUpgrade) bridgesEdited++;
      else bridgesApproved++;
    } else if (hasGenericBoilerplate) {
      // Strict Judge rejects unverified generic boilerplate! Never invent technical claims.
      bridgeModuleUpdates.push({ id: bm.id, enabled: false });
      bridgesRejected++;
    } else {
      // Keep non-boilerplate Stage 3 hint ONLY if free of invented numbers
      const hasSuspiciousNum = /\d+(?:\.\d+)?\s*(?:bar|kpa|psi|volt|v|ohm|%|بار|ولت|اهم|درجه)/i.test(
        bm.explanationFa
      );
      if (hasSuspiciousNum) {
        bridgeModuleUpdates.push({ id: bm.id, enabled: false });
        bridgesRejected++;
      } else {
        bridgesApproved++;
      }
    }
  }

  return {
    visualDiffDecisions,
    bridgeModuleUpdates,
    diffsEdited,
    bridgesRejected,
    bridgesEdited,
    bridgesApproved,
  };
}

export async function runStrictJudge10VolumePipeline(options?: {
  publishToLibrary?: boolean;
  onProgress?: (msg: string) => void;
}): Promise<{
  state: SequentialVolumePipelineState;
  telemetry: StrictJudgeAuditTelemetry;
}> {
  const publishToLibrary = options?.publishToLibrary !== false;
  await ensureAllOfficialEncyclopediaIngested();

  let state = createInitialSequentialVolumeState();
  const telemetry: StrictJudgeAuditTelemetry = {
    volumesProcessed: 0,
    totalChaptersVerified: 0,
    totalVisualDiffsAudited: 0,
    visualDiffsEditedCount: 0,
    totalBridgesAudited: 0,
    bridgesRejectedCount: 0,
    bridgesEditedCount: 0,
    bridgesApprovedCount: 0,
    surgicalPatchesAppliedCount: 0,
    publishedToLibrary: publishToLibrary,
    perVolume: [],
  };

  for (const volSpec of TARGET_VOLUME_SEQUENCE) {
    options?.onProgress?.(
      `[Judge] Starting Volume ${volSpec.volumeNumber} (${volSpec.shortTitleFa})...`
    );

    const live = await loadLiveVolumeChapters(volSpec.volumeId);
    if (live.chapters.length === 0) {
      throw new Error(
        `Strict Judge Abort: Volume ${volSpec.volumeNumber} (${volSpec.volumeId}) returned 0 live chapters.`
      );
    }

    // Stages 1-3 Deterministic Extraction & Latent Prerequisite Discovery
    const prepared = prepareVolumeStages1To3Deterministic({
      state,
      volumeId: volSpec.volumeId,
      volumeTitle: live.volumeTitle,
      chapters: live.chapters,
    });
    state = prepared.state;

    const hitlArtifacts = prepared.entry.hitlArtifacts;
    if (!hitlArtifacts) {
      throw new Error(`Strict Judge Abort: Missing HITL artifacts on Volume ${volSpec.volumeNumber}.`);
    }

    // Strict HITL Audit & Edits before Approval
    const hitlAudit = judgeAuditHitlArtifacts({
      state,
      entryChapters: live.chapters,
      visualDiffs: hitlArtifacts.visualDiffs,
      bridgeModules: hitlArtifacts.bridgeModules,
    });

    telemetry.totalVisualDiffsAudited += hitlArtifacts.visualDiffs.length;
    telemetry.visualDiffsEditedCount += hitlAudit.diffsEdited;
    telemetry.totalBridgesAudited += hitlArtifacts.bridgeModules.length;
    telemetry.bridgesRejectedCount += hitlAudit.bridgesRejected;
    telemetry.bridgesEditedCount += hitlAudit.bridgesEdited;
    telemetry.bridgesApprovedCount += hitlAudit.bridgesApproved;

    const hitlDecision = applyHitlGateDecision({
      state,
      volumeId: volSpec.volumeId,
      actorName: STRICT_JUDGE_ACTOR_NAME,
      visualDiffDecisions: hitlAudit.visualDiffDecisions,
      bridgeModuleUpdates: hitlAudit.bridgeModuleUpdates,
      approveHitl: true,
    });
    state = hitlDecision.state;

    // Stage 4 + Stage 5 `full_3_layer` + Surgical Patch across every chapter of the volume
    let volEntry = state.volumes.find((v) => v.volumeId === volSpec.volumeId)!;
    const enabledBridges = (volEntry.hitlArtifacts?.bridgeModules || []).filter((b) => b.enabled);
    const lockedFigures = volEntry.hitlArtifacts?.lockedFigures || [];
    const lockedTables = volEntry.hitlArtifacts?.lockedTables || [];
    let volPatches = 0;

    for (const chSummary of volEntry.chapters) {
      volEntry = state.volumes.find((v) => v.volumeId === volSpec.volumeId)!;
      const chapter = volEntry.chapters.find((c) => c.chapterId === chSummary.chapterId)!;

      const sectionIR = assembleDeterministicDualLayerChapter({
        volumeNumber: volEntry.volumeNumber,
        volumeTitle: volEntry.title,
        chapter,
        enabledBridgeModules: enabledBridges,
        lockedFigures,
        lockedTables,
        pedagogicalState: state.pedagogicalState,
        livingGlossary: state.livingGlossary,
      });

      let audit = evaluateChapterStage5Full3Layer({
        sectionIR,
        chapter,
        finishReason: 'STOP',
        priorPedagogicalState: state.pedagogicalState,
        priorLivingGlossary: state.livingGlossary,
        termProvenanceByVolume: state.termProvenanceByVolume,
        currentVolumeNumber: volEntry.volumeNumber,
      });

      const patchHistory: SurgicalPatchLogEntry[] = [];
      if (!audit.stage5Report.overallPassed || !audit.structureCheck.passed) {
        for (let attempt = 1; attempt <= 2; attempt++) {
          const patch = applyDeterministicSurgicalPatch({
            sectionIR: audit.cleanedIR,
            chapter,
            structureCheck: audit.structureCheck,
            stage5Report: audit.stage5Report,
            lockedFigures,
            lockedTables,
            pedagogicalState: state.pedagogicalState,
            livingGlossary: state.livingGlossary,
            volumeNumber: volEntry.volumeNumber,
            volumeTitle: volEntry.title,
          });
          const reAudit = evaluateChapterStage5Full3Layer({
            sectionIR: patch.patchedIR,
            chapter,
            finishReason: 'STOP',
            priorPedagogicalState: state.pedagogicalState,
            priorLivingGlossary: state.livingGlossary,
            termProvenanceByVolume: state.termProvenanceByVolume,
            currentVolumeNumber: volEntry.volumeNumber,
          });
          patchHistory.push({
            attempt,
            patchedBlockIds: patch.patchedBlockIds,
            reasonSummaryFa: patch.reasonSummaryFa,
            passedAfterPatch:
              reAudit.stage5Report.overallPassed && reAudit.structureCheck.passed,
            patchedAt: new Date().toISOString(),
          });
          audit = reAudit;
          volPatches++;
          if (audit.stage5Report.overallPassed && audit.structureCheck.passed) break;
        }
      }

      // Strict Judge Post-Gate Hard Rejection Checks (Zero Compromise!)
      if (!audit.structureCheck.passed || !audit.stage5Report.overallPassed) {
        const sromErrs = (audit.stage5Report.sromDriftAudit?.findings || []).map(
          (f) => `srom(${f.driftType}): ${f.explanationFa}`
        );
        const miscErrs = (audit.stage5Report.misconceptionAudit?.findings || []).map(
          (f) => `misconception: ${f.explanationFa}`
        );
        const errs = [
          ...audit.structureCheck.missingMandatoryElementsFa,
          ...audit.layer1Issues.map((i) => `${i.kind || i.id}: ${i.messageFa}`),
          ...sromErrs,
          ...miscErrs,
        ].join(' | ');
        const diagHexSrc = chapter.numericLedger.hexAddresses.slice(0, 15).join(',');
        throw new Error(
          `Strict Judge REJECTED Vol ${volEntry.volumeNumber} Chapter ${chapter.chapterId} (${chapter.title}): ${errs} [srcHex=${diagHexSrc}; len=${chapter.sourceMarkdown.length}]`
        );
      }

      if ((audit.stage5Report.reverseQa?.scorePercent ?? 0) < 100) {
        throw new Error(
          `Strict Judge REJECTED Vol ${volEntry.volumeNumber} Chapter ${chapter.chapterId}: Reverse Blind QA < 100%`
        );
      }

      if (audit.stage5Report.misconceptionAudit && !audit.stage5Report.misconceptionAudit.passed) {
        throw new Error(
          `Strict Judge REJECTED Vol ${volEntry.volumeNumber} Chapter ${chapter.chapterId}: Misconception conflict detected`
        );
      }

      if (audit.stage5Report.sromDriftAudit && !audit.stage5Report.sromDriftAudit.passed) {
        throw new Error(
          `Strict Judge REJECTED Vol ${volEntry.volumeNumber} Chapter ${chapter.chapterId}: SROM causal drift detected`
        );
      }

      state = recordChapterRewriteResult({
        state,
        volumeId: volSpec.volumeId,
        chapterId: chapter.chapterId,
        sectionIR: audit.cleanedIR,
        structureCheck: audit.structureCheck,
        stage5Report: audit.stage5Report,
        surgicalPatchHistory: patchHistory,
        executionModeUsed: 'deterministic_zero_loss',
        modelUsed: 'strict-judge-zero-loss-compiler',
      });

      const recorded = state.volumes
        .find((v) => v.volumeId === volSpec.volumeId)!
        .chapters.find((c) => c.chapterId === chapter.chapterId)!;
      const compiled = recorded.compiledMasterMarkdown || '';
      if (AUDIT_LAZY_RX.test(compiled)) {
        throw new Error(
          `Strict Judge Hygiene Failure on Vol ${volEntry.volumeNumber} Chapter ${chapter.chapterId}: lazy phrase detected`
        );
      }
      if (AUDIT_CHATTY_RX.test(compiled)) {
        throw new Error(
          `Strict Judge Hygiene Failure on Vol ${volEntry.volumeNumber} Chapter ${chapter.chapterId}: chatty remnant detected`
        );
      }
      if (AUDIT_LEDGER_RX.test(compiled)) {
        throw new Error(
          `Strict Judge Hygiene Failure on Vol ${volEntry.volumeNumber} Chapter ${chapter.chapterId}: chat ledger remnant detected`
        );
      }
    }

    const verifiedVol = state.volumes.find((v) => v.volumeId === volSpec.volumeId)!;
    if (publishToLibrary) {
      await publishVerifiedVolumeToMasterLibrary(verifiedVol, 'strict-judge@master-audit');
    }

    const synced = syncVolumeStateToNextVolume({
      state,
      volumeId: volSpec.volumeId,
      publishedToLibrary: publishToLibrary,
    });
    state = synced.state;

    telemetry.volumesProcessed++;
    telemetry.totalChaptersVerified += verifiedVol.chapters.length;
    telemetry.surgicalPatchesAppliedCount += volPatches;
    telemetry.perVolume.push({
      volumeNumber: verifiedVol.volumeNumber,
      volumeId: verifiedVol.volumeId,
      chaptersVerified: verifiedVol.chapters.length,
      visualDiffsAudited: hitlArtifacts.visualDiffs.length,
      bridgesApproved: hitlAudit.bridgesApproved + hitlAudit.bridgesEdited,
      bridgesRejected: hitlAudit.bridgesRejected,
      surgicalPatchesApplied: volPatches,
      status: state.volumes.find((v) => v.volumeId === volSpec.volumeId)!.status,
    });
  }

  return { state, telemetry };
}
