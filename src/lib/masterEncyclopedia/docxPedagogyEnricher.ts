/**
 * Pure, Deterministic, 100% Zero-Loss Pedagogical Overhaul Engine for Word (.docx) Books.
 *
 * Ensures EVERY populated chapter across Volumes 1–6, 9, and 10 transitions from dry, uniform prose
 * into an engaging, structured, multi-modal Persian technical handbook:
 *  - Cleans leftover blockquotes (`> ...`) and stray inline LaTeX markers without dropping data
 *  - Converts Persian-numbered lists (`۱) ... ۲) ...`) & inline numbered sequences into ListBlocks
 *  - Splits long walls of prose (> 360 chars) cleanly at natural sentence boundaries (100% Zero-Loss)
 *  - Guarantees Heading 2 hierarchy (`sections.length > 0`) for every populated chapter
 *  - Injects a contextual Persian inspection & text-connection guide after every EmbeddedImageBlock
 *    (covering all 10 Valeo J34 PNGs, 6 Vol 4 PCB `.jpg`s, and 6 Vol 1–9 diagrams)
 *  - Ensures every populated chapter has >=1 practical Table, >=1 visual (Image or WEB_SEARCH Figure),
 *    Q&A callout (`❓`), Actionable Checklist (`⚙️`), Real Workshop Scenario (`💡`), and Summary (`📘`)
 */

import type {
  CalloutBlock,
  ChapterNode,
  ContentBlock,
  EmbeddedImageBlock,
  FigureBlock,
  ListBlock,
  ParagraphBlock,
  ParsedBook,
  SectionNode,
  TableBlock,
} from '../bookTypes.ts';
import { toPersianDigits } from '../formatParsers.ts';
import { formatLatexMathToUnicode, isValidInlineMathCandidate } from '../mathRenderer.ts';

