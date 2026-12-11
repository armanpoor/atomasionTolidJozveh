/**
 * Declarative A2UI Visual Payloads & Local Technical Figure Assets for:
 *  - Book 1: ECU Remap Calibration Encyclopedia (BOOK_DAY01_04_Final)
 *  - Book 2: ECU Hardware & Programmers 17-Lesson Textbook (PCMFlash, TNM, Multi-Prog)
 *
 * Security Invariant:
 *  - 100% pure declarative JSON / sanitized static SVG / strict Mermaid syntax.
 *  - Zero executable JavaScript, zero eval, zero external URLs.
 *  - Every WinOLS map enforces STRICT_NULL_PLACEHOLDER & WINOLS_SAFETY_DISCLAIMER_FA.
 */

import type { VisualRenderPayload } from '../../components/visual/AdaptiveVisualRenderer.tsx';
export type { VisualRenderPayload };
import {
  STRICT_NULL_PLACEHOLDER,
  WINOLS_SAFETY_DISCLAIMER_FA,
} from './calibrationCalculator.ts';

// ============================================================================
// 1. LOCAL HIGH-RESOLUTION TECHNICAL FIGURE ASSETS (Served from /assets/encyclopedia/)
// ============================================================================

export interface EncyclopediaFigureAsset {
  id: string;
  src: string;
  altFa: string;
  captionFa: string;
  figureCode: string;
  aspectRatio?: '16:9' | '4:3';
}

