import type { KnowledgeWishlistItem } from '../../lib/collaboration/platformTypes';
import type { VolumePipelineEntry } from '../../lib/harness/volumePipelineEngine';

export type PipelineWaveId =
  | 'wave_1_vols_1_to_3'
  | 'wave_2_vols_4_6_7_8'
  | 'wave_3_vols_5_9_10';

export interface DriveFilterState {
  formatFilter: string;
  domainFilter: string;
  vehicleFilter: string;
  ecuFilter: string;
}

export function countDriveActiveFilters(state: DriveFilterState): number {
  let count = 0;
  if (state.formatFilter && state.formatFilter !== 'all') count += 1;
  if (state.domainFilter && state.domainFilter !== 'all') count += 1;
  if (state.vehicleFilter.trim().length > 0) count += 1;
  if (state.ecuFilter.trim().length > 0) count += 1;
  return count;
}

export function countSheetsActiveFilters(state: { statusFilter: string }): number {
  return state.statusFilter && state.statusFilter !== 'all' ? 1 : 0;
}

export type WishlistStatusFilter = 'all' | 'open' | 'fulfilled';

export interface WishlistFilterState {
  statusFilter: WishlistStatusFilter;
  formatFilter: string;
  query: string;
}

export function countWishlistActiveFilters(state: WishlistFilterState): number {
  let count = 0;
  if (state.statusFilter !== 'all') count += 1;
  if (state.formatFilter !== 'all') count += 1;
  if (state.query.trim().length > 0) count += 1;
  return count;
}

export function filterWishlistItems(
  items: KnowledgeWishlistItem[],
  state: WishlistFilterState
): KnowledgeWishlistItem[] {
  const q = state.query.trim().toLowerCase();
  return items.filter((item) => {
    if (state.statusFilter === 'open' && item.status !== 'open') return false;
    if (state.statusFilter === 'fulfilled' && item.status === 'open') return false;
    if (
      state.formatFilter !== 'all' &&
      item.wantedFormat.toLowerCase() !== state.formatFilter.toLowerCase()
    ) {
      return false;
    }
    if (q) {
      const hay = [
        item.title,
        item.description,
        item.vehicleModel || '',
        item.ecuModel || '',
        item.wantedFormat,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function resolveDefaultExpandedWaves(
  volumes: Array<Pick<VolumePipelineEntry, 'volumeId' | 'wave'>>,
  activeVolumeId: string | null | undefined
): Record<PipelineWaveId, boolean> {
  const result: Record<PipelineWaveId, boolean> = {
    wave_1_vols_1_to_3: false,
    wave_2_vols_4_6_7_8: false,
    wave_3_vols_5_9_10: false,
  };
  const match = volumes.find((v) => v.volumeId === activeVolumeId);
  if (match && match.wave in result) {
    result[match.wave as PipelineWaveId] = true;
    return result;
  }
  result.wave_1_vols_1_to_3 = true;
  return result;
}

export function resolveStage45PrimaryAction(params: {
  allVerified: boolean;
  hasNextVolume: boolean;
}): {
  primaryAction: 'rewrite' | 'sync';
  rewriteVariant: 'primary' | 'secondary';
  syncVariant: 'primary' | 'secondary';
} {
  if (params.allVerified) {
    return {
      primaryAction: 'sync',
      rewriteVariant: 'secondary',
      syncVariant: 'primary',
    };
  }
  return {
    primaryAction: 'rewrite',
    rewriteVariant: 'primary',
    syncVariant: 'secondary',
  };
}

export type StudioToolMenuActionId =
  | 'encyclopedia_admin'
  | 'google_workspace'
  | 'change_log'
  | 'skill_studio';

export interface StudioToolMenuItem {
  id: StudioToolMenuActionId;
  labelFa: string;
  disabled: boolean;
}

export function buildStudioToolMenuItems(params: {
  canManageEncyclopedia: boolean;
  hasActiveProject: boolean;
}): StudioToolMenuItem[] {
  const items: StudioToolMenuItem[] = [];
  if (params.canManageEncyclopedia) {
    items.push({
      id: 'encyclopedia_admin',
      labelFa: 'دایرةالمعارف مرجع',
      disabled: false,
    });
  }
  items.push(
    {
      id: 'google_workspace',
      labelFa: 'Drive / Sheets',
      disabled: false,
    },
    {
      id: 'change_log',
      labelFa: 'تاریخچه تغییرات',
      disabled: !params.hasActiveProject,
    },
    {
      id: 'skill_studio',
      labelFa: 'مدیریت مهارت‌ها (Skill Studio)',
      disabled: false,
    }
  );
  return items;
}