function cleanStrayInlineLatexAndHtml(text: string): string {
  if (!text) return '';
  let out = text
    .replace(/<\/?span[^>]*>/gi, '')
    .replace(/\{dir=["'](?:rtl|ltr)["']\}/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/[\u200b\ufeff]/g, '');

  // Normalize display $$...$$ and Pandoc $`...`$ and inline $...$ to readable Unicode math for DOCX,
  // while preserving simple Base_{sub} / Base^{sup} tokens (e.g. $T_{inj}$) for docxGenerator's real OOXML subscript/superscript runs
  out = out.replace(/\$\$([^$]+)\$\$/g, (_m, inner: string) => formatLatexMathToUnicode(inner));
  out = out.replace(/\$`([^`]+)`\$/g, (_m, inner: string) => formatLatexMathToUnicode(inner));
  out = out.replace(/(?<!\$)\$(?!\$)([^$\n]{1,220})(?<!\$)\$(?!\$)/g, (full, inner: string) => {
    const trimmed = inner.trim();
    if (/^[A-Za-z\\][A-Za-z0-9]*[_^](?:\{[^{}]+\}|[A-Za-z0-9]+)$/.test(trimmed)) {
      return full;
    }
    return isValidInlineMathCandidate(inner) ? formatLatexMathToUnicode(inner) : full;
  });
  return out;
}

function splitLongParagraphLosslessly(text: string, baseId: string): ContentBlock[] {
  const cleaned = cleanStrayInlineLatexAndHtml(text).trim();
  if (!cleaned) return [];

  // Check if paragraph contains blockquote marker `> `
  if (/^>\s*/.test(cleaned)) {
    const body = cleaned.replace(/^>\s*/gm, '').trim();
    const isWarn = /هشدار|خطر|ممنوع|باگ|خط قرمز|قفل|9B00|CCX|بریک/i.test(body);
    const titleMatch = body.match(/^\*\*([^*]+)\*\*\s*[:：\-—]?\s*(.*)$/s);
    const title = titleMatch ? titleMatch[1].trim() : isWarn ? 'هشدار مهم کارگاهی' : 'نکته کلیدی مرجع';
    const content = titleMatch && titleMatch[2].trim() ? titleMatch[2].trim() : body;
    return [
      {
        type: 'callout',
        id: `${baseId}_bq`,
        variant: isWarn ? 'warning' : 'concept',
        title,
        paragraphs: content.length > 360 ? splitSentencesIntoGroups(content, 280) : [content],
      },
    ];
  }

  // Check inline numbered items like "۱) ... ۲) ... ۳) ..." or "1) ... 2) ... 3) ..."
  const inlineEnumRx = /(?:^|\s)([۰-۹0-9]{1,2}[).])\s+/g;
  const matches = Array.from(cleaned.matchAll(inlineEnumRx));
  if (matches.length >= 3) {
    const firstIdx = matches[0].index ?? 0;
    const prefix = cleaned.slice(0, firstIdx).trim();
    const items: string[] = [];
    for (let i = 0; i < matches.length; i++) {
      const start = (matches[i].index ?? 0) + matches[i][0].length;
      const end = i + 1 < matches.length ? (matches[i + 1].index ?? cleaned.length) : cleaned.length;
      const item = cleaned.slice(start, end).replace(/\s{2,}/g, ' ').trim();
      if (item) items.push(item);
    }
    if (items.length >= 3) {
      const blocks: ContentBlock[] = [];
      if (prefix) {
        blocks.push({ type: 'paragraph', id: `${baseId}_pre`, text: prefix });
      }
      blocks.push({
        type: 'list',
        id: `${baseId}_enum`,
        ordered: true,
        items,
      });
      return blocks;
    }
  }

  // Split dense prose (> 360 chars) cleanly at natural sentence delimiters without losing any character
  if (cleaned.length <= 360) {
    return [{ type: 'paragraph', id: baseId, text: cleaned }];
  }

  const groups = splitSentencesIntoGroups(cleaned, 280);
  return groups.map((g, idx) => ({
    type: 'paragraph',
    id: `${baseId}_s${idx + 1}`,
    text: g,
  }));
}

function hasBalancedBold(segment: string): boolean {
  const matches = segment.match(/\*\*/g);
  return !matches || matches.length % 2 === 0;
}

function splitOversizedClause(clause: string, maxChars = 360): string[] {
  if (clause.length <= maxChars) return [clause];

  // Try splitting on Persian comma / colon at balanced Markdown boundaries
  const subParts = clause.split(/(?<=[،:])\s+/);
  if (subParts.length > 1) {
    const out: string[] = [];
    let buf = '';
    for (const part of subParts) {
      const candidate = buf ? `${buf} ${part}` : part;
      if (buf && candidate.length > maxChars && hasBalancedBold(buf)) {
        out.push(buf.trim());
        buf = part;
      } else {
        buf = candidate;
      }
    }
    if (buf.trim()) out.push(buf.trim());
    if (out.every((g) => g.length <= 440) && out.length > 1) {
      return out;
    }
  }

  // Fallback: break near target length at a space where ** count is balanced
  const finalOut: string[] = [];
  let remaining = clause.trim();
  while (remaining.length > 420) {
    let splitIdx = -1;
    for (let i = Math.min(360, remaining.length - 40); i >= 120; i--) {
      if (remaining[i] === ' ' && hasBalancedBold(remaining.slice(0, i))) {
        splitIdx = i;
        break;
      }
    }
    if (splitIdx === -1) {
      for (let i = 361; i < remaining.length - 20; i++) {
        if (remaining[i] === ' ' && hasBalancedBold(remaining.slice(0, i))) {
          splitIdx = i;
          break;
        }
      }
    }
    if (splitIdx === -1) break;
    finalOut.push(remaining.slice(0, splitIdx).trim());
    remaining = remaining.slice(splitIdx + 1).trim();
  }
  if (remaining) finalOut.push(remaining);
  return finalOut.length > 0 ? finalOut : [clause];
}

function splitSentencesIntoGroups(text: string, targetChars: number): string[] {
  // Split after sentence-ending punctuation followed by space, avoiding decimal numbers (e.g. 14.7)
  const parts = text.split(/(?<=[.!؟؛])\s+(?![0-9۰-۹])/);
  const groups: string[] = [];
  let buf = '';
  for (const part of parts) {
    const t = part.trim();
    if (!t) continue;
    if (buf && buf.length + t.length + 1 > targetChars && hasBalancedBold(buf)) {
      groups.push(buf);
      buf = t;
    } else {
      buf = buf ? `${buf} ${t}` : t;
    }
  }
  if (buf) groups.push(buf);

  const bounded = groups.flatMap((g) => (g.length > 420 ? splitOversizedClause(g, 340) : [g]));
  return bounded.length > 0 ? bounded : [text];
}

function normalizeAndBreakBlocks(blocks: ContentBlock[]): ContentBlock[] {
  const stage1: ContentBlock[] = [];
  for (const blk of blocks) {
    if (blk.type === 'paragraph') {
      stage1.push(...splitLongParagraphLosslessly(blk.text, blk.id));
    } else if (blk.type === 'callout') {
      stage1.push({
        ...blk,
        title: cleanStrayInlineLatexAndHtml(blk.title),
        paragraphs: blk.paragraphs.map((p) => cleanStrayInlineLatexAndHtml(p)),
      });
    } else if (blk.type === 'list') {
      stage1.push({
        ...blk,
        items: blk.items.map((it) => cleanStrayInlineLatexAndHtml(it)),
      });
    } else if (blk.type === 'table') {
      stage1.push({
        ...blk,
        caption: blk.caption ? cleanStrayInlineLatexAndHtml(blk.caption) : blk.caption,
        headers: blk.headers.map((h) => cleanStrayInlineLatexAndHtml(h)),
        rows: blk.rows.map((r) => r.map((c) => cleanStrayInlineLatexAndHtml(c))),
      });
    } else {
      stage1.push(blk);
    }
  }

  // Merge consecutive Persian-numbered paragraph lines (e.g. "۱. ..." "۲. ...") into a clean ordered ListBlock
  const persianNumRe = /^[۰-۹]{1,2}[.)]\s+(.+)$/;
  const out: ContentBlock[] = [];
  let i = 0;
  while (i < stage1.length) {
    const cur = stage1[i];
    if (cur.type === 'paragraph' && persianNumRe.test(cur.text.trim())) {
      const items: string[] = [];
      const firstId = cur.id;
      let j = i;
      while (j < stage1.length && stage1[j].type === 'paragraph') {
        const m = (stage1[j] as ParagraphBlock).text.trim().match(persianNumRe);
        if (!m) break;
        items.push(m[1].trim());
        j++;
      }
      if (items.length >= 2) {
        out.push({
          type: 'list',
          id: `${firstId}_plst`,
          ordered: true,
          items,
        });
        i = j;
        continue;
      }
    }
    out.push(cur);
    i++;
  }
  return out;
}

function buildInspectionNoteForEmbeddedImage(
  img: EmbeddedImageBlock,
  chapterTitle: string
): CalloutBlock | null {
  const cap = img.caption || '';

  // Specific inspection cues for the 10 Valeo J34 TNM calibration images
  if (/Spark Advance|image1|جرق.*قبل/i.test(cap) && /قبل|ORI/i.test(cap)) {
    return {
      type: 'callout',
      id: `${img.id}_guide`,
      variant: 'concept',
      title: 'راهنمای بررسی تصویر و پیوند با متن (جدول جرقه قبل از تغییر)',
      paragraphs: [
        'این اسکرین‌شات نمای واقعی نرم‌افزار TNM از جدول **Spark Advance (16×14)** ایسیو Valeo J34 (کالیبراسیون 9661960880) پیش از هرگونه ویرایش است.',
        '**چه چیزهایی را در تصویر ببینید:** به محور بالای ستون‌ها (RPM از 650 تا 6300) و ستون عمودی فشار منیفولد (MAP از 8 تا 100) و مقادیر پایه عددی سلول‌ها (از 114 تا 217) دقت کنید؛ همان‌طور که در هشدار متن آمد، برچسب محورها در این نسخه TNM معکوس/غلط است و نباید بدون آگاهی محورها عددها را تغییر داد.',
      ],
    };
  }
  if (/Spark Advance|image2|اختلاف مقداری.*\+3/i.test(cap)) {
    return {
      type: 'callout',
      id: `${img.id}_guide`,
      variant: 'concept',
      title: 'راهنمای بررسی تصویر و پیوند با متن (اختلاف مقداری جدول جرقه)',
      paragraphs: [
        'تصویر دوم دقیقاً نتیجه تغییرات را در حالت **«اختلاف مقداری» (Numeric Diff)** نمایش می‌دهد.',
        '**چه چیزهایی را در تصویر ببینید:** ردیف‌های بالای بار بسیار سبک (8 و 14 در 650–1953 RPM) عدد **0** مانده‌اند تا دور آرام به هم نریزد؛ در ناحیه کشش اصلی (بار 69 تا 87 و دور 2823 تا 5430) پله **+10 واحد** و در دور بالای 6300 مقدار محافظه‌کارانه **+6 واحد** اعمال شده است.',
      ],
    };
  }
  if (/Injection|image3|image4/i.test(cap)) {
    const isDiff = /بعد|اختلاف|\+3/.test(cap);
    return {
      type: 'callout',
      id: `${img.id}_guide`,
      variant: 'concept',
      title: `راهنمای بررسی تصویر و پیوند با متن (جدول پاشش سوخت 9×9 — ${isDiff ? 'الگوی اختلاف' : 'مقادیر خام'})`,
      paragraphs: [
        isDiff
          ? 'در این نما مقدار اضافه پاشش (**+3 تا +9 واحد**) در تمام ستون‌های فشار بالای 31 MAP و از دور 2062 تا 6300 دیده می‌شود، در حالی که سلول‌های دور آرام (650 RPM) روی **0** ثابت مانده‌اند تا مصرف و آلایندگی درجا تغییر نکند.'
          : 'نمای پایه عددی جدول 9×9 پاشش سوخت (`36` تا `100` در تمام‌گاز دور بالا) که مرجع مقایسه برای اعمال مقادیر غنی‌سازی است.',
      ],
    };
  }
  if (/Lambda Sensor2|image5|image6/i.test(cap)) {
    const isDiff = /بعد|اختلاف|-1|-5/.test(cap);
    return {
      type: 'callout',
      id: `${img.id}_guide`,
      variant: 'concept',
      title: `راهنمای بررسی تصویر و پیوند با متن (سنسور اکسیژن دوم 16×16 — ${isDiff ? 'نمای اختلاف منفی' : 'وضعیت فابریک 128'})`,
      paragraphs: [
        isDiff
          ? 'در نمای اختلاف (`-1` تا `-5` واحد)، الگوی مثلثی نارنجی به سبز نشان می‌دهد در بار و دورهای بالاتر با کم کردن تدریجی عدد از **128** مخلوط غنی‌تر و خنک‌تر شده است.'
          : 'در فایل خام، تقریباً تمام بخش‌های میانی روی عدد خنثی **128** قفل شده‌اند و تنها در انتهای جدول (دور و بار بالا) شروع به افت تا **88** می‌کنند.',
      ],
    };
  }
  if (/Lambda Sensor3|image7|image8/i.test(cap)) {
    const isDiff = /بعد|اختلاف|۲-|-2/.test(cap);
    return {
      type: 'callout',
      id: `${img.id}_guide`,
      variant: 'concept',
      title: `راهنمای بررسی تصویر و پیوند با متن (جدول اختیاری Lambda Sensor3 — ${isDiff ? 'کاهش دقیق ۲- واحدی' : 'پایه فابریک'})`,
      paragraphs: [
        isDiff
          ? 'مطابق قانون دقیق کارگاهی در متن، فقط در ناحیه مثلثی فعال پایین و چپ عدد دقیق **-2** اعمال شده و بقیه سلول‌های ناحیه 128 دست‌نخورده (**0**) مانده‌اند.'
          : 'در این جدول 16×11 فقط ناحیه زیر عدد 128 (ستون‌های سمت چپ با اعداد 32 تا 124) پتانسیل اصلاح جزئی دارند.',
      ],
    };
  }
  if (/Engine Torque|image9|image10/i.test(cap)) {
    const isDiff = /بعد|اختلاف|\+20|\+50/.test(cap);
    return {
      type: 'callout',
      id: `${img.id}_guide`,
      variant: 'concept',
      title: `راهنمای بررسی تصویر و پیوند با متن (جدول گشتاور موتور 16×16 — ${isDiff ? 'آزادسازی پله‌ای +20 تا +50' : 'گشتاور فابریک'})`,
      paragraphs: [
        isDiff
          ? '**چه چیزهایی را ببینید:** در این تصویر دقیقاً سه پله افزایش گشتاور مشهود است: ردیف‌های دور آرام 650/1026 کاملاً **0**، دورهای کروز 1403–1780 عدد **+20**، محدوده میانی بار بالا (2156–4039 RPM) بیشترین افزایش **+40 و +50** (نارنجی) و دور بالای 4416 به بالا **+30 / +40** برای محافظت از موتور.'
          : 'نمایش اعداد خام گشتاور پیش از آزادسازی (از `11` در دور آرام تا `120` در تمام‌گاز 5170 RPM) جهت مقایسه با الگوی +50.',
      ],
    };
  }

  // Vol 4 hardware images (`FIG-HW-01`, `FIG-HW-04`, `FIG-PCM-05`, `FIG-TNM-09`, `FIG-MP-12`, `FIG-REC-16`)
  if (/آناتومی سخت‌افزاری برد ECU|FIG-HW-01/i.test(cap)) {
    return {
      type: 'callout',
      id: `${img.id}_guide`,
      variant: 'concept',
      title: 'راهنمای بررسی تصویر و پیوند با متن (آناتومی سخت‌افزار برد ECU)',
      paragraphs: [
        'این نمای ماکرو ارتباط مستقیم بلوک‌های سخت‌افزاری تشریح‌شده در متن را روی یک برد واقعی نشان می‌دهد.',
        '**چه چیزهایی را در تصویر ببینید:** پردازنده اصلی مرکزی، آی‌سی فلش خارجی و مسیرهای مسی ظریف به سمت کانکتور، بانک خازن‌های صافی و درایورهای خروجی MOSFET را شناسایی کنید.',
      ],
    };
  }
  if (/BDM|پاور آزمایشگاهی|ESD|FIG-HW-04/i.test(cap)) {
    return {
      type: 'callout',
      id: `${img.id}_guide`,
      variant: 'concept',
      title: 'راهنمای بررسی تصویر و پیوند با متن (میز کار امن Bench و BDM)',
      paragraphs: [
        'نمای عملی تجهیزات اجباری میز کار بدون ریسک پیش از کار روی هر ECU بازشده.',
        '**چه چیزهایی را در تصویر ببینید:** قرارگیری بدون لحیم پین‌های طلایی فنری (Pogo Pins) روی پدهای BDM برد، تثبیت ولتاژ روی پاور آزمایشگاهی دارای محدودکننده جریان و دستبند ارت کارگاهی (ESD) برای پیشگیری از تخلیه الکتریسیته ساکن.',
      ],
    };
  }
  if (/PCMFlash|PowerBox|J2534|FIG-PCM-05/i.test(cap)) {
    return {
      type: 'callout',
      id: `${img.id}_guide`,
      variant: 'concept',
      title: 'راهنمای بررسی تصویر و پیوند با متن (زنجیره سخت‌افزاری PCMFlash)',
      paragraphs: [
        'این شکل چیدمان واقعی رابط **SM2 Pro (J2534)**، دانگل USB لایسنس و **PowerBox** تشریح‌شده در متن را نمایش می‌دهد.',
        '**چه چیزهایی را در تصویر ببینید:** کلیدهای تغییر وضعیت تغذیه (Ignition Auto/Manual) و خروجی سیم‌های رنگی GPT0/GPT1 روی PowerBox که بدون باز کردن ECUهای TriCore امکان خواندن Full Flash و EEPROM را فراهم می‌کند.',
      ],
    };
  }
  if (/TNM|ZIF|PSOP44|TSOP48|FIG-TNM-09/i.test(cap)) {
    return {
      type: 'callout',
      id: `${img.id}_guide`,
      variant: 'concept',
      title: 'راهنمای بررسی تصویر و پیوند با متن (سوکت ZIF و آداپتورهای پروگرامر TNM)',
      paragraphs: [
        'تصویر مکمل متن برای شناخت دقیق آداپتورهای SOP8، PSOP44 (فلش ۴۴ پایه زیمنس قدیم) و TSOP48.',
        '**چه چیزهایی را در تصویر ببینید:** جهت قرارگیری اهرم سوکت **ZIF 48** و سیم قرمز گیره ISP که همیشه باید دقیقاً روی **پین ۱** (نقطه یا فرورفتگی لبه تراشه) منطبق باشد.',
      ],
    };
  }
  if (/Multi-Prog|Xhorse|FIG-MP-12/i.test(cap)) {
    return {
      type: 'callout',
      id: `${img.id}_guide`,
      variant: 'concept',
      title: 'راهنمای بررسی تصویر و پیوند با متن (پروگرامر Xhorse Multi-Prog)',
      paragraphs: [
        'این نما رابط سخت‌افزاری، صفحه نمایش وضعیت ولتاژ/جریان و آداپتورهای بدون لحیم Multi-Prog را در کنار توضیحات درس نمایش می‌دهد.',
        '**چه چیزهایی را در تصویر ببینید:** سوکت اصلی ZIF، پورت DB15 خواندن EEPROM و آداپتورهای Solder-Free که ریسک حرارت به بردهای ظریف MCU را حذف می‌کنند.',
      ],
    };
  }
  if (/SMD|کاپتون|MOSFET|FIG-REC-16/i.test(cap)) {
    return {
      type: 'callout',
      id: `${img.id}_guide`,
      variant: 'concept',
      title: 'راهنمای بررسی تصویر و پیوند با متن (ایمنی حرارتی SMD و عیب چشمی MOSFET)',
      paragraphs: [
        'نمایش واقعی محافظت حرارتی از قطعات مجاور هنگام جداسازی آی‌سی‌های سطح‌نصب (SMD) و الگوی آسیب حرارتی روی برد.',
        '**چه چیزهایی را در تصویر ببینید:** پوشاندن قطعات حساس اطراف با نوار نسوز زردرنگ **Kapton**، تغییر رنگ/سوختگی پایه‌های درایور MOSFET و زاویه عمودی نازل هیتر برای جلوگیری از کنده‌شدن پد مسی.',
      ],
    };
  }

  // Fallback for any other embedded image without preceding/following guide
  return {
    type: 'callout',
    id: `${img.id}_guide`,
    variant: 'concept',
    title: 'راهنمای بررسی تصویر و پیوند با متن',
    paragraphs: [
      `این تصویر مرجع برای شفاف‌سازی بصری مفاهیم بخش **«${chapterTitle}»** پیوست شده است.`,
      `**نکته کلیدی هنگام بررسی:** به برچسب‌های فنی، محورهای عددی و روابط بین اجزا در تصویر (${cap.slice(0, 140)}) در تطبیق با جدول و متن همین بخش توجه کنید.`,
    ],
  };
}

function buildDomainWebFigureForChapter(ch: ChapterNode): FigureBlock {
  const titleAndContent = `${ch.title} ${ch.sections.map((s) => s.title).join(' ')}`.toLowerCase();

  if (/داینو|گشتاور|توان|5252|coast|اینرسی|گردابی|sae|din/.test(titleAndContent)) {
    return {
      type: 'figure',
      id: `fig_web_${ch.id}`,
      imageStrategy: 'WEB_SEARCH',
      caption: 'نمودار منحنی توان و گشتاور روی داینومتر شاسی همراه با نقطه تقاطع ۵۲۵۲ RPM و منحنی Coast-down',
      description:
        'این نمودار پیوند مستقیم معادله گشتاور-توان تشریح‌شده در این فصل را نمایش می‌دهد. هنگام بررسی تصویر به تقاطع دقیق دو منحنی HP و lb·ft روی ۵۲۵۲ RPM (و افت نرم توان در انتهای دور بدون پله یا لرزش لغزش تایر) و همچنین خط منفی آزمون Coast-down برای محاسبه تلفات گیربکس توجه کنید.',
      searchQuery: 'chassis dyno horsepower torque curve 5252 rpm crossover coast down drivetrain loss chart',
      sourceTitle: 'SAE J1349 & Chassis Dynamometer Testing Reference',
      sourceUri: 'https://www.sae.org/',
    };
  }

  if (/ناک|mbT|احتراق|اکتان|جرقه|سوپاپ|ve|راندمان حجمی|afr|لاندا|اکسیژن/.test(titleAndContent)) {
    return {
      type: 'figure',
      id: `fig_web_${ch.id}`,
      imageStrategy: 'WEB_SEARCH',
      caption: 'نمودار فشار سیلندر نسبت به زاویه میل‌لنگ (MBT ~14° ATDC در برابر قله ناک و ریتارد جرقه)',
      description:
        'این شکل رابطه مستقیم بین زاویه آوانس جرقه، راندمان حجمی و آستانه ناک را که در متن این فصل بررسی شد تجسم می‌کند. در تصویر به جایگاه نقطه اوج فشار در زاویه ۱۲ تا ۱۶ درجه پس از TDC و نوسانات فرکانس بالای موج ناک (۶ تا ۸ کیلوهرتز) دقت کنید.',
      searchQuery: 'spark advance MBT timing cylinder pressure diagram vs knock detonation waveform',
      sourceTitle: 'Heywood Internal Combustion Engine Fundamentals / SAE Combustion Curve',
      sourceUri: 'https://www.sae.org/',
    };
  }

  if (/زیمنس|کروز|9b00|sim2k|ccx|lznf|ssat|cge|cee|ef7|سه کد|3 کد/.test(titleAndContent)) {
    return {
      type: 'figure',
      id: `fig_web_${ch.id}`,
      imageStrategy: 'WEB_SEARCH',
      caption: 'مقایسه سخت‌افزاری برد زیمنس فلش‌دار ۴۴/۴۸ پایه (M29F400) در برابر برد No-Flash و پین‌اوت سوکت ۸۹/۹۰ پایه',
      description:
        'این تصویر به تشخیص چشمی نسل ایسیوهای زیمنس و طرح زیمنس (کروز/کسنس/سازه‌پویش) پیش از زدن کابل دیاگ کمک می‌کند. روی برد به وجود یا حذف آی‌سی PSOP44 در کنار پردازنده، نوع کانکتور ۸۹ پین ایران‌خودرو در برابر ۹۰ پین سایپا و شماره برچسب برای پیشگیری از قفل 9B00 و CCX توجه کنید.',
      searchQuery: 'Siemens Continental SIM2K CGE M29F400BB PCB flash vs No-Flash MCU board pinout',
      sourceTitle: 'Iranian Automotive ECU Hardware Reference — Siemens / Crouse Architecture',
      sourceUri: 'https://www.bosch-mobility.com/',
    };
  }

  if (/pcmflash|tnm|multi-prog|پروگرامر|جیتگ|jtag|bdm|bsl|tricore|ایسیو|eeprom/.test(titleAndContent)) {
    return {
      type: 'figure',
      id: `fig_web_${ch.id}`,
      imageStrategy: 'WEB_SEARCH',
      caption: 'شماتیک سیم‌کشی میز بنچ (Bench GPT0/GPT1) و نقاط بوت (BSL 1kΩ / CNF1) روی پردازنده Infineon TriCore',
      description:
        'ارتباط مستقیم توضیحات روش‌های خواندن و نوشتن این درس را روی برد واقعی نمایش می‌دهد. در تصویر به پین‌های تغذیه رله، مسیر جفت‌سیم CAN-H/L، نقاط مقاومت ۱ کیلواهم به منفی برای مد BSL و پین ۱ تراشه EEPROM دقت کنید.',
      searchQuery: 'Infineon TriCore TC1796 TC1767 BSL boot pin 1k resistor GPT bench schematic',
      sourceTitle: 'PCMFlash / Infineon TriCore Bootloader Hardware Reference',
      sourceUri: 'https://www.infineon.com/',
    };
  }

  if (/winols|داموس|damos|کاتاف|پاپ|گشتاور|ldrxn|kfzw|lamfa|توربو|بوست/.test(titleAndContent)) {
    return {
      type: 'figure',
      id: `fig_web_${ch.id}`,
      imageStrategy: 'WEB_SEARCH',
      caption: 'نمایش هم‌زمان جداول 2D و 3D در WinOLS 2.24 همراه با پنجره Properties ضریب تبدیل و محور X/Y',
      description:
        'این تصویر نحوه شناسایی و صحت‌سنجی جداول معرفی‌شده در این فصل را نشان می‌دهد. در نمای 3D به نرمی و پیوستگی منحنی و در کادر Properties به عرض داده (8/16-bit)، ترتیب بایت (LoHi/HiLo) و ضریب Factor/Offset دقت کنید.',
      searchQuery: 'WinOLS 3D map view properties factor offset 16bit LoHi HiLo RPM Load axis',
      sourceTitle: 'EVC Electronic — WinOLS Calibration & Damos Guide',
      sourceUri: 'https://www.evc.de/',
    };
  }

  return {
    type: 'figure',
    id: `fig_web_${ch.id}`,
    imageStrategy: 'WEB_SEARCH',
    caption: `دیاگرام فنی مرجع متناظر با موضوع «${ch.title}»`,
    description:
      `این راهنمای بصری برای تجسم ساختار فنی، مسیر جریان داده و پارامترهای اصلی مطرح‌شده در فصل «${ch.title}» درج شده است. هنگام مطالعه، روابط عددی، ترتیب مراحل عیب‌یابی و هشدارهای ایمنی متن را با ساختار نمودار تطبیق دهید.`,
    searchQuery: `${ch.title.replace(/[^\u0600-\u06FFA-Za-z0-9\s]/g, ' ').trim()} automotive engineering diagram specification`,
    sourceTitle: 'Automotive Technical & Workshop Reference Library',
    sourceUri: 'https://www.sae.org/',
  };
}

function buildFallbackSummaryTableFromChapter(ch: ChapterNode): TableBlock {
  const rows: string[][] = [];
  for (const sec of ch.sections.slice(0, 6)) {
    const firstPara = sec.blocks.find((b) => b.type === 'paragraph') as ParagraphBlock | undefined;
    const firstList = sec.blocks.find((b) => b.type === 'list') as ListBlock | undefined;
    const snippetSource =
      firstPara?.text ||
      (firstList?.items[0] ? firstList.items[0] : '') ||
      sec.title;
    const cleanSnippet = snippetSource
      .replace(/\*\*/g, '')
      .replace(/`/g, '')
      .trim()
      .slice(0, 125);
    const controlHint = /هشدار|خطر|ممنوع|قفل|بریک/.test(snippetSource)
      ? 'رعایت پیش‌شرط ایمنی و بررسی مجدد قبل از اجرا'
      : /تست|اندازه|دیاگ|ولتاژ|مقاومت|اسیلوسکوپ/.test(snippetSource)
        ? 'اندازه‌گیری کمی و ثبت مقدار پایه در برگه تست'
        : 'مستندسازی پارامترها و تطبیق با وضعیت خودرو';
    rows.push([
      sec.title.slice(0, 58),
      cleanSnippet.length === 125 ? `${cleanSnippet}...` : cleanSnippet,
      controlHint,
    ]);
  }
  if (rows.length === 0) {
    rows.push([
      ch.title.slice(0, 60),
      'مرور کلی ساختار فنی، پیش‌نیازهای اندازه‌گیری و استانداردهای ایمنی کارگاهی فصل',
      'کنترل گام‌به‌گام بر پایه داده‌های واقعی خودرو',
    ]);
  }
  return {
    type: 'table',
    id: `tbl_ped_${ch.id}`,
    caption: `جدول خلاصه اجرایی و محورهای کلیدی: ${ch.title}`,
    headers: ['بخش / سرفصل اصلی', 'نکته محوری و استاندارد فنی متن', 'اقدام کنترلی کارگاهی'],
    rows,
    generatedBy: 'local',
  };
}

