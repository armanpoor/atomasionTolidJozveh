import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as echarts from 'echarts';
import { AlertTriangle, Box, Database, Eye, Grid3X3, Layers, ShieldAlert, Sliders, Table2 } from 'lucide-react';
import { useTheme } from '../../contexts/ThemeContext';

export interface WinOlsMapPayload {
  mapCode: string;
  hexAddress: string;
  factorOffset?: string;
  unit: string;
  rpmAxis: number[];
  loadAxis: number[];
  stockMatrix?: number[][];
  tunedMatrix: number[][];
  bitWidth?: number | string;
  byteOrder?: 'HiLo' | 'LoHi' | string;
  ecuPlatform?: string;
  safetyDisclaimerFa?: string;
}

interface WinOlsMapWidgetProps {
  payload: WinOlsMapPayload;
  skillVersion?: number;
  uploadHash?: string;
}

function heatColorForRatio(ratio: number): { backgroundColor: string; color: string } {
  const t = Math.max(0, Math.min(1, ratio));
  if (t < 0.33) {
    const u = t / 0.33;
    const r = Math.round(30 + u * 26);
    const g = Math.round(64 + u * 114);
    const b = Math.round(145 + u * 65);
    return { backgroundColor: `rgb(${r}, ${g}, ${b})`, color: '#FFFFFF' };
  }
  if (t < 0.66) {
    const u = (t - 0.33) / 0.33;
    const r = Math.round(56 + u * 182);
    const g = Math.round(178 - u * 30);
    const b = Math.round(210 - u * 165);
    return { backgroundColor: `rgb(${r}, ${g}, ${b})`, color: '#0F172A' };
  }
  const u = (t - 0.66) / 0.34;
  const r = Math.round(238 - u * 26);
  const g = Math.round(148 - u * 102);
  const b = Math.round(45 - u * 9);
  return { backgroundColor: `rgb(${r}, ${g}, ${b})`, color: '#FFFFFF' };
}

