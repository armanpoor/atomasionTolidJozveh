import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Cpu,
  Filter,
  Loader2,
  MapPin,
  RotateCcw,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { ApiClient } from '../../lib/apiClient';
import {
  IRAN_ECU_CATEGORY_OPTIONS,
  IRAN_ECU_ERA_OPTIONS,
  IRAN_ECU_PROTOCOL_OPTIONS,
  IRAN_ECU_RISK_OPTIONS,
  filterIranEcuMatrixEntries,
  type IranEcuHistoricalEra,
  type IranEcuMatrixCategory,
  type IranEcuMatrixEntry,
  type IranEcuProtocolTag,
  type IranEcuRiskLevel,
} from '../../lib/masterEncyclopedia/iranEcuHistoryShared';

export interface IranEcuHistoricalMatrixWidgetProps {
  apiClient: ApiClient;
  contextMode: 'overview' | 'vol4_ecu' | 'vol6_tcu_ev' | 'vol8_ev';
  onJumpToEntry: (volumeId: string, chapterId: string, anchorId?: string | null) => void;
  defaultExpanded?: boolean;
}

const RISK_TEXT_CLASS: Record<IranEcuRiskLevel, string> = {
  low: 'text-[#14532D] dark:text-[#6EE7B7]',
  medium: 'text-[#854D0E] dark:text-[#FCD34D]',
  high: 'text-[#9A3412] dark:text-[#FDBA74]',
  redline_hv: 'text-[#991B1B] dark:text-[#FCA5A5] font-bold',
};

const RISK_LABEL_FA: Record<IranEcuRiskLevel, string> = {
  low: 'پایین',
  medium: 'متوسط',
  high: 'بالا',
  redline_hv: 'خط قرمز / HV',
};

const CATEGORY_LABEL_FA: Record<IranEcuMatrixCategory, string> = {
  gasoline_cng: 'ECU بنزینی / CNG',
  at_cvt: 'AT و CVT',
  dct: 'DCT خشک و تر',
  hev_ev: 'هیبرید / EV',
};

// Module-level cache so switching between Overview / Vol 4 / Vol 6 never refetches the 81 rows
let cachedMatrixPayload: {
  entries: IranEcuMatrixEntry[];
  mergedSha256: string;
} | null = null;

