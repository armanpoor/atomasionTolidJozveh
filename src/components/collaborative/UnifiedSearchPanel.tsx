import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Cloud,
  ExternalLink,
  FileCode2,
  FileText,
  HardDrive,
  History,
  Loader2,
  Search,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import type { ApiClient } from '../../lib/apiClient';
import {
  listDriveFolderContents,
  type LiveDriveBrowserEntry,
} from '../../lib/googleWorkspace';
import {
  buildSearchFilterTabItems,
  computeSearchFilterCounts,
  getAllSessionKeywordGroups,
  getTotalSessionKeywordCount,
  shouldRenderSearchSection,
  TOP_QUICK_SEARCH_TERMS,
  type SearchResultFilterTab,
  type SessionKeywordCategoryId,
} from './searchWorkspaceLogic';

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
        className="rounded bg-[#FEF08A] dark:bg-[#3B2F12] px-0.5 font-semibold text-[#1A1816] dark:text-[#FDE68A]"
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

  // Progressive disclosure for 40+ session keywords
  const [sessionKeywordsOpen, setSessionKeywordsOpen] = useState(false);
  const [selectedKeywordCategory, setSelectedKeywordCategory] =
    useState<SessionKeywordCategoryId>('all');

  // Result category filter tab
  const [activeFilter, setActiveFilter] = useState<SearchResultFilterTab>('all');

  const keywordGroups = useMemo(() => getAllSessionKeywordGroups(), []);
  const totalKeywordCount = useMemo(() => getTotalSessionKeywordCount(), []);

  const visibleKeywordGroups = useMemo(
    () =>
      selectedKeywordCategory === 'all'
        ? keywordGroups
        : keywordGroups.filter((g) => g.id === selectedKeywordCategory),
    [keywordGroups, selectedKeywordCategory]
  );

  const runSearch = async (q: string, tokenOverride?: string | null) => {
    const clean = q.trim();
    if (clean.length < 2) {
      setResults(null);
      setLiveDriveMatches([]);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    setActiveFilter('all');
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

  const filterCounts = useMemo(() => {
    if (!results) return null;
    return computeSearchFilterCounts({
      bookCount: results.bookMatches.length,
      matrixCount: results.matrixMatches?.length ?? 0,
      trapCount: results.trapGuardrails?.length ?? 0,
      assetCount: results.assetMatches.length,
      liveDriveCount: liveDriveMatches.length,
      contributionCount: results.contributionMatches.length,
    });
  }, [results, liveDriveMatches]);

  const filterTabItems = useMemo(
    () => (filterCounts ? buildSearchFilterTabItems(filterCounts) : []),
    [filterCounts]
  );

  const activeFilterCount = filterCounts ? filterCounts[activeFilter] : 0;

  return (
    <div className="mx-auto max-w-[1160px] space-y-5" dir="rtl">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runSearch(query);
        }}
        className="rounded-2xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#1A1816] dark:text-[#E8ECF2]">
              جستجوی سراسری و هوشمند دیتابیس خودرو
            </h2>
            <p className="mt-0.5 text-xs text-[#6B645B] dark:text-[#8E9BB0]">
              جستجوی هم‌زمان در کتاب‌های مرجع، ماتریس ECU، کدهای خطا (DTC)، هشدارهای ضدبریک و فایل‌های WinOLS / Drive
            </p>
          </div>
          <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
            <span>دسترسی فوری از همه‌جا:</span>
            <kbd
              dir="ltr"
              className="rounded border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-1.5 py-0.5 font-mono text-[10px] font-semibold"
            >
              Ctrl+K
            </kbd>
          </span>
        </div>

        {/* Search Input + Primary Action */}
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute right-3.5 top-3 h-4 w-4 text-[#8C8375] dark:text-[#7D8A9E]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="کد خطا (P0171)، خودرو (206)، ECU (ME7.4.4)، جدول (KFZW) یا کلیدواژه..."
              aria-label="عبارت جستجوی سراسری دیتابیس خودرو"
              className="w-full min-h-[42px] rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] py-2 pl-9 pr-10 text-sm text-[#1A1816] dark:text-[#E8ECF2] focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:bg-white dark:focus:bg-[#161D27] focus:outline-none"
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
                className="absolute left-2.5 top-2 rounded-lg p-1.5 text-[#8C8375] dark:text-[#7D8A9E] hover:bg-[#EFEAE0] dark:hover:bg-[#232E3E] hover:text-[#1A1816] dark:hover:text-[#E8ECF2] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={loading || query.trim().length < 2}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#1E3A5F] dark:bg-[#2B5B9E] px-5 py-2 text-sm font-semibold text-white hover:bg-[#162C49] dark:hover:bg-[#356CB8] disabled:opacity-50 cursor-pointer"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            <span>جستجو</span>
          </button>
        </div>

        {/* Focused 6 Core Keywords + Collapsible "کلیدواژه‌های تخصصی بر اساس سشن" */}
        <div className="space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[#6B645B] dark:text-[#8E9BB0]">پرکاربردها:</span>
              {TOP_QUICK_SEARCH_TERMS.map((term) => (
                <button
                  key={term}
                  type="button"
                  data-testid={`top-quick-chip-${term}`}
                  onClick={() => {
                    setQuery(term);
                    void runSearch(term);
                  }}
                  dir="ltr"
                  className="rounded-lg border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:border-[#1E3A5F] dark:hover:border-[#4F8FEA] cursor-pointer"
                >
                  {term}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="toggle-session-keywords-btn"
                aria-expanded={sessionKeywordsOpen}
                onClick={() => setSessionKeywordsOpen((prev) => !prev)}
                className="inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#D4DFEC] dark:border-[#2A3F5C] bg-[#F4F7FB] dark:bg-[#142030] px-3 py-1 text-[11px] font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#E7EEF7] dark:hover:bg-[#1F314A] cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span>کلیدواژه‌های تخصصی بر اساس سشن ({totalKeywordCount})</span>
                {sessionKeywordsOpen ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>

              {!workspaceAccessToken && (
                <button
                  type="button"
                  onClick={() => void handleConnectAndSearchDrive()}
                  className="inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-2.5 py-1 text-[11px] font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#EFEAE0] dark:hover:bg-[#232E3E] cursor-pointer"
                >
                  <Cloud className="h-3.5 w-3.5 shrink-0" />
                  <span>اتصال Drive</span>
                </button>
              )}
            </div>
          </div>

          {sessionKeywordsOpen && (
            <div
              data-testid="session-keywords-panel"
              className="rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-3.5 space-y-3"
            >
              {/* Category Filter inside Session Keywords */}
              <div className="flex flex-wrap items-center gap-1.5 border-b border-[#EAE4D9] dark:border-[#222D3D] pb-2.5">
                {(
                  [
                    { id: 'all', label: 'همه سشن‌ها' },
                    { id: 'general', label: 'کدهای پایه' },
                    { id: 's4', label: 'سشن ۴' },
                    { id: 's5a', label: 'سشن ۵A (دروس ۱–۱۰)' },
                    { id: 's5b', label: 'سشن ۵B (دروس ۱۱–۲۰)' },
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedKeywordCategory(cat.id)}
                    className={`whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                      selectedKeywordCategory === cat.id
                        ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white'
                        : 'border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] text-[#4A453F] dark:text-[#CBD5E1] hover:border-[#1E3A5F] dark:hover:border-[#4F8FEA]'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              <div className="space-y-3">
                {visibleKeywordGroups.map((group) => (
                  <div
                    key={group.id}
                    data-testid={
                      group.id === 's4'
                        ? 's4-quick-search-chips'
                        : group.id === 's5a'
                          ? 's5a-quick-search-chips'
                          : group.id === 's5b'
                            ? 's5b-quick-search-chips'
                            : 'general-quick-search-chips'
                    }
                    className="space-y-1.5"
                  >
                    <p className="text-[11px] font-bold text-[#4A453F] dark:text-[#A8B3C5]">
                      {group.labelFa}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {group.terms.map((term) => (
                        <button
                          key={`${group.id}-${term}`}
                          type="button"
                          onClick={() => {
                            setQuery(term);
                            void runSearch(term);
                          }}
                          dir={group.ltrChips ? 'ltr' : 'auto'}
                          className="rounded-lg border border-[#D8D2C5] dark:border-[#2C3A4E] bg-white dark:bg-[#161D27] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:border-[#1E3A5F] dark:hover:border-[#4F8FEA] hover:bg-[#F3F6FA] dark:hover:bg-[#1F2D42] cursor-pointer"
                        >
                          {term}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </form>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-[#E6B8B8] dark:border-[#5C2626] bg-[#FDF2F2] dark:bg-[#2D1616] p-4 text-xs text-[#8C2D2D] dark:text-[#FCA5A5]"
        >
          {errorMsg}
        </div>
      )}

      {results && filterCounts && (
        <div className="space-y-4">
          {/* Quick Category Filter Tabs */}
          <div
            role="tablist"
            aria-label="تفکیک نتایج جستجو"
            data-testid="search-result-filter-tabs"
            className="flex items-center gap-1.5 overflow-x-auto pb-1"
          >
            {filterTabItems.map((tab) => {
              const isSelected = activeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  data-testid={`search-filter-tab-${tab.id}`}
                  aria-selected={isSelected}
                  onClick={() => setActiveFilter(tab.id)}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    isSelected
                      ? 'border-[#1E3A5F] dark:border-[#2B5B9E] bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white'
                      : 'border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] text-[#3E3934] dark:text-[#CBD5E1] hover:border-[#1E3A5F]/45 dark:hover:border-[#4F8FEA]/55'
                  }`}
                >
                  <span>{tab.labelFa}</span>
                  <span
                    className={`tabular-nums text-[11px] ${
                      isSelected ? 'text-white/90' : 'text-[#6B645B] dark:text-[#8E9BB0]'
                    }`}
                  >
                    ({tab.count})
                  </span>
                </button>
              );
            })}
          </div>

          {/* Empty state when specific filter tab has 0 items */}
          {activeFilter !== 'all' && activeFilterCount === 0 && (
            <div
              data-testid="search-filter-empty-state"
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-5 text-xs"
            >
              <span className="text-[#6B645B] dark:text-[#8E9BB0]">
                در این دسته‌بندی نتیجه‌ای برای «{results.query}» ثبت نشده است.
              </span>
              <button
                type="button"
                onClick={() => setActiveFilter('all')}
                className="rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-1.5 font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#EFEAE0] dark:hover:bg-[#1F2A3A] cursor-pointer"
              >
                نمایش همه نتایج ({filterCounts.all})
              </button>
            </div>
          )}

          {/* 1. Workshop Trap & Known Tool-Bug Guardrails */}
          {shouldRenderSearchSection(activeFilter, 'traps') &&
            results.trapGuardrails &&
            results.trapGuardrails.length > 0 && (
              <section
                data-testid="search-trap-guardrails"
                className="rounded-2xl border border-[#E6B8B8] dark:border-[#5C2626] bg-[#FDF7F5] dark:bg-[#1A1516] p-5"
              >
                <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#8C2D2D] dark:text-[#FCA5A5]">
                  <ShieldAlert className="h-4 w-4 text-[#B91C1C] dark:text-[#FCA5A5]" />
                  <span>
                    هشدارهای ضدبریک و باگ‌های شناخته‌شده ابزار ({results.trapGuardrails.length})
                  </span>
                </h3>
                <div className="space-y-2.5">
                  {results.trapGuardrails.map((trap) => (
                    <div
                      key={trap.id}
                      className="rounded-xl border border-[#E7D8B6] dark:border-[#5C4418] bg-white dark:bg-[#161D27] p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-bold text-[#991B1B] dark:text-[#FCA5A5]">
                          {trap.titleFa}
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            onOpenChapter(
                              trap.targetVolumeId,
                              trap.targetChapterId,
                              trap.targetAnchorId
                            )
                          }
                          className="whitespace-nowrap rounded-lg border border-[#1E3A5F]/25 dark:border-[#4F8FEA]/35 bg-[#F3F6FA] dark:bg-[#152030] px-2.5 py-1 text-[11px] font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#E7EEF7] dark:hover:bg-[#1F314A] cursor-pointer"
                        >
                          ↗ مشاهده فصل مرجع
                        </button>
                      </div>
                      <p className="mt-1.5 text-xs leading-6 text-[#3E3934] dark:text-[#CBD5E1]">
                        {trap.summaryFa}
                      </p>
                      <p className="mt-1.5 rounded-lg bg-[#FCF7EA] dark:bg-[#2A2010] px-2.5 py-1.5 text-[11.5px] font-medium text-[#78350F] dark:text-[#FCD34D]">
                        راهکار ایمن: {trap.mitigationFa}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}

          {/* 2. 81-Row Iran ECU/TCU/EV Historical Matrix Matches */}
          {shouldRenderSearchSection(activeFilter, 'matrix') &&
            results.matrixMatches &&
            results.matrixMatches.length > 0 && (
              <section
                data-testid="search-iran-ecu-matrix-matches"
                className="rounded-2xl border border-[#D8E2EE] dark:border-[#2A3F5C] bg-[#F8FAFD] dark:bg-[#131C28] p-5"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                    <BookOpen className="h-4 w-4 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                    <span>
                      نتایج دقیق در نقشه تاریخی ECU / TCU / EV بازار ایران (
                      {results.matrixMatches.length} ردیف)
                    </span>
                  </h3>
                  <span className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0] tabular-nums">
                    مستخرج از ۱۴ جدول مرجع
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
                          <strong className="font-semibold text-[#4A453F] dark:text-[#A8B3C5]">
                            خودروها:{' '}
                          </strong>
                          {entry.vehiclesClean}
                        </p>
                        <p className="text-[11.5px] leading-5 text-[#5A544C] dark:text-[#A8B3C5]">
                          <strong className="font-semibold">پروتکل: </strong>
                          {entry.protocolRaw}
                        </p>
                        {entry.hwSwCodes.length > 0 && (
                          <p
                            className="font-mono text-[11px] text-[#1E3A5F] dark:text-[#7EB3F5]"
                            dir="ltr"
                          >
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

          {/* 3. Reference Book Matches */}
          {shouldRenderSearchSection(activeFilter, 'books') &&
            (activeFilter === 'books'
              ? results.bookMatches.length > 0
              : true) && (
              <section
                data-testid="search-book-matches"
                className="rounded-2xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-5"
              >
                <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                  <BookOpen className="h-4 w-4 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                  <span>
                    نتایج در کتاب‌های مرجع و کدهای خطا ({results.bookMatches.length})
                  </span>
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
                            onClick={() =>
                              onOpenChapter(m.volumeId, m.chapterId, m.targetAnchorId)
                            }
                            className="text-xs font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:underline cursor-pointer"
                          >
                            مشاهده فصل
                          </button>
                        </div>
                        <p className="text-xs leading-6 text-[#2C2824] dark:text-[#DCE3EE]">
                          {highlightQueryText(m.excerpt, results.query)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

          {/* 4. WinOLS / PDF / Indexed Drive Asset Matches & Live Drive */}
          {shouldRenderSearchSection(activeFilter, 'files') &&
            (activeFilter === 'files'
              ? results.assetMatches.length > 0 || liveDriveMatches.length > 0
              : true) && (
              <>
                <section
                  data-testid="search-asset-matches"
                  className="rounded-2xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-5"
                >
                  <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                    <FileCode2 className="h-4 w-4 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                    <span>
                      نتایج در فایل‌های WinOLS (.ols / .kp)، PDF و کاتالوگ تیم (
                      {results.assetMatches.length})
                    </span>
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
                              <p
                                className="truncate text-xs font-bold text-[#1A1816] dark:text-[#E8ECF2]"
                                dir="ltr"
                              >
                                {a.fileName}
                              </p>
                            </div>
                            <p className="text-[11px] text-[#5A544C] dark:text-[#A8B3C5]">
                              {[a.vehicleModel, a.ecuModel].filter(Boolean).join(' · ') || 'عمومی'}
                            </p>
                            {a.mapList && (
                              <p className="truncate text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
                                جداول: {a.mapList}
                              </p>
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

                {workspaceAccessToken && (
                  <section className="rounded-2xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-5">
                    <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                      <HardDrive className="h-4 w-4 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                      <span>نتایج زنده در Google Drive ({liveDriveMatches.length})</span>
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
                            <span
                              className="truncate text-xs font-semibold text-[#1A1816] dark:text-[#E8ECF2]"
                              dir="ltr"
                            >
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
              </>
            )}

          {/* 5. Related Contribution Records */}
          {shouldRenderSearchSection(activeFilter, 'contributions') &&
            results.contributionMatches.length > 0 && (
              <section
                data-testid="search-contribution-matches"
                className="rounded-2xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-5"
              >
                <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                  <History className="h-4 w-4 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                  <span>سوابق مشارکت‌های مرتبط ({results.contributionMatches.length})</span>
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
                          <span className="text-[#1E3A5F] dark:text-[#7EB3F5]">
                            {c.detectedVolumeTitle}
                          </span>
                        </p>
                        <p className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
                          {[c.uploaderDisplayName, c.vehicleModel, c.ecuModel, c.statusLabelFa]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      </div>
                      <span
                        className="font-bold text-[#1E3A5F] dark:text-[#7EB3F5] tabular-nums"
                        dir="ltr"
                      >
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
