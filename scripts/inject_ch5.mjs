import fs from 'node:fs';
import path from 'node:path';

const file = path.resolve(process.cwd(), 'src/lib/masterEncyclopedia/vol1Chapters1To5.ts');
let content = fs.readFileSync(file, 'utf8');

const startMarker = "    // =========================================================================\n    // CHAPTER 5 (Session 6): Forced Induction, PCV, EVAP, GPF & 3-Way Catalyst\n    // =========================================================================\n    {";
const startIndex = content.indexOf(startMarker);
if (startIndex === -1) {
  console.error("Could not find start marker for Chapter 5");
  process.exit(1);
}

const endMarker = "      `;\n    },\n  ];\n}";
const endIndex = content.lastIndexOf("    },\n  ];\n}");
if (endIndex === -1) {
  console.error("Could not find end marker for Chapter 5");
  process.exit(1);
}

console.log("Found Chapter 5 chunk from index", startIndex, "to", endIndex);

const mdContent = fs.readFileSync('scripts/ch5_content.md', 'utf8');

// Read the figure assets definition from scripts/apply_vol1_ch5.mjs
const figureAssets = [
  {
    id: 'vol1-fig-07-turbo-intercooler',
    src: '/assets/encyclopedia/vol1/vol1_fig07_turbo_intercooler.jpg',
    altFa: 'نمای واقعی محفظه موتور پیشرانه توربوشارژ مدرن شامل اینترکولر آب-به-هوا، مخزن خنک‌کننده مجزا و مسیر هوای فشرده',
    captionFa: 'شکل ۵-۱: نمای واقعی پیشرانه توربوشارژ پاشش مستقیم (TGDI) با مبدل اینترکولر مرکزی و مسیر هوای متراکم',
    figureCode: 'شکل ۵-۱',
    aspectRatio: '16:9',
    connectionFa: 'این تصویر جایگاه واقعی سیستم پرخوران، مسیر لوله‌کشی هوای فشرده، اینترکولر و اجزای پرفشار موتورهای TGDI مدرن را نمایش می‌دهد.',
    inspectionGuideFa: 'مسیر لوله هوای متراکم‌شدۀ ورودی به هسته آلومینیومی اینترکولر مرکزی و سپس منیفولد هوا را ردیابی کنید؛ کوتاه‌بودن این مسیر در کاهش تأخیر توربو (Turbo Lag) نقش کلیدی دارد.'
  },
  {
    id: 'vol1-ch5-gen-01',
    src: '/assets/encyclopedia/vol1/generated/vol1_ch5_gen_01.png',
    altFa: 'مدار کامل جریان هوا و اگزوز در موتور توربوشارژر شامل فیلتر، کمپرسور، اینترکولر، دریچه گاز، سیلندر، توربین و وست‌گیت',
    captionFa: 'شکل ۵-۲: مدار کامل جریان هوا و گازهای اگزوز در پیشرانه توربوشارژر مدرن؛ فیلتر هوا، کمپرسور سرد، اینترکولر، دریچه گاز، سیلندر، منیفولد دود، توربین داغ، مدار وست‌گیت و شیر بازگردانی بوست (DV)',
    figureCode: 'شکل ۵-۲',
    aspectRatio: '16:9',
    connectionFa: 'این دیاگرام فنی پیوستگی مسیر مکش، تراکم، احتراق، انبساط در توربین و مدار تخلیه بوست را به‌صورت یکپارچه تفهیم می‌کند.',
    inspectionGuideFa: 'مسیر فلش‌های آبی هوای خنک متراکم‌شده و فلش‌های نارنجی گازهای پرفشار داغ ورودی به توربین را بررسی و نحوه انشعاب لوله بای‌پاس وست‌گیت را تحلیل کنید.'
  },
  {
    id: 'vol1-ch5-web-01',
    src: '/assets/encyclopedia/vol1/web/vol1_ch5_web_01.jpg',
    altFa: 'برش فنی واقعی توربوشارژر صنعتی شامل پره‌های توربین، پره‌های کمپرسور و هسته مرکزی کارتریج',
    captionFa: 'شکل ۵-۳: برش فنی واقعی توربوشارژر؛ پوسته داغ توربین اینکونل، پوسته سرد کمپرسور آلومینیومی، کارتریج مرکزی CHRA و مسیر روان‌کاری هیدرودینامیک',
    figureCode: 'شکل ۵-۳',
    aspectRatio: '4:3',
    connectionFa: 'نمایش مقطعی اجزای درونی توربوشارژر و ضخامت دیواره‌های پوسته داغ چدنی در مقایسه با پوسته سبک کمپرسور.',
    inspectionGuideFa: 'شکاف ظریف تلرانس هوایی میان لبه پره‌های کمپرسور و هوزینگ آلومینیومی را ارزیابی کنید؛ هرگونه لقی شفت باعث برخورد پره به بدنه در دورهای بالا می‌شود.'
  },
  {
    id: 'vol1-ch5-web-02',
    src: '/assets/encyclopedia/vol1/web/vol1_ch5_web_02.jpg',
    altFa: 'نمای نزدیک چرخ پره توربین داغ ساخته شده از آلیاژ اینکونل ضدحرارت',
    captionFa: 'شکل ۵-۴: نمای نزدیک پره توربین داغ توربوشارژر Garrett GT30 ساخته‌شده از سوپرآلیاژ اینکونل مقاوم در برابر دمای اگزوز تا ۱۰۰۰ درجه سانتی‌گراد',
    figureCode: 'شکل ۵-۴',
    aspectRatio: '16:9',
    connectionFa: 'این تصویر متالورژی سوپرآلیاژ پایه نیکل پره توربین را برای تحمل تنش‌های شدید حرارتی و سانتریفیوژ در دورهای فراتر از ۱۵۰ هزار دور بر دقیقه نشان می‌دهد.',
    inspectionGuideFa: 'شعاع خمش تیغه‌های توربین و رنگ اکسیداسیون سطحی فلز را بررسی کنید؛ سوختگی یا لبه‌پریدگی پره نشان‌دهنده دمای بیش از حد EGT ناشی از ریتارد افراطی است.'
  },
  {
    id: 'vol1-ch5-web-03',
    src: '/assets/encyclopedia/vol1/web/vol1_ch5_web_03.jpg',
    altFa: 'کارتریج مرکزی CHRA و شفت متصل‌کننده توربین و کمپرسور به همراه پورت‌های روغن و آب',
    captionFa: 'شکل ۵-۵: کارتریج مرکزی CHRA و هوزینگ توربوشارژر؛ پورت‌های روغن‌رسانی و آب‌خنک به همراه شفت و یاتاقان‌های شناور ضدحرارت',
    figureCode: 'شکل ۵-۵',
    aspectRatio: '4:3',
    connectionFa: 'کالبدشکافی هسته چرخشی توربوشارژر و مجاری ورودی و تخلیه ثقلی روغن موتور.',
    inspectionGuideFa: 'پورت بزرگ زیرین کارتریج را شناسایی کنید؛ این لوله تخلیه ثقلی روغن است که شیب آن باید کاملاً رو به پایین باشد تا مانع از پس‌زدن روغن شود.'
  },
  {
    id: 'vol1-ch5-gen-02',
    src: '/assets/encyclopedia/vol1/generated/vol1_ch5_gen_02.png',
    altFa: 'نمودار کامل نقشه کمپرسور توربوشارژر با مرزهای سرج، چوک، خطوط دور و جزایر راندمان',
    captionFa: 'شکل ۵-۶: نمودار کامل نقشه کمپرسور (Compressor Map)؛ مرز ناپایداری سرج (Surge Line)، مرز خفگی صوتی (Choke Line)، جزایر راندمان متراکم (Efficiency Islands) و خطوط دور دوران شفت',
    figureCode: 'شکل ۵-۶',
    aspectRatio: '16:9',
    connectionFa: 'ابزار اساسی مهندسی تطبیق حجم هوای مورد نیاز موتور با ظرفیت دبی و نسبت فشار کمپرسور توربوشارژر.',
    inspectionGuideFa: 'خط قرمز سمت چپ (سرج) و خط آبی سمت راست (چوک) را مشخص کنید؛ جزیره مرکزی ۷۸ درصد راندمان خنک‌ترین دمای هوای متراکم را فراهم می‌آورد.'
  },
  {
    id: 'vol1-ch5-web-04',
    src: '/assets/encyclopedia/vol1/web/vol1_ch5_web_04.jpg',
    altFa: 'توربوشارژر مجهز به وست‌گیت داخلی و میله عملگر پنوماتیک',
    captionFa: 'شکل ۵-۷: توربوشارژر با وست‌گیت داخلی (Internal Wastegate)؛ دریچه پولکی تخلیه اگزوز درون پوسته توربین و میله اتصال به عملگر پنوماتیک',
    figureCode: 'شکل ۵-۷',
    aspectRatio: '4:3',
    connectionFa: 'نمایش مکانیزم ارزان و فابریک کنترل بوست از طریق کنارگذر کردن بخشی از گازهای اگزوز به دور چرخ توربین.',
    inspectionGuideFa: 'دریچه پولکی نشیمنگاه وست‌گیت و میله رزوه تنظیم طول کورس عملگر (Actuator Arm) را جهت بررسی پیش‌بار فنر بررسی کنید.'
  },
  {
    id: 'vol1-ch5-web-05',
    src: '/assets/encyclopedia/vol1/web/vol1_ch5_web_05.jpg',
    altFa: 'وست‌گیت خارجی مسابقه‌ای دوپورت با محفظه فنر و دیافراگم جداگانه',
    captionFa: 'شکل ۵-۸: وست‌گیت خارجی مسابقه‌ای دوپورت (Dual-Port External Wastegate)؛ محفظه فنر و دیافراگم جداگانه جهت پایداری سقف بوست در دبی‌های سنگین',
    figureCode: 'شکل ۵-۸',
    aspectRatio: '4:3',
    connectionFa: 'ساختار پیشرفته کنترل فشار بوست در توان‌های بالا جهت جلوگیری از پدیده خزش بوست (Boost Creep).',
    inspectionGuideFa: 'پورت ورودی گاز از هدرز و پورت خروجی مجزا به اگزوز را مشاهده کنید؛ سطح نشیمنگاه سوپاپ وست‌گیت خارجی بسیار بزرگ‌تر از وست‌گیت داخلی است.'
  },
  {
    id: 'vol1-ch5-web-06',
    src: '/assets/encyclopedia/vol1/web/vol1_ch5_web_06.jpg',
    altFa: 'شیر برقی کنترل بوست چندپورت الکترومغناطیسی تحت فرمان PWM ایسیو',
    captionFa: 'شکل ۵-۹: شیر برقی کنترل بوست (BCS / N75 Solenoid)؛ مدولاسیون عرض پالس (PWM) از ایسیو برای کنترل دقیق فشار تحریک وست‌گیت',
    figureCode: 'شکل ۵-۹',
    aspectRatio: '4:3',
    connectionFa: 'واسط کنترلی الکترونیکی بین حافظه ایسیو و نیروی پنوماتیک مکانیکی عملگر وست‌گیت.',
    inspectionGuideFa: 'پورت متصل به فشار خروجی کمپرسور، پورت ارسالی به عملگر و پورت تخلیه به ورودی فیلتر را برای ردیابی مدار نیوماتیک تطبیق دهید.'
  },
  {
    id: 'vol1-ch5-gen-03',
    src: '/assets/encyclopedia/vol1/generated/vol1_ch5_gen_03.png',
    altFa: 'تحلیل تطبیقی عملکرد وست‌گیت باز و بسته و مدار تخلیه شیر Diverter در برابر Blow-off valve',
    captionFa: 'شکل ۵-۱۰: تحلیل تطبیقی عملکرد وست‌گیت و تخلیه فشار؛ مقایسه وضعیت باز/بسته وست‌گیت داخلی و خارجی تحت فرمان N75، و تفکیک عملکرد بازگردانی شیر Diverter در برابر تخلیه آزاد Blow-Off Valve',
    figureCode: 'شکل ۵-۱۰',
    aspectRatio: '16:9',
    connectionFa: 'تفکیک جامع مکانیکی دو مدار حیاتی ایمنی پرخوران: مدار وست‌گیت اگزوز و مدار تخلیه ضربه فشار کمپرسور.',
    inspectionGuideFa: 'در بخش پایینی تصویر، تفاوت کلیدی بازگشت هوای متراکم به پشت سنسور MAF در شیر DV را با تخلیه آزاد به هوای محیط در شیر BOV مقایسه کنید.'
  },
  {
    id: 'vol1-ch5-web-07',
    src: '/assets/encyclopedia/vol1/web/vol1_ch5_web_07.jpg',
    altFa: 'شیر بازگردانی فشار بوست پیستونی مسابقه‌ای با اتصالات شیلنگ خلأ منیفولد',
    captionFa: 'شکل ۵-۱۱: شیر بازگردانی فشار بوست (Diverter Valve / Recirculation Valve)؛ هدایت مجدد هوای فشرده به ورودی کمپرسور هنگام رهاکردن ناگهانی گاز',
    figureCode: 'شکل ۵-۱۱',
    aspectRatio: '4:3',
    connectionFa: 'حفاظت هیدرولیکی از پره‌های چرخ کمپرسور در برابر ضربه امواج بازگشتی فشار هنگام بسته‌شدن پروانه گاز.',
    inspectionGuideFa: 'پیستون لغزان داخلی و پورت فرعی باریک متصل به خلأ منیفولد هوا در بالای شیر را بازرسی کنید.'
  },
  {
    id: 'vol1-ch5-web-08',
    src: '/assets/encyclopedia/vol1/web/vol1_ch5_web_08.jpg',
    altFa: 'هوزینگ توربین دوقلو توئین‌اسکرول با دو ورودی مجزای پالس گازهای اگزوز',
    captionFa: 'شکل ۵-۱۲: پوسته توربین دوقلو (Twin-Scroll) در پیشرانه TGDI؛ تفکیک کانال‌های پالس تخلیه سیلندرهای ۱-۴ و ۲-۳ جهت کاهش تأخیر بوست',
    figureCode: 'شکل ۵-۱۲',
    aspectRatio: '4:3',
    connectionFa: 'مهندسی حفظ انرژی جنبشی پالس‌های تخلیه سوپاپ دود و حذف تداخل گازهای خروجی سیلندرها.',
    inspectionGuideFa: 'دیواره تیغه‌ای حائل میانی در دهانه فلنج ورودی پوسته توربین را به دقت رصد کنید؛ هر مجرا پالس‌های دو سیلندر غیرمتوالی را مستقیماً به پره‌ها می‌رساند.'
  },
  {
    id: 'vol1-ch5-web-09',
    src: '/assets/encyclopedia/vol1/web/vol1_ch5_web_09.jpg',
    altFa: 'برش توربوشارژر پورشه با پره‌های متغیر راهنمای جریان دود دور توربین',
    captionFa: 'شکل ۵-۱۳: برش توربوشارژر با پره‌های راهنمای متغیر (VGT / VNT)؛ تنظیم زاویه حمله گازهای اگزوز جهت بوست سریع در دور پایین بدون خفگی دور بالا',
    figureCode: 'شکل ۵-۱۳',
    aspectRatio: '4:3',
    connectionFa: 'تغییر دینامیک نسبت سطح به مساحت مقطع توربین ($A/R$) در لحظات مختلف شتاب‌گیری خودرو.',
    inspectionGuideFa: 'مکانیزم چرخ‌دنده‌ای حلقوی که زاویه تمام پره‌های کوچک دور محیط توربین را به صورت هماهنگ تغییر می‌دهد ردیابی کنید.'
  },
  {
    id: 'vol1-ch5-web-10',
    src: '/assets/encyclopedia/vol1/web/vol1_ch5_web_10.jpg',
    altFa: 'برش واقعی پروانه و چرخ‌دنده‌های افزایش دور سوپرشارژر مکانیکی سانتریفیوژ پیشرفته',
    captionFa: 'شکل ۵-۱۴: برش واقعی پروانه و چرخ‌دنده‌های افزایش دور سوپرشارژر مکانیکی سانتریفیوژ پیشرفته؛ اتصال مکانیکی مستقیم به میل‌لنگ بدون تأخیر اسپول',
    figureCode: 'شکل ۵-۱۴',
    aspectRatio: '4:3',
    connectionFa: 'مقایسه ساختاری پرخوران مکانیکی متصل به میل‌لنگ با پرخوران‌های توربینی متکی بر انرژی اگزوز.',
    inspectionGuideFa: 'مجموعه چرخ‌دنده‌های اپی‌سیکلیک سیاره‌ای را که دور پولی میل‌لنگ را تا ۱۰ برابر افزایش می‌دهند مشاهده کنید.'
  },
  {
    id: 'vol1-ch5-gen-04',
    src: '/assets/encyclopedia/vol1/generated/vol1_ch5_gen_04.png',
    altFa: 'معماری یکپارچه تهویه کارتر، اویل کچ‌کن، EGR و کاتالیزور سه‌راهه همراه با نمودار سیگنال سنسورهای اکسیژن',
    captionFa: 'شکل ۵-۱۵: معماری یکپارچه تهویه کارتر و کنترل آلایندگی؛ اویل‌سپراتور فابریک درب سوپاپ، اویل کچ‌کن، شیر EGR و کاتالیزور سه‌راهه همراه با شکل‌موج‌های تشخیصی سنسور اکسیژن (سلامت OSC، خطای P0420 و نشتی اگزوز)',
    figureCode: 'شکل ۵-۱۵',
    aspectRatio: '16:9',
    connectionFa: 'نقشه راهبردی جامع اجزای کنترل آلودگی و سلامت احتراق در موتورهای مدرن و پروتکل تفسیر اسیلوگرام سنسور اکسیژن.',
    inspectionGuideFa: 'سه نمودار ولتاژ پایین سمت راست را تطبیق دهید: خط صاف سبز نشان‌دهنده کاتالیزور سالم، موج آبی هم‌فاز نشان‌دهنده مرگ کاتالیزور و خط قرمز افتاده نشان‌دهنده نشتی اگزوز است.'
  },
  {
    id: 'vol1-ch5-web-11',
    src: '/assets/encyclopedia/vol1/web/vol1_ch5_web_11.jpg',
    altFa: 'مدار تهویه کارتر و اتصالات بخار روغن درب سوپاپ به منیفولد هوا',
    captionFa: 'شکل ۵-۱۶: مدار تهویه کارتر و مسیرهای درونی اویل‌سپراتور فابریک درب سوپاپ؛ تفکیک فیزیکی قطرات روغن کارتر از بخار بلوبای پیش از منیفولد هوا',
    figureCode: 'شکل ۵-۱۶',
    aspectRatio: '4:3',
    connectionFa: 'تشریح مسیر مکش گازهای محفظه لنگ به سمت محفظه احتراق و نقش حیاتی کانال‌های جداسازی مه روغن.',
    inspectionGuideFa: 'محل قرارگیری شیلنگ مکش خلأ از درب سوپاپ به ورودی منیفولد هوا و سوپاپ یک‌طرفه خطی را بررسی کنید.'
  },
  {
    id: 'vol1-ch5-web-12',
    src: '/assets/encyclopedia/vol1/web/vol1_ch5_web_12.jpg',
    altFa: 'سوپاپ یک‌طرفه تهویه محفظه میل‌لنگ PCV با فنر کالیبره و ساچمه آب‌بند',
    captionFa: 'شکل ۵-۱۷: سوپاپ یک‌طرفه تهویه محفظه میل‌لنگ (PCV Valve) و خطوط مکش خلأ؛ جلوگیری از تشکیل لجن اسیدی و کنترل نشتی روغن از کاسه‌نمدها',
    figureCode: 'شکل ۵-۱۷',
    aspectRatio: '4:3',
    connectionFa: 'کنترل دبی عبور بخارات متناسب با میزان خلأ منیفولد در رژیم‌های مختلف دور درجا و تخته‌گاز.',
    inspectionGuideFa: 'جهت فلش جریان روی بدنه سوپاپ PCV را بررسی کنید؛ در حالت بوست مثبت، این سوپاپ باید ۱۰۰ درصد بسته شود تا فشار بوست به کارتر پس نزند.'
  },
  {
    id: 'vol1-ch5-web-13',
    src: '/assets/encyclopedia/vol1/web/vol1_ch5_web_13.jpg',
    altFa: 'شیر بازگردانی گاز اگزوز با رسوب شدید دوده کربنی و گرفتگی کانال عبور گاز',
    captionFa: 'شکل ۵-۱۸: شیر بازگردانی گاز اگزوز (EGR) و انسداد شدید کربنی مجرای ورودی ناشی از چسبیدن دوده اگزوز به مه روغن سیستم بخارات کارتر',
    figureCode: 'شکل ۵-۱۸',
    aspectRatio: '4:3',
    connectionFa: 'شاهد تجربی کارگاهی از آسیب رسوب دوده و مسدود شدن مجاری بازگردانی اگزوز بر کارکرد موتور.',
    inspectionGuideFa: 'قطر دهانه مسدودشده با لایه قیرمانند کربن را مشاهده کنید که چگونه مانع از نشست کامل پولکی شیر EGR و بروز نشتی دائمی اگزوز به منیفولد می‌شود.'
  },
  {
    id: 'vol1-ch5-web-14',
    src: '/assets/encyclopedia/vol1/web/vol1_ch5_web_14.jpg',
    altFa: 'مخزن قوطی کنیستر حاوی زغال فعال در مدار سوخت‌رسانی جهت جذب بخارات باک',
    captionFa: 'شکل ۵-۱۹: مخزن کنیستر کربن فعال (EVAP Canister) و شیر برقی تخلیه بخارات باک سوخت جهت کنترل آلودگی هیدروکربنی تبخیری',
    figureCode: 'شکل ۵-۱۹',
    aspectRatio: '4:3',
    connectionFa: 'جذب هیدروکربن‌های نسوخته فرار بنزین در زمان خاموش بودن خودرو و آزادسازی مجدد آن‌ها در دورهای بالاتر.',
    inspectionGuideFa: 'سه لوله ورودی از باک، خروجی به شیر برقی منیفولد و لوله تهویه اتمسفر را ردیابی کنید.'
  },
  {
    id: 'vol1-ch5-web-15',
    src: '/assets/encyclopedia/vol1/web/vol1_ch5_web_15.jpg',
    altFa: 'برش مقطعی کاتالیزور سرامیکی لانه‌زنبوری با ساختار مونوایت کوردیریتی',
    captionFa: 'شکل ۵-۲۰: برش مقطعی شبکه لانه‌زنبوری سرامیکی کاتالیزور سه‌راهه (TWC)؛ کانال‌های میکروسکوپی واش‌کوت حاوی اکسید سریم (OSC) و فلزات گران‌بها',
    figureCode: 'شکل ۵-۲۰',
    aspectRatio: '16:9',
    connectionFa: 'فراهم آوردن مساحت تماس فوق‌العاده بزرگ (معادل چندین زمین فوتبال) در حجم کوچک برای انجام واکنش‌های سریع کاتالیستی.',
    inspectionGuideFa: 'نظم هندسی شبکه کانال‌های مربعی سرامیک را بررسی کنید؛ ذوب‌شدن این کانال‌ها مقاومت خروج دود (Backpressure) را به شدت بالا می‌برد.'
  },
  {
    id: 'vol1-ch5-web-16',
    src: '/assets/encyclopedia/vol1/web/vol1_ch5_web_16.jpg',
    altFa: 'نمودار زنده ولتاژ خروجی سنسور اکسیژن روی دستگاه عیب‌یاب دیاگ خودرو',
    captionFa: 'شکل ۵-۲۱: نمودار ولتاژ خروجی زنده سنسور اکسیژن روی صفحه دستگاه عیب‌یاب؛ نوسان سریع سنسور بالادستی در پنجره استوکیومتری حول لامبدا ۱.۰۰',
    figureCode: 'شکل ۵-۲۱',
    aspectRatio: '9:16',
    connectionFa: 'مانیتورینگ ریل‌تایم نوسان ولتاژ سنسور اکسیژن زیرکونیایی بین ۰.۱ ولت (فقیر) و ۰.۸۵ ولت (غنی) برای تنظیم فیدبک سوخت حلقه بسته.',
    inspectionGuideFa: 'فرکانس سوئیچینگ سنسور را بسنجید؛ سنسور سالم در هر ثانیه حداقل ۱ تا ۲ مرتبه بین فاز غنی و فقیر نوسان می‌کند.'
  }
];

