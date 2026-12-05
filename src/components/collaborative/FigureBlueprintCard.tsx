import React, { useEffect, useState } from 'react';
import { Clapperboard, Image as ImageIcon, Layers, Maximize2, X } from 'lucide-react';
import type { ParsedFigureBlueprintFields } from '../../lib/masterEncyclopedia/notebook20LessonsPart1Shared';

interface FigureBlueprintCardProps {
  blueprint: ParsedFigureBlueprintFields;
}

interface SchematicMeta {
  categoryLabelFa: string;
  subtitleFa: string;
  svg: React.ReactNode;
}

/**
 * Deterministic 0-LLM Inline SVG Technical Schematic Mapper.
 * Inspects figureCode, videoSection, and requiredScreenshotDescFa to render a sharp
 * engineering schematic directly inside every Reference Figure Blueprint Card.
 */
function buildDeterministicSchematic(bp: ParsedFigureBlueprintFields): SchematicMeta {
  const hay = `${bp.figureCode} ${bp.referenceVideoFile} ${bp.videoSection} ${bp.requiredScreenshotDescFa}`.toLowerCase();

  // 1) Bosch NOREAD / 010 Editor / Hex Unlock / C03SU4C2
  if (hay.includes('noread') || hay.includes('010 editor') || hay.includes('c03su4c2') || hay.includes('4e 4f')) {
    return {
      categoryLabelFa: 'دیاگرام هگز دامپ · قفل NOREAD و کد کالیبراسیون',
      subtitleFa: 'Hex Offset Block · 4E 4F 52 45 41 44 / 0x10000',
      svg: (
        <svg viewBox="0 0 640 210" className="w-full h-auto" role="img" aria-label={bp.figureCode}>
          <rect x="0" y="0" width="640" height="210" rx="10" fill="#0F172A" />
          <rect x="18" y="18" width="604" height="32" rx="6" fill="#1E293B" />
          <text x="320" y="39" textAnchor="middle" fill="#93C5FD" fontSize="12" fontFamily="monospace" fontWeight="700">
            010 EDITOR · HEX PATTERN GUARD &amp; CALIBRATION ID (0x10000)
          </text>
          <rect x="28" y="66" width="278" height="122" rx="8" fill="#111827" stroke="#EF4444" strokeWidth="1.4" />
          <text x="167" y="88" textAnchor="middle" fill="#FCA5A5" fontSize="11" fontFamily="monospace" fontWeight="700">
            FF FF FF [4E 4F 52 45 41 44] FF FF
          </text>
          <text x="167" y="114" textAnchor="middle" fill="#F87171" fontSize="12" fontFamily="monospace" fontWeight="700">
            ASCII: &quot;N O R E A D&quot; / &quot;N F R E A D&quot;
          </text>
          <path d="M90 132 L244 132" stroke="#334155" strokeDasharray="4 3" />
          <text x="167" y="156" textAnchor="middle" fill="#CBD5E1" fontSize="10.5" fontFamily="Vazirmatn, Tahoma, sans-serif">
            جایگزینی با FF FF FF FF FF FF ← باز شدن قفل WinOLS
          </text>
          <text x="167" y="175" textAnchor="middle" fill="#64748B" fontSize="10" fontFamily="monospace">
            Lock Block Status: PROTECTED ⇄ UNLOCKED
          </text>

          <rect x="334" y="66" width="278" height="122" rx="8" fill="#111827" stroke="#10B981" strokeWidth="1.4" />
          <text x="473" y="88" textAnchor="middle" fill="#6EE7B7" fontSize="11" fontFamily="monospace" fontWeight="700">
            SIEMENS ID @ 0x10000 (C34 → FA DECODE)
          </text>
          <rect x="358" y="102" width="230" height="30" rx="5" fill="#1E293B" />
          <text x="473" y="121" textAnchor="middle" fill="#FDE68A" fontSize="12" fontFamily="monospace" fontWeight="700">
            C03SU4C2  ──▶  KARKHANEH1
          </text>
          <text x="473" y="156" textAnchor="middle" fill="#CBD5E1" fontSize="10.5" fontFamily="Vazirmatn, Tahoma, sans-serif">
            تغییر امضای کالیبراسیون پس از دیکود بلوک در Hex Editor
          </text>
          <text x="473" y="175" textAnchor="middle" fill="#34D399" fontSize="10" fontFamily="monospace">
            TNM 7000 Manual Checksum Before Write
          </text>
        </svg>
      ),
    };
  }

  // 2) Bilinear 2D Interpolation OR 7 Spark Zones (ME7.4.4)
  if (hay.includes('درونیابی') || hay.includes('bilinear') || hay.includes('زون') || hay.includes('۷ گانه') || hay.includes('7 گانه') || hay.includes('جدول جرقه')) {
    return {
      categoryLabelFa: 'دیاگرام ماتریس جرقه ME7.4.4 و درونیابی دوبعدی Bilinear',
      subtitleFa: '7 Ignition Zones · (X₁,X₂) × (Y₁,Y₂) Interpolation',
      svg: (
        <svg viewBox="0 0 640 215" className="w-full h-auto" role="img" aria-label={bp.figureCode}>
          <rect x="0" y="0" width="640" height="215" rx="10" fill="#F8FAFC" stroke="#CBD5E1" />
          {/* Left: 7-Zone Matrix */}
          <rect x="18" y="18" width="320" height="178" rx="8" fill="#FFFFFF" stroke="#94A3B8" />
          <text x="178" y="38" textAnchor="middle" fill="#1E3A5F" fontSize="11.5" fontWeight="700" fontFamily="Vazirmatn, Tahoma, sans-serif">
            نقشه زون‌های جرقه Bosch ME7.4.4 (Load × RPM)
          </text>
          {[
            { x: 32, y: 52, w: 68, h: 38, c: '#DBEAFE', t: 'Zone 1 Idle' },
            { x: 106, y: 52, w: 110, h: 38, c: '#DCFCE7', t: 'Zone 2 Cruise' },
            { x: 222, y: 52, w: 102, h: 38, c: '#FEF9C3', t: 'Zone 3 Overrun' },
            { x: 32, y: 96, w: 140, h: 40, c: '#E0E7FF', t: 'Zone 4 Part Load' },
            { x: 178, y: 96, w: 146, h: 40, c: '#FFEDD5', t: 'Zone 5 Tip-In' },
            { x: 32, y: 142, w: 140, h: 42, c: '#FEE2E2', t: 'Zone 6 Low-WOT' },
            { x: 178, y: 142, w: 146, h: 42, c: '#FECACA', t: 'Zone 7 High-WOT' },
          ].map((z) => (
            <g key={z.t}>
              <rect x={z.x} y={z.y} width={z.w} height={z.h} rx="5" fill={z.c} stroke="#64748B" strokeWidth="0.8" />
              <text x={z.x + z.w / 2} y={z.y + z.h / 2 + 4} textAnchor="middle" fill="#0F172A" fontSize="10" fontFamily="monospace" fontWeight="700">
                {z.t}
              </text>
            </g>
          ))}
          {/* Right: 2D Bilinear Cell */}
          <rect x="354" y="18" width="268" height="178" rx="8" fill="#FFFFFF" stroke="#1E3A5F" />
          <text x="488" y="38" textAnchor="middle" fill="#1E3A5F" fontSize="11.5" fontWeight="700" fontFamily="Vazirmatn, Tahoma, sans-serif">
            شبکه ۴ گوشه درونیابی دوبعدی Bilinear
          </text>
          <rect x="394" y="56" width="188" height="96" fill="#EFF6FF" stroke="#2563EB" strokeWidth="1.5" />
          <line x1="394" y1="100" x2="582" y2="100" stroke="#93C5FD" strokeDasharray="4 3" />
          <line x1="478" y1="56" x2="478" y2="152" stroke="#93C5FD" strokeDasharray="4 3" />
          <circle cx="394" cy="56" r="5" fill="#1E3A5F" />
          <circle cx="582" cy="56" r="5" fill="#1E3A5F" />
          <circle cx="394" cy="152" r="5" fill="#1E3A5F" />
          <circle cx="582" cy="152" r="5" fill="#1E3A5F" />
          <circle cx="478" cy="100" r="6.5" fill="#DC2626" stroke="#FFFFFF" strokeWidth="1.5" />
          <text x="386" y="52" textAnchor="end" fill="#0F172A" fontSize="10" fontFamily="monospace">Q11</text>
          <text x="590" y="52" textAnchor="start" fill="#0F172A" fontSize="10" fontFamily="monospace">Q21</text>
          <text x="386" y="160" textAnchor="end" fill="#0F172A" fontSize="10" fontFamily="monospace">Q12</text>
          <text x="590" y="160" textAnchor="start" fill="#0F172A" fontSize="10" fontFamily="monospace">Q22</text>
          <text x="478" y="117" textAnchor="middle" fill="#991B1B" fontSize="10" fontFamily="monospace" fontWeight="700">(X, Y) → P</text>
          <text x="488" y="182" textAnchor="middle" fill="#475569" fontSize="10" fontFamily="monospace">
            Hex × Factor + Offset = Physical °BTDC
          </text>
        </svg>
      ),
    };
  }

  // 3) Dyno / Wideband LSU 4.9 / Plex Knock / Dragy GPS / M18 Bung
  if (hay.includes('داینو') || hay.includes('وایدبند') || hay.includes('lsu') || hay.includes('aem') || hay.includes('plex') || hay.includes('dragy') || hay.includes('egt') || hay.includes('بوشن') || hay.includes('۱۰۷')) {
    return {
      categoryLabelFa: 'دیاگرام تجهیزات اندازه‌گیری داینو، LSU 4.9 و ناک‌پیشرفته',
      subtitleFa: 'Ramp Run · LSU 4.9 Nernst · Plex Knock · Dragy Slope < 1%',
      svg: (
        <svg viewBox="0 0 640 210" className="w-full h-auto" role="img" aria-label={bp.figureCode}>
          <rect x="0" y="0" width="640" height="210" rx="10" fill="#0F172A" />
          {/* Left: Power/Torque Dyno Curve */}
          <rect x="18" y="18" width="296" height="174" rx="8" fill="#1E293B" stroke="#334155" />
          <text x="166" y="38" textAnchor="middle" fill="#E2E8F0" fontSize="11" fontWeight="700" fontFamily="Vazirmatn, Tahoma, sans-serif">
            منحنی داینو (ME7.4.4 Run 1 → Run 7)
          </text>
          <line x1="46" y1="162" x2="294" y2="162" stroke="#475569" strokeWidth="1.2" />
          <line x1="46" y1="54" x2="46" y2="162" stroke="#475569" strokeWidth="1.2" />
          {/* Stock Curve */}
          <path d="M52 146 Q140 112 215 96 T286 106" fill="none" stroke="#94A3B8" strokeWidth="2" strokeDasharray="4 3" />
          {/* Tuned Curve */}
          <path d="M52 140 Q140 88 220 66 T288 74" fill="none" stroke="#38BDF8" strokeWidth="3" />
          {/* Linear AFR */}
          <line x1="52" y1="126" x2="288" y2="124" stroke="#10B981" strokeWidth="2" />
          <text x="166" y="180" textAnchor="middle" fill="#38BDF8" fontSize="10" fontFamily="monospace" fontWeight="700">
            90HP/110Nm ──▶ 107HP/153Nm · AFR خطی
          </text>

          {/* Right: LSU 4.9 / Exhaust Sensor Mount Angle (10 to 2 o'clock / 15-90°) */}
          <rect x="330" y="18" width="292" height="174" rx="8" fill="#1E293B" stroke="#334155" />
          <text x="476" y="38" textAnchor="middle" fill="#FDE68A" fontSize="11" fontWeight="700" fontFamily="Vazirmatn, Tahoma, sans-serif">
            نصب وایدبند M18×1.5 (زاویه ۱۵° تا ۹۰° رو به بالا)
          </text>
          <circle cx="476" cy="118" r="40" fill="#0F172A" stroke="#64748B" strokeWidth="6" />
          {/* Allowed upper arc */}
          <path d="M442 98 A40 40 0 0 1 510 98" fill="none" stroke="#10B981" strokeWidth="5" />
          {/* Probe tilted 45 deg up-right */}
          <line x1="476" y1="118" x2="522" y2="68" stroke="#38BDF8" strokeWidth="5" strokeLinecap="round" />
          <text x="476" y="176" textAnchor="middle" fill="#A7F3D0" fontSize="10" fontFamily="monospace">
            ساعت ۱۰ تا ۲ (پیشگیری از تراکم رطوبت) · Air Cal: 20.9
          </text>
        </svg>
      ),
    };
  }

  // 4) WinOLS 2D Harmonic Yellow-Blue Extraction / Map Axis / Connected Project
  if (hay.includes('هارمونیک') || hay.includes('winols') || hay.includes('2d') || hay.includes('پراپرتیس') || hay.includes('محور') || hay.includes('connected') || hay.includes('20 20 20') || hay.includes('چک‌سام')) {
    return {
      categoryLabelFa: 'دیاگرام پنجره 2D وینولز، الگوی هارمونیک زرد و همگام‌سازی پروژه',
      subtitleFa: 'Yellow Bold Axis · Blue Map Grid · M / W / K / Ctrl+T / F11',
      svg: (
        <svg viewBox="0 0 640 205" className="w-full h-auto" role="img" aria-label={bp.figureCode}>
          <rect x="0" y="0" width="640" height="205" rx="10" fill="#FFFFFF" stroke="#CBD5E1" />
          <rect x="18" y="16" width="604" height="28" rx="6" fill="#1E3A5F" />
          <text x="320" y="34" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontFamily="monospace" fontWeight="700">
            WINOLS 2D HARMONIC VIEW · ALIGN [M / W] → CREATE [K] → TRANSPOSE [CTRL+T]
          </text>
          {/* Yellow bold axis waves */}
          <path d="M26 144 L44 80 L58 144 L74 72 L92 144 L110 66 L130 144" fill="none" stroke="#F59E0B" strokeWidth="3.5" />
          <text x="78" y="166" textAnchor="middle" fill="#B45309" fontSize="10" fontWeight="700" fontFamily="Vazirmatn, Tahoma, sans-serif">
            محورهای زرد پررنگ (X / Y)
          </text>
          {/* Blue translucent repeated map waves */}
          {[150, 210, 270, 330].map((x0, idx) => (
            <path
              key={x0}
              d={`M${x0} 144 Q${x0 + 28} ${96 - idx * 8} ${x0 + 52} 144`}
              fill="rgba(59,130,246,0.18)"
              stroke="#2563EB"
              strokeWidth="2"
            />
          ))}
          <text x="265" y="166" textAnchor="middle" fill="#1D4ED8" fontSize="10" fontWeight="700" fontFamily="Vazirmatn, Tahoma, sans-serif">
            موج‌های هم‌تراز جدول اصلی (ستون‌های تراز شده)
          </text>
          {/* Connected diff card */}
          <rect x="424" y="58" width="194" height="122" rx="8" fill="#F8FAFC" stroke="#94A3B8" />
          <text x="521" y="78" textAnchor="middle" fill="#0F172A" fontSize="10.5" fontFamily="monospace" fontWeight="700">
            OFFSET SYNC (0x0000)
          </text>
          <text x="521" y="102" textAnchor="middle" fill="#DC2626" fontSize="11" fontFamily="monospace" fontWeight="700">
            ORI: 20 20 20 [01]
          </text>
          <text x="521" y="122" textAnchor="middle" fill="#059669" fontSize="11" fontFamily="monospace" fontWeight="700">
            MOD: 20 20 20 [00]
          </text>
          <text x="521" y="150" textAnchor="middle" fill="#475569" fontSize="9.8" fontFamily="Vazirmatn, Tahoma, sans-serif">
            کلیدهای U / Ctrl+U (تفاوت بعدی)
          </text>
          <text x="521" y="168" textAnchor="middle" fill="#475569" fontSize="9.8" fontFamily="monospace">
            Ctrl+G: 0AD6D · F11: Revert
          </text>
        </svg>
      ),
    };
  }

  // 5) Boot Mode / Mask ROM / Idle Hunting 2x2 / Multiplex CRUISE / Spark Plug Atlas
  if (hay.includes('boot') || hay.includes('idle') || hay.includes('cruise') || hay.includes('مالتی') || hay.includes('شمع') || hay.includes('آندوسکوپ') || hay.includes('بریک')) {
    return {
      categoryLabelFa: 'دیاگرام ریکاوری Boot Mode، فرمول ۲×۲ Idle و اطلس شبکه/شمع',
      subtitleFa: 'Boot Pin 1-10kΩ · Idle 2×2 Revert · BCN/FN/CBM/ICN (CRUISE)',
      svg: (
        <svg viewBox="0 0 640 205" className="w-full h-auto" role="img" aria-label={bp.figureCode}>
          <rect x="0" y="0" width="640" height="205" rx="10" fill="#F8FAFC" stroke="#CBD5E1" />
          {/* Left: 2x2 Revert Matrix */}
          <rect x="18" y="18" width="210" height="168" rx="8" fill="#FFFFFF" stroke="#D97706" />
          <text x="123" y="38" textAnchor="middle" fill="#92400E" fontSize="10.5" fontWeight="700" fontFamily="Vazirmatn, Tahoma, sans-serif">
            فرمول طلایی Idle (۲ سطر × ۲ ستون فابریک)
          </text>
          {[0, 1, 2, 3].map((r) =>
            [0, 1, 2, 3].map((c) => {
              const keepOri = r < 2 || c < 2;
              return (
                <rect
                  key={`${r}-${c}`}
                  x={42 + c * 42}
                  y={52 + r * 28}
                  width="38"
                  height="24"
                  rx="4"
                  fill={keepOri ? '#FEF3C7' : '#DBEAFE'}
                  stroke={keepOri ? '#D97706' : '#2563EB'}
                />
              );
            })
          )}
          <text x="123" y="176" textAnchor="middle" fill="#78350F" fontSize="9.5" fontFamily="Vazirmatn, Tahoma, sans-serif">
            نارنجی: بازگشت به ORI · آبی: مجاز برای ریمپ
          </text>

          {/* Center: Boot Pin Mask ROM */}
          <rect x="242" y="18" width="184" height="168" rx="8" fill="#FFFFFF" stroke="#DC2626" />
          <text x="334" y="38" textAnchor="middle" fill="#991B1B" fontSize="10.5" fontWeight="700" fontFamily="Vazirmatn, Tahoma, sans-serif">
            ریکاوری Boot Mode (Mask ROM)
          </text>
          <rect x="266" y="54" width="136" height="44" rx="6" fill="#0F172A" />
          <text x="334" y="74" textAnchor="middle" fill="#F8FAFC" fontSize="10" fontFamily="monospace" fontWeight="700">
            MCU BOOT PIN
          </text>
          <text x="334" y="90" textAnchor="middle" fill="#FCA5A5" fontSize="9.5" fontFamily="monospace">
            1–10 kΩ → GND
          </text>
          <text x="334" y="122" textAnchor="middle" fill="#334155" fontSize="10" fontFamily="Vazirmatn, Tahoma, sans-serif">
            تغذیه تثبیت‌شده ۱۳.۵–۱۴V
          </text>
          <text x="334" y="144" textAnchor="middle" fill="#334155" fontSize="10" fontFamily="Vazirmatn, Tahoma, sans-serif">
            بدون قطع سوئیچ در سناریو ۲
          </text>

          {/* Right: Multiplex CRUISE */}
          <rect x="440" y="18" width="182" height="168" rx="8" fill="#FFFFFF" stroke="#1E3A5F" />
          <text x="531" y="38" textAnchor="middle" fill="#1E3A5F" fontSize="10.5" fontWeight="700" fontFamily="Vazirmatn, Tahoma, sans-serif">
            تشخیص مالتی‌پلکس &amp; شمع
          </text>
          <circle cx="531" cy="88" r="32" fill="#0F172A" stroke="#38BDF8" strokeWidth="2.5" />
          <text x="531" y="95" textAnchor="middle" fill="#FDE047" fontSize="10" fontFamily="monospace" fontWeight="700">
            CRUISE
          </text>
          <text x="531" y="140" textAnchor="middle" fill="#047857" fontSize="10" fontFamily="monospace" fontWeight="700">
            BCN · FN · CBM · ICN
          </text>
          <text x="531" y="162" textAnchor="middle" fill="#475569" fontSize="9.5" fontFamily="Vazirmatn, Tahoma, sans-serif">
            پایش آندوسکوپی + شمع ۳–۵ هزار km
          </text>
        </svg>
      ),
    };
  }

  // 6) Generic / TNM / Hardware / DAMOS / Flow Blueprint
  return {
    categoryLabelFa: 'شماتیک فنی بلوپرینت و معماری داده کالیبراسیون',
    subtitleFa: bp.referenceVideoFile || 'ECU Remap Reference Architecture',
    svg: (
      <svg viewBox="0 0 640 190" className="w-full h-auto" role="img" aria-label={bp.figureCode}>
        <rect x="0" y="0" width="640" height="190" rx="10" fill="#FAF9F6" stroke="#D8D2C5" />
        <rect x="20" y="20" width="170" height="110" rx="8" fill="#FFFFFF" stroke="#1E3A5F" strokeWidth="1.5" />
        <text x="105" y="48" textAnchor="middle" fill="#1E3A5F" fontSize="11" fontWeight="700" fontFamily="Vazirmatn, Tahoma, sans-serif">
          ۱. استخراج و خوانش ORI
        </text>
        <text x="105" y="74" textAnchor="middle" fill="#475569" fontSize="10" fontFamily="monospace">
          TNM / OBD / Bench / Boot
        </text>
        <text x="105" y="98" textAnchor="middle" fill="#64748B" fontSize="9.5" fontFamily="Vazirmatn, Tahoma, sans-serif">
          تطبیق اندیان، پین‌اوت و بکاپ
        </text>

        <line x1="196" y1="75" x2="228" y2="75" stroke="#1E3A5F" strokeWidth="2" />
        <polygon points="228,70 236,75 228,80" fill="#1E3A5F" />

        <rect x="236" y="20" width="170" height="110" rx="8" fill="#FFFFFF" stroke="#2563EB" strokeWidth="1.5" />
        <text x="321" y="48" textAnchor="middle" fill="#1D4ED8" fontSize="11" fontWeight="700" fontFamily="Vazirmatn, Tahoma, sans-serif">
          ۲. تحلیل و ریمپ کالیبراسیون
        </text>
        <text x="321" y="74" textAnchor="middle" fill="#475569" fontSize="10" fontFamily="monospace">
          Factor · Offset · Map Pack
        </text>
        <text x="321" y="98" textAnchor="middle" fill="#64748B" fontSize="9.5" fontFamily="Vazirmatn, Tahoma, sans-serif">
          تصحیح Checksum و مرزهای ایمن
        </text>

        <line x1="412" y1="75" x2="444" y2="75" stroke="#059669" strokeWidth="2" />
        <polygon points="444,70 452,75 444,80" fill="#059669" />

        <rect x="452" y="20" width="168" height="110" rx="8" fill="#ECFDF5" stroke="#059669" strokeWidth="1.5" />
        <text x="536" y="48" textAnchor="middle" fill="#065F46" fontSize="11" fontWeight="700" fontFamily="Vazirmatn, Tahoma, sans-serif">
          ۳. رایت MOD و صحه‌سنجی
        </text>
        <text x="536" y="74" textAnchor="middle" fill="#047857" fontSize="10" fontFamily="monospace">
          Live Data · Dyno · Adaptation
        </text>
        <text x="536" y="98" textAnchor="middle" fill="#065F46" fontSize="9.5" fontFamily="Vazirmatn, Tahoma, sans-serif">
          کنترل ناک، EGT و خطای شبکه
        </text>

        <rect x="20" y="144" width="600" height="30" rx="6" fill="#EFEAE0" />
        <text x="320" y="163" textAnchor="middle" fill="#3E3934" fontSize="10.5" fontWeight="700" fontFamily="Vazirmatn, Tahoma, sans-serif">
          {bp.figureCode} — {(bp.videoSection || bp.requiredScreenshotDescFa).slice(0, 74)}
        </text>
      </svg>
    ),
  };
}