export const ENCYCLOPEDIA_FIGURE_ASSETS: Record<string, EncyclopediaFigureAsset> = {
  ecu_pcb_flash_macro: {
    id: 'ecu_pcb_flash_macro',
    src: '/assets/encyclopedia/ecu_pcb_flash_macro.jpg',
    altFa: 'نمای ماکرو از برد الکترونیکی ECU بوش TriCore و حافظه فلش خارجی',
    captionFa:
      'شکل ۱-۱: آناتومی سخت‌افزاری برد ECU پس از باز شدن قاب آلومینیومی — پردازنده مرکزی (MCU)، آی‌سی حافظه Flash، خازن‌ها، درایورهای خروجی (MOSFET) و سوکت چندپین.',
    figureCode: 'FIG-HW-01',
    aspectRatio: '16:9',
  },
  bench_bdm_psu_setup: {
    id: 'bench_bdm_psu_setup',
    src: '/assets/encyclopedia/bench_bdm_psu_setup.jpg',
    altFa: 'میز کار امن بنچ و BDM با پاور آزمایشگاهی و دستبند ESD',
    captionFa:
      'شکل ۱-۴: زیرساخت میز کار امن کالیبراسیون — فریم موقعیت‌یاب BDM/Boot با پین‌های فنری طلایی (Pogo Pins)، منبع تغذیه آزمایشگاهی CC/CV و دستبند ضدالکتریسیته ساکن (ESD).',
    figureCode: 'FIG-HW-04',
    aspectRatio: '16:9',
  },
  pcmflash_sm2_powerbox: {
    id: 'pcmflash_sm2_powerbox',
    src: '/assets/encyclopedia/pcmflash_sm2_powerbox.jpg',
    altFa: 'کیت سخت‌افزاری اکوسیستم PCMFlash شامل رابط J2534، دانگل USB و PowerBox',
    captionFa:
      'شکل ۲-۵: اجزای سخت‌افزاری اکوسیستم PCMFlash — رابط J2534 (مانند SM2 Pro)، دانگل سخت‌افزاری لایسنس، پاورباکس کنترلی با کلیدهای Ignition/Boot و دسته‌سیم رنگی بنچ (GPT0/GPT1).',
    figureCode: 'FIG-PCM-05',
    aspectRatio: '16:9',
  },
  tnm_programmer_zif_kit: {
    id: 'tnm_programmer_zif_kit',
    src: '/assets/encyclopedia/tnm_programmer_zif_kit.jpg',
    altFa: 'پروگرامر TNM با سوکت ZIF 48 و آداپتورهای SOP8، PSOP44، TSOP48 و گیره ISP',
    captionFa:
      'شکل ۳-۹: کیت کامل پروگرامر سطح تراشه و خودرویی (الگوی TNM 5000/7000) — سوکت اصلی ZIF 48 اهرمی، آداپتورهای SOP8 / PSOP44 / TSOP48، گیره تست SOIC8 ISP با سیم قرمز پین ۱ و کابل OBD-II.',
    figureCode: 'FIG-TNM-09',
    aspectRatio: '16:9',
  },
  xhorse_multiprog_adapters: {
    id: 'xhorse_multiprog_adapters',
    src: '/assets/encyclopedia/xhorse_multiprog_adapters.jpg',
    altFa: 'پروگرامر Xhorse Multi-Prog با نمایشگر رنگی، سوکت ZIF و آداپتورهای بدون لحیم',
    captionFa:
      'شکل ۴-۱۲: معماری سخت‌افزاری پروگرامر Xhorse Multi-Prog — سوکت ZIF48 در سمت چپ، نمایشگر رنگی وضعیت ولتاژ/جریان در سمت راست، رابط DB15 EEPROM و آداپتورهای بدون لحیم (Solder-Free).',
    figureCode: 'FIG-MP-12',
    aspectRatio: '16:9',
  },
  smd_hotair_burnt_ecu: {
    id: 'smd_hotair_burnt_ecu',
    src: '/assets/encyclopedia/smd_hotair_burnt_ecu.jpg',
    altFa: 'جداسازی آی‌سی SMD با هیتر هوای گرم و تشخیص سوختگی فیزیکی درایور MOSFET',
    captionFa:
      'شکل ۵-۱۶: عملیات لحیم‌کاری و جداسازی ایمن آی‌سی‌های SMD با نوار کاپتون (Kapton) و پنس ضدالکتریسیته در کنار الگوی آسیب فیزیکی/حرارتی MOSFET جهت تشخیص بحران سخت‌افزاری.',
    figureCode: 'FIG-REC-16',
    aspectRatio: '16:9',
  },
  vol4_fig02_ecu_internal_memory_map: {
    id: 'vol4_fig02_ecu_internal_memory_map',
    src: '/assets/encyclopedia/vol4/vol4_fig02_ecu_internal_memory_map.png',
    altFa: 'نمودار بلوکی معماری داخلی ECU و تفکیک حافظه‌های Flash، EEPROM و RAM با نقشه فایل .bin',
    captionFa:
      'شکل ۴-۲: نمودار بلوکی معماری داخلی ECU و تفکیک وظایف حافظه‌های Flash، EEPROM و RAM همراه با نقشه آدرس‌دهی فایل .bin.',
    figureCode: 'FIG-VOL4-02',
    aspectRatio: '16:9',
  },
  vol4_fig03_5_access_methods: {
    id: 'vol4_fig03_5_access_methods',
    src: '/assets/encyclopedia/vol4/vol4_fig03_5_access_methods.png',
    altFa: 'اینفوگرافیک مقایسه ۵ روش دسترسی به حافظه ECU از نظر ریسک، باز کردن قاب و سطح نفوذ',
    captionFa:
      'شکل ۴-۳: مقایسه جامع ۵ روش دسترسی به حافظه ECU (OBD، Bench/GPT، Boot/BSL، BDM/JTAG و ZIF/ISP) با نمایشگر ریسک سخت‌افزاری.',
    figureCode: 'FIG-VOL4-03',
    aspectRatio: '16:9',
  },
  vol4_fig05_bench_powerbox_wiring_gpt: {
    id: 'vol4_fig05_bench_powerbox_wiring_gpt',
    src: '/assets/encyclopedia/vol4/vol4_fig05_bench_powerbox_wiring_gpt.png',
    altFa: 'نقشه سیم‌کشی و شماتیک اتصال حالت بنچ با پاورباکس، J2534 و خطوط پالس GPT1/GPT2',
    captionFa:
      'شکل ۴-۵: دیاگرام سیم‌کشی اتصال Bench با PowerBox و پالس‌های زمانی GPT1/GPT2 بدون نیاز به باز کردن قاب ECU.',
    figureCode: 'FIG-VOL4-05',
    aspectRatio: '16:9',
  },
  vol4_fig09_brick_recovery_flowchart: {
    id: 'vol4_fig09_brick_recovery_flowchart',
    src: '/assets/encyclopedia/vol4/vol4_fig09_brick_recovery_flowchart.png',
    altFa: 'فلوچارت درخت تصمیم مدیریت بحران و احیای ایسیو بریک‌شده',
    captionFa:
      'شکل ۴-۹: الگوریتم سه‌مرحله‌ای مدیریت بحران و پروتکل احیای ایسیو خوابیده/بریک‌شده (از ریکاوری OBD تا مد Boot و پروگرم مستقیم آی‌سی).',
    figureCode: 'FIG-VOL4-09',
    aspectRatio: '16:9',
  },
  vol4_fig10_psu_current_triage_brick: {
    id: 'vol4_fig10_psu_current_triage_brick',
    src: '/assets/encyclopedia/vol4/vol4_fig10_psu_current_triage_brick.png',
    altFa: 'الگوریتم تشخیص سلامت یا بریک بودن ECU از روی جریان مصرفی منبع تغذیه آزمایشگاهی (PSU)',
    captionFa:
      'شکل ۴-۱۰: راهنمای تحلیل جریان مصرفی منبع تغذیه آزمایشگاهی (PSU) جهت تفکیک اتصال کوتاه، قطعی تغذیه، بریک نرم‌افزاری و وضعیت سالم ایسیو.',
    figureCode: 'FIG-VOL4-10',
    aspectRatio: '16:9',
  },
  vol5_winols_3d_map_anatomy: {
    id: 'vol5_winols_3d_map_anatomy',
    src: '/assets/encyclopedia/vol5_winols_3d_map_anatomy.jpg',
    altFa: 'کالبدشکافی سه‌بعدی جداول کالیبراسیون و مپ‌های سطحی در WinOLS',
    captionFa:
      'شکل ۵-۰: نمای ساختار سه‌بعدی سطوح کالیبراسیون در نرم‌افزار WinOLS و تفکیک محورهای RPM، بار موتور و ارتفاع داده.',
    figureCode: 'FIG-VOL5-00',
    aspectRatio: '16:9',
  },
  vol5_fig01_binary_hex_endian: {
    id: 'vol5_fig01_binary_hex_endian',
    src: '/assets/encyclopedia/vol5/vol5_fig01_binary_hex_endian.png',
    altFa: 'اینفوگرافیک سیستم‌های عددی دهدهی، باینری و هگز و تفاوت ترتیب بایت HiLo و LoHi',
    captionFa:
      'شکل ۵-۱: نحوه ذخیره اعداد فیزیکی موتور (مثال 3000 RPM به هگز 0B B8) در حافظه ECU و مقایسه ترتیب بایت HiLo (موتورولا) و LoHi (اینتل).',
    figureCode: 'FIG-VOL5-01',
    aspectRatio: '16:9',
  },
  vol5_fig02_3d_map_factor_offset: {
    id: 'vol5_fig02_3d_map_factor_offset',
    src: '/assets/encyclopedia/vol5/vol5_fig02_3d_map_factor_offset.png',
    altFa: 'کالبدشکافی ساختار سه‌بعدی جداول کالیبراسیون و فرمول Factor و Offset',
    captionFa:
      'شکل ۵-۲: کالبدشکافی ساختار سه‌بعدی جداول ECU و تبدیل مقادیر خام باینری به واحدهای مهندسی با فرمول Physical Value = (Raw x Factor) + Offset.',
    figureCode: 'FIG-VOL5-02',
    aspectRatio: '16:9',
  },
  vol5_fig03_winols_text_2d_3d_real: {
    id: 'vol5_fig03_winols_text_2d_3d_real',
    src: '/assets/encyclopedia/vol5/vol5_fig03_winols_text_2d_3d_real.png',
    altFa: 'محیط نرم‌افزار WinOLS 2.24 در نمایش هم‌زمان سه نمای Text، 2D و 3D',
    captionFa:
      'شکل ۵-۳: نمای سه‌گانه و هم‌گام محیط WinOLS 2.24 — نمایش متنی کدهای هگزادسیمال، شکل‌موج خطی ۲بعدی و سطح سه‌بعدی توپوگرافی مپ.',
    figureCode: 'FIG-VOL5-03',
    aspectRatio: '16:9',
  },
  vol5_fig04_damos_a2l_parameter_tree_real: {
    id: 'vol5_fig04_damos_a2l_parameter_tree_real',
    src: '/assets/encyclopedia/vol5/vol5_fig04_damos_a2l_parameter_tree_real.png',
    altFa: 'پروژه DAMOS و A2L در WinOLS و درخت شاخه‌ای متغیرهای کالیبراسیون بوش',
    captionFa:
      'شکل ۵-۴: پروژه جامع مهندسی DAMOS/A2L در WinOLS — درخت دسته‌بندی مپ‌ها (KFPED، KFMIOP، LAMFA، KFZW، KFLBTS) و پنجره تنظیم ابعاد و فاکتورها.',
    figureCode: 'FIG-VOL5-04',
    aspectRatio: '16:9',
  },
  vol5_fig05_tnm_ecu_kit_2d_3d_real: {
    id: 'vol5_fig05_tnm_ecu_kit_2d_3d_real',
    src: '/assets/encyclopedia/vol5/vol5_fig05_tnm_ecu_kit_2d_3d_real.png',
    altFa: 'محیط نرم‌افزار TNM ECU Kit در استخراج و کالیبراسیون ۲بعدی و ۳بعدی ایسیوهای ایرانی',
    captionFa:
      'شکل ۵-۵: محیط نرم‌افزاری کیت خودرویی TNM — درخت تفکیک خودروها و ایسیوهای ایران‌خودرو و سایپا (زیمنس، کروز CGE، بوش ME7.4.4 و والئو) همراه با نمودار ۲بعدی و مپ ۳بعدی.',
    figureCode: 'FIG-VOL5-05',
    aspectRatio: '16:9',
  },
  vol5_fig06_siemens_fce6_rosetta_stone: {
    id: 'vol5_fig06_siemens_fce6_rosetta_stone',
    src: '/assets/encyclopedia/vol5/vol5_fig06_siemens_fce6_rosetta_stone.png',
    altFa: 'الگوریتم محوریابی FCE6 زیمنس و جدول سنگ روزتای تطبیقی TNM به WinOLS',
    captionFa:
      'شکل ۵-۶: الگوریتم شناسایی محور دور موتور زیمنس با امضای باینری FCE6 و جدول سنگ روزتای تطبیق اسامی مپ‌های TNM با استاندارد بوش/زیمنس در WinOLS.',
    figureCode: 'FIG-VOL5-06',
    aspectRatio: '16:9',
  },
  vol5_fig07_ecm_titanium_vs_winols_real: {
    id: 'vol5_fig07_ecm_titanium_vs_winols_real',
    src: '/assets/encyclopedia/vol5/vol5_fig07_ecm_titanium_vs_winols_real.png',
    altFa: 'مقایسه نرم‌افزار درایورمحور ECM Titanium در برابر مهندسی باینری دستی WinOLS',
    captionFa:
      'شکل ۵-۷: مقایسه تصویری ECM Titanium (درایور خودکار و درصدگیری سریع) با WinOLS (دسترسی مستقیم به بایت‌های خام هگز، کشف مپ‌های پنهان و اصلاح چکسام).',
    figureCode: 'FIG-VOL5-07',
    aspectRatio: '16:9',
  },
  vol5_fig08_8zones_ignition_advance_map: {
    id: 'vol5_fig08_8zones_ignition_advance_map',
    src: '/assets/encyclopedia/vol5/vol5_fig08_8zones_ignition_advance_map.png',
    altFa: 'نقشه حرارتی سه‌بعدی و کالبدشکافی ۸ ناحیه ترمودینامیکی جدول آوانس جرقه',
    captionFa:
      'شکل ۵-۸: نقشه حرارتی سه‌بعدی ۸ ناحیه ترمودینامیکی جدول آوانس جرقه (KFZW) همراه با تعیین حاشیه تغییر امن در نواحی آیدل، کروز، بار جزئی، شتاب‌گیری و اوج گشتاور.',
    figureCode: 'FIG-VOL5-08',
    aspectRatio: '16:9',
  },
  vol5_fig09_speed_density_vs_torque_based: {
    id: 'vol5_fig09_speed_density_vs_torque_based',
    src: '/assets/encyclopedia/vol5/vol5_fig09_speed_density_vs_torque_based.png',
    altFa: 'دیاگرام مقایسه معماری کنترل موتور Speed-Density در برابر Torque-Based بوش',
    captionFa:
      'شکل ۵-۹: مقایسه جامع معماری Speed-Density (زیمنس/والئو بر پایه سنسور MAP و جدول VE) در برابر سیستم گشتاور-محور بوش ME7/ME17 (KFPED -> KFMIOP -> LDRXN -> LAMFA/KFZW).',
    figureCode: 'FIG-VOL5-09',
    aspectRatio: '16:9',
  },
  vol5_fig10_draper_knock_egt_bts_model: {
    id: 'vol5_fig10_draper_knock_egt_bts_model',
    src: '/assets/encyclopedia/vol5/vol5_fig10_draper_knock_egt_bts_model.png',
    altFa: 'فیزیک تشدید ناک با فرمول دریپر و مدل ریاضی تخمین دمای اگزوز EGT و حفاظت قطعات BTS',
    captionFa:
      'شکل ۵-۱۰: فیزیک امواج صوتی ناک سیلندر و محاسبه فرکانس تشدید با فرمول دریپر (~۷.۳ کیلوهرتز برای TU5) در کنار ناظر ریاضی دمای اگزوز (EGT Observer) و فعال‌سازی جداول BTS.',
    figureCode: 'FIG-VOL5-10',
    aspectRatio: '16:9',
  },
  vol6_transmission_al4_esp: {
    id: 'vol6_transmission_al4_esp',
    src: '/assets/encyclopedia/vol6_transmission_al4_esp.jpg',
    altFa: 'نمای مهندسی یکپارچه هیدرولیک گیربکس اتوماتیک AL4، تورک‌کانورتر، کلاچ TCC و شبکه پایداری ESP',
    captionFa:
      'شکل ۶-۰: نمای مرجع یکپارچه مدار هیدرولیک ساعت گیربکس AL4، مبدل گشتاور و پیوند شبکه کنترل پایداری شاسی (ESP).',
    figureCode: 'FIG-VOL6-00',
    aspectRatio: '16:9',
  },
  vol6_fig01_at_cvt_dct_comparison: {
    id: 'vol6_fig01_at_cvt_dct_comparison',
    src: '/assets/encyclopedia/vol6/vol6_fig01_at_cvt_dct_comparison.png',
    altFa: 'مقایسه ساختاری سه معماری اصلی گیربکس اتوماتیک شامل سیاره‌ای AT، پولی و تسمه فولادی CVT و دوکلاچه DCT',
    captionFa:
      'شکل ۶-۱: مقایسه معماری مکانیکی سه نسل اصلی گیربکس‌های اتوماتیک (AT سیاره‌ای، CVT پولی و تسمه فولادی، و دوکلاچه DCT).',
    figureCode: 'FIG-VOL6-01',
    aspectRatio: '16:9',
  },
  vol6_fig02_torque_converter_cutaway: {
    id: 'vol6_fig02_torque_converter_cutaway',
    src: '/assets/encyclopedia/vol6/vol6_fig02_torque_converter_cutaway.jpg',
    altFa: 'نمای برش‌خورده واقعی مبدل گشتاور هیدرولیکی با نمایش پره‌های پمپ، توربین، استاتور و فنر میراگر کلاچ قفل‌شونده TCC',
    captionFa:
      'شکل ۶-۲: کالبدشکافی واقعی مبدل گشتاور (Torque Converter)؛ اجزای هیدرولیکی (پمپ، توربین و استاتور) و مجموعه میراگر کلاچ قفل‌شونده (TCC).',
    figureCode: 'FIG-VOL6-02',
    aspectRatio: '4:3',
  },
  vol6_fig03_al4_valve_body_solenoids: {
    id: 'vol6_fig03_al4_valve_body_solenoids',
    src: '/assets/encyclopedia/vol6/vol6_fig03_al4_valve_body_solenoids.jpg',
    altFa: 'عکس واقعی کارگاهی از بلوک سوپاپ هیدرولیک (Valve Body) و شیربرقی‌های خطی PWM کنترل فشار گیربکس اتوماتیک',
    captionFa:
      'شکل ۶-۳: نمای واقعی کارگاهی بلوک سوپاپ هیدرولیک (ساعت گیربکس) و چیدمان شیربرقی‌های خطی PWM کنترل فشار خط و کلاچ‌ها (مرجع مقایسه با شیربرقی‌های EVM و EVLU در AL4).',
    figureCode: 'FIG-VOL6-03',
    aspectRatio: '4:3',
  },
  vol6_fig04_at_hydraulic_circuit_slip: {
    id: 'vol6_fig04_at_hydraulic_circuit_slip',
    src: '/assets/encyclopedia/vol6/vol6_fig04_at_hydraulic_circuit_slip.png',
    altFa: 'دیاگرام مدار هیدرولیک گیربکس اتوماتیک از کارتر و اویل‌پمپ تا رگولاتور فشار خط، شیربرقی‌های PWM، کلاچ‌ها و مدار TCC با نقاط تست فشار',
    captionFa:
      'شکل ۶-۴: مسیر جریان فشار هیدرولیک (ATF) در گیربکس اتوماتیک، پورت‌های تست فشار گیج و نقاط کلیدی نشتی داخلی منجر به لغزش (Slip) و تقه.',
    figureCode: 'FIG-VOL6-04',
    aspectRatio: '16:9',
  },
  vol6_fig05_cvt_pulleys_pushbelt_real: {
    id: 'vol6_fig05_cvt_pulleys_pushbelt_real',
    src: '/assets/encyclopedia/vol6/vol6_fig05_cvt_pulleys_pushbelt_real.jpg',
    altFa: 'عکس واقعی کارگاهی پولی‌های مخروطی اولیه و ثانویه و تسمه فولادی فشاری در گیربکس CVT',
    captionFa:
      'شکل ۶-۵: نمای واقعی کارگاهی پولی‌های مخروطی اولیه و ثانویه به همراه تسمه فولادی فشاری (Steel Pushbelt) در گیربکس CVT.',
    figureCode: 'FIG-VOL6-05',
    aspectRatio: '4:3',
  },
  vol6_fig06_dct_mechatronic_cutaway: {
    id: 'vol6_fig06_dct_mechatronic_cutaway',
    src: '/assets/encyclopedia/vol6/vol6_fig06_dct_mechatronic_cutaway.jpg',
    altFa: 'نمای برش‌خورده واقعی گیربکس دوکلاچه DCT با نمایش بسته کلاچ‌های هم‌محور K1/K2 و واحد مکاترونیک جانبی',
    captionFa:
      'شکل ۶-۶: نمای برش‌خورده واقعی گیربکس دوکلاچه (DCT)؛ بسته کلاچ‌های چندصفحه‌ای هم‌محور و واحد مکاترونیک/TCU متصل به پوسته.',
    figureCode: 'FIG-VOL6-06',
    aspectRatio: '4:3',
  },
  vol6_fig07_esp_understeer_oversteer: {
    id: 'vol6_fig07_esp_understeer_oversteer',
    src: '/assets/encyclopedia/vol6/vol6_fig07_esp_understeer_oversteer.png',
    altFa: 'دیاگرام دینامیک خودرو برای اصلاح کم‌فرمانی با ترمز چرخ عقب داخلی و اصلاح بیش‌فرمانی با ترمز چرخ جلوی بیرونی توسط ESP',
    captionFa:
      'شکل ۶-۷: منطق دقیق ترمزگیری تکی و انتخابی سامانه ESP در پیچ چپ؛ ترمز چرخ عقب داخلی (RL) برای مهار کم‌فرمانی (Understeer) در برابر ترمز چرخ جلوی بیرونی (FR) برای مهار بیش‌فرمانی (Oversteer).',
    figureCode: 'FIG-VOL6-07',
    aspectRatio: '16:9',
  },
  vol6_fig08_abs_esp_hcu_real: {
    id: 'vol6_fig08_abs_esp_hcu_real',
    src: '/assets/encyclopedia/vol6/vol6_fig08_abs_esp_hcu_real.jpg',
    altFa: 'عکس واقعی کارگاهی بلوک هیدرولیک ABS/ESP با نمایش منیفولد آلومینیومی، آرمیچر پمپ برگشت و ردیف شیربرقی‌های ورودی و خروجی',
    captionFa:
      'شکل ۶-۸: نمای واقعی بلوک کنترل هیدرولیک ترمز (ABS/ESP HCU)؛ بلوک آلومینیومی مجاری، آرمیچر پمپ برگشت فشار قوی و ساقه‌های شیربرقی‌های ورودی/خروجی.',
    figureCode: 'FIG-VOL6-08',
    aspectRatio: '4:3',
  },
  vol6_fig09_eps_sas_adas_bridge: {
    id: 'vol6_fig09_eps_sas_adas_bridge',
    src: '/assets/encyclopedia/vol6/vol6_fig09_eps_sas_adas_bridge.png',
    altFa: 'دیاگرام معماری فرمان برقی EPS، سنسور نقطه صفر SAS، بلوک ESP و پل ارتباطی CAN-Bus به رادار و دوربین ADAS برای اجرای AEB و LKA',
    captionFa:
      'شکل ۶-۹: معماری یکپارچه فرمان برقی (EPS)، سنسور زاویه فرمان (SAS) و بلوک ESP روی گذرگاه CAN-Bus و نحوه دریافت فرامین AEB و LKA از سامانه‌های ADAS (پل جلد ۷) و ترمز احیاکننده (پل جلد ۸).',
    figureCode: 'FIG-VOL6-09',
    aspectRatio: '16:9',
  },
  vol6_fig10_epb_caliper_service_mode: {
    id: 'vol6_fig10_epb_caliper_service_mode',
    src: '/assets/encyclopedia/vol6/vol6_fig10_epb_caliper_service_mode.png',
    altFa: 'نمای برش‌خورده مکانیکی کالیپر ترمز پارک برقی EPB با موتور DC، چرخ‌دنده سیاره‌ای، شفت مارپیچ و هشدار کارگاهی حالت سرویس دیاگ',
    captionFa:
      'شکل ۶-۱۰: کالبدشکافی مکانیکی کالیپر ترمز پارک برقی (EPB Motor-on-Caliper) شامل موتور DC، چرخ‌دنده کاهنده سیاره‌ای، شفت و مهره مارپیچ (Spindle Nut) و مقایسه ایمنی حالت سرویس دیاگ با فشار مکانیکی مخرب.',
    figureCode: 'FIG-VOL6-10',
    aspectRatio: '16:9',
  },
  vol6_ev_hv_bms_inverter: {
    id: 'vol6_ev_hv_bms_inverter',
    src: '/assets/encyclopedia/vol6_ev_hv_bms_inverter.jpg',
    altFa: 'نقشه جامع سیستم ولتاژ بالای خودروهای هیبریدی و برقی شامل پک باتری، پلاگ سرویس MSD، کنتاکتورهای پیش‌شارژ و اینورتر',
    captionFa:
      'شکل ۸-۰: معماری سیستم ولتاژ بالا در خودروهای برقی و هیبریدی (پک باتری · پلاگ سرویس MSD · کنتاکتورهای Pre-charge · اینورتر)',
    figureCode: 'FIG-VOL8-00',
    aspectRatio: '16:9',
  },
  vol8_fig01_hv_safety_ppe_kit: {
    id: 'vol8_fig01_hv_safety_ppe_kit',
    src: '/assets/encyclopedia/vol8/vol8_fig01_hv_safety_ppe_kit.jpg',
    altFa: 'تجهیزات حفاظت فردی کار روی خودروهای ولتاژ بالا شامل دستکش لاتکس عایق کلاس صفر ۱۰۰۰ ولت، روکش چرمی محافظ، کیف نگهداری و مولتی‌متر رده حفاظتی CAT III',
    captionFa:
      'شکل ۸-۱: کیت استاندارد حفاظت فردی (PPE) ولتاژ بالا — دستکش لاتکس کلاس ۰ (IEC 60903 — ۱۰۰۰ ولت)، دستکش چرمی محافظ رویه، کیسه نگهداری و مولتی‌متر ایمنی در کارگاه خودروی برقی',
    figureCode: 'FIG-VOL8-01',
    aspectRatio: '4:3',
  },
  vol8_fig02_hv_floating_msd_hvil_precharge: {
    id: 'vol8_fig02_hv_floating_msd_hvil_precharge',
    src: '/assets/encyclopedia/vol8/vol8_fig02_hv_floating_msd_hvil_precharge.png',
    altFa: 'دیاگرام شماتیک سیستم ایزوله شناور IT ولتاژ بالا شامل تقسیم پک توسط کلید MSD، حلقه اینترلاک HVIL و سه کنتاکتور جعبه BDU با مقاومت پیش‌شارژ',
    captionFa:
      'شکل ۸-۲: کالبدشکافی مدار شناور ایزوله (Floating IT System)، تقسیم ولتاژ با پلاگ MSD، حلقه ۱۲ ولت اینترلاک (HVIL) و مدار پیش‌شارژ خازن DC-Link',
    figureCode: 'FIG-VOL8-02',
    aspectRatio: '16:9',
  },
  vol8_fig03_orange_msd_service_plug: {
    id: 'vol8_fig03_orange_msd_service_plug',
    src: '/assets/encyclopedia/vol8/vol8_fig03_orange_msd_service_plug.jpg',
    altFa: 'نمای واقعی کلید قطع سرویس دستی نارنجی MSD و برچسب هشدار ولتاژ بالا و کابل‌های خرطومی نارنجی روی پک باتری واقعی خودروی هیبریدی',
    captionFa:
      'شکل ۸-۳: نمای واقعی کارگاهی پک باتری ولتاژ بالا با کلید قطع سرویس دستی نارنجی (MSD Service Plug)، برچسب اخطار ایمنی کارخانه و خروجی کابل‌های قدرت Class B',
    figureCode: 'FIG-VOL8-03',
    aspectRatio: '4:3',
  },
  vol8_fig04_hev_phev_erev_bev_topologies: {
    id: 'vol8_fig04_hev_phev_erev_bev_topologies',
    src: '/assets/encyclopedia/vol8/vol8_fig04_hev_phev_erev_bev_topologies.png',
    altFa: 'نمودار مقایسه پنج توپولوژی قوای محرکه الکتریکی‌شده MHEV 48V، سری/EREV، هیبرید موازی، پلاگین هیبرید DHT و تمام‌برقی BEV به همراه شبکه کنترلرهای VCU/HCU/MCU/BMS',
    captionFa:
      'شکل ۸-۴: مقایسه کامل پنج معماری قوای محرکه الکتریکی‌شده (MHEV / Series-EREV / Parallel HEV / PHEV DHT / BEV) و زنجیره توزیع فرمان در شبکه CAN-FD',
    figureCode: 'FIG-VOL8-04',
    aspectRatio: '16:9',
  },
  vol8_fig05_ev_battery_pack_modules_bms: {
    id: 'vol8_fig05_ev_battery_pack_modules_bms',
    src: '/assets/encyclopedia/vol8/vol8_fig05_ev_battery_pack_modules_bms.jpg',
    altFa: 'نمای واقعی پک باتری لیتیوم‌یون بازشده خودروی برقی شامل ماژول‌های سلولی سری، باس‌بارهای فشارقوی و برد کنترل BMS در پوسته آلومینیومی',
    captionFa:
      'شکل ۸-۵: کالبدشکافی واقعی پک باتری ولتاژ بالای خودروی برقی — چیدمان ماژول‌های منشوری، شینه‌های اتصال سری، دسته‌سیم پایش سلول و واحد مرکزی BMS روی سینی آلومینیومی خنک‌شونده',
    figureCode: 'FIG-VOL8-05',
    aspectRatio: '4:3',
  },
  vol8_fig06_lfp_vs_nmc_curves_balancing: {
    id: 'vol8_fig06_lfp_vs_nmc_curves_balancing',
    src: '/assets/encyclopedia/vol8/vol8_fig06_lfp_vs_nmc_curves_balancing.png',
    altFa: 'مقایسه منحنی ولتاژ در برابر درصد شارژ شیمی NMC در برابر فلات تخت LFP، ساختار سری موازی 100S2P و مدار بالانس پسیو در برابر اکتیو',
    captionFa:
      'شکل ۸-۶: مقایسه مهندسی منحنی ولتاژ-SOC شیمی LFP در برابر NMC (چالش فلات تخت LFP)، محاسبه پیکربندی ماژولار 100S2P و تفاوت بالانس پسیو با اکتیو',
    figureCode: 'FIG-VOL8-06',
    aspectRatio: '16:9',
  },
  vol8_fig07_p0aa6_isolation_fault_tree: {
    id: 'vol8_fig07_p0aa6_isolation_fault_tree',
    src: '/assets/encyclopedia/vol8/vol8_fig07_p0aa6_isolation_fault_tree.png',
    altFa: 'درخت تصمیم‌گیری و فلوچارت مرحله‌به‌مرحله عیب‌یابی کد خطای افت ایزولاسیون P0AA6 با استفاده از مگااهم‌متر ۵۰۰ ولت',
    captionFa:
      'شکل ۸-۷: درخت تصمیم‌گیری ایمن عیب‌یابی خطای افت ایزولاسیون P0AA6 (< 500 Ω/V) — از بی‌برق‌سازی ۵ مرحله‌ای تا تفکیک کمپرسور کولر برقی، بخاری PTC، OBC و اینورتر',
    figureCode: 'FIG-VOL8-07',
    aspectRatio: '16:9',
  },
  vol8_fig08_inverter_igbt_sic_pmsm_regen: {
    id: 'vol8_fig08_inverter_igbt_sic_pmsm_regen',
    src: '/assets/encyclopedia/vol8/vol8_fig08_inverter_igbt_sic_pmsm_regen.png',
    altFa: 'شماتیک اینورتر کششی ۶ سوئیچ سه‌فاز IGBT و SiC، تغذیه موتور سنکرون PMSM، فیدبک سنسور رزولور به MCU و مسیر دوسویه ترمز احیاکننده و iBooster',
    captionFa:
      'شکل ۸-۸: معماری الکترونیک قدرت اینورتر کششی سه‌فاز (۶ سوئیچ IGBT / SiC)، کنترل برداری FOC با فیدبک رزولور و هماهنگی ترمز احیاکننده با iBooster / ESP',
    figureCode: 'FIG-VOL8-08',
    aspectRatio: '16:9',
  },
  vol8_fig09_ev_inverter_ebrake_motor_real: {
    id: 'vol8_fig09_ev_inverter_ebrake_motor_real',
    src: '/assets/encyclopedia/vol8/vol8_fig09_ev_inverter_ebrake_motor_real.jpg',
    altFa: 'نمای برش‌خورده واقعی محور محرک الکتریکی E-Axle شامل موتور برقی PMSM، چرخ‌دنده‌های کاهنده مارپیچ، دیفرانسیل، پره‌های خنک‌کاری مایع و سه ترمینال نارنجی فازهای U و V و W',
    captionFa:
      'شکل ۸-۹: نمای برش‌خورده واقعی محور محرک الکتریکی یکپارچه (E-Axle) — استاتور و روتور موتور کششی، گیربکس کاهنده تک‌سرعته، دیفرانسیل و سه ترمینال نارنجی سه‌فاز U/V/W',
    figureCode: 'FIG-VOL8-09',
    aspectRatio: '4:3',
  },
  vol8_fig10_charging_dcdc_obc_ccs2_gbt_pinout: {
    id: 'vol8_fig10_charging_dcdc_obc_ccs2_gbt_pinout',
    src: '/assets/encyclopedia/vol8/vol8_fig10_charging_dcdc_obc_ccs2_gbt_pinout.png',
    altFa: 'نقشه تبدیل توان شامل مبدل کاهنده DC-DC به باتری ۱۲ ولت، شارژر داخلی OBC و پین‌اوت استاندارد سوکت‌های شارژ Type 2، CCS2 و GB/T DC',
    captionFa:
      'شکل ۸-۱۰: مسیرهای مبدل کاهنده DC-DC (جایگزین دینام) و شارژر داخلی OBC در کنار نقشه پین‌اوت دقیق استانداردهای Type 2 AC، CCS2 و GB/T 20234.3 DC',
    figureCode: 'FIG-VOL8-10',
    aspectRatio: '16:9',
  },
  vol9_dyno_roller_crossover: {
    id: 'vol9_dyno_roller_crossover',
    src: '/assets/encyclopedia/vol9_dyno_roller_crossover.jpg',
    altFa: 'شماتیک مکانیکی غلتک داینومتر اینرسی، انکودر دور نوری، حلقه تلفات Coast-Down و نقطه تقاطع ۵۲۵۲ RPM',
    captionFa:
      'شکل ۹-۰: شماتیک مکانیکی غلتک داینومتر اینرسی، انکودر دور، حلقه افت انتقال قدرت (Coast-Down) و تقاطع ۵۲۵۲ RPM (معادل ۷۰۲۴ RPM در واحد PS و ۷۱۲۷ RPM در اسب‌بخار متریک)',
    figureCode: 'FIG-VOL9-00',
    aspectRatio: '16:9',
  },
  vol9_fig01_chassis_dyno_strapping_real: {
    id: 'vol9_fig01_chassis_dyno_strapping_real',
    src: '/assets/encyclopedia/vol9/vol9_fig01_chassis_dyno_strapping_real.jpg',
    altFa: 'نمای واقعی استقرار خودرو روی غلتک‌های داینومتر شاسی همراه با دمنده بزرگ هوای روبه‌رو، کنسول تله‌متری و محدوده مهار ایمن چرخ‌ها',
    captionFa:
      'شکل ۹-۱: نمای واقعی آزمایشگاه داینومتر شاسی — قرارگیری چرخ محرک در گهواره غلتک‌های دوتایی، فن پرقدرت شبیه‌ساز باد جاده روبه‌روی جلوپنجره برای مهار Heat Soak و مانیتور تله‌متری لحظه‌ای',
    figureCode: 'FIG-VOL9-01',
    aspectRatio: '4:3',
  },
  vol9_fig02_inertia_vs_eddy_current_dyno: {
    id: 'vol9_fig02_inertia_vs_eddy_current_dyno',
    src: '/assets/encyclopedia/vol9/vol9_fig02_inertia_vs_eddy_current_dyno.jpg',
    altFa: 'دیاگرام برش‌خورده مقایسه معماری داینومتر اینرسی تک‌غلتک با انکودر نوری در برابر داینومتر ترمز جریان گردابی دورول با لودسل',
    captionFa:
      'شکل ۹-۲: مقایسه مهندسی معماری داینوهای شاسی — داینومتر اینرسی تک‌غلتک (Single Roller) با فلایویل و انکودر نوری (τ = I·α) در برابر داینومتر بارگذار جریان گردابی (Eddy Current) دوغلتکی با لودسل',
    figureCode: 'FIG-VOL9-02',
    aspectRatio: '16:9',
  },
  vol9_fig03_5252_crossover_coastdown: {
    id: 'vol9_fig03_5252_crossover_coastdown',
    src: '/assets/encyclopedia/vol9/vol9_fig03_5252_crossover_coastdown.jpg',
    altFa: 'نمودار منحنی گشتاور و توان روی داینو با نقطه تقاطع ۵۲۵۲ RPM، معادل ۷۱۲۷/۷۰۲۴ RPM و ناحیه سایه‌دار تلفات Coast-Down بین BHP و WHP',
    captionFa:
      'شکل ۹-۳: تقاطع فیزیکی منحنی گشتاور و توان در ۵۲۵۲ RPM (امپریال) و معادل ۷۱۲۷ / ۷۰۲۴ / ۹۵۴۹ RPM در سیستم متریک، به‌همراه تفکیک توان سر میل‌لنگ (BHP) از توان سر چرخ (WHP) با تست Coast-Down',
    figureCode: 'FIG-VOL9-03',
    aspectRatio: '16:9',
  },
  vol9_fig04_smoothing0_vs_smoothing5: {
    id: 'vol9_fig04_smoothing0_vs_smoothing5',
    src: '/assets/encyclopedia/vol9/vol9_fig04_smoothing0_vs_smoothing5.jpg',
    altFa: 'مقایسه دوپنلی گراف داینو با فیلتر هموارسازی Smoothing 0 که سه افت تیز عیب را نشان می‌دهد در برابر Smoothing 5 که عیوب را پنهان می‌کند',
    captionFa:
      'شکل ۹-۴: مقایسه فیلتر هموارسازی — در Smoothing = 0 سه فرورفتگی تیز ناشی از ناک و میس‌فایر کاملاً آشکارند، اما در Smoothing = 5 فیلتر سنگین منحنی را اتو کشیده و امضای خرابی را پنهان می‌سازد',
    figureCode: 'FIG-VOL9-04',
    aspectRatio: '16:9',
  },
  vol9_fig05_heat_soak_3_runs_iat: {
    id: 'vol9_fig05_heat_soak_3_runs_iat',
    src: '/assets/encyclopedia/vol9/vol9_fig05_heat_soak_3_runs_iat.jpg',
    altFa: 'نمودار دوطبقه هم‌زمان اشباع حرارتی Heat Soak در ۳ ران متوالی شامل افت پلکانی توان WHP در بالا و صعود دمای هوای ورودی IAT در پایین',
    captionFa:
      'شکل ۹-۵: امضای اشباع حرارتی (Heat Soak) در سه ران متوالی (Run 1 تا Run 3) — هم‌گام با صعود دمای هوای ورودی (IAT) به بالای ۶۲ درجه سانتی‌گراد، ECU آوانس را ریتارد کرده و توان چرخ ۶ تا ۱۰ درصد افت می‌کند',
    figureCode: 'FIG-VOL9-05',
    aspectRatio: '16:9',
  },
  vol9_fig06_afr_transport_delay_knock_retard: {
    id: 'vol9_fig06_afr_transport_delay_knock_retard',
    src: '/assets/encyclopedia/vol9/vol9_fig06_afr_transport_delay_knock_retard.jpg',
    altFa: 'تله‌متری سه‌کاناله هم‌زمان گشتاور، ریتارد ناک و تأخیر انتقال گاز اگزوز Transport Delay روی سنسور وایدبند انتهای اگزوز',
    captionFa:
      'شکل ۹-۶: کالبدشکافی تأخیر انتقال (Transport Delay) — اسپایک ریتارد ناک و افت گشتاور دقیقاً در ۴۰۰۰ RPM رخ می‌دهند، اما موج رقیق‌شدن AFR در وایدبند انتهای اگزوز به‌دلیل تاخیر زمانی حدود ۳۵۰ میلی‌ثانیه به ۴۶۰۰ RPM شیفت می‌یابد',
    figureCode: 'FIG-VOL9-06',
    aspectRatio: '16:9',
  },
  vol9_fig07_wideband_lsu49_aem_kit: {
    id: 'vol9_fig07_wideband_lsu49_aem_kit',
    src: '/assets/encyclopedia/vol9/vol9_fig07_wideband_lsu49_aem_kit.jpg',
    altFa: 'نمایشگر دیجیتال وایدبند AEM X-Series مبتنی بر سنسور اکسیژن پهن‌باند Bosch LSU 4.9 برای اندازه‌گیری دقیق AFR و Lambda روی داینو',
    captionFa:
      'شکل ۹-۷: نمایشگر مرجع وایدبند AEM X-Series (سازگار با سنسور پهن‌باند Bosch LSU 4.9) — ابزار استاندارد خوانش پیوسته AFR و انتقال خروجی آنالوگ 0–5V یا CAN به سیستم دیتالاگ داینو',
    figureCode: 'FIG-VOL9-07',
    aspectRatio: '4:3',
  },
  vol9_fig08_plex_knock_monitor_kit: {
    id: 'vol9_fig08_plex_knock_monitor_kit',
    src: '/assets/encyclopedia/vol9/vol9_fig08_plex_knock_monitor_kit.jpg',
    altFa: 'کیت واقعی دستگاه پایش آکوستیک ناک Plex Knock Monitor V3 با نمودار طیف فرکانس FFT و سنسورهای پیزوالکتریک بوش',
    captionFa:
      'شکل ۹-۸: کیت حرفه‌ای پایش صوتی کوبش Plex Knock Monitor V3 — نمایشگر طیف فرکانس زنده FFT برای جداسازی فرکانس ناک دریپر (Draper Frequency) همراه با دو سنسور پیزوالکتریک پهن‌باند بوش',
    figureCode: 'FIG-VOL9-08',
    aspectRatio: '4:3',
  },
  vol9_fig09_golden_visual_fault_signatures: {
    id: 'vol9_fig09_golden_visual_fault_signatures',
    src: '/assets/encyclopedia/vol9/vol9_fig09_golden_visual_fault_signatures.jpg',
    altFa: 'جدول تصویری کلید طلایی تشخیص ۴ امضای عیوب روی گراف داینو شامل سقوط سوپاپ، میس‌فایر جرقه، لغزش کلاچ/CVT و مداخله گشتاور دریچه برقی',
    captionFa:
      'شکل ۹-۹: کلید طلایی بصری تشخیص ۴ خانواده خطا روی منحنی داینو — ۱) سقوط عمودی Valve Float، ۲) دندانه‌های تیز Ignition Misfire، ۳) افزایش بی‌ثمر دور در لغزش کلاچ/TCC/CVT، ۴) فلات صاف ETC Torque Intervention',
    figureCode: 'FIG-VOL9-09',
    aspectRatio: '16:9',
  },
  vol9_fig10_dragy_gps_telemetry: {
    id: 'vol9_fig10_dragy_gps_telemetry',
    src: '/assets/encyclopedia/vol9/vol9_fig10_dragy_gps_telemetry.jpg',
    altFa: 'تجهیز تله‌متری ماهواره‌ای باکس Dragy GPS برای ثبت شتاب واقعی جاده و اعتبارسنجی شیب مجاز ±1%',
    captionFa:
      'شکل ۹-۱۰: باکس تله‌متری ماهواره‌ای پرسرعت Dragy GPS — ابزار ممیزی شتاب واقعی در جاده (۰–۱۰۰ و ۱۰۰–۲۰۰ km/h) با شرط اعتبار شیب مجاز ±1% (Valid Slope) جهت تطبیق نتایج داینو با جاده',
    figureCode: 'FIG-VOL9-10',
    aspectRatio: '4:3',
  },
};

