import {
  getMasterEncyclopediaStoreVersion,
  listMasterChapters,
  listMasterKnowledgeUnits,
  listMasterVolumes,
  type MasterChapterRow,
  type MasterKnowledgeUnitRow,
  type MasterVolumeRow,
} from '../db/masterEncyclopediaRepository.ts';
import {
  listTeamContributions,
  listTeamUploadedAssets,
} from '../db/collaborationRepository.ts';
import type {
  PlatformSettingsRecord,
  TeamUploadedAssetRecord,
} from '../lib/collaboration/platformTypes.ts';
import { getAutomotiveDomainDefinition } from '../lib/masterEncyclopedia/automotiveDomainEngine.ts';
import {
  CANONICAL_CHAPTER_REDIRECT_MAP,
  CANONICAL_VOLUMES_MAP,
  resolveCanonicalChapterTarget,
} from '../lib/masterEncyclopedia/canonicalMatrixRedirect.ts';
import {
  ensureAllOfficialEncyclopediaIngested,
  invalidateAllOfficialEncyclopediaCache,
} from '../lib/masterEncyclopedia/combustionKnockEgtNetworkIngestor.ts';
import {
  auditAllEncyclopediaVolumesStructure,
  type EncyclopediaStructureAuditReport,
} from '../lib/masterEncyclopedia/masterExporters.ts';
import { maskEmailForViewer } from '../lib/collaboration/contributionScoring.ts';

export interface CachedContributorItem {
  displayName: string;
  rawEmail: string;
  count: number;
  lastBatchId: string;
}

export interface CachedBatchItem {
  ingestBatchId: string;
  sourceFileName: string;
  contributorName: string;
  createdAt: string;
  unitsCount: number;
}

export interface CachedSnapshotUnit extends Omit<MasterKnowledgeUnitRow, 'createdAt'> {
  createdAt: string;
  rawContributorEmail: string | null;
}

export interface CachedChapterEntry {
  chapter: MasterChapterRow;
  sourceOriginIds: string[];
  wordCount: number;
  unitsCount: number;
  contributors: CachedContributorItem[];
  recentBatches: CachedBatchItem[];
  units: CachedSnapshotUnit[];
}

export interface CachedVolumeEntry {
  volume: MasterVolumeRow;
  domainLabelFa: string;
  wordCount: number;
  chapters: CachedChapterEntry[];
  pdfAssets: TeamUploadedAssetRecord[];
}

export interface CollabLibrarySnapshot {
  builtAtMs: number;
  volumes: CachedVolumeEntry[];
  chaptersById: Map<string, CachedChapterEntry>;
  allPdfAssets: TeamUploadedAssetRecord[];
  totalContributions: number;
  structureAuditReport: EncyclopediaStructureAuditReport;
}

let cachedSnapshot: CollabLibrarySnapshot | null = null;
let cachedSnapshotStoreVersion = -1;
let inflightSnapshotBuild: Promise<CollabLibrarySnapshot> | null = null;

export function invalidateCollabLibraryCache(options?: { resetOfficialIngestion?: boolean }): void {
  cachedSnapshot = null;
  cachedSnapshotStoreVersion = -1;
  if (options?.resetOfficialIngestion) {
    invalidateAllOfficialEncyclopediaCache();
  }
}

