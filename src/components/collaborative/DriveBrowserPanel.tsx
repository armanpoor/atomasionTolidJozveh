import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  FileCode2,
  FileText,
  Folder,
  FolderCheck,
  FolderPlus,
  FolderSync,
  HardDrive,
  Image as ImageIcon,
  Loader2,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Table2,
  X,
} from 'lucide-react';
import { countDriveActiveFilters } from './secondaryPanelsLogic';
import type { ApiClient } from '../../lib/apiClient';
import type { TeamUploadedAssetRecord } from '../../lib/collaboration/platformTypes';
import {
  autoSyncWorkspaceFileToDrive,
  CANONICAL_PROJECT_DRIVE_FOLDERS,
  DOCX_MIME_TYPE,
  findOrCreateDriveFolder,
  isWorkspaceAuthExpiredError,
  listDriveFolderContents,
  verifyGoogleWorkspaceConnection,
  type DriveOrganizationSyncResult,
  type LiveDriveBrowserEntry,
} from '../../lib/googleWorkspace';
import type { DriveDocxSyncJobRecord } from '../../lib/collaboration/platformTypes';
import {
  DriveProjectSummaryModal,
  type ProjectVolumeSummaryItem,
} from './DriveProjectSummaryModal';
import type { WorkspaceConfirmRequest } from './WorkspaceConfirmModal';

type StructureAuditPayload = Awaited<
  ReturnType<ApiClient['getCollabLibraryStructureAudit']>
>['audit'];

interface Props {
  apiClient: ApiClient;
  workspaceAccessToken: string | null;
  workspaceError?: string | null;
  workspaceAccountEmail?: string | null;
  onConnectWorkspace: () => Promise<string | null>;
  onRequestWorkspaceConfirm?: (req: WorkspaceConfirmRequest) => void;
  onWorkspaceOrganized?: () => void;
  onOpenLibraryVolume?: (volumeId: string, chapterId?: string) => void;
  isOwner?: boolean;
  refreshSignal: number;
}

