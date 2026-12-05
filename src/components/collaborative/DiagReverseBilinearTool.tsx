import React, { useState } from 'react';
import { Calculator, Check, Copy, Grid, Info } from 'lucide-react';
import {
  DIAG_REVERSE_PRESETS,
  solveBilinear2DInterpolation,
  solveDiagToDumpReverse,
  type EcuBitWidth,
  type EcuEndianness,
} from '../../lib/masterEncyclopedia/notebook20LessonsPart2Shared';

/**
 * Tool 1 (Session 5B — Lessons 12, 15, 17):
 * 1) WinOLS Diag-to-Dump Reverse Calculator (live diag value -> Raw Decimal, Hex LoHi/HiLo, Binary, Ctrl+B & WinOLS Properties)
 * 2) Interactive 2D Bilinear Interpolation Solver for Bosch/Siemens Spark & Fuel Tables
 */
export const DiagReverseBilinearTool: React.FC = () => {
  // Reverse calculator state (defaults to MVM 315 M7.8 97°C -> 193 example from Lesson 17)
  const [selectedPresetId, setSelectedPresetId] = useState<string>(DIAG_REVERSE_PRESETS[0].id);
  const [realValue, setRealValue] = useState<string>(String(DIAG_REVERSE_PRESETS[0].sampleRealValue));
  const [factor, setFactor] = useState<string>(String(DIAG_REVERSE_PRESETS[0].factor));
  const [offset, setOffset] = useState<string>(String(DIAG_REVERSE_PRESETS[0].offset));
  const [bitWidth, setBitWidth] = useState<EcuBitWidth>(DIAG_REVERSE_PRESETS[0].bitWidth);
  const [endianness, setEndianness] = useState<EcuEndianness>(DIAG_REVERSE_PRESETS[0].endianness);
  const [signed, setSigned] = useState<boolean>(DIAG_REVERSE_PRESETS[0].signed);
  const [copiedPattern, setCopiedPattern] = useState(false);

  // 2D Bilinear interpolation solver state (Lesson 12 Bosch ME7.4.4 spark example)
  const [x1, setX1] = useState('2500');
  const [x2, setX2] = useState('3000');
  const [y1, setY1] = useState('40');
  const [y2, setY2] = useState('60');
  const [q11, setQ11] = useState('22');
  const [q21, setQ21] = useState('26');
  const [q12, setQ12] = useState('18');
  const [q22, setQ22] = useState('20');
  const [targetX, setTargetX] = useState('2750');
  const [targetY, setTargetY] = useState('50');

  const applyPreset = (presetId: string) => {
    const found = DIAG_REVERSE_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setSelectedPresetId(found.id);
    setRealValue(String(found.sampleRealValue));
    setFactor(String(found.factor));
    setOffset(String(found.offset));
    setBitWidth(found.bitWidth);
    setEndianness(found.endianness);
    setSigned(found.signed);
  };

  const rev = solveDiagToDumpReverse({
    realValue: Number(realValue),
    factor: Number(factor),
    offset: Number(offset),
    bitWidth,
    endianness,
    signed,
  });

  const bilinear = solveBilinear2DInterpolation({
    x1: Number(x1),
    x2: Number(x2),
    y1: Number(y1),
    y2: Number(y2),
    q11: Number(q11),
    q21: Number(q21),
    q12: Number(q12),
    q22: Number(q22),
    x: Number(targetX),
    y: Number(targetY),
  });

  const handleCopyCtrlB = async () => {
    try {
      await navigator.clipboard.writeText(rev.ctrlBSearchPattern);
      setCopiedPattern(true);
      window.setTimeout(() => setCopiedPattern(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="space-y-6" data-testid="diag-reverse-bilinear-tool">
      {/* SECTION 1: DIAG-TO-DUMP REVERSE CALCULATOR */}
      <section className="rounded-xl border border-[#DFD9CC] dark:border-[#334155] bg-white dark:bg-[#161D27] p-4 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#EFECE4] dark:border-[#222D3D] pb-3">
          <div>
            <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
              <Calculator className="h-4 w-4 shrink-0" />
              <span>۱. ماشین‌حساب معکوس دیاگ به دامپ (WinOLS Diag → Raw / Hex)</span>
            </h4>
            <p className="mt-0.5 text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
              تبدیل عدد زنده خوانده‌شده از دیاگ (مثل ۹۷°C، ۱۰۲°C یا ۱۴.۷ AFR) به عدد خام هگز برای جستجوی مستقیم در دامپ
            </p>
          </div>
          <span className="font-mono text-[11px] font-bold text-[#475569] dark:text-[#94A3B8]" dir="ltr">
            Raw = (Real - Offset) / Factor
          </span>
        </div>

        {/* 7 Preset Buttons */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-bold text-[#57534E] dark:text-[#A8B3C5]">
            پریست‌های مستند کتاب (دروس ۱۲، ۱۵ و ۱۷):
          </div>
          <div className="flex flex-wrap gap-1.5">
            {DIAG_REVERSE_PRESETS.map((p) => {
              const active = selectedPresetId === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  data-testid={`diag-preset-${p.id}`}
                  onClick={() => applyPreset(p.id)}
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                    active
                      ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white'
                      : 'border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] text-[#3E3934] dark:text-[#CBD5E1] hover:border-[#1E3A5F]'
                  }`}
                >
                  {p.titleFa}
                </button>
              );
            })}
          </div>
        </div>

        {/* Numeric Inputs Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <label className="block text-[11px] font-semibold text-[#57534E] dark:text-[#A8B3C5]">
            مقدار واقعی دیاگ (Real):
            <input
              type="number"
              step="any"
              data-testid="diag-rev-real-input"
              value={realValue}
              onChange={(e) => setRealValue(e.target.value)}
              dir="ltr"
              className="mt-1 w-full rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-1.5 font-mono text-xs font-bold tabular-nums text-[#1A1816] dark:text-[#E8ECF2]"
            />
          </label>
          <label className="block text-[11px] font-semibold text-[#57534E] dark:text-[#A8B3C5]">
            ضریب (Factor):
            <input
              type="number"
              step="any"
              data-testid="diag-rev-factor-input"
              value={factor}
              onChange={(e) => setFactor(e.target.value)}
              dir="ltr"
              className="mt-1 w-full rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-1.5 font-mono text-xs font-bold tabular-nums text-[#1A1816] dark:text-[#E8ECF2]"
            />
          </label>
          <label className="block text-[11px] font-semibold text-[#57534E] dark:text-[#A8B3C5]">
            آفست (Offset):
            <input
              type="number"
              step="any"
              data-testid="diag-rev-offset-input"
              value={offset}
              onChange={(e) => setOffset(e.target.value)}
              dir="ltr"
              className="mt-1 w-full rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-1.5 font-mono text-xs font-bold tabular-nums text-[#1A1816] dark:text-[#E8ECF2]"
            />
          </label>
        </div>

        {/* Bit width + Endian + Signed controls */}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <div className="flex items-center gap-1 rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] p-1">
            {([8, 16] as const).map((bw) => (
              <button
                key={bw}
                type="button"
                onClick={() => setBitWidth(bw)}
                className={`rounded-md px-2.5 py-1 font-mono text-[11px] font-bold cursor-pointer ${
                  bitWidth === bw
                    ? 'bg-[#1E3A5F] text-white'
                    : 'text-[#57534E] dark:text-[#A8B3C5]'
                }`}
              >
                {bw}-Bit
              </button>
            ))}
          </div>

          {bitWidth === 16 && (
            <div className="flex items-center gap-1 rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] p-1">
              {(['HiLo', 'LoHi'] as const).map((end) => (
                <button
                  key={end}
                  type="button"
                  onClick={() => setEndianness(end)}
                  className={`rounded-md px-2.5 py-1 font-mono text-[11px] font-bold cursor-pointer ${
                    endianness === end
                      ? 'bg-[#1E3A5F] text-white'
                      : 'text-[#57534E] dark:text-[#A8B3C5]'
                  }`}
                >
                  {end}
                </button>
              ))}
            </div>
          )}

          <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3E3934] dark:text-[#CBD5E1] cursor-pointer">
            <input
              type="checkbox"
              checked={signed}
              onChange={(e) => setSigned(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-[#94A3B8]"
            />
            <span>Signed (علامت‌دار برای ریتارد منفی)</span>
          </label>
        </div>

        {/* Computed Output Panel */}
        {rev.valid ? (
          <div className="space-y-3 pt-1">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="rounded-lg border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-2.5">
                <div className="text-[10px] font-semibold text-[#6B645B] dark:text-[#8E9BB0]">
                  عدد خام دسیمال (Raw Dec)
                </div>
                <div
                  data-testid="diag-rev-decimal-out"
                  className="mt-1 font-mono text-base font-extrabold tabular-nums text-[#1E3A5F] dark:text-[#7EB3F5]"
                  dir="ltr"
                >
                  {rev.clampedDecimal}
                </div>
                <div className="text-[10px] font-mono text-[#78716C] dark:text-[#8E9BB0]" dir="ltr">
                  Exact: {rev.rawDecimalExact}
                </div>
              </div>

              <div className="rounded-lg border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-2.5">
                <div className="text-[10px] font-semibold text-[#6B645B] dark:text-[#8E9BB0]">
                  هگز (HiLo / LoHi)
                </div>
                <div
                  data-testid="diag-rev-hex-out"
                  className="mt-1 font-mono text-base font-extrabold tabular-nums text-[#0F172A] dark:text-[#F8FAFC]"
                  dir="ltr"
                >
                  {bitWidth === 8 ? rev.hexHiLo : `${rev.hexHiLo} / ${rev.hexLoHi}`}
                </div>
                <div className="text-[10px] font-mono text-[#78716C] dark:text-[#8E9BB0]" dir="ltr">
                  Real Back: {rev.actualPhysicalValue}
                </div>
              </div>

              <div className="rounded-lg border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-2.5">
                <div className="text-[10px] font-semibold text-[#6B645B] dark:text-[#8E9BB0]">
                  رشته جستجوی Ctrl+B (Hex)
                </div>
                <div className="mt-1 flex items-center justify-between gap-1">
                  <code className="font-mono text-sm font-extrabold text-emerald-700 dark:text-emerald-400" dir="ltr">
                    {rev.ctrlBSearchPattern}
                  </code>
                  <button
                    type="button"
                    onClick={() => void handleCopyCtrlB()}
                    className="inline-flex items-center gap-0.5 rounded border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-1.5 py-0.5 text-[10px] font-bold text-[#44403C] dark:text-[#CBD5E1] cursor-pointer"
                  >
                    {copiedPattern ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedPattern ? 'کپی' : 'Ctrl+B'}</span>
                  </button>
                </div>
              </div>

              <div className="rounded-lg border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-2.5">
                <div className="text-[10px] font-semibold text-[#6B645B] dark:text-[#8E9BB0]">
                  نمایش باینری (Binary)
                </div>
                <div className="mt-1 font-mono text-xs font-bold tabular-nums text-[#334155] dark:text-[#CBD5E1] break-all" dir="ltr">
                  {rev.binaryString}
                </div>
              </div>
            </div>

            {/* WinOLS Map Properties Mirror */}
            <div className="rounded-lg border border-[#DCE5F0] dark:border-[#2A3F5C] bg-[#F4F7FB] dark:bg-[#142030] px-3 py-2 text-[11px] flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                تنظیمات پنجره WinOLS Map Properties:
              </span>
              <span className="font-mono text-[#0F172A] dark:text-[#E2E8F0]" dir="ltr">
                Factor={rev.winolsProperties.factor} · Offset={rev.winolsProperties.offset} · Signed={String(rev.winolsProperties.signed)} · Precision={rev.winolsProperties.precision} · Org={rev.winolsProperties.dataOrganization}
              </span>
            </div>

            <div className="flex items-start gap-2 rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/25 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
              <Info className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{rev.lessonHintFa}</span>
            </div>
          </div>
        ) : (
          <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
            {rev.errorMessageFa}
          </div>
        )}
      </section>

      {/* SECTION 2: 2D BILINEAR INTERPOLATION SOLVER (LESSON 12) */}
      <section className="rounded-xl border border-[#DFD9CC] dark:border-[#334155] bg-white dark:bg-[#161D27] p-4 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#EFECE4] dark:border-[#222D3D] pb-3">
          <div>
            <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
              <Grid className="h-4 w-4 shrink-0" />
              <span>۲. حلگر درونیابی دوبعدی جداول (2D Bilinear Interpolation — درس ۱۲)</span>
            </h4>
            <p className="mt-0.5 text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
              محاسبه دقیق مقدار خروجی ECU بین ۴ سلول همسایه جدول (مثلاً دور بین ۲۵۰۰ تا ۳۰۰۰ RPM و بار بین ۴۰ تا ۶۰٪)
            </p>
          </div>
        </div>

        {/* 2x2 Visual Map Corner Grid + Axis Inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
          {/* Axis inputs */}
          <div className="space-y-2 rounded-lg border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-3">
            <div className="text-[11px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">مختصات محور و نقطه هدف:</div>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <label>
                X₁ (ستون چپ):
                <input type="number" step="any" value={x1} onChange={(e) => setX1(e.target.value)} dir="ltr" className="mt-0.5 w-full rounded border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-2 py-1 font-mono text-xs" />
              </label>
              <label>
                X₂ (ستون راست):
                <input type="number" step="any" value={x2} onChange={(e) => setX2(e.target.value)} dir="ltr" className="mt-0.5 w-full rounded border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-2 py-1 font-mono text-xs" />
              </label>
              <label>
                Y₁ (سطر بالا):
                <input type="number" step="any" value={y1} onChange={(e) => setY1(e.target.value)} dir="ltr" className="mt-0.5 w-full rounded border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-2 py-1 font-mono text-xs" />
              </label>
              <label>
                Y₂ (سطر پایین):
                <input type="number" step="any" value={y2} onChange={(e) => setY2(e.target.value)} dir="ltr" className="mt-0.5 w-full rounded border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-2 py-1 font-mono text-xs" />
              </label>
              <label className="font-bold text-[#991B1B] dark:text-[#FCA5A5]">
                هدف X:
                <input type="number" step="any" data-testid="bilinear-x-input" value={targetX} onChange={(e) => setTargetX(e.target.value)} dir="ltr" className="mt-0.5 w-full rounded border border-rose-300 dark:border-rose-700 bg-white dark:bg-[#161D27] px-2 py-1 font-mono text-xs font-bold" />
              </label>
              <label className="font-bold text-[#991B1B] dark:text-[#FCA5A5]">
                هدف Y:
                <input type="number" step="any" data-testid="bilinear-y-input" value={targetY} onChange={(e) => setTargetY(e.target.value)} dir="ltr" className="mt-0.5 w-full rounded border border-rose-300 dark:border-rose-700 bg-white dark:bg-[#161D27] px-2 py-1 font-mono text-xs font-bold" />
              </label>
            </div>
          </div>

          {/* 4-corner Q values matrix */}
          <div className="sm:col-span-2 rounded-lg border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-3 space-y-2.5">
            <div className="text-[11px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
              مقادیر ۴ سلول همسایه جدول (Q₁₁ تا Q₂₂):
            </div>
            <div className="grid grid-cols-2 gap-2.5" dir="ltr">
              <label className="rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#161D27] p-2 text-[11px]">
                <span className="font-mono text-[#64748B]">Q11 (X₁={x1}, Y₁={y1})</span>
                <input type="number" step="any" value={q11} onChange={(e) => setQ11(e.target.value)} className="mt-1 w-full rounded border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-2 py-1 font-mono text-xs font-bold" />
              </label>
              <label className="rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#161D27] p-2 text-[11px]">
                <span className="font-mono text-[#64748B]">Q21 (X₂={x2}, Y₁={y1})</span>
                <input type="number" step="any" value={q21} onChange={(e) => setQ21(e.target.value)} className="mt-1 w-full rounded border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-2 py-1 font-mono text-xs font-bold" />
              </label>
              <label className="rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#161D27] p-2 text-[11px]">
                <span className="font-mono text-[#64748B]">Q12 (X₁={x1}, Y₂={y2})</span>
                <input type="number" step="any" value={q12} onChange={(e) => setQ12(e.target.value)} className="mt-1 w-full rounded border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-2 py-1 font-mono text-xs font-bold" />
              </label>
              <label className="rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#161D27] p-2 text-[11px]">
                <span className="font-mono text-[#64748B]">Q22 (X₂={x2}, Y₂={y2})</span>
                <input type="number" step="any" value={q22} onChange={(e) => setQ22(e.target.value)} className="mt-1 w-full rounded border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-2 py-1 font-mono text-xs font-bold" />
              </label>
            </div>

            {bilinear.valid ? (
              <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/25 p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-emerald-900 dark:text-emerald-200">
                    خروجی نهایی درونیابی ECU:
                  </span>
                  <span
                    data-testid="bilinear-final-out"
                    className="font-mono text-base font-extrabold tabular-nums text-emerald-700 dark:text-emerald-300"
                    dir="ltr"
                  >
                    {bilinear.finalValue}
                  </span>
                </div>
                <ol className="space-y-1 text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1]">
                  {bilinear.stepsFa.map((st, idx) => (
                    <li key={idx}>{st}</li>
                  ))}
                </ol>
              </div>
            ) : (
              <div className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800">
                {bilinear.errorMessageFa}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
