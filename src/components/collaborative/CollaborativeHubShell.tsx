import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CloudUpload,
  LayoutGrid,
  Loader2,
  LogOut,
  Search,
} from 'lucide-react';
import type { ApiClient } from '../../lib/apiClient';
import type { KnowledgeWishlistItem } from '../../lib/collaboration/platformTypes';
import { ReferenceLibraryPanel } from './ReferenceLibraryPanel';
import {
  WorkspaceConfirmModal,
  type WorkspaceConfirmRequest,
} from './WorkspaceConfirmModal';

const ContributeUploadPanel = lazy(() =>
  import('./ContributeUploadPanel').then((m) => ({ default: m.ContributeUploadPanel }))
);
const DriveBrowserPanel = lazy(() =>
  import('./DriveBrowserPanel').then((m) => ({ default: m.DriveBrowserPanel }))
);
const SheetsReportPanel = lazy(() =>
  import('./SheetsReportPanel').then((m) => ({ default: m.SheetsReportPanel }))
);
const UnifiedSearchPanel = lazy(() =>
  import('./UnifiedSearchPanel').then((m) => ({ default: m.UnifiedSearchPanel }))
);
const CommunityLeaderboardWishlistPanel = lazy(() =>
  import('./CommunityLeaderboardWishlistPanel').then((m) => ({
    default: m.CommunityLeaderboardWishlistPanel,
  }))
);
const OwnerControlPanel = lazy(() =>
  import('./OwnerControlPanel').then((m) => ({ default: m.OwnerControlPanel }))
);
const SequentialVolumePipelinePanel = lazy(() =>
  import('./SequentialVolumePipelinePanel').then((m) => ({
    default: m.SequentialVolumePipelinePanel,
  }))
);
const QuickSearchCommandModal = lazy(() =>
  import('./QuickSearchCommandModal').then((m) => ({ default: m.QuickSearchCommandModal }))
);
const MoreFeaturesSheet = lazy(() =>
  import('./MoreFeaturesSheet').then((m) => ({ default: m.MoreFeaturesSheet }))
);
import {
  computeMoreMenuBadgeCount,
  DEFAULT_HUB_TAB,
  isQuickSearchShortcut,
  resolveSafeActiveTab,
  type CollabTabId,
} from './hubNavigation';
import {
  buildMobileBottomNavItems,
  computeBottomBarVisibility,
} from './mobileNavigationLogic';

export type { CollabTabId };

interface Props {
  apiClient: ApiClient;
  userDisplayName: string;
  userEmail: string | null;
  userPhotoUrl?: string | null;
  isGuest: boolean;
  workspaceAccessToken: string | null;
  workspaceError?: string | null;
  workspaceAccountEmail?: string | null;
  canManageEncyclopedia?: boolean;
  onConnectWorkspace: () => Promise<string | null>;
  onSignOut: () => void;
  onSwitchToPersonalStudio: () => void;
  onOpenAdvancedAdminModal: () => void;
  onPersonalOutputFlagChange?: (enabled: boolean) => void;
  onOpenSkillStudioModal?: () => void;
}

type BootstrapData = Awaited<ReturnType<ApiClient['getCollabBootstrap']>>;

const SECONDARY_TAB_LABELS: Partial<Record<CollabTabId, string>> = {
  pipeline: 'خط‌لوله ۵ مرحله‌ای (کل ۱۰ جلد)',
  drive: 'مرورگر Google Drive',
  sheets: 'گزارش Google Sheets',
  community: 'امتیازات و نیازهای دیتابیس',
  owner: 'پنل کنترل مالک',
};

const TabPanelFallback: React.FC = () => (
  <div className="flex min-h-[260px] items-center justify-center rounded-2xl border border-[#E2DDD3] dark:border-[#263142] bg-white/80 dark:bg-[#161D27]/80 p-8 text-xs font-medium text-[#5A544C] dark:text-[#94A3B8]">
    <Loader2 className="ml-2 h-4 w-4 animate-spin text-[#1E3A5F] dark:text-[#7EB3F5]" />
    در حال بارگذاری بخش...
  </div>
);