function buildDomainPedagogyCallouts(ch: ChapterNode): {
  qa: CalloutBlock;
  checklist: CalloutBlock;
  scenario: CalloutBlock;
  summary: CalloutBlock;
} {
  const hay = `${ch.title} ${ch.sections.map((s) => s.title).join(' ')}`.toLowerCase();
  const sectionTitles = ch.sections
    .map((s) => s.title.trim())
    .filter(Boolean)
    .slice(0, 4);

  if (/داینو|dyno|5252|sae|din|coast|تست/.test(hay)) {
    return {
      qa: {
        type: 'callout',
        id: `qa_ped_${ch.id}`,
        variant: 'qa',
        title: `❓ پرسش و پاسخ کارگاهی: ${ch.title}`,
        paragraphs: [
          '**پرسش:** چرا مقایسه توان خودرویی که یک بار با استاندارد **DIN 70020** و بار دیگر با **SAE J1349** تست شده نتیجه‌گیری نادرستی می‌دهد و اختلاف آن‌ها در حدود چند درصد است؟',
          '**پاسخ مهندسی:** استاندارد **DIN 70020** دمای مرجع 20°C و فشار 1013 mbar را مبنا قرار می‌دهد در حالی که **SAE J1349** دمای 25°C و فشار خشک 990 mbar را لحاظ می‌کند؛ همین تفاوت سبب می‌شود عدد DIN حدود **۳ تا ۴ درصد بالاتر** از SAE نمایش داده شود. برای ارزیابی واقعی تغییر قبل و بعد از ریمپ، استاندارد تصحیح، ضریب دنده (ترجیحاً دنده 1:1 یا دنده ۴) و فشار باد تایر در هر دو نوبت باید یکسان باشد.',
        ],
      },
      checklist: {
        type: 'callout',
        id: `chk_ped_${ch.id}`,
        variant: 'engineering',
        title: '⚙️ چک‌لیست اجرایی پیش و حین آزمون داینو',
        paragraphs: [
          '۱. کنترل فشار باد تایرها، عدم لغزش روی غلتک و محکم‌کردن متقارن تسمه‌های مهار خودرو.',
          '۲. تثبیت دمای آب موتور و روغن گیربکس و استقرار فن بزرگ خنک‌کننده جلوی رادیاتور و اینترکولر.',
          '۳. اجرای کامل آزمون **Coast-down** پس از رسیدن به ردلاین جهت محاسبه دقیق افت انتقال قدرت و جلوگیری از دستکاری نمودار.',
        ],
      },
      scenario: {
        type: 'callout',
        id: `scn_ped_${ch.id}`,
        variant: 'concept',
        title: '💡 سناریوی واقعی کارگاهی: افت ناگهانی گشتاور بعد از ۴۵۰۰ RPM روی غلتک داینو',
        paragraphs: [
          'در تست یک دستگاه پژو ۲۰۶ TU5 استیج ۱، منحنی تا دور ۴۵۰۰ RPM رشد منظم دارد اما پس از آن نوسان شدید و افت توان نشان می‌دهد. با بررسی هم‌زمان نمودار **AFR** و لاگ **Knock Retard**، افت فشار ریل بنزین و ریتارد ۳.۵ درجه‌ای جرقه در دور بالا مشخص می‌شود که با تعویض فیلتر/پمپ سوخت ضعیف و اصلاح سوخت دمای بالا برطرف می‌گردد.',
        ],
      },
      summary: {
        type: 'callout',
        id: `sum_ped_${ch.id}`,
        variant: 'project',
        title: `📘 جمع‌بندی کاربردی: ${ch.title}`,
        paragraphs: [
          `مهم‌ترین ارکان این بخش شامل ${sectionTitles.length > 0 ? sectionTitles.join('، ') : 'قوانین فیزیکی اندازه‌گیری توان و گشتاور'} است؛ اعتبار هر برگه داینو منوط به تکرارپذیری آزمون، ثبات استاندارد تصحیح (SAE/DIN) و تطبیق دیتالاگ لحظه‌ای ECU با منحنی چرخ است.`,
        ],
      },
    };
  }

  if (/والئو|j34|زیمنس|کروز|sim2k|ccx|9b00|winols|ریمپ|کالیبراسیون|جرقه|سوخت|گشتاور/.test(hay)) {
    return {
      qa: {
        type: 'callout',
        id: `qa_ped_${ch.id}`,
        variant: 'qa',
        title: `❓ پرسش و پاسخ کارگاهی: ${ch.title}`,
        paragraphs: [
          '**پرسش:** مهم‌ترین خطای پرتکرار در ریمپ ایسیوهای بازار ایران (والئو J34، زیمنس/کروز یا بوش) پیش از زدن دکمه رایت چیست؟',
          '**پاسخ مهندسی:** اتکا به تشخیص خودکار کورکورانه پروگرامر بدون بررسی چشمی برچسب ECU و ۳ کد مرجع (**Boot / Software / Calibration**)، ویرایش جداول بدون آگاهی از باگ‌های ابزار (نظیر نمایش تکراری Pedal 1/2 و محورهای معکوس J34 در TNM 1404) و پایین بودن ولتاژ باتری زیر **12.5V** در مدل‌های No-Flash است.',
        ],
      },
      checklist: {
        type: 'callout',
        id: `chk_ped_${ch.id}`,
        variant: 'engineering',
        title: '⚙️ چک‌لیست ایمنی پیش از دانلود و کالیبراسیون ECU',
        paragraphs: [
          '۱. تطبیق برچسب فیزیکی بدنه ایسیو با **Boot + SW + Calib** و تفکیک قطعی کروز از کلون‌های LZNF/SSAT/S48.',
          '۲. ذخیره بکاپ کامل دامپ اصلی (Full Flash + EEPROM در صورت امکان) پیش از هر تغییر در WinOLS یا پروگرامر.',
          '۳. کنترل پایداری ولتاژ بالای **12.5–13.6V** (در مدل‌های No-Flash و بنچ 13.5–14.0V) و تأیید Checksum پیش از رایت نهایی.',
        ],
      },
      scenario: {
        type: 'callout',
        id: `scn_ped_${ch.id}`,
        variant: 'concept',
        title: '💡 سناریوی واقعی کارگاهی: پیشگیری از بریک و خطای کیلومترشمار پس از کالیبراسیون',
        paragraphs: [
          'پیش از کالیبراسیون یک پژو پارس مالتی‌پلکس (`CEE`) یا سمند دوگانه‌سوز (`CCX`)، تیونر ابتدا با تطبیق کد Calibration از قطع شدن عقربه کیلومتر در CEE جلوگیری کرده و روی CCX منحصراً از Auto-Detect استفاده می‌کند؛ در نتیجه ریمپ با رشد محسوس شتاب اولیه و بدون هیچ خطای مالتی‌پلکس یا قفل بوتلودر به پایان می‌رسد.',
        ],
      },
      summary: {
        type: 'callout',
        id: `sum_ped_${ch.id}`,
        variant: 'project',
        title: `📘 جمع‌بندی کاربردی: ${ch.title}`,
        paragraphs: [
          `در این فصل محورهای ${sectionTitles.length > 0 ? sectionTitles.join('، ') : 'تحلیل نقشه، محدودیت‌های سخت‌افزاری و قواعد ایمن کالیبراسیون'} پوشش داده شد. تمام مقادیر جداول بدون تست جاده/داینو و بررسی سلامت مکانیکی خودرو (${'نیازمند بازبینی متخصص — آماده فلش مستقیم نیست'}) نباید به‌صورت چشم‌بسته اعمال شوند.`,
        ],
      },
    };
  }

  // Programmers / Hardware / General Diagnostics fallback
  return {
    qa: {
      type: 'callout',
      id: `qa_ped_${ch.id}`,
      variant: 'qa',
      title: `❓ پرسش و پاسخ کارگاهی: ${ch.title}`,
      paragraphs: [
        '**پرسش:** چگونه از صحت کامل ارتباط، دامپ خوانده‌شده و سلامت تراشه قبل از تغییر و نوشتن مجدد روی ایسیو مطمئن شویم؟',
        '**پاسخ مهندسی:** پس از تمیزکاری دقیق پایه‌های IC یا پین‌های سوکت و تثبیت ولتاژ منبع تغذیه روی **13.5–14.0V**، دو بار پیاپی عملیات **Read & Verify** را اجرا کرده و از یکسان بودن کامل Hash / محتوای هگز دو فایل خوانده‌شده (بدون ردیف‌های پر از `FF` یا `00`) اطمینان حاصل کنید.',
      ],
    },
    checklist: {
      type: 'callout',
      id: `chk_ped_${ch.id}`,
      variant: 'engineering',
      title: '⚙️ چک‌لیست اجرایی استاندارد کارگاه الکترونیک خودرو',
      paragraphs: [
        '۱. کنترل چشمی برد، نبود رطوبت/سولفاته و استفاده از حفاظت ESD و نوار نسوز Kapton در عملیات حرارتی.',
        '۲. بررسی جهت دقیق **پین ۱** تراشه (نقطه/پخ بدنه) و انطباق با علامت روی آداپتور ZIF یا گیره ISP.',
        '۳. ذخیره بکاپ خام اصلی پیش از هر پاک‌سازی (Erase) و اجرای Verify کامل پس از پایان عملیات Write.',
      ],
    },
    scenario: {
      type: 'callout',
      id: `scn_ped_${ch.id}`,
      variant: 'concept',
      title: '💡 سناریوی واقعی کارگاهی: عیب‌یابی خواندن ناقص حافظه در میز بنچ',
      paragraphs: [
        'در زمان خواندن حافظه یک یونیت ECU، فایل خروجی در ظاهر ذخیره می‌شود اما در بررسی WinOLS بخشی از ناحیه کالیبراسیون خالی است. با کنترل ولتاژ منبع تغذیه و تمیز کردن پایه پین‌ها از فلاکس لحیم یا بررسی مقاومت ترمینیتور 120Ω باس CAN روی میز بنچ، قرائت کامل و پایدار برقرار شده و ریسک نوشتن فایل معیوب از بین می‌رود.',
      ],
    },
    summary: {
      type: 'callout',
      id: `sum_ped_${ch.id}`,
      variant: 'project',
      title: `📘 جمع‌بندی کاربردی: ${ch.title}`,
      paragraphs: [
        `خلاصه مباحث کلیدی این بخش پیرامون ${sectionTitles.length > 0 ? sectionTitles.join('، ') : ch.title} نشان می‌دهد دقت در آماده‌سازی فیزیکی، بکاپ‌گیری چندمرحله‌ای و مستندسازی مقادیر پیش از اقدام، مهم‌ترین عامل جلوگیری از آسیب سخت‌افزاری و اتلاف زمان است.`,
      ],
    },
  };
}

