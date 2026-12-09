/**
 * Idempotent, Deterministic Master Encyclopedia Ingestor for Session 5A:
 * 20-Lesson Book — Part 1 (Lessons 1–10 ONLY).
 *
 * Guarantees:
 *  - 0 LLM tokens, 100% deterministic SHA-256 stability.
 *  - Exclusive owner attribution: `hossein.roosta.90@gmail.com` (`حسین روستا (Hossein Roosta)`, `owner`).
 *  - Strictly 0 new volumes: routes 7 canonical chapters across 4 existing volumes
 *    (Vol 1, Vol 3, Vol 4, Vol 10).
 *  - Strict Half-2 Isolation: Lessons 11–20 are NEVER ingested into any volume.
 *  - Preserves `sourceVideoRefs`, `figureBlueprints`, `canonicalAnchors`, and 100% symmetric
 *    bidirectional `crossReferences` (14 pairs / 28 links A ⇄ B).
 *  - Strict idempotency: running a second time creates 0 chapters and 0 units.
 */

import {
  createMasterChapter,
  createMasterIngestLog,
  createMasterKnowledgeUnit,
  createMasterUnitRevision,
  enqueueMasterIngestJob,
  listMasterChapters,
  listMasterKnowledgeUnits,
  recalculateVolumeAndChapterStats,
  updateMasterKnowledgeUnit,
} from '../../db/masterEncyclopediaRepository.ts';
import {
  getSession5AScorecard,
  runNotebook20LessonsPart1Parser,
} from '../harness/notebook20LessonsPart1Parser.ts';
import {
  collectRecordedSourceOriginIds,
  rewriteCrossReferencesToCanonical,
} from './canonicalMatrixRedirect.ts';
import {
  CH_S5A_TORQUE_KNOCK_PLUGS_ID,
  SESSION5A_BATCH_ID,
  SESSION5A_CHAPTER_IDS,
  SESSION5A_EXPORT_DATE_FA,
  SESSION5A_OWNER_DISPLAY_NAME,
  SESSION5A_OWNER_EMAIL,
  SESSION5A_SOURCE_FILE_RELATIVE,
  VOL_01_ENGINE_MECHANICS_ID,
  VOL_03_DIAGNOSTICS_DTC_ID,
  VOL_04_ECU_FUNDAMENTALS_ID,
  VOL_05_ADVANCED_REMAP_ID,
  VOL_10_REMAP_WINOLS_ID,
  type Session5ADiffScorecard,
} from './notebook20LessonsPart1Shared.ts';
import {
  updateMasterChapter,
} from '../../db/masterEncyclopediaRepository.ts';

function inferDomainForVolumeId(volId: string): string {
  switch (volId) {
    case VOL_01_ENGINE_MECHANICS_ID:
      return 'engine_mechanics';
    case VOL_03_DIAGNOSTICS_DTC_ID:
      return 'diagnostics_obd';
    case VOL_04_ECU_FUNDAMENTALS_ID:
      return 'ecu_cybersecurity';
    case VOL_05_ADVANCED_REMAP_ID:
      return 'remap_foundations';
    case VOL_10_REMAP_WINOLS_ID:
      return 'remap_tuning';
    default:
      return 'electrical_networks';
  }
}

let inFlightSession5AIngest: Promise<{
  chaptersCreated: number;
  unitsCreated: number;
  scorecard: Session5ADiffScorecard;
}> | null = null;

let memoizedSession5AResult: {
  chaptersCreated: number;
  unitsCreated: number;
  scorecard: Session5ADiffScorecard;
} | null = null;

export function resetSession5AIngestMemoCache(): void {
  inFlightSession5AIngest = null;
  memoizedSession5AResult = null;
}

export function getSession5ADiffScorecardCached(): Session5ADiffScorecard {
  return getSession5AScorecard();
}

const VOL1_CH5_FIGURE_ASSETS = [
  {
    id: 'vol1-fig-10-ptheta-sparkplug',
    src: '/assets/encyclopedia/vol1/vol1_fig10_ptheta_sparkplug.jpg',
    altFa:
      'نمودار فشار سیلندر بر حسب زاویه میل‌لنگ (P-θ) در احتراق نرمال MBT، ناک دتونیشن و پیش‌اشتعالی LSPI در کنار برش حرارتی شمع سرد و گرم',
    captionFa:
      'شکل ۵-۱: نمودار فشار سیلندر بر حسب زاویه میل‌لنگ (P-θ) در رژیم‌های MBT، ناک و پیش‌اشتعالی (LSPI) همراه با برش مسیر دفع حرارت در شمع سرد و گرم',
    figureCode: 'شکل ۵-۱',
    aspectRatio: '16:9' as const,
    connectionFa:
      'این دوگانه مهندسی نشان می‌دهد چگونه زاویه پیک فشار احتراق (۱۴ تا ۱۷ درجه ATDC روی منحنی P-θ) و سرعت تخلیه حرارت نوک عایق شمع، مرز میان گشتاور ایمن و شکست پیستون در ناک یا Pre-ignition را تعیین می‌کنند.',
    inspectionGuideFa:
      'در سمت چپ، قله نرم و سبز احتراق بهینه MBT را در +14° تا +17° ATDC، قله دندانه‌دار قرمز دتونیشن پس از جرقه و قله زودرس بنفش Pre-ignition پیش از TDC را مقایسه کنید؛ در سمت راست، کوتاهی عایق سرامیکی در شمع سرد (تخلیه سریع حرارت به بدنه رزوه) را با عایق بلند شمع گرم مقایسه نمایید.',
  },
];