// ============================================================================
// 2. DYNO CHART WIDGETS (NATIVE ECHARTS)
// ============================================================================

/** (1) TU5 Hornet Stage 1 AFR vs RPM Curve (Chapter 1 & Chapter 9) */
export function buildTu5HornetStage1AfrDynoPayload(): VisualRenderPayload {
  return {
    rendererType: 'native-dyno',
    skillId: 'dyno-tu5-hornet-stage1-afr',
    skillVersion: 1,
    status: 'approved',
    data: {
      stageLabel: 'Stage 1 Hornet Cam + Wideband AFR',
      vehicleModel: 'Peugeot 206 / 207 TU5 (میل‌سوپاپ استیج ۱ هورنت)',
      ecuModel: 'Bosch ME7.4.4 / ME7.4.5',
      peakTunedHp: 128.4,
      peakStockHp: 108.5,
      peakTunedTorqueNm: 158.0,
      peakStockTorqueNm: 141.5,
      torqueUnit: 'Nm',
      points: [
        { rpm: 2000, stockHp: 34.5, tunedHp: 38.2, stockTorqueNm: 121, tunedTorqueNm: 134, stockAfr: 13.8, tunedAfr: 12.4 },
        { rpm: 2500, stockHp: 46.2, tunedHp: 51.8, stockTorqueNm: 130, tunedTorqueNm: 145.5, stockAfr: 13.5, tunedAfr: 12.3 },
        { rpm: 3000, stockHp: 58.6, tunedHp: 65.4, stockTorqueNm: 137, tunedTorqueNm: 153, stockAfr: 13.3, tunedAfr: 12.2 },
        { rpm: 3500, stockHp: 69.8, tunedHp: 78.2, stockTorqueNm: 140, tunedTorqueNm: 157, stockAfr: 13.2, tunedAfr: 12.2 },
        { rpm: 3800, stockHp: 76.5, tunedHp: 85.4, stockTorqueNm: 141.5, tunedTorqueNm: 158, stockAfr: 13.1, tunedAfr: 12.3 },
        { rpm: 4500, stockHp: 89.2, tunedHp: 100.6, stockTorqueNm: 139, tunedTorqueNm: 157, stockAfr: 13.6, tunedAfr: 12.5 },
        { rpm: 5200, stockHp: 100.8, tunedHp: 114.8, stockTorqueNm: 136, tunedTorqueNm: 155, stockAfr: 14.1, tunedAfr: 12.6 },
        { rpm: 5800, stockHp: 108.5, tunedHp: 124.2, stockTorqueNm: 131.5, tunedTorqueNm: 150.5, stockAfr: 14.3, tunedAfr: 12.7 },
        { rpm: 6400, stockHp: 106.0, tunedHp: 128.4, stockTorqueNm: 116.5, tunedTorqueNm: 141, stockAfr: 14.5, tunedAfr: 12.6 },
      ],
    },
  };
}

