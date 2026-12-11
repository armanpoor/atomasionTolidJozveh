import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  listMasterChapters,
  listMasterKnowledgeUnits,
  listMasterVolumes,
  type MasterChapterRow,
  type MasterKnowledgeUnitRow,
  type MasterVolumeRow,
} from '../db/masterEncyclopediaRepository.ts';
import {
  getPlatformSettings,
  updatePlatformSettings,
} from '../db/collaborationRepository.ts';
import {
  buildSafeVolumeDocxFileName,
  compileEncyclopediaToDocxBuffer,
} from '../lib/masterEncyclopedia/masterExporters.ts';
import { ensureAllOfficialEncyclopediaIngested } from '../lib/masterEncyclopedia/combustionKnockEgtNetworkIngestor.ts';
import { getCachedCollabLibrarySnapshot } from './librarySnapshotService.ts';
import {
  CANONICAL_PROJECT_DRIVE_FOLDERS,
  fetchWithWorkspaceRetry,
  findDriveFileByNameInFolder,
  findOrCreateDriveFolder,
  inspectScopedDriveWorkspace,
  isWorkspaceAuthExpiredError,
  moveDriveFileToFolder,
  planDriveWorkspaceTidying,
  uploadFinalDocumentToDrive,
  verifyGoogleWorkspaceConnection,
  type CanonicalDriveBucketKey,
  type DriveOrganizationSyncResult,
  type DriveTidyingMovePlan,
  type WorkspaceFetchImpl,
} from '../lib/googleWorkspace.ts';
import type {
  DriveDocxSyncJobRecord,
  DriveDocxSyncVolumeItemState,
} from '../lib/collaboration/platformTypes.ts';

const DEFAULT_JOBS_STATE_FILE = path.resolve(
  process.cwd(),
  '.local-data',
  'drive-docx-sync-jobs.json'
);
const MAX_PERSISTED_JOBS = 15;

export interface DriveSyncVolumeSeed {
  volumeId: string;
  volumeNumber: number;
  title: string;
  docxFileName: string;
  googleDocId: string | null;
}

export interface DriveDocxSyncServiceDeps {
  stateFilePath?: string;
  fetchImpl?: WorkspaceFetchImpl;
  loadSyncContext?: () => Promise<{
    rootFolderId: string | null;
    rootFolderName: string;
    volumes: DriveSyncVolumeSeed[];
  }>;
  buildVolumeDocx?: (volumeId: string) => Promise<{
    bytes: Uint8Array;
    fileName: string;
  }>;
  updateSettingsRootFolder?: (patch: {
    driveRootFolderId: string;
    driveRootFolderName: string;
  }) => Promise<void>;
}

export function sanitizeGoogleWorkspaceToken(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (trimmed.length < 10 || trimmed.length > 4096) return null;
  if (/[\r\n\s]/.test(trimmed)) return null;
  return trimmed;
}

function yieldToEventLoop(): Promise<void> {
  return new Promise((resolve) => {
    setImmediate(resolve);
  });
}

function cloneJob(job: DriveDocxSyncJobRecord): DriveDocxSyncJobRecord {
  return JSON.parse(JSON.stringify(job)) as DriveDocxSyncJobRecord;
}

async function defaultLoadSyncContext(): Promise<{
  rootFolderId: string | null;
  rootFolderName: string;
  volumes: DriveSyncVolumeSeed[];
}> {
  const [settings, snapshot] = await Promise.all([
    getPlatformSettings(),
    getCachedCollabLibrarySnapshot(),
  ]);

  const volumes: DriveSyncVolumeSeed[] = snapshot.structureAuditReport.volumes.map((v) => ({
    volumeId: v.id,
    volumeNumber: v.volumeNumber,
    title: v.title,
    docxFileName: v.docxFileName,
    googleDocId: settings.volumeDocs[v.id]?.googleDocId || null,
  }));

  return {
    rootFolderId: settings.driveRootFolderId,
    rootFolderName: settings.driveRootFolderName || 'دیتابیس مرجع تخصصی خودرو',
    volumes,
  };
}

