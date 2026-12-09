export type CollabTabId =
  | 'pipeline'
  | 'contribute'
  | 'library'
  | 'drive'
  | 'sheets'
  | 'search'
  | 'community'
  | 'owner';

export interface HubAccessFlags {
  library: boolean;
  drive: boolean;
  sheets: boolean;
}

export interface HubBootstrapStats {
  openWishlistCount: number;
  pendingSheetSyncCount: number;
}

export interface HubBootstrapSummary {
  isOwner: boolean;
  enableUserPersonalOutput: boolean;
  access: HubAccessFlags;
  stats?: HubBootstrapStats;
}

export type MoreMenuItemAction =
  | { kind: 'tab'; tabId: CollabTabId }
  | { kind: 'workspace_connect' }
  | { kind: 'theme_toggle' }
  | { kind: 'skill_studio' }
  | { kind: 'personal_studio' }
  | { kind: 'advanced_admin' };

export interface MoreMenuItemConfig {
  id: string;
  label: string;
  description: string;
  action: MoreMenuItemAction;
  visible: boolean;
  badgeCount?: number;
  testId?: string;
}

export interface MoreMenuSection {
  id: 'team_tools' | 'engineering' | 'owner_admin';
  title: string;
  visible: boolean;
  items: MoreMenuItemConfig[];
}

export const DEFAULT_HUB_TAB: CollabTabId = 'library';

/**
 * Resolves a safe active tab when bootstrap permissions load or change.
 * Keeps 'library' as default whenever permitted, and gracefully falls back
 * when access to the active tab is revoked by the Owner.
 */
export function resolveSafeActiveTab(
  activeTab: CollabTabId,
  bootstrap: HubBootstrapSummary | null
): CollabTabId {
  if (!bootstrap) return activeTab;

  if (activeTab === 'library' && !bootstrap.access.library) {
    return 'contribute';
  }
  if (activeTab === 'drive' && !bootstrap.access.drive) {
    return bootstrap.access.library ? 'library' : 'contribute';
  }
  if (activeTab === 'sheets' && !bootstrap.access.sheets) {
    return bootstrap.access.library ? 'library' : 'contribute';
  }
  if (activeTab === 'owner' && !bootstrap.isOwner) {
    return bootstrap.access.library ? 'library' : 'contribute';
  }
  return activeTab;
}

/**
 * Computes the open-item notification badge count for the "سایر امکانات" button.
 * Combines open community wishlist requests and (for Owners) pending Sheet sync rows.
 */
export function computeMoreMenuBadgeCount(bootstrap: HubBootstrapSummary | null): number {
  if (!bootstrap?.stats) return 0;
  const openWishlist = Math.max(0, bootstrap.stats.openWishlistCount || 0);
  const pendingSheets = bootstrap.isOwner
    ? Math.max(0, bootstrap.stats.pendingSheetSyncCount || 0)
    : 0;
  return openWishlist + pendingSheets;
}

/**
 * Builds the categorized structure for the "سایر امکانات" Drawer / Bottom Sheet
 * without removing any existing capability or access gate.
 */