export function WinOlsMapWidget({ payload, skillVersion = 1, uploadHash }: WinOlsMapWidgetProps) {
  const { isDark } = useTheme();
  const [activeTab, setActiveTab] = useState<'grid' | 'heatmap' | 'surface'>('grid');
  const [matrixMode, setMatrixMode] = useState<'tuned' | 'stock' | 'delta'>('tuned');
  const [selectedCell, setSelectedCell] = useState<{ r: number; c: number }>({
    r: Math.max(0, payload.loadAxis.length - 2),
    c: Math.min(2, payload.rpmAxis.length - 1),
  });
  const [showRawData, setShowRawData] = useState(false);

  const heatmapRef = useRef<HTMLDivElement>(null);
  const heatmapInstance = useRef<echarts.ECharts | null>(null);

  const flatVals = useMemo(() => payload.tunedMatrix.flat(), [payload.tunedMatrix]);
  const minVal = Math.min(...flatVals);
  const maxVal = Math.max(...flatVals);
  const span = Math.max(0.001, maxVal - minVal);

  const selStock = payload.stockMatrix?.[selectedCell.r]?.[selectedCell.c] ?? 0;
  const selTuned = payload.tunedMatrix[selectedCell.r]?.[selectedCell.c] ?? 0;
  const selDelta = Math.round((selTuned - selStock) * 100) / 100;
  const selDeltaPct =
    selStock !== 0 ? Math.round(((selTuned - selStock) / Math.abs(selStock)) * 1000) / 10 : 0;

  const isUnknownHex =
    !payload.hexAddress ||
    payload.hexAddress.includes('نامشخص') ||
    payload.hexAddress === 'UNKNOWN';

  // Initialize ECharts Heatmap when tab is 'heatmap'
  useEffect(() => {
    if (activeTab !== 'heatmap' || !heatmapRef.current) {
      if (heatmapInstance.current) {
        heatmapInstance.current.dispose();
        heatmapInstance.current = null;
      }
      return;
    }

    if (!heatmapInstance.current) {
      heatmapInstance.current = echarts.init(heatmapRef.current);
    }
    const chart = heatmapInstance.current;

    // Transform matrix to [colIndex, rowIndex, value]
    const data: Array<[number, number, number]> = [];
    for (let r = 0; r < payload.loadAxis.length; r++) {
      for (let c = 0; c < payload.rpmAxis.length; c++) {
        const val =
          matrixMode === 'stock'
            ? payload.stockMatrix?.[r]?.[c] ?? 0
            : matrixMode === 'delta'
              ? Math.round(
                  ((payload.tunedMatrix[r]?.[c] ?? 0) - (payload.stockMatrix?.[r]?.[c] ?? 0)) * 100
                ) / 100
              : payload.tunedMatrix[r]?.[c] ?? 0;
        data.push([c, r, val]);
      }
    }

    const option: echarts.EChartsOption = {
      animation: false,
      backgroundColor: isDark ? '#161D27' : '#FFFFFF',
      tooltip: {
        position: 'top',
        backgroundColor: isDark ? '#1C2532' : '#FFFFFF',
        borderColor: isDark ? '#334155' : '#CBD5E1',
        formatter: (params: any) => {
          const [c, r, v] = params.data;
          const rpm = payload.rpmAxis[c];
          const load = payload.loadAxis[r];
          return `RPM: ${rpm}<br/>Load: ${load}%<br/><b>${v} ${payload.unit}</b>`;
        },
        textStyle: { fontFamily: 'monospace', fontSize: 11, color: isDark ? '#E8ECF2' : '#0F172A' },
      },
      grid: { top: 20, right: 20, bottom: 40, left: 60 },
      xAxis: {
        type: 'category',
        name: 'RPM',
        data: payload.rpmAxis.map(String),
        splitArea: { show: true },
        axisLabel: { fontFamily: 'monospace', color: isDark ? '#A8B3C5' : '#475569' },
        nameTextStyle: { color: isDark ? '#A8B3C5' : '#475569' },
      },
      yAxis: {
        type: 'category',
        name: 'Load %',
        data: payload.loadAxis.map(String),
        splitArea: { show: true },
        axisLabel: { fontFamily: 'monospace', color: isDark ? '#A8B3C5' : '#475569' },
        nameTextStyle: { color: isDark ? '#A8B3C5' : '#475569' },
      },
      visualMap: {
        min: minVal,
        max: maxVal,
        calculable: true,
        orient: 'horizontal',
        left: 'center',
        bottom: '0%',
        inRange: {
          color: ['#1E3A8A', '#38BDF8', '#F59E0B', '#DC2626'],
        },
        textStyle: { fontFamily: 'monospace', fontSize: 10, color: isDark ? '#A8B3C5' : '#475569' },
      },
      series: [
        {
          name: payload.mapCode,
          type: 'heatmap',
          data,
          label: {
            show: payload.rpmAxis.length <= 16,
            fontFamily: 'monospace',
            fontSize: 10,
            color: '#FFFFFF',
          },
          emphasis: {
            itemStyle: {
              shadowBlur: 10,
              shadowColor: 'rgba(0, 0, 0, 0.5)',
            },
          },
        },
      ],
    };

    chart.setOption(option, true);

    const resizeHandler = () => chart.resize();
    window.addEventListener('resize', resizeHandler);

    return () => {
      window.removeEventListener('resize', resizeHandler);
      chart.dispose();
      heatmapInstance.current = null;
    };
  }, [activeTab, matrixMode, payload, minVal, maxVal, isDark]);

  return (
    <div className="my-6 overflow-hidden rounded-xl border border-slate-300 dark:border-[#263142] bg-white dark:bg-[#161D27] shadow-xs">
      {/* Header & Provenance */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-[#263142] bg-slate-50/80 dark:bg-[#101620] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded bg-indigo-100 dark:bg-indigo-950/60 px-2 py-0.5 text-[11px] font-bold text-indigo-900 dark:text-indigo-200">
            استاندارد WinOLS 2.24 / TNM
          </span>
          <span className="text-xs font-semibold text-slate-800 dark:text-[#E8ECF2]">
            winols-calibration-map v{skillVersion}
          </span>
          <span className="text-[11px] text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 px-1.5 py-0.5 rounded font-medium">
            تاییدشده (Approved)
          </span>
          {uploadHash && (
            <span className="text-[10px] text-slate-400 dark:text-[#7E8EA6] font-mono" dir="ltr">
              [{uploadHash.slice(0, 8)}]
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowRawData((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-[#2E3B4E] bg-white dark:bg-[#1C2532] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-[#CBD5E1] hover:bg-slate-50 dark:hover:bg-[#232F40] transition-colors cursor-pointer"
          >
            <Database className="h-3.5 w-3.5" />
            <span>{showRawData ? 'بستن داده خام' : 'داده خام و منبع'}</span>
          </button>
        </div>
      </div>

      {/* Mandatory Safety Disclaimer Banner */}
      <div className="flex items-center gap-2 border-b border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/40 px-4 py-2 text-xs font-semibold text-amber-900 dark:text-amber-200" dir="rtl">
        <ShieldAlert className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
        <span>
          {payload.safetyDisclaimerFa || 'نیازمند بازبینی متخصص — آماده فلش مستقیم نیست'}
        </span>
      </div>

      {/* Map Metadata & Tabs Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-[#263142] bg-white dark:bg-[#161D27] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono tabular-nums text-slate-700 dark:text-[#CBD5E1]" dir="ltr">
          <span className="font-bold text-[#1E3A5F] dark:text-[#60A5FA]">{payload.mapCode}</span>
          <span>·</span>
          {isUnknownHex ? (
            <span className="rounded bg-amber-100 dark:bg-amber-950/60 px-2 py-0.5 text-amber-900 dark:text-amber-200 font-medium font-sans text-[11px]" dir="rtl">
              {payload.hexAddress || 'نامشخص / نیازمند بررسی روی فایل خودرو'}
            </span>
          ) : (
            <span className="font-bold text-amber-700 dark:text-amber-400">{payload.hexAddress}</span>
          )}
          {payload.factorOffset && (
            <>
              <span>·</span>
              <span className="text-slate-500 dark:text-[#94A3B8]">{payload.factorOffset}</span>
            </>
          )}
          <span>·</span>
          <span className="bg-slate-100 dark:bg-[#1F2937] text-slate-800 dark:text-[#E8ECF2] px-2 py-0.5 rounded text-[11px]">
            {payload.unit}
          </span>
          {payload.ecuPlatform && (
            <>
              <span>·</span>
              <span className="bg-sky-50 dark:bg-sky-950/50 text-sky-800 dark:text-sky-300 px-2 py-0.5 rounded text-[11px] font-sans">
                {payload.ecuPlatform}
              </span>
            </>
          )}
        </div>

        {/* 3 View Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 rounded-lg bg-slate-100 dark:bg-[#0F141C] p-1">
          <button
            type="button"
            onClick={() => setActiveTab('grid')}
            className={`inline-flex items-center gap-1 px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              activeTab === 'grid'
                ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-[#F8FAFC] shadow-xs font-bold'
                : 'text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#E8ECF2]'
            }`}
          >
            <Table2 className="h-3.5 w-3.5" />
            <span>جدول هگز/دسیمال</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('heatmap')}
            className={`inline-flex items-center gap-1 px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              activeTab === 'heatmap'
                ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-[#F8FAFC] shadow-xs font-bold'
                : 'text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#E8ECF2]'
            }`}
          >
            <Grid3X3 className="h-3.5 w-3.5" />
            <span>هیت‌مپ ۲بعدی</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('surface')}
            className={`inline-flex items-center gap-1 px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              activeTab === 'surface'
                ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-[#F8FAFC] shadow-xs font-bold'
                : 'text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#E8ECF2]'
            }`}
          >
            <Box className="h-3.5 w-3.5" />
            <span>نمای سطح ۳بعدی</span>
          </button>
        </div>
      </div>

      {/* Selected Cell Detail Inspector */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-[#263142] bg-slate-50 dark:bg-[#101620] px-4 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-3 text-slate-700 dark:text-[#CBD5E1]">
          <span className="font-semibold text-slate-900 dark:text-[#E8ECF2]">مختصات سلول انتخاب‌شده:</span>
          <span className="font-mono tabular-nums" dir="ltr">
            RPM = <strong>{payload.rpmAxis[selectedCell.c]}</strong> · Load ={' '}
            <strong>{payload.loadAxis[selectedCell.r]}%</strong>
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums" dir="ltr">
          <span className="text-slate-600 dark:text-[#94A3B8]">
            Stock: <strong className="text-slate-800 dark:text-[#E8ECF2]">{selStock}</strong>
          </span>
          <span className="text-[#1E3A5F] dark:text-[#60A5FA]">
            Tuned: <strong>{selTuned}</strong> {payload.unit}
          </span>
          <span
            className={`font-bold ${
              selDelta > 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : selDelta < 0
                  ? 'text-rose-700 dark:text-rose-400'
                  : 'text-slate-500 dark:text-[#94A3B8]'
            }`}
          >
            Δ {selDelta > 0 ? `+${selDelta}` : selDelta} ({selDeltaPct > 0 ? `+${selDeltaPct}` : selDeltaPct}%)
          </span>
        </div>
      </div>

      {/* Mode Selector for Grid and Heatmap */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-3 pb-1 text-xs text-slate-500 dark:text-[#94A3B8]">
        <div>
          {activeTab === 'grid' && 'روی هر سلول برای مشاهده دقیق مقادیر قبل و بعد کلیک کنید.'}
        </div>
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-[#0F141C] p-0.5 rounded">
          <button
            type="button"
            onClick={() => setMatrixMode('tuned')}
            className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
              matrixMode === 'tuned'
                ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-[#F8FAFC] shadow-xs'
                : 'text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#E8ECF2]'
            }`}
          >
            ریمپ (Mod)
          </button>
          {payload.stockMatrix && (
            <button
              type="button"
              onClick={() => setMatrixMode('stock')}
              className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                matrixMode === 'stock'
                  ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-[#F8FAFC] shadow-xs'
                  : 'text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#E8ECF2]'
              }`}
            >
              فابریک (Ori)
            </button>
          )}
          {payload.stockMatrix && (
            <button
              type="button"
              onClick={() => setMatrixMode('delta')}
              className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                matrixMode === 'delta'
                  ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-[#F8FAFC] shadow-xs'
                  : 'text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#E8ECF2]'
              }`}
            >
              اختلاف Delta
            </button>
          )}
        </div>
      </div>

      {/* Tab 1: Hex/Dec 2D Grid (Strict LTR Monospace) */}
      {activeTab === 'grid' && (
        <div className="p-4 overflow-x-auto" dir="ltr">
          <table className="w-full border-separate border-spacing-[2px] text-center font-mono text-xs tabular-nums">
            <thead>
              <tr>
                <th className="px-2 py-1.5 text-[10.5px] font-bold text-slate-500 dark:text-[#94A3B8] bg-slate-100 dark:bg-[#0F141C] rounded">
                  Load \ RPM
                </th>
                {payload.rpmAxis.map((rpm, cIdx) => (
                  <th
                    key={rpm}
                    className={`px-2 py-1.5 text-[11px] font-bold rounded ${
                      selectedCell.c === cIdx
                        ? 'bg-[#1E3A5F] text-white'
                        : 'bg-slate-100 dark:bg-[#1E293B] text-slate-700 dark:text-[#CBD5E1]'
                    }`}
                  >
                    {rpm}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...payload.loadAxis].reverse().map((loadVal, revIdx) => {
                const rIdx = payload.loadAxis.length - 1 - revIdx;
                return (
                  <tr key={loadVal}>
                    <td
                      className={`px-2 py-2 text-[11px] font-bold rounded ${
                        selectedCell.r === rIdx
                          ? 'bg-[#1E3A5F] text-white'
                          : 'bg-slate-100 dark:bg-[#1E293B] text-slate-700 dark:text-[#CBD5E1]'
                      }`}
                    >
                      {loadVal}%
                    </td>
                    {payload.rpmAxis.map((rpm, cIdx) => {
                      const st = payload.stockMatrix?.[rIdx]?.[cIdx] ?? 0;
                      const tu = payload.tunedMatrix[rIdx]?.[cIdx] ?? 0;
                      const delta = Math.round((tu - st) * 100) / 100;
                      const displayVal =
                        matrixMode === 'stock'
                          ? st
                          : matrixMode === 'delta'
                            ? `${delta > 0 ? '+' : ''}${delta}`
                            : tu;

                      const ratio =
                        matrixMode === 'delta'
                          ? delta === 0
                            ? 0.1
                            : Math.min(1, 0.45 + Math.abs(delta) / Math.max(0.5, span * 0.25))
                          : ((matrixMode === 'stock' ? st : tu) - minVal) / span;

                      const style = heatColorForRatio(ratio);
                      const isSelected = selectedCell.r === rIdx && selectedCell.c === cIdx;

                      return (
                        <td key={`${loadVal}_${rpm}`} className="p-0">
                          <button
                            type="button"
                            onClick={() => setSelectedCell({ r: rIdx, c: cIdx })}
                            style={style}
                            className={`w-full min-h-[38px] rounded px-1.5 py-1 font-bold transition-transform cursor-pointer ${
                              isSelected ? 'ring-2 ring-slate-950 dark:ring-white scale-[1.03]' : 'hover:opacity-90'
                            }`}
                          >
                            <div>{displayVal}</div>
                            {matrixMode === 'tuned' && delta !== 0 && (
                              <div className="text-[9px] opacity-90 font-normal">
                                {delta > 0 ? `+${delta}` : delta}
                              </div>
                            )}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab 2: 2D ECharts Heatmap */}
      {activeTab === 'heatmap' && (
        <div className="p-4" dir="ltr">
          <div ref={heatmapRef} className="w-full h-[360px]" />
        </div>
      )}

      {/* Tab 3: 3D Surface View with Safe Fallback */}
      {activeTab === 'surface' && (
        <div className="p-4">
          <div className="rounded-lg border border-slate-200 dark:border-[#263142] bg-slate-50 dark:bg-[#101620] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700 dark:text-[#CBD5E1]">
              <span className="font-bold text-[#1E3A5F] dark:text-[#60A5FA]">
                پروفایل سه‌بعدی و کانتور منحنی‌های بار/دور موتور (Surface Fallback Mode)
              </span>
              <span className="text-[11px] text-slate-500 dark:text-[#94A3B8] font-mono" dir="ltr">
                RPM × Load × {payload.unit}
              </span>
            </div>
            {/* Isometric/Contour Grid Visualization */}
            <div className="space-y-2 overflow-x-auto">
              {payload.loadAxis.map((loadVal, rIdx) => {
                const row = payload.tunedMatrix[rIdx] || [];
                return (
                  <div key={loadVal} className="flex items-center gap-2 text-xs" dir="ltr">
                    <span className="w-14 font-mono font-bold text-slate-500 dark:text-[#94A3B8] shrink-0 text-right">
                      {loadVal}%
                    </span>
                    <div className="flex-1 flex gap-1 h-5 min-w-[240px]">
                      {row.map((val, cIdx) => {
                        const ratio = (val - minVal) / span;
                        const style = heatColorForRatio(ratio);
                        return (
                          <div
                            key={cIdx}
                            style={style}
                            title={`RPM ${payload.rpmAxis[cIdx]}: ${val} ${payload.unit}`}
                            className="flex-1 rounded-sm text-[9px] font-mono flex items-center justify-center font-bold"
                          >
                            {val}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-3 text-[11px] text-slate-500 dark:text-[#94A3B8] text-right">
              * رندرینگ با حفظ سازگاری کامل در محیط‌های فاقد WebGL سخت‌افزاری اجرا می‌شود.
            </div>
          </div>
        </div>
      )}

      {/* Collapsible Source Data & Provenance Inspector */}
      {showRawData && (
        <div className="border-t border-slate-200 dark:border-[#263142] bg-slate-50 dark:bg-[#101620] p-4">
          <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-[#CBD5E1]">
            <span>داده‌های خام و ساختاریافته مپ کالیبراسیون:</span>
            <span className="font-mono text-[11px] text-slate-500 dark:text-[#94A3B8]">
              ابعاد: {payload.loadAxis.length} × {payload.rpmAxis.length}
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
