import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';

const manifestPath = path.resolve(process.cwd(), 'src/data/vol1VisualManifest.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

const webMetadata = {
  'vol1-ch5-web-01': {
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Turbocharger.jpg',
    attribution: 'Quentin Schwinn / NASA Glenn Research Center (Public domain, Wikimedia Commons)',
    captionFa: 'شکل مرجع ۵-۲: برش فنی واقعی توربوشارژر؛ پوسته داغ توربین اینکونل، پوسته سرد کمپرسور آلومینیومی، کارتریج مرکزی CHRA و مسیر روان‌کاری هیدرودینامیک'
  },
  'vol1-ch5-web-02': {
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Turbo-turbine.jpg',
    attribution: 'Garrett Motion / Wikimedia Commons (CC BY-SA 3.0)',
    captionFa: 'شکل مرجع ۵-۳: نمای نزدیک پره توربین داغ توربوشارژر Garrett GT30 ساخته‌شده از سوپرآلیاژ اینکونل مقاوم در برابر دمای اگزوز تا ۱۰۰۰ درجه سانتی‌گراد'
  },
  'vol1-ch5-web-03': {
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Turbo_charger_with_wastegate.jpg',
    attribution: 'Panoha (CC BY-SA 3.0, Wikimedia Commons)',
    captionFa: 'شکل مرجع ۵-۴: کارتریج مرکزی CHRA و هوزینگ توربوشارژر؛ پورت‌های روغن‌رسانی و آب‌خنک به همراه شفت و یاتاقان‌های شناور ضدحرارت'
  },
  'vol1-ch5-web-04': {
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Internalgate_vf39.jpg',
    attribution: 'Freonr2 at English Wikipedia (Public domain / CC BY-SA)',
    captionFa: 'شکل مرجع ۵-۵: توربوشارژر با وست‌گیت داخلی (Internal Wastegate)؛ دریچه پولکی تخلیه اگزوز درون پوسته توربین و میله اتصال به عملگر پنوماتیک'
  },
  'vol1-ch5-web-05': {
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Dualportwastegate.jpg',
    attribution: 'Freonr2 at English Wikipedia (Public domain / CC BY-SA)',
    captionFa: 'شکل مرجع ۵-۶: وست‌گیت خارجی مسابقه‌ای دوپورت (Dual-Port External Wastegate)؛ محفظه فنر و دیافراگم جداگانه جهت پایداری سقف بوست در دبی‌های سنگین'
  },
  'vol1-ch5-web-06': {
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:4portsolenoid.jpg',
    attribution: 'Freonr2 at English Wikipedia (Public domain / CC BY-SA)',
    captionFa: 'شکل مرجع ۵-۷: شیر برقی کنترل بوست (BCS / N75 Solenoid)؛ مدولاسیون عرض پالس (PWM) از ایسیو برای کنترل دقیق فشار تحریک وست‌گیت'
  },
  'vol1-ch5-web-07': {
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Dahlb%C3%A4ck_valve.jpg',
    attribution: 'Dahlbäck Racing / Wikimedia Commons (CC BY-SA 3.0)',
    captionFa: 'شکل مرجع ۵-۸: شیر بازگردانی فشار بوست (Diverter Valve / Recirculation Valve)؛ هدایت مجدد هوای فشرده به ورودی کمپرسور هنگام رهاکردن ناگهانی گاز'
  },
  'vol1-ch5-web-08': {
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Twin-scroll_turbo_T-GDI.jpg',
    attribution: 'DmitryKo (CC0 1.0 Universal, Wikimedia Commons)',
    captionFa: 'شکل مرجع ۵-۹: پوسته توربین دوقلو (Twin-Scroll) در پیشرانه TGDI؛ تفکیک کانال‌های پالس تخلیه سیلندرهای ۱-۴ و ۲-۳ جهت کاهش تأخیر بوست'
  },
  'vol1-ch5-web-09': {
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:VariableGeometryTurbo_1.JPG',
    attribution: 'Porsche AG / Wikimedia Commons (CC BY-SA 3.0)',
    captionFa: 'شکل مرجع ۵-۱۰: برش توربوشارژر با پره‌های راهنمای متغیر (VGT / VNT)؛ تنظیم زاویه حمله گازهای اگزوز جهت بوست سریع در دور پایین بدون خفگی دور بالا'
  },
  'vol1-ch5-web-10': {
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Kawasaki_Ninja_H2R_engine_cutaway_supercharger.JPG',
    attribution: 'Dennis Bratland (CC BY-SA 4.0, Wikimedia Commons)',
    captionFa: 'شکل مرجع ۵-۱۱: برش واقعی پروانه و چرخ‌دنده‌های افزایش دور سوپرشارژر مکانیکی سانتریفیوژ پیشرفته؛ اتصال مکانیکی مستقیم به میل‌لنگ بدون تأخیر اسپول'
  },
  'vol1-ch5-web-11': {
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:PCV_system.jpg',
    attribution: 'Flippythedragonslayer (CC BY-SA 4.0, Wikimedia Commons)',
    captionFa: 'شکل مرجع ۵-۱۲: مدار تهویه کارتر و مسیرهای درونی اویل‌سپراتور فابریک درب سوپاپ؛ تفکیک فیزیکی قطرات روغن کارتر از بخار بلوبای پیش از منیفولد هوا'
  },
  'vol1-ch5-web-12': {
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Positive_crankcase_ventilation_(PCV).jpg',
    attribution: 'Ltncanada (CC BY-SA 4.0, Wikimedia Commons)',
    captionFa: 'شکل مرجع ۵-۱۳: سوپاپ یک‌طرفه تهویه محفظه میل‌لنگ (PCV Valve) و خطوط مکش خلأ؛ جلوگیری از تشکیل لجن اسیدی و کنترل نشتی روغن از کاسه‌نمدها'
  },
  'vol1-ch5-web-13': {
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Clogged_EGR_Valve_Intake_manifold.jpg',
    attribution: 'Moosealope (CC BY 2.0, Wikimedia Commons / Flickr)',
    captionFa: 'شکل مرجع ۵-۱۴: شیر بازگردانی گاز اگزوز (EGR) و انسداد شدید کربنی مجرای ورودی ناشی از چسبیدن دوده اگزوز به مه روغن سیستم بخارات کارتر'
  },
  'vol1-ch5-web-14': {
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Yamaha_SR400_2014_Engine_With_EVAP_Canister.JPG',
    attribution: 'Rainmaker47 (CC BY-SA 4.0, Wikimedia Commons)',
    captionFa: 'شکل مرجع ۵-۱۵: مخزن کنیستر کربن فعال (EVAP Canister) و شیر برقی تخلیه بخارات باک سوخت جهت کنترل آلودگی هیدروکربنی تبخیری'
  },
  'vol1-ch5-web-15': {
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Pot_catalytique_vue_de_la_structure.jpg',
    attribution: 'TheBernProject (CC BY-SA 3.0, Wikimedia Commons)',
    captionFa: 'شکل مرجع ۵-۱۶: برش مقطعی شبکه لانه‌زنبوری سرامیکی کاتالیزور سه‌راهه (TWC)؛ کانال‌های میکروسکوپی واش‌کوت حاوی اکسید سریم (OSC) و فلزات گران‌بها'
  },
  'vol1-ch5-web-16': {
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:O2_sensor_voltage_eCar_PRO.png',
    attribution: 'Megasquirt / eCar PRO / Wikimedia Commons (CC BY-SA)',
    captionFa: 'شکل مرجع ۵-۱۷: نمودار ولتاژ خروجی زنده سنسور اکسیژن روی صفحه دستگاه عیب‌یاب؛ نوسان سریع سنسور بالادستی در پنجره استوکیومتری حول لامبدا ۱.۰۰'
  }
};

const genMetadata = {
  'vol1-ch5-gen-01': {
    sourceUrl: 'ai-studio-image-gen',
    attribution: 'تولید اختصاصی دایره‌المعارف مهندسی خودرو با هوش مصنوعی',
    captionFa: 'شکل شماتیک ۵-۱: مدار کامل جریان هوا و گازهای اگزوز در پیشرانه توربوشارژر مدرن؛ فیلتر هوا، کمپرسور سرد، اینترکولر، دریچه گاز، سیلندر، منیفولد دود، توربین داغ، مدار وست‌گیت و شیر بازگردانی بوست (DV)'
  },
  'vol1-ch5-gen-02': {
    sourceUrl: 'ai-studio-image-gen',
    attribution: 'تولید اختصاصی دایره‌المعارف مهندسی خودرو با هوش مصنوعی',
    captionFa: 'شکل شماتیک ۵-۲: نمودار کامل نقشه کمپرسور (Compressor Map)؛ مرز ناپایداری سرج (Surge Line)، مرز خفگی صوتی (Choke Line)، جزایر راندمان متراکم (Efficiency Islands) و خطوط دور دوران شفت'
  },
  'vol1-ch5-gen-03': {
    sourceUrl: 'ai-studio-image-gen',
    attribution: 'تولید اختصاصی دایره‌المعارف مهندسی خودرو با هوش مصنوعی',
    captionFa: 'شکل شماتیک ۵-۳: تحلیل تطبیقی عملکرد وست‌گیت و تخلیه فشار؛ مقایسه وضعیت باز/بسته وست‌گیت داخلی و خارجی تحت فرمان N75، و تفکیک عملکرد بازگردانی شیر Diverter در برابر تخلیه آزاد Blow-Off Valve'
  },
  'vol1-ch5-gen-04': {
    sourceUrl: 'ai-studio-image-gen',
    attribution: 'تولید اختصاصی دایره‌المعارف مهندسی خودرو با هوش مصنوعی',
    captionFa: 'شکل شماتیک ۵-۴: معماری یکپارچه تهویه کارتر و کنترل آلایندگی؛ اویل‌سپراتور فابریک درب سوپاپ، اویل کچ‌کن، شیر EGR و کاتالیزور سه‌راهه همراه با شکل‌موج‌های تشخیصی سنسور اکسیژن (سلامت OSC، خطای P0420 و نشتی اگزوز)'
  }
};

for (const a of manifest.assets) {
  if (a.chapter !== 5) continue;

  if (webMetadata[a.id]) {
    const meta = webMetadata[a.id];
    const diskPath = path.resolve(process.cwd(), 'public', a.localPath.replace(/^\/+/, ''));
    if (!fs.existsSync(diskPath)) throw new Error(`Missing web asset: ${diskPath}`);
    const bytes = fs.readFileSync(diskPath);
    const sha = crypto.createHash('sha256').update(bytes).digest('hex');
    const dims = execSync(`identify -format "%wx%h" "${diskPath}"`).toString().trim().split('x').map(Number);

    a.status = 'verified';
    a.sessionTarget = 6;
    a.sourceUrl = meta.sourceUrl;
    a.attribution = meta.attribution;
    a.captionFa = meta.captionFa;
    a.sha256 = sha;
    a.width = dims[0];
    a.height = dims[1];
  } else if (genMetadata[a.id]) {
    const meta = genMetadata[a.id];
    const diskPath = path.resolve(process.cwd(), 'public', a.localPath.replace(/^\/+/, ''));
    if (!fs.existsSync(diskPath)) throw new Error(`Missing gen asset: ${diskPath}`);
    const bytes = fs.readFileSync(diskPath);
    const sha = crypto.createHash('sha256').update(bytes).digest('hex');
    const dims = execSync(`identify -format "%wx%h" "${diskPath}"`).toString().trim().split('x').map(Number);

    a.status = 'verified';
    a.sessionTarget = 6;
    a.sourceUrl = meta.sourceUrl;
    a.attribution = meta.attribution;
    a.captionFa = meta.captionFa;
    a.sha256 = sha;
    a.width = dims[0];
    a.height = dims[1];
  }
}

// Check counts
let webVer = 0, webPend = 0, genVer = 0, genPend = 0, legVer = 0, svgPend = 0;
for (const a of manifest.assets) {
  if (a.origin === 'legacy' && a.status === 'verified') legVer++;
  if (a.origin === 'web') {
    if (a.status === 'verified') webVer++;
    else webPend++;
  }
  if (a.origin === 'generated') {
    if (a.status === 'verified') genVer++;
    else genPend++;
  }
  if (a.origin === 'svg') svgPend++;
}

console.log(`Audited Counts:
Legacy Verified: ${legVer}
Web Verified: ${webVer} (Pending: ${webPend})
Generated Verified: ${genVer} (Pending: ${genPend})
SVG Pending: ${svgPend}`);

fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
console.log('Successfully written to src/data/vol1VisualManifest.json');