/** (2) Dena+ Turbo ACS Stock vs Calibrated AFR & Boost Curve (Chapter 9 & Chapter 18) */
export function buildDenaTurboAcsDynoPayload(): VisualRenderPayload {
  return {
    rendererType: 'native-dyno',
    skillId: 'dyno-dena-turbo-acs-boost-afr',
    skillVersion: 1,
    status: 'approved',
    data: {
      stageLabel: 'ACS Stage 1 (Boost +15% · AFR 11.2 · EGT Untouched)',
      vehicleModel: 'IKCO Dena+ Turbo (EF7-TC 1.7L)',
      ecuModel: 'ACS (16-bit 255 HiLo)',
      peakTunedHp: 174.5,
      peakStockHp: 149.0,
      peakTunedTorqueNm: 252.0,
      peakStockTorqueNm: 215.0,
      torqueUnit: 'Nm',
      points: [
        { rpm: 2000, stockHp: 52.0, tunedHp: 59.5, stockTorqueNm: 183, tunedTorqueNm: 209, stockBoostBar: 0.45, tunedBoostBar: 0.52, stockAfr: 14.4, tunedAfr: 12.6 },
        { rpm: 2500, stockHp: 74.0, tunedHp: 85.4, stockTorqueNm: 208, tunedTorqueNm: 240, stockBoostBar: 0.68, tunedBoostBar: 0.78, stockAfr: 13.8, tunedAfr: 11.8 },
        { rpm: 3000, stockHp: 91.8, tunedHp: 107.6, stockTorqueNm: 215, tunedTorqueNm: 252, stockBoostBar: 0.75, tunedBoostBar: 0.88, stockAfr: 13.1, tunedAfr: 11.4 },
        { rpm: 3500, stockHp: 106.6, tunedHp: 124.6, stockTorqueNm: 214, tunedTorqueNm: 250, stockBoostBar: 0.74, tunedBoostBar: 0.88, stockAfr: 12.6, tunedAfr: 11.3 },
        { rpm: 4000, stockHp: 119.6, tunedHp: 140.1, stockTorqueNm: 210, tunedTorqueNm: 246, stockBoostBar: 0.72, tunedBoostBar: 0.86, stockAfr: 12.3, tunedAfr: 11.2 },
        { rpm: 4500, stockHp: 131.3, tunedHp: 153.8, stockTorqueNm: 205, tunedTorqueNm: 240, stockBoostBar: 0.68, tunedBoostBar: 0.84, stockAfr: 12.1, tunedAfr: 11.2 },
        { rpm: 5000, stockHp: 141.0, tunedHp: 165.9, stockTorqueNm: 198, tunedTorqueNm: 233, stockBoostBar: 0.62, tunedBoostBar: 0.80, stockAfr: 12.0, tunedAfr: 11.1 },
        { rpm: 5500, stockHp: 149.0, tunedHp: 174.5, stockTorqueNm: 190, tunedTorqueNm: 223, stockBoostBar: 0.56, tunedBoostBar: 0.75, stockAfr: 11.9, tunedAfr: 11.1 },
        { rpm: 6000, stockHp: 142.5, tunedHp: 171.2, stockTorqueNm: 167, tunedTorqueNm: 200, stockBoostBar: 0.48, tunedBoostBar: 0.69, stockAfr: 11.9, tunedAfr: 11.0 },
      ],
    },
  };
}

// ============================================================================
// 3. WINOLS 2.24 CALIBRATION MAP WIDGETS (STRICT NULL + SAFETY DISCLAIMER)
// ============================================================================

/** (1) Siemens Spark Advance 12x16 Sample Matrix (Factor 0.375, Offset -48) */
export function buildSiemensSparkWinolsPayload(): VisualRenderPayload {
  return {
    rendererType: 'native-winols',
    skillId: 'winols-siemens-spark-12x16',
    skillVersion: 1,
    status: 'approved',
    data: {
      mapCode: 'SIEMENS_SPARK_ADVANCE (نمونه ۱۲×۱۶ — اصلاح چاله جرقه)',
      hexAddress: STRICT_NULL_PLACEHOLDER,
      factorOffset: 'Factor: 0.375 | Offset: -48 (Physical °BTDC = Raw × 0.375 - 48)',
      unit: '°BTDC',
      bitWidth: '8-bit / 16-bit LoHi',
      byteOrder: 'LoHi',
      ecuPlatform: 'Siemens CG / SSAT (XU7 / Pride / Tiba)',
      safetyDisclaimerFa: WINOLS_SAFETY_DISCLAIMER_FA,
      rpmAxis: [1000, 1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000, 5500, 6000],
      loadAxis: [25, 45, 65, 80, 95],
      stockMatrix: [
        [10.5, 14.3, 18.0, 22.5, 25.5, 27.8, 29.3, 30.8, 31.5, 32.3, 33.0],
        [9.0, 12.8, 16.5, 19.5, 22.5, 24.8, 26.3, 27.8, 28.5, 29.3, 30.0],
        [7.5, 10.5, 13.5, 16.5, 18.8, 21.0, 22.5, 24.0, 25.5, 26.3, 27.0],
        [6.0, 8.3, 10.5, 12.0, 14.3, 16.5, 18.8, 20.3, 21.8, 22.5, 23.3],
        [4.5, 6.8, 9.0, 9.8, 12.0, 14.3, 16.5, 18.8, 20.3, 21.0, 21.8],
      ],
      tunedMatrix: [
        [10.5, 14.3, 18.0, 22.5, 25.5, 27.8, 29.3, 30.8, 31.5, 32.3, 33.0],
        [9.0, 12.8, 16.5, 20.3, 23.3, 25.5, 27.0, 28.5, 29.3, 30.0, 30.8],
        [7.5, 10.5, 14.3, 17.3, 19.5, 21.8, 23.3, 24.8, 26.3, 27.0, 27.8],
        [6.0, 8.3, 11.3, 13.5, 15.8, 18.0, 19.5, 21.0, 22.5, 23.3, 24.0],
        [4.5, 6.8, 9.8, 11.6, 13.9, 15.8, 18.0, 19.9, 21.4, 22.1, 22.9],
      ],
    },
  };
}

/** (2) Bosch ME7.4.4 / ME7.4.5 Lambda Desire (Factor 0.1148) */
export function buildBoschMe7LambdaWinolsPayload(): VisualRenderPayload {
  return {
    rendererType: 'native-winols',
    skillId: 'winols-bosch-me7-lambda-desire',
    skillVersion: 1,
    status: 'approved',
    data: {
      mapCode: 'LAMFA / Lambda Desire (سقف رقیق‌سازی 141 · کف غنی‌سازی 90)',
      hexAddress: STRICT_NULL_PLACEHOLDER,
      factorOffset: 'Factor: 0.1148 (14.7 / 128) | EGT Pre-Condition: 37253 (600°C)',
      unit: 'AFR',
      bitWidth: '8-bit',
      byteOrder: 'LoHi',
      ecuPlatform: 'Bosch ME7.4.4 / ME7.4.5 (TU5 / XU7)',
      safetyDisclaimerFa: WINOLS_SAFETY_DISCLAIMER_FA,
      rpmAxis: [1500, 2500, 3500, 4500, 5200, 6000, 6500],
      loadAxis: [40, 60, 75, 90, 100],
      stockMatrix: [
        [14.7, 14.7, 14.7, 14.7, 14.7, 14.7, 14.7],
        [14.7, 14.7, 14.7, 14.5, 14.3, 14.0, 13.8],
        [14.5, 14.2, 13.9, 13.7, 13.5, 13.3, 13.1],
        [13.9, 13.6, 13.3, 13.1, 13.0, 12.9, 12.8],
        [13.5, 13.2, 13.0, 12.97, 12.97, 12.85, 12.74],
      ],
      tunedMatrix: [
        [14.7, 14.7, 14.7, 14.7, 14.7, 14.7, 14.7],
        [14.7, 14.7, 14.5, 14.2, 13.9, 13.7, 13.5],
        [14.2, 13.8, 13.4, 13.1, 12.9, 12.7, 12.6],
        [13.3, 12.9, 12.6, 12.5, 12.4, 12.3, 12.2],
        [12.8, 12.5, 12.3, 12.2, 12.2, 12.1, 12.0],
      ],
    },
  };
}

/** (3) Bosch ME17 Pedal Map (-15% with Restored 65535 / 65000 Ceilings) */
export function buildBoschMe17PedalWinolsPayload(): VisualRenderPayload {
  return {
    rendererType: 'native-winols',
    skillId: 'winols-bosch-me17-pedal-map',
    skillVersion: 1,
    status: 'approved',
    data: {
      mapCode: 'ME17 Pedal Map (تکنیک -15% با بازگردانی قفل‌های 65535 و 65000)',
      hexAddress: STRICT_NULL_PLACEHOLDER,
      factorOffset: '16-bit LoHi | RPM Axis Factor: 0.25 | Restored Ceiling: 65535 / 65000',
      unit: 'Raw16',
      bitWidth: '16-bit',
      byteOrder: 'LoHi',
      ecuPlatform: 'Bosch ME17.9.7 / ME17.9.71 (Dena / 207 / Rana)',
      safetyDisclaimerFa: WINOLS_SAFETY_DISCLAIMER_FA,
      rpmAxis: [1000, 2000, 3000, 4000, 5000, 6000],
      loadAxis: [15, 35, 55, 75, 100],
      stockMatrix: [
        [4200, 4600, 5000, 5400, 5800, 6200],
        [14800, 16200, 17500, 18900, 20100, 21400],
        [28600, 31400, 34200, 36800, 39500, 42000],
        [46000, 49500, 53000, 56500, 59800, 62500],
        [65000, 65000, 65535, 65535, 65535, 65535],
      ],
      tunedMatrix: [
        [3570, 3910, 4250, 4590, 4930, 5270],
        [12580, 13770, 14875, 16065, 17085, 18190],
        [24310, 26690, 29070, 31280, 33575, 35700],
        [39100, 42075, 45050, 48025, 50830, 53125],
        [65000, 65000, 65535, 65535, 65535, 65535],
      ],
    },
  };
}

/** (4) ACS Torque Desire (32768 / 39322) + 1x17 Boost Limiter (+15% last 4 cells) */
export function buildAcsTorqueAndBoostWinolsPayload(): VisualRenderPayload {
  return {
    rendererType: 'native-winols',
    skillId: 'winols-acs-torque-boost-1x17',
    skillVersion: 1,
    status: 'approved',
    data: {
      mapCode: 'ACS Torque Desire (سقف 32768 / ردیف 39322) + Boost Limiter 1×17',
      hexAddress: STRICT_NULL_PLACEHOLDER,
      factorOffset: '16-bit 255 HiLo | Boost +15% (Last 4 Cells) | EGT Untouched (Red Line)',
      unit: 'Raw16',
      bitWidth: '16-bit',
      byteOrder: 'HiLo',
      ecuPlatform: 'ACS (Dena+ Turbo EF7-TC)',
      safetyDisclaimerFa: WINOLS_SAFETY_DISCLAIMER_FA,
      rpmAxis: [1500, 2250, 3000, 3750, 4500, 5250, 6000],
      loadAxis: [30, 55, 80, 95, 100],
      stockMatrix: [
        [9800, 12400, 14800, 15200, 14900, 14100, 13000],
        [15200, 18900, 21800, 22400, 21900, 20600, 18800],
        [21400, 25600, 28200, 28600, 27900, 26400, 24100],
        [26200, 29800, 31500, 32000, 31200, 29600, 27400],
        [32768, 32768, 32768, 39322, 39322, 39322, 39322],
      ],
      tunedMatrix: [
        [9800, 12400, 16280, 17480, 17135, 16215, 14950],
        [15200, 18900, 24416, 25760, 25185, 23690, 21620],
        [21400, 25600, 31584, 32768, 32085, 30360, 27715],
        [26200, 29800, 32768, 32768, 32768, 32768, 31510],
        [32768, 32768, 32768, 39322, 39322, 39322, 39322],
      ],
    },
  };
}

// ============================================================================
// 4. ENGINEERING SPEC TABLE WIDGETS
// ============================================================================