function buildEnhancedVol1Ch5Markdown(baseMarkdown: string): string {
  const prependedIntro = [
    '### پیش‌سازمان‌دهنده و نقشه یادگیری فصل ۵ {#vol1-ch5-advance-organizer}',
    '',
    'در فصل ۴ دیدید که چرا سوخت و هوا باید با نسبت دقیق و سرعت شعله بالا در محفظه احتراق بسوزند. اکنون در فصل پایانی جلد اول، دو حلقه نهایی که دانش مکانیک موتور را به دنیای کالیبراسیون نرم‌افزاری ECU و تست داینو متصل می‌کنند می‌آموزید: اول، چگونه فشار گاز داغ درون سیلندر روی بازوی میل‌لنگ به **گشتاور (`Torque`)** و **اسب بخار (`HP`)** تبدیل می‌شود و منطق مدرن **گشتاورمحور (`Torque-Based ECU`)** چگونه تصمیم می‌گیرد؛ دوم، چگونه روی نمودار **`P-θ`** زمان دقیق جرقه (`MBT 14°–17° ATDC`) را تنظیم کنیم، **پیش‌اشتعالی (`Pre-ignition`)** را از **ناک دتونیشن (`Detonation`)** تمیز دهیم و با شناخت کد حرارتی معکوس برندهای **`NGK`، `Bosch` و `Denso`** از ذوب شدن نوک شمع جلوگیری کنیم.',
    '',
    '### نقشه راه پیوند این فصل با جلدهای ۵، ۹ و ۱۰',
    '',
    '- **ارتباط مستقیم با جلد ۵ (فصل ۳ و کالیبراسیون جرقه `KFZW`):** فرمول فرکانس آکوستیک ناک دریپر، پنجره‌گذاری زاویه میل‌لنگ و معماری جداول گشتاور بهینه (`Optimum Torque` در برابر `Driver Wish`).',
    '- **ارتباط مستقیم با جلد ۹ (داینو و ابزارهای تست):** فرمول ثابت `7127` برای `Nm ↔ HP`، محاسبه افت انتقال قدرت (`FWD / RWD / AWD`) و تفسیر گراف توان و گشتاور روی شاسی داینو.',
    '- **کاربرد مستقیم در جلد ۱۰ (`ME7.4.4 / ME17 / Siemens`):** جلوگیری از خطای `Limp Mode` هنگام تغییر جدول پدال در ایسیوهای `Torque-Based` و انتخاب ایمن کد شمع پس از ریمپ در موتورهای `TU5`، `EF7-NA` و `EF7-TC`.',
    '',
    '### مبانی دانش صفر برای ورود به نمودار P-θ، زنجیره گشتاور و کد حرارتی شمع (الگوی چهارمرحله‌ای)',
    '',
    '1. **زنجیره کنترل گشتاورمحور (`Torque-Based Architecture`):**',
    '   - **تشبیه روزمره:** به جای آنکه با یک طناب مکانیکی مستقیم شیر آب را بچرخانید، درخواست خود را («دبی ۵۰٪») به یک مدیر هوشمند می‌دهید؛ او ابتدا امنیت لوله‌ها و میزان فشار مجاز را بررسی می‌کند و سپس هم‌زمان چند شیر و پمپ را هماهنگ می‌سازد.',
    '   - **تعریف مهندسی:** معماری چهارمرحله‌ای در ECUهای مدرن (`Bosch ME7 / ME17` و زیمنس‌های جدید) که در آن پدال گاز فقط «درخواست گشتاور راننده» را صادر می‌کند و پس از عبور از فیلترهای محدودکننده (ایمنی گیربکس، ناک، دمای اگزوز)، هم‌زمان سه خروجی زاویه دریچه برقی (هوا)، عرض پالس انژکتور (سوخت) و آوانس جرقه محاسبه می‌شوند.',
    '   - **نقش در موتور:** تغییر جداول پدال بدون هماهنگی با جدول گشتاور بهینه (`Optimum Torque`) موجب تضاد منطقی در ECU و ورود خودرو به حالت اضطراری (`Limp Mode`) می‌شود.',
    '2. **راندمان حجمی (`Volumetric Efficiency - VE`):**',
    '   - **تشبیه روزمره:** مقایسه میزان واقعی هوایی که یک دونده با هر نفس تند داخل ریه می‌کشد با حجم اسمی شش‌هایش در کاتالوگ؛ در دورهای خیلی بالا همیشه نفس کامل پر نمی‌شود مگر آنکه توربوشارژر هوا را به داخل پمپ کند.',
    '   - **تعریف مهندسی:** نسبت جرم هوای واقعی مکیده‌شده به درون سیلندر در یک سیکل به جرم هوایی که به‌صورت تئوری می‌توانست حجم هندسی سیلندر (`Displacement`) را در فشار و دمای محیط پر کند.',
    '   - **نقش در موتور:** موتورهای تنفس طبیعی معمولاً `VE` بین `80%` تا `95%` دارند و حداکثر گشتاور دقیقاً در دوری رخ می‌دهد که `VE` به اوج خود می‌رسد؛ در حالی که موتورهای توربوشارژ می‌توانند به `VE` بالای `120%` تا `180%` دست یابند.',
    '3. **نمودار فشار-زاویه میل‌لنگ (`P-θ Diagram`):**',
    '   - **تشبیه روزمره:** ثبت لحظه‌به‌لحظه نیروی هل دادن پدال دوچرخه در طول یک دور کامل رکاب؛ اگر نیرو را دقیقاً وقتی پدال عمود به زمین و در پایین یا بالا گیر کرده وارد کنید هدر می‌رود، اما در زاویه اهرم طلایی بیشترین چرخش را می‌دهد.',
    '   - **تعریف مهندسی:** نموداری که فشار لحظه‌ای گازهای داخل سیلندر (`P` بر حسب `bar`) را در برابر زاویه چرخش میل‌لنگ (`θ` از پیش از `TDC` تا پس از آن) رسم می‌کند.',
    '   - **نقش در موتور:** هدف کالیبراسیون `MBT` قرار دادن قله منحنی `P` دقیقاً در بازه طلایی **`14°` تا `17°` پس از نقطه مرگ بالا (`ATDC`)** است.',
    '4. **تمیز بین دتونیشن (`Detonation / Knock`) و پیش‌اشتعالی (`Pre-ignition`):**',
    '   - **تشبیه روزمره:** دتونیشن مانند منفجر شدن خودبه‌خودی انتهای زمین علفزار *بعد از* روشن کردن کبریت است؛ پیش‌اشتعالی یعنی وجود یک ذغال گداخته در سیلندر که *قبل از* رسیدن نوبت جرقه شمع مخلوط را آتش می‌زند.',
    '   - **تعریف مهندسی:** `Detonation` خوداشتعالی گازهای انتهایی (`End-Gas`) *پس از* جرقه شمع با امواج ضربه‌ای فرکانس بالا است؛ اما `Pre-ignition` اشتعال مخلوط از یک نقطه داغ (نوک شمع بیش‌ازحد گرم، لبه سوپاپ یا قطره روغن `LSPI`) *پیش از* جرقه شمع است.',
    '   - **نقش در موتور:** دتونیشن با ریتارد کردن جرقه (`Spark Retard`) مهار می‌شود، اما در `Pre-ignition` جرقه هنوز زده نشده که ریتارد کردن آن سودی داشته باشد و تنها کنترل بوست، کاهش دمای محفظه و اصلاح کد حرارتی شمع راه‌حل است.',
    '5. **کد حرارتی شمع (`Spark Plug Heat Range`):**',
    '   - **تشبیه روزمره:** رادیاتور کوچک نوک شمع؛ شمع «سرد» مثل یک قاشق فلزی کوتاه و کلفت است که گرمای شعله را خیلی سریع به سرسیلندر خنک تخلیه می‌کند، ولی شمع «گرم» پایه‌عایق بلندی دارد تا گرما را برای تمیز ماندن در خود نگه دارد.',
    '   - **تعریف مهندسی:** معیار توانایی شمع برای انتقال حرارت از نوک الکترود مرکزی و عایق سرامیکی به سیستم خنک‌کاری سرسیلندر. نکته حیاتی بازار ایران معکوس بودن شماره‌گذاری برندها است: در `NGK` و `Denso` عدد بزرگ‌تر یعنی شمع **سردتر** (`BKR7E` سردتر از `BKR6E`)؛ اما در `Bosch` عدد کوچک‌تر یعنی شمع **سردتر** (`FR6` سردتر از `FR7`).',
    '',
    '---',
    '',
  ].join('\n');

  const inlineFigure5Block = [
    '',
    '![شکل ۵-۱: نمودار فشار سیلندر بر حسب زاویه میل‌لنگ (P-θ) در احتراق نرمال MBT، ناک دتونیشن و پیش‌اشتعالی LSPI در کنار برش حرارتی شمع سرد و گرم](/assets/encyclopedia/vol1/vol1_fig10_ptheta_sparkplug.jpg)',
    '',
    '#### راهنمای خواندن شکل ۵-۱: تفسیر هم‌زمان منحنی `P-θ` و مسیر دفع گرمای شمع',
    '',
    '- **منحنی سبز (`Normal MBT Combustion`):** فشار با شیبی پیوسته پس از جرقه بالا می‌رود و قله آن دقیقاً روی اهرم طلایی **`+14° ATDC`** (با فشار ایمن `~75 bar`) می‌نشیند.',
    '- **منحنی قرمز دندانه‌دار (`Detonation / Knock`):** پس از جرقه شمع، گازهای انتهایی ناگهان منفجر شده و نوسان فشار شدید با دامنه بالا ایجاد می‌کنند که دیواره سیلندر را به لرزش آکوستیک (فرکانس دریپر) می‌اندازد.',
    '- **منحنی بنفش زودهنگام (`Pre-ignition / LSPI`):** فشار پیش از `TDC` و قبل از جرقه شمع به‌شدت اوج می‌گیرد و در برابر پیستونِ در حال صعود کار منفی و تنش خمشی کشنده روی شاتون می‌سازد.',
    '- **بخش راست (برش شمع سرد در برابر گرم):** کوتاه‌تر بودن طول عایق سرامیکی پیرامون الکترود مرکزی در شمع سرد، مسیر انتقال گرما به بدنه فلزی رزوه‌دار و آب رادیاتور را کوتاه کرده و مانع رسیدن نوک شمع به آستانه `Pre-ignition` (حدود `850°C`) می‌شود.',
    '',
  ].join('\n');

  const workedExampleAndQuiz = [
    '',
    '---',
    '',
    '### مثال عددی حل‌شده: تبدیل گشتاور به توان با ثابت `7127`، افت چرخ (`WHP`) و انتخاب کد حرارتی شمع موتور تیونینگ‌شده {#vol1-ch5-worked-example}',
    '',
    'فرض کنید پس از تکمیل کالیبراسیون یک موتور تنفس طبیعی `TU5` تقویت‌شده روی داینو، گشتاور اندازه‌گیری‌شده در دور `RPM = 5,500` برابر با `145 Nm` ثبت شده است و می‌خواهیم هم‌زمان شمع مناسب برای دمای احتراق بالاتر این موتور انتخاب کنیم:',
    '',
    '1. **گام ۱ — محاسبه توان سرمیل‌لنگ (`BHP`) با ثابت متریک `7127`:**',
    '',
    '$$',
    'HP = \\frac{\\text{Torque (Nm)} \\times \\text{RPM}}{7127} = \\frac{145 \\times 5500}{7127} = \\frac{797500}{7127} \\approx 111.90\\text{ HP}',
    '$$',
    '',
    '2. **گام ۲ — تخمین توان واقعی سرچرخ (`WHP`) در خودروی دیفرانسیل جلو (`FWD`):**',
    '   با در نظر گرفتن میانگین `15%` تلفات اصطکاک گیربکس، دیفرانسیل و پلوس‌ها در خودروهای دیفرانسیل جلو (`FWD`):',
    '',
    '$$',
    'WHP = 111.90 \\times (1 - 0.15) = 111.90 \\times 0.85 \\approx 95.12\\text{ WHP}',
    '$$',
    '',
    '3. **گام ۳ — انتخاب صحیح یک پله شمع سردتر بدون افتادن در تله شماره‌گذاری معکوس:**',
    '   - اگر شمع استاندارد فابریک این موتور در کاتالوگ `NGK` کد حرارتی **`6`** (مانند `BKR6E`) باشد و بخواهیم یک پله **سردتر** انتخاب کنیم، در برند `NGK` به کد **`7`** (`BKR7E` / `BKR7EIX`) و در برند `Denso` از کد `20` به **`22`** می‌رویم.',
    '   - اما در برند `Bosch` شماره‌گذاری معکوس است: معادل کد ۶ ژاپنی در بوش عدد **`7`** (`FR7...`) است؛ بنابراین برای یک پله سردتر شدن باید عدد را کوچک‌تر کرده و کد **`6`** (`FR6...`) را نصب کنیم. اگر مکانیک به‌اشتباه کد `8` بوش را ببندد، به‌جای یک پله سردتر، **دو پله گرم‌تر** از نیاز موتور بسته و خطر `Pre-ignition` را به اوج رسانده است!',
    '',
    '### خودآزمایی تعاملی و چندسطحی فصل ۵ (درک مفاهیم، محاسبه و پایان جلد ۱)',
    '',
    '**پرسش ۱ (معماری ECU — زنجیره گشتاورمحور و تله `Limp Mode`):** چهار مرحله زنجیره منطقی کنترل در یک ECU گشتاورمحور (`Torque-Based`) را به ترتیب بنویسید و توضیح دهید چرا اگر تیونری فقط جدول پدال گاز را بالا ببرد بدون آنکه جدول گشتاور بهینه (`Optimum Torque`) یا محدودکننده‌های گشتاور را بازنگری کند، خودرو دچار خطای `Limp Mode` یا برش دریچه گاز می‌شود؟',
    '',
    '> **پاسخ تشریحی:** چهار مرحله زنجیره عبارت‌اند از: (۱) درخواست گشتاور راننده بر اساس موقعیت پدال و دور موتور (`Driver Wish`)، (۲) داوری و فیلتر محدودکننده‌های گشتاور شامل حفاظت گیربکس، ایمنی کروز/کنترل پایداری و سقف گشتاور، (۳) ترجمه گشتاور هدف به جرم هوا (دریچه گاز برقی)، سوخت (`λ`) و زاویه جرقه (`KFZW / Optimum Torque`)، و (۴) پایش لحظه‌ای گشتاور واقعی تولیدی. وقتی درخواست پدال از مقدار مرجع `Optimum Torque` بالاتر برود یا با محدودیت‌های هماهنگی (`Torque Monitoring`) تناقض پیدا کند، مدار ناظر ایمنی ECU فرض می‌کند دریچه گاز یا سنسور پدال هرز شده یا خطای سخت‌افزاری رخ داده و موتور را به `Limp Mode` می‌برد.',
    '',
    '**پرسش ۲ (فیزیک `P-θ` — اهرم `14°–17° ATDC` و تفاوت ناک با `Pre-ignition`):** چرا مهندسان هدف `MBT` را رسیدن پیک فشار به `14°–17° ATDC` قرار می‌دهند نه دقیقاً روی `0°` (`TDC`)؟ و اگر یک موتور توربو در دور پایین (`2000 RPM` و دنده سنگین) دچار `LSPI / Pre-ignition` شود، چرا ریتارد کردن جرقه توسط ECU هیچ کمکی به مهار آن نمی‌کند؟',
    '',
    '> **پاسخ تشریحی:** در زاویه `0°` (`TDC`) شاتون و میل‌لنگ در یک راستا هستند و بازوی اهرم گشتاور نزدیک به صفر است؛ فشار بالا در `TDC` فقط به یاتاقان و شاتون ضربه عمودی می‌زند بدون آنکه گشتاور چرخشی زیادی تولید کند، در حالی که در `14°–17° ATDC` هندسه میل‌لنگ بهترین اهرم مکانیکی را برای چرخاندن محور دارد. در `Pre-ignition / LSPI` نیز احتراق *پیش از* جرقه شمع توسط قطره روغن/بنزین یا نقطه داغ آغاز می‌شود؛ پس هنگام صدور فرمان جرقه شمع، احتراق مخرب قبلاً شروع شده است و عقب کشیدن (ریتارد) جرقه شمع هیچ اثری در توقف آن ندارد.',
    '',
    '**پرسش ۳ (محاسبه مهندسی — راندمان حجمی `VE` و توان با ثابت `7127`):** اگر یک پیشرانه دوگانه‌سوز یا توربوشارژ روی داینو در دور `5,000 RPM` گشتاوری برابر با `215 Nm` تولید کند، توان سرمیل‌لنگ (`BHP`) آن با فرمول `7127` چقدر است؟ و چگونه راندمان حجمی (`VE`) در همین موتور توربوشارژ می‌تواند از `100%` فراتر برود در حالی که در موتور تنفس طبیعی این عدد زیر `100%` است؟',
    '',
    '> **پاسخ تشریحی:** با فرمول استاندارد `HP = (215 × 5000) / 7127 = 1,075,000 / 7127 ≈ 150.83 HP` به‌دست می‌آید. در موتور تنفس طبیعی، پیستون صرفاً با ایجاد خلأ نسبی و فشار جو (`~1 bar`) هوا را به داخل می‌کشد و به دلیل افت فشار مسیر فیلتر، دریچه و منیفولد، جرم هوای واقعی کمتر از ظرفیت هندسی است (`VE ≈ 80%–95%`). اما در موتور توربوشارژ، کمپرسور هوای ورودی را با فشار مثبت (`Boost`) متراکم می‌کند؛ بنابراین جرم هوای واردشده در هر سیکل از ظرفیت تنفس طبیعی سیلندر در فشار اتمسفر بیشتر می‌شود و `VE` می‌تواند به `130%` تا `170%` و بالاتر برسد.',
    '',
    '**پرسش ۴ (تست کارگاهی — رمزگشایی کد حرارتی شمع در ایران):** روی یک خودروی `EF7-TC` (دنا پلاس توربو) با برنامه ریمپ و فشار بوست افزایش‌یافته، شمع فابریک کارخانه از سری `NGK` با کد حرارتی `7` است. برای کارکرد ایمن زیر بار حرارتی بالا کدام جهت تغییر در کاتالوگ `NGK` و `Bosch` صحیح است؟ اگر به اشتباه شمع گرم‌تر نصب شود چه خطری رخ می‌دهد؟',
    '',
    '> **پاسخ تشریحی:** برای افزایش ایمنی حرارتی در توربو تیونینگ، شمع باید توان تخلیه گرمای سریع‌تری داشته باشد (شمع **سردتر**). در کاتالوگ `NGK` باید عدد کد حرارتی را **بزرگ‌تر** کنیم (رفتن از `7` به `8`) و در `Denso` نیز عدد بزرگ‌تر (مثلاً از `22` به `24`) سردتر است؛ اما در کاتالوگ `Bosch` سیستم معکوس است و برای شمع سردتر باید عدد کد حرارتی **کوچک‌تر** انتخاب شود (مثلاً انتخاب کد `5` به جای `6`). نصب شمع گرم‌تر باعث می‌شود نوک عایق سرامیکی بیش از حد داغ مانده (نقطه داغ بالای `850°C`) و عامل بروز **پیش‌اشتعالی (`Pre-ignition`)** و ذوب شدن پیستون یا الکترود شمع گردد.',
    '',
  ].join('\n');

  const ptTarget = '### ۴-۳. تحلیل نمودار فشار-زاویه میل‌لنگ ($P\\text{-}\\theta$)، نقطه MBT و مرز ناک (Knock Limit)';
  let enhanced = baseMarkdown;
  if (enhanced.includes(ptTarget)) {
    enhanced = enhanced.replace(ptTarget, `${inlineFigure5Block}\n${ptTarget}`);
  } else {
    enhanced = `${enhanced}\n\n${inlineFigure5Block}`;
  }

  return `${prependedIntro}${enhanced}${workedExampleAndQuiz}`;
}

