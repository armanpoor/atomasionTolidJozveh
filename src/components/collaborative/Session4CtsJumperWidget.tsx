import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Thermometer,
  Zap,
} from 'lucide-react';
import {
  M1_SOCKET_HIGHLIGHT_PINS,
  type M1SocketPinCell,
} from '../../lib/masterEncyclopedia/notebook6ChatsSession4Shared';

interface Props {
  className?: string;
}

const ROWS: Array<'A' | 'B' | 'C' | 'D'> = ['A', 'B', 'C', 'D'];
const COLS: Array<1 | 2 | 3 | 4> = [1, 2, 3, 4];

export const Session4CtsJumperWidget: React.FC<Props> = ({ className = '' }) => {
  const [jumperApplied, setJumperApplied] = useState(false);
  const [selectedPin, setSelectedPin] = useState<M1SocketPinCell | null>(
    M1_SOCKET_HIGHLIGHT_PINS.find((p) => p.code === 'M1D4') || null
  );

  const pinMap = new Map(M1_SOCKET_HIGHLIGHT_PINS.map((p) => [`${p.row}${p.col}`, p]));

  return (
    <section
      dir="rtl"
      data-testid="s4-cts-jumper-widget"
      className={`rounded-2xl border border-[#D8D1C4] dark:border-[#263142] bg-[#FAF8F5] dark:bg-[#0F141C] p-4 sm:p-5 ${className}`}
    >
      {/* Header + Interactive Toggle */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EAE4D9] dark:border-[#222D3D] pb-3.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#9A3412] dark:bg-[#B45309] text-white">
              <Thermometer className="h-4 w-4" />
            </span>
            <h4 className="text-sm font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
              نقشه بالینی رفع خطای منفی ۴۰ درجه (-40°C) ساژم و والئو — جامپر M1D4 به M1A3
            </h4>
          </div>
          <p className="text-xs text-[#57534E] dark:text-[#A8B3C5]">
            شبیه‌سازی اثر قطعی مسیر منفی داخلی PCB در سوکت مشکی M1 (S2000 / PL4 / J34) و بازیابی ولتاژ مرجع بدون شکافتن رزین
          </p>
        </div>

        <button
          type="button"
          data-testid="s4-cts-jumper-toggle"
          onClick={() => setJumperApplied((prev) => !prev)}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-extrabold transition cursor-pointer ${
            jumperApplied
              ? 'border-[#15803D] bg-[#14532D] text-white hover:bg-[#166534]'
              : 'border-[#B45309] bg-[#FEF3C7] dark:bg-[#3A2D10] text-[#92400E] dark:text-[#FCD34D] hover:bg-[#FDE68A] dark:hover:bg-[#4B3913]'
          }`}
        >
          <Zap className="h-3.5 w-3.5" />
          <span>
            {jumperApplied
              ? 'وضعیت فعلی: جامپر M1D4 ⇄ M1A3 متصل است (کلیک برای قطع)'
              : 'اعمال شبیه‌سازی جامپر M1D4 به M1A3'}
          </span>
        </button>
      </div>

      {/* Main Grid: Schematic + Telemetry */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left/Right: Socket M1 Pin Grid + Jumper Overlay */}
        <div className="rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-4 lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
              نمای کلیدی بخش A تا D سوکت مشکی M1 (۳۲ پین / بخش اصلی سنسورها)
            </span>
            <span className="font-mono text-[10.5px] text-[#6B645B] dark:text-[#8E9BB0]" dir="ltr">
              M1D4 (CTS GND) ⇄ M1A3 (REF GND)
            </span>
          </div>

          <div className="relative mx-auto max-w-[420px]">
            {/* Visual SVG Jumper Wire Overlay connecting M1A3 (row A col 3) to M1D4 (row D col 4) */}
            <svg
              viewBox="0 0 400 220"
              className="pointer-events-none absolute inset-0 z-10 h-full w-full"
              aria-hidden="true"
            >
              {jumperApplied ? (
                <>
                  <path
                    d="M 250 32 C 328 32, 348 110, 346 188"
                    fill="none"
                    stroke="#10B981"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                  />
                  <circle cx="250" cy="32" r="5" fill="#059669" />
                  <circle cx="346" cy="188" r="5" fill="#059669" />
                </>
              ) : (
                <path
                  d="M 250 32 C 328 32, 348 110, 346 188"
                  fill="none"
                  stroke="#DC2626"
                  strokeWidth="2"
                  strokeDasharray="5 5"
                  opacity="0.55"
                />
              )}
            </svg>

            <div className="grid grid-cols-4 gap-2" dir="ltr">
              {ROWS.map((row) =>
                COLS.map((col) => {
                  const pin = pinMap.get(`${row}${col}`);
                  if (!pin) return null;
                  const isM1D4 = pin.code === 'M1D4';
                  const isM1A3 = pin.code === 'M1A3';
                  const isCtsSig = pin.code === 'M1C2';
                  const isSelected = selectedPin?.code === pin.code;

                  let tileClasses =
                    'border-[#E2DDD3] dark:border-[#2A3648] bg-[#FAF9F6] dark:bg-[#111720] text-[#3E3934] dark:text-[#CBD5E1] hover:border-[#1E3A5F]';
                  if (isM1D4) {
                    tileClasses = jumperApplied
                      ? 'border-[#10B981] bg-[#ECFDF5] dark:bg-[#102920] text-[#065F46] dark:text-[#6EE7B7] font-extrabold'
                      : 'border-[#DC2626] bg-[#FEF2F2] dark:bg-[#2F1515] text-[#991B1B] dark:text-[#FCA5A5] font-extrabold';
                  } else if (isM1A3) {
                    tileClasses =
                      'border-[#10B981] bg-[#ECFDF5] dark:bg-[#102920] text-[#065F46] dark:text-[#6EE7B7] font-extrabold';
                  } else if (isCtsSig) {
                    tileClasses =
                      'border-[#2563EB] bg-[#EFF6FF] dark:bg-[#142238] text-[#1E3A8A] dark:text-[#93C5FD] font-bold';
                  }

                  return (
                    <button
                      key={pin.code}
                      type="button"
                      onClick={() => setSelectedPin(pin)}
                      className={`relative z-0 flex flex-col items-center justify-center rounded-lg border px-2 py-2.5 text-center transition cursor-pointer ${tileClasses} ${
                        isSelected ? 'ring-2 ring-[#1E3A5F] dark:ring-[#7EB3F5]' : ''
                      }`}
                    >
                      <span className="font-mono text-[11px]">{pin.code}</span>
                      <span className="mt-0.5 text-[9px] leading-3 opacity-85">
                        {isM1D4
                          ? jumperApplied
                            ? 'GND OK'
                            : 'OPEN!'
                          : isM1A3
                            ? 'REF GND'
                            : isCtsSig
                              ? 'CTS 5V'
                              : `Row ${row}`}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {selectedPin && (
            <div className="mt-3 rounded-lg border border-[#EAE4D9] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#111720] px-3 py-2 text-[11.5px]">
              <span className="font-mono font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]" dir="ltr">
                {selectedPin.code}
              </span>
              <span className="mx-1.5 text-[#8C8375]">—</span>
              <span className="text-[#1A1816] dark:text-[#E8ECF2]">{selectedPin.roleFa}</span>
            </div>
          )}
        </div>

        {/* Live Diagnostic Telemetry Comparison */}
        <div className="flex flex-col justify-between space-y-3 lg:col-span-5">
          <div
            className={`rounded-xl border p-3.5 space-y-2.5 ${
              jumperApplied
                ? 'border-[#D4E5D9] dark:border-[#234C36] bg-[#F4FAF6] dark:bg-[#102118]'
                : 'border-[#EBCAC4] dark:border-[#5C2626] bg-[#FDF5F3] dark:bg-[#231416]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-extrabold ${
                  jumperApplied
                    ? 'text-[#14532D] dark:text-[#6EE7B7]'
                    : 'text-[#991B1B] dark:text-[#FCA5A5]'
                }`}
              >
                {jumperApplied ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <AlertTriangle className="h-4 w-4" />
                )}
                <span>
                  {jumperApplied
                    ? 'پس از اتصال جامپر (M1D4 ⇄ M1A3)'
                    : 'پیش از جامپر (قطعی منفی لایه داخلی برد)'}
                </span>
              </span>
              <Activity className="h-4 w-4 text-[#6B645B] dark:text-[#8E9BB0]" />
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg bg-white dark:bg-[#161D27] p-2.5 border border-[#E2DDD3] dark:border-[#263142]">
                <div className="text-[10px] font-bold text-[#6B645B] dark:text-[#8E9BB0]">
                  دمای خوانده‌شده در دیاگ
                </div>
                <div
                  data-testid="s4-cts-temp-readout"
                  className={`mt-1 font-mono text-base font-extrabold tabular-nums ${
                    jumperApplied
                      ? 'text-[#14532D] dark:text-[#6EE7B7]'
                      : 'text-[#B91C1C] dark:text-[#FCA5A5]'
                  }`}
                  dir="ltr"
                >
                  {jumperApplied ? '+88 °C' : '-40 °C'}
                </div>
              </div>

              <div className="rounded-lg bg-white dark:bg-[#161D27] p-2.5 border border-[#E2DDD3] dark:border-[#263142]">
                <div className="text-[10px] font-bold text-[#6B645B] dark:text-[#8E9BB0]">
                  ولتاژ پایه سیگنال CTS (M1C2)
                </div>
                <div
                  className="mt-1 font-mono text-base font-extrabold tabular-nums text-[#1A1816] dark:text-[#E8ECF2]"
                  dir="ltr"
                >
                  {jumperApplied ? '0.68 V' : '4.98 V (Open)'}
                </div>
              </div>
            </div>

            <ul className="space-y-1 text-[11px] leading-5 text-[#3E3934] dark:text-[#CBD5E1]">
              <li>
                <strong>رفتار فن رادیاتور:</strong>{' '}
                {jumperApplied
                  ? 'عملکرد نرمال بر اساس جداول دمایی (دور کند ۹۰–۹۷°C)'
                  : 'روشن‌شدن دائم دور تند فن بلافاصله پس از باز کردن سوئیچ (حالت اضطراری)'}
              </li>
              <li>
                <strong>مخلوط سوخت و استارت:</strong>{' '}
                {jumperApplied
                  ? 'پاشش عادی، استارت نرم و مصرف سوخت استاندارد'
                  : 'سسات شدید، خام‌سوزی، دود سیاه و خفه‌کردن شمع‌ها در موتور گرم'}
              </li>
              <li>
                <strong>وضعیت خطای دیاگ:</strong>{' '}
                <span className="font-mono" dir="ltr">
                  {jumperApplied ? 'No Active CTS DTC' : 'P0118 (ECT Circuit High)'}
                </span>
              </li>
            </ul>
          </div>

          <div className="rounded-xl border border-[#E7D8B6] dark:border-[#5C4418] bg-[#FCF7EA] dark:bg-[#2A2010] p-3 text-[11px] leading-5 text-[#78350F] dark:text-[#FCD34D]">
            <strong>هشدار ضدبریک کارگاهی:</strong> پیش از برقراری جامپر، حتماً سلامت فشنگی آب و پیوستگی سیم‌کشی تا پشت سوکت M1 را با مولتی‌متر تأیید کنید. اتصال مستقیم M1D4 به بدنه شاسی توصیه نمی‌شود؛ منفی مرجع <span className="font-mono font-bold" dir="ltr">M1A3</span> نویز دینام را حذف و دقت ADC را حفظ می‌کند.
          </div>
        </div>
      </div>
    </section>
  );
};