/**
 * Standardized Reference Figure Blueprint Card rendered inline inside
 * `MasterUnitRichRenderer` for all Session 5A & 5B `🖼️ **[شکل ...]**` tags.
 * Includes deterministic inline technical SVG schematic + click-to-zoom lightbox.
 */
export const FigureBlueprintCard: React.FC<FigureBlueprintCardProps> = ({ blueprint }) => {
  const [zoomOpen, setZoomOpen] = useState(false);
  const schematic = buildDeterministicSchematic(blueprint);

  useEffect(() => {
    if (!zoomOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoomOpen]);

  return (
    <>
      <figure
        data-testid="figure-blueprint-card"
        className="my-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/70 overflow-hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-slate-100/90 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <ImageIcon className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
            <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
              بلوپرینت شکل مرجع · {blueprint.figureCode}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setZoomOpen(true)}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-0.5 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Maximize2 className="w-3 h-3" />
            <span>بزرگ‌نمایی شماتیک</span>
          </button>
        </div>

        {/* Deterministic Technical SVG Schematic */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => setZoomOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setZoomOpen(true);
            }
          }}
          className="px-4 pt-3.5 cursor-zoom-in"
          aria-label={`بزرگ‌نمایی ${blueprint.figureCode}`}
        >
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-2">
            <div className="mb-1.5 flex items-center justify-between gap-2 text-[10.5px] text-slate-500 dark:text-slate-400">
              <span className="font-bold text-slate-700 dark:text-slate-300">
                {schematic.categoryLabelFa}
              </span>
              <span className="font-mono" dir="ltr">
                {schematic.subtitleFa}
              </span>
            </div>
            {schematic.svg}
          </div>
        </div>

        <div className="px-4 py-3.5 space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700 dark:text-slate-300">
            <div className="flex items-start gap-2 rounded-lg bg-white dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800/80 px-3 py-2">
              <Clapperboard className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                  فایل ویدئوی مرجع
                </div>
                <div className="font-bold text-slate-800 dark:text-slate-100 break-words">
                  {blueprint.referenceVideoFile}
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2 rounded-lg bg-white dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800/80 px-3 py-2">
              <Layers className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                  بخش ویدئو
                </div>
                <div className="font-bold text-slate-800 dark:text-slate-100 break-words">
                  {blueprint.videoSection}
                </div>
              </div>
            </div>
          </div>

          <figcaption className="text-xs leading-relaxed text-slate-700 dark:text-slate-200 pt-1">
            <span className="font-bold text-slate-900 dark:text-slate-100">
              شرح تصویر / اسکرین‌شات مورد نیاز:{' '}
            </span>
            {blueprint.requiredScreenshotDescFa}
          </figcaption>
        </div>
      </figure>

      {/* Click-to-Zoom Lightbox Modal */}
      {zoomOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={`بزرگ‌نمایی ${blueprint.figureCode}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setZoomOpen(false);
          }}
        >
          <div
            dir="rtl"
            className="w-full max-w-4xl rounded-2xl border border-slate-700 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h4 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                  {blueprint.figureCode} — {schematic.categoryLabelFa}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {blueprint.referenceVideoFile} · {blueprint.videoSection}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setZoomOpen(false)}
                aria-label="بستن بزرگ‌نمایی"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
              {schematic.svg}
            </div>
            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              {blueprint.requiredScreenshotDescFa}
            </p>
          </div>
        </div>
      )}
    </>
  );
};
