import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Clock,
  Flame,
  Grid,
  Network,
  Play,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import {
  CRISIS_TRIAGE_SCENARIOS,
  MULTIPLEX_RELEARN_PROTOCOLS,
  SPARK_PLUG_DIAGNOSTIC_ATLAS,
  calcIdleHuntingRevertPlan,
  type CrisisScenarioId,
} from '../../lib/masterEncyclopedia/notebook20LessonsPart2Shared';

/**
 * Tool 2 (Session 5B — Lessons 18-P2, 19, 20):
 * 1) Post-Remap Clinical Crisis Triage Wizard (6 critical recovery scenarios)
 * 2) Golden Idle Hunting 2x2 / 1D 2-Cell Revert Grid Visualizer
 * 3) Multiplex Network (ECOMAX CRUISE vs SMS) & Key-Off 3-Min Adaptation Timer
 * 4) 5-State Spark Plug Endoscopic Diagnostic Atlas
 */
export const PostRemapCrisisWizardTool: React.FC = () => {
  const [selectedScenarioId, setSelectedScenarioId] = useState<CrisisScenarioId>('bricked_no_mil');

  // Idle Hunting 2x2 interactive matrix state
  const [is1DMap, setIs1DMap] = useState(false);
  const [rowsCount, setRowsCount] = useState(8);
  const [colsCount, setColsCount] = useState(8);

  // Multiplex & 3-min adaptation timer state
  const [selectedMuxId, setSelectedMuxId] = useState<'ecomax_cruise' | 'sms_multiplex'>('ecomax_cruise');
  const [countdownSeconds, setCountdownSeconds] = useState<number>(180);
  const [timerRunning, setTimerRunning] = useState(false);

  // Spark plug atlas state
  const [selectedPlugId, setSelectedPlugId] = useState<string>(SPARK_PLUG_DIAGNOSTIC_ATLAS[0].id);

  useEffect(() => {
    if (!timerRunning || countdownSeconds <= 0) {
      if (countdownSeconds <= 0 && timerRunning) setTimerRunning(false);
      return;
    }
    const t = window.setTimeout(() => {
      setCountdownSeconds((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearTimeout(t);
  }, [timerRunning, countdownSeconds]);

  const activeScenario =
    CRISIS_TRIAGE_SCENARIOS.find((s) => s.id === selectedScenarioId) || CRISIS_TRIAGE_SCENARIOS[0];
  const idlePlan = calcIdleHuntingRevertPlan({ rowsCount, colsCount, is1DMap });
  const activeMux =
    MULTIPLEX_RELEARN_PROTOCOLS.find((m) => m.id === selectedMuxId) || MULTIPLEX_RELEARN_PROTOCOLS[0];
  const activePlug =
    SPARK_PLUG_DIAGNOSTIC_ATLAS.find((p) => p.id === selectedPlugId) || SPARK_PLUG_DIAGNOSTIC_ATLAS[0];

  const coordSet = new Set(
    idlePlan.revertCellCoordinates.map((c) => `${c.row}:${c.col}`)
  );

  const mins = Math.floor(countdownSeconds / 60);
  const secs = countdownSeconds % 60;

  return (
    <div className="space-y-6" data-testid="post-remap-crisis-wizard-tool">
      {/* 1. CLINICAL CRISIS TRIAGE TREE */}
      <section className="rounded-xl border border-[#DFD9CC] dark:border-[#334155] bg-white dark:bg-[#161D27] p-4 space-y-3.5">
        <div className="border-b border-[#EFECE4] dark:border-[#222D3D] pb-2.5">
          <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-[#991B1B] dark:text-[#FCA5A5]">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>۱. جادوگر تریاژ بحران پس از ریمپ و بازیابی ECU (دروس ۱۹ و ۲۰)</span>
          </h4>
          <p className="mt-0.5 text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
            سناریوی بروزیافته پس از Write یا تست جاده را انتخاب کنید تا پروتکل بدون‌بریک اجرا شود:
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {CRISIS_TRIAGE_SCENARIOS.map((sc) => {
            const active = sc.id === selectedScenarioId;
            return (
              <button
                key={sc.id}
                type="button"
                data-testid={`crisis-scenario-${sc.id}`}
                onClick={() => setSelectedScenarioId(sc.id)}
                className={`rounded-xl border p-2.5 text-right transition cursor-pointer ${
                  active
                    ? 'border-[#991B1B] dark:border-[#EF4444] bg-[#FEF2F2] dark:bg-[#2D1616] text-[#7F1D1D] dark:text-[#FECACA]'
                    : 'border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] text-[#3E3934] dark:text-[#CBD5E1] hover:border-[#991B1B]/50'
                }`}
              >
                <div className="text-xs font-extrabold">{sc.titleFa}</div>
                <div className="mt-0.5 text-[10.5px] opacity-85 line-clamp-2">{sc.symptomFa}</div>
              </button>
            );
          })}
        </div>

        {/* Active Triage Steps */}
        <div className="rounded-xl border border-[#E6B8B8] dark:border-[#5C2626] bg-[#FFFBF9] dark:bg-[#1C1414] p-3.5 space-y-3">
          <div className="rounded-lg border border-[#EF4444]/40 bg-[#FEE2E2] dark:bg-[#451A1A] px-3 py-2 text-xs font-bold text-[#991B1B] dark:text-[#FECACA] flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>خط قرمز فوری: {activeScenario.immediateStopRuleFa}</span>
          </div>

          <ol className="space-y-2">
            {activeScenario.steps.map((st) => (
              <li
                key={st.stepNumber}
                className="rounded-lg border border-[#EAE4D9] dark:border-[#334155] bg-white dark:bg-[#161D27] p-2.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
                    مرحله {st.stepNumber}: {st.actionTitleFa}
                  </span>
                  <span className="font-mono text-[10px] text-[#64748B] dark:text-[#94A3B8]">
                    {st.targetLessonRefFa}
                  </span>
                </div>
                <p className="mt-1 text-[11.5px] leading-relaxed text-[#3E3934] dark:text-[#CBD5E1]">
                  {st.criticalRuleFa}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 2. IDLE HUNTING 2x2 REVERT GRID VISUALIZER */}
      <section className="rounded-xl border border-[#DFD9CC] dark:border-[#334155] bg-white dark:bg-[#161D27] p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFECE4] dark:border-[#222D3D] pb-2.5">
          <div>
            <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
              <Grid className="h-4 w-4 shrink-0" />
              <span>۲. شبیه‌ساز فرمول طلایی رفع Idle Hunting (۲ سطر × ۲ ستون / ۲ خانه ۱بعدی)</span>
            </h4>
            <p className="mt-0.5 text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
              جلوگیری از بالا ایستادن دور آرام روی ۱۱۰۰–۱۲۰۰ RPM پس از ریمپ پدال و دریچه برقی
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIs1DMap(false)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                !is1DMap
                  ? 'bg-[#1E3A5F] text-white'
                  : 'border border-[#D8D2C5] dark:border-[#334155] text-[#44403C] dark:text-[#CBD5E1]'
              }`}
            >
              جدول ۲بعدی (۲×۲)
            </button>
            <button
              type="button"
              onClick={() => setIs1DMap(true)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                is1DMap
                  ? 'bg-[#1E3A5F] text-white'
                  : 'border border-[#D8D2C5] dark:border-[#334155] text-[#44403C] dark:text-[#CBD5E1]'
              }`}
            >
              جدول ۱بعدی ME7.4.4 (۲ خانه)
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          {!is1DMap && (
            <label className="flex items-center gap-1.5">
              <span>تعداد سطر:</span>
              <input
                type="number"
                min={3}
                max={16}
                value={rowsCount}
                onChange={(e) => setRowsCount(Math.max(3, Math.min(16, Number(e.target.value) || 8)))}
                dir="ltr"
                className="w-16 rounded border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-2 py-1 font-mono text-xs"
              />
            </label>
          )}
          <label className="flex items-center gap-1.5">
            <span>تعداد ستون:</span>
            <input
              type="number"
              min={4}
              max={16}
              value={colsCount}
              onChange={(e) => setColsCount(Math.max(4, Math.min(16, Number(e.target.value) || 8)))}
              dir="ltr"
              className="w-16 rounded border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-2 py-1 font-mono text-xs"
            />
          </label>
          <span className="text-[11px] font-bold text-amber-800 dark:text-amber-300">
            تعداد سلول بازگشت به ORI: {idlePlan.revertCellCount} خانه
          </span>
        </div>

        <div className="overflow-x-auto">
          <div
            className="inline-grid gap-1 p-2 rounded-lg border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117]"
            style={{
              gridTemplateColumns: `repeat(${idlePlan.colsCount}, minmax(34px, 1fr))`,
            }}
            dir="ltr"
          >
            {Array.from({ length: idlePlan.rowsCount }).map((_, r) =>
              Array.from({ length: idlePlan.colsCount }).map((__, c) => {
                const revert = coordSet.has(`${r}:${c}`);
                return (
                  <div
                    key={`${r}:${c}`}
                    className={`rounded px-1 py-1 text-center font-mono text-[10px] font-bold border ${
                      revert
                        ? 'border-amber-500 bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200'
                        : 'border-sky-300 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/30 text-sky-900 dark:text-sky-200'
                    }`}
                  >
                    {revert ? 'ORI' : 'MOD'}
                  </div>
                );
              })
            )}
          </div>
        </div>
        <p className="text-xs font-medium text-[#3E3934] dark:text-[#CBD5E1]">{idlePlan.summaryFa}</p>
      </section>

      {/* 3. MULTIPLEX RELEARN & 3-MIN KEY-OFF TIMER */}
      <section className="rounded-xl border border-[#DFD9CC] dark:border-[#334155] bg-white dark:bg-[#161D27] p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFECE4] dark:border-[#222D3D] pb-2.5">
          <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
            <Network className="h-4 w-4 shrink-0" />
            <span>۳. پروتکل پاک‌سازی نودهای مالتی‌پلکس و تایمر آداپتیشن (درس ۱۸ و ۲۰)</span>
          </h4>
          <div className="flex items-center gap-1.5">
            {MULTIPLEX_RELEARN_PROTOCOLS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  const nextId = m.id as 'ecomax_cruise' | 'sms_multiplex';
                  setSelectedMuxId(nextId);
                  setTimerRunning(false);
                  setCountdownSeconds(m.keyOffRuleSeconds);
                }}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                  selectedMuxId === m.id
                    ? 'bg-[#1E3A5F] text-white'
                    : 'border border-[#D8D2C5] dark:border-[#334155] text-[#44403C] dark:text-[#CBD5E1]'
                }`}
              >
                {m.id === 'ecomax_cruise' ? 'ECOMAX (CRUISE)' : 'SMS قدیمی'}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-sky-200 dark:border-sky-900 bg-sky-50/70 dark:bg-sky-950/30 p-3 text-xs text-sky-950 dark:text-sky-100">
          {activeMux.clusterVisualCueFa}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] px-3.5 py-2.5">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
              <Clock className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
              <span>تایمر بستن سوئیچ (Key-Off Adaptation):</span>
            </div>
            <div className="text-[11px] text-[#57534E] dark:text-[#A8B3C5] mt-0.5">
              {activeMux.keyOffRuleLabelFa} · نودها: {activeMux.nodesToClear.join(' · ')}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              data-testid="relearn-countdown-display"
              className="font-mono text-lg font-extrabold tabular-nums text-[#1E3A5F] dark:text-[#7EB3F5]"
              dir="ltr"
            >
              {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
            </span>
            <button
              type="button"
              onClick={() => setTimerRunning((r) => !r)}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" />
              <span>{timerRunning ? 'توقف' : 'شروع مکث'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTimerRunning(false);
                setCountdownSeconds(activeMux.keyOffRuleSeconds);
              }}
              aria-label="ریست تایمر آداپتیشن"
              className="inline-flex items-center gap-1 rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-2.5 py-1.5 text-xs font-semibold text-[#44403C] dark:text-[#CBD5E1] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <ul className="space-y-1.5 text-xs text-[#3E3934] dark:text-[#CBD5E1] list-disc pr-5">
          {activeMux.relearnStepsFa.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ul>
      </section>

      {/* 4. 5-STATE SPARK PLUG DIAGNOSTIC ATLAS (LESSON 20-5) */}
      <section className="rounded-xl border border-[#DFD9CC] dark:border-[#334155] bg-white dark:bg-[#161D27] p-4 space-y-3.5">
        <div className="border-b border-[#EFECE4] dark:border-[#222D3D] pb-2.5">
          <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
            <Flame className="h-4 w-4 shrink-0 text-amber-600" />
            <span>۴. اطلس ۵ گانه تشخیص وضعیت شمع و احتراق در بازرسی ۳۰۰۰–۵۰۰۰ کیلومتر</span>
          </h4>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {SPARK_PLUG_DIAGNOSTIC_ATLAS.map((sp) => (
            <button
              key={sp.id}
              type="button"
              data-testid={`spark-atlas-${sp.id}`}
              onClick={() => setSelectedPlugId(sp.id)}
              className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                selectedPlugId === sp.id
                  ? 'bg-[#1E3A5F] text-white'
                  : 'border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] text-[#3E3934] dark:text-[#CBD5E1]'
              }`}
            >
              {sp.titleFa}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-3.5">
          {/* Dynamic Inline SVG Spark Plug Cross-Section */}
          <div className="flex justify-center">
            <svg viewBox="0 0 180 120" className="w-40 h-28" role="img" aria-label={activePlug.titleFa}>
              <rect x="0" y="0" width="180" height="120" rx="8" fill="#0F172A" />
              {/* Hex Nut Body */}
              <rect x="28" y="42" width="44" height="36" rx="3" fill="#64748B" />
              {/* Threads */}
              <rect x="72" y="46" width="42" height="28" fill="#475569" />
              {/* Ceramic Insulator */}
              <polygon
                points="114,49 144,54 144,66 114,71"
                fill={activePlug.insulatorColorHex}
                stroke={activePlug.depositBadgeColorHex}
                strokeWidth="1.5"
              />
              {/* Center Electrode */}
              <rect x="144" y="57" width="12" height="6" fill="#E2E8F0" />
              {/* Ground Strap */}
              <path d="M114 44 L158 44 L158 53" fill="none" stroke={activePlug.depositBadgeColorHex} strokeWidth="4" />
              {activePlug.id === 'detonation' && (
                <>
                  <circle cx="128" cy="58" r="1.5" fill="#18181B" />
                  <circle cx="136" cy="63" r="1.5" fill="#18181B" />
                  <circle cx="122" cy="64" r="1.5" fill="#18181B" />
                </>
              )}
              <text x="90" y="106" textAnchor="middle" fill="#F8FAFC" fontSize="9.5" fontFamily="Vazirmatn, Tahoma, sans-serif">
                {activePlug.titleFa}
              </text>
            </svg>
          </div>

          <div className="sm:col-span-2 space-y-2 text-xs">
            <div>
              <span className="font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">نشانه ظاهری: </span>
              <span className="text-[#292524] dark:text-[#E2E8F0]">{activePlug.visualSignFa}</span>
            </div>
            <div>
              <span className="font-bold text-[#78350F] dark:text-[#FCD34D]">علت ترمودینامیکی: </span>
              <span className="text-[#292524] dark:text-[#E2E8F0]">{activePlug.thermodynamicCauseFa}</span>
            </div>
            <div>
              <span className="font-bold text-emerald-700 dark:text-emerald-400">اقدام کالیبراسیون: </span>
              <span className="text-[#292524] dark:text-[#E2E8F0]">{activePlug.calibrationActionFa}</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
