import React, { useEffect, useState } from 'react';
import { LayoutGrid, Maximize2, Table as TableIcon, X } from 'lucide-react';

interface ResponsiveDataTableProps {
  headers: string[];
  bodyRows: string[][];
  renderInline: (text: string) => React.ReactNode;
  rowAnchors?: string[];
  activeHighlightId?: string | null;
  titleFa?: string;
}

export const ResponsiveDataTable: React.FC<ResponsiveDataTableProps> = ({
  headers,
  bodyRows,
  renderInline,
  rowAnchors,
  activeHighlightId,
  titleFa,
}) => {
  const isWide = headers.length >= 4;
  const [cardMode, setCardMode] = useState(false);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);

  useEffect(() => {
    if (!fullscreenOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFullscreenOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [fullscreenOpen]);

  const needsHorizontalScroll = headers.length > 6;
  const renderTableElement = (isFullscreen = false) => (
    <table className={`w-full border-collapse text-right text-xs ${needsHorizontalScroll ? 'min-w-[680px]' : ''}`}>
      <thead>
        <tr className="border-b border-[#E2DDD3] dark:border-[#263142] bg-[#F7F4EE] dark:bg-[#1C2532] text-[#1E3A5F] dark:text-[#7EB3F5]">
          {headers.map((h, hIdx) => (
            <th
              key={hIdx}
              className={`px-3.5 py-2.5 font-bold ${
                isFullscreen ? 'sticky top-0 z-20 bg-[#F7F4EE] dark:bg-[#1C2532]' : ''
              } ${
                isWide && hIdx === 0
                  ? `${needsHorizontalScroll ? 'sticky right-0 z-10 min-w-[130px]' : 'min-w-[96px]'} border-l border-[#E2DDD3] dark:border-[#334155] bg-[#EFECE4] dark:bg-[#1A2433]`
                  : ''
              }`}
            >
              {renderInline(h)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-[#EFECE4] dark:divide-[#263142]">
        {bodyRows.map((row, rIdx) => {
          const rowAnchorId = !isFullscreen ? rowAnchors?.[rIdx] : undefined;
          const isHighlighted = Boolean(rowAnchorId && activeHighlightId === rowAnchorId);
          return (
            <tr
              key={rIdx}
              id={rowAnchorId}
              data-anchor-id={rowAnchorId}
              className={
                isHighlighted
                  ? 'bg-[#FEF3C7] dark:bg-[#3A2D10] ring-1 ring-inset ring-[#D97706] transition-colors duration-500'
                  : rIdx % 2 === 1
                    ? 'bg-[#FAF9F6]/70 dark:bg-[#131A24] transition-colors duration-500'
                    : 'bg-white dark:bg-[#161D27] transition-colors duration-500'
              }
            >
              {row.map((cell, cIdx) => (
                <td
                  key={cIdx}
                  className={`px-3.5 py-2.5 leading-6 ${
                    isWide && cIdx === 0
                      ? `${needsHorizontalScroll ? 'sticky right-0 z-10 min-w-[130px]' : 'min-w-[96px]'} border-l border-[#E2DDD3] dark:border-[#334155] font-bold text-[#1A1816] dark:text-[#E8ECF2] ${
                          isHighlighted
                            ? 'bg-[#FEF3C7] dark:bg-[#3A2D10]'
                            : rIdx % 2 === 1
                              ? 'bg-[#F5F2EB] dark:bg-[#1A2433]'
                              : 'bg-white dark:bg-[#161D27]'
                        }`
                      : 'text-[#292524] dark:text-[#DCE3EE]'
                  }`}
                >
                  {renderInline(cell)}
                </td>
              ))}
            </tr>
          );
        })}
      </tbody>
    </table>
  );

  return (
    <div className="my-4 space-y-2">
      {(isWide || titleFa) && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="font-bold text-[#5A544C] dark:text-[#A8B3C5] tabular-nums">
            {titleFa || `${headers.length.toLocaleString('fa-IR')} ستون · ${bodyRows.length.toLocaleString('fa-IR')} ردیف`}
          </span>
          <div className="flex items-center gap-1.5">
            {isWide && (
              <button
                type="button"
                data-testid="table-card-mode-toggle"
                onClick={() => setCardMode((v) => !v)}
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-2.5 py-1 font-semibold text-[#3E3934] dark:text-[#CBD5E1] hover:border-[#1E3A5F] dark:hover:border-[#4F8FEA] cursor-pointer"
              >
                {cardMode ? (
                  <>
                    <TableIcon className="h-3 w-3" />
                    <span>نمای جدولی</span>
                  </>
                ) : (
                  <>
                    <LayoutGrid className="h-3 w-3" />
                    <span>نمای کارتی</span>
                  </>
                )}
              </button>
            )}
            <button
              type="button"
              data-testid="table-fullscreen-btn"
              onClick={() => setFullscreenOpen(true)}
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-2.5 py-1 font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#F3F6FA] dark:hover:bg-[#1F314A] cursor-pointer"
            >
              <Maximize2 className="h-3 w-3" />
              <span>نمای تمام‌صفحه جدول</span>
            </button>
          </div>
        </div>
      )}

      {cardMode ? (
        <div data-testid="table-cards-view" className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {bodyRows.map((row, rIdx) => {
            const rowAnchorId = rowAnchors?.[rIdx];
            const isHighlighted = Boolean(rowAnchorId && activeHighlightId === rowAnchorId);
            return (
              <div
                key={rIdx}
                id={rowAnchorId}
                data-anchor-id={rowAnchorId}
                className={`rounded-xl border p-3.5 text-xs space-y-2 ${
                  isHighlighted
                    ? 'border-[#D97706] bg-[#FEF3C7] dark:bg-[#3A2D10]'
                    : 'border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27]'
                }`}
              >
                <div className="border-b border-[#EFEAE0] dark:border-[#222D3D] pb-1.5 font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
                  {renderInline(row[0] || `ردیف ${rIdx + 1}`)}
                </div>
                <dl className="space-y-1.5">
                  {headers.slice(1).map((h, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2">
                      <dt className="col-span-5 font-semibold text-[#6B645B] dark:text-[#8E9BB0]">
                        {renderInline(h)}
                      </dt>
                      <dd className="col-span-7 text-[#292524] dark:text-[#DCE3EE]">
                        {renderInline(row[idx + 1] || '—')}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27]">
          {renderTableElement(false)}
        </div>
      )}

      {/* Fullscreen Table Reading Modal */}
      {fullscreenOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2 sm:p-6"
          onClick={() => setFullscreenOpen(false)}
          dir="rtl"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="نمای تمام‌صفحه جدول تخصصی"
            data-testid="table-fullscreen-modal"
            onClick={(e) => e.stopPropagation()}
            className="flex h-[90vh] w-full max-w-[96vw] flex-col overflow-hidden rounded-2xl border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#EFEAE0] dark:border-[#222D3D] px-5 py-3">
              <div className="text-xs font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5] tabular-nums">
                نمای تمام‌صفحه جدول · {headers.length.toLocaleString('fa-IR')} ستون ·{' '}
                {bodyRows.length.toLocaleString('fa-IR')} ردیف
              </div>
              <button
                type="button"
                onClick={() => setFullscreenOpen(false)}
                aria-label="بستن نمای تمام‌صفحه جدول"
                className="inline-flex items-center gap-1 rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-1.5 text-xs font-bold text-[#1A1816] dark:text-[#E8ECF2] hover:bg-[#F1ECE1] dark:hover:bg-[#232E3E] cursor-pointer"
              >
                <X className="h-4 w-4" />
                <span>بستن</span>
              </button>
            </div>
            <div className="flex-1 overflow-auto p-3 sm:p-4">
              {renderTableElement(true)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