/** (1) 12-ECU Master Calibration Comparison Matrix */
export function build12EcuMasterMatrixPayload(): VisualRenderPayload {
  return {
    rendererType: 'native-spec-table',
    skillId: 'spec-12-ecu-master-matrix',
    skillVersion: 1,
    status: 'approved',
    data: {
      titleFa: 'ماتریس جامع مقایسه ۱۲ خانواده ایسیو عملیاتی بازار ایران (فصول ۱۱ تا ۲۲)',
      ecuModel: 'ME7.4.4/5 · ME17 · S2000 · ME7.4.9 · EZU · CG · MAW · ACS · MP5.0 · S2 · MP7.3 · SSAT',
      engineCode: 'TU5 · EF7 · EF7-TC · XU7 · XU7P · M15',
      rows: [
        {
          parameterFa: 'Bosch ME7.4.4 / ME7.4.5',
          stockValue: '16-bit LoHi / EGT 37253',
          tunedValue: 'Lambda 0.1148 · TH Cap 33751',
          unit: 'چک‌سام WinOLS/TNM',
          safetyNoteFa: 'ابتدا سردسازی EGT (37253)، کاهش Lambda Delay (80→30)؛ نیازمند بازبینی متخصص.',
        },
        {
          parameterFa: 'Bosch ME17 (17.9.7 / 17.9.71)',
          stockValue: 'TriCore 32-bit · RPM ×0.25',
          tunedValue: 'Pedal -15% (حفظ 65535/65000)',
          unit: 'TPROT / RSA',
          safetyNoteFa: 'کات‌آف رگباری با چهار پارامتر هیسترزیس؛ بازگردانی 65535/65000 الزامی است.',
        },
        {
          parameterFa: 'Sagem S2000 (PL4 / SL96)',
          stockValue: '8/16-bit HiLo · 16 400 / 5 31 63',
          tunedValue: 'اصلاح جرقه +2~3 · کنترل 2D Inverse',
          unit: 'ExtFlash 29F200/400',
          safetyNoteFa: 'بررسی جهت محورهای 2D Inverse پیش از ویرایش گروهی الزامی است.',
        },
        {
          parameterFa: 'Bosch ME7.4.9 (کروز/کزنس و شاهین)',
          stockValue: '16-bit LoHi · رشته 1311 0',
          tunedValue: 'Speed 2400→3200 · WOT ×0.78125',
          unit: 'ST10 / TriCore',
          safetyNoteFa: 'رفع لیمیتر سرعت ۱۷۵ km/h در سمند EF7 و کالیبراسیون دقیق WOT شاهین.',
        },
        {
          parameterFa: 'EasyU / EZU (2.5 / 2.8)',
          stockValue: '16-bit LoHi · RPM ×0.25',
          tunedValue: 'جستجوی 26 26 0 26 · Overrun DFCO',
          unit: 'Bench / OBD',
          safetyNoteFa: 'مراقبت از دمای اگزوز و کاتالیزور در تنظیمات بک‌فایر و هاردکات‌آف.',
        },
        {
          parameterFa: 'Siemens CG (No-Flash / Flash)',
          stockValue: 'Spark Raw ×0.375 - 48',
          tunedValue: 'ترمیم چاله جرقه (+2~3) · کد 05 05',
          unit: 'نسل ۱۴۰۳ و ۱۴۰۴',
          safetyNoteFa: 'تفکیک دقیق دامپ No-Flash و Flash و جلوگیری از آوانس بیش از حد در پراید/تیبا.',
        },
        {
          parameterFa: 'غرب استیل و ماو (Gharb / MAW)',
          stockValue: '16-bit LoHi · رشته 20 152',
          tunedValue: 'اصلاح Anti-Jerk و منحنی پدال',
          unit: 'مشتق زیمنس',
          safetyNoteFa: 'اصلاح پله‌ای Anti-Jerk برای حذف کله‌زدن بدون ایجاد ضربه در دسته‌موتور.',
        },
        {
          parameterFa: 'ACS (دنا پلاس توربو / XU7P)',
          stockValue: '16-bit 255 HiLo · Boost 1280',
          tunedValue: 'Torque ≤32768/39322 · Boost +15%',
          unit: 'AFR 11.0–11.5',
          safetyNoteFa: 'خط قرمز مطلق: EGT دست‌نخورده! مهار LSPI تا 3000 RPM و شمع سرد اجباری.',
        },
        {
          parameterFa: 'MP5.0 · Bosch S2 · MP7.3 · SSAT',
          stockValue: 'S2 Temp ×0.5-48 · SSAT CNG/Gas',
          tunedValue: 'تفکیک مپ بنزین و CNG در SSAT',
          unit: 'فصول ۱۹ تا ۲۲',
          safetyNoteFa: 'در SSAT ناک فابریک ناشی از آوانس افراطی است؛ بنزین و گاز جداگانه تنظیم شوند.',
        },
      ],
    },
  };
}

/** (2) Programmer Comparison Matrix (PCMFlash vs TNM vs Multi-Prog) */
export function buildProgrammerComparisonMatrixPayload(): VisualRenderPayload {
  return {
    rendererType: 'native-spec-table',
    skillId: 'spec-programmers-pcm-tnm-multiprog',
    skillVersion: 1,
    status: 'approved',
    data: {
      titleFa: 'ماتریس مقایسه مهندسی سه پروگرامر مرجع کارگاه (PCMFlash، TNM و Xhorse Multi-Prog)',
      ecuModel: 'PCMFlash + SM2 Pro | TNM 5000/7000 | Xhorse Multi-Prog',
      rows: [
        {
          parameterFa: 'مدل لایسنس و خرید ماژول',
          stockValue: 'ماژول‌محور (دانگل Guardant)',
          tunedValue: 'TNM: پکیج کیت | Multi-Prog: بدون ماژول پولی',
          unit: 'License Model',
          safetyNoteFa: 'PCM اورجینال آپدیت و چک‌سام آنلاین دارد؛ کلون 67/69-in-1 خطر قفل/Kill-Switch در آپدیت دارد.',
        },
        {
          parameterFa: 'روش‌های دسترسی اصلی',
          stockValue: 'OBD / Bench (Mod 71) / BSL (Mod 53)',
          tunedValue: 'TNM: ZIF48 + ISP + OBD | Multi-Prog: Bench + Boot + MCU',
          unit: 'Access Modes',
          safetyNoteFa: 'هیچ دستگاهی به‌تنهایی ۱۰۰٪ خودروها را پوشش نمی‌دهد؛ ترکیب هوشمند کارگاهی ضروری است.',
        },
        {
          parameterFa: 'پوشش بازار ایران (پژو/سمند/ساینا/دنا)',
          stockValue: 'عالی در بوش ME17 / MD1 / آسیایی',
          tunedValue: 'TNM: مرجع بی‌رقیب داخلی (ساژم/زیمنس/مالتی‌پلکس)',
          unit: 'Iranian Fleet',
          safetyNoteFa: 'TNM برای تبدیل ایسیو، خام‌کردن (Virginize) و بی‌کد (Immo Off) داخلی‌ها کلیدی است.',
        },
        {
          parameterFa: 'کلون هوشمند و ناحیه OTP / TCU DSG',
          stockValue: 'نیازمند ابزار جانبی برای OTP',
          tunedValue: 'Multi-Prog: Data Processing (VIN/ISN/CS/MAC/PIN)',
          unit: 'Smart Cloning',
          safetyNoteFa: 'در TriCore بازنویسی خام OTP خطا می‌دهد؛ قابلیت Data Processing در Multi-Prog رمزنگاری را تطبیق می‌دهد.',
        },
        {
          parameterFa: 'پروگرامینگ تراشه‌های قفل (ایربگ/کیلومتر/BSI)',
          stockValue: 'خارج از حوزه PCMFlash',
          tunedValue: 'Multi-Prog (RH850/9S12/XC23xx) + TNM (ZIF/EEPROM)',
          unit: 'Chip-Level MCU',
          safetyNoteFa: 'استفاده از آداپتورهای Solder-Free (XDNP) در Multi-Prog ریسک حرارتی لحیم‌کاری را به صفر می‌رساند.',
        },
      ],
    },
  };
}

/** (3) Bench Current-Draw Diagnostic Table (Lesson 16 Crisis Management) */
export function buildBenchCurrentDrawTablePayload(): VisualRenderPayload {
  return {
    rendererType: 'native-spec-table',
    skillId: 'spec-bench-current-draw-triage',
    skillVersion: 1,
    status: 'approved',
    data: {
      titleFa: 'جدول عیب‌یابی بحران و ایسیو خوابیده بر اساس جریان مصرفی منبع تغذیه (13.5V – 14.0V CC/CV)',
      ecuModel: 'Bench Power Supply Telemetry (0–30V / 5A)',
      rows: [
        {
          parameterFa: '۰.۰۰ آمپر (عدم جریان کشی)',
          stockValue: '0.00 A',
          tunedValue: 'قطعی تغذیه / پین‌اوت اشتباه / دیود معکوس سوخته',
          unit: 'A @ 13.5V',
          safetyNoteFa: 'فوراً پین‌های +12V و GND و کلید Ignition پاورباکس را با مولتی‌متر بررسی کنید.',
        },
        {
          parameterFa: '۰.۰۲ تا ۰.۰۸ آمپر (جریان بسیار پایین)',
          stockValue: '0.02–0.08 A',
          tunedValue: 'ایسیو در حالت Sleep / نبود خط IGN یا افت ولتاژ ۵ ولت رگولاتور',
          unit: 'A @ 13.5V',
          safetyNoteFa: 'خط +15 (Ignition) و خروجی 5V رگولاتور روی برد را چک کنید.',
        },
        {
          parameterFa: '۰.۱۵ تا ۰.۴۵ آمپر (جریان نرمال بیداری)',
          stockValue: '0.15–0.45 A',
          tunedValue: 'تغذیه سالم؛ در صورت عدم ارتباط مشکل از CAN/K-Line یا Bootloader است',
          unit: 'A @ 13.5V',
          safetyNoteFa: 'در این حالت ایسیو زنده است؛ سراغ بررسی مقاومت ۶۰/۱۲۰ اهم CAN و مد Boot/BSL بروید.',
        },
        {
          parameterFa: '۰.۵۰ تا ۱.۲۰ آمپر (نوسان یا جریان غیرعادی)',
          stockValue: '0.50–1.20 A',
          tunedValue: 'ریست پیوسته پردازنده (Watchdog Loop) یا نیم‌سوز شدن درایور/آی‌سی',
          unit: 'A @ 13.5V',
          safetyNoteFa: 'برد را با دوربین حرارتی یا لمس ایمن بررسی کرده و عملیات رایت را متوقف کنید.',
        },
        {
          parameterFa: 'بیش از ۱.۵ آمپر / محدودشدن CC (اتصال کوتاه)',
          stockValue: '> 1.50 A (CC Trip)',
          tunedValue: 'اتصال کوتاه مستقیم، پلاریته معکوس یا سوختگی سخت‌افزاری MOSFET/رگولاتور',
          unit: 'A (DANGER)',
          safetyNoteFa: 'بلافاصله تغذیه را قطع کنید! محدودکننده جریان CC پاور (سقف ۲ آمپر) از سوختن کامل برد جلوگیری می‌کند.',
        },
      ],
    },
  };
}

// ============================================================================
// 5. MERMAID TECHNICAL DIAGRAMS (STRICT SECURITY LEVEL)
// ============================================================================

/** (1) 5-Method ECU Access Decision Tree (Lesson 3) */
export function buildFiveMethodAccessTreePayload(): VisualRenderPayload {
  return {
    rendererType: 'native-mermaid',
    skillId: 'mermaid-5-method-ecu-access',
    skillVersion: 1,
    status: 'approved',
    data: {
      title: 'درخت تصمیم‌گیری انتخاب روش دسترسی به حافظه ECU (۵ لایه عملیاتی)',
      descriptionFa: 'انتخاب کم‌ریسک‌ترین روش خواندن و نوشتن از OBD تا جداسازی مستقیم آی‌سی (ZIF/ISP)',
      mermaidCode: `flowchart TD
    START([ورود خودرو و شناسایی دقیق HW/SW ایسیو]) --> Q1{آیا پورت OBD-II سالم است و نیاز به Full Backup نیست؟}
    Q1 -->|بله - فقط کالیبراسیون و ایمن| M1[۱. روش OBD-II<br/>کم‌ریسک‌ترین دسترسی سریع]
    Q1 -->|خیر - نیاز به Full Backup / TPROT بالا| Q2{آیا ایسیو از پین‌های GPT0/GPT1 پشتیبانی می‌کند؟}
    Q2 -->|بله - بدون باز کردن قاب| M2[۲. روش Bench Mode<br/>خواندن P-Flash + D-Flash بدون باز کردن قاب]
    Q2 -->|خیر - قفل امنیتی یا ECU خوابیده| Q3{آیا پردازنده دارای پین Boot/BSL یا پورت BDM است؟}
    Q3 -->|پین Boot / TriCore / ST10| M3[۳. روش Boot / BSL<br/>باز کردن قاب و اتصال پین Boot]
    Q3 -->|پدهای BDM / JTAG / MPC| M4[۴. روش BDM / JTAG<br/>فریم موقعیت‌یاب و پین فنری Pogo]
    Q3 -->|آی‌سی حافظه خارجی یا بحران کامل| M5[۵. روش Direct IC - ZIF / ISP<br/>جداسازی ایمن SMD با هیتر یا گیره]`,
    },
  };
}

/** (2) 60-Second Brick Recovery & Crisis Triage Flowchart (Lesson 16) */
export function buildBrickRecoveryFlowchartPayload(): VisualRenderPayload {
  return {
    rendererType: 'native-mermaid',
    skillId: 'mermaid-60s-brick-recovery',
    skillVersion: 1,
    status: 'approved',
    data: {
      title: 'فلوچارت مدیریت بحران ۶۰ ثانیه طلایی و نردبان احیای ایسیو خوابیده (Bricked ECU)',
      descriptionFa: 'قانون طلایی حفظ RAM در ۶۰ ثانیه نخست و انتخاب مسیر احیا بین PCMFlash، TNM و Multi-Prog',
      mermaidCode: `flowchart TD
    FAIL([قطع ارتباط یا خطای رایت وسط عملیات!]) --> STOP[⛔ قانون ۶۰ ثانیه طلایی:<br/>سوئیچ را نبندید! باتری را جدا نکنید! نرم‌افزار را نبندید!]
    STOP --> RAM{آیا بوت‌لودر هنوز در RAM زنده است؟}
    RAM -->|بله - سوئیچ باز مانده| RETRY[تلاش فوری Write مجدد با فایل ORI<br/>تثبیت ولتاژ ۱۳.۸ ولت روی باتری]
    RAM -->|خیر - سوئیچ بسته شده یا خطای دائم| BENCH[انتقال ایسیو به میز کار با پاور CC/CV ۱۳.۵V سقف ۲A]
    BENCH --> AMP{بررسی آمپرکشی منبع تغذیه}
    AMP -->|بیش از ۱.۵A / اتصال کوتاه| HW[توقف فوری! عیب‌یابی سخت‌افزاری MOSFET و رگولاتور]
    AMP -->|۰.۱۵ تا ۰.۴۵A - برد زنده است| L1[پله ۱: احیا در Bench Mode بدون باز کردن قاب]
    L1 -->|ناموفق| L2[پله ۲: ورود به Boot/BSL در PCMFlash Mod 53 یا Multi-Prog]
    L2 -->|ناموفق| L3[پله ۳: رایت مستقیم آی‌سی Flash در ZIF48 با TNM و فایل Full Backup]`,
    },
  };
}

/** (3) Smart Cloning (Data Processing OTP Re-Encryption) Flowchart (Lesson 13) */
export function buildSmartCloningOtpFlowchartPayload(): VisualRenderPayload {
  return {
    rendererType: 'native-mermaid',
    skillId: 'mermaid-smart-cloning-otp',
    skillVersion: 1,
    status: 'approved',
    data: {
      title: 'معماری کلون هوشمند (Smart Cloning) و بازرمزنگاری ناحیه OTP در Xhorse Multi-Prog',
      descriptionFa: 'انتقال ایمن VIN، ISN، CS، MAC، PIN و Power Class بدون خطای بازنویسی ناحیه OTP',
      mermaidCode: `flowchart LR
    ORI[ایسیو معیوب خودرو<br/>خواندن IntFlash + IntEEPROM] --> DP[موتور Data Processing<br/>در Xhorse Multi-Prog]
    DONOR[ایسیو استوک جایگزین<br/>خواندن IntFlash + IntEEPROM + کلید OTP] --> DP
    DP --> EXTRACT[استخراج داده‌های هویتی:<br/>VIN · ISN · CS · MAC · PIN · Power Class]
    EXTRACT --> REENC[بازرمزنگاری با کلید OTP<br/>سخت‌افزار ایسیو استوک]
    REENC --> WRITE[رایت فایل جدید EEPROM + Flash بدون دستکاری OTP]
    WRITE --> VERIFY([نصب روی خودرو و تست استارت + چک‌سام OK])`,
    },
  };
}