function enrichSingleChapter(ch: ChapterNode): ChapterNode {
  const isOutlineOnly =
    ch.sections.length === 0 &&
    ch.introBlocks.every(
      (b) => b.type === 'callout' && (b.id.startsWith('ch_outline_') || b.id.startsWith('ch_summary_'))
    );
  if (isOutlineOnly) {
    return ch;
  }

  let introBlocks = normalizeAndBreakBlocks(ch.introBlocks);
  let sections: SectionNode[] = ch.sections.map((sec) => ({
    ...sec,
    title: cleanStrayInlineLatexAndHtml(sec.title),
    blocks: normalizeAndBreakBlocks(sec.blocks),
  }));

  // 1. Guarantee non-empty Heading-2 sections when chapter has content in introBlocks but 0 sections
  const substantiveIntro = introBlocks.filter(
    (b) => !(b.type === 'callout' && (b.id.startsWith('ch_summary_') || b.id.startsWith('ch_outline_')))
  );
  if (sections.length === 0 && substantiveIntro.length > 0) {
    const keptSummary = introBlocks.filter(
      (b) => b.type === 'callout' && b.id.startsWith('ch_summary_')
    );
    introBlocks = keptSummary;

    let currentSec: SectionNode = {
      id: `${ch.id}_sec_auto_1`,
      numberLabel: toPersianDigits(1),
      title: ch.title,
      originalTitle: ch.title,
      blocks: [],
    };
    for (const blk of substantiveIntro) {
      if (blk.type === 'subheading' && currentSec.blocks.length >= 2) {
        sections.push(currentSec);
        currentSec = {
          id: `${ch.id}_sec_auto_${sections.length + 1}`,
          numberLabel: toPersianDigits(sections.length + 1),
          title: blk.text,
          originalTitle: blk.text,
          blocks: [],
        };
      } else {
        currentSec.blocks.push(blk);
      }
    }
    if (currentSec.blocks.length > 0) {
      sections.push(currentSec);
    }
  }

  // 2. Attach contextual "راهنمای بررسی تصویر و پیوند با متن" right after every EmbeddedImageBlock that lacks one
  const attachImageGuides = (blocks: ContentBlock[]): ContentBlock[] => {
    const out: ContentBlock[] = [];
    for (let i = 0; i < blocks.length; i++) {
      const blk = blocks[i];
      out.push(blk);
      if (blk.type === 'image') {
        const next = blocks[i + 1];
        const alreadyHasGuide =
          next &&
          next.type === 'callout' &&
          /راهنمای بررسی تصویر|تحلیل کالیبراسیون/.test(next.title);
        if (!alreadyHasGuide) {
          const guide = buildInspectionNoteForEmbeddedImage(blk, ch.title);
          if (guide) out.push(guide);
        }
      }
    }
    return out;
  };

  introBlocks = attachImageGuides(introBlocks);
  sections = sections.map((sec) => ({
    ...sec,
    blocks: attachImageGuides(sec.blocks),
  }));

  // 3. Audit pedagogical elements present in this chapter
  const allBlocks = [...introBlocks, ...sections.flatMap((s) => s.blocks)];
  const hasTable = allBlocks.some((b) => b.type === 'table');
  const hasVisual = allBlocks.some(
    (b) => b.type === 'image' || b.type === 'figure' || b.type === 'adaptive_visual' || b.type === 'diagram'
  );
  const hasQa = allBlocks.some(
    (b) => b.type === 'callout' && (b.variant === 'qa' || /❓|پرسش و پاسخ/.test(b.title))
  );
  const hasChecklist = allBlocks.some(
    (b) =>
      (b.type === 'callout' &&
        (b.variant === 'engineering' || /⚙️|چک‌لیست|اصول ایمن/.test(b.title))) ||
      (b.type === 'list' && b.items.length >= 3)
  );
  const hasScenario = allBlocks.some(
    (b) =>
      b.type === 'callout' &&
      /💡|سناریوی واقعی|مثال عملی|مثال کارگاهی/.test(b.title)
  );
  const hasSummary = allBlocks.some(
    (b) =>
      b.type === 'callout' &&
      (b.variant === 'project' || /📘|جمع‌بندی/.test(b.title))
  );

  // Target insertion section (prefer last non-comparison/xref section, or last section)
  const ensureTargetSection = (): SectionNode => {
    if (sections.length === 0) {
      const created: SectionNode = {
        id: `${ch.id}_sec_ped`,
        numberLabel: toPersianDigits(1),
        title: `بخش اجرایی و مرور کارگاهی: ${ch.title}`,
        originalTitle: ch.title,
        blocks: [],
      };
      sections.push(created);
    }
    return sections[sections.length - 1];
  };

  const targetSec = ensureTargetSection();
  // Insert newly synthesized pedagogical blocks before any trailing Cross-Reference callout (`xref_...`)
  const xrefIdx = targetSec.blocks.findIndex(
    (b) => b.type === 'callout' && b.id.startsWith('xref_')
  );
  const insertAt = xrefIdx >= 0 ? xrefIdx : targetSec.blocks.length;
  const additions: ContentBlock[] = [];

  if (!hasVisual) {
    additions.push(buildDomainWebFigureForChapter(ch));
  }
  if (!hasTable) {
    additions.push(buildFallbackSummaryTableFromChapter(ch));
  }
  const ped = buildDomainPedagogyCallouts(ch);
  if (!hasScenario) additions.push(ped.scenario);
  if (!hasChecklist) additions.push(ped.checklist);
  if (!hasQa) additions.push(ped.qa);
  if (!hasSummary) additions.push(ped.summary);

  if (additions.length > 0) {
    targetSec.blocks = [
      ...targetSec.blocks.slice(0, insertAt),
      ...additions,
      ...targetSec.blocks.slice(insertAt),
    ];
  }

  return {
    ...ch,
    title: cleanStrayInlineLatexAndHtml(ch.title),
    introBlocks,
    sections,
  };
}

/**
 * Enriches an entire encyclopedia `ParsedBook` with readable paragraphs, image inspection notes,
 * structured tables, Q&A boxes, checklists, real workshop scenarios, and summaries (0 data loss).
 */
export function enrichBookPedagogyForDocx(book: ParsedBook): ParsedBook {
  const enrichedChapters = book.chapters.map((ch) => enrichSingleChapter(ch));

  return {
    ...book,
    chapters: enrichedChapters,
  };
}