export function buildCollabLibrarySnapshotFromRecords(params: {
  volumes: MasterVolumeRow[];
  chapters: MasterChapterRow[];
  units: MasterKnowledgeUnitRow[];
  assets: TeamUploadedAssetRecord[];
  totalContributions: number;
}): CollabLibrarySnapshot {
  const { volumes, chapters, units, assets, totalContributions } = params;
  const activeUnits = units.filter(
    (u) => u.lifecycleStatus === 'active' && u.verificationStatus !== 'rejected'
  );

  const unitsByChapter = new Map<string, MasterKnowledgeUnitRow[]>();
  for (const u of activeUnits) {
    const list = unitsByChapter.get(u.chapterId);
    if (list) {
      list.push(u);
    } else {
      unitsByChapter.set(u.chapterId, [u]);
    }
  }

  const originIdsByCanonicalChapter = new Map<string, string[]>();
  for (const entry of Object.values(CANONICAL_CHAPTER_REDIRECT_MAP)) {
    const addOrigin = (chId: string) => {
      const list = originIdsByCanonicalChapter.get(chId);
      if (list) list.push(entry.legacyChapterId);
      else originIdsByCanonicalChapter.set(chId, [entry.legacyChapterId]);
    };
    addOrigin(entry.canonicalChapterId);
    if (entry.secondaryTargets) {
      for (const st of entry.secondaryTargets) {
        addOrigin(st.chapterId);
      }
    }
  }

  const chaptersById = new Map<string, CachedChapterEntry>();
  const chaptersByVolume = new Map<string, MasterChapterRow[]>();
  for (const ch of chapters) {
    const list = chaptersByVolume.get(ch.volumeId);
    if (list) list.push(ch);
    else chaptersByVolume.set(ch.volumeId, [ch]);
  }

  const volumesEntries: CachedVolumeEntry[] = [...volumes]
    .sort((a, b) => a.volumeNumber - b.volumeNumber)
    .map((vol) => {
      const rawChapters = (chaptersByVolume.get(vol.id) || []).sort(
        (a, b) => a.orderIndex - b.orderIndex
      );

      const volChapters: CachedChapterEntry[] = rawChapters.map((ch) => {
        const chUnits = [...(unitsByChapter.get(ch.id) || [])].sort(
          (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        );

        const contributorsMap = new Map<string, CachedContributorItem>();
        const batchesSet = new Map<string, CachedBatchItem>();
        const originIdsSet = new Set<string>(originIdsByCanonicalChapter.get(ch.id) || []);

        let liveChapterWordCount = 0;
        const normalizedUnits: CachedSnapshotUnit[] = chUnits.map((u) => {
          const meta = (u.technicalMetadataJson || {}) as Record<string, unknown>;
          const rawEmail = String(meta.contributorEmail || 'team@reference');
          const cName = String(meta.contributorDisplayName || rawEmail);
          const prev = contributorsMap.get(rawEmail);
          contributorsMap.set(rawEmail, {
            displayName: cName,
            rawEmail,
            count: (prev?.count || 0) + 1,
            lastBatchId: u.ingestBatchId,
          });

          const createdIso =
            u.createdAt instanceof Date ? u.createdAt.toISOString() : String(u.createdAt);
          const existingBatch = batchesSet.get(u.ingestBatchId);
          batchesSet.set(u.ingestBatchId, {
            ingestBatchId: u.ingestBatchId,
            sourceFileName: String(meta.sourceFileName || 'منبع مرجع'),
            contributorName: cName,
            createdAt: createdIso,
            unitsCount: (existingBatch?.unitsCount || 0) + 1,
          });

          liveChapterWordCount +=
            u.wordCount || u.cleanText.trim().split(/\s+/).filter(Boolean).length;

          if (Array.isArray(meta.sourceOriginIds)) {
            for (const oid of meta.sourceOriginIds) {
              if (typeof oid === 'string' && oid.trim()) {
                originIdsSet.add(oid.trim());
              }
            }
          }

          return {
            ...u,
            createdAt: createdIso,
            rawContributorEmail: typeof meta.contributorEmail === 'string' ? meta.contributorEmail : null,
          };
        });

        const entry: CachedChapterEntry = {
          chapter: ch,
          sourceOriginIds: Array.from(originIdsSet),
          wordCount: Math.max(ch.wordCount || 0, liveChapterWordCount),
          unitsCount: chUnits.length,
          contributors: Array.from(contributorsMap.values()),
          recentBatches: Array.from(batchesSet.values()).slice(-10).reverse(),
          units: normalizedUnits,
        };
        chaptersById.set(ch.id, entry);
        return entry;
      });

      const liveVolumeWordCount = volChapters.reduce((sum, c) => sum + (c.wordCount || 0), 0);
      const volPdfs = assets.filter((a) => a.fileCategory === 'pdf' && a.volumeId === vol.id);

      return {
        volume: vol,
        domainLabelFa: getAutomotiveDomainDefinition(vol.automotiveDomain as never).titleFa,
        wordCount: Math.max(vol.wordCount || 0, liveVolumeWordCount),
        chapters: volChapters,
        pdfAssets: volPdfs,
      };
    });

  const structureAuditReport = auditAllEncyclopediaVolumesStructure({
    volumes,
    chapters,
    units,
  });

  return {
    builtAtMs: Date.now(),
    volumes: volumesEntries,
    chaptersById,
    allPdfAssets: assets.filter((a) => a.fileCategory === 'pdf'),
    totalContributions,
    structureAuditReport,
  };
}

export async function getCachedCollabLibrarySnapshot(): Promise<CollabLibrarySnapshot> {
  const currentStoreVersion = getMasterEncyclopediaStoreVersion();
  if (cachedSnapshot && cachedSnapshotStoreVersion !== currentStoreVersion) {
    cachedSnapshot = null;
    invalidateAllOfficialEncyclopediaCache();
  }
  if (cachedSnapshot) {
    return cachedSnapshot;
  }
  if (inflightSnapshotBuild) {
    return inflightSnapshotBuild;
  }

  const buildVersion = currentStoreVersion;
  inflightSnapshotBuild = (async () => {
    await ensureAllOfficialEncyclopediaIngested();
    const [volumes, chapters, units, assets, contributions] = await Promise.all([
      listMasterVolumes(),
      listMasterChapters(),
      listMasterKnowledgeUnits(),
      listTeamUploadedAssets(200),
      listTeamContributions(300),
    ]);

    const built = buildCollabLibrarySnapshotFromRecords({
      volumes,
      chapters,
      units,
      assets,
      totalContributions: contributions.length,
    });
    cachedSnapshot = built;
    cachedSnapshotStoreVersion = buildVersion;
    return built;
  })();

  try {
    return await inflightSnapshotBuild;
  } finally {
    inflightSnapshotBuild = null;
  }
}

function maskUnitForViewer(unit: CachedSnapshotUnit, isGuestViewer: boolean) {
  const meta = (unit.technicalMetadataJson || {}) as Record<string, unknown>;
  const maskedMeta =
    unit.rawContributorEmail !== null
      ? {
          ...meta,
          contributorEmail: maskEmailForViewer(unit.rawContributorEmail, isGuestViewer),
        }
      : meta;
  const { rawContributorEmail: _omit, ...rest } = unit;
  return {
    ...rest,
    technicalMetadataJson: maskedMeta,
  };
}

function maskContributorsForViewer(
  contributors: CachedContributorItem[],
  isGuestViewer: boolean
) {
  return contributors.map((c) => {
    const maskedEmail = maskEmailForViewer(c.rawEmail, isGuestViewer);
    return {
      displayName: c.displayName || maskedEmail,
      email: maskedEmail,
      count: c.count,
      lastBatchId: c.lastBatchId,
    };
  });
}

function resolveInitialChapterIdForSnapshot(
  snapshot: CollabLibrarySnapshot,
  requestedVolumeId?: string | null,
  requestedChapterId?: string | null
): string | null {
  const resolved = resolveCanonicalChapterTarget(
    requestedVolumeId || CANONICAL_CHAPTER_REDIRECT_MAP[requestedChapterId || '']?.legacyVolumeId || '',
    requestedChapterId || null
  );
  const targetChId = resolved.targetChapterId || requestedChapterId || null;
  const targetVolId = resolved.targetVolumeId || requestedVolumeId || null;

  if (targetChId && snapshot.chaptersById.has(targetChId)) {
    return targetChId;
  }
  if (targetVolId) {
    const vol = snapshot.volumes.find((v) => v.volume.id === targetVolId);
    if (vol && vol.chapters.length > 0) {
      return vol.chapters[0].chapter.id;
    }
  }
  const firstVolWithChapter = snapshot.volumes.find((v) => v.chapters.length > 0);
  return firstVolWithChapter ? firstVolWithChapter.chapters[0].chapter.id : null;
}

export function buildLibraryPayloadFromSnapshot(
  snapshot: CollabLibrarySnapshot,
  options: {
    isOwner: boolean;
    isGuestViewer: boolean;
    canUseDocs: boolean;
    settings: PlatformSettingsRecord;
    mode?: 'index' | 'full';
    volumeId?: string | null;
    chapterId?: string | null;
  }
) {
  const { isOwner, isGuestViewer, canUseDocs, settings, mode = 'full', volumeId, chapterId } =
    options;
  const isIndexMode = mode === 'index';
  const activeChapterId = isIndexMode
    ? resolveInitialChapterIdForSnapshot(snapshot, volumeId, chapterId)
    : null;

  const maskAsset = (asset: TeamUploadedAssetRecord): TeamUploadedAssetRecord => ({
    ...asset,
    uploaderEmail: maskEmailForViewer(asset.uploaderEmail, isGuestViewer),
  });

  const volumesPayload = snapshot.volumes.map((volEntry) => ({
    ...volEntry.volume,
    wordCount: volEntry.wordCount,
    domainLabelFa: volEntry.domainLabelFa,
    googleDoc: settings.volumeDocs[volEntry.volume.id] || null,
    pdfAssets: volEntry.pdfAssets.map(maskAsset),
    chapters: volEntry.chapters.map((chEntry) => {
      const includeUnits = !isIndexMode || chEntry.chapter.id === activeChapterId;
      return {
        ...chEntry.chapter,
        sourceOriginIds: chEntry.sourceOriginIds,
        wordCount: chEntry.wordCount,
        unitsCount: chEntry.unitsCount,
        unitsLoaded: includeUnits,
        units: includeUnits
          ? chEntry.units.map((u) => maskUnitForViewer(u, isGuestViewer))
          : [],
        contributors: maskContributorsForViewer(chEntry.contributors, isGuestViewer),
        recentBatches: chEntry.recentBatches,
      };
    }),
  }));

  return {
    volumes: volumesPayload,
    pdfAssets: snapshot.allPdfAssets.map(maskAsset),
    canUseDocs,
    isOwner,
    totalContributions: snapshot.totalContributions,
    activeChapterId,
    indexMode: isIndexMode,
    redirectMap: CANONICAL_CHAPTER_REDIRECT_MAP,
    canonicalVolumes: CANONICAL_VOLUMES_MAP,
  };
}

export function buildSingleChapterPayloadFromSnapshot(
  snapshot: CollabLibrarySnapshot,
  options: {
    chapterId: string;
    isGuestViewer: boolean;
  }
) {
  const { chapterId, isGuestViewer } = options;
  let entry = snapshot.chaptersById.get(chapterId);
  if (!entry) {
    const resolved = resolveCanonicalChapterTarget(
      CANONICAL_CHAPTER_REDIRECT_MAP[chapterId]?.legacyVolumeId || '',
      chapterId
    );
    if (resolved.targetChapterId) {
      entry = snapshot.chaptersById.get(resolved.targetChapterId);
    }
  }
  if (!entry) {
    for (const ch of snapshot.chaptersById.values()) {
      if (ch.sourceOriginIds.includes(chapterId)) {
        entry = ch;
        break;
      }
    }
  }
  if (!entry) return null;

  return {
    chapterId: entry.chapter.id,
    volumeId: entry.chapter.volumeId,
    title: entry.chapter.title,
    shortSummary: entry.chapter.shortSummary,
    sourceOriginIds: entry.sourceOriginIds,
    wordCount: entry.wordCount,
    unitsCount: entry.unitsCount,
    unitsLoaded: true,
    units: entry.units.map((u) => maskUnitForViewer(u, isGuestViewer)),
    contributors: maskContributorsForViewer(entry.contributors, isGuestViewer),
    recentBatches: entry.recentBatches,
  };
}

export function buildStructureAuditPayloadFromSnapshot(
  snapshot: CollabLibrarySnapshot,
  settings: PlatformSettingsRecord
) {
  const enrichedVolumes = snapshot.structureAuditReport.volumes.map((v) => ({
    ...v,
    googleDoc: settings.volumeDocs[v.id] || null,
  }));

  return {
    audit: {
      ...snapshot.structureAuditReport,
      volumes: enrichedVolumes,
    },
    redirectMap: CANONICAL_CHAPTER_REDIRECT_MAP,
    canonicalVolumes: CANONICAL_VOLUMES_MAP,
    driveRootFolderId: settings.driveRootFolderId,
    driveRootFolderName: settings.driveRootFolderName,
  };
}