/** (4) CAN-Bus 60Ω/120Ω Termination & Multiplex Fault Tree (Lesson 2) */
export function buildCanBusFaultTreePayload(): VisualRenderPayload {
  return {
    rendererType: 'native-mermaid',
    skillId: 'mermaid-can-bus-60-120-fault-tree',
    skillVersion: 1,
    status: 'approved',
    data: {
      title: 'درخت عیب‌یابی شبکه CAN-Bus (تست مقاومت ۶۰/۱۲۰ اهم و ولتاژ پایه ۶ و ۱۴ OBD-II)',
      descriptionFa: 'تشخیص قطعی سیم، حذف مقاومت انتهایی، اتصال کوتاه و خطای نودهای مالتی‌پلکس',
      mermaidCode: `flowchart TD
    TEST([اتصال مولتی‌متر به پایه ۶ CAN-H و پایه ۱۴ CAN-L<br/>با باتری قطع و سیستم در حالت Sleep]) --> OHM{مقدار مقاومت اندازه‌گیری‌شده چقدر است؟}
    OHM -->|حدود ۶۰ اهم| OK_R[مدار فیزیکی و هر دو مقاومت ۱۲۰ اهم موازی سالم‌اند]
    OHM -->|حدود ۱۲۰ اهم| OPEN_R[قطعی یکی از خطوط شبکه یا قطع شدن یکی از نودهای انتهایی]
    OHM -->|بینهایت OL| BREAK[قطعی کامل دسته‌سیم CAN-H یا CAN-L بین OBD و شبکه]
    OHM -->|نزدیک ۰ اهم| SHORT[اتصال کوتاه CAN-H به CAN-L یا خرابی ترنسیور یک نود]
    OK_R --> VOLT[وصل باتری و سوئیچ باز:<br/>CAN-H ≈ 2.6–3.5V · CAN-L ≈ 1.5–2.4V · مجموع ≈ 5.0V]`,
    },
  };
}

// ============================================================================
// 6. SANITIZED ISOLATED SVG SCHEMATICS (ZERO EXTERNAL ASSETS)
// ============================================================================

/** (1) OBD-II (SAE J1962) 16-Pin Standard Pinout Schematic (Lesson 2) */
export function buildObd2PinoutSvgPayload(): VisualRenderPayload {
  const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 820 340" width="820" height="340">
  <rect x="0" y="0" width="820" height="340" rx="14" fill="#FAF9F6" stroke="#D8D2C5" stroke-width="1.5"/>
  <text x="410" y="34" text-anchor="middle" font-family="sans-serif" font-size="16" font-weight="700" fill="#1E3A5F">SAE J1962 (OBD-II) 16-Pin Diagnostic Connector Standard Pinout</text>
  <text x="410" y="54" text-anchor="middle" font-family="sans-serif" font-size="12" fill="#57534E">Front View of Vehicle Socket (Female) — Verify Pins 4, 5, 6, 7, 14, 16 Before Connecting</text>
  <!-- Trapezoid Connector Shell -->
  <polygon points="90,82 730,82 700,225 120,225" fill="#1E293B" stroke="#0F172A" stroke-width="3"/>
  <rect x="360" y="148" width="100" height="10" rx="4" fill="#475569"/>
  <!-- Top Row Pins 1-8 -->
  <g font-family="monospace" font-size="12" font-weight="700" text-anchor="middle">
    <rect x="135" y="98" width="54" height="40" rx="6" fill="#334155" stroke="#64748B"/><text x="162" y="122" fill="#E2E8F0">1</text>
    <rect x="203" y="98" width="54" height="40" rx="6" fill="#334155" stroke="#64748B"/><text x="230" y="122" fill="#E2E8F0">2</text>
    <rect x="271" y="98" width="54" height="40" rx="6" fill="#334155" stroke="#64748B"/><text x="298" y="122" fill="#E2E8F0">3</text>
    <rect x="339" y="98" width="54" height="40" rx="6" fill="#0F172A" stroke="#94A3B8" stroke-width="2"/><text x="366" y="117" fill="#FFFFFF">4</text><text x="366" y="131" font-size="9" fill="#CBD5E1">GND</text>
    <rect x="407" y="98" width="54" height="40" rx="6" fill="#0F172A" stroke="#94A3B8" stroke-width="2"/><text x="434" y="117" fill="#FFFFFF">5</text><text x="434" y="131" font-size="9" fill="#CBD5E1">SGND</text>
    <rect x="475" y="98" width="54" height="40" rx="6" fill="#0369A1" stroke="#38BDF8" stroke-width="2"/><text x="502" y="117" fill="#FFFFFF">6</text><text x="502" y="131" font-size="9" fill="#E0F2FE">CAN-H</text>
    <rect x="543" y="98" width="54" height="40" rx="6" fill="#B45309" stroke="#FBBF24" stroke-width="2"/><text x="570" y="117" fill="#FFFFFF">7</text><text x="570" y="131" font-size="9" fill="#FEF3C7">K-Line</text>
    <rect x="611" y="98" width="54" height="40" rx="6" fill="#334155" stroke="#64748B"/><text x="638" y="122" fill="#E2E8F0">8</text>
    <!-- Bottom Row Pins 9-16 -->
    <rect x="135" y="168" width="54" height="40" rx="6" fill="#334155" stroke="#64748B"/><text x="162" y="192" fill="#E2E8F0">9</text>
    <rect x="203" y="168" width="54" height="40" rx="6" fill="#334155" stroke="#64748B"/><text x="230" y="192" fill="#E2E8F0">10</text>
    <rect x="271" y="168" width="54" height="40" rx="6" fill="#334155" stroke="#64748B"/><text x="298" y="192" fill="#E2E8F0">11</text>
    <rect x="339" y="168" width="54" height="40" rx="6" fill="#334155" stroke="#64748B"/><text x="366" y="192" fill="#E2E8F0">12</text>
    <rect x="407" y="168" width="54" height="40" rx="6" fill="#334155" stroke="#64748B"/><text x="434" y="192" fill="#E2E8F0">13</text>
    <rect x="475" y="168" width="54" height="40" rx="6" fill="#0F766E" stroke="#2DD4BF" stroke-width="2"/><text x="502" y="187" fill="#FFFFFF">14</text><text x="502" y="201" font-size="9" fill="#CCFBF1">CAN-L</text>
    <rect x="543" y="168" width="54" height="40" rx="6" fill="#475569" stroke="#94A3B8"/><text x="570" y="187" fill="#FFFFFF">15</text><text x="570" y="201" font-size="9" fill="#E2E8F0">L-Line</text>
    <rect x="611" y="168" width="54" height="40" rx="6" fill="#B91C1C" stroke="#FCA5A5" stroke-width="2"/><text x="638" y="187" fill="#FFFFFF">16</text><text x="638" y="201" font-size="9" fill="#FEE2E2">+12V</text>
  </g>
  <!-- Legend -->
  <g font-family="sans-serif" font-size="11.5" fill="#1C1917">
    <rect x="50" y="248" width="14" height="14" rx="3" fill="#B91C1C"/><text x="72" y="260">Pin 16: +12V Battery (Always Live)</text>
    <rect x="300" y="248" width="14" height="14" rx="3" fill="#0F172A"/><text x="322" y="260">Pin 4 &amp; 5: Chassis &amp; Signal Ground</text>
    <rect x="560" y="248" width="14" height="14" rx="3" fill="#B45309"/><text x="582" y="260">Pin 7: K-Line (ISO 9141 / KWP2000)</text>
    <rect x="50" y="278" width="14" height="14" rx="3" fill="#0369A1"/><text x="72" y="290">Pin 6: CAN-High (2.6–3.5V)</text>
    <rect x="300" y="278" width="14" height="14" rx="3" fill="#0F766E"/><text x="322" y="290">Pin 14: CAN-Low (1.5–2.4V) · R(6-14) ≈ 60Ω</text>
    <rect x="560" y="278" width="14" height="14" rx="3" fill="#475569"/><text x="582" y="290">Pin 15: L-Line · Pins 1,3,8,9,11,12,13: OEM</text>
  </g>
</svg>`;
  return {
    rendererType: 'sanitized-svg',
    skillId: 'svg-obd2-j1962-pinout',
    skillVersion: 1,
    status: 'approved',
    data: {
      titleFa: 'نقشه استاندارد ۱۶ پین پورت OBD-II (SAE J1962) و پین‌های حیاتی تغذیه و CAN/K-Line',
      svgMarkup,
    },
  };
}

/** (2) Bosch Numeric vs Siemens/Continental Matrix Pinout & Anti-Mirroring Guide (Lesson 7) */
export function buildBoschVsSiemensPinoutSvgPayload(): VisualRenderPayload {
  const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 820 350" width="820" height="350">
  <rect x="0" y="0" width="820" height="350" rx="14" fill="#FAF9F6" stroke="#D8D2C5" stroke-width="1.5"/>
  <text x="410" y="32" text-anchor="middle" font-family="sans-serif" font-size="15.5" font-weight="700" fill="#1E3A5F">Bosch Numeric vs Siemens/Continental Matrix Pinout &amp; Anti-Mirroring Rule</text>
  <!-- Left Card: Bosch Numeric -->
  <rect x="30" y="54" width="365" height="230" rx="10" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.5"/>
  <text x="212" y="78" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="700" fill="#1E3A5F">Bosch Numeric Pinout (e.g. ME17 / EDC17)</text>
  <rect x="55" y="96" width="315" height="120" rx="8" fill="#1E293B"/>
  <!-- Large Power Pins Left -->
  <rect x="68" y="108" width="22" height="24" rx="3" fill="#B91C1C"/><text x="79" y="124" text-anchor="middle" font-family="monospace" font-size="10" fill="#FFF">1</text>
  <rect x="68" y="144" width="22" height="24" rx="3" fill="#0F172A" stroke="#94A3B8"/><text x="79" y="160" text-anchor="middle" font-family="monospace" font-size="10" fill="#FFF">2</text>
  <rect x="68" y="180" width="22" height="24" rx="3" fill="#B91C1C"/><text x="79" y="196" text-anchor="middle" font-family="monospace" font-size="10" fill="#FFF">3</text>
  <!-- Signal Pin Grid -->
  <g font-family="monospace" font-size="9" fill="#E2E8F0" text-anchor="middle">
    <rect x="110" y="110" width="24" height="18" rx="2" fill="#334155"/><text x="122" y="122">6</text>
    <rect x="140" y="110" width="24" height="18" rx="2" fill="#334155"/><text x="152" y="122">7</text>
    <rect x="170" y="110" width="24" height="18" rx="2" fill="#0369A1"/><text x="182" y="122">CANH</text>
    <rect x="200" y="110" width="24" height="18" rx="2" fill="#0F766E"/><text x="212" y="122">CANL</text>
    <rect x="230" y="110" width="24" height="18" rx="2" fill="#7C3AED"/><text x="242" y="122">GPT0</text>
    <rect x="260" y="110" width="24" height="18" rx="2" fill="#7C3AED"/><text x="272" y="122">GPT1</text>
    <rect x="290" y="110" width="24" height="18" rx="2" fill="#334155"/><text x="302" y="122">...</text>
    <rect x="320" y="110" width="32" height="18" rx="2" fill="#334155"/><text x="336" y="122">18</text>
    <text x="230" y="156" font-size="10" fill="#94A3B8">Row 2: Sequential 19 → 36</text>
    <text x="230" y="182" font-size="10" fill="#94A3B8">Row 3: Sequential 37 → 54</text>
    <text x="230" y="204" font-size="10" fill="#FDE68A">Always read facing ECU connector pins!</text>
  </g>
  <text x="212" y="242" text-anchor="middle" font-family="sans-serif" font-size="11" fill="#475569">Thick pins (1-5) = Power/GND · Fine pins = CAN / GPT</text>
  <text x="212" y="264" text-anchor="middle" font-family="sans-serif" font-size="11" font-weight="700" fill="#B91C1C">Rule: Match Keyway Notch before Power-On</text>

  <!-- Right Card: Siemens / Continental Matrix -->
  <rect x="425" y="54" width="365" height="230" rx="10" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.5"/>
  <text x="607" y="78" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="700" fill="#1E3A5F">Siemens / Continental / Sagem Matrix (A-M × 1-4)</text>
  <rect x="450" y="96" width="315" height="120" rx="8" fill="#1E293B"/>
  <g font-family="monospace" font-size="10" fill="#E2E8F0" text-anchor="middle">
    <text x="472" y="114" fill="#FBBF24">Row</text>
    <text x="515" y="114" fill="#FBBF24">A</text>
    <text x="555" y="114" fill="#FBBF24">B</text>
    <text x="595" y="114" fill="#FBBF24">C</text>
    <text x="635" y="114" fill="#FBBF24">D</text>
    <text x="675" y="114" fill="#FBBF24">...</text>
    <text x="725" y="114" fill="#FBBF24">H / M</text>
    <text x="472" y="138" fill="#38BDF8">4</text>
    <rect x="500" y="124" width="30" height="18" rx="3" fill="#0F172A" stroke="#94A3B8"/><text x="515" y="137">A4</text>
    <rect x="540" y="124" width="30" height="18" rx="3" fill="#334155"/><text x="555" y="137">B4</text>
    <rect x="580" y="124" width="30" height="18" rx="3" fill="#B91C1C"/><text x="595" y="137">C4</text>
    <rect x="620" y="124" width="30" height="18" rx="3" fill="#0369A1"/><text x="635" y="137">D4</text>
    <rect x="705" y="124" width="40" height="18" rx="3" fill="#334155"/><text x="725" y="137">H4</text>
    <text x="472" y="164" fill="#38BDF8">3</text>
    <rect x="500" y="150" width="30" height="18" rx="3" fill="#334155"/><text x="515" y="163">A3</text>
    <rect x="540" y="150" width="30" height="18" rx="3" fill="#0F766E"/><text x="555" y="163">B3</text>
    <rect x="580" y="150" width="30" height="18" rx="3" fill="#334155"/><text x="595" y="163">C3</text>
    <rect x="620" y="150" width="30" height="18" rx="3" fill="#334155"/><text x="635" y="163">D3</text>
    <rect x="705" y="150" width="40" height="18" rx="3" fill="#334155"/><text x="725" y="163">H3</text>
    <text x="472" y="190" fill="#38BDF8">1-2</text>
    <text x="615" y="192" fill="#94A3B8">3-Socket (32 / 48 / 32 Pin) Coded Brown / Black / Grey</text>
  </g>
  <text x="607" y="242" text-anchor="middle" font-family="sans-serif" font-size="11" fill="#475569">Column Letter (A–M) + Row Number (1–4) Coordinates</text>
  <text x="607" y="264" text-anchor="middle" font-family="sans-serif" font-size="11" font-weight="700" fill="#B91C1C">Anti-Mirroring: Confirm Pin-1 Stamp Inside Plastic Housing</text>

  <!-- Bottom Safety Strip -->
  <rect x="30" y="298" width="760" height="36" rx="8" fill="#FEF3C7" stroke="#F59E0B"/>
  <text x="410" y="321" text-anchor="middle" font-family="sans-serif" font-size="12" font-weight="700" fill="#92400E">Anti-Mirroring Safety Check: Always verify GND continuity to ECU aluminum chassis with a multimeter before applying +12V</text>
</svg>`;
  return {
    rendererType: 'sanitized-svg',
    skillId: 'svg-bosch-vs-siemens-pinout',
    skillVersion: 1,
    status: 'approved',
    data: {
      titleFa: 'راهنمای پین‌اوت‌خوانی عددی بوش در برابر ماتریسی زیمنس/کانتیننتال و قانون ضدآینه‌ای (Anti-Mirroring)',
      svgMarkup,
    },
  };
}