function createDefaultVolumeBuilder() {
  let cachedCorpusPromise: Promise<{
    volumes: MasterVolumeRow[];
    chapters: MasterChapterRow[];
    units: MasterKnowledgeUnitRow[];
  }> | null = null;

  const getCorpus = () => {
    if (!cachedCorpusPromise) {
      cachedCorpusPromise = (async () => {
        await ensureAllOfficialEncyclopediaIngested();
        const [volumes, chapters, units] = await Promise.all([
          listMasterVolumes(),
          listMasterChapters(),
          listMasterKnowledgeUnits(),
        ]);
        return { volumes, chapters, units };
      })();
    }
    return cachedCorpusPromise;
  };

  return async (volumeId: string): Promise<{ bytes: Uint8Array; fileName: string }> => {
    const corpus = await getCorpus();
    const targetVolume = corpus.volumes.find((v) => v.id === volumeId);
    if (!targetVolume) {
      throw new Error(`جلد مرجع با شناسه «${volumeId}» برای ساخت فایل Word یافت نشد.`);
    }
    const bytes = await compileEncyclopediaToDocxBuffer({
      volumes: corpus.volumes,
      chapters: corpus.chapters,
      units: corpus.units,
      volumeId,
    });
    const fileName = buildSafeVolumeDocxFileName(targetVolume);
    return { bytes, fileName };
  };
}

