import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Fuel,
  Gauge,
  Printer,
  RotateCcw,
} from 'lucide-react';
import {
  IRAN_ENGINE_LIVE_DATA_STANDARDS,
  PRE_REMAP_11_POINT_CHECKLIST,
  buildPreRemapIntakeFormText,
  computePreRemapOverallVerdict,
  evaluateCompressionTest,
  evaluateFuelSystemTest,
  evaluateLiveDataHealth,
  type IranEngineLiveDataCode,
} from '../../lib/masterEncyclopedia/notebook20LessonsPart1Shared';

export const PreRemapChecklistLiveDataTool: React.FC = () => {
  // Vehicle intake metadata
  const [vehicleModel, setVehicleModel] = useState('پژو ۲۰۷ / TU5');
  const [plateOrVin, setPlateOrVin] = useState('');
  const [ecuModel, setEcuModel] = useState('Bosch ME17.9.71');
  const [odometerKm, setOdometerKm] = useState('84000');
  const [customerNotes, setCustomerNotes] = useState('');

  // 11-point checklist
  const [checkedIds, setCheckedIds] = useState<string[]>([
    'chk-01',
    'chk-02',
    'chk-03',
    'chk-04',
  ]);

  // Live Data inputs
  const [engineCode, setEngineCode] = useState<IranEngineLiveDataCode>('TU5');
  const [mapIdleMbar, setMapIdleMbar] = useState<number>(350);
  const [mafIdleKgh, setMafIdleKgh] = useState<number>(10.0);
  const [stftPct, setStftPct] = useState<number>(1.5);
  const [ltftPct, setLtftPct] = useState<number>(-1.2);
  const [o2IdleMinV, setO2IdleMinV] = useState<number>(0.12);
  const [o2IdleMaxV, setO2IdleMaxV] = useState<number>(0.85);
  const [o2OverrunDropToZero, setO2OverrunDropToZero] = useState<boolean>(true);
  const [knockRetardIdleDeg, setKnockRetardIdleDeg] = useState<number>(0);
  const [checkOversizedThrottle, setCheckOversizedThrottle] = useState<boolean>(false);
  const [tpsAtMapSaturationPct, setTpsAtMapSaturationPct] = useState<number>(55);
  const [mapAtHalfTpsMbar, setMapAtHalfTpsMbar] = useState<number>(955);

  // Dry & Wet Compression inputs (4 cylinders)
  const [dryCyl, setDryCyl] = useState<[number, number, number, number]>([12.5, 12.4, 12.2, 12.6]);
  const [useWetTest, setUseWetTest] = useState<boolean>(false);
  const [wetCyl, setWetCyl] = useState<[number, number, number, number]>([12.6, 12.5, 13.8, 12.7]);

  // 3-way fuel system validator
  const [railPressureBar, setRailPressureBar] = useState<number>(4.0);
  const [flowRateLh, setFlowRateLh] = useState<number>(105);
  const [residualHoldOk, setResidualHoldOk] = useState<boolean>(true);

  const [copiedForm, setCopiedForm] = useState<boolean>(false);

  const engineStd = IRAN_ENGINE_LIVE_DATA_STANDARDS[engineCode];

  const liveDataResult = useMemo(
    () =>
      evaluateLiveDataHealth({
        engineCode,
        mapIdleMbar,
        mafIdleKgh: engineStd.mafIdleTargetKgh !== null ? mafIdleKgh : null,
        stftPct,
        ltftPct,
        o2IdleMinV,
        o2IdleMaxV,
        o2OverrunDropToZero,
        knockRetardIdleDeg,
        tpsAtMapSaturationPct: checkOversizedThrottle ? tpsAtMapSaturationPct : null,
        mapAtHalfTpsMbar: checkOversizedThrottle ? mapAtHalfTpsMbar : null,
      }),
    [
      engineCode,
      engineStd.mafIdleTargetKgh,
      mapIdleMbar,
      mafIdleKgh,
      stftPct,
      ltftPct,
      o2IdleMinV,
      o2IdleMaxV,
      o2OverrunDropToZero,
      knockRetardIdleDeg,
      checkOversizedThrottle,
      tpsAtMapSaturationPct,
      mapAtHalfTpsMbar,
    ]
  );

  const compressionResult = useMemo(
    () => evaluateCompressionTest(dryCyl, useWetTest ? wetCyl : undefined),
    [dryCyl, useWetTest, wetCyl]
  );

  const fuelResult = useMemo(
    () => evaluateFuelSystemTest({ railPressureBar, flowRateLh, residualHoldOk }),
    [railPressureBar, flowRateLh, residualHoldOk]
  );

  const overall = useMemo(
    () =>
      computePreRemapOverallVerdict({
        checkedStepIds: checkedIds,
        liveData: liveDataResult,
        compression: compressionResult,
        fuel: fuelResult,
      }),
    [checkedIds, liveDataResult, compressionResult, fuelResult]
  );

  const intakeFormText = useMemo(
    () =>
      buildPreRemapIntakeFormText({
        vehicleModel,
        plateOrVin,
        ecuModel,
        odometerKm,
        engineCode,
        verdictLabelFa: overall.verdictLabelFa,
        checkedCount: overall.checkedCount,
        liveData: liveDataResult,
        compression: compressionResult,
        fuel: fuelResult,
        customerNotes,
      }),
    [
      vehicleModel,
      plateOrVin,
      ecuModel,
      odometerKm,
      engineCode,
      overall.verdictLabelFa,
      overall.checkedCount,
      liveDataResult,
      compressionResult,
      fuelResult,
      customerNotes,
    ]
  );

  const toggleStep = (id: string) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCopyForm = async () => {
    try {
      await navigator.clipboard.writeText(intakeFormText);
      setCopiedForm(true);
      setTimeout(() => setCopiedForm(false), 2000);
    } catch {
      // Fallback ignored in headless iframe
    }
  };

  const handlePrintForm = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const handleResetHealthy = () => {
    setCheckedIds(PRE_REMAP_11_POINT_CHECKLIST.map((i) => i.id));
    setMapIdleMbar(350);
    setMafIdleKgh(10.0);
    setStftPct(1.2);
    setLtftPct(-1.0);
    setO2IdleMinV(0.12);
    setO2IdleMaxV(0.86);
    setO2OverrunDropToZero(true);
    setKnockRetardIdleDeg(0);
    setCheckOversizedThrottle(false);
    setDryCyl([12.5, 12.4, 12.3, 12.6]);
    setUseWetTest(false);
    setRailPressureBar(4.0);
    setFlowRateLh(105);
    setResidualHoldOk(true);
  };

  const verdictStyle =
    overall.verdict === 'STOP'
      ? 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100'
      : overall.verdict === 'CONDITIONAL'
        ? 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-100'
        : 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-100';

  return (
    <div data-testid="tool-preremap-checklist" className="space-y-4 text-right" dir="rtl">
      {/* Live Verdict Banner */}
      <div
        data-testid="preremap-verdict-banner"
        className={`rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-3 ${verdictStyle}`}
      >
        <div className="flex items-start gap-2.5">
          {overall.verdict === 'STOP' ? (
            <AlertOctagon className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          ) : overall.verdict === 'CONDITIONAL' ? (
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          )}
          <div>
            <div className="text-xs font-extrabold">{overall.verdictLabelFa}</div>
            <div className="text-[11px] opacity-85 mt-0.5 tabular-nums">
              چک‌لیست: {overall.checkedCount}/11 · Live Data: {liveDataResult.verdict} · کمپرس:{' '}
              {compressionResult.deltaPercent}% اختلاف · سوخت: {fuelResult.verdict}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={handleResetHealthy}
          className="inline-flex items-center gap-1.5 rounded-lg border border-current/25 bg-white/70 dark:bg-slate-900/60 px-2.5 py-1.5 text-[11px] font-bold hover:opacity-90 transition"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          تنظیم وضعیت سالم (PASS)
        </button>
      </div>

      {/* Section 1: Engine & Live Data Validator */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Gauge className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            <h4 className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
              ۱. تحلیلگر پارامترهای زنده (Live Data · دروس ۹ و ۱۰)
            </h4>
          </div>
          <select
            aria-label="انتخاب پیشرانه"
            data-testid="preremap-engine-select"
            value={engineCode}
            onChange={(e) => setEngineCode(e.target.value as IranEngineLiveDataCode)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-100"
          >
            {Object.values(IRAN_ENGINE_LIVE_DATA_STANDARDS).map((eng) => (
              <option key={eng.code} value={eng.code}>
                {eng.titleFa}
              </option>
            ))}
          </select>
        </div>

        <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
          {engineStd.notesFa}
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <label className="block text-[11px]">
            <span className="font-bold text-slate-700 dark:text-slate-300">
              MAP درجا (mbar)
            </span>
            <input
              type="number"
              data-testid="preremap-map-input"
              value={mapIdleMbar}
              onChange={(e) => setMapIdleMbar(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100"
            />
          </label>

          {engineStd.mafIdleTargetKgh !== null && (
            <label className="block text-[11px]">
              <span className="font-bold text-slate-700 dark:text-slate-300">
                MAF درجا (kg/h)
              </span>
              <input
                type="number"
                step="0.1"
                value={mafIdleKgh}
                onChange={(e) => setMafIdleKgh(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100"
              />
            </label>
          )}

          <label className="block text-[11px]">
            <span className="font-bold text-slate-700 dark:text-slate-300">STFT (%)</span>
            <input
              type="number"
              step="0.5"
              value={stftPct}
              onChange={(e) => setStftPct(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100"
            />
          </label>

          <label className="block text-[11px]">
            <span className="font-bold text-slate-700 dark:text-slate-300">LTFT (%)</span>
            <input
              type="number"
              step="0.5"
              value={ltftPct}
              onChange={(e) => setLtftPct(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100"
            />
          </label>

          <label className="block text-[11px]">
            <span className="font-bold text-slate-700 dark:text-slate-300">O2 حداقل (V)</span>
            <input
              type="number"
              step="0.05"
              value={o2IdleMinV}
              onChange={(e) => setO2IdleMinV(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100"
            />
          </label>

          <label className="block text-[11px]">
            <span className="font-bold text-slate-700 dark:text-slate-300">O2 حداکثر (V)</span>
            <input
              type="number"
              step="0.05"
              value={o2IdleMaxV}
              onChange={(e) => setO2IdleMaxV(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100"
            />
          </label>

          <label className="block text-[11px]">
            <span className="font-bold text-slate-700 dark:text-slate-300">
              ریتارد ناک (درجه)
            </span>
            <input
              type="number"
              step="0.5"
              value={knockRetardIdleDeg}
              onChange={(e) => setKnockRetardIdleDeg(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-4 pt-1 text-xs">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={o2OverrunDropToZero}
              onChange={(e) => setO2OverrunDropToZero(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              افت O2 به 0.0V هنگام رهاکردن گاز (Overrun Fuel Cut)
            </span>
          </label>

          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={checkOversizedThrottle}
              onChange={(e) => setCheckOversizedThrottle(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              آزمون دریچه گاز بزرگ‌تر از استاندارد (TPS 50–60%)
            </span>
          </label>
        </div>

        {checkOversizedThrottle && (
          <div className="grid grid-cols-2 gap-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-3">
            <label className="block text-[11px]">
              <span className="font-bold text-slate-700 dark:text-slate-300">
                درصد بازشدن دریچه (TPS %)
              </span>
              <input
                type="number"
                value={tpsAtMapSaturationPct}
                onChange={(e) => setTpsAtMapSaturationPct(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="block text-[11px]">
              <span className="font-bold text-slate-700 dark:text-slate-300">
                MAP در این زاویه (mbar)
              </span>
              <input
                type="number"
                value={mapAtHalfTpsMbar}
                onChange={(e) => setMapAtHalfTpsMbar(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100"
              />
            </label>
          </div>
        )}

        <div className="space-y-1.5 pt-1">
          {liveDataResult.findings.map((f) => (
            <div
              key={f.code}
              className={`rounded-lg px-3 py-2 text-[11px] border ${
                f.severity === 'stop'
                  ? 'border-rose-200 dark:border-rose-900 bg-rose-50/70 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200'
                  : f.severity === 'warn'
                    ? 'border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200'
                    : 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/25 text-emerald-900 dark:text-emerald-200'
              }`}
            >
              <div className="font-bold">{f.titleFa}</div>
              <div className="opacity-90 mt-0.5">{f.detailFa}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Section 2: Compression (Dry & Wet) + 3-Way Fuel System Validator */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-3">
          <h4 className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
            ۲. تست کمپرس خشک و تر (تلرانس حداکثر ۱۰٪)
          </h4>
          <div className="grid grid-cols-4 gap-2">
            {dryCyl.map((val, idx) => (
              <label key={idx} className="block text-[11px]">
                <span className="text-slate-600 dark:text-slate-400 font-bold">
                  سیلندر {idx + 1}
                </span>
                <input
                  type="number"
                  step="0.1"
                  data-testid={`preremap-dry-cyl-${idx + 1}`}
                  value={val}
                  onChange={(e) => {
                    const next = [...dryCyl] as [number, number, number, number];
                    next[idx] = Number(e.target.value);
                    setDryCyl(next);
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1.5 font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100"
                />
              </label>
            ))}
          </div>

          <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={useWetTest}
              onChange={(e) => setUseWetTest(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              افزودن نتایج تست کمپرس تر (Wet Compression)
            </span>
          </label>

          {useWetTest && (
            <div className="grid grid-cols-4 gap-2">
              {wetCyl.map((val, idx) => (
                <label key={idx} className="block text-[11px]">
                  <span className="text-slate-600 dark:text-slate-400 font-bold">تر {idx + 1}</span>
                  <input
                    type="number"
                    step="0.1"
                    value={val}
                    onChange={(e) => {
                      const next = [...wetCyl] as [number, number, number, number];
                      next[idx] = Number(e.target.value);
                      setWetCyl(next);
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1.5 font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100"
                  />
                </label>
              ))}
            </div>
          )}

          <div
            className={`rounded-lg border p-2.5 text-[11px] ${
              compressionResult.exceeds10PctRedline
                ? 'border-rose-300 bg-rose-50 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-700 dark:text-slate-200'
            }`}
          >
            <div className="font-bold tabular-nums">{compressionResult.diagnosisFa}</div>
            {compressionResult.wetInterpretationFa && (
              <div className="mt-1 opacity-90">{compressionResult.wetInterpretationFa}</div>
            )}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Fuel className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            <h4 className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
              ۳. آزمون سه‌گانه سوخت‌رسانی (فشار، دبی، پسماند)
            </h4>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="block text-[11px]">
              <span className="font-bold text-slate-700 dark:text-slate-300">
                فشار ریل (3.5–4.5 bar)
              </span>
              <input
                type="number"
                step="0.1"
                value={railPressureBar}
                onChange={(e) => setRailPressureBar(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="block text-[11px]">
              <span className="font-bold text-slate-700 dark:text-slate-300">
                دبی پمپ (90–120 L/h)
              </span>
              <input
                type="number"
                value={flowRateLh}
                onChange={(e) => setFlowRateLh(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100"
              />
            </label>
          </div>

          <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={residualHoldOk}
              onChange={(e) => setResidualHoldOk(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              حفظ فشار پسماند پس از خاموش‌کردن موتور (عدم چکه انژکتور/رگولاتور)
            </span>
          </label>

          <div
            className={`rounded-lg border p-2.5 text-[11px] ${
              fuelResult.verdict === 'STOP'
                ? 'border-rose-300 bg-rose-50 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200'
                : 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/25 text-emerald-900 dark:text-emerald-200'
            }`}
          >
            {fuelResult.summaryFa}
          </div>
        </section>
      </div>

      {/* Section 3: Interactive 11-Point Checklist */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            <h4 className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
              ۴. چک‌لیست ۱۱گانه سلامت خودرو پیش از ریمپ (درس ۸)
            </h4>
          </div>
          <span className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400">
            {checkedIds.length} / 11
          </span>
        </div>

        <div className="grid grid-cols-1 gap-1.5 max-h-64 overflow-y-auto pr-1">
          {PRE_REMAP_11_POINT_CHECKLIST.map((step) => {
            const isChecked = checkedIds.includes(step.id);
            return (
              <label
                key={step.id}
                className={`flex items-start gap-2.5 rounded-lg border px-3 py-2 cursor-pointer transition text-xs ${
                  isChecked
                    ? 'border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/40 dark:bg-emerald-950/20'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 hover:bg-slate-100/70 dark:hover:bg-slate-800/40'
                }`}
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => toggleStep(step.id)}
                  className="mt-0.5 rounded border-slate-300"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="font-bold text-slate-800 dark:text-slate-100">
                      {step.stepNumber}. {step.titleFa}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                      {step.categoryFa}
                      {step.criticalStop ? ' · حیاتی' : ''}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                    {step.detailFa}
                  </p>
                </div>
              </label>
            );
          })}
        </div>
      </section>

      {/* Section 4: Printable / Copyable Technical Intake Form */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
            ۵. فرم پذیرش و صورت‌جلسه فنی پیش از ریمپ (قابل کپی و چاپ)
          </h4>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyForm}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-2.5 py-1.5 text-[11px] font-bold text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
            >
              <Copy className="w-3.5 h-3.5" />
              {copiedForm ? 'کپی شد!' : 'کپی صورت‌جلسه'}
            </button>
            <button
              type="button"
              onClick={handlePrintForm}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-2.5 py-1.5 text-[11px] font-bold text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
            >
              <Printer className="w-3.5 h-3.5" />
              چاپ
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <input
            type="text"
            value={vehicleModel}
            onChange={(e) => setVehicleModel(e.target.value)}
            placeholder="مدل خودرو"
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
          />
          <input
            type="text"
            value={plateOrVin}
            onChange={(e) => setPlateOrVin(e.target.value)}
            placeholder="پلاک یا VIN"
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
          />
          <input
            type="text"
            value={ecuModel}
            onChange={(e) => setEcuModel(e.target.value)}
            placeholder="مدل ECU"
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
          />
          <input
            type="text"
            value={odometerKm}
            onChange={(e) => setOdometerKm(e.target.value)}
            placeholder="کیلومتر"
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
          />
        </div>

        <textarea
          value={customerNotes}
          onChange={(e) => setCustomerNotes(e.target.value)}
          rows={2}
          placeholder="توضیحات کارشناس یا شکایت مشتری..."
          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
        />

        <pre
          data-testid="preremap-intake-preview"
          className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 p-3 text-[11px] leading-relaxed overflow-x-auto whitespace-pre-wrap font-mono"
        >
          {intakeFormText}
        </pre>
      </section>
    </div>
  );
};