/** (3) IC Pin 1 Detection Guide (SOP8 / PSOP44 / TSOP48) (Lesson 11) */
export function buildIcPin1DetectionSvgPayload(): VisualRenderPayload {
  const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 820 320" width="820" height="320">
  <rect x="0" y="0" width="820" height="320" rx="14" fill="#FAF9F6" stroke="#D8D2C5" stroke-width="1.5"/>
  <text x="410" y="32" text-anchor="middle" font-family="sans-serif" font-size="15.5" font-weight="700" fill="#1E3A5F">IC Pin-1 Orientation &amp; Counter-Clockwise Counting Guide (SOP8 · PSOP44 · TSOP48)</text>

  <!-- SOP8 -->
  <rect x="30" y="56" width="235" height="205" rx="10" fill="#FFFFFF" stroke="#CBD5E1"/>
  <text x="147" y="80" text-anchor="middle" font-family="sans-serif" font-size="12.5" font-weight="700" fill="#1E3A5F">1. SOP8 / SOIC8 (95160 / 95320)</text>
  <rect x="92" y="106" width="110" height="86" rx="5" fill="#1E293B"/>
  <circle cx="108" cy="122" r="6" fill="#EF4444"/>
  <line x1="96" y1="106" x2="96" y2="192" stroke="#F59E0B" stroke-width="4"/>
  <text x="147" y="154" text-anchor="middle" font-family="monospace" font-size="11" fill="#E2E8F0">95160WP</text>
  <!-- Pins -->
  <g font-family="monospace" font-size="10" font-weight="700" fill="#0F172A">
    <rect x="74" y="114" width="18" height="8" fill="#94A3B8"/><text x="64" y="122" text-anchor="end" fill="#B91C1C">1</text>
    <rect x="74" y="135" width="18" height="8" fill="#94A3B8"/><text x="64" y="143" text-anchor="end">2</text>
    <rect x="74" y="156" width="18" height="8" fill="#94A3B8"/><text x="64" y="164" text-anchor="end">3</text>
    <rect x="74" y="177" width="18" height="8" fill="#94A3B8"/><text x="64" y="185" text-anchor="end">4</text>
    <rect x="202" y="114" width="18" height="8" fill="#94A3B8"/><text x="228" y="122">8</text>
    <rect x="202" y="135" width="18" height="8" fill="#94A3B8"/><text x="228" y="143">7</text>
    <rect x="202" y="156" width="18" height="8" fill="#94A3B8"/><text x="228" y="164">6</text>
    <rect x="202" y="177" width="18" height="8" fill="#94A3B8"/><text x="228" y="185">5</text>
  </g>
  <text x="147" y="218" text-anchor="middle" font-family="sans-serif" font-size="10.5" fill="#475569">Dot / Beveled Edge (Chamfer) = Pin 1</text>
  <text x="147" y="238" text-anchor="middle" font-family="sans-serif" font-size="10.5" fill="#B91C1C">Red Wire on ISP Clip → Pin 1</text>

  <!-- PSOP44 -->
  <rect x="292" y="56" width="235" height="205" rx="10" fill="#FFFFFF" stroke="#CBD5E1"/>
  <text x="410" y="80" text-anchor="middle" font-family="sans-serif" font-size="12.5" font-weight="700" fill="#1E3A5F">2. PSOP44 (AM29F400BB Flash)</text>
  <rect x="335" y="102" width="150" height="94" rx="5" fill="#1E293B"/>
  <path d="M 335 139 A 10 10 0 0 1 335 159" fill="#FAF9F6"/>
  <circle cx="352" cy="116" r="5.5" fill="#EF4444"/>
  <text x="412" y="146" text-anchor="middle" font-family="monospace" font-size="11" fill="#E2E8F0">AM29F400BB</text>
  <text x="412" y="164" text-anchor="middle" font-family="monospace" font-size="9.5" fill="#94A3B8">22 Pins Top · 22 Pins Bottom</text>
  <text x="352" y="98" text-anchor="middle" font-family="monospace" font-size="10" font-weight="700" fill="#B91C1C">Pin 1</text>
  <text x="470" y="98" text-anchor="middle" font-family="monospace" font-size="10" fill="#334155">Pin 22</text>
  <text x="470" y="210" text-anchor="middle" font-family="monospace" font-size="10" fill="#334155">Pin 23</text>
  <text x="352" y="210" text-anchor="middle" font-family="monospace" font-size="10" fill="#334155">Pin 44</text>
  <text x="410" y="238" text-anchor="middle" font-family="sans-serif" font-size="10.5" fill="#475569">Align Notch &amp; Dot with ZIF Lever End</text>

  <!-- TSOP48 -->
  <rect x="555" y="56" width="235" height="205" rx="10" fill="#FFFFFF" stroke="#CBD5E1"/>
  <text x="672" y="80" text-anchor="middle" font-family="sans-serif" font-size="12.5" font-weight="700" fill="#1E3A5F">3. TSOP48 (High-Density Flash)</text>
  <rect x="605" y="106" width="135" height="86" rx="4" fill="#1E293B"/>
  <circle cx="620" cy="120" r="5.5" fill="#EF4444"/>
  <text x="672" y="148" text-anchor="middle" font-family="monospace" font-size="10.5" fill="#E2E8F0">29F800 / TSOP48</text>
  <text x="672" y="166" text-anchor="middle" font-family="monospace" font-size="9" fill="#94A3B8">24 Fine-Pitch Pins / Side</text>
  <text x="595" y="122" text-anchor="end" font-family="monospace" font-size="10" font-weight="700" fill="#B91C1C">1</text>
  <text x="595" y="186" text-anchor="end" font-family="monospace" font-size="10" fill="#334155">24</text>
  <text x="748" y="186" font-family="monospace" font-size="10" fill="#334155">25</text>
  <text x="748" y="122" font-family="monospace" font-size="10" fill="#334155">48</text>
  <text x="672" y="218" text-anchor="middle" font-family="sans-serif" font-size="10.5" fill="#475569">Clean Flux Off Legs Before ZIF Insert</text>
  <text x="672" y="238" text-anchor="middle" font-family="sans-serif" font-size="10.5" fill="#B91C1C">Always Run Pin Check + Verify</text>

  <!-- Bottom Rule -->
  <rect x="30" y="274" width="760" height="32" rx="8" fill="#FEE2E2" stroke="#EF4444"/>
  <text x="410" y="295" text-anchor="middle" font-family="sans-serif" font-size="11.5" font-weight="700" fill="#991B1B">Warning: Inserting an IC 180° reversed in ZIF/Adapter causes instant VCC/GND reversal and permanent chip destruction</text>
</svg>`;
  return {
    rendererType: 'sanitized-svg',
    skillId: 'svg-ic-pin1-detection',
    skillVersion: 1,
    status: 'approved',
    data: {
      titleFa: 'راهنمای تشخیص دقیق پین ۱ و جهت قرارگیری آی‌سی‌های SOP8، PSOP44 و TSOP48 در سوکت ZIF',
      svgMarkup,
    },
  };
}

// ============================================================================
// VALEO J34 — 5 VISUAL CALIBRATION MAP PAIRS (10 VERIFIED TNM SCREENSHOTS)
// ============================================================================

export interface CalibrationComparisonPair {
  id: string;
  order: number;
  mapName: string;
  dimensions: string;
  calibrationRef: string;
  beforeImagePath: string;
  beforeCaptionFa: string;
  afterImagePath: string;
  afterCaptionFa: string;
  displayModeFa: string;
  summaryFa: string;
  safetyWarningFa?: string;
}

export const VALEO_J34_CALIBRATION_PAIRS: readonly CalibrationComparisonPair[] = [
  {
    id: 'j34-map-1-spark-advance',
    order: 1,
    mapName: 'Spark advance 16*14',
    dimensions: '16×14',
    calibrationRef: 'Valeo J34 · Calib 9661960880',
    beforeImagePath: '/assets/aistudio/image1_1cab86eb.png',
    beforeCaptionFa: 'قبل تغییر — ویرایش عددی (ORI · Spark Advance 16×14)',
    afterImagePath: '/assets/aistudio/image2_03dd0a56.png',
    afterCaptionFa: 'بعد از تغییر — حالت اختلاف مقداری (Diff · +3 تا +10 واحد در بار متوسط و بالا)',
    displayModeFa: 'حالت اختلاف مقداری (Numeric Diff)',
    summaryFa:
      'جدول اصلی آوانس جرقه ۱۶×۱۴ در ایسیو والئو J34. اعمال افزایش پله‌ای آوانس در ردیف‌های میانی و بار بالا با حفظ صفر بودن ناحیه دور آرام (650–1084 RPM در بار کم).',
    safetyWarningFa: 'هشدار مهم نرم‌افزار TNM: محورهای این جدول در نسخه TNM 1404 به‌صورت نادرست/معکوس نمایش داده می‌شوند — پیش از هرگونه ویرایش، جهت واقعی دور موتور (RPM) و فشار منیفولد (MAP) را روی نقشه راستی‌آزمایی کنید.',
  },
  {
    id: 'j34-map-2-injection',
    order: 2,
    mapName: 'injection 9*9',
    dimensions: '9×9',
    calibrationRef: 'Valeo J34 · Calib 9661960880',
    beforeImagePath: '/assets/aistudio/image3_40e0f54f.png',
    beforeCaptionFa: 'قبل از تغییر — ویرایش عددی (ORI · Injection 9×9)',
    afterImagePath: '/assets/aistudio/image4_e294119a.png',
    afterCaptionFa: 'بعد از تغییر — حالت مقداری / اختلاف مقداری (+3 تا +9 واحد از 1356 تا 6300 RPM)',
    displayModeFa: 'حالت مقداری (Numeric / Diff)',
    summaryFa:
      'جدول پاشش سوخت ۹×۹ والئو J34؛ غنی‌سازی تدریجی از دور 1356 RPM به بالا (+3 در بار کم و +6 تا +9 در بار متوسط و کامل) برای جبران سوخت و ایمنی احتراق.',
  },
  {
    id: 'j34-map-3-lambda-sensor2',
    order: 3,
    mapName: 'lamda sensor2 16*16',
    dimensions: '16×16',
    calibrationRef: 'Valeo J34 · Calib 9661960880',
    beforeImagePath: '/assets/aistudio/image5_6918ad0e.png',
    beforeCaptionFa: 'قبل تغییر — ویرایش عددی (ORI · Lambda Sensor2 16×16)',
    afterImagePath: '/assets/aistudio/image6_f9ebd0fc.png',
    afterCaptionFa: 'بعد از تغییر — حالت اختلاف مقداری (-1 تا -5 واحد در نواحی بار و دور بالا)',
    displayModeFa: 'حالت اختلاف مقداری (Numeric Diff)',
    summaryFa:
      'جدول سنسور اکسیژن دوم (Lambda Sensor2 · 16×16)؛ کاهش پلکانی ۱- تا ۵- واحد در ناحیه مثلثی دور و بار بالاتر (مقادیر کمتر از 128 به معنای مخلوط غنی‌تر).',
  },
  {
    id: 'j34-map-4-lambda-sensor3',
    order: 4,
    mapName: 'lamda sensor3',
    dimensions: '16×11',
    calibrationRef: 'Valeo J34 · Calib 9661960880',
    beforeImagePath: '/assets/aistudio/image7_40c29b31.png',
    beforeCaptionFa: 'قبل از تغییر — ویرایش عددی (ORI · Lambda Sensor3 16×11)',
    afterImagePath: '/assets/aistudio/image8_7271035f.png',
    afterCaptionFa: 'بعد از تغییر — حالت اختلاف مقداری (فقط ۲- واحد در ناحیه فعال زیر 128)',
    displayModeFa: 'حالت اختلاف مقداری (Numeric Diff)',
    summaryFa:
      'جدول Lambda Sensor3 (نمایش داده‌شده با ابعاد 16×11 در TNM)؛ ویرایش این جدول اختیاری است و در صورت اعمال تغییر باید دقیقاً مطابق الگوی مرجع تنها ۲ واحد کم شود.',
    safetyWarningFa: 'قاعده دقیق کارگاهی: ویرایش جدول lamda sensor3 اختیاری است و می‌توان آن را دست‌نخورده باقی گذاشت؛ اما در صورت تصمیم به اصلاح، باید دقیقاً مطابق الگوی تصویری تنها 2 واحد (۲- واحد) کاهش اعمال شود.',
  },
  {
    id: 'j34-map-5-engine-torque',
    order: 5,
    mapName: 'engine torque 16*16',
    dimensions: '16×16',
    calibrationRef: 'Valeo J34 · Calib 9661960880',
    beforeImagePath: '/assets/aistudio/image9_4732aa76.png',
    beforeCaptionFa: 'قبل از تغییر — ویرایش عددی (ORI · Engine Torque 16×16)',
    afterImagePath: '/assets/aistudio/image10_6cba1c21.png',
    afterCaptionFa: 'بعد از تغییر — حالت اختلاف مقداری (+20 تا +50 واحد از 1403 تا 6300 RPM)',
    displayModeFa: 'حالت اختلاف مقداری (Numeric Diff)',
    summaryFa:
      'جدول گشتاور موتور (Engine Torque · 16×16)؛ آزادسازی محدودیت گشتاور از دور 1403 RPM به بالا (+20 در بارهای سبک، +30/+40 در میانی و +50 در بارهای 69 تا 100%).',
  },
];

// ============================================================================
// 20-YEAR SIEMENS IRAN ENCYCLOPEDIA — 4 NEW DECLARATIVE A2UI VISUAL PAYLOADS
// ============================================================================

/** (1) 20-Year Siemens Evolution in Iran (1384–1405) Mermaid Flowchart */
export function buildSiemens20YearEvolutionMermaidPayload(): VisualRenderPayload {
  return {
    rendererType: 'native-mermaid',
    skillId: 'mermaid-siemens-20y-evolution',
    skillVersion: 1,
    status: 'approved',
    data: {
      titleFa: 'مسیر تکامل ۲۰ ساله ایسیوهای زیمنس در ایران (۱۳۸۴ تا ۱۴۰۵)',
      mermaidCode: `flowchart LR
  G1["۱۳۸۴–۱۳۸۶ · زیمنس VDO 16-bit<br/>فلش ۴۴ پایه M29F400FB<br/>C1, C2, C3 (بدون ایمو) · CI4, CI5 · 5WP4.11 · SIMK42"]
  G2["۱۳۸۶–۱۳۹۱ · عصر کنتیننتال<br/>فلش ۴۸ پایه M29F400BB<br/>CI6–CI8 · CIO/CIP/CIR/CID<br/>SIM2K-34VR (تک‌سوز) · SIM2K-48VR (دوگانه CA/CB) · EMS3132"]
  G3["۱۳۹۲–۱۳۹۶ · بومی‌سازی کروز و مالتی‌پلکس<br/>الفبای C G B I E S X Z<br/>CIM · CGE · CEE (اکوماکس) · CGX/CGS<br/>CIZ/CIU (EF7) · CR1–CR3 · CIX34/48"]
  G4["۱۳۹۷–۱۳۹۹ · عصر بدون فلش (No-Flash)<br/>حذف آی‌سی خارجی → حافظه داخل MCU<br/>CGD · CGE No-Flash · S100<br/>هشدار افت ولتاژ < 12.5V → قفل 9B00"]
  G5["۱۴۰۰–۱۴۰۵ · پردازنده ۳۲ بیتی و دریچه برقی<br/>EZU · EasyU 2.0 / 2.5 / 2.8 · CBR<br/>شبکه‌های اکوماکس 500kbps · SMS (FN/CCN) · NBCM تارا"]

  G1 --> G2 --> G3 --> G4 --> G5

  style G1 fill:#F8FAFC,stroke:#475569,color:#0F172A
  style G2 fill:#EFF6FF,stroke:#2563EB,color:#1E3A8A
  style G3 fill:#ECFDF5,stroke:#059669,color:#064E3B
  style G4 fill:#FEF2F2,stroke:#DC2626,color:#991B1B
  style G5 fill:#F5F3FF,stroke:#7C3AED,color:#4C1D95`,
    },
  };
}

