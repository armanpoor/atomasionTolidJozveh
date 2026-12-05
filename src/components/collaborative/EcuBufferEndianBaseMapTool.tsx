import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Binary,
  Flame,
  Gauge,
  ShieldCheck,
  Sliders,
} from 'lucide-react';
import {
  DRIVETRAIN_LOSS_PRESETS,
  NGK_VS_BOSCH_HEAT_RANGE_TABLE,
  calcBaseMapSafeZone,
  calcDrivetrainAndHorsepower,
  compareSparkPlugHeatRange,
  convertEcuNumericBuffer,
  parseHexPairToDecimal,
  type DrivetrainLayout,
} from '../../lib/masterEncyclopedia/notebook20LessonsPart1Shared';

export const EcuBufferEndianBaseMapTool: React.FC = () => {
  // 1. ECU Buffer & Endianness state
  const [bitWidth, setBitWidth] = useState<'8bit' | '16bit'>('16bit');
  const [decimalValue, setDecimalValue] = useState<number>(1000); // 1000 = 03 E8 (HiLo) / E8 03 (LoHi)
  const [hexInput, setHexInput] = useState<string>('03 E8');
  const [hexInputMode, setHexInputMode] = useState<'HiLo' | 'LoHi'>('HiLo');

  // 2. Drivetrain Loss & HP=(Torque*RPM)/7127 state
  const [powerMode, setPowerMode] = useState<'bhp_to_whp' | 'whp_to_bhp'>('bhp_to_whp');
  const [powerInput, setPowerInput] = useState<number>(150);
  const [drivetrain, setDrivetrain] = useState<DrivetrainLayout>('FWD');
  const [torqueNm, setTorqueNm] = useState<number>(215);
  const [rpm, setRpm] = useState<number>(5200);

  // 3. Base Map Safe Zone state
  const [stockFuelValue, setStockFuelValue] = useState<number>(10.0);
  const [fuelEnrichmentPct, setFuelEnrichmentPct] = useState<number>(8);
  const [stockAdvanceDeg, setStockAdvanceDeg] = useState<number>(24);
  const [sparkRetardPct, setSparkRetardPct] = useState<number>(7);

  // 4. NGK vs Bosch Spark Plug Heat Range Comparator
  const [plugBrand, setPlugBrand] = useState<'NGK' | 'Bosch'>('NGK');
  const [plugCode, setPlugCode] = useState<number>(7);

  const bufferResult = useMemo(
    () => convertEcuNumericBuffer(decimalValue, bitWidth),
    [decimalValue, bitWidth]
  );

  const hexParsed = useMemo(
    () => parseHexPairToDecimal(hexInput, hexInputMode),
    [hexInput, hexInputMode]
  );

  const drivetrainResult = useMemo(
    () =>
      calcDrivetrainAndHorsepower({
        mode: powerMode,
        powerInput,
        drivetrain,
        torqueNm,
        rpm,
      }),
    [powerMode, powerInput, drivetrain, torqueNm, rpm]
  );

  const baseMapResult = useMemo(
    () =>
      calcBaseMapSafeZone({
        stockFuelValue,
        fuelEnrichmentPct,
        stockAdvanceDeg,
        sparkRetardPct,
      }),
    [stockFuelValue, fuelEnrichmentPct, stockAdvanceDeg, sparkRetardPct]
  );

  const sparkPlugResult = useMemo(
    () => compareSparkPlugHeatRange(plugBrand, plugCode),
    [plugBrand, plugCode]
  );

  const handleApplyHex = () => {
    if (hexParsed.valid) {
      setDecimalValue(hexParsed.decimal);
      setBitWidth(hexParsed.normalizedBytes.length > 1 || hexParsed.decimal > 255 ? '16bit' : '8bit');
    }
  };

  return (
    <div data-testid="tool-buffer-endian-basemap" className="space-y-4 text-right" dir="rtl">
      {/* 1. 8/16-bit Hex <-> Dec <-> Bin & Endianness */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Binary className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            <h4 className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
              ۱. تبدیلگر بافر ECU (8/16-bit) و ترتیب بایت اندیان (HiLo / LoHi · درس ۲)
            </h4>
          </div>
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden text-[11px]">
            <button
              type="button"
              onClick={() => setBitWidth('8bit')}
              className={`px-2.5 py-1 font-bold ${
                bitWidth === '8bit'
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300'
              }`}
            >
              8-bit (0–255)
            </button>
            <button
              type="button"
              onClick={() => setBitWidth('16bit')}
              className={`px-2.5 py-1 font-bold ${
                bitWidth === '16bit'
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300'
              }`}
            >
              16-bit (0–65535)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block text-[11px]">
            <span className="font-bold text-slate-700 dark:text-slate-300">
              مقدار دهدهی (Decimal · مثلاً 1000 برای تست 03 E8 / E8 03)
            </span>
            <input
              type="number"
              data-testid="buffer-decimal-input"
              min={0}
              max={bitWidth === '8bit' ? 255 : 65535}
              value={decimalValue}
              onChange={(e) => setDecimalValue(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100"
            />
          </label>

          <div className="text-[11px]">
            <span className="font-bold text-slate-700 dark:text-slate-300">
              تبدیل مستقیم جفت بایت هگز (Hex Dump)
            </span>
            <div className="mt-1 flex items-center gap-1.5">
              <input
                type="text"
                value={hexInput}
                onChange={(e) => setHexInput(e.target.value)}
                dir="ltr"
                placeholder="03 E8"
                className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 font-mono text-xs uppercase text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
              />
              <select
                value={hexInputMode}
                onChange={(e) => setHexInputMode(e.target.value as 'HiLo' | 'LoHi')}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1.5 font-mono text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="HiLo">HiLo</option>
                <option value="LoHi">LoHi</option>
              </select>
              <button
                type="button"
                onClick={handleApplyHex}
                className="rounded-lg bg-slate-900 dark:bg-sky-600 text-white px-2.5 py-1.5 text-[11px] font-bold hover:opacity-90"
              >
                تبدیل
              </button>
            </div>
          </div>
        </div>

        {/* Visual Byte-Order Output Grid */}
        <div
          data-testid="buffer-endian-output"
          className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1"
        >
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-2.5">
            <div className="text-[10px] font-semibold text-slate-500">Big-Endian (HiLo)</div>
            <div className="mt-1 font-mono tabular-nums text-sm font-extrabold text-slate-900 dark:text-slate-100" dir="ltr">
              {bufferResult.hexBigEndianHiLo}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-2.5">
            <div className="text-[10px] font-semibold text-slate-500">Little-Endian (LoHi)</div>
            <div className="mt-1 font-mono tabular-nums text-sm font-extrabold text-sky-700 dark:text-sky-300" dir="ltr">
              {bufferResult.hexLittleEndianLoHi}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-2.5">
            <div className="text-[10px] font-semibold text-slate-500">باینری (Binary)</div>
            <div className="mt-1 font-mono tabular-nums text-xs font-bold text-slate-800 dark:text-slate-200" dir="ltr">
              {bufferResult.binaryFormatted}
            </div>
          </div>
        </div>

        <div className="flex items-start gap-2 rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30 p-2.5 text-[11px] text-amber-950 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <span>{bufferResult.corruptionWarningFa}</span>
        </div>
      </section>

      {/* 2. BHP <-> WHP Drivetrain Loss + HP=(Torque*RPM)/7127 */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Gauge className="w-4 h-4 text-sky-600 dark:text-sky-400" />
          <h4 className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
            ۲. محاسبه‌گر تلفات انتقال قدرت (BHP ⇄ WHP) و فرمول HP = (Torque × RPM) / 7127 (دروس ۱ و ۳)
          </h4>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <label className="block text-[11px]">
            <span className="font-bold text-slate-700 dark:text-slate-300">حالت تبدیل توان</span>
            <select
              value={powerMode}
              onChange={(e) => setPowerMode(e.target.value as 'bhp_to_whp' | 'whp_to_bhp')}
              className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
            >
              <option value="bhp_to_whp">موتور (BHP) ← چرخ (WHP)</option>
              <option value="whp_to_bhp">چرخ (WHP) ← موتور (BHP)</option>
            </select>
          </label>

          <label className="block text-[11px]">
            <span className="font-bold text-slate-700 dark:text-slate-300">
              مقدار توان ({powerMode === 'bhp_to_whp' ? 'BHP' : 'WHP'})
            </span>
            <input
              type="number"
              value={powerInput}
              onChange={(e) => setPowerInput(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100"
            />
          </label>

          <label className="block text-[11px]">
            <span className="font-bold text-slate-700 dark:text-slate-300">نوع انتقال قدرت</span>
            <select
              value={drivetrain}
              onChange={(e) => setDrivetrain(e.target.value as DrivetrainLayout)}
              className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
            >
              {Object.entries(DRIVETRAIN_LOSS_PRESETS).map(([key, cfg]) => (
                <option key={key} value={key}>
                  {cfg.labelFa}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
          <label className="block text-[11px]">
            <span className="font-bold text-slate-700 dark:text-slate-300">گشتاور (Nm)</span>
            <input
              type="number"
              value={torqueNm}
              onChange={(e) => setTorqueNm(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100"
            />
          </label>
          <label className="block text-[11px]">
            <span className="font-bold text-slate-700 dark:text-slate-300">دور موتور (RPM)</span>
            <input
              type="number"
              step="100"
              value={rpm}
              onChange={(e) => setRpm(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100"
            />
          </label>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-2">
            <div className="text-[10px] text-slate-500">BHP / WHP (تلفات {drivetrainResult.lossPct}%)</div>
            <div className="font-mono tabular-nums text-xs font-extrabold text-slate-900 dark:text-slate-100 mt-0.5">
              {drivetrainResult.bhp} / {drivetrainResult.whp} HP
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-2">
            <div className="text-[10px] text-slate-500">توان از فرمول ۷۱۲۷</div>
            <div
              data-testid="formula-7127-output"
              className="font-mono tabular-nums text-xs font-extrabold text-sky-700 dark:text-sky-300 mt-0.5"
            >
              {drivetrainResult.calculatedHpFromTorqueRpm} HP ({drivetrainResult.calculatedKwFromTorqueRpm} kW)
            </div>
          </div>
        </div>
      </section>

      {/* 3. Base Map Safe Zone + 4. NGK vs Bosch Spark Plug Heat Range */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            <h4 className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
              ۳. پنجره ایمن Base Map (+5..10% سوخت / -5..10% جرقه · درس ۱۰)
            </h4>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="block text-[11px]">
              <span className="font-bold text-slate-700 dark:text-slate-300">سوخت پایه فابریک</span>
              <input
                type="number"
                step="0.5"
                value={stockFuelValue}
                onChange={(e) => setStockFuelValue(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="block text-[11px]">
              <span className="font-bold text-slate-700 dark:text-slate-300">افزایش سوخت (+%)</span>
              <input
                type="number"
                value={fuelEnrichmentPct}
                onChange={(e) => setFuelEnrichmentPct(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="block text-[11px]">
              <span className="font-bold text-slate-700 dark:text-slate-300">آوانس پایه (°BTDC)</span>
              <input
                type="number"
                value={stockAdvanceDeg}
                onChange={(e) => setStockAdvanceDeg(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="block text-[11px]">
              <span className="font-bold text-slate-700 dark:text-slate-300">ریتارد جرقه (-%)</span>
              <input
                type="number"
                value={sparkRetardPct}
                onChange={(e) => setSparkRetardPct(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100"
              />
            </label>
          </div>

          <div
            className={`rounded-lg border p-2.5 text-[11px] ${
              baseMapResult.overallSafe
                ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/25 text-emerald-900 dark:text-emerald-200'
                : 'border-rose-300 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200'
            }`}
          >
            <div className="flex items-center gap-1.5 font-extrabold tabular-nums">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              سوخت هدف: {baseMapResult.targetFuelValue} · جرقه هدف: {baseMapResult.targetSparkDeg}°
            </div>
            <p className="mt-1 opacity-90">{baseMapResult.guidanceFa}</p>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <h4 className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
              ۴. تطبیق‌دهنده معکوس کد حرارتی شمع (NGK ⇄ Bosch · درس ۴)
            </h4>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="block text-[11px]">
              <span className="font-bold text-slate-700 dark:text-slate-300">برند مرجع</span>
              <select
                value={plugBrand}
                onChange={(e) => {
                  const nextBrand = e.target.value as 'NGK' | 'Bosch';
                  setPlugBrand(nextBrand);
                  setPlugCode(nextBrand === 'NGK' ? 7 : 6);
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs font-bold text-slate-900 dark:text-slate-100"
              >
                <option value="NGK">NGK (عدد بالاتر = سردتر)</option>
                <option value="Bosch">Bosch (عدد پایین‌تر = سردتر)</option>
              </select>
            </label>

            <label className="block text-[11px]">
              <span className="font-bold text-slate-700 dark:text-slate-300">
                کد حرارتی ({plugBrand})
              </span>
              <select
                data-testid="spark-plug-code-select"
                value={plugCode}
                onChange={(e) => setPlugCode(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 font-mono text-xs font-bold text-slate-900 dark:text-slate-100"
              >
                {NGK_VS_BOSCH_HEAT_RANGE_TABLE.map((row) => {
                  const code = plugBrand === 'NGK' ? row.ngkCode : row.boschCode;
                  return (
                    <option key={code} value={code}>
                      {plugBrand} {code} — {row.thermalLevelFa}
                    </option>
                  );
                })}
              </select>
            </label>
          </div>

          <div
            data-testid="spark-plug-comparison-result"
            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3 space-y-1 text-[11px]"
          >
            <div className="font-extrabold text-slate-900 dark:text-slate-100 tabular-nums">
              معادل دقیق: NGK {sparkPlugResult.matchedPair.ngkCode} ⇄ Bosch{' '}
              {sparkPlugResult.matchedPair.boschCode} ({sparkPlugResult.matchedPair.thermalLevelFa})
            </div>
            <div className="text-slate-600 dark:text-slate-300">
              کاربرد: {sparkPlugResult.matchedPair.applicationFa}
            </div>
            <div className="text-amber-700 dark:text-amber-300 pt-0.5">
              {sparkPlugResult.inverseRuleExplanationFa}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