const crossReferences = [
  {
    targetVolumeId: 'vol-ref-01-engine-mechanics',
    targetChapterId: 'vol-ref-01-engine-mechanics-ch-6',
    labelFa: 'جلد ۱ · فصل ۶: مدیریت حرارتی، اینترکولر و دمای EGT',
    relationFa: '↗ اثر فشرده‌سازی هوا در کمپرسور بر دمای هوای ورودی و حفاظت حرارتی پره توربین (Inconel)'
  },
  {
    targetVolumeId: 'vol-master-10-remap-tuning-winols',
    targetChapterId: 'vol10_l20',
    labelFa: 'جلد ۱۰ · درس ۲۰: کالیبراسیون توربو/TGDI و پرونده ذوب توربو دنا',
    relationFa: '↗ مطالعه موردی کلینیکی تخریب توربین بر اثر ریتارد افراطی و خطای کالیبراسیون EGT/AFR در جلد ۱۰'
  },
  {
    targetVolumeId: 'vol-ref-05-advanced-remap-winols',
    targetChapterId: 'ch-adv-04-egt-bts-heatsoak',
    labelFa: 'جلد ۵ · فصل ۲۰: مدل ریاضی EGT و حفاظت قطعات BTS',
    relationFa: '↗ پیوند ترمودینامیک دمای گازهای خروجی توربوشارژر به جداول حفاظتی BTS در جلد ۵'
  }
];

