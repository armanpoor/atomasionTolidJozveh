import React, { useEffect, useRef, useState } from 'react';
import * as echarts from 'echarts';
import { AlertCircle, Database } from 'lucide-react';
import { detectExecutableCode, sanitizeDeclarativeJson } from '../../services/skillValidator';
import { useTheme } from '../../contexts/ThemeContext';

interface DeclarativeEChartsWidgetProps {
  options: Record<string, unknown>;
  titleFa?: string;
  skillName?: string;
  skillVersion?: number;
  uploadHash?: string;
}

export function DeclarativeEChartsWidget({
  options,
  titleFa = 'نمودار مهندسی دکلراتیو',
  skillName = 'declarative-chart',
  skillVersion = 1,
  uploadHash,
}: DeclarativeEChartsWidgetProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);
  const { isDark } = useTheme();
  const [securityError, setSecurityError] = useState<string | null>(null);
  const [showRawData, setShowRawData] = useState(false);

  useEffect(() => {
    // 1. Security Check: Block if any function or executable string is found
    const execCheck = detectExecutableCode(options);
    if (execCheck.dangerous) {
      setSecurityError(
        `توقف امنیتی: رندرهای دکلراتیو نباید شامل توابع اجرایی یا اسکریپت باشند (${execCheck.reason}).`
      );
      return;
    }

    setSecurityError(null);
    if (!chartRef.current) return;

    if (chartInstance.current) {
      chartInstance.current.dispose();
      chartInstance.current = null;
    }
    chartInstance.current = echarts.init(chartRef.current, isDark ? 'dark' : undefined);
    const chart = chartInstance.current;

    const safeOptions = sanitizeDeclarativeJson(options) as echarts.EChartsOption;

    try {
      chart.setOption(
        {
          animation: false,
          backgroundColor: isDark ? '#161D27' : '#FFFFFF',
          ...safeOptions,
        },
        true
      );
    } catch (err) {
      setSecurityError(`خطای رندرینگ ECharts: ${err instanceof Error ? err.message : String(err)}`);
    }

    const resizeHandler = () => chart.resize();
    window.addEventListener('resize', resizeHandler);

    return () => {
      window.removeEventListener('resize', resizeHandler);
      chart.dispose();
      chartInstance.current = null;
    };
  }, [options, isDark]);

  return (
    <div className="my-6 overflow-hidden rounded-xl border border-slate-300 dark:border-[#263142] bg-white dark:bg-[#161D27] shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-[#263142] bg-slate-50/80 dark:bg-[#101620] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded bg-sky-100 dark:bg-sky-950/60 px-2 py-0.5 text-[11px] font-bold text-sky-900 dark:text-sky-200">
            مسیر A · نمودار دکلراتیو
          </span>
          <span className="text-xs font-semibold text-slate-800 dark:text-[#E8ECF2]">
            {skillName} v{skillVersion}
          </span>
          {uploadHash && (
            <span className="text-[10px] text-slate-400 dark:text-[#7E8EA6] font-mono" dir="ltr">
              [{uploadHash.slice(0, 8)}]
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowRawData((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-[#2E3B4E] bg-white dark:bg-[#1C2532] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-[#CBD5E1] hover:bg-slate-50 dark:hover:bg-[#232F40] transition-colors cursor-pointer"
        >
          <Database className="h-3.5 w-3.5" />
          <span>{showRawData ? 'بستن منبع' : 'داده خام و منبع'}</span>
        </button>
      </div>

      <div className="px-4 pt-3 pb-1 text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">{titleFa}</div>

      <div className="p-4" dir="ltr">
        {securityError ? (
          <div className="rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 p-4 text-right" dir="rtl">
            <div className="flex items-center gap-2 text-xs font-bold text-rose-800 dark:text-rose-200 mb-1">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
              <span>خطای امنیتی ساختار دکلراتیو</span>
            </div>
            <p className="text-xs text-rose-700 dark:text-rose-300 leading-relaxed">{securityError}</p>
          </div>
        ) : (
          <div ref={chartRef} className="w-full h-[320px]" />
        )}
      </div>

      {showRawData && (
        <div className="border-t border-slate-200 dark:border-[#263142] bg-slate-50 dark:bg-[#101620] p-4">
          <div className="mb-2 text-xs font-semibold text-slate-700 dark:text-[#CBD5E1]">تنظیمات خام دکلراتیو:</div>
          <pre className="rounded border border-slate-200 dark:border-[#263142] bg-white dark:bg-[#0D1117] p-3 font-mono text-xs text-slate-800 dark:text-[#E8ECF2] overflow-x-auto" dir="ltr">
            {JSON.stringify(options, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}