export function buildMoreMenuSections(options: {
  bootstrap: HubBootstrapSummary | null;
  hasSkillStudioModal: boolean;
  hasAdvancedAdminAccess?: boolean;
}): MoreMenuSection[] {
  const { bootstrap, hasSkillStudioModal, hasAdvancedAdminAccess } = options;
  const canLibrary = bootstrap ? bootstrap.access.library : true;
  const canDrive = bootstrap ? bootstrap.access.drive : true;
  const canSheets = bootstrap ? bootstrap.access.sheets : true;
  const isOwner = Boolean(bootstrap?.isOwner);
  const canPersonalStudio = Boolean(bootstrap?.enableUserPersonalOutput);
  const openWishlistCount = bootstrap?.stats?.openWishlistCount ?? 0;
  const pendingSheetSyncCount = bootstrap?.stats?.pendingSheetSyncCount ?? 0;

  void canLibrary;

  const teamItems: MoreMenuItemConfig[] = [
    {
      id: 'drive',
      label: 'مرورگر Google Drive',
      description: 'مشاهده و مدیریت پوشه‌های تیمی و فایل‌های WinOLS',
      action: { kind: 'tab', tabId: 'drive' },
      visible: canDrive,
    },
    {
      id: 'sheets',
      label: 'گزارش Google Sheets',
      description: 'جدول زنده مشارکت‌ها و وضعیت همگام‌سازی ردیف‌ها',
      action: { kind: 'tab', tabId: 'sheets' },
      visible: canSheets,
      badgeCount: isOwner && pendingSheetSyncCount > 0 ? pendingSheetSyncCount : undefined,
    },
    {
      id: 'community',
      label: 'امتیازات و نیازهای دیتابیس',
      description: 'رتبه‌بندی مشارکت‌کنندگان و درخواست‌های باز دانش فنی',
      action: { kind: 'tab', tabId: 'community' },
      visible: true,
      badgeCount: openWishlistCount > 0 ? openWishlistCount : undefined,
    },
    {
      id: 'workspace_connect',
      label: 'وضعیت اتصال Google Workspace',
      description: 'اتصال یا تازه‌سازی مجوز Drive، Docs و Sheets',
      action: { kind: 'workspace_connect' },
      visible: true,
    },
    {
      id: 'theme_toggle',
      label: 'تغییر تم (روشن / تاریک)',
      description: 'تنظیم ظاهر محیط مطالعه و فضای کاری',
      action: { kind: 'theme_toggle' },
      visible: true,
    },
  ];

  const engineeringItems: MoreMenuItemConfig[] = [
    {
      id: 'pipeline',
      label: 'خط‌لوله ۵ مرحله‌ای (کل ۱۰ جلد)',
      description: 'بررسی مراحل تکمیل، هم‌افزایی و انتشار جامع ۱۰ جلد مرجع',
      action: { kind: 'tab', tabId: 'pipeline' },
      visible: true,
    },
    {
      id: 'skill_studio',
      label: 'استودیو مهارت‌ها',
      description: 'مدیریت مهارت‌های بصری و اعتبارسنجی فنی',
      action: { kind: 'skill_studio' },
      visible: hasSkillStudioModal,
      testId: 'skill-studio-modal-button',
    },
    {
      id: 'personal_studio',
      label: 'ورود به استودیو شخصی ۵ مرحله‌ای',
      description: 'محیط تدوین شخصی و خروجی اختصاصی اسناد',
      action: { kind: 'personal_studio' },
      visible: canPersonalStudio,
    },
  ];

  const ownerItems: MoreMenuItemConfig[] = [
    {
      id: 'owner',
      label: 'پنل کنترل مالک',
      description: 'مدیریت سطوح دسترسی، Google Drive/Sheets و کلیدها',
      action: { kind: 'tab', tabId: 'owner' },
      visible: isOwner,
    },
    {
      id: 'advanced_admin',
      label: 'مدیریت پیشرفته دانشنامه',
      description: 'بازرسی عمیق جلدها، فصل‌ها و ساختار دایرةالمعارف مرجع',
      action: { kind: 'advanced_admin' },
      visible: isOwner && (hasAdvancedAdminAccess ?? true),
      testId: 'owner-encyclopedia-admin-button',
    },
  ];

  return [
    {
      id: 'team_tools',
      title: 'ابزارها و فایل‌های تیمی',
      visible: teamItems.some((item) => item.visible),
      items: teamItems,
    },
    {
      id: 'engineering',
      title: 'مهندسی و تولید محتوا',
      visible: engineeringItems.some((item) => item.visible),
      items: engineeringItems,
    },
    {
      id: 'owner_admin',
      title: 'مدیریت مالک',
      visible: isOwner && ownerItems.some((item) => item.visible),
      items: ownerItems,
    },
  ];
}

export function isQuickSearchShortcut(event: {
  key?: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
}): boolean {
  if (!event.key || event.altKey) return false;
  return Boolean((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k');
}
