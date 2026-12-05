import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as echarts from 'echarts';
import { Database, Eye, EyeOff, Info, Layers, RefreshCw, Scale } from 'lucide-react';
import { calculateDynoPhysicalCrossoverRpm } from '../../services/skillValidator';
import { useTheme } from '../../contexts/ThemeContext';

export interface DynoDataPoint {
  rpm: number;
  tunedHp: number;
  stockHp?: number;
  tunedTorqueNm: number;
  stockTorqueNm?: number;
  tunedBoostBar?: number;
  stockBoostBar?: number;
  tunedAfr?: number;
  stockAfr?: number;
}

export interface DynoChartPayload {
  stageLabel?: string;
  vehicleModel?: string;
  ecuModel?: string;
  peakTunedHp: number;
  peakStockHp?: number;
  peakTunedTorqueNm: number;
  peakStockTorqueNm?: number;
  torqueUnit?: 'Nm' | 'lb-ft' | string;
  points: DynoDataPoint[];
}

interface DynoChartWidgetProps {
  payload: DynoChartPayload;
  skillVersion?: number;
  uploadHash?: string;
}

export function DynoChartWidget({ payload, skillVersion = 1, uploadHash }: DynoChartWidgetProps) {
  const { isDark } = useTheme();
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);

  const [unitSystem, setUnitSystem] = useState<'metric' | 'imperial'>('metric');
  const [showStock, setShowStock] = useState(true);
  const [showBoost, setShowBoost] = useState(false);
  const [showAfr, setShowAfr] = useState(true);
  const [showRawData, setShowRawData] = useState(false);

  const activeTorqueUnit = unitSystem === 'metric' ? 'Nm' : 'lb-ft';
  const crossoverInfo = useMemo(
    () => calculateDynoPhysicalCrossoverRpm(activeTorqueUnit),
    [activeTorqueUnit]
  );

  // Conversion multipliers: Nm -> lb-ft is 0.737562, lb-ft -> Nm is 1.355818
  const toDisplayTorque = (rawNm: number): number => {
    if (unitSystem === 'imperial') {
      return Math.round(rawNm * 0.73756215 * 10) / 10;
    }
    return Math.round(rawNm * 10) / 10;
  };

  const toDisplayHp = (rawHp: number, rpm: number, torqueNm: number): number => {
    if (unitSystem === 'imperial') {
      // Mechanical HP strictly binds to Imperial 5252: HP = lb-ft * RPM / 5252
      const lbFt = torqueNm * 0.73756215;
      return Math.round(((lbFt * rpm) / 5252) * 10) / 10;
    }
    // Metric PS binds to 7023.5: PS = Nm * RPM / 7023.5
    return Math.round(((torqueNm * rpm) / 7023.5) * 10) / 10;
  };

  const hasBoostData = useMemo(
    () => payload.points.some((p) => p.tunedBoostBar !== undefined && p.tunedBoostBar > 0),
    [payload.points]
  );
  const hasAfrData = useMemo(
    () => payload.points.some((p) => p.tunedAfr !== undefined && p.tunedAfr > 0),
    [payload.points]
  );

  // Computed displayed peak values
  const displayedPeakTunedTq = toDisplayTorque(payload.peakTunedTorqueNm);
  const displayedPeakStockTq = payload.peakStockTorqueNm
    ? toDisplayTorque(payload.peakStockTorqueNm)
    : undefined;

  const displayedPeakTunedHp = payload.peakTunedHp;
  const displayedPeakStockHp = payload.peakStockHp;

  // Compute HP/Torque Deltas
  const hpGain = displayedPeakStockHp
    ? Math.round((displayedPeakTunedHp - displayedPeakStockHp) * 10) / 10
    : 0;
  const hpGainPct = displayedPeakStockHp
    ? Math.round((hpGain / Math.max(1, displayedPeakStockHp)) * 100)
    : 0;

  const tqGain = displayedPeakStockTq
    ? Math.round((displayedPeakTunedTq - displayedPeakStockTq) * 10) / 10
    : 0;
  const tqGainPct = displayedPeakStockTq
    ? Math.round((tqGain / Math.max(1, displayedPeakStockTq)) * 100)
    : 0;

  useEffect(() => {
    if (!chartRef.current) return;

    if (!chartInstance.current) {
      chartInstance.current = echarts.init(chartRef.current);
    }
    const chart = chartInstance.current;

    const rpms = payload.points.map((p) => p.rpm);
    const minRpm = Math.min(...rpms, 1500);
    const maxRpm = Math.max(...rpms, 6500);

    // Form value-series as [rpm, value] tuples for accurate continuous coordinates
    const tunedHpTuples: Array<[number, number]> = payload.points.map((p) => [
      p.rpm,
      toDisplayHp(p.tunedHp, p.rpm, p.tunedTorqueNm),
    ]);
    const stockHpTuples: Array<[number, number | null]> = payload.points.map((p) => [
      p.rpm,
      p.stockHp ? toDisplayHp(p.stockHp, p.rpm, p.stockTorqueNm ?? p.tunedTorqueNm * 0.85) : null,
    ]);
    const tunedTqTuples: Array<[number, number]> = payload.points.map((p) => [
      p.rpm,
      toDisplayTorque(p.tunedTorqueNm),
    ]);
    const stockTqTuples: Array<[number, number | null]> = payload.points.map((p) => [
      p.rpm,
      p.stockTorqueNm ? toDisplayTorque(p.stockTorqueNm) : null,
    ]);
    const tunedBoostTuples: Array<[number, number | null]> = payload.points.map((p) => [
      p.rpm,
      p.tunedBoostBar ?? null,
    ]);
    const tunedAfrTuples: Array<[number, number | null]> = payload.points.map((p) => [
      p.rpm,
      p.tunedAfr ?? null,
    ]);

    const hpUnitLabel = unitSystem === 'metric' ? 'PS' : 'HP';

    const hpLineColor = isDark ? '#7EB3F5' : '#1E3A5F';
    const seriesList: echarts.SeriesOption[] = [
      {
        name: `توان ریمپ (${payload.stageLabel || 'Tuned'} ${hpUnitLabel})`,
        type: 'line',
        yAxisIndex: 0,
        smooth: true,
        data: tunedHpTuples,
        itemStyle: { color: hpLineColor },
        lineStyle: { width: 3 },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: isDark ? 'rgba(126, 179, 245, 0.28)' : 'rgba(30, 58, 95, 0.25)' },
            { offset: 1, color: isDark ? 'rgba(126, 179, 245, 0.02)' : 'rgba(30, 58, 95, 0.02)' },
          ]),
        },
      },
      {
        name: `گشتاور ریمپ (${activeTorqueUnit})`,
        type: 'line',
        yAxisIndex: 1,
        smooth: true,
        data: tunedTqTuples,
        itemStyle: { color: '#D97706' },
        lineStyle: { width: 3 },
      },
    ];

    if (showStock && payload.peakStockHp) {
      seriesList.push(
        {
          name: `توان فابریک (Stock ${hpUnitLabel})`,
          type: 'line',
          yAxisIndex: 0,
          smooth: true,
          data: stockHpTuples,
          itemStyle: { color: '#64748B' },
          lineStyle: { width: 2, type: 'dashed' },
        },
        {
          name: `گشتاور فابریک (${activeTorqueUnit})`,
          type: 'line',
          yAxisIndex: 1,
          smooth: true,
          data: stockTqTuples,
          itemStyle: { color: '#B45309' },
          lineStyle: { width: 2, type: 'dashed' },
        }
      );
    }

    if (showBoost && hasBoostData) {
      seriesList.push({
        name: 'بوست توربو (bar)',
        type: 'line',
        yAxisIndex: 2,
        smooth: true,
        data: tunedBoostTuples,
        itemStyle: { color: '#7C3AED' },
        lineStyle: { width: 2.2 },
      });
    }

    if (showAfr && hasAfrData) {
      seriesList.push({
        name: 'نسبت سوخت به هوا (AFR)',
        type: 'line',
        yAxisIndex: 3,
        smooth: true,
        data: tunedAfrTuples,
        itemStyle: { color: '#059669' },
        lineStyle: { width: 2.2 },
      });
    }

    // Add continuous crossover reference line if within RPM range
    if (crossoverInfo.expectedRpm <= maxRpm + 1000) {
      seriesList[0].markLine = {
        symbol: ['none', 'none'],
        data: [
          {
            xAxis: crossoverInfo.expectedRpm,
            lineStyle: { color: '#DC2626', type: 'dashed', width: 2 },
            label: {
              formatter: `تلاقی فیزیکی: ${crossoverInfo.expectedRpm} RPM (${activeTorqueUnit})`,
              position: 'insideEndTop',
              color: '#DC2626',
              fontSize: 11,
              fontFamily: 'Vazirmatn, sans-serif',
            },
          },
        ],
      };
    }

    const yAxes: echarts.YAxisComponentOption[] = [
      {
        type: 'value',
        name: `توان (${hpUnitLabel})`,
        position: 'left',
        axisLine: { show: true, lineStyle: { color: hpLineColor } },
        axisLabel: { fontFamily: 'monospace', color: isDark ? '#A8B3C5' : '#475569' },
        nameTextStyle: { color: hpLineColor },
        splitLine: { lineStyle: { color: isDark ? '#263142' : '#E2E8F0', type: 'dashed' } },
      },
      {
        type: 'value',
        name: `گشتاور (${activeTorqueUnit})`,
        position: 'right',
        axisLine: { show: true, lineStyle: { color: '#D97706' } },
        axisLabel: { fontFamily: 'monospace', color: isDark ? '#A8B3C5' : '#475569' },
        splitLine: { show: false },
      },
      {
        type: 'value',
        name: 'بوست (bar)',
        position: 'right',
        offset: 55,
        show: showBoost && hasBoostData,
        axisLine: { show: true, lineStyle: { color: isDark ? '#A78BFA' : '#7C3AED' } },
        axisLabel: { fontFamily: 'monospace', color: isDark ? '#A8B3C5' : '#475569' },
        splitLine: { show: false },
      },
      {
        type: 'value',
        name: 'AFR',
        position: 'left',
        offset: 55,
        min: 10,
        max: 18,
        show: showAfr && hasAfrData,
        axisLine: { show: true, lineStyle: { color: isDark ? '#34D399' : '#059669' } },
        axisLabel: { fontFamily: 'monospace', color: isDark ? '#A8B3C5' : '#475569' },
        splitLine: { show: false },
      },
    ];

    const option: echarts.EChartsOption = {
      animation: false,
      backgroundColor: isDark ? '#161D27' : '#FFFFFF',
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'cross', label: { backgroundColor: isDark ? '#2563EB' : '#1E3A5F' } },
        backgroundColor: isDark ? '#1C2532' : '#FFFFFF',
        borderColor: isDark ? '#334155' : '#CBD5E1',
        borderWidth: 1,
        textStyle: { color: isDark ? '#E8ECF2' : '#0F172A', fontSize: 12, fontFamily: 'monospace' },
      },
      legend: {
        bottom: 0,
        textStyle: { color: isDark ? '#A8B3C5' : '#475569', fontSize: 11, fontFamily: 'Vazirmatn, sans-serif' },
      },
      grid: {
        top: 36,
        left: showAfr && hasAfrData ? 75 : 55,
        right: showBoost && hasBoostData ? 75 : 55,
        bottom: 50,
      },
      xAxis: {
        type: 'value',
        name: 'RPM',
        min: minRpm,
        max: Math.max(maxRpm, crossoverInfo.expectedRpm + 100),
        axisLine: { lineStyle: { color: isDark ? '#475569' : '#94A3B8' } },
        axisLabel: { fontFamily: 'monospace', color: isDark ? '#A8B3C5' : '#475569' },
        nameTextStyle: { color: isDark ? '#A8B3C5' : '#475569' },
        splitLine: { lineStyle: { color: isDark ? '#1F2A3A' : '#F1F5F9', type: 'dashed' } },
      },
      yAxis: yAxes,
      series: seriesList,
    };

    chart.setOption(option, true);

    const resizeHandler = () => chart.resize();
    window.addEventListener('resize', resizeHandler);

    return () => {
      window.removeEventListener('resize', resizeHandler);
      chart.dispose();
      chartInstance.current = null;
    };
  }, [
    payload,
    unitSystem,
    showStock,
    showBoost,
    showAfr,
    activeTorqueUnit,
    crossoverInfo,
    hasBoostData,
    hasAfrData,
    isDark,
  ]);

  return (
    <div className="@container my-4 overflow-hidden rounded-xl border border-slate-300 dark:border-[#263142] bg-white dark:bg-[#161D27] shadow-xs">
      {/* Provenance & Status Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-200 dark:border-[#263142] bg-slate-50/80 dark:bg-[#111720] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded bg-sky-100 dark:bg-sky-950/60 px-2 py-0.5 text-[11px] font-bold text-sky-900 dark:text-sky-300">
            مسیر A · داده کمی مهندسی
          </span>
          <span className="text-xs font-semibold text-slate-800 dark:text-[#E8ECF2]">
            dyno-graph-analyzer v{skillVersion}
          </span>
          <span className="text-[11px] text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 px-1.5 py-0.5 rounded font-medium">
            تاییدشده (Approved)
          </span>
          {uploadHash && (
            <span className="text-[10px] text-slate-400 dark:text-[#8E9BB0] font-mono" dir="ltr">
              [{uploadHash.slice(0, 8)}]
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Unit Toggle Button */}
          <button
            type="button"
            data-testid="dyno-unit-toggle"
            onClick={() => setUnitSystem((s) => (s === 'metric' ? 'imperial' : 'metric'))}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-[#334155] bg-white dark:bg-[#1A2332] px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-[#CBD5E1] hover:bg-slate-50 dark:hover:bg-[#233044] transition-colors cursor-pointer"
            title="تغییر واحد گشتاور و توان بین متریک (Nm · 7024 RPM) و امپریال (lb-ft · 5252 RPM)"
          >
            <Scale className="h-3.5 w-3.5 text-[#1E3A5F] dark:text-[#7EB3F5]" />
            <span>واحد: {unitSystem === 'metric' ? 'متریک (Nm)' : 'امپریال (lb-ft)'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowRawData((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-[#334155] bg-white dark:bg-[#1A2332] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-[#CBD5E1] hover:bg-slate-50 dark:hover:bg-[#233044] transition-colors cursor-pointer"
          >
            <Database className="h-3.5 w-3.5" />
            <span>{showRawData ? 'بستن داده خام' : 'داده خام و منبع'}</span>
          </button>
        </div>
      </div>

      {/* Main KPIs Bar (Container-responsive so narrow split-panes never collide) */}
      <div className="grid grid-cols-1 @[420px]:grid-cols-2 @[740px]:grid-cols-4 gap-3 border-b border-slate-200 dark:border-[#263142] bg-white dark:bg-[#161D27] p-4">
        <div className="min-w-0 rounded-lg border border-slate-200 dark:border-[#263142] bg-slate-50/70 dark:bg-[#111720] p-3">
          <div className="text-[11px] text-slate-500 dark:text-[#8E9BB0] font-medium">اوج توان موتور (Tuned / Stock)</div>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 font-mono tabular-nums" dir="ltr">
            <span className="text-xl font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">{displayedPeakTunedHp}</span>
            <span className="text-xs text-slate-500 dark:text-[#8E9BB0] font-normal">
              {unitSystem === 'metric' ? 'PS' : 'HP'}
            </span>
            {hpGain > 0 && (
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                +{hpGain} ({hpGainPct}%)
              </span>
            )}
          </div>
        </div>

        <div className="min-w-0 rounded-lg border border-slate-200 dark:border-[#263142] bg-slate-50/70 dark:bg-[#111720] p-3">
          <div className="text-[11px] text-slate-500 dark:text-[#8E9BB0] font-medium">اوج گشتاور خروجی</div>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 font-mono tabular-nums" dir="ltr">
            <span className="text-xl font-bold text-amber-700 dark:text-amber-400">{displayedPeakTunedTq}</span>
            <span className="text-xs text-slate-500 dark:text-[#8E9BB0] font-normal">{activeTorqueUnit}</span>
            {tqGain > 0 && (
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                +{tqGain} ({tqGainPct}%)
              </span>
            )}
          </div>
        </div>

        <div className="min-w-0 rounded-lg border border-slate-200 dark:border-[#263142] bg-slate-50/70 dark:bg-[#111720] p-3">
          <div className="text-[11px] text-slate-500 dark:text-[#8E9BB0] font-medium">نقطه تقاطع فیزیکی توان/گشتاور</div>
          <div className="mt-1 font-mono text-xs font-bold text-slate-800 dark:text-[#E8ECF2] tabular-nums" dir="ltr">
            {crossoverInfo.expectedRpm} RPM
          </div>
          <div className="text-[10px] text-slate-400 dark:text-[#8E9BB0] mt-0.5 truncate" dir="ltr">
            {crossoverInfo.formula}
          </div>
        </div>

        <div className="min-w-0 rounded-lg border border-slate-200 dark:border-[#263142] bg-slate-50/70 dark:bg-[#111720] p-3 flex flex-col justify-between">
          <div className="text-[11px] text-slate-500 dark:text-[#8E9BB0] font-medium">سوئیچ لایه‌های داینو</div>
          <div className="flex flex-wrap items-center gap-1.5 mt-1">
            <button
              type="button"
              onClick={() => setShowStock((v) => !v)}
              className={`px-2 py-0.5 text-[11px] font-semibold rounded border transition-colors cursor-pointer ${
                showStock
                  ? 'border-[#1E3A5F] bg-[#1E3A5F] text-white'
                  : 'border-slate-300 dark:border-[#334155] bg-white dark:bg-[#1A2332] text-slate-600 dark:text-[#CBD5E1]'
              }`}
            >
              فابریک
            </button>
            {hasBoostData && (
              <button
                type="button"
                onClick={() => setShowBoost((v) => !v)}
                className={`px-2 py-0.5 text-[11px] font-semibold rounded border transition-colors cursor-pointer ${
                  showBoost
                    ? 'border-purple-700 bg-purple-700 text-white'
                    : 'border-slate-300 dark:border-[#334155] bg-white dark:bg-[#1A2332] text-slate-600 dark:text-[#CBD5E1]'
                }`}
              >
                بوست
              </button>
            )}
            {hasAfrData && (
              <button
                type="button"
                onClick={() => setShowAfr((v) => !v)}
                className={`px-2 py-0.5 text-[11px] font-semibold rounded border transition-colors cursor-pointer ${
                  showAfr
                    ? 'border-emerald-700 bg-emerald-700 text-white'
                    : 'border-slate-300 dark:border-[#334155] bg-white dark:bg-[#1A2332] text-slate-600 dark:text-[#CBD5E1]'
                }`}
              >
                AFR
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main ECharts Plot Container (Forced dir="ltr" to prevent axis corruption) */}
      <div className="p-4 bg-white dark:bg-[#161D27]" dir="ltr">
        <div ref={chartRef} className="w-full h-[360px]" />
      </div>

      {/* Collapsible Source Data & Provenance Inspector */}
      {showRawData && (
        <div className="border-t border-slate-200 dark:border-[#263142] bg-slate-50 dark:bg-[#111720] p-4">
          <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-[#CBD5E1]">
            <span>ماتریس مقادیر عددی راستی‌آزمایی‌شده داینو (بررسی اصالت مهندسی):</span>
            <span className="font-mono text-[11px] text-slate-500 dark:text-[#8E9BB0]">
              تعداد نقاط: {payload.points.length} · واحد فعال: {activeTorqueUnit}
            </span>
          </div>
          <div className="overflow-x-auto rounded border border-slate-200 dark:border-[#263142] bg-white dark:bg-[#0D1117] p-2" dir="ltr">
            <pre className="font-mono text-[11px] text-slate-800 dark:text-[#E8ECF2]">
              {JSON.stringify(payload, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
