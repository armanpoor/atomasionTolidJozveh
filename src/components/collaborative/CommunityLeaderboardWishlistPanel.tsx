import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Loader2,
  Plus,
  Search,
  SlidersHorizontal,
  Target,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import type { ApiClient } from '../../lib/apiClient';
import type {
  KnowledgeWishlistItem,
  LeaderboardEntry,
} from '../../lib/collaboration/platformTypes';
import {
  countWishlistActiveFilters,
  filterWishlistItems,
  type WishlistStatusFilter,
} from './secondaryPanelsLogic';

interface Props {
  apiClient: ApiClient;
  isOwner: boolean;
  onFulfillBounty: (item: KnowledgeWishlistItem) => void;
  refreshSignal: number;
}

export const CommunityLeaderboardWishlistPanel: React.FC<Props> = ({
  apiClient,
  isOwner,
  onFulfillBounty,
  refreshSignal,
}) => {
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [totalScoreDistributed, setTotalScoreDistributed] = useState(0);
  const [wishlist, setWishlist] = useState<KnowledgeWishlistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // New Wishlist Form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newDomain, setNewDomain] = useState('remap_tuning');
  const [newVehicle, setNewVehicle] = useState('');
  const [newEcu, setNewEcu] = useState('');
  const [newFormat, setNewFormat] = useState('kp');
  const [newBonus, setNewBonus] = useState(70);
  const [savingWish, setSavingWish] = useState(false);

  // Wishlist Filters
  const [wishQuery, setWishQuery] = useState('');
  const [wishStatusFilter, setWishStatusFilter] = useState<WishlistStatusFilter>('all');
  const [wishFormatFilter, setWishFormatFilter] = useState('all');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const activeFiltersCount = useMemo(
    () =>
      countWishlistActiveFilters({
        statusFilter: wishStatusFilter,
        formatFilter: wishFormatFilter,
        query: wishQuery,
      }),
    [wishStatusFilter, wishFormatFilter, wishQuery]
  );

  const filteredWishlist = useMemo(
    () =>
      filterWishlistItems(wishlist, {
        statusFilter: wishStatusFilter,
        formatFilter: wishFormatFilter,
        query: wishQuery,
      }),
    [wishlist, wishStatusFilter, wishFormatFilter, wishQuery]
  );

  const loadAll = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [lbRes, wlRes] = await Promise.all([
        apiClient.getCollabLeaderboard(),
        apiClient.getCollabWishlist(),
      ]);
      setLeaderboard(lbRes.leaderboard);
      setTotalScoreDistributed(lbRes.totalScoreDistributed);
      setWishlist(wlRes.items);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در دریافت جدول امتیازات و نیازها.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshSignal]);

  const handleAddWishlist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newTitle.trim().length < 4) return;
    setSavingWish(true);
    try {
      const res = await apiClient.createCollabWishlistItem({
        title: newTitle.trim(),
        description: newDesc.trim(),
        domainId: newDomain,
        vehicleModel: newVehicle.trim() || undefined,
        ecuModel: newEcu.trim() || undefined,
        wantedFormat: newFormat,
        bonusScore: newBonus,
      });
      setWishlist((prev) => [res.item, ...prev]);
      setNewTitle('');
      setNewDesc('');
      setNewVehicle('');
      setNewEcu('');
      setShowAddForm(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در ثبت نیاز جدید.');
    } finally {
      setSavingWish(false);
    }
  };

  const handleDeleteWishlist = async (id: string) => {
    try {
      await apiClient.deleteCollabWishlistItem(id);
      setWishlist((prev) => prev.filter((i) => i.id !== id));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در حذف مورد.');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-12 text-sm text-[#5A544C] dark:text-[#A8B3C5]">
        <Loader2 className="ml-2 h-5 w-5 animate-spin text-[#1E3A5F] dark:text-[#7EB3F5]" />
        در حال بارگذاری جدول امتیازات تیم و لیست نیازهای دیتابیس...
      </div>
    );
  }

  return (
    <div className="space-y-6" dir="rtl">
      {errorMsg && (
        <div className="rounded-xl border border-[#E6B8B8] dark:border-[#5C2626] bg-[#FDF2F2] dark:bg-[#2D1616] p-4 text-xs text-[#8C2D2D] dark:text-[#FCA5A5]">
          {errorMsg}
        </div>
      )}

      {/* 1. Knowledge Wishlist / Bounties */}
      <section className="rounded-2xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEAE0] dark:border-[#222D3D] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FDF4E2] dark:bg-[#2A2010] text-[#9B6F12] dark:text-[#FBBF24]">
              <Target className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                لیست نیازهای دیتابیس و پاداش مشارکت (Knowledge Wishlist)
              </h2>
              <p className="text-xs text-[#6B645B] dark:text-[#8E9BB0]">
                مدل‌های ECU، فایل‌های .ols / .kp و سرفصل‌هایی که تکمیل آن‌ها امتیاز تشویقی ویژه دارد
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#1E3A5F] dark:bg-[#2B5B9E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#162C49] dark:hover:bg-[#356CB8]"
          >
            <Plus className="h-3.5 w-3.5" />
            {showAddForm ? 'بستن فرم' : 'ثبت نیاز جدید'}
          </button>
        </div>

        {showAddForm && (
          <form
            onSubmit={handleAddWishlist}
            className="mb-5 grid grid-cols-1 gap-3 rounded-xl border border-[#DFD7C8] bg-[#FAF9F6] dark:bg-[#0D1117] p-4 md:grid-cols-2"
          >
            <div className="md:col-span-2">
              <label
                htmlFor="wishlist-title"
                className="mb-1 block text-xs font-semibold text-[#3E3934] dark:text-[#CBD5E1]"
              >
                عنوان نیاز دیتابیس
              </label>
              <input
                id="wishlist-title"
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="مثلاً: فایل .kp کامل برای Bosch MED17.4.4 پژو ۲۰۰۸"
                className="w-full rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-3 py-2 text-xs text-[#1A1816] dark:text-[#E8ECF2]"
              />
            </div>

            <div>
              <label
                htmlFor="wishlist-vehicle"
                className="mb-1 block text-xs font-semibold text-[#3E3934] dark:text-[#CBD5E1]"
              >
                مدل خودرو
              </label>
              <input
                id="wishlist-vehicle"
                type="text"
                value={newVehicle}
                onChange={(e) => setNewVehicle(e.target.value)}
                placeholder="مثلاً: Peugeot 2008 / دنا پلاس"
                className="w-full rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-3 py-2 text-xs text-[#1A1816] dark:text-[#E8ECF2]"
              />
            </div>

            <div>
              <label
                htmlFor="wishlist-ecu"
                className="mb-1 block text-xs font-semibold text-[#3E3934] dark:text-[#CBD5E1]"
              >
                مدل ECU
              </label>
              <input
                id="wishlist-ecu"
                type="text"
                value={newEcu}
                onChange={(e) => setNewEcu(e.target.value)}
                placeholder="مثلاً: Bosch MED17.4.4"
                className="w-full rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-3 py-2 text-xs text-[#1A1816] dark:text-[#E8ECF2]"
              />
            </div>

            <div>
              <label
                htmlFor="wishlist-domain"
                className="mb-1 block text-xs font-semibold text-[#3E3934] dark:text-[#CBD5E1]"
              >
                حوزه مرجع
              </label>
              <select
                id="wishlist-domain"
                value={newDomain}
                onChange={(e) => setNewDomain(e.target.value)}
                className="w-full rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-3 py-2 text-xs text-[#1A1816] dark:text-[#E8ECF2]"
              >
                <option value="remap_tuning">ریمپ پیشرفته و WinOLS (جلد ۵)</option>
                <option value="ecu_cybersecurity">ساختار سخت‌افزاری ECU (جلد ۴)</option>
                <option value="electrical_networks">برق و مالتی‌پلکس (جلد ۲)</option>
                <option value="diagnostics_obd">دیاگ و DTC (جلد ۳)</option>
                <option value="engine_mechanics">مکانیک و تنظیم موتور (جلد ۱)</option>
                <option value="hybrid_ev">گیربکس و هیبرید/برقی (جلد ۶)</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="wishlist-format"
                  className="mb-1 block text-xs font-semibold text-[#3E3934] dark:text-[#CBD5E1]"
                >
                  فرمت مطلوب
                </label>
                <select
                  id="wishlist-format"
                  value={newFormat}
                  onChange={(e) => setNewFormat(e.target.value)}
                  className="w-full rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-3 py-2 text-xs text-[#1A1816] dark:text-[#E8ECF2]"
                >
                  <option value="ols">.ols</option>
                  <option value="kp">.kp</option>
                  <option value="pdf">PDF</option>
                  <option value="audio">صوتی</option>
                  <option value="any">هر فرمتی</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="wishlist-bonus"
                  className="mb-1 block text-xs font-semibold text-[#3E3934] dark:text-[#CBD5E1]"
                >
                  امتیاز پاداش
                </label>
                <input
                  id="wishlist-bonus"
                  type="number"
                  min={10}
                  max={200}
                  value={newBonus}
                  onChange={(e) => setNewBonus(Number(e.target.value) || 60)}
                  className="w-full rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-3 py-2 text-xs text-[#1A1816] dark:text-[#E8ECF2] tabular-nums"
                />
              </div>
            </div>

            <div className="md:col-span-2">
              <label
                htmlFor="wishlist-description"
                className="mb-1 block text-xs font-semibold text-[#3E3934] dark:text-[#CBD5E1]"
              >
                توضیحات
              </label>
              <textarea
                id="wishlist-description"
                rows={2}
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="جزییات جداول یا سرفصل‌های مورد نیاز..."
                className="w-full rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] p-2.5 text-xs text-[#1A1816] dark:text-[#E8ECF2]"
              />
            </div>

            <div className="flex justify-end md:col-span-2">
              <button
                type="submit"
                disabled={savingWish}
                className="rounded-xl bg-[#1E3A5F] dark:bg-[#2B5B9E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#162C49] dark:hover:bg-[#356CB8] disabled:opacity-60"
              >
                {savingWish ? 'در حال ثبت...' : 'ذخیره در لیست نیازها'}
              </button>
            </div>
          </form>
        )}

        {/* Wishlist Search & Mobile-Collapsible Filters */}
        {wishlist.length > 0 && (
          <div className="mb-4 space-y-2.5">
            <div className="flex items-center gap-2">
              <div className="relative flex-1 min-w-0">
                <Search className="pointer-events-none absolute right-3 top-2.5 h-3.5 w-3.5 text-[#8C8375] dark:text-[#8E9BB0]" />
                <input
                  type="text"
                  value={wishQuery}
                  onChange={(e) => setWishQuery(e.target.value)}
                  placeholder="جستجو در نیازها (ECU، خودرو، فرمت)..."
                  aria-label="جستجو در لیست نیازهای دیتابیس"
                  className="w-full rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] py-1.5 pl-3 pr-8 text-xs text-[#1A1816] dark:text-[#E8ECF2] focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:outline-none"
                />
              </div>

              <button
                type="button"
                data-testid="wishlist-mobile-filters-toggle"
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
              className={`${mobileFiltersOpen ? 'flex' : 'hidden'} sm:flex flex-wrap items-center gap-2`}
            >
              <select
                value={wishStatusFilter}
                onChange={(e) => setWishStatusFilter(e.target.value as WishlistStatusFilter)}
                aria-label="فیلتر وضعیت نیاز"
                className="rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-1.5 text-xs text-[#1A1816] dark:text-[#E8ECF2]"
              >
                <option value="all">همه وضعیت‌ها ({wishlist.length})</option>
                <option value="open">فقط نیازهای باز</option>
                <option value="fulfilled">تکمیل‌شده</option>
              </select>

              <select
                value={wishFormatFilter}
                onChange={(e) => setWishFormatFilter(e.target.value)}
                aria-label="فیلتر فرمت مطلوب"
                className="rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-1.5 text-xs text-[#1A1816] dark:text-[#E8ECF2]"
              >
                <option value="all">همه فرمت‌ها</option>
                <option value="ols">.ols</option>
                <option value="kp">.kp</option>
                <option value="pdf">PDF</option>
                <option value="audio">صوتی</option>
              </select>

              {activeFiltersCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setWishStatusFilter('all');
                    setWishFormatFilter('all');
                    setWishQuery('');
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#9A3412] dark:text-[#FCA5A5] hover:underline cursor-pointer"
                >
                  <X className="h-3 w-3" />
                  <span>پاک کردن فیلترها</span>
                </button>
              )}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {filteredWishlist.map((item) => {
            const isOpen = item.status === 'open';
            return (
              <div
                key={item.id}
                className={`flex flex-col justify-between rounded-xl border p-4 ${
                  isOpen
                    ? 'border-[#E2DDD3] dark:border-[#263142] bg-[#FCFBF8] dark:bg-[#131922]'
                    : 'border-[#CFE3D6] bg-[#F4FAF6] dark:bg-[#112A1E]'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#1A1816] dark:text-[#E8ECF2]">{item.title}</h3>
                    <span
                      className="shrink-0 text-xs font-extrabold text-[#9B6F12] dark:text-[#FBBF24] tabular-nums"
                      dir="ltr"
                    >
                      +{item.bonusScore}
                    </span>
                  </div>
                  <p className="text-xs leading-6 text-[#5A544C] dark:text-[#A8B3C5]">{item.description}</p>
                  <p className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
                    {[
                      item.vehicleModel ? `خودرو: ${item.vehicleModel}` : '',
                      item.ecuModel ? `ECU: ${item.ecuModel}` : '',
                      `فرمت: ${item.wantedFormat.toUpperCase()}`,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#EFEAE0] dark:border-[#222D3D] pt-3">
                  {isOpen ? (
                    <button
                      type="button"
                      onClick={() => onFulfillBounty(item)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] dark:bg-[#2B5B9E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#162C49] dark:hover:bg-[#356CB8]"
                    >
                      <Award className="h-3.5 w-3.5" />
                      مشارکت برای این نیاز
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1F6B43] dark:text-[#6EE7B7]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      تکمیل شد ({item.fulfilledByEmail})
                    </span>
                  )}

                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteWishlist(item.id)}
                      className="rounded-lg p-1.5 text-[#8C2D2D] dark:text-[#FCA5A5] hover:bg-[#FCECEC] dark:hover:bg-[#3A1C1C]"
                      aria-label="حذف نیاز"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 2. Team Leaderboard & Specialty Badges */}
      <section className="rounded-2xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEAE0] dark:border-[#222D3D] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1E3A5F]/10 dark:bg-[#7EB3F5]/15 text-[#1E3A5F] dark:text-[#7EB3F5]">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                جدول امتیازات تیم و نشان‌های تخصصی (Leaderboard)
              </h2>
              <p className="text-xs text-[#6B645B] dark:text-[#8E9BB0] tabular-nums">
                مجموع امتیاز توزیع‌شده در تیم: {totalScoreDistributed.toLocaleString('fa-IR')} امتیاز
              </p>
            </div>
          </div>
        </div>

        {leaderboard.length === 0 ? (
          <p className="py-6 text-center text-sm text-[#6B645B] dark:text-[#8E9BB0]">
            هنوز امتیازی در جدول ثبت نشده است. با اولین مشارکت علمی، نام شما در صدر جدول ثبت می‌شود.
          </p>
        ) : (
          <div className="overflow-x-auto mobile-responsive-table-container touch-pan-x">
            <table className="w-full text-right text-xs">
              <thead className="border-b border-[#EAE4D9] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] text-[#5A544C] dark:text-[#A8B3C5]">
                <tr>
                  <th className="px-4 py-3 font-semibold">رتبه</th>
                  <th className="px-4 py-3 font-semibold">عضو تیم</th>
                  <th className="px-4 py-3 font-semibold">نشان تخصصی</th>
                  <th className="px-4 py-3 font-semibold">تعداد ارسال</th>
                  <th className="px-4 py-3 font-semibold">فایل WinOLS</th>
                  <th className="px-4 py-3 font-semibold">میانگین محتوای جدید</th>
                  <th className="px-4 py-3 font-semibold">مجموع امتیاز</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1ECE1] dark:divide-[#222D3D]">
                {leaderboard.map((row) => (
                  <tr key={row.uploaderKey} className="hover:bg-[#FCFBF8] dark:hover:bg-[#232E3E]">
                    <td className="px-4 py-3 font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5] tabular-nums">
                      #{row.rank}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-[#1A1816] dark:text-[#E8ECF2]">{row.displayName}</p>
                      <p className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">
                        {row.uploaderType === 'email' ? row.email : 'کاربر مهمان'}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#1E3A5F] dark:text-[#7EB3F5]">
                      {row.specialtyBadgeFa}
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      {row.acceptedCount} از {row.contributionsCount}
                    </td>
                    <td className="px-4 py-3 tabular-nums">{row.winolsCount}</td>
                    <td className="px-4 py-3 font-semibold text-[#1F6B43] dark:text-[#6EE7B7] tabular-nums">
                      {row.avgNewPercent}%
                    </td>
                    <td className="px-4 py-3 text-sm font-extrabold text-[#1E3A5F] dark:text-[#7EB3F5] tabular-nums">
                      {row.totalScore.toLocaleString('fa-IR')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
