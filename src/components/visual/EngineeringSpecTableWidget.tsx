import React, { useState } from 'react';
import { Database, Table } from 'lucide-react';

export interface SpecRow {
  parameterFa: string;
  stockValue?: string | number;
  tunedValue: string | number;
  unit?: string;
  delta?: string | number;
  safetyNoteFa?: string;
  notesFa?: string;
}

export interface EngineeringSpecTablePayload {
  titleFa: string;
  disclaimerFa?: string;
  columns?: string[];
  ecuModel?: string;
  engineCode?: string;
  rows: SpecRow[];
}

interface EngineeringSpecTableWidgetProps {
  payload: EngineeringSpecTablePayload;
  skillVersion?: number;
  uploadHash?: string;
}

const PERSIAN_CHAR_RX = /[\u0600-\u06FF]/;

function isPersianText(val: string | number | undefined): boolean {
  if (val === undefined || val === null) return false;
  return PERSIAN_CHAR_RX.test(String(val));
}

export function EngineeringSpecTableWidget({
  payload,
  skillVersion = 1,
  uploadHash,
}: EngineeringSpecTableWidgetProps) {
  const [showRawData, setShowRawData] = useState(false);

  const headers =
    payload.columns && payload.columns.length >= 5
      ? payload.columns
      : [
          'پارامتر کالیبراسیون / مشخصه',
          'مقدار فابریک (Stock)',
          'مقدار ریمپ (Tuned)',
          'اختلاف / واحد',
          'نکات ایمنی و تلرانس',
        ];

  return (
    <div className="my-6 overflow-hidden rounded-xl border border-[#DFD9CC] bg-white shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAE4D9] bg-[#FAF9F6] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded bg-[#EFECE4] px-2 py-0.5 text-[11px] font-bold text-[#1E3A5F]">
            مسیر A · جدول مشخصات مهندسی
          </span>
          <span className="text-xs font-semibold text-[#44403C]">
            native-spec-table v{skillVersion}
          </span>
          {uploadHash && (
            <span className="text-[10px] text-[#78716C] font-mono" dir="ltr">
              [{uploadHash.slice(0, 8)}]
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowRawData((v) => !v)}
          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#D8D2C5] bg-white px-2.5 py-1 text-xs font-medium text-[#44403C] hover:bg-[#FAF9F6] transition-colors cursor-pointer"
        >
          <Database className="h-3.5 w-3.5" />
          <span>{showRawData ? 'بستن منبع' : 'داده خام و منبع'}</span>
        </button>
      </div>

      <div className="px-4 py-3 border-b border-[#EAE4D9]">
        <h4 className="text-sm font-bold text-[#1A1816]">{payload.titleFa}</h4>
        {payload.disclaimerFa && (
          <p className="mt-1 text-[11.5px] leading-5 text-[#6B645B]">{payload.disclaimerFa}</p>
        )}
        {(payload.ecuModel || payload.engineCode) && (
          <div className="text-xs text-[#6B645B] mt-0.5 font-mono" dir="ltr">
            {[payload.ecuModel, payload.engineCode].filter(Boolean).join(' · ')}
          </div>
        )}
      </div>

      <div className="overflow-x-auto p-4">
        <table className="w-full text-right text-xs border border-[#E2DDD3] rounded-lg overflow-hidden">
          <thead className="bg-[#F5F2EB] text-[#1E3A5F] font-bold border-b border-[#E2DDD3]">
            <tr>
              <th className="p-3">{headers[0]}</th>
              <th className="p-3">{headers[1]}</th>
              <th className="p-3">{headers[2]}</th>
              <th className="p-3">{headers[3]}</th>
              <th className="p-3">{headers[4]}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EAE4D9]">
            {payload.rows.map((row, idx) => {
              const paramPersian = isPersianText(row.parameterFa);
              const stockPersian = isPersianText(row.stockValue);
              const tunedPersian = isPersianText(row.tunedValue);
              const unitPersian = isPersianText(row.unit) || isPersianText(row.delta);
              const noteText = row.safetyNoteFa || row.notesFa || '—';

              return (
                <tr key={idx} className="hover:bg-[#FAF9F6] transition-colors align-top">
                  <td
                    className={`p-3 font-semibold text-[#1A1816] ${
                      paramPersian ? '' : 'font-mono tabular-nums'
                    }`}
                    dir="auto"
                  >
                    {row.parameterFa}
                  </td>
                  <td
                    className={`p-3 leading-6 text-[#3E3934] ${
                      stockPersian ? '' : 'text-center font-mono tabular-nums'
                    }`}
                    dir={stockPersian ? 'auto' : 'ltr'}
                  >
                    {row.stockValue ?? '—'}
                  </td>
                  <td
                    className={`p-3 leading-6 ${
                      tunedPersian
                        ? 'text-[#2C2824]'
                        : 'text-center font-mono font-bold tabular-nums text-[#1E3A5F]'
                    }`}
                    dir={tunedPersian ? 'auto' : 'ltr'}
                  >
                    {row.tunedValue}
                  </td>
                  <td
                    className={`p-3 leading-6 ${
                      unitPersian ? 'text-[#4A453F]' : 'text-center font-mono tabular-nums'
                    }`}
                    dir={unitPersian ? 'auto' : 'ltr'}
                  >
                    {row.delta && (
                      <span className="text-emerald-700 font-semibold">{row.delta} </span>
                    )}
                    <span className="text-[#57534E]">{row.unit || '—'}</span>
                  </td>
                  <td className="p-3 text-[#4A453F] leading-6 text-[11.5px]" dir="auto">
                    {noteText}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {showRawData && (
        <div className="border-t border-slate-200 bg-slate-50 p-4">
          <div className="mb-2 text-xs font-semibold text-slate-700">داده‌های خام مشخصات:</div>
          <pre className="rounded border border-slate-200 bg-white p-3 font-mono text-xs text-slate-800 overflow-x-auto" dir="ltr">
            {JSON.stringify(payload, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}