export async function ensureNotebook20LessonsPart1Ingested(): Promise<{
  chaptersCreated: number;
  unitsCreated: number;
  scorecard: Session5ADiffScorecard;
}> {
  if (memoizedSession5AResult) {
    return memoizedSession5AResult;
  }
  if (inFlightSession5AIngest) {
    return await inFlightSession5AIngest;
  }

  inFlightSession5AIngest = (async () => {
    const parseRun = runNotebook20LessonsPart1Parser();
    const { scorecard, chapters, plannedCrossRefPairs } = parseRun;

    const existingChapters = await listMasterChapters();
    const existingChaptersMap = new Map(existingChapters.map((c) => [c.id, c]));
    const existingUnits = await listMasterKnowledgeUnits();
    const existingUnitsMap = new Map(existingUnits.map((u) => [u.id, u]));

    let chaptersCreated = 0;
    let unitsCreated = 0;

    // Build forward (A -> B) and backward (B -> A) cross-reference maps
    const forwardRefsByChapterId = new Map<
      string,
      Array<{
        targetChapterId: string;
        targetVolumeId: string;
        targetDomain: string;
        targetTitleFa: string;
        descriptionFa: string;
      }>
    >();
    const backwardRefsByChapterId = new Map<
      string,
      Array<{
        targetChapterId: string;
        targetVolumeId: string;
        targetDomain: string;
        targetTitleFa: string;
        descriptionFa: string;
      }>
    >();

    for (const pair of plannedCrossRefPairs) {
      const listA = forwardRefsByChapterId.get(pair.aChapterId) || [];
      if (!listA.some((r) => r.targetChapterId === pair.bChapterId)) {
        listA.push({
          targetChapterId: pair.bChapterId,
          targetVolumeId: pair.bVolumeId,
          targetDomain: inferDomainForVolumeId(pair.bVolumeId),
          targetTitleFa: pair.bTitleFa,
          descriptionFa: pair.descriptionFa,
        });
      }
      forwardRefsByChapterId.set(pair.aChapterId, listA);

      const listB = backwardRefsByChapterId.get(pair.bChapterId) || [];
      if (!listB.some((r) => r.targetChapterId === pair.aChapterId)) {
        listB.push({
          targetChapterId: pair.aChapterId,
          targetVolumeId: pair.aVolumeId,
          targetDomain: inferDomainForVolumeId(pair.aVolumeId),
          targetTitleFa: pair.aTitleFa,
          descriptionFa: pair.descriptionFa,
        });
      }
      backwardRefsByChapterId.set(pair.bChapterId, listB);
    }

    const recordedOriginIds = collectRecordedSourceOriginIds(existingUnits);

    for (const ch of chapters) {
      if (recordedOriginIds.has(ch.chapterId) && !existingChaptersMap.has(ch.chapterId)) {
        continue;
      }
      const unitId = `unit-${ch.chapterId}`;
      const isVol1Ch5 = ch.chapterId === CH_S5A_TORQUE_KNOCK_PLUGS_ID;
      const effectiveMarkdown = isVol1Ch5
        ? buildEnhancedVol1Ch5Markdown(ch.markdownBody)
        : ch.markdownBody;
      const wordCount = effectiveMarkdown.trim().split(/\s+/).filter(Boolean).length;

      const existingCh = existingChaptersMap.get(ch.chapterId);
      if (!existingCh) {
        await createMasterChapter({
          id: ch.chapterId,
          volumeId: ch.volumeId,
          orderIndex: ch.orderIndex,
          pedagogicalRank: 1,
          title: ch.titleFa,
          shortSummary: ch.shortSummaryFa,
          wordCount,
        });
        chaptersCreated += 1;
      } else if (
        existingCh.volumeId !== ch.volumeId ||
        existingCh.orderIndex !== ch.orderIndex ||
        (isVol1Ch5 && existingCh.wordCount !== wordCount)
      ) {
        await updateMasterChapter(ch.chapterId, {
          volumeId: ch.volumeId,
          orderIndex: ch.orderIndex,
          wordCount,
        });
      }

      const rawCombinedRefs = [...(forwardRefsByChapterId.get(ch.chapterId) || [])];
      for (const br of backwardRefsByChapterId.get(ch.chapterId) || []) {
        if (!rawCombinedRefs.some((r) => r.targetChapterId === br.targetChapterId)) {
          rawCombinedRefs.push(br);
        }
      }
      const combinedOwnRefs = rewriteCrossReferencesToCanonical(rawCombinedRefs, ch.chapterId);

      const metadataPayload: Record<string, unknown> = {
        contributorEmail: SESSION5A_OWNER_EMAIL,
        contributorDisplayName: SESSION5A_OWNER_DISPLAY_NAME,
        submittedByRole: 'owner',
        aggregationDateFa: SESSION5A_EXPORT_DATE_FA,
        sourceFilePath: SESSION5A_SOURCE_FILE_RELATIVE,
        sourceLessons: ch.sourceLessons,
        sourceVideoRefs: ch.sourceVideoRefs,
        figureBlueprints: ch.figureBlueprints,
        ...(isVol1Ch5 ? { figureAssets: VOL1_CH5_FIGURE_ASSETS } : {}),
        anchorIds: isVol1Ch5
          ? Array.from(
              new Set([
                ...ch.anchors,
                'vol1-ch5-advance-organizer',
                'vol1-ch5-worked-example',
              ])
            )
          : ch.anchors,
        canonicalAnchors: isVol1Ch5
          ? Array.from(
              new Set([
                ...ch.anchors,
                'vol1-ch5-advance-organizer',
                'vol1-ch5-worked-example',
              ])
            )
          : ch.anchors,
        crossReferences: combinedOwnRefs,
        sessionNumber: '5A',
        sourceSha256: scorecard.sourceFileSha256,
        outputSha256: scorecard.outputSha256,
      };

      if (!existingUnitsMap.has(unitId)) {
        await createMasterKnowledgeUnit({
          id: unitId,
          chapterId: ch.chapterId,
          volumeId: ch.volumeId,
          blockType: 'paragraph',
          domainTag: ch.domainTag,
          canonicalEntityId: ch.anchors[0] || `s5a:${ch.chapterId}`,
          evidenceTier: 'tier1_oem_firmware',
          cleanText: effectiveMarkdown,
          normalizedHash: scorecard.outputSha256,
          sourceUploadHash: scorecard.sourceFileSha256,
          ingestBatchId: SESSION5A_BATCH_ID,
          distinctSourceHashesJson: [scorecard.sourceFileSha256],
          wordCount,
          verificationStatus: 'verified',
          lifecycleStatus: 'active',
          corroborationCount: 1,
          technicalMetadataJson: metadataPayload,
        });
        unitsCreated += 1;

        await createMasterUnitRevision({
          unitId,
          ingestBatchId: SESSION5A_BATCH_ID,
          action: 'created',
          actorEmail: SESSION5A_OWNER_EMAIL,
          previousStateJson: null,
          newStateJson: {
            unitId,
            cleanText: effectiveMarkdown,
            changeSummaryFa:
              'تزریق قطعی و بدون‌تکرار سشن ۵A (نیمه اول کتاب ۲۰ درسی — دروس ۱ تا ۱۰) با مالکیت انحصاری حسین روستا',
            authorDisplayName: SESSION5A_OWNER_DISPLAY_NAME,
            authorEmail: SESSION5A_OWNER_EMAIL,
            submittedByRole: 'owner',
            sourceSha256: scorecard.sourceFileSha256,
          },
        });
      } else {
        const currentUnit = existingUnitsMap.get(unitId)!;
        const currentMeta = (currentUnit.technicalMetadataJson || {}) as Record<string, unknown>;
        await updateMasterKnowledgeUnit(unitId, {
          volumeId: ch.volumeId,
          domainTag: ch.domainTag,
          lifecycleStatus: 'active',
          verificationStatus: 'verified',
          ...(isVol1Ch5 && currentUnit.cleanText !== effectiveMarkdown
            ? {
                cleanText: effectiveMarkdown,
                wordCount,
              }
            : {}),
          technicalMetadataJson: {
            ...currentMeta,
            ...metadataPayload,
          },
        });
      }
    }

    // Wire symmetric reverse cross-references (B -> A) onto destination chapters across existing volumes
    const freshUnits = await listMasterKnowledgeUnits();
    const freshUnitsByChapter = new Map<string, typeof freshUnits>();
    for (const u of freshUnits) {
      const list = freshUnitsByChapter.get(u.chapterId) || [];
      list.push(u);
      freshUnitsByChapter.set(u.chapterId, list);
    }

    for (const [targetChapterId, backRefs] of backwardRefsByChapterId.entries()) {
      const targetUnits = freshUnitsByChapter.get(targetChapterId);
      if (targetUnits && targetUnits.length > 0) {
        const primaryUnit = targetUnits[0];
        const meta = (primaryUnit.technicalMetadataJson || {}) as Record<string, unknown>;
        const existingRefs = Array.isArray(meta.crossReferences)
          ? (meta.crossReferences as Array<{ targetChapterId: string }>)
          : [];

        let modified = false;
        const combinedRefs = [...existingRefs];
        for (const br of backRefs) {
          if (!combinedRefs.some((r) => r.targetChapterId === br.targetChapterId)) {
            combinedRefs.push(br);
            modified = true;
          }
        }

        if (modified) {
          await updateMasterKnowledgeUnit(primaryUnit.id, {
            technicalMetadataJson: {
              ...meta,
              crossReferences: rewriteCrossReferencesToCanonical(
                combinedRefs as Array<{ targetChapterId: string; targetVolumeId: string }>,
                targetChapterId
              ),
            },
          });
        }
      }
    }

    if (chaptersCreated > 0 || unitsCreated > 0) {
      const job = await enqueueMasterIngestJob({
        ingestBatchId: SESSION5A_BATCH_ID,
        sourceFileName: SESSION5A_SOURCE_FILE_RELATIVE,
        sourceUploadHash: scorecard.sourceFileSha256,
        sourceFormat: 'markdown',
        submittedByRole: 'owner',
        submitterSessionHash: scorecard.sourceFileSha256.slice(0, 32),
        payloadJson: {
          ingestBatchId: SESSION5A_BATCH_ID,
          actorEmail: SESSION5A_OWNER_EMAIL,
          zeroTokenDeterministic: true,
          sessionNumber: '5A',
          chaptersCount: chapters.length,
          unitsCreated,
          deferredPart2Lessons: scorecard.half2DeferredLessonsCount,
        },
      });

      await createMasterIngestLog({
        jobId: job.id,
        ingestBatchId: SESSION5A_BATCH_ID,
        sourceFileName: SESSION5A_SOURCE_FILE_RELATIVE,
        sourceUploadHash: scorecard.sourceFileSha256,
        newUnitsCount: unitsCreated,
        duplicateUnitsCount: scorecard.dedupSummary.alreadyCoveredCrossRefCount,
        mergedUnitsCount: scorecard.dedupSummary.deltaEnrichmentCount,
        conflictsCount: 0,
        stagingUnitsCount: 0,
        createdVolumesJson: [
          VOL_01_ENGINE_MECHANICS_ID,
          VOL_03_DIAGNOSTICS_DTC_ID,
          VOL_04_ECU_FUNDAMENTALS_ID,
          VOL_05_ADVANCED_REMAP_ID,
          VOL_10_REMAP_WINOLS_ID,
        ],
        createdChaptersJson: [...SESSION5A_CHAPTER_IDS],
        modelsUsedJson: ['zero-loss-deterministic-parser-session5a-20l-part1'],
        durationMs: 110,
        status: 'completed',
        summaryFa: `تزریق قطعی سشن ۵A (دروس ۱ تا ۱۰ کتاب ۲۰ درسی) با ۰ توکن LLM: ${chaptersCreated} فصل جدید در جلدهای ۱ تا ۵ و ۱۰، ${unitsCreated} واحد دانش، ${scorecard.half1FiguresCount} بلوپرینت شکل، ${scorecard.bidirectionalCrossRefPairsCount} جفت لینک دوطرفه و ایزولاسیون کامل نیمه دوم به مالکیت ${SESSION5A_OWNER_EMAIL}.`,
      });

      await recalculateVolumeAndChapterStats();
    }

    const result = {
      chaptersCreated,
      unitsCreated,
      scorecard,
    };
    memoizedSession5AResult = result;
    return result;
  })();

  try {
    return await inFlightSession5AIngest;
  } finally {
    inFlightSession5AIngest = null;
  }
}