/** (2) Anti-Brick Pre-Flight Decision Flowchart (Visual Label -> Auto-Detect -> Voltage >=12.5V -> 3-Code -> Checksum) */
export function buildSiemensAntiBrickPreflightMermaidPayload(): VisualRenderPayload {
  return {
    rendererType: 'native-mermaid',
    skillId: 'mermaid-siemens-antibrick-preflight',
    skillVersion: 1,
    status: 'approved',
    data: {
      titleFa: 'چارت تصمیم‌گیری ضدبریک (Anti-Brick Pre-Flight) پیش از دانلود و ریمپ ایسیوهای زیمنس و طرح زیمنس',
      mermaidCode: `flowchart TD
  S0["۱. بررسی چشمی لیبل کاغذی روی بدنه ایسیو"] --> S1{"آیا Kesens / LZNF / SSAT یا S48 است؟"}
  S1 -->|"بله — LZNF / SSAT"| STOP1["توقف! زیمنس نیست (پردازنده SPC56)<br/>عدم اعتماد به Auto-ID قدیمی · فقط فایل اختصاصی"]
  S1 -->|"بله — S48 پیروز شفق"| STOP2["توقف! معماری ساژم/والئو است<br/>فقط با پروتکل ساژم برنامه‌ریزی شود"]
  S1 -->|"خیر — زیمنس/کروز/کنتیننتال"| S2{"آیا CCX (ECMB/PGM10) یا CGE سال ۱۳۹۶ است؟"}
  S2 -->|"بله"| AUTO["اجباری: فقط Auto-Detect پروگرامر<br/>انتخاب دستی در CCX = نابودی Bootloader"]
  S2 -->|"خیر"| VCHK
  AUTO --> VCHK{"۲. کنترل ولتاژ باتری پیش از OBD Flash"}
  VCHK -->|"زیر 12.5V در No-Flash"| LOCK["خطر قفل 9B00 (CGD / CGE No-Flash / S100)<br/>نیازمند احیا با JTAG / K-TAG / GPT"]
  VCHK -->|"پایدار ≥ 12.5V"| CODE3["۳. تطبیق ۳ کد حیاتی:<br/>Boot Reference + Software Reference + Calibration Number<br/>(در CEE عدم تطابق Calib = قطعی کیلومترشمار)"]
  CODE3 --> CS{"۴. آیا EZU / EasyU ۳۲ بیتی است؟"}
  CS -->|"بله"| FIXCS["اصلاح اجباری Checksum پیش از رایت (جلوگیری از قفل موتور)"]
  CS -->|"خیر"| SAFE["آماده بکاپ‌گیری و رایت ایمن · بررسی CIZ→CIU در سنسور طوسی EF7"]
  FIXCS --> SAFE

  style STOP1 fill:#FEE2E2,stroke:#B91C1C,color:#7F1D1D
  style STOP2 fill:#FEF3C7,stroke:#D97706,color:#78350F
  style AUTO fill:#FFEDD5,stroke:#EA580C,color:#7C2D12
  style LOCK fill:#FEE2E2,stroke:#DC2626,color:#991B1B
  style SAFE fill:#DCFCE7,stroke:#16A34A,color:#14532D`,
    },
  };
}

/** (3) Full 18-Family Siemens Iran Master Reference Table (Native Spec Table Widget) */
export function buildSiemens18FamilyMasterMatrixPayload(): VisualRenderPayload {
  return {
    rendererType: 'native-spec-table',
    skillId: 'table-siemens-iran-18-families',
    skillVersion: 1,
    status: 'approved',
    data: {
      titleFa: 'جدول مرجع ۱۸ خانواده ایسیوهای زیمنس و طرح زیمنس در ایران (۱۳۸۴ تا ۱۴۰۵)',
      disclaimerFa: 'مرجع فنی یکپارچه‌شده بدون سطر شکسته — پیش از دانلود، برچسب، Auto-Detect و ۳ کد مرجع بررسی شوند.',
      columns: ['نام و کد اختصاری ایسیو', 'ماهیت و تکنولوژی ایسیو', 'خودروهای هدف در ایران', 'دریچه گاز', 'نکات و هشدارهای تخصصی'],
      rows: [
        { parameterFa: 'C1, C2, C3', stockValue: 'زیمنس VDO بدون سیستم ایموبلایزر', tunedValue: 'پراید، پژو ۴۰۵، پیکان وانت (مدل‌های ۸۴ تا ۸۶)', unit: 'سیمی و مکانیکی', notesFa: 'کاملاً فاقد قفل ضدسرقت، دارای آی‌سی فلش ۴۴ پایه بزرگ.' },
        { parameterFa: 'CI4 تا CI8', stockValue: 'زیمنس VDO و کنتیننتال ایموبلایزردار', tunedValue: 'پراید، ۴۰۵، پارس، سمند، پژو روآ', unit: 'سیمی و مکانیکی', notesFa: 'شروع استفاده از سیستم کد سوئیچ امنیتی در زیمنس.' },
        { parameterFa: 'CIO, CIP, CIR, CID', stockValue: 'کدهای تنظیمات کالیبره کنتیننتال', tunedValue: 'سمند XU7، پژو پارس و پژو ۴۰۵', unit: 'سیمی و مکانیکی', notesFa: 'سخت‌افزار کاملاً یکسان با CI8، تفاوت فقط در استاندارد آلایندگی نرم‌افزاری.' },
        { parameterFa: 'SIM2K-34VR', stockValue: 'زیمنس تک‌سوز بنزینی قدیمی (یورو ۲/۳)', tunedValue: 'پارس، پژو ۴۰۵، سمند (مدل‌های ۸۶ تا ۹۳)', unit: 'سیمی و مکانیکی', notesFa: 'کدهای نرم‌افزاری ۲۰۰۵ تا ۲۰۰۹. هرگز نباید با پلتفرم CGE یورو ۴ اشتباه گرفته شود.' },
        { parameterFa: 'SIM2K-48VR', stockValue: 'زیمنس دوگانه‌سوز پایه (کدهای سری CA و CB)', tunedValue: 'روآ سال، مزدا ۲۰۰۰ دوگانه، ۴۰۵ دوگانه‌سوز', unit: 'سیمی و مکانیکی', notesFa: 'مجهز به بردهای پیچیده برای مدیریت همزمان بنزین و گاز خشک CNG.' },
        { parameterFa: 'EMS3132', stockValue: 'زیمنس کنتیننتال اختصاصی موتور رنو', tunedValue: 'خودروهای ال۹۰، ساندرو، استپ‌وی', unit: 'سیمی / پتانسیومتر', notesFa: 'تنوع فایل بسیار بالا بر اساس یورو ۲/۴ و گیربکس دنده‌ای/اتوماتیک.' },
        { parameterFa: 'CGE', stockValue: 'زیمنس بنزینی یورو ۴ (نسخه‌های فلش‌دار و بدون فلش)', tunedValue: 'پارس، ۴۰۵، سمند، پراید، تیبا، نیسان', unit: 'سیمی و مکانیکی', notesFa: 'پرکاربردترین زیمنس. در مدل‌های No-Flash با افت ولتاژ دچار قفل 9B00 می‌شود.' },
        { parameterFa: 'CEE / CBM E4', stockValue: 'زیمنس شبکه‌دار اکوماکس یورو ۴', tunedValue: 'پژو ۲۰۶ تیپ ۵، پژو پارس مالتی‌پلکس', unit: 'سیمی و مکانیکی', notesFa: 'تطابق دقیق کالیبره برای جلوگیری از قطعی کامل عقربه کیلومتر در پشت آمپر ضروری است.' },
        { parameterFa: 'CGS / CGX', stockValue: 'زیمنس بنزینی اختصاصی محصولات سایپا', tunedValue: 'خودروهای تیبا، ساینا، پراید', unit: 'سیمی و مکانیکی', notesFa: 'نسخه اختصاصی سایپا با طراحی فشرده و برد کوتاه.' },
        { parameterFa: 'CR1, CR2, CR3', stockValue: 'زیمنس بردهای کوتاه (سری CR)', tunedValue: 'رانا، پراید، تیبا، ساینا', unit: 'سیمی و مکانیکی', notesFa: 'مدل CR3 ریمپ‌پذیری فوق‌العاده‌ای در افزایش شتاب اولیه دارد.' },
        { parameterFa: 'CIZ / CIU', stockValue: 'زیمنس اختصاصی موتور EF7 بنزینی', tunedValue: 'سمند و دنا تک‌سوز بنزینی', unit: 'سیمی و مکانیکی', notesFa: 'برای رفع خطای یکسره شدن فن در CIZ (به دلیل سنسور طوسی)، حتماً از دامپ CIU استفاده شود.' },
        { parameterFa: 'CGK, CGT, CEJ, CEH, CE4, CEF', stockValue: 'کدهای مکمل و خاص شبکه‌دار کروز', tunedValue: 'تیپ‌های محدود ۲۰۶، سمند و رانا', unit: 'سیمی و مکانیکی', notesFa: 'تفاوت‌های بسیار جزئی و حساس در پیکربندی ارتباطی شبکه مالتی‌پلکس.' },
        { parameterFa: 'CCX', stockValue: 'زیمنس دوگانه‌سوز با حساسیت بالا', tunedValue: 'سمند و ۴۰۵ دوگانه‌سوز', unit: 'سیمی و مکانیکی', notesFa: 'خطر نابودی کامل: هرگز نباید به صورت دستی دانلود شود؛ فقط از Auto-Detect استفاده کنید.' },
        { parameterFa: 'CIX34 (C34) و CIX48 (C48)', stockValue: 'زیمنس وانت نیسان زامیاد و آریسان (تک و دوگانه)', tunedValue: 'نیسان زامیاد، وانت آریسان', unit: 'سیمی و مکانیکی', notesFa: 'فاقد قابلیت دانلود بازگشتی مستقیم OBD (نیازمند خام‌سازی یا K-TAG است).' },
        { parameterFa: 'CBR', stockValue: 'زیمنس دوگانه‌سوز بسیار مدرن و شبکه‌دار', tunedValue: 'سمند، پارس، وانت آریسان دوگانه‌سوز', unit: 'سیمی و مکانیکی', notesFa: 'جایگزین ایمن و بسیار پایدار برای پلتفرم‌های پرریسک قدیمی.' },
        { parameterFa: 'EZU / EasyU (2.0/2.5/2.8)', stockValue: 'پردازنده‌های سریع ۳۲ بیتی دریچه برقی', tunedValue: '۲۰۶، ۲۰۷، دنا، ساینا S، تارا', unit: 'برقی (الکترونیکی)', notesFa: 'حساسیت شدید به الگوریتم چک‌سام. مدیریت موتور بر مبنای جداول گشتاور است.' },
        { parameterFa: 'LZNF / SSAT', stockValue: 'طرح زیمنس‌های چینی (پروژه کسنس / سازه‌پویش)', tunedValue: 'محصولات مختلف ایران‌خودرو و سایپا', unit: 'سیمی و مکانیکی', notesFa: 'به هیچ وجه زیمنس نیستند! دارای پردازنده SPC56 و قفل نرم‌افزاری بسیار شدید در SSAT.' },
        { parameterFa: 'SIMK42 (SIM2K-341)', stockValue: 'زیمنس کره‌ای برای خودروهای مونتاژی', tunedValue: 'خودروی کیا ریو سایپا', unit: 'سیمی و مکانیکی', notesFa: 'ساختار نرم‌افزاری و جداول کالیبراسیون بسیار مشابه با زیمنس‌های قدیمی VDO.' },
      ],
    },
  };
}

/** (4) 89-Pin IKCO vs 90-Pin Saipa Connector + 3-Code Safety Visual (Sanitized SVG) */
export function buildSiemens89vs90PinAnd3CodeSvgPayload(): VisualRenderPayload {
  const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 820 340" width="820" height="340">
  <rect x="0" y="0" width="820" height="340" rx="14" fill="#FAF9F6" stroke="#D8D2C5" stroke-width="1.5"/>
  <text x="410" y="30" text-anchor="middle" font-family="sans-serif" font-size="15.5" font-weight="700" fill="#1E3A5F">Siemens Iran Hardware Socket &amp; 3-Code Calibration Safety Guide</text>

  <!-- Left Card: 89-Pin IKCO vs 90-Pin Saipa -->
  <rect x="28" y="50" width="372" height="218" rx="10" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.5"/>
  <text x="214" y="74" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="700" fill="#1E3A5F">1. Socket Pin Count: IKCO 89-Pin vs Saipa 90-Pin</text>

  <!-- IKCO 89-Pin Box -->
  <rect x="48" y="92" width="156" height="122" rx="8" fill="#EFF6FF" stroke="#3B82F6"/>
  <text x="126" y="114" text-anchor="middle" font-family="sans-serif" font-size="12" font-weight="700" fill="#1D4ED8">IKCO (ایران‌خودرو)</text>
  <text x="126" y="148" text-anchor="middle" font-family="monospace" font-size="26" font-weight="700" fill="#1E3A5F">89 PIN</text>
  <text x="126" y="172" text-anchor="middle" font-family="sans-serif" font-size="10.5" fill="#334155">405 · Pars · Samand</text>
  <text x="126" y="190" text-anchor="middle" font-family="sans-serif" font-size="10.5" fill="#334155">206 · Rana · Dena · Arisan</text>
  <text x="126" y="206" text-anchor="middle" font-family="monospace" font-size="9.5" fill="#1D4ED8">CEE / CGE / CIZ / CCX</text>

  <!-- Saipa 90-Pin Box -->
  <rect x="224" y="92" width="156" height="122" rx="8" fill="#FFF7ED" stroke="#F97316"/>
  <text x="302" y="114" text-anchor="middle" font-family="sans-serif" font-size="12" font-weight="700" fill="#C2410C">SAIPA (سایپا)</text>
  <text x="302" y="148" text-anchor="middle" font-family="monospace" font-size="26" font-weight="700" fill="#9A3412">90 PIN</text>
  <text x="302" y="172" text-anchor="middle" font-family="sans-serif" font-size="10.5" fill="#334155">Pride · Tiba · Saina</text>
  <text x="302" y="190" text-anchor="middle" font-family="sans-serif" font-size="10.5" fill="#334155">Quick · Zamyad · Rio</text>
  <text x="302" y="206" text-anchor="middle" font-family="monospace" font-size="9.5" fill="#C2410C">CGX / CGS / CR1 / CR3</text>

  <text x="214" y="246" text-anchor="middle" font-family="sans-serif" font-size="10.5" font-weight="700" fill="#B91C1C">Warning: Do NOT rely on molded "CGE" text on plastic connector!</text>

  <!-- Right Card: 3-Code Safety Matching -->
  <rect x="420" y="50" width="372" height="218" rx="10" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.5"/>
  <text x="606" y="74" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="700" fill="#1E3A5F">2. Mandatory 3-Code Calibration Verification</text>

  <rect x="440" y="90" width="332" height="46" rx="7" fill="#FEF2F2" stroke="#EF4444"/>
  <text x="454" y="109" font-family="monospace" font-size="11.5" font-weight="700" fill="#991B1B">1) Boot Reference</text>
  <text x="454" y="126" font-family="sans-serif" font-size="10.5" fill="#7F1D1D">Core Bootloader — Mismatch prevents engine start (No-Start)</text>

  <rect x="440" y="146" width="332" height="46" rx="7" fill="#FFFBEB" stroke="#F59E0B"/>
  <text x="454" y="165" font-family="monospace" font-size="11.5" font-weight="700" fill="#92400E">2) Software Reference</text>
  <text x="454" y="182" font-family="sans-serif" font-size="10.5" fill="#78350F">Calculation Algorithms — Mismatch triggers MIL / Rough Running</text>

  <rect x="440" y="202" width="332" height="46" rx="7" fill="#ECFDF5" stroke="#10B981"/>
  <text x="454" y="221" font-family="monospace" font-size="11.5" font-weight="700" fill="#065F46">3) Calibration Number</text>
  <text x="454" y="238" font-family="sans-serif" font-size="10.5" fill="#064E3B">Factory Trim — In CEE / CBM E4 mismatch kills Speedometer!</text>

  <!-- Bottom Voltage & Checksum Strip -->
  <rect x="28" y="284" width="764" height="38" rx="8" fill="#1E3A5F"/>
  <text x="410" y="308" text-anchor="middle" font-family="sans-serif" font-size="12" font-weight="700" fill="#FAF9F6">OBD Voltage ≥ 12.5V (Avoid 9B00 Lock on No-Flash)  ·  EZU / EasyU Checksum Required  ·  CCX = Auto-Detect ONLY</text>
</svg>`;
  return {
    rendererType: 'sanitized-svg',
    skillId: 'svg-siemens-89vs90-3code',
    skillVersion: 1,
    status: 'approved',
    data: {
      titleFa: 'راهنمای فیزیکی سوکت ۸۹ پین ایران‌خودرو در برابر ۹۰ پین سایپا و قانون تطبیق ۳ کد مرجع زیمنس',
      svgMarkup,
    },
  };
}

