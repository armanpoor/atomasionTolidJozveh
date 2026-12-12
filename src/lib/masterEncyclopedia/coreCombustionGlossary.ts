/**
 * Shared Canonical Technical Glossary Seed for Combustion Dynamics, Knock/LSPI,
 * EGT/Component Protection (BTS), and K-Line vs P2P Automotive Networks.
 *
 * Shared deterministically across:
 *  - Supervisory Harness LivingGlossary (`src/lib/harness/irToBookAdapter.ts`)
 *  - Interactive Reference Library Glossary Panel (`src/components/collaborative/GlossarySearchPanel.tsx`)
 *  - Automated regression & prefixHash determinism tests
 */

import type { GlossaryTermCategory, GlossaryTermEntry } from '../harness/types.ts';

export interface CoreEncyclopediaGlossarySeedEntry extends GlossaryTermEntry {
  targetVolumeId: string;
  targetChapterId: string;
  targetVolumeLabelFa: string;
  targetChapterLabelFa: string;
}

const RAW_SEED_ENTRIES: CoreEncyclopediaGlossarySeedEntry[] = [
  {
    id: 'gl-core-01-wot-afr',
    canonicalTerm: 'WOT AFR',
    enEquivalents: ['WOT AFR', 'Wide Open Throttle Air-Fuel Ratio', 'Full Load AFR'],
    faEquivalents: ['نسبت سوخت به هوا در بار کامل', 'AFR تخته‌گاز'],
    forbiddenVariants: ['نسبت استوکیومتریک بار کامل ۱۴.۷ برای ریمپ'],
    category: 'general',
    definitionFa:
      'نسبت جرمی هوا به سوخت در حالت دریچه گاز کاملاً باز (بار کامل). در موتورهای تنفس طبیعی بازه ایمن هدف ۱۲.۰ تا ۱۲.۸ (هرگز فقیرتر از ۱۳.۰) و در موتورهای توربوشارژ ۱۱.۲ تا ۱۲.۰ است تا شکار ۱۰۰٪ اکسیژن، حداکثر سرعت شعله و خنک‌کاری تبخیری تضمین شود.',
    sourceChunkIds: ['seed:combustion-lesson-1'],
    targetVolumeId: 'vol-ref-01-engine-mechanics',
    targetChapterId: 'vol-ref-01-engine-mechanics-ch-4',
    targetVolumeLabelFa: 'جلد ۱: مکانیک موتور',
    targetChapterLabelFa: 'فصل ۴: معماری سیستم‌های سوخت‌رسانی و دینامیک سوخت',
  },
  {
    id: 'gl-core-02-lambda',
    canonicalTerm: 'Lambda (λ)',
    enEquivalents: ['Lambda', 'λ', 'Air-Fuel Equivalence Ratio'],
    faEquivalents: ['ضریب لاندا', 'لاندا'],
    forbiddenVariants: ['نسبت هم‌ارزی فی به جای لاندا'],
    category: 'unit',
    definitionFa:
      'پارامتر بی‌بعد و جهانی نسبت AFR واقعی به AFR استوکیومتریک (λ = AFR_actual / AFR_stoich = 1 / φ). مقدار ۱.۰ برابر استوکیومتری، کمتر از ۱.۰ غنی (Rich) و بیشتر از ۱.۰ فقیر (Lean) است.',
    sourceChunkIds: ['seed:combustion-lesson-1'],
    targetVolumeId: 'vol-ref-01-engine-mechanics',
    targetChapterId: 'vol-ref-01-engine-mechanics-ch-4',
    targetVolumeLabelFa: 'جلد ۱: مکانیک موتور',
    targetChapterLabelFa: 'فصل ۴: معماری سیستم‌های سوخت‌رسانی و دینامیک سوخت',
  },
  {
    id: 'gl-core-03-mbt',
    canonicalTerm: 'MBT',
    enEquivalents: ['MBT', 'Minimum Spark Advance for Best Torque'],
    faEquivalents: ['کمترین آوانس جرقه برای بیشترین گشتاور', 'نقطه جرقه بهینه MBT'],
    forbiddenVariants: ['حداکثر آوانس ممکن بدون توجه به گشتاور'],
    category: 'general',
    definitionFa:
      'کمترین زاویه آوانس جرقه پیش از نقطه مرگ بالا که حداکثر فشار سیلندر (P_max) را دقیقاً در بازه ۱۴ تا ۱۷ درجه پس از نقطه مرگ بالا (ATDC) برای بیشترین گشتاور مکانیکی مستقر می‌کند.',
    sourceChunkIds: ['seed:combustion-lesson-1'],
    targetVolumeId: 'vol-ref-01-engine-mechanics',
    targetChapterId: 'vol-ref-01-engine-mechanics-ch-7',
    targetVolumeLabelFa: 'جلد ۱: مکانیک موتور',
    targetChapterLabelFa: 'فصل ۷: فیزیک احتراق، جرقه و ترمودینامیک سیلندر',
  },
  {
    id: 'gl-core-04-lbt',
    canonicalTerm: 'LBT',
    enEquivalents: ['LBT', 'Leanest for Best Torque', 'Best Power Rich'],
    faEquivalents: ['فقیرترین نسبت برای بیشترین گشتاور'],
    forbiddenVariants: ['احتراق استوکیومتری ۱۴.۷ برای حداکثر توان'],
    category: 'general',
    definitionFa:
      'فقیرترین نسبت سوخت غنی که در آن سرعت انتشار شعله و گشتاور ترمودینامیکی به بیشینه می‌رسد (معمولاً λ = 0.86 تا 0.90 معادل AFR 12.6 تا 13.2 در موتورهای تنفس طبیعی).',
    sourceChunkIds: ['seed:combustion-lesson-1'],
    targetVolumeId: 'vol-ref-01-engine-mechanics',
    targetChapterId: 'vol-ref-01-engine-mechanics-ch-4',
    targetVolumeLabelFa: 'جلد ۱: مکانیک موتور',
    targetChapterLabelFa: 'فصل ۴: معماری سیستم‌های سوخت‌رسانی و دینامیک سوخت',
  },
  {
    id: 'gl-core-05-bore-washing',
    canonicalTerm: 'Bore Washing',
    enEquivalents: ['Bore Washing', 'Cylinder Wall Wash', 'Over-Rich Fuel Wash'],
    faEquivalents: ['شست‌وشوی فیلم روغن دیواره سیلندر'],
    forbiddenVariants: ['خنک‌کاری ایمن با بنزین مایع زیر AFR 11'],
    category: 'general',
    definitionFa:
      'پدیده مخرب شسته شدن لایه محافظ روغن روی جداره سیلندر توسط بنزین مایع اضافی در حالت غنی افراطی (λ < 0.75 یا AFR زیر ۱۱.۰) که موجب افت سرعت شعله، دود سیاه و سایش شدید رینگ و پیستون می‌شود.',
    sourceChunkIds: ['seed:combustion-lesson-1'],
    targetVolumeId: 'vol-ref-01-engine-mechanics',
    targetChapterId: 'vol-ref-01-engine-mechanics-ch-4',
    targetVolumeLabelFa: 'جلد ۱: مکانیک موتور',
    targetChapterLabelFa: 'فصل ۴: معماری سیستم‌های سوخت‌رسانی و دینامیک سوخت',
  },
  {
    id: 'gl-core-06-lspi-super-knock',
    canonicalTerm: 'LSPI / Super-Knock',
    enEquivalents: ['LSPI', 'Low-Speed Pre-Ignition', 'Super-Knock'],
    faEquivalents: ['پیش‌احتراق دور پایین', 'ابرناک'],
    forbiddenVariants: [
      'ناک معمولی قابل کنترل با ریتارد جرقه',
      'مهار LSPI با ریتارد جرقه',
      'یکی دانستن ناک با پیش‌احتراق',
    ],
    category: 'general',
    definitionFa:
      'خودسوزی قطرات مخلوط روغن و بنزین پیش از جرقه شمع در دورهای پایین (<2500–3000 RPM) و بوست بالای موتورهای توربو با فشارهای بالای ۲۵۰ بار. ریتارد جرقه در مهار LSPI کاملاً بی‌اثر است و کنترل آن فقط با محدودسازی بوست/گشتاور دور پایین و مدیریت پاشش انجام می‌شود.',
    sourceChunkIds: ['seed:knock-lesson-2'],
    targetVolumeId: 'vol-ref-05-advanced-remap-winols',
    targetChapterId: 'ch-adv-03-knock-lspi-draper',
    targetVolumeLabelFa: 'جلد ۵: ریمپ پیشرفته و WinOLS',
    targetChapterLabelFa: 'فصل ۳: ناک، LSPI و فرمول دریپر',
  },
  {
    id: 'gl-core-07-thermal-boundary-layer',
    canonicalTerm: 'Thermal Boundary Layer',
    enEquivalents: ['Thermal Boundary Layer'],
    faEquivalents: ['لایه مرزی حرارتی'],
    forbiddenVariants: ['ضربه صرفاً مکانیکی بدون انتقال حرارت'],
    category: 'general',
    definitionFa:
      'لایه میکرومتری گاز راکد روی سطح آلومینیومی تاج پیستون و دیواره سیلندر که نقش عایق حرارتی در برابر دمای ۲۲۰۰°C شعله دارد؛ موج مافوق صوت ناک (۱۰۰۰–۲۰۰۰ m/s) این لایه را می‌تراشد و باعث ذوب نقطه‌ای و سندبلاست شدن پیستون می‌شود.',
    sourceChunkIds: ['seed:knock-lesson-2'],
    targetVolumeId: 'vol-ref-05-advanced-remap-winols',
    targetChapterId: 'ch-adv-03-knock-lspi-draper',
    targetVolumeLabelFa: 'جلد ۵: ریمپ پیشرفته و WinOLS',
    targetChapterLabelFa: 'فصل ۳: ناک، LSPI و فرمول دریپر',
  },
  {
    id: 'gl-core-08-draper-knock-frequency',
    canonicalTerm: 'Draper Knock Frequency',
    enEquivalents: ['Draper Knock Frequency', "Draper's Formula", 'Cylinder Acoustic Resonance'],
    faEquivalents: ['فرکانس تشدید ناک دریپر', 'فرمول دریپر'],
    forbiddenVariants: ['فرکانس ثابت ناک مستقل از قطر پیستون'],
    category: 'unit',
    definitionFa:
      'فرکانس تشدید آکوستیک موج ناک درون سیلندر بر پایه ریشه تابع بسل: f_knock = (α_{m,n} · c) / (π · B) که در آن α_{1,0} = 1.841، α_{2,0} = 3.054 و c = √(γRT) ≈ 900 m/s است (مثلاً ۶.۷ kHz برای EF7/TU5 و ۶.۳۵ kHz برای XU7).',
    sourceChunkIds: ['seed:knock-lesson-2'],
    targetVolumeId: 'vol-ref-05-advanced-remap-winols',
    targetChapterId: 'ch-adv-03-knock-lspi-draper',
    targetVolumeLabelFa: 'جلد ۵: ریمپ پیشرفته و WinOLS',
    targetChapterLabelFa: 'فصل ۳: ناک، LSPI و فرمول دریپر',
  },
  {
    id: 'gl-core-09-fast-retard-wkr',
    canonicalTerm: 'Fast Retard (wkr)',
    enEquivalents: ['Fast Retard', 'Dynamic Knock Retard', 'wkr'],
    faEquivalents: ['ریتارد لحظه‌ای ناک', 'حلقه واکنش سریع ناک'],
    forbiddenVariants: ['حافظه دائمی یادگیری اکتان EEPROM'],
    category: 'winols_map',
    definitionFa:
      'حلقه واکنش سریع کنترل ناک در ECUهای بوش (wkr) و زیمنس که بلافاصله پس از تشخیص ناک در هر سیلندر، جرقه را ۱.۵ تا ۳.۰ درجه عقب می‌کشد و پس از رفع ناک با الگوی دندانه‌اره‌ای (۰.۱–۰.۳ درجه/ثانیه) بازمی‌گرداند.',
    sourceChunkIds: ['seed:knock-lesson-2'],
    targetVolumeId: 'vol-ref-05-advanced-remap-winols',
    targetChapterId: 'ch-adv-03-knock-lspi-draper',
    targetVolumeLabelFa: 'جلد ۵: ریمپ پیشرفته و WinOLS',
    targetChapterLabelFa: 'فصل ۳: ناک، LSPI و فرمول دریپر',
  },
  {
    id: 'gl-core-10-adaptive-retard-wkra',
    canonicalTerm: 'Adaptive Retard (wkra)',
    enEquivalents: ['Adaptive Retard', 'Learned Knock Retard', 'wkra', 'Knock Adaptation Map'],
    faEquivalents: ['ریتارد تطبیقی ناک', 'حافظه بلندمدت یادگیری ناک'],
    forbiddenVariants: ['ریتارد موقت تک‌سیکل بدون حافظه'],
    category: 'winols_map',
    definitionFa:
      'حافظه یادگیری بلندمدت کنترل ناک (wkra) در ماتریس RPM/Load که در صورت تداوم ریتارد لحظه‌ای، کاهش آوانس را در RAM پشتیبان‌دار/EEPROM ذخیره می‌کند تا ECU پیش از بروز ناک بعدی جرقه را پیشگیرانه عقب نگه دارد.',
    sourceChunkIds: ['seed:knock-lesson-2'],
    targetVolumeId: 'vol-ref-05-advanced-remap-winols',
    targetChapterId: 'ch-adv-03-knock-lspi-draper',
    targetVolumeLabelFa: 'جلد ۵: ریمپ پیشرفته و WinOLS',
    targetChapterLabelFa: 'فصل ۳: ناک، LSPI و فرمول دریپر',
  },
  {
    id: 'gl-core-11-false-phantom-knock',
    canonicalTerm: 'False / Phantom Knock',
    enEquivalents: ['False Knock', 'Phantom Knock', 'Mechanical Noise Knock'],
    faEquivalents: ['ناک کاذب مکانیکی', 'ناک فانتوم'],
    forbiddenVariants: ['خاموش کردن سنسور ناک برای رفع صدای مکانیکی'],
    category: 'general',
    definitionFa:
      'ارتعاش مکانیکی غیر احتراقی در فرکانس ناک (مانند گشتاور اشتباه پیچ سنسور بالای ۲۰ Nm، برخورد هدرز/اگزوز یا نویز کوئل) که با کم کردن ۴ درجه جرقه یا افزایش اکتان قطع نمی‌شود و هرگز نباید با Knock Off پنهان شود.',
    sourceChunkIds: ['seed:knock-lesson-2'],
    targetVolumeId: 'vol-ref-05-advanced-remap-winols',
    targetChapterId: 'ch-adv-03-knock-lspi-draper',
    targetVolumeLabelFa: 'جلد ۵: ریمپ پیشرفته و WinOLS',
    targetChapterLabelFa: 'فصل ۳: ناک، LSPI و فرمول دریپر',
  },
  {
    id: 'gl-core-12-egt',
    canonicalTerm: 'EGT',
    enEquivalents: ['EGT', 'Exhaust Gas Temperature'],
    faEquivalents: ['دمای گازهای اگزوز'],
    forbiddenVariants: ['دمای آب رادیاتور ECT'],
    category: 'unit',
    definitionFa:
      'دمای گازهای خروجی اگزوز (مدل‌سازی‌شده یا اندازه‌گیری‌شده)؛ معیار اصلی حفاظت حرارتی سوپاپ دود (۸۵۰°C)، کاتالیزور سه‌گانه (۹۰۰–۹۵۰°C) و پره توربین Inconel 713c (سقف ۹۵۰°C و خطر ذوب بالای ۱۰۵۰°C).',
    sourceChunkIds: ['seed:egt-lesson-3'],
    targetVolumeId: 'vol-ref-05-advanced-remap-winols',
    targetChapterId: 'ch-adv-04-egt-bts-heatsoak',
    targetVolumeLabelFa: 'جلد ۵: ریمپ پیشرفته و WinOLS',
    targetChapterLabelFa: 'فصل ۴: ترمودینامیک EGT و BTS',
  },
  {
    id: 'gl-core-13-bts-kflbts',
    canonicalTerm: 'BTS / KFLBTS',
    enEquivalents: ['BTS', 'KFLBTS', 'KFzwbts', 'Component Protection', 'Bauteilschutz'],
    faEquivalents: ['حفاظت حرارتی قطعات', 'جدول لاندای حفاظت قطعات'],
    forbiddenVariants: ['حذف کامل جداول حفاظت حرارتی در موتور توربو'],
    category: 'winols_map',
    definitionFa:
      'استراتژی حفاظت حرارتی قطعات در ECUهای بوش که با عبور مدل EGT از آستانه (~۸۵۰–۹۰۰°C)، همزمان سوخت را از طریق KFLBTS غنی (λ = 0.75–0.82)، جرقه را با KFzwbts محدود و بوست را کنترل می‌کند.',
    sourceChunkIds: ['seed:egt-lesson-3'],
    targetVolumeId: 'vol-ref-05-advanced-remap-winols',
    targetChapterId: 'ch-adv-04-egt-bts-heatsoak',
    targetVolumeLabelFa: 'جلد ۵: ریمپ پیشرفته و WinOLS',
    targetChapterLabelFa: 'فصل ۴: ترمودینامیک EGT و BTS',
  },
  {
    id: 'gl-core-14-lamfa',
    canonicalTerm: 'LAMFA',
    enEquivalents: ['LAMFA', "Driver's Wish Lambda"],
    faEquivalents: ['جدول لاندای درخواست راننده'],
    forbiddenVariants: ['جدول دمای اگزوز EGT'],
    category: 'winols_map',
    definitionFa:
      'جدول لاندای هدف بر اساس دور موتور و گشتاور درخواستی راننده در معماری بوش ME7/ME17 که در کالیبراسیون فابریک یورو ۵/۶ اغلب روی λ = 1.0 قفل است و در ریمپ مهندسی برای غنی‌سازی آنی و خطی WOT کالیبره می‌شود.',
    sourceChunkIds: ['seed:combustion-lesson-1'],
    targetVolumeId: 'vol-ref-05-advanced-remap-winols',
    targetChapterId: 'vol-ref-05-advanced-remap-winols-ch-2',
    targetVolumeLabelFa: 'جلد ۵: ریمپ پیشرفته و WinOLS',
    targetChapterLabelFa: 'فصل ۱۷: کالیبراسیون سوخت و جداول LAMFA',
  },
  {
    id: 'gl-core-15-heat-soak',
    canonicalTerm: 'Heat Soak',
    enEquivalents: ['Heat Soak', 'Soak Heat', 'Thermal Saturation'],
    faEquivalents: ['انباشت حرارتی محیط', 'اشباع گرمایی اینترکولر و منیفولد'],
    forbiddenVariants: ['صفر کردن جداول اصلاح دمایی IAT/ECT'],
    category: 'general',
    definitionFa:
      'افزایش تدریجی دمای هوای ورودی (IAT تا ۵۰–۶۰°C) و دمای آب (ECT تا ۱۰۵°C) در تست‌های متوالی داینو که موجب مداخله جداول اصلاح دمایی ECU، ریتارد آوانس جرقه (۱–۲ درجه به ازای هر ۱۰°C بالای ۳۵°C) و افت توان تکراری می‌شود.',
    sourceChunkIds: ['seed:egt-lesson-3'],
    targetVolumeId: 'vol-ref-05-advanced-remap-winols',
    targetChapterId: 'ch-adv-04-egt-bts-heatsoak',
    targetVolumeLabelFa: 'جلد ۵: ریمپ پیشرفته و WinOLS',
    targetChapterLabelFa: 'فصل ۴: ترمودینامیک EGT و BTS',
  },
  {
    id: 'gl-core-16-k-line',
    canonicalTerm: 'K-Line (ISO 9141/14230)',
    enEquivalents: ['K-Line', 'ISO 9141', 'ISO 14230', 'KWP2000', 'Single-Wire UART'],
    faEquivalents: ['خط ارتباطی K-Line', 'پروتکل سریال تک‌سیمه دیاگ'],
    forbiddenVariants: [
      'توپولوژی سیم‌کشی P2P به جای پروتکل K-Line',
      'معادل‌سازی K-Line با سیم‌کشی نقطه‌به‌نقطه',
    ],
    category: 'general',
    definitionFa:
      'پروتکل ارتباطی سریال تک‌سیمه نیمه‌دوطرفه (Half-Duplex UART) مبتنی بر استانداردهای ISO 9141 و ISO 14230 با سطوح ولتاژ ۰ و ۱۲ ولت و سرعت معمول 10.4 kbps که قابلیت اتصال آدرس‌دهی‌شده چند نود/ایسیو روی یک خط (پین ۷ OBD-II) را دارد.',
    sourceChunkIds: ['seed:network-kline-p2p'],
    targetVolumeId: 'vol-ref-02-electrical-multiplex',
    targetChapterId: 'ch-net-03-kline-vs-p2p',
    targetVolumeLabelFa: 'جلد ۲: برق و مالتی‌پلکس',
    targetChapterLabelFa: 'فصل ۳: K-Line در برابر P2P',
  },
  {
    id: 'gl-core-17-p2p',
    canonicalTerm: 'Point-to-Point (P2P)',
    enEquivalents: ['Point-to-Point', 'P2P Wiring', 'Direct Dedicated Wiring Topology'],
    faEquivalents: ['سیم‌کشی نقطه‌به‌نقطه', 'توپولوژی اتصال مستقیم P2P'],
    forbiddenVariants: [
      'پروتکل ارتباطی P2P معادل K-Line',
      'باس اشتراکی دارای داوری پیام',
    ],
    category: 'general',
    definitionFa:
      'توپولوژی سخت‌افزاری و معماری سیم‌کشی اختصاصی که دو گره (مثل سنسور/عملگر و کنترلر) را بدون اشتراک‌گذاری مسیر و بدون نیاز به داوری (Arbitration) مستقیم به هم وصل می‌کند؛ در حالی که K-Line یک پروتکل نرم‌افزاری/ولتاژی است که می‌تواند روی بستر اشتراکی یا P2P اجرا شود.',
    sourceChunkIds: ['seed:network-kline-p2p'],
    targetVolumeId: 'vol-ref-02-electrical-multiplex',
    targetChapterId: 'ch-net-03-kline-vs-p2p',
    targetVolumeLabelFa: 'جلد ۲: برق و مالتی‌پلکس',
    targetChapterLabelFa: 'فصل ۳: K-Line در برابر P2P',
  },
];

/**
 * Deterministically sorted (by `id`) canonical seed glossary.
 * Guarantees byte-identical prompt-caching `prefixHash` across all runs.
 */
export const CORE_COMBUSTION_KNOCK_NETWORK_GLOSSARY: readonly CoreEncyclopediaGlossarySeedEntry[] =
  Object.freeze(
    [...RAW_SEED_ENTRIES].sort((a, b) => a.id.localeCompare(b.id))
  );

/**
 * Projects seed entries into clean `GlossaryTermEntry` records for Harness `LivingGlossary`.
 */
export function buildCoreCombustionGlossaryHarnessEntries(): GlossaryTermEntry[] {
  return CORE_COMBUSTION_KNOCK_NETWORK_GLOSSARY.map((e) => ({
    id: e.id,
    canonicalTerm: e.canonicalTerm,
    enEquivalents: [...e.enEquivalents],
    faEquivalents: [...e.faEquivalents],
    forbiddenVariants: [...e.forbiddenVariants],
    category: e.category as GlossaryTermCategory,
    definitionFa: e.definitionFa,
    sourceChunkIds: [...e.sourceChunkIds],
  }));
}