export const DriveBrowserPanel: React.FC<Props> = ({
  apiClient,
  workspaceAccessToken,
  workspaceError = null,
  workspaceAccountEmail = null,
  onConnectWorkspace,
  onRequestWorkspaceConfirm,
  onWorkspaceOrganized,
  onOpenLibraryVolume,
  isOwner = false,
  refreshSignal,
}) => {
  const [assets, setAssets] = useState<TeamUploadedAssetRecord[]>([]);
  const [driveRootFolderId, setDriveRootFolderId] = useState<string | null>(null);
  const [driveRootFolderName, setDriveRootFolderName] = useState('دیتابیس مرجع تخصصی خودرو');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Structure audit & per-volume Word (.docx) state
  const [structureAudit, setStructureAudit] = useState<StructureAuditPayload | null>(null);
  const [auditLoading, setAuditLoading] = useState(true);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [expandedVolumeId, setExpandedVolumeId] = useState<string | null>(null);
  const [downloadingVolId, setDownloadingVolId] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Google Drive Organization + Batch .docx Background Job state
  const [startingSync, setStartingSync] = useState(false);
  const [activeJob, setActiveJob] = useState<DriveDocxSyncJobRecord | null>(null);
  const [syncResult, setSyncResult] = useState<DriveOrganizationSyncResult | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const prevJobStatusRef = useRef<DriveDocxSyncJobRecord['status'] | null>(null);
  const syncBusy =
    startingSync ||
    activeJob?.status === 'queued' ||
    activeJob?.status === 'running';

  // Filters
  const [query, setQuery] = useState('');
  const [formatFilter, setFormatFilter] = useState('all');
  const [domainFilter, setDomainFilter] = useState('all');
  const [vehicleFilter, setVehicleFilter] = useState('');
  const [ecuFilter, setEcuFilter] = useState('');
  const [selectedFolderPath, setSelectedFolderPath] = useState<string>('all');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const activeFiltersCount = useMemo(
    () =>
      countDriveActiveFilters({
        formatFilter,
        domainFilter,
        vehicleFilter,
        ecuFilter,
      }),
    [formatFilter, domainFilter, vehicleFilter, ecuFilter]
  );

  // Inline PDF Preview inside Drive Browser
  const [previewPdfAsset, setPreviewPdfAsset] = useState<TeamUploadedAssetRecord | null>(null);
  const [previewPdfUrl, setPreviewPdfUrl] = useState<string | null>(null);
  const [loadingPdf, setLoadingPdf] = useState(false);
  const pdfRequestSeqRef = useRef(0);

  // Live Google Drive explorer state strictly scoped to Project Root
  const [liveEntries, setLiveEntries] = useState<LiveDriveBrowserEntry[]>([]);
  const [liveLoading, setLiveLoading] = useState(false);
  const [liveFolderId, setLiveFolderId] = useState<string | null>(null);
  const [liveFolderStack, setLiveFolderStack] = useState<Array<{ id: string; name: string }>>([]);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'indexed' | 'live_drive'>('indexed');
  const [isInsideProjectRoot, setIsInsideProjectRoot] = useState(false);
  const [creatingProjectRoot, setCreatingProjectRoot] = useState(false);

  // Project Contents & Estimated Pages Summary Modal
  const [showSummaryModal, setShowSummaryModal] = useState(false);
  const [libraryVolumes, setLibraryVolumes] = useState<ProjectVolumeSummaryItem[]>([]);

  const loadIndex = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiClient.getCollabDriveIndex({
        q: query.trim() || undefined,
        format: formatFilter,
        domain: domainFilter,
        vehicle: vehicleFilter.trim() || undefined,
        ecu: ecuFilter.trim() || undefined,
      });
      setAssets(res.assets);
      setDriveRootFolderId(res.driveRootFolderId);
      setDriveRootFolderName(res.driveRootFolderName || 'دیتابیس مرجع تخصصی خودرو');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در دریافت فهرست فایل‌ها.');
    } finally {
      setLoading(false);
    }
  };

  const loadStructureAudit = async () => {
    setAuditLoading(true);
    setAuditError(null);
    try {
      const res = await apiClient.getCollabLibraryStructureAudit();
      setStructureAudit(res.audit);
      if (res.driveRootFolderId) setDriveRootFolderId(res.driveRootFolderId);
      if (res.driveRootFolderName) setDriveRootFolderName(res.driveRootFolderName);

      setLibraryVolumes(
        res.audit.volumes.map((v) => ({
          id: v.id,
          volumeNumber: v.volumeNumber,
          title: v.title || `جلد ${v.volumeNumber}`,
          wordCount: v.wordCount || 0,
          chaptersCount: v.chaptersCount,
          docxFileName: v.docxFileName,
          googleDocUrl: v.googleDoc?.googleDocUrl || null,
        }))
      );
    } catch (err) {
      setAuditError(err instanceof Error ? err.message : 'خطا در دریافت ممیزی ساختار جزوات.');
    } finally {
      setAuditLoading(false);
    }
  };

  const applySyncedJobSnapshot = (job: DriveDocxSyncJobRecord | null) => {
    const prevStatus = prevJobStatusRef.current;
    setActiveJob(job);
    if (!job) {
      prevJobStatusRef.current = null;
      return;
    }
    prevJobStatusRef.current = job.status;

    if (job.rootFolderId) {
      setDriveRootFolderId(job.rootFolderId);
    }
    if (job.rootFolderName) {
      setDriveRootFolderName(job.rootFolderName);
    }

    if (job.status === 'completed' && job.result) {
      setSyncResult(job.result);
      setSyncError(null);
      if (prevStatus === 'queued' || prevStatus === 'running') {
        void loadIndex();
        void loadStructureAudit();
        if (viewMode === 'live_drive' && job.result.rootFolder.id) {
          setLiveFolderId(job.result.rootFolder.id);
          setLiveFolderStack([
            { id: job.result.rootFolder.id, name: job.result.rootFolder.name },
          ]);
          void loadLiveDrive(job.result.rootFolder.id);
        }
        onWorkspaceOrganized?.();
      }
    } else if (job.status === 'failed') {
      setSyncError(job.errorMessage || job.messageFa);
    } else if (job.status === 'paused_needs_reauth') {
      setSyncError(null);
    }
  };

  const loadActiveSyncJob = async () => {
    try {
      const res = await apiClient.getActiveCollabDriveDocxSyncJob();
      applySyncedJobSnapshot(res.job);
    } catch {
      // Non-fatal if background job endpoint unavailable
    }
  };

  useEffect(() => {
    setSelectedFolderPath('all');
    void loadIndex();
    void loadStructureAudit();
    void loadActiveSyncJob();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshSignal, formatFilter, domainFilter]);

  useEffect(() => {
    if (activeJob?.status !== 'queued' && activeJob?.status !== 'running') {
      return;
    }
    const timer = window.setInterval(() => {
      void loadActiveSyncJob();
    }, 2000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeJob?.id, activeJob?.status]);

  useEffect(() => {
    if (viewMode === 'live_drive' && workspaceAccessToken && liveFolderId) {
      void loadLiveDrive(liveFolderId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formatFilter]);

  useEffect(() => {
    return () => {
      if (previewPdfUrl && previewPdfUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewPdfUrl);
      }
    };
  }, [previewPdfUrl]);

  useEffect(() => {
    if (!previewPdfAsset) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        pdfRequestSeqRef.current += 1;
        setPreviewPdfAsset(null);
        setPreviewPdfUrl(null);
        setLoadingPdf(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewPdfAsset]);

  const folderGroups = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of assets) {
      const folder = a.driveFolderPath || `${driveRootFolderName}/عمومی`;
      counts.set(folder, (counts.get(folder) || 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [assets, driveRootFolderName]);

  const visibleAssets = useMemo(() => {
    if (selectedFolderPath === 'all') return assets;
    return assets.filter(
      (a) => (a.driveFolderPath || `${driveRootFolderName}/عمومی`) === selectedFolderPath
    );
  }, [assets, selectedFolderPath, driveRootFolderName]);

  const visibleFolderStats = useMemo(() => {
    let totalBytes = 0;
    let totalPages = 0;
    for (const a of visibleAssets) {
      totalBytes += a.sizeBytes || 0;
      const estPages =
        a.fileCategory === 'pdf'
          ? Math.max(1, Math.round((a.sizeBytes || 0) / 45000))
          : a.fileCategory === 'ols' || a.fileCategory === 'kp'
          ? 6
          : Math.max(1, Math.round((a.sizeBytes || 0) / 15000));
      totalPages += estPages;
    }
    return {
      count: visibleAssets.length,
      totalBytes,
      totalPages,
    };
  }, [visibleAssets]);

  const handleDownloadVolumeDocx = async (volumeId: string) => {
    setDownloadingVolId(volumeId);
    setActionNotice(null);
    try {
      const { bytes, fileName } = await apiClient.downloadCollabVolumeDocx(volumeId);
      const safeBytes = new Uint8Array(bytes.byteLength);
      safeBytes.set(bytes);
      const blob = new Blob([safeBytes.buffer], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);

      let driveSyncedNotice = '';
      if (workspaceAccessToken) {
        try {
          const uploadRes = await autoSyncWorkspaceFileToDrive({
            accessToken: workspaceAccessToken,
            rootFolderId: driveRootFolderId,
            rootFolderName: driveRootFolderName,
            bucket: 'wordDocx',
            fileName,
            mimeType: DOCX_MIME_TYPE,
            data: bytes,
            description: `خروجی صفحه‌آرایی‌شده Word (.docx) — ${fileName}`,
          });
          driveSyncedNotice = ` و در Google Drive (${uploadRes.folderPath}) ذخیره شد`;
        } catch (driveErr) {
          if (isWorkspaceAuthExpiredError(driveErr)) {
            const refreshed = await onConnectWorkspace();
            if (refreshed) {
              const uploadRes = await autoSyncWorkspaceFileToDrive({
                accessToken: refreshed,
                rootFolderId: driveRootFolderId,
                rootFolderName: driveRootFolderName,
                bucket: 'wordDocx',
                fileName,
                mimeType: DOCX_MIME_TYPE,
                data: bytes,
                description: `خروجی صفحه‌آرایی‌شده Word (.docx) — ${fileName}`,
              });
              driveSyncedNotice = ` و در Google Drive (${uploadRes.folderPath}) ذخیره شد`;
            }
          } else {
            console.warn('[DriveBrowser] Auto-sync volume docx failed:', driveErr);
          }
        }
      }

      setActionNotice(`نسخه Word (.docx) صفحه‌آرایی‌شده «${fileName}» آماده، دانلود${driveSyncedNotice} شد.`);
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'خطا در تولید و دانلود فایل Word.');
    } finally {
      setDownloadingVolId(null);
    }
  };

  const runDriveOrganizationFlow = async (token: string) => {
    const volumes = structureAudit?.volumes || [];
    if (volumes.length === 0) return;

    setStartingSync(true);
    setSyncError(null);
    setSyncResult(null);

    try {
      const res = await apiClient.startCollabDriveDocxSyncJob({
        accessToken: token,
        rootFolderId: driveRootFolderId,
        rootFolderName: driveRootFolderName,
      });
      prevJobStatusRef.current = res.job.status;
      setActiveJob(res.job);
      setActionNotice(
        'کار خودکار ساخت فایل‌های Word و آپلود در Google Drive روی سرور شروع شد؛ حتی اگر صفحه را ببندید، فرآیند تا پایان ادامه می‌یابد.'
      );
    } catch (err) {
      setSyncError(
        err instanceof Error
          ? err.message
          : 'خطا در شروع کار پس‌زمینه ساماندهی Google Drive و ساخت فایل‌های Word.'
      );
    } finally {
      setStartingSync(false);
    }
  };

  const handleResumeDriveSyncJob = async () => {
    if (!activeJob) return;
    setStartingSync(true);
    setSyncError(null);
    try {
      let token = workspaceAccessToken;
      if (token) {
        try {
          await verifyGoogleWorkspaceConnection({ accessToken: token });
        } catch (err) {
          if (isWorkspaceAuthExpiredError(err)) {
            token = await onConnectWorkspace();
          }
        }
      } else {
        token = await onConnectWorkspace();
      }
      if (!token) {
        setSyncError('توکن دسترسی به Google Drive دریافت نشد. لطفاً در پنجره گوگل تیک‌های دسترسی را تأیید فرمایید.');
        return;
      }

      const res = await apiClient.resumeCollabDriveDocxSyncJob(activeJob.id, token);
      prevJobStatusRef.current = res.job.status;
      setActiveJob(res.job);
      setActionNotice(
        'ادامه خودکار ساخت و آپلود جلدهای باقی‌مانده روی سرور از سر گرفته شد.'
      );
    } catch (err) {
      setSyncError(
        err instanceof Error ? err.message : 'خطا در ادامه عملیات ساخت و آپلود فایل‌های Word.'
      );
    } finally {
      setStartingSync(false);
    }
  };

  const handleOrganizeDriveAndSyncAllDocx = async () => {
    const volumes = structureAudit?.volumes || [];
    if (volumes.length === 0) return;

    let token = workspaceAccessToken;
    if (token) {
      try {
        await verifyGoogleWorkspaceConnection({ accessToken: token });
      } catch (err) {
        if (isWorkspaceAuthExpiredError(err)) {
          token = await onConnectWorkspace();
        }
      }
    } else {
      token = await onConnectWorkspace();
    }
    if (!token) {
      setSyncError('توکن دسترسی به Google Drive دریافت نشد. لطفاً روی دکمه «اتصال Google Drive» در بالای صفحه کلیک کرده و در پنجره گوگل تیک‌های دسترسی را فعال نمایید.');
      return;
    }
    const resolvedToken = token;

    const confirmReq: WorkspaceConfirmRequest = {
      title: 'مرتب‌سازی پوشه پروژه Google Drive و ساخت/به‌روزرسانی Word (.docx) همه جزوات',
      description:
        'این عملیات منحصراً داخل پوشه اختصاصی پروژه انجام می‌شود و پس از تأیید، به‌صورت کاملاً خودکار در سرور اجرا می‌گردد:',
      actionLabel: 'تأیید و شروع اجرای خودکار در سرور',
      details: [
        `پوشه ریشه ایزوله: «${driveRootFolderName}»`,
        `پوشه‌بندی ۵ بخشی استاندارد: ${CANONICAL_PROJECT_DRIVE_FOLDERS.wordDocx}، اسناد Docs، پروژه‌های WinOLS، منابع PDF و گزارش‌ها`,
        `ساخت و آپلود/به‌روزرسانی ${volumes.length} فایل Word (.docx) صفحه‌آرایی‌شده (جلد، فهرست، جداول و تصاویر فنی)`,
        'اجرای پیوسته روی سرور: با زدن دکمه تأیید، این پنجره بسته می‌شود و حتی در صورت بستن صفحه یا مرورگر، عملیات تا آپلود آخرین جلد در Google Drive ادامه می‌یابد.',
      ],
      onConfirm: () => runDriveOrganizationFlow(resolvedToken),
    };

    if (onRequestWorkspaceConfirm) {
      onRequestWorkspaceConfirm(confirmReq);
    } else {
      await runDriveOrganizationFlow(resolvedToken);
    }
  };

  const handleOpenInlinePdf = async (asset: TeamUploadedAssetRecord) => {
    const reqSeq = ++pdfRequestSeqRef.current;
    setPreviewPdfAsset(asset);
    setLoadingPdf(true);
    setPreviewPdfUrl(null);
    try {
      if (asset.hasLocalPdfPreview) {
        const blobUrl = await apiClient.fetchCollabPdfBlobUrl(asset.id);
        if (pdfRequestSeqRef.current !== reqSeq) {
          URL.revokeObjectURL(blobUrl);
          return;
        }
        setPreviewPdfUrl(blobUrl);
      } else if (asset.driveFileId) {
        if (pdfRequestSeqRef.current !== reqSeq) return;
        setPreviewPdfUrl(
          `https://drive.google.com/file/d/${encodeURIComponent(asset.driveFileId)}/preview`
        );
      } else {
        setPreviewPdfUrl(null);
      }
    } catch {
      if (pdfRequestSeqRef.current !== reqSeq) return;
      setPreviewPdfUrl(null);
    } finally {
      if (pdfRequestSeqRef.current === reqSeq) {
        setLoadingPdf(false);
      }
    }
  };

  /**
   * Strictly Scoped Live Drive Fetching:
   * NEVER queries with folderId = null or undefined!
   */
  const loadLiveDrive = async (targetFolderId: string, tokenOverride?: string | null) => {
    const token = tokenOverride || workspaceAccessToken;
    if (!token || !targetFolderId) return;
    setLiveLoading(true);
    setLiveError(null);
    try {
      const entries = await listDriveFolderContents({
        accessToken: token,
        folderId: targetFolderId,
        searchQuery: query.trim(),
        extensionFilter: formatFilter,
      });
      setLiveEntries(entries);
      setIsInsideProjectRoot(true);
    } catch (err) {
      if (isWorkspaceAuthExpiredError(err)) {
        const refreshed = await onConnectWorkspace();
        if (refreshed) {
          try {
            const retried = await listDriveFolderContents({
              accessToken: refreshed,
              folderId: targetFolderId,
              searchQuery: query.trim(),
              extensionFilter: formatFilter,
            });
            setLiveEntries(retried);
            setIsInsideProjectRoot(true);
            return;
          } catch (retryErr) {
            setLiveError(
              retryErr instanceof Error
                ? retryErr.message
                : 'خطا در خواندن پوشه اختصاصی پروژه در Google Drive.'
            );
            return;
          }
        }
      }
      setLiveError(err instanceof Error ? err.message : 'خطا در خواندن پوشه اختصاصی پروژه در Google Drive.');
    } finally {
      setLiveLoading(false);
    }
  };

  const handleSwitchToLiveDrive = async () => {
    setViewMode('live_drive');
    setLiveError(null);
    let token = workspaceAccessToken;
    if (token) {
      try {
        await verifyGoogleWorkspaceConnection({ accessToken: token });
      } catch (err) {
        if (isWorkspaceAuthExpiredError(err)) {
          token = await onConnectWorkspace();
        }
      }
    } else {
      token = await onConnectWorkspace();
    }
    if (!token) return;

    if (driveRootFolderId) {
      setLiveFolderId(driveRootFolderId);
      setLiveFolderStack([{ id: driveRootFolderId, name: driveRootFolderName }]);
      await loadLiveDrive(driveRootFolderId, token);
    } else {
      setIsInsideProjectRoot(false);
      setLiveFolderStack([]);
      setLiveEntries([]);
    }
  };

  const handleSelectOrCreateProjectRoot = async () => {
    let token = workspaceAccessToken;
    if (!token) {
      token = await onConnectWorkspace();
      if (!token) return;
    }

    setCreatingProjectRoot(true);
    setLiveError(null);
    try {
      let folder: { id: string; name: string };
      try {
        folder = await findOrCreateDriveFolder({
          accessToken: token,
          folderName: driveRootFolderName || 'دیتابیس مرجع تخصصی خودرو',
        });
      } catch (err) {
        if (isWorkspaceAuthExpiredError(err)) {
          const refreshed = await onConnectWorkspace();
          if (!refreshed) throw err;
          token = refreshed;
          folder = await findOrCreateDriveFolder({
            accessToken: token,
            folderName: driveRootFolderName || 'دیتابیس مرجع تخصصی خودرو',
          });
        } else {
          throw err;
        }
      }
      setDriveRootFolderId(folder.id);
      setDriveRootFolderName(folder.name);
      setLiveFolderId(folder.id);
      setLiveFolderStack([{ id: folder.id, name: folder.name }]);
      await loadLiveDrive(folder.id, token);
    } catch (err) {
      setLiveError(err instanceof Error ? err.message : 'خطا در ایجاد یا اتصال پوشه پروژه.');
    } finally {
      setCreatingProjectRoot(false);
    }
  };

  const totalQuickPages = useMemo(() => {
    if (structureAudit) {
      return Math.max(structureAudit.totalEstimatedPages, 1);
    }
    const volPages = libraryVolumes.reduce(
      (sum, v) => sum + (v.wordCount > 0 ? Math.round(v.wordCount / 250) : 0),
      0
    );
    return Math.max(1, volPages);
  }, [structureAudit, libraryVolumes]);

  return (
    <div className="space-y-5" dir="rtl">
      {/* Top Header Card */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1E3A5F]/10 dark:bg-[#7EB3F5]/15 text-[#1E3A5F] dark:text-[#7EB3F5]">
            <HardDrive className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#1A1816] dark:text-[#E8ECF2]">
              مدیریت فایل‌ها، ممیزی ساختار جزوات و Google Drive
            </h2>
            <p className="text-xs text-[#6B645B] dark:text-[#8E9BB0]">
              پوشه ریشه پروژه: <span className="font-semibold text-[#1E3A5F] dark:text-[#7EB3F5]">«{driveRootFolderName}»</span> · ایزوله کامل از سایر فایل‌های شخصی
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="drive-connection-status-btn"
            onClick={() => void onConnectWorkspace()}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
              workspaceAccessToken
                ? 'border-[#C5DEC9] dark:border-[#244B34] bg-[#EFF8F1] dark:bg-[#13291D] text-[#14532D] dark:text-[#6EE7B7]'
                : 'border-[#E6B8B8] dark:border-[#5C2626] bg-[#FDF2F2] dark:bg-[#2D1616] text-[#9A2E1A] dark:text-[#FCA5A5] hover:bg-[#FCE8E6]'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            <span>
              {workspaceAccessToken
                ? `متصل به Google Drive${workspaceAccountEmail ? ` (${workspaceAccountEmail})` : ''}`
                : 'اتصال Google Drive برقرار نیست — کلیک برای اتصال'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowSummaryModal(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-[#1E3A5F]/20 dark:border-[#7EB3F5]/25 bg-[#1E3A5F]/5 dark:bg-[#7EB3F5]/10 px-3.5 py-2 text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#1E3A5F]/15 hover:border-[#1E3A5F]/40 dark:hover:border-[#4F8FEA]/60 transition-colors cursor-pointer"
          >
            <BookOpen className="h-4 w-4 text-[#1E3A5F] dark:text-[#7EB3F5]" />
            <span>خلاصه محتواها و تخمین صفحات</span>
            <span className="rounded-full bg-[#1E3A5F] dark:bg-[#2B5B9E] px-2 py-0.5 text-[11px] font-mono font-normal text-white">
              {totalQuickPages.toLocaleString('fa-IR')} ص
            </span>
          </button>

          <div className="flex max-w-full flex-wrap rounded-xl border border-[#E2DDD3] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] p-1 text-xs font-medium sm:inline-flex">
            <button
              type="button"
              onClick={() => setViewMode('indexed')}
              className={`rounded-lg px-3 py-1.5 transition-colors cursor-pointer ${
                viewMode === 'indexed'
                  ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white font-bold'
                  : 'text-[#4A453F] dark:text-[#B8C4D6] hover:text-[#1A1816] dark:hover:text-[#E8ECF2]'
              }`}
            >
              کاتالوگ و ساختار جزوات ({assets.length})
            </button>
            <button
              type="button"
              onClick={() => void handleSwitchToLiveDrive()}
              className={`rounded-lg px-3 py-1.5 transition-colors cursor-pointer ${
                viewMode === 'live_drive'
                  ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white font-bold'
                  : 'text-[#4A453F] dark:text-[#B8C4D6] hover:text-[#1A1816] dark:hover:text-[#E8ECF2]'
              }`}
            >
              مرور زنده Google Drive
            </button>
          </div>
        </div>
      </div>

      {/* Workspace Authentication Notice / Error Banner */}
      {workspaceError && (
        <div className="flex items-start gap-3 rounded-2xl border border-[#F5C2C7] dark:border-[#842029] bg-[#F8D7DA] dark:bg-[#2C0B0E] p-4 text-xs text-[#842029] dark:text-[#EA868F]">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <div className="flex-1 space-y-1">
            <p className="font-bold">وضعیت اتصال به Google Drive / Docs:</p>
            <p>{workspaceError}</p>
          </div>
          <button
            type="button"
            onClick={() => void onConnectWorkspace()}
            className="shrink-0 rounded-xl bg-[#842029] dark:bg-[#EA868F] px-3 py-1.5 font-bold text-white dark:text-[#2C0B0E] hover:opacity-90 transition-opacity cursor-pointer"
          >
            اتصال مجدد با تأیید تیک‌ها
          </button>
        </div>
      )}

      {/* Deep Structure Audit + Word (.docx) Package Manager + Google Drive Organizer */}
      <section
        data-testid="structure-audit-docx-panel"
        className="rounded-2xl border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] p-5 shadow-xs space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EFEAE0] dark:border-[#222D3D] pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <FileCheck2 className="h-4 w-4 text-[#1E3A5F] dark:text-[#7EB3F5]" />
              <h3 className="text-sm font-extrabold text-[#1A1816] dark:text-[#E8ECF2]">
                ممیزی عمیق ساختار جزوات و آماده‌سازی نسخه Word (.docx) همه مجلدات
              </h3>
            </div>
            <p className="text-xs text-[#6B645B] dark:text-[#8E9BB0]">
              بررسی دقیق فصل‌ها، جداول، تصاویر فنی و ساخت نسخه چاپی Word (.docx) دارای صفحه جلد، فهرست مطالب، کادرهای مهندسی و استاندارد راست‌چین برای هر جلد + مرتب‌سازی پوشه‌بندی ۵گانه Google Drive.
            </p>
          </div>

          <button
            type="button"
            data-testid="organize-drive-docx-btn"
            disabled={syncBusy || auditLoading || !structureAudit?.volumes.length}
            onClick={() => void handleOrganizeDriveAndSyncAllDocx()}
            className="inline-flex max-w-full items-center justify-center gap-2 rounded-xl bg-[#1E3A5F] dark:bg-[#2B5B9E] px-4 py-2.5 text-center text-xs font-bold leading-relaxed text-white hover:bg-[#162C49] dark:hover:bg-[#356CB8] disabled:opacity-50 transition-colors cursor-pointer sm:whitespace-nowrap"
          >
            {syncBusy ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
            ) : (
              <FolderSync className="h-4 w-4 shrink-0" />
            )}
            <span>مرتب‌سازی Google Drive و ساخت/به‌روزرسانی Word (.docx) همه جزوات</span>
          </button>
        </div>

        {/* Live Server Background Job Progress & Resume Controls */}
        {activeJob && (activeJob.status === 'queued' || activeJob.status === 'running') && (
          <div
            data-testid="drive-sync-background-progress"
            className="rounded-xl border border-[#C9D8E8] dark:border-[#2B4363] bg-[#F3F7FB] dark:bg-[#152030] p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#1E3A5F] dark:text-[#7EB3F5]">
              <span className="flex items-center gap-2">
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                <span>{activeJob.messageFa}</span>
              </span>
              <span className="font-mono tabular-nums">
                {activeJob.step} / {activeJob.totalSteps}
              </span>
            </div>

            <div className="h-2 w-full overflow-hidden rounded-full bg-[#DCE6F2] dark:bg-[#1E2E45]">
              <div
                className="h-full bg-[#1E3A5F] dark:bg-[#3B82F6] transition-all duration-300"
                style={{
                  width: `${Math.min(100, Math.round((activeJob.step / Math.max(1, activeJob.totalSteps)) * 100))}%`,
                }}
              />
            </div>

            <div className="flex items-center gap-2 rounded-lg border border-[#BBD0E6] dark:border-[#263C5A] bg-white/80 dark:bg-[#0F1722] px-3 py-2 text-[11px] font-medium text-[#1E3A5F] dark:text-[#93C5FD]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#16A34A]" />
              <span>
                فرآیند ساخت فایل‌های Word و آپلود در Google Drive به‌صورت خودکار روی سرور در حال اجراست؛ حتی اگر این صفحه یا مرورگر را ببندید، مراحل تا آخرین جلد ادامه می‌یابد.
              </span>
            </div>

            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-5">
              {activeJob.volumes.map((v) => {
                const statusLabel =
                  v.status === 'completed'
                    ? 'آپلود شد'
                    : v.status === 'uploading_drive'
                      ? 'در حال آپلود Drive...'
                      : v.status === 'building_docx'
                        ? 'در حال ساخت Word...'
                        : v.status === 'failed'
                          ? 'خطا'
                          : 'در صف';
                const statusBadgeClass =
                  v.status === 'completed'
                    ? 'border-[#BFE0C9] bg-[#F1FAF3] dark:bg-[#112A1E] text-[#14532D] dark:text-[#6EE7B7]'
                    : v.status === 'building_docx' || v.status === 'uploading_drive'
                      ? 'border-[#93C5FD] bg-[#EFF6FF] dark:bg-[#1A2D46] text-[#1E3A5F] dark:text-[#93C5FD]'
                      : v.status === 'failed'
                        ? 'border-[#FCA5A5] bg-[#FDF2F2] dark:bg-[#2D1616] text-[#991B1B] dark:text-[#FCA5A5]'
                        : 'border-[#DCE3EC] dark:border-[#263142] bg-white/70 dark:bg-[#111824] text-[#5A544C] dark:text-[#8E9BB0]';
                return (
                  <div
                    key={v.volumeId}
                    className={`flex items-center justify-between gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] ${statusBadgeClass}`}
                  >
                    <span className="truncate font-semibold">جلد {v.volumeNumber}</span>
                    <span className="shrink-0 font-medium">{statusLabel}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeJob && (activeJob.status === 'paused_needs_reauth' || activeJob.status === 'failed') && (
          <div
            data-testid="drive-sync-resume-banner"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E9D7B0] dark:border-[#6B501B] bg-[#FCF7EA] dark:bg-[#2A2010] px-4 py-3 text-xs text-[#78350F] dark:text-[#FCD34D]"
          >
            <div className="flex items-start gap-2 min-w-0">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-[#B45309] dark:text-[#FCD34D]" />
              <div className="space-y-1">
                <div className="font-bold">{activeJob.messageFa}</div>
                {activeJob.errorMessage && (
                  <div className="text-[11px] opacity-90">{activeJob.errorMessage}</div>
                )}
              </div>
            </div>
            <button
              type="button"
              data-testid="resume-drive-docx-job-btn"
              disabled={startingSync}
              onClick={() => void handleResumeDriveSyncJob()}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#1E3A5F] dark:bg-[#2B5B9E] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#162C49] disabled:opacity-50 cursor-pointer"
            >
              {startingSync ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              <span>تمدید اتصال و ادامه از جلد باقی‌مانده</span>
            </button>
          </div>
        )}

        {syncError &&
          activeJob?.status !== 'paused_needs_reauth' &&
          activeJob?.status !== 'failed' && (
            <div className="rounded-xl border border-[#E6B8B8] dark:border-[#5C2626] bg-[#FDF2F2] dark:bg-[#2D1616] px-4 py-3 text-xs text-[#8C2D2D] dark:text-[#FCA5A5]">
              {syncError}
            </div>
          )}

        {actionNotice && (
          <div className="rounded-xl border border-[#C9D8E8] bg-[#F3F7FB] dark:bg-[#152030] px-4 py-2.5 text-xs font-medium text-[#1E3A5F] dark:text-[#7EB3F5]">
            {actionNotice}
          </div>
        )}

        {syncResult && (
          <div className="rounded-xl border border-[#BFE0C9] bg-[#F1FAF3] dark:bg-[#161D27] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#14532D] dark:text-[#6EE7B7]">
                <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
                <span>
                  پوشه «{syncResult.rootFolder.name}» با موفقیت مرتب‌سازی شد و {syncResult.docxSynced.length} جلد با فرمت Word (.docx) ذخیره/به‌روزرسانی گردید.
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#166534]">
                <span>فایل‌های جابه‌جاشده: {syncResult.filesMovedCount}</span>
                <span>اسناد Docs منتقل‌شده: {syncResult.googleDocsMovedCount}</span>
                {syncResult.duplicatesFound.length > 0 && (
                  <span className="font-semibold text-[#9A3412] dark:text-[#FCA5A5]">
                    فایل‌های هم‌نام بررسی‌شده: {syncResult.duplicatesFound.length}
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {syncResult.docxSynced.map((doc) => (
                <a
                  key={doc.fileId}
                  href={doc.webViewLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#C7E6CF] bg-white dark:bg-[#161D27] px-3 py-2 text-xs hover:bg-[#FAFDFB] dark:hover:bg-[#232E3E]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 font-bold text-[#1A1816] dark:text-[#E8ECF2]" dir="rtl">
                      <span className="truncate">{doc.fileName.replace(/\.docx$/i, '')}</span>
                      <span
                        dir="ltr"
                        className="shrink-0 rounded bg-[#EEF3F8] dark:bg-[#172436] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5]"
                      >
                        .docx
                      </span>
                    </div>
                    <div className="text-[10px] text-[#166534]">
                      {doc.updated ? 'به‌روزرسانی‌شده در درایو' : 'ایجادشده در پوشه Word'} ·{' '}
                      {(doc.sizeBytes / 1024).toFixed(0)} KB
                    </div>
                  </div>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                </a>
              ))}
            </div>
          </div>
        )}

        {/* Audit Stats & Per-Volume Deliverables */}
        {auditLoading ? (
          <div className="flex items-center justify-center py-8 text-xs text-[#6B645B] dark:text-[#8E9BB0]">
            <Loader2 className="ml-2 h-4 w-4 animate-spin text-[#1E3A5F] dark:text-[#7EB3F5]" />
            در حال ممیزی ساختار همه جلدها و فصل‌های مرجع...
          </div>
        ) : auditError ? (
          <div className="rounded-xl bg-[#FDF2F2] dark:bg-[#2D1616] p-3 text-xs text-[#8C2D2D] dark:text-[#FCA5A5]">{auditError}</div>
        ) : structureAudit ? (
          <div className="space-y-4">
            {/* 4 KPI Strip */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] px-3.5 py-2.5">
                <div className="text-[11px] font-semibold text-[#6B645B] dark:text-[#8E9BB0]">کل مجلدات و فایل Word</div>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="font-mono text-lg font-black text-[#1E3A5F] dark:text-[#7EB3F5]">
                    {structureAudit.totalVolumes.toLocaleString('fa-IR')}
                  </span>
                  <span className="text-xs text-[#4A453F] dark:text-[#B8C4D6]">جلد با فایل .docx اختصاصی</span>
                </div>
              </div>

              <div className="rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] px-3.5 py-2.5">
                <div className="text-[11px] font-semibold text-[#6B645B] dark:text-[#8E9BB0]">پوشش فصل‌های مجلدات</div>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="font-mono text-lg font-black text-[#059669] dark:text-[#34D399]">
                    {structureAudit.populatedChapters.toLocaleString('fa-IR')}
                  </span>
                  <span className="text-xs text-[#4A453F] dark:text-[#B8C4D6]">
                    فصل غنی از {structureAudit.totalChapters.toLocaleString('fa-IR')} فصل کل
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] px-3.5 py-2.5">
                <div className="text-[11px] font-semibold text-[#6B645B] dark:text-[#8E9BB0]">حجم محتوا و تخمین چاپ</div>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="font-mono text-lg font-black text-[#1A1816] dark:text-[#E8ECF2]">
                    {structureAudit.totalEstimatedPages.toLocaleString('fa-IR')}
                  </span>
                  <span className="text-xs text-[#4A453F] dark:text-[#B8C4D6]">
                    صفحه ({structureAudit.totalWords.toLocaleString('fa-IR')} کلمه)
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] px-3.5 py-2.5">
                <div className="text-[11px] font-semibold text-[#6B645B] dark:text-[#8E9BB0]">مدیا، جداول و نقشه‌ها</div>
                <div className="mt-1 flex items-baseline gap-2 text-xs text-[#3E3934] dark:text-[#CBD5E1]">
                  <span className="inline-flex items-center gap-1 font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                    <ImageIcon className="h-3.5 w-3.5" />
                    {structureAudit.totalImages.toLocaleString('fa-IR')} تصویر
                  </span>
                  <span className="inline-flex items-center gap-1 font-bold text-[#9B6F12] dark:text-[#FBBF24]">
                    <Table2 className="h-3.5 w-3.5" />
                    {structureAudit.totalVisualPayloads.toLocaleString('fa-IR')} گراف/جدول
                  </span>
                </div>
              </div>
            </div>

            {structureAudit.missingVolumeNumbers.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E9D7B0] bg-[#FCF7EA] dark:bg-[#2A2010] px-4 py-2.5 text-xs text-[#78350F] dark:text-[#FCD34D]">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-[#B45309] dark:text-[#FCD34D]" />
                  <span>
                    یافته ممیزی ساختار: در شماره‌گذاری مجلدات، شماره‌های{' '}
                    <span className="font-bold">
                      {structureAudit.missingVolumeNumbers.map((n) => `جلد ${n}`).join(' و ')}
                    </span>{' '}
                    در فهرست فعلی ایجاد نشده‌اند ({structureAudit.totalVolumes} جلد فعال در کتابخانه ثبت شده است) و{' '}
                    {structureAudit.outlineOnlyChapters.toLocaleString('fa-IR')} فصل به‌صورت سرفصل ساختاریافته آماده تکمیل هستند.
                  </span>
                </div>
              </div>
            )}

            {/* Per-Volume Deliverable Rows */}
            <div className="overflow-x-auto mobile-responsive-table-container touch-pan-x rounded-xl border border-[#EAE4D9] dark:border-[#263142]">
              <table className="w-full text-right text-xs">
                <thead className="bg-[#FAF9F6] dark:bg-[#0D1117] text-[#5A544C] dark:text-[#A8B3C5]">
                  <tr className="border-b border-[#EAE4D9] dark:border-[#263142]">
                    <th className="px-3 py-2.5 font-bold">جلد و عنوان جزوه</th>
                    <th className="px-3 py-2.5 font-bold">وضعیت فصل‌ها</th>
                    <th className="px-3 py-2.5 font-bold">مدیا و حجم</th>
                    <th className="px-3 py-2.5 font-bold">فایل Word استاندارد (.docx)</th>
                    <th className="px-3 py-2.5 font-bold text-left">اقدامات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0ECE1] dark:divide-[#222D3D]">
                  {structureAudit.volumes.map((vol) => {
                    const isExpanded = expandedVolumeId === vol.id;
                    const isDownloading = downloadingVolId === vol.id;
                    return (
                      <React.Fragment key={vol.id}>
                        <tr className="hover:bg-[#FAF9F6]/70 dark:hover:bg-[#232E3E]/70">
                          <td className="px-3 py-3">
                            <button
                              type="button"
                              onClick={() => setExpandedVolumeId(isExpanded ? null : vol.id)}
                              className="flex items-center gap-2 text-right cursor-pointer"
                            >
                              {isExpanded ? (
                                <ChevronDown className="h-4 w-4 shrink-0 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                              ) : (
                                <ChevronLeft className="h-4 w-4 shrink-0 text-[#8C8375] dark:text-[#7D8A9E]" />
                              )}
                              <div>
                                <div className="font-bold text-[#1A1816] dark:text-[#E8ECF2]">{vol.title}</div>
                                <div className="text-[11px] text-[#6B645B] dark:text-[#8E9BB0]">{vol.domainLabelFa}</div>
                              </div>
                            </button>
                          </td>

                          <td className="px-3 py-3 tabular-nums">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                                  vol.populatedChaptersCount === vol.chaptersCount
                                    ? 'bg-[#EFF8F1] dark:bg-[#112A1E] text-[#1F6B43] dark:text-[#6EE7B7]'
                                    : vol.populatedChaptersCount > 0
                                      ? 'bg-[#EFF6FF] dark:bg-[#172436] text-[#1E3A5F] dark:text-[#7EB3F5]'
                                      : 'bg-[#FCF7EA] dark:bg-[#2A2010] text-[#78350F] dark:text-[#FCD34D]'
                                }`}
                              >
                                {vol.populatedChaptersCount} غنی / {vol.chaptersCount} فصل
                              </span>
                              {vol.outlineOnlyChaptersCount > 0 && (
                                <span className="text-[10px] text-[#7A7267] dark:text-[#8E9BB0]">
                                  ({vol.outlineOnlyChaptersCount} سرفصل پایه)
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="px-3 py-3 tabular-nums text-[#4A453F] dark:text-[#B8C4D6]">
                            <div>
                              {vol.estimatedPages.toLocaleString('fa-IR')} صفحه ·{' '}
                              {vol.wordCount.toLocaleString('fa-IR')} کلمه
                            </div>
                            {(vol.imagesCount > 0 || vol.visualPayloadsCount > 0) && (
                              <div className="text-[10px] text-[#1E3A5F] dark:text-[#7EB3F5]">
                                {vol.imagesCount} تصویر · {vol.visualPayloadsCount} گراف/جدول
                              </div>
                            )}
                          </td>

                          <td className="px-3 py-3 max-w-[280px]">
                            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#1E3A5F] dark:text-[#7EB3F5]" dir="rtl">
                              <span className="truncate" title={vol.docxFileName}>
                                {vol.docxFileName.replace(/\.docx$/i, '')}
                              </span>
                              <span
                                dir="ltr"
                                className="shrink-0 rounded bg-[#EEF3F8] dark:bg-[#172436] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5]"
                              >
                                .docx
                              </span>
                            </div>
                            <div className="mt-0.5 text-[10px] text-[#6B645B] dark:text-[#8E9BB0]">
                              جلد + فهرست مطالب + صفحه‌آرایی RTL
                            </div>
                          </td>

                          <td className="px-3 py-3 text-left">
                            <div className="flex flex-wrap items-center justify-end gap-1.5">
                              <button
                                type="button"
                                data-testid={`download-docx-${vol.id}`}
                                disabled={isDownloading}
                                onClick={() => void handleDownloadVolumeDocx(vol.id)}
                                className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#1E3A5F]/30 dark:border-[#7EB3F5]/35 bg-[#F3F6FA] dark:bg-[#152030] px-2.5 py-1.5 text-[11px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:bg-[#E7EEF7] dark:hover:bg-[#1F314A] disabled:opacity-50 cursor-pointer"
                              >
                                {isDownloading ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <Download className="h-3 w-3" />
                                )}
                                <span>دانلود Word</span>
                              </button>

                              {onOpenLibraryVolume && (
                                <button
                                  type="button"
                                  onClick={() => onOpenLibraryVolume(vol.id)}
                                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#D8D2C5] dark:border-[#334155] bg-white dark:bg-[#161D27] px-2.5 py-1.5 text-[11px] font-medium text-[#3E3934] dark:text-[#CBD5E1] hover:bg-[#FAF9F6] dark:hover:bg-[#232E3E] cursor-pointer"
                                >
                                  <BookOpen className="h-3 w-3" />
                                  <span>مطالعه</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>

                        {isExpanded && (
                          <tr className="bg-[#FAF9F6] dark:bg-[#0D1117]">
                            <td colSpan={5} className="px-5 py-3">
                              <div className="space-y-2">
                                <div className="text-[11px] font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                                  ساختار تفکیکی فصل‌های {vol.title} ({vol.chapters.length} فصل):
                                </div>
                                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                                  {vol.chapters.map((ch, cIdx) => (
                                    <button
                                      key={ch.id}
                                      type="button"
                                      onClick={() => onOpenLibraryVolume?.(vol.id, ch.id)}
                                      className="flex items-center justify-between gap-2 rounded-lg border border-[#E6E0D4] dark:border-[#263142] bg-white dark:bg-[#161D27] px-3 py-2 text-right hover:border-[#1E3A5F]/40 dark:hover:border-[#4F8FEA]/60 cursor-pointer"
                                    >
                                      <span className="truncate text-[11px] font-medium text-[#1A1816] dark:text-[#E8ECF2]">
                                        {cIdx + 1}. {ch.title}
                                      </span>
                                      <span
                                        className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                          ch.isOutlineOnly
                                            ? 'bg-[#FCF7EA] dark:bg-[#2A2010] text-[#78350F] dark:text-[#FCD34D]'
                                            : 'bg-[#EFF8F1] dark:bg-[#112A1E] text-[#1F6B43] dark:text-[#6EE7B7]'
                                        }`}
                                      >
                                        {ch.isOutlineOnly
                                          ? 'سرفصل پایه'
                                          : `${ch.wordCount.toLocaleString('fa-IR')} کلمه`}
                                      </span>
                                    </button>
                                  ))}
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
      </section>

      {/* Filter Toolbar (Mobile-Collapsible with Active Counter) */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (viewMode === 'indexed') void loadIndex();
          else if (liveFolderId) void loadLiveDrive(liveFolderId);
        }}
        className="space-y-3 rounded-2xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-4"
      >
        <div className="flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="pointer-events-none absolute right-3 top-2.5 h-4 w-4 text-[#8C8375] dark:text-[#7D8A9E]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جستجوی نام فایل یا جدول..."
              className="w-full rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] py-2 pl-3 pr-9 text-xs text-[#1A1816] dark:text-[#E8ECF2] focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:bg-white dark:focus:bg-[#161D27] focus:outline-none"
            />
          </div>

          <button
            type="button"
            data-testid="drive-mobile-filters-toggle"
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

          <button
            type="submit"
            className="hidden sm:inline-flex min-h-[36px] shrink-0 items-center justify-center rounded-xl bg-[#1E3A5F] dark:bg-[#2B5B9E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#162C49] dark:hover:bg-[#356CB8] transition-colors cursor-pointer"
          >
            جستجو و فیلتر
          </button>
        </div>

        <div
          className={`${mobileFiltersOpen ? 'grid' : 'hidden'} sm:grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4`}
        >
          <select
            value={formatFilter}
            onChange={(e) => setFormatFilter(e.target.value)}
            aria-label="فیلتر نوع فایل"
            className="rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-2 text-xs text-[#1A1816] dark:text-[#E8ECF2] focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:outline-none"
          >
            <option value="all">همه فرمت‌ها</option>
            <option value="ols">پروژه WinOLS (.ols)</option>
            <option value="kp">مپ‌پک WinOLS (.kp)</option>
            <option value="pdf">فایل PDF</option>
            <option value="word">فایل Word (.docx)</option>
            <option value="audio">فایل صوتی</option>
            <option value="text">فایل متنی</option>
          </select>

          <select
            value={domainFilter}
            onChange={(e) => setDomainFilter(e.target.value)}
            aria-label="فیلتر حوزه فنی"
            className="rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-2 text-xs text-[#1A1816] dark:text-[#E8ECF2] focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:outline-none"
          >
            <option value="all">همه حوزه‌های فنی</option>
            <option value="engine_mechanics">مکانیک و تنظیم موتور (جلد ۱)</option>
            <option value="electrical_networks">برق و مالتی‌پلکس (جلد ۲)</option>
            <option value="diagnostics_obd">دیاگ و DTC (جلد ۳)</option>
            <option value="ecu_cybersecurity">مفاهیم پایه و ساختار ECU (جلد ۴)</option>
            <option value="remap_tuning">ریمپ پیشرفته و WinOLS (جلد ۵)</option>
            <option value="hybrid_ev">گیربکس و هیبرید/برقی (جلد ۶)</option>
          </select>

          <input
            type="text"
            value={vehicleFilter}
            onChange={(e) => setVehicleFilter(e.target.value)}
            placeholder="فیلتر مدل خودرو (مثلاً 206)..."
            className="rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-2 text-xs text-[#1A1816] dark:text-[#E8ECF2] focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:bg-white dark:focus:bg-[#161D27] focus:outline-none"
          />

          <input
            type="text"
            value={ecuFilter}
            onChange={(e) => setEcuFilter(e.target.value)}
            placeholder="فیلتر ECU (مثلاً J34 یا زیمنس)..."
            className="rounded-xl border border-[#D8D2C5] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3 py-2 text-xs text-[#1A1816] dark:text-[#E8ECF2] focus:border-[#1E3A5F] dark:focus:border-[#4F8FEA] focus:bg-white dark:focus:bg-[#161D27] focus:outline-none"
          />

          <div className="flex items-center justify-between gap-2 sm:hidden">
            {activeFiltersCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setFormatFilter('all');
                  setDomainFilter('all');
                  setVehicleFilter('');
                  setEcuFilter('');
                }}
                className="text-xs font-bold text-[#9A3412] dark:text-[#FCA5A5] cursor-pointer"
              >
                پاک کردن ({activeFiltersCount})
              </button>
            )}
            <button
              type="submit"
              className="mr-auto rounded-xl bg-[#1E3A5F] dark:bg-[#2B5B9E] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              اعمال فیلترها
            </button>
          </div>
        </div>
      </form>

      {/* Main View Area */}
      {viewMode === 'indexed' ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-4">
          {/* Folders Navigation on the right */}
          <div className="space-y-2 rounded-2xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-4 lg:col-span-1">
            <div className="flex items-center justify-between border-b border-[#EFEAE0] dark:border-[#222D3D] pb-2 text-xs font-bold text-[#1A1816] dark:text-[#E8ECF2]">
              <span>مسیرهای ذخیره در Google Drive</span>
              <span className="font-mono text-[11px] text-[#7A7267] dark:text-[#8E9BB0]">{folderGroups.length} مسیر</span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedFolderPath('all')}
              className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition-colors ${
                selectedFolderPath === 'all'
                  ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white font-bold'
                  : 'text-[#4A453F] dark:text-[#B8C4D6] hover:bg-[#FAF9F6] dark:hover:bg-[#232E3E]'
              }`}
            >
              <div className="flex items-center gap-2">
                <Folder className="h-4 w-4" />
                <span>همه فایل‌های پروژه</span>
              </div>
              <span className="font-mono text-[11px]">{assets.length}</span>
            </button>

            <div className="max-h-[460px] space-y-1 overflow-y-auto">
              {folderGroups.map(([folderPath, count]) => (
                <button
                  key={folderPath}
                  type="button"
                  onClick={() => setSelectedFolderPath(folderPath)}
                  className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-right text-xs transition-colors ${
                    selectedFolderPath === folderPath
                      ? 'bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white font-bold'
                      : 'text-[#4A453F] dark:text-[#B8C4D6] hover:bg-[#FAF9F6] dark:hover:bg-[#232E3E]'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-1.5">
                    <Folder className="h-3.5 w-3.5 shrink-0 text-[#9B6F12] dark:text-[#FBBF24]" />
                    <span className="truncate text-[11px]" dir="ltr">
                      {folderPath.replace(driveRootFolderName, '📁 دیتابیس مرجع')}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] shrink-0">{count}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Files List Table */}
          <div className="rounded-2xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-4 lg:col-span-3">
            <div className="mb-3 flex items-center justify-between border-b border-[#EFEAE0] dark:border-[#222D3D] pb-2">
              <span className="text-xs font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                فایل‌های کاتالوگ‌شده در پوشه پروژه ({visibleAssets.length})
              </span>
              <button
                type="button"
                onClick={() => void loadIndex()}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#4A453F] dark:text-[#B8C4D6] hover:text-[#1A1816] dark:hover:text-[#E8ECF2]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                تازه‌سازی فهرست
              </button>
            </div>

            {/* Instant Real-Time Folder Metrics Banner */}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D5CDBD] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] px-3.5 py-2.5 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">پوشه انتخابی:</span>
                <span className="rounded bg-[#EFEAE0] dark:bg-[#1F2937] px-2 py-0.5 font-mono text-[11px] text-[#4A453F] dark:text-[#B8C4D6]">
                  {selectedFolderPath === 'all'
                    ? 'همه مسیرهای پروژه'
                    : selectedFolderPath.replace(driveRootFolderName, '📁 دیتابیس مرجع')}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-1.5">
                  <span className="text-[#6B645B] dark:text-[#8E9BB0]">مجموع صفحات تخمینی:</span>
                  <span className="font-mono font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                    {visibleFolderStats.totalPages.toLocaleString('fa-IR')} ص
                  </span>
                  <span className="text-[10px] text-[#059669] dark:text-[#34D399]">(۲۵۰ کلمه/صفحه)</span>
                </div>
                <div className="flex items-center gap-1.5 border-r border-[#D5CDBD] dark:border-[#334155] pr-4">
                  <span className="text-[#6B645B] dark:text-[#8E9BB0]">مجموع حجم:</span>
                  <span className="font-mono font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                    {(visibleFolderStats.totalBytes / 1024).toFixed(1)} KB
                  </span>
                </div>
              </div>
            </div>

            {loading ? (
              <div className="flex items-center justify-center py-12 text-xs text-[#6B645B] dark:text-[#8E9BB0]">
                <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                در حال بارگذاری کاتالوگ فایل‌ها...
              </div>
            ) : errorMsg ? (
              <p className="rounded-xl bg-[#FDF2F2] dark:bg-[#2D1616] p-4 text-xs text-[#8C2D2D] dark:text-[#FCA5A5]">{errorMsg}</p>
            ) : visibleAssets.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 py-12 text-center text-xs text-[#6B645B] dark:text-[#8E9BB0]">
                <HardDrive className="h-8 w-8 text-[#A8A29E] dark:text-[#6B788E]" />
                <p>فایل تیمی آپلودشده‌ای در این بخش ثبت نشده است (تمام مجلدات اصلی در جدول ممیزی بالا قابل دانلود و همگام‌سازی هستند).</p>
                <button
                  type="button"
                  onClick={() => setShowSummaryModal(true)}
                  className="mt-2 text-xs font-bold text-[#1E3A5F] dark:text-[#7EB3F5] hover:underline"
                >
                  مشاهده خلاصه محتواها و صفحات کل پروژه
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto mobile-responsive-table-container touch-pan-x">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="border-b border-[#EAE4D9] dark:border-[#263142] text-[#7A7267] dark:text-[#8E9BB0]">
                      <th className="pb-2 font-semibold">ردیف</th>
                      <th className="pb-2 font-semibold">نام فایل</th>
                      <th className="pb-2 font-semibold">حوزه / ECU</th>
                      <th className="pb-2 font-semibold">حجم</th>
                      <th className="pb-2 font-semibold text-center">صفحات تخمینی</th>
                      <th className="pb-2 font-semibold text-left">عملیات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0ECE1] dark:divide-[#222D3D]">
                    {visibleAssets.map((asset, idx) => {
                      const estPages =
                        asset.fileCategory === 'pdf'
                          ? Math.max(1, Math.round(asset.sizeBytes / 45000))
                          : asset.fileCategory === 'ols' || asset.fileCategory === 'kp'
                          ? 6
                          : Math.max(1, Math.round(asset.sizeBytes / 15000));

                      return (
                        <tr key={asset.id} className="hover:bg-[#FAF9F6] dark:hover:bg-[#232E3E]">
                          <td className="py-2.5 font-mono text-[#8C8375] dark:text-[#7D8A9E]">{idx + 1}</td>
                          <td className="py-2.5 pr-2">
                            <div className="flex items-center gap-2">
                              {asset.fileCategory === 'ols' || asset.fileCategory === 'kp' ? (
                                <FileCode2 className="h-4 w-4 text-[#059669] dark:text-[#34D399]" />
                              ) : asset.fileCategory === 'pdf' ? (
                                <FileText className="h-4 w-4 text-[#B91C1C]" />
                              ) : (
                                <FileText className="h-4 w-4 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                              )}
                              <div>
                                <div className="font-bold text-[#1A1816] dark:text-[#E8ECF2]">{asset.fileName}</div>
                                <div className="text-[10px] text-[#7A7267] dark:text-[#8E9BB0]" dir="ltr">
                                  {asset.driveFolderPath || `${driveRootFolderName}/عمومی`}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-2.5">
                            <span className="rounded bg-[#EFEAE0] dark:bg-[#1F2937] px-2 py-0.5 text-[11px] font-medium text-[#4A453F] dark:text-[#B8C4D6]">
                              {asset.vehicleModel
                                ? `${asset.vehicleModel} · ${asset.ecuModel || ''}`
                                : asset.fileCategory}
                            </span>
                          </td>
                          <td className="py-2.5 font-mono text-[#5A544C] dark:text-[#A8B3C5]">
                            {(asset.sizeBytes / 1024).toFixed(1)} KB
                          </td>
                          <td className="py-2.5 text-center font-mono text-[#1E3A5F] dark:text-[#7EB3F5] font-bold">
                            {estPages} ص
                          </td>
                          <td className="py-2.5 text-left">
                            <div className="flex items-center justify-end gap-2">
                              {asset.hasLocalPdfPreview && (
                                <button
                                  type="button"
                                  onClick={() => void handleOpenInlinePdf(asset)}
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:underline"
                                >
                                  <Eye className="h-3 w-3" />
                                  پیش‌نمایش
                                </button>
                              )}
                              {asset.driveWebViewLink && (
                                <a
                                  href={asset.driveWebViewLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:underline"
                                >
                                  باز کردن در Drive
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Strictly Scoped Live Google Drive Explorer */
        <div className="rounded-2xl border border-[#E2DDD3] dark:border-[#263142] bg-white dark:bg-[#161D27] p-5">
          {!workspaceAccessToken ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1E3A5F]/10 dark:bg-[#7EB3F5]/15 text-[#1E3A5F] dark:text-[#7EB3F5]">
                <HardDrive className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#1A1816] dark:text-[#E8ECF2]">اتصال به حساب Google Drive</h3>
                <p className="mt-1 text-xs text-[#6B645B] dark:text-[#8E9BB0] max-w-md">
                  برای مرور و مرتب‌سازی پوشه اختصاصی دیتابیس مرجع خودرو، حساب Google Drive خود را متصل کنید. هیچ فایل نامربوطی از درایو شخصی شما خوانده نخواهد شد.
                </p>
              </div>
              {(workspaceError || liveError) && (
                <div
                  role="alert"
                  className="max-w-lg rounded-xl border border-[#F2B8B5] dark:border-[#5C2626] bg-[#FEF3F2] dark:bg-[#2D1616] px-4 py-2.5 text-xs leading-6 text-[#9A2E1A] dark:text-[#FCA5A5]"
                >
                  {workspaceError || liveError}
                </div>
              )}
              <button
                type="button"
                onClick={() => void handleSwitchToLiveDrive()}
                className="mt-2 rounded-xl bg-[#1E3A5F] dark:bg-[#2B5B9E] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#162C49] dark:hover:bg-[#356CB8] transition-colors cursor-pointer"
              >
                اتصال به Google Drive
              </button>
            </div>
          ) : !isInsideProjectRoot && !driveRootFolderId ? (
            <div className="py-6 space-y-4">
              <div className="rounded-xl border border-[#D5CDBD] dark:border-[#334155] bg-[#FAF9F6] dark:bg-[#0D1117] p-5">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1E3A5F] dark:bg-[#2B5B9E] text-white">
                    <Lock className="h-5 w-5" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-[#1A1816] dark:text-[#E8ECF2]">
                      ایزوله‌سازی حریم خصوصی در Google Drive
                    </h3>
                    <p className="text-xs text-[#6B645B] dark:text-[#8E9BB0]">
                      این سامانه منحصراً به پوشه اختصاصی <span className="font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">«{driveRootFolderName}»</span> دسترسی دارد و هیچ‌یک از فایل‌ها، عکس‌ها یا اسناد شخصی دیگر حساب درایو شما در اینجا نمایش داده نمی‌شوند.
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-white dark:bg-[#161D27] p-4">
                  <div className="flex items-center gap-3">
                    <Folder className="h-8 w-8 text-[#9B6F12] dark:text-[#FBBF24]" />
                    <div>
                      <div className="text-xs font-bold text-[#1A1816] dark:text-[#E8ECF2]">{driveRootFolderName}</div>
                      <div className="text-[11px] text-[#7A7267] dark:text-[#8E9BB0]">
                        پوشه ریشه اختصاصی دایره‌المعارف خودرو و پروژه‌های کالیبراسیون
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleSelectOrCreateProjectRoot()}
                    disabled={creatingProjectRoot}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#1E3A5F] dark:bg-[#2B5B9E] px-4 py-2 text-xs font-bold text-white hover:bg-[#162C49] dark:hover:bg-[#356CB8] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {creatingProjectRoot ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <FolderCheck className="h-4 w-4" />
                    )}
                    <span>انتخاب و ورود به پوشه اختصاصی پروژه</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEAE0] dark:border-[#222D3D] pb-3">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#5A544C] dark:text-[#A8B3C5]">
                  <span className="flex items-center gap-1 font-bold text-[#1E3A5F] dark:text-[#7EB3F5]">
                    <FolderCheck className="h-4 w-4 text-[#059669] dark:text-[#34D399]" />
                    <span>مسیر ریشه پروژه:</span>
                  </span>
                  {liveFolderStack.map((item, idx) => (
                    <React.Fragment key={`${item.id}-${idx}`}>
                      {idx > 0 && <span>/</span>}
                      <button
                        type="button"
                        onClick={() => {
                          const nextStack = liveFolderStack.slice(0, idx + 1);
                          setLiveFolderStack(nextStack);
                          setLiveFolderId(item.id);
                          void loadLiveDrive(item.id);
                        }}
                        className="font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:underline"
                      >
                        {item.name}
                      </button>
                    </React.Fragment>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] dark:bg-[#112A1E] px-2.5 py-0.5 text-[10px] font-bold text-[#065F46] dark:text-[#6EE7B7]">
                    <ShieldCheck className="h-3 w-3" />
                    ایزوله در پوشه پروژه
                  </span>

                  <button
                    type="button"
                    onClick={() => {
                      if (liveFolderId) void loadLiveDrive(liveFolderId);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#D5CDBD] dark:border-[#334155] px-2.5 py-1 text-xs font-medium text-[#4A453F] dark:text-[#B8C4D6] hover:bg-[#FAF9F6] dark:hover:bg-[#232E3E] transition-colors"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    تازه‌سازی
                  </button>
                </div>
              </div>

              {liveError && (
                <p className="rounded-xl bg-[#FDF2F2] dark:bg-[#2D1616] p-3 text-xs text-[#8C2D2D] dark:text-[#FCA5A5]">{liveError}</p>
              )}

              {liveLoading ? (
                <div className="flex items-center justify-center py-10 text-xs text-[#6B645B] dark:text-[#8E9BB0]">
                  <Loader2 className="ml-2 h-4 w-4 animate-spin text-[#1E3A5F] dark:text-[#7EB3F5]" />
                  در حال بارگذاری فایل‌های پوشه اختصاصی پروژه...
                </div>
              ) : liveEntries.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 py-10 text-center text-xs text-[#6B645B] dark:text-[#8E9BB0]">
                  <FolderPlus className="h-8 w-8 text-[#A8A29E] dark:text-[#6B788E]" />
                  <p className="font-bold text-[#1A1816] dark:text-[#E8ECF2]">پوشه در حال حاضر خالی است.</p>
                  <p className="text-[11px] text-[#7A7267] dark:text-[#8E9BB0] max-w-sm">
                    برای ساخت خودکار ۵ پوشه مرتب و آپلود نسخه Word (.docx) همه جزوات، دکمه «مرتب‌سازی Google Drive و ساخت/به‌روزرسانی Word (.docx) همه جزوات» را در بالا بزنید.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {liveEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#EAE4D9] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] px-3.5 py-2.5 hover:bg-[#F5F2EA] dark:hover:bg-[#232E3E] transition-colors"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        {entry.isFolder ? (
                          <Folder className="h-4 w-4 shrink-0 text-[#9B6F12] dark:text-[#FBBF24]" />
                        ) : (
                          <FileText className="h-4 w-4 shrink-0 text-[#1E3A5F] dark:text-[#7EB3F5]" />
                        )}
                        {entry.isFolder ? (
                          <button
                            type="button"
                            onClick={() => {
                              setLiveFolderId(entry.id);
                              setLiveFolderStack((prev) => [
                                ...prev,
                                { id: entry.id, name: entry.name },
                              ]);
                              void loadLiveDrive(entry.id);
                            }}
                            className="truncate text-right text-xs font-bold text-[#1A1816] dark:text-[#E8ECF2] hover:text-[#1E3A5F] dark:hover:text-[#93C5FD]"
                          >
                            {entry.name}
                          </button>
                        ) : (
                          <span className="truncate text-xs font-medium text-[#1A1816] dark:text-[#E8ECF2]">
                            {entry.name}
                          </span>
                        )}
                      </div>
                      {entry.webViewLink && (
                        <a
                          href={entry.webViewLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="shrink-0 text-[11px] font-semibold text-[#1E3A5F] dark:text-[#7EB3F5] hover:underline"
                          aria-label={`باز کردن ${entry.name}`}
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* PDF Inline Viewer Lightbox */}
      {previewPdfAsset && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1816]/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="flex h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white dark:bg-[#161D27] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#EAE4D9] dark:border-[#263142] bg-[#FAF9F6] dark:bg-[#0D1117] px-4 py-3">
              <span className="text-xs font-bold text-[#1A1816] dark:text-[#E8ECF2]">{previewPdfAsset.fileName}</span>
              <button
                type="button"
                onClick={() => setPreviewPdfAsset(null)}
                className="rounded-lg p-1 text-[#7A7267] dark:text-[#8E9BB0] hover:bg-[#EFEAE0] dark:hover:bg-[#232E3E]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 bg-[#2C2825]">
              {loadingPdf ? (
                <div className="flex h-full items-center justify-center text-xs text-white">
                  <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                  در حال آماده‌سازی پیش‌نمایش سند...
                </div>
              ) : previewPdfUrl ? (
                <iframe
                  src={previewPdfUrl}
                  title={previewPdfAsset.fileName}
                  className="h-full w-full border-0"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-white">
                  پیش‌نمایش این سند در دسترس نیست.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Content & Estimated Pages Summary Modal */}
      <DriveProjectSummaryModal
        isOpen={showSummaryModal}
        onClose={() => setShowSummaryModal(false)}
        volumes={libraryVolumes}
        assets={assets}
        liveDriveEntries={liveEntries}
        driveRootFolderName={driveRootFolderName}
        driveRootFolderId={driveRootFolderId}
        workspaceConnected={Boolean(workspaceAccessToken)}
      />
    </div>
  );
};
