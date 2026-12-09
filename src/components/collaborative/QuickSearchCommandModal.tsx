import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpLeft,
  BookOpen,
  CloudUpload,
  ExternalLink,
  FileCode2,
  GitBranch,
  HardDrive,
  Loader2,
  Search,
  ShieldAlert,
  Table2,
  Trophy,
  X,
} from 'lucide-react';
import type { ApiClient } from '../../lib/apiClient';
import type { CollabTabId, HubBootstrapSummary } from './hubNavigation';

interface QuickSearchCommandModalProps {
  open: boolean;
  initialQuery?: string;
  apiClient: ApiClient;
  bootstrap: HubBootstrapSummary | null;
  onClose: () => void;
  onSelectTab: (tab: CollabTabId) => void;
  onOpenFullSearch: (query: string) => void;
  onOpenChapter: (volumeId: string, chapterId: string, anchorId?: string | null) => void;
}

type SearchResultData = Awaited<ReturnType<ApiClient['searchCollabAll']>>;

const QUICK_TERMS = ['KFZW', 'ME7.4.4', 'B59233', 'DFCO', 'Immo Off', 'P0171'];

export const QuickSearchCommandModal: React.FC<QuickSearchCommandModalProps> = ({
  open,
  initialQuery = '',
  apiClient,
  bootstrap,
  onClose,
  onSelectTab,
  onOpenFullSearch,
  onOpenChapter,
}) => {
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<SearchResultData | null>(null);
  const [modalFilter, setModalFilter] = useState<'all' | 'books' | 'matrix' | 'traps' | 'files'>('all');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery(initialQuery);
    setModalFilter('all');
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(timer);
  }, [open, initialQuery]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const clean = query.trim();
    if (clean.length < 2) {
      setResults(null);
      setErrorMsg(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setErrorMsg(null);
      setModalFilter('all');
      try {
        const res = await apiClient.searchCollabAll(clean);
        if (!cancelled) {
          setResults(res);
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'خطا در جستجوی سریع.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, query, apiClient]);

  if (!open) return null;

  const canLibrary = bootstrap ? bootstrap.access.library : true;
  const canDrive = bootstrap ? bootstrap.access.drive : true;
  const canSheets = bootstrap ? bootstrap.access.sheets : true;

  const quickDestinations: Array<{
    id: CollabTabId;
    label: string;
    hint: string;
    icon: React.ReactNode;
    visible: boolean;
  }> = [
    {
      id: 'library',
      label: 'مطالعه مراجع',
      hint: 'مشاهده کتاب‌های مرجع و PDF / Docs',
      icon: <BookOpen className="h-4 w-4 text-[#1E3A5F] dark:text-[#7EB3F5]" />,
      visible: canLibrary,
    },
    {
      id: 'contribute',
      label: 'درج و آپلود متن جدید',
      hint: 'افزودن جزوه، PDF، صوت یا فایل WinOLS',
      icon: <CloudUpload className="h-4 w-4 text-[#1E3A5F] dark:text-[#7EB3F5]" />,
      visible: true,
    },
    {
      id: 'search',
      label: 'صفحه کامل جستجوی سراسری',
      hint: 'جستجوی پیشرفته + Drive زنده + فیلتر نتایج',
      icon: <Search className="h-4 w-4 text-[#1E3A5F] dark:text-[#7EB3F5]" />,
      visible: true,
    },
    {
      id: 'pipeline',
      label: 'خط‌لوله ۵ مرحله‌ای (کل ۱۰ جلد)',
      hint: 'پایش مراحل تولید و هم‌افزایی جامع',
      icon: <GitBranch className="h-4 w-4 text-[#57534E] dark:text-[#A8B3C5]" />,
      visible: true,
    },
    {
      id: 'drive',
      label: 'مرورگر Google Drive',
      hint: 'پوشه‌های تیمی و آرشیو WinOLS',
      icon: <HardDrive className="h-4 w-4 text-[#57534E] dark:text-[#A8B3C5]" />,
      visible: canDrive,
    },
    {
      id: 'sheets',
      label: 'گزارش Google Sheets',
      hint: 'کارنامه مشارکت‌ها و همگام‌سازی',
      icon: <Table2 className="h-4 w-4 text-[#57534E] dark:text-[#A8B3C5]" />,
      visible: canSheets,
    },
    {
      id: 'community',
      label: 'امتیازات و نیازهای دیتابیس',
      hint: 'رتبه‌بندی تیم و درخواست‌های باز',
      icon: <Trophy className="h-4 w-4 text-[#57534E] dark:text-[#A8B3C5]" />,
      visible: true,
    },
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onOpenFullSearch(query.trim());
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 px-3 pt-12 sm:pt-20"
      role="dialog"
      aria-modal="true"
      aria-label="جستجوی سریع و دسترسی فوری"
      data-testid="quick-search-command-modal"
      dir="rtl"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[#D8D2C5] dark:border-[#2B3749] bg-[#FCFBF8] dark:bg-[#161D27] shadow-2xl">
        {/* Search Input Header */}
        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2.5 border-b border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#131922] px-4 py-3"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#1E3A5F] dark:text-[#7EB3F5]" />
          ) : (
            <Search className="h-4 w-4 shrink-0 text-[#6B645B] dark:text-[#8E9BB0]" />
          )}
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جستجوی سریع ECU، کد خطا (P0171)، خودرو، جدول WinOLS یا پرش به بخش..."
            aria-label="عبارت جستجوی سریع"
            className="flex-1 bg-transparent text-sm text-[#1A1816] dark:text-[#E8ECF2] placeholder:text-[#8C8375] dark:placeholder:text-[#7D8A9E] focus:outline-none"
          />
          {query.length > 0 && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="پاک کردن عبارت"
              className="rounded-lg p-1.5 text-[#6B645B] dark:text-[#8E9BB0] hover:bg-[#EFEAE0] dark:hover:bg-[#232E3E] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن پنجره جستجو"
            className="rounded-lg border border-[#E2DDD3] dark:border-[#2B3749] px-2 py-1 text-[11px] font-medium text-[#6B645B] dark:text-[#8E9BB0] hover:bg-[#EFEAE0] dark:hover:bg-[#232E3E] cursor-pointer"
          >
            Esc
          </button>
        </form>

        {/* Modal Body */}
        <div className="max-h-[65vh] overflow-y-auto p-4 space-y-4">
          {/* Quick Terms */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-[#6B645B] dark:text-[#8E9BB0]">کلیدواژه‌های پرکاربرد:</span>
            {QUICK_TERMS.map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => setQuery(term)}
                className="rounded-lg border border-[#E2DDD3] dark:border-[#2B3749] bg-white dark:bg-[#0D1117] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:border-[#1E3A5F] dark:hover:border-[#4F8FEA] cursor-pointer"
                dir="ltr"
              >
                {term}
              </button>
            ))}
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-[#E6B8B8] dark:border-[#5C2626] bg-[#FDF2F2] dark:bg-[#2D1616] px-3.5 py-2.5 text-xs text-[#8C2D2D] dark:text-[#FCA5A5]">
              {errorMsg}
            </div>
          )}

          {/* Live Results when query >= 2 chars */}
          {query.trim().length >= 2 && loading && !results ? (
            <div className="flex items-center justify-center gap-2 py-8 text-xs text-[#6B645B] dark:text-[#8E9BB0]">
              <Loader2 className="h-4 w-4 animate-spin text-[#1E3A5F] dark:text-[#7EB3F5]" />
              <span>در حال جستجو در کتاب‌ها، جداول ECU و فایل‌های WinOLS...</span>
            </div>
          ) : query.trim().length >= 2 && results ? (
            <div className="space-y-3.5">
              {/* Compact Result Category Tabs inside Quick Modal */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {(
                  [
                    {
                      id: 'all',
                      label: 'همه',
                      count:
                        results.bookMatches.length +
                        (results.matrixMatches?.length ?? 0) +
                        (results.trapGuardrails?.length ?? 0) +
                        results.assetMatches.length,
                    },
                    { id: 'books', label: 'متن کتاب‌ها', count: results.bookMatches.length },
                    { id: 'matrix', label: 'ماتریس ECU', count: results.matrixMatches?.length ?? 0 },
                    { id: 'traps', label: 'هشدارها', count: results.trapGuardrails?.length ?? 0 },
                    { id: 'files', label: 'فایل‌ها', count: results.assetMatches.length },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setModalFilter(t.id)}
                    className={`whitespace-nowrap shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer tabular-nums ${
                      modalFilter === t.id
                        ? 'border-[#1E3A5F] dark:border-[#2B5B9E] bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white'
                        : 'border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#0D1117] text-[#4A453F] dark:text-[#CBD5E1]'
                    }`}
                  >
                    {t.label} ({t.count})
                  </button>
                ))}
              </div>

              {(results.trapGuardrails?.length ?? 0) === 0 &&
                (results.matrixMatches?.length ?? 0) === 0 &&
                results.bookMatches.length === 0 &&
                results.assetMatches.length === 0 && (
                  <div className="rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#0D1117] px-4 py-5 text-center text-xs text-[#6B645B] dark:text-[#8E9BB0]">
                    نتیجه‌ای برای «{results.query}» یافت نشد. می‌توانید عبارت دیگری بنویسید یا جستجوی سراسری را باز کنید.
                  </div>
                )}

              {(modalFilter === 'all' || modalFilter === 'traps') &&
                results.trapGuardrails &&
                results.trapGuardrails.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold text-[#991B1B] dark:text-[#FCA5A5] flex items-center gap-1.5">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    هشدارهای فنی مرتبط ({results.trapGuardrails.length})
                  </p>
                  {results.trapGuardrails.slice(0, 2).map((trap) => (
                    <button
                      key={trap.id}
                      type="button"
                      onClick={() => {
                        onOpenChapter(trap.targetVolumeId, trap.targetChapterId, trap.targetAnchorId);
                        onClose();
                      }}
                      className="w-full text-right rounded-xl border border-[#E7D8B6] dark:border-[#5C4418] bg-[#FDF7F5] dark:bg-[#1D1716] px-3.5 py-2.5 hover:border-[#B91C1C] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#991B1B] dark:text-[#FCA5A5]">
                          {trap.titleFa}
                        </span>
                        <ArrowUpLeft className="h-3.5 w-3.5 shrink-0 text-[#991B1B] dark:text-[#FCA5A5]" />
                      </div>
                      <p className="mt-1 line-clamp-2 text-[11px] text-[#4A453F] dark:text-[#CBD5E1]">
                        {trap.mitigationFa}
                      </p>
                    </button>
                  ))}
                </div>
              )}

              {(modalFilter === 'all' || modalFilter === 'matrix') &&
                results.matrixMatches &&
                results.matrixMatches.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                      نقشه تاریخی ECU / TCU / EV ({results.matrixMatches.length})
                    </p>
                    <div className="space-y-1.5">
                      {results.matrixMatches.slice(0, 4).map((entry) => (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => {
                            onOpenChapter(
                              entry.targetVolumeId,
                              entry.targetChapterId,
                              entry.canonicalAnchorId
                            );
                            onClose();
                          }}
                          className="w-full text-right flex items-center justify-between gap-3 rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#0D1117] px-3.5 py-2.5 hover:border-[#1E3A5F] dark:hover:border-[#4F8FEA] transition-colors cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                              {entry.ecuModel}
                            </p>
                            <p className="truncate text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
                              {entry.vehiclesClean}
                            </p>
                          </div>
                          <ArrowUpLeft className="h-4 w-4 shrink-0 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

              {(modalFilter === 'all' || modalFilter === 'books') && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold text-[#4A453F] dark:text-[#CBD5E1]">
                    فصل‌های کتاب‌های مرجع ({results.bookMatches.length})
                  </p>
                  {results.bookMatches.length === 0 ? (
                    <p className="text-xs text-[#6B645B] dark:text-[#8E9BB0] py-1">
                      موردی در متن کتاب‌های مرجع یافت نشد.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {results.bookMatches.slice(0, 5).map((m) => (
                        <button
                          key={m.unitId}
                          type="button"
                          onClick={() => {
                            onOpenChapter(m.volumeId, m.chapterId, m.targetAnchorId);
                            onClose();
                          }}
                          className="w-full text-right flex items-start justify-between gap-3 rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-white dark:bg-[#0D1117] px-3.5 py-2.5 hover:border-[#1E3A5F] dark:hover:border-[#4F8FEA] transition-colors cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                              {m.volumeTitle} · {m.chapterTitle}
                            </p>
                            <p className="mt-0.5 line-clamp-2 text-[11px] text-[#57534E] dark:text-[#A8B3C5]">
                              {m.excerpt}
                            </p>
                          </div>
                          <ArrowUpLeft className="mt-0.5 h-4 w-4 shrink-0 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {(modalFilter === 'all' || modalFilter === 'files') &&
                results.assetMatches.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold text-[#4A453F] dark:text-[#CBD5E1]">
                      فایل‌های WinOLS و PDF ({results.assetMatches.length})
                    </p>
                    <div className="space-y-1.5">
                      {results.assetMatches.slice(0, 3).map((a) => (
                        <div
                          key={a.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-white dark:bg-[#0D1117] px-3.5 py-2"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <FileCode2 className="h-4 w-4 shrink-0 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                            <span
                              className="truncate text-xs font-semibold text-[#1A1816] dark:text-[#E8ECF2]"
                              dir="ltr"
                            >
                              {a.fileName}
                            </span>
                          </div>
                          {a.driveWebViewLink && (
                            <a
                              href={a.driveWebViewLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:underline"
                            >
                              Drive
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
            </div>
          ) : (
            /* Quick Navigation Jump List when no active query */
            <div className="space-y-2">
              <p className="text-[11px] font-semibold text-[#6B645B] dark:text-[#8E9BB0]">
                پرش سریع به بخش‌های پلتفرم
              </p>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {quickDestinations
                  .filter((d) => d.visible)
                  .map((dest) => (
                    <button
                      key={dest.id}
                      type="button"
                      onClick={() => {
                        onSelectTab(dest.id);
                        onClose();
                      }}
                      className="flex items-center gap-2.5 rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#0D1117] px-3 py-2.5 text-right hover:border-[#1E3A5F] dark:hover:border-[#4F8FEA] transition-colors cursor-pointer"
                    >
                      <span className="shrink-0">{dest.icon}</span>
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                          {dest.label}
                        </span>
                        <span className="block truncate text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
                          {dest.hint}
                        </span>
                      </span>
                    </button>
                  ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between gap-3 border-t border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#131922] px-4 py-2.5">
          <span className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
            با Enter وارد صفحه کامل جستجو شوید
          </span>
          <button
            type="button"
            onClick={() => {
              onOpenFullSearch(query.trim());
              onClose();
            }}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#1E3A5F] dark:bg-[#2B5B9E] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#162C49] dark:hover:bg-[#356CB8] cursor-pointer"
          >
            <Search className="h-3.5 w-3.5" />
            <span>باز کردن جستجوی سراسری</span>
          </button>
        </div>
      </div>
    </div>
  );
};