async function ensureExistingOrFreshRootFolder(params: {
  accessToken: string;
  candidateRootId: string | null;
  rootFolderName: string;
  fetchImpl?: WorkspaceFetchImpl;
}): Promise<{ id: string; name: string }> {
  const { accessToken, candidateRootId, rootFolderName, fetchImpl } = params;
  const trimmedId = candidateRootId?.trim() || '';
  if (trimmedId) {
    try {
      const checkRes = await fetchWithWorkspaceRetry(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(trimmedId)}?fields=id,name,trashed,mimeType`,
        { headers: { Authorization: `Bearer ${accessToken}` } },
        {
          contextLabelFa: 'بررسی پوشه ریشه پروژه در Google Drive',
          maxRetries: 1,
          timeoutMs: 15_000,
          fetchImpl,
        }
      );
      if (checkRes.ok) {
        const meta = (await checkRes.json().catch(() => null)) as {
          id?: string;
          name?: string;
          trashed?: boolean;
        } | null;
        if (meta?.id && !meta.trashed) {
          return {
            id: meta.id,
            name: meta.name || rootFolderName,
          };
        }
      }
    } catch (err) {
      if (isWorkspaceAuthExpiredError(err)) {
        throw err;
      }
      // Fall through to findOrCreateDriveFolder if existing folder ID is missing/inaccessible
    }
  }

  return findOrCreateDriveFolder({
    accessToken,
    folderName: rootFolderName,
    fetchImpl,
  });
}

export function createDriveDocxSyncJobManager(deps: DriveDocxSyncServiceDeps = {}) {
  const stateFilePath = deps.stateFilePath || DEFAULT_JOBS_STATE_FILE;
  const fetchImpl = deps.fetchImpl;
  const loadSyncContext = deps.loadSyncContext || defaultLoadSyncContext;
  const updateSettingsRootFolder =
    deps.updateSettingsRootFolder ||
    (async (patch) => {
      await updatePlatformSettings(patch);
    });

  // Google OAuth access tokens exist strictly in volatile RAM while executing,
  // never persisted to disk, SQL, or returned in API payloads.
  const activeTokens = new Map<string, string>();
  const runningPromises = new Map<string, Promise<void>>();
  const jobs = new Map<string, DriveDocxSyncJobRecord>();
  let loadedFromDisk = false;

  const persistJobs = (): void => {
    try {
      const dir = path.dirname(stateFilePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const ordered = Array.from(jobs.values())
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, MAX_PERSISTED_JOBS);

      const tempPath = `${stateFilePath}.tmp-${process.pid}`;
      fs.writeFileSync(tempPath, JSON.stringify({ jobs: ordered }, null, 2), 'utf8');
      fs.renameSync(tempPath, stateFilePath);
    } catch {
      // Non-fatal in ephemeral environments
    }
  };

  const ensureLoaded = (): void => {
    if (loadedFromDisk) return;
    loadedFromDisk = true;
    try {
      if (!fs.existsSync(stateFilePath)) return;
      const raw = fs.readFileSync(stateFilePath, 'utf8');
      const parsed = JSON.parse(raw) as { jobs?: DriveDocxSyncJobRecord[] } | null;
      if (!parsed || !Array.isArray(parsed.jobs)) return;

      let recoveredAny = false;
      for (const item of parsed.jobs) {
        if (!item || typeof item.id !== 'string' || !Array.isArray(item.volumes)) continue;
        // Never trust leftover 'running'/'queued' status after a server restart
        if ((item.status === 'running' || item.status === 'queued') && !runningPromises.has(item.id)) {
          const completedCount = item.volumes.filter((v) => v.status === 'completed').length;
          item.status = 'paused_needs_reauth';
          item.phase = 'paused_needs_reauth';
          item.messageFa = `فرآیند پس از راه‌اندازی مجدد سرور متوقف شد (${completedCount} از ${item.volumes.length} جلد ذخیره شده است). برای ادامه از جلد باقی‌مانده متصل شوید.`;
          item.updatedAt = new Date().toISOString();
          item.volumes = item.volumes.map((v) =>
            v.status === 'completed' ? v : { ...v, status: 'pending', error: undefined }
          );
          recoveredAny = true;
        }
        jobs.set(item.id, item);
      }
      if (recoveredAny) {
        persistJobs();
      }
    } catch {
      // Ignore corrupt snapshot file
    }
  };

  const runJobLoop = async (jobId: string): Promise<void> => {
    const job = jobs.get(jobId);
    const accessToken = activeTokens.get(jobId);
    if (!job || !accessToken) {
      return;
    }

    const touch = (patch: Partial<DriveDocxSyncJobRecord>) => {
      Object.assign(job, patch, { updatedAt: new Date().toISOString() });
      persistJobs();
    };

    const buildVolumeDocx = deps.buildVolumeDocx || createDefaultVolumeBuilder();

    try {
      touch({
        status: 'running',
        phase: 'verifying_drive',
        messageFa: 'در حال بررسی اعتبار اتصال و پوشه ریشه اختصاصی پروژه در Google Drive...',
        step: Math.max(1, job.step),
        errorMessage: null,
      });

      await verifyGoogleWorkspaceConnection({ accessToken, fetchImpl });

      if (!job.folderPrepDone || !job.foldersReady) {
        const rootFolder = await ensureExistingOrFreshRootFolder({
          accessToken,
          candidateRootId: job.rootFolderId,
          rootFolderName: job.rootFolderName,
          fetchImpl,
        });

        touch({
          rootFolderId: rootFolder.id,
          rootFolderName: rootFolder.name,
          phase: 'creating_folders',
          step: 2,
          messageFa: 'در حال ساخت و استانداردسازی ۵ پوشه مرجع در Google Drive...',
        });

        if (job.isOwnerJob && rootFolder.id) {
          await updateSettingsRootFolder({
            driveRootFolderId: rootFolder.id,
            driveRootFolderName: rootFolder.name,
          }).catch(() => undefined);
        }

        const wordDocx = await findOrCreateDriveFolder({
          accessToken,
          folderName: CANONICAL_PROJECT_DRIVE_FOLDERS.wordDocx,
          parentId: rootFolder.id,
          fetchImpl,
        });
        const googleDocs = await findOrCreateDriveFolder({
          accessToken,
          folderName: CANONICAL_PROJECT_DRIVE_FOLDERS.googleDocs,
          parentId: rootFolder.id,
          fetchImpl,
        });
        const winols = await findOrCreateDriveFolder({
          accessToken,
          folderName: CANONICAL_PROJECT_DRIVE_FOLDERS.winols,
          parentId: rootFolder.id,
          fetchImpl,
        });
        const pdfs = await findOrCreateDriveFolder({
          accessToken,
          folderName: CANONICAL_PROJECT_DRIVE_FOLDERS.pdfs,
          parentId: rootFolder.id,
          fetchImpl,
        });
        const reportsAndMedia = await findOrCreateDriveFolder({
          accessToken,
          folderName: CANONICAL_PROJECT_DRIVE_FOLDERS.reportsAndMedia,
          parentId: rootFolder.id,
          fetchImpl,
        });

        const foldersReady: Record<CanonicalDriveBucketKey, { id: string; name: string }> = {
          wordDocx,
          googleDocs,
          winols,
          pdfs,
          reportsAndMedia,
        };

        touch({
          foldersReady,
          phase: 'tidying_files',
          step: 3,
          messageFa: 'در حال اسکن عمیق و مرتب‌سازی فایل‌های موجود درون پوشه پروژه...',
        });

        const scannedItems = await inspectScopedDriveWorkspace({
          accessToken,
          rootFolderId: rootFolder.id,
          rootFolderName: rootFolder.name,
          fetchImpl,
        });

        const plan = planDriveWorkspaceTidying({
          rootFolderId: rootFolder.id,
          rootFolderName: rootFolder.name,
          items: scannedItems,
          volumeDocxTargets: job.volumes.map((v) => ({
            volumeId: v.volumeId,
            docxFileName: v.docxFileName,
          })),
        });

        const movedFiles: DriveTidyingMovePlan[] = [];
        for (const mv of plan.movesNeeded) {
          const destFolder = foldersReady[mv.targetBucket];
          if (!destFolder) continue;
          const moved = await moveDriveFileToFolder({
            accessToken,
            fileId: mv.fileId,
            folderId: destFolder.id,
            removeParentIds: [mv.currentParentId],
            fetchImpl,
          });
          if (moved) movedFiles.push(mv);
        }

        let googleDocsMovedCount = 0;
        for (const vol of job.volumes) {
          if (!vol.googleDocId) continue;
          const matchedItem = scannedItems.find((i) => i.id === vol.googleDocId);
          if (matchedItem && matchedItem.parentId === googleDocs.id) continue;
          const moved = await moveDriveFileToFolder({
            accessToken,
            fileId: vol.googleDocId,
            folderId: googleDocs.id,
            fetchImpl,
          });
          if (moved) googleDocsMovedCount += 1;
        }

        touch({
          folderPrepDone: true,
          filesMovedCount: movedFiles.length,
          movedFiles,
          googleDocsMovedCount,
          duplicatesFound: plan.duplicatesFound,
          totalFilesScannedBeforeSync: plan.totalFilesScanned,
          existingDocxByName: plan.existingDocxByName,
        });
      }

      const wordDocxFolder = job.foldersReady!.wordDocx;

      for (let i = 0; i < job.volumes.length; i++) {
        const vol = job.volumes[i];
        if (vol.status === 'completed') {
          continue;
        }

        vol.status = 'building_docx';
        vol.error = undefined;
        touch({
          phase: 'syncing_volumes',
          step: 4 + i,
          messageFa: `در حال ساخت فایل Word جلد ${vol.volumeNumber}: «${vol.title}» (${i + 1} از ${job.volumes.length})...`,
        });

        await yieldToEventLoop();
        const { bytes, fileName } = await buildVolumeDocx(vol.volumeId);
        const targetFileName = fileName || vol.docxFileName;

        vol.status = 'uploading_drive';
        touch({
          phase: 'syncing_volumes',
          step: 4 + i,
          messageFa: `در حال آپلود و به‌روزرسانی جلد ${vol.volumeNumber} در Google Drive (${i + 1} از ${job.volumes.length})...`,
        });

        let existing = job.existingDocxByName[targetFileName] || null;
        if (!existing) {
          const foundInFolder = await findDriveFileByNameInFolder({
            accessToken,
            fileName: targetFileName,
            folderId: wordDocxFolder.id,
            fetchImpl,
          });
          if (foundInFolder) {
            existing = {
              id: foundInFolder.id,
              name: foundInFolder.name,
              webViewLink:
                foundInFolder.webViewLink ||
                `https://drive.google.com/file/d/${encodeURIComponent(foundInFolder.id)}/view`,
              parentId: wordDocxFolder.id,
            };
          }
        }

        const uploadRes = await uploadFinalDocumentToDrive({
          accessToken,
          fileName: targetFileName,
          format: 'docx',
          data: bytes,
          existingFileId: existing?.id || null,
          folderId: wordDocxFolder.id,
          description: `نسخه رسمی و صفحه‌آرایی‌شده Word (.docx) — ${vol.title}`,
          fetchImpl,
        });

        if (existing && existing.parentId !== wordDocxFolder.id) {
          await moveDriveFileToFolder({
            accessToken,
            fileId: uploadRes.id,
            folderId: wordDocxFolder.id,
            removeParentIds: [existing.parentId],
            fetchImpl,
          });
        }

        vol.status = 'completed';
        vol.fileId = uploadRes.id;
        vol.docxFileName = uploadRes.name;
        vol.webViewLink =
          uploadRes.webViewLink ||
          `https://drive.google.com/file/d/${encodeURIComponent(uploadRes.id)}/view`;
        vol.sizeBytes = uploadRes.sizeBytes;
        vol.updated = uploadRes.updated;
        vol.completedAt = new Date().toISOString();
        persistJobs();
      }

      const docxSynced: DriveOrganizationSyncResult['docxSynced'] = job.volumes.map((v) => ({
        volumeId: v.volumeId,
        volumeNumber: v.volumeNumber,
        volumeTitle: v.title,
        fileName: v.docxFileName,
        fileId: v.fileId || '',
        webViewLink: v.webViewLink || '',
        sizeBytes: v.sizeBytes || 0,
        updated: Boolean(v.updated),
      }));

      const finalResult: DriveOrganizationSyncResult = {
        rootFolder: {
          id: job.rootFolderId || '',
          name: job.rootFolderName,
        },
        foldersReady: job.foldersReady!,
        filesMovedCount: job.filesMovedCount,
        movedFiles: job.movedFiles,
        docxSynced,
        googleDocsMovedCount: job.googleDocsMovedCount,
        duplicatesFound: job.duplicatesFound,
        totalFilesInsideProjectRootAfterSync:
          job.totalFilesScannedBeforeSync + docxSynced.filter((d) => !d.updated).length,
      };

      if (job.isOwnerJob && finalResult.rootFolder.id) {
        await updateSettingsRootFolder({
          driveRootFolderId: finalResult.rootFolder.id,
          driveRootFolderName: finalResult.rootFolder.name,
        }).catch(() => undefined);
      }

      touch({
        status: 'completed',
        phase: 'completed',
        step: job.totalSteps,
        messageFa: `مرتب‌سازی پوشه Google Drive و ساخت/آپلود ${docxSynced.length} جلد Word (.docx) با موفقیت کامل شد.`,
        result: finalResult,
        errorMessage: null,
        finishedAt: new Date().toISOString(),
      });
    } catch (err) {
      const completedCount = job.volumes.filter((v) => v.status === 'completed').length;
      if (isWorkspaceAuthExpiredError(err)) {
        job.volumes = job.volumes.map((v) =>
          v.status === 'completed' ? v : { ...v, status: 'pending', error: undefined }
        );
        touch({
          status: 'paused_needs_reauth',
          phase: 'paused_needs_reauth',
          messageFa: `نشست Google Drive در میانه کار منقضی شد (${completedCount} از ${job.volumes.length} جلد ذخیره شده است). برای ادامه خودکار از جلد باقی‌مانده دوباره متصل شوید.`,
          errorMessage:
            err instanceof Error ? err.message : 'نشست Google Drive منقضی شده است.',
        });
      } else {
        const errMsg =
          err instanceof Error
            ? err.message
            : 'خطا در اجرای خودکار ساخت فایل‌های Word و آپلود در Google Drive.';
        job.volumes = job.volumes.map((v) =>
          v.status === 'building_docx' || v.status === 'uploading_drive'
            ? { ...v, status: 'failed', error: errMsg }
            : v
        );
        touch({
          status: 'failed',
          phase: 'failed',
          messageFa: `عملیات روی یکی از جلدها متوقف شد (${completedCount} از ${job.volumes.length} جلد کامل شده). می‌توانید ادامه عملیات را مجدداً اجرا کنید.`,
          errorMessage: errMsg,
          finishedAt: new Date().toISOString(),
        });
      }
    } finally {
      activeTokens.delete(jobId);
      runningPromises.delete(jobId);
    }
  };

  const launchBackground = (jobId: string, accessToken: string) => {
    activeTokens.set(jobId, accessToken);
    const p = new Promise<void>((resolve) => {
      setImmediate(() => {
        runJobLoop(jobId).finally(resolve);
      });
    });
    runningPromises.set(jobId, p);
  };

  return {
    async startJob(params: {
      actorUid: string;
      actorEmail: string;
      isOwnerJob: boolean;
      accessToken: string;
      rootFolderId?: string | null;
      rootFolderName?: string;
    }): Promise<{ job: DriveDocxSyncJobRecord; startedNew: boolean }> {
      ensureLoaded();

      const existingActive = Array.from(jobs.values()).find(
        (j) =>
          (j.status === 'queued' || j.status === 'running') &&
          (j.actorUid === params.actorUid || (params.isOwnerJob && j.isOwnerJob))
      );
      if (existingActive) {
        return { job: cloneJob(existingActive), startedNew: false };
      }

      const ctx = await loadSyncContext();
      if (ctx.volumes.length === 0) {
        throw new Error('هیچ جلد مرجعی برای ساخت نسخه Word (.docx) یافت نشد.');
      }

      const resolvedRootId = params.rootFolderId?.trim() || ctx.rootFolderId || null;
      const resolvedRootName =
        params.rootFolderName?.trim() || ctx.rootFolderName || 'دیتابیس مرجع تخصصی خودرو';
      const nowIso = new Date().toISOString();
      const jobId = `drive-sync-${crypto.randomUUID().slice(0, 12)}`;

      const volumeItems: DriveDocxSyncVolumeItemState[] = ctx.volumes.map((v) => ({
        volumeId: v.volumeId,
        volumeNumber: v.volumeNumber,
        title: v.title,
        docxFileName: v.docxFileName,
        googleDocId: v.googleDocId,
        status: 'pending',
      }));

      const job: DriveDocxSyncJobRecord = {
        id: jobId,
        actorUid: params.actorUid,
        actorEmail: params.actorEmail,
        isOwnerJob: params.isOwnerJob,
        status: 'queued',
        phase: 'queued',
        messageFa:
          'کار در صف اجرای خودکار سرور قرار گرفت؛ ساخت و آپلود تمام جزوات در Google Drive آغاز شد.',
        step: 1,
        totalSteps: 3 + volumeItems.length,
        rootFolderId: resolvedRootId,
        rootFolderName: resolvedRootName,
        foldersReady: null,
        folderPrepDone: false,
        filesMovedCount: 0,
        movedFiles: [],
        googleDocsMovedCount: 0,
        duplicatesFound: [],
        totalFilesScannedBeforeSync: 0,
        existingDocxByName: {},
        volumes: volumeItems,
        result: null,
        errorMessage: null,
        createdAt: nowIso,
        updatedAt: nowIso,
        finishedAt: null,
      };

      jobs.set(jobId, job);
      persistJobs();
      launchBackground(jobId, params.accessToken);

      return { job: cloneJob(job), startedNew: true };
    },

    async resumeJob(params: {
      jobId: string;
      actorUid: string;
      isOwner: boolean;
      accessToken: string;
    }): Promise<{ job: DriveDocxSyncJobRecord; resumed: boolean }> {
      ensureLoaded();
      const job = jobs.get(params.jobId);
      if (!job) {
        throw new Error('کار مورد نظر برای ادامه یافت نشد.');
      }
      if (job.actorUid !== params.actorUid && !params.isOwner) {
        const err = new Error('اجازه دسترسی به این کار برای حساب کاربری شما وجود ندارد.');
        (err as { statusCode?: number }).statusCode = 403;
        throw err;
      }
      if (job.status === 'running' || job.status === 'queued') {
        return { job: cloneJob(job), resumed: false };
      }
      if (job.status === 'completed') {
        return { job: cloneJob(job), resumed: false };
      }

      job.status = 'queued';
      job.phase = 'queued';
      job.errorMessage = null;
      job.finishedAt = null;
      job.messageFa = 'در حال ازسرگیری خودکار عملیات از جلدهای باقی‌مانده در سرور...';
      job.updatedAt = new Date().toISOString();
      job.volumes = job.volumes.map((v) =>
        v.status === 'completed' ? v : { ...v, status: 'pending', error: undefined }
      );
      persistJobs();
      launchBackground(job.id, params.accessToken);

      return { job: cloneJob(job), resumed: true };
    },

    getLatestJobForUser(params: {
      actorUid: string;
      isOwner: boolean;
    }): DriveDocxSyncJobRecord | null {
      ensureLoaded();
      const candidates = Array.from(jobs.values()).filter((j) =>
        params.isOwner ? j.isOwnerJob || j.actorUid === params.actorUid : j.actorUid === params.actorUid
      );
      if (candidates.length === 0) return null;

      // Prefer any currently active job, then paused job, then most recently created job
      candidates.sort((a, b) => {
        const score = (j: DriveDocxSyncJobRecord) =>
          j.status === 'running' || j.status === 'queued'
            ? 3
            : j.status === 'paused_needs_reauth'
              ? 2
              : 1;
        const diff = score(b) - score(a);
        if (diff !== 0) return diff;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
      return cloneJob(candidates[0]);
    },

    getJobByIdForUser(params: {
      jobId: string;
      actorUid: string;
      isOwner: boolean;
    }): DriveDocxSyncJobRecord | null {
      ensureLoaded();
      const job = jobs.get(params.jobId);
      if (!job) return null;
      if (job.actorUid !== params.actorUid && !params.isOwner) {
        return null;
      }
      return cloneJob(job);
    },

    async waitForIdleForTests(): Promise<void> {
      const pending = Array.from(runningPromises.values());
      if (pending.length > 0) {
        await Promise.allSettled(pending);
      }
    },
  };
}

let defaultManager: ReturnType<typeof createDriveDocxSyncJobManager> | null = null;

export function getDefaultDriveDocxSyncJobManager() {
  if (!defaultManager) {
    defaultManager = createDriveDocxSyncJobManager();
  }
  return defaultManager;
}
