import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Cloud,
  ExternalLink,
  FileCode2,
  FileText,
  HardDrive,
  History,
  Loader2,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { ApiClient } from '../../lib/apiClient';
import {
  listDriveFolderContents,
  type LiveDriveBrowserEntry,
} from '../../lib/googleWorkspace';
import { SESSION4_QUICK_SEARCH_CHIPS } from '../../lib/masterEncyclopedia/notebook6ChatsSession4Shared';
import { SESSION5A_QUICK_SEARCH_CHIPS } from '../../lib/masterEncyclopedia/notebook20LessonsPart1Shared';
import { SESSION5B_QUICK_SEARCH_CHIPS } from '../../lib/masterEncyclopedia/notebook20LessonsPart2Shared';

interface Props {
  apiClient: ApiClient;
  initialQuery: string;
  workspaceAccessToken: string | null;
  driveRootFolderId: string | null;
  onConnectWorkspace: () => Promise<string | null>;
  onOpenChapter: (volumeId: string, chapterId: string, anchorId?: string | null) => void;
}

type SearchResultData = Awaited<ReturnType<ApiClient['searchCollabAll']>>;

function highlightQueryText(text: string, term: string): React.ReactNode {
  const cleanTerm = term.trim();
  if (!cleanTerm || cleanTerm.length < 2) return text;
  const escaped = cleanTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const rx = new RegExp(`(${escaped})`, 'gi');
  const parts = text.split(rx);
  if (parts.length <= 1) return text;
  return parts.map((part, i) =>
    part.toLowerCase() === cleanTerm.toLowerCase() ? (
      <mark
        key={i}
        className="rounded bg-[#FEF08A] dark:bg-[#2A2010] px-0.5 font-semibold text-[#1A1816] dark:text-[#E8ECF2]"
      >
        {part}
      </mark>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    )
  );
}

