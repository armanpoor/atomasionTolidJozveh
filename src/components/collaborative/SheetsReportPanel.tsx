import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  CloudUpload,
  Download,
  ExternalLink,
  Loader2,
  MoreVertical,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Table2,
  X,
} from 'lucide-react';
import type { ApiClient } from '../../lib/apiClient';
import { escapeSafeCsvCell } from '../../lib/collaboration/contributionScoring';
import { CONTRIBUTION_SHEET_HEADERS } from '../../lib/collaboration/platformTypes';
import {
  appendContributionRowsToSheet,
  ensureContributionLogSpreadsheet,
  isWorkspaceAuthExpiredError,
  verifyGoogleWorkspaceConnection,
} from '../../lib/googleWorkspace';
import type { WorkspaceConfirmRequest } from './WorkspaceConfirmModal';
import { countSheetsActiveFilters } from './secondaryPanelsLogic';

interface Props {
  apiClient: ApiClient;
  workspaceAccessToken: string | null;
  onConnectWorkspace: () => Promise<string | null>;
  driveRootFolderId: string | null;
  onRequestWorkspaceConfirm: (req: WorkspaceConfirmRequest) => void;
  refreshSignal: number;
}

type SheetsReportData = Awaited<ReturnType<ApiClient['getCollabSheetsReport']>>;

