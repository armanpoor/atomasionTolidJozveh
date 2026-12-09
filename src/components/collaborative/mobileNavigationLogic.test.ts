import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMobileBottomNavItems,
  computeBottomBarVisibility,
  isMobileViewport,
} from './mobileNavigationLogic';

test('buildMobileBottomNavItems builds 4 items in strict RTL order with active states and badges', () => {
  const items = buildMobileBottomNavItems({
    activeTab: 'library',
    isMoreMenuOpen: false,
    moreBadgeCount: 3,
  });

  assert.equal(items.length, 4);
  assert.equal(items[0].id, 'library');
  assert.equal(items[0].isActive, true);
  assert.equal(items[1].id, 'contribute');
  assert.equal(items[1].isActive, false);
  assert.equal(items[2].id, 'search');
  assert.equal(items[3].id, 'more');
  assert.equal(items[3].badgeCount, 3);
  assert.equal(items[3].isActive, false);

  const moreActiveItems = buildMobileBottomNavItems({
    activeTab: 'library',
    isMoreMenuOpen: true,
    moreBadgeCount: 0,
  });

  assert.equal(moreActiveItems[0].isActive, false);
  assert.equal(moreActiveItems[3].isActive, true);
  assert.equal(moreActiveItems[3].badgeCount, undefined);
});

test('computeBottomBarVisibility shows bar near top and hides on scroll down', () => {
  // Near top (<= 50px)
  assert.equal(
    computeBottomBarVisibility({
      currentScrollY: 30,
      previousScrollY: 10,
      isCurrentlyHidden: true,
    }),
    false,
    'Bar should always be visible near top'
  );

  // Scrolling down beyond threshold
  assert.equal(
    computeBottomBarVisibility({
      currentScrollY: 200,
      previousScrollY: 150,
      isCurrentlyHidden: false,
    }),
    true,
    'Bar should hide when scrolling down'
  );

  // Scrolling up beyond threshold
  assert.equal(
    computeBottomBarVisibility({
      currentScrollY: 180,
      previousScrollY: 220,
      isCurrentlyHidden: true,
    }),
    false,
    'Bar should re-appear when scrolling up'
  );

  // Small movement within delta buffer (less than threshold 12)
  assert.equal(
    computeBottomBarVisibility({
      currentScrollY: 205,
      previousScrollY: 200,
      isCurrentlyHidden: true,
    }),
    true,
    'Bar should maintain hidden state on tiny downward drift'
  );

  assert.equal(
    computeBottomBarVisibility({
      currentScrollY: 198,
      previousScrollY: 200,
      isCurrentlyHidden: false,
    }),
    false,
    'Bar should maintain visible state on tiny upward drift'
  );
});

test('isMobileViewport identifies < 768px widths correctly', () => {
  assert.equal(isMobileViewport(375), true);
  assert.equal(isMobileViewport(390), true);
  assert.equal(isMobileViewport(767), true);
  assert.equal(isMobileViewport(768), false);
  assert.equal(isMobileViewport(1024), false);
  assert.equal(isMobileViewport(1440), false);
});
