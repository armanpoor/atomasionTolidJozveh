import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStudioToolMenuItems,
  countDriveActiveFilters,
  countSheetsActiveFilters,
  countWishlistActiveFilters,
  filterWishlistItems,
  resolveDefaultExpandedWaves,
  resolveStage45PrimaryAction,
} from './secondaryPanelsLogic';
import type { KnowledgeWishlistItem } from '../../lib/collaboration/platformTypes';

test('countDriveActiveFilters counts active format, domain, vehicle, and ecu filters accurately', () => {
  assert.equal(
    countDriveActiveFilters({
      formatFilter: 'all',
      domainFilter: 'all',
      vehicleFilter: '',
      ecuFilter: '   ',
    }),
    0
  );
  assert.equal(
    countDriveActiveFilters({
      formatFilter: 'ols',
      domainFilter: 'remap_tuning',
      vehicleFilter: '206',
      ecuFilter: 'ME7.4.4',
    }),
    4
  );
});

test('countSheetsActiveFilters detects non-all status filter', () => {
  assert.equal(countSheetsActiveFilters({ statusFilter: 'all' }), 0);
  assert.equal(countSheetsActiveFilters({ statusFilter: 'added' }), 1);
  assert.equal(countSheetsActiveFilters({ statusFilter: 'partial_merge' }), 1);
});

test('wishlist filtering and active counter preserve open/fulfilled status, format, and search', () => {
  const items: KnowledgeWishlistItem[] = [
    {
      id: 'w1',
      title: 'فایل .kp Bosch MED17.4.4 پژو ۲۰۰۸',
      description: 'نقشه‌های جرقه و گشتاور',
      domainId: 'remap_tuning',
      vehicleModel: 'Peugeot 2008',
      ecuModel: 'MED17.4.4',
      wantedFormat: 'kp',
      bonusScore: 80,
      status: 'open',
      fulfilledByEmail: null,
      fulfilledContributionId: null,
      createdByEmail: 'owner@example.com',
      createdAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'w2',
      title: 'جزوه عیب‌یابی مالتی‌پلکس دنا',
      description: 'شبکه CAN و BSI',
      domainId: 'electrical_networks',
      vehicleModel: 'Dena',
      ecuModel: 'SMS',
      wantedFormat: 'pdf',
      bonusScore: 50,
      status: 'fulfilled',
      fulfilledByEmail: 'tech@example.com',
      fulfilledContributionId: 'contrib_w2',
      createdByEmail: 'owner@example.com',
      createdAt: '2026-01-02T00:00:00.000Z',
    },
  ];

  assert.equal(
    countWishlistActiveFilters({ statusFilter: 'all', formatFilter: 'all', query: '' }),
    0
  );
  assert.equal(
    countWishlistActiveFilters({ statusFilter: 'open', formatFilter: 'kp', query: 'MED17' }),
    3
  );

  const openKp = filterWishlistItems(items, {
    statusFilter: 'open',
    formatFilter: 'kp',
    query: 'med17',
  });
  assert.equal(openKp.length, 1);
  assert.equal(openKp[0].id, 'w1');

  const fulfilledOnly = filterWishlistItems(items, {
    statusFilter: 'fulfilled',
    formatFilter: 'all',
    query: '',
  });
  assert.equal(fulfilledOnly.length, 1);
  assert.equal(fulfilledOnly[0].id, 'w2');
});

test('resolveDefaultExpandedWaves expands only the wave containing the active volume', () => {
  const volumes = [
    { volumeId: 'v1', wave: 'wave_1_vols_1_to_3' as const },
    { volumeId: 'v4', wave: 'wave_2_vols_4_6_7_8' as const },
    { volumeId: 'v9', wave: 'wave_3_vols_5_9_10' as const },
  ];

  assert.deepEqual(resolveDefaultExpandedWaves(volumes, 'v4'), {
    wave_1_vols_1_to_3: false,
    wave_2_vols_4_6_7_8: true,
    wave_3_vols_5_9_10: false,
  });

  assert.deepEqual(resolveDefaultExpandedWaves(volumes, 'v9'), {
    wave_1_vols_1_to_3: false,
    wave_2_vols_4_6_7_8: false,
    wave_3_vols_5_9_10: true,
  });

  assert.deepEqual(resolveDefaultExpandedWaves(volumes, 'unknown'), {
    wave_1_vols_1_to_3: true,
    wave_2_vols_4_6_7_8: false,
    wave_3_vols_5_9_10: false,
  });
});

test('resolveStage45PrimaryAction ensures strictly one primary CTA depending on verification status', () => {
  assert.deepEqual(
    resolveStage45PrimaryAction({ allVerified: false, hasNextVolume: true }),
    { primaryAction: 'rewrite', rewriteVariant: 'primary', syncVariant: 'secondary' }
  );
  assert.deepEqual(
    resolveStage45PrimaryAction({ allVerified: true, hasNextVolume: true }),
    { primaryAction: 'sync', rewriteVariant: 'secondary', syncVariant: 'primary' }
  );
});

test('buildStudioToolMenuItems respects owner encyclopedia permission and project state', () => {
  const ownerItems = buildStudioToolMenuItems({
    canManageEncyclopedia: true,
    hasActiveProject: true,
  });
  assert.equal(ownerItems.length, 4);
  assert.equal(ownerItems[0].id, 'encyclopedia_admin');
  assert.equal(ownerItems.find((i) => i.id === 'change_log')?.disabled, false);

  const userItems = buildStudioToolMenuItems({
    canManageEncyclopedia: false,
    hasActiveProject: false,
  });
  assert.equal(userItems.length, 3);
  assert.equal(userItems.some((i) => i.id === 'encyclopedia_admin'), false);
  assert.equal(userItems.find((i) => i.id === 'change_log')?.disabled, true);
});