export const UnifiedSearchPanel: React.FC<Props> = ({
  apiClient,
  initialQuery,
  workspaceAccessToken,
  driveRootFolderId,
  onConnectWorkspace,
  onOpenChapter,
}) => {
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<SearchResultData | null>(null);
  const [liveDriveMatches, setLiveDriveMatches] = useState<LiveDriveBrowserEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const runSearch = async (q: string, tokenOverride?: string | null) => {
    const clean = q.trim();
    if (clean.length < 2) {
      setResults(null);
      setLiveDriveMatches([]);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    const activeToken = tokenOverride !== undefined ? tokenOverride : workspaceAccessToken;
    try {
      const [dbRes, liveRes] = await Promise.all([
        apiClient.searchCollabAll(clean),
        activeToken
          ? listDriveFolderContents({
              accessToken: activeToken,
              folderId: driveRootFolderId || undefined,
              searchQuery: clean,
            }).catch(() => [] as LiveDriveBrowserEntry[])
          : Promise.resolve([] as LiveDriveBrowserEntry[]),
      ]);
      setResults(dbRes);
      setLiveDriveMatches(liveRes.filter((item) => !item.isFolder));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در جستجوی سراسری.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setQuery(initialQuery);
    if (initialQuery.trim().length >= 2) {
      void runSearch(initialQuery);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  const handleConnectAndSearchDrive = async () => {
    const token = await onConnectWorkspace();
    if (token && query.trim().length >= 2) {
      await runSearch(query, token);
    }
  };

  return (
    <div className="space-y-5" dir="rtl">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runSearch(query);
        }}
        className="rounded-2xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-5"
      >
        <h2 className="mb-1 text-base font-bold text-[#1A1816] dark:text-[#E8ECF2]">
          جستجوی سراسری و هوشمند دیتابیس خودرو
        </h2>
        <p className="mb-4 text-xs text-[#6B645B] dark:text-[#8E9BB0]">
          جستجوی هم‌زمان در متن همه جلدهای مرجع، کدهای خطا (DTC)، مدل خودرو، ECU (مثلاً ME7.4.4)،
          فایل‌های WinOLS (.ols / .kp)، PDF و فایل‌های زنده Google Drive
        </p>

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute right-3.5 top-3 h-4 w-4 text-[#8C8375] dark:text-[#7D8A9E]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جستجو بر اساس کد خطا (P0171)، مدل خودرو (206)، ECU (Bosch ME7.4.4)، جدول (KFZW) یا کلیدواژه..."
              aria-label="عبارت جستجوی سراسری دیتابیس خودرو"
              className="w-full rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] py-2.5 pl-9 pr-10 text-sm text-[#1A1816] dark:text-[#E8ECF2] focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:bg-white dark:focus:bg-[#161D27] focus:outline-none"
            />
            {query.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setResults(null);
                  setLiveDriveMatches([]);
                  setErrorMsg(null);
                }}
                aria-label="پاک کردن جستجو"
                className="absolute left-2.5 top-2.5 rounded-lg p-1 text-[#8C8375] dark:text-[#7D8A9E] hover:bg-[#EFEAE0] dark:hover:bg-[#232E3E] hover:text-[#1A1816] dark:hover:text-[#E8ECF2]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={loading || query.trim().length < 2}
            className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#1E3A5F] dark:bg-[#2B5B9E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#162C49] dark:hover:bg-[#356CB8] disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            جستجو
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B645B] dark:text-[#8E9BB0]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span>پیشنهادهای سریع:</span>
            {[
              'B59233',
              '30639',
              'SAK-TC1724N',
              'CGD',
              'KESENS',
              'CIM1',
              'KFPED',
              'KFZW',
              'KFLBTS',
              'DFCO',
              'Immo Off',
              'ME17.9.71',
              'X4CI1P08',
              'J34',
              'LZNF',
            ].map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => {
                  setQuery(term);
                  void runSearch(term);
                }}
                className="rounded-lg border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] px-2 py-0.5 text-xs font-medium text-[#3E3934] dark:text-[#CBD5E1] hover:border-[#1E3A5F] dark:hover:border-[#4F8FEA] hover:text-[#1E3A5F] dark:hover:text-[#93C5FD] cursor-pointer"
              >
                {term}
              </button>
            ))}
          </div>

          <div
            data-testid="s4-quick-search-chips"
            className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#EFEAE0] dark:border-[#222D3D] w-full"
          >
            <span className="font-semibold text-[#1E3A5F] dark:text-[#7EB3F5]">کلیدواژه‌های تخصصی سشن ۴:</span>
            {SESSION4_QUICK_SEARCH_CHIPS.map((term) => (
              <button
                key={`s4-${term}`}
                type="button"
                onClick={() => {
                  setQuery(term);
                  void runSearch(term);
                }}
                className="rounded-lg border border-[#D4DFEC] dark:border-[#2A3F5C] bg-[#F4F7FB] dark:bg-[#142030] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:border-[#1E3A5F] dark:hover:border-[#4F8FEA] hover:bg-[#E7EEF7] dark:hover:bg-[#1F314A] cursor-pointer"
                dir="ltr"
              >
                {term}
              </button>
            ))}
          </div>

          <div
            data-testid="s5a-quick-search-chips"
            className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#EFEAE0] dark:border-[#222D3D] w-full"
          >
            <span className="font-semibold text-emerald-800 dark:text-emerald-300">کلیدواژه‌های تخصصی سشن ۵A (دروس ۱ تا ۱۰):</span>
            {SESSION5A_QUICK_SEARCH_CHIPS.map((term) => (
              <button
                key={`s5a-${term}`}
                type="button"
                onClick={() => {
                  setQuery(term);
                  void runSearch(term);
                }}
                className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/35 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-900 dark:text-emerald-200 hover:border-emerald-600 dark:hover:border-emerald-400 cursor-pointer"
              >
                {term}
              </button>
            ))}
          </div>

          <div
            data-testid="s5b-quick-search-chips"
            className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#EFEAE0] dark:border-[#222D3D] w-full"
          >
            <span className="font-semibold text-indigo-800 dark:text-indigo-300">کلیدواژه‌های تخصصی سشن ۵B (دروس ۱۱ تا ۲۰):</span>
            {SESSION5B_QUICK_SEARCH_CHIPS.map((term) => (
              <button
                key={`s5b-${term}`}
                type="button"
                onClick={() => {
                  setQuery(term);
                  void runSearch(term);
                }}
                className="rounded-lg border border-indigo-200 dark:border-indigo-900 bg-indigo-50/70 dark:bg-indigo-950/35 px-2 py-0.5 font-mono text-[11px] font-semibold text-indigo-900 dark:text-indigo-200 hover:border-indigo-600 dark:hover:border-indigo-400 cursor-pointer"
              >
                {term}
              </button>
            ))}
          </div>

          {!workspaceAccessToken && (
            <button
              type="button"
              onClick={() => void handleConnectAndSearchDrive()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-2.5 py-1 text-[11px] font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#EFEAE0] dark:hover:bg-[#232E3E]"
            >
              <Cloud className="h-3.5 w-3.5" />
              اتصال Google Drive برای جستجوی زنده فایل‌ها
            </button>
          )}
        </div>
      </form>

      {errorMsg && (
        <div className="rounded-xl border border-[#E6B8B8] dark:border-[#5C2626] bg-[#FDF2F2] dark:bg-[#2D1616] p-4 text-xs text-[#8C2D2D] dark:text-[#FCA5A5]">
          {errorMsg}
        </div>
      )}

      {results && (
        <div className="space-y-5">
          {/* Workshop Trap & Known Tool-Bug Guardrails */}
          {results.trapGuardrails && results.trapGuardrails.length > 0 && (
            <section
              data-testid="search-trap-guardrails"
              className="rounded-2xl border border-[#E6B8B8] dark:border-[#5C2626] bg-[#FDF7F5] dark:bg-[#161D27] p-5"
            >
              <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#8C2D2D] dark:text-[#FCA5A5]">
                <ShieldAlert className="h-4 w-4 text-[#B91C1C]" />
                هشدارهای ضدبریک و باگ‌های شناخته‌شده ابزار ({results.trapGuardrails.length})
              </h3>
              <div className="space-y-2.5">
                {results.trapGuardrails.map((trap) => (
                  <div
                    key={trap.id}
                    className="rounded-xl border border-[#E7D8B6] dark:border-[#5C4418] bg-white dark:bg-[#161D27] p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold text-[#991B1B]">{trap.titleFa}</p>
                      <button
                        type="button"
                        onClick={() => onOpenChapter(trap.targetVolumeId, trap.targetChapterId, trap.targetAnchorId)}
                        className="whitespace-nowrap rounded-md border border-[#1E3A5F]/25 bg-[#F3F6FA] dark:bg-[#152030] px-2.5 py-1 text-[11px] font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#E7EEF7] dark:hover:bg-[#1F314A] cursor-pointer"
                      >
                        ↗ مشاهده فصل مرجع
                      </button>
                    </div>
                    <p className="mt-1.5 text-xs leading-6 text-[#3E3934] dark:text-[#CBD5E1]">{trap.summaryFa}</p>
                    <p className="mt-1 rounded-lg bg-[#FCF7EA] dark:bg-[#2A2010] px-2.5 py-1.5 text-[11.5px] font-medium text-[#78350F] dark:text-[#FCD34D]">
                      راهکار ایمن: {trap.mitigationFa}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 81-Row Iran ECU/TCU/EV Historical Matrix Matches */}
          {results.matrixMatches && results.matrixMatches.length > 0 && (
            <section
              data-testid="search-iran-ecu-matrix-matches"
              className="rounded-2xl border border-[#D8E2EE] dark:border-[#2A3F5C] bg-[#F8FAFD] dark:bg-[#131C28] p-5"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-sm font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                  <BookOpen className="h-4 w-4 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                  نتایج دقیق در نقشه تاریخی ECU / TCU / EV بازار ایران ({results.matrixMatches.length} ردیف)
                </h3>
                <span className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0] tabular-nums">
                  مستخرج از ۱۴ جدول مرجع · فیلتر ضدتطابق کاذب فعال
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                {results.matrixMatches.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex flex-col justify-between rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-3.5"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                            {entry.ecuModel}
                          </p>
                          <p className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
                            درس {entry.lessonNumber} · دوره {entry.era} · {entry.riskRaw}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onOpenChapter(
                              entry.targetVolumeId,
                              entry.targetChapterId,
                              entry.canonicalAnchorId
                            )
                          }
                          className="shrink-0 whitespace-nowrap rounded-lg border border-[#1E3A5F]/25 dark:border-[#7EB3F5]/30 bg-[#F3F6FA] dark:bg-[#152030] px-2.5 py-1 text-[11px] font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#E7EEF7] dark:hover:bg-[#1F314A] cursor-pointer"
                        >
                          ↗ پرش به ردیف جدول
                        </button>
                      </div>
                      <p className="text-xs leading-6 text-[#2C2824] dark:text-[#DCE3EE]">
                        <strong className="font-semibold text-[#4A453F] dark:text-[#A8B3C5]">خودروها: </strong>
                        {entry.vehiclesClean}
                      </p>
                      <p className="text-[11.5px] leading-5 text-[#5A544C] dark:text-[#A8B3C5]">
                        <strong className="font-semibold">پروتکل: </strong>
                        {entry.protocolRaw}
                      </p>
                      {entry.hwSwCodes.length > 0 && (
                        <p className="font-mono text-[11px] text-[#1E3A5F] dark:text-[#7EB3F5]" dir="ltr">
                          {entry.hwSwCodes.slice(0, 5).join(' · ')}
                        </p>
                      )}
                      {entry.disambiguationNote && (
                        <p className="text-[11px] text-[#854D0E] dark:text-[#FCD34D]">
                          شفاف‌سازی بازار ایران:{' '}
                          {entry.disambiguationNote.replace(/^شفاف‌سازی\s*[:：]?\s*/, '')}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Reference Book Matches */}
          <section className="rounded-2xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-5">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#1A1816] dark:text-[#E8ECF2]">
              <BookOpen className="h-4 w-4 text-[#1E3A5F] dark:text-[#7EB3F5]" />
              نتایج در کتاب‌های مرجع و کدهای خطا ({results.bookMatches.length})
            </h3>
            {results.bookMatches.length === 0 ? (
              <p className="text-xs text-[#6B645B] dark:text-[#8E9BB0]">
                در متن کتاب‌های مرجع موردی با عبارت «{results.query}» یافت نشد.
              </p>
            ) : (
              <div className="space-y-2.5">
                {results.bookMatches.map((m) => (
                  <div
                    key={m.unitId}
                    className="rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-[#FCFBF8] dark:bg-[#131922] p-3.5"
                  >
                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                        {m.volumeTitle} · {m.chapterTitle}
                      </p>
                      <button
                        type="button"
                        onClick={() => onOpenChapter(m.volumeId, m.chapterId, m.targetAnchorId)}
                        className="text-xs font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:underline cursor-pointer"
                      >
                        مشاهده فصل
                      </button>
                    </div>
                    <p className="text-xs leading-6 text-[#2C2824]">
                      {highlightQueryText(m.excerpt, results.query)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* WinOLS / PDF / Indexed Drive Asset Matches */}
          <section className="rounded-2xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-5">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#1A1816] dark:text-[#E8ECF2]">
              <FileCode2 className="h-4 w-4 text-[#1E3A5F] dark:text-[#7EB3F5]" />
              نتایج در فایل‌های WinOLS (.ols / .kp)، PDF و کاتالوگ تیم ({results.assetMatches.length})
            </h3>
            {results.assetMatches.length === 0 ? (
              <p className="text-xs text-[#6B645B] dark:text-[#8E9BB0]">
                فایل فنی مطابقی با عبارت «{results.query}» پیدا نشد.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                {results.assetMatches.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-3.5"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-1.5">
                        {a.fileCategory === 'ols' || a.fileCategory === 'kp' ? (
                          <FileCode2 className="h-4 w-4 shrink-0 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                        ) : (
                          <FileText className="h-4 w-4 shrink-0 text-[#6B645B] dark:text-[#8E9BB0]" />
                        )}
                        <p className="truncate text-xs font-bold text-[#1A1816] dark:text-[#E8ECF2]" dir="ltr">
                          {a.fileName}
                        </p>
                      </div>
                      <p className="text-[11px] text-[#5A544C] dark:text-[#A8B3C5]">
                        {[a.vehicleModel, a.ecuModel].filter(Boolean).join(' · ') || 'عمومی'}
                      </p>
                      {a.mapList && (
                        <p className="truncate text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">جداول: {a.mapList}</p>
                      )}
                    </div>
                    {a.driveWebViewLink && (
                      <a
                        href={a.driveWebViewLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] underline"
                      >
                        Drive
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Live Google Drive Matches (when Google Workspace connected) */}
          {workspaceAccessToken && (
            <section className="rounded-2xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-5">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                <HardDrive className="h-4 w-4 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                نتایج زنده در Google Drive ({liveDriveMatches.length})
              </h3>
              {liveDriveMatches.length === 0 ? (
                <p className="text-xs text-[#6B645B] dark:text-[#8E9BB0]">
                  فایلی با نام مطابق «{results.query}» در پوشه Google Drive یافت نشد.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                  {liveDriveMatches.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] px-3.5 py-2.5"
                    >
                      <span className="truncate text-xs font-semibold text-[#1A1816] dark:text-[#E8ECF2]" dir="ltr">
                        {item.name}
                      </span>
                      <a
                        href={item.webViewLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] underline"
                      >
                        باز کردن
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Related Contribution Records */}
          {results.contributionMatches.length > 0 && (
            <section className="rounded-2xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-5">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                <History className="h-4 w-4 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                سوابق مشارکت‌های مرتبط ({results.contributionMatches.length})
              </h3>
              <div className="space-y-2">
                {results.contributionMatches.slice(0, 10).map((c) => (
                  <div
                    key={c.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-[#FCFBF8] dark:bg-[#131922] px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#1A1816] dark:text-[#E8ECF2]">
                        {c.fileName} ·{' '}
                        <span className="text-[#1E3A5F] dark:text-[#7EB3F5]">{c.detectedVolumeTitle}</span>
                      </p>
                      <p className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
                        {[c.uploaderDisplayName, c.vehicleModel, c.ecuModel, c.statusLabelFa]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                    <span className="font-bold text-[#1E3A5F] dark:text-[#7EB3F5] tabular-nums" dir="ltr">
                      +{c.score}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};