export const IranEcuHistoricalMatrixWidget: React.FC<IranEcuHistoricalMatrixWidgetProps> = ({
  apiClient,
  contextMode,
  onJumpToEntry,
  defaultExpanded = true,
}) => {
  const [entries, setEntries] = useState<IranEcuMatrixEntry[]>(cachedMatrixPayload?.entries ?? []);
  const [mergedSha256, setMergedSha256] = useState<string>(cachedMatrixPayload?.mergedSha256 ?? '');
  const [loading, setLoading] = useState<boolean>(!cachedMatrixPayload);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<boolean>(defaultExpanded);

  // Contextual scope preset: smart default based on volume context, with 1-click switch to 'all'
  const defaultScope: 'all' | 'vol4_ecu' | 'vol6_tcu_ev' | 'vol8_ev' =
    contextMode === 'vol4_ecu'
      ? 'vol4_ecu'
      : contextMode === 'vol6_tcu_ev'
        ? 'vol6_tcu_ev'
        : contextMode === 'vol8_ev'
          ? 'vol8_ev'
          : 'all';

  const [scopePreset, setScopePreset] = useState<'all' | 'vol4_ecu' | 'vol6_tcu_ev' | 'vol8_ev'>(
    defaultScope
  );
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<IranEcuMatrixCategory | 'all'>('all');
  const [era, setEra] = useState<IranEcuHistoricalEra | 'all'>('all');
  const [protocol, setProtocol] = useState<IranEcuProtocolTag | 'all'>('all');
  const [riskLevel, setRiskLevel] = useState<IranEcuRiskLevel | 'all'>('all');
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);

  useEffect(() => {
    setScopePreset(defaultScope);
    setCategory('all');
  }, [defaultScope]);

  useEffect(() => {
    if (cachedMatrixPayload) {
      setEntries(cachedMatrixPayload.entries);
      setMergedSha256(cachedMatrixPayload.mergedSha256);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setErrorMsg(null);
    apiClient
      .getIranEcuHistoricalMatrix()
      .then((res) => {
        if (cancelled) return;
        cachedMatrixPayload = { entries: res.entries, mergedSha256: res.mergedSha256 };
        setEntries(res.entries);
        setMergedSha256(res.mergedSha256);
      })
      .catch((err) => {
        if (cancelled) return;
        setErrorMsg(
          err instanceof Error ? err.message : 'خطا در بارگذاری نقشه تاریخی ایسیوهای بازار ایران.'
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [apiClient]);

  const filteredEntries = useMemo(
    () =>
      filterIranEcuMatrixEntries(entries, {
        query,
        category,
        era,
        protocol,
        riskLevel,
        scopePreset: category !== 'all' ? 'all' : scopePreset,
      }),
    [entries, query, category, era, protocol, riskLevel, scopePreset]
  );

  const selectedEntry = useMemo(
    () =>
      filteredEntries.find((e) => e.id === selectedEntryId) ??
      entries.find((e) => e.id === selectedEntryId) ??
      null,
    [filteredEntries, entries, selectedEntryId]
  );

  const hasActiveFilters =
    query.trim().length > 0 ||
    category !== 'all' ||
    era !== 'all' ||
    protocol !== 'all' ||
    riskLevel !== 'all';

  const resetAllFilters = () => {
    setQuery('');
    setCategory('all');
    setEra('all');
    setProtocol('all');
    setRiskLevel('all');
    setScopePreset('all');
  };

  const contextSubtitleFa =
    scopePreset === 'vol4_ecu'
      ? 'فیلتر هوشمند جلد ۴: ECUهای بنزینی و دوگانه‌سوز CNG (ادغام‌یافته در فصول تبارشناسی ۱ تا ۵)'
      : scopePreset === 'vol6_tcu_ev'
        ? 'فیلتر هوشمند جلد ۶: TCU گیربکس‌های اتوماتیک AT / CVT و DCT (دروس ۱۲ و ۱۳)'
        : scopePreset === 'vol8_ev'
          ? 'فیلتر هوشمند جلد ۸: کنترلرهای هیبرید، پلاگین‌هیبرید و برقی HCU / VCU / BMS (درس ۱۴)'
          : 'نمای جامع کل ۸۱ پلتفرم استخراج‌شده از ۱۴ جدول مرجع (۱۳۷۱ تا ۱۴۰۵)';

  return (
    <section
      dir="rtl"
      data-testid={`iran-ecu-matrix-widget-${contextMode}`}
      className="rounded-2xl border border-[#DDD7CB] dark:border-[#263142] bg-white dark:bg-[#161D27] overflow-hidden"
    >
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEAE0] dark:border-[#222D3D] bg-[#FAF9F6] dark:bg-[#131922] px-5 py-3.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Cpu className="h-4 w-4 shrink-0 text-[#1E3A5F] dark:text-[#7EB3F5]" />
            <h3 className="text-sm font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
              نقشه تاریخی و سخت‌افزاری ECU / TCU / EV بازار ایران (۱۳۷۱ تا ۱۴۰۵)
            </h3>
            <span className="text-[11px] font-semibold text-[#6B645B] dark:text-[#8E9BB0] tabular-nums">
              {loading
                ? '· در حال بارگذاری...'
                : entries.length > 0
                  ? `· نمایش ${filteredEntries.length.toLocaleString('fa-IR')} از ${entries.length.toLocaleString('fa-IR')} ردیف`
                  : ''}
            </span>
          </div>
          <p className="mt-0.5 text-[11.5px] text-[#6B645B] dark:text-[#8E9BB0]">
            {contextSubtitleFa}
            {mergedSha256 ? (
              <span className="mr-2 font-mono text-[10.5px] text-[#8C8375] dark:text-[#7D8A9E]" dir="ltr">
                SHA-256: {mergedSha256.slice(0, 12)}
              </span>
            ) : null}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Quick Scope Switcher */}
          <div className="inline-flex rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#0D1117] p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => {
                setScopePreset('all');
                setCategory('all');
              }}
              className={`rounded-md px-2.5 py-1 font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                scopePreset === 'all' && category === 'all'
                  ? 'bg-[#1E3A5F] text-white'
                  : 'text-[#4A453F] dark:text-[#A8B3C5] hover:text-[#1A1816] dark:hover:text-white'
              }`}
            >
              همه (۸۱)
            </button>
            <button
              type="button"
              onClick={() => {
                setScopePreset('vol4_ecu');
                setCategory('all');
              }}
              className={`rounded-md px-2.5 py-1 font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                scopePreset === 'vol4_ecu' && category === 'all'
                  ? 'bg-[#1E3A5F] text-white'
                  : 'text-[#4A453F] dark:text-[#A8B3C5] hover:text-[#1A1816] dark:hover:text-white'
              }`}
            >
              ECU بنزینی/CNG
            </button>
            <button
              type="button"
              onClick={() => {
                setScopePreset('vol6_tcu_ev');
                setCategory('all');
              }}
              className={`rounded-md px-2.5 py-1 font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                scopePreset === 'vol6_tcu_ev' && category === 'all'
                  ? 'bg-[#1E3A5F] text-white'
                  : 'text-[#4A453F] dark:text-[#A8B3C5] hover:text-[#1A1816] dark:hover:text-white'
              }`}
            >
              TCU گیربکس‌ها
            </button>
            <button
              type="button"
              onClick={() => {
                setScopePreset('vol8_ev');
                setCategory('all');
              }}
              className={`rounded-md px-2.5 py-1 font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                scopePreset === 'vol8_ev' && category === 'all'
                  ? 'bg-[#1E3A5F] text-white'
                  : 'text-[#4A453F] dark:text-[#A8B3C5] hover:text-[#1A1816] dark:hover:text-white'
              }`}
            >
              هیبرید / EV
            </button>
          </div>

          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-2.5 py-1.5 text-[11px] font-semibold text-[#3E3934] dark:text-[#CBD5E1] hover:bg-[#EFEAE0] dark:hover:bg-[#232E3E] cursor-pointer"
          >
            {expanded ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                بستن جدول
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                نمایش جدول
              </>
            )}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="p-4 sm:p-5 space-y-4">
          {/* Search & 4 Combinable Non-Overlapping Filters */}
          <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-12">
            <div className="relative lg:col-span-4">
              <Search className="pointer-events-none absolute right-3 top-2.5 h-4 w-4 text-[#8C8375] dark:text-[#7D8A9E]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                data-testid={`ecu-matrix-search-${contextMode}`}
                placeholder="جستجوی خودرو (فیدلیتی، کوییک، ۲۰۶)، کد HW/SW (F01R00DC3J، FC34MA)، MCU..."
                aria-label="جستجو در نقشه تاریخی ایسیوهای بازار ایران"
                className="w-full rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] py-2 pl-8 pr-9 text-xs text-[#1A1816] dark:text-[#E8ECF2] focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:bg-white dark:focus:bg-[#161D27] focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="پاک کردن عبارت جستجو"
                  className="absolute left-2 top-2 rounded p-0.5 text-[#8C8375] hover:text-[#1A1816] dark:hover:text-white cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:col-span-8">
              <select
                value={category}
                onChange={(e) => {
                  const val = e.target.value as IranEcuMatrixCategory | 'all';
                  setCategory(val);
                  if (val !== 'all') setScopePreset('all');
                }}
                aria-label="فیلتر دسته سخت‌افزاری"
                data-testid={`ecu-matrix-filter-category-${contextMode}`}
                className="rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-2.5 py-2 text-xs text-[#1A1816] dark:text-[#E8ECF2] focus:border-[#1E3A5F] focus:outline-none"
              >
                {IRAN_ECU_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.labelFa}
                  </option>
                ))}
              </select>

              <select
                value={era}
                onChange={(e) => setEra(e.target.value as IranEcuHistoricalEra | 'all')}
                aria-label="فیلتر دوره تاریخی"
                data-testid={`ecu-matrix-filter-era-${contextMode}`}
                className="rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-2.5 py-2 text-xs text-[#1A1816] dark:text-[#E8ECF2] focus:border-[#1E3A5F] focus:outline-none"
              >
                {IRAN_ECU_ERA_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.labelFa}
                  </option>
                ))}
              </select>

              <select
                value={protocol}
                onChange={(e) => setProtocol(e.target.value as IranEcuProtocolTag | 'all')}
                aria-label="فیلتر پروتکل دسترسی"
                data-testid={`ecu-matrix-filter-protocol-${contextMode}`}
                className="rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-2.5 py-2 text-xs text-[#1A1816] dark:text-[#E8ECF2] focus:border-[#1E3A5F] focus:outline-none"
              >
                {IRAN_ECU_PROTOCOL_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.labelFa}
                  </option>
                ))}
              </select>

              <select
                value={riskLevel}
                onChange={(e) => setRiskLevel(e.target.value as IranEcuRiskLevel | 'all')}
                aria-label="فیلتر سطح ریسک"
                data-testid={`ecu-matrix-filter-risk-${contextMode}`}
                className="rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-2.5 py-2 text-xs text-[#1A1816] dark:text-[#E8ECF2] focus:border-[#1E3A5F] focus:outline-none"
              >
                {IRAN_ECU_RISK_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.labelFa}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {hasActiveFilters && (
            <div className="flex items-center justify-between gap-2 text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
              <span className="inline-flex items-center gap-1.5">
                <Filter className="h-3.5 w-3.5 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                فیلترهای ترکیبی فعال هستند · یادداشت‌های شفاف‌سازی بازار در جستجوی خودرو لحاظ نمی‌شوند (ضد تطابق کاذب).
              </span>
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1 font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:underline cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                پاک‌سازی فیلترها
              </button>
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-8 text-xs text-[#6B645B] dark:text-[#8E9BB0]">
              <Loader2 className="h-4 w-4 animate-spin text-[#1E3A5F]" />
              در حال بارگذاری نقشه تاریخی ۸۱ ردیفه ECU / TCU / EV...
            </div>
          ) : errorMsg ? (
            <div className="rounded-xl border border-[#E6B8B8] dark:border-[#5C2626] bg-[#FDF2F2] dark:bg-[#2D1616] p-3.5 text-xs text-[#8C2D2D] dark:text-[#FCA5A5]">
              {errorMsg}
            </div>
          ) : filteredEntries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] p-6 text-center text-xs text-[#6B645B] dark:text-[#8E9BB0]">
              هیچ پلتفرمی با ترکیب فیلتر و عبارت فعلی یافت نشد.
              <button
                type="button"
                onClick={resetAllFilters}
                className="mr-2 font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:underline cursor-pointer"
              >
                نمایش همه ۸۱ ردیف
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[#E2DDD3] dark:border-[#263142]">
              <div className="max-h-[420px] overflow-y-auto">
                <table className="w-full border-collapse text-right text-xs">
                  <thead className="sticky top-0 z-10 border-b border-[#E2DDD3] dark:border-[#263142] bg-[#F7F4EE] dark:bg-[#1C2532] text-[#1E3A5F] dark:text-[#7EB3F5]">
                    <tr>
                      <th className="px-3 py-2.5 font-bold whitespace-nowrap">پلتفرم ECU / TCU</th>
                      <th className="px-3 py-2.5 font-bold">خودروها و موتورها</th>
                      <th className="px-3 py-2.5 font-bold whitespace-nowrap">دوره · دسته</th>
                      <th className="px-3 py-2.5 font-bold">پروتکل رید/رایت</th>
                      <th className="px-3 py-2.5 font-bold whitespace-nowrap">سطح ریسک</th>
                      <th className="px-3 py-2.5 font-bold whitespace-nowrap text-center">پرش مستقیم</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE4] dark:divide-[#263142]">
                    {filteredEntries.map((entry) => {
                      const isSelected = selectedEntry?.id === entry.id;
                      return (
                        <tr
                          key={entry.id}
                          onClick={() =>
                            setSelectedEntryId((prev) => (prev === entry.id ? null : entry.id))
                          }
                          data-testid={`ecu-matrix-row-${entry.id}`}
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-[#EEF3F8] dark:bg-[#1A293D]'
                              : 'bg-white dark:bg-[#161D27] hover:bg-[#FAF9F6] dark:hover:bg-[#1A2230]'
                          }`}
                        >
                          <td className="px-3 py-2.5 align-top">
                            <p className="font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                              {entry.ecuModel}
                            </p>
                            {entry.hwSwCodes.length > 0 && (
                              <p
                                className="mt-0.5 font-mono text-[10.5px] text-[#1E3A5F] dark:text-[#7EB3F5]"
                                dir="ltr"
                              >
                                {entry.hwSwCodes.slice(0, 3).join(' · ')}
                              </p>
                            )}
                          </td>
                          <td className="px-3 py-2.5 align-top leading-5 text-[#292524] dark:text-[#DCE3EE]">
                            <p>{entry.vehiclesClean}</p>
                            {entry.disambiguationNote && (
                              <p className="mt-0.5 text-[10.5px] text-[#854D0E] dark:text-[#FCD34D]">
                                شفاف‌سازی:{' '}
                                {entry.disambiguationNote.replace(/^شفاف‌سازی\s*[:：]?\s*/, '')}
                              </p>
                            )}
                          </td>
                          <td className="px-3 py-2.5 align-top whitespace-nowrap text-[11px] text-[#5A544C] dark:text-[#A8B3C5] tabular-nums">
                            <p className="font-semibold text-[#1A1816] dark:text-[#E8ECF2]">
                              {entry.era}
                            </p>
                            <p>{CATEGORY_LABEL_FA[entry.category]} · درس {entry.lessonNumber}</p>
                          </td>
                          <td className="px-3 py-2.5 align-top leading-5 text-[#3E3934] dark:text-[#CBD5E1]">
                            {entry.protocolRaw}
                          </td>
                          <td className="px-3 py-2.5 align-top whitespace-nowrap">
                            <span className={`text-[11.5px] ${RISK_TEXT_CLASS[entry.riskLevel]}`}>
                              {RISK_LABEL_FA[entry.riskLevel]}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 align-top text-center">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onJumpToEntry(
                                  entry.targetVolumeId,
                                  entry.targetChapterId,
                                  entry.canonicalAnchorId
                                );
                              }}
                              className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#1E3A5F]/25 dark:border-[#7EB3F5]/30 bg-[#F3F6FA] dark:bg-[#152030] px-2.5 py-1 text-[11px] font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#E7EEF7] dark:hover:bg-[#1F314A] cursor-pointer"
                            >
                              <span>درس {entry.lessonNumber}</span>
                              <ArrowUpRight className="h-3 w-3" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Relational Detail Card when a row is clicked */}
          {selectedEntry && (
            <div
              data-testid="ecu-matrix-detail-card"
              className="rounded-xl border border-[#D6E0EC] dark:border-[#2A3F5C] bg-[#F8FAFD] dark:bg-[#131C28] p-4 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E2E8F0] dark:border-[#263142] pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
                      {selectedEntry.ecuModel}
                    </span>
                    {selectedEntry.ecuModelNote && (
                      <span className="text-[#5A544C] dark:text-[#A8B3C5]">
                        ({selectedEntry.ecuModelNote})
                      </span>
                    )}
                    <span className="font-mono text-[10.5px] text-[#6B645B] dark:text-[#8E9BB0]" dir="ltr">
                      {selectedEntry.canonicalAnchorId}
                    </span>
                  </div>
                  <p className="mt-1 text-[11.5px] text-[#5A544C] dark:text-[#A8B3C5]">
                    {selectedEntry.lessonTitle} · دوره {selectedEntry.era} · سطح ریسک: {selectedEntry.riskRaw}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onJumpToEntry(
                        selectedEntry.targetVolumeId,
                        selectedEntry.targetChapterId,
                        selectedEntry.canonicalAnchorId
                      )
                    }
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#1E3A5F] dark:bg-[#2B5B9E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#162C49] dark:hover:bg-[#356CB8] cursor-pointer"
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    پرش مستقیم به ردیف جدول در درس {selectedEntry.lessonNumber}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedEntryId(null)}
                    aria-label="بستن کارت جزئیات"
                    className="rounded-lg p-1.5 text-[#6B645B] hover:bg-[#E7EEF7] dark:hover:bg-[#1F314A] cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 text-xs leading-6">
                <div className="space-y-1.5">
                  <p className="text-[#292524] dark:text-[#DCE3EE]">
                    <strong className="font-bold text-[#1A1816] dark:text-[#E8ECF2]">خودروها و موتورها: </strong>
                    {selectedEntry.vehiclesClean}
                  </p>
                  <p className="text-[#292524] dark:text-[#DCE3EE]">
                    <strong className="font-bold text-[#1A1816] dark:text-[#E8ECF2]">روش شناسایی کلیدی: </strong>
                    {selectedEntry.identificationMethod}
                  </p>
                  <p className="text-[#292524] dark:text-[#DCE3EE]">
                    <strong className="font-bold text-[#1A1816] dark:text-[#E8ECF2]">پروتکل رید/رایت: </strong>
                    {selectedEntry.protocolRaw}
                  </p>
                </div>

                <div className="space-y-2">
                  {selectedEntry.hwSwCodes.length > 0 && (
                    <p className="text-[#292524] dark:text-[#DCE3EE]">
                      <strong className="font-bold text-[#1A1816] dark:text-[#E8ECF2]">کدهای HW/SW مرتبط: </strong>
                      <span className="font-mono text-[11px] text-[#1E3A5F] dark:text-[#7EB3F5]" dir="ltr">
                        {selectedEntry.hwSwCodes.join(' · ')}
                      </span>
                    </p>
                  )}
                  {selectedEntry.mcuTags.length > 0 && (
                    <p className="text-[#292524] dark:text-[#DCE3EE]">
                      <strong className="font-bold text-[#1A1816] dark:text-[#E8ECF2]">میکروکنترلر / حافظه: </strong>
                      <span className="font-mono text-[11px] text-[#5A544C] dark:text-[#A8B3C5]" dir="ltr">
                        {selectedEntry.mcuTags.join(' · ')}
                      </span>
                    </p>
                  )}
                  {selectedEntry.disambiguationNote && (
                    <div className="rounded-lg border border-[#E7D8B6] dark:border-[#5C4418] bg-[#FCF7EA] dark:bg-[#2A2010] px-3 py-2 text-[11.5px] text-[#78350F] dark:text-[#FCD34D]">
                      <strong>شفاف‌سازی بازار ایران:</strong>{' '}
                      {selectedEntry.disambiguationNote.replace(/^شفاف‌سازی\s*[:：]?\s*/, '')}
                    </div>
                  )}
                  <div className="rounded-lg border border-[#EBCAC4] dark:border-[#5C2626] bg-[#FDF5F3] dark:bg-[#231416] px-3 py-2 text-[11.5px] text-[#7C2D12] dark:text-[#FCA5A5]">
                    <span className="inline-flex items-center gap-1 font-bold">
                      <ShieldAlert className="h-3.5 w-3.5" />
                      قلق طلایی و خط قرمز کارگاهی:
                    </span>{' '}
                    {selectedEntry.goldenTip}
                  </div>
                </div>
              </div>

              {/* Relational Cross-References (Vol 10 Remap / Paired ECU-TCU) */}
              {selectedEntry.relatedCrossRefs.length > 0 && (
                <div className="border-t border-[#E2E8F0] dark:border-[#263142] pt-3">
                  <p className="mb-2 text-[11px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                    ارجاعات متقابل زنده (جلد ۱۰ ریمپ و جفت ECU/TCU مرتبط):
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {selectedEntry.relatedCrossRefs.map((xref) => (
                      <button
                        key={xref.targetChapterId}
                        type="button"
                        onClick={() =>
                          onJumpToEntry(xref.targetVolumeId, xref.targetChapterId, xref.targetAnchorId)
                        }
                        title={xref.relationFa}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#1E3A5F]/20 dark:border-[#7EB3F5]/25 bg-white dark:bg-[#161D27] px-2.5 py-1 text-[11px] font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#E7EEF7] dark:hover:bg-[#1F314A] cursor-pointer"
                      >
                        <span>↗ {xref.labelFa}</span>
                        <ArrowUpRight className="h-3 w-3" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
