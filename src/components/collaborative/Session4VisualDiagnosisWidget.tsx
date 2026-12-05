import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpLeft,
  CheckCircle2,
  Eye,
  Filter,
  RotateCcw,
  Search,
} from 'lucide-react';
import { toPersianDigits } from '../../lib/formatParsers';
import {
  VISUAL_DIAGNOSIS_MATRIX_ROWS,
  type VisualCoilFilter,
  type VisualDiagnosisMatrixRow,
  type VisualNetworkFilter,
  type VisualSocketFilter,
  type VisualThrottleFilter,
} from '../../lib/masterEncyclopedia/notebook6ChatsSession4Shared';

interface Props {
  onJumpToChapterAnchor?: (volumeId: string, chapterId: string, anchorId: string) => void;
  onJumpToLocalAnchor?: (anchorId: string) => void;
  className?: string;
}

const COIL_OPTIONS: Array<{ value: VisualCoilFilter; labelFa: string }> = [
  { value: 'all', labelFa: 'همه کوئل‌ها' },
  { value: 'square_cross', labelFa: 'دوبل مربعی (متقاطع)' },
  { value: 'linear_parallel', labelFa: 'دوبل خطی (موازی)' },
  { value: 'integrated_pencil_4boot', labelFa: 'یکپارچه ۴ رابط (TU5P/MAW)' },
  { value: 'individual_pencil', labelFa: '۴ مدادی منفصل (EF7/ME17)' },
];

const THROTTLE_OPTIONS: Array<{ value: VisualThrottleFilter; labelFa: string }> = [
  { value: 'all', labelFa: 'همه دریچه‌ها' },
  { value: 'cable', labelFa: 'سیمی + استپر' },
  { value: 'electric_plastic', labelFa: 'برقی پلیمری (MAIFU)' },
  { value: 'electric_metal', labelFa: 'برقی تمام فلزی آلومینیومی' },
];

const SOCKET_OPTIONS: Array<{ value: VisualSocketFilter; labelFa: string }> = [
  { value: 'all', labelFa: 'همه سوکت‌ها' },
  { value: 'single_socket', labelFa: 'تک‌سوکت (SL96 / MAW)' },
  { value: 'dual_with_blind', labelFa: 'دو سوکت / یک سوکت مسدود کور' },
  { value: 'triple_socket', labelFa: 'سه سوکت ۱۱۲ پین (S2000)' },
];

const NETWORK_OPTIONS: Array<{ value: VisualNetworkFilter; labelFa: string }> = [
  { value: 'all', labelFa: 'همه شبکه‌ها' },
  { value: 'analog', labelFa: 'آنالوگ / K-Line' },
  { value: 'van', labelFa: 'پروتکل VAN (بدون CAN)' },
  { value: 'can', labelFa: 'شبکه CAN' },
  { value: 'ecomax', labelFa: 'اکوماکس (CBM/SBCM)' },
];