export const SheetsReportPanel: React.FC<Props> = ({
  apiClient,
  workspaceAccessToken,
  onConnectWorkspace,
  driveRootFolderId,
  onRequestWorkspaceConfirm,
  refreshSignal,
}) => {
  const [report, setReport] = useState<SheetsReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [showEmbed, setShowEmbed] = useState(false);
  const [tableSearch, setTableSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'added' | 'partial_merge' | 'duplicate' | 'rejected'>('all');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [moreActionsOpen, setMoreActionsOpen] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!moreActionsOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setMoreActionsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreActionsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [moreActionsOpen]);

  const activeFiltersCount = useMemo(
    () => countSheetsActiveFilters({ statusFilter }),
    [statusFilter]
  );

  const loadReport = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiClient.getCollabSheetsReport();
      setReport(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در دریافت جدول گزارش مشارکت‌ها.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshSignal]);

  const filteredRows = useMemo(() => {
    if (!report) return [];
    const q = tableSearch.trim().toLowerCase();
    return report.rows.filter((row) => {
      if (statusFilter !== 'all' && row.status !== statusFilter) return false;
      if (q) {
        const hay = row.cells.join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [report, tableSearch, statusFilter]);

  const handleDownloadCsv = () => {
    if (!report) return;
    const headers = [...(report.headers || CONTRIBUTION_SHEET_HEADERS), 'همگام‌سازی شیت'];
    const lines = [
      headers.map((h) => escapeSafeCsvCell(h)).join(','),
      ...filteredRows.map((r) =>
        [...r.cells, r.sheetSynced ? 'ثبت‌شده' : 'آماده ارسال']
          .map((c) => escapeSafeCsvCell(c))
          .join(',')
      ),
    ];
    const csvContent = `\uFEFF${lines.join('\r\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `automotive-contributions-report-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    setSyncNotice(`فایل CSV گزارش (${filteredRows.length} ردیف) با فرمت استاندارد اکسل دانلود شد.`);
  };

  const handleSyncAllPendingToGoogleSheets = async () => {
    if (!report) return;
    let token = workspaceAccessToken;
    if (token) {
      try {
        await verifyGoogleWorkspaceConnection({ accessToken: token });
      } catch (err) {
        if (isWorkspaceAuthExpiredError(err)) {
          token = await onConnectWorkspace();
        }
      }
    } else {
      token = await onConnectWorkspace();
    }
    if (!token) return;
    const resolvedToken = token;
    const pendingRows = report.rows.filter((r) => !r.sheetSynced && r.canSyncRow !== false);

    onRequestWorkspaceConfirm({
      title: 'ایجاد / همگام‌سازی شیت گزارش مشارکت‌ها در Google Sheets',
      description:
        pendingRows.length > 0
          ? `${pendingRows.length} ردیف مجاز جدید به شیت گزارش ۱۳ ستونی در Google Drive شما افزوده خواهد شد.`
          : 'شیت گزارش ۱۳ ستونی در Google Drive بررسی یا ایجاد می‌شود.',
      actionLabel: 'اجرای همگام‌سازی Google Sheets',
      details: [
        `تعداد کل ردیف‌های گزارش: ${report.rows.length}`,
        `ردیف‌های آماده و مجاز برای ارسال: ${pendingRows.length}`,
      ],
      onConfirm: async () => {
        setSyncBusy(true);
        setSyncNotice(null);
        try {
          let activeToken = resolvedToken;
          let sheetInfo: Awaited<ReturnType<typeof ensureContributionLogSpreadsheet>>;
          try {
            sheetInfo = await ensureContributionLogSpreadsheet({
              accessToken: activeToken,
              existingSpreadsheetId: report.spreadsheet.spreadsheetId,
              parentFolderId: driveRootFolderId,
              tabName: report.spreadsheet.tabName,
              headers: CONTRIBUTION_SHEET_HEADERS,
            });
          } catch (firstErr) {
            if (isWorkspaceAuthExpiredError(firstErr)) {
              const refreshed = await onConnectWorkspace();
              if (!refreshed) throw firstErr;
              activeToken = refreshed;
              sheetInfo = await ensureContributionLogSpreadsheet({
                accessToken: activeToken,
                existingSpreadsheetId: report.spreadsheet.spreadsheetId,
                parentFolderId: driveRootFolderId,
                tabName: report.spreadsheet.tabName,
                headers: CONTRIBUTION_SHEET_HEADERS,
              });
            } else {
              throw firstErr;
            }
          }

          let markedCount = 0;
          let failedCount = 0;

          if (pendingRows.length > 0) {
            await appendContributionRowsToSheet({
              accessToken: activeToken,
              spreadsheetId: sheetInfo.spreadsheetId,
              tabName: sheetInfo.tabName,
              rows: pendingRows.map((r) => r.cells),
            });

            const settled = await Promise.allSettled(
              pendingRows.map((r) =>
                apiClient.updateCollabContributionWorkspaceSync(r.contributionId, {
                  sheetSynced: true,
                })
              )
            );
            for (const item of settled) {
              if (item.status === 'fulfilled') markedCount += 1;
              else failedCount += 1;
            }
          }

          if (report.isOwner && (sheetInfo.created || !report.spreadsheet.spreadsheetId)) {
            await apiClient
              .updateCollabOwnerSettings({
                sheetsSpreadsheetId: sheetInfo.spreadsheetId,
                sheetsSpreadsheetUrl: sheetInfo.spreadsheetUrl,
                sheetsTabName: sheetInfo.tabName,
              })
              .catch(() => undefined);
          }

          setSyncNotice(
            failedCount > 0
              ? `همگام‌سازی انجام شد: ${markedCount} ردیف تأیید شد و وضعیت ${failedCount} ردیف به‌دلیل محدودیت دسترسی به‌روزرسانی نشد.`
              : `همگام‌سازی کامل شد: ${pendingRows.length} ردیف با موفقیت در Google Sheets ثبت گردید.`
          );
          await loadReport();
        } catch (err) {
          setSyncNotice(
            err instanceof Error ? err.message : 'خطا در همگام‌سازی با Google Sheets.'
          );
        } finally {
          setSyncBusy(false);
        }
      },
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-12 text-sm text-[#5A544C] dark:text-[#A8B3C5]">
        <Loader2 className="ml-2 h-5 w-5 animate-spin text-[#1E3A5F] dark:text-[#7EB3F5]" />
        در حال بارگذاری گزارش Google Sheets...
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div className="rounded-2xl border border-[#E6B8B8] dark:border-[#5C2626] bg-[#FDF2F2] dark:bg-[#2D1616] p-6 text-sm text-[#8C2D2D] dark:text-[#FCA5A5]">
        {errorMsg}
      </div>
    );
  }

  return (
    <div className="space-y-5" dir="rtl">
      {/* Header + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1F6B43]/10 dark:bg-[#1F6B43]/25 text-[#1F6B43] dark:text-[#6EE7B7]">
            <Table2 className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#1A1816] dark:text-[#E8ECF2]">
              گزارش زنده مشارکت‌های تیم (ساختار ۱۳ ستونی Google Sheets)
            </h2>
            <p className="text-xs text-[#6B645B] dark:text-[#8E9BB0] tabular-nums">
              کل مشارکت‌ها: {report?.summary.totalRows || 0} · میانگین محتوای جدید:{' '}
              {report?.summary.avgNewPercent || 0}% · فایل‌های WinOLS:{' '}
              {report?.summary.winolsCount || 0} · در انتظار ارسال به شیت:{' '}
              {report?.summary.pendingSyncCount || 0}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={syncBusy}
            onClick={() => void handleSyncAllPendingToGoogleSheets()}
            className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#1E3A5F] dark:bg-[#2B5B9E] px-4 py-2 text-xs font-bold text-white hover:bg-[#162C49] dark:hover:bg-[#356CB8] disabled:opacity-60 cursor-pointer shadow-xs"
          >
            {syncBusy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <CloudUpload className="h-3.5 w-3.5" />
            )}
            <span>ساخت / همگام‌سازی Google Sheets</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadCsv}
            disabled={!report || filteredRows.length === 0}
            className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3.5 py-2 text-xs font-semibold text-[#1A1816] dark:text-[#E8ECF2] hover:bg-[#F1ECE1] dark:hover:bg-[#232E3E] disabled:opacity-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#1F6B43] dark:text-[#6EE7B7]" />
            <span>دانلود CSV</span>
          </button>

          <div className="relative" ref={moreMenuRef}>
            <button
              type="button"
              data-testid="sheets-more-actions-btn"
              aria-haspopup="menu"
              aria-expanded={moreActionsOpen}
              onClick={() => setMoreActionsOpen((v) => !v)}
              className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#1A2332] px-3 py-2 text-xs font-semibold text-[#3E3934] dark:text-[#CBD5E1] hover:bg-[#F5F2EB] dark:hover:bg-[#233044] cursor-pointer"
            >
              <MoreVertical className="h-3.5 w-3.5" />
              <span>عملیات بیشتر</span>
              <ChevronDown className="h-3.5 w-3.5" />
            </button>

            {moreActionsOpen && (
              <div
                role="menu"
                className="absolute left-0 z-20 mt-1.5 w-52 rounded-xl border border-[#E2DDD3] dark:border-[#334155] bg-white dark:bg-[#161D27] p-1.5 shadow-lg space-y-1"
              >
                {report?.spreadsheet.spreadsheetUrl && (
                  <>
                    <a
                      href={report.spreadsheet.spreadsheetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      role="menuitem"
                      onClick={() => setMoreActionsOpen(false)}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-[#1A1816] dark:text-[#E8ECF2] hover:bg-[#F5F2EB] dark:hover:bg-[#233044]"
                    >
                      <span>باز کردن در Google Sheets</span>
                      <ExternalLink className="h-3.5 w-3.5 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                    </a>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowEmbed((v) => !v);
                        setMoreActionsOpen(false);
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-right text-xs font-semibold text-[#3E3934] dark:text-[#CBD5E1] hover:bg-[#F5F2EB] dark:hover:bg-[#233044] cursor-pointer"
                    >
                      <span>{showEmbed ? 'بستن شیت زنده' : 'نمایش شیت درون اپ'}</span>
                      <Table2 className="h-3.5 w-3.5 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreActionsOpen(false);
                    void loadReport();
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-right text-xs font-semibold text-[#3E3934] dark:text-[#CBD5E1] hover:bg-[#F5F2EB] dark:hover:bg-[#233044] cursor-pointer"
                >
                  <span>بروزرسانی جدول</span>
                  <RefreshCw className="h-3.5 w-3.5 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {syncNotice && (
        <div className="rounded-xl border border-[#C9D8E8] dark:border-[#2A3F5C] bg-[#F3F7FB] dark:bg-[#142030] px-4 py-3 text-xs font-medium text-[#1E3A5F] dark:text-[#93C5FD]">
          {syncNotice}
        </div>
      )}

      {showEmbed && report?.spreadsheet.spreadsheetId && (
        <div className="overflow-hidden rounded-2xl border border-[#D8D2C5] dark:border-[#263142] bg-white dark:bg-[#161D27]">
          <iframe
            src={`https://docs.google.com/spreadsheets/d/${encodeURIComponent(report.spreadsheet.spreadsheetId)}/preview`}
            title="گزارش مشارکت‌های تیم در Google Sheets"
            className="h-[440px] w-full"
          />
        </div>
      )}

      {/* Search & Collapsible Mobile Status Filter Strip */}
      <div className="space-y-2.5 rounded-2xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="relative flex-1 min-w-0">
            <Search className="pointer-events-none absolute right-3 top-2.5 h-3.5 w-3.5 text-[#8C8375] dark:text-[#8E9BB0]" />
            <input
              type="text"
              value={tableSearch}
              onChange={(e) => setTableSearch(e.target.value)}
              placeholder="فیلتر سریع در نام فایل، مدل خودرو، ECU، جلد یا ارسال‌کننده..."
              aria-label="جستجو در جدول گزارش مشارکت‌ها"
              className="w-full rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] py-1.5 pl-3 pr-8 text-xs text-[#1A1816] dark:text-[#E8ECF2] placeholder:text-[#8C8375] dark:placeholder:text-[#8E9BB0] focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:bg-white dark:focus:bg-[#0D1117] focus:outline-none"
            />
          </div>

          <button
            type="button"
            data-testid="sheets-mobile-filters-toggle"
            onClick={() => setMobileFiltersOpen((v) => !v)}
            aria-expanded={mobileFiltersOpen}
            className={`inline-flex sm:hidden min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
              mobileFiltersOpen || activeFiltersCount > 0
                ? 'border-[#1E3A5F] dark:border-[#4F8FEA] bg-[#EEF3F8] dark:bg-[#172436] text-[#1E3A5F] dark:text-[#7EB3F5]'
                : 'border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] text-[#3E3934] dark:text-[#CBD5E1]'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>فیلترها</span>
            {activeFiltersCount > 0 && (
              <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#1E3A5F] dark:bg-[#2B5B9E] px-1 text-[10px] font-bold text-white tabular-nums">
                {activeFiltersCount}
              </span>
            )}
          </button>
        </div>

        <div
          className={`${mobileFiltersOpen ? 'flex' : 'hidden'} sm:flex flex-wrap items-center justify-between gap-2.5 pt-1 sm:pt-0`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(
                  e.target.value as 'all' | 'added' | 'partial_merge' | 'duplicate' | 'rejected'
                )
              }
              aria-label="فیلتر وضعیت مشارکت"
              className="rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-1.5 text-xs text-[#1A1816] dark:text-[#E8ECF2] focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:outline-none"
            >
              <option value="all">همه وضعیت‌ها ({report?.rows.length || 0})</option>
              <option value="added">اضافه‌شده (جدید)</option>
              <option value="partial_merge">ادغام جزئی (Delta-Merge)</option>
              <option value="duplicate">تکراری</option>
              <option value="rejected">ردشده (غیرخودرویی)</option>
            </select>

            {activeFiltersCount > 0 && (
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#9A3412] dark:text-[#FCA5A5] hover:underline cursor-pointer"
              >
                <X className="h-3 w-3" />
                <span>پاک کردن فیلتر</span>
              </button>
            )}
          </div>

          <span className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0] tabular-nums">
            نمایش {filteredRows.length} از {report?.rows.length || 0} ردیف
          </span>
        </div>
      </div>

      {/* 13-Column RTL Data Table */}
      <div className="overflow-hidden rounded-2xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27]">
        <div className="flex items-center justify-between border-b border-[#EFEAE0] dark:border-[#263142] bg-[#FCFBF8] dark:bg-[#111720] px-4 py-2 text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
          <span>جدول ۱۳ ستونی استاندارد گزارش مشارکت‌ها</span>
          <span>برای مشاهده تمام ستون‌ها (امتیاز و لینک درایو) جدول را به چپ اسکرول کنید</span>
        </div>
        <div className="overflow-x-auto mobile-responsive-table-container touch-pan-x">
          <table className="w-full text-right text-[11px]">
            <thead className="border-b border-[#EAE4D9] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#111720] text-[#4A453F] dark:text-[#CBD5E1]">
              <tr>
                {(report?.headers || [...CONTRIBUTION_SHEET_HEADERS]).map((h, i) => (
                  <th key={i} className="whitespace-nowrap px-2.5 py-2.5 font-semibold">
                    {h}
                  </th>
                ))}
                <th className="whitespace-nowrap px-2.5 py-2.5 font-semibold">همگام‌سازی شیت</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1ECE1] dark:divide-[#222D3D]">
              {filteredRows.length > 0 ? (
                filteredRows.map((row) => (
                  <tr key={row.contributionId} className="hover:bg-[#FCFBF8] dark:hover:bg-[#1A2332]">
                    {row.cells.map((cell, idx) => (
                      <td
                        key={idx}
                        className={`max-w-[170px] truncate px-2.5 py-2 ${
                          idx === 8 || idx === 9 || idx === 11
                            ? 'font-semibold tabular-nums text-[#1A1816] dark:text-[#E8ECF2]'
                            : 'text-[#2C2824] dark:text-[#CBD5E1]'
                        }`}
                        title={cell}
                      >
                        {idx === 12 && row.driveWebViewLink ? (
                          <a
                            href={row.driveWebViewLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] underline"
                          >
                            لینک Drive
                          </a>
                        ) : (
                          cell
                        )}
                      </td>
                    ))}
                    <td className="whitespace-nowrap px-2.5 py-2 text-[11px] font-medium">
                      {row.sheetSynced ? (
                        <span className="text-[#1F6B43] dark:text-[#6EE7B7]">ثبت‌شده</span>
                      ) : (
                        <span className="text-[#8A6116] dark:text-[#FBBF24]">آماده ارسال</span>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={14}
                    className="px-4 py-10 text-center text-sm text-[#6B645B] dark:text-[#8E9BB0]"
                  >
                    هنوز هیچ مشارکتی ثبت نشده است. با اولین آپلود، ردیف ۱۳ ستونی به‌صورت خودکار در
                    اینجا و در Google Sheets ثبت می‌شود.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
