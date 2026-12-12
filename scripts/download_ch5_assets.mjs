import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';

const UA = 'IranianAutoEncyclopedia/1.0 (academic; hossein.roosta.90@gmail.com)';

function getUploadUrl(filename) {
  const clean = filename.replace(/^File:/, '').replace(/ /g, '_');
  const hash = crypto.createHash('md5').update(clean).digest('hex');
  return `https://upload.wikimedia.org/wikipedia/commons/${hash[0]}/${hash.slice(0, 2)}/${encodeURIComponent(clean)}`;
}

const assets = [
  {
    target: 'vol1_ch5_web_01.jpg',
    sourceFile: 'Turbocharger.jpg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Turbocharger.jpg',
    attribution: 'Quentin Schwinn / NASA Glenn Research Center (Public domain, Wikimedia Commons)',
    captionFa: 'شکل ۵-۲: برش واقعی توربوشارژر؛ نمایش پوسته داغ توربین، پوسته سرد کمپرسور، کارتریج مرکزی CHRA و مسیر روان‌کاری هیدرودینامیک'
  },
  {
    target: 'vol1_ch5_web_02.jpg',
    sourceFile: 'Turbo-turbine.jpg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Turbo-turbine.jpg',
    attribution: 'Garrett Motion / Wikimedia Commons (CC BY-SA 3.0)',
    captionFa: 'شکل ۵-۳: نمای نزدیک پره توربین داغ توربوشارژر Garrett GT30 ساخته‌شده از سوپرآلیاژ اینکونل ضدحرارت جهت تحمل دمای اگزوز تا ۱۰۰۰ درجه سانتی‌گراد'
  },
  {
    target: 'vol1_ch5_web_03.jpg',
    sourceFile: 'Turbo_charger_with_wastegate.jpg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Turbo_charger_with_wastegate.jpg',
    attribution: 'Panoha (CC BY-SA 3.0, Wikimedia Commons)',
    captionFa: 'شکل ۵-۴: کارتریج مرکزی CHRA و هوزینگ توربوشارژر؛ نمایش پورت‌های روغن‌رسانی و خنک‌کاری آب به همراه مجموعه شفت و یاتاقان‌ها'
  },
  {
    target: 'vol1_ch5_web_04.jpg',
    sourceFile: 'Internalgate_vf39.jpg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Internalgate_vf39.jpg',
    attribution: 'Freonr2 at English Wikipedia (Public domain / CC BY-SA)',
    captionFa: 'شکل ۵-۵: توربوشارژر مجهز به وست‌گیت داخلی (Internal Wastegate) روی هوزینگ توربین؛ نمایش پولکی آب‌بندی دورزننده دود اگزوز و بازوی اتصال به عملگر پنوماتیک'
  },
  {
    target: 'vol1_ch5_web_05.jpg',
    sourceFile: 'Dualportwastegate.jpg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Dualportwastegate.jpg',
    attribution: 'Freonr2 at English Wikipedia (Public domain / CC BY-SA)',
    captionFa: 'شکل ۵-۶: وست‌گیت خارجی مسابقه‌ای دوپورت (Dual-Port External Wastegate)؛ مجهز به محفظه فنر و دیافراگم جداگانه جهت کنترل صلب و پایدار بوست در دبی‌های سنگین اگزوز'
  },
  {
    target: 'vol1_ch5_web_06.jpg',
    sourceFile: '4portsolenoid.jpg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:4portsolenoid.jpg',
    attribution: 'Freonr2 at English Wikipedia (Public domain / CC BY-SA)',
    captionFa: 'شکل ۵-۷: شیر برقی کنترل بوست (BCS / Solenoid Valve)؛ دریافت سیگنال فرکانسی PWM از ایسیو و تنظیم فشار پنوماتیک پشت دیافراگم وست‌گیت'
  },
  {
    target: 'vol1_ch5_web_07.jpg',
    sourceFile: 'Dahlbäck_valve.jpg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Dahlb%C3%A4ck_valve.jpg',
    attribution: 'Dahlbäck Racing / Wikimedia Commons (CC BY-SA 3.0)',
    captionFa: 'شکل ۵-۸: شیر بازگردانی فشار بوست (Diverter Valve / Recirculation Valve) پیستونی؛ هدایت هوای فشرده برگشتی به ورودی کمپرسور در لحظه بسته‌شدن ناگهانی گاز'
  },
  {
    target: 'vol1_ch5_web_08.jpg',
    sourceFile: 'Twin-scroll_turbo_T-GDI.jpg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Twin-scroll_turbo_T-GDI.jpg',
    attribution: 'DmitryKo (CC0 1.0 Universal, Wikimedia Commons)',
    captionFa: 'شکل ۵-۹: هوزینگ توربین دوقلو (Twin-Scroll) در پیشرانه توربوشارژ پاشش مستقیم مدرن؛ تفکیک کانال‌های ورودی پالس‌های تخلیه برای کاهش شدید تأخیر توربو'
  },
  {
    target: 'vol1_ch5_web_09.jpg',
    sourceFile: 'VariableGeometryTurbo_1.JPG',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:VariableGeometryTurbo_1.JPG',
    attribution: 'Porsche AG / Wikimedia Commons (CC BY-SA 3.0)',
    captionFa: 'شکل ۵-۱۰: برش توربوشارژر با پره‌های راهنمای متغیر (VGT / VNT)؛ نمایش پره‌های زاویه‌پذیر متحرک دور چرخ توربین جهت شتاب‌بخشی گازهای خروجی در دور پایین'
  },
  {
    target: 'vol1_ch5_web_10.jpg',
    sourceFile: 'Lysholm_screw_rotors.jpg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Lysholm_screw_rotors.jpg',
    attribution: 'Lysholm Technologies / Wikimedia Commons (CC BY-SA 3.0)',
    captionFa: 'شکل ۵-۱۱: روتورهای مارپیچی جفت‌شده سوپرشارژر مکانیکی جابجایی مثبت پیچشی (Twin-Screw / Lysholm)؛ فشرده‌سازی پیوسته داخلی و بوست فوری بدون تأخیر اسپول'
  },
  {
    target: 'vol1_ch5_web_11.jpg',
    sourceFile: 'PCV_system.jpg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:PCV_system.jpg',
    attribution: 'Flippythedragonslayer (CC BY-SA 4.0, Wikimedia Commons)',
    captionFa: 'شکل ۵-۱۲: مجموعه مدار تهویه کارتر و مسیرهای درونی اویل‌سپراتور فابریک درب سوپاپ؛ تفکیک فیزیکی قطرات روغن کارتر از گازهای بلوبای پیش از ورود به منیفولد'
  },
  {
    target: 'vol1_ch5_web_12.jpg',
    sourceFile: 'Positive_crankcase_ventilation_(PCV).jpg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Positive_crankcase_ventilation_(PCV).jpg',
    attribution: 'Ltncanada (CC BY-SA 4.0, Wikimedia Commons)',
    captionFa: 'شکل ۵-۱۳: سوپاپ یک‌طرفه تهویه محفظه میل‌لنگ (PCV Valve) و شیلنگ‌های مکش خلأ؛ مهار گازهای فرار کارتر و جلوگیری از تجمع لجن اسیدی در موتور'
  },
  {
    target: 'vol1_ch5_web_13.jpg',
    sourceFile: 'Clogged_EGR_Valve_Intake_manifold.jpg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Clogged_EGR_Valve_Intake_manifold.jpg',
    attribution: 'Moosealope (CC BY 2.0, Wikimedia Commons / Flickr)',
    captionFa: 'شکل ۵-۱۴: شیر بازگردانی گاز اگزوز (EGR) و انسداد شدید کربنی مجاری ورودی منیفولد ناشی از ترکیب دوده داغ اگزوز با ذرات روغن سیستم تهویه'
  },
  {
    target: 'vol1_ch5_web_14.jpg',
    sourceFile: 'Yamaha_SR400_2014_Engine_With_EVAP_Canister.JPG',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Yamaha_SR400_2014_Engine_With_EVAP_Canister.JPG',
    attribution: 'Rainmaker47 (CC BY-SA 4.0, Wikimedia Commons)',
    captionFa: 'شکل ۵-۱۵: قوطی کنیستر حاوی زغال فعال (EVAP Canister) و خطوط ارتباطی باک سوخت جهت ذخیره بخارات هیدروکربنی بنزین و تخلیه کنترل‌شده به منیفولد'
  },
  {
    target: 'vol1_ch5_web_15.jpg',
    sourceFile: 'Pot_catalytique_vue_de_la_structure.jpg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Pot_catalytique_vue_de_la_structure.jpg',
    attribution: 'TheBernProject (CC BY-SA 3.0, Wikimedia Commons)',
    captionFa: 'شکل ۵-۱۶: برش مقطعی شبکه لانه‌زنبوری سرامیکی کاتالیزور سه‌راهه (TWC)؛ نمایش کانال‌های میکروسکوپی پوشیده از اکسید سریم (OSC) و کاتالیزورهای گران‌بها'
  },
  {
    target: 'vol1_ch5_web_16.jpg',
    sourceFile: '02-sensor-vs-Voltage.jpg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:02-sensor-vs-Voltage.jpg',
    attribution: 'Megasquirt / Wikimedia Commons (Public domain / CC BY-SA)',
    captionFa: 'شکل ۵-۱۷: مشخصه ولتاژ خروجی سنسور اکسیژن زیرکونیایی در برابر ضریب لامبدا؛ تفکیک محدوده غنی (بالای ۰.۷ ولت) و رقیق (زیر ۰.۲ ولت) در پنجره کاتالیزور'
  }
];

const outDir = path.resolve(process.cwd(), 'public/assets/encyclopedia/vol1/web');
fs.mkdirSync(outDir, { recursive: true });

async function downloadAsset(item) {
  const dest = path.join(outDir, item.target);
  const uploadUrl = getUploadUrl(item.sourceFile);
  console.log(`Downloading ${item.target} from ${uploadUrl}...`);
  try {
    const res = await fetch(uploadUrl, { headers: { 'User-Agent': UA } });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}: ${res.statusText}`);
    }
    const buf = Buffer.from(await res.arrayBuffer());
    fs.writeFileSync(dest, buf);
    console.log(`Saved ${item.target} (${buf.byteLength} bytes)`);
  } catch (err) {
    console.error(`Failed ${item.target}:`, err.message);
  }
}

async function main() {
  for (const item of assets) {
    await downloadAsset(item);
  }
}
main();
