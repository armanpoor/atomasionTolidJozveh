import type { CollabTabId } from './hubNavigation';

export type MobileBottomNavId = 'library' | 'contribute' | 'search' | 'more';

export interface MobileBottomNavItem {
  id: MobileBottomNavId;
  labelFa: string;
  shortLabelFa: string;
  testId: string;
  isActive: boolean;
  badgeCount?: number;
}

/**
 * Builds the 4 mobile bottom navigation items in strict Persian RTL order (Right to Left):
 * 1) مطالعه (library)
 * 2) درج / آپلود (contribute)
 * 3) جستجو (search)
 * 4) سایر (more - opens bottom sheet)
 */
export function buildMobileBottomNavItems(options: {
  activeTab: CollabTabId;
  isMoreMenuOpen: boolean;
  canLibrary?: boolean;
  moreBadgeCount?: number;
}): MobileBottomNavItem[] {
  const { activeTab, isMoreMenuOpen, moreBadgeCount = 0 } = options;

  return [
    {
      id: 'library',
      labelFa: 'مطالعه مراجع',
      shortLabelFa: 'مطالعه',
      testId: 'mobile-nav-library',
      isActive: activeTab === 'library' && !isMoreMenuOpen,
    },
    {
      id: 'contribute',
      labelFa: 'درج و آپلود',
      shortLabelFa: 'درج متن/فایل',
      testId: 'mobile-nav-contribute',
      isActive: activeTab === 'contribute' && !isMoreMenuOpen,
    },
    {
      id: 'search',
      labelFa: 'جستجوی سریع',
      shortLabelFa: 'جستجو',
      testId: 'mobile-nav-search',
      isActive: activeTab === 'search' && !isMoreMenuOpen,
    },
    {
      id: 'more',
      labelFa: 'سایر امکانات',
      shortLabelFa: 'سایر',
      testId: 'mobile-nav-more',
      isActive: isMoreMenuOpen,
      badgeCount: moreBadgeCount > 0 ? moreBadgeCount : undefined,
    },
  ];
}

/**
 * Calculates whether the mobile bottom bar should be hidden when reading/scrolling:
 * - When within 48px of the top: always show (return false).
 * - When scrolling down by more than threshold (default 12px): hide (return true).
 * - When scrolling up by more than threshold: show (return false).
 * - Within delta buffer: maintain current state to prevent flickering.
 */
export function computeBottomBarVisibility(params: {
  currentScrollY: number;
  previousScrollY: number;
  isCurrentlyHidden: boolean;
  threshold?: number;
  minScrollForHide?: number;
}): boolean {
  const {
    currentScrollY,
    previousScrollY,
    isCurrentlyHidden,
    threshold = 12,
    minScrollForHide = 50,
  } = params;

  if (currentScrollY <= minScrollForHide) {
    return false; // Always visible near top
  }

  const delta = currentScrollY - previousScrollY;

  if (delta > threshold) {
    // Scrolling down
    return true;
  }

  if (delta < -threshold) {
    // Scrolling up
    return false;
  }

  return isCurrentlyHidden;
}

/**
 * Determines whether a given viewport width qualifies as mobile (< 768px).
 */
export function isMobileViewport(width: number): boolean {
  return width < 768;
}