// Construct new chapter object string
const newChapterCode = `    // =========================================================================
    // CHAPTER 5 (Session 6): Forced Induction, PCV, EVAP, GPF & 3-Way Catalyst
    // =========================================================================
    {
      chapterId: 'vol-ref-01-engine-mechanics-ch-5',
      orderIndex: 5,
      pedagogicalRank: 5,
      title: 'سامانه پرخوران توربو و سوپرشارژر، نقشه کمپرسور، PCV، EVAP، GPF و فیزیک کاتالیزور',
      shortSummary:
        'کالبدشکافی توربوشارژر و تفکیک فشار مطلق از گیج، خواندن نقشه کمپرسور (Surge، Choke، جزایر راندمان و Pressure Ratio)، وست‌گیت، BCS، BOV در برابر Diverter Valve، Twin-Scroll و VGT در برابر سوپرشارژر، PCV و Oil Catch Can، EGR، EVAP، GPF و کاتالیزور سه‌راهه با مکانیزم OSC.',
      canonicalEntityId: 'MECH:FORCED_INDUCTION_EMISSIONS',
      sourceFileName: 'Vol01_Ch05_Turbo_CompressorMap_Emissions.md',
      sourceOriginIds: ['ch-remap-09', 'vol10_l20', 'vol-ref-01-engine-mechanics-ch-3'],
      canonicalAnchors: [
        'vol1-ch5-advance-organizer',
        'vol1-ch5-turbo-abs-gauge',
        'vol1-ch5-compressor-map',
        'vol1-ch5-wastegate-bov-dv',
        'vol1-ch5-pcv-evap-twc-osc',
        'vol1-ch5-twc-osc-diag',
        'vol1-ch5-golden-summary',
        'vol1-ch5-capstone-quiz'
      ],
      figureAssets: ${JSON.stringify(figureAssets, null, 8).replace(/^ {8}/gm, '        ')},
      crossReferences: ${JSON.stringify(crossReferences, null, 8).replace(/^ {8}/gm, '        ')},
      markdown: ${JSON.stringify(mdContent)}
    },
  ];
}`;

const prefix = content.slice(0, startIndex);
const updatedFull = prefix + newChapterCode;

fs.writeFileSync(file, updatedFull, 'utf8');
console.log("Successfully injected updated Chapter 5 into vol1Chapters1To5.ts!");