export const CollaborativeHubShell: React.FC<Props> = ({
  apiClient,
  userDisplayName,
  userEmail,
  userPhotoUrl = null,
  isGuest,
  workspaceAccessToken,
  workspaceError = null,
  workspaceAccountEmail = null,
  canManageEncyclopedia,
  onConnectWorkspace,
  onSignOut,
  onSwitchToPersonalStudio,
  onOpenAdvancedAdminModal,
  onPersonalOutputFlagChange,
  onOpenSkillStudioModal,
}) => {
  const [activeTab, setActiveTab] = useState<CollabTabId>(DEFAULT_HUB_TAB);
  const [bootstrap, setBootstrap] = useState<BootstrapData | null>(null);
  const [refreshSignal, setRefreshSignal] = useState(0);

  // Navigation overlays
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  // Navigation context
  const [selectedLibraryTarget, setSelectedLibraryTarget] = useState<{
    volumeId: string | null;
    chapterId: string | null;
    anchorId?: string | null;
  }>({ volumeId: null, chapterId: null, anchorId: null });
  const [activeBounty, setActiveBounty] = useState<KnowledgeWishlistItem | null>(null);
  const [submittedSearchQuery, setSubmittedSearchQuery] = useState('');

  // Reusable Google Workspace confirmation modal
  const [confirmReq, setConfirmReq] = useState<WorkspaceConfirmRequest | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const loadBootstrap = useCallback(async () => {
    try {
      const res = await apiClient.getCollabBootstrap();
      setBootstrap(res);
      onPersonalOutputFlagChange?.(res.enableUserPersonalOutput);
    } catch (err) {
      console.warn('[CollaborativeHub] Bootstrap load error:', err);
    }
  }, [apiClient, onPersonalOutputFlagChange]);

  useEffect(() => {
    void loadBootstrap();
  }, [loadBootstrap, refreshSignal]);

  // If Owner revokes access to the currently open tab, return gracefully
  useEffect(() => {
    if (!bootstrap) return;
    const safeTab = resolveSafeActiveTab(activeTab, bootstrap);
    if (safeTab !== activeTab) {
      setActiveTab(safeTab);
    }
  }, [bootstrap, activeTab]);

  // Global Ctrl/Cmd + K shortcut for Quick Search Command Modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isQuickSearchShortcut(e)) {
        e.preventDefault();
        setMoreSheetOpen(false);
        setQuickSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Mobile Bottom Bar auto-hide on scroll in reading mode
  const [isBottomBarHidden, setIsBottomBarHidden] = useState(false);
  const lastScrollYRef = useRef(0);

  useEffect(() => {
    let ticking = false;
    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          const currentY = window.scrollY || document.documentElement.scrollTop;
          setIsBottomBarHidden((prevHidden) =>
            computeBottomBarVisibility({
              currentScrollY: currentY,
              previousScrollY: lastScrollYRef.current,
              isCurrentlyHidden: prevHidden,
              threshold: 12,
            })
          );
          lastScrollYRef.current = currentY;
          ticking = false;
        });
        ticking = true;
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    setIsBottomBarHidden(false);
  }, [activeTab]);

  const triggerRefresh = useCallback(() => {
    setRefreshSignal((n) => n + 1);
  }, []);

  const handleConfirmProceed = async () => {
    if (!confirmReq) return;
    setConfirmBusy(true);
    try {
      await confirmReq.onConfirm();
    } finally {
      setConfirmBusy(false);
      setConfirmReq(null);
    }
  };

  const canAccessLibrary = bootstrap ? bootstrap.access.library : true;
  const moreBadgeCount = computeMoreMenuBadgeCount(bootstrap);
  const isSecondaryTabActive = Boolean(SECONDARY_TAB_LABELS[activeTab]);
  const displayName = userDisplayName || userEmail || (isGuest ? 'کاربر مهمان' : 'کاربر');
  const avatarInitial = displayName.trim().slice(0, 1) || 'ک';

  const mobileNavItems = buildMobileBottomNavItems({
    activeTab,
    isMoreMenuOpen: moreSheetOpen,
    canLibrary: canAccessLibrary,
    moreBadgeCount,
  });

  return (
    <div
      className="min-h-screen bg-[#FAF9F6] dark:bg-[#0D1117] text-[#1A1816] dark:text-[#E8ECF2] overflow-x-hidden"
      dir="rtl"
    >
      {/* Simplified Single-Row Desktop / Compact Mobile Workspace Header */}
      <header className="sticky top-0 z-30 border-b border-[#E2DDD3] dark:border-[#263142] bg-[#FCFBF8]/95 dark:bg-[#161D27]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1440px] w-full items-center justify-between gap-2 sm:gap-3 px-2.5 py-2 sm:px-6 sm:py-2.5">
          {/* Brand Identity (Compact) */}
          <button
            type="button"
            onClick={() => setActiveTab(canAccessLibrary ? 'library' : 'contribute')}
            className="flex items-center gap-2 min-w-0 shrink-0 text-right cursor-pointer"
          >
            <div className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white font-extrabold text-xs sm:text-sm">
              خ
            </div>
            <div className="min-w-0">
              <h1 className="truncate max-w-[125px] sm:max-w-[160px] md:max-w-[110px] lg:max-w-none text-xs sm:text-sm font-extrabold text-[#1A1816] dark:text-[#E8ECF2] whitespace-nowrap">
                مراجع تخصصی خودرو
              </h1>
              {bootstrap && (
                <p className="hidden xl:block truncate text-[11px] text-[#6B645B] dark:text-[#8E9BB0] tabular-nums">
                  {bootstrap.stats.volumesCount} جلد مرجع · {bootstrap.stats.winolsAssetsCount} فایل WinOLS
                </p>
              )}
            </div>
          </button>

          {/* Desktop / Tablet Primary Level-1 Navigation (2 Core Goals + Quick Search) */}
          <nav
            role="tablist"
            aria-label="ناوبری اصلی فضای کاری"
            className="hidden md:flex items-center gap-1.5 lg:gap-2 shrink-0"
          >
            {canAccessLibrary && (
              <button
                type="button"
                role="tab"
                data-testid="nav-tab-library"
                aria-selected={activeTab === 'library'}
                aria-current={activeTab === 'library' ? 'page' : undefined}
                onClick={() => setActiveTab('library')}
                className={`inline-flex min-h-[40px] items-center gap-1.5 lg:gap-2 whitespace-nowrap shrink-0 rounded-xl px-2.5 lg:px-4 py-2 text-[11.5px] lg:text-xs font-bold transition-colors cursor-pointer ${
                  activeTab === 'library'
                    ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white shadow-xs'
                    : 'text-[#3E3934] dark:text-[#CBD5E1] hover:bg-[#EFEAE0] dark:hover:bg-[#222D3D]'
                }`}
              >
                <BookOpen className="h-4 w-4 shrink-0" />
                <span>مطالعه مراجع</span>
              </button>
            )}

            <button
              type="button"
              role="tab"
              data-testid="nav-tab-contribute"
              aria-selected={activeTab === 'contribute'}
              aria-current={activeTab === 'contribute' ? 'page' : undefined}
              onClick={() => setActiveTab('contribute')}
              className={`inline-flex min-h-[40px] items-center gap-1.5 lg:gap-2 whitespace-nowrap shrink-0 rounded-xl border px-2.5 lg:px-3.5 py-2 text-[11.5px] lg:text-xs font-bold transition-colors cursor-pointer ${
                activeTab === 'contribute'
                  ? 'border-[#1E3A5F] dark:border-[#2B5B9E] bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white shadow-xs'
                  : 'border-[#1E3A5F]/25 dark:border-[#7EB3F5]/30 bg-[#EEF3F8] dark:bg-[#172436] text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#E1EAF4] dark:hover:bg-[#1F314A]'
              }`}
            >
              <CloudUpload className="h-4 w-4 shrink-0" />
              <span className="lg:hidden">درج و آپلود</span>
              <span className="hidden lg:inline">درج و آپلود متن جدید</span>
            </button>

            <button
              type="button"
              data-testid="nav-quick-search-button"
              aria-haspopup="dialog"
              aria-expanded={quickSearchOpen}
              onClick={() => setQuickSearchOpen(true)}
              className={`inline-flex min-h-[40px] items-center gap-1.5 lg:gap-2.5 whitespace-nowrap shrink-0 rounded-xl border px-2.5 lg:px-3.5 py-2 text-[11.5px] lg:text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'search'
                  ? 'border-[#1E3A5F] dark:border-[#4F8FEA] bg-[#EEF3F8] dark:bg-[#1B2A3F] text-[#1E3A5F] dark:text-[#7EB3F5]'
                  : 'border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#0D1117] text-[#4A453F] dark:text-[#CBD5E1] hover:border-[#1E3A5F]/50 dark:hover:border-[#4F8FEA]/60'
              }`}
            >
              <Search className="h-4 w-4 shrink-0 text-[#6B645B] dark:text-[#8E9BB0]" />
              <span>جستجوی سریع</span>
              <kbd
                dir="ltr"
                className="hidden lg:inline-block rounded-md border border-[#E2DDD3] dark:border-[#2B3749] bg-[#FAF9F6] dark:bg-[#161D27] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#6B645B] dark:text-[#8E9BB0]"
              >
                Ctrl+K
              </kbd>
            </button>
          </nav>

          {/* Trailing Actions: More Features Drawer + User Avatar & Sign Out */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              data-testid="nav-more-features-button"
              aria-haspopup="dialog"
              aria-expanded={moreSheetOpen}
              onClick={() => setMoreSheetOpen(true)}
              className={`inline-flex min-h-[36px] sm:min-h-[40px] items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0 rounded-xl border px-2.5 lg:px-3 py-1.5 sm:py-2 text-[11px] sm:text-xs font-bold transition-colors cursor-pointer ${
                isSecondaryTabActive || moreSheetOpen
                  ? 'border-[#1E3A5F] dark:border-[#4F8FEA] bg-[#EEF3F8] dark:bg-[#1B2A3F] text-[#1E3A5F] dark:text-[#7EB3F5]'
                  : 'border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#1A2332] text-[#1A1816] dark:text-[#E8ECF2] hover:bg-[#F5F2EB] dark:hover:bg-[#233044]'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
              <span>سایر امکانات</span>
              {moreBadgeCount > 0 && (
                <span
                  data-testid="more-features-badge"
                  className="inline-flex min-w-[18px] items-center justify-center rounded-md bg-[#1E3A5F] dark:bg-[#2B5B9E] px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums"
                >
                  {moreBadgeCount}
                </span>
              )}
            </button>

            <div className="flex items-center gap-1.5 rounded-xl border border-[#EAE4D9] dark:border-[#2C3A4E] bg-white dark:bg-[#1A2332] p-1 sm:px-2 sm:py-1">
              {userPhotoUrl && !avatarFailed ? (
                <img
                  src={userPhotoUrl}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="h-6 w-6 sm:h-7 sm:w-7 rounded-full object-cover border border-[#D8D2C5] dark:border-[#334155]"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-full bg-[#1E3A5F] dark:bg-[#2B5B9E] text-[11px] sm:text-xs font-bold text-white"
                >
                  {avatarInitial}
                </span>
              )}
              <span className="hidden lg:inline max-w-[110px] truncate text-xs font-medium text-[#4A453F] dark:text-[#CBD5E1]">
                {displayName}
              </span>
            </div>

            <button
              type="button"
              onClick={onSignOut}
              className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#1A2332] text-[#5A544C] dark:text-[#CBD5E1] hover:bg-[#FDF2F0] dark:hover:bg-[#3A1C1C] hover:text-[#9A3412] dark:hover:text-[#FCA5A5] transition-colors cursor-pointer"
              title="خروج از حساب"
              aria-label="خروج از حساب"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto max-w-[1440px] px-3 sm:px-6 py-4 sm:py-5 pb-24 md:pb-6">
        {/* Contextual Return Bar when viewing secondary destinations */}
        {isSecondaryTabActive && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#E2DDD3] dark:border-[#263142] pb-3 text-xs">
            <div className="flex items-center gap-2 text-[#57534E] dark:text-[#A8B3C5]">
              <span>بخش فعال:</span>
              <strong className="font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                {SECONDARY_TAB_LABELS[activeTab]}
              </strong>
            </div>
            {canAccessLibrary && (
              <button
                type="button"
                onClick={() => setActiveTab('library')}
                className="inline-flex items-center gap-1.5 font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:underline cursor-pointer"
              >
                <ArrowRight className="h-3.5 w-3.5" />
                <span>بازگشت به مطالعه مراجع</span>
              </button>
            )}
          </div>
        )}

        {activeTab === 'pipeline' && (
          <Suspense fallback={<TabPanelFallback />}>
            <SequentialVolumePipelinePanel
              apiClient={apiClient}
              onPublishedToLibrary={(volumeId) => {
                triggerRefresh();
                setSelectedLibraryTarget({ volumeId, chapterId: null });
                setActiveTab('library');
              }}
            />
          </Suspense>
        )}

        {activeTab === 'contribute' && (
          <Suspense fallback={<TabPanelFallback />}>
            <ContributeUploadPanel
              apiClient={apiClient}
              workspaceAccessToken={workspaceAccessToken}
              onConnectWorkspace={onConnectWorkspace}
              workspaceConfig={
                bootstrap?.workspaceConfig || {
                  driveRootFolderId: null,
                  driveRootFolderName: 'دیتابیس مرجع تخصصی خودرو',
                  sheetsSpreadsheetId: null,
                  sheetsSpreadsheetUrl: null,
                  sheetsTabName: 'گزارش مشارکت‌ها',
                }
              }
              activeBounty={activeBounty}
              onClearBounty={() => setActiveBounty(null)}
              onContributionCompleted={triggerRefresh}
              onRequestWorkspaceConfirm={(req) => setConfirmReq(req)}
              onOpenLibraryVolume={(volumeId) => {
                setSelectedLibraryTarget({ volumeId, chapterId: null });
                setActiveTab('library');
              }}
              isOwner={Boolean(bootstrap?.isOwner)}
            />
          </Suspense>
        )}

        {activeTab === 'library' && (
          <ReferenceLibraryPanel
            apiClient={apiClient}
            initialVolumeId={selectedLibraryTarget.volumeId}
            initialChapterId={selectedLibraryTarget.chapterId}
            initialAnchorId={selectedLibraryTarget.anchorId ?? null}
            workspaceAccessToken={workspaceAccessToken}
            onConnectWorkspace={onConnectWorkspace}
            driveRootFolderId={bootstrap?.workspaceConfig.driveRootFolderId || null}
            driveRootFolderName={
              bootstrap?.workspaceConfig.driveRootFolderName || 'دیتابیس مرجع تخصصی خودرو'
            }
            onRequestWorkspaceConfirm={(req) => setConfirmReq(req)}
            refreshSignal={refreshSignal}
          />
        )}

        {activeTab === 'drive' && (
          <Suspense fallback={<TabPanelFallback />}>
            <DriveBrowserPanel
              apiClient={apiClient}
              workspaceAccessToken={workspaceAccessToken}
              workspaceError={workspaceError}
              workspaceAccountEmail={workspaceAccountEmail}
              onConnectWorkspace={onConnectWorkspace}
              onRequestWorkspaceConfirm={(req) => setConfirmReq(req)}
              onWorkspaceOrganized={triggerRefresh}
              onOpenLibraryVolume={(volumeId, chapterId) => {
                setSelectedLibraryTarget({ volumeId, chapterId: chapterId || null });
                setActiveTab('library');
              }}
              isOwner={Boolean(bootstrap?.isOwner)}
              refreshSignal={refreshSignal}
            />
          </Suspense>
        )}

        {activeTab === 'sheets' && (
          <Suspense fallback={<TabPanelFallback />}>
            <SheetsReportPanel
              apiClient={apiClient}
              workspaceAccessToken={workspaceAccessToken}
              onConnectWorkspace={onConnectWorkspace}
              driveRootFolderId={bootstrap?.workspaceConfig.driveRootFolderId || null}
              onRequestWorkspaceConfirm={(req) => setConfirmReq(req)}
              refreshSignal={refreshSignal}
            />
          </Suspense>
        )}

        {activeTab === 'search' && (
          <Suspense fallback={<TabPanelFallback />}>
            <UnifiedSearchPanel
              apiClient={apiClient}
              initialQuery={submittedSearchQuery}
              workspaceAccessToken={workspaceAccessToken}
              driveRootFolderId={bootstrap?.workspaceConfig.driveRootFolderId || null}
              onConnectWorkspace={onConnectWorkspace}
              onOpenChapter={(volumeId, chapterId, anchorId) => {
                setSelectedLibraryTarget({ volumeId, chapterId, anchorId: anchorId ?? null });
                setActiveTab('library');
              }}
            />
          </Suspense>
        )}

        {activeTab === 'community' && (
          <Suspense fallback={<TabPanelFallback />}>
            <CommunityLeaderboardWishlistPanel
              apiClient={apiClient}
              isOwner={Boolean(bootstrap?.isOwner)}
              onFulfillBounty={(item) => {
                setActiveBounty(item);
                setActiveTab('contribute');
              }}
              refreshSignal={refreshSignal}
            />
          </Suspense>
        )}

        {activeTab === 'owner' && bootstrap?.isOwner && (
          <Suspense fallback={<TabPanelFallback />}>
            <OwnerControlPanel
              apiClient={apiClient}
              workspaceAccessToken={workspaceAccessToken}
              onConnectWorkspace={onConnectWorkspace}
              onSettingsUpdated={triggerRefresh}
              onOpenAdvancedAdminModal={onOpenAdvancedAdminModal}
              onRequestWorkspaceConfirm={(req) => setConfirmReq(req)}
            />
          </Suspense>
        )}
      </main>

      {/* Mobile Fixed Bottom Navigation Bar (< md) with Auto-Hide on Scroll in Reading Mode */}
      <nav
        role="navigation"
        aria-label="ناوبری پایینی موبایل"
        data-testid="mobile-bottom-nav"
        className={`fixed bottom-0 inset-x-0 z-40 md:hidden border-t border-[#E2DDD3] dark:border-[#263142] bg-[#FCFBF8]/95 dark:bg-[#161D27]/95 backdrop-blur-md pb-safe transition-transform duration-300 ease-in-out ${
          isBottomBarHidden && activeTab === 'library'
            ? 'translate-y-full pointer-events-none'
            : 'translate-y-0'
        }`}
      >
        <div className="grid grid-cols-4 items-center h-14 px-1.5">
          {mobileNavItems.map((item) => {
            const isItemActive = item.isActive;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={item.testId}
                onClick={() => {
                  if (item.id === 'library') {
                    setActiveTab('library');
                    setMoreSheetOpen(false);
                  } else if (item.id === 'contribute') {
                    setActiveTab('contribute');
                    setMoreSheetOpen(false);
                  } else if (item.id === 'search') {
                    setMoreSheetOpen(false);
                    setQuickSearchOpen(true);
                  } else if (item.id === 'more') {
                    setMoreSheetOpen((prev) => !prev);
                  }
                }}
                className={`relative flex flex-col items-center justify-center min-h-[44px] py-1 px-1 rounded-xl transition-all cursor-pointer ${
                  isItemActive
                    ? 'text-[#1E3A5F] dark:text-[#7EB3F5] font-bold'
                    : 'text-[#6B645B] dark:text-[#8E9BB0] hover:text-[#1A1816] dark:hover:text-[#CBD5E1]'
                }`}
              >
                <div className="relative">
                  {item.id === 'library' && (
                    <BookOpen className={`h-5 w-5 ${isItemActive ? 'scale-105' : ''}`} />
                  )}
                  {item.id === 'contribute' && (
                    <CloudUpload className={`h-5 w-5 ${isItemActive ? 'scale-105' : ''}`} />
                  )}
                  {item.id === 'search' && (
                    <Search className={`h-5 w-5 ${isItemActive ? 'scale-105' : ''}`} />
                  )}
                  {item.id === 'more' && (
                    <LayoutGrid className={`h-5 w-5 ${isItemActive ? 'scale-105' : ''}`} />
                  )}
                  {item.badgeCount !== undefined && item.badgeCount > 0 && (
                    <span className="absolute -top-1 -end-2 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#1E3A5F] dark:bg-[#2B5B9E] px-1 text-[9px] font-extrabold text-white tabular-nums">
                      {item.badgeCount}
                    </span>
                  )}
                </div>
                <span className="mt-1 text-[10px] leading-none truncate max-w-[70px]">
                  {item.shortLabelFa}
                </span>
                {isItemActive && (
                  <span className="absolute bottom-0 h-0.5 w-6 rounded-full bg-[#1E3A5F] dark:bg-[#7EB3F5]" />
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Quick Search Command Modal (Ctrl/Cmd + K) */}
      {quickSearchOpen && (
        <Suspense fallback={null}>
          <QuickSearchCommandModal
            open={quickSearchOpen}
            initialQuery={submittedSearchQuery}
            apiClient={apiClient}
            bootstrap={bootstrap}
            onClose={() => setQuickSearchOpen(false)}
            onSelectTab={(tab) => setActiveTab(tab)}
            onOpenFullSearch={(query) => {
              setSubmittedSearchQuery(query);
              setActiveTab('search');
            }}
            onOpenChapter={(volumeId, chapterId, anchorId) => {
              setSelectedLibraryTarget({ volumeId, chapterId, anchorId: anchorId ?? null });
              setActiveTab('library');
            }}
          />
        </Suspense>
      )}

      {/* Unified "سایر امکانات" Drawer (Desktop) & Bottom Sheet (Mobile) */}
      {moreSheetOpen && (
        <Suspense fallback={null}>
          <MoreFeaturesSheet
            open={moreSheetOpen}
            activeTab={activeTab}
            bootstrap={bootstrap}
            workspaceAccessToken={workspaceAccessToken}
            workspaceError={workspaceError}
            workspaceAccountEmail={workspaceAccountEmail}
            hasSkillStudioModal={Boolean(onOpenSkillStudioModal)}
            hasAdvancedAdminAccess={canManageEncyclopedia}
            onClose={() => setMoreSheetOpen(false)}
            onSelectTab={(tab) => setActiveTab(tab)}
            onConnectWorkspace={onConnectWorkspace}
            onOpenSkillStudioModal={onOpenSkillStudioModal}
            onSwitchToPersonalStudio={onSwitchToPersonalStudio}
            onOpenAdvancedAdminModal={onOpenAdvancedAdminModal}
          />
        </Suspense>
      )}

      {/* Google Workspace Explicit Confirmation Modal */}
      <WorkspaceConfirmModal
        request={confirmReq}
        busy={confirmBusy}
        onCancel={() => setConfirmReq(null)}
        onProceed={() => void handleConfirmProceed()}
      />
    </div>
  );
};