export const Session4VisualDiagnosisWidget: React.FC<Props> = ({
  onJumpToChapterAnchor,
  onJumpToLocalAnchor,
  className = '',
}) => {
  const [coilFilter, setCoilFilter] = useState<VisualCoilFilter>('all');
  const [throttleFilter, setThrottleFilter] = useState<VisualThrottleFilter>('all');
  const [socketFilter, setSocketFilter] = useState<VisualSocketFilter>('all');
  const [networkFilter, setNetworkFilter] = useState<VisualNetworkFilter>('all');
  const [onlyMyths, setOnlyMyths] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return VISUAL_DIAGNOSIS_MATRIX_ROWS.filter((row) => {
      if (coilFilter !== 'all' && row.coilType !== coilFilter) return false;
      if (throttleFilter !== 'all' && row.throttleType !== throttleFilter) return false;
      if (socketFilter !== 'all' && row.socketPattern !== socketFilter) return false;
      if (networkFilter !== 'all' && row.networkType !== networkFilter) return false;
      if (onlyMyths && !row.mythCorrectionFa) return false;
      if (q) {
        const hay = `${row.ecuPlatform} ${row.vehiclesFa} ${row.coilLabelFa} ${row.throttleLabelFa} ${row.socketLabelFa} ${row.networkLabelFa} ${row.confirmedIndicatorFa} ${row.mythCorrectionFa || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [coilFilter, throttleFilter, socketFilter, networkFilter, onlyMyths, searchQuery]);

  const hasActiveFilters =
    coilFilter !== 'all' ||
    throttleFilter !== 'all' ||
    socketFilter !== 'all' ||
    networkFilter !== 'all' ||
    onlyMyths ||
    searchQuery.trim().length > 0;

  const resetFilters = () => {
    setCoilFilter('all');
    setThrottleFilter('all');
    setSocketFilter('all');
    setNetworkFilter('all');
    setOnlyMyths(false);
    setSearchQuery('');
  };

  const handleRowJump = (row: VisualDiagnosisMatrixRow) => {
    if (onJumpToChapterAnchor) {
      onJumpToChapterAnchor(row.targetVolumeId, row.targetChapterId, row.anchorId);
    } else if (onJumpToLocalAnchor) {
      onJumpToLocalAnchor(row.anchorId);
    }
  };

  return (
    <section
      dir="rtl"
      data-testid="s4-visual-diagnosis-widget"
      className={`rounded-2xl border border-[#D8D1C4] dark:border-[#263142] bg-[#FAF8F5] dark:bg-[#0F141C] p-4 sm:p-5 ${className}`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EAE4D9] dark:border-[#222D3D] pb-3.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white">
              <Eye className="h-4 w-4" />
            </span>
            <h4 className="text-sm font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
              ماتریس تعاملی تشخیص چشمی تحت کاپوت و تصحیح ۵ باور غلط بازار
            </h4>
          </div>
          <p className="text-xs text-[#57534E] dark:text-[#A8B3C5]">
            انتخاب سریع بر اساس هندسه کوئل، جنس دریچه گاز، الگوی سوکت (مسدود/سه سوکت) و پروتکل شبکه (VAN/CAN/اکوماکس)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="s4-visual-myths-toggle"
            onClick={() => setOnlyMyths((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition cursor-pointer ${
              onlyMyths
                ? 'border-[#B45309] bg-[#FEF3C7] dark:bg-[#3A2D10] text-[#92400E] dark:text-[#FCD34D]'
                : 'border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] text-[#3E3934] dark:text-[#CBD5E1] hover:bg-[#F3EFE6] dark:hover:bg-[#1E293B]'
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>فقط موارد دارای تصحیح خطای بازار</span>
          </button>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-2.5 py-1.5 text-[11px] font-semibold text-[#57534E] dark:text-[#CBD5E1] hover:bg-[#EFEAE0] dark:hover:bg-[#232E3E] cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              <span>بازنشانی</span>
            </button>
          )}
        </div>
      </div>

      {/* 4 Filter Controls + Search */}
      <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative">
          <Search className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8C8375] dark:text-[#7D8A9E]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="جستجو (مثلاً MAW، TU5P، ME17)..."
            aria-label="جستجو در ماتریس تشخیص چشمی"
            className="w-full rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] py-1.5 pr-8 pl-2.5 text-xs text-[#1A1816] dark:text-[#E8ECF2] focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:outline-none"
          />
        </div>

        <label className="flex flex-col gap-1 text-[10.5px] font-bold text-[#6B645B] dark:text-[#8E9BB0]">
          <span className="inline-flex items-center gap-1">
            <Filter className="h-3 w-3" />
            هندسه کوئل
          </span>
          <select
            value={coilFilter}
            onChange={(e) => setCoilFilter(e.target.value as VisualCoilFilter)}
            className="rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-2 py-1.5 text-xs font-medium text-[#1A1816] dark:text-[#E8ECF2] focus:border-[#1E3A5F] focus:outline-none"
          >
            {COIL_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.labelFa}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-[10.5px] font-bold text-[#6B645B] dark:text-[#8E9BB0]">
          <span>نوع و جنس دریچه گاز</span>
          <select
            value={throttleFilter}
            onChange={(e) => setThrottleFilter(e.target.value as VisualThrottleFilter)}
            className="rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-2 py-1.5 text-xs font-medium text-[#1A1816] dark:text-[#E8ECF2] focus:border-[#1E3A5F] focus:outline-none"
          >
            {THROTTLE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.labelFa}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-[10.5px] font-bold text-[#6B645B] dark:text-[#8E9BB0]">
          <span>الگوی کانکتور و سوکت</span>
          <select
            value={socketFilter}
            onChange={(e) => setSocketFilter(e.target.value as VisualSocketFilter)}
            className="rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-2 py-1.5 text-xs font-medium text-[#1A1816] dark:text-[#E8ECF2] focus:border-[#1E3A5F] focus:outline-none"
          >
            {SOCKET_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.labelFa}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-[10.5px] font-bold text-[#6B645B] dark:text-[#8E9BB0]">
          <span>بستر شبکه و ارتباط</span>
          <select
            value={networkFilter}
            onChange={(e) => setNetworkFilter(e.target.value as VisualNetworkFilter)}
            className="rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-2 py-1.5 text-xs font-medium text-[#1A1816] dark:text-[#E8ECF2] focus:border-[#1E3A5F] focus:outline-none"
          >
            {NETWORK_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.labelFa}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Results Count */}
      <div className="mt-3 flex items-center justify-between text-[11px] text-[#6B645B] dark:text-[#8E9BB0] tabular-nums">
        <span>
          نتیجه تطبیق بصری: <strong className="text-[#1A1816] dark:text-[#E8ECF2]">{toPersianDigits(filteredRows.length)}</strong> از{' '}
          {toPersianDigits(VISUAL_DIAGNOSIS_MATRIX_ROWS.length)} پلتفرم مرجع
        </span>
        <span>منبع: چت ۲ آرشیو تخصصی سشن ۴</span>
      </div>

      {/* Matrix Result Cards */}
      {filteredRows.length === 0 ? (
        <div className="mt-3 rounded-xl border border-dashed border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] p-5 text-center text-xs text-[#6B645B] dark:text-[#8E9BB0]">
          ترکیب فیلتر انتخاب‌شده با هیچ پلتفرم معتبری در کاتالوگ مطابقت ندارد؛ لطفاً یکی از فیلترها را بازنشانی کنید.
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
          {filteredRows.map((row) => (
            <article
              key={row.id}
              data-testid={`s4-visual-row-${row.id}`}
              className="flex flex-col justify-between rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-3.5 space-y-2.5"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2 border-b border-[#EFEAE0] dark:border-[#222D3D] pb-2">
                  <div>
                    <h5 className="text-xs font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5]">
                      {row.ecuPlatform}
                    </h5>
                    <p className="mt-0.5 text-[11px] text-[#57534E] dark:text-[#A8B3C5]">
                      {row.vehiclesFa}
                    </p>
                  </div>
                  {(onJumpToChapterAnchor || onJumpToLocalAnchor) && (
                    <button
                      type="button"
                      onClick={() => handleRowJump(row)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-2 py-1 text-[10.5px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#EFEAE0] dark:hover:bg-[#1F2D40] cursor-pointer"
                    >
                      <span>بند مرجع</span>
                      <ArrowUpLeft className="h-3 w-3" />
                    </button>
                  )}
                </div>

                <dl className="grid grid-cols-1 gap-1.5 text-[11px] sm:grid-cols-2">
                  <div className="rounded-lg bg-[#FAF9F6] dark:bg-[#111720] px-2.5 py-1.5">
                    <dt className="text-[10px] font-bold text-[#78716C] dark:text-[#8E9BB0]">کوئل</dt>
                    <dd className="mt-0.5 text-[#1A1816] dark:text-[#E8ECF2]">{row.coilLabelFa}</dd>
                  </div>
                  <div className="rounded-lg bg-[#FAF9F6] dark:bg-[#111720] px-2.5 py-1.5">
                    <dt className="text-[10px] font-bold text-[#78716C] dark:text-[#8E9BB0]">دریچه گاز</dt>
                    <dd className="mt-0.5 text-[#1A1816] dark:text-[#E8ECF2]">{row.throttleLabelFa}</dd>
                  </div>
                  <div className="rounded-lg bg-[#FAF9F6] dark:bg-[#111720] px-2.5 py-1.5">
                    <dt className="text-[10px] font-bold text-[#78716C] dark:text-[#8E9BB0]">الگوی سوکت</dt>
                    <dd className="mt-0.5 text-[#1A1816] dark:text-[#E8ECF2]">{row.socketLabelFa}</dd>
                  </div>
                  <div className="rounded-lg bg-[#FAF9F6] dark:bg-[#111720] px-2.5 py-1.5">
                    <dt className="text-[10px] font-bold text-[#78716C] dark:text-[#8E9BB0]">شبکه و سنسور O2</dt>
                    <dd className="mt-0.5 text-[#1A1816] dark:text-[#E8ECF2]">
                      {row.networkLabelFa} · {row.o2SocketNoteFa}
                    </dd>
                  </div>
                </dl>

                <div className="flex items-start gap-1.5 rounded-lg border border-[#D4E5D9] dark:border-[#234C36] bg-[#F4FAF6] dark:bg-[#102118] px-2.5 py-2 text-[11px] leading-5 text-[#14532D] dark:text-[#A7F3D0]">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{row.confirmedIndicatorFa}</span>
                </div>

                {row.mythCorrectionFa && (
                  <div className="flex items-start gap-1.5 rounded-lg border border-[#E7D8B6] dark:border-[#5C4418] bg-[#FCF7EA] dark:bg-[#2A2010] px-2.5 py-2 text-[11px] leading-5 text-[#78350F] dark:text-[#FCD34D]">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{row.mythCorrectionFa}</span>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
};
