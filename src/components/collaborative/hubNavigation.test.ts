import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMoreMenuSections,
  computeMoreMenuBadgeCount,
  DEFAULT_HUB_TAB,
  isQuickSearchShortcut,
  resolveSafeActiveTab,
  type HubBootstrapSummary,
} from './hubNavigation';

const baseBootstrap: HubBootstrapSummary = {
  isOwner: false,
  enableUserPersonalOutput: false,
  access: {
    library: true,
    drive: true,
    sheets: true,
  },
  stats: {
    openWishlistCount: 2,
    pendingSheetSyncCount: 3,
  },
};

test('DEFAULT_HUB_TAB is library so users enter reference reading directly', () => {
  assert.equal(DEFAULT_HUB_TAB, 'library');
});

test('resolveSafeActiveTab keeps permitted tabs and gracefully falls back on revoked access', () => {
  assert.equal(resolveSafeActiveTab('library', baseBootstrap), 'library');
  assert.equal(
    resolveSafeActiveTab('library', {
      ...baseBootstrap,
      access: { library: false, drive: true, sheets: true },
    }),
    'contribute'
  );
  assert.equal(
    resolveSafeActiveTab('drive', {
      ...baseBootstrap,
      access: { library: true, drive: false, sheets: true },
    }),
    'library'
  );
  assert.equal(
    resolveSafeActiveTab('sheets', {
      ...baseBootstrap,
      access: { library: false, drive: false, sheets: false },
    }),
    'contribute'
  );
  assert.equal(resolveSafeActiveTab('owner', baseBootstrap), 'library');
  assert.equal(
    resolveSafeActiveTab('owner', { ...baseBootstrap, isOwner: true }),
    'owner'
  );
});

test('computeMoreMenuBadgeCount includes wishlist items for all users and pending sheet sync only for owner', () => {
  assert.equal(computeMoreMenuBadgeCount(null), 0);
  assert.equal(computeMoreMenuBadgeCount(baseBootstrap), 2);
  assert.equal(
    computeMoreMenuBadgeCount({ ...baseBootstrap, isOwner: true }),
    5
  );
});

test('buildMoreMenuSections organizes all secondary capabilities by role and feature flags', () => {
  const regularSections = buildMoreMenuSections({
    bootstrap: baseBootstrap,
    hasSkillStudioModal: true,
  });

  const ownerSection = regularSections.find((s) => s.id === 'owner_admin');
  assert.equal(ownerSection?.visible, false);

  const engSection = regularSections.find((s) => s.id === 'engineering');
  assert.equal(engSection?.visible, true);
  assert.equal(
    engSection?.items.find((i) => i.id === 'personal_studio')?.visible,
    false
  );
  assert.equal(
    engSection?.items.find((i) => i.id === 'pipeline')?.visible,
    true
  );
  assert.equal(
    engSection?.items.find((i) => i.id === 'skill_studio')?.visible,
    true
  );

  const ownerSections = buildMoreMenuSections({
    bootstrap: {
      ...baseBootstrap,
      isOwner: true,
      enableUserPersonalOutput: true,
    },
    hasSkillStudioModal: true,
    hasAdvancedAdminAccess: true,
  });

  const visibleOwnerSection = ownerSections.find((s) => s.id === 'owner_admin');
  assert.equal(visibleOwnerSection?.visible, true);
  assert.deepEqual(
    visibleOwnerSection?.items.filter((i) => i.visible).map((i) => i.id),
    ['owner', 'advanced_admin']
  );
  const ownerEngSection = ownerSections.find((s) => s.id === 'engineering');
  assert.equal(
    ownerEngSection?.items.find((i) => i.id === 'personal_studio')?.visible,
    true
  );
});

test('isQuickSearchShortcut detects Ctrl+K and Cmd+K only', () => {
  assert.equal(isQuickSearchShortcut({ key: 'k', ctrlKey: true }), true);
  assert.equal(isQuickSearchShortcut({ key: 'K', metaKey: true }), true);
  assert.equal(isQuickSearchShortcut({ key: 'k', ctrlKey: true, altKey: true }), false);
  assert.equal(isQuickSearchShortcut({ key: 'k' }), false);
});
